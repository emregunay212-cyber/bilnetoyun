/* ============================================
   Tuval tarayıcı testlerinin ortak parçaları: hazır sayfa (misafir, ağ kapalı, konsol temiz) ve kâğıda dokunma
     const { test, ac, cek, dugme, … } = require('./helpers/tuval-arac')
   ============================================ */
'use strict';
/* global Tuval */

const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./guest-seed');

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
const KIRMIZI = 0x1e8332c;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['tuval']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /tuval|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

async function ac(page, yol = '/?oyun=tuval') {
    await page.goto(yol);
    await oturdu(page);
}
async function yenile(page) { await page.reload(); await oturdu(page); }
async function oturdu(page) {
    await expect(page.locator('.tv-kagit')).toBeVisible({ timeout: 20000 });
    // Hub ekranı kayarak açılır: kâğıt yerine oturmadan basılan nokta başka kareye düşer
    await page.evaluate(async () => { let a = '', n = 0; while (n < 12) { await new Promise((t) => requestAnimationFrame(t)); const r = document.querySelector('.tv-kagit').getBoundingClientRect(), b = [r.x, r.y, r.width].join(); n = a === b ? n + 1 : 0; a = b; } });
}
const dugme = (page, ad) => page.locator('.tv').getByRole('button', { name: ad, exact: true }).locator('visible=true').first();
/** Kâğıttaki (x, y) karesinin ekrandaki ortası */
const nokta = (page, x, y) => page.evaluate(([a, b]) => { const { K } = Tuval.durum(), r = document.querySelector('.tv-kagit').getBoundingClientRect(), [p, q] = K.ekrana(a + 0.5, b + 0.5); return [r.left + p, r.top + q]; }, [x, y]);
async function cek(page, ...N) {
    const P = []; for (const q of N) P.push(await nokta(page, ...q));
    await page.mouse.move(...P[0]); await page.mouse.down();
    for (const q of P.slice(1)) await page.mouse.move(...q, { steps: 6 });
    await page.mouse.up();
}
const dokun = async (page, x, y) => page.mouse.click(...(await nokta(page, x, y)));
const kare = (page, x, y) => page.evaluate(([a, b]) => { const { T } = Tuval.durum(); return T.duz()[b * T.b.n + a]; }, [x, y]);
const dolu = (page) => page.evaluate(() => Tuval.durum().T.duz().reduce((t, v) => t + (v ? 1 : 0), 0));
const kayitli = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tuval_cizimler') || '{}'));

/** İşaretçi olaylarıyla parmak: her motorda aynı çalışır. adim: [tür, parmak no, x, y (0-1), beklenecek ms] */
const parmak = (page, L) => page.evaluate(async (adim) => {
    const k = document.querySelector('.tv-kagit .tv-resim'), r = k.getBoundingClientRect();
    for (const [tur, id, x, y, ms] of adim) {
        k.dispatchEvent(new PointerEvent('pointer' + tur, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, bubbles: true, cancelable: true, clientX: r.left + r.width * x, clientY: r.top + r.height * y, button: tur === 'move' ? -1 : 0, buttons: tur === 'up' || tur === 'cancel' ? 0 : 1 }));
        await new Promise((t) => requestAnimationFrame(t));
        if (ms) await new Promise((t) => setTimeout(t, ms));
    }
}, L);

module.exports = { EMOJI, KIRMIZI, test, ac, yenile, dugme, nokta, cek, dokun, kare, dolu, kayitli, parmak };
