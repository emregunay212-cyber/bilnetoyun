/* global HarfMotor, OyunGorsel, OyunOku */
/* ============================================
   OYUN: Harf Tanıma — Kum Harfler (sahne)
   --------------------------------------------
   Top sabah kumsalında harf arıyor. Harf ıslak kuma yazılır; çocuk o sesle başlayan resmi bulur, harfi parmağıyla çizer,
   büyüğü küçüğüyle eşler. Dalga gelir siler, her turda kumdan kaleye bir parça eklenir.
   Kurallar ve harflerin yazılış yolları DOM'suz js/games/harf-tanima-motor.js'te; resimler js/gorsel/harf-tanima.js (Blender).
   Bütün harfler resimden değil bu yollardan oyulur: gördüğü harf ile çizdiği harf aynı biçimdir.
   Okuma bilmeyen 4-7 yaş: ne yapılacağını gösteren el ve resimler anlatır; yazı ve ses yalnız ektir.
   ============================================ */

const HarfTanima = (() => {
    const id = 'harf-tanima';
    const levels = HarfMotor.BOLUMLER.map((b) => ({ ad: b.ad }));
    const { SOZCUK, AD, KALIN, harfYolu, kucuk, buyuk } = HarfMotor;
    const AZ = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const RESIMSIZ_BEKLE = 8000;      // inmeyen resim sayfası en çok 8 saniyede bir yeniden istenir
    const GECIS = 1700, GOSTERI = 2300, DALGA = 560, ACILIS = 520;   // ACILIS: dalga çekilirken sahnenin yeniden basılır olduğu an
    const PAY = 32, TITREME = 24;     // çizerken yoldan sapma payı; bundan az kayan parmak sürükleme değil dokunuştur (px)
    const BASIS = 10;                 // tek dokunuşta (ya da tuşta) çizginin ilerlediği örnek sayısı: harf boyunun beşte biri
    const USTELE = 700;               // yanlıştan sonra bu süre içindeki ikinci dokunuş çift dokunuştur, yardım istemek değil (ms)
    const DURAN = 400;                // bu kadar kımıldamadan duran parmak tableti tutuyordur; yeni basmış parmak dokunuyordur (ms)
    const HAVLU = 1.24;               // havlunun boyu / eni
    const KABUK = { ust: '#FF8A72', alt: '#4FC3C8' };

    // Üst üste binen parçalar aynı çerçeveye çizilir: [en, boy, dayanak x, y] (tools/blender/oyunlar/harf-tanima.py çekim ölçüleri)
    const CERCEVE = [[/^top_/, [60, 60, 32, 57]], [/^kale_/, [240, 250, 120, 228]]];

    let G = null, sayfaHata = {};
    let kap, el, O, cb, bolum, zaman = [], bosta = 0, pozNo = 0, dinleyen = [], gozcu = null;
    let dalgada = false, kilit, suruk, basili, cizen, okunan = '', basilan = null, elAnim = null, elYolu = null, ipucuNo = -1, yanlisSay = 0, yanlisAni = -1e4, uzakSay = 0, taneAni = 0;
    let kum = { harf: null, oran: 1, olcek: 1, x: 0, y: 0 }, kaleYeri = [0, 0, 1], kumIs = 0, yazNo = 0, gosterNo = 0;

    const later = (f, ms) => { const t = setTimeout(() => { zaman = zaman.filter((x) => x !== t); f(); }, ms); zaman.push(t); return t; };
    const vazgec = (t) => { clearTimeout(t); zaman = zaman.filter((x) => x !== t); };
    const dinle = (hedef, tur, f, ayar) => { hedef.addEventListener(tur, f, ayar); dinleyen.push(() => hedef.removeEventListener(tur, f, ayar)); };
    const h = (etiket, sinif, ust, yazi) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; if (ust) ust.appendChild(e); if (etiket === 'button') e.type = 'button'; return e; };
    const hepsi = (s) => [...kap.querySelectorAll(s)];
    const ses = (ad) => { if (typeof AudioManager !== 'undefined') AudioManager.play(ad); };
    const say = (metin) => { if (window.OyunOku) OyunOku.soyle(metin); };
    const ziplat = (e, sinif) => { if (!e) return; e.classList.remove(sinif); void e.offsetWidth; e.classList.add(sinif); };
    const oran2 = () => Math.min(2, window.devicePixelRatio || 1);

    // ------------------------------------------------------------ resimler
    function sayfa(ad) {
        if (Date.now() < (sayfaHata[ad] || 0)) return Promise.reject(new Error('bekle'));
        return G.yukle(ad).catch((e) => { sayfaHata[ad] = Date.now() + RESIMSIZ_BEKLE; throw e; });
    }
    // Nötr gri kabuğu açıklığına göre istenen renge çevirir
    function boya(c, x, hex) {
        const R = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), v = x.getImageData(0, 0, c.width, c.height), d = v.data, ORTA = 0.74;
        for (let i = 0; i < d.length; i += 4) {
            if (!d[i + 3]) continue;
            const a = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
            for (let k = 0; k < 3; k++) d[i + k] = a <= ORTA ? R[k] * Math.pow(a / ORTA, 0.9) : R[k] + (255 - R[k]) * Math.min(1, (a - ORTA) / (1 - ORTA)) * 0.86;
        }
        x.putImageData(v, 0, 0);
    }
    function resim(ad, sinif, ust, renk) {
        const c = h('canvas', 'ht-r duz ' + (sinif || ''), ust), p = G && window.OYUN_GORSEL[id].kare[ad];
        c.setAttribute('aria-hidden', 'true');
        if (renk) c.style.setProperty('--r', renk);
        if (!p) return c;
        const q = (CERCEVE.find((x) => x[0].test(ad)) || [])[1], k = p[3] / p[7];
        if (!q) { c.style.setProperty('--dx', (p[5] / p[7] * 100).toFixed(1) + '%'); c.style.setProperty('--dy', (p[6] / p[8] * 100).toFixed(1) + '%'); }   // ucu dayanak noktasında duran kürek ve el
        c.width = q ? Math.round(q[0] * k) : p[3]; c.height = q ? Math.round(q[1] * k) : p[4];
        sayfa(p[0]).then((r) => {
            const x = c.getContext('2d', { willReadFrequently: !!renk });
            x.drawImage(r, p[1], p[2], p[3], p[4], q ? (q[2] + p[5]) * k : 0, q ? (q[3] + p[6]) * k : 0, p[3], p[4]);
            if (renk) boya(c, x, renk);
            c.classList.remove('duz');
        }, () => {});
        return c;
    }
    const yol = (ad) => OyunGorsel.yol(id, ad);
    // Sözcük resmi tek dosyadır; inmezse yerine sözcüğün yazısı çıkar
    function sozResmi(s, ust) {
        const i = h('img', 'ht-soz-resim', ust);
        i.alt = ''; i.draggable = false; i.decoding = 'async';
        i.onerror = () => { const y = h('span', 'ht-yedek', null, SOZCUK[s][0]); i.replaceWith(y); };
        i.src = yol('k_' + s);
        return i;
    }

    // ------------------------------------------------------------ sahnenin sabit parçaları
    function sahneKur(alan) {
        kap = h('div', 'ht-kap', alan);
        kap.tabIndex = -1;
        kap.setAttribute('role', 'group');
        kap.setAttribute('aria-label', 'Kum Harfler');
        el = {};
        el.zemin = h('div', 'ht-zemin duz', kap);
        el.fon = h('img', '', el.zemin); el.fon.alt = ''; el.fon.draggable = false;
        el.fon.onload = () => el.zemin.classList.remove('duz');
        const yali = h('img', 'ht-yali', el.zemin);      // kıyıda gidip gelen köpük: kumsal yaşar
        yali.alt = ''; yali.draggable = false; yali.onerror = () => yali.remove(); yali.src = yol('dalga');
        el.kale = h('div', 'ht-kale', kap);
        el.parcalar = [1, 2, 3, 4, 5, 6].map((i) => resim('kale_' + i, 'ht-kparca kp' + i, el.kale));
        el.kova = resim('kova', 'ht-kova', kap);
        el.islak = h('div', 'ht-islak', kap);
        el.kum = h('canvas', 'ht-kum', kap);
        el.kum.setAttribute('aria-hidden', 'true');
        el.uc = h('span', 'ht-uc', kap);
        el.uc.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M15 24h17M25 16l8 8-8 8"/></svg>';
        el.uc.hidden = true;
        el.top = h('button', 'ht-top', kap);
        el.top.dataset.is = 't';
        el.top.setAttribute('aria-label', 'Top: yönergeyi yinele');
        const ic = h('span', 'ht-tic', el.top);
        ['bekle', 'goster', 'dusun', 'sevin'].forEach((p) => resim('top_' + p, 'ht-poz p-' + p, ic));
        el.soz = h('div', 'ht-soz', kap);
        el.yazi = h('span', 'ht-yazi', el.soz);
        el.yazi.setAttribute('role', 'status');
        if (window.OyunOku) el.soz.appendChild(OyunOku.dugme(() => okunan, 'ht-dinle'));
        el.alan = h('div', 'ht-alan', kap);
        el.dalga = h('div', 'ht-dalga', kap);
        el.dalga.setAttribute('aria-hidden', 'true');
        h('div', 'ht-su', el.dalga);
        [0, 24, 50, 76].forEach((b) => { const d = h('img', '', el.dalga); d.alt = ''; d.draggable = false; d.style.bottom = b + '%'; d.onerror = () => d.remove(); d.src = yol('dalga'); });
        el.ust = h('div', 'ht-ust', kap);
        el.kurek = resim('kurek', 'ht-kurek', kap); el.kurek.hidden = true;      // dalganın altında: su onu da örter
        el.el = resim('el', 'ht-el', el.ust); el.el.hidden = true;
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
        if (window.ResizeObserver) { gozcu = new ResizeObserver(yerlestir); gozcu.observe(kap); }
    }

    // ------------------------------------------------------------ yerleşim: bütün yerler buradan
    function dizilim(n, w, y, oran, ust) {               // n öğeyi w × y alana en büyük boyla dizer; oran: hücrenin boyu / eni
        let en = { b: 0, k: n };
        for (let s = 1; s <= n; s++) {
            const k = Math.ceil(n / s), b = Math.min(w / k, y / s / oran, ust);
            if (b > en.b + 0.5) en = { b, k };
        }
        return { b: Math.floor(en.b), k: en.k };
    }
    const yer = (e, x, y, w, yuk) => { e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.width = w + 'px'; e.style.height = yuk + 'px'; };

    function yerlestir() {
        if (!kap || !O) return;
        const W = kap.clientWidth, H = kap.clientHeight, s = O.soru;
        if (!W || !H) return;
        const st = getComputedStyle(kap), sol = parseFloat(st.getPropertyValue('--sol')) || 0, sag = parseFloat(st.getPropertyValue('--sag')) || 0;
        const basik = H < 430 && W > H * 1.25, dik = !basik && W / H < 1.1, dar = W < 380;
        const olc = basik || dik ? 1 : Math.max(1, Math.min(1.7, H / 760, W / 1340));
        kap.dataset.bicim = basik ? 'basik' : dik ? 'dik' : 'yan';
        kap.classList.toggle('dar', dar);
        kap.classList.toggle('kisa', dik && H < 470);
        kap.style.setProperty('--o', olc.toFixed(2));
        const senlik = kap.classList.contains('senlik'), x0 = sol, w0 = W - sol - sag, tip = s.tip, cizer = tip === 'ciz' && !senlik, esler = tip === 'es';
        let kiyi, T, Kl, Z, A, S, Kv = null;                        // kıyı çizgisi, Top, kale, kum levhası, seçenek alanı, yönerge
        if (basik) {
            kiyi = H * 0.20;
            const t = Math.min(w0 * 0.15, H * 0.46);
            T = [x0 + 2, H - t - 2, t]; Kl = [x0 + 2, H - t - 6 - Math.min(t * 0.98, H * 0.42), Math.min(t, H * 0.42)];
            S = senlik ? { x: x0, y: 6, w: w0, h: 42 } : cizer || esler ? { x: x0 + t, y: 6, w: w0 * 0.70, h: 42 } : { x: x0 + 4, y: 6, w: t + w0 * 0.27, h: 42 };
            Z = { x: x0 + t + 6, y: 52, w: w0 * (cizer ? 0.52 : 0.27), h: H - 60 };
            const ax = cizer || !esler ? Z.x + Z.w + 10 : x0 + t + 6;
            A = { x: ax, y: esler ? 52 : 6, w: x0 + w0 - ax - 8, h: H - (esler ? 58 : 12) };
            if (cizer) {                                 // çizerken harf ekranın bütün boyunu kullanır, yönerge resmin üstüne geçer
                kiyi = H * 0.09;
                Z = { x: x0 + t + 6, y: 5, w: w0 * 0.48, h: H - 10 };
                const sx = Z.x + Z.w + 6;
                S = { x: sx, y: 6, w: x0 + w0 - sx - 4, h: 42 };
                A = { x: sx, y: 54, w: S.w - 4, h: H - 60 };
            }
        } else if (dik) {
            const kisa = H < 470;
            kiyi = H * 0.145;
            S = { x: x0, y: kisa ? 5 : 8, w: w0, h: kisa ? 42 : 50 };
            const u = S.y + S.h;
            if (cizer || esler) {                        // üst sıra Top | resim | kale, altı boydan boya kum
                const t = Math.min(w0 * 0.31, H * (kisa ? 0.19 : 0.215));
                T = [x0 + 4, u + 2, t]; Kl = [x0 + w0 - t - 4, u + 2, t];
                Z = { x: x0 + 8, y: u + t + 6, w: w0 - 16, h: H - u - t - 14 };
                A = esler ? Z : { x: x0 + (w0 - t * 1.05) / 2, y: u + 2, w: t * 1.05, h: t };
            } else {
                const by = H * (kisa ? 0.47 : 0.485), zb = by - u - 4, t = Math.min(w0 * 0.29, zb * 0.66), kw = Math.min(w0 * 0.29, zb * 0.62);
                T = [x0 + 2, by - t - 2, t]; Kl = [x0 + w0 - kw - 4, u + Math.max(0, zb - kw) * 0.35, kw];
                Z = { x: x0 + t + 2, y: u + 4, w: w0 - t - kw - 6, h: zb - 4 };
                A = { x: x0 + 8, y: by + 6, w: w0 - 16, h: H - by - 14 };
            }
            if (!kisa && !cizer && !esler) { const k = Math.min(w0 * 0.17, H * 0.10); Kv = [x0 + w0 - k * 1.25, H * 0.485 - k * 1.1, k]; }
        } else {
            kiyi = H * 0.225;
            S = { x: x0, y: 14 * olc, w: w0, h: 60 * olc };
            const t = Math.min(w0 * 0.17, H * 0.36), kw = Math.min(w0 * 0.20, H * 0.33);
            T = [x0 + w0 * 0.008, H * 0.985 - t, t];
            Kl = [x0 + w0 * 0.985 - kw, Math.max(kiyi - kw * 0.55, 6), kw];
            Kv = [x0 + w0 * 0.025, kiyi + H * 0.085, Math.min(H * 0.15, w0 * 0.085)];
            const zx = x0 + Math.max(t * 0.92, w0 * 0.13), ky = Kl[1] + kw + 6;
            if (cizer) { Z = { x: zx, y: kiyi + 8, w: w0 * 0.66 - zx + x0, h: H * 0.975 - kiyi - 8 }; A = { x: x0 + w0 * 0.69, y: ky, w: w0 * 0.29, h: H * 0.975 - ky }; }
            else if (esler) { const ex = T[0] + t + 4; Z = A = { x: ex, y: kiyi + 14, w: x0 + w0 * 0.985 - kw * 0.9 - ex, h: H * 0.975 - kiyi - 14 }; }
            else { Z = { x: zx, y: kiyi + H * 0.05, w: w0 * 0.43 - zx + x0, h: H * 0.93 - kiyi - H * 0.05 }; A = { x: x0 + w0 * 0.45, y: ky, w: w0 * 0.535, h: H * 0.975 - ky }; }
        }
        // zemin: kıyı çizgisi istenen yükseklikte, resim ekranı kaplar
        const F = dik ? { ad: 'kumsal_dik', w: 780, h: 1400, k: 0.150 } : { ad: 'kumsal_yatay', w: 1536, h: 864, k: 0.250 };
        const k = Math.max(W / F.w, (H - kiyi) / (F.h * (1 - F.k)), kiyi / (F.h * F.k));
        yer(el.zemin, (W - F.w * k) / 2, kiyi - F.h * F.k * k, F.w * k, F.h * k);
        el.zemin.style.setProperty('--kiyi', F.k * 100 + '%');
        if (el.fon.dataset.ad !== F.ad) { el.fon.dataset.ad = F.ad; el.fon.src = yol(F.ad); }
        yer(el.top, T[0], T[1], T[2], T[2]);
        yer(el.kale, Kl[0], Kl[1], Kl[2], Kl[2]);
        el.kova.hidden = !Kv;
        if (Kv) yer(el.kova, Kv[0], Kv[1], Kv[2], Kv[2]);
        yer(el.soz, S.x, S.y, S.w, S.h);
        // Yazı boyu: satır (em) + kutu payı + ses düğmesi alana sığar. Bölüm sonunda düğme yok, söz 1,22 büyür
        const sigan = senlik ? (S.w - 16) / 1.22 / 14.3 : (S.w - (basik || dik ? basik ? 56 : 74 : 76 * olc)) / ({ bul: 11.6, ciz: 7.4, es: 5, harf: 7 }[tip] + 1.7);
        kap.style.setProperty('--yz', Math.max(14, Math.min(basik ? 21 : dik ? 25 : 32 * olc, sigan)).toFixed(1) + 'px');
        yer(el.alan, A.x, A.y, A.w, A.h);
        kaleYeri = Kl;
        if (senlik) { senlikYeri(); return; }
        const kumVar = tip === 'bul' || cizer;
        el.islak.hidden = el.kum.hidden = !kumVar;
        if (kumVar) kumYeri(Z);
        alanDiz(A, Z, basik, dik, Math.max(1, H / 760));
        hepsi('canvas.ht-ht').forEach(harfBoya);
        ucYerlestir();
        elYenile();
    }

    function alanDiz(A, Z, basik, dik, buyuk) {
        const s = O.soru, a = el.alan, ara = dik || basik ? 6 : 14;
        const dizi = (e, n, y, yuk, oran, ust) => {
            if (!e) return;
            const d = dizilim(n, A.w, yuk, oran, ust);
            yer(e, (A.w - d.b * d.k) / 2 - 1, y, d.b * d.k + 2, yuk);
            e.style.setProperty('--n', d.b + 'px');
        };
        if (s.tip === 'bul') dizi(a.querySelector('.ht-secenek'), s.secenek.length, 0, A.h, HAVLU, 290 * buyuk);
        if (s.tip === 'harf') {
            dizi(a.querySelector('.ht-secenek'), s.secenek.length, 0, A.h, 1, 250 * buyuk);
            const b = Math.min(Z.w, Z.h / HAVLU), e = el.sorulan;
            yer(e, Z.x + (Z.w - b) / 2, Z.y + (Z.h - b * HAVLU) / 2, b, b * HAVLU);
            e.style.setProperty('--n', b + 'px');
        }
        if (s.tip === 'ciz') dizi(a.querySelector('.ht-secenek'), 1, 0, A.h, HAVLU, 290 * buyuk);
        if (s.tip === 'es') {
            // geniş ekranda büyükler üstte küçükler altta; dik ekranda büyükler solda küçükler sağda: kabuklar iri kalır
            const [en, sira] = dik ? [2, 3] : [3, 2], b = Math.min((A.w - ara * (en - 1)) / en, (A.h - ara * (sira - 1)) / sira / 0.74, 330 * buyuk), y = b * 0.74;
            const bosX = Math.min(ara * 5, A.w - b * en), bosY = Math.min(ara * (dik ? 3 : 4), A.h - y * sira);
            a.querySelectorAll('.ht-kabuklar').forEach((e, i) => {
                if (dik) yer(e, (A.w - b * 2 - bosX) / 2 + i * (b + bosX), (A.h - y * 3 - bosY) / 2, b, y * 3 + bosY);
                else yer(e, (A.w - b * 3) / 2 - 1, (A.h - y * 2 - bosY) / 2 + i * (y + bosY), b * 3 + 2, y);
                e.style.setProperty('--n', b + 'px');
            });
        }
    }

    // ------------------------------------------------------------ kuma harf oyma: her harf motorun yazılış yolundan çizilir
    function rnd(t) { return () => { t = (t * 16807 + 11) % 2147483647; return t / 2147483647; }; }
    const izle = (c, n, son) => { c.beginPath(); c.moveTo(n[0].x, n[0].y); if (n.length === 1 || son === 0) c.lineTo(n[0].x + 0.01, n[0].y); for (let i = 1; i <= Math.min(son, n.length - 1); i++) c.lineTo(n[i].x, n[i].y); };
    // L: [[noktalar, son]] çizgileri kuma oyulmuş gibi: kabaran kenar, gölgeli duvar, açık taban, kum taneleri
    function oy(c, L) {
        c.lineCap = c.lineJoin = 'round';
        const w = KALIN;
        const hepsiCiz = (en, renk, dx, dy) => { c.save(); c.translate(dx || 0, dy || 0); c.lineWidth = en; c.strokeStyle = renk; L.forEach(([n, son]) => { izle(c, n, son); c.stroke(); }); c.restore(); };
        c.save();
        c.shadowColor = 'rgba(92, 56, 18, .45)'; c.shadowBlur = 5 * c.getTransform().a; c.shadowOffsetY = 2 * c.getTransform().a;
        hepsiCiz(w * 1.42, '#F7E2B4');
        c.restore();
        // kabaran kenarda kum topakları
        L.forEach(([n, son], t) => {
            const r = rnd(7 + t * 131);
            for (let i = 0; i <= Math.min(son, n.length - 1); i += 2) for (const y of [-1, 1]) {
                const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i + 1)], u = Math.hypot(b.x - a.x, b.y - a.y) || 1, d = w * (0.60 + 0.13 * r()) * y;
                c.fillStyle = r() < 0.5 ? '#FDF0CF' : '#E8C88E';
                c.beginPath(); c.arc(n[i].x - (b.y - a.y) / u * d + (r() - 0.5) * 2, n[i].y + (b.x - a.x) / u * d + (r() - 0.5) * 2, 0.9 + 1.5 * r(), 0, 7); c.fill();
            }
        });
        hepsiCiz(w, '#74431C');
        hepsiCiz(w * 0.80, '#8E5627', 0.9, 1.2);
        hepsiCiz(w * 0.52, '#A2672F', 1.5, 2.2);
        L.forEach(([n, son], t) => {
            const r = rnd(29 + t * 77);
            for (let i = 0; i <= Math.min(son, n.length - 1); i++) {
                c.fillStyle = r() < 0.5 ? 'rgba(70, 38, 14, .45)' : 'rgba(222, 172, 110, .65)';
                c.beginPath(); c.arc(n[i].x + (r() - 0.5) * w * 0.7, n[i].y + (r() - 0.5) * w * 0.7, 0.5 + 0.5 * r(), 0, 7); c.fill();
            }
        });
    }
    // Küçük yerler (kabuk, harf düğmesi): harfi verilen kutuya sığdırıp oyar
    function harfCiz(tuval, harf, w, y, duz) {
        const o = oran2(), { cizgiler, kutu } = harfYolu(harf), pay = 7, k = Math.min(w / (Math.max(kutu.w, 52) + pay * 2), y / ((duz ? 142 : 146) + pay * 2));
        const ust = duz === 'cift' ? Math.min(-8, harfYolu(buyuk(harf)).kutu.y) : kutu.y, alt = duz === 'cift' ? 143 : kutu.y + kutu.h;
        tuval.width = Math.round(w * o); tuval.height = Math.round(y * o);
        tuval.style.width = w + 'px'; tuval.style.height = y + 'px';
        const c = tuval.getContext('2d');
        // Tek harf kutusunun ortasında; yan yana duran büyük ve küçük harf aynı taban çizgisinde
        c.setTransform(o * k, 0, 0, o * k, o * (w / 2 - (kutu.x + kutu.w / 2) * k), o * (y / 2 - (ust + alt) / 2 * k));
        const L = cizgiler.map((z) => [z.n, 1e9]);
        if (!duz) { oy(c, L); return; }
        c.lineCap = c.lineJoin = 'round';
        [[KALIN + 9, 'rgba(255, 252, 244, .95)'], [KALIN, '#5B2A1C']].forEach(([en, r]) => { c.lineWidth = en; c.strokeStyle = r; L.forEach(([n, s]) => { izle(c, n, s); c.stroke(); }); });
    }

    // Kum levhası: 1. bölümde sorulan harf, 3. bölümde çizilecek harf
    function kumYeri(Z) {
        const harf = O.soru.tip === 'ciz' ? O.soru.cizilen : O.soru.harf, { kutu } = harfYolu(harf);
        const y0 = harf === kucuk(harf) ? -8 : Math.min(-8, kutu.y), y1 = Math.max(110, kutu.y + kutu.h);   // küçük harf kendi boyunda durur
        const k = Math.min((Z.h - 26) / (y1 - y0 + 12), (Z.w - 26) / (Math.max(kutu.w, 70) + 12), 6.2);
        const w = Math.min(Z.w, (Math.max(kutu.w, 70) + 40) * k), y = Math.min(Z.h, (y1 - y0 + 34) * k), x = Z.x + (Z.w - w) / 2, ky = Z.y + (Z.h - y) / 2;
        yer(el.islak, x, ky, w, y);
        const o = oran2();
        el.kum.width = Math.round(Z.w * o); el.kum.height = Math.round(Z.h * o);
        yer(el.kum, Z.x, Z.y, Z.w, Z.h);
        kum = { harf, olcek: k, x: Z.w / 2 - (kutu.x + kutu.w / 2) * k, y: Z.h / 2 - (y0 + y1) / 2 * k, X: Z.x, Y: Z.y, oran: kum.oran, sil: kum.sil };
        el.kum.dataset.harf = harf;
        el.kum.dataset.yer = [Z.x + kum.x, Z.y + kum.y, k].map((v) => v.toFixed(2)).join(' ');      // ölçüm betikleri: harf biriminden ekrana
        kumCiz();
    }
    const birim = (p) => ({ x: (p.x - kum.X - kum.x) / kum.olcek, y: (p.y - kum.Y - kum.y) / kum.olcek });
    const ekranda = (p) => ({ x: kum.X + kum.x + p.x * kum.olcek, y: kum.Y + kum.y + p.y * kum.olcek });
    const pay = () => Math.max(PAY, 0.09 * 100 * kum.olcek) / kum.olcek;

    function kumCiz() {
        cancelAnimationFrame(kumIs); kumIs = 0;
        if (!el || !el.kum || !O) return;
        const c = el.kum.getContext('2d'), o = oran2(), s = O.soru, { cizgiler } = harfYolu(kum.harf);
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, el.kum.width, el.kum.height);
        if (kum.sil) return;
        c.setTransform(o * kum.olcek, 0, 0, o * kum.olcek, o * kum.x, o * kum.y);
        if (s.tip !== 'ciz') {                           // Top'un küreği yazar gibi: oran 0 → 1 çizgi çizgi açılır
            const top = cizgiler.reduce((t, z) => t + z.n.length, 0);
            let kalan = Math.ceil(top * kum.oran);
            const L = [];
            cizgiler.forEach((z) => { if (kalan > 0) L.push([z.n, Math.min(kalan, z.n.length) - 1]); kalan -= z.n.length; });
            if (L.length) oy(c, L);
            return;
        }
        const C = s.cizim;
        c.lineCap = c.lineJoin = 'round';
        // kılavuz: çizilecek yerler açık renk iz, sıradaki çizginin ortasında noktalar ve oklar
        cizgiler.forEach((z, i) => {
            if (i < C.i) return;
            c.lineWidth = KALIN + 5; c.strokeStyle = i === C.i ? 'rgba(122, 74, 32, .55)' : 'rgba(122, 74, 32, .22)'; izle(c, z.n, 1e9); c.stroke();
            c.lineWidth = KALIN; c.strokeStyle = i === C.i ? '#FFF6DF' : 'rgba(255, 246, 223, .62)'; izle(c, z.n, 1e9); c.stroke();
        });
        if (!C.bitti && !cizgiler[C.i].nokta) {
            const n = cizgiler[C.i].n, bas_ = C.s;
            c.fillStyle = '#B9752F';
            for (let i = bas_ + 6; i < n.length; i += 5) { c.beginPath(); c.arc(n[i].x, n[i].y, 1.5, 0, 7); c.fill(); }
            c.strokeStyle = '#8A4F1B'; c.lineWidth = 3;
            for (let i = bas_ + 18; i < n.length - 4; i += 24) {
                const a = Math.atan2(n[i + 2].y - n[i - 2].y, n[i + 2].x - n[i - 2].x);
                c.beginPath(); c.moveTo(n[i].x - 5 * Math.cos(a - 0.72), n[i].y - 5 * Math.sin(a - 0.72)); c.lineTo(n[i].x, n[i].y); c.lineTo(n[i].x - 5 * Math.cos(a + 0.72), n[i].y - 5 * Math.sin(a + 0.72)); c.stroke();
            }
        }
        const L = cizgiler.slice(0, C.i).map((z) => [z.n, 1e9]);
        if (!C.bitti && C.s > 0) L.push([cizgiler[C.i].n, C.s]);
        if (L.length) oy(c, L);
    }
    const kumIste = () => { if (!kumIs) kumIs = requestAnimationFrame(() => { kumIs = 0; if (kap && O) kumCiz(); }); };

    // Harfi kürekle yaz (seçenekler beklemez: çocuk yazılırken de seçebilir)
    function harfYaz() {
        const n = ++yazNo, z = harfYolu(kum.harf).cizgiler, top = z.reduce((t, x) => t + x.n.length, 0), sure = Math.min(1500, 450 + top * 5);
        kum.sil = false;
        if (AZ()) { kum.oran = 1; kumCiz(); return; }
        kum.oran = 0.01;
        el.kurek.hidden = false;
        const t0 = performance.now();
        const kare = () => {
            if (!kap || n !== yazNo) return;
            const u = Math.min(1, (performance.now() - t0) / sure);
            kum.oran = Math.max(0.01, u);
            kumCiz();
            let k = Math.min(top - 1, Math.floor(top * u)), i = 0;
            while (k >= z[i].n.length) { k -= z[i].n.length; i++; }
            const p = ekranda(z[i].n[k]);
            el.kurek.style.left = p.x + 'px'; el.kurek.style.top = p.y + 'px';
            if (u < 1) requestAnimationFrame(kare); else el.kurek.hidden = true;
        };
        kare();
    }
    function yazDur() { yazNo++; kum.sil = false; if (el && el.kurek) el.kurek.hidden = true; kum.oran = 1; }

    // ------------------------------------------------------------ Top, yönerge, kale
    function poz(ad, sure) {
        const n = ++pozNo;
        el.top.dataset.poz = ad;
        if (sure) later(() => { if (n === pozNo) poz('bekle'); }, sure);
    }
    function soz(metin, oku) { el.soz.classList.remove('oldu'); el.yazi.textContent = metin; if (oku !== undefined) okunan = oku; }
    // Sözcük: ilk harfi renkli; gizli: ilk harfin yeri boş kutu
    function sozcukYaz(ust, s, gizli) {
        const y = SOZCUK[s][0];
        ust.textContent = '';
        ust.setAttribute('aria-label', gizli ? 'Eksik harfi bul' : y);
        h('b', gizli ? 'ht-bos' : 'ht-ilk', ust, gizli ? '\u00A0' : y[0]);
        ust.appendChild(document.createTextNode(y.slice(1)));
    }
    function sozcukSoyle(s) { soz('', undefined); sozcukYaz(el.yazi, s); el.soz.classList.add('oldu'); say(SOZCUK[s][0]); }
    function kaleGuncelle(tamam) {
        const n = tamam ? 6 : Math.min(6, Math.floor(6 * (O.i + (O.soru.bitti ? 1 : 0)) / O.liste.length + 0.001));
        el.parcalar.forEach((p, i) => { if (i < n && !p.classList.contains('var')) p.classList.add('var'); });
    }

    // ------------------------------------------------------------ turu kur
    const HARF_SOYLE = (x) => (x === 'Ğ' ? 'Yumuşak ge' : x);
    function turKur() {
        const s = O.soru;
        kilit = dalgada; suruk = new Map(); basili = new Map(); cizen = null; basilan = null; uzakSay = 0; yanlisSay = 0; gosterNo++;
        el.alan.textContent = '';
        if (el.sorulan) { el.sorulan.remove(); el.sorulan = null; }
        kap.dataset.tip = s.tip;
        kap.classList.remove('oldu');
        elGizle(); yazDur();
        poz('bekle');
        kum.sil = false;
        if (s.tip === 'bul') {
            soz(s.harf + ' ile başlayan hangisi?', s.harf + ' harfi. ' + s.harf + ' ile başlayan hangisi?');
            const S = h('div', 'ht-secenek', el.alan);
            s.secenek.forEach((x, i) => {
                const b = havlu(S, x, i, (i + O.i) % 4);
                if (s.etiket) etiketle(b, x);
            });
            poz('goster', 1500);
        }
        if (s.tip === 'harf') {
            soz('', 'Bu resim hangi harfle başlar? ' + SOZCUK[s.sozcuk][0]);
            sozcukYaz(el.yazi, s.sozcuk, true);
            el.sorulan = havlu(kap, s.sozcuk, 0, O.i % 4, true);
            const S = h('div', 'ht-secenek', el.alan);
            s.secenek.forEach((x, i) => {
                const b = h('button', 'ht-harf', S);
                b.dataset.is = 'h'; b.dataset.no = x; b.style.setProperty('--i', i);
                b.setAttribute('aria-label', AD[x] + ' harfi');
                h('span', 'ht-hic', b).appendChild(harfTuvali(x));
                tikEkle(b);
            });
        }
        if (s.tip === 'ciz') {
            soz('Parmağınla çiz', HARF_SOYLE(s.harf) + '. ' + SOZCUK[s.sozcuk][0] + '. Harfi parmağınla kuma çiz.');
            const S = h('div', 'ht-secenek', el.alan);
            havlu(S, s.sozcuk, 0, O.i % 4, true);
        }
        if (s.tip === 'es') {
            soz('Eşini bul', 'Büyük harfin küçüğünü bul. ' + HARF_SOYLE(s.secili) + '.');
            ['ust', 'alt'].forEach((k) => {
                const S = h('div', 'ht-kabuklar ' + k, el.alan);
                s[k].forEach((x, i) => {
                    const b = h('button', 'ht-kabuk ' + k, S);
                    b.dataset.is = k === 'ust' ? 'u' : 'a'; b.dataset.no = x; b.style.setProperty('--i', i + (k === 'ust' ? 0 : 3));
                    b.setAttribute('aria-label', (k === 'ust' ? 'Büyük ' : 'Küçük ') + AD[x]);
                    const ic = h('span', 'ht-kic', b);
                    resim('kabuk_n', 'ht-kr', ic, KABUK[k]);
                    ic.appendChild(harfTuvali(k === 'ust' ? x : kucuk(x), 'tek'));
                });
            });
            secGoster();
        }
        yerlestir();
        if (s.tip === 'bul') { kum.sil = true; kumCiz(); later(() => { if (!O.soru.bitti) harfYaz(); }, dalgada ? ACILIS : 60); }
        if (dalgada) later(() => { dalgada = false; kilit = false; kap.classList.remove('gecis'); }, ACILIS);
        if (kap.dataset.giris === 'tus') ilkOdak();
        later(() => say(okunan), 350);
        bosSay(O.i === 0 || (s.tip === 'ciz' && O.i < 3) ? 1100 : 9000);
    }
    function havlu(ust, sozcuk, i, renk, sabit) {
        const b = h(sabit ? 'div' : 'button', 'ht-havlu' + (sabit ? ' sabit' : ''), ust);
        if (!sabit) { b.dataset.is = 's'; b.dataset.no = sozcuk; b.setAttribute('aria-label', SOZCUK[sozcuk][0]); }
        b.dataset.soz = sozcuk;
        b.style.setProperty('--i', i);
        const ic = h('span', 'ht-hv', b);
        resim('havlu_' + renk, 'ht-bez', ic);
        sozResmi(sozcuk, ic);
        if (!sabit) tikEkle(b);
        return b;
    }
    function etiketle(b, s) { if (!b.querySelector('.ht-etiket')) { const e = h('span', 'ht-etiket', b.querySelector('.ht-hv')); sozcukYaz(e, s); e.removeAttribute('aria-label'); e.setAttribute('aria-hidden', 'true'); } }
    function tikEkle(b) { const t = h('span', 'ht-tik', b); t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M6.6 12.6l3.6 3.6 7.2-8"/></svg>'; }
    function harfTuvali(x, duz) { const c = document.createElement('canvas'); c.className = 'ht-ht'; c.setAttribute('aria-hidden', 'true'); c.dataset.harf = x; if (duz) c.dataset.duz = duz; return c; }
    function harfBoya(c) {
        const r = c.parentNode, w = r.clientWidth, y = r.clientHeight, a = w + 'x' + y;
        if (!w || c.dataset.boy === a) return;
        c.dataset.boy = a;
        harfCiz(c, c.dataset.harf, w, y, c.dataset.duz);
    }

    // ------------------------------------------------------------ giriş: basınca anında; her parmak ayrı izlenir
    const konum = (e) => { const r = kap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const dugme = (is, no) => kap.querySelector(`[data-is="${is}"][data-no="${no}"]`);
    const kapali = (b) => b.getAttribute('aria-disabled') === 'true';
    function bas(e) {
        kap.dataset.giris = 'isaret';
        if (e.button > 0) return;
        // Başka parmak bastı: epeydir duranlar tableti tutuyordur, kaymadan kalkarlarsa dokunuş sayılmaz. Yeni basmış olan dokunuyordur: avucu kuma değen çocuğun dokunuşu yutulmaz
        const an = performance.now();
        suruk.forEach((x) => { if (an - x.an > DURAN) x.durdu = true; });
        const b = e.target.closest && e.target.closest('[data-is]');
        if (O.soru.tip === 'ciz' && !(b && b.dataset.is === 't')) { if (!e.target.closest('.ht-soz')) cizBas(e); return; }
        elGizle(); bosSay();
        if (!b || !kap.contains(b)) return;
        basilan = { b, p: e.pointerId };
        if (O.soru.tip === 'es' && (b.dataset.is === 'u' || b.dataset.is === 'a')) { tut(b, e); return; }
        eylem(b);
    }
    function tikla(e) {                                  // klavye ve ekran okuyucu: tık, işaretçi olmadan gelir
        const b = e.target.closest('[data-is]');
        if (!b) return;
        if (e.detail !== 0 && basilan && basilan.b === b) { basilan = null; return; }
        if (e.detail !== 0) return;
        elGizle(); bosSay();
        eylem(b);
    }
    function eylem(b) {
        const s = O.soru, no = b.dataset.no;
        if (b.dataset.is === 't') { ziplat(el.top, 'gidik'); say(okunan); ses('pop'); if (s.tip === 'ciz' && !kilit) goster(); return; }
        if (kilit || !s) return;
        if (kapali(b)) { ustele(b); return; }
        if (b.dataset.is === 'u') { O.sec(no); secGoster(); say(HARF_SOYLE(no)); ses('pop'); return; }
        if (b.dataset.is === 'a') { esle(s.secili, no); return; }
        secenekSec(no, b);
    }
    const OKLAR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const odaklar = () => hepsi('.ht-alan button[data-is]').filter((b) => !kapali(b));
    const ilkOdak = () => { const b = odaklar()[0]; if (b) b.focus({ preventScroll: true }); else kap.focus({ preventScroll: true }); };
    function tus(e) {
        const y = OKLAR[e.key], gir = e.key === 'Enter' || e.key === ' ', simdi = document.activeElement;
        if (e.key === 'Tab' || y || gir) { kap.dataset.giris = 'tus'; bosSay(); }
        if (O.soru.tip === 'ciz' && (y || (gir && !(simdi && simdi.closest('.ht-soz, .ht-top'))))) {      // her basış çizgiyi biraz ilerletir
            e.preventDefault(); elGizle();
            if (!kilit) cizSonuc(O.soru.cizim.ilerlet(BASIS));
            return;
        }
        if (gir && simdi === kap) { e.preventDefault(); ilkOdak(); return; }
        if (!y) return;
        e.preventDefault();
        const L = odaklar();
        if (!kap.querySelector('[data-is]:focus')) { ilkOdak(); return; }
        const m = merkez(simdi);
        let en = null, u = Infinity;
        L.forEach((b) => {
            if (b === simdi) return;
            const q = merkez(b), ile = (q.x - m.x) * y[0] + (q.y - m.y) * y[1], yan = Math.abs((q.x - m.x) * y[1]) + Math.abs((q.y - m.y) * y[0]);
            if (ile > 6 && ile + yan * 2.2 < u) { u = ile + yan * 2.2; en = b; }
        });
        if (en) en.focus({ preventScroll: true });
    }
    const odakKaydir = () => { if (kap.dataset.giris === 'tus') ilkOdak(); };

    // ------------------------------------------------------------ 1, 2, 4 ve 6. bölüm: seçenekler
    // Sönmüş yanlışa bir daha basan çocuk takılmıştır: yanlış saydırmadan doğrusu parlar (çift dokunuş sayılmaz)
    function ustele(b) {
        const s = O.soru, bul = s.tip === 'bul';
        if (s.bitti || !b.classList.contains('sonuk') || performance.now() - yanlisAni < USTELE) return;
        ziplat(b, 'salla');
        say(bul ? SOZCUK[b.dataset.no][0] : HARF_SOYLE(b.dataset.no));
        parlat(s.dogru);
    }
    function parlat(x) {
        const bul = O.soru.tip === 'bul', d = dugme(bul ? 's' : 'h', x);
        if (d) { d.classList.add('parla'); if (bul) etiketle(d, x); }
    }
    const sondur = (b) => { b.classList.add('sonuk'); b.setAttribute('aria-disabled', 'true'); };
    function sonTur() {                                  // yıldız kutlamadan ÖNCE yazılır: çocuk gösteri sürerken çıkarsa yitirmez
        if (O.i === O.liste.length - 1) Progress.setLevelStars(id, bolum, GameEngine.calculateStars());
    }
    function secenekSec(x, b) {
        const s = O.soru, r = O.dene(x);
        if (r.sonuc === 'yok') return;
        if (r.sonuc === 'yanlis') {
            cb.onWrong();
            yanlisAni = performance.now();
            ziplat(b, 'salla'); sondur(b); poz('dusun', 1200);
            if (s.tip === 'bul') { etiketle(b, x); say(SOZCUK[x][0]); } else say(HARF_SOYLE(x));
            r.parla.forEach(parlat);
            odakKaydir();
            return;
        }
        cb.onCorrect();
        sonTur();
        b.classList.remove('parla'); b.classList.add('tamam');
        if (s.tip === 'bul') { yazDur(); kumCiz(); etiketle(b, x); }
        turBitti(s.tip === 'bul' ? x : s.sozcuk, b);
    }

    // ------------------------------------------------------------ 5. bölüm: büyük ve küçük kabuklar
    function secGoster() {
        const s = O.soru, den = s.secili ? s.sonukAlt[s.secili] || [] : [];
        hepsi('.ht-kabuk.ust').forEach((b) => { const v = b.dataset.no === s.secili; b.classList.toggle('secili', v); b.setAttribute('aria-pressed', v); });
        hepsi('.ht-kabuk.alt').forEach((b) => { b.classList.toggle('sonuk', den.includes(b.dataset.no)); b.classList.toggle('parla', den.length > 1 && b.dataset.no === s.secili); });
    }
    function esle(u, a) {
        const s = O.soru, r = O.esle(u, a);
        if (r.sonuc === 'yok') {
            secGoster();
            if (r.parla.length && performance.now() - yanlisAni > USTELE) { ziplat(dugme('a', a), 'salla'); r.parla.forEach((p) => dugme('a', p).classList.add('parla')); }
            return;
        }
        yanlisAni = performance.now();
        const U = dugme('u', u), K = dugme('a', a);
        if (r.sonuc === 'yanlis') {
            cb.onWrong();
            ziplat(K, 'salla'); ziplat(U, 'salla'); poz('dusun', 1000); say(HARF_SOYLE(buyuk(a)));
            O.sec(u); secGoster();
            r.parla.forEach((p) => dugme('a', p).classList.add('parla'));
            return;
        }
        cb.onCorrect();
        otekiDursun();                                    // sıradaki büyük kabuk kendiliğinden seçildi: o sırada basılı duran başparmak ya da avuç ona yanıt vermiş sayılmaz
        if (r.turBitti) { kilit = true; sonTur(); }
        [U, K].forEach((b) => b.setAttribute('aria-disabled', 'true'));
        K.classList.remove('parla', 'sonuk');
        ucur(K.querySelector('.ht-kic'), U, () => {
            K.classList.add('gitti'); U.classList.remove('secili'); U.classList.add('tamam');
            const ic = U.querySelector('.ht-kic');
            ic.textContent = '';
            resim('inci_n', 'ht-kr inci', ic, KABUK.ust);
            const c = h('span', 'ht-cift', ic);
            [u, kucuk(u)].forEach((x) => { const y = h('span', '', c); y.appendChild(harfTuvali(x, 'cift')); });
            hepsi('.ht-cift canvas.ht-ht').forEach(harfBoya);
            ziplat(U, 'hop');
        });
        K.classList.add('gidiyor');
        poz('sevin', 900);
        secGoster();
        if (r.turBitti) { say(HARF_SOYLE(u)); turBitti(null, U); return; }
        say(HARF_SOYLE(u) + '. Şimdi ' + HARF_SOYLE(s.secili) + '.');
        okunan = 'Büyük harfin küçüğünü bul. ' + HARF_SOYLE(s.secili) + '.';
        odakKaydir();
    }
    const otekiDursun = (t) => suruk.forEach((x) => { if (x !== t) x.durdu = true; });       // t iş görürken basılı duran öteki parmaklar kalkınca dokunuş sayılmaz
    function tut(b, e) {
        if (kilit || kapali(b)) return;
        const eski = [...suruk].find(([, x]) => x.b === b);        // tableti tutan başparmak kabuğun kenarına değiyor olabilir: kımıldamadıysa kabuk yeni parmağa geçer
        if (eski) { if (eski[1].kaydi) return; suruk.delete(eski[0]); }
        ses('pop');
        if (b.dataset.is === 'u') { O.sec(b.dataset.no); secGoster(); }
        suruk.set(e.pointerId, { b, x: e.clientX, y: e.clientY, X: e.clientX, Y: e.clientY, m: merkez(b), an: performance.now(), kaydi: false });
    }
    function esAra(e, t) {                               // parmağa ya da kabuğun ortasına 40 px yakın karşı kabuk
        const k = kap.getBoundingClientRect(), P = [[e.clientX - k.left, e.clientY - k.top], [t.m.x + e.clientX - t.x, t.m.y + e.clientY - t.y]];
        let en = null, u = 40;
        hepsi('.ht-kabuk.' + (t.b.dataset.is === 'u' ? 'alt' : 'ust')).filter((b) => !kapali(b)).forEach((b) => {
            const m = merkez(b);
            P.forEach(([x, y]) => { const f = Math.hypot(Math.max(0, Math.abs(x - m.x) - m.w / 2), Math.max(0, Math.abs(y - m.y) - m.h / 2)) + Math.hypot(x - m.x, y - m.y) * 0.02; if (f < u) { u = f; en = b; } });
        });
        return en;
    }
    function kay(e) {
        if (!suruk) return;
        if (basili.has(e.pointerId)) { cizKay(e); return; }
        const t = suruk.get(e.pointerId);
        if (!t) return;
        const dx = e.clientX - t.x, dy = e.clientY - t.y;
        if (Math.hypot(e.clientX - t.X, e.clientY - t.Y) >= TITREME) { t.X = e.clientX; t.Y = e.clientY; otekiDursun(t); }      // kabuk taşınırken avucu başka kabuğa değen çocuk
        if (!t.kaydi && Math.hypot(dx, dy) < 9) return;
        t.kaydi = true;
        t.b.classList.add('surukle');
        t.b.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
        const y = esAra(e, t);
        hepsi('.ht-kabuk').forEach((q) => q.classList.toggle('ustunde', q === y));
    }
    function birak(e) {
        if (!suruk) return;
        if (basili.has(e.pointerId)) { cizBirak(e); return; }
        const t = suruk.get(e.pointerId);
        if (!t) return;
        suruk.delete(e.pointerId);
        hepsi('.ht-kabuk').forEach((q) => q.classList.remove('ustunde'));
        t.b.classList.remove('surukle');
        t.b.style.transform = '';
        if (e.type !== 'pointerup' || kilit || kapali(t.b)) return;
        const surdu = t.kaydi && Math.hypot(e.clientX - t.x, e.clientY - t.y) >= TITREME;
        if (surdu) {
            otekiDursun();
            const y = esAra(e, t);
            if (y) esle(...(t.b.dataset.is === 'u' ? [t.b.dataset.no, y.dataset.no] : [y.dataset.no, t.b.dataset.no]));
        } else if (t.durdu) return;
        else if (t.b.dataset.is === 'a') esle(O.soru.secili, t.b.dataset.no);
        else say(HARF_SOYLE(t.b.dataset.no));
    }

    // ------------------------------------------------------------ 3. ve 6. bölüm: parmakla kuma çizme
    // basili: parmak → { x, y, t: en son nerede ve ne zaman kımıldadı, X, Y: indiği yer, i, s: oka indiyse çizginin o anki yeri }
    const duruyor = (no) => performance.now() - basili.get(no).t > 500;
    function cizBas(e) {
        const C = O.soru.cizim, B = { x: e.clientX, y: e.clientY, t: -1e4, X: e.clientX, Y: e.clientY, i: -1, s: 0 };
        if (!C) return;
        basili.set(e.pointerId, B);
        if (kilit) return;
        const oteki = cizen !== null && cizen !== e.pointerId;
        if (oteki && !duruyor(cizen)) return;            // öteki parmak çiziyor: bu parmak yalnız duruyor. Öteki duruyorsa (tableti tutan başparmak) çizimi bu devralır
        const p = birim(konum(e)), r = C.dokun(p.x, p.y, pay());
        if (r === 'uzak') {
            if (oteki) return;
            ziplat(el.uc, 'cagir');
            if (++uzakSay === 9) cizSonuc('yardim');     // hep başka yere basan çocuk: üçüncüde ve altıncıda el gösterir, dokuzuncuda Top çizer
            else if (uzakSay % 3 === 0) goster();
            else if (!elYolu) bosSay(2500);
            return;
        }
        elGizle();
        uzakSay = 0;
        cizen = e.pointerId;
        if (r === 'tuttu') { B.i = C.i; B.s = C.s; }
        cizSonuc(r);
    }
    function cizKay(e) {
        const C = O.soru.cizim, B = basili.get(e.pointerId);
        if (Math.hypot(e.clientX - B.x, e.clientY - B.y) >= 9) { B.x = e.clientX; B.y = e.clientY; B.t = performance.now(); }
        if (Math.hypot(e.clientX - B.X, e.clientY - B.Y) >= TITREME) B.i = -1;      // dokunuş değil, kaydırma
        if (kilit || !C) return;
        const p = birim(konum(e));
        let r = '';
        const s = cizen === null ? -1 : C.s;
        if (cizen === null) {                            // uzağa basan parmak yola ya da noktaya kayarsa oradan başlar
            r = C.dokun(p.x, p.y, pay() * 0.8);
            if (!r || r === 'uzak') return;
            cizen = e.pointerId; elGizle();
        }
        if (cizen !== e.pointerId) return;
        if (r !== 'cizgi' && r !== 'harf') r = C.kay(p.x, p.y, pay());
        if (r === 'ilerle' && C.s === s) return;         // basılı duran parmağın titremesi
        if (r && r !== 'sapma') { taneSac(ekranda(p)); if (elYolu) elGizle(); }
        cizSonuc(r);
    }
    function cizBirak(e) {
        const C = O.soru.cizim, B = basili.get(e.pointerId);
        basili.delete(e.pointerId);
        if (cizen !== e.pointerId) return;
        cizen = null; C.birak();
        kap.classList.remove('ciziyor');
        bosSay(3500);
        // Oka dokunup kaldıran çocuk: çizgi bir adım ilerler; ardından el parmağın nasıl kaydırılacağını gösterir
        const n = B.s + BASIS - C.s;
        if (e.type !== 'pointerup' || kilit || C.bitti || B.i !== C.i || n <= 0) return;
        const r = C.ilerlet(n);
        if (r === 'ilerle') { ses('pop'); taneSac(ekranda(C.uc())); }
        cizSonuc(r);
        if (!C.bitti) bosSay(1500);
    }
    function cizSonuc(r) {
        const s = O.soru;
        if (!r) return;
        bosSay(6000);
        kap.classList.toggle('ciziyor', s.cizim.tut);
        if (r === 'cizgi' || r === 'harf') { ses('pop'); uzakSay = 0; }
        if (r === 'goster' || r === 'yardim') {          // yoldan dört kez çıktı: çizgi baştan gösterilir; üçüncüde Top çizer
            cizen = null; s.cizim.birak(); uzakSay = 0;
            if (yanlisSay++ < 2) cb.onWrong(); else ses('pop');
            poz('dusun', 1200);
            ziplat(el.kum, 'salla');
            if (r === 'yardim') { topCizsin(); return; }
            goster();
        }
        kumIste(); ucYerlestir();
        if (r === 'harf') harfBitti();
    }
    function harfBitti() {
        if (!O.cizildi()) return;
        kilit = true; cizen = null;
        kumCiz();
        elGizle();
        cb.onCorrect();
        sonTur();
        ziplat(el.kum, 'hop');
        turBitti(O.soru.sozcuk, el.alan.querySelector('.ht-havlu'));
    }
    // Parmağın iki yanına sıçrayan kum taneleri
    function taneSac(p) {
        const t = performance.now();
        if (t - taneAni < 45 || AZ() || !el.ust.animate) return;
        taneAni = t;
        for (const yon of [-1, 1]) {
            const e = h('i', 'ht-tane', el.ust), a = 14 + Math.random() * 20, x = yon * a, y = -(8 + Math.random() * 16);
            e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
            e.animate([{ transform: 'translate(0, 0)', opacity: 1 }, { transform: `translate(${x * 0.7}px, ${y}px)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x}px, ${-y * 0.6}px) scale(.6)`, opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'forwards' }).onfinish = () => e.remove();
        }
    }
    // Top'un yardımı: takılan çizgiyi kürekle kendisi tamamlar
    function topCizsin() {
        const C = O.soru.cizim, n = harfYolu(kum.harf).cizgiler[C.i].n, no = ++yazNo, ilk = C.s;
        kilit = true; elGizle();
        el.uc.hidden = true;
        const t0 = performance.now(), sure = AZ() ? 1 : 500 + n.length * 12, tamam = () => { el.kurek.hidden = true; kilit = false; const r = C.tamamla(); cizSonuc(r); bosSay(1600); };
        el.kurek.hidden = false;
        const kare = () => {
            if (!kap || no !== yazNo) return;
            const u = Math.min(1, (performance.now() - t0) / sure);
            C.s = ilk + Math.floor((n.length - 1 - ilk) * u);
            const p = ekranda(n[C.s]);
            el.kurek.style.left = p.x + 'px'; el.kurek.style.top = p.y + 'px';
            kumCiz();
            if (u < 1) requestAnimationFrame(kare); else tamam();
        };
        kare();
    }
    // Sıradaki çizginin başındaki yeşil ok: nereden başlayacağını ve yönü gösterir
    function ucYerlestir() {
        const s = O && O.soru, C = s && s.tip === 'ciz' && s.cizim;
        el.uc.hidden = !C || C.bitti;
        if (!C || C.bitti) return;
        const z = harfYolu(kum.harf).cizgiler[C.i], p = ekranda(z.n[C.s]), q = z.n[Math.min(z.n.length - 1, C.s + 4)], a = Math.atan2(q.y - z.n[C.s].y, q.x - z.n[C.s].x);
        el.uc.classList.toggle('nokta', z.nokta);
        el.uc.style.left = p.x + 'px'; el.uc.style.top = p.y + 'px';
        el.uc.style.setProperty('--a', a + 'rad');
        el.uc.style.setProperty('--b', Math.max(40, Math.min(76, KALIN * kum.olcek * 1.06)) + 'px');
    }
    // El sıradaki çizginin üstünden geçerek gösterir
    function goster() {
        const C = O.soru.cizim, no = ++gosterNo;
        if (!C || C.bitti || kilit) return;
        elGizle();
        const z = harfYolu(kum.harf).cizgiler[C.i], bas_ = C.s, e = el.el;
        elYolu = { ciz: true };
        e.hidden = false;
        const koy = (i, b) => { const p = ekranda(z.n[i]); e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; e.style.transform = 'scale(' + b + ')'; };
        koy(bas_, 1);
        if (AZ()) return;
        const t0 = performance.now(), sure = z.nokta ? 900 : 700 + (z.n.length - bas_) * 14;
        const kare = () => {
            if (!kap || no !== gosterNo || !elYolu || !elYolu.ciz || kilit) return;
            const t = ((performance.now() - t0) % (sure + 1100)) - 450, u = Math.max(0, Math.min(1, t / sure));
            if (performance.now() - t0 > (sure + 1100) * 3) { elGizle(); bosSay(4000); return; }
            koy(z.nokta ? 0 : Math.round(bas_ + (z.n.length - 1 - bas_) * u), z.nokta ? 1 - 0.2 * Math.abs(Math.sin(u * 6.28)) : u > 0 && u < 1 ? 0.86 : 1);
            requestAnimationFrame(kare);
        };
        kare();
    }

    // ------------------------------------------------------------ tur sonu: sözcük, kaleye parça, dalga siler
    function turBitti(sozcuk, b) {
        kilit = true; vazgec(bosta); elGizle();
        kap.classList.add('oldu');
        later(() => {
            if (sozcuk) sozcukSoyle(sozcuk);
            poz('sevin');
            ziplat(el.top, 'hop');
            kaleGuncelle();
            if (b) { const m = b.getBoundingClientRect(); if (typeof Particles !== 'undefined' && !AZ()) Particles.sparkle(m.left + m.width / 2, m.top + m.height * 0.3, 8); }
        }, sozcuk ? 260 : 520);
        const son = O.i === O.liste.length - 1;
        later(() => dalga(() => { if (O.sonraki()) turKur(); else gosteri(); }), son ? GECIS - 100 : GECIS);
    }
    // Dalga yukarıdan iner, sahne altındayken değişir, geri çekilir
    function dalga(degis) {
        const d = el.dalga;
        kum.sil = false;
        if (AZ() || !d.animate) { degis(); return; }
        dalgada = true;
        kap.classList.add('gecis');                      // dalga çekilene dek dokunuş sayılmaz
        d.classList.add('gel');
        const y = kap.clientHeight, f = d.offsetHeight, K = [{ transform: `translateY(${-f}px)` }, { transform: `translateY(${y - f + 60}px)` }];
        d.animate(K, { duration: DALGA, easing: 'cubic-bezier(.35, .1, .5, 1)', fill: 'forwards' });
        later(() => {
            if (!kap) return;
            degis();
            const a = d.animate([K[1], K[0]], { duration: DALGA * 1.25, easing: 'cubic-bezier(.35, 0, .6, .8)', fill: 'forwards' });
            a.onfinish = () => { d.classList.remove('gel'); };
        }, DALGA + 90);
    }
    function senlikYeri() {
        const W = kap.clientWidth, H = kap.clientHeight, dik = kap.dataset.bicim === 'dik', [x, y, w] = kaleYeri, b = Math.min(W * (dik ? 0.86 : 0.62), H * 0.70) / w;
        el.uc.hidden = el.kum.hidden = el.islak.hidden = true;
        el.kale.style.transform = `translate(${W * (dik ? 0.54 : 0.55) - x - w / 2}px, ${H * (dik ? 0.66 : 0.60) - y - w / 2}px) scale(${b})`;
    }
    // Bölüm sonu: kale biter, ortaya büyür; yıldız çoktan yazıldı
    function gosteri() {
        elGizle(); yazDur();
        el.alan.textContent = '';
        if (el.sorulan) { el.sorulan.remove(); el.sorulan = null; }
        kaleGuncelle(true);
        dalgada = false; kilit = true;
        kap.classList.remove('gecis');
        kap.classList.add('senlik');
        yerlestir();
        soz(bolum === levels.length ? 'Bütün harfler bulundu!' : 'Kale bitti!');
        say(el.yazi.textContent);
        el.soz.classList.add('oldu');
        poz('sevin');
        later(() => cb.onComplete(), GOSTERI);
    }

    // ------------------------------------------------------------ uçuş, gösteren el, bekleme
    function merkez(e) {
        const r = e.getBoundingClientRect(), k = kap.getBoundingClientRect();
        return { x: r.left - k.left + r.width / 2, y: r.top - k.top + r.height / 2, w: r.width, h: r.height };
    }
    function ucur(resmi, hedef, bitince) {
        if (AZ() || !resmi.animate) { bitince(); return; }
        const a = merkez(resmi), b = merkez(hedef), dx = b.x - a.x, dy = b.y - a.y, k = Math.min(70, 24 + Math.hypot(dx, dy) * 0.12);
        const K = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ transform: `translate(${dx * t}px, ${dy * t - k * 4 * t * (1 - t)}px) scale(${1 - 0.18 * t})` }));
        resmi.animate(K, { duration: 340, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' });
        later(bitince, 340);
    }
    function elGizle() { elYolu = null; if (elAnim) { elAnim.cancel(); elAnim = null; } if (el && el.el) { el.el.hidden = true; el.el.style.transform = ''; } }
    function elYenile() { if (!elYolu) return; if (elYolu.ciz) { goster(); return; } const y = elYolu; elGizle(); if (y.a.isConnected && y.b.isConnected) elGoster(y.a, y.b); }
    function elGoster(a, b) {
        if (!a || !b) return;
        elGizle();
        elYolu = { a, b };
        const p = merkez(a), q = merkez(b), e = el.el;
        e.hidden = false;
        e.style.left = q.x + 'px'; e.style.top = q.y + 'px';
        if (AZ() || !e.animate) return;
        const x = p.x - q.x, y = p.y - q.y, T = (i, j, o) => `translate(${i}px, ${j}px) scale(${o})`;
        elAnim = e.animate([{ transform: T(x, y, 1), opacity: 0, offset: 0 }, { transform: T(x, y, 1), opacity: 1, offset: 0.1 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.45 }, { transform: T(0, 0, 0.80), opacity: 1, offset: 0.55 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.65 }, { transform: T(0, 0, 0.80), opacity: 1, offset: 0.75 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.85 }, { transform: T(0, 0, 1), opacity: 0, offset: 1 }], { duration: 2600, iterations: Infinity, easing: 'ease-in-out' });
    }
    function bosSay(ms) { vazgec(bosta); bosta = later(ipucu, ms || (O && O.i === 0 ? 4500 : 9000)); }
    function ipucu() {
        const s = O.soru;
        if (!s || kilit || s.bitti || document.hidden || (cizen !== null && !duruyor(cizen))) { bosSay(); return; }
        // Sonraki turlarda önce yönerge yinelenir, çocuk yine beklerse el gösterir (çizerken hemen gösterir)
        if (O.i > 0 && s.tip !== 'ciz' && ipucuNo !== O.i) { ipucuNo = O.i; ziplat(el.top, 'gidik'); say(okunan); bosSay(5000); return; }
        if (s.tip === 'ciz') { goster(); return; }
        if (s.tip === 'bul') { const d = dugme('s', s.dogru); hepsi('.ht-havlu').forEach((b) => etiketle(b, b.dataset.soz)); elGoster(el.kum, d); }
        if (s.tip === 'harf') elGoster(el.sorulan, dugme('h', s.dogru));
        if (s.tip === 'es') elGoster(dugme('u', s.secili), dugme('a', s.secili));
        vazgec(bosta);
    }

    // ------------------------------------------------------------ giriş ve çıkış
    function init(alan, seviye, geri) {
        temizle();
        // Çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa baştan
        if (seviye === 1 && !geri.otomatik) {
            const n = levels.findIndex((_, i) => !Progress.getLevelStars(id, i + 1)) + 1;
            if (n > 1) { geri.onLevelPick(n); seviye = n; }
        }
        cb = geri; bolum = seviye; sayfaHata = {}; ipucuNo = -1; cizen = null; dalgada = false;
        kum = { harf: null, oran: 1, olcek: 1, x: 0, y: 0, X: 0, Y: 0 };
        O = HarfMotor.baslat(seviye);
        GameEngine.setTotal(O.liste.length);
        G = window.OYUN_GORSEL && window.OYUN_GORSEL[id] ? OyunGorsel.ac(id, { once: [] }) : null;
        sahneKur(alan);
        turKur();
        kap.focus({ preventScroll: true });
        // Bölümün öbür resimleri çocuk oynarken iner
        later(() => {
            if (G) window.OYUN_GORSEL[id].sayfalar.forEach((x) => sayfa(x).catch(() => {}));
            new Set(O.liste.flatMap((s) => [s.sozcuk, ...(s.tip === 'bul' ? s.secenek : [])])).forEach((s) => { if (s) new Image().src = yol('k_' + s); });
        }, 900);
    }
    function temizle() {
        zaman.forEach(clearTimeout); zaman = [];
        dinleyen.forEach((f) => f()); dinleyen = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (elAnim) { elAnim.cancel(); elAnim = null; }
        cancelAnimationFrame(kumIs); kumIs = 0;
        elYolu = null; suruk = null; yazNo++; gosterNo++;
        if (window.OyunOku) OyunOku.sus();
    }
    function destroy() {
        temizle();
        if (kap) kap.remove();
        kap = null; O = null;
    }

    return { id, levels, init, destroy };
})();
