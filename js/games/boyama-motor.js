/* ============================================
   BOYAMA — kural kodu (DOM yok; tarayıcıda window.BoyamaMotor, Node'da require)
   --------------------------------------------
   Resim listesi, 14 kalem, resim dosyasını çözme (bölge ve çizgi yolları), "dokunulan yer hangi bölge", boya / geri al / baştan,
   kayıt biçimi, kâğıt ve kalem kutusunun ekrana yerleşimi, galeri ızgarası. Çizim ve dokunma: js/games/boyama.js
   Resim dosyaları (assets/images/oyun/boyama/r/<ad>.json) Blender'dan üretilir: tools/blender/oyunlar/boyama-harita.py
   Birim: çerçeve pikseli, 1080 × 960. Asıl resim ortadaki 720 × 720 karedir; geniş kâğıtta yanlar, uzun kâğıtta üst ve alt da görünür.
   ============================================ */
'use strict';

/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.BoyamaMotor = kur();
})(typeof window !== 'undefined' ? window : this, function () {
    const CW = 1080, CH = 960, ASIL = { x: 180, y: 140, b: 720 };

    // no: kayıttaki yıldızın yeri (0-9 oyunun eski on resmiyle aynı sırada; DEĞİŞMEZ) · hareket: bitince nasıl canlanır
    const RESIM = [
        ['gunes', 'Güneş', 4, 1, 'don'], ['cicek', 'Çiçek', 1, 1, 'salla'], ['balik', 'Balık', 6, 1, 'yuz'], ['agac', 'Ağaç', 5, 1, 'salla'],
        ['ordek', 'Ördek', 10, 1, 'yuz'], ['yildiz', 'Yıldız', 7, 1, 'don'], ['dondurma', 'Dondurma', 11, 1, 'zipla'], ['kardan', 'Kardan adam', 12, 1, 'zipla'],
        ['kelebek', 'Kelebek', 2, 2, 'cirp'], ['araba', 'Araba', 3, 2, 'sur'], ['kedi', 'Kedi', 8, 2, 'zipla'], ['ev', 'Ev', 0, 2, 'zipla'],
        ['gokkusagi', 'Gökkuşağı', 9, 2, 'yuz'], ['tekne', 'Tekne', 14, 2, 'dalga'], ['roket', 'Roket', 13, 2, 'uc'], ['zip', 'Sincap Zıp', 15, 2, 'zipla'],
        ['tren', 'Tren', 16, 3, 'sur'], ['pasta', 'Pasta', 17, 3, 'zipla'], ['sato', 'Şato', 18, 3, 'zipla'], ['deniz', 'Deniz altı', 19, 3, 'yuz'],
    ].map(([ad, isim, no, zor, hareket]) => ({ ad, isim, no, zor, hareket }));

    // koyu renkler çizgiden ayrılsın diye saf siyah yok
    const KALEM = [
        ['Kırmızı', '#EE4B3C'], ['Turuncu', '#FB9130'], ['Sarı', '#FFD640'], ['Açık yeşil', '#9BD65A'], ['Yeşil', '#36A65B'], ['Açık mavi', '#86D2F5'], ['Mavi', '#3D7DE0'],
        ['Mor', '#A268D6'], ['Pembe', '#FF9AC1'], ['Krem', '#FFDDB8'], ['Kahverengi', '#B0733F'], ['Gri', '#AAB2BD'], ['Siyah', '#56525F'], ['Beyaz', '#FFFFFF'],
    ].map(([ad, renk]) => ({ ad, renk }));
    const SILGI = 0;                                                  // kalem numarası 1..14; 0 = boyasız (silgi)

    // yanıt cümlesinde geçen bölge adları (klavye ve ekran okuyucu için)
    const BOLGE_AD = {
        gok: 'Gökyüzü', cim: 'Çimen', bulut: 'Bulut', bulut1: 'Soldaki bulut', bulut2: 'Sağdaki bulut', gunes: 'Güneş', isin: 'Güneş ışınları', su: 'Su', kum: 'Kum', kuyruk: 'Kuyruk', yuzgec: 'Yüzgeçler',
        govde: 'Gövde', yosun: 'Yosun', yaprak: 'Yapraklar', tac1: 'Taç yaprakları', tac2: 'Öbür taç yaprakları', orta: 'Çiçeğin ortası', ay: 'Ay', yildiz: 'Yıldız', bardak: 'Bardak', minik: 'Küçük yıldızlar', tac: 'Ağacın yaprakları',
        elma: 'Elmalar', gaga: 'Gaga', kanat: 'Kanat', fon: 'Arka taraf', masa: 'Masa', kulah: 'Külah', top1: 'Alttaki top', top2: 'Üstteki top', kiraz: 'Kiraz',
        kar: 'Kar', atki: 'Atkı', sapka: 'Şapka', kurdele: 'Kurdele', burun: 'Burun', baca: 'Baca', duvar: 'Duvar', cati: 'Çatı', kapi: 'Kapı', pencere: 'Pencere', yol: 'Yol', cali: 'Çalılar', duman: 'Duman',
        ustkanat: 'Üst kanatlar', altkanat: 'Alt kanatlar', ustbenek: 'Üst benekler', altbenek: 'Alt benekler', bas: 'Baş', cicek: 'Çiçekler', gobek: 'Çiçeklerin ortası', kabin: 'Kabin', cam: 'Cam', tampon: 'Tampon',
        far: 'Far', teker: 'Tekerlekler', jant: 'Jantlar', zemin: 'Zemin', hali: 'Halı', karin: 'Karın', kulak: 'Kulakların içi', tasma: 'Tasma', can: 'Çan', agizlik: 'Ağız çevresi', yumak: 'Yumak',
        serit: 'Şerit', serit1: 'Birinci şerit', serit2: 'İkinci şerit', serit3: 'Üçüncü şerit', serit4: 'Dördüncü şerit', serit5: 'Beşinci şerit', gezegen: 'Gezegen', alev: 'Alev', alevic: 'Alevin içi', halka: 'Halka',
        deniz: 'Deniz', dalga: 'Dalga', direk: 'Direk', yelken1: 'Büyük yelken', yelken2: 'Küçük yelken', bayrak: 'Bayrak', ayak: 'Ayaklar', palamut: 'Palamut', palamutsap: 'Palamudun şapkası', mantar: 'Mantar', mantarsap: 'Mantarın sapı',
        tepe: 'Tepeler', ray: 'Raylar', kabincati: 'Kabinin çatısı', kazan: 'Lokomotifin önü', bilezik: 'Lokomotifin kuşağı', vagon: 'Vagon', ayi: 'Ayı', tavsan: 'Tavşan',
        flama1: 'Flamalar', flama2: 'Öbür flamalar', balon1: 'Soldaki balon', balon2: 'Sağdaki balon', tabak: 'Tabak', kat1: 'Alt kat', kat2: 'Orta kat', kat3: 'Üst kat', krema1: 'Alt krema', krema2: 'Orta krema', krema3: 'Üst krema',
        cilek: 'Çilekler', mum: 'Mumlar', ortakule: 'Ortadaki kule', ortacati: 'Ortadaki çatı', solkule: 'Soldaki kule', sagkule: 'Sağdaki kule', solcati: 'Soldaki çatı', sagcati: 'Sağdaki çatı',
        mercan: 'Mercan', denizyildizi: 'Deniz yıldızı', kabuk: 'Deniz kabuğu', kaplumbaga: 'Kaplumbağa', kabuk2: 'Kaplumbağanın kabuğu', desen: 'Kabuğun ortası', balik1: 'Sağdaki balık', balik1y: 'Sağdaki balığın yüzgeçleri', balik2: 'Soldaki balık', balik2y: 'Soldaki balığın yüzgeçleri',
    };

    // ---------------------------------------------------------------- resim dosyasını çözme
    /** "x y dx dy …" (yarım piksel) → [x0, y0, x1, y1, …] */
    function noktalar(m) {
        const q = m.split(' '), c = new Float32Array(q.length);
        let x = 0, y = 0;
        for (let i = 0; i < q.length; i += 2) { x += +q[i]; y += +q[i + 1]; c[i] = x / 2; c[i + 1] = y / 2; }
        return c;
    }
    function halkaKur(Z, no) {                                        // zincir numaraları → tek kapalı halka
        const c = [];
        no.forEach((k) => { const z = Z[Math.abs(k) - 1], n = z.length / 2; for (let i = 0; i < n - 1; i++) { const j = k > 0 ? i : n - 1 - i; c.push(z[2 * j], z[2 * j + 1]); } });
        return c;
    }
    function kutuBul(H) {
        const k = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
        H.forEach((P) => { for (let i = 0; i < P.length; i += 2) { k.x0 = Math.min(k.x0, P[i]); k.x1 = Math.max(k.x1, P[i]); k.y0 = Math.min(k.y0, P[i + 1]); k.y1 = Math.max(k.y1, P[i + 1]); } });
        return k;
    }
    function coz(J) {
        const Z = J.c.map(noktalar), T = J.t.split('').map(Number);
        const bolge = J.b.map((b, i) => {
            const H = b.y.map((y) => halkaKur(Z, y));
            return { i, ad: b.a, isim: BOLGE_AD[b.a] || b.a, on: !!b.o, orta: { x: b.n[0], y: b.n[1], r: b.n[2] }, parca: [b.n].concat(b.p || []).map((n) => ({ x: n[0], y: n[1], r: n[2] })), halka: H, kutu: kutuBul(H) };
        });
        const kapali = (L) => (L || []).map(noktalar);
        const katman = (K) => {                                       // canlanan resmin arkası ya da yalnız kahraman
            const Zk = K.c.map(noktalar), degen = new Set();
            K.b.forEach((b) => { if (b.u) b.y.forEach((y) => y.forEach((k) => degen.add(Math.abs(k) - 1))); });
            return { bolge: K.b.map((b) => ({ i: b.i, ust: !!b.u, halka: b.y.map((y) => halkaKur(Zk, y)) })), cizgi: Zk.map((P, i) => ({ t: +K.t[i], P, ust: degen.has(i) })) };
        };
        const R = { bolge, cizgi: Z.map((P, i) => ({ t: T[i], P })), murekkep: kapali(J.m), parilti: kapali(J.k), murekkep0: kapali(J.m0), parilti0: kapali(J.k0), arka: J.z ? katman(J.z) : null, on: J.s ? katman(J.s) : null };
        // ön parçaya değen çizgiler (canlanırken onunla birlikte oynar)
        const degen = new Set();
        J.b.forEach((b) => { if (b.o) b.y.forEach((y) => y.forEach((k) => degen.add(Math.abs(k) - 1))); });
        R.cizgi.forEach((c, i) => { c.on = degen.has(i) || c.t === 4; });
        if (R.arka && !R.on) R.on = { bolge: bolge.filter((b) => b.on), cizgi: R.cizgi.filter((c) => c.on) };
        return R;
    }

    /** Kırık çizgi → köşeleri yumuşak yol (Path2D / SVG yazısı) */
    function yol(P, kapali) {
        const n = P.length / 2, c = [], f = (v) => Math.round(v * 100) / 100;
        if (n < 2) return '';
        const kose = (a, b, d) => {                                   // b köşesinin a tarafındaki başlangıcı
            const dx = P[2 * a] - P[2 * b], dy = P[2 * a + 1] - P[2 * b + 1], u = Math.hypot(dx, dy) || 1, t = Math.min(0.5, d / u);
            return f(P[2 * b] + dx * t) + ' ' + f(P[2 * b + 1] + dy * t);
        };
        const nok = (i) => f(P[2 * i]) + ' ' + f(P[2 * i + 1]);
        if (kapali) {
            const m = P[0] === P[2 * n - 2] && P[1] === P[2 * n - 1] ? n - 1 : n;
            for (let i = 0; i < m; i++) { const o = (i + m - 1) % m, s = (i + 1) % m; c.push((i ? 'L' : 'M') + kose(o, i, 9) + 'Q' + nok(i) + ' ' + kose(s, i, 9)); }
            return c.join('') + 'Z';
        }
        c.push('M' + nok(0));
        for (let i = 1; i < n - 1; i++) c.push('L' + kose(i - 1, i, 9) + 'Q' + nok(i) + ' ' + kose(i + 1, i, 9));
        c.push('L' + nok(n - 1));
        return c.join('');
    }

    // ---------------------------------------------------------------- dokunulan yer hangi bölge
    function halkada(P, x, y) {
        let ic = false;
        for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
            const yi = P[i + 1], yj = P[j + 1];
            if ((yi > y) !== (yj > y) && x < (P[j] - P[i]) * (y - yi) / (yj - yi) + P[i]) ic = !ic;
        }
        return ic;
    }
    function icinde(b, x, y) {
        const k = b.kutu; if (x < k.x0 || x > k.x1 || y < k.y0 || y > k.y1) return false;
        let ic = false;
        b.halka.forEach((P) => { if (halkada(P, x, y)) ic = !ic; });
        return ic;
    }
    /** Noktanın bölge sınırına uzaklığı (çerçeve pikseli); içindeyse 0. */
    function uzaklik(b, x, y) {
        if (icinde(b, x, y)) return 0;
        let en = 1e9;
        b.halka.forEach((P) => {
            for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
                const ax = P[j], ay = P[j + 1], dx = P[i] - ax, dy = P[i + 1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
                en = Math.min(en, Math.hypot(ax + dx * t - x, ay + dy * t - y));
            }
        });
        return en;
    }
    function bul(R, x, y) {
        x = Math.max(0.5, Math.min(CW - 0.5, x)); y = Math.max(0.5, Math.min(CH - 0.5, y));
        const b = R.bolge.find((q) => icinde(q, x, y));
        if (b) return b.i;
        let en = 0, u = 1e9;                                          // tam sınır çizgisinde
        R.bolge.forEach((q) => { const d = uzaklik(q, x, y); if (d < u) { u = d; en = q.i; } });
        return en;
    }
    /** Parmağın değdiği bölge. s: ekranda bir çerçeve pikseli kaç px. Küçük parçaların dokunma yeri en az 40 px'tir.
        Boyalara BAKMAZ: aynı yere kaç kez dokunulursa dokunulsun aynı bölge gelir, komşu boyanmaz. */
    function sec(R, x, y, s) {
        const i = bul(R, x, y), b = R.bolge[i];
        let en = null, u = 1e9;
        if (b.orta.r * s >= 20) R.bolge.forEach((q) => q.parca.forEach((p) => {
            const r = p.r * s, d = Math.hypot(p.x - x, p.y - y) * s;
            if (q.i !== i && r < 20 && d < 20 && d < u) { u = d; en = q.i; }
        }));
        return en === null ? i : en;
    }
    /** Kaydırırken: parmak bölgenin iyice içindeyse o bölge, sınıra yakınsa -1 (kenardan taşan parmak komşuyu boyamaz). */
    function icerde(R, x, y, s) {
        const i = bul(R, x, y), r = 9 / s;
        for (let k = 0; k < 8; k++) if (bul(R, x + r * Math.cos(k * Math.PI / 4), y + r * Math.sin(k * Math.PI / 4)) !== i) return -1;
        return i;
    }

    // ---------------------------------------------------------------- boya, geri al, baştan. O: { R, c: [kalem no], gecmis }
    function ac(R, renkler) {
        const c = R.bolge.map((b) => { const v = renkler && renkler[b.ad]; return Number.isInteger(v) && v > 0 && v <= KALEM.length ? v : 0; });
        return { R, c, gecmis: [] };
    }
    const dolu = (O) => O.c.filter(Boolean).length;
    const bitti = (O) => O.c.every(Boolean);
    const kalan = (O) => O.R.bolge.filter((b) => !O.c[b.i]);
    /** Yeni vuruş (parmağın basıp kalkması): geri al bir vuruşu birden geri alır. */
    function vurus(O) { const son = O.gecmis[O.gecmis.length - 1]; if (!son || son.length) O.gecmis.push([]); if (O.gecmis.length > 200) O.gecmis.shift(); }
    function boya(O, i, kalem) {
        if (!O.R.bolge[i] || O.c[i] === kalem) return false;
        if (!O.gecmis.length) vurus(O);
        O.gecmis[O.gecmis.length - 1].push([i, O.c[i]]);
        O.c[i] = kalem;
        return true;
    }
    function geriAl(O) {
        while (O.gecmis.length && !O.gecmis[O.gecmis.length - 1].length) O.gecmis.pop();
        const v = O.gecmis.pop();
        if (!v) return [];
        const eski = O.c.slice();
        v.reverse().forEach(([i, k]) => { O.c[i] = k; });
        return O.c.map((k, i) => i).filter((i) => O.c[i] !== eski[i]);
    }
    const geriVar = (O) => O.gecmis.some((v) => v.length);
    /** Bütün boyayı kaldırır; bu da tek vuruştur, geri alınır. */
    function bastan(O) { vurus(O); let n = 0; O.c.forEach((k, i) => { if (k && boya(O, i, SILGI)) n++; }); return n; }
    function renkler(O) { const c = {}; O.R.bolge.forEach((b) => { if (O.c[b.i]) c[b.ad] = O.c[b.i]; }); return c; }

    // ---------------------------------------------------------------- kayıt: { v: 1, r: { ev: { cati: 1 } }, b: ['ev'] }  (yalnız bu cihazda)
    function kayitCoz(ham) {
        const K = { v: 1, r: {}, b: [] };
        let q = null;
        try { q = typeof ham === 'string' ? JSON.parse(ham) : ham; } catch (e) { return K; }
        if (!q || typeof q !== 'object') return K;
        RESIM.forEach((r) => {
            const c = q.r && typeof q.r === 'object' && Object.prototype.hasOwnProperty.call(q.r, r.ad) ? q.r[r.ad] : null, s = {};
            if (c && typeof c === 'object') for (const k in c) if (Object.prototype.hasOwnProperty.call(BOLGE_AD, k) && Number.isInteger(c[k]) && c[k] > 0 && c[k] <= KALEM.length) s[k] = c[k];
            if (Object.keys(s).length) K.r[r.ad] = s;
            if (Array.isArray(q.b) && q.b.includes(r.ad)) K.b.push(r.ad);
        });
        return K;
    }
    /** Yıldız satırı 10'luktur: eski on resim kendi sırasında, yeni on resim aynı sıraları paylaşır. */
    const bolum = (r) => r.no % 10 + 1;
    /** yildiz(bölüm) > 0 olan eski resimler de bitmiştir (oyunun ilk hâlinden gelen kayıt), yeni resmin yıldızı değilse. */
    function bitmis(K, yildiz) {
        const s = new Set(K.b);
        RESIM.forEach((r) => { if (r.no < 10 && !s.has(r.ad) && yildiz(bolum(r)) > 0 && !RESIM.some((q) => q.no === r.no + 10 && K.b.includes(q.ad))) s.add(r.ad); });
        return s;
    }
    /** Sıradaki resim: listede sonrakinden başlayıp ilk bitmemiş olan; hepsi bittiyse null. */
    function siradaki(ad, bitenler) {
        const i = RESIM.findIndex((r) => r.ad === ad);
        for (let k = 1; k <= RESIM.length; k++) { const r = RESIM[(i + k) % RESIM.length]; if (!bitenler.has(r.ad)) return r; }
        return null;
    }

    // ---------------------------------------------------------------- yerleşim
    // resimlerin en üstteki küçük bölgelerinin ortası (asıl kareye göre): köşe düğmeleri bunlara binmez; tests/boyama-motor.mjs yirmi resmi de denetler
    const USTTE = [[35, 87], [155, 69], [267, 63], [401, 33], [577, 91], [599, 131], [605, 151]];
    const EN = CW / ASIL.b, BOY = ASIL.b / CH;                        // kâğıdın en geniş ve en dar oranı (en / boy)
    const N_KALEM = KALEM.length + 1;                                 // + silgi

    /** Masa: kâğıt, kalem kutusu, düğmeler. E × Y: oyun alanı. Kalemlerin HEPSİ görünür; kâğıt olabildiğince büyüktür. */
    function yerlesim(E, Y) {
        const ara = Math.round(Math.max(4, Math.min(16, Math.min(E, Y) * 0.018))), g = Math.max(3, Math.min(10, Math.round(ara * 0.6))), pay = Math.max(4, Math.round(ara * 0.8)), KA = 56;
        const arac = Math.round(Math.max(Math.min(E, Y) < 350 ? 56 : 64, Math.min(110, Math.min(E, Y) * 0.105)));
        let en = null;
        const dene = (L) => {
            if (L.kalem.w < KA - 0.01 || L.kalem.h < KA - 0.01 || L.kagit.h < 120 || L.kagit.w < L.kagit.h * BOY - 0.5) return;
            const q = L.kagit, P = pencere(q.w, q.h, L.yanArac ? 0 : L.arac.b), a = P.s * ASIL.b;
            const pu = 1.5 * q.w * q.h / (E * Y) + 0.9 * a * a / (E * Y) + 0.8 * Math.min(1, Math.min(L.kalem.w, L.kalem.h) / (0.125 * Math.min(E, Y))) + (L.yanArac ? 0.02 : 0) - (P.ortulu ? 0.3 : 0) - (!L.yanArac && 4 * L.arac.b + 28 > q.w * 0.9 ? 0.3 : 0) - 0.04 * (L.kalem.sut * L.kalem.sat - N_KALEM) / L.kalem.sut;
            if (!en || pu > en.pu) en = Object.assign(L, P, { pu });
        };
        for (let sut = 2; sut <= 8; sut++) {
            const sat = Math.ceil(N_KALEM / sut);
            // kutu sağda
            [arac + ara, 0].forEach((yan) => {
                const h = Y - 2 * ara, cEn = E - 3 * ara - yan, enBuyuk = h * EN;
                const kw = Math.max(KA, Math.min(Y * 0.17, (cEn - Math.min(enBuyuk, cEn) - 2 * pay + g) / sut - g)), kutuW = sut * (kw + g) - g + 2 * pay;
                const w = Math.min(enBuyuk, cEn - kutuW), kh = Math.min(kw * 1.75, (h - 2 * pay + g) / sat - g), kutuH = sat * (kh + g) - g + 2 * pay;
                if (w < h * BOY) return;
                const bos = Math.max(0, E - (yan + w + ara + kutuW + 2 * ara)) / 2, x0 = ara + bos;
                dene({ dik: false, yanArac: !!yan, arac: { b: arac, x: x0, y: ara, w: arac, h }, kagit: { x: x0 + yan, y: ara, w, h }, kutu: { x: x0 + yan + w + ara, y: ara + (h - kutuH) / 2, w: kutuW, h: kutuH }, kalem: { w: kw, h: kh, sut, sat, g, pay } });
            });
            // kutu altta
            const kw = Math.min((E - 2 * ara - 2 * pay + g) / sut - g, 120), kutuW = sut * (kw + g) - g + 2 * pay;
            const enAzKutu = sat * (KA + g) - g + 2 * pay, wT = E - 2 * ara, hT = Y - 3 * ara - enAzKutu;
            if (hT > 100) {
                let h = Math.min(hT, wT / BOY);
                const ister = Math.min(kw * 1.3, (Y - 3 * ara - Math.min(h, wT) - 2 * pay + g) / sat - g);
                [KA, 66, 78, Math.max(KA, ister)].forEach((kh) => {
                const kutuH = sat * (kh + g) - g + 2 * pay;
                h = Math.min(Y - 3 * ara - kutuH, wT / BOY);
                const artan = Math.max(0, Y - 3 * ara - kutuH - h) / 2, b = Math.min(arac, 72);
                [0, b + ara].forEach((yan) => {                       // yan: düğmeler kâğıdın solunda (basık dar pencere)
                    const w = Math.min(wT - yan, h * EN), x0 = (E - w - yan) / 2; if (yan && h < 3 * b + 20) return;
                    dene({ dik: true, yanArac: !!yan, arac: { b, x: x0, y: ara + artan, w: yan ? b : w, h: yan ? h : 0 }, kagit: { x: x0 + yan, y: ara + artan, w, h }, kutu: { x: (E - kutuW) / 2, y: Y - ara - artan - kutuH, w: kutuW, h: kutuH }, kalem: { w: kw, h: kh, sut, sat, g, pay } });
                });
                });
            }
        }
        if (!en) return null;
        Object.assign(en, { E, Y, ara });
        return en;
    }
    /** w × h kâğıtta çerçevenin görünen parçası: s ölçek, (ox, oy) çerçevenin kâğıttaki sol üst köşesi (px). Fazla boy önce göğe gider.
        b: kâğıdın üst köşelerindeki düğmelerin boyu (px; solda bir, sağda iki). Resim onların altına giriyorsa biraz küçülüp aşağı iner; ortulu: yine de altta kalan var. */
    function pencere(w, h, b) {
        const enBuyuk = Math.max(Math.min(w / ASIL.b, h / (ASIL.b + 14)), w / CW, h / CH), enAz = Math.max(w / CW, h / CH, enBuyuk * 0.84);
        const kur = (s) => { const gh = h / s, ust = Math.max(0, ASIL.y + ASIL.b - gh); return { s, ox: -(CW - w / s) / 2 * s, oy: -Math.min(ust, CH - gh) * s }; };
        const dugmede = (P) => ([x, y]) => { const X = (ASIL.x + x) * P.s + P.ox; return (ASIL.y + y) * P.s + P.oy < b + 14 && (X < b + 14 || X > w - 2 * b - 24); };
        const altta = (P) => !!b && ((ASIL.y * P.s + P.oy < b * 0.6 && ASIL.x * P.s + P.ox < b * 1.4) || USTTE.some(dugmede(P)));
        let P = kur(enBuyuk);
        for (let s = enBuyuk; altta(P) && s > enAz; ) { s = Math.max(enAz, s * 0.98); P = kur(s); }
        return Object.assign(P, { ortulu: altta(P) });
    }

    /** "Sıradaki resim" düğmesinin kâğıttaki yeri (px). Hiçbir bölgenin ortasını örtmez: düğme açıkken de her yer boyanabilir. Sağ kenarda, aşağıdan yukarı en az örten yer;
        büyük düğme sığmazsa küçülür, sağ kenar doluysa kare düğme içeri kayar. kucuk: boyamayı sürdüren çocuk, kare düğme; ona yer yoksa null (galeri düğmesi yeter). */
    function siraYeri(R, Y, kucuk) {
        const q = Y.kagit, b = Y.arac.b, ust = Y.yanArac ? 8 : b + 16, ad = Math.max(6, Math.sqrt(q.w * q.h / 1600)), N = [], tum = R.bolge.map(() => 0);
        for (let x = ad / 2; x < q.w; x += ad) for (let y = ad / 2; y < q.h; y += ad) { const i = bul(R, (x - Y.ox) / Y.s, (y - Y.oy) / Y.s); N.push([x, y, i]); tum[i]++; }
        const orta = R.bolge.map((z) => [z.orta.x * Y.s + Y.ox, z.orta.y * Y.s + Y.oy]), on = R.bolge.map((z) => (z.on ? 1 : 0)), onTum = tum.reduce((t, n, i) => t + n * on[i], 0) || 1;
        const dene = (w, h, iceri) => {
            const x0 = q.w - w - 8, y0 = q.h - h - 12; let en = { x: x0, y: y0, w, h, ortada: 1, pu: 1e9 };
            for (let x = x0; x >= (iceri ? 8 : x0); x -= 10) for (let y = y0, D = N.filter((n) => n[0] > x && n[0] < x + w); y >= ust; y -= 6) {
                const say = R.bolge.map(() => 0); D.forEach((n) => { if (n[1] > y && n[1] < y + h + 4) say[n[2]]++; });
                // pay: en çok örtülen bölgenin örtülen payı · yuz: kahramanın örtülen payı (yeni biten resmin yüzü görünsün)
                const pay = Math.max(...say.map((s, i) => (tum[i] ? s / tum[i] : 0))), yuz = say.reduce((t, n, i) => t + n * on[i], 0) / onTum;
                const ortada = orta.filter((o) => o[0] > x - 6 && o[0] < x + w + 6 && o[1] > y - 6 && o[1] < y + h + 8).length;
                const pu = 10 * ortada + pay + 4 * yuz + 0.2 * (y0 - y) / q.h + 0.6 * (x0 - x) / q.w;
                if (pu < en.pu) en = { x, y, w, h, ortada, pay, yuz, pu };
            }
            return en;
        };
        const enAz = b + 8, tam = Math.max(enAz, Math.min(160, Math.min(q.w, q.h) * 0.25));
        if (!kucuk) for (const h of [tam, (tam + enAz) / 2, enAz]) { const en = dene(h * 1.32, h); if (!en.ortada && en.pay <= 0.25 && en.yuz <= 0.04) return en; }
        let en = dene(b, b); if (en.ortada) en = dene(b, b, true);
        return kucuk && en.ortada ? null : Object.assign(en, { kare: true });
    }

    /** Galeri: bütün resimler kaydırmadan sığar. Kart = kare kâğıt + (yer varsa) adı. */
    function galeri(E, Y, n) {
        const N = n || RESIM.length, ara = Math.max(4, Math.min(22, Math.round(Math.min(E, Y) * 0.02)));
        let en = null;
        [1, 0].forEach((bas) => {
            const B = bas ? Math.max(56, Math.min(92, Y * 0.105)) : 0;
            for (let sut = 2; sut <= 10; sut++) {
                const sat = Math.ceil(N / sut), kw = (E - ara) / sut - ara, kh = (Y - B - (bas ? 0 : ara)) / sat - ara;
                const yazi = Math.min(kw, kh) > 118 ? 30 : 0, b = Math.min(kw, kh - yazi, 300);
                if (b < 56) continue;
                const pu = b * (bas ? 1.09 : 1);
                const artan = Math.max(0, Y - B - (bas ? 0 : ara) - sat * (b + yazi + ara)), araY = ara + Math.min(b * 0.3, artan / (sat + 0.5)), araX = ara + Math.min(b * 0.3, Math.max(0, E - ara - sut * (b + ara)) / (sut + 1));     // boş yer kartların arasına dağılır
                if (!en || pu > en.pu) en = { pu, sut, sat, b, yazi, baslik: B, araX, araY, x: (E - sut * (b + araX) + araX) / 2, y: B + (bas ? 0 : ara) + Math.max(0, (Y - B - (bas ? 0 : ara) - sat * (b + yazi + araY)) / 2) };
            }
        });
        if (!en) return null;
        en.yer = Array.from({ length: N }, (_, i) => {
            const r = Math.floor(i / en.sut), sonSatir = r === en.sat - 1 ? (en.sat * en.sut - N) * (en.b + en.araX) / 2 : 0;
            return { x: en.x + (i % en.sut) * (en.b + en.araX) + sonSatir, y: en.y + r * (en.b + en.yazi + en.araY) };
        });
        return en;
    }

    return { CW, CH, ASIL, RESIM, KALEM, SILGI, BOLGE_AD, N_KALEM, coz, yol, bul, sec, icerde, icinde, uzaklik, ac, boya, vurus, geriAl, geriVar, bastan, dolu, bitti, kalan, renkler, kayitCoz, bolum, bitmis, siradaki, yerlesim, pencere, siraYeri, galeri };
});
