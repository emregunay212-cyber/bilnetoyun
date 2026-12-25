/* ============================================
   HARF İPUCU (P3) — tahminin harf harf sonucu ve işareti; bütün kelime oyunlarında aynı biçim
   --------------------------------------------
   HarfIpucu.degerlendir(tahmin, gizli)   → harf başına 'yerinde' | 'baska' | 'yok'
        Çift harf: önce yerindekiler düşülür; kalan her gizli harf soldan sağa BİR "baska" verir, gerisi "yok".
        gizli BALIK, tahmin KAKAO → baska yerinde yok yok yok
   HarfIpucu.klavye([{ tahmin, sonuc }])  → { K: 'yerinde', A: 'baska' … } harf başına en iyisi (P1 `durumlar` bunu alır)
   HarfIpucu.isle(el, durum)              öğeye işareti koyar; durum null ise temizler
   HarfIpucu.anahtar(kap)                 işaretlerin anlamını yazan satırı kurar, öğeyi döndürür
   HarfIpucu.OKUNUS                       ekran okuyucunun söyleyeceği sözler

   Renk tek başına anlatmaz: yerinde = tik + dolu, baska = iki yana ok + kesik kenar, yok = işaretsiz, soluk, çökük.
   Renkler oyunun: --hi-yerinde, --hi-baska, --hi-yok ve her birinin -yazi'sı (css/harf-klavyesi.css başındaki nota bak).
   Kayıttaki g y x ve ağdaki green red değişmez; oyun kendi çevirir. Sıra: harf-ipucu.js, harf-klavyesi.js, sozcuk-bankasi.js, oyun.
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur();
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.HarfIpucu = M;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DEGER = { yok: 1, baska: 2, yerinde: 3 };
    const OKUNUS = { yerinde: 'yerinde', baska: 'başka yerde', yok: 'yok' };
    const ANAHTAR = [['yerinde', 'Yerinde'], ['baska', 'Başka yerde'], ['yok', 'Bu harf yok']];

    function degerlendir(tahmin, gizli) {
        const T = Array.from(tahmin), G = Array.from(gizli), kalan = new Map();
        G.forEach((h, i) => { if (h !== T[i]) kalan.set(h, (kalan.get(h) || 0) + 1); });
        return T.map((h, i) => {
            if (h === G[i]) return 'yerinde';
            const n = kalan.get(h) || 0;
            if (!n) return 'yok';
            kalan.set(h, n - 1);
            return 'baska';
        });
    }

    function klavye(tahminler) {
        const D = {};
        for (const { tahmin, sonuc } of tahminler || []) {
            Array.from(tahmin).forEach((h, i) => { if ((DEGER[sonuc[i]] || 0) > (DEGER[D[h]] || 0)) D[h] = sonuc[i]; });
        }
        return D;
    }

    function isle(el, durum) {
        if (!el) return;
        el.classList.remove('hi', 'hi-yerinde', 'hi-baska', 'hi-yok');
        if (DEGER[durum]) { el.classList.add('hi', 'hi-' + durum); el.dataset.durum = durum; }
        else delete el.dataset.durum;
    }

    function anahtar(kap) {
        const ul = document.createElement('ul');
        ul.className = 'hi-anahtar';
        for (const [durum, soz] of ANAHTAR) {
            const li = document.createElement('li'), ornek = document.createElement('span');
            ornek.className = 'hi-ornek';
            ornek.setAttribute('aria-hidden', 'true');
            isle(ornek, durum);
            li.append(ornek, soz);
            ul.append(li);
        }
        kap.append(ul);
        return ul;
    }

    return { degerlendir, klavye, isle, anahtar, OKUNUS };
});
