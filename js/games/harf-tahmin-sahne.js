/* ============================================
   HARF TAHMİN — Işıklı Tabela: ekran (sahne). Kural bilmez; çevrim içi maç da "Zıp'la oyna" da aynı ekranı kullanır.
   --------------------------------------------
   Akşamüstü çarşı: BÜYÜK tabela çocuğun yakacağı, KÜÇÜK tabela kendi sözcüğü (harfleri okunur, rakip buldukça yanar).
   Yuvarlak ampul ünlü, köşeli ampul ünsüz; bilinmiyorsa (kalip null) yansız biçim, harfi yanınca belli olur. Yedek ampul kutusu kalan yanlış hakkıdır.

   S = HarfTahminSahne.kur(kap, { kalip:[bool], benim:'KALEM', hak, ben:'zip'|'top', buyukAd, vitrin, kucukVitrin })
     S.klavye                 harf klavyesinin konacağı öğe
     S.yak(yan, harfler, { harf, tuş })   yan 'buyuk'|'kucuk'; harfler: yer başına harf ya da null (yanmayan); yalnız yeni olanlar canlanır
     S.kalan(sen, onun)       yedek ampuller; azalınca biri "pıt" diye söner (null: sınırsız)
     S.sira(bende, yazi)  S.soz(yazi, { dugme:[yazı, iş], kalici })  S.poz('ben'|'o', ad, ms)  S.el(harf|null)
     S.sonuc(oge)             klavyenin yerine sonuç kartı      S.yoket()
   Yerleşim: yerles() alanı ölçer; [data-duzen] genis | dik | yatay, [data-sikisik] karakterlere yer yok. Klavye her boyda bütünüyle ekrandadır:
   söz iki satırlık yerini baştan alır, tabelalar kalan yere göre küçülür.
   Resimler js/gorsel/harf-tahmin.js (Blender); inmezse .duz: aynı ekran düz renk ve biçimlerle.
   ============================================ */
/* global OyunGorsel */
window.HarfTahminSahne = (() => {
    'use strict';
    const id = 'harf-tahmin', M = window.HarfTahminMotor;
    const POZLAR = ['dur', 'uzan', 'sevinc', 'pit', 'dusun'];
    const AZ = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const h = (etiket, sinif, ust, yazi) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; if (ust) ust.append(e); return e; };
    const kis = (az, x, cok) => Math.max(az, Math.min(x, cok));
    const ETIKET = 72, ETIKET_ARA = 8;      // küçük tabelanın solundaki "Senin tabelan" ve tabelayla arası; css'e --etiket, --etiket-ara diye gider
    const TAZE = 600;

    /** Yeni gelen ekran ilk anda dokunuş almaz: düğmeye iki kez hızlı basan çocuğun ikinci dokunuşu, onun yerine gelen tuşa düşmesin */
    function taze(oge) {
        const no = oge.dataset.taze = String(Math.random());
        setTimeout(() => { if (oge.dataset.taze === no) delete oge.dataset.taze; }, TAZE);
    }

    /* ---- resimler ---- */
    const tablo = () => (window.OYUN_GORSEL || {})[id];
    const yol = (ad) => OyunGorsel.yol(id, ad);
    const ortak = (ad) => OyunGorsel.yol('ortak', ad);
    // Bu resimler inince düz biçimler kalkar; biri inmezse ekran düz biçimlerle kalır (yarı resimli ekran olmasın)
    const TEMEL = ['levha', 'ampul_u0', 'ampul_u1', 'ampul_k0', 'ampul_k1', 'ampul_b0', 'yedek'];
    let temel = null;
    function resimler(kok) {
        if (!tablo() || !window.OyunGorsel) return;
        for (const ad of Object.keys(tablo().tek)) kok.style.setProperty('--r-' + ad, `url("${yol(ad)}")`);
        temel = temel || Promise.all(TEMEL.map((ad) => new Promise((tamam, hata) => { const r = new Image(); r.onload = tamam; r.onerror = hata; r.src = yol(ad); }))).catch((e) => { temel = null; throw e; });
        temel.then(() => kok.classList.remove('duz'), () => {});
    }
    /** İnmeyen <img> kırık resim simgesi göstermesin */
    function resim(ad, sinif, ust, kaynak) {
        const i = h('img', sinif, ust);
        i.alt = ''; i.draggable = false; i.decoding = 'async';
        i.onerror = () => { i.style.visibility = 'hidden'; };
        if (kaynak || tablo()) i.src = kaynak || yol(ad); else i.style.visibility = 'hidden';
        return i;
    }

    const tur = (u) => (u === null ? 'belirsiz' : u ? 'unlu' : 'unsuz');
    /** Ampul dizisi. kalip: ünlü mü; yazi verilirse harfler sönükken de okunur */
    function dizi(ust, kalip, yazi) {
        const d = h('div', 'it-dizi', ust);
        d.setAttribute('role', 'img');
        d.style.setProperty('--n', kalip.length);
        kalip.forEach((u, i) => { const a = h('span', 'it-ampul', d); a.dataset.tur = tur(u); h('b', '', a, yazi ? yazi[i] : ''); });
        return d;
    }

    function kur(kap, A) {
        kap.innerHTML = '';
        const n = A.kalip.length, kok = h('div', 'mp-game it duz', kap), zaman = new Set();
        const later = (f, ms) => { const t = setTimeout(() => { zaman.delete(t); f(); }, ms); zaman.add(t); return t; };
        kok.style.setProperty('--n', n);
        kok.style.setProperty('--etiket', ETIKET + 'px');
        kok.style.setProperty('--etiket-ara', ETIKET_ARA + 'px');
        taze(kok);
        resimler(kok);
        kok.addEventListener('contextmenu', (e) => e.preventDefault());      // uzun basınca tarayıcı menüsü açılmasın
        const arka = h('div', 'it-arka', kok), onlar = [h('div', 'it-on it-on1', kok), h('div', 'it-on it-on2', kok)];
        arka.setAttribute('aria-hidden', 'true');
        h('div', 'it-isikip', arka);
        onlar.forEach((o, i) => { o.setAttribute('aria-hidden', 'true'); 
            const v = [A.vitrin, A.kucukVitrin][i], c = h('div', 'it-camlar', o);
            for (let k = 0; k < 4; k++) { const m = h('span', 'it-cam', c); for (let j = 0; j < 3; j++) resim('v_' + v, 'it-mal', m); }      // sığmayan cam alt satıra iner, görünmez
            h('div', 'it-tente', o);
        });

        const rozet = h('span', 'mp-turn-badge it-sira', kok);
        const kutu = h('div', 'it-kutu', kok), yedekler = h('span', 'it-yedekler', kutu), sayi = h('b', 'it-sayi', kutu);
        kutu.setAttribute('role', 'img');
        if (A.hak) { for (let i = 0; i < A.hak; i++) h('i', '', yedekler); kutu.style.setProperty('--hak', A.hak); } else { h('i', '', yedekler); kutu.classList.add('sinirsiz'); }

        const tabela = (sinif, ad, kalip, yazi, kimlik) => {
            const t = h('section', 'it-tabela ' + sinif, kok), b = h('h3', '', t, ad), d = dizi(h('div', 'it-levha', t), kalip, yazi);
            d.id = kimlik;
            return { t, b, d, yanan: Array(kalip.length).fill(null), ad };
        };
        const buyuk = tabela('it-buyuk', A.buyukAd, A.kalip, null, 'my-reveal');
        const kucuk = tabela('it-kucuk', 'Senin tabelan', M.kalip(A.benim), Array.from(A.benim), 'op-reveal');
        const yanlar = { buyuk, kucuk };

        const kisi = {};
        for (const [kim, ad] of [['ben', A.ben], ['o', A.ben === 'top' ? 'zip' : 'top']]) {
            const k = h('div', `it-kisi it-${kim}`, kok);
            k.setAttribute('aria-hidden', 'true');
            resim('merdiven', 'it-merdiven', k);
            const g = h('div', 'it-govde', k), R = {};
            for (const p of POZLAR) { R[p] = resim(`${ad}_${p}`, 'it-poz', g); R[p].hidden = p !== 'dur'; }
            kisi[kim] = { k, g, R, suan: 'dur', t: 0 };
        }
        const onunKalan = h('span', 'it-onun', kisi.o.k);
        h('i', '', onunKalan); h('b', '', onunKalan);

        const sag = h('div', 'it-sag', kok), soz = h('div', 'it-soz', sag), sozYazi = h('p', '', soz);      // it-sag yalnız yatık telefonda bir sütundur
        soz.setAttribute('role', 'status');
        const alt = h('div', 'it-alt', sag), klavye = h('div', 'it-klavye', alt);
        let el = null, elHarf = null, kalanlar = null, sonucta = false, sozSaati = 0;

        /* ---- yerleşim ---- */
        /** Sonuç kartı: önce olduğu gibi; anlamlar sığmazsa küçük yazıyla; yine sığmazsa kendi kelimesinin anlamı yazılmaz */
        function kartSigdir() {
            const L = alt.querySelector('.it-anlamlar');
            for (const k of ['tam', 'kucuk', 'kisa']) { kok.dataset.kart = k; if (!L || L.scrollHeight <= L.clientHeight + 1) return; }
        }
        /** Uzun adlı arkadaş ("Muhammed seçiyor…") dar ekranda kesilmesin: küçük yazıyla, gerekirse iki satır */
        function rozetSigdir() {
            rozet.classList.remove('dar');
            rozet.classList.toggle('dar', rozet.scrollWidth > rozet.clientWidth + 1);
        }
        function yerles() {
            const W = kok.clientWidth, H = kok.clientHeight;
            if (!W || !H) return;
            const duzen = W >= 900 && H >= 430 ? 'genis' : W > H * 1.15 && H < 520 ? 'yatay' : 'dik', bitti = kok.classList.contains('bitti');
            kok.dataset.duzen = duzen;
            // Aşağı yuvarlanır: yukarı yuvarlanan ampuller toplamda bir piksel taşıp alt sıraya sarar
            const cizgi = (s) => { for (const [ad, v] of Object.entries(s)) kok.style.setProperty(ad, typeof v === 'number' ? Math.floor(v * 10) / 10 + 'px' : v); };
            const ara = (s) => Math.max(3, s * 0.09), pay = (s) => s * 0.2 + 5;                 // ampullerin arası, levhanın iç payı
            /** `en` piksele yan yana k ampul: k*s + (k-1)*ara(s) + 2*pay(s) = en. s: üst sınır */
            const enden = (en, s, k = n) => { const a = (en - 10) / (k + 0.4 + 0.09 * (k - 1)); return Math.min(s, a * 0.09 >= 3 ? a : (en - 10 - 3 * (k - 1)) / (k + 0.4)); };
            const olcu = (s1, s2, kisi) => cizgi({ '--s1': s1, '--s2': s2, '--p1': pay(s1), '--p2': pay(s2), '--a1': ara(s1), '--a2': ara(s2), '--kisi': kisi });
            let mini = false, sikisik = false, satir = 1, satir2 = 1, ufuk = 0;
            cizgi({ '--boy': H });
            if (duzen === 'genis') {
                cizgi({ '--klavye': Math.min(720, W - 2 * kis(130, W * 0.16, 330)), '--soz': 38, '--soz-yazi': '' });
                if (bitti) kartSigdir();
                const altB = alt.offsetHeight, R = H - altB - 150;
                const s1 = enden(W * 0.545 - 24, kis(44, R * 0.34, 230));
                olcu(s1, enden(W * 0.34 - 12, s1 * 0.74), kis(120, H * 0.37, 400));
                kok.dataset.etiket = 'ust';
            } else {
                const yatik = duzen === 'yatay', en = yatik ? W - kis(384, W * 0.5, 470) - 24 : W - 16;
                cizgi({ '--sol': en });
                if (bitti) kartSigdir();
                const altB = alt.offsetHeight, dar = yatik && H - altB < 72;      // yatıkta söz klavyenin üstündedir
                cizgi({ '--soz': dar ? 34 : yatik || W < 560 ? 50 : 38, '--soz-yazi': dar ? '14px' : '' });
                mini = yatik ? en < 290 : !bitti && H - altB < 230;                // söz rozetin satırına geçer (dik), sandık tek ampul + sayı olur
                kok.toggleAttribute('data-mini', mini);
                rozetSigdir();
                const stil = getComputedStyle(kok), px = (ad) => parseFloat(stil[ad]) || 0, ust = Math.max(rozet.offsetHeight, kutu.offsetHeight, 30);
                const R = H - px('paddingTop') - px('paddingBottom') - ust - (yatik ? 3 : 5) * px('rowGap') - (yatik ? 0 : altB + (mini || bitti ? 0 : soz.offsetHeight));      // iki tabelaya kalan boy
                sikisik = mini || (yatik ? R < 255 || en < 370 : R < 200);
                // Yatık küçük telefonda ampul 30 pikselin altına inecekse uzun kelime iki sıra olur
                if (yatik && enden(en, 60) < 30) { satir = 2; if (enden(en, 60) < 20) satir2 = 2; }
                const k1 = Math.ceil(n / satir), k2 = Math.ceil(n / satir2), yan = sikisik && !yatik, tek = bitti && yan;      // tek: küçük tabela gizli, kelime kartta
                const e2 = yan ? Math.min(en, 620) - ETIKET - ETIKET_ARA : Math.min(en, 620) - (!sikisik && n < 7 ? 150 : 0);      // iki yanda karakterlere yer
                const boy = (s, r) => r * s + (r - 1) * ara(s) + 2 * pay(s) + 2, tepe = (yan ? 0 : 19) + (sikisik ? 0 : 20);
                let s1 = enden(Math.min(en, 740), kis(30, tek ? (R - 14) / 1.4 : R * (sikisik ? 0.46 : 0.3) / satir, 150), k1), s2 = Math.min(enden(e2, kis(24, R * (sikisik ? 0.27 : 0.17) / satir2, 64), k2), yatik ? s1 * 0.85 : 64);
                const toplam = () => boy(s1, satir) + (tek ? 0 : boy(s2, satir2) + tepe);
                for (let i = 0; i < 16 && toplam() > R; i++) { s1 = Math.max(24, s1 * 0.94); s2 = Math.max(20, s2 * 0.94); }
                // Karakterler küçük tabelanın iki yanındaki boşlukta durur; yan dar ise yalnız üstündeki sıraya sığar
                const b2 = boy(s2, satir2), yanBos = (en - (k2 * s2 + (k2 - 1) * ara(s2) + 2 * pay(s2))) / 2 - 4, orta = R - boy(s1, satir) - b2 - tepe - 4;
                const yanda = Math.min(orta + b2 + 18, yanBos / 0.875, 320), ustte = Math.min(orta, (en - 20) / 2 / 0.875, 320), kisi = Math.max(40, yanda, ustte);
                kok.toggleAttribute('data-kisisiz', kisi < 56);      // küçücük kalacaksa hiç çizilmez
                ufuk = yatik ? Math.min(H * 0.78, H - (ustte >= yanda ? b2 + 18 + kisi * 0.3 : 0)) : 0;
                cizgi({ '--kisi-alt': ustte >= yanda ? b2 + 18 : 0, '--ip': ust + boy(s1, satir) + 40 });
                kok.toggleAttribute('data-ferah', orta > 150);      // gökte yer var: ışık ipi
                olcu(s1, s2, kisi);
                kok.dataset.etiket = yan ? 'yan' : 'ust';
            }
            kok.style.setProperty('--k1', Math.ceil(n / satir));
            kok.style.setProperty('--k2', Math.ceil(n / satir2));
            kok.toggleAttribute('data-sikisik', sikisik);
            kok.toggleAttribute('data-mini', mini);
            // Zemin sözün hizasından başlar (yatıkta söz yukarıdadır); dükkânda tente büyük tabelanın hemen altına asılır
            const yer = (e) => e.getBoundingClientRect(), k0 = yer(kok), s0 = yer(soz.offsetParent && !bitti ? soz : alt);
            cizgi({ '--ufuk': ufuk || Math.max(H * 0.3, s0.top - k0.top - 6) });
            if (duzen === 'genis') {
                const R = onlar.map((o, i) => [o, yer([buyuk, kucuk][i].t), yer(o)]);
                R.forEach(([o, t, q]) => o.style.setProperty('--ust', Math.round(t.bottom - q.top + 8) + 'px'));
                kok.classList.toggle('camsiz', R.some(([, t, q]) => q.bottom - t.bottom < 112));      // alçak kalan cam ince şerit gibi durur: iki dükkânda da çizilmez
            }
            elYeri();
        }
        let kare = 0;
        const yenile = () => { cancelAnimationFrame(kare); kare = requestAnimationFrame(() => { if (kok.isConnected) yerles(); }); };
        const gozcu = typeof ResizeObserver === 'function' ? new ResizeObserver(yenile) : null;
        if (gozcu) { gozcu.observe(kok); gozcu.observe(alt); gozcu.observe(soz); gozcu.observe(rozet); } else window.addEventListener('resize', yenile);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(yenile);

        /* ---- ampuller ---- */
        function okunus(y) {
            y.d.setAttribute('aria-label', `${y.ad}: ${Array.from(y.d.children).map((a, i) => (a.classList.contains('yanik') ? a.textContent : y === kucuk ? `${a.textContent} (sönük)` : { unlu: 'sönük ünlü', unsuz: 'sönük ünsüz', belirsiz: 'sönük' }[a.dataset.tur])).join(', ')}`);
        }
        /** Harf, basılan tuştan yanacağı ampullere uçar: harfin tabeladaki BÜTÜN yerleri birden yanar */
        function ucur(harf, kaynak, hedefler) {
            const r = kaynak && kaynak.getBoundingClientRect(), k0 = kok.getBoundingClientRect();
            if (!r || !r.width || AZ() || !kok.animate) return 0;
            for (const a of hedefler) {
                const q = a.getBoundingClientRect(), u = h('span', 'it-ucan', kok, harf), x = r.left + r.width / 2 - k0.left, y = r.top - k0.top;
                const X = q.left + q.width / 2 - k0.left, Y = q.top + q.height / 2 - k0.top;
                const an = u.animate([{ transform: `translate(${x}px,${y}px) scale(.8)`, opacity: 1 }, { transform: `translate(${(x + X) / 2}px,${Math.min(y, Y) - 26}px) scale(1.15)`, opacity: 1, offset: .55 }, { transform: `translate(${X}px,${Y}px) scale(1)`, opacity: .9 }], { duration: 300, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
                an.onfinish = an.oncancel = () => u.remove();
                later(() => u.remove(), 700);
            }
            return 270;
        }
        function yak(yan, harfler, { harf = '', kaynak = null, sonradan = false } = {}) {
            const y = yanlar[yan], C = Array.from(y.d.children), yeni = C.filter((a, i) => harfler[i] && !y.yanan[i]);
            const gecikme = yeni.length && harf ? ucur(harf, kaynak, yeni) : 0;
            yeni.forEach((a, k) => {
                const i = C.indexOf(a);
                y.yanan[i] = harfler[i];
                if (yan === 'buyuk') a.firstChild.textContent = harfler[i];
                if (a.dataset.tur === 'belirsiz') a.dataset.tur = tur(M.unlu(harfler[i]));
                a.style.setProperty('--g', gecikme + k * 70 + 'ms');
                a.classList.add('yanik');
                if (sonradan) a.classList.add('sonradan');
            });
            okunus(y);
            y.t.classList.toggle('tam', y.yanan.every(Boolean) && !sonradan);
            return yeni.length;
        }

        /* ---- yedek ampul kutusu ---- */
        function kalan(sen, onun) {
            if (!A.hak) { sayi.textContent = 'sınırsız'; kutu.setAttribute('aria-label', 'Yedek ampul: sınırsız'); onunKalan.hidden = true; return; }
            Array.from(yedekler.children).forEach((a, i) => {
                const bos = i >= sen;
                if (bos && kalanlar && !a.classList.contains('bitik')) a.classList.add('pit');
                a.classList.toggle('bitik', bos);
            });
            sayi.textContent = String(sen);
            kutu.classList.toggle('az', sen <= 2);
            kutu.setAttribute('aria-label', `Yedek ampul: ${sen}`);
            onunKalan.hidden = onun === null || onun === undefined;
            onunKalan.lastChild.textContent = String(onun);
            kalanlar = [sen, onun];
        }

        /* ---- karakterler: poz kısa sürer, sonra sıraya uygun duruşa döner ---- */
        const durus = (kim) => (kok.dataset.sira === (kim === 'ben' ? 'sen' : 'o') ? 'uzan' : 'dur');
        function pozKoy(K, ad) { if (K.suan === ad) return; K.R[K.suan].hidden = true; K.R[ad].hidden = false; K.suan = ad; }
        function poz(kim, ad, ms = 1100) {
            const K = kisi[kim];
            clearTimeout(K.t);
            pozKoy(K, ad);
            K.g.classList.remove('zipla', 'titre');
            if (ad === 'sevinc' || ad === 'pit') { void K.g.offsetWidth; K.g.classList.add(ad === 'sevinc' ? 'zipla' : 'titre'); }
            if (ms) K.t = later(() => { K.g.classList.remove('zipla', 'titre'); pozKoy(K, durus(kim)); }, ms);
        }
        function sira(bende, yazi) {
            kok.dataset.sira = bende === null ? 'yok' : bende ? 'sen' : 'o';
            rozet.className = `mp-turn-badge it-sira ${bende ? 'your-turn' : 'wait-turn'}`;
            rozet.textContent = yazi;
            rozetSigdir();
            for (const kim of ['ben', 'o']) if (!kisi[kim].g.classList.contains('zipla') && !kisi[kim].g.classList.contains('titre')) pozKoy(kisi[kim], durus(kim));
        }
        function sozSoyle(yazi, { dugme = null, kalici = false } = {}) {
            sozYazi.textContent = yazi;
            // Mini ekranda söz, rozetin yerinde okunacak kadar durur; ipucu (kalici) harf seçilene kadar
            clearTimeout(sozSaati);
            kok.classList.toggle('soz-var', !!yazi);
            if (yazi && !dugme && !kalici) sozSaati = later(() => kok.classList.remove('soz-var'), Math.max(2600, yazi.length * 70));
            soz.querySelectorAll('button').forEach((b) => b.remove());
            if (dugme) { const b = h('button', 'it-kucukdugme', soz, dugme[0]); b.type = 'button'; b.onclick = dugme[1]; }
        }

        /* ---- gösteren el: ilk oyunda "buna bas" ---- */
        function elYeri() {
            if (!el || !elHarf) return;
            const t = klavye.querySelector(`[data-harf="${elHarf}"]`);
            if (!t) return;
            const r = t.getBoundingClientRect(), k = kok.getBoundingClientRect();
            el.style.left = r.left - k.left + r.width * 0.5 + 'px';
            el.style.top = r.top - k.top + r.height * 0.55 + 'px';
            t.classList.add('it-isaretli');
        }
        function elGoster(harf) {
            kok.querySelectorAll('.it-isaretli').forEach((e) => e.classList.remove('it-isaretli'));
            elHarf = harf;
            if (!harf) { if (el) el.remove(); el = null; return; }
            if (!el) { el = h('div', 'it-el', kok); el.setAttribute('aria-hidden', 'true'); resim('el', '', el); }
            elYeri();
        }

        function sonuc(oge) {
            sonucta = true;
            elGoster(null);
            klavye.hidden = true;
            kok.classList.add('bitti');
            alt.append(oge);
            taze(kok);
            yenile();
        }
        function yoket() {
            zaman.forEach((t) => clearTimeout(t));
            zaman.clear();
            cancelAnimationFrame(kare);
            if (gozcu) gozcu.disconnect(); else window.removeEventListener('resize', yenile);
            kok.remove();
        }

        okunus(buyuk); okunus(kucuk);
        yerles();
        return { kok, klavye, yak, kalan, sira, soz: sozSoyle, poz, el: elGoster, sonuc, yoket, later, yerles, yedekSay: () => (kalanlar ? kalanlar[0] : null), sonuctaMi: () => sonucta };
    }

    return { kur, dizi, resim, resimler, h, ortak, AZ, taze };
})();
