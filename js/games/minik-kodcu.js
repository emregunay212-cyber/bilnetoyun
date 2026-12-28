/* global MinikMotor, OyunGorsel, OyunOku */
/* ============================================
   OYUN: Minik Kodcu — okuma bilmeyen 3, 4 ve 5 yaş için yön tuşlarıyla ilk kodlama (hub modülü)
   --------------------------------------------
   Ekrandaki yön tuşuna basılır, Zıp HEMEN bir kare yürür; engele ya da yol dışına giderse başa döner (sahibin isteği, 28 Ara 2026).
   Basılan yönler yolun altındaki şeride dizilir: çocuğun "kodu" odur, başa dönünce boşalır.
   Ekranda hiç yazı yoktur: ne yapılacağını gösteren el ve dostun kendisi anlatır. Adlar yalnız ekran okuyucu içindir.
   Ses yalnız sevinçtedir (sahibin isteği): bölüm bitince melodi ve, cihazda Türkçe ses varsa, bir övgü sözü. Yönerge okunmaz, adımda ve hatada ses çıkmaz.
   Kurallar ve bölümler: minik-kodcu-motor.js · resimler: js/gorsel/minik-kodcu.js (tools/minik-kodcu-paket.py) · stil: css/minik-kodcu.css (mk-)
   Yaş = hub seviyesi (3 yaş 1, 4 yaş 2, 5 yaş 3). Kayıt: minikkodcu_ilerleme = { v: 1, y: { 3: sıradaki bölüm, … }, b: { 3: 1 (bitti), … } }
   ============================================ */

const MinikKodcu = (() => {
    const id = 'minik-kodcu', ANAHTAR = 'minikkodcu_ilerleme';
    const YAS = [3, 4, 5];
    const levels = YAS.map((yas) => ({ yas }));
    const TUS = { ArrowUp: 'U', ArrowRight: 'R', ArrowDown: 'D', ArrowLeft: 'L' };
    const YON_ADI = { U: 'Yukarı', R: 'Sağa', D: 'Aşağı', L: 'Sola' }, ACI = { U: 0, R: 90, D: 180, L: 270 };
    const YER = { U: [1, 0], L: [0, 1], D: [1, 1], R: [2, 1] };                       // klavyedeki ok tuşları gibi: [sütun, satır]
    const DOSTA = { tavsan: 'tavşana', penguen: 'penguene', kedi: 'kediye', kaplumbaga: 'kaplumbağaya', panda: 'pandaya', koala: 'koalaya', kopek: 'köpeğe', rakun: 'rakuna', kuzu: 'kuzuya', baykus: 'baykuşa' };
    const SEVDIGI = { havuc: 'havucu', kemik: 'kemiği', balik: 'balığı', okaliptus: 'yaprağı', sut: 'sütü', marul: 'marulu', tirtil: 'tırtılı' };
    const ENGEL_EN = { cali: 0.86, mantar: 0.72, top_cali: 0.72, kupler: 0.88, davul_sari: 0.66, davul_kirmizi: 0.66, cam: 0.82, buz: 0.62, kaya: 0.9, kristal: 0.76 };   // karenin kaçta kaçı
    const DUZ = { bahce: ['#45B0AE', '#8CCB5A'], oyuncak: ['#4C9FE2', '#F0DDB4'], kar: ['#5E9AD6', '#F3F7FC'] };     // resim inmezse: [su, tahta]
    const GOLGE = { bahce: '#5E9A3A', oyuncak: '#B58B52', kar: '#7E9CC4' };           // düz tahtanın kalınlığı
    const SURE = { yuru: 0.30, carp: 0.17, sersem: 0.60, don: 0.55, uzan: 0.42, sevinc: 2.1, tanit: 1.6 };   // saniye
    const BOSTA = { 3: 5, 4: 8, 5: 12 }, YARDIM = { 3: 1, 4: 2, 5: 3 };                // el: bu kadar saniye beklenince · bu kadar kazadan sonra hemen

    const BEN = '#FFC21F', BEN2 = '#7A3E00';                                           // Zıp'ın işareti: tepesindeki yıldız, ayağındaki halka ve tuşların yanındaki resmi aynı renk
    const BOY = { zip: 1.16, dost: 0.82, mutlu: 0.92 };                                // yürüyen büyük, bekleyen küçük

    let kap = null, el = null, G = null, cb = null, T = null, raf = 0, sonAn = 0, saat = 0, isler = [], gozcu = null, dinleyen = [];
    let ekran = 'giris', tanit = 0, K = null, D = null, Z = null, sirada = null, kilit = true, bosta = 0, elYon = null, zemin = false, desen = {}, salla = null, dostHal = [], bosKare = 0;

    const h = (etiket, sinif, ust, ozellik) => {
        const e = document.createElement(etiket);
        if (sinif) e.className = sinif;
        for (const a in ozellik || {}) e.setAttribute(a, ozellik[a]);
        if (etiket === 'button') e.type = 'button';
        if (ust) ust.appendChild(e);
        return e;
    };
    const dinle = (hedef, tur, f, ayar) => { hedef.addEventListener(tur, f, ayar); dinleyen.push(() => hedef.removeEventListener(tur, f, ayar)); };
    const OVGU = ['Tebrikler!', 'Harika!', 'Muhteşemsin!', 'Aferin!', 'Süpersin!', 'Bravo!'];
    let ovguNo = 0;
    const ov = () => { if (window.OyunOku) OyunOku.soyle(OVGU[ovguNo++ % OVGU.length]); };
    const sonra = (f, sn) => isler.push({ f, t: sn });                                 // oyun saatiyle: sekme gizliyken beklemez, çıkınca silinir
    const ziplat = (e, sinif) => { e.classList.remove(sinif); void e.offsetWidth; e.classList.add(sinif); };
    const yumusak = (t) => t * t * (3 - 2 * t);
    function okSimge(yon) {                                                            // Kod Macerası'nın oku: iki oyunda aynı işaret
        const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path');
        s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('aria-hidden', 'true');
        s.style.transform = `rotate(${ACI[yon]}deg)`;
        p.setAttribute('d', 'M24 8 L40 25 H30 V39 H18 V25 H8 Z');
        s.append(p);
        return s;
    }

    // ------------------------------------------------------------ kayıt
    function oku() {
        let v = null;
        try { v = JSON.parse(localStorage.getItem(ANAHTAR)); } catch (e) { /* bozuk ya da kapalı: baştan */ }
        const k = { v: 1, y: {}, b: {} };
        YAS.forEach((y) => {
            const n = v && v.y && Math.floor(v.y[y]);
            k.y[y] = n > 0 && n < MinikMotor.say(y) ? n : 0;
            k.b[y] = v && v.b && v.b[y] ? 1 : 0;
        });
        return k;
    }
    const yaz = () => { try { localStorage.setItem(ANAHTAR, JSON.stringify(K)); } catch (e) { /* yer yok: oyun sürer */ } };

    // ------------------------------------------------------------ kuruluş
    function kur(alan) {
        kap = h('div', 'mk-kap', alan, { role: 'group', 'aria-label': 'Minik Kodcu', tabindex: '-1' });
        el = {};
        el.arka = h('canvas', 'mk-tuval', kap, { 'aria-hidden': 'true' });               // yer ve yol: yalnız değişince çizilir (ekran kartsız okul bilgisayarı)
        el.tuval = h('canvas', 'mk-tuval', kap, { 'aria-hidden': 'true' });
        el.durum = h('p', 'mk-durum', kap, { role: 'status' });
        el.ust = h('div', 'mk-ust', kap);
        el.ev = h('button', 'mk-yuvarlak mk-ev', el.ust, { 'aria-label': 'Yaş seçimine dön' });
        h('img', '', el.ev, { src: OyunGorsel.yol('ortak', 'ev'), alt: '', draggable: 'false' });
        el.yol = h('div', 'mk-yol', el.ust, { 'aria-hidden': 'true' });
        el.sepet = h('div', 'mk-sepet', el.ust, { 'aria-hidden': 'true' });
        el.serit = h('div', 'mk-serit', kap, { 'aria-hidden': 'true' });
        el.tuslar = h('div', 'mk-tuslar', kap, { role: 'group', 'aria-label': 'Yön tuşları' });
        el.dugme = {};
        for (const y of ['U', 'L', 'D', 'R']) {
            const b = el.dugme[y] = h('button', 'mk-tus mk-' + y, el.tuslar, { 'aria-label': YON_ADI[y] });
            b.appendChild(okSimge(y));
            b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); basildi(y); });      // parmak değer değmez
            b.addEventListener('click', (e) => { if (e.detail === 0) basildi(y); });                                     // klavye ve ekran okuyucu
        }
        el.ben = h('div', 'mk-ben', el.tuslar, { 'aria-hidden': 'true' });               // tuşların kimi yürüttüğü: Zıp'ın resmi
        if (G) el.ben.appendChild(G.oge('zip_on_dur_0', 150, ''));
        el.el = G ? G.oge('el', 92, 'mk-el') : h('span', 'mk-el', null);
        el.el.hidden = true;
        kap.appendChild(el.el);
        el.giris = h('div', 'mk-giris', kap);
        el.ev.addEventListener('click', () => girisAc());
        dinle(document, 'keydown', tus);
        dinle(kap, 'contextmenu', (e) => e.preventDefault());                          // uzun basınca tarayıcı menüsü açılmasın
        if (window.ResizeObserver) { gozcu = new ResizeObserver(yerlestir); gozcu.observe(kap); }
        dinle(window, 'resize', yerlestir);
    }

    // ------------------------------------------------------------ yaş seçimi: rakam + o kadar balon
    function girisAc(kutla) {
        ekran = 'giris'; T = null; isler = []; elGizle();
        kap.dataset.ekran = 'giris';
        el.giris.textContent = '';
        for (const yas of YAS) {
            const D3 = MinikMotor.YASLAR[yas].dunya, n = MinikMotor.say(yas), biten = K.b[yas] ? n : K.y[yas];
            const b = h('button', 'mk-kart', el.giris, { 'aria-label': yas + ' yaş', 'data-yas': yas });
            b.style.backgroundColor = DUZ[D3][0];
            b.style.backgroundImage = `url("${OyunGorsel.yol(id, 'dis_' + D3)}")`;
            const s = h('span', 'mk-kart-sahne', b);
            if (G) { s.appendChild(G.oge('zip_yan_dur_0', 118, 'mk-kart-zip')); s.appendChild(G.oge(MinikMotor.kur(yas, 0).dostlar[0].ad + '_bekle', 118, 'mk-kart-dost')); }
            const r = h('span', 'mk-kart-yas', b);
            h('b', '', r).textContent = yas;
            const balon = h('span', 'mk-balonlar', r);
            for (let i = 0; i < yas; i++) { const c = G ? G.oge('balon', 52, 'mk-balon') : h('i', 'mk-balon', null); c.style.setProperty('--i', i); balon.appendChild(c); }
            const c = h('span', 'mk-kart-cizgi', b);
            h('i', '', c).style.width = Math.round(100 * biten / n) + '%';
            if (K.b[yas]) h('img', 'mk-kupa', b, { src: OyunGorsel.yol('ortak', 'kupa'), alt: '', draggable: 'false' });
            if (kutla === yas) b.classList.add('kutla');
            b.addEventListener('click', () => yasAc(yas));
        }
        el.durum.textContent = 'Yaşını seç.';
        yerlestir();
    }

    function yasAc(yas) {
        cb.onLevelPick(YAS.indexOf(yas) + 1);
        GameEngine.setTotal(MinikMotor.say(yas));
        bolumAc(yas, K.y[yas]);
    }

    function bolumAc(yas, no) {
        T = MinikMotor.kur(yas, no);
        ekran = 'oyun'; isler = []; kilit = false; sirada = null; salla = null; dostHal = []; tanit = SURE.tanit; elGizle();
        kap.dataset.ekran = 'oyun'; kap.dataset.yas = yas; kap.dataset.bolum = no + 1;
        Z = { x: T.bas.x, y: T.bas.y, yon: 'D', is: 'dur', t: 0, bas: saat };
        desenAl(T.dunya);
        el.serit.textContent = '';
        el.yol.textContent = '';
        for (let i = 0; i < MinikMotor.say(yas); i++) h('i', i < no ? 'dolu' : i === no ? 'simdi' : '', el.yol);
        el.sepet.textContent = '';                                                      // fındık bölümünde: kaç fındık var, kaçı alındı
        if (T.findik) T.esyalar.forEach(() => el.sepet.appendChild(G ? G.oge('findik', 40, 'mk-findik') : h('i', 'mk-findik')));
        for (const y in el.dugme) el.dugme[y].hidden = !T.tuslar.includes(y);
        el.durum.textContent = `${no + 1}. bölüm. ${yonerge()}`;
        yerlestir();
        bosta = yas === 3 && no < 4 ? BOSTA[3] - 0.9 - SURE.tanit : 0;                              // ilk bölümlerde el beklemeden gösterir
    }
    function yonerge() {
        if (T.findik) return 'Fındıkları topla!';
        return T.dostlar.map((d) => (d.ister < 0 ? `Zıp'ı ${DOSTA[d.ad]} götür!` : `${SEVDIGI[T.esyalar[d.ister].ad]} ${DOSTA[d.ad]} götür!`)).join(' ');
    }

    // ------------------------------------------------------------ hamle
    function tus(e) {
        const y = TUS[e.key];
        if (!y || ekran !== 'oyun' || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return;
        e.preventDefault();
        if (e.repeat || !T.tuslar.includes(y)) return;                                 // basılı tutmak tek adımdır
        basildi(y);
    }
    function basildi(yon) {
        if (ekran !== 'oyun' || !T) return;
        ziplat(el.dugme[yon], 'basildi'); ziplat(el.ben, 'basildi');
        tanit = 0;                                                                     // tanıtma beklemeyi gerektirmez: ilk basışta biter
        elGizle(); bosta = 0;
        if (kilit) return;
        if (Z.is === 'yuru') { if (Z.t > SURE.yuru * 0.35) sirada = yon; return; }      // adımın sonuna doğru gelen basış unutulmaz, hemen ardından yürür
        if (Z.is !== 'dur') return;
        adim(yon);
    }
    function adim(yon) {
        const x = T.x, y = T.y, r = T.dene(yon);
        if (r.sonuc === 'yok') return;
        Object.assign(Z, { yon, t: 0, x, y, bx: x, by: y, hx: r.x, hy: r.y });
        const yerinde = ['iste', 'selam', 'ver'].includes(r.sonuc);                    // dostuna uzanır, yerine döner
        if (r.sonuc !== 'iste' && r.sonuc !== 'selam') seritEkle(yon, r.sonuc === 'kaza');
        Z.esya = -1; Z.dost = r.dost;
        if (r.sonuc === 'kaza') { Z.is = 'carp'; Z.engel = r.engel; kilit = true; } else if (yerinde) { Z.is = 'uzan'; Z.ne = r.sonuc; } else {
            Z.is = 'yuru'; Z.esya = r.dost >= 0 ? -1 : r.esya;
            if (r.sonuc === 'vardi') {
                kilit = true; Z.vardi = true;
                if (r.dost >= 0) {                                                     // dostun üstüne çıkmaz, yanında durur; fındıkta üstüne kadar yürür
                    const [dx, dy] = MinikMotor.YON[yon];
                    Z.hx = r.x - dx * 0.52; Z.hy = r.y - dy * 0.46;
                }
            }
        }
        kap.dataset.hal = Z.is;
    }
    // Basılan yönler: çocuğun kodu
    function seritEkle(yon, hatali) {
        const i = h('i', 'mk-kod mk-' + yon + (hatali ? ' hatali' : ''), el.serit);
        i.appendChild(okSimge(yon));
        while (el.serit.children.length > D.kodSay) el.serit.firstChild.remove();
    }

    function kazaOldu() {
        if (Z.engel) salla = { x: Z.hx, y: Z.hy, t: 0 };
        Z.is = 'sersem'; Z.t = 0;
        el.serit.classList.add('dagil');
        el.durum.textContent = 'Olmadı, Zıp başa döndü.';
    }
    function basaVardi() {
        dostHal = [];
        Object.assign(Z, { is: 'dur', t: 0, x: T.bas.x, y: T.bas.y, yon: 'D' });
        sepetYaz();
        el.serit.textContent = ''; el.serit.classList.remove('dagil');
        kilit = false;
        bosta = T.kaza >= YARDIM[T.yas] ? BOSTA[T.yas] - 0.5 : 0;
    }
    function vardi() {
        const no = T.no, yas = T.yas, son = no + 1 >= MinikMotor.say(yas), n = son ? MinikMotor.say(yas) : no + 1;
        Object.assign(Z, { is: 'sevin', t: 0, yon: 'D' });
        if (Z.dost >= 0) dostHal[Z.dost] = 'mutlu';
        cb.onCorrect();                                                                // sayar ve sevinç sesini çalar
        [...el.serit.children].forEach((k, i) => { k.style.setProperty('--i', i); k.classList.add('parla'); });
        const p = ekrandaki(Z.x, Z.y - 0.5);
        if (typeof Particles !== 'undefined') Particles.stars(p.x, p.y, 14);
        // Kayıt gösteriden ÖNCE yazılır: çocuk sevinirken çıkarsa bölüm yitmez
        K.y[yas] = son ? 0 : no + 1;
        if (son) K.b[yas] = 1;
        yaz();
        const s = MinikMotor.yildiz(yas, K.b[yas] ? MinikMotor.say(yas) : n);
        if (s > Progress.getLevelStars(id, YAS.indexOf(yas) + 1)) Progress.setLevelStars(id, YAS.indexOf(yas) + 1, s);
        el.durum.textContent = 'Aferin, vardın!';
        sonra(ov, 0.45);
        sonra(() => {
            if (!son) { bolumAc(yas, no + 1); return; }
            cb.onLevelRepeat(3);
            if (typeof AudioManager !== 'undefined') AudioManager.play('complete');
            ov();
            if (typeof Particles !== 'undefined') Particles.celebrate();
            girisAc(yas);
        }, SURE.sevinc);
    }

    const sepetYaz = () => [...el.sepet.children].forEach((f, i) => f.classList.toggle('dolu', i < T.esyalar.filter((_, k) => alindi(k)).length));

    // ------------------------------------------------------------ gösteren el
    function elGizle() {
        if (elYon && el.dugme[elYon]) el.dugme[elYon].classList.remove('goster');
        elYon = null;
        if (el && el.el) el.el.hidden = true;
    }
    function elGoster() {
        const y = T && T.ipucu();
        if (!y || elYon === y) return;
        elGizle();
        elYon = y;
        el.dugme[y].classList.add('goster');
        el.el.hidden = false;
        elKoy();
        ziplat(el.el, 'oyna');
    }
    function elKoy() {
        if (!elYon) return;
        const a = kap.getBoundingClientRect(), b = el.dugme[elYon].getBoundingClientRect();
        el.el.style.left = (b.left - a.left + b.width * 0.52) + 'px';
        el.el.style.top = (b.top - a.top + b.height * 0.5) + 'px';
    }

    // ------------------------------------------------------------ yerleşim: bütün yerler buradan
    function yerlestir() {
        if (!kap) return;
        const W = kap.clientWidth, H = kap.clientHeight;
        if (!W || !H) return;
        const dik = W < H * 1.02, basik = !dik && H < 430, st = getComputedStyle(kap), pay = basik ? 8 : 12;
        const sol = Math.max(pay, parseFloat(st.getPropertyValue('--sol')) || 0), sag = Math.max(pay, parseFloat(st.getPropertyValue('--sag')) || 0);
        kap.dataset.bicim = basik ? 'basik' : dik ? 'dik' : 'yan';
        const o = Math.min(2, window.devicePixelRatio || 1);
        el.arka.width = el.tuval.width = Math.round(W * o); el.arka.height = el.tuval.height = Math.round(H * o);
        zemin = false;
        if (!T) { D = { W, H, o }; ciz(); return; }

        const ust = basik ? 54 : 68, ara = basik ? 10 : 14;
        // Tuşlar: ekranda yalnız gerekenler, klavyedeki yerleriyle; boş sütun ve satır kapanır
        const tek = (i) => [...new Set(T.tuslar.map((y) => YER[y][i]))].sort(), X = tek(0), Y = tek(1);
        const pw = dik ? W - sol - sag : Math.min(W * 0.40, H * 1.02), ph = dik ? Math.min(H * 0.36, 460) : H - ust - pay;
        const b = Math.floor(Math.min((pw - ara * (X.length - 1)) / X.length, (ph - ara * (Y.length - 1)) / Y.length, dik ? W * 0.34 : 230, 230));
        const tw = b * X.length + ara * (X.length - 1), th = b * Y.length + ara * (Y.length - 1);
        const tx = dik ? (W - tw) / 2 : W - sag - pw + (pw - tw) / 2, ty = dik ? H - pay - th - (ph - th) * 0.25 : ust + (H - ust - pay - th) * 0.62;
        for (const y of T.tuslar) {
            const s = el.dugme[y].style, i = X.indexOf(YER[y][0]), j = Y.indexOf(YER[y][1]);
            s.left = tx + i * (b + ara) + 'px'; s.top = ty + j * (b + ara) + 'px'; s.width = s.height = b + 'px';
        }
        // Zıp'ın resmi: ok düzeninin boş sol üst köşesi; tek sütun ya da tek satırda tuşların üstü, yer yoksa gizli
        const kose = X.length === 3 && Y.length === 2 && T.tuslar.includes('U'), be = Math.floor(Math.min(kose ? b * 0.86 : b * 0.72, kose ? 170 : ty - ust - ara - 4, 170));
        el.ben.hidden = be < 56 || (dik && !kose);
        Object.assign(el.ben.style, { width: be + 'px', height: be + 'px', left: (kose ? tx + (b - be) / 2 : tx + (tw - be) / 2) + 'px', top: (kose ? ty + b - be : ty - ara - be) + 'px' });
        // Kod şeridi yolun altında, yol geri kalan yerde
        const kod = Math.round(basik ? 34 : Math.max(38, Math.min(60, H * 0.066))), sagSinir = dik ? W - sag : W - sag - pw - (basik ? 10 : 18), altSinir = dik ? Math.min(ty, H - ph) - 10 : H - pay;
        const sy = altSinir - kod - 4, bw = sagSinir - sol, bh = sy - ust - 6;
        Object.assign(el.serit.style, { left: sol + 'px', top: sy + 'px', width: bw + 'px', height: kod + 'px' });
        kap.style.setProperty('--kod', kod + 'px');
        const TEPE = 0.66, c = Math.floor(Math.min(bw / (T.en + 0.16), bh / (T.boy + TEPE + 0.1), 210));       // TEPE: en üst sırada Zıp'ın başı ve yıldızı sığsın
        D = { W, H, o, c, x: sol + (bw - c * T.en) / 2, y: ust + TEPE * c + (bh - c * (T.boy + TEPE)) / 2, kodSay: Math.max(4, Math.floor(bw / (kod + 6))) };
        while (el.serit.children.length > D.kodSay) el.serit.firstChild.remove();
        elKoy();
        ciz();
    }
    const ekrandaki = (x, y) => { const k = kap.getBoundingClientRect(); return { x: k.left + D.x + (x + 0.5) * D.c, y: k.top + D.y + (y + 0.5) * D.c }; };

    // ------------------------------------------------------------ sahne
    function desenAl(dunya) {
        for (const ad of ['dis_' + dunya, 'kare']) if (G && !desen[ad]) G.yukle(ad).then(() => { desen[ad] = true; zemin = false; ciz(); }, () => {});
    }
    function doldur(x, ad, duz, k) {                                                   // k: desenin ekrandaki eni (css pikseli)
        const r = G && G.resim(ad);
        if (!r) return duz;
        const p = x.createPattern(r, 'repeat');
        p.setTransform(new DOMMatrix().scale(k / r.width));
        return p;
    }
    function kutu(x, a, b, w, y, r) {
        x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + y, r); x.arcTo(a + w, b + y, a, b + y, r); x.arcTo(a, b + y, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
    }
    function zeminCiz() {                                                              // değişmeyen katman: bir kez çizilir
        const x = el.arka.getContext('2d'), c = D.c;
        x.setTransform(D.o, 0, 0, D.o, 0, 0);
        const dunya = T.dunya;
        x.fillStyle = doldur(x, 'dis_' + dunya, DUZ[dunya][0], Math.max(250, c * 2.6));
        x.fillRect(0, 0, D.W, D.H);
        const p = c * 0.035, r = c * 0.2;
        for (let j = 0; j < T.boy; j++) {
            for (let i = 0; i < T.en; i++) {
                const k = T.kare(i, j);
                if (k === '#' || (k === 'e' && T.yas !== 5)) continue;
                const a = D.x + i * c + p, b = D.y + j * c + p, w = c - 2 * p;
                // Suda tek tek duran tahta: nilüfer yaprağı, kum adacığı, buz parçası (üçer çeşit). Resim inmediyse düz kare
                if (!(G && G.ciz(x, `kare_${dunya}_${(i * 2 + j) % 3}`, D.x + (i + 0.5) * c, D.y + (j + 0.47) * c, c / 100))) {
                    x.fillStyle = 'rgba(40, 45, 70, .16)'; kutu(x, a, b + c * 0.10, w, w, r); x.fill();
                    x.fillStyle = GOLGE[dunya]; kutu(x, a, b + c * 0.055, w, w, r); x.fill();
                    x.fillStyle = DUZ[dunya][1]; kutu(x, a, b, w, w, r); x.fill();
                    x.lineWidth = Math.max(1.5, c * 0.02); x.strokeStyle = 'rgba(255, 255, 255, .7)'; kutu(x, a + c * 0.02, b + c * 0.02, w - c * 0.04, w - c * 0.04, r * 0.9); x.stroke();
                }
                if ('HAB'.includes(k)) {                                           // nereye; renkli halka yalnız Zıp'ındır (benCiz)
                    x.lineWidth = c * 0.035; x.strokeStyle = 'rgba(255, 255, 255, .85)';
                    x.beginPath(); x.ellipse(a + w / 2, b + w * 0.60, w * 0.36, w * 0.25, 0, 0, 7); x.stroke();
                }
            }
        }
        zemin = true;
    }
    // Ayağı karenin alt ortasına basan parça; en: karenin kaçta kaçı (boy: true ise boyu)
    function parca(x, ad, cx, cy, olcu, boy, a) {
        const q = G && G.olcu(ad);
        const k = q ? olcu * D.c / (boy ? q.h : q.w) : 0, X = D.x + (cx + 0.5) * D.c, Y = D.y + (cy + 0.80) * D.c;
        if (q && G.ciz(x, ad, X, Y, k, a)) return;
        if (/^(zip|el)/.test(ad) || /_(bekle|mutlu)$/.test(ad)) x.fillStyle = /^zip/.test(ad) ? '#F28A2E' : '#8E7CC3'; else x.fillStyle = '#5C7A4A';
        x.beginPath(); x.arc(X, Y - D.c * 0.32, D.c * 0.3, 0, 7); x.fill();            // resim inmediyse düz yuvarlak: oyun yine oynanır
    }
    function zipCiz(x) {
        const yan = Z.yon === 'L' || Z.yon === 'R', taraf = yan ? 'yan' : Z.yon === 'U' ? 'arka' : 'on', a = Z.yon === 'L' ? { aynala: true } : { };
        const golge = (cx, cy, o) => { x.fillStyle = `rgba(40, 35, 60, ${0.22 * o})`; x.beginPath(); x.ellipse(D.x + (cx + 0.5) * D.c, D.y + (cy + 0.80) * D.c, D.c * 0.24 * o, D.c * 0.09 * o, 0, 0, 7); x.fill(); };
        let ad = `zip_${taraf}_dur_${Math.floor(saat * 1.6) % 2}`, dy = 0;
        if (Z.is === 'yuru' || Z.is === 'carp' || Z.is === 'uzan') ad = `zip_${taraf}_yuru_${Math.floor(Z.yol * 6) % 6}`;
        if (Z.is === 'sersem' || Z.is === 'don') { ad = `zip_sersem_${Math.floor(saat * 6) % 2}`; delete a.aynala; }
        if (Z.is === 'don') { const t = Math.min(1, Z.t / SURE.don); dy = -Math.sin(t * Math.PI) * 0.85; }
        if (Z.is === 'sevin') { ad = `zip_sevinc_${Math.floor(Z.t * 7) % 4}`; delete a.aynala; dy = -Math.abs(Math.sin(Z.t * 7)) * 0.10; }
        // Bölüm başında ve uzun beklemede zıplayıp el sallar: "yürüyen benim"
        const sek = tanit > 0 ? 1 - tanit / SURE.tanit : Z.is === 'dur' && bosta > 0 && (bosta % 4) > 3 ? bosta % 1 : -1;
        if (sek >= 0 && Z.is === 'dur') { ad = `zip_sevinc_${Math.floor(sek * 12) % 4}`; delete a.aynala; dy = -Math.abs(Math.sin(sek * Math.PI * (tanit > 0 ? 3 : 2))) * 0.14; }
        const buyuk = tanit > 0 ? 1 + 0.16 * Math.sin(Math.min(1, sek * 1.1) * Math.PI) : 1;
        halkaCiz(x);
        golge(Z.x, Z.y, 1 + dy * 0.5);
        parca(x, ad, Z.x, Z.y + dy, BOY.zip * buyuk, true, a);
        // Aldığı yiyecekler yanında gelir; sahibine verince eksilir
        if (T.findik || Z.is === 'sersem' || Z.is === 'don' || Z.is === 'carp') return;
        T.dostlar.filter((d, i) => d.ister >= 0 && alindi(d.ister) && !(T.doyan & (1 << i) && dostHal[i] === 'mutlu')).forEach((d, i) => esyaCiz(x, T.esyalar[d.ister].ad, Z.x + (Z.yon === 'L' ? 0.32 : -0.32), Z.y - 0.10 - i * 0.36 + dy, 0.36));
    }
    // Ayağının altında onunla yürüyen ışıklı halka
    function halkaCiz(x) {
        if (Z.is === 'don') return;
        const c = D.c, n = 1 + Math.sin(saat * 4) * 0.05, X = D.x + (Z.x + 0.5) * c, Y = D.y + (Z.y + 0.76) * c;
        x.beginPath(); x.ellipse(X, Y, c * 0.42 * n, c * 0.20 * n, 0, 0, 7);
        x.fillStyle = 'rgba(255, 226, 110, .55)'; x.fill();
        x.lineWidth = c * 0.075; x.strokeStyle = BEN2; x.stroke();
        x.lineWidth = c * 0.045; x.strokeStyle = BEN; x.stroke();
    }
    // Tepesinde sallanan yıldız: yalnız Zıp'ta vardır, onunla gezer, her şeyin üstüne çizilir. Ok DEĞİL: yön tuşu sanılırdı
    function yildizCiz(x) {
        if (Z.is === 'don' || Z.is === 'sersem' || Z.is === 'sevin') return;
        const c = D.c, e = c * (tanit > 0 ? 0.26 : 0.205), X = D.x + (Z.x + 0.5) * c, Y = D.y + (Z.y - (tanit > 0 ? 0.80 : 0.57)) * c + Math.sin(saat * 5) * c * 0.03, don = Math.sin(saat * 2.5) * 0.14 - Math.PI / 2;
        x.beginPath();
        for (let i = 0; i < 10; i++) { const u = i % 2 ? e * 0.52 : e, a = don + i * Math.PI / 5; x[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * u, Y + Math.sin(a) * u); }
        x.closePath();
        x.lineJoin = 'round';
        x.lineWidth = c * 0.115; x.strokeStyle = '#FFF'; x.stroke();
        x.lineWidth = c * 0.055; x.strokeStyle = BEN2; x.stroke();
        x.fillStyle = BEN; x.fill();
    }
    // Eşya, Zıp kareye varınca alınmış sayılır (kural basışta işler)
    const alindi = (i) => !!(T.alinan & (1 << i)) && !(Z.is === 'yuru' && Z.esya === i);
    // Yiyecek ve fındık: ortası (cx, cy), uzun kenarı karenin `boy` kadarı
    function esyaCiz(x, ad, cx, cy, boy, X, Y) {
        const q = G && G.olcu(ad), c = D.c;
        const px = X === undefined ? D.x + (cx + 0.5) * c : X, py = Y === undefined ? D.y + (cy + 0.5) * c : Y;
        if (q) { const k = boy * c / Math.max(q.w, q.h); if (G.ciz(x, ad, px - (q.x + q.w / 2) * k, py - (q.y + q.h / 2) * k, k)) return; }
        x.fillStyle = '#9A5B2E'; x.beginPath(); x.arc(px, py, boy * c * 0.42, 0, 7); x.fill();
    }

    function ciz() {
        const x = el.tuval.getContext('2d');
        if (ekran !== 'oyun' || !T || !D || !D.c) return;
        if (!zemin) zeminCiz();
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, el.tuval.width, el.tuval.height);
        x.scale(D.o, D.o);
        const L = [];
        for (let j = 0; j < T.boy; j++) for (let i = 0; i < T.en; i++) if (T.kare(i, j) === 'e') L.push([j, () => {
            const ad = T.engelAdi(i, j), s = salla && salla.x === i && salla.y === j ? Math.sin(salla.t * 26) * 0.16 * Math.max(0, 1 - salla.t / 0.7) : 0;
            parca(x, ad, i, j + 0.04, ENGEL_EN[ad], false, s ? { don: s } : null);
        }]);
        T.esyalar.forEach((g, i) => { if (!alindi(i)) L.push([g.y - 0.01, () => {
            x.fillStyle = 'rgba(40, 35, 60, .16)'; x.beginPath(); x.ellipse(D.x + (g.x + 0.5) * D.c, D.y + (g.y + 0.78) * D.c, D.c * 0.22, D.c * 0.07, 0, 0, 7); x.fill();
            esyaCiz(x, g.ad, g.x, g.y - Math.abs(Math.sin(saat * 2.4 + i)) * 0.07, T.findik ? 0.50 : 0.60);
        }]); });
        T.dostlar.forEach((d, i) => L.push([d.y + 0.02, () => {
            const hal = dostHal[i], mutlu = hal === 'mutlu';
            parca(x, `${d.ad}_${mutlu ? 'mutlu' : 'bekle'}`, d.x + (hal === 'yok' ? Math.sin(saat * 22) * 0.07 : 0), d.y - (mutlu ? Math.abs(Math.sin(saat * 6 + i)) * 0.08 : 0), mutlu ? BOY.mutlu : BOY.dost, true);
            if (d.ister >= 0 && !mutlu) baloncuk(x, d, hal === 'yok');
        }]));
        // Bölüm başında sahne kararır, Zıp ışıkta kalır
        const isik = tanit > 0 ? Math.min(1, tanit * 4, (SURE.tanit - tanit) * 6 + 0.4) : 0;
        if (isik) L.push([98, () => { x.fillStyle = `rgba(14, 30, 66, ${0.50 * isik})`; x.fillRect(0, 0, D.W, D.H); }]);
        L.push([isik || Z.is === 'don' ? 99 : Z.y + 0.03, () => zipCiz(x)]);
        L.sort((a, b) => a[0] - b[0]).forEach((p) => p[1]());
        yildizCiz(x);
    }
    // Dostun düşünce balonu: sevdiği yiyecek
    function baloncuk(x, d, buyuk) {
        const c = D.c, w = c * (buyuk ? 0.62 : 0.52), X = Math.min(D.W - w - 6, D.x + (d.x + 0.62) * c), Y = Math.max(6, D.y + (d.y - 0.42) * c);
        x.fillStyle = '#FFF'; x.strokeStyle = 'rgba(60, 50, 90, .35)'; x.lineWidth = Math.max(1.5, c * 0.018);
        kutu(x, X, Y, w, w, w * 0.42); x.fill(); x.stroke();
        esyaCiz(x, T.esyalar[d.ister].ad, 0, 0, 0.72 * w / c, X + w / 2, Y + w / 2);
    }

    // ------------------------------------------------------------ zaman
    function kare(an) {
        raf = requestAnimationFrame(kare);
        const dt = Math.min(0.5, (an - sonAn) / 1000 || 0);                             // yavaş bilgisayarda kare düşer ama oyun ağır çekime girmez; hareketler bitiş anına sıkışır
        sonAn = an; saat += dt;
        const hazir = isler.filter((i) => (i.t -= dt) <= 0);
        isler = isler.filter((i) => i.t > 0);
        for (const i of hazir) i.f();
        if (ekran !== 'oyun' || !T) return;
        if (tanit > 0) tanit = Math.max(0, tanit - dt);
        ilerle(dt);
        if (!raf || ekran !== 'oyun') return;
        if (kap.dataset.hal !== Z.is) kap.dataset.hal = Z.is;
        if (Z.is !== 'dur' || salla || tanit || dostHal.length || ++bosKare % 3 === 0) ciz();             // Zıp dururken saniyede 20 kare yeter
    }
    function ilerle(dt) {
        Z.t += dt; Z.yol = (Z.yol || 0) + dt / SURE.yuru * 0.62;
        if (salla && (salla.t += dt) > 0.7) salla = null;
        const git = (t) => { Z.x = Z.bx + (Z.hx - Z.bx) * t; Z.y = Z.by + (Z.hy - Z.by) * t; };
        if (Z.is === 'yuru') {
            const t = Math.min(1, Z.t / SURE.yuru);
            git(t);
            if (t < 1) return;
            const g = Z.esya;
            Z.is = 'dur'; Z.esya = -1;
            if (g >= 0) { sepetYaz(); const p = ekrandaki(Z.x, Z.y - 0.2); if (typeof Particles !== 'undefined') Particles.sparkle(p.x, p.y, 10); }
            if (Z.vardi) { vardi(); return; }
            if (sirada) { const y = sirada; sirada = null; adim(y); }
        } else if (Z.is === 'carp') {
            const t = Math.min(1, Z.t / SURE.carp);
            git(t * (Z.engel ? 0.44 : 0.56));
            if (t >= 1) kazaOldu();
        } else if (Z.is === 'sersem') {
            if (Z.t < SURE.sersem) return;
            Object.assign(Z, { is: 'don', t: 0, bx: Z.x, by: Z.y, hx: T.bas.x, hy: T.bas.y });
        } else if (Z.is === 'don') {
            const t = Math.min(1, Z.t / SURE.don);
            git(yumusak(t));
            if (t >= 1) basaVardi();
        } else if (Z.is === 'uzan') {
            const t = Math.min(1, Z.t / SURE.uzan);
            git(Math.sin(t * Math.PI) * 0.34);
            if (Z.ne && t > 0.45) {
                const i = Z.dost, d = T.dostlar[i], p = ekrandaki(d.x, d.y - 0.3);
                if (Z.ne === 'ver') { dostHal[i] = 'mutlu'; if (typeof Particles !== 'undefined') Particles.stars(p.x, p.y, 8); } else if (Z.ne === 'iste') { dostHal[i] = 'yok'; sonra(() => { if (dostHal[i] === 'yok') delete dostHal[i]; }, 0.7); }
                Z.ne = '';
            }
            if (t >= 1) Object.assign(Z, { is: 'dur', x: Z.bx, y: Z.by });
        } else if (Z.is === 'dur' && !kilit && !document.hidden) {
            bosta += dt;
            if (bosta > BOSTA[T.yas]) elGoster();
        }
    }

    // ------------------------------------------------------------ giriş ve çıkış
    function init(alan, seviye, geri) {
        temizle();
        cb = geri; K = oku(); desen = {}; saat = 0; sonAn = 0;
        G = window.OYUN_GORSEL && window.OYUN_GORSEL[id] ? OyunGorsel.ac(id, { once: [] }) : null;
        if (G) window.OYUN_GORSEL[id].sayfalar.forEach((s) => G.yukle(s).catch(() => {}));      // ağ yoksa düz şekillerle oynanır; ciz() yeniden ister
        kur(alan);
        if (geri.otomatik) yasAc(YAS[seviye - 1] || 3); else girisAc();
        kap.focus({ preventScroll: true });
        raf = requestAnimationFrame(kare);
    }
    function temizle() {
        cancelAnimationFrame(raf); raf = 0;
        isler = [];
        dinleyen.forEach((f) => f()); dinleyen = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (window.OyunOku) OyunOku.sus();
    }
    function destroy() {
        temizle();
        if (kap) kap.remove();
        kap = null; el = null; T = null; zemin = false; G = null; ekran = 'giris';
    }

    return { id, levels, init, destroy };
})();
