/* ============================================
   Altın Avı testleri — "tıklayarak geç" istismarına karşı ceza + oyun hataları.
   --------------------------------------------
   Sınıfta çocuklar soruyu okumadan hep aynı yere basıyordu: yanlışın bedeli yoktu (yanlış ekranı tek
   tıkla geçiliyordu), doğru cevap %64 B'ydi ve şıklar hep aynı sırada çıkıyordu. Bu dosya o davranışı
   kilitler; ayrıca sunucu saati, final sıralaması ve erişilebilirlik hatalarını.

   Canlı RTDB'ye DOKUNULMAZ: gstatic engellenir, tests/helpers/fake-rtdb.js sahte veritabanı kurar
   (window.__rtdb ile başka oyuncu taklit edilir). Zaman page.clock ile DURDURULUR ve elle ilerletilir
   (tick) → kilit süreleri gerçek zamana bağlı titremez.
   Çalıştırma: npm run test:altin-avi (PORT=8765 ile başka port).
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');

const { solo, online } = getActiveSlugs();
const allLockKeys = [...solo, ...online.map((id) => 'mp:' + id)];

const ROOMS = 'rooms/altin-avi/';
const READ_MS = 3100;          // okuma kilidi üst sınırı (3000 ms) + pay
const WRONG_LOCK = [3000, 5000, 8000];   // art arda 1., 2., 3.+ yanlış → tıklanamayan bekleme
const PENALTY = 10;            // yanlışta altın cezası

const test = base.extend({
    serverOffset: [0, { option: true }],   // sunucu − istemci saati (ms); saat kayması testi
    context: async ({ context, serverOffset }, use) => {
        await seedGuest(context, allLockKeys);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        // Savunma derinliği: gstatic engeli bozulsa bile canlı RTDB'ye HİÇBİR istek gitmesin
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (route) => route.abort());
        await context.addInitScript(fakeFirebaseScript({ offset: serverOffset }));
        await use(context);
    },
    // Her testin sonunda: yakalanmamış JS hatası / console.error / canlı Firebase websocket'i yok
    errors: [async ({ page }, use) => {
        const pageErrors = [];
        const consoleErrors = [];
        const sockets = [];
        page.on('websocket', (ws) => sockets.push(ws.url()));
        page.on('pageerror', (err) => pageErrors.push(err.stack || String(err)));
        page.on('console', (msg) => {
            if (msg.type() !== 'error') return;
            const text = msg.text();
            if (/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(text)) return;
            consoleErrors.push(text);
        });
        await use();
        expect.soft(pageErrors, 'yakalanmamış JS hatası').toEqual([]);
        expect.soft(consoleErrors, 'console.error').toEqual([]);
        expect.soft(sockets, 'canlı Firebase websocket açılmamalı (sahte RTDB dışına çıkış)').toEqual([]);
    }, { auto: true }],
});

// Ekran kartsız WebKit'te uzun testler 20-27 sn sürüyor, yük binince 30 sn'yi aşıyordu. Oyunun süreleri sahte saatle ölçülür, bu sınıra bağlı değildir
test.describe.configure({ timeout: 90000 });

// ── Yardımcılar ──
// fastForward: zamanı ATLATIR, vadesi gelen zamanlayıcıları en çok bir kez tetikler. runFor her rAF karesini
// gerçek zamanda tek tek koşturur (3 sn ≈ 1 sn gerçek) → yavaş. Oyun süre sınırlarını Date.now() ile
// hesapladığı için (okuma kilidi, yanlış bekleme) atlama yeterlidir.
const tick = (page, ms) => page.clock.fastForward(ms);
const settle = (page) => tick(page, 60);   // rAF ile birleştirilen HUD/olay çizimleri

// Oda kurar (deep link → ad → Oda aç → [dalga sandığı kapalı] → Odayı kur), zamanı durdurur, oda kodunu döndürür.
async function openLobby(page, { steal = true, name = 'Deneme' } = {}) {
    await page.clock.install({ time: new Date('2026-01-01T09:00:00Z') });
    await page.goto('/?oyun=altin-avi');
    await page.locator('#aa-name-input').fill(name);
    await page.getByRole('button', { name: 'Oda aç', exact: true }).click();
    if (!steal) await page.getByRole('button', { name: 'Kapalı', exact: true }).click();
    await page.getByRole('button', { name: 'Odayı kur', exact: true }).click();
    await expect(page.locator('#aa-start-btn')).toBeVisible();
    const code = (await page.locator('#aa-code-value').textContent()).trim();
    await page.clock.pauseAt(new Date('2026-01-01T09:05:00Z'));
    return code;
}

const addBot = (page, code, id, name, gold) => page.evaluate(([c, i, n, g]) => {
    window.__rtdb.set('rooms/altin-avi/' + c + '/players/' + i,
        { id: i, name: n, gold: g, answered: 0, correct: 0, online: true, joinedAt: 1 });
}, [code, id, name, gold]);

async function startPlaying(page) {
    await settle(page);
    await page.locator('#aa-start-btn').click();
    await expect(page.locator('.aa-question-card')).toBeVisible();
}

// Benim oyuncu kimliğim (RTDB ağacından, ada göre)
const myId = (page, code, name = 'Deneme') => page.evaluate(([c, n]) => {
    const ps = window.__rtdb.get('rooms/altin-avi/' + c + '/players') || {};
    return Object.keys(ps).find((k) => ps[k].name === n);
}, [code, name]);

const dbGet = (page, path) => page.evaluate((p) => window.__rtdb.get(p), path);
const dbSet = (page, path, v) => page.evaluate(([p, x]) => window.__rtdb.set(p, x), [path, v]);
// Sunucu onaylarını beklet/bırak (gerçek SDK'da söz, yerel olaydan sonra çözülür)
const holdAcks = (page, on) => page.evaluate((v) => window.__rtdb.holdAcks(v), on);

// Ekrandaki sorunun doğru şıkkının EKRANDAKİ konumu (soru bankasından, metne göre)
const correctPos = (page) => page.evaluate(() => {
    const qText = document.querySelector('.aa-question-text').textContent;
    const q = window.ALTIN_AVI_QUESTIONS.find((x) => x.q === qText);
    const texts = [...document.querySelectorAll('.aa-option-btn .aa-opt-text')].map((e) => e.textContent);
    return texts.indexOf(q.options[q.correctIdx]);
});

async function answer(page, kind) {
    const c = await correctPos(page);
    await page.locator('.aa-option-btn').nth(kind === 'correct' ? c : (c + 1) % 4).click();
}

// Doğru cevaptan sonra: kasalar → ilkini aç → (çalma çıktıysa hedef seç) → devam
async function collectChest(page) {
    await tick(page, 1000);
    await page.locator('.aa-chest-box').first().click();
    await expect(page.locator('.aa-continue-btn, .aa-target-box').first()).toBeVisible();
    if (await page.locator('.aa-target-box').count()) {
        await page.locator('.aa-target-box').first().click();
        await expect(page.locator('.aa-continue-btn')).toBeVisible();
    }
    await page.locator('.aa-continue-btn').click();
}

// Sandık çekilişini zorlar: çekiliş tek Math.random() çağırır; 0,95 → havuzun son %10'u (dalga), 0,85 → 75 altın
const forceReward = (page, value) => page.evaluate((v) => {
    const orig = Math.random;
    Math.random = () => v;
    try { document.querySelector('.aa-chest-box').click(); } finally { Math.random = orig; }
}, value);
const forceLastBucket = (page) => forceReward(page, 0.95);

// ── Testler ──
test.describe('tıklayarak geçmeye karşı ceza', () => {
    test('şıklar her gösterimde karışır: doğru cevap dört konuma da dağılır', async ({ page }) => {
        test.setTimeout(90000);
        await openLobby(page);
        await startPlaying(page);
        const pos = [0, 0, 0, 0];
        const N = 60;   // ≈4 sn sahte zaman × 60 = 4 dk < 5 dk oyun süresi
        // Playwright tıklaması (kararlılık beklemesi) tur başına ~1,5 sn tutar → DOM üzerinden hızlı tıkla
        const clickCorrectAndChest = () => page.evaluate(() => {
            const qText = document.querySelector('.aa-question-text').textContent;
            const q = window.ALTIN_AVI_QUESTIONS.find((x) => x.q === qText);
            const texts = [...document.querySelectorAll('.aa-option-btn .aa-opt-text')].map((e) => e.textContent);
            const c = texts.indexOf(q.options[q.correctIdx]);
            document.querySelectorAll('.aa-option-btn')[c].click();
            return c;
        });
        const finishChest = () => page.evaluate(() => {
            document.querySelector('.aa-chest-box').click();
        }).then(() => settle(page)).then(() => page.evaluate(() => {
            const t = document.querySelector('.aa-target-box');
            if (t) t.click();
        })).then(() => settle(page)).then(() => page.evaluate(() => {
            const b = document.querySelector('.aa-continue-btn');
            if (b) b.click();
        }));
        for (let i = 0; i < N; i++) {
            await tick(page, READ_MS);
            pos[await clickCorrectAndChest()]++;
            await tick(page, 1000);
            await finishChest();
        }
        // Beklenen ≈15 (σ≈3,4). Eski hâl: B ≈ %64 (≈38), D = 0 → "hep aynı yere bas" işliyordu.
        for (let i = 0; i < 4; i++) {
            expect(pos[i], 'konum ' + 'ABCD'[i] + ' dağılımı ' + pos.join('/')).toBeGreaterThan(3);
            expect(pos[i], 'konum ' + 'ABCD'[i] + ' dağılımı ' + pos.join('/')).toBeLessThan(32);
        }
    });

    // Bekleme sınırı TAM: kilit süresinden 100 ms önce hâlâ ekranda, 100 ms sonra gitmiş olmalı
    // (fastForward tek atlayışla geçer; aralık geniş olsaydı 2600 ms'lik yanlış sabit de geçerdi).
    async function expectLockWindow(page, lockMs, msg) {
        const splash = page.locator('.aa-splash.wrong');
        await expect(splash).toBeVisible();
        await tick(page, lockMs - 100);
        await expect(splash, msg + ' — kilit dolmadan ekran geçilmemeli').toBeVisible();
        await tick(page, 200);
        await expect(splash, msg + ' — kilit dolunca geçilmeli').toBeHidden();
    }

    test('yanlış cevap tıklanarak geçilemez; süre art arda yanlışla 3→5→8 sn artar, doğruda sıfırlanır', async ({ page }) => {
        await openLobby(page);
        await startPlaying(page);

        // 1. yanlış: 3 sn. Splash'e defalarca tıkla → hâlâ orada.
        await tick(page, READ_MS);
        await answer(page, 'wrong');
        await expect(page.locator('.aa-splash.wrong')).toBeVisible();
        // Beklemeden 5 kez tıkla (eski hâlde ilk tıklama ekranı geçiyordu; sonrakiler beklemeye düşmesin)
        for (let i = 0; i < 5; i++) await page.evaluate(() => { const s = document.querySelector('.aa-splash'); if (s) s.click(); });
        await expectLockWindow(page, WRONG_LOCK[0], '1. yanlış');
        await expect(page.locator('.aa-question-card')).toBeVisible();

        // 2. art arda yanlış: 5 sn
        await tick(page, READ_MS);
        await answer(page, 'wrong');
        await expectLockWindow(page, WRONG_LOCK[1], '2. yanlış');

        // 3. art arda yanlış: 8 sn
        await tick(page, READ_MS);
        await answer(page, 'wrong');
        await expectLockWindow(page, WRONG_LOCK[2], '3. yanlış');

        // 4. art arda yanlış: basamak 8 sn'de KALIR (daha da uzamaz)
        await tick(page, READ_MS);
        await answer(page, 'wrong');
        await expectLockWindow(page, WRONG_LOCK[2], '4. yanlış (tavan)');

        // doğru cevap seriyi sıfırlar → sonraki yanlış yine 3 sn
        await tick(page, READ_MS);
        await answer(page, 'correct');
        await collectChest(page);
        await tick(page, READ_MS);
        await answer(page, 'wrong');
        await expectLockWindow(page, WRONG_LOCK[0], 'doğrudan sonra seri sıfırlanır');
    });

    test('yanlış cevap altın cezası getirir, altın 0\'ın altına inmez', async ({ page }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        const id = await myId(page, code);
        await dbSet(page, ROOMS + code + '/players/' + id + '/gold', 25);
        await settle(page);

        await tick(page, READ_MS);
        await answer(page, 'wrong');
        expect(await dbGet(page, ROOMS + code + '/players/' + id + '/gold')).toBe(25 - PENALTY);
        await settle(page);
        await expect(page.locator('.aa-splash-loss')).toHaveText('−' + PENALTY + ' altın');

        await tick(page, WRONG_LOCK[0] + 100);
        await dbSet(page, ROOMS + code + '/players/' + id + '/gold', 4);
        await settle(page);
        await tick(page, READ_MS);
        await answer(page, 'wrong');
        expect(await dbGet(page, ROOMS + code + '/players/' + id + '/gold')).toBe(0);
    });

    test('kendi cezam "dalga taşıdı" bildirimi tetiklemez (sunucu onayı gecikse de)', async ({ page }) => {
        // Gerçek SDK'da yerel olay + rAF ~16 ms'de gelir, transaction sözü sunucu onayından (50-500 ms) sonra çözülür.
        // HUD "altın düştü → dalga taşıdı" der; prevMyGold transaction İÇİNDE güncellenmezse yanlış alarm çıkar.
        const code = await openLobby(page);
        await startPlaying(page);
        const id = await myId(page, code);
        await dbSet(page, ROOMS + code + '/players/' + id + '/gold', 25);
        await settle(page);
        await holdAcks(page, true);

        await tick(page, READ_MS);
        await answer(page, 'wrong');
        await settle(page);          // rAF: HUD güncellenir, onay HENÜZ gelmedi
        expect(await dbGet(page, ROOMS + code + '/players/' + id + '/gold')).toBe(25 - PENALTY);
        await expect(page.locator('.aa-toast'), 'onay gelmeden HUD dalga sanmamalı').toHaveCount(0);
        await holdAcks(page, false);
        await settle(page);
        await expect(page.locator('.aa-toast')).toHaveCount(0);
    });

    test('okuma kilidi: süre dolmadan cevap yok (alt sınır), devreden tıklama sayılmaz, ikinci koruma da tutar', async ({ page }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        const id = await myId(page, code);
        const opts = page.locator('.aa-option-btn');

        // 1) devre dışı düğmeye tıklama → yok sayılır
        await page.evaluate(() => document.querySelector('.aa-option-btn').click());
        // 2) İKİNCİ KATMAN: düğme bir şekilde etkinleşse bile (kilit yalnız `disabled`e dayanmasın) onAnswer reddeder
        await page.evaluate(() => { const b = document.querySelector('.aa-option-btn'); b.disabled = false; b.click(); });
        await settle(page);
        await expect(page.locator('.aa-splash')).toHaveCount(0);
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).answered).toBe(0);

        // 3) ALT SINIR: temel bekleme (900 ms) dolmadan hâlâ kilitli
        await page.evaluate(() => document.querySelectorAll('.aa-option-btn').forEach((b) => { b.disabled = true; }));
        await tick(page, 800);
        await expect(opts.first(), '800 ms: okuma kilidi sürüyor').toBeDisabled();

        // 4) Okuma süresi dolunca cevap kabul edilir
        await tick(page, READ_MS);
        await answer(page, 'correct');
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).answered).toBe(1);
    });

    test('kilitliyken şıklara dokunmak sessiz kalmaz: ipucu "Önce oku" olur; kilit bitince "Şimdi seç!"', async ({ page }) => {
        await openLobby(page);
        await startPlaying(page);
        await expect(page.locator('.aa-read-hint')).toHaveText('Soruyu oku');
        await page.locator('.aa-read-shield').click();
        await expect(page.locator('.aa-read-wrap.nudge')).toHaveCount(1);
        await expect(page.locator('.aa-read-hint')).toHaveText('Önce oku');
        await tick(page, READ_MS);
        await expect(page.locator('.aa-read-hint')).toHaveText('Şimdi seç!');
        await expect(page.locator('.aa-read-shield')).toHaveCount(0);
    });
});

test.describe('dalga sandığı (kural kalır, odayı kuran kapatabilir)', () => {
    test('dalga sandığı açıkken seçilen sandaldan %20 gelir', async ({ page }) => {
        const code = await openLobby(page);
        await addBot(page, code, 'PBOT1', 'Bot Bir', 200);
        await startPlaying(page);
        const id = await myId(page, code);

        await tick(page, READ_MS);
        await answer(page, 'correct');
        await tick(page, 1000);
        await forceLastBucket(page);
        await expect(page.locator('.aa-target-grid')).toBeVisible();
        await page.locator('.aa-target-box').first().click();
        await expect(page.locator('.aa-chest-result')).toBeVisible();

        expect((await dbGet(page, ROOMS + code + '/players/PBOT1')).gold).toBe(160);
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).gold).toBe(40);
    });

    test('dalgada bitiş iki aşamanın arasına girerse altın yok olmaz (toplam korunur)', async ({ page }) => {
        // Çalma iki aşamalı: önce kurbanın altını düşür (commit), sonra kendi altınıma ekle. Arada oyun biterse
        // bitiş kapısı ikinci aşamayı engellerse kurban kaybeder, hırsız kazanamaz → altın buharlaşır.
        const code = await openLobby(page);
        await addBot(page, code, 'PBOT1', 'Bot Bir', 200);
        await startPlaying(page);
        const id = await myId(page, code);

        await tick(page, READ_MS);
        await answer(page, 'correct');
        await tick(page, 1000);
        await forceLastBucket(page);
        await expect(page.locator('.aa-target-box')).toHaveCount(1);
        await holdAcks(page, true);                       // kurban transaction'ı yerelde uygulanır, onayı bekler
        await page.locator('.aa-target-box').first().click();
        expect((await dbGet(page, ROOMS + code + '/players/PBOT1')).gold).toBe(160);
        await dbSet(page, ROOMS + code + '/state', 'FINISHED');   // bitiş tam arada gelir
        await settle(page);
        await holdAcks(page, false);                      // onay gelir → ikinci aşama çalışır
        await settle(page);
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).gold, 'çalınan 40 altın kaybolmamalı').toBe(40);
    });

    test('odayı kuran dalga sandığını kapatırsa hiç çıkmaz, rakibin altını değişmez', async ({ page }) => {
        const code = await openLobby(page, { steal: false });
        await addBot(page, code, 'PBOT1', 'Bot Bir', 200);
        await startPlaying(page);

        await tick(page, READ_MS);
        await answer(page, 'correct');
        await tick(page, 1000);
        await forceLastBucket(page);
        await expect(page.locator('.aa-chest-result')).toBeVisible();
        await expect(page.locator('.aa-target-grid')).toHaveCount(0);
        expect((await dbGet(page, ROOMS + code + '/players/PBOT1')).gold).toBe(200);
        expect((await dbGet(page, ROOMS + code)).stealEnabled).toBe(false);
    });
});

test.describe('oyun hataları', () => {
    test('sandıklar klavyeyle açılabilen düğmelerdir', async ({ page }) => {
        await openLobby(page);
        await startPlaying(page);
        await tick(page, READ_MS);
        await answer(page, 'correct');
        await tick(page, 1000);
        await expect(page.locator('button.aa-chest-box')).toHaveCount(3);
    });

    test('sandık klavyeyle açılınca kalanlar devre dışı kalır ve odak Devam düğmesine geçer', async ({ page }) => {
        await openLobby(page);
        await startPlaying(page);
        await tick(page, READ_MS);
        await answer(page, 'correct');
        await tick(page, 1000);
        const boxes = page.locator('button.aa-chest-box');
        await boxes.nth(0).focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('.aa-chest-result')).toBeVisible();
        await expect(boxes.nth(1), 'soluk kasa Tab sırasında kalmamalı').toBeDisabled();
        await expect(boxes.nth(2)).toBeDisabled();
        await expect(page.locator('.aa-continue-btn'), 'odak Devam düğmesine taşınmalı (tek Enter ile ilerlenir)').toBeFocused();
    });

    test('final sıralaması bitişten sonra gelen yazımlarla güncellenir', async ({ page }) => {
        const code = await openLobby(page);
        await addBot(page, code, 'PBOT1', 'Bot Bir', 100);
        await addBot(page, code, 'PBOT2', 'Bot İki', 50);
        await startPlaying(page);

        await dbSet(page, ROOMS + code + '/state', 'FINISHED');
        await settle(page);
        await expect(page.locator('.aa-podium-slot.rank-1 .aa-podium-name')).toHaveText('Bot Bir');

        // Bitiş anında yolda olan yazım sonradan gelir → podyum doğruyu göstermeli
        await dbSet(page, ROOMS + code + '/players/PBOT2/gold', 500);
        await settle(page);
        await expect(page.locator('.aa-podium-slot.rank-1 .aa-podium-name')).toHaveText('Bot İki');
    });

    test('podyuma bakan biri çıkınca (düğümü silinir) herkesin sıralaması değişmez', async ({ page }) => {
        // Önceden podyum canlı oyuncu listesinden çiziliyordu: birinci HUB'a basınca ikinci "WINNER" oluyordu.
        const code = await openLobby(page);
        await addBot(page, code, 'PBOT1', 'Bot Bir', 200);
        await addBot(page, code, 'PBOT2', 'Bot İki', 100);
        await startPlaying(page);
        await dbSet(page, ROOMS + code + '/state', 'FINISHED');
        await settle(page);
        await expect(page.locator('.aa-podium-slot.rank-1 .aa-podium-name')).toHaveText('Bot Bir');

        await dbSet(page, ROOMS + code + '/players/PBOT1', null);      // birinci çıktı (HUB / sekme kapandı)
        await settle(page);
        await expect(page.locator('.aa-podium-slot.rank-1 .aa-podium-name'), 'kazanan değişmemeli').toHaveText('Bot Bir');
        await expect(page.locator('.aa-podium-slot.rank-2 .aa-podium-name')).toHaveText('Bot İki');
        await expect(page.locator('.aa-final-title')).not.toHaveText('Birinci kaptan sensin!');   // ben birinci olmadım
    });

    test('final ekranındayken oda silinirse çocuk atılmaz, podyum kalır', async ({ page }) => {
        const code = await openLobby(page);
        await addBot(page, code, 'PBOT1', 'Bot Bir', 100);
        await startPlaying(page);
        await dbSet(page, ROOMS + code + '/state', 'FINISHED');
        await settle(page);
        await expect(page.locator('.aa-podium')).toBeVisible();

        // Host 60 sn sonra odayı siler (ya da temizlikçi): eskiden "Oda kapatıldı" + hub'a atma
        await dbSet(page, ROOMS + code, null);
        await tick(page, 2000);
        await expect(page.locator('.aa-podium')).toBeVisible();
        await expect(page.locator('.aa-toast')).toHaveCount(0);
    });

    test('oyun bittikten sonra kasadan altın yazılmaz', async ({ page }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        const id = await myId(page, code);
        await tick(page, READ_MS);
        await answer(page, 'correct');
        await tick(page, 1000);

        // Bitiş oyuncu kasa ekranındayken gelir (final ekranı DOM'u temizler); yolda kalan kasa
        // tıklaması (DOM'dan kopmuş öğenin işleyicisi) bitişten SONRA altın yazmamalı.
        await page.evaluate(() => { window.__staleBox = document.querySelector('.aa-chest-box'); });
        await dbSet(page, ROOMS + code + '/state', 'FINISHED');
        await settle(page);
        await page.evaluate(() => window.__staleBox.click());
        await settle(page);
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).gold || 0).toBe(0);
    });
});

test.describe('sunucu saati (okul cihazlarında saat kayığı)', () => {
    test.use({ serverOffset: 7 * 60 * 1000 });   // sunucu istemciden 7 dk ileri

    test('bitiş zamanı sunucu saatine göre yazılır (istemci saati kayık olsa da)', async ({ page }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        const { endsAt, durationMs, serverNow } = await page.evaluate((c) => {
            const room = window.__rtdb.get('rooms/altin-avi/' + c);
            return { endsAt: room.endsAt, durationMs: room.durationMs, serverNow: window.__rtdb.serverNow() };
        }, code);
        // Doğru: endsAt ≈ sunucuNow + süre. Eski hâl: istemci Date.now() + süre → 7 dk geri kalırdı.
        expect(Math.abs(endsAt - (serverNow + durationMs))).toBeLessThan(5000);
        await expect(page.locator('#aa-timer-num')).toHaveText(/0[45]:\d\d/);
    });
});

test.describe('üst bar ve göstergeler', () => {
    // WCAG göreli parlaklık kontrastı
    const contrastOf = (page, fgSel, bgSel) => page.evaluate(([fg, bg]) => {
        const parse = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
        const lum = ([r, g, b]) => {
            const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const a = lum(parse(getComputedStyle(document.querySelector(fg)).color));
        const b = lum(parse(getComputedStyle(document.querySelector(bg)).backgroundColor));
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }, [fgSel, bgSel]);

    test('kalan süre rakamı okunur (eskiden krem zeminde krem yazıydı, kontrast 1:1)', async ({ page }) => {
        await openLobby(page);
        await startPlaying(page);
        expect(await contrastOf(page, '#aa-timer-num', '.aa-game-top')).toBeGreaterThan(4.5);
    });

    test('telefonda (375 px) zaman çubuğu görünür genişlikte (eskiden 4 px\'e büzülüyordu)', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await openLobby(page);
        await startPlaying(page);
        const w = await page.evaluate(() => document.querySelector('.aa-timer-bar').getBoundingClientRect().width);
        expect(w).toBeGreaterThan(120);
    });

    test('yazılar okunur: düğme, şık, sıralama ve bildirim kontrastı 4,5 üstünde', async ({ page }) => {
        const code = await openLobby(page);
        expect(await contrastOf(page, '#aa-start-btn', '#aa-start-btn'), 'altın düğme').toBeGreaterThan(4.5);
        expect(await contrastOf(page, '.aa-btn-tertiary', '.aa-btn-tertiary'), 'kum düğme').toBeGreaterThan(4.5);
        await addBot(page, code, 'PBOT1', 'Bot Bir', 60);
        await startPlaying(page);
        expect(await contrastOf(page, '.aa-opt-letter', '.aa-opt-letter'), 'şık harfi').toBeGreaterThan(4.5);
        expect(await contrastOf(page, '.aa-opt-text', '.aa-option-btn'), 'şık yazısı').toBeGreaterThan(4.5);
        expect(await contrastOf(page, '.aa-lb-row.is-me .aa-lb-gold', '.aa-lb-row.is-me'), 'benim satırım').toBeGreaterThan(4.5);
        await tick(page, READ_MS);
        await answer(page, 'wrong');
        expect(await contrastOf(page, '.aa-splash-title', '.aa-pano'), 'yanlış sözü').toBeGreaterThan(4.5);
        expect(await contrastOf(page, '.aa-option-btn.dogru .aa-opt-text', '.aa-option-btn.dogru'), 'doğru şık').toBeGreaterThan(4.5);
    });

    test('azaltılmış hareket: dolu görünen okuma çubuğu gizlenir, yazı ve kilit kalır', async ({ page }) => {
        // playwright.config reducedMotion: 'reduce' — çubuk anında %100 gösterip "hazır" sanılıyordu
        await openLobby(page);
        await startPlaying(page);
        await expect(page.locator('.aa-read-bar')).toBeHidden();
        await expect(page.locator('.aa-read-hint')).toBeVisible();
        await expect(page.locator('.aa-option-btn').first()).toBeDisabled();
    });

    test.describe('hareket açıkken', () => {
        test.use({ reducedMotion: 'no-preference' });
        test('okuma çubuğu görünür ve kilitliyken şıklar açıkça soluk', async ({ page }) => {
            await openLobby(page);
            await startPlaying(page);
            await expect(page.locator('.aa-read-bar')).toBeVisible();
            const op = await page.locator('.aa-option-btn').first().evaluate((e) => Number(getComputedStyle(e).opacity));
            expect(op, 'kilitli şık açık şıktan belirgin soluk olmalı').toBeLessThan(0.7);
        });
    });
});

// ── Oda kodu ──
test.describe('kodla katılma', () => {
    const kodEkrani = async (page, ad = 'Deneme') => {
        await page.goto('/?oyun=altin-avi');
        await page.locator('#aa-name-input').fill(ad);
        await page.getByRole('button', { name: 'Kodla katıl', exact: true }).click();
        await expect(page.locator('#aa-code-input')).toBeFocused();
    };
    const oda = (page, ek = {}) => page.evaluate((e) => {
        window.__rtdb.set('rooms/altin-avi/KANAT', Object.assign({
            code: 'KANAT', state: 'WAITING', hostId: 'PH', maxPlayers: 30, durationMs: 300000, stealEnabled: true, createdAt: 1,
            questions: window.ALTIN_AVI_QUESTIONS.map((q) => ({ q: q.q, options: q.options, correctIdx: q.correctIdx })),
            players: { PH: { id: 'PH', name: 'Öğretmen', gold: 0, answered: 0, correct: 0, online: true, joinedAt: 1 } },
        }, e));
    }, ek);

    test('yanlış kodda ekran ve yazılan kod kalır, neden yazar; düzeltip Enter ile girilir', async ({ page }) => {
        // Önceden 1,5 saniyelik bildirimden sonra giriş ekranına atılıyordu: çocuk kodu baştan yazıyordu.
        await kodEkrani(page);
        await oda(page);
        await page.keyboard.type('kanab');
        await page.keyboard.press('Enter');
        await expect(page.locator('.aa-kod-ileti')).toHaveText('Bu kodla oda yok. Kodu bir daha oku.');
        await expect(page.locator('#aa-code-input')).toHaveValue('KANAB');
        await expect(page.locator('#aa-code-input')).toBeFocused();
        await page.keyboard.press('End');
        await page.keyboard.press('Backspace');
        await page.keyboard.type('t');
        await expect(page.locator('.aa-kod-ileti'), 'yazmaya başlayınca uyarı gider').toHaveText('');
        await page.keyboard.press('Enter');
        await expect(page.locator('#aa-code-value')).toHaveText('KANAT');
        await expect(page.locator('.aa-player-chip')).toHaveCount(2);
        await expect(page.locator('#aa-start-btn'), 'katılan başlatamaz').toBeHidden();
    });

    test('kısa kod, dolu oda ve başlamış yarış kod ekranında söylenir', async ({ page }) => {
        await kodEkrani(page);
        await page.keyboard.type('KAN');
        await page.getByRole('button', { name: 'Katıl', exact: true }).click();
        await expect(page.locator('.aa-kod-ileti')).toHaveText('Kod 5 harfli olmalı.');
        await page.locator('#aa-code-input').fill('KAN0T');      // sıfır kodlarda yok
        await page.keyboard.press('Enter');
        await expect(page.locator('.aa-kod-ileti')).toHaveText('Bu kodla oda yok. Kodu bir daha oku.');
        await oda(page, { maxPlayers: 1 });
        await page.locator('#aa-code-input').fill('KANAT');
        await page.keyboard.press('Enter');
        await expect(page.locator('.aa-kod-ileti')).toHaveText('Oda dolu.');
        await oda(page, { state: 'PLAYING', endsAt: Date.now() + 60000 });
        await page.keyboard.press('Enter');
        await expect(page.locator('.aa-kod-ileti')).toHaveText('Bu yarış başlamış. Yeni oda açılmasını bekle.');
        await expect(page.locator('#aa-code-input')).toHaveValue('KANAT');
    });

    test('ad boşsa söylenir; ad kutusunda Enter kod ekranını açar', async ({ page }) => {
        await page.goto('/?oyun=altin-avi');
        await page.locator('#aa-name-input').fill('');
        await page.getByRole('button', { name: 'Oda aç', exact: true }).click();
        await expect(page.locator('.aa-toast')).toHaveText('Önce adını yaz.');
        await page.keyboard.type('Çınar');
        await page.keyboard.press('Enter');
        await expect(page.locator('#aa-code-input')).toBeVisible();
    });
});

// ── Ağ yavaşken ekran beklemez ──
test.describe('sunucu onayı gecikince', () => {
    const sandiga = async (page) => { await tick(page, READ_MS); await answer(page, 'correct'); await tick(page, 1000); await expect(page.locator('.aa-chest-box')).toHaveCount(3); };

    test('altın sandığı onayı beklemez; altın onaydan sonra da doğru', async ({ page }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        const id = await myId(page, code);
        await sandiga(page);
        await holdAcks(page, true);
        await forceReward(page, 0.85);
        await expect(page.locator('.aa-chest-result')).toHaveText('+75 altın!');
        await page.locator('.aa-continue-btn').click();
        await expect(page.locator('.aa-question-card'), 'onay gelmeden sonraki soru').toBeVisible();
        await holdAcks(page, false);
        await settle(page);
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).gold).toBe(75);
        await expect(page.locator('#aa-my-gold')).toHaveText('75');
    });

    test('dalga sandığı en çok 2,5 sn bekler, sonra oyun sürer; altın geç de olsa gelir', async ({ page }) => {
        const code = await openLobby(page);
        await addBot(page, code, 'PBOT1', 'Bot Bir', 200);
        await startPlaying(page);
        const id = await myId(page, code);
        await sandiga(page);
        await forceLastBucket(page);
        await holdAcks(page, true);
        await page.locator('.aa-target-box').first().click();
        await tick(page, 2400);
        await expect(page.locator('.aa-continue-btn')).toHaveCount(0);
        await tick(page, 200);
        await expect(page.locator('.aa-chest-result')).toHaveText('Dalga yola çıktı, altın birazdan kesende.');
        await expect(page.locator('.aa-continue-btn')).toBeVisible();
        await holdAcks(page, false);
        await settle(page);
        await expect(page.locator('.aa-chest-result')).toHaveText('Dalga, Bot Bir kaptandan 40 altın getirdi.');
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).gold).toBe(40);
        await expect(page.locator('.aa-toast-dalga'), 'kendi kazancım "taşıdı" demez').toHaveCount(0);
    });

    test('başka sandal altınımı alınca söylenir', async ({ page }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        const id = await myId(page, code);
        await dbSet(page, ROOMS + code + '/players/' + id + '/gold', 50);
        await settle(page);
        await dbSet(page, ROOMS + code + '/players/' + id + '/gold', 40);
        await settle(page);
        await expect(page.locator('.aa-toast-dalga')).toHaveText('Dalga 10 altınını başka sandala taşıdı.');
    });
});

// ── Elle oynama ──
test.describe('yarıştan çıkış', () => {
    const hubda = async (page) => { await expect(page.locator('#hub')).toBeVisible(); await expect(page.locator('#game-container')).toBeHidden(); };
    test('üst çubuktaki ev düğmesi yarışın ortasında önce sorar', async ({ page }) => {
        await openLobby(page);
        await startPlaying(page);
        await page.locator('#game-home').click();
        await expect(page.locator('.aa-onay-soz')).toHaveText('Yarıştan ayrılıyor musun? Bu yarışa geri dönemezsin.');
        await page.locator('.aa-onay-kal').click();
        await expect(page.locator('.aa-onay')).toHaveCount(0);
        await expect(page.locator('.aa-question-card')).toBeVisible();
        await page.locator('#game-home').click();
        await page.locator('.aa-onay-evet').click();
        await hubda(page);
    });
    test('ikinci yarışta da ev düğmesi önce sorar', async ({ page }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        await dbSet(page, ROOMS + code + '/state', 'FINISHED');
        await settle(page);
        await tick(page, 5000);
        await page.getByRole('button', { name: 'Yeni yarış', exact: true }).click();
        await page.getByRole('button', { name: 'Oda aç', exact: true }).click();
        await page.getByRole('button', { name: 'Odayı kur', exact: true }).click();
        await startPlaying(page);
        await page.locator('#game-home').click();
        await expect(page.locator('.aa-onay-soz')).toHaveText('Yarıştan ayrılıyor musun? Bu yarışa geri dönemezsin.');
        await page.locator('.aa-onay-evet').click();
        await hubda(page);
    });
    test('bekleme odasında ev düğmesi sormadan ana sayfaya döner', async ({ page }) => {
        await openLobby(page);
        await page.locator('#game-home').click();
        await hubda(page);
    });
    test.describe('dokunmatik', () => {
        test.use({ hasTouch: true, viewport: { width: 768, height: 1024 } });
        for (const [w, h] of [[390, 664], [768, 1024], [844, 390]]) test(`${w}x${h}: kod ekranında Geri girişe döner, Kodla katıl yine çalışır`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await page.goto('/?oyun=altin-avi');
            await page.locator('#aa-name-input').fill('Deneme');
            for (let i = 0; i < 2; i++) {
                await page.getByRole('button', { name: 'Kodla katıl', exact: true }).tap();
                await expect(page.locator('#aa-code-input')).toBeVisible();
                await page.getByRole('button', { name: 'Geri', exact: true }).tap();
                await page.waitForTimeout(900);
                await expect(page.locator('#aa-code-input')).toHaveCount(0);
                await expect(page.locator('#aa-name-input')).toBeVisible();
            }
        });
        test('dokunarak çıkan çocuk ana sayfada kalır, parmağın altındaki kart açılmaz', async ({ page }) => {
            await openLobby(page);
            await page.locator('.aa-ayril').tap();
            await page.waitForTimeout(700);                       // sayfanın saati durdurulmuş; tarayıcının tıkı gerçek zamanda gelir
            await hubda(page);
            await tick(page, 500);
            await page.locator('.game-card[data-game="sayi-sayma"]').first().tap();      // sonra kartlar yine çalışır
            await expect(page.locator('#game-container')).toBeVisible();
        });
    });
});

test.describe('dokunma ve klavye', () => {
    test('tahtada bir parmak dururken öteki parmak cevap verir', async ({ page, browserName }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        const id = await myId(page, code);
        await tick(page, READ_MS);
        const kutu = await page.locator('.aa-option-btn').nth(await correctPos(page)).boundingBox();
        // Chromium'da gerçek dokunma (CDP); WebKit'te o komut yok, aynı sıra ayrı pointerId'li olaylarla verilir
        const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
        const dokun = (type, touchPoints) => (cdp ? cdp.send('Input.dispatchTouchEvent', { type, touchPoints }) : page.evaluate(([t, n]) => {
            window.__basili = window.__basili || new Map();
            const ver = (ad, p, el) => el.dispatchEvent(new PointerEvent(ad, { pointerId: p.id, pointerType: 'touch', isPrimary: p.id === 1, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
            if (t === 'touchStart') for (const p of n) { if (!window.__basili.has(p.id)) { const el = document.elementFromPoint(p.x, p.y); window.__basili.set(p.id, [p, el]); ver('pointerdown', p, el); } }
            else for (const id of n.length ? n.map((p) => p.id) : [...window.__basili.keys()]) { const [p, el] = window.__basili.get(id); window.__basili.delete(id); ver('pointerup', p, el); }
        }, [type, touchPoints]));
        const avuc = { x: 60, y: 700, id: 1 }, parmak = { x: kutu.x + kutu.width / 2, y: kutu.y + kutu.height / 2, id: 2 };
        await dokun('touchStart', [avuc]);
        await dokun('touchStart', [avuc, parmak]);
        await dokun('touchEnd', [parmak]);      // CDP: kalkan nokta verilir; avuç hâlâ basılı
        await expect(page.locator('.aa-splash.correct')).toBeVisible();
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).answered, 'bir dokunuş bir cevap').toBe(1);
        await dokun('touchEnd', []);
        expect((await dbGet(page, ROOMS + code + '/players/' + id)).answered).toBe(1);
    });

    test('şıktan dışarı kaydırınca cevap sayılmaz', async ({ page }) => {
        await openLobby(page);
        await startPlaying(page);
        await tick(page, READ_MS);
        const k = await page.locator('.aa-option-btn').first().boundingBox();
        await page.mouse.move(k.x + 40, k.y + 20);
        await page.mouse.down();
        await page.mouse.move(k.x + 40, k.y - 60, { steps: 4 });
        await page.mouse.up();
        await expect(page.locator('.aa-splash')).toHaveCount(0);
    });

    test('kilitliyken başlayan basış, kilit açıldıktan sonra kalksa da cevap sayılmaz; sonraki dokunuş sayılır', async ({ page, browserName }) => {
        const code = await openLobby(page);
        await startPlaying(page);
        const id = await myId(page, code);
        const cevap = async () => (await dbGet(page, ROOMS + code + '/players/' + id)).answered;
        const kutu = await page.locator('.aa-option-btn').nth(1).boundingBox();
        const yer = { x: kutu.x + kutu.width / 2, y: kutu.y + kutu.height / 2 };
        // Tarayıcı, kalkan silinince parmağın click'ini alttaki şıkka yolluyordu (gerçek dokunma yalnız Chromium'da CDP ile verilir)
        const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
        const in_ = () => (cdp ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...yer, id: 3 }] }) : page.mouse.move(yer.x, yer.y).then(() => page.mouse.down()));
        const kalk = () => (cdp ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up());
        await page.evaluate(() => { window.__tiklama = 0; window.addEventListener('click', () => { window.__tiklama++; }, true); });
        await expect(page.locator('.aa-read-shield')).toHaveCount(1);
        await in_();
        await tick(page, READ_MS);
        await expect(page.locator('.aa-read-shield'), 'kilit, parmak basılıyken açıldı').toHaveCount(0);
        await kalk();
        if (cdp) await expect.poll(() => page.evaluate(() => window.__tiklama), { message: 'tarayıcı click üretti' }).toBe(1);
        await settle(page);
        await expect(page.locator('.aa-splash')).toHaveCount(0);
        expect(await cevap(), 'kilidi aşan basış cevap değil').toBe(0);
        // Hemen ardından gelen gerçek dokunuş çalışır
        await in_();
        await kalk();
        await expect(page.locator('.aa-splash')).toHaveCount(1);
        expect(await cevap()).toBe(1);
    });

    test('baştan sona klavye: 1-4 ve A-D şık, 1-3 sandık ve sandal, Enter devam', async ({ page }) => {
        const code = await openLobby(page);
        await addBot(page, code, 'PBOT1', 'Bot Bir', 200);
        const id = await myId(page, code);
        await settle(page);
        await expect(page.locator('#aa-start-btn')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.locator('.aa-question-card')).toBeVisible();
        await page.keyboard.press('1');
        await expect(page.locator('.aa-splash'), 'okuma kilidinde tuş sayılmaz').toHaveCount(0);
        await tick(page, READ_MS);
        await page.keyboard.press('1234'[await correctPos(page)]);
        await expect(page.locator('.aa-splash.correct'), 'klavyede de "Doğru!" görünür (aynı tıklama sevinci geçmesin)').toBeVisible();
        await tick(page, 1000);
        await expect(page.locator('.aa-chest-box')).toHaveCount(3);
        await page.evaluate(() => { window.__r = Math.random; Math.random = () => 0.95; });
        await page.keyboard.press('2');
        await page.evaluate(() => { Math.random = window.__r; });
        await expect(page.locator('.aa-target-box')).toHaveCount(1);
        await page.keyboard.press('1');
        await expect(page.locator('.aa-continue-btn')).toBeFocused();
        await page.keyboard.press('Enter');
        await tick(page, READ_MS);
        await page.keyboard.press('abcd'[await correctPos(page)]);
        const ben = await dbGet(page, ROOMS + code + '/players/' + id);
        expect([ben.answered, ben.correct, ben.gold]).toEqual([2, 2, 40]);
    });

    test('ayrılma ve bitirme oyunun kendi penceresinde sorulur; Escape kapatır, süre akar', async ({ page }) => {
        let pencere = 0;
        page.on('dialog', (d) => { pencere++; d.dismiss(); });
        const code = await openLobby(page);
        await startPlaying(page);
        await page.locator('.aa-leave-btn').click();
        await expect(page.locator('.aa-onay-kal')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(page.locator('.aa-onay')).toHaveCount(0);
        await page.locator('.aa-end-btn').click();
        await page.locator('.aa-onay-kal').click();
        expect(await dbGet(page, ROOMS + code + '/state')).toBe('PLAYING');
        await page.locator('.aa-end-btn').click();
        await page.locator('.aa-onay-evet').click();
        await expect(page.locator('.aa-podium')).toBeVisible();
        expect(await dbGet(page, ROOMS + code + '/state')).toBe('FINISHED');
        expect(pencere, 'tarayıcı penceresi açılmaz (tam ekrandan çıkarıyordu)').toBe(0);
    });
});

// ── Öğrenme ──
test.describe('sorular', () => {
    test('yanlışta soru ekranda kalır, doğrusu yeşil olur; soru beş soru sonra bir kez döner', async ({ page }) => {
        test.setTimeout(60000);
        await openLobby(page);
        await startPlaying(page);
        const soru = () => page.locator('.aa-question-text').textContent();
        await tick(page, READ_MS);
        const ilk = await soru(), d = await correctPos(page);
        await answer(page, 'wrong');
        expect(await soru()).toBe(ilk);
        await expect(page.locator('.aa-option-btn').nth(d)).toHaveClass(/dogru/);
        await expect(page.locator('.aa-splash-answer')).toHaveText('Doğrusu: ' + await page.locator('.aa-opt-text').nth(d).textContent());
        await expect(page.locator('.aa-halka b')).toHaveText('3');
        await tick(page, WRONG_LOCK[0] + 100);
        const gelen = [];
        for (let i = 0; i < 7; i++) {
            gelen.push(await soru());
            await tick(page, READ_MS);
            await answer(page, 'correct');
            await collectChest(page);
        }
        expect(gelen.indexOf(ilk), 'gelen sıra: ' + gelen.join(' | ')).toBe(4);
        expect(gelen.filter((x) => x === ilk)).toHaveLength(1);
    });

    test('ilk altı soru kolay', async ({ page }) => {
        test.setTimeout(60000);
        await openLobby(page);
        await startPlaying(page);
        for (let i = 0; i < 6; i++) {
            const z = await page.evaluate(() => window.ALTIN_AVI_QUESTIONS.find((x) => x.q === document.querySelector('.aa-question-text').textContent).difficulty);
            expect(z, (i + 1) + '. soru').toBe(1);
            await tick(page, READ_MS);
            await answer(page, 'correct');
            await collectChest(page);
        }
    });
});

// ── Oda verisi: eski sürümle aynı yollar ve aynı alanlar (iki sürüm aynı odada oynayabilsin) ──
test('oda verisi: yazılan yollar ve alanlar değişmedi', async ({ page }) => {
    const code = await openLobby(page);
    await addBot(page, code, 'PBOT1', 'Bot Bir', 200);
    await startPlaying(page);
    const id = await myId(page, code);
    await tick(page, READ_MS);
    await answer(page, 'wrong');
    await tick(page, WRONG_LOCK[0] + 100);
    await tick(page, READ_MS);
    await answer(page, 'correct');
    await tick(page, 1000);
    await forceLastBucket(page);
    await page.locator('.aa-target-box').first().click();
    await page.locator('.aa-continue-btn').click();
    await page.locator('.aa-end-btn').click();
    await page.locator('.aa-onay-evet').click();
    const y = await page.evaluate(([c, i]) => {
        const kisa = (p) => p.replace(c, 'KOD').replace(i, 'BEN').replace('PBOT1', 'BOT');
        const w = window.__rtdb.writes.filter((x) => x.path.startsWith('rooms/altin-avi/'));
        const oda = w.find((x) => x.path.split('/').length === 3).value;
        return { yollar: [...new Set(w.map((x) => kisa(x.path)))].sort(), oda: Object.keys(oda).sort(), oyuncu: Object.keys(oda.players[i]).sort(), soru: Object.keys(oda.questions[0]).sort() };
    }, [code, id]);
    const K = 'rooms/altin-avi/KOD';
    expect(y.yollar).toEqual([K, K + '/endsAt', K + '/players/BEN/answered', K + '/players/BEN/correct', K + '/players/BEN/gold', K + '/players/BOT', K + '/players/BOT/gold', K + '/startedAt', K + '/state']);
    expect(y.oda).toEqual(['code', 'createdAt', 'durationMs', 'hostId', 'maxPlayers', 'players', 'questions', 'state', 'stealEnabled']);
    expect(y.oyuncu).toEqual(['answered', 'correct', 'gold', 'id', 'joinedAt', 'name', 'online']);
    expect(y.soru).toEqual(['correctIdx', 'options', 'q']);
});

// ── İki sekme: öğretmen kurar, öğrenci kodla girer, ikisi de sonuna kadar oynar ──
// Sahte veritabanları BroadcastChannel ile bağlanır (canlı veritabanı yok); zaman gerçek akar.
const KOPRU = `(() => {
    const R = window.__rtdb;
    if (!R || !window.BroadcastChannel) return;
    const K = new BroadcastChannel('sahte-rtdb'), it = R.writes.push.bind(R.writes);
    let disaridan = false;
    R.writes.push = (w) => { if (!disaridan) K.postMessage({ t: 'yaz', path: w.path, value: w.value }); return it(w); };
    const uygula = (p, v) => { disaridan = true; try { R.set(p, v); } finally { disaridan = false; } };
    K.onmessage = (e) => {
        const m = e.data;
        if (m.t === 'yaz') uygula(m.path, m.value);
        else if (m.t === 'ver') { const a = R.get(''); if (a && Object.keys(a).length) K.postMessage({ t: 'agac', a }); }
        else if (m.t === 'agac' && !Object.keys(R.get('') || {}).length) for (const k of Object.keys(m.a)) uygula(k, m.a[k]);
    };
    K.postMessage({ t: 'ver' });
})();`;

test('öğretmen ve öğrenci iki sekmede baştan sona oynar, ikisi de aynı kürsüyü görür', async ({ page, context }) => {
    test.setTimeout(90000);
    await context.addInitScript(KOPRU);
    await page.goto('/?oyun=altin-avi');
    await page.locator('#aa-name-input').fill('Öğretmen');
    await page.getByRole('button', { name: 'Oda aç', exact: true }).click();
    await page.getByRole('button', { name: 'Odayı kur', exact: true }).click();
    const kod = (await page.locator('#aa-code-value').textContent()).trim();

    const cocuk = await context.newPage();
    await cocuk.setViewportSize({ width: 390, height: 780 });
    await cocuk.goto('/?oyun=altin-avi');
    await cocuk.locator('#aa-name-input').fill('Defne');
    await cocuk.keyboard.press('Enter');
    await cocuk.locator('#aa-code-input').fill(kod.toLowerCase());
    await cocuk.keyboard.press('Enter');
    await expect(cocuk.locator('#aa-waiting-hint')).toHaveText('Odayı kuran kişi başlatınca yarış açılır.');
    await expect(page.locator('.aa-player-chip')).toHaveCount(2);
    await page.locator('#aa-start-btn').click();

    const oyna = async (p, odul) => {
        await expect(p.locator('.aa-option-btn').first()).toBeEnabled({ timeout: 10000 });
        await answer(p, 'correct');
        await expect(p.locator('.aa-chest-box')).toHaveCount(3);
        await forceReward(p, odul);
    };
    await oyna(page, 0.85);
    await page.locator('.aa-continue-btn').click();
    await oyna(cocuk, 0.95);
    await cocuk.locator('.aa-target-box').first().click();
    await expect(cocuk.locator('.aa-chest-result')).toHaveText('Dalga, Öğretmen kaptandan 15 altın getirdi.');
    await expect(page.locator('.aa-toast-dalga')).toHaveText('Dalga 15 altınını başka sandala taşıdı.');
    await expect(page.locator('#aa-my-gold')).toHaveText('60');
    await expect(cocuk.locator('.aa-konum')).toHaveText('2. sıradasınönünde Öğretmen, 45 altın fark');
    await cocuk.locator('.aa-continue-btn').click();

    await page.locator('.aa-end-btn').click();
    await page.locator('.aa-onay-evet').click();
    for (const p of [page, cocuk]) {
        await expect(p.locator('.rank-1 .aa-podium-name')).toHaveText('Öğretmen');
        await expect(p.locator('.rank-1 .aa-podium-gold')).toHaveText('60');
        await expect(p.locator('.rank-2 .aa-podium-name')).toHaveText('Defne');
        await expect(p.locator('.rank-2 .aa-podium-gold')).toHaveText('15');
    }
    await expect(page.locator('#aa-final-title')).toHaveText('Birinci kaptan sensin!');
    await expect(cocuk.locator('#aa-my-rank')).toHaveText('2. oldun · 15 altın · 1 soruda 1 doğru');
    await cocuk.close();
});

// ── Kalabalık sınıf ──
test('30 kaptan: olay yağarken soru yeniden çizilmez, sıralama satırları yerinde güncellenir', async ({ page }) => {
    const code = await openLobby(page);
    for (let i = 0; i < 29; i++) await addBot(page, code, 'PB' + i, 'Kaptan ' + i, i);
    await settle(page);
    await expect(page.locator('.aa-player-chip')).toHaveCount(30);
    await startPlaying(page);
    await page.evaluate(() => {
        window.__soru = document.querySelector('.aa-question-card');
        window.__satir = [...document.querySelectorAll('.aa-lb-row')];
        window.__eklenen = 0;
        new MutationObserver((m) => { for (const x of m) window.__eklenen += x.addedNodes.length; }).observe(document.querySelector('#aa-stage'), { childList: true, subtree: true });
    });
    await expect(page.locator('.aa-lb-row')).toHaveCount(6);
    for (let t = 0; t < 10; t++) {
        await page.evaluate(([c, n]) => { for (let i = 0; i < 29; i++) window.__rtdb.set('rooms/altin-avi/' + c + '/players/PB' + i + '/gold', 100 + i + n); }, [code, t]);
        await settle(page);
    }
    const r = await page.evaluate(() => ({
        ayni: window.__soru === document.querySelector('.aa-question-card'), eklenen: window.__eklenen,
        satir: window.__satir.every((s) => s.isConnected), ilk: document.querySelector('.aa-lb-row .aa-lb-gold').textContent,
    }));
    expect(r).toEqual({ ayni: true, eklenen: 0, satir: true, ilk: '137' });
});

// ── Her ekran boyunda sığar ──
test.describe('ekran boyları', () => {
    const BOYLAR = [
        [1366, 768, 210], [1366, 625, 210], [1920, 945, 210], [2560, 1300, 210],
        [390, 780, 104], [360, 640, 96], [320, 568, 88], [844, 390, 150],
        // Küçük telefonda tarayıcı çubukları açıkken: son şık, "Odayı kur" ve sandal adları ekrandan çıkıyordu
        [320, 454, 88], [568, 256, 110], [568, 232, 88],
    ];
    const alcakMi = (page) => page.evaluate(() => document.querySelector('.aa-sahne').classList.contains('aa-alcak'));
    // Ekran dışına taşan, küçük yazılı ya da dar düğmeli öğeler (liste boş olmalı)
    const kusurlar = (page) => page.evaluate(() => {
        const S = document.querySelector('.aa-sahne'), K = S.getBoundingClientRect(), o = [];
        if (K.right > innerWidth + 1 || K.bottom > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth) o.push('oyun ekrandan taşıyor');
        for (const e of S.querySelectorAll('.aa-icerik *')) {
            if (e.closest('.aa-players-grid, .aa-kaptan, .aa-sandal, .aa-sandik, .aa-odul, .aa-yuz, .dimmed')) continue;
            const r = e.getBoundingClientRect(), g = getComputedStyle(e), yazi = !e.children.length && e.textContent.trim();
            if (!r.width || !r.height || g.visibility === 'hidden') continue;
            const ad = String(e.className) + ' ' + (yazi || '').slice(0, 24);
            if (r.left < K.left - 1 || r.right > K.right + 1 || r.top < K.top - 1 || r.bottom > K.bottom + 1) o.push('dışarıda: ' + ad);
            if (yazi && parseFloat(g.fontSize) < 14) o.push('küçük yazı: ' + ad + ' ' + g.fontSize);
            if (yazi && e.scrollWidth > e.clientWidth + 1 && g.display !== 'inline' && g.textOverflow !== 'ellipsis') o.push('taşan yazı: ' + ad);
            if (e.tagName === 'BUTTON' && (r.width < 44 || r.height < 43.5)) o.push('dar düğme: ' + ad + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
        }
        return o;
    });
    // Sorudaki yazıları en uzunlarıyla değiştir (banka: soru 64, şık 34 karakter) ve harf aralığını aç
    const EN_UZUN = { q: 'Tanımadığın birinden gelen e-postadaki bağlantıyı ne yapmalısın?', o: 'Güçlü parola koyup kimseyle paylaşma' };

    for (const [w, h, enAz = 47.5] of [[640, 304], [740, 312], [667, 331], [568, 320], [568, 256, 43.5], [568, 232, 43.5], [320, 454, 43.5], [320, 568, 47.5]]) {
        test(`${w}x${h} telefon: bütün sorularda şıklar birbirine binmez, hepsi ekranda`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await openLobby(page);
            await startPlaying(page);
            await tick(page, READ_MS);
            const kotu = await page.evaluate((enAz) => {
                const kart = document.querySelector('.aa-question-card'), sik = [...document.querySelectorAll('.aa-option-btn')], D = [];
                const yaz = (el, s) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let en = null; for (let n = w.nextNode(); n; n = w.nextNode()) if (!en || n.data.length > en.data.length) en = n; en.data = s; };
                const soru = kart.querySelector('.aa-question-text') || kart.querySelector('h2, h3, p'), st = document.createElement('style');
                document.head.append(st);
                for (const ls of ['0', '.02em']) {
                    st.textContent = '.aa-sahne * { letter-spacing: ' + ls + ' !important; }';
                    for (const q of window.ALTIN_AVI_QUESTIONS) {
                        yaz(soru, q.q); sik.forEach((b, i) => yaz(b, q.options[i]));
                        const R = sik.map((b) => b.getBoundingClientRect()), n = ls + ' ' + q.q;
                        const alt = R[1].top > R[0].top + 5 ? [[0, 1], [1, 2], [2, 3]] : [[0, 2], [1, 3]];       // tek sütun ya da iki
                        for (const [a, b] of alt) if (R[b].top < R[a].bottom + 2) D.push(n + ' binen ' + (R[a].bottom - R[b].top).toFixed(1));
                        if (Math.max(R[2].bottom, R[3].bottom) > innerHeight + 0.5) D.push(n + ' ekran dışı');
                        if (Math.min(...R.map((r) => r.height)) < enAz) D.push(n + ' kısa düğme');
                        sik.forEach((b, i) => { const y = b.querySelector('.aa-opt-text').getBoundingClientRect(); if (y.top < R[i].top - 0.5 || y.bottom > R[i].bottom + 0.5) D.push(n + ' yazı düğmeden taşıyor'); });
                        const s = soru.getBoundingClientRect(); if (s.bottom > R[0].top + 0.5 || soru.scrollHeight > soru.clientHeight + 1) D.push(n + ' soru şıkka biniyor');
                    }
                }
                return D;
            }, enAz);
            expect(kotu).toEqual([]);
        });
    }
    // Yerleşim sınıfları eşiklerde değişir (alçak, kısa, yatık): eşiğin iki yanında da hiçbir ekran taşmasın
    for (const [yon, enler, ilk, son, adim] of [['dik', [320, 340, 360, 390], 454, 700, 22], ['yatık', [568, 640, 667, 740, 780, 844], 232, 400, 14]]) test(`${yon} telefonda aradaki boylarda da ayarlar, soru, sandallar ve kürsü sığar`, async ({ page }) => {
        test.setTimeout(90000);
        const ARA = [];
        for (const w of enler) for (let h = ilk; h <= son; h += adim) ARA.push([w, h]);
        const gez = async (nerede) => {
            const kotu = [];
            for (const [w, h] of ARA) {
                await page.setViewportSize({ width: w, height: h });
                await page.waitForFunction(([x, y]) => { const s = document.querySelector('.aa-sahne'); return innerWidth === x && innerHeight === y && s.style.getPropertyValue('--boy') === s.clientHeight + 'px' && s.style.getPropertyValue('--en') === s.clientWidth + 'px'; }, [w, h]);
                const k = await kusurlar(page);
                if (k.length) kotu.push(`${w}x${h} ${k.slice(0, 3).join(' | ')}`);
            }
            expect.soft(kotu, nerede).toEqual([]);
        };
        await page.goto('/?oyun=altin-avi');
        await page.evaluate(() => sessionStorage.setItem('aa_yaris', JSON.stringify({ kod: 'ABCDE', id: 'P1', ben: { name: 'Abdurrahmanoğlu1', gold: 999999 }, sira: [0], yer: 0, bitis: Date.now() + 600000 })));
        await page.reload();
        await expect(page.locator('.aa-donus')).toBeVisible();
        await gez('yarışa dönüş');
        await page.getByRole('button', { name: 'Vazgeç', exact: true }).click();
        await page.evaluate(() => sessionStorage.removeItem('aa_yaris'));
        await page.locator('#aa-name-input').fill('Abdurrahmanoğlu1');
        await gez('giriş');
        await page.getByRole('button', { name: 'Oda aç', exact: true }).click();
        await gez('ayarlar');
        const code = await openLobby(page, { name: 'Abdurrahmanoğlu1' });
        for (let i = 0; i < 4; i++) await addBot(page, code, 'PB' + i, i % 2 ? 'Yusuf Eymen' : 'Muhammed Ali', 40 + i);
        await startPlaying(page);
        await page.evaluate((u) => {
            document.querySelector('.aa-question-text').textContent = u.q;
            document.querySelectorAll('.aa-opt-text').forEach((e) => { e.textContent = u.o; });
        }, EN_UZUN);
        await gez('soru');
        await tick(page, READ_MS);
        await page.evaluate(() => [...document.querySelectorAll('.aa-option-btn')].find((b) => b.dogruMu).click());
        await tick(page, 1000);
        await forceLastBucket(page);
        await expect(page.locator('.aa-target-box')).toHaveCount(3);
        await gez('sandallar');
        await page.locator('.aa-target-box').first().evaluate((b) => b.click());
        await expect(page.locator('.aa-continue-btn')).toBeVisible();
        await gez('sandal sonucu');
        await page.locator('.aa-end-btn').click();
        await page.locator('.aa-onay-evet').click();
        await expect(page.locator('.aa-podium-slot')).toHaveCount(3);
        await gez('kürsü');
    });
    for (const [w, h, sandik] of BOYLAR) {
        test(`${w}x${h}: soru, dört şık, süre ve kese aynı anda görünür; sandık en az ${sandik} px`, async ({ page }) => {
            test.setTimeout(90000);         // on dört ekranı tek tek gezer; yavaş bilgisayarda WebKit 30 sn'yi aşıyordu
            await page.setViewportSize({ width: w, height: h });
            // Linux ve Android aynı yazıyı biraz geniş çizer: bütün ekranlar %2 harf aralığıyla ölçülür
            const genislet = () => page.addStyleTag({ content: '.aa-sahne *:not(.aa-code-value, .aa-code-input) { letter-spacing: .02em !important; }' });
            await page.goto('/?oyun=altin-avi');
            await genislet();
            await page.locator('#aa-name-input').fill('Abdurrahmanoğlu1');
            expect(await kusurlar(page), 'giriş').toEqual([]);
            await page.getByRole('button', { name: 'Kodla katıl', exact: true }).click();
            await page.locator('#aa-code-input').fill('MMMMM');
            await page.keyboard.press('Enter');
            await expect(page.locator('.aa-kod-ileti')).toHaveText(/oda yok/);
            expect(await kusurlar(page), 'kod').toEqual([]);
            await page.getByRole('button', { name: 'Geri', exact: true }).click();
            await page.getByRole('button', { name: 'Oda aç', exact: true }).click();
            await expect(page.locator('.aa-setting-btn').first()).toBeVisible();
            expect(await kusurlar(page), 'ayarlar').toEqual([]);

            const code = await openLobby(page, { name: 'Abdurrahmanoğlu1' });
            await genislet();
            const kisi = async (a, b) => { for (let i = a; i < b; i++) await addBot(page, code, 'PB' + i, i % 5 ? 'Kaptan ' + i : 'Abdurrahmanoğlu1', i * 7); await settle(page); };
            await kisi(0, 7);
            expect(await kusurlar(page), 'bekleme odası, 8 kaptan').toEqual([]);
            const alcak = await alcakMi(page);
            expect(alcak, 'alçak yerleşim yalnız küçük telefonda').toBe(h < 460 && w < 640 && w !== 844);
            await expect(page.locator('.aa-player-chip .aa-sandal')).toHaveCount(alcak ? 0 : 8);       // alçakta sandallar üst üste biniyordu: liste
            for (const c of await page.locator('.aa-chip-yazi').all()) {
                if (alcak) await c.scrollIntoViewIfNeeded();
                await expect(c, 'adlar tam görünür').toBeInViewport({ ratio: alcak ? 0.97 : 1 });        // kayan listede konum tam piksele yuvarlanır (WebKit'te 0,3 px)
            }
            await kisi(7, 29);
            expect(await kusurlar(page), 'bekleme odası, 30 kaptan').toEqual([]);
            await expect(page.locator('#aa-start-btn')).toBeInViewport({ ratio: 1 });
            await startPlaying(page);
            await page.evaluate((u) => {
                document.querySelector('.aa-question-text').textContent = u.q;
                document.querySelectorAll('.aa-opt-text').forEach((e) => { e.textContent = u.o; });
                document.querySelector('#aa-my-gold').textContent = '1240';
                document.querySelector('#aa-my-stats').textContent = '42 / 50';
            }, EN_UZUN);
            expect(await kusurlar(page), 'soru (en uzun yazılarla)').toEqual([]);
            for (const s of ['.aa-question-text', '#aa-timer-num', '#aa-my-gold']) await expect(page.locator(s)).toBeInViewport({ ratio: 1 });
            for (let i = 0; i < 4; i++) await expect(page.locator('.aa-option-btn').nth(i)).toBeInViewport({ ratio: 1 });
            const ilkY = (await page.locator('.aa-options').boundingBox()).y;
            await tick(page, READ_MS);
            await page.evaluate(() => [...document.querySelectorAll('.aa-option-btn')].find((b) => !b.dogruMu).click());
            await settle(page);
            await expect(page.locator('.aa-splash.wrong')).toBeInViewport({ ratio: 1 });
            await page.evaluate((o) => { document.querySelector('.aa-splash-answer').textContent = 'Doğrusu: ' + o; }, EN_UZUN.o);     // soru rastgele gelir: en uzun doğruyla ölç
            expect(await kusurlar(page), 'yanlış (en uzun yazılarla)').toEqual([]);
            expect(Math.abs((await page.locator('.aa-options').boundingBox()).y - ilkY), 'yanlışta şıklar yerinden oynamaz').toBeLessThan(2);
            await tick(page, WRONG_LOCK[0] + 100);
            await tick(page, READ_MS);
            const y = (await page.locator('.aa-options').boundingBox()).y;
            await page.evaluate(() => [...document.querySelectorAll('.aa-option-btn')].find((b) => b.dogruMu).click());
            expect(await kusurlar(page), 'doğru').toEqual([]);
            expect(Math.abs((await page.locator('.aa-options').boundingBox()).y - y), 'doğruda şıklar yerinden oynamaz').toBeLessThan(2);
            await tick(page, 1000);
            await expect(page.locator('.aa-chest-box')).toHaveCount(3);
            expect(await kusurlar(page), 'sandıklar').toEqual([]);
            if (await page.locator('.aa-tahta-btn').isVisible()) {
                await page.locator('.aa-tahta-btn').click();
                await expect(page.locator('.aa-tahta-kaptan')).toHaveCount(10);
                expect(await kusurlar(page), 'tahta görünümü').toEqual([]);
                await page.locator('.aa-tahta-btn').click();
            }
            for (const k of await page.locator('.aa-chest-box').all()) {
                const b = await k.boundingBox();
                expect(Math.min(b.width, b.height), 'sandık boyu ' + JSON.stringify(b)).toBeGreaterThanOrEqual(sandik);
            }
            await forceLastBucket(page);
            await expect(page.locator('.aa-target-box')).toHaveCount(3);
            expect(await kusurlar(page), 'sandallar').toEqual([]);
            await page.locator('.aa-target-box').nth(1).click();
            await expect(page.locator('.aa-continue-btn')).toBeInViewport({ ratio: 1 });
            expect(await kusurlar(page), 'dalga sonucu').toEqual([]);
            await page.locator('.aa-end-btn').click();
            await expect(page.locator('.aa-onay-evet')).toBeInViewport({ ratio: 1 });
            await page.locator('.aa-onay-evet').click();
            await expect(page.locator('.aa-podium-slot')).toHaveCount(3);
            await settle(page);
            await expect(page.locator('.aa-takilan')).toBeInViewport({ ratio: 1 });
            expect(await kusurlar(page), 'kürsü').toEqual([]);
        });
    }
});

// ── Adlar okunur ── (kürsüde birincinin adı "Muha…" diye kesiliyor, listede "Muhamm / ed" diye bölünüyordu)
test.describe('adlar', () => {
    const ADLAR = ['Muhammed', 'Zeynep Naz', 'Hümeyra', 'Abdullah', 'Yusuf Eymen', 'Ahmet Yılmaz', 'Bedirhan', 'Muhammet', 'Asya Yıldız', 'Gökdeniz', 'Ömer Asaf', 'Kerem Kaya'];
    const BOY = [[1366, 768], [1366, 625], [1280, 720], [1024, 768], [1920, 945], [768, 1024], [390, 664], [360, 640], [320, 568], [844, 390], [667, 375], [568, 320]];
    // Kesilen, ortadan bölünen, ikiden çok satıra inen ya da 14 px'ten küçük yazılan adlar (boş olmalı)
    const kusurlu = (page, sec) => page.evaluate((q) => {
        const o = [], a = document.createRange();
        const es = [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length);
        for (const e of es) {
            const t = e.firstChild, ad = t.textContent, b = parseFloat(getComputedStyle(e).fontSize);
            a.selectNodeContents(e);
            if (a.getBoundingClientRect().width > e.getBoundingClientRect().width + 0.6 || e.scrollHeight > e.clientHeight + b * 0.4) o.push('kesik: ' + ad);
            if (a.getClientRects().length > 2) o.push('ikiden çok satır: ' + ad);
            if (b < 14) o.push('küçük: ' + ad + ' ' + b);
            let i = 0;
            for (const s of ad.split(' ')) { a.setStart(t, i); a.setEnd(t, i + s.length); if (a.getClientRects().length > 1) o.push('bölük: ' + ad); i += s.length + 1; }
        }
        return es.length ? o : ['ad yok'];
    }, sec);
    const gez = async (page, sec, nerede, ek) => {
        for (const [w, h] of BOY) {
            await page.setViewportSize({ width: w, height: h });
            await expect.poll(() => kusurlu(page, sec), { message: `${nerede} ${w}x${h}` }).toEqual([]);
            if (ek) await ek(`${w}x${h}`);
        }
    };
    // Linux ve Android yazıyı biraz geniş çizer
    const genis = (page) => page.addStyleTag({ content: '.aa-sahne * { letter-spacing: .02em !important; }' });

    test('bekleme odasında adlar kesilmez, sözcük ortasından bölünmez', async ({ page }) => {
        test.setTimeout(90000);
        const code = await openLobby(page, { name: 'Muhammed' });
        await genis(page);
        for (let i = 0; i < 7; i++) await addBot(page, code, 'PB' + i, ADLAR[i], 0);
        await settle(page);
        await expect(page.locator('.aa-yuzen .aa-player-chip')).toHaveCount(8);
        await gez(page, '.aa-chip-name', 'sandallı', async (boy) => {
            // Ad etiketi bölmenin içinde durur, komşu sandal üstüne binmez
            await expect.poll(() => page.evaluate(() => {
                const r = (e) => e.getBoundingClientRect(), g = r(document.querySelector('.aa-players-grid')), o = [];
                const k = [...document.querySelectorAll('.aa-player-chip')].map((c) => ({ ad: c.innerText, y: r(c.querySelector('.aa-chip-yazi')), s: r(c.querySelector('.aa-tekne')) }));
                k.forEach((a) => {
                    if (a.y.bottom > g.bottom + 1 || a.y.left < g.left - 1 || a.y.right > g.right + 1) o.push('kırpık: ' + a.ad);
                    if (k.some((b) => b !== a && b.s.left < a.y.right && b.s.right > a.y.left && b.s.top < a.y.bottom && b.s.bottom > a.y.top)) o.push('üst üste: ' + a.ad);
                });
                return o;
            }), { message: 'sandallar ' + boy }).toEqual([]);
        });
        for (let i = 7; i < 29; i++) await addBot(page, code, 'PB' + i, ADLAR[i % 12], 0);
        await settle(page);
        await expect(page.locator('.aa-player-chip')).toHaveCount(30);
        await gez(page, '.aa-chip-name', 'liste');
    });

    test('kürsüde ilk üçün adı tam okunur; en uzun ad da (16 harf) kesilmez', async ({ page }) => {
        test.setTimeout(90000);
        const code = await openLobby(page);
        await genis(page);
        await dbSet(page, ROOMS + code + '/state', 'FINISHED');
        await expect(page.locator('.aa-podium-slot')).toHaveCount(1);
        for (let i = 0; i < 12; i += 3) {
            for (let j = 0; j < 3; j++) await addBot(page, code, 'PB' + j, ADLAR[i + j], 12345 - j);
            await settle(page);
            await expect(page.locator('.rank-1 .aa-podium-name')).toHaveText(ADLAR[i]);
            await gez(page, '.aa-podium-name', 'kürsü');
        }
        await addBot(page, code, 'PB0', 'Abdurrahmanoğlu1', 12345);
        await settle(page);
        await expect(page.locator('.rank-1 .aa-podium-name')).toHaveText('Abdurrahmanoğlu1');
        for (const [w, h] of BOY) {
            await page.setViewportSize({ width: w, height: h });
            await expect.poll(async () => (await kusurlu(page, '.rank-1 .aa-podium-name')).filter((x) => !x.startsWith('bölük')), { message: `16 harf ${w}x${h}` }).toEqual([]);
        }
    });

    test('320 px\'te sıra satırında yalnız ad kısalır: sayı ve "altın fark" görünür', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 568 });
        const code = await openLobby(page);
        await genis(page);
        await addBot(page, code, 'PB0', 'Abdurrahmanoğlu', 12345);
        await startPlaying(page);
        const satir = page.locator('.aa-konum');
        await expect(satir).toHaveText('2. sıradasınönünde Abdurrahmanoğlu, 12345 altın fark');
        const son = await satir.evaluate((e) => {
            const k = e.getBoundingClientRect(), s = e.lastChild.lastChild.getBoundingClientRect(), a = e.querySelector('.aa-konum-ad').getBoundingClientRect();
            return { sag: k.right - s.right, tam: e.lastChild.lastChild.scrollWidth <= e.lastChild.lastChild.clientWidth + 1, ad: a.width };
        });
        expect(son.sag, 'satır sonu kartın içinde').toBeGreaterThanOrEqual(0);
        expect(son.tam).toBe(true);
        expect(son.ad, 'addan da birkaç harf kalır').toBeGreaterThan(40);
    });
});

// ── Öğretmenin tahtası ──
test('sıralamayı büyüt: ilk on kaptan büyür, soru bekler, veritabanına hiçbir şey yazılmaz', async ({ page }) => {
    const code = await openLobby(page);
    for (let i = 0; i < 12; i++) await addBot(page, code, 'PB' + i, 'Kaptan ' + i, i * 10);
    await startPlaying(page);
    await tick(page, READ_MS);
    const soru = await page.locator('.aa-question-text').textContent();
    const once = await page.evaluate(() => window.__rtdb.writes.length);
    await page.locator('.aa-tahta-btn').click();
    await expect(page.locator('.aa-tahta-kaptan')).toHaveCount(10);
    await expect(page.locator('.aa-question-card')).toBeHidden();
    const adlar = () => page.evaluate(() => [...document.querySelectorAll('.aa-tahta-kaptan')].sort((a, b) => a.querySelector('.aa-tahta-sira').textContent - b.querySelector('.aa-tahta-sira').textContent).slice(0, 2).map((e) => e.querySelector('.aa-tahta-ad').textContent));
    expect(await adlar()).toEqual(['Kaptan 11', 'Kaptan 10']);
    await page.keyboard.press('1');
    await expect(page.locator('.aa-splash'), 'tahta açıkken tuş cevap vermez').toHaveCount(0);
    expect(await page.evaluate(() => window.__rtdb.writes.length), 'tahta yalnız bu ekranda').toBe(once);
    await dbSet(page, ROOMS + code + '/players/PB3/gold', 500);
    await settle(page);
    expect(await adlar()).toEqual(['Kaptan 3', 'Kaptan 11']);
    await page.locator('.aa-tahta-btn').click();
    await expect(page.locator('.aa-question-text')).toHaveText(soru);
    await expect(page.locator('.aa-question-card')).toBeVisible();
    await answer(page, 'correct');
    await expect(page.locator('.aa-splash.correct')).toBeVisible();
});

test('katılan öğrencide sıralamayı büyütme düğmesi yok; son ekranda en çok takıldığı soru yazar', async ({ page }) => {
    const code = await openLobby(page);
    await addBot(page, code, 'PH', 'Öğretmen', 0);
    await dbSet(page, ROOMS + code + '/hostId', 'PH');
    await settle(page);
    await dbSet(page, ROOMS + code + '/endsAt', Date.UTC(2026, 0, 1, 9, 10));
    await dbSet(page, ROOMS + code + '/state', 'PLAYING');
    await expect(page.locator('.aa-question-card')).toBeVisible();
    await expect(page.locator('.aa-tahta-btn')).toHaveCount(0);
    await expect(page.locator('.aa-end-btn')).toHaveCount(0);
    await tick(page, READ_MS);
    const soru = await page.locator('.aa-question-text').textContent();
    const dogru = await page.locator('.aa-opt-text').nth(await correctPos(page)).textContent();
    await answer(page, 'wrong');
    await dbSet(page, ROOMS + code + '/state', 'FINISHED');
    await expect(page.locator('.aa-takilan')).toHaveText('En çok takıldığın soru: ' + soru + ' Doğrusu: ' + dogru);
});

// ── Resim ve ağ ──
test('resimler hiç inmezse oyun yine oynanır ve durmadan istek gitmez', async ({ page }) => {
    let istek = 0;
    await page.route(/assets\/images\/oyun\//, (r) => { istek++; r.abort(); });
    await openLobby(page);
    await startPlaying(page);
    const bir = async () => { await tick(page, READ_MS); await answer(page, 'correct'); await tick(page, 1000); await expect(page.locator('.aa-chest-box')).toHaveCount(3); };
    for (let i = 0; i < 4; i++) { await bir(); await tick(page, 2000); await tick(page, 4000); await page.locator('.aa-chest-box').nth(1).click(); if (await page.locator('.aa-target-box').count()) await page.locator('.aa-target-box').first().click(); await page.locator('.aa-continue-btn').click(); }
    const ilk = istek;
    expect(await page.evaluate(() => [...document.querySelectorAll('.aa-sahne img')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.naturalWidth && e.complete).length), 'kırık resim simgesi görünmez').toBe(0);
    for (let i = 0; i < 3; i++) { await bir(); await page.locator('.aa-chest-box').first().click(); if (await page.locator('.aa-target-box').count()) await page.locator('.aa-target-box').first().click(); await page.locator('.aa-continue-btn').click(); }
    expect(istek - ilk, 'inmeyen resim yeniden yeniden istenmez').toBeLessThan(12);
});

test('resim inmeyince telefonda düğmeler boş kare kalmaz, üst çubuktaki sayılar yapışmaz', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.route(/assets\/images\/oyun\//, (r) => r.abort());
    await openLobby(page);
    await startPlaying(page);
    await expect(page.locator('.aa-end-btn'), 'yeniden denenirken de yazar').toHaveText(/Bitir$/);
    const bak = async (nerede) => {
        for (const [d, soz] of [['.aa-end-btn', 'Bitir'], ['.aa-leave-btn', 'Ayrıl']]) {
            await expect(page.locator(d + ' .aa-kisa-soz'), nerede).toBeVisible();
            await expect(page.locator(d + ' .aa-kisa-soz')).toHaveText(soz);
            const k = await page.locator(d).boundingBox();
            expect(Math.min(k.width, k.height), nerede + ' ' + soz).toBeGreaterThanOrEqual(44);
            expect(k.x + k.width).toBeLessThanOrEqual(390);
        }
        const bosluk = await page.evaluate(() => { const s = (q) => document.querySelector(q).getBoundingClientRect(); return [s('#aa-my-stats').left - s('#aa-my-gold').right, s('#aa-timer-num').left - s('#aa-my-stats').right]; });
        for (const b of bosluk) expect(b, nerede + ': sayılar arası boşluk ' + bosluk).toBeGreaterThan(14);
    };
    await bak('ilk deneme');
    for (let i = 0; i < 3; i++) await tick(page, 3500);
    await expect(page.locator('.aa-leave-btn i.yok')).toHaveCount(1);
    await bak('üç denemeden sonra');
});

// ── Söz: ekranda emoji, İngilizce, para işareti ya da "çalma" sözü yok ──
test('bütün ekranlarda yalnız çocuk dili Türkçe', async ({ page }) => {
    const YASAK = /\p{Extended_Pictographic}|\$|\bçal(?!ış)|soygun|hırsız|\b(?:winner|gold|room|start|quick|play|host|steal|leaderboard|loading|continue|chest|score|you)\b/iu;
    const tara = async (nerede) => {
        const t = await page.evaluate(() => {
            const s = document.querySelector('.aa-sahne'), q = s.querySelector('.aa-question-card');
            const ek = [...s.querySelectorAll('[aria-label], [title], [placeholder]')].map((e) => [e.getAttribute('aria-label'), e.title, e.getAttribute('placeholder')].join(' ')).join(' ');
            return (s.innerText + ' ' + ek).replace(q ? q.querySelector('.aa-options').innerText : '\u0000', '');
        });
        expect(t.match(YASAK), nerede + ': ' + t).toBeNull();
    };
    await page.goto('/?oyun=altin-avi');
    await expect(page.locator('#aa-name-input')).toBeVisible();
    await tara('giriş');
    const code = await openLobby(page);
    await tara('bekleme');
    await addBot(page, code, 'PBOT1', 'Defne', 200);
    await startPlaying(page);
    await tara('soru');
    await tick(page, READ_MS);
    await answer(page, 'wrong');
    await settle(page);
    await tara('yanlış');
    await tick(page, WRONG_LOCK[0] + 100);
    await tick(page, READ_MS);
    await answer(page, 'correct');
    await tick(page, 1000);
    await tara('sandıklar');
    await forceLastBucket(page);
    await expect(page.locator('.aa-target-box')).toHaveCount(1);
    await tara('sandallar');
    await page.locator('.aa-target-box').first().click();
    await expect(page.locator('.aa-chest-result')).toBeVisible();
    await tara('dalga sonucu');
    await page.locator('.aa-leave-btn').click();
    await tara('ayrılma sorusu');
    await page.keyboard.press('Escape');
    await dbSet(page, ROOMS + code + '/state', 'FINISHED');
    await settle(page);
    await tara('kürsü');
});

// Soru bankası: doğru şık UZUNLUĞUYLA ele verilmemeli. Şıkların konumu çalışma anında karışıyor ama uzunluk
// karışmaz: bankada doğru şık %62 oranında TEK BAŞINA en uzundu (beraberlik dahil %79) ve "hep en uzun şıkkı
// seç" stratejisi okuyan dürüst oyuncudan çok altın topluyordu (simülasyon, 5 dk).
test.describe('soru bankası', () => {
    const loadBank = () => {
        const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'games', 'altin-avi-questions.js'), 'utf8');
        return new Function('window', src + '; return ALTIN_AVI_QUESTIONS;')({});
    };

    test('şekil geçerli: 4 tekil şık, doğru indeks aralıkta, tekrar eden soru yok, şık ≤ 45 karakter', () => {
        const bank = loadBank();
        expect(bank.length).toBeGreaterThanOrEqual(80);
        const texts = new Set();
        for (const q of bank) {
            expect(q.options, q.q).toHaveLength(4);
            expect(new Set(q.options).size, 'tekrar eden şık: ' + q.q).toBe(4);
            expect(q.correctIdx, q.q).toBeGreaterThanOrEqual(0);
            expect(q.correctIdx, q.q).toBeLessThan(4);
            for (const o of q.options) expect(o.length, 'çok uzun şık: ' + o).toBeLessThanOrEqual(45);
            expect(texts.has(q.q), 'tekrar eden soru: ' + q.q).toBe(false);
            texts.add(q.q);
        }
    });

    test('doğru şık en uzun şık olarak ele vermez (tek başına ≤ %27, beraberlik dahil ≤ %40)', () => {
        const bank = loadBank();
        let alone = 0;
        let withTies = 0;
        for (const q of bank) {
            const len = q.options.map((o) => o.length);
            const max = Math.max(...len);
            if (len[q.correctIdx] === max) {
                withTies++;
                if (len.filter((l) => l === max).length === 1) alone++;
            }
        }
        expect(alone / bank.length, `tek başına en uzun: ${alone}/${bank.length}`).toBeLessThanOrEqual(0.27);
        expect(withTies / bank.length, `beraberlik dahil en uzun: ${withTies}/${bank.length}`).toBeLessThanOrEqual(0.40);
    });
});
