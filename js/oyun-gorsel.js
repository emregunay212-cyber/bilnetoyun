/* ============================================
   OyunGorsel — Blender'dan gelen oyun resimlerini yükler ve tuvale çizer
   --------------------------------------------
   Klasik <script>, tek global. Hub modülleri de iframe oyunları da kullanır (iframe'de ../../js/oyun-gorsel.js).
   Önce tablo yüklenir: js/gorsel/<oyun>.js (üretilen dosya; tools/blender/oyunlar/paketle.py).

     const G = OyunGorsel.ac('cevap-kosusu', { once: ['kosucu', 'yol_cayir'] });
     await G.hazir;                       // `once` listesindekiler indi (liste yoksa hepsi); indirilemezse reddeder
     G.ciz(ctx, 'kos_3', x, y, olcek);    // (x, y) parçanın dayanak noktası (çoğunda ayak); henüz inmediyse false
     G.resim('yol_cayir')                 // tek dosya olan parçanın <img>'i ya da null
     OyunGorsel.yol('ortak', 'yildiz')    // <img src> adresi (ortak ikonlar)
   Resim adresleri `?s=<surum>` taşır: resim değişince önbellek kendiliğinden kırılır.
   ============================================ */
'use strict';

window.OyunGorsel = (function () {
    var KOK = new URL('../assets/images/oyun/', document.currentScript.src).href;

    function yol(oyun, ad) {
        var t = (window.OYUN_GORSEL || {})[oyun];
        return KOK + oyun + '/' + ad + '.webp' + (t ? '?s=' + t.surum : '');
    }

    // Resimler ilk kareden sonra istenir. Safari, sayfa yüklenirken istenen resimler inene dek hiçbir şey çizmez:
    // yavaş ağda çocuk saniyelerce boş ekran görür, düğmeye basamaz. Gizli sekmede kare gelmez, orada beklenmez.
    // `load` ilk kareden önce gelebilir, bu yüzden ona bakılmaz; kare hiç gelmezse 1,5 saniye sonra yine istenir.
    var cizildi = document.hidden || document.readyState === 'complete', sira = [];
    function iste(r, adres) { if (cizildi) r.src = adres; else sira.push([r, adres]); }
    function sirayiAc() { cizildi = true; sira.splice(0).forEach(function (s) { s[0].src = s[1]; }); }
    if (!cizildi) {
        requestAnimationFrame(function () { requestAnimationFrame(sirayiAc); });
        document.addEventListener('visibilitychange', sirayiAc, { once: true });
        setTimeout(sirayiAc, 1500);
    }

    function ac(oyun, ayar) {
        var T = window.OYUN_GORSEL[oyun];
        var resimler = {}, sozler = {}, bekle = {};

        function yukle(ad) {
            if (!sozler[ad]) {
                sozler[ad] = new Promise(function (tamam, hata) {
                    var r = new Image();
                    r.onload = function () {
                        // decode: ilk çizimde takılma olmasın (hata verirse resim yine de kullanılabilir)
                        var bitti = function () { resimler[ad] = r; tamam(r); };
                        if (r.decode) r.decode().then(bitti, bitti); else bitti();
                    };
                    r.onerror = function () { delete sozler[ad]; hata(new Error('Resim yüklenemedi: ' + oyun + '/' + ad)); };
                    iste(r, yol(oyun, ad));
                });
            }
            return sozler[ad];
        }

        // k: ölçek (1 = çizim pikseli başına 1 tuval birimi). ayar: { don (radyan), aynala, alfa, ex, ey (yassıltma) }
        function ciz(ctx, ad, x, y, k, a) {
            var p = T.kare[ad];
            if (!p) return false;
            var r = resimler[p[0]];
            if (!r) {
                // Her karede sorulur: inemeyen resim en çok 4 saniyede bir yeniden istenir (yoksa saniyede 60 istek gider)
                if (!(Date.now() < bekle[p[0]])) { bekle[p[0]] = Date.now() + 4000; yukle(p[0]).catch(function () {}); }
                return false;
            }
            if (!a) {
                ctx.drawImage(r, p[1], p[2], p[3], p[4], x + p[5] * k, y + p[6] * k, p[7] * k, p[8] * k);
                return true;
            }
            ctx.save();
            if (a.alfa !== undefined) ctx.globalAlpha *= a.alfa;
            ctx.translate(x, y);
            if (a.don) ctx.rotate(a.don);
            ctx.scale((a.aynala ? -1 : 1) * (a.ex || 1), a.ey || 1);
            ctx.drawImage(r, p[1], p[2], p[3], p[4], p[5] * k, p[6] * k, p[7] * k, p[8] * k);
            ctx.restore();
            return true;
        }

        // DOM oyunları için: parçayı kendi <canvas>'ına çizer (boy: css pikseli, uzun kenar)
        function oge(ad, boy, sinif) {
            var c = document.createElement('canvas'), p = T.kare[ad], k = boy / Math.max(p[7], p[8]), o = Math.min(2, window.devicePixelRatio || 1);
            c.width = Math.round(p[7] * k * o); c.height = Math.round(p[8] * k * o);
            c.style.width = p[7] * k + 'px'; c.style.height = p[8] * k + 'px';
            c.className = sinif || ''; c.setAttribute('aria-hidden', 'true');
            yukle(p[0]).then(function (r) { c.getContext('2d').drawImage(r, p[1], p[2], p[3], p[4], 0, 0, c.width, c.height); }, function () {});
            return c;
        }

        var liste = (ayar && ayar.once) || T.sayfalar.concat(Object.keys(T.tek));
        return {
            hazir: Promise.all(liste.map(yukle)),
            yukle: yukle,
            ciz: ciz,
            oge: oge,
            var: function (ad) { return !!T.kare[ad]; },
            olcu: function (ad) { var p = T.kare[ad]; return p ? { x: p[5], y: p[6], w: p[7], h: p[8] } : null; },
            resim: function (ad) { return resimler[ad] || null; },
        };
    }

    // iframe sayfalarındaki resimler: <img data-ikon="yildiz"> (ortak) ya da <img data-gorsel="cevap-kosusu/zip">
    function doldur(kok) {
        (kok || document).querySelectorAll('img[data-ikon], img[data-gorsel]').forEach(function (r) {
            var p = r.dataset.ikon ? ['ortak', r.dataset.ikon] : r.dataset.gorsel.split('/');
            r.draggable = false;
            iste(r, yol(p[0], p[1]));
        });
    }
    doldur();

    return { ac: ac, yol: yol, doldur: doldur };
})();
