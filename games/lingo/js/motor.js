/* Lingo — Büyüyen Tırtıl: kurallar (DOM'suz; tarayıcıda LingoMotor, Node'da module.exports).
   Seri 9 kelimedir: 2 harften 10 harfe, her kelimede tırtıl bir boğum uzar. İki takımda 3 harften başlar, sıra A B B A A B B A:
   iki takıma da 26 harf düşer. Hak 5; puan (6 − deneme) x harf x 2 (en çok 540), rakibin tek hakkı harf x 2.
   Yardım uzunlukla artar: 2-6 harfte 1, 7-8'de 2, 9-10'da 3 harf açık başlar; üç yanlıştan sonra en az 2 boş boğum varsa biri açılır.
   Kayıt (dışarıya yaz.* ile verilir, hepsi sonuç belli olduğu ANDA ve bir kez):
     lingo_stats  { best, episodes }                       eski biçimiyle aynı
     lingo_used   { "2": [gösterilen kelimeler] … "10": [], yildiz: 1, sure: 1, seri: {yarım seri} }   eski sürüm fazlasını görmez */
/* global module */
(function (kok, kur) { if (typeof module === 'object' && module.exports) module.exports = kur(); else kok.LingoMotor = kur(); }(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const EN_AZ = 2, EN_COK = 10, BOLUM = EN_COK - EN_AZ + 1, HAK = 5, TAKIM_SIRA = [0, 1, 1, 0, 0, 1, 1, 0], JETON = 100;
    const acikYer = (n) => (n <= 6 ? [0] : n <= 8 ? [0, 4] : [0, 3, 6]);
    const sureSn = (n) => (n <= 6 ? 20 : n <= 8 ? 30 : 40);
    const yildizSay = (p) => (p >= 432 ? 3 : p >= 270 ? 2 : 1);
    const dizi = (v) => (Array.isArray(v) ? v : []);
    const say = (v, enCok) => (Number.isFinite(v) && v > 0 ? Math.min(enCok, Math.floor(v)) : 0);

    /** Eski kaydın yıldız karşılığı: rekor aynı eşiklerle, yoksa biten seri varsa 1 */
    const eskiYildiz = (st) => (st.best >= 270 ? yildizSay(st.best) : st.episodes >= 1 ? 1 : 0);

    /**
     * @param {{ banka: any, degerlendir: (t: any, g: any) => string[], rnd?: () => number, kullanilan?: any, stats?: any,
     *           yaz?: { used?: Function, stats?: Function, jeton?: Function, yildiz?: Function } }} o
     */
    function kur(o) {
        const { banka, degerlendir } = o, rnd = o.rnd || Math.random, yaz = o.yaz || {};
        const D = o.kullanilan && typeof o.kullanilan === 'object' && !Array.isArray(o.kullanilan) ? o.kullanilan : {};
        const stats = { best: say(o.stats && o.stats.best, 540), episodes: say(o.stats && o.stats.episodes, 1e6) };
        let S = null, kelime = null, G = [], C = [], gecti = new Set();     // C: boş boğumlara yazılan harfler; gecti: bütün kelimeyi yazarken üstünden geçilen açık harfler

        const ilk = () => (S.kip === 'team' ? 1 : 0);
        const boy = () => EN_AZ + S.b;
        const toplam = () => S.p[0] + S.p[1];
        const bosYer = () => G.map((_, i) => i).filter((i) => !S.k.includes(i));
        const sec = (L) => L[Math.min(L.length - 1, Math.floor(rnd() * L.length))];

        /* ---------- kelime: gösterilmemişlerden; hepsi bitince en eskiler geri gelir (art arda yinelenmez) ---------- */
        function kelimeSec(n) {
            const L = banka.liste({ dil: 'tr', harf: n }).filter((k) => Array.from(k.duz).length === n), var_ = new Set(L.map((k) => k.duz));
            let gor = dizi(D[n]).filter((w) => typeof w === 'string'), yeni = L.filter((k) => !gor.includes(k.duz));
            if (!yeni.length) { gor = gor.filter((w) => var_.has(w)).slice(-Math.floor(L.length / 2)); yeni = L.filter((k) => !gor.includes(k.duz)); }
            const k = sec(yeni);
            D[n] = [...gor, k.duz];
            return k;
        }

        /* ---------- kayıt ---------- */
        function sakla() {
            D.seri = { v: 1, m: S.kip, b: S.b, w: kelime.duz, k: S.k, h: S.h.map((x) => x.h.join('')), p: S.p, s: S.s, r: S.r, c: S.c ? 1 : 0, a: S.a, j: S.j, x: S.x, o: S.o };
            if (yaz.used) yaz.used(D);
        }
        /** Yarım seriyi açar; bozuk ya da eski bankanın kelimesiyse o bölüm yeni kelimeyle sürer. */
        function geriYukle(q) {
            if (!q || q.v !== 1 || !['solo', 'team'].includes(q.m)) return false;
            const b = say(q.b, BOLUM - 1), s = dizi(q.s).filter((x) => x && typeof x.w === 'string');
            S = { kip: q.m, b, k: [], h: [], p: [say(dizi(q.p)[0], 540), say(dizi(q.p)[1], 540)], s, c: !!q.c, a: q.a ? 1 : 0, r: q.r ? 1 : 0, j: say(q.j, 5), x: say(q.x, 2), o: ['ok', 'no'].includes(q.o) ? q.o : null };
            if (b < ilk() || s.length !== b - ilk() + (S.o ? 1 : 0)) return false;
            kelime = typeof q.w === 'string' ? banka.bul(q.w) : null;
            const n = boy();
            if (!kelime || Array.from(kelime.duz).length !== n) { if (!S.o) turAc(); else kelime = { s: '', duz: 'A'.repeat(n), konu: '', ipucu: '', anlam: '', cumle: '' }; G = Array.from(kelime.duz); return true; }
            G = Array.from(kelime.duz); yazBosalt();
            S.k = dizi(q.k).filter((i) => Number.isInteger(i) && i >= 0 && i < n);
            if (!S.k.length) S.k = acikYer(n);
            S.h = dizi(q.h).slice(0, HAK + 1).filter((w) => typeof w === 'string' && (w === '' || Array.from(w).length === n)).map((w) => sonucla(Array.from(w)));
            if (!S.o && !S.c && S.h.length >= HAK) turAc();       // olmayacak kayıt: hak bitmiş ama tur sürüyor
            return true;
        }
        const sonucla = (h) => ({ h, s: h.length ? degerlendir(h, G) : G.map(() => 'yok') });

        /* ---------- seri ve tur ---------- */
        function turAc() {
            const n = boy();
            kelime = kelimeSec(n); G = Array.from(kelime.duz); yazBosalt();
            Object.assign(S, { k: acikYer(n), h: [], c: false, x: 0, o: null, a: S.kip === 'team' ? TAKIM_SIRA[S.b - 1] : 0 });
        }
        function yeniSeri(kip) {
            S = { kip: kip === 'team' ? 'team' : 'solo', b: kip === 'team' ? 1 : 0, p: [0, 0], s: [], r: 0, j: 0 };
            turAc(); sakla();
        }
        /** Sıradaki kelime; seri bittiyse false (özet açılır) */
        function ileri() {
            if (!S.o || S.b >= BOLUM - 1) return false;
            S.b++; turAc(); sakla();
            return true;
        }

        /* ---------- hamleler ---------- */
        const birAc = () => { const L = bosYer(); if (L.length < 2) return -1; const i = sec(L); S.k = [...S.k, i].sort((a, b) => a - b); return i; };

        function bitir(sonuc, kazanc, r) {
            const son = S.b === BOLUM - 1;
            S.o = sonuc; S.p[S.a] += kazanc; S.s.push({ w: kelime.duz, r: sonuc === 'ok' ? 1 : 0, t: S.a });
            const t = toplam(), yeniRekor = S.kip === 'solo' && t > stats.best, jeton = Math.floor(t / JETON) - S.j;
            if (yeniRekor) { stats.best = t; S.r = 1; }
            if (son) stats.episodes++;
            S.j += jeton;
            sakla();                                              // önce yarım seri (verilen jeton sayısıyla): yeniden açınca ikinci kez verilmez
            if ((yeniRekor || son) && yaz.stats) yaz.stats({ ...stats });
            for (let i = 0; i < jeton; i++) if (yaz.jeton) yaz.jeton(JETON);
            if (son && S.kip === 'solo' && yaz.yildiz && yaz.yildiz(yildizSay(t)) !== true && D.yildiz) { delete D.yildiz; if (yaz.used) yaz.used(D); }   // kart yazılamadı (oyun tek başına açık): ana sayfadan ilk açılışta rekorundan verilir
            return Object.assign(r, { bitti: sonuc, kazanc, rekor: yeniRekor, jeton, son });
        }
        function calmayaGec(r) {
            yazBosalt(); S.c = true; S.a = 1 - S.a; S.x = 0;
            r.acilan = birAc(); r.calma = true;
            sakla();
            return r;
        }
        /** Yanlış ya da süresi dolmuş hak */
        function kacti(r) {
            if (S.c) return bitir('no', 0, r);
            if (S.h.length >= HAK) return S.kip === 'team' ? calmayaGec(r) : bitir('no', 0, r);
            if (S.h.length === 3) r.acilan = birAc();
            sakla();
            return r;
        }

        /* ---------- yazma ---------- */
        function yazBosalt() { C = []; gecti = new Set(); }
        /** Harf sıradaki boş boğuma girer → { i }. Kelimeyi baştan yazan çocuk açık harfi de yazar: imleçten hemen önceki açık harf
            bir kez "geçilir" → { atla: i }. Yalnız öndeki açık harfleri de yazdıysa: boşları dolduran çocuğun ikinci K'si (DİKKAT) boğuma girer. Yer yoksa null. */
        function harfYaz(h) {
            if (S.o) return null;
            const bos = bosYer(), i = C.length < bos.length ? bos[C.length] : G.length, j = S.k.find((x) => x < i && !gecti.has(x));
            // MUM'un son M'sini, EKMEK'in son EK'ini yazan çocuk: kelime de aynı harflerle başlar. Boğuma girer; baştan yazana da doğru kelime çıkar
            if (i < G.length && G[i] === h && bos.every((x, n) => G[x] === G[n])) { C.push(h); return { i }; }
            // KUKLA'da K, L, A yazan çocuk: K geçilmişti ama ardından U gelmedi, demek boşları dolduruyor: K de boğuma girer
            if (!C.length && gecti.size && j !== undefined && G[j] !== h) { C = [...gecti].map((x) => G[x]).slice(0, bos.length - 1); gecti = new Set(); C.push(h); return { i: bos[C.length - 1] }; }
            if (j !== undefined && j > (C.length ? bos[C.length - 1] : -1) && G[j] === h) { gecti.add(j); return { atla: j }; }
            if (i === G.length) return null;
            C.push(h);
            return { i };
        }
        function sil() {
            if (!C.length || S.o) return -1;
            const i = bosYer()[C.length - 1];
            C.pop(); gecti = new Set([...gecti].filter((j) => j < i));
            return i;
        }

        function tahmin(yazilan) {
            const bos = bosYer(), H = yazilan ? Array.from(yazilan) : C;      // yazilan: yalnız boş boğumların harfleri, soldan sağa
            if (S.o) return null;
            if (H.length < bos.length) return { tur: 'eksik', eksik: bos.length - H.length };
            const h = G.slice(); bos.forEach((i, k) => { h[i] = H[k]; });
            const w = h.join(''), dogru = w === kelime.duz;
            if (!dogru && banka.gecerliMi(w) === false && ++S.x < 3) { sakla(); return { tur: 'gecersiz', h, son: S.x === 2 }; }      // kelime değil: hak gitmez; aynı hakta üçüncüsü sayılır (son: bir dahaki sayılacak)
            S.x = 0;
            const t = sonucla(h), r = { tur: 'tahmin', h, s: t.s, dogru, yazilan: bos, yerinde: bos.filter((i) => t.s[i] === 'yerinde').length, baska: bos.filter((i) => t.s[i] === 'baska').length, acilan: -1, calma: false, bitti: null };
            yazBosalt(); S.h.push(t);
            S.k = G.map((_, i) => i).filter((i) => S.k.includes(i) || t.s[i] === 'yerinde');
            if (dogru) return bitir('ok', S.c ? boy() * 2 : (HAK + 1 - S.h.length) * boy() * 2, r);
            return kacti(r);
        }
        function sureDoldu() {
            if (S.o) return null;
            yazBosalt(); S.x = 0; S.h.push(sonucla([]));
            return kacti({ tur: 'sure', h: [], s: G.map(() => 'yok'), dogru: false, yazilan: [], yerinde: 0, baska: 0, acilan: -1, calma: false, bitti: null });
        }
        /** Takımda pes edenin rakibi de tek hak alır */
        function pes() {
            if (S.o) return null;
            const r = { tur: 'pes', acilan: -1, calma: false, bitti: null };
            return S.kip === 'team' && !S.c ? calmayaGec(r) : bitir('no', 0, r);
        }

        function ozet() {
            const t = toplam();
            return { kip: S.kip, puan: S.p.slice(), toplam: t, bulunan: S.s.filter((x) => x.r).length, bolum: BOLUM - ilk(), yildiz: S.kip === 'solo' ? yildizSay(t) : 0, rekor: S.r === 1 && S.kip === 'solo',
                kelimeler: S.s.map((x) => ({ ...x, k: banka.bul(x.w) })), best: stats.best, episodes: stats.episodes };
        }

        const M = {
            harfYaz, sil, yazBosalt, tahmin, sureDoldu, pes, ileri, yeniSeri, ozet, stats,
            /** Açılış: yarım seri varsa kaldığı tahminden, biten kelimede sıradakinden sürer → 'yeni' | 'sur' | 'ozet' */
            basla() {
                let ok = false;
                try { ok = geriYukle(D.seri); } catch { ok = false; }
                if (!ok) { yeniSeri('solo'); return 'yeni'; }
                if (S.o && S.b >= BOLUM - 1) return 'ozet';
                if (S.o) ileri(); else sakla();
                return 'sur';
            },
            ozetGoruldu() { delete D.seri; if (yaz.used) yaz.used(D); },
            /** Eski kaydın yıldızı bir kez verilir: ver(n) kartın yazıldığını söylerse (true) işaretlenir */
            eskiKayit(ver) {
                if (D.yildiz) return 0;
                const n = eskiYildiz(stats);
                if (ver(n) !== true) return 0;
                D.yildiz = 1; if (yaz.used) yaz.used(D);
                return n;
            },
            ayar(ad, v) { if (v === undefined) return !!D[ad]; if (v) D[ad] = 1; else delete D[ad]; if (yaz.used) yaz.used(D); return v; },
            get kip() { return S.kip; }, get bolum() { return S.b - ilk() + 1; }, get bolumSay() { return BOLUM - ilk(); }, get boy() { return boy(); },
            get kelime() { return kelime; }, get harfler() { return G; }, get acik() { return G.map((h, i) => (S.k.includes(i) ? h : null)); }, get bos() { return bosYer(); },
            get yazilan() { return C; },
            get gecmis() { return S.h; }, get puan() { return S.p; }, get toplam() { return toplam(); }, get sonuclar() { return S.s; }, get calma() { return S.c; }, get sira() { return S.a; },
            get bitti() { return S.o; }, get son() { return S.b === BOLUM - 1; }, get sure() { return sureSn(boy()); },
            get oynandi() { return S.s.length > 0 || S.h.length > 0; }, get seriBitti() { return !!S.o && S.b === BOLUM - 1; },
        };
        return M;
    }

    return { kur, EN_AZ, EN_COK, BOLUM, HAK, TAKIM_SIRA, acikYer, sureSn, yildizSay, eskiYildiz };
}));
