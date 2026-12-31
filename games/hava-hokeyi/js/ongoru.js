/* ============================================
   Hava Hokeyi — çevrim içi misafirin öngörüsü (DOM'suz; Node testi de bunu kullanır)
   --------------------------------------------
   Masayı kurucu yürütür; onun haberi misafire geç gelir. Disk haber geldikçe çizilirse misafirin tokmağı (parmağın altında, anında)
   diskin içinden geçer, disk de haberlerin geliş aralığıyla takılır. Bunun yerine misafir aynı motorla diski KENDİ şimdisine kadar yürütür:
     gecikme  kurucunun paketinde misafirin tokmağı da var (gx, gy): "o yerde kaç ms önceydim" → haberin yaşı (yankı). Ağ biçimi değişmez.
     W        misafirin şimdisi: tokmağı elinde, disk gecikme kadar ileriye oynatılmış. Haber öngörüyü doğrularsa hiçbir şeye dokunulmaz,
              doğrulamazsa haberin anından bugüne yeniden oynatılır; fark yumuşak kapanır, sıçramaz.
     çizim    disk misafirin tokmağının yanındayken şimdide, kurucununkinin yanındayken onun gerçek (geçmiş) anında görünür; arada zaman yumuşak
              kayar. Böylece iki tokmağa da değdiği yerde çarpar.
   Bütün süreler ms; saat adım adım ilerler (S.ADIM), ekran tazelemesine bağlı değildir.
   ============================================ */
/* global module, require */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur(require('./motor.js'));
    else kok.HokeyOngoru = kur(kok.HokeyMotor);
})(typeof self !== 'undefined' ? self : this, function (M) {
    'use strict';
    const S = M.S, kis = M.kis, R = S.DR + S.TR, ILK = 220, PAY = 50, SUS = 350, uz = Math.hypot;

    /** Zamana göre sıralı dizide t anındaki yer (iki örneğin arası). A: alan adları */
    function anda(L, t, A) {
        let i = L.length - 1;
        if (i < 0) return null;
        while (i > 0 && L[i - 1].t > t) i--;
        const b = L[i], a = L[i - 1] || b, u = b.t > a.t ? kis((t - a.t) / (b.t - a.t), 0, 1) : 1, s = {};
        for (const k of A) s[k] = a[k] + (b[k] - a[k]) * u;
        return s;
    }
    const XY = ['x', 'y'];

    function ac() {
        const W = M.yeni({ maxV: S.MAXV }), ben = W.t[1], o = W.t[0];
        let T = 0, L = ILK, olculdu = false;                 // T: misafirin saati · L: haberin yaşı
        let olay = [], disk = [], son = null, gol = false, vurdum = -1e9;
        const el = [], giden = [], kurucu = [], yanki = [];     // elimin izi · yolladığım yerler · kurucunun tokmağı · paketlerdeki kendi tokmağım
        let saat = 0, ara = 34, say = 0;                       // haberlerin düzeltilmiş geliş saati, aralığı, sayısı
        let q = 0, hiz = 0;                                    // diskin çizildiği an (T - q: ne kadar geriden) ve bunun değişme hızı
        const kay = { x: 0, y: 0, vx: 0, vy: 0 };              // görünen yer ile hesaplanan yer arasındaki, kapanmakta olan fark
        const sonOlay = {};
        const cikti = { x: 240, y: 300, hx: o.x, hy: o.y, olay: [] };

        const kopya = () => ({ t: T, x: W.d.x, y: W.d.y, vx: W.d.vx, vy: W.d.vy });
        /** Motorun bir adımda bildirdikleri; kurucunun vuruşu paketten okunur (elini önceden bilemeyiz). */
        const olayAl = (t) => { for (const e of W.olay) if (!(e[0] === 'vurus' && e[4] === 0)) olay.push({ t, e: e.slice() }); };

        /** Servis, geri sayım, gol: disk durur, haberdeki yere konur. */
        function koy(x, y) {
            const u = uz(x - cikti.x, y - cikti.y) > 120 ? 0 : 1;
            kay.x = (cikti.x - x) * u; kay.y = (cikti.y - y) * u; kay.vx = kay.vy = 0;
            M.diskKoy(W, x, y); disk = []; olay = []; gol = false; q = T;
        }

        /** Yankı: son saniyenin paketlerinde tokmağımın yeri hangi gecikmeyle benim izime en çok benziyor? */
        function yankiOlc() {
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
            for (const p of yanki) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
            if (yanki.length < 8 || uz(x1 - x0, y1 - y0) < 50) return;      // tokmak duruyor: ölçülmez, eskisi geçerli
            let enAz = 1e9, iyi = L;
            for (let g = 30; g <= 900; g += 10) {
                let f = 0;
                for (const p of yanki) { const a = anda(el, p.t - g, XY); f += Math.min(6400, (a.x - p.x) * (a.x - p.x) + (a.y - p.y) * (a.y - p.y)); }
                if (f < enAz) { enAz = f; iyi = g; }
            }
            if (enAz / yanki.length > 900) return;
            L = olculdu ? L + (iyi - L) * 0.35 : iyi;
            olculdu = true;
        }

        /** Kurucunun gözünde elim: yolladığım yerlerin arası düz (M.paket); son yolladığımdan sonrası gerçek yol. */
        const elim = (t) => anda(giden.length > 1 && t <= giden[giden.length - 1].t ? giden : el, t, XY) || ben;

        /** Haberin anından (t) şimdiye kadar yeniden oynatır: benim tokmağım kayıttan, kurucununki son bildiğimiz yerde. */
        function yenidenOyna(t, v) {
            const x = ben.x, y = ben.y, hx = ben.hx, hy = ben.hy, iz = ben.iz, eski = goster(q), b = elim(t);
            while (disk.length && disk[disk.length - 1].t >= t) disk.pop();
            olay = olay.filter((e) => e.t <= t);
            W.d = { x: v.px, y: v.py, vx: v.pvx, vy: v.pvy }; gol = false;
            disk.push({ t, x: v.px, y: v.py, vx: v.pvx, vy: v.pvy });
            ben.x = b.x; ben.y = b.y; ben.it = o.it = null;
            ben.iz = [0, 1, 2].map((i) => { const e = elim(t - i * S.ADIM), f = elim(t - (i + 1) * S.ADIM); return [e.x - f.x, e.y - f.y]; });
            o.x = o.hx = v.hx; o.y = o.hy = v.hy;
            const simdi = T;
            for (T = t + S.ADIM; T <= simdi + 0.01; T += S.ADIM) {
                const e = elim(T); ben.hx = e.x; ben.hy = e.y;
                yurut();
            }
            T = simdi;
            ben.x = x; ben.y = y; ben.hx = hx; ben.hy = hy; ben.iz = iz;
            if (eski) farkEkle(eski, goster(q));
        }
        function yurut() {
            if (!gol) { if (M.adim(W) >= 0) gol = true; olayAl(T); }
            disk.push(kopya());
        }
        const goster = (t) => anda(disk, t, XY);
        function farkEkle(a, b) { kay.x += a.x - b.x; kay.y += a.y - b.y; if (uz(kay.x, kay.y) > 420) kay.x = kay.y = kay.vx = kay.vy = 0; }
        /** Çizim anını değiştirir; disk sıçramaz, fark yumuşak kapanır. */
        const atla = (t) => { farkEkle(goster(q), goster(t)); q = t; hiz = 0; };
        /** Farkı yay gibi kapatır (hız kesintisiz): disk elime yakınken çabuk, uzaktayken belli etmeden. */
        function kapat() {
            const w = uz(cikti.x - ben.x, cikti.y - ben.y) < R + 120 ? 0.3 : 0.14;
            for (const [k, v] of [['x', 'vx'], ['y', 'vy']]) { kay[v] += -2 * w * kay[v] - w * w * kay[k]; kay[k] += kay[v]; }
        }

        /** Haberin anı, içindeki tokmağımla ince ayarlanır: elim oradan tam ne zaman geçti (±60 ms; el duruyorsa ayar yok). */
        function inceAyar(t, v) {
            const a = elim(t - 60), b = elim(t + 60); let en = uz(elim(t).x - v.gx, elim(t).y - v.gy) - 1, iyi = 0;
            if (uz(a.x - b.x, a.y - b.y) < 40) return t;
            for (let g = 5; g <= 60; g += 5) for (const k of [g, -g]) { const e = elim(t + k), u = uz(e.x - v.gx, e.y - v.gy); if (u < en - 0.5) { en = u; iyi = k; } }
            return Math.min(T, t + iyi);
        }

        /** Haber öngörüyle uyuşuyor mu: ±45 ms içinde disk oradan, aynı yönde geçiyor. */
        function dogru(t, v) {
            const h = uz(v.pvx, v.pvy);
            for (let g = -45; g <= 45; g += 5) {
                if (t + g < disk[0].t || t + g > T) continue;
                const a = anda(disk, t + g, ['x', 'y', 'vx', 'vy']);
                if (uz(a.x - v.px, a.y - v.py) < 5 && uz(a.vx - v.pvx, a.vy - v.pvy) < 1 + h * 0.12) return true;
            }
            return false;
        }

        /** Kapanmakta olan fark diski tokmağın içine sokmaz: disk tokmağın kıyısında, gerçek yerinin tarafında kalır. */
        function ayir(d) {
            for (const t of [ben, { x: cikti.hx, y: cikti.hy }]) {
                const x = d.x + kay.x - t.x, y = d.y + kay.y - t.y;
                if (uz(x, y) >= R) continue;
                const dx = d.x - t.x, dy = d.y - t.y, u = uz(dx, dy);
                if (u >= R) {                                               // gerçek yeri dışarıda: ona doğru ilk çıkış noktası
                    const a = kay.x * kay.x + kay.y * kay.y, b = dx * kay.x + dy * kay.y, k = kis((-b - Math.sqrt(Math.max(0, b * b - a * (u * u - R * R)))) / a, 0, 1);
                    kay.x *= k; kay.y *= k;
                } else { const v = uz(x, y) || 1; kay.x += x / v * (R - v); kay.y += y / v * (R - v); }
            }
        }

        return {
            gecikme: () => L,
            simdi: () => T,
            /** Tokmağımın yeri kurucuya yollandı. Az önce vurduysam vuruş onun göreceği yoldan yeniden oynatılır: fark büyümeden kapanır. */
            yollandi(x, y) {
                giden.push({ t: T, x, y }); if (giden.length > 24) giden.shift();
                if (son && son.oyna && disk.length && T - vurdum < 90) yenidenOyna(son.t, son.v);
            },
            /** Kurucunun haberi. gelis: geldiği an, misafirin saatiyle · oyna: disk hareketli mi */
            paket(v, gelis, oyna) {
                // Haberler eşit aralıkla yola çıkar, titreyerek gelir: geliş saati düzeltilir
                if (!son || Math.abs(gelis - saat - ara) > 120) saat = gelis; else { ara += (kis(gelis - son.gelis, 10, 90) - ara) * 0.03; saat += ara; saat += (gelis - saat) * 0.12; }
                const once = son && son.oyna ? son.v : null, t = Math.min(T, saat - L);
                son = { gelis, v, oyna, t };
                yanki.push({ t: gelis, x: v.gx, y: v.gy }); if (yanki.length > 30) yanki.shift();
                if (++say % 8 === 0) yankiOlc();
                kurucu.push({ t: kurucu.length ? Math.max(t, kurucu[kurucu.length - 1].t + 1) : t, x: v.hx, y: v.hy }); if (kurucu.length > 24) kurucu.shift();
                if (!oyna) { koy(v.px, v.py); return; }
                if (once) {      // kurucu vurdu mu: hız değişti, disk onun tokmağının yanında
                    const g = uz(v.pvx - once.pvx, v.pvy - once.pvy);
                    if (g > 1.6 && uz(v.hx - v.px, v.hy - v.py) < 80 && uz(v.gx - v.px, v.gy - v.py) > 80) olay.push({ t: Math.max(t, q), e: ['vurus', v.px, v.py, g, 0] });
                }
                if (!disk.length || !dogru(t, v)) { son.t = inceAyar(t, v); yenidenOyna(son.t, v); } else { o.hx = v.hx; o.hy = v.hy; }
            },
            /** Bir adım: tokmak (x, y)'ye yürür. oyna: disk hareketli mi (geri sayımda, golde ve bağlantı susunca durur). Dönen: çizilecekler. */
            adim(x, y, oyna) {
                T += S.ADIM;
                ben.hx = x; ben.hy = y; cikti.olay = [];
                const once = { x: ben.x, y: ben.y }; let elDegdi = false;
                const surer = oyna && disk.length > 0 && T - son.gelis <= SUS;
                if (surer) { yurut(); if (W.olay.some((e) => e[0] === 'vurus' && e[4] === 1)) { vurdum = T; elDegdi = uz(ben.x - once.x, ben.y - once.y) > 5; } }
                else {
                    if (!oyna && disk.length) koy(cikti.x, cikti.y);      // bağlantı koptu: disk göründüğü yerde kalır
                    const d = W.d; W.d = { x: cikti.x, y: cikti.y }; M.yalnizTokmak(W); W.d = d;
                }
                el.push({ t: T, x: ben.x, y: ben.y }); if (el.length > 120) el.shift();
                while (disk.length > 90) disk.shift();
                const k = anda(kurucu, T - L - PAY, XY);                 // kurucunun tokmağı: haberin yaşı + iki haberin arası kadar geride
                if (k) { cikti.hx = k.x; cikti.hy = k.y; }
                kapat();
                if (surer) {
                    const p = goster(q), g0 = Math.max(0, uz(p.x - cikti.hx, p.y - cikti.hy) - R - 10), g1 = Math.max(0, uz(p.x - ben.x, p.y - ben.y) - R - 110);
                    const hedef = (L + PAY) * (g0 + g1 > 0 ? g1 / (g0 + g1) : 0), geri = T - S.ADIM - q;
                    hiz = kis(kis((hedef - geri) * 0.15, -0.8 * S.ADIM, 0.5 * S.ADIM), hiz - 1.6, hiz + 1.6);      // zaman yumuşak hızlanır, yumuşak yavaşlar
                    q = Math.min(T, T - geri - hiz);
                    if (geri > L + PAY + 100) atla(T - hedef);      // bağlantı susmuştu
                    else if (q < T && elDegdi) atla(T);      // savrulan elim değdi: disk şimdide (duran tokmağa çarpan disk biraz geriden de doğru görünür)
                }
                const d = disk.length ? goster(q) : W.d;
                ayir(d);
                cikti.x = d.x + kay.x; cikti.y = d.y + kay.y; cikti.vx = W.d.vx || 0; cikti.vy = W.d.vy || 0; cikti.bx = ben.x; cikti.by = ben.y;
                olay = olay.filter((e) => {
                    if (e.t > q) return true;
                    const ad = e.e[0] + (e.e[4] === undefined ? '' : e.e[4]);
                    if (!(T - sonOlay[ad] < 80)) { sonOlay[ad] = T; cikti.olay.push(e.e); }
                    return false;
                });
                return cikti;
            },
        };
    }

    return { ac };
});
