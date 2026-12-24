/* ============================================
   Çevrim içi oyunlar için İKİ GERÇEK SAYFA: biri kurucu, öteki misafir. Sahte veritabanı (fake-rtdb.js) sayfa başına
   ayrı ağaç tutar; buradaki köprü bir sayfanın yazdığını ötekine taşır (aynı bağlamda BroadcastChannel). Bir güncellemenin
   bütün alanları tek seferde gider: öteki sayfa yarım oda görmez.
   CANLI VERİTABANI: dış istek ve WebSocket, sayfa açılmadan önce kapanır; sahte `firebase` ayrıca yazılamaz kurulur.
   ============================================ */
'use strict';

const { expect } = require('@playwright/test');
const { fakeFirebaseScript } = require('./fake-rtdb');
const { seedGuest } = require('./guest-seed');
const katalog = require('../../data/games.json').games;

const YEREL = /^(127\.0\.0\.1|localhost)$/;

/** Yalnız yerel sunucu açık: Firebase'in HTTP ve WebSocket yolu dahil her dış bağlantı kapalı. Sayfa açılmadan ÖNCE çağrılır. */
async function disariKapali(context) {
    await context.route((u) => !YEREL.test(u.hostname), (r) => r.abort());
    await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
}

/* Sayfada çalışır. Ayrıca tuvale yazılan son sözleri biriktirir (Hava Hokeyi "Rakip ayrıldı"yı tuvale yazar). */
function kopru() {
    const f = CanvasRenderingContext2D.prototype.fillText;
    window.__tuvalYazi = new Set();
    CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { window.__tuvalYazi.add(String(s)); return f.call(this, s, ...a); };
    if (window !== window.top || !window.__rtdb || !/^http/.test(location.protocol)) return;
    const kanal = new BroadcastChannel('sahte-rtdb'), W = window.__rtdb.writes;
    let kuyruk = [], gelen = false;
    W.push = function (...y) {
        if (!gelen) {
            if (!kuyruk.length) queueMicrotask(() => { const p = kuyruk; kuyruk = []; kanal.postMessage(p); });
            kuyruk.push(...y);
        }
        return Array.prototype.push.apply(this, y);
    };
    kanal.onmessage = (e) => { gelen = true; try { e.data.forEach((y) => window.__rtdb.set(y.path, y.value)); } finally { gelen = false; } };
}

const cevrimIci = (slug) => { const g = katalog.find((k) => k.slug === slug); return (g.online && g.online.module) || g.module; };

/** Bağlamı hazırlar, iki sayfayı ana sayfada açar. Oda, iki sayfa da açıldıktan sonra kurulur. */
async function ikiSayfa(context, slug, boy = { width: 1280, height: 720 }) {
    await disariKapali(context);
    await seedGuest(context, ['mp:' + slug, slug]);
    await context.addInitScript(fakeFirebaseScript());
    await context.addInitScript(kopru);
    const S = [];
    for (const ad of ['Ada', 'Bora']) {
        const p = await context.newPage(), hatalar = [];
        p.on('pageerror', (e) => { const y = e.stack || String(e); if (!/readonly property/.test(y)) hatalar.push(ad + ' JS: ' + y); });     // WebKit başlangıç betiğini boş çerçevede de çalıştırır
        p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) hatalar.push(ad + ' konsol: ' + m.text()); });
        await p.setViewportSize(boy);
        await p.goto('/');
        S.push({ p, ad, hatalar });
    }
    for (const s of S) await oyunuAc(s, slug);
    return S;
}

/** Karttan girer. window.__kurulum: oyunun init'i kaç kez çağrıldı; __dinleyici: oyun GAME_OVER'ı kaç kez dinledi. */
async function oyunuAc(s, slug) {
    await s.p.locator(`.game-card[data-online][data-game="${slug}"]`).first().evaluate((e) => e.click());
    await s.p.waitForSelector('.lobby-main');
    await s.p.evaluate(`(() => {
        if (window.__kurulum !== undefined) return;
        window.__kurulum = 0; window.__dinleyici = 0;
        const oyun = ${cevrimIci(slug)}, ilk = oyun.init, on = Multiplayer.on;
        oyun.init = function () { window.__kurulum++; return ilk.apply(this, arguments); };
        Multiplayer.on = function (tur) { if (tur === 'GAME_OVER') window.__dinleyici++; return on.apply(this, arguments); };
    })()`);
}
const say = (s) => s.p.evaluate(() => ({ kurulum: window.__kurulum, dinleyici: window.__dinleyici }));
const adYaz = (s) => s.p.locator('.lobby-name-input').fill(s.ad);

/** A odayı kurar, B katılır. yol: 'oda' (kur + listeden katıl) | 'hizli' (ikisi de Hızlı Oyun). `ayar(p)`: oda ayarı ekranında. */
async function odaKur(A, B, yol = 'oda', ayar) {
    await adYaz(A);
    if (yol === 'hizli') await A.p.locator('.lobby-btn-quick').click();
    else { await A.p.locator('.lobby-btn-create').first().click(); if (ayar) await ayar(A.p); await A.p.locator('.lobby-submit-btn').click(); }
    await A.p.waitForSelector('.lobby-code');
    const oda = await A.p.locator('.lobby-code').textContent();
    await expect.poll(() => B.p.evaluate((o) => !!(window.__rtdb.get(`lobbies/${o}/presence/host`)), oda), 'oda öteki sayfada').toBe(true);
    await adYaz(B);
    if (yol === 'hizli') await B.p.locator('.lobby-btn-quick').click();
    else { await B.p.locator('.lobby-btn-join').first().click(); await B.p.locator(`.lobby-join-btn[data-id="${oda}"]`).click(); }
    return oda;
}

module.exports = { disariKapali, kopru, ikiSayfa, oyunuAc, odaKur, say };
