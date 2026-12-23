/* ============================================
   Sayı Ninja — 5 bahçe × 5 bölüm, bölüm başına 8 dalga (kurallar ve uçuş: motor.js)
   --------------------------------------------
   dalgalar: 'diziliş desen' — desende o: yakılacak, x: çeldirici, soldan sağa (oyunda rastgele aynalanır, sayılar her seferinde değişir).
   Doğrular çoğu dalgada yan yanadır: tek şeritle toplanabilir; aradaki x'ler şeridi kıvırtır.
   kurallar + sira: dalganın hangi kuralla geldiği. ucus: ilk ve son dalganın uçuş süresi (sn). ruzgar: salınım (0-1).
   gec: sayının açılma gecikmesi (sn). pasta: ilk kaç dalgada kesrin yanında pasta resmi durur. ipucu: bölüm başındaki tek cümle.
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const BAHCELER = [
        {
            ad: 'Bambu Bahçesi', adNin: 'Bambu Bahçesi\'nin', slug: 'bambu', konu: 'Çift, tek, büyük, küçük',
            bolumler: [
                { ad: 'Çift sayılar', kurallar: ['cift:20'], ucus: [4.6, 3.9], ipucu: 'Fenere dokun ya da parmağını kaydır.', palamut: 'Yanlış fener 1 palamut götürür. Bitmesin!', kart: 3.6,      // kart: kural kartı kaç sn kalır (dört satır okunacak)
                    dalgalar: ['sira oxox', 'sira xoox', 'sira oxxo', 'sira xooxo', 'sira ooxxo', 'sira xoooxx', 'sira oxxooo', 'sira xoooxo'] },
                { ad: 'Tek sayılar', kurallar: ['tek:20'], ucus: [4.4, 3.8], ipucu: 'Üç feneri tek çizgide yak: zincir puanı!',
                    dalgalar: ['sira xoxo', 'yelpaze xoox', 'yelpaze ooxxo', 'sira xoooxx', 'yelpaze oxoox', 'yelpaze xxoooo', 'sira oxxoox', 'yelpaze oooxxo'] },
                { ad: '10\'dan büyük', kurallar: ['buyuk:10:30'], ucus: [4.2, 3.7],
                    dalgalar: ['sira ooxx', 'yelpaze xoxo', 'sira oxxoo', 'yelpaze xooox', 'yelpaze oxxoox', 'sira xoooxx', 'sira xooxxo', 'yelpaze ooxxxoo'] },
                { ad: '20\'den küçük', kurallar: ['kucuk:20:45'], ucus: [4.1, 3.6],
                    dalgalar: ['yelpaze oxxo', 'sira xoxoo', 'yelpaze ooxxo', 'merdiven xxooo', 'yelpaze xoooxx', 'sira oxoxxo', 'merdiven ooxoox', 'yelpaze xooxoox'] },
                { ad: 'Çift ve tek', kurallar: ['cift:50', 'tek:50'], sira: [0, 0, 1, 1, 0, 0, 1, 1], ucus: [4.1, 3.6], ipucu: 'Kural değişecek, yukarıya bak!',
                    dalgalar: ['sira oxxo', 'yelpaze xooxo', 'sira oxox', 'yelpaze ooxxo', 'merdiven xoooxx', 'yelpaze oxxooo', 'merdiven ooxoxx', 'yelpaze xooxxoo'] },
            ],
        },
        {
            ad: 'Kiraz Köprüsü', adNin: 'Kiraz Köprüsü\'nün', slug: 'kiraz', konu: 'Bir sayının katları',
            bolumler: [
                { ad: '5\'in katları', kurallar: ['kat:5:50'], ucus: [4.2, 3.7], ruzgar: 0.6, ipucu: 'Rüzgâr çıktı: fenerler birlikte sallanıyor.',
                    dalgalar: ['sira oxxo', 'yelpaze xoox', 'sira ooxxo', 'yelpaze xoooxx', 'merdiven oxoxo', 'yelpaze ooxxxo', 'zikzak xoxoox', 'yelpaze xxooxoo'] },
                { ad: '3\'ün katları', kurallar: ['kat:3:36'], ucus: [4.2, 3.7], ruzgar: 0.7,
                    dalgalar: ['sira xoox', 'yelpaze oxxo', 'zikzak oxoxo', 'sira xxooo', 'yelpaze oxxoox', 'merdiven xoooxx', 'yelpaze ooxxoxo', 'zikzak xoxoxox'] },
                { ad: '4\'ün katları', kurallar: ['kat:4:40'], ucus: [4.1, 3.6], ruzgar: 0.8,
                    dalgalar: ['yelpaze oxox', 'sira xooxx', 'zikzak ooxox', 'yelpaze xxooox', 'merdiven oxxxoo', 'yelpaze oooxxx', 'sira xoxxooo', 'zikzak oxoxoxx'] },
                { ad: '6\'nın katları', kurallar: ['kat:6:60'], ucus: [4.1, 3.5], ruzgar: 0.9,
                    dalgalar: ['sira xoxo', 'yelpaze xxoox', 'merdiven ooxxx', 'zikzak xoxoxo', 'yelpaze ooxxxo', 'sira xoooxx', 'yelpaze oxxooox', 'merdiven xoooxxo'] },
                { ad: '3 ve 4\'ün katları', kurallar: ['kat:3:36', 'kat:4:40'], sira: [0, 0, 1, 1, 0, 0, 1, 1], ucus: [4.1, 3.5], ruzgar: 1, ipucu: '12 hem 3\'ün hem 4\'ün katı!',
                    dalgalar: ['sira oxox', 'yelpaze xooxx', 'sira xxoo', 'zikzak ooxxo', 'yelpaze xoooxx', 'merdiven oxxoxo', 'yelpaze ooxxxoo', 'zikzak xoooxxo'] },
            ],
        },
        {
            ad: 'Nilüfer Gölü', adNin: 'Nilüfer Gölü\'nün', slug: 'gol', konu: 'İşlemler ve kare sayılar',
            bolumler: [
                { ad: 'Sonucu 12', kurallar: ['sonuc:12'], ucus: [4.8, 4.2], ipucu: 'Fenerlerde işlem var. Önce hesapla.',
                    dalgalar: ['sira oxxo', 'yelpaze xoox', 'kopru oxxo', 'sira ooxxo', 'kopru xooox', 'yelpaze oxxoo', 'kopru oxxxoo', 'yelpaze xoooxx'] },
                { ad: 'Sonucu 10', kurallar: ['sonuc:10'], ucus: [4.7, 4.1], ruzgar: 0.4,
                    dalgalar: ['sira xoxo', 'kopru oxxo', 'yelpaze xxoo', 'kopru xooox', 'zikzak oxoxo', 'kopru ooxxxo', 'yelpaze xoooxx', 'kopru oxxooo'] },
                { ad: 'Sonucu 24', kurallar: ['sonuc:24'], ucus: [4.8, 4.2],
                    dalgalar: ['yelpaze oxox', 'kopru xoox', 'sira oxxoo', 'kopru ooxxo', 'vadi xoooxx', 'kopru oxxxoo', 'yelpaze xxooox', 'kopru ooxxoo'] },
                { ad: 'Kare sayılar', kurallar: ['kare'], ucus: [4.1, 3.5], ruzgar: 0.4, ipucu: '3 × 3 = 9. Demek ki 9 kare sayı.',
                    dalgalar: ['sira oxxo', 'kopru xoox', 'yelpaze oxxoo', 'vadi xooox', 'kopru ooxxxo', 'yelpaze xxoooxx', 'kopru oxxooox', 'vadi ooxxxoo'] },
                { ad: 'Karışık göl', kurallar: ['sonuc:12', 'kare', 'sonuc:24'], sira: [0, 0, 1, 1, 1, 2, 2, 2], ucus: [4.6, 4.0], ruzgar: 0.4, ipucu: 'Kural değişecek, yukarıya bak!',
                    dalgalar: ['sira oxxo', 'kopru xooox', 'yelpaze oxoxo', 'vadi xxooox', 'kopru ooxxxoo', 'sira oxxo', 'kopru ooxxo', 'yelpaze xoooxx'] },
            ],
        },
        {
            ad: 'Kızıl Akçaağaç', adNin: 'Kızıl Akçaağaç\'ın', slug: 'akca', konu: 'Asal, bileşik ve 7\'nin katları',
            bolumler: [
                { ad: 'Asal sayılar', kurallar: ['asal:20'], ucus: [4.2, 3.7], ruzgar: 0.3, ipucu: 'İki sıra fener geliyor. 1 asal değildir!',
                    dalgalar: ['sira oxxo', 'yelpaze xoox', 'iki oxxxoo', 'kopru xooox', 'iki xoxoox', 'yelpaze ooxxxo', 'iki xxooxoo', 'cember oooxxx'] },
                { ad: 'Büyük asallar', kurallar: ['asal:40'], ucus: [5.4, 4.7], gec: 0.5, ruzgar: 0.3, ipucu: 'Sayılar birazdan görünecek. Acele etme.',
                    dalgalar: ['sira xoox', 'iki oxxxoo', 'yelpaze oxxoo', 'cember xoooxx', 'iki oxoxxo', 'kopru xxoooxx', 'iki ooxxoox', 'cember oooxxxx'] },
                { ad: 'Bileşik sayılar', kurallar: ['bilesik:40'], ucus: [5.2, 4.5], gec: 0.5, ruzgar: 0.4,
                    dalgalar: ['yelpaze oxxo', 'iki xoxoox', 'sira xooox', 'cember ooxxxo', 'iki oxxooxo', 'vadi xoooxxo', 'iki xooxxoo', 'cember ooooxxx'] },
                { ad: '7\'nin katları', kurallar: ['kat:7:70'], ucus: [5.1, 4.4], gec: 0.5, ruzgar: 0.5,
                    dalgalar: ['sira xoxo', 'iki oxxxoo', 'cember ooxxxo', 'yelpaze xxooox', 'iki xooxoox', 'cember xoooxx', 'iki oxxoxoxo', 'kopru xxooooxx'] },
                { ad: 'Asal ve kare', kurallar: ['asal:40', 'kare'], sira: [0, 0, 1, 1, 0, 0, 1, 1], ucus: [5.1, 4.3], gec: 0.4, ruzgar: 0.5, ipucu: 'Kural değişecek, yukarıya bak!',
                    dalgalar: ['yelpaze oxxo', 'iki xooxox', 'sira ooxxo', 'cember xoooxx', 'iki oxxoxoo', 'cember ooxxxo', 'iki xoxooxo', 'kopru xxoooox'] },
            ],
        },
        {
            ad: 'Fener Şenliği', slug: 'senlik', konu: 'Kesirleri karşılaştırma',
            bolumler: [
                { ad: '1/2\'den büyük', kurallar: ['kbuyuk:1/2'], ucus: [4.8, 4.0], pasta: 5, ipucu: 'Resme bak: yarısından çoğu dolu mu?',
                    dalgalar: ['sira oxxo', 'yelpaze xoox', 'kopru oxxo', 'sira xooox', 'yelpaze ooxxo', 'zikzak oxoxxo', 'kopru xoooxx', 'yelpaze ooxxxoo'] },
                { ad: '1/2\'den küçük', kurallar: ['kkucuk:1/2'], ucus: [4.6, 3.8], pasta: 3, ruzgar: 0.3,
                    dalgalar: ['sira xoxo', 'kopru oxxo', 'yelpaze xooox', 'iki oxxoox', 'cember ooxxxo', 'yelpaze xxoooxx', 'iki xooxxoo', 'kopru ooxxxoo'] },
                { ad: '1/2\'ye eşit', kurallar: ['kesit:1/2'], ucus: [4.6, 3.8], pasta: 3, ruzgar: 0.3, ipucu: 'Üstteki sayı, alttakinin yarısı mı?',
                    dalgalar: ['yelpaze xoox', 'sira ooxxo', 'kopru xooxo', 'iki oxxoxo', 'cember oooxxx', 'yelpaze xxoooxx', 'iki oxxoxoo', 'vadi ooxxxxoo'] },
                { ad: '3/4\'ten büyük', kurallar: ['kbuyuk:3/4'], ucus: [4.6, 3.7], pasta: 3, ruzgar: 0.4,
                    dalgalar: ['sira oxxo', 'yelpaze xxoo', 'kopru oxxxo', 'cember xooxxx', 'iki oxxxoox', 'yelpaze xxoooxx', 'iki xoxxoxo', 'cember oooxxxxx'] },
                { ad: 'Büyük şenlik', kurallar: ['kbuyuk:1/2', 'kesit:1/2', 'kkucuk:1/2', 'kbuyuk:3/4'], sira: [0, 0, 1, 1, 2, 2, 3, 3], ucus: [4.2, 3.4], ruzgar: 0.5, ipucu: 'Bütün kesir kuralları bir arada!',
                    dalgalar: ['yelpaze oxxo', 'iki xoxooxo', 'sira xoox', 'cember ooxxxxo', 'kopru xoooxx', 'iki ooxxxoox', 'yelpaze xxooox', 'iki ooxxxxooo'] },
            ],
        },
    ];
    const BOLUMLER = BAHCELER.flatMap((b, i) => b.bolumler.map((x, j) => ({ ...x, no: `${i + 1}-${j + 1}`, bahce: i + 1, sirasi: j + 1 })));
    const Tablo = { BAHCELER, BOLUMLER, bul: (b, n) => BOLUMLER[(b - 1) * 5 + n - 1] };
    if (typeof module !== 'undefined' && module.exports) module.exports = Tablo; else kok.SayiBolumler = Tablo;
}(typeof window !== 'undefined' ? window : globalThis));
