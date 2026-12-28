/* ============================================
   OYUN: Emoji Yapıcı — Keçe Yüzler
   --------------------------------------------
   Terzi Koala'nın masasındaki yarım keçe yüz başına geleni anlatır; çocuk ona o duyguyu diker. Doğruysa yüz canlanır ve
   Duygu Panosu'ndaki cebine zıplar. 1 ağız · 2 kaş · 3 kaş ve ağız · 4 göz de · 5 duygunun adı yazmaz · 6 iki duygu birden · 7 Serbest.
   Kural, siparişler, yıldız, pano kaydı, Serbest: emoji-yapici-motor.js (DOM'suz) · yüz çizimi: emoji-yapici-cizim.js · görünüş: css/emoji-yapici.css
   Süre ve kaybetme yok. Yanlışta yalnız uymayan parça sökülür, Koala nereye bakılacağını söyler; ikinci yanlışta doğrusu parlar.
   Her sipariş dikildiği AN panoya, yıldız beşincide gösteriden ÖNCE yazılır. Bölüm arasında pencere yok; Serbest, pano doluysa oyunun sonudur.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.EmojiYapiciMotor || !window.EmojiYapiciCizim) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'emoji-yapici');
        location.replace(location.pathname + '?oyun=emoji-yapici');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global OyunGorsel, OyunOku */

const EmojiYapici = (() => {
    const id = 'emoji-yapici', M = window.EmojiYapiciMotor, C = window.EmojiYapiciCizim;
    const levels = M.BOLUMLER.map(() => ({}));
    const KAYIT = 'emojiyapici_save';                                 // Kutum; Google girişinde auth.js GAME_SAVE_KEYS ile buluta da yazılır
    const KAYMA = 26;                                                 // px: basan parmak düğmenin bu kadar dışına kayabilir
    const YUT = 500;                                                  // ms: pointerup'ın ardından gelen click sayılmaz
    const DINLENEN = 1200;                                            // ms: düğmede bundan uzun duran parmak basmıyor, tableti tutuyordur
    const CIFT = 700;                                                 // ms: dikişten sonra "Dik"e gelen ikinci dokunuş sayılmaz (kutlama atlanıyordu)
    const BOSTA = 9000;                                               // ms: bu kadar dokunulmazsa sıradaki iş gösterilir
    // Doğru dikilen yüzün nedeni: en az OKUMA, uzun cümlede sözcük başına SOZCUK, ses okuyorsa bitene dek durur (en çok SES_EN)
    const OKUMA = 6000, SOZCUK = 900, SES_EN = 14000;
    const CEP_RENK = ['#f2b632', '#e0607c', '#7fb6d6', '#f0905a', '#b59bd8', '#6fbf9b'];
    const CEP_AD = ['Ağız', 'Kaş', 'Kaş ve ağız', 'Göz de', 'Bil bakalım', 'İki duygu'];
    const SEKMELER = [['shape', 'Yüz'], ['color', 'Renk'], ['brow', 'Kaş'], ['eyes', 'Göz'], ['mouth', 'Ağız'], ['accessory', 'Aksesuar']];

    let O = null;                                                     // açık oyun; destroy'da null
    let yarim = null;                                                 // dikilmekte olan sipariş: Serbest'e gidip dönünce durur
    let bekleyen = 0;                                                 // kutlama sürerken seçilen bölüm: sıradaki açılışta uygulanır
    let sonSoz = '';

    // ---------------------------------------------------------------- küçük yardımcılar
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok */ } };
    const simdi = () => performance.now();
    const azHareket = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
    function d(tag, sinif, ust, metin) {
        const b = document.createElement(tag);
        if (sinif) b.className = sinif;
        if (metin !== undefined) b.textContent = metin;
        if (ust) ust.appendChild(b);
        return b;
    }
    function dugme(sinif, metin, ust, is) { const b = d('button', sinif, ust, metin); b.type = 'button'; b.is = is; return b; }
    function bosalt(k) { while (k.firstChild) k.removeChild(k.firstChild); }
    function sonra(ms, fn) { const o = O, z = setTimeout(() => { o.zaman.delete(z); if (O === o) fn(); }, ms); o.zaman.add(z); return z; }
    function iptal(z) { if (z) { clearTimeout(z); O.zaman.delete(z); } return 0; }
    function oynat(oge, kareler, sure, ayar) { return !azHareket() && oge && oge.animate ? oge.animate(kareler, { duration: sure, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', ...ayar }) : null; }

    function soyle(yazi) { sonSoz = yazi; if (window.HubToast) window.HubToast.show(yazi); }
    /** Çıkınca oyunun kendi bildirimi kapanır (ana sayfada "Devam et" kartının üstünde kalmasın); başkasınınkine dokunulmaz */
    function sozuKapat() {
        const t = document.getElementById('app-toast');
        if (t && sonSoz && t.textContent === sonSoz) t.classList.remove('show');
        sonSoz = '';
    }
    const oku = (metin) => { try { OyunOku.soyle(metin); } catch (e) { /* ses yok */ } };
    const sus = () => { try { OyunOku.sus(); } catch (e) { /* ses yok */ } };
    const konusuyor = () => { try { return speechSynthesis.speaking || speechSynthesis.pending; } catch (e) { return false; } };

    function kutuOku() { try { return JSON.parse(localStorage.getItem(KAYIT) || '[]'); } catch (e) { return []; } }   // bozuk kayıt: boş kutu
    function kutuYaz() { try { localStorage.setItem(KAYIT, JSON.stringify(O.S.koleksiyon)); } catch (e) { /* kota/gizli mod: bellekte kalır */ } }
    const panoAl = () => M.panoOku(Progress.getSettings().emojiPano);
    const panoKaydet = () => Progress.saveSetting('emojiPano', M.panoYaz(O.P));

    // ---------------------------------------------------------------- giriş: her parmak kendi düğmesine basar
    // Duran parmak basış değildir: DINLENEN'den uzun duranın ya da kendinden sonra basan parmak iş yapınca hâlâ duranın kalkışı sayılmaz
    function basma(kok) {
        const basili = new Map();                                     // parmak → { b: düğme, an, z }
        let sonUp = -1e9;
        const bul = (e) => { const b = e.target && e.target.closest ? e.target.closest('button') : null; return b && b.is ? b : null; };
        const birak = (id) => { const k = basili.get(id); if (!k) return null; basili.delete(id); clearTimeout(k.z); k.b.classList.remove('basili'); return k; };
        kok.addEventListener('pointerdown', (e) => {
            dokunuldu();
            const b = bul(e), id = e.pointerId;
            if (!b || b.disabled || e.button > 0) return;
            birak(id);
            basili.set(id, { b, an: simdi(), z: e.pointerType === 'mouse' ? 0 : setTimeout(() => birak(id), DINLENEN) }); b.classList.add('basili');
        });
        kok.addEventListener('pointerup', (e) => {
            sonUp = simdi();
            const k = birak(e.pointerId);
            if (!k) return;
            const b = k.b, r = b.getBoundingClientRect();
            if (e.clientX < r.left - KAYMA || e.clientX > r.right + KAYMA || e.clientY < r.top - KAYMA || e.clientY > r.bottom + KAYMA) return;
            basili.forEach((o, id) => { if (o.an < k.an) birak(id); });
            if (!b.disabled) b.is(b);
        });
        kok.addEventListener('pointercancel', (e) => birak(e.pointerId));
        kok.addEventListener('click', (e) => {                        // klavye, ekran okuyucu; parmağınki pointerup'ta işlendi
            const b = bul(e);
            if (!b || b.disabled || (e.detail && simdi() - sonUp < YUT)) return;
            dokunuldu();
            b.is(b);
        });
        kok.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // ---------------------------------------------------------------- klavye: Esc paneli kapatır, oklar düğmeler arasında gezer
    const YON = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    function tus(e) {
        if (!O || e.defaultPrevented) return;
        const L = O.el, su = document.activeElement, icerde = L.kok.contains(su);
        if (e.key === 'Escape' && O.panel) { e.preventDefault(); panelKapat(); return; }
        if (e.key === 'Enter' && e.repeat && icerde) { e.preventDefault(); return; }   // basılı tutulan Enter art arda basış olmasın
        const yon = YON[e.key];
        if (!yon || e.ctrlKey || e.altKey || e.metaKey || !(icerde || su === document.body)) return;
        e.preventDefault(); dokunuldu();
        const D = [...(O.panel === 'pano' ? L.pano : O.panel ? L.kutu : L.kok).querySelectorAll('button')].filter((b) => !b.disabled && b.getClientRects().length);
        const h = D.includes(su) ? yandaki(D, su, yon) : D.find((b) => L.secenekler.contains(b)) || D[0];
        if (h) h.focus({ preventScroll: true });
    }
    /** Basılan yöndeki en yakın düğme; aynı sıradaki (yandan kayması az) önce gelir */
    function yandaki(D, su, [x, y]) {
        const s = su.getBoundingClientRect(), bosluk = (a1, a2, b1, b2) => Math.max(0, a1 - b2, b1 - a2);
        let en = 1e9, bul = null;
        for (const b of D) {
            const r = b.getBoundingClientRect(), ileri = x > 0 ? r.left - s.right : x ? s.left - r.right : y > 0 ? r.top - s.bottom : s.top - r.bottom;
            if (b === su || ileri < -4) continue;
            const orta = x ? Math.abs(r.top + r.bottom - s.top - s.bottom) : Math.abs(r.left + r.right - s.left - s.right);
            const p = ileri + 4 * (x ? bosluk(r.top, r.bottom, s.top, s.bottom) : bosluk(r.left, r.right, s.left, s.right)) + orta / 100;
            if (p < en) { en = p; bul = b; }
        }
        return bul;
    }
    /** Klavye odağı seçeneklerin kabına konur; ok ya da Tab ilk parçaya geçer. Parçanın kendisine konmaz: çevresindeki halka "doğrusu bu" gibi görünür.
        kendi: ekran çocuk basmadan geldi (sıradaki sipariş, yeni bölüm); odak oyunun dışındaki bir düğmede ya da pencerede ise orada kalır. */
    function odakla(kendi) {
        const su = document.activeElement;
        if (!O || O.panel || (kendi && su && su !== document.body && !O.el.kok.contains(su))) return;
        O.el.secenekler.focus({ preventScroll: true });
    }
    function kapAd(ad) { const s = O.el.secenekler; s.tabIndex = -1; s.setAttribute('role', 'group'); s.setAttribute('aria-label', ad + ' seçenekleri'); }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, level, cb) {
        const P = panoAl(), n = bekleyen || (level === 1 && !cb.otomatik ? M.ilkBolum(P) : level);
        bekleyen = 0;
        O = { alan, cb, P, zaman: new Set(), px: 0, panel: '', el: {} };
        if (n !== level && cb.onLevelPick) cb.onLevelPick(n);
        C.hazirla(() => { if (O) { O.px = 0; boyla(); hepsiniCiz(); } });
        document.addEventListener('keydown', tus);
        ekranKur(n, cb.otomatik);
    }
    function destroy() {
        document.removeEventListener('keydown', tus);
        if (!O) return;
        O.zaman.forEach((z) => clearTimeout(z));
        if (O.ro) O.ro.disconnect();
        if (O.bitti && konusuyor()) setTimeout(() => { if (!O) sus(); }, 0); else sus();   // bölüm bitti: söz sıradaki bölüme taşar, oyundan çıkıldıysa susar
        sozuKapat();
        bosalt(O.alan);
        O = null;
    }
    /** Bölüm ya da biçim değişir. Kutlama sürüyorsa (motor bölümü kendi değiştirecek) istek saklanır. */
    function gec(n) {
        if (O.bitti) { bekleyen = n; return; }
        if (n === O.no && !(n < M.SERBEST && O.gecis)) { panelKapat(); return; }
        ses('whoosh');
        if (O.cb.onLevelPick) O.cb.onLevelPick(n);
        ekranKur(n);
    }
    const siparisBolumu = () => { const n = M.ilkBolum(O.P); return yarim ? yarim.no : n < M.SERBEST ? n : 1; };

    function ekranKur(n, surer) {
        O.zaman.forEach((z) => clearTimeout(z)); O.zaman.clear();
        if (O.ro) O.ro.disconnect();
        if (!surer) sus();
        bosalt(O.alan);
        const serbest = n === M.SERBEST, L = O.el = {};
        Object.assign(O, { no: n, serbest, gecis: false, bitti: false, panel: '', px: 0, sonIs: simdi(), dikAn: -1e9 });
        const kok = L.kok = d('div', 'ey-kap', O.alan);
        kok.dataset.mod = serbest ? 'serbest' : 'siparis';
        kok.dataset.bolum = n;
        d('div', 'ey-masa', kok);

        const ust = d('div', 'ey-ust', kok), mod = L.modlar = d('div', 'ey-modlar', ust);
        mod.setAttribute('role', 'group'); mod.setAttribute('aria-label', 'Oyun biçimi');
        for (const [ad, s] of [['Sipariş', false], ['Serbest', true]]) {
            const b = dugme('ey-mod' + (s === serbest ? ' secili' : ''), ad, mod, () => { if (s !== O.serbest) gec(s ? M.SERBEST : siparisBolumu()); });
            b.setAttribute('aria-pressed', String(s === serbest));
        }
        L.panelAc = dugme('ey-panelac', serbest ? 'Kutum' : 'Pano', ust, () => panelAc(serbest ? 'kutu' : 'pano'));
        panoKur(ust);

        const sol = d('div', 'ey-sol', kok), sahne = d('div', 'ey-sahne', kok), sag = d('div', 'ey-arac', kok);
        Object.assign(L, { sol, sahne, sag });
        L.kasnak = d('div', 'ey-kasnak', sahne);
        const yk = L.yuzkap = d('div', 'ey-yuzkap', sahne);
        yk.setAttribute('role', 'img');
        L.katman = {};
        for (const k of C.KATMANLAR) { L.katman[k] = d('canvas', 'ey-kat ey-kat-' + k, yk); L.katman[k].setAttribute('aria-hidden', 'true'); }
        L.tebesir = d('canvas', 'ey-kat ey-tebesir', yk); L.tebesir.setAttribute('aria-hidden', 'true');
        L.sira = d('div', 'ey-sira', sahne);
        if (serbest) serbestEkran(); else siparisEkran();
        L.isaret = d('div', 'ey-el', kok); L.isaret.hidden = true; L.isaret.setAttribute('aria-hidden', 'true');
        L.isaretC = d('canvas', '', L.isaret);
        basma(kok);
        boyla();
        if (typeof ResizeObserver !== 'undefined') { O.ro = new ResizeObserver(() => { const o = O; requestAnimationFrame(() => { if (O && O === o) boyla(); }); }); O.ro.observe(kok); if (L.duygu) O.ro.observe(L.duygu); }   // etiket: yazı tipi geç inince ya da geniş çizilince satırı artar
        hepsiniCiz();
        if (!serbest) siparisYaz(true);
        odakla(surer);
        bostaKur();
    }

    // ---------------------------------------------------------------- yerleşim: üç düzen (css sınıfı), yüz sahneyi doldurur
    function boyla() {
        const L = O.el, w = L.kok.clientWidth || 1000, h = L.kok.clientHeight || 600;
        const duzen = h > w * 1.02 ? 'dik' : h < 430 || w < 980 ? 'yatik' : 'genis';
        if (duzen !== O.duzen || !L.kok.classList.contains('b-' + duzen)) {
            for (const k of ['dik', 'yatik', 'genis']) L.kok.classList.toggle('b-' + k, k === duzen);
            O.duzen = duzen;
            if (O.panel && duzen === 'genis') panelKapat();
        }
        const u = duzen === 'genis' ? Math.min(w / 1366, h / 569) : duzen === 'dik' ? Math.min(w / 390, h / 608) : Math.min(w / 844, h / 344);
        L.kok.style.setProperty('--u', Math.max(duzen === 'genis' ? 0.72 : 0.8, Math.min(2.4, u)).toFixed(3));
        L.kok.classList.toggle('dar', w < 350);
        L.kok.classList.toggle('sik', duzen === 'genis' && w < 1200);   // dar geniş ekran: balonun sözü alt satıra iner
        L.kok.classList.toggle('uzun', duzen === 'genis' && w < h * 1.7);   // 4:3 tablet
        L.kok.classList.toggle('kisa', (duzen === 'dik' && h < 470) || (duzen === 'yatik' && h < 256));
        L.kok.style.setProperty('--h', h + 'px');
        const sh = L.sahne.clientHeight || 300, birim = Math.max(0.72, Math.min(2.4, u));
        // genişte kasnağın vidası panonun ceplerine değmesin (büyük ekranda boşluk aynı kalır, kasnak büyür)
        const sw = L.sahne.clientWidth || 300, s = Math.floor(duzen === 'genis' ? Math.min((sw - 54 * birim) / 1.04, sh * 0.97, (sh * 0.515 + 14 * birim) / 0.585) : L.kok.classList.contains('kisa') ? Math.min(sw, sh) : Math.min((sw - 80 * birim) / 1.04, sh));   // yanda sıra noktalarının yeri
        if (duzen === 'genis') kutuDuzen(birim);
        L.kok.style.setProperty('--s', s + 'px');
        const px = Math.round(s * 0.985);
        if (px !== O.px && px > 40) { O.px = px; hepsiniCiz(); }
        if (L.duygu) duyguSig();
    }
    /** Kutum'un 24 yeri: 6x4 ya da 4x6, hangisinde yüzler büyük kalıyorsa */
    function kutuDuzen(u) {
        const L = O.el, w = (L.sol.clientWidth || 378) - 24 * u, h = (L.sol.clientHeight || 430) - 100 * u - 14;
        const alti = Math.min((w - 20) / 6, (h - 12) / 4), dort = Math.min((w - 12) / 4, (h - 20) / 6);
        L.kok.style.setProperty('--kk', dort > alti ? '4' : '6');
        L.kok.style.setProperty('--kg', Math.floor(Math.max(40, alti, dort)) + 'px');
    }
    const suankiYuz = () => (O.serbest ? O.S.yuz : O.T.yuz);

    function yuzCiz() {
        const L = O.el, y = suankiYuz();
        for (const k of C.KATMANLAR) C.katman(L.katman[k], y, k, O.px || 300);
        C.tebesir(L.tebesir, y, O.serbest ? [] : ['brow', 'eyes', 'mouth'].filter((t) => y[t] === null), O.px || 300);
        L.yuzkap.style.setProperty('--gy', ((C.YER[y.shape].goz[1] + 9) / C.ALAN * 100).toFixed(1) + '%');
        L.yuzkap.setAttribute('aria-label', yuzAnlat(y));
    }
    function yuzAnlat(y) {
        const p = ['brow', 'eyes', 'mouth'].map((t) => (y[t] === null ? null : M.ADLAR[t][y[t]])).filter(Boolean);
        for (const i of [y.accessory, y.bas]) if (i) p.push(M.ADLAR.accessory[i]);
        return `${M.ADLAR.shape[y.shape]} ${M.ADLAR.color[y.color].toLocaleLowerCase('tr')} yüz: ${p.join(', ').toLocaleLowerCase('tr')}`;
    }
    function hepsiniCiz() {
        const L = O.el;
        if (!L.kok || !(O.serbest ? O.S : O.T)) return;
        yuzCiz(); seceneklerCiz(); panoCiz(); siraCiz(); koalaCiz();
        C.isaret(L.isaretC, 66);
        if (O.serbest) kutuCiz(); else ornekCiz();
    }
    function koalaCiz(poz) {
        if (poz) O.poz = poz;
        const c = O.el.koala;
        if (c) C.koala(c, O.poz || 'bekle', (c.parentNode && c.parentNode.clientHeight) || 120);
    }

    // ---------------------------------------------------------------- Duygu Panosu: altı cep, içinde çocuğun diktikleri
    function panoKur(ust) {
        const L = O.el, p = L.pano = d('div', 'ey-pano', ust), ic = d('div', 'ey-pano-ic', p);
        panelBasi(ic, 'Duygu Panosu');
        const g = d('div', 'ey-cepler', ic);
        L.cep = {};
        for (let no = 1; no < M.SERBEST; no++) {
            const b = dugme('ey-cep' + (no === O.no ? ' secili' : ''), undefined, g, () => cepAc(no));
            L.cep[no] = { b, yuzler: d('span', 'ey-cep-yuz', b), c: d('canvas', 'ey-cep-kece', b), ad: d('span', 'ey-cep-ad', b, `${no}. ${CEP_AD[no - 1]}`) };
        }
    }
    function panelBasi(ic, ad) {
        const b = d('div', 'ey-panel-bas', ic);
        d('span', 'ey-panel-ad', b, ad);
        const k = dugme('ey-panel-kapat', undefined, b, panelKapat);
        k.setAttribute('aria-label', 'Kapat');
        return b;
    }
    function panoCiz(yalniz) {
        const L = O.el;
        for (const no in L.cep) {
            if (yalniz && Number(no) !== yalniz) continue;
            const c = L.cep[no], v = O.P[no], y = (v.biten.length ? v.biten : v.suren ? v.suren.yuz : []).slice(0, (O.ucuyor && Number(no) === O.no ? O.ucuyor - 1 : 5)), en = c.b.clientWidth || 120, boy = c.b.clientHeight || 90, px = Math.max(26, Math.round(Math.min(boy * 0.52, en * 0.36)));
            bosalt(c.yuzler);
            y.forEach((q) => { const t = d('canvas', '', c.yuzler); C.yuz(t, q, px, true); });
            C.cep(c.c, CEP_RENK[no - 1], en, boy * 0.56);
            c.b.classList.toggle('dolu', M.dolu(O.P, no));
            const n = M.dolu(O.P, no) ? 5 : v.suren ? v.suren.yuz.length : 0;
            c.b.setAttribute('aria-label', `${no}. bölüm, ${CEP_AD[no - 1]}: ${n} yüz dikildi`);
        }
    }
    /** Cebe dokununca o bölüm açılır; dolu cep yeniden oynanır, yeni beşi bitene dek eski yüzler durur */
    function cepAc(no) {
        if (O.bitti) { bekleyen = no; panelKapat(); return; }
        if (no === O.no && !O.serbest) { panelKapat(); return; }
        if (yarim && yarim.no !== no) yarim = null;
        ses('whoosh');
        if (O.cb.onLevelPick) O.cb.onLevelPick(no);
        ekranKur(no);
    }
    function panelAc(ad) {
        const L = O.el;
        O.panel = ad; O.panelAcan = document.activeElement;
        L.kok.dataset.panel = ad;
        ses('tap');
        const p = ad === 'pano' ? L.pano : L.kutu;
        p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', ad === 'pano' ? 'Duygu Panosu' : 'Kutum');
        for (const o of [L.modlar, L.panelAc, L.sahne, L.sag, L.soz, L.yonerge]) if (o) o.inert = true;
        if (ad === 'pano') panoCiz(); else kutuCiz();
        const k = p.querySelector('.ey-panel-kapat'); if (k) k.focus();
    }
    function panelKapat() {
        const L = O.el;
        if (!O.panel) return;
        const p = O.panel === 'pano' ? L.pano : L.kutu;
        O.panel = ''; delete L.kok.dataset.panel;
        p.setAttribute('role', 'group'); p.setAttribute('aria-modal', 'false');
        for (const o of [L.modlar, L.panelAc, L.sahne, L.sag, L.soz, L.yonerge]) if (o) o.inert = false;
        if (L.panelAc) L.panelAc.focus();
    }

    // ---------------------------------------------------------------- Sipariş
    function siparisEkran() {
        const L = O.el, no = O.no, c = O.P[no];
        const durur = yarim && yarim.no === no && (c.suren ? c.suren.tohum === yarim.tohum && c.suren.yuz.length === yarim.sira : yarim.sira === 0);
        if (!durur) {
            const tohum = c.suren ? c.suren.tohum : 1 + Math.floor(Math.random() * 2e9), sira = c.suren ? c.suren.yuz.length : 0;
            yarim = { no, tohum, sira, T: M.tezgah(M.bolumKur(no, tohum)[sira]) };
        }
        O.liste = M.bolumKur(no, yarim.tohum); O.sira = yarim.sira; O.T = yarim.T;

        L.soz = d('div', 'ey-soz ey-siparis', L.sol);
        L.sozResim = d('img', 'ey-olay', L.soz); L.sozResim.alt = ''; L.sozResim.draggable = false;
        L.sozResim.addEventListener('error', () => { L.sozResim.hidden = true; });   // inmeyen resmin kırık simgesi görünmesin; söz yeter
        L.sozMetin = d('p', 'ey-metin', L.soz); L.sozMetin.setAttribute('aria-live', 'polite');
        L.ornek = d('canvas', 'ey-ornek', L.soz);
        try { L.soz.appendChild(OyunOku.dugme(() => O.okunacak || '', 'ey-oku')); } catch (e) { /* ses yok */ }
        const k = d('div', 'ey-koala', L.sol); L.koala = d('canvas', '', k); L.koala.setAttribute('aria-hidden', 'true');
        d('div', 'ey-kutusu', L.sol);

        L.sekmeler = d('div', 'ey-sekmeler', L.sag);
        L.secenekler = d('div', 'ey-secenekler', L.sag);
        L.dik = dugme('ey-dik', '', L.sag, dikBas);
    }
    function siparisYaz(ilk) {
        const L = O.el, T = O.T, s = T.s;
        L.kok.dataset.tohum = yarim.tohum.toString(36); L.kok.dataset.sira = O.sira;
        O.gecis = false; O.sekme = M.eksik(T) || s.sekmeler[0];
        koalaCiz(ilk ? 'goster' : 'bekle');
        bosalt(L.sekmeler);
        L.sekme = {};
        for (const t of s.sekmeler) {
            const b = L.sekme[t] = dugme('ey-sekme', M.SEKME_AD[t], L.sekmeler, () => { ses('tap'); sekmeAc(t); });
            b.setAttribute('aria-pressed', 'false');
        }
        L.sekmeler.classList.toggle('tek', s.sekmeler.length === 1);
        sekmeAc(O.sekme);
        yuzCiz(); siraCiz(); panoCiz(O.no); sozYaz(); anaYaz();
        if (!ilk) oynat(L.yuzkap, [{ transform: 'translateY(18%) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320);
        siparisOku(T, 0);
        cagir();
        const bos = !O.P[O.no].biten.length && !O.P[O.no].suren;
        if (O.no === 1 && O.sira === 0 && bos && T.yuz.mouth === null && !T.yanlis) ogret();
    }
    /** Siparişi okur; önceki bölümün son sözü hâlâ okunuyorsa bitmesini bekler */
    function siparisOku(T, n) {
        if (O.T !== T || O.el.soz.dataset.tur !== 'siparis') return;
        if (n < 40 && konusuyor()) sonra(150, () => siparisOku(T, n + 1)); else oku(O.okunacak);
    }
    /** Boş yerlerin tebeşir çizgisi üç kez yanıp söner, sonra sabit kalır */
    function cagir() { oynat(O.el.tebesir, [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], 1300, { easing: 'ease-in-out', iterations: 3 }); }
    /** Balon: siparişin sözü ya da Koala'nın sözü (tur: 'dogru' | 'yanlis') */
    function sozYaz(metin, tur) {
        const L = O.el, s = O.T.s;
        L.soz.dataset.tur = tur || 'siparis';
        bosalt(L.sozMetin);
        if (metin) { L.sozMetin.textContent = metin; O.okunacak = metin; } else {
            const [olay, ben] = M.cumle(s, O.T.adli);
            d('span', '', L.sozMetin, olay + (ben ? ', ' : '. '));
            d('b', '', L.sozMetin, ben ? ben + '.' : 'Ne hissediyorum?');
            O.okunacak = olay + (ben ? ', ' + ben + '.' : '. Ne hissediyorum?');
            const yol = window.OyunGorsel ? OyunGorsel.yol('harf-tanima', 'k_' + s.olay.resim) : '';
            if (yol && L.sozResim.dataset.yol !== yol) { L.sozResim.hidden = false; L.sozResim.dataset.yol = yol; L.sozResim.src = yol; }
        }
        ornekCiz();
    }
    function ornekCiz() {
        const L = O.el, T = O.T, var_ = T.ornek && L.soz.dataset.tur !== 'dogru';
        L.ornek.hidden = !var_;
        if (var_) { C.yuz(L.ornek, M.ornekYuz(T.s), L.ornek.clientWidth || 48); L.ornek.setAttribute('role', 'img'); L.ornek.setAttribute('aria-label', 'Örnek: ' + M.DUYGU[T.s.duygu].ad.toLocaleLowerCase('tr') + ' yüz'); }
    }
    function sekmeAc(t) {
        const L = O.el, s = O.T.s;
        O.sekme = t;
        for (const k in L.sekme) { L.sekme[k].classList.toggle('secili', k === t); L.sekme[k].setAttribute('aria-pressed', String(k === t)); }
        bosalt(L.secenekler); kapAd(M.SEKME_AD[t]);
        L.secenekler.classList.toggle('iki', s.secenek[t].length === 2);
        L.secenek = s.secenek[t].map((i) => {
            const b = dugme('ey-parca', undefined, L.secenekler, () => parcaSec(t, i, b));
            b.dataset.parca = `${t}-${i}`;
            b.style.setProperty('--renk', M.COLORS[s.color]);
            const yok = !i && t === 'accessory';
            b.classList.toggle('yok', yok); b.setAttribute('aria-label', yok ? 'Yanak yok' : M.ADLAR[t][i]);
            return { b, i, c: d('canvas', '', b) };
        });
        seceneklerCiz(); secenekDurum();
    }
    function seceneklerCiz() {
        const L = O.el;
        if (!L.secenek) return;
        const t = O.sekme;
        for (const { b, c, i } of L.secenek) { const w = (b.clientWidth || 80) * 0.84, h = (b.clientHeight || 80) * 0.84; C.parca(c, t, i, Math.max(20, w), Math.max(20, h), suankiYuz().color); }
    }
    function secenekDurum() {
        const L = O.el, T = O.T, t = O.sekme;
        for (const { b, i } of L.secenek) {
            const secili = T.yuz[t] === i;
            b.classList.toggle('secili', secili); b.setAttribute('aria-pressed', String(secili));
            b.disabled = T.bitti || T.sonuk[t].has(i);
            b.classList.toggle('sonuk', T.sonuk[t].has(i)); b.classList.toggle('parlak', !T.bitti && T.parlak[t] === i && !secili);
        }
        for (const k in L.sekme) { L.sekme[k].classList.toggle('dolu', T.yuz[k] !== null); L.sekme[k].classList.toggle('eksik', T.yuz[k] === null); }
    }
    function anaYaz() {
        const e = M.eksik(O.T), b = O.el.dik;
        b.textContent = O.gecis ? 'Sıradaki' : e ? M.SEC[e] : 'Dik';
        b.classList.toggle('hazir', !e && !O.gecis); b.classList.toggle('sirada', O.gecis);
        b.disabled = O.bitti; b.setAttribute('aria-disabled', String(ikinciBasis()));
    }
    const ikinciBasis = () => simdi() - O.dikAn < CIFT;
    function parcaSec(t, i, b) {
        if (!M.sec(O.T, t, i)) return;
        ses('pop');
        if (O.el.soz.dataset.tur !== 'siparis') { sozYaz(); koalaCiz('bekle'); }
        yuzCiz(); secenekDurum(); anaYaz();
        parcaTak(t, b);
    }
    /** Yeni parça yüze oturur: seçildiği düğmeden gelip hafifçe bastırılır */
    function parcaTak(t, b) {
        const c = O.el.katman[C.KATMAN[t]], k = c.getBoundingClientRect(), p = b && b.getBoundingClientRect();
        if (!p || !k.width) return;
        const x = (p.left + p.width / 2 - k.left - k.width / 2) * 0.35, y = (p.top + p.height / 2 - k.top - k.height / 2) * 0.35;
        oynat(c, [{ transform: `translate(${x}px, ${y}px) scale(1.12)`, opacity: 0.2 }, { transform: 'translate(0, 0) scale(1.05)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 260);
    }

    function dikBas() {
        if (O.bitti || ikinciBasis()) return;
        if (O.gecis) { siradaki(); return; }
        const e = M.eksik(O.T);
        if (e) {
            ses('tap');
            if (e !== O.sekme) sekmeAc(e);
            odakla();
            oynat(O.el.secenekler, [{ transform: 'none' }, { transform: 'scale(1.05)' }, { transform: 'none' }], 260);
            return;
        }
        const once = { ...O.T.yuz }, k = M.dik(O.T);
        if (!k) return;
        O.dikAn = simdi(); sonra(CIFT + 20, anaYaz);
        if (k.dogru) dogru(k); else yanlis(k, once);
    }
    function dogru(k) {
        const r = M.panoIsle(O.P, O.no, yarim.tohum, k.yuz, k.puan);
        panoKaydet();                                                 // dikildiği an: hemen çıkan çocuk yitirmez
        O.gecis = true; O.ucuyor = r.yildiz ? 5 : O.P[O.no].suren.yuz.length; O.bitti = !!r.yildiz;
        yarim = null;
        try { O.cb.onCorrect(); } catch (e) { /* skor yok */ }
        const metin = r.yildiz ? k.kisa : k.metin;                    // beşincide motor 2 sn sonra yeni bölümü açar: kısa söz
        koalaCiz('sevin'); sozYaz(metin, 'dogru'); oku(metin);
        secenekDurum(); anaYaz(); canlan(k.duygu);
        if (r.yildiz) { sonra(1150, zipla); try { O.cb.onComplete(r.yildiz); } catch (e) { /* motor yok */ } } else okununca(metin, M.DUYGU[k.duygu].isaret);
    }
    /** Söz okununca (sesli ya da sessiz) yüz cebine zıplar, sıradaki sipariş gelir. Yüz o zamana dek kasnakta durur, sözü edilen parçalar
        sırayla kıpırdar: okumayan çocuk da nereye bakılacağını görür */
    function okununca(metin, isaret) {
        isaret.forEach((t, i) => sonra(1900 + i * 1500, () => oynat(O.el.katman[t === 'accessory' ? 'yanak' : C.KATMAN[t]], [{ transform: 'none' }, { transform: 'translateY(-3.5%)' }, { transform: 'none' }], 480, { easing: 'ease-in-out', iterations: 2 })));
        const bas = simdi(), sure = Math.max(OKUMA, SOZCUK * metin.split(' ').length) - 900;
        const bak = () => {
            const g = simdi() - bas;
            if (g < sure || O.panel || document.hidden || (g < SES_EN && konusuyor())) { sonra(200, bak); return; }
            zipla(); sonra(900, siradaki);
        };
        sonra(200, bak);
    }
    /** Yüz canlanır: her duygunun kendi hareketi (css .his-*) */
    function canlan(duygu) {
        const L = O.el;
        L.yuzkap.classList.add('canli', 'his-' + duygu);
        try { const r = L.yuzkap.getBoundingClientRect(); if (!azHareket() && r.width) Particles.sparkle(r.left + r.width / 2, r.top + r.height * 0.3, 14); } catch (e) { /* süs */ }
    }
    /** Biten yüz küçülüp panodaki cebine (dar ekranda yandaki yerine) zıplar */
    function zipla() {
        const L = O.el, no = O.no;
        if (!O.ucuyor) return;
        const n = O.ucuyor, genis = O.duzen === 'genis', hedef = genis ? L.cep[no].b : L.sira.children[n - 1], bitir = () => { if (!O || O.ucuyor !== n) return; O.ucuyor = 0; panoCiz(no); siraCiz(); ses('pop'); oynat(hedef, [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 240); };
        const a = L.yuzkap.getBoundingClientRect(), b = hedef && hedef.getBoundingClientRect();
        if (azHareket() || !b || !b.width || !L.yuzkap.animate) { bitir(); return; }
        const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height * 0.35 - a.top - a.height / 2, k = Math.max(0.1, (genis ? b.height * 0.5 : b.height) / a.height);
        ses('whoosh');
        oynat(L.yuzkap, [{ transform: 'none' }, { transform: `translate(${x * 0.45}px, ${y * 0.45 - a.height * 0.16}px) scale(${(1 + k) / 2}) rotate(${x > 0 ? 8 : -8}deg)`, offset: 0.5 }, { transform: `translate(${x}px, ${y}px) scale(${k})` }], 620, { easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'forwards' });
        sonra(620, bitir);
    }
    function siradaki() {
        if (!O.gecis || O.bitti) return;
        O.zaman.forEach((z) => clearTimeout(z)); O.zaman.clear();
        sus();
        O.ucuyor = 0; O.sonIs = simdi();
        const L = O.el, i = O.sira + 1;
        L.yuzkap.className = 'ey-yuzkap';
        if (L.yuzkap.getAnimations) L.yuzkap.getAnimations().forEach((a) => a.cancel());
        O.sira = i; O.T = M.tezgah(O.liste[i]);
        yarim = { no: O.no, tohum: O.P[O.no].suren.tohum, sira: i, T: O.T };
        siparisYaz(false); odakla(true); bostaKur();
    }
    function yanlis(k, once) {
        const L = O.el;
        try { O.cb.onWrong(); } catch (e) { /* skor yok */ }
        koalaCiz('dusun');
        for (const t of k.uymayan) sok(t, once);
        yuzCiz(); sozYaz(k.metin, 'yanlis'); oku(k.metin);
        sekmeAc(k.uymayan[0]); odakla(); anaYaz();
        oynat(L.yuzkap, [{ transform: 'none' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'none' }], 300);
    }
    /** Uymayan parça sökülüp masaya düşer */
    function sok(t, once) {
        const L = O.el;
        if (azHareket() || !L.yuzkap.animate) return;
        const c = d('canvas', 'ey-kat ey-soken', L.yuzkap);
        C.katman(c, once, C.KATMAN[t], O.px || 300);
        const a = oynat(c, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-4%) rotate(-5deg)', opacity: 1, offset: 0.25 }, { transform: 'translateY(46%) rotate(14deg)', opacity: 0 }], 560);
        if (a) a.onfinish = () => c.remove(); else c.remove();
    }
    /** Bu bölümde dikilenler (Serbest'te: bu girişte yapılan dört yüz) */
    function siraCiz() {
        const L = O.el, n = O.serbest ? M.HEDEF : M.SIPARIS, v = O.serbest ? O.yeniler : O.gecis && !O.P[O.no].suren ? O.P[O.no].biten : O.P[O.no].suren ? O.P[O.no].suren.yuz : [];
        if (L.sira.children.length !== n) { bosalt(L.sira); for (let i = 0; i < n; i++) d('span', 'ey-yer', L.sira); }
        for (let i = 0; i < n; i++) {
            const y = v[i] && !(O.ucuyor && i >= O.ucuyor - 1) ? v[i] : null, k = L.sira.children[i];
            bosalt(k); k.classList.toggle('dolu', !!y); k.classList.toggle('simdi', !y && i === (O.serbest ? O.yeniler.length : O.sira));
            if (y) C.yuz(d('canvas', '', k), y, k.clientWidth || 32);
        }
    }

    // ---------------------------------------------------------------- öğretme ve boşta ipucu
    function dokunuldu() {
        if (!O) return;
        O.sonIs = simdi();
        if (O.ogretme) { O.ogretme.forEach(iptal); O.ogretme = null; }
        isaretGizle();
        if (O.ipucu) { O.ipucu = false; O.el.kok.classList.remove('ipucu'); }
    }
    function isaretGizle() { const e = O.el.isaret; if (e && !e.hidden) { e.hidden = true; e.classList.remove('bas'); } }
    function isaretKoy(oge, bas) {
        const L = O.el, e = L.isaret, k = L.kok.getBoundingClientRect(), r = oge.getBoundingClientRect();
        if (!r.width) return;
        e.hidden = false; e.classList.toggle('bas', !!bas);
        e.style.transform = `translate(${r.left - k.left + r.width * 0.56}px, ${r.top - k.top + r.height * 0.5}px)`;
    }
    /** İlk sipariş: el doğru ağzı yüze götürür, sonra "Dik"i gösterir; çocuk dokunursa bırakır */
    function ogret() {
        const L = O.el, i = M.ornekYuz(O.T.s).mouth, s = L.secenek.find((x) => x.i === i);
        if (!s) return;
        O.ogretme = [
            sonra(1500, () => isaretKoy(s.b, true)),
            sonra(2500, () => { s.b.classList.add('basili'); isaretKoy(L.yuzkap, false); }),
            sonra(3200, () => { s.b.classList.remove('basili'); parcaSec('mouth', i, s.b); }),
            sonra(3700, () => isaretKoy(L.dik, true)),
        ];
    }
    function bostaKur() {
        sonra(1000, () => {
            if (!O.gecis && !O.bitti && !O.panel && !O.ogretme && !O.ipucu && simdi() - O.sonIs > BOSTA && !document.hidden) ipucuVer();
            yasat();
            bostaKur();
        });
    }
    /** Duran ekran da canlı: yüz ara ara göz kırpar, Koala ara ara nefes alır. Sürekli dönen hareket yok: her karede bütün sahneyi boyatıp pili yiyordu */
    function yasat() {
        if (azHareket() || document.hidden) return;
        const L = O.el, n = O.nabiz = (O.nabiz || 0) + 1;
        if (n % 4 === 1 && !O.gecis) oynat(L.katman.goz, [{ transform: 'none' }, { transform: 'scaleY(.12)' }, { transform: 'none' }], 190);
        if (n % 6 === 3 && !O.serbest) oynat(L.koala, [{ transform: 'none' }, { transform: 'scale(1.014, .98)' }, { transform: 'none' }], 1500, { easing: 'ease-in-out' });
    }
    function ipucuVer() {
        const L = O.el;
        O.ipucu = true; L.kok.classList.add('ipucu');
        if (O.serbest) return;
        cagir();
        const e = M.eksik(O.T);
        if (!e) isaretKoy(L.dik, true); else if (e !== O.sekme) isaretKoy(L.sekme[e], true);
    }

    // ---------------------------------------------------------------- Serbest
    function serbestEkran() {
        const L = O.el;
        O.S = O.S || M.serbestKur(kutuOku());
        O.yeniler = O.yeniler || [];
        O.sekme = O.sekme && SEKMELER.some(([k]) => k === O.sekme) ? O.sekme : 'shape';
        O.secili = -1;
        L.yonerge = d('div', 'game-instruction ey-yonerge', L.kok);
        L.duygu = d('div', 'ey-duygu', L.sahne); L.duygu.setAttribute('aria-live', 'polite');

        L.kutu = d('div', 'ey-kutu', L.sol);
        const ic = d('div', 'ey-kutu-ic', L.kutu);
        L.kutuBas = panelBasi(ic, 'Kutum');
        L.koleksiyon = d('div', 'ey-collection', ic);
        L.kutuIs = d('div', 'ey-kutu-is', ic);

        L.sekmeler = d('div', 'ey-tabs', L.sag);
        L.sekme = {};
        for (const [k, ad] of SEKMELER) L.sekme[k] = dugme('ey-tab', ad, L.sekmeler, () => { ses('tap'); serbestSekme(k); });
        L.secenekler = d('div', 'ey-options', L.sag);
        const is = d('div', 'ey-actions', L.sag);
        L.ekle = dugme('ey-btn ey-btn-add', 'Koleksiyona Ekle', is, ekle);
        const yan = (sinif, ad, fn) => { const b = dugme('ey-btn ' + sinif, undefined, is, fn); b.setAttribute('aria-label', ad); d('i', '', b); d('span', '', b, ad); return b; };
        yan('ey-btn-surprise', 'Sürpriz', () => { ses('whoosh'); O.S.surpriz(Math.random); serbestDegisti('hepsi'); });
        yan('ey-btn-reset', 'Sıfırla', () => { ses('tap'); O.S.sifirla(); serbestDegisti('hepsi'); });
        L.geri = yan('ey-btn-undo', 'Geri al', geriAl);
        serbestSekme(O.sekme); yonergeYaz(); duyguYaz(); geriDurum();
    }
    function serbestSekme(k) {
        const L = O.el;
        O.sekme = k;
        for (const t in L.sekme) { L.sekme[t].classList.toggle('active', t === k); L.sekme[t].setAttribute('aria-pressed', String(t === k)); }
        bosalt(L.secenekler); kapAd(SEKMELER.find(([t]) => t === k)[1]);
        L.secenekler.dataset.tur = k;
        L.secenek = M.ADLAR[k].map((ad, i) => {
            const b = dugme('ey-option' + (k === 'color' ? ' ey-color' : ''), undefined, L.secenekler, () => {
                ses('pop'); O.S.sec(k, i); serbestDegisti(k, b);
            });
            b.setAttribute('aria-label', ad);
            const c = d('canvas', '', b);
            if (!i && (k === 'brow' || k === 'accessory')) b.classList.add('yok');
            return { b, i, c };
        });
        seceneklerCiz(); serbestDurum();
    }
    function serbestDurum() {
        const y = O.S.yuz, t = O.sekme;
        for (const { b, i } of O.el.secenek) {
            const v = t === 'accessory' ? M.takili(y, i) : y[t] === i;
            b.classList.toggle('active', v); b.setAttribute('aria-pressed', String(v)); b.style.setProperty('--renk', M.COLORS[y.color]);
        }
    }
    function serbestDegisti(tur, b) {
        const L = O.el;
        yuzCiz(); serbestDurum(); duyguYaz(); geriDurum();
        if (tur === 'color' || tur === 'hepsi') seceneklerCiz();
        if (tur === 'hepsi') oynat(L.yuzkap, [{ transform: 'scale(.94) rotate(-2deg)' }, { transform: 'scale(1.02)', offset: 0.6 }, { transform: 'none' }], 260); else if (C.KATMAN[tur] && C.KATMAN[tur] !== 'govde') parcaTak(tur, b);
        L.ekle.textContent = O.S.duzelt >= 0 ? 'Düzeltmeyi kaydet' : 'Koleksiyona Ekle';
    }
    const geriDurum = () => { O.el.geri.disabled = !O.S.geri.length; };
    function yonergeYaz() { O.el.yonerge.textContent = O.S.yonerge(); }
    function duyguYaz() {
        const o = M.oku(O.S.yuz), e = O.el.duygu, k = o.d ? -1 : o.metin.indexOf(':');
        e.textContent = o.d ? o.ad : k > 0 ? o.metin.slice(0, k) : o.metin;
        if (k > 0) d('span', '', e, o.metin.slice(k));
        e.classList.toggle('karisik', !o.d);
        duyguSig();
    }
    /** Etiket sahneye sığmıyorsa yalnız "Karışık" kalır */
    function duyguSig() { const e = O.el.duygu; e.classList.remove('kisalt'); e.classList.toggle('kisalt', e.offsetTop + e.offsetHeight + 4 > O.el.sahne.clientHeight); }
    function geriAl() {
        const t = O.S.geriAl();
        if (t === 'dolu') { ses('tap'); soyle(`Kutun dolu: ${M.EN_COK} yüz. Önce birini sil!`); return; }
        ses('whoosh');
        if (t === 'sil') { kutuYaz(); O.secili = -1; kutuCiz(); }
        serbestDegisti('hepsi');
    }
    function ekle() {
        const S = O.S, r = S.ekle(simdi());
        if (r.tur === 'cift') return;
        if (r.tur === 'engel') { ses('tap'); soyle(r.soz); return; }
        kutuYaz(); ses('success');
        if (r.tur === 'eklendi' || r.tur === 'bitti') kutuyaZipla(S.koleksiyon.length - 1);
        if (r.yeni) O.yeniler.push({ ...S.yuz });
        O.secili = -1;
        kutuCiz(); siraCiz(); yonergeYaz(); serbestDegisti('');
        if (r.soz) soyle(r.soz);
        if (r.tur !== 'bitti') return;
        const y = r.yildiz;
        if (M.panoDolu(O.P)) { O.bitti = true; try { O.cb.onComplete(y); } catch (e) { /* motor yok */ } O.bitti = false; return; }   // pano da doluysa oyun biter; pencere açılana dek oynanabilir
        try { O.cb.onLevelRepeat(y); } catch (e) { /* motor yok */ }
        ses('star'); soyle('Dört yeni yüz yaptın! Hepsi kutunda. İstersen dört yüz daha yap.');
        sonra(1800, () => { S.yeniTur(); O.yeniler = []; yonergeYaz(); siraCiz(); });
    }
    function kutuyaZipla() {
        const L = O.el, a = L.yuzkap.getBoundingClientRect(), hedef = O.duzen === 'genis' ? L.koleksiyon : L.panelAc, b = hedef.getBoundingClientRect();
        if (azHareket() || !a.width || !b.width || !L.yuzkap.animate) return;
        const c = d('canvas', 'ey-kat ey-soken', L.yuzkap);
        C.yuz(c, O.S.yuz, O.px || 300);
        const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
        const an = oynat(c, [{ transform: 'none', opacity: 1 }, { transform: `translate(${x}px, ${y}px) scale(.12)`, opacity: 0.6 }], 480, { easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
        if (an) an.onfinish = () => c.remove(); else c.remove();
    }

    // Kutum: yüze dokununca Düzelt ve Sil
    function kutuCiz() {
        const L = O.el, S = O.S;
        L.panelAc.textContent = `Kutum (${S.koleksiyon.length})`;
        L.kutuBas.firstChild.textContent = `Kutum: ${S.koleksiyon.length} / ${M.EN_COK}`;
        bosalt(L.koleksiyon);
        if (!S.koleksiyon.length) d('div', 'ey-coll-empty', L.koleksiyon, 'Henüz yüz eklemedin. Bir yüz yapıp "Koleksiyona Ekle"ye bas!');
        S.koleksiyon.forEach((y, i) => {
            const b = dugme('ey-coll-item' + (i === O.secili ? ' secili' : ''), undefined, L.koleksiyon, () => { ses('tap'); O.secili = O.secili === i ? -1 : i; kutuSec(); });
            b.setAttribute('aria-label', `${i + 1}. yüz: ${yuzAnlat(y)}`);
            C.yuz(d('canvas', '', b), y, Math.max(40, Math.round((b.clientWidth || 56) * 0.96)));
        });
        for (let i = S.koleksiyon.length; i < M.EN_COK; i++) d('span', 'ey-coll-bos', L.koleksiyon);
        kutuSec();
    }
    function kutuSec() {
        const L = O.el, S = O.S, i = O.secili;
        L.koleksiyon.querySelectorAll('.ey-coll-item').forEach((b, j) => { b.classList.toggle('secili', j === i); b.setAttribute('aria-pressed', String(j === i)); });
        bosalt(L.kutuIs);
        if (i < 0 || !S.koleksiyon[i]) { if (S.koleksiyon.length) d('span', 'ey-kutu-soz', L.kutuIs, 'Düzeltmek ya da silmek için yüze dokun.'); return; }
        dugme('ey-coll-edit', 'Düzelt', L.kutuIs, () => { S.duzeltAc(i); O.secili = -1; panelKapat(); kutuSec(); serbestDegisti('hepsi'); ses('pop'); });
        const s = dugme('ey-coll-del', 'Sil', L.kutuIs, () => { S.sil(i); kutuYaz(); ses('pop'); O.secili = -1; kutuCiz(); geriDurum(); serbestDegisti(''); const k = L.koleksiyon.querySelectorAll('.ey-coll-item')[Math.max(0, i - 1)] || L.ekle; if (k) k.focus(); });
        s.setAttribute('aria-label', 'Bu yüzü kutudan sil');
    }

    return { id, levels, init, destroy };
})();
