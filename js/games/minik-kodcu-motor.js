/* global module */
/* ============================================
   Minik Kodcu — kurallar ve bölümler (DOM yok; Node'da da çalışır: tests/minik-kodcu-motor.mjs)
   --------------------------------------------
   Kural (sahibin isteği, 28 Ara 2026): yön tuşuna basılınca Zıp HEMEN bir kare yürür; engele, yol dışına ya da tahtanın dışına giderse
   başa döner. Yolun üstünde geri yürümek hata değildir.
     const T = MinikMotor.kur(3, 0);     yaş, bölüm (0'dan)
     T.dene('R')   → { sonuc: 'yuru' | 'vardi' | 'kaza' | 'iste', x, y, hediye, engel }
                     kaza: Zıp başa döndü, hediyeler yerine geldi ({ x, y } çarpılan kare) · iste: dost hediyesini bekliyor, Zıp yerinde kalır
     T.ipucu()     → en kısa yolun ilk yönü ('U' | 'D' | 'L' | 'R'), T.cozum() → bütün yönler
   Harita: S başlangıç · H dost · . yol · # yol dışı · e engel · g hediye (varsa dosta hepsiyle gidilir)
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
                { h: ['H..S#'], tus: 'LR' },
                { h: ['#', 'S', '.', 'H'], tus: 'UD' },
                { h: ['S.', '#H'], tus: 'RD' },
                { h: ['#.H', 'S.#'], tus: 'RU' },
            ],
        },
        // 4 yaş: dört yön, görünen yol, köşeler, yolun kıyısında engeller
        4: {
            dunya: 'oyuncak', engel: ['kupler', 'davul_sari', 'davul_kirmizi'], bolum: [
                { h: ['#e##', 'S..H', '##e#'] },
                { h: ['S.e', '#.H'] },
                { h: ['##H', '#e.', 'S..'] },
                { h: ['##e##', 'S...H', '##.##', '##e##'] },
                { h: ['H.e', '#.#', 'e.S'] },
                { h: ['S..e#', '#e..H'] },
                { h: ['#e.H', '#..#', 'S.e#'] },
                { h: ['S#..H', '...e#'] },
                { h: ['S..', 'e#.', 'H..'] },
                { h: ['H...', 'e#e.', 'S...'] },
            ],
        },
        // 5 yaş: yol çizili değil, engellerin arasından kendi yolunu bulur; sonra hediyeyi alıp dosta götürür
        5: {
            dunya: 'kar', engel: ['cam', 'buz', 'kristal'], bolum: [
                { h: ['S...', '.e..', '...H'] },
                { h: ['S.e.', '..e.', '...H'] },
                { h: ['..e..', 'S.e.H', '.....'] },
                { h: ['e...e', 'S.g.H', '.e.e.'] },
                { h: ['H..e', 'ee..', 'S...'] },
                { h: ['g..H', '..e.', 'S..e'] },
                { h: ['S..H', '.ee.', '..g.'] },
                { h: ['S.g', 'e.e', 'g.H'] },
                { h: ['S.e.H', '..e..', 'g..g.'] },
                { h: ['..g..', 'S.e.H', '..g..'] },
            ],
        },
    };
    // Dostlar bölüm bölüm değişir
    const DOSTLAR = ['tavsan', 'penguen', 'kedi', 'kaplumbaga', 'panda', 'koala', 'kopek', 'rakun', 'kuzu', 'baykus'];

    function kur(yas, no) {
        const Y = YASLAR[yas], B = Y.bolum[no], en = B.h[0].length, boy = B.h.length;
        const kare = (x, y) => (x < 0 || y < 0 || x >= en || y >= boy ? '#' : B.h[y][x]);
        const bul = (c) => { const L = []; B.h.forEach((s, y) => [...s].forEach((k, x) => { if (k === c) L.push({ x, y }); })); return L; };
        const bas = bul('S')[0], dost = bul('H')[0], hediyeler = bul('g'), hepsi = (1 << hediyeler.length) - 1;
        const T = {
            yas, no, en, boy, dunya: Y.dunya, bas, dost, hediyeler, kare,
            tuslar: SIRA.filter((y) => !B.tus || B.tus.includes(y)),
            dostAdi: DOSTLAR[(no + (yas - 3) * 3) % DOSTLAR.length],
            engelAdi: (x, y) => Y.engel[(x * 5 + y * 3 + no) % Y.engel.length],
            x: bas.x, y: bas.y, alinan: 0, kaza: 0, adim: 0, bitti: false,
        };
        // Bir adımın sonucu (durumu değiştirmez): oyun da çözücü de bunu kullanır
        function git(x, y, alinan, yon) {
            const nx = x + YON[yon][0], ny = y + YON[yon][1], k = kare(nx, ny);
            if (k === '#' || k === 'e') return { sonuc: 'kaza', x: nx, y: ny, engel: k === 'e', alinan: 0 };
            if (k === 'H') return { sonuc: alinan === hepsi ? 'vardi' : 'iste', x: nx, y: ny, alinan };
            const i = hediyeler.findIndex((g) => g.x === nx && g.y === ny);
            return { sonuc: 'yuru', x: nx, y: ny, hediye: i >= 0 && !(alinan & (1 << i)) ? i : -1, alinan: i >= 0 ? alinan | (1 << i) : alinan };
        }
        function basaDon() { T.x = bas.x; T.y = bas.y; T.alinan = 0; T.adim = 0; }
        T.dene = (yon) => {
            if (T.bitti || !YON[yon]) return { sonuc: 'yok' };
            const r = git(T.x, T.y, T.alinan, yon);
            if (r.sonuc === 'kaza') { T.kaza++; basaDon(); return r; }
            if (r.sonuc === 'iste') return r;
            T.x = r.x; T.y = r.y; T.alinan = r.alinan; T.adim++;
            if (r.sonuc === 'vardi') T.bitti = true;
            return r;
        };
        T.cozum = (x = T.x, y = T.y, alinan = T.alinan) => {
            const ilk = [x, y, alinan].join(), gelen = { [ilk]: null };
            let sira = [[x, y, alinan]];
            while (sira.length) {
                const sonraki = [];
                for (const d of sira) {
                    for (const yon of T.tuslar) {
                        const r = git(d[0], d[1], d[2], yon), a = [r.x, r.y, r.alinan].join();
                        if (r.sonuc === 'vardi') {
                            const L = [yon];
                            for (let g = gelen[d.join()]; g; g = gelen[g.onceki]) L.unshift(g.yon);
                            return L;
                        }
                        if (r.sonuc !== 'yuru' || a in gelen) continue;
                        gelen[a] = { onceki: d.join(), yon };
                        sonraki.push([r.x, r.y, r.alinan]);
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

    const M = { YON, SIRA, YASLAR, DOSTLAR, kur, yildiz, say: (yas) => YASLAR[yas].bolum.length };
    if (typeof module !== 'undefined' && module.exports) module.exports = M;
    else kok.MinikMotor = M;
})(typeof window !== 'undefined' ? window : globalThis);
