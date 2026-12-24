/* ============================================
   Tuval motoru — piksel çizim aracı, DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Renk: 0 = boş kare, değilse 0x1000000 | 0xRRGGBB. Katman = Uint32Array(n × n).
   Belge: { n, kareler: [[kat0, kat1, kat2], …], goz: [1, 1, 1], hiz: 0-2, cizgi, yazi }   kat2 en üsttedir.
     cizgi: hazır boyama resmi. Çizgiler kat2'de KİLİTLİ durur, çocuk yalnız alttaki iki kata boyar (T.boyaKati()); hiçbir araç çizgiye dokunmaz.
     yazi: resme yazı ya da harf konmuş (gönderirken ad uyarısı için; cihazda kalır).
   T = Motor.ac(belge): bir çizim oturumu. Katman dizileri yazıldıktan sonra DEĞİŞMEZ; her adım yalnız dokunduğu katmanı kopyalar.
     Geçmiş bu yüzden ucuzdur: adım = dizilere işaret eden küçük bir liste (GECMIS adım saklanır).
     v = T.vurus(arac, ayar, x, y) → v.nokta(x, y) … v.bitir() | v.iptal()      ayar: { renk, renk2, boy, ayna, dolu, koyu, tum, rastgele }
     T.kova / T.kenar / T.yapistir / T.temizle / T.boyutla / T.kare* / T.kat*    her biri tek adım
     Kolay görünümde kat yoktur: T.kolayKat() çizmeden önce üstte görünen kata geçer, kova { akilli } her kareyi göründüğü katta boyar, silgi { tum } hepsinden siler
     P = T.parcaKes(x0, y0, x1, y1) | T.parcaBagli(x, y) → parça elde, adım AÇIK kalır; T.birak(izler) ya da T.vazgec() kapatır
   Parça: { en, boy, px }   (damga, yazı, kesilen seçim)
   Kayıt: Motor.paketle(belge) ↔ Motor.coz(kayıt); Motor.album(depo) cihazdaki çizimler. GIF: Motor.gif(…)
   Çizim Kutusu: Motor.duzYaz(belge | T) → { v, en, boy, hiz, p, k }; Motor.duzOku(kayıt) → { en, boy, hiz, kareler } ya da null
   ============================================ */
/* global module, require */
(function (kok) {
    'use strict';

    const VERI = (typeof module !== 'undefined' && module.exports) ? require('./tuval-veri') : kok.TuvalVeri;
    const BOYLAR = [16, 24, 32, 48, 64], KAT = 3, EN_COK_KARE = 12, GECMIS = 100;
    const HIZLAR = [500, 250, 120];                       // kare süresi (ms): kaplumbağa, kedi, tavşan
    const YAN = 1, DIKEY = 2;                             // ayna bitleri: 0 kapalı, 1 yan, 2 dikey, 3 dörtlü

    const renk = (h) => (0x1000000 | parseInt(h.slice(1), 16)) >>> 0;
    const hex = (v) => '#' + (v & 0xffffff).toString(16).padStart(6, '0');
    const bosKat = (n) => new Uint32Array(n * n);
    const bosKare = (n) => Array.from({ length: KAT }, () => bosKat(n));
    const yeni = (n) => ({ n: n || 32, kareler: [bosKare(n || 32)], goz: [1, 1, 1], hiz: 1, cizgi: false, yazi: false });
    const parca = (en, boy, px) => ({ en, boy, px: px || new Uint32Array(en * boy) });
    const bosMu = (d) => { for (let i = 0; i < d.length; i++) if (d[i]) return false; return true; };

    // ---- Renk karıştırma ----
    function karistir(v, w, k) {
        const f = (s) => Math.round(((v >> s) & 255) * (1 - k) + ((w >> s) & 255) * k) << s;
        return (0x1000000 | f(16) | f(8) | f(0)) >>> 0;
    }
    const aydinlat = (v) => karistir(v, 0xffffff, 0.2);
    const koyult = (v) => karistir(v, 0x10102a, 0.18);
    /** ton 0-360, acik 0-100 → canlı renk (iki sürgülü "kendi rengim") */
    function tondan(ton, acik) {
        const l = 0.12 + 0.80 * acik / 100, s = 0.86, a = s * Math.min(l, 1 - l);
        const f = (m) => { const k = (m + ton / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
        return (0x1000000 | (f(0) << 16) | (f(8) << 8) | f(4)) >>> 0;
    }

    // ---- Geometri ----
    function cizgi(x0, y0, x1, y1, f) {                   // Bresenham: hızlı sürüklemede boşluk kalmaz
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        let e = dx + dy;
        for (;;) {
            f(x0, y0);
            if (x0 === x1 && y0 === y1) return;
            const e2 = 2 * e;
            if (e2 >= dy) { e += dy; x0 += sx; }
            if (e2 <= dx) { e += dx; y0 += sy; }
        }
    }
    function dortgen(x0, y0, x1, y1, dolu, b, f) {
        const a = Math.min(x0, x1), c = Math.max(x0, x1), u = Math.min(y0, y1), d = Math.max(y0, y1);
        for (let y = u; y <= d; y++) for (let x = a; x <= c; x++) if (dolu || x < a + b || x > c - b || y < u + b || y > d - b) f(x, y);
    }
    function daire(x0, y0, x1, y1, dolu, b, f) {
        const a = Math.min(x0, x1), c = Math.max(x0, x1), u = Math.min(y0, y1), d = Math.max(y0, y1);
        const mx = (a + c) / 2, my = (u + d) / 2, rx = (c - a + 1) / 2, ry = (d - u + 1) / 2;
        const ic = (x, y, p) => rx - p > 0 && ry - p > 0 && ((x - mx) / (rx - p)) ** 2 + ((y - my) / (ry - p)) ** 2 <= 1;
        for (let y = u; y <= d; y++) {
            for (let x = a; x <= c; x++) {
                if (!ic(x, y, 0)) continue;
                const kenar = !ic(x - 1, y, 0) || !ic(x + 1, y, 0) || !ic(x, y - 1, 0) || !ic(x, y + 1, 0);
                if (dolu || kenar || (b > 1 && !ic(x, y, b))) f(x, y);
            }
        }
    }

    // ---- Parça işlemleri ----
    function yanCevir(p) { const r = parca(p.en, p.boy); for (let y = 0; y < p.boy; y++) for (let x = 0; x < p.en; x++) r.px[y * p.en + x] = p.px[y * p.en + p.en - 1 - x]; return r; }
    function dikeyCevir(p) { const r = parca(p.en, p.boy); for (let y = 0; y < p.boy; y++) r.px.set(p.px.subarray((p.boy - 1 - y) * p.en, (p.boy - y) * p.en), y * p.en); return r; }
    function dondur(p) { const r = parca(p.boy, p.en); for (let y = 0; y < p.boy; y++) for (let x = 0; x < p.en; x++) r.px[x * r.en + r.en - 1 - y] = p.px[y * p.en + x]; return r; }
    /** Yarı boy: 2 × 2 kareden en çok geçen renk, eşitlikte koyusu (kenar çizgisi kaybolmasın) */
    function yarila(p) {
        const en = Math.ceil(p.en / 2), boy = Math.ceil(p.boy / 2), y = parca(en, boy), isik = (v) => ((v >> 16) & 255) * 3 + ((v >> 8) & 255) * 6 + (v & 255);
        for (let i = 0; i < y.px.length; i++) {
            const x0 = (i % en) * 2, y0 = Math.floor(i / en) * 2, say = new Map();
            let bos = 0;
            for (let k = 0; k < 4; k++) { const a = x0 + (k & 1), b = y0 + (k >> 1), v = a < p.en && b < p.boy ? p.px[b * p.en + a] : 0; if (v) say.set(v, (say.get(v) || 0) + 1); else bos++; }
            if (bos < 3) y.px[i] = [...say].sort((a, b) => b[1] - a[1] || isik(a[0]) - isik(b[0]))[0][0];
        }
        return y;
    }
    function buyut(p, k) {
        if (k === 1) return p;
        const r = parca(p.en * k, p.boy * k);
        for (let y = 0; y < r.boy; y++) for (let x = 0; x < r.en; x++) r.px[y * r.en + x] = p.px[Math.floor(y / k) * p.en + Math.floor(x / k)];
        return r;
    }
    /** İstenen boya getirir. Her yeni kare, altında kalan karelerin en çok yer kaplayan rengini alır (eşitse koyusu: kenar çizgisi kopmasın) */
    function olcekle(p, en, boy) {
        if (en === p.en && boy === p.boy) return p;
        if (en % p.en === 0 && en / p.en === boy / p.boy) return buyut(p, en / p.en);
        const r = parca(en, boy), a = p.en / en, b = p.boy / boy, isik = (v) => ((v >> 16) & 255) * 3 + ((v >> 8) & 255) * 6 + (v & 255);
        for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) {
            const say = new Map(), x0 = x * a, x1 = x0 + a, y0 = y * b, y1 = y0 + b;
            let var_ = 0, iyi = 0, cok = 0;
            for (let v = Math.floor(y0); v < p.boy && v < y1 - 1e-9; v++) for (let u = Math.floor(x0); u < p.en && u < x1 - 1e-9; u++) {
                const renk_ = p.px[v * p.en + u], alan = (Math.min(x1, u + 1) - Math.max(x0, u)) * (Math.min(y1, v + 1) - Math.max(y0, v));
                if (renk_) { say.set(renk_, (say.get(renk_) || 0) + alan); var_ += alan; }
            }
            if (var_ < a * b * 0.45) continue;
            for (const [q, s] of say) if (s > cok + 1e-6 || (s > cok - 1e-6 && isik(q) < isik(iyi))) { iyi = q; cok = s; }
            r.px[y * en + x] = iyi;
        }
        return r;
    }
    /** Kutudaki bir boy: { p, k } tam kat ya da { p, en, boy } serbest */
    const parcaBoyu = (a) => (a.en ? [a.en, a.boy] : [a.p.en * a.k, a.p.boy * a.k]);
    const parcaYap = (a) => (a.en ? olcekle(a.p, a.en, a.boy) : buyut(a.p, a.k));
    /** asil: çizildiği gibi duran boylar [{ p, k }]. Uzun kenarı alt'tan ust'e kadar HER kare boyunu üretir; asıl boy varsa o kullanılır.
        Ara boy, kendinden büyük en yakın resimden küçültülür; büyüğü yoksa en büyüğünden büyütülür. */
    function serbestBoylar(asil, alt, ust) {
        const enb = (a) => Math.max(...parcaBoyu(a)), var_ = new Map(asil.map((a) => [enb(a), Object.assign({ asil: true }, a)])), kok = [...new Set(asil.map((a) => a.p))].sort((a, b) => Math.max(a.en, a.boy) - Math.max(b.en, b.boy)), L = [];
        for (let s = Math.min(alt, ...var_.keys()); s <= Math.max(ust, Math.min(...var_.keys())); s++) {
            if (var_.has(s)) { L.push(var_.get(s)); continue; }
            const p = kok.find((q) => Math.max(q.en, q.boy) > s) || kok[kok.length - 1], u = Math.max(p.en, p.boy);
            L.push({ p, en: Math.max(1, Math.round(p.en * s / u)), boy: Math.max(1, Math.round(p.boy * s / u)) });
        }
        return L;
    }
    /** Büyüt / Küçült düğmesi: yaklaşık yedide bir adım; arada asıl (en temiz) boy varsa orada durur. Yer kalmadıysa aynı sıra */
    function boyAdimi(L, sira, yon) {
        const enb = (a) => Math.max(...parcaBoyu(a)), s = enb(L[sira]), adim = Math.max(1, Math.round(s / 7));
        let i = sira;
        while (L[i + yon] && Math.abs(enb(L[i]) - s) < adim) { i += yon; if (L[i].asil) break; }
        return i;
    }
    function kirp(p) {                                    // boş kenarları at; tümü boşsa null
        let a = p.en, c = -1, u = p.boy, d = -1;
        for (let y = 0; y < p.boy; y++) for (let x = 0; x < p.en; x++) if (p.px[y * p.en + x]) { a = Math.min(a, x); c = Math.max(c, x); u = Math.min(u, y); d = Math.max(d, y); }
        if (c < 0) return null;
        const r = parca(c - a + 1, d - u + 1);
        for (let y = 0; y < r.boy; y++) r.px.set(p.px.subarray((y + u) * p.en + a, (y + u) * p.en + c + 1), y * r.en);
        return { parca: r, x: a, y: u };
    }
    /** Aynalı yapıştırma: parçanın kâğıttaki bütün kopyaları */
    function izler(p, x, y, ayna, n) {
        const L = [{ p, x, y }];
        if (ayna & YAN) L.push({ p: yanCevir(p), x: n - x - p.en, y });
        if (ayna & DIKEY) L.push({ p: dikeyCevir(p), x, y: n - y - p.boy });
        if (ayna === 3) L.push({ p: yanCevir(dikeyCevir(p)), x: n - x - p.en, y: n - y - p.boy });
        return L;
    }
    function bas(d, n, L) {
        for (const i of L) {
            for (let y = Math.max(0, -i.y); y < i.p.boy && y + i.y < n; y++) {
                for (let x = Math.max(0, -i.x); x < i.p.en && x + i.x < n; x++) { const v = i.p.px[y * i.p.en + x]; if (v) d[(y + i.y) * n + x + i.x] = v; }
            }
        }
    }

    // ---- Yazı ----
    const sade = (h) => (VERI.HARF[h] ? h : h.normalize('NFD')[0]);
    /** Metni piksel yazıya çevirir. enFazla genişliği aşan kelime alt satıra geçer; tek başına sığmayan kelime harften bölünür. Yazılabilir harf yoksa null. */
    function yazi(metin, v, enFazla) {
        const satirlar = [[]];
        let x = 0;
        const alta = () => { satirlar.push([]); x = 0; };
        metin.split('\n').forEach((satir, no) => {
            if (no) alta();
            for (const kelime of satir.split(' ')) {
                const L = [...kelime].map((h) => VERI.HARF[sade(h)]).filter(Boolean).map((H) => ({ y: H[0], s: H[1].split('/'), en: H[1].indexOf('/') < 0 ? H[1].length : H[1].indexOf('/') }));
                const en = L.reduce((t, h) => t + h.en + 1, -1);
                if (x && x + en > enFazla) alta();
                for (const h of L) {
                    if (x && x + h.en > enFazla) alta();
                    satirlar[satirlar.length - 1].push(Object.assign(h, { x }));
                    x += h.en + 1;
                }
                if (x) x += 3;
            }
        });
        const dolu = satirlar.filter((s) => s.length);
        if (!dolu.length) return null;
        const p = parca(Math.max(...dolu.map((s) => s[s.length - 1].x + s[s.length - 1].en)), dolu.length * 12 - 1);
        dolu.forEach((s, i) => s.forEach((h) => h.s.forEach((sat, r) => { for (let c = 0; c < h.en; c++) if (sat[c] === '#') p.px[(i * 12 + h.y + r) * p.en + h.x + c] = v; })));
        return kirp(p).parca;
    }

    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

    // ---- Oturum ----
    function ac(belge) {
        const T = { b: belge, kare: 0, kat: 0, surum: 0 };
        let gecmis = [], ileri = [], acik = null;         // acik: süren adımın öncesi

        const anlik = () => ({ n: T.b.n, kareler: T.b.kareler.map((k) => k.slice()), goz: T.b.goz.slice(), hiz: T.b.hiz, cizgi: T.b.cizgi, yazi: T.b.yazi, kare: T.kare, kat: T.kat });
        function don(s) {
            T.b.n = s.n; T.b.kareler = s.kareler.map((k) => k.slice()); T.b.goz = s.goz.slice(); T.b.hiz = s.hiz; T.b.cizgi = s.cizgi; T.b.yazi = s.yazi;
            T.kare = Math.min(s.kare, s.kareler.length - 1); T.kat = s.kat; T.surum++;
        }
        const ayni = (a, b) => a.n === b.n && a.kareler.length === b.kareler.length && a.goz.join() === b.goz.join()
            && a.kareler.every((k, i) => k.every((d, j) => d === b.kareler[i][j] || (d.length === b.kareler[i][j].length && d.every((v, q) => v === b.kareler[i][j][q]))));
        function basla() { if (acik) vazgec(); acik = anlik(); }
        function vazgec() { if (acik) { const s = acik; acik = null; don(s); } }
        function bitir() {                                 // değişen bir şey yoksa adım sayılmaz
            const s = acik;
            acik = null;
            if (!s) return false;
            T.surum++;
            if (ayni(s, anlik())) return false;
            gecmis.push(s);
            if (gecmis.length > GECMIS) gecmis.shift();
            ileri = [];
            return true;
        }
        const adim = (f) => { basla(); f(); return bitir(); };
        const katman = () => T.b.kareler[T.kare][T.kat];
        function yazilir(j) { const k = T.b.kareler[T.kare], i = j === undefined ? T.kat : j; k[i] = k[i].slice(); T.b.goz[i] = 1; T.surum++; return k[i]; }   // gizli katmana çizilmez: göz açılır
        /** Çocuğun boyayabildiği kat sayısı: boyama resminde en üstteki çizgi katı kilitlidir */
        const boyaKati = () => (T.b.cizgi ? KAT - 1 : KAT);
        /** Kolay görünümde kat düğmesi yok: çizilen hep görünsün diye üstte görünen en üst dolu kata geçilir (hiçbiri yoksa en alta) */
        function kolayKat() { const k = T.b.kareler[T.kare]; let j = boyaKati() - 1; while (j > 0 && (!T.b.goz[j] || bosMu(k[j]))) j--; T.kat = j; }

        /** Görünen kareler tek katmanda. ust: { izler } etkin katmanın hemen üstüne (yapışınca duracağı yere) çizilir. */
        function duz(kareNo, ust) {
            const n = T.b.n, r = bosKat(n), k = T.b.kareler[kareNo === undefined ? T.kare : kareNo];
            for (let j = 0; j < KAT; j++) {
                if (T.b.goz[j]) { const d = k[j]; for (let i = 0; i < d.length; i++) if (d[i]) r[i] = d[i]; }
                if (ust && j === T.kat) bas(r, n, ust);
            }
            return r;
        }
        /** i. karede görünen en üst boya katı; hepsi boşsa -1 */
        function ustKat(i) { const k = T.b.kareler[T.kare]; for (let j = boyaKati() - 1; j >= 0; j--) if (T.b.goz[j] && k[j][i]) return j; return -1; }
        /** Boyama resminin görünen çizgileri (yoksa null) */
        const cizgiler = () => (T.b.cizgi && T.b.goz[KAT - 1] ? T.b.kareler[T.kare][KAT - 1] : null);
        /** Kovanın ve geçişin boyayacağı bölge. Boyama çizgisi sınırdır; çizgiye denk gelen dokunuş yanındaki en küçük bölgeyi seçer (minik göz, düğme). Yer yoksa null. */
        function bolge(x, y) {
            const g = duz(), c = cizgiler(), n = T.b.n;
            if (!c) return alan(x, y, g);
            c.forEach((v, i) => { if (v) g[i] = 1; });     // 1: hiçbir boyanın rengi değildir
            if (!c[y * n + x]) return alan(x, y, g);
            for (let r = 1; r <= 2; r++) {
                let iyi = null, az = Infinity;
                for (let q = y - r; q <= y + r; q++) for (let p = x - r; p <= x + r; p++) {
                    if (!iceride(p, q) || c[q * n + p] || (iyi && iyi[q * n + p])) continue;
                    const m = alan(p, q, g), adet = m.reduce((t, v) => t + v, 0);
                    if (adet < az) { az = adet; iyi = m; }
                }
                if (iyi) return iyi;
            }
            return null;
        }

        /** (x, y) ile aynı renkteki bitişik alan (görünen resme göre). Maske döner. */
        function alan(x, y, g) {
            const n = T.b.n, m = new Uint8Array(n * n), v = g[y * n + x], Y = [y * n + x];
            m[Y[0]] = 1;
            while (Y.length) {
                const i = Y.pop(), c = i % n;
                for (const q of [c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1, i - n, i + n]) if (q >= 0 && q < m.length && !m[q] && g[q] === v) { m[q] = 1; Y.push(q); }
            }
            return m;
        }
        const iceride = (x, y) => x >= 0 && y >= 0 && x < T.b.n && y < T.b.n;
        function aynala(x, y, ayna, f) {
            const n = T.b.n;
            f(x, y);
            if (ayna & YAN) f(n - 1 - x, y);
            if (ayna & DIKEY) f(x, n - 1 - y);
            if (ayna === 3) f(n - 1 - x, n - 1 - y);
        }

        function kova(x, y, v, a) {
            a = a || {};
            if (!iceride(x, y)) return false;
            return adim(() => {
                const m = new Uint8Array(T.b.n * T.b.n), D = [];
                aynala(x, y, a.ayna || 0, (p, q) => { const b = bolge(p, q); if (b) b.forEach((v_, i) => { if (v_) m[i] = 1; }); });
                for (let i = 0; i < m.length; i++) {
                    if (!m[i]) continue;
                    const j = a.akilli ? ustKat(i) : T.kat, k = j < 0 ? T.kat : j;   // akıllı: boya, göründüğü katta değişir; seçili kat yerinde kalır
                    (D[k] = D[k] || yazilir(k))[i] = v;
                }
            });
        }

        /** Dış çizgi: dolu bir kareye dokununca yalnız o parça, boşa dokununca bütün çizim */
        function kenar(x, y, v) {
            return adim(() => {
                const n = T.b.n, s = katman(), m = iceride(x, y) && s[y * n + x] ? bagli(s, x, y) : s;
                const d = yazilir();
                for (let i = 0; i < s.length; i++) {
                    if (s[i]) continue;
                    const c = i % n;
                    if ((c > 0 && m[i - 1]) || (c < n - 1 && m[i + 1]) || m[i - n] || m[i + n]) d[i] = v;
                }
            });
        }
        function bagli(s, x, y) {                          // çapraz komşular da sayılır
            const n = T.b.n, m = new Uint8Array(n * n), Y = [y * n + x];
            m[Y[0]] = 1;
            while (Y.length) {
                const i = Y.pop(), c = i % n, r = (i - c) / n;
                for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (iceride(c + a, r + b)) { const q = i + b * n + a; if (!m[q] && s[q]) { m[q] = 1; Y.push(q); } }
            }
            return m;
        }

        /** Basılı tutulan araçlar. Her nokta() sonrası T.surum artar; ekran yeniden çizilir. */
        function vurus(arac, a, x, y) {
            basla();
            const n = T.b.n, taban = katman(), d = yazilir(), ayna = a.ayna || 0, b = a.boy || 1, kay = (b - 1) >> 1;
            const v = arac === 'silgi' ? 0 : a.renk, bx = x, by = y;
            let sx = x, sy = y, canli = true;
            const alt = [];                                // Kolay'da silgi, görünen bütün boya katlarından siler
            if (arac === 'silgi' && a.tum) for (let j = 0; j < boyaKati(); j++) if (j !== T.kat && T.b.goz[j]) alt.push({ taban: T.b.kareler[T.kare][j], d: yazilir(j) });
            const yaz = (i) => { d[i] = v; for (const q of alt) q.d[i] = 0; }, geriAl = (i) => { d[i] = taban[i]; for (const q of alt) q.d[i] = q.taban[i]; };
            const koy = (px, py) => { if (iceride(px, py)) yaz(py * n + px); };
            const firca = (px, py, f) => { for (let q = 0; q < b; q++) for (let p = 0; p < b; p++) aynala(px - kay + p, py - kay + q, ayna, f); };
            let nokta;

            if (arac === 'kalem' || arac === 'silgi') {
                const say = new Uint16Array(n * n), yol = [];   // piksel-kusursuz: merdiven basamağının ortası geri alınır (yalnız 1 karelik uçta)
                let bekle = false;                         // düz çizgiden dönülen köşe: gerçek köşe mi basamak mı, sonraki karede belli olur
                const at = (i) => { const [s] = yol.splice(i, 1); aynala(s[0], s[1], ayna, (p, q) => { if (iceride(p, q) && --say[q * n + p] === 0) geriAl(q * n + p); }); };
                const bir = (px, py) => {
                    if (b > 1) { firca(px, py, koy); return; }
                    let s = yol[yol.length - 1];
                    if (s && s[0] === px && s[1] === py) return;
                    if (bekle) { bekle = false; const k = yol[yol.length - 2]; if (px - s[0] !== s[0] - k[0] || py - s[1] !== s[1] - k[1]) at(yol.length - 2); }
                    s = yol[yol.length - 1];
                    const o = yol[yol.length - 2], oo = yol[yol.length - 3];
                    if (o && Math.abs(o[0] - px) === 1 && Math.abs(o[1] - py) === 1 && (s[0] === px || s[1] === py) && (s[0] === o[0] || s[1] === o[1])) {
                        if (!oo || (oo[0] + s[0] === 2 * o[0] && oo[1] + s[1] === 2 * o[1])) bekle = true; else at(yol.length - 1);
                    }
                    yol.push([px, py]);
                    aynala(px, py, ayna, (p, q) => { if (iceride(p, q)) { say[q * n + p]++; yaz(q * n + p); } });
                };
                nokta = (px, py) => { cizgi(sx, sy, px, py, bir); sx = px; sy = py; };
            } else if (arac === 'dama') {
                nokta = (px, py) => { cizgi(sx, sy, px, py, (p, q) => firca(p, q, (r, s) => { if (((r + s) & 1) === 0) koy(r, s); })); sx = px; sy = py; };
            } else if (arac === 'isik') {
                const g = new Uint8Array(n * n), f = a.koyu ? koyult : aydinlat;
                nokta = (px, py) => {
                    cizgi(sx, sy, px, py, (p, q) => firca(p, q, (r, s) => { const i = s * n + r; if (iceride(r, s) && !g[i] && taban[i]) { g[i] = 1; d[i] = f(taban[i]); } }));
                    sx = px; sy = py;
                };
            } else if (arac === 'sprey') {
                const rast = a.rastgele || Math.random, r = b + 1;
                nokta = (px, py) => {
                    for (let i = 0; i < r + 1; i++) { const u = rast() * 6.2832, k = Math.sqrt(rast()) * r; aynala(Math.round(px + k * Math.cos(u)), Math.round(py + k * Math.sin(u)), ayna, koy); }
                };
            } else {                                       // sürükleyince önizlemesi değişenler: her seferinde tabandan
                const maske = arac === 'gecis' ? (iceride(x, y) && bolge(x, y)) || new Uint8Array(n * n) : null;
                nokta = (px, py) => {
                    d.set(taban);
                    if (arac === 'gecis') { gecisCiz(d, maske, bx, by, px, py, a.renk, a.renk2); return; }
                    if (a.esit && arac !== 'cizgi') { const k = Math.max(Math.abs(px - bx), Math.abs(py - by)); px = bx + (px < bx ? -k : k); py = by + (py < by ? -k : k); }
                    if (arac === 'cizgi') cizgi(bx, by, px, py, (p, q) => firca(p, q, koy));
                    else (arac === 'dikdortgen' ? dortgen : daire)(bx, by, px, py, a.dolu, b, (p, q) => aynala(p, q, ayna, koy));
                };
            }
            nokta(x, y);
            return {
                nokta(px, py) { if (canli) { nokta(px, py); T.surum++; } },
                bitir() { if (!canli) return false; canli = false; return bitir(); },
                iptal() { if (canli) { canli = false; vazgec(); } },
            };
        }
        // İki renk, kareli geçiş (yeni renk üretmez). Yalnız dokunulduysa alanın üstünden altına.
        function gecisCiz(d, m, x0, y0, x1, y1, r1, r2) {
            const n = T.b.n;
            if (x0 === x1 && y0 === y1) { let u = n, a = 0; m.forEach((b, i) => { if (b) { const r = Math.floor(i / n); u = Math.min(u, r); a = Math.max(a, r); } }); y0 = u; y1 = Math.max(a, u + 1); }
            const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy;
            for (let i = 0; i < m.length; i++) {
                if (!m[i]) continue;
                const x = i % n, y = Math.floor(i / n), t = ((x - x0) * dx + (y - y0) * dy) / L;
                d[i] = t > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? r2 : r1;
            }
        }

        // ---- Seçim ----
        function kes(m, x0, y0, en, boy) {
            const s = katman(), n = T.b.n, p = parca(en, boy);
            for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) { const i = (y + y0) * n + x + x0; if (!m || m[i]) p.px[y * en + x] = s[i]; }
            const k = kirp(p);
            if (!k) return null;
            basla();
            const d = yazilir();
            for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) { const i = (y + y0) * n + x + x0; if (!m || m[i]) d[i] = 0; }
            return { parca: k.parca, x: k.x + x0, y: k.y + y0 };
        }
        function parcaKes(x0, y0, x1, y1) {
            const n = T.b.n, a = Math.max(0, Math.min(x0, x1)), u = Math.max(0, Math.min(y0, y1)), c = Math.min(n - 1, Math.max(x0, x1)), d = Math.min(n - 1, Math.max(y0, y1));
            return c < a || d < u ? null : kes(null, a, u, c - a + 1, d - u + 1);
        }
        /** Dokunulan parça: bitişik dolu kareler (görünen en üst katmandan) */
        function parcaBagli(x, y) {
            if (!iceride(x, y)) return null;
            const u = ustKat(y * T.b.n + x);
            if (u < 0) return null;
            T.kat = u;
            return kes(bagli(katman(), x, y), 0, 0, T.b.n, T.b.n);
        }
        /** yazili: yapışan şey yazı ya da harf */
        const yapistir = (L, yazili) => adim(() => { bas(yazilir(), T.b.n, L); if (yazili) T.b.yazi = true; });
        /** Elde tutulan parçayı bırakır (izler yoksa parça silinir). Elde parça yoksa ve iz verilmişse yapıştırır */
        function birak(L) { if (!acik) return L ? yapistir(L) : false; if (L && L.length) bas(yazilir(), T.b.n, L); return bitir(); }
        /** Elde tutulan parça yapışmış gibi belge (oturum değişmez): sayfa kapanırken saklanacak hâl */
        function kutulu(L, yazili) {
            const kareler = T.b.kareler.map((k) => k.slice()), k = kareler[T.kare];
            k[T.kat] = k[T.kat].slice(); bas(k[T.kat], T.b.n, L);
            return Object.assign({}, T.b, { kareler, yazi: T.b.yazi || !!yazili });
        }

        /** Karedeki bütün boyayı siler; boyama resminde çizgiler kalır */
        function temizle() {
            return adim(() => {
                const k = T.b.kareler[T.kare];
                for (let j = 0; j < boyaKati(); j++) k[j] = bosKat(T.b.n);
                if (T.b.kareler.every((q) => q.slice(0, boyaKati()).every(bosMu))) T.b.yazi = false;
            });
        }

        // ---- Kâğıt boyu: çizim ortada kalır ----
        const kayma = (yn) => (yn - T.b.n) / 2;
        function boyutla(yn) {
            if (yn === T.b.n || !BOYLAR.includes(yn)) return false;
            const n = T.b.n, k = kayma(yn);
            return adim(() => {
                T.b.kareler = T.b.kareler.map((kare) => kare.map((d) => {
                    const r = bosKat(yn);
                    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = d[y * n + x], p = x + k, q = y + k; if (v && p >= 0 && q >= 0 && p < yn && q < yn) r[q * yn + p] = v; }
                    return r;
                }));
                T.b.n = yn;
            });
        }
        /** Küçülürken kâğıdın dışında kalacak dolu kare sayısı */
        function kesilen(yn) {
            const n = T.b.n, k = kayma(yn);
            let s = 0;
            if (k < 0) for (const kare of T.b.kareler) for (const d of kare) for (let i = 0; i < d.length; i++) if (d[i]) { const p = i % n + k, q = Math.floor(i / n) + k; if (p < 0 || q < 0 || p >= yn || q >= yn) s++; }
            return s;
        }

        // ---- Kareler ve katlar ----
        const yer = () => T.b.kareler.length < EN_COK_KARE;
        const kareEkle = () => yer() && adim(() => {        // boyama resminde boş kare de çizgilerle gelir
            const k = bosKare(T.b.n);
            if (T.b.cizgi) k[KAT - 1] = T.b.kareler[T.kare][KAT - 1];
            T.b.kareler.splice(T.kare + 1, 0, k); T.kare++;
        });
        const kareKopyala = () => yer() && adim(() => { T.b.kareler.splice(T.kare + 1, 0, T.b.kareler[T.kare].slice()); T.kare++; });
        const kareSil = () => T.b.kareler.length > 1 && adim(() => { T.b.kareler.splice(T.kare, 1); T.kare = Math.min(T.kare, T.b.kareler.length - 1); });
        const kareTasi = (y) => T.kare + y >= 0 && T.kare + y < T.b.kareler.length && adim(() => { const k = T.b.kareler.splice(T.kare, 1)[0]; T.kare += y; T.b.kareler.splice(T.kare, 0, k); });
        const kareSec = (i) => { if (i >= 0 && i < T.b.kareler.length) { T.kare = i; T.surum++; } };
        const katSec = (i) => { if (i >= 0 && i < boyaKati()) { T.kat = i; T.surum++; } };
        const katGoz = (i) => { T.b.goz[i] = T.b.goz[i] ? 0 : 1; T.surum++; };
        const katTasi = (y) => T.kat + y >= 0 && T.kat + y < boyaKati() && adim(() => {
            const a = T.kat, b = a + y;
            for (const k of T.b.kareler) [k[a], k[b]] = [k[b], k[a]];
            [T.b.goz[a], T.b.goz[b]] = [T.b.goz[b], T.b.goz[a]];
            T.kat = b;
        });
        const hizSec = (h) => { T.b.hiz = h; T.surum++; };

        return Object.assign(T, {
            vurus, kova, kenar, parcaKes, parcaBagli, yapistir, birak, kutulu, vazgec, temizle, boyutla, kesilen, duz, boyaKati, kolayKat,
            kareEkle, kareKopyala, kareSil, kareTasi, kareSec, katSec, katGoz, katTasi, hizSec,
            geri() { if (acik) { vazgec(); return true; } if (!gecmis.length) return false; ileri.push(anlik()); don(gecmis.pop()); return true; },
            ileri() { if (acik || !ileri.length) return false; gecmis.push(anlik()); don(ileri.pop()); return true; },
            /** Son adımı izsiz geri alır (ikinci parmak gelince: dokunuş boyama değil yakınlaştırmaymış) */
            unut() { if (acik) vazgec(); else if (gecmis.length) don(gecmis.pop()); },
            geriVar: () => !!acik || gecmis.length > 0,
            ileriVar: () => !acik && ileri.length > 0,
            acikMi: () => !!acik,
            bos: () => T.b.kareler.every((k) => k.every(bosMu)),
            renkAl: (x, y) => (iceride(x, y) ? duz()[y * T.b.n + x] : 0),
        });
    }

    /** Hazır çizgi resim. Çizgiler kilitli üst kata girer; resmin iç alanındaki opak beyaz GİRMEZ (alttaki boyayı örterdi) */
    const BEYAZ = 0x1ffffff;
    function boyamadan(p) {
        const n = BOYLAR.find((b) => b >= Math.max(p.en, p.boy)) || 64, b = yeni(n);
        bas(b.kareler[0][KAT - 1], n, [{ p: parca(p.en, p.boy, p.px.map((v) => (v === BEYAZ ? 0 : v))), x: (n - p.en) >> 1, y: (n - p.boy) >> 1 }]);
        b.cizgi = true;
        return b;
    }
    /** İlk biçimdeki boyama kaydı (c: 1): beyaz iç alan ve kovayla boyananlar da çizgi katındaydı. Çocuğun gördüğü resim aynı kalır:
        çizgi rengi dışındakiler alt kata iner, beyazların altı boşalır (beyazın altında kalan görünmüyordu). */
    function eskiBoyama(b) {
        const CIZGI = 0x13d2436;
        for (const [a, o, u] of b.kareler) {
            for (let i = 0; i < u.length; i++) {
                if (!u[i] || u[i] === CIZGI) continue;
                if (b.goz[KAT - 1]) { a[i] = u[i] === BEYAZ ? 0 : u[i]; o[i] = 0; }
                u[i] = 0;
            }
        }
        if (b.kareler.some((k) => !bosMu(k[0]))) b.goz[0] = 1;
        return b;
    }

    // ---- LZW (GIF'in kullandığı; kayıt sıkıştırmasında da aynısı) ----
    const SOZ = 4096;
    function lzw(v, m) {
        const temiz = 1 << m, son = temiz + 1, cik = [], T1 = new Int32Array(16384), T2 = new Int16Array(16384);
        let en = m + 1, no = son + 1, tampon = 0, bit = 0;
        const yaz = (k) => { tampon |= k << bit; bit += en; while (bit >= 8) { cik.push(tampon & 255); tampon >>>= 8; bit -= 8; } };
        T1.fill(-1);
        yaz(temiz);
        if (v.length) {
            let on = v[0];
            for (let i = 1; i < v.length; i++) {
                const anahtar = (on << 8) | v[i];
                let h = (Math.imul(anahtar, 0x9E3779B1) >>> 18);
                while (T1[h] !== -1 && T1[h] !== anahtar) h = (h + 1) & 16383;
                if (T1[h] === anahtar) { on = T2[h]; continue; }
                yaz(on);
                if (no < SOZ) { T1[h] = anahtar; T2[h] = no++; if (no > (1 << en) && en < 12) en++; } else { yaz(temiz); T1.fill(-1); en = m + 1; no = son + 1; }
                on = v[i];
            }
            yaz(on);
            if (no === (1 << en) && en < 12) en++;         // çözen taraf son kodu bir fazla sözlükle okur
        }
        yaz(son);
        if (bit) cik.push(tampon & 255);
        return Uint8Array.from(cik);
    }
    function lzwCoz(v, m, enCok) {
        const temiz = 1 << m, son = temiz + 1, on = new Int16Array(SOZ), uc = new Uint8Array(SOZ), yigin = new Uint8Array(SOZ + 1), cik = [];
        for (let i = 0; i < temiz; i++) uc[i] = i;
        let en = m + 1, no = son + 1, tampon = 0, bit = 0, onceki = -1, ilk = 0;
        for (let i = 0; ;) {
            while (bit < en) { if (i >= v.length) return null; tampon |= v[i++] << bit; bit += 8; }
            let k = tampon & ((1 << en) - 1);
            tampon >>>= en; bit -= en;
            if (k === son) return Uint8Array.from(cik);
            if (k === temiz) { en = m + 1; no = son + 1; onceki = -1; continue; }
            const kod = k;
            let s = 0;
            if (onceki === -1) { if (k > son) return null; cik.push(ilk = uc[k]); onceki = k; continue; }
            if (k > no || (k === no && no >= SOZ)) return null;
            if (k === no) { yigin[s++] = ilk; k = onceki; }
            while (k > son) { yigin[s++] = uc[k]; k = on[k]; }
            ilk = uc[k]; yigin[s++] = ilk;
            while (s) cik.push(yigin[--s]);
            if (no < SOZ) { on[no] = onceki; uc[no] = ilk; no++; if (no === (1 << en) && en < 12) en++; }
            onceki = kod;
            if (cik.length > enCok) return null;
        }
    }

    const metne = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
    const metinden = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

    // ---- Kayıt ----
    /** { v, n, k: kare sayısı, h: hız, g: gözler, c: boyama resmi (2; ilk biçimi 1), y: yazılı, p: renkler, d: sıkıştırılmış dizin } — 255'ten çok renk varsa ikinci düzlem eklenir */
    function paketle(b) {
        const boy = b.n * b.n, top = b.kareler.length * KAT * boy, no = new Map([[0, 0]]), p = [];
        let duzlem = new Uint8Array(top), ust = null, i = 0;
        for (const kare of b.kareler) {
            for (const d of kare) {
                for (let j = 0; j < boy; j++, i++) {
                    let k = no.get(d[j]);
                    if (k === undefined) { k = p.push((d[j] & 0xffffff).toString(16).padStart(6, '0')); no.set(d[j], k); }
                    duzlem[i] = k & 255;
                    if (k > 255) { ust = ust || new Uint8Array(top); ust[i] = k >> 8; }
                }
            }
        }
        if (ust) { const t = new Uint8Array(top * 2); t.set(duzlem); t.set(ust, top); duzlem = t; }
        return { v: 1, n: b.n, k: b.kareler.length, h: b.hiz, g: b.goz.join(''), c: b.cizgi ? 2 : 0, y: b.yazi ? 1 : 0, p: p.join(''), d: metne(lzw(duzlem, 8)) };
    }
    /** Bozuk ya da tanınmayan kayıtta null; hiç fırlatmaz */
    function coz(o) {
        try {
            if (!o || !BOYLAR.includes(o.n) || !(o.k >= 1 && o.k <= EN_COK_KARE) || o.k % 1 || typeof o.p !== 'string' || typeof o.d !== 'string' || o.p.length % 6 || /[^0-9a-f]/.test(o.p)) return null;
            const boy = o.n * o.n, top = o.k * KAT * boy, R = [0], v = lzwCoz(metinden(o.d), 8, top * 2);
            for (let i = 0; i < o.p.length; i += 6) R.push((0x1000000 | parseInt(o.p.substr(i, 6), 16)) >>> 0);
            if (!v || (v.length !== top && v.length !== top * 2)) return null;
            const b = { n: o.n, kareler: [], goz: [0, 1, 2].map((i) => (String(o.g)[i] === '0' ? 0 : 1)), hiz: HIZLAR[o.h] ? o.h : 1, cizgi: !!o.c, yazi: !!o.y };
            for (let q = 0, i = 0; q < o.k; q++) {
                b.kareler.push([]);
                for (let j = 0; j < KAT; j++) {
                    const d = bosKat(o.n);
                    for (let t = 0; t < boy; t++, i++) { const r = R[v[i] | (v.length > top ? v[i + top] << 8 : 0)]; if (r === undefined) return null; d[t] = r; }
                    b.kareler[q].push(d);
                }
            }
            return o.c === 1 ? eskiBoyama(b) : b;
        } catch (e) { return null; }
    }

    // ---- Düz kayıt: Çizim Kutusu'na giden biçim (plan/tuval-kutu.md "Veri"). Katlar birleşik, kimlik bilgisi YOK ----
    const DUZ_EN_COK = 24000, DUZ_RENK = 255;
    /** Belge ya da oturum → { v, en, boy, hiz, p: 'ff0000,…', k: '3.0,5.1|…' } (adet.renk, 36'lık; 0 boş) */
    function duzYaz(cizim) {
        const b = cizim.kareler ? cizim : cizim.b;
        let kareler = b.kareler.map((k) => { const r = bosKat(b.n); for (let j = 0; j < KAT; j++) if (b.goz[j]) k[j].forEach((v, i) => { if (v) r[i] = v; }); return r; });
        const yaz = () => {
            for (let kaydir = 0; ; kaydir++) {             // 255'ten çok renk varsa yakın tonlar birleşir
                const maske = ((0xff << kaydir) & 0xff) * 0x10101, no = new Map(), p = [];
                const k = kareler.map((d) => {
                    const s = [];
                    for (let i = 0; i < d.length;) {
                        const v = d[i];
                        let c = 0, a = i;
                        while (a < d.length && (d[a] ? (v && (d[a] & maske) === (v & maske)) : !v)) a++;
                        if (v && !(c = no.get(v & maske))) { c = p.push((v & 0xffffff).toString(16).padStart(6, '0')); no.set(v & maske, c); }
                        s.push((a - i).toString(36) + '.' + c.toString(36));
                        i = a;
                    }
                    return s.join(',');
                }).join('|');
                if (p.length <= DUZ_RENK) return { v: 1, en: b.n, boy: b.n, hiz: b.hiz, p: p.join(','), k };
            }
        };
        let o = yaz();
        if (o.k.length > DUZ_EN_COK) { kareler = kareler.slice(0, 1); o = yaz(); }   // tek kare en çok 20 479 harf: hep sığar
        return o;
    }
    /** Düz kayıt → { en, boy, hiz, kareler: [['#rrggbb' | null, …], …] }; bozuk kayıtta null, hiç fırlatmaz. enAz: kesilmiş parçalar için alt sınır */
    function duzOku(o, enAz) {
        try {
            const tam = (v, a, u) => Number.isInteger(v) && v >= a && v <= u;
            if (!o || o.v !== 1 || !tam(o.en, enAz || 16, 64) || !tam(o.boy, enAz || 16, 64) || !tam(o.hiz, 0, 2) || typeof o.p !== 'string' || typeof o.k !== 'string') return null;
            if (o.k.length > DUZ_EN_COK || !/^([0-9a-f]{6}(,[0-9a-f]{6})*)?$/.test(o.p)) return null;
            const R = [null].concat(o.p ? o.p.split(',').map((r) => '#' + r) : []), L = o.k.split('|');
            if (R.length > DUZ_RENK + 1 || L.length > EN_COK_KARE) return null;
            const kareler = [];
            for (const s of L) {
                const d = [];
                for (const parca_ of s.split(',')) {
                    const m = /^([0-9a-z]{1,3})\.([0-9a-z]{1,2})$/.exec(parca_), adet = m ? parseInt(m[1], 36) : 0, c = m ? parseInt(m[2], 36) : 0;
                    if (!adet || c >= R.length || d.length + adet > o.en * o.boy) return null;
                    for (let i = 0; i < adet; i++) d.push(R[c]);
                }
                if (d.length !== o.en * o.boy) return null;
                kareler.push(d);
            }
            return { en: o.en, boy: o.boy, hiz: o.hiz, kareler };
        } catch (e) { return null; }
    }

    // ---- Albüm: cihazdaki çizimler. Her işlem depoyu yeniden okur (iki sekme birbirinin çizimini silmesin) ----
    const ANAHTAR = 'tuval_cizimler', EN_COK = 24;
    function album(depo) {
        const silinen = [];                                // bu oturumda silinenler, sondan başa geri gelir
        function oku() {
            let o = null;
            try { o = JSON.parse(depo.getItem(ANAHTAR)); } catch (e) { /* bozuk ya da depo kapalı: boş albüm */ }
            const L = o && Array.isArray(o.liste) ? o.liste.filter((c) => c && typeof c.id === 'string' && BOYLAR.includes(c.n)) : [];
            return { v: 1, aktif: o && typeof o.aktif === 'string' ? o.aktif : null, liste: L };
        }
        const yaz = (o) => { try { depo.setItem(ANAHTAR, JSON.stringify(o)); return true; } catch (e) { return false; } };   // kota doldu: eski kayıt olduğu gibi durur
        const kimlik = () => Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36);
        return {
            liste: () => oku().liste.slice().sort((a, b) => b.t - a.t),
            aktif: () => { const o = oku(); return o.liste.find((c) => c.id === o.aktif) || null; },
            sec: (id) => { const o = oku(); o.aktif = id; yaz(o); },
            dolu: () => oku().liste.length >= EN_COK,
            /** id yoksa yeni çizim. Boş resim albüme girmez, kaydı varsa kalkar: { id: null }. Yoksa { id } ya da { hata: 'dolu' (24 resim) | 'yer' (silmek yer açar) | 'kapali' (cihaz hiç saklamıyor) } */
            kaydet(id, belge) {
                const o = oku(), i = o.liste.findIndex((c) => c.id === id);
                if (belge.kareler.every((k) => k.every(bosMu))) {
                    if (i >= 0) { o.liste.splice(i, 1); if (o.aktif === id) o.aktif = null; yaz(o); }
                    return { id: null };
                }
                if (i < 0 && o.liste.length >= EN_COK) return { hata: 'dolu' };
                const c = Object.assign({ id: id || kimlik(), t: Date.now() }, paketle(belge));
                if (i < 0) o.liste.push(c); else o.liste[i] = c;
                o.aktif = c.id;
                return yaz(o) ? { id: c.id } : { hata: oku().liste.length ? 'yer' : 'kapali' };
            },
            cogalt(id) {
                const o = oku(), c = o.liste.find((q) => q.id === id);
                if (!c) return { hata: 'yok' };
                if (o.liste.length >= EN_COK) return { hata: 'dolu' };
                const y = Object.assign({}, c, { id: kimlik(), t: Date.now() });
                o.liste.push(y);
                return yaz(o) ? { id: y.id } : { hata: 'yer' };
            },
            sil(id) {
                const o = oku(), i = o.liste.findIndex((c) => c.id === id);
                if (i < 0) return false;
                const c = o.liste.splice(i, 1)[0];
                if (o.aktif === id) o.aktif = null;
                if (!yaz(o)) return false;
                silinen.push(c);
                return true;
            },
            silinenVar: () => silinen.length > 0,
            geriKoy() {
                const o = oku();
                if (!silinen.length || o.liste.length >= EN_COK) return false;
                o.liste.push(silinen[silinen.length - 1]);
                if (!yaz(o)) return false;
                silinen.pop();
                return true;
            },
        };
    }

    // ---- GIF (kendi küçük kodlayıcımız: tek renk tablosu, kare başına süre, sonsuz döngü) ----
    /** kareler: [Uint32Array(n × n)], olcek: karenin kaç piksel olacağı, zemin: boş karelerin rengi (0 = saydam) */
    function gif(kareler, n, olcek, ms, zemin) {
        let maske = 0xffffff, no, renkler;
        for (let b = 0; ; b++) {                            // 255'ten çok renk varsa yakın tonlar birleşir
            maske = b ? ((0xff << b) & 0xff) * 0x10101 : 0xffffff;
            no = new Map(); renkler = [];
            for (const k of kareler) for (let i = 0; i < k.length; i++) { const v = k[i] || zemin; if (v && !no.has(v & maske)) { no.set(v & maske, renkler.length + 1); renkler.push(v & 0xffffff); } }
            if (renkler.length <= 255) break;
        }
        let m = 2;
        while ((1 << m) < renkler.length + 1) m++;
        const W = n * olcek, cik = [], b16 = (v) => cik.push(v & 255, (v >> 8) & 255), yazi_ = (s) => { for (const h of s) cik.push(h.charCodeAt(0)); };
        yazi_('GIF89a'); b16(W); b16(W);
        cik.push(0xf0 | (m - 1), 0, 0);
        for (let i = 0; i < (1 << m); i++) { const v = i ? renkler[i - 1] || 0 : 0xffffff; cik.push((v >> 16) & 255, (v >> 8) & 255, v & 255); }
        if (kareler.length > 1) { cik.push(0x21, 0xff, 11); yazi_('NETSCAPE2.0'); cik.push(3, 1, 0, 0, 0); }
        const parcalar = [Uint8Array.from(cik)];
        for (const k of kareler) {
            const d = new Uint8Array(W * W), bas_ = [];
            for (let y = 0; y < n; y++) {
                const s = y * olcek * W;
                for (let x = 0; x < n; x++) { const v = k[y * n + x] || zemin; if (v) d.fill(no.get(v & maske), s + x * olcek, s + (x + 1) * olcek); }
                for (let r = 1; r < olcek; r++) d.copyWithin(s + r * W, s, s + W);
            }
            const sure = Math.round(ms / 10);
            bas_.push(0x21, 0xf9, 4, zemin ? 4 : 9, sure & 255, sure >> 8, 0, 0, 0x2c, 0, 0, 0, 0, W & 255, W >> 8, W & 255, W >> 8, 0, m);
            parcalar.push(Uint8Array.from(bas_));
            const z = lzw(d, m);
            const blok = new Uint8Array(z.length + Math.ceil(z.length / 255) + 1);
            let o = 0;
            for (let i = 0; i < z.length; i += 255) { const p = z.subarray(i, i + 255); blok[o++] = p.length; blok.set(p, o); o += p.length; }
            parcalar.push(blok.subarray(0, o + 1));
        }
        parcalar.push(Uint8Array.of(0x3b));
        const son = new Uint8Array(parcalar.reduce((t, p) => t + p.length, 0));
        let o = 0;
        for (const p of parcalar) { son.set(p, o); o += p.length; }
        return son;
    }

    const api = {
        BOYLAR, KAT, EN_COK_KARE, EN_COK, GECMIS, HIZLAR, ANAHTAR, YAN, DIKEY,
        renk, hex, tondan, aydinlat, koyult, yeni, ac, boyamadan,
        parca, yanCevir, dikeyCevir, dondur, buyut, yarila, olcekle, parcaBoyu, parcaYap, serbestBoylar, boyAdimi, kirp, izler, yazi,
        lzw, lzwCoz, paketle, coz, duzYaz, duzOku, album, gif,
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else kok.TuvalMotor = api;
})(typeof window !== 'undefined' ? window : globalThis);
