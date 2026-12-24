/* ============================================
   Hava Hokeyi — bilgisayar rakip (DOM'suz)
   --------------------------------------------
   Dokuz rakibin huyu ve tokmağı yürüten bot. Sayılar birim/adım (1 adım = 1/60 sn).
   hiz yürüyüş · guc vuruş hızı · gec görme gecikmesi (adım) · hata nişan şaşması · bekle vurmadan önce oyalanma (adım)
   ongoru duvardan dönüşü hesaplar · sektir duvardan vurma olasılığı · dalgin hiç kıpırdamadığı süre payı · maxV disk tavanı · kale kendi kale ağzı
   ============================================ */
/* global module, require */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur(require('./motor.js'));
    else kok.HokeyRakip = kur(kok.HokeyMotor);
})(typeof self !== 'undefined' ? self : this, function (M) {
    'use strict';
    const S = M.S, L = M.L, kis = M.kis;

    const HUY = [
        { hiz: 4, guc: 6, gec: 30, hata: 95, bekle: 60, ongoru: 0, sektir: 0, dalgin: 0.3, maxV: 9, kale: 270 },
        { hiz: 5.5, guc: 9, gec: 27, hata: 85, bekle: 25, ongoru: 0, sektir: 0, dalgin: 0.2, maxV: 9.5, kale: 260 },
        { hiz: 6.5, guc: 9, gec: 25, hata: 75, bekle: 25, ongoru: 0, sektir: 0.05, dalgin: 0.15, maxV: 10, kale: 250 },
        { hiz: 7.5, guc: 11, gec: 22, hata: 66, bekle: 20, ongoru: 0, sektir: 0.1, dalgin: 0.1, maxV: 10.5, kale: 240 },
        { hiz: 8.3, guc: 12, gec: 20, hata: 58, bekle: 16, ongoru: 0, sektir: 0.15, dalgin: 0.08, maxV: 11, kale: 235 },
        { hiz: 9, guc: 13, gec: 18, hata: 54, bekle: 14, ongoru: 0, sektir: 0.2, dalgin: 0.07, maxV: 11.5, kale: 225 },
        { hiz: 9.5, guc: 12, gec: 17, hata: 50, bekle: 14, ongoru: 1, sektir: 0.2, dalgin: 0.06, maxV: 12, kale: 215 },
        { hiz: 11, guc: 15, gec: 16, hata: 42, bekle: 10, ongoru: 1, sektir: 0.3, dalgin: 0.04, maxV: 12.5, kale: 205 },
        { hiz: 12.5, guc: 18, gec: 14, hata: 32, bekle: 8, ongoru: 1, sektir: 0.35, dalgin: 0.02, maxV: 13, kale: 200 },
    ];

    /* Yenilen çocuğa el verme: rakip her yenilgide en kolay hâle doğru yaklaşır (YARDIM payı; 5 kademe). Hızı, gücü, disk tavanı düşer,
       gecikmesi, şaşması ve kalesi büyür. Paylar ölçülerek seçildi: üç yenilgiden sonra 370 ms gecikmeli çocuk da her maçın yarısını kazanır. */
    const EN_KOLAY = { hiz: 3.6, guc: 5.5, gec: 32, hata: 105, bekle: 50, ongoru: 0, sektir: 0, dalgin: 0.32, maxV: 9, kale: 285 }, YARDIM = [0, 0.2, 0.38, 0.54, 0.66, 0.76];
    function kolay(z, kez) {
        const k = kis(kez || 0, 0, YARDIM.length - 1), c = {};
        for (const a in z) c[a] = z[a] + (EN_KOLAY[a] - z[a]) * YARDIM[k];
        c.gec = Math.round(c.gec); c.kale = Math.round(c.kale); c.ongoru = k > 1 ? 0 : z.ongoru;
        return c;
    }

    /** z huyuyla i. tokmağı yürüten işlev: her adımda m.t[i].hx / hy yazar. Tokmak ivmeyle hızlanır, ışınlanmaz. */
    function bot(z, i, rnd) {
        i = i === undefined ? 1 : i;
        rnd = rnd || Math.random;
        const gec = [], b = { hataX: 0, sayac: 0, bekle: 0, vur: 0, dalgin: 0, nisan: 0, sek: false, vx: 0, vy: 0 };
        const Y = (y) => (i ? y : S.H - y);      // botun kendi gözünden: kendi kalesi y = 0, karşı kale y = 800
        const nor = () => (rnd() + rnd() + rnd() - 1.5) / 1.5, w = S.W - 2 * L;
        const kat = (x) => { x = ((x - L) % (2 * w) + 2 * w) % (2 * w); return (x > w ? 2 * w - x : x) + L; };
        return (m) => {
            gec.push({ x: m.d.x, y: m.d.y, vx: m.d.vx, vy: m.d.vy });
            const g = gec.length > z.gec ? gec.shift() : gec[0], t = m.t[i], n0 = Math.min(z.gec, gec.length) * 0.8, me = { x: t.x, y: Y(t.y) };
            const vx = g.vx, vy = i ? g.vy : -g.vy, d = { x: kat(g.x + vx * n0), y: Y(g.y) + vy * n0 }, h = Math.hypot(vx, vy);      // gördüğü yer + gecikme kadar ilerisi
            if (--b.sayac <= 0) {
                b.sayac = 30 + rnd() * 30; b.hataX = nor() * z.hata; b.nisan = nor() * 95; b.sek = rnd() < z.sektir;
                if (rnd() < z.dalgin) b.dalgin = 30 + rnd() * 30;
            }
            let hx, hy, hiz = z.hiz;
            const ev = 110;
            if (b.dalgin > 0) { b.dalgin--; hx = me.x; hy = me.y; } else if (vy < -2.5 && d.y > ev + 40) {                      // hızlı geliyor: geleceği yere geç
                const n = (d.y - ev) / -vy, x = z.ongoru ? kat(d.x + vx * n) : kis(d.x + vx * n, L, S.W - L);
                hx = kis(x + b.hataX, 135, 345); hy = ev; b.bekle = 0; b.vur = 0;
            } else if (d.y < 396) {                                                                                             // disk bende
                if (d.y < me.y + 4 && !b.vur) { hx = d.x + (d.x < 240 ? 64 : -64); hy = Math.max(44, d.y - 50); }              // arkamda: yanından dolaş
                else {
                    const ax = b.sek ? (d.x < 240 ? 2 * L - 240 : 2 * (S.W - L) - 240) : 240 + b.nisan, dx = ax - d.x, dy = S.H - d.y, u = Math.hypot(dx, dy), ux = dx / u, uy = dy / u;
                    const px = d.x - ux * 62 + b.hataX * 0.35, py = Math.max(44, d.y - uy * 62);                               // diskin arkasındaki vuruş yeri
                    if (!b.vur && (Math.hypot(px - me.x, py - me.y) < 14 + h * 2 || (d.y < 100 && me.y < d.y))) { if (b.bekle < z.bekle && h < 3) b.bekle++; else { b.vur = 14; b.bekle = 0; } }
                    if (b.vur) { b.vur--; hx = d.x + ux * 24 + b.hataX * 0.2; hy = d.y + uy * 24; hiz = z.guc; } else { hx = px; hy = py; }
                }
            } else { hx = 240 + (d.x - 240) * 0.4 + b.hataX * 0.5; hy = ev; hiz = z.hiz * 0.7; b.bekle = 0; b.vur = 0; }
            // istenen hız → ivme sınırıyla gerçek hız
            const dx = hx - me.x, dy = hy - me.y, u = Math.hypot(dx, dy), dur = Math.min(hiz, u * 0.5 + 0.3), k = u > 0.01 ? Math.min(dur, u) / u : 0;
            const ax = dx * k - b.vx, ay = dy * k - b.vy, a = Math.hypot(ax, ay), enA = 0.9 + hiz * (b.vur ? 0.3 : 0.2), q = a > enA ? enA / a : 1;
            b.vx += ax * q; b.vy += ay * q;
            t.hx = me.x + b.vx; t.hy = Y(me.y + b.vy);
        };
    }

    return { HUY, YARDIM, kolay, bot };
});
