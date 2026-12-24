/* ============================================
   OYUN: Hece Birleştirme — Hece Köprüsü (sahne)
   --------------------------------------------
   Kirpi dereyi geçecek: her tahta bir hece. Tahtalar doğru sırayla köprüye dizilince Kirpi hecelere basa basa geçer.
   Bölümler: 1 iki hece · 2 iki hece + şaşırtmaca · 3 üç hece · 4 kaç hece? (nilüfer yaprakları) · 5 üç-dört hece · 6 dört-beş hece.
   Kural, sözcükler, yıldız: hece-birlestirme-motor.js (DOM'suz) · görünüş: css/hece-birlestirme.css · resimler: js/gorsel/hece-birlestirme.js
   Üç giriş yolu: dokun (ilk boş yere gider), sürükle (istediğin boş yere; her parmak kendi tahtasını taşır), klavye (Tab / oklar + Enter).
   Süre ve kaybetme yok. Yanlış tahta sallanıp suya düşer, yüzerek geri gelir; ikinci yanlışta doğrusu parlar.
   Yıldız son hamle yapıldığı ANDA yazılır; geçiş gösterisi bitince motorun kendi akışı (onComplete) sıradaki bölümü açar.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir
try {
    if ((!window.HeceMotor || !window.OyunGorsel || !window.OyunOku) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'hece-birlestirme');
        location.replace(location.pathname + '?oyun=hece-birlestirme');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global HeceMotor, OyunGorsel, OyunOku */

const HeceBirlestirme = (() => {
    const id = 'hece-birlestirme', M = HeceMotor;
    const levels = M.BOLUMLER.map((b) => ({ ad: b.ad, tur: b.turlar.length }));
    const AZ = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const RESIMSIZ_BEKLE = 8000;      // inmeyen resim sayfası en çok 8 saniyede bir yeniden istenir
    const TITREME = 24;               // parmak en çok bu kadar kaydıysa sürükleme değil dokunuştur (px)
    const YAKALA = 48;                // sürüklenen tahta (ya da parmak) boş yere bu kadar yakınsa oturur
    const UCUS = 300, BAS = 460, KAYMA = 950;
    const TAHTA = 84 / 120;           // tahta yüzünün boyu / eni
    // Resim ölçüleri (tools/blender/oyunlar/hece-birlestirme.py): [en, boy, dayanak x, y]
    const KARE = { tahta: [128, 102, 64, 56], tabela: [230, 236, 115, 122], direk: [40, 140, 20, 112], kiyi_sol: [700, 230, 650, 130], kiyi_sag: [700, 230, 50, 130], arka: [1500, 230, 750, 150], sogut: [330, 330, 150, 316], dal: [230, 190, 14, 16], saz: [110, 170, 55, 156], nilufer: [160, 74, 80, 36], nilufer_c: [166, 88, 74, 58] };
    const POZLAR = ['bekle', 'kirp', 'yuru_0', 'yuru_1', 'yuru_2', 'yuru_3', 'zipla', 'sevin', 'dusun'];
    const KR = [128, 128, 62, 118];

    let G = null, sayfaHata = {};
    let kap, el, O, cb, bolum, zaman = [], dinleyen = [], gozcu = null;
    let kilit, suruk, basilan, yolda, ada, kirpiYer, pozNo = 0, bosta = 0, ipucuNo = -1, elAnim = null, elYolu = null, gosteriNo = 0, sozNo = 0, Y = null;

    const later = (f, ms) => { const t = setTimeout(() => { zaman = zaman.filter((x) => x !== t); f(); }, ms); zaman.push(t); return t; };
    const vazgec = (t) => { clearTimeout(t); zaman = zaman.filter((x) => x !== t); };
    const dinle = (hedef, tur, f, ayar) => { hedef.addEventListener(tur, f, ayar); dinleyen.push(() => hedef.removeEventListener(tur, f, ayar)); };
    const h = (etiket, sinif, ust, yazi) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; if (ust) ust.appendChild(e); if (etiket === 'button') e.type = 'button'; return e; };
    const hepsi = (s) => [...kap.querySelectorAll(s)];
    const ses = (ad) => { if (typeof AudioManager !== 'undefined') AudioManager.play(ad); };
    const say = (metin) => { sozNo++; if (window.OyunOku) OyunOku.soyle(metin); };
    // Bir kerelik hareketler: yenisi başlarken eskisi silinir. Üst üste kalan iki sınıftan CSS'te sonra gelen kazanır, öteki hiç görünmez
    const ANLIK = ['hece', 'hop', 'salla', 'secildi', 'yuz', 'otur', 'bas', 'dalgalan', 'kon', 'sevin'];
    const ziplat = (e, sinif) => { if (!e) return; e.classList.remove(...ANLIK); void e.offsetWidth; e.classList.add(sinif); };
    const yer = (e, x, y, w, b) => { e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.width = w + 'px'; e.style.height = b + 'px'; };
    // Resmi dayanağından (x, y) noktasına koyar; k: çizim birimi başına px
    const koy = (e, ad, x, y, k) => { const q = KARE[ad]; yer(e, x - q[2] * k, y - q[3] * k, q[0] * k, q[1] * k); };

    // ------------------------------------------------------------ resimler
    function sayfa(ad) {
        if (Date.now() < (sayfaHata[ad] || 0)) return Promise.reject(new Error('bekle'));
        return G.yukle(ad).catch((e) => { sayfaHata[ad] = Date.now() + RESIMSIZ_BEKLE; throw e; });
    }
    // Paketteki parça kendi <canvas>'ında; resim inmezse .duz sınıfıyla CSS'teki sade biçimi kalır (oyun yine oynanır)
    function resim(ad, sinif, ust) {
        const c = h('canvas', 'hb-r duz ' + (sinif || ''), ust), p = G && window.OYUN_GORSEL[id].kare[ad], q = /^kirpi_/.test(ad) ? KR : KARE[ad];
        c.setAttribute('aria-hidden', 'true');
        c.dataset.r = ad;
        if (!p) return c;
        const k = p[3] / p[7];
        c.width = q ? Math.round(q[0] * k) : p[3]; c.height = q ? Math.round(q[1] * k) : p[4];
        sayfa(p[0]).then((r) => {
            c.getContext('2d').drawImage(r, p[1], p[2], p[3], p[4], q ? (q[2] + p[5]) * k : 0, q ? (q[3] + p[6]) * k : 0, p[3], p[4]);
            c.classList.remove('duz');
        }, () => {});
        return c;
    }
    function dosya(ad, sinif, ust) {
        const i = h('img', 'hb-r duz ' + (sinif || ''), ust);
        i.alt = ''; i.draggable = false; i.dataset.r = ad;
        if (G) { i.onload = () => i.classList.remove('duz'); i.src = OyunGorsel.yol(id, ad); }
        return i;
    }

    // ------------------------------------------------------------ sahnenin sabit parçaları
    function sahneKur(alan) {
        kap = h('div', 'hb-kap', alan);
        kap.tabIndex = -1;
        kap.setAttribute('role', 'group');
        kap.setAttribute('aria-label', 'Hece Köprüsü');
        kap.dataset.tip = O.B.tip;
        el = {};
        el.bulutlar = [0, 1, 2].map((i) => resim('bulut', 'hb-bulut b' + i, kap));
        el.arka = dosya('arka', 'hb-arka', kap);
        el.suArka = h('div', 'hb-su', kap);
        el.dunya = h('div', 'hb-dunya', kap);
        el.suOn = h('div', 'hb-su hb-suon', kap);
        h('div', 'hb-dalga d0', el.suOn); h('div', 'hb-dalga d1', el.suOn); h('div', 'hb-dalga d2', el.suOn);
        el.suSus = [resim('nilufer_c', 'hb-sus', kap), resim('nilufer_c', 'hb-sus', kap), resim('saz', 'hb-saz', kap), resim('saz', 'hb-saz', kap)];
        el.dal = [resim('dal', 'hb-dal', kap), resim('dal', 'hb-dal ters', kap)];
        // Tabela: sözcüğün resmi; dokununca resim hece hece zıplar
        el.tabela = h('button', 'hb-tabela', kap);
        el.tabela.dataset.is = 'r';
        el.ipler = [h('i', 'hb-ip', el.tabela), h('i', 'hb-ip', el.tabela)];
        resim('tabela', 'hb-levha', el.tabela);
        el.resim = h('span', 'hb-resim', el.tabela);
        el.ad = h('span', 'hb-ad', el.tabela);
        el.nokta = h('span', 'hb-nokta', el.tabela);
        if (window.OyunOku) { el.dinle = OyunOku.dugme(() => { sozNo++; return yonerge(); }, 'hb-dinle'); kap.appendChild(el.dinle); }
        el.ilerle = h('div', 'hb-ilerle', kap);
        el.ilerle.setAttribute('role', 'img');
        O.liste.forEach(() => h('span', 'hb-boncuk', el.ilerle));
        // Kirpi
        el.kirpi = h('div', 'hb-kirpi', kap);
        el.kic = h('div', 'hb-kic', el.kirpi);
        el.pozlar = {};
        POZLAR.forEach((p) => { el.pozlar[p] = resim('kirpi_' + p, 'hb-poz', el.kic); });
        el.tepsi = h('div', 'hb-tepsi', kap);
        el.ust = h('div', 'hb-ust', kap);
        el.el = resim('el', 'hb-el', el.ust);
        el.el.hidden = true;
        el.durum = h('div', '', h('div', 'hb-gizli', kap));
        el.durum.setAttribute('role', 'status');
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
        // Dinle düğmesi ses listesi gelince sonradan görünür: yer yeniden ölçülür
        if (el.dinle && window.MutationObserver) { const g = new MutationObserver(yerlestir); g.observe(el.dinle, { attributes: true, attributeFilter: ['hidden'] }); dinleyen.push(() => g.disconnect()); }
        kirp();
    }

    // ------------------------------------------------------------ yerleşim: bütün yerler buradan
    // n tahtayı w × y alana en büyük enle dizer
    function dizilim(n, w, y, ust, ara) {
        let en = { b: 0, k: n };
        for (let s = 1; s <= n; s++) {
            const k = Math.ceil(n / s), b = Math.min((w - ara * (k - 1)) / k, (y - ara * (s - 1)) / s / TAHTA, ust);
            if (b > en.b + 0.5) en = { b, k, s };
        }
        return en;
    }
    const hepsinden = (sec, L) => Math[sec](...O.liste.map(L));

    function yerlestir() {
        if (!kap || !O) return;
        const W = kap.clientWidth, H = kap.clientHeight;
        if (!W || !H) return;
        const st = getComputedStyle(kap), sol = parseFloat(st.getPropertyValue('--sol')) || 0, sag = parseFloat(st.getPropertyValue('--sag')) || 0;
        const basik = H < 430 && W > H * 1.25, dik = !basik && W / H < 1.1, sayma = O.B.tip === 'say';
        // Tabelanın, kıyının ve suyun yeri bölüm boyunca değişmez (en kısa sözcüğün büyük tahtasına göre yer ayrılır);
        // köprünün eni o turun hece sayısına göredir: kısa sözcükte tahta büyür, uzun sözcük dar ekrana sığar
        const N = sayma ? 4 : hepsinden('min', (s) => s.h.length), m = sayma ? 4 : hepsinden('max', (s) => s.tahtalar.length), n = sayma ? 4 : O.soru.h.length;
        const kenar = Math.max(6, sol, sag);
        let T, tx, ty, kh, sw, shE, yol, cx, tepsi, ilX, ilY, ilW, satir;
        const dn = basik ? 46 : Math.max(48, Math.min(112, H * 0.085));                  // dinle düğmesi: tabelanın yanında, üstüne binmez
        const ilB = basik ? 26 : Math.min(dik ? 40 : 66, H * 0.056);
        if (basik) {
            T = Math.min(H * 0.55, W * 0.27, 230);
            const th = Math.max(58, Math.min(H * 0.27, 104));
            tepsi = { x: kenar, y: H - th - 6, w: W - 2 * kenar, h: th };
            kh = Math.min(H * 0.30, 118);
            const x0 = kenar + T + kh * 0.86 + 6, x1 = W - Math.max(kenar + 26, W * 0.07);
            sw = Math.min((x1 - x0) / Math.max(n, 2), (H - th - kh - ilB - 22) / TAHTA, 170);
            cx = x0 + Math.max(n * sw, (x1 - x0) * 0.98) / 2;
            shE = sw * TAHTA;
            yol = tepsi.y - 8 - shE;
            tx = kenar + 4; ty = 2;
            ilX = tx + T + 62; ilY = 5; ilW = W - ilX - kenar - 4;
        } else {
            satir = dik ? (m <= 2 ? 1 : Math.ceil(m / 3)) : 1;
            const ust = ilB + 10, alt = dik ? 14 : 16;
            kh = dik ? Math.max(54, Math.min(H * 0.135, W * 0.215)) : Math.min(H * 0.175, 260);
            const payL = dik ? Math.max(kenar, 4) + kh * 0.84 : W * 0.17, payR = dik ? Math.max(kenar, 4) + kh * 0.56 : W * 0.17;
            const enBuyuk = (k) => Math.min((W - payL - payR) / Math.max(k, dik ? 2 : 3), H * (dik ? 0.17 : 0.18) / TAHTA, dik ? W * 0.36 : 1e9);
            sw = enBuyuk(n); shE = enBuyuk(N) * TAHTA;
            const ara = Math.max(10, H * 0.022);
            // Tepsi: satır başına en az 62 px; kalan boy tabela ile tepsi arasında paylaşılır
            const enaz = satir * 64 + (satir - 1) * 10;
            let th = Math.max(enaz, H * (dik ? 0.13 * satir + 0.02 : 0.175));
            T = Math.min(H - ust - kh - shE - ara - th - alt, dik ? W - 2 * (kenar + dn + 2) : W * 0.4, H * 0.36);
            const bos = H - ust - T - kh - shE - ara - th - alt;
            if (bos > 0) th = Math.min(th + bos * 0.55, dik ? satir * W * 0.42 * TAHTA + (satir - 1) * 14 : H * 0.23);
            const kalan = Math.max(0, H - ust - T - kh - shE - ara - th - alt);
            tepsi = { x: kenar, y: H - alt - th - kalan * 0.35, w: W - 2 * kenar, h: th };
            yol = tepsi.y - ara - kalan * 0.35 - shE;
            cx = payL + (W - payL - payR) / 2; tx = (W - T) / 2; ty = ust + kalan * 0.3;
            ilX = kenar + 4; ilY = 6; ilW = W - 2 * kenar - 8;
        }
        const sh = sw * TAHTA, kb = Math.max(shE / 82, basik ? 0.5 : dik ? 0.62 : H / 760), bas0 = cx - n * sw / 2, son = cx + n * sw / 2;
        const ufuk = yol - 115 * kb, suY = yol + Math.max(shE * (sayma ? 1.12 : 0.98), 84 * kb);
        Y = { W, H, sw, sh, yol, kb, bas0, son, kh, n, sol0: Math.max(bas0 - kh * 0.62, kh * 0.44), sag0: Math.min(son + kh * 0.55, W - kh * 0.40), basik, dik, suY };
        kap.dataset.bicim = basik ? 'basik' : dik ? 'dik' : 'yan';
        kap.style.setProperty('--ufuk', ufuk + 'px');
        kap.style.setProperty('--suy', suY + 'px');
        kap.style.setProperty('--sw', sw.toFixed(1) + 'px');

        const ka = Math.max(W * 1.12 / KARE.arka[0], kb * 0.8);
        koy(el.arka, 'arka', W / 2, ufuk + 30 * ka, ka);
        if (ada) adaYerlestir(ada);
        // Tabela
        yer(el.tabela, tx, ty, T, T);
        el.tabela.style.setProperty('--t', T.toFixed(1) + 'px');
        el.ipler.forEach((i) => { i.style.height = Math.max(0, ty + T * 0.05) + 'px'; });
        if (el.dinle) {
            const d = dn, dx = Math.min(tx + T + (basik ? 8 : 12), W - kenar - d);
            yer(el.dinle, dx, basik ? ty + 3 : ty + T - d - T * 0.05, d, d);
        }
        // İlerleme ipi
        const bn = O.liste.length, bb = Math.min(ilB, (ilW - 8) / bn - 6), ipW = basik ? bn * (bb + 6) + 6 : Math.min(ilW, bn * (bb + (dik ? 8 : 16)) + 20);
        yer(el.ilerle, basik ? ilX + (ilW - ipW) / 2 : (W - ipW) / 2, ilY, ipW, bb + 4);
        el.ilerle.style.setProperty('--b', bb.toFixed(1) + 'px');
        // Tepsi
        const q = O.soru.tip === 'say' ? 4 : O.soru.tahtalar.length, ara = basik ? 8 : dik ? 13 : 22;
        const d = dizilim(q, tepsi.w - 8, tepsi.h, basik ? 150 : dik ? W * 0.42 : tepsi.h / TAHTA, ara);
        const tc = Math.ceil(d.k * d.b + (d.k - 1) * ara + 1);
        yer(el.tepsi, tepsi.x + (tepsi.w - tc) / 2, tepsi.y, tc, tepsi.h);
        el.tepsi.style.setProperty('--tw', Math.floor(d.b * 10) / 10 + 'px');
        el.tepsi.style.setProperty('--ara', ara + 'px');
        // Kirpi
        const k = kh / 98;
        el.kirpi.style.width = KR[0] * k + 'px'; el.kirpi.style.height = KR[1] * k + 'px';
        el.kirpi.style.marginLeft = -KR[2] * k + 'px'; el.kirpi.style.marginTop = -KR[3] * k + 'px';
        kirpiKoy();
        // Süsler: suda nilüfer ve saz, yukarıda söğüt dalı (dar ekranda ağacın yerini tutar)
        const ks = Math.max(0.5, kb * 0.8), su = H - suY;
        el.suSus.forEach((e) => { e.hidden = false; });
        koy(el.suSus[0], 'nilufer_c', W * (dik ? 0.06 : 0.045), suY + su * (dik ? 0.93 : 0.86), ks);
        koy(el.suSus[1], 'nilufer_c', W * 0.965, suY + su * (dik ? 0.97 : 0.52), ks * 0.85);
        koy(el.suSus[2], 'saz', W * 0.985, H + 6, ks * 1.05);
        koy(el.suSus[3], 'saz', W * 0.012, H + 10, ks * 1.15);
        el.suSus[0].hidden = el.suSus[1].hidden = basik;
        const kd = dik ? W / 640 + 0.12 : basik ? 0.42 : H / 620;
        koy(el.dal[0], 'dal', -4, -6, kd); koy(el.dal[1], 'dal', W - 226 * kd, -6, kd);
        el.dal[0].hidden = basik || !dik; el.dal[1].hidden = basik && W < 700;
        elYenile();
    }

    // ------------------------------------------------------------ ada: iki kıyı + aradaki köprü (tur değişince kayar)
    function adaKur() {
        const a = { kok: h('div', 'hb-ada', el.dunya), n: Y ? Y.n : 0, yuva: [], tahta: [] }, s = O.soru;
        a.sol = dosya('kiyi_sol', 'hb-kiyi sol', a.kok);
        a.sag = dosya('kiyi_sag', 'hb-kiyi sag', a.kok);
        a.sogut = resim('sogut', 'hb-sogut', a.kok);
        a.ip = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        a.ip.setAttribute('class', 'hb-halat'); a.ip.setAttribute('aria-hidden', 'true');
        a.kok.appendChild(a.ip);
        a.direk = [resim('direk', 'hb-direk', a.kok), resim('direk', 'hb-direk', a.kok)];
        a.kutu = h('div', 'hb-kopru', a.kok);
        if (s.tip === 'kopru') s.h.forEach((_, i) => { const y = h('span', 'hb-yuva', a.kutu); y.dataset.y = i; a.yuva.push(y); });
        a.soru = s;
        return a;
    }
    function adaYerlestir(a) {
        const { W, H, sw, sh, yol, kb, bas0, son } = Y;
        koy(a.sol, 'kiyi_sol', bas0 + 1, yol, kb); koy(a.sag, 'kiyi_sag', son - 1, yol, kb);
        // Ekranın kenarına yetmeyen kıyı büyümez, dışarı doğru uzar
        const acik = bas0 - KARE.kiyi_sol[2] * kb;
        if (acik > 0) { a.sol.style.left = '0px'; a.sol.style.width = bas0 + 50 * kb + 'px'; a.sag.style.width = W - son + 52 * kb + 'px'; }
        koy(a.sogut, 'sogut', Math.min(bas0 * 0.42, bas0 - 190 * kb), yol - 52 * kb, Math.min(kb * 1.12, H / 620, (yol - 46 * kb) / 300));
        a.sogut.hidden = Y.basik || Y.dik || bas0 < 190 * kb;
        const dk = kb * 0.86;
        koy(a.direk[0], 'direk', bas0 - 9 * kb, yol + 3 * kb, dk); koy(a.direk[1], 'direk', son + 9 * kb, yol + 3 * kb, dk);
        // Halat: iki direğin tepesinden sarkar, tahtaları tutar
        const y0 = yol - 70 * dk, x0 = bas0 - 9 * kb, x1 = son + 9 * kb, egri = Math.min(sh * 0.34, 34 * kb), sayma = a.soru.tip === 'say';
        a.ip.setAttribute('viewBox', `0 0 ${W} ${H}`);
        const P = (t) => [x0 + (x1 - x0) * t, y0 + egri * 4 * t * (1 - t)];
        let d = `M${x0} ${y0}Q${(x0 + x1) / 2} ${y0 + egri * 2} ${x1} ${y0}`;
        if (!sayma) for (let i = 0; i <= a.yuva.length; i++) { const t = (bas0 + sw * i - x0) / (x1 - x0), p = P(t); d += `M${p[0]} ${p[1]}V${yol + sh * 0.2}`; }
        a.ip.innerHTML = `<path class="g" d="${d}"/><path d="${d}"/>`;
        a.ip.style.display = sayma ? 'none' : '';
        a.direk.forEach((e) => { e.hidden = sayma; });
        a.yuva.forEach((e, i) => yer(e, bas0 + sw * i, yol, sw, sh));
        a.tahta.forEach((e, i) => { if (e) tahtaYeri(e, i); });
        yaprakYerlestir(a);
    }
    // Konmuş tahta: yazısının boyu da yerin enine bağlıdır (--tw), ekran dönünce ikisi birlikte yenilenir
    function tahtaYeri(e, i) { yer(e, Y.bas0 + Y.sw * i, Y.yol, Y.sw, Y.sh); e.style.setProperty('--tw', Y.sw.toFixed(1) + 'px'); }
    // 4. bölüm: yapraklar derenin enine eşit aralıkla dizilir (dere hep aynı ende: eni sayıyı ele vermez)
    function yaprakYerlestir(a) {
        const L = a.yaprak || [], { sw, sh, bas0, son, yol } = Y, n = L.length, ad = (son - bas0) / Math.max(n, 1), b = Math.min(ad * 0.96, sw * 1.12);
        L.forEach((e, i) => { const x = bas0 + ad * (i + 0.5); e.dataset.x = x; yer(e, x - b / 2, yol + sh * 0.2, b, b * 74 / 160); e.style.setProperty('--h', b.toFixed(1) + 'px'); });
    }
    const yaprakY = () => Y.yol + Y.sh * 0.2 + Math.min((Y.son - Y.bas0) / Math.max(1, (ada.yaprak || []).length) * 0.96, Y.sw * 1.12) * 74 / 160 * 0.5;

    // ------------------------------------------------------------ Kirpi
    function poz(ad, sure) {
        const n = ++pozNo;
        el.kirpi.dataset.poz = ad;
        POZLAR.forEach((p) => el.pozlar[p].classList.toggle('acik', p === ad));
        if (sure) later(() => { if (n === pozNo) poz('bekle'); }, sure);
    }
    function kirp() {                                              // beklerken göz kırpar
        later(() => { if (el.kirpi.dataset.poz === 'bekle') poz('kirp', 140); kirp(); }, 2600 + Math.random() * 2600);
    }
    // kirpiYer: 'sol' | 'sag' | { i } (kaçıncı tahta / yaprak)
    function kirpiNokta() {
        if (kirpiYer === 'sol') return [Y.sol0, Y.yol + 6 * Y.kb];
        if (kirpiYer === 'sag') return [Y.sag0, Y.yol + 6 * Y.kb];
        const L = ada.yaprak;
        if (O.soru.tip === 'say') return [L && L[kirpiYer.i] ? +L[kirpiYer.i].dataset.x : Y.sol0, yaprakY()];
        return [Y.bas0 + Y.sw * (kirpiYer.i + 0.5), Y.yol + 2];
    }
    function kirpiKoy() { const [x, y] = kirpiNokta(); el.kirpi.style.transform = `translate(${x}px, ${y}px)`; el.kirpi.dataset.x = x; el.kirpi.dataset.y = y; }
    function zipla(yeni, sure, bitince) {
        const x0 = +el.kirpi.dataset.x, y0 = +el.kirpi.dataset.y;
        kirpiYer = yeni;
        kirpiKoy();
        const x1 = +el.kirpi.dataset.x, y1 = +el.kirpi.dataset.y;
        poz('zipla');
        if (!AZ() && el.kirpi.animate) {
            const t = Math.min(Y.kh * 0.4, 24 + Math.abs(x1 - x0) * 0.28), D = (x, y) => `translate(${x}px, ${y}px)`;
            el.kirpi.animate([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => ({ transform: D(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - t * 4 * u * (1 - u)) })), { duration: sure * 0.74, easing: 'linear' });
        }
        later(() => { poz('bekle'); ziplat(el.kic, 'kon'); if (bitince) bitince(); }, sure * 0.74);
    }

    // ------------------------------------------------------------ turu kur
    const yonerge = () => (O.soru.tip === 'say' ? `${O.soru.soz}. Kaç hece?` : O.i === 0 ? `${O.soru.soz}. Heceleri sırayla köprüye koy.` : O.soru.soz);
    function turKur(ilk) {
        const s = O.soru;
        kilit = false; suruk = new Map(); basilan = null; yolda = new Set(); gosteriNo++;
        elGizle();
        el.tepsi.textContent = '';
        el.resim.textContent = ''; el.nokta.textContent = ''; el.nokta.className = 'hb-nokta';
        const c = resim('s_' + s.ad, 'hb-s', el.resim), p = G && window.OYUN_GORSEL[id].kare['s_' + s.ad];
        c.classList.add('gel');
        el.ad.textContent = s.tip === 'say' ? s.soz : '';
        // Resim gecikirse ya da hiç inmezse sözcük yazıyla görünür, resim gelince silinir
        if (s.tip !== 'say') {
            const yaz = (metin) => { if (O && O.soru === s && el.ad) el.ad.textContent = metin; };
            later(() => { if (c.classList.contains('duz')) yaz(s.soz); }, 700);
            if (p) sayfa(p[0]).then(() => yaz(''), () => yaz(s.soz));
        }
        el.tabela.setAttribute('aria-label', 'Resim: ' + s.soz);
        const eski = ada;
        kirpiYer = 'sol';
        ada = adaKur();
        if (s.tip === 'say') s.secenek.forEach((n, i) => sayiDugme(n, i)); else s.tahtalar.forEach((x, i) => tahtaDugme(x, i));
        const x0 = eski ? +el.kirpi.dataset.x : 0;
        yerlestir();
        if (eski) kaydir(eski, x0);
        siradaGoster();
        if (kap.dataset.giris === 'tus') ilkOdak();
        el.durum.textContent = yonerge();
        const sn = sozNo;                                            // çocuk daha önce davrandıysa kendi hecesi kesilmez
        later(() => { if (sn === sozNo) say(yonerge()); }, ilk ? 250 : 500);
        // 4. bölümün ilk turu: resim hece hece zıplar, sayaç noktaları yanar; ardından el gösterir.
        // Sessiz oynar (yönerge okunuyordur); çocuk bu arada sayı seçtiyse ya da resme kendi dokunduysa hiç başlamaz
        const no = gosteriNo, hn = heceleNo;
        if (s.tip === 'say' && ilk) { later(() => { if (no === gosteriNo && hn === heceleNo) hecele(); }, 900); bosSay(900 + s.h.length * BAS + 1300); } else bosSay(ilk ? 900 : 9000);
    }
    function levhaYaz(b, yazi) { resim('tahta', 'hb-tahtar', b); return h('span', 'hb-hece', b, yazi); }
    function tahtaDugme(x, i) {
        const b = h('button', 'hb-tahta', el.tepsi);
        b.dataset.is = 't'; b.dataset.no = i; b.style.setProperty('--i', i);
        b.setAttribute('aria-label', 'Hece: ' + x);
        const ic = h('span', 'hb-tic', b);
        levhaYaz(ic, x);
    }
    function sayiDugme(n, i) {
        const b = h('button', 'hb-tahta sayi', el.tepsi);
        b.dataset.is = 'n'; b.dataset.no = n; b.style.setProperty('--i', i);
        b.setAttribute('aria-label', n + ' hece');
        const ic = h('span', 'hb-tic', b);
        levhaYaz(ic, String(n));
        const d = h('span', 'hb-pul', ic);
        for (let k = 0; k < n; k++) h('i', '', d);
    }
    // Eski kıyı sola kayar, yenisi sağdan gelir; Kirpi olduğu yerde yürür
    function kaydir(eski, x0) {
        const git = eski.kok, W = Y.W;
        if (AZ() || !git.animate) { git.classList.add('soldu'); ada.kok.classList.add('gelsin'); later(() => git.remove(), 320); return; }
        const e = 'cubic-bezier(.55, .05, .35, 1)', s = KAYMA;
        kilit = true;
        git.animate([{ transform: 'none' }, { transform: `translateX(${-W}px)` }], { duration: s, easing: e, fill: 'forwards' });
        ada.kok.animate([{ transform: `translateX(${W}px)` }, { transform: 'none' }], { duration: s, easing: e });
        const x1 = +el.kirpi.dataset.x, y = +el.kirpi.dataset.y;
        el.kirpi.animate([{ transform: `translate(${x0}px, ${y}px)` }, { transform: `translate(${x1}px, ${y}px)` }], { duration: s, easing: e });
        let k = 0;
        const adim = () => { if (k * 105 >= s - 60) { poz('bekle'); return; } poz('yuru_' + (k++ % 4)); later(adim, 105); };
        adim();
        el.arka.style.setProperty('--kay', -(O.i * 1.4) + '%');
        later(() => { git.remove(); }, s);
        later(() => { kilit = false; }, s * 0.55);                  // çocuk kaymanın bitmesini beklemeden dokunabilir
    }

    const dugme = (is, no) => kap.querySelector(`.hb-tepsi [data-is="${is}"][data-no="${no}"]`);
    function siradaGoster() {
        const s = O.soru, y = s.tip === 'kopru' ? O.siradaki() : -1, S = O.sonuk();
        ada.yuva.forEach((e, i) => { e.classList.toggle('sirada', i === y); e.classList.toggle('dolu', s.yer[i] !== -1); });
        hepsi('.hb-tepsi [data-is]').forEach((b) => b.classList.toggle('sonuk', S.includes(+b.dataset.no)));
    }
    function parlat(no) {
        hepsi('.hb-tepsi .parla').forEach((b) => b.classList.remove('parla'));
        const b = no > -1 && dugme(O.soru.tip === 'say' ? 'n' : 't', no);
        if (b) b.classList.add('parla');
    }

    // ------------------------------------------------------------ giriş: her parmak ayrı izlenir
    function bas(e) {
        kap.dataset.giris = 'isaret';
        if (e.button > 0) return;
        elGizle(); bosSay();
        const b = e.target.closest && e.target.closest('[data-is]');
        if (!b || !kap.contains(b)) return;
        basilan = { b, an: Date.now() };
        if (b.dataset.is === 't') { tut(b, e); return; }
        eylem(b);
    }
    // Klavye ve ekran okuyucu: tık, işaretçi olmadan gelir
    function tikla(e) {
        const b = e.target.closest('[data-is]');
        if (!b) return;
        if (e.detail !== 0 && basilan && basilan.b === b) { basilan = null; return; }
        elGizle(); bosSay();
        eylem(b);
    }
    function eylem(b) {
        const no = +b.dataset.no;
        if (b.dataset.is === 'r') { hecele(true); return; }
        if (b.dataset.is === 't') { if (!kilit && !yolda.has(no)) { say(O.soru.tahtalar[no]); tahtaKoy(no); } } else sayiSec(no);
    }
    function tut(b, e) {
        const t = +b.dataset.no;
        if (kilit || yolda.has(t) || O.soru.yer.includes(t) || [...suruk.values()].some((x) => x.t === t)) return;
        ses('tap'); say(O.soru.tahtalar[t]);
        suruk.set(e.pointerId, { t, b, x: e.clientX, y: e.clientY, m: merkez(b), kaydi: false, enuzak: 0 });
        b.classList.add('tutuldu');
    }
    function kay(e) {
        const t = suruk && suruk.get(e.pointerId);
        if (!t) return;
        const dx = e.clientX - t.x, dy = e.clientY - t.y;
        t.enuzak = Math.max(t.enuzak, Math.hypot(dx, dy));
        if (!t.kaydi && t.enuzak < 9) return;
        t.kaydi = true;
        t.b.classList.add('surukle');
        t.b.style.transform = `translate(${dx}px, ${dy}px)`;
        const y = yakinYuva(e, t);
        ada.yuva.forEach((q, i) => q.classList.toggle('ustunde', i === y));
    }
    // En yakın boş yer; payın içinde doğru olan da varsa çocuğun niyeti odur
    function yakinYuva(e, t) {
        const k = kap.getBoundingClientRect(), P = [[e.clientX - k.left, e.clientY - k.top], [t.m.x + e.clientX - t.x, t.m.y + e.clientY - t.y]], s = O.soru;
        const L = s.h.map((_, i) => i).filter((i) => s.yer[i] === -1).map((i) => {
            const x0 = Y.bas0 + Y.sw * i, x1 = x0 + Y.sw, y0 = Y.yol, y1 = Y.yol + Y.sh;
            const u = Math.min(...P.map(([x, y]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)))), orta = Math.min(...P.map(([x, y]) => Math.hypot((x0 + x1) / 2 - x, (y0 + y1) / 2 - y)));
            return { i, u, orta };
        }).filter((q) => q.u < YAKALA).sort((a, b) => a.u - b.u || a.orta - b.orta);
        if (!L.length) return -1;
        const dogru = L.find((q) => s.h[q.i] === s.tahtalar[t.t] && q.u - L[0].u < 24 && q.orta - L[0].orta < Y.sw * 0.3);
        return (dogru || L[0]).i;
    }
    function birak(e) {
        const t = suruk && suruk.get(e.pointerId);
        if (!t) return;
        suruk.delete(e.pointerId);
        const dokunus = e.type === 'pointerup' && t.enuzak < TITREME, y = e.type === 'pointerup' && !dokunus ? yakinYuva(e, t) : -1;
        ada.yuva.forEach((q) => q.classList.remove('ustunde'));
        const bas0 = merkez(t.b.querySelector('.hb-tic'));
        t.b.classList.remove('tutuldu', 'surukle');
        t.b.style.transform = '';
        if (kilit) return;
        if (dokunus) tahtaKoy(t.t, undefined, bas0); else if (y > -1) tahtaKoy(t.t, y, bas0); else if (t.kaydi) geriDon(t.b, bas0);
    }
    // Boşa bırakılan tahta yerine süzülür (yanlış sayılmaz)
    function geriDon(b, a) {
        const m = merkez(b.querySelector('.hb-tic'));
        if (!AZ() && b.animate) b.animate([{ transform: `translate(${a.x - m.x}px, ${a.y - m.y}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }

    const OKLAR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const odaklar = () => hepsi('.hb-tepsi [data-is], .hb-tabela').filter((b) => !b.classList.contains('gitti'));
    const ilkOdak = () => { const b = odaklar().find((x) => x.dataset.is !== 'r' && !x.classList.contains('sonuk')) || el.tabela; if (b) b.focus({ preventScroll: true }); };
    function tus(e) {
        if (e.key === 'Tab' || OKLAR[e.key] || e.key === 'Enter' || e.key === ' ') { kap.dataset.giris = 'tus'; bosSay(); }
        const simdi = document.activeElement, y = OKLAR[e.key];
        if ((e.key === 'Enter' || e.key === ' ') && simdi === kap) { e.preventDefault(); ilkOdak(); return; }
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
    const odakKaydir = () => { if (kap.dataset.giris === 'tus') ilkOdak(); };

    // ------------------------------------------------------------ hamleler
    function bildir(r) {
        if (r.say === 'dogru') cb.onCorrect(); else if (r.say === 'yanlis') cb.onWrong(); else ses(r.sonuc === 'dogru' ? 'flip' : 'pop');
        if (r.turBitti) {
            kilit = true;
            vazgec(bosta);
            // Son tur: yıldız gösteriden ÖNCE yazılır; çocuk kutlama sürerken çıkarsa yitirmez (aynı yıldız ikinci kez jeton vermez)
            if (O.i === O.liste.length - 1) Progress.setLevelStars(id, bolum, O.yildiz());
        }
    }

    function tahtaKoy(t, y, bas0) {
        const b = dugme('t', t), a = bas0 || merkez(b.querySelector('.hb-tic')), r = O.dene({ t, y });
        if (r.sonuc === 'yok') { ziplat(b, 'salla'); return; }
        bildir(r);
        const yuva = ada.yuva[r.y], bu = ada, no = gosteriNo;
        yolda.add(t);
        b.classList.remove('parla');
        b.classList.add('gitti'); b.tabIndex = -1;
        const c = h('span', 'hb-tic hb-ucan', el.ust);
        c.style.setProperty('--tw', b.offsetWidth + 'px');
        c.style.width = b.offsetWidth + 'px'; c.style.height = b.offsetHeight + 'px';
        levhaYaz(c, O.soru.tahtalar[t]);
        const q = merkez(yuva), k = q.w / a.w;
        if (r.sonuc === 'dogru') {
            parlat(-1);
            siradaGoster();
            ucus(c, a, q, k, UCUS, () => {
                c.remove();
                if (!kap || !bu.kok.isConnected) return;
                const p = h('span', 'hb-tic hb-konan', bu.kutu);
                levhaYaz(p, bu.soru.h[r.y]);
                bu.tahta[r.y] = p;
                tahtaYeri(p, r.y);
                ziplat(p, 'otur');
                halka(q.x, q.y + q.h * 0.62, 'ince');
                yolda.delete(t);
                if (r.turBitti && no === gosteriNo) later(gec, 420);
            });
            if (!r.turBitti) odakKaydir();
            return;
        }
        // Yanlış: yere gelir, sallanır, suya düşer, yüzerek geri döner
        poz('dusun', 1300);
        ucus(c, a, q, k, UCUS, () => {
            c.classList.add('titre');
            later(() => {
                const su = { x: q.x, y: Math.min(Y.H - 10, Y.suY + (Y.H - Y.suY) * 0.18) };
                dusur(c, q, su, k, () => {
                    c.remove();
                    if (!kap || no !== gosteriNo) return;
                    b.classList.remove('gitti'); b.tabIndex = 0;
                    ziplat(b, 'yuz');
                    yolda.delete(t);
                    siradaGoster();
                    if (r.parla > -1) parlat(r.parla);
                    odakKaydir();
                });
            }, AZ() ? 200 : 300);
        });
        if (r.parla > -1 && r.parla !== t) later(() => { if (no === gosteriNo && !O.soru.bitti) parlat(O.dogru()); }, 700);
    }
    // İşaretçiden yuvaya yay çizen uçuş
    function ucus(e, a, b, k, sure, bitince) {
        e.style.left = a.x + 'px'; e.style.top = a.y + 'px';
        const S = (x, y, o) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${o})`, dx = b.x - a.x, dy = b.y - a.y, o0 = a.w / e.offsetWidth, o1 = b.w / e.offsetWidth;
        e.style.transform = S(dx, dy, o1);
        if (!AZ() && e.animate) {
            const t = Math.min(60, Math.hypot(dx, dy) * 0.14);
            e.animate([0, 0.25, 0.5, 0.75, 1].map((u) => ({ transform: S(dx * u, dy * u - t * 4 * u * (1 - u), o0 + (o1 - o0) * u) })), { duration: sure, easing: 'cubic-bezier(0.45, 0.05, 0.35, 1)' });
            later(bitince, sure);
        } else later(bitince, 60);
    }
    function dusur(e, a, b, k, bitince) {
        const o = a.w / e.offsetWidth, dy = b.y - a.y;
        if (AZ() || !e.animate) { bitince(); return; }
        const x = parseFloat(e.style.left), y = parseFloat(e.style.top), T = (yy, d, s) => `translate(-50%, -50%) translate(${a.x - x}px, ${a.y - y + yy}px) rotate(${d}deg) scale(${s})`;
        e.animate([{ transform: T(0, 0, o), opacity: 1 }, { transform: T(dy, 16, o * 0.96), opacity: 1, offset: 0.7 }, { transform: T(dy + 26, 10, o * 0.9), opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.4, 0, .7, .6)', fill: 'forwards' });
        later(() => { halka(b.x, b.y); ses('whoosh'); }, 330);
        later(bitince, 480);
    }
    function halka(x, y, ek) {
        if (AZ()) return;
        const s = h('span', 'hb-halka ' + (ek || ''), el.ust);
        s.style.left = x + 'px'; s.style.top = y + 'px';
        if (!ek) for (let i = 0; i < 5; i++) h('i', '', s).style.setProperty('--a', (i - 2) * 26 + 'deg');
        later(() => s.remove(), 800);
    }

    // Köprü tamam: Kirpi tahtadan tahtaya zıplar, her basışta hece yanar
    function gec() {
        const n = O.soru.h.length, no = gosteriNo;
        const adim = (i) => {
            if (!kap || no !== gosteriNo) return;
            if (i < n) {
                zipla({ i }, BAS, () => { const p = ada.tahta[i]; if (p) ziplat(p, 'bas'); noktaYak(i, n); ses('tap'); });
                later(() => adim(i + 1), BAS);
            } else zipla('sag', BAS, vardi);
        };
        adim(0);
    }
    function vardi() {
        const s = O.soru, son = O.i === O.liste.length - 1;
        poz('sevin');
        ziplat(el.kic, 'sevin');
        say(s.soz);
        el.durum.textContent = s.soz;
        (ada.tahta.length ? ada.tahta : ada.yaprak || []).forEach((p, i) => { if (p) { p.style.setProperty('--i', i); ziplat(p, 'dalgalan'); } });
        ziplat(el.resim, 'hop');
        const r = el.kirpi.getBoundingClientRect();
        if (typeof Particles !== 'undefined' && !AZ()) Particles.sparkle(r.left + r.width / 2, r.top + r.height * 0.3, 9);
        boncukDoldur(O.i);
        later(() => { if (O.sonraki()) turKur(false); else gosteri(); }, son ? 700 : 1050);
    }
    // Çözülen sözcüğün küçük resmi ilerleme ipine asılır
    function boncukDoldur(i) {
        const b = el.ilerle.children[i], s = O.liste[i], c = resim('s_' + s.ad, 'hb-ucanr', el.ust), a = merkez(el.resim), q = merkez(b);
        const kon = () => { c.remove(); if (!kap) return; b.classList.add('dolu'); resim('s_' + s.ad, 'gel', b); };
        el.ilerle.setAttribute('aria-label', `${i + 1} / ${O.liste.length} sözcük`);
        c.style.width = a.w * 0.8 + 'px'; c.style.height = a.h * 0.8 + 'px'; c.style.left = a.x + 'px'; c.style.top = a.y + 'px';
        if (AZ() || !c.animate) { kon(); return; }
        const T = (x, y, k) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${k})`;
        c.animate([{ transform: T(0, 0, 1) }, { transform: T((q.x - a.x) * 0.4, (q.y - a.y) * 0.7, 0.75) }, { transform: T(q.x - a.x, q.y - a.y, q.w / (a.w * 0.8)) }], { duration: 520, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'forwards' });
        later(kon, 520);
    }
    function gosteri() {
        elGizle();
        el.tepsi.textContent = '';
        kap.classList.add('senlik');
        poz('sevin');
        ziplat(el.kic, 'sevin');
        [...el.ilerle.children].forEach((b, i) => { b.style.setProperty('--i', i); });
        el.durum.textContent = 'Köprü tamam!';
        if (typeof Particles !== 'undefined' && !AZ()) Particles.celebrate();
        later(() => cb.onComplete(O.yildiz()), 1500);
    }

    // ------------------------------------------------------------ resim hece hece zıplar (sayaç noktaları köprü bölümlerinde ve 4. bölümün ilk sözcüğünde: orada yanıtı verir)
    function noktaYak(i, n) {
        if (el.nokta.children.length !== n) { el.nokta.textContent = ''; for (let k = 0; k < n; k++) h('i', '', el.nokta); }
        if (el.nokta.children[i]) el.nokta.children[i].classList.add('yandi');
    }
    let heceleNo = 0;
    function hecele(sesli) {
        const s = O.soru, n = s.h.length, no = gosteriNo, buNo = ++heceleNo;
        if (kilit) return;
        if (sesli) say(s.soz);
        el.nokta.textContent = '';
        const adim = (i) => {
            if (!kap || no !== gosteriNo || buNo !== heceleNo || kilit) return;
            if (i >= n) { later(() => { if (buNo === heceleNo && no === gosteriNo && !kilit) el.nokta.textContent = ''; }, 1400); return; }
            ziplat(el.resim, 'hece'); ses('tap');
            if (s.tip === 'kopru' || O.i === 0) noktaYak(i, n);
            later(() => adim(i + 1), BAS);
        };
        adim(0);
    }

    // ------------------------------------------------------------ 4. bölüm: seçilen sayı kadar yaprak, her heceye bir basış
    function sayiSec(n) {
        if (kilit) return;
        const s = O.soru, b = dugme('n', n), r = O.dene({ n });
        if (r.sonuc === 'yok') { ziplat(b, 'salla'); return; }
        bildir(r);
        const no = ++gosteriNo, k = s.h.length;
        heceleNo++;
        el.nokta.textContent = '';
        ziplat(b, 'secildi');
        parlat(-1);
        if (r.sonuc === 'yanlis') { siradaGoster(); odakKaydir(); }
        // Yarım kalan gösteri: Kirpi hemen başa döner
        hepsi('.hb-balon, .hb-yaprak').forEach((e) => e.remove());
        kirpiYer = 'sol'; kirpiKoy();
        ada.yaprak = Array.from({ length: n }, (_, i) => { const y = h('span', 'hb-yaprak', ada.kutu); y.style.setProperty('--i', i); resim('nilufer', 'hb-nil', y); h('b', 'hb-hece', y); return y; });
        yaprakYerlestir(ada);
        const gecerli = () => kap && no === gosteriNo;
        const adim = (i) => {
            if (!gecerli()) return;
            if (i < Math.min(n, k)) {
                zipla({ i }, BAS, () => { if (!gecerli()) return; const y = ada.yaprak[i]; ziplat(y, 'bas'); y.querySelector('b').textContent = s.h[i]; y.classList.add('soylendi'); halka(+y.dataset.x, yaprakY(), 'ince'); ses('tap'); if (r.sonuc === 'dogru') noktaYak(i, k); });
                later(() => adim(i + 1), BAS);
                return;
            }
            if (r.sonuc === 'dogru') { zipla('sag', BAS, vardi); return; }
            olmadi();
        };
        const olmadi = () => {
            poz('dusun');
            if (n > k) ada.yaprak.slice(k).forEach((y) => y.classList.add('fazla'));                  // sözcük bitti, yaprak kaldı
            else balon(s.h[n]);                                                                        // hece kaldı, yaprak bitti
            later(() => { if (!gecerli()) return; zipla('sol', BAS + 80); ada.yaprak.forEach((y) => y.classList.add('batti')); hepsi('.hb-balon').forEach((e) => e.classList.add('git')); if (r.parla > -1) parlat(r.parla); }, 950);
            later(() => { if (!gecerli()) return; hepsi('.hb-balon, .hb-yaprak').forEach((e) => e.remove()); ada.yaprak = []; bosSay(); }, 1500);
        };
        later(() => adim(0), 260);
    }
    // Basacak yaprağı olmayan hece: Kirpi'nin önünde, suyun üstünde kesik çizgili halkada
    function balon(yazi) {
        const b = h('span', 'hb-balon', ada.kutu, yazi), x = Math.min(+el.kirpi.dataset.x + Y.kh * 0.86, Y.W - 34);
        b.style.left = x + 'px'; b.style.top = Y.yol - Y.kh * 0.30 + 'px';
    }

    // ------------------------------------------------------------ gösteren el
    function merkez(e) {
        const r = e.getBoundingClientRect(), k = kap.getBoundingClientRect();
        return { x: r.left - k.left + r.width / 2, y: r.top - k.top + r.height / 2, w: r.width, h: r.height };
    }
    function elGizle() { elYolu = null; if (elAnim) { elAnim.cancel(); elAnim = null; } if (el.el) el.el.hidden = true; }
    function elYenile() { if (elYolu) { const y = elYolu; elGizle(); elGoster(y.a, y.b); } }
    // a: basılacak şey; b verilirse el onu oraya taşır
    function elGoster(a, b) {
        if (!a) return;
        elGizle();
        elYolu = { a, b };
        const p = merkez(a), q = b ? merkez(b) : p, e = el.el, dx = q.x - p.x, dy = q.y - p.y;
        e.hidden = false;
        e.style.left = p.x + 'px'; e.style.top = p.y + p.h * 0.16 + 'px';
        if (AZ() || !e.animate) return;
        const T = (x, y, k) => `translate(${x}px, ${y}px) scale(${k})`;
        const K = b
            ? [{ transform: T(0, 26, 1), opacity: 0, offset: 0 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.12 }, { transform: T(0, 0, 0.84), opacity: 1, offset: 0.22 }, { transform: T(dx, dy, 0.84), opacity: 1, offset: 0.62 }, { transform: T(dx, dy, 1), opacity: 1, offset: 0.72 }, { transform: T(dx, dy, 1), opacity: 0, offset: 0.84 }, { transform: T(dx, dy, 1), opacity: 0, offset: 1 }]
            : [{ transform: T(0, 30, 1), opacity: 0, offset: 0 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.25 }, { transform: T(0, 0, 0.8), opacity: 1, offset: 0.4 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.55 }, { transform: T(0, 0, 0.8), opacity: 1, offset: 0.68 }, { transform: T(0, 0, 1), opacity: 1, offset: 0.82 }, { transform: T(0, 0, 1), opacity: 0, offset: 1 }];
        elAnim = e.animate(K, { duration: 2400, iterations: Infinity, easing: 'ease-in-out' });
    }
    function bosSay(ms) { vazgec(bosta); bosta = later(ipucu, ms || (O && O.i === 0 ? 4000 : 9000)); }
    function ipucu() {
        const s = O.soru;
        if (!s || s.bitti) return;
        if (kilit || document.hidden || yolda.size || suruk.size || hepsi('.hb-yaprak').length) { bosSay(1500); return; }
        // Sonraki turlarda önce resim hecelenir, çocuk yine beklerse el gösterir
        if (O.i > 0 && ipucuNo !== O.i) { ipucuNo = O.i; hecele(true); bosSay(5000); return; }
        const no = O.dogru();
        if (s.tip === 'say') elGoster(dugme('n', no)); else elGoster(dugme('t', no), ada.yuva[O.siradaki()]);
    }

    // ------------------------------------------------------------ giriş ve çıkış
    function init(alan, seviye, geri) {
        temizle();
        // Çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa baştan
        if (seviye === 1 && !geri.otomatik) {
            const n = levels.findIndex((_, i) => !Progress.getLevelStars(id, i + 1)) + 1;
            if (n > 1) { geri.onLevelPick(n); seviye = n; }
        }
        cb = geri; bolum = seviye; sayfaHata = {}; ipucuNo = -1; ada = null; kirpiYer = 'sol'; Y = null;
        O = M.baslat(seviye);
        GameEngine.setTotal(O.liste.length);
        G = window.OYUN_GORSEL && window.OYUN_GORSEL[id] ? OyunGorsel.ac(id, { once: [] }) : null;
        sahneKur(alan);
        turKur(true);
        kap.focus({ preventScroll: true });
        // Bu bölümün ve sıradakinin resimleri çocuk oynarken iner
        later(() => { if (G) { O.liste.map((s) => window.OYUN_GORSEL[id].kare['s_' + s.ad]).forEach((p) => { if (p) sayfa(p[0]).catch(() => {}); }); if (bolum < 6) sayfa('sozcuk' + (bolum + 1)).catch(() => {}); } }, 1200);
    }
    function temizle() {
        zaman.forEach(clearTimeout); zaman = [];
        dinleyen.forEach((f) => f()); dinleyen = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (elAnim) { elAnim.cancel(); elAnim = null; }
        elYolu = null; suruk = null; gosteriNo++;
        if (window.OyunOku) OyunOku.sus();
    }
    function destroy() {
        temizle();
        if (kap) kap.remove();
        kap = null; O = null; ada = null;
    }

    return { id, levels, init, destroy };
})();
