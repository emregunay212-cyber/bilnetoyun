/* global module */
/* ============================================
   Minik Kodcu — kurallar ve bölümler (DOM yok; Node'da da çalışır: tests/minik-kodcu-motor.mjs)
   --------------------------------------------
   Kural (sahibin isteği, 28 Ara 2026): yön tuşuna basılınca Zıp HEMEN bir kare yürür; engele, yol dışına ya da tahtanın dışına giderse
   başa döner. Yolun üstünde geri yürümek hata değildir.
     const T = MinikMotor.kur(3, 0);     yaş, bölüm (0'dan)
     T.dene('R')   → { sonuc, x, y, … }
         'yuru' yürüdü (esya: o karede aldığı şeyin sırası ya da -1) · 'vardi' bölüm bitti (dost: kime varınca, fındıkta -1)
         'ver'  dostuna yiyeceğini verdi, bölüm sürüyor · 'iste' dost yiyeceğini bekliyor · 'selam' karnı tok dost; üçünde Zıp yerinde kalır
         'kaza' engel, yol dışı ya da tahta dışı: Zıp başa döndü, her şey yerine geldi
     T.ipucu()     → en kısa yolun ilk yönü ('U' | 'D' | 'L' | 'R'), T.cozum() → bütün yönler
   Harita: S başlangıç · . yol · # yol dışı · e engel
     H dost, yanına varmak yeter · f fındık, dost yok: son fındıkta biter
     A ve B iki farklı hayvan, a ve b onların sevdiği yiyecek: önce yiyecek alınır, sonra sahibine götürülür (sahibin istekleri, 28 Ara 2026)
   ============================================ */
'use strict';

(function (kok) {
    const YON = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] };
    const SIRA = ['U', 'R', 'D', 'L'];

    // Her yaşın dünyası, engelleri ve bölümleri (kolaydan zora). tus yoksa dört yön de ekranda durur.
    const YASLAR = {
        // 3 yaş: önce tek tuş (yanlış yapılamaz), sonra iki tuştan birini seçme, en sonda bir köşe
        3: {
            dunya: 'bahce', engel: ['cali', 'mantar', 'top_cali'], bolum: [
                { h: ['S.H'], tus: 'R' },
                { h: ['S..H'], tus: 'R' },
                { h: ['H.S'], tus: 'L' },
                { h: ['H', '.', 'S'], tus: 'U' },
                { h: ['##S.H'], tus: 'LR' },
                { h: ['#', 'S', '.', 'H'], tus: 'UD' },
                { h: ['S.f'], tus: 'R' },
                { h: ['Sff'], tus: 'R' },
                { h: ['ffS#'], tus: 'LR' },
                { h: ['Sf', '#f'], tus: 'RD' },
                { h: ['#ff', 'S.#'], tus: 'RU' },
                { h: ['SaA'], tus: 'R' },
                { h: ['A', 'a', 'S'], tus: 'U' },
                { h: ['Sa', '#A'], tus: 'RD' },
                { h: ['#aA', 'S.#'], tus: 'RU' },
                { h: ['AaSbB'], tus: 'LR' },
            ],
        },
        // 4 yaş: dört yön, görünen yol, köşeler, yolun kıyısında engeller; sonra fındık ve iki hayvan
        4: {
            dunya: 'oyuncak', engel: ['kupler', 'davul_sari', 'davul_kirmizi'], bolum: [
                { h: ['#e##', 'S..H', '##e#'] },
                { h: ['S.e', '#.H'] },
                { h: ['##H', '#e.', 'S..'] },
                { h: ['##e##', 'S...H', '##.##', '##e##'] },
                { h: ['S..e#', '#e..H'] },
                { h: ['#e#e', 'S.ff'] },
                { h: ['S.e', '#ff'] },
                { h: ['f.e', '#f#', 'e.S'] },
                { h: ['#e.f', '#.f#', 'Sfe#'] },
                { h: ['S#.ff', '.f.e#'] },
                { h: ['S.f', 'e#.', 'f.f'] },
                { h: ['ff..', 'e#e.', 'S.f.'] },
                { h: ['Sa.A', '#e#e'] },
                { h: ['S.e', '#a.', '#eA'] },
                { h: ['A.a', 'e#.', 'S..'] },
                { h: ['AaSbB', '#e#e#'] },
                { h: ['#A#e', 'S.ab', '#e#B'] },
                { h: ['AeB', 'a#b', 'S..'] },
                { h: ['a.S.b', 'A#e#B'] },
                { h: ['B.ae', '#e..', 'S.bA'] },
            ],
        },
        // 5 yaş: yol çizili değil, engellerin arasından kendi yolunu bulur; sonra dağınık fındıklar ve iki hayvan
        5: {
            dunya: 'kar', engel: ['cam', 'buz', 'kristal'], bolum: [
                { h: ['S...', '.e..', '...H'] },
                { h: ['S.e.', '..e.', '...H'] },
                { h: ['..e..', 'S.e.H', '.....'] },
                { h: ['e...e', 'S.a.A', '.e.e.'] },
                { h: ['a..A', '..e.', 'S..e'] },
                { h: ['S..f', '.e..', '...f'] },
                { h: ['f.e', '..f', 'S.e'] },
                { h: ['S.f', 'e.e', 'f.f'] },
                { h: ['..f..', 'S.e.f', '..f..'] },
                { h: ['S.e.f', '..e..', 'f..f.'] },
                { h: ['f.e.f', 'S.e..', '..f.f'] },
                { h: ['f...f', '.eSe.', 'f...f'] },
                { h: ['S.a', 'e.e', 'A..'] },
                { h: ['Ab.', 'eS.', '.aB'] },
                { h: ['S.e.A', '.e.a.', '..b.B'] },
                { h: ['A.e.b', '.aS..', '..e.B'] },
                { h: ['a.A.e', '.e.e.', 'S.b.B'] },
                { h: ['a.e.B', '..S..', 'A.e.b'] },
                { h: ['S.ea', '.e..', '....', 'bBeA'] },
                { h: ['a...b', 'eeSee', 'B...A'] },
            ],
        },
    };
    // Dostlar bölüm bölüm değişir. Yiyecekli bölümde yalnız sevdiği yiyecek belli olan hayvanlar vardır
    const DOSTLAR = ['tavsan', 'penguen', 'kedi', 'kaplumbaga', 'panda', 'koala', 'kopek', 'rakun', 'kuzu', 'baykus'];
    // (sırada, resmi gelince: panda bambu, rakun misir, kuzu yonca)
    const SEVER = { tavsan: 'havuc', kopek: 'kemik', penguen: 'balik', koala: 'okaliptus', kedi: 'sut', kaplumbaga: 'marul', baykus: 'tirtil' };

    function kur(yas, no) {
        const Y = YASLAR[yas], B = Y.bolum[no], en = B.h[0].length, boy = B.h.length, ac = Object.keys(SEVER);
        const kare = (x, y) => (x < 0 || y < 0 || x >= en || y >= boy ? '#' : B.h[y][x]);
        const bul = (c) => { const L = []; B.h.forEach((s, y) => [...s].forEach((k, x) => { if (k === c) L.push({ x, y }); })); return L; };
        const bas = bul('S')[0], dostlar = [], esyalar = [];
        // ister: beklediği eşyanın sırası (-1: varmak yeter)
        bul('H').forEach((d) => dostlar.push({ ...d, ad: DOSTLAR[(no + (yas - 3) * 3) % DOSTLAR.length], ister: -1 }));
        bul('f').forEach((f) => esyalar.push({ ...f, ad: 'findik' }));
        [['A', 'a', 0], ['B', 'b', 3]].forEach(([D, d, ek]) => bul(D).forEach((yer) => {
            const ad = ac[(no + yas + ek) % ac.length];
            dostlar.push({ ...yer, ad, ister: esyalar.length });
            esyalar.push({ ...bul(d)[0], ad: SEVER[ad] });
        }));
        const hepsi = (1 << esyalar.length) - 1, tok = (1 << dostlar.length) - 1;
        const T = {
            yas, no, en, boy, dunya: Y.dunya, bas, dostlar, esyalar, kare,
            findik: !dostlar.length,
            tuslar: SIRA.filter((y) => !B.tus || B.tus.includes(y)),
            engelAdi: (x, y) => Y.engel[(x * 5 + y * 3 + no) % Y.engel.length],
            x: bas.x, y: bas.y, alinan: 0, doyan: 0, kaza: 0, bitti: false,           // alinan / doyan: eşyaların ve dostların bit kümesi
        };
        // Bir adımın sonucu (durumu değiştirmez): oyun da çözücü de bunu kullanır
        function git(d, yon) {
            const x = d.x + YON[yon][0], y = d.y + YON[yon][1], k = kare(x, y), yerinde = { x: d.x, y: d.y, alinan: d.alinan, doyan: d.doyan };
            if (k === '#' || k === 'e') return { sonuc: 'kaza', x, y, engel: k === 'e' };
            const i = dostlar.findIndex((o) => o.x === x && o.y === y);
            if (i >= 0) {
                const o = dostlar[i], bit = 1 << i;
                if (d.doyan & bit) return { sonuc: 'selam', x, y, dost: i, son: yerinde };
                if (o.ister >= 0 && !(d.alinan & (1 << o.ister))) return { sonuc: 'iste', x, y, dost: i, son: yerinde };
                yerinde.doyan |= bit;
                return { sonuc: yerinde.doyan === tok ? 'vardi' : 'ver', x, y, dost: i, son: yerinde };
            }
            const e = esyalar.findIndex((o, n) => o.x === x && o.y === y && !(d.alinan & (1 << n))), alinan = e >= 0 ? d.alinan | (1 << e) : d.alinan;
            return { sonuc: T.findik && alinan === hepsi ? 'vardi' : 'yuru', x, y, esya: e, dost: -1, son: { x, y, alinan, doyan: d.doyan } };
        }
        T.dene = (yon) => {
            if (T.bitti || !YON[yon]) return { sonuc: 'yok' };
            const r = git(T, yon);
            if (r.sonuc === 'kaza') { T.kaza++; Object.assign(T, { x: bas.x, y: bas.y, alinan: 0, doyan: 0 }); } else Object.assign(T, r.son);
            if (r.sonuc === 'vardi') T.bitti = true;
            return r;
        };
        T.cozum = () => {
            const ad = (d) => [d.x, d.y, d.alinan, d.doyan].join(), ilk = { x: T.x, y: T.y, alinan: T.alinan, doyan: T.doyan }, gelen = { [ad(ilk)]: null };
            for (let sira = [ilk]; sira.length;) {
                const sonraki = [];
                for (const d of sira) {
                    for (const yon of T.tuslar) {
                        const r = git(d, yon);
                        if (r.sonuc === 'vardi') {
                            const L = [yon];
                            for (let g = gelen[ad(d)]; g; g = gelen[g.onceki]) L.unshift(g.yon);
                            return L;
                        }
                        if (r.sonuc === 'kaza' || ad(r.son) in gelen) continue;
                        gelen[ad(r.son)] = { onceki: ad(d), yon };
                        sonraki.push(r.son);
                    }
                }
                sira = sonraki;
            }
            return null;
        };
        T.ipucu = () => (T.bitti ? null : (T.cozum() || [null])[0]);
        return T;
    }

    /** Yaşın yıldızı ilerlemeye bakar, hataya bakmaz: üçte biri 1, üçte ikisi 2, hepsi 3 */
    function yildiz(yas, biten) {
        const n = YASLAR[yas].bolum.length;
        return biten >= n ? 3 : biten >= n * 2 / 3 ? 2 : biten >= n / 3 ? 1 : 0;
    }

    const M = { YON, SIRA, YASLAR, DOSTLAR, SEVER, kur, yildiz, say: (yas) => YASLAR[yas].bolum.length };
    if (typeof module !== 'undefined' && module.exports) module.exports = M;
    else kok.MinikMotor = M;
})(typeof window !== 'undefined' ? window : globalThis);
