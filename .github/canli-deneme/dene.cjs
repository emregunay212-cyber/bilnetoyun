// Geçici: canlı sitede Son Kart odası, dört ayrı tarayıcı bağlamı. Çıktı: cikti/*.png + cikti/sonuc.txt
const fs = require('fs'), { chromium } = require('playwright');
const SITE = process.env.SITE || 'https://bilnetoyun.com', CIK = 'cikti', bek = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(CIK, { recursive: true });
const satir = []; const yaz = (...a) => { const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); satir.push(s); console.log(s); fs.writeFileSync(CIK + '/sonuc.txt', satir.join('\n') + '\n'); };
const X = (p, f) => p.f.evaluate(`(${f})(SonKartOyun)`);
const bak = (p) => p.f.evaluate(() => { const g = (i) => { const e = document.getElementById(i); return e && e.offsetParent !== null ? e.textContent.trim() : ''; }, s = SonKartOyun.s; return { ekran: document.body.dataset.ekran, lobi: g('lobiIleti'), kisi: [...document.querySelectorAll('.koltuk span')].map((e) => e.textContent).join('|'), ileti: g('agIleti'), sira: s && s.pids.indexOf(s.turn), el: s && s.pids.map((x) => s.hands[x].length).join(','), atilan: s && s.discard.length }; });
const hepsi = async (b, P) => { yaz('--', b); for (const p of P) yaz('  ' + p.ad, await bak(p)); };
async function hamle(p) {
  const n = await p.f.evaluate(() => { const X = SonKartOyun, q = SonKartUI.acikPerde(); if (q === 'mevsim') return '#mevsimler button:nth-child(4)'; if (q === 'halka') return '#bHalka'; if (q === 'cekilen') return '#bAt'; if (q || !X.s || X.s.winner || X.s.turn !== X.ben || X.bekleyen || (X.s.last.action === 'draw' && X.s.last.by === X.ben)) return null; const u = X.uyanlar(); return u.length ? u[0] : '#deste'; });
  if (n === null) return;
  if (typeof n === 'string') { await p.f.locator(n).click({ timeout: 2000 }); return; }
  const k = await p.f.evaluate((id) => { const d = document.querySelector(`#el .kart[data-id="${id}"]`), r = document.getElementById('el').getBoundingClientRect(), x0 = r.left + d._yer.x, y0 = r.top + d._yer.y; for (const dy of [22, 40, 60, 90]) for (let dx = 6; dx < d.offsetWidth - 3; dx += 4) { const e = document.elementFromPoint(x0 + dx, y0 + dy); if (e && e.closest('.kart') === d) return [x0 + dx + 3, y0 + dy]; } return [x0 + 10, y0 + 22]; }, n);
  const c = p.cerceve ? await p.locator('iframe.sk-iframe').boundingBox() : { x: 0, y: 0 };
  await p.mouse.click(k[0] + c.x, k[1] + c.y);
}
const ozet = (p) => X(p, '(X) => X.s && JSON.stringify([X.s.turn, X.s.dir, X.s.curColor, X.s.discard.map((c) => c.id), X.s.pids.map((q) => X.s.hands[q].map((c) => c.id))])');
const ayni = async (P) => { const L = await Promise.all(P.map(ozet)); return L[0] !== null && new Set(L).size === 1; };
(async () => {
  const t = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox', '--no-proxy-server'] } : {}), P = [], kanca = process.env.KANCA && require(process.env.KANCA);
  for (const [ad, hub] of [['Ada', true], ['Bora', true], ['Can', false], ['Defne', false]]) {
    const c = await t.newContext({ viewport: { width: 1024, height: 700 }, locale: 'tr-TR' }); if (kanca) await kanca(c);
    await c.addInitScript((a) => { try { localStorage.setItem('mp_name', a); } catch (e) { /* boş çerçeve */ } }, ad);
    const p = await c.newPage(); p.ad = ad; p.cerceve = hub; p.on('pageerror', (e) => yaz('  !! JS', ad, e.message));
    const y = await p.goto(SITE + (hub ? '/?oyun=son-kart&mod=online' : '/games/son-kart/index.html'), { waitUntil: 'load', timeout: 60000 });
    if (hub) { p.f = await (await p.waitForSelector('iframe.sk-iframe', { timeout: 30000 })).contentFrame(); } else p.f = p.mainFrame();
    await p.f.waitForFunction(() => window.SonKartOyun, null, { timeout: 30000 }); yaz('açıldı', ad, hub ? 'ana site' : 'oyun sayfası', String(y.status())); P.push(p);
  }
  const net = await P[2].evaluate(async () => { const s = [...document.scripts].map((x) => x.src).find((x) => /net\.js/.test(x)); return [s.replace(location.origin, ''), /let geldi = true/.test(await (await fetch(s)).text())]; }); yaz('net.js', net[0], 'düzeltmeli:', net[1]);
  const [A, ...M] = P;
  try {
    await A.f.locator('#bArkadas').click(); await A.f.locator('#bKur').click(); await A.f.waitForFunction(() => /^[A-Z2-9]{4}$/.test(document.getElementById('lobiKod').textContent), null, { timeout: 20000 });
    const kod = await A.f.locator('#lobiKod').textContent();
    await M[0].f.locator('#bArkadas').click(); await M[0].f.locator('#kod').fill('ZZZZ'); await M[0].f.locator('#bKatil').click(); await bek(3000); yaz('yanlış kod:', (await bak(M[0])).ileti);
    for (const p of M) { if ((await bak(p)).ekran === 'menu') await p.f.locator('#bArkadas').click(); await p.f.locator('#kod').fill(kod); await p.f.locator('#bKatil').click(); await bek(2500); }
    await hepsi('kod girildi', P); for (const p of P) await p.screenshot({ path: `${CIK}/lobi-${p.ad}.png` });
    await A.f.locator('#bBaslat').click(); await bek(4000); await hepsi('başlatıldı', P); yaz('dördünde aynı masa:', await ayni(P)); for (const p of P) await p.screenshot({ path: `${CIK}/masa-${p.ad}.png` });
    let once = '', n = 0; const b = Date.now(); while (n < 8 && Date.now() - b < 60000) { for (const p of P) await hamle(p).catch(() => {}); const s = await ozet(A); if (s !== once) { once = s; n++; } await bek(150); }
    await bek(2500); await hepsi(n + ' değişiklikten sonra', P); yaz('dördünde aynı masa:', await ayni(P)); for (const p of P) await p.screenshot({ path: `${CIK}/hamle-${p.ad}.png` });
  } finally {
    for (const p of [...P].reverse()) { try { const e = (await bak(p)).ekran; if (e === 'lobi') await p.f.locator('#bAyril').click({ timeout: 3000 }); else if (e === 'masa') { await p.f.evaluate(() => { for (const x of ['cekilen', 'mevsim', 'halka']) SonKartUI.perdeKapat(x); }); await p.f.locator('#bMola').click({ timeout: 3000 }); await bek(700); await p.f.locator('#cikCik').click({ timeout: 3000 }); } await bek(800); } catch (e) { yaz('çıkış', p.ad, String(e.message).slice(0, 80)); } }
    yaz('çıkıldı', (await Promise.all(P.map(bak))).map((x) => x.ekran)); await t.close();
  }
})().catch((e) => { yaz('HATA', String(e.stack || e)); process.exit(1); });
