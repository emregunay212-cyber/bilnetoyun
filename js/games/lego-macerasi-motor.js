/* ============================================
   Vinç Ustası — kurallar (ekran yok, DOM yok; tests/lego-macerasi-motor.mjs bunu tarayıcısız dener)
   --------------------------------------------
   Alan: yan yana sütunlar. 'P' palet (parça alınır, konur), 'B' yapı yeri (yalnız planın sıradaki parçası konur, konan parça sabitlenir).
   Program: blok dizisi. Blok: { t: 'L' | 'R' | 'A' | 'B' } ya da { t: 'T', n: 2..5, ic: [bloklar] }   (sola, sağa, al, bırak, tekrarla)
     yaz('AT4(R)B') → program · metin(program) → 'AT4(R)B' · say(program) → dolu yuva sayısı (Tekrarla'nın kendisi 1)
     adimlar(program) → [{ t, yol: [blokNo, içNo?], tur }]          tekrarlar açılmış hâli
     basla(is) → durum · yap(durum, t) → { tamam, neden?, … }        tek adım (durumu değiştirir)
     yurut(is, program) → { tamam, adim, yol, neden, bilgi, durum }  hepsi
     enKisa(is, { tekrar }) → en kısa program                        tam arama
   ============================================ */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.VincMotor = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const EN_COK_TEKRAR = 5, PALET_BOY = 5, EN_COK_ADIM = 400;

    /* ---------- program yazımı ---------- */
    function yaz(s) {
        let i = 0;
        function dizi(ic) {
            const d = [];
            while (i < s.length) {
                const c = s[i++];
                if (c === ')') { if (!ic) throw new Error('fazla ) : ' + s); return d; }
                if (c === 'T') {
                    if (ic) throw new Error('iç içe tekrar yok: ' + s);
                    const n = +s[i++];
                    if (s[i++] !== '(' || !(n >= 2 && n <= EN_COK_TEKRAR)) throw new Error('bozuk tekrar: ' + s);
                    d.push({ t: 'T', n, ic: dizi(true) });
                } else if ('LRAB'.includes(c)) d.push({ t: c });
                else if (c !== ' ') throw new Error('bilinmeyen blok ' + c);
            }
            if (ic) throw new Error('kapanmamış tekrar: ' + s);
            return d;
        }
        return dizi(false);
    }
    const metin = (p) => p.map((b) => (b.t === 'T' ? 'T' + b.n + '(' + metin(b.ic) + ')' : b.t)).join('');
    const say = (p) => p.reduce((n, b) => n + 1 + (b.t === 'T' ? b.ic.length : 0), 0);

    function adimlar(p) {
        const d = [];
        p.forEach((b, i) => {
            if (b.t !== 'T') { d.push({ t: b.t, yol: [i], tur: 0 }); return; }
            for (let k = 0; k < b.n; k++) b.ic.forEach((c, j) => d.push({ t: c.t, yol: [i, j], tur: k + 1 }));
        });
        return d.slice(0, EN_COK_ADIM);
    }

    /* ---------- alan ---------- */
    function basla(is) {
        return {
            x: is.bas, kanca: null, sutun: is.sutun, plan: is.plan, tam: is.tam || is.plan, ilk: is.yigin.map((y) => y.length),
            yigin: is.yigin.map((y) => y.slice()),
        };
    }
    const kopya = (d) => ({ ...d, yigin: d.yigin.map((y) => y.slice()) });
    /** Yapıda boş kalan yer sayısı. */
    const eksik = (d) => d.plan.reduce((n, p, i) => n + (d.sutun[i] === 'B' ? p.length - d.yigin[i].length : 0), 0);

    /** Yapıda bu sütuna artık (ya da daha) parça konmaz: sütun ne durumda, eldeki parça başka yere uyuyor mu, uymuyorsa ne gerek. */
    function yerYok(d) {
        const gerek = d.sutun.map((s, i) => (s === 'B' ? d.plan[i][d.yigin[i].length] : null)).filter(Boolean), p = d.plan[d.x].length;
        return { tamam: false, neden: 'yer_yok', parca: d.kanca, yer: p > d.ilk[d.x] ? 'kondu' : d.tam[d.x].length > p ? 'sonra' : 'bitti', uyar: gerek.includes(d.kanca), gerek: [...new Set(gerek)] };
    }

    /** Tek adım. Olmayacak iş durumu bozmaz: { tamam: false, neden, … } döner. */
    function yap(d, t) {
        const y = d.yigin[d.x], yapi = d.sutun[d.x] === 'B';
        if (t === 'L' || t === 'R') {
            const n = d.x + (t === 'L' ? -1 : 1);
            if (n < 0) return { tamam: false, neden: 'sol_uc' };
            if (n >= d.sutun.length) return { tamam: false, neden: 'sag_uc' };
            d.x = n;
            return { tamam: true };
        }
        if (t === 'A') {
            if (d.kanca) return { tamam: false, neden: 'kanca_dolu', parca: d.kanca };
            if (yapi) return { tamam: false, neden: y.length ? 'sabit' : 'alinacak_yok' };
            if (!y.length) return { tamam: false, neden: 'alinacak_yok' };
            d.kanca = y.pop();
            return { tamam: true, parca: d.kanca, kat: y.length };
        }
        if (t === 'B') {
            if (!d.kanca) return { tamam: false, neden: 'kanca_bos' };
            if (yapi) {
                const beklenen = d.plan[d.x][y.length];
                if (!beklenen) return yerYok(d);
                if (beklenen !== d.kanca) return { tamam: false, neden: 'yanlis_parca', parca: d.kanca, beklenen };
            } else if (y.length >= PALET_BOY) return { tamam: false, neden: 'palet_dolu' };
            const parca = d.kanca;
            y.push(parca);
            d.kanca = null;
            return { tamam: true, parca, kat: y.length - 1, yapi };
        }
        return { tamam: false, neden: 'bilinmeyen' };
    }

    function yurut(is, program) {
        const d = basla(is), A = adimlar(program);
        for (let i = 0; i < A.length; i++) {
            const s = yap(d, A[i].t);
            if (!s.tamam) return { tamam: false, adim: i, yol: A[i].yol, neden: s.neden, bilgi: s, durum: d };
            if (!eksik(d)) return { tamam: true, adim: i + 1, yol: null, neden: null, bilgi: {}, durum: d };   // plan doldu: iş biter, artan blok yürümez
        }
        const e = eksik(d);
        if (!A.length) return { tamam: false, adim: 0, yol: null, neden: 'bos_program', bilgi: {}, durum: d };
        return { tamam: false, adim: A.length, yol: null, neden: d.kanca ? 'havada' : 'eksik', bilgi: { eksik: e, parca: d.kanca }, durum: d };
    }

    /* ---------- yıldız ---------- */
    const yildiz = (blok, hedef) => (blok <= hedef ? 3 : blok <= hedef + 2 ? 2 : 1);

    /* ---------- tam arama ---------- */
    const imza = (d) => d.x + '|' + (d.kanca || '') + '|' + d.yigin.map((y) => y.join(',')).join('/');

    /** Yalın bloklarla en kısa program (genişlik öncelikli). `en`: bundan uzunu aranmaz. */
    function duzArama(is, en, durumlar) {
        const b = basla(is), gor = new Map([[imza(b), null]]);
        let sira = [b];
        for (let n = 0; n <= en && sira.length; n++) {
            const yeni = [];
            for (const d of sira) {
                const k = imza(d);
                if (durumlar) durumlar.push(d);
                else if (!eksik(d)) {
                    let s = '', q = k;
                    while (gor.get(q)) { s = gor.get(q)[1] + s; q = gor.get(q)[0]; }
                    return s;
                }
                for (const t of 'LRAB') {
                    const c = kopya(d);
                    if (!yap(c, t).tamam) continue;
                    const q = imza(c);
                    if (gor.has(q)) continue;
                    gor.set(q, [k, t]);
                    yeni.push(c);
                }
            }
            sira = yeni;
        }
        return null;
    }

    /** Tekrarla da kullanılabiliyorsa en kısa program: durumlar üstünde maliyetli arama (blok 1, tekrar 1 + iç uzunluğu). */
    function tekrarliArama(is, en) {
        const b = basla(is), en_iyi = new Map([[imza(b), 0]]), gel = new Map([[imza(b), null]]);
        const kova = Array.from({ length: en + 1 }, () => []);
        kova[0].push(b);
        for (let m = 0; m <= en; m++) {
            for (const d of kova[m]) {
                const k = imza(d);
                if (en_iyi.get(k) !== m) continue;
                if (!eksik(d)) {
                    let s = '', q = k;
                    while (gel.get(q)) { s = gel.get(q)[1] + s; q = gel.get(q)[0]; }
                    return s;
                }
                const ekle = (c, ucret, ad) => {
                    if (m + ucret > en) return;
                    const q = imza(c);
                    if (en_iyi.has(q) && en_iyi.get(q) <= m + ucret) return;
                    en_iyi.set(q, m + ucret);
                    gel.set(q, [k, ad]);
                    kova[m + ucret].push(c);
                };
                for (const t of 'LRAB') { const c = kopya(d); if (yap(c, t).tamam) ekle(c, 1, t); }
                // iç diziler: ilk turu yürüyemeyen dizi uzatılmaz
                const dal = (c, s) => {
                    for (const t of 'LRAB') {
                        const e = kopya(c);
                        if (!yap(e, t).tamam) continue;
                        const u = s + t;
                        let son = e, olur = true;
                        for (let n = 2; n <= EN_COK_TEKRAR && olur; n++) {
                            son = kopya(son);
                            for (const h of u) if (!yap(son, h).tamam) { olur = false; break; }
                            if (olur) ekle(son, 1 + u.length, 'T' + n + '(' + u + ')');
                        }
                        if (m + 2 + u.length <= en) dal(e, u);
                    }
                };
                if (m + 2 <= en) dal(d, '');
            }
        }
        return null;
    }
    const enKisa = (is, o) => (o && o.tekrar ? tekrarliArama(is, o.en || 14) : duzArama(is, (o && o.en) || 60));

    return { EN_COK_TEKRAR, PALET_BOY, yaz, metin, say, adimlar, basla, kopya, eksik, yap, yurut, yildiz, enKisa };
});
