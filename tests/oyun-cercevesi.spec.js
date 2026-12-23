// Oyun çerçevesi: iframe ile açılan her oyunun çerçeve sınıfı kendi css listesinde tanımlı olmalı (yoksa 304×154'lük kutuda açılır),
// çerçeve yatay telefonda ekrandan taşmamalı.
'use strict';
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const oku = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const { games } = JSON.parse(oku('data/games.json'));
const OYUNLAR = ['son-kart', 'kelimelik', 'zindan-okcusu', 'fizik-firlatma', 'cevap-kosusu', 'bilgi-ciftligi', 'bilgi-savunmasi', 'bilgi-madencisi',
    'labirent-avcisi', 'kelime-kurtarma', 'sayi-ninja', 'bilgi-yilani', 'bilim-dedektifi', 'matematik-kafe', 'kelime-canavarlari'];
const EKRANLAR = [[1366, 768], [390, 780], [844, 390]];

test('her iframe sınıfı, oyunun yüklediği css dosyalarında tanımlı', () => {
    const ortak = [...oku('index.html').matchAll(/<link[^>]+href="(css\/[^"?]+)/g)].map((m) => oku(m[1])).join('\n');
    const eksik = [];
    let bakilan = 0;
    for (const g of games) {
        for (const js of (g.files && g.files.js) || []) {
            for (const [, sinif] of oku(js.split('?')[0]).matchAll(/frame\.className\s*=\s*['"]([\w-]+)/gi)) {
                bakilan++;
                const css = ortak + ((g.files.css || []).map((c) => oku(c.split('?')[0])).join('\n'));
                if (!css.includes('.' + sinif)) eksik.push(`${g.slug}: .${sinif}`);
            }
        }
    }
    expect(bakilan).toBeGreaterThan(20);
    expect(eksik).toEqual([]);
});

for (const oyun of OYUNLAR) {
    test(`${oyun}: çerçeve üç ekranda da geniş ve ekranın içinde`, async ({ page, context }) => {
        await seedGuest(context, [oyun, 'mp:' + oyun]);
        await page.goto('/?oyun=' + oyun);
        const cerceve = page.locator(`iframe[src*="games/${oyun}/"]`);
        await expect(cerceve).toBeVisible();
        for (const [w, h] of EKRANLAR) {
            await page.setViewportSize({ width: w, height: h });
            await expect.poll(async () => {
                const k = await cerceve.boundingBox();
                return k.width > w * 0.85 && k.height > h * 0.7 && k.y + k.height <= h + 1;
            }, { message: `${w}×${h}` }).toBe(true);
        }
    });
}
