/* ============================================
   On Parmak — ekran: Türkçe Q klavye + üstünde iki çocuk eli (saf DOM; oyun modülüne ve motora dokunmaz)
   --------------------------------------------
   Eller Blender'dan gelen resimlerdir (assets/images/oyun/on-parmak-el): her tuş için, o tuşa kendi parmağıyla uzanan elin
   bir karesi, bir de orta sırada bekleyen "ev" karesi. Eller yarı saydamdır: altlarındaki harf okunur (css --op-el-saydam).
   Tuşların rengi hangi parmağın bastığını söyler.
   Yükleme: js/games/klavye-dizilim.js'ten SONRA. Yayımlar: window.OnParmakEkran.

   API:
     OnParmakEkran.olustur(kap, { el = true, klavye = true, dokunmatik = false, basinca, shiftte }) → {
       vurgula(ch, ogret)  sıradaki karakter: tuşu + eli + gerekiyorsa karşı Shift ve öteki el `is-hedef`; null/'' → temizle, eller
                           orta sıraya döner. ogret: tanıtımdaki gösterim (tuş `is-ogret`)
       bas(ch, dogruMu)    basılan karakterin tuşu kısa süre `is-down` (doğru) ya da `is-yanlis` (yanlış); Shift'liyse Shift de.
       yardim(acik)        yanlıştan sonra: doğru tuş `is-yardim` (belirginleşir)
       ayarla({ sayi, ogrenilen, dokunmatik })  sayı sırası görünsün mü · öğrenilmiş karakterler (Set; ötekilerin tuşu soluk,
                           klavye öğrendikçe renklenir; null = hepsi renkli) · dokunmatik düzen (sıralar ekranı doldurur, eller yok)
       shiftBirak(kesin)   dokunuşla açılmış Shift'i kapatır; parmak üstündeyse açık kalır, kesin: true onu da kapatır
       goster({ el, klavye })  ikisi de kapalıysa ekran yer kaplamaz (hidden)
       yokEt()
     }
     Fareyle basılmaz (gerçek klavyeyle yazılsın); parmak ve kalemle basılır.
     Dokunma: tuş `[data-code]` pointerdown → basinca(karakter) — modülün press() yolu. Her parmak sayılır (birincil
     olmayan da): iki elle yazan çocuğun ikinci parmağı yutulmaz. Ekrandaki Shift (hangisi olursa) iki türlü çalışır:
     dokun-bırak → sıradaki tek tuş üst karakterini verir (ikinci dokun-bırak vazgeçer); basılı tut → bırakana kadar her
     tuş. Açıkken iki Shift de `is-tutulu`: o hâldeyken harf HEP üst karakterdir, o yüzden kapanma parmak kalkınca olur.
     shiftte(code) true dönerse dokunuş oyunda kullanıldı: bırakınca Shift kapanır. Pasif `< >` tepkisiz.

   Ölçü: tuş adımı --u (genişlik) ve --sy (sıra yüksekliği) css/on-parmak.css'te; konumlar tuş birimiyle (--x --y --w).
   El karelerinin tuş birimindeki yeri css .op-el'de. Resim inmezse el görünmez, klavye eksiksiz çalışır.
   Güvenlik: metin textContent ile; veriyle innerHTML yok.
   ============================================ */

(function () {
    'use strict';

    // ── Yerleşim (tuş birimi) ── gerçek klavyenin kaymaları; F-J ortası x = 6,75, klavyenin ortası 7
    const GEN = 14;
    const SIRA_BASI = [0, 1.5, 1.75, 1.25];
    const SUS = [{ sira: 1, x: 0, w: 1.5 }, { sira: 2, x: 0, w: 1.75 }];      // Tab, Caps Lock: yalnız klavyenin biçimi
    const BOSLUK_YERI = { sira: 4, x: 3.5, w: 6.5 };
    const SHIFT_YERI = { ShiftLeft: { sira: 3, x: 0, w: 1.25 }, ShiftRight: { sira: 3, x: 12.25, w: 1.75 } };
    // Dokunmatik düzen: 12 birim; her sıra ekranı doldurur, tuşlar büyür
    const DAR_GEN = 12;
    const DAR_BOSLUK = { sira: 4, x: 2, w: 8 };
    const DAR_SHIFT_EN = 1.5;      // Shift yazısı sığsın; alt sıranın 10 harfi kalan yeri bölüşür
    const DAR_SHIFT = { ShiftLeft: { sira: 3, x: 0, w: DAR_SHIFT_EN }, ShiftRight: { sira: 3, x: DAR_GEN - DAR_SHIFT_EN, w: DAR_SHIFT_EN } };

    // ── Eller ── resim tablosu js/gorsel/on-parmak-el.js: '<yan>_<code>' ve '<yan>_ev'
    const EL_PAKET = 'on-parmak-el';
    function elYolu(yan, kare) {
        const T = (window.OYUN_GORSEL || {})[EL_PAKET];
        return T && T.tek[yan + '_' + kare] && window.OyunGorsel ? window.OyunGorsel.yol(EL_PAKET, yan + '_' + kare) : '';
    }
    // Seçici, tanıtım ve sonuç şeridindeki kuklalar (js/gorsel/on-parmak.js)
    const KUKLA = {
        'sol-serce': { ad: 'serce' }, 'sag-serce': { ad: 'serce' },
        'sol-yuzuk': { ad: 'kurbaga' }, 'sag-yuzuk': { ad: 'kurbaga' },
        'sol-orta': { ad: 'zurafa' }, 'sag-orta': { ad: 'zurafa' },
        'sol-isaret': { ad: 'tavsan' }, 'sag-isaret': { ad: 'tavsanmor' },
        basparmak: { ad: 'fil' },
    };

    const PARMAK_ADI = {
        'sol-serce': 'sol serçe', 'sol-yuzuk': 'sol yüzük', 'sol-orta': 'sol orta', 'sol-isaret': 'sol işaret',
        'sag-isaret': 'sağ işaret', 'sag-orta': 'sağ orta', 'sag-yuzuk': 'sağ yüzük', 'sag-serce': 'sağ serçe',
        basparmak: 'başparmak',
    };
    const SURE_DOGRU = 160;     // basılı görünüm (ms)
    const SURE_YANLIS = 420;    // yanlış basılan tuşun işareti (ms)

    function oge(ad, sinif, ebeveyn, metin) {
        const d = document.createElement(ad);
        d.className = sinif;
        if (metin !== undefined) d.textContent = metin;
        if (ebeveyn) ebeveyn.appendChild(d);
        return d;
    }

    function olustur(kap, opts) {
        const D = window.KlavyeDizilim;
        const ayar = opts || {};
        const basinca = typeof ayar.basinca === 'function' ? ayar.basinca : null;
        const shiftte = typeof ayar.shiftte === 'function' ? ayar.shiftte : null;

        const kok = oge('div', 'op-ekran');
        kok.setAttribute('role', 'img');
        const klavye = oge('div', 'op-klavye', kok);
        const tuslar = new Map();      // code → { dugum, sira, i, yer, parmak }
        const dokunulan = new Map();   // code → { alt, ust }: dokunmada üretilen karakter (Shift'siz / Shift'li)

        SUS.forEach((yer) => tuslar.set('sus' + yer.sira, { dugum: oge('span', 'op-tus op-tus--sus', klavye), sira: yer.sira, yer }));

        function tusEkle(code, parmak, sira, i, yaz) {
            const t = oge('span', 'op-tus op-p--' + parmak, klavye);
            t.dataset.code = code;
            const kapak = oge('span', 'op-tus__kapak', t);
            yaz(kapak);
            if (code === 'KeyF' || code === 'KeyJ') oge('span', 'op-tus__cikinti', kapak);     // orta sıra çıkıntısı: gerçek klavyedeki gibi
            tuslar.set(code, { dugum: t, sira, i, parmak });
        }
        // Harf tuşunda gerçek klavyedeki büyük harf iri, ekranda yazılacak küçük harf yanında: I ↔ ı ve İ ↔ i karışmaz
        D.SATIRLAR.forEach((satir, sira) => satir.forEach((t, i) => {
            const harf = t.alt !== t.ust && t.alt.toLocaleUpperCase('tr-TR') === t.ust;
            tusEkle(t.code, t.parmak, sira, i, (k) => {
                k.classList.add(harf ? 'op-tus__kapak--harf' : 'op-tus__kapak--iki');
                oge('span', harf ? 'op-tus__buyuk' : 'op-tus__ust', k, t.ust);
                oge('span', harf ? 'op-tus__kucuk' : 'op-tus__alt', k, t.alt);
            });
            if (t.pasif) tuslar.get(t.code).dugum.classList.add('is-pasif');
            else dokunulan.set(t.code, t);
        }));
        ['ShiftLeft', 'ShiftRight'].forEach((code) => tusEkle(code, D.SHIFT[code].parmak || (code === 'ShiftLeft' ? 'sol-serce' : 'sag-serce'), 3, -1,
            (k) => { k.classList.add('op-tus__kapak--shift'); oge('span', 'op-tus__yazi', k, 'Shift'); }));
        tusEkle(D.BOSLUK.code, 'basparmak', 4, -1, (k) => oge('span', 'op-tus__yazi', k, 'Boşluk'));
        dokunulan.set(D.BOSLUK.code, D.BOSLUK);

        // ── Eller ──
        const ellerKat = oge('div', 'op-eller', kok);
        ellerKat.setAttribute('aria-hidden', 'true');
        const eller = {};                                  // yan → <img>
        ['sol', 'sag'].forEach((yan) => {
            const r = oge('img', 'op-el op-el--' + yan, ellerKat);
            r.alt = '';
            r.draggable = false;
            r.dataset.el = yan;
            r.addEventListener('error', () => { r.hidden = true; });
            r.addEventListener('load', () => { r.hidden = false; });
            eller[yan] = r;
        });
        let elAcik = true;
        const inen = new Map();                            // adres → Image: sıradaki el beklemeden gelsin
        // Öteki kareye geçiş anında olur: tarayıcı yeni resim inene kadar eskisini gösterir
        function elKoy(yan, kare) {
            const r = eller[yan];
            r.dataset.kare = kare;
            const yol = elAcik && !dar ? elYolu(yan, kare) : '';
            if (yol && r.dataset.yol !== yol) { r.dataset.yol = yol; r.src = yol; }
            else if (!yol && !r.dataset.yol) r.hidden = true;
        }
        const yanlari = (id) => (id === 'basparmak' ? ['sol', 'sag'] : [id.slice(0, 3)]);
        function onYukle(kume) {
            if (!elAcik || dar) return;                    // telefonda eller yok: resimleri de inmez
            const kodlar = [[D.BOSLUK.code, 'basparmak']];
            D.SATIRLAR.forEach((satir) => satir.forEach((t) => {
                if (!t.pasif && (!kume || kume.has(t.alt) || kume.has(t.ust))) kodlar.push([t.code, t.parmak]);
            }));
            if (!kume || [...kume].some((c) => D.shiftTusuOf(c))) kodlar.push(['ShiftLeft', 'sol'], ['ShiftRight', 'sag']);
            kodlar.forEach(([code, id]) => yanlari(id).forEach((yan) => {
                const yol = elYolu(yan, code);
                if (!yol || inen.has(yol)) return;
                const im = new Image();
                im.src = yol;
                inen.set(yol, im);
            }));
        }

        kap.appendChild(kok);

        // ── Yerleşim ──
        let sayi = true, dar = !!ayar.dokunmatik;
        function yeri(code, t) {
            if (t.yer) return dar ? null : t.yer;
            if (SHIFT_YERI[code]) return (dar ? DAR_SHIFT : SHIFT_YERI)[code];
            if (code === D.BOSLUK.code) return dar ? DAR_BOSLUK : BOSLUK_YERI;
            if (!dar) return { sira: t.sira, x: SIRA_BASI[t.sira] + t.i, w: 1 };
            if (code === 'IntlBackslash') return null;          // alt sıranın ilk tuşu (i = 0): dokunmatikte yok
            if (t.sira === 3) { const w = (DAR_GEN - 2 * DAR_SHIFT_EN) / (D.SATIRLAR[3].length - 1); return { sira: 3, x: DAR_SHIFT_EN + (t.i - 1) * w, w }; }
            const w = t.sira === 0 ? DAR_GEN / D.SATIRLAR[0].length : 1;
            return { sira: t.sira, x: t.i * w, w };
        }
        function yerlestir() {
            tuslar.forEach((t, code) => {
                const y = yeri(code, t);
                t.konum = y && (sayi || y.sira > 0) ? { x: y.x, y: y.sira - (sayi ? 0 : 1), w: y.w } : null;
                t.dugum.hidden = !t.konum;
                if (!t.konum) return;
                t.dugum.style.setProperty('--x', String(t.konum.x));
                t.dugum.style.setProperty('--y', String(t.konum.y));
                t.dugum.style.setProperty('--w', String(t.konum.w));
            });
            const sira = sayi ? 5 : 4;
            kok.style.setProperty('--sira', String(sira));
            kok.style.setProperty('--gen', String(dar ? DAR_GEN : GEN));
            kok.classList.toggle('op-ekran--dar', dar);
            kok.classList.toggle('op-ekran--sayili', sayi);
        }

        // ── Durum ──
        let hedefler = [];             // is-hedef taşıyan düğümler
        let hedefCh = null;
        const sondur = new Map();      // `${code}|${sinif}` → zamanlayıcı

        function sinifla(code, sinif, acik) {
            const t = tuslar.get(code);
            if (t) t.dugum.classList.toggle(sinif, acik);
        }

        function yardim(acik) { hedefler.forEach((d) => d.classList.toggle('is-yardim', !!acik)); }

        function vurgula(ch, ogret) {
            hedefler.forEach((d) => d.classList.remove('is-hedef', 'is-yardim', 'is-ust', 'is-ogret'));
            hedefler = [];
            hedefCh = ch || null;
            const konum = ch ? D.tusOf(ch) : null;
            const kareler = { sol: 'ev', sag: 'ev' };
            if (!konum) {
                ['sol', 'sag'].forEach((yan) => { eller[yan].classList.remove('is-hedef'); elKoy(yan, 'ev'); });
                kok.setAttribute('aria-label', 'Türkçe Q klavye ve üstünde iki el');
                return;
            }
            const ids = D.parmaklarOf(ch);
            const shift = D.shiftTusuOf(ch);
            const kodlar = shift ? [shift, konum.code] : [konum.code];
            kodlar.forEach((code, i) => {
                const t = tuslar.get(code);
                if (!t) return;
                hedefler.push(t.dugum);
                yanlari(ids[i]).forEach((yan) => { kareler[yan] = code; });
            });
            if (shift && tuslar.get(konum.code)) tuslar.get(konum.code).dugum.classList.add('is-ust');
            ['sol', 'sag'].forEach((yan) => {
                eller[yan].classList.toggle('is-hedef', kareler[yan] !== 'ev');
                elKoy(yan, kareler[yan]);
            });
            hedefler.forEach((d) => { d.classList.add('is-hedef'); if (ogret) d.classList.add('is-ogret'); });
            const ad = ch === ' ' ? 'boşluk' : ch;
            kok.setAttribute('aria-label', `Sıradaki tuş: ${ad}${shift ? ' (Shift ile)' : ''} — ${ids.map((id) => PARMAK_ADI[id]).join(' ve ')} parmak`);
        }

        function bas(ch, dogruMu) {
            const konum = ch ? D.tusOf(ch) : null;
            if (!konum) return;
            const sinif = dogruMu ? 'is-down' : 'is-yanlis';
            const kodlar = [konum.code];
            const shift = D.shiftTusuOf(ch);
            if (shift) kodlar.push(shift);
            kodlar.forEach((code) => {
                const anahtar = `${code}|${sinif}`;
                clearTimeout(sondur.get(anahtar));
                sinifla(code, sinif, true);
                sondur.set(anahtar, setTimeout(() => {
                    sondur.delete(anahtar);
                    sinifla(code, sinif, false);
                }, dogruMu ? SURE_DOGRU : SURE_YANLIS));
            });
        }

        let sonKume = new Set();       // son öğrenilenler: eller sonradan açılırsa onların kareleri iner
        function ayarla(a) {
            if (a.sayi !== undefined) sayi = !!a.sayi;
            if (a.dokunmatik !== undefined) dar = !!a.dokunmatik;
            yerlestir();
            if (a.ogrenilen !== undefined) {
                const kume = a.ogrenilen;
                D.SATIRLAR.forEach((satir) => satir.forEach((t) => sinifla(t.code, 'is-solgun', !!kume && !kume.has(t.alt) && !kume.has(t.ust))));
                const shiftVar = !kume || [...kume].some((c) => D.shiftTusuOf(c));
                ['ShiftLeft', 'ShiftRight'].forEach((c) => sinifla(c, 'is-solgun', !shiftVar));
                sinifla(D.BOSLUK.code, 'is-solgun', !!kume && !kume.has(' '));
            }
            if (a.ogrenilen !== undefined) sonKume = a.ogrenilen;
            onYukle(sonKume);
            vurgula(hedefCh);
        }

        function goster(g) {
            const acilan = !g || g.el !== false;
            const klavyeAcik = !g || g.klavye !== false;
            kok.classList.toggle('op-ekran--elsiz', !acilan);
            kok.classList.toggle('op-ekran--klavyesiz', !klavyeAcik);
            kok.hidden = !acilan && !klavyeAcik;
            if (acilan === elAcik) return;
            elAcik = acilan;
            if (elAcik) { onYukle(sonKume); ['sol', 'sag'].forEach((yan) => elKoy(yan, eller[yan].dataset.kare || 'ev')); }
        }

        // Dokunmayla Shift: shiftParmak = üstünde duran parmağın pointerId'si (null: bırakıldı, açıksa tek tuşluk)
        let shiftAcik = false, shiftParmak = null, birakincaKapat = false;

        function shiftYaz(acik) {
            shiftAcik = acik;
            kok.classList.toggle('is-ustte', acik);      // telefonda tuşlar tek harflidir: Shift açıkken büyükleri görünür
            ['ShiftLeft', 'ShiftRight'].forEach((code) => sinifla(code, 'is-tutulu', acik));
        }

        function shiftBirak(kesin) {
            if (kesin) shiftParmak = null;
            if (shiftAcik && shiftParmak === null) shiftYaz(false);
        }

        function parmakKalkti(e) {
            if (shiftParmak === null || e.pointerId !== shiftParmak) return;
            shiftParmak = null;
            if (birakincaKapat) shiftYaz(false);     // tutarken yazıldı ya da ikinci dokunuş; yoksa sıradaki tuşu bekler
        }

        function dokun(e) {
            if (e.pointerType === 'mouse') return;    // fareyle basılmaz: bilgisayarda gerçek klavyeyle yazılır
            if (e.button !== 0) return;               // yalnız birincil düğme; ikinci parmak da button 0 gelir
            const g = e.target && e.target.closest ? e.target.closest('[data-code]') : null;
            if (!g || !klavye.contains(g)) return;
            const code = g.getAttribute('data-code');
            const t = dokunulan.get(code);
            const shiftMi = code === 'ShiftLeft' || code === 'ShiftRight';
            if (!t && !shiftMi) return;               // pasif `< >`
            e.preventDefault();                       // odak oyun alanında kalsın, metin seçilmesin
            parmakKalkti(e);                          // aynı parmak Shift'ten klavyenin DIŞINDA kalkmış olabilir
            if (shiftMi) {
                const kullanildi = !!(shiftte && shiftte(code));
                shiftParmak = e.pointerId;
                birakincaKapat = kullanildi || shiftAcik;    // açıkken ikinci dokunuş vazgeçer — ama parmak KALKINCA: tutup yazabilir
                shiftYaz(true);
                return;
            }
            const ch = shiftAcik ? t.ust : t.alt;
            if (shiftParmak !== null) birakincaKapat = true;
            else if (shiftAcik) shiftYaz(false);
            if (basinca) basinca(ch);
        }
        klavye.addEventListener('pointerdown', dokun);
        klavye.addEventListener('pointerup', parmakKalkti);
        klavye.addEventListener('pointercancel', parmakKalkti);

        function yokEt() {
            sondur.forEach((z) => clearTimeout(z));
            sondur.clear();
            inen.clear();
            klavye.removeEventListener('pointerdown', dokun);
            klavye.removeEventListener('pointerup', parmakKalkti);
            klavye.removeEventListener('pointercancel', parmakKalkti);
            hedefler = [];
            kok.remove();
        }

        yerlestir();
        vurgula(null);
        goster({ el: ayar.el, klavye: ayar.klavye });
        return { vurgula, bas, yardim, ayarla, shiftBirak, goster, yokEt };
    }

    window.OnParmakEkran = Object.freeze({ olustur, KUKLA, PARMAK_ADI });
})();
