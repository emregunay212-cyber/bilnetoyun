/* ============================================
   OYUN: Kod Macerası (tek kişilik) — dalgıç robot Köpük
   --------------------------------------------
   Çocuk blokları dizer, "Başlat"a basar; Köpük kumda adım adım yürür, incileri alır, sandığı açar.
   6 dünya x 5 bölüm: oklar → inci → Tekrarla → akıntı → istiridye kapısı → Paket. Hub seviyesi = dünya.
   Kurallar: kod-macerasi-motor.js · bölümler: kod-macerasi-bolumler.js · sahne: kod-macerasi-cizim.js · blok dizme, çalıştırma, klavye: kod-macerasi-tezgah.js
   Kayıt: kodmacerasi_ilerleme = { v:1, bolum:{ '1-1':3, … }, hub:{ 1:1 } } (0: "sonra yaparım"; hub: yıldızı yazılan dünya) + hub yıldızı (dünya ortalaması)
   Klavye: oklar · T Tekrarla · 2-5 kaç kez · K Paket · Boşluk ya da Escape kutudan/paketten çık · Sil · Enter Başlat · S Adım · P Dur
   Çevrim içi sürüm (kod-macerasi-mp.js) aynı tezgâhı ve aynı sahneyi kullanır.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if (!window.KmTezgah && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'kod-macerasi');
        location.replace(location.pathname + '?oyun=kod-macerasi');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global KmMotor, KmBolumler, KmTezgah, OyunGorsel */

const KodMacerasi = (() => {
    const id = 'kod-macerasi';
    const levels = window.KmBolumler ? KmBolumler.map((d) => ({ ad: d.ad })) : [{}, {}, {}, {}, {}, {}];   // hub seviyesi = dünya
    const BOLUM = 5, KAYIT = 'kodmacerasi_ilerleme';

    let cb = null, T = null, el = {}, sahne = null;             // T: tezgâh, el: onun düğümleri + bu oyununkiler
    let dunya = 1, no = 0, B = null, H = null, hedef = 0, hiz = 1;
    let kayit = { v: 1, bolum: {} };

    const { h, ikon, resim, ses, kirik } = window.KmTezgah || {};       // eski sekme: sayfa zaten yenileniyor
    const bolumAdi = (d, n) => d + '-' + (n + 1);
    const bloklar = () => B.bloklar || KmBolumler[dunya - 1].bloklar;

    // ---------------------------------------------------------------- kayıt
    function oku() {
        kayit = { v: 1, bolum: {} };
        try {
            const v = JSON.parse(localStorage.getItem(KAYIT) || 'null');
            if (v && typeof v === 'object' && v.bolum && typeof v.bolum === 'object') {
                for (const k in v.bolum) if (/^[1-6]-[1-5]$/.test(k)) kayit.bolum[k] = Math.max(0, Math.min(3, Math.floor(v.bolum[k]) || 0));
                if (v.hub && typeof v.hub === 'object') kayit.hub = v.hub;
            }
        } catch (e) { /* bozuk kayıt: baştan */ }
    }
    function yazKayit() { try { localStorage.setItem(KAYIT, JSON.stringify(kayit)); } catch (e) { /* depolama kapalı */ } }
    /** Son bölümü geçilmiş dünyanın hub yıldızı: beş bölümün ortalaması. */
    const dunyaYildizi = (d) => Math.max(1, Math.min(3, Math.round([0, 1, 2, 3, 4].reduce((a, i) => a + (kayit.bolum[bolumAdi(d, i)] || 0), 0) / BOLUM)));
    /** Biten dünyanın yıldızı hemen yazılır: kutlama sürerken çıkan çocuk onu kaybetmesin. Açılışta yıldızı yazılmamış eski kayıt bir kez
        tamamlanır; yazılan dünya kayit.hub'da durur, yoksa yöneticinin sıfırladığı yıldız her açılışta geri gelirdi. */
    function yildizYaz(L) {
        L = L.filter((d) => kayit.bolum[bolumAdi(d, BOLUM - 1)] !== undefined);
        if (!L.length) return;
        try {
            L.forEach((d) => { Progress.setLevelStars(id, d, dunyaYildizi(d)); kayit.hub = { ...kayit.hub, [d]: 1 }; });
            App.updateStarCounter();
        } catch (e) { return; }
        yazKayit();
    }
    const sira = (ad) => (ad[0] - 1) * BOLUM + (ad[2] - 1);
    const siradan = (n) => bolumAdi(Math.floor(n / BOLUM) + 1, n % BOLUM);
    /** Açık olan en ileri bölüm (geçilen ya da "sonra yaparım" denenin bir sonrası). */
    function enIleri() { return Math.min(29, Math.max(0, ...Object.keys(kayit.bolum).map((k) => sira(k) + 1))); }
    const hazineSay = () => Object.values(kayit.bolum).filter((v) => v > 0).length;
    function devamYeri() {
        const n = enIleri();
        if (!kayit.bolum[siradan(n)]) return siradan(n);
        for (let i = 0; i < 30; i++) if (!kayit.bolum[siradan(i)]) return siradan(i);
        for (let i = 0; i < 30; i++) if (kayit.bolum[siradan(i)] < 3) return siradan(i);
        return '1-1';
    }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, seviye, geriler) {
        destroy();
        cb = geriler;
        dunya = seviye; no = 0;
        if (!geriler.otomatik) hiz = 1;                             // kendiliğinden gelen dünyada seçilen hız sürer
        oku();
        yildizYaz([1, 2, 3, 4, 5, 6].filter((d) => !(kayit.hub && kayit.hub[d])));
        T = KmTezgah.kur(alan, { adim: true, hiz }, {
            ust: ustKur, tus: tusOnce, vardi: kazandi, yanlis: () => cb.onWrong(), inci: inciGoster, yerles: yardimYeri,
            donusBitti(deneme) { yardimKoy(deneme >= 3, deneme >= 6); T.payla(); },        // haritayı örtmez: geniş ekranda harita biraz yukarı kayar, telefonda Program satırındadır
        });
        sahne = T.sahne;
        el = Object.assign(T.el, el);
        el.panel.prepend(el.rafKutu = h('div', { class: 'kms-kutu kms-hazinelik' }, el.rafAd = h('div', { class: 'kms-baslik' }), el.raf = h('div', { class: 'kms-gozler' })));
        GameEngine.setTotal(BOLUM);
        ac(dunya, 0);
        if (seviye === 1 && !geriler.otomatik && Object.keys(kayit.bolum).length) kartAc();
    }

    function destroy() {
        if (T) { hiz = T.hiz; T.kapat(); }
        T = sahne = null;
        el = {};
    }

    /** Sahnenin üstündeki çubuk ve sahneye konan öteki düğümler (tezgâh kurulurken çağrılır). */
    function ustKur(konus) {
        el.dunyaAd = h('span', { class: 'kms-dunya-ad' });
        el.noktalar = h('span', { class: 'kms-noktalar' });
        el.inci = h('span', { class: 'kms-cip kms-inci' });
        const ust = h('div', { class: 'kms-ust' },
            h('div', { class: 'kms-cip kms-dunya' }, el.dunyaAd, el.noktalar), konus,
            h('div', { class: 'kms-ust-sag' }, el.inci, h('button', { type: 'button', class: 'kms-yuvarlak kms-harita-dugme', 'aria-label': 'Haritayı aç', bas: haritaAc }, resim('i_harita'))));
        el.kutlama = h('div', { class: 'kms-kutlama', hidden: '' });
        el.ampul = h('button', { type: 'button', class: 'kms-yardim kms-ampul', hidden: '', 'aria-label': 'İpucu', bas: ipucuVer }, ikon('ampul'), h('span', { text: 'İpucu' }));
        el.atla = h('button', { type: 'button', class: 'kms-yardim kms-atla', hidden: '', bas: atla }, h('span', { text: 'Sonra yaparım' }));
        return [ust, el.kutlama, el.yardim = h('div', { class: 'kms-yardimlar' }, el.ampul, el.atla)];
    }
    /** Yardım düğmeleri telefonda Program satırındadır. Sahnenin altında kapladıkları yeri (px) verir. */
    function yardimYeri(telefon) {
        const yer = telefon ? el.baslik : el.sahne;
        if (el.yardim.parentNode !== yer) yer.insertBefore(el.yardim, telefon ? el.sayac : null);
        return telefon ? 0 : el.yardim.offsetHeight;
    }

    function yardimKoy(ampul, atlama) {
        el.ampul.hidden = !ampul; el.atla.hidden = !atlama;
        el.program.dataset.yardim = ampul + atlama;                 // 0 | 1 | 2 düğme
    }

    // ---------------------------------------------------------------- bölüm
    function ac(d, n) {
        dunya = d; no = n;
        B = KmBolumler[d - 1].bolumler[n];
        H = KmMotor.kur(B);
        hedef = KmMotor.say(KmMotor.oku(B.cozum), (B.paket || '').split(''));
        el.kutlama.hidden = true;
        yardimKoy(0, 0);
        el.rafKutu.hidden = /paket|hepsi/.test(bloklar());
        T.bolum({ B, H, hedef, bloklar: bloklar(), dunya: d, tohum: d * 10 + n });
        el.dunyaAd.textContent = KmBolumler[d - 1].ad;
        el.noktalar.replaceChildren(...KmBolumler[d - 1].bolumler.map((_, i) => h('i', { class: i === n ? 'simdi' : kayit.bolum[bolumAdi(d, i)] ? 'bitti' : '' })));
        el.noktalar.setAttribute('aria-label', `${n + 1}. bölüm, 5 bölümden`);
        el.noktalar.setAttribute('role', 'img');
        el.tuval.setAttribute('aria-label', `${KmBolumler[d - 1].ad}, ${n + 1}. bölüm: ${H.en} sütun, ${H.boy} satır kumluk. Köpük'ü sandığa götür.`);
        el.kok.dataset.bolum = bolumAdi(d, n);
        rafCiz();
        T.payla();
    }
    /** Geniş ekranda bu dünyanın hazine rafı: bulunan parlar, bulunmayan gölge olarak bekler. */
    function rafCiz(yeni) {
        const D = KmBolumler[dunya - 1], bulunan = D.bolumler.filter((_, n) => kayit.bolum[bolumAdi(dunya, n)] > 0).length;
        el.rafAd.replaceChildren(h('span', { text: 'Hazinelerim' }), h('span', { class: 'kms-sayac', text: `${bulunan}/${BOLUM}` }));
        el.raf.replaceChildren(...D.bolumler.map((_, n) => {
            const var_ = kayit.bolum[bolumAdi(dunya, n)] > 0;
            return h('span', { class: (var_ ? 'var' : 'yok') + (n === yeni ? ' yeni' : '') }, sahne.hazineResmi(`${dunya - 1}${n}`, 56));
        }));
    }
    function inciGoster(alinan) {
        el.inci.hidden = !H.inciler.length;
        if (H.inciler.length) el.inci.replaceChildren(h('b', { class: 'kms-inci-top' }), `${alinan}/${H.inciler.length}`);
        el.inci.setAttribute('aria-label', `${alinan} inci alındı, ${H.inciler.length} inci var`);
    }

    // ---------------------------------------------------------------- sonuç
    function kazandi(n, y) {
        const ad = bolumAdi(dunya, no), R = sahne.robot;
        kayit.bolum[ad] = Math.max(kayit.bolum[ad] || 0, y);
        yazKayit();
        yildizYaz([dunya]);
        R.hal = 'sevinc'; R.t = 0; R.yon = 'D';
        sahne.sandikAc(`${dunya - 1}${no}`);
        cb.onCorrect();
        T.soyle(y === 3 ? 'Süper! En kısa program bu.' : `Sandık açıldı! ${hedef} blokla da olur.`, 'iyi');
        el.kutlama.replaceChildren(...[1, 2, 3].map((i) => h('img', { onerror: kirik, src: OyunGorsel.yol('ortak', 'yildiz'), alt: '', class: i <= y ? 'dolu' : 'sonuk', style: `--g:${i}` })));
        el.kutlama.hidden = false;
        yardimKoy(0, 0);
        el.noktalar.children[no].className = 'simdi bitti';
        rafCiz(no);
        if (no < BOLUM - 1) T.sonra(() => ac(dunya, no + 1), 2.3);
        else T.sonra(dunyaBitti, 1.2);                                // geçişi hub yapar (yazı + sıradaki dünya)
    }
    function dunyaBitti() { cb.onComplete(dunyaYildizi(dunya)); }

    // ---------------------------------------------------------------- yardım
    function ipucuVer() {
        const r = KmMotor.calistir(H, KmMotor.oku(B.cozum), (B.paket || '').split('')), K = [];
        for (const a of r.adimlar) for (const o of a.olaylar) if ((o.tip === 'yuru' || o.tip === 'surukle') && K.length < 3) K.push({ x: o.x, y: o.y });
        if (!T.duzenle()) return;
        sahne.ipucu(K);
        ses('star');
        T.soyle('Parlayan karelerden başla!');
        T.ciz();
    }
    function atla() {
        if (!T.duzenlenir()) return;
        const ad = bolumAdi(dunya, no);
        if (kayit.bolum[ad] === undefined) kayit.bolum[ad] = 0;
        yazKayit();
        yildizYaz([dunya]);
        ses('tap');
        if (no < BOLUM - 1) ac(dunya, no + 1);
        else { T.durumKoy('kutla'); dunyaBitti(); }
    }

    // ---------------------------------------------------------------- kart ve harita
    function kartAc() {
        const y = devamYeri(), bitti = hazineSay();
        T.durumKoy('kart');
        el.kart = h('div', { class: 'kms-perde' }, h('div', { class: 'kms-kart', role: 'dialog', 'aria-label': 'Kod Macerası' },
            h('div', { class: 'kms-kart-kopuk' }, resim('kopuk_portre')),
            h('h2', { text: 'Köpük seni bekliyor!' }),
            h('p', { text: bitti ? `30 deniz hazinesinin ${bitti} tanesi sende.` : 'Deniz dibinde 30 sandık var.' }),
            h('button', { type: 'button', class: 'kms-dugme kms-basla kms-devam', birak: () => git(y) }, ikon('oynat'), h('span', { text: `Devam et: ${y[0]}. dünya, ${y[2]}. bölüm` })),
            h('button', { type: 'button', class: 'kms-dugme kms-ikinci', birak: () => { kartKapat(); haritaAc(); } }, resim('i_harita'), h('span', { text: 'Harita' }))));
        el.kok.append(el.kart);
        T.perde(true);
        el.kart.querySelector('.kms-devam').focus({ preventScroll: true });
    }
    function kartKapat() { if (el.kart) { el.kart.remove(); el.kart = null; T.perde(false); } if (T.durum === 'kart') T.durumKoy('bekle'); }

    function haritaAc() {
        if (T.durum === 'kutla' || el.harita) return;
        T.dur();
        ses('tap');
        const ileri = enIleri(), simdi = bolumAdi(dunya, no);
        el.harita = h('div', { class: 'kms-perde kms-harita', role: 'dialog', 'aria-label': 'Deniz haritası' },
            h('div', { class: 'kms-harita-ust' }, h('h2', { text: 'Deniz Haritası' }), h('span', { class: 'kms-cip', text: `${hazineSay()}/30 hazine` }),
                h('button', { type: 'button', class: 'kms-yuvarlak', 'aria-label': 'Haritayı kapat', birak: haritaKapat }, ikon('carpi'))),
            h('div', { class: 'kms-dunyalar' }, KmBolumler.map((D, d) => h('section', { class: 'kms-ada kms-ada-' + (d + 1) }, h('h3', { text: `${d + 1}. ${D.ad}` }), h('div', { class: 'kms-raf' }, D.bolumler.map((_, n) => {
                const ad = bolumAdi(d + 1, n), y = kayit.bolum[ad], acik = sira(ad) <= ileri;
                return h('button', { type: 'button', class: 'kms-goz' + (y ? ' var' : '') + (ad === simdi ? ' simdi' : ''), disabled: acik ? null : '', 'aria-label': `${d + 1}. dünya ${n + 1}. bölüm` + (y ? `, ${y} yıldız` : acik ? '' : ', kilitli'), birak: () => git(ad) },
                    y ? sahne.hazineResmi(`${d}${n}`, 84) : acik ? h('b', { text: n + 1 }) : ikon('kilit'),
                    y ? h('span', { class: 'kms-goz-yildiz' }, [1, 2, 3].map((i) => ikon('yildiz', i <= y ? '' : 'sonuk'))) : null);
            }))))));
        el.kok.append(el.harita);
        T.perde(true);
        const s = el.harita.querySelector('.simdi') || el.harita.querySelector('.kms-goz');
        s.focus({ preventScroll: true });
        s.scrollIntoView({ block: 'nearest' });
    }
    function haritaKapat() { if (el.harita) { el.harita.remove(); el.harita = null; T.perde(false); ses('pop'); } }

    function git(ad) {
        kartKapat(); haritaKapat();
        const d = +ad[0], n = ad[2] - 1;
        if (d !== dunya) cb.onLevelPick(d);
        GameEngine.setTotal(BOLUM);
        ac(d, n);
    }

    /** Kart ya da harita açıkken tuşlar onundur. */
    function tusOnce(e, dugmenin) {
        if (!el.harita && !el.kart) return false;
        if ((e.key === 'Backspace' || e.key === 'Escape') && el.harita) { e.preventDefault(); haritaKapat(); }
        else if (e.key === 'Enter' && !dugmenin) { e.preventDefault(); if (!e.repeat) (el.harita || el.kart).querySelector('.simdi, .kms-devam').click(); }       // boşa dokununca odak düğmeden kalkıyor
        return true;
    }

    /** Testler için: anlık görünüm (yalnız okur). */
    function bak() {
        return T && { dunya, bolum: no + 1, ...T.bak() };
    }

    return { id, levels, init, destroy, bak };
})();
