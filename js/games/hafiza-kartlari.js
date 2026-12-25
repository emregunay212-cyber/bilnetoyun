/* global HafizaMotor, OyunGorsel, OyunOku */
/* ============================================
   OYUN: Hafıza Kartları — Ağaç Apartmanı (sahne)
   --------------------------------------------
   Gece ormanında kocaman bir ağaç: her kapının ardında bir komşu, her komşunun bir ikizi var. İkizler bulununca odaları
   aydınlanır, ağaçtaki fenerlerden biri yanar. Kurallar ve yerleşim DOM'suz js/games/hafiza-kartlari-motor.js'te;
   resimler js/gorsel/hafiza-kartlari.js (Blender). Okuma bilmeyen 4-6 yaş: ne yapılacağını balondaki iki resim, baykuş
   ve gösteren el anlatır; yazı ve ses yalnız ektir.
   Kapı takımı üst üste resimlerdir: oda → komşu → çerçeve → kanat; hepsi 88 × 100 çizim pikseli, komşu 68 × 76'lık boşlukta.
   ============================================ */

const HafizaKartlari = (() => {
    const id = 'hafiza-kartlari';
    const levels = HafizaMotor.BOLUMLER.map((b) => ({ cift: b.cift }));
    const AZ = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const RESIMSIZ_BEKLE = 8000;      // inmeyen resim sayfası en çok 8 saniyede bir yeniden istenir
    const FARKLI = 1350;              // eşleşmeyen iki kapı bu kadar açık kalır (açılması 0,25 sn)
    const ES = 330;                   // ikinci kapı açılsın, sonra ışık yansın
    const GOSTERI = 1700, SON_GOSTERI = 2300;      // bölüm arasında kapıların sevinç dalgası biter bitmez geçilir; onuncu bölümde şenlik uzun
    const YAKIN = 26;                 // kapının bu kadar dışına değen parmak da o kapıya sayılır (px)
    const RENK = ['kirmizi', 'turkuaz', 'sari', 'mor', 'yesil'];

    const KOMSU = [68, 76, 34, 98], BAYKUS = [128, 140, 64, 126];       // [en, boy, dayanak x, y]: tools/blender/oyunlar/hafiza-kartlari.py

    let G = null, sayfaHata = {};
    let kap, el, O, cb, bolum, Y, zaman = [], dinleyen = [], gozcu = null;
    let bosta = 0, pozNo = 0, kapanT = 0, sozT = 0, gozat = false, basladi = false, bitti = false, dokundu = false, basilan = null, elAnim = null, elHedef = null, yonerge = '', ornekKim = null;

    const later = (f, ms) => { const t = setTimeout(() => { zaman = zaman.filter((x) => x !== t); f(); }, ms); zaman.push(t); return t; };
    const vazgec = (t) => { clearTimeout(t); zaman = zaman.filter((x) => x !== t); };
    const dinle = (hedef, tur, f, ayar) => { hedef.addEventListener(tur, f, ayar); dinleyen.push(() => hedef.removeEventListener(tur, f, ayar)); };
    const h = (etiket, sinif, ust, yazi) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; if (ust) ust.appendChild(e); if (etiket === 'button') e.type = 'button'; return e; };
    const ses = (ad) => { if (typeof AudioManager !== 'undefined') AudioManager.play(ad); };
    const say = (metin) => { if (window.OyunOku) OyunOku.soyle(metin); };
    const ziplat = (e, sinif) => { e.classList.remove(sinif); void e.offsetWidth; e.classList.add(sinif); };
    const kapi = (i) => el.kapilar.children[i];

    // ------------------------------------------------------------ resimler
    const tablo = () => (window.OYUN_GORSEL || {})[id];
    function sayfa(ad) {
        if (Date.now() < (sayfaHata[ad] || 0)) return Promise.reject(new Error('bekle'));
        return G.yukle(ad).catch((e) => { sayfaHata[ad] = Date.now() + RESIMSIZ_BEKLE; throw e; });
    }
    // İnen resim: anasındaki düz renkli yedek (::before) kalkar
    const indi = (e) => { e.classList.add('indi'); if (e.parentElement) e.parentElement.classList.add('dolu'); };
    // Tek dosyalı resim (kapı takımı, orman): inmezse CSS'teki düz renk kalır
    function tek(ad, sinif, ust) {
        const i = h('img', 'hk-r ' + sinif, ust);
        i.alt = ''; i.draggable = false; i.decoding = 'async';
        i.onload = () => indi(i);
        if (tablo()) i.src = OyunGorsel.yol(id, ad);
        return i;
    }
    // Tuval ekranda durduğu boyda çizilir: büyük çizip tarayıcıya küçülttürünce kenar çizgisi tırtıklı görünüyordu.
    // c.tam: çizimin tam boyu [en, boy]; c.cizim(x): o ölçüde çizer
    function boyala(c) {
        if (!c.cizim) return;
        const [en, boy] = c.tam, w = c.offsetWidth * Math.min(2, window.devicePixelRatio || 1), px = w ? Math.min(en, Math.ceil(w)) : en;
        if (c.cizili === c.cizim && c.width === px) return;
        c.cizili = c.cizim;
        c.width = px; c.height = Math.round(boy * px / en);
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.scale(px / en, px / en);
        c.cizim(x);
    }
    // Sayfadaki parça kendi <canvas>'ında, q çerçevesinde
    function resim(ad, q, sinif, ust) {
        const c = h('canvas', 'hk-r ' + sinif, ust), p = G && tablo().kare[ad];
        c.setAttribute('aria-hidden', 'true');
        if (!p) return c;
        const k = p[3] / p[7];
        c.tam = q ? [Math.round(q[0] * k), Math.round(q[1] * k)] : [p[3], p[4]];
        [c.width, c.height] = c.tam;
        sayfa(p[0]).then((r) => {
            c.cizim = (x) => x.drawImage(r, p[1], p[2], p[3], p[4], q ? (q[2] + p[5]) * k : 0, q ? (q[3] + p[6]) * k : 0, p[3], p[4]);
            boyala(c);
            indi(c);
        }, () => {});
        return c;
    }
    const parca = (kim, mutlu) => HafizaMotor.ESYA[kim] ? kim : kim + (mutlu ? '_mutlu' : '_bekle');
    const sayfasi = (kim, mutlu) => { const p = tablo().kare[parca(kim, mutlu)]; return p && p[0]; };
    // Komşu kapı boşluğunda: hayvan kendi yerinde, eşya boşluğa sığdırılıp eşiğe konur; gölge aynı resmin koyu biçimi
    function komsuResmi(kim, golge, mutlu, sinif, ust) {
        const c = h('canvas', 'hk-komsu ' + (sinif || ''), ust), p = G && tablo().kare[parca(kim, mutlu)], esya = !!HafizaMotor.ESYA[kim], K = 4;
        c.tam = [KOMSU[0] * K, KOMSU[1] * K];
        c.setAttribute('aria-hidden', 'true');
        c.dataset.kim = kim; if (golge) c.dataset.golge = '1';
        c.cizim = (x) => duzKomsu(x, kim, golge);
        boyala(c);
        if (!p) return c;
        sayfa(p[0]).then((r) => {
            c.cizim = (x) => {
                if (esya) {
                    const k = Math.min(58 / p[7], 60 / p[8]) * K, w = p[7] * k, y = p[8] * k;
                    x.drawImage(r, p[1], p[2], p[3], p[4], (c.tam[0] - w) / 2, c.tam[1] - 5 * K - y, w, y);
                } else x.drawImage(r, p[1], p[2], p[3], p[4], (KOMSU[2] + p[5]) * K, (KOMSU[3] + p[6]) * K, p[7] * K, p[8] * K);
                if (golge) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#3B3470'; x.fillRect(0, 0, c.tam[0], c.tam[1]); }
            };
            boyala(c);
            c.classList.add('indi');
        }, () => {});
        return c;
    }
    // Resim inmediyse: her komşunun kendi rengi, biçimi ve ilk üç harfi (oyun yine oynanır)
    function duzKomsu(x, kim, golge) {
        const L = [...Object.keys(HafizaMotor.HAYVAN), ...Object.keys(HafizaMotor.ESYA)], [soy, ek] = kim.split('_'), i = L.indexOf(soy);
        x.fillStyle = golge ? '#3B3470' : `hsl(${(i * 137) % 360} 72% ${46 + (i % 3) * 12}%)`;
        x.beginPath();
        if (HafizaMotor.ESYA[kim]) x.rect(46, 90, 180, 180); else x.arc(136, 180, 96, 0, 7);
        x.fill();
        if (ek) { x.fillStyle = ek === 'bere' ? '#D92F2F' : '#1F9A62'; x.fillRect(50, ek === 'bere' ? 62 : 252, 172, 40); }
        x.fillStyle = '#FFF'; x.strokeStyle = '#1E2654'; x.lineWidth = 8;
        x.font = '700 76px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        const s = HafizaMotor.ad(soy).slice(0, 3).toLocaleUpperCase('tr');
        x.strokeText(s, 136, 184); x.fillText(s, 136, 184);
    }

    // ------------------------------------------------------------ sahnenin sabit parçaları
    function sahneKur(alan) {
        kap = h('div', 'hk-kap', alan);
        kap.tabIndex = -1;
        kap.setAttribute('role', 'group');
        kap.setAttribute('aria-label', 'Ağaç apartmanı');
        kap.dataset.renk = RENK[(bolum - 1) % RENK.length];
        el = {};
        tek('orman', 'hk-orman', kap);
        el.ay = resim('ay', null, 'hk-ay', kap);
        el.dal = resim('dal', null, 'hk-dal', kap);              // ağacın ardından çıkar: kesik ucu görünmez
        el.agac = h('canvas', 'hk-agac', kap);
        el.agac.setAttribute('aria-hidden', 'true');
        el.agacImg = tek('agac', 'hk-gizli', kap);
        el.agacImg.addEventListener('load', () => agacCiz());
        h('div', 'hk-ilik', kap);
        el.tac = tek('tac', 'hk-tac', kap);
        el.kapilar = h('div', 'hk-kapilar', kap);
        el.fener = h('div', 'hk-fener', kap);
        for (let i = 0; i < O.B.cift; i++) {
            const f = h('span', 'hk-lamba', el.fener);
            f.style.setProperty('--i', i);
            tek('lamba_sonuk', 'hk-sonuk', f); tek('lamba_yanik', 'hk-yanik', f);
        }
        el.baykus = h('button', 'hk-baykus', kap);
        el.baykus.dataset.is = 'b';
        el.baykus.setAttribute('aria-label', 'Baykuş: yönergeyi yinele');
        const ic = h('span', 'hk-bic', el.baykus);
        ['bekle', 'isaret', 'sevin'].forEach((p) => resim('baykus_' + p, BAYKUS, 'hk-poz p-' + p, ic));
        el.soz = h('div', 'hk-soz', kap);
        el.ornek = h('span', 'hk-ornek', el.soz);
        el.yazi = h('span', 'hk-yazi', el.soz);
        el.yazi.setAttribute('role', 'status');
        if (window.OyunOku) el.soz.appendChild(OyunOku.dugme(() => yonerge, 'hk-dinle'));
        el.ust = h('div', 'hk-ust', kap);
        for (let i = 0; i < 9; i++) { const b = h('i', 'hk-bocek', el.ust); b.style.setProperty('--i', i); b.style.top = 74 - (i * 37) % 53 + '%'; }
        el.el = resim('el', null, 'hk-el', el.ust);
        el.el.hidden = true;
        poz('bekle');

        O.kapilar.forEach((k, i) => {
            const b = h('button', 'hk-kapi' + (k.golge ? ' golge' : ''), el.kapilar);
            b.dataset.is = 'k'; b.dataset.no = i; b.style.setProperty('--i', i);
            b.setAttribute('aria-label', (i + 1) + '. kapı');
            const oda = h('span', 'hk-ic', b);
            tek(k.golge ? 'oda_perde' : 'oda_los', 'hk-oda', oda); tek('oda_isik', 'hk-oda hk-isik', oda);
            komsuResmi(k.kim, k.golge, false, 'bekle', oda);
            tek('cerceve', 'hk-cerceve', b);
            const kn = h('span', 'hk-kanat', b);
            h('span', 'hk-arka', kn); tek('kanat_' + kap.dataset.renk, 'hk-on', kn);
        });

        dinle(kap, 'pointerdown', bas);
        dinle(kap, 'click', tikla);
        dinle(kap, 'keydown', tus);
        dinle(kap, 'contextmenu', (e) => e.preventDefault());
        dinle(kap, 'dragstart', (e) => e.preventDefault());
        dinle(window, 'resize', yerlestir);
        // Türkçe ses listesi geç gelirse dinle düğmesi sonradan görünür: yazı kalan yere yeniden sığar
        if (window.speechSynthesis && speechSynthesis.addEventListener) dinle(speechSynthesis, 'voiceschanged', () => later(() => { if (kap) sigdir(); }, 60));
        // Açılışta kapılara bakarken sekme gizlendiyse, dönünce kapılar yeniden açılıp gösterilir
        dinle(document, 'visibilitychange', () => { if (!document.hidden && O && basladi && !dokundu && !bitti) goster(); });
        if (window.ResizeObserver) { gozcu = new ResizeObserver(yerlestir); gozcu.observe(kap); }
    }

    // ------------------------------------------------------------ yerleşim
    const yer = (e, k) => { e.style.left = k.x + 'px'; e.style.top = k.y + 'px'; e.style.width = k.w + 'px'; e.style.height = k.h + 'px'; };
    function yerlestir() {
        if (!kap || !O) return;
        const W = kap.clientWidth, H = kap.clientHeight;
        if (!W || !H) return;
        const st = getComputedStyle(kap), sol = parseFloat(st.getPropertyValue('--sol')) || 0, sag = parseFloat(st.getPropertyValue('--sag')) || 0;
        Y = HafizaMotor.yerlesim(W, H, O.kapilar.length, sol, sag);
        kap.dataset.bicim = Y.bicim;
        kap.style.setProperty('--o', Y.o.toFixed(3));
        kap.style.setProperty('--b', Y.kapi.b + 'px');
        Y.kapilar.forEach((p, i) => { const b = kapi(i); b.style.left = p.x + 'px'; b.style.top = p.y + 'px'; });
        yer(el.baykus, Y.baykus);
        el.soz.hidden = !Y.soz;
        if (Y.soz) {
            // --sy: balonun içindekilerin ölçüsü. Yüksek balonda resimler üstte, yazı altta (iki); alçakta hepsi yan yana
            // Dinle düğmesi 44 px'ten küçülmez: dar balonda iki resim ona göre küçülür, yoksa düğme alt satıra düşüp yazıyı balondan taşırıyordu
            const { w, h: b } = Y.soz, iki = Y.bicim !== 'basik' && b >= 92;
            yer(el.soz, Y.soz);
            el.soz.classList.toggle('iki', iki);
            el.soz.style.setProperty('--sy', (iki ? Math.min(b, (w - 10) / 1.7, (w - 50) / 1.36) : Y.bicim === 'basik' ? b : Math.min(b, w / 3.9)) + 'px');
        }
        // fenerler: taçtan sarkan hafif yay ya da sütunda iki sıra
        const F = Y.fener, kol = F.kol, sat = Math.ceil(O.B.cift / kol), fw = Math.min(F.w / kol, F.h / sat / 1.30), adim = F.w / kol;
        yer(el.fener, F);
        [...el.fener.children].forEach((f, i) => {
            const s = Math.floor(i / kol), n = Math.min(kol, O.B.cift - s * kol), u = n > 1 ? (i % kol) / (n - 1) * 2 - 1 : 0;
            f.style.width = fw + 'px'; f.style.height = fw * 48 / 34 + 'px';
            f.style.left = F.w / 2 + (i % kol - (n - 1) / 2) * adim - fw / 2 + 'px';
            f.style.top = s * fw * 1.36 + (sat === 1 ? (1 - u * u) * Math.max(0, F.h - fw * 48 / 34) : 0) + 'px';
        });
        // dal: baykuşun altından ağaca
        const B = Y.baykus, cx = B.x + B.w / 2, ay = B.y + B.h * 126 / 140, s = Math.max(B.w / 128 * 1.05, (Y.govde.x + 60 * Y.o - cx) / 165);
        yer(el.dal, { x: cx - 170 * s, y: ay - 40 * s, w: 340 * s, h: 90 * s });
        const R = resimOlcu('dal'); if (R) yer(el.dal, { x: cx + R.x * s, y: ay + R.y * s, w: R.w * s, h: R.h * s });
        // taç: alt salkımları kapıların hemen üstünde biter
        const alt = Y.bicim === 'dik' ? Math.min(58 * Y.o, H * 0.10) : Y.bicim === 'basik' ? 26 : H * 0.125, kt = Math.max(W / 1600, (Y.bicim === 'yan' ? H * 0.30 : Y.bicim === 'dik' ? H * 0.19 : H * 0.30) / 250);
        yer(el.tac, { x: W / 2 - 800 * kt, y: alt - 236 * kt, w: 1600 * kt, h: 250 * kt });
        agacCiz();
        sigdir();
        kap.querySelectorAll('canvas').forEach(boyala);
        elYenile();
    }
    const resimOlcu = (ad) => (G ? G.olcu(ad) : null);

    // Gövde resmi ortadan kesilir ya da ortasından uzatılır: her diziye uyar, kabuk hiç gerilmez
    function agacCiz() {
        const im = el.agacImg, c = el.agac;
        if (!Y) return;
        const { W, H, govde } = Y, d = Math.min(2, window.devicePixelRatio || 1);
        const en = Math.round(W * d), boy = Math.round(H * d), imza = [en, boy, govde.x | 0, govde.w | 0, im.complete && im.naturalWidth].join();
        if (c.dataset.imza === imza) return;
        c.dataset.imza = imza;
        c.width = en; c.height = boy;
        const x = c.getContext('2d');
        x.scale(d, d);
        const cx = govde.x + govde.w / 2;
        if (!im.complete || !im.naturalWidth) {
            x.fillStyle = '#6B4A4E';
            x.beginPath(); x.roundRect ? x.roundRect(govde.x, -20, govde.w, H + 40, 40) : x.rect(govde.x, 0, govde.w, H); x.fill();
            return;
        }
        const k = H * 1.0 / 862, iw = im.naturalWidth / 1400, yari = govde.w / 2 / k, kes = 580 - yari, ust = H - 878 * k, KN = 70;
        // parça(a, b): resmin [a, b] dilimi (1400'lük ölçekte) hedefte X'e; soluk: iki yanı erir
        const dilim = (a, b, X, sol, sag) => {
            const t = document.createElement('canvas'), w = (b - a) * k;
            t.width = Math.ceil(w * d); t.height = boy;
            const q = t.getContext('2d');
            q.scale(d, d);
            q.drawImage(im, a * iw, 0, (b - a) * iw, im.naturalHeight, 0, ust, w, 900 * k);
            if (sol || sag) {
                const g = q.createLinearGradient(0, 0, w, 0), p = Math.min(0.5, KN * k / w);
                g.addColorStop(0, sol ? 'transparent' : '#000'); g.addColorStop(p, '#000'); g.addColorStop(1 - p, '#000'); g.addColorStop(1, sag ? 'transparent' : '#000');
                q.globalCompositeOperation = 'destination-in'; q.fillStyle = g; q.fillRect(0, 0, w, H);
            }
            x.drawImage(t, X, 0, w, H);
        };
        if (kes >= 0) {
            dilim(0, 700 - kes + KN / 2, cx - (700 - kes) * k, false, false);
            dilim(700 + kes - KN / 2, 1400, cx - KN / 2 * k, true, false);
        } else {
            const e = -kes;                                       // ortadan e kadar iki yana açılır, araya orta kabuk girer
            dilim(0, 700, cx - (700 + e) * k, false, false);
            for (let X = -e; X < e; X += 560) dilim(700 - 300 - KN, 700 + 300, cx + (X - KN) * k, true, false);
            dilim(700 - KN, 1400, cx + (e - KN) * k, true, false);
        }
    }

    // ------------------------------------------------------------ baykuş, balon
    function poz(ad, sure) {
        const n = ++pozNo;
        el.baykus.dataset.poz = ad;
        if (sure) later(() => { if (n === pozNo) poz('bekle'); }, sure);
    }
    const YONERGE = (B) => (B.golge && !B.hayvan ? ['Gölgesini bul!', 'Kapılara dokun. Her komşunun gölgesini bul.'] : B.benzer && !B.hayvan ? ['Aynısını bul!', 'Dikkatli bak. Tıpatıp aynısını bul.'] : ['İkizleri bul!', 'Kapılara dokun. İkiz komşuları bul.']);
    // Yazı balona sığana dek küçülür (en az 14 px)
    function sigdir() {
        const y = el.yazi;
        y.style.fontSize = '';
        if (el.soz.hidden) return;
        const s = el.soz.getBoundingClientRect(), r = document.createRange();
        r.selectNodeContents(y);
        for (let b = parseFloat(getComputedStyle(y).fontSize), i = 0; i < 12 && b > 14; i++) {
            const k = y.getBoundingClientRect(), m = r.getBoundingClientRect();
            if (m.width <= k.width + 1 && m.bottom <= s.bottom - 3 && m.top >= s.top + 3) break;
            b = Math.max(14, b * 0.93);
            y.style.fontSize = b + 'px';
        }
    }
    function soz(metin, sure) {
        el.yazi.textContent = metin;
        sigdir();
        vazgec(sozT);
        if (sure) sozT = later(() => { ornekCiz(ornekKim); soz(YONERGE(O.B)[0]); }, sure);
    }
    // Balondaki iki küçük pencere: "bu ile bu eş" (gölge bölümünde ikincisi gölge)
    function ornekCiz(k) {
        el.ornek.textContent = '';
        [false, k.golge].forEach((g) => {
            const p = h('span', 'hk-mini' + (g ? ' golge' : ''), el.ornek);
            komsuResmi(k.kim, g, !!k.mutlu, '', p);
        });
    }

    // ------------------------------------------------------------ açılış: bütün kapılar bir kez açılıp kapanır
    function goster() {
        gozat = true;
        vazgec(kapanT);
        elGizle();
        const L = [...el.kapilar.children], ara = AZ() ? 0 : Math.min(55, 420 / L.length), sure = HafizaMotor.gozatSure(O.B.cift);
        L.forEach((b, i) => later(() => { b.classList.remove('tikir'); b.classList.add('acik'); }, 60 + i * ara));
        later(() => ses('flip'), 60);
        kapanT = later(() => {
            // Kapılar kapanmaya başladığı anda dokunuş geçerlidir: acele eden çocuğun ilk dokunuşu boşa gitmez
            gozat = false;
            ses('flip');
            L.forEach((b, i) => later(() => { if (!O.acik.includes(i) && !O.bulunduMu(i)) b.classList.remove('acik'); }, i * ara * 0.4));
            bosSay(O.B.ogret ? 700 : bolum < 4 ? 3500 : 8000);
        }, 60 + L.length * ara + 260 + sure);
    }

    // ------------------------------------------------------------ giriş: basınca anında, her parmak kendi başına
    function yakinKapi(e) {
        let en = null, u = YAKIN;
        for (const b of el.kapilar.children) {
            const r = b.getBoundingClientRect(), f = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
            if (f < u) { u = f; en = b; }
        }
        return en;
    }
    function bas(e) {
        kap.dataset.giris = 'isaret';
        if (e.button > 0) return;
        const t = e.target.closest ? e.target : kap;
        if (t.closest('.hk-dinle')) return;
        const b = t.closest('[data-is]') || yakinKapi(e);
        if (!b) return;
        basilan = b;
        eylem(b);
    }
    // Klavye ve ekran okuyucu: tık, işaretçi olmadan gelir
    function tikla(e) {
        const b = e.target.closest('[data-is]');
        if (!b) return;
        if (e.detail !== 0 && basilan === b) { basilan = null; return; }
        eylem(b);
    }
    function eylem(b) {
        if (b.dataset.is === 'b') { ziplat(el.baykus, 'gidik'); ses('pop'); say(yonerge); if (!gozat && !bitti && !O.acik.length) bosSay(700); return; }
        ac(+b.dataset.no);
    }

    const OKLAR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    function tus(e) {
        const y = OKLAR[e.key];
        if (y || e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') kap.dataset.giris = 'tus';
        const L = [...el.kapilar.children], simdi = document.activeElement;
        const ilk = () => (L.find((b, i) => !O.bulunduMu(i)) || L[0]).focus({ preventScroll: true });
        if ((e.key === 'Enter' || e.key === ' ') && simdi === kap) { e.preventDefault(); ilk(); return; }
        if (!y) return;
        e.preventDefault();
        if (!L.includes(simdi)) { ilk(); return; }
        const m = merkez(simdi);
        let en = null, u = Infinity;
        L.forEach((b) => {
            if (b === simdi) return;
            const q = merkez(b), ile = (q.x - m.x) * y[0] + (q.y - m.y) * y[1], yan = Math.abs((q.x - m.x) * y[1]) + Math.abs((q.y - m.y) * y[0]);
            if (ile > 6 && ile + yan * 2.2 < u) { u = ile + yan * 2.2; en = b; }
        });
        if (en) en.focus({ preventScroll: true });
    }

    // ------------------------------------------------------------ hamle
    const etiket = (i, durum) => kapi(i).setAttribute('aria-label', durum === 'kapali' ? (i + 1) + '. kapı' : HafizaMotor.ad(O.kapilar[i].kim) + (O.kapilar[i].golge && durum !== 'es' ? ' gölgesi' : '') + (durum === 'es' ? ', bulundu' : ''));
    const parlat = (i) => { [...el.kapilar.children].forEach((b, j) => b.classList.toggle('parla', j === i)); };
    function kapaDom(L) { L.forEach((i) => { kapi(i).classList.remove('acik', 'baska'); etiket(i, 'kapali'); }); }

    function ac(i) {
        const b = kapi(i);
        if (gozat || bitti) { if (gozat) ziplat(b, b.classList.contains('acik') ? 'selam' : 'tikir'); return; }
        dokundu = true;
        const r = O.ac(i);
        if (r.sonuc === 'yok') { ziplat(b, 'selam'); bosSay(); return; }
        elGizle(); parlat(-1);
        if (r.kapanan.length) { vazgec(kapanT); kapaDom(r.kapanan); }
        b.classList.add('acik');
        etiket(i, 'acik');
        ses('flip');
        if (r.sonuc === 'acildi') {
            if (r.yardim >= 0) { if (r.ogret) later(() => { if (O.acik.length === 1 && O.acik[0] === i) { poz('isaret', 2600); elGoster(r.yardim); } }, 420); else { parlat(r.yardim); poz('isaret', 2200); } }
            bosSay();
            return;
        }
        const [x, y] = r.cift;
        if (r.sonuc === 'es') {
            // Son ikizde yıldız dokunulduğu anda yazılır: çocuk gösteri sürerken çıkarsa yitirmez (aynı yıldız ikinci kez jeton vermez)
            if (r.bitti) { bitti = true; Progress.setLevelStars(id, bolum, O.yildiz()); vazgec(bosta); }
            const sira = O.bulunan - 1;                     // hızlı çocuk ışık yanmadan yeni çift bulabilir: fener şimdi ayrılır
            later(() => bulundu(x, y, r.bitti, sira), ES);
            if (!r.bitti) bosSay();
            return;
        }
        // Eşleşmedi: ikisi de bir süre açık durur, yumuşakça sallanır, kapanır. Ses yalnız unutulan kapıda çıkar
        later(() => { [x, y].forEach((j) => { if (O.acik.includes(j)) kapi(j).classList.add('baska'); }); if (r.hata) cb.onWrong(); }, 420);
        kapanT = later(() => { kapaDom(O.kapat()); bosSay(); }, FARKLI);
        bosSay();
    }

    function bulundu(x, y, son, sira) {
        const kim = O.kapilar[x].kim, ad = HafizaMotor.ad(kim), lamba = el.fener.children[sira];
        cb.onCorrect();
        say(ad);
        ornekCiz({ kim, golge: false, mutlu: true });
        soz(ad + '!', son ? 0 : 1700);
        ziplat(el.soz, 'oldu');
        poz('sevin', son ? 0 : 1300);
        [x, y].forEach((i) => {
            const b = kapi(i);
            b.classList.add('acik', 'bulundu');
            etiket(i, 'es');
            komsuResmi(kim, false, true, 'mutlu', b.querySelector('.hk-ic'));
            const r = b.getBoundingClientRect();
            if (typeof Particles !== 'undefined' && !AZ()) Particles.sparkle(r.left + r.width / 2, r.top + r.height / 2, 6);
            if (lamba) isikUcur(b, lamba);
        });
        later(() => { if (lamba) lamba.classList.add('yandi'); ses('pop'); kap.style.setProperty('--ilik', (O.bulunan / O.B.cift).toFixed(3)); }, AZ() ? 40 : 520);
        if (son) later(gosteri, 700);
        if (kap.dataset.giris === 'tus' && !son && !document.activeElement.closest('.hk-kapi:not(.bulundu)')) { const b = [...el.kapilar.children].find((q, i) => !O.bulunduMu(i) && !O.acik.includes(i)); if (b) b.focus({ preventScroll: true }); }
    }

    // Bölüm sonu: bütün ağaç ışıl ışıl; yıldız çoktan yazıldı
    function gosteri() {
        elGizle(); parlat(-1);
        kap.classList.add('senlik');
        soz('Herkes evinde!');
        say(el.yazi.textContent);
        poz('sevin');
        const L = [...el.kapilar.children], yildizlar = O.yildiz();
        L.forEach((b, i) => later(() => ziplat(b, 'selam'), 150 + (i % 6) * 120 + Math.floor(i / 6) * 60));
        // Fenerlerden ışıklar saçılır, ağacın çevresine dağılır
        if (!AZ()) [...el.fener.children].forEach((f, i) => { for (let j = 0; j < Math.ceil(24 / O.B.cift); j++) later(() => isikSac(f, i + j), 60 * i + 190 * j); });
        later(() => cb.onComplete(yildizlar), bolum < levels.length ? GOSTERI : SON_GOSTERI);
    }

    // ------------------------------------------------------------ uçan ışık, gösteren el
    function merkez(e) {
        const r = e.getBoundingClientRect(), k = kap.getBoundingClientRect();
        return { x: r.left - k.left + r.width / 2, y: r.top - k.top + r.height / 2, w: r.width, h: r.height };
    }
    function isikUcur(kaynak, hedef) {
        const e = h('i', 'hk-ucan', el.ust), a = merkez(kaynak), b = merkez(hedef);
        e.style.left = a.x + 'px'; e.style.top = a.y + 'px';
        if (AZ() || !e.animate) { e.remove(); return; }
        const dx = b.x - a.x, dy = b.y - a.y;
        e.animate([{ transform: 'translate(-50%, -50%) scale(.5)', opacity: 0 }, { transform: `translate(-50%, -50%) translate(${dx * 0.12}px, ${dy * 0.05 - 26}px) scale(1.25)`, opacity: 1, offset: 0.3 }, { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(.7)`, opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.77, 0, .175, 1)', fill: 'forwards' });
        later(() => e.remove(), 580);
    }
    function isikSac(f, n) {
        const e = h('i', 'hk-ucan', el.ust), a = merkez(f), yon = ((n * 137) % 360) * Math.PI / 180, u = kap.clientHeight * (0.34 + (n * 53 % 40) / 100);
        e.style.left = a.x + 'px'; e.style.top = a.y + 'px';
        if (!e.animate) { e.remove(); return; }
        const x = Math.cos(yon) * u * 0.8, y = Math.abs(Math.sin(yon)) * u + 30;
        e.animate([{ transform: 'translate(-50%, -50%) scale(.4)', opacity: 0 }, { transform: `translate(-50%, -50%) translate(${x * 0.6}px, ${y * 0.5}px) scale(1)`, opacity: 1, offset: 0.35 }, { transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(.35)`, opacity: 0 }], { duration: 1500, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'forwards' });
        later(() => e.remove(), 1550);
    }
    function elGizle() { elHedef = null; if (elAnim) { elAnim.cancel(); elAnim = null; } if (el.el) el.el.hidden = true; }
    function elYenile() { if (elHedef !== null) { const i = elHedef; elGizle(); elGoster(i); } }
    function elGoster(i) {
        elGizle();
        elHedef = i;
        const q = merkez(kapi(i)), e = el.el;
        e.hidden = false;
        boyala(e);
        e.style.left = q.x + q.w * 0.04 + 'px'; e.style.top = q.y + q.h * 0.06 + 'px';
        if (AZ() || !e.animate) return;
        const B = merkez(el.baykus), x = Math.max(-150, Math.min(150, B.x - q.x)), y = Math.max(-90, Math.min(90, B.y - q.y));
        elAnim = e.animate([{ transform: `translate(${x}px, ${y}px)`, opacity: 0, offset: 0 }, { transform: `translate(${x * 0.7}px, ${y * 0.7}px)`, opacity: 1, offset: 0.14 }, { transform: 'none', opacity: 1, offset: 0.46 }, { transform: 'scale(.80)', opacity: 1, offset: 0.56 }, { transform: 'none', opacity: 1, offset: 0.68 }, { transform: 'none', opacity: 1, offset: 0.88 }, { transform: 'none', opacity: 0, offset: 1 }], { duration: 2200, iterations: Infinity, easing: 'ease-in-out' });
    }
    // Çocuk bekleyince el bir kapıyı gösterir (öğreten bölümde hemen). Bir kapı açıkken el hep "ikizi burada" demektir:
    // ikizi daha hiç açılmamışsa 4. bölümden sonra el çıkmaz, yalnız baykuş kapıları işaret eder
    function bosSay(ms) {
        vazgec(bosta);
        if (!bitti) bosta = later(ipucu, ms || (O.B.ogret && !O.bulunan ? 3200 : 9000));
    }
    function ipucu() {
        if (!O || bitti) return;
        if (gozat || document.hidden || O.acik.length === 2) { bosSay(1500); return; }
        const L = O.kapilar.map((_, i) => i).filter((i) => !O.bulunduMu(i) && !O.acik.includes(i)), acik = O.acik[0];
        let hedef;
        if (acik !== undefined) { const e = O.ikiz(acik); if (O.goruldu(e) || bolum < 4 || (O.B.ogret && !O.bulunan)) hedef = e; }
        else hedef = L.find((i) => !O.goruldu(i)) !== undefined && bolum > 1 ? L.find((i) => !O.goruldu(i)) : L[0];
        poz('isaret', 2600);
        if (hedef !== undefined) elGoster(hedef); else { ziplat(el.baykus, 'gidik'); bosSay(); }
    }

    // ------------------------------------------------------------ giriş ve çıkış
    function init(alan, seviye, geri) {
        temizle();
        // Çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa baştan
        if (seviye === 1 && !geri.otomatik) {
            const n = levels.findIndex((_, i) => !Progress.getLevelStars(id, i + 1)) + 1;
            if (n > 1) { geri.onLevelPick(n); seviye = n; }
        }
        cb = geri; bolum = seviye; sayfaHata = {};
        gozat = true; basladi = false; bitti = false; dokundu = false; basilan = null; Y = null;
        O = HafizaMotor.baslat(seviye);
        GameEngine.setTotal(O.B.cift);
        G = tablo() ? OyunGorsel.ac(id, { once: [] }) : null;
        sahneKur(alan);
        const Yo = YONERGE(O.B);
        yonerge = Yo[1];
        ornekKim = O.kapilar.find((k) => k.golge) || O.kapilar.find((k) => k.kim.includes('_') && !O.B.hayvan) || O.kapilar[0];
        ornekCiz(ornekKim);
        soz(Yo[0]);
        kap.style.setProperty('--ilik', 0);
        yerlestir();
        kap.focus({ preventScroll: true });
        later(() => say(yonerge), 350);
        // Kapılar açılmadan komşuların resmi insin (en çok 2,5 sn beklenir, sonra düz şekillerle başlar)
        const bu = O, basla = () => { if (O === bu && kap && !basladi) { basladi = true; goster(); } };
        // Kendiliğinden gelen bölümde sitenin "N. seviye geliyor" yazısı altta 1,4 sn daha durur, açılan kapıları örterdi: o kalkınca açılır
        const hazir = () => { const t = document.getElementById('app-toast'); if (t && t.classList.contains('show')) later(hazir, 100); else later(basla, 260); };
        if (G) {
            const S = [...new Set(O.kapilar.map((k) => sayfasi(k.kim, false)))].filter(Boolean);
            Promise.all(S.map(sayfa)).then(hazir, hazir);
            // Sevinen yüzler ve sıradaki bölümün resimleri çocuk oynarken iner
            later(() => tablo().sayfalar.forEach((s) => sayfa(s).catch(() => {})), 900);
        } else hazir();
        later(basla, 2500);
    }
    function temizle() {
        zaman.forEach(clearTimeout); zaman = [];
        dinleyen.forEach((f) => f()); dinleyen = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (elAnim) { elAnim.cancel(); elAnim = null; }
        elHedef = null;
        if (window.OyunOku) OyunOku.sus();
    }
    function destroy() {
        temizle();
        if (kap) kap.remove();
        kap = null; O = null;
    }

    return { id, levels, init, destroy };
})();
