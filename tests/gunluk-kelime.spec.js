/* ============================================
   Günlük Kelime — gerçek tarayıcıda: tahta hiçbir boyda düğmelerin, iletinin, klavyenin üstüne binmez; bilen çocuk hemen
   öteki dile geçse de sayfayı kapatsa da kendi sonucunu alır. Kayıt kuralları tarayıcısız: node tests/gunluk-kelime-motor.mjs
   Çalıştırma: npx playwright test tests/gunluk-kelime.spec.js
   ============================================ */
'use strict';

/* global todaysWord */
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const YOL = '/games/gunluk-kelime/index.html';
// Oyuna kalan çerçeve [en, boy] ← ekran; son üçünde yer yok: sayfa kayar ama hiçbir şey binmez
const CERCEVE = [
    [1334, 676], [1248, 634], [1334, 550], [736, 819], [358, 624], [358, 531], [328, 512], [288, 454], [828, 520],
    [635, 300], [552, 256], [288, 363],
];
const KAYAN = new Set(['635x300', '552x256', '288x363']);

function hataTopla(page) {
    const h = [];
    page.on('pageerror', (e) => h.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) h.push(m.text()); });
    return h;
}
/** Sayfa içinde: tahtanın bindiği öğeler, örtülen düğme ve tuşlar (her biri görünür yere kaydırılıp ortası ve kenarı yoklanır) */
function kusurlar() {
    const o = [], r = (e) => e.getBoundingClientRect(), T = r(document.getElementById('grid'));
    const oteki = [...document.querySelectorAll('#top h1, #streakChip, .modeBtn, #msg, .key')];
    for (const e of oteki) { const b = r(e); if (b.top < T.bottom - 0.5 && b.bottom > T.top + 0.5 && b.left < T.right - 0.5 && b.right > T.left + 0.5) o.push(`tahta "${e.textContent}" üstünde`); }
    for (const c of document.querySelectorAll('.cell')) { const b = r(c); if (b.width < 23.5 || Math.abs(b.width - b.height) > 1) { o.push(`kutu ${b.width}x${b.height}`); break; } }
    if (T.left < 0 || T.right > innerWidth) o.push('tahta yandan taşıyor');
    for (const e of document.querySelectorAll('.modeBtn, .key')) {
        e.scrollIntoView({ block: 'nearest' });
        const b = r(e);
        for (const [x, y] of [[b.left + b.width / 2, b.top + b.height / 2], [b.left + b.width / 2, b.bottom - 3], [b.left + b.width / 2, b.top + 3]]) if (!e.contains(document.elementFromPoint(x, y))) { o.push(`"${e.textContent}" basılamıyor`); break; }
    }
    scrollTo(0, 0);
    return o;
}

test('tahta on iki çerçeve boyunda, iki dilde ve geniş yazıda düğmelere ve klavyeye binmez; dönünce yenilenir', async ({ page }) => {
    const hatalar = hataTopla(page);
    await page.goto(YOL);
    await expect(page.locator('.cell')).toHaveCount(30);
    const sorun = [];
    for (const [width, height] of CERCEVE) {
        await page.setViewportSize({ width, height });       // sayfa yenilenmez: telefon dönmüş gibi
        for (const dil of ['en', 'tr']) {
            await page.evaluate((d) => document.querySelector(`.modeBtn[data-m="${d}"]`).click(), dil);
            for (const aralik of ['', '.05em']) {
                await page.evaluate((a) => { document.body.style.letterSpacing = a; dispatchEvent(new Event('resize')); }, aralik);
                const k = await page.evaluate(kusurlar);
                const kayan = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
                if (kayan > 20 && !KAYAN.has(`${width}x${height}`) && !aralik) k.push(`sayfa ${kayan} px kayıyor`);
                if (k.length) sorun.push(`${width}x${height} ${dil} ${aralik || 'olağan'}: ${k.slice(0, 4).join(' · ')}`);
            }
        }
    }
    expect(sorun).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('kelimeyi bil, hemen English\'e bas: kendi kelimen görünür, İngilizce cevap görünmez; hemen kapatan puanını yitirmez', async ({ page }) => {
    const hatalar = hataTopla(page);
    await page.setViewportSize({ width: 358, height: 531 });
    await page.goto(YOL);
    await expect(page.locator('.cell')).toHaveCount(30);
    const [tr, en] = await page.evaluate(() => [todaysWord('tr')[0], todaysWord('en')[0]]);
    // Ş, İ gibi harfler Playwright'ın klavyesinde tuş değildir: ekrandaki tuşlara basılır
    for (const h of [...tr, 'GİR']) await page.locator('.key').getByText(h, { exact: true }).click();
    await page.locator('.modeBtn[data-m="en"]').click();
    await expect(page.locator('#endVeil')).toBeVisible();
    await expect(page.locator('#endTitle')).toHaveText('1. denemede buldun!');
    await expect(page.locator('#meaningBox')).toContainText(tr);
    await expect(page.locator('#meaningBox')).not.toContainText(en);
    await page.locator('#endOk').click();
    // İngilizceyi de bil, pencereyi beklemeden sayfadan çık
    await page.keyboard.type(en);
    await page.keyboard.press('Enter');
    await page.goto('about:blank');
    await page.goto(YOL);
    await expect(page.locator('#streakChip')).toContainText('1');
    const [ist, kuyruk] = await page.evaluate(() => ['gunlukkelime_stats', 'bilnet_score_queue'].map((k) => JSON.parse(localStorage.getItem(k))));
    expect([ist.plays, ist.wins, ist.streak, ist.best, ist.dist]).toEqual([2, 2, 1, 300, [2, 0, 0, 0, 0, 0]]);
    expect(kuyruk.map((k) => [k.gameId, k.score, k.stats.mode])).toEqual([['gunluk-kelime', 300, 'tr'], ['gunluk-kelime', 300, 'en']]);
    expect(hatalar).toEqual([]);
});

test.describe('sitenin içinde', () => {
    test.use({ hasTouch: true });
    test('küçük telefonda ve basık okul ekranında "English"in altına dokununca dil değişir', async ({ page, context }) => {
        await seedGuest(context, ['gunluk-kelime']);
        for (const [width, height] of [[390, 664], [320, 568], [1366, 625]]) {
            await page.setViewportSize({ width, height });
            await page.goto('/?oyun=gunluk-kelime');
            const oyun = page.frameLocator('#game-area iframe'), dugme = oyun.locator('.modeBtn[data-m="en"]');
            await expect(oyun.locator('.cell')).toHaveCount(30);
            await dugme.scrollIntoViewIfNeeded();
            const b = await dugme.boundingBox();
            await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height - 3);
            await expect(dugme, `${width}x${height}`).toHaveClass(/\bon\b/);
            await expect(oyun.locator('.cell')).toHaveCount(24);
        }
    });
});
