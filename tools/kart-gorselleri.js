/* ============================================
   Hub kart görselleri — assets/images/ekran/<slug>.jpg → assets/images/kart/<slug>.webp (256×256)
   ============================================
   Hub kartında oyunun kendi ekranı sağ üstteki halkanın içinde daire olarak görünür (css/hub.css "Oyun görüntüsü
   halkada", js/app.js createGameCard). 1200×630 ekran görüntüsü kartta ~100 px'lik daireye iner; tam boy jpg'yi
   indirmek yerine kare kırpılmış küçük bir webp üretilir (~10 KB). Görüntü oyunun KENDİ ekranıdır
   (tools/oyun-goruntuleri.js çeker); bu araç yalnız kırpar ve küçültür. Bağımlılık: @playwright/test (Chromium
   tuvali — webp kodlayıcı tarayıcıda), başka paket yok.

   Kullanım:
     npm run kart-gorselleri              # eksik kart görsellerini üretir
     npm run kart-gorselleri -- --all     # hepsini yeniden üretir (ekran görüntüsü ya da ODAK değişince)
     npm run kart-gorselleri -- --only harf-tanima,penalti
   Sonra: npm run catalog  (js/catalog.js'te `kart: true` yalnız dosyası olan oyunlara yazılır; dosyası olmayan
   oyunun kartı yalnız ikonla kalır — yalnız-online oyunlar gibi).

   Kırpma: kare; varsayılan ekran görüntüsünün tam yüksekliği, yatayda ortası. Oyunun asıl görüntüsü ortada değilse
   ODAK'a yazılır ve `-- --only <slug>` ile yeniden üretilir: x / y = kare pencerenin konumu (0 = sol/üst kenar,
   0.5 = orta, 1 = sağ/alt kenar), olcek = pencerenin kısa kenara oranı (1 = tam yükseklik, 0.6 = yakınlaştır).
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..');
const KAYNAK_REL = 'assets/images/ekran';
const HEDEF_REL = 'assets/images/kart';
const BOY = 256;          // 100 CSS px'lik daire × 2,5 yoğunluk payı
const KALITE = 0.8;

// Kırpma penceresi (varsayılan { x: 0.5, y: 0.5, olcek: 1 }). Oyun alanı ortada değilse ya da küçük kalıyorsa.
const ODAK = {
    'ates-buz': { x: 0.094, y: 1, olcek: 0.3 },               // Ateş ve Buz yan yana
    'space-waves': { x: 0.1, y: 0.45, olcek: 0.42 },   // roket ve ışık izi
    'obur-delik': { x: 0.5, y: 0.6, olcek: 0.55 },            // gözlü delik, yaya geçidi ve arabalar
    'kardan-adam-bahcesi': { x: 0.57, y: 0.52, olcek: 0.55 }, // karakter ve karlı çamlar
    'labirent-dunyasi': { x: 0.42, y: 0.48, olcek: 0.6 },     // karakter, çim duvar ve ağaçlar
    'kelimelik': { x: 0.275, y: 0.5, olcek: 0.52 },            // tahtanın dolu yeri: MASA, SAHA, ELA
    'gunluk-kelime': { x: 0.437, y: 0.079, olcek: 0.28 },       // Dizgici Kunduz gazetenin başında
    'lingo': { x: 0.353, y: 0.235, olcek: 0.49 },             // tırtılın yüzü ve ön boğumlar
    'emoji-yapici': { x: 0.03, y: 1, olcek: 0.8 },            // kasnaktaki yüz ve Koala
    'klavye-kasifi': { x: 0.012, y: 0.37, olcek: 0.46 },      // daktilonun başındaki Tıkır
    'kelime-tahmin': { x: 0.27, y: 0.35, olcek: 0.5 },        // çiçekli ve tomurcuklu saksılar
    'harf-tahmin': { x: 0.1, y: 0.2, olcek: 0.53 },        // yanan üç ampul ve tente
    'patidoku': { x: 0.436, y: 0.19, olcek: 0.5 },            // üç Zıp, çarpılar ve renkli kareler
    'yercekimi-yolculugu': { x: 0.485, y: 0.88, olcek: 0.6 }, // roket
    'yapboz': { x: 0.086, y: 1, olcek: 0.8 },                 // kızıl pandanın yüzü, parça çizgileri
    'ritim-kosusu': { x: 0.3 },                                // küp + engel
    'sayi-ninja': { x: 0.38, y: 0.02, olcek: 0.6 },   // fenere konmuş Zıp + yanan 15 ve 40
    'zipla-topla': { x: 0.34, y: 0.51, olcek: 0.5 },          // sincap Zıp + palamutlar
    'penalti': { x: 0.42, y: 0.97, olcek: 0.62 },             // Zıp + top + kaleci
    'lego-world': { x: 0.57, y: 0.1, olcek: 0.62 },           // okul + Zıp
    'zindan-okcusu': { x: 0.48, y: 0.77, olcek: 0.36 },        // yayını germiş Zıp + uçan ok
    'fizik-firlatma': { x: 0.02, y: 0.86, olcek: 0.62 },       // sapanı geren Zıp
    'buz-kulesi': { x: 0.485, y: 0.62, olcek: 0.42 },         // zıplayan Zıp + basamaklar
    'cevap-kosusu': { x: 0.5, y: 0.8, olcek: 0.72 },           // koşan Zıp + yol
    'bilgi-ciftligi': { x: 0.93, y: 0.42, olcek: 0.62 },       // şapkalı Zıp + ayçiçekleri
    'bilgi-savunmasi': { x: 0.92, y: 0.62, olcek: 0.42 },      // doyan canavarcıklar
    'labirent-avcisi': { x: 0.72, y: 0.95, olcek: 0.42 },      // Zıp + harf taşı + Uykulu Bulut
    'bilgi-yilani': { x: 0.56, y: 0.43, olcek: 0.65 },           // Kıvrık + elma
    'lego-macerasi': { x: 0, y: 1, olcek: 0.98 },               // vinç + Zıp + şato
    'bilim-dedektifi': { x: 0.33, y: 0.7, olcek: 0.54 },      // büyüteçteki baykuş
    'matematik-kafe': { x: 0.006, y: 0.84, olcek: 0.52 },       // tepsinin başındaki panda
    'kelime-canavarlari': { x: 0.145, y: 0.85, olcek: 0.62 },   // sevinen Lokma
    'kod-macerasi': { x: 0.117, y: 0.47, olcek: 0.68 },
    'tuval': { x: 0.02 },
    'balon-labirenti': { x: 0.66, y: 0.88, olcek: 0.68 },
    'ritim-sorulari': { x: 0.27, y: 0.62, olcek: 0.56 },   // davulcu Zıp + iki davul
    'satranc': { x: 0.5, y: 1, olcek: 0.62 },   // tahtanın alt yarısı, seçili at
    'eslestirme-ustasi': { x: 0, y: 1 },                      // Zıp + açık iki mektup
    'matematik-patlatma': { x: 0.855, y: 0.98, olcek: 0.58 },   // sevinen Mısırcı Top + sayılı taneler
    'bilgi-kulesi': { x: 0, y: 0.96, olcek: 0.5 },           // kulede Zıp + ışıklı pencere
    'kesir-2048': { x: 0.66, y: 0.71, olcek: 0.46 },   // yarım ve dörtte üç dilim
    'altin-avi': { x: 0.73, y: 0.97, olcek: 0.5 },           // açık sandık ve altınlar
    'bilgi-takimi': { x: 0.04, y: 0.72, olcek: 0.62 },       // çadır, tahta taşıyan Burak, Zıp
    'kelime-balonu': { x: 0.648, y: 1, olcek: 0.4 },           // leğendeki Zıp ve halkası
    'hafiza-kartlari': { x: 0.395, y: 0.92, olcek: 0.88 },   // üç sıra kapı: papatya, kaplumbağa, top
    'boyama': { x: 0.24 },
    'bilgi-madencisi': { x: 0.47, y: 0.22, olcek: 0.52 },      // çıkrıktaki Zıp + pençe
    'minik-kodcu': { x: 0.18, y: 0.75, olcek: 0.66 },         // kum adacıklarında Zıp ve fındık
    'hava-hokeyi': { x: 0.05, y: 0.6, olcek: 0.9 },          // Zıp + masa + uçan disk
    'son-kart': { x: 0.62, y: 0.9, olcek: 0.92 },       // deste, sonbahar 9, levha ve uyan kartlar
    'tetris': { x: 0.5 },                                      // tezgâh ortada
    'sekil-bulmaca': { x: 0.36, y: 0.6, olcek: 0.68 },        // gülen tekne
    'siralama': { x: 0.53, y: 0.15, olcek: 0.81 },
    // Açık zeminli arayüzlerde içerik küçük kalıyordu: yakınlaştır
    'harf-tanima': { x: 0.15, y: 1, olcek: 0.8 },             // kuma oyulmuş harf
    'on-parmak': { x: 0.655, y: 0.95, olcek: 0.49 },        // Zürafa kukla I tuşuna uzanıyor, yanında Tavşan ve Kurbağa
    'hece-birlestirme': { x: 0.26, y: 1, olcek: 0.7 },       // Kirpi, "ke" ve sudaki "bek"
    'desen': { x: 0.44, y: 0, olcek: 0.7 },   // sevinen Panda + boncuk dizisi
    'sayi-sayma': { x: 0.19, y: 0.94, olcek: 0.62 },          // vagonda sayılmış yolcular
    'kelime-kurtarma': { x: 0, y: 1, olcek: 0.86 },       // balonlu sepet + tavşanlı ada
    'matematik': { x: 0, y: 0.45, olcek: 0.85 },                // çatıda Arı Vız + sayılmış petek
};

const args = process.argv.slice(2);
const all = args.includes('--all');
const onlyArg = args.includes('--only') ? (args[args.indexOf('--only') + 1] || '') : '';
const only = onlyArg ? new Set(onlyArg.split(',').map((s) => s.trim()).filter(Boolean)) : null;

async function main() {
    const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/games.json'), 'utf8')).games;
    const hedefler = games
        .filter((g) => g.active && (!only || only.has(g.slug)))
        .filter((g) => fs.existsSync(path.join(ROOT, KAYNAK_REL, g.slug + '.jpg')));
    fs.mkdirSync(path.join(ROOT, HEDEF_REL), { recursive: true });

    const browser = await chromium.launch();
    const page = await browser.newPage();
    let done = 0; let skipped = 0;
    try {
        for (const g of hedefler) {
            const out = path.join(ROOT, HEDEF_REL, g.slug + '.webp');
            if (!all && !only && fs.existsSync(out)) { skipped += 1; continue; }
            const src = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, KAYNAK_REL, g.slug + '.jpg')).toString('base64');
            const odak = Object.assign({ x: 0.5, y: 0.5, olcek: 1 }, ODAK[g.slug]);
            const dataUrl = await page.evaluate(async ({ src, odak, boy, kalite }) => {
                const img = new Image();
                img.src = src;
                await img.decode();
                const kenar = Math.round(Math.min(img.naturalWidth, img.naturalHeight) * odak.olcek);
                const sx = Math.round((img.naturalWidth - kenar) * odak.x);
                const sy = Math.round((img.naturalHeight - kenar) * odak.y);
                const c = document.createElement('canvas');
                c.width = boy; c.height = boy;
                const x = c.getContext('2d');
                x.imageSmoothingQuality = 'high';
                x.drawImage(img, sx, sy, kenar, kenar, 0, 0, boy, boy);
                return c.toDataURL('image/webp', kalite);
            }, { src, odak, boy: BOY, kalite: KALITE });
            if (!dataUrl.startsWith('data:image/webp;base64,')) throw new Error(g.slug + ': tarayıcı webp üretmedi');
            fs.writeFileSync(out, Buffer.from(dataUrl.slice('data:image/webp;base64,'.length), 'base64'));
            done += 1;
            console.log(`[kart] ${g.slug} (${Math.round(fs.statSync(out).size / 1024)} KB)`);
        }
    } finally {
        await browser.close();
    }
    console.log(`[kart] üretilen ${done}, atlanan (zaten var) ${skipped}`);
}

main().catch((e) => { console.error('[kart] ' + e.message); process.exit(1); });
