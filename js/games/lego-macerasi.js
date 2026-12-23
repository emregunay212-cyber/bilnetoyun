/* ============================================
   OYUN: Vinç Ustası (katalogda "lego-macerasi") — vinci programla, yapıyı kur
   --------------------------------------------
   Komut blokları (sola, sağa, al, bırak, tekrarla) dizilir, vinç onları sırayla yapar; plan dolunca iş biter.
   6 proje × 4 iş: hub'ın bir seviyesi bir projedir. Kurallar: lego-macerasi-motor.js, bölümler: -isler.js, çizim: -cizim.js.
   Bu dosyada yalnız akış, arayüz ve kayıt vardır. Kayıt: legomacerasi_ilerleme = { v: 1, is: { '1-1': 3, … }, son: '2-3' }
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı tek başına isterse öteki dosyalar listesinde yoktur: sayfa bir kez yenilenir.
try {
    if (!window.VincSahne && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'lego-macerasi');
        location.replace(location.pathname + '?oyun=lego-macerasi');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global VincMotor, VincIsler, VincSahne, OyunGorsel */

const LegoMacerasi = (() => {
    const id = 'lego-macerasi', ANAHTAR = 'legomacerasi_ilerleme';
    const levels = [{}, {}, {}, {}, {}, {}];
    const BLOK = {
        L: { ad: 'Sola', ikon: 'i_ok', sinif: 'vu-b-l', tus: '←' }, R: { ad: 'Sağa', ikon: 'i_ok', sinif: 'vu-b-r', tus: '→' },
        A: { ad: 'Al', ikon: 'i_al', sinif: 'vu-b-a', tus: 'A' }, B: { ad: 'Bırak', ikon: 'i_birak', sinif: 'vu-b-b', tus: 'B' },
        T: { ad: 'Tekrarla', ikon: 'i_tekrar', sinif: 'vu-b-t', tus: 'T' },
    };
    const YENI = { L: '1-2', T: '4-1' };                       // bloğun ilk göründüğü iş: "Yeni" etiketi
    const IPUCU_HATA = 3, GEC_HATA = 6, CIFT = 500, CIFT_TAMAM = 350;   // CIFT: Çalıştır'a ve Tekrarla'ya bu kadar ms içinde ikinci dokunuş sayılmaz; Tamam'da daha kısa, art arda iki Tekrarla bilerek de konur (4-4)

    let kok = null, geri = null, sahne = null, E = {}, oturum = 0;
    let proje = 1, no = 1, is = null, program = [], imlec = { ust: 0, ic: null };
    let durum = 'kur';                                          // kur | calis | adim | hata | kutla | gosteri | menu
    let D = null, A_ = [], sira = 0, hizli = false, hatalar = 0, ipucuNo = 0, basAn = 0, tekrarAn = -CIFT, kapaAn = -CIFT, isaret = null, yildizlar = [], duraklat = false, tablo = null, surukle = null, tusRef = null, sekmeRef = null;
    let fareDugme = null;                                       // son basılan düğme (fare, parmak): üst çubuktaki düğme basınca odakta kalır ama Enter ve Boşluk oyunundur

    /* ---------- küçük araçlar ---------- */
    function h(tur, ozellik, ...cocuk) {
        const e = document.createElement(tur);
        for (const k in ozellik || {}) {
            const d = ozellik[k];
            if (d === null || d === undefined || d === false) continue;
            if (k === 'class') e.className = d;
            else if (k === 'text') e.textContent = d;
            else if (k.startsWith('on')) e.addEventListener(k.slice(2), d);
            else e.setAttribute(k, d === true ? '' : d);
        }
        for (const c of cocuk.flat()) if (c) e.append(c);
        return e;
    }
    const resim = (oyun, ad, sinif) => h('img', { src: OyunGorsel.yol(oyun, ad), alt: '', draggable: 'false', class: sinif || null });
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses kapalı */ } };

    /* ---------- kayıt ---------- */
    function oku() {
        try {
            const k = JSON.parse(localStorage.getItem(ANAHTAR) || 'null');
            if (k && k.v === 1 && k.is && typeof k.is === 'object') return { v: 1, is: k.is, son: typeof k.son === 'string' ? k.son : '', hub: k.hub && typeof k.hub === 'object' ? k.hub : undefined };
        } catch (e) { /* bozuk kayıt: baştan */ }
        return { v: 1, is: {}, son: '' };
    }
    function yazKayit(f) {
        const k = oku();
        f(k);
        try { localStorage.setItem(ANAHTAR, JSON.stringify(k)); } catch (e) { /* depolama kapalı */ }
    }
    const yapildi = (k, p, n) => typeof k.is[p + '-' + n] === 'number';
    const projeBitti = (k, p) => [1, 2, 3, 4].every((n) => yapildi(k, p, n));
    const bitenler = () => { const k = oku(); return [1, 2, 3, 4, 5, 6].filter((p) => projeBitti(k, p)); };
    const ilkEksik = (k, p) => [1, 2, 3, 4].find((n) => !yapildi(k, p, n)) || 1;
    /** Biten projenin hub yıldızı hemen yazılır: kutlama sürerken çıkan çocuk onu kaybetmesin. Açılışta (eskiler) yıldızı yazılmamış eski kayıt
        bir kez tamamlanır; yazılan proje k.hub'da durur, yoksa yöneticinin sıfırladığı yıldız her açılışta geri gelirdi. */
    function yildizYaz(eskiler) {
        const k = oku(), hub = k.hub || {}, yeni = (eskiler ? [1, 2, 3, 4, 5, 6].filter((p) => !hub[p]) : [proje]).filter((p) => projeBitti(k, p));
        if (!yeni.length) return;
        try {
            for (const p of yeni) {
                const t = [1, 2, 3, 4].reduce((a, n) => a + k.is[p + '-' + n], 0);
                Progress.setLevelStars(id, p, Math.max(1, Math.min(3, Math.round(t / 4))));
                hub[p] = 1;
            }
            App.updateStarCounter();
        } catch (e) { return; }
        yazKayit((q) => { q.hub = hub; });
    }
    const acik = (k, p) => p === 1 || projeBitti(k, p - 1) || [1, 2, 3, 4].some((n) => yapildi(k, p, n));

    /* ---------- kuruluş ---------- */
    function init(alan, seviye, cb) {
        destroy();
        oturum++;
        const benim = oturum;
        geri = cb;
        proje = Math.max(1, Math.min(6, seviye || 1));
        kur(alan);
        sahne = VincSahne.kur(E.tuval, { biten: bitenler, ses, ust: () => (E.ust.offsetLeft > 60 ? 6 : 48), yanlis: () => geri.onWrong() });
        sahne.hazir.then(() => { if (benim === oturum) kok.classList.add('hazir'); });
        if (geri.onLevelPick === undefined) geri.onLevelPick = () => {};
        yildizYaz(true);
        const k = oku();
        projeAc(proje, ilkEksik(k, proje));
        if (!cb.otomatik && proje === 1 && Object.keys(k.is).length) menuAc();
        try { sessionStorage.removeItem('bo_eski_sekme'); } catch (e) { /* yok */ }
    }

    function destroy() {
        oturum++;
        if (sahne) { sahne.kapat(); sahne = null; }
        if (tablo) { tablo.kapat(); tablo = null; }
        if (tusRef) document.removeEventListener('keydown', tusRef);
        document.removeEventListener('pointerdown', dugmeyeBasildi, true);
        if (sekmeRef) document.removeEventListener('visibilitychange', sekmeRef);
        tusRef = sekmeRef = null;
        surukleBitir();
        if (kok) kok.remove();
        kok = null;
        E = {};
        duraklat = hizli = false;
    }

    function kur(alan) {
        const dugme = (sinif, ad, ikon, f, ek) => h('button', { type: 'button', class: 'vu-d ' + sinif, 'aria-label': ad, title: ad, onpointerdown: (e) => { e.preventDefault(); if (e.button) return; f(); }, onclick: (e) => { if (!e.detail) f(); } }, ikon, ek);
        E.tuval = h('canvas', { class: 'vu-tuval', role: 'img', 'aria-label': 'Şantiye: vinç, paletler ve yapının planı' });
        E.proje = h('b', { class: 'vu-ad' });
        E.noktalar = h('span', { class: 'vu-noktalar', 'aria-hidden': 'true' });
        E.hedef = h('b');
        E.kutla = h('div', { class: 'vu-kutla', 'aria-hidden': 'true' });
        E.sahne = h('div', { class: 'vu-sahne' }, E.tuval, E.kutla);
        E.ust = h('div', { class: 'vu-ust' },
            h('div', { class: 'vu-cip vu-cip-proje' }, E.proje, E.noktalar),
            h('div', { class: 'vu-cip vu-cip-hedef' }, resim('ortak', 'yildiz'), resim('ortak', 'yildiz'), resim('ortak', 'yildiz'), E.hedef),
            dugme('vu-ev', 'Kasabam', resim(id, 'i_kasaba'), menuAc, h('span', { text: 'Kasabam' })));
        E.soz = h('p', { class: 'vu-soz', role: 'status', 'aria-live': 'polite' });
        E.kalan = h('i', { class: 'vu-kalan', 'aria-hidden': 'true' });
        E.ampul = dugme('vu-ampul', 'İpucu', resim('ortak', 'ampul'), ipucuVer, E.kalan);
        E.gec = h('button', { type: 'button', class: 'vu-gec', hidden: true, text: 'Zıp göstersin', onclick: gosteriBasla });
        E.program = h('div', { class: 'vu-program', role: 'group', 'aria-label': 'Program' });
        E.palet = h('div', { class: 'vu-palet', role: 'group', 'aria-label': 'Komut blokları' });
        E.sil = dugme('vu-sil', 'Son bloğu sil', resim(id, 'i_silgi'), sil);
        E.adim = dugme('vu-adim', 'Adım adım', resim(id, 'i_adim'), adimBas);
        E.oynatIkon = resim(id, 'i_oynat');
        E.oynatYazi = h('span', { text: 'Çalıştır' });
        E.oynat = dugme('vu-oynat', 'Çalıştır', E.oynatIkon, oynatBas, E.oynatYazi);
        E.hizYazi = h('b', { text: '×1' });
        E.hiz = dugme('vu-hiz', 'Hız', E.hizYazi, hizBas);
        E.kac = h('div', { class: 'vu-kac', hidden: true, role: 'group', 'aria-label': 'Kaç kez tekrarlansın?' });
        E.menu = h('div', { class: 'vu-menu', hidden: true });
        E.perde = h('button', { type: 'button', class: 'vu-perde', hidden: true, onclick: duraklatBas }, resim('ortak', 'duraklat'), h('b', { text: 'Mola' }), h('span', { text: 'Devam etmek için dokun ya da P’ye bas' }));
        kok = h('div', { class: 'vu-wrap' }, E.sahne, E.ust,
            h('div', { class: 'vu-panel' },
                h('div', { class: 'vu-mesaj' }, E.soz, E.gec, E.ampul),
                E.program, E.palet,
                h('div', { class: 'vu-kumanda' }, E.sil, E.adim, E.oynat, E.hiz)),
            E.kac, E.menu, E.perde);
        alan.append(kok);
        E.program.addEventListener('pointerdown', surukleBasla);
        E.program.addEventListener('click', (e) => {
            const el = e.target.closest('.vu-h');
            if (el) { if (!e.detail && duzenlenir()) dokun(el.dataset.yol.split('.').map(Number)); return; }   // Sekme + Enter
            if (e.target === E.program || e.target.classList.contains('vu-bos')) { imlec = { ust: program.length, ic: null }; kacKapat(); cizProgram(); }
        });
        tusRef = tus;
        document.addEventListener('keydown', tusRef);
        document.addEventListener('pointerdown', dugmeyeBasildi, true);
        sekmeRef = () => { if (document.hidden && (durum === 'calis' || durum === 'gosteri') && !duraklat) duraklatBas(); };
        document.addEventListener('visibilitychange', sekmeRef);
    }

    /* ---------- proje ve iş ---------- */
    function projeAc(p, n) {
        proje = p;
        const k = oku();
        yildizlar = [1, 2, 3, 4].map((i) => (i < n && yapildi(k, p, i) ? k.is[p + '-' + i] : null));
        isAc(n, true);
        if (geri.setTotal) geri.setTotal(4);
    }
    function isAc(n, tazele) {
        no = n;
        is = VincIsler.kur(proje, no);
        program = [];
        imlec = { ust: 0, ic: null };
        hatalar = ipucuNo = 0;
        basAn = -CIFT;
        isaret = null;
        durum = 'kur';
        sahne.unut();
        sahne.isKur(is, tazele);
        yazKayit((k) => { k.son = proje + '-' + no; });
        E.proje.textContent = proje + '. ' + is.ad;
        E.noktalar.replaceChildren(...[1, 2, 3, 4].map((i) => h('i', { class: i < no ? 'tamam' : i === no ? 'simdi' : '' })));
        E.hedef.textContent = VincMotor.say(VincMotor.yaz(is.cozum)) + ' blok';
        E.hedef.parentElement.setAttribute('aria-label', '3 yıldız için ' + E.hedef.textContent);
        E.kutla.className = 'vu-kutla';
        E.gec.hidden = true;
        ampulCiz();
        soyle(is.soz);
        paletKur();
        cizProgram();
        dugmeler();
    }
    const soyle = (yazi, tur) => { kacKapat(); E.soz.textContent = yazi; E.soz.className = 'vu-soz' + (tur ? ' ' + tur : ''); };

    function paletKur() {
        E.palet.replaceChildren(...[...'LRABT'].filter((t) => is.blok.includes(t)).map((t) => {
            const b = BLOK[t];
            const d = h('button', { type: 'button', class: 'vu-blok vu-p ' + b.sinif, 'data-blok': t, 'aria-label': b.ad, title: b.ad + ' (' + b.tus + ')',
                onpointerdown: (e) => { e.preventDefault(); if (!e.button) blokEkle(t, true); }, onclick: (e) => { if (!e.detail) blokEkle(t); } }, resim(id, b.ikon), h('span', { text: b.ad }));
            if (YENI[t] === proje + '-' + no) d.append(h('em', { text: 'Yeni' }));
            return d;
        }));
    }

    /* ---------- program ---------- */
    const dolu = () => VincMotor.say(program);
    const ic = () => (imlec.ic !== null && program[imlec.ust] && program[imlec.ust].t === 'T' ? program[imlec.ust] : null);
    /** Program ancak kurarken değişir; hata gösteriliyorsa ya da adımlanıyorsa sahne başa döner. */
    function duzenlenir() {
        if (durum === 'kur') return true;
        if (durum === 'hata' || durum === 'adim') { basaDon(); return true; }
        return false;
    }
    function basaDon() {
        sahne.unut();
        isaret = null;
        durum = 'kur';
        sahne.geri();
        dugmeler();
    }

    function blokEkle(t, dokundu) {
        if (duraklat || !duzenlenir() || !is.blok.includes(t)) return;
        if (t === 'T' && ic() && !ic().ic.length && performance.now() - tekrarAn < CIFT) return;    // çift dokunuş yeni konan boş Tekrarla'yı silmez
        if (t === 'T' && dokundu && !ic() && performance.now() - kapaAn < CIFT_TAMAM) return;        // Tamam'a çift dokunuş ardına boş Tekrarla koymaz
        kapaAn = -CIFT;
        isaret = null;
        if (E.soz.classList.contains('hata') || E.soz.classList.contains('ipucu')) soyle(is.soz);
        if (t === 'T' && ic()) { tekrarKapat(); return; }
        if (dolu() + (t === 'T' ? 2 : 1) > is.yuva) {
            soyle(is.blok.includes('T') && !program.some((b) => b.t === 'T') ? 'Yer kalmadı. Tekrarla bloğu yer kazandırır.' : 'Yer kalmadı. Bir bloğa dokun, çıksın.', 'hata');
            sallat(E.program);
            ses('error');
            return;
        }
        ses('tap');
        const T = ic();
        if (T) { T.ic.splice(imlec.ic, 0, { t }); imlec.ic++; } else if (t === 'T') {
            program.splice(imlec.ust, 0, { t: 'T', n: 2, ic: [] });
            imlec.ic = 0;
            tekrarAn = performance.now();
        } else { program.splice(imlec.ust, 0, { t }); imlec.ust++; }
        kacKapat();
        cizProgram(true);
        dugmeler();
        if (t === 'T') { soyle('İçine blok koy, bitince Tamam’a bas.', 'ipucu'); kacAc(imlec.ust); }
    }
    function tekrarKapat() {
        const i = imlec.ust;
        if (program[i] && program[i].t === 'T' && !program[i].ic.length) program.splice(i, 1); else { imlec.ust = i + 1; kapaAn = performance.now(); }
        imlec.ic = null;
        kacKapat();
        ses('tap');
        cizProgram();
        dugmeler();
    }
    function sil() {
        if (duraklat || !duzenlenir()) return;
        const T = ic();
        if (T && imlec.ic > 0) T.ic.splice(--imlec.ic, 1);
        else if (T) { program.splice(imlec.ust, 1); imlec.ic = null; }
        else if (imlec.ust > 0) {
            const o = program[imlec.ust - 1];
            if (o.t === 'T' && o.ic.length) { imlec = { ust: imlec.ust - 1, ic: o.ic.length }; program[imlec.ust].ic.splice(--imlec.ic, 1); } else program.splice(--imlec.ust, 1);
        } else return;
        isaret = null;
        kacKapat();
        ses('tap');
        cizProgram();
        dugmeler();
    }
    function cikar(yol) {
        if (yol.length === 2) { program[yol[0]].ic.splice(yol[1], 1); imlec = { ust: yol[0], ic: yol[1] }; } else { program.splice(yol[0], 1); imlec = { ust: yol[0], ic: null }; }
        isaret = null;
        ses('tap');
        cizProgram();
        dugmeler();
    }

    function cizProgram(yeni) {
        const T = ic(), par = [];
        const hucre = (b, yol) => {
            const t = b.t, o = BLOK[t], bas = t === 'T', aktifIc = T && yol[0] === imlec.ust;
            const d = h('button', { type: 'button', class: 'vu-blok vu-h ' + o.sinif, 'data-yol': yol.join('.'), 'aria-label': bas ? 'Tekrarla ' + b.n + ' kez' : o.ad + (yol.length > 1 ? ', tekrarın içinde' : '') + ', çıkarmak için dokun' }, resim(id, o.ikon));
            if (bas) { d.append(h('b', { class: 'vu-n', text: '×' + b.n })); if (isaret && isaret.tur && isaret.yol[0] === yol[0]) d.append(h('i', { class: 'vu-tur', text: isaret.tur + '/' + b.n })); if (b.ic.length || aktifIc) d.classList.add('vu-bant', 'vu-bant-bas'); }
            if (yol.length > 1) { d.classList.add('vu-bant'); if (yol[1] === program[yol[0]].ic.length - 1 && !(aktifIc && imlec.ic === program[yol[0]].ic.length)) d.classList.add('vu-bant-son'); }
            if (aktifIc) d.classList.add('vu-acik');
            const burada = yol.length > 1 ? T && yol[0] === imlec.ust && yol[1] === imlec.ic : !T && yol[0] === imlec.ust;
            if (burada) d.classList.add('vu-imlec');
            if (isaret && isaret.yol && isaret.yol.join('.') === yol.join('.')) d.classList.add('vu-hatali');
            return d;
        };
        program.forEach((b, i) => {
            par.push(hucre(b, [i]));
            if (b.t !== 'T') return;
            b.ic.forEach((c, j) => par.push(hucre(c, [i, j])));
            if (T && i === imlec.ust && imlec.ic === b.ic.length && dolu() < is.yuva) par.push(h('span', { class: 'vu-bos vu-bant vu-bant-son vu-acik vu-sirada' }));
        });
        const sonda = !T && imlec.ust === program.length;
        for (let i = par.length; i < is.yuva; i++) par.push(h('span', { class: 'vu-bos' + (sonda && i === program.length + program.reduce((n, b) => n + (b.t === 'T' ? b.ic.length : 0), 0) ? ' vu-sirada' : '') }));
        E.program.style.setProperty('--yuva', is.yuva);
        E.program.style.setProperty('--sutun', Math.max(7, Math.ceil(is.yuva / 2)));
        E.program.replaceChildren(...par);
        if (yeni) { const s = E.program.querySelectorAll('.vu-h'), y = T ? imlec.ust + '.' + (imlec.ic - 1) : String(imlec.ust - 1); const el = [...s].find((q) => q.dataset.yol === y); if (el) el.classList.add('vu-yeni'); }
        const td = E.palet.querySelector('[data-blok="T"]');
        if (td) {
            td.classList.toggle('vu-kapatir', !!T);
            td.querySelector('span').textContent = T ? 'Tamam' : 'Tekrarla';
            td.querySelector('img').src = T ? OyunGorsel.yol('ortak', 'tik') : OyunGorsel.yol(id, 'i_tekrar');
            td.setAttribute('aria-label', T ? 'Tekrarı bitir' : 'Tekrarla');
        }
        E.palet.classList.toggle('vu-icine', !!T);
    }

    function dugmeler() {
        const c = durum === 'calis' || durum === 'gosteri', kapali = durum === 'kutla' || durum === 'gosteri';
        kok.dataset.durum = durum;
        E.oynat.classList.toggle('dur', c);
        E.oynatYazi.textContent = c ? 'Dur' : 'Çalıştır';
        E.oynat.setAttribute('aria-label', c ? 'Dur' : 'Çalıştır');
        E.oynatIkon.src = OyunGorsel.yol(id, c ? 'i_dur' : 'i_oynat');
        E.oynat.disabled = kapali || (!c && !program.length);
        E.adim.disabled = c || kapali || !program.length;
        E.sil.disabled = c || kapali || !program.length;
        // Işık: ilk işte sıradaki blok parlar (okuyamayan çocuk da bitirir), Çalıştır ancak program tamamlanınca. Sonraki işlerde blok gösterilmez.
        const ilk = proje === 1 && no === 1, yol = VincMotor.metin(program), bitik = !ilk || yol === is.cozum || (yol.includes('B') && !is.cozum.startsWith(yol));
        const sirada = ilk && durum === 'kur' && !isaret && is.cozum.startsWith(yol) ? is.cozum[yol.length] : null;
        E.oynat.classList.toggle('cagir', !c && !kapali && program.length > 0 && durum === 'kur' && !isaret && bitik && program.every((b) => b.t !== 'T' || b.ic.length));
        E.palet.classList.toggle('kapali', c || kapali);
        E.palet.querySelectorAll('.vu-p').forEach((q) => q.classList.toggle('cagir', q.dataset.blok === sirada));
    }

    /* ---------- Tekrarla sayısı ---------- */
    function kacAc(i) {
        const T = program[i], el = E.program.querySelector('[data-yol="' + i + '"]');
        if (!T || !el) return;
        E.kac.replaceChildren(...[2, 3, 4, 5].map((n) => h('button', { type: 'button', class: n === T.n ? 'secili' : '', 'aria-label': n + ' kez', text: '×' + n,
            onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); kacSec(i, n); }, onclick: (e) => { if (!e.detail) kacSec(i, n); } })),
        h('button', { type: 'button', class: 'vu-kac-sil', 'aria-label': 'Tekrarla bloğunu çıkar', onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); kacKapat(); cikar([i]); }, onclick: (e) => { if (!e.detail) { kacKapat(); cikar([i]); } } }, resim('ortak', 'carpi')));
        E.kac.prepend(h('span', { text: 'Kaç kez?' }));
        E.kac.dataset.i = i;
        E.kac.hidden = false;
        kok.classList.add('kac-acik');
        const k = kok.getBoundingClientRect(), r = el.getBoundingClientRect(), g = E.kac.offsetWidth, y = E.kac.offsetHeight;
        const x = Math.max(6, Math.min(k.width - g - 6, r.left - k.left + r.width / 2 - g / 2));
        E.kac.style.left = x + 'px';
        E.kac.style.top = Math.max(6, r.top - k.top - y - 10) + 'px';
        E.kac.style.setProperty('--ok', r.left - k.left + r.width / 2 - x + 'px');
    }
    function kacSec(i, n) {
        if (!program[i] || program[i].t !== 'T') return;
        program[i].n = n;
        ses('tap');
        kacKapat();
        cizProgram();
        dugmeler();
        if (!program[i].ic.length) soyle('İçine blok koy: ' + n + ' kez yapılacak. Bitince Tamam’a bas.', 'ipucu');
    }
    const kacKapat = () => { if (E.kac) { E.kac.hidden = true; kok.classList.remove('kac-acik'); } };

    /* ---------- programdaki bloğa dokunma ve sürükleme ---------- */
    function surukleBasla(e) {
        const el = e.target.closest('.vu-h');
        if (!el || e.button || duraklat || durum === 'calis' || durum === 'kutla' || durum === 'gosteri') return;
        e.preventDefault();
        surukleBitir();
        const yol = el.dataset.yol.split('.').map(Number);
        surukle = { el, yol, x: e.clientX, y: e.clientY, no: e.pointerId, golge: null, hedef: null };
        document.addEventListener('pointermove', surukleGit);
        document.addEventListener('pointerup', surukleBirak);
        document.addEventListener('pointercancel', surukleBitir);
    }
    function surukleGit(e) {
        const s = surukle;
        if (!s || e.pointerId !== s.no) return;
        if (!s.golge) {
            if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 10) return;
            kacKapat();
            s.golge = s.el.cloneNode(true);
            s.golge.className = s.el.className.replace(/vu-(bant|imlec|hatali|acik)\S*/g, '') + ' vu-golge';
            const r = s.el.getBoundingClientRect();
            s.golge.style.width = r.width + 'px';
            s.golge.style.height = r.height + 'px';
            kok.append(s.golge);
            s.el.classList.add('vu-kalkti');
        }
        const k = kok.getBoundingClientRect();
        s.golge.style.left = e.clientX - k.left - s.golge.offsetWidth / 2 + 'px';
        s.golge.style.top = e.clientY - k.top - s.golge.offsetHeight / 2 + 'px';
        E.program.querySelectorAll('.vu-yer').forEach((q) => q.classList.remove('vu-yer', 'vu-yer-sag'));
        s.hedef = null;
        let en = 70, sec = null;
        for (const q of E.program.children) {
            const r = q.getBoundingClientRect(), u = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
            if (u < en) { en = u; sec = q; }
        }
        if (!sec) return;
        const r = sec.getBoundingClientRect(), sag = e.clientX > r.left + r.width / 2;
        if (!sec.dataset.yol) { const T = sec.classList.contains('vu-bant') && ic(); s.hedef = T && program[s.yol[0]] !== T ? [imlec.ust, T.ic.length] : [program.length]; } else {
            const y = sec.dataset.yol.split('.').map(Number), Ts = program[s.yol[0]].t === 'T' && s.yol.length === 1;
            if (y.length === 2) s.hedef = Ts ? [y[0] + (sag ? 1 : 0)] : [y[0], y[1] + (sag ? 1 : 0)];
            else if (program[y[0]].t === 'T' && sag && !Ts) s.hedef = [y[0], 0];
            else s.hedef = [y[0] + (sag ? 1 : 0)];
        }
        sec.classList.add('vu-yer');
        sec.classList.toggle('vu-yer-sag', sag && !!sec.dataset.yol);
    }
    function surukleBirak(e) {
        const s = surukle;
        if (!s || e.pointerId !== s.no) return;
        if (s.golge) surukleGit(e);                             // bırakılan nokta esastır, son hareket olayı değil
        const { golge, hedef, yol } = s;
        surukleBitir();
        if (!duzenlenir()) return;
        if (!golge) {                                           // sürüklenmedi: dokunuş
            dokun(yol);
            return;
        }
        if (hedef) tasi(yol, hedef); else cikar(yol);           // şeridin dışına bırakılan blok çıkar
    }
    /** Programdaki bloğa dokunuş: Tekrarla açılır (sayısı seçilir, içine eklenir), öteki bloklar çıkar. */
    function dokun(yol) {
        if (yol.length > 1 || !program[yol[0]] || program[yol[0]].t !== 'T') { kacKapat(); cikar(yol); return; }
        const acikti = !E.kac.hidden && +E.kac.dataset.i === yol[0];
        imlec = { ust: yol[0], ic: program[yol[0]].ic.length };
        isaret = null;
        cizProgram();
        dugmeler();
        if (acikti) kacKapat(); else kacAc(yol[0]);
    }
    function tasi(a, b) {
        const kaynak = a.length === 2 ? program[a[0]].ic : program, blok = kaynak[a[a.length - 1]];
        const hedefT = b.length === 2 ? program[b[0]] : null, dizi = hedefT ? hedefT.ic : program;
        let yer = b[b.length - 1];
        if (blok.t === 'T' && hedefT) return;
        kaynak.splice(a[a.length - 1], 1);
        if (dizi === kaynak && a[a.length - 1] < yer) yer--;
        dizi.splice(yer, 0, blok);
        program = program.filter((q) => q.t !== 'T' || q.ic.length || q === blok);
        imlec = { ust: program.length, ic: null };
        isaret = null;
        ses('pop');
        cizProgram();
        dugmeler();
    }
    function surukleBitir() {
        document.removeEventListener('pointermove', surukleGit);
        document.removeEventListener('pointerup', surukleBirak);
        document.removeEventListener('pointercancel', surukleBitir);
        if (surukle) {
            if (surukle.golge) surukle.golge.remove();
            surukle.el.classList.remove('vu-kalkti');
            if (E.program) E.program.querySelectorAll('.vu-yer').forEach((q) => q.classList.remove('vu-yer', 'vu-yer-sag'));
        }
        surukle = null;
    }

    /* ---------- yürütme ---------- */
    function hazirla() {
        const bosT = program.findIndex((b) => b.t === 'T' && !b.ic.length);
        if (bosT >= 0) { isaret = { yol: [bosT] }; soyle('Tekrarla’nın içi boş. İçine blok koy.', 'hata'); imlec = { ust: bosT, ic: 0 }; cizProgram(); dugmeler(); ses('error'); return false; }
        isaret = null;
        imlec = { ust: program.length, ic: null };
        kacKapat();
        D = VincMotor.basla(is);
        A_ = VincMotor.adimlar(program);
        sira = 0;
        soyle(is.soz);
        cizProgram();
        return A_.length > 0;
    }
    function oynatBas() {
        if (duraklat || E.oynat.disabled) return;
        const an = performance.now();
        if (an - basAn < CIFT) return;                          // çift dokunuş: ne başlayan koşuyu keser ne durdurulanı yeniden başlatır
        basAn = an;                                             // koşu başlamazsa ya da hatayla biterse sıfırlanır: düzeltip hemen basan beklemez
        if (durum === 'calis' || durum === 'gosteri') { durdur(); return; }
        ses('tap');
        if (durum === 'hata') basaDon();
        if (durum === 'adim') { if (sahne.mesgul()) { durum = 'calis'; dugmeler(); return; } durum = 'calis'; dugmeler(); yurut(); return; }
        if (!hazirla()) { basAn = -CIFT; return; }
        durum = 'calis';
        dugmeler();
        bekleSahne(yurut);
    }
    function adimBas() {
        if (duraklat || E.adim.disabled) return;
        if (durum === 'hata') basaDon();
        if (durum === 'kur') { if (!hazirla()) return; durum = 'adim'; dugmeler(); bekleSahne(yurut); return; }
        if (durum === 'adim' && !sahne.mesgul()) { ses('tap'); yurut(); }
    }
    function durdur() {
        temizleVurgu();
        basaDon();
        soyle(is.soz);
    }
    /** Sahne başa dönüyorsa (uçan parçalar) önce o bitsin. */
    function bekleSahne(f) {
        const o = oturum, d = durum;
        if (!sahne.mesgul()) { f(); return; }
        sahne.sonra(60, () => { if (o === oturum && durum === d) bekleSahne(f); });
    }
    const temizleVurgu = () => E.program.querySelectorAll('.vu-simdi').forEach((q) => { q.classList.remove('vu-simdi'); const s = q.querySelector('.vu-tur'); if (s) s.remove(); });
    function vurgula(a) {
        temizleVurgu();
        const el = E.program.querySelector('[data-yol="' + a.yol.join('.') + '"]');
        if (el) el.classList.add('vu-simdi');
        if (a.yol.length === 2) {
            const b = E.program.querySelector('[data-yol="' + a.yol[0] + '"]');
            b.classList.add('vu-simdi');
            b.append(h('i', { class: 'vu-tur', text: a.tur + '/' + program[a.yol[0]].n }));
        }
    }

    function yurut() {
        const o = oturum;
        if (sira >= A_.length) { bitis(); return; }
        const a = A_[sira], s = VincMotor.yap(D, a.t);
        vurgula(a);
        sahne.adim(a.t, s, (hizli || durum === 'gosteri' ? 2 : 1) * (a.tur > 2 ? 1.25 : 1), () => {
            if (o !== oturum || !(durum === 'calis' || durum === 'adim' || durum === 'gosteri')) return;
            if (!s.tamam) { hata(a.yol, s.neden, s, a.tur); return; }
            sira++;
            if (!VincMotor.eksik(D)) { basari(); return; }
            if (durum === 'adim') { if (sira >= A_.length) bitis(); else dugmeler(); return; }
            yurut();
        });
    }
    /** Komutlar bitti, plan dolmadı. */
    function bitis() {
        const e = VincMotor.eksik(D);
        hata(null, D.kanca ? 'havada' : 'eksik', { eksik: e, parca: D.kanca });
    }
    function hata(yol, neden, bilgi, tur) {
        temizleVurgu();
        durum = 'hata';
        basAn = -CIFT;
        isaret = { yol, tur };
        hatalar++;
        soyle(VincIsler.neden(neden, bilgi, tur), 'hata');
        cizProgram();
        if (!yol) { sallat(E.program); geri.onWrong(); }        // vincin takıldığı hatayı sahne, çarptığı anda bildirir (tek ses)
        dugmeler();
        ampulCiz();
        E.gec.hidden = hatalar < GEC_HATA;
        const o = oturum;
        sahne.sonra(1500, () => { if (o === oturum && durum === 'hata') { sahne.geri(); durum = 'kur'; dugmeler(); } });
    }

    function basari() {
        const gosterildi = durum === 'gosteri', blok = VincMotor.say(program), hedef = VincMotor.say(VincMotor.yaz(is.cozum));
        const y = gosterildi ? 0 : VincMotor.yildiz(blok, hedef), o = oturum;
        temizleVurgu();
        durum = 'kutla';
        yildizlar[no - 1] = y;
        yazKayit((k) => { const a = proje + '-' + no; k.is[a] = Math.max(k.is[a] || 0, y); });
        yildizYaz();
        geri.onCorrect();
        const bitti = no === 4, ms = sahne.kutla(bitti);
        E.kutla.replaceChildren(h('b', { text: bitti ? is.ad + ' hazır!' : gosterildi ? 'Böyle yapılır!' : y === 3 ? 'Harika!' : y === 2 ? 'Çok iyi!' : 'Oldu!' }),
            h('span', {}, [1, 2, 3].map((i) => { const r = resim('ortak', 'yildiz', i <= y ? 'dolu' : 'bos'); r.style.setProperty('--n', i); return r; })));
        E.kutla.className = 'vu-kutla goster' + (bitti ? ' proje' : '');
        soyle(gosterildi ? 'Zıp gösterdi. Bunu sonra kendin de dene.' : VincIsler.ovgu(is, blok), 'iyi');
        dugmeler();
        sahne.sonra(ms, () => {
            if (o !== oturum) return;
            if (!bitti) { isAc(no + 1, false); return; }
            const t = yildizlar.reduce((a, b) => a + (b || 0), 0);
            geri.onComplete(Math.max(1, Math.min(3, Math.round(t / 4))));
        });
    }

    /* ---------- ipucu ve gösteri ---------- */
    function ipucuVer() {
        if (duraklat || (durum !== 'kur' && durum !== 'hata')) return;
        ses('tap');
        sahne.dusun();
        ipucuNo = Math.min(ipucuNo + 1, enCokIpucu());
        ampulCiz();
        if (ipucuNo < 3) { soyle(is.ipucu[ipucuNo - 1], 'ipucu'); return; }
        const C = VincMotor.yaz(is.cozum), ayni = (x, y) => !!x && !!y && VincMotor.metin([x]) === VincMotor.metin([y]);
        const ilk = (x, y) => { let i = 0; while (ayni(x[i], y[i])) i++; return i; };               // baştan kaç blok doğru
        const n = ilk(program, C), K = program[n], T = C[n];
        if (n === C.length) { soyle('Programın doğru görünüyor. Çalıştır’a bas!', 'ipucu'); return; }
        let soz = n ? 'Sırada:' : 'Böyle başla:', sonra = C.slice(n, n + (T.t === 'T' ? 1 : 2)), yer = { ust: n, ic: null };
        if (T.t === 'T' && K && K.t === 'T') {                  // Tekrarla konmuş: sıra onun içinde
            const j = ilk(K.ic, T.ic);
            sonra = T.ic.slice(j, j + 2);
            yer = { ust: n, ic: j };
            if (sonra.length) soz = j ? 'Sırada:' : 'İçi böyle başlar:';
            else if (K.ic.length > j) soz = 'Tekrarla’da fazla blok var.';
            else { soz = 'Sayıyı değiştir:'; sonra = [{ t: 'T', n: T.n, ic: [] }]; }
        }
        imlec = yer;                                            // çocuğun sıradaki bloğu gösterilen yere girsin
        cizProgram();
        soyle(soz, 'ipucu');
        const mini = (b) => h('span', { class: 'vu-mini ' + BLOK[b.t].sinif, role: 'img', 'aria-label': BLOK[b.t].ad + (b.t === 'T' ? ' ' + b.n + ' kez' : '') }, resim(id, BLOK[b.t].ikon), b.t === 'T' ? h('b', { text: '×' + b.n }) : null);
        // en çok üç blok, söz tek satır kalsın: önde bir blok varsa Tekrarla'nın içinden yalnız ilki
        sonra.forEach((b, i) => E.soz.append(b.t === 'T' ? h('span', { class: 'vu-mini-grup' }, mini(b), b.ic.slice(0, 2 - i).map(mini), b.ic.length > 2 - i ? h('b', { text: '…' }) : null) : mini(b)));
    }
    /** Ampul basamakları: 1 yön, 2 yaklaştırma, 3 (üç hatadan sonra) ilk bloklar. Üstündeki sayı kaç ipucu kaldığını gösterir. */
    const enCokIpucu = () => (hatalar >= IPUCU_HATA ? 3 : 2);
    function ampulCiz() {
        const kalan = enCokIpucu() - ipucuNo;
        E.ampul.classList.toggle('parlak', hatalar >= IPUCU_HATA && kalan > 0);
        E.kalan.textContent = kalan;
        E.kalan.hidden = !kalan;
        E.ampul.setAttribute('aria-label', kalan ? 'İpucu, ' + kalan + ' tane var' : 'Son ipucunu yeniden göster');
    }
    /** Altı denemeden sonra: Zıp doğru programı kendisi yürütür (yıldız vermez), çocuk izler, sıradaki işe geçilir. */
    function gosteriBasla() {
        if (duraklat || (durum !== 'kur' && durum !== 'hata')) return;
        if (durum === 'hata') basaDon();
        program = VincMotor.yaz(is.cozum);
        if (!hazirla()) return;
        E.gec.hidden = true;
        durum = 'gosteri';
        soyle('İyi izle: Zıp komutları sırayla yapıyor.', 'ipucu');
        dugmeler();
        bekleSahne(yurut);
    }

    function hizBas() {
        if (duraklat) return;
        hizli = !hizli;
        E.hizYazi.textContent = hizli ? '×2' : '×1';
        E.hiz.classList.toggle('acik', hizli);
        E.hiz.setAttribute('aria-label', 'Hız ' + (hizli ? 'iki kat' : 'normal'));
        ses('tap');
    }
    function duraklatBas() {
        if (!E.menu.hidden || !sahne) return;
        duraklat = !duraklat;
        E.perde.hidden = !duraklat;
        sahne.dur(duraklat);
        if (duraklat) kacKapat();
    }
    function sallat(el) { el.classList.remove('salla'); void el.offsetWidth; el.classList.add('salla'); }

    /* ---------- klavye ---------- */
    function dugmeyeBasildi(e) { fareDugme = e.target.closest ? e.target.closest('button') : null; }
    function tus(e) {
        if (e.key === 'Tab') fareDugme = null;
        if (!kok || !kok.isConnected || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
        const k = e.key, ust = document.activeElement && document.activeElement.closest('button'), ustte = ust && !kok.contains(ust);      // ustte: üst çubuktaki Ana sayfa ya da Tam ekran odakta
        if (!E.menu.hidden) {
            if (k === 'Enter' && !e.repeat && !(ustte && ust !== fareDugme) && !(document.activeElement && E.menu.contains(document.activeElement))) { e.preventDefault(); E.menu.querySelector('.vu-ana').click(); }
            return;
        }
        if (k === 'p' || k === 'P') { e.preventDefault(); duraklatBas(); return; }
        if (duraklat) return;
        const odakta = ustte ? ust !== fareDugme : document.activeElement && document.activeElement.matches('button, a, input') && kok.contains(document.activeElement);
        if ((k === 'Enter' || k === ' ') && odakta) return;     // Sekme tuşuyla seçilen düğme kendi işini yapsın
        const t = { ArrowLeft: 'L', ArrowRight: 'R', a: 'A', A: 'A', b: 'B', B: 'B', t: 'T', T: 'T' }[k];
        if (ustte && (t || (k >= '2' && k <= '5'))) ust.blur();  // blok dizmeye dönen çocuğun Enter'ı yine Çalıştır'dır
        if (t) { e.preventDefault(); if (!e.repeat) blokEkle(t); return; }
        if (k >= '2' && k <= '5') {                             // en yakın Tekrarla'nın sayısı
            const i = ic() ? imlec.ust : program[imlec.ust - 1] && program[imlec.ust - 1].t === 'T' ? imlec.ust - 1 : -1;
            if (i >= 0 && duzenlenir()) { e.preventDefault(); kacSec(i, +k); }
            return;
        }
        if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); sil(); return; }
        if (k === 'Enter') { e.preventDefault(); if (!e.repeat) oynatBas(); return; }
        if (k === ' ') { e.preventDefault(); if (!e.repeat) adimBas(); }
    }

    /* ---------- Kasabam ---------- */
    function menuAc() {
        if (!E.menu.hidden || durum === 'kutla' || durum === 'gosteri') return;
        if (duraklat) duraklatBas();
        if (durum === 'calis') durdur();
        kacKapat();
        sahne.dur(true);
        const k = oku(), son = (k.son || '1-1').split('-').map(Number), tum = bitenler().length === 6;
        const dp = proje !== 1 || no !== 1 ? proje : son[0] || 1;
        const hedefP = kok.dataset.acildi ? proje : tum ? 1 : [1, 2, 3, 4, 5, 6].find((p) => !projeBitti(k, p)) || dp;
        const tuval = h('canvas', { class: 'vu-tablo', role: 'img', 'aria-label': 'Kasabam: ' + (bitenler().map((p) => VincIsler.PROJELER[p - 1].ad).join(', ') || 'henüz boş') });
        const ana = h('button', { type: 'button', class: 'vu-ana', onclick: () => sec(hedefP) }, resim(id, 'i_oynat'), h('span', { text: (tum && !kok.dataset.acildi ? 'Yeniden kur: ' : 'Devam et: ') + hedefP + '. ' + VincIsler.PROJELER[hedefP - 1].ad }));
        const kart = VincIsler.PROJELER.map((P, i) => {
            const p = i + 1, a = acik(k, p), y = [1, 2, 3, 4].reduce((t, n) => t + (k.is[p + '-' + n] || 0), 0);
            return h('button', { type: 'button', class: 'vu-kart' + (projeBitti(k, p) ? ' bitti' : ''), disabled: !a, 'aria-label': p + '. ' + P.ad + (a ? ', ' + y + ' / 12 yıldız' : ', kilitli'), onclick: () => sec(p) },
                h('b', { text: p + '. ' + P.ad }), a ? h('span', {}, resim('ortak', 'yildiz'), y + '/12') : h('span', {}, resim('ortak', 'kilit'), 'Kilitli'));
        });
        E.menu.replaceChildren(h('div', { class: 'vu-menu-ic' }, h('h2', { text: 'Kasabam' }), tuval, ana, h('div', { class: 'vu-kartlar' }, kart)));
        E.menu.hidden = false;
        tablo = VincSahne.kasaba(tuval, bitenler());
    }
    function menuKapat() {
        E.menu.hidden = true;
        E.menu.replaceChildren();
        if (tablo) { tablo.kapat(); tablo = null; }
        kok.dataset.acildi = '1';
        sahne.dur(false);
    }
    function sec(p) {
        ses('tap');
        const ayni = p === proje && kok.dataset.acildi;
        menuKapat();
        if (ayni && durum !== 'hata') return;                   // oyunun ortasından açıldıysa kaldığı yerden
        const k = oku();
        geri.onLevelPick(p);
        projeAc(p, ilkEksik(k, p));
    }

    return { id, levels, init, destroy, durum: () => ({ proje, no, durum, program: VincMotor.metin(program), imlec: { ...imlec }, hatalar, isaret, sahne, is, duraklat, sira }) };
})();
