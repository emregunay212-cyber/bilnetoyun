/* ============================================
   OYUN: Space Waves — "Işık Rotası": Astronot Zıp roketiyle dalga çizerek Ay'dan Plüton'a uçar
   --------------------------------------------
   Dokununca roket yön değiştirir; yoldaki beş ışık kapısında birer bilişim sorusu sorulur (süre yok), en az 4 yakıtla durağa inilir.
   10 rota (hub'ın 10 seviyesi) + Sonsuz Uçuş (skor ve isim listesi; doğru yanıt kalkanı doldurur, kaçırılan soru iki kapı sonra yine gelir). Kurallar: space-waves-motor.js, sorular: -questions.js, sahne: -cizim.js.
   Bu dosyada akış, arayüz ve kayıt vardır. Kayıt: spacewaves_ilerleme =
     { v: 1, y: { '1': 3 } yıldızlar, son: 4, ac: 1 baştan açık rota, eniyi: 412, gor: [] sorulan, yan: [] kaçırılan, kol: { '2': 1 } gizli kolaylık }
   Veritabanına (leaderboards/space-waves) yalnız Sonsuz Uçuş'un sonunda, çocuk "Kaydet"e basınca bağlanılır.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı tek başına isterse öteki dosyalar listesinde yoktur: sayfa bir kez yenilenir.
try {
    if (!window.SwSahne && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'space-waves');
        location.replace(location.pathname + '?oyun=space-waves');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global SwSorular, SwSahne, OyunGorsel */

const SpaceWaves = (() => {
    const id = 'space-waves', ANAHTAR = 'spacewaves_ilerleme', M = window.SwMotor;
    const levels = Array.from({ length: 10 }, () => ({}));
    const BILGI = { ay: 'Ay, Dünya’nın tek doğal uydusudur.', venus: 'Venüs en sıcak gezegendir.', merkur: 'Merkür, Güneş’e en yakın gezegendir.', mars: 'Mars’ın kızıl rengi paslı topraktan gelir.',
        ceres: 'Ceres, asteroit kuşağının en büyük cismidir.', jupiter: 'Jüpiter en büyük gezegendir.', saturn: 'Satürn’ün halkaları buz ve kayadan oluşur.', uranus: 'Uranüs yan yatmış döner.', neptun: 'Neptün, Güneş’e en uzak gezegendir.', pluton: 'Plüton bir cüce gezegendir.' };
    const INDI = { ay: 'Ay’a', venus: 'Venüs’e', merkur: 'Merkür’e', mars: 'Mars’a', ceres: 'Ceres’e', jupiter: 'Jüpiter’e', saturn: 'Satürn’e', uranus: 'Uranüs’e', neptun: 'Neptün’e', pluton: 'Plüton’a' };
    const GIRIS_BEKLE = 0.3, KUTLA = 3.2, AZALT = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

    let kok = null, geri = null, sahne = null, E = {}, oturum = 0, kare = 0, gozcu = null, dinle = [];
    let ekran = 'menu', mola = '', sayim = 0, dikey = false;     // ekran: menu | ucus | soru | kutla | sonuc ;  mola: '' | kart | say
    let u = null, rota = 1, sorular = [], q = null, gecmis = [], sorulan = [], kacan = [], ogren = [], isler = [], kutlaT = 0, hedefRota = 1;
    let kareOrt = 17, yavas = 0, son = 0, birik = 0, saat = 0, soruAn = 0, X0 = 0, y0 = 210, sesAn = {}, kaydedildi = false, gosterge = '', yolYuzde = -1, basili = new Map();

    /* ---------- küçük araçlar ---------- */
    /** İçini değiştirir; boş (null) çocuklar atlanır. */
    const koy = (kap, ...cocuk) => kap.replaceChildren(...cocuk.flat().filter(Boolean));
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
    /** Resim. Kabında .bekler varsa resim inene kadar, .resimsiz ise hiç inmeyince CSS'teki düz şekil görünür. */
    const resim = (oyun, ad, sinif) => h('img', { src: OyunGorsel.yol(oyun, ad), alt: '', draggable: 'false', class: sinif || null,
        onload: (e) => { if (e.target.parentElement) e.target.parentElement.classList.remove('bekler'); },
        onerror: (e) => { e.target.classList.add('yok'); if (e.target.parentElement) e.target.parentElement.classList.add('resimsiz'); } });
    const parca = (ad, boy, sinif) => sahne.G.oge(ad, boy, sinif);
    /** Küçük gezegen (menü, yol çizgisi): resmi inene kadar kendi renginde bir yuvarlak. */
    function gezegen(g, boy) {
        const ad = 'm_' + g, sayfa = window.OYUN_GORSEL[id].kare[ad][0];
        let t = null;
        sahne.G.yukle(sayfa).then(() => { if (t) t.getContext('2d').clearRect(0, 0, t.width, t.height); }, () => {});   // önce silinir, sonra oge() çizer
        t = parca(ad, boy);
        if (!sahne.G.resim(sayfa)) { const c = t.getContext('2d'); c.fillStyle = SwSahne.RENK[g]; c.beginPath(); c.arc(t.width / 2, t.height / 2, Math.min(t.width, t.height) * 0.47, 0, 7); c.fill(); }
        return t;
    }
    const TUR = { k: ['uw-ik uw-k', 'i_kalkan'], y: ['uw-ik', 'yakit'] };
    /** Göstergedeki bir simge: hal 1 dolu, 0 boş, 0.5 yarım (yalnız kalkan). Hal değişmediyse dokunulmaz. */
    function ikon(e, tur, hal) {
        if (e.dataset.d === String(hal)) return e;
        e.dataset.d = String(hal);
        const [sinif, ad] = TUR[tur], dolu = tur === 'k' ? ad : ad + '_dolu';
        e.className = sinif + ' bekler' + (hal === 1 ? '' : hal ? ' yarim' : ' bos');
        koy(e, resim(id, hal === 1 ? dolu : ad + '_bos'), hal === 0.5 ? resim(id, dolu, 'uw-yarisi') : null);
        return e;
    }
    const simge = (tur, hal) => ikon(h('span'), tur, hal);
    /** i. kalkanın hali: dolu, dolmakta olan yarım ya da boş. */
    const kalkanHali = (i) => (i < u.kalkan ? 1 : i === u.kalkan && u.dolum ? 0.5 : 0);
    const kalkanSozu = () => Math.max(0, u.kalkan) + (u.dolum ? ' buçuk' : '') + ' kalkan';
    /** Sesler hub'ın AudioManager'ından çıkar; sık çalanlar seyreltilir. */
    function ses(ad, ara) {
        if (ara && saat - (sesAn[ad] === undefined ? -9 : sesAn[ad]) < ara) return;
        sesAn[ad] = saat;
        try { AudioManager.play(ad); } catch (e) { /* ses kapalı */ }
    }
    /** Oyun saatiyle gecikmeli iş: molada ve gizli sekmede bekler, ekran değişince düşer. */
    const sonra = (sn, f) => isler.push({ t: saat + sn, f, o: oturum });
    const dinleyici = (hedef, tur, f, sec) => { hedef.addEventListener(tur, f, sec); dinle.push(() => hedef.removeEventListener(tur, f, sec)); };

    /** Düğme: her parmak kendi numarasıyla izlenir, duran parmak varken de basılır. Klavye tıklaması (detail 0) da çalışır. */
    function dugme(sinif, f, ...ic) {
        const b = h('button', { type: 'button', class: sinif }, ic);
        b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button) return; basili.set(e.pointerId, b); });
        b.addEventListener('pointerup', (e) => {
            const o = basili.get(e.pointerId); basili.delete(e.pointerId);
            if (o !== b || b.disabled) return;
            const r = b.getBoundingClientRect();
            if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) return;
            f();
        });
        b.addEventListener('pointercancel', (e) => basili.delete(e.pointerId));
        b.addEventListener('click', (e) => { if (!e.detail && !b.disabled) f(); });
        return b;
    }

    /* ---------- kayıt ---------- */
    const ilerleme = (r) => { try { return Progress.getLevelStars(id, r) || 0; } catch (e) { return 0; } };
    function oku() {
        let k = null;
        try { k = JSON.parse(localStorage.getItem(ANAHTAR) || 'null'); } catch (e) { /* bozuk kayıt: baştan */ }
        if (!k || k.v !== 1 || !k.y || typeof k.y !== 'object') {
            k = { v: 1, y: {} };
            for (let r = 1; r <= 10; r++) if (ilerleme(r)) k.y[r] = ilerleme(r);
            if (k.y[1]) k.ac = 3;                                // eski oyunu oynamış çocuk: yıldızı Ay'da durur, ilk üç rota açık gelir
        }
        const dizi = (d) => (Array.isArray(d) ? d.filter((x) => typeof x === 'string') : []);
        return { v: 1, y: k.y, son: M.kis(Math.floor(+k.son) || 1, 1, 10), ac: M.kis(Math.floor(+k.ac) || 1, 1, 10), eniyi: Math.max(0, Math.floor(+k.eniyi) || 0), gor: dizi(k.gor), yan: dizi(k.yan), kol: k.kol && typeof k.kol === 'object' ? k.kol : {} };
    }
    function yaz(f) {
        const k = oku();
        f(k);
        try { localStorage.setItem(ANAHTAR, JSON.stringify(k)); } catch (e) { /* depolama kapalı */ }
        return k;
    }
    const yildizi = (k, r) => Math.max(+k.y[r] || 0, ilerleme(r));
    const acik = (k, r) => r <= k.ac || yildizi(k, r) > 0 || (r > 1 && yildizi(k, r - 1) > 0);
    const siradaki = (k) => { for (let r = 1; r <= 10; r++) if (acik(k, r) && !yildizi(k, r)) return r; return 0; };

    /* ---------- kuruluş ---------- */
    function init(alan, seviye, cb) {
        destroy();
        oturum++;
        geri = cb || {};
        kur(alan);
        sahne = SwSahne.kur(E.tuval, { azalt: AZALT.matches });
        const benim = oturum;
        sahne.G.hazir.then(() => {}, () => {}).then(() => { if (benim !== oturum) return; kok.classList.add('hazir'); E.isikKap.firstChild.append(parca('isik', 32)); });
        yerles();
        gozcu = new ResizeObserver(() => { if (benim === oturum) yerles(); });
        gozcu.observe(kok);
        rota = M.kis(Math.floor(seviye) || 1, 1, 10);
        if (geri.otomatik) rotaAc(rota); else menuAc();
        son = performance.now();
        kare = requestAnimationFrame(dongu);
        try { sessionStorage.removeItem('bo_eski_sekme'); } catch (e) { /* yok */ }
    }
    function destroy() {
        oturum++;
        cancelAnimationFrame(kare);
        dinle.forEach((f) => f());
        dinle = []; isler = []; basili = new Map();
        if (gozcu) gozcu.disconnect();
        if (kok) kok.remove();
        kok = gozcu = sahne = u = q = null;
        E = {}; mola = ''; ekran = 'menu'; sesAn = {}; gosterge = ''; yolYuzde = -1;
    }

    function kur(alan) {
        E.tuval = h('canvas', { class: 'uw-tuval', 'aria-hidden': 'true' });
        E.sahne = h('div', { class: 'uw-sahne' }, E.tuval);
        E.kalkan = h('span', { class: 'uw-sira', role: 'img' }, [0, 1, 2].map(() => h('span')));
        E.yakit = h('span', { class: 'uw-sira', role: 'img' }, [0, 1, 2, 3, 4].map(() => h('span')));
        E.skor = h('b', { class: 'uw-skor' });
        E.skorKap = h('span', { class: 'uw-skorkap' }, resim('ortak', 'kupa'), E.skor);
        E.isik = h('b');
        E.isikKap = h('span', { class: 'uw-isikkap', role: 'img' }, h('i', { class: 'uw-isiktop' }), E.isik);
        E.gosterge = h('div', { class: 'uw-gosterge' }, E.kalkan, h('i', { class: 'uw-ayrac' }), E.yakit, E.isikKap, E.skorKap);
        E.yolRoket = h('i', { class: 'uw-yolroket' });
        E.yolKapi = [1, 2, 3, 4, 5].map(() => h('i', { class: 'uw-yolkapi' }));
        E.yolSon = h('span', { class: 'uw-yolson' });
        E.yolDolu = h('i', { class: 'uw-yoldolu' });
        E.yol = h('div', { class: 'uw-yol', 'aria-hidden': 'true' }, h('i', { class: 'uw-yolcizgi' }), E.yolDolu, E.yolKapi, E.yolRoket, E.yolSon);
        E.ad = h('div', { class: 'uw-ad' });
        E.pad = h('div', { class: 'uw-pad', 'aria-hidden': 'true' }, resim(id, 'i_el'), h('span', { text: 'DOKUN' }));
        E.panel = h('div', { class: 'uw-panel' }, E.ad, E.gosterge, E.yol, E.pad);
        E.dokun = h('div', { class: 'uw-dokun', hidden: true }, resim(id, 'i_el'), h('b', { text: 'DOKUN' }), h('small', { text: 'ya da Boşluk tuşuna bas' }));
        E.soz = h('p', { class: 'uw-soz', role: 'status', 'aria-live': 'polite', hidden: true });
        E.dur = dugme('uw-dur bekler', () => molaAc(), resim('ortak', 'duraklat'));
        E.dur.setAttribute('aria-label', 'Duraklat');
        E.kart = h('div', { class: 'uw-kart', hidden: true });
        E.kutla = h('div', { class: 'uw-kutla', hidden: true, role: 'status' });
        E.menu = h('div', { class: 'uw-menu', hidden: true });
        E.perde = h('div', { class: 'uw-perde', hidden: true });
        E.sayi = h('div', { class: 'uw-sayi', hidden: true, 'aria-live': 'assertive' });
        kok = h('div', { class: 'uw-kok', tabindex: '-1', role: 'application', 'aria-label': 'SpaceWaves' }, E.sahne, E.panel, E.dokun, E.soz, E.kutla, E.kart, E.dur, E.menu, E.sayi, E.perde);
        alan.append(kok);

        // Uçuş dokunuşu: düğme dışında her yer, basınca anında. Her parmak ayrı bir dokunuştur; parmağın kalkması bir şey yapmaz.
        dinleyici(kok, 'pointerdown', (e) => {
            if (e.pointerType === 'mouse' && e.button) return;
            if (e.target.closest('button, input, .uw-kaydir')) return;
            e.preventDefault();
            if (document.activeElement && document.activeElement !== kok && document.activeElement.blur && kok.contains(document.activeElement)) document.activeElement.blur();
            dokunus();
        });
        // Uçuş sonu kartı: dokunuşun ardından gelen mousedown odağı ad kutusundan almasın (Enter yeni uçuş başlatıyordu)
        dinleyici(E.kart, 'mousedown', (e) => { if (E.kart.classList.contains('uw-sonuc') && !e.target.closest('input')) e.preventDefault(); });
        dinleyici(kok, 'contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
        dinleyici(document, 'keydown', tus);
        dinleyici(document, 'visibilitychange', () => { if (document.hidden) kendiMola(); });
        dinleyici(window, 'blur', kendiMola);
    }

    /** Sahne ve panel ölçüleri. Dik ekranda sahne üstte, panel altta; yatayda sahne bütün alan. */
    function yerles() {
        const W = kok.clientWidth, H = kok.clientHeight;
        if (!W || !H) return;
        const eskiDikey = dikey, ilk = !kok.dataset.olcu;
        dikey = W / H < 1.15;
        const boy = dikey ? Math.min(Math.round(H * (H < 540 ? 0.56 : 0.62)), Math.round(W * 0.875)) : H;
        kok.classList.toggle('dikey', dikey);
        kok.classList.toggle('basik', !dikey && H < 420);
        kok.classList.toggle('dar', dikey && H < 640);
        kok.classList.toggle('alcak', H < (dikey ? 450 : 330));     // tarayıcı çubukları açıkken kalan küçücük alan
        kok.dataset.olcu = W + 'x' + H;
        const k = boy / 420, o = dikey ? M.kis(Math.min(W / 390, H / 700), 0.86, 1.7) : M.kis(H / 640, 0.86, 1.75), soruBoy = H < 450 ? 56 : Math.round(M.kis(H * 0.205, 112, 260));
        kok.style.setProperty('--o', o.toFixed(3));
        kok.style.setProperty('--sahne', boy + 'px');
        kok.style.setProperty('--soru', soruBoy + 'px');
        kok.style.setProperty('--kay', Math.round(soruBoy / 2 - 210 * k) + 'px');
        sahne.boyut(W, menuMu() ? H : boy, dikey);
        const s = sahne.olcek();
        E.dokun.style.left = (s.rx * s.k) + 'px';
        E.dokun.style.top = (210 * s.k) + 'px';
        if (ekran === 'menu') haritaCiz();
        if (!ilk && eskiDikey !== dikey) kendiMola();            // ekran döndü: çocuk telefonu yeniden kavrasın
        cizKare(1);
    }
    const menuMu = () => ekran === 'menu';

    function ekranAc(ad) {
        ekran = ad;
        kok.dataset.ekran = ad;
        isler = [];
        E.menu.hidden = ad !== 'menu';
        E.kart.hidden = !(ad === 'soru' || ad === 'sonuc');
        E.kutla.hidden = ad !== 'kutla';
        E.dur.hidden = !(ad === 'ucus' || ad === 'soru');
        E.perde.hidden = E.sayi.hidden = true;
        mola = '';
        if (ad !== 'ucus') { E.dokun.hidden = true; E.soz.hidden = true; }
    }
    const odak = () => { try { kok.focus({ preventScroll: true }); } catch (e) { /* yok */ } };

    /* ---------- menü: on duraklı ışık yolu ---------- */
    function menuAc() {
        const k = oku(), s = siradaki(k);
        hedefRota = s || k.son;
        u = null;
        ekranAc('menu');
        const ana = dugme('uw-ana', () => { ses('tap'); rotaAc(hedefRota); }, resim('ortak', 'oynat'), h('span', { text: (s ? 'Uç: ' : 'Yeniden uç: ') + M.ROTA[hedefRota - 1].ad }));
        const sonsuz = dugme('uw-iki', () => { ses('tap'); sonsuzAc(); }, h('span', { text: 'Sonsuz Uçuş' }), k.eniyi ? h('small', { text: 'En iyi ' + k.eniyi }) : h('small', { text: 'Ne kadar uzağa?' }));
        if (gozcu && E.harita) gozcu.unobserve(E.harita);
        E.harita = h('div', { class: 'uw-harita' });
        if (gozcu) gozcu.observe(E.harita);                     // yazı tipi geç inip başlık uzarsa yol yeniden dizilir
        koy(E.menu,
            h('div', { class: 'uw-bas' }, h('h2', { text: 'SpaceWaves' }), h('p', { text: 'Dokun, dalga çiz. Soruları bil, Ay’dan Plüton’a uç!' })),
            E.harita,
            h('div', { class: 'uw-alt' }, parca('zip_el', 116, 'uw-zip'), ana, sonsuz));
        yerles();
        sahne.sifirla(M.ROTA[hedefRota - 1].g);
        // Araç çubuğu sıradaki rotayı göstersin (hub seviyeyi kendi başlatırken araya girmeden)
        sonra(0.3, () => { try { if (geri.onLevelPick) geri.onLevelPick(hedefRota); } catch (e) { /* hub yok */ } });
        odak();
    }
    function haritaCiz() {
        if (!E.harita) return;
        const W = E.harita.clientWidth, H = E.harita.clientHeight, k = oku(), N = 10, P = [];
        if (!W || !H) return;
        const o = parseFloat(kok.style.getPropertyValue('--o')) || 1;
        let boy;
        if (dikey) {                                             // aşağıdan yukarı, iki sütunlu kıvrım
            const sat = H / 5, yazi = kok.classList.contains('dar') ? 27 : 44 * Math.min(o, 1.3);
            boy = Math.min(sat - yazi - 4, W * 0.24);
            for (let i = 0; i < N; i++) { const r = Math.floor(i / 2), sol = (i % 2 === 0) === (r % 2 === 0); P.push([W * (sol ? 0.26 : 0.74), H - sat * (r + 1) + boy * 0.5 + 2]); }
        } else {
            boy = Math.min(W * (kok.classList.contains('basik') ? 0.092 : 0.105), H * 0.36, 190 * o);
            const yazi = 48 * o + boy * 0.09;                    // gezegenin altındaki ad ve yıldız satırı
            const pay = Math.max(boy * 0.62, W * 0.05), alt = H - boy * 0.5 - yazi, ust = Math.max(boy * 0.95, alt - boy * 1.25), bos = (alt - ust < boy * 1.2 ? 0 : (ust - boy * 0.95) / 2);
            for (let i = 0; i < N; i++) P.push([pay + (W - 2 * pay) * i / 9, (i % 2 ? ust : alt) - bos]);
        }
        const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('aria-hidden', 'true');
        const salla = dikey ? H * 0.045 : 0;                     // dik ekranda yatay parça da dalgalansın
        const yol = (n) => {
            let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
            for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], x = (b[0] - a[0]) * 0.5, dik = Math.abs(b[0] - a[0]) < 4; d += dik ? ` C${a[0] + W * 0.16} ${a[1]} ${b[0] + W * 0.16} ${b[1]} ${b[0]} ${b[1]}` : ` C${a[0] + x} ${a[1] - salla} ${b[0] - x} ${b[1] + salla} ${b[0]} ${b[1]}`; }
            return d;
        };
        let bitti = 0;
        while (bitti < 9 && yildizi(k, bitti + 1)) bitti++;
        for (const [n, sinif] of [[9, 'uw-iz0'], [bitti, 'uw-iz1'], [bitti, 'uw-iz2']]) if (n) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', yol(n)); p.setAttribute('class', sinif); svg.append(p); }
        E.harita.replaceChildren(svg, ...M.ROTA.map((R, i) => {
            const r = i + 1, a = acik(k, r), y = yildizi(k, r);
            const d = dugme('uw-gez' + (r === hedefRota ? ' sirada' : '') + (a ? '' : ' kilitli') + (y ? ' indi' : ''), () => { ses('tap'); rotaAc(r); },
                h('span', { class: 'uw-gezr' }, gezegen(R.g, R.g === 'saturn' ? boy * 1.36 : boy * 0.96), a ? null : resim('ortak', 'kilit', 'uw-kilit')),
                h('span', { class: 'uw-gezy' }, h('b', { text: R.ad }), h('span', { class: 'uw-yil' }, a ? [1, 2, 3].map((n) => resim('ortak', 'yildiz', n <= y ? '' : 'bos')) : h('small', { text: 'Kilitli' }))));
            d.disabled = !a;
            d.setAttribute('aria-label', r + '. rota: ' + R.ad + ', ' + SwSorular.KONULAR[i] + (a ? ', ' + y + ' yıldız' : ', kilitli'));
            d.style.left = P[i][0] + 'px'; d.style.top = P[i][1] + 'px';
            d.style.setProperty('--b', boy + 'px');
            return d;
        }));
        const p = P[hedefRota - 1], rk = parca(dikey || kok.classList.contains('basik') ? 'roket_0' : 'roket_bos', boy * 0.86, 'uw-gezroket');
        rk.style.left = (dikey ? p[0] + boy * (p[0] < W / 2 ? -0.94 : 0.94) : p[0]) + 'px'; rk.style.top = (dikey ? p[1] : p[1] - boy * 0.62) + 'px';
        E.harita.append(rk);
    }

    /* ---------- uçuşu başlat ---------- */
    function rotaAc(r) {
        const k = oku();
        if (!acik(k, r)) return;
        rota = r;
        try { if (geri.onLevelPick) geri.onLevelPick(r); } catch (e) { /* hub yok */ }
        yaz((x) => { x.son = r; });
        const R = M.ROTA[r - 1];
        sorular = M.rotaSorulari(SwSorular.SORULAR, r, k, Math.random);
        baslat(M.ucus({ mod: 'rota', rota: r, kolay: +k.kol[r] || 0 }), R.g);
        [R.g, r < 10 ? M.ROTA[r].g : null].forEach((g) => { if (g) sahne.G.yukle('g_' + g).catch(() => {}); });
        E.ad.replaceChildren(h('b', { text: r + '. rota: ' + R.ad }), h('span', { text: SwSorular.KONULAR[r - 1] }));
        E.yolSon.replaceChildren(gezegen(R.g, 30));
        E.yolKapi.forEach((e, i) => { e.style.left = 100 * (i + 1) * R.uzun / (R.uzun * 5 + M.INIS) + '%'; });
        soyle(r + '. rota: ' + R.ad + ' · ' + SwSorular.KONULAR[r - 1], 0, 'ad');
    }
    function sonsuzAc() {
        sorular = []; sorulan = []; kacan = [];
        baslat(M.ucus({ mod: 'sonsuz' }), 'ay');
        E.ad.replaceChildren(h('b', { text: 'Sonsuz Uçuş' }), h('span', { text: 'En iyi ' + oku().eniyi }));
        soyle('Sonsuz Uçuş: kalkanların bitene kadar uç!', 0, 'ad');
    }
    function baslat(yeni, gok) {
        u = yeni;
        q = null; ogren = []; gosterge = ''; yolYuzde = -1; birik = 0; kaydedildi = false;
        X0 = 0; y0 = 210;
        const boyDegis = ekran === 'menu';
        ekranAc('ucus');
        kok.classList.toggle('sonsuz', u.mod === 'sonsuz');
        if (boyDegis) yerles();
        sahne.sifirla(gok);
        E.dokun.hidden = false;
        E.yolKapi.forEach((e) => { e.className = 'uw-yolkapi'; });
        gostergeCiz();
        odak();
    }
    /** Kısa söz: sn saniye görünür (0: ilk dokunuşa kadar). */
    function soyle(yazi, sn, tur) {
        E.soz.textContent = yazi;
        E.soz.className = 'uw-soz' + (tur ? ' ' + tur : '');
        E.soz.hidden = false;
        const bu = E.soz.dataset.no = String((+E.soz.dataset.no || 0) + 1);
        if (sn) sonra(sn, () => { if (E.soz.dataset.no === bu) E.soz.hidden = true; });
    }

    /* ---------- giriş ---------- */
    function dokunus() {
        if (mola) return;
        if (ekran === 'ucus') {
            const bekle = u.durum === 'bekle';
            if (!M.dokun(u)) return;
            ses('flip', 0.09);
            if (bekle) { E.dokun.hidden = true; E.soz.hidden = true; if (u.mod === 'rota' && rota === 1 && !oku().gor.length) soyle('Her dokunuşta yön değişir!', 4); }
            E.pad.classList.remove('bas'); void E.pad.offsetWidth; E.pad.classList.add('bas');
        } else if (ekran === 'kutla' && kutlaT > 1.3) kutlaBitir();
    }
    const UCUS_TUS = { ' ': 1, ArrowUp: 1, ArrowDown: 1, w: 1, W: 1, s: 1, S: 1, Enter: 1 };
    function tus(e) {
        if (!kok || !kok.isConnected || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
        const a = document.activeElement, k = e.key;
        if (a && a.matches && a.matches('input, textarea')) return;
        const dugmede = a && a.matches && a.matches('button, a') && a.offsetParent !== null, bizde = dugmede && kok.contains(a);
        if ((k === 'p' || k === 'P') && (ekran === 'ucus' || ekran === 'soru')) { e.preventDefault(); if (!e.repeat) { if (mola === 'kart') molaDevam(); else molaAc(); } return; }
        if (mola === 'kart') { if ((k === 'Enter' || k === ' ') && !bizde) { e.preventDefault(); if (!e.repeat) molaDevam(); } return; }
        if (mola) { if (UCUS_TUS[k]) e.preventDefault(); return; }
        if (ekran === 'ucus') {
            if (!UCUS_TUS[k]) return;
            if (dugmede && !bizde && (k === 'Enter' || k === ' ')) return;   // üst çubuktaki düğme kendi işini yapsın
            e.preventDefault();
            if (!e.repeat) dokunus();
        } else if (ekran === 'soru') soruTus(e, k, bizde);
        else if (ekran === 'kutla') { if (UCUS_TUS[k]) { e.preventDefault(); if (!e.repeat) dokunus(); } } else if (k === 'Enter' && !dugmede) {
            const b = (ekran === 'menu' ? E.menu : E.kart).querySelector('.uw-ana');
            if (b) { e.preventDefault(); if (!e.repeat) b.click(); }
        }
    }

    /* ---------- soru ---------- */
    function soruAc() {
        ekranAc('soru');
        soruAn = saat;
        const inis = u.inisSoru, bekleyen = kacan.length, soru = u.mod === 'sonsuz' ? M.sonsuzSoru(SwSorular.SORULAR, u.k, sorulan, Math.random, kacan) : sorular[inis ? u.yanlislar[u.yanlislar.length - 1] : u.k];
        if (u.mod === 'sonsuz') { sorulan.push(soru.id); if (sorulan.length > 60) sorulan.shift(); }
        q = M.sikla(soru, Math.random, gecmis);
        if (gecmis.length > 8) gecmis.shift();
        q.secilen = -1; q.inis = inis;
        const yine = inis || kacan.length < bekleyen;             // az önce kaçırılan soru
        q.yine = yine;
        E.sik = q.sik.map((s, i) => { const b = dugme('uw-sik', () => yanitla(i), h('i', { text: String(i + 1) }), h('span', { text: s })); b.setAttribute('aria-label', (i + 1) + '. şık: ' + s); return b; });
        E.neden = h('div', { class: 'uw-neden', hidden: true, 'aria-live': 'polite' });
        E.damlalar = h('span', { class: 'uw-sira uw-damla', role: 'img', 'aria-label': u.mod === 'sonsuz' ? kalkanSozu() : u.yakit + ' yakıt' }, u.mod === 'sonsuz' ? [0, 1, 2].map((i) => simge('k', kalkanHali(i))) : [0, 1, 2, 3, 4].map((i) => simge('y', i < u.yakit ? 1 : 0)));
        const baslik = inis ? 'İniş kapısı' : u.mod === 'sonsuz' ? 'Kapı ' + (u.k + 1) : 'Kapı ' + (u.k + 1) + ' / 5';
        E.kart.className = 'uw-kart uw-soru';
        E.kart.replaceChildren(h('div', { class: 'uw-kbas' }, h('b', { text: baslik }), h('span', { class: 'uw-konu', text: yine ? 'Bunu az önce öğrendik!' : SwSorular.KONULAR[soru.k - 1] }), E.damlalar),
            h('p', { class: 'uw-s', text: soru.s }), h('div', { class: 'uw-siklar' }, E.sik), E.neden);
        E.kart.scrollTop = 0;
        odak();
    }
    function yanitla(i) {
        if (ekran !== 'soru' || mola || !q || q.secilen >= 0 || saat - soruAn < GIRIS_BEKLE) return;
        q.secilen = i;
        const dogru = i === q.dogru;
        if (!M.yanit(u, dogru)) return;
        yaz((k) => {
            k.gor = k.gor.filter((x) => x !== q.id).concat(q.id).slice(-110);
            k.yan = k.yan.filter((x) => x !== q.id);
            if (!dogru) k.yan = k.yan.concat(q.id).slice(-30);
        });
        if (!dogru && !ogren.some((o) => o.id === q.id)) ogren.push({ id: q.id, s: q.s, d: q.sik[q.dogru] });
        E.sik.forEach((b, j) => { b.disabled = true; b.classList.add(j === q.dogru ? 'dogru' : j === i ? 'yanlis' : 'solgun'); });
        E.sik[q.dogru].querySelector('i').replaceChildren(resim('ortak', 'tik'));
        if (!dogru) E.sik[i].querySelector('i').replaceChildren(resim('ortak', 'carpi'));
        gostergeCiz();
        if (dogru) {
            // Kazanılan kartta görünür: rotada yakıt damlası, Sonsuz Uçuş'ta dolan kalkan ya da ışık
            const rotada = u.mod === 'rota', no = rotada ? u.yakit - 1 : u.odul === 'dolum' ? u.kalkan : u.odul === 'kalkan' ? u.kalkan - 1 : -1, d = E.damlalar.children[no];
            if (d) { ikon(d, rotada ? 'y' : 'k', rotada ? 1 : kalkanHali(no)); d.classList.add('yeni'); }
            q.soz = rotada ? (u.odul === 'kalkan' ? '+1 yakıt, +1 kalkan' : '+1 yakıt') : { kalkan: 'Kalkan doldu!', dolum: 'Yarım kalkan doldu!', isik: 'Kalkanların tam: +' + M.ODUL + ' ışık!' }[u.odul];
            soyle(q.soz, 0, 'odul');
            E.kart.classList.add('bildi');
            sahne.olay('yandi', u);
            try { geri.onCorrect(); } catch (e) { ses('success'); }
            sonra(0.9, gec);
        } else {
            E.kart.classList.add('bilemedi');
            // Bir soru aynı uçuşta en çok bir kez geri gelir: yoksa hiç bilemeyen çocuk hep aynı iki soruyu görür
            if (u.mod === 'sonsuz') { if (!q.yine) kacan.push({ id: q.id, n: u.k }); soyle(q.yine ? 'Doğrusu aklında kalsın!' : 'Birazdan yine soracağız!', 0); }
            try { geri.onWrong(); } catch (e) { ses('error'); }
            const d = dugme('uw-ana uw-devam', () => { if (!mola) { ses('tap'); gec(); } }, h('span', { text: 'Devam' }));
            E.neden.replaceChildren(h('p', {}, h('b', { text: 'Doğrusu: ' + q.sik[q.dogru] }), h('span', { text: q.n })), d);
            E.neden.hidden = false;
        }
    }
    function gec() {
        if (ekran !== 'soru' || !q || q.secilen < 0) return;
        const bildi = q.secilen === q.dogru, soz = q.soz;
        if (!bildi) sahne.olay('sonuk', u);
        const e = E.yolKapi[u.k];
        if (e && u.mod === 'rota' && !q.inis) e.classList.add(bildi ? 'yandi' : 'gecti');
        ekranAc('ucus');
        M.gecir(u);
        q = null;
        if (soz) soyle(soz, 1.3, 'odul'); else E.soz.hidden = true;
        odak();
    }
    let secili = -1;
    function soruTus(e, k, bizde) {
        if (q && q.secilen >= 0) {                               // yanlıştan sonra: Enter ya da Boşluk Devam'dır
            if ((k === 'Enter' || k === ' ') && !E.neden.hidden && !bizde) { e.preventDefault(); if (!e.repeat) { ses('tap'); gec(); } }
            return;
        }
        if (k >= '1' && k <= '4') { e.preventDefault(); if (!e.repeat) yanitla(+k - 1); return; }
        const yon = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[k];
        if (yon) {
            e.preventDefault();
            const simdi = E.sik.indexOf(document.activeElement), tek = E.sik[0].offsetTop !== E.sik[1].offsetTop;
            secili = simdi < 0 ? 0 : M.kis(simdi + (tek ? Math.sign(yon) : yon), 0, 3);
            E.sik[secili].focus();
        } else if (k === ' ' && !bizde) e.preventDefault();
    }

    /* ---------- iniş ve sonuç ---------- */
    function inis() {
        const y = M.yildiz(u), R = M.ROTA[rota - 1], r = rota;
        // Kazanıldığı anda bir kez yazılır: kutlama sürerken çıkan çocuk yıldızını kaybetmez
        yaz((k) => { k.y[r] = Math.max(+k.y[r] || 0, y); k.son = Math.min(10, r + 1); delete k.kol[r]; });
        try { Progress.setLevelStars(id, r, y); App.updateStarCounter(); } catch (e) { /* hub yok */ }
        ekranAc('kutla');
        kutlaT = 0; y0 = u.y;
        kutlaYildiz = y;
        const s = r < 10 ? M.ROTA[r].ad : '';
        koy(E.kutla, h('h2', { text: INDI[R.g] + ' indin!' }),
            h('span', { class: 'uw-buyukyil', role: 'img', 'aria-label': y + ' yıldız' }, [1, 2, 3].map((n) => { const i = resim('ortak', 'yildiz', n <= y ? 'dolu' : 'bos'); i.style.setProperty('--n', n); return i; })),
            h('p', { text: BILGI[R.g] }), h('p', { class: 'uw-isikson' }, h('i', { class: 'uw-isiktop' }, parca('isik', 32)), h('span', { text: u.isik + ' ışık topladın' })), h('small', { text: s ? 'Sıradaki: ' + s : 'Ay’dan Plüton’a uçtun, bütün duraklar tamam!' }));
        ses(r < 10 ? 'complete' : 'star');
        sahne.sifirla(R.g);
        sonra(KUTLA + (r < 10 ? 0 : 1.6), kutlaBitir);
    }
    let kutlaYildiz = 1;
    function kutlaBitir() {
        if (ekran !== 'kutla') return;
        isler = [];
        if (rota < 10) {
            try { if (geri.onLevelUp) geri.onLevelUp(kutlaYildiz); } catch (e) { /* hub yok */ }
            rotaAc(rota + 1);
        } else {
            kutlaT = 0; ekran = 'son';                            // son rota: hub'ın bitiş penceresi açılır
            try { geri.onComplete(kutlaYildiz); } catch (e) { menuAc(); }
            sonra(6, () => { if (ekran === 'son' && !document.querySelector('dialog[open], .level-complete.active, #level-complete[open]')) menuAc(); });
        }
    }
    /** Bu uçuşta kaçırılan son n soru ve doğruları. */
    const ogrenListe = (n) => (ogren.length ? h('ul', { class: 'uw-ogren' }, ogren.slice(-n).map((o) => h('li', {}, h('span', { text: o.s }), h('b', { text: o.d })))) : null);
    function basarisiz() {
        const r = rota, yakitsiz = u.neden === 'yakit';
        yaz((k) => { k.kol[r] = Math.min(3, (+k.kol[r] || 0) + 1); });
        ekranAc('sonuc');
        ses('pop');
        E.kart.className = 'uw-kart uw-sonuc uw-kaydir';
        koy(E.kart, h('h2', { text: yakitsiz ? 'Yakıt az kaldı' : 'Kalkanlar bitti' }),
            h('p', { class: 'uw-metin', text: yakitsiz ? 'İnmek için 4 yakıt gerek, ' + u.yakit + ' topladın. Bir tur daha!' : 'Işık toplarını izle, yolu gösterirler. Bir tur daha!' }),
            ogrenListe(kok.classList.contains('alcak') ? 2 : 3),      // küçücük pencerede Menü düğmesi ekranda kalsın
            h('div', { class: 'uw-dugmeler' }, dugme('uw-ana', () => { ses('tap'); rotaAc(r); }, resim('ortak', 'tekrar'), h('span', { text: 'Bir daha dene' })), dugme('uw-iki', () => { ses('tap'); menuAc(); }, h('span', { text: 'Menü' }))));
        odak();
    }

    /* ---------- Sonsuz Uçuş sonu ve isim listesi ---------- */
    function sonsuzBitti() {
        const skor = M.skor(u), eski = oku().eniyi, rekor = skor > eski;
        yaz((k) => { k.eniyi = Math.max(k.eniyi, skor); });
        ekranAc('sonuc');
        ses('complete');
        E.kart.className = 'uw-kart uw-sonuc uw-kaydir';
        E.kayit = h('div', { class: 'uw-kayit' });
        E.liste = h('div', { class: 'uw-liste' });
        E.kaydet = skor > 0 ? dugme('uw-iki uw-kaydet', () => { ses('tap'); adSor(skor); }, resim('ortak', 'kupa'), h('span', { text: 'Skoru Kaydet' })) : null;
        koy(E.kart, h('h2', { text: rekor && eski ? 'Yeni rekor!' : 'Güzel uçuş!' }),
            h('div', { class: 'uw-skorlar' }, h('p', {}, h('span', { text: 'Skor' }), h('b', { text: String(skor) })), u.sonuc.length ? h('p', {}, h('span', { text: 'Doğru' }), h('b', { text: u.sonuc.filter(Boolean).length + '/' + u.sonuc.length })) : null, h('p', {}, h('span', { text: 'En iyi' }), h('b', { text: String(Math.max(eski, skor)) }))),
            ogrenListe(2),
            h('div', { class: 'uw-dugmeler' }, dugme('uw-ana', () => { ses('tap'); sonsuzAc(); }, resim('ortak', 'tekrar'), h('span', { text: 'Bir daha dene' })), E.kaydet, dugme('uw-iki', () => { ses('tap'); menuAc(); }, h('span', { text: 'Menü' }))),
            E.kayit, E.liste);
        E.kart.scrollTop = 0;
        odak();
    }
    function adSor(skor) {
        if (kaydedildi || E.kayit.querySelector('input')) return;
        const giris = h('input', { type: 'text', maxlength: '16', placeholder: 'Adın (en çok 16 harf)', 'aria-label': 'Adın', autocomplete: 'off', enterkeyhint: 'done' });
        const kaydet = () => {
            const ad = (giris.value || '').trim();
            if (!ad) { giris.focus(); giris.classList.remove('salla'); void giris.offsetWidth; giris.classList.add('salla'); return; }
            skorKaydet(ad.slice(0, 16), skor);
        };
        // Enter burada biter: kutu kalkınca belgeye ulaşan aynı Enter "Bir daha dene"ye basmasın
        giris.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); kaydet(); } });
        E.kaydet.hidden = true;
        E.kayit.replaceChildren(h('div', { class: 'uw-adsor' }, giris, dugme('uw-ana', kaydet, h('span', { text: 'Kaydet' }))));
        giris.focus();
    }
    const durumYaz = (kap, yazi, sinif) => kap.replaceChildren(h('p', { class: 'uw-durum ' + (sinif || ''), text: yazi }));
    async function skorKaydet(ad, skor) {
        if (kaydedildi) return;
        kaydedildi = true;                                        // çift basışta iki kayıt gitmesin
        const o = oturum, kayit = E.kayit, liste = E.liste, burada = () => o === oturum && kayit.isConnected;
        durumYaz(kayit, 'Kaydediliyor…');
        let db, anahtar;
        try {
            db = firebase.database();                             // bağlantı ilk kez burada kurulur
            anahtar = (await db.ref('leaderboards/space-waves').push({ name: ad, score: skor, timestamp: firebase.database.ServerValue.TIMESTAMP })).key;
        } catch (e) {
            if (!burada()) return;
            kaydedildi = false;
            durumYaz(kayit, 'Şu an kaydedilemedi. Biraz sonra yeniden dene.', 'hata');
            if (E.kaydet) E.kaydet.hidden = false;
            return;
        }
        if (!burada()) return;
        durumYaz(kayit, 'Kaydedildi!', 'iyi');
        durumYaz(liste, 'Sıralama yükleniyor…');
        try {
            const L = [];
            (await db.ref('leaderboards/space-waves').orderByChild('score').limitToLast(50).once('value')).forEach((c) => { const v = c.val() || {}; L.push({ key: c.key, name: v.name || 'Anonim', score: v.score || 0, t: v.timestamp || 0 }); });
            L.sort((a, b) => b.score - a.score || a.t - b.t);
            const yer = L.findIndex((x) => x.key === anahtar);
            if (yer >= 0) {
                if (!burada()) return;
                listeCiz(liste, L, anahtar, Math.floor(yer / 10));
                const ben = liste.querySelector('.ben'), kart = E.kart;      // kendi satırı görünmüyorsa kart ona kayar
                if (ben && ben.getBoundingClientRect().bottom > kart.getBoundingClientRect().bottom - 8) kart.scrollTop += ben.getBoundingClientRect().bottom - kart.getBoundingClientRect().bottom + 90;
                return;
            }
            let ust = 50;
            try { ust = 0; (await db.ref('leaderboards/space-waves').orderByChild('score').startAfter(skor).once('value')).forEach(() => { ust++; }); } catch (e) { ust = 50; }
            if (burada()) liste.replaceChildren(h('p', { class: 'uw-durum' }, h('span', { text: 'Sıralaman: ' }), h('b', { text: '#' + (ust + 1) })), h('p', { class: 'uw-durum', text: 'İlk 50 için biraz daha uzağa uç!' }));
        } catch (e) { if (burada()) durumYaz(liste, 'Sıralama şu an yüklenemedi.', 'hata'); }
    }
    function listeCiz(kap, L, anahtar, sayfa) {
        const n = Math.ceil(L.length / 10), bas = sayfa * 10;
        const git = (s) => () => { ses('tap'); listeCiz(kap, L, anahtar, s); };
        const once = dugme('uw-iki', git(sayfa - 1), h('span', { text: 'Önceki' })), sonraki = dugme('uw-iki', git(sayfa + 1), h('span', { text: 'Sonraki' }));
        once.disabled = sayfa === 0; sonraki.disabled = sayfa >= n - 1;
        kap.replaceChildren(h('h3', { text: 'İlk 50' }),
            h('ol', { start: String(bas + 1) }, L.slice(bas, bas + 10).map((x, i) => h('li', { class: x.key === anahtar ? 'ben' : null }, h('i', { text: String(bas + i + 1) }), h('span', { text: String(x.name).slice(0, 16) }), h('b', { text: String(x.score) })))),
            h('div', { class: 'uw-sayfa' }, once, h('span', { text: (sayfa + 1) + ' / ' + n }), sonraki));
    }

    /* ---------- mola ---------- */
    const ucuyor = () => ekran === 'ucus' && u && u.durum !== 'bekle';
    function molaAc() {
        if (!kok || (ekran !== 'ucus' && ekran !== 'soru') || mola === 'kart') return;
        mola = 'kart';
        E.sayi.hidden = true;
        const yeniden = u.mod === 'sonsuz' ? sonsuzAc : () => rotaAc(rota);
        E.perde.replaceChildren(h('div', { class: 'uw-molakart' }, h('h2', { text: 'Mola' }),
            dugme('uw-ana', molaDevam, resim('ortak', 'oynat'), h('span', { text: 'Devam et' })),
            dugme('uw-iki', () => { ses('tap'); yeniden(); }, h('span', { text: 'Baştan başla' })),
            dugme('uw-iki', () => { ses('tap'); menuAc(); }, h('span', { text: 'Menü' }))));
        E.perde.hidden = false;
        odak();
    }
    /** Sekme gizlendi, odak gitti ya da ekran döndü. Yanıt bekleyen soruda zaman akmaz: kart açılmaz. */
    function kendiMola() {
        if (!kok) return;
        if (ucuyor() || mola === 'say' || (ekran === 'soru' && q && q.secilen === q.dogru)) molaAc();
    }
    function molaDevam() {
        if (mola !== 'kart') return;
        ses('tap');
        E.perde.hidden = true;
        odak();
        if (!ucuyor()) { mola = ''; return; }
        mola = 'say'; sayim = 3;
        E.sayi.textContent = '3'; E.sayi.hidden = false;
    }

    /* ---------- gösterge ---------- */
    function gostergeCiz() {
        const yazi = (u.kalkan + u.dolum / 2) + '|' + u.yakit + '|' + u.isik + '|' + (u.mod === 'sonsuz' ? M.skor(u) : '');
        if (yazi === gosterge) return;
        const [ek, ey, ei] = gosterge.split('|');
        gosterge = yazi;
        if (u.mod === 'sonsuz') E.skor.textContent = String(M.skor(u));
        if (ek !== String(u.kalkan + u.dolum / 2)) {
            [...E.kalkan.children].forEach((e, i) => ikon(e, 'k', kalkanHali(i)));
            E.kalkan.setAttribute('aria-label', kalkanSozu());
        }
        if (ey !== String(u.yakit)) {
            [...E.yakit.children].forEach((e, i) => ikon(e, 'y', i < u.yakit ? 1 : 0));
            E.yakit.setAttribute('aria-label', u.yakit + ' yakıt');
        }
        if (ei !== String(u.isik)) { E.isik.textContent = String(u.isik); E.isikKap.setAttribute('aria-label', u.isik + ' ışık'); }
    }
    function yolCiz() {
        if (u.mod !== 'rota') return;
        const y = Math.round(1000 * Math.min(1, M.yolu(u) / (u.r.uzun * 5 + M.INIS))) / 10;
        if (y === yolYuzde) return;
        yolYuzde = y;
        E.yolRoket.style.left = y + '%';
        E.yolDolu.style.transform = 'scaleX(' + y / 100 + ')';
    }

    /* ---------- döngü ---------- */
    function isle(o) {
        sahne.olay(o, u);
        if (o === 'isik') ses('pop', 0.16);
        else if (o === 'halka') { ses('star', 0.2); soyle('+5 ışık', 1); } else if (o === 'carpti') { ses('error', 0.2); sallat(); if (u.vurus === 1 && u.kalkan > 0) soyle('Kalkanın seni korudu!', 1.4); } else if (o === 'tasi') soyle('Kalkanı dolduralım!', 1.6);
        else if (o === 'geldi') soyle('Hazır! Dokun ve uç.', 1.6);
        else if (o === 'kapi') soruAc();
        else if (o === 'acildi') { sahne.olay('yandi', u); ses('success'); soyle('Hepsini bildin, kapı açık!', 1.8); } else if (o === 'gecti') { if (u.mod === 'sonsuz') sahne.gok(M.ROTA[Math.floor(u.k / 3) % 10].g); else if (u.k === M.KAPI) soyle('İniş kapısına az kaldı!', 2); }
        else if (o === 'indi') inis();
        else if (o === 'bitti') { if (u.mod === 'sonsuz') sonsuzBitti(); else basarisiz(); }
    }
    function sallat() { if (AZALT.matches) return; E.sahne.classList.remove('salla'); void E.sahne.offsetWidth; E.sahne.classList.add('salla'); }

    function dongu(an) {
        const o = oturum;
        kare = requestAnimationFrame(dongu);
        const dt = Math.max(0, Math.min(0.05, (an - son) / 1000));
        if (ekran === 'ucus' && !mola && an - son < 400) { kareOrt += ((an - son) - kareOrt) * 0.03; if (kareOrt > 27 && ++yavas > 40) { yavas = 0; kareOrt = 17; sahne.sadelestir(); } }
        son = an;
        if (mola === 'say') {
            const once = Math.ceil(sayim);
            sayim -= dt;
            if (sayim <= 0) { mola = ''; E.sayi.hidden = true; birik = 0; } else if (Math.ceil(sayim) !== once) { E.sayi.textContent = String(Math.ceil(sayim)); ses('tap'); }
        }
        if (mola) { cizKare(1); return; }
        saat += dt;
        for (const s of isler.slice()) if (saat >= s.t && isler.includes(s)) { isler.splice(isler.indexOf(s), 1); if (s.o === oturum) s.f(); if (o !== oturum) return; }
        sahne.zaman(dt);
        if (ekran === 'ucus') {
            birik += dt;
            while (birik >= M.ADIM && ekran === 'ucus') {
                birik -= M.ADIM;
                X0 = M.yolu(u); y0 = u.y;
                M.adim(u);
                sahne.adim(u);
                if (u.durum === 'tasi') X0 = M.yolu(u);
                for (const x of u.olay.splice(0)) { isle(x); if (o !== oturum) return; }
            }
            if (ekran === 'ucus') { gostergeCiz(); yolCiz(); }
        } else if (ekran === 'kutla' || ekran === 'son') kutlaT += dt;
        cizKare(ekran === 'ucus' ? M.kis(birik / M.ADIM, 0, 1) : 1);
    }
    function cizKare(pay) {
        if (!sahne) return;
        const kutla = ekran === 'kutla' || ekran === 'son';
        sahne.ciz({ ekran: kutla ? 'kutla' : ekran === 'menu' ? 'menu' : 'ucus', u, pay, X0, y0, t: ekran === 'son' ? 9 : kutlaT, gezegen: M.ROTA[rota - 1].g });
    }

    return { id, levels, init, destroy,
        durum: () => ({ ekran, mola, u, rota, q, dikey, kutlaT, sahne, saat, sorular, sayim }) };
})();
