/* ============================================
   Bekçi: hiçbir test canlı Firebase'e bağlanamaz (tests/helpers/canli-kapali.js), kilit ölçümü de köreltmez.
   Düşerse kilit yüklenmiyordur (tests/global-setup.js → NODE_OPTIONS) ya da kodda yeni bir veritabanı adresi vardır.
   Çalıştırma: npx playwright test tests/canli-kapali.spec.js
   ============================================ */
'use strict';

/* global db */
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { VERITABANI, SahteSunucu, yalnizWebSocket } = require('./helpers/sahte-sunucu');
const { seedGuest } = require('./helpers/guest-seed');

const KOK = path.resolve(__dirname, '..');
const ADRES = /databaseURL:\s*"([^"]+)"/.exec(fs.readFileSync(path.join(KOK, 'js/firebase-config.js'), 'utf8'))[1];

/** Sayfa canlı adrese HTTP ve WebSocket ile gitmeye çalışır; ikisini de sahte sunucu karşılar */
const dene = (p) => p.evaluate(async (a) => {
    const h = await fetch(a + '/adminConfig.json').then((r) => [r.headers.get('x-sahte-veritabani'), r.status], (e) => ['ulaşılamadı', String(e)]);
    const w = await new Promise((t) => { const s = new WebSocket(a.replace('https', 'wss') + '/.ws?v=5'); s.onmessage = (e) => { t(JSON.parse(e.data).d.d.s.slice(0, 5)); s.close(); }; s.onclose = () => t('kapandı'); s.onerror = () => t('hata'); setTimeout(() => t('sessiz'), 5000); });
    return { h, w };
}, ADRES);

test('canlı adrese giden HTTP ve WebSocket sahte sunucuya düşer: context, newContext, newPage', async ({ page, browser, baseURL }) => {
    await page.goto('/robots.txt');
    expect(await dene(page)).toEqual({ h: ['1', 200], w: 'sahte' });
    const c = await browser.newContext(), p = await c.newPage();
    await p.goto(baseURL + '/robots.txt');
    expect((await dene(p)).w).toBe('sahte');
    const q = await browser.newPage();
    await q.goto(baseURL + '/robots.txt');
    expect((await dene(q)).w).toBe('sahte');
    await c.close(); await q.close();
});

test('Google girişi kapalı; telefonda önden yüklenen yardımcı sayfanın sorusu yerel yanıt alır (konsola hata düşmez)', async ({ page }) => {
    await page.goto('/robots.txt');
    const git = (yol) => page.evaluate((u) => fetch(u).then((r) => r.json(), () => 'kapalı'), 'https://www.googleapis.com/identitytoolkit/v3/relyingparty/' + yol);
    expect(await git('getProjectConfig?key=x')).toEqual({ projectId: 'sahte', authorizedDomains: ['localhost', '127.0.0.1'] });
    expect(await git('verifyPassword?key=x')).toBe('kapalı');
});

test('koddaki bütün veritabanı adresleri kilidin kapsamında', () => {
    const adresler = new Set(), gez = (d) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            const y = path.join(d, e.name);
            if (e.isDirectory()) { if (!/^(node_modules|assets|lib|tools)$/.test(e.name)) gez(y); }
            else if (/\.(js|mjs|html)$/.test(e.name)) for (const m of fs.readFileSync(y, 'utf8').matchAll(/(?:https|wss):\/\/[a-z0-9.-]*(?:firebase|rtdb)[a-z0-9.-]*/gi)) if (!/www\.gstatic\.com/.test(m[0])) adresler.add(m[0]);
        }
    };
    for (const d of ['js', 'games']) gez(path.join(KOK, d));
    expect(adresler.size).toBeGreaterThan(0);
    expect([...adresler].filter((a) => !VERITABANI.test(a + '/'))).toEqual([]);
});

test('gerçek SDK sahte sunucuyla çalışır: bağlanır, yazar, sorgular, transaction, kural reddi, kopunca onDisconnect', async ({ page, context }) => {
    const sunucu = new SahteSunucu(), hat = await sunucu.kur(page);
    await yalnizWebSocket(page);
    await seedGuest(context, []);
    sunucu.koy('lobbies/AAAAA', { id: 'AAAAA', state: 'WAITING', gameType: 'satranc' });
    sunucu.koy('lobbies/BBBBB', { id: 'BBBBB', state: 'PLAYING', gameType: 'satranc' });
    await page.goto('/');
    const s = await page.evaluate(async () => {
        const kere = (r) => r.once('value').then((x) => x.val()), o = {};
        await new Promise((t) => db.ref('.info/connected').on('value', (x) => { if (x.val()) t(); }));
        o.bekleyen = Object.keys(await kere(db.ref('lobbies').orderByChild('state').equalTo('WAITING')));
        await db.ref('lobbies/AAAAA/presence/host').onDisconnect().remove();
        await db.ref('lobbies/AAAAA').update({ guestId: 'Pabc', 'presence/host': true });
        o.koltuk = [];
        for (const k of ['P1', 'P2']) o.koltuk.push((await db.ref('lobbies/CCCCC/guestId').transaction((e) => (e === null ? k : undefined))).committed);
        o.sayac = (await db.ref('lobbies/CCCCC/n').transaction((e) => (e || 0) + 1)).snapshot.val();
        await db.ref('lobbies/CCCCC/t').set(window.firebase.database.ServerValue.TIMESTAMP);
        o.saat = Math.abs(await kere(db.ref('lobbies/CCCCC/t')) - Date.now()) < 5000;
        o.red = await db.ref('leaderboards/space-waves/x').set({ name: '', score: -1 }).then(() => 'geçti', (e) => e.code || e.message);
        o.kapali = await db.ref('users/baskasi').once('value').then(() => 'okundu', (e) => e.code || e.message);
        return o;
    });
    expect(s).toEqual({ bekleyen: ['AAAAA'], koltuk: [true, false], sayac: 1, saat: true, red: 'PERMISSION_DENIED', kapali: expect.stringMatching(/PERMISSION_DENIED/i) });
    expect(sunucu.al('lobbies/AAAAA')).toMatchObject({ guestId: 'Pabc', presence: { host: true } });
    // Sunucudan gelen değişiklik sayfaya anında ulaşır
    await page.evaluate(() => { window.__gelen = []; db.ref('lobbies/BBBBB/state').on('value', (x) => window.__gelen.push(x.val())); });
    await expect.poll(() => page.evaluate(() => window.__gelen)).toEqual(['PLAYING']);
    sunucu.koy('lobbies/BBBBB/state', 'FINISHED');
    await expect.poll(() => page.evaluate(() => window.__gelen)).toEqual(['PLAYING', 'FINISHED']);
    // Ağ kopar: sunucu onDisconnect'i işler; gelince SDK kendiliğinden bağlanır, bekleyen yazı ulaşır
    hat.kes();
    expect(sunucu.al('lobbies/AAAAA/presence')).toBe(null);
    await page.evaluate(() => { db.ref('lobbies/CCCCC/kopukken').set('yazıldı'); });
    expect(sunucu.al('lobbies/CCCCC/kopukken')).toBe(null);
    hat.ac();
    await expect.poll(() => sunucu.al('lobbies/CCCCC/kopukken'), { timeout: 30000 }).toBe('yazıldı');
});
