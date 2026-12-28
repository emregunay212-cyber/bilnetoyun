/* Kelimelik: oyun ana sayfanın içinde, gerçek Firebase SDK'sı ve sahte sunucuyla (helpers/iki-cihaz.js); çocukların her biri ayrı cihazdadır.
   Kurallar tarayıcısız tests/kelimelik-mac-motor.mjs'te, sözlük tests/kelimelik-motor.mjs'te sınanır; burada ekran, ağ ve tam maçlar var.
     KELIMELIK_SURUM=<commit>   oyunun o sürümdeki dosyalarını sınar (kusurun eski kodda kırmızı olduğunu göstermek için)
     FOTO=<klasör>              ekran resimlerini oraya yazar */
'use strict';
/* global KelimelikEngine, KelimelikAI, KelimelikNet */

const path = require('path');
const { execFileSync } = require('child_process');
const { test: base, expect } = require('@playwright/test');
const { cihaz, ac, kapatHepsi } = require('./helpers/iki-cihaz');
const { SahteSunucu } = require('./helpers/sahte-sunucu');
const E = require('../games/kelimelik/engine.js');

const CANLI = '88afcfc';                        // çocukların açık kalmış sekmesindeki sürüm (son yayımlanan)
const SURUM = process.env.KELIMELIK_SURUM || '', FOTO = process.env.FOTO || '';
const YOL = 'rooms/kelimelik', BOYLAR = [[390, 664], [320, 568], [844, 390], [1366, 625]];
const TUR = { js: 'text/javascript', css: 'text/css', html: 'text/html', txt: 'text/plain' };

/** Sunucu diziyi { 0:…, 1:… } diye tutar: SDK gibi diziye çevirir */
const dizili = (v) => { if (v === null || typeof v !== 'object') return v; const K = Object.keys(v), o = K.map((k) => dizili(v[k])); return K.length && K.every((k, i) => k === String(i)) ? o : Object.fromEntries(K.map((k, i) => [k, o[i]])); };

const git = new Map();
function eskiDosya(surum, f) {
    const k = surum + ':' + f;
    if (!git.has(k)) { let d = null; try { d = execFileSync('git', ['show', `${surum}:games/kelimelik/${f}`], { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }); } catch (e) { /* depo geçmişi yok */ } git.set(k, d); }
    return git.get(k);
}

const test = base.extend({
    ev: async ({ browser, baseURL }, use) => {
        const sunucu = new SahteSunucu(), S = [];
        /** Yeni bir çocuk: kendi cihazı, oyun ana sayfadan açılmış. { surum, hazirla(baglam), ...bağlam ayarı } */
        const cocuk = async (ad, { surum = SURUM, hazirla, ...baglam } = {}) => {
            const tarayici = { newContext: async (o) => {
                const c = await browser.newContext(o);
                if (surum) await c.route(/\/games\/kelimelik\/[^/?]+(\?|$)/, (r) => { const f = new URL(r.request().url()).pathname.split('/').pop(), d = eskiDosya(surum, f); return d ? r.fulfill({ body: d, contentType: TUR[f.split('.').pop()] }) : r.fulfill({ status: 404, body: '' }); });
                if (hazirla) await hazirla(c);
                return c;
            } };
            const s = await cihaz(tarayici, sunucu, 'kelimelik', ad, { baseURL, baglam });
            S.push(s); s.dokun = !!baglam.hasTouch;
            await cerceve(s);
            return s;
        };
        await use({ sunucu, cocuk, odalar: () => dizili(sunucu.al(YOL)) || {} });
        for (const s of S) expect.soft(s.hatalar, s.ad + ': konsol temiz').toEqual([]);
        await kapatHepsi(S);
    },
});

/* ── Çocuğun yaptıkları ── */
async function cerceve(s) {
    s.f = await (await s.p.waitForSelector('iframe.zo-iframe')).contentFrame();
    await s.f.waitForSelector('.kl-menu, .kl-board');
}
const dug = (s, ad) => s.f.locator('button', { hasText: ad });
const bas = (s, l) => (s.dokun ? l.tap() : l.click());
const kare = (s, r, c) => s.f.locator('.kl-cell').nth(r * 15 + c);
const tas = (s, h) => s.f.locator('#kl-rack .kl-tile', { hasText: new RegExp('^' + (h === '*' ? '·' : h) + '\\d*$') }).first();
const ileti = (s) => s.f.locator('#kl-msg');
const pencere = (s) => s.f.getByRole('dialog', { name: 'Joker hangi harf olsun?' });
/** Aynı yere `kac` kez çabucak basar; öğe beklenmez, sonrakiler o an orada ne varsa ona gider */
async function cift(s, x, y, kac = 2) {
    for (let i = 1; i <= kac; i++) {
        if (i > 1) await s.p.waitForTimeout(110);
        if (s.dokun) await s.p.touchscreen.tap(x, y); else { await s.p.mouse.move(x, y); await s.p.mouse.down({ clickCount: i }); await s.p.mouse.up({ clickCount: i }); }
    }
}
const orta = async (l) => { const k = await l.boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
/** Ekran yeni çıktıysa dokunuş almaya başlamasını bekler (Playwright'ın kendi beklemesi yalnız l.tap ve l.click içindir) */
const hazir = (s) => s.f.waitForFunction(() => !document.querySelector('.yeni'));
const foto = async (s, ad) => { if (FOTO) await s.p.screenshot({ path: `${FOTO}/${ad}.png` }); };

async function koy(s, harfler, r = 7, c = 7) { for (const [i, h] of [...harfler].entries()) { await bas(s, tas(s, h)); await bas(s, kare(s, r, c + i)); } }
const oyna = (s) => bas(s, dug(s, /Oyna$/));
const gec = (s) => bas(s, dug(s, /Geç$/));
async function tekBasina(s) { await bas(s, dug(s, 'Tek Başına')); await s.f.waitForSelector('.kl-board'); }
async function robotla(s, zorluk = 'Kolay') { await bas(s, dug(s, 'Yapay Zekaya')); await bas(s, dug(s, zorluk)); await s.f.waitForSelector('.kl-board'); }
/** Torbadan sırayla çekilecek eller (önce çocuk, sonra robot); torbaBos: sonra torba biter */
const eller = (s, L, torbaBos = false) => s.f.evaluate(([l, bos]) => {
    const asil = KelimelikEngine.draw;
    KelimelikEngine.draw = (bag, n) => {
        if (!l.length) return asil(bag, n);
        const el = [...l.shift()];
        for (const h of el) { const i = bag.indexOf(h); if (i >= 0) bag.splice(i, 1); }
        if (bos && !l.length) bag.length = 0;
        return el;
    };
}, [L, torbaBos]);

/** Ekranda ne var: tahta, el, sayaçlar */
const durum = (s) => s.f.evaluate(() => {
    const harf = (t) => (t.firstChild.textContent === '·' ? '*' : t.firstChild.textContent), g = (x) => { const e = document.querySelector(x); return e ? e.textContent : ''; }, sayi = (x) => Number(g(x));
    const tahta = [...document.querySelectorAll('.kl-cell')].flatMap((k, i) => { const t = k.querySelector('.kl-tile'); return t ? [{ r: Math.floor(i / 15), c: i % 15, letter: harf(t), joker: t.classList.contains('joker') }] : []; });
    const d = [...document.querySelectorAll('.kl-buttons button')];
    return { baslik: g('.kl-title'), ileti: g('#kl-msg'), tahta, el: [...document.querySelectorAll('#kl-rack .kl-tile')].map(harf), ben: sayi('#kl-me'), torba: sayi('#kl-bag'), oteki: sayi('#kl-opp'), sirada: d.length > 0 && !d[2].disabled };
});
/** Hamleyi `beyin` sayfasındaki robot düşünür: eski sürümle oynarken iki sözlükte de geçen sözcük çıksın */
const dusun = (beyin, d, zor) => beyin.f.evaluate(([{ tahta, el }, z]) => {
    const B = KelimelikEngine.newBoard(); for (const t of tahta) B[t.r][t.c] = { letter: t.letter, joker: t.joker };
    const h = KelimelikAI.findBestMove(B, el, z); return h ? h.placed : null;
}, [d, zor]);
/** Hamleyi ekrandaki düğmelerle yapar; olmadıysa Geç. → 'hamle' ya da pas geçmenin nedeni */
const yap = (s, konan) => s.f.evaluate(async (L) => {
    const d = (x) => [...document.querySelectorAll('.kl-buttons button')].find((b) => b.textContent.endsWith(x)), K = document.querySelectorAll('.kl-cell');
    for (const p of L || []) {
        const R = [...document.querySelectorAll('#kl-rack .kl-tile')], bul = (h) => R.find((t) => t.firstChild.textContent === h);
        ((!p.joker && bul(p.letter)) || bul('·')).click(); K[p.r * 15 + p.c].click();
        const h = [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent === p.letter); if (h) h.click();
    }
    if (L) { d('Oyna').click(); await new Promise((r) => setTimeout(r, 0)); if (!d('Oyna') || d('Oyna').disabled) return 'hamle'; }
    const neden = L ? document.querySelector('#kl-msg').textContent : 'hamle bulunamadı';
    if (L) d('Geri Al').click();
    d('Geç').click(); return neden;
}, konan);

/** A kurar, B kodla katılır. a, b: bağlam ayarı ya da menüde bekleyen, önceden açılmış çocuk */
async function oda(ev, a = {}, b = {}) {
    const A = a.f ? a : await ev.cocuk('Ada', a), B = b.f ? b : await ev.cocuk('Bora', b);
    await bas(A, dug(A, 'Oda Kur'));
    const kod = await A.f.locator('.kl-bigcode').textContent();
    await misafirOl(B, kod);
    for (const s of [A, B]) await s.f.waitForSelector('.kl-board');
    const yol = `${YOL}/${kod}`, al = () => dizili(ev.sunucu.al(yol)), [pa, pb] = al().pids;
    return { A, B, kod, yol, al, pa, pb };
}
async function misafirOl(s, kod) { await s.f.locator('#kl-joincode').fill(kod); await bas(s, dug(s, 'Katıl')); }
const odaToplami = (o) => (o.bag || []).length + Object.values(o.racks || {}).flat().length + (o.board || []).length;
const tahtaya = (soz) => [...soz].map((l, i) => ({ r: 7, c: 7 + i, l }));
const evDugmesi = (s) => s.p.locator('#btn-home').evaluate((b) => b.click());
const menuYazisi = (s) => s.f.locator('.kl-menu');
/** Kilitlenen telefon: ağ gitmiş, iki yönde de ileti yok, sunucu henüz fark etmemiş. Dönen işlev: sunucu kopmayı fark eder */
function sessizKes(s, sunucu) {
    const L = [...s.hat.baglar], asil = sunucu.istek; s.hat.kesik = true;
    for (const b of L) { b.veri = () => {}; b.sessiz = true; }
    if (!Object.hasOwn(sunucu, 'istek')) sunucu.istek = function (b, d) { return b.sessiz ? undefined : asil.call(this, b, d); };
    return () => { for (const b of L) b.kapat(); };
}
/** Ağ gelir, tarayıcı da bunu haber verir: SDK beklemeden bağlanır */
const agGeldi = (s) => { s.hat.ac(); return s.f.evaluate(() => { window.dispatchEvent(new Event('online')); }); };
/** Koptuğu anı geri çeker: 30 saniyelik bekleme kısalır */
const kopmayiEskit = (ev, yol, kim, ms) => ev.sunucu.koy(`${yol}/koptu/${kim}`, Date.now() - ms);
/** Öğe çerçevenin görünen yerinde mi: dışarı taşan piksel (0: bütünüyle görünür) */
const tasma = (s, secici) => s.f.evaluate((q) => { const k = document.querySelector(q).getBoundingClientRect(); return Math.round(Math.max(0, -k.top, k.bottom - innerHeight, -k.left, k.right - innerWidth)); }, secici);

/* ── 1. Joker ── */
for (const [en, boy] of BOYLAR) test(`joker ${en}x${boy}: pencere ve Oyna kaydırmadan görünür; seçilen harf 0 puanla oynanır, geri alınınca yine joker`, async ({ ev }) => {
    const s = await ev.cocuk('Ada', { viewport: { width: en, height: boy }, ...(en < 1000 ? { hasTouch: true, isMobile: true } : {}) });
    await eller(s, ['KED*ABA']); await tekBasina(s);
    const gorunur = async (l, ad) => { const k = await l.boundingBox(); expect(k, ad).toBeTruthy(); expect(k.x, ad).toBeGreaterThanOrEqual(0); expect(k.y, ad).toBeGreaterThanOrEqual(0); expect(k.x + k.width, ad).toBeLessThanOrEqual(en + 0.5); expect(k.y + k.height, ad).toBeLessThanOrEqual(boy + 0.5); };
    const kaymaz = () => s.f.evaluate(() => { const d = document.scrollingElement; return [d.scrollHeight - innerHeight, d.scrollWidth - innerWidth].map((n) => Math.max(0, n)); });
    for (const ad of [/Oyna$/, /Geç$/, 'Menü']) await gorunur(dug(s, ad), String(ad));
    await gorunur(s.f.locator('.kl-board'), 'tahta'); expect((await s.f.locator('.kl-board').boundingBox()).width, 'tahta küçülüp dokunulmaz olmasın').toBeGreaterThan(290); await gorunur(s.f.locator('#kl-rack'), 'raf');
    expect(await kaymaz(), 'oyun ekranı kaymaz').toEqual([0, 0]);
    await koy(s, 'KED'); await koy(s, '*', 7, 10);
    await expect(pencere(s)).toBeVisible();
    await foto(s, `joker-${en}x${boy}`);
    const tuslar = await pencere(s).evaluate((d) => [...d.querySelectorAll('button')].map((b) => { const k = b.getBoundingClientRect(); return { ad: b.textContent, en: k.width, boy: k.height }; }));
    expect(tuslar.map((t) => t.ad).join('')).toBe('ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZVazgeç');
    for (const t of tuslar) { expect(t.en, t.ad).toBeGreaterThanOrEqual(44); expect(t.boy, t.ad).toBeGreaterThanOrEqual(44); }
    await gorunur(pencere(s), 'pencere'); await gorunur(dug(s, 'Vazgeç'), 'Vazgeç');
    expect(await pencere(s).evaluate((d) => d.scrollHeight - d.clientHeight), 'pencere kaymaz').toBeLessThanOrEqual(0);
    await bas(s, dug(s, 'Vazgeç'));
    await expect(pencere(s)).toHaveCount(0);
    expect((await durum(s)).el.sort().join('')).toBe('*AAB'); await expect(kare(s, 7, 10).locator('.kl-tile')).toHaveCount(0);
    await koy(s, '*', 7, 10); await bas(s, pencere(s).getByRole('button', { name: 'İ', exact: true }));
    const jk = kare(s, 7, 10).locator('.kl-tile');
    await expect(jk).toHaveText('İ0'); await expect(jk).toHaveClass(/joker/);
    await foto(s, `jokerli-${en}x${boy}`);
    await bas(s, kare(s, 7, 10)); await expect(tas(s, '*'), 'geri alınan taş yine joker').toHaveText('·0');
    await koy(s, '*', 7, 10); await bas(s, pencere(s).getByRole('button', { name: 'İ', exact: true }));
    await oyna(s);
    const puan = E.evaluateMove(E.newBoard(), tahtaya('KEDİ').map((t, i) => ({ r: t.r, c: t.c, letter: t.l, joker: i === 3 }))).score;
    await expect(ileti(s)).toHaveText(`+${puan} puan! (KEDİ)`); expect((await durum(s)).ben).toBe(puan);
    await expect(kare(s, 7, 10).locator('.kl-tile')).toHaveText('İ0');
});

test('joker klavyeyle: odak pencerede kalır, ok ve harf tuşları çalışır, Esc yalnız pencereyi kapatır', async ({ ev }) => {
    const s = await ev.cocuk('Ada');
    await eller(s, ['KED*ABA']); await tekBasina(s);
    const odak = () => s.f.evaluate(() => document.activeElement.textContent), tus = (t) => s.p.keyboard.press(t);
    await koy(s, 'KED'); await koy(s, '*', 7, 10);
    await expect(pencere(s)).toHaveAttribute('aria-modal', 'true');
    expect(await odak()).toBe('A');
    await tus('Shift+Tab'); expect(await odak()).toBe('Vazgeç');
    for (let i = 0; i < 30; i++) { await tus('Tab'); expect(await pencere(s).evaluate((d) => d.contains(document.activeElement)), 'odak pencerede').toBe(true); }
    expect(await odak()).toBe('Vazgeç'); await tus('Tab'); expect(await odak()).toBe('A');
    await tus('ArrowRight'); expect(await odak()).toBe('B'); await tus('ArrowDown'); expect(await odak()).not.toBe('B'); await tus('ArrowUp'); expect(await odak()).toBe('B');
    await expect(s.f.locator('#kl-root'), 'arkadaki ekran okuyucuya ve klavyeye kapalı').toHaveJSProperty('inert', true);
    await tus('Escape');
    await expect(pencere(s)).toHaveCount(0); await expect(s.f.locator('#kl-root')).toHaveJSProperty('inert', false); await expect(s.f.locator('.kl-board')).toBeVisible(); await expect(s.p.locator('iframe.zo-iframe'), 'oyun açık kalır').toBeVisible();
    await expect(tas(s, '*')).toBeVisible();
    await koy(s, '*', 7, 10); await tus('i'); await expect(kare(s, 7, 10).locator('.kl-tile')).toHaveText('İ0');
    await bas(s, kare(s, 7, 10)); await koy(s, '*', 7, 10); await tus('ArrowRight'); await tus('Enter'); await expect(kare(s, 7, 10).locator('.kl-tile')).toHaveText('B0');
});

test('joker sürüklenerek konunca da harf sorulur', async ({ ev }) => {
    const s = await ev.cocuk('Ada');
    await eller(s, ['KED*ABA']); await tekBasina(s);
    await tas(s, '*').dragTo(kare(s, 7, 7));
    await expect(pencere(s)).toBeVisible();
    await bas(s, pencere(s).getByRole('button', { name: 'Ş', exact: true }));
    await expect(kare(s, 7, 7).locator('.kl-tile')).toHaveText('Ş0');
});

for (const [ad, baglam] of [['dokunma', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }], ['fare', {}]]) test(`joker seçiliyken kareye çift ${ad}: ikinci basış harf seçmez, pencere açık kalır, sonra seçim çalışır`, async ({ ev }) => {
    const s = await ev.cocuk('Ada', { ...baglam });
    await eller(s, ['KED*ABA']); await tekBasina(s);
    for (const [r, c] of [[7, 7], [5, 7], [9, 8]]) {
        await bas(s, tas(s, '*'));
        await cift(s, ...await orta(kare(s, r, c)));
        await s.p.waitForTimeout(100);
        await expect(pencere(s), `${r},${c}`).toBeVisible(); expect((await durum(s)).tahta).toEqual([]);
        await bas(s, dug(s, 'Vazgeç')); await expect(pencere(s)).toHaveCount(0);
    }
    await koy(s, '*'); await bas(s, pencere(s).getByRole('button', { name: 'M', exact: true })); await expect(kare(s, 7, 7).locator('.kl-tile')).toHaveText('M0');
});

for (const [en, boy] of [[844, 390], [390, 664], [1366, 625]]) test(`harf penceresi kapanırken çift dokunuş ${en}x${boy}: ikincisi alttaki düğmeye ya da taşa geçmez`, async ({ ev }) => {
    test.setTimeout(90000);
    const s = await ev.cocuk('Ada', { viewport: { width: en, height: boy }, ...(en < 1000 ? { hasTouch: true, isMobile: true } : {}) });
    await eller(s, ['KED*ABA', 'ALTINSE']); await robotla(s, 'Orta'); await koy(s, 'KED'); await koy(s, '*', 7, 10);
    // Pencerenin hangi düğmesinin altında neye basılabiliyor: her birine bir nokta
    const [dx, dy] = await s.p.locator('iframe.zo-iframe').evaluate((e) => { const k = e.getBoundingClientRect(); return [k.x + e.clientLeft, k.y + e.clientTop]; });
    const noktalar = await s.f.evaluate(() => {
        const P = [...document.querySelectorAll('[role=dialog] button')].map((b) => [b.textContent, b.getBoundingClientRect()]);
        return [...document.querySelectorAll('.kl-buttons button, .kl-exit, #kl-rack .kl-tile, .kl-cell.has-tile')].flatMap((a) => {
            const k = a.getBoundingClientRect(); let ortak = null;
            for (const [ad, p] of P) {
                const x0 = Math.max(k.left, p.left), x1 = Math.min(k.right, p.right), y0 = Math.max(k.top, p.top), y1 = Math.min(k.bottom, p.bottom), alan = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
                if (x1 - x0 > 6 && y1 - y0 > 6 && (!ortak || alan > ortak.alan)) ortak = { ad, alt: a.textContent, alan, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
            }
            return ortak ? [ortak] : [];
        }).sort((a, b) => /Geç$/.test(b.alt) - /Geç$/.test(a.alt));       // önce sırayı götürebilecek olan
    });
    expect(noktalar.length, 'pencerenin altında basılacak bir şey var').toBeGreaterThan(0);
    const once = await durum(s);
    for (const n of noktalar) {
        await s.p.waitForTimeout(500);                       // pencere yeni açıldı: ilk dokunuş da sayılmaz
        await cift(s, n.x + dx, n.y + dy); await s.p.waitForTimeout(150);
        const d = await durum(s), harf = n.ad === 'Vazgeç' ? '' : n.ad, ad = `"${n.ad}" (altında ${n.alt})`;
        expect([d.tahta.map((t) => t.letter).join(''), d.el.sort().join(''), d.ileti, d.torba, d.sirada], ad).toEqual(['KED' + harf, harf ? 'AAB' : '*AAB', once.ileti, once.torba, true]);
        await expect(s.f.locator('.kl-tile.sel'), ad).toHaveCount(0);
        if (harf) await bas(s, kare(s, 7, 10));
        await koy(s, '*', 7, 10);
    }
    // Yalnız dokunulan yer kapanır: harfi seçip hemen Oyna'ya basan (ya da taş sürükleyen) beklemez
    await s.p.waitForTimeout(500);
    const [hx, hy] = await orta(pencere(s).getByRole('button', { name: 'İ', exact: true })), [ox, oy] = await orta(dug(s, /Oyna$/));
    expect(Math.max(Math.abs(hx - ox), Math.abs(hy - oy)), 'İ ile Oyna ayrı yerde').toBeGreaterThan(40);
    await cift(s, hx, hy, 1); await cift(s, ox, oy, 1);
    await expect.poll(async () => (await durum(s)).ben, 'hemen basılan Oyna çalışır').toBeGreaterThan(0);
});

test('taşa ve kareye çift dokunuş: ikincisi seçimi bırakmaz, konan taşı rafa yollamaz; ayrı dokunuşlar yine geri alır', async ({ ev }) => {
    for (const baglam of [{ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }, {}]) {
        const s = await ev.cocuk('Ada', baglam);
        await eller(s, ['KED*ABA']); await tekBasina(s); await hazir(s);
        await cift(s, ...await orta(tas(s, 'K'))); await expect(s.f.locator('#kl-rack .kl-tile.sel')).toHaveText('K1');
        await cift(s, ...await orta(kare(s, 7, 7))); await expect(kare(s, 7, 7).locator('.kl-tile')).toHaveText('K1');
        await s.p.waitForTimeout(500); await bas(s, kare(s, 7, 7)); expect((await durum(s)).tahta).toEqual([]);
        await bas(s, tas(s, 'E')); await s.p.waitForTimeout(500); await bas(s, tas(s, 'E')); await expect(s.f.locator('.kl-tile.sel')).toHaveCount(0);
    }
});

/** Parmakla sürükler: Chromium'da gerçek dokunma olayları, öteki motorlarda sayfaya verilen pointer olayları. hedef [x, y] ise parmak oraya
    gider; bir kareyse çocuk gibi TAŞA bakar: taş o karenin üstünde görünene dek parmağını düzeltir (parmak ekrandan çıkamaz).
    basla: taşın neresinden tutulur (ortadan px) · kay: karenin ortasından kaç px kaçık bırakılır · duran: bu sırada başka bir parmağın üstünde
    durduğu taş · arada: parmak kalkmadan hemen önce olan iş. → parmak kalkmadan önce taşın göründüğü kare ("r,c") ya da null */
async function parmakla(s, l, hedef, { basla = [0, 0], kay = [0, 0], duran, arada } = {}) {
    await hazir(s);
    const [a, b] = await orta(l), D = duran && await orta(duran), ekran = s.p.viewportSize(), cdp = s.c.browser().browserType().name() === 'chromium' ? await s.c.newCDPSession(s.p) : null;
    const [dx, dy] = await s.p.locator('iframe.zo-iframe').evaluate((e) => { const k = e.getBoundingClientRect(); return [k.x + e.clientLeft, k.y + e.clientTop]; });
    /** tur: 'Start' | 'Move' | 'End'; ikinci parmak (duran) hep yerinde */
    const yolla = async (tur, P, id = 7) => {
        if (cdp) return cdp.send('Input.dispatchTouchEvent', { type: 'touch' + tur, touchPoints: [...(D ? [{ x: D[0], y: D[1], id: 6 }] : []), ...(id === 7 && tur !== 'End' ? [{ x: P[0], y: P[1], id: 7 }] : [])] });
        return s.f.evaluate(([t, x, y, i, tek]) => (t === 'pointerdown' ? document.elementFromPoint(x, y).closest('.kl-tile') : document.body).dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: i, pointerType: 'touch', isPrimary: tek, clientX: x, clientY: y })), [{ Start: 'pointerdown', Move: 'pointermove', End: 'pointerup' }[tur], P[0] - dx, P[1] - dy, id, id === 6 || !D]);
    };
    const git = async (A, B) => { for (let i = 1; i <= 8; i++) { await yolla('Move', [A[0] + (B[0] - A[0]) * i / 8, A[1] + (B[1] - A[1]) * i / 8]); await s.p.waitForTimeout(16); } return B; };
    const taslak = () => s.f.evaluate(() => {                   // taşın görünen ortası ve üstünde durduğu kare
        const g = document.querySelector('.kl-golge'); if (!g) return { kare: null };
        const k = g.getBoundingClientRect(), x = k.left + k.width / 2, y = k.top + k.height / 2;
        const i = [...document.querySelectorAll('.kl-cell')].findIndex((e) => { const c = e.getBoundingClientRect(); return x >= c.left - 1 && x <= c.right + 1 && y >= c.top - 1 && y <= c.bottom + 1; });
        return { x, y, kare: i < 0 ? null : `${Math.floor(i / 15)},${i % 15}` };
    });
    if (D) await yolla('Start', D, 6);
    let P = [a + basla[0], b + basla[1]]; await yolla('Start', P);
    if (!hedef.boundingBox) P = await git(P, hedef);
    else {
        const k = await hedef.boundingBox(), H = [k.x + k.width / 2 + kay[0], k.y + k.height / 2 + kay[1]], icinde = (n, en) => Math.max(4, Math.min(en - 4, n));
        P = await git(P, [icinde(H[0], ekran.width), icinde(H[1] + 42, ekran.height)]);
        for (let i = 0; i < 10; i++) {
            const g = await taslak(); if (!g.kare && !g.x) break;
            const fx = H[0] - dx - g.x, fy = H[1] - dy - g.y; if (Math.abs(fx) <= k.width / 2 && Math.abs(fy) <= k.height / 2) break;
            P = await git(P, [icinde(P[0] + 0.7 * fx, ekran.width), icinde(P[1] + 0.7 * fy, ekran.height)]);
        }
    }
    if (arada) await arada();
    const { kare: nerede } = await taslak();
    await yolla('End', P); if (D) { if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await yolla('End', D, 6); }
    if (cdp) await cdp.detach();
    return nerede;
}
test('parmakla sürükleme: taş bırakıldığı kareye konur, jokerde harf sorulur, dışarı bırakılan rafa döner', async ({ ev }) => {
    const s = await ev.cocuk('Ada', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    await eller(s, ['KED*ABA']); await tekBasina(s);
    await parmakla(s, tas(s, 'K'), kare(s, 7, 7)); await expect(kare(s, 7, 7).locator('.kl-tile')).toHaveText('K1');
    await parmakla(s, tas(s, 'E'), kare(s, 7, 7)); expect((await durum(s)).tahta, 'dolu kareye konmaz').toHaveLength(1);
    await parmakla(s, tas(s, 'E'), await orta(s.f.locator('.kl-hud'))); expect((await durum(s)).el.sort().join('')).toBe('*AABDE');
    await parmakla(s, tas(s, 'E'), kare(s, 7, 8)); await parmakla(s, tas(s, 'D'), kare(s, 7, 9));
    await parmakla(s, tas(s, '*'), kare(s, 7, 10)); await expect(pencere(s)).toBeVisible(); await bas(s, pencere(s).getByRole('button', { name: 'İ', exact: true }));
    await expect(s.f.locator('.kl-golge, .drop-ok, .suruluyor')).toHaveCount(0);
    await oyna(s); await expect(ileti(s)).toHaveText(/puan! \(KEDİ\)/);
    await bas(s, tas(s, 'A')); await expect(s.f.locator('#kl-rack .kl-tile.sel'), 'kaymayan parmak dokunuştur').toHaveCount(1);
});

for (const [en, boy] of [[390, 664], [360, 640], [320, 568], [768, 1024], [844, 390]]) test(`parmakla sürüklenen taş göründüğü kareye düşer ${en}x${boy}: on beş sıranın hepsi, taş neresinden tutulursa tutulsun`, async ({ ev }) => {
    test.setTimeout(90000);
    const s = await ev.cocuk('Ada', { viewport: { width: en, height: boy }, hasTouch: true, isMobile: true });
    await eller(s, ['KEDİABA']); await tekBasina(s);
    const pay = (await kare(s, 0, 0).boundingBox()).width / 2 - 2, kotu = [];
    for (let r = 0; r < 15; r++) {
        const c = (r * 4 + 1) % 15;
        const nerede = await parmakla(s, s.f.locator('#kl-rack .kl-tile').nth(r % 7), kare(s, r, c), { basla: [[0, 0], [-12, 10], [10, -12]][r % 3], kay: [r % 2 ? pay : -pay, r % 4 < 2 ? pay : -pay] });
        const t = (await durum(s)).tahta.map((k) => `${k.r},${k.c}`).join(' ');
        if (t !== `${r},${c}` || nerede !== t) kotu.push(`hedef ${r},${c} · göründüğü ${nerede} · düştüğü ${t || 'yok'}`);
        await s.p.waitForTimeout(20); await bas(s, dug(s, 'Geri Al'));
    }
    expect(kotu).toEqual([]);
});

test('ıstakada yana ya da biraz yukarı kayan parmak taşı tahtaya koymaz; bir parmak taşın üstünde dururken öteki sürükler', async ({ ev }) => {
    for (const [en, boy] of [[390, 664], [320, 568]]) {
        const s = await ev.cocuk('Ada', { viewport: { width: en, height: boy }, hasTouch: true, isMobile: true });
        await eller(s, ['KEDİABA']); await tekBasina(s);
        const [x, y] = await orta(tas(s, 'İ'));
        for (const [px, py, basla] of [[60, 0], [-60, -6], [90, 8], [3, -18], [0, -36, [0, -18]], [0, 40]]) { await parmakla(s, tas(s, 'İ'), [x + px, y + py], { basla: basla || [0, 0] }); expect((await durum(s)).tahta, `${px},${py}`).toEqual([]); }
        await parmakla(s, tas(s, 'K'), kare(s, 7, 7), { duran: tas(s, 'B') });
        await expect(kare(s, 7, 7).locator('.kl-tile')).toHaveText('K1'); await expect(s.f.locator('.kl-golge, .drop-ok')).toHaveCount(0);
    }
});

for (const [ad, olay] of [
    ['rakibin ağı koparsa', ({ A, B }) => { B.hat.kes(); return expect(ileti(A)).toHaveText(/bekleniyor/); }],
    ['rakibin ağı kopup gelirse', async ({ A, B, al }) => { B.hat.kes(); await expect(ileti(A)).toHaveText(/bekleniyor/); await agGeldi(B); await expect(ileti(A)).toHaveText('Sıra sende.', { timeout: 15000 }); expect(al().koptu).toBeUndefined(); }],
    ['kendi ağı koparsa', ({ A }) => { A.hat.kes(); return expect(ileti(A)).toHaveText(/Bağlantın koptu/); }],
    ['rakip çıkarsa', async ({ A, B }) => { await bas(B, dug(B, 'Menü')); await expect(menuYazisi(A)).toContainText('Rakip ayrıldı'); await expect(A.f.locator('.kl-golge'), 'parmak kalkmadan da gider').toHaveCount(0); }],
]) test(`taş parmaktayken ${ad}: taş ekranda asılı kalmaz`, async ({ ev }) => {
    test.setTimeout(60000);
    const parmakli = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }, o = await oda(ev, parmakli, parmakli), { A } = o;
    ev.sunucu.koy(`${o.yol}/racks/${o.pa}`, [...'KED*ABA']); await expect(tas(A, 'E')).toBeVisible();
    const nerede = await parmakla(A, tas(A, 'E'), kare(A, 7, 7), { arada: () => olay(o) }), golge = A.f.locator('.kl-golge, .drop-ok, .suruluyor');
    await expect(golge).toHaveCount(0);
    if (/rakibin/.test(ad)) { await expect(kare(A, 7, 7).locator('.kl-tile'), 'sürükleme kesilmez, taş göründüğü kareye konur').toHaveText('E1'); expect(nerede).toBe('7,7'); return; }
    if (/kendi/.test(ad)) {
        expect((await durum(A)).tahta).toEqual([]); await agGeldi(A); await expect(ileti(A)).toHaveText('Sıra sende.', { timeout: 15000 });
        await parmakla(A, tas(A, '*'), kare(A, 7, 7), { arada: () => olay(o) }); await expect(pencere(A), 'oynayamayan çocuğa harf sorulmaz').toHaveCount(0); await expect(golge).toHaveCount(0);
        return;
    }
    await bas(A, dug(A, 'Yeni Oyun')); await eller(A, ['KEDİABA']); await tekBasina(A); await expect(golge).toHaveCount(0);
    await parmakla(A, tas(A, 'K'), kare(A, 7, 7)); await expect(kare(A, 7, 7).locator('.kl-tile')).toHaveText('K1'); await expect(golge).toHaveCount(0);
});

test('joker çevrim içi: odaya gerçek harf ve ayrı işaret yazılır, rakip harfi ve 0 puanı görür', async ({ ev }) => {
    const o = await oda(ev);
    ev.sunucu.koy(`${o.yol}/racks/${o.pa}`, [...'KED*ABA']);
    await koy(o.A, 'KED'); await koy(o.A, '*', 7, 10); await bas(o.A, pencere(o.A).getByRole('button', { name: 'İ', exact: true })); await oyna(o.A);
    await expect(ileti(o.B)).toHaveText(/^Rakip: KEDİ \(\+\d+\)\. Sıra sende\.$/);
    expect(o.al().board).toEqual([...tahtaya('KED'), { r: 7, c: 10, l: 'İ', j: 1 }]);
    await expect(kare(o.B, 7, 10).locator('.kl-tile')).toHaveText('İ0'); await expect(kare(o.B, 7, 10).locator('.kl-tile')).toHaveClass(/joker/);
});

/* ── 2. Kopma ── */
test('kopan çocuk dönünce oyun kaldığı yerden sürer; bu arada rakip bekler ve oynayabilir', async ({ ev }) => {
    test.setTimeout(90000);
    const { sunucu } = ev, { A, B, yol, al, pa, pb } = await oda(ev);
    sunucu.koy(yol + '/racks/' + pa, [...'KEDİABA']); sunucu.koy(yol + '/racks/' + pb, [...'LERTANE']);
    await koy(A, 'KEDİ'); await oyna(A); await expect(ileti(B)).toHaveText(/Sıra sende/);
    const elA = al().racks[pa], puanA = al().scores[pa];
    A.hat.kes();
    await expect(ileti(B)).toHaveText(/Arkadaşının bağlantısı koptu, bekleniyor/); await expect(ileti(A)).toHaveText(/Bağlantın koptu/);
    expect(al().state).toBe('PLAYING'); expect(typeof al().koptu[pa]).toBe('number');
    await foto(B, 'kopma-bekleyen');
    await koy(B, 'LER', 7, 11); await oyna(B); await expect(ileti(B)).toHaveText(/bekleniyor/);
    A.hat.ac();
    await expect(ileti(A)).toHaveText('Rakibin 10 puan aldı. Sıra sende.', { timeout: 40000 }); await expect(ileti(B)).toHaveText('Rakip oynuyor...');
    const son = al(); expect([son.racks[pa], son.scores[pa], son.koptu, son.leftBy]).toEqual([elA, puanA, undefined, undefined]);
    expect((await durum(A)).tahta.map((t) => t.letter).join('')).toBe('KEDİLER'); expect((await durum(A)).el.sort()).toEqual([...elA].sort());
    await gec(A); await expect(ileti(B)).toHaveText('Rakip pas geçti. Sıra sende.');
});

/** Sayfa sunucuya bağlandıktan ms sonra, "döndüm" yazısı daha yoldayken düğmeye basar */
const baglaninca = (s, secici, ms) => s.f.evaluate(([q, t]) => {
    const r = window.KL_DB.ref('.info/connected'), f = (v) => { if (!v.val()) return; r.off('value', f); setTimeout(() => document.querySelector(q).click(), t); };
    r.on('value', f);
}, [secici, ms]);
test('dönüşü sunucuya varmadan Menü düğmesine basan çocuk, sonraki maçta kısa bir kopmadan döner', async ({ ev }) => {
    test.setTimeout(90000);
    const { A, B } = await oda(ev);
    ev.sunucu.gecikme = 300; B.hat.kes(); await expect(ileti(B)).toHaveText(/Bağlantın koptu/);
    await baglaninca(B, '.kl-exit', 20); await agGeldi(B);
    await expect(menuYazisi(A)).toContainText('Rakip ayrıldı', { timeout: 15000 }); await expect(B.f.locator('#kl-joincode')).toBeVisible();
    ev.sunucu.gecikme = 0; await bas(A, dug(A, 'Yeni Oyun'));
    const { al, pb } = await oda(ev, A, B);
    B.hat.kes(); await expect(ileti(A)).toHaveText(/bekleniyor/); await B.p.waitForTimeout(2000); await agGeldi(B);
    await expect(ileti(A), 'dönen çocuk beklenmez').toHaveText('Sıra sende.', { timeout: 10000 }); expect((al().koptu || {})[pb]).toBeUndefined();
    await gec(A); await expect(ileti(B)).toHaveText('Rakip pas geçti. Sıra sende.'); await gec(B); await expect(ileti(A)).toHaveText('Rakip pas geçti. Sıra sende.');
});

/** Sırası geldiği (Geç düğmesi açıldığı) an, sayfanın içinden: ms sonra Geç'e basar */
const acilincaGec = (s, ms) => s.f.evaluate((t) => new Promise((r) => {
    const d = [...document.querySelectorAll('.kl-buttons button')].find((b) => b.textContent.endsWith('Geç'));
    const v = setInterval(() => { if (d.disabled) return; clearInterval(v); setTimeout(() => { d.click(); r(); }, t); }, 4);
}), ms);
for (const [gecikme, dokun] of [[300, 400], [600, 700]]) test(`dönünce oynayan çocuğun ağı hemen bir daha koparsa hamlesi yitmez, ekranı sunucudan ayrılmaz (${gecikme} ms gecikme)`, async ({ ev }) => {
    test.setTimeout(60000);
    const { A, B, yol, al, pb } = await oda(ev);
    ev.sunucu.koy(yol, { ...al(), turn: pb }); await expect(ileti(B)).toHaveText('Sıra sende.');
    ev.sunucu.gecikme = gecikme; B.hat.kes(); await expect(ileti(B)).toHaveText(/Bağlantın koptu/);
    const basti = acilincaGec(B, dokun); await agGeldi(B); await basti;
    await B.p.waitForTimeout(100); B.hat.kes(); await B.p.waitForTimeout(1000); await agGeldi(B);
    await expect(ileti(A)).toHaveText('Rakip pas geçti. Sıra sende.', { timeout: 15000 }); await expect(ileti(B)).toHaveText('Rakip oynuyor...'); expect(al().koptu).toBeUndefined();
});

test('hamlesinin yanıtı yolda kaybolan çocuk dönünce eski tahtaya oynayamaz: sözcüğü yeni tahtaya göre denetlenir', async ({ ev }) => {
    test.setTimeout(60000);
    const { A, B, yol, al, pa, pb } = await oda(ev), taslar = (s) => s.f.locator('.kl-cell .kl-tile');
    ev.sunucu.koy(yol, { ...al(), board: tahtaya('KEDİ'), racks: { [pa]: [...'AATKELM'], [pb]: [...'LERABAT'] } }); for (const s of [A, B]) await expect(taslar(s)).toHaveCount(4);
    ev.sunucu.gecikme = 600; await koy(A, 'A', 6, 9); await koy(A, 'A', 8, 9); await oyna(A); await expect.poll(() => al().board.length, { intervals: [20] }).toBe(6); A.hat.kes();
    await expect(ileti(B)).toHaveText(/Sıra sende/); await gec(B); await expect.poll(() => al().turn).toBe(pa);
    // Düğmeler açılır açılmaz oynar: yeni tahtada TA, TEK ve sözlükte olmayan bir sözcük çıkar
    const gordugu = A.f.evaluate(() => new Promise((r) => {
        const d = (x) => [...document.querySelectorAll('.kl-buttons button')].find((b) => b.textContent.endsWith(x)), K = document.querySelectorAll('.kl-cell');
        const v = setInterval(() => {
            if (d('Geç').disabled) return; clearInterval(v);
            const n = document.querySelectorAll('.kl-cell .kl-tile').length;
            for (const [h, y] of [['T', 6 * 15 + 8], ['K', 8 * 15 + 8]]) { [...document.querySelectorAll('#kl-rack .kl-tile')].find((t) => t.firstChild.textContent === h).click(); K[y].click(); }
            d('Oyna').click(); r(n);
        }, 4);
    }));
    await agGeldi(A); expect.soft(await gordugu, 'oynarken gördüğü taş').toBe(6);
    await expect(ileti(A)).toHaveText('İşaretli sözcük sözlükte yok.'); await A.p.waitForTimeout(1500);
    for (const s of [A, B]) await expect(menuYazisi(s), s.ad + ': maç sürüyor').toHaveCount(0);
    expect(al().board).toHaveLength(6);
});

test('üst üste kopan çocuk ağ gelince gecikmeden döner; çok yavaş ağda süren bağlanma yarıda kesilmez', async ({ ev }) => {
    test.setTimeout(90000);
    const { A, B } = await oda(ev), yazi = () => ileti(A).textContent();
    await B.f.evaluate(() => { Math.random = () => 0.999; });      // SDK'nın her denemede uzayan rastgele bekleyişi en uzun hâliyle
    let sure = 0;
    for (const sn of [10, 5.5]) {
        B.hat.kes(); await expect(ileti(A)).toHaveText(/bekleniyor/); await B.p.waitForTimeout(sn * 1000);
        B.hat.ac(); const t = Date.now(); await expect.poll(yazi, { intervals: [100], timeout: 25000 }).toBe('Sıra sende.'); sure = Date.now() - t;      // tarayıcı "ağ geldi" demedi
    }
    expect(sure, 'ikinci dönüş (ms)').toBeLessThan(4000);
    B.hat.kes(); await expect(ileti(B)).toHaveText(/Bağlantın koptu/); ev.sunucu.gecikme = 6000; await agGeldi(B);
    await B.f.evaluate(() => new Promise((r, hata) => { setTimeout(() => hata(new Error('bağlanamadı')), 12000); window.KL_DB.ref('.info/connected').on('value', (v) => { if (v.val()) r(); }); }));
});

test('kopan çocuk 30 saniyede dönmezse bekleyene söylenir; bekleyenin saati bir saat ileri olsa da süre aynıdır', async ({ ev }) => {
    test.setTimeout(120000);
    const ileri = (c) => c.addInitScript(() => { const G = Date, k = 3600000; window.Date = class extends G { constructor(...a) { if (a.length) super(...a); else super(G.now() + k); } static now() { return G.now() + k; } }; });
    const { A, B, al, pb } = await oda(ev, {}, { hazirla: ileri });
    A.hat.kes(); const bas_ = Date.now();
    await expect(ileti(B)).toHaveText(/bekleniyor/);
    await B.p.waitForTimeout(25000 - (Date.now() - bas_));
    await expect(ileti(B), '25. saniyede hâlâ bekleniyor').toHaveText(/bekleniyor/);
    await expect(B.f.locator('.kl-menu')).toContainText('Arkadaşın geri dönmedi. Kazandın!', { timeout: 12000 });
    const sure = (Date.now() - bas_) / 1000; expect(sure).toBeGreaterThan(29); expect(sure).toBeLessThan(34);
    expect([al().state, al().winner]).toEqual(['OVER', pb]);
    A.hat.ac();
    await expect(A.f.locator('.kl-menu')).toContainText('Bağlantın uzun süre koptu, oyun sensiz bitti.', { timeout: 60000 });
});

for (const once of ['kuran', 'katılan']) test(`okulun ağı ikisinde birden kesilir, önce ${once} döner: kimse ayrılmış sayılmaz, maç kaldığı yerden sürer`, async ({ ev }) => {
    test.setTimeout(90000);
    const { A, B, al } = await oda(ev), [ilk, son] = once === 'kuran' ? [A, B] : [B, A];
    A.hat.kes(); B.hat.kes(); for (const s of [A, B]) await expect(ileti(s)).toHaveText(/Bağlantın koptu/);
    expect(Object.keys(al().koptu)).toHaveLength(2);
    await agGeldi(ilk); await expect(ileti(ilk)).toHaveText(/bekleniyor/, { timeout: 15000 });
    await agGeldi(son); await expect(ileti(A)).toHaveText('Sıra sende.', { timeout: 15000 }); await expect(ileti(B)).toHaveText('Rakip oynuyor...');
    const o = al(); expect([o.state, o.koptu, o.leftBy]).toEqual(['PLAYING', undefined, undefined]);
    await gec(A); await expect(ileti(B)).toHaveText('Rakip pas geçti. Sıra sende.'); await gec(B); await expect(ileti(A)).toHaveText('Rakip pas geçti. Sıra sende.');
});

test('sayfası yenilenen çocuk aynı koltuğa döner', async ({ ev }) => {
    test.setTimeout(60000);
    const { sunucu } = ev, { A, B, yol, al, pa } = await oda(ev);
    sunucu.koy(yol + '/racks/' + pa, [...'KEDİABA']); await koy(A, 'KEDİ'); await oyna(A); await expect(ileti(B)).toHaveText(/Sıra sende/);
    const el = al().racks[pa];
    await A.p.reload(); await expect(ileti(B)).toHaveText(/bekleniyor/);
    await ac(A); await cerceve(A); await A.f.waitForSelector('.kl-board');
    await expect(ileti(B)).toHaveText(/Sıra sende/); await expect(ileti(B)).not.toHaveText(/bekleniyor/);
    expect(al().pids[0]).toBe(pa); expect((await durum(A)).el.sort()).toEqual([...el].sort()); expect(al().koptu).toBeUndefined();
    await gec(B); await expect(ileti(A)).toHaveText('Rakip pas geçti. Sıra sende.');
});

test('bekleyen kurucu koparsa odası silinir; bilerek çıkan hemen "ayrıldı" yazar (menüden ve ana sayfadan)', async ({ ev }) => {
    test.setTimeout(90000);
    const K = await ev.cocuk('Can');
    await bas(K, dug(K, 'Oda Kur')); await K.f.waitForSelector('.kl-bigcode'); await expect.poll(() => Object.keys(ev.odalar()).length).toBe(1);
    K.hat.kes(); await expect.poll(() => Object.keys(ev.odalar()).length).toBe(0);
    await expect(K.f.locator('#kl-menuerr')).toHaveText(/oda kapandı/i);
    for (const cik of [(s) => bas(s, dug(s, 'Menü')), evDugmesi]) {
        const { A, B, al } = await oda(ev);
        await cik(A);
        await expect(B.f.locator('.kl-menu')).toContainText('Rakip ayrıldı', { timeout: 3000 });
        await expect.poll(al, { message: 'ikisi de çıkınca oda kalmaz' }).toBeNull();
        await kapatHepsi([A, B]);
    }
});

for (const [ad, sessiz] of [['telefonu kilitliyken', true], ['tam o anda ağı koparken', false]]) test(`${ad} rakibi çıkan çocuk, dönünce "Rakip ayrıldı" görür; oda kalmaz`, async ({ ev }) => {
    test.setTimeout(60000);
    const { A, B, al, pb } = await oda(ev);
    if (sessiz) { const farkEt = sessizKes(B, ev.sunucu); await gec(A); await bas(A, dug(A, 'Menü')); await expect.poll(() => al().leftBy).toBe(al().pids[0]); farkEt(); }
    else { ev.sunucu.gecikme = 150; await bas(A, dug(A, 'Menü')); await A.p.waitForTimeout(60); B.hat.kes(); }
    await expect.poll(() => al().leftBy, 'kopma sözü, çıkanın adını ezdi').toBe(pb);
    ev.sunucu.gecikme = 0; B.hat.ac();
    await expect(menuYazisi(B)).toContainText('Rakip ayrıldı', { timeout: 40000 }); await expect.poll(al).toBeNull();
});

test('hamlesinin yanıtı ya da rakibin hamlesi yoldayken ana sayfaya dönen çocuğun çıkışı kaybolmaz', async ({ ev }) => {
    test.setTimeout(90000);
    for (const [gecikme, ara, kim] of [[300, 100, 'A'], [600, 400, 'A'], [300, 100, 'B']]) {
        ev.sunucu.gecikme = 0;
        const { A, B, al } = await oda(ev), oynayan = kim === 'A' ? A : B;
        if (kim === 'B') { await gec(A); await expect(ileti(B)).toHaveText(/Sıra sende/); }
        ev.sunucu.gecikme = gecikme;
        await dug(oynayan, /Geç$/).evaluate((b) => b.click()); await A.p.waitForTimeout(ara); await evDugmesi(A);
        await expect(menuYazisi(B), `${gecikme} ms gecikmede ${ara} ms sonra`).toContainText('Rakip ayrıldı', { timeout: 5000 });
        await expect.poll(al, 'oda kalmaz').toBeNull();
        await kapatHepsi([A, B]);
    }
});

test('oyunu bitiren hamle sunucuya varmadıysa kazanan ilan edilmez; tek kazanan olur', async ({ ev }) => {
    test.setTimeout(90000);
    const { sunucu } = ev, { A, B, yol, al, pa, pb } = await oda(ev);
    sunucu.koy(yol, { ...al(), passes: 3, scores: { [pa]: 50, [pb]: 10 } }); await expect(A.f.locator('#kl-me')).toHaveText('50');
    const farkEt = sessizKes(A, sunucu);
    await gec(A); await expect(ileti(A)).toHaveText('Gönderiliyor...'); await expect(dug(A, /Geç$/)).toBeDisabled();
    await A.p.waitForTimeout(1000); await expect(menuYazisi(A)).toHaveCount(0);
    farkEt(); A.hat.ac();
    await expect(ileti(A), 'yazılmayan pas geri gelir').toHaveText(/Sıra sende/, { timeout: 40000 }); await expect(menuYazisi(B)).toHaveCount(0);
    await gec(A);
    await expect(menuYazisi(A)).toContainText('Kazandın'); await expect(menuYazisi(B)).toContainText('Kaybettin');
});

test('kopan tam süre dolarken dönerse iki kazanan çıkmaz, oyun sürer', async ({ ev }) => {
    test.setTimeout(60000);
    const { sunucu } = ev, { A, B, yol, al } = await oda(ev);
    A.hat.kes(); await expect(ileti(B)).toHaveText(/bekleniyor/);
    // A bağlandı ama yazıları B'nin "süre doldu" yazısından hemen önce sunucuya varıyor; B bunu yanıt gelene kadar bilmiyor
    const asil = sunucu.istek, bekleyen = []; let tut = true;
    sunucu.istek = function (b, d) { return tut && A.hat.baglar.has(b) ? bekleyen.push([b, d]) : asil.call(this, b, d); };
    A.hat.ac(); await expect.poll(() => bekleyen.length, { timeout: 40000 }).toBeGreaterThan(0);
    const ilkYazi = new Promise((r) => { sunucu.istek = function (b, d) {
        if (tut && A.hat.baglar.has(b)) return bekleyen.push([b, d]);
        if (tut && d.a === 'p' && !A.hat.baglar.has(b)) { tut = false; sunucu.istek = asil; sunucu.koy(yol, { ...al(), koptu: null, leftBy: null }); for (const [x, y] of bekleyen) asil.call(this, x, y); r(); }
        return asil.call(this, b, d);
    }; });
    sunucu.gecikme = 250; await ilkYazi; await B.p.waitForTimeout(1500); sunucu.gecikme = 0;
    for (const s of [A, B]) await expect(menuYazisi(s), s.ad).toHaveCount(0);
    expect(al().state).toBe('PLAYING'); await expect(ileti(A)).toHaveText('Sıra sende.', { timeout: 20000 }); await expect(ileti(B)).toHaveText('Rakip oynuyor...');
});

test('ağ yokken sayfasını yenileyen çocuk koltuğunu kaybetmez: ağ gelince döner', async ({ ev }) => {
    test.setTimeout(90000);
    const { A, B, yol, al, pa } = await oda(ev);
    await A.p.reload(); A.hat.kes(); await ac(A); await cerceve(A);
    await expect(menuYazisi(A)).toContainText('Oyununa dönülüyor');
    await expect(menuYazisi(A)).toContainText('Bağlanılamadı. İnternetini denetle, sonra yeniden dene.', { timeout: 12000 }); await expect(dug(A, 'Yeniden dene')).toBeVisible();
    await foto(A, 'donus-baglanti-yok');
    kopmayiEskit(ev, yol, pa, 2000); A.hat.ac();
    await A.f.waitForSelector('.kl-board', { timeout: 25000 }); await expect(ileti(A)).toHaveText('Sıra sende.'); await expect(ileti(B)).toHaveText('Rakip oynuyor...'); expect(al().pids[0]).toBe(pa);
    // Vazgeçen çocuk için kayıt silinir
    await A.p.reload(); A.hat.kes(); await ac(A); await cerceve(A); await bas(A, dug(A, 'Vazgeç')); await expect(dug(A, 'Hızlı Eşleş')).toBeVisible();
    expect(await A.f.evaluate(() => sessionStorage.getItem('kl_oda'))).toBeNull();
});

test('yenilenen sayfaya bağlantı kitaplığı inmezse koltuk kaydı silinmez: "Yeniden dene" oyuna döndürür', async ({ ev }) => {
    const { A, B } = await oda(ev); let inmez = true;
    await A.c.route(/firebase-(app|database)-compat\.js/, (r) => (inmez && r.request().frame().url().includes('/games/kelimelik/') ? r.fulfill({ contentType: 'text/javascript', body: '' }) : r.fallback()));
    await A.p.reload(); await ac(A); await cerceve(A); await expect(dug(A, 'Yeniden dene')).toBeVisible();
    inmez = false; await bas(A, dug(A, 'Yeniden dene')); await cerceve(A);
    await A.f.waitForSelector('.kl-board'); await expect(ileti(A)).toHaveText('Sıra sende.'); await expect(ileti(B)).toHaveText('Rakip oynuyor...');
});

/* ── 3. Çift dokunuş, bağlantı yok, vazgeçme ── */
for (const [en, boy] of [[1366, 625], [1280, 600], [320, 568], [360, 560], [667, 331], [568, 274]]) test(`menüdeki durum ve hata cümlesi görünür yerde ${en}x${boy}: düğmeler ve ana sayfa kaymaz`, async ({ ev }) => {
    const s = await ev.cocuk('Ada', { viewport: { width: en, height: boy }, ...(en < 1000 ? { hasTouch: true, isMobile: true } : {}) });
    const yerler = () => s.f.evaluate(() => [...document.querySelectorAll('.kl-menu button')].map((b) => Math.round(b.getBoundingClientRect().top + document.scrollingElement.scrollTop)));
    const once = await yerler(), sayfa = await s.p.evaluate(() => scrollY), hata = s.f.locator('#kl-menuerr');
    ev.sunucu.gecikme = 400;
    for (const [i, kod] of ['KLMN', 'ZZZZ'].entries()) {
        if (i) await s.f.evaluate(() => { document.scrollingElement.scrollTop = 9999; });          // çocuk menüyü aşağı kaydırmış
        await misafirOl(s, kod); await expect(hata).toHaveText('Katılınıyor...'); expect(await tasma(s, '#kl-menuerr'), 'Katılınıyor...').toBe(0);
        await expect(hata).toHaveText('Oda bulunamadı.'); expect(await tasma(s, '#kl-menuerr'), 'Oda bulunamadı.').toBe(0);
        expect(await yerler(), 'düğmeler yerinde').toEqual(once);
    }
    // En uzun cümle iki satır olur: o da görünür ve yer değiştirmez
    s.hat.kes(); await dug(s, 'Oda Kur').evaluate((b) => b.click()); await expect(hata).toHaveText(/^Bağlanılamadı/, { timeout: 11000 });
    expect(await tasma(s, '#kl-menuerr'), 'Bağlanılamadı').toBe(0); expect(await s.f.evaluate(() => { const y = (q) => document.querySelector(q).getBoundingClientRect(); return y('.kl-menuerr').bottom <= y('.kl-menu button').top && getComputedStyle(document.querySelector('.kl-sub')).visibility; }), 'cümle düğmeye ve tanıtım satırına binmez').toBe('hidden');
    expect(await yerler()).toEqual(once); expect(await s.p.evaluate(() => scrollY)).toBe(sayfa);
    await foto(s, `menu-hata-${en}x${boy}`);
});

/** Misafir Katıl'a bastı, sunucu yazdı, yanıt yolda: nasil(B) o anda olur */
async function yoldaKatil(ev, nasil) {
    const A = await ev.cocuk('Ada'), B = await ev.cocuk('Bora'); await bas(A, dug(A, 'Oda Kur')); const kod = await A.f.locator('.kl-bigcode').textContent();
    ev.sunucu.gecikme = 400; await misafirOl(B, kod);
    await expect.poll(() => (ev.odalar()[kod].pids || []).length, { intervals: [20] }).toBe(2);
    await nasil(B); ev.sunucu.gecikme = 0;
    return { A, B, al: () => ev.odalar()[kod] };
}
test('katılırken ağı kopan misafir ağ gelince oyununa girer', async ({ ev }) => {
    test.setTimeout(60000);
    const { A, B } = await yoldaKatil(ev, (b) => b.hat.kes());
    await expect(ileti(A)).toHaveText(/bekleniyor/); B.hat.ac();
    await B.f.waitForSelector('.kl-board', { timeout: 20000 }); await expect(ileti(A)).toHaveText('Sıra sende.'); await gec(A); await expect(ileti(B)).toHaveText('Rakip pas geçti. Sıra sende.');
});
test('katılırken ağı kopup 10 saniye gelmeyen misafir, ağ gelince yeniden Katıl deyip aynı koltuğa oturur', async ({ ev }) => {
    test.setTimeout(90000);
    const { A, B, al } = await yoldaKatil(ev, (b) => b.hat.kes()), hata = B.f.locator('#kl-menuerr');
    await expect(hata).toHaveText(/^Bağlanılamadı/, { timeout: 12000 }); B.hat.ac();
    await expect.poll(() => (al() || {}).state, { timeout: 25000, message: 'kurucu yeniden bekler' }).toBe('WAITING'); await expect(A.f.locator('.kl-bigcode')).toBeVisible();
    await misafirOl(B, await A.f.locator('.kl-bigcode').textContent()); await B.f.waitForSelector('.kl-board'); await expect(ileti(A)).toHaveText('Sıra sende.');
});
test('katılırken sekmesini kapatan misafir hayalet koltuk bırakmaz: kurucuya 30 saniyede söylenir', async ({ ev }) => {
    test.setTimeout(90000);
    const { A } = await yoldaKatil(ev, (b) => b.p.goto('about:blank'));
    await expect(ileti(A)).toHaveText(/bekleniyor/); await expect(menuYazisi(A)).toContainText('Arkadaşın geri dönmedi. Kazandın!', { timeout: 40000 });
});
test('katılırken ana sayfaya dönen misafir, kurucuyu bekletmez', async ({ ev }) => {
    const { A, al } = await yoldaKatil(ev, evDugmesi);
    await expect(menuYazisi(A)).toContainText('Rakip ayrıldı'); await expect.poll(al).toBeUndefined();
});

test('çift dokunuş tek oda açar, tek koltuk alır; düğmeler ilk dokunuştan sonra kapalıdır', async ({ ev }) => {
    ev.sunucu.gecikme = 300;
    const A = await ev.cocuk('Ada'), B = await ev.cocuk('Bora'), C = await ev.cocuk('Can');
    await dug(A, 'Oda Kur').dblclick();
    const kod = await A.f.locator('.kl-bigcode').textContent();
    await A.p.waitForTimeout(1500); expect(Object.keys(ev.odalar())).toEqual([kod]);
    await B.f.locator('#kl-joincode').fill(kod); await dug(B, 'Katıl').dblclick();
    await B.f.waitForSelector('.kl-board'); await A.f.waitForSelector('.kl-board');
    expect(ev.odalar()[kod].pids).toHaveLength(2);
    const kapali = await C.f.evaluate(() => {
        const D = [...document.querySelectorAll('.kl-menu button')], hizli = D.find((d) => d.textContent.includes('Hızlı'));
        hizli.click(); const k = D.filter((d) => d.disabled).map((d) => d.textContent); hizli.click(); return k;
    });
    expect(kapali.map((t) => t.replace(/^\P{L}+/u, ''))).toEqual(['Hızlı Eşleş', 'Oda Kur', 'Katıl']);
    await C.f.waitForSelector('.kl-bigcode'); await C.p.waitForTimeout(1500);
    expect(Object.keys(ev.odalar())).toHaveLength(2);
});

for (const [en, boy] of [[390, 664], [320, 568], [768, 1024], [844, 390], [1366, 625]]) test(`ekran değişirken çift dokunuş ${en}x${boy}: ikincisi yeni ekranın düğmesine basmaz`, async ({ ev }) => {
    test.setTimeout(60000);
    const s = await ev.cocuk('Ada', { viewport: { width: en, height: boy }, ...(en < 1000 ? { hasTouch: true, isMobile: true } : {}) });
    const cifte = async (ad) => { const l = dug(s, ad); await l.scrollIntoViewIfNeeded(); await hazir(s); await cift(s, ...await orta(l)); await s.p.waitForTimeout(600); };
    const menude = async (neden) => { await expect(s.f.locator('.kl-title'), neden).toHaveText('KELİMELİK'); await expect(dug(s, 'Oda Kur'), neden).toBeEnabled(); await expect(s.f.locator('#kl-menuerr'), neden).toHaveText(''); expect(ev.odalar(), neden).toEqual({}); };
    await eller(s, ['AT', 'ĞJ'], true); await robotla(s); await koy(s, 'AT'); await oyna(s); await expect(s.f.locator('.kl-title')).toHaveText('OYUN BİTTİ');
    await cifte('Yeni Oyun'); await menude('Yeni Oyun');
    // Hızla basmayı sürdüren çocuk: parmağı durana dek hiçbiri sayılmaz
    await eller(s, ['AT', 'ĞJ'], true); await robotla(s); await koy(s, 'AT'); await oyna(s); await expect(s.f.locator('.kl-title')).toHaveText('OYUN BİTTİ'); await hazir(s);
    await cift(s, ...await orta(dug(s, 'Yeni Oyun')), 7); await s.p.waitForTimeout(600); await menude('Yeni Oyun, yedi kez');
    await cifte('Yapay Zekaya'); await expect(s.f.locator('.kl-sub'), 'zorluk çocuğa sorulur').toHaveText('Zorluk seç');
    for (const zorluk of ['Kolay', 'Orta', 'Zor']) {
        await cifte(zorluk); const d = await durum(s);
        expect([d.ileti, d.sirada, d.torba], zorluk).toEqual(['İlk kelimeyi ortadaki ★ kareye koy.', true, 86]); await expect(s.f.locator('.kl-tile.sel'), zorluk).toHaveCount(0);
        await cifte('Menü'); await menude('Menü'); await bas(s, dug(s, 'Yapay Zekaya'));
    }
    await cifte('Geri'); await menude('Geri');
    await bas(s, dug(s, 'Oda Kur')); await s.f.waitForSelector('.kl-bigcode'); await cifte('İptal'); await expect.poll(() => ev.odalar()).toEqual({}); await menude('İptal');
});

test('ekranı değiştiren dokunuştan hemen sonra başka yere basmak çalışır; ekran kendiliğinden değişmişse o an basılan yer sayılmaz', async ({ ev }) => {
    const { A, B } = await oda(ev, { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    const s = await ev.cocuk('Can', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }); await hazir(s);
    const zeka = await orta(dug(s, 'Yapay Zekaya')); await cift(s, ...zeka, 1);
    const kolay = await orta(dug(s, 'Kolay')); expect(Math.abs(kolay[1] - zeka[1])).toBeGreaterThan(40); await cift(s, ...kolay, 1); await s.f.waitForSelector('.kl-board', { timeout: 2000 });
    // Rakip çıktığı anda çocuk tahtaya basıyor olabilir: sonuç ekranının düğmesi o an dokunuş almaz, sonra alır
    await A.f.evaluate(() => { window.sonucAni = new Promise((r) => { new MutationObserver((_, g) => { const b = document.querySelector('.kl-menu button'); if (b) { g.disconnect(); r([b.textContent, getComputedStyle(b).pointerEvents]); } }).observe(document.querySelector('#kl-root'), { childList: true, subtree: true }); }); });
    await bas(B, dug(B, 'Menü')); expect(await A.f.evaluate(() => window.sonucAni)).toEqual(['Yeni Oyun', 'none']); await expect(menuYazisi(A)).toContainText('Rakip ayrıldı');
    await bas(A, dug(A, 'Yeni Oyun')); await expect(A.f.locator('.kl-title')).toHaveText('KELİMELİK');
});

test('tek başına, torba boşken Geç düğmesine çift dokunmak oyunu bitirmez; bitirmek için ayrıca basılır', async ({ ev }) => {
    const s = await ev.cocuk('Ada', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    await eller(s, ['ĞJ'], true); await tekBasina(s); await hazir(s);
    await cift(s, ...await orta(dug(s, /Geç$/))); await s.p.waitForTimeout(100);
    await expect(ileti(s)).toHaveText('Torba boş. Bitirmek için bir kez daha Geç düğmesine bas.');
    await gec(s); await expect(menuYazisi(s)).toContainText('OYUN BİTTİ');
});

/** 2022'den eski tablet: :has bilmez, içinde geçtiği kuralın tümünü atar */
const hassiz = (c) => c.route(/\/games\/kelimelik\/style\.css/, async (r) => { const css = SURUM ? String(eskiDosya(SURUM, 'style.css')) : await (await r.fetch()).text(); return r.fulfill({ contentType: TUR.css, body: css.replace(/:has\(/g, ':bilinmeyen(') }); });
for (const [en, boy] of BOYLAR) test(`:has bilmeyen eski tarayıcı ${en}x${boy}: hata cümlesi tanıtım satırına binmez, oyun ekranı aynı kalır`, async ({ ev }) => {
    const baglam = { viewport: { width: en, height: boy }, ...(en < 1000 ? { hasTouch: true, isMobile: true } : {}) }, s = await ev.cocuk('Ada', { ...baglam, hazirla: hassiz }), yeni = await ev.cocuk('Bora', baglam);
    await expect(s.f.locator('.kl-sub')).toBeVisible();
    await misafirOl(s, 'ZZZZ'); await expect(s.f.locator('#kl-menuerr')).toHaveText('Oda bulunamadı.'); await expect(s.f.locator('.kl-sub')).toBeHidden();
    await foto(s, `has-yok-menu-${en}x${boy}`);
    const yerler = (c) => c.f.evaluate(() => [...document.querySelectorAll('.kl-board, .kl-hud, #kl-rack, .kl-buttons button, .kl-exit')].map((e) => { const k = e.getBoundingClientRect(); return [k.left, k.top, k.right, k.bottom].map(Math.round); }));
    for (const c of [s, yeni]) { await tekBasina(c); await hazir(c); }
    await foto(s, `has-yok-oyun-${en}x${boy}`);
    expect(await yerler(s), 'yeni tarayıcıdakiyle aynı yerleşim').toEqual(await yerler(yeni));
    expect(await tasma(s, '.kl-btn.play')).toBe(0); expect(await tasma(s, '.kl-exit')).toBe(0);
});

test('bağlantı yoksa 10 saniyede anlaşılır cümle; ağ gelince yeniden dokunmak yeter, kuyrukta oda kalmaz', async ({ ev }) => {
    test.setTimeout(90000);
    const s = await ev.cocuk('Ada');
    s.hat.kes(); const bas_ = Date.now();
    await bas(s, dug(s, 'Oda Kur')); await expect(dug(s, 'Oda Kur')).toBeDisabled(); await expect(dug(s, 'Tek Başına')).toBeEnabled();
    await expect(s.f.locator('#kl-menuerr')).toHaveText('Bağlanılamadı. İnternetini denetle, sonra yeniden dene.', { timeout: 11000 });
    expect(Date.now() - bas_).toBeLessThan(11000); await expect(dug(s, 'Oda Kur')).toBeEnabled();
    await foto(s, 'baglanti-yok');
    s.hat.ac(); await s.p.waitForTimeout(6000);
    expect(Object.keys(ev.odalar()), 'vazgeçilen kurma sonradan oda açmaz').toEqual([]); await expect(dug(s, 'Hızlı Eşleş')).toBeVisible();
    await expect(async () => { if (await dug(s, 'Oda Kur').isEnabled({ timeout: 500 })) await dug(s, 'Oda Kur').click(); await expect(s.f.locator('.kl-bigcode')).toBeVisible({ timeout: 10500 }); }).toPass({ timeout: 40000 });
    expect(Object.keys(ev.odalar())).toHaveLength(1);
});

test('yarıda bırakılan kurma ve katılma sonradan ekranı değiştirmez, hayalet oda ve dolu koltuk bırakmaz', async ({ ev }) => {
    test.setTimeout(60000);
    const A = await ev.cocuk('Ada'), B = await ev.cocuk('Bora'), C = await ev.cocuk('Can');
    await bas(B, dug(B, 'Oda Kur')); const kod = await B.f.locator('.kl-bigcode').textContent();
    ev.sunucu.gecikme = 900;
    await bas(A, dug(A, 'Oda Kur')); await tekBasina(A);
    await misafirOl(C, kod); await bas(C, dug(C, 'Yapay Zekaya'));
    await A.p.waitForTimeout(6000);
    await expect(A.f.locator('.kl-board')).toBeVisible(); await expect(C.f.locator('.kl-menu')).toContainText('Zorluk seç');
    await expect(B.f.locator('.kl-bigcode')).toHaveText(kod);
    expect(Object.keys(ev.odalar())).toEqual([kod]); expect(ev.odalar()[kod].pids).toHaveLength(1); expect(ev.odalar()[kod].state).toBe('WAITING');
    ev.sunucu.gecikme = 0; await bas(C, dug(C, 'Geri')); await misafirOl(C, kod); await C.f.waitForSelector('.kl-board');
});

/* ── 4. Aynı anda iki misafir ── */
test('aynı anda iki misafir: biri oynar, öteki "Oda dolu" görür; Hızlı Eşleş\'te öteki başka oda açar', async ({ ev }) => {
    test.setTimeout(60000);
    ev.sunucu.gecikme = 250;
    const A = await ev.cocuk('Ada'), B = await ev.cocuk('Bora'), C = await ev.cocuk('Can');
    await bas(A, dug(A, 'Oda Kur')); const kod = await A.f.locator('.kl-bigcode').textContent();
    for (const s of [B, C]) await s.f.locator('#kl-joincode').fill(kod);
    await Promise.all([B, C].map((s) => dug(s, 'Katıl').evaluate((d) => d.click())));
    await A.f.waitForSelector('.kl-board'); await A.p.waitForTimeout(2000);
    const oynayan = []; for (const s of [B, C]) if (await s.f.locator('.kl-board').count()) oynayan.push(s);
    expect(oynayan).toHaveLength(1);
    const [once, sonra] = [oynayan[0], oynayan[0] === B ? C : B];
    await expect(sonra.f.locator('#kl-menuerr')).toHaveText('Oda dolu.'); expect(ev.odalar()[kod].pids).toHaveLength(2);
    await gec(A); await expect(ileti(once)).toHaveText('Rakip pas geçti. Sıra sende.');

    const D = await ev.cocuk('Deniz'), F = await ev.cocuk('Efe');
    await bas(sonra, dug(sonra, 'Hızlı Eşleş')); await sonra.f.waitForSelector('.kl-bigcode');
    await Promise.all([D, F].map((s) => dug(s, 'Hızlı Eşleş').evaluate((d) => d.click())));
    await sonra.f.waitForSelector('.kl-board'); await D.p.waitForTimeout(2500);
    const n = async (x) => (await D.f.locator(x).count()) + (await F.f.locator(x).count());
    expect([await n('.kl-board'), await n('.kl-bigcode')]).toEqual([1, 1]);
    expect(Object.values(ev.odalar()).map((o) => o.pids.length).sort()).toEqual([1, 2, 2]);
});

for (const kac of [2, 4]) test(`bekleyen oda yokken ${kac} çocuk aynı anda Hızlı Eşleş'e basar: hepsi eşleşir, boş oda kalmaz`, async ({ ev }) => {
    test.setTimeout(90000);
    const S = []; for (let i = 0; i < kac; i++) S.push(await ev.cocuk(['Ada', 'Bora', 'Can', 'Deniz'][i]));
    ev.sunucu.gecikme = 100;
    await Promise.all(S.map((s) => dug(s, 'Hızlı Eşleş').evaluate((d) => d.click())));
    await expect.poll(() => Object.values(ev.odalar()).map((o) => o.pids.length).join(), { timeout: 30000 }).toBe(Array(kac / 2).fill(2).join());
    for (const s of S) await s.f.waitForSelector('.kl-board');
    ev.sunucu.gecikme = 0;
    const [kod, o] = Object.entries(ev.odalar())[0], sahibi = async (kim) => { for (const s of S) if (await s.f.evaluate((k) => KelimelikNet.myId() === k, kim)) return s; };
    await gec(await sahibi(o.turn)); await expect.poll(() => ev.odalar()[kod].passes).toBe(1); await expect(ileti(await sahibi(ev.odalar()[kod].turn))).toHaveText('Rakip pas geçti. Sıra sende.');
});

test('bozuk bekleyen odalar Hızlı Eşleş\'i kapatmaz: atlanır, sağlam oda bulunur; sağlam oda yoksa yenisi açılır', async ({ ev }) => {
    const bozuk = (pids) => ({ state: 'WAITING', createdAt: Date.now(), pids, bag: ['A'] });
    ev.sunucu.koy(YOL, { AAAA: bozuk(['a.b/c']), AAAB: bozuk([{ x: 1 }]), AAAC: bozuk([5]), AAAD: bozuk(['a#']), AAAE: bozuk(['a[1]']), AAAF: bozuk(['']) });
    const A = await ev.cocuk('Ada'), B = await ev.cocuk('Bora');
    await bas(A, dug(A, 'Hızlı Eşleş')); await A.f.waitForSelector('.kl-bigcode');
    await bas(B, dug(B, 'Hızlı Eşleş')); for (const s of [A, B]) await s.f.waitForSelector('.kl-board');
    await misafirOl(await ev.cocuk('Can'), 'AAAA'); expect(ev.odalar().AAAA.state, 'bozuk odaya yazılmaz').toBe('WAITING');
});

test('olmayan ve bitmiş odanın kodu: anlaşılır cümle, düğmeler yeniden açılır, odaya bir şey yazılmaz', async ({ ev }) => {
    const s = await ev.cocuk('Ada'), hata = s.f.locator('#kl-menuerr');
    await misafirOl(s, 'KLMN'); await expect(hata).toHaveText('Oda bulunamadı.'); await expect(dug(s, 'Katıl')).toBeEnabled(); expect(ev.odalar()).toEqual({});
    ev.sunucu.koy(YOL + '/KLMN', { state: 'OVER', pids: ['a', 'b'] });
    await misafirOl(s, 'klmn'); await expect(hata).toHaveText('Bu oyun bitmiş.'); expect(ev.odalar().KLMN).toEqual({ state: 'OVER', pids: ['a', 'b'] });
    await misafirOl(s, 'KL'); await expect(hata).toHaveText('4 haneli oda kodu gir.');
});

/* ── 5-7. Pas, robot sayacı, bitiş ── */
test('tahtada bekleyen taş varken Geç: toplam taş 100 kalır (çevrim içi ve yerel)', async ({ ev }) => {
    const { A, al } = await oda(ev);
    const [x, y, z] = (await durum(A)).el;
    for (const [i, h] of [x, y, z].entries()) { await koy(A, h, 7, 7 + i); if (await pencere(A).count()) await bas(A, pencere(A).getByRole('button', { name: 'A', exact: true })); }
    expect(al().turn).toBe(al().pids[0]);
    await gec(A); await expect.poll(() => al().passes).toBe(1);
    expect(odaToplami(al())).toBe(100); expect((await durum(A)).tahta).toEqual([]);
    const s = await ev.cocuk('Can'); await eller(s, ['KEDİABA']); await tekBasina(s); await koy(s, 'KED'); await gec(s);
    const d = await durum(s); expect([d.torba + d.el.length, d.tahta.length]).toEqual([100, 0]);
});

test('eski robotun hamlesi yeni oyuna sızmaz', async ({ ev }) => {
    const s = await ev.cocuk('Ada');
    await robotla(s, 'Kolay'); await gec(s); await expect(ileti(s)).toHaveText('Yapay zeka düşünüyor...');
    await bas(s, dug(s, 'Menü')); await robotla(s, 'Zor');
    await s.p.waitForTimeout(2200);
    const d = await durum(s); expect([d.tahta.length, d.ileti, d.sirada, d.torba]).toEqual([0, 'İlk kelimeyi ortadaki ★ kareye koy.', true, 86]);
});

test('torba boşken bir taraf taşını bitirince oyun hemen biter: çocuk, robot, tek başına', async ({ ev }) => {
    const s = await ev.cocuk('Ada'), menu = s.f.locator('.kl-menu');
    await eller(s, ['AT', 'ĞJ'], true); await robotla(s); await koy(s, 'AT'); await oyna(s);
    await expect(menu).toContainText('OYUN BİTTİ'); await expect(menu).toContainText('Bütün taşlarını kullandın.'); await expect(menu).toContainText('Kazandın');
    await foto(s, 'bitis-robot');
    await bas(s, dug(s, 'Yeni Oyun')); await eller(s, ['ĞJ', 'AT'], true); await robotla(s); await gec(s);
    await expect(menu).toContainText('Yapay Zeka bütün taşlarını kullandı.');
    await bas(s, dug(s, 'Yeni Oyun')); await eller(s, ['AT'], true); await tekBasina(s); await koy(s, 'AT'); await oyna(s);
    await expect(menu).toContainText('Bütün taşlarını kullandın.'); await expect(menu).toContainText('Puanın: 4');
    await bas(s, dug(s, 'Yeni Oyun')); await eller(s, ['ĞJ'], true); await tekBasina(s); await gec(s);
    await expect(ileti(s)).toHaveText(/Torba boş/); await gec(s); await expect(menu).toContainText('OYUN BİTTİ');
});

/* ── 8. Sözlük inmezse ── */
test('sözlük inmezse söylenir ve yeniden denenir; oyun ancak sözlükle başlar', async ({ ev }) => {
    test.setTimeout(60000);
    let kapali = true;
    const s = await ev.cocuk('Ada', { hazirla: (c) => c.route(/\/games\/kelimelik\/words[^/]*\.txt/, (r) => (kapali ? r.abort() : r.fallback())) });
    await bas(s, dug(s, 'Tek Başına'));
    await expect(s.f.locator('.kl-menu')).toContainText('Sözlük inmedi. İnternetini denetle, sonra yeniden dene.'); await expect(s.f.locator('.kl-board')).toHaveCount(0);
    await foto(s, 'sozluk-inmedi');
    await bas(s, dug(s, 'Menü')); await bas(s, dug(s, 'Oda Kur')); await expect(s.f.locator('#kl-menuerr')).toHaveText(/Sözlük inmedi/); expect(ev.odalar()).toEqual({});
    await bas(s, dug(s, 'Yapay Zekaya')); await bas(s, dug(s, 'Kolay')); await expect(dug(s, 'Yeniden dene')).toBeVisible();
    await eller(s, ['KEDİABA']); kapali = false;
    await bas(s, dug(s, 'Yeniden dene')); await s.f.waitForSelector('.kl-board');
    await koy(s, 'KEDİ'); await oyna(s); await expect(ileti(s)).toHaveText(/düşünüyor|Yapay Zeka/); expect((await durum(s)).ben).toBeGreaterThan(0);
});

test('sözlük isteği yanıtsız asılı kalırsa kesilir: "Yeniden dene" yeni istek yollar ve oyun açılır', async ({ ev }) => {
    test.setTimeout(60000);
    let asili = true, istek = 0;
    const s = await ev.cocuk('Ada', { hazirla: (c) => c.route(/\/games\/kelimelik\/words[^/]*\.txt/, (r) => { istek++; if (!asili) r.fallback(); }) });
    await bas(s, dug(s, 'Tek Başına')); await expect(menuYazisi(s)).toContainText('Sözlük iniyor...');
    await expect(menuYazisi(s)).toContainText('Sözlük inmedi.', { timeout: 26000 }); expect(istek).toBe(1);
    asili = false; await bas(s, dug(s, 'Yeniden dene')); await s.f.waitForSelector('.kl-board', { timeout: 8000 }); expect(istek).toBe(2);
});

/* ── 9-10. Yabancıdan gelen veri, gizli sözcük ── */
test('harfsiz joker noktalı çizilmez: sözcüğü tamamlayan harf ve joker işareti görünür', async ({ ev }) => {
    const { sunucu } = ev, { B, yol, al, pb } = await oda(ev);
    for (const [soz, gorunen] of [['K*Dİ', 'KEDİ'], ['KED*', 'KEDİ'], ['EV*ER', 'EVLER']]) {
        sunucu.koy(yol, { ...al(), turn: pb, board: tahtaya(soz) });
        await expect.poll(async () => (await durum(B)).tahta.map((t) => t.letter).join('')).toBe(gorunen);
        expect((await durum(B)).tahta.filter((t) => t.joker).map((t) => t.c - 7)).toEqual([soz.indexOf('*')]);
    }
});

test('rakibin gizli sözcüğü iletide yazılmaz, yalnız puanı yazılır; uzun ad kesilir', async ({ ev }) => {
    const { sunucu } = ev, { B, yol, al, pa, pb } = await oda(ev);
    const yaz = (words, soz) => sunucu.koy(yol, { ...al(), names: { [pa]: 'A'.repeat(24), [pb]: 'Bora' }, board: tahtaya(soz), turn: pb, last: { by: pa, name: 'Ada', words, score: 14 } });
    yaz(['KIRIM'], 'KIRIM'); await expect(ileti(B)).toHaveText('Rakibin 14 puan aldı. Sıra sende.');
    await expect(B.f.locator('#kl-opp-l')).toHaveText('A'.repeat(16)); expect(await B.f.evaluate(() => document.scrollingElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    yaz(['MASA'], 'KEDİ'); await expect(ileti(B), 'tahtada olmayan sözcük').toHaveText('Rakibin 14 puan aldı. Sıra sende.');
    yaz(['KEDİ'], 'KEDİ'); await expect(ileti(B)).toHaveText('Rakip: KEDİ (+14). Sıra sende.');
});

for (const [ad, board] of Object.entries({ 'sözlükte olmayan sözcük': tahtaya('KTRB'), 'kare dışı taş': [...tahtaya('AT'), { r: 99, c: 7, l: 'A' }], 'harf olmayan taş': [{ r: 7, c: 7, l: 'AT YAZI' }] })) {
    test(`odadan gelen ${ad} çizilmez, maç sakin bir cümleyle biter`, async ({ ev }) => {
        const { sunucu } = ev, { B, yol, al, pa, pb } = await oda(ev);
        await B.f.evaluate(() => { window.__gorulen = 0; new MutationObserver(() => { window.__gorulen = Math.max(window.__gorulen, document.querySelectorAll('.kl-cell .kl-tile').length); }).observe(document.body, { childList: true, subtree: true }); });
        sunucu.koy(yol, { ...al(), board, turn: pb, last: { by: pa, name: 'Ada', words: [], score: 5 } });
        await expect(B.f.locator('.kl-menu')).toContainText('Oyun burada bitti.'); expect(await B.f.evaluate(() => window.__gorulen)).toBe(0);
    });
}

test('kendi yazdığı gizli sözcük iletide yinelenmez; sözlükte olmayan yazılmaz, tahtada işaretlenir', async ({ ev }) => {
    const s = await ev.cocuk('Ada');
    await eller(s, ['KIRIMTB']); await tekBasina(s);
    await koy(s, 'KTRB'); await oyna(s);
    await expect(ileti(s)).toHaveText('İşaretli sözcük sözlükte yok.'); await expect(s.f.locator('.kl-cell.hatali')).toHaveCount(4);
    await foto(s, 'sozlukte-yok');
    await bas(s, dug(s, 'Geri Al')); await expect(s.f.locator('.kl-cell.hatali')).toHaveCount(0);
    // Yanlış sözcükteki joker de kırmızı çerçeve alır
    const j = await ev.cocuk('Can'); await eller(j, ['KTR*AAA']); await tekBasina(j);
    await koy(j, 'KTR'); await koy(j, '*', 7, 10); await bas(j, pencere(j).getByRole('button', { name: 'Ğ', exact: true })); await oyna(j); await expect(j.f.locator('.kl-cell.hatali')).toHaveCount(4);
    const golgeler = await j.f.evaluate(() => [...document.querySelectorAll('.kl-cell.hatali .kl-tile')].map((t) => getComputedStyle(t).boxShadow));
    expect(golgeler[0]).toContain('rgb(255, 92, 114)'); expect([...new Set(golgeler)], 'joker de öteki taşlar gibi').toHaveLength(1);
    await foto(j, 'sozlukte-yok-joker');
    await koy(s, 'KIRIM'); await oyna(s); await expect(ileti(s)).toHaveText(/^\+\d+ puan!$/);
});

/* ── Tam maçlar. Hamleleri robotun araması bulur; o, tahtadan en çok iki harf kullanan sözcüklere bakar. Maçın başında art arda dört kez
   sözcük bulamazsa (benzetimde yaklaşık 440 maçta bir) maç pasla biter: o kısa maç sayılmaz, yenisi oynanır ── */
const hizliRobot = (s) => s.f.evaluate(() => { const asil = window.setTimeout; window.setTimeout = (f, ms, ...a) => asil(f, ms > 800 && ms < 1600 ? 5 : ms, ...a); });
for (const zorluk of ['Kolay', 'Orta', 'Zor']) test(`robota karşı ${zorluk}: maç baştan sona biter, taşlar kaybolmaz`, async ({ ev }) => {
    test.setTimeout(120000);
    const s = await ev.cocuk('Ada'); await hizliRobot(s); await robotla(s, zorluk);
    let hamle = 0, d, yeniden = 0;
    for (let i = 0; i < 400; i++) {
        d = await durum(s);
        if (d.baslik && hamle <= 8 && yeniden++ < 2) { hamle = 0; await bas(s, dug(s, 'Yeni Oyun')); await robotla(s, zorluk); continue; }
        if (d.baslik) break;
        if (!d.sirada) { await s.p.waitForTimeout(20); continue; }
        const robotta = 100 - d.torba - d.tahta.length - d.el.length;
        expect(robotta, 'robotun elindeki taş').toBe(d.torba ? 7 : Math.min(7, Math.max(1, robotta)));
        if (await yap(s, await dusun(s, d, 'orta')) === 'hamle') hamle++;
        if (i === 12) await foto(s, 'mac-robot-' + zorluk.toLowerCase());
    }
    expect(d.baslik).toBe('OYUN BİTTİ'); expect(hamle).toBeGreaterThan(8);
    await expect(s.f.locator('.kl-menu')).toContainText(/Sen: \d+ {2}• {2}Yapay Zeka: \d+/);
    await bas(s, dug(s, 'Yeni Oyun')); await expect(dug(s, 'Tek Başına')).toBeVisible();
});

/** İki sayfa sırayla oynar; her adımda odadaki taş 100'dür. → oynanan hamle sayısı */
async function macOyna(o, beyin, eski) {
    const adim = []; let son;
    for (let i = 0; i < 400; i++) {
        const oda_ = o.al() || son; son = oda_;
        expect(odaToplami(oda_)).toBe(100);
        if (oda_.state === 'OVER') break;
        const s = oda_.turn === o.pa ? o.A : o.B, d = await durum(s);
        if (!d.sirada || d.tahta.length !== (oda_.board || []).length) { await s.p.waitForTimeout(20); continue; }
        adim.push(await yap(s, await dusun(beyin, d, i % 3 ? 'zor' : 'orta')));
        if (i === 14 && !eski) { await foto(o.A, 'mac-iki-ada'); await foto(o.B, 'mac-iki-bora'); }
    }
    expect(son.state, adim.join(' · ')).toBe('OVER');
    for (const s of [o.A, o.B]) await expect(s.f.locator('.kl-title')).toHaveText('OYUN BİTTİ');
    return { adim, hamle: adim.filter((a) => a === 'hamle').length, son };
}
async function uzunMac(ev, { a, b, beyin, eski } = {}) {
    for (let k = 0; ; k++) {
        const o = await oda(ev, a, b), m = await macOyna(o, beyin === 'B' ? o.B : o.A, eski);
        // Kısa maç yalnız arama sözcük bulamadıysa hoş görülür; geri çevrilen tek hamle bile kusurdur
        if (m.hamle <= 8) expect(m.adim.filter((x) => !['hamle', 'hamle bulunamadı'].includes(x))).toEqual([]);
        if (m.hamle > 8 || k === 2) { expect(m.hamle, m.adim.join(' · ')).toBeGreaterThan(8); return { ...o, ...m }; }
        await kapatHepsi([o.A, o.B]);
    }
}
test('iki sayfa: maç baştan sona biter, iki ekran aynı sonucu gösterir', async ({ ev }) => {
    test.setTimeout(150000);
    const { son, ...o } = await uzunMac(ev);
    const puan = (s) => s.f.locator('.kl-menu').textContent();
    expect(await puan(o.A)).toContain(`Sen: ${son.scores[o.pa]}  •  Rakip: ${son.scores[o.pb]}`); expect(await puan(o.B)).toContain(`Sen: ${son.scores[o.pb]}  •  Rakip: ${son.scores[o.pa]}`);
});

for (const eskiKurucu of [true, false]) test(`eski sürümü açık çocukla maç biter (${eskiKurucu ? 'eski kurucu, yeni misafir' : 'yeni kurucu, eski misafir'})`, async ({ ev }) => {
    test.setTimeout(150000);
    test.skip(!eskiDosya(CANLI, 'index.html') || !!SURUM, 'depo geçmişi yok');
    const { son } = await uzunMac(ev, eskiKurucu ? { a: { surum: CANLI }, beyin: 'B', eski: true } : { b: { surum: CANLI }, beyin: 'A', eski: true });
    const eskiAlan = ['code', 'state', 'createdAt', 'hostId', 'pids', 'names', 'scores', 'racks', 'bag', 'board', 'turn', 'passes', 'last', 'winner', 'leftBy', 'cikti'];
    for (const a of ['state', 'names', 'pids', 'scores', 'winner']) expect(son[a], a).toBeTruthy();
    expect(Object.keys(son).filter((a) => ![...eskiAlan, 'bitis'].includes(a))).toEqual([]);
});

test('eski sürümün harfsiz jokeri: yeni sürüm harfini görür, sözcüğe ekleyebilir; harf odaya da yazılır', async ({ ev }) => {
    test.skip(!eskiDosya(CANLI, 'index.html') || !!SURUM, 'depo geçmişi yok');
    const { A, B, yol, al, pa, pb } = await oda(ev, {}, { surum: CANLI });
    ev.sunucu.koy(yol, { ...al(), turn: pb, racks: { [pa]: [...'LERABAT'], [pb]: [...'KED*ABA'] } }); await expect.poll(async () => (await durum(B)).el.join('')).toBe('KED*ABA');
    await koy(B, 'KED'); await koy(B, '*', 7, 10); await oyna(B);
    await expect(ileti(A)).toHaveText(/^Rakibin \d+ puan aldı\. Sıra sende\.$/); expect((await durum(A)).tahta.map((t) => t.letter).join('')).toBe('KEDİ');
    await koy(A, 'LER', 7, 11); await oyna(A); await expect(ileti(A)).toHaveText('Rakip oynuyor...');
    expect(al().board[3]).toEqual({ r: 7, c: 10, l: 'İ', j: 1 }); await expect.poll(async () => (await durum(B)).tahta.map((t) => t.letter).join('')).toBe('KEDİLER');
});

test('eski sürümü açık çocuk, yeni sürümdeki arkadaşı kopunca "ayrıldı" görür', async ({ ev }) => {
    test.skip(!eskiDosya(CANLI, 'index.html') || !!SURUM, 'depo geçmişi yok');
    const { A, B } = await oda(ev, {}, { surum: CANLI });
    A.hat.kes(); await expect(B.f.locator('.kl-menu')).toContainText('Rakip ayrıldı');
});
