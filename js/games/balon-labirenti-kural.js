/* ============================================
   Balon Labirenti — kurallar (DOM yok, saf)
   --------------------------------------------
   Yıldız, kayıt, yardım kademesi, nişan önizlemesi, dik telefonda sahne kırpması. Modül
   (js/games/balon-labirenti.js) ile tarayıcısız test (tests/balon-labirenti-motor.mjs) aynı kodu kullanır.
   Kayıt: localStorage 'balonlabirenti_ilerleme' = { v:1, lab:{ 'b1-1':3, … }, son:'b3-2' }
     lab: labirent → en iyi yıldız (0 = "sonra çözeyim" ile geçildi) · son: kalınan labirent (geriye gitmez;
     yalnız 30 labirent bitince başa döner).
   ============================================ */
'use strict';

window.BALON_LABIRENTI_KURAL = (() => {
    const ANAHTAR = 'balonlabirenti_ilerleme';
    const BOLUMLER = ['Kova', 'Sekme', 'Baca', 'Kapı', 'Rüzgâr', 'Fırtına'];
    const SIRA = 5;                                   // bölüm başına labirent
    const TOPLAM = BOLUMLER.length * SIRA;
    const SONRA_ISKA = 6;                             // bu kadar ıskadan sonra "Bunu sonra çözeyim"

    const kimlik = (no) => 'b' + (Math.floor(no / SIRA) + 1) + '-' + (no % SIRA + 1);
    const no = (id) => { const m = /^b([1-6])-([1-5])$/.exec(id || ''); return m ? (m[1] - 1) * SIRA + (m[2] - 1) : -1; };

    // Klavyenin başlangıç nişanı: 30 labirentin hiçbirini çözmez (motor testi denetler) — çözmek için nişan almak gerekir
    // Fırlatıcı sağdaysa sola bakar: aynadaki görüntüsü
    const sagda = (m) => m.baslangic.x > 400;
    const basNisan = (m) => ({ aci: sagda(m) ? 105 : 75, kuvvet: 25 });

    // ---- Açının dili (yalnız gösterim; atış ve kayıtlı çözümler 0-359° kalır) ----
    // Yatayın üstü "açı 53°", altı "aşağı 53°": sayı her zaman yataydan ölçülür, 1° ile "aşağı 1°" komşudur
    const aciYaz = (a) => (a <= 180 ? 'açı ' + a + '°' : 'aşağı ' + (360 - a) + '°');
    // Açıölçer yayının süpürdüğü derece (tuval yönü: artı = saat yönü = aşağı); hep kısa yoldan
    const yaySupurme = (a) => (a === 0 ? 0 : a <= 180 ? -a : 360 - a);

    // ---- Yıldız ----
    const yildiz = (atis) => (atis <= 2 ? 3 : atis <= 5 ? 2 : 1);
    function bolumYildizi(il, bolum) {
        let t = 0;
        for (let i = 1; i <= SIRA; i++) t += il.lab['b' + bolum + '-' + i] || 0;
        return Math.min(3, Math.max(1, Math.ceil(t / SIRA)));
    }
    // Son labirenti çözülen ya da "sonra"ya bırakılan bölüm bitmiştir
    const bolumBittiMi = (il, bolum) => il.lab['b' + bolum + '-' + SIRA] !== undefined;

    // ---- Kayıt ----
    const bos = () => ({ v: 1, lab: {}, son: null });
    // Bozuk ya da eski kayıt oyunu düşürmesin: yalnız bilinen labirentler ve 0-3 yıldız alınır
    function oku(metin) {
        const il = bos();
        let h = null;
        try { h = JSON.parse(metin || 'null'); } catch (e) { return il; }
        if (!h || typeof h !== 'object') return il;
        for (const k of Object.keys(h.lab && typeof h.lab === 'object' ? h.lab : {})) {
            const y = h.lab[k];
            if (no(k) >= 0 && Number.isInteger(y) && y >= 0 && y <= 3) il.lab[k] = y;
        }
        if (no(h.son) >= 0) il.son = h.son;
        return il;
    }
    function isaretle(il, id, y) { il.lab[id] = Math.max(il.lab[id] || 0, y); }
    function ilerlet(il, id) { if (no(id) > no(il.son)) il.son = id; }
    // Eski sürümde oynamış çocuk: bu kayıt yok ama hub'da bölüm yıldızı var. hub: yıldızı olan en ileri bölüm (0-6)
    function hubdan(il, hub) {
        if (hub > 0 && il.son === null && !Object.keys(il.lab).length) il.son = kimlik(hub < BOLUMLER.length ? hub * SIRA : 0);
    }
    // Haritada açık olan en ileri labirent (0-29)
    function ulasilan(il, hub) {
        let n = Math.max(0, no(il.son), (hub || 0) * SIRA);
        for (const k of Object.keys(il.lab)) n = Math.max(n, no(k) + 1);
        return Math.min(TOPLAM - 1, n);
    }
    // Açılış: kayıt yoksa baştan; 1. bölümde kalındıysa sessizce oradan; ilerideyse "Devam et" kartı
    function acilis(il) {
        const n = no(il.son);
        if (n <= 0) return { tur: 'bas', sira: 0 };
        if (n < SIRA) return { tur: 'surdur', sira: n };
        return { tur: 'kart', bolum: Math.floor(n / SIRA) + 1, sira: n % SIRA };
    }

    // ---- Yardım: 2 ıska → yolun başı · 4 ıska → ilk sekmesi de · 6 ıska → bir de "sonra çözeyim" düğmesi ----
    const kademe = (iska) => (iska >= SONRA_ISKA ? 3 : iska >= 4 ? 2 : iska >= 2 ? 1 : 0);

    // Atışın yolu: duvarları, kapakları ve havayı bilir. ilkSekme: ilk çarpmadan sonra `pay` saniye daha gider,
    // değilse çarptığı yerde biter. Nokta aralığı `ara` px.
    function yol(F, m, atis, o) {
        const st = F.createShot(m, atis), cik = [[st.x, st.y]];
        let bitis = o.sure, x = st.x, y = st.y, carpti = false;
        while (st.t < bitis && !st.sonuc) {
            F.tick(st, m, false);
            if (!carpti && st.olaylar.some((e) => e.tip === 'carpma')) {
                carpti = true;
                cik.push([st.x, st.y]);
                x = st.x; y = st.y;
                if (!o.ilkSekme) break;
                bitis = st.t + o.pay;
            }
            if (Math.hypot(st.x - x, st.y - y) >= o.ara) { cik.push([st.x, st.y]); x = st.x; y = st.y; }
        }
        return cik;
    }
    // Nişan önizlemesi bölüm ilerledikçe kısalır; 1. bölümde ilk sekmeyi de gösterir
    const ONIZLEME = [1.5, 0.95, 0.8, 0.7, 0.6, 0.5];
    function onizleme(F, m, atis) {
        return yol(F, m, atis, { sure: ONIZLEME[m.bolum - 1], ilkSekme: m.bolum === 1, pay: 0.35, ara: 17 });
    }
    function ipucuYolu(F, m, k) {
        return k >= 2 ? yol(F, m, m.cozum, { sure: 2.5, ilkSekme: true, pay: 0.45, ara: 12 })
            : yol(F, m, m.cozum, { sure: 0.5, ara: 12 });
    }

    // ---- Dik telefonda sahne: labirentin kullandığı genişlik (atışlar kısa kenarda büyük görünsün) ----
    function kameraKutusu(m) {
        let a = m.baslangic.x - 74, b = m.baslangic.x + 74;
        const kat = (x0, x1) => { a = Math.min(a, x0); b = Math.max(b, x1); };
        for (const d of m.duvarlar) kat(d.x - 10, d.x + d.w + 10);
        for (const p of m.hareketli || []) kat(Math.min(p.x, p.hedef.x) - 10, Math.max(p.x, p.hedef.x) + p.w + 10);
        for (const z of m.hava || []) kat(z.x - 10, z.x + z.w + 10);
        for (const t of m.balonlar) kat(t.x - 34, t.x + 34);
        // Çok dar labirent sahneyi dikleştirip yastığı küçültmesin: en az 620 birim görünür
        const pay = Math.max(0, (620 - (b - a)) / 2), sol = Math.min(Math.max(0, a - pay), 800 - Math.min(800, b - a + 2 * pay));
        return pay ? { x0: sol, x1: sol + 620 } : { x0: Math.max(0, a), x1: Math.min(800, b) };
    }

    // ---- Kareli kâğıttaki kurşun kalem eskizi: labirentin en boş yerine (320×220'lik çizim, ölçek k) ----
    function eskizYeri(m) {
        const engel = m.duvarlar.concat(m.hava || []).map((d) => [d.x, d.y, d.x + d.w, d.y + d.h]);
        for (const p of m.hareketli || []) engel.push([Math.min(p.x, p.hedef.x), Math.min(p.y, p.hedef.y), Math.max(p.x, p.hedef.x) + p.w, Math.max(p.y, p.hedef.y) + p.h]);
        for (const t of m.balonlar) engel.push([t.x - 24, t.y - 28, t.x + 24, t.y + 34]);
        engel.push([m.baslangic.x - 62, m.baslangic.y - 62, m.baslangic.x + 62, m.baslangic.y + 62]);
        for (const k of [1, 0.85, 0.7, 0.58, 0.46]) {
            const w = 320 * k, h = 220 * k;
            let iyi = null;
            for (let y = 22; y + h < 420; y += 14) {
                for (let x = 24; x + w < 776; x += 16) {
                    if (engel.some((e) => x < e[2] + 14 && x + w > e[0] - 14 && y < e[3] + 14 && y + h > e[1] - 14)) continue;
                    const puan = Math.abs(x + w / 2 - 400) + Math.abs(y + h / 2 - 170) * 1.2;
                    if (!iyi || puan < iyi.puan) iyi = { x: x + w / 2, y: y + h / 2, k, puan };
                }
            }
            if (iyi) return { x: iyi.x, y: iyi.y, k: iyi.k };
        }
        return null;
    }

    // ---- "açı · kuvvet" kutusunun ortadan kayması (px): sahnenin üstünde, hiçbir balonu ve fırlatıcıyı örtmeyen en yakın yer ----
    // g: sahnenin yerleşimi (balon-labirenti-cizim.js yerlesim)
    function okumaBoyu(g) {                              // css/balon-labirenti.css .bl-okuma ve .bl-sonra boyları (en uzun yazıyla yarı genişlik + 4 px: Linux ve Android aynı yazıyı 1-2 px geniş çizer; alt kenar; ölçen test: spec "üst yazılar")
        if (g.duzen === 'dik') return g.w < 385 ? { yari: 87, alt: g.ustY + 52 } : { yari: 112, alt: g.ustY + 56 };
        return g.h < 420 ? { yari: 108, alt: g.ustY + 54 } : { yari: 141, alt: g.ustY + 74 };
    }
    function okumaYeri(m, g) {
        const { yari, alt } = okumaBoyu(g);
        const sol = g.duzen === 'dik' ? 0 : g.sahne.x, en = g.duzen === 'dik' ? g.w : g.sahne.w, orta = sol + en / 2;
        const engel = m.balonlar.map((b) => [b, 22]).concat([[m.baslangic, 44]])
            .map(([p, r]) => ({ x: g.ox + (p.x - g.x0) * g.s, y: g.oy + p.y * g.s, r: r * g.s }))
            .filter((p) => p.y - p.r < alt);
        const enCok = Math.max(0, en / 2 - yari - 4);
        for (let k = 0; k <= enCok; k += 4) for (const kay of [-k, k]) if (engel.every((p) => Math.abs(p.x - orta - kay) >= yari + p.r)) return kay || 0;
        return 0;
    }

    return { ANAHTAR, BOLUMLER, SIRA, TOPLAM, SONRA_ISKA, sagda, basNisan, aciYaz, yaySupurme, hubdan, kimlik, no, yildiz, bolumYildizi, bolumBittiMi, bos, oku, isaretle, ilerlet, ulasilan, acilis, kademe, onizleme, ipucuYolu, kameraKutusu, eskizYeri, okumaBoyu, okumaYeri };
})();
