/* ============================================
   OYUN: Tuval — Zıp'ın Piksel Atölyesi (çizim aracı)
   --------------------------------------------
   Kurallar js/games/tuval-motor.js (DOM'suz), veri tuval-veri.js, çizim yüzeyi tuval-kagit.js, hazır resimler tuval-damgalar.js (üretilir).
   Bu dosya: düğmeler, renkler, paneller, albüm, indirme, Zıp.
   İki görünüm: Kolay (kalem, silgi, kova, damga) ve Usta (bütün araçlar, katlar, kareler). Yerleşim yerlestir() içinde hesaplanır:
     pc (sol araçlar, sağ panel) · dik (kâğıt tam en, altında renkler ve araçlar) · yatay (kâğıt solda, düğmeler sağda).
   Kayıt: tuval_cizimler (albüm, en çok 24 çizim), tuval_ayar (görünüm, renk, takım). Her değişiklik kendiliğinden saklanır.
     Resimler yalnız bu cihazdadır ve ortak bilgisayar için yeni girişte silinir (js/auth.js cizimleriDevral). Saklanamayan resim sorulmadan atılmaz (birakinca).
   Dışarıdan resim yükleme, resim arama, paylaşma YOK. "Gönder" yalnız TuvalGonder varsa görünür (tuval-gonder.js).
   ============================================ */

/* global TuvalMotor, TuvalVeri, TuvalKagit, TuvalDamgalar, OyunGorsel, Dialog, Auth */

const Tuval = (() => {
    const id = 'tuval';
    const levels = [{}];
    const AYAR = 'tuval_ayar', IKON = 'assets/images/oyun/tuval/';
    const KAYIT_MS = 500, SON_DAMGA = 8, SIL_BEKLE = 450;
    const RESIM_ARA = 5200;                                // inmeyen resim en çok bu aralıkla yeniden istenir (ms)
    const CIFT_MS = 350, CIFT_PAY = 24;                    // hızlı ikinci dokunuş: süresi ve uzaklığı (px)

    const ARACLAR = [   // sıra = Usta görünümünde sütun sırası. tus: klavye kısayolu
        { id: 'kalem', ad: 'Kalem', tus: 'k' }, { id: 'silgi', ad: 'Silgi', tus: 's' }, { id: 'kova', ad: 'Kova', tus: 'b' }, { id: 'damga', ad: 'Damga', tus: 'd' },
        { id: 'cizgi', ad: 'Çizgi', tus: 'c' }, { id: 'dikdortgen', ad: 'Kutu', tus: 'r' }, { id: 'daire', ad: 'Daire', tus: 'o' }, { id: 'tasi', ad: 'Taşı', tus: 't' },
        { id: 'renkal', ad: 'Renk al', tus: 'a' }, { id: 'isik', ad: 'Işık', tus: 'i' }, { id: 'dama', ad: 'Dama', tus: 'm' }, { id: 'sprey', ad: 'Sprey', tus: 'p' },
        { id: 'gecis', ad: 'Geçiş', tus: 'g' }, { id: 'kenar', ad: 'Kenar', tus: 'e' }, { id: 'yazi', ad: 'Yazı', tus: 'y' }, { id: 'el', ad: 'El', tus: 'h' },
    ];
    const KOLAY = ['kalem', 'silgi', 'kova', 'damga'];
    const BOYLU = ['kalem', 'silgi', 'cizgi', 'dikdortgen', 'daire', 'isik', 'dama', 'sprey'];
    const AYNALI = BOYLU.concat('kova', 'damga', 'yazi');
    const IPUCU = {
        kova: 'Boyamak istediğin yere dokun', renkal: 'Resimden bir renge dokun', tasi: 'Bir parçaya dokun ya da çevresini çiz',
        kenar: 'Dokun, çevresine çizgi gelsin', el: 'Kâğıdı sürükle', gecis: 'İki renk seç, kâğıtta sürükle',
    };
    const BOY_AD = { 16: 'Çok iri', 24: 'İri', 32: 'Orta', 48: 'İnce', 64: 'Çok ince' };

    const M = TuvalMotor, BEYAZ = M.renk('#ffffff');
    let kok = null, K = null, T = null, D = null, album = null, el = {}, temizlik = [], zamanlar = {}, cizimId = null, kirli = false;
    let duzen = '', acikPanel = null, oyna = null, onizle = null, damga = null, soruldu = {}, zip = null, saklanmadi = '', ipucu = null, sprey = null;

    // ---- Küçük yardımcılar ----
    function h(etiket, ozellik, ...cocuk) {
        const e = document.createElement(etiket);
        for (const k in ozellik || {}) {
            const v = ozellik[k];
            if (v === undefined || v === null || v === false) continue;
            if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'tik') e.addEventListener('click', v); else e.setAttribute(k, v === true ? '' : v);
        }
        e.append(...cocuk.flat().filter((c) => c !== null && c !== undefined && c !== false));
        return e;
    }
    const ikon = (ad) => h('img', { src: IKON + ad + '.svg', alt: '', draggable: 'false', class: 'tv-ikon tv-ikon-' + ad });
    /** Düğme: yazi görünür, ad ekran okuyucuya ve ipucu balonuna (yazı yoksa) */
    function dugme(ik, ad, tik, o) {
        o = o || {};
        const b = h('button', { type: 'button', class: 'tv-dugme ' + (o.sinif || ''), 'aria-label': ad, title: o.yazi ? null : ad, tik }, ik && ikon(ik), o.yazi && h('span', { text: o.yazi }));
        if (o.basili !== undefined) b.setAttribute('aria-pressed', String(!!o.basili));
        return b;
    }
    const ses = (ad) => AudioManager.play(ad);
    /** Açık pencere üst katmandadır, sayfanın bildirimi altında kalır: o zaman pencerenin içindeki bildirim konuşur */
    function bildir(m) {
        const b = el.pencere && el.pencere.querySelector('.tv-bildirim');
        if (!b) { if (window.HubToast) window.HubToast.show(m); return; }
        b.replaceChildren(h('span', { text: m }));
        sonra('bildirim', () => b.replaceChildren(), 3200);
    }
    function dinle(hedef, tur, f, ayar) { hedef.addEventListener(tur, f, ayar); temizlik.push(() => hedef.removeEventListener(tur, f, ayar)); }
    function sonra(ad, f, ms) { clearTimeout(zamanlar[ad]); zamanlar[ad] = setTimeout(f, ms); }
    const azHareket = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const basili = (b, v) => { if (b) b.setAttribute('aria-pressed', String(!!v)); };

    // ---- Ayarlar ----
    function ayarOku() {
        let o = {};
        try { o = JSON.parse(localStorage.getItem(AYAR)) || {}; } catch (e) { /* bozuk ya da kapalı: varsayılanlar */ }
        const renk = (r, v) => (/^#[0-9a-f]{6}$/.test(r) ? r : v);
        return {
            usta: o.usta === true, izgara: o.izgara !== false, sogan: o.sogan !== false, palet: TuvalVeri.PALETLER[o.palet] ? o.palet : 0,
            renk: renk(o.renk, '#e8332c'), renk2: renk(o.renk2, '#ffd21f'), son: Array.isArray(o.son) ? o.son.filter((r) => renk(r)).slice(0, 6) : [],
            damga: Array.isArray(o.damga) ? o.damga.filter((d) => typeof d === 'string').slice(0, SON_DAMGA) : [],
            ton: o.ton >= 0 && o.ton <= 360 ? o.ton : 200, acik: o.acik >= 0 && o.acik <= 100 ? o.acik : 50,
            arac: 'kalem', ozel: 'cizgi', boy: 1, dolu: false, koyu: false, ayna: 0, hedef: 1,
        };
    }
    function ayarYaz() {
        const { usta, izgara, sogan, palet, renk, renk2, son, damga: sonDamga, ton, acik } = D;
        try { localStorage.setItem(AYAR, JSON.stringify({ usta, izgara, sogan, palet, renk, renk2, son, damga: sonDamga, ton, acik })); } catch (e) { /* kota: ayar saklanmaz, çizim sürer */ }
    }

    // ---- Kayıt ----
    const SAKLANMADI = {   // resim albüme giremedi: neden ve ne yapmalı
        dolu: 'Albümün dolu. Bu resmi saklamak için eski bir resmi sil.', yer: 'Bu cihazda yer kalmadı. Eski bir resmi silersen bu da saklanır.',
        kapali: 'Bu cihaz resimleri saklamıyor. Bitince resmini indir.',
    };
    /** Saklanamadıysa indir düğmesinde ünlem durur (bildirim bir kez çıkar, kaçırılabilir) */
    function saklaDurumu(hata) { if (hata && hata !== saklanmadi) bildir(SAKLANMADI[hata]); saklanmadi = hata || ''; el.indirD.classList.toggle('uyarili', !!saklanmadi); }
    function kaydet() {
        clearTimeout(zamanlar.kayit);
        if (!kirli || !T || T.acikMi()) return;
        const r = album.kaydet(cizimId, T.b);              // boş resim albüme girmez: kaydı varsa kalkar, r.id boş gelir
        if (!r.hata) { cizimId = r.id; kirli = false; }
        saklaDurumu(r.hata);
    }
    /** Sayfa gizleniyor ya da kapanıyor: elde tutulan damga yapışmış gibi saklanır (yenilenince kaybolmasın), dönünce elde durur */
    function yedekle() {
        K.birakHepsi();
        if (!K.kutu) { kaydet(); return; }
        const r = album.kaydet(cizimId, T.kutulu(K.kutuIzleri(), K.kutu.yazi));
        if (r.id) { cizimId = r.id; kirli = true; }        // asıl hâli kutu bırakılınca yazılır
    }
    /** Kâğıttaki resmin yerine başkası gelmeden önce: resim saklanamıyorsa sormadan atılmaz */
    function birakinca(devam) {
        kutuYapistir(); kaydet();
        if (!kirli || T.bos()) { pencereKapat(); devam(); return; }
        const c = kucukResim(T.duz()); c.className = 'tv-kucuk tv-hazir-resim';
        zipOyna('dusun', 3000);
        pencere('Bu resim saklanamadı', h('div', { class: 'tv-hazir tv-saklanmadi' }, h('div', { class: 'tv-hazir-sahne' }, c, zipResim('dusun_0', 104)), h('div', { class: 'tv-sutun' },
            h('p', { text: 'Başka bir resim açarsan bu kaybolur. Önce indir!' }),
            dugme('indir', 'İndir, sonra aç', birKez(() => { if (T.b.kareler.length > 1) indirGif(T, false); else indirPng(T, false); pencereKapat(); devam(); }), { yazi: 'İndir, sonra aç', sinif: 'tv-yesil tv-buyuk' }),
            dugme('geri', 'Resmime dön', () => { ses('tap'); pencereKapat(); }, { yazi: 'Resmime dön' }),
            dugme('sil', 'İndirmeden aç', () => { pencereKapat(); devam(); }, { yazi: 'İndirmeden aç', sinif: 'tv-sessiz' }))), { sinif: 'tv-kart-orta' });
    }
    /** Çizim değişti: ekran, düğmeler, küçük resimler; biraz sonra kayıt */
    function degisti(yapi) {
        kirli = true;
        K.kirlet();
        dugmeDurumu();
        if (yapi) { kareCiz(); katCiz(); } else kucukTazele();
        sonra('kayit', kaydet, KAYIT_MS);
    }
    function cizimAc(belge, kimlik) {
        kutuVazgec(); oynatDur(); ipucuBitir();
        T = M.ac(belge); cizimId = kimlik || null; kirli = false; saklaDurumu('');
        if (belge.cizgi) { D.arac = 'kova'; }
        K.sigdir(); aracCiz(); secenekCiz(); dugmeDurumu(); kareCiz(); katCiz(); damgaIzgara();
    }

    // ---- Renk ----
    function renkSec(r, tutma) {
        if (D.arac === 'gecis' && D.hedef === 2) D.renk2 = r; else D.renk = r;
        if (D.arac === 'silgi' || D.arac === 'el') aracSec('kalem', true);
        if (!tutma) ses('tap');
        renkIsaretle(); ayarYaz();
        if (D.arac === 'gecis') secenekCiz();
    }
    function renkKullan(r) {                                // boyamada kullanılan renk "son renkler"e girer
        if (D.son[0] === r) return;
        D.son = [r].concat(D.son.filter((q) => q !== r)).slice(0, 6);
        sonRenkCiz(); ayarYaz();
    }
    const secili = () => (D.arac === 'gecis' && D.hedef === 2 ? D.renk2 : D.renk);
    function renkKutu(r) { return h('button', { type: 'button', class: 'tv-renk-kutu' + (r === '#ffffff' ? ' beyaz' : ''), style: '--c:' + r, 'data-renk': r, 'aria-label': 'Renk ' + r, 'aria-pressed': 'false', tik: () => renkSec(r) }); }
    function renkIsaretle() {
        const s = secili();
        kok.style.setProperty('--secili', s);
        kok.querySelectorAll('[data-renk]').forEach((b) => basili(b, b.dataset.renk === s && D.arac !== 'silgi'));
    }
    function takimDegis(y) { D.palet = (D.palet + y + TuvalVeri.PALETLER.length) % TuvalVeri.PALETLER.length; ses('flip'); ayarYaz(); renkCiz(); }
    const takimSatiri = () => h('div', { class: 'tv-takim' },
        dugme('sol', 'Önceki renk takımı', () => takimDegis(-1)), h('b', { class: 'tv-takim-ad', text: TuvalVeri.PALETLER[D.palet].ad }), dugme('sag', 'Sonraki renk takımı', () => takimDegis(1)));

    /** Her zaman görünen renkler (telefonda sığdığı kadar + "bütün renkler" düğmesi) */
    function renkCiz() {
        const L = TuvalVeri.PALETLER[D.palet].renk, adet = duzen === 'pc' ? 12 : Math.min(12, el.renkAdet || 12), pc = duzen === 'pc';
        el.renk.replaceChildren(...(pc ? [takimSatiri()] : []), h('div', { class: 'tv-renkler' }, L.slice(0, adet).map(renkKutu),
            !pc && dugme('renkler', 'Bütün renkler', () => panelAc('renk'), { sinif: 'tv-renk-hepsi' })));
        el.panelRenk.replaceChildren(
            h('div', { class: 'tv-yalniz-tepsi' }, takimSatiri(), h('div', { class: 'tv-renkler tv-renkler-genis' }, L.map(renkKutu))),
            h('p', { class: 'tv-alt-baslik', text: 'Son renklerin' }), el.sonRenk = h('div', { class: 'tv-renkler tv-renkler-son' }),
            h('p', { class: 'tv-alt-baslik', text: 'Kendi rengin' }), kendiRengi());
        sonRenkCiz(); renkIsaretle();
    }
    function sonRenkCiz() { if (el.sonRenk) { el.sonRenk.replaceChildren(...(D.son.length ? D.son.map(renkKutu) : [h('span', { class: 'tv-soluk', text: 'Boyadıkça burada birikir' })])); renkIsaretle(); } }
    function kendiRengi() {
        const r = () => M.hex(M.tondan(D.ton, D.acik)), kutu = renkKutu(r());
        kutu.classList.add('tv-kendi');
        const surgu = (ad, alan, en) => {
            const g = h('input', { type: 'range', min: 0, max: en, value: D[alan], 'aria-label': ad, class: 'tv-surgu tv-surgu-' + alan });
            g.addEventListener('input', () => { D[alan] = +g.value; const v = r(); kutu.style.setProperty('--c', v); kutu.dataset.renk = v; kap.style.setProperty('--ton', M.hex(M.tondan(D.ton, 50))); renkSec(v, true); });
            return g;
        };
        const kap = h('div', { class: 'tv-kendirenk', style: '--ton:' + M.hex(M.tondan(D.ton, 50)) }, kutu, h('div', {}, surgu('Renk', 'ton', 360), surgu('Açıklık', 'acik', 100)));
        return kap;
    }

    // ---- Araçlar ----
    function aracSec(a, sessiz) {
        if (a === 'damga') { if (duzen === 'pc') { damgaYukle(); sekmeAc('damga'); el.yan.classList.remove('vurgu'); void el.yan.offsetWidth; el.yan.classList.add('vurgu'); } else panelAc('damga'); ses('tap'); return; }
        if (a === 'yazi') { yaziPenceresi(); return; }
        kutuYapistir();
        D.arac = a;
        if (!KOLAY.includes(a)) D.ozel = a;
        if (!sessiz) ses('tap');
        if (['arac', 'damga'].includes(acikPanel)) panelKapat();
        aracCiz(); secenekCiz(); renkIsaretle(); K.kirlet();
    }
    function aracDugme(a, yazili) {
        const t = ARACLAR.find((q) => q.id === a);
        return dugme(a, t.ad, () => aracSec(a), { yazi: yazili ? t.ad : null, sinif: 'tv-arac-d', basili: D.arac === a });
    }
    function aracCiz() {
        if (!D.usta && !KOLAY.includes(D.arac)) D.arac = 'kalem';
        const pc = duzen === 'pc', L = !D.usta ? KOLAY : pc ? ARACLAR.map((a) => a.id) : KOLAY.concat(D.ozel);
        el.arac.replaceChildren(...L.map((a) => aracDugme(a, pc || el.aracYazili)), ...(D.usta && !pc ? [dugme('daha', 'Bütün araçlar', () => panelAc('arac'), { sinif: 'tv-arac-d', yazi: el.aracYazili ? 'Daha' : null })] : []));
        el.panelArac.replaceChildren(
            h('div', { class: 'tv-arac-izgara' }, ARACLAR.map((a) => aracDugme(a.id, true))),
            h('div', { class: 'tv-arac-izgara tv-arac-izgara-alt' },
                dugme('katlar', 'Katlar', () => panelAc('kat'), { yazi: 'Katlar', sinif: 'tv-arac-d' }), dugme('kareler', 'Canlandır', () => panelAc('kare'), { yazi: 'Canlandır', sinif: 'tv-arac-d' }),
                dugme('boy', 'Kâğıt boyu', boyPenceresi, { yazi: 'Kâğıt', sinif: 'tv-arac-d' }), dugme('izgara', 'Kare çizgileri', izgaraDegis, { yazi: 'Çizgiler', sinif: 'tv-arac-d tv-izgara-d', basili: D.izgara })));
    }
    function izgaraDegis() { D.izgara = !D.izgara; ses('tap'); ayarYaz(); kok.querySelectorAll('.tv-izgara-d').forEach((b) => basili(b, D.izgara)); K.kirlet(); }
    const AYNA_AD = ['kapalı', 'yan', 'yukarı aşağı', 'dört köşe'];

    /** Seçili aracın ayarları (kâğıdın hemen yanında) */
    function secenekCiz() {
        const a = D.arac, C = [], en = el.secenekEn || 400;
        const ayna = D.usta && AYNALI.includes(a), dolulu = a === 'dikdortgen' || a === 'daire', sec = (alan, v, ik, ad) => dugme(ik, ad, () => { D[alan] = v; ses('tap'); secenekCiz(); }, { basili: D[alan] === v });
        if (a === 'gecis') {
            for (const i of [1, 2]) { const r = i === 1 ? D.renk : D.renk2, b = h('button', { type: 'button', class: 'tv-dugme tv-iki-renk', style: '--c:' + r, 'aria-label': i + '. renk', 'aria-pressed': String(D.hedef === i), tik: () => { D.hedef = i; ses('tap'); secenekCiz(); renkIsaretle(); } }); C.push(b); }
            C.push(dugme('takas', 'Renkleri değiştir', () => { [D.renk, D.renk2] = [D.renk2, D.renk]; ses('flip'); secenekCiz(); renkIsaretle(); }));
        }
        if (dolulu) C.push(boslu(a, false), boslu(a, true));
        if (a === 'isik') C.push(sec('koyu', false, 'acik', 'Aydınlat'), sec('koyu', true, 'koyu', 'Koyult'));
        if (BOYLU.includes(a)) {
            const ucu = (b) => h('i', { class: 'tv-uc', style: '--b:' + b }), yer = en - (C.length + (ayna ? 1 : 0)) * 50 - (a === 'silgi' ? 130 : 0);
            const uc = (b, ad, tik, bas) => { const d = dugme(null, ad, tik, { sinif: 'tv-uc-d', basili: bas }); d.append(ucu(b)); return d; };
            if (yer >= 4 * 50) for (const b of [1, 2, 3, 4]) C.push(uc(b, 'Kalınlık ' + b, () => { D.boy = b; ses('tap'); secenekCiz(); }, D.boy === b));
            else C.push(uc(D.boy, 'Kalınlık ' + D.boy + '. Değiştir', () => { D.boy = D.boy % 4 + 1; ses('tap'); secenekCiz(); }));
        }
        if (a === 'silgi') C.push(dugme('temizle', 'Hepsini sil', temizle, { yazi: 'Hepsini sil', sinif: 'tv-genis' }));
        if (IPUCU[a] && !el.dikey && en > C.length * 52 + (ayna ? 52 : 0) + (duzen === 'pc' ? 240 : 130)) C.push(h('span', { class: 'tv-ipucu', text: IPUCU[a] }));
        if (ayna) C.push(dugme('ayna', 'Ayna: ' + AYNA_AD[D.ayna], () => { D.ayna = (D.ayna + 1) % 4; ses('flip'); secenekCiz(); K.kirlet(); }, { basili: D.ayna > 0, sinif: 'tv-ayna tv-ayna-' + D.ayna }));
        el.secenek.replaceChildren(...C);
    }
    function boslu(a, dolu) { const b = dugme(null, dolu ? 'İçi dolu' : 'İçi boş', () => { D.dolu = dolu; ses('tap'); secenekCiz(); }, { basili: D.dolu === dolu }); b.append(h('i', { class: 'tv-sekil ' + (a === 'daire' ? 'yuvarlak ' : '') + (dolu ? 'dolu' : '') })); return b; }
    function temizle() { kutuVazgec(); if (T.temizle()) { ses('whoosh'); degisti(); bildir((T.b.cizgi ? 'Boyalar silindi.' : 'Kâğıt temizlendi.') + ' Geri almak için geri okuna bas.'); } }

    // ---- Kâğıda dokunma ----
    const ayarlar = (e) => ({ renk: M.renk(D.renk), renk2: M.renk(D.renk2), boy: D.boy, ayna: D.usta ? D.ayna : 0, dolu: D.dolu, koyu: D.koyu, esit: e.esit, tum: !D.usta });
    const HAZIR = { git() {}, bitir() {} };
    function kagitaBas(x, y, e) {
        ipucuBitir();
        if (oyna) { oynatDur(); return null; }
        if (['renk', 'arac', 'damga', 'fikir'].includes(acikPanel)) panelKapat();
        if (!D.usta) T.kolayKat();
        const a = e.sag && !['el', 'tasi'].includes(D.arac) ? 'silgi' : D.arac, ay = ayarlar(e);
        if (a === 'el') return 'kaydir';
        if (a === 'renkal') {
            const v = T.renkAl(x, y);
            D.renk = v ? M.hex(v) : '#ffffff';
            D.arac = 'kalem'; ses('pop'); aracCiz(); secenekCiz(); renkIsaretle(); ayarYaz();
            return null;
        }
        if (a === 'kova' || a === 'kenar') {
            const oldu = a === 'kova' ? T.kova(x, y, ay.renk, { ayna: ay.ayna, akilli: !D.usta || T.b.cizgi }) : T.kenar(x, y, ay.renk);
            if (oldu) { ses('pop'); renkKullan(D.renk); degisti(); }
            return Object.assign({}, HAZIR, { iptal() { if (oldu) { T.unut(); degisti(); } } });
        }
        if (a === 'tasi') return secimIsi(x, y);
        const v = T.vurus(a, ay, x, y);
        let son = [x, y];
        if (a === 'sprey') sprey = setInterval(() => { v.nokta(...son); K.kirlet(); }, 45);
        const bitis = () => { clearInterval(sprey); sprey = null; };
        return {
            git(p, q) { son = [p, q]; v.nokta(p, q); },
            bitir() { bitis(); if (v.bitir()) { if (a !== 'silgi' && a !== 'isik') renkKullan(D.renk); degisti(); } },
            iptal() { bitis(); v.iptal(); },
        };
    }
    function secimIsi(x, y) {
        const n = T.b.n, s = (v) => Math.max(0, Math.min(n - 1, v));
        let p = s(x), q = s(y), oynadi = false;
        onizle = (c, ekrana, hc) => {
            const [a, b] = ekrana(Math.min(x, p), Math.min(y, q));
            c.setLineDash([7, 5]); c.lineWidth = 3; c.strokeStyle = '#2c55a8'; c.strokeRect(a, b, (Math.abs(p - x) + 1) * hc, (Math.abs(q - y) + 1) * hc); c.setLineDash([]);
        };
        return {
            git(a, b) { p = s(a); q = s(b); if (Math.abs(p - x) + Math.abs(q - y) > 1) oynadi = true; },
            iptal() { onizle = null; },
            bitir() {
                onizle = null;
                const r = oynadi ? T.parcaKes(x, y, p, q) : T.parcaBagli(x, y);
                if (!r) { bildir('Burada çizim yok. Boyalı bir yere dokun.'); return; }
                ses('pop');
                const enb = Math.max(r.parca.en, r.parca.boy), L = [];
                for (let k = 1; k === 1 || (k <= 8 && enb * k <= n); k++) L.push({ p: r.parca, k });
                const B = butunBoylar(L);
                kutuAc({ tur: 'secim', parcalar: B, sira: B.findIndex((q) => q.asil), x: r.x, y: r.y, aynasiz: true });
            },
        };
    }

    // ---- Tutamaçlı kutu: damga, yazı, seçilen parça ----
    function kutuAc(k) {
        ipucuBitir();
        if (!D.usta) T.kolayKat();
        K.kutuKoy(k);
        kok.dataset.kutu = k.tur;
        const secim = k.tur === 'secim', cevir = (f) => () => { ses('flip'); K.kutuDegisti(f); }, boy = (y) => () => { if (K.boyAdimla(y)) ses('tap'); };
        // Her basış bir kare; basılı tutunca akar (parmak kalkınca, düğmeden çıkınca ya da uca gelince durur)
        const basili_ = (b, y) => { const dur = () => { clearTimeout(zamanlar.boy); }, ak = () => { if (!K || !K.kutu || !b.isConnected || !K.boyAdimla(y)) return; zamanlar.boy = setTimeout(ak, 55); }; b.addEventListener('pointerdown', () => { dur(); zamanlar.boy = setTimeout(ak, 380); }); for (const o of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(o, dur); return b; };
        const kucuk = basili_(dugme('kucult', 'Küçült', boy(-1)), -1), buyuk = basili_(dugme('buyut', 'Büyüt', boy(1)), 1);
        const surgu = h('input', { type: 'range', min: 1, max: k.parcalar.length, 'aria-label': 'Boy', class: 'tv-surgu tv-surgu-boy' }), say = h('b', { class: 'tv-boy-say', 'aria-hidden': 'true' });
        surgu.addEventListener('input', () => K.kutuDegisti((p) => { p.sira = surgu.value - 1; }));
        const boyDurum = el.boyDurum = () => { kucuk.disabled = !K.kutu.parcalar[K.kutu.sira - 1]; buyuk.disabled = !K.kutu.parcalar[K.kutu.sira + 1]; surgu.value = K.kutu.sira + 1; say.textContent = Math.max(...M.parcaBoyu(K.kutu.parcalar[K.kutu.sira])); };
        el.kutuPanel.replaceChildren(
            h('div', { class: 'tv-kutu-boy' }, kucuk, surgu, say, buyuk),
            h('div', { class: 'tv-kutu-alet' }, dugme('ayna', 'Yana çevir', cevir((p) => { if (p.don % 2) p.dik = !p.dik; else p.yan = !p.yan; })),
                dugme('ayna', 'Baş aşağı çevir', cevir((p) => { if (p.don % 2) p.yan = !p.yan; else p.dik = !p.dik; }), { sinif: 'tv-dik' }), dugme('dondur', 'Döndür', cevir((p) => { p.don = (p.don + 1) % 4; })),
                secim && dugme('sil', 'Bu parçayı sil', () => { ses('whoosh'); if (K.kutu.tur === 'secim') T.birak(null); kutuKapat(); degisti(); })),
            h('div', { class: 'tv-kutu-karar' }, dugme('kapat', 'Vazgeç', () => { ses('tap'); kutuVazgec(); }, { yazi: 'Vazgeç' }), dugme('damga', secim ? 'Çoğalt' : 'Bir daha', kutuBirDaha, { yazi: secim ? 'Çoğalt' : 'Bir daha' }),
                dugme('tamam', 'Yapıştır', kutuYapistir, { yazi: 'Yapıştır', sinif: 'tv-yesil' })));
        boyDurum();
        dugmeDurumu();
    }
    function kutuKapat() { K.kutuKapat(); delete kok.dataset.kutu; dugmeDurumu(); if (kirli) sonra('kayit', kaydet, KAYIT_MS); }
    function kutuVazgec() { if (!K || !K.kutu) return; const secim = K.kutu.tur === 'secim'; if (secim) T.vazgec(); kutuKapat(); }
    function kutuBas() {                                    // kâğıda yapışır; true = resim değişti
        const L = K.kutuIzleri();
        return K.kutu.tur === 'secim' ? T.birak(L) : T.yapistir(L, K.kutu.yazi);
    }
    function kutuYapistir() {
        if (!K || !K.kutu) return;
        const oldu = kutuBas();
        ses('pop'); kutuKapat();
        if (oldu) degisti(); else K.kirlet();
    }
    function kutuBirDaha() {
        const k = K.kutu, p = K.kutuParca(), n = T.b.n;
        kutuBas(); ses('pop'); degisti();
        k.tur = k.tur === 'secim' ? 'kopya' : k.tur;        // özgün parça artık kâğıtta; elde kalan kopyadır
        k.x = k.x + p.en + 1 + p.en / 2 <= n ? k.x + p.en + 1 : Math.max(0, k.x - p.en - 1);   // kopya üst üste binmesin, yeni yeri görülsün
        if (p.en * 2 > n) k.x = Math.round((n - p.en) / 2) + 2;
        K.kutuSinir(); kok.dataset.kutu = k.tur; dugmeDurumu(); K.kirlet();
    }

    // ---- Damgalar ----
    const damgaVeri = () => (typeof TuvalDamgalar !== 'undefined' ? TuvalDamgalar : null);
    function damgaYukle() {
        const V = damgaVeri();
        if (!V || (damga && (!damga.hata || performance.now() - damga.ms < RESIM_ARA / 2))) return damga ? damga.soz : Promise.resolve(null);
        const r = new Image();
        damga = { grup: V.gruplar[0].id, soz: null, hata: false, yer: {}, ms: performance.now() };
        damga.soz = new Promise((tamam) => {
            r.onload = () => { const c = h('canvas', { width: r.naturalWidth, height: r.naturalHeight }); damga.c = c.getContext('2d', { willReadFrequently: true }); damga.c.drawImage(r, 0, 0); damga.w = c.width; damga.h = c.height; tamam(damga); };
            r.onerror = () => { damga.hata = true; tamam(null); };
        });
        r.src = V.yaprak;
        damga.soz.then(() => { if (kok) { damgaGrup(); damgaIzgara(); } });
        return damga.soz;
    }
    /** Yapraktaki resmin boş kenarları atılmış yeri: yüz parçaları 32'lik karede durur, kutuları kendi boyunda (8 × 4'e kadar) açılsın */
    function damgaYer(b) {
        const no = b.join(), [x, y, en, boy] = b;
        if (damga.yer[no]) return damga.yer[no];
        const d = damga.c.getImageData(x, y, en, boy).data;
        let x0 = en, y0 = boy, x1 = -1, y1 = -1;
        for (let i = 0; i < en * boy; i++) if (d[i * 4 + 3] > 127) { const a = i % en, c = (i - a) / en; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c); }
        return (damga.yer[no] = x1 < 0 ? b : [x + x0, y + y0, x1 - x0 + 1, y1 - y0 + 1]);
    }
    /** Yapraktaki bir dikdörtgeni parçaya çevirir */
    function damgaParca([x, y, en, boy]) {
        const d = damga.c.getImageData(x, y, en, boy).data, p = M.parca(en, boy);
        for (let i = 0; i < p.px.length; i++) if (d[i * 4 + 3] > 127) p.px[i] = (0x1000000 | (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2]) >>> 0;
        return p;
    }
    /** Küçük resim: yaprağın o parçası CSS ile, ekran pikseline tam kat büyür (yalnız görünenleri tarayıcı boyar).
        Ayrıntılı çizim kutuya küçük düşüyorsa iri kareli olanı gösterilir. */
    function damgaResim(d, boy) {
        const V = damgaVeri(), o = window.devicePixelRatio || 1, kat = (b) => Math.max(1, Math.floor(boy * o / Math.max(b[2], b[3]))) / o, [A, B] = [32, 16].map((n) => d.b[n] && damgaYer(d.b[n]));
        const en_ = (b) => kat(b) * Math.max(b[2], b[3]), b = !A || !B ? A || B || damgaYer(Object.values(d.b)[0]) : en_(A) >= 0.8 * en_(B) ? A : B, [x, y, en, by] = b, k = kat(b);
        return h('i', { class: 'tv-damga-r', style: `width:${en * k}px;height:${by * k}px;background-image:url("${new URL(V.yaprak, document.baseURI).href}");background-size:${damga.w * k}px ${damga.h * k}px;background-position:${-x * k}px ${-y * k}px` });
    }
    const sonDamgalar = () => { const V = damgaVeri(); return V ? D.damga.map((i) => V.damgalar.find((d) => d.id === i)).filter(Boolean) : []; };
    function damgaGrup() {
        const V = damgaVeri();
        if (!V || !damga || !damga.w) return;
        const son = sonDamgalar().length ? [{ id: 'son', ad: 'Son kullandıkların' }] : [];
        if (damga.grup === 'son' && !son.length) damga.grup = V.gruplar[0].id;
        el.damgaGrup.replaceChildren(...son.concat(V.gruplar).map((g) => {
            const b = h('button', { type: 'button', class: 'tv-dugme tv-grup', 'aria-label': g.ad, title: g.ad, 'aria-pressed': String(g.id === damga.grup), tik: () => { damga.grup = g.id; ses('tap'); el.damgaGrup.querySelectorAll('.tv-grup').forEach((q) => basili(q, q === b)); damgaIzgara(); } });
            const d = V.damgalar.find((q) => q.id === g.ornek) || V.damgalar.find((q) => q.grup === g.id);
            if (g.id === 'son') b.append(ikon('son')); else if (d) b.append(damgaResim(d, 32));
            return b;
        }));
        const s = el.damgaGrup.querySelector('[aria-pressed="true"]');
        if (s && el.damgaGrup.scrollWidth > el.damgaGrup.clientWidth) el.damgaGrup.scrollLeft = s.offsetLeft - el.damgaGrup.clientWidth / 2 + 23;
    }
    function damgaIzgara() {
        const V = damgaVeri();
        if (!el.damgaIzgara) return;
        if (!V || !damga || !damga.w) { el.damgaIzgara.replaceChildren(h('p', { class: 'tv-soluk', text: V && damga && damga.hata ? 'Hazır resimler inemedi. İnternetine bak, sonra yine dene.' : 'Hazır resimler geliyor…' })); return; }
        const g = V.gruplar.find((q) => q.id === damga.grup), L = g ? V.damgalar.filter((d) => d.grup === g.id) : sonDamgalar(), S = new Map(L.map((d) => [d, damgaSigar(d)]));
        if (g) L.sort((a, b) => S.get(b) - S.get(a));       // sığmayanlar grubun sonunda, soluk
        el.damgaAd.textContent = g ? g.ad : 'Son kullandıkların';
        el.damgaIzgara.replaceChildren(...L.map((d) => { const s = S.get(d), ad = s ? d.ad : d.ad + ' (büyük kâğıda sığar)'; return h('button', { type: 'button', class: 'tv-damga' + (s ? '' : ' sigmaz'), 'aria-label': ad, title: ad, 'data-id': d.id, tik: () => damgaSec(d) }, damgaResim(d, el.damgaBoy || 52), !s && ikon('yakin')); }));
        el.damgaIzgara.scrollTop = 0;
    }
    const boylar = (d) => Object.keys(d.b).map(Number).sort((a, b) => a - b);
    /** Damganın çizildiği en küçük boyun uzun kenarı; kâğıda sığıyor mu */
    const damgaEni = (d) => { const [, , en, boy] = damgaYer(d.b[boylar(d)[0]]); return Math.max(en, boy); };
    const damgaSigar = (d) => damgaEni(d) <= T.b.n;
    /** Sığmayan damga: Zıp büyük kâğıdı önerir. Şimdiki resim önce albüme girer; giremiyorsa kâğıt değişmez */
    function sigmazPenceresi(d) {
        const b = M.BOYLAR.find((q) => q > damgaEni(d)) || M.BOYLAR[M.BOYLAR.length - 1], kucuk = enb(damgaBoylari(d).find((q) => q.asil)) <= T.b.n;
        const buyuk = () => {
            if (album.dolu()) { pencereKapat(); bildir('Albümün dolu. Büyük kâğıt için Resimlerim\'den bir resim sil.'); return; }
            yeniBasla(M.yeni(b), () => damgaSec(d));
        };
        ses('tap'); zipOyna('dusun', 3000);
        pencere(d.ad, h('div', { class: 'tv-sigmaz' }, h('div', { class: 'tv-hazir-sahne' }, zipResim('dusun_0', 104), damgaResim(d, 104)), h('div', { class: 'tv-sutun' },
            h('p', { text: 'Bu resim büyük kâğıda sığar.' }), !T.bos() && h('p', { class: 'tv-soluk', text: 'Şimdiki resmin Resimlerim\'de durur.' }),
            dugme('yeni', 'Büyük kâğıt aç', buyuk, { yazi: 'Büyük kâğıt aç', sinif: 'tv-yesil tv-buyuk' }),
            kucuk && dugme('kucult', 'Küçüğünü koy', () => { pencereKapat(); damgaSec(d, true); }, { yazi: 'Küçüğünü koy' }))), { sinif: 'tv-kart-dar' });
    }
    /** Aynı boya iki yoldan varılıyorsa ayrıntılı olan (32 × 1, 16 × 2 değil) */
    const enb = (q) => Math.max(...M.parcaBoyu(q));
    /** Kutudaki resmin bütün boyları: tek kareden kâğıdın iki katına, birer kare arayla */
    const butunBoylar = (L) => M.serbestBoylar(L, 1, T.b.n * 2);
    function elleKucuk(id) {
        const q = TuvalVeri.KUCUK[id];
        return q ? M.parca(q.satir[0].length, q.satir.length, Uint32Array.from(q.satir.join(''), (c) => q.renk[c] || 0)) : null;
    }
    function damgaBoylari(d) {
        const L = {};
        for (const b of boylar(d)) { const p = damgaParca(damgaYer(d.b[b])); for (let k = 1; k <= 4 && (b * k <= 64 || Math.max(p.en, p.boy) * k <= 32); k++) if (!L[b * k] || b > L[b * k].b) L[b * k] = { p, k, b, boy: b * k }; }
        // Küçüğü çizilmemiş damganın yarı boyu da olur: Küçült ve "Küçüğünü koy" (bayrak: 48 × 32 → en az 24 × 16)
        const ilk = boylar(d)[0], p = L[ilk].p;
        if (ilk >= 32 && Math.max(p.en, p.boy) > 16) L[ilk / 2] = { p: elleKucuk(d.id) || M.yarila(p), k: 1, b: ilk / 2, boy: ilk / 2, yarim: true };
        return butunBoylar(Object.values(L).sort((a, b) => a.boy - b.boy).filter((q, i) => !i || enb(q) <= T.b.n));
    }
    function damgaSec(d, kucuk) {
        if (K.kutu) { if (K.kutu.tur === 'damga' && !K.kutu.oynadi && K.kutu.x === K.kutu.x0 && K.kutu.y === K.kutu.y0) kutuVazgec(); else kutuYapistir(); }
        oynatDur(); ipucuBitir();
        if (!kucuk && !damgaSigar(d)) { sigmazPenceresi(d); return; }
        const L = damgaBoylari(d);
        let sira = L.findIndex((q) => q.asil && (kucuk || !q.yarim));   // çizildiği boy varken yarı boy kendiliğinden seçilmez
        if (sira < 0) sira = L.findIndex((q) => q.asil);
        if (!kucuk) L.forEach((q, i) => { if (q.asil && !q.yarim && q.b * q.k <= T.b.n * 0.7) sira = i; });
        ses('pop');
        D.damga = [d.id].concat(D.damga.filter((q) => q !== d.id)).slice(0, SON_DAMGA); ayarYaz();
        if (damga.grup !== 'son') damgaGrup();              // "son" açıkken sıra elin altında değişmesin
        if (duzen !== 'pc') panelKapat();
        kutuAc({ tur: 'damga', parcalar: L, sira, yazi: d.grup === 'harf' });
        K.kutu.x0 = K.kutu.x; K.kutu.y0 = K.kutu.y;
    }

    // ---- Paneller: bilgisayarda sağ sütunda sekme, telefonda alttan (yatayda sağdan) açılan tepsi ----
    const PANEL_AD = { damga: 'Hazır resimler', renk: 'Renkler', arac: 'Bütün araçlar', kat: 'Katlar', kare: 'Canlandır', fikir: 'Bugün ne çizsem?' };
    const panelEl = (p) => ({ damga: el.panelDamga, renk: el.panelRenk, arac: el.panelArac, kat: el.panelKat, kare: el.kareler, fikir: el.panelFikir })[p];
    function sekmeAc(p) {
        el.sekme = p;
        for (const q of ['damga', 'renk', 'kat']) panelEl(q).hidden = q !== p;
        el.sekmeler.querySelectorAll('button').forEach((b) => basili(b, b.dataset.p === p));
    }
    function sekmeCiz() {
        const L = [['damga', 'damga', 'Resimler']].concat(D.usta ? [['renk', 'renkyap', 'Renk yap'], ['kat', 'katlar', 'Katlar']] : []);
        el.sekmeler.replaceChildren(...L.map(([p, ik, ad]) => { const b = dugme(ik, ad, () => { ses('tap'); if (p === 'damga') damgaYukle(); sekmeAc(p); }, { yazi: ad, basili: el.sekme === p }); b.dataset.p = p; return b; }));
        el.sekmeler.hidden = L.length < 2;
        sekmeAc(L.some((q) => q[0] === el.sekme) ? el.sekme : 'damga');
    }
    function panelAc(p) {
        kutuYapistir();
        if (acikPanel === p) { panelKapat(); return; }
        ses('tap');
        acikPanel = p;
        for (const q of Object.keys(PANEL_AD)) { const e = panelEl(q); if (e.parentNode === el.tepsiIc) e.hidden = q !== p; }
        el.tepsiAd.textContent = PANEL_AD[p];
        el.tepsi.dataset.p = p;
        el.tepsi.hidden = false;
        el.tepsiIc.scrollTop = 0;
        if (p === 'damga') damgaYukle();
        if (p === 'kare') kareCiz();
        if (p === 'kat') katCiz();
        K.kirlet();
    }
    function panelKapat() { acikPanel = null; el.tepsi.hidden = true; if (K) K.kirlet(); }

    // ---- Katlar ----
    const kucukResim = (px) => TuvalKagit.resimle(px, T.b.n, T.b.n, BEYAZ);
    function katCiz() {
        if (!el.panelKat || !D.usta) return;
        const tasi = (y) => () => { const k = T.kat; if (T.katTasi(y) || T.kat !== k) { ses('flip'); degisti(true); } };
        const ust = dugme('yukari', 'Katı üste al', tasi(1)), alt = dugme('asagi', 'Katı alta al', tasi(-1));
        ust.disabled = T.kat >= T.boyaKati() - 1; alt.disabled = T.kat === 0;
        el.panelKat.replaceChildren(h('div', { class: 'tv-katlar' }, [2, 1, 0].map((i) => {
            const s = T.kat === i, gorunur = T.b.goz[i], kilitli = i >= T.boyaKati(), c = TuvalKagit.resimle(T.b.kareler[T.kare][i], T.b.n, T.b.n, BEYAZ), ad = kilitli ? 'Çizgiler' : ['Alt kat', 'Orta kat', 'Üst kat'][i];
            c.className = 'tv-kucuk';
            const b = kilitli ? h('div', { class: 'tv-kat-sec tv-kilitli' }, c, h('b', { text: ad }))
                : h('button', { type: 'button', class: 'tv-kat-sec', 'aria-pressed': String(s), 'aria-label': (i + 1) + '. kat' + (s ? ', seçili' : ''), tik: () => { ses('tap'); T.katSec(i); katCiz(); } }, c, h('b', { text: ad }));
            return h('div', { class: 'tv-kat' + (gorunur ? '' : ' gizli') }, b, dugme(gorunur ? 'goz' : 'gozkapali', gorunur ? 'Katı gizle' : 'Katı göster', () => { ses('tap'); T.katGoz(i); degisti(true); }));
        })), h('div', { class: 'tv-kutu-alet' }, ust, alt),
        h('p', { class: 'tv-soluk', text: T.b.cizgi ? 'Boyan hep çizgilerin altında kalır.' : 'Seçili kata çizersin. Üstteki kat alttakini örter.' }));
    }

    // ---- Kareler (canlandırma) ----
    const HIZ = [['yavas', 'Yavaş'], ['orta', 'Orta hız'], ['hizli', 'Hızlı']];
    function kareCiz() {
        if (!el.kareler || !D.usta) return;
        const n = T.b.kareler.length, is_ = (f, s) => () => { oynatDur(); kutuYapistir(); if (f()) { ses(s || 'pop'); degisti(true); } };
        el.kareler.replaceChildren(
            h('div', { class: 'tv-kare-sol' }, el.oynat = dugme(oyna ? 'duraklat' : 'oynat', oyna ? 'Durdur' : 'Oynat', () => (oyna ? oynatDur() : oynat()), { sinif: 'tv-yesil' }), dugme(HIZ[T.b.hiz][0], HIZ[T.b.hiz][1] + '. Hızı değiştir', () => { T.hizSec((T.b.hiz + 1) % 3); ses('tap'); if (oyna) oynat(); degisti(true); })),
            el.kareSerit = h('div', { class: 'tv-kare-serit' }, T.b.kareler.map((_, i) => {
                const c = kucukResim(T.duz(i)); c.className = 'tv-kucuk';
                return h('button', { type: 'button', class: 'tv-kare', 'aria-label': (i + 1) + '. kare', 'aria-pressed': String(i === T.kare), tik: () => { oynatDur(); kutuYapistir(); ses('tap'); T.kareSec(i); kareCiz(); katCiz(); K.kirlet(); } }, c, h('b', { text: String(i + 1) }));
            })),
            h('div', { class: 'tv-kare-sag' },
                dugme('kopya', 'Bu kareyi çoğalt', is_(T.kareKopyala)), dugme('ekle', 'Boş kare ekle', is_(T.kareEkle)), dugme('sol', 'Kareyi sola taşı', is_(() => T.kareTasi(-1), 'flip')), dugme('sag', 'Kareyi sağa taşı', is_(() => T.kareTasi(1), 'flip')),
                dugme('sil', 'Kareyi sil', is_(T.kareSil, 'whoosh')), dugme('goz', 'Önceki kareyi soluk göster', () => { D.sogan = !D.sogan; ayarYaz(); kareCiz(); K.kirlet(); }, { basili: D.sogan })));
        const S = el.kareler.querySelectorAll('.tv-kare-sag button');
        S[0].disabled = S[1].disabled = n >= M.EN_COK_KARE; S[2].disabled = T.kare === 0; S[3].disabled = T.kare === n - 1; S[4].disabled = n === 1; el.oynat.disabled = n === 1;
        const a = el.kareSerit.children[T.kare];
        if (a && el.kareSerit.scrollWidth > el.kareSerit.clientWidth) el.kareSerit.scrollLeft = a.offsetLeft - el.kareSerit.clientWidth / 2;
    }
    function kucukTazele() {                                // yalnız çizilen karenin ve katın küçük resmi
        if (!D.usta) return;
        const k = el.kareSerit && el.kareSerit.children[T.kare];
        if (k) TuvalKagit.resimle(T.duz(), T.b.n, T.b.n, BEYAZ, k.querySelector('canvas'));
        if (!el.panelKat.hidden) katCiz();
    }
    function oynat() {
        kutuYapistir();
        clearInterval(oyna && oyna.z);
        oyna = { i: oyna ? oyna.i : 0, z: setInterval(() => { oyna.i = (oyna.i + 1) % T.b.kareler.length; K.kirlet(); }, M.HIZLAR[T.b.hiz]) };
        K.kirlet(); kareCiz();
    }
    function oynatDur() { if (!oyna) return; clearInterval(oyna.z); oyna = null; K.kirlet(); kareCiz(); }

    // ---- Pencereler ----
    function pencere(ad, icerik, o) {
        o = o || {};
        const baslik = h('h2', { id: 'tv-pencere-ad', text: ad }), d = h('dialog', { class: 'dialog tv-pencere', 'aria-labelledby': 'tv-pencere-ad' });
        d.append(h('div', { class: 'tv-kart ' + (o.sinif || '') }, h('div', { class: 'tv-kart-ust' }, baslik, dugme('kapat', 'Kapat', () => Dialog.close(d))), icerik), h('div', { class: 'tv-bildirim', role: 'status' }));
        kutuYapistir(); oynatDur();
        if (acikPanel === 'arac') panelKapat();            // Yazı ve Kâğıt'tan sonra "Yapıştır" panelin altında kalmasın
        if (el.pencere) pencereKapat();
        el.pencere = d; kok.append(d);
        Dialog.open(d, { initialFocus: o.odak || null, onClose: () => { d.remove(); if (el.pencere === d) el.pencere = null; if (o.kapaninca) o.kapaninca(); } });
        return d;
    }
    function pencereKapat() { const d = el.pencere; if (d) { el.pencere = null; Dialog.close(d); } }

    function yaziPenceresi() {
        const g = h('input', { type: 'text', maxlength: '24', class: 'tv-girdi', placeholder: 'Bir şey yaz', 'aria-label': 'Kâğıda yazılacak yazı', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done' });
        const on = h('div', { class: 'tv-yazi-on' }), koy = dugme('tamam', 'Kâğıda koy', () => bitir(), { yazi: 'Kâğıda koy', sinif: 'tv-yesil tv-buyuk' });
        const parca = () => M.yazi(g.value, M.renk(D.renk), T.b.n);
        const ciz = () => { const p = parca(); koy.disabled = !p; on.replaceChildren(); if (p) { const c = TuvalKagit.resimle(p.px, p.en, p.boy, 0); const k = Math.max(1, Math.min(8, Math.floor(Math.min(260 / p.en, 96 / p.boy)))); c.style.width = p.en * k + 'px'; c.style.height = p.boy * k + 'px'; on.append(c); } };
        const bitir = () => {
            const p = parca();
            if (!p) return;
            pencereKapat();
            const L = [];
            for (let k = 1; k === 1 || (k <= 6 && Math.max(p.en, p.boy) * k <= T.b.n); k++) L.push({ p, k });
            const B = butunBoylar(L);
            ses('pop'); kutuAc({ tur: 'yazi', parcalar: B, sira: B.findIndex((q) => q.asil), yazi: true });
        };
        g.addEventListener('input', ciz);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); bitir(); } });
        ses('tap');
        pencere('Yazı', h('div', { class: 'tv-sutun' }, g, on, koy), { odak: g });
        ciz();
    }

    /** Aynı daire, farklı kâğıtta: kare büyüklüğü yazı okumadan anlaşılır */
    function boyResmi(n) {
        const t = M.ac(M.yeni(n)), v = t.vurus('daire', { renk: M.renk('#2b7de0'), boy: 1, dolu: true }, Math.round(n * 0.12), Math.round(n * 0.12));
        v.nokta(n - 1 - Math.round(n * 0.12), n - 1 - Math.round(n * 0.12)); v.bitir();
        const c = TuvalKagit.resimle(t.duz(), n, n, BEYAZ); c.className = 'tv-kucuk';
        return c;
    }
    function boyPenceresi() {
        const n = T.b.n;
        pencere('Kâğıt boyu', h('div', { class: 'tv-sutun' }, h('p', { class: 'tv-soluk', text: 'Resmin ortada kalır.' }), h('div', { class: 'tv-secim-izgara' }, M.BOYLAR.map((b) => {
            const c = h('canvas', { width: b, height: b, class: 'tv-kucuk' }), x = c.getContext('2d'), kesik = T.kesilen(b);
            x.fillStyle = '#fff'; x.fillRect(0, 0, b, b); x.drawImage(kucukResim(T.duz()), (b - n) / 2, (b - n) / 2);
            return h('button', { type: 'button', class: 'tv-dugme tv-boy', 'aria-pressed': String(b === n), 'aria-label': `${b} kare: ${BOY_AD[b]}`, tik: () => { pencereKapat(); if (T.boyutla(b)) { ses('whoosh'); K.sigdir(); degisti(true); damgaIzgara(); } } },
                c, h('b', { text: b + ' × ' + b }), h('span', { class: kesik ? 'tv-uyari' : '', text: kesik ? 'Kenarı kesilir' : BOY_AD[b] }));
        }))));
    }

    // ---- Albüm ----
    const misafirMi = () => { try { return Auth.isGuest(); } catch (e) { return false; } };
    function albumPenceresi() {
        kutuYapistir(); kaydet(); ses('tap');
        const ic = h('div', { class: 'tv-album' });
        let son = { ms: -1e9, x: 0, y: 0 };                // Sil, Çoğalt ve Geri getir'e çift dokunuş, oraya kayan karttaki başka resme işlemesin
        const isledi = (e) => { son = { ms: performance.now(), x: e.clientX, y: e.clientY }; };
        ic.addEventListener('click', (e) => { if (e.timeStamp - son.ms < SIL_BEKLE && Math.hypot(e.clientX - son.x, e.clientY - son.y) < 40 && !e.target.closest('.tv-geri-serit')) { e.stopPropagation(); e.preventDefault(); } }, true);
        const ciz = () => {
            const L = album.liste(), dolu = L.length >= M.EN_COK;
            const yeni_ = (ik, ad, tik) => { const b = dugme(ik, ad, tik, { yazi: ad, sinif: 'tv-kart-yeni' }); b.disabled = dolu; return b; };
            ic.replaceChildren(...[
                saklanmadi ? h('div', { class: 'tv-geri-serit tv-uyari' }, h('span', { text: 'Şimdiki resmin albümde değil. ' + (saklanmadi === 'kapali' ? 'Bu cihaz resim saklamıyor.' : 'Bir resim sil ya da bunu indir.') }), dugme('indir', 'Şimdikini indir', () => indirPenceresi(), { yazi: 'İndir' }))
                    : dolu ? h('p', { class: 'tv-uyari', text: 'Albümün dolu: 24 resim. Yeni resim için birini sil.' }) : null,
                misafirMi() && L.length ? h('p', { class: 'tv-misafir' }, ikon('indir'), h('span', { text: 'Yeniden girince resimlerin silinir. Beğendiğini indir!' })) : null,
                album.silinenVar() ? h('div', { class: 'tv-geri-serit' }, h('span', { text: 'Resim silindi.' }), dugme('geri', 'Geri getir', (e) => { if (album.geriKoy()) { isledi(e); ses('pop'); ciz(); } else bildir('Albümün dolu. Önce başka bir resim sil.'); }, { yazi: 'Geri getir' })) : null,
                h('div', { class: 'tv-album-izgara' }, yeni_('yeni', 'Boş kâğıt', yeniPenceresi), yeni_('boyama', 'Boyama', boyamaPenceresi), L.map((k) => {
                    const b = M.coz(k), acik = k.id === cizimId, kopya = dugme('kopya', 'Çoğalt', (e) => { if (album.cogalt(k.id).id) { isledi(e); ses('pop'); ciz(); } });
                    let c = h('span', { class: 'tv-soluk', text: 'Açılmıyor' });
                    if (b) { c = TuvalKagit.resimle(M.ac(b).duz(0), b.n, b.n, BEYAZ); c.className = 'tv-kucuk'; }
                    kopya.disabled = dolu;
                    return h('div', { class: 'tv-album-kart' + (acik ? ' acik' : '') },
                        h('button', { type: 'button', class: 'tv-album-ac', 'aria-label': acik ? 'Şimdiki resim' : 'Resmi aç', disabled: !b, tik: () => { ses('pop'); if (acik) pencereKapat(); else birakinca(() => { album.sec(k.id); cizimAc(b, k.id); }); } }, c, b && b.kareler.length > 1 && ikon('kareler')),
                        h('div', {}, b && dugme('indir', 'İndir', () => (acik ? indirPenceresi() : indirPenceresi(b, k.id)), { sinif: 'tv-indir' }), kopya, dugme('sil', 'Sil', (e) => { if (album.sil(k.id)) { isledi(e); ses('whoosh'); if (acik) cizimAc(M.yeni(T.b.n)); else if (saklanmadi) kaydet(); ciz(); } })),
                        b && gonderVar() && dugme('gonder', 'Bilnet\'e gönder', () => gonder(false, b, k.id), { yazi: 'Gönder', sinif: 'tv-gonder' }));
                }))].filter(Boolean));
        };
        ciz();
        pencere('Resimlerim', ic, { sinif: 'tv-kart-genis' });
    }
    function yeniBasla(b, sonrasi) { birakinca(() => { ses('whoosh'); album.sec(null); cizimAc(b); if (sonrasi) sonrasi(); }); }
    function yeniPenceresi() {
        ses('tap');
        pencere('Boş kâğıt', h('div', { class: 'tv-sutun' }, h('p', { class: 'tv-soluk', text: 'Kareler ne kadar büyük olsun?' }), h('div', { class: 'tv-secim-izgara' }, M.BOYLAR.map((b) =>
            h('button', { type: 'button', class: 'tv-dugme tv-boy', 'aria-label': `${BOY_AD[b]}: ${b} kare`, tik: () => yeniBasla(M.yeni(b)) }, boyResmi(b), h('b', { text: BOY_AD[b] }), h('span', { text: b + ' × ' + b }))))));
    }
    function boyamaPenceresi() {
        ses('tap');
        const ic = h('div', { class: 'tv-album-izgara' }, h('p', { class: 'tv-soluk', text: 'Resimler geliyor…' }));
        pencere('Boyama resimleri', ic, { sinif: 'tv-kart-genis' });
        damgaYukle().then((d) => {
            const V = damgaVeri();
            if (!d || !V || !V.cizgiler.length) { ic.replaceChildren(h('p', { class: 'tv-soluk', text: 'Boyama resimleri şimdi açılmıyor. Biraz sonra yine dene.' })); return; }
            ic.replaceChildren(...V.cizgiler.map((q) => { const p = damgaParca(q.b[32] || q.b[16]), c = TuvalKagit.resimle(p.px, p.en, p.boy, BEYAZ); c.className = 'tv-kucuk'; return h('button', { type: 'button', class: 'tv-dugme tv-boyama', 'aria-label': q.ad, tik: () => yeniBasla(M.boyamadan(p)) }, c, h('b', { text: q.ad })); }));
        });
    }

    // ---- İndirme ve gönderme ----
    function dosya(icerik, ad) {                            // sayfaya eklenmeyen bağlantı: yaş sayfasındaki bağlantı kilidine takılmaz (js/tam-ekran.js)
        const u = URL.createObjectURL(icerik);
        h('a', { href: u, download: ad }).click();
        setTimeout(() => URL.revokeObjectURL(u), 20000);
    }
    const dosyaAdi = (uz) => { const t = new Date(), i = (v) => String(v).padStart(2, '0'); return `resmim-${t.getFullYear()}-${i(t.getMonth() + 1)}-${i(t.getDate())}-${i(t.getHours())}${i(t.getMinutes())}.${uz}`; };
    /** Keskin kareli büyük resim: kenarı en az enAz piksel. t: indirilecek oturum (kâğıttaki ya da albümdeki) */
    function buyukResim(t, enAz, saydam) {
        const n = t.b.n, k = Math.ceil(enAz / n), c = h('canvas', { width: n * k, height: n * k }), x = c.getContext('2d');
        x.imageSmoothingEnabled = false;
        x.drawImage(TuvalKagit.resimle(t.duz(), n, n, saydam ? 0 : BEYAZ), 0, 0, n * k, n * k);
        return c;
    }
    function indirPng(t, saydam) { buyukResim(t, 1024, saydam).toBlob((b) => { if (!b) { bildir('Resim hazırlanamadı. Yine dene.'); return; } dosya(b, dosyaAdi('png')); if (kok) indirildi(); }, 'image/png'); }
    function indirGif(t, saydam) {
        const n = t.b.n, g = M.gif(t.b.kareler.map((_, i) => t.duz(i)), n, Math.max(1, Math.round(512 / n)), M.HIZLAR[t.b.hiz], saydam ? 0 : BEYAZ);
        dosya(new Blob([g], { type: 'image/gif' }), dosyaAdi('gif')); indirildi();
    }
    const birKez = (f, secim) => { let ms = -1e9, son; return () => { const s = secim && secim.checked; if (s === son && performance.now() - ms < CIFT_MS * 2) return; ms = performance.now(); son = s; f(); }; };   // çift dokunuş aynı dosyayı iki kez indirmesin
    let indi = false;                                      // bu pencerede indirildi: kapanınca "gönderelim mi" bir kez sorulur
    function indirildi() { ses('star'); zipOyna('alkis', 2600); bildir('Resmin indirildi.'); indi = true; }
    const gonderVar = () => { try { return !!(window.TuvalGonder && window.TuvalGonder.hazir()); } catch (e) { return false; } };
    /** belge verilmezse kâğıttaki resim. kendiliginden: aynı resim için yalnız bir kez, gönderilebilecekse sorar */
    function gonder(kendiliginden, belge, kimlik) {
        if (!kok || !gonderVar() || (!belge && T.bos())) return;
        const G = window.TuvalGonder, kayit = M.duzYaz(belge || T), no = kimlik || cizimId;
        if (kendiliginden && (soruldu[no] || el.pencere || (G.uygun && G.uygun(kayit) !== 'tamam'))) return;
        soruldu[no] = true;
        pencereKapat();
        Promise.resolve(G.sor({ kap: kok, kayit, yazili: (belge || T.b).yazi })).then((r) => { if (!kok) return; if (r === 'gonderildi') zipOyna('alkis', 2600); else if (r === 'silecek') adiSil(belge, kimlik); }, () => { /* pencere kendi hatasını söyler */ });
    }
    /** "Adım var, sileyim": sorulan resim kâğıtta, silgi elde. Resim zaten kâğıttaysa yeniden açılmaz (geri al adımları durur) */
    function adiSil(belge, kimlik) {
        const silgi = () => { aracSec('silgi', true); bildir('Adını silgiyle sil.'); };
        if (!belge || kimlik === cizimId) { silgi(); return; }
        birakinca(() => { album.sec(kimlik); cizimAc(belge, kimlik); T.kolayKat(); katCiz(); silgi(); });
    }
    /** belge verilmezse kâğıttaki resim; verilirse albümdeki (kâğıttaki yerinde durur) */
    function indirPenceresi(belge, kimlik) {
        kutuYapistir(); kaydet();
        const t = belge ? M.ac(belge) : T, n = t.b.n, adet = t.b.kareler.length, cok = adet > 1;
        if (t.bos()) { bildir('Önce bir şeyler çiz, sonra indir.'); return; }
        ses('success'); zipOyna('alkis', 2600); indi = false;
        const c = TuvalKagit.resimle(t.duz(cok ? 0 : undefined), n, n, BEYAZ), saydam = h('input', { type: 'checkbox' });
        c.className = 'tv-kucuk tv-hazir-resim';
        let i = 0;
        const z = cok ? setInterval(() => { i = (i + 1) % adet; TuvalKagit.resimle(t.duz(i), n, n, BEYAZ, c); }, M.HIZLAR[t.b.hiz]) : 0;
        pencere('Resmin hazır!', h('div', { class: 'tv-hazir' }, h('div', { class: 'tv-hazir-sahne' }, c, zipResim('alkis_1', 118)), h('div', { class: 'tv-sutun' },
            dugme('indir', 'Resmi indir', birKez(() => indirPng(t, saydam.checked), saydam), { yazi: 'Resmi indir', sinif: 'tv-yesil tv-buyuk' }), cok && dugme('kareler', 'Hareketli indir', birKez(() => indirGif(t, saydam.checked), saydam), { yazi: 'Hareketli indir', sinif: 'tv-buyuk' }),
            h('label', { class: 'tv-onay' }, saydam, h('span', { text: 'Arkası boş olsun (çıkartma gibi)' })),
            gonderVar() && dugme('gonder', 'Bilnet\'e gönder', () => gonder(false, belge, kimlik), { yazi: 'Bilnet\'e gönder', sinif: 'tv-gonder' }))), { sinif: 'tv-kart-orta', kapaninca: () => { clearInterval(z); if (indi) sonra('gonder', () => gonder(true, belge, kimlik), 300); } });
    }

    // ---- Zıp ve fikir kartı ----
    const GORSEL = () => zip && zip.g;
    function zipResim(ad, boy) { const g = GORSEL(); return g && !zip.yok ? g.oge('zip_' + ad, boy, 'tv-zip-r') : null; }
    function zipCiz(ad) {
        const g = GORSEL(), c = el.zipC;
        if (!g || zip.yok || !c || !c.width || zip.ad === ad || el.zip.hidden) return;
        const o = Math.min(2, window.devicePixelRatio || 1), k = c.height / o / 50, x = c.getContext('2d');
        x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, c.width, c.height);
        if (g.ciz(x, 'zip_' + ad, 22 * k, 48.5 * k, k)) zip.ad = ad;
    }
    function zipKur() {
        if (!window.OYUN_GORSEL || !window.OYUN_GORSEL.tuval) return;
        const g = OyunGorsel.ac('tuval', { once: ['zip'] });
        zip = { g, ad: '', hal: 'bak', t: 0, yok: 0 };      // yok: resim inmedi (en son denendiği an)
        // Resim inince stile girer: inmeyen bir arka planı tarayıcı her stil hesabında yeniden ister
        const masa = new Image(), sahne = kok;
        masa.onload = () => sahne.style.setProperty('--masa', `url("${masa.src}")`);
        masa.src = OyunGorsel.yol('tuval', 'masa');
        zipBekle(g.hazir);
        zip.z = setInterval(zipAdim, 420);
    }
    /** Resim inmezse araç Zıp'sız çalışır; arada bir yeniden istenir */
    function zipBekle(soz) {
        const z = zip;
        soz.then(() => { if (kok && zip === z) { z.yok = 0; z.ad = ''; zipAdim(); fikirDugme(); fikirCiz(); } }, () => { z.yok = performance.now(); });
    }
    function zipAdim() {
        if (!zip || document.hidden) return;
        if (zip.yok) { if (performance.now() - zip.yok > RESIM_ARA) { zip.yok = performance.now(); zipBekle(zip.g.yukle('zip')); } return; }
        const t = zip.t++;
        if (azHareket()) { zipCiz({ bak: 'bak_0', alkis: 'alkis_1', dusun: 'dusun_0' }[zip.hal]); return; }
        zipCiz(zip.hal === 'alkis' ? 'alkis_' + (t % 2) : zip.hal === 'dusun' ? 'dusun_' + (t >> 1) % 2 : t % 9 === 7 ? 'bak_2' : 'bak_' + (t >> 1) % 2);
    }
    function zipOyna(hal, ms) { if (!zip) return; zip.hal = hal; zipAdim(); sonra('zip', () => { zip.hal = 'bak'; }, ms); }
    let fikirNo = -1;
    function fikirDegis() {
        let n = fikirNo;
        while (n === fikirNo) n = Math.floor(Math.random() * TuvalVeri.FIKIRLER.length);
        fikirNo = n; ses('flip'); zipOyna('dusun', 3000); fikirCiz();
    }
    function fikirCiz() {
        const m = fikirNo < 0 ? 'Bugün ne çizsem?' : TuvalVeri.FIKIRLER[fikirNo];
        el.balon.replaceChildren(h('p', { text: m }), dugme('fikir', fikirNo < 0 ? 'Fikir ver' : 'Başka fikir', fikirDegis, { yazi: fikirNo < 0 ? 'Fikir ver' : 'Başka' }));
        el.panelFikir.replaceChildren(h('div', { class: 'tv-fikir' }, zipResim('dusun_0', 104), h('div', {}, h('p', { text: m }), h('div', { class: 'tv-kutu-karar' }, dugme('fikir', 'Başka fikir', fikirDegis, { yazi: 'Başka' }), dugme('tamam', 'Çizmeye başla', () => { ses('tap'); panelKapat(); }, { yazi: 'Çizelim', sinif: 'tv-yesil' })))));
    }
    function fikirDugme() { const r = zipResim('yuz', 40); if (r && el.fikirD) el.fikirD.replaceChildren(r); }

    // ---- İlk açılış: el işareti boş kâğıtta bir dalga çizer (yazı okumadan anlaşılsın); ilk dokunuşta biter ----
    function ipucuBasla() {
        if (!T.bos() || album.liste().length) return;
        const im = ikon('el'), n = T.b.n, R = ['#e8332c', '#ff8a1e', '#ffd21f', '#2fae4b', '#2b7de0', '#8a46d6'], N = [];
        im.classList.add('tv-ipucu-el');
        for (let i = 0; i <= 60; i++) { const u = i / 60; N.push([Math.round(n * (0.22 + 0.56 * u)), Math.round(n * (0.52 - 0.17 * Math.sin(u * Math.PI * 2)))]); }
        ipucu = { t0: performance.now(), im };
        el.kagit.append(im);
        const adim = () => {
            if (!ipucu) return;
            const s = azHareket() ? 1 : ((performance.now() - ipucu.t0) / 2600) % 1.35, u = Math.min(1, s);
            ipucu.i = Math.floor(u * 60);
            const [x, y] = K.ekrana(N[ipucu.i][0] + 0.5, N[ipucu.i][1] + 0.5);
            im.style.transform = `translate(${x}px, ${y}px)`;
            K.kirlet();
            if (!azHareket()) ipucu.raf = requestAnimationFrame(adim);
        };
        onizle = (c, ekrana, hc) => { if (ipucu) for (let i = 0; i <= ipucu.i; i++) { const [x, y] = ekrana(...N[i]); c.fillStyle = R[Math.floor(i / 61 * R.length)]; c.fillRect(x, y, hc + 0.5, hc + 0.5); } };
        adim();
    }
    function ipucuBitir() { if (!ipucu) return; cancelAnimationFrame(ipucu.raf); ipucu.im.remove(); ipucu = null; onizle = null; K.kirlet(); }

    // ---- Üst çubuk ----
    function geri() { if (K.mesgul()) return; if (K.kutu) { ses('tap'); kutuVazgec(); return; } oynatDur(); if (T.geri()) { ses('flip'); boyDegistiyse(); degisti(true); } }
    function ileri() { if (K.mesgul() || K.kutu) return; oynatDur(); if (T.ileri()) { ses('flip'); boyDegistiyse(); degisti(true); } }
    let sonBoy = 0;
    function boyDegistiyse() { if (sonBoy !== T.b.n) { K.sigdir(); damgaIzgara(); } }
    function dugmeDurumu() { sonBoy = T.b.n; el.geri.disabled = !T.geriVar() && !K.kutu; el.ileri.disabled = !T.ileriVar(); }
    function ustaDegis() {
        kutuYapistir(); oynatDur(); panelKapat();
        D.usta = !D.usta;
        if (!D.usta) { D.ayna = 0; T.kolayKat(); }          // Kolay'da kat düğmesi yok: görünen kata dönülür
        ses('whoosh'); ayarYaz(); duzen = ''; yerlestir();
    }

    // ---- Yerleşim ----
    function yerlestir() {
        if (!kok) return;
        const W = kok.clientWidth, H = kok.clientHeight;
        if (!W || !H) return;
        const yeniD = W >= 960 && H >= 480 ? 'pc' : W > H * 1.15 ? 'yatay' : 'dik', V = {};
        let kagit, sutun = 7, satir = 2, yanda = false, yanUst = false;
        el.aracYazili = false;
        if (yeniD === 'pc') {
            // Site çubuğu saydam, iki yan sütunun üstünde durur (css: .game-container:has(.tv)); sütunlar onun altından başlar, kâğıt en tepeden
            const bol = W >= 1360, P = bol ? 12 : 8, cubuk = document.getElementById('game-toolbar'), ustPay = cubuk ? Math.max(0, Math.round(cubuk.getBoundingClientRect().bottom - kok.getBoundingClientRect().top) - P + 2) : 0, HA = H - ustPay;
            const yan = W >= 1700 ? 384 : bol ? 356 : 320, d = D.usta ? Math.min(74, Math.floor((HA - 2 * P - 16 - 7 * 6) / 8)) : Math.min(104, Math.floor((HA - 2 * P - 16 - 3 * 10) / 4));
            const arac = D.usta ? 2 * Math.max(62, Math.min(bol ? 74 : 62, d)) + 6 + 16 : bol ? 112 : 88, masa = W - 4 * P - arac - yan, alet = D.usta ? 58 : 0, ikiSira = D.usta && masa < 640 && H - masa > 180;
            const kare = !D.usta ? 0 : ikiSira ? 146 : H >= 620 ? 96 : 76;
            const masaH = H - 2 * P - (kare ? kare + P : 0), YS = 64, kagitUst = Math.min(masa - alet, masaH - 56 - P), kagitYan = Math.min(masa - 2 * (YS + P), masaH);
            yanUst = kagitYan > kagitUst && masaH >= (D.usta ? 464 : 330);    // üst sıradaki düğmeler kâğıdın iki yanına iner: hangisi büyük kâğıt veriyorsa
            kagit = Math.floor(yanUst ? kagitYan : kagitUst);
            kok.classList.toggle('iki-sira', ikiSira);
            const bos_ = yanUst ? masa - kagit - YS - 2 * P : masa - kagit - alet, zipEn = bos_ >= 122 && (!yanUst || masaH >= 300 + Math.min(bos_, 208) * 1.6) ? Math.min(bos_, 208) : 0;
            Object.assign(V, { '--grup': yan >= 356 ? 7 : 6, '--yan': yan + 'px', '--arac': arac + 'px', '--d': d + 'px', '--kare': kare + 'px', '--zip': zipEn + 'px', '--p': P + 'px', '--ustpay': ustPay + 'px', '--sol': (zipEn || YS) + 'px' });
            el.zip.hidden = !zipEn; el.fikirD.hidden = !!zipEn;
            el.damgaBoy = Math.floor((yan - 24 - 3 * 8 - 14) / 4) - 8;
            el.secenekEn = masa - 118 - (zipEn ? 2 : 3) * 58 - 104;   // geri/ileri ile sağdaki düğmelerin arası
            if (yanUst) el.secenekEn = zipEn ? 480 : masaH - 116 - P + 78;   // alt alta: "Hepsini sil" 130 değil 52 yer tutar
            yanda = !yanUst && el.secenekEn < (D.usta ? 262 : 206);        // en geniş ayar (Silgi: kalınlık, Hepsini sil, ayna) sığmıyorsa sağ sütunun başına
            if (yanda) el.secenekEn = yan - 24;
            V['--secen'] = el.secenekEn + 'px';
            if (zipEn) { const boy = Math.min(196, zipEn * 1.12), o = Math.min(2, window.devicePixelRatio || 1); el.zipC.width = Math.round(boy * 0.9 * o); el.zipC.height = Math.round(boy * o); el.zipC.style.width = boy * 0.9 + 'px'; el.zipC.style.height = boy + 'px'; if (zip) { zip.ad = ''; zipAdim(); } }
        } else if (yeniD === 'dik') {
            const P = 8, A = 6, UST = 48, SEC = 46, tam = W - 2 * P, kagitTam = W - 6, en = (c) => (tam - (c - 1) * A) / c;
            const secenekler = en(13) >= 44 ? [[78, 1, 13], [54, 1, 13]] : en(7) >= 44 ? [[78, 2, 7], [54, 2, 7], [54, 1, 6]] : [[54, 1, 6]];
            let arac, renk;
            for (const [a, s, c] of secenekler) {
                arac = a; satir = s; sutun = c; renk = Math.min(56, Math.max(44, en(c)));
                kagit = H - 2 * A - UST - SEC - a - s * renk - (s - 1) * A - 4 * A;
                if (kagit >= tam * 0.95) break;
            }
            el.aracYazili = arac > 60;
            const fazla = Math.max(0, kagit - kagitTam);
            kagit = Math.floor(Math.min(kagitTam, kagit));   // kâğıt düğmelerden taşar, ekranın iki kenarına kadar gider
            renk = Math.min(64, renk + fazla * 0.35 / satir); arac = Math.min(96, arac + fazla * 0.4);
            if (arac >= 74) el.aracYazili = true;
            Object.assign(V, { '--ust': UST + 'px', '--sec': SEC + 'px', '--r': renk + 'px', '--arac': arac + 'px', '--renkler': satir * renk + (satir - 1) * A + 'px' });   // sabit satır: kutu açılınca kâğıt yerinden oynamaz
            el.secenekEn = tam; el.zip.hidden = true; el.fikirD.hidden = false;
            const ustu = A + UST + A + kagit / 2;
            V['--tepsi'] = Math.max(H - (A + UST + A + kagit), Math.min(H - ustu, 470)) + 'px';
            el.damgaBoy = W >= 600 ? 76 : 48;
        } else {
            const P = 6, A = 5;
            kagit = Math.floor(Math.min(H - 2 * P, W * 0.62, W - 3 * 8 - (6 * 44 + 5 * A + 2)));   // sağda altı üst düğme yan yana sığar
            const sag = W - kagit - 3 * 8, d = Math.min(62, Math.max(44, (H - 2 * P - 4 * A) / 5));
            sutun = Math.min(7, Math.floor((sag + A) / (44 + A)));
            el.aracYazili = false;
            Object.assign(V, { '--d': d + 'px', '--r': d + 'px', '--ust': d + 'px', '--sag': sag + 'px' });
            el.secenekEn = sag; el.zip.hidden = true; el.fikirD.hidden = false; el.damgaBoy = 48;
        }
        el.dikey = yanUst;
        kok.classList.toggle('yan-ust', yanUst); kok.classList.toggle('zipli', yanUst && !el.zip.hidden);
        kok.classList.toggle('dar', yeniD === 'dik' && W < 380);
        V['--damga'] = el.damgaBoy + 'px';
        V['--kare-sutun'] = (yeniD === 'yatay' ? W - kagit - 12 : W) - 34 >= 8 * 44 + 7 * 6 ? 8 : 4;   // Canlandır tepsisi: sekiz düğme tek ya da iki sıra
        V['--sutun'] = sutun; V['--satir'] = satir; V['--kagit'] = kagit + 'px';
        el.renkAdet = (sutun - 1) * satir;
        for (const k in V) kok.style.setProperty(k, V[k]);
        if (yeniD !== duzen) {
            duzen = yeniD;
            kok.dataset.duzen = duzen; kok.dataset.kip = D.usta ? 'usta' : 'kolay';
            const pc = duzen === 'pc';
            panelKapat();
            if (pc) { el.yan.prepend(el.renk, el.kutuPanel); el.yanPanel.append(el.panelDamga, el.panelRenk, el.panelKat); kok.insertBefore(el.kareler, el.yan); el.kareler.hidden = !D.usta; } else {
                el.masa.after(el.secenek, el.renk, el.kutuPanel);
                el.tepsiIc.append(el.panelDamga, el.panelRenk, el.panelArac, el.panelKat, el.kareler, el.panelFikir);
            }
            el.alet.hidden = !(pc && D.usta);
            basili(el.usta, D.usta);
            sekmeCiz();
            if (pc) damgaYukle();
        }
        if (duzen === 'pc') { if (yanda) el.yan.prepend(el.secenek); else if (el.secenek.parentNode === el.yan) el.masa.after(el.secenek); }
        aracCiz(); renkCiz(); secenekCiz(); kareCiz(); katCiz(); damgaGrup(); damgaIzgara();
        K.boyutla(kagit);
        dugmeDurumu();
    }

    // ---- Klavye. Ctrl'siz kısayollar da var: yaş sayfasında tam ekranda Ctrl kilitli (js/tam-ekran.js) ----
    function tus(e) {
        if (!kok || !kok.isConnected || el.pencere || e.altKey || (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range')) return;
        const t = e.key.length === 1 ? e.key.toLocaleLowerCase('tr') : e.key, k = K.kutu;
        const yut = () => { e.preventDefault(); e.stopPropagation(); }, ustunde = e.target && e.target.closest ? e.target.closest('button, input, a') : null;
        if (e.ctrlKey || e.metaKey) { if (t === 'z') { yut(); if (e.shiftKey) ileri(); else geri(); } else if (t === 'y') { yut(); ileri(); } return; }
        if (k) {
            if (e.target.type === 'range' && /^(Arrow|Home|End|Page)/.test(t)) return;       // boy sürgüsü kendi tuşlarını kullanır
            if (t === '+' || t === '-') { yut(); K.boyAdimla(t === '+' ? 1 : -1); return; }
            const Y = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[t];
            if (Y) { yut(); k.x += Y[0]; k.y += Y[1]; K.kutuSinir(); K.kirlet(); return; }
            if (t === 'Enter' && !el.kutuPanel.contains(e.target) && (!ustunde || kok.contains(ustunde))) { yut(); kutuYapistir(); return; }   // üst çubuktaki düğmede Enter o düğmenindir
            if (t === ' ' && !ustunde) { yut(); kutuYapistir(); return; }
            if (t === 'Backspace') { yut(); kutuVazgec(); return; }
        }
        if (/^Arrow|^ $|^Enter$/.test(t)) {
            if (document.activeElement === document.body) K.odaklan();   // açılışta odak boştadır (yaş sayfasında Tab da kapalı): tuşlar kâğıdındır
            if (K.tusla(t)) yut();
            return;
        }
        if (e.repeat) return;
        if (t === 'z') geri(); else if (t === 'x') ileri();
        else if (t === '+') K.yakinlas(1.4); else if (t === '-') K.yakinlas(1 / 1.4); else if (t === '0') K.sigdir();
        else if (/^[1-4]$/.test(t)) { D.boy = +t; secenekCiz(); } else {
            const a = ARACLAR.find((q) => q.tus === t);
            if (a && (D.usta || KOLAY.includes(a.id))) aracSec(a.id); else return;
        }
        yut();
    }

    // ---- Parmak bekçisi: tarayıcının vermediği ve çocuğun fazladan yaptığı dokunuşlar ----
    function bekciKur() {
        const katman = (t) => t.closest('dialog, .tv-tepsi, .tv-kutupanel') || kok, yakin = (e, q, ms) => q && e.timeStamp - q.ms < ms && Math.hypot(e.clientX - q.x, e.clientY - q.y) < CIFT_PAY;
        const dugmesi = (e) => { const d = document.elementFromPoint(e.clientX, e.clientY); return d && d.closest('button:not(:disabled), .tv label'); };
        const dur = (e) => { e.preventDefault(); e.stopPropagation(); };
        let ikinci = null, bastik = null, son = null, yut = false;
        // Çift dokunuş: ikincisi, birincinin açtığı pencerenin (ya da kapattığının altındaki kâğıdın) aynı yerdeki başka bir şeyine gitmesin
        const sekti = (e) => yakin(e, son, CIFT_MS) && katman(e.target) !== son.k;
        dinle(kok, 'pointerdown', (e) => { yut = sekti(e); if (yut) dur(e); }, true);
        dinle(kok, 'click', (e) => {
            if (!e.detail) return;                         // klavye
            if (yut || sekti(e) || (e.isTrusted && yakin(e, bastik, 350))) { yut = false; dur(e); return; }
            son = { ms: performance.now(), x: e.clientX, y: e.clientY, k: katman(e.target) };
        }, true);
        dinle(kok, 'click', () => { if (son) son.ms = performance.now(); });   // yavaş cihazda pencere geç açılır: süre iş bitince başlar (dokunuşun anı e.timeStamp'tir)
        // Bir parmak ekranda dururken (avuç, tableti tutan el) tarayıcı öbür parmağın dokunuşundan "click" üretmez: düğmeye biz basarız (üst çubuktakiler de)
        dinle(document, 'pointerdown', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) ikinci = { id: e.pointerId, d: dugmesi(e), x: e.clientX, y: e.clientY, ms: performance.now() }; }, true);
        dinle(document, 'pointerup', (e) => {
            const q = ikinci;
            if (!q || e.pointerId !== q.id) return;
            ikinci = null;
            if (!q.d || q.d !== dugmesi(e) || !yakin(e, q, 900) || !K.duranBirak()) return;
            q.d.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY }));
            bastik = { ms: performance.now(), x: e.clientX, y: e.clientY };
        }, true);
        dinle(kok, 'contextmenu', (e) => { if (!e.target.closest('input[type="text"]')) e.preventDefault(); });   // uzun basış, sağ tık
    }

    // ---- Kuruluş ----
    function init(alan) {
        D = ayarOku();
        album = M.album({ getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) });
        temizlik = []; zamanlar = {}; duzen = ''; acikPanel = null; oyna = null; onizle = null; soruldu = {}; zip = null; ipucu = null; damga = null; fikirNo = -1; saklanmadi = '';
        const kayit = album.aktif(), belge = kayit && M.coz(kayit);
        T = M.ac(belge || M.yeni(32)); cizimId = belge ? kayit.id : null; kirli = false;

        el = { sekme: 'damga' };
        el.ust = h('div', { class: 'tv-ust' }, h('div', { class: 'tv-ust-sol' }, el.geri = dugme('geri', 'Geri al', geri), el.ileri = dugme('ileri', 'İleri al', ileri)),
            h('div', { class: 'tv-ust-sag' }, el.fikirD = dugme('fikir', 'Bugün ne çizsem?', () => { if (acikPanel !== 'fikir') { fikirDegis(); if (duzen === 'pc') { bildir(TuvalVeri.FIKIRLER[fikirNo]); return; } } panelAc('fikir'); }, { sinif: 'tv-fikir-d' }), dugme('resimler', 'Resimlerim', albumPenceresi), el.indirD = dugme('indir', 'Kaydet, indir', () => indirPenceresi()),
                el.usta = dugme('usta', 'Usta görünümü', ustaDegis, { yazi: 'Usta', sinif: 'tv-usta', basili: D.usta })));
        el.arac = h('div', { class: 'tv-arac', role: 'group', 'aria-label': 'Araçlar' });
        el.secenek = h('div', { class: 'tv-secenek', role: 'group', 'aria-label': 'Araç ayarları' });
        el.renk = h('div', { class: 'tv-renk', role: 'group', 'aria-label': 'Renkler' });
        el.kutuPanel = h('div', { class: 'tv-kutupanel', role: 'group', 'aria-label': 'Resmi yerleştir' });
        el.kagit = h('div', { class: 'tv-kagit' });
        el.sigdir = dugme('sigdir', 'Bütün kâğıdı göster', () => { ses('tap'); K.sigdir(); }, { sinif: 'tv-sigdir' }); el.sigdir.hidden = true;
        el.alet = h('div', { class: 'tv-alet' }, dugme('yakin', 'Yakınlaş', () => K.yakinlas(1.5)), dugme('uzak', 'Uzaklaş', () => K.yakinlas(1 / 1.5)), dugme('izgara', 'Kare çizgileri', izgaraDegis, { basili: D.izgara, sinif: 'tv-izgara-d' }), dugme('boy', 'Kâğıt boyu', boyPenceresi));
        el.zip = h('div', { class: 'tv-zip', hidden: true }, el.balon = h('div', { class: 'tv-balon' }), el.zipC = h('canvas', { 'aria-hidden': 'true', class: 'tv-zip-c' }));
        el.masa = h('div', { class: 'tv-masa' }, el.zip, h('div', { class: 'tv-kagit-yer' }, el.kagit, el.sigdir), el.alet);
        el.damgaGrup = h('div', { class: 'tv-gruplar', role: 'group', 'aria-label': 'Resim grupları' });
        el.panelDamga = h('div', { class: 'tv-panel tv-panel-damga' }, el.damgaGrup, el.damgaAd = h('p', { class: 'tv-alt-baslik' }), el.damgaIzgara = h('div', { class: 'tv-damgalar' }));
        el.panelRenk = h('div', { class: 'tv-panel tv-panel-renk' }); el.panelKat = h('div', { class: 'tv-panel' }); el.panelArac = h('div', { class: 'tv-panel', hidden: true }); el.panelFikir = h('div', { class: 'tv-panel', hidden: true });
        el.kareler = h('div', { class: 'tv-kareler', role: 'group', 'aria-label': 'Kareler' });
        el.sekmeler = h('div', { class: 'tv-sekmeler', role: 'group', 'aria-label': 'Panel' });
        el.yan = h('div', { class: 'tv-yan' }, el.sekmeler, el.yanPanel = h('div', { class: 'tv-yan-panel' }));
        el.tepsi = h('div', { class: 'tv-tepsi', hidden: true }, h('div', { class: 'tv-tepsi-ust' }, el.tepsiAd = h('h2'), dugme('kapat', 'Kapat', () => { ses('tap'); panelKapat(); })), el.tepsiIc = h('div', { class: 'tv-tepsi-ic' }));
        kok = h('div', { class: 'tv' }, el.ust, el.arac, el.masa, el.secenek, el.renk, el.kutuPanel, el.kareler, el.yan, el.tepsi);
        alan.append(kok);

        K = TuvalKagit.kur(el.kagit, {
            oturum: () => T, kare: () => (oyna ? oyna.i % T.b.kareler.length : T.kare), sogan: () => (D.usta && D.sogan && !oyna && T.kare > 0 ? T.kare - 1 : -1),
            izgara: () => D.izgara && !oyna, ayna: () => (D.usta && !oyna && (AYNALI.includes(D.arac) || K.kutu) ? D.ayna : 0), onizleme: (c, e, hc) => { if (onizle) onizle(c, e, hc); },
            bas: kagitaBas, kutuBirak: kutuYapistir, kutuBoyu: () => { if (el.boyDurum) el.boyDurum(); }, gorunum: (yakin) => { el.sigdir.hidden = !yakin; },
        });
        GameEngine.setTotal(1);
        bekciKur();
        fikirCiz(); yerlestir(); zipKur();
        ipucuBasla();

        let sira = 0;                                      // yerleşim boyu değiştirir: gözcünün içinde yapılırsa tarayıcı "ResizeObserver loop" hatası verir
        const g = new ResizeObserver(() => { cancelAnimationFrame(sira); sira = requestAnimationFrame(() => yerlestir()); });
        g.observe(kok); temizlik.push(() => { g.disconnect(); cancelAnimationFrame(sira); });
        dinle(document, 'keydown', tus);
        dinle(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden') yedekle(); });
        dinle(window, 'pagehide', yedekle);
    }

    function destroy() {
        if (!kok) return;
        K.birakHepsi(); kutuYapistir(); kaydet();           // yarım iş kaybolmasın
        oynatDur(); ipucuBitir(); clearInterval(sprey);
        if (window.TuvalGonder && window.TuvalGonder.kapat) window.TuvalGonder.kapat();
        if (el.pencere) { const d = el.pencere; el.pencere = null; Dialog.close(d); }
        Object.values(zamanlar).forEach(clearTimeout);
        if (zip) clearInterval(zip.z);
        temizlik.forEach((f) => f()); temizlik = [];
        K.kapat();
        kok.remove(); kok = null; K = null; T = null; zip = null; el = {};
    }

    return { id, levels, init, destroy, durum: () => ({ T, K, D, cizimId }) };
})();
