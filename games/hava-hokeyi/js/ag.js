/* ============================================
   Hava Hokeyi — ağ: çevrim içi maçın bütün Firebase işi (üst sayfanın Firebase'iyle; bu sayfa SDK yüklemez)
   --------------------------------------------
   lobbies/<oda>/hh/hostState  {px,py,pvx,pvy,hx,hy,gx,gy,sh,sg,ph,cd,ls}  kurucu yazar, 33 ms
                    guestInput {px,py}                                     misafir yazar, 40 ms
                    presence/{host,guest}                                  bağlıyken true
   BİÇİM DEĞİŞMEZ: eski sürümü açık kalan çocukla yeni sürüm aynı odada oynar. ph 0 geri sayım, 1 oyun, 2 gol, 3 bitti.
   ============================================ */
'use strict';

window.HokeyAg = (function () {
    const DURUM_MS = 33, GIRDI_MS = 40;

    /** o: { oda, rol: 'host' | 'guest', durum(v), girdi(v), rakip(burada), bagli(var) } → null: bağlantı yok */
    function ac(o) {
        const kur = o.rol === 'host', oteki = kur ? 'guest' : 'host';
        let kok = null, vt = null;
        try { vt = window.parent.firebase.database(); kok = vt.ref('lobbies/' + o.oda + '/hh'); } catch (e) { return null; }
        if (!o.oda || !kok) return null;
        const gelenRef = kok.child(kur ? 'guestInput' : 'hostState'), gidenRef = kok.child(kur ? 'hostState' : 'guestInput');
        const benRef = kok.child('presence/' + o.rol), oRef = kok.child('presence/' + oteki), bagRef = vt.ref('.info/connected');
        let acik = true, bagli = null, son = -1e9, gitti = false;

        const gelen = (s) => { const v = s.val(); if (v && acik) (kur ? o.girdi : o.durum)(v); };
        const rakip = (s) => { if (acik) { if (s.val()) gitti = false; o.rakip(!!s.val()); } };
        const bag = (s) => {
            if (!acik) return;
            const v = s.val() === true;
            if (v && !gitti) varim();
            if (v !== bagli) { const ilk = bagli === null; bagli = v; if (!ilk || v) o.bagli(v); }
        };
        function varim() { try { benRef.onDisconnect().remove(); benRef.set(true); } catch (e) { /* oda kapanmış */ } }
        gelenRef.on('value', gelen);
        oRef.on('value', rakip);
        bagRef.on('value', bag);

        /** Aralık dolduysa yazar. hemen: beklemeden (gol, bitiş, yeniden maç). */
        function yaz(v, simdi, hemen) {
            if (!acik || bagli === false) return false;
            if (!hemen && simdi - son < (kur ? DURUM_MS : GIRDI_MS) - 1) return false;
            son = simdi;
            gidenRef.set(v);
            return true;
        }
        function kapat() {
            if (!acik) return;
            acik = false;
            window.removeEventListener('pagehide', kapat);
            for (const [r, f] of [[gelenRef, gelen], [oRef, rakip], [bagRef, bag]]) { try { r.off('value', f); } catch (e) { /* kapanmış */ } }
            if (!gitti) { try { const d = benRef.onDisconnect(); if (d.cancel) d.cancel(); benRef.remove(); } catch (e) { /* kapanmış */ } }
        }
        window.addEventListener('pagehide', kapat);

        /** Rakip kesin gitti: oda silinmiş olabilir, bağlantı gelince yeniden "buradayım" yazılmaz. */
        return { yaz, kapat, rakipGitti() { gitti = true; }, bagliMi: () => bagli !== false };
    }

    const tam = Math.round, on = (v) => Math.round(v * 10) / 10;
    /** Masadan ağ paketi. ph, cd: evre ve geri sayım; ls: son golü atan ('host' / 'guest' / null). */
    const paketle = (m, sk, ph, cd, ls) => ({ px: tam(m.d.x), py: tam(m.d.y), pvx: on(m.d.vx), pvy: on(m.d.vy), hx: tam(m.t[0].x), hy: tam(m.t[0].y), gx: tam(m.t[1].x), gy: tam(m.t[1].y), sh: sk[0], sg: sk[1], ph, cd, ls: ls || null });

    /** Misafirin ekranı 80 ms geriden, iki gerçek yerin arasında akar. 120 birimden uzak sıçrama (gol, servis) kaydırılmaz. */
    function ara() {
        const D = [];
        return {
            ekle(v, t) { D.push({ px: v.px, py: v.py, hx: v.hx, hy: v.hy, t }); if (D.length > 12) D.shift(); },
            al(t) {
                if (!D.length) return null;
                t -= 80;
                let i = D.length - 1;
                while (i > 0 && D[i - 1].t > t) i--;
                const b = D[i], a = D[i - 1] || b, u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1, s = {};
                const uzak = Math.hypot(b.px - a.px, b.py - a.py) > 120;
                for (const k of ['px', 'py', 'hx', 'hy']) s[k] = uzak && k[0] === 'p' ? (u < 1 ? a[k] : b[k]) : a[k] + (b[k] - a[k]) * u;
                return s;
            },
            sil() { D.length = 0; },
        };
    }

    return { ac, paketle, ara };
})();
