#!/usr/bin/env node
/* Tuval damgaları, 1. adım: SVG kaynakları büyük PNG'ye çevirir; tools/tuval-damga.py bu PNG'leri kareye indirir.
   node tools/tuval-damga.raster.cjs <iş klasörü> plush [ad…]                      depodaki Plush ikonları (data/icons.json), adsız: hepsi
   node tools/tuval-damga.raster.cjs <iş klasörü> fluent <icons.json> <ad…>        Fluent Emoji Flat (Iconify paketi: icons[ad].body)
   → <iş>/plush/<ad>.png (dikişi ve yer gölgesi atılmış) · <iş>/fluent/<ad>.png */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const KOK = path.resolve(__dirname, '..');
const BOY = 768;
const [is, kaynak, ...kalan] = process.argv.slice(2);
if (!is || !['plush', 'fluent'].includes(kaynak)) { console.error('kullanım dosyanın başında'); process.exit(1); }

// Dikiş çizgileri (yarı saydam kesikler) ve yere düşen gölge 32 karede leke olur: atılır. Renkler, kenar çizgisi, tonlama kalır.
const duzlestir = (svg) => svg.replace(/<path\b[^>]*?\/>/g, (p) => (/class="wm-shadow"|stroke-opacity=/.test(p) ? '' : p));

function plush() {
    const j = JSON.parse(fs.readFileSync(path.join(KOK, 'data/icons.json'), 'utf8'));
    const yol = {};
    for (const [slug, k] of Object.entries(j.ikonlar)) yol[k.ad] = `assets/images/hub/${slug}.svg`;
    for (const [rel, k] of Object.entries(j.dosyalar)) yol[k.ad] = rel;
    return { adlar: kalan.length ? kalan : Object.keys(yol).sort(), svg: (ad) => yol[ad] && duzlestir(fs.readFileSync(path.join(KOK, yol[ad]), 'utf8')) };
}

function fluent() {
    const [dosya, ...adlar] = kalan;
    const j = JSON.parse(fs.readFileSync(dosya, 'utf8'));
    return { adlar, svg: (ad) => j.icons[ad] && `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${j.width} ${j.height}">${j.icons[ad].body}</svg>` };
}

(async () => {
    const k = kaynak === 'plush' ? plush() : fluent();
    const cikis = path.join(is, kaynak);
    fs.mkdirSync(cikis, { recursive: true });
    const b = await chromium.launch();
    const s = await b.newPage({ viewport: { width: BOY, height: BOY }, javaScriptEnabled: false });
    let n = 0;
    for (const ad of k.adlar) {
        const svg = k.svg(ad);
        if (!svg) { console.error('yok:', ad); process.exitCode = 1; continue; }
        await s.setContent(`<style>body{margin:0}svg{width:${BOY}px;height:${BOY}px;display:block}</style>${svg}`);
        await s.screenshot({ path: path.join(cikis, `${ad}.png`), omitBackground: true });
        n += 1;
    }
    console.log(`${n} resim → ${cikis}`);
    await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
