// Fizik Fırlatma: soruyla palamut kazanma, çekip bırakma, bölüm akışı, her ekranda sığma. Fizik: fizik-firlatma-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, LEVELS, BILGI, STATS, V, ex, ey, cekmeBoyu, startLevel, FizikMotor, GORSEL */
async function ac(page) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    await page.goto('/games/fizik-firlatma/index.html');
    await page.evaluate(() => GORSEL.hazir);
    return hatalar;
}
/** Açık soruyu bilerek (ya da bilmeyerek) yanıtlar */
async function yanit(page, dogru) {
    await expect(page.locator('#aqOpts button:enabled')).toHaveCount(3);
    const i = await page.evaluate(() => {
        const q = document.getElementById('aqQ').textContent, o = [...document.querySelectorAll('#aqOpts button')].map((b) => b.textContent);
        const m = q.match(/^(\d+) ([+−×]) (\d+)/), f = BILGI.find((x) => x[0] === q);
        return o.indexOf(f ? f[1] : String({ '+': +m[1] + +m[3], '−': m[1] - m[3], '×': m[1] * m[3] }[m[2]]));
    });
    expect(i, 'doğru şık şıkların arasında').toBeGreaterThanOrEqual(0);
    await page.locator('#aqOpts button').nth(dogru ? i : (i + 1) % 3).click();
    await expect(page.locator('#aqOpts .right')).toHaveCount(1);
}
const oyunda = (page) => expect.poll(() => page.evaluate(() => G.state), { timeout: 8000 }).toBe('playing');
/** Sorusuz oyuna geçer */
const hazirla = (page, no, palamut) => page.evaluate(([n, p]) => {
    startLevel(n); G.nesil++; document.getElementById('ammoVeil').classList.remove('show'); G.ammo = p; G.state = 'playing';
}, [no, palamut]);
/** Fareyle çeker: açı ve kuvvete karşılık gelen kadar */
async function cek(page, aci, kuvvet, birak = true) {
    const v = page.viewportSize(), boy = await page.evaluate(() => cekmeBoyu()), r = aci * Math.PI / 180, x = v.width * 0.7, y = v.height * 0.45;
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x - Math.cos(r) * boy * kuvvet / 100, y + Math.sin(r) * boy * kuvvet / 100, { steps: 4 });
    if (birak) await page.mouse.up();
}

test('ilk bölüm baştan sona: üç soru, çek-bırak, üç yıldız, sıradaki bölüm, kayıt', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('.lvlBtn:not(.lockedL)')).toHaveCount(1);
    await page.locator('.lvlBtn').first().click();
    for (let i = 1; i <= 3; i++) { await expect(page.locator('#aqBas')).toContainText(`${i} / 3`); await yanit(page, true); }
    await oyunda(page);
    await expect(page.locator('#ammoChip')).toHaveText('3');
    const [aci, kuvvet] = await page.evaluate(() => {               // 30° ile hangi kuvvet yıldızı alır
        for (let k = 40; k <= 100; k++) { const D = FizikMotor.kur(LEVELS[0]); FizikMotor.at(D, 30, k); for (let n = 0; n < 700; n++) FizikMotor.adim(D); if (D.yildizlar[0].alindi) return [30, k + 1]; }
        return [0, 0];
    });
    await cek(page, aci, kuvvet, false);
    await expect(page.locator('#aciYaz')).toHaveText(aci + '°');
    expect(Math.abs(await page.evaluate(() => G.power) - kuvvet)).toBeLessThan(1);
    await page.mouse.up();
    await expect(page.locator('#starChip')).toHaveText('1/1', { timeout: 8000 });
    await expect(page.locator('.edu-toast.show')).toContainText('★★★ Sıradaki: 2. bölüm');
    await expect.poll(() => page.evaluate(() => G.lvlIdx), { timeout: 6000 }).toBe(1);
    await page.locator('#bQuitTop').click();                        // soru penceresi açıkken de menüye dönülür
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
    await expect(page.locator('.lvlBtn:not(.lockedL)')).toHaveCount(2);
    await page.reload();
    await expect(page.locator('.lvlBtn:not(.lockedL)'), 'kayıt kalıcı').toHaveCount(2);
    expect(await page.evaluate(() => STATS.stars[0])).toBe(3);
    expect(hatalar).toEqual([]);
});

test('palamut bitince oyun bitmez: yanlış yanıtta ve boş atışta yeni soru gelir', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('.lvlBtn').first().click();
    for (let i = 0; i < 3; i++) await yanit(page, false);
    await yanit(page, true);                                        // hiç palamut kazanamadı → dördüncü soru
    await oyunda(page);
    expect(await page.evaluate(() => G.ammo)).toBe(1);
    await cek(page, 80, 30);                                        // boşa atış
    await expect(page.locator('#aqBas')).toContainText('Palamut bitti', { timeout: 10000 });
    await expect(page.locator('#endVeil')).not.toHaveClass(/show/);
    await yanit(page, true);
    await oyunda(page);
    expect(hatalar).toEqual([]);
});

test('dokunup bırakmak ve yarıda kesilen dokunuş atış sayılmaz; klavyeyle de oynanır', async ({ page }) => {
    const hatalar = await ac(page);
    await hazirla(page, 1, 3);
    await page.mouse.click(400, 300);
    await page.evaluate(() => { const cv = document.getElementById('cv'), o = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, clientX: x, clientY: y, bubbles: true })); o('pointerdown', 400, 300); o('pointermove', 300, 360); o('pointercancel', 300, 360); });
    expect(await page.evaluate(() => [G.ammo, G.state, G.drag])).toEqual([3, 'playing', null]);
    const once = await page.evaluate(() => [G.angle, G.power]);
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowRight');
    const sonra = await page.evaluate(() => [G.angle, G.power]);
    expect(sonra[0] - once[0]).toBeCloseTo(2, 5); expect(sonra[1] - once[1]).toBeCloseTo(2, 5);
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');                             // uçarken ikinci atış yok
    expect(await page.evaluate(() => [G.ammo, G.state])).toEqual([2, 'flying']);
    expect(hatalar).toEqual([]);
});

test('üç yıldız ölçüsü: hakkı kadar atış 3, bir fazlası 2, daha fazlası 1', async ({ page }) => {
    await ac(page);
    const y = await page.evaluate(() => [0, 1, 2, 5].map((fazla) => { STATS.stars = {}; startLevel(3); G.atilan = LEVELS[3].atis + fazla; G.starsGot = 3; window.endLevel(true); G.nesil++; return STATS.stars[3]; }));
    expect(y).toEqual([3, 2, 1, 1]);
});

for (const [ad, w, h] of [['telefon dik', 360, 640], ['telefon yatay', 667, 375], ['tablet', 768, 1024], ['bilgisayar', 1366, 768]]) {
    test(`${ad}: bütün bölümler, menü ve en uzun soru ekrana sığar`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const tasan = () => page.evaluate(() => [...document.querySelectorAll('.lvlBtn, .oy-kart, .oy-sik, .oy-cip, #physLine, #bQuitTop, #aqQ')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 1);
        }).map((e) => (e.id || e.className) + ' ' + e.textContent.slice(0, 20)));
        await page.evaluate(() => { STATS.unlocked = 12; for (let i = 0; i < 12; i++) STATS.stars[i] = i % 4; window.renderMenu(); });
        expect(await tasan(), 'menü').toEqual([]);
        for (let i = 0; i < 12; i++) {
            await hazirla(page, i, 3);
            const dis = await page.evaluate(() => { const P = [[-2.6, 0], [0, 2.6], ...G.lvl.kutular.map(([, x, y]) => [x + 0.8, y]), ...G.lvl.yildizlar.map((s) => [s[0] + 0.5, s[1] + 0.5])]; return P.filter(([x, y]) => ex(x) < 0 || ex(x) > V.w || ey(y) < 100 || ey(y) > V.h); });
            expect(dis, `${i + 1}. bölüm ekranın dışında kalan`).toEqual([]);
        }
        expect(await tasan(), 'oyun').toEqual([]);
        for (const n of await page.evaluate(() => BILGI.map((_, i) => i))) {
            await page.evaluate((k) => { startLevel(11); document.getElementById('aqQ').textContent = BILGI[k][0]; [...document.querySelectorAll('#aqOpts button')].forEach((b, i) => { b.textContent = BILGI[k][i + 1]; }); }, n);
            expect(await tasan(), `soru ${n + 1}`).toEqual([]);
        }
        expect(hatalar).toEqual([]);
    });
}
