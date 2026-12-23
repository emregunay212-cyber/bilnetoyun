/* ============================================
   Kelime Canavarları motoru — kayıt, öğün, soru, büyüme, parti, albüm. DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Kayıt:  S = Motor.kayit(ham)                      eski kayıtlar aynen açılır: {counts, hybrids, solved, wrong} + bilgi
   Öğün:   O = Motor.ogunKur(S, kat, rnd, son)       6 kelime; tekrar yok, önce en az bilinen
           O = Motor.partiKur(S, hibrit, rnd)        iki kategoriden 10 karışık kelime
           Motor.soruKur(S, O, rnd)                  → O.soru = { id, bicim, secenek:[…], dogru } ya da null (bitti)
           Motor.cevap(S, O, i)                      → { dogru, ilk, puan }
   Bilgi:  S.bilgi[id]  yok = hiç görülmedi · 0 = tanıtıldı · n = ilk denemede n kez bilindi (yanlışta 1 azalır)
   ============================================ */
/* global module, require */
(function (kok) {
    'use strict';

    const D = typeof module !== 'undefined' && module.exports ? require('./kelimeler.js') : kok.Kelimeler;
    const ESIK = [5, 15, 35];                       // doğru sayısı → bebek, genç, büyük
    const EVRE_AD = ['yumurta', 'bebek', 'genç', 'büyük'];
    const OGUN = 6, YENI = 4, PARTI = 10;
    const TUR = {
        animals: { ad: 'Pati', oda: 'Hayvanlar', resim: 'pati' }, food: { ad: 'Lokma', oda: 'Yiyecekler', resim: 'lokma' },
        colors: { ad: 'Boyacık', oda: 'Renkler', resim: 'boyacik' }, school: { ad: 'Kalemcik', oda: 'Okul', resim: 'kalemcik' },
        nature: { ad: 'Filiz', oda: 'Doğa', resim: 'filiz' }, body: { ad: 'Zıpır', oda: 'Vücut', resim: 'zipir' },
    };
    const KATLAR = Object.keys(TUR);
    const ARKADAS = {
        'animals+food': { ad: 'Pamuk', resim: 'pamuk' }, 'animals+colors': { ad: 'Alaca', resim: 'alaca' }, 'animals+nature': { ad: 'Yosun', resim: 'yosun' },
        'food+school': { ad: 'Gofret', resim: 'gofret' }, 'colors+nature': { ad: 'Gonca', resim: 'gonca' }, 'school+body': { ad: 'Fikir', resim: 'fikir' },
    };
    const PARTILER = Object.keys(ARKADAS);

    const sayi = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
    function kayit(ham) {
        const h = ham && typeof ham === 'object' ? ham : {}, c = h.counts || {}, S = { counts: {}, hybrids: [], solved: sayi(h.solved), wrong: sayi(h.wrong), bilgi: {} };
        for (const k of KATLAR) S.counts[k] = sayi(c[k]);
        if (Array.isArray(h.hybrids)) S.hybrids = PARTILER.filter((p) => h.hybrids.includes(p));
        for (const id of Object.keys(h.bilgi || {})) if (D.KELIME[id] && Number.isFinite(h.bilgi[id])) S.bilgi[id] = Math.min(9, sayi(h.bilgi[id]));
        if (h.profesor) S.profesor = true;              // 24/24 penceresi bir kez açılır
        return S;
    }

    const evreSayi = (n) => ESIK.filter((e) => n >= e).length;
    const evre = (S, kat) => evreSayi(S.counts[kat]);
    /** Büyüme çubuğu: { evre, bas, hedef, oran }; büyükte oran 1 */
    function ilerleme(S, kat) {
        const n = S.counts[kat], e = evreSayi(n), bas = e ? ESIK[e - 1] : 0, hedef = ESIK[e] || null;
        return { evre: e, n, bas, hedef, oran: hedef ? (n - bas) / (hedef - bas) : 1 };
    }

    function karistir(a, rnd) {
        a = a.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }
    const yeniMi = (S, id) => S.bilgi[id] === undefined;

    /** Önce en az bilinenler; biraz önce sorulan (son) sona kalır; bilinen kelime varsa öğünde en çok YENI yeni kelime olur */
    function kelimeSec(S, havuz, adet, rnd, son) {
        const puan = (id) => (S.bilgi[id] || 0) + ((son || []).includes(id) ? 1.5 : 0);
        const L = karistir(havuz, rnd).sort((a, b) => puan(a) - puan(b));
        const yeni = L.filter((id) => yeniMi(S, id)), eski = L.filter((id) => !yeniMi(S, id));
        const y = Math.min(yeni.length, Math.max(YENI, adet - eski.length), adet);
        return karistir(yeni.slice(0, y).concat(eski.slice(0, adet - y)), rnd);
    }

    function ogunKur(S, kat, rnd, son) {
        const e = evre(S, kat), havuz = D.KAT[kat].filter((id) => e > 0 || D.KELIME[id].resimli);
        return { tur: 'ogun', kat, evre: e, kuyruk: kelimeSec(S, havuz, OGUN, rnd, son), toplam: OGUN, gecen: 0, dogru: 0, yanlis: 0, tekrar: [], tekrarda: false, soru: null };
    }

    function partiKur(S, hibrit, rnd) {
        const [a, b] = hibrit.split('+'), y = PARTI / 2;
        const sec = (k) => { const L = D.KAT[k], bil = L.filter((id) => S.bilgi[id] > 0); return karistir(bil, rnd).concat(karistir(L.filter((id) => !bil.includes(id)), rnd)).slice(0, y); };
        return { tur: 'parti', hibrit, kat: null, evre: 3, kuyruk: karistir(sec(a).concat(sec(b)), rnd), toplam: PARTI, gecen: 0, dogru: 0, yanlis: 0, tekrar: [], tekrarda: false, soru: null };
    }

    /** Sorunun biçimi: 'resim' İngilizce → resimler · 'yazi' resim → İngilizce kelimeler · 'ceviri' Türkçe → İngilizce · 'harf' eksik harf */
    function bicimSec(O, k, rnd) {
        if (O.tur === 'parti') return k.resimli ? ['resim', 'yazi', 'ceviri'][Math.floor(rnd() * 3)] : 'ceviri';
        if (O.evre === 0) return 'resim';
        if (O.evre === 1) return k.resimli ? 'yazi' : 'ceviri';
        if (O.evre === 2) return 'ceviri';
        return rnd() < 0.6 ? 'harf' : (k.resimli ? ['resim', 'yazi', 'ceviri'][Math.floor(rnd() * 3)] : 'ceviri');
    }

    const SESLI = 'aeiou', SESSIZ = 'bcdfghklmnprstwy';
    function harfSorusu(k, rnd) {
        const yer = [...k.en].map((h, i) => (/[a-z]/.test(h) && (i > 0 || k.en.length < 4) ? i : -1)).filter((i) => i >= 0);
        const i = yer[Math.floor(rnd() * yer.length)], h = k.en[i], havuz = [...(SESLI.includes(h) ? SESLI : SESSIZ)];
        const yasak = k.en === 'gray' ? ['e'] : [];       // grey de doğru yazım
        const c = karistir(havuz.filter((x) => x !== h && !yasak.includes(x)), rnd).slice(0, 3);
        return { delik: i, harf: h, secenek: karistir([h, ...c], rnd) };
    }

    function celdirici(k, adet, resimli, rnd) {
        const L = [];
        for (const id of karistir(D.KAT[k.kat], rnd)) {
            const x = D.KELIME[id];
            if (L.length === adet) break;
            if (id === k.id || (resimli && !x.resimli) || x.en === k.en || x.tr === k.tr || D.karisir(id, k.id) || L.some((y) => D.karisir(y, id))) continue;
            L.push(id);
        }
        return L;
    }

    function soruKur(S, O, rnd) {
        if (!O.kuyruk.length && O.tekrar.length) { O.kuyruk = O.tekrar; O.tekrar = []; O.tekrarda = true; }
        if (!O.kuyruk.length) return (O.soru = null);
        const id = O.kuyruk[0], k = D.KELIME[id], bicim = bicimSec(O, k, rnd), q = { id, bicim, yeni: yeniMi(S, id), deneme: 0, kapali: [] };
        if (bicim === 'harf') {
            const h = harfSorusu(k, rnd);
            q.delik = h.delik; q.secenek = h.secenek; q.dogru = h.secenek.indexOf(h.harf);
        } else {
            const adet = bicim === 'ceviri' ? 3 : 2;
            q.secenek = karistir([id, ...celdirici(k, adet, bicim === 'resim', rnd)], rnd);
            q.dogru = q.secenek.indexOf(id);
        }
        return (O.soru = q);
    }

    const tanitildi = (S, id) => { if (yeniMi(S, id)) S.bilgi[id] = 0; };

    function cevap(S, O, i) {
        const q = O.soru;
        if (!q || q.bitti || q.kapali.includes(i) || i < 0 || i >= q.secenek.length) return null;
        const k = D.KELIME[q.id];
        if (i !== q.dogru) {
            q.kapali.push(i);
            if (q.deneme++ === 0) { S.wrong++; O.yanlis++; S.bilgi[q.id] = Math.max(0, (S.bilgi[q.id] || 0) - 1); }
            return { dogru: false, ilk: q.deneme === 1, puan: 0 };
        }
        q.bitti = true;
        O.kuyruk.shift();
        const ilk = q.deneme === 0;
        if (ilk) {
            S.solved++; O.dogru++; O.gecen++;
            S.bilgi[q.id] = Math.min(9, (S.bilgi[q.id] || 0) + 1);
            if (O.tur === 'ogun') S.counts[k.kat]++;
        } else if (O.tur === 'parti' || !O.tekrarda) O.tekrar.push(q.id);     // öğünde bir kez, partide bilene kadar geri gelir
        else O.gecen++;
        return { dogru: true, ilk, puan: ilk && O.tur === 'ogun' ? 1 : 0 };
    }

    const hazir = (S, p) => p.split('+').every((k) => evre(S, k) === 3);
    /** Albüm: 6 × 3 evre + 6 arkadaş = 24 */
    function album(S) {
        const L = [];
        for (const k of KATLAR) for (let e = 1; e <= 3; e++) L.push({ id: k + e, ad: TUR[k].ad, alt: EVRE_AD[e], resim: TUR[k].resim + '_' + (e - 1), kat: k, var: evre(S, k) >= e });
        for (const p of PARTILER) L.push({ id: p, ad: ARKADAS[p].ad, alt: 'arkadaş', resim: ARKADAS[p].resim + '_2', parti: p, var: S.hybrids.includes(p) });
        return L;
    }
    const albumSayi = (S) => album(S).filter((a) => a.var).length;

    const M = { ESIK, EVRE_AD, OGUN, PARTI, TUR, KATLAR, ARKADAS, PARTILER, kayit, evre, evreSayi, ilerleme, ogunKur, partiKur, soruKur, tanitildi, cevap, hazir, album, albumSayi, yeniMi, karistir };
    if (typeof module !== 'undefined' && module.exports) module.exports = M;
    else kok.Motor = M;
})(typeof window !== 'undefined' ? window : globalThis);
