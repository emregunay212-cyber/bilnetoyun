/* Zindan Okçusu yaratık sayfası (canavarlar.html): her yaratığı oyundaki karesiyle oynatır. */
'use strict';
/* global OyunGorsel */
(() => {
    const LISTE = {
        kucuk: [
            ['fare', 'Fare', 'Zıp’ın peşinden koşar.'], ['yarasa', 'Yarasa', 'Sürüyle uçar.'],
            ['hayalet', 'Hayalet', 'Uzaktan top atar.'], ['kaplumbaga', 'Kaplumbağa', 'Yavaştır ama dayanıklıdır.'],
            ['kirpi', 'Kirpi', 'Hızlanıp atılır.'], ['jole', 'Jöle', 'İkiye bölünür.'],
            ['mantar', 'Mantar', 'Giderken toplar saçar.'], ['cicek', 'Çiçek perisi', 'Arkadaşlarının canını doldurur.'],
        ],
        buyuk: [
            ['yilan', 'Kral Yılan', 'Yosun Mağarası’nda yaşar.'], ['golem', 'Kar Devi', 'Buz Zindanı’nda yaşar.'],
            ['ejderha', 'Ejderha', 'Lav Çukuru’nda yaşar.'], ['baykus', 'Büyücü Baykuş', 'Gölge Tapınağı’nda yaşar.'],
        ],
    };
    const G = OyunGorsel.ac('zindan-okcusu', { once: ['yaratik1', 'yaratik2', 'yilan', 'golem', 'ejderha', 'baykus'] });
    const tuvaller = [];
    for (const [bolum, liste] of Object.entries(LISTE)) {
        for (const [ad, isim, soz] of liste) {
            const kart = document.createElement('div'), tuval = document.createElement('canvas');
            const b = document.createElement('b'), s = document.createElement('span');
            kart.className = 'y'; tuval.width = 420; tuval.height = 260; b.textContent = isim; s.textContent = soz;
            kart.append(tuval, b, s);
            document.getElementById(bolum).append(kart);
            tuvaller.push([ad, tuval.getContext('2d')]);
        }
    }
    const durgun = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function ciz(t) {
        for (const [ad, c] of tuvaller) {
            const o = G.olcu(ad + '_on_0');
            if (!o) continue;
            c.clearRect(0, 0, 420, 260);
            const k = Math.min(220 / o.h, 360 / o.w);
            G.ciz(c, ad + '_on_' + (durgun ? 0 : Math.floor(t / 130) % 6), 210 - (o.x + o.w / 2) * k, 240 - (o.y + o.h) * k, k);
        }
        if (!durgun) requestAnimationFrame(ciz);
    }
    G.hazir.then(() => requestAnimationFrame(ciz), () => {});
})();
