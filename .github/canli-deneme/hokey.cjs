// Geçici: yayından sonra canlı sitede Hava Hokeyi: tek kişilik maç ve iki ayrı tarayıcıyla oda. master'a girmez. Çıktı: cikti/
/* global HokeyDurum */
const fs = require('fs'), { chromium } = require('playwright');
const SITE = process.env.SITE || 'https://bilnetoyun.com', CIK = 'cikti', bek = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(CIK, { recursive: true });
const satir = []; const yaz = (...a) => { const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); satir.push(s); console.log(s); fs.writeFileSync(CIK + '/sonuc.txt', satir.join('\n') + '\n'); };
function olcer(i) {
    const s = window.__olcu = { kare: 0, ic: 0, gecis: 0, en: 0, serbest: 0, kirik: 0 }; let once = 0, p1 = null, p2 = null;
    window.__olc = () => {
        const q = HokeyDurum(); if (q.evre !== 'oyna') { p1 = p2 = null; once = 0; return; }
        const u = q.tokmak.map((t) => Math.hypot(q.disk.x - t[0], q.disk.y - t[1])), g = 46 - u[i], x = q.disk.x, y = q.disk.y;
        s.kare++; if (g > 4) { s.ic++; once = Math.max(once, g); } else { if (once > 16) s.gecis++; once = 0; } s.en = Math.max(s.en, g);
        if (p2 && Math.min(...u) > 90 && x > 48 && x < 432 && y > 48 && y < 752) { const v1 = [p1[0] - p2[0], p1[1] - p2[1]], v2 = [x - p1[0], y - p1[1]], h = Math.max(Math.hypot(...v1), Math.hypot(...v2)); if (h > 3) { s.serbest++; if (Math.hypot(v2[0] - v1[0], v2[1] - v1[1]) / h > 0.35) s.kirik++; } }
        p2 = p1; p1 = [x, y];
    };
    /** Misafir ekranda gördüğü diske vurur. tur: 'mouse' | 'touch' */
    let vur = 0, basti = false;
    window.__el = (tx, ty, tur) => {
        const d = HokeyDurum(), e = d.ekran(tx, ty), cv = document.querySelector('#cv');
        if (tur === 'touch') { if (d.yer.yatay) e[0] -= 28; else e[1] += 28; }
        const at = (ad) => cv.dispatchEvent(new PointerEvent(ad, { pointerId: 5, pointerType: tur, isPrimary: true, clientX: e[0], clientY: e[1], bubbles: true, cancelable: true }));
        if (tur === 'touch' && !basti) { basti = true; at('pointerdown'); }
        at('pointermove');
    };
    let el = [240, 110], n = 0; s.vurus = 0; let h0 = 0; const Y = (y) => (i ? y : 800 - y);
    window.__oyna = (tur) => {
        const d = HokeyDurum(), k = { x: d.disk.x, y: Y(d.disk.y) }; let x = 240 + (k.x - 240) * 0.5, y = 110;
        if (d.evre !== 'oyna') vur = 0; else if (vur) { vur--; x = k.x + 6; y = k.y + 60; } else if (k.y < 395) {
            const on = k.y < el[1] + 10; x = k.x + (on ? (k.x < 240 ? 80 : -80) : (n++ % 200 < 100 ? 14 : -14)); y = Math.max(46, k.y - 74); if (!on && Math.hypot(el[0] - x, el[1] - y) < 30) vur = 7;
        }
        const u = Math.hypot(x - el[0], y - el[1]) || 1, a = Math.min(vur ? 34 : 22, u) / u; el = [el[0] + (x - el[0]) * a, el[1] + (y - el[1]) * a];
        const h = (i ? 1 : -1) * d.disk.vy; if (d.evre === 'oyna') { if (h0 < 1 && h > 4 && Math.hypot(d.disk.x - d.tokmak[i][0], d.disk.y - d.tokmak[i][1]) < 90) s.vurus++; h0 = h; } else h0 = 0;
        window.__el(el[0], Y(el[1]), tur);
    };
}

const durum = (f) => f.evaluate(() => { const d = HokeyDurum(); return { kip: d.kip, evre: d.evre, skor: d.skor, disk: d.disk, tokmak: d.tokmak }; });
const baslat = (f, i) => f.evaluate(`(${olcer})(${i}); (() => { const f = () => { if (window.__dur) return; window.__oyna('mouse'); window.__olc(); requestAnimationFrame(f); }; requestAnimationFrame(f); })()`);
const bitir = (f) => f.evaluate(() => { window.__dur = true; return window.__olcu; });
async function sayfa(t, ad) {
  const c = await t.newContext({ viewport: { width: 1366, height: 712 }, locale: 'tr-TR' });
  await c.addInitScript((a) => { try { sessionStorage.setItem('bo_guest_mode', '1'); localStorage.setItem('mp_name', a); localStorage.setItem('bo_janitor_last', String(Date.now())); localStorage.setItem('oyun_bahcesi_lastResetToken', String(Number.MAX_SAFE_INTEGER)); if (!localStorage.getItem('oyun_bahcesi_progress')) localStorage.setItem('oyun_bahcesi_progress', JSON.stringify({ version: 1, games: {}, totalStars: 0, settings: { soundEnabled: true, teacherUnlocks: { 'hava-hokeyi': true, 'mp:hava-hokeyi': true } } })); } catch (e) { /* boş çerçeve */ } }, ad);
  const p = await c.newPage(); p.ad = ad; p.on('pageerror', (e) => yaz('  !! JS', ad, e.message)); return p;
}
const cerceve = async (p) => { const f = await (await p.waitForSelector('iframe.hh-iframe', { timeout: 40000 })).contentFrame(); await f.waitForFunction(() => window.HokeyDurum, null, { timeout: 30000 }); return f; };
(async () => {
  const t = await chromium.launch();
  { // tek kişilik: ana siteden, bilgisayara karşı
    const p = await sayfa(t, 'Deneme'), y = await p.goto(SITE + '/?oyun=hava-hokeyi', { waitUntil: 'load', timeout: 60000 }), f = await cerceve(p);
    yaz('tek kişilik açıldı', String(y.status()), 'öngörü yüklü:', await f.evaluate(() => [typeof window.HokeyOngoru, [...document.scripts].map((s) => s.src.split('/').pop()).join(' ')]));
    await f.waitForSelector('.macKart'); await f.locator('.macKart').first().evaluate((e) => e.click()); await bek(500); await baslat(f, 0);
    await f.waitForFunction(() => window.__olcu.kare > 200, null, { timeout: 40000 }); await p.screenshot({ path: CIK + '/tek.png' });
    await bek(22000); yaz('tek kişilik', { ...(await bitir(f)), ...(await durum(f)) }); await p.context().close();
  }
  const A = await sayfa(t, 'Ada'), B = await sayfa(t, 'Bora'), P = [A, B]; let oda = '';
  try {
    for (const p of P) { await p.goto(SITE + '/', { waitUntil: 'load', timeout: 60000 }); await p.locator('.game-card[data-online][data-game="hava-hokeyi"]').first().evaluate((e) => e.click()); await p.waitForSelector('.lobby-main', { timeout: 30000 }); }
    await B.locator('.lobby-btn-join').first().click(); await B.waitForSelector('.lobby-list-screen', { timeout: 30000 });
    await A.locator('.lobby-btn-create').first().click(); await A.locator('.lobby-submit-btn').click({ timeout: 30000 }); await A.waitForSelector('.lobby-code', { timeout: 30000 });
    oda = await A.locator('.lobby-code').textContent(); await B.locator(`.lobby-join-btn[data-id="${oda}"]`).click({ timeout: 20000 });
    for (const p of P) p.f = await cerceve(p); yaz('oda kuruldu, iki tarafta da oyun açık');
    await baslat(A.f, 0); await baslat(B.f, 1);
    await B.f.waitForFunction(() => window.__olcu.kare > 240, null, { timeout: 40000 }); await B.screenshot({ path: CIK + '/oda-katilan.png' }); await A.screenshot({ path: CIK + '/oda-kuran.png' });
    await bek(25000);
    yaz('kuran', { ...(await bitir(A.f)), ...(await durum(A.f)) }); yaz('katılan', { ...(await bitir(B.f)), ...(await durum(B.f)) });
  } finally {
    // eval: Lobby ve App sayfanın üst düzey const'larıdır
    for (const p of [B, A]) { await p.evaluate('Multiplayer.send("LEAVE_LOBBY"); Lobby.hide(); App.showHub();').catch((e) => yaz('çıkış', p.ad, String(e.message).slice(0, 120))); await bek(1200); }
    if (oda) { await A.locator('.game-card[data-online][data-game="hava-hokeyi"]').first().evaluate((e) => e.click()); await A.locator('.lobby-btn-join').first().click({ timeout: 20000 }); await bek(5000); yaz('oda listede kaldı mı:', String(await A.locator(`.lobby-join-btn[data-id="${oda}"]`).count())); }
    await t.close();
  }
})().catch((e) => { yaz('HATA', String(e.stack || e)); process.exit(1); });
