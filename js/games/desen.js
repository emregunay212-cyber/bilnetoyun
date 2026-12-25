/* global DesenMotor, OyunGorsel, OyunOku */
/* ============================================
   OYUN: Desen Tamamlama — Boncuk Atölyesi (sahne)
   --------------------------------------------
   Takıcı Panda'nın kadife tepsisinde yarım kolye var: çocuk kuralı bulur, eksik boncuğu takar. Biten kolye askıya, sonuncusu Panda'nın boynuna gider.
   Kurallar DOM'suz js/games/desen-motor.js'te; resimler js/gorsel/desen.js (Blender). Yıldızı GameEngine hesaplar.
   Okuma bilmeyen çocuk: ne yapılacağını yanıp sönen boş yuva, gösteren el ve dizinin sırayla zıplaması anlatır; yazı ve ses yalnız ektir.
   Adı _n ile biten resimler gridir: boya() açıklığına göre istenen renge çevirir (6 biçim → 36 boncuk).
   ============================================ */

const Desen = (() => {
    const id = 'desen';
    const M = DesenMotor;
    const levels = M.BOLUMLER.map((b) => ({ ad: b.ad, tur: b.tur }));
    const AZ = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const RESIMSIZ_BEKLE = 8000;                    // inmeyen resim sayfası en çok 8 saniyede bir yeniden istenir
    const TITREME = 24;                             // parmak en çok bu kadar kaydıysa sürükleme değil dokunuştur (px)
    const DURAN = 700;                              // bundan uzun duran parmak tableti tutuyor olabilir; aynı boncuğa bundan çabuk ikinci basış da tek dokunuştur (ms)
    const YAKALA = 46;                              // sürüklenen boncuk yuvaya bu kadar yakın bırakılsa da takılır
    const VUR = 170, DALGA = 80, GOSTERI = 2600;    // kural çalarken ve kolye bitince boncuk arası süre · bölüm sonu
    const BOYLAR = [0, 0.46, 0.64, 0.82, 1];        // 'boy' sorusunda küçükten büyüğe
    const INCI = ['#77718F', '#B9B4CC', '#EFEDF7', '#FFFFFF'];      // "biçime bak" yardımında bütün boncuklar inci olur
    // Dizinin sırası kulakla da duyulur: hub'ın üç yumuşak sesi do-mi-sol aralığındadır (400-500-600 Hz)
    const NOTA = ['pop', 'flip', 'tap'];

    let G = null, sayfaHata = {}, boyalar = {};
    let kap, el, O, cb, bolum, zaman = [], bosta = 0, pozNo = 0, kuralNo = 0, odakNo = 0;
    let kilit, tutulan = new Map(), elAnim = null, elYolu = null, dinleyen = [], gozcu = null, basilan = null, olay = 0, ipucuTur = -1, L = null, biten = [], gosteriMi = false, sonYer = '', bekleyenSoz = 0;

    const later = (f, ms) => { const t = setTimeout(() => { zaman = zaman.filter((x) => x !== t); f(); }, ms); zaman.push(t); return t; };
    const vazgec = (t) => { clearTimeout(t); zaman = zaman.filter((x) => x !== t); };
    const dinle = (hedef, tur, f, ayar) => { hedef.addEventListener(tur, f, ayar); dinleyen.push(() => hedef.removeEventListener(tur, f, ayar)); };
    const h = (etiket, sinif, ust, yazi) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; if (ust) ust.appendChild(e); if (etiket === 'button') e.type = 'button'; return e; };
    const hepsi = (s) => [...kap.querySelectorAll(s)];
    const ses = (ad) => { if (typeof AudioManager !== 'undefined') AudioManager.play(ad); };
    const say = (metin) => { vazgec(bekleyenSoz); if (window.OyunOku) OyunOku.soyle(metin); };
    // Süren sözü kesmez (biten kolyenin kuralı sonuna kadar duyulsun); en çok 2,5 sn bekler
    const bitinceSay = (metin, ms, kalan = 2500) => { vazgec(bekleyenSoz); bekleyenSoz = later(() => (kalan > 0 && window.speechSynthesis && speechSynthesis.speaking ? bitinceSay(metin, 125, kalan - 125) : say(metin)), ms); };
    const ziplat = (e, sinif) => { if (!e) return; e.classList.remove(sinif); void e.offsetWidth; e.classList.add(sinif); };
    const yer = (e, x, y, w, yuk) => { e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.width = w + 'px'; e.style.height = yuk + 'px'; };
    const DPR = () => Math.min(2, window.devicePixelRatio || 1);

    // ------------------------------------------------------------ resimler
    function sayfa(ad) {
        if (Date.now() < (sayfaHata[ad] || 0)) return Promise.reject(new Error('bekle'));
        return G.yukle(ad).catch((e) => { sayfaHata[ad] = Date.now() + RESIMSIZ_BEKLE; throw e; });
    }
    const kare = (ad) => (G ? window.OYUN_GORSEL[id].kare[ad] : null);
    // Parçayı kendi <canvas>'ında verir; resim inmezse düz biçimli kutu kalır (oyun yine oynanır). cerceve: [en, boy, dayanak x, y]
    function resim(ad, sinif, ust, cerceve) {
        const c = h('canvas', 'ds-r duz ' + (sinif || ''), ust), p = kare(ad);
        c.setAttribute('aria-hidden', 'true'); c.dataset.r = ad;
        if (!p) return c;
        const k = p[3] / p[7], q = cerceve;
        c.width = q ? Math.round(q[0] * k) : p[3]; c.height = q ? Math.round(q[1] * k) : p[4];
        sayfa(p[0]).then((r) => {
            c.getContext('2d').drawImage(r, p[1], p[2], p[3], p[4], q ? (q[2] + p[5]) * k : 0, q ? (q[3] + p[6]) * k : 0, p[3], p[4]);
            c.classList.remove('duz');
        }, () => {});
        return c;
    }
    // Tepsi dokuz parçadan tuvale çizilir: köşeler kendi boyunda, kenarlar ve kadife uzar. border-image kullanılmaz: %125 büyütmede parçaların arasında çizgi kalıyordu
    const KOSE = 98;
    function tepsiCiz(w, y, kose) {
        const c = el.tepsir, k = DPR(), W = Math.round(w * k), H = Math.round(y * k), q = Math.min(Math.round(kose * k), W >> 1, H >> 1), im = [W, H, q].join();
        if (!G || c.dataset.im === im) return;
        sayfa('tepsi').then((r) => {
            c.dataset.im = im; c.width = W; c.height = H;
            const x = c.getContext('2d'), R = r.width, d = (n, t) => [[0, q], [q, n - 2 * q], [n - q, q]][t], s = [[0, KOSE], [KOSE, R - 2 * KOSE], [R - KOSE, KOSE]];
            x.imageSmoothingQuality = 'high';
            for (let i = 0; i < 9; i++) { const a = i % 3, b = (i / 3) | 0, [X, en] = d(W, a), [Y, boy] = d(H, b); if (en > 0 && boy > 0) x.drawImage(r, s[a][0], s[b][0], s[a][1], s[b][1], X, Y, en, boy); }
            c.parentNode.classList.remove('duz');
        }, () => {});
    }
    // Açıklık → renk: gölge koyu tonuna, orta rengin kendisine, parlak yer açık tonuna, en parlağı beyaza gider
    const DURAK = [0, 0.38, 0.70, 0.88, 1];
    function tablo(ton) {
        const C = ton.concat('#FFFFFF').map((s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))), T = new Uint8Array(256 * 3);
        for (let v = 0; v < 256; v++) {
            const a = v / 255;
            let i = 0;
            while (i < 3 && a > DURAK[i + 1]) i++;
            const u = (a - DURAK[i]) / (DURAK[i + 1] - DURAK[i]);
            for (let k = 0; k < 3; k++) T[v * 3 + k] = C[i][k] + (C[i + 1][k] - C[i][k]) * u;
        }
        return T;
    }
    const SEKIL_BOYU = { silindir: 0.88, yildiz: 1.02, elmas: 0.95, kalp: 0.96, kure: 1.02, kup: 1.04 };      // yan yana dizilince eş irilikte dursunlar
    function boyali(sekil, renk) {
        const a = sekil + '/' + renk;
        if (boyalar[a]) return boyalar[a];
        const p = kare('boncuk_' + sekil + '_n');
        if (!p) return Promise.reject(new Error('resim yok'));
        const soz = boyalar[a] = sayfa(p[0]).then((r) => {
            const k = p[3] / p[7], c = document.createElement('canvas'), n = Math.round(72 * k);
            c.width = c.height = n;
            const x = c.getContext('2d', { willReadFrequently: true });
            const o = SEKIL_BOYU[sekil] || 1;
            x.translate(n / 2, n / 2); x.scale(o, o);
            x.drawImage(r, p[1], p[2], p[3], p[4], p[5] * k, p[6] * k, p[3], p[4]);
            const v = x.getImageData(0, 0, n, n), d = v.data, T = tablo(renk === 'inci' ? INCI : M.RENKLER[renk].ton);
            for (let i = 0; i < d.length; i += 4) {
                if (!d[i + 3]) continue;
                const g = Math.round(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) * 3;
                d[i] = T[g]; d[i + 1] = T[g + 1]; d[i + 2] = T[g + 2];
            }
            x.putImageData(v, 0, 0);
            return c;
        });
        soz.catch(() => { delete boyalar[a]; });
        return soz;
    }
    // Tek boncuk: b px kare. sekil/renk sonradan değişebilir (yardımda)
    function bon(x, b, ust) {
        const c = h('canvas', 'ds-b duz', ust);
        c.setAttribute('aria-hidden', 'true');
        bonCiz(c, x.s, x.r, b);
        return c;
    }
    function bonCiz(c, sekil, renk, b) {
        const n = c.sira = (c.sira || 0) + 1;
        c.dataset.s = sekil; c.dataset.c = renk; c.style.width = c.style.height = b + 'px';
        c.style.setProperty('--r', renk === 'inci' ? INCI[2] : M.RENKLER[renk].ton[2]);
        boyali(sekil, renk).then((k) => {
            if (c.sira !== n) return;
            const w = Math.max(1, Math.round(b * DPR()));
            c.width = c.height = w;
            const x = c.getContext('2d');
            x.imageSmoothingQuality = 'high';
            x.drawImage(k, 0, 0, w, w);
            c.classList.remove('duz');
        }, () => {});
    }
    // Yuvaya, göze ya da uçana konan parça: boncuk; sarkaçta alt alta n boncuk
    function parca(x, b, ust, sinif, odak) {
        const e = h('span', 'ds-parca ' + (sinif || ''), ust), k = O.soru && O.soru.tip === 'boy' ? BOYLAR[x.b] : 1;
        e.x = x;
        if (O.soru && O.soru.tip === 'sarkac') { e.style.setProperty('--sb', b + 'px'); h('i', 'ds-ipc', e); for (let i = 0; i < x.n; i++) bon(x, b, e); }
        else bon({ s: odak === 'renk' ? 'kure' : x.s, r: odak === 'sekil' ? 'inci' : x.r }, b * k, e);
        return e;
    }

    // ------------------------------------------------------------ kolyenin geometrisi: tepside, askıda ve Panda'nın boynunda aynı
    // İki uçtan sarkan ip (parabol). Boncuklar ortadan iki yana, ip boyunca eşit aralıkla dizilir.
    function egri(A, d) {
        const P = [], N = 120;
        let u = 0;
        for (let i = 0; i <= N; i++) {
            const x = -A + 2 * A * i / N, y = d * (1 - (x / A) ** 2);
            if (i) u += Math.hypot(x - P[i - 1].x, y - P[i - 1].y);
            P.push({ x, y, u });
        }
        return P;
    }
    function noktaU(P, u) {
        let i = 1;
        while (i < P.length - 1 && P[i].u < u) i++;
        const a = P[i - 1], b = P[i], t = (u - a.u) / (b.u - a.u || 1);
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    const SIRA = 0.86;                               // sarkaçta alt alta boncukların aralığı (boncuk boyu cinsinden)
    const salkim = (n) => 1 + (n - 1) * SIRA;
    function duzen(s, w, y, ust = 999, derin = 1, uzun = 1.5) {
        const n = s.tip === 'kur' ? M.KUR_BOY : s.dizi.length, orta = w / 2;
        if (s.tip === 'sarkac') {
            const m = Math.max(...s.dizi.concat(s.secenek).map((x) => x.n)), d = Math.min(12, y * 0.05), b = Math.min(ust, w / n * 0.92, (y - d - 4) / (salkim(m) + 0.17));
            const E = egri(orta - 2, d), adim = Math.min(w / n, b * 2.5);
            return { b, m, E, orta, ustY: 2, nok: s.dizi.map((_, i) => { const x = (i - (n - 1) / 2) * adim; return { x: orta + x, y: 2 + d * (1 - (x / (orta - 2)) ** 2) }; }) };
        }
        let a = 4, c = Math.min(ust, y * 0.62, w / 3);
        const kur = (b) => { const A = orta - b * 0.45, d = Math.max(2, Math.min((y - b) * derin, A * uzun)); return { E: egri(A, d), A, d }; };
        for (let i = 0; i < 16; i++) { const b = (a + c) / 2, k = kur(b); if ((n + 0.45) * b <= k.E[k.E.length - 1].u) a = b; else c = b; }
        const b = a, k = kur(b), top = k.E[k.E.length - 1].u, ustY = (y - k.d - b) / 2 + b / 2;
        return { b, E: k.E, orta, ustY, nok: Array.from({ length: n }, (_, i) => { const p = noktaU(k.E, top / 2 + (i - (n - 1) / 2) * b); return { x: orta + p.x, y: ustY + p.y }; }) };
    }
    const ipYolu = (D) => 'M' + D.E.filter((_, i) => i % 4 === 0).map((p) => (D.orta + p.x).toFixed(1) + ' ' + (D.ustY + p.y).toFixed(1)).join('L');
    // Küçük kolye tek tuvale çizilir: askıda iki ucu yukarıda kancada birleşir, Panda'da ("boyunda") uçlar kafanın arkasına girer
    function kucukKolye(c, s, w, y, boyunda, olcek = 1) {
        const ilmek = boyunda ? 0 : y * 0.22, k = DPR() * olcek, D = duzen(s, w, y - ilmek, 999, 1, boyunda ? 1.5 : 2.4), n = c.sira = (c.sira || 0) + 1;
        const kay = boyunda || s.tip === 'sarkac' ? ilmek : ilmek + D.b / 2 - D.ustY;
        c.width = Math.round(w * k); c.height = Math.round(y * k);
        const x = c.getContext('2d');
        x.scale(k, k); x.imageSmoothingQuality = 'high';
        x.strokeStyle = '#C98A2B'; x.lineWidth = Math.max(1, D.b * 0.10); x.lineJoin = 'round';
        x.save(); x.translate(0, kay);
        x.stroke(new Path2D(ipYolu(D)));
        x.restore();
        [D.E[0], D.E[D.E.length - 1]].forEach((p, i) => { x.beginPath(); x.moveTo(D.orta + p.x, D.ustY + p.y + kay); x.lineTo(boyunda ? D.orta + p.x + (i ? -1 : 1) * w * 0.02 : w / 2, 0); x.stroke(); });
        s.dizi.forEach((o, i) => {
            const p = D.nok[i] && { x: D.nok[i].x, y: D.nok[i].y + kay };
            if (!p) return;
            const b = s.tip === 'boy' ? D.b * BOYLAR[o.b] : D.b;
            for (let j = 0; j < (s.tip === 'sarkac' ? o.n : 1); j++) {
                const py = s.tip === 'sarkac' ? p.y + D.b * (0.62 + j * SIRA) : p.y;
                boyali(o.s, o.r).then((r) => { if (c.sira === n) x.drawImage(r, p.x - b / 2, py - b / 2, b, b); }, () => { if (c.sira !== n) return; x.fillStyle = M.RENKLER[o.r].ton[2]; x.beginPath(); x.arc(p.x, py, b * 0.42, 0, 7); x.fill(); });
            }
        });
    }

    // ------------------------------------------------------------ sahnenin sabit parçaları
    const PANDA = [92, 100, 46, 86];                 // üç pozun ortak çerçevesi (çizim pikseli); masanın kenarı 86'da
    function sahneKur(alan) {
        kap = h('div', 'ds-kap', alan);
        kap.tabIndex = -1;
        kap.setAttribute('role', 'group'); kap.setAttribute('aria-label', 'Boncuk Atölyesi');
        el = {};
        el.raf = resim('raf', 'ds-raf', kap);
        el.aski = h('div', 'ds-aski', kap);
        resim('aski', 'ds-cubuk', el.aski);
        el.kolye = Array.from({ length: 5 }, () => { const c = h('canvas', 'ds-kolye', el.aski); c.setAttribute('aria-hidden', 'true'); return c; });
        el.panda = h('button', 'ds-panda', kap);
        el.panda.dataset.is = 'p'; el.panda.setAttribute('aria-label', 'Panda: yönergeyi yinele');
        const ic = h('span', 'ds-pic', el.panda);
        ['bekle', 'dusun', 'mutlu'].forEach((p) => resim('panda_' + p, 'ds-poz p-' + p, ic, PANDA));
        el.boyun = h('canvas', 'ds-boyun', ic); el.boyun.setAttribute('aria-hidden', 'true');
        el.masa = h('div', 'ds-masa', kap); el.masa2 = h('div', 'ds-masa ds-masa2', kap);
        el.sus = [resim('makara', 'ds-sus', kap), resim('dokuk', 'ds-sus', kap)];
        el.soz = h('div', 'ds-soz', kap);
        el.yazi = h('span', 'ds-yazi', el.soz); el.yazi.setAttribute('role', 'status');
        if (window.OyunOku) el.soz.appendChild(OyunOku.dugme(() => { vazgec(bekleyenSoz); return O.soru && O.soru.oku; }, 'ds-dinle'));
        el.tepsi = h('div', 'ds-tepsi duz', kap);
        el.tepsir = h('canvas', 'ds-tepsir', el.tepsi); el.tepsir.setAttribute('aria-hidden', 'true');
        el.dizi = h('div', 'ds-dizi', el.tepsi);
        el.alan = h('div', 'ds-alan', kap);
        el.ust = h('div', 'ds-ust', kap);
        el.el = resim('el', 'ds-el', el.ust); el.el.hidden = true;
        poz('bekle');

        dinle(kap, 'pointerdown', bas);
        dinle(window, 'pointermove', kay, { passive: true });
        dinle(window, 'pointerup', birak);
        dinle(window, 'pointercancel', birak);
        dinle(kap, 'click', tikla);
        dinle(kap, 'keydown', tus);
        dinle(kap, 'contextmenu', (e) => e.preventDefault());
        dinle(kap, 'dragstart', (e) => e.preventDefault());
        dinle(window, 'resize', yerlestir);
        // Sesler sonradan gelince dinle düğmesi belirir, konuşma balonu büyür: yerleşim yeniden ölçülür
        if (window.ResizeObserver) { gozcu = new ResizeObserver(yerlestir); gozcu.observe(kap); gozcu.observe(el.soz); }
    }

    // ------------------------------------------------------------ yerleşim: bütün yerler buradan
    function dizilim(n, w, y, ust) {                 // n yuvarlak gözü w × y alana en büyük boyla dizer
        let en = { b: 0, k: n };
        for (let s = 1; s <= n; s++) { const k = Math.ceil(n / s), b = Math.min(w / k, y / s, ust); if (b > en.b + 0.5) en = { b, k }; }
        return { b: Math.floor(en.b), k: en.k };
    }
    function yerlestir() {
        if (!kap || !O) return;
        if (gosteriMi) { gosteriYer(false); return; }
        const W = kap.clientWidth, H = kap.clientHeight, s = O.soru;
        if (!W || !H || !s) return;
        const st = getComputedStyle(kap), sol = parseFloat(st.getPropertyValue('--sol')) || 0, sag = parseFloat(st.getPropertyValue('--sag')) || 0;
        const basik = H < 430 && W > H * 1.25, dik = !basik && W / H < 1.1, sarkac = s.tip === 'sarkac', kur = s.tip === 'kur';
        kap.dataset.bicim = basik ? 'basik' : dik ? 'dik' : 'yan';
        kap.classList.toggle('dar', W < 380);
        const olc = basik || dik ? 1 : Math.max(1, Math.min(1.6, H / 760, W / 1340));
        kap.style.setProperty('--o', olc.toFixed(2));
        const pandaKoy = (cx, taban, yuk) => { const w = yuk * PANDA[0] / PANDA[1], ust = yuk * PANDA[3] / PANDA[1]; yer(el.panda, cx - w / 2, taban - ust, w, ust); };      // düğme masanın üstünde kalan kadardır
        const askiKoy = (x, y, w, kh) => {           // kancalar çekimde 72 px arayla, çubuk 380 px
            const k = w / 380;
            yer(el.aski, x, y, w, 52 * k);
            el.kolye.forEach((c, i) => { const g = 66 * k; yer(c, (190 + (i - 2) * 72) * k - g / 2, 40 * k, g, kh); if (biten[i]) kucukKolye(c, biten[i], g, kh); });
        };
        // Salkım uzundur: boncuk böyle daha iri duruyorsa seçenekler tepsinin altına değil yanına dizilir
        const irilik = (w, yuk) => { const m = Math.max(...s.dizi.concat(s.secenek).map((x) => x.n)); return Math.min((w - 50) / s.dizi.length * 0.92, (yuk - 70) / (salkim(m) + 0.17)); };
        const yandan = (x, y, w, yuk, goz, ara) => {
            const aw = s.secenek.length * (goz + ara) - ara, tw = w - aw - ara - 6;
            if (irilik(tw, yuk) < irilik(T.w, T.h)) return;
            yanda = true;
            A = { x: x + w - aw, y, w: aw, h: yuk };
            T = { x, y, w: tw, h: yuk };
        };
        let T, A, masaY, solX = 0, yanda = false;                   // T: tepsi, A: seçenekler
        if (basik) {
            const S = Math.max(150, Math.min(250, W * 0.27));
            solX = sol + S;
            masaY = H - Math.max(14, H * 0.07);
            const sozH = el.soz.offsetHeight || 44, kalan = masaY - sozH - 12, askiH = H > 270 ? Math.min(66, kalan * 0.30) : 0;
            yer(el.soz, sol + 4, 6, S - 8, 0); el.soz.style.height = '';
            el.aski.hidden = !askiH;
            if (askiH) askiKoy(sol + 10, sozH + 12, S - 20, askiH - 40 * (S - 20) / 380);
            pandaKoy(sol + S / 2, masaY, Math.min((kalan - askiH) * PANDA[1] / PANDA[3], (S - 4) * PANDA[1] / PANDA[0]));
            const g = W - solX - sag - 20, oh = Math.min(H * 0.37, 150);
            A = { x: solX + 10, y: H - oh - 8, w: g, h: oh };
            T = { x: solX + 10, y: 8, w: g, h: H - oh - 24 };
            if (sarkac) yandan(solX + 10, 8, g, H - 16, Math.max(64, Math.min(96, g * 0.14)), 10);
            el.raf.hidden = true;
        } else if (dik) {
            masaY = Math.round(H * (H < 480 ? 0.235 : 0.25));
            const ph = Math.min((masaY - 4) * PANDA[1] / PANDA[3], W * 0.40 * PANDA[1] / PANDA[0]), pw = ph * PANDA[0] / PANDA[1];
            pandaKoy(sol + 2 + pw / 2, masaY, ph);
            const x = sol + pw + 6, g = W - sag - x - 10, sozH = el.soz.offsetHeight || 50, askiW = Math.min(g, 520);
            yer(el.soz, x, 8, g, 0); el.soz.style.height = '';
            el.aski.hidden = false;
            const ay = sozH + 14;
            askiKoy(x + (g - askiW) / 2, ay, askiW, Math.max(16, Math.min(askiW * 0.26, masaY - 6 - ay - 40 * askiW / 380)));
            const kisi = kur ? 6 : s.secenek.length, w = W - sol - sag - 16, oh = sarkac ? H * 0.26 : kur ? Math.min(H * 0.36, w * 0.66) : Math.min(H * 0.25, w / Math.max(3, kisi) + 4, 210);
            A = { x: sol + 8, y: H - oh - 10, w, h: oh };
            T = { x: sol + 8, y: masaY + 8, w, h: H - oh - 10 - masaY - 18 };
            el.raf.hidden = true;
        } else {
            masaY = Math.round(H * (sarkac ? 0.29 : 0.325));
            const ph = (masaY - 6) * PANDA[1] / PANDA[3], pw = ph * PANDA[0] / PANDA[1], pay = Math.max(14, W * 0.022), cx = W * 0.43;
            pandaKoy(cx, masaY, ph);
            const askiW = Math.min(cx - pw / 2 - pay - 14, masaY * 2.05);
            el.aski.hidden = false;
            askiKoy(pay + (cx - pw / 2 - pay - askiW) / 2, masaY * 0.12, askiW, Math.min(askiW * 0.27, masaY * 0.80 - 40 * askiW / 380));
            const sozW = el.soz.offsetWidth || 300, x = cx + pw / 2 + 6;
            el.soz.style.left = x + 'px'; el.soz.style.top = masaY * 0.36 + 'px'; el.soz.style.width = ''; el.soz.style.height = '';
            const rx = x + sozW + 18, rw = Math.min(W - pay - rx, W * 0.24, masaY * 1.7);
            el.raf.hidden = rw < 130;
            const kr = kare('raf'), oran = kr ? kr[8] / kr[7] : 0.3;
            yer(el.raf, W - pay - rw, masaY * 0.74 - rw * oran, rw, rw * oran);
            const w = Math.min(W - 2 * pay - sol - sag, 2200), oh = Math.min((H - masaY) * 0.385, 330);
            A = { x: (W - w) / 2, y: H - oh - 16, w, h: oh };
            T = { x: (W - w) / 2, y: masaY + 14, w, h: H - oh - 16 - masaY - 28 };
            if (sarkac) yandan(T.x, T.y, w, H - masaY - 32, Math.min(w * 0.11, 190), 22 * olc);
        }
        if (basik) { yer(el.masa, solX, 0, W - solX, H); yer(el.masa2, 0, masaY, solX + 30, H - masaY); el.masa2.hidden = false; }
        else { yer(el.masa, 0, masaY, W, H - masaY); el.masa2.hidden = true; }
        // Tepsi: kenarı dokuz parçalı resim; kadifenin içi kenar payı kadar küçük
        const kenar = basik ? 13 : dik ? Math.max(12, Math.min(20, W * 0.036)) : 20 * olc;
        const nokta = window.devicePixelRatio || 1, tam = (v) => Math.round(v * nokta) / nokta;      // ekran noktasına oturur: kenarı net kalır
        if (sarkac) {                                // tepsi en uzun salkım kadar: altında boş kadife kalmaz
            const D = duzen(s, T.w - 2 * kenar - 16, T.h - 2 * kenar - 14), gerek = 2 * kenar + 44 + D.b * (salkim(D.m) + 0.45);
            if (gerek < T.h) {                       // dik ekranda artan yer seçeneklere gider: uzun dizide (dağ, merdiven) boncukları iri dursun
                const artan = T.h - gerek, pay = dik ? Math.min(artan * 0.7, H * 0.15) : 0;
                T.y += (artan - pay) / 2; T.h = gerek; A.y -= pay; A.h += pay;
            }
        }
        Object.keys(T).forEach((k) => { T[k] = tam(T[k]); });
        yer(el.tepsi, T.x, T.y, T.w, T.h); tepsiCiz(T.w, T.h, kenar * 3.05);
        const ic = { x: kenar + 8, y: kenar + (sarkac ? 6 : 8), w: T.w - 2 * kenar - 16, h: T.h - 2 * kenar - 14 };
        yer(el.dizi, ic.x, ic.y, ic.w, ic.h);
        yer(el.alan, A.x, A.y, A.w, A.h);

        const n = s.secenek.length, enCok = Math.max(...s.secenek.map((x) => x.n)), ara = basik ? 10 : dik ? 6 : 22 * olc;
        let d, k;
        if (sarkac) { d = Math.min((A.w + ara) / n - ara, A.h * 0.78, 200 * olc); k = n; }
        else { const q = dizilim(n, A.w + ara, A.h + ara, 999); d = Math.min(q.b - ara, 240 * olc); k = q.k; }
        const ust = s.tip === 'boy' ? d * 0.66 : 999;
        L = duzen(s, ic.w, ic.h, ust, basik || dik ? 1 : 0.92);
        L.secB = s.tip === 'boy' ? L.b : sarkac ? Math.min(L.b * (dik ? 1.9 : 1.4), d * 0.66, (A.h - 24) / salkim(enCok)) : d * 0.60;
        // Yalnız balon büyüdüyse (yazı değişti, dinle düğmesi geldi) kolye yeniden çizilmez: süren hareket kesilmez
        const yeni = [T.x, T.y, T.w, T.h, A.x, A.y, A.w, A.h].map(Math.round).join() + '/' + O.i;
        if (yeni === sonYer) return;
        sonYer = yeni;
        diziCiz();
        el.alan.style.setProperty('--d', d + 'px'); el.alan.style.setProperty('--yuk', (sarkac ? Math.min(A.h, L.secB * salkim(enCok) + 60) : d) + 'px'); el.alan.style.setProperty('--ara', ara + 'px');
        el.alan.style.setProperty('--sat', k * (d + ara) + 'px');
        hepsi('.ds-goz').forEach((b) => { const x = s.secenek[+b.dataset.no], y = b.querySelector('.ds-yer'); if (y.firstChild) { y.textContent = ''; parca(x, L.secB, y); } });
        // Yanlarda boşluk kalan geniş masada makara ve devrik kavanoz durur
        const bos = (A.w - k * (d + ara)) / 2 + A.x;
        el.sus.forEach((c, i) => { const w = Math.min(bos * 0.72, 250 * olc), y = w * (c.height / c.width || 0.6); c.hidden = basik || dik || yanda || bos < 150; yer(c, i ? W - bos / 2 - w / 2 : bos / 2 - w / 2, H - 26 * olc - y, w, y); });
        elYenile();
    }

    // Tepsideki kolye: ip, küme ışıkları, boncuklar, boş yuvalar
    const SVG = 'http://www.w3.org/2000/svg';
    function diziCiz() {
        const s = O.soru, D = L, b = D.b, dz = el.dizi, W = dz.clientWidth, H = dz.clientHeight, giris = dz.dataset.giris === '1';
        dz.textContent = '';
        dz.style.setProperty('--b', b.toFixed(1) + 'px');
        const g = document.createElementNS(SVG, 'svg');
        g.setAttribute('class', 'ds-ip'); g.setAttribute('viewBox', `0 0 ${W} ${H}`); g.setAttribute('aria-hidden', 'true');
        dz.appendChild(g);
        const yol = (sinif, d, en) => { const p = document.createElementNS(SVG, 'path'); p.setAttribute('class', sinif); p.setAttribute('d', d); p.setAttribute('stroke-width', en); g.appendChild(p); return p; };
        if (s.kume) for (let i = 0, k = 0; i < D.nok.length; i += s.p, k++) {           // yardım: kuralın her tekrarı ayrı ışıkta
            const P = D.nok.slice(i, i + s.p);
            yol('ds-kume k' + k % 2, 'M' + P.concat(P.length === 1 ? [{ x: P[0].x + 0.1, y: P[0].y }] : []).map((p) => p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join('L'), b * 0.92);
        }
        const kalin = Math.max(2.5, b * 0.055);
        yol('ds-ip1', ipYolu(D), kalin + 2); yol('ds-ip2', ipYolu(D), kalin);
        [0, 1].forEach((i) => { const p = D.E[i ? D.E.length - 1 : 0], w = Math.max(20, Math.min(40, b * 0.42)), t = resim('toka', 'ds-toka' + (i ? ' sag' : ''), dz); yer(t, D.orta + p.x - w / 2, D.ustY + p.y - w * 0.4, w, w * 0.8); });
        el.bon = [];
        const secim = s.tip === 'kur' ? s.dizi.length : 0;
        D.nok.forEach((p, i) => {
            const x = s.dizi[i], bosluk = s.yuva.findIndex((q) => q.yer === i && !q.tamam), y = h('span', 'ds-slot', dz);
            y.style.left = p.x + 'px'; y.style.top = p.y + 'px'; y.style.setProperty('--i', i);
            el.bon[i] = y;
            if (s.tip === 'sarkac') y.classList.add('sark');
            if (bosluk >= 0) { y.classList.add('bos'); yuva(y, bosluk); return; }
            if (s.tip === 'kur' && i >= secim) { if (i < 3) { yuva(y, i, true); } else y.classList.add('nokta'); return; }
            parca(x, b, y, '', s.odak);
            if (s.sayili && s.tip === 'sarkac') h('b', 'ds-say', y, x.n);
        });
        dz.classList.toggle('giris', giris);
        dz.setAttribute('role', 'group');
        etiketle();
        aktifle();
    }
    const etiketle = () => el.dizi.setAttribute('aria-label', 'Kolye: ' + O.soru.dizi.map((x, i) => (O.soru.yuva.some((q) => q.yer === i && !q.tamam) ? 'boş yer' : adi(x))).join(', '));
    function yuva(y, k, kurma) {
        const b = h(kurma ? 'span' : 'button', 'ds-yuva', y);       // armağan turda sıra bellidir: yerler düğme değildir
        b.dataset.no = k;
        if (!kurma) { b.dataset.is = 'y'; b.setAttribute('aria-label', 'Boş yer'); b.tabIndex = O.soru.yuva.length > 1 ? 0 : -1; }
        h('span', 'ds-soru', b, '?');
    }
    function aktifle() {
        const s = O.soru, n = s.tip === 'kur' ? s.birim.length : s.aktif;
        hepsi('.ds-yuva').forEach((b) => b.classList.toggle('aktif', +b.dataset.no === n));
        const p = O.parlayan();
        hepsi('.ds-goz').forEach((b) => {
            const i = +b.dataset.no, son = O.sonukMu(i);
            b.classList.toggle('sonuk', son); b.classList.toggle('parla', i === p);
            if (son) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
        });
    }
    function adi(x) {
        const t = O.soru.tip;
        return (t === 'sarkac' ? x.n + ' tane ' : t === 'boy' ? ['', 'en küçük ', 'küçük ', 'büyük ', 'en büyük '][x.b] : '') + M.ad(x);
    }

    // ------------------------------------------------------------ Panda ve yazı
    function poz(ad, sure) {
        const n = ++pozNo;
        el.panda.dataset.poz = ad;
        if (sure) later(() => { if (n === pozNo) poz('bekle'); }, sure);
    }
    function soz(metin) { if (el.yazi.textContent !== metin) el.yazi.textContent = metin; }

    // ------------------------------------------------------------ turu kur
    function turKur() {
        const s = O.soru;
        kilit = false; tutulan = new Map(); basilan = null; kuralNo++; odakNo++;
        el.soz.classList.remove('oldu'); kap.classList.remove('bitti');
        kap.dataset.tip = s.tip;
        elGizle(); poz('bekle'); soz(s.soz);
        el.dizi.getAnimations && el.dizi.getAnimations().forEach((a) => a.cancel());
        el.alan.textContent = '';
        s.secenek.forEach((x, i) => {
            const b = h('button', 'ds-goz', el.alan);
            b.dataset.is = 's'; b.dataset.no = i; b.style.setProperty('--i', i); b.setAttribute('aria-label', adi(x));
            if (s.tip !== 'sarkac') resim('goz', 'ds-gozr', b);
            h('span', 'ds-yer', b).appendChild(document.createElement('i'));
        });
        el.dizi.dataset.giris = '1'; sonYer = '';
        yerlestir();
        if (kap.dataset.giris === 'tus') ilkOdak();
        later(() => { el.dizi.dataset.giris = ''; el.dizi.classList.remove('giris'); }, 700);
        bitinceSay(s.oku, 250);
        // İlk kolyede el gösterir; sonraki bölümlerin ilkinde dizi bir kez sırayla zıplar (yeni kural gözle ve kulakla tanıtılır)
        if (O.i === 0 && bolum > 1) later(() => kuralCal(), 1000);
        bosSay(O.i === 0 ? (bolum === 1 ? 1100 : 6500) : s.tip === 'kur' ? 2500 : 9000);
    }

    // Kuralı çal: boncuklar sırayla zıplar, her çeşidin kendi sesi vardır; boş yuvada ses susar
    function kuralCal() {
        const n = ++kuralNo, s = O.soru;
        if (!s || s.bitti) return;
        L.nok.forEach((_, i) => later(() => {
            if (n !== kuralNo || kilit) return;
            const y = el.bon[i];
            if (!y || y.classList.contains('nokta')) return;
            const bos = y.classList.contains('bos') || y.querySelector('.ds-yuva');
            ziplat(bos ? y.querySelector('.ds-yuva') : y.querySelector('.ds-parca'), bos ? 'vur' : 'hopla');
            if (!bos) ses(NOTA[s.nota[i] || 0]);
        }, i * VUR));
    }
    // 4. bölümün yardımı: "renge bak"ta herkes küre olur, "biçime bak"ta herkes inci
    function odakla(ne) {
        const n = ++odakNo, s = O.soru, uygula = (tur) => {
            if (n !== odakNo || O.soru !== s) return;
            s.odak = tur;
            el.bon.forEach((y) => { const p = y.querySelector('.ds-parca'), c = p && p.querySelector('.ds-b'); if (c) { bonCiz(c, tur === 'renk' ? 'kure' : p.x.s, tur === 'sekil' ? 'inci' : p.x.r, L.b); if (tur) ziplat(p, 'hopla'); } });
            if (!kilit) soz(tur === 'renk' ? 'Renge bak!' : tur === 'sekil' ? 'Biçime bak!' : s.soz);
            if (tur && !kilit) say(tur === 'renk' ? 'Yalnız renge bak.' : 'Yalnız biçime bak.');
        };
        const S = ne === 'ikisi' ? ['renk', 'sekil'] : [ne];
        S.forEach((t, i) => later(() => uygula(t), 350 + i * 2100));
        later(() => uygula(null), 350 + S.length * 2100);
    }

    // ------------------------------------------------------------ giriş: her parmak ayrı izlenir; basınca boncuk kalkar, bırakınca takılır ya da yerine döner
    const goz = (n) => kap.querySelector(`.ds-goz[data-no="${n}"]`);
    function bas(e) {
        kap.dataset.giris = 'isaret';
        if (e.button > 0) return;
        const b = e.target.closest && e.target.closest('[data-is]');
        elGizle(); bosSay();
        if (!b || !kap.contains(b)) return;                          // boş yere değen avuç, boncuğa ağır basan parmağı "duran" yapmaz
        tutulan.forEach((t) => { t.duran = true; });
        basilan = b;
        if (b.dataset.is === 'p') { pandaTik(); return; }
        if (kilit || !O.soru) return;
        if (b.dataset.is === 'y') { yuvaSec(+b.dataset.no); return; }
        const n = +b.dataset.no;
        // Aynı boncuğa ikinci parmak: sonuncusu geçerlidir (ilki tableti tutuyordur); taşınan boncuk elden alınmaz
        const [eski, t] = [...tutulan].find(([, q]) => q.n === n) || [];
        if (t && t.kaydi) return;
        tutulan.delete(eski);
        b.classList.add('tutuldu');
        tutulan.set(e.pointerId, { n, b, x: e.clientX, y: e.clientY, kaydi: false, an: e.timeStamp, olay });
    }
    function kay(e) {
        const t = tutulan.get(e.pointerId);
        if (!t) return;
        const dx = e.clientX - t.x, dy = e.clientY - t.y;
        if (!t.kaydi && Math.hypot(dx, dy) < 9) return;
        if (t.b.classList.contains('sonuk')) return;
        t.kaydi = true;
        t.b.classList.add('surukle');
        const p = t.b.querySelector('.ds-parca');
        if (p) p.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
        const y = yakinYuva(e, t);
        hepsi('.ds-yuva').forEach((q) => q.classList.toggle('ustunde', +q.dataset.no === y));
    }
    // Bırakılan yere en yakın boş yuva: 46 px yakını da olur; tek boşluk varsa tepsinin her yeri olur
    function yakinYuva(e, t) {
        const r0 = t.b.getBoundingClientRect(), P = [[e.clientX, e.clientY], [r0.left + r0.width / 2 + e.clientX - t.x, r0.top + r0.height / 2 + e.clientY - t.y]];
        const Y = hepsi(O.soru.tip === 'kur' ? '.ds-yuva.aktif' : '.ds-yuva');
        let en = -1, u = YAKALA;
        Y.forEach((b) => {
            const r = b.getBoundingClientRect();
            P.forEach(([x, y]) => { const f = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (f < u) { u = f; en = +b.dataset.no; } });
        });
        if (en < 0 && Y.length === 1) { const r = el.tepsi.getBoundingClientRect(); if (P.some(([x, y]) => x > r.left && x < r.right && y > r.top && y < r.bottom)) en = +Y[0].dataset.no; }
        return en;
    }
    function birak(e) {
        const t = tutulan.get(e.pointerId);
        if (!t) return;
        tutulan.delete(e.pointerId);
        hepsi('.ds-yuva').forEach((q) => q.classList.remove('ustunde'));
        t.b.classList.remove('surukle', 'tutuldu');
        const p = t.b.querySelector('.ds-parca'), git = Math.hypot(e.clientX - t.x, e.clientY - t.y), y = t.kaydi && git >= TITREME ? yakinYuva(e, t) : -1, a = p && merkez(p);
        if (p) p.style.transform = '';
        if (kilit || e.type !== 'pointerup' || !O.soru) return;
        if (y >= 0) { dene(t.n, O.soru.tip === 'kur' ? undefined : y, a); return; }
        if (t.kaydi && git >= TITREME) return;                       // boşluğa bırakıldı: boncuk yerine döner
        if (e.timeStamp - t.an > DURAN && (t.duran || olay !== t.olay)) return;      // duran parmak kalktı: öteki parmak oynuyor ya da oynadı
        dene(t.n, undefined);
    }
    // Klavye ve ekran okuyucu: tık, işaretçi olmadan gelir
    function tikla(e) {
        const b = e.target.closest('[data-is]');
        if (!b) return;
        if (e.detail !== 0 || basilan === b && e.pointerType) { basilan = null; return; }
        elGizle(); bosSay();
        if (b.dataset.is === 'p') pandaTik();
        else if (kilit || !O.soru) return;
        else if (b.dataset.is === 'y') yuvaSec(+b.dataset.no);
        else dene(+b.dataset.no, undefined);
    }
    function yuvaSec(k) {
        if (O.soru.tip === 'kur') return;
        if (O.sec(k)) { aktifle(); ses('pop'); if (O.soru.yuva.length === 1) hepsi('.ds-goz:not(.sonuk)').forEach((b) => ziplat(b, 'cagir')); }
    }
    function pandaTik() {
        ziplat(el.panda, 'gidik');
        if (kilit || !O.soru) { ses('pop'); return; }
        say(O.soru.oku); kuralCal();
    }

    const OKLAR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const odaklar = () => hepsi('.ds-goz, .ds-yuva[tabindex="0"]').filter((b) => b.getAttribute('aria-disabled') !== 'true');
    const ilkOdak = () => { const b = kap.querySelector('.ds-goz:not(.sonuk)'); if (b) b.focus({ preventScroll: true }); };
    function tus(e) {
        if (e.key === 'Tab' || OKLAR[e.key] || e.key === 'Enter' || e.key === ' ') { kap.dataset.giris = 'tus'; bosSay(); }
        const simdi = document.activeElement;
        if ((e.key === 'Enter' || e.key === ' ') && simdi === kap) { e.preventDefault(); ilkOdak(); return; }
        const y = OKLAR[e.key];
        if (!y) return;
        e.preventDefault();
        if (!kap.querySelector('[data-is]:focus')) { ilkOdak(); return; }
        const m = merkez(simdi);
        let en = null, u = Infinity;
        odaklar().forEach((b) => {
            if (b === simdi) return;
            const q = merkez(b), ile = (q.x - m.x) * y[0] + (q.y - m.y) * y[1], yan = Math.abs((q.x - m.x) * y[1]) + Math.abs((q.y - m.y) * y[0]);
            if (ile > 6 && ile + yan * 2.2 < u) { u = ile + yan * 2.2; en = b; }
        });
        if (en) en.focus({ preventScroll: true });
    }

    // ------------------------------------------------------------ hamle
    function dene(n, k, nereden) {
        const s = O.soru, x = s.secenek[n], b = goz(n);
        // Çift dokunan çocuk: az önce takılan boncuğa ikinci basış, öteki boşluğa gerekmiyorsa sayılmaz
        if (k === undefined && s.takilan === n && performance.now() - s.takildi < DURAN && O.bekleyen(n) < 0) return;
        const r = O.dene(n, k);
        if (r.sonuc === 'yok') return;
        if (r.sonuc === 'dogru' && s.tip !== 'kur') { s.takilan = n; s.takildi = performance.now(); }
        olay++;
        kuralNo++;
        if (r.sonuc === 'sonuk') { ziplat(b, 'salla'); aktifle(); return; }          // sönene yeniden basan çocuğa doğrusu parlar
        if (r.say === 'dogru') cb.onCorrect(); else if (r.say === 'yanlis') cb.onWrong(); else ses(r.sonuc === 'dogru' && s.tip !== 'kur' ? 'success' : 'pop');
        // Son kolye: yıldız kutlamadan ÖNCE yazılır; çocuk gösteri sürerken çıkarsa yitirmez (aynı yıldız ikinci kez jeton vermez)
        if (r.puanBitti) Progress.setLevelStars(id, bolum, GameEngine.calculateStars());
        if (r.sonuc === 'yanlis') { yanlis(b, r, s); return; }
        odakNo++; soz(s.soz);
        if (s.odak) { s.odak = null; diziCiz(); }                    // çocuk yardım sürerken bildi: renkler geri gelir
        const slot = el.bon[s.tip === 'kur' ? s.birim.length - 1 : s.yuva[r.yuva].yer], p = b.querySelector('.ds-parca');
        if (r.turBitti) { kilit = true; vazgec(bosta); kap.classList.add('bitti'); }
        ucur(x, nereden || merkez(p), slot, () => {
            if (O.soru !== s) return;
            if (slot.isConnected) { slot.textContent = ''; slot.classList.remove('bos'); parca(x, L.b, slot, 'gel'); etiketle(); }
            if (r.turBitti) kolyeBitti(s);
        });
        if (r.turBitti) { if (s.tip !== 'kur') b.querySelector('.ds-yer').textContent = ''; b.classList.remove('parla'); return; }
        slot.classList.add('doluyor');
        aktifle();
        if (kap.dataset.giris === 'tus') ilkOdak();
        if (s.tip === 'kur') soz(['', 'İkinci boncuğu seç!', 'Üçüncü boncuğu seç!'][s.birim.length]);
    }
    function yanlis(b, r, s) {
        ziplat(b, 'salla'); poz('dusun', 1500); aktifle();
        if (kap.dataset.giris === 'tus') ilkOdak();
        if (s.renkKural) { odakla(r.fark); return; }
        // Yardım: kuralın her tekrarı ayrı ışıkta görünür, sonra dizi sırayla zıplar; sarkaçta sayılar çıkar
        if (s.tip === 'sarkac') s.sayili = true; else if (s.p > 1) s.kume = true;
        diziCiz();
        later(() => { if (O.soru === s && !kilit) kuralCal(); }, 450);
    }

    function kolyeBitti(s) {
        const kurma = s.tip === 'kur';
        s.kume = false;
        if (kurma) { L = duzen(s, el.dizi.clientWidth, el.dizi.clientHeight, 999, 1); el.dizi.dataset.giris = '1'; }
        diziCiz();
        el.dizi.dataset.giris = '';
        poz('mutlu'); ziplat(el.panda, 'hop');
        el.soz.classList.add('oldu');
        const sonraki = O.i === O.liste.length - 1, metin = s.tip === 'sarkac' ? s.dizi.map((x) => x.n).join(', ') + '!' : s.tip === 'boy' ? (s.adim > 0 ? 'Gittikçe büyüyor!' : 'Gittikçe küçülüyor!') : kurma ? 'Senin kuralın!' : 'Kolye tamam!';
        soz(s.dizi.length > 6 && s.tip === 'sarkac' ? 'Kolye tamam!' : metin);
        // Kural sesli söylenir: "kırmızı, mavi, kırmızı, mavi"
        say(s.tip === 'dizi' && !s.renkKural ? s.dizi.slice(0, s.p === 2 ? 4 : s.p).map((x) => M.RENKLER[x.r].ad).join(', ') : metin);
        const n = s.dizi.length, adim = Math.min(DALGA, 720 / n);
        s.dizi.forEach((_, i) => later(() => { const y = el.bon[i]; if (y) { ziplat(y.querySelector('.ds-parca'), 'hopla'); ses(NOTA[s.nota[i] || 0]); } }, 380 + i * adim));
        later(() => kolyeGit(s, sonraki), 560 + n * adim);
    }
    // Biten kolye askıdaki sırasına, bölümün sonuncusu Panda'nın boynuna uçar
    function kolyeGit(s, son) {
        if (son) boyunCiz(s, 1); else biten[O.i] = s;                // boynun yeri uçuştan ÖNCE belli olsun
        const hedef = son ? el.boyun : el.kolye[O.i], a = merkez(el.dizi), hedefGizli = !son && el.aski.hidden, b = hedefGizli ? merkez(el.panda) : merkez(hedef), k = Math.max(0.08, b.w / a.w);
        if (el.dizi.animate && !AZ()) el.dizi.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(b.x - a.x) * 0.3}px, ${(b.y - a.y) * 0.3 - 20}px) scale(${1 - (1 - k) * 0.3})`, opacity: 1, offset: 0.35 }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(${k})`, opacity: 0.6 }], { duration: 460, easing: 'cubic-bezier(.45, .05, .4, 1)', fill: 'forwards' });
        else el.dizi.textContent = '';
        later(() => {
            if (son) { gosteri(s); return; }
            const c = el.kolye[O.i];
            if (!hedefGizli) { kucukKolye(c, s, c.offsetWidth, c.offsetHeight); ziplat(c, 'gel'); }
            el.dizi.textContent = '';
            later(() => { O.sonraki(); turKur(); }, 220);
        }, 440);
    }
    function boyunCiz(s, olcek) {                    // çekimde boyun: kafanın altından göğse inen yay
        const w = el.panda.offsetWidth, k = w / PANDA[0];
        yer(el.boyun, 25 * k, 48.5 * k, 42 * k, 21 * k);
        el.boyun.classList.add('dolu');
        kucukKolye(el.boyun, s, 42 * k, 21 * k, true, olcek);
    }

    // Gösterinin yeri; ekran gösteri sürerken dönerse yeniden (ilk değilse masa doğrudan yeni yerine konur)
    function gosteriYer(ilk) {
        const W = kap.clientWidth, H = kap.clientHeight, w = el.panda.offsetWidth, basik = H < 430 && W > H * 1.25;
        const k = Math.min(H * (basik ? 0.92 : 0.70), W * 0.92 * PANDA[1] / PANDA[0]) / (w * PANDA[1] / PANDA[0]), taban = H * (basik ? 0.94 : 0.86);
        const px = el.panda.offsetLeft + w / 2, py = el.panda.offsetTop + el.panda.offsetHeight;
        el.panda.style.transform = `translate(${W / 2 - px}px, ${taban - py}px) scale(${k})`;
        if (ilk && !basik) el.masa.style.transform = `translateY(${taban - py}px)`;
        else if (ilk) el.masa.style.transform = `translateX(${W - el.masa.offsetLeft}px)`;
        if (ilk && !basik) return k;
        if (!ilk) el.masa.hidden = true;
        el.masa2.hidden = false;
        yer(el.masa2, 0, taban, W, H - taban + 4);
        return k;
    }
    // Bölüm sonu: masa aşağı iner, Panda büyür ve kolyesiyle sevinir, boncuk yağar; yıldız çoktan yazıldı
    function gosteri(s) {
        gosteriMi = true;
        elGizle();
        el.alan.textContent = ''; el.dizi.textContent = '';
        const W = kap.clientWidth, H = kap.clientHeight;
        boyunCiz(s, Math.min(3, gosteriYer(true)));
        kap.classList.add('senlik');
        soz(s.tip === 'kur' ? 'Senin kuralın, senin kolyen!' : bolum === levels.length ? 'Bütün kolyeler hazır!' : 'Kolyen çok güzel!');
        bitinceSay(el.yazi.textContent, 0);
        el.soz.classList.add('oldu');
        poz('mutlu');
        const R = Object.keys(M.RENKLER), S = Object.keys(M.SEKILLER);
        for (let i = 0; i < 16; i++) {
            const q = h('span', 'ds-yagan', el.ust);
            q.style.left = [3, 95, 12, 86, 22, 77, 7, 91, 17, 82, 30, 70, 1, 98, 26, 74][i] + '%'; q.style.setProperty('--i', i); q.style.setProperty('--d', (i * 137) % 90 - 45 + 'deg');
            bon({ s: S[i % 6], r: R[(i * 5 + (i / 6 | 0)) % 6] }, Math.max(26, Math.min(W, H) * (0.07 + (i % 3) * 0.015)), q);
        }
        later(() => { ziplat(el.panda.firstChild, 'hop2'); ses('star'); }, 620);
        later(() => cb.onComplete(), GOSTERI);
    }

    // ------------------------------------------------------------ uçuş, el
    function merkez(e) {
        const r = e.getBoundingClientRect(), k = kap.getBoundingClientRect();
        return { x: r.left - k.left + r.width / 2, y: r.top - k.top + r.height / 2, w: r.width, h: r.height };
    }
    function ucur(x, a, slot, bitince) {
        const s = O.soru, p = parca(x, L.b, el.ust, 'ds-ucan'), m = merkez(slot);
        const b = s.tip === 'sarkac' ? { x: m.x, y: m.y + L.b * (salkim(x.n) / 2 + 0.12) } : m, o = L.secB / L.b;
        p.style.left = a.x + 'px'; p.style.top = a.y + 'px';
        const son = () => { p.remove(); bitince(); };
        if (AZ() || !p.animate) { later(son, 60); return; }
        const dx = b.x - a.x, dy = b.y - a.y, k = Math.min(70, 18 + Math.hypot(dx, dy) * 0.12);
        p.animate([0, 0.25, 0.5, 0.75, 1].map((t) => ({ transform: `translate(-50%, -50%) translate(${dx * t}px, ${dy * t - k * 4 * t * (1 - t)}px) scale(${o + (1 - o) * t})` })), { duration: 330, easing: 'cubic-bezier(.3, .1, .3, 1)', fill: 'forwards' });
        later(son, 325);
    }

    // Gösteren el: ilk kolyede hemen, sonra çocuk uzun süre bekleyince. Seçenekten yuvaya sürükler gibi gider
    function elGizle() { elYolu = null; if (elAnim) { elAnim.cancel(); elAnim = null; } if (el && el.el) el.el.hidden = true; }
    function elYenile() { if (elYolu) { const y = elYolu; elGizle(); elGoster(y.n, y.k); } }
    function elGoster(n, k) {
        const a = goz(n), b = kap.querySelector((k === undefined ? '.ds-yuva.aktif' : `.ds-yuva[data-no="${k}"]`) + ' .ds-soru');
        if (!a || !b) return;
        elGizle();
        elYolu = { n, k };
        const p = merkez(a), q = merkez(b), e = el.el;
        e.hidden = false;
        e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
        if (AZ() || !e.animate) return;
        const x = q.x - p.x, y = q.y - p.y, T = (i, j, o) => `translate(${i}px, ${j}px) scale(${o})`;
        elAnim = e.animate([{ transform: T(0, 34, 1), opacity: 0, offset: 0 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.12 }, { transform: T(0, 0, 0.82), opacity: 1, offset: 0.22 }, { transform: T(x, y, 0.82), opacity: 1, offset: 0.60 }, { transform: T(x, y, 1), opacity: 1, offset: 0.70 }, { transform: T(x, y, 1), opacity: 0, offset: 0.82 }, { transform: T(x, y, 1), opacity: 0, offset: 1 }], { duration: 2700, iterations: Infinity, easing: 'ease-in-out' });
    }
    function bosSay(ms) {
        vazgec(bosta);
        bosta = later(ipucu, ms || (O && O.i === 0 ? 5000 : 9000));
    }
    function ipucu() {
        const s = O.soru;
        if (!s || kilit || s.bitti || document.hidden) { bosSay(); return; }
        if (s.tip === 'kur') { const n = s.secenek.findIndex((_, i) => !O.kurOlmaz(i) && !s.birim.includes(i)); elGoster(n); return; }
        // Önce dizi sırayla zıplar ve yönerge yinelenir, çocuk yine beklerse el gösterir
        const tur = bolum * 10 + O.i;
        if ((O.i > 0 || bolum > 1) && ipucuTur !== tur) { ipucuTur = tur; ziplat(el.panda, 'gidik'); say(s.oku); kuralCal(); bosSay(6000); return; }
        elGoster(O.parlayan(true));
    }

    // ------------------------------------------------------------ giriş ve çıkış
    function init(alan, seviye, geri) {
        temizle();
        // Çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa baştan
        if (seviye === 1 && !geri.otomatik) {
            const n = levels.findIndex((_, i) => !Progress.getLevelStars(id, i + 1)) + 1;
            if (n > 1) { geri.onLevelPick(n); seviye = n; }
        }
        cb = geri; bolum = seviye; sayfaHata = {}; boyalar = {}; biten = []; ipucuTur = -1; gosteriMi = false; olay = 0;
        O = M.baslat(seviye);
        GameEngine.setTotal(O.liste.length);
        G = window.OYUN_GORSEL && window.OYUN_GORSEL[id] ? OyunGorsel.ac(id, { once: [] }) : null;
        sahneKur(alan);
        turKur();
        kap.focus({ preventScroll: true });
    }
    function temizle() {
        zaman.forEach(clearTimeout); zaman = [];
        dinleyen.forEach((f) => f()); dinleyen = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (elAnim) { elAnim.cancel(); elAnim = null; }
        elYolu = null; tutulan = new Map();
        if (window.OyunOku) OyunOku.sus();
    }
    function destroy() {
        temizle();
        if (kap) kap.remove();
        kap = null; O = null;
    }

    return { id, levels, init, destroy };
})();
