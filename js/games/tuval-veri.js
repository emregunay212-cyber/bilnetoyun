/* ============================================
   Tuval verisi — renk takımları, fikir kartları, piksel yazı (tarayıcı ve node ortak, DOM'suz)
   --------------------------------------------
   PALETLER: 7 takım × 12 renk. İlk beş renk dar telefonda tek sırada görünenlerdir: en çok gereken renkler başta.
   FIKIRLER: "Bugün ne çizsem?" kartları. Kısa, çizilebilir, korkutmayan; marka ve bilinen karakter yok.
   HARF:     [ilk satır, 'satır/satır/…'] — 11 satırlık kutu: 0-1 şapka (İ Ö Ü Ğ), 2-8 gövde, 9-10 kuyruk (ç ş g y).
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    /* "Resmini Bilnet'e gönder" özelliği. false → düğme hiç görünmez, istek çıkmaz; Tuval'in geri kalanı aynen çalışır.
       true yapmadan önce: okul yönetimi gizlilik metnini onaylar ve `firebase deploy --only database` ile kurallar yüklenir.
       Gizlilik sayfası bu satırı okur (seo/games_data.py CIZIM_KUTUSU): true olunca "Çizim Kutusu" bölümü metne kendiliğinden
       girer (`python -X utf8 seo/build_seo.py`), false olunca çıkar. Yani özellik metinsiz açılamaz (seo/test_build_seo.py). */
    const GONDERME_ACIK = false;

    const PALETLER = [
        { id: 'temel', ad: 'Temel', renk: ['#1f1f2b', '#e8332c', '#ffd21f', '#2b7de0', '#2fae4b', '#ff8a1e', '#ff7ab8', '#8a46d6', '#8b5530', '#6cc9f5', '#9aa3ad', '#ffffff'] },
        { id: 'pastel', ad: 'Pastel', renk: ['#5b5470', '#ff9aa2', '#ffe8a3', '#a9cdf7', '#b5e8c0', '#ffc9a3', '#ffc4e1', '#cdb4f0', '#d9b99b', '#bdeef0', '#dcdce6', '#ffffff'] },
        { id: 'orman', ad: 'Orman', renk: ['#22301f', '#c4432b', '#e8c14a', '#4a7f8c', '#3c8a3a', '#d97b2b', '#8fc45a', '#1f5c3a', '#6b4226', '#a8774a', '#d6c9a0', '#f5f0dc'] },
        { id: 'deniz', ad: 'Deniz', renk: ['#0f2747', '#ff6f59', '#ffd98a', '#1f6fc4', '#1fa595', '#ffa552', '#58c7e8', '#134f8f', '#c99a6b', '#a5e6f0', '#e3f7fa', '#ffffff'] },
        { id: 'gunbatimi', ad: 'Gün batımı', renk: ['#2b1b47', '#e6394f', '#ffc53d', '#5a3b9c', '#ff7d3b', '#ff5c7a', '#a03a8f', '#ffa24d', '#7a2f4f', '#ffd9a0', '#ffb3b8', '#fff3d6'] },
        { id: 'ten', ad: 'Ten ve saç', renk: ['#2a1a14', '#f7c9a4', '#d99a6c', '#8f5a35', '#5c3520', '#ffe0c4', '#b87444', '#e0a93a', '#a3401f', '#f2928c', '#7a7580', '#e9e4de'] },
        { id: 'gri', ad: 'Gri', renk: ['#000000', '#5c5c5c', '#bdbdbd', '#2e2e2e', '#8c8c8c', '#171717', '#454545', '#747474', '#a5a5a5', '#d4d4d4', '#ebebeb', '#ffffff'] },
    ];

    const FIKIRLER = [
        'Şapkalı bir balık çiz', 'Gülen bir güneş çiz', 'Kendi evini çiz', 'Balonla uçan bir kedi çiz', 'Üç katlı bir pasta çiz',
        'Gökkuşağının altında bir ağaç çiz', 'Gözlüklü bir baykuş çiz', 'Denizde bir yelkenli çiz', 'Uyuyan bir ay çiz', 'Renkli bir kelebek çiz',
        'Atkı takmış bir kardan adam çiz', 'Dondurma külahı çiz', 'Bahçedeki çiçekleri çiz', 'Kocaman kulaklı bir fil çiz', 'Yıldızlı bir gece çiz',
        'Uzaya giden bir roket çiz', 'En sevdiğin meyveyi çiz', 'Yağmurda şemsiye çiz', 'Çizgili çorap çiz', 'Sevimli bir robot çiz',
        'Mantardan bir ev çiz', 'Suda yüzen bir ördek çiz', 'Kendi yüzünü çiz', 'En iyi arkadaşını çiz', 'Bir sepet elma çiz',
        'Uçan bir halı çiz', 'Benekli bir uğur böceği çiz', 'Oyuncak bir tren çiz', 'Ağaçta bir kuş yuvası çiz', 'Kocaman bir karpuz dilimi çiz',
        'Dans eden bir havuç çiz', 'Sincap Zıp için bir palamut çiz', 'Deniz altında bir bahçe çiz', 'Bulutların üstünde bir kale çiz', 'Kırmızı bir uçurtma çiz',
        'Uykucu bir kaplumbağa çiz', 'Ailen için bir kalp çiz', 'Bir kavanoz bal ve bir arı çiz', 'Çilekli bir kek çiz', 'Okul çantanı çiz',
        'Müzik çalan bir kurbağa çiz', 'Kumdan bir kale çiz', 'Üç gözlü sevimli bir uzaylı çiz', 'Karlı bir dağ çiz', 'Rengârenk bir balon demeti çiz',
        'Kendi bayramlığını tasarla', 'Yavrularıyla bir tavuk çiz', 'Sihirli bir ayakkabı çiz', 'Papatyadan bir taç çiz', 'Bir köpek ve kulübesini çiz',
        'Üzgün değil, gülen bir bulut çiz', 'Kitap okuyan bir ayı çiz', 'Yeşil bir dinozor yavrusu çiz', 'Sabah kahvaltını çiz', 'Işık saçan bir deniz feneri çiz',
        'Rengârenk düğmeler çiz', 'Bisiklete binen bir zebra çiz', 'Kendi oyuncağını icat et', 'Benekli bir fincan çiz', 'Aynayı aç, bir kar tanesi çiz',
    ];

    const SAPKA = '#..#/..../', HARF = {};
    const G = {   // büyük harf gövdeleri (satır 2-8)
        A: '.##./#..#/#..#/####/#..#/#..#/#..#', B: '###./#..#/#..#/###./#..#/#..#/###.', C: '.##./#..#/#.../#.../#.../#..#/.##.', D: '###./#..#/#..#/#..#/#..#/#..#/###.',
        E: '####/#.../#.../###./#.../#.../####', F: '####/#.../#.../###./#.../#.../#...', G: '.##./#..#/#.../#.##/#..#/#..#/.##.', H: '#..#/#..#/#..#/####/#..#/#..#/#..#',
        I: '###/.#./.#./.#./.#./.#./###', J: '...#/...#/...#/...#/...#/#..#/.##.', K: '#..#/#..#/#.#./##../#.#./#..#/#..#', L: '#../#../#../#../#../#../###',
        M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#..#/##.#/##.#/#.##/#.##/#..#/#..#', O: '.##./#..#/#..#/#..#/#..#/#..#/.##.', P: '###./#..#/#..#/###./#.../#.../#...',
        Q: '.##./#..#/#..#/#..#/#..#/#.#./.#.#', R: '###./#..#/#..#/###./#.#./#..#/#..#', S: '.###/#.../#.../.##./...#/...#/###.', T: '#####/..#../..#../..#../..#../..#../..#..',
        U: '#..#/#..#/#..#/#..#/#..#/#..#/.##.', V: '#...#/#...#/#...#/#...#/.#.#./.#.#./..#..', W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
        Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '####/...#/..#./..#./.#../#.../####',
        0: '.##./#..#/#..#/#..#/#..#/#..#/.##.', 1: '.#./##./.#./.#./.#./.#./###', 2: '.##./#..#/...#/..#./.#../#.../####', 3: '###./...#/...#/.##./...#/...#/###.',
        4: '#..#/#..#/#..#/####/...#/...#/...#', 5: '####/#.../#.../###./...#/...#/###.', 6: '.##./#.../#.../###./#..#/#..#/.##.', 7: '####/...#/..#./..#./.#../.#../.#..',
        8: '.##./#..#/#..#/.##./#..#/#..#/.##.', 9: '.##./#..#/#..#/.###/...#/...#/.##.', '!': '#/#/#/#/#/./#', '?': '.##./#..#/...#/..#./.#../..../.#..', '+': '.../.../.#./###/.#./.../...',
        '-': '.../.../.../###/.../.../...', '.': './././././#/#', ',': '../../../../../.#/#.', ':': './#/#/./#/#/.', '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.', "'": '#/#/./././././.', '=': '.../.../###/.../###/.../...',
    };
    for (const h in G) HARF[h] = [2, G[h]];
    const K = {   // küçük harfler: [ilk satır, gövde]
        a: [4, '.##./...#/.###/#..#/.###'], b: [2, '#.../#.../###./#..#/#..#/#..#/###.'], c: [4, '.##/#../#../#../.##'], d: [2, '...#/...#/.###/#..#/#..#/#..#/.###'],
        e: [4, '.##./#..#/####/#.../.##.'], f: [2, '.##/#../###/#../#../#../#..'], g: [4, '.###/#..#/#..#/#..#/.###/...#/.##.'], h: [2, '#.../#.../###./#..#/#..#/#..#/#..#'],
        'ı': [4, '#/#/#/#/#'], i: [2, '#/./#/#/#/#/#'], j: [2, '.#/../.#/.#/.#/.#/.#/.#/#.'], k: [2, '#.../#.../#..#/#.#./##../#.#./#..#'], l: [2, '#./#./#./#./#./#./.#'],
        m: [4, '##.#./#.#.#/#.#.#/#.#.#/#.#.#'], n: [4, '###./#..#/#..#/#..#/#..#'], o: [4, '.##./#..#/#..#/#..#/.##.'], p: [4, '###./#..#/#..#/#..#/###./#.../#...'],
        q: [4, '.###/#..#/#..#/#..#/.###/...#/...#'], r: [4, '#.#/##./#../#../#..'], s: [4, '.###/#.../.##./...#/###.'], t: [2, '.#./.#./###/.#./.#./.#./.##'],
        u: [4, '#..#/#..#/#..#/#..#/.###'], v: [4, '#.#/#.#/#.#/#.#/.#.'], w: [4, '#...#/#.#.#/#.#.#/#.#.#/.#.#.'], x: [4, '#.#/#.#/.#./#.#/#.#'],
        y: [4, '#..#/#..#/#..#/#..#/.###/...#/.##.'], z: [4, '####/..#./.#../#.../####'],
    };
    Object.assign(HARF, K);
    HARF['Ç'] = [2, G.C + '/..#./.#..'];
    HARF['Ş'] = [2, G.S + '/..#./.#..'];
    HARF['Ö'] = [0, SAPKA + G.O];
    HARF['Ü'] = [0, SAPKA + G.U];
    HARF['İ'] = [0, '.#./.../' + G.I];
    HARF['Ğ'] = [0, '#..#/.##./..../.##./#.../#.##/#..#/#..#/.##.'];
    HARF['ç'] = [4, K.c[1] + '/.#./#..'];
    HARF['ş'] = [4, K.s[1] + '/..#./.#..'];
    HARF['ö'] = [2, SAPKA + K.o[1]];
    HARF['ü'] = [2, SAPKA + K.u[1]];
    HARF['ğ'] = [1, '#..#/.##./..../' + K.g[1]];

    /** Yarı boya kendiliğinden inince bozulan damgalar: küçüğü elle çizili (bayrağın yıldızı beş uçlu kalsın) */
    const KUCUK = {
        'turk-bayragi': { renk: { K: 0x1a80612, '.': 0x1e30a17, '#': 0x1ffffff, '+': 0x1f4a2a7 }, satir: [
            'KKKKKKKKKKKKKKKKKKKKKKKK',
            'K......................K',
            'K......................K',
            'K......................K',
            'K.....###+.............K',
            'K....##.......#........K',
            'K...##........###......K',
            'K...##......####.......K',
            'K...##......####.......K',
            'K...##........###......K',
            'K....##.......#........K',
            'K.....###+.............K',
            'K......................K',
            'K......................K',
            'K......................K',
            'KKKKKKKKKKKKKKKKKKKKKKKK',
        ] },
    };

    const api = { GONDERME_ACIK, PALETLER, FIKIRLER, HARF, KUCUK };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else kok.TuvalVeri = api;
})(typeof window !== 'undefined' ? window : globalThis);
