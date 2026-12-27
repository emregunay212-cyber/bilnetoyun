/* ============================================
   Hub resim paketleri — deploy anında (tools/build.js çağırır, taramadan önce)
   --------------------------------------------
   Ana sayfadaki oyun kartları ~130 küçük resim ister (kart başına ikon + oyun görüntüsü). Barındırıcı isteği SAYAR
   (Vercel ücretsiz plan: ayda 1.000.000 istek, dolunca site durur) → resimler iki dosyada toplanır:
     js/gorsel/hub-ikon-paket.js   assets/images/hub + categories (+ Zıp'ın çipindeki hayvan ikonu)  → SVG
     js/gorsel/hub-kart-paket.js   assets/images/kart                                                → WebP
   İçerik: window.HUB_PAKET['assets/images/kart/tetris.webp'] = 'data:image/webp;base64,…'.
   Okuyan: js/loader.js AssetLoader.resim(img, yol). Paket .js olduğu için adresi `?h=` alır: resim değişince
   paketin adresi de değişir, oyuncu eski resimde kalmaz. Kaynak resimler yerinde durur (paket inmezse,
   eski sekmede ve statik /oyunlar/ sayfalarında onlar kullanılır).
   Dosyalar ÜRETİLİR ve depoya girmez (.gitignore); yerel, derlenmemiş sayfada paket kullanılmaz.
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');

const RESIM = 'assets/images';
const PAKETLER = [
    { cikti: 'js/gorsel/hub-ikon-paket.js', uzanti: '.svg', kaynak: [`${RESIM}/hub`, `${RESIM}/categories`, `${RESIM}/oyun/yapboz/grup-hayvan.svg`] },
    { cikti: 'js/gorsel/hub-kart-paket.js', uzanti: '.webp', kaynak: [`${RESIM}/kart`] },
];

// SVG metin olarak kalır (base64'ten iyi sıkışır); yalnız data: adresinde sorun çıkaran karakterler kaçar
function svgAdresi(buf) {
    const metin = encodeURIComponent(buf.toString('utf8')).replace(/%(?:20|3D|3A|2F|2C|3B|28|29)/g, decodeURIComponent);
    return 'data:image/svg+xml,' + metin;
}

function veriAdresi(dosya) {
    const buf = fs.readFileSync(dosya);
    return dosya.endsWith('.svg') ? svgAdresi(buf) : 'data:image/webp;base64,' + buf.toString('base64');
}

function dosyalar(root, { kaynak, uzanti }) {
    const out = [];
    for (const rel of kaynak) {
        const abs = path.join(root, rel);
        if (!fs.existsSync(abs)) continue;
        if (fs.statSync(abs).isFile()) out.push(rel);
        else for (const ad of fs.readdirSync(abs)) if (ad.endsWith(uzanti)) out.push(`${rel}/${ad}`);
    }
    return out.sort();
}

/** Paketleri `root` altına yazar. js/loader.js'i olmayan kökte (birim testlerinin sahte siteleri) iş yapmaz. */
function yaz(root) {
    if (!fs.existsSync(path.join(root, 'js', 'loader.js')) || !fs.existsSync(path.join(root, RESIM, 'hub'))) return [];
    return PAKETLER.map((p) => {
        const liste = dosyalar(root, p);
        const tablo = {};
        for (const rel of liste) tablo[rel] = veriAdresi(path.join(root, rel));
        const metin = `/* ÜRETİLMİŞ: tools/lib/hub-paket.js */\nwindow.HUB_PAKET = Object.assign(window.HUB_PAKET || {}, ${JSON.stringify(tablo)});\n`;
        const hedef = path.join(root, p.cikti);
        fs.mkdirSync(path.dirname(hedef), { recursive: true });
        fs.writeFileSync(hedef, metin);
        return { cikti: p.cikti, adet: liste.length, boyut: Buffer.byteLength(metin) };
    });
}

module.exports = { yaz, PAKETLER };
