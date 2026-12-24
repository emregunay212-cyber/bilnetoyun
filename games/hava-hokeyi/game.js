/* ============================================
   Hava Hokeyi — akış: menü, Sektirme Okulu, kupalar, maç arası soru, çevrim içi maç, giriş, ses, kayıt
   --------------------------------------------
   Bütün süreler sabit adımla sayılır (60 adım = 1 sn, HokeyMotor.saat): ekran tazelemesi oyunu hızlandırmaz.
   D.kip: menu | okul | mac | ag · D.evre: bekle | say | hazir | oyna | gol | don | kutla | son | soru | toren | koptu | ayrildi
   Çevrim içi: ?role=host|guest&lobbyId=…&name=… (js/games/hava-hokeyi.js açar). Üst sayfaya window.parent.HavaHokeyiKopru ile seslenir.
   ============================================ */
/* global OyunGorsel, EduKit, HokeyMotor, HokeyRakip, HokeyKural, HokeyAg, HokeySahne */
'use strict';

(function () {
    const M = HokeyMotor, K = HokeyKural, S = M.S, kis = M.kis, $ = (id) => document.getElementById(id);
    const azalt = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const P = new URLSearchParams(location.search), AGDA = P.has('role'), KURUCU = P.get('role') !== 'guest';
    const HAYVANLAR = ['panda', 'tavsan', 'kedi', 'penguen', 'kaplumbaga', 'baykus'], CANLI = { say: 1, hazir: 1, oyna: 1, gol: 1, don: 1 };
    const sahne = HokeySahne.kur($('zemin'), $('cv'), { azalt }), G = sahne.G;
    let kayit = K.oku(null), V = sahne.yer(), kutuBen = null, kutuO = null;

    const D = { kip: 'menu', evre: '', n: 0, mola: false, m: null, k: null, bot: null, no: 0, sira: 'sira', ben: 0, atan: -1, deneme: 0, atis: 0, vurN: 0, ovurN: 0, yazi: null, yaziN: 0, yol: null, golYol: null, iz: [], izSek: [], parla: null, kalkan: false, onceTur: '', dogru: 0, yanlis: 0, sonra: null, hak: false, uzun: 0 };
    const hedef = { x: 240, y: 660 }, once = { d: { x: 240, y: 500 }, t: [{ x: 240, y: 660 }, { x: 240, y: 140 }] };
    const kopru = () => { try { return window.parent !== window && window.parent.HavaHokeyiKopru || null; } catch (e) { return null; } };

    /* ---------- ses ---------- */
    let sonVur = 0;
    const cal = (f, s, tur, g, gec) => EduKit.tone(f, s, tur, g, gec);
    const ses = {
        vurus(h) { const t = performance.now(); if (t - sonVur < 50) return; sonVur = t; cal(250 + 34 * kis(h, 0, 20), 0.09, 'triangle', 0.10); cal(130, 0.05, 'square', 0.03); },
        duvar(h) { cal(170 + 9 * kis(h, 0, 13), 0.06, 'sine', 0.09); },
        direk() { cal(920, 0.16, 'triangle', 0.08); },
        kalkan() { [1180, 1560, 1960].forEach((f, i) => cal(f, 0.2, 'sine', 0.06, i * 0.05)); },
        gol(ben) { (ben ? [523, 659, 784, 1047] : [392, 349]).forEach((f, i) => cal(f, 0.18, 'triangle', 0.10, i * 0.09)); },
        say() { cal(440, 0.12, 'triangle', 0.09); }, git() { cal(880, 0.24, 'triangle', 0.10); },
        dogru() { [660, 880, 1175].forEach((f, i) => cal(f, 0.16, 'triangle', 0.09, i * 0.08)); }, yanlis() { cal(262, 0.22, 'sine', 0.09); },
        kazan() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => cal(f, 0.2, 'triangle', 0.10, i * 0.12)); }, ufle() { cal(320, 0.3, 'sine', 0.04); },
    };
    for (const o of ['pointerdown', 'keydown']) window.addEventListener(o, () => EduKit.audio.init(), { capture: true });

    /* ---------- kayıt, yıldız, puan ---------- */
    const sakla = () => { EduKit.storage.set(K.ANAHTAR, JSON.stringify(kayit)); };
    const BilnetBridge = {
        QUEUE_KEY: 'bilnet_score_queue',
        async submitScore(p) {
            try {
                const r = await EduKit.storage.get(this.QUEUE_KEY), q = r && r.value ? JSON.parse(r.value) : [];
                q.push({ ...p, ts: Date.now() });
                while (q.length > 50) q.shift();
                await EduKit.storage.set(this.QUEUE_KEY, JSON.stringify(q));
            } catch (e) { /* depolama kapalı */ }
        },
    };
    const puanYolla = (score, tier, seviye) => BilnetBridge.submitScore({ gameId: 'hava-hokeyi', score, tier, stats: { correct: D.dogru, wrong: D.yanlis, seviye } });

    /* ---------- görünüm yardımcıları ---------- */
    const yaz = (el, t) => { t = String(t); if (el.textContent !== t) el.textContent = t; };
    const goster = (id, v) => { $(id).hidden = !v; };
    const perde = (id, v) => $(id).classList.toggle('show', v);
    /** Üç yıldızın görevi yazıyla: maçta köşede ya da altta, molada listede; dar ekranda ayrıca geri sayımda masanın üstünde (tanit). */
    const tanit = (v) => document.body.classList.toggle('tanit', v);
    $('molaGorev').append(...[...$('gorevler').children].map((e) => e.cloneNode(true)));
    const yildizlar = (el, n, sinif) => { el.textContent = ''; for (let i = 0; i < 3; i++) { const r = document.createElement('img'); r.src = OyunGorsel.yol('ortak', 'yildiz'); r.alt = ''; r.draggable = false; r.className = (i < n ? 'dolu' : 'bos') + (sinif ? ' ' + sinif : ''); el.append(r); } };
    /** Maç sonunda her yıldız kendi göreviyle: alınmayanın ne istediği okunur. g: [true, false, true] */
    function yildizGorev(el, g) {
        yildizlar(el, 0);
        [...el.children].forEach((r, i) => { const k = document.createElement('span'), s = document.createElement('small'); r.className = g[i] ? 'dolu' : 'bos'; s.textContent = K.GOREV[i]; k.className = r.className; k.append(r, s); el.append(k); });
    }
    function soyle(ust, alt, adim, o) { D.yazi = Object.assign({ ust, alt: alt || '', yas: 0 }, o); D.yaziN = adim; }
    function sonra(adim, f) { D.sonra = { n: adim, f }; }
    const evre = (e) => { D.evre = e; D.n = 0; };

    function yerles() {
        const en = window.innerWidth, boy = window.innerHeight;
        if (!en || !boy) return;
        V = sahne.boyutla(en, boy, D.ben === 1, D.kip === 'mac');
        const U = V.y0 - V.c * V.s, yan = V.x0 - V.c * V.s, b = document.body.classList, st = document.documentElement.style;
        b.toggle('yatay', V.yatay); b.toggle('basik', V.basik); b.toggle('dikey', !V.yatay); b.toggle('serit', V.serit);
        b.toggle('sekmeli', V.basik || boy < 560 || (!V.yatay && boy < 800)); b.toggle('okul-hep', !V.yatay && boy >= 640); b.toggle('kisa', boy < 420);
        for (const [a, d] of [['--ust', U], ['--yan', Math.floor(yan)], ['--alt', V.alt], ['--mx', V.x0], ['--my', V.y0], ['--mw', V.w], ['--mh', V.h]]) st.setProperty(a, Math.round(d) + 'px');
        if (V.yatay) {                                                          // iki yanda, adını yazan tahta levhanın arkasında
            const w = Math.min(yan - 8, boy * 0.34), h = V.basik ? Math.min(w * 1.25, boy - 116) : w * 1.2, y = V.basik ? boy - 62 - h : V.y0 + V.h * 0.5 - h * 0.7;
            kutuBen = { x: yan / 2 - w / 2, y, w, h }; kutuO = { x: en - yan / 2 - w / 2, y, w, h };
        } else {
            const h = Math.min(V.alt - 4, 104);
            kutuBen = { x: 6, y: boy - h - 2, w: h * 0.9, h };
            kutuO = { x: en / 2 - V.ust * 0.55, y: U - V.ust * 0.93, w: V.ust * 1.1, h: V.ust * 0.93 };
        }
        st.setProperty('--ky', Math.round(kutuBen.y + kutuBen.h - 8) + 'px'); st.setProperty('--kw', Math.round(kutuBen.w) + 'px');
        if (D.evre === 'soru') soruCiz();
        if (D.kip === 'menu') menuSekme();
    }

    /* ---------- giriş ---------- */
    const hedefKoy = (x, y) => M.tokmakSinir(hedef, D.ben, x, y);
    /* Ekrandaki parmaklar: pointerId → { ax, ay: son yeri, d: üstüne bastığı düğme, cok: o sırada başka parmak da var } */
    const parmak = new Map();
    let etkin = null, uretilen = null;
    const oynaniyor = () => D.kip !== 'menu' && !D.mola && (CANLI[D.evre] || D.evre === 'bekle' || D.evre === 'koptu');
    /** Dokunmada tokmak parmağın 28 px ilerisinde (rakibe doğru) durur: parmak örtmez. */
    function imlec(e) { const t = e.pointerType === 'touch' ? 28 : 0, q = sahne.D(e.clientX + (V.yatay ? t : 0), e.clientY - (V.yatay ? 0 : t)); hedefKoy(q[0], q[1]); D.elle = true; }
    const kendiYarim = (X, Y) => { const [x, y] = sahne.D(X, Y); return x > -8 && x < S.W + 8 && (D.ben ? y > -8 && y < S.H / 2 : y > S.H / 2 && y < S.H + 8); };
    window.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') { if (oynaniyor() && !e.target.closest('button')) imlec(e); return; }
        const d = e.target.closest('button');
        parmak.forEach((q) => { q.cok = true; });
        parmak.set(e.pointerId, { ax: e.clientX, ay: e.clientY, d, cok: parmak.size > 0 || !e.isPrimary });
        if (d || !oynaniyor()) return;
        if (kendiYarim(e.clientX, e.clientY)) { etkin = e.pointerId; imlec(e); }
    });
    window.addEventListener('pointermove', (e) => {
        const p = parmak.get(e.pointerId);
        if (!oynaniyor()) { if (p) { p.ax = e.clientX; p.ay = e.clientY; } return; }
        if (e.pointerType !== 'touch') { imlec(e); return; }
        if (!p || p.d) return;                                          // düğmeye basan parmak tokmağı çekmez
        if (etkin !== e.pointerId) {                                    // duran parmak ancak 6 px oynayınca tokmağı alır
            if (Math.hypot(e.clientX - p.ax, e.clientY - p.ay) <= 6) return;
            etkin = e.pointerId;
        }
        p.ax = e.clientX; p.ay = e.clientY;
        imlec(e);
    });
    const birak = (e) => { parmak.delete(e.pointerId); if (etkin === e.pointerId) etkin = null; };
    /** Tarayıcı "click"i yalnız ekranda tek parmak varken yollar. Tableti ya da tokmağı tutan parmak dururken düğmeye basan parmağın tıkını oyun üretir. */
    window.addEventListener('pointerup', (e) => {
        const p = parmak.get(e.pointerId);
        birak(e);
        if (!p || !p.d || !p.cok || !p.d.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
        uretilen = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        p.d.click();
    });
    window.addEventListener('click', (e) => {                           // tarayıcı aynı dokunuş için kendi tıkını da yollarsa iki kez sayılmaz
        if (e.isTrusted && uretilen && e.timeStamp - uretilen.t < 400 && Math.hypot(e.clientX - uretilen.x, e.clientY - uretilen.y) < 24) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    window.addEventListener('pointercancel', birak);
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    const TUS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
    const basili = new Set(), kv = { x: 0, y: 0, vur: 0 };
    window.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        const dugme = document.activeElement && document.activeElement.tagName === 'BUTTON';
        if (e.code === 'KeyP' || e.code === 'Escape') { if (e.repeat) return; e.preventDefault(); if (D.kip === 'ag') EduKit.toast('Arkadaşın oynuyor, mola yok.'); else if (D.mola) molaBitir(); else molaVer(); return; }
        if (e.key === 'Enter' && !dugme) { if (e.repeat) return; if (D.evre === 'toren') torenBitir(); else if (D.mola) molaBitir(); else if (D.kip === 'menu') $('basla').click(); else if (D.evre === 'son' && !$('yeniden').hidden) $('yeniden').click(); return; }
        if (D.evre === 'soru' && !D.cevap) { const i = '123'.indexOf(e.key); if (i >= 0 && e.key.length === 1) { e.preventDefault(); cevapla(i); } return; }
        if (!oynaniyor()) return;
        if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && !kv.vur) kv.vur = 20; } else if (TUS[e.code]) { e.preventDefault(); basili.add(e.code); }
    });
    window.addEventListener('keyup', (e) => basili.delete(e.code));
    window.addEventListener('blur', () => basili.clear());
    /** Ok tuşları / WASD ekrandaki yöne göre, ivmeyle; Boşluk ileri vuruş (10 adım ileri, 10 adım geri). */
    function klavye() {
        let X = 0, Y = 0;
        for (const t of basili) { X += TUS[t][0]; Y += TUS[t][1]; }
        const u = Math.hypot(X, Y) || 1, [x, y] = sahne.yon(X / u * 12, Y / u * 12), ivme = X || Y ? 1.5 : 3;
        kv.x += kis(x - kv.x, -ivme, ivme); kv.y += kis(y - kv.y, -ivme, ivme);
        let ek = 0;
        if (kv.vur) { ek = (kv.vur > 10 ? 18 : -18) * (D.ben ? 1 : -1); kv.vur--; }
        if (kv.x || kv.y || ek) { hedefKoy(hedef.x + kv.x, hedef.y + kv.y + ek); D.elle = true; }
    }

    /* ---------- masa kurma ---------- */
    function temizle() {
        D.sonra = null; D.yazi = null; D.yol = D.golYol = D.parla = null; D.iz = []; D.izSek = []; D.atan = -1; D.vurN = D.ovurN = 0; D.elle = false; D.mola = false; D.dogru = D.yanlis = 0;
        kv.x = kv.y = kv.vur = 0; basili.clear();
        perde('soru', false); perde('mola', false); goster('son', false); goster('toren', false); tanit(false);
        sahne.etki.sil();
    }
    function sahneyeGec() {
        const b = document.body.classList;
        b.remove('menude'); b.toggle('okulda', D.kip === 'okul'); b.toggle('agda', D.kip === 'ag');
        goster('menu', false); goster('oyunda', true);
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        for (const s of ['takim', 'duygu']) G.yukle(s).catch(() => {});
        yerles();
    }
    const tokmakKoy = (x, y) => { const t = D.m.t[D.ben]; hedefKoy(x, y); t.x = t.hx = hedef.x; t.y = t.hy = hedef.y; ani(); };
    /** Yumuşatmayı sıfırlar: disk ya da tokmak bir yere KONDU, kaydırılmasın. */
    const ani = () => { once.d.x = D.m.d.x; once.d.y = D.m.d.y; D.m.t.forEach((t, i) => { once.t[i].x = t.x; once.t[i].y = t.y; }); sahne.etki.izSil(); };

    /* ---------- Sektirme Okulu ---------- */
    function okulAc(no, sira) {
        temizle();
        D.kip = 'okul'; D.no = no; D.sira = sira; D.deneme = 0; D.atis = 0; D.ben = 0; D.bot = null;
        D.m = K.okulMasa(no); D.k = { sk: [0, 0], kale: D.m.kale };
        tokmakKoy(K.OKUL[no].disk[0], Math.min(700, K.OKUL[no].disk[1] + 84));
        yaz($('soz'), K.OKUL[no].soz);
        evre('hazir'); sahneyeGec(); gosterge();
    }
    function okulAdim() {
        const m = D.m, o = K.OKUL[D.no];
        if (D.evre === 'hazir') { M.yalnizTokmak(m); if (D.n >= 18) evre('oyna'); return; }
        if (D.evre === 'don') {                                                 // kaçan disk yerine kayar, ceza yok
            M.yalnizTokmak(m); m.d.x += (o.disk[0] - m.d.x) * 0.2; m.d.y += (o.disk[1] - m.d.y) * 0.2;
            if (D.n >= 24) { M.diskKoy(m, o.disk[0], o.disk[1]); D.atis = 0; evre('oyna'); if (D.deneme >= 4) ipucu(); }
            return;
        }
        if (D.evre !== 'oyna') return;
        const g = M.adim(m);
        olaylar(m);
        if (!D.atis) { m.dur = 0; if (m.sonVuran === 0) { D.atis = 1; D.deneme++; D.yol = null; D.parla = null; } } else D.atis++;
        if (g === 0) { okulBitti(); return; }
        if (g === 1 || (D.atis && (D.atis > 150 || (D.atis > 30 && Math.hypot(m.d.vx, m.d.vy) < 0.8)))) { if (g === 1) M.diskKoy(m, 240, 740); evre('don'); }
    }
    /** Dört denemeden sonra vurulacak yer parlar. */
    function ipucu() {
        const o = K.OKUL[D.no], c = K.okulCozum(D.no)[0];
        if (!c) return;
        const r = c.aci * Math.PI / 180, y = M.yol(D.m, 10 * Math.sin(r), -10 * Math.cos(r), 2);
        D.parla = o.sekme ? [y.sek[0].x, y.sek[0].y] : [y.nokta[y.nokta.length - 1][0], S.DUV];
    }
    const OKUL_SOZ = 'İlk 2 denemede gol atarsan 3 yıldız.';
    function okulBitti() {
        const y = K.okulYildiz(D.deneme), ilk = !kayit.okul[D.no];
        kayit.okul[D.no] = Math.max(kayit.okul[D.no] || 0, y); kayit.son = 'okul-' + D.no; sakla();
        if (ilk) puanYolla(100, 1, D.no);
        D.k.sk[0] = 1; golGoster(0, D.m.sekme > 0);
        sonucGoster(D.golYol ? 'Sektirme golü!' : 'Gol!', y, { alt: y < 3 ? OKUL_SOZ : '' });
        evre('kutla');
    }

    /* ---------- maç ---------- */
    function macAc(no, sira, kalkan) {
        temizle();
        const r = K.MAC[no], kez = kayit.yenilgi[no] || 0, huy = HokeyRakip.kolay(HokeyRakip.HUY[no - 1], kez);
        D.kip = 'mac'; D.no = no; D.sira = sira; D.ben = 0; D.hak = !!kalkan;
        D.k = K.macKur({ kale: [S.KALE, huy.kale] });
        D.m = M.yeni({ maxV: huy.maxV, kale: D.k.kale });
        D.m.kalkan[0] = kalkan || kez > 0 ? 1 : 0;
        D.bot = HokeyRakip.bot(huy, 1);
        yaz($('adO'), r.ad); yaz($('soz'), '');
        tokmakKoy(240, 660);
        evre('say'); sahneyeGec(); gosterge(); tanit(true);
    }
    /** Aynı maç yeniden: soruyla kazanılan kalkan ve sorunun sonucu durur. */
    function macYeniden() { const a = D.dogru, b = D.yanlis; macAc(D.no, D.sira, D.hak); D.dogru = a; D.yanlis = b; }
    const cupta = (no) => (K.MAC[no].sira > 1);
    /** Kupada 2. ve 3. maçtan önce bir soru. */
    function macaGir(no, sira) { if (sira !== 'tek' && cupta(no)) soruAc(no, sira); else macAc(no, sira, false); }

    function rakipYerine() { const t = D.m.t[1]; t.hx += kis(240 - t.hx, -6, 6); t.hy += kis(140 - t.hy, -6, 6); }
    function macAdim() {
        const m = D.m, k = D.k;
        if (D.evre === 'say') {
            rakipYerine(); M.yalnizTokmak(m);
            if (D.n % 60 === 1 && D.n < 180) { ses.say(); soyle(4 - Math.ceil(D.n / 60), D.dondu ? '' : K.MAC[D.no].soz, 60, { boy: 120, kay: !V.yatay ? -0.17 : V.basik && !D.dondu ? -0.14 : 0 }); }
            if (D.n === 130) tanit(false);                                       // son saniye masa açık
            if (D.n >= 180) { D.dondu = false; ses.git(); soyle('Başla!', '', 36); evre('oyna'); }
        } else if (D.evre === 'hazir') { rakipYerine(); M.yalnizTokmak(m); if (D.n >= 42) evre('oyna'); } else if (D.evre === 'gol') {
            M.yalnizTokmak(m);
            if (D.n >= 54) { M.servis(m, 1 - D.atan); ani(); soyle('Hazır!', '', 40); evre('hazir'); }
        } else if (D.evre === 'oyna') {
            D.bot(m);
            const g = M.adim(m);
            olaylar(m);
            if (g >= 0) { golOldu(g); return; }
            const s = K.macAdim(k, m);
            if (s === 'altin') { soyle('Altın gol!', 'İlk golü atan kazanır.', 100, { renk: '#985800' }); ses.git(); evre('hazir'); } else if (s === 'hizli') soyle('Disk hızlanıyor!', '', 70, { boy: 54, renk: '#985800' }); else if (s === 'bitti') macBitti();
        }
    }
    function golOldu(atan) {
        const sek = atan === D.ben && D.m.sonVuran === D.ben && D.m.sekme > 0, bitti = K.golYaz(D.k, atan, D.m);
        golGoster(atan, sek);
        if (bitti) { macBitti(); return; }
        if (atan === D.ben) soyle(sek ? 'Sektirme golü!' : 'Gol!', '', 54, { boy: sek ? 58 : 84, renk: '#d23c2a' });
        else soyle('Gol!', K.MAC[D.no].ad + ' attı', 54, { renk: '#1c639c' });
        evre('gol');
    }
    /** Golün görüntüsü ve sesi. Sektirme golünde diskin izlediği yol 1,2 sn kalır. */
    function golGoster(atan, sek) {
        D.atan = atan; D.golN = 0;
        if (sek) { D.iz.push([D.m.d.x, D.m.d.y]); D.golYol = { nokta: D.iz.slice(), sek: D.izSek.slice(), n: 72 }; }
        sahne.etki.gol(1 - atan, atan === D.ben); ses.gol(atan === D.ben); gosterge();
    }
    function macBitti() {
        const k = D.k, no = D.no, kaz = k.sk[0] > k.sk[1], y = K.macYildiz(k), ilk = !kayit.mac[no], c = K.MAC[no].kupa;
        D.toren = 0;
        if (kaz) {                                                              // her şey son gol ANINDA, bir kez yazılır
            const eski = kayit.mac[no] || 0;
            kayit.mac[no] = Math.max(eski, y); delete kayit.yenilgi[no];
            if (K.kupaTamam(kayit, c) && (!kayit.kupa[c] || (D.sira === 'kupa' && K.MAC[no].sira === 3))) { kayit.kupa[c] = true; D.toren = c; }
            const h = kopru();
            if (h && h.yildiz) { try { h.yildiz(no, kayit.mac[no]); } catch (e) { /* üst sayfa kapanıyor */ } }
            puanYolla(K.macPuan(ilk, y), c, no);
        } else kayit.yenilgi[no] = Math.min(K.EN_YENILGI, (kayit.yenilgi[no] || 0) + 1);
        kayit.son = 'mac-' + no; sakla();
        D.atan = kaz ? 0 : 1;
        if (kaz) { ses.kazan(); sahne.etki.kutla(); }
        gosterge();
        sonucGoster(kaz ? 'Kazandın!' : 'Bu maç ' + K.MAC[no].iye + '. İyi oynadın!', kaz ? K.gorevler(k) : -1, { alt: kaz ? '' : K.ogut(kayit.yenilgi[no]) });
        D.uzun = kaz && y < 3 ? 40 : 0;                                      // alınmayan yıldızın görevi okunsun
        evre('kutla');
    }
    /** Masanın üstündeki sonuç: söz, yıldızlar, alt söz, gerekiyorsa düğmeler. yildiz -1: yıldız yok; dizi: görev görev yazılır */
    function sonucGoster(soz, yildiz, dugme) {
        D.yazi = null;
        yaz($('sonSoz'), soz);
        const g = Array.isArray(yildiz);
        $('sonYildiz').classList.toggle('gorevli', g);
        if (g) yildizGorev($('sonYildiz'), yildiz); else yildizlar($('sonYildiz'), Math.max(0, yildiz));
        goster('sonYildiz', g || yildiz >= 0);
        dugme = dugme || {};
        yaz($('sonAlt'), dugme.alt || '');
        goster('yeniden', !!dugme.yeniden); goster('tek', !!dugme.tek); goster('sonMenu', !!dugme.menu);
        if (dugme.yeniden) yaz($('yeniden').lastElementChild, dugme.yeniden);
        goster('son', true);
    }

    /** Kutlama bitti: sıradaki durağa geç. */
    function ilerle() {
        if (D.kip === 'okul') {
            if (D.sira === 'okul') { if (D.no < 6) okulAc(D.no + 1, 'okul'); else menuAc(); } else siradakiAc();
            return;
        }
        if (D.k.sk[0] <= D.k.sk[1]) { sonucGoster($('sonSoz').textContent, -1, { yeniden: 'Bir daha dene', menu: true, alt: $('sonAlt').textContent }); evre('son'); return; }
        if (D.toren) { torenAc(D.toren); return; }
        if (D.sira === 'kupa' && K.MAC[D.no].sira < 3) macaGir(D.no + 1, 'kupa'); else if (D.sira === 'sira') siradakiAc(); else menuAc();
    }
    function siradakiAc() { if (K.SIRA.some((d) => !K.yildizi(kayit, d))) durakAc(K.siradaki(kayit), 'sira'); else menuAc(); }
    function durakAc(d, sira) { const a = K.ayir(d); if (a.tur === 'okul') okulAc(a.no, sira); else macaGir(a.no, sira); }

    /* ---------- maç arası soru ---------- */
    function soruAc(no, sira) {
        temizle();
        const c = K.MAC[no].kupa;
        D.kip = 'mac'; D.no = no; D.sira = sira; D.ben = 0; D.cevap = null;
        if (!D.m || D.m.t[1].yok) { D.m = M.yeni({ kale: [S.KALE, HokeyRakip.HUY[no - 1].kale] }); D.k = K.macKur({}); }
        yaz($('adO'), K.MAC[no].ad); yaz($('soz'), '');
        D.k.sk = [0, 0]; D.k.n = 0; D.k.sektirme = false; D.k.altin = false; M.servis(D.m, 0); ani();
        const q = D.soru = K.soru(c, D.onceTur && D.onceKupa === c ? D.onceTur : '');
        D.onceTur = q.tur; D.onceKupa = c;
        yaz($('soruUst').lastElementChild, 'Bil, kalkanı al!'); yaz($('soruMetin'), q.metin); yaz($('soruDers'), '');
        $('soruSik').textContent = '';
        q.sik.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'oy-sik'; b.textContent = s; b.addEventListener('click', () => cevapla(i)); $('soruSik').append(b); });
        $('soru').dataset.tur = q.tur;
        goster('soruResim', !!q.resim);
        evre('soru'); sahneyeGec(); gosterge(); perde('soru', true); soruCiz();
    }
    function cevapla(i) {
        if (D.evre !== 'soru' || D.cevap) return;
        const q = D.soru, iyi = i === q.dogru, B = $('soruSik').children, no = D.no, sira = D.sira;
        D.cevap = { i };
        if (iyi) { D.dogru = 1; ses.dogru(); } else { D.yanlis = 1; ses.yanlis(); B[i].classList.add('wrong'); }
        B[q.dogru].classList.add('right');
        yaz($('soruDers'), iyi ? 'Doğru! Kalkan senin.' : q.ders);
        soruCiz();
        sonra(iyi ? 84 : 144, () => { const [a, b] = [D.dogru, D.yanlis]; macAc(no, sira, iyi); D.dogru = a; D.yanlis = b; });
    }
    /** Sorunun resmi: harfler tuvalde, şıklar düğmede. Yanıttan sonra yalnız doğru yol kalır. */
    function soruCiz() {
        const q = D.soru, t = $('soruResim');
        if (!q || !q.resim) return;
        const kisa = V.boy < 420, dik = q.tur === 'nisan' && !V.yatay && V.boy >= 600, kart = Math.min(V.en - 72, kisa ? V.en * 0.44 : 400);
        const w = dik ? 190 : Math.min(kart, kisa ? (V.boy - 70) * 1.5 : 400), h = dik ? 300 : q.tur === 'nisan' ? w * 0.6 : Math.min(w * 0.58, kisa ? V.boy - 70 : 230), o = Math.min(2, window.devicePixelRatio || 1);
        t.width = w * o; t.height = h * o; t.style.width = w + 'px'; t.style.height = h + 'px';
        const c = t.getContext('2d'), son = !!D.cevap, r = q.resim;
        c.scale(o, o); c.lineCap = 'round'; c.lineJoin = 'round';
        const cizgi = (P, renk, kalin, kesik) => { c.strokeStyle = renk; c.lineWidth = kalin; c.setLineDash(kesik ? [9, 9] : []); c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.setLineDash([]); };
        const nokta = (x, y, R, renk) => { c.fillStyle = renk; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); };
        const R = w < 300 ? 13 : 16, harf = (x, y, i) => { const iyi = son && i === q.dogru; nokta(x, y, R, '#fff'); nokta(x, y, R - 2, iyi ? '#1e8e4e' : son ? '#5f7686' : '#1d3461'); c.fillStyle = '#fff'; c.font = '700 ' + (R + 1) + 'px Fredoka, Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ABC'[i], x, y + 1); };
        const disk = (x, y, R) => { nokta(x, y, R, '#1d3461'); nokta(x, y, R * 0.72, '#f7d53b'); };
        const ok = (x, y, a, renk) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = renk; c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -7); c.lineTo(-6, 7); c.closePath(); c.fill(); c.restore(); };
        c.fillStyle = '#eef8fc'; c.fillRect(0, 0, w, h);
        if (q.tur === 'yansima') {
            const px = w / 2, py = 16, L = h - py - 22, yon = r.yon, uc = (a, u) => [px + yon * Math.sin(a * Math.PI / 180) * u, py + Math.cos(a * Math.PI / 180) * u];
            c.fillStyle = '#1d3461'; c.fillRect(0, 0, w, py);
            const boy = (a) => Math.min(L / Math.cos(a * Math.PI / 180), (w / 2 - 26) / Math.max(0.2, Math.sin(Math.abs(a) * Math.PI / 180))), g = uc(-r.t, boy(-r.t) - 6);
            r.yol.forEach((a, i) => {
                if (son && i !== q.dogru) return;
                const geri = a === -r.t, u = geri ? boy(a) * 0.55 : boy(a) - 14, e = uc(a, u), kay = geri ? 30 : 0;
                if (!geri) cizgi([[px, py], e], son ? '#1e8e4e' : '#e2650f', 4, true);
                else { const n = [Math.cos(a * Math.PI / 180) * yon, -Math.sin(a * Math.PI / 180)], q0 = [px + n[0] * -14, py + 10 - n[1] * 14]; cizgi([q0, [e[0] - n[0] * 18, e[1] - n[1] * 18]], '#e2650f', 4, true); harf(e[0] - n[0] * kay, Math.max(py + R + 3, e[1] - n[1] * kay), i); return; }
                harf(e[0], e[1], i);
            });
            cizgi([g, [px, py + 6]], '#1d3461', 5, false);
            const m = [(g[0] + px) / 2, (g[1] + py) / 2]; ok(m[0], m[1], Math.atan2(py - g[1], px - g[0]), '#1d3461');
            nokta(px, py + 4, 5, '#e2650f'); disk(g[0], g[1], 13);
        } else if (q.tur === 'nisan') {
            const s = dik ? h / 800 : w / 800, E = (x, y) => (dik ? [x * s + (w - 480 * s) / 2, y * s] : [(800 - y) * s, x * s]), dik4 = (x0, y0, x1, y1, renk) => { const a = E(x0, y0), b = E(x1, y1); c.fillStyle = renk; c.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); };
            dik4(0, 0, 480, 800, '#1d3461'); dik4(16, 16, 464, 784, '#f2fafd'); dik4(140, 0, 340, 18, '#2f8fd8'); dik4(140, 782, 340, 800, '#f2604f');
            cizgi([E(16, 400), E(464, 400)], '#9ccbe3', 2, false);
            const yanX = r.yan ? 464 : 16;
            if (son) { const y = K.nisanYolu(r, r.nokta[q.dogru]); cizgi(y.nokta.map((p) => E(p[0], p[1])), '#1e8e4e', 4, true); } else r.nokta.forEach((y) => cizgi([E(r.x, r.y), E(yanX, y)], 'rgba(226, 101, 15, 0.55)', 2.5, true));
            const t0 = E(r.x, r.y + 58); nokta(t0[0], t0[1], 32 * s, '#f2604f'); nokta(t0[0], t0[1], 13 * s, '#ffb3a6');
            disk(...E(r.x, r.y), Math.max(8, 18 * s));
            r.nokta.forEach((y, i) => { const p = E(r.yan ? 480 - 34 : 34, y); harf(p[0], p[1], i); });
        } else {
            const px = w * 0.5, py = h * 0.5, L = Math.min(w, h) * 0.42, a0 = r.don * Math.PI / 180, a1 = a0 + r.t * Math.PI / 180, o0 = [px - Math.cos((a0 + a1) / 2) * L * 0.4, py - Math.sin((a0 + a1) / 2) * L * 0.4];
            const A = [o0[0] + Math.cos(a0) * L, o0[1] + Math.sin(a0) * L], B = [o0[0] + Math.cos(a1) * L, o0[1] + Math.sin(a1) * L];
            c.fillStyle = '#ffe08a'; c.beginPath(); c.moveTo(o0[0], o0[1]); c.arc(o0[0], o0[1], L * 0.42, a0, a1); c.closePath(); c.fill();
            if (son && r.t === 90) { const k = L * 0.24; cizgi([[o0[0] + Math.cos(a0) * k, o0[1] + Math.sin(a0) * k], [o0[0] + (Math.cos(a0) + Math.cos(a1)) * k, o0[1] + (Math.sin(a0) + Math.sin(a1)) * k], [o0[0] + Math.cos(a1) * k, o0[1] + Math.sin(a1) * k]], '#1e8e4e', 3, false); }
            cizgi([A, o0, B], '#1d3461', 6, false); nokta(o0[0], o0[1], 7, '#f2604f');
        }
    }

    /* ---------- kupa töreni ---------- */
    function torenAc(no) {
        temizle();
        D.kip = 'mac'; D.toren = 0;
        yaz($('torenAd'), K.KUPA[no].ad + ' senin!');
        const y = $('torenKupa'); y.textContent = ''; if (G.var('kupa_' + K.KUPA[no].renk)) y.append(G.oge('kupa_' + K.KUPA[no].renk, V.boy < 420 ? 64 : 116));
        goster('oyunda', false); goster('toren', true);
        evre('toren'); ses.kazan(); sahne.kirlet(); sahne.etki.kutla(); $('torenTamam').focus({ preventScroll: true });
    }
    function torenBitir() { if (D.evre === 'toren') menuAc(); }

    /* ---------- mola ---------- */
    function molaVer() {
        if (D.kip === 'ag' || D.kip === 'menu' || D.mola || !CANLI[D.evre]) return;
        D.mola = true; gosterge();
        goster('molaGorev', D.kip === 'mac'); yaz($('molaSoz'), D.kip === 'mac' ? 'Üç yıldız için:' : OKUL_SOZ);
        perde('mola', true);
    }
    function molaBitir() {
        if (!D.mola) return;
        D.mola = false; perde('mola', false); saat.sifirla(); onceki = 0;      // parmaklar silinmez: mola boyunca basılı kalan parmak oynamayı sürdürür
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        if (D.kip === 'mac') { if (D.evre === 'gol') { M.servis(D.m, 1 - D.atan); ani(); } D.dondu = D.k.n > 0 || D.k.sk[0] + D.k.sk[1] > 0; evre('say'); tanit(!D.dondu); }
    }

    /* ---------- menü ---------- */
    let sekme = 'okul';
    function menuAc() {
        temizle();
        D.kip = 'menu'; evre(''); D.ben = 0;
        document.body.classList.add('menude'); document.body.classList.remove('okulda');
        goster('oyunda', false); goster('menu', true);
        const s = K.siradaki(kayit), yeni = !K.SIRA.some((d) => K.yildizi(kayit, d));
        yaz($('baslaYazi'), yeni ? 'Başla' : 'Devam et'); yaz($('siradaki'), K.sozu(s));
        const h = kopru(); goster('arkadas', !!(h && h.cevrimIci));
        const a = K.ayir(s); sekme = a.tur === 'okul' ? 'okul' : 'kupa-' + K.MAC[a.no].kupa;
        const O = $('okulDizi'); O.textContent = '';
        for (let i = 1; i <= 6; i++) { const b = kartYap('okulKart', s === 'okul-' + i, K.sozu('okul-' + i) + ': ' + K.OKUL[i].soz, () => okulAc(i, 'okul')); const n = document.createElement('b'); n.textContent = i; b.append(n, yildizKutu(kayit.okul[i])); O.append(b); }
        const C = $('kupalar'); C.textContent = '';
        for (const k of K.KUPA.slice(1)) {
            const d = document.createElement('div'); d.className = 'kutu kupa'; d.dataset.no = k.no;
            const bas = kartYap('kupaBas' + (kayit.kupa[k.no] ? ' alindi' : ''), false, k.ad + ', ' + k.zor + ': üç maçı sırayla oyna', () => { const i = k.mac.find((q) => !kayit.mac[q]) || k.mac[0]; macaGir(i, 'kupa'); });
            if (G.var('kupa_' + k.renk)) bas.append(G.oge('kupa_' + k.renk, 58)); const y = document.createElement('span'), z = document.createElement('small'); y.textContent = k.ad; z.textContent = k.zor; y.append(z); bas.append(y); d.append(bas);
            for (const i of k.mac) {
                const r = K.MAC[i], b = kartYap('macKart', s === 'mac-' + i, r.sira + '. maç: ' + r.ad + (kayit.mac[i] ? ', ' + kayit.mac[i] + ' yıldız' : ''), () => macAc(i, 'tek', false)), ad = r.tur === 'top' ? 'top_dur_0' : r.tur + '_bekle';
                const y2 = document.createElement('i'); if (G.var(ad)) y2.append(G.oge(ad, 120)); const t = document.createElement('span'); t.textContent = r.ad.replace('mb', 'm\u00ADb'); b.append(y2, t, yildizKutu(kayit.mac[i])); d.append(b);
            }
            C.append(d);
        }
        const Z = $('menuZip'); if (!Z.firstChild && G.var('zip_dur_0')) Z.append(G.oge('zip_dur_0', 230));
        const T = $('sekmeler'); T.textContent = '';
        for (const [id, ad] of [['okul', 'Okul'], ['kupa-1', 'Kolay'], ['kupa-2', 'Orta'], ['kupa-3', 'Zor']]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = ad; b.dataset.id = id; b.setAttribute('role', 'tab'); b.addEventListener('click', () => { sekme = id; menuSekme(); }); T.append(b); }
        yerles(); sahne.kirlet(); menuSekme();
    }
    function kartYap(sinif, sirada, ad, f) { const b = document.createElement('button'); b.type = 'button'; b.className = sinif + (sirada ? ' sirada' : ''); b.setAttribute('aria-label', ad); b.addEventListener('click', f); return b; }
    function yildizKutu(n) { const e = document.createElement('em'); yildizlar(e, n || 0); return e; }
    /** Dar ekranda okul ve kupalar sekmeyle değişir; geniş ekranda hepsi görünür. */
    function menuSekme() {
        const dar = document.body.classList.contains('sekmeli'), hep = document.body.classList.contains('okul-hep');
        if (hep && sekme === 'okul') sekme = 'kupa-1';
        $('sekmeler').classList.toggle('uclu', hep); $('sekmeler').firstElementChild.hidden = hep;
        for (const b of $('sekmeler').children) { b.classList.toggle('on', b.dataset.id === sekme); b.setAttribute('aria-selected', b.dataset.id === sekme); }
        $('okul').hidden = dar && !hep && sekme !== 'okul';
        for (const d of $('kupalar').children) d.hidden = dar && sekme !== 'kupa-' + d.dataset.no;
        $('kupalar').hidden = dar && sekme === 'okul';
    }

    /* ---------- gösterge ---------- */
    function gosterge() {
        if (D.kip === 'menu') return;
        const k = D.k, o = 1 - D.ben;
        yaz($('skBen'), k.sk[D.ben]); yaz($('skO'), k.sk[o]);
        if (D.kip === 'okul') { yaz($('sure'), 'Deneme ' + Math.max(1, D.deneme + (D.atis || D.evre === 'kutla' ? 0 : 1))); return; }
        if (D.kip === 'ag') { yaz($('sure'), 'İlk 7 gol'); return; }
        const s = K.kalanSn(k); yaz($('sure'), k.altin ? 'Altın gol' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
        $('sure').classList.toggle('az', !k.altin && s <= 10);
        const g = K.gorevler(k), olur = [true, k.sk[1] <= 1, true];
        for (const L of [$('gorevler').children, $('molaGorev').children]) for (let i = 0; i < 3; i++) { L[i].classList.toggle('dolu', g[i] && (i !== 1 || k.bitti)); L[i].classList.toggle('yok', !olur[i]); }
    }

    /* ---------- masada olanlar: ses, etki, sekme izi ---------- */
    function olaylar(m) {
        for (const [ad, x, y, guc, kim] of m.olay) {
            if (ad === 'vurus') {
                ses.vurus(guc); sahne.etki.vurus(x, y, guc, V.yatay ? 0 : Math.PI / 2);
                if (kim === D.ben) { D.vurN = 14; D.iz = [[m.d.x, m.d.y]]; D.izSek = []; } else D.ovurN = 14;
            } else if (ad === 'kalkan') { ses.kalkan(); sahne.etki.kalkan(kim); if (kim === D.ben) soyle('Kalkan korudu!', '', 60, { boy: 54, renk: '#1c639c' }); } else if (ad === 'direk') { ses.direk(); sahne.etki.duvar(x, y, guc); } else if (ad === 'ufle') { ses.ufle(); sahne.etki.ufle(x, y); } else {
                if (guc > 1.5) ses.duvar(guc);
                sahne.etki.duvar(x, y, guc); D.iz.push([x, y]);
                if (ad === 'duvar' && D.iz.length > 1) { const p = D.iz[D.iz.length - 2]; D.izSek.push({ x, y, gel: Math.atan2(y - p[1], x - p[0]), git: Math.atan2(m.d.vy, m.d.vx) }); }
            }
        }
        if (D.iz.length > 60) D.iz.length = 0;
    }
    /** Sekme çizgisi: okulda hep, ilk iki maçta disk çocuğun yarısında yavaşken. Motorun kendisi hesaplar. */
    function yolHesap() {
        const m = D.m, okul = D.kip === 'okul';
        D.yol = null;
        if (!(okul ? !D.atis && (D.evre === 'oyna' || D.evre === 'hazir') : D.kip === 'mac' && D.no <= 2 && (D.evre === 'oyna' || D.evre === 'hazir') && m.d.y > S.H / 2 && Math.hypot(m.d.vx, m.d.vy) < 3)) return;
        const dx = m.d.x - m.t[0].x, dy = m.d.y - m.t[0].y, u = Math.hypot(dx, dy);
        if (dy > -4 || u < 1) return;
        D.yol = M.yol(m, 10 * dx / u, 10 * dy / u, 2, okul ? 1500 : 1100);
    }

    /* ---------- çevrim içi ---------- */
    const A = { ag: null, ad: K.adKisalt(P.get('name')), cd: 3, ls: null, goruldu: false, ara: HokeyAg.ara(), haber: 0, hazir: false, oHazir: false, yok: false, pd: null };
    const ismi = () => A.ad;
    function agAc() {
        temizle();
        D.kip = 'ag'; D.ben = KURUCU ? 0 : 1; D.no = 0; D.bot = null;
        D.k = { sk: [0, 0], kale: [S.KALE, S.KALE] }; D.m = M.yeni({ maxV: S.MAXV });
        yaz($('adO'), ismi()); yaz($('soz'), '');
        document.body.classList.toggle('misafir', !KURUCU);
        tokmakKoy(240, KURUCU ? 660 : 140);
        evre('bekle'); sahneyeGec(); gosterge();
        A.ag = HokeyAg.ac({ oda: P.get('lobbyId'), rol: KURUCU ? 'host' : 'guest', durum: durumGeldi, girdi: girdiGeldi, rakip: rakipDurumu, bagli: baglantim });
        if (!A.ag) { evre('son'); sonucGoster('Bağlantı kurulamadı', -1, { tek: true, menu: true }); return; }
        soyle(ismi(), 'Arkadaşın geliyor…', 1e9, { pano: true, renk: '#fff', boy: 52 });
        if (KURUCU) { try { const w = new Worker('js/saat.js'); w.onmessage = () => { if (!document.hidden) return; const t = performance.now(); saat.ilerle(t - onceki, adim); onceki = t; }; window.addEventListener('pagehide', () => w.terminate()); } catch (e) { /* işçi yoksa arka planda durur */ } }
    }
    const simdi = () => performance.now(), sayi = Number.isFinite;
    /** 3-2-1. Kopan maç diskin durduğu yerden sürer. */
    function agSay() { A.cd = 3; D.yazi = null; goster('son', false); if (D.m.d.y < 0 || D.m.d.y > S.H) { M.servis(D.m, 1 - D.atan); ani(); } evre('say'); }
    function rakipDurumu(burada) {
        if (burada) {
            const once1 = A.goruldu; A.goruldu = true; A.yok = false; A.haber = simdi();
            if (D.evre === 'son') { if (once1) sonDugme(); return; }
            if (KURUCU) { if (D.evre === 'bekle' || D.evre === 'koptu' || D.evre === 'ayrildi') agSay(); } else if (D.evre === 'koptu' || D.evre === 'ayrildi') { D.yazi = null; goster('son', false); evre('bekle'); }
        } else if (A.goruldu && !A.yok) {
            A.yok = true;
            if (D.evre === 'son') { sonDugme(); return; }
            koptu('Bağlantısı koptu: ' + ismi());
        }
    }
    function koptu(soz) { if (D.evre === 'ayrildi' || D.evre === 'son') return; evre('koptu'); soyle('Bekliyoruz…', soz, 1e9, { pano: true, renk: '#fff', boy: 46 }); }
    function baglantim(var1) {
        if (!var1) { A.ben = true; koptu('Bağlantın koptu'); return; }
        if (!A.ben) return;
        A.ben = false;
        if (D.evre === 'koptu' && !A.yok) { if (KURUCU) agSay(); else { D.yazi = null; evre('bekle'); A.haber = simdi(); } }
    }
    function rakipGitti() {
        A.ag.rakipGitti(); evre('ayrildi');
        soyle('Rakip ayrıldı', '', 1e9, { pano: true, renk: '#fff', boy: 52, kay: -0.18 });
        const y = D.yazi; sonucGoster('Tek başına üç kupa seni bekliyor.', -1, { tek: true, menu: true }); D.yazi = y; $('son').classList.add('altta');
    }
    function girdiGeldi(v) {
        if (!sayi(v.px) || !sayi(v.py)) return;
        if (D.evre === 'son') { if (D.n > 60 && !A.oHazir) { A.oHazir = true; sonDugme(); } return; }
        M.paket(D.m, 1, v.px, v.py);
    }
    const EVRE_PH = { bekle: 0, say: 0, hazir: 0, oyna: 1, gol: 2, son: 3 };
    function kurucuAdim() {
        const m = D.m;
        if (D.evre === 'say') {
            M.yalnizTokmak(m); A.cd = kis(Math.ceil((181 - D.n) / 60), 1, 3);
            if (D.n % 60 === 1 && D.n < 180) { ses.say(); soyle(A.cd, 'Hazır ol!', 60, { boy: 120 }); }
            if (D.n >= 180) { ses.git(); evre('oyna'); }
        } else if (D.evre === 'hazir') { M.yalnizTokmak(m); A.cd = 1; if (D.n >= 42) evre('oyna'); } else if (D.evre === 'gol') {
            M.yalnizTokmak(m);
            if (D.n >= 54) { M.servis(m, 1 - D.atan); ani(); soyle('Hazır!', '', 40); evre('hazir'); }
        } else if (D.evre === 'oyna') {
            const g = M.adim(m);
            olaylar(m);
            if (g >= 0) { D.k.sk[g]++; A.ls = g ? 'guest' : 'host'; golGoster(g, false); if (D.k.sk[g] >= K.HEDEF_AG) agBitti(); else { golSozu(g); evre('gol'); } }
        } else M.yalnizTokmak(m);
        if (D.evre === 'koptu' || D.evre === 'ayrildi' || (D.evre === 'son' && D.n > 24)) { ayrilikSay(); return; }
        if (D.evre === 'bekle') { if (D.n >= 900) { rakipGitti(); return; } if (D.n % 15 !== 1) return; }      // arkadaş 15 sn içinde gelmezse beklemeyi bırak
        A.ag.yaz(HokeyAg.paketle(m, D.k.sk, EVRE_PH[D.evre], A.cd, A.ls), simdi());
    }
    function ayrilikSay() { if (D.evre === 'koptu' && A.yok && !A.ben && D.n >= 360) rakipGitti(); }
    const golSozu = (g) => soyle('Gol!', g === D.ben ? '' : ismi() + ' attı', 54, { renk: g === D.ben ? '#d23c2a' : '#1c639c' });

    /** Misafir: kurucunun durumu geldi. */
    function durumGeldi(v) {
        if (![v.px, v.py, v.hx, v.hy, v.sh, v.sg].every(sayi)) return;
        const eski = A.v; A.v = v; A.haber = simdi();
        A.ara.ekle(v, A.haber);
        if (D.evre === 'ayrildi' || (D.evre === 'koptu' && A.ben)) return;
        const sk = [v.sh, v.sg], artti = eski && sk[0] + sk[1] > D.k.sk[0] + D.k.sk[1], g = v.ls === 'guest' ? 1 : 0;
        D.k.sk = sk; A.ls = v.ls || null;
        if (v.ph === 3) { if (D.evre !== 'son') { if (artti) golGoster(g, false); agBitti(); } return; }
        if (D.evre === 'son' || D.evre === 'bekle' || D.evre === 'koptu') { A.hazir = false; D.yazi = null; goster('son', false); if (D.evre === 'son') { D.atan = -1; sahne.etki.sil(); } gosterge(); }
        const e = ['say', 'oyna', 'gol'][v.ph] || 'oyna';
        if (artti) { golGoster(g, false); golSozu(g); }
        if (D.evre !== e) { if (e === 'oyna' && D.evre === 'say') { ses.git(); D.yazi = null; } evre(e); }
        if (e === 'say') { if (!eski || eski.ph !== 0 || eski.cd !== v.cd) { ses.say(); soyle(v.sh + v.sg > 0 && v.cd < 2 ? 'Hazır!' : v.cd, 'Hazır ol!', 70, { boy: 110 }); } } else if (eski && e === 'oyna') tahmin(eski, v);
    }
    /** Ağda olay yok: vuruş ve sekme, diskin hız değişiminden anlaşılır (yalnız ses ve halka). */
    function tahmin(a, b) {
        const dvx = b.pvx - a.pvx, dvy = b.pvy - a.pvy, d = Math.hypot(dvx, dvy);
        if (d < 1.6) return;
        const y = [b.px, b.py], yakin = (x, z) => Math.hypot(x - b.px, z - b.py) < 80;
        const kim = yakin(b.gx, b.gy) ? 1 : yakin(b.hx, b.hy) ? 0 : -1;
        if (kim >= 0) { ses.vurus(d); sahne.etki.vurus(y[0], y[1], d, V.yatay ? 0 : Math.PI / 2); if (kim === D.ben) D.vurN = 14; else D.ovurN = 14; } else { ses.duvar(d / 2); sahne.etki.duvar(y[0], y[1], d / 2); }
    }
    function misafirAdim() {
        const m = D.m, t = simdi(), q = A.ara.al(t);
        M.tokmakSinir(m.t[1], 1, hedef.x, hedef.y);
        if (q) { if (Math.hypot(q.px - m.d.x, q.py - m.d.y) > 100) { m.d.x = q.px; m.d.y = q.py; ani(); } m.d.x = q.px; m.d.y = q.py; m.t[0].x = q.hx; m.t[0].y = q.hy; if (A.v) { m.d.vx = A.v.pvx; m.d.vy = A.v.pvy; } }
        ayrilikSay();
        if (D.evre === 'son') {
            if (A.hazir) { A.hazirN++; if (A.hazirN % 60 === 1) A.ag.yaz({ px: Math.round(m.t[1].x) + (A.hazirN % 120 === 1 ? 1 : 0), py: Math.round(m.t[1].y) }, t, true); if (A.hazirN === 600) sonDugme(); }
            return;
        }
        if (CANLI[D.evre] && t - A.haber > 1500 && !D.bagYazi) { D.bagYazi = true; soyle('Bekliyoruz…', 'Bağlantı bekleniyor', 1e9, { pano: true, renk: '#fff', boy: 46 }); } else if (D.bagYazi && t - A.haber < 500) { D.bagYazi = false; if (D.evre !== 'koptu') D.yazi = null; }
        if (D.evre === 'koptu' || D.evre === 'ayrildi') return;
        if (D.evre === 'bekle' && D.n >= 900) { rakipGitti(); return; }
        A.ag.yaz({ px: Math.round(m.t[1].x), py: Math.round(m.t[1].y) }, t);
    }
    function agBitti() {
        const kaz = D.k.sk[D.ben] > D.k.sk[1 - D.ben];
        D.atan = kaz ? D.ben : 1 - D.ben; A.hazir = false; A.oHazir = false; A.hazirN = 0;
        if (kaz) { ses.kazan(); sahne.etki.kutla(); }
        gosterge(); evre('son'); sonDugme();
    }
    function sonDugme() {
        const kaz = D.k.sk[D.ben] > D.k.sk[1 - D.ben], bas = kaz ? 'Kazandın!' : 'Bu maçı ' + ismi() + ' kazandı. İyi oynadın!';
        const ek = A.yok ? ' ' + ismi() + ' çıktı.' : KURUCU && A.oHazir ? ' ' + ismi() + ' hazır!' : !KURUCU && A.hazir ? ' Arkadaşını bekliyoruz…' : '';
        sonucGoster(bas + ek, -1, { yeniden: !A.yok && !A.hazir ? 'Bir daha oyna' : '', tek: A.yok || (A.hazir && A.hazirN >= 600), menu: A.yok });
    }
    function agYeniden() {
        if (D.evre !== 'son' || A.yok) return;
        if (!KURUCU) { A.hazir = true; A.hazirN = 0; sonDugme(); return; }
        temizle(); D.k.sk = [0, 0]; A.ls = null; M.servis(D.m, 0); ani(); evre('say'); gosterge();
        A.cd = 3; A.ag.yaz(HokeyAg.paketle(D.m, [0, 0], 0, 3, null), simdi(), true);
    }
    function tekBasina(hemen) { if (A.ag) A.ag.kapat(); location.replace('index.html' + (hemen ? '?basla=1' : '')); }

    /* ---------- adım ve kare ---------- */
    const saat = M.saat();
    let onceki = 0;
    function adim() {
        if (D.mola) return;
        D.n++;
        if (D.sonra && --D.sonra.n <= 0) { const f = D.sonra.f; D.sonra = null; f(); return; }
        if (D.yazi) { D.yazi.yas += 1 / 60; if (--D.yaziN <= 0) D.yazi = null; }
        if (D.golYol && --D.golYol.n <= 0) D.golYol = null;
        if (D.vurN) D.vurN--;
        if (D.ovurN) D.ovurN--;
        if (D.kip === 'menu' || !D.m) return;
        if (D.evre === 'kutla') { D.golN++; if (D.n >= (D.kip === 'okul' ? 100 : 132 + D.uzun)) ilerle(); return; }
        if (D.evre === 'soru' || D.evre === 'toren') return;
        once.d.x = D.m.d.x; once.d.y = D.m.d.y; D.m.t.forEach((t, i) => { once.t[i].x = t.x; once.t[i].y = t.y; });
        klavye();
        const t = D.m.t[D.ben]; if (D.kip !== 'ag' || KURUCU) { t.hx = hedef.x; t.hy = hedef.y; }
        if (D.kip === 'okul') okulAdim(); else if (D.kip === 'mac') macAdim(); else if (KURUCU) kurucuAdim(); else misafirAdim();
        if (D.evre === 'gol') D.golN++;
        if (D.n % 6 === 0) gosterge();
    }
    function kare(t) {
        requestAnimationFrame(kare);
        const dt = onceki ? Math.max(0, t - onceki) : 16; onceki = t;
        ciz(D.mola ? 1 : saat.ilerle(dt, adim), Math.min(dt, 100) / 1000);
    }
    let T = 0;
    function ciz(pay, dt) {
        T += dt;
        if (D.kip === 'menu' || D.evre === 'toren') { sahne.ciz({ masa: false, dizi: D.evre === 'toren' ? HAYVANLAR : null }, dt); return; }
        const m = D.m, o = 1 - D.ben, r = (a, b) => a + (b - a) * pay, mac = D.kip === 'mac', gol = D.evre === 'gol' || D.evre === 'kutla' || (D.evre === 'son' && D.atan >= 0);
        yolHesap();
        const rakip = D.kip === 'okul' ? null : mac ? K.MAC[D.no].tur : 'top', hz = rakip === 'top', oz = Math.floor(T * 1.4) % 2, sv = Math.floor(T * 5) % 2;
        const attim = gol && D.atan === D.ben, yedim = gol && D.atan === o;
        sahne.ciz({
            disk: gol && D.golN > 5 && (m.d.y < 0 || m.d.y > S.H) || D.evre === 'soru' ? null : { x: r(once.d.x, m.d.x), y: r(once.d.y, m.d.y) }, hiz: D.evre === 'oyna' ? Math.hypot(m.d.vx, m.d.vy) : 0,
            t: m.t.map((t, i) => ({ x: r(once.t[i].x, t.x), y: r(once.t[i].y, t.y), yok: t.yok })), ben: D.ben, kale: m.kale, kalkan: m.kalkan, engel: m.engel,
            rakip, kutuBen, kutuO, sevinBen: attim, sevinO: yedim,
            pozBen: attim ? 'sevinc_' + sv : yedim ? 'sasir' : D.vurN ? 'vur' : 'dur_' + oz,
            pozO: hz ? (yedim ? 'sevinc_' + sv : attim ? 'sasir' : D.ovurN ? 'vur' : 'dur_' + oz) : yedim ? 'mutlu' : attim ? 'dusun' : 'bekle',
            seyirci: HAYVANLAR.filter((h) => h !== rakip).slice(0, 4),
            yol: D.golYol || D.yol, yolAlfa: D.golYol ? kis(D.golYol.n / 20, 0, 1) : 1, parla: D.parla,
            el: D.kip === 'okul' && D.no === 1 && !D.atis && !D.deneme && !D.elle && D.evre !== 'kutla' ? [m.t[0].x, m.t[0].y - 74 * (T * 0.8 % 1), T * 0.8 % 1] : null,
            yazi: D.yazi,
        }, dt);
    }

    /* ---------- düğmeler ve açılış ---------- */
    $('basla').addEventListener('click', () => { if (D.kip === 'menu') durakAc(K.siradaki(kayit), 'sira'); });
    $('arkadas').addEventListener('click', () => { const h = kopru(); if (h && h.cevrimIci) h.cevrimIci(); });
    $('molaBtn').addEventListener('click', molaVer);
    $('devam').addEventListener('click', molaBitir);
    $('bastan').addEventListener('click', () => { if (D.kip === 'okul') okulAc(D.no, D.sira); else macYeniden(); });
    $('menuye').addEventListener('click', menuAc);
    $('sonMenu').addEventListener('click', () => { if (D.kip === 'ag') tekBasina(false); else menuAc(); });
    $('yeniden').addEventListener('click', () => { if (D.kip === 'ag') agYeniden(); else macYeniden(); });
    $('tek').addEventListener('click', () => tekBasina(true));
    $('torenTamam').addEventListener('click', torenBitir);
    EduKit.onHidden(molaVer);
    window.addEventListener('resize', () => { const e = V; yerles(); if (e.yatay !== V.yatay || Math.abs(e.en - V.en) > e.en * 0.12 || Math.abs(e.boy - V.boy) > e.boy * 0.2) molaVer(); });

    /** Testler okur (tests/hava-hokeyi.spec.js); oyunu değiştirmez. */
    window.HokeyDurum = () => ({ kip: D.kip, evre: D.evre, n: D.n, no: D.no, mola: D.mola, deneme: D.deneme, skor: D.k ? D.k.sk.slice() : null, sn: D.k && D.kip === 'mac' ? K.kalanSn(D.k) : 0, altin: !!(D.k && D.k.altin), disk: D.m ? { ...D.m.d } : null, tokmak: D.m ? D.m.t.map((t) => [t.x, t.y]) : null, kale: D.m ? D.m.kale.slice() : null, kalkan: D.m ? D.m.kalkan.slice() : null, yol: !!D.yol, yazi: D.yazi ? D.yazi.ust + (D.yazi.alt ? ' | ' + D.yazi.alt : '') : '', dogru: D.evre === 'soru' ? D.soru.dogru : -1, yer: { ...V }, kutuBen, kutuO, ekran: (x, y) => sahne.E(x, y) });

    EduKit.storage.get(K.ANAHTAR).then((r) => {
        kayit = K.oku(r && r.value);
        if (AGDA) agAc(); else { menuAc(); if (P.has('basla')) $('basla').click(); }
        requestAnimationFrame(kare);
    });
})();
