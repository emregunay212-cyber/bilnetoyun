/* ============================================
   DOKUMA ATÖLYESİ MOTORU (Tetris) — DOM'suz; tests/tetris-motor.mjs Node'da dener
   --------------------------------------------
   SIPARIS   yirmi kilim siparişi: tezgâh eni W, hedef sıra N, düşüş ms, baştaki eski sıralar, elle seçilmiş ilk parçalar, kilim deseni
   yeni(a)   bir tezgâh kurar. Sabit adım (1000/120 ms): aynı girdi her ekranda aynı sonucu verir.
             bas/birak('sol'|'sag'|'asagi')  basılı tutulan tuşlar (DAS/ARR ve yumuşak düşüş burada işler)
             yap('cevir'|'ters'|'birak'|'sepet'|'sola'|'saga'|'indir')  tek seferlik eylemler
             adim(dt)  zamanı ilerletir; olup biten D.olaylar'a yazılır, sahne okuyup boşaltır
   soru(no)  siparişten sonraki kilim sorusu (örüntü · ayna · yarım · boşluk), tek doğru yanıtlı
   kayit*    ilerleme kaydının biçimi: tetris_ilerleme = { v:1, s:{yıldız}, p:{altın püskül}, d:{üst üste düşme}, ogr:{ipucu}, son }
   Tahta: G[satır][sütun] = null | { h: harf ('#' eski sıra), m: bağ maskesi }. Bağ: aynı parçanın komşusu (1 üst, 2 sağ, 4 alt, 8 sol);
   dikiş yalnız bağsız kenara çizilir. En üstte GIZLI satır görünmez.
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur();
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.TetrisMotor = M;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const ADIM = 1000 / 120, GIZLI = 2;
    const DAS = 180, ARR = 50, YUMUSAK = 40;            // ms: basılı yönün ilk beklemesi, tekrarı; yumuşak düşüşte bir sıra
    const KILIT = 600, YENILE = 12;                     // yere değen parçanın payı; kaydırıp çevirdikçe en çok 12 kez baştan
    const CIFT = 150;                                   // kilitten hemen sonra gelen ikinci "Bırak" yok sayılır
    const BEKLE = 2500, COZME = 900;                    // ilk parça girdiyi bekler; tezgâh dolunca düğümün çözülmesi
    const SIL = 480, SIL_SERBEST = 300;
    const HARF = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    const SEKIL = {
        I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], O: [[1, 1], [1, 1]],
        T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
        J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
    };
    const RENK_AD = { I: 'mavi', O: 'kırmızı', T: 'sarı', S: 'yeşil', Z: 'mor', J: 'turkuaz', L: 'turuncu', '.': 'krem' };

    // Çevirme yuvaları (SRS): önce yerinde, olmazsa sırayla bu kaymalar denenir. [x sağa, y YUKARI]
    const ORTAK = {
        '01': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '21': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
        '10': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '12': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
        '23': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '03': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
        '32': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '30': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    };
    const UZUN = {
        '01': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '32': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
        '10': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '23': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
        '12': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '03': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
        '21': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '30': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    };
    const YEDEK = [[-1, 0], [1, 0], [0, 1]];            // eski oyunun kabul ettiği dönüş reddedilmesin

    const don = (m) => m[0].map((_, c) => m.map((r) => r[c]).reverse());
    /** BICIM[harf][yön] = matris; HUCRE[harf][yön] = [{x, y, m}] (m: parça içi bağ maskesi) */
    const BICIM = {}, HUCRE = {};
    for (const h of HARF) {
        BICIM[h] = [SEKIL[h]];
        for (let i = 1; i < 4; i++) BICIM[h].push(h === 'O' ? SEKIL.O : don(BICIM[h][i - 1]));
        HUCRE[h] = BICIM[h].map(hucrele);
    }
    function hucrele(m) {
        const L = [], v = (y, x) => (m[y] && m[y][x] ? 1 : 0);
        m.forEach((r, y) => r.forEach((d, x) => { if (d) L.push({ x, y, m: v(y - 1, x) | v(y, x + 1) << 1 | v(y + 1, x) << 2 | v(y, x - 1) << 3 }); }));
        return L;
    }

    /** Tohumlu rastgele (mulberry32): testler aynı oyunu yeniden kurabilsin. */
    function rastgele(tohum) {
        let t0 = (tohum === undefined ? Math.floor(Math.random() * 2 ** 31) : tohum) | 0;
        return () => { t0 = (t0 + 0x6D2B79F5) | 0; let t = Math.imul(t0 ^ (t0 >>> 15), 1 | t0); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    function kar(L, R) { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

    // ================================================================ siparişler
    // Desenler sağ-sol eşittir (ayna sorusu bundan söz eder). Nokta: düz krem yama.
    const SIPARIS = [
        { no: '1-1', ad: 'İlk kilim', W: 6, N: 4, ms: 1200, ilk: 'OOO', desen: ['OOOOOO', 'O.TT.O', 'O.TT.O', 'OOOOOO'] },
        { no: '1-2', ad: 'Baklava', W: 6, N: 6, ms: 1150, bas: ['#####.', '#####.', '#####.'], ilk: 'IOL', desen: ['II..II', 'I.OO.I', '.OTTO.', '.OTTO.', 'I.OO.I', 'II..II'] },
        { no: '1-3', ad: 'Üç şerit', W: 6, N: 7, ms: 1100, desen: ['IIIIII', '.I..I.', 'OOOOOO', 'OTOOTO', 'OOOOOO', '.I..I.', 'IIIIII'] },
        { no: '1-4', ad: 'Sepet kilimi', W: 6, N: 9, ms: 1050, ilk: 'SZ', desen: ['SSSSSS', 'ST..TS', 'S.TT.S', 'ST..TS', 'S.OO.S', 'ST..TS', 'S.TT.S', 'ST..TS', 'SSSSSS'] },
        { no: '2-1', ad: 'Göz', W: 7, N: 8, ms: 1000, desen: ['JJJJJJJ', 'II.J.II', 'I.J.J.I', '.J.I.J.', '.J.I.J.', 'I.J.J.I', 'II.J.II', 'JJJJJJJ'] },
        { no: '2-2', ad: 'Eski kilim', W: 7, N: 7, ms: 1000, bas: ['##...##', '###.###', '#..####', '#..####'], ilk: 'TO', desen: ['OOOOOOO', 'OL.T.LO', 'O.L.L.O', 'OL.T.LO', 'O.L.L.O', 'OL.T.LO', 'OOOOOOO'] },
        { no: '2-3', ad: 'Merdiven', W: 7, N: 10, ms: 950, desen: ['I.OTO.I', '.OTITO.', 'OTI.ITO', 'TI.O.IT', 'I.OTO.I', 'I.OTO.I', 'TI.O.IT', 'OTI.ITO', '.OTITO.', 'I.OTO.I'] },
        { no: '2-4', ad: 'Yıldız', W: 7, N: 11, ms: 900, desen: ['IIIIIII', 'IJJ.JJI', 'IJ...JI', 'I..T..I', 'I.TTT.I', 'ITTOTTI', 'I.TTT.I', 'I..T..I', 'IJ...JI', 'IJJ.JJI', 'IIIIIII'] },
        { no: '3-1', ad: 'Tarla', W: 8, N: 10, ms: 850, desen: ['LLLLLLLL', '.S.SS.S.', 'T.T..T.T', '.S.SS.S.', 'T.T..T.T', 'T.T..T.T', '.S.SS.S.', 'T.T..T.T', '.S.SS.S.', 'LLLLLLLL'] },
        { no: '3-2', ad: 'Yırtık kilim', W: 8, N: 9, ms: 850, bas: ['####..##', '#####..#', '#.######', '#...####', '####..##'], ilk: 'ZJO', desen: ['ZZZZZZZZ', 'ZZ.OO.ZZ', 'Z.O..O.Z', 'ZO.OO.OZ', 'Z.OTTO.Z', 'ZO.OO.OZ', 'Z.O..O.Z', 'ZZ.OO.ZZ', 'ZZZZZZZZ'] },
        { no: '3-3', ad: 'İki baklava', W: 8, N: 12, ms: 800, desen: ['SSS..SSS', 'SS.OO.SS', 'S.OLLO.S', '.OLTTLO.', 'S.OLLO.S', 'SS.OO.SS', 'SS.OO.SS', 'S.OLLO.S', '.OLTTLO.', 'S.OLLO.S', 'SS.OO.SS', 'SSS..SSS'] },
        { no: '3-4', ad: 'Orman', W: 8, N: 13, ms: 750, desen: ['IIIIIIII', '...SS...', '..SSSS..', '.SSSSSS.', '...LL...', '...SS...', '..SSSS..', '.SSSSSS.', '...LL...', '...SS...', '..SSSS..', '.SSSSSS.', 'IIIIIIII'] },
        { no: '4-1', ad: 'Dalga', W: 9, N: 11, ms: 700, desen: ['JJ.I.I.JJ', 'J.I.J.I.J', '.I.JJJ.I.', 'I.JJ.JJ.I', '.JJ.I.JJ.', 'JJ.I.I.JJ', 'J.I.J.I.J', '.I.JJJ.I.', 'I.JJ.JJ.I', '.JJ.I.JJ.', 'JJ.I.I.JJ'] },
        { no: '4-2', ad: 'Usta yaması', W: 9, N: 10, ms: 700, bas: ['###...###', '####.####', '##..#####', '#..######', '######.##', '####...##'], ilk: 'TSL', desen: ['IIIIIIIII', 'I.......I', 'I.OOTOO.I', 'I.OOTOO.I', 'I.OOTOO.I', 'I.OOTOO.I', 'I.OOTOO.I', 'I.OOTOO.I', 'I.......I', 'IIIIIIIII'] },
        { no: '4-3', ad: 'Çiçek', W: 9, N: 13, ms: 650, desen: ['S..S.S..S', 'S.SLOLS.S', 'SS.OTO.SS', 'S...S...S', 'S..S.S..S', 'S.SLOLS.S', 'SS.OTO.SS', 'S.SLOLS.S', 'S..S.S..S', 'S...S...S', 'SS.OTO.SS', 'S.SLOLS.S', 'S..S.S..S'] },
        { no: '4-4', ad: 'Gece göğü', W: 9, N: 14, ms: 600, desen: ['TTTTTTTTT', 'TTIZIZITT', 'TIZITIZIT', 'TZITITIZT', 'TITIZITIT', 'TTIZIZITT', 'TIZITIZIT', 'TIZITIZIT', 'TTIZIZITT', 'TITIZITIT', 'TZITITIZT', 'TIZITIZIT', 'TTIZIZITT', 'TTTTTTTTT'] },
        { no: '5-1', ad: 'Bahçe', W: 10, N: 12, ms: 560, desen: ['OOOOOOOOOO', 'O........O', 'O.SJTTJS.O', 'O.JTSSTJ.O', 'O.TSJJST.O', 'O.SJTTJS.O', 'O.SJTTJS.O', 'O.TSJJST.O', 'O.JTSSTJ.O', 'O.SJTTJS.O', 'O........O', 'OOOOOOOOOO'] },
        { no: '5-2', ad: 'Koca yama', W: 10, N: 12, ms: 520, bas: ['####....##', '##..######', '##..######', '######.###', '#####...##', '#.########', '#...######'], ilk: 'IOTJ', desen: ['OOOOLLOOOO', 'OOOLLLLOOO', 'OOLL..LLOO', 'OLL.JJ.LLO', 'LL.JJJJ.LL', 'L.JJIIJJ.L', 'L.JJIIJJ.L', 'LL.JJJJ.LL', 'OLL.JJ.LLO', 'OOLL..LLOO', 'OOOLLLLOOO', 'OOOOLLOOOO'] },
        { no: '5-3', ad: 'Saray', W: 10, N: 14, ms: 480, desen: ['IIIIIIIIII', 'ITTTTTTTTI', 'IT.O..O.TI', 'ITO.OO.OTI', 'IT.OZZO.TI', 'ITOZ..ZOTI', 'ITZ.OO.ZTI', 'ITZ.OO.ZTI', 'ITOZ..ZOTI', 'IT.OZZO.TI', 'ITO.OO.OTI', 'IT.O..O.TI', 'ITTTTTTTTI', 'IIIIIIIIII'] },
        { no: '5-4', ad: "Zıp'ın kilimi", W: 10, N: 14, ms: 440, desen: ['OOOOOOOOOO', 'OITITTITIO', 'OT.OTTO.TO', 'OISSSSSSIO', 'OTSSJJSSTO', 'OISJ..JSIO', 'OTJ.OO.JTO', 'OTJ.OO.JTO', 'OISJ..JSIO', 'OTSSJJSSTO', 'OISSSSSSIO', 'OT.OTTO.TO', 'OITITTITIO', 'OOOOOOOOOO'] },
    ];
    const RAF = ['Minik tezgâh', 'Küçük tezgâh', 'Orta tezgâh', 'Geniş tezgâh', 'Usta tezgâhı'];
    const YUK = 16, SERBEST = { no: 'serbest', ad: 'Serbest Dokuma', W: 10, H: 20, ms: 1000, serbest: true };
    const siparis = (no) => SIPARIS.find((s) => s.no === no) || null;
    const sirasi = (no) => SIPARIS.findIndex((s) => s.no === no);
    const rafi = (no) => +no[0];
    const serbestMs = (sira) => Math.max(120, 1000 * Math.pow(0.82, Math.floor(sira / 10)));

    // ================================================================ tezgâh
    /** a: sipariş (ya da SERBEST) + { tohum, hak: düğüm çözme hakkı, yavas: düşüş çarpanı, sepet: açık mı } */
    function yeni(a) {
        const W = a.W, H = (a.H || YUK) + GIZLI, R = a.rastgele || rastgele(a.tohum), hak = a.serbest ? 0 : a.hak === undefined ? 2 : a.hak;
        const D = {
            W, H, GIZLI, serbest: !!a.serbest, hedef: a.N || Infinity, hak, G: bosTahta(), parca: null, sepet: null, sepetAcik: a.sepet !== false, sepetDolu: false, siradaki: [],
            asama: 'bekle', sure: 0, sira: 0, dugum: 0, puan: 0, seviye: 1, silinen: [], bitti: false, gecti: false, olaylar: [], parcaSayisi: 0, ms: (a.ms || 1000) * (a.yavas || 1),
            bas, birak, yap, adim, golge, olur, hepsiniBirak, doluluk,
        };
        let torba = [], ilk = (a.ilk || '').split(''), artan = 0, dus = 0, kilitT = 0, yenile = 0, enAlt = 0, sonKilit = 1e9;
        const basili = { sol: false, sag: false, asagi: false }; let yon = 0, dasT = 0, dolu = false, yumT = 0, bekleyen = [];

        function bosTahta() { return Array.from({ length: H }, () => new Array(W).fill(null)); }
        if (a.bas) {                                    // eski kilimden kalan soluk sıralar
            const b = a.bas, v = (y, x) => (b[y] && b[y][x] === '#' ? 1 : 0);
            b.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') D.G[H - b.length + y][x] = { h: '#', m: v(y - 1, x) | v(y, x + 1) << 1 | v(y + 1, x) << 2 | v(y, x - 1) << 3 }; }));
        }
        const cek = () => { if (ilk.length) return ilk.shift(); if (!torba.length) torba = kar(HARF, R); return torba.pop(); };
        const doldur = () => { while (D.siradaki.length < 3) D.siradaki.push(cek()); };
        const yaz = (t, ek) => D.olaylar.push(Object.assign({ t }, ek));

        function olur(h, yon_, x, y) {
            for (const c of HUCRE[h][yon_]) { const X = x + c.x, Y = y + c.y; if (X < 0 || X >= W || Y >= H || Y < 0 || D.G[Y][X]) return false; }
            return true;
        }
        function dogur(h) {
            const x = Math.floor((W - BICIM[h][0][0].length) / 2);
            for (const y of [1, 0]) if (olur(h, 0, x, y)) {
                D.parca = { h, yon: 0, x, y };
                dus = 0; kilitT = 0; yenile = 0; enAlt = y; yumT = 0; dasT = 0; dolu = false;
                D.parcaSayisi++;
                yaz('dogdu', { h });
                return true;
            }
            D.parca = null;
            return false;
        }
        /** Sıradaki parçayı getirir; yer yoksa tezgâh dolmuştur. */
        function siradakiGel() {
            doldur();
            const h = D.siradaki.shift();
            doldur();
            D.sepetDolu = false;
            if (!dogur(h)) { D.siradaki.unshift(h); D.siradaki.length = 3; tasti(); return; }
            const B = bekleyen; bekleyen = [];
            for (const k of B) yap(k);
        }
        const yerde = () => D.parca && !olur(D.parca.h, D.parca.yon, D.parca.x, D.parca.y + 1);
        function oynadi(yerdeydi) {                     // başarılı kaydırma ya da çevirme: yerdeki parçanın payı tazelenir
            if (D.parca.y > enAlt) { enAlt = D.parca.y; yenile = 0; kilitT = 0; } else if ((yerdeydi || yerde()) && yenile < YENILE) { yenile++; kilitT = 0; }
            if (yerde()) dus = 0;
        }
        function kay(dx) {
            const p = D.parca, y0 = yerde();
            if (!olur(p.h, p.yon, p.x + dx, p.y)) return false;
            p.x += dx; oynadi(y0);
            return true;
        }
        function cevir(d) {
            const p = D.parca, y = (p.yon + d + 4) % 4, y0 = yerde();
            if (p.h === 'O') { yaz('cevir', { oldu: true }); return true; }
            for (const [dx, dy] of [...(p.h === 'I' ? UZUN : ORTAK)['' + p.yon + y], ...YEDEK]) {
                if (!olur(p.h, y, p.x + dx, p.y - dy)) continue;
                p.yon = y; p.x += dx; p.y -= dy; oynadi(y0);
                yaz('cevir', { oldu: true });
                return true;
            }
            yaz('cevir', { oldu: false });
            return false;
        }
        function in_(puan) {                            // bir sıra aşağı
            const p = D.parca;
            if (!olur(p.h, p.yon, p.x, p.y + 1)) return false;
            p.y++; dus = 0;
            if (p.y > enAlt) { enAlt = p.y; yenile = 0; kilitT = 0; }
            if (D.serbest && puan) D.puan += puan;
            return true;
        }
        function golge() { const p = D.parca; let y = p.y; while (olur(p.h, p.yon, p.x, y + 1)) y++; return y; }

        function kilitle(birakti) {
            const p = D.parca, H_ = HUCRE[p.h][p.yon].map((c) => ({ x: p.x + c.x, y: p.y + c.y, m: c.m }));
            for (const c of H_) D.G[c.y][c.x] = { h: p.h, m: c.m };
            D.parca = null; basili.asagi = false; sonKilit = 0;
            yaz('kilit', { h: p.h, hucre: H_, birakti: !!birakti });
            const L = [];
            for (let y = 0; y < H; y++) if (D.G[y].every(Boolean)) L.push(y);
            if (!L.length) {
                if (H_.every((c) => c.y < GIZLI)) tasti(); else siradakiGel();
                return;
            }
            // Sıra dolduğu ANDA sayılır; tahta SIL ms sonra çöker (sahne bu arada mekiği geçirir)
            const once = D.sira;
            D.sira = D.serbest ? D.sira + L.length : Math.min(D.hedef, D.sira + L.length);
            D.silinen = L; D.asama = 'sil'; D.sure = 0;
            if (D.serbest) {
                D.puan += [0, 100, 300, 500, 800][L.length] * D.seviye;
                D.seviye = Math.floor(D.sira / 10) + 1; D.ms = serbestMs(D.sira);
            }
            if (D.sira >= D.hedef) { D.bitti = true; D.gecti = true; }
            yaz('sira', { satir: L, once, sayi: D.sira - once, hucre: L.map((y) => D.G[y].slice()), bitti: D.bitti });
        }
        function cok() {                                // dolan sıralar kalkar, üsttekiler iner; kopan yamaların bağı silinir
            for (const y of D.silinen) {
                if (y > 0) D.G[y - 1].forEach((c) => { if (c) c.m &= ~4; });
                if (y < H - 1) D.G[y + 1].forEach((c) => { if (c) c.m &= ~1; });
            }
            for (const y of D.silinen) { D.G.splice(y, 1); D.G.unshift(new Array(W).fill(null)); }
            const L = D.silinen;
            D.silinen = [];
            yaz('coktu', { satir: L });
            if (D.bitti) { D.asama = 'son'; yaz('son', { gecti: true }); return; }
            D.asama = 'in';
            siradakiGel();
        }
        function tasti() {
            const hucre = [];
            D.G.forEach((r, y) => r.forEach((c, x) => { if (c) hucre.push({ x, y, h: c.h, m: c.m }); }));
            D.parca = null; bekleyen = []; basili.asagi = false;
            if (D.dugum >= hak) { D.bitti = true; D.asama = 'son'; yaz('son', { gecti: false }); return; }
            D.dugum++; D.G = bosTahta(); D.asama = 'dugum'; D.sure = 0; D.sepetDolu = false;
            yaz('dugum', { hucre, kacinci: D.dugum });
        }

        // ---- girdi
        function bas(k) {
            if (basili[k]) return;
            basili[k] = true;
            if (k === 'asagi') { yumT = YUMUSAK; if (D.asama === 'bekle') D.asama = 'in'; else if (D.asama !== 'in') basili.asagi = false; return; }
            yon = k === 'sol' ? -1 : 1; dasT = 0; dolu = false;
            yap(k === 'sol' ? 'sola' : 'saga', true);
        }
        function birak(k) {
            if (!basili[k]) return;
            basili[k] = false;
            if (k === 'asagi') return;
            const y = basili.sol ? -1 : basili.sag ? 1 : 0;       // son basılan kalktı: öteki hâlâ basılıysa ona döner
            if (y !== yon) { yon = y; dasT = 0; dolu = false; }
        }
        function hepsiniBirak() { basili.sol = basili.sag = basili.asagi = false; yon = 0; dasT = 0; dolu = false; }
        function yap(k) {
            if (D.bitti) return false;
            if (D.asama === 'sil' || D.asama === 'dugum') {       // tahta çökerken basılan yön ve çevirme sonraki parçaya geçer
                if (['sola', 'saga', 'cevir', 'ters'].includes(k) && bekleyen.length < 4) bekleyen.push(k);
                return false;
            }
            if (!D.parca) return false;
            if (D.asama === 'bekle') D.asama = 'in';
            if (k === 'sola' || k === 'saga') { const o = kay(k === 'sola' ? -1 : 1); if (o) yaz('kay', { ilk: true }); return o; }
            if (k === 'cevir' || k === 'ters') return cevir(k === 'cevir' ? 1 : -1);
            if (k === 'indir') return in_(1);
            if (k === 'birak') {
                if (sonKilit < CIFT) return false;
                const y = golge(), n = y - D.parca.y;
                D.parca.y = y;
                if (D.serbest) D.puan += 2 * n;
                yaz('birak', { yol: n });
                kilitle(true);
                return true;
            }
            if (k === 'sepet') {
                if (!D.sepetAcik || D.sepetDolu) { yaz('sepet', { oldu: false }); return false; }
                const giden = D.parca.h, gelen = D.sepet;
                D.sepet = giden;
                yaz('sepet', { oldu: true, giden, gelen });
                if (gelen) { if (!dogur(gelen)) tasti(); } else siradakiGel();
                D.sepetDolu = true;
                return true;
            }
            return false;
        }

        // ---- zaman
        function tik() {
            sonKilit += ADIM;
            if (D.asama === 'bekle') { D.sure += ADIM; if (D.sure >= BEKLE) D.asama = 'in'; return; }
            if (D.asama === 'sil') { D.sure += ADIM; if (D.sure >= (D.serbest ? SIL_SERBEST : SIL)) cok(); return; }
            if (D.asama === 'dugum') { D.sure += ADIM; if (D.sure >= COZME) { D.asama = 'in'; siradakiGel(); } return; }
            if (D.asama !== 'in' || !D.parca) return;
            if (yon) {
                dasT += ADIM;
                if (!dolu && dasT >= DAS) { dolu = true; dasT -= DAS; if (kay(yon)) yaz('kay', {}); }
                while (dolu && dasT >= ARR) { dasT -= ARR; if (kay(yon)) yaz('kay', {}); }
            }
            if (basili.asagi) {
                yumT += ADIM;
                while (yumT >= YUMUSAK) { yumT -= YUMUSAK; if (!in_(1)) { yumT = 0; break; } }
            }
            const y = yerde();
            if (y) dus = 0; else { dus += ADIM; while (dus >= D.ms) { dus -= D.ms; if (!in_(0)) break; } }
            if (y || yenile >= YENILE) { kilitT += ADIM; if (kilitT >= KILIT && yerde()) kilitle(false); }
        }
        function adim(dt) {
            artan += Math.min(100, Math.max(0, dt));
            while (artan >= ADIM) { artan -= ADIM; if (D.asama !== 'son') tik(); }
        }
        /** En yüksek dolu sıranın üstünde kaç görünür boş sıra var (0: taşmak üzere). */
        function doluluk() { for (let y = 0; y < H; y++) if (D.G[y].some(Boolean)) return Math.max(0, y - GIZLI); return H - GIZLI; }

        siradakiGel();
        D.asama = 'bekle'; D.sure = 0; sonKilit = 1e9;
        return D;
    }

    // ================================================================ kilim soruları
    const KALIP = { 1: ['AB', 'AAB'], 3: ['ABC', 'AABB'], 5: ['ABCB', 'AABC'] };
    const BOSLUK = ['1-4', '2-2', '3-2', '4-2', '5-2'], AYNA = ['1-3'], YARIM = ['4-3', '4-4', '5-3'];
    const soruTuru = (no) => (BOSLUK.includes(no) ? 'bosluk' : YARIM.includes(no) ? 'yarim' : AYNA.includes(no) || [2, 4].includes(rafi(no)) ? 'ayna' : 'oruntu');
    const buyuk = (s) => s[0].toLocaleUpperCase('tr') + s.slice(1);
    /** Motifi sağ-sol eş yamalar: ayna ve yarım soruları yalnız bunlardan kurulur (morun basamağı aynada ters döner, resim söze uymazdı). */
    const ESMOTIF = HARF.filter((h) => h !== 'Z');

    /** { tur, metin, sik: [3 harf], dogru: harf, neden } + türe göre çizilecek şey */
    function soru(no, R) {
        R = R || rastgele();
        return { oruntu: soruOruntu, ayna: soruAyna, yarim: soruYarim, bosluk: soruBosluk }[soruTuru(no)](rafi(no), R, no);
    }
    function soruOruntu(raf, R) {
        const L = KALIP[raf] || KALIP[1], k = L[Math.floor(R() * L.length)], [a, b, c, d] = kar(HARF, R), H = { A: a, B: b, C: c };
        // Boş yer yeni tekrarın hep başına denk gelmesin, yoksa yanıt her zaman şeridin ilk yaması olur. Önce yanıtın harfi seçilir (eşit olasılıkla), sonra yeri:
        // 2'li ve 3'lü kalıpta iki tam tekrardan sonra şeridin sonu ("sırada"), 4'lüde ikinci tekrarın içi ("boş yere", ardı da görünür).
        const p = k.length, orta = p > 3, bas = orta ? p : Math.max(5, 2 * p), harf = [...new Set(k)][Math.floor(R() * new Set(k).size)];
        const yerler = Array.from({ length: p }, (_, i) => bas + i).filter((i) => k[i % p] === harf), bos = yerler[Math.floor(R() * yerler.length)];
        const tam = Array.from({ length: orta ? 2 * p + 1 : bos + 1 }, (_, i) => H[k[i % p]]), dogru = H[harf];
        const ic = [...new Set(tam)].filter((x) => x !== dogru), dis = [c, d].filter((x) => !tam.includes(x));
        const sik = kar([dogru, ...kar(ic, R), ...dis].slice(0, 3), R), tek = [...k].map((x) => RENK_AD[H[x]]);
        return { tur: 'oruntu', metin: orta ? 'Boş yere hangi yama gelir?' : 'Sırada hangi yama var?', kalip: k, dizi: tam.map((x, i) => (i === bos ? null : x)), bos, sik, dogru, neden: buyuk(tek.join(', ')) + '… Hep böyle sürüyor. ' + (orta ? 'Boş yere ' + RENK_AD[dogru] + ' gelir.' : 'Sırada ' + RENK_AD[dogru] + ' var.') };
    }
    function soruAyna(raf, R) {
        const en = raf >= 4 ? 4 : 3, boy = 3, renk = kar(ESMOTIF, R).slice(0, raf >= 4 ? 4 : 3);
        const sol = Array.from({ length: boy }, (_, y) => Array.from({ length: en }, (_, x) => renk[(x + y * (R() < 0.5 ? 1 : 2) + Math.floor(R() * 2)) % renk.length]));
        renk.slice(0, 3).forEach((h, i) => { if (!sol.some((r) => r.includes(h))) sol[i][i % en] = h; });
        const kilim = sol.map((r) => [...r, ...r.slice().reverse()]);
        const y = Math.floor(R() * boy), x = en + Math.floor(R() * en), dogru = kilim[y][x];
        const oteki = kar(renk.filter((h) => h !== dogru), R).slice(0, 2);
        return { tur: 'ayna', metin: 'Kilimin iki yanı aynadaki gibi eş. Boş yere ne gelir?', kilim, bos: { x, y }, es: { x: 2 * en - 1 - x, y }, sik: kar([dogru, ...oteki], R), dogru, neden: 'Karşısındaki eşi ' + RENK_AD[dogru] + '. Buraya da ' + RENK_AD[dogru] + ' gelir.' };
    }
    /** Yarım kilim: şıklar 'A' 'B' 'C', yarilar[şık] = öteki yarı. Biri ayna eşi, biri aynı yöne bakan, biri bir yaması farklı. */
    function soruYarim(raf, R) {
        const en = 3, boy = 3, renk = kar(ESMOTIF, R).slice(0, 3), cevir = (g) => g.map((r) => r.slice().reverse()), ayni = (a, b) => String(a) === String(b);
        let sol;
        do sol = Array.from({ length: boy }, () => Array.from({ length: en }, () => renk[Math.floor(R() * 3)])); while (sol.filter((r, y) => !ayni(r, cevir(sol)[y])).length < 2 || new Set(sol.flat()).size < 3);
        const dogruYari = cevir(sol), y = Math.floor(R() * boy), x = Math.floor(R() * en), h = renk.filter((q) => q !== dogruYari[y][x])[Math.floor(R() * 2)];
        const farkli = dogruYari.map((r, j) => r.map((q, i) => (i === x && j === y ? h : q))), yarilar = {}, ad = kar(['A', 'B', 'C'], R);
        [dogruYari, sol, farkli].forEach((g, i) => { yarilar[ad[i]] = g; });
        return { tur: 'yarim', metin: 'Kilimin iki yanı aynadaki gibi eş. Öteki yarı hangisi?', sol, yarilar, sik: ['A', 'B', 'C'], dogru: ad[0], neden: 'Kilimi ortadan katlasak iki yarı üst üste tam gelir.' };
    }
    const KARISAN = { S: ['Z', 'T'], Z: ['S', 'T'], J: ['L', 'T'], L: ['J', 'T'], T: ['S', 'Z', 'J', 'L'], I: ['L', 'J'], O: ['S', 'Z'] };
    /** no '1-4' ilk boşluk sorusudur: boşluk, şıktaki yamanın durduğu yönde; sonra döndürülmüş gelir. S ve Z yarım dönünce yine aynı durur: o yön sorulmaz. */
    function soruBosluk(raf, R, no) {
        const dogru = HARF[Math.floor(R() * 7)], yonler = (no === '1-4' || 'OI'.includes(dogru) ? [0] : raf < 4 ? [0, 1, 2] : [1, 2, 3]).filter((y) => y !== 2 || !'SZ'.includes(dogru));
        const yon = yonler[Math.floor(R() * yonler.length)], C = HUCRE[dogru][yon], x0 = Math.min(...C.map((c) => c.x)), y0 = Math.min(...C.map((c) => c.y));
        const en = Math.max(...C.map((c) => c.x)) - x0 + 1, boy = Math.max(...C.map((c) => c.y)) - y0 + 1, W = 7, H = Math.max(3, boy);
        const kx = 1 + Math.floor(R() * (W - en - 1)), ky = boy >= H ? 0 : Math.floor(R() * (H - boy + 1));
        const bos = C.map((c) => ({ x: c.x - x0 + kx, y: c.y - y0 + ky }));
        const oteki = kar(KARISAN[dogru], R).slice(0, 2);
        if (KARISAN[dogru].length === 2 && 'SZJL'.includes(dogru)) oteki.splice(0, 2, ...KARISAN[dogru]);
        return { tur: 'bosluk', metin: 'Bu boşluğa hangi yama tam oturur?', W, H, bos, yon, sik: kar([dogru, ...oteki], R), dogru, neden: buyuk(RENK_AD[dogru]) + ' yama ' + (yon ? 'dönünce ' : '') + 'boşluğa tam oturuyor.' };
    }

    // ================================================================ yıldız ve kayıt
    const YARDIM_ESIGI = 2;                             // aynı siparişte üst üste 2 kez pencereye düşen çocuğa Zıp yardım eder
    const yildiz = (dugum, yardimli) => Math.max(1, Math.min(yardimli ? 2 : 3, 3 - dugum));
    const serbestYildiz = (sira) => (sira >= 20 ? 3 : sira >= 10 ? 2 : sira >= 3 ? 1 : 0);
    function kayitOku(metin) {
        const K = { v: 1, s: {}, p: {}, d: {}, ogr: {}, son: null };
        let o = null;
        try { o = JSON.parse(metin); } catch (e) { /* bozuk kayıt: boş başlar */ }
        if (!o || typeof o !== 'object') return K;
        const al = (ad, enCok) => { const k = o[ad]; if (k && typeof k === 'object') for (const no in k) { const v = Math.floor(+k[no]); if (siparis(no) && v >= 1) K[ad][no] = Math.min(enCok, v); } };
        al('s', 3); al('p', 1); al('d', 99);
        if (o.ogr && typeof o.ogr === 'object') for (const k of ['kaydir', 'cevir', 'sepet']) if (o.ogr[k]) K.ogr[k] = 1;
        if (siparis(o.son)) K.son = o.son;
        return K;
    }
    const siradakiNo = (K) => { const s = SIPARIS.find((x) => !K.s[x.no]); return s ? s.no : null; };
    const acik = (K, no) => { const s = siradakiNo(K); return s === null || !!K.s[no] || sirasi(no) <= sirasi(s); };
    const yardimli = (K, no) => !K.s[no] && (K.d[no] || 0) >= YARDIM_ESIGI;
    /** Hub seviyeleri: 1 Serbest Dokuma (eski ölçü), 2-6 raflar (raftaki 12 yıldızın 3 / 7 / 11'i). */
    function rafYildizi(K, raf) { const t = SIPARIS.reduce((a, s) => a + (rafi(s.no) === raf ? K.s[s.no] || 0 : 0), 0); return t >= 11 ? 3 : t >= 7 ? 2 : t >= 3 ? 1 : 0; }

    return {
        ADIM, GIZLI, DAS, ARR, YUMUSAK, KILIT, YENILE, SIL, SIL_SERBEST, COZME, BEKLE, YUK, HARF, SEKIL, BICIM, HUCRE, ORTAK, UZUN, RENK_AD,
        SIPARIS, RAF, SERBEST, siparis, sirasi, rafi, serbestMs, yeni, rastgele, kar, soru, soruTuru, KALIP, ESMOTIF,
        yildiz, serbestYildiz, kayitOku, siradakiNo, acik, yardimli, rafYildizi,
    };
});
