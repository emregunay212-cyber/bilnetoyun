/* ============================================
   Şekil Bulmaca — tahta oyuncakçı (js/games/sekil-bulmaca*.js)
   Altı bölüm baştan sona sürükleyerek; dokun-dokun, klavye, iki parmak; yanlışta geri dönüş ve parlama; yıldızın son parçada bir kez
   yazılması ve erken çıkış; karalayan çocuk 1, kusursuz çocuk 3 yıldız; resimsiz oyun; on ekranda yerleşim; sesli yönerge.
   Kural, tahtalar, dizilişler, robotlar: tests/sekil-bulmaca-motor.mjs. Canlı veritabanına hiç gidilmez.
   Zamana bağlı testler sahte saatle ilerler (gec): yavaş bilgisayarda da aynı sonucu ölçer.
   ============================================ */
'use strict';

/* global SekilBulmaca, SekilMotor, GameEngine, Progress */
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['sekil-bulmaca']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED|due to access control checks/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /sekil-bulmaca|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
        expect.soft(await page.evaluate(() => (document.querySelector('#game-area') || document.body).innerText), 'emoji ya da ok yazı işareti yok').not.toMatch(EMOJI);
    }, { auto: true }],
});

const gec = (page, ms) => page.clock.runFor(ms);
const bak = (page) => page.evaluate(() => { const d = SekilBulmaca.durum(); return d && JSON.parse(JSON.stringify(d)); });
const hamle = (page, pid, n) => page.evaluate(([p, k]) => { const d = SekilBulmaca.durum(); return p === null ? d.siradaki() : d.hamle(p, k); }, [pid === undefined ? null : pid, n || 0]);
const motor = (page) => page.evaluate(() => ({ seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState(), puan: { ...GameEngine.getScore() } }));
const parca = (page, pid) => page.locator(`.sb-parca[data-parca="${pid}"]`);

/** Hub'a yazılan yıldızlar window.__y'de birikir ("oyun bölüm yıldız"). */
async function ac(page, { seviye = 1, saat = true } = {}) {
    if (saat) await page.clock.install();
    await page.addInitScript(() => {
        window.__y = [];
        addEventListener('DOMContentLoaded', () => { const f = Progress.setLevelStars; Progress.setLevelStars = function (...a) { window.__y.push(a.join(' ')); return f.apply(this, a); }; });
    });
    await page.goto('/?oyun=sekil-bulmaca');
    await page.waitForSelector('.sb-parca');
    if (saat) await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1500)));
    if (seviye > 1) await page.evaluate((s) => GameEngine.startGame(GameEngine.getCurrentGame(), s), seviye);
    if (saat) await gec(page, 1000); else await expect.poll(async () => !!(await bak(page))).toBe(true);
}
/** Parça eve CSS geçişiyle, yani GERÇEK zamanda döner (sahte saat onu ilerletmez): basmadan önce parmağın altına gelmesi beklenir. */
const altinda = (page, h) => expect.poll(() => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y), p = e && e.closest('.sb-parca'); return p ? +p.dataset.parca : null; }, [h.x, h.y]), 'parça yerinde').toBe(h.parca);
/** Gerçek fareyle: gerekiyorsa dokunup çevir, sonra sürükleyip bırak. kay: parmak kaç piksel dışarıda bıraksın. */
async function surukle(page, h, kay = [0, 0]) {
    await altinda(page, h);
    for (let k = 0; k < h.cevir; k++) { await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.up(); await gec(page, 60); }
    await page.mouse.move(h.x, h.y); await page.mouse.down();
    await page.mouse.move((h.x + h.hx) / 2, (h.y + h.hy) / 2); await page.mouse.move(h.hx + kay[0], h.hy + kay[1]); await page.mouse.up();
    await gec(page, 240);
}
async function tahtayiBitir(page, koy) { for (let i = 0; i < 8; i++) { const h = await hamle(page); if (!h) break; await koy(h); } expect((await bak(page)).kalan).toBe(0); }
/** Tahta biter; gösteri geçer, sıradaki tahta ya da bölüm sonu gelir. */
async function sonrakiTahta(page, no) { for (let i = 0; i < 40; i++) { const d = await bak(page); if (d.no === no && !d.gecis) { await gec(page, 950); return; } await gec(page, 200); } throw new Error(no + '. tahta gelmedi'); }

/** 3. bölümü istenen oyuncaklarla başlatır (her oyunda altı oyuncaktan üçü rastgele çıkar). */
async function sec3(page, uyar, deger) {
    await page.evaluate(([f, d]) => {
        const uygun = new Function('return ' + f)(), asil = SekilMotor.bolum;
        SekilMotor.bolum = (n) => { for (;;) { const b = asil(n); if (uygun(b, d)) return b; } };
        GameEngine.startGame(GameEngine.getCurrentGame(), 3); SekilMotor.bolum = asil;
    }, [uyar.toString(), deger]);
    await gec(page, 950);
}

test('altı bölüm baştan sona sürüklenerek biter: pencere yalnız sonda, her bölüm 3 yıldız', async ({ page }) => {
    test.setTimeout(360000);                                   // yüklü makinede ekran kartsız WebKit üç dakikayı aşar
    await ac(page);
    for (let s = 1; s <= 6; s++) {
        expect((await motor(page)).seviye, 'bölüm kendiliğinden açıldı').toBe(s);
        for (let t = 0; t < 3; t++) {
            await sonrakiTahta(page, t);
            await tahtayiBitir(page, (h) => surukle(page, h, [7, -6]));
        }
        expect(await page.evaluate(() => window.__y.at(-1)), 'yıldız son parça oturur oturmaz yazılır').toBe(`sekil-bulmaca ${s} 3`);
        expect((await motor(page)).puan.wrong).toBe(0);
        if (s < 6) { for (let i = 0; i < 40 && (await motor(page)).seviye === s; i++) await gec(page, 250); await expect(page.locator('#level-complete')).toBeHidden(); }
    }
    for (let i = 0; i < 40 && !(await page.locator('#level-complete').isVisible()); i++) await gec(page, 250);
    await expect(page.locator('#level-complete')).toBeVisible();
    expect(await page.evaluate(() => [1, 2, 3, 4, 5, 6].map((s) => Progress.getLevelStars('sekil-bulmaca', s)))).toEqual([3, 3, 3, 3, 3, 3]);
});

test('dokun-dokun: önce parça, sonra oyuk; hızlı çift dokunuş seçili bırakır, yavaş ikinci dokunuş seçimi kaldırır; geçişte dokunuş sayılmaz', async ({ page }) => {
    await ac(page);
    const h = await hamle(page);
    await page.mouse.click(h.x, h.y); await gec(page, 50);
    await expect(parca(page, h.parca)).toHaveAttribute('aria-pressed', 'true');
    for (let i = 0; i < 4; i++) { await gec(page, 60); await page.mouse.click(h.x, h.y); }           // art arda hızlı dokunan çocuk
    await expect(parca(page, h.parca)).toHaveAttribute('aria-pressed', 'true');
    await gec(page, 400); await page.mouse.click(h.x, h.y); await gec(page, 50);
    await expect(parca(page, h.parca)).toHaveAttribute('aria-pressed', 'false');
    await gec(page, 400);
    await tahtayiBitir(page, async (e) => { await page.mouse.click(e.x, e.y); await gec(page, 50); await page.mouse.click(e.hx, e.hy); await gec(page, 240); });
    expect((await motor(page)).puan).toMatchObject({ correct: 3, wrong: 0 });
    expect((await bak(page)).gecis).toBe(true);
    await page.mouse.click(h.x, h.y); await page.mouse.click(h.hx, h.hy); await gec(page, 100);
    expect((await motor(page)).puan.correct).toBe(3);
    await sonrakiTahta(page, 1);
});

test('klavye: Tab ve Enter ile bölüm biter; 5. bölümde Enter parçayı döndürür', async ({ page }) => {
    await ac(page);
    expect(await page.evaluate(() => document.activeElement.classList.contains('sb-kap')), 'odak oyunda').toBe(true);
    const kos = async () => {
        for (let i = 0; i < 90 && (await bak(page)).kalan; i++) {
            const o = await page.evaluate(() => { const a = document.activeElement, d = SekilBulmaca.durum(), p = a.closest('.sb-parca'), y = a.closest('.sb-oyuk'); return { p: p && +p.dataset.parca, y: y && +y.dataset.oyuk, s: d.secili, h: p && d.hamle(+p.dataset.parca), hs: d.secili === null ? null : d.hamle(d.secili) }; });
            if (o.p !== null && (o.s === null || (o.h && o.h.cevir > 0))) await page.keyboard.press('Enter');
            else if (o.y !== null && o.hs && o.hs.oyuk === o.y) { await page.keyboard.press('Enter'); await gec(page, 240); } else await page.keyboard.press('Tab');
            await gec(page, 30);
        }
        expect((await bak(page)).kalan).toBe(0);
    };
    await kos();
    expect((await motor(page)).puan).toMatchObject({ correct: 3, wrong: 0 });
    await page.evaluate(() => GameEngine.startGame(GameEngine.getCurrentGame(), 5)); await gec(page, 1000);
    await kos();
    expect((await motor(page)).puan.wrong).toBe(0);
});

test('yanlış oyuk: parça geri döner, aynı yanlış yıldızdan bir kez düşer, ikinci denemeden sonra doğru yer parlar', async ({ page }) => {
    await ac(page, { seviye: 2 });
    const d = await bak(page), [a, b, c] = await Promise.all(d.parcalar.slice(0, 3).map((p) => hamle(page, p.id))), ev = await parca(page, a.parca).boundingBox();
    const git = async (h) => { await altinda(page, a); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(h.hx - 20, h.hy); await page.mouse.move(h.hx, h.hy); await page.mouse.up(); await gec(page, 1000); };
    await git(b);
    await expect(page.locator('.sb-oyuk.parla'), 'ilk yanlışta yardım yok').toHaveCount(0);
    await git(b);
    expect((await motor(page)).puan, 'aynı yanlış iki kez sayılmaz').toMatchObject({ correct: 0, wrong: 1 });
    await expect(page.locator('.sb-oyuk.parla'), 'aynı yanlış da olsa ikincisinde yalnız doğru yer parlar').toHaveCount(1);
    await expect(page.locator('.sb-oyuk.parla')).toHaveAttribute('data-oyuk', String(a.oyuk));
    await expect.poll(async () => Math.round((await parca(page, a.parca).boundingBox()).x), 'parça yerine döndü').toBe(Math.round(ev.x));
    await git(c);
    expect((await motor(page)).puan.wrong).toBe(2);
    await expect(page.locator('.sb-oyuk.parla')).toHaveAttribute('data-oyuk', String(a.oyuk));
    await altinda(page, a); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(5, a.y); await page.mouse.up(); await gec(page, 400);   // tahta dışına bırakmak yanlış değildir
    expect((await motor(page)).puan.wrong).toBe(2);
    await surukle(page, await hamle(page, a.parca));
    expect((await motor(page)).puan).toMatchObject({ correct: 1, wrong: 2 });
    await expect(page.locator('.sb-oyuk.parla')).toHaveCount(0);
});

test('5. bölümde ters yönle ısrar eden çocuğa el döndürmeyi gösterir, yönü düzelince oyuk parlar', async ({ page }) => {
    await ac(page, { seviye: 5 });
    const el = page.locator('.sb-el'), elNerede = () => page.evaluate(() => { const r = document.querySelector('.sb-el').getBoundingClientRect(); return [r.x, r.y]; });
    const L = (await bak(page)).parcalar, p = L.at(-1);                 // sıradaki değil, sondaki: el gerçekten O parçayı seçmeli
    await surukle(page, await hamle(page, L[0].id));                   // ilk hamleden sonra: ilk tahtanın kendi gösterimi bitti
    const h = await hamle(page, p.id);
    const ters = async () => { await altinda(page, h); await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(h.hx - 20, h.hy); await page.mouse.move(h.hx, h.hy); await page.mouse.up(); await gec(page, 700); };
    await ters(); await expect(el, 'ilk seferde el yok').toHaveAttribute('hidden');
    await ters(); await expect(el, 'ikinci seferde el hemen gelir').not.toHaveAttribute('hidden');
    const [x, y] = await elNerede(); expect(Math.hypot(x - h.x, y - h.y), 'el o parçanın üstünde').toBeLessThan(6);
    await expect(page.locator('.sb-oyuk.parla'), 'sorun yönde: oyuk parlamaz').toHaveCount(0);
    expect((await motor(page)).puan.wrong).toBe(1);
    for (let k = 0; k < h.cevir; k++) { await altinda(page, h); await page.mouse.click(h.x, h.y); await gec(page, 60); }
    await expect(page.locator('.sb-oyuk.parla')).toHaveAttribute('data-oyuk', String(h.oyuk));
    await gec(page, 600); await expect(el, 'el şimdi taşımayı gösterir').not.toHaveAttribute('hidden');
    await surukle(page, await hamle(page, p.id));
    expect((await bak(page)).parcalar.find((q) => q.id === p.id).yerde).toBe(true);
    await expect(page.locator('.sb-oyuk.parla')).toHaveCount(0);
});

test('hareketi azalt: şeklin adı kendiliğinden kapanır, sıradaki tahtaya geçmez', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ac(page);
    const ad = page.locator('.sb-ad');                                 // saydamlık bir kare sonra yerleşir: toHaveCSS bekleyerek ölçer
    await surukle(page, await hamle(page));
    await expect(ad, 'ad görünür').toHaveCSS('opacity', '1'); await expect(ad).toHaveText(/!$/);
    await gec(page, 1400); await expect(ad, 'ad kapandı').toHaveCSS('opacity', '0');
    await tahtayiBitir(page, (h) => surukle(page, h)); await expect(ad).toHaveCSS('opacity', '1');
    await sonrakiTahta(page, 1); await expect(ad, 'sıradaki tahta temiz açılır').toHaveCSS('opacity', '0');
});

test('karalayan çocuk takılmaz ama 1 yıldız alır; yıldız gösteriden önce yazılır, erken çıkışta yitmez', async ({ page }) => {
    test.setTimeout(90000);
    await ac(page);
    for (let t = 0; t < 3; t++) {
        await sonrakiTahta(page, t);
        const L = (await bak(page)).parcalar.map((p) => p.id);
        for (const id of L) {
            const kalan = (await bak(page)).parcalar.filter((p) => !p.yerde && p.id !== id), h = await hamle(page, id);
            if (kalan.length) { const y = await hamle(page, kalan[0].id); await page.mouse.click(h.x, h.y); await page.mouse.click(y.hx, y.hy); await gec(page, 1000); }
            await surukle(page, await hamle(page, id));
        }
    }
    expect(await page.evaluate(() => window.__y), 'tek kayıt').toEqual(['sekil-bulmaca 1 1']);
    await page.locator('#btn-back, .toolbar-btn').first().click();      // gösteri sürerken çıkar
    await gec(page, 6000);
    expect(await page.evaluate(() => Progress.getLevelStars('sekil-bulmaca', 1))).toBe(1);
    await expect(page.locator('#level-complete')).toBeHidden();
    expect(await page.evaluate(() => document.querySelectorAll('.sb-kap').length)).toBe(0);
});

test('iki parmak: duran parmak varken öteki çalışır, iki parça aynı anda taşınır', async ({ page }) => {
    await ac(page, { seviye: 2 });
    const d = await bak(page), a = await hamle(page, d.parcalar[0].id), b = await hamle(page, d.parcalar[1].id);
    await page.evaluate(([p, q]) => {
        const at = (tur, id, x, y) => { const e = tur === 'pointerdown' ? document.elementFromPoint(x, y) : document.querySelector('.sb-kap'); e.dispatchEvent(new PointerEvent(tur, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, bubbles: true, cancelable: true, clientX: x, clientY: y, button: tur === 'pointermove' ? -1 : 0 })); };
        const r = document.querySelector('.sb-yazi').getBoundingClientRect();
        at('pointerdown', 11, r.x + 4, r.y + 4);                                   // tableti tutan başparmak
        at('pointerdown', 12, p.x, p.y); at('pointerdown', 13, q.x, q.y);
        at('pointermove', 12, p.hx - 40, p.hy); at('pointermove', 13, q.hx - 40, q.hy);
        at('pointermove', 12, p.hx, p.hy + 10); at('pointermove', 13, q.hx, q.hy + 10);
        at('pointerup', 11, r.x + 4, r.y + 4); at('pointerup', 13, q.hx, q.hy + 10); at('pointerup', 12, p.hx, p.hy + 10);
    }, [a, b]);
    await gec(page, 300);
    expect((await motor(page)).puan).toMatchObject({ correct: 2, wrong: 0 });
});

test('uzun basış menü açmaz; kedi kulağının ucuna dokunuş başa değil kulağa gider', async ({ page }) => {
    test.setTimeout(90000);
    await ac(page, { seviye: 3 });
    expect(await page.evaluate(() => [...document.querySelectorAll('.sb-parca, .sb-tahta, .sb-balon')].map((e) => e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))), 'menü engellenir').not.toContain(true);
    await sec3(page, (b, ad) => b[0].oyuncak === ad, 'kedi');
    const d = await bak(page); expect(d.oyuncak).toBe('kedi');
    const k = d.parcalar.find((p) => p.sekil === 'ucgen'), h = await hamle(page, k.id);
    await page.mouse.click(h.x, h.y); await gec(page, 50); await page.mouse.click(h.hx, h.hy + 6); await gec(page, 260);
    expect((await motor(page)).puan.wrong).toBe(0);
    expect((await bak(page)).parcalar.find((p) => p.id === k.id).yerde).toBe(true);
});

test('altı oyuncağın altısı da biter bitmez canlanır ve gösterisi izlenecek kadar sürer', async ({ page }) => {
    test.setTimeout(120000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await ac(page, { seviye: 3 });
    const gorulen = new Set();
    for (const uclu of ['balik ev kedi', 'robot roket tekne']) {
        await sec3(page, (b, u) => b.map((t) => t.oyuncak).sort().join(' ') === u, uclu);
        for (let t = 0; t < 3; t++) {
            await sonrakiTahta(page, t);
            const { oyuncak: ad, parcalar } = await bak(page);
            await tahtayiBitir(page, (h) => surukle(page, h));
            gorulen.add(ad); await gec(page, 1500);
            expect(await page.evaluate(() => { const d = SekilBulmaca.durum(); return [d.oyuncak, d.gecis, document.querySelectorAll('.sb-tahta.canli .sb-konan').length]; }), ad + ' gösterisi').toEqual([ad, true, parcalar.length]);
            expect(await page.evaluate(() => document.querySelector('.sb-tahta').getAnimations({ subtree: true }).filter((a) => a.effect.getComputedTiming().iterations === Infinity || a.animationName === 'sbRoket').length), ad + ' canlanır').toBeGreaterThan(0);
        }
    }
    expect([...gorulen].sort()).toEqual(['balik', 'ev', 'kedi', 'robot', 'roket', 'tekne']);
});

test('sekme gizlenince ve ekran dönünce taşınan parça yerine döner, oyun sürer', async ({ page }) => {
    await ac(page);
    const h = await hamle(page);
    await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(h.x - 90, h.y - 40);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    expect((await bak(page)).parcalar.every((p) => p.evde)).toBe(true);
    await page.mouse.up();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.setViewportSize({ width: 390, height: 780 });
    await expect(page.locator('.sb-kap')).toHaveClass(/dik/);
    await gec(page, 300);
    await tahtayiBitir(page, (e) => surukle(page, e));
});

test('birleştirme: aynı bütün başka dizilişle de kurulur', async ({ page }) => {
    await ac(page, { seviye: 6 });
    let baska = 0;
    for (let t = 0; t < 9 && !(baska && t % 3 === 0); t++) {                 // bazı tahtaların tek dizilişi var: seçenekli tahta gelene dek
        if (t && t % 3 === 0) { await page.evaluate(() => GameEngine.startGame(GameEngine.getCurrentGame(), 6)); await gec(page, 950); }
        await sonrakiTahta(page, t % 3);
        const sira = (await bak(page)).parcalar.map((p) => p.id).reverse();
        for (const id of sira) { const n = await page.evaluate((k) => { const d = SekilBulmaca.durum(), a = d.hamle(k, 0), b = d.hamle(k, 1); return Math.hypot(a.hx - b.hx, a.hy - b.hy) > 4 ? 1 : 0; }, id); baska += n; await surukle(page, await hamle(page, id, n)); }
        expect((await bak(page)).kalan).toBe(0);
    }
    expect((await motor(page)).puan.wrong).toBe(0);
    expect(baska, 'en az bir parça ikinci dizilişle kondu').toBeGreaterThan(0);
});

test('resimler inmezse düz şekille oynanır, aynı resim durmadan istenmez', async ({ page }) => {
    let istek = 0;
    await page.route(/assets\/images\/oyun\/.*\.webp/, (r) => { istek++; return r.abort(); });
    await ac(page);
    await tahtayiBitir(page, (h) => surukle(page, h));
    await sonrakiTahta(page, 1);
    await tahtayiBitir(page, (h) => surukle(page, h));
    expect(istek).toBeLessThan(25);
    const renk = await page.evaluate(() => { const c = document.querySelector('.sb-konan canvas'), x = c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data; return x[3]; });
    expect(renk, 'parça düz renkle çizildi').toBe(255);
});

/** Cihazın Türkçe sesi yerine geçer; okunanlar window.__s'de. gec: ses listesi boş başlar, window.__sesGel() ile gelir (gerçek tarayıcı da listeyi geç verir). */
const sahteSes = (page, gec_ = false) => page.addInitScript((gecSe) => {
    window.__s = []; window.__sesYok = gecSe;
    const dinleyen = [];
    const sahte = { getVoices: () => (window.__sesYok ? [] : [{ lang: 'tr-TR', localService: true, name: 'deneme' }]), speak: (u) => window.__s.push(u.text), cancel() {}, addEventListener: (ad, f) => dinleyen.push(f) };
    window.__sesGel = () => { window.__sesYok = false; dinleyen.forEach((f) => f()); };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => sahte });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
}, gec_);

test('sesli yönerge: her tahtada bir kez okunur, düğme yeniden okur; ses yoksa düğme gizlidir', async ({ page }) => {
    await sahteSes(page);
    await ac(page);
    expect(await page.evaluate(() => window.__s)).toEqual(['Şekilleri yerine koy.']);
    await page.locator('.sb-oku').click();
    expect(await page.evaluate(() => window.__s.length)).toBe(2);
    const h = await hamle(page); await surukle(page, h);
    expect(await page.evaluate(() => window.__s.at(-1))).toMatch(/^(Daire|Kare|Üçgen|Dikdörtgen)!$/);
    await page.evaluate(() => { window.__sesYok = true; GameEngine.startGame(GameEngine.getCurrentGame(), 1); }); await gec(page, 900);
    await expect(page.locator('.sb-oku')).toBeHidden();
    await expect(page.locator('.sb-yazi')).toBeVisible();
});

for (const [en, boy] of [[1366, 768], [1366, 625], [844, 390], [568, 320], [390, 664]]) {
    test(`ses listesi geç gelince ${en}x${boy}: düğme belirir, Top'un altında kalmaz, yönerge o zaman bir kez okunur`, async ({ page }) => {
        await page.setViewportSize({ width: en, height: boy });
        await sahteSes(page, true);
        await ac(page);
        await expect(page.locator('.sb-oku')).toBeHidden();
        expect(await page.evaluate(() => window.__s)).toEqual([]);
        await page.evaluate(() => window.__sesGel());
        await expect(page.locator('.sb-oku')).toBeVisible();
        const olc = () => page.evaluate(() => {
            const q = (s) => document.querySelector(s).getBoundingClientRect(), bin = (a, b) => Math.min(a.right, b.right) - Math.max(a.x, b.x) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 0.5, K = q('.sb-kap'), T = q('.sb-top'), B = q('.sb-balon'), D = q('.sb-oku');
            return { dugmeTop: bin(D, T), balonTop: bin(B, T), dugmeBalonda: D.y >= B.y && D.bottom <= B.bottom, ekranda: B.y >= K.y - 0.5 && T.bottom <= K.bottom + 0.5, iriTop: T.width >= 64 };
        });
        await expect.poll(olc).toEqual({ dugmeTop: false, balonTop: false, dugmeBalonda: true, ekranda: true, iriTop: true });
        await expect.poll(() => page.evaluate(() => window.__s), 'yönerge okundu').toEqual(['Şekilleri yerine koy.']);
        await gec(page, 1200);
        expect(await page.evaluate(() => window.__s.length), 'bir kez okunur').toBe(1);
    });
}

test('ses, çocuk oyuna başladıktan sonra gelirse yönerge araya girmez; düğme yine okur', async ({ page }) => {
    await sahteSes(page, true);
    await ac(page);
    await surukle(page, await hamle(page));
    await page.evaluate(() => window.__sesGel());
    await expect(page.locator('.sb-oku')).toBeVisible();
    await page.locator('.sb-oku').click();
    expect(await page.evaluate(() => window.__s)).toEqual(['Şekilleri yerine koy.']);          // yalnız düğmenin okuduğu
});

test('gösteren el ilk tahtada kendiliğinden, sonra boşta kalınca çıkar; dokununca kaybolur', async ({ page }) => {
    await ac(page);
    const el = page.locator('.sb-el');                    // boyu sıfırdır (çocukları taşar): görünürlük 'hidden' özniteliğinden okunur
    await expect(el).not.toHaveAttribute('hidden');
    const h = await hamle(page);
    await page.mouse.click(h.x, h.y); await gec(page, 50);
    await expect(el).toHaveAttribute('hidden');
    await page.mouse.click(h.x, h.y); await gec(page, 9200);
    await expect(el).not.toHaveAttribute('hidden');
});

for (const [en, boy] of [[1366, 768], [1366, 625], [1920, 945], [2560, 1300], [1280, 720], [768, 1024], [390, 780], [360, 640], [320, 568], [844, 390], [568, 320]]) {
    test(`yerleşim ${en}x${boy}: altı bölümde her parça ve oyuk aynı ekranda, iri ve üst üste binmeden`, async ({ page }) => {
        test.setTimeout(90000);                                    // ekran kartsız WebKit 2560 pikselde yavaş boyar
        await page.setViewportSize({ width: en, height: boy });
        await ac(page);
        const enAz = Math.min(en, boy) < 330 ? 56 : 64;
        for (let s = 1; s <= 6; s++) for (let t = 0; t < 2; t++) {           // her bölüm iki ayrı rastgele tahtayla
            await page.evaluate((k) => GameEngine.startGame(GameEngine.getCurrentGame(), k), s); await gec(page, 950);
            const o = await page.evaluate(() => {
                const kap = document.querySelector('.sb-kap').getBoundingClientRect(), q = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height, ad: e.className + (e.dataset.sekil || '') }; }, hepsi = (s_) => [...document.querySelectorAll(s_)].map(q);
                const a = document.querySelector('#game-area'), d = SekilBulmaca.durum();
                return { kap: q(document.querySelector('.sb-kap')), P: hepsi('.sb-parca'), O: hepsi('.sb-oyuk'), tahta: q(document.querySelector('.sb-tahta')), tepsi: q(document.querySelector('.sb-tepsi')), balon: q(document.querySelector('.sb-balon')), yazi: q(document.querySelector('.sb-yazi')), kayma: a.scrollHeight - a.clientHeight, yan: document.documentElement.scrollWidth - innerWidth, gorunen: d.parcalar.map((p) => p.en), alan: kap.width * kap.height, olcek: d.parcalar.map((p) => { const c = document.querySelector(`.sb-parca[data-parca="${p.id}"] canvas`); return c.getBoundingClientRect().width / parseFloat(c.style.width); }) };
            });
            const ic = (a, b, p) => a.x >= b.x - p && a.y >= b.y - p && a.r <= b.r + p && a.b <= b.b + p, bin = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1, ne = `${en}x${boy} ${s}. bölüm`;
            for (const p of o.P) { expect(ic(p, o.tepsi, 1), ne + ' parça tepside').toBe(true); expect(Math.min(p.w, p.h), ne + ' dokunma yeri').toBeGreaterThanOrEqual(enAz - 0.5); }
            for (const y of o.O) expect(ic(y, o.tahta, 1), ne + ' oyuk tahtada').toBe(true);
            for (let i = 0; i < o.P.length; i++) for (let j = i + 1; j < o.P.length; j++) expect(bin(o.P[i], o.P[j]), ne + ' parçalar binmez').toBe(false);
            expect(Math.min(...o.gorunen), ne + ' görünen en küçük parça').toBeGreaterThanOrEqual(boy < 350 ? 36 : en < 350 ? 48 : 56);
            if (s === 4) expect(Math.min(...o.olcek), ne + ' boy sorulur: parça tepside de oyuğunun boyunda').toBeGreaterThanOrEqual(0.96);
            for (const e of [o.tahta, o.tepsi, o.balon]) expect(ic(e, o.kap, 0.5), ne + ' ' + e.ad + ' ekranda').toBe(true);
            expect(bin(o.tahta, o.tepsi) || bin(o.tahta, o.balon) || bin(o.tepsi, o.balon), ne + ' tahta, tepsi, balon ayrı').toBe(false);
            expect(ic(o.yazi, o.balon, 0), ne + ' yazı balonda').toBe(true);
            expect(Math.max(o.kayma, o.yan), ne + ' kaydırma yok').toBeLessThanOrEqual(0);
            expect((o.tahta.w * o.tahta.h + o.tepsi.w * o.tepsi.h) / o.alan, ne + ' sahne ekranı doldurur').toBeGreaterThan(0.45);
        }
    });
}
