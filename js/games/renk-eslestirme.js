/* global RenkMotor, OyunGorsel, OyunOku */
/* ============================================
   OYUN: Renk Eşleştirme — Gökkuşağı Tepesi (sahne)
   --------------------------------------------
   Bulut Pamuk renklerini yitirmiş, çayır soluk. İstenen renk bulundukça gökkuşağının kuşağı boyanır, bölüm bitince çayır canlanır.
   Kurallar DOM'suz js/games/renk-eslestirme-motor.js'te; resimler js/gorsel/renk-eslestirme.js (Blender). Yıldızı GameEngine hesaplar.
   Okuma bilmeyen 4-7 yaş: ne yapılacağını Pamuk'un karnındaki damla ve gösteren el anlatır; yazı ve ses yalnız ektir.
   Adı _n ile biten resimler nötr gridir: boya() onları açıklığına göre istenen renge çevirir.
   ============================================ */

const RenkEslestirme = (() => {
    const id = 'renk-eslestirme';
    const levels = RenkMotor.BOLUMLER.map((b) => ({ ad: b.ad, tur: b.tur }));
    const { RENKLER, KUSAK } = RenkMotor;
    const AZ = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const RESIMSIZ_BEKLE = 8000;      // inmeyen resim sayfası en çok 8 saniyede bir yeniden istenir
    const GECIS = 1500, GOSTERI = 2100;
    const CIFT = 500;                // kova seçilince bu süre içinde gelen ikinci dokunuş çift dokunuştur, boyayı geri almaz
    const TITREME = 24;              // parmak en çok bu kadar kaydıysa sürükleme değil dokunuştur (px)

    // Üst üste binen parçalar aynı çerçeveye çizilir: [en, boy, dayanak x, y] (tools/blender/oyunlar/renk-eslestirme.py çekim ölçüleri)
    const CERCEVE = [[/^pamuk_/, [208, 176, 104, 92]], [/^sepet_/, [122, 128, 61, 116]], [/^kova/, [96, 124, 48, 103.04]], [/^kase/, [146, 120, 73, 89.68]]];

    let G = null, sayfaHata = {};
    let kap, el, O, cb, bolum, zaman = [], bosta = 0, pozNo = 0;
    let kilit, secili, suruk, tarifAcik, damlaAcik, boyanan, elAnim, dinleyen = [], gozcu = null, basilan = null, renkOku = '', olayAn = 0, secAn = 0;

    const later = (f, ms) => { const t = setTimeout(() => { zaman = zaman.filter((x) => x !== t); f(); }, ms); zaman.push(t); return t; };
    const vazgec = (t) => { clearTimeout(t); zaman = zaman.filter((x) => x !== t); };
    const dinle = (hedef, tur, f, ayar) => { hedef.addEventListener(tur, f, ayar); dinleyen.push(() => hedef.removeEventListener(tur, f, ayar)); };
    const h = (etiket, sinif, ust, yazi) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; if (ust) ust.appendChild(e); if (etiket === 'button') e.type = 'button'; return e; };
    const hepsi = (s) => [...kap.querySelectorAll(s)];
    const ses = (ad) => { if (typeof AudioManager !== 'undefined') AudioManager.play(ad); };
    const say = (metin) => { if (window.OyunOku) OyunOku.soyle(metin); };

    // ------------------------------------------------------------ resimler
    function sayfa(ad) {
        if (Date.now() < (sayfaHata[ad] || 0)) return Promise.reject(new Error('bekle'));
        return G.yukle(ad).catch((e) => { sayfaHata[ad] = Date.now() + RESIMSIZ_BEKLE; throw e; });
    }
    // Açıklık → renk: gölge koyulaşır, orta ton rengin kendisi olur, parlak yer beyaza kaçar
    function boya(c, x, hex) {
        const R = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), v = x.getImageData(0, 0, c.width, c.height), d = v.data, ORTA = 0.74;
        for (let i = 0; i < d.length; i += 4) {
            if (!d[i + 3]) continue;
            const a = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
            for (let k = 0; k < 3; k++) d[i + k] = a <= ORTA ? R[k] * Math.pow(a / ORTA, 0.9) : R[k] + (255 - R[k]) * Math.min(1, (a - ORTA) / (1 - ORTA)) * 0.82;
        }
        x.putImageData(v, 0, 0);
    }
    // Parçayı kendi <canvas>'ında verir; resim inmezse rengiyle duran düz yuvarlak kalır (oyun yine oynanır)
    function resim(ad, renk, sinif, ust) {
        const c = h('canvas', 're-r duz ' + (sinif || ''), ust), p = G && (window.OYUN_GORSEL[id].kare[ad]);
        c.setAttribute('aria-hidden', 'true');
        c.dataset.r = ad;
        if (renk) c.style.setProperty('--r', renk);
        if (!p) return c;
        const q = (CERCEVE.find((x) => x[0].test(ad)) || [])[1], k = p[3] / p[7];
        c.width = q ? Math.round(q[0] * k) : p[3]; c.height = q ? Math.round(q[1] * k) : p[4];
        sayfa(p[0]).then((r) => {
            const x = c.getContext('2d', { willReadFrequently: !!renk && /_n$/.test(ad) });
            x.drawImage(r, p[1], p[2], p[3], p[4], q ? (q[2] + p[5]) * k : 0, q ? (q[3] + p[6]) * k : 0, p[3], p[4]);
            if (renk && /_n$/.test(ad)) boya(c, x, renk);
            c.classList.remove('duz');
        }, () => {});
        return c;
    }
    const nesneResmi = (n, ust) => resim(n.ad, RENKLER[n.renk].hex, 're-nes', ust);
    const damla = (hex, sinif, ust) => resim('damla_n', hex, 're-damla ' + (sinif || ''), ust);

    // ------------------------------------------------------------ sahnenin sabit parçaları
    function sahneKur(alan) {
        kap = h('div', 're-kap', alan);
        kap.tabIndex = -1;
        kap.setAttribute('role', 'group');
        kap.setAttribute('aria-label', 'Gökkuşağı Tepesi');
        el = {};
        h('div', 're-gok', kap); h('div', 're-gok re-gok2', kap);
        el.bulutlar = [0, 1, 2].map((i) => resim('bulut', null, 're-bulut b' + i, kap));
        el.kusak = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        el.kusak.setAttribute('class', 're-kusak'); el.kusak.setAttribute('aria-hidden', 'true');
        kap.appendChild(el.kusak);
        el.tepe = h('div', 're-tepe duz', kap);
        ['re-soluk', 're-canli'].forEach((s) => { const i = h('img', s, el.tepe); i.alt = ''; i.draggable = false; i.onload = () => { el.tepe.classList.remove('duz'); i.classList.add('indi'); }; });
        el.ayak = [resim('bulut', null, 're-ayak', kap), resim('bulut', null, 're-ayak', kap)];
        el.pamuk = h('button', 're-pamuk', kap);
        el.pamuk.dataset.is = 'p';
        el.pamuk.setAttribute('aria-label', 'Pamuk: yönergeyi yinele');
        const ic = h('span', 're-pic', el.pamuk);
        ['bekle', 'sevin', 'dusun'].forEach((p) => resim('pamuk_' + p, null, 're-poz p-' + p, ic));
        el.karin = h('span', 're-karin', ic);
        el.soz = h('div', 're-soz', kap);
        el.yazi = h('span', 're-yazi', el.soz);
        el.yazi.setAttribute('role', 'status');
        el.ek = h('span', 're-ek', el.soz);
        if (window.OyunOku) el.soz.appendChild(OyunOku.dugme(() => renkOku, 're-dinle'));
        el.alan = h('div', 're-alan', kap);
        el.ust = h('div', 're-ust', kap);
        el.el = resim('el', null, 're-el', el.ust);
        el.el.hidden = true;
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
    // n öğeyi w × y alana en büyük boyla dizer; oran: hücrenin boyu / eni
    function dizilim(n, w, y, oran, ust) {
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
        const W = kap.clientWidth, H = kap.clientHeight;
        if (!W || !H) return;
        const st = getComputedStyle(kap), sol = parseFloat(st.getPropertyValue('--sol')) || 0, sag = parseFloat(st.getPropertyValue('--sag')) || 0;
        const basik = H < 430 && W > H * 1.25, dik = !basik && W / H < 1.1, cift = ['ayir', 'ton', 'karistir'].includes(O.B.tip);
        // İki katlı bölümler (sepet, merdiven, kova) geniş ekranda sağdaki sütunu boydan boya kullanır; gökkuşağı solda durur
        const yanli = basik || (!dik && cift);
        kap.dataset.bicim = basik ? 'basik' : dik ? 'dik' : 'yan';
        kap.classList.toggle('dar', W < 380);
        const olc = basik || dik ? 1 : Math.max(1, Math.min(1.7, H / 760, W / 1340)), sozY = basik ? 98 : dik ? (H < 560 ? 56 : 62) : 64 * olc;
        kap.style.setProperty('--o', olc.toFixed(2));
        let cx = W / 2, ufuk, R, A, sozX = 0, sozW = W, sirt;
        if (yanli) {
            const L = Math.min(basik ? 360 : 1100, Math.max(190, W * (basik ? 0.37 : 0.40)));
            cx = sol + L / 2 + 4;
            R = Math.min(L * (basik ? 0.48 : 0.45), (H - sozY - 24) / 1.26);
            ufuk = (H - (R * 1.26 + 6 + sozY)) / 2 + R;
            sozX = sol; sozW = L + 8;
            kap.style.setProperty('--yz', Math.min(20, (L - 16) / 11.6).toFixed(1) + 'px');
            A = { x: sol + L + 12, y: basik ? 8 : 20, w: W - sol - sag - L - (basik ? 22 : 40), h: H - (basik ? 14 : 38) };
            sirt = basik ? H * 0.36 : H * 0.31;
        } else if (dik) {
            R = Math.min(W * 0.46, H * (cift ? 0.215 : 0.24));
            ufuk = sirt = R + Math.max(8, H * 0.014);
        } else {
            ufuk = sirt = H * (cift ? 0.42 : 0.485);
            R = Math.min(W * 0.32, ufuk * 0.95);
        }
        const pw = R * (dik || basik ? 1.04 : 0.88), ph = pw * 176 / 208, py = ufuk - R * (dik || basik ? 0.13 : 0.20) - ph / 2, sozUst = Math.round(py + ph * 0.97 + (yanli ? 4 : 2) + (olc - 1) * 30);
        if (!A) A = { x: 10 + sol, y: sozUst + sozY + (dik ? 8 : 10), w: W - 20 - sol - sag, h: 0 };
        if (!A.h) A.h = H - A.y - (dik ? 10 : 14);
        yer(el.pamuk, cx - pw / 2, py, pw, ph);
        yer(el.soz, sozX, sozUst, sozW, sozY);
        yer(el.alan, A.x, A.y, A.w, A.h);
        kap.style.setProperty('--p', pw.toFixed(1) + 'px');
        kusakCiz(W, H, cx, ufuk, R, yanli || dik ? 0 : 160);
        kap.classList.toggle('yanli', yanli);
        el.ayak.forEach((c, i) => { const w = R * 0.56; yer(c, cx + (i ? 1 : -1) * R * 0.82 - w / 2, ufuk - w * 0.27, w, w * 0.5); });
        // çayır: sırtı ufukta, eni ekranı kaplar
        const T = dik ? { ad: 'tepe_dik', w: 900, h: 1250, s: 960 } : { ad: 'tepe', w: 1536, h: 500, s: 364 };
        const k = Math.max(W / T.w, (H - sirt) / T.s);
        yer(el.tepe, W / 2 - T.w * k / 2, sirt - (T.h - T.s) * k, T.w * k, T.h * k);
        el.tepe.style.setProperty('--sirt', (T.h - T.s) * k + 'px');
        if (el.tepe.dataset.ad !== T.ad) { el.tepe.dataset.ad = T.ad; el.tepe.querySelectorAll('img').forEach((i) => { i.src = OyunGorsel.yol(id, T.ad); }); }
        alanDiz(A, basik, dik, Math.max(1, H / 760));
        elYenile();
    }

    function alanDiz(A, basik, dik, buyuk) {              // buyuk: en büyük boylar büyük ekranda ekranla büyür
        const s = O.soru, a = el.alan, ara = dik || basik ? 8 : 14;
        if (!s) return;
        const kutu = (e, x, y, w, yuk) => { if (e) yer(e, x, y, w, yuk); };
        const dizi = (e, n, y, yuk, oran, ust) => {
            const d = dizilim(n, A.w, yuk, oran, ust);
            kutu(e, (A.w - d.b * d.k) / 2 - 1, y, d.b * d.k + 2, yuk);
            e.style.setProperty('--n', d.b + 'px');
            return d;
        };
        const nes = a.querySelector('.re-nesneler');
        if (s.tip === 'ayir') {
            const m = s.sepetler.length, sp = a.querySelector('.re-sepetler');
            let b = Math.floor(Math.min((A.w - 12) / (m + (m - 1) * 0.1), A.h * 0.46, 300 * buyuk));
            // Basık ekranda sepet küçülüp nesnelere yer açar: ikisi de 64 px'e yakın kalır
            while (b > 64 && dizilim(s.nesneler.length, A.w, A.h - b - ara, 1, 240 * buyuk).b < 64) b--;
            kutu(sp, 0, A.h - b, A.w, b);
            sp.style.setProperty('--n', b + 'px');
            dizi(nes, s.nesneler.length, 0, A.h - b - ara, 1, 240 * buyuk);
        } else if (s.tip === 'ton') {
            const m = s.tonlar.length, b = Math.floor(Math.min((A.w - 12) / m, A.h * 0.44, 250 * buyuk)), sp = a.querySelector('.re-merdiven');
            kutu(sp, (A.w - b * m) / 2, 0, b * m, b);
            sp.style.setProperty('--n', b + 'px');
            dizi(nes, m, b + ara, A.h - b - ara, 1, 270 * buyuk);
        } else if (s.tip === 'karistir') {
            const y = Math.min(A.h * (dik && s.kovalar.length > 3 ? 0.36 : 0.46), A.w * 0.62, 380 * buyuk), w = y * 146 / 120, ks = a.querySelector('.re-kase');
            kutu(ks, (A.w - w) / 2, 0, w, y);
            dizi(a.querySelector('.re-kovalar'), s.kovalar.length, y + ara / 2, A.h - y - ara / 2, 1.22, 250 * buyuk);
        } else dizi(nes, s.nesneler.length, 0, A.h, 1, 300 * buyuk);
    }

    // ------------------------------------------------------------ gökkuşağı
    const SVG = 'http://www.w3.org/2000/svg';
    function kusakRenkleri() {
        if (O.B.tip === 'karistir') return KUSAK;                 // ana renkler hazır boyalı gelir, aradakiler karışımla bulunur
        return KUSAK.filter((r) => O.B.renkler.includes(r));
    }
    function kusakCiz(W, H, cx, cy, R, uzat) {
        const L = kusakRenkleri(), s = el.kusak, kalin = R * 0.40 / L.length;
        s.setAttribute('viewBox', `0 0 ${W} ${H}`);
        s.textContent = '';
        const yay = (r, sinif, renk, en) => {
            const p = document.createElementNS(SVG, 'path');
            p.setAttribute('d', `M${cx - r} ${cy + uzat}V${cy}A${r} ${r} 0 0 1 ${cx + r} ${cy}V${cy + uzat}`);
            p.setAttribute('class', sinif); p.setAttribute('stroke', renk); p.setAttribute('stroke-width', en); p.setAttribute('pathLength', 100);
            s.appendChild(p);
            return p;
        };
        yay(R - R * 0.20, 'z', '#FFFFFF', R * 0.40 + 8);
        L.forEach((renk, i) => {
            const r = R - kalin * (i + 0.5);
            yay(r, 'z', i % 2 ? '#E6E0D5' : '#DAD3C6', kalin);
            const p = yay(r, 'k', O.B.tip === 'ton' ? RenkMotor.TONLAR[renk][2] : RENKLER[renk].hex, kalin + 0.6);
            p.dataset.renk = renk;
            p.style.strokeDashoffset = 100 - 100 * oran(renk);
            yay(r - kalin * 0.26, 'p', 'rgba(255,255,255,.28)', kalin * 0.20).dataset.renk = renk;
        });
        s.querySelectorAll('.p').forEach((p) => { p.style.strokeDashoffset = 100 - 100 * oran(p.dataset.renk); });
    }
    const oran = (renk) => { const b = boyanan[renk]; return b ? Math.min(1, b.var / b.top) : 0; };
    function kusakBoya(renk) {
        if (boyanan[renk]) boyanan[renk].var++;
        el.kusak.querySelectorAll('[data-renk="' + renk + '"]').forEach((p) => { p.style.strokeDashoffset = 100 - 100 * oran(renk); });
        // Kahverengi gökkuşağında yok: toprağa, ağaçların gövdesine gider; çayır her bulunuşta biraz daha renklenir
        const top = Object.values(boyanan).reduce((t, b) => t + b.top, 0), v = Object.values(boyanan).reduce((t, b) => t + b.var, 0);
        kap.style.setProperty('--renk', (0.06 + 0.5 * v / top).toFixed(3));
    }

    // ------------------------------------------------------------ Pamuk ve yazı
    function poz(ad, sure) {
        const n = ++pozNo;
        el.pamuk.dataset.poz = ad;
        if (sure) later(() => { if (n === pozNo) poz('bekle'); }, sure);
    }
    const ziplat = (e, sinif) => { e.classList.remove(sinif); void e.offsetWidth; e.classList.add(sinif); };
    function soz(metin, oku) { el.yazi.textContent = metin; if (oku !== undefined) renkOku = oku; }
    function karin(hex, gizli) {
        el.karin.textContent = '';
        el.karin.classList.toggle('gizli', !!gizli);
        if (gizli) { h('i', 're-bosdamla', el.karin); return; }
        if (hex) ziplat(damla(hex, 're-kdamla', el.karin), 'gel');
    }
    const kucuk = (renk) => RENKLER[renk].ad.toLocaleLowerCase('tr');

    // ------------------------------------------------------------ turu kur
    function turKur() {
        const s = O.soru;
        kilit = false; secili = null; suruk = new Map(); basilan = null; damlaAcik = s.tip !== 'ad'; tarifAcik = false;
        el.alan.textContent = ''; el.ek.textContent = ''; el.soz.classList.remove('oldu');
        kap.dataset.tip = s.tip;
        elGizle();
        poz('bekle');
        const ad = s.hedef && RENKLER[s.hedef].ad;
        if (s.tip === 'bul') { soz(ad + ' nerede?', ad + ' nerede?'); damla(RENKLER[s.hedef].hex, '', el.ek); karin(RENKLER[s.hedef].hex); }
        if (s.tip === 'ad') { soz(ad + ' nerede?', ad + ' nerede?'); karin(null, true); }
        if (s.tip === 'topla') {
            soz('3 ' + kucuk(s.hedef) + ' bul', 'Üç tane ' + kucuk(s.hedef) + ' bul.');
            karin(RENKLER[s.hedef].hex);
            for (let i = 0; i < O.B.dogru; i++) h('i', 're-yuva', el.ek);
        }
        if (s.tip === 'bul' || s.tip === 'ad' || s.tip === 'topla') nesneler(s.nesneler);
        if (s.tip === 'ayir') {
            soz('Aynı renk sepete koy', 'Her birini kendi rengindeki sepete koy.');
            karin(null);
            nesneler(s.nesneler);
            const S = h('div', 're-sepetler', el.alan);
            s.sepetler.forEach((r, k) => {
                const b = h('button', 're-sepet', S);
                b.dataset.is = 's'; b.dataset.no = k; b.setAttribute('aria-label', RENKLER[r].ad + ' sepet');
                resim('sepet_arka_n', RENKLER[r].hex, 're-sarka', b); h('span', 're-ic', b); resim('sepet_on_n', RENKLER[r].hex, 're-son', b);
                tikEkle(b);
            });
        }
        if (s.tip === 'ton') {
            soz('Açıktan koyuya diz', 'Önce en açık renge dokun. Sonra daha koyusuna.');
            karin(s.tonlar[0]);
            const m = h('div', 're-merdiven', el.alan);
            m.style.setProperty('--serit', `linear-gradient(90deg, ${s.tonlar.join(', ')})`);
            s.tonlar.forEach(() => h('span', 're-basamak', m));
            const N = h('div', 're-nesneler', el.alan);
            s.sira.forEach((t, i) => {
                const b = h('button', 're-nesne ton', N);
                b.dataset.is = 'n'; b.dataset.no = i; b.style.setProperty('--i', i);
                b.setAttribute('aria-label', kucuk(s.hedef) + ' ' + { balon: 'balon', cicek: 'çiçek', kelebek: 'kelebek' }[s.sekil] + ' ' + (i + 1));
                resim('altlik', null, 're-altlik', b); resim(s.sekil + '_n', s.tonlar[t], 're-nes', b);
            });
        }
        if (s.tip === 'karistir') {
            soz(ad + ' yap!', 'İki boya seç, ' + kucuk(s.hedef) + ' yap.');
            karin(RENKLER[s.hedef].hex);
            if (s.tarif) tarifGoster();
            const k = h('div', 're-kase', el.alan);
            resim('kase', null, 're-kap1', k); el.kaseBoya = h('span', 're-kboya', k);
            const K = h('div', 're-kovalar', el.alan);
            s.kovalar.forEach((r, i) => {
                const b = h('button', 're-kova', K);
                b.dataset.is = 'k'; b.dataset.no = i; b.style.setProperty('--i', i); b.setAttribute('aria-label', RENKLER[r].ad + ' boya');
                const i1 = h('span', 're-kovaic', b);
                resim('kova', null, 're-kap1', i1); resim('kova_boya_n', RENKLER[r].hex, 're-kap2', i1);
            });
        }
        yerlestir();
        if (kap.dataset.giris === 'tus') ilkOdak();
        later(() => say(renkOku), 250);
        bosSay(O.i === 0 ? 900 : 9000);
    }
    function nesneler(liste) {
        const N = h('div', 're-nesneler', el.alan);
        liste.forEach((n, i) => {
            const b = h('button', 're-nesne', N);
            b.dataset.is = 'n'; b.dataset.no = i; b.style.setProperty('--i', i);
            b.setAttribute('aria-label', RenkMotor.NESNE_ADI[n.ad]);
            resim('altlik', null, 're-altlik', b); nesneResmi(n, b); tikEkle(b);
        });
    }
    function tikEkle(b) {
        const t = h('span', 're-tik', b);
        t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M6.6 12.6l3.6 3.6 7.2-8"/></svg>';
    }
    function tarifGoster() {
        if (tarifAcik) return;
        tarifAcik = true;
        const [a, b] = RenkMotor.tarif(O.soru.hedef);
        damla(RENKLER[a].hex, '', el.ek); h('b', '', el.ek, '+'); damla(RENKLER[b].hex, '', el.ek);
    }

    // ------------------------------------------------------------ giriş: basınca anında; her parmak ayrı izlenir
    const dugme = (is, no) => kap.querySelector(`[data-is="${is}"][data-no="${no}"]`);
    function bas(e) {
        kap.dataset.giris = 'isaret';
        if (e.button > 0) return;
        olayAn = e.timeStamp;
        const b = e.target.closest && e.target.closest('[data-is]');
        elGizle(); bosSay();
        if (!b || !kap.contains(b)) return;
        basilan = { b, p: e.pointerId };
        if (O.soru && O.soru.tip === 'ayir' && b.dataset.is === 'n') { tut(b, e); return; }
        eylem(b);
    }
    // Klavye ve ekran okuyucu: tık, işaretçi olmadan gelir
    function tikla(e) {
        const b = e.target.closest('[data-is]');
        if (!b) return;
        if (e.detail !== 0 && basilan && basilan.b === b) { basilan = null; return; }
        elGizle(); bosSay();
        olayAn = e.timeStamp;
        if (O.soru && O.soru.tip === 'ayir' && b.dataset.is === 'n') { if (!kilit && !O.soru.tamam.includes(+b.dataset.no)) sec(+b.dataset.no); return; }
        eylem(b);
    }
    function eylem(b) {
        const no = Number(b.dataset.no), s = O.soru;
        if (b.dataset.is === 'p') { pamukTik(); return; }
        if (kilit || !s) return;
        if (b.dataset.is === 's') { if (secili === null) { ziplat(el.alan.querySelector('.re-nesneler'), 'cagir'); return; } sepete(secili, no); return; }
        if (b.dataset.is === 'k') { kovaSec(no); return; }
        if (s.tip === 'ton') tonSec(no, b); else nesneSec(no, b);
    }
    function pamukTik() {
        ziplat(el.pamuk, 'gidik');
        if (O.soru && O.soru.tip === 'ad' && !damlaAcik) damlaGoster();
        say(renkOku);
        ses('pop');
    }
    function damlaGoster() { damlaAcik = true; karin(RENKLER[O.soru.hedef].hex); }

    const OKLAR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const odaklar = () => hepsi('.re-alan [data-is]').filter((b) => b.getAttribute('aria-disabled') !== 'true');
    const ilkOdak = () => { const b = odaklar()[0]; if (b) b.focus({ preventScroll: true }); };
    function tus(e) {
        if (e.key === 'Tab' || OKLAR[e.key] || e.key === 'Enter' || e.key === ' ') { kap.dataset.giris = 'tus'; bosSay(); }
        const L = odaklar(), simdi = document.activeElement;
        if ((e.key === 'Enter' || e.key === ' ') && simdi === kap) { e.preventDefault(); ilkOdak(); return; }
        const y = OKLAR[e.key];
        if (!y) return;
        e.preventDefault();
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

    // ------------------------------------------------------------ hamleler
    function bildir(r) {
        if (r.say === 'dogru') cb.onCorrect(); else if (r.say === 'yanlis') cb.onWrong(); else ses(r.sonuc === 'dogru' ? 'success' : 'pop');
        if (r.turBitti) {
            kilit = true;
            // Son tur: yıldız kutlamadan ÖNCE yazılır; çocuk gösteri sürerken çıkarsa yitirmez (aynı yıldız ikinci kez jeton vermez)
            if (O.i === O.liste.length - 1) Progress.setLevelStars(id, bolum, GameEngine.calculateStars());
        }
    }
    const sondur = (b) => { b.classList.add('sonuk'); b.setAttribute('aria-disabled', 'true'); };
    const parlat = (L, is) => L.forEach((i) => { const b = dugme(is, i); if (b) b.classList.add('parla'); });

    function nesneSec(n, b) {
        const s = O.soru, r = O.dene({ n });
        if (r.sonuc === 'yok') return;
        bildir(r);
        if (r.sonuc === 'yanlis') {
            ziplat(b, 'salla'); sondur(b); poz('dusun', 1100);
            if (s.tip === 'ad' && !damlaAcik) damlaGoster();
            parlat(r.parla, 'n');
            odakKaydir();
            return;
        }
        b.classList.remove('parla'); b.classList.add('tamam'); b.setAttribute('aria-disabled', 'true');
        const hex = RENKLER[s.hedef].hex;
        if (s.tip === 'topla') {
            const y = el.ek.querySelectorAll('.re-yuva')[s.tamam.length - 1];
            akit(b, y, hex, () => { if (y) { y.classList.add('dolu'); damla(hex, 'gel', y); } });
        } else akit(b, el.karin, hex);
        if (r.turBitti) turBitti([s.hedef]); else odakKaydir();
    }
    const odakKaydir = () => { if (kap.dataset.giris === 'tus') ilkOdak(); };

    function tonSec(n, b) {
        const s = O.soru, r = O.dene({ n });
        if (r.sonuc === 'yok') return;
        bildir(r);
        if (r.sonuc === 'yanlis') { ziplat(b, 'salla'); sondur(b); poz('dusun', 900); parlat(r.parla, 'n'); odakKaydir(); return; }
        hepsi('.re-nesne').forEach((x) => { x.classList.remove('sonuk', 'parla'); if (!x.classList.contains('gitti')) x.removeAttribute('aria-disabled'); });
        const t = s.sira[n], yuva = hepsi('.re-basamak')[t];
        ucur(b.querySelector('.re-nes'), yuva, () => { ziplat(resim(s.sekil + '_n', s.tonlar[t], 're-nes', yuva), 'gel'); yuva.classList.add('dolu'); });
        b.classList.add('gitti'); b.setAttribute('aria-disabled', 'true');
        if (!r.turBitti) { karin(s.tonlar[s.tamam.length]); odakKaydir(); } else turBitti([s.hedef]);
    }

    // 3. bölüm: dokun-dokun ya da sürükle. Seçim yerine konunca ya da başka nesneye dokununca değişir; aynı nesneye yeniden
    // dokunmak bozmaz (çift dokunan ve yanlıştan sonra baştan başlayan çocuk ilerler)
    function sec(n) {
        secili = n;
        const s = O.soru, den = n === null ? [] : (s.sepetSonuk[n] || []);
        hepsi('.re-nesne').forEach((b) => { b.classList.toggle('secili', +b.dataset.no === n); b.setAttribute('aria-pressed', +b.dataset.no === n); });
        hepsi('.re-sepet').forEach((b, k) => { b.classList.toggle('sonuk', den.includes(k)); b.classList.toggle('bekler', n !== null && !den.includes(k)); b.classList.remove('parla'); });
        if (n !== null) parlat(O.dogrular(n), 's');
    }
    function tut(b, e) {
        const n = +b.dataset.no;
        if (kilit || O.soru.tamam.includes(n) || [...suruk.values()].some((x) => x.n === n)) return;
        sec(n); ses('pop');
        const m = merkez(b);
        suruk.set(e.pointerId, { n, b, x: e.clientX, y: e.clientY, m, kaydi: false });
    }
    function kay(e) {
        const t = suruk && suruk.get(e.pointerId);
        if (!t) return;
        const dx = e.clientX - t.x, dy = e.clientY - t.y;
        if (!t.kaydi && Math.hypot(dx, dy) < 9) return;
        t.kaydi = true;
        t.b.classList.add('surukle');
        t.b.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
        const y = yakinSepet(e, t);
        hepsi('.re-sepet').forEach((q, k) => q.classList.toggle('ustunde', k === y));
    }
    function yakinSepet(e, t) {
        const k = kap.getBoundingClientRect(), P = [[e.clientX - k.left, e.clientY - k.top], [t.m.x + e.clientX - t.x, t.m.y + e.clientY - t.y]];
        let en = -1, u = 46;                                       // yakalama payı: parmak ya da nesnenin ortası sepete 46 px yakınsa olur
        hepsi('.re-sepet').forEach((b, i) => {
            const r = b.getBoundingClientRect();
            P.forEach(([x, y]) => { const f = Math.hypot(Math.max(r.left - k.left - x, 0, x - (r.right - k.left)), Math.max(r.top - k.top - y, 0, y - (r.bottom - k.top))); if (f < u) { u = f; en = i; } });
        });
        return en;
    }
    function birak(e) {
        const t = suruk && suruk.get(e.pointerId);
        if (!t) return;
        suruk.delete(e.pointerId);
        hepsi('.re-sepet').forEach((q) => q.classList.remove('ustunde'));
        t.b.classList.remove('surukle');
        const y = e.type === 'pointerup' && t.kaydi && Math.hypot(e.clientX - t.x, e.clientY - t.y) >= TITREME ? yakinSepet(e, t) : -1;
        if (y >= 0 && !kilit) sepete(t.n, y);
        t.b.style.transform = '';
    }
    function sepete(n, k) {
        const s = O.soru, b = dugme('n', n), q = dugme('s', k), r = O.dene({ n, s: k });
        if (r.sonuc === 'yok') return;
        bildir(r);
        if (r.sonuc === 'yanlis') { ziplat(b, 'salla'); ziplat(q, 'salla'); poz('dusun', 900); sec(n); return; }
        ucur(b.querySelector('.re-nes'), q, () => { ziplat(nesneResmi(s.nesneler[n], q.querySelector('.re-ic')), 'gel'); ziplat(q, 'hop'); });
        b.classList.add('gitti'); b.setAttribute('aria-disabled', 'true');
        if (secili === n) sec(null);
        const renk = s.sepetler[k];
        if (r.sepetDoldu) later(() => { q.classList.add('tamam'); q.setAttribute('aria-disabled', 'true'); soz(RENKLER[renk].ad + '!'); if (!r.turBitti) { kusakBoya(renk); poz('sevin', 900); say(RENKLER[renk].ad); } }, 380);
        if (r.turBitti) turBitti([renk]); else odakKaydir();
    }

    // 5. bölüm: iki kova → kâse
    function kaseRenk(hex, don) {
        const eski = [...el.kaseBoya.children];
        if (!hex) { eski.forEach((c) => { c.classList.add('git'); later(() => c.remove(), 260); }); return; }
        const c = resim('kase_boya_n', hex, 're-kap2 gel' + (don ? ' don' : ''), el.kaseBoya);
        later(() => eski.forEach((x) => x.remove()), 420);
        return c;
    }
    // İki boya kâsede döne döne karışır (~0,6 sn): altta ilk boya, üstünde sarmal kollarla ikincisi, sonunda çıkan renk
    const KARIS = 620;
    function karistirCiz(a, b, c) {
        const eski = [...el.kaseBoya.children], [A, B, C] = [a, b, c].map((r) => resim('kase_boya_n', r, 're-kap2')), t0 = performance.now();
        const son = () => { el.kaseBoya.appendChild(C); eski.forEach((x) => x.remove()); };
        if (AZ() || !el.kaseBoya.animate) { son(); return; }
        const t = h('canvas', 're-r re-kap2', el.kaseBoya), x = t.getContext('2d');
        const kare = () => {
            if (!kap || !t.isConnected) return;
            const s = Math.min(1, (performance.now() - t0) / KARIS);
            if (s >= 1 || A.classList.contains('duz') && s > 0.5) { son(); t.remove(); return; }
            if (!A.classList.contains('duz')) {
                if (t.width !== A.width) { t.width = A.width; t.height = A.height; eski.forEach((e) => e.remove()); }
                const g = t.width, y = t.height, d = s * 9, R = g * 0.6;
                x.clearRect(0, 0, g, y);
                x.drawImage(A, 0, 0);
                x.save();
                x.beginPath();
                for (let k = 0; k < 3; k++) {                    // üç sarmal kol, bakış açısına göre basık
                    for (let i = 0; i <= 14; i++) { const u = i / 14, o = d + k * 2.094 - u * 2.6; x[i ? 'lineTo' : 'moveTo'](g * 0.5 + Math.cos(o) * u * R, y * 0.365 + Math.sin(o) * u * R * 0.45); }
                    for (let i = 14; i >= 0; i--) { const u = i / 14, o = d + k * 2.094 - u * 2.6 + 1.05; x.lineTo(g * 0.5 + Math.cos(o) * u * R, y * 0.365 + Math.sin(o) * u * R * 0.45); }
                    x.closePath();
                }
                x.clip();
                x.drawImage(B, 0, 0);
                x.restore();
                x.globalAlpha = s * s; x.drawImage(C, 0, 0); x.globalAlpha = 1;
            }
            requestAnimationFrame(kare);
        };
        kare();
    }
    function kovaSec(k) {
        const s = O.soru, b = dugme('k', k), renk = s.kovalar[k], hizli = olayAn - secAn < CIFT;
        secAn = olayAn;
        if (secili === k) {
            if (hizli) return;
            secili = null; b.classList.remove('secili'); kaseRenk(null); ses('pop');
            return;
        }
        b.classList.add('secili');
        akit(b, el.kaseBoya, RENKLER[renk].hex);
        if (secili === null) { secili = k; ses('pop'); later(() => { if (secili === k) kaseRenk(RENKLER[renk].hex); }, 330); return; }
        const ilk = secili;
        kilit = true;
        const r = O.dene({ a: ilk, b: k });
        ses('pop');
        const c = RENKLER[r.cikan], son = r.turBitti && O.i === O.liste.length - 1;
        if (son) bildir(r);                                      // son turda yıldız dokunulduğu anda yazılır: çıkan çocuk yitirmez
        later(() => karistirCiz(RENKLER[s.kovalar[ilk]].hex, RENKLER[renk].hex, c.hex), 380);
        later(() => {
            if (!son) bildir(r);
            soz(r.sonuc === 'dogru' ? c.ad + '!' : c.ad + ' oldu!');
            say(r.sonuc === 'dogru' ? c.ad : c.ad + ' oldu.');
            el.soz.classList.add('oldu');
            if (r.sonuc === 'dogru') { later(() => akit(el.kaseBoya, el.karin, c.hex), 380); turBitti([s.hedef], 420); return; }
            poz('dusun', 1300);
            later(() => {
                hepsi('.re-kova').forEach((x) => x.classList.remove('secili'));
                secili = null; kilit = false; kaseRenk(null);
                el.soz.classList.remove('oldu'); soz(RENKLER[s.hedef].ad + ' yap!');
                if (r.parla.length) { tarifGoster(); parlat(r.parla, 'k'); }
                bosSay();
            }, 1350);
        }, AZ() ? 420 : 380 + KARIS);
    }

    function turBitti(renkler, ek = 0) {
        kilit = true; vazgec(bosta);
        const s = O.soru;
        later(() => {
            poz('sevin');
            ziplat(el.pamuk, 'hop');
            renkler.forEach(kusakBoya);
            const ad = RENKLER[renkler[0]].ad;
            soz(ad + '!'); el.soz.classList.add('oldu');
            if (s.tip !== 'karistir') say(ad);
            const r = el.pamuk.getBoundingClientRect();
            if (typeof Particles !== 'undefined' && !AZ()) Particles.sparkle(r.left + r.width / 2, r.top + r.height * 0.2, 8);
        }, 430 + ek);
        later(() => { if (O.sonraki()) turKur(); else gosteri(); }, GECIS + ek);
    }

    // Bölüm sonu: çayır renklenir, kelebekler uçar; yıldız çoktan yazıldı
    function gosteri() {
        elGizle();
        el.alan.textContent = ''; el.ek.textContent = ''; el.karin.textContent = '';
        kap.classList.add('senlik');
        Object.values(boyanan).forEach((b) => { b.var = b.top; });
        hepsi('.re-kusak [data-renk]').forEach((p) => { p.style.strokeDashoffset = 0; });
        kap.style.setProperty('--renk', 1);
        soz(bolum === levels.length ? 'Bütün renkler geldi!' : 'Gökkuşağı tamam!');
        say(el.yazi.textContent);
        el.soz.classList.add('oldu');
        poz('sevin');
        ['pembe', 'mavi', 'turuncu', 'mor', 'sari', 'kirmizi'].forEach((r, i) => {
            // Geniş ekranda gökkuşağının iki yanında, dar ekranda ve sütunlu düzende nesnelerin yerinde
            const yan = kap.dataset.bicim === 'yan' && !kap.classList.contains('yanli'), k = resim('kelebek_n', RENKLER[r].hex, 're-kelebek', yan ? el.ust : el.alan);
            k.style.setProperty('--i', i);
            k.style.left = (yan ? [4, 13, 22, 70, 79, 88][i] : 3 + i * 16) + '%'; k.style.top = (yan ? [50, 30, 58, 58, 30, 50][i] : i % 2 ? 4 : 30) + '%';
        });
        // Çayırda çiçekler açar
        ['sari', 'pembe', 'kirmizi', 'mor', 'turuncu', 'mavi', 'pembe', 'sari'].forEach((r, i) => {
            const k = h('span', 're-acan', el.ust);
            k.style.setProperty('--i', i); k.style.setProperty('--b', [1, 0.74, 0.9, 0.68][i % 4]);
            k.style.left = (6 + i * 12.6) + '%';
            resim('cicek_n', RENKLER[r].hex, '', k);
        });
        later(() => cb.onComplete(), GOSTERI);
    }

    // ------------------------------------------------------------ uçuş, el
    function merkez(e) {
        const r = e.getBoundingClientRect(), k = kap.getBoundingClientRect();
        return { x: r.left - k.left + r.width / 2, y: r.top - k.top + r.height / 2, w: r.width, h: r.height };
    }
    function ucus(e, a, b, sure, bitince) {
        e.style.left = a.x + 'px'; e.style.top = a.y + 'px';
        if (AZ() || !e.animate) { later(() => { e.remove(); bitince && bitince(); }, 60); return; }
        const dx = b.x - a.x, dy = b.y - a.y, k = Math.min(110, 40 + Math.hypot(dx, dy) * 0.18), o = b.o || 1;
        const K = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ transform: `translate(-50%, -50%) translate(${dx * t}px, ${dy * t - k * 4 * t * (1 - t)}px) scale(${1 + (o - 1) * t})`, opacity: 1 }));
        e.animate(K, { duration: sure, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' });
        later(() => { e.remove(); bitince && bitince(); }, sure);
    }
    // Boya damlası: nesneden Pamuk'a (ya da yuvaya, kâseye)
    function akit(kaynak, hedef, hex, bitince) {
        const d = damla(hex, 're-akan', el.ust);
        ucus(d, merkez(kaynak), merkez(hedef), 400, bitince);
    }
    function ucur(resmi, hedef, bitince) {
        const a = merkez(resmi), b = merkez(hedef), c = resmi.cloneNode(false);
        c.className = 're-r re-ucan'; c.style.width = a.w + 'px'; c.style.height = a.h + 'px';
        if (!resmi.classList.contains('duz')) c.getContext('2d').drawImage(resmi, 0, 0); else c.classList.add('duz');
        el.ust.appendChild(c);
        b.o = Math.min(1, b.w * 0.62 / a.w);
        ucus(c, a, b, 360, bitince);
    }

    // Gösteren el: ilk turda hemen, sonra çocuk uzun süre bekleyince
    let elYolu = null;
    function elGizle() { elYolu = null; if (elAnim) { elAnim.cancel(); elAnim = null; } if (el.el) el.el.hidden = true; }
    function elYenile() { if (elYolu) { const y = elYolu; elGizle(); elGoster(y.a, y.b, y.surukle); } }
    function elGoster(a, b, surukle) {
        if (!a || !b) return;
        elGizle();
        elYolu = { a, b, surukle };
        const p = merkez(a), q = merkez(b), e = el.el;
        e.hidden = false;
        e.style.left = q.x + 'px'; e.style.top = q.y + 'px';
        if (AZ() || !e.animate) return;
        const x = p.x - q.x, y = p.y - q.y, T = (i, j, o) => `translate(${i}px, ${j}px) scale(${o})`;
        const K = surukle
            ? [{ transform: T(x, y, 1), opacity: 0, offset: 0 }, { transform: T(x, y, 1), opacity: 1, offset: 0.1 }, { transform: T(x, y, 0.84), opacity: 1, offset: 0.2 }, { transform: T(0, 0, 0.84), opacity: 1, offset: 0.62 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.72 }, { transform: T(0, 0, 1), opacity: 0, offset: 0.85 }, { transform: T(0, 0, 1), opacity: 0, offset: 1 }]
            : [{ transform: T(x, y, 1), opacity: 0, offset: 0 }, { transform: T(x, y, 1), opacity: 1, offset: 0.1 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.45 }, { transform: T(0, 0, 0.80), opacity: 1, offset: 0.55 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.65 }, { transform: T(0, 0, 0.80), opacity: 1, offset: 0.75 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.85 }, { transform: T(0, 0, 1), opacity: 0, offset: 1 }];
        elAnim = e.animate(K, { duration: 2600, iterations: Infinity, easing: 'ease-in-out' });
    }
    function bosSay(ms) {
        vazgec(bosta);
        bosta = later(ipucu, ms || (O && O.i === 0 ? 4000 : 9000));
    }
    let ipucuNo = -1;
    function ipucu() {
        const s = O.soru;
        if (!s || kilit || s.bitti || document.hidden) { bosSay(); return; }
        // Sonraki turlarda önce yönerge yinelenir, çocuk yine beklerse el gösterir
        if (O.i > 0 && ipucuNo !== O.i) { ipucuNo = O.i; ziplat(el.pamuk, 'gidik'); say(renkOku); bosSay(5000); return; }
        if (s.tip === 'ad' && !damlaAcik) elGoster(el.soz, el.karin);
        else if (s.tip === 'ayir') {
            const n = secili !== null ? secili : s.nesneler.findIndex((_, i) => !s.tamam.includes(i)), b = dugme('n', n);
            // Hareket azaltılmışken el durur: önce nesnenin, seçilince sepetin üstünde
            elGoster(b, AZ() && secili === null ? b : dugme('s', O.dogrular(n, true)[0]), true);
        }
        else if (s.tip === 'karistir') {
            const [a, b] = O.dogrular(null, true);
            if (secili === null) elGoster(el.karin, dugme('k', a)); else elGoster(dugme('k', secili), dugme('k', secili === a ? b : a));
        } else elGoster(el.karin, dugme('n', O.dogrular(null, true)[0]));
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
        cb = geri; bolum = seviye; sayfaHata = {}; ipucuNo = -1;
        O = RenkMotor.baslat(seviye);
        GameEngine.setTotal(O.liste.length);
        G = window.OYUN_GORSEL && window.OYUN_GORSEL[id] ? OyunGorsel.ac(id, { once: [] }) : null;
        boyanan = {};
        O.liste.forEach((s) => (s.sepetler || [s.hedef]).forEach((r) => { (boyanan[r] = boyanan[r] || { var: 0, top: 0 }).top++; }));
        if (O.B.tip === 'karistir') ['kirmizi', 'sari', 'mavi'].forEach((r) => { boyanan[r] = { var: 1, top: 1 }; });
        sahneKur(alan);
        kap.style.setProperty('--renk', 0.06);
        turKur();
        kap.focus({ preventScroll: true });
        // Sıradaki bölümün resimleri çocuk oynarken iner
        later(() => { if (G) window.OYUN_GORSEL[id].sayfalar.forEach((s) => sayfa(s).catch(() => {})); }, 1500);
    }
    function temizle() {
        zaman.forEach(clearTimeout); zaman = [];
        dinleyen.forEach((f) => f()); dinleyen = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (elAnim) { elAnim.cancel(); elAnim = null; }
        elYolu = null; suruk = null;
        if (window.OyunOku) OyunOku.sus();
    }
    function destroy() {
        temizle();
        if (kap) kap.remove();
        kap = null; O = null;
    }

    return { id, levels, init, destroy };
})();
