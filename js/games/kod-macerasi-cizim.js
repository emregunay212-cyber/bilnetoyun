/* ============================================
   Kod Macerası — sahne çizimi (kurallar: kod-macerasi-motor.js, akış ve arayüz: kod-macerasi.js)
   --------------------------------------------
     const S = KmCizim.kur(tuval);
     S.hazir                         // ilk resimler indi (indirilemezse de çözülür: düz şekillerle oynanır)
     S.bolum(H, dunya, tohum)        // haritayı ve dünyanın görünüşünü kurar
     S.robot                         // { x, y (kare), yon:'U|R|D|L', hal, yol, kalk } — oynatıcı her karede yazar
     S.olay('inci', …) / S.ciz(gecen) / S.pay({ust,alt,…}) / S.kapat()
   Çevrim içi sürüm iki robot çizer: KmCizim.kur(tuval, { benim: 'kopuk' | 'dalga', dost: true }) → S.dost ikinci robottur (aynı alanlar + gorunur),
     öteki renkte çizilir; S.etiket('Sen', sn) robotun üstüne ad yazar, S.bekleme(u) sandığın çevresindeki halkayı kapatır (1 → 0, null: yok).
     Seçenek verilmezse tek robot vardır ve çizim aynıdır.
   Birim: çizim pikseli; bir kare KG x KY. Satır satır çizilir: öndeki kaya robotun önüne gelir.
   Üç katman: zemin (bölüm başına bir kez), ışık (üçte bir boyda, tarayıcı büyütür), nesneler (her karede).
   Resimler: tools/blender/oyunlar/kod-macerasi.py (Dalga: kod-macerasi-mp.py)
   ============================================ */
'use strict';

/* global OyunGorsel, KmMotor */
window.KmCizim = (() => {
    const KG = 72, KY = 54;                                 // kare: genişlik x yükseklik (tepeden bakış)
    const BAS_PAYI = 50, UST_PAYI = 24, ON_PAYI = 18;       // üst satırda başlayan robotun başı / yalnız engel tepesi, alt satırın ön yüzü
    const EN_BUYUK = 2.15, EN_BUYUK_GENIS = 2.6;            // kare en çok ~155 px (büyük monitörde ~187): küçük haritada kocaman olmasın
    // Dünyalar: suyun rengi (renk: ton + doygunluk, ust/alt: çarpan), engeller (boylu: robotun arkasına yakışan), süsler
    const DUNYA = {
        1: { renk: '#3fc3da', ust: '#d9fbf4', alt: '#7fd3dc', boylu: 'mercan_1', engel: ['kaya_0', 'kaya_1', 'mercan_1'], sus: ['mercan_0', 'yosun_0', 's_yildiz', 'kaya_2', 'mercan_1', 's_kabuk'] },
        2: { renk: '#58aef5', ust: '#eef8ff', alt: '#a3cdf2', boylu: 'mercan_0', engel: ['mercan_0', 'mercan_2', 'kaya_1'], sus: ['mercan_2', 'mercan_0', 's_kabuk', 'mercan_3', 'yosun_0', 's_yildiz'] },
        3: { renk: '#3dbfab', ust: '#eefceb', alt: '#80ccbc', boylu: 'mercan_1', engel: ['kaya_2', 'mercan_1', 'kaya_0'], sus: ['yosun_0', 'mercan_1', 's_kabuk', 'kaya_0', 'mercan_0', 's_yildiz'] },
        4: { renk: '#2b8fe0', ust: '#c4e6ff', alt: '#5b9fe0', boylu: 'yosun_0', engel: ['yosun_0', 'kaya_2', 'mercan_0'], sus: ['yosun_0', 'mercan_3', 's_yildiz', 'kaya_2', 'mercan_2', 's_kabuk'] },
        5: { renk: '#9c78ea', ust: '#f0e6ff', alt: '#a48fe6', boylu: 'yosun_1', engel: ['mercan_3', 'kaya_1', 'yosun_1'], sus: ['yosun_1', 'mercan_3', 's_kabuk', 'mercan_2', 'yosun_1', 's_yildiz'] },
        6: { renk: '#5468e0', ust: '#b9c4ff', alt: '#4a55b8', boylu: 'kristal_1', engel: ['kristal_1', 'kristal_0', 'kaya_1'], sus: ['kristal_0', 'kristal_1', 's_yildiz', 'mercan_3', 'kristal_0', 'kaya_1'] },
    };
    const NESNE_ADI = { kaya: 'kayaya', mercan: 'mercana', yosun: 'yosuna', kristal: 'kristale' };
    const zar = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
    const kisit = (v, a, b) => Math.max(a, Math.min(b, v));
    const yumusak = (u) => u * u * (3 - 2 * u);
    const AK_YON = { '^': [0, -1], '>': [1, 0], 'v': [0, 1], '<': [-1, 0] };

    /** Döşenebilen ışık ağı (su dibindeki kırılmış ışık): bir kez üretilir. */
    let agResmi = null;
    function isikAgi() {
        if (agResmi) return agResmi;
        const n = 192, c = document.createElement('canvas');
        c.width = c.height = n;
        const x = c.getContext('2d'), v = x.createImageData(n, n);
        const P = Array.from({ length: 15 }, (_, i) => [zar(i, 1, 3) * n, zar(i, 2, 7) * n]);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
            let a = 1e9, b = 1e9;
            for (const p of P) {
                let dx = Math.abs(i - p[0]), dy = Math.abs(j - p[1]);
                if (dx > n / 2) dx = n - dx;
                if (dy > n / 2) dy = n - dy;
                const q = dx * dx + dy * dy;
                if (q < a) { b = a; a = q; } else if (q < b) b = q;
            }
            const u = Math.max(0, 1 - (Math.sqrt(b) - Math.sqrt(a)) / 11), k = (j * n + i) * 4;
            v.data[k] = v.data[k + 1] = v.data[k + 2] = 255;
            v.data[k + 3] = 255 * u * u * u;
        }
        x.putImageData(v, 0, 0);
        return (agResmi = c);
    }

    /** Üstten parlayan, yanlara ve aşağı doğru sönen tek ışık huzmesi. */
    let huzmeResmi = null;
    function isikHuzmesi() {
        if (huzmeResmi) return huzmeResmi;
        const c = document.createElement('canvas');
        c.width = 64; c.height = 128;
        const x = c.getContext('2d'), v = x.createImageData(64, 128);
        for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) {
            const u = (i - 31.5) / 32, k = (j * 64 + i) * 4, w = 0.45 + 0.55 * j / 127;      // aşağıda genişler
            v.data[k] = 255; v.data[k + 1] = 255; v.data[k + 2] = 235;
            v.data[k + 3] = 255 * Math.pow(Math.max(0, 1 - (u / w) * (u / w)), 2) * Math.pow(1 - j / 127, 1.1);
        }
        x.putImageData(v, 0, 0);
        return (huzmeResmi = c);
    }

    /** Resim kapısı: inemeyen sayfa her karede değil 4 saniyede bir yeniden istenir, o arada düz şekil çizilir. inince: sayfa gelince çağrılır. */
    function ac(once, inince, oyun = 'kod-macerasi') {
        const g = OyunGorsel.ac(oyun, { once }), K = window.OYUN_GORSEL[oyun].kare, sonra = {};
        const iste = (s) => { if (!g.resim(s) && !(performance.now() < sonra[s])) { sonra[s] = performance.now() + 4000; g.yukle(s).then(inince, () => {}); } };
        const var_ = (ad) => { const s = K[ad] && K[ad][0]; if (s) iste(s); return !!s && !!g.resim(s); };
        return { ...g, var: var_, tazele: () => once.forEach(iste), ciz: (c, ad, x, y, q, a) => var_(ad) && g.ciz(c, ad, x, y, q, a) };
    }

    // Robotlar: resim kaynağı + resim inmezse çizilen düz şeklin rengi + ayağının altındaki halka
    const ROBOT = { kopuk: { oyun: 'kod-macerasi', renk: '#ffc531', halka: '#ffb400' }, dalga: { oyun: 'kod-macerasi-mp', renk: '#b78bf0', halka: '#8a4fe0' } };

    function kur(tuval, { benim = 'kopuk', dost: ikili = false } = {}) {
        const ctx = tuval.getContext('2d');
        const G = ac(['kopuk', 'kum', 'deniz', 'arka'], () => { kirli = true; });       // geç inen resimle deniz dibi de yeniden çizilir
        const DALGA = ikili ? ac(['kopuk'], () => {}, 'kod-macerasi-mp') : null;
        const az = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
        const sabit = document.createElement('canvas'), sx = sabit.getContext('2d'), isik = document.createElement('canvas'), ix = isik.getContext('2d');
        sabit.className = isik.className = tuval.className;
        sabit.setAttribute('aria-hidden', 'true'); isik.setAttribute('aria-hidden', 'true');
        tuval.before(sabit, isik);
        const onbellek = new Map();                                 // parçalar ekran boyunda bir kez hazırlanır: her karede küçültmek yavaş telefonda takılıyordu

        let en = 1, boy = 1, dpr = 1, k = 1, ox = 0, oy = 0;       // k: çizim pikseli başına css pikseli; (ox, oy): haritanın sol üstü
        let t = 0, H = null, dunya = 1, tohum = 1, kirli = true, kapandi = false, kalite = 1, kareTop = 0, kareSay = 0, kareNo = 0, isikAra = 1, isikCizildi = false;
        let payi = { ust: 8, alt: 8, sol: 8, sag: 8 };
        let gor = null;                                            // bölümün değişen görünüşü
        let kabarcik = [], parilti = [], izler = [], baliklar = [];
        const yeniRobot = (tur) => ({ x: 0, y: 0, yon: 'D', hal: 'dur', yol: 0, kalk: 0, t: 0, dx: 0, dy: 0, tur, gorunur: true });
        const robot = yeniRobot(benim), dost = ikili ? yeniRobot(benim === 'kopuk' ? 'dalga' : 'kopuk') : null;
        let etiket = null, halkaU = null;                          // ikili sahne: robotun üstündeki ad, sandığın çevresindeki bekleme halkası

        const hazir = Promise.all([G.hazir, DALGA && DALGA.hazir]).catch(() => {}).then(() => { kirli = true; if (!kapandi) G.yukle('hazine').catch(() => {}); });

        // ------------------------------------------------ yerleşim
        function boyutla() {
            en = tuval.clientWidth || 1;
            boy = tuval.clientHeight || 1;
            dpr = Math.min(2, window.devicePixelRatio || 1) * kalite;
            tuval.width = Math.max(1, Math.round(en * dpr));
            tuval.height = Math.max(1, Math.round(boy * dpr));
            isik.width = Math.ceil(en / 3); isik.height = Math.ceil(boy / 3); isikCizildi = false;
            yerles();
        }
        function yerles() {
            kirli = true;
            onbellek.clear();
            if (!H) return;
            const gw = en - payi.sol - payi.sag, gh = boy - payi.ust - payi.alt;
            // yürürken konuşma balonu gizlidir: üst satıra sonradan çıkan robotun başı oraya taşabilir
            const bas = H.bas.y === 0 ? BAS_PAYI : UST_PAYI, bw = H.en * KG, bh = H.boy * KY + bas + ON_PAYI;
            k = Math.min(gw / bw, gh / bh, boy > 880 ? EN_BUYUK_GENIS : EN_BUYUK);
            ox = payi.sol + (gw - bw * k) / 2;
            k = Math.max(0.1, k);
            // kumluk (baş payı olmadan) alanın ortasına; en üst satırdaki robotun başı yazıların altına girmeyecek kadar aşağıda
            oy = payi.ust + Math.max(bas * k, (gh - (H.boy * KY + ON_PAYI) * k) / 2);
        }
        const gozcu = window.ResizeObserver ? new ResizeObserver(() => { boyutla(); if (H) ciz(0); }) : null;
        if (gozcu) gozcu.observe(tuval); else window.addEventListener('resize', boyutla);

        /** Hareketli parça: (x, y) çapa, q ölçek. hazirOlcek: boyu sürekli değişen parça bu ölçekte saklanıp esnetilir. */
        function parca(ad, x, y, q, a, hazirOlcek, K = G) {
            const h = hazirOlcek || q, anahtar = (K === G ? '' : 'd:') + ad + '@' + Math.round(h * 1000);
            let p = onbellek.get(anahtar);
            if (!p) {
                const o = K.var(ad) && K.olcu(ad);
                if (!o) return false;                               // resim henüz inmedi
                const c = document.createElement('canvas'), cx = c.getContext('2d'), b = 1 / dpr;
                c.width = Math.max(1, Math.ceil(o.w * h * dpr) + 2); c.height = Math.max(1, Math.ceil(o.h * h * dpr) + 2);
                cx.setTransform(dpr, 0, 0, dpr, 0, 0);
                cx.imageSmoothingQuality = 'high';
                K.ciz(cx, ad, b - o.x * h, b - o.y * h, h);
                p = { c, x: o.x * h - b, y: o.y * h - b, w: c.width / dpr, h: c.height / dpr };
                onbellek.set(anahtar, p);
            }
            const e = q / h;
            ctx.save();
            if (a && a.alfa !== undefined) ctx.globalAlpha *= Math.max(0, Math.min(1, a.alfa));
            ctx.translate(x, y);
            if (a && a.don) ctx.rotate(a.don);
            ctx.scale((a && a.aynala ? -1 : 1) * ((a && a.ex) || 1) * e, ((a && a.ey) || 1) * e);
            ctx.drawImage(p.c, p.x, p.y, p.w, p.h);
            ctx.restore();
            return true;
        }

        const px = (x) => ox + (x + 0.5) * KG * k, py = (y) => oy + (y + 0.5) * KY * k;   // kare ortası → css pikseli
        const kare = (x, y) => KmMotor.kareAl(H, x, y);

        // ------------------------------------------------ bölüm
        function engelAdi(x, y) {
            const L = DUNYA[dunya].engel, ad = L[Math.floor(zar(x, y, tohum) * L.length)];
            return kare(x, y + 1) === 'B' ? DUNYA[dunya].boylu : ad;      // robotun tam arkasındaki alçak kaya şapka gibi duruyordu
        }

        function bolum(yeniH, d, toh) {
            H = yeniH; dunya = d; tohum = toh;
            gor = {
                inci: H.inciler.map((i) => ({ ...i, u: 0 })),           // u: alınma ilerlemesi 0..1
                kapi: H.kapilar.map((q) => ({ ...q, u: 0 })), dugme: H.dugmeler.map((q) => ({ ...q, bas: false })),
                sandik: { u: 0, salla: 0, hazine: null, ht: 0 }, ipucu: null, uyari: null,
            };
            izler = []; parilti = [];
            baliklar = az ? [] : [0, 1, 2].map((i) => ({ i: (i + d) % 3, u: zar(i, d, 1), y: i % 2 ? 0.90 + 0.06 * zar(i, d, 2) : 0.10 + 0.10 * zar(i, d, 2), h: 0.018 + 0.012 * zar(i, d, 3), yon: zar(i, d, 4) < 0.5 ? -1 : 1, bekle: zar(i, d, 5) * 6 }));
            geri(true);
            if (dost) { Object.assign(dost, robot, { tur: dost.tur, gorunur: true, balon: 0 }); etiket = halkaU = null; }
            yerles();
        }
        /** Çalıştırma başa döner: inciler, kapılar, düğmeler, robot. */
        function geri(aninda) {
            gor.inci.forEach((i) => { i.alindi = false; if (aninda) i.u = 0; });
            gor.kapi.forEach((q) => { q.acik = false; if (aninda) q.u = 0; });
            gor.dugme.forEach((q) => { q.bas = false; });
            gor.sandik.acik = false; gor.sandik.u = 0; gor.sandik.hazine = null;
            Object.assign(robot, { x: H.bas.x, y: H.bas.y, yon: 'D', hal: 'dur', yol: 0, kalk: 0, dx: 0, dy: 0, t: 0 });
        }

        // ------------------------------------------------ sabit katman: deniz dibi, kareler, süsler
        function golge(c, x, y, w, h, koyu) {
            if (c === ctx) { leke('20, 45, 80', x, y, w, h, koyu); return; }
            const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
            g.addColorStop(0, `rgba(20, 45, 80, ${koyu})`);
            g.addColorStop(0.55, `rgba(20, 45, 80, ${koyu * 0.75})`);
            g.addColorStop(1, 'rgba(20, 45, 80, 0)');
            c.save();
            c.translate(x, y);
            c.scale(w, h);
            c.fillStyle = g;
            c.beginPath();
            c.arc(0, 0, 1, 0, 6.3);
            c.fill();
            c.restore();
        }

        /** Ortadan kenara sönen elips (gölge, ışık): renk başına bir kez üretilir. */
        const lekeler = {};
        function leke(renk, x, y, w, h, alfa) {
            let c = lekeler[renk];
            if (!c) {
                c = lekeler[renk] = document.createElement('canvas');
                c.width = c.height = 64;
                const q = c.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32);
                g.addColorStop(0, `rgba(${renk}, 1)`); g.addColorStop(0.55, `rgba(${renk}, 0.72)`); g.addColorStop(1, `rgba(${renk}, 0)`);
                q.fillStyle = g; q.fillRect(0, 0, 64, 64);
            }
            const e = ctx.globalAlpha;
            ctx.globalAlpha = e * Math.max(0, alfa);
            ctx.drawImage(c, x - w, y - h, w * 2, h * 2);
            ctx.globalAlpha = e;
        }

        function sabitCiz() {
            kirli = false;
            sabit.width = tuval.width; sabit.height = tuval.height;
            const D = DUNYA[dunya];
            sx.setTransform(dpr, 0, 0, dpr, 0, 0);
            sx.imageSmoothingQuality = 'high';
            const r = G.resim('arka');
            if (r) {
                const o = Math.max(en / r.width, boy / r.height, 0.8);
                sx.drawImage(r, (en - r.width * o) / 2, (boy - r.height * o) / 2, r.width * o, r.height * o);
            } else { sx.fillStyle = '#a9ddd6'; sx.fillRect(0, 0, en, boy); }
            const g = sx.createLinearGradient(0, 0, 0, boy);
            g.addColorStop(0, D.ust); g.addColorStop(1, D.alt);
            if (D.renk) { sx.globalCompositeOperation = 'color'; sx.globalAlpha = 0.72; sx.fillStyle = D.renk; sx.fillRect(0, 0, en, boy); sx.globalAlpha = 1; }
            sx.globalCompositeOperation = 'multiply';
            sx.fillStyle = g; sx.fillRect(0, 0, en, boy);
            // kenarlara doğru derinleşen su: göz ortadaki kuma gider
            sx.globalCompositeOperation = 'source-over';
            const m = sx.createRadialGradient(en / 2, boy * 0.5, Math.min(en, boy) * 0.30, en / 2, boy * 0.5, Math.hypot(en, boy) * 0.60);
            m.addColorStop(0, 'rgba(255, 255, 255, 0.20)'); m.addColorStop(0.45, 'rgba(255, 255, 255, 0)'); m.addColorStop(1, dunya === 6 ? 'rgba(20, 22, 92, 0.52)' : dunya === 5 ? 'rgba(62, 36, 140, 0.34)' : 'rgba(10, 84, 130, 0.34)');
            sx.fillStyle = m; sx.fillRect(0, 0, en, boy);
            suslerCiz(D);

            // kumluğun deniz dibine düşen gölgesi
            for (let y = 0; y < H.boy; y++) for (let x = 0; x < H.en; x++) if (kare(x, y) !== ' ') golge(sx, px(x) + 4 * k, py(y) + 24 * k, 56 * k, 42 * k, 0.26);
            for (let y = 0; y < H.boy; y++) for (let x = 0; x < H.en; x++) {
                const c = kare(x, y), X = px(x), Y = py(y);
                if (c === ' ') continue;
                if (!G.ciz(sx, `kare${dunya}_${(x + y) % 2}`, X, Y, k)) {
                    sx.fillStyle = '#d9ae6d'; sx.fillRect(X - 35 * k, Y - 20 * k, 70 * k, 56 * k);
                    sx.fillStyle = (x + y) % 2 ? '#efd7a2' : '#f6e3b8'; sx.fillRect(X - 35 * k, Y - 26 * k, 70 * k, 50 * k);
                }
                if (AK_YON[c] && !G.ciz(sx, 'oluk', X, Y, k)) { sx.fillStyle = '#3fbfdc'; sx.fillRect(X - 29 * k, Y - 21 * k, 58 * k, 40 * k); }
                if (c === 'B') G.ciz(sx, 'simit', X, Y, k * 0.98);
                if (c === '#') golge(sx, X, Y + 6 * k, 32 * k, 17 * k, 0.32);
                if (c === 'S') golge(sx, X, Y - 2 * k, 34 * k, 18 * k, 0.30);
                if (c === 'o') golge(sx, X, Y + 3 * k, 27 * k, 15 * k, 0.26);
            }
        }

        /** Haritanın çevresindeki mercanlar, yosunlar: boş kalan yere, haritaya değmeden, hep aynı düzende. */
        function suslerCiz(D) {
            const L = [], ad = 104 * Math.max(0.75, Math.min(1.25, k)), o = Math.max(0.62, Math.min(1.5, k * 0.88));
            const dolu = (X, Y, p) => {
                for (let y = 0; y < H.boy; y++) for (let x = 0; x < H.en; x++) {
                    if (kare(x, y) !== ' ' && Math.abs(px(x) - X) < (KG / 2 + p) * k && Y > py(y) - (KY / 2 + p * 0.7) * k && Y < py(y) + (KY / 2 + p * 1.55 + 12) * k) return true;
                }
                return false;
            };
            for (let j = 0; j * ad * 0.72 < boy + ad; j++) for (let i = 0; i * ad < en + ad; i++) {
                const z = zar(i + 3, j + 5, dunya);
                if (z > 0.66) continue;
                const X = (i + 0.15 + 0.7 * zar(i, j, dunya + 9)) * ad, Y = (j + 0.3 + 0.6 * zar(j, i, dunya + 4)) * ad * 0.72;
                const ad2 = D.sus[Math.floor(zar(i, j, dunya + 20) * D.sus.length)], kucuk = ad2[0] === 's';
                if (dolu(X, Y, kucuk ? 16 : 34) || (Y < payi.ust + 26 && X > en * 0.2 && X < en * 0.8)) continue;
                L.push([Y, X, ad2, kucuk, zar(j, i, 77) < 0.5]);
            }
            // haritanın içindeki boşluklar: çukurda kalmış küçük süsler
            for (let y = 0; y < H.boy; y++) for (let x = 0; x < H.en; x++) {
                if (kare(x, y) !== ' ' || zar(x, y, tohum + 40) > 0.5) continue;
                L.push([py(y) + 10 * k, px(x), D.sus[Math.floor(zar(x, y, tohum + 3) * D.sus.length)], true, false, 0.62]);
            }
            L.sort((a, b) => a[0] - b[0]);
            const kat = document.createElement('canvas'), kx = kat.getContext('2d');
            kat.width = sabit.width; kat.height = sabit.height;
            kx.setTransform(dpr, 0, 0, dpr, 0, 0);
            kx.imageSmoothingQuality = 'high';
            for (const [Y, X, a, kucuk, ayna, ol] of L) {
                const q = ol ? k * (a[0] === 's' ? 0.85 : ol) : o * (kucuk ? 0.85 : 1);
                golge(sx, X, Y + 2 * q, (a[0] === 's' ? 17 : 30) * q, (a[0] === 's' ? 9 : 14) * q, 0.24);
                G.ciz(kx, a, X, Y, q, { aynala: ayna });
            }
            // süsler suyun arkasında kalır: soluk ve mavimsi. Çocuk onları karedeki engellerle karıştırmasın
            kx.globalCompositeOperation = 'source-atop';
            kx.fillStyle = D.renk || '#5cc6cf';
            kx.globalAlpha = dunya === 6 ? 0.36 : 0.42;
            kx.fillRect(0, 0, en, boy);
            sx.save();
            sx.setTransform(1, 0, 0, 1, 0, 0);
            sx.globalAlpha = 0.88;
            sx.drawImage(kat, 0, 0);
            sx.restore();
        }

        // ------------------------------------------------ her karede çizilenler
        function akintiCiz(x, y, yon) {
            const X = px(x), Y = py(y), a = Math.atan2(yon[1], yon[0]), w = yon[0] ? 58 : 44;
            ctx.save();
            ctx.translate(X, Y - 1 * k);
            ctx.scale(k, k * 0.76);
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(-29, -28, 58, 54, 9) : ctx.rect(-29, -28, 58, 54);
            ctx.clip();
            ctx.rotate(a);
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            const kay = az ? 0.5 : (t * 0.9) % 1;
            for (let i = -1; i < 3; i++) {
                const u = (i + kay) * 24 - 24;
                ctx.globalAlpha = 0.95 * kisit((w / 2 + 6 - Math.abs(u)) / 16, 0, 1);
                ctx.strokeStyle = '#0f6f97'; ctx.lineWidth = 11;
                ctx.beginPath(); ctx.moveTo(u - 6, -13); ctx.lineTo(u + 6, 0); ctx.lineTo(u - 6, 13); ctx.stroke();
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6.5;
                ctx.stroke();
            }
            ctx.restore();
        }

        /** Ayağın altındaki renkli halka: "bu benim" */
        function halkaCiz(R) {
            ctx.save();
            ctx.strokeStyle = ROBOT[R.tur].halka; ctx.lineWidth = 5 * k; ctx.globalAlpha = 0.95;
            ctx.beginPath(); ctx.ellipse(px(R.x) + R.dx * k, py(R.y) + (9 + R.dy) * k, 27 * k, 13 * k, 0, 0, 6.3); ctx.stroke();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6 * k; ctx.stroke();
            ctx.restore();
        }
        function kopukCiz(robot) {
            if (!robot.gorunur) return;
            if (ikili && robot !== dost) halkaCiz(robot);
            const X = px(robot.x) + robot.dx * k, Y = py(robot.y) + (9 + robot.dy) * k, z = robot.kalk * k;
            golge(ctx, X, Y - 1 * k, (24 - Math.min(10, robot.kalk * 0.12)) * k, (11 - Math.min(5, robot.kalk * 0.05)) * k, 0.36);
            const c = { on: 'on', yan: 'yan', arka: 'arka' }[robot.yon === 'D' ? 'on' : robot.yon === 'U' ? 'arka' : 'yan'];
            let ad, ayna = robot.yon === 'L', ex = 1, ey = 1;
            const n = Math.floor(robot.yol * 11.6);                      // karede ~1,45 adım çevrimi: ayak kaymaz
            if (robot.hal === 'yuru') {
                const f = ((n % 8) + 8) % 8;
                if (c === 'yan') ad = 'yan_yuru_' + f;
                else { ad = `${c}_yuru_${f % 4}`; ayna = f >= 4; }
            } else if (robot.hal === 'bip') ad = 'bip_' + (Math.floor(robot.t * 9) % 2);
            else if (robot.hal === 'sevinc') { ad = 'sevinc_' + [1, 0, 2, 0][Math.floor(robot.t * 5) % 4]; ayna = false; }
            else if (robot.hal === 'topla') { ad = 'topla'; ayna = false; }
            else {
                const goz = (t % 3.4) < 0.13;
                ad = c === 'arka' ? 'arka_dur' : goz ? c + '_kirp' : c + '_dur';
                if (!az) { const e = Math.sin(t * 2.6) * 0.012; ex = 1 - e; ey = 1 + e; }
            }
            if (!parca(ad, X, Y - z, k * 0.98, { aynala: ayna, ex, ey, don: robot.don || 0 }, 0, robot.tur === 'dalga' ? DALGA : G)) {
                ctx.fillStyle = ROBOT[robot.tur].renk; ctx.beginPath(); ctx.arc(X, Y - z - 30 * k, 24 * k, 0, 6.3); ctx.fill();
                ctx.fillStyle = '#17405a'; ctx.beginPath(); ctx.arc(X - 8 * k, Y - z - 32 * k, 4 * k, 0, 6.3); ctx.arc(X + 8 * k, Y - z - 32 * k, 4 * k, 0, 6.3); ctx.fill();
            }
            if (robot.balon) parca('baloncuk', X, Y - z - 38 * k, k * 1.85 * robot.balon, { alfa: 0.95 }, k * 1.85);
        }

        function yildizParla(X, Y, r, alfa, renk) {
            ctx.save();
            ctx.globalAlpha = kisit(alfa, 0, 1);
            ctx.translate(X, Y);
            ctx.fillStyle = renk || '#fff';
            ctx.beginPath();
            for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.28 : r, a = i * Math.PI / 4; ctx.lineTo(q * Math.cos(a), q * Math.sin(a)); }
            ctx.fill();
            ctx.restore();
        }

        function nesneCiz(x, y, c) {
            const X = px(x), Y = py(y);
            if (c === '#') {
                const ad = engelAdi(x, y);
                if (ad.startsWith('kristal')) {                          // mağarayı kristaller aydınlatır
                    leke(ad.endsWith('1') ? '214, 150, 255' : '130, 240, 255', X, Y - 14 * k, 62 * k, 62 * k, 0.62 * (az ? 0.8 : 0.72 + 0.28 * Math.sin(t * 1.6 + x + y * 2)));
                }
                if (!parca(ad, X, Y + 8 * k, k * 0.95, { aynala: zar(y, x, tohum + 1) < 0.5 })) { ctx.fillStyle = '#5e7c93'; ctx.beginPath(); ctx.ellipse(X, Y - 6 * k, 26 * k, 20 * k, 0, 0, 6.3); ctx.fill(); }
            } else if (c === 'S') {
                const s = gor.sandik, i = s.u > 0.66 ? 2 : s.u > 0.15 ? 1 : 0;
                const sal = s.salla > 0 ? Math.sin(s.salla * 40) * 3 * s.salla : 0;
                if (!s.u && !az) {                                      // kapalı sandık arada bir parlar: hedef burası
                    const u = (t * 0.55) % 1;
                    if (u < 0.5) yildizParla(X + 15 * k, Y - 40 * k, 13 * k * Math.sin(u * 2 * Math.PI), 0.95, '#fff6c8');
                }
                if (s.u > 0.4) {
                    leke('255, 232, 130', X, Y - 28 * k, 74 * k, 74 * k, 0.8 * s.u);
                }
                const esne = s.u > 0 && s.u < 1 ? 1 + 0.10 * Math.sin(s.u * Math.PI) : 1;
                if (!parca('sandik_' + i, X + sal * k, Y - 6 * k, k * 0.98, { ey: esne, ex: 2 - esne })) { ctx.fillStyle = '#b4693a'; ctx.fillRect(X - 24 * k, Y - 36 * k, 48 * k, 34 * k); }
            } else if (c === 'o') {
                const i = gor.inci.find((q) => q.x === x && q.y === y);
                parca('inci_yuva', X, Y + 6 * k, k * 0.98);
                if (i.u < 1) {
                    const s = az ? 0 : Math.sin(t * 2.4 + i.no * 2) * 1.6, u = yumusak(i.u);
                    const YY = Y - (13 + s + 62 * u) * k;
                    if (!parca('inci', X, YY, k * (1 + 0.5 * u), { alfa: 1 - Math.max(0, i.u - 0.6) * 2.5 }, k)) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X, YY, 11 * k, 0, 6.3); ctx.fill(); }
                    if (!i.u && !az) { const v = (t * 0.6 + i.no * 0.37) % 1; if (v < 0.4) yildizParla(X + 8 * k, YY - 8 * k, 9 * k * Math.sin(v * 2.5 * Math.PI), 0.95); }
                }
            } else if (KmMotor.KAPI[c]) {
                const q = gor.kapi.find((v) => v.x === x && v.y === y), r = q.renk;
                if (q.u < 1) {
                    golge(ctx, X, Y + 4 * k, 34 * k, 14 * k, 0.3 * (1 - q.u));
                    const nef = az || q.u ? 0 : Math.sin(t * 1.7) * 0.02;
                    if (!parca(`kapi${r}_0`, X, Y + 10 * k, k * 0.92, { ey: (1 - 0.82 * yumusak(q.u)) * (1 + nef), ex: 1 - nef, alfa: 1 - Math.max(0, q.u - 0.75) * 4 })) { ctx.fillStyle = r === 1 ? '#7a4fd6' : '#f07a1c'; ctx.fillRect(X - 28 * k, Y - 30 * k, 56 * k, 40 * k); }
                }
            }
        }
        function yerdekiCiz(x, y, c) {
            if (AK_YON[c]) akintiCiz(x, y, AK_YON[c]);
            else if (KmMotor.DUGME[c]) {
                const q = gor.dugme.find((v) => v.x === x && v.y === y);
                if (!parca(`dugme${q.renk}_${q.bas ? 1 : 0}`, px(x), py(y), k * 1.02)) { ctx.fillStyle = q.renk === 1 ? '#7a4fd6' : '#f07a1c'; ctx.beginPath(); ctx.ellipse(px(x), py(y), 20 * k, 13 * k, 0, 0, 6.3); ctx.fill(); }
            } else if (KmMotor.KAPI[c]) {
                const q = gor.kapi.find((v) => v.x === x && v.y === y);
                if (q.u > 0.5) parca(`kapi${q.renk}_1`, px(x), py(y), k * 0.98, { alfa: (q.u - 0.5) * 2 });
            }
        }
        function kareIsigi(x, y, renk, alfa) {
            ctx.save();
            ctx.globalAlpha = alfa;
            ctx.fillStyle = renk; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * k;
            ctx.beginPath();
            const X = px(x) - 33 * k, Y = py(y) - 25 * k;
            ctx.roundRect ? ctx.roundRect(X, Y, 66 * k, 48 * k, 10 * k) : ctx.rect(X, Y, 66 * k, 48 * k);
            ctx.fill(); ctx.stroke();
            ctx.restore();
        }

        /** Kırılmış ışık ağı ve huzmeler: üçte bir boydaki kendi katmanına çizilir, büyütmeyi tarayıcı yapar. */
        function isikCiz() {
            const a = isikAgi(), w = isik.width, h = isik.height;
            ix.setTransform(1, 0, 0, 1, 0, 0);
            ix.clearRect(0, 0, w, h);
            for (const [b, vx, vy, al] of [[0.67, 3, 1.7, 0.19], [0.97, -2.3, 2, 0.15]]) {
                const n = 192 * b, kx = ((t * vx) % n + n) % n, ky = ((t * vy) % (n * 0.75) + n) % (n * 0.75);
                ix.globalAlpha = al;
                for (let y = ky - n * 0.75; y < h; y += n * 0.75) for (let x = kx - n; x < w; x += n) ix.drawImage(a, x, y, n, n * 0.75);
            }
            // yüzeyden süzülen ışık huzmeleri (kenarları yumuşak)
            const huzme = isikHuzmesi();
            for (let i = 0; i < 4; i++) {
                const x = w * (0.04 + 0.27 * i) + Math.sin(t * 0.23 + i * 1.7) * w * 0.05, g = Math.max(30, w * (0.13 + 0.06 * (i % 2)));
                ix.globalAlpha = 0.24 + 0.08 * Math.sin(t * 0.5 + i * 2.1);
                ix.setTransform(1, 0, 0.36, 1, x, 0);
                ix.drawImage(huzme, -g / 2, -3, g, h * 1.02);
            }
        }

        function balikCiz(g) {
            for (const b of baliklar) {
                if ((b.bekle -= g) > 0) continue;
                b.u += b.h * g * 1.6;
                if (b.u > 1.12) { b.u = -0.12; b.bekle = 2 + Math.random() * 7; b.yon = Math.random() < 0.5 ? -1 : 1; continue; }
                const X = (b.yon > 0 ? b.u : 1 - b.u) * en, Y = b.y * boy + Math.sin(t * 1.3 + b.i) * 6, o = Math.max(0.6, Math.min(1.1, k * 0.7));
                golge(ctx, X, Y + 30 * o, 18 * o, 6 * o, 0.14);
                parca(`balik_${b.i}${Math.floor(t * 5 + b.i) % 2}`, X, Y, o, { aynala: b.yon < 0, alfa: 0.92 });
            }
        }

        function ciz(gecen) {
            if (kapandi || !H) return;
            const g = Math.min(0.1, Math.max(0, gecen));
            // Yavaş cihaz: önce ışık seyrek yenilenir, sonra çözünürlük kademe kademe düşer
            if (gecen > 0.001 && gecen < 0.4 && ++kareSay > 20) {       // ilk kareler (resim hazırlığı) sayılmaz
                kareTop += gecen;
                if (kareSay >= 60) {
                    const ort = kareTop / 40;
                    if (ort > 0.030) { if (isikAra < 4) isikAra *= 2; else if (kalite > 0.72) { kalite *= 0.85; boyutla(); } }
                    kareTop = kareSay = 0;
                }
            }
            t += g; robot.t += g; kareNo++;
            if (dost) { dost.t += g; DALGA.tazele(); }
            G.tazele();
            if (kirli || sabit.width !== tuval.width || sabit.height !== tuval.height) sabitCiz();
            if (!isikCizildi || (!az && kareNo % isikAra === 0)) { isikCizildi = true; isikCiz(); }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, en, boy);

            gor.inci.forEach((i) => { i.u = i.alindi ? Math.min(1, i.u + g / 0.55) : Math.max(0, i.u - g / 0.25); });
            gor.kapi.forEach((q) => { q.u = q.acik ? Math.min(1, q.u + g / 0.45) : Math.max(0, q.u - g / 0.3); });
            const s = gor.sandik;
            s.salla = Math.max(0, s.salla - g);
            if (s.acik) s.u = Math.min(1, s.u + g / 0.42);

            // yerdekiler ve ışıklar
            if (gor.ipucu) gor.ipucu.forEach((q, i) => kareIsigi(q.x, q.y, '#ffe45c', 0.35 + 0.35 * Math.max(0, Math.sin(t * 3.2 - i * 0.9))));
            for (let y = 0; y < H.boy; y++) for (let x = 0; x < H.en; x++) yerdekiCiz(x, y, kare(x, y));
            izler.forEach((i) => { if (i.sil) i.o -= g * 2.2; });
            izler = izler.filter((i) => i.o > 0);
            for (const i of izler) {
                ctx.globalAlpha = 0.30 * i.o; ctx.fillStyle = i.renk || '#6b4a2a';
                ctx.beginPath(); ctx.ellipse(ox + i.x * k, oy + i.y * k, (i.yatay ? 5.2 : 3.4) * k, (i.yatay ? 2.7 : 3.9) * k, 0, 0, 6.3); ctx.fill();
            }
            ctx.globalAlpha = 1;
            if (gor.uyari) kareIsigi(gor.uyari.x, gor.uyari.y, '#ff6a55', 0.25 + 0.25 * Math.sin(t * 6));

            // ayaktakiler: arkadan öne
            const satir = (R) => { const y = Math.round(R.y + R.dy / KY); return R.hal === 'balon' || R.kalk > 60 || y < 0 || y >= H.boy ? H.boy : y; };       // H.boy: havada ya da haritanın dışında, en üste çizilir
            const ayakta = (dost ? [dost, robot] : [robot]).map((R) => [satir(R), R]);         // aynı satırda çocuğun kendi robotu öndedir
            for (let y = 0; y <= H.boy; y++) {
                if (y < H.boy) for (let x = 0; x < H.en; x++) nesneCiz(x, y, kare(x, y));
                if (halkaU !== null && H.sandik.y === y) beklemeCiz();
                for (const [s, R] of ayakta) if (s === y) kopukCiz(R);
            }
            if (etiket) etiketCiz(g);

            hazineCiz(g);
            balikCiz(g);
            tanelerCiz(g);
        }

        /** Önce varan bekliyor: sandığın çevresindeki ışık halkası yavaşça kapanır (sayı yok, telaş yok). */
        function beklemeCiz() {
            const X = px(H.sandik.x), Y = py(H.sandik.y) - 2 * k, a = az ? 0.7 : 0.7 + 0.2 * Math.sin(t * 3);
            leke('255, 240, 150', X, Y - 14 * k, 62 * k, 50 * k, 0.45 * a);
            ctx.save();
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.9; ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'; ctx.lineWidth = 7 * k;
            ctx.beginPath(); ctx.ellipse(X, Y, 35 * k, 23 * k, 0, 0, 6.3); ctx.stroke();
            ctx.strokeStyle = '#ff9d1e'; ctx.lineWidth = 4.5 * k;
            ctx.beginPath(); ctx.ellipse(X, Y, 35 * k, 23 * k, 0, -Math.PI / 2, -Math.PI / 2 + 6.283 * kisit(halkaU, 0.001, 1)); ctx.stroke();
            ctx.restore();
        }
        /** "Sen": çocuğun kendi robotunun üstünde, sandığın ilk saniyelerinde. */
        function etiketCiz(g) {
            etiket.t -= g;
            if (etiket.t <= 0) { etiket = null; return; }
            const b = Math.max(15, 17 * k), X = px(robot.x) + robot.dx * k, a = kisit(etiket.t / 0.3, 0, 1);
            ctx.save();
            ctx.font = `800 ${b}px Nunito, sans-serif`;
            const w = ctx.measureText(etiket.yazi).width + b * 1.1, h = b * 1.45, Y = Math.max(h + 2, py(robot.y) - (92 + robot.kalk) * k - (az ? 0 : Math.abs(Math.sin(t * 3)) * 4 * k));
            ctx.globalAlpha = a;
            ctx.fillStyle = '#17405a';
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(X - w / 2, Y - h, w, h, h / 2) : ctx.rect(X - w / 2, Y - h, w, h);
            ctx.moveTo(X - b * 0.4, Y - 1); ctx.lineTo(X + b * 0.4, Y - 1); ctx.lineTo(X, Y + b * 0.42);
            ctx.fill();
            ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(etiket.yazi, X, Y - h / 2 + b * 0.05);
            ctx.restore();
        }

        function hazineCiz(g) {
            const s = gor.sandik;
            if (!s.hazine) return;
            s.ht += g;
            const u = kisit((s.ht - 0.28) / 0.55, 0, 1), e = 1 - Math.pow(1 - u, 3);
            if (u <= 0) return;
            const X = px(H.sandik.x), o = Math.max(k, 0.9), yer = Math.max(payi.ust + 40 * o, py(H.sandik.y) - 100 * o), Y = py(H.sandik.y) - 30 * k + (yer - py(H.sandik.y) + 30 * k) * e;
            ctx.save();                                                  // arkasında dönen ışık demetleri
            ctx.translate(X, Y); ctx.rotate(az ? 0 : t * 0.5); ctx.globalAlpha = 0.75 * e;
            const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 62 * o);
            gr.addColorStop(0, 'rgba(255, 246, 190, 0.95)'); gr.addColorStop(1, 'rgba(255, 246, 190, 0)');
            ctx.fillStyle = gr;
            for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(0, 0); const a = i * 2 * Math.PI / 9; ctx.arc(0, 0, 62 * o, a, a + 0.36); ctx.fill(); }
            ctx.restore();
            parca('hazine_' + s.hazine, X, Y + (az ? 0 : Math.sin(s.ht * 3) * 2 * o), o * 1.15 * (0.35 + 0.65 * e), null, o * 1.15);
        }

        function tanelerCiz(g) {
            if (!az && Math.random() < g * 0.9) kabarcik.push({ x: Math.random() * en, y: boy + 10, r: 2 + Math.random() * 4.5, h: 26 + Math.random() * 30, f: Math.random() * 6, o: 0.75 });
            kabarcik = kabarcik.filter((b) => { b.y -= b.h * g; b.x += Math.sin(t * 2 + b.f) * 10 * g; if (b.omur !== undefined && (b.omur -= g) < 0) return false; return b.y > -20; });
            for (const b of kabarcik) parca('baloncuk', b.x, b.y, b.r / 26, { alfa: b.o }, 0.3);
            parilti = parilti.filter((p) => (p.o += g / p.sure) < 1);
            for (const p of parilti) yildizParla(p.x + p.vx * p.o, p.y + p.vy * p.o + 40 * p.o * p.o, p.r * (1 - p.o * 0.6), 1 - p.o, p.renk);
        }

        const RENKLER = ['#ffe45c', '#ffffff', '#ff9aa8', '#8fe6ff'];
        function sac(X, Y, n, gucu) {
            for (let i = 0; i < (az ? Math.ceil(n / 3) : n); i++) {
                const a = Math.random() * 6.3, q = (0.4 + Math.random() * 0.6) * gucu;
                parilti.push({ x: X, y: Y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - gucu * 0.3, r: (5 + Math.random() * 7) * Math.max(0.8, k * 0.8), o: 0, sure: 0.55 + Math.random() * 0.45, renk: RENKLER[i % 4] });
            }
        }
        function kopur(n, R = robot) {
            const X = px(R.x) + R.dx * k, Y = py(R.y) - 52 * k;
            for (let i = 0; i < n; i++) kabarcik.push({ x: X + (Math.random() - 0.5) * 34 * k, y: Y + (Math.random() - 0.5) * 16 * k, r: (3 + Math.random() * 5) * Math.max(0.8, k), h: 46 + Math.random() * 50, f: Math.random() * 6, o: 0.95, omur: 1.3 });
        }

        boyutla();
        return {
            hazir, robot, dost, bolum, geri, ciz,
            etiket(yazi, sn) { etiket = yazi ? { yazi, t: sn } : null; },
            bekleme(u) { halkaU = u; },
            /** R yürürken `yol` kadar ilerledi; izli: kumda ayak izi bırakır. */
            adimla(R, yol, izli, renk) {
                if (izli && Math.floor((R.yol + yol) * 5) !== Math.floor(R.yol * 5)) {
                    const s = Math.floor(R.yol * 5) % 2 ? 1 : -1, d = KmMotor.YON[R.yon];
                    this.iz(R.x + (d.dy ? s * 0.10 : 0), R.y + (d.dx ? s * 0.09 : 0), !!d.dx, renk);
                }
                R.yol += yol;
            },
            /** Baloncukla gidiş: a = { ax, ay, dy } çıkış yeri, b hedef kare, u 0..1. */
            baloncuk(R, a, b, u) {
                const e = u * u * (3 - 2 * u);
                R.hal = 'dur'; R.yon = 'D';
                R.balon = Math.min(1, u * 5) * (u > 0.94 ? (1 - u) / 0.06 : 1);
                R.x = a.ax + (b.x - a.ax) * e; R.y = a.ay + (b.y - a.ay) * e; R.dy = a.dy * (1 - e);
                R.kalk = Math.sin(u * Math.PI) * 46;
            },
            pay(p) { const y = { ...payi, ...p }; if (JSON.stringify(y) !== JSON.stringify(payi)) { payi = y; yerles(); } },
            /** Karenin css boyu (px): testler ve ölçüm için. */
            kareBoyu: () => KG * k,
            keskinlik: () => kalite,
            yer: (x, y) => ({ x: px(x), y: py(y) }),
            engelAdi: (x, y) => NESNE_ADI[engelAdi(x, y).split('_')[0]],
            inciAl(no) { const i = gor.inci[no]; i.alindi = true; sac(px(i.x), py(i.y) - 24 * k, 10, 70 * k); },
            dugmeBas(renk) { gor.dugme.forEach((q) => { if (q.renk === renk) { q.bas = true; sac(px(q.x), py(q.y) - 8 * k, 6, 40 * k); } }); gor.kapi.forEach((q) => { if (q.renk === renk) q.acik = true; }); },
            sandikSalla() { gor.sandik.salla = 0.6; },
            sandikAc(hazine) { Object.assign(gor.sandik, { acik: true, hazine, ht: 0 }); sac(px(H.sandik.x), py(H.sandik.y) - 34 * k, 22, 130 * k); },
            ipucu(kareler) { gor.ipucu = kareler; },
            uyari(q) { gor.uyari = q; },
            kopur,
            iz(X, Y, yatay, renk) { izler.push({ x: (X + 0.5) * KG, y: (Y + 0.5) * KY + 9, o: 1, yatay, renk }); if (izler.length > 160) izler.shift(); },
            /** renk verilmezse çocuğun kendi izleri silinir. */
            izSil(renk) { izler.forEach((i) => { if (i.renk === renk) i.sil = true; }); },
            hazineResmi: (ad, boyu, sinif) => G.oge('hazine_' + ad, boyu, sinif),
            kapat() { kapandi = true; if (gozcu) gozcu.disconnect(); else window.removeEventListener('resize', boyutla); },
        };
    }

    return { kur, DUNYA };
})();
