/* ============================================
   Kesir 2048 — kural motoru (DOM'suz; tarayıcıda window.KesirMotor, testte require)
   --------------------------------------------
   Bütün değerler 1/24 birimidir: 1/8=3 · 1/6=4 · 1/4=6 · 1/3=8 · 1/2=12 · tam=24. Kesirli sayı hiç bölünmez, yuvarlama yoktur.
   Birleşme: iki dilim EŞİTSE (toplam 24'ü geçmez) ya da toplamları TAM ise. Tam olan kendiliğinden vitrine çıkar.
   Dilim isteyen müşteriye dilim DOKUNARAK verilir (servis): değer ölçülür, yazı değil (1/2 isteyene 2/4 de doğru).
   Durum tek nesnedir (kur → kaydir / servis / geriAl); her işlev, çizimin canlandıracağı olayları döndürür.
   ============================================ */
/* global module */
(function (kok, kur_) {
    if (typeof module === 'object' && module.exports) module.exports = kur_();
    else kok.KesirMotor = kur_();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    var TAM = 24, HAK = 4, GERI = 3, YARDIM = 0.35;
    var YON = { sol: [-1, 0], sag: [1, 0], yukari: [0, -1], asagi: [0, 1] };

    /* ── kesirler ── */
    function obeb(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
    function sade(v) { var o = obeb(v, TAM); return [v / o, TAM / o]; }
    function sadePayda(v) { return sade(v)[1]; }
    function yaz(v, payda) { return v * payda % TAM ? null : [v * payda / TAM, payda]; }
    var PAYDA_SOZ = { 2: 'ikide', 3: 'üçte', 4: 'dörtte', 6: 'altıda', 8: 'sekizde' };
    var PAY_SOZ = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz'];
    function okunus(pay, payda) {
        if (pay === payda) return 'bir tam';
        if (pay === 1 && payda === 2) return 'yarım';
        return PAYDA_SOZ[payda] + ' ' + PAY_SOZ[pay];
    }
    // sipariş sözü: çocuğun günlük dilde duyduğu ad
    function soz(v) {
        if (v === TAM) return 'bütün pizza';
        if (v === 6) return 'çeyrek';
        var s = sade(v);
        return okunus(s[0], s[1]);
    }
    function birlesir(a, b) { return (a === b && a + b <= TAM) || a + b === TAM; }

    /* ── rastgelelik: durumu S.tohum'dadır, Geri al onu da geri getirir ── */
    function zar(S) {
        S.tohum = (S.tohum + 0x6D2B79F5) | 0;
        var t = Math.imul(S.tohum ^ S.tohum >>> 15, 1 | S.tohum);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }

    /* ── kurulum ── */
    function etiketSec(S, v) {
        var e = S.B.etiket && S.B.etiket[v];
        return e ? e[Math.floor(zar(S) * e.length)] : sadePayda(v);
    }
    function turu(S, v, payda) {
        var t = S.B.tur || 'domates';
        if (typeof t === 'string') return t;
        return t[v + '/' + payda] || t[v] || t.obur;
    }
    function tas(S, v, payda) {
        payda = payda || etiketSec(S, v);
        return { id: ++S.sira, v: v, payda: payda, tur: turu(S, v, payda) };
    }
    function kur(B, tohum) {
        var S = {
            B: B, w: B.w, h: B.w, hucre: [], tohum: (tohum === undefined ? Math.random() * 4294967296 : tohum) | 0, sira: 0,
            sip: B.sip.map(function (s, i) { return { no: i, v: s[0], payda: s[1] || sadePayda(s[0]) }; }),
            vitrin: 0, yanlis: 0, zeytin: HAK, geri: GERI, kurtarma: 0, hamle: 0, bek: 0, ek: 0, acik: {},
            tam: 0, birlesme: 0, enBuyuk: 0, tamServis: 0, dilimServis: 0, durum: 'oyun', gecmis: [], hatalar: []
        };
        for (var i = 0; i < S.w * S.h; i++) S.hucre.push(null);
        if (B.acilis) B.acilis.forEach(function (v, k) { if (v) S.hucre[k] = tas(S, v); });
        else for (var n = S.w > 3 ? 3 : 2; n--;) dogur(S);
        S.hucre.forEach(function (t) { if (t) S.enBuyuk = Math.max(S.enBuyuk, t.v); });
        return S;
    }

    /* ── doğuş: bölümün ağırlıkları + istenen dilim en geç 2. hamlede + eşsiz kalan dilime eş ── */
    function agirlikli(S) {
        var D = S.B.dog, t = 0, i;
        for (i = 0; i < D.length; i++) t += D[i][1];
        t *= zar(S);
        for (i = 0; i < D.length; i++) if ((t -= D[i][1]) < 0) return D[i][0];
        return D[0][0];
    }
    function dogur(S) {
        var bos = [], T = S.hucre, L = S.B.dog.map(function (d) { return d[0]; });
        T.forEach(function (t, i) { if (!t) bos.push(i); });
        if (!bos.length) return null;
        var v = agirlikli(S), h = S.sip.length ? S.sip[0].v : 0;
        var tahtada = function (d) { return T.some(function (t) { return t && t.v === d; }); };
        if (S.hamle && h < TAM && L.indexOf(h) >= 0 && !tahtada(h)) {
            if (++S.bek >= 2) { v = h; S.bek = 0; }
        } else {
            S.bek = 0;
            if (zar(S) < YARDIM) {
                var c = [];
                T.forEach(function (t, i) {
                    if (t && !T.some(function (o, j) { return o && j !== i && birlesir(o.v, t.v); })) L.forEach(function (x) { if (birlesir(x, t.v)) c.push(x); });
                });
                if (c.length) v = c[Math.floor(zar(S) * c.length)];
            }
        }
        var yer = bos[Math.floor(zar(S) * bos.length)];
        T[yer] = tas(S, v);
        return { i: yer, tas: T[yer] };
    }

    /* ── kaydırma: her taş bir hamlede en çok bir kez birleşir, sıra gidilen kenardan başlar ── */
    function dene(hucre, w, h, dx, dy) {
        var Y = hucre.slice(), kil = {}, kayan = [], birlesen = [], xs = [], ys = [], i;
        for (i = 0; i < w; i++) xs.push(i);
        for (i = 0; i < h; i++) ys.push(i);
        if (dx > 0) xs.reverse();
        if (dy > 0) ys.reverse();
        ys.forEach(function (y) {
            xs.forEach(function (x) {
                var bas = y * w + x, t = Y[bas], c = bas, cx = x, cy = y;
                if (!t) return;
                for (;;) {
                    var nx = cx + dx, ny = cy + dy, j = ny * w + nx;
                    if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
                    if (!Y[j]) { Y[j] = t; Y[c] = null; c = j; cx = nx; cy = ny; continue; }
                    if (!kil[j] && birlesir(Y[j].v, t.v)) {
                        kil[j] = true;
                        birlesen.push({ i: j, hedef: Y[j], giden: t, nereden: bas });
                        Y[c] = null;
                        c = -1;
                    }
                    break;
                }
                if (c >= 0 && c !== bas) kayan.push({ tas: t, nereden: bas, nereye: c });
            });
        });
        return { Y: Y, kayan: kayan, birlesen: birlesen, oynadi: !!(kayan.length || birlesen.length) };
    }
    function hamleVar(S) {
        return Object.keys(YON).some(function (y) { return dene(S.hucre, S.w, S.h, YON[y][0], YON[y][1]).oynadi; });
    }

    // aynı paydalılar birleşince payda korunur (denk kesir dükkânında), yoksa sade yazılır
    function birlesikPayda(S, a, b) { return S.B.denk && a.payda === b.payda ? a.payda : sadePayda(a.v + b.v); }

    // işlem şeridi: [[1,4],'+',[1,4],'=',[1,2]]; denk dükkânında zincirin tamamı: 1/8 + 1/8 = 2/8 = 1/4
    function islem(S, a, b) {
        var t = a.v + b.v, D = [yaz(a.v, a.payda), '+', yaz(b.v, b.payda), '='], s = t === TAM ? [1, 1] : sade(t);
        var p = S.B.denk && a.payda === b.payda ? yaz(t, a.payda) : s;
        D.push(p);
        if (p[1] !== s[1]) D.push('=', s);
        return D;
    }

    function kopya(S) {
        return JSON.stringify({ hucre: S.hucre, sip: S.sip, vitrin: S.vitrin, tohum: S.tohum, bek: S.bek, hamle: S.hamle, tam: S.tam, birlesme: S.birlesme, enBuyuk: S.enBuyuk, tamServis: S.tamServis, dilimServis: S.dilimServis, sira: S.sira });
    }

    function kaydir(S, yon) {
        var d = YON[yon];
        if (S.durum !== 'oyun' || !d) return { oynadi: false };
        var r = dene(S.hucre, S.w, S.h, d[0], d[1]);
        if (!r.oynadi) return { oynadi: false };
        S.gecmis.push(kopya(S));
        if (S.gecmis.length > 12) S.gecmis.shift();
        S.hucre = r.Y;
        S.hamle++;
        var O = { oynadi: true, kayan: r.kayan, birlesen: [], tamlar: [], servisler: [], dogan: null, kurtarilan: [] };
        r.birlesen.forEach(function (b) {
            var v = b.hedef.v + b.giden.v, p = birlesikPayda(S, b.hedef, b.giden), y = { id: ++S.sira, v: v, payda: p, tur: b.hedef.tur };
            O.birlesen.push({ i: b.i, hedef: b.hedef, giden: b.giden, nereden: b.nereden, sonuc: y, islem: islem(S, b.hedef, b.giden) });
            S.birlesme++;
            S.enBuyuk = Math.max(S.enBuyuk, v);
            if (v === TAM) { S.hucre[b.i] = null; S.tam++; S.vitrin++; O.tamlar.push(b.i); } else S.hucre[b.i] = y;
        });
        O.servisler = vitrindenVer(S);
        if (S.durum === 'oyun') { O.dogan = dogur(S); O.kurtarilan = kurtar(S); }
        return O;
    }

    // tam isteyenler sırayla vitrinden alır
    function vitrindenVer(S) {
        var L = [];
        while (S.sip.length && S.sip[0].v === TAM && S.vitrin > 0) {
            S.vitrin--;
            if (!S.sip[0].ek) S.tamServis++;
            L.push(S.sip.shift());
        }
        if (!S.sip.length) S.durum = 'kazandi';
        return L;
    }

    // hamle kalmadı ve istenen dilim de tezgâhta yok: Zıp en küçük iki dilimi kaldırır (kayıp yok)
    function kurtar(S) {
        if (hamleVar(S)) return [];
        var h = S.sip.length ? S.sip[0].v : 0;
        if (h < TAM && S.hucre.some(function (t) { return t && t.v === h; })) return [];
        var L = S.hucre.map(function (t, i) { return { i: i, tas: t }; }).filter(function (x) { return x.tas; })
            .sort(function (a, b) { return a.tas.v - b.tas.v; }).slice(0, 2);
        L.forEach(function (x) { S.hucre[x.i] = null; });
        S.kurtarma++;
        return L;
    }

    /* ── servis: dilime dokunuldu ── */
    function servis(S, i) {
        var t = S.hucre[i], s = S.sip[0];
        if (S.durum !== 'oyun' || !t || !s) return { tur: 'bos' };
        if (s.v === TAM) return { tur: 'tamister', tas: t };
        if (t.v !== s.v) {
            S.yanlis++;
            S.zeytin--;
            S.acik[s.no] = true;
            S.hatalar.push({ verilen: [t.v, t.payda], istenen: [s.v, s.payda] });
            var ek = false;
            if (S.ek < 1) { S.ek++; ek = true; S.sip.push({ no: s.no, v: s.v, payda: s.payda, ek: true }); }
            if (S.zeytin <= 0) S.durum = 'kaybetti';
            return { tur: 'yanlis', tas: t, siparis: s, ek: ek };
        }
        S.hucre[i] = null;
        if (!s.ek) S.dilimServis++;
        S.sip.shift();
        var O = { tur: 'dogru', i: i, tas: t, siparis: s, denk: null, servisler: vitrindenVer(S), dogan: null, kurtarilan: [] };
        if (t.payda !== s.payda) O.denk = [yaz(t.v, t.payda), '=', yaz(s.v, s.payda)];
        if (S.durum === 'oyun') { if (!S.hucre.some(Boolean)) O.dogan = dogur(S); O.kurtarilan = kurtar(S); }
        return O;
    }

    function geriAl(S) {
        if (S.durum !== 'oyun' || !S.geri || !S.gecmis.length) return false;
        S.geri--;
        var e = JSON.parse(S.gecmis.pop());
        Object.keys(e).forEach(function (k) { S[k] = e[k]; });
        return true;
    }

    /* ── sonuç ── */
    function yildiz(S) {
        if (S.durum !== 'kazandi') return 0;
        return S.yanlis === 0 && S.kurtarma === 0 && S.hamle <= S.B.sinir ? 3 : S.yanlis <= 1 ? 2 : 1;
    }
    function puan(S) { return S.durum === 'kazandi' ? S.tamServis * 30 + S.dilimServis * 20 + yildiz(S) * 30 : 0; }

    /* ── kayıt: eski kayıt { plays, merges, tams, best{1-4} } olduğu gibi okunur, bozuk alan sıfırlanır ── */
    function kayitOku(yazi, adlar) {
        var K = { plays: 0, merges: 0, tams: 0, best: { 1: 0, 2: 0, 3: 0, 4: 0 }, bolum: {}, son: adlar[0] }, o = null;
        var say = function (x) { return typeof x === 'number' && isFinite(x) && x > 0 ? Math.floor(x) : 0; };
        try { o = JSON.parse(yazi); } catch (e) { /* bozuk kayıt */ }
        if (!o || typeof o !== 'object') return K;
        Object.keys(o).forEach(function (k) { if (!(k in K)) K[k] = o[k]; });          // tanımadığımız alan silinmez
        ['plays', 'merges', 'tams'].forEach(function (k) { K[k] = say(o[k]); });
        [1, 2, 3, 4].forEach(function (d) { K.best[d] = say(o.best && o.best[d]); });
        adlar.forEach(function (a) { var y = Math.min(3, say(o.bolum && o.bolum[a])); if (y) K.bolum[a] = y; });
        if (adlar.indexOf(o.son) >= 0) K.son = o.son;
        return K;
    }

    return { kayitOku: kayitOku, TAM: TAM, HAK: HAK, GERI: GERI, YON: YON, obeb: obeb, sade: sade, sadePayda: sadePayda, yaz: yaz, okunus: okunus, soz: soz, birlesir: birlesir, kur: kur, dene: dene, hamleVar: hamleVar, kaydir: kaydir, servis: servis, geriAl: geriAl, islem: islem, yildiz: yildiz, puan: puan };
});
