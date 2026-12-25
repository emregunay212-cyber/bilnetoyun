/* Kelimelik: oyun ana sayfanın içinde, gerçek Firebase SDK'sı ve sahte sunucuyla (helpers/iki-cihaz.js); çocukların her biri ayrı cihazdadır.
   Kurallar tarayıcısız tests/kelimelik-mac-motor.mjs'te, sözlük tests/kelimelik-motor.mjs'te sınanır; burada ekran, ağ ve tam maçlar var.
     KELIMELIK_SURUM=<commit>   oyunun o sürümdeki dosyalarını sınar (kusurun eski kodda kırmızı olduğunu göstermek için)
     FOTO=<klasör>              ekran resimlerini oraya yazar */
'use strict';
/* global KelimelikEngine, KelimelikAI */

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

/** A kurar, B kodla katılır */
async function oda(ev, a = {}, b = {}) {
    const A = await ev.cocuk('Ada', a), B = await ev.cocuk('Bora', b);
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

/* ── 3. Çift dokunuş, bağlantı yok, vazgeçme ── */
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

/* ── 9-10. Yabancıdan gelen veri, gizli sözcük ── */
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
    const eskiAlan = ['code', 'state', 'createdAt', 'hostId', 'pids', 'names', 'scores', 'racks', 'bag', 'board', 'turn', 'passes', 'last', 'winner', 'leftBy'];
    for (const a of ['state', 'names', 'pids', 'scores', 'winner']) expect(son[a], a).toBeTruthy();
    expect(Object.keys(son).filter((a) => ![...eskiAlan, 'bitis'].includes(a))).toEqual([]);
});

test('eski sürümü açık çocuk, yeni sürümdeki arkadaşı kopunca "ayrıldı" görür', async ({ ev }) => {
    test.skip(!eskiDosya(CANLI, 'index.html') || !!SURUM, 'depo geçmişi yok');
    const { A, B } = await oda(ev, {}, { surum: CANLI });
    A.hat.kes(); await expect(B.f.locator('.kl-menu')).toContainText('Rakip ayrıldı');
});
