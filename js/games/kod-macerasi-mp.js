/* ============================================
   OYUN: Kod Macerası (çevrim içi, 2 oyuncu) — Köpük ile Dalga: aynı sandığa iki robot
   --------------------------------------------
   İki çocuk AYNI deniz haritasını görür, tek kişilikteki gibi blok dizer (KmTezgah). Kurucu sarı Köpük, katılan lila Dalga.
   Sandığa ilk varan arkadaşını bekler (en çok 15 sn), sandık birlikte açılır, hazine ikisinin olur. Üç sandık.
   Ağ (js/multiplayer.js, kuralı değişmez): giden yalnız SUBMIT_MOVE (UP/DOWN/LEFT/RIGHT/RESET) ve LEAVE_LOBBY,
     gelen ROUND_UPDATE, NEW_ROUND, GAME_OVER, OPPONENT_LEFT. Sandığa varan ilk hamle turu bitirdiği için SON hamle elde tutulur (KmYaris.varis).
   Maçtan sonra varılamayan sandık ağsız, süresiz oynanır (telafi).
   Gönderim ve bekleme setTimeout ile yürür, çizim döngüsüne bağlı değildir: sekmesi gizli çocuk arkadaşını kilitlemesin.
   Kurallar: kod-macerasi-yaris.js · oda için harita: kod-macerasi-shared.js · stil: css/kod-macerasi.css (kmy-)
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. kod-macerasi.js)
try {
    if (!window.KmTezgah && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'kod-macerasi');
        location.replace(location.pathname);
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global KmTezgah, KmYaris, Multiplayer, Lobby */

const KodMacerasiMP = (() => {
    const id = 'kod-macerasi';
    const SURE = { yuru: 0.30, surukle: 0.2, ara: 0.04, carp: 0.30, bekle: 0.40, donus: 0.45 };        // yanlış program en çok 1,3 sn sürer
    const BEKLE = 15000;                    // ms: önce varan arkadaşını en çok bu kadar bekler
    const ARALIK = 60;                      // ms: hamleler tek tek gider; arka arkaya giden iki hamle ağdaki eski yeri okur
    const GECIK = 4000;                     // ms: son hamleden sonra yanıt gelmediyse söylenir
    const KG = 72;                          // sahnedeki bir karenin genişliği (kod-macerasi-cizim.js)
    const ILK = ['Okları diz, Başlat\'a bas!', 'Aynı ok üç kez mi? Tekrarla kutusu kısaltır.', 'Yol kendini tekrarlıyor. Tekrarla kutusunu dene!'];
    const BEKLIYOR = 'Arkadaşın sandığa vardı, seni bekliyor!';
    const HAL = { diz: 'blok diziyor', yuru: 'yürüyor', bastan: 'baştan deniyor', vardi: 'vardı' };

    const { h, ikon, resim, ses } = window.KmTezgah || {};       // eski sekme: sayfa zaten yenileniyor
    const an = () => performance.now();

    let alan = null, T = null, el = {}, sahne = null, saat = new Set();
    let ben = 'host', arkadas = 'Arkadaşın', toplam = 3;         // ben: 'host' | 'guest'
    let puan = { host: 0, guest: 0 }, yildizlar = [], hazineler = [];
    let tur = 0, O = null, RO = null, ortak = true;              // O: benim haritam, RO: arkadaşınki (eski sürüm kurduysa farklıdır)
    let V = null, elde = null, eldeSaat = 0, eldeAn = 0, agYer = null, kuyruk = [], kuyrukSaat = 0;
    let turBitti = false, acildi = false, kart = null, oyunBitti = false;
    let D = null;                                                // arkadaşın robotu: { ag: ağdaki yeri, yol: yürüyeceği kareler, is: şimdiki hareketi, hal, sonAn, ayri, taraf, yan }
    let haritalar = [], tek = false, sonKart = null, tekrarBilir = false;       // tek: maç bitti, açılamayan sandık ağsız oynanıyor
    let gelis = null, sozAn = 0, sozSimdi = '', haber = false, ziplaAn = 0;       // haber: BEKLIYOR sözü daha okunmadı

    const oteki = (r) => (r === 'host' ? 'guest' : 'host');
    const portre = (r) => (r === 'host' ? 'kod-macerasi' : 'kod-macerasi-mp');
    const adi = (r) => (r === ben ? 'Sen' : arkadas);
    function zaman(f, ms) { const s = setTimeout(() => { saat.delete(s); if (T) f(); }, ms); saat.add(s); return s; }
    function sus(s) { clearTimeout(s); saat.delete(s); return 0; }

    // ---------------------------------------------------------------- kuruluş
    function init(kap, veri) {
        destroy();
        alan = kap;
        ben = veri.yourRole === 'guest' ? 'guest' : 'host';
        arkadas = String(veri.opponentName || 'Arkadaşın').slice(0, 20);
        toplam = Number(veri.totalRounds) || 3;
        puan = { host: 0, guest: 0 }; yildizlar = []; hazineler = []; haritalar = []; tur = 0; oyunBitti = tek = false; sonKart = null;
        try { tekrarBilir = tekrarBilir || /"[3-6]-1"/.test(localStorage.getItem('kodmacerasi_ilerleme')); } catch (e) { /* depolama kapalı */ }       // yalnız okunur
        kap.replaceChildren();
        T = KmTezgah.kur(kap, { adim: false, sure: SURE, portre: portre(ben), sahne: { benim: ben === 'host' ? 'kopuk' : 'dalga', dost: true } }, {
            ust: ustKur, vardi, yanlis: () => ses('pop'), adimAtti, basaDondu, kare, tus: tusOnce, isaret, yerles: () => { if (el.alt) altYeri(); return 0; },
        });
        sahne = T.sahne;
        el = Object.assign(T.el, el);
        el.kok.classList.add('kod-mp-row', 'kmy');
        el.kok.dataset.ben = ben;
        el.program.dataset.yardim = '0';
        el.kok.append(el.alt = h('div', { class: 'kmy-alt', 'aria-live': 'polite' }));
        el.panel.prepend(el.raf = h('div', { class: 'kms-kutu kms-hazinelik kmy-raf' }, h('div', { class: 'kms-baslik' }, h('span', { text: 'Hazineler' }), el.rafSayi = h('span', { class: 'kms-sayac' })), el.gozler = h('div', { class: 'kms-gozler' })));
        el.tuval.addEventListener('pointerdown', dokun);
        Multiplayer.on('ROUND_UPDATE', turHaberi);
        Multiplayer.on('NEW_ROUND', (d) => { if (T && !oyunBitti && Number(d.round) > tur) turKur(d); });
        Multiplayer.on('GAME_OVER', bitis);
        Multiplayer.on('OPPONENT_LEFT', ayrildi);
        turKur({ ...veri, round: Number(veri.currentRound) || 1 });
    }

    function destroy() {
        if (T) { try { Multiplayer.offAll(); } catch (e) { /* ağ kapalı */ } }
        saat.forEach(clearTimeout); saat = new Set();
        kuyruk = []; kuyrukSaat = eldeSaat = 0; elde = null; kart = null; gelis = null; sozSimdi = ''; haber = false;
        if (T) T.kapat();
        T = sahne = V = D = O = RO = null;
        el = {};
    }

    /** Sahnenin üstü: tur sayısı + iki kulvar, yanında robotun sözü. */
    function ustKur(konus) {
        el.kulvar = {};
        const satir = (r) => {
            const k = el.kulvar[r] = { yuz: h('span', { class: 'kmy-yuz' }, resim('kopuk_portre', '', portre(r))), sayi: h('b', { text: '0' }), hal: h('span', { class: 'kmy-hal' }) };
            k.kok = h('div', { class: `kmy-kulvar kmy-${r}`, role: 'img' }, h('span', { class: 'kmy-ad', text: adi(r) }), k.hal, h('span', { class: 'kmy-yol' }, h('i'), k.yuz), h('span', { class: 'kmy-puan' }, ikon('bayrak'), k.sayi));
            return k.kok;
        };
        el.tur = h('span', { class: 'kod-mp-round' });
        const ust = h('div', { class: 'kms-ust' }, h('div', { class: 'kms-dunya kmy-pano' }, el.tur, h('div', { class: 'kmy-kulvarlar' }, satir(ben), satir(oteki(ben))), h('button', { type: 'button', class: 'kmy-don', birak: () => sonKart && sonKart() }, 'Karta dön')), konus);
        return [ust];
    }

    // ---------------------------------------------------------------- sandık (tur)
    const sayi = (s) => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) % 99991; return n; };       // iki ekranda aynı süs, aynı hazine

    function turKur(d) {
        saat.forEach(clearTimeout); saat = new Set();
        kuyruk = []; kuyrukSaat = eldeSaat = 0; elde = null; turBitti = acildi = haber = false; gelis = null; D = null;
        tur = Number(d.round) || 1;
        puan = { host: Number(d.hostScore) || 0, guest: Number(d.guestScore) || 0 };
        const sandik = Math.min(3, tur);
        O = KmYaris.oku(d.myPuzzle, sandik) || KmYaris.oku(KmYaris.uret(6, sandik), sandik);         // bozuk bulmaca: çocuk yine oynasın
        RO = KmYaris.oku(d.opPuzzle, sandik);
        ortak = KmYaris.ayni(O, RO);
        V = KmYaris.varis({ sinir: ortak ? 1 : 2, bekle: BEKLE });
        agYer = { ...O.H.bas };
        const tohum = sayi(O.iz + O.x0 + O.y0 + tur);
        el.kok.dataset.tur = tur;
        el.alt.replaceChildren();
        T.bolum({ B: { yuva: O.yuva, ilk: ILK[sandik - 1] }, H: O.H, hedef: O.hedef, bloklar: sandik > 1 ? 'tekrar' : 'ok', dunya: sandik, tohum });
        hazineler[tur - 1] = { ad: `${sandik - 1}${tohum % 5}`, bulundu: false };
        haritalar[tur - 1] = { O, sandik, tohum };
        sahne.bekleme(null);
        sahne.etiket('Sen', 3);
        sahne.dost.gorunur = ortak;
        const yer = agdan(RO, d.opRobotPos);
        D = { ag: RO ? { ...RO.H.bas } : null, yol: [], is: null, hal: 'diz', sonAn: an(), ayri: 0, taraf: 1 };
        el.tur.textContent = `Tur ${tur}/${toplam}`;
        el.tuval.setAttribute('aria-label', `${tur}. sandık, ${toplam} sandıktan. ${O.H.en} sütun, ${O.H.boy} satır kumluk. Robotunu sandığa götür.`);
        rafCiz();
        kulvarCiz();
        T.payla();
        if (yer) rakipYuru(yer);                    // geç kalan: arkadaş çoktan yola çıkmış olabilir
    }
    function rafCiz(yeni) {
        el.rafSayi.replaceChildren(h('span', { text: `${hazineler.filter((q) => q && q.bulundu).length}/${toplam}` }));
        el.gozler.style.setProperty('--goz', toplam);
        el.gozler.replaceChildren(...Array.from({ length: toplam }, (_, i) => {
            const q = hazineler[i];
            return h('span', { class: (q && q.bulundu ? 'var' : 'yok') + (i === yeni ? ' yeni' : '') }, q ? sahne.hazineResmi(q.ad, 56) : h('b', { text: '?' }));
        }));
    }

    // ---------------------------------------------------------------- giden hamleler
    /** onay: sunucu hamleyi yazınca çağrılır (bağ kopuksa, gelince). */
    function gonder(ad, onay) {
        kuyruk.push([ad, onay]);
        if (!kuyrukSaat) kuyrukGonder();
    }
    function kuyrukGonder() {
        kuyrukSaat = 0;
        const [move, onay] = kuyruk.shift() || [];
        if (!move) return;
        try { Promise.resolve(Multiplayer.send('SUBMIT_MOVE', { move })).catch(() => {}).then(onay); } catch (e) { /* ağ kapalı: oyun ekranda sürer */ }
        kuyrukSaat = zaman(kuyrukGonder, ARALIK);
    }
    const uzakta = (y) => O.uzak(y.x, y.y);

    /** Robotum bir kareye yürümeye başladı. Sandığa giren hamle gönderilmez, elde tutulur. */
    function adimAtti(yon, d) {
        if (turBitti || tek) return;
        if (d.bitti) { elde = KmYaris.AD[yon]; return; }
        agYer = { x: d.x, y: d.y };
        const v = V, onunde = uzakta(agYer) <= 1;
        if (!onunde) V.adim(uzakta(agYer), an());
        gonder(KmYaris.AD[yon], onunde ? () => onaylandi(v) : undefined);
        kulvarCiz();
    }
    /** Sunucu, sandığın önüne bastığımı yazdı: arkadaşım da artık görüyor. */
    function onaylandi(v) {
        if (v !== V || turBitti || tek || uzakta(agYer) > 1) return;
        const ms = V.adim(1, an());
        if (ms && elde) bekleyis(ms);
    }
    /** Robotum başa döndü ya da dönüyor: ağdaki yeri de başa alınır. Gönderilmemiş hamlelerin hükmü kalmaz. */
    function basaDondu() {
        if (!V || turBitti || tek) return;
        const bas = O.H.bas, bekleyen = kuyruk.length > 0;
        if (!bekleyen && agYer.x === bas.x && agYer.y === bas.y) return;
        kuyruk = [];
        gonder('RESET');
        agYer = { ...bas };
        V.adim(uzakta(bas), an());
        kulvarCiz();
    }

    // ---------------------------------------------------------------- birlikte açma
    /** Programım sandığa vardı. */
    function vardi(blok, yildiz) {
        yildizlar[tur - 1] = yildiz;
        if (tek) { telafiBitti(); return; }
        if (turBitti) { yerles(); return; }
        const ms = V.vardim(an());
        eldeAn = an();
        kulvarCiz();
        if (ms <= 0) { sonHamle(); T.soyle('Sandığa vardın!', 'iyi'); return; }
        bekleyis(ms);
        ses('star');
        ziplaAn = an();
    }
    /** Son hamle `ms` sonra gider. */
    function bekleyis(ms) {
        eldeSaat = sus(eldeSaat);
        eldeSaat = zaman(sonHamle, ms);
        T.soyle(V.tutan === 'arkadas' ? 'Sandığa ilk sen vardın! Arkadaşını bekle, birlikte açın.' : 'Sandığa vardın! Birlikte açıyorsunuz.', 'iyi');
    }
    function sonHamle() {
        eldeSaat = sus(eldeSaat);
        if (!elde || turBitti) return;
        const ms = V.doldu(an());            // önce arkadaşım varmıştı, bağım kopuk: hamlem onun önüne geçmesin (bkz. onaylandi)
        if (ms > 0) { eldeSaat = zaman(sonHamle, ms); T.soyle('Bağlantı bekleniyor…', 'uyari'); return; }
        gonder(elde);
        elde = null;
        agYer = { ...O.H.sandik };
        zaman(() => { if (!turBitti) T.soyle('Bağlantı bekleniyor…', 'uyari'); }, GECIK);
    }

    /** Beklerken robotuna dokunan çocuğun robotu zıplar (yalnız kendi ekranında). */
    function dokun(o) {
        if (T.durum !== 'kutla' || turBitti || tek) return;
        const k = el.tuval.getBoundingClientRect(), y = sahne.yer(sahne.robot.x, sahne.robot.y), b = Math.max(44, sahne.kareBoyu());
        if (Math.abs(o.clientX - k.left - y.x) > b * 0.7 || Math.abs(o.clientY - k.top - y.y + b * 0.4) > b) return;
        ziplaAn = an();
        sahne.robot.hal = 'sevinc'; sahne.robot.t = 0;
        sahne.kopur(5);
        ses('pop');
    }
    /** Tekrarla'yı ilk kez gören çocuğa 2. sandıkta düğmesi parlar; bir kez koyunca susar. */
    function isaret() {
        if (tekrarBilir || tur !== 2 || tek || !T) return null;
        if (/\d/.test(T.bak().program)) { tekrarBilir = true; return null; }
        return el.dugme.T;
    }

    // ---------------------------------------------------------------- arkadaş
    const agdan = (P, y) => (P && y && Number.isInteger(y.x) && Number.isInteger(y.y) ? { x: y.x - P.x0, y: y.y - P.y0 } : null);

    function turHaberi(d) {
        if (!T || !D || oyunBitti || Number(d.round) !== tur) return;          // geç gelen eski tur ya da NEW_ROUND'dan önceki yeni tur
        const y = agdan(RO, d.opRobotPos);
        if (y) rakipYuru(y);
        if (d.roundWinner && !turBitti) sandikAcilir(d.roundWinner === 'guest' ? 'guest' : 'host');
    }
    function rakipYuru(y) {
        const once = D.ag, kare_ = RO.uzak(y.x, y.y);
        if (y.x === once.x && y.y === once.y) return;
        if (kare_ === Infinity) return;                                       // haritada olmayan kare: bozuk veri
        if (D.hal === 'vardi' && kare_ > 1) haberKoy(false);
        D.ag = y; D.sonAn = an();
        const basta = y.x === RO.H.bas.x && y.y === RO.H.bas.y, uzak = Math.abs(y.x - once.x) + Math.abs(y.y - once.y);
        if (basta) { D.hal = 'bastan'; D.yol = uzak > 1 ? ['basa'] : [y]; } else {
            D.hal = 'yuru';
            D.yol.push(...(uzak > 1 ? KmYaris.yol(RO, once, y) || [y] : [y]));
        }
        if (kare_ > 0 && !turBitti) {
            const ms = V.rakip(kare_, an());
            if (ms === 0 && elde && T.durum === 'kutla') sonHamle();
            else if (ms > 0 && elde) bekleyis(ms);
        }
        kulvarCiz();
    }
    /** Arkadaş sandıkta bekliyor (ya da vazgeçti, başa döndü): robotum dururken söylenen söz bu olur, blok koyunca da kalır. */
    function haberKoy(bekliyor) {
        haber = bekliyor;
        T.ilkSoz(bekliyor ? BEKLIYOR : ILK[Math.min(3, tur) - 1], bekliyor ? 'haber' : '');
    }
    /** Arkadaşın robotu ekranda: kareler sırayla, 0,30 sn'de bir; geride kalırsa hızlanır. */
    function rakipKare(dt) {
        const R = sahne.dost;
        while (dt > 0) {
            if (!D.is) {
                const s = D.yol.shift();
                if (!s) { R.hal = turBitti && acildi ? 'sevinc' : 'dur'; if (R.hal === 'dur') R.yon = 'D'; break; }
                if (s === 'basa') D.is = { bal: { ax: R.x, ay: R.y, dy: R.dy }, b: RO.H.bas, t: 0, sure: SURE.donus };
                else if (s.balon) D.is = { bal: { ax: R.x, ay: R.y, dy: R.dy }, b: s, t: 0, sure: s.sure };
                else D.is = { ax: R.x, ay: R.y, b: s, t: 0, sure: SURE.yuru * (turBitti ? 0.5 : D.yol.length > 2 ? 3 / (D.yol.length + 1) : 1), yon: Math.abs(s.x - R.x) > Math.abs(s.y - R.y) ? (s.x > R.x ? 'R' : 'L') : s.y > R.y ? 'D' : 'U' };
            }
            const i = D.is, once = i.t;
            i.t = Math.min(i.sure, i.t + dt); dt -= i.t - once;
            const u = i.t / i.sure;
            if (i.bal) { sahne.baloncuk(R, i.bal, i.b, u); if (u >= 1) { R.balon = 0; R.kalk = 0; R.dy = i.b.dy || 0; sahne.izSil(IZ); } } else {
                const x = i.ax + (i.b.x - i.ax) * u, y = i.ay + (i.b.y - i.ay) * u;
                R.hal = 'yuru'; R.yon = i.yon; R.dy = 0;
                sahne.adimla(R, Math.abs(x - R.x) + Math.abs(y - R.y) * 0.8, true, IZ);
                R.x = x; R.y = y;
            }
            if (u < 1) return;
            D.is = null;
        }
    }
    const IZ = '#6b3fb5';                    // arkadaşın kumdaki izleri

    // ---------------------------------------------------------------- sandık açıldı
    function sandikAcilir(kim) {
        turBitti = true;
        kuyruk = []; elde = null;
        eldeSaat = sus(eldeSaat);
        puan[kim]++;
        sahne.bekleme(null);
        const bende = T.bitir();
        // Robotlar sandığın iki yanına gelir; benimki yürüyorsa yolunu bitirir
        gelis = { kim, t: 0, ben: bende === 'uzak' ? { a: { ax: sahne.robot.x, ay: sahne.robot.y, dy: sahne.robot.dy }, t: 0 } : null, hazir: bende === 'orada' };
        if (gelis.ben) gelis.ben.b = yan(ilkYan());
        if (gelis.hazir) yerles();
        else if (gelis.ben) rakipSandiga(gelis.ben.b.x);
        kulvarCiz();
        zaman(ac, 1500);                     // sekmesi gizliyken de açılmış olsun
    }
    /** Sandığın yanındaki duruş yeri; s: sandığa göre kaç kare (eksi: sol). */
    const yan = (s) => ({ x: O.H.sandik.x + s, y: O.H.sandik.y + 0.10 });
    /** Orada duran robot ekranın kenarından taşar mı? */
    const sigar = (s) => { const x = sahne.yer(O.H.sandik.x + s, 0).x, p = sahne.kareBoyu() * 0.42; return x - p > 0 && x + p < el.sahne.clientWidth; };
    const ilkYan = () => (sigar(-0.62) ? -0.62 : 0.62);
    /** Benim robotum sandıkta: arkadaş öbür yana geçer. */
    function yerles() {
        if (!gelis) return;
        gelis.hazir = true;
        if (!D.yan) rakipSandiga(sahne.robot.x);
    }
    /** benX: benim robotumun durduğu (ya da gideceği) sütun; arkadaş sandığın öbür yanına, yer yoksa benim yanıma gelir. */
    function rakipSandiga(benX) {
        const b = benX > O.H.sandik.x ? 0.62 : -0.62, s = sigar(-b) ? -b : b * 2.05;
        D.yan = s;
        if (!ortak) { D.yol = []; D.is = null; return; }
        const son = D.yol.filter((q) => q !== 'basa').length <= 3 && RO.uzak(D.ag.x, D.ag.y) <= 2;
        if (!son) { D.yol = []; if (D.is && !D.is.bal) D.is = null; }
        D.yol = D.yol.filter((q) => q !== 'basa' && !(q.x === O.H.sandik.x && q.y === O.H.sandik.y));
        D.yol.push({ ...yan(s), balon: true, sure: son ? 0.45 : 0.7 });
    }
    /** Hazine çıkar, iki robot sevinir, altta kart. */
    function ac() {
        if (acildi || !gelis) return;
        acildi = true;
        if (gelis.ben) { gelis.ben = null; Object.assign(sahne.robot, yan(ilkYan()), { dy: 0, kalk: 0, balon: 0 }); }
        const R = sahne.robot, q = hazineler[tur - 1];
        R.hal = 'sevinc'; R.t = 0; R.yon = 'D';
        sahne.dost.t = 0; sahne.dost.yon = 'D';
        sahne.sandikAc(q.ad);
        ses('success');
        T.soyle('');
        q.bulundu = true;
        rafCiz(tur - 1);
        const y = yildizlar[tur - 1];
        el.alt.replaceChildren(h('div', { class: 'kod-round-card kmy-kart' },
            h('span', { class: 'kmy-ikili' }, resim('kopuk_portre', '', portre('host')), resim('kopuk_portre', '', portre('guest'))),
            h('div', {}, h('h2', { text: 'Sandık açıldı!' }), h('p', { text: `Önce varan: ${adi(gelis.kim)}` })),
            y ? h('span', { class: 'kmy-yildiz', role: 'img', 'aria-label': `Programın ${y} yıldız` }, [1, 2, 3].map((i) => ikon('yildiz', i <= y ? '' : 'sonuk'))) : null));
        altYeri();
        kulvarCiz();
    }
    /** Kart sahnenin altında, ortada; sandığı örtecekse üstte. Dikey ekranda kilitli Program kutusunun üstünde. */
    function altYeri() {
        const s = el.sahne.getBoundingClientRect(), k = el.kok.getBoundingClientRect(), dikey = s.width > k.width - 2, A = el.alt.style;
        A.left = A.right = A.top = '';
        el.alt.classList.remove('ustte');
        if (dikey) { A.top = `${s.height}px`; return; }
        A.right = `${k.width - s.width + 12}px`;
        if (sahne.yer(O.H.sandik.x, O.H.sandik.y).y + sahne.kareBoyu() * 0.55 > s.height - el.alt.offsetHeight - 14) { A.setProperty('--ust', `${el.ust.offsetHeight + 6}px`); el.alt.classList.add('ustte'); }
    }

    // ---------------------------------------------------------------- çizim döngüsü
    const yaklas = (a, b, dt) => a + (b - a) * Math.min(1, dt * 9);
    function kare(dt) {
        if (!D) return;
        const R = sahne.robot, Q = sahne.dost, simdi = an();
        rakipKare(dt);
        if (gelis && gelis.ben) {
            gelis.ben.t += dt;
            const u = Math.min(1, gelis.ben.t / 0.7);
            sahne.baloncuk(R, gelis.ben.a, gelis.ben.b, u);
            if (u >= 1) { gelis.ben = null; R.balon = 0; R.kalk = 0; R.dy = 0; R.hal = 'dur'; yerles(); }
        }
        if (gelis && gelis.hazir && !acildi && (!ortak || (!D.is && !D.yol.length))) ac();
        if (acildi && Q.hal === 'sevinc') Q.kalk = Math.abs(Math.sin(Q.t * 7.5 + 0.9)) * 15;
        // aynı karede: o biraz sağa ve arkaya, benimki biraz sola; ikisi de görünür
        const ust = Q.gorunur && !turBitti && Math.abs(R.x - Q.x) < 0.75 && Math.abs(R.y - Q.y) < 0.6;
        if (ust && D.ayri < 0.05) D.taraf = sahne.yer(R.x, R.y).x + sahne.kareBoyu() * 0.7 > el.sahne.clientWidth ? -1 : 1;      // sağ kenarda sola açılırlar
        D.ayri = yaklas(D.ayri, ust ? 1 : 0, dt);
        Q.dx = D.taraf * D.ayri * 0.27 * KG; R.dx = -D.taraf * D.ayri * 0.19 * KG;
        if (!D.is && !turBitti) Q.dy = -D.ayri * 5;
        // sandıkta bekleyen robotum: ışık halkası yavaşça kapanır, robot ara sıra zıplar
        const bekliyor = eldeSaat && elde && V.tutan === 'arkadas';
        sahne.bekleme(bekliyor ? Math.max(0, 1 - (simdi - eldeAn) / BEKLE) : null);
        if (T.durum === 'kutla' && !turBitti && !tek) {
            const s = (simdi - ziplaAn) % 2600;
            if (s < 840) { if (R.hal !== 'sevinc') { R.hal = 'sevinc'; R.t = 0; } } else if (R.hal === 'sevinc') { R.hal = 'dur'; R.kalk = 0; }
        }
        // arkadaşın ne yapıyor
        if (!turBitti && !tek) {
            const kalan = D.ag ? RO.uzak(D.ag.x, D.ag.y) : 9, gecen = simdi - D.sonAn, basta = D.ag && D.ag.x === RO.H.bas.x && D.ag.y === RO.H.bas.y;
            const hal = kalan <= 1 && gecen > 1000 ? 'vardi' : basta && gecen > 2200 ? 'diz' : D.hal;
            if (hal !== D.hal) {
                D.hal = hal;
                kulvarCiz();
                if (hal === 'vardi' && T.durum !== 'kutla') haberKoy(true);
            }
        }
        // kısa telefonda söz kulvarın yerine gelir; 3 sn sonra kulvar geri döner. Arkadaşın beklediği ise bekleme boyunca yazılı kalır
        const soz = el.konus.className + el.soz.textContent, K = el.konus.classList;
        if (soz !== sozSimdi) { sozSimdi = soz; sozAn = simdi; el.kok.classList.remove('soz-eski'); } else if (simdi - sozAn > 3000 && !K.contains('haber')) el.kok.classList.add('soz-eski');
        // Arkadaş, robotum yürürken ya da hata sözü ekrandayken vardıysa: yürürken hemen, hata okunduktan sonra söylenir
        if (haber && !turBitti && !tek) {
            if (K.contains('haber')) haber = simdi - sozAn < 2000;
            else if (/^(bekle|calis)$/.test(T.durum) && !(K.contains('uyari') && simdi - sozAn < 2500)) T.soyle(BEKLIYOR, 'haber');
        }
    }

    /** Üstteki iki yol: yüz, sandığa ne kadar yaklaşıldığını gösterir. */
    function kulvarCiz() {
        if (!O || !D || tek) return;
        const oran = (P, y) => (P && y && P.enUzun ? Math.max(0, Math.min(1, 1 - P.uzak(y.x, y.y) / P.enUzun)) : 0);
        const benOran = T.durum === 'kutla' || turBitti ? 1 : oran(O, agYer), oOran = turBitti || D.hal === 'vardi' ? 1 : oran(RO, D.ag);
        for (const [r, u, hal] of [[ben, benOran, benOran === 1 ? HAL.vardi : ''], [oteki(ben), oOran, turBitti ? HAL.vardi : HAL[D.hal]]]) {
            const k = el.kulvar[r];
            k.kok.style.setProperty('--u', u);
            k.sayi.textContent = puan[r];
            k.hal.textContent = hal;
            k.kok.setAttribute('aria-label', `${adi(r)}: ${hal ? hal + ', ' : ''}yol yüzde ${Math.round(u * 100)}. Önce vardığı sandık: ${puan[r]}`);
        }
    }

    // ---------------------------------------------------------------- maç sonu ve ayrılma
    const kalanlar = () => haritalar.map((_, i) => i).filter((i) => !yildizlar[i]);

    function kartKoy(baslik, ...ic) {
        if (kart || !T) return;
        const n = kalanlar().length, dugme = (kimlik, sinif, simge, yazi, f) => h('button', { type: 'button', id: kimlik, class: 'kms-dugme ' + sinif, birak: f }, ikon(simge), h('span', { text: yazi }));
        saat.forEach(clearTimeout); saat = new Set(); kuyruk = []; kuyrukSaat = eldeSaat = 0; elde = null; gelis = null;
        T.bitir(true);
        T.soyle('');
        sahne.bekleme(null);
        el.alt.replaceChildren();
        const yeniden = dugme('mp-play-again', 'kms-basla kms-devam', 'tekrar', 'Yeniden oyna', yenidenOyna);
        kart = h('div', { class: 'kms-perde kmy-perde' }, h('div', { class: 'kms-kart kmy-son kod-gameover-card', role: 'dialog', 'aria-label': baslik },
            h('div', { class: 'kmy-robotlar' }, resim('kopuk_portre', '', portre('host')), resim('kopuk_portre', '', portre('guest'))),
            h('h2', { class: 'kod-gameover-title', text: baslik }), ...ic,
            h('div', { class: 'kmy-dugmeler' + (n ? ' uclu' : '') }, yeniden, n ? dugme('mp-telafi', 'kmy-telafi', 'hedef', n > 1 ? `Açamadığın sandıkları aç (${n})` : 'Açamadığın sandığı aç', telafi) : null, dugme('mp-go-hub', 'kms-ikinci', 'ev', 'Ana sayfa', hubaDon))));
        el.kok.append(kart);
        T.perde(true);
        yeniden.focus({ preventScroll: true });
    }
    const hazineSatiri = () => (hazineler.some((q) => q && q.bulundu) ? h('div', { class: 'kmy-hazineler' }, hazineler.filter((q) => q && q.bulundu).map((q) => h('span', {}, sahne.hazineResmi(q.ad, 64)))) : null);
    const yildizSatiri = () => h('p', { class: 'kmy-yildizyazi' }, ikon('yildiz'), `Kısa program yıldızların: ${yildizlar.reduce((a, n) => a + (n || 0), 0)} / ${toplam * 3}`);

    function bitis(d) {
        if (!T || oyunBitti) return;
        oyunBitti = true;
        if (Number.isFinite(Number(d.hostScore))) puan = { host: Number(d.hostScore) || 0, guest: Number(d.guestScore) || 0 };
        if (turBitti && !acildi) ac();
        const baslik = d.winner === ben ? 'Tebrikler!' : d.winner === oteki(ben) ? 'İyi Oyundu!' : 'Berabere!';
        kulvarCiz();
        sonKart = () => kartKoy(baslik,
            h('p', { class: 'kmy-skor' }, h('span', { text: 'Önce varan: ' }), h('span', {}, h('b', { text: `Sen ${puan[ben]}` }), ' · ', h('b', { class: 'kmy-kisalt', text: arkadas }), h('b', { text: ` ${puan[oteki(ben)]}` }))),
            hazineSatiri(), yildizSatiri());
        sonKart();
        ses('complete');
    }
    function ayrildi() {
        if (!T || oyunBitti) return;
        oyunBitti = turBitti = true;
        const q = hazineler[tur - 1];
        if (T.durum === 'kutla' && yildizlar[tur - 1] && !q.bulundu) { q.bulundu = true; sahne.sandikAc(q.ad); rafCiz(tur - 1); }       // sandıkta beklerken arkadaşı çıktı: emeği boşa gitmez
        sonKart = () => kartKoy('Rakip Ayrıldı', h('p', { text: 'Arkadaşın oyundan çıktı. İyi yürüdünüz!' }), hazineSatiri());
        sonKart();
    }
    /** Varamadığı ilk sandık: ağ yok, bekleme yok, arkadaş yok. */
    function telafi() {
        const i = kalanlar()[0];
        if (i === undefined || !kart) return;
        ses('tap');
        kart.remove(); kart = null;
        T.perde(false);
        telafiKur(i);
    }
    function telafiKur(i) {
        const q = haritalar[i];
        tek = true; O = q.O; tur = i + 1; turBitti = acildi = false;
        el.kok.classList.add('kmy-tek');
        el.kok.dataset.tur = tur;
        el.alt.replaceChildren();
        el.tur.textContent = `${tur}. sandık`;
        T.bolum({ B: { yuva: O.yuva, ilk: 'Acele yok. Bu sandık seni bekliyor!' }, H: O.H, hedef: O.hedef, bloklar: q.sandik > 1 ? 'tekrar' : 'ok', dunya: q.sandik, tohum: q.tohum });
        sahne.dost.gorunur = false;
        D.ayri = 0; D.yol = []; D.is = null;
        sahne.robot.dx = 0;
        T.payla();
    }
    function telafiBitti() {
        const R = sahne.robot, q = hazineler[tur - 1];
        R.hal = 'sevinc'; R.t = 0; R.yon = 'D';
        q.bulundu = true;
        sahne.sandikAc(q.ad);
        ses('success');
        T.soyle('Sandığı açtın!', 'iyi');
        rafCiz(tur - 1);
        T.sonra(() => { const k = kalanlar(); if (k.length) telafiKur(k[0]); else sonKart(); }, 2.2);
    }
    /** Düğme parmak kalkınca iş görür ve ekran o anda değişir: ardından gelen tıklama yeni ekrandaki düğmeye basmasın. */
    function tikYut(o) {
        if (!o || o.type === 'click') return;
        const bitir = () => { document.removeEventListener('click', f, true); document.removeEventListener('pointerdown', bitir, true); };
        const f = (e) => { if (e.detail) { e.preventDefault(); e.stopPropagation(); } bitir(); };
        document.addEventListener('click', f, true);
        document.addEventListener('pointerdown', bitir, true);          // yeni bir basış: beklenen tıklama gelmeyecek
        setTimeout(bitir, 350);
    }
    function yenidenOyna(o) {
        const kap = alan;
        tikYut(o);
        ses('tap');
        destroy();
        Multiplayer.offAll();
        Lobby.show(id, kap, { onGameStart: (d) => init(kap, d) });
    }
    function hubaDon(o) {
        tikYut(o);
        ses('tap');
        Multiplayer.offAll();
        Multiplayer.disconnect();
        App.showHub();
    }
    /** Kart açıkken Enter seçili düğmenindir; odak düğmede değilse "Yeniden oyna". */
    function tusOnce(e, dugmenin) {
        if (!kart) return false;
        if (e.key === 'Enter' && !dugmenin) { e.preventDefault(); if (!e.repeat) yenidenOyna(); }
        return true;
    }

    /** Testler için: anlık görünüm (yalnız okur). */
    function bak() {
        if (!T) return null;
        const Q = sahne.dost;
        return { ...T.bak(), robotYer: sahne.yer(sahne.robot.x, sahne.robot.y), tek, tur, toplam, ben, puan: { ...puan }, ortak, iz: O.iz, cozum: O.cozum, enKisa: O.enKisa, agYer: { ...agYer }, tutan: elde && eldeSaat ? V.tutan : null, turBitti, acildi, yildizlar: [...yildizlar], hazine: hazineler.map((q) => q.ad), dost: { x: Q.x, y: Q.y, hal: Q.hal, gorunur: Q.gorunur, ag: D.ag, durum: D.hal } };
    }

    return { id, isMultiplayer: true, init, destroy, bak };
})();
