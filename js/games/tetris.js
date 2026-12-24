/* ============================================
   OYUN: Tetris — Dokuma Atölyesi
   --------------------------------------------
   Üç ekran: kilim duvarı (menü) · tezgâh (yirmi kilim siparişi ya da Serbest Dokuma) · kilim sorusu (siparişten sonra tek soru).
   Kural, siparişler, sorular, kayıt biçimi: tetris-motor.js · tuval, yerleşim, yamalar: tetris-cizim.js
   Kayıt: tetris-best = en yüksek Serbest puanı (düz sayı, eskiden beri) · tetris_ilerleme = kilimler, püsküller, ipuçları
   Hub seviyesi: 1 = Serbest Dokuma (3 / 10 / 20 sıra), 2-6 = raflar. Yıldız kazanıldığı ANDA yazılır (onLevelPick + onLevelRepeat).
   Tezgâh dolunca oyun bitmez: düğüm çözülür, dokunan sıralar durur (siparişte en çok 2 kez).
   Klavye: ← → / A D kaydır · ↑ W X çevir · Z Ctrl ters · ↓ S indir · Boşluk bırak · C Shift sepet · P mola
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.TetrisMotor || !window.TetrisCizim || !window.OyunGorsel) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'tetris');
        location.replace(location.pathname + '?oyun=tetris');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global TetrisMotor, TetrisCizim, OyunGorsel */

const Tetris = (() => {
    const id = 'tetris', KAYIT = 'tetris_ilerleme', REKOR = 'tetris-best';
    const levels = Array.from({ length: 6 }, () => ({}));
    const M = TetrisMotor, C = TetrisCizim;
    const SAYIM = 600, KUTLA = 950, GECIS = 1700;        // ms: moladan dönüşte bir sayı, kilimin kutlanması, sorudan sonra sıradaki sipariş
    const SAKIN = 600;                                   // ms: oyunda Boşluk'a basmayı sürdüren çocuk açılan pencereyi görmeden yanıtlamasın

    let kap = null, cb = null, el = {}, S = null, gozcu = null, kayit = null, rekor = 0, oturum = 0, kareNo = 0, son = 0, dinle = [];
    let ekran = 'yok', no = null, sip = null, D = null, desen = null, yer = null, yardim = false, dokunmatik = false, dikti = null, klavye = false;
    let mola = '', sayim = 0, akis = null, islendi = false, yanYazi = '', kaydedildi = false, soruD = null, bildirimT = 0, ogrBoz = false, ipucuAd = '';
    let parmaklar = new Map(), tutan = {}, raflar = {}, sakin = 0;

    // ---------------------------------------------------------------- küçük yardımcılar
    function h(ad, ozellik, ...cocuk) {
        const e = document.createElement(ad);
        for (const k in ozellik || {}) {
            const v = ozellik[k];
            if (v === null || v === undefined || v === false) continue;
            if (k === 'class') e.className = v;
            else if (k === 'text') e.textContent = v;
            else if (k === 'bas') basinca(e, v);
            else e.setAttribute(k, v);
        }
        cocuk.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) e.append(c); });
        return e;
    }
    /** Parmak değer değmez çalışır (başka parmak ekranda dursa da); klavye ve ekran okuyucu tıklaması detail 0 ile gelir. */
    function basinca(e, f) {
        e.addEventListener('pointerdown', (o) => { if (o.button || e.disabled) return; o.preventDefault(); o.stopPropagation(); islendi = true; f(o); });
        e.addEventListener('click', (o) => { if (!o.detail || !islendi) f(o); });
    }
    const bozuk = new Set();
    /** Simge inmezse kırık resim kutusu durmaz: kalkar (yazısı zaten yanında). İnerken 'bekler': yanındaki söz (tt-soz) görünür. */
    function ikon(oyun, ad, sinif) {
        const e = h('img', { alt: '', class: 'tt-ikon tt-i-' + ad + ' ' + (sinif || ''), draggable: 'false' }), k = oyun + '/' + ad;
        const olmadi = () => { bozuk.add(k); e.onerror = null; e.removeAttribute('src'); e.classList.remove('bekler'); e.classList.add('yok'); };
        if (bozuk.has(k)) olmadi(); else { e.classList.add('bekler'); e.onload = () => e.classList.remove('bekler'); e.onerror = olmadi; e.src = OyunGorsel.yol(oyun, ad); }
        return e;
    }
    /** Ok simgesi + resim gelene dek (ya da hiç gelmezse) görünen sözü. */
    const ok = (yon, soz) => [ikon('tetris', 'i_ok', 'ok-' + yon), h('span', { class: 'tt-soz', text: soz || { sol: 'Sol', sag: 'Sağ', ust: 'Üst', alt: 'Alt' }[yon] })];
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok: oyun sürer */ } };
    const yildizlar = (n, sinif) => h('span', { class: 'tt-yildizlar ' + (sinif || ''), role: 'img', 'aria-label': '3 üzerinden ' + n + ' yıldız' }, [0, 1, 2].map((i) => ikon('ortak', 'yildiz', i < n ? 'dolu' : 'bos')));
    const oku = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const yaz = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* depolama kapalı */ } };
    const kaydet = () => yaz(KAYIT, JSON.stringify(kayit));
    const dinleyici = (hedef, ad, f, a) => { hedef.addEventListener(ad, f, a); dinle.push(() => hedef.removeEventListener(ad, f, a)); };
    const dugme = (sinif, f, ...cocuk) => h('button', { type: 'button', class: 'tt-dugme ' + sinif, bas: f }, cocuk);
    const serbest = () => no === 'serbest';
    /** Yıldız yalnız artınca yazılır: aynı kilimi yeniden dokumak ikinci kayıt açmaz. */
    function hubYildizi(seviye, y) { cb.onLevelPick(seviye); if (y > Progress.getLevelStars(id, seviye)) cb.onLevelRepeat(y); }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, seviye, geriler) {
        destroy();
        kap = alan; cb = geriler;
        GameEngine.setTotal(1);
        kayit = M.kayitOku(oku(KAYIT));
        rekor = Math.max(0, Math.floor(+oku(REKOR)) || 0);
        dokunmatik = window.matchMedia('(hover: none), (pointer: coarse)').matches;
        klavye = false;
        dinleyici(document, 'keydown', tusBas);
        dinleyici(document, 'keyup', tusBirak);
        dinleyici(window, 'blur', kendiMola);
        dinleyici(document, 'visibilitychange', () => { if (document.hidden) kendiMola(); });
        dinleyici(window, 'resize', yerlestir);
        if (window.ResizeObserver) { gozcu = new ResizeObserver(yerlestir); gozcu.observe(kap); }
        C.ac((s) => { if (!kap) return; if (s === 'yama') resimGeldi(); else if (S) S.kirlet(); });
        menuAc();
        son = performance.now();
        kareNo = requestAnimationFrame(dongu);
    }
    function destroy() {
        oturum++;
        cancelAnimationFrame(kareNo);
        dinle.forEach((f) => f()); dinle = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (kap) kap.replaceChildren();
        kap = null; ekran = 'yok'; S = null; D = null; el = {}; akis = null; mola = ''; soruD = null; birakHepsi();
    }
    function resimGeldi() { if (S) S.kirlet(); if (ekran === 'menu') duvarCiz(); if (soruD) soruCiz(); }
    function sahneKur(ad, ...cocuk) {
        oturum++;
        ekran = ad; akis = null; mola = ''; soruD = null; birakHepsi();
        el.kok = h('div', { class: 'tt-kap tt-' + ad, tabindex: '-1' }, h('div', { class: 'tt-oda', 'aria-hidden': 'true' }), cocuk);
        el.kok.dataset.giris = klavye ? 'tus' : 'parmak';
        el.kok.addEventListener('contextmenu', (o) => o.preventDefault());
        el.kok.addEventListener('pointerdown', (o) => { if (o.pointerType === 'touch' && !dokunmatik) { dokunmatik = true; yerlestir(); } klavye = false; el.kok.dataset.giris = 'parmak'; }, true);
        kap.replaceChildren(el.kok);
    }
    /** Ekran boyu değişti: menü CSS'le, tezgâh tek yerden (C.yerlesim) yeniden dizilir. Ekran döndüyse oyun molaya geçer. */
    function yerlestir() {
        if (!kap || !el.kok || !el.kok.isConnected) return;
        const E = el.kok.clientWidth, Y = el.kok.clientHeight;
        if (!E || !Y) return;
        const cs = getComputedStyle(el.kok), sol = parseFloat(cs.scrollPaddingLeft) || 0, sag = parseFloat(cs.scrollPaddingRight) || 0, dik = E / Y < 1.05, basik = !dik && Y < 480;
        el.kok.classList.toggle('dik', dik); el.kok.classList.toggle('yan', !dik); el.kok.classList.toggle('basik', basik);
        el.kok.classList.toggle('dar', E < 350 || (basik && Y < 300)); el.kok.classList.toggle('kisa', dik && Y < 500); el.kok.classList.toggle('alcak', dik && Y < 600); el.kok.classList.toggle('genis', !dik && Y >= 480); el.kok.classList.toggle('buyuk', E >= 700 && Y >= 700);
        el.kok.style.setProperty('--boy', Y + 'px');
        const oda = OyunGorsel.yol('tetris', dik ? 'oda_dik' : 'oda_yatay');
        if (el.oda !== oda) { el.oda = oda; const r = new Image(); r.onload = () => { if (el.oda === oda && el.kok) el.kok.querySelector('.tt-oda').style.backgroundImage = 'url("' + oda + '")'; }; r.src = oda; }
        if (ekran === 'menu') { duvarCiz(); return; }
        if (!S) return;
        const oran = S.oranBul(E, Y);
        yer = C.yerlesim({ E: E - sol - sag, Y, W: D.W, H: D.H - M.GIZLI, N: desen ? desen.length : 16, dok: dokunmatik, sepet: D.sepetAcik, oran });
        yer.oran = oran;
        el.sahne.style.left = sol + 'px'; el.sahne.style.right = sag + 'px';
        S.kur(yer, D, desen);
        const koy = (e, q, w, y_) => { if (!e) return; e.hidden = !q; if (q) Object.assign(e.style, { left: q.x + 'px', top: q.y + 'px', width: (w || q.w) + 'px', height: y_ === undefined ? q.h + 'px' : y_ }); };
        koy(el.bilgi, yer.ad, yer.ad.w, ''); el.bilgi.classList.toggle('dikey', yer.ad.dikey); el.bilgi.classList.toggle('serbest', serbest());
        koy(el.siraKart, yer.siraKart); koy(el.sepet, yer.sepet); koy(el.tuslar, yer.tuslar);
        koy(el.mola, yer.mola, yer.mola.b, yer.mola.b + 'px');
        el.dugmeler.forEach((e) => koy(e, (yer.dugme || []).find((d) => d.ad === e.dataset.ad)));
        el.bildirim.style.left = yer.bildirim.x + 'px'; el.bildirim.style.top = yer.bildirim.y + 'px'; el.bildirim.style.maxWidth = yer.bildirim.w + 'px'; el.bildirim.style.width = yer.bildirim.en ? yer.bildirim.en + 'px' : '';
        if (dikti !== null && dikti !== dik) kendiMola();
        dikti = dik;
        ipucuGuncelle(true);
        if (soruD) soruSigdir();
    }

    // ================================================================ kilim duvarı (menü)
    function menuAc() {
        const S_ = M.siradakiNo(kayit), yeniMi = !Object.keys(kayit.s).length, puskul = Object.keys(kayit.p).length, biten = Object.keys(kayit.s).length;
        el = {}; S = null; D = null; no = null;
        const kilimDugmesi = (s) => {
            const acik = M.acik(kayit, s.no), y = kayit.s[s.no] || 0;
            return h('button', { type: 'button', class: 'tt-kilim' + (acik ? '' : ' kilitli') + (s.no === S_ ? ' siradaki' : '') + (y ? ' bitti' : ''), 'data-no': s.no, 'aria-label': s.ad + (y ? ', dokundu, ' + y + ' yıldız' : acik ? ', dokunacak' : ', kilitli'), bas: () => { if (acik) { ses('tap'); oyunAc(s.no); } else { const e = el.kok.querySelector('[data-no="' + s.no + '"]'); e.classList.remove('salla'); void e.offsetWidth; e.classList.add('salla'); } } },
                h('span', { class: 'tt-kilim-yer' }, h('canvas', { 'aria-hidden': 'true' }), acik ? null : ikon('ortak', 'kilit', 'kilit')),
                h('span', { class: 'tt-kilim-ad', text: s.ad }), y ? yildizlar(y) : h('span', { class: 'tt-yildizlar bosluk' }));
        };
        const raf = M.RAF.map((ad, r) => h('section', { class: 'tt-raf', 'aria-label': ad }, h('h3', { text: ad.split(' ')[0] }, h('span', { text: ' ' + ad.split(' ')[1] })), h('div', { class: 'tt-askilar' }, M.SIPARIS.filter((s) => M.rafi(s.no) === r + 1).map(kilimDugmesi))));
        el.basla = dugme('tt-ana tt-basla', () => { ses('tap'); oyunAc(S_ || 'serbest'); }, ikon('ortak', 'oynat'), h('span', {}, h('b', { text: yeniMi ? 'Başla' : S_ ? 'Devam et' : 'Serbest Dokuma' }), h('small', { text: S_ ? 'Sıradaki: ' + M.siparis(S_).ad : rekor ? 'Rekorun: ' + rekor : 'Bitmeyen tezgâh' })));
        el.serbest = dugme('tt-iki tt-serbest', () => { ses('tap'); oyunAc('serbest'); }, ikon('ortak', 'kupa'), h('span', {}, h('b', { text: 'Serbest Dokuma' }), h('small', { text: rekor ? 'Rekorun: ' + rekor : 'Bitmeyen tezgâh' })));
        el.serbest.hidden = !S_;                          // duvar tamam: büyük düğme zaten Serbest Dokuma'yı açar
        const sol = h('div', { class: 'tt-menu-yan' },
            h('div', { class: 'tt-baslik' }, h('h2', { text: 'Dokuma Atölyesi' }), h('p', { text: biten === 20 ? 'Atölyenin ustası sensin!' : biten ? biten + ' / 20 kilim' + (puskul ? ', ' + puskul + ' altın püskül' : '') : 'Sırayı doldur, kilimi doku.' })),
            h('div', { class: 'tt-menu-zip' }, h('canvas', { 'aria-hidden': 'true' })), el.basla, el.serbest);
        sahneKur('menu', h('div', { class: 'tt-menu-ic' }, h('div', { class: 'tt-duvar' }, raf), sol));
        dikti = null;
        yerlestir();
        el.basla.focus({ preventScroll: true });
    }
    /** Kilim resimleri: kod, yamalardan küçük tuvallere çizer (biten dolu ve püsküllü, sıradaki yarı görünür, kilitli soluk). */
    function duvarCiz() {
        const o = Math.min(2, window.devicePixelRatio || 1);
        el.kok.querySelectorAll('.tt-kilim').forEach((b) => {
            const s = M.siparis(b.dataset.no), y = b.querySelector('.tt-kilim-yer'), c = b.querySelector('canvas'), w = y.clientWidth, g = y.clientHeight;
            if (!w || !g) return;
            const W = s.W, N = s.N, k = Math.max(1, Math.floor(Math.min((w - 10) / W, (g - 8) / (N + 1), 22) * o) / o), bitti = !!kayit.s[s.no], cw = W * k + 8, ch = N * k + Math.min(18, k) + 8;
            c.width = Math.round(cw * o); c.height = Math.round(ch * o); c.style.width = cw + 'px'; c.style.height = ch + 'px';
            const x = c.getContext('2d'); x.setTransform(o, 0, 0, o, 0, 0);
            x.fillStyle = 'rgba(70,42,20,.25)'; x.fillRect(6, 7, W * k, N * k);
            C.kilim(x, s.desen, bitti ? N : 0, 4, 5, k, { hayalet: M.acik(kayit, s.no) ? 0.7 : 0.34, puskul: bitti ? (kayit.p[s.no] ? 2 : 1) : 0 });
            x.fillStyle = '#8A5A34'; x.fillRect(0, 2, cw, 4); x.fillStyle = 'rgba(255,240,210,.35)'; x.fillRect(0, 2, cw, 1.2);
        });
        const z = el.kok.querySelector('.tt-menu-zip'), c = z.querySelector('canvas'), w = z.clientWidth, g = z.clientHeight;
        const G = C.gorsel();
        if (!G || !w || g < 40 || !C.resimVar('zip')) { if (G && !C.resimVar('zip')) { const t = oturum; G.yukle('zip').then(() => { if (t === oturum && ekran === 'menu') duvarCiz(); }, () => { /* resim yok */ }); } c.width = 1; return; }
        const k = Math.min((g - 6) / 54, w / 42, 4.2); c.width = Math.round(w * o); c.height = Math.round(g * o); c.style.width = w + 'px'; c.style.height = g + 'px';
        const x = c.getContext('2d'); x.setTransform(o, 0, 0, o, 0, 0); x.imageSmoothingQuality = 'high';
        x.fillStyle = 'rgba(70,42,20,.22)'; x.beginPath(); x.ellipse(w / 2, g - 5, 17 * k, 2.6 * k, 0, 0, 7); x.fill();
        G.ciz(x, Object.keys(kayit.s).length === 20 ? 'zip_sevinc_1' : 'zip_dokur_0', w / 2 + 2 * k, g - 4, k);
    }

    // ================================================================ tezgâh
    function oyunAc(yeniNo) {
        no = yeniNo; sip = serbest() ? M.SERBEST : M.siparis(no); desen = serbest() ? null : sip.desen;
        const r = serbest() ? 0 : M.rafi(no);
        yardim = !serbest() && M.yardimli(kayit, no);
        cb.onLevelPick(r + 1);
        el = {};
        D = M.yeni({ ...sip, hak: yardim ? 3 : 2, yavas: yardim ? 1.3 : 1, sepet: serbest() || M.sirasi(no) >= 3 });
        const oy = (ad) => { const b = h('button', { type: 'button', class: 'tt-tus tt-t-' + ad, 'data-ad': ad, 'aria-label': { sol: 'Sola kaydır', sag: 'Sağa kaydır', asagi: 'İndir', birak: 'Bırak', cevir: 'Çevir' }[ad] }, ad === 'cevir' ? [ikon('ortak', 'tekrar'), h('span', { text: 'Çevir' })] : ad === 'birak' ? [ikon('tetris', 'i_ok', 'ok-alt'), h('i', { class: 'tt-yer' }), h('span', { text: 'Bırak' })] : ok({ sol: 'sol', sag: 'sag', asagi: 'alt' }[ad], ad === 'asagi' ? 'İndir' : '')); tutmaDugmesi(b, ad); return b; };
        el.ad = h('b', { class: 'tt-ad', text: sip.ad }); el.hedef = h('span', { class: 'tt-hedef' });
        el.bilgi = h('div', { class: 'tt-bilgi' }, el.ad, el.hedef);
        el.siraKart = h('div', { class: 'tt-kart tt-sira-kart' }, h('span', { text: 'Sıradaki' }));
        el.sepet = h('button', { type: 'button', class: 'tt-kart tt-sepet', 'aria-label': 'Sepet: yamayı sonraya sakla' }, h('span', { text: 'Sepet' }), ikon('tetris', 'sepet'));
        tutmaDugmesi(el.sepet, 'sepet');
        el.mola = h('button', { type: 'button', class: 'tt-dugme tt-mola', 'aria-label': 'Mola', bas: () => { ses('tap'); molaAc(); } }, ikon('ortak', 'duraklat'), h('i', { class: 'tt-dur' }));
        el.tuval = h('canvas', { class: 'tt-tuval', 'aria-hidden': 'true' });
        el.dugmeler = ['sol', 'sag', 'asagi', 'birak', 'cevir'].map(oy);
        el.tuslar = tusListesi('tt-kart tt-tuslar');
        el.bildirim = h('div', { class: 'tt-bildirim', role: 'status', 'aria-live': 'polite', hidden: '' });
        el.ipucu = h('div', { class: 'tt-ipucu', hidden: '' });
        el.perde = h('div', { class: 'tt-perde', hidden: '' });
        ['pointerdown', 'click'].forEach((t) => el.perde.addEventListener(t, erken, true));
        el.sahne = h('div', { class: 'tt-sahne' }, el.siraKart, el.sepet, el.tuslar, el.tuval, el.bilgi, el.mola, el.dugmeler, el.ipucu, el.bildirim);
        sahneKur('oyun', el.sahne, el.perde);
        S = C.sahne(el.tuval);
        dikti = null; yanYazi = ''; kaydedildi = false; ogrBoz = false; ipucuAd = ''; bildirimT = 0;
        hareketler(el.kok);
        C.ac();
        yerlestir();
        if (yer) S.kur(yer, D, desen, 0);
        D.olaylar.length = 0;
        yaziGuncelle();
        el.kok.focus({ preventScroll: true });
        if (yardim) bildir('Zıp tezgâhı yavaşlattı. Sakin sakin doku!', 3200);
        else if (sip.bas && no !== '1-2') bildir('Eski kilimin boşluklarını doldur!', 3200);
        ipucuGuncelle(true);
    }
    function yaziGuncelle() {
        const y = serbest() ? D.puan + '|' + D.sira : D.sira + '';
        if (y === yanYazi) return;
        yanYazi = y;
        if (serbest()) el.hedef.replaceChildren(h('span', {}, h('b', { text: String(D.puan) }), ' puan'), h('span', { text: D.sira + ' sıra' }));
        else el.hedef.replaceChildren(h('span', {}, h('b', { text: D.sira + ' / ' + D.hedef }), ' sıra'));
    }
    function bildir(yazi, ms) { el.bildirim.textContent = yazi; el.bildirim.hidden = false; el.bildirim.classList.remove('gel'); void el.bildirim.offsetWidth; el.bildirim.classList.add('gel'); bildirimT = ms || 2200; }
    function tusListesi(sinif) {
        const t = (...L) => h('span', { class: 'tt-tuslar-t' }, L.map((x) => h('kbd', {}, typeof x === 'string' ? x : x)));
        return h('ul', { class: sinif }, [[t(ok('sol'), ok('sag')), 'Kaydır'], [t(ok('ust')), 'Çevir'], [t(ok('alt')), 'İndir'], [t('Boşluk'), 'Bırak'], D.sepetAcik ? [t('C'), 'Sepet'] : null, [t('P'), 'Mola']].filter(Boolean).map(([a, b]) => h('li', {}, a, h('span', { text: b }))));
    }

    // ---------------------------------------------------------------- öğretme (ilk siparişlerde, bir kez)
    /** 1-1 kaydır, 1-2 çevir, 1-4 sepet. Çocuk yamayı başka yere koyarsa ipucu susar, oyun sürer. */
    function ipucuHesap() {
        const p = D && D.parca, n = D && D.parcaSayisi;
        if (!p || mola || ogrBoz || D.bitti || D.asama === 'sil') return null;
        if (no === '1-1' && !kayit.ogr.kaydir && n <= 3) {
            const x = [0, 4, 2][n - 1], y = D.golge.call ? D.H - 2 : 0;
            if (D.sira || D.G[D.H - 1].filter(Boolean).length !== (n - 1) * 2 || (n > 1 && !D.G[D.H - 1][0]) || (n > 2 && !D.G[D.H - 1][5])) { ogrBoz = true; return null; }
            return { hedef: { x, y, yon: 0 }, tus: p.x > x ? 'sol' : p.x < x ? 'sag' : 'birak' };
        }
        if (no === '1-2' && !kayit.ogr.cevir && n === 1) {
            const yon = p.yon === 3 ? 3 : 1, x = yon === 3 ? 4 : 3;
            return { hedef: { x, y: D.H - 4, yon }, tus: p.yon % 2 === 0 ? 'cevir' : p.x < x ? 'sag' : p.x > x ? 'sol' : 'birak' };
        }
        if (no === '1-4' && !kayit.ogr.sepet && n >= 2 && n <= 4) return { hedef: null, tus: 'sepet' };
        return null;
    }
    function ipucuGuncelle(zorla) {
        if (!S || !el.ipucu) return;
        const i = ipucuHesap(), ad = i ? i.tus : '';
        S.ipucu(i && i.hedef ? i : null);
        if (ad === ipucuAd && !zorla) return;
        ipucuAd = ad;
        [...el.dugmeler, el.sepet].forEach((e) => e.classList.toggle('zipla', !!ad && (e.dataset.ad === ad || (ad === 'sepet' && e === el.sepet))));
        el.ipucu.hidden = !ad || !yer;
        if (!ad || !yer) return;
        const soz = { sol: 'Sola kaydır', sag: 'Sağa kaydır', cevir: 'Çevir', birak: 'Şimdi bırak!', sepet: 'Uymayan yamayı sepete koy' }[ad];
        const tus = { sol: ok('sol'), sag: ok('sag'), cevir: ok('ust'), birak: 'Boşluk', sepet: 'C' }[ad];
        el.ipucu.replaceChildren(...(yer.dugme ? [] : [h('kbd', {}, tus)]), h('span', { text: soz }));
        const T = yer.T;
        Object.assign(el.ipucu.style, { left: T.x + T.w / 2 + 'px', top: T.y + T.h * (ad === 'sepet' ? 0.5 : 0.44) + 'px', maxWidth: Math.max(T.w - 8, 150) + 'px' });
    }

    // ---------------------------------------------------------------- motordan gelen olaylar
    function isle(e) {
        if (e.t === 'sira') {
            const L = serbest() ? e.hucre.map((r) => r.map((c) => c.h).join('')) : e.satir.map((_, i) => (i < e.sayi ? desen[e.once + i] : null));
            S.olay({ ...e, desen: L });
            ses(e.satir.length >= 4 || e.bitti ? 'complete' : 'success');
            if (serbest()) serbestKaydet();
            else if (e.bitti) kazandi();
            if (no === '1-1' && !kayit.ogr.kaydir && !ogrBoz) { kayit.ogr.kaydir = 1; kaydet(); }
            if (no === '1-2' && !kayit.ogr.cevir && D.parcaSayisi === 1) { kayit.ogr.cevir = 1; kaydet(); }
            if (!e.bitti && e.satir.length > 1) bildir({ 2: 'İki sıra birden!', 3: 'Üç sıra birden!', 4: 'Dört sıra! Harikasın!' }[e.satir.length], 1500);
            return;
        }
        S.olay(e);
        if (e.t === 'kay' && e.ilk) ses('tap');
        else if (e.t === 'cevir' && e.oldu) ses('tap');
        else if (e.t === 'kilit') { ses('pop'); if (serbest()) serbestKaydet(); }
        else if (e.t === 'sepet') { if (e.oldu) { ses('flip'); if (!kayit.ogr.sepet) { kayit.ogr.sepet = 1; kaydet(); } } }
        else if (e.t === 'dugum') { ses('whoosh'); birakHepsi(); bildir('Düğümü çözdük! Kilimin duruyor.', 2600); }
        else if (e.t === 'son') { birakHepsi(); if (e.gecti) akis = { ad: 'kutla', t: 0 }; else if (serbest()) akis = { ad: 'serbestSon', t: 0 }; else akis = { ad: 'karisti', t: 0 }; }
    }
    /** Sipariş bitti: son sıra dolduğu ANDA bir kez yazılır (çocuk kutlamada çıksa da yıldızı durur). */
    function kazandi() {
        const y = M.yildiz(D.dugum, yardim), r = M.rafi(no);
        raflar.once = M.SIPARIS.filter((s) => M.rafi(s.no) === r).every((s) => kayit.s[s.no]);
        kayit.s[no] = Math.max(kayit.s[no] || 0, y); delete kayit.d[no]; kayit.son = no;
        raflar.simdi = M.SIPARIS.filter((s) => M.rafi(s.no) === r).every((s) => kayit.s[s.no]);
        kaydet();
        hubYildizi(r + 1, M.rafYildizi(kayit, r));
    }
    function serbestKaydet() {
        if (D.puan > rekor) { rekor = D.puan; yaz(REKOR, String(rekor)); }
        hubYildizi(1, M.serbestYildiz(D.sira));
    }

    // ---------------------------------------------------------------- akış: kutlama → soru → sıradaki (hepsi molayla durur)
    function akisAdim(dt) {
        const a = akis; a.t += dt;
        if (a.ad === 'kutla') {
            if (!a.basladi) { if (S.mesgul()) { a.t = 0; return; } a.basladi = true; S.kutla(1); ses('star'); bildir(raflar.simdi && !raflar.once ? M.RAF[M.rafi(no) - 1] + ' tamam!' : sip.ad + ' bitti!', 1500); if (raflar.simdi && !raflar.once) { ses('complete'); try { Particles.celebrate(); } catch (e) { /* süs */ } } }
            if (a.t >= KUTLA) { akis = null; soruAc(); }
        } else if (a.ad === 'karisti') { if (a.t >= 350) { akis = null; karistiAc(); } } else if (a.ad === 'serbestSon') { if (a.t >= 350) { akis = null; serbestSonAc(); } } else if (a.ad === 'gec') { if (a.t >= a.sure) { akis = null; ilerle(); } }
    }
    function ilerle() {
        const i = M.sirasi(no) + 1;
        if (i >= M.SIPARIS.length) { menuAc(); return; }
        oyunAc(M.SIPARIS[i].no);
        bildir(M.SIPARIS[i].ad, 1500);
    }

    /** Pencere yeni açıldıysa basış sayılmaz. Tuşa basmayı sürdürdükçe süre baştan başlar: önce el durur, sonra seçilir. */
    function erken(o) {
        if (sakin >= SAKIN) return;
        if (o.type === 'click' && !o.detail) sakin = 0;
        o.stopPropagation(); if (o.type === 'click') o.preventDefault();
    }

    // ================================================================ kilim sorusu
    function soruAc() {
        const q = M.soru(no);
        soruD = { q, secilen: null }; sakin = 0;
        el.soruTuval = h('canvas', { class: 'tt-soru-resim', 'aria-hidden': 'true' });
        el.soruSoz = h('p', { class: 'tt-soru-soz', role: 'status', 'aria-live': 'polite', text: klavye ? 'Oklarla seç, Boşluk tuşuna bas.' : q.tur === 'yarim' ? 'Doğru yarıya dokun.' : 'Doğru yamaya dokun.' });
        el.sik = q.sik.map((s, i) => h('button', { type: 'button', class: 'tt-sik', 'data-harf': s, 'aria-label': (i + 1) + '. ' + (q.tur === 'yarim' ? 'kilim yarısı' : M.RENK_AD[s] + ' yama'), bas: () => yanitla(i) }, h('canvas', { 'aria-hidden': 'true' })));
        el.soruAlt = h('div', { class: 'tt-soru-alt' });
        el.perde.replaceChildren(h('div', { class: 'tt-pencere tt-soru', role: 'group', 'aria-label': 'Kilim sorusu' }, yildizlar(kayit.s[no], 'kutla'), h('h2', { text: q.metin }), el.soruTuval, h('div', { class: 'tt-siklar' }, el.sik), h('div', { class: 'tt-soru-yanit' }, el.soruSoz, el.soruAlt)));
        el.perde.hidden = false; el.kok.classList.add('soruda');
        soruSigdir();
        if (klavye) el.sik[0].focus({ preventScroll: true });
    }
    /** Resmi çizer; pencere kaydırma istiyorsa resim o kadar küçülür: soru, şıklar ve "Sırada" düğmesi hep birlikte görünür. */
    function soruSigdir(kalsin) {
        const p = el.soruTuval.parentElement, tasan = () => p.scrollHeight - p.clientHeight;
        if (!kalsin) soruD.enCokK = 64;
        soruCiz();
        for (let t = tasan(), i = 0; t > 0 && soruD.k > 20 && i < 4; i++) {
            const once = soruD.enCokK;
            soruD.enCokK = Math.max(20, soruD.k - Math.ceil(t / soruD.satir)); soruCiz();
            const y = tasan(); if (y >= t) { soruD.enCokK = once; soruCiz(); return; }       // taşıran resim değil: küçültmenin yararı yok
            t = y;
        }
    }
    function soruCiz() {
        const { q, secilen } = soruD, t = el.soruTuval, o = Math.min(2, window.devicePixelRatio || 1), p = t.parentElement;
        const basik = el.kok.classList.contains('basik'), cs = getComputedStyle(p), enCok = basik ? p.clientWidth * 0.52 - 24 : Math.min(p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), 560), boyCok = basik ? el.kok.clientHeight * 0.32 : Math.min(230, el.kok.clientHeight * 0.3);
        const W = q.tur === 'oruntu' ? q.dizi.length : q.tur === 'ayna' ? q.kilim[0].length : q.tur === 'yarim' ? 2 * q.sol[0].length : q.W, H = q.tur === 'oruntu' ? 1 : q.tur === 'ayna' ? q.kilim.length : q.tur === 'yarim' ? q.sol.length : q.H;
        const ara_ = q.tur === 'oruntu' ? (W > 7 ? 3 : 5) : 0, k = Math.floor(Math.min((enCok - (W - 1) * ara_ - 4) / W, (boyCok - 8) / H, soruD.enCokK) * o) / o, w = W * k + (W - 1) * ara_ + 4, g = H * k + (q.tur === 'oruntu' ? 14 : 20);
        soruD.k = k; soruD.satir = H;
        t.width = Math.round(w * o); t.height = Math.round(g * o); t.style.width = w + 'px'; t.style.height = g + 'px';
        const x = t.getContext('2d'), px = Math.round(k * o), dolu = secilen !== null; x.setTransform(o, 0, 0, o, 0, 0); x.translate(2, 2);
        soruD.bosYer = q.tur === 'oruntu' ? [(2 + q.bos * (k + ara_) + k / 2) / w, (2 + k / 2) / g] : q.tur === 'ayna' ? [(q.bos.x + 0.5) / W, (q.bos.y + 0.5) * k / g] : q.tur === 'yarim' ? [0.75, H * k / 2 / g] : [q.bos.reduce((a, c) => a + c.x + 0.5, 0) / 4 / W, q.bos.reduce((a, c) => a + c.y + 0.5, 0) / 4 * k / g];
        const bosKare = (X, Y) => { x.fillStyle = '#FFFDF6'; x.fillRect(X, Y, k, k); x.strokeStyle = '#B5382F'; x.lineWidth = 3; x.setLineDash([k * 0.16, k * 0.1]); x.strokeRect(X + 2, Y + 2, k - 4, k - 4); x.setLineDash([]); };
        if (q.tur === 'oruntu') {
            q.dizi.forEach((h_, i) => { const X = i * (k + ara_), c = h_ || (dolu ? q.dogru : ''); if (!c) { bosKare(X, 0); x.fillStyle = '#A02E26'; x.font = '700 ' + Math.round(k * 0.62) + 'px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', X + k / 2, k * 0.54); } else x.drawImage(C.kare(c, 0, px, 'dolu'), X, 0, k, k); });
            // yanıttan sonra tekrar eden parçaların altı çizilir: kalıbın nerede baştan başladığı görünür
            if (dolu) { const n = q.kalip.length; x.strokeStyle = '#A02E26'; x.lineWidth = 4; x.lineCap = 'round'; for (let i = 0; i < W; i += n) { x.beginPath(); x.moveTo(i * (k + ara_) + 4, k + 7); x.lineTo((Math.min(i + n, W) - 1) * (k + ara_) + k - 4, k + 7); x.stroke(); } }
        } else if (q.tur === 'ayna') {
            q.kilim.forEach((r, y) => r.forEach((c, i) => { if (y === q.bos.y && i === q.bos.x && !dolu) bosKare(i * k, y * k); else x.drawImage(C.kare(c, 15, px, 'kilim'), i * k, y * k, k, k); }));
            C.puskul(x, false, 0, H * k, W * k, 24);
            x.strokeStyle = 'rgba(74,46,28,.6)'; x.lineWidth = 2; x.setLineDash([5, 5]); x.beginPath(); x.moveTo(W * k / 2, 0); x.lineTo(W * k / 2, H * k); x.stroke(); x.setLineDash([]);
            if (dolu) { x.strokeStyle = '#FFC247'; x.lineWidth = 4; [q.bos, q.es].forEach((c) => x.strokeRect(c.x * k + 2, c.y * k + 2, k - 4, k - 4)); if (secilen !== q.dogru) { const y = (q.bos.y + 0.5) * k; x.strokeStyle = '#FFF6DC'; x.lineWidth = 6; x.beginPath(); x.moveTo((q.es.x + 1) * k, y); x.lineTo(q.bos.x * k, y); x.stroke(); x.strokeStyle = '#B5382F'; x.lineWidth = 3; x.stroke(); } }
        } else if (q.tur === 'yarim') {
            const n = W / 2, sag = dolu ? q.yarilar[q.dogru] : null;
            for (let y = 0; y < H; y++) for (let i = 0; i < n; i++) { x.drawImage(C.kare(q.sol[y][i], 15, px, 'kilim'), i * k, y * k, k, k); if (sag) x.drawImage(C.kare(sag[y][i], 15, px, 'kilim'), (n + i) * k, y * k, k, k); }
            C.puskul(x, false, 0, H * k, (dolu ? W : n) * k, 24);
            if (!dolu) { x.fillStyle = '#FFFDF6'; x.fillRect(n * k, 0, n * k, H * k); x.strokeStyle = '#B5382F'; x.lineWidth = 3; x.setLineDash([k * 0.2, k * 0.13]); x.strokeRect(n * k + 2, 2, n * k - 4, H * k - 4); x.setLineDash([]); x.fillStyle = '#A02E26'; x.font = '700 ' + Math.round(k * 1.3) + 'px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 1.5 * n * k, H * k * 0.53); }
        } else {
            const bos = new Set(q.bos.map((c) => c.x + ',' + c.y)), v = (a, b) => a >= 0 && b >= 0 && a < q.W && b < q.H && !bos.has(a + ',' + b);
            for (let y = 0; y < q.H; y++) for (let i = 0; i < q.W; i++) if (v(i, y)) x.drawImage(C.kare('#', v(i, y - 1) | v(i + 1, y) << 1 | v(i, y + 1) << 2 | v(i - 1, y) << 3, px, 'dolu'), i * k, y * k, k, k);
            const a = Math.min(...q.bos.map((c) => c.x)), b = Math.min(...q.bos.map((c) => c.y)), L = M.HUCRE[q.dogru][q.yon], m = Math.min(...L.map((c) => c.x)), n = Math.min(...L.map((c) => c.y));
            if (dolu) C.parca(x, q.dogru, q.yon, (a - m) * k, (b - n) * k, k); else { x.fillStyle = '#FFFDF6'; q.bos.forEach((c) => x.fillRect(c.x * k, c.y * k, k, k)); }
        }
        el.sik.forEach((e, i) => {
            const c = e.querySelector('canvas'), w_ = Math.max(40, e.clientWidth - 14), h_ = Math.max(36, e.clientHeight - 14), z = c.getContext('2d'), bir = q.tur !== 'bosluk', yarim = q.tur === 'yarim';
            c.width = Math.round(w_ * o); c.height = Math.round(h_ * o); c.style.width = w_ + 'px'; c.style.height = h_ + 'px'; z.setTransform(o, 0, 0, o, 0, 0);
            const s = Math.floor(Math.min(bir ? w_ : w_ / 4, bir ? h_ : h_ / 2, bir ? 62 : 40) * o) / o;
            if (yarim) { const G = q.yarilar[q.sik[i]], b = Math.floor(Math.min(w_ / 3, h_ / 3, 30) * o) / o, X = Math.round((w_ - 3 * b) / 2 * o) / o, Y = Math.round((h_ - 3 * b) / 2 * o) / o; G.forEach((r, y) => r.forEach((c, j) => z.drawImage(C.kare(c, 15, Math.round(b * o), 'kilim'), X + j * b, Y + y * b, b, b))); } else if (bir) z.drawImage(C.kare(q.sik[i], 0, Math.round(s * o), 'dolu'), Math.round((w_ - s) / 2 * o) / o, Math.round((h_ - s) / 2 * o) / o, s, s); else C.ortala(z, q.sik[i], 0, 0, w_, h_, s);
            e.classList.toggle('dogru', dolu && q.sik[i] === q.dogru); e.classList.toggle('yanlis', dolu && i === soruD.no && q.sik[i] !== q.dogru); e.disabled = dolu;
        });
    }
    function yanitla(i) {
        if (!soruD || soruD.secilen !== null || mola) return;
        const q = soruD.q; soruD.secilen = q.sik[i]; soruD.no = i;
        const bildi = q.sik[i] === q.dogru, yer0 = el.sik[q.sik.indexOf(q.dogru)].querySelector('canvas').getBoundingClientRect();
        if (bildi) { kayit.p[no] = 1; kaydet(); ses('star'); S.puskulTak(true); } else ses('pop');
        soruCiz();
        el.soruSoz.textContent = bildi ? 'Bildin! Kilimine altın püskül taktık.' : q.neden;
        el.soruSoz.classList.toggle('iyi', bildi);
        if (bildi) { el.puskullu = h('canvas', { class: 'tt-puskullu', 'aria-hidden': 'true' }); kilimResmi(el.puskullu, sip.desen, 2, 58); el.soruAlt.append(el.puskullu); }
        const s = M.SIPARIS[M.sirasi(no) + 1];
        const d = dugme('tt-ana tt-gec', () => { ses('tap'); if (akis && akis.ad === 'gec') { akis = null; ilerle(); } }, ikon('ortak', 'oynat'), h('span', {}, s ? h('b', { text: 'Sırada: ' + s.ad }) : h('b', { text: 'Kilim duvarına dön' })));
        el.soruAlt.append(d);
        soruSigdir(true);
        yamaUcur(yer0);
        if (klavye) { sakin = 0; d.focus({ preventScroll: true }); } else el.kok.focus({ preventScroll: true });
        akis = { ad: 'gec', t: 0, sure: bildi ? GECIS + 300 : 6000 };
    }

    /** Doğru yama şıktan kalkar, boş yere uçar (süs: durum zaten yazılmıştır). */
    function yamaUcur(a) {
        const t = el.soruTuval;
        if (C.AZALT.matches || !t.animate) return;
        const b = t.getBoundingClientRect(), kaynak = el.sik[soruD.q.sik.indexOf(soruD.q.dogru)].querySelector('canvas'), c = h('canvas', { class: 'tt-ucan', 'aria-hidden': 'true' });
        c.width = kaynak.width; c.height = kaynak.height; c.getContext('2d').drawImage(kaynak, 0, 0);
        Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
        const [X, Y] = soruD.bosYer || [0.5, 0.5], dx = b.left + X * b.width - a.left - a.width / 2, dy = b.top + Y * b.height - a.top - a.height / 2;
        el.perde.append(c);
        t.animate([{ opacity: 0.35 }, { opacity: 0.35, offset: 0.7 }, { opacity: 1 }], { duration: 380 });
        const s = c.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(.7)` }], { duration: 330, easing: 'cubic-bezier(.3, 0, .3, 1)' });
        s.onfinish = s.oncancel = () => c.remove();
    }
    /** Bitmiş kilimin küçük resmi; puskul: 1 krem, 2 altın. boy: en çok css pikseli. */
    function kilimResmi(c, desen_, puskul, boy, en) {
        const o = Math.min(2, window.devicePixelRatio || 1), W = desen_[0].length, N = desen_.length, k = Math.max(1, Math.floor(Math.min((boy - 8) / N, (en || 1e3) / W, 24) * o) / o), w = W * k + 8, g = N * k + kisp(k) + 6;
        c.width = Math.round(w * o); c.height = Math.round(g * o); c.style.width = w + 'px'; c.style.height = g + 'px';
        const x = c.getContext('2d'); x.setTransform(o, 0, 0, o, 0, 0);
        C.kilim(x, desen_, N, 4, 4, k, { puskul }); x.fillStyle = '#8A5A34'; x.fillRect(0, 1, w, 4);
    }
    const kisp = (k) => Math.max(3, Math.min(18, k * 0.62)) + 2;

    // ================================================================ pencereler
    function pencere(baslik, sinif, ...cocuk) {
        el.perde.replaceChildren(h('div', { class: 'tt-pencere ' + (sinif || ''), role: 'group', 'aria-label': baslik }, h('h2', { text: baslik }), cocuk));
        el.perde.hidden = false; sakin = 0;
        const d = el.perde.querySelector('.tt-ana');
        if (d) d.focus({ preventScroll: true });
    }
    function karistiAc() {
        kayit.d[no] = (kayit.d[no] || 0) + 1; kaydet();
        ses('whoosh');
        pencere('Tezgâh bu sefer çok karıştı.', 'tt-karisti', h('p', { text: D.sira ? D.sira + ' sıra dokudun. Bir daha deneyelim mi?' : 'Bir daha deneyelim mi?' }),
            h('div', { class: 'tt-dugmeler' }, dugme('tt-ana', () => { ses('tap'); oyunAc(no); }, ikon('ortak', 'tekrar'), h('span', { text: 'Bir daha dene' })), dugme('tt-iki', () => { ses('tap'); menuAc(); }, ikon('ortak', 'ev'), h('span', { text: 'Menü' }))));
    }
    function serbestSonAc() {
        const puan = D.puan, yeniRekor = puan > 0 && puan >= rekor;
        el.skor = dugme('tt-iki tt-skor-dugme', () => { ses('tap'); adSor(puan); }, ikon('ortak', 'kupa'), h('span', { text: 'Skoru kaydet' }));
        if (!puan) el.skor = null;
        el.kayitYeri = h('div', { class: 'tt-kayit' }); el.liste = h('div', { class: 'tt-liste' });
        const benim = S.dizi(), resim = benim.length ? h('canvas', { class: 'tt-benim', role: 'img', 'aria-label': 'Dokuduğun kilim' }) : null;
        if (resim) kilimResmi(resim, benim.slice(-14), 1, el.kok.classList.contains('kisa') ? 64 : el.kok.classList.contains('basik') ? 108 : 150, el.kok.classList.contains('basik') ? 170 : 300);
        ses('complete');
        pencere(D.sira ? 'Güzel dokudun!' : 'Tezgâh doldu', 'tt-son', yildizlar(M.serbestYildiz(D.sira), 'kutla'), resim,
            h('div', { class: 'tt-sonuc' }, h('div', {}, h('b', { text: String(puan) }), h('span', { text: 'puan' })), h('div', {}, h('b', { text: String(D.sira) }), h('span', { text: 'sıra' })), h('div', {}, h('b', { text: String(rekor) }), h('span', { text: yeniRekor ? 'yeni rekor!' : 'rekorun' }))),
            h('div', { class: 'tt-dugmeler' }, dugme('tt-ana', () => { ses('tap'); oyunAc('serbest'); }, ikon('ortak', 'tekrar'), h('span', { text: 'Bir daha dene' })), el.skor, dugme('tt-iki', () => { ses('tap'); menuAc(); }, ikon('ortak', 'ev'), h('span', { text: 'Menü' }))),
            el.kayitYeri, el.liste);
    }

    // ---------------------------------------------------------------- genel skor listesi (yalnız Serbest, yalnız istenirse)
    function adSor(skor) {
        if (kaydedildi || el.kayitYeri.querySelector('input')) return;
        const giris = h('input', { type: 'text', maxlength: '16', placeholder: 'Adın (en çok 16 harf)', 'aria-label': 'Adın', autocomplete: 'off', enterkeyhint: 'done' });
        const yolla = () => {
            const ad = (giris.value || '').trim();
            if (!ad) { giris.focus(); giris.classList.remove('salla'); void giris.offsetWidth; giris.classList.add('salla'); return; }
            skorKaydet(ad.slice(0, 16), skor);
        };
        // Enter burada biter: kutu kalkınca belgeye ulaşan aynı Enter "Bir daha dene"ye basmasın
        giris.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); yolla(); } });
        el.skor.hidden = true;
        el.kayitYeri.replaceChildren(h('div', { class: 'tt-adsor' }, giris, dugme('tt-ana', yolla, h('span', { text: 'Kaydet' }))));
        giris.focus();
    }
    const durumYaz = (yer_, yazi, sinif) => yer_.replaceChildren(h('p', { class: 'tt-durum ' + (sinif || ''), text: yazi }));
    async function skorKaydet(ad, skor) {
        if (kaydedildi) return;
        kaydedildi = true;                               // çift basışta iki kayıt gitmesin
        const o = oturum, yeri = el.kayitYeri, liste = el.liste, dg = el.skor, burada = () => o === oturum && yeri.isConnected;
        durumYaz(yeri, 'Kaydediliyor…');
        const yavas = setTimeout(() => { if (burada()) durumYaz(yeri, 'Hâlâ kaydediliyor. İnternet bağlantına bir bak.'); }, 7000);
        let db, anahtar;
        try {
            db = firebase.database();                    // bağlantı ilk kez burada kurulur
            anahtar = (await db.ref('leaderboards/tetris').push({ name: ad, score: Math.min(1000000, Math.floor(skor)), timestamp: firebase.database.ServerValue.TIMESTAMP })).key;
        } catch (e) {
            clearTimeout(yavas);
            if (!burada()) return;
            kaydedildi = false;
            durumYaz(yeri, 'Şu an kaydedilemedi. Biraz sonra yeniden dene.', 'hata');
            if (dg) dg.hidden = false;
            return;
        }
        clearTimeout(yavas);
        if (!burada()) return;
        durumYaz(yeri, 'Kaydedildi!', 'iyi');
        durumYaz(liste, 'Sıralama yükleniyor…');
        try {
            const L = [];
            (await db.ref('leaderboards/tetris').orderByChild('score').limitToLast(50).once('value')).forEach((c) => { const v = c.val() || {}; L.push({ key: c.key, name: v.name || 'Anonim', score: v.score || 0, t: v.timestamp || 0 }); });
            L.sort((a, b) => b.score - a.score || a.t - b.t);
            const s = L.findIndex((x) => x.key === anahtar);
            if (!burada()) return;
            if (s >= 0) { listeCiz(liste, L, anahtar, Math.floor(s / 10)); return; }
            let ust = 50;
            try { ust = 0; (await db.ref('leaderboards/tetris').orderByChild('score').startAfter(skor).once('value')).forEach(() => { ust++; }); } catch (e) { ust = 50; }
            if (burada()) liste.replaceChildren(h('p', { class: 'tt-durum' }, h('span', { text: 'Sıralaman: ' }), h('b', { text: '#' + (ust + 1) })), h('p', { class: 'tt-durum', text: 'İlk 50 için birkaç sıra daha doku!' }));
        } catch (e) { if (burada()) durumYaz(liste, 'Sıralama şu an yüklenemedi.', 'hata'); }
    }
    function listeCiz(yeri, L, anahtar, sayfa) {
        const n = Math.ceil(L.length / 10), bas = sayfa * 10, git = (s) => () => { ses('tap'); listeCiz(yeri, L, anahtar, s); };
        const once = dugme('tt-iki', git(sayfa - 1), h('span', { text: 'Önceki' })), sonraki = dugme('tt-iki', git(sayfa + 1), h('span', { text: 'Sonraki' }));
        once.disabled = sayfa === 0; sonraki.disabled = sayfa >= n - 1;
        yeri.replaceChildren(h('h3', { text: 'İlk 50' }),
            h('ol', { start: String(bas + 1) }, L.slice(bas, bas + 10).map((x, i) => h('li', { class: x.key === anahtar ? 'ben' : null }, h('i', { text: String(bas + i + 1) }), h('span', { text: String(x.name).slice(0, 16) }), h('b', { text: String(x.score) })))),
            h('div', { class: 'tt-sayfa' }, once, h('span', { text: (sayfa + 1) + ' / ' + n }), sonraki));
    }

    // ---------------------------------------------------------------- mola
    const oynaniyor = () => ekran === 'oyun' && D && (!D.bitti || D.asama === 'sil' || !!akis);
    function molaAc() {
        if (!oynaniyor() || mola === 'kart') return;
        mola = 'kart'; birakHepsi();
        if (el.sayi) { el.sayi.remove(); el.sayi = null; }
        el.bildirim.hidden = true; bildirimT = 0;
        el.molaPerde = h('div', { class: 'tt-perde tt-mola-perde' }, h('div', { class: 'tt-pencere', role: 'group', 'aria-label': 'Mola' }, h('h2', { text: 'Mola' }),
            h('div', { class: 'tt-dugmeler' }, dugme('tt-ana', molaBitir, ikon('ortak', 'oynat'), h('span', { text: 'Devam et' })), dugme('tt-iki', () => { ses('tap'); oyunAc(no); }, ikon('ortak', 'tekrar'), h('span', { text: 'Baştan başla' })), dugme('tt-iki', () => { ses('tap'); menuAc(); }, ikon('ortak', 'ev'), h('span', { text: 'Menü' }))),
            dokunmatik ? null : tusListesi('tt-tuslar tt-mola-tuslar')));
        el.kok.append(el.molaPerde);
        el.molaPerde.querySelector('.tt-ana').focus({ preventScroll: true });
        ipucuGuncelle();
    }
    /** Sekme gizlendi, odak gitti ya da ekran döndü. Yanıt bekleyen soruda zaman akmaz: kart açılmaz. */
    function kendiMola() {
        if (!kap) return;
        birakHepsi();
        if (mola === 'say' || (oynaniyor() && !(soruD && soruD.secilen === null))) molaAc();
    }
    function molaBitir() {
        if (mola !== 'kart') return;
        ses('tap');
        el.molaPerde.remove(); el.molaPerde = null;
        el.kok.focus({ preventScroll: true });
        if (akis || D.bitti) { mola = ''; return; }        // kutlamada, soruda sayım gerekmez
        mola = 'say'; sayim = 3 * SAYIM;
        el.sayi = h('div', { class: 'tt-sayi', 'aria-hidden': 'true', text: '3' });
        Object.assign(el.sayi.style, { left: yer.T.x + yer.T.w / 2 + 'px', top: yer.T.y + yer.T.h * 0.4 + 'px' });
        el.sahne.append(el.sayi);
    }

    // ================================================================ girdi
    const calisir = () => ekran === 'oyun' && D && !mola && !D.bitti && !akis && !soruD;
    function eylem(k) { if (!calisir()) return; D.yap(k); olaylar(); }
    /** Aynı yön hem tuşla hem düğmeyle tutulabilir: sonuncusu bırakınca durur. */
    function tut(k, kim) { if (!calisir()) return; (tutan[k] = tutan[k] || new Set()).add(kim); D.bas(k); olaylar(); }
    function birak(k, kim) { const s = tutan[k]; if (!s || !s.delete(kim) || s.size) return; if (D) D.birak(k); }
    function birakHepsi() { tutan = {}; parmaklar.clear(); if (D) D.hepsiniBirak(); if (el.dugmeler) el.dugmeler.forEach((e) => e.classList.remove('basili')); }
    const TEK = { birak: 'birak', cevir: 'cevir', sepet: 'sepet' };
    function tutmaDugmesi(b, ad) {
        const bitir = (o) => { b.classList.remove('basili'); if (!TEK[ad]) birak(ad, 'p' + o.pointerId); };
        b.addEventListener('pointerdown', (o) => {
            if (o.button) return;
            o.preventDefault(); o.stopPropagation();
            try { b.setPointerCapture(o.pointerId); } catch (e) { /* sahte dokunuş */ }
            b.classList.add('basili');
            if (TEK[ad]) eylem(TEK[ad]); else tut(ad, 'p' + o.pointerId);
        });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => b.addEventListener(t, bitir));
        b.addEventListener('click', (o) => { if (!o.detail) eylem(TEK[ad] || { sol: 'sola', sag: 'saga', asagi: 'indir' }[ad]); });     // klavye ya da ekran okuyucu
    }
    const KAYAN = 20;                                    // px: bundan az kayan ve iş görmeyen kısa dokunuş, dokunuştur
    /** Tezgâhta hareket: yana sürükle kaydırır, dokun çevirir, aşağı sürükle indirir, aşağı fiske bırakır, yukarı fiske sepete koyar. */
    function hareketler(e) {
        e.addEventListener('pointerdown', (o) => {
            if (o.button || !calisir() || o.target.closest('button, .tt-perde')) return;
            o.preventDefault();
            el.kok.focus({ preventScroll: true });
            parmaklar.set(o.pointerId, { x0: o.clientX, y0: o.clientY, x: o.clientX, y: o.clientY, t: o.timeStamp, tur: '', iz: [[o.timeStamp, o.clientX, o.clientY]], parca: D.parcaSayisi });
            try { e.setPointerCapture(o.pointerId); } catch (err) { /* sahte dokunuş */ }
        });
        e.addEventListener('pointermove', (o) => {
            const q = parmaklar.get(o.pointerId);
            if (!q || !calisir()) return;
            const k = yer.k, X = o.clientX, Y = o.clientY, a = Math.max(k, 24), ilk = Math.min(KAYAN, a * 0.6);
            q.iz.push([o.timeStamp, X, Y]); while (q.iz.length > 2 && o.timeStamp - q.iz[0][0] > 120) q.iz.shift();
            if (!q.tur && Math.hypot(X - q.x0, Y - q.y0) >= 10) { q.tur = Math.abs(X - q.x0) >= Math.abs(Y - q.y0) ? 'yatay' : 'dikey'; q.yatay = q.tur === 'yatay'; q.y = q.y0; q.x = q.x0; }
            if (q.tur === 'yatay') {
                while (Math.abs(X - q.x) >= (q.kaydi ? a : ilk)) { const yon = Math.sign(X - q.x); q.x = q.kaydi ? q.x + yon * a : X; q.kaydi = true; eylem(yon > 0 ? 'saga' : 'sola'); if (!calisir()) return; if (q.x === X) break; }
                if (Y - q.y > 1.5 * k && Math.abs(X - q.x) < ilk) { q.tur = 'dikey'; q.y = Y; }
            } else if (q.tur === 'dikey') {
                if (q.parca !== D.parcaSayisi) { q.y = Y; return; }       // parça kondu: aynı sürükleme sonrakini indirmez
                while (Y - q.y >= Math.max(k, 14)) { q.y += Math.max(k, 14); q.indi = true; eylem('indir'); if (!calisir()) return; }
            }
        });
        const bitir = (o) => {
            const q = parmaklar.get(o.pointerId);
            if (!q) return;
            parmaklar.delete(o.pointerId);
            if (o.type !== 'pointerup' || !calisir()) return;
            const dx = o.clientX - q.x0, dy = o.clientY - q.y0, k = yer.k;
            if (!q.kaydi && !q.indi && Math.max(Math.abs(dx), Math.abs(dy)) < KAYAN) { if (o.timeStamp - q.t < 400) eylem('cevir'); return; }      // parmak biraz kaysa da, dokunuş yavaş olsa da çevirir; duran başparmak çevirmez
            if (q.yatay || q.tur !== 'dikey' || q.parca !== D.parcaSayisi) return;                   // yana sürükleme başladıysa fiske sayılmaz
            const son_ = q.iz[0], ey = o.clientY - son_[2], ht = Math.max(1, o.timeStamp - son_[0]), v = ey / ht;
            if (Math.abs(dy) < 2.5 * Math.min(k, 26) || Math.abs(dy) < 2 * Math.abs(dx) || Math.abs(v) < 1) return;
            eylem(dy > 0 ? 'birak' : 'sepet');
        };
        ['pointerup', 'pointercancel'].forEach((t) => e.addEventListener(t, bitir));
    }

    const TUSLAR = { arrowleft: 'sol', a: 'sol', arrowright: 'sag', d: 'sag', arrowdown: 'asagi', s: 'asagi', arrowup: 'cevir', w: 'cevir', x: 'cevir', z: 'ters', control: 'ters', ' ': 'birak', spacebar: 'birak', c: 'sepet', shift: 'sepet', p: 'mola' };
    function tusBas(e) {
        if (!kap || !el.kok || !el.kok.isConnected || e.defaultPrevented || e.altKey || e.metaKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
        const k = TUSLAR[(e.key || '').toLocaleLowerCase('en')];
        if (e.ctrlKey && k !== 'ters') return;
        if (!klavye) { klavye = true; el.kok.dataset.giris = 'tus'; }
        if (ekran === 'menu') { menuTusu(e); return; }
        if (ekran !== 'oyun') return;
        if (k === 'mola') { if (!e.repeat) { if (mola === 'kart') molaBitir(); else if (!(soruD && soruD.secilen === null)) molaAc(); } e.preventDefault(); return; }
        if (!mola && !el.perde.hidden && e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); sakin = 0; return; }      // basılı kalan tuş seçim değildir
        if (soruD && !mola) {
            const i = ['1', '2', '3'].indexOf(e.key);
            if (i >= 0 && !e.repeat) { e.preventDefault(); if (sakin >= SAKIN) yanitla(i); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const L = el.sik, s = L.indexOf(document.activeElement); if (soruD.secilen === null) L[(s + (e.key === 'ArrowRight' ? 1 : 2) + (s < 0 ? 0 : 0) + 3) % 3].focus({ preventScroll: true }); }
            return;
        }
        if (mola === 'kart' || !el.perde.hidden) {        // pencerede oklar düğmeler arasında gezer
            if (/^Arrow/.test(e.key)) { const L = [...(el.molaPerde || el.perde).querySelectorAll('button:not(:disabled):not([hidden])')], s = L.indexOf(document.activeElement); if (L.length) { e.preventDefault(); L[(s + (/Left|Up/.test(e.key) ? -1 : 1) + L.length) % L.length].focus({ preventScroll: true }); } }
            return;
        }
        if (!k) return;
        e.preventDefault();
        if (e.repeat) return;                             // basılı tutma motorun işi: işletim sisteminin tekrarları sayılmaz
        if (k === 'sol' || k === 'sag' || k === 'asagi') tut(k, 't' + e.key.toLocaleLowerCase('en')); else eylem(k);
    }
    function tusBirak(e) { const t = (e.key || '').toLocaleLowerCase('en'), k = TUSLAR[t]; if (k === 'sol' || k === 'sag' || k === 'asagi') birak(k, 't' + t); }
    function menuTusu(e) {
        if (!/^Arrow/.test(e.key)) { if (e.key === 'Enter' && !el.kok.contains(document.activeElement)) { e.preventDefault(); el.basla.click(); } return; }
        e.preventDefault();
        const L = [...el.kok.querySelectorAll('.tt-kilim')], dik = el.kok.classList.contains('dik'), a = document.activeElement, s = L.indexOf(a), alt = [el.basla, el.serbest].filter((d) => !d.hidden), yon = e.key.slice(5);
        const sag = dik ? 1 : 4, asagi = dik ? 4 : 1;
        if (s < 0) { const i = alt.indexOf(a); if (yon === 'Down' || (dik && yon === 'Right')) alt[Math.min(alt.length - 1, i + 1)].focus(); else if (yon === 'Up' && i > 0) alt[i - 1].focus(); else if (yon === 'Left' || yon === 'Up') L[dik ? 16 : 16 + 3].focus(); return; }
        const n = s + { Left: -sag, Right: sag, Up: -asagi, Down: asagi }[yon];
        if (n < 0) return;
        if (n >= L.length || (!dik && yon === 'Down' && s % 4 === 3)) { el.basla.focus(); return; }
        L[n].focus();
    }

    // ================================================================ döngü
    function olaylar() {
        if (!D) return;
        const o = oturum;
        while (D && D.olaylar.length) { isle(D.olaylar.shift()); if (o !== oturum) return; }
        if (el.hedef) yaziGuncelle();
        ipucuGuncelle();
    }
    function dongu(an) {
        kareNo = requestAnimationFrame(dongu);
        const dt = Math.max(0, Math.min(100, an - son)), o = oturum; son = an;
        if (ekran !== 'oyun' || !S || !yer) return;
        if (mola === 'say') {
            const once = Math.ceil(sayim / SAYIM); sayim -= dt;
            if (sayim <= 0) { mola = ''; el.sayi.remove(); el.sayi = null; ipucuGuncelle(); } else if (Math.ceil(sayim / SAYIM) !== once) { el.sayi.textContent = String(Math.ceil(sayim / SAYIM)); ses('tap'); }
        }
        if (mola) { S.ciz(); return; }
        sakin += dt;
        if (!D.bitti || D.asama === 'sil') { D.adim(dt); olaylar(); if (o !== oturum) return; }
        S.adim(dt);
        if (bildirimT > 0) { bildirimT -= dt; if (bildirimT <= 0) el.bildirim.hidden = true; }
        if (akis) { akisAdim(dt); if (o !== oturum) return; }
        S.ciz();
    }

    /** Testler ve ekran resmi betikleri durumu buradan okur (oyunu değiştirmez). */
    const bak = () => ({ ekran, no, mola, akis: akis && akis.ad, soru: soruD && { ...soruD.q, secilen: soruD.secilen }, yer, rekor, kayit, yardim, ipucu: ipucuAd, S: S && S.bak(),
        D: D && { asama: D.asama, sira: D.sira, hedef: D.hedef, dugum: D.dugum, puan: D.puan, parca: D.parca && { ...D.parca }, siradaki: D.siradaki.slice(), sepet: D.sepet, bitti: D.bitti, gecti: D.gecti, sayi: D.parcaSayisi, golge: D.parca ? D.golge() : null, G: D.G.map((r) => r.map((c) => (c ? c.h : '.')).join('')), ms: D.ms, W: D.W, H: D.H } });

    return { id, levels, init, destroy, bak };
})();
