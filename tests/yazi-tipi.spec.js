/* ============================================
   Yazı tipi — Türkçe harflerin hepsi başlık (Fredoka) ve metin (Nunito) yazı tipinin KENDİSİNDE olmalı.
   Eksik harfi tarayıcı sıradaki yazı tipinden alır: kelime okunur ama içinde iki ayrı yazı görünür,
   gözle bakmadan fark edilmez. (Google'ın Fredoka'sında ğ Ğ ş Ş İ yoktu: tools/font/fredoka-turkce.py)
   Çalıştırma: npm run test:yazi
   ============================================ */
'use strict';

const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const HARFLER = [...'ğĞşŞıİçÇöÖüÜâÂîÎûÛ'];
const SAYFALAR = ['/', '/anaokulu/', '/oyunlar/', '/oyunlar/ates-buz/', '/oyunlar/bilgi-ciftligi/', '/games/lingo/'];

/** Harf yazı tipinde varsa genişliği yedeğe bağlı değildir: iki farklı yedekle ölçülür */
const eksikler = (page, aile) => page.evaluate(async ([a, harfler]) => {
    await Promise.all([400, 700].map((k) => document.fonts.load(`${k} 100px "${a}"`, harfler.join('') + 'a')));
    const c = document.createElement('canvas').getContext('2d');
    const en = (h, k, yedek) => { c.font = `${k} 100px "${a}", ${yedek}`; return c.measureText(h).width; };
    return harfler.filter((h) => [400, 700].some((k) => Math.abs(en(h, k, 'monospace') - en(h, k, 'serif')) > 0.01));
}, [aile, HARFLER]);

for (const sayfa of ['/', '/games/lingo/']) {
    test(`Türkçe harflerin hepsi yazı tipinde var: ${sayfa}`, async ({ page, context }) => {
        await seedGuest(context, []);
        const inen = [];
        page.on('request', (r) => { if (/\.woff2/.test(r.url())) inen.push(r.url().replace(/.*\/|\?.*/g, '')); });
        await page.goto(sayfa);
        expect(await eksikler(page, 'Olmayan Yazı'), 'ölçü çalışıyor: olmayan yazı tipinde harflerin hepsi eksik çıkar').toHaveLength(HARFLER.length);
        expect(await eksikler(page, 'Fredoka'), 'Fredoka').toEqual([]);
        if (sayfa === '/') expect(await eksikler(page, 'Nunito'), 'Nunito').toEqual([]);
        expect(inen).toContain('fredoka-v17-latin-tr.woff2');
        expect(inen, 'Türkçe başlık için ikinci dosya inmez').not.toContain('fredoka-v17-latin-ext.woff2');
    });
}

test('320 px: ğ, ş, İ geçen başlıklar kutusundan ve ekrandan taşmaz', async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: 320, height: 640 } });
    await seedGuest(c, []);
    const page = await c.newPage();
    let bakilan = 0;
    for (const sayfa of SAYFALAR) {
        await page.goto(sayfa);
        await page.evaluate(() => document.fonts.ready);
        const { sayi, tasan } = await page.evaluate(() => {
            const l = [...document.querySelectorAll('h1,h2,h3,h4,button,a,.card-title,strong')].filter((n) => /[ğĞşŞİ]/.test(n.textContent) && n.children.length === 0
                && getComputedStyle(n).fontFamily.replace(/["']/g, '').startsWith('Fredoka') && n.getClientRects().length);
            const yatayKayan = (n) => { for (let u = n.parentElement; u && u !== document.body; u = u.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(u).overflowX)) return true; return false; };
            return { sayi: l.length, tasan: l.filter((n) => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline'
                || !yatayKayan(n) && n.getBoundingClientRect().right > innerWidth + 1).map((n) => n.textContent.trim().slice(0, 40)) };
        });
        bakilan += sayi;
        expect(tasan, sayfa).toEqual([]);
    }
    expect(bakilan, 'bakılacak başlık bulundu').toBeGreaterThan(20);
    await c.close();
});
