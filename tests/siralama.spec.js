/* ============================================
   Sıralama — Geçit Töreni (js/games/siralama*.js)
   Altı bölüm baştan sona sürükleyerek; dokun-dokun, klavye, iki parmak; yanlışta geri dönüş ve parlama; yıldızın son öğede bir kez
   yazılması ve erken çıkış; karalayan çocuk 1, kusursuz çocuk 3 yıldız; resimsiz oyun; kaldığı bölümden sürme; on iki ekranda yerleşim; sesli yönerge.
   Kural, sorular, robotlar: tests/siralama-motor.mjs. Canlı veritabanına hiç gidilmez.
   Zamana bağlı testler sahte saatle ilerler (gec): yavaş bilgisayarda da aynı sonucu ölçer.
   ============================================ */
'use strict';

/* global Siralama, SiralamaMotor, GameEngine, Progress */
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['siralama']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED|due to access control checks/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /siralama|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
        expect.soft(await page.evaluate(() => (document.querySelector('#game-area') || document.body).innerText), 'emoji ya da ok yazı işareti yok').not.toMatch(EMOJI);
    }, { auto: true }],
});

test.describe.configure({ timeout: 90000 });                          // yüklü makinede WebKit sayfayı 20 sn'de açıyor; ölçülen her şey sahte saatle, süre yalnız sabırdır

const gec = (page, ms) => page.clock.runFor(ms);
const bak = (page) => page.evaluate(() => Siralama.durum());
const motor = (page) => page.evaluate(() => ({ seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState(), puan: { ...GameEngine.getScore() } }));
const oge = (page, i) => page.locator(`.si-oge[data-oge="${i}"]`);
const yer = (page, y) => page.locator(`.si-yer[data-yer="${y}"]`);
const kalanlar = (d) => d.ogeler.filter((o) => o.yer === null);

/** Yazılan yıldızlar window.__y'de birikir ("oyun bölüm yıldız"). kayit: önceden yıldızı olan bölüm sayısı. */
async function ac(page, { seviye = 1, saat = true, kayit = 0 } = {}) {
    if (saat) await page.clock.install();
    await page.addInitScript((k) => {
        window.__y = [];
        addEventListener('DOMContentLoaded', () => { for (let i = 1; i <= k; i++) Progress.setLevelStars('siralama', i, 2); const f = Progress.setLevelStars; Progress.setLevelStars = function (...a) { window.__y.push(a.join(' ')); return f.apply(this, a); }; });
    }, kayit);
    await page.goto('/?oyun=siralama');
    await page.waitForSelector('.si-oge');
    if (saat) {
        for (const pay of [1500, 4000, 12000]) {                      // yüklü makinede okuma ile durdurma arasında saat 1,5 sn'yi geçebilir
            try { await page.clock.pauseAt(new Date(await page.evaluate((k) => Date.now() + k, pay))); break; } catch (e) { if (pay === 12000 || !/past/.test(e.message)) throw e; }
        }
    }
    if (seviye > 1) await page.evaluate((s) => GameEngine.startGame(GameEngine.getCurrentGame(), s), seviye);
    if (saat) await gec(page, 1100); else await expect.poll(async () => !!(await bak(page))).toBe(true);
}
/** Öğe eve CSS geçişiyle, yani GERÇEK zamanda döner (sahte saat onu ilerletmez): basmadan önce parmağın altına gelmesi beklenir. */
const altinda = (page, o) => expect.poll(() => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y), p = e && e.closest('.si-oge'); return p ? +p.dataset.oge : null; }, [o.x, o.y]), 'öğe yerinde').toBe(o.i);
/** Gerçek fareyle o. öğeyi y. yere taşır; kay: parmak kaç piksel dışarıda bıraksın. */
async function surukle(page, o, y, kay = [0, 0]) {
    const h = (await bak(page)).yerler[y];
    await altinda(page, o);
    await page.mouse.move(o.x, o.y); await page.mouse.down();
    await page.mouse.move((o.x + h.x) / 2, (o.y + h.cy) / 2); await page.mouse.move(h.x + kay[0], h.cy + kay[1]); await page.mouse.up();
    await gec(page, 260);
}
async function turuBitir(page, koy = (o) => surukle(page, o, o.sira)) { for (let k = 0; k < 6; k++) { const L = kalanlar(await bak(page)); if (!L.length) break; await koy(L[0]); } expect((await bak(page)).bos).toBe(0); }
/** Tur biter; gösteri geçer, sıradaki tur gelir. */
async function sonrakiTur(page, no) { for (let i = 0; i < 40; i++) { const d = await bak(page); if (d.no === no && !d.gecis) { await gec(page, 1100); return; } await gec(page, 250); } throw new Error(no + '. tur gelmedi'); }

test('altı bölüm baştan sona sürüklenerek biter: pencere yalnız sonda, her bölüm 3 yıldız', async ({ page }) => {
    test.setTimeout(420000);                                    // ekran kartsız WebKit, yüklü makinede yavaş
    await ac(page);
    const turler = [];
    for (let s = 1; s <= 6; s++) {
        expect((await motor(page)).seviye, 'bölüm kendiliğinden açıldı').toBe(s);
        for (let t = 0; t < 4; t++) {
            await sonrakiTur(page, t);
            const d = await bak(page); turler.push(d.tur + (d.yon < 0 ? '-' : '+'));
            await turuBitir(page, (o) => surukle(page, o, o.sira, [9, -7]));
        }
        expect(await page.evaluate(() => window.__y.at(-1)), 'yıldız son öğe oturur oturmaz yazılır').toBe(`siralama ${s} 3`);
        expect((await motor(page)).puan.wrong).toBe(0);
        if (s < 6) { for (let i = 0; i < 60 && (await motor(page)).seviye === s; i++) await gec(page, 250); await expect(page.locator('#level-complete')).toBeHidden(); }
    }
    expect(turler.slice(0, 20).join(' ')).toBe([...Array(4).fill('boy+'), ...Array(4).fill('hayvan+'), ...Array(4).fill('uzun-'), ...Array(4).fill('sayi+'), ...Array(4).fill('olay+')].join(' '));
    expect(turler.slice(20).sort(), 'son bölüm hepsini ters yönde sorar').toEqual(['boy-', 'hayvan-', 'sayi-', 'uzun+']);
    for (let i = 0; i < 60 && !(await page.locator('#level-complete').isVisible()); i++) await gec(page, 250);
    await expect(page.locator('#level-complete')).toBeVisible();
    expect(await page.evaluate(() => [1, 2, 3, 4, 5, 6].map((s) => Progress.getLevelStars('siralama', s)))).toEqual([3, 3, 3, 3, 3, 3]);
});

test('dokun-dokun: önce öğe, sonra yer; hızlı çift dokunuş seçili bırakır, yavaş ikinci dokunuş kaldırır; titreyen parmak da dokunuştur; geçişte dokunuş sayılmaz', async ({ page }) => {
    await ac(page);
    const d = await bak(page), o = d.ogeler[0];
    await page.mouse.click(o.x, o.y); await gec(page, 60);
    await expect(oge(page, 0)).toHaveAttribute('aria-pressed', 'true');
    for (let i = 0; i < 4; i++) { await gec(page, 80); await page.mouse.click(o.x, o.y); }           // art arda hızlı dokunan çocuk
    await expect(oge(page, 0)).toHaveAttribute('aria-pressed', 'true');
    await gec(page, 600); await page.mouse.click(o.x, o.y); await gec(page, 60);
    await expect(oge(page, 0)).toHaveAttribute('aria-pressed', 'false');
    await gec(page, 600); await altinda(page, o);
    await page.mouse.move(o.x, o.y); await page.mouse.down(); await page.mouse.move(o.x + 14, o.y + 12); await page.mouse.up(); await gec(page, 60);
    await expect(oge(page, 0), '18 px oynayan parmak seçer').toHaveAttribute('aria-pressed', 'true');
    await page.mouse.click(d.yerler[o.sira].x, d.yerler[o.sira].cy); await gec(page, 260);
    await turuBitir(page, async (e) => { await altinda(page, e); await page.mouse.click(e.x, e.y); await gec(page, 60); const h = (await bak(page)).yerler[e.sira]; await page.mouse.click(h.x, h.cy); await gec(page, 260); });
    expect((await motor(page)).puan).toMatchObject({ correct: 3, wrong: 0 });
    expect((await bak(page)).gecis).toBe(true);
    await page.mouse.click(o.x, o.y); await page.mouse.click(d.yerler[0].x, d.yerler[0].cy); await gec(page, 100);
    expect((await motor(page)).puan.correct).toBe(3);
    await sonrakiTur(page, 1);
});

test('klavye: Tab, ok tuşları ve Enter ile bölüm biter', async ({ page }) => {
    await ac(page);
    expect(await page.evaluate(() => document.activeElement.classList.contains('si-kap')), 'odak oyunda').toBe(true);
    for (let t = 0; t < 4; t++) {
        await sonrakiTur(page, t);
        for (let i = 0; i < 60 && (await bak(page)).bos; i++) {
            const o = await page.evaluate(() => { const a = document.activeElement, d = Siralama.durum(), p = a.closest('.si-oge'), y = a.closest('.si-yer'); return { p: p && +p.dataset.oge, y: y && +y.dataset.yer, s: d.secili, hedef: d.secili === null ? null : d.ogeler[d.secili].sira }; });
            if (o.p !== null && o.s === null) await page.keyboard.press('Enter');
            else if (o.y !== null && o.hedef === o.y) { await page.keyboard.press('Enter'); await gec(page, 260); } else if (o.y !== null && o.s !== null) await page.keyboard.press('ArrowRight'); else await page.keyboard.press('Tab');
            await gec(page, 40);
        }
        expect((await bak(page)).bos).toBe(0);
    }
    expect((await motor(page)).puan).toMatchObject({ correct: 12, wrong: 0 });
    expect(await page.evaluate(() => window.__y)).toEqual(['siralama 1 3']);
});

test('yanlış yer: öğe geri döner, aynı yanlış yıldızdan bir kez düşer, ikinci takılmadan sonra doğru yer parlar', async ({ page }) => {
    await ac(page, { seviye: 2 });
    const d = await bak(page), a = d.ogeler.find((o) => o.sira === 1), ev = await oge(page, a.i).boundingBox();
    const git = async (y) => { await surukle(page, a, y); await gec(page, 1500); };
    await git(3);
    await expect(page.locator('.si-yer.parla'), 'ilk yanlışta yardım yok').toHaveCount(0);
    await git(3);
    expect((await motor(page)).puan, 'aynı yanlış iki kez sayılmaz').toMatchObject({ correct: 0, wrong: 1 });
    await expect(page.locator('.si-yer.parla'), 'aynı yanlış da olsa ikincisinde yalnız doğru yer parlar').toHaveCount(1);
    await expect(page.locator('.si-yer.parla')).toHaveAttribute('data-yer', '1');
    await expect(page.locator('.si-el'), 'el de gösterir').not.toHaveAttribute('hidden');
    await expect.poll(async () => Math.round((await oge(page, a.i).boundingBox()).x), 'öğe yerine döndü').toBe(Math.round(ev.x));
    await page.mouse.click(a.x, a.y); await gec(page, 60);
    await expect(yer(page, 3), 'denenmiş yanlış yer söner').toHaveClass(/sonuk/);
    await gec(page, 600); await page.mouse.click(a.x, a.y); await gec(page, 60);
    await altinda(page, a); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x, a.y - 60); await page.mouse.move(a.x + 40, a.y - 10); await page.mouse.up(); await gec(page, 400);   // yola varmadan bırakmak yanlış değildir
    expect((await motor(page)).puan.wrong).toBe(1);
    await surukle(page, a, 1);
    expect((await motor(page)).puan).toMatchObject({ correct: 1, wrong: 1 });
    await expect(page.locator('.si-yer.parla')).toHaveCount(0);
});

test('hareketi azalt: ad kutusu kendiliğinden kapanır, geçit yürümeden biter, sıradaki bölüm gelir', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ac(page);
    const ad = page.locator('.si-ad');                                 // saydamlık bir kare sonra yerleşir: toHaveCSS bekleyerek ölçer
    await surukle(page, (await bak(page)).ogeler[0], (await bak(page)).ogeler[0].sira);
    await expect(ad, 'ad görünür').toHaveCSS('opacity', '1'); await expect(ad).toHaveText(/\S/);
    await gec(page, 1400); await expect(ad, 'ad kapandı').toHaveCSS('opacity', '0');
    for (let t = 0; t < 4; t++) { await sonrakiTur(page, t); await expect(ad, 'tur temiz açılır').toHaveCSS('opacity', '0'); await turuBitir(page); }
    await gec(page, 1900);
    expect((await bak(page)).alay).toBe(true);
    const k = await page.evaluate(() => { const r = document.querySelector('.si-alay').getBoundingClientRect(); return (r.left + r.right) / 2 - innerWidth / 2; });
    expect(Math.abs(k), 'alay ortada durur').toBeLessThan(4);
    for (let i = 0; i < 40 && (await motor(page)).seviye === 1; i++) await gec(page, 250);
    expect((await motor(page)).seviye).toBe(2);
});

test('karalayan çocuk takılmaz ama 1 yıldız alır; yıldız gösteriden önce yazılır, erken çıkışta yitmez', async ({ page }) => {
    await ac(page);
    for (let t = 0; t < 4; t++) {
        await sonrakiTur(page, t);
        for (const o of (await bak(page)).ogeler) {
            const d = await bak(page), yanlis = d.yerler.find((y) => y.dolu === null && y.y !== o.sira);
            if (yanlis) { await altinda(page, o); await page.mouse.click(o.x, o.y); await page.mouse.click(yanlis.x, yanlis.cy); await gec(page, 1500); }
            await surukle(page, o, o.sira);
        }
    }
    expect(await page.evaluate(() => window.__y), 'tek kayıt').toEqual(['siralama 1 1']);
    await page.locator('#btn-back, .toolbar-btn').first().click();      // geçit sürerken çıkar
    await gec(page, 9000);
    expect(await page.evaluate(() => Progress.getLevelStars('siralama', 1))).toBe(1);
    await expect(page.locator('#level-complete')).toBeHidden();
    expect(await page.evaluate(() => document.querySelectorAll('.si-kap').length)).toBe(0);
});

test('bölüm sonu geçidinde alayda herkes var; dokunan çocuk beklemeden geçer', async ({ page }) => {
    await ac(page, { seviye: 4 });
    for (let t = 0; t < 4; t++) { await sonrakiTur(page, t); await turuBitir(page); }
    for (let i = 0; i < 20 && !(await bak(page)).alay; i++) await gec(page, 200);
    await expect(page.locator('.si-al')).toHaveCount(20);
    const alay = await page.evaluate(() => [...document.querySelectorAll('.si-al')].map((e) => [e.getBoundingClientRect().left, +e.textContent]).sort((a, b) => a[0] - b[0]).map((e) => e[1]));
    expect(alay).toHaveLength(20);
    for (let i = 0; i < 20; i += 5) { const G = alay.slice(i, i + 5); expect(G, 'soldan sağa çocuğun dizdiği sıra').toEqual([...G].sort((a, b) => a - b)); }
    expect(await page.evaluate(() => { const z = document.querySelector('.si-al-zip').getBoundingClientRect().left; return [...document.querySelectorAll('.si-al')].every((e) => e.getBoundingClientRect().left < z); }), 'en önde Zıp').toBe(true);
    await page.mouse.click(400, 400); await gec(page, 100);
    expect((await motor(page)).durum, 'ilk anda dokunuş geçidi kesmez').toBe('PLAYING');
    await gec(page, 1500); await page.mouse.click(400, 400); await gec(page, 50);
    expect((await motor(page)).durum).toBe('COMPLETED');
    expect(await page.evaluate(() => window.__y)).toEqual(['siralama 4 3', 'siralama 4 3']);      // ikincisi motorun kendi kaydıdır (aynı yıldız)
});

test('çıkıp giren çocuk ilk yıldızsız bölümden sürer', async ({ page }) => {
    await ac(page, { kayit: 3 });
    expect((await bak(page)).seviye).toBe(4);
    expect((await motor(page)).seviye).toBe(4);
    expect((await bak(page)).tur).toBe('sayi');
});

test('iki parmak: duran parmak varken öteki çalışır, iki öğe aynı anda taşınır', async ({ page }) => {
    await ac(page, { seviye: 2 });
    const d = await bak(page), [a, b] = d.ogeler, ya = d.yerler[a.sira], yb = d.yerler[b.sira];
    await page.evaluate(([p, q, h, g]) => {
        const at = (tur, id, x, y) => { const e = tur === 'pointerdown' ? document.elementFromPoint(x, y) : document.querySelector('.si-kap'); e.dispatchEvent(new PointerEvent(tur, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, bubbles: true, cancelable: true, clientX: x, clientY: y, button: tur === 'pointermove' ? -1 : 0 })); };
        const r = document.querySelector('.si-yazi').getBoundingClientRect();
        at('pointerdown', 11, r.x + 4, r.y + 4);                                   // tableti tutan başparmak
        at('pointerdown', 12, p.x, p.y); at('pointerdown', 13, q.x, q.y);
        at('pointermove', 12, h.x - 40, h.cy); at('pointermove', 13, g.x - 40, g.cy);
        at('pointermove', 12, h.x, h.cy + 10); at('pointermove', 13, g.x, g.cy + 10);
        at('pointerup', 11, r.x + 4, r.y + 4); at('pointerup', 13, g.x, g.cy + 10); at('pointerup', 12, h.x, h.cy + 10);
    }, [a, b, ya, yb]);
    await gec(page, 300);
    expect((await motor(page)).puan).toMatchObject({ correct: 2, wrong: 0 });
});

test('tableti tutan başparmak bir öğenin üstünde, durduğu yerde biraz kayar: öteki parmağın seçtiği değişmez, aynı öğe de alınıp taşınır; tek parmakla uzun basış yine seçer', async ({ page }) => {
    await ac(page, { seviye: 2 });
    const d = await bak(page), S = [...d.ogeler].sort((a, b) => a.sira - b.sira), [fare, orta, koyun, fil] = S, olay = (L) => page.evaluate((K) => { for (const [tur, id, x, y] of K) { const e = tur === 'down' ? document.elementFromPoint(x, y) : document.querySelector('.si-kap'); e.dispatchEvent(new PointerEvent('pointer' + tur, { pointerId: id, pointerType: 'touch', isPrimary: id === 21, bubbles: true, cancelable: true, clientX: x, clientY: y, button: tur === 'move' ? -1 : 0 })); } }, L);
    const secili = async () => (await bak(page)).secili, dokun = async (x, y) => { await olay([['down', 22, x, y]]); await gec(page, 70); await olay([['up', 22, x, y]]); await gec(page, 100); };
    const [fx, fy] = [fil.x + 16, fil.y + 8];                                                              // başparmak filin üstünde durur, 18 px kayar
    await altinda(page, fil); await altinda(page, fare);
    await olay([['down', 21, fil.x, fil.y]]); await gec(page, 700); await olay([['move', 21, fx, fy]]); await gec(page, 200);
    await dokun(fare.x, fare.y);
    expect(await secili(), 'öteki parmak fareyi seçti').toBe(fare.i);
    await olay([['up', 21, fx, fy]]); await gec(page, 100);
    expect.soft(await secili(), 'önceden kaymış başparmak kalkınca seçim değişmez').toBe(fare.i);
    await altinda(page, fil); await altinda(page, koyun);
    await olay([['down', 21, fil.x, fil.y]]); await gec(page, 700);
    await dokun(koyun.x, koyun.y);
    await olay([['move', 21, fx, fy]]); await gec(page, 100);
    expect.soft(await secili(), 'öğe seçiliyken kayan başparmak seçimi silmez').toBe(koyun.i);
    await olay([['up', 21, fx, fy]]); await gec(page, 100);
    expect.soft(await secili(), 'kalkınca da değiştirmez').toBe(koyun.i);
    await altinda(page, fil);
    await olay([['down', 21, fil.x, fil.y]]); await gec(page, 700); await olay([['move', 21, fx, fy]]); await gec(page, 100);
    expect.soft(await secili(), 'koyun seçildikten sonra konan başparmak da silmez').toBe(koyun.i);
    await dokun(d.yerler[2].x, d.yerler[2].cy); await gec(page, 200); await olay([['up', 21, fx, fy]]); await gec(page, 100);
    expect((await motor(page)).puan).toMatchObject({ correct: 1, wrong: 0 }); expect(await secili()).toBe(null);
    await altinda(page, fil);
    await olay([['down', 21, fil.x - 12, fil.y]]); await gec(page, 900);                                   // ikisi de filin üstünde: öteki parmak onu alıp götürür
    const h = d.yerler[3];
    await olay([['down', 22, fil.x + 12, fil.y], ['move', 22, (fil.x + h.x) / 2, (fil.y + h.cy) / 2], ['move', 22, h.x, h.cy], ['up', 22, h.x, h.cy]]); await gec(page, 300);
    await olay([['up', 21, fil.x - 12, fil.y]]); await gec(page, 100);
    expect((await motor(page)).puan).toMatchObject({ correct: 2, wrong: 0 }); expect(await secili()).toBe(null);
    await altinda(page, fare);
    await olay([['down', 21, fare.x, fare.y]]); await gec(page, 900); await olay([['up', 21, fare.x, fare.y]]); await gec(page, 100);
    expect(await secili(), 'yavaş basan küçük çocuk da seçer').toBe(fare.i);
    await olay([['down', 24, orta.x, orta.y], ['move', 24, orta.x + 40, orta.y - 6]]);                     // başka öğeyi gerçekten taşımaya başlayan çocuk seçimden vazgeçmiştir
    expect(await secili()).toBe(null);
    await olay([['up', 24, orta.x + 40, orta.y - 6]]);
});

test('bayrak direği ve kalem gövdesi lekesiz boyanır; altın top, kaide, bilezik ve ahşap uç kendi renginde kalır', async ({ page }) => {
    await ac(page, { seviye: 3 });
    await expect.poll(async () => (await bak(page)).resim, 'resim indi').toBe(true);
    // sütunlar enin payı, satırlar 400 satırlık kaynak karenin payı: baştan ya da dipten sayılır (oyun ortasını uzatır)
    for (const [ad, en, boy, sutun, bas, dip, altin] of [['bayrak', 173, 403, [0.24, 0.27, 0.29], 0.1, 0.07, [[0.27, 0.05], [0.25, -0.03]]], ['kalem', 90, 402, [0.12, 0.5, 0.72, 0.86, 0.92], 0.235, 0.135, [[0.5, 0.16], [0.6, -0.09], [0.5, -0.04]]]]) {
        for (let k = 0; k < 80 && (await bak(page)).alt !== ad; k++) await page.evaluate(() => GameEngine.startGame(GameEngine.getCurrentGame(), 3));
        expect((await bak(page)).alt).toBe(ad);
        const L = await page.evaluate(([w0, h0, X, b, d, A]) => [...document.querySelectorAll('.si-oge')].map((e) => {
            const c = e.querySelector('canvas'), W = c.width, H = c.height, k = W / w0, a = c.getContext('2d').getImageData(0, 0, W, H).data, p = (x, y) => { const i = 4 * (Math.floor(y) * W + Math.floor(x * W)); return [a[i], a[i + 1], a[i + 2]]; };
            const boya = [[239, 90, 73], [47, 165, 143], [139, 99, 214], [59, 143, 224]][e.dataset.oge % 4], ayni = (q) => (q[0] * boya[0] + q[1] * boya[1] + q[2] * boya[2]) / Math.hypot(...q) / Math.hypot(...boya);
            let en_ = 1; for (const x of X) for (let y = Math.ceil(b * h0 * k); y < H - d * h0 * k; y++) en_ = Math.min(en_, ayni(p(x, y)));
            return { en: +en_.toFixed(4), altin: A.map(([x, y]) => { const q = p(x, y > 0 ? y * h0 * k : H + y * h0 * k); return q[0] - q[2]; }) };
        }), [en, boy, sutun, bas, dip, altin]);
        expect(L).toHaveLength(4);
        for (const o of L) { expect(o.en, ad + ' gövdesi baştan dibe tek renk ' + JSON.stringify(L)).toBeGreaterThan(0.99); for (const s of o.altin) expect(s, ad + ' süsü boyanmaz ' + JSON.stringify(L)).toBeGreaterThan(30); }
    }
});

test('kısa ve dik ekran: oturan öğenin adı yönergeyi örtmez, yanlış yere konan büyük öğe ekrandan taşmaz', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 454 });
    await ac(page);
    const kutu = (s) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; }, s);
    for (const s of [6, 1]) {                                          // davul (en geniş nesne): 6. bölümde büyükten küçüğe, en küçük yer sağ kenarda; 1. bölümde küçükten büyüğe, sol kenarda
        for (let k = 0; k < 80 && (k === 0 || (await bak(page)).alt !== 'davul'); k++) await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b), s);
        await gec(page, 1100);
        const e = await bak(page), dev = e.ogeler.reduce((a, o) => (o.bh > a.bh ? o : a));
        expect([e.alt, dev.sira]).toEqual(['davul', s === 6 ? 0 : e.n - 1]);
        await surukle(page, dev, e.n - 1 - dev.sira);                  // yanlış yerde dururken: gittiği yer oyundan, eni resminden okunur (yoldaki hâli ölçülmez)
        const q = await page.evaluate((i) => { const o = Siralama.durum().ogeler[i], y = document.querySelector(`.si-oge[data-oge="${i}"] canvas`).offsetWidth / 2; return { evde: o.evde, sol: o.x - y, sag: o.x + y }; }, dev.i);
        expect(q.evde, 'hâlâ yanlış yerde').toBe(false); expect(q.sag, 'sağdan taşmaz').toBeLessThanOrEqual(320); expect(q.sol, 'soldan taşmaz').toBeGreaterThanOrEqual(0);
        await gec(page, 1500);
    }
    await page.evaluate(() => GameEngine.startGame(GameEngine.getCurrentGame(), 1)); await gec(page, 1100);
    for (const o of kalanlar(await bak(page))) {
        await surukle(page, o, o.sira);
        await expect(page.locator('.si-ad')).toHaveClass(/acik/);
        const a = await kutu('.si-ad'), k = await kutu('.si-kart');
        expect(Math.min(a.r, k.r) - Math.max(a.x, k.x) > 1 && Math.min(a.b, k.b) - Math.max(a.y, k.y) > 1, 'ad kartı örtmez ' + JSON.stringify([a, k])).toBe(false);
    }
});

test('uzun basış menü açmaz; önce boş yere dokunan çocuğa öğeler zıplar', async ({ page }) => {
    await ac(page);
    expect(await page.evaluate(() => [...document.querySelectorAll('.si-oge, .si-yer, .si-kart')].map((e) => e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))), 'menü engellenir').not.toContain(true);
    const y = (await bak(page)).yerler[1];
    await page.mouse.click(y.x, y.cy);
    await expect(page.locator('.si-ogeler')).toHaveClass(/bak/);
    expect((await motor(page)).puan).toMatchObject({ correct: 0, wrong: 0 });
});

test('sekme gizlenince ve ekran dönünce taşınan öğe yerine döner, oyun sürer', async ({ page }) => {
    await ac(page);
    const o = (await bak(page)).ogeler[0];
    await page.mouse.move(o.x, o.y); await page.mouse.down(); await page.mouse.move(o.x - 90, o.y - 40);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    expect((await bak(page)).ogeler.every((p) => p.evde)).toBe(true);
    await page.mouse.up();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await surukle(page, o, o.sira);
    await page.setViewportSize({ width: 390, height: 780 });
    await expect(page.locator('.si-kap')).toHaveClass(/dik/);
    await gec(page, 300);
    expect((await bak(page)).bos, 'oturan öğe ekran dönünce de yerinde').toBe(2);
    await turuBitir(page);
    await page.setViewportSize({ width: 844, height: 390 });                    // geçiş sürerken döner
    await sonrakiTur(page, 1);
    await turuBitir(page);
});

test('olay bölümü: ilk resim yerinde gelir, bitince olay okunur; adımlar tek yönlüdür', async ({ page }) => {
    await page.addInitScript(() => {
        window.__s = [];
        const sahte = { getVoices: () => [{ lang: 'tr-TR', localService: true, name: 'deneme' }], speak: (u) => window.__s.push(u.text), cancel() {}, addEventListener() {} };
        Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => sahte });
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    await ac(page, { seviye: 5 });
    const d = await bak(page);
    expect([d.tur, d.n, d.bos, d.ogeler.find((o) => o.sira === 0).yer]).toEqual(['olay', 3, 2, 0]);
    await turuBitir(page); await gec(page, 700);
    expect(await page.evaluate(() => window.__s.at(-1))).toBe(await page.evaluate((a) => SiralamaMotor.OLAY[a].soz, d.alt));
    await sonrakiTur(page, 1);
    expect((await bak(page)).bos, 'sonraki olaylarda hepsini çocuk dizer').toBe(3);
});

test('resimler inmezse düz şekille oynanır, aynı resim durmadan istenmez', async ({ page }) => {
    let istek = 0;
    await page.route(/assets\/images\/oyun\/.*\.webp/, (r) => { istek++; return r.abort(); });
    await ac(page, { seviye: 2 });
    await expect(page.locator('.si-oge canvas.duz')).toHaveCount(4);
    await turuBitir(page);
    await sonrakiTur(page, 1);
    await turuBitir(page);
    expect(istek).toBeLessThan(30);
    expect(await page.evaluate(() => { const c = document.querySelector('.si-oge canvas'), x = c.getContext('2d').getImageData(c.width / 2, c.height * 0.2, 1, 1).data; return x[3]; }), 'öğe düz renkle çizildi').toBe(255);
});

test('sesli yönerge: her turda bir kez okunur, düğme yeniden okur; ses listesi geç gelince kart boyu değişmez; ses yoksa düğme gizlidir', async ({ page }) => {
    await page.addInitScript(() => {
        window.__s = []; window.__sesYok = true; const D = [];
        const sahte = { getVoices: () => (window.__sesYok ? [] : [{ lang: 'tr-TR', localService: true, name: 'deneme' }]), speak: (u) => window.__s.push(u.text), cancel() {}, addEventListener(ad, f) { D.push(f); } };
        window.__sesGel = () => { window.__sesYok = false; D.forEach((f) => f()); };
        Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => sahte });
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    await ac(page);
    await expect(page.locator('.si-oku')).toBeHidden();
    const kart = () => page.evaluate(() => { const r = document.querySelector('.si-kart').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); }), once = await kart();
    await page.evaluate(() => window.__sesGel());
    await expect(page.locator('.si-oku')).toBeVisible();
    expect(await kart()).toBe(once);
    expect(await page.evaluate(() => window.__s)).toEqual([]);
    await gec(page, 600);
    expect(await page.evaluate(() => window.__s), 'ses geç gelse de ilk yönerge kendiliğinden okunur').toEqual([expect.stringMatching(/ küçükten büyüğe diz\.$/)]);
    await page.locator('.si-oku').click(); await gec(page, 3000);
    expect(await page.evaluate(() => window.__s), 'düğme yeniden okur').toHaveLength(2);
    await page.evaluate(() => { window.__s.length = 0; GameEngine.startGame(GameEngine.getCurrentGame(), 4); }); await gec(page, 1100);
    expect(await page.evaluate(() => window.__s)).toEqual(['Sayıları küçükten büyüğe diz.']);
    const o = (await bak(page)).ogeler[0]; await surukle(page, o, o.sira);
    expect(await page.evaluate(() => window.__s.at(-1))).toMatch(/^(Bir|İki|Üç|Dört|Beş)!$/);
});

test('gösteren el ilk turda kendiliğinden, sonra boşta kalınca çıkar; dokununca kaybolur', async ({ page }) => {
    await ac(page);
    const el = page.locator('.si-el');                    // boyu sıfırdır (çocukları taşar): görünürlük 'hidden' özniteliğinden okunur
    await expect(el).not.toHaveAttribute('hidden');
    const o = (await bak(page)).ogeler[0];
    await page.mouse.click(o.x, o.y); await gec(page, 60);
    await expect(el).toHaveAttribute('hidden');
    await gec(page, 600); await page.mouse.click(o.x, o.y); await gec(page, 9200);
    await expect(el).not.toHaveAttribute('hidden');
});

for (const [en, boy] of [[1366, 768], [1366, 625], [1920, 945], [2560, 1300], [1024, 768], [768, 1024], [390, 780], [360, 640], [320, 568], [320, 454], [844, 390], [568, 320]]) {
    test(`yerleşim ${en}x${boy}: altı bölümde her öğe ve yer ekranda, iri ve üst üste binmeden`, async ({ page }) => {
        test.setTimeout(120000);                                    // ekran kartsız WebKit 2560 pikselde yavaş boyar
        await page.setViewportSize({ width: en, height: boy });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await ac(page);
        const enAz = en < 350 || boy < 350 ? 56 : 64;
        for (let s = 1; s <= 6; s++) for (let t = 0; t < 2; t++) {           // her bölüm iki ayrı rastgele turla
            await page.evaluate((k) => GameEngine.startGame(GameEngine.getCurrentGame(), k), s); await gec(page, 1100);
            const o = await page.evaluate(() => {
                const q = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height, ad: e.className }; }, hepsi = (s_) => [...document.querySelectorAll(s_)].map(q);
                const a = document.querySelector('#game-area'), d = Siralama.durum();
                return { tur: d.tur, kap: q(document.querySelector('.si-kap')), P: hepsi('.si-oge:not(.oturdu)'), O: hepsi('.si-yer'), L: hepsi('.si-levha'), kart: q(document.querySelector('.si-kart')), ic: hepsi('.si-kart > *').filter((e) => e.w && e.h), harf: Math.min(...[...document.querySelectorAll('.si-yazi, .si-ornek b, .si-oge .si-rakam')].map((e) => parseFloat(getComputedStyle(e).fontSize))), ornek: document.querySelector('.si-ornek').clientHeight / document.querySelector('.si-kart').clientHeight, kayma: a.scrollHeight - a.clientHeight, yan: document.documentElement.scrollWidth - innerWidth, boylar: d.ogeler.map((e) => e.bh) };
            });
            const ic = (a, b, p) => a.x >= b.x - p && a.y >= b.y - p && a.r <= b.r + p && a.b <= b.b + p, bin = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1, ne = `${en}x${boy} ${s}. bölüm`;
            for (const p of [...o.P, ...o.O]) { expect(ic(p, o.kap, 1), ne + ' ekranda: ' + JSON.stringify(p)).toBe(true); expect(Math.min(p.w, p.h), ne + ' dokunma yeri').toBeGreaterThanOrEqual(enAz - 0.5); expect(bin(p, o.kart), ne + ' kart örtmez').toBe(false); }
            for (const H of [o.P, o.O, o.L]) for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) expect(bin(H[i], H[j]), ne + ' binme ' + H[i].ad).toBe(false);
            for (const p of o.P) for (const y of o.O) expect(bin(p, y), ne + ' tepsi ile yol ayrı').toBe(false);
            expect(Math.min(...o.boylar), ne + ' en küçük öğe').toBeGreaterThanOrEqual(boy < 350 || en < 350 ? 34 : 44);
            expect(ic(o.kart, o.kap, 5), ne + ' kart ekranda').toBe(true);
            for (const e of o.ic) expect(ic(e, o.kart, 0.5), ne + ' kartta: ' + JSON.stringify([e, o.kart])).toBe(true);
            expect(o.harf, ne + ' en küçük yazı').toBeGreaterThanOrEqual(14); expect(o.ornek, ne + ' karttaki örnek görünür').toBeGreaterThan(0.14);
            expect(Math.max(o.kayma, o.yan), ne + ' kaydırma yok').toBeLessThanOrEqual(0);
        }
    });
}
