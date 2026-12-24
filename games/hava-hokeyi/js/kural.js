/* ============================================
   Hava Hokeyi — kurallar ve içerik (DOM'suz): rakipler, kupalar, Sektirme Okulu, maç saati, yıldız, sorular, kayıt
   --------------------------------------------
   Kayıt: havahokeyi_ilerleme = { v: 1, mac: { '1': 3 }, okul: { '1': 2 }, kupa: { '1': true }, yenilgi: { '4': 1 }, son: 'mac-5' }
   ============================================ */
/* global module, require */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur(require('./motor.js'));
    else kok.HokeyKural = kur(kok.HokeyMotor);
})(typeof self !== 'undefined' ? self : this, function (M) {
    'use strict';
    const S = M.S, ANAHTAR = 'havahokeyi_ilerleme';

    /* ---------- rakipler ve kupalar. iye: "…'nın" (ekler tablodan, üretilmez) ---------- */
    const HAYVAN = {
        panda: { ad: 'Panda', iye: 'Panda’nın' }, tavsan: { ad: 'Tavşan', iye: 'Tavşan’ın' }, top: { ad: 'Top', iye: 'Top’un' }, kedi: { ad: 'Kedi', iye: 'Kedi’nin' },
        penguen: { ad: 'Penguen', iye: 'Penguen’in' }, kaplumbaga: { ad: 'Kaplumbağa', iye: 'Kaplumbağa’nın' }, baykus: { ad: 'Baykuş', iye: 'Baykuş’un' },
    };
    const MAC = [null,
        ['panda', 'Panda uykucu, kalesi kocaman!'], ['tavsan', 'Tavşan aceleci: vurmadan önce bak.'], ['top', 'Top seninle yarışmaya geldi!'],
        ['kedi', 'Kedi meraklı, diskin peşinden koşar.'], ['penguen', 'Penguen dikkatli: duvardan sektir!'], ['top', 'Top çok çalışmış, hazır ol!'],
        ['kaplumbaga', 'Kaplumbağa sabırlı: hızlı oyna.'], ['baykus', 'Baykuş usta: köşelere bak.'], ['top', 'Büyük final: Top!'],
    ].map((x, i) => x && Object.assign({ no: i, tur: x[0], soz: x[1], kupa: Math.ceil(i / 3), sira: (i - 1) % 3 + 1 }, HAYVAN[x[0]]));
    const KUPA = [null, { no: 1, ad: 'Teneffüs Kupası', zor: 'Kolay', renk: 'bronz', mac: [1, 2, 3] }, { no: 2, ad: 'Sınıf Kupası', zor: 'Orta', renk: 'gumus', mac: [4, 5, 6] }, { no: 3, ad: 'Okul Kupası', zor: 'Zor', renk: 'altin', mac: [7, 8, 9] }];

    /* ---------- Sektirme Okulu: disk yeri, dubalar, kale genişliği, duvarda vurulacak yer (4. denemeden sonra parlar) ---------- */
    const OKUL = [null,
        { soz: 'Diski karşı kaleye it!', disk: [240, 540], engel: [], kale: 220, sekme: 0 },
        { soz: 'Boş kalan köşeye nişan al.', disk: [240, 540], engel: [[195, 150], [240, 150]], kale: 240, sekme: 0 },
        { soz: 'Duvara vur, disk kaleye dönsün.', disk: [240, 540], engel: [[170, 210], [240, 210], [310, 210]], kale: 240, sekme: 1 },
        { soz: 'Bu kez yalnız bir yol açık.', disk: [330, 560], engel: [[204, 210], [270, 210], [336, 210], [402, 210]], kale: 240, sekme: 1 },
        { soz: 'Uzaktan sektir.', disk: [200, 580], engel: [[60, 330], [126, 330], [192, 330], [258, 330]], kale: 220, sekme: 1 },
        { soz: 'Dar kapıdan geçir!', disk: [240, 600], engel: [[110, 300], [175, 300], [240, 300], [305, 300], [240, 130]], kale: 220, sekme: 1 },
    ].map((o, i) => o && Object.assign(o, { no: i, engel: o.engel.map(([x, y]) => ({ x, y, r: S.DUBA })) }));

    /** Bir görevin masası: rakip yok. */
    const okulMasa = (no) => { const o = OKUL[no], m = M.yeni({ yok: true, kale: [S.KALE, o.kale], engel: o.engel }); M.diskKoy(m, o.disk[0], o.disk[1]); return m; };
    /** Görevde gol olan en geniş açı aralığının ortası (derece; 0 karşıya, + sağa) — ipucu yeri bununla bulunur. */
    function okulCozum(no) {
        const m = okulMasa(no), P = [];
        for (let a = -75; a <= 75; a += 0.5) {
            const r = a * Math.PI / 180, y = M.yol(m, 10 * Math.sin(r), -10 * Math.cos(r), 2);
            if (y.gol !== 0 || y.sek.length !== OKUL[no].sekme) continue;
            const q = P[P.length - 1];
            if (q && a - q.b <= 0.51) q.b = a; else P.push({ a, b: a });
        }
        return P.sort((p, q) => (q.b - q.a) - (p.b - p.a)).map((p) => ({ aci: (p.a + p.b) / 2, genis: p.b - p.a }));
    }

    /* ---------- sıra: Okul 1-3 → Teneffüs → Okul 4-6 → Sınıf → Okul Kupası ---------- */
    const SIRA = ['okul-1', 'okul-2', 'okul-3', 'mac-1', 'mac-2', 'mac-3', 'okul-4', 'okul-5', 'okul-6', 'mac-4', 'mac-5', 'mac-6', 'mac-7', 'mac-8', 'mac-9'];
    const ayir = (d) => { const p = String(d).split('-'); return { tur: p[0], no: +p[1] }; };
    const yildizi = (k, d) => { const a = ayir(d); return (k[a.tur] || {})[a.no] || 0; };
    /** Sıradaki durak: hiç geçilmemiş ilk durak; hepsi geçildiyse üç yıldızı eksik ilk durak; o da yoksa final. */
    const siradaki = (k) => SIRA.find((d) => !yildizi(k, d)) || SIRA.find((d) => yildizi(k, d) < 3) || 'mac-9';
    function sozu(d) {
        const a = ayir(d);
        return a.tur === 'okul' ? 'Sektirme Okulu, ' + a.no + '. görev' : KUPA[MAC[a.no].kupa].ad + ', ' + MAC[a.no].sira + '. maç: ' + MAC[a.no].ad;
    }

    /* ---------- maç: ilk 3 gol ya da 2 dakika; eşitse altın gol: kaleler 5 sn'de bir 20 birim genişler (en çok 300),
       10 saniyeden sonra disk de hızlanır (m.enAz): hep kalesinde duran çocuğun maçı da biter ---------- */
    const HEDEF = 3, SURE = 120 * 60, HEDEF_AG = 7, HIZLAN = 10 * 60;
    function macKur(o) { return Object.assign({ sk: [0, 0], n: 0, hedef: HEDEF, sure: SURE, altin: false, bitti: false, kale: [S.KALE, S.KALE], sektirme: false }, o); }
    /** Oyun sürerken her adım çağrılır. Dönen: 'altin' (altın gol başladı), 'hizli' (disk hızlanmaya başladı), 'bitti' ya da ''. */
    function macAdim(k, m) {
        k.n++;
        if (!k.sure || k.n < k.sure) return '';
        if (k.sk[0] !== k.sk[1]) { k.bitti = true; return 'bitti'; }
        const e = Math.min(300, S.KALE + 20 * Math.floor((k.n - k.sure) / 300));
        m.kale = [Math.max(k.kale[0], e), Math.max(k.kale[1], e)];
        if (k.altin) { const u = k.n - k.sure - HIZLAN; if (u >= 0) m.enAz = Math.min(8, u * 0.3 / 60); return u === 0 ? 'hizli' : ''; }
        k.altin = true;
        return 'altin';
    }
    /** Golü yazar. Dönen: maç bitti mi. */
    function golYaz(k, atan, m) {
        k.sk[atan]++;
        if (atan === 0 && m.sonVuran === 0 && m.sekme > 0) k.sektirme = true;
        if (k.sk[atan] >= k.hedef || k.altin) k.bitti = true;
        return k.bitti;
    }
    const kalanSn = (k) => Math.max(0, Math.ceil((k.sure - k.n) / 60));

    /* ---------- yıldız ve puan ---------- */
    const GOREV = ['Maçı kazan', 'En çok 1 gol ye', 'Bir golü duvardan sektir'];
    /** Yenilen çocuğa tek öğüt; her yenilgide sıradaki söylenir. */
    const OGUT = ['Duvardan sektir: disk boş köşeyi bulur.', 'Vurduktan sonra kalenin önüne dön.', 'Disk sana gelince bekle, sonra hızla it.'];
    const ogut = (kez) => OGUT[Math.max(0, (kez || 1) - 1) % OGUT.length];
    /** Üç ayrı görev: [kazandı, en çok 1 gol yedi, sektirme golü]. */
    const gorevler = (k) => { const kaz = k.sk[0] > k.sk[1]; return [kaz && k.bitti, kaz && k.sk[1] <= 1, !!k.sektirme]; };
    const macYildiz = (k) => (k.sk[0] > k.sk[1] ? gorevler(k).filter(Boolean).length : 0);
    const okulYildiz = (deneme) => (deneme <= 2 ? 3 : deneme <= 5 ? 2 : 1);
    const macPuan = (ilk, yildiz) => (ilk ? 200 + 50 * (yildiz - 1) : 100);

    /* ---------- maç arası sorular ---------- */
    const HARF = ['A', 'B', 'C'], tam = (r, a, b) => a + Math.floor(r() * (b - a + 1));
    const karis = (r, d) => { d = d.slice(); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
    const TURLER = [null, ['yansima', 'gol'], ['yansima', 'nisan', 'gol'], ['nisan', 'gol', 'aci']];

    function yansima(r) {
        const t = tam(r, 25, 65), yon = r() < 0.5 ? -1 : 1, d = karis(r, ['dogru', 'geri', 'dik']);
        return { tur: 'yansima', metin: 'Disk duvara çarpınca hangi yoldan gider?', sik: HARF.slice(), dogru: d.indexOf('dogru'), ders: 'Disk hangi açıyla çarparsa o açıyla döner.', resim: { t, yon, yol: d.map((x) => (x === 'dogru' ? t : x === 'geri' ? -t : 0)) } };
    }
    /** Duvardaki üç noktadan yalnız biri diski kaleye döndürür: üçü de motorla oynanır. */
    function nisanYolu(q, y) {
        const m = M.yeni({ yok: true });
        M.diskKoy(m, q.x, q.y);
        const dx = (q.yan ? S.W - M.L : M.L) - q.x, dy = y - q.y, u = Math.hypot(dx, dy);
        return M.yol(m, 11 * dx / u, 11 * dy / u, 1);
    }
    const nisanGol = (q, y) => { const s = nisanYolu(q, y); return s.gol === 0 && s.sek.length === 1; };
    function nisan(r) {
        const dogru = tam(r, 0, 2);      // önce seçilir: masa buna göre aranır, doğru yer eşit dağılır
        for (;;) {
            const q = { x: tam(r, 150, 330), y: tam(r, 500, 640), yan: r() < 0.5 ? 1 : 0 }, G = [];
            for (let y = 60; y <= q.y - 50; y += 6) if (nisanGol(q, y)) G.push(y);
            if (G.length < 5 || G[G.length - 1] - G[0] !== (G.length - 1) * 6) continue;
            const c = Math.round((G[0] + G[G.length - 1]) / 2), ara = tam(r, 78, 108), P = [0, 1, 2].map((i) => c + (dogru - i) * ara);      // A diske en yakın olan
            if (P[2] < 84 || P[0] > q.y - 30) continue;
            if (P.some((y, i) => [-10, 0, 10].some((e) => nisanGol(q, y + e) !== (i === dogru)))) continue;
            return { tur: 'nisan', metin: 'Kaleye girsin: duvarın neresine vurmalı?', sik: HARF.slice(), dogru, ders: HARF[dogru] + ' noktasından seken disk kaleye girer.', resim: Object.assign(q, { nokta: P }) };
        }
    }
    const SAYI = { 2: 'İki', 3: 'Üç', 4: 'Dört', 5: 'Beş' };
    /** Doğru sayının yanına iki farklı, pozitif çeldirici koyar. */
    function sayiSik(r, c, aday) {
        const A = [];
        for (const a of karis(r, aday).concat([c + 1, c + 2, c + 3])) if (a > 0 && a !== c && !A.includes(a) && A.length < 2) A.push(a);
        const d = karis(r, [c, ...A]);
        return { sik: d.map(String), dogru: d.indexOf(c) };
    }
    function gol(r, kupa) {
        let c, metin, ders, aday;
        if (kupa === 1) { const h = tam(r, 5, 10), a = tam(r, 1, h - 1); c = h - a; metin = `Maç ${h} golde bitiyor. Zıp ${a} gol attı. Kaç gol daha atmalı?`; ders = `${h} − ${a} = ${c}`; aday = [c - 1, c + 1, c + 2, a]; }
        else if (kupa === 2) { const a = tam(r, 2, 5), b = tam(r, 2, 6); c = a * b; metin = `Zıp ${a} maç oynadı. Her maçta ${b} gol attı. Toplam kaç gol?`; ders = `${a} × ${b} = ${c}`; aday = [a + b, c - b, c + b, c + 1, c - 1]; }
        else { const b = tam(r, 2, 5), s = tam(r, 2, 9); c = s; metin = `Zıp ${b * s} vuruş yaptı. ${SAYI[b]} vuruştan biri gol oldu. Kaç gol?`; ders = `${b * s} ÷ ${b} = ${c}`; aday = [c - 1, c + 1, c + 2, b * s - b]; }
        return Object.assign({ tur: 'gol', metin, ders, resim: null, no: kupa }, sayiSik(r, c, aday));
    }
    const ACI = ['Dar', 'Dik', 'Geniş'], ACI_DERS = ['Dar açı, dik açıdan küçüktür.', 'Dik açı, kâğıdın köşesi gibidir.', 'Geniş açı, dik açıdan büyüktür.'];
    function aci(r) {
        const i = tam(r, 0, 2), d = karis(r, ACI);
        return { tur: 'aci', metin: 'Bu hangi açı?', sik: d, dogru: d.indexOf(ACI[i]), ders: ACI_DERS[i], resim: { t: i === 0 ? tam(r, 25, 70) : i === 1 ? 90 : tam(r, 110, 155), don: tam(r, 0, 11) * 30 } };
    }
    const URET = { yansima, nisan, gol, aci };
    /** Kupanın sorusu; aynı kupada önceki sorunun türü (once) tekrar edilmez. */
    function soru(kupa, once, r) { r = r || Math.random; const T = TURLER[kupa].filter((t) => t !== once); return URET[T[Math.floor(r() * T.length)]](r, kupa); }

    /* ---------- kayıt ---------- */
    const EN_YENILGI = 5;      // yardım kademesi (js/rakip.js YARDIM)
    function oku(yazi) {
        const k = { v: 1, mac: {}, okul: {}, kupa: {}, yenilgi: {}, son: '' };
        let h = null;
        try { h = JSON.parse(yazi || 'null'); } catch (e) { /* bozuk kayıt: baştan */ }
        if (!h || h.v !== 1) return k;
        const al = (ad, enNo, enCok) => { const x = h[ad]; if (x && typeof x === 'object') for (let i = 1; i <= enNo; i++) { const s = Math.floor(+x[i]); if (s > 0) k[ad][i] = Math.min(enCok, s); } };
        al('mac', 9, 3); al('okul', 6, 3); al('yenilgi', 9, EN_YENILGI);
        if (h.kupa && typeof h.kupa === 'object') for (let i = 1; i <= 3; i++) if (h.kupa[i]) k.kupa[i] = true;
        if (SIRA.includes(h.son)) k.son = h.son;
        return k;
    }
    const kupaTamam = (k, no) => KUPA[no].mac.every((i) => k.mac[i] > 0);

    /** Ekranda görünecek ad: boşsa "Rakip"; 12 harften uzunsa kısalır (emoji ortadan bölünmez). */
    function adKisalt(ad) { const h = Array.from(String(ad || '').trim() || 'Rakip'); return h.length > 12 ? h.slice(0, 11).join('').trim() + '…' : h.join(''); }

    return { ANAHTAR, HAYVAN, MAC, KUPA, OKUL, SIRA, HEDEF, SURE, HEDEF_AG, GOREV, EN_YENILGI, ogut, TURLER, URET, okulMasa, okulCozum, ayir, yildizi, siradaki, sozu, macKur, macAdim, golYaz, kalanSn, gorevler, macYildiz, okulYildiz, macPuan, soru, nisanYolu, oku, kupaTamam, adKisalt };
});
