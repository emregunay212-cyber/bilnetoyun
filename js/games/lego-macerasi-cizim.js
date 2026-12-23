/* ============================================
   Vinç Ustası — sahne (js/games/lego-macerasi.js kuralları yürütür, bu dosya yalnız resmi çizer ve oynatır)
   --------------------------------------------
     const s = VincSahne.kur(tuval, { biten: () => [1, 2] });
     s.hazir                          // ilk resimler indi (inmezse de çözülür: düz şekillerle oynanır)
     s.isKur(is, tazele)              // yeni iş: sütunlar, paletler, plan panosu
     s.adim(t, sonuc, hiz, bitti)     // motorun bir adımını oynatır (sonuc.tamam false ise olmayan işin tepkisi)
     s.geri(bitti)                    // parçalar ve vinç başlangıç yerine döner
     s.kutla(proje bitti mi) → ms     // sevinç; projenin son işinde yapıya özel gösteri
     s.sonra(ms, is) / s.unut()       // sahne saatiyle erteleme: duraklatınca, sekme gizlenince o da durur
     s.dur(evet) · s.kapat() · s.durum()
     VincSahne.kasaba(tuval, bitenler) // menüdeki tablo
   Birim: çizim pikseli. y = 0 parçaların oturduğu çizgi, yukarısı eksi. Resimler: tools/blender/oyunlar/lego-macerasi.py.
   ============================================ */
'use strict';

/* global OyunGorsel, VincIsler */
window.VincSahne = (() => {
    const KAT = 44, PALET_EN = 80, YAPI_EN = 64, ARA = 12;
    const ASKI = 118;                                          // ray ile taşınan parçanın altı arasındaki boy
    const BOY = [3.3, 3, 6, 4, 4.3, 6.2];                      // projenin en yüksek yeri (kat): vinç bunun üstünden geçer
    const PANO = ['2x3', '3x3', '2x6', '4x4', '3x3', '3x5'];
    const ALT = ['beton', 'beton', 'beton', 'ray', 'beton', 'rampa'];
    // Kıskacın parçayı tuttuğu yükseklik (yazılmayan: çıkıntı)
    const TUT = { cati_sol: 38, cati_sag: 38, kulah: 60, burun: 62, yan_burun: 44, kubbe: 34, cati_tepe: 43, mazgal: 40, korkuluk: 41 };
    const SIVRI = { kulah: 1, burun: 1, yan_burun: 0, kubbe: 1, cati_tepe: 1 };
    // Resim inmezse kullanılan düz renkler
    const RENK = { duvar: '#e2453a', yuk_m: '#3f8aea', yuk_y: '#3dbb72', yuk_s: '#ffc93c', kapi: '#ffcb45', kapi_m: '#4594f0', pencere: '#8fd8f7', kemer_sol: '#ffc93c', kemer_sag: '#ffb01f', kilit: '#e2453a', halka_k: '#e2453a', halka_b: '#fbfbf6', kule: '#cfc9ea', kule_p: '#ffe07a', tahta: '#dba262' };
    const renk = (ad) => RENK[ad] || '#7f92bd';
    const LACI = '#2b3f6b';

    const yumusak = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
    const inis = (u) => 1 - Math.pow(1 - u, 3);
    const cikis = (u) => u * u * u;
    const geriSek = (u) => { const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
    const karis = (a, b, u) => a + (b - a) * u;
    const sikis = (v, a, b) => Math.max(a, Math.min(b, v));

    /** Resim kapısı: inmemiş ya da indirilemeyen sayfa her karede yeniden istenmez (4 sn'de bir denenir), yerine düz şekil çizilir. */
    function ac(once) {
        const g = OyunGorsel.ac('lego-macerasi', { once }), K = window.OYUN_GORSEL['lego-macerasi'].kare, sonra = {};
        const var_ = (ad) => {
            const s = K[ad] && K[ad][0];
            if (!s) return false;
            if (g.resim(s)) return true;
            if (!(performance.now() < sonra[s])) { sonra[s] = performance.now() + 4000; g.yukle(s).catch(() => {}); }
            return false;
        };
        return { hazir: g.hazir, yukle: g.yukle, resim: g.resim, olcu: g.olcu, var: var_, ciz: (c, ad, x, y, k, a) => var_(ad) && g.ciz(c, ad, x, y, k, a) };
    }
    const azHareket = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

    /** Parçayı çizer; resim yoksa düz tuğla. */
    function parcaCiz(G, c, ad, x, y, k, a) {
        if (G.ciz(c, ad, x, y, k, a)) return;
        c.save();
        if (a && a.alfa !== undefined) c.globalAlpha *= a.alfa;
        c.fillStyle = renk(ad);
        c.fillRect(x - 31 * k, y - 43 * k, 62 * k, 43 * k);
        c.fillRect(x - 11 * k, y - 50 * k, 22 * k, 8 * k);
        c.restore();
    }

    /** Fenerin halkaları yukarı doğru incelir. */
    const incel = (proje, ad, kat) => (proje === 3 && /^(halka|fener|kubbe)/.test(ad) ? 1.06 - 0.045 * kat : 1);

    /** Bitmiş (ya da yarım) yapı: sütunlar yan yana. x: yapının ortası. t: saniye (süslerin devinimi). */
    function yapiCiz(G, c, proje, yigin, x, y, k, o) {
        const P = VincIsler.PROJELER[proje - 1], B = [...P.kolon].map((s, i) => (s === 'B' ? i : -1)).filter((i) => i >= 0), t = (o && o.t) || 0;
        const bas = x - (B.length - 1) * YAPI_EN * k / 2;
        if (o && o.alt !== false) B.forEach((_, n) => { if (!(proje === 2 && n === 1)) G.ciz(c, 'temel_' + ALT[proje - 1], bas + n * YAPI_EN * k, y, k); });
        B.forEach((s, n) => yigin[s].forEach((ad, kat) => {
            if (o && o.bitti && ad === 'iskele') return;
            const q = incel(proje, ad, kat);
            parcaCiz(G, c, ad, bas + n * YAPI_EN * k, y - kat * KAT * k, k * q);
        }));
        if (o && o.bitti && proje === 5) {
            const kare = Math.floor(t * 7) % 3;
            for (const n of [0, 2]) G.ciz(c, 'bayrak_' + (kare + n) % 3, bas + n * YAPI_EN * k, y - (2 * KAT + 56) * k, k * 0.62);
        }
    }

    function kur(tuval, secenek) {
        const anaCtx = tuval.getContext('2d'), G = ac(['parca', 'vinc', 'zip']), T = window.OYUN_GORSEL['lego-macerasi'].tek, az = azHareket();
        let ctx = anaCtx;                                       // arka plan katmanları hazırlanırken geçici olarak değişir
        let en = 1, boy = 1, dpr = 1, k = 1, ox = 0, oy = 0, ustte = false, kapandi = false, duruyor = false, cerceve = 0, sonT = 0, t = 0;
        let is = null, X = [], parcalar = [], ray = -300, solKenar = 0, sagKenar = 0;
        // vinç: x arabanın yeri, ky kıskacın tuttuğu yükseklik, kapali: kıskaç kapalı mı, tasi: taşınan parça
        const v = { x: 0, ky: 0, kapali: false, tasi: null, aci: 0, aciH: 0, onceX: 0, onceH: 0, titre: 0 };
        let kuyruk = [], ertelenen = [], tanecik = [], poz = 'dur', pozSure = 0, bosta = 0, sutun = 0;
        const payUst = () => (secenek && secenek.ust ? secenek.ust() : 46);
        let pano = { y: 0, ac: 1 }, gosteri = null, kizar = null, parla = null, hayaller = {};
        const bulutlar = [0, 1, 2, 3, 4].map((i) => ({ x: i / 5 + 0.03 * i, y: 0.05 + 0.055 * ((i * 3) % 5), k: 0.9 + 0.2 * ((i * 2) % 4), h: 2.5 + (i % 3) * 1.4 }));

        /* ---------- ölçü ---------- */
        let kalite = 1, kareTop = 0, kareSay = 0;
        function kaliteOlc(ms) {                                // yavaş cihazda çözünürlük kademe kademe düşer
            if (ms <= 0 || ms > 250) return;
            kareTop += ms;
            if (++kareSay < 30) return;
            const o = kareTop / kareSay;
            kareTop = kareSay = 0;
            if (o > 26 && kalite > 0.6) { kalite = Math.max(0.6, kalite * 0.82); boyutla(); }
        }
        function boyutla() {
            en = tuval.clientWidth || 1;
            boy = tuval.clientHeight || 1;
            dpr = Math.min(2, window.devicePixelRatio || 1) * kalite;
            tuval.width = Math.max(1, Math.round(en * dpr));
            tuval.height = Math.max(1, Math.round(boy * dpr));
            yerlestir();
        }
        /** Kabin direkte (yanda) ya da rayın üstünde: hangisinde sahne daha büyük çıkıyorsa. */
        function yerlestir() {
            if (!is) return;
            const g = sagKenar - solKenar, alt = 46, ust = -ray + 26;
            const SAG = 46, SOL = 126, SOL2 = 50;                 // yapının sağındaki pano kenarı + ray ucu; soldaki kabin
            const yan = { w: g + SOL + SAG, h: ust + alt + 6 }, tepe = { w: g + SOL2 + SAG, h: ust + alt + 104 };
            const pay = payUst();                               // üstte gösterge satırı
            const kYan = Math.min(en / yan.w, (boy - pay) / yan.h), kTepe = Math.min(en / tepe.w, (boy - pay) / tepe.h);
            ustte = kTepe > kYan * 1.04;
            const s = ustte ? tepe : yan;
            k = Math.min(1.9, ustte ? kTepe : kYan);
            ox = en / 2 / k - (solKenar - (ustte ? SOL2 : SOL) + sagKenar + SAG) / 2;
            const bosluk = boy / k - s.h - pay / k;
            oy = boy / k - alt - Math.min(bosluk * 0.55, 90);
        }
        const gozcu = window.ResizeObserver ? new ResizeObserver(() => { boyutla(); ciz(); }) : null;
        if (gozcu) gozcu.observe(tuval); else window.addEventListener('resize', boyutla);

        const hazir = G.hazir.catch(() => {}).then(() => {
            if (kapandi) return;
            hayaller = {};
            ['ufuk', 'zemin', 'deniz', 'sus', 'pano_2x3', 'pano_3x3', 'pano_2x6', 'pano_4x4', 'pano_3x5'].forEach((ad) => G.yukle(ad).catch(() => {}));
        });

        /* ---------- iş kurma ---------- */
        const tutus = (ad) => (TUT[ad] === undefined ? 45 : TUT[ad]);
        const bosKy = () => ray + 72;
        const tasiKy = (ad) => ray + ASKI - tutus(ad);
        const taban = (kat) => -kat * KAT;
        /** Parçanın alt çizgisi. Kilit taşı hücresinin üst yarısında durur: palette 26 px aşağı iner, havada kalmaz. */
        const yer = (ad, kol, kat) => taban(kat) + (ad === 'kilit' && is.sutun[kol] === 'P' ? 26 : 0);

        function isKur(yeni, tazele) {
            is = yeni;
            kasabada = (secenek && secenek.biten ? secenek.biten() : []).filter((p) => p !== is.proje);
            X = [];
            let x = 0;
            is.sutun.forEach((s, i) => {
                const g = s === 'P' ? PALET_EN : YAPI_EN;
                if (i && is.sutun[i - 1] !== s) x += ARA;
                X.push(x + g / 2);
                x += g;
            });
            solKenar = 0;
            sagKenar = x;
            ray = -(BOY[is.proje - 1] * KAT + ASKI + 6);
            parcalar = [];
            is.yigin.forEach((y, i) => y.forEach((ad, kat) => parcalar.push({ ad, kol: i, kat, ilk: [i, kat], x: X[i], y: yer(ad, i, kat), sabit: is.sutun[i] === 'B', ex: 1, ey: 1 })));
            kuyruk = [];
            gosteri = kizar = parla = null;
            if (tazele) { pano = { y: 0, ac: 0 }; tanecik = []; } else pano = { y: 0, ac: pano.ac };
            sutun = is.bas;
            Object.assign(v, { x: X[sutun], ky: bosKy(), kapali: false, tasi: null, aci: 0, aciH: 0, onceX: X[sutun], onceH: 0, titre: 0 });
            pozVer('dur', 0);
            boyutla();
        }

        /* ---------- hareket sırası ---------- */
        const ekle = (sure, f, son) => kuyruk.push({ sure: Math.max(1, sure), f, son, u: 0 });
        const pozVer = (ad, sure) => { poz = ad; pozSure = sure; bosta = 0; };
        const ustu = (kol) => parcalar.filter((p) => p.kol === kol && p !== v.tasi).length;
        const indir = (hedef, hiz) => {
            const a = v.ky, sure = (170 + Math.abs(hedef - a) * 0.95) / hiz;
            ekle(sure, (u) => { v.ky = karis(v.ky0 === undefined ? (v.ky0 = v.ky) : v.ky0, hedef, yumusak(u)); }, () => { v.ky = hedef; v.ky0 = undefined; });
        };
        const bekle = (ms) => ekle(ms, () => {});
        const sars = () => { if (!az) v.titre = 1; };

        function adim(tur, s, hiz, bitti) {
            const tamam = s.tamam;
            if (tur === 'L' || tur === 'R') {
                const yon = tur === 'L' ? -1 : 1;
                pozVer(yon < 0 ? 'sol' : 'sag', 9);
                if (tamam) {
                    const a = X[sutun], b = X[sutun + yon];
                    sutun += yon;
                    ekle(400 / hiz, (u) => { v.x = karis(a, b, yumusak(u)); });
                    ekle(40 / hiz, () => {}, bitti);
                } else {
                    const a = v.x;
                    ekle(150, (u) => { v.x = a + yon * 16 * inis(u); }, () => { carpti(); sars(); toz(v.x + yon * 40, ray, 3); pozVer('saskin', 2.5); });
                    ekle(260, (u) => { v.x = a + yon * 16 * (1 - yumusak(u)); }, bitti);
                }
                return;
            }
            pozVer('bas', 9);
            const n = ustu(sutun), yapi = is.sutun[sutun] === 'B';
            if (tur === 'A' && tamam) {
                const p = parcalar.find((q) => q.kol === sutun && q.kat === n - 1);
                indir(p.y - tutus(p.ad), hiz);
                ekle(110 / hiz, () => {}, () => { v.kapali = true; v.tasi = p; ses('flip'); });
                indir(tasiKy(p.ad), hiz);
                ekle(30 / hiz, () => {}, bitti);
            } else if (tur === 'B' && tamam) {
                const p = v.tasi;
                indir(yer(p.ad, sutun, n) - tutus(p.ad), hiz);
                ekle(90 / hiz, () => {}, () => {
                    v.kapali = false; v.tasi = null;
                    Object.assign(p, { kol: sutun, kat: n, x: X[sutun], y: yer(p.ad, sutun, n), sabit: yapi, dus: az ? 0 : 1 });
                    toz(X[sutun] - 26, taban(n) - 3, 3, -1); toz(X[sutun] + 26, taban(n) - 3, 3, 1);
                    if (yapi) parilti(X[sutun], taban(n) - 24, 7);
                    ses(yapi ? 'star' : 'pop');
                });
                indir(bosKy(), hiz * 1.15);
                ekle(20 / hiz, () => {}, bitti);
            } else {
                const son = () => { carpti(); sars(); pozVer('saskin', 2.5); };
                if (tur === 'A' && !v.tasi) {                   // boş palet ya da yerine oturmuş parça: iner, bir şey alamaz
                    indir(n ? taban(n - 1) - 45 : -14, 1.2);
                    ekle(120, () => { v.kapali = true; }, son);
                    bekle(260);
                    ekle(60, () => { v.kapali = false; });
                    indir(bosKy(), 1.6);
                } else if (tur === 'B' && v.tasi) {             // yanlış yer: üstünde durur, bırakmaz
                    const hedef = taban(n) - tutus(v.tasi.ad) - 20;
                    if (hedef > v.ky) indir(hedef, 1.2);
                    ekle(60, () => {}, () => { kizar = { x: X[sutun], kat: n, s: 1 }; son(); });
                    bekle(420);
                } else {                                        // boş kancayla bırak / dolu kancayla al
                    const a = v.ky;
                    ekle(150, (u) => { v.ky = a + 14 * inis(u); }, son);
                    ekle(180, (u) => { v.ky = a + 14 * (1 - u); });
                }
                ekle(120, () => {}, bitti);
            }
        }

        /** Her şey başlangıçtaki yerine döner. */
        function geri(bitti) {
            kuyruk = [];
            v.ky0 = undefined;
            kizar = null;
            const S = parcalar.map((p) => ({ p, x: p === v.tasi ? v.x : p.x, y: p === v.tasi ? v.ky + tutus(p.ad) : p.y }));
            const oynadi = S.some((s) => s.p.kol !== s.p.ilk[0] || s.p.kat !== s.p.ilk[1] || s.p === v.tasi) || sutun !== is.bas;
            const vx = v.x, ky = v.ky;
            v.tasi = null;
            v.kapali = false;
            sutun = is.bas;
            for (const p of parcalar) { p.kol = p.ilk[0]; p.kat = p.ilk[1]; p.sabit = is.sutun[p.kol] === 'B'; }
            const yerine = (u) => {
                v.x = karis(vx, X[is.bas], u);
                v.ky = karis(ky, bosKy(), u);
                for (const s of S) {
                    const hx = X[s.p.kol], hy = yer(s.p.ad, s.p.kol, s.p.kat), uzak = Math.abs(hx - s.x) + Math.abs(hy - s.y) > 2;
                    s.p.x = karis(s.x, hx, u);
                    s.p.y = karis(s.y, hy, u) - (uzak ? Math.sin(Math.PI * u) * 46 : 0);
                    s.p.ucan = uzak && u < 1;
                }
            };
            if (!oynadi) { yerine(1); if (bitti) bitti(); return; }
            if (poz !== 'dur') pozVer('dur', 0);
            ekle(az ? 1 : 460, (u) => yerine(yumusak(u)), () => { yerine(1); if (bitti) bitti(); });
        }

        /* ---------- kutlama ---------- */
        function kutla(projeBitti) {
            pozVer('sevinc', projeBitti ? 6 : 2.4);
            parla = { s: 0, hepsi: projeBitti };
            const o = yapiOrta();
            for (let i = 0; i < (projeBitti ? 22 : 10); i++) sonra(i * 45, () => parilti(o.x + (Math.random() - 0.5) * o.w, -Math.random() * o.h, 1, 1.5));
            if (!projeBitti) return 1900;
            gosteri = { s: 0, y: 0 };
            return [2600, 3000, 3000, 3000, 2800, 4300][is.proje - 1];
        }
        const yapiOrta = () => {
            const B = X.filter((_, i) => is.sutun[i] === 'B'), n = Math.max(...is.plan.map((p) => p.length));
            return { x: (B[0] + B[B.length - 1]) / 2, w: B.length * YAPI_EN, h: n * KAT };
        };

        /* ---------- tanecikler ---------- */
        function toz(x, y, n, yon) {
            if (az) return;
            for (let i = 0; i < n; i++) tanecik.push({ ad: 'toz', x, y, vx: (yon || (Math.random() - 0.5)) * (26 + Math.random() * 40), vy: -8 - Math.random() * 22, omur: 0.5 + Math.random() * 0.25, s: 0, k: 0.5 + Math.random() * 0.4, buyu: 0.7 });
        }
        function parilti(x, y, n, guc) {
            if (az) n = Math.min(n, 2);
            for (let i = 0; i < n; i++) {
                const a = Math.random() * 6.3, h = (60 + Math.random() * 70) * (guc || 1);
                tanecik.push({ ad: 'parilti', x, y, vx: Math.cos(a) * h, vy: Math.sin(a) * h - 30, omur: 0.6 + Math.random() * 0.4, s: 0, k: 0.35 + Math.random() * 0.45, don: Math.random() * 3, donH: 3, cek: 110 });
            }
        }
        function duman(x, y, k_) { if (tanecik.length < 90) tanecik.push({ ad: 'toz', x, y, vx: 8 + Math.random() * 14, vy: -34 - Math.random() * 16, omur: 1.5, s: 0, k: (k_ || 0.35) * 1.9, buyu: 0.8 }); }

        let ses = (secenek && secenek.ses) || (() => {});
        const carpti = () => { if (secenek && secenek.yanlis) secenek.yanlis(); else ses('error'); };   // vinç takıldı: hub hem sayar hem sesi çalar
        const sonra = (ms, f) => ertelenen.push({ kalan: ms / 1000, f });

        /* ---------- ilerletme ---------- */
        function ilerlet(dt) {
            t += dt;
            bosta += dt;
            for (const e of ertelenen.slice()) { e.kalan -= dt; if (e.kalan <= 0) { ertelenen = ertelenen.filter((q) => q !== e); e.f(); if (kapandi) return; } }
            let kalan = dt * 1000;
            while (kuyruk.length && kalan > 0) {
                const h = kuyruk[0], ihtiyac = h.sure * (1 - h.u);
                h.u = kalan >= ihtiyac ? 1 : h.u + kalan / h.sure;
                kalan -= ihtiyac;
                h.f(h.u);
                if (h.u < 1) break;
                kuyruk.shift();
                if (h.son) h.son();
                if (kapandi) return;
            }
            // halatın salınımı: arabanın ivmesinden
            const hz = dt > 0 ? (v.x - v.onceX) / dt : 0, iv = dt > 0 ? sikis((hz - v.onceH) / dt, -4200, 4200) : 0;
            v.onceX = v.x; v.onceH = hz;
            const asili = v.ky < bosKy() + 34;
            v.aciH += (-iv * (az ? 0 : 0.0016) - v.aci * (asili ? 52 : 420) - v.aciH * (asili ? 5 : 38)) * dt;   // inerken dikleşir: parça tam yerine konar
            v.aci = sikis(v.aci + v.aciH * dt, -0.16, 0.16);
            v.titre = Math.max(0, v.titre - dt * 2.6);
            pozSure -= dt;
            if (pozSure <= 0 && poz !== 'dur' && poz !== 'dusun') pozVer('dur', 0);
            if (poz === 'dur' && bosta > 9) { poz = 'dusun'; pozSure = 4; } else if (poz === 'dusun' && pozSure <= 0) pozVer('dur', 0);
            pano.ac = Math.min(1, pano.ac + dt * 2.4);
            for (const p of parcalar) if (p.dus) p.dus = Math.max(0, p.dus - dt * 3.4);
            if (kizar) { kizar.s -= dt * 0.9; if (kizar.s <= 0) kizar = null; }
            if (parla) { parla.s += dt; if (parla.s > 2) parla = null; }
            if (gosteri) gosteriIlerlet(dt);
            tanecik = tanecik.filter((p) => (p.s += dt) < p.omur);
            for (const p of tanecik) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.cek || 0) * dt; if (p.donH) p.don += p.donH * dt; }
        }

        let dumanSay = 0;
        function gosteriIlerlet(dt) {
            const g = gosteri, o = yapiOrta(), p = is.proje;
            g.s += dt;
            pano.y = 330 * cikis(sikis(g.s / 0.9, 0, 1));       // pano aşağı iner: yapı güneşe çıkar
            dumanSay += dt;
            const uf = (ara, f) => { if (dumanSay > ara && !az) { dumanSay = 0; f(); } };
            if (p === 1) uf(0.22, () => duman(o.x + 36, -160, 0.34));
            if (p === 4) { uf(0.16, () => duman(o.x + 96 + g.y, -128, 0.42)); g.y = g.s > 0.9 ? 20 * Math.sin((g.s - 0.9) * 2.2) : 0; }
            if (p === 6) {
                if (g.s > 0.9) uf(0.05, () => { toz(o.x - 20, 6, 1, -1.6); toz(o.x + 20, 6, 1, 1.6); });
                g.y = g.s > 1.5 ? -46 * Math.pow(g.s - 1.5, 2.35) : 0;
            }
        }

        /* ---------- çizim ---------- */
        /** Resmin ortalama rengi sarı mı? (kırmızı ve yeşil yüksek, mavi düşük) */
        function sarimsi(x, c) {
            const p = x.getImageData(0, 0, c.width, c.height).data;
            let r = 0, g = 0, b = 0, n = 0;
            for (let i = 0; i < p.length; i += 16) if (p[i + 3] > 200) { r += p[i]; g += p[i + 1]; b += p[i + 2]; n++; }
            return n > 0 && (r - b) / n > 70 && (g - b) / n > 45;
        }
        function hayal(ad) {                                    // planın soluk parçası: ağartılmış resim + kesik beyaz kenar
            if (hayaller[ad]) return hayaller[ad];
            const m = G.olcu(ad);
            if (!m || !G.var(ad)) return null;
            const S = 2, pay = 6, yap = () => { const c = document.createElement('canvas'); c.width = Math.ceil((m.w + 2 * pay) * S); c.height = Math.ceil((m.h + 2 * pay) * S); const x = c.getContext('2d'); x.scale(S, S); return [c, x]; };
            const [dolu, d] = yap(), [cizgi, c] = yap(), gx = pay - m.x, gy = pay - m.y;
            G.ciz(d, ad, gx, gy, 1);
            const sari = sarimsi(d, dolu);                      // sarı, mavi panoda griye döner: az ağartılır, daha dolu çizilir
            d.globalCompositeOperation = 'source-atop';
            d.fillStyle = sari ? 'rgba(255, 250, 225, 0.12)' : 'rgba(214, 228, 255, 0.36)';
            d.fillRect(0, 0, m.w + 20, m.h + 20);
            for (let i = 0; i < 16; i++) G.ciz(c, ad, gx + 1.7 * Math.cos(i * Math.PI / 8), gy + 1.7 * Math.sin(i * Math.PI / 8), 1);
            c.globalCompositeOperation = 'destination-out';
            for (let i = 0; i < 3; i++) G.ciz(c, ad, gx, gy, 1);
            c.globalCompositeOperation = 'source-in';
            c.fillStyle = '#fff';
            c.fillRect(0, 0, m.w + 20, m.h + 20);
            c.globalCompositeOperation = 'destination-out';     // kesik çizgi: çapraz şeritler silinir
            c.lineWidth = 3.2;
            c.strokeStyle = '#000';
            for (let i = -m.h; i < m.w + m.h; i += 9) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + m.h + 16, m.h + 16); c.stroke(); }
            const [silik, z] = yap();                           // sonraki işlerin parçası: tek renk soluk gölge
            G.ciz(z, ad, gx, gy, 1);
            z.globalCompositeOperation = 'source-in';
            z.fillStyle = '#c4d6ff';
            z.fillRect(0, 0, m.w + 20, m.h + 20);
            return (hayaller[ad] = { dolu, cizgi, silik, guc: sari ? 1.5 : 1, x: m.x - pay, y: m.y - pay, w: dolu.width / S, h: dolu.height / S });
        }

        function katman(ad, x, y, olc) {
            const r = G.resim(ad), o = T[ad];
            if (r) ctx.drawImage(r, x - o[4] * olc, y - o[5] * olc, o[2] * olc, o[3] * olc);
            return !!r;
        }
        function dose(ad, y, olc) {                             // yan yana döşeme: ekranın soluna ve sağına kadar
            const o = T[ad];
            if (!G.resim(ad)) return false;
            const g = o[2] * olc, orta = (solKenar + sagKenar) / 2;
            // Komşu karolar aynalı: ışık farkı dikiş yapmasın
            for (let i = -Math.ceil((orta + ox) / g + 0.5); orta + (i - 0.5) * g < en / k - ox; i++) {
                const x = orta + i * g;
                if (x + g / 2 < -ox) continue;
                ctx.save();
                ctx.translate(x, y);
                ctx.scale((i % 2 ? -1 : 1) * 1.001, 1);
                ctx.drawImage(G.resim(ad), -g / 2, -o[5] * olc, g, o[3] * olc);
                ctx.restore();
            }
            return true;
        }

        function gokCiz() {
            const g = ctx.createLinearGradient(0, -oy, 0, 20);
            g.addColorStop(0, '#ffe59a'); g.addColorStop(0.55, '#fff0c0'); g.addColorStop(1, '#fffaf0');
            ctx.fillStyle = g;
            ctx.fillRect(-ox, -oy, en / k, boy / k);
            const gen = en / k, gy = -oy + Math.min(90, boy / k * 0.2), gx = -ox + gen * 0.8, r = ctx.createRadialGradient(gx, gy, 6, gx, gy, 190);
            r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.16, 'rgba(255,250,222,0.75)'); r.addColorStop(1, 'rgba(255,246,205,0)');
            ctx.fillStyle = r;
            ctx.fillRect(-ox, -oy, gen, boy / k);
        }
        /** Yerinde duran her şey: ufuk, deniz, kasaba, zemin, yan süsler. */
        function yerCiz() {
            const gen = en / k;
            dose('ufuk', is.proje === 3 ? -46 : -2, 0.92);
            if (is.proje === 3) dose('deniz', -1, 1);
            // kasabada bitmiş yapılar: boş kalan yanlarda, biraz geride
            const biten = kasabada;
            const sus = biten.length < 3;                       // kasaba dolunca kum ve variller yer açar
            let sag = sagKenar + (sus ? 150 : 66), sol = solKenar - (ustte ? 60 : sus ? 262 : 176);
            for (const p of biten) {
                const w = [...VincIsler.PROJELER[p - 1].kolon].filter((c) => c === 'B').length * YAPI_EN * 0.6 + 34;
                if (sag + w < gen - ox - 6) { yapiCiz(G, ctx, p, VincIsler.yapi(p, 5), sag + w / 2, -3, 0.6, { bitti: true }); sag += w; }
                else if (sol - w > -ox + 6) { yapiCiz(G, ctx, p, VincIsler.yapi(p, 5), sol - w / 2, -3, 0.6, { bitti: true }); sol -= w; }
            }
            if (!dose('zemin', 30, 1)) { ctx.fillStyle = '#d9a760'; ctx.fillRect(-ox, 0, gen, boy); }
            const altY = 30 + 94;
            if (oy + altY < boy / k + oy) { ctx.fillStyle = '#bd8644'; ctx.fillRect(-ox, altY, gen, boy / k); }
            // yan süsler
            if (sagKenar + 128 < gen - ox) { if (sus) G.ciz(ctx, 'kum', sagKenar + 92, 22, 0.9); G.ciz(ctx, 'duba', sagKenar + 42, 26, 0.8); }
            if (solKenar - (ustte ? 0 : 150) - 110 > -ox) { if (sus) G.ciz(ctx, 'varil', solKenar - 226, 18, 0.9); G.ciz(ctx, 'duba', solKenar - 166, 27, 0.8); }
        }

        /* Gök ve yer iki ayrı tuvalde hazır bekler; yalnız ölçü, iş ya da inen resim değişince yeniden çizilir.
           Eski bilgisayarda kare hızını belirleyen buydu: geniş resimler her karede yeniden küçültülmez. */
        const katmanlar = [gokCiz, yerCiz].map((ciz_) => ({ ciz: ciz_, tuval: document.createElement('canvas') }));
        let katmanAnahtar = '', kasabada = [];
        function katmanHazirla() {
            const a = [tuval.width, tuval.height, k, ox, oy, is.proje, kasabada.join('.'), ...['ufuk', 'zemin', 'deniz', 'sus', 'parca', 'vinc'].map((r) => (G.resim(r) ? 1 : 0))].join('|');
            if (a === katmanAnahtar) return;
            katmanAnahtar = a;
            for (const q of katmanlar) {
                q.tuval.width = tuval.width;
                q.tuval.height = tuval.height;
                ctx = q.tuval.getContext('2d');
                ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * k * ox, dpr * k * oy);
                q.ciz();
            }
            ctx = anaCtx;
        }
        function katmanBas(i) {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.drawImage(katmanlar[i].tuval, 0, 0);
            ctx.restore();
        }
        function arkaCiz() {
            const gen = en / k;
            katmanHazirla();
            katmanBas(0);
            for (const b of bulutlar) G.ciz(ctx, 'bulut_' + (b.k > 1.2 ? 1 : 0), -ox - 110 + ((b.x * (gen + 220) + t * b.h) % (gen + 220)), -oy + 40 + b.y * boy / k, b.k);
            katmanBas(1);
            const kx = sagKenar + 60 + 14 * Math.sin(t * 0.25);
            if (is.proje === 3 && kasabada.length < 3 && kx < gen - ox) G.ciz(ctx, 'kayik', kx, -36 + 1.6 * Math.sin(t * 1.4), 0.55, { don: 0.03 * Math.sin(t * 1.1) });
        }

        function panoCiz() {
            const o = yapiOrta(), ad = 'pano_' + PANO[is.proje - 1], y = pano.y + (1 - geriSek(pano.ac)) * 60;
            if (pano.y > 320) return;
            ctx.save();
            ctx.beginPath();
            ctx.rect(-ox, -oy, en / k, oy + 4);                 // zeminin altına inince görünmez
            ctx.clip();
            ctx.globalAlpha = sikis(pano.ac * 2, 0, 1);
            if (!katman(ad, o.x, y, 1)) { ctx.fillStyle = '#2f4a86'; ctx.fillRect(o.x - o.w / 2 - 13, y - o.h - 46, o.w + 26, o.h + 46); }
            ctx.restore();
        }

        function planCiz() {
            if (gosteri || pano.ac < 0.6) return;
            const P = VincIsler.yapi(is.proje, 5), nab = 0.5 + 0.5 * Math.sin(t * 3.6);
            is.sutun.forEach((s, i) => {
                if (s !== 'B') return;
                const dolu = parcalar.filter((p) => p.kol === i && p !== v.tasi && !p.ucan).length;
                P[i].forEach((ad, kat) => {
                    if (kat < dolu) return;
                    const bu = kat < is.plan[i].length, h = hayal(ad), y = taban(kat), q = incel(is.proje, ad, kat);
                    if (!h) { ctx.strokeStyle = 'rgba(255,255,255,' + (bu ? 0.9 : 0.3) + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.strokeRect(X[i] - 29, y - 42, 58, 40); ctx.setLineDash([]); return; }
                    const ciz_ = (c, a) => { ctx.globalAlpha = a; ctx.drawImage(c, X[i] + h.x * q, y + h.y * q, h.w * q, h.h * q); };
                    if (bu) { ciz_(h.dolu, h.guc * (kat === dolu ? 0.5 + 0.14 * nab : 0.4)); ciz_(h.cizgi, kat === dolu ? 0.8 + 0.2 * nab : 0.75); } else ciz_(h.silik, 0.17);
                });
            });
            ctx.globalAlpha = 1;
            if (kizar) {
                ctx.save();
                ctx.globalAlpha = sikis(kizar.s * 1.6, 0, 0.85);
                ctx.strokeStyle = '#ff5147';
                ctx.lineWidth = 4;
                ctx.lineJoin = 'round';
                ctx.beginPath();
                if (ctx.roundRect) ctx.roundRect(kizar.x - 33, taban(kizar.kat) - 46, 66, 48, 8); else ctx.rect(kizar.x - 33, taban(kizar.kat) - 46, 66, 48);
                ctx.stroke();
                ctx.restore();
            }
        }

        function altliklar() {
            if (is.proje === 2) { const i = 2; G.ciz(ctx, 'dere', X[i], 30, 1); if (gosteri && gosteri.s > 0.5) G.ciz(ctx, 'kayik', X[i], 26 + 1.5 * Math.sin(t * 2.2), 0.56 * geriSek(sikis((gosteri.s - 0.5) / 0.6, 0.01, 1)), { don: 0.05 * Math.sin(t * 1.8) }); }
            is.sutun.forEach((s, i) => {
                if (s === 'P') { if (!G.ciz(ctx, 'palet', X[i], 0, 1)) { ctx.fillStyle = '#b9753c'; ctx.fillRect(X[i] - 37, 0, 74, 18); } }
                else if (!(is.proje === 2 && i === 2) && !G.ciz(ctx, 'temel_' + ALT[is.proje - 1], X[i], 0, 1)) { ctx.fillStyle = '#c9c4b6'; ctx.fillRect(X[i] - 32, 0, 64, 18); }
            });
        }

        function parcalarCiz() {
            const say = {};
            for (const p of parcalar) if (p !== v.tasi) say[p.kol] = Math.max(say[p.kol] || 0, p.kat + 1);
            const sira = parcalar.filter((p) => p !== v.tasi).sort((a, b) => (a.ucan || 0) - (b.ucan || 0) || a.kol - b.kol || a.kat - b.kat);
            const roket = gosteri && is.proje === 6, tren = gosteri && is.proje === 4;
            if (roket && gosteri.s > 0.9) for (const [i, b, dy] of [[3, 0.75, 0], [5, 0.75, 0], [4, 1, 2]]) G.ciz(ctx, 'alev_' + (Math.floor(t * 14) % 2), X[i], gosteri.y + dy, b * sikis((gosteri.s - 0.9) * 1.6, 0.05, 1), { ey: 0.85 + 0.2 * Math.random() });
            for (const p of sira) {
                const yapi = is.sutun[p.kol] === 'B';
                let x = p.x, y = p.y, ex = 1, ey = 1, alfa = 1;
                if (p.dus) { const s = Math.sin(p.dus * Math.PI * 2.4) * p.dus * 0.13; ex = 1 + s; ey = 1 - s; }
                if (parla && yapi && !az) { const s = Math.max(0, Math.sin(sikis((parla.s - 0.09 * (p.kat + p.kol)) * 5.2, 0, Math.PI))); y -= s * 7; ey = 1 + s * 0.05; }
                if (p.ad === 'iskele' && gosteri) { alfa = 1 - sikis(gosteri.s / 0.6, 0, 1); y += 60 * cikis(sikis(gosteri.s / 0.6, 0, 1)); if (alfa <= 0) continue; }
                if (roket && yapi) y += gosteri.y;
                if (tren && yapi) { x += gosteri.y; y -= p.kat ? Math.abs(Math.sin(t * 9)) * 1.6 : 0; }
                const q = incel(is.proje, p.ad, yapi ? p.kat : 0);
                parcaCiz(G, ctx, p.ad, x, y, yapi ? q : 1, ex !== 1 || ey !== 1 || alfa !== 1 ? { ex, ey, alfa } : null);
                if (!yapi && SIVRI[p.ad] && p.kat < (say[p.kol] || 0) - 1) G.ciz(ctx, 'cerceve', x, y, 1);
            }
            if (gosteri && is.proje === 5 && gosteri.s > 0.7) for (const i of [1, 3]) G.ciz(ctx, 'bayrak_' + ((Math.floor(t * 7) + i) % 3), X[i], taban(2) - 56, 0.9 * geriSek(sikis((gosteri.s - 0.5 - i * 0.2) / 0.4, 0.01, 1)));
        }

        /** Fener bitince akşam olur: her şey koyulaşır, yapı ve ışık parlak kalır. */
        function aksam() {
            const g = sikis((gosteri.s - 0.5) * 1.2, 0, 1), r = (v) => Math.round(255 - (255 - v) * g);
            ctx.globalCompositeOperation = 'multiply';          // sarı gök kirlenmeden laciverte döner
            ctx.fillStyle = `rgb(${r(84)}, ${r(104)}, ${r(205)})`;
            ctx.fillRect(-ox, -oy, en / k, boy / k);
            ctx.globalCompositeOperation = 'source-over';
            isikCiz();
            parcalarCiz();
        }
        function isikCiz() {                                    // fenerin dönen ışığı
            const x = X[2], y = taban(4) - 24, g = sikis((gosteri.s - 0.6) * 1.5, 0, 1), a = Math.sin(t * 1.3) * 0.35;
            ctx.save();
            ctx.globalAlpha = 0.85 * g;
            for (const yon of [-1, 1]) {
                const r = ctx.createRadialGradient(x, y, 6, x, y, 330);
                r.addColorStop(0, 'rgba(255,222,90,0.95)'); r.addColorStop(1, 'rgba(255,238,160,0)');
                ctx.fillStyle = r;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + yon * 330, y - 74 + a * 130 * yon);
                ctx.lineTo(x + yon * 330, y + 54 + a * 130 * yon);
                ctx.fill();
            }
            ctx.restore();
        }

        function vincArka() {
            const dx = ustte ? solKenar - 24 : solKenar - 66;
            ctx.save();
            ctx.beginPath();
            ctx.rect(dx - 40, ray - 6, 80, 30 - ray);           // direk rayın arkasında biter
            ctx.clip();
            for (let y = 12; y > ray - 6; y -= 88) G.ciz(ctx, 'vinc_direk', dx, y, 1);
            ctx.restore();
            G.ciz(ctx, 'vinc_taban', dx, 22, 1);
            if (!ustte) G.ciz(ctx, 'vinc_agirlik', dx - 74, ray, 1);
        }
        function rayCiz() {
            // Uç ve karşı ağırlık kendi kafesini taşır: ray onların bittiği yerde başlar
            const u = G.olcu('vinc_uc'), w = G.olcu('vinc_agirlik'), son = sagKenar + 6, bas = ustte ? solKenar - 50 : solKenar - 140 + w.x + w.w - 4, bit = son + u.x + 1;
            ctx.save();
            ctx.beginPath();
            ctx.rect(bas, ray - 40, bit - bas, 80);
            ctx.clip();
            let cizildi = false;
            for (let x = bit - 64; x + 64 > bas; x -= 128) cizildi = G.ciz(ctx, 'vinc_ray', x, ray, 1.002) || cizildi;
            if (!cizildi) { ctx.fillStyle = LACI; ctx.fillRect(bas, ray - 12, son - bas, 24); }
            ctx.restore();
            G.ciz(ctx, 'vinc_uc', son, ray, 1);
            X.forEach((x, i) => {                               // her sütunun üstünde bir lamba: adımlar sayılır
                const yak = Math.abs(v.x - x) < 14, r = yak ? 6 : 4.4;
                if (yak) { ctx.fillStyle = 'rgba(255,205,60,0.45)'; ctx.beginPath(); ctx.arc(x, ray, 12, 0, 6.3); ctx.fill(); }
                ctx.fillStyle = yak ? '#ffd83b' : is.sutun[i] === 'B' ? '#ffffff' : '#ffc98a';
                ctx.strokeStyle = '#1d2b4c';
                ctx.lineWidth = 1.6;
                ctx.beginPath(); ctx.arc(x, ray, r, 0, 6.3); ctx.fill(); ctx.stroke();
            });
        }

        function kancaCiz() {
            const tit = v.titre > 0 ? Math.sin(t * 60) * 3 * v.titre : 0, n = ustu(sutun);
            if (!gosteri) {                                     // nereye ineceğini gösteren noktalı iz
                const y0 = v.tasi ? v.ky + tutus(v.tasi.ad) + 6 : v.ky + 6, y1 = taban(n) - (v.tasi ? 2 : 10);
                ctx.fillStyle = is.sutun[sutun] === 'B' ? 'rgba(255,255,255,0.75)' : 'rgba(43,63,107,0.4)';
                for (let y = y0; y < y1; y += 11) { ctx.beginPath(); ctx.arc(v.x, y, 1.9, 0, 6.3); ctx.fill(); }
            }
            ctx.save();
            ctx.translate(v.x + tit, ray + 12);
            ctx.rotate(v.aci * Math.min(1, 80 / (v.ky - ray)));
            const ky = v.ky - ray - 12;
            ctx.strokeStyle = '#1d2b4c';
            ctx.lineWidth = 3.4;
            ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, ky - 32); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(-0.7, 6); ctx.lineTo(-0.7, ky - 32); ctx.stroke();
            if (v.tasi) parcaCiz(G, ctx, v.tasi.ad, 0, ky + tutus(v.tasi.ad), 1);
            if (!G.ciz(ctx, v.kapali ? 'kiskac_kapali' : 'kiskac_acik', 0, ky, 1)) { ctx.fillStyle = '#f47b20'; ctx.fillRect(-14, ky - 32, 28, 12); }
            ctx.restore();
            if (!G.ciz(ctx, 'vinc_araba', v.x + tit * 0.4, ray, 1)) { ctx.fillStyle = '#f47b20'; ctx.fillRect(v.x - 30, ray - 10, 60, 20); }
        }

        function zipKare() {
            if (poz === 'sevinc') return 'zip_sevinc_' + (Math.floor(t * 8) % 4);
            if (poz !== 'dur') return 'zip_' + poz;
            return t % 3.4 > 3.24 ? 'zip_dur_3' : 'zip_dur_' + [0, 1, 2, 1][Math.floor(t * 2.6) % 4];
        }
        function kabinCiz() {
            const b = ustte ? 0.74 : 1, x = ustte ? solKenar + 26 : solKenar - 66, y = ustte ? ray - 14 : ray + 124;
            const tit = v.titre > 0 ? Math.sin(t * 50) * 1.6 * v.titre : 0;
            if (!G.ciz(ctx, 'kabin', x + tit, y, b)) { ctx.fillStyle = '#ffa03f'; ctx.fillRect(x - 50 * b, y - 106 * b, 100 * b, 106 * b); }
            G.ciz(ctx, zipKare(), x + tit + 1, y - 29 * b, 1.5 * b);
            G.ciz(ctx, 'kabin_on', x + tit, y, b);
        }

        function ciz() {
            if (!is || kapandi) return;
            ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * k * ox, dpr * k * oy);
            arkaCiz();
            vincArka();
            panoCiz();
            altliklar();
            planCiz();
            parcalarCiz();
            rayCiz();
            kancaCiz();
            kabinCiz();
            if (gosteri && is.proje === 3) aksam();
            for (const p of tanecik) {
                const u = p.s / p.omur;
                G.ciz(ctx, p.ad, p.x, p.y, p.k * (1 + (p.buyu || 0) * u) * (p.donH ? 1 - u * 0.6 : 1), { alfa: 1 - u * u, don: p.don || 0 });
            }
        }

        function kare(an) {
            if (kapandi) return;
            cerceve = requestAnimationFrame(kare);
            const ms = an - sonT;
            sonT = an;
            if (duruyor || !is) return;
            kaliteOlc(ms);
            ilerlet(Math.min(0.05, Math.max(0, ms / 1000)));
            if (!kapandi) ciz();
        }
        cerceve = requestAnimationFrame((an) => { sonT = an; kare(an); });

        return {
            hazir, isKur, adim, geri, kutla, sonra,
            unut: () => { ertelenen = []; },
            dur: (e) => { duruyor = e; if (!e) sonT = performance.now(); },
            dusun: () => pozVer('dusun', 3),
            mesgul: () => kuyruk.length > 0,
            durum: () => ({ x: v.x, sutun, ky: v.ky, tasi: v.tasi ? v.tasi.ad : null, k, ustte, ray, parcalar: parcalar.map((p) => ({ ad: p.ad, kol: p.kol, kat: p.kat, x: p.x, y: p.y })), poz, gosteri: !!gosteri, X: X.slice(), tuval: { olc: dpr * k, x: dpr * k * ox, y: dpr * k * oy } }),   // tuval: sahne → piksel (testler okur)
            hizlandir: (sn) => { for (let i = 0; i < sn * 40 && !kapandi; i++) ilerlet(0.025); if (!kapandi) ciz(); },
            kapat: () => { kapandi = true; cancelAnimationFrame(cerceve); if (gozcu) gozcu.disconnect(); else window.removeEventListener('resize', boyutla); kuyruk = []; ertelenen = []; },
        };
    }

    /** Menüdeki tablo: altı yapı yan yana; bitmeyenler soluk siluet. */
    function kasaba(tuval, biten) {
        const G = ac(['parca', 'vinc']), ctx = tuval.getContext('2d');
        // Geniş tabloda tek sıra; telefonda iki sıra (arkadaki tepede), yapılar iki kat büyük
        const TEK = { en: 1240, boy: 330, sira: [[[1, 114], [2, 325], [3, 518], [4, 734], [5, 973], [6, 1153]]] };
        const CIFT = { en: 660, boy: 606, sira: [[[4, 118], [5, 345], [6, 548]], [[1, 104], [2, 335], [3, 550]]] };
        let bitti = false;
        const golge = (p, x, y) => {                            // kurulmamış yapı: plan mavisi soluk siluet
            const c = document.createElement('canvas');
            c.width = 600;
            c.height = 660;
            const q = c.getContext('2d');
            q.scale(2, 2);
            yapiCiz(G, q, p, VincIsler.yapi(p, 5), 150, 318, 0.8, { bitti: true, alt: false });
            q.globalCompositeOperation = 'source-in';
            q.fillStyle = '#3b559b';
            q.fillRect(0, 0, 300, 330);
            ctx.globalAlpha = 0.36;
            ctx.drawImage(c, x - 150, y - 318, 300, 330);
            ctx.globalAlpha = 1;
        };
        const ciz = () => {
            if (bitti || !tuval.isConnected) return;
            const en = tuval.clientWidth || 1, boy = tuval.clientHeight || 1, dpr = Math.min(2, window.devicePixelRatio || 1), D = boy / en > 0.5 ? CIFT : TEK;
            tuval.width = Math.round(en * dpr);
            tuval.height = Math.round(boy * dpr);
            const k = Math.min(en / D.en, boy / D.boy), W = en / k, H = boy / k, kay = (W - D.en) / 2, T = window.OYUN_GORSEL['lego-macerasi'].tek, uf = G.resim('ufuk'), ze = G.resim('zemin');
            ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
            const g = ctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, '#ffe59a');
            g.addColorStop(1, '#fffaf0');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
            D.sira.forEach((sira, i) => {
                const y = H - 34 - (D.sira.length - 1 - i) * 284;
                if (!i) {
                    if (uf) for (let x = 0; x < W; x += T.ufuk[2] * 0.8) ctx.drawImage(uf, x, y - T.ufuk[5] * 0.8, T.ufuk[2] * 0.8, T.ufuk[3] * 0.8);
                    for (const [n, x] of [[0, 0.16], [1, 0.52], [0, 0.86]]) G.ciz(ctx, 'bulut_' + n, x * W, y - 236 + 22 * n, 1.2);
                }
                if (ze) {
                    for (let x = 0, n = 0; x < W; x += T.zemin[2], n++) {   // komşu karolar aynalı: dikiş görünmez
                        ctx.save();
                        ctx.translate(x + T.zemin[2] / 2, y + 22 - T.zemin[5]);
                        ctx.scale(n % 2 ? -1 : 1, 1);
                        ctx.drawImage(ze, -T.zemin[2] / 2 - 0.5, 0, T.zemin[2] + 1, T.zemin[3]);
                        ctx.restore();
                    }
                } else { ctx.fillStyle = '#d9a760'; ctx.fillRect(0, y, W, H); }
                if (i < D.sira.length - 1) {                    // tepenin yamacı
                    const m = ctx.createLinearGradient(0, y + 30, 0, y + 290);
                    m.addColorStop(0, '#ffd594');
                    m.addColorStop(1, '#ffe9bd');
                    ctx.fillStyle = m;
                    ctx.fillRect(0, y + 24, W, 300);
                }
                for (const [p, x] of sira) {
                    if (!biten.includes(p)) { golge(p, kay + x, y); continue; }
                    if (p === 2) G.ciz(ctx, 'dere', kay + x, y + 22, 0.82);
                    yapiCiz(G, ctx, p, VincIsler.yapi(p, 5), kay + x, y, 0.8, { bitti: true, t: 0 });
                }
            });
        };
        G.hazir.catch(() => {}).then(ciz);
        ['ufuk', 'zemin', 'sus'].forEach((ad) => G.yukle(ad).then(ciz, () => {}));
        const gz = window.ResizeObserver ? new ResizeObserver(ciz) : null;
        if (gz) gz.observe(tuval);
        return { kapat: () => { bitti = true; if (gz) gz.disconnect(); } };
    }

    return { kur, kasaba };
})();
