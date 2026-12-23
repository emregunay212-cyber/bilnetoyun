/* ============================================
   Kelime Canavarları — kelime bankası (tarayıcı ve node ortak)
   --------------------------------------------
   Her satır elle denetlendi: İngilizcesi küçük harf, Türkçesi TDK yazımı ("kâğıt", "rüzgâr").
   [en, tr, resim]  resim: 1 → kelime/<en>.svg · 'ad' → kelime/<ad>.svg · '#renk' → kodla çizilen boya lekesi ·
                    '@parça' → vucut_zip resminde parlayan halka · yoksa kelime yalnız yazılı biçimlerle sorulur.
   KARISIR: resmi ya da anlamı birbirine benzeyen çiftler; aynı soruda yan yana gelmez.
   SUZGEC: ikonun rengi çocuğu yanıltmasın diye gösterirken uygulanan CSS süzgeci (dosyalar değişmez, bkz. LICENSE).
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const BANKA = {
        animals: [
            ['cat', 'kedi', 1], ['dog', 'köpek', 1], ['bird', 'kuş', 1], ['fish', 'balık', 1], ['rabbit', 'tavşan', 1], ['turtle', 'kaplumbağa', 1],
            ['butterfly', 'kelebek', 1], ['bee', 'arı', 1], ['spider', 'örümcek', 1], ['bear', 'ayı', 1], ['frog', 'kurbağa', 1], ['tiger', 'kaplan', 1],
            ['owl', 'baykuş', 1], ['fox', 'tilki', 1], ['panda', 'panda', 1], ['penguin', 'penguen', 1],
            ['horse', 'at'], ['cow', 'inek'], ['sheep', 'koyun'], ['lion', 'aslan'], ['duck', 'ördek'], ['monkey', 'maymun'],
        ],
        food: [
            ['apple', 'elma', 1], ['bread', 'ekmek', 1], ['milk', 'süt', 1], ['egg', 'yumurta', 1], ['banana', 'muz', 1], ['cake', 'pasta', 1],
            ['soup', 'çorba', 1], ['grape', 'üzüm', 1], ['carrot', 'havuç', 1], ['cherry', 'kiraz', 1], ['pizza', 'pizza', 1], ['sandwich', 'sandviç', 1],
            ['cookie', 'kurabiye', 1], ['water', 'su', 1], ['orange', 'portakal', 1], ['lemon', 'limon', 1], ['salad', 'salata', 1], ['candy', 'şeker', 1],
            ['cheese', 'peynir'], ['honey', 'bal'], ['rice', 'pirinç'],
        ],
        colors: [
            ['red', 'kırmızı', '#f0383f'], ['blue', 'mavi', '#2b7bf0'], ['green', 'yeşil', '#35b04a'], ['yellow', 'sarı', '#ffd91f'],
            ['black', 'siyah', '#25222b'], ['white', 'beyaz', '#ffffff'], ['purple', 'mor', '#8b3fd6'], ['pink', 'pembe', '#ff8cc3'],
            ['orange', 'turuncu', '#ff8a14', 'orange-renk'], ['brown', 'kahverengi', '#8a5230'], ['gray', 'gri', '#9aa1ab'], ['turquoise', 'turkuaz', '#1fc8c4'],
            ['paint', 'boya', 1], ['brush', 'fırça', 1], ['crayon', 'pastel boya', 1], ['palette', 'palet', 1],
        ],
        school: [
            ['book', 'kitap', 1], ['pencil', 'kalem', 1], ['bag', 'çanta', 1], ['ruler', 'cetvel', 1], ['scissors', 'makas', 1], ['school', 'okul', 1],
            ['notebook', 'defter', 1], ['clock', 'saat', 1], ['globe', 'yerküre', 1], ['calculator', 'hesap makinesi', 1], ['eraser', 'silgi', 1], ['glasses', 'gözlük', 1],
            ['teacher', 'öğretmen'], ['student', 'öğrenci'], ['desk', 'sıra'], ['paper', 'kâğıt'], ['lesson', 'ders'], ['board', 'tahta'],
        ],
        nature: [
            ['tree', 'ağaç', 1], ['flower', 'çiçek', 1], ['sun', 'güneş', 1], ['moon', 'ay', 1], ['star', 'yıldız', 1], ['cloud', 'bulut', 1],
            ['rain', 'yağmur', 1], ['snow', 'kar', 1], ['mountain', 'dağ', 1], ['leaf', 'yaprak', 1], ['rainbow', 'gökkuşağı', 1], ['mushroom', 'mantar', 1],
            ['cactus', 'kaktüs', 1], ['wind', 'rüzgâr', 1], ['sea', 'deniz', 1], ['snowflake', 'kar tanesi', 1], ['river', 'nehir'],
        ],
        body: [
            ['head', 'baş', '@head'], ['eye', 'göz', '@eye'], ['ear', 'kulak', '@ear'], ['nose', 'burun', '@nose'], ['mouth', 'ağız', '@mouth'], ['hand', 'el', '@hand'],
            ['foot', 'ayak', '@foot'], ['arm', 'kol', '@arm'], ['leg', 'bacak', '@leg'], ['tail', 'kuyruk', '@tail'],
            ['tooth', 'diş', 1], ['heart', 'kalp', 1], ['bone', 'kemik', 1], ['brain', 'beyin', 1],
            ['hair', 'saç'], ['finger', 'parmak'], ['neck', 'boyun'], ['knee', 'diz'],
        ],
    };

    const KARISIR = [
        'cat-owl', 'bear-panda', 'bird-duck', 'bird-owl', 'bird-penguin', 'cat-tiger', 'lion-tiger', 'fox-dog', 'horse-cow',
        'soup-salad', 'milk-water', 'bread-sandwich', 'cake-cookie', 'candy-cookie',
        'gray-white', 'gray-black', 'gray-brown', 'blue-turquoise', 'green-turquoise', 'orange-renk-brown', 'orange-renk-red', 'orange-renk-yellow', 'pink-red', 'pink-purple',
        'paint-brush', 'paint-palette', 'brush-palette', 'brush-crayon', 'paint-crayon',
        'book-notebook', 'book-lesson', 'notebook-paper', 'teacher-student', 'school-lesson', 'desk-board',
        'cloud-rain', 'cloud-snow', 'cloud-snowflake', 'rain-snow', 'rain-snowflake', 'snow-snowflake', 'tree-leaf', 'sea-river', 'cloud-wind', 'sun-star',
        'head-eye', 'head-ear', 'head-nose', 'head-mouth', 'head-hair', 'head-brain', 'head-neck', 'arm-hand', 'arm-finger', 'hand-finger', 'leg-foot', 'leg-knee', 'foot-knee', 'mouth-tooth', 'mouth-nose', 'ear-hair',
    ];

    const SUZGEC = {
        orange: 'hue-rotate(20deg) saturate(1.3)', lemon: 'hue-rotate(52deg) saturate(1.5) brightness(1.25)', grape: 'hue-rotate(-80deg)', carrot: 'hue-rotate(26deg) saturate(1.2)',
        fox: 'hue-rotate(170deg)', owl: 'hue-rotate(180deg) saturate(.6)', bear: 'hue-rotate(-115deg) saturate(1.1) brightness(.85)', panda: 'grayscale(1) contrast(1.5) brightness(1.2)',
        penguin: 'hue-rotate(-150deg) saturate(.45) brightness(.8)', mushroom: 'hue-rotate(-145deg) saturate(1.5)', cloud: 'grayscale(1) brightness(1.02) sepia(.2) hue-rotate(170deg)',
        tooth: 'grayscale(.8) brightness(1.08)', bone: 'grayscale(1) brightness(1.35)', sandwich: 'hue-rotate(40deg) saturate(.7) brightness(1.1)',
    };

    const KELIME = {}, KAT = {};
    for (const kat of Object.keys(BANKA)) {
        KAT[kat] = BANKA[kat].map(([en, tr, r, id]) => {
            const k = { id: id || en, en, tr, kat };
            if (r === 1) k.ikon = en;
            else if (r && r[0] === '#') k.renk = r;
            else if (r && r[0] === '@') k.halka = r.slice(1);
            k.resimli = !!r;
            KELIME[k.id] = k;
            return k.id;
        });
    }
    const cift = new Set();
    for (const c of KARISIR) {
        const m = c.startsWith('orange-renk-') ? ['orange-renk', c.slice(12)] : c.split('-');
        cift.add(m[0] + '|' + m[1]); cift.add(m[1] + '|' + m[0]);
    }
    const D = { KELIME, KAT, SUZGEC, karisir: (a, b) => cift.has(a + '|' + b), KARISIR };
    if (typeof module !== 'undefined' && module.exports) module.exports = D;
    else kok.Kelimeler = D;
})(typeof window !== 'undefined' ? window : globalThis);
