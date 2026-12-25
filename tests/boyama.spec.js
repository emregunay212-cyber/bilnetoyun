/* ============================================
   Boyama — boya masası (js/games/boyama*.js)
   Yirmi resim baştan sona fareyle; kaydırarak boyama, küçük parça, aynı yere art arda dokunuş, "sıradaki" düğmesi açıkken boyama, geri al, baştan, kayıt; yıldızın son bölgede bir kez yazılması ve erken çıkış;
   iki parmak, klavye, uzun basış; gösteren el ve boyasız yerin parlaması; ekran değişirken gelen ikinci dokunuş; dosya inmezse ya da geç inerse; sesli yönerge; on iki ekranda yerleşim.
   Kural, bölge haritaları, robotlar: tests/boyama-motor.mjs. Canlı veritabanına hiç gidilmez.
   Zamana bağlı testler sahte saatle ilerler (gec): yavaş bilgisayarda da aynı sonucu ölçer.
   ============================================ */
'use strict';

/* global Boyama, GameEngine, Progress */
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const M = require('../js/games/boyama-motor.js');

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['boyama']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED|due to access control checks/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /boyama|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
        expect.soft(await page.evaluate(() => (document.querySelector('#game-area') || document.body).innerText), 'emoji ya da ok yazı işareti yok').not.toMatch(EMOJI);
    }, { auto: true }],
});

test.describe.configure({ timeout: 120000 });                          // ekran kartsız WebKit'te kare 0,1 saniyeyi bulur: süre bol, ölçüm koşula bağlı
const gec = (page, ms) => page.clock.runFor(ms);
const bak = (page) => page.evaluate(() => Boyama.durum());
const motor = (page) => page.evaluate(() => ({ seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState() }));
const kayit = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('boyama_resimler') || 'null'));
const yildizlar = (page) => page.evaluate(() => window.__y);

/** Hub'a yazılan yıldızlar window.__y'de birikir ("oyun bölüm yıldız"). */
async function ac(page, { kayitli = null, yildiz = null, sakin = false, yukle = 'load' } = {}) {
    await page.emulateMedia({ reducedMotion: sakin ? 'reduce' : 'no-preference' });      // ayar dosyası bütün testlerde hareketi kapatır
    await page.clock.install();
    await page.addInitScript(([k, y]) => {
        window.__y = []; window.__canli = 0;                              // canlanma gerçek saatle koşar: yavaş makinede bakana dek bitebilir, başladığı sayılır
        const oynat = Element.prototype.animate; Element.prototype.animate = function (...a) { if (this.matches('.by-kagit canvas')) window.__canli++; return oynat.apply(this, a); };
        try { if (k && !sessionStorage.getItem('__k')) { sessionStorage.setItem('__k', '1'); localStorage.setItem('boyama_resimler', k); } } catch (e) { /* depolama kapalı */ }
        addEventListener('DOMContentLoaded', () => {
            if (y) Object.keys(y).forEach((b) => Progress.setLevelStars('boyama', +b, y[b]));
            const f = Progress.setLevelStars; Progress.setLevelStars = function (...a) { window.__y.push(a.join(' ')); return f.apply(this, a); };
        });
    }, [kayitli && JSON.stringify(kayitli), yildiz]);
    await page.goto('/?oyun=boyama', { waitUntil: yukle });
    await page.waitForSelector('.by-kart');
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1500)));
    await gec(page, 600);
}
/** Resmin dosyası gerçek ağdan iner: açılana dek beklenir, sonra çift dokunuş payı ve açılış kayması geçirilir. */
async function acildi(page, ad) { await expect.poll(async () => { const d = await bak(page); return d.resim === ad && d.bolge.length > 0; }, ad + ' açıldı').toBe(true); }
async function hazir(page, ad) { await acildi(page, ad); await gec(page, 700); expect((await bak(page)).hazir, ad + ' dokunuşa hazır').toBe(true); await expect.poll(() => page.evaluate(() => document.querySelector('.by-kagit').getAnimations().length), 'kâğıt yerinde').toBe(0); }
async function resimAc(page, ad) { await page.locator(`.by-kart[data-ad="${ad}"]`).click(); await hazir(page, ad); }
const kalem = (page, no) => page.locator(`.by-kalem[data-kalem="${no}"]`).click();
/** Boyasız bölgelerin hepsini boyar; her bölgeye ORTASINDAN gerçek fareyle dokunur. */
async function hepsiniBoya(page, ilk = 1, birak = 0) {
    const L = (await bak(page)).bolge.filter((b) => !b.renk);
    for (let i = 0; i < L.length - birak; i++) {
        const no = (ilk + i) % 14 + 1; await kalem(page, no); await page.mouse.click(L[i].x, L[i].y);
        expect((await bak(page)).bolge.find((b) => b.ad === L[i].ad).renk, L[i].ad + ' boyandı').toBe(no);
    }
    return L.length;
}
async function gosteriyiBekle(page) { await gec(page, 4000); await expect(page.locator('.by-sira')).toBeVisible(); }

for (const grup of [0, 1, 2, 3]) test(`yirmi resim baştan sona boyanır, sıradaki kendiliğinden gelir (${grup * 5 + 1}-${grup * 5 + 5})`, async ({ page }) => {
    test.setTimeout(240000);
    const once = M.RESIM.slice(0, grup * 5).map((r) => r.ad);
    await ac(page, { kayitli: { v: 1, r: {}, b: once } });
    let ad = M.RESIM[grup * 5].ad; await resimAc(page, ad);
    for (let k = 0; k < 5; k++) {
        expect((await motor(page)).seviye, 'araç çubuğundaki nokta').toBe(M.bolum(M.RESIM.find((r) => r.ad === ad)));
        await hepsiniBoya(page, k * 3);
        expect(await yildizlar(page), 'yıldız gösteriden önce, bir kez').toHaveLength(k + 1);
        expect((await yildizlar(page))[k]).toBe(`boyama ${M.bolum(M.RESIM.find((r) => r.ad === ad))} 3`);
        await gec(page, 900);
        expect(await page.evaluate(() => (document.querySelectorAll('.by-kagit canvas')[2].hidden ? 'gizli' : window.__canli)), ad + ' canlandı').toBe(k + 1);
        await gosteriyiBekle(page);
        const s = (await bak(page)).sirada; if (k === 4) { if (grup === 3) expect(s, 'yirmisi de bitti').toBe('galeri'); break; }
        if (k % 2) await page.locator('.by-sira').click(); else await gec(page, 8100);       // dokunarak ya da kendiliğinden
        expect(s, 'yeni resim').not.toBe(ad); ad = s; await hazir(page, ad);
    }
    await expect(page.locator('#level-complete')).toBeHidden();
    if (grup === 3) { await page.locator('.by-sira').click(); await expect(page.locator('.by-kart.bitti')).toHaveCount(20); }
});

test('kaydırınca geçilen bölgeler boyanır, kenardan taşan parmak komşuyu boyamaz; geri al bir vuruşu birden geri alır', async ({ page }) => {
    await ac(page); await resimAc(page, 'gokkusagi');
    const d = await bak(page), s = [1, 2, 3, 4, 5].map((n) => d.bolge.find((b) => b.ad === 'serit' + n));
    const kutu = await page.locator('.by-kagit').boundingBox(), x = kutu.x + kutu.width / 2;
    // gökkuşağının tepesinden aşağı: beş şeridin içinden geçer
    const tepe = await page.evaluate(([cx, y0, y1]) => { const L = []; for (let y = y0; y < y1; y += 9) L.push(y); return L; }, [x, kutu.y + 90, kutu.y + kutu.height * 0.8]);
    await kalem(page, 7);
    const serit = async () => (await bak(page)).bolge.filter((b) => /^serit/.test(b.ad) && b.renk === 7).length;
    await page.mouse.move(x, tepe[0]); await page.mouse.down();
    for (const y of tepe) await page.mouse.move(x, y);
    await page.mouse.up();
    expect(await serit(), 'beş şerit').toBe(5);
    await page.locator('.by-geri').click();
    expect((await bak(page)).bolge.every((b) => !b.renk), 'hepsi birden geri alındı').toBe(true);
    await expect(page.locator('.by-geri')).toBeDisabled();
    // aynı yerde kıpırdayan parmak yalnız bastığı yeri boyar
    await page.mouse.move(s[0].x, s[0].y); await page.mouse.down(); for (let i = 0; i < 8; i++) await page.mouse.move(s[0].x + (i % 2 ? 5 : -5), s[0].y + (i % 3) * 3); await page.mouse.up();
    expect((await bak(page)).bolge.filter((b) => b.renk).map((b) => b.ad)).toEqual(['serit1']);
});

test('kalem tutulup resme sürüklenince bırakıldığı yer boyanır; masaya bırakılan kalem bir şey boyamaz', async ({ page }) => {
    await ac(page); await resimAc(page, 'ordek');
    const b = (await bak(page)).bolge.find((q) => q.ad === 'govde'), k = await page.locator('.by-kalem[data-kalem="3"]').boundingBox(), x = k.x + k.width / 2, y = k.y + k.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move((x + b.x) / 2, (y + b.y) / 2, { steps: 4 });
    await expect(page.locator('.by-ucan'), 'kalem parmağın ucunda').not.toHaveAttribute('hidden');
    await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up();
    expect((await bak(page)).bolge.filter((q) => q.renk).map((q) => q.ad + q.renk), 'yolda geçtiği yerler boyanmaz').toEqual(['govde3']);
    await expect(page.locator('.by-ucan')).toHaveAttribute('hidden');
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y + 60, { steps: 3 }); await page.mouse.up();
    expect((await bak(page)).bolge.filter((q) => q.renk)).toHaveLength(1);
});

test('küçük parçayı ıskalayan parmak da onu boyar; silgi siler; aynı renge dokunuş bir şey bozmaz', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await ac(page); await resimAc(page, 'kedi');
    const c = (await bak(page)).bolge.find((b) => b.ad === 'can');
    expect(c.r, 'çan küçüktür').toBeLessThan(14);
    await kalem(page, 3); await page.mouse.click(c.x + 12, c.y + 12);
    expect((await bak(page)).bolge.filter((b) => b.renk).map((b) => b.ad)).toEqual(['can']);
    await page.mouse.click(c.x, c.y); await page.mouse.click(c.x, c.y);
    expect((await bak(page)).bolge.find((b) => b.ad === 'can').renk).toBe(3);
    await kalem(page, 0); await page.mouse.click(c.x, c.y);
    expect((await bak(page)).bolge.find((b) => b.ad === 'can').renk).toBe(0);
});

test.describe('parmakla', () => {
    test.use({ hasTouch: true });
    const dokun = (page, x, y) => page.touchscreen.tap(x, y);
    const kalemeDokun = async (page, no) => { const k = await page.locator(`.by-kalem[data-kalem="${no}"]`).boundingBox(); await dokun(page, k.x + k.width / 2, k.y + k.height / 2); };

    test('aynı yere art arda dokunan çocuk yalnız o yeri boyar, boya komşuya taşmaz', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 664 }); await ac(page, { sakin: true });
        for (const ad of ['ordek', 'kardan', 'gunes', 'tekne', 'zip']) {
            await resimAc(page, ad); await kalemeDokun(page, 2);
            for (const b of (await bak(page)).bolge) {
                for (let k = 0; k < 3; k++) { await dokun(page, b.x, b.y); await gec(page, k ? 700 : 150); }
                expect((await bak(page)).bolge.filter((q) => q.renk).map((q) => q.ad), `${ad}: ${b.ad} bölgesine üç dokunuş`).toEqual([b.ad]);
                await page.locator('.by-geri').click(); expect((await bak(page)).bolge.every((q) => !q.renk), 'geri al').toBe(true);
            }
            await page.locator('.by-resimler').click(); await gec(page, 700);
        }
    });

    // Ekran değişirken gelen ikinci basış yeni ekrana sayılmaz (tarayıcının dokunma ekranı ve fare: gerçek girdi)
    const orta = async (page, s) => { const k = await page.locator(s).boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
    const KEDI = { duvar: 6, zemin: 11, hali: 8, govde: 2, karin: 10, kuyruk: 2, kulak: 9, tasma: 7, can: 3, agizlik: 10, burun: 1, yumak: 9 };
    const boyali = async (page) => (await bak(page)).bolge.filter((b) => b.renk).map((b) => b.ad);
    for (const [en, boy, tur] of [[390, 664, 'parmak'], [768, 1024, 'parmak'], [1366, 768, 'fare']]) test(`resme çift dokunan çocuk onu istemeden boyamaz (${en}x${boy}, ${tur})`, async ({ page }) => {
        await page.setViewportSize({ width: en, height: boy }); await ac(page, { kayitli: { v: 1, r: { kedi: KEDI }, b: ['kedi'] } });
        const bas = (q) => (tur === 'fare' ? page.mouse.click(q[0], q[1]) : dokun(page, q[0], q[1])), kart = (ad) => orta(page, `.by-kart[data-ad="${ad}"]`);
        const q = await kart('kedi'); await bas(q); await acildi(page, 'kedi');
        for (const ara of [130, 250, 400]) { await gec(page, ara); await bas(q); expect((await kayit(page)).r.kedi, 'bitmiş resim bozulmadı').toEqual(KEDI); }
        await expect(page.locator('.by-geri'), 'geri alınacak bir şey yok').toBeDisabled();
        for (const [ad, ara] of [['ordek', 120], ['kardan', 300], ['ev', 450]]) {
            await gec(page, 700); await page.locator('.by-resimler').click(); await gec(page, 700);
            const k = await kart(ad); await bas(k); await acildi(page, ad); await gec(page, ara); await bas(k); await gec(page, 100);
            expect(await boyali(page), `${ad}: ${ara} ms sonra gelen ikinci dokunuş`).toEqual([]); expect((await bak(page)).kalem, 'eldeki kalem değişmedi').toBe(1);
        }
        // başka yere hızla dokunan beklemez; aynı yer de az sonra açılır
        await gec(page, 700); await page.locator('.by-resimler').click(); await gec(page, 700);
        const g = await kart('gunes'); await bas(g); await acildi(page, 'gunes');
        const uzak = (await bak(page)).bolge.map((b) => ({ ...b, u: Math.hypot(b.x - g[0], b.y - g[1]) })).sort((a, b) => b.u - a.u)[0]; expect(uzak.u, 'kartın dışında').toBeGreaterThan(150);
        await bas([uzak.x, uzak.y]); expect(await boyali(page), 'başka yere hemen dokunuş').toEqual([uzak.ad]);
        await gec(page, 700); await page.locator('.by-resimler').click(); await gec(page, 700); await bas(q); await hazir(page, 'kedi'); await bas(q); await gec(page, 100);
        expect((await kayit(page)).r.kedi, 'az sonra aynı yer de çalışır').not.toEqual(KEDI);
    });

    test('"resimler" düğmesine üst üste dokunan çocuk galeride kalır (yatay telefon)', async ({ page }) => {
        await page.setViewportSize({ width: 844, height: 390 }); await ac(page); await resimAc(page, 'ordek');
        const q = await orta(page, '.by-resimler'); await dokun(page, ...q);
        const alttaki = await page.evaluate(([x, y]) => { const k = document.elementFromPoint(x, y).closest('.by-kart'); return k && k.dataset.ad; }, q); expect(alttaki, 'düğmenin yerinde artık bir kart var').toBeTruthy();
        for (const ara of [120, 180, 250, 300]) { await gec(page, ara); await dokun(page, ...q); expect((await bak(page)).ekran, 'galeride kaldı').toBe('galeri'); }
        await gec(page, 700); await dokun(page, ...q); await hazir(page, alttaki);
    });

    test('sitedeki oyun kartına çift dokunan çocuk galeriyi görür, resim kendiliğinden açılmaz', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 664 }); await ac(page); await page.locator('#game-home').click(); await gec(page, 700);
        const kart = page.locator('#hub-grid .game-card[data-game="boyama"]').filter({ visible: true }).first(); await kart.scrollIntoViewIfNeeded(); await gec(page, 700);
        const k = await kart.boundingBox(); await dokun(page, k.x + k.width / 2, k.y + k.height / 2); await expect(page.locator('.by-kart')).toHaveCount(20);
        const q = await orta(page, '.by-kart[data-ad="kedi"]');           // ikinci dokunuşun altına hangi resim gelirse gelsin: ilk anda galerinin tümü kapalıdır
        for (const ara of [130, 250]) { await gec(page, ara); await dokun(page, ...q); expect((await bak(page)).ekran, 'galeride kaldı').toBe('galeri'); }
        await gec(page, 700); await dokun(page, ...q); await hazir(page, 'kedi');
    });

    test('"sıradaki" düğmesi: çift dokunuş yeni resmi boyamaz; düğme parmağın altında birden çıkarsa basılmış sayılmaz', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 664 }); await ac(page); await resimAc(page, 'gunes'); await hepsiniBoya(page);
        const sira = page.locator('.by-sira');
        for (let k = 0; k < 60 && !(await sira.isVisible()); k++) await gec(page, 100);
        const q = await orta(page, '.by-sira'); await dokun(page, ...q); await gec(page, 50); expect((await bak(page)).resim, 'düğme şimdi çıktı: dokunuş resmeydi').toBe('gunes');
        await gec(page, 500); let s = (await bak(page)).sirada; await dokun(page, ...q); await acildi(page, s); await gec(page, 200); await dokun(page, ...q); await gec(page, 100);
        expect(await boyali(page), 'çift dokunuş').toEqual([]); await hazir(page, s);
        // kendiliğinden geçerken düğmeye uzanan parmak
        await hepsiniBoya(page); await gosteriyiBekle(page); s = (await bak(page)).sirada; const b = await orta(page, '.by-sira');
        for (let k = 0; k < 100 && (await bak(page)).resim !== s; k++) await gec(page, 100);
        await acildi(page, s); await dokun(page, ...b); await gec(page, 100); expect((await bak(page)).resim).toBe(s); expect(await boyali(page), 'kendiliğinden geçiş').toEqual([]);
    });

    for (const [en, boy, ad] of [[390, 664, 'gunes'], [768, 1024, 'zip'], [320, 568, 'deniz'], [844, 390, 'tren']]) test(`bitmiş resmi boyamayı sürdüren çocuk her yere ulaşır; yeni kâğıtta "sıradaki" düğmesi yoktur (${ad} ${en}x${boy})`, async ({ page }) => {
        await page.setViewportSize({ width: en, height: boy }); await ac(page, { sakin: true }); await resimAc(page, ad); await hepsiniBoya(page); await gosteriyiBekle(page);
        const L = (await bak(page)).bolge, sira = page.locator('.by-sira'), hepsi = async (no) => {
            await kalemeDokun(page, no);
            for (const b of L) { await dokun(page, b.x, b.y); const d = await bak(page); expect(d.resim, b.ad + ' düğmenin altında değil').toBe(ad); expect(d.bolge.find((q) => q.ad === b.ad).renk, b.ad + ' boyandı').toBe(no); }
        };
        await expect(sira, 'yeni biten resimde geri sayar').toHaveClass(/sayar/);
        await hepsi(9); await expect(sira, 'küçüldü ama durur').toBeVisible(); await expect(sira).toHaveClass(/kucuk/);
        await gec(page, 12000); expect((await bak(page)).resim, 'kendiliğinden geçmez').toBe(ad);
        await page.locator('.by-bastan').click(); await expect(sira, 'yeni kâğıtta düğme yok').toBeHidden();
        await page.locator('.by-geri').click(); await expect(sira, 'bütün boyalar geri geldi').toBeVisible();
        await page.locator('.by-bastan').click(); await hepsi(4);
        await gosteriyiBekle(page); await expect(sira, 'yeniden bitince yine çıkar').toHaveClass(/sayar/);
        const s = (await bak(page)).sirada, k = await sira.boundingBox(); await dokun(page, k.x + k.width / 2, k.y + k.height / 2); await hazir(page, s);
    });
});

test('baştan geri alınabilir; yarım resim saklanır, galeride boyalı görünür, sayfa yenilenince sürer', async ({ page }) => {
    await ac(page); await resimAc(page, 'ev');
    await hepsiniBoya(page, 2, 3); const once = (await bak(page)).bolge.map((b) => b.renk);
    await page.locator('.by-bastan').click(); expect((await bak(page)).bolge.every((b) => !b.renk)).toBe(true);
    await page.locator('.by-geri').click(); expect((await bak(page)).bolge.map((b) => b.renk), 'yanlışlıkla basılan baştan geri alınır').toEqual(once);
    await page.locator('.by-resimler').click();
    const boyali = () => page.evaluate(() => { const c = document.querySelector('.by-kart[data-ad="ev"] canvas'), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < x.length; i += 40) if (Math.max(x[i], x[i + 1], x[i + 2]) - Math.min(x[i], x[i + 1], x[i + 2]) > 60) n++; return n / (x.length / 40); });
    await expect.poll(boyali, 'kart boyalı').toBeGreaterThan(0.2);
    await expect(page.locator('.by-kart[data-ad="ev"]')).toHaveAttribute('aria-label', 'Ev, yarım');
    await page.reload(); await page.waitForSelector('.by-kart'); await gec(page, 2000); await expect.poll(boyali).toBeGreaterThan(0.2);
    await resimAc(page, 'ev'); expect((await bak(page)).bolge.map((b) => b.renk)).toEqual(once);
    expect(await yildizlar(page), 'yarım resme yıldız yok').toEqual([]);
});

test('bitirip hemen çıkan çocuğun yıldızı ve resmi yitmez; bitmiş resmi yeniden boyamak yıldızı bozmaz', async ({ page }) => {
    await ac(page); await resimAc(page, 'balik');
    await hepsiniBoya(page);
    await page.locator('#btn-back, .toolbar-btn').first().click(); await gec(page, 12000);
    expect(await page.evaluate(() => Progress.getLevelStars('boyama', 7))).toBe(3);
    expect((await kayit(page)).b).toEqual(['balik']);
    expect(await page.evaluate(() => document.querySelectorAll('.by-kap').length)).toBe(0);
    await page.goto('/?oyun=boyama'); await page.waitForSelector('.by-kart'); await gec(page, 2000);
    await expect(page.locator('.by-kart.bitti')).toHaveCount(1);
    await resimAc(page, 'balik'); await page.locator('.by-bastan').click(); await hepsiniBoya(page, 5); await gosteriyiBekle(page);
    // boyamayı sürdürürse sıradaki resme kendiliğinden geçilmez
    const b = (await bak(page)).bolge[0]; await kalem(page, 9); await page.mouse.click(b.x, b.y); await gec(page, 12000);
    expect((await bak(page)).resim).toBe('balik'); await expect(page.locator('.by-sira')).toBeVisible();
    expect(await page.evaluate(() => Progress.getLevelStars('boyama', 7))).toBe(3);
});

test('oyundan çıkıp sayfa yenilenmeden dönünce kalem ve masa resimleri yine yerindedir', async ({ page }) => {
    await ac(page); await expect(page.locator('.by-kap')).toHaveClass(/kalem-var/);
    await page.evaluate(() => GameEngine.startGame(GameEngine.getCurrentGame(), 1));
    await expect(page.locator('.by-kap')).toHaveClass(/kalem-var/); await expect(page.locator('.by-kap')).toHaveClass(/masa-var/); await gec(page, 700);
    await resimAc(page, 'gunes'); await hepsiniBoya(page); await gosteriyiBekle(page);
});

test('eski sürümün yıldızları galeride durur, eş resmi bitirmek onları silmez', async ({ page }) => {
    await ac(page, { yildiz: { 1: 3, 4: 2 } });
    const biten = () => page.locator('.by-kart.bitti').evaluateAll((L) => L.map((e) => e.dataset.ad).sort());
    expect(await biten()).toEqual(['araba', 'ev']);
    await resimAc(page, 'ordek'); await hepsiniBoya(page); await gosteriyiBekle(page); await page.locator('.by-resimler').click();
    expect(await biten()).toEqual(['araba', 'ev', 'ordek']);
});

test('iki parmak: duran parmak varken öteki boyar, iki parmak iki yeri boyar', async ({ page }) => {
    await ac(page); await resimAc(page, 'araba'); await kalem(page, 5);
    const d = await bak(page), [a, b, c] = ['govde', 'gok', 'yol'].map((n) => d.bolge.find((q) => q.ad === n));
    await page.evaluate(([p, q, r]) => {
        const kagit = document.querySelector('.by-kagit'), at = (tur, id, x, y, h) => (h || kagit).dispatchEvent(new PointerEvent(tur, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, bubbles: true, cancelable: true, clientX: x, clientY: y, button: tur === 'pointermove' ? -1 : 0 }));
        at('pointerdown', 11, 5, innerHeight - 5, document.querySelector('.by-kap'));     // tableti tutan başparmak
        at('pointerdown', 12, p.x, p.y); at('pointerdown', 13, q.x, q.y);
        at('pointermove', 13, r.x, r.y);
        at('pointerup', 12, p.x, p.y); at('pointerup', 13, r.x, r.y); at('pointerup', 11, 5, innerHeight - 5, document.querySelector('.by-kap'));
    }, [a, b, c]);
    expect((await bak(page)).bolge.filter((q) => q.renk === 5).map((q) => q.ad).sort()).toEqual(['gok', 'govde', 'yol']);
    expect(await page.evaluate(() => [...document.querySelectorAll('.by-kagit, .by-kalem, .by-kutu')].map((e) => e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))), 'uzun basış menüsü yok').not.toContain(true);
});

test('klavye: resim seçilir, oklarla bölge gezilir, Enter boyar, Ctrl+Z geri alır', async ({ page }) => {
    await ac(page);
    await page.locator('.by-kart[data-ad="cicek"]').focus(); await page.keyboard.press('Enter'); await hazir(page, 'cicek');
    await expect(page.locator('.by-kagit')).toBeFocused();
    const canli = page.locator('.by-kap [aria-live]');
    await page.keyboard.press('ArrowDown');                                                   // ilk ok yalnız çerçeveyi gösterir
    for (let k = 0; k < 6; k++) { await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); }
    expect((await bak(page)).bolge.every((b) => b.renk === 1), 'altı bölge de boyandı').toBe(true);
    expect(await yildizlar(page)).toEqual(['boyama 2 3']);
    await gosteriyiBekle(page); await expect(page.locator('.by-sira')).toBeFocused();
    await page.locator('.by-kagit').focus(); await page.keyboard.press('Control+z');
    expect((await bak(page)).bolge.filter((b) => !b.renk)).toHaveLength(1);
    await page.locator('.by-kalem[data-kalem="6"]').focus(); await page.keyboard.press('Enter'); await expect(page.locator('.by-kalem[data-kalem="6"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.by-kagit').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space');
    await expect(canli).toHaveText(/: açık mavi\.$|bitti!$/);
});

test('klavye: iki kez ya da uzun basılan Enter yeni açılan ekranı boyamaz, galeriye dönen çocuğu geri atmaz', async ({ page }) => {
    await ac(page);
    for (const tus of ['Enter', 'Space']) {
        await page.locator('.by-kart[data-ad="ev"]').focus(); await page.keyboard.press(tus); await acildi(page, 'ev'); await expect(page.locator('.by-kagit')).toBeFocused();
        await gec(page, 150); await page.keyboard.press(tus); await gec(page, 100); expect((await bak(page)).bolge.every((b) => !b.renk), tus + ' iki kez').toBe(true);
        await gec(page, 700); await page.locator('.by-resimler').focus(); await page.keyboard.press(tus); await expect(page.locator('.by-kart[data-ad="ev"]'), 'odak çıkılan resimde').toBeFocused();
        await gec(page, 150); await page.keyboard.press(tus); await gec(page, 100); expect((await bak(page)).ekran, tus + ' iki kez, galeri').toBe('galeri'); await gec(page, 700);
    }
    await page.locator('.by-kart[data-ad="ev"]').focus(); for (let k = 0; k < 12; k++) { await page.keyboard.down('Enter'); await gec(page, 100); if (!k) await acildi(page, 'ev'); } await page.keyboard.up('Enter');
    expect((await bak(page)).bolge.every((b) => !b.renk), 'uzun basılan Enter').toBe(true);
    await page.keyboard.press('Enter'); expect((await bak(page)).bolge.filter((b) => b.renk), 'yeni basış boyar').toHaveLength(1);
});

test('gösteren el: galeride ve ilk resimde çıkar, dokununca kaybolur; boşta kalınca boyasız yerler parlar', async ({ page }) => {
    await ac(page); const el = page.locator('.by-el');                 // boyu sıfırdır (içi taşar): 'hidden' özniteliğinden okunur
    await gec(page, 5200); await expect(el, 'galeride').not.toHaveAttribute('hidden');
    await resimAc(page, 'gunes'); await gec(page, 300); await expect(el, 'ilk resimde').not.toHaveAttribute('hidden');
    const b = (await bak(page)).bolge[0]; await page.mouse.click(b.x, b.y); await expect(el).toHaveAttribute('hidden');
    await gec(page, 8300); await expect(page.locator('.by-ipucu'), 'boyasızlar parlar').toHaveClass(/parla/);
    const pay = await page.evaluate(() => { const c = document.querySelector('.by-ipucu'), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < x.length; i += 4) if (x[i] > 40) n++; return 4 * n / x.length; });
    expect(pay, 'parlayan yer görünür').toBeGreaterThan(0.004); expect(pay, 'kâğıt baştan başa sarı olmaz: boyanmış sanılmasın').toBeLessThan(0.2);
    await page.mouse.click(b.x, b.y + 1); const g = (await bak(page)).bolge.find((q) => !q.renk); await page.mouse.click(g.x, g.y); await expect(page.locator('.by-ipucu')).not.toHaveClass(/parla/);
    await hepsiniBoya(page, 1, 1); await gec(page, 8300); await expect(page.locator('.by-ipucu')).toHaveClass(/parla/); await expect(el, 'son boyasız yeri el de gösterir').not.toHaveAttribute('hidden');
});

test('sekme gizlenince ve ekran dönünce yarım resim durur, oyun sürer', async ({ page }) => {
    await ac(page); await resimAc(page, 'tekne'); await hepsiniBoya(page, 1, 4);
    const once = (await bak(page)).bolge.map((b) => b.renk);
    for (const h of [true, false]) await page.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, h);
    await page.setViewportSize({ width: 390, height: 780 }); await expect(page.locator('.by-kap')).toHaveClass(/dik/); await gec(page, 300);
    expect((await bak(page)).bolge.map((b) => b.renk)).toEqual(once);
    await hepsiniBoya(page); await gec(page, 900);
    await page.setViewportSize({ width: 844, height: 390 }); await expect(page.locator('.by-kap')).not.toHaveClass(/dik/);       // canlanırken dönüş
    await gosteriyiBekle(page);
});

test('resmin dosyası inmezse "Bir daha dene" çıkar, yeniden denenir; gölge ve masa resimleri inmezse düz renkle oynanır', async ({ page, hatalar }) => {
    let istek = 0, kapali = true;
    await page.route(/assets\/images\/oyun\/.*\.webp/, (r) => { istek++; return r.abort(); });
    await page.route(/oyun\/boyama\/r\/.*\.json/, (r) => (kapali ? r.abort() : r.fallback()));
    await ac(page); await page.locator('.by-kart[data-ad="agac"]').click();
    const dene = page.locator('.by-hata'); await expect(dene).toBeVisible(); await expect(page.locator('.by-resimler')).toBeVisible();
    kapali = false; await dene.click(); await hazir(page, 'agac'); await expect(dene).toBeHidden();
    await hepsiniBoya(page); await gosteriyiBekle(page);
    expect(await page.evaluate(() => { const c = document.querySelector('.by-kagit canvas'); return c.getContext('2d').getImageData(c.width / 2, 40, 1, 1).data[3]; }), 'gökyüzü boyalı').toBe(255);
    await gec(page, 30000); expect(istek, 'aynı resim durmadan istenmez').toBeLessThan(40);
    expect(hatalar).toEqual([]);
});

test('ağ çok yavaşsa kartlar ve kâğıt bekleme işareti gösterir; dosya gelince işaret gider', async ({ page }) => {
    const ac_ = {}, kapi = (ad) => new Promise((f) => { ac_[ad] = f; }), json = kapi('json'), resim = kapi('resim');
    await page.route(/oyun\/boyama\/.*\.webp/, async (r) => { await resim; await r.fallback(); });
    await page.route(/oyun\/boyama\/r\/.*\.json/, async (r) => { await json; await r.fallback(); });
    await ac(page, { yukle: 'domcontentloaded' }); await expect(page.locator('.by-kart.bos')).toHaveCount(20);
    await page.locator('.by-kart[data-ad="ev"]').click();
    const kalemi = page.locator('.by-bekle'), koyu = () => page.evaluate(() => { const c = document.querySelector('.by-kagit canvas'), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < x.length; i += 4) if (x[i] < 225) n++; return n; });
    await expect(kalemi, 'çizen kalem').toHaveCSS('opacity', '1'); expect(await koyu(), 'kâğıt boş').toBe(0);
    ac_.resim(); await expect.poll(koyu, 'galeri resmi gelince soluk çizgiler görünür').toBeGreaterThan(200); await expect(kalemi).toBeVisible();
    ac_.json(); await hazir(page, 'ev'); await expect(kalemi).toBeHidden(); await hepsiniBoya(page);
    await page.locator('.by-resimler').click(); await expect(page.locator('.by-kart.bos')).toHaveCount(0);
});

test('sesli yönerge: galeri ve resim bir kez okunur, kalemin adı söylenir; ses yoksa düğme gizlidir', async ({ page }) => {
    await page.addInitScript(() => {
        window.__s = [];
        const sahte = { getVoices: () => (window.__sesYok ? [] : [{ lang: 'tr-TR', localService: true, name: 'deneme' }]), speak: (u) => window.__s.push(u.text), cancel() {}, addEventListener() {} };
        Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => sahte });
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    await ac(page); const son = () => page.evaluate(() => window.__s.at(-1));
    expect(await son()).toBe('Boyamak istediğin resmi seç!'); await page.locator('.by-oku').click(); expect(await page.evaluate(() => window.__s.length)).toBe(2);
    await resimAc(page, 'kelebek'); expect(await son()).toBe('Kelebek. Kalem seç, resme dokun!');
    await kalem(page, 8); expect(await son()).toBe('Mor'); await hepsiniBoya(page); await gec(page, 700); expect(await son()).toBe('Kelebek çok güzel oldu!');
    await page.evaluate(() => { window.__sesYok = true; GameEngine.startGame(GameEngine.getCurrentGame(), 1); }); await gec(page, 900);
    await expect(page.locator('.by-oku')).toBeHidden(); await expect(page.locator('.by-baslik p')).toBeVisible();
});

test('hareketi azalt: boya hemen dolar, canlanma yoktur, sıradaki resim yine gelir', async ({ page }) => {
    await ac(page, { sakin: true }); await resimAc(page, 'dondurma'); await hepsiniBoya(page);
    expect((await bak(page)).akan).toBe(0); await gec(page, 900);
    expect(await page.evaluate(() => document.querySelectorAll('.by-kagit canvas')[2].hidden)).toBe(true);
    await gosteriyiBekle(page); await gec(page, 8100); expect((await bak(page)).resim).not.toBe('dondurma');
});

for (const [en, boy, pay] of [[1366, 768, 0.55], [1366, 625, 0.55], [1920, 945, 0.5], [2560, 1300, 0.45], [1280, 720, 0.55], [768, 1024, 0.5], [390, 780, 0.55], [360, 640, 0.55], [320, 568, 0.55], [844, 390, 0.54], [568, 320, 0.4], [320, 454, 0.35]]) {
    test(`yerleşim ${en}x${boy}: yirmi resim ve on beş kalem görünür, kâğıt büyük, hiçbir şey taşmaz`, async ({ page }) => {
        test.setTimeout(150000);
        await page.setViewportSize({ width: en, height: boy }); await ac(page, { sakin: true });       // yalnız yerleşim ölçülür: geçişler kapalı
        const olc = () => page.evaluate(() => {
            const q = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height, ad: e.className, ust: (() => { const u = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!u && (u === e || e.contains(u)); })() }; };
            const hepsi = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).opacity !== '0').map(q), a = document.querySelector('#game-area');
            return { kap: q(document.querySelector('.by-kap')), kart: hepsi('.by-kart'), kagit: hepsi('.by-kagit')[0], kutu: hepsi('.by-kutu')[0], kalem: hepsi('.by-kalem'), dugme: hepsi('.by-dugme, .by-oku'), yazi: hepsi('.by-baslik p'), kayma: a.scrollHeight - a.clientHeight, yan: document.documentElement.scrollWidth - innerWidth };
        });
        const ic = (a, b, p) => a.x >= b.x - p && a.y >= b.y - p && a.r <= b.r + p && a.b <= b.b + p, bin = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1;
        const g = await olc(); expect(g.kart).toHaveLength(20);
        for (const k of g.kart) { expect(ic(k, g.kap, 1), 'kart ekranda').toBe(true); expect(k.w, 'kart boyu').toBeGreaterThanOrEqual(56); expect(k.ust, 'kart açıkta').toBe(true); for (const y of g.yazi) expect(bin(k, y), 'başlık karta binmez').toBe(false); }
        expect(Math.max(g.kayma, g.yan), 'kaydırma yok').toBeLessThanOrEqual(0);
        for (const ad of ['sato', 'tekne']) {
            await resimAc(page, ad); const d = await bak(page), bb = d.bolge[0]; await page.mouse.click(bb.x, bb.y); await gec(page, 600); await expect(page.locator('.by-geri')).toHaveCSS('opacity', '1'); const o = await olc();
            expect(o.kalem).toHaveLength(15); for (const k of o.kalem) { expect(Math.min(k.w, k.h), 'kalem dokunma yeri').toBeGreaterThanOrEqual(55.9); expect(ic(k, o.kutu, 1) && k.ust, 'kalem kutuda ve açıkta').toBe(true); }
            for (let i = 0; i < 15; i++) for (let j = i + 1; j < 15; j++) expect(bin(o.kalem[i], o.kalem[j]), 'kalemler ayrı').toBe(false);
            expect(ic(o.kagit, o.kap, 0.5) && ic(o.kutu, o.kap, 0.5) && !bin(o.kagit, o.kutu), 'kâğıt ile kutu ayrı').toBe(true);
            expect(o.kagit.w * o.kagit.h / (o.kap.w * o.kap.h), 'kâğıdın payı').toBeGreaterThanOrEqual(pay);
            expect(o.dugme.length).toBeGreaterThanOrEqual(3); for (const k of o.dugme) { expect(Math.min(k.w, k.h)).toBeGreaterThanOrEqual(55.9); expect(ic(k, o.kap, 1) && k.ust, k.ad).toBe(true); }
            // gökyüzü dışında her bölgenin ortası düğmelerin altında kalmıyor
            for (const b of d.bolge.filter((q) => q.ad !== 'gok')) expect(o.dugme.some((k) => b.x > k.x && b.x < k.r && b.y > k.y && b.y < k.b), `${ad}/${b.ad} düğmenin altında değil`).toBe(false);
            expect(Math.max(o.kayma, o.yan), 'kaydırma yok').toBeLessThanOrEqual(0);
            await page.locator('.by-resimler').click(); await gec(page, 700);
        }
    });
}
