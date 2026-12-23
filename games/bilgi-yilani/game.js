/* Bilgi Yılanı — akış: menü, girdi, ses, kayıt, bölüm geçişi. Kural js/motor.js'te, çizim js/cizim.js'te. */
/* global EduKit, OyunGorsel, YilanMotor, YilanBolum, YilanCizim */
'use strict';

/* ---------------- kayıt ---------------- */
const BilnetBridge = {
    QUEUE_KEY: 'bilnet_score_queue',
    async submitScore(p) {
        try {
            const r = await EduKit.storage.get(this.QUEUE_KEY), q = r && r.value ? JSON.parse(r.value) : [];
            q.push({ ...p, ts: Date.now() });
            while (q.length > 50) q.shift();
            await EduKit.storage.set(this.QUEUE_KEY, JSON.stringify(q));
        } catch (e) { /* kayıt yoksa oyun yine oynanır */ }
    },
};
const KAYIT_ADI = 'bilgiyilani_stats';

window.Oyun = (function () {
    const M = YilanMotor, C = YilanCizim, L = YilanBolum.BOLUMLER, B = YilanBolum.BAHCELER, HEDEF = YilanBolum.HEDEF;
    const $ = (id) => document.getElementById(id);
    const az = matchMedia('(prefers-reduced-motion: reduce)').matches, dokunma = matchMedia('(pointer: coarse)').matches;
    /** best: basamak başına en iyi puan (eski oyundan da gelir), bolum: { '1-1': yıldız }; 0 = açık ama bitmedi */
    const K = { plays: 0, correct: 0, wrong: 0, longest: 0, best: { 1: 0, 2: 0, 3: 0, 4: 0 }, bolum: {} };
    const O = { ekran: 'menu', i: 0, D: null, dur: false, say: 0, toplanan: [], bahce: 0, bekleyen: 0, yazildi: false, ilk: false, seri: 0 };   // seri: art arda yanlışsız doğru sayısı
    let yuklendi = false;

    function kaydet() { if (yuklendi) EduKit.storage.set(KAYIT_ADI, JSON.stringify(K)); }
    async function yukle() {
        try {
            const r = await EduKit.storage.get(KAYIT_ADI), v = r && r.value ? JSON.parse(r.value) : null;
            if (v && typeof v === 'object') { Object.assign(K, v); K.best = { 1: 0, 2: 0, 3: 0, 4: 0, ...(v.best || {}) }; K.bolum = v.bolum && typeof v.bolum === 'object' ? v.bolum : {}; }
            // eski oyunda bir basamakta puanı olan çocuk o basamağın bahçelerinden başlayabilir
            if (v && !v.bolum) B.forEach((b, i) => { if (i && K.best[b.tier] > 0) K.bolum[`${i + 1}-1`] = 0; });
        } catch (e) { /* bozuk kayıt: baştan */ }
        yuklendi = true;
    }
    const yildizi = (i) => K.bolum[L[i].kod] || 0;
    const acik = (i) => i === 0 || K.bolum[L[i].kod] !== undefined || yildizi(i - 1) > 0;
    const hepsi = () => L.every((_, i) => yildizi(i) > 0);
    /** Kaldığı yer: açık ama bitmemiş en ileri bölüm; hepsi bittiyse üç yıldızı eksik ilk bölüm */
    function kaldigi() {
        for (let i = L.length - 1; i >= 0; i--) if (acik(i) && !yildizi(i)) return i;
        const e = L.findIndex((_, i) => yildizi(i) < 3);
        return e < 0 ? 0 : e;
    }

    /** Odak halkası yalnız klavye kullanana görünsün */
    let klavye = false;
    const odak = (e) => { if (klavye) e.focus({ preventScroll: true }); };

    /* ---------------- ses ---------------- */
    const nota = (f, s, z, tur, v) => EduKit.tone(f, s, tur || 'triangle', v || 0.06, z || 0);
    const SES = {
        don: () => nota(520, 0.03, 0, 'sine', 0.018),
        iyi: () => { const t = 523 * 2 ** (Math.min(7, O.D.dogru - 1) / 12); nota(t, 0.09); nota(t * 1.26, 0.09, 0.08); nota(t * 1.5, 0.16, 0.16); },
        kotu: () => { nota(330, 0.14, 0, 'sine', 0.06); nota(262, 0.22, 0.13, 'sine', 0.06); },
        carp: () => { nota(190, 0.10, 0, 'sine', 0.10); nota(140, 0.16, 0.08, 'sine', 0.09); },
        durt: () => nota(300, 0.07, 0, 'sine', 0.03),
        tunel: () => { nota(300, 0.08, 0, 'sine', 0.05); nota(600, 0.12, 0.07, 'sine', 0.05); },
        ugur: () => { nota(880, 0.05, 0, 'sine', 0.05); nota(990, 0.07, 0.07, 'sine', 0.05); },
        bitti: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, 0.18, i * 0.11, 'triangle', 0.07)),
        say: (n) => nota(n ? 440 : 880, 0.10, 0, 'sine', 0.05),
        yandi: () => [392, 349, 294].forEach((f, i) => nota(f, 0.2, i * 0.16, 'sine', 0.06)),
    };

    /* ---------------- menü ---------------- */
    function resim(ikon, sinif) { const r = new Image(); r.src = OyunGorsel.yol('ortak', ikon); r.alt = ''; r.draggable = false; if (sinif) r.className = sinif; return r; }
    function menuCiz() {
        const kal = kaldigi(), kap = $('bahceler'), bol = $('bolumler');
        kap.textContent = ''; bol.textContent = '';
        B.forEach((b, n) => {
            const d = document.createElement('button'), i = document.createElement('i'), ac = acik(n * 5);
            d.type = 'button'; d.style.backgroundImage = `url("${OyunGorsel.yol('bilgi-yilani', 'zemin_' + (n + 1))}")`;
            d.className = (n === O.bahce ? 'on' : '') + (ac ? '' : ' kilitli');
            d.setAttribute('aria-label', `${n + 1}. bahçe: ${b.ad}${ac ? '' : ', kilitli'}`); d.setAttribute('aria-pressed', n === O.bahce);
            if (ac) i.textContent = n + 1; else i.append(resim('kilit'));
            d.append(i);
            d.onclick = () => { O.bahce = n; O.i = acik(n * 5) ? [4, 3, 2, 1, 0].map((s) => n * 5 + s).find((q) => acik(q) && !yildizi(q)) ?? n * 5 : kal; menuCiz(); };
            kap.append(d);
        });
        const b = B[O.bahce], k = document.createElement('small');
        $('bahceAd').textContent = b.ad; k.textContent = b.konu; $('bahceAd').append(k);
        for (let s = 0; s < 5; s++) {
            const n = O.bahce * 5 + s, d = document.createElement('button'), ac = acik(n);
            d.type = 'button'; d.className = (n === O.i ? 'on' : '') + (ac ? '' : ' kilitli'); d.disabled = !ac;
            d.setAttribute('aria-label', `Bölüm ${L[n].kod}${ac ? `, ${yildizi(n)} yıldız` : ', kilitli'}`);
            const ad = document.createElement('span'); ad.textContent = L[n].kod; d.append(ad);
            if (ac) { const y = document.createElement('span'); y.className = 'y'; for (let q = 0; q < 3; q++) y.append(resim('yildiz', q < yildizi(n) ? '' : 'bos')); d.append(y); } else d.append(resim('kilit', 'kilit'));
            d.onclick = () => basla(n);
            bol.append(d);
        }
        $('oynaYazi').textContent = `Oyna: ${L[O.i].kod}`;
    }
    function menu() {
        O.ekran = 'menu'; O.D = null; O.dur = false; clearTimeout(O.bekleyen); clearTimeout(O.say); O.say = 0;
        O.i = kaldigi(); O.bahce = L[O.i].bahce;
        for (const id of ['durPerde', 'sonPerde', 'tamam', 'soz']) $(id).classList.remove('show');
        $('hud').hidden = true; $('menu').hidden = false;
        yerles(); menuCiz();
        C.bahceYukle(O.bahce); odak($('oynaBtn'));
    }

    /* ---------------- bölüm ---------------- */
    function basla(i) {
        EduKit.audio.init();
        clearTimeout(O.bekleyen); clearTimeout(O.say); O.say = 0;
        for (const id of ['durPerde', 'sonPerde', 'tamam']) $(id).classList.remove('show');
        $('menu').hidden = true; $('hud').hidden = false;
        document.querySelectorAll('.ucan').forEach((e) => e.remove());
        if (document.activeElement) document.activeElement.blur();
        const b = L[i];
        Object.assign(O, { ekran: 'oyun', i, bahce: b.bahce, dur: false, toplanan: [], yazildi: false, D: M.kur(b, Math.random, { sorucu: YilanBolum.sorucu(b, Math.random) }) });
        K.plays++; kaydet();
        yerles(); C.sifirla(O.D); C.bahceYukle(b.bahce);
        $('bolumNo').textContent = b.kod;
        yaprakYaz(); sayacYaz(); yuvaYaz();
        olaylar();
        const kontrol = yildizi(0) ? '' : dokunma ? 'Parmağını kaydır, Kıvrık döner.' : 'Ok tuşlarıyla yön ver.';
        soz(b.soz || (dokunma ? 'Kaydır ve başla!' : 'Bir ok tuşuna bas ve başla!'), kontrol);
    }
    function yerles() { C.yerles(O.ekran === 'menu' ? O.bahce : L[O.i].bahce); soruSigdir(); }
    function soz(a, k) {
        const s = $('soz');
        s.textContent = a;
        if (k) { const m = document.createElement('small'); m.textContent = k; s.append(m); }
        sozYer();
        s.classList.toggle('show', !!a);
    }
    /** Yatık telefonda sorunun hemen altına; oraya sığmazsa ve dar telefonda alanın boş yerine */
    function sozYer() {
        const s = $('soz'), t = C.V.tur, alt = () => s.offsetTop + s.offsetHeight + (t === 'kisa' ? 0 : 4);
        s.style.left = s.style.top = s.style.maxWidth = ''; s.classList.toggle('icte', t === 'kisa');
        if (t === 'yan') { s.style.top = $('soru').offsetTop + $('soru').offsetHeight + 8 + 'px'; if (alt() > innerHeight) s.classList.add('icte'); }
        if (s.classList.contains('icte') && O.D) {
            let y = null;
            for (const g of [236, 190, 150, 124]) {                              // geniş kutu bir şeye değiyorsa daralt
                s.style.maxWidth = g + 'px';
                const k = C.bosYer(O.D, s.offsetWidth, s.offsetHeight);
                if (!y || k.u > y.u) y = { ...k, g };
                if (y.u >= 0) break;
            }
            s.style.maxWidth = y.g + 'px'; s.style.left = y.x + 'px'; s.style.top = y.y + 'px';
        } else if (t === 'dik' && alt() > innerHeight) s.style.top = innerHeight - 4 - s.offsetHeight + 'px';
    }
    function yaprakYaz() { const n = O.D.yaprak; [...$('yapraklar').children].forEach((r, i) => r.classList.toggle('gitti', i >= n)); $('yapraklar').setAttribute('aria-label', `${n} yaprak`); }
    function sayacYaz() { $('sayi').textContent = `${O.toplanan.length}/${HEDEF}`; }
    function yuvaYaz() {
        const y = $('yuvalar');
        while (y.children.length < HEDEF) y.append(document.createElement('span'));
        [...y.children].forEach((s, i) => {
            const m = O.toplanan[i];
            if (m === undefined) { s.textContent = ''; s.className = ''; } else if (!s.firstChild) { s.append(C.GORSEL.oge('k_' + C.MEYVE[m], 28)); s.className = 'dolu zip-gel'; }
        });
    }

    /** Soru metni; bilinmeyen (?) ya da bulunan sayı renkli kutuda */
    function soruYaz(s, durum) {
        const k = $('soru'), par = durum ? s.tam : s.s;
        k.textContent = '';
        const parca = par.split(' ');
        // cevabın yeri: soru işaretinin olduğu yer; "kaç?" sorusunda son sayı
        const yer = s.s.split(' ').indexOf('?'), son = yer >= 0 ? yer : durum ? parca.length - 1 : -1;
        parca.forEach((p, i) => { const e = document.createElement('span'); e.textContent = p; if (i === son) e.className = 'bilinmez'; k.append(e); });
        k.className = durum || '';
        if (!durum && !az) { void k.offsetWidth; k.classList.add('gel'); }
        soruSigdir();
    }
    /** Uzun soru dar ekranda taşmasın: yazı gerektiği kadar küçülür */
    function soruSigdir() {
        const k = $('soru');
        k.style.fontSize = '';
        if ($('hud').hidden) return;
        // ortalı satır iki yana birden taşar, scrollWidth yarısını görmez: parçaların kenarına bakılır
        const tasar = () => { const r = k.getBoundingClientRect(), L = [...k.children].map((e) => e.getBoundingClientRect()); return L.some((e) => e.left < r.left + 7 || e.right > r.right - 7); };
        for (let b = parseFloat(getComputedStyle(k).fontSize); b > 18 && tasar(); b -= 1) k.style.fontSize = b - 1 + 'px';
    }

    /** Doğru meyve sepete (ya da göstergedeki yerine) uçar */
    function ucur(m) {
        const D = O.D, V = C.V, no = D.dogru - 1, var_ = () => {
            if (O.D !== D) return;
            O.toplanan.push(m.tur); C.sepeteDustu(m.tur); sayacYaz(); yuvaYaz();
            const s = $('sayac'); s.classList.remove('zip-gel'); if (V.tur === 'kisa') { void s.offsetWidth; s.classList.add('zip-gel'); }
        };
        if (az || !document.body.animate) return var_();
        const e = C.GORSEL.oge('k_' + C.MEYVE[m.tur], Math.max(38, V.hucre)), x = C.ekranX(m.x, m.y), y = C.ekranY(m.x, m.y);
        let hx, hy;
        if (V.sepet) { hx = V.sepet.x; hy = V.sepet.y - 24 * V.sepet.k; } else { const r = (V.tur === 'dik' ? $('yuvalar').children[no] : $('sayac')).getBoundingClientRect(); hx = r.x + r.width / 2; hy = r.y + r.height / 2; }
        e.classList.add('ucan'); document.body.append(e);
        const w = parseFloat(e.style.width) / 2, h = parseFloat(e.style.height) / 2, T = (a, b, k) => `translate(${a - w}px, ${b - h}px) scale(${k})`;
        const ty = Math.min(y, hy) - V.hucre * 1.4, KARE = [];
        for (let i = 0; i <= 10; i++) { const u = i / 10, q = 1 - u; KARE.push({ transform: T(q * q * x + 2 * q * u * (x + hx) / 2 + u * u * hx, q * q * y + 2 * q * u * ty + u * u * hy, 1.1 - 0.35 * u) }); }
        const a = e.animate(KARE, { duration: 560, easing: 'cubic-bezier(.4,.1,.7,1)' });
        a.onfinish = a.oncancel = () => { e.remove(); var_(); };
    }

    function olaylar() {
        const D = O.D;
        for (const o of D.olaylar.splice(0)) {
            C.olay(D, o);
            if (o.t === 'soru') soruYaz(o.soru);
            else if (o.t === 'yola') { SES.don(); $('soz').classList.remove('show'); } else if (o.t === 'ye') {
                soruYaz(o.soru, o.dogru ? 'iyi' : 'kotu');
                if (o.dogru) { SES.iyi(); ucur(o.m); K.correct++; O.seri++; } else { SES.kotu(); K.wrong++; O.seri = 0; }
            } else if (o.t === 'carp') { SES.carp(); yaprakYaz(); const y = $('yapraklar'); y.classList.remove('sars'); void y.offsetWidth; y.classList.add('sars'); } else if (o.t === 'geri') soz(dokunma ? 'Kaydır, devam et!' : 'Yön ver, devam et!');
            else if (o.t === 'durt') SES.durt();
            else if (o.t === 'tunel') SES.tunel();
            else if (o.t === 'ugur') SES.ugur();
            else if (o.t === 'bitis') { kazan(); if (L[O.i + 1]) C.bahceYukle(L[O.i + 1].bahce); }
            else if (o.t === 'bitti') bitti();
            else if (o.t === 'yandi') yandi();
        }
    }
    /** 100 puan = 1 jeton: geçilen bölüm öbür oyunlardaki gibi 2-3 jeton getirir */
    const puan = (D) => Math.max(0, D.dogru * 40 + D.yaprak * 10 - D.yanlis * 5);
    function yaz() {
        const D = O.D;
        if (O.yazildi) return;
        O.yazildi = true;
        K.longest = Math.max(K.longest || 0, D.enUzun); K.best[D.B.tier] = Math.max(K.best[D.B.tier] || 0, puan(D));
        kaydet();
        // yanlışsız bölümlerin doğruları toplanıp gider: 10 yanlışsız doğru isteyen rozet (Keskin Nişancı) 8 meyvelik bölümlerle de kazanılsın
        if (D.yanlis) O.seri = 0;
        BilnetBridge.submitScore({ gameId: 'bilgi-yilani', score: puan(D), tier: D.B.tier, stats: { correct: D.yanlis ? D.dogru : O.seri, wrong: D.yanlis, length: D.enUzun } });
    }
    /** Sepet doldu: bölüm o an yazılır, Kıvrık sepete girerken çıkan çocuk yıldızını kaybetmez */
    function kazan() {
        O.ilk = !hepsi();
        K.bolum[L[O.i].kod] = Math.max(yildizi(O.i), M.yildiz(O.D));
        yaz();
    }
    function bitti() {
        const y = M.yildiz(O.D), i = O.i, b = L[i], sira = L[i + 1];
        SES.bitti();
        [...document.querySelectorAll('#tamam .yildizlar img')].forEach((r, n) => r.classList.toggle('var', n < y));
        $('tamamAd').textContent = y === 3 ? 'Harika!' : y === 2 ? 'Çok güzel!' : 'Bitirdin!';
        $('tamamSira').textContent = sira ? (sira.bahce !== b.bahce ? `Yeni bahçe: ${sira.ad}` : `Sıradaki: ${sira.kod}`) : 'Sepet doldu!';
        // bildirim sepetin üstüne gelmesin: Kıvrık başını çıkarırken görünsün
        const V = C.V, s = O.D.bitis, uz = V.dik ? V.sat : V.sut, k = (s.x < (uz - 1) / 2 ? 0.78 : 0.22) * uz * V.hucre, T = $('tamam').style;
        T.left = V.x0 + (V.dik ? V.sut * V.hucre / 2 : k) + 'px'; T.top = V.y0 + (V.dik ? k : V.sat * V.hucre / 2) + 'px';
        $('soz').classList.remove('show'); $('tamam').classList.add('show');
        O.bekleyen = setTimeout(() => { if (sira) basla(i + 1); else son(O.ilk && hepsi()); }, 2200);
    }
    function pencere(r, bas, metin, dugme, is) {
        $('sonResim').src = OyunGorsel.yol('bilgi-yilani', r); $('sonBas').textContent = bas; $('sonMetin').textContent = metin; $('sonBtnYazi').textContent = dugme;
        $('sonBtn').onclick = is; $('tamam').classList.remove('show'); $('sonPerde').classList.add('show'); odak($('sonBtn'));
    }
    function yandi() {
        yaz(); SES.yandi();
        const D = O.D, i = O.i, kal = HEDEF - D.dogru;
        O.bekleyen = setTimeout(() => pencere('kivrik_on', kal <= 3 ? 'Az kaldı!' : 'Haydi, yeniden!', D.dogru ? `Sepete ${D.dogru} meyve koydun. Dolması için ${kal} meyve daha gerek.` : 'Yapraklar bitti. Çarpmadan önce dön, yolun açılsın.', 'Bir daha dene', () => basla(i)), 700);
    }
    function son(ilk) {
        const t = L.reduce((s, _, i) => s + yildizi(i), 0);
        pencere('kivrik_mutlu', ilk ? 'Bütün bahçeler tamam!' : 'Son sepet de doldu!', `${t} / ${L.length * 3} yıldızın var. ${t < L.length * 3 ? 'Eksik yıldızları toplamak ister misin?' : 'Hepsi senin!'}`, t < L.length * 3 ? 'Yıldız topla' : 'Yeniden oyna', () => basla(kaldigi()));
    }

    /* ---------------- duraklatma ---------------- */
    const oynuyor = () => O.ekran === 'oyun' && O.D && O.D.durum !== 'bitti' && O.D.durum !== 'yandi';
    function duraklat() {
        if (!oynuyor() || (O.dur && !O.say)) return;                              // geri sayarken de mola verilir
        clearTimeout(O.say); O.say = 0; $('geriSay').className = '';
        O.dur = true;
        $('durMetin').textContent = `Bölüm ${L[O.i].kod} · Sepette ${O.D.dogru} meyve var.`;
        $('durPerde').classList.add('show'); odak($('devamBtn'));
    }
    function devam() {
        if (!O.dur || O.say) return;
        $('durPerde').classList.remove('show');
        if (document.activeElement) document.activeElement.blur();
        if (O.D.durum === 'bekle') { O.dur = false; return; }
        let n = 3;
        const vur = () => {
            const g = $('geriSay');
            g.className = '';
            SES.say(n);
            if (!n) { O.dur = false; O.say = 0; return; }
            g.textContent = n--; void g.offsetWidth; g.className = 'at';
            O.say = setTimeout(vur, 620);
        };
        vur();
    }

    /* ---------------- girdi ---------------- */
    const sol = { x: -1, y: 0 }, sag = { x: 1, y: 0 }, yuk = { x: 0, y: -1 }, asa = { x: 0, y: 1 };
    const TUS = { ArrowLeft: sol, KeyA: sol, ArrowRight: sag, KeyD: sag, ArrowUp: yuk, KeyW: yuk, ArrowDown: asa, KeyS: asa };
    /** d: ekrandaki yön. Dik ekranda kural haritası çevrilidir. */
    function yonVer(d) {
        if (O.ekran !== 'oyun' || (O.dur && !O.say) || !O.D) return false;       // geri sayarken verilen yön de sayılır
        const ok = M.yon(O.D, C.V.dik ? M.cevir(d) : d);
        if (ok) { SES.don(); olaylar(); }
        return ok;
    }
    addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        klavye = true;
        // Enter: odakta düğme yoksa ekranın ana düğmesi
        if (e.key === 'Enter' && !e.repeat && !(document.activeElement instanceof HTMLButtonElement)) {
            const b = !$('menu').hidden ? $('oynaBtn') : O.dur && !O.say ? $('devamBtn') : $('sonPerde').classList.contains('show') ? $('sonBtn') : null;
            if (b) { e.preventDefault(); b.click(); return; }
        }
        const d = TUS[e.code] || TUS[e.key];
        if (d && O.ekran === 'oyun') { e.preventDefault(); if (!e.repeat) yonVer(d); return; }
        if (e.code === 'KeyP' && O.ekran === 'oyun' && !e.repeat) { e.preventDefault(); if (O.dur && !O.say) devam(); else duraklat(); } else if (e.code === 'Space' && O.ekran === 'oyun' && !(e.target instanceof HTMLButtonElement)) e.preventDefault();
    });
    // Kaydırma: parmak eşiği geçtiği an döner, kaldırmak gerekmez; aynı dokunuşla art arda dönülebilir. Kısa dokunuş, dokunulan yana döndürür.
    addEventListener('pointerdown', () => { klavye = false; }, true);
    // Her parmak ayrı izlenir: tuvalde duran başparmak ya da avuç ötekinin kaydırmasını engellemez.
    const parmaklar = new Map(), cv = $('cv');
    function dokun(x, y) {
        const D = O.D;
        if (!D || (O.dur && !O.say)) return;
        const V = C.V, b = D.dugum[0], vx = x - C.ekranX(b.x, b.y), vy = y - C.ekranY(b.x, b.y), g = D.durum === 'bekle' ? b.d : D.yon, e = V.dik ? M.cevir(g) : g;
        const yatay = vx < 0 ? sol : sag, dusey = vy < 0 ? yuk : asa, esik = V.hucre * 0.5;
        // engelde beklerken dokunulan yan neresiyse orası denenir, kapalıysa öbür eksen: köşede açık tek yol bakılan yönün tersi olabilir
        if (D.durum === 'dayan' && D.nazik && !D.ugurda) { const [a, c] = Math.abs(vx) > Math.abs(vy) ? [yatay, dusey] : [dusey, yatay]; return void (yonVer(a) || yonVer(c)); }
        if (D.durum === 'bekle' && Math.abs(e.x ? vx : vy) > Math.abs(e.x ? vy : vx) && (e.x ? vx * e.x : vy * e.y) > 0) return void yonVer(e);
        if (e.x && Math.abs(vy) > esik) yonVer(dusey); else if (e.y && Math.abs(vx) > esik) yonVer(yatay);
        else if (D.sira.length && Math.abs(e.x ? vx : vy) > esik) yonVer(e.x ? yatay : dusey);      // ilk dönüş sırada beklerken gelen ikinci dokunuş (U dönüşü) kaybolmaz
    }
    cv.addEventListener('pointerdown', (e) => {
        for (const o of parmaklar.values()) o.yalniz = false;
        const p = { x: e.clientX, y: e.clientY, t: performance.now(), kaydi: -Infinity, oynadi: e.pointerType === 'mouse', yalniz: !parmaklar.size };
        parmaklar.set(e.pointerId, p);
        try { cv.setPointerCapture(e.pointerId); } catch (x) { /* sentetik olay */ }
        if (p.oynadi) dokun(e.clientX, e.clientY);
    });
    cv.addEventListener('pointermove', (e) => {
        const p = parmaklar.get(e.pointerId);
        if (!p) return;
        const x = e.clientX - p.x, y = e.clientY - p.y, esik = Math.max(12, Math.min(22, C.V.hucre * 0.4));
        if (Math.max(Math.abs(x), Math.abs(y)) < esik) return;
        for (const o of parmaklar.values()) o.oynadi = true;                     // kaydırma sürerken basılı olan hiçbir parmak kalkınca dokunuş sayılmaz
        p.x = e.clientX; p.y = e.clientY; p.kaydi = performance.now();
        yonVer(Math.abs(x) > Math.abs(y) ? (x < 0 ? sol : sag) : y < 0 ? yuk : asa);
    });
    const birak = (e) => {
        const p = parmaklar.get(e.pointerId), simdi = performance.now();
        parmaklar.delete(e.pointerId);
        if (e.type !== 'pointerup' || !p || p.oynadi) return;
        // yön veren parmak basılıyken değip kalkan avuçtur; 3 sn'dir kaymayan parmak ise yalnız duruyordur, öteki elin dokunuşunu engellemez
        if ([...parmaklar.values()].some((o) => simdi - o.kaydi < 3000)) return;
        if (p.yalniz || simdi - p.t < 400) dokun(e.clientX, e.clientY);     // öteki parmakla birlikte uzun duran, tableti tutan eldir
    };
    cv.addEventListener('pointerup', birak); cv.addEventListener('pointercancel', birak);
    addEventListener('contextmenu', (e) => e.preventDefault());

    $('oynaBtn').onclick = () => basla(O.i);
    $('durBtn').onclick = duraklat; $('devamBtn').onclick = devam; $('durYeni').onclick = () => basla(O.i); $('durMenu').onclick = menu; $('sonMenu').onclick = menu;
    addEventListener('resize', () => {
        const dik = C.V.dik;
        yerles();
        if ($('soz').classList.contains('show')) sozYer();
        if (O.D && dik !== C.V.dik) { C.donduruldu(); if (O.D.durum !== 'bekle') duraklat(); }
    });
    EduKit.onHidden(() => { duraklat(); kaydet(); });

    /* ---------------- döngü ---------------- */
    let once = 0;
    function kare(t) {
        requestAnimationFrame(kare);                               // başta: tek karede hata olursa oyun donmasın
        const dt = Math.min(0.05, Math.max(0, (t - once) / 1000));
        once = t;
        if (O.ekran === 'oyun') {
            if (!O.dur) { M.ilerle(O.D, dt); olaylar(); }
            if (O.D) C.ciz(O.D, t / 1000, O.dur ? 0 : dt);
        }
    }
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', soruSigdir);   // yazı tipi sonradan inerse soru yeniden ölçülür
    C.yerles(0);
    // Yavaş ağda resimler beklenmez: menü kayıt okununca kurulur, hemen "Oyna"ya basan düz şekillerle başlar, resimler inince yerine geçer
    const kayitli = yukle().then(() => { menu(); requestAnimationFrame(kare); });
    Promise.all([kayitli, C.GORSEL.hazir.catch(() => {}), document.fonts ? document.fonts.load('900 30px Nunito', '0123456789 sayısının kaç?').catch(() => {}) : 0]).then(() => {
        document.documentElement.dataset.hazir = '1';
        yerles();
    });
    return { O, K, L, acik, kaldigi, basla, menu, yonVer, duraklat, devam };
})();
