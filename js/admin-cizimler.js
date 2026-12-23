/* ============================================
   Yönetim paneli — "Çocukların Çizimleri" ve "Ayrılan Parçalar"
   --------------------------------------------
   Okur: RTDB cizimler/* (çocukların gönderdiği resimler), cizimParcalari/* (yöneticinin ayırdığı parçalar). İkisini de
   yalnız yönetici okuyabilir (database.rules.json); buradaki oturum denetimi yalnız gereksiz isteği önler.
   Kayıtlar YABANCI veridir (kimliksiz biri de yazabilir): biçim TuvalMotor.duzOku ile çözülür, bozuksa "Açılamadı"
   kartı olur; hiçbir değer HTML olarak basılmaz, renkler yalnız '#rrggbb' olarak tuvale gider.
   Liste: en yeni PENCERE (300) kayıt bir kerede iner, ekrana 30'ar gelir; daha eskisi istenince iner.
   Temizlik: panel açılınca 1 yıldan eski, beğenilmemiş çizimler silinir. Saat sunucunundur; okunamazsa hiçbir şey silinmez.
   ============================================ */
/* global CizimParca, Dialog, TuvalMotor */
(function () {
    'use strict';

    if (!window.FIREBASE_OK) return;                       // js/admin.js zaten açık mesaj yazar
    const SAYFA = 30, PENCERE = 300, YIL = 365 * 24 * 60 * 60 * 1000, TEMIZLIK_TUR = 40;
    const $ = (id) => document.getElementById(id);
    const hataMetni = (e) => (e && (e.code || e.message)) || 'bilinmeyen hata';

    function el(etiket, oz, ...cocuk) {
        const n = document.createElement(etiket);
        for (const k in oz || {}) {
            if (k === 'class') n.className = oz[k];
            else if (k === 'text') n.textContent = oz[k];
            else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), oz[k]);
            else if (oz[k] != null) n.setAttribute(k, oz[k]);
        }
        n.append(...cocuk.flat().filter((c) => c != null));
        return n;
    }
    const dugme = (metin, is, sinif) => el('button', { type: 'button', class: 'btn btn-sm ' + (sinif == null ? 'btn-ghost' : sinif), text: metin, onclick: is });
    let bildirimSaati = 0;
    function bildir(metin, tur) {
        const t = P && Dialog.isOpen(P.d) ? P.bildirim : $('toast');   // açık pencere üst katmandadır: sayfanın bildirimi altında kalır
        t.textContent = metin;
        t.className = 'toast show ' + (tur || '');
        clearTimeout(bildirimSaati);
        bildirimSaati = setTimeout(() => { t.className = 'toast ' + (tur || ''); }, 2400);
    }
    const tarih = (t) => (typeof t === 'number' && isFinite(t) ? new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'tarih yok');

    /** '#rrggbb' | null dizisini tuvale çizer (kare başına `kat` piksel) */
    function boya(tuval, px, en, boy, kat) {
        const k = kat || 1, ctx = tuval.getContext('2d');
        tuval.width = en * k;
        tuval.height = boy * k;
        px.forEach((r, i) => { if (r) { ctx.fillStyle = r; ctx.fillRect((i % en) * k, Math.floor(i / en) * k, k, k); } });
        return tuval;
    }
    function indir(ad, icerik) {
        const u = URL.createObjectURL(icerik), a = el('a', { href: u, download: ad });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 10000);
    }

    // ── Durum ──
    let acikMi = false, surum = 0;                         // surum: çıkış yapılınca yoldaki yanıtlar boşa düşer
    let suzgec = 'yeni';
    const bosListe = () => ({ kayit: [], bitti: false, gosterilen: SAYFA });
    let L = { yeni: bosListe(), begenilen: bosListe() };
    let parcalar = {};
    let secili = null, gezi = [];                          // büyük penceredeki kayıt ve açıldığı andaki sıra (beğenince sıra bozulmasın)

    function coz(id, o) {
        let c = null;
        try { c = TuvalMotor.duzOku(o); } catch (e) { /* bozuk */ }
        return { id, o: o && typeof o === 'object' ? o : {}, c, t: o && typeof o.t === 'number' ? o.t : 0, begenildi: !!(o && o.d === 'b') };
    }
    const cizimler = () => db.ref('cizimler');
    const listesi = (s) => { const v = s && s.val(); return v && typeof v === 'object' ? Object.keys(v).map((id) => coz(id, v[id])) : []; };
    const yeniUstte = (a, b) => b.t - a.t || (a.id < b.id ? 1 : -1);

    /** Sıradaki pencereyi indirir. Yeni: saate göre, beğenilenler ayıklanır. Beğenilen: işaretine göre. */
    async function getir(tur) {
        const l = L[tur], s = surum;
        let q = cizimler().orderByChild(tur === 'yeni' ? 't' : 'd');
        if (tur === 'yeni') { if (l.son) q = q.endAt(l.son.t, l.son.id); } else if (l.son) q = q.startAt('b').endAt('b', l.son.id); else q = q.equalTo('b');
        const ham = listesi(await q.limitToLast(PENCERE + 1).once('value')), gelen = ham.filter((k) => !l.son || k.id !== l.son.id);
        if (s !== surum) return;
        const sirali = tur === 'yeni' ? gelen.sort(yeniUstte) : gelen.sort((a, b) => (a.id < b.id ? 1 : -1));
        l.bitti = ham.length <= PENCERE;
        if (sirali.length) l.son = sirali[sirali.length - 1];
        const var_ = new Set(l.kayit.map((k) => k.id));
        l.kayit = l.kayit.concat(sirali.filter((k) => !var_.has(k.id) && (tur === 'begenilen' || !k.begenildi))).sort(yeniUstte);
    }

    async function yukle() {
        const s = ++surum;
        L = { yeni: bosListe(), begenilen: bosListe() };
        $('ciz-durum').textContent = 'Çizimler yükleniyor…';
        try {
            let silinen = 0;
            try { silinen = await temizle(s); } catch (e) { console.warn('Eski çizimler silinemedi:', e); }   // liste yine açılsın
            if (s !== surum) return;
            const [, , p] = await Promise.all([getir('yeni'), getir('begenilen'), db.ref('cizimParcalari').once('value')]);
            if (s !== surum) return;
            parcalar = (p && p.val()) || {};
            $('ciz-temizlik').textContent = silinen ? '1 yıldan eski ' + silinen + ' çizim silindi.' : '';
            ciz();
            parcalariCiz();
        } catch (e) {
            if (s !== surum) return;
            console.warn('Çizimler okunamadı:', e);
            $('ciz-durum').textContent = !(window.TuvalVeri && window.TuvalVeri.GONDERME_ACIK) && window.__tuvalGonderDene !== true
                ? 'Resim gönderme şu an kapalı, gelen çizim yok.'
                : 'Çizimler okunamadı (' + hataMetni(e) + '). "Yenile" ile tekrar deneyin.';
        }
    }

    // ── 1 yıl temizliği ──
    async function temizle(s) {
        const kayma = (await db.ref('.info/serverTimeOffset').once('value'));
        const fark = kayma && kayma.val();
        if (typeof fark !== 'number') return 0;            // sunucu saati bilinmiyor: silme
        const sinir = Date.now() + fark - YIL;
        let silinen = 0, son = null;
        for (let i = 0; i < TEMIZLIK_TUR; i++) {
            const q = cizimler().orderByChild('t'), bas = son ? q.startAt(son.t, son.id) : q.startAt(0);   // 0: saati olmayan bozuk kayıt "eski" sayılmaz
            const gelen = listesi(await bas.endAt(sinir).limitToFirst(101).once('value')).filter((k) => k.t <= sinir && (!son || k.id !== son.id));
            if (s !== surum || !gelen.length) break;
            const sil = gelen.filter((k) => !k.begenildi);
            if (sil.length) await cizimler().update(Object.fromEntries(sil.map((k) => [k.id, null])));
            silinen += sil.length;
            son = gelen.sort(yeniUstte)[0];
            if (gelen.length < 100) break;
        }
        return silinen;
    }

    // ── Izgara ──
    const sayi = (l) => l.kayit.length + (l.bitti ? '' : '+');
    function ciz() {
        const l = L[suzgec];
        for (const t of ['yeni', 'begenilen']) {
            const b = $('ciz-' + t);
            b.textContent = (t === 'yeni' ? 'Yeni' : 'Beğenilen') + ' (' + sayi(L[t]) + ')';
            b.classList.toggle('active', suzgec === t);
            b.setAttribute('aria-pressed', String(suzgec === t));
        }
        const gor = l.kayit.slice(0, l.gosterilen);
        $('ciz-durum').textContent = l.kayit.length
            ? 'Toplam ' + sayi(l) + ' çizim, ' + gor.length + ' tanesi gösteriliyor.'
            : (suzgec === 'yeni' ? 'Yeni çizim yok.' : 'Beğenilen çizim yok.');
        $('ciz-izgara').replaceChildren(...gor.map((k) => {
            const kare = k.c && k.c.kareler.length > 1 ? k.c.kareler.length + ' kare' : '';
            const b = el('button', { type: 'button', class: 'ciz-kart', 'data-id': k.id, 'aria-label': (k.c ? 'Çizim' : 'Açılamayan çizim') + ', ' + tarih(k.t) + (kare ? ', ' + kare : ''), onclick: (e) => ac(k, e) },
                k.c ? boya(el('canvas', { 'aria-hidden': 'true' }), k.c.kareler[0], k.c.en, k.c.boy) : el('span', { class: 'ciz-bozuk', text: 'Açılamadı' }));
            if (kare) b.append(el('span', { class: 'ciz-etiket', text: kare }));
            return b;
        }));
        $('ciz-daha').hidden = l.bitti && l.gosterilen >= l.kayit.length;
        $('ciz-toplu').hidden = suzgec !== 'yeni' || !gor.length;
        $('ciz-toplu').textContent = 'Görünen ' + gor.length + ' çizimi sil';
    }
    async function daha() {
        const l = L[suzgec], s = surum;
        l.gosterilen += SAYFA;
        $('ciz-daha').disabled = true;
        try { while (s === surum && !l.bitti && l.kayit.length < l.gosterilen) await getir(suzgec); } catch (e) { bildir('Okunamadı: ' + hataMetni(e), 'bad'); }
        $('ciz-daha').disabled = false;
        if (s === surum) ciz();
    }
    function cikar(idler) { for (const l of [L.yeni, L.begenilen]) l.kayit = l.kayit.filter((k) => !idler.includes(k.id)); }
    async function toplu() {
        const s = surum, idler = L.yeni.kayit.slice(0, L.yeni.gosterilen).map((k) => k.id);
        if (!idler.length || !confirm('Ekranda görünen ' + idler.length + ' yeni çizim silinecek. Geri alınamaz. Emin misiniz?')) return;
        try {
            await cizimler().update(Object.fromEntries(idler.map((id) => [id, null])));
            if (s !== surum) return;
            cikar(idler);
            L.yeni.gosterilen = 0;
            bildir(idler.length + ' çizim silindi.', 'ok');
            await daha();
        } catch (e) { bildir('Silinemedi: ' + hataMetni(e), 'bad'); }
    }

    // ── Büyük görünüm ──
    let P = null;                                          // penceredeki öğeler
    let kareNo = 0, oynat = 0, dik = null, parca = null;   // dik: seçilen dikdörtgen, parca: kesilmiş (düzenlenen) parça
    function pencere() {
        if (P) return P;
        const d = el('dialog', { class: 'dialog ciz-pencere', 'aria-labelledby': 'ciz-baslik' });
        const sayiGir = (ad, etiket) => el('label', {}, etiket, el('input', { type: 'number', inputmode: 'numeric', min: ad === 'x' || ad === 'y' ? 0 : 1, max: 64, 'data-dik': ad, oninput: girdiden }));
        P = {
            d,
            bildirim: el('div', { class: 'toast', role: 'status' }),
            baslik: el('h2', { id: 'ciz-baslik', tabindex: '-1', text: 'Çizim' }),
            bilgi: el('p', { class: 'hint' }),
            sahne: el('div', { class: 'ciz-sahne' }),
            tuval: el('canvas', { class: 'ciz-buyuk', role: 'img', 'aria-label': 'Çizimin büyük hâli. Parça ayırmak için üstünde sürükleyin.' }),
            kutu: el('div', { class: 'ciz-kutu', 'aria-hidden': 'true' }),
            serit: el('div', { class: 'ciz-serit' }),
            oynat: dugme('Oynat', () => oynatDur(!oynat)),
            onceki: dugme('Önceki', () => gez(-1)),
            sonraki: dugme('Sonraki', () => gez(1)),
            begen: dugme('Beğen', begen, ''),
            png: dugme('PNG indir', pngIndir),
            sil: dugme('Sil', sil, 'btn-danger'),
            parcaKap: el('section', { class: 'ciz-parca', 'aria-label': 'Parça ayır' }),
            girdi: el('div', { class: 'ciz-dik' }, sayiGir('x', 'Soldan'), sayiGir('y', 'Üstten'), sayiGir('en', 'En'), sayiGir('boy', 'Boy')),
            parcaTuval: el('canvas', { class: 'ciz-parca-tuval', role: 'img', 'aria-label': 'Ayrılan parça. Üstüne basılan kare silinir.' }),
            disi: dugme('Dışındaki rengi sil', () => { parca = CizimParca.disiniSil(parca); parcaCiz(); }),
            bastan: dugme('Baştan al', () => kesParca()),
            ad: el('input', { id: 'ciz-ad', type: 'text', maxlength: CizimParca.AD_EN_COK, autocomplete: 'off' }),
            grup: el('select', { id: 'ciz-grup' }, el('option', { value: '', text: 'Seçin' }), CizimParca.GRUPLAR.map((g) => el('option', { value: g[0], text: g[1] }))),
            hata: el('p', { class: 'err', role: 'alert' }),
            ekle: dugme('Parçalara ekle', parcaEkle, ''),
        };
        P.duzen = el('div', { class: 'ciz-duzen' },
            el('div', { class: 'ciz-parca-sol' }, P.parcaTuval, el('div', { class: 'ciz-dizi' }, P.disi, P.bastan)),
            el('form', { onsubmit: (e) => { e.preventDefault(); parcaEkle(); } },
                el('div', { class: 'field' }, el('label', { for: 'ciz-ad', text: 'Parçanın adı' }), P.ad),
                el('div', { class: 'field' }, el('label', { for: 'ciz-grup', text: 'Grubu' }), P.grup),
                P.ekle, P.hata));
        P.parcaKap.append(el('h3', { text: 'Parça ayır' }), el('p', { class: 'hint', text: 'Resmin üstünde sürükleyip dikdörtgen çizin ya da sayıları yazın. Alttaki küçük resimde silmek istediğiniz karelere basın.' }), P.girdi, P.duzen);
        P.sahne.append(P.tuval, P.kutu);
        P.arac = el('div', { class: 'ciz-dizi' }, P.begen, P.png, P.sil);
        d.append(el('div', { class: 'ciz-govde' },
            el('div', { class: 'ciz-ust' }, P.baslik, el('div', { class: 'ciz-dizi' }, P.onceki, P.sonraki, dugme('Kapat', () => Dialog.close(d)))),
            P.bilgi, el('div', { class: 'ciz-iki' }, el('div', {}, P.sahne, P.oynat, P.serit, P.arac), P.parcaKap)), P.bildirim);
        document.body.append(d);
        surukle(P.tuval, secimBasla, secimSur);
        surukle(P.parcaTuval, kareSil, kareSil);
        return P;
    }
    /** İşaretçiyi yakalayıp kare koordinatı verir: basla(x, y), sur(x, y) */
    function surukle(tuval, basla, sur) {
        let kim = null;
        const yer = (e) => { const r = tuval.getBoundingClientRect(), k = tuval._kare; return [Math.floor((e.clientX - r.left) / r.width * k.en), Math.floor((e.clientY - r.top) / r.height * k.boy)]; };
        tuval.addEventListener('pointerdown', (e) => {
            if (kim !== null || e.button || !tuval._kare) return;
            e.preventDefault();
            kim = e.pointerId;
            try { tuval.setPointerCapture(kim); } catch (h) { /* yapay olay */ }
            basla(...yer(e));
        });
        tuval.addEventListener('pointermove', (e) => { if (e.pointerId === kim) sur(...yer(e)); });
        for (const t of ['pointerup', 'pointercancel']) tuval.addEventListener(t, (e) => { if (e.pointerId === kim) kim = null; });
    }

    function ac(k, evt) {
        pencere();
        gezi = L[suzgec].kayit.slice();
        goster(k);
        Dialog.open(P.d, { initialFocus: P.baslik, animate: !Dialog.fromKeyboard(evt), onClose: () => { oynatDur(false); secili = null; } });
    }
    function goster(k) {
        oynatDur(false);
        secili = k;
        kareNo = 0;
        const c = k.c, i = gezi.indexOf(k);
        P.d.dataset.id = k.id;
        P.bilgi.textContent = c ? c.en + ' × ' + c.boy + ' kare, ' + (c.kareler.length > 1 ? c.kareler.length + ' karelik canlandırma, ' : '') + tarih(k.t) : 'Bu kayıt bozuk, açılamadı. Silebilirsiniz.';
        P.onceki.disabled = i <= 0;
        P.sonraki.disabled = i >= gezi.length - 1;
        P.begen.textContent = k.begenildi ? 'Beğeniyi kaldır' : 'Beğen';
        for (const o of [P.sahne, P.parcaKap, P.png, P.begen]) o.hidden = !c;
        P.serit.hidden = P.oynat.hidden = !c || c.kareler.length < 2;
        P.serit.replaceChildren(...(c && c.kareler.length > 1 ? c.kareler.map((px, n) => el('button', { type: 'button', class: 'ciz-kare', 'aria-label': (n + 1) + '. kare', onclick: () => { oynatDur(false); kareSec(n); kesParca(); } }, boya(el('canvas', { 'aria-hidden': 'true' }), px, c.en, c.boy))) : []));
        P.ad.value = '';
        P.grup.value = '';
        P.hata.textContent = '';
        dik = null;
        if (c) { kareSec(0); kesParca(); }
    }
    function kareSec(n) {
        const c = secili.c;
        kareNo = n;
        P.tuval._kare = c;
        boya(P.tuval, c.kareler[n], c.en, c.boy);
        P.sahne.style.setProperty('--oran', c.en + ' / ' + c.boy);
        [...P.serit.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    }
    function oynatDur(ac_) {
        clearInterval(oynat);
        oynat = 0;
        if (ac_ && secili && secili.c) { const c = secili.c; oynat = setInterval(() => kareSec((kareNo + 1) % c.kareler.length), TuvalMotor.HIZLAR[c.hiz]); } else if (P && secili && secili.c && dik) kesParca();
        if (P) P.oynat.textContent = oynat ? 'Durdur' : 'Oynat';
    }
    function gez(yon) { const k = gezi[gezi.indexOf(secili) + yon]; if (k) { goster(k); P.baslik.focus({ preventScroll: true }); } }

    async function begen() {
        const k = secili, s = surum, v = k.begenildi ? null : 'b';
        P.begen.disabled = true;
        try {
            await cizimler().child(k.id).child('d').set(v);
            if (s !== surum) return;
            k.begenildi = !!v;
            const [al, ver] = v ? [L.yeni, L.begenilen] : [L.begenilen, L.yeni];
            al.kayit = al.kayit.filter((x) => x !== k);
            ver.kayit = ver.kayit.filter((x) => x !== k).concat(k).sort(yeniUstte);
            P.begen.textContent = v ? 'Beğeniyi kaldır' : 'Beğen';
            bildir(v ? 'Beğenilenlere eklendi.' : 'Beğeni kaldırıldı.', 'ok');
            ciz();
        } catch (e) { bildir('Kaydedilemedi: ' + hataMetni(e), 'bad'); } finally { P.begen.disabled = false; }
    }
    async function sil() {
        const k = secili, s = surum;
        if (!confirm('Bu çizim silinecek. Geri alınamaz. Emin misiniz?')) return;
        try {
            await cizimler().child(k.id).remove();
            if (s !== surum) return;
            const i = gezi.indexOf(k), sonra = gezi[i + 1] || gezi[i - 1];
            gezi = gezi.filter((x) => x !== k);
            cikar([k.id]);
            bildir('Çizim silindi.', 'ok');
            ciz();
            if (secili !== k) return;
            if (sonra) { goster(sonra); P.baslik.focus({ preventScroll: true }); } else Dialog.close(P.d);
        } catch (e) { bildir('Silinemedi: ' + hataMetni(e), 'bad'); }
    }
    function pngIndir() {
        const c = secili.c, ad = 'cizim-' + secili.id.replace(/[^A-Za-z0-9]/g, '').slice(-8) + '.png';
        boya(document.createElement('canvas'), c.kareler[kareNo], c.en, c.boy, Math.ceil(1024 / Math.max(c.en, c.boy))).toBlob((b) => { if (b) indir(ad, b); else bildir('PNG hazırlanamadı.', 'bad'); }, 'image/png');
    }

    // ── Parça ayırma ──
    let ilkX = 0, ilkY = 0;
    const sikistir = (v, a, u) => Math.max(a, Math.min(u, v));
    function secimBasla(x, y) { oynatDur(false); ilkX = x; ilkY = y; secimSur(x, y); }
    function secimSur(x, y) {
        const c = secili.c;
        x = sikistir(x, 0, c.en - 1);
        y = sikistir(y, 0, c.boy - 1);
        dik = { x: Math.min(ilkX, x), y: Math.min(ilkY, y), en: Math.abs(x - ilkX) + 1, boy: Math.abs(y - ilkY) + 1 };
        kesParca();
    }
    function girdiden() {
        const c = secili.c, al = (ad) => parseInt(P.girdi.querySelector('[data-dik="' + ad + '"]').value, 10);
        const x = al('x'), y = al('y'), en = al('en'), boy = al('boy');
        if (![x, y, en, boy].every(Number.isInteger)) return;  // yazarken yarım kalan sayı
        const X = sikistir(x, 0, c.en - 1), Y = sikistir(y, 0, c.boy - 1);
        dik = { x: X, y: Y, en: sikistir(en, 1, c.en - X), boy: sikistir(boy, 1, c.boy - Y) };
        kesParca(true);
    }
    /** Seçimden parçayı yeniden keser (elle silinen kareler geri gelir). Seçim yoksa parça alanı kapalı durur. */
    function kesParca(girdidenMi) {
        const c = secili.c;
        P.hata.textContent = '';
        parca = dik ? CizimParca.kes(c.kareler[kareNo], c.en, c.boy, dik) : null;
        P.kutu.hidden = P.duzen.hidden = !parca;
        if (dik && !girdidenMi) for (const g of P.girdi.querySelectorAll('input')) g.value = dik[g.dataset.dik];
        if (!dik) for (const g of P.girdi.querySelectorAll('input')) g.value = '';
        if (!parca) return;
        const y = (v, u) => (v / u * 100) + '%';
        Object.assign(P.kutu.style, { left: y(dik.x, c.en), top: y(dik.y, c.boy), width: y(dik.en, c.en), height: y(dik.boy, c.boy) });
        parcaCiz();
    }
    function parcaCiz() {
        P.parcaTuval._kare = parca;
        boya(P.parcaTuval, parca.px, parca.en, parca.boy);
        P.parcaTuval.style.aspectRatio = parca.en + ' / ' + parca.boy;
        P.parcaTuval.style.width = 'min(100%, ' + Math.round(180 * Math.min(1, parca.en / parca.boy)) + 'px)';
    }
    function kareSil(x, y) {
        if (x < 0 || y < 0 || x >= parca.en || y >= parca.boy) return;
        parca.px[y * parca.en + x] = null;
        parcaCiz();
    }
    async function parcaEkle() {
        const ad = P.ad.value.trim().replace(/\s+/g, ' '), grup = P.grup.value, s = surum;
        const son = parca && CizimParca.kirp(parca);
        const hata = (m, o) => { P.hata.textContent = m; if (o) o.focus(); };
        if (!son) return hata('Parça boş: resmin üstünde bir yer seçin.');
        if (!ad) return hata('Parçaya bir ad yazın.', P.ad);
        if (!grup) return hata('Grubunu seçin.', P.grup);
        const id = CizimParca.kimlik(ad), kayit = Object.assign({ ad, grup }, CizimParca.yaz(son));
        P.ekle.disabled = true;
        P.hata.textContent = '';
        try {
            await db.ref('cizimParcalari').child(id).set(Object.assign({}, kayit, { t: firebase.database.ServerValue.TIMESTAMP }));
            if (s !== surum) return;
            parcalar[id] = kayit;
            P.ad.value = '';
            bildir('"' + ad + '" parçalara eklendi.', 'ok');
            parcalariCiz();
        } catch (e) { hata('Eklenemedi: ' + hataMetni(e)); } finally { P.ekle.disabled = false; }
    }

    // ── Ayrılan parçalar ──
    function parcalariCiz() {
        const idler = Object.keys(parcalar), ad = Object.fromEntries(CizimParca.GRUPLAR);
        $('parca-durum').textContent = idler.length ? 'Toplam ' + idler.length + ' parça.' : 'Henüz parça ayrılmadı.';
        $('parca-indir').disabled = !idler.length;
        $('parca-liste').replaceChildren(...idler.map((id) => {
            const o = parcalar[id] && typeof parcalar[id] === 'object' ? parcalar[id] : {}, p = CizimParca.oku(o), adi = String(o.ad || id);
            return el('li', { class: 'parca', 'data-id': id },
                p ? boya(el('canvas', { 'aria-hidden': 'true' }), p.px, p.en, p.boy) : el('span', { class: 'ciz-bozuk', text: 'Açılamadı' }),
                el('span', { class: 'parca-ad' }, adi, el('small', { text: Object.hasOwn(ad, o.grup) ? ad[o.grup] : 'Grupsuz' })),
                el('button', { type: 'button', class: 'btn btn-sm btn-ghost', text: 'Sil', 'aria-label': adi + ' parçasını sil', onclick: () => parcaSil(id, adi) }));
        }));
    }
    async function parcaSil(id, adi) {
        const s = surum;
        if (!confirm('"' + adi + '" parçası silinecek. Geri alınamaz. Emin misiniz?')) return;
        try {
            await db.ref('cizimParcalari').child(id).remove();
            if (s !== surum) return;
            delete parcalar[id];
            bildir('Parça silindi.', 'ok');
            parcalariCiz();
        } catch (e) { bildir('Silinemedi: ' + hataMetni(e), 'bad'); }
    }
    function hepsiniIndir() {
        const liste = CizimParca.disari(parcalar);
        indir('cocuk-damgalar.json', new Blob([JSON.stringify(liste, null, 1) + '\n'], { type: 'application/json' }));
        bildir(liste.length + ' parça indirildi.', 'ok');
    }

    // ── Oturum ──
    function birak() {
        if (!acikMi) return;
        acikMi = false;
        surum++;
        if (P && Dialog.isOpen(P.d)) Dialog.close(P.d);
        L = { yeni: bosListe(), begenilen: bosListe() };
        parcalar = {};
        for (const id of ['ciz-izgara', 'parca-liste']) $(id).replaceChildren();
        $('ciz-durum').textContent = '';
        $('ciz-temizlik').textContent = '';
    }
    function kur() {
        for (const t of ['yeni', 'begenilen']) $('ciz-' + t).addEventListener('click', () => { suzgec = t; ciz(); });
        $('ciz-yenile').addEventListener('click', yukle);
        $('ciz-daha').addEventListener('click', daha);
        $('ciz-toplu').addEventListener('click', toplu);
        $('parca-indir').addEventListener('click', hepsiniIndir);
        firebase.auth().onAuthStateChanged((u) => {
            if (!u || u.email !== ADMIN_EMAIL) { birak(); return; }
            if (acikMi) return;
            acikMi = true;
            yukle();
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur); else kur();
})();
