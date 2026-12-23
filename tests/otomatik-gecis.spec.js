/* ============================================
   Bölüm arası otomatik geçiş (sahibi isteği, 22 Ara 2026): "Sonraki / Tekrar / Oyunlar" ekranı yalnız oyun TAMAMEN
   bitince çıkar; ara seviyede hiçbir oyun düğme beklemez, sıradaki bölüm kendiliğinden başlar.
     1. Hub oyunları (js/engine.js onComplete): çok seviyeli her modül tek tek — 1. seviye biter → pencere yok, 2. seviye;
        son seviye biter → pencere (yalnız "Tekrar Oyna" + "Oyunlar").
     2. Kendi bölüm akışı olan iframe oyunları (games/<slug>/): aynı kural, oyunun kendi bitiş koduyla.
   Başarısız bölümün "Bir Daha Dene" ekranları kapsam dışı (bölüm bitmedi).
   Çalıştırma: npm run test:gecis
   ============================================ */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const { solo, online } = getActiveSlugs();

// Seviyesi olan ve GameEngine.onComplete kullanan hub modülleri (Klavye Kâşifi, On Parmak ve Yapboz kendi akışıyla geçer)
const COK_SEVIYELI = ['harf-tanima', 'donanim-dagi', 'hece-birlestirme', 'sayi-sayma', 'matematik', 'desen', 'hafiza-kartlari',
    'sekil-bulmaca', 'siralama', 'jigsaw', 'labirent-dunyasi', 'renk-eslestirme', 'sayilarla-boyama', 'kod-macerasi',
    'lego-macerasi', 'lego-world', 'zipla-topla', 'penalti', 'balon-labirenti', 'space-waves'];

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, [...solo, ...online.map((id) => 'mp:' + id)]);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await use(context);
    },
    hatalar: async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push(e.stack || String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push(m.text()); });
        await use(h);
        expect.soft(h, 'JS hatası / console.error').toEqual([]);
    },
});

const pencere = (page) => page.locator('#level-complete');
const motor = (page) => page.evaluate(() => ({ seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState() }));

async function hubOyunu(page, slug) {
    await page.goto(`/?oyun=${slug}`);
    await expect(page.locator('body')).toHaveAttribute('data-active-game', slug);
    await expect(page.locator('#game-area .game-loading')).toHaveCount(0, { timeout: 20000 });
    await expect.poll(async () => (await motor(page)).durum).toBe('PLAYING');
}

// CI'da ekran kartı yok: 3B oyunlar yazılımla çizilir, süre piksel sayısıyla büyür → küçük pencere + geniş süre.
const agir3B = async (page) => { test.setTimeout(180000); await page.setViewportSize({ width: 640, height: 400 }); };

test.describe('1) Hub oyunları (js/engine.js)', () => {
    for (const slug of COK_SEVIYELI) {
        test(`${slug}: ara seviyede pencere yok, sıradaki seviye kendi başlar; son seviyede pencere açılır`, async ({ page, hatalar }) => {
            test.setTimeout(60000);
            await hubOyunu(page, slug);
            const son = await page.evaluate(() => GameEngine.getCurrentGame().levels.length);
            expect(son).toBeGreaterThan(1);
            // Pencere bir an bile açılmasın: açılış öznitelik değişimiyle izlenir
            await page.evaluate(() => {
                window.__acildi = 0;
                new MutationObserver(() => { if (document.getElementById('level-complete').open) window.__acildi++; })
                    .observe(document.getElementById('level-complete'), { attributes: true });
                GameEngine.onComplete(2);
            });
            await expect(page.locator('#app-toast')).toHaveText('Harika! 2. seviye geliyor');
            await expect.poll(async () => (await motor(page)).seviye, { timeout: 8000 }).toBe(2);
            expect((await motor(page)).durum).toBe('PLAYING');
            expect(await page.evaluate(() => window.__acildi), 'ara seviyede pencere açılmadı').toBe(0);
            await expect(page.locator('#game-area > *').first()).toBeAttached();
            expect(await page.evaluate((s) => Progress.getLevelStars(GameEngine.getCurrentGame().id, s), 1), '1. seviye kaydı').toBe(2);

            await page.evaluate((s) => { GameEngine.startGame(GameEngine.getCurrentGame(), s); GameEngine.onComplete(3); }, son);
            await expect(pencere(page)).toBeVisible();
            await expect(pencere(page).locator('button')).toHaveText(['Tekrar Oyna', 'Oyunlar']);
            await page.waitForTimeout(2500);
            await expect(pencere(page), 'son seviyede kendiliğinden kapanmaz').toBeVisible();
            expect(hatalar).toEqual([]);
        });
    }

    test('listenin dışında kalan çok seviyeli modül yok (yeni oyun buraya eklenir)', async ({ page }) => {
        const fs = require('fs');
        const path = require('path');
        const dizin = path.resolve(__dirname, '..', 'js', 'games');
        const kullanan = solo.filter((s) => {
            const f = path.join(dizin, s + '.js');
            return fs.existsSync(f) && /onComplete\b/.test(fs.readFileSync(f, 'utf8'));
        });
        const TEK_YA_DA_KENDI = ['emoji-yapici', 'satranc', 'klavye-kasifi', 'on-parmak'];
        expect(kullanan.filter((s) => !COK_SEVIYELI.includes(s) && !TEK_YA_DA_KENDI.includes(s))).toEqual([]);
        await page.close();
    });

    for (const an of [{ ad: 'kutlamadan önce', ms: 100 }, { ad: 'geçiş beklerken', ms: 900 }]) {
        test(`${an.ad} hub'a dönülürse oyun geri açılmaz`, async ({ page, hatalar }) => {
            await hubOyunu(page, 'sayi-sayma');
            await page.evaluate(() => GameEngine.onComplete(3));
            await page.waitForTimeout(an.ms);
            await page.locator('#game-home').click();
            await expect(page.locator('#hub')).toBeVisible();
            await page.waitForTimeout(2600);
            await expect(page.locator('#game-container')).toBeHidden();
            await expect(pencere(page)).toBeHidden();
            await expect(page.locator('body')).not.toHaveAttribute('data-active-game', 'sayi-sayma');
            expect(hatalar).toEqual([]);
        });
    }

    test('oyun bitti → "Tekrar Oyna" baştan (1. seviye) başlatır', async ({ page, hatalar }) => {
        await hubOyunu(page, 'sayi-sayma');
        await page.evaluate(() => { const g = GameEngine.getCurrentGame(); GameEngine.startGame(g, g.levels.length); GameEngine.onComplete(3); });
        await expect(pencere(page)).toBeVisible();
        await page.locator('#btn-replay').click();
        await expect(pencere(page)).toBeHidden();
        expect(await motor(page)).toEqual({ seviye: 1, durum: 'PLAYING' });
        expect(hatalar).toEqual([]);
    });

    test('Labirent Dünyası: kendiliğinden gelen labirentte yönerge okunur, "Başla" beklenmez', async ({ page, hatalar }) => {
        await agir3B(page);
        await hubOyunu(page, 'labirent-dunyasi');
        const ld = page.locator('.ld');
        await expect(ld).toHaveAttribute('data-durum', 'tanitim', { timeout: 60000 });
        await page.waitForTimeout(7000);
        await expect(ld, 'çocuğun kendi açtığı ilk labirent "Başla"yı bekler').toHaveAttribute('data-durum', 'tanitim');
        await page.evaluate(() => GameEngine.onComplete(3));
        await expect(ld).toHaveAttribute('data-seviye', '2', { timeout: 20000 });
        await expect(ld).toHaveAttribute('data-durum', /^(tanitim|oyun)$/, { timeout: 60000 });
        await expect(ld, '"Başla"ya basılmadan başlar').toHaveAttribute('data-durum', 'oyun', { timeout: 30000 });
        await expect(page.locator('.ld-kart')).toHaveCount(0);
        expect(hatalar).toEqual([]);
    });
});

test.describe('2) Kendi bölüm akışı olan iframe oyunları', () => {
    const ac = async (page, slug) => { await page.goto(`/games/${slug}/`); await page.waitForLoadState('load'); };
    /* global G:writable, LEVELS, SCENES, startLevel, endLevel, startCase, finishCase, winWord, loseWord, state, ST, stageIndex, startChapter, setupRoom, roomClear, TOTAL_STAGES, save, BOLUMLER, menuye */

    test('labirent-avcisi: bölüm biter → sıradaki; son bölümde pencere; menüye dönülürse geçiş olmaz', async ({ page, hatalar }) => {
        await ac(page, 'labirent-avcisi');
        await page.evaluate(() => { startLevel(0); endLevel(); });
        await expect(page.locator('#toast.show')).toContainText('Sıradaki: 2. bölüm');
        await expect.poll(() => page.evaluate(() => G.no)).toBe(1);
        await expect(page.locator('#endVeil')).not.toHaveClass(/show/);
        await page.evaluate(() => { endLevel(); menuye(); });
        await page.waitForTimeout(2600);
        expect(await page.evaluate(() => G.state), 'menüde kalır').toBe('menu');
        await page.evaluate(() => { startLevel(BOLUMLER.length - 1); endLevel(); });
        await expect(page.locator('#endVeil')).toHaveClass(/show/);
        expect(hatalar).toEqual([]);
    });

    test('fizik-firlatma: bölüm biter → sıradaki; son bölümde pencere; menüye dönülürse geçiş olmaz', async ({ page, hatalar }) => {
        await ac(page, 'fizik-firlatma');
        await page.evaluate(() => { startLevel(0); G.ammo = 1; endLevel(true); });
        await expect(page.locator('.edu-toast.show')).toContainText('Sıradaki: 2. bölüm');
        await expect.poll(() => page.evaluate(() => G.lvlIdx)).toBe(1);
        await expect(page.locator('#endVeil')).not.toHaveClass(/show/);
        expect(await page.evaluate(() => G.state)).toBe('earn');

        await page.evaluate(() => { document.querySelectorAll('.veil').forEach((v) => v.classList.remove('show')); G.ammo = 1; endLevel(true); });   // açık soru penceresi düğmeyi örtmesin
        await page.locator('#bQuitTop').click();
        await page.waitForTimeout(2600);
        expect(await page.evaluate(() => G.state), 'menüde kalır').toBe('menu');

        await page.evaluate(() => { startLevel(LEVELS.length - 1); G.ammo = 1; endLevel(true); });
        await expect(page.locator('#endVeil')).toHaveClass(/show/);
        await page.locator('#endMenu').click();
        await page.evaluate(() => { startLevel(0); G.starsGot = 0; endLevel(false); });
        await expect(page.locator('#endVeil'), 'yıldızsız (geçilemeyen) bölüm: tekrar ekranı').toHaveClass(/show/);
        expect(hatalar).toEqual([]);
    });

    test('bilim-dedektifi: vaka kapanır → sıradaki vaka; son vakada sonuç ekranı', async ({ page, hatalar }) => {
        await ac(page, 'bilim-dedektifi');
        await page.evaluate(() => { startCase(SCENES[0]); finishCase(); });
        await expect(page.locator('.edu-toast.show')).toContainText('Vaka kapandı!');
        await expect(page.locator('#screen-result')).not.toHaveClass(/show/);
        await expect.poll(() => page.evaluate(() => SCENES.indexOf(G.scene))).toBe(1);
        expect(await page.evaluate(() => G.state)).toBe('playing');
        await page.evaluate(() => { startCase(SCENES[SCENES.length - 1]); finishCase(); });
        await expect(page.locator('#screen-result')).toHaveClass(/show/);
        await page.locator('#bAgain').click();
        expect(await page.evaluate(() => SCENES.indexOf(G.scene)), 'tekrar: baştan').toBe(0);
        expect(hatalar).toEqual([]);
    });

    test('kelime-kurtarma: kelime bulununca da bulunamayınca da sıradaki kelime kendi gelir; doğru kelime gösterilir', async ({ page, hatalar }) => {
        await ac(page, 'kelime-kurtarma');
        await page.locator('#bPlay').click();
        const ilk = await page.evaluate(() => { const w = G.word.w; winWord(); return w; });
        await expect(page.locator('.edu-toast.show')).toContainText(ilk);
        await expect.poll(() => page.evaluate(() => G.state)).toBe('playing');
        const ikinci = await page.evaluate(() => G.word.w);
        expect(ikinci).not.toBe(ilk);
        await page.evaluate(() => { G.balloons = 0; loseWord(); });
        await expect(page.locator('.edu-toast.show')).toContainText(`Kelime ${ikinci} idi`);
        expect((await page.locator('#wordRow .slot').allTextContents()).join('').trim()).toBe(ikinci.replace(/ /g, ''));
        await expect.poll(() => page.evaluate(() => G.state), { timeout: 8000 }).toBe('playing');
        expect(await page.evaluate(() => G.word.w)).not.toBe(ikinci);
        await expect(page.locator('#screen-game')).toHaveClass(/show/);
        expect(hatalar).toEqual([]);
    });

    test('obur-delik: yıldızla biten bölüm → sıradaki; son bölümde ve yıldızsız bitişte sonuç ekranı', async ({ page, hatalar }) => {
        await agir3B(page);
        await ac(page, 'obur-delik');
        const surdur = (no, oto) => page.evaluate(([n, o]) => { __ob.oyna(n); __ob.oto(o); for (let i = 0; i < 40 && __ob.durum().durum !== 'sonuc'; i++) { __ob.hizlandir(10); __ob.dongu(400); } return __ob.durum(); }, [no, oto]);
        expect((await surdur(0, true)).durum).toBe('sonuc');
        await expect(page.locator('#sonuc')).toBeHidden();
        await expect(page.locator('#toast')).toContainText('Sıradaki: 2. bölüm');
        await expect.poll(() => page.evaluate(() => __ob.durum().bolum), { timeout: 8000 }).toBe(1);
        expect(['geri', 'oyun']).toContain(await page.evaluate(() => __ob.durum().durum));
        await expect(page.locator('#sonuc')).toBeHidden();

        await surdur(0, false);                                            // delik hiç kıpırdamaz: yıldız yok
        await expect(page.locator('#sonuc')).toBeVisible();
        await expect(page.locator('#sonuc button')).toHaveText(['Tekrar', 'Bölümler']);
        expect(hatalar).toEqual([]);
    });

    test('ritim-kosusu: bölüm biter → sıradaki bölüm; son bölümde sonuç ekranı', async ({ page, hatalar }) => {
        await ac(page, 'ritim-kosusu');
        const bitir = (id) => page.evaluate((i) => { __rk.play(i); __rk.G.st.x = __rk.G.L.bitis + 0.1; }, id);
        const [ilk, ikinci, son] = await page.evaluate(() => [0, 1, RKLevels.bolumler.length - 1].map((i) => RKLevels.bolumler[i].id));
        await bitir(ilk);
        await expect(page.locator('#toast')).toContainText('Sıradaki:', { timeout: 8000 });
        await expect(page.locator('#sonuc')).toBeHidden();
        await expect.poll(() => page.evaluate(() => __rk.G.data.id), { timeout: 8000 }).toBe(ikinci);
        await bitir(son);
        await expect(page.locator('#sonuc')).toBeVisible();
        await expect(page.locator('#sonuc-dugmeler button', { hasText: 'Sonraki' })).toHaveCount(0);
        expect(hatalar).toEqual([]);
    });

    test('zindan-okcusu: oda → oda, bölüm → bölüm kendiliğinden (altın korunur); yalnız son bölümde pencere', async ({ page, hatalar }) => {
        await ac(page, 'zindan-okcusu');
        await page.evaluate(() => { startChapter(0); roomClear(); });
        await expect(page.locator('#gecisYazi')).toHaveText(/^ODA 1\/5 TEMİZLENDİ/);
        await expect.poll(() => page.evaluate(() => stageIndex)).toBe(1);
        expect(await page.evaluate(() => state === ST.PLAYING)).toBe(true);

        const altin = await page.evaluate(() => { const a = save.gold; setupRoom(4); roomClear(); return a; });
        await expect(page.locator('#gecisYazi')).toHaveText(/^BÖLÜM 1 TAMAMLANDI! \+\d+ altın · Yeni ekipman: /);
        expect(await page.evaluate(() => save.gold), 'bölüm altını kaydedildi').toBeGreaterThan(altin);
        await expect(page.locator('#stageclear')).not.toHaveClass(/show/);
        await expect.poll(() => page.evaluate(() => stageIndex), { timeout: 8000 }).toBe(5);
        expect(await page.evaluate(() => state === ST.PLAYING)).toBe(true);

        await page.evaluate(() => { setupRoom(TOTAL_STAGES - 1); roomClear(); });
        await expect(page.locator('#stageclear')).toHaveClass(/show/);
        await expect(page.locator('#scNext')).toHaveText('Tüm Bölümler Bitti — Üsse Dön');
        expect(hatalar).toEqual([]);
    });
});
