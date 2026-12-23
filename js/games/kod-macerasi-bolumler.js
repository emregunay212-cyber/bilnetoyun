/* ============================================
   Kod Macerası bölümleri — 6 dünya x 5 bölüm (tarayıcı ve node ortak)
   --------------------------------------------
   Harita işaretleri ve blok yazımı: js/games/kod-macerasi-motor.js başlığı.
   bloklar: 'ok' | 'tekrar' | 'paket' | 'hepsi'      yuva: konabilecek en çok blok (paketin içi dahil)
   cozum / paket: kayıtlı en kısa çözüm; hedef = blok sayısı (elle yazılmaz)
   ilk: bölüm açılınca Köpük'ün sözü      rehber: sıradaki düğme parlar (yeni öğenin ilk bölümü)      hazir: önceden dolu paket
   Kanıt: tests/kod-macerasi-motor.mjs (her çözüm çalışır, her hedef gerçekten en kısadır, yuva yeter).
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const DUNYALAR = [
        {
            ad: 'Kum Koyu', bloklar: 'ok', bolumler: [
                { harita: ['....', 'B.S.', '....'], yuva: 4, cozum: 'RR', rehber: true, ilk: 'Sandığa gidelim! Parlayan oka bas.' },
                { harita: ['.S..', '.#..', '..B.'], yuva: 5, cozum: 'UUL', ilk: 'Kaya yolu kapatıyor. Yanından dolaşalım.' },
                { harita: ['.B..', '##..', 'S..#'], yuva: 7, cozum: 'RDDLL', ilk: 'Sandık aşağıda. Açık yolu bul!' },
                { harita: ['...#B', '.#...', 'S..#.', '#...#'], yuva: 8, cozum: 'DLLDLL', ilk: 'Yolu parmağınla izle, sonra blokları diz.' },
                { harita: ['S.#B.', '#.#..', '.....', '.#..#'], yuva: 9, cozum: 'DDLLUUL', ilk: 'Bazen önce sandıktan uzaklaşmak gerekir.' },
            ],
        },
        {
            ad: 'İnci Bahçesi', bloklar: 'ok', bolumler: [
                { harita: ['.....', '..o..', '.B#S.', '.....'], yuva: 6, cozum: 'URRD', rehber: true, ilk: 'Sandık inciyle açılır. Önce inciyi alalım!' },
                { harita: ['..#..', '.oB#S', '.....', '#...#'], yuva: 8, cozum: 'LDRRRU', ilk: 'İnci bir yanda, sandık öbür yanda.' },
                { harita: ['...o.', '.#..#', 'SoB..', '#...#'], yuva: 10, cozum: 'UURDDLLL', ilk: 'Hangi inci önce? Kısa yolu bul.' },
                { harita: ['B..#.', '.#...', 'o.#.S', '.....'], yuva: 10, cozum: 'DDRDRRUR', ilk: 'İki yol var, biri daha kısa.' },
                { harita: ['.o...', 'B#.o.', '.#...', '.S.o#'], yuva: 11, cozum: 'URRRDDDLL', ilk: 'Üç inci var. Bir tur atalım!' },
            ],
        },
        {
            ad: 'Dalga Yolu', bloklar: 'tekrar', bolumler: [
                { harita: [' .  # ', 'B....S', ' #  . '], yuva: 4, cozum: '5(R)', rehber: true, ilk: 'Aynı adım beş kez mi? Tekrarla kutusu yapsın!' },
                { harita: ['S#  . ', '.   # ', '. #   ', '.....B'], yuva: 6, cozum: '5(L)3(U)', ilk: 'İki düz yol, iki Tekrarla kutusu.' },
                { harita: ['#  S #', '  ..  ', ' .. # ', 'B.    '], yuva: 5, cozum: '3(RU)', ilk: 'Merdiven! Kutunun içine iki ok koy.' },
                { harita: [' # ..B', ' ... #', 'S.  # '], yuva: 6, cozum: '3(LLD)', ilk: 'Hangi adımlar hep aynı sırayla geliyor?' },
                { harita: ['  # # ', 'S....B', '  o o ', ' #   #'], yuva: 7, cozum: '3(LDUL)', ilk: 'İnciler çukurda. İn, çık, devam et!' },
            ],
        },
        {
            ad: 'Akıntı', bloklar: 'ok', bolumler: [
                { harita: ['  ..  ', 'B.>>.S', '  #.  '], yuva: 5, cozum: 'RRR', rehber: true, ilk: 'Akıntıya basınca su beni ok yönünde taşır.' },
                { harita: ['.B#.S.', '.v#^.#', '.v#^##', 'o>>^  '], yuva: 8, cozum: 'LDDDRR', ilk: 'Kaydırak hızlı ama inci nerede?' },
                { harita: ['..^.v.', '..^.v#', 'B.^ov.', '..^.vS'], yuva: 9, cozum: 'RRRDDRR', ilk: 'İki akıntı: biri yukarı, biri aşağı taşır.' },
                { harita: ['B.....', '#v#v#v', '.<#v.<', 'S.o>..'], yuva: 9, cozum: 'RDDRRLL', ilk: 'Üç kaydırak var. Doğrusunu okları izleyip bul.' },
                { harita: ['S.<<<.', '.#.#.^', 'o.v.#^', '..>.B^'], yuva: 9, cozum: 'RLLDDUU', ilk: 'Akıntıya karşı yürüyemem. Ters yönü dene!' },
            ],
        },
        {
            ad: 'İstiridye Kapısı', bloklar: 'ok', bolumler: [
                { harita: ['  # . ', ' #... ', 'DBKS# ', ' ..   '], yuva: 6, cozum: 'LRRR', rehber: true, ilk: 'Mor istiridye uyuyor. Mor düğme onu uyandırır!' },
                { harita: ['..#...', '.B#.#.', '..K.S.', 'D##...', '..#...'], yuva: 10, cozum: 'DLDURRRR', ilk: 'Önce düğme, sonra kapı.' },
                { harita: ['#S# ..', '#k#D..', '#..B..', '###K##', ' ..d. '], yuva: 12, cozum: 'UDDDUULLUU', ilk: 'Her düğme kendi rengindeki istiridyeyi uyandırır.' },
                { harita: ['  .. S', ' .## K', 'D....B', '  .   '], yuva: 8, cozum: '5(L)5(R)2(U)', bloklar: 'tekrar', ilk: 'Uzun yol! Tekrarla kutusu geri geldi.' },
                { harita: ['   ## ', 'S  #D ', 'o ... ', '. .. #', 'KB.   '], yuva: 11, cozum: '3(RU)3(DL)L3(U)', bloklar: 'tekrar', ilk: 'Merdiveni çık, düğmeye bas, geri in.' },
            ],
        },
        {
            ad: 'Işıklı Mağara', bloklar: 'hepsi', bolumler: [
                { harita: ['  # S #', ' ....  ', 'B.. #  '], yuva: 5, cozum: 'PP', paket: 'RRU', hazir: 'RRU', bloklar: 'paket', rehber: true, ilk: 'Paketin içinde üç adım var. Onu iki kez çağır!' },
                { harita: ['#  #..B', '  ##.# ', ' #... #', '...#   ', 'S  .  #'], yuva: 9, cozum: 'PDPP', paket: 'LLD', bloklar: 'paket', ilk: 'Bu kez paketi sen doldur, sonra çağır.' },
                { harita: ['# o.B #', '  # . #', ' #D..  ', '    K# ', ' #  S  '], yuva: 10, cozum: '2(LLPD)', paket: 'RRD', ilk: 'Paket, Tekrarla kutusunun içine de girer.' },
                { harita: ['# o o #', 'Bv.v.vS', '.v.v.v.', '.......', '#  #  #'], yuva: 10, cozum: '3(RRPD)', paket: 'UUU', ilk: 'Akıntı aşağı taşır, paket yukarı çıkarır.' },
                { harita: ['  #   S', ' #  # K', 'B.....^', ' . . . ', '#o#D#o#'], yuva: 11, cozum: '3(RDDP)U', paket: 'UUR', ilk: 'Son sandık! Öğrendiğin her şeyi kullan.' },
            ],
        },
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = DUNYALAR;
    else kok.KmBolumler = DUNYALAR;
})(typeof window !== 'undefined' ? window : globalThis);
