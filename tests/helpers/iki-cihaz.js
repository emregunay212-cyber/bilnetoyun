/* ============================================
   İKİ CİHAZ: her çocuğun kendi tarayıcı bağlamı ve kendi ağ hattı vardır, ikisi aynı sahte sunucuya bağlanır (sahte-sunucu.js).
   --------------------------------------------
   iki-sayfa.js'ten farkı: Firebase SDK'sı gerçektir. Yenileme, ağ kopması, onDisconnect ve yavaş ağ ancak böyle sınanır.

     const { sunucu, A, B } = await ikiCihaz(browser, 'hava-hokeyi');
     A.p sayfa · A.hat.kes() / A.hat.ac() ağı koparır / getirir · A.hatalar · sunucu.gecikme = 600 yavaş ağ
     await kapatHepsi([A, B])
   ============================================ */
'use strict';

const { SahteSunucu, yalnizWebSocket } = require('./sahte-sunucu');
const { seedGuest } = require('./guest-seed');

async function cihaz(browser, sunucu, slug, ad, ayar = {}) {
    const c = await browser.newContext({ baseURL: ayar.baseURL, locale: 'tr-TR', reducedMotion: 'reduce', viewport: { width: 1280, height: 720 }, ...ayar.baglam });
    await seedGuest(c, ['mp:' + slug, slug]);
    await c.addInitScript((a) => { try { localStorage.setItem('mp_name', a); } catch (e) { /* boş çerçeve */ } }, ad);
    await yalnizWebSocket(c);
    const p = await c.newPage(), hatalar = [];
    p.on('pageerror', (e) => hatalar.push(`${ad} JS: ${e.stack || e}`));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|WebSocket connection to|net::ERR_/.test(m.text())) hatalar.push(`${ad} konsol: ${m.text()}`); });
    const s = { p, c, ad, slug, hatalar, hat: await sunucu.kur(p) };
    await ac(s);
    return s;
}

/** Oyunu ana sayfadaki çevrim içi karttan açar; SDK bağlanana kadar bekler */
async function ac(s) {
    await s.p.goto('/');
    await s.p.waitForFunction(() => window.FIREBASE_OK && document.querySelector('.game-card[data-online]'));
    await s.p.locator(`.game-card[data-online][data-game="${s.slug}"]`).first().evaluate((e) => e.click());
}

async function ikiCihaz(browser, slug, ayar) {
    const sunucu = new SahteSunucu();
    const [A, B] = [await cihaz(browser, sunucu, slug, 'Ada', ayar), await cihaz(browser, sunucu, slug, 'Bora', ayar)];
    return { sunucu, A, B };
}
const kapatHepsi = (S) => Promise.all(S.map((s) => s.c.close()));

module.exports = { cihaz, ac, ikiCihaz, kapatHepsi };
