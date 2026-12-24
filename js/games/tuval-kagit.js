/* ============================================
   Tuval kâğıdı — çizim yüzeyi: kareleri çizer, dokunmayı kareye çevirir, yakınlaştırır, tutamaçlı kutuyu taşır
   --------------------------------------------
   K = TuvalKagit.kur(kap, is)      kap: .tv-kagit (kare kutu)
   is: { oturum() → T, kare() → çizilecek kare, sogan() → soluk görünecek kare ya da -1, izgara() → bool, ayna() → 0-3, onizleme() → ek çizim,
         bas(x, y, { sag, esit }) → { git(x, y), bitir(), iptal() } | 'kaydir' | null,     kareye ilk dokunuş
         kutuBirak() }                                                                     tutamaçlı kutunun dışına dokunuldu
         kutuBoyu() }                                                                      kutunun boyu ya da yönü değişti
   K.kirlet()  bir sonraki karede yeniden çiz      K.boyutla(px)  kâğıdın ekrandaki kenarı      K.sigdir() / K.yakinlas(k)
   K.kutu      { parcalar: [{ p, k }], sira, yan, dik, don, x, y } | null   (K.kutuKoy / K.kutuDegisti)
   Bir parmak çizer, iki parmak yalnız yakınlaştırır ve gezdirir: ikinci parmak gelince yeni başlamış vuruş geri alınır.
   Duran parmak (avuç, tableti tutan el) sayılmaz: o dururken öteki parmak çizer; süren çizgiye değen avuç çizgiyi kesmez.
   Sistem dokunmayı keserse (bildirim, arama) çizilen yer durur; yalnız yeni başlamış dokunuş geri alınır.
   ============================================ */
/* global TuvalMotor */
window.TuvalKagit = (() => {
    const M = TuvalMotor;
    const TIK_MS = 320;                                    // bu süreden genç vuruş, ikinci parmak gelince silinir
    const DUR_MS = 500, KIPIRTI = 5, KISTIR = 14;          // bu kadar süre kıpırdamayan parmak duruyordur; duran parmak bu kadar (px) kayarsa kıstırmadır
    const PAY = 14, ARA = 56;                              // tutamaçların kâğıt kenarına ve birbirine en az uzaklığı (px)
    const EN_AZ_KARE = 6;                                  // en yakında ekranda kalan kare sayısı

    /** n × n renk dizisini 1:1 resme çevirir. zemin: boş karelerin rengi (0 = saydam) */
    function resimle(px, en, boy, zemin, hedef) {
        const c = hedef || document.createElement('canvas');
        if (c.width !== en || c.height !== boy) { c.width = en; c.height = boy; }
        const x = c.getContext('2d'), I = x.createImageData(en, boy), d = I.data;
        for (let i = 0; i < px.length; i++) { const v = px[i] || zemin; if (v) { d[i * 4] = (v >> 16) & 255; d[i * 4 + 1] = (v >> 8) & 255; d[i * 4 + 2] = v & 255; d[i * 4 + 3] = 255; } }
        x.putImageData(I, 0, 0);
        return c;
    }

    function kur(kap, is) {
        const resim = document.createElement('canvas'), ust = document.createElement('canvas'), ara = document.createElement('canvas');
        resim.className = 'tv-resim'; ust.className = 'tv-ustcizim';
        resim.tabIndex = 0;
        resim.setAttribute('role', 'application');
        resim.setAttribute('aria-label', 'Çizim kâğıdı. Ok tuşlarıyla gez, boşlukla boya.');
        ust.setAttribute('aria-hidden', 'true');
        kap.append(resim, ust);
        const rc = resim.getContext('2d'), uc = ust.getContext('2d');

        let W = 300, o = 1, z = 1, ox = 0, oy = 0;         // W: css px; z: yakınlık; (ox, oy): sol üst köşedeki kare
        let kirli = false, raf = 0, canli = true, imlec = null;
        const n = () => is.oturum().b.n, hucre = () => W * z / n();
        const ekrana = (x, y) => [(x - ox) * hucre(), (y - oy) * hucre()];

        function kirlet() { if (!kirli && canli) { kirli = true; raf = requestAnimationFrame(ciz); } }

        function sinirla() {
            const N = n();
            z = Math.max(1, Math.min(N / EN_AZ_KARE, z));
            const g = N / z;
            ox = Math.max(0, Math.min(N - g, ox)); oy = Math.max(0, Math.min(N - g, oy));
        }

        function ciz() {
            kirli = false;
            if (!canli) return;
            const T = is.oturum(), N = n(), h = hucre();
            sinirla();
            rc.setTransform(o, 0, 0, o, 0, 0);
            rc.fillStyle = '#fff'; rc.fillRect(0, 0, W, W);
            rc.imageSmoothingEnabled = false;
            const [sx, sy] = ekrana(0, 0), s = is.sogan();
            if (s >= 0) { rc.globalAlpha = 0.28; rc.drawImage(resimle(T.duz(s), N, N, 0, ara), sx, sy, N * h, N * h); rc.globalAlpha = 1; }
            rc.drawImage(resimle(T.duz(is.kare(), K.kutu ? kutuIzleri() : null), N, N, 0, ara), sx, sy, N * h, N * h);

            uc.setTransform(o, 0, 0, o, 0, 0);
            uc.clearRect(0, 0, W, W);
            if (is.izgara() && h >= 4.5) {
                for (const kalin of [0, 1]) {              // her 8 karede bir çizgi biraz belirgin
                    uc.beginPath();
                    for (let i = Math.floor(kalin ? ox / 8 : ox); i * (kalin ? 8 : 1) <= N; i++) {
                        const p = Math.round((i * (kalin ? 8 : 1) - ox) * h * o) / o + 0.5 / o;
                        if (p > 0.6 && p < W - 0.6) { uc.moveTo(p, 0); uc.lineTo(p, W); }
                    }
                    for (let i = Math.floor(kalin ? oy / 8 : oy); i * (kalin ? 8 : 1) <= N; i++) {
                        const p = Math.round((i * (kalin ? 8 : 1) - oy) * h * o) / o + 0.5 / o;
                        if (p > 0.6 && p < W - 0.6) { uc.moveTo(0, p); uc.lineTo(W, p); }
                    }
                    uc.strokeStyle = kalin ? 'rgba(31,58,77,0.20)' : 'rgba(31,58,77,0.11)';
                    uc.lineWidth = 1 / o; uc.stroke();
                }
            }
            const a = is.ayna();
            if (a) {
                const [mx, my] = ekrana(N / 2, N / 2);
                uc.beginPath();
                if (a & M.YAN) { uc.moveTo(mx, 0); uc.lineTo(mx, W); }
                if (a & M.DIKEY) { uc.moveTo(0, my); uc.lineTo(W, my); }
                uc.setLineDash([9, 7]); uc.lineWidth = 3; uc.strokeStyle = '#ff5fa8'; uc.stroke(); uc.setLineDash([]);
            }
            if (is.onizleme) is.onizleme(uc, ekrana, h);
            if (imlec) { const [x, y] = ekrana(imlec[0], imlec[1]); uc.lineWidth = 3; uc.strokeStyle = '#1f3a4d'; uc.strokeRect(x, y, h, h); }
            kutuYerlestir();
        }

        function boyutla(px) {
            W = px; o = Math.min(2, window.devicePixelRatio || 1);
            kap.style.width = kap.style.height = W + 'px';
            for (const c of [resim, ust]) { c.width = c.height = Math.round(W * o); c.style.width = c.style.height = W + 'px'; }
            kirlet();
        }
        function yakinlas(k, mx, my) {                     // (mx, my): kâğıtta sabit kalacak nokta, css px
            const N = n(), px = mx === undefined ? W / 2 : mx, py = my === undefined ? W / 2 : my, a = N / (W * z);
            z = Math.max(1, Math.min(N / EN_AZ_KARE, z * k));
            const b = N / (W * z);
            ox += px * (a - b); oy += py * (a - b);
            kirlet(); is.gorunum(z > 1.001);
        }
        function sigdir() { z = 1; ox = oy = 0; kirlet(); is.gorunum(false); }

        // ---- Tutamaçlı kutu (damga, yazı, seçim) ----
        const cerceve = document.createElement('div');
        cerceve.className = 'tv-kutu'; cerceve.hidden = true;
        const tutamaclar = ['kb', 'kd', 'gb', 'gd'].map((k) => { const t = document.createElement('i'); t.className = 'tv-tut tv-tut-' + k; t.dataset.k = k; cerceve.append(t); return t; });
        const topuz = document.createElement('i');
        topuz.className = 'tv-topuz'; cerceve.append(topuz);
        const cerceveKap = document.createElement('div');  // kenardan taşan kutu kâğıdın dışındaki düğmeleri örtmesin
        cerceveKap.className = 'tv-kutu-kap'; cerceveKap.append(cerceve); kap.append(cerceveKap);

        function kutuParca() {                             // çevrilmiş, döndürülmüş, büyütülmüş hâli
            const k = K.kutu;
            if (!k.hazir) {
                let p = M.parcaYap(k.parcalar[k.sira]);
                if (k.yan) p = M.yanCevir(p);
                if (k.dik) p = M.dikeyCevir(p);
                for (let i = 0; i < k.don; i++) p = M.dondur(p);
                k.hazir = p;
            }
            return k.hazir;
        }
        const kutuIzleri = () => M.izler(kutuParca(), K.kutu.x, K.kutu.y, K.kutu.aynasiz ? 0 : is.ayna(), n());
        /** Boyu ya da yönü değişen kutu ortasından büyür; kâğıdın dışında kaybolmaz. sabit: [kare x, kare y, sağa mı, aşağı mı] tutulan köşenin karşısı */
        function kutuDegisti(f, sabit) {
            const k = K.kutu, e = kutuParca(), mx = k.x + e.en / 2, my = k.y + e.boy / 2;
            if (f) { f(k); k.hazir = null; }
            const p = kutuParca();
            if (sabit) { k.x = sabit[2] ? sabit[0] : sabit[0] - p.en; k.y = sabit[3] ? sabit[1] : sabit[1] - p.boy; } else { k.x = Math.round(mx - p.en / 2); k.y = Math.round(my - p.boy / 2); }
            kutuSinir(); kirlet();
            if (is.kutuBoyu) is.kutuBoyu();
        }
        /** Uzun kenarı istenen boya en yakın olan boy (kare sayısı, kesirli olabilir) */
        function boyaGetir(uzun, sabit) {
            const k = K.kutu;
            let iyi = 0, fark = 1e9;
            k.parcalar.forEach((a, i) => { const f = Math.abs(Math.max(...M.parcaBoyu(a)) - uzun); if (f < fark) { fark = f; iyi = i; } });
            if (iyi !== k.sira) kutuDegisti((q) => { q.sira = iyi; }, sabit);
        }
        /** Boyu bu kadar kare değiştirir (eksi: küçült); uca gelince orada durur. Boylar sırayla birer kare artar */
        function boyAdimla(kac) {
            const i = Math.max(0, Math.min(K.kutu.parcalar.length - 1, K.kutu.sira + kac));
            if (i === K.kutu.sira) return false;
            kutuDegisti((q) => { q.sira = i; });
            return true;
        }
        function kutuSinir() {
            const k = K.kutu, p = kutuParca(), N = n(), px = Math.ceil(p.en / 3), py = Math.ceil(p.boy / 3);   // üçte ikisi kenardan taşabilir (köşede yarım güneş)
            k.x = Math.max(px - p.en, Math.min(N - px, k.x)); k.y = Math.max(py - p.boy, Math.min(N - py, k.y));
        }
        /** x, y verilmezse görünen alanın ortasına */
        function kutuKoy(k) {
            K.kutu = Object.assign({ sira: 0, yan: false, dik: false, don: 0, hazir: null }, k);
            const p = kutuParca(), g = n() / z;
            if (k.x === undefined) { K.kutu.x = Math.round(ox + (g - p.en) / 2); K.kutu.y = Math.round(oy + (g - p.boy) / 2); } else if (k.orta) { K.kutu.x = Math.round(k.x - p.en / 2); K.kutu.y = Math.round(k.y - p.boy / 2); }
            kutuSinir();
            cerceve.hidden = false;
            kirlet();
        }
        function kutuKapat() { K.kutu = null; cerceve.hidden = true; kirlet(); }
        function kutuYerlestir() {
            if (!K.kutu) return;
            const k = K.kutu, p = kutuParca(), h = hucre(), [x, y] = ekrana(k.x, k.y), en = p.en * h, boy = p.boy * h;
            Object.assign(cerceve.style, { left: x + 'px', top: y + 'px', width: en + 'px', height: boy + 'px' });
            // Kutu kenardan taşsa ya da çok küçük olsa da dört tutamaç kâğıtta, birbirinden ayrı ve ortası tutulacak kadar açık durur
            const iki = (bas, uz) => { const a = Math.max(PAY, Math.min(W - PAY - ARA, bas - Math.max(0, (ARA - uz) / 2))); return [a, Math.min(W - PAY, Math.max(a + ARA, bas + uz + Math.max(0, (ARA - uz) / 2)))]; };
            const [x0, x1] = iki(x, en), [y0, y1] = iki(y, boy), ust_ = y0 - 28 >= PAY;
            for (const t of tutamaclar) { t.style.left = (t.dataset.k[1] === 'd' ? x1 : x0) - x + 'px'; t.style.top = (t.dataset.k[0] === 'g' ? y1 : y0) - y + 'px'; }
            topuz.style.left = (x0 + x1) / 2 - x + 'px'; topuz.style.top = (ust_ ? y0 - 28 : y1 + 28 <= W - PAY ? y1 + 28 : y0) - y + 'px';   // üstte yer yoksa altta
            for (const t of tutamaclar) t.hidden = k.parcalar.length < 2;
        }

        // ---- Dokunma ----
        const parmak = new Map();                          // parmak no → { x, y, ax, ay (en son kıpırdadığı yer), ms, oynadi, avuc: sayılmaz }
        let is_ = null, cimdik = null, kalemMs = -1e9, tekerPay = 0;     // is_: süren iş; cimdik: iki parmak
        function yer(e) { const r = kap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
        const kareye = (px, py) => [Math.floor(px / hucre() + ox), Math.floor(py / hucre() + oy)];

        const sayilan = () => [...parmak.values()].filter((q) => !q.avuc);
        const duruyor = (q) => performance.now() - q.ms >= (q.oynadi ? DUR_MS : TIK_MS);
        function isiBirak() { if (!is_) return; const r = is_; is_ = null; if (yeni_(r)) r.iptal(); else r.bitir(); }
        function kistir([a, b]) {
            cimdik = { ara: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            if (kutuda(a) || kutuda(b)) { const k = K.kutu, p = kutuParca(); cimdik.kutu = k; cimdik.uzun = Math.max(p.en, p.boy); cimdik.mx = k.x + p.en / 2; cimdik.my = k.y + p.boy / 2; }
            kirlet();
        }
        /** İki parmaktan biri eldeki resmin üstündeyse açıp kapamak kâğıdı değil resmi büyütür küçültür */
        const kutuda = (q) => { const k = K.kutu, p = k && kutuParca(), h = hucre(); if (!k) return false; const [x, y] = ekrana(k.x, k.y), a = Math.max(6, (48 - p.en * h) / 2), b = Math.max(6, (48 - p.boy * h) / 2); return q.x >= x - a && q.y >= y - b && q.x <= x + p.en * h + a && q.y <= y + p.boy * h + b; };
        const yeni_ = (r) => r.bekler || performance.now() - r.t0 < TIK_MS;   // iz bırakmadan bırakılabilir mi
        function kutuIsi(e, px, py) {
            const k = K.kutu, h = hucre(), p = kutuParca(), t = e.target;
            if (t === topuz) {
                const [cx, cy] = ekrana(k.x + p.en / 2, k.y + p.boy / 2), d0 = k.don;
                let oynadi = false;
                return {
                    git(qx, qy) { if (!oynadi && Math.hypot(qx - px, qy - py) < 12) return; oynadi = true; const a = Math.round((Math.atan2(qx - cx, cy - qy)) / (Math.PI / 2)), y_ = ((d0 + a) % 4 + 4) % 4; if (y_ !== K.kutu.don) kutuDegisti((q) => { q.don = y_; }); },
                    bitir() { if (!oynadi) kutuDegisti((q) => { q.don = (q.don + 1) % 4; }); }, iptal() {},
                };
            }
            if (t.dataset && t.dataset.k) {
                const sag = t.dataset.k[1] === 'd', asagi = t.dataset.k[0] === 'g', sabit = [sag ? k.x : k.x + p.en, asagi ? k.y : k.y + p.boy, sag, asagi];
                return {
                    git(qx, qy) {                           // tutulduğu yerden ne kadar çekildiyse o kadar (küçük kutunun tutamacı köşenin dışında durur, dokununca sıçramasın)
                        const a = 1 + (sag ? 1 : -1) * (qx - px) / h / p.en, b = 1 + (asagi ? 1 : -1) * (qy - py) / h / p.boy;
                        boyaGetir(Math.max(p.en, p.boy) * (Math.abs(a - 1) > Math.abs(b - 1) ? a : b), sabit);
                    },
                    bitir() {}, iptal() {},
                };
            }
            const [x, y] = ekrana(k.x, k.y), pay = (b) => Math.max(6, (48 - b * h) / 2);   // küçük parça da parmakla tutulur
            if (px < x - pay(p.en) || py < y - pay(p.boy) || px > x + p.en * h + pay(p.en) || py > y + p.boy * h + pay(p.boy)) return null;
            const kx = k.x, ky = k.y;
            return { git(qx, qy) { k.x = kx + Math.round((qx - px) / h); k.y = ky + Math.round((qy - py) / h); kutuSinir(); kirlet(); }, bitir() {}, iptal() { k.x = kx; k.y = ky; kirlet(); } };
        }
        function kaydirIsi(px, py) { const a = ox, b = oy; return { git(qx, qy) { ox = a - (qx - px) / hucre(); oy = b - (qy - py) / hucre(); kirlet(); }, bitir() {}, iptal() {} }; }

        function bas(e) {
            if (e.pointerType === 'pen') kalemMs = performance.now();
            else if (e.pointerType === 'touch' && performance.now() - kalemMs < 1500) return;   // kalemle çizerken masaya dayanan avuç
            const [px, py] = yer(e);
            e.preventDefault();
            resim.focus({ preventScroll: true });
            imlec = null;
            const once = sayilan(), q = once[0], p = { x: px, y: py, ax: px, ay: py, ms: performance.now(), oynadi: false, avuc: false };
            parmak.set(e.pointerId, p);
            try { kap.setPointerCapture(e.pointerId); } catch (h) { /* işaretçi çoktan kalkmış */ }
            if (once.length > 1) { p.avuc = true; return; }
            if (q) {
                const durgun = e.pointerType === 'pen' || duruyor(q);
                if (is_ && !durgun && !yeni_(is_)) { p.avuc = true; return; }
                isiBirak();
                const tutamac = e.target === topuz || (e.target.dataset && e.target.dataset.k);
                if (!durgun || (K.kutu && (!kutuIsi(e, px, py) || (kutuda(q) && !tutamac && e.pointerType !== 'pen')))) { kistir([q, p]); return; }   // kutu eldeyken dışına gelen ikinci parmak yapıştırmaz
                q.avuc = true; q.ax = q.x; q.ay = q.y; cimdik = null;
            }
            let r = null;
            if (e.button === 1) r = kaydirIsi(px, py);
            else if (K.kutu) r = kutuIsi(e, px, py) || { git() {}, bitir: is.kutuBirak, iptal() {}, bekler: true };   // dışına dokunmak yapıştırır; parmak kalkınca, çünkü ikinci parmak gelebilir
            else {
                const [x, y] = kareye(px, py), g = is.bas(x, y, { sag: e.button === 2, esit: e.shiftKey });
                if (g === 'kaydir') r = kaydirIsi(px, py);
                else if (g) r = { git(qx, qy) { g.git(...kareye(qx, qy)); }, bitir: g.bitir, iptal: g.iptal };
            }
            if (r) { is_ = r; is_.t0 = performance.now(); is_.id = e.pointerId; is_.duran = e.pointerType === 'pen' ? null : q; }
            kirlet();
        }
        function kay(e) {
            const p = parmak.get(e.pointerId), an = performance.now();
            if (!p) return;
            if (e.pointerType === 'pen') kalemMs = an;
            [p.x, p.y] = yer(e);
            const yol = Math.hypot(p.x - p.ax, p.y - p.ay);
            if (p.avuc) {                                  // ağır davranan çocuk: iki parmak da kayıyorsa çizmiyor, yakınlaştırıyordur
                if (is_ && is_.duran === p && yol >= KISTIR && an - is_.t0 < DUR_MS) { is_.iptal(); is_ = null; p.avuc = false; kistir(sayilan()); }
                return;
            }
            if (yol > KIPIRTI) { p.ax = p.x; p.ay = p.y; p.ms = an; p.oynadi = true; }
            if (cimdik) {
                const [a, b] = sayilan();
                if (!b) return;
                const ara_ = Math.hypot(a.x - b.x, a.y - b.y) || 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
                if (cimdik.kutu) {
                    if (cimdik.kutu !== K.kutu) return;
                    boyaGetir(cimdik.uzun * ara_ / cimdik.ara);
                    const k = K.kutu, q = kutuParca();
                    k.x = Math.round(cimdik.mx + (x - cimdik.x) / hucre() - q.en / 2); k.y = Math.round(cimdik.my + (y - cimdik.y) / hucre() - q.boy / 2);
                    kutuSinir(); kirlet();
                    return;
                }
                ox -= (x - cimdik.x) / hucre(); oy -= (y - cimdik.y) / hucre();
                yakinlas(ara_ / cimdik.ara, x, y);
                cimdik = { ara: ara_, x, y };
                return;
            }
            if (!is_ || is_.id !== e.pointerId) return;
            const L = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
            for (const q of L.length ? L : [e]) is_.git(...yer(q));
            kirlet();
        }
        function birak(e) {
            if (!parmak.delete(e.pointerId)) return;
            if (is_ && is_.id === e.pointerId) { const r = is_; is_ = null; if (e.type === 'pointercancel' && yeni_(r)) r.iptal(); else r.bitir(); kirlet(); }
            if (!sayilan().length) cimdik = null;
        }
        function teker(e) {
            e.preventDefault();
            const [px, py] = yer(e), kac = Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode ? 30 : 1)));
            if (kutuda({ x: px, y: py })) {                 // tekerlek elde duran resmin üstünde: resim büyür küçülür
                tekerPay -= kac;
                while (Math.abs(tekerPay) >= 60) { const y = Math.sign(tekerPay); tekerPay = Math.abs(kac) >= 60 ? 0 : tekerPay - y * 60; if (!boyAdimla(y * Math.max(1, Math.round(K.kutu.sira / 12)))) { tekerPay = 0; break; } }
                return;
            }
            tekerPay = 0;
            yakinlas(Math.pow(1.0018, -kac), px, py);
        }
        const menu = (e) => e.preventDefault();
        kap.addEventListener('pointerdown', bas);
        kap.addEventListener('pointermove', kay);
        kap.addEventListener('pointerup', birak);
        kap.addEventListener('pointercancel', birak);
        kap.addEventListener('wheel', teker, { passive: false });
        kap.addEventListener('contextmenu', menu);
        resim.addEventListener('blur', () => { if (imlec) { imlec = null; kirlet(); } });

        /** Klavyeyle çizim: ok tuşları kare imlecini gezdirir, boşluk o kareye dokunur */
        function tusla(tus) {
            const N = n(), Y = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[tus];
            if (document.activeElement !== resim) return false;
            if (Y) { imlec = imlec ? [Math.max(0, Math.min(N - 1, imlec[0] + Y[0])), Math.max(0, Math.min(N - 1, imlec[1] + Y[1]))] : [N >> 1, N >> 1]; kirlet(); return true; }
            if (!imlec) { imlec = [N >> 1, N >> 1]; kirlet(); return true; }      // ilk basış yalnız imleci gösterir
            if (tus === ' ' || tus === 'Enter') { const g = is.bas(imlec[0], imlec[1], {}); if (g && g.bitir) g.bitir(); kirlet(); return true; }
            return false;
        }

        const K = {
            kutu: null, kutuKoy, kutuKapat, kutuDegisti, boyAdimla, kutuIzleri, kutuParca, kutuSinir,
            kirlet, boyutla, yakinlas, sigdir, tusla, ekrana, hucre,
            mesgul: () => !!is_,
            odaklan: () => resim.focus({ preventScroll: true }),
            /** Öteki parmak bir düğmeye basıyor: duran parmağın işi biter. false: o parmak çiziyor, düğmeye değen avuçtur */
            duranBirak() {
                const L = sayilan();
                if (is_ && L.some((q) => q.oynadi && !duruyor(q))) return false;
                isiBirak(); cimdik = null; L.forEach((q) => { q.avuc = true; });
                return true;
            },
            birakHepsi() { if (is_) { const r = is_; is_ = null; r.bitir(); } parmak.clear(); cimdik = null; },
            kapat() { canli = false; cancelAnimationFrame(raf); K.birakHepsi(); },
        };
        return K;
    }

    return { kur, resimle };
})();
