/* ============================================
   Çizim parçası — yöneticinin bir çizimden ayırdığı küçük resim, DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Parça: { en, boy, px: ['#rrggbb' | null, …] }. Kaydı çizimle aynı biçimdedir (plan "Veri"), yalnız tek kare ve her boy 1-64:
     { ad, grup, en, boy, p: 'ff0000,…', k: '3.0,5.1' } → RTDB cizimParcalari/<id>
   "Hepsini indir" dosyası (cocuk-damgalar.json): [{ id, ad, grup, en, boy, p, k }] → damga üreticisi tools/tuval-damga/cocuk/ altından okur.
   ============================================ */
/* global module, require */
(function (kok) {
    'use strict';

    const node = typeof module !== 'undefined' && module.exports;
    const motor = () => (node ? require('./games/tuval-motor') : kok.TuvalMotor);
    const AD_EN_COK = 40;
    // Kimlikler damga listesinin grupları (plan/tuval.md "Grup kimlikleri"); database.rules.json aynı listeyi denetler
    const GRUPLAR = [
        ['yuz', 'Yüzler'], ['parca', 'Yüz parçaları'], ['zip', 'Zıp ve arkadaşları'], ['hayvan', 'Hayvanlar'], ['yiyecek', 'Yiyecekler'], ['doga', 'Doğa ve hava'], ['tasit', 'Taşıtlar'],
        ['esya', 'Oyuncak ve eşya'], ['giyim', 'Giyim'], ['sekil', 'Şekiller'], ['kisi', 'Kişiler'], ['karo', 'Zemin kareleri'], ['harf', 'Harf ve sayılar'],
    ];

    /** Çizimin bir karesinden dikdörtgen keser; dışarı taşan kısım kâğıda sığdırılır. Alan yoksa null */
    function kes(kare, en, boy, d) {
        const x0 = Math.max(0, d.x), y0 = Math.max(0, d.y), x1 = Math.min(en, d.x + d.en), y1 = Math.min(boy, d.y + d.boy);
        if (!(x1 > x0 && y1 > y0)) return null;
        const px = [];
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px.push(kare[y * en + x]);
        return { en: x1 - x0, boy: y1 - y0, px };
    }

    /** Kenarda en çok görülen rengi, kenardan başlayıp bitişik olduğu her yerde siler (resmin içindeki aynı renk kalır) */
    function disiniSil(p) {
        const kenar = [], say = new Map();
        for (let y = 0; y < p.boy; y++) for (let x = 0; x < p.en; x++) if (!x || !y || x === p.en - 1 || y === p.boy - 1) kenar.push(y * p.en + x);
        for (const i of kenar) if (p.px[i]) say.set(p.px[i], (say.get(p.px[i]) || 0) + 1);
        if (!say.size) return p;
        const renk = [...say].sort((a, b) => b[1] - a[1])[0][0], px = p.px.slice(), yigin = kenar.filter((i) => px[i] === renk);
        while (yigin.length) {
            const i = yigin.pop();
            if (px[i] !== renk) continue;
            px[i] = null;
            const x = i % p.en;
            if (x) yigin.push(i - 1);
            if (x < p.en - 1) yigin.push(i + 1);
            if (i >= p.en) yigin.push(i - p.en);
            if (i < px.length - p.en) yigin.push(i + p.en);
        }
        return { en: p.en, boy: p.boy, px };
    }

    /** Çevredeki boş satır ve sütunları atar; hiç dolu kare yoksa null */
    function kirp(p) {
        let a = p.en, b = -1, u = p.boy, d = -1;
        p.px.forEach((r, i) => { if (r) { const x = i % p.en, y = Math.floor(i / p.en); a = Math.min(a, x); b = Math.max(b, x); u = Math.min(u, y); d = Math.max(d, y); } });
        return b < 0 ? null : kes(p.px, p.en, p.boy, { x: a, y: u, en: b - a + 1, boy: d - u + 1 });
    }

    /** Parça → { en, boy, p, k } */
    function yaz(p) {
        const renkler = [], s = [];
        for (let i = 0; i < p.px.length;) {
            let a = i, c = 0;
            while (a < p.px.length && p.px[a] === p.px[i]) a++;
            if (p.px[i]) { const r = p.px[i].slice(1); c = renkler.indexOf(r) + 1 || renkler.push(r); }
            s.push((a - i).toString(36) + '.' + c.toString(36));
            i = a;
        }
        return { en: p.en, boy: p.boy, p: renkler.join(','), k: s.join(',') };
    }
    /** Kayıt → parça; bozuksa null, hiç fırlatmaz */
    function oku(o) {
        const c = o && typeof o === 'object' ? motor().duzOku({ v: 1, hiz: 0, en: o.en, boy: o.boy, p: o.p, k: o.k }, 1) : null;
        return c && c.kareler.length === 1 ? { en: c.en, boy: c.boy, px: c.kareler[0] } : null;
    }

    const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
    /** "Şapkalı Balık" → cocuk-sapkali-balik-k3f9 (son dört harf rastgele: aynı ad ikinci kez eskisini ezmesin) */
    function kimlik(ad, rastgele) {
        const s = String(ad).toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (h) => HARF[h]).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');
        const r = Math.floor((rastgele || Math.random)() * 1679616).toString(36).padStart(4, '0');
        return ['cocuk', s, r].filter(Boolean).join('-');
    }

    /** RTDB'deki { <id>: kayıt } → indirilecek liste (bozuk olan atlanır; grup, sonra ad sırası) */
    function disari(hepsi) {
        const sira = GRUPLAR.map((g) => g[0]);
        return Object.keys(hepsi || {}).filter((id) => oku(hepsi[id]))
            .map((id) => { const o = hepsi[id]; return { id, ad: String(o.ad), grup: String(o.grup), en: o.en, boy: o.boy, p: o.p, k: o.k }; })
            .sort((a, b) => sira.indexOf(a.grup) - sira.indexOf(b.grup) || a.ad.localeCompare(b.ad, 'tr') || (a.id < b.id ? -1 : 1));
    }

    const api = { AD_EN_COK, GRUPLAR, kes, disiniSil, kirp, yaz, oku, kimlik, disari };
    if (node) module.exports = api;
    else kok.CizimParca = api;
})(typeof window !== 'undefined' ? window : globalThis);
