/* ============================================
   OYUN: Satranç — Satranç Odası (tek kişilik)
   --------------------------------------------
   Üç ekran: menü · ders (Baykuş'un Taş Okulu: 24 taş + 6 mat bulmacası) · maç (altı huyda rakip, çocuk hep beyaz).
   Kural, huylar, yıldız, kayıt: satranc-kural.js · tahta, dokunma, kayma: satranc-tahta.js · Stockfish: satranc-engine.js
   Kayıt: satranc_ilerleme = { v:1, rakip:{ panda:3 }, okul:{ 'kale-1':3 }, yarim:{ kedi:{ h:'e2e4 e7e5', y:2 } }, son:'kedi' }
   Hub seviyesi: 1-6 rakipler, 7 Taş Okulu. Yıldız kazanıldığı ANDA yazılır (onLevelPick + onLevelRepeat: pencere açılmaz).
   Süre ve sayaç yok; bu yüzden mola da yok. Klavye: oklar, Enter/Boşluk, Geri tuşu (geri al), I (ipucu).
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.SatrancKural || !window.OyunGorsel) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'satranc');
        location.replace(location.pathname + '?oyun=satranc');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global SatrancKural, SatrancTahta, ChessEngine, OyunGorsel */

const Satranc = (() => {
    const id = 'satranc', KAYIT = 'satranc_ilerleme', OKUL_SEVIYE = 7;
    const levels = Array.from({ length: 7 }, () => ({}));
    const K = SatrancKural;
    const BEN_MS = 180, RAKIP_MS = 320, EN_AZ = 700, EN_COK = 1500;     // ms: kayma süreleri, rakibin en az / en çok düşünmesi

    let kap = null, cb = null, el = {}, T = null, gozcu = null, kayit = null;
    let tasIndi = false, giris = 'parmak', ekran = 'yok', oturum = 0, zamanlar = new Set(), islendi = false;
    let oyun = null, R = null, liste = [], yardim = 0, sira = 'yok', sonIpucu = -1, isikSoylendi = false, secimKapat = null, emin = false;    // maç
    let B = null, D = null, yanlis = 0, ipucu = 0;                                                      // ders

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
        e.addEventListener('pointerdown', (o) => { if (o.button || e.disabled) return; o.preventDefault(); islendi = true; f(o); });
        e.addEventListener('click', (o) => { if (!o.detail || !islendi) f(o); });
    }
    const yol = (ad) => OyunGorsel.yol('satranc', ad);
    const bozuk = new Set();            // inmeyen resimler: ikinci kez istenmez
    /** Simge inmezse kırık resim kutusu durmaz: yıldız çizgi resmine döner, ötekinin yerine `yedek` yazılır ya da kalkar (yazısı zaten yanında). */
    function ikon(ad, sinif, yedek) {
        const e = h('img', { alt: '', class: 'st-ikon st-i-' + ad + ' ' + (sinif || ''), draggable: 'false' });
        const olmadi = () => { e.onerror = null; if (ad === 'yildiz') e.src = SatrancTahta.YILDIZ; else e.replaceWith(yedek || ''); };
        if (bozuk.has(ad)) { if (ad !== 'yildiz') return yedek || ''; olmadi(); return e; }
        e.onerror = () => { bozuk.add(ad); olmadi(); };
        e.src = OyunGorsel.yol('ortak', ad);
        return e;
    }
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok: oyun sürer */ } };
    /** Ekran değişince kendiliğinden iptal olan zamanlayıcı. */
    function sonra(f, ms) { const o = oturum, z = setTimeout(() => { zamanlar.delete(z); if (o === oturum) f(); }, ms); zamanlar.add(z); return z; }
    const bekle = (ms) => new Promise((r) => sonra(r, Math.max(0, ms)));
    const gorunur = () => new Promise((r) => {
        if (!document.hidden) return r();
        const f = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', f); r(); };
        document.addEventListener('visibilitychange', f);
    });
    const yildizlar = (n, sinif) => h('span', { class: 'st-yildizlar ' + (sinif || ''), role: 'img', 'aria-label': '3 üzerinden ' + n + ' yıldız' }, [0, 1, 2].map((i) => ikon('yildiz', i < n ? 'dolu' : 'bos')));
    const rakipNo = (r) => K.RAKIPLER.indexOf(r) + 1;

    function kaydet() { try { localStorage.setItem(KAYIT, JSON.stringify(kayit)); } catch (e) { /* depolama kapalı */ } }
    function hubYildizi(seviye, y) { cb.onLevelPick(seviye); if (y > 0) cb.onLevelRepeat(y); }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, seviye, geriler) {
        destroy();
        kap = alan; cb = geriler;
        GameEngine.setTotal(1);
        let metin = null;
        try { metin = localStorage.getItem(KAYIT); } catch (e) { /* depolama kapalı */ }
        kayit = K.kayitOku(metin, Progress.getLevelStars(id, 1));
        document.addEventListener('keydown', tusla);
        gozcu = window.ResizeObserver ? new ResizeObserver(yerlesim) : null;
        window.addEventListener('resize', yerlesim);
        menu();
        // Yavaş ağda önce taşlar insin (maç boş tahtayla açılmasın), oda resmi ondan sonra; o ana dek düz krem zemin durur
        const o = kap, hazir = () => { if (kap === o) { tasIndi = true; yerlesim(); } };
        Promise.all([...'prnbqkPRNBQK'].map((t) => new Promise((r) => { const g = ChessEngine.tasOgesi(t); if (g.complete) r(); else { g.addEventListener('load', r); g.addEventListener('error', r); } }))).then(hazir);
    }
    function destroy() {
        temizle();
        document.removeEventListener('keydown', tusla);
        window.removeEventListener('resize', yerlesim);
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        ChessEngine.destroyStockfish();
        if (kap) kap.replaceChildren();
        kap = null; ekran = 'yok';
    }
    /** Ekran değişimi: süren bütün işler (düşünme, kayma, bekleme) geçersizleşir. */
    function temizle() {
        oturum++;
        zamanlar.forEach(clearTimeout); zamanlar.clear();
        secimKapat = null; sira = 'yok'; emin = false;
        if (T) { T.kapat(); T = null; }
        el = {};
    }
    /** Odak çerçevesi yalnız klavyeyle oynarken görünür: dokunan çocuğun tahtasında fazladan mavi kare durmasın. */
    function girisi(g) { giris = g; if (el.kok) el.kok.dataset.giris = g; }
    function sahne(ad, ...cocuk) {
        ekran = ad;
        el.kok = h('div', { class: 'st-kap st-' + ad }, h('div', { class: 'st-oda', 'aria-hidden': 'true' }), cocuk);
        el.kok.dataset.giris = giris;
        el.kok.addEventListener('contextmenu', (o) => o.preventDefault());
        el.kok.addEventListener('pointerdown', () => girisi('parmak'), true);
        kap.replaceChildren(el.kok);
        if (gozcu) { gozcu.disconnect(); gozcu.observe(el.kok); }
        yerlesim();
    }
    function yerlesim() {
        if (!el.kok) return;
        const k = el.kok, y = k.clientHeight, cs = getComputedStyle(k);
        const w = k.clientWidth - (parseFloat(cs.scrollPaddingLeft) || 0) - (parseFloat(cs.scrollPaddingRight) || 0);      // çentik payı çıkar
        if (!w || !y) return;
        // Paneller tahtanın yanında mı, altında ve üstünde mi: tahtayı büyük yapan düzen seçilir (kareye yakın pencerede dik olan)
        const kucuk = w < 350 || y < 620, basik = y < 460;
        const dikAlan = Math.min(w - 8, y - (kucuk ? 196 : 230), 1160);
        const yatayAlan = Math.min(y - (basik ? 8 : 16), w - Math.max(300, Math.min(w < 1200 ? 500 : 460, w * 0.46)), 1160);
        const dik = dikAlan > yatayAlan, alan = dik ? dikAlan : yatayAlan;
        k.dataset.duzen = dik ? 'dik' : 'yatay';
        k.classList.toggle('basik', !dik && basik);
        k.classList.toggle('ince', !dik && (w - alan) / 2 < 245);       // yan paneller dar: düğmede simge üstte, yazılar küçük
        k.classList.toggle('dar', dik && kucuk);
        if (tasIndi) SatrancTahta.resim(yol(dik ? 'oda_dik' : 'oda_yatay'), (u) => { if ((k.dataset.duzen === 'dik') === dik) k.querySelector('.st-oda').style.backgroundImage = u; });
        let cer = 20, kare = Math.floor((alan - 40) / 8);
        if (kare < 60) { cer = 4; kare = Math.floor((alan - 8) / 8); }
        k.style.setProperty('--kare', kare + 'px');
        k.style.setProperty('--cer', cer + 'px');
        k.classList.toggle('harfli', cer === 20);
        k.style.setProperty('--boy', y + 'px');
    }
    /** Resim inmezse kırık simge görünmez; yalnız bir duruş inmediyse rakip bekleme duruşunda kalır. */
    function rakipResmi(rid, durus, sinif) {
        const r = h('img', { class: sinif || '', alt: '', draggable: 'false', fetchpriority: 'low' });
        const koy = (ad) => { r.dataset.resim = ad; if (bozuk.has(ad)) r.style.visibility = 'hidden'; else r.src = yol(ad); };
        r.onerror = () => { bozuk.add(r.dataset.resim); koy(rid + '_bekle'); };
        koy(rid + '_' + durus);
        return r;
    }

    // ---------------------------------------------------------------- menü
    function menu() {
        temizle();
        const S = K.siradaki(kayit), okulda = S.tur === 'okul', yeni = !Object.keys(kayit.okul).length && !Object.keys(kayit.rakip).length && !Object.keys(kayit.yarim).length;
        const alt = okulda ? 'Taş Okulu: ' + K.OKUL.find((g) => g.id === K.bulmaca(S.id).grup).ad : kayit.yarim[S.id] ? K.rakip(S.id).ad + ' ile yarım maç' : 'Sıradaki rakip: ' + K.rakip(S.id).ad;
        el.basla = h('button', { type: 'button', class: 'st-basla', bas: () => { ses('tap'); git(S); } }, ikon('oynat'), h('span', {}, h('b', { text: yeni ? 'Başla' : 'Devam et' }), h('small', { text: alt })));
        const okul = h('section', { class: 'st-okul st-kart' + (okulda ? ' siradaki' : ''), 'aria-label': 'Taş Okulu' },
            h('div', { class: 'st-okul-bas' }, rakipResmi('baykus', 'bekle', 'st-okul-resim'), h('div', {}, h('h2', { text: 'Taş Okulu' }), h('p', { text: 'Baykuş taşları öğretiyor.' }))),
            h('div', { class: 'st-gruplar' }, K.OKUL.map((g) => {
                const n = g.dizi.filter((b) => kayit.okul[b.id]).length, ilk = g.dizi.find((b) => !kayit.okul[b.id]) || g.dizi[0];
                const r = ChessEngine.tasOgesi(g.tas, 'st-grup-tas');
                return h('button', { type: 'button', class: 'st-grup' + (n === g.dizi.length ? ' tamam' : '') + (okulda && K.bulmaca(S.id).grup === g.id ? ' siradaki' : ''), 'data-grup': g.id, 'aria-label': `${g.ad}: ${g.dizi.length} bulmacadan ${n} tanesi bitti`, bas: () => { ses('tap'); ders(ilk.id); } },
                    r, h('span', { class: 'st-grup-ad', text: g.ad }), h('span', { class: 'st-grup-sayi' }, n === g.dizi.length ? ikon('tik', '', n + '/' + n) : n + '/' + g.dizi.length));
            })));
        const rakipler = h('section', { class: 'st-rakipler', 'aria-label': 'Rakipler' }, K.RAKIPLER.map((r) => {
            const yarim = !!kayit.yarim[r.id];
            return h('button', { type: 'button', class: 'chess-diff-card st-rakip-kart st-kart' + (S.tur !== 'okul' && S.id === r.id ? ' siradaki' : ''), 'data-rakip': r.id, bas: () => { ses('tap'); mac(r.id, yarim); } },
                h('span', { class: 'st-rakip-cerceve' }, rakipResmi(r.id, 'bekle')),
                h('span', { class: 'st-rakip-yazi' }, h('b', { text: r.ad }), h('span', { class: 'st-huy', text: yarim ? 'Yarım maç: devam et' : r.huy }), h('span', { class: 'st-huy-kisa', text: yarim ? 'Yarım maç' : r.kisa }), yildizlar(kayit.rakip[r.id] || 0)));
        }));
        sahne('menu', h('div', { class: 'st-menu-ic' }, okul, rakipler, el.basla));
        el.basla.focus({ preventScroll: true });
    }
    function git(S) {
        if (S.tur === 'okul') ders(S.id); else mac(S.id, true);
    }

    // ---------------------------------------------------------------- ders ve maç ekranının ortak iskeleti
    function dugme(ad, ik, f, sinif) {
        return h('button', { type: 'button', class: 'st-dugme ' + (sinif || ''), bas: f }, ikon(ik, sinif === 'geri' ? 'ters' : ''), h('span', { text: ad }));
    }
    function oyunSahnesi(rid, ustYazi, K_) {
        el.rakip = rakipResmi(rid, 'bekle', 'st-rakip');
        el.balon = h('p', { class: 'st-balon', role: 'status', 'aria-live': 'polite' });
        el.tepsiO = h('div', { class: 'st-tepsi', role: 'img' });
        el.tepsiB = h('div', { class: 'st-tepsi', role: 'img' });
        el.sira = h('p', { class: 'st-sira-yazi', 'aria-live': 'polite' });
        el.ek = h('div', { class: 'st-ek' });
        el.dugmeler = h('div', { class: 'st-dugmeler' });
        el.orta = h('section', { class: 'st-orta' });
        el.karsi = h('section', { class: 'st-karsi' }, h('div', { class: 'st-rakip-yer' }, el.rakip), h('div', { class: 'st-karsi-yazi' }, h('b', { class: 'st-rakip-ad', text: ustYazi }), el.balon, el.tepsiO));
        el.ben = h('section', { class: 'st-ben' }, h('div', { class: 'st-ben-ust st-kart' }, el.sira, el.ek, el.tepsiB), el.dugmeler);
        T = SatrancTahta.kur(el.orta, K_);
        sahne('oyun', el.karsi, el.orta, el.ben);
        ['dusun', 'mutlu'].map((d) => rid + '_' + d).filter((a) => !bozuk.has(a)).forEach((a) => { const r = new Image(); r.onerror = () => bozuk.add(a); r.src = yol(a); });       // duruşlar ilk hamleden önce insin
        el.rid = rid;
    }
    function durus(d) {
        const ad = el.rid + '_' + d;
        if (el.rakip.dataset.resim !== ad && !bozuk.has(ad)) { el.rakip.dataset.resim = ad; el.rakip.style.visibility = ''; el.rakip.src = yol(ad); }
        el.karsi.dataset.durus = d;
    }
    function soyle(m) { if (el.balon.textContent !== m) { el.balon.textContent = m; el.balon.classList.remove('yeni'); void el.balon.offsetWidth; el.balon.classList.add('yeni'); } }
    function dugmeler(L) { el.dugmeler.replaceChildren(...L.filter(Boolean)); el.dugmeler.dataset.sayi = el.dugmeler.childElementCount; }
    const kilitle = (e, k) => { if (e) e.disabled = !!k; };

    /** Piyon son karede: dört taştan biri seçilir. Dışına dokunmak vazgeçirir. sonuc(null) = vazgeçti. */
    function tasSec(kare, sonuc) {
        const bitir = (t) => { if (!secimKapat) return; secimKapat = null; perde.remove(); sonuc(t); };
        const D_ = [['q', 'Vezir'], ['r', 'Kale'], ['b', 'Fil'], ['n', 'At']].map(([t, ad]) => h('button', { type: 'button', 'data-tas': t, bas: (o) => { if (o.stopPropagation) o.stopPropagation(); ses('star'); bitir(t); } }, ChessEngine.tasOgesi(t.toUpperCase(), 'st-secim-tas'), h('span', { text: ad })));
        const kutu = h('div', { class: 'st-secim', role: 'group', 'aria-label': 'Yeni taşını seç' }, h('p', { text: 'Piyonun ne olsun?' }), h('div', {}, D_));
        const perde = h('div', { class: 'st-secim-perde' }, kutu);
        perde.addEventListener('pointerdown', (o) => { if (!kutu.contains(o.target)) { o.preventDefault(); bitir(null); } });
        secimKapat = () => bitir(null);
        el.orta.append(perde);
        kutu.style.setProperty('--sutun', (kare.charCodeAt(0) - 97));
        D_[0].focus({ preventScroll: true });
    }

    // ================================================================ MAÇ
    const dizilim = (g) => { const o = {}; SatrancTahta.kareler.forEach((k) => { const t = g.get(k); if (t) o[k] = t.color === 'w' ? t.type.toUpperCase() : t.type; }); return o; };
    const uci = (m) => m.from + m.to + (m.promotion || '');
    const coz = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
    const sahKaresi = (g, renk) => SatrancTahta.kareler.find((k) => { const t = g.get(k); return t && t.type === 'k' && t.color === renk; });
    const karelerim = (g, renk) => SatrancTahta.kareler.filter((k) => { const t = g.get(k); return t && t.color === renk; });

    /** devam: bu rakiple yarım maç varsa oradan sürer. */
    function mac(rid, devam) {
        temizle();
        R = K.rakip(rid); B = null; D = null;
        const y = devam ? kayit.yarim[rid] : null;
        liste = []; yardim = y ? y.y : 0; sonIpucu = -1; isikSoylendi = false;
        oyun = ChessEngine.createGame();
        if (y) for (const u of y.h.split(' ')) { if (!oyun.move(coz(u))) break; liste.push(u); }
        if (oyun.game_over()) { oyun = ChessEngine.createGame(); liste = []; yardim = 0; }
        cb.onLevelPick(rakipNo(R));
        if (R.sf) ChessEngine.initStockfish();
        oyunSahnesi(rid, R.ad, { benim: macBenim, hedefler: macHedefler, oyna: macOyna, yasak: macYasak, secti: macSecti });
        el.ipucuD = dugme('İpucu', 'ampul', ipucuVer);
        el.geriD = dugme('Geri al', 'tekrar', geriAl, 'geri');
        el.bastanD = dugme('Baştan başla', 'bayrak', bastan);
        dugmeler([el.ipucuD, el.geriD, el.bastanD, dugme('Menü', 'ev', () => { ses('tap'); menu(); })]);
        T.diz(dizilim(oyun), 0);
        const s = liste.length ? coz(liste[liste.length - 1]) : null;
        T.isaret({ son: s ? [s.from, s.to] : [] });
        T.odakla('e2');
        tepsiler();
        if (oyun.turn() === 'w') { benimSira(liste.length ? 'Kaldığımız yerden devam!' : R.selam); T.tahta.dataset.son = 'rakip'; } else rakipOyna();
    }
    function macKaydet() { K.yarimYaz(kayit, R.id, liste.join(' '), yardim); kaydet(); }

    /** İki tepsi: kim neyi aldı. Sayılar tahtadan değil hamle geçmişinden çıkar (piyon dönüşümü şaşırtmaz). */
    function tepsiler() {
        const B_ = [], O = [];
        oyun.history({ verbose: true }).forEach((m) => { if (m.captured) (m.color === 'w' ? B_ : O).push(m.captured); });
        const koy = (e, L, buyuk, ad) => {
            L.sort((a, b) => K.DEGER[b] - K.DEGER[a]);
            e.replaceChildren(...L.map((t) => h('span', { class: 'st-al' }, ChessEngine.tasOgesi(buyuk ? t.toUpperCase() : t, 'chess-captured-piece'))));
            e.setAttribute('aria-label', L.length ? ad + ': ' + L.map((t) => K.AD[t]).join(', ') : ad + ': henüz yok');
        };
        koy(el.tepsiO, O, true, R.ad + ' aldı');
        koy(el.tepsiB, B_, false, 'Aldığın taşlar');
    }
    function yildizOnu() {      // o anki yardım sayısıyla kazanınca alınacak yıldız
        el.ek.replaceChildren(yildizlar(K.macYildizi(yardim)), h('span', { class: 'st-yildiz-not', text: yardim ? 'Yardım: ' + yardim : 'Kazanırsan' }));
    }

    function benimSira(soz, yardimSozu) {
        sira = 'ben';
        durus('bekle');
        el.kok.dataset.sira = 'ben';
        const sah = oyun.in_check();
        el.sira.textContent = sah ? 'Şah! Şahını koru.' : 'Senin sıran';
        el.sira.classList.toggle('uyari', sah);
        soyle(soz || 'Senin sıran.');
        T.ekle({ sah: sah ? sahKaresi(oyun, 'w') : null, parla: rakipNo(R) <= 2 && !liste.length ? karelerim(oyun, 'w').filter((k) => oyun.moves({ square: k }).length) : [] });
        if (rakipNo(R) <= 2) {          // ilk iki rakipte tehlike ışığı: alınabilecek taşın altı kızarır
            const L = K.acikta(oyun.board());
            T.ekle({ acikta: L });
            if (L.length && !sah && !isikSoylendi && !yardimSozu) { isikSoylendi = true; soyle('Dikkat! Kızaran taşın tehlikede.'); }
        }
        kilitle(el.ipucuD, false); kilitle(el.geriD, !liste.length); kilitle(el.bastanD, !liste.length);
        yildizOnu();
    }
    const dusunuyor = () => el.sira.replaceChildren(h('span', { class: 'st-kim', text: R.ad + ' ' }), h('span', { text: 'düşünüyor' }));
    const macBenim = (k) => { const t = sira === 'ben' && oyun.get(k); return !!t && t.color === 'w'; };
    const macHedefler = (k) => [...new Set(oyun.moves({ square: k, verbose: true }).map((m) => m.to))];
    const kurtaran = () => [...new Set(oyun.moves({ verbose: true }).map((m) => m.from))];
    function macSecti(k) {
        ses('tap');
        T.ekle({ parla: [] });
        if (!macHedefler(k).length) { if (oyun.in_check()) { soyle('Bu taş şahını koruyamaz.'); T.ekle({ parla: kurtaran() }); } T.salla(k); }
    }
    /** Gidilemeyen kareye basıldı: nedeni söylenir, taş sallanır ve seçili kalır (bırakmak için taşa bir daha basılır). */
    function macYasak(a, b) {
        if (sira !== 'ben') return false;
        const sah = oyun.in_check(), acikta = oyun.moves({ square: a, verbose: true, legal: false }).some((m) => m.to === b);      // oraya normalde gidebilirdi ama şah açıkta kalıyor
        soyle(!acikta ? K.yasakSozu(oyun, a, b) : sah ? 'Bu hamle şahını korumuyor.' : 'O taş oynarsa şahın açıkta kalır.');
        ses('error');
        T.salla(a);
        if (sah) T.ekle({ parla: kurtaran() });
        return true;
    }

    function macOyna(a, b, S) {
        const m = oyun.moves({ square: a, verbose: true }).filter((x) => x.to === b);
        if (!m.length) return;
        if (!m[0].promotion) { hamleYap({ from: a, to: b }, S); return; }
        sira = 'secim';
        const o = oturum;
        T.kay(a, b, BEN_MS, { yer: S.yer });
        tasSec(b, (t) => {
            if (o !== oturum) return;
            if (!t) { sira = 'ben'; T.diz(dizilim(oyun), 160); T.odakla(a); return; }
            hamleYap({ from: a, to: b, promotion: t }, { hazir: true });
        });
    }

    /** Kurallı bir hamleyi oyuna ve tahtaya işler (çocuk ve rakip ortak). */
    function isle(m, ms, S) {
        const r = oyun.move(m);
        if (!r) return null;
        liste.push(uci(r));
        const bitti = oyun.game_over();
        if (!bitti) macKaydet();
        const tepsi = r.color === 'w' ? el.tepsiB : el.tepsiO, al = r.flags.includes('e') ? r.to[0] + r.from[1] : null;
        const yeni = r.promotion ? (r.color === 'w' ? r.promotion.toUpperCase() : r.promotion) : null;
        let soz;
        if (S && S.hazir) soz = T.diz(dizilim(oyun), 0);          // piyon zaten son karede duruyor
        else soz = T.kay(r.from, r.to, ms, { al, tepsi, yeni, yer: S && S.yer });
        if (/[kq]/.test(r.flags)) { const s = r.from[1], k = r.flags.includes('k'); T.kay((k ? 'h' : 'a') + s, (k ? 'f' : 'd') + s, ms); }
        T.tahta.dataset.son = r.color === 'w' ? 'ben' : 'rakip';
        T.isaret({ son: [r.from, r.to] });
        ses(r.captured ? 'pop' : 'flip');
        return { r, soz, bitti };
    }

    async function hamleYap(m, S) {
        const o = oturum;
        T.okSil();
        const i = isle(m, BEN_MS, S);
        if (!i) return;
        sira = 'kayma';
        el.kok.dataset.sira = 'rakip';
        [el.ipucuD, el.geriD, el.bastanD].forEach((e) => kilitle(e, true));
        el.sira.classList.remove('uyari');
        if (i.bitti) macBitti();                       // yıldız kazanıldığı anda yazılır, kutlamada çıkılsa da durur
        else dusunuyor();
        await i.soz;
        if (o !== oturum) return;
        tepsiler();
        if (!i.bitti) rakipOyna();
    }

    async function rakipOyna() {
        const o = oturum, t0 = performance.now(), gecen = () => performance.now() - t0;
        sira = 'rakip';
        el.kok.dataset.sira = 'rakip';
        [el.ipucuD, el.geriD, el.bastanD].forEach((e) => kilitle(e, true));
        dusunuyor();
        durus('dusun');
        let m = null;
        const dalgin = R.sf && Math.random() < R.dalgin;
        try { m = R.sf && !dalgin ? await motorHamlesi(R.sf, EN_COK, gecen) : null; } catch (e) { m = null; }
        if (o !== oturum) return;
        if (!m) m = await kendiHamlesi(dalgin ? K.DALGIN : R.h || K.YEDEK, Math.max(300, EN_COK - gecen()));
        if (o !== oturum) return;
        await bekle(EN_AZ - gecen());
        await gorunur();                               // sekme gizliyken oynamaz: çocuk hamleyi görsün
        if (o !== oturum) return;
        const i = isle(m, RAKIP_MS) || isle(oyun.moves({ verbose: true })[0], RAKIP_MS);
        T.ok(i.r.from, i.r.to, 'rakip', 1500);
        if (i.bitti) macBitti();
        await i.soz;
        if (o !== oturum) return;
        tepsiler();
        if (!i.bitti) benimSira(K.hamleSozu(i.r));
    }
    /** Stockfish'in hamlesi; açılmadıysa, geciktiyse ya da kural dışıysa null (yedek oynar). */
    async function motorHamlesi(ayar, enCok, gecen) {
        const fen = oyun.fen();
        if (!ChessEngine.isStockfishReady()) await Promise.race([ChessEngine.initStockfish(), bekle(enCok - 500 - gecen())]);
        if (!ChessEngine.isStockfishReady()) return null;
        const u = await Promise.race([ChessEngine.getStockfishMove(fen, ayar.beceri, ayar.derinlik, ayar.ms), bekle(enCok - gecen()).then(() => null)]);
        const m = u && ChessEngine.sfMoveToChessMove(u);
        return m && ChessEngine.createGame(fen).move(m) ? m : null;
    }
    /** Kendi motorumuz: 12 ms'de bir nefes alır, süre dolarsa o ana kadarki en iyiyi oynar. */
    async function kendiHamlesi(huy, enCok) {
        const u = K.dusun(ChessEngine.createGame(oyun.fen()), Object.assign({ no: liste.length }, huy)), t0 = performance.now();
        let s = u.next(), an = t0;
        while (!s.done) {
            const n = performance.now();
            if (n - an > 12) { await new Promise((r) => setTimeout(r, 0)); an = performance.now(); }
            s = u.next(n - t0 > enCok);
        }
        return s.value;
    }

    function geriAl() {
        if (secimKapat) { secimKapat(); return; }
        if (!liste.length || (sira !== 'ben' && sira !== 'bitti')) return;
        ses('tap');
        do liste.pop(); while (liste.length % 2);          // çocuğun sırası gelene kadar (beyaz: çift sayıda yarım hamle)
        yardim++; sonIpucu = -1;
        oyun = ChessEngine.createGame();                   // FEN'den değil hamlelerden kurulur: üç tekrar sayacı bozulmaz
        liste.forEach((u) => oyun.move(coz(u)));
        macKaydet();
        T.okSil();
        T.diz(dizilim(oyun), 220);
        const s = liste.length ? coz(liste[liste.length - 1]) : null;
        T.tahta.dataset.son = 'rakip';
        T.isaret({ son: s ? [s.from, s.to] : [] });
        tepsiler();
        if (sira === 'bitti') { el.kok.classList.remove('bitti'); dugmeler([el.ipucuD, el.geriD, el.bastanD, dugme('Menü', 'ev', () => { ses('tap'); menu(); })]); }
        benimSira('Tamam, geri aldık.');
    }
    /** Yanlışlıkla basınca maç gitmesin: ilk basış sorar, ikincisi başlatır. */
    function bastan() {
        if (sira !== 'ben' || !liste.length) return;
        const yazi = el.bastanD.querySelector('span');
        if (liste.length > 2 && !emin) {
            emin = true; yazi.textContent = 'Emin misin?'; el.bastanD.classList.add('emin');
            sonra(() => { emin = false; if (el.bastanD) { yazi.textContent = 'Baştan başla'; el.bastanD.classList.remove('emin'); } }, 3000);
            return;
        }
        K.yarimYaz(kayit, R.id, ''); kaydet();
        mac(R.id, false);
    }

    async function ipucuVer() {
        if (ekran !== 'oyun') return;
        if (B) { dersIpucu(); return; }
        if (sira !== 'ben') return;
        const o = oturum, t0 = performance.now(), bedava = karelerim(oyun, 'b').length === 1;      // yalnız şahı kaldıysa: matı bitirme yardımı
        sira = 'ipucu';
        T.birak();
        ses('tap');
        kilitle(el.ipucuD, true);
        el.sira.textContent = 'Düşünelim...';
        let m = null;
        try { m = await motorHamlesi({ beceri: 20, derinlik: 14, ms: 500 }, 1500, () => performance.now() - t0); } catch (e) { m = null; }
        if (o !== oturum) return;
        if (!m) m = await kendiHamlesi(K.YEDEK, 900);
        if (o !== oturum) return;
        if (sonIpucu !== liste.length && !bedava) { yardim++; macKaydet(); }      // aynı durumda ikinci kez sormak yeni yardım sayılmaz
        sonIpucu = liste.length;
        benimSira(K.TASINI[oyun.get(m.from).type] + ' buraya oynamayı dene.', true);
        T.okSil();
        T.ok(m.from, m.to, 'ipucu', 4000);
        T.ekle({ parla: [m.from] });
        T.zipla(m.from, 3);
    }

    function macBitti() {
        sira = 'bitti';
        K.yarimYaz(kayit, R.id, '');
        el.kok.classList.add('bitti');
        el.kok.dataset.sira = 'yok';
        el.sira.textContent = oyun.in_checkmate() ? 'Şah mat!' : 'Berabere';
        el.sira.classList.remove('uyari');
        const mat = oyun.in_checkmate(), kazandi = mat && oyun.turn() === 'b', no = rakipNo(R), o = oturum;
        const y = kazandi ? K.macYildizi(yardim) : mat ? 0 : K.berabereYildizi(oyun.board());
        if (y > (kayit.rakip[R.id] || 0)) kayit.rakip[R.id] = y;
        kaydet();
        if (y) hubYildizi(no, y);
        const son = () => { if (o === oturum && sira === 'bitti') macSonu(mat, kazandi, y); };      // hemen geri alındıysa maç sürüyor
        sonra(son, RAKIP_MS + 60);
    }
    /** Yenilen rakipten sonrası: atlanmış kolay rakibe geri dönülmez, bir üsttekine çıkılır. */
    function sonrakiMac() {
        const S = K.siradaki(kayit), ust = K.RAKIPLER.slice(rakipNo(R)).find((r) => !kayit.rakip[r.id]);
        return S.tur === 'rakip' && ust && K.RAKIPLER.indexOf(K.rakip(S.id)) < rakipNo(R) ? { tur: 'rakip', id: ust.id } : S;
    }
    function macSonu(mat, kazandi, y) {
        const kaybeden = oyun.turn(), ks = sahKaresi(oyun, kaybeden);
        if (mat) {
            T.ekle({ sah: ks });
            K.saldiranlar(oyun.board(), ks, kaybeden === 'w' ? 'b' : 'w').forEach((k) => T.cizgi(k, ks));
        }
        durus(kazandi || mat ? 'mutlu' : 'bekle');
        if (kazandi) {
            ses('complete');
            const usta = R.id === 'baykus';
            soyle('Şah mat! ' + (usta ? R.yendin : 'Çok güzel oynadın!'));
            el.ek.replaceChildren(yildizlar(y, 'kutla'));
            const S = sonrakiMac(), bitti = usta || S.id === R.id, gec = () => { if (bitti) menu(); else git(S); };
            const devam = dugme('Devam', 'oynat', () => { ses('tap'); gec(); }, 'ana');
            dugmeler([devam, dugme('Menü', 'ev', () => { ses('tap'); menu(); })]);
            devam.focus({ preventScroll: true });
            if (usta) try { Particles.celebrate(); } catch (e) { /* süs */ }
            // Bildirim telefonda düğmeleri örter: söz balonda söylenir. Geri tuşuyla maça dönen çocuk (sıra 'ben') burada bırakılır.
            const hala = (f) => () => { if (sira === 'bitti') f(); };
            sonra(hala(() => { soyle(usta ? 'Satranç Odası\'nın ustası sensin!' : R.yendin); karelerim(oyun, 'w').forEach((k, i) => sonra(() => T.zipla(k), i * 90)); }), 1600);
            sonra(hala(gec), 5200);
            return;
        }
        soyle(mat ? R.kazandi : K.berabere(oyun) + (K.tasFarki(oyun.board()) < 0 ? ' Taşım daha çoktu.' : ''));
        el.ek.replaceChildren(y ? yildizlar(y, 'kutla') : h('span', { class: 'st-yildiz-not', text: 'Bir daha dene!' }));
        ses(y ? 'success' : 'whoosh');
        el.geriD.disabled = false;
        el.geriD.querySelector('span').textContent = 'Geri al';
        dugmeler([dugme('Bir daha dene', 'tekrar', () => { ses('tap'); mac(R.id, false); }, 'ana'), el.geriD, dugme('Menü', 'ev', () => { ses('tap'); menu(); })]);
    }

    // ================================================================ TAŞ OKULU
    const grubu = (b) => K.OKUL.find((g) => g.id === b.grup);
    function ders(bid) {
        temizle();
        B = K.bulmaca(bid); R = null; D = null; oyun = null; yanlis = 0; ipucu = 0;
        const g = grubu(B);
        cb.onLevelPick(OKUL_SEVIYE);
        oyunSahnesi('baykus', 'Baykuş', B.fen
            ? { benim: matBenim, hedefler: macHedefler, oyna: matOyna, yasak: () => { T.salla(T.secili()); return true; }, secti: () => ses('tap') }
            : { benim: (k) => sira === 'ben' && k === D.k, hedefler: (k) => (k === D.k ? K.dersHamleler(D).hedef : []), oyna: dersOyna, yasak: dersYasak, bos: () => { if (sira === 'ben') T.sec(D.k); } });
        el.kok.classList.add('derste');
        el.sira.textContent = g.ad + ' · ' + (B.no + 1) + '/' + g.dizi.length;
        el.ek.replaceChildren(...[yildizlar(3), klasik(g)].filter(Boolean));
        el.ipucuD = dugme('İpucu', 'ampul', ipucuVer);
        el.gecD = dugme('Sonraki', 'oynat', () => { ses('tap'); dersSonra(); });
        el.bastanD = dugme('Baştan başla', 'tekrar', () => { if (sira === 'ben') { ses('tap'); dersYenile(); } });
        dugmeler([el.ipucuD, el.bastanD, dugme('Menü', 'ev', () => { ses('tap'); menu(); })]);
        T.tahta.dataset.son = 'ben';
        dersDiz(0);
        soyle(B.soz);
        T.odakla(B.fen ? (karelerim(oyun, 'w').find((k) => oyun.get(k).type !== 'k')) : D.k);
    }
    /** Çocuk okuldaki tahta takımı da tanısın: aynı taşın bildik çizimi. Şahta yok: o çizimin tepesinde haç var. */
    function klasik(g) {
        if (g.tas.toUpperCase() === 'K') return null;
        return h('figure', { class: 'st-klasik' }, h('img', { src: ChessEngine.PIECE_SVGS[g.tas], alt: '', draggable: 'false' }), h('figcaption', { text: 'Tahta takımda' }));
    }
    function dersDiz(ms) {
        sira = 'ben';
        T.okSil();
        if (B.fen) {
            oyun = ChessEngine.createGame(B.fen);
            T.diz(dizilim(oyun), ms);
            const cozum = oyun.moves({ verbose: true }).find((m) => /#/.test(m.san));
            T.isaret({ parla: yanlis >= 3 ? [cozum.from, cozum.to] : yanlis >= 2 ? [cozum.from] : [] });
            return;
        }
        D = K.dersKur(B);
        T.diz(D.T, ms);
        dersIsaret();
        T.sec(D.k);                          // gidebileceği kareler hep açık: ilk bakışta ne yapılacağı belli
    }
    function dersIsaret() {
        const vuran = B.tas === 'K' ? K.dersHamleler(D).kirmizi : [];
        T.isaret({ yildiz: D.y, parla: D.a, tehlike: vuran, sah: B.kac && K.dersVurur(D.T, D.k) ? D.k : null });
    }
    function dersYenile() { if (B.fen || D.n) { yanlis++; dersYildizla(); } dersDiz(240); soyle(B.soz); }
    const dersYildizi = () => K.dersYildiz(D && !B.fen ? Math.max(0, D.n - B.en) : 0, yanlis, ipucu);
    function dersYildizla() { const e = el.ek.querySelector('.st-yildizlar'); if (e) e.replaceWith(yildizlar(dersYildizi())); if (yanlis >= 2 && !el.gecD.isConnected) dugmeler([el.ipucuD, el.bastanD, el.gecD, el.dugmeler.lastElementChild]); }

    async function dersOyna(a, b, S) {
        const o = oturum, Y = K.dersOyna(D, b);
        if (!Y) return;
        const yildiz = D.y.includes(b);
        D = Y; sira = 'kayma';
        T.okSil();
        const soz = T.kay(a, b, BEN_MS + 40, { yer: S.yer });
        ses(Y.aldi ? 'pop' : 'flip');
        const bitti = K.dersBitti(D) && !B.son;
        if (bitti) dersKazan();
        await soz;
        if (o !== oturum) return;
        if (yildiz) ses('star');
        dersIsaret();
        if (bitti) return;
        if (K.dersBitti(D)) {                // son kareye varan piyon: önce taş seçilir
            sira = 'secim';
            tasSec(b, (t) => {
                if (o !== oturum) return;
                if (!t) t = 'q';
                T.diz({ [b]: t.toUpperCase() }, 0);
                dersKazan(); dersKutla('Piyonun ' + K.AD[t] + ' oldu!');
            });
            return;
        }
        if (K.dersBittiHak(D)) {
            soyle('Olmadı. Bir daha!');
            T.salla(D.k);
            await bekle(700);
            yanlis++; dersYildizla();
            dersDiz(300);
            sonra(() => soyle(B.soz), 900);
            return;
        }
        sira = 'ben';
        dersYildizla();
        T.sec(D.k);
    }
    function dersYasak(a, b) {
        if (sira !== 'ben') return true;
        T.salla(a);
        if (K.dersHamleler(D).kirmizi.includes(b)) {
            const Y = { ...D.T }; delete Y[D.k]; Y[b] = B.tas;
            const v = K.dersVurur(Y, b);
            soyle('Orası tehlikeli. ' + { n: 'At', r: 'Kale', p: 'Piyon' }[D.T[v]] + ' orayı vuruyor.');
            T.okSil(); T.ok(v, b, 'tehlike', 1600);
        } else soyle(B.soz);
        ses('error');
        return true;
    }
    /** Yıldız çözüldüğü anda bir kez yazılır; kutlama ayrıdır. */
    function dersKazan() {
        const y = dersYildizi();
        sira = 'bitti';
        if (y > (kayit.okul[B.id] || 0)) kayit.okul[B.id] = y;
        kaydet();
        hubYildizi(OKUL_SEVIYE, K.okulYildizi(kayit));
        if (!B.son) { const o = oturum; sonra(() => { if (o === oturum) dersKutla(); }, BEN_MS + 60); }
    }
    function dersKutla(soz) {
        const y = dersYildizi();
        durus('mutlu');
        soyle(soz || (y === 3 ? 'Harika!' : y === 2 ? 'Çok güzel!' : 'Başardın!'));
        el.ek.querySelector('.st-yildizlar')?.replaceWith(yildizlar(y, 'kutla'));
        ses('success');
        if (B.fen) karelerim(oyun, 'w').forEach((k) => T.zipla(k)); else T.zipla(D.k, 2);
        const g = grubu(B), sonGrup = B.no === g.dizi.length - 1;
        if (sonGrup) sonra(() => soyle(g.bitti + ' ' + siradaSozu(g)), 800);         // bildirimle değil balonda (telefonda düğmeleri örterdi); okunacak kadar durur
        sonra(dersSonra, sonGrup ? 3000 : B.fen ? 2000 : 1300);
    }
    function siradaSozu(g) {
        const s = dersSiradaki(), d = s && s.ders && grubu(K.bulmaca(s.ders));
        if (d) return d === g ? 'Atladığın derse dönelim.' : d.id === 'mat' ? 'Şimdi mat etmeyi öğren!' : 'Sırada ' + d.ad + ' var.';
        return s ? 'Şimdi ' + K.rakip(s.rakip).ad + ' ile oyna!' : 'Bütün dersler bitti!';
    }
    function dersSiradaki() {
        const g = grubu(B), n = K.OKUL.indexOf(g);
        if (B.no < g.dizi.length - 1) return { ders: g.dizi[B.no + 1].id };
        const S = K.siradaki(Object.assign({}, kayit, { son: null }));
        const sonraki = K.OKUL[n + 1];
        if (sonraki && sonraki.id !== 'mat') return { ders: (sonraki.dizi.find((b) => !kayit.okul[b.id]) || sonraki.dizi[0]).id };
        if (S.tur === 'okul') return S.id === B.id ? null : { ders: S.id };
        return K.RAKIPLER.every((r) => kayit.rakip[r.id]) ? null : { rakip: S.id };
    }
    function dersSonra() {
        const s = dersSiradaki();
        if (s && s.ders) ders(s.ders); else if (s && s.rakip) mac(s.rakip, true); else menu();
    }

    // mat bulmacası: gerçek kurallar (chess.js), tek hamle
    const matBenim = (k) => { const t = sira === 'ben' && oyun.get(k); return !!t && t.color === 'w'; };
    function matOyna(a, b, S) {
        const m = oyun.moves({ square: a, verbose: true }).filter((x) => x.to === b), o = oturum;
        if (!m.length) return;
        if (!m[0].promotion) { matHamle({ from: a, to: b }, S); return; }
        sira = 'secim';
        T.kay(a, b, BEN_MS, { yer: S.yer });
        tasSec(b, (t) => {
            if (o !== oturum) return;
            if (!t) { sira = 'ben'; T.diz(dizilim(oyun), 160); return; }
            matHamle({ from: a, to: b, promotion: t }, { hazir: true });
        });
    }
    async function matHamle(m, S) {
        const o = oturum, r = oyun.move(m);
        if (!r) return;
        sira = 'kayma';
        T.okSil();
        const soz = S.hazir ? T.diz(dizilim(oyun), 0) : T.kay(r.from, r.to, BEN_MS + 40, { yer: S.yer });
        T.isaret({ son: [r.from, r.to] });
        ses(r.captured ? 'pop' : 'flip');
        const mat = oyun.in_checkmate(), ks = sahKaresi(oyun, 'b');
        if (mat) dersKazan();
        await soz;
        if (o !== oturum) return;
        if (mat) { T.ekle({ sah: ks }); K.saldiranlar(oyun.board(), ks, 'w').forEach((k) => T.cizgi(k, ks)); return; }
        // Neden mat olmadığını göster: şahın kaçtığı kare ya da engel olan taş
        yanlis++; dersYildizla();
        const L = oyun.moves({ verbose: true }), kacis = L.find((x) => x.piece === 'k');
        ses('error');
        if (kacis) { soyle('Mat değil: şah şuraya kaçar.'); T.ok(kacis.from, kacis.to, 'tehlike', 1700); } else if (L.length) { soyle('Mat değil: bu taş engel olur.'); T.ok(L[0].from, L[0].to, 'tehlike', 1700); } else soyle('Pat oldu. Şahı vurmadan bitirdin.');
        await bekle(1900);
        if (o !== oturum) return;
        dersDiz(300);
        soyle(yanlis >= 3 ? 'Parlayan taşı parlayan kareye oyna.' : yanlis >= 2 ? 'Parlayan taşla dene.' : B.soz);
    }

    function dersIpucu() {
        if (sira !== 'ben') return;
        ses('tap');
        ipucu++; dersYildizla();
        let a, b;
        if (B.fen) { const m = oyun.moves({ verbose: true }).find((x) => /#/.test(x.san)); a = m.from; b = m.to; } else { a = D.k; b = K.dersCoz(D, 9)[0]; }
        T.okSil();
        T.ok(a, b, 'ipucu', 3500);
        T.zipla(a, 3);
    }

    // ---------------------------------------------------------------- klavye
    function tusla(o) {
        if (!el.kok || o.ctrlKey || o.altKey || o.metaKey || document.querySelector('dialog[open]')) return;
        girisi('tus');
        const odak = document.activeElement, dista = !odak || odak === document.body || !el.kok.contains(odak);
        if (dista && odak && odak !== document.body && odak.closest && odak.closest('button, a, input, select, textarea')) return;      // üst çubuktaki düğme kendi işini yapsın
        if (ekran === 'menu') {
            if (o.key === 'Enter' && dista) { o.preventDefault(); if (!o.repeat) git(K.siradaki(kayit)); return; }
            const L = [...el.kok.querySelectorAll('button')], yon = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[o.key];
            if (yon) { o.preventDefault(); L[(L.indexOf(odak) + yon + L.length) % L.length].focus(); }
            return;
        }
        if (o.key === 'Backspace') { o.preventDefault(); if (!o.repeat) { if (secimKapat) secimKapat(); else if (!B) geriAl(); else if (sira === 'ben') dersYenile(); } return; }
        if ((o.key === 'i' || o.key === 'I' || o.key === 'İ' || o.key === 'ı') && !o.repeat) { o.preventDefault(); ipucuVer(); return; }
        if (secimKapat) {
            const L = [...el.orta.querySelectorAll('.st-secim button')], yon = { ArrowRight: 1, ArrowLeft: -1 }[o.key];
            if (yon) { o.preventDefault(); L[(L.indexOf(odak) + yon + 4) % 4].focus(); }
            return;
        }
        T.tus(o);
    }

    return { id, levels, init, destroy, bak: () => ({ ekran, sira, liste: liste.slice(), yardim, rakip: R && R.id, bulmaca: B && B.id, yanlis, fen: oyun && oyun.fen(), kayit: kayit && JSON.parse(JSON.stringify(kayit)), dizilim: T && T.dizilim() }) };
})();
