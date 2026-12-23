/* ============================================
   SATRANÇ TAHTASI — okul ve maç ortak tahta bileşeni
   --------------------------------------------
   Kareler düğmedir (klavye ve ekran okuyucu); taşlar karelerin üstünde ayrı katmandadır, konumları yüzdeyle yazılır:
   pencere boyu değişince hiçbir şey kaymaz. Hareket Web Animations ile ara konumdan geçer.
     const t = SatrancTahta.kur(kok, { benim, hedefler, oyna, bos, yasak })
       benim(kare)    → bu taş şimdi seçilebilir mi          hedefler(kare) → gidilebilen kareler
       oyna(kaynak, hedef, { surukle })  geçerli hamle        yasak(kaynak, hedef)  gidilemeyen kareye basıldı
     t.diz(T, ms)  { e2:'P' } dizilimine geçer; taş yer değiştirdiyse kayar   t.kay(a, b, ms, tepsi)  tek taşı kaydırır
     t.isaret({ son, sah, tehlike, parla, acikta, yildiz })  ·  t.ok(a, b, tur, ms)  ·  t.sec(kare)  ·  t.birak()
   Dokunma: her parmak ayrı izlenir (pointerId). Duran parmak varken öteki parmak seçer ve oynar; duran parmağın kalkması
   dokunuş sayılmaz. Taş parmak değer değmez kalkar; parmak kayarsa sürüklenir, kaymazsa seçili kalır (dokun-dokun).
   ============================================ */

/* global ChessEngine, OyunGorsel */

// eslint-disable-next-line no-unused-vars
const SatrancTahta = (() => {
    const ESIK = 7;                    // px: bundan az kayan parmak dokunuştur
    const YAPIS = 0.35;                // kare: hedefin bu kadar yakınına basan parmak hedefi seçer
    const NS = 'http://www.w3.org/2000/svg';
    const RENK = (t) => (t === 'D' || t === t.toUpperCase() ? 'beyaz' : 'siyah');
    const AD = { p: 'piyon', n: 'at', b: 'fil', r: 'kale', q: 'vezir', k: 'şah', d: 'piyon' };
    const sut = (k) => k.charCodeAt(0) - 97, sat = (k) => 8 - +k[1];
    const kareler = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) kareler.push(String.fromCharCode(97 + c) + (8 - r));
    // Yıldız resmi inmezse derslerin hedefi görünmez kalmasın: aynı renkte çizgi yıldız (dosya istemez)
    const YILDIZ = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2l3 6.6 7.1.8-5.3 4.8 1.5 7L12 17.6l-6.3 3.6 1.5-7L1.900 9.400 9 8.600z" fill="#FFCB2E" stroke="#A8620A" stroke-width="1.400" stroke-linejoin="round"/></svg>');
    const azHareket = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

    /** Resim ancak inince konur: inmezse CSS'teki düz renkler kalır ve aynı adrese ikinci istek gitmez. koy('url("…")') */
    const inen = new Map();                // adres → indi mi
    function resim(adres, koy) {
        const url = `url("${adres}")`;
        if (inen.has(adres)) { if (inen.get(adres)) koy(url); return; }
        const r = new Image();
        r.onload = () => { inen.set(adres, true); koy(url); };
        r.onerror = () => inen.set(adres, false);
        r.src = adres;
    }

    function kur(kok, K) {
        const cer = document.createElement('div'), tahta = document.createElement('div'), katman = document.createElement('div');
        cer.className = 'st-cerceve';
        tahta.className = 'chess-board st-tahta';
        tahta.setAttribute('role', 'grid');
        tahta.setAttribute('aria-label', 'Satranç tahtası');
        katman.className = 'st-taslar';
        const el = {}, taslar = {};            // kare → düğme · kare → { t, e }
        let secili = null, hedef = [], isaretler = {}, imlec = 'e2', nesil = 0, olu = false;
        const parmak = new Map();              // pointerId → { kare, x, y, once, nesil, surukle }

        for (let r = 0; r < 8; r++) {
            const s = document.createElement('div');
            s.setAttribute('role', 'row'); s.className = 'st-sira';
            for (let c = 0; c < 8; c++) {
                const k = kareler[r * 8 + c], b = document.createElement('button');
                b.type = 'button'; b.className = 'chess-cell ' + ((r + c) % 2 ? 'dark' : 'light');
                b.dataset.kare = k; b.setAttribute('role', 'gridcell'); b.tabIndex = -1;
                el[k] = b; s.append(b);
            }
            tahta.append(s);
        }
        const ok = document.createElementNS(NS, 'svg');
        ok.setAttribute('viewBox', '0 0 8 8'); ok.setAttribute('class', 'st-ok'); ok.setAttribute('aria-hidden', 'true');
        tahta.append(katman, ok);
        cer.append(tahta);
        ['ust', 'sol'].forEach((yer) => {      // a-h ve 1-8 çerçevede; dar çerçevede CSS gizler
            const d = document.createElement('div');
            d.className = 'st-harf st-harf-' + yer; d.setAttribute('aria-hidden', 'true');
            (yer === 'ust' ? 'abcdefgh' : '87654321').split('').forEach((h) => { const s = document.createElement('span'); s.textContent = h; d.append(s); });
            cer.append(d);
        });
        kok.append(cer);
        tahta.style.setProperty('--st-yildiz', `url("${YILDIZ}")`);
        try {
            resim(OyunGorsel.yol('ortak', 'yildiz'), (u) => tahta.style.setProperty('--st-yildiz', u));
            resim(OyunGorsel.yol('satranc', 'tahta'), (u) => { tahta.style.backgroundImage = u; });
            resim(OyunGorsel.yol('satranc', 'cerceve'), (u) => { cer.style.borderImageSource = u; });
        } catch (e) { /* tablo yok: düz renk tahta */ }

        // ------------------------------------------------------------ taşlar
        const yerlestir = (e, k) => { e.style.left = sut(k) * 12.5 + '%'; e.style.top = sat(k) * 12.5 + '%'; };
        // İç içe iki öge: dış kayar, iç (resim) büyür ve sallanır; iki hareket birbirini ezmez
        function tasYap(t, k) {
            const e = document.createElement('div');
            e.className = 'st-tas'; e.dataset.tas = t;
            e.append(ChessEngine.tasOgesi(t === 'D' ? 'P' : t, 'chess-piece'));
            yerlestir(e, k); katman.append(e);
            return { t, e };
        }
        const olcu = () => tahta.clientWidth / 8;
        /** Taş ögesini (dx, dy) px uzaktan yerine kaydırır. */
        function sur(e, dx, dy, ms) {
            if (!e.animate || ms <= 0 || (!dx && !dy)) return Promise.resolve();
            const sure = azHareket() ? 1 : ms;
            e.classList.add('kayiyor');
            const a = e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: sure, easing: 'cubic-bezier(.45,.05,.3,1)' });
            const son = () => e.classList.remove('kayiyor');
            // Sekme gizliyken animasyon saati durur; söz zamanlayıcıyla da çözülür, oyun asılı kalmaz
            return new Promise((r) => { const bit = () => { son(); r(); }; a.onfinish = bit; a.oncancel = bit; setTimeout(bit, sure + 120); });
        }
        function etiketle(k) {
            const t = taslar[k], p = [k];
            if (t) p.push(RENK(t.t) + ' ' + AD[t.t.toLowerCase()]);
            if (isaretler.yildiz && isaretler.yildiz.includes(k)) p.push('yıldız');
            if (hedef.includes(k)) p.push(t ? 'alabilirsin' : 'gidebilirsin');
            if (secili === k) p.push('seçili');
            if (isaretler.tehlike && isaretler.tehlike.includes(k)) p.push('tehlikeli');
            if (isaretler.acikta && isaretler.acikta.includes(k)) p.push('açıkta');
            el[k].setAttribute('aria-label', p.join(', '));
        }
        function ciz() {
            const I = isaretler, var_ = (l, k) => !!l && l.includes(k);
            kareler.forEach((k) => {
                const c = el[k].classList;
                c.toggle('selected', secili === k);
                c.toggle('valid-move', hedef.includes(k));
                c.toggle('valid-capture', hedef.includes(k) && !!taslar[k]);
                c.toggle('last-move', var_(I.son, k));
                c.toggle('in-check', I.sah === k);
                c.toggle('st-tehlike', var_(I.tehlike, k));
                c.toggle('st-parla', var_(I.parla, k));
                c.toggle('st-acikta', var_(I.acikta, k));
                c.toggle('st-yildiz', var_(I.yildiz, k));
                c.toggle('st-hedef', I.hedef === k);
                el[k].tabIndex = k === imlec ? 0 : -1;
                etiketle(k);
                if (taslar[k]) taslar[k].e.classList.toggle('secili', secili === k);
            });
            tahta.classList.toggle('secimde', !!secili);
        }

        /** Dizilimi kurar. ms > 0: yerinden oynayan taş kayar, eksilen söner, yeni gelen belirir. */
        function diz(T, ms) {
            nesil++; secili = null; hedef = [];
            const fazla = [], eksik = [];
            for (const k in taslar) if (T[k] !== taslar[k].t) { fazla.push([k, taslar[k]]); delete taslar[k]; }
            for (const k in T) if (!taslar[k]) eksik.push(k);
            const sozler = [];
            eksik.forEach((k) => {
                const adaylar = fazla.filter((f) => f[1].t === T[k]);
                const i = adaylar.length ? fazla.indexOf(adaylar.sort((a, b) => uzak(a[0], k) - uzak(b[0], k))[0]) : -1;
                if (i >= 0) {
                    const [eski, o] = fazla.splice(i, 1)[0], b = olcu();
                    yerlestir(o.e, k); taslar[k] = o;
                    sozler.push(sur(o.e, (sut(eski) - sut(k)) * b, (sat(eski) - sat(k)) * b, ms || 0));
                } else {
                    taslar[k] = tasYap(T[k], k);
                    if (ms) taslar[k].e.animate?.([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: azHareket() ? 1 : 200, easing: 'ease-out' });
                }
            });
            fazla.forEach((f) => f[1].e.remove());
            ciz();
            return Promise.all(sozler);
        }
        const uzak = (a, b) => Math.hypot(sut(a) - sut(b), sat(a) - sat(b));

        /** Alınan taş küçülerek tepsiye uçar. */
        function ucur(o, tepsi) {
            const r = o.e.getBoundingClientRect(), h = tepsi && tepsi.getBoundingClientRect();
            if (!h || !o.e.animate || azHareket()) { o.e.remove(); return; }
            o.e.classList.add('ucuyor');
            const dx = h.left + h.width / 2 - r.left - r.width / 2, dy = h.top + h.height / 2 - r.top - r.height / 2;
            const a = o.e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.45}px,${dy * 0.45 - r.height * 0.5}px) scale(.85)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0.4 }], { duration: 420, easing: 'ease-in-out' });
            const bit = () => o.e.remove();
            a.onfinish = bit; setTimeout(bit, 700);
        }
        /** a'daki taş b'ye gider. al: alınan taşın karesi (geçerken alma b'den farklıdır), yeni: piyonun dönüştüğü taş. */
        function kay(a, b, ms, S) {
            S = S || {};
            nesil++;
            const o = taslar[a], n = olcu(), al = S.al || b;
            if (!o) return Promise.resolve();
            if (taslar[al] && al !== a) { ucur(taslar[al], S.tepsi); delete taslar[al]; }
            delete taslar[a];
            const eskiX = S.yer ? S.yer.x : (sut(a) - sut(b)) * n, eskiY = S.yer ? S.yer.y : (sat(a) - sat(b)) * n;
            o.e.style.transform = '';
            yerlestir(o.e, b);
            taslar[b] = o;
            secili = null; hedef = [];
            ciz();
            return sur(o.e, eskiX, eskiY, S.yer ? 90 : ms).then(() => {
                if (S.yeni && taslar[b] === o && !olu) { o.e.remove(); taslar[b] = tasYap(S.yeni, b); ciz(); }
            });
        }

        // ------------------------------------------------------------ seçim
        function sec(k) {
            secili = k; hedef = k ? K.hedefler(k) : [];
            nesil++;
            if (k) imlec = k;
            ciz();
        }
        const birak = () => { if (secili) sec(null); };
        function oyna(a, b, S) { const h = hedef.includes(b); if (!h) return false; secili = null; hedef = []; ciz(); K.oyna(a, b, S || {}); return true; }
        /** Bir kareye basıldı (klavye ya da dokunuş). Döner: 'oynadi' | 'secti' | 'bos' */
        function bas(k) {
            if (secili && hedef.includes(k)) { oyna(secili, k); return 'oynadi'; }
            if (K.benim(k)) { sec(k); if (K.secti) K.secti(k); return 'secti'; }
            if (secili && K.yasak && K.yasak(secili, k)) return 'yasak';
            if (secili) birak(); else if (K.bos) K.bos(k);
            return 'bos';
        }

        // ------------------------------------------------------------ parmak ve fare
        function kareAl(x, y) {
            const r = tahta.getBoundingClientRect(), c = Math.floor((x - r.left) / r.width * 8), s = Math.floor((y - r.top) / r.height * 8);
            return c >= 0 && c < 8 && s >= 0 && s < 8 ? kareler[s * 8 + c] : null;
        }
        /** Parmak hedef karenin biraz dışına değdiyse o hedefi verir (küçük ekran). */
        function yakinHedef(x, y) {
            const r = tahta.getBoundingClientRect(), b = r.width / 8;
            let en = YAPIS * b, sonuc = null;
            hedef.forEach((k) => {
                const l = r.left + sut(k) * b, u = r.top + sat(k) * b, d = Math.hypot(Math.max(l - x, 0, x - l - b), Math.max(u - y, 0, y - u - b));
                if (d < en) { en = d; sonuc = k; }
            });
            return sonuc;
        }
        function indi(o) {
            if (o.button || olu) return;
            const k = kareAl(o.clientX, o.clientY);
            if (!k) return;
            o.preventDefault();
            el[k].focus({ preventScroll: true });
            imlec = k;
            const once = secili === k;
            const p = { kare: k, x: o.clientX, y: o.clientY, once, nesil: 0, surukle: false, dokunma: o.pointerType === 'touch' };
            if (once) p.sonuc = 'secti';
            else if (secili && !hedef.includes(k) && !K.benim(k) && yakinHedef(o.clientX, o.clientY)) { oyna(secili, yakinHedef(o.clientX, o.clientY)); p.sonuc = 'oynadi'; }
            else p.sonuc = bas(k);
            p.nesil = nesil;
            parmak.set(o.pointerId, p);
            try { tahta.setPointerCapture(o.pointerId); } catch (e) { /* test ya da eski tarayıcı */ }
        }
        function kaydi(o) {
            const p = parmak.get(o.pointerId);
            if (!p || p.sonuc !== 'secti' || p.nesil !== nesil || secili !== p.kare) return;
            const dx = o.clientX - p.x, dy = o.clientY - p.y;
            if (!p.surukle) {
                if (Math.hypot(dx, dy) < ESIK) return;
                p.surukle = true;
                const r = el[p.kare].getBoundingClientRect();
                p.kx = r.left + r.width / 2; p.ky = r.top + r.height / 2;
                tahta.classList.add('surukluyor');
                taslar[p.kare].e.classList.add('surukle');
            }
            const yuk = p.dokunma ? 30 : 0;         // taş parmağın altında kaybolmasın
            p.sx = o.clientX - p.kx; p.sy = o.clientY - p.ky - yuk;
            taslar[p.kare].e.style.transform = `translate(${p.sx}px,${p.sy}px)`;
            const h = kareAl(o.clientX, o.clientY);
            isaretler.hedef = h && hedef.includes(h) ? h : null;
            ciz();
        }
        function kalkti(o) {
            const p = parmak.get(o.pointerId);
            if (!p) return;
            parmak.delete(o.pointerId);
            if (p.surukle) {
                tahta.classList.remove('surukluyor');
                isaretler.hedef = null;
                const t = taslar[p.kare];
                if (!t || p.nesil !== nesil || secili !== p.kare) { if (t) t.e.style.transform = ''; ciz(); return; }
                t.e.classList.remove('surukle');
                const h = o.type === 'pointerup' ? kareAl(o.clientX, o.clientY) || yakinHedef(o.clientX, o.clientY) : null;
                if (h && hedef.includes(h)) {
                    const b = olcu();
                    oyna(p.kare, h, { surukle: true, yer: { x: p.sx - (sut(h) - sut(p.kare)) * b, y: p.sy - (sat(h) - sat(p.kare)) * b } });
                    if (taslar[p.kare] === t) { t.e.style.transform = ''; ciz(); }      // hamle kabul edilmedi
                    return;
                }
                t.e.style.transform = '';
                sur(t.e, p.sx, p.sy, 160);
                if (h && h !== p.kare && K.yasak) K.yasak(p.kare, h);
                ciz();
                return;
            }
            // Zaten seçili taşa ikinci kez dokunuldu: bırak. Bu arada başka parmak oynadıysa (nesil) dokunuş sayılmaz.
            if (o.type === 'pointerup' && p.once && p.nesil === nesil && secili === p.kare) birak();
        }
        tahta.addEventListener('pointerdown', indi);
        tahta.addEventListener('pointermove', kaydi);
        tahta.addEventListener('pointerup', kalkti);
        tahta.addEventListener('pointercancel', kalkti);
        tahta.addEventListener('contextmenu', (o) => o.preventDefault());
        tahta.addEventListener('dragstart', (o) => o.preventDefault());
        // detail 0: ekran okuyucunun "tıkla"sı; parmağın ve farenin tıklaması pointerdown'da işlendi
        tahta.addEventListener('click', (o) => { const b = o.target.closest && o.target.closest('.chess-cell'); if (b && !o.detail) bas(b.dataset.kare); });

        // ------------------------------------------------------------ klavye
        function odakla(k) { imlec = k || imlec; ciz(); el[imlec].focus({ preventScroll: true }); }
        function tus(o) {
            const Y = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[o.key];
            if (Y) {
                const c = Math.max(0, Math.min(7, sut(imlec) + Y[0])), r = Math.max(0, Math.min(7, sat(imlec) + Y[1]));
                o.preventDefault();
                odakla(tahta.contains(document.activeElement) ? kareler[r * 8 + c] : imlec);
                return true;
            }
            if ((o.key === 'Enter' || o.key === ' ') && tahta.contains(document.activeElement)) {
                o.preventDefault();
                if (!o.repeat) { if (secili === imlec) birak(); else bas(imlec); }
                return true;
            }
            return false;
        }

        // ------------------------------------------------------------ oklar ve vurgular
        function okCiz(a, b, tur, ms) {
            const x1 = sut(a) + 0.5, y1 = sat(a) + 0.5, x2 = sut(b) + 0.5, y2 = sat(b) + 0.5, d = Math.hypot(x2 - x1, y2 - y1) || 1, u = [(x2 - x1) / d, (y2 - y1) / d];
            const pay = tur === 'rakip' ? 0.46 : 0.12, boy = tur === 'rakip' ? 0.34 : 0.42;      // rakibin oku taşının önünde biter, taşı örtmez
            const uc = [x2 - u[0] * pay, y2 - u[1] * pay], bas_ = [uc[0] - u[0] * boy, uc[1] - u[1] * boy], n = [-u[1] * 0.26, u[0] * 0.26];
            const g = document.createElementNS(NS, 'g'), l = document.createElementNS(NS, 'path'), p = document.createElementNS(NS, 'path');
            g.setAttribute('class', 'st-ok-' + (tur || 'rakip'));
            l.setAttribute('d', `M${x1 + u[0] * (d < 1.2 ? 0.1 : 0.2)} ${y1 + u[1] * (d < 1.2 ? 0.1 : 0.2)}L${bas_[0]} ${bas_[1]}`); l.setAttribute('class', 'govde');
            p.setAttribute('d', `M${uc[0]} ${uc[1]}L${bas_[0] + n[0]} ${bas_[1] + n[1]}L${bas_[0] - n[0]} ${bas_[1] - n[1]}Z`); p.setAttribute('class', 'uc');
            g.append(l, p); ok.append(g);
            if (ms) setTimeout(() => { g.classList.add('sonuyor'); setTimeout(() => g.remove(), 350); }, ms);
            return g;
        }
        function cizgi(a, b) {
            const l = document.createElementNS(NS, 'path');
            l.setAttribute('d', `M${sut(a) + 0.5} ${sat(a) + 0.5}L${sut(b) + 0.5} ${sat(b) + 0.5}`); l.setAttribute('class', 'st-cizgi');
            ok.append(l);
        }
        /** Taşı yerinde zıplatır (ipucu, kutlama). */
        function zipla(k, kez) {
            const t = taslar[k], r = t && t.e.firstChild;
            if (!r || !r.animate || azHareket()) return;
            r.animate([{ translate: '0 0' }, { translate: '0 -22%', easing: 'ease-in' }, { translate: '0 0' }], { duration: 420, iterations: kez || 1, easing: 'ease-out' });
        }
        function salla(k) {
            const t = taslar[k], r = t && t.e.firstChild;
            if (!r || !r.animate || azHareket()) return;
            r.animate([0, -7, 7, -5, 5, 0].map((x) => ({ translate: x + '% 0' })), { duration: 320 });
        }

        ciz();
        return {
            kok: cer, tahta, kareOgesi: (k) => el[k],
            diz, kay, sec, birak, bas, tus, odakla, zipla, salla, cizgi,
            isaret: (o) => { isaretler = Object.assign({}, o); ciz(); },
            ekle: (o) => { Object.assign(isaretler, o); ciz(); },
            ok: okCiz, okSil: () => ok.replaceChildren(),
            secili: () => secili, hedefler: () => hedef.slice(),
            dizilim: () => Object.fromEntries(Object.entries(taslar).map(([k, o]) => [k, o.t])),
            tasOgesi: (k) => (taslar[k] ? taslar[k].e : null),
            kapat: () => { olu = true; parmak.clear(); cer.remove(); },
        };
    }

    return { kur, kareler, resim, YILDIZ };
})();
