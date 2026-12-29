/* ============================================
   OYUN BAHÇESİ - Türkçe Dil Dosyası
   ============================================ */

const TR = {
    appName: 'Bilnet Oyun',
    splashSubtitle: 'Öğrenmeye Hazır Mısın?',
    splashStart: 'Oynamaya Başla!',

    // Oyun adları: data/games.json → js/catalog.js (GAME_CATALOG; ÜRETİLMİŞ, npm run catalog).
    // Ad değişikliği JSON'a yapılır; bu nesnenin arayüzü aynı (TR.games[slug] → ad).
    games: GAME_CATALOG.reduce((names, g) => { names[g.slug] = g.name; return names; }, {}),

    // Multiplayer strings
    multiplayerTitle: 'Çok Oyunculu Oyunlar',
    mp: {
        yourName: 'Adın:',
        createRoom: 'Oda Oluştur',
        joinRoom: 'Lobiye Katıl',
        quickPlay: 'Hızlı Oyun',
        back: 'Geri',
        roomSettings: 'Oda Ayarları',
        letterCount: 'Harf Sayısı:',
        turnCount: 'Tur Sayısı:',
        create: 'Oluştur ✓',
        waitingRoom: 'Bekleme Odası',
        roomCode: 'Oda Kodu:',
        waitingForOpponent: 'Rakip bekleniyor...',
        cancel: 'İptal',
        availableRooms: 'Mevcut Odalar',
        loading: 'Yükleniyor...',
        noRooms: 'Şu an açık oda yok. Yeni bir oda oluşturabilirsin!',
        refresh: 'Yenile ↻',
        join: 'Katıl',
        searching: 'Rakip aranıyor...',
        connecting: 'Bağlanıyor...',
        connectionError: 'Sunucuya bağlanılamadı!',
        writeWord: 'Kelimeni Yaz!',
        writeWordDesc: 'Rakibinin tahmin edeceği {n} harfli bir kelime yaz!',
        opponent: 'Rakip',
        send: 'Gönder ✓',
        waiting: 'Bekleniyor...',
        wordAccepted: 'Kelimen kabul edildi! Rakip bekleniyor...',
        opponentReady: 'Rakip hazır!',
        opponentLeft: 'Rakip oyundan ayrıldı!',
        yourTurn: '🟢 Senin Sıran!',
        opponentTurn: '⏳ Rakibin Sırası...',
        guess: 'Tahmin Et',
        opponentGuesses: 'Rakip tahmin',
        opponentWordTitle: 'Rakibin Kelimesi',
        yourWordTitle: 'Senin Kelimen',
        found: 'Bulunan',
        youWin: 'Kazandın!',
        youLose: 'Kaybettin!',
        draw: 'Berabere!',
        yourWord: 'Senin kelimen',
        opponentWord: 'Rakibin kelimesi',
        you: 'Sen',
        opponentLabel: 'Rakip',
        guesses: 'tahmin',
        playAgain: 'Tekrar Oyna',
        backToHub: 'Ana Sayfa',
    },

    // Seviye tamamlama
    complete: {
        perfect: 'Mükemmel!',
        great: 'Harika!',
        good: 'Aferin!',
        tryAgain: 'Tekrar Dene!',
    },

    // Butonlar
    buttons: {
        replay: 'Tekrar Oyna',
        next: 'Sonraki Seviye',
        hub: 'Oyunlar',
        back: 'Geri',
    },

    // Oyun yönergeleri
    instructions: {
        'hafiza-kartlari': 'Kapıları aç, ikiz komşuları bul!',
        'renk-eslestirme': 'Bulutun istediği rengi bul, gökkuşağını boya!',
        'sayi-sayma': 'Yolcuları say, doğru bileti seç!',
        'harf-tanima': 'Harfi kumda bul, parmağınla çiz, kaleyi yap!',
        'klavye-kasifi': 'Tıkır fotoğraf çeker, altını sen yazarsın; takılırsan yanan tuşa bak!',
        'on-parmak': 'Parmaklarını orta sıraya koy, yanan tuşa ekrandaki elin gösterdiği parmakla bas!',
        'donanim-dagi': 'Parçanın adını klavyede yaz; tavşan bir üst basamağa zıplasın!',
        'labirent-dunyasi': 'Ok tuşlarına bas ya da parmağını sürükle; yıldızları topla, bayrağa ulaş!',
        'sekil-bulmaca': 'Tahta parçayı yerine oturt, oyuncak canlansın!',
        'boyama': 'Kalemini seç, resme dokun, boya!',
        'siralama': 'Geçit alayını doğru sıraya diz, bando yürüsün!',
        'kod-macerasi': 'Köpük\'ü sandığa götür!',
        'satranc': 'Taşları öğren, rakibini mat et!',
        'matematik': 'Peteğe bak, doğru sayılı çiçeğe dokun!',
        'hece-birlestirme': 'Heceleri sırala, köprüyü kur, Kirpi karşıya geçsin!',
        'jigsaw': 'Parçaları birleştir!',
        'desen': 'Kuralı bul, eksik boncuğu tak!',
        'lego-macerasi': 'Vinci programla, parçaları yerine koy, kasabanı kur!',
        'lego-world': '3D dünyayı keşfet!',
        'penalti': 'Kaleye şut çek!',
        'penalti-mp': 'Rakibine penaltı at!',
        'tuval': 'Çiz, boya, damga bas, canlandır!',
        'sayilarla-boyama': 'Taşları aynı numaralı yuvalara döşe, gizli resim çıksın!',
        'emoji-yapici': 'Yüzün duygusunu dik, sonra kendi emojini yap!',
        'altin-avi': 'Soruyu bil, sandığı aç, en çok altını topla!',
        'tetris': 'Yamaları döndür, sıraları doldur, kilimini doku!',
        'space-waves': 'Roketinle dalga çiz, soruları bil, Ay’dan Plüton’a uç!',
        'kelimelik': 'Arkadaşınla 1v1: harfleri diz, kelime kur, en çok puanı topla!',
        'kelime-tahmin': 'Zıp’ın ya da arkadaşının sakladığı kelimeyi harf harf bul!',
        'harf-tahmin': 'Arkadaşının sakladığı kelimeyi harf harf yak, tabelası ışısın!',
        'son-kart': 'Aynı mevsimi ya da sayıyı at, elini ilk sen bitir!',
        'zindan-okcusu': 'Zıp ile zindanda oda oda ilerle: ok at, beceri seç, ekipman topla!',
        'hava-hokeyi': 'Diski duvardan sektir, gol at! Tek başına ya da arkadaşınla.',
        'ritim-kosusu': 'Tek tuşla zıpla, uç, yerçekimini çevir — bitişe ilk sen ulaş!',
        'bil-ve-fethet': 'Soruları cevapla, komşu ülkeleri fethet, tüm dünyayı ele geçir!',
        'kelime-madeni-3d': 'Kaz, üret, derine in — cevherler İngilizce soru sorar!',
        'bilgi-madencisi': 'Soruyu çöz, kancayı doğru taşa bırak, altını topla!',
        'matematik-patlatma': 'Komşu mısır tanelerini bağla, hedefi tuttur, patlat!',
        'kelime-balonu': 'Sıradaki harfin sabun köpüğünü patlat, İngilizce kelimeyi ipe as!',
        'bilgi-takimi': 'Soruları bil, takımınla tahtaları taşı, izci kampını kur!',
        'matematik-kafe': 'Zıp\'ın kafesinde kasa sende: siparişi hesapla, para üstünü ver!',
        'bilim-dedektifi': 'Büyütecinle müzenin 8 salonunu gez, saklanan kanıtları bul, vaka sınavını çöz!',
        'bilgi-ciftligi': 'Soru çöz, tohum kazan, ek — bitkiler gerçek zamanda büyür!',
        'kelime-canavarlari': 'Canavarını İngilizce kelimelerle besle, büyüt, partide yeni arkadaş kazan!',
        'eslestirme-ustasi': 'Zarfları aç, birbiriyle ilgili iki mektubu eşleştir!',
        'kelime-kurtarma': 'Harfleri bul, kelimeyi yaz; balonlu sepet yükselsin, yavruyu kurtar!',
        'bilgi-yilani': 'Doğru cevabı taşıyan meyveyi ye, uza, piknik sepetini doldur!',
        'ritim-sorulari': 'Doğru yanıtın davuluna vur, şarkıyı sen kur!',
        'kesir-2048': 'Pizza dilimlerini birleştir, müşteriye istediği kesri ver!',
        'gunluk-kelime': 'Dizgici Kunduz gazeteyi basacak ama manşette bir sözcük eksik. Harfleri diz, kolu çek!',
        'lingo': 'Anlamını oku, kelimeyi bul: tırtıl her kelimede bir boğum uzasın, sonunda kelebek olsun!',
        'minik-kodcu': 'Yön tuşuna bas, Zıp yürüsün; engele çarpmadan arkadaşına ulaş, fındıkları topla!',
        'patidoku': 'Her satıra, sütuna ve renge bir sincap koy; sincaplar birbirine değmesin!',
        'sayi-ninja': 'Kurala uyan fenerlere dokun, Zıp ile bahçeyi ışıklandır!',
        'bilgi-kulesi': 'Soruları bil, saat kulesine tırman, yedi çanı uyandır!',
        'labirent-avcisi': 'Resme bak, kelimenin harflerini labirentte sırayla topla!',
        'cevap-kosusu': 'Koş, engellerden kaç, yol ayrımında doğru tabelaya gir!',
        'bilgi-savunmasi': 'Soru çözerek enerji üret, canavarcıkları doyur, bahçeni koru!',
        'fizik-firlatma': 'Açıyı ve kuvveti ayarla, sapanla yıldızları topla!',
        'yercekimi-yolculugu': '← → ile roketi yönlendir: kırmızı ok gezegenin geldiği yanı gösterir, öbür yana kaç!',
        'kardan-adam-bahcesi': 'Kar topunu yuvarlayıp büyüt, üst üste koy, kardan adamını kur ve süsle!',
        'balon-labirenti': 'Kıvırcık\'ı geri çek, bırak: sekerek bütün balonları tek atışta patlat!',
    },

    // Kod Macerasi stringleri
    kodMacerasi: {
        up: 'Yukarı',
        down: 'Aşağı',
        left: 'Sola',
        right: 'Sağa',
        repeat: 'Tekrarla',
        play: 'Çalıştır',
        ready: 'Hazır',
        reset: 'Sıfırla',
        building: 'Kod yazılıyor...',
        executing: 'Çalıştırılıyor...',
        reached: 'Hedefe Ulaştı!',
        crashed: 'Engele Çarptı!',
        outOfBounds: 'Izgaradan Çıktı!',
        notReached: 'Hedefe Ulaşamadı!',
        blocksUsed: 'Blok',
        round: 'Tur',
        optimal: 'En Az',
        gridSize: 'Izgara Boyutu',
        program: 'Programın',
    },

    // Renkler
    colors: {
        kirmizi: { name: 'Kırmızı', hex: '#E74C3C' },
        mavi: { name: 'Mavi', hex: '#3498DB' },
        sari: { name: 'Sarı', hex: '#F1C40F' },
        yesil: { name: 'Yeşil', hex: '#2ECC71' },
        turuncu: { name: 'Turuncu', hex: '#E67E22' },
        mor: { name: 'Mor', hex: '#9B59B6' },
        pembe: { name: 'Pembe', hex: '#FF69B4' },
        kahverengi: { name: 'Kahverengi', hex: '#8B4513' },
        beyaz: { name: 'Beyaz', hex: '#FFFFFF' },
        siyah: { name: 'Siyah', hex: '#2C3E50' },
    },

    // Türk Alfabesi
    alphabet: [
        'A', 'B', 'C', 'Ç', 'D', 'E', 'F', 'G', 'Ğ', 'H',
        'I', 'İ', 'J', 'K', 'L', 'M', 'N', 'O', 'Ö', 'P',
        'R', 'S', 'Ş', 'T', 'U', 'Ü', 'V', 'Y', 'Z'
    ],

    // Harf-resim eşleştirmeleri
    letterImages: {
        'A': [
            { word: 'Araba', emoji: '🚗' },
            { word: 'Ayı', emoji: '🐻' },
            { word: 'Armut', emoji: '🍐' },
        ],
        'B': [
            { word: 'Balık', emoji: '🐟' },
            { word: 'Balon', emoji: '🎈' },
            { word: 'Böcek', emoji: '🐛' },
        ],
        'C': [
            { word: 'Ceylan', emoji: '🦌' },
            { word: 'Cam', emoji: '🪟' },
        ],
        'Ç': [
            { word: 'Çiçek', emoji: '🌸' },
            { word: 'Çilek', emoji: '🍓' },
            { word: 'Çanta', emoji: '🎒' },
        ],
        'D': [
            { word: 'Deniz', emoji: '🌊' },
            { word: 'Dondurma', emoji: '🍦' },
            { word: 'Dünya', emoji: '🌍' },
        ],
        'E': [
            { word: 'Elma', emoji: '🍎' },
            { word: 'Ev', emoji: '🏠' },
            { word: 'Ekmek', emoji: '🍞' },
        ],
        'F': [
            { word: 'Fil', emoji: '🐘' },
            { word: 'Fare', emoji: '🐭' },
        ],
        'G': [
            { word: 'Güneş', emoji: '☀️' },
            { word: 'Gül', emoji: '🌹' },
            { word: 'Gemi', emoji: '🚢' },
        ],
        'Ğ': [
            { word: 'Dağ', emoji: '⛰️' },
        ],
        'H': [
            { word: 'Havuç', emoji: '🥕' },
            { word: 'Hayvan', emoji: '🐾' },
        ],
        'I': [
            { word: 'Irmak', emoji: '🏞️' },
        ],
        'İ': [
            { word: 'İnek', emoji: '🐄' },
            { word: 'İğne', emoji: '🪡' },
        ],
        'J': [
            { word: 'Jimnastik', emoji: '🤸' },
        ],
        'K': [
            { word: 'Kedi', emoji: '🐱' },
            { word: 'Kuş', emoji: '🐦' },
            { word: 'Kelebek', emoji: '🦋' },
        ],
        'L': [
            { word: 'Lale', emoji: '🌷' },
            { word: 'Limon', emoji: '🍋' },
        ],
        'M': [
            { word: 'Muz', emoji: '🍌' },
            { word: 'Mantar', emoji: '🍄' },
            { word: 'Maymun', emoji: '🐒' },
        ],
        'N': [
            { word: 'Nota', emoji: '🎵' },
        ],
        'O': [
            { word: 'Okul', emoji: '🏫' },
            { word: 'Otobüs', emoji: '🚌' },
        ],
        'Ö': [
            { word: 'Ördek', emoji: '🦆' },
        ],
        'P': [
            { word: 'Panda', emoji: '🐼' },
            { word: 'Portakal', emoji: '🍊' },
        ],
        'R': [
            { word: 'Robot', emoji: '🤖' },
            { word: 'Roket', emoji: '🚀' },
        ],
        'S': [
            { word: 'Sincap', emoji: '🐿️' },
            { word: 'Sepet', emoji: '🧺' },
        ],
        'Ş': [
            { word: 'Şemsiye', emoji: '☂️' },
            { word: 'Şeker', emoji: '🍬' },
        ],
        'T': [
            { word: 'Tavşan', emoji: '🐰' },
            { word: 'Tren', emoji: '🚂' },
            { word: 'Top', emoji: '⚽' },
        ],
        'U': [
            { word: 'Uçak', emoji: '✈️' },
            { word: 'Uzay', emoji: '🌌' },
        ],
        'Ü': [
            { word: 'Üzüm', emoji: '🍇' },
        ],
        'V': [
            { word: 'Vapur', emoji: '⛴️' },
        ],
        'Y': [
            { word: 'Yıldız', emoji: '⭐' },
            { word: 'Yılan', emoji: '🐍' },
        ],
        'Z': [
            { word: 'Zürafa', emoji: '🦒' },
            { word: 'Zebra', emoji: '🦓' },
        ],
    },

    // Sayma nesneleri
    countingObjects: [
        { name: 'elma', emoji: '🍎' },
        { name: 'yıldız', emoji: '⭐' },
        { name: 'çiçek', emoji: '🌸' },
        { name: 'balık', emoji: '🐟' },
        { name: 'kelebek', emoji: '🦋' },
        { name: 'kalp', emoji: '❤️' },
        { name: 'balon', emoji: '🎈' },
        { name: 'araba', emoji: '🚗' },
        { name: 'kuş', emoji: '🐦' },
        { name: 'portakal', emoji: '🍊' },
    ],

    // Hafıza kartı emojileri
    memoryEmojis: [
        '🐶', '🐱', '🐰', '🦊', '🐻', '🐼',
        '🦁', '🐸', '🐧', '🦋', '🐢', '🐝',
        '🌸', '🌻', '⭐', '🍎', '🍌', '🚗',
        '✈️', '🚀', '🎈', '🌈', '🍓', '🎵',
    ],
    memoryImages: [
        'dog', 'cat', 'rabbit', 'fox', 'bear', 'panda',
        'lion', 'frog', 'penguin', 'butterfly', 'turtle', 'bee',
        'flower', 'sunflower', 'star', 'apple', 'banana', 'car',
        'airplane', 'rocket', 'balloon', 'rainbow', 'strawberry', 'music',
    ],

    // Şekiller
    shapes: {
        daire: 'Daire',
        kare: 'Kare',
        ucgen: 'Üçgen',
        dikdortgen: 'Dikdörtgen',
        yildiz: 'Yıldız',
        kalp: 'Kalp',
        oval: 'Oval',
        eskenar: 'Eşkenar Dörtgen',
    },
};
