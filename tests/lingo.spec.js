/* ============================================
   Lingo (Büyüyen Tırtıl) testi — gerçek klavye ve dokunuşla, tarayıcıda.
   --------------------------------------------
   • ana sayfadan dokuz kelime baştan sona: 540 puan, yıldız özetten önce karta yazılır, jeton kuyruğu, koza, yeni seri
   • pes edilen kelimeler: doğru uzunluk, tekrar yok, özette anlamıyla
   • ekran klavyesiyle yanlış tahmin: işaretler, yaprak, ileti; dayanan parmak varken de yazılır
   • sayfa kapanıp açılınca kaldığı tahminden sürer; biten kelimede sıradaki gelir
   • anlam panosu: 700 ms kilit, kendiliğinden geçiş, dokununca bekleme
   • kelimeyi nasıl yazarsa yazsın (ilk harfe basıp eksikleri, devamını, baştan sona, silip yeniden) harfler doğru boğuma girer; eksik görünen Gir'de yerine oturur
   • ilk kelimede duran çocuğa el doğru harfi gösterir, ekran dönünce yeni yerinde; art arda dokunuş alttaki tuşa, panoya, geri bildirime ve "Pes et"e ikinci kez geçmez
   • "2 Takım" sorusu; süre gizli sekmede başlamaz; bütün boylarda ipucu, tırtıl, ileti ve klavye birlikte görünür
   • geniş sözcük listesi: listede olmayan kelimede hak gitmez, nedeni yazar; liste inmezse ya da geç inerse seri bozulmaz
   Kuralların tamamı tarayıcısız: node tests/lingo-motor.mjs · İkisi birden: npm run test:lingo (PORT=8775 ile başka port)
   ============================================ */
'use strict';

const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const { listeAgi, listeIndi } = require('./helpers/genis-liste');

const KELIME = { 2: 'AY', 3: 'KUŞ', 4: 'KEDİ', 5: 'KALEM', 6: 'YASTIK', 7: 'KELEBEK', 8: 'BİSİKLET', 9: 'SALYANGOZ', 10: 'KAPLUMBAĞA' };
const acik = (n) => (n <= 6 ? [0] : n <= 8 ? [0, 4] : [0, 3, 6]);
/** Yarım seri kaydı: n harfli kelimede, bilinen kelimeyle. Kendi kaydımızın biçimi (games/lingo/js/motor.js, D.seri) */
const seri = (n, ek = {}) => ({ yildiz: 1, seri: { v: 1, m: 'solo', b: n - 2, w: KELIME[n], k: acik(n), h: [], p: [0, 0], s: Array.from({ length: n - 2 }, (_, i) => ({ w: KELIME[i + 2], r: 0, t: 0 })), r: 0, c: 0, a: 0, j: 0, x: 0, o: null, ...ek } });
const kayitla = (page, used, stats) => page.addInitScript(([u, s]) => { if (localStorage.lingo_used) return; if (u) localStorage.lingo_used = JSON.stringify(u); if (s) localStorage.lingo_stats = JSON.stringify(s); }, [used, stats]);
const oku = (page, ad) => page.evaluate((a) => JSON.parse(localStorage.getItem(a) || 'null'), ad);
/** Boş boğumların harfleri: gizli kelime çocuğun kendi cihazındaki kayıttadır */
const eksik = async (f) => f.evaluate(() => { const s = JSON.parse(localStorage.lingo_used).seri; return Array.from(s.w).filter((_, i) => !s.k.includes(i)).join(''); });
/** Gerçek tuş vuruşu; Türkçe harfin tuşu test klavyesinde yok (US), o harf aynı olayla çerçeveye verilir */
async function yaz(page, f, w) {
    for (const h of Array.from(w)) {
        if (/[A-Z]/.test(h)) await page.keyboard.press(h === 'I' ? 'Shift+KeyI' : h.toLowerCase());
        else await f.evaluate((key) => { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); }, h.toLocaleLowerCase('tr'));
    }
}
const boy = (f, n) => expect(f.locator('.tirtil .tile')).toHaveCount(n);
const sonraki = async (f) => { const b = f.locator('#nextBtn'); await expect(b).toBeVisible(); await f.waitForTimeout(760); await b.click(); };

test.beforeEach(async ({ page }) => {
    const hata = page['hatalar'] = [];
    // "access control checks": WebKit, inmesi süren liste yenilemede yarım kalınca böyle yazar; Playwright bunu kimi zaman sayfa hatası diye verir
    page.on('pageerror', (e) => { if (!/\/games\/kelimelik\/\S+ due to access control checks/.test(String(e))) hata.push(String(e)); });
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket|firebase|\/games\/kelimelik\/\S+ due to access control checks/i.test(m.text())) hata.push(m.text()); });
});
test.afterEach(({ page }) => { expect(page['hatalar'], 'JS hatası / console.error').toEqual([]); });

test('ana sayfadan baştan sona: dokuz kelime bilinir, 540 puan; yıldız özetten önce karta yazılır; yeni seri 2 harften başlar', async ({ page }) => {
    test.setTimeout(120_000);
    await seedGuest(page.context(), ['lingo']);
    await page.goto('/?oyun=lingo');
    await expect(page.locator('iframe.lingo-iframe')).toBeVisible();
    await expect.poll(() => page.frames().some((x) => x.url().includes('/games/lingo/'))).toBe(true);
    const f = page.frames().find((x) => x.url().includes('/games/lingo/'));
    const yildiz = () => page.evaluate(() => { const g = JSON.parse(localStorage.oyun_bahcesi_progress).games.lingo; return g && g.levels[1] ? g.levels[1].stars : 0; });
    const gorulen = [];
    await expect.poll(() => f.evaluate(() => document.hasFocus()), 'tuşlar tıklamadan oyuna gider').toBe(true);
    for (let n = 2; n <= 10; n++) {
        await boy(f, n);
        await expect(f.locator('.tirtil .tile.lock')).toHaveCount(acik(n).length);
        await expect(f.locator('#konu')).toContainText(`${n} harf`);
        await expect(f.locator('#ipucuYazi')).not.toBeEmpty();
        await expect(f.locator('#levels .lv')).toHaveCount(9);
        const w = await eksik(f);
        await yaz(page, f, w);
        await expect(f.locator('.tirtil .tile.filled')).toHaveCount(w.length);
        await page.keyboard.press('Enter');
        await expect(f.locator('#levels .lv.ok')).toHaveCount(n - 1);
        await expect(f.locator('#nextBtn')).toBeVisible();
        gorulen.push(await f.locator('#kelimeYazi').textContent());
        await expect(f.locator('#kazanc')).toHaveText(`+${n * 10} puan`);
        if (n === 10) { expect(await yildiz(), 'özet açılmadan').toBe(3); expect(await oku(page, 'lingo_stats')).toEqual({ best: 540, episodes: 1 }); }
        await sonraki(f);
    }
    expect(new Set(gorulen).size).toBe(9);
    await expect(f.locator('body')).toHaveClass(/kozada/);
    await expect(f.locator('#summary')).toBeVisible({ timeout: 15_000 });
    await expect(f.locator('.sumScore')).toContainText('540');
    await expect(f.locator('.yildizlar img.var')).toHaveCount(3);
    await expect(f.locator('.sumStat').first()).toContainText('9 / 9');
    await expect(f.locator('.bilinmeyen')).toHaveCount(0);
    await f.waitForTimeout(760);
    await page.keyboard.press('Enter');                      // odak "Yeni seri"de
    await expect(f.locator('#summary')).toBeHidden();
    await boy(f, 2);
    expect((await oku(page, 'lingo_used')).seri.s).toEqual([]);
});

test('pes edilen dokuz kelime: her biri doğru uzunlukta, özette yazar, sonraki seride tekrar gelmez', async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/games/lingo/');
    const gorulen = [];
    const pesle = async (n) => {
        await boy(page, n);
        await page.locator('#pesBtn').click();
        const w = (await page.locator('#kelimeYazi').textContent()) || '';
        expect(Array.from(w).length, w).toBe(n);
        await expect(page.locator('#levels .lv').nth(n - 2)).toHaveClass(/\bno\b/);
        await expect(page.locator('#pesBtn')).toBeHidden();
        await sonraki(page);
        return w;
    };
    for (let n = 2; n <= 10; n++) gorulen.push(await pesle(n));
    await expect(page.locator('#summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.sumScore')).toContainText('0');
    await expect(page.locator('.yildizlar img.var')).toHaveCount(1);
    await expect(page.locator('.bilinmeyen li')).toHaveCount(9);
    for (const w of gorulen) await expect(page.locator('.bilinmeyen')).toContainText(w);
    expect(await oku(page, 'lingo_stats')).toEqual({ best: 0, episodes: 1 });
    expect(await oku(page, 'bilnet_score_queue')).toBeNull();
    await page.waitForTimeout(760);
    await page.locator('#againBtn').click();
    for (let n = 2; n <= 4; n++) expect(gorulen).not.toContain(await pesle(n));
});

test('ekran klavyesi: yanlış tahmin yaprağa yazılır, işaretler ve ileti doğru; elini dayamış parmak yazmayı durdurmaz', async ({ page }) => {
    await kayitla(page, seri(5));
    await page.goto('/games/lingo/');
    await boy(page, 5);
    await expect(page.locator('.tirtil .tile.lock')).toHaveText('K');
    const bas = async (h) => {
        await page.locator(`#kb [data-harf="${h}"]`).dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: false, bubbles: true });
        await page.locator(`#kb [data-harf="${h}"]`).dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: false, bubbles: true });
    };
    await page.locator('#tuval').dispatchEvent('pointerdown', { pointerId: 3, pointerType: 'touch', isPrimary: true, bubbles: true });   // tableti tutan başparmak kalkmadan
    for (const h of 'EMAN') await bas(h);
    await expect(page.locator('.tirtil .tile')).toHaveText(['K', 'E', 'M', 'A', 'N']);
    await bas('Sil');
    await expect(page.locator('.tirtil .tile').nth(4)).toBeEmpty();
    await bas('Gir');
    await expect(page.locator('#msg')).toContainText('Bir boğum boş kaldı');
    await expect(page.locator('#board .row .tile')).toHaveCount(0);
    await bas('N'); await bas('Gir'); await bas('Gir');                             // Gir'e çift basış: söz de işaretler de kalır
    await expect(page.locator('#msg')).toContainText('3 harf başka yerde');      // KALEM ↔ KEMAN
    await bas('Gir');
    await expect(page.locator('#msg')).toContainText('3 harf başka yerde');
    await expect(page.locator('#board .row .tile')).toHaveCount(5);
    const satir = page.locator('#board .row').first().locator('.tile');
    await expect(satir).toHaveText(['K', 'E', 'M', 'A', 'N']);
    expect(await satir.evaluateAll((L) => L.map((e) => (e.className.match(/hi-(\w+)/) || [])[1]))).toEqual(['yerinde', 'baska', 'baska', 'baska', 'yok']);
    await expect(page.locator('#kb [data-harf="N"]')).toHaveClass(/hi-yok/);
    await expect(page.locator('#kb [data-harf="A"]')).toHaveClass(/hi-baska/);
    for (const h of 'ÖPRÜ') await bas(h);
    await bas('Gir');
    await expect(page.locator('#msg')).toContainText('Bu harfler yok');
    // Harfler dönerken yazmaya başlayan çocuğun harfi yitmez
    for (const h of 'ALEM') await bas(h);
    await expect(page.locator('.tirtil .tile')).toHaveText(['K', 'A', 'L', 'E', 'M']);
    await bas('Gir');
    await expect(page.locator('#kazanc')).toHaveText('+30 puan');
    const d = page.locator('#nextBtn'); await expect(d).toBeVisible(); await page.waitForTimeout(760);
    await d.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', bubbles: true });
    const r = await d.boundingBox();
    await d.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', bubbles: true, clientX: (r ? r.x : 0) + 20, clientY: (r ? r.y : 0) + 20 });
    await boy(page, 6);
});

/** Boş boğumları doldurup Gir'e basar */
const dene = async (page, w) => { await yaz(page, page, w); await page.keyboard.press('Enter'); };
const silHepsi = async (page, n) => { for (let i = 0; i < n; i++) await page.keyboard.press('Backspace'); };

test('geniş liste: listede olmayan kelimede hak gitmez, nedeni yazar; üçüncüsü sayılır; çekimli biçim tahmindir; listesiz sayfa hiçbir şey indirmez', async ({ page }) => {
    const L = await listeAgi(page);
    await seedGuest(page.context(), ['lingo']);
    await page.goto('/');
    await page.waitForSelector('#hub-grid .game-card');
    expect(L.istek, 'ana sayfa listeyi istemez').toEqual([]);
    await kayitla(page, seri(5));
    await page.goto('/games/lingo/');
    await boy(page, 5);
    await listeIndi(page);
    expect([...L.istek].sort()).toEqual(['dict.js', 'suzgec.txt', 'words.txt', 'yaygin.txt']);
    const msg = page.locator('#msg'), satir = page.locator('#board .row:has(.tile)');
    await dene(page, 'UTRE');                                 // K|UTRE
    await expect(msg).toHaveText('Listemizde yok. Hak gitmedi.');
    await expect(page.locator('.tirtil .tile'), 'harfler silinmez, düzeltilir').toHaveText(['K', 'U', 'T', 'R', 'E']);
    await page.keyboard.press('Enter');
    await expect(msg).toHaveText('Listemizde yok. Bir dahaki sayılır.');
    await expect(satir).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(satir).toHaveCount(1);
    await dene(page, 'EDİM');                                 // KEDİM: çekimli ama gerçek kelime
    await expect(satir).toHaveCount(2);
    await dene(page, 'ALEM');
    await expect(page.locator('#kazanc')).toHaveText('+30 puan');
    // İletinin iki cümlesi dar telefonda da kutusuna sığar (en çok iki satır), Gir'e ve hak sayısına değmeden durur
    for (const [width, height] of [[320, 512], [390, 608], [568, 274], [844, 344], [1334, 533]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate((s) => { localStorage.lingo_used = JSON.stringify(s); }, seri(5));
        await page.reload();
        await boy(page, 5); await listeIndi(page);
        await dene(page, 'UTRE'); await page.keyboard.press('Enter');
        await expect(msg).toHaveText('Listemizde yok. Bir dahaki sayılır.');
        const o = await msg.evaluate((m) => {
            const r = (e) => e.getBoundingClientRect(), a = r(m), y = r(m.firstChild), gor = (e) => e && r(e).width > 0 && getComputedStyle(e).visibility !== 'hidden';
            return { ikiSatir: r(m.firstChild).height <= 2 * parseFloat(getComputedStyle(m).lineHeight) + 1, tasan: a.left < 0 || a.right > innerWidth || m.scrollWidth > m.clientWidth + 1 || m.scrollHeight > m.clientHeight + 1,
                binen: ['#hak', '#girKabi', '#kb', '#board', '.tirtil'].filter((q) => { const e = document.querySelector(q); if (!gor(e) || e.contains(m)) return false; const b = r(e); return Math.min(y.right, b.right) - Math.max(y.left, b.left) > 1 && Math.min(y.bottom, b.bottom) - Math.max(y.top, b.top) > 1; }) };
        });
        expect(o, `${width}x${height}`).toEqual({ ikiSatir: true, tasan: false, binen: [] });
    }
});

test('geniş liste inmezse (404) her tahmin sayılır; oyun sırasında inerse yazılan harfler ve hak yerinde kalır', async ({ page }) => {
    const L = await listeAgi(page);
    L.kapat();
    await kayitla(page, seri(5));
    await page.goto('/games/lingo/');
    await boy(page, 5);
    await expect.poll(() => L.istek.length).toBeGreaterThan(0);
    const satir = page.locator('#board .row:has(.tile)');
    await dene(page, 'UTRE');
    await expect(satir).toHaveCount(1);
    L.tut();
    await page.reload();                                      // asılı liste sayfanın load olayını bekletmez
    await boy(page, 5);
    await dene(page, 'AÇIR');                                 // liste inerken: bilinmiyor, sayılır
    await expect(satir).toHaveCount(2);
    await yaz(page, page, 'EB');
    L.ac();
    await listeIndi(page);
    await expect(page.locator('.tirtil .tile.filled')).toHaveText(['E', 'B']);
    await dene(page, 'U');                                    // KA|EBU: A yerinde bulundu, açık durur
    await expect(page.locator('#msg')).toHaveText('Listemizde yok. Hak gitmedi.');
    await expect(satir).toHaveCount(2);
    await silHepsi(page, 3);
    await dene(page, 'LEM');
    await expect(page.locator('#kazanc')).toHaveText('+30 puan');
});

test('sayfa kapanınca kaldığı tahminden sürer; rekor ve jeton o anda yazılı, yeniden açınca ikinci kez yazılmaz', async ({ page }) => {
    await kayitla(page, seri(5, { p: [80, 0] }), { best: 80, episodes: 2 });
    await page.goto('/games/lingo/');
    await boy(page, 5);
    await yaz(page, page, 'EMAN'); await page.keyboard.press('Enter');
    await page.reload();                                     // harfler dönerken
    await boy(page, 5);
    await expect(page.locator('#board .row').first().locator('.tile')).toHaveText(['K', 'E', 'M', 'A', 'N']);
    await expect(page.locator('#scores .sc').first().locator('b')).toHaveText('80');
    await yaz(page, page, 'KALEM');                       // kelimeyi baştan yazan çocuk: açık K boğum harcamaz
    await expect(page.locator('.tirtil .tile')).toHaveText(['K', 'A', 'L', 'E', 'M']);
    await page.keyboard.press('Enter');
    await page.reload();
    await boy(page, 6);
    await expect(page.locator('#scores .sc').first().locator('b')).toHaveText('120');
    expect(await oku(page, 'lingo_stats')).toEqual({ best: 120, episodes: 2 });
    expect(((await oku(page, 'bilnet_score_queue')) || []).map((x) => [x.gameId, x.score])).toEqual([['lingo', 100]]);
});

test('kelimeyi nasıl yazarsa yazsın harfler doğru boğuma girer: ilk harfe basıp eksikleri, devamını, baştan sona, silip yeniden', async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 608 });
    await page.goto('/games/lingo/');
    const ac = async (n, ek) => { await page.evaluate((u) => { localStorage.lingo_used = JSON.stringify(u); }, seri(n, ek)); await page.reload(); await boy(page, n); };
    const dokun = async (w) => { for (const h of w) await page.locator(`#kb [data-harf="${h}"], #girKabi [data-harf="${h}"]`).first().click(); };
    const sil = async (kac) => { for (let i = 0; i < kac; i++) await dokun(['Sil']); }, gorunen = (w) => expect(page.locator('.tirtil .tile')).toHaveText(Array.from(w));
    await ac(5, { w: 'BALON', k: [0, 1], h: ['BARDA'] });
    for (const w of ['BLON', 'LON', 'ALON', 'BALON']) { await dokun(w); await gorunen('BALON'); await sil(3); await expect(page.locator('.tirtil .tile.filled')).toHaveCount(0); }
    await dokun('BLZ'); await sil(1); await dokun('ON'); await gorunen('BALON');
    await ac(7, {});
    for (const w of ['ELEBEK', 'ELEEK', 'KELEBEK']) { await dokun(w); await gorunen('KELEBEK'); await sil(5); }
    await ac(10, { w: 'TELEVİZYON' });
    await yaz(page, page, 'ELEVİZYON'); await gorunen('TELEVİZYON');
    await page.keyboard.press('Enter'); await expect(page.locator('#kazanc')).toHaveText('+100 puan');
    // KÖY gizliyken KÖK diyen çocuk yalnız K'ye basar: harf baştaki K sanılır. Gir yerine oturtur, sorar; hak ancak çocuk görüp yeniden basınca gider
    await ac(3, { w: 'KÖY', k: [0, 1], h: ['KÖR'] });
    await dokun(['K']); await expect(page.locator('.tirtil .tile.filled')).toHaveCount(0);
    await page.evaluate(() => { for (let i = 0; i < 2; i++) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });      // çift basış
    await gorunen('KÖK'); await expect(page.locator('#msg')).toContainText('Kelimen bu mu?');
    expect((await oku(page, 'lingo_used')).seri.h).toEqual(['KÖR']);
    await page.waitForTimeout(600); await dokun(['Gir']);
    await expect.poll(async () => (await oku(page, 'lingo_used')).seri.h).toEqual(['KÖR', 'KÖK']);
});

test('anlam panosu: ikinci Enter atlatmaz (700 ms), sonra Enter geçirir; çizgi dolunca kendiliğinden geçer; dokunan bekletir', async ({ page }) => {
    test.setTimeout(60_000);
    await kayitla(page, seri(2));
    await page.goto('/games/lingo/');
    await boy(page, 2);
    await yaz(page, page, 'Y'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    await expect(page.locator('#nextBtn')).toBeVisible();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    await boy(page, 2);
    await page.waitForTimeout(700);
    await page.keyboard.press('Enter');
    await boy(page, 3);
    await expect(page.locator('#msg'), 'aynı Enter yeni kelimeyi boş göndermez').not.toContainText('boş kaldı');
    await yaz(page, page, await eksik(page)); await page.keyboard.press('Enter');
    await expect(page.locator('#nextBtn')).toBeVisible();
    await expect(page.locator('.tirtil .tile'), '6 sn dolan çizgi').toHaveCount(4, { timeout: 9000 });
    await yaz(page, page, await eksik(page)); await page.keyboard.press('Enter');
    await expect(page.locator('#nextBtn')).toBeVisible(); await page.waitForTimeout(760);
    await page.mouse.click(20, 300);
    await page.waitForTimeout(6500);
    await boy(page, 4);
    await page.mouse.click(20, 300);
    await boy(page, 5);
});

test('ilk kelimede duran çocuğa el doğru harfin tuşunu gösterir; dediği yapılınca kelime bilinir, sonra harf göstermez', async ({ page }) => {
    await page.goto('/games/lingo/');
    await boy(page, 2);
    /** Parmak ucunun değdiği tuş */
    const uc = () => page.evaluate(() => { const e = document.querySelector('#el'); if (!e || /** @type {HTMLElement} */ (e).hidden) return ''; const r = e.getBoundingClientRect(); return document.elementsFromPoint(r.left + r.width * 0.12, r.top + 8).map((x) => x.closest('[data-harf]')).filter(Boolean).map((x) => x && x.getAttribute('data-harf'))[0] || 'boş'; });
    const w = await eksik(page);
    await page.setViewportSize({ width: 390, height: 608 });
    await expect.poll(uc, { timeout: 12_000 }).toBe(w);
    await page.setViewportSize({ width: 844, height: 344 });      // el görünürken tablet döndü
    await expect.poll(uc, { timeout: 3000 }).toBe(w);
    await page.locator(`#kb [data-harf="${w}"]`).click();
    await expect.poll(uc, { timeout: 12_000 }).toBe('Gir');
    await page.locator('[data-harf="Gir"]').click();
    await expect(page.locator('#kazanc')).toHaveText('+20 puan');
    await sonraki(page);
    await boy(page, 3);
    await page.waitForTimeout(5200);
    expect(await uc(), 'harf yazmayı bilen çocuğa cevabı söylemez').toBe('');
});

test('art arda dokunuş tek dokunuştur: "Sonraki", "Devam et", pano ve takımda "Pes et"', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 608 });
    await kayitla(page, seri(5));
    await page.goto('/games/lingo/');
    await boy(page, 5);
    /** Aynı noktaya art arda dokunuş (iki kez, beklemeden): her biri o anda altta ne varsa ona gider. nokta: seçici ya da [x, y] */
    const cift = (nokta, kac = 2, ara = 0) => page.evaluate(async ([n, k, ms]) => {
        const e = typeof n === 'string' ? document.querySelector(n) : null, r = e && e.getBoundingClientRect(), x = r ? r.left + r.width / 2 : +n[0], y = r ? r.top + r.height / 2 : +n[1];
        for (let no = 11; no < 11 + k; no++) {
            if (ms && no > 11) await new Promise((r) => { setTimeout(r, ms); });
            for (const tur of ['pointerdown', 'pointerup']) (document.elementFromPoint(x, y) || document.body).dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: no, pointerType: 'touch', clientX: x, clientY: y }));
        }
    }, [nokta, kac, ara]);
    /** Sabırsız çocuk: 220 ms arayla dört dokunuş; sonuncusu ilkinden yarım saniyeden uzun süre sonra gelir */
    const sabirsiz = (secici) => cift(secici, 4, 220);
    const dolu = () => page.locator('.tirtil .tile.filled').count();
    await page.locator('#ayarBtn').click();
    await cift('#devamBtn');
    await expect(page.locator('#ayar')).toBeHidden();
    expect(await dolu(), '"Devam et"in altındaki tuş').toBe(0);
    await yaz(page, page, 'ALEM'); await page.keyboard.press('Enter');
    await expect(page.locator('#nextBtn')).toBeVisible(); await page.waitForTimeout(760);
    await cift([60, 500], 4, 220);
    await expect(page.locator('#anlam'), 'art arda dokunan da bekletir').toHaveClass(/bekler/);
    await expect(page.locator('#nextBtn')).toBeVisible();
    await page.waitForTimeout(600);
    await sabirsiz('#nextBtn');
    await boy(page, 6);
    expect(await dolu(), '"Sonraki"nin altındaki tuş').toBe(0);
    await page.waitForTimeout(600);
    const h = Array.from(await eksik(page))[0];                // kelime rastgele: eksik harf, açık harfle karışmaz
    await page.locator(`#kb [data-harf="${h}"]`).click();
    await expect(page.locator('.tirtil .tile.filled'), 'sonraki dokunuş yazar').toHaveText([h]);
    // Takımda pes edenin ikinci dokunuşu rakibin tek hakkını da bitirmez
    await page.evaluate((u) => { localStorage.lingo_used = JSON.stringify(u); }, seri(5, { m: 'team', s: [{ w: 'KUŞ', r: 1, t: 0 }, { w: 'KEDİ', r: 0, t: 1 }] }));
    await page.reload(); await boy(page, 5);
    await sabirsiz('#pesBtn');
    await expect(page.locator('#msg')).toContainText('tek hakkınız var!');
    await page.waitForTimeout(1200);
    await expect(page.locator('#nextBtn')).toBeHidden();
});

test('"2 Takım" oynanan seriyi sormadan silmez; takımda 3 harften başlar, 8 kelime; soru küçük ekrana sığar', async ({ page }) => {
    await kayitla(page, seri(2));
    await page.goto('/games/lingo/');
    await boy(page, 2);
    await yaz(page, page, 'Y'); await page.keyboard.press('Enter');
    await expect(page.locator('#nextBtn')).toBeVisible(); await page.mouse.click(20, 300);
    const soru = page.locator('#soru'), puan = page.locator('#scores .sc').first().locator('b');
    const takim = async () => { const b = page.locator('#modeSeg [data-mode="team"]'); if (await b.isVisible()) await b.click(); else { await page.locator('#ayarBtn').click(); await page.locator('#ayarKip [data-mode="team"]').click(); } };
    // Çerçeve boyları: 1366x768, 390x664, 320x454 dik telefon ve 568x320 yatay
    for (const [width, height] of [[1334, 676], [390, 608], [320, 398], [568, 274]]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height]);
        await page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))); }));      // yerleşim sınıfları bir sonraki karede yazılır
        for (const aralik of ['0', '.05em']) {               // Linux ve Android yazıyı biraz geniş çizer
            await page.evaluate((a) => { document.querySelectorAll('.perde *').forEach((e) => { /** @type {HTMLElement} */ (e).style.letterSpacing = a; }); }, aralik);
            await takim();
            await expect(soru).toBeVisible();
            await expect(page.locator('#soruDevam')).toBeFocused();
            const kusur = await page.evaluate(async () => {
                const o = [], kart = document.querySelector('#soru .sumCard'); if (!kart) return ['kart yok'];
                await Promise.all(kart.getAnimations().map((a) => a.finished));
                const k = kart.getBoundingClientRect();
                if (k.top < 0 || k.left < 0 || k.right > innerWidth || k.bottom > innerHeight) o.push(`kart taşıyor ${JSON.stringify(k)}`);
                document.querySelectorAll('#soru .sumCard > *, #soru button').forEach((e) => {
                    const b = e.getBoundingClientRect();
                    if (b.left < k.left || b.right > k.right || b.top < k.top || b.bottom > k.bottom || e.scrollWidth > e.clientWidth + 1) o.push(`${e.id || e.className} taşıyor`);
                    if (e.tagName === 'BUTTON' && (b.height < 44 || b.width < 44)) o.push(`${e.id} ${b.width}x${b.height}`);
                });
                return o;
            });
            expect(kusur, `${width}x${height} ${aralik}`).toEqual([]);
            await yaz(page, page, 'E');                    // soru açıkken harf oyuna gitmez
            await page.keyboard.press('Enter');               // odak "Devam et"te
            await expect(soru).toBeHidden();
            await expect(puan).toHaveText('20');
        }
    }
    await takim();
    for (const tus of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {      // arkadaki "Pes et" klavyeyle de çalışmaz
        await page.keyboard.press(tus);
        expect(await page.evaluate(() => !!document.activeElement && !document.activeElement.closest('#oyun')), tus).toBe(true);
    }
    await page.locator('#soruBastan').click();
    await expect(soru).toBeHidden();
    await expect(page.locator('#msg')).toContainText('Sıra: Kaplanlar');
    await expect(page.locator('#levels .lv')).toHaveCount(8);
    await boy(page, 3);
    await page.locator('#pesBtn').click();
    await expect(page.locator('#msg')).toContainText('Yunuslar: tek hakkınız var!');
    await yaz(page, page, await eksik(page)); await page.keyboard.press('Enter');
    await expect(page.locator('#kazanc')).toHaveText('+6 puan');
    await expect(page.locator('#scores .sc b')).toHaveText(['0', '6']);
    await sonraki(page);
    await expect(page.locator('#msg')).toContainText('Sıra: Yunuslar');
});

test('süre: isteğe bağlı; gizli sekmede ve mola açıkken işlemez, dolunca bir hak gider', async ({ page }) => {
    test.setTimeout(120_000);
    await kayitla(page, { ...seri(4), sure: 1 });
    await page.clock.install();
    await page.goto('/games/lingo/');
    await boy(page, 4);
    await expect(page.locator('#timer')).toBeVisible();
    const gizle = (g) => page.evaluate((x) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); }, g);
    const olcek = () => page.locator('#timerBar').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));      // saat yalnız elle yürür
    // Çeyrek saniyelik adımlar (oyunun bir karede saydığı en uzun süre): WebKit'te binlerce kare çizdirmeden saati ilerletir
    const gec = async (ms) => { for (let t = 0; t < ms; t += 250) await page.clock.fastForward(250); };
    await gec(3000); expect(await olcek()).toBeLessThan(0.95);
    await gizle(true); const a = await olcek(); await gec(4000); expect(await olcek()).toBe(a); await gizle(false);
    await page.locator('#ayarBtn').click(); await gec(200); const b = await olcek(); await gec(4000); expect(await olcek()).toBe(b);
    await page.locator('#devamBtn').click();
    await gec(21_000);
    await expect(page.locator('#msg')).toContainText('Süre doldu');
    expect((await oku(page, 'lingo_used')).seri.h).toEqual(['']);
    await page.locator('#ayarBtn').click();
    await page.locator('label:has(#timerChk)').click();
    await expect(page.locator('#timer')).toBeHidden();
    expect((await oku(page, 'lingo_used')).sure).toBeUndefined();
});

test('ekran dönünce klavye oyunla aynı karede yerleşir: boy gözcüsü gecikse de tuş taşmaz', async ({ page }) => {
    await page.addInitScript(() => { window.ResizeObserver = class { observe() { } unobserve() { } disconnect() { } }; });      // haberi hiç gelmeyen gözcü: en yavaş aygıt
    await page.goto('/games/lingo/');
    await expect(page.locator('#kb .hk-tus').first()).toBeVisible();
    for (const [width, height, sutun] of [[1334, 533, 11], [390, 608, 8], [844, 344, 8], [768, 968, 11], [780, 268, 8], [320, 512, 6], [844, 344, 8]]) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => {
            const T = [...document.querySelectorAll('#kb .hk-tus')].map((e) => e.getBoundingClientRect());
            return { sutun: T.filter((r) => Math.abs(r.top - T[0].top) < 1).length, tasan: T.some((r) => r.left < 0 || r.right > innerWidth), binen: T.some((r, i) => i && Math.abs(r.top - T[i - 1].top) < 1 && r.left < T[i - 1].right) };
        }), { message: `${width}x${height}`, timeout: 3000 }).toEqual({ sutun, tasan: false, binen: false });
    }
});

test('bütün boylarda ipucu, tırtıl, ileti ve klavye birlikte görünür; harf kutuları ve tuşlar yeterince büyük', async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // [en, boy, en küçük boğum]: çerçevenin boyları (site çubuğu düşülmüş)
    const BOY = [[1334, 533, 56], [390, 608, 32], [844, 344, 32], [320, 512, 25], [768, 968, 56], [1888, 853, 100], [780, 268, 28], [360, 484, 28], [320, 398, 22], [568, 228, 22]];
    for (const n of [2, 5, 10]) {
        await page.goto('/games/lingo/');
        await page.evaluate((u) => { localStorage.lingo_used = JSON.stringify(u); }, seri(n, n === 10 ? { h: ['KAPLANLARA'] } : {}));
        await page.reload();
        await page.evaluate(() => document.fonts.load('700 20px Fredoka', 'SŞ'));
        for (const [width, height, enAz] of BOY) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(250);      // harfler yeni boya çoğunlukla 30 ms'de oturur; yavaş makinede 350 ms sürebilir: oturana dek yeniden ölçülür
            await expect.poll(() => page.evaluate((enAzBogum) => {
                const o = [], k = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : new DOMRect(); }, icinde = (ad, r) => { if (r.width < 1 || r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) o.push(`${ad} dışarıda ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); };
                const mini = document.body.classList.contains('mini'), T = [...document.querySelectorAll('.tirtil .tile')].map((e) => e.getBoundingClientRect()), K = [...document.querySelectorAll('.hk-tus')].map((e) => e.getBoundingClientRect()), P = [...document.querySelectorAll('#board .row')].map((e) => e.getBoundingClientRect());
                const ip = k('#ipucu'), kb = k('#kb'), il = k('#msg');
                icinde('ipucu', ip); icinde('klavye', kb); icinde('ileti', il); T.forEach((r, i) => icinde('boğum ' + i, r)); K.forEach((r, i) => icinde('tuş ' + i, r)); P.forEach((r, i) => icinde('yaprak ' + i, r));
                const sahne = k('#sahne'), alan = `${Math.round(sahne.top)} ${Math.round(sahne.height)}`, tahta = document.getElementById('board'); if (!tahta || tahta.dataset.alan !== alan) o.push('harfler boğumlardan kaymış');
                if (T[0].width < enAzBogum) o.push('boğum ' + T[0].width.toFixed(1));
                if (k('#ayarBtn').left - k('#pesBtn').right < 10) o.push('"Pes et" duraklat düğmesine yapışık');
                // Boğumdaki tik harfe değmez (S altındaki tikle Ş, C Ç gibi okunurdu): harfin gerçek alt ucu ile tikin üstü arası
                const t = document.querySelector('.tirtil .tile.lock'), s = t && getComputedStyle(t), a = t && getComputedStyle(t, '::after'), c = document.createElement('canvas').getContext('2d');
                if (t && s && a && c && a.content !== 'none') {
                    const r = t.getBoundingClientRect(); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
                    for (const h of 'SCŞÇ') { const m = c.measureText(h), alt = r.top + (r.height - parseFloat(s.paddingBottom)) / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.actualBoundingBoxDescent, bosluk = r.bottom - parseFloat(a.bottom) - parseFloat(a.height) - alt; if (bosluk < 2) o.push(`${h} ile tik arası ${bosluk.toFixed(1)} px (boğum ${r.width.toFixed(0)})`); }
                }
                K.forEach((r) => { if (r.width < 43.9 || r.height < 43.9) o.push(`tuş ${r.width.toFixed(1)}x${r.height.toFixed(1)}`); });
                const kes = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
                T.forEach((r) => { if (kes(r, ip) || kes(r, kb) || (!mini && kes(r, il))) o.push('boğumun üstüne biniyor'); });
                P.forEach((r) => { if (kes(r, kb) || (!mini && kes(r, il)) || T.some((t) => kes(t, r))) o.push('yaprağın üstüne biniyor'); });
                if (document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth) o.push('kaydırma çıktı');
                return o;
            }, enAz), { message: `${n} harf, ${width}x${height}`, timeout: 3000 }).toEqual([]);
        }
    }
    // Pano açılınca "Sonraki" bütün boylarda ekranda, 44 px ve aynı yerde kalır
    await yaz(page, page, await eksik(page)); await page.keyboard.press('Enter');
    const d = page.locator('#nextBtn'); await expect(d).toBeVisible(); await page.waitForTimeout(760); await page.mouse.click(5, 5);
    for (const [width, height] of BOY) {
        await page.setViewportSize({ width, height }); await page.waitForTimeout(150);
        const r = await d.boundingBox(); if (!r) throw new Error('düğme yok');
        expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height && r.height >= 44, `${width}x${height} ${JSON.stringify(r)}`).toBe(true);
        await page.waitForTimeout(150); expect(await d.boundingBox()).toEqual(r);
    }
});
