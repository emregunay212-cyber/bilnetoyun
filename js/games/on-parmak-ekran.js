/* ============================================
   On Parmak — ekran: Türkçe Q klavye + parmak kuklaları (saf DOM; oyun modülüne ve motora dokunmaz)
   --------------------------------------------
   Dünya "On Kukla": her parmakta bir keçe kukla oturur, kuklanın rengi o parmağın tuşlarının rengidir. Eller klavyenin
   ALTINDAN çıkar (harfleri örtmez); her kukla kendi orta sıra tuşunun (A S D F · J K L Ş) tam altında durur, başparmaklar
   Boşluğun altında. Sıradaki tuş yanınca kuklası yükselir ve ondan tuşa bir ip uzanır.
   Yükleme: js/games/klavye-dizilim.js'ten SONRA. Yayımlar: window.OnParmakEkran.

   API:
     OnParmakEkran.olustur(kap, { el = true, klavye = true, basinca, shiftte }) → {
       vurgula(ch, ogret)  sıradaki karakter: tuşu + kukla(lar)ı + ipi + gerekiyorsa karşı Shift `is-hedef`; null/'' → temizle.
                           ogret: tanıtımdaki gösterim: kukla tuşun altına kadar uzanır
       bas(ch, dogruMu)    basılan karakterin tuşu kısa süre `is-down` (doğru) ya da `is-yanlis` (yanlış); Shift'liyse Shift de.
                           Doğruysa kukla sevinir
       yardim(acik)        yanlıştan sonra: doğru tuş ve kuklası `is-yardim` (belirginleşir)
       ayarla({ sayi, ogrenilen, dokunmatik })  sayı sırası görünsün mü · öğrenilmiş karakterler (Set; ötekilerin tuşu soluk,
                           klavye öğrendikçe renklenir; null = hepsi renkli) · dokunmatik düzen (sıralar ekranı doldurur, eller yok)
       shiftBirak(kesin)   dokunuşla açılmış Shift'i kapatır; parmak üstündeyse açık kalır, kesin: true onu da kapatır
       goster({ el, klavye })  ikisi de kapalıysa ekran yer kaplamaz (hidden)
       yokEt()
     }
     Dokunma: tuş `[data-code]` pointerdown → basinca(karakter) — modülün press() yolu. Her parmak sayılır (birincil
     olmayan da): iki elle yazan çocuğun ikinci parmağı yutulmaz. Ekrandaki Shift (hangisi olursa) iki türlü çalışır:
     dokun-bırak → sıradaki tek tuş üst karakterini verir (ikinci dokun-bırak vazgeçer); basılı tut → bırakana kadar her
     tuş. Açıkken iki Shift de `is-tutulu`: o hâldeyken harf HEP üst karakterdir, o yüzden kapanma parmak kalkınca olur.
     shiftte(code) true dönerse dokunuş oyunda kullanıldı: bırakınca Shift kapanır. Pasif `< >` tepkisiz.

   Ölçü: tuş adımı --u (genişlik) ve --sy (sıra yüksekliği) css/on-parmak.css'te; konumlar tuş birimiyle (--x --y --w).
   Eller ayrı SVG (100 birim = 1 tuş adımı, y = 0 Boşluk sırasının üstü); ipler öteki SVG (birim = tuş adımı × sıra).
   Kukla resimleri OnParmakOyunOrtak.resim ile (js/gorsel/on-parmak.js); inmezse renkli parmak biçimi görünür.
   Güvenlik: metin textContent ile; veriyle innerHTML yok.
   ============================================ */

(function () {
    'use strict';

    const NS = 'http://www.w3.org/2000/svg';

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

    // ── Eller ── Sol el; sağ el x → AYNA - x. (x, y) = kuklanın tepesi, don = eğim (derece), boy = kuklanın görünen boyu
    const AYNA = 1350;
    const PARMAKLAR = [
        { id: 'sol-serce', x: 226, y: 69 },
        { id: 'sol-yuzuk', x: 324, y: 46 },
        { id: 'sol-orta', x: 423, y: 12 },
        { id: 'sol-isaret', x: 521, y: 47 },
        { id: 'basparmak', x: 633, y: 171, don: 38, olcek: 0.72 },
    ];
    // Kuklanın çizim ölçüsü (paketteki dayanak alt orta) ve elde duruşu
    const KUKLA = {
        'sol-serce': { ad: 'serce', boy: 210 }, 'sag-serce': { ad: 'serce', boy: 210 },
        'sol-yuzuk': { ad: 'kurbaga', boy: 210 }, 'sag-yuzuk': { ad: 'kurbaga', boy: 210 },
        'sol-orta': { ad: 'zurafa', boy: 240 }, 'sag-orta': { ad: 'zurafa', boy: 240 },
        'sol-isaret': { ad: 'tavsan', boy: 210 }, 'sag-isaret': { ad: 'tavsanmor', boy: 210 },
        basparmak: { ad: 'fil', boy: 190 },
    };
    const OLCEK = 0.86;        // 100 birimlik kukla → 86 (komşu parmağa değmez)
    const ELDIVEN = { x: 403, y: 140, olcek: 0.98 };     // üst ortası; parmak ağızları kuklaların tam altında, kuklalar ~50 birim içeride

    const PARMAK_ADI = {
        'sol-serce': 'sol serçe', 'sol-yuzuk': 'sol yüzük', 'sol-orta': 'sol orta', 'sol-isaret': 'sol işaret',
        'sag-isaret': 'sağ işaret', 'sag-orta': 'sağ orta', 'sag-yuzuk': 'sağ yüzük', 'sag-serce': 'sağ serçe',
        basparmak: 'başparmak',
    };
    const SURE_DOGRU = 160;     // basılı görünüm (ms)
    const SURE_YANLIS = 420;    // yanlış basılan tuşun işareti (ms)
    const SURE_SEVINC = 420;    // doğruda kuklanın gülümsemesi (ms)

    function el(ad, oz, ebeveyn) {
        const d = document.createElementNS(NS, ad);
        Object.keys(oz || {}).forEach((k) => d.setAttribute(k, String(oz[k])));
        if (ebeveyn) ebeveyn.appendChild(d);
        return d;
    }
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

        // ── İpler: birim = tuş adımı × sıra; çizgi kalınlığı ölçekten bağımsız (css vector-effect) ──
        const ipler = el('svg', { class: 'op-ipler', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' }, kok);

        // ── Eller ──
        const eller = el('svg', { class: 'op-eller', viewBox: '0 0 1400 300', 'aria-hidden': 'true', focusable: 'false' }, kok);
        const O = window.OnParmakOyunOrtak;
        const resimKoy = (ad, ebeveyn, a) => (O && O.resim ? O.resim(ad, ebeveyn, a) : null);
        const parmaklar = new Map();   // id → [{ g, ic, resim, x, y, yan }]
        ['sol', 'sag'].forEach((yan) => {
            const g = el('g', { class: 'op-el op-el--' + yan }, eller);
            const ayna = yan === 'sag';
            const cevir = (x) => (ayna ? AYNA - x : x);
            PARMAKLAR.forEach((f) => {
                const id = f.id === 'basparmak' ? f.id : f.id.replace(/^sol-/, yan + '-');
                const x = cevir(f.x), don = (ayna ? -1 : 1) * (f.don || 0), k = KUKLA[id], olcek = f.olcek || OLCEK;
                const p = el('g', { class: 'op-parmak op-p--' + id, 'data-parmak': id, 'data-el': yan, transform: `translate(${x} ${f.y}) rotate(${don})` }, g);
                const ic = el('g', { class: 'op-parmak__ic' }, p);
                el('rect', { class: 'op-parmak__bicim', x: -27, y: 60, width: 54, height: 900, rx: 27 }, ic);
                const resim = resimKoy('k_' + k.ad + '_dur', ic, { x: 0, y: k.boy * olcek, olcek, aynala: ayna, sinif: 'op-parmak__kukla' });
                if (!parmaklar.has(id)) parmaklar.set(id, []);
                parmaklar.get(id).push({ g: p, ic, resim, x, y: f.y, don, yan });
            });
            resimKoy('avuc', g, { x: cevir(ELDIVEN.x), y: ELDIVEN.y, olcek: ELDIVEN.olcek, aynala: ayna, sinif: 'op-avuc' });
        });

        kap.appendChild(kok);

        // ── Yerleşim ──
        let sayi = true, dar = false;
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
            ipler.setAttribute('viewBox', '0 0 ' + (dar ? DAR_GEN : GEN) + ' ' + sira);
            kok.classList.toggle('op-ekran--dar', dar);
            kok.classList.toggle('op-ekran--sayili', sayi);
        }

        // ── Durum ──
        let hedefler = [];             // is-hedef taşıyan düğümler
        let hedefCh = null;
        const sondur = new Map();      // `${code}|${sinif}` → zamanlayıcı
        const gulen = new Map();       // parmak id → zamanlayıcı

        function sinifla(code, sinif, acik) {
            const t = tuslar.get(code);
            if (t) t.dugum.classList.toggle(sinif, acik);
        }

        // Kukladan tuşa ip: kuklanın tepesinden (Boşluk sırası) tuşun alt kenarına, hafif kavisli
        function ipCiz(id, code) {
            const t = tuslar.get(code);
            if (dar || !t || !t.konum || id === 'basparmak') return;
            (parmaklar.get(id) || []).forEach((p) => {
                const sira = sayi ? 5 : 4;
                const x0 = p.x / 100, y0 = sira - 1 + 0.45, x1 = t.konum.x + t.konum.w / 2, y1 = t.konum.y + (t.dugum.querySelector('.op-tus__kapak--iki') ? 0.97 : 0.86);      // iki satırlı tuşta alttaki rakamı örtmez
                const d = `M${x0} ${y0}C${x0} ${(y0 + y1) / 2} ${x1} ${(y0 + y1) / 2 + 0.2} ${x1} ${y1}`;
                el('path', { class: 'op-ip op-ip--alt', d }, ipler);
                el('path', { class: 'op-ip op-p--' + id, 'data-ip': id, d }, ipler);
            });
        }

        // Tanıtım: kukla tuşun altına kadar uzanır (--ux --uy: el SVG'sinin birimi, 100 = tuş adımı)
        function uzan(id, code) {
            const t = tuslar.get(code);
            if (dar || !t || !t.konum || id === 'basparmak') return;
            const oran = siraOrani();
            (parmaklar.get(id) || []).forEach((p) => {
                const x = (t.konum.x + t.konum.w / 2) * 100 - p.x;
                const y = (t.konum.y + 0.72 - ((sayi ? 5 : 4) - 1)) * 100 * oran - p.y;
                p.ic.style.setProperty('--ux', x.toFixed(0) + 'px');
                p.ic.style.setProperty('--uy', Math.min(0, y).toFixed(0) + 'px');
            });
        }
        function siraOrani() {
            if (typeof kok.getBoundingClientRect !== 'function') return 0.9;
            const r = klavye.getBoundingClientRect();
            return r && r.width ? (r.height / (sayi ? 5 : 4)) / (r.width / GEN) : 0.9;
        }

        function yardim(acik) { hedefler.forEach((d) => d.classList.toggle('is-yardim', !!acik)); }

        function vurgula(ch, ogret) {
            hedefler.forEach((d) => d.classList.remove('is-hedef', 'is-yardim', 'is-ust', 'is-ogret'));
            hedefler = [];
            hedefCh = ch || null;
            while (ipler.firstChild) ipler.removeChild(ipler.firstChild);
            const konum = ch ? D.tusOf(ch) : null;
            if (!konum) {
                kok.setAttribute('aria-label', 'Türkçe Q klavye ve parmak kuklaları');
                return;
            }
            const ids = D.parmaklarOf(ch);
            const shift = D.shiftTusuOf(ch);
            const kodlar = shift ? [shift, konum.code] : [konum.code];
            kodlar.forEach((code, i) => {
                const t = tuslar.get(code);
                if (!t) return;
                hedefler.push(t.dugum);
                if (ogret) uzan(ids[i], code); else ipCiz(ids[i], code);
            });
            if (shift && tuslar.get(konum.code)) tuslar.get(konum.code).dugum.classList.add('is-ust');
            ids.forEach((id) => (parmaklar.get(id) || []).forEach((p) => hedefler.push(p.g)));
            hedefler.forEach((d) => { d.classList.add('is-hedef'); if (ogret) d.classList.add('is-ogret'); });
            const ad = ch === ' ' ? 'boşluk' : ch;
            kok.setAttribute('aria-label', `Sıradaki tuş: ${ad}${shift ? ' (Shift ile)' : ''} — ${ids.map((id) => PARMAK_ADI[id]).join(' ve ')} parmak`);
        }

        function gulumse(id) {
            (parmaklar.get(id) || []).forEach((p) => { if (p.resim) p.resim.degis('k_' + KUKLA[id].ad + '_sevin'); });
            clearTimeout(gulen.get(id));
            gulen.set(id, setTimeout(() => {
                gulen.delete(id);
                (parmaklar.get(id) || []).forEach((p) => { if (p.resim) p.resim.degis('k_' + KUKLA[id].ad + '_dur'); });
            }, SURE_SEVINC));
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
            if (dogruMu) D.parmaklarOf(ch).forEach(gulumse);
        }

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
            if (hedefCh) vurgula(hedefCh);
        }

        function goster(g) {
            const elAcik = !g || g.el !== false;
            const klavyeAcik = !g || g.klavye !== false;
            kok.classList.toggle('op-ekran--elsiz', !elAcik);
            kok.classList.toggle('op-ekran--klavyesiz', !klavyeAcik);
            kok.hidden = !elAcik && !klavyeAcik;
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
            [sondur, gulen].forEach((m) => { m.forEach((z) => clearTimeout(z)); m.clear(); });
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
