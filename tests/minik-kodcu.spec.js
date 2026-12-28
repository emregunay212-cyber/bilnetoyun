/* ============================================
   Minik Kodcu testleri — kurallar tarayıcısız: tests/minik-kodcu-motor.mjs
   --------------------------------------------
   Yaş seçimi, fareyle ve klavyeyle bölüm bitirme, kendiliğinden sonraki bölüm, engelde başa dönüş, kayıt, ekranda yazı olmaması, masaüstü boylarında sığma.
   Çalıştırma: npm run test:minik-kodcu
   ============================================ */
/* global MinikMotor, Progress */
'use strict';

const { hubTesti, oyunuAc, expect } = require('./helpers/hub-oyunu');

const test = hubTesti('minik-kodcu');
const TUS = { U: 'ArrowUp', R: 'ArrowRight', D: 'ArrowDown', L: 'ArrowLeft' };
const kap = (page) => page.locator('.mk-kap');
const cozum = (page) => page.evaluate(() => { const k = document.querySelector('.mk-kap').dataset; return MinikMotor.kur(+k.yas, k.bolum - 1).cozum(); });

async function yasSec(page, yas) {
    await oyunuAc(page, 'minik-kodcu');
    await page.locator(`.mk-kart[data-yas="${yas}"]`).click();
    await expect(kap(page)).toHaveAttribute('data-ekran', 'oyun');
}
async function bitir(page, bas) {
    for (const [i, y] of (await cozum(page)).entries()) {
        await expect(kap(page)).toHaveAttribute('data-hal', 'dur');
        await bas(y);
        await expect(page.locator('.mk-kod')).toHaveCount(i + 1);
    }
}

// 16 bölümün hepsi oynanır; iki yarı yan yana koşsun diye ikinci test kayıttan 9. bölümle başlar
async function bolumler(page, bas, son) {
    for (let b = bas; b <= son; b++) {
        await expect(kap(page)).toHaveAttribute('data-bolum', String(b));
        await bitir(page, (y) => page.locator('.mk-tus.mk-' + y).click());
    }
}

test('3 yaş fareyle ilk yarı: bölümler kendiliğinden geçer', async ({ page }) => {
    test.setTimeout(90000);
    await yasSec(page, 3);
    await expect(page.locator('.mk-tus:visible')).toHaveCount(1);
    await bolumler(page, 1, 8);
    await expect(kap(page)).toHaveAttribute('data-bolum', '9');
});

test('3 yaş fareyle ikinci yarı: sonunda kupa ve üç yıldız', async ({ page }) => {
    test.setTimeout(90000);
    await page.addInitScript(() => { if (!localStorage.getItem('minikkodcu_ilerleme')) localStorage.setItem('minikkodcu_ilerleme', JSON.stringify({ v: 1, y: { 3: 8 }, b: {} })); });
    await yasSec(page, 3);
    await bolumler(page, 9, await page.evaluate(() => MinikMotor.say(3)));
    await expect(kap(page)).toHaveAttribute('data-ekran', 'giris');
    await expect(page.locator('.mk-kart[data-yas="3"] .mk-kupa')).toBeVisible();
    await expect(page.locator('#level-complete')).toBeHidden();
    expect(await page.evaluate(() => Progress.getLevelStars('minik-kodcu', 1))).toBe(3);
});

test('4 yaş: engele giden Zıp başa döner ve şerit boşalır; sonra klavyeyle biter, kaldığı yer saklanır', async ({ page }) => {
    await yasSec(page, 4);
    await expect(page.locator('.mk-tus:visible')).toHaveCount(4);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.mk-kod')).toHaveCount(1);
    await expect(kap(page)).toHaveAttribute('data-hal', 'dur');
    await page.keyboard.press('ArrowUp');                          // birinci bölümde yukarıda engel var
    await expect(page.locator('.mk-durum')).toHaveText(/başa döndü/);
    await expect(page.locator('.mk-kod')).toHaveCount(0);
    await bitir(page, (y) => page.keyboard.press(TUS[y]));
    await expect(kap(page)).toHaveAttribute('data-bolum', '2');
    await page.locator('.mk-ev').click();
    await page.locator('.mk-kart[data-yas="4"]').click();
    await expect(kap(page)).toHaveAttribute('data-bolum', '2');
});

test('tahtalar resimden gelir: sayfa geç inerse önce düz kare görünür, inince yerini yaprağa bırakır', async ({ page }) => {
    let birak;
    const kapi = new Promise((r) => { birak = r; });
    await page.route(/minik-kodcu\/kare[^/]*\.webp/, async (r) => { await kapi; await r.continue(); });
    await page.goto('/?oyun=minik-kodcu', { waitUntil: 'domcontentloaded' });      // bekleyen resim sayfanın "load" olayını da bekletir
    await page.locator('.mk-kart[data-yas="3"]').click();
    await expect(kap(page)).toHaveAttribute('data-ekran', 'oyun');
    // Düz karenin rengindeki piksel sayısı (js/games/minik-kodcu.js DUZ.bahce)
    const duz = () => page.evaluate(() => {
        const t = document.querySelector('.mk-kap canvas'), p = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
        let n = 0;
        for (let i = 0; i < p.length; i += 4) if (p[i] === 0x8C && p[i + 1] === 0xCB && p[i + 2] === 0x5A) n++;
        return n;
    });
    await expect.poll(duz).toBeGreaterThan(2000);
    birak();
    await expect.poll(duz).toBeLessThan(200);
});

test('fındık bölümü: dost yok, sayaç her fındıkta dolar, kazada boşalır, son fındıkta biter', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('minikkodcu_ilerleme', JSON.stringify({ v: 1, y: { 4: 8 }, b: {} })));
    await yasSec(page, 4);
    await expect(kap(page)).toHaveAttribute('data-bolum', '9');
    const dolu = page.locator('.mk-findik.dolu');
    await expect(page.locator('.mk-findik')).toHaveCount(3);
    await page.keyboard.press('ArrowRight');
    await expect(dolu).toHaveCount(1);
    await expect(kap(page)).toHaveAttribute('data-hal', 'dur');
    await page.keyboard.press('ArrowRight');                       // sağda engel var
    await expect(dolu).toHaveCount(0);
    await expect(kap(page)).toHaveAttribute('data-hal', 'dur');
    await bitir(page, (y) => page.keyboard.press(TUS[y]));
    await expect(dolu).toHaveCount(3);
    await expect(kap(page)).toHaveAttribute('data-bolum', '10');
});

test('yürüyen belli: Zıp işaretle gezer, bölüm başında öne çıkar, ilk basış beklemez', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('minikkodcu_ilerleme', JSON.stringify({ v: 1, y: { 4: 16 }, b: {} })));
    await yasSec(page, 4);
    // Yıldızın ve halkanın sarısı (js BEN) tahtanın hangi yarısında toplanıyor? Karartma, sahnenin boş köşesinden okunur
    const oku = () => page.evaluate(() => {
        const t = document.querySelectorAll('.mk-kap canvas')[1], x = t.getContext('2d'), p = x.getImageData(0, 0, t.width, t.height).data;
        let n = 0, top = 0;
        for (let i = 0; i < p.length; i += 4) if (p[i] === 0xFF && p[i + 1] === 0xC2 && p[i + 2] === 0x1F && p[i + 3] === 255) { n++; top += (i / 4) % t.width; }
        return { n, yer: top / n / t.width, karanlik: p[(t.width * (t.height - 2) + 2) * 4 + 3] };
    });
    await expect.poll(async () => (await oku()).karanlik).toBeGreaterThan(40);
    await page.keyboard.press('ArrowRight');                       // tanıtma sürerken basılır: hemen yürür
    await expect(page.locator('.mk-kod')).toHaveCount(1);
    await expect(kap(page)).toHaveAttribute('data-hal', 'dur');
    await expect.poll(async () => (await oku()).karanlik).toBe(0);
    const a = await oku();
    expect(a.n).toBeGreaterThan(200);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.mk-kod')).toHaveCount(2);
    await expect(kap(page)).toHaveAttribute('data-hal', 'dur');
    await expect.poll(async () => (await oku()).yer).toBeGreaterThan(a.yer + 0.05);
    await expect(page.locator('.mk-ben')).toBeVisible();
});

test('iki hayvan: biri yiyeceğini almadan bölüm bitmez; ikisine de sevdiği götürülünce geçer', async ({ page }) => {
    const n = 16;
    await page.addInitScript((k) => localStorage.setItem('minikkodcu_ilerleme', JSON.stringify({ v: 1, y: { 4: k }, b: {} })), n);
    await yasSec(page, 4);
    await expect(kap(page)).toHaveAttribute('data-bolum', String(n + 1));
    const b = await page.evaluate((k) => { const T = MinikMotor.kur(4, k); return { ister: T.dostlar.map((d) => T.esyalar[d.ister].ad), sever: T.dostlar.map((d) => MinikMotor.SEVER[d.ad]) }; }, n);
    expect(b.ister).toHaveLength(2);
    expect(b.ister).toEqual(b.sever);
    expect(b.ister[0]).not.toBe(b.ister[1]);
    const yol = await cozum(page);
    for (const [i, y] of yol.entries()) {
        await expect(kap(page)).toHaveAttribute('data-hal', 'dur');
        await expect(kap(page)).toHaveAttribute('data-bolum', String(n + 1));
        await page.keyboard.press(TUS[y]);
        await expect(page.locator('.mk-kod')).toHaveCount(i + 1);
    }
    await expect(kap(page)).toHaveAttribute('data-bolum', String(n + 2));
});

for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [1536, 730]]) {
    test(`masaüstü ${w}×${h}: tuşlar ekranda ve büyük, birbirine binmez; ekranda yazı yok`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await yasSec(page, 5);
        const k = await kap(page).boundingBox(), t = [];
        for (const y of 'ULDR') t.push(await page.locator('.mk-tus.mk-' + y).boundingBox());
        for (const b of t) {
            expect(b.width).toBeGreaterThanOrEqual(90);
            expect(b.x >= k.x && b.y >= k.y && b.x + b.width <= k.x + k.width && b.y + b.height <= k.y + k.height).toBe(true);
        }
        t.push(await page.locator('.mk-ben').boundingBox());
        t.forEach((a, i) => t.slice(i + 1).forEach((b) => expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true)));
        expect(await page.evaluate(() => [...document.querySelectorAll('.mk-kap *')].filter((e) => !e.closest('.mk-durum') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && e.offsetParent).length)).toBe(0);
    });
}
