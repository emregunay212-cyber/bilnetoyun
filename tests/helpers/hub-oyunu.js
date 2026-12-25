/* Tek kişilik hub oyunu testlerinin ortak kurulumu: misafir girişi, açık kilitler, KAPALI canlı veritabanı (HTTP + WebSocket),
   sayfada JS hatası varsa test düşer. Kullananlar: tests/{jigsaw,sayilarla-boyama,emoji-yapici,egim}.spec.js */
'use strict';

/* global GameEngine */
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./guest-seed');

const hubTesti = (slug) => base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, [slug]);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

async function oyunuAc(page, slug) {
    await page.goto(`/?oyun=${slug}`);
    await expect(page.locator('body')).toHaveAttribute('data-active-game', slug);
    await expect.poll(() => page.evaluate(() => GameEngine.getState()), { timeout: 20000 }).toBe('PLAYING');
}

module.exports = { hubTesti, oyunuAc, expect };
