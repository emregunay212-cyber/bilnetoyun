/* ============================================
   Kelime Canavarları — kelime bankası (tarayıcı ve node ortak)
   --------------------------------------------
   Her satır elle denetlendi: İngilizcesi küçük harf, Türkçesi TDK yazımı ("kâğıt", "rüzgâr").
   [en, tr, resim]  resim: 1 → kelime/<en>.svg · 'ad' → kelime/<ad>.svg · '#renk' → kodla çizilen boya lekesi ·
                    '@parça' → vucut_zip resminde parlayan halka · yoksa kelime yalnız yazılı biçimlerle sorulur.
   KARISIR: resmi ya da anlamı birbirine benzeyen çiftler (yeşil pastel boya / green, dağın karı / snow); aynı soruda yan yana gelmez.
            Yeni kelimede sor: "bu resme bakan biri öteki seçeneği de doğru sayar mı?"
   BOYA: ikonun rengi çocuğu yanıltmasın diye gösterirken değişen renkler [dosyadaki, gösterilen] (dosyalar kaynaktaki hâliyle durur).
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
            ['soup', 'çorba', 1], ['grape', 'üzüm', 1], ['carrot', 'havuç', 1], ['cherry', 'kiraz', 1], ['pizza', 'pizza', 1],
            ['cookie', 'kurabiye', 1], ['water', 'su', 1], ['orange', 'portakal', 1], ['lemon', 'limon', 1], ['salad', 'salata', 1], ['candy', 'şeker', 1],
            ['sandwich', 'sandviç'], ['cheese', 'peynir'], ['honey', 'bal'], ['rice', 'pirinç'],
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
        'panda-owl', 'panda-cat', 'penguin-owl', 'cat-lion', 'cat-fox', 'bear-monkey', 'bear-dog', 'penguin-duck',
        'soup-salad', 'milk-water', 'bread-sandwich', 'cake-cookie', 'candy-cookie',
        'sandwich-cake', 'sandwich-cheese', 'sandwich-cookie', 'bread-cheese', 'pizza-cheese', 'soup-rice', 'salad-egg', 'salad-cherry', 'egg-candy', 'orange-lemon',
        'gray-white', 'gray-black', 'gray-brown', 'blue-turquoise', 'green-turquoise', 'orange-renk-brown', 'orange-renk-red', 'orange-renk-yellow', 'pink-red', 'pink-purple',
        'paint-brush', 'paint-palette', 'brush-palette', 'brush-crayon', 'paint-crayon', 'crayon-palette',
        'crayon-green', 'crayon-yellow', 'paint-blue', 'paint-red', 'paint-yellow', 'brush-red', 'brush-yellow', 'brush-blue', 'palette-yellow', 'palette-blue', 'palette-green', 'palette-red',
        'book-notebook', 'book-lesson', 'notebook-paper', 'teacher-student', 'school-lesson', 'desk-board', 'book-paper', 'notebook-lesson',
        'cloud-rain', 'cloud-snow', 'cloud-snowflake', 'rain-snow', 'rain-snowflake', 'snow-snowflake', 'tree-leaf', 'sea-river', 'cloud-wind', 'sun-star',
        'cactus-tree', 'moon-star', 'sea-wind', 'wind-river', 'mountain-snow', 'rainbow-cloud', 'snowflake-star',
        'head-eye', 'head-ear', 'head-nose', 'head-mouth', 'head-hair', 'head-brain', 'head-neck', 'arm-hand', 'arm-finger', 'hand-finger', 'leg-foot', 'leg-knee', 'foot-knee', 'mouth-tooth', 'mouth-nose', 'ear-hair', 'tail-leg', 'arm-leg',
    ];

    const YESIL = ['#4C9FE6', '#4FBF8A'], BULUT = ['#FFF0D9', '#F3F8FF'];
    const BOYA = {
        orange: [['#F4695E', '#FF9A2E'], YESIL], carrot: [['#F4695E', '#FF8F33'], YESIL], cherry: [YESIL], grape: [['#F4695E', '#9A6BE0'], YESIL], lemon: [['#F4695E', '#FFD83B']],
        fox: [['#4C9FE6', '#F5853A']], owl: [['#4C9FE6', '#B07D55']], bear: [['#4FBF8A', '#A9744A']], penguin: [['#F4695E', '#48536E']], mushroom: [['#4FBF8A', '#F4695E']],
        cloud: [BULUT], rain: [BULUT], snow: [BULUT], rainbow: [BULUT], mountain: [BULUT], tooth: [['#FFF0D9', '#FFFFFF']], bone: [['#F4695E', '#FFF3DF']],
        // panda: kafa dairesinin dışında kalan kulaklar ve göz çevresi siyah, gözbebeğinin yeri beyaz
        panda: [['fill="currentColor">', 'fill="currentColor"><radialGradient id="p" gradientUnits="userSpaceOnUse" cx="12" cy="13.4" r="10"><stop offset=".76" stop-color="#fff"/><stop offset=".76" stop-color="#332b3d"/></radialGradient>'],
            ['fill="#FFC53D"', 'fill="url(#p)"'], ['fill="#4A2C3D" class="wm-a"', 'fill="#fff"'], ['fill="#4C9FE6"', 'fill="#332b3d"']],
    };
    /** İkonun SVG metnini gösterilecek renklere boyar */
    const boya = (ad, svg) => (BOYA[ad] || []).reduce((s, [a, b]) => s.split(a).join(b), svg);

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
    const D = { KELIME, KAT, BOYA, boya, karisir: (a, b) => cift.has(a + '|' + b), KARISIR };
    if (typeof module !== 'undefined' && module.exports) module.exports = D;
    else kok.Kelimeler = D;
})(typeof window !== 'undefined' ? window : globalThis);
