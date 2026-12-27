// GEÇİCİ: Patidoku'nun ekran ölçülerinde görüntüsü (birleştirmeden önce silinir)
const { chromium } = require('@playwright/test'); const { seedGuest } = require('../../tests/helpers/guest-seed.js');
const T = 'http://127.0.0.1:8765', C = process.argv[2];
const E = [['tel-kucuk', 360, 584, 1], ['tel', 390, 788, 1], ['tel-yan', 844, 344, 1], ['tablet', 768, 968, 1], ['tablet-yan', 992, 676, 1], ['dizustu', 1334, 558, 0], ['masaustu', 1888, 870, 0]];
(async () => {
  const b = await chromium.launch();
  await Promise.all([...E.map(async ([ad, w, h, t]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t, locale: 'tr-TR' }), p = await c.newPage(); const cek = (n) => p.screenshot({ path: `${C}/${ad}-${n}.jpg`, type: 'jpeg', quality: 72 });
    p.on('pageerror', (e) => console.log('HATA', ad, e.message));
    await p.addInitScript(() => { if (!localStorage.getItem('patidoku_ilerleme')) localStorage.setItem('patidoku_ilerleme', JSON.stringify({ cur: 118, price: 0, ask: false })); });
    await p.goto(T + '/games/patidoku/index.html'); await p.waitForTimeout(700); await cek('1ana');
    await p.locator('#start').click(); await p.waitForTimeout(5200);
    const coz = () => p.evaluate(() => { const L = [...LEVELS[document.getElementById('num').textContent - 1]].map(Number), n = Math.sqrt(L.length); return Logic.solve(n, L, 1)[0].map((x, r) => r * n + x); });
    const kare = (k) => p.locator('#board .c').nth(k);
    const kedi = async (k) => { if (t) { const q = await kare(k).boundingBox(); await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); await p.waitForTimeout(80); if (await p.locator('#say .go').isVisible()) await p.locator('#say .go').tap(); } else await kare(k).click({ button: 'right' }); };
    const s = await coz();
    for (let i = 0, a = 0; a < 7; i += 3) if (!s.includes(i)) { await kare(i).click(); a++; await p.waitForTimeout(380); }
    await p.locator('#mouse').click(); await p.waitForTimeout(400); await cek('2soru'); await p.locator('#mouse').click(); await p.waitForTimeout(1200);
    if (await p.locator('#say .go').isVisible()) await p.locator('#mouse').click();
    await kedi(s[0]); await p.waitForTimeout(700); await cek('3kutlama'); await p.waitForTimeout(2600); await kedi(s[1]); await p.waitForTimeout(3000); await cek('4oyun');
    const y = await p.evaluate((z) => [...document.querySelectorAll('#board .c')].findIndex((e, i) => /boş$/.test(e.getAttribute('aria-label')) && !z.includes(i)), s);
    await kedi(y); await p.waitForTimeout(1100); await cek('5yanlis'); await p.waitForTimeout(2200);
    await p.locator('#hint').click(); await p.waitForTimeout(300); if (await p.locator('#say .go').isVisible()) await p.locator('#say .go').click(); await p.waitForTimeout(500); await cek('6ipucu'); await p.locator('#apply').click(); await p.waitForTimeout(1500);
    for (const k of s) if (!/kedi$/.test(await kare(k).getAttribute('aria-label'))) { await kedi(k); await p.waitForTimeout(450); }
    await p.waitForTimeout(4600); await cek('7son');
    await p.locator('#end p').click(); await p.locator('#end [data-do=map]').click(); await p.waitForTimeout(500); await cek('8bolumler');
    await c.close();
  }), ...[['hub-dizustu', 1366, 768, 0], ['hub-masaustu', 1920, 1080, 0], ['hub-tel', 390, 844, 1]].map(async ([ad, w, h, t]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t, locale: 'tr-TR', reducedMotion: 'reduce' }), p = await c.newPage(); await seedGuest(c, ['patidoku']);
    await p.goto(T + '/'); await p.waitForTimeout(2500); await p.screenshot({ path: `${C}/${ad}-ana.jpg`, type: 'jpeg', quality: 72 });
    await p.goto(T + '/?oyun=patidoku'); await p.waitForTimeout(2500); await p.frameLocator('#game-area iframe').locator('#start').click(); await p.waitForTimeout(2500); await p.screenshot({ path: `${C}/${ad}-oyun.jpg`, type: 'jpeg', quality: 72 }); await c.close();
  })].map((x) => x.catch((e) => console.log('DÜŞTÜ', e.message.slice(0, 900)))));
  await b.close();
})();
