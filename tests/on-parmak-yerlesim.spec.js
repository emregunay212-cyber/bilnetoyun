/* On Parmak — yerleşim: dört mini oyun, seçici, satır ve kutu her ekran boyunda sığar */
'use strict';

const { opTestElma, OP_BOLUMLER, opOyun, opAc, opYaz, OP_BALON1, opBalon, opOyunBitene, OP_CANAVAR, opCanavar, OP_ELMA_N, OP_DORT, opBolumAc, opDikdortgen, opKesisir, opSekmeGizleGoster, opSatirSayisi, expect } = require('./helpers/on-parmak');

for (const [ad, vp] of [['masaüstü 1366×768', { width: 1366, height: 768 }], ['telefon 375×812', { width: 375, height: 812 }]]) {
    opTestElma.describe('OnParmak — dört mini oyun yerleşimi, ' + ad, () => {
        opTestElma('sahne üst kenarı dört oyunda aynı (±2 px); bölüm adı tam okunur; Caps bandı canları/sayacı/yönergeyi örtmez; "Oyun durdu" şeridi altta, hedefi örtmez, ≤ 2 satır', async ({ page, errors }) => {
            opTestElma.setTimeout(150000);
            await page.setViewportSize(vp);
            const ustler = [];
            let ilk = true;
            for (const [oyunAd, no] of OP_DORT()) {
                await opBolumAc(page, no, ilk);
                ilk = false;
                const kok = page.locator('.op-mini');
                await expect(kok).toHaveCount(1);
                const sahne = await opDikdortgen(kok);
                ustler.push(sahne.y);
                // Bölüm adı kesilmez (üç nokta yok), yatay taşma yok
                const adOlcu = await page.locator('.op-ilerleme__ad').evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight }));
                expect(adOlcu.sw, oyunAd + ': bölüm adı genişliği').toBeLessThanOrEqual(adOlcu.cw + 1);
                expect(adOlcu.sh, oyunAd + ': bölüm adı yüksekliği').toBeLessThanOrEqual(adOlcu.ch + 1);
                expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
                // Yönerge tek satır (sabit yükseklik), taşmaz
                const yon = page.locator('.op-yonerge');
                const yonOlcu = await yon.evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth }));
                expect(yonOlcu.sw, oyunAd + ': yönerge tek satıra sığar').toBeLessThanOrEqual(yonOlcu.cw + 1);
                const hud = await page.locator('.op-mini__hud > *').evaluateAll((d) => d.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; }));
                const yonR = await opDikdortgen(yon);
                // Caps bandı: canları, sayacı ve yönergeyi örtmez
                await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: true }));
                await expect(page.locator('.op-caps')).toBeVisible();
                const caps = await opDikdortgen(page.locator('.op-caps'));
                for (const h of [...hud, ...(await yon.isVisible() ? [yonR] : [])]) expect(opKesisir(caps, h), oyunAd + ': Caps bandı ' + JSON.stringify(h)).toBe(false);
                expect(caps.b).toBeLessThanOrEqual(sahne.b + 1);
                await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));
                await expect(page.locator('.op-caps')).toBeHidden();
                // Oyun durdu şeridi: sahnenin alt yarısında, HUD'u ve hedefi örtmez, telefonda en çok 2 satır
                await opSekmeGizleGoster(page);
                const devam = page.locator('.op-mini__devam');
                await expect(devam).toBeVisible();
                const d = await opDikdortgen(devam);
                expect(d.y, oyunAd + ': şerit alt yarıda').toBeGreaterThanOrEqual(sahne.y + sahne.h / 2 - 1);
                for (const h of hud) expect(opKesisir(d, h)).toBe(false);
                const hedefSec = { balon: '.op-balon__b.is-hedef .op-balon__govde', canavar: '.op-canavar__kelime', baloncuk: null, elma: null }[oyunAd];
                if (hedefSec) expect(opKesisir(d, await opDikdortgen(page.locator(hedefSec))), oyunAd + ': hedef örtülmez').toBe(false);
                expect(await opSatirSayisi(devam.locator('strong')) + 0).toBe(1);
                const satir = await devam.evaluate((e) => {
                    const r = document.createRange();
                    r.selectNodeContents(e);
                    // İki yazı boyu aynı taban çizgisinde: ortaları 10 px'ten yakınsa aynı satır
                    const orta = [...r.getClientRects()].filter((q) => q.width > 0 && q.height > 4).map((q) => (q.top + q.bottom) / 2).sort((a, b) => a - b);
                    return orta.filter((y, i) => !i || y - orta[i - 1] > 10).length;
                });
                expect(satir, oyunAd + ': şerit satır sayısı').toBeLessThanOrEqual(vp.width < 600 ? 2 : 1);
                await page.evaluate(() => window.__opTus('Shift', 'ShiftLeft'));
                await expect(devam).toBeHidden();
            }
            expect(Math.max(...ustler) - Math.min(...ustler), 'sahne üstleri ' + ustler.join(', ')).toBeLessThanOrEqual(2);
            errors.assertClean();
        });
    });
}

opTestElma.describe('OnParmak — mini oyunlar: isabet işareti, duyurular, sonuç şeridi', () => {
    opTestElma('Balon: doğru harfte balonun üstünde onay; can kaybı ve "Oyun durdu" canlı bölgeye; sonuç duyurusu ezilmez; bitince "Oyun durdu" HİÇ görünmez', async ({ page, errors }) => {
        opTestElma.setTimeout(120000);
        await opAc(page, OP_BALON1, OP_ELMA_N);
        const canli = page.locator('.op-canli');
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await expect(page.locator('.op-balon__b.is-tamam')).toHaveCount(1);
        await expect(page.locator('.op-balon__b.is-tamam .op-balon__tik')).toBeVisible();
        await expect(page.locator('.op-balon__b:not(.is-tamam) .op-balon__tik').first()).toBeHidden();
        await opSekmeGizleGoster(page);
        await page.clock.runFor(60);
        await expect(canli).toHaveText('Oyun durdu. Devam etmek için bir tuşa bas.');
        await page.evaluate(() => window.__opTus('Shift', 'ShiftLeft'));
        for (let i = 0; i < 60 && (await opBalon(page).getAttribute('data-can')) === '3'; i++) await page.clock.runFor(500);
        await page.clock.runFor(60);
        await expect(canli).toHaveText('Pof! Yastığa oturdun. 2 can kaldı.');
        await opOyunBitene(page);
        await page.clock.runFor(60);
        await expect(canli).toContainText('Bölüm ' + OP_BALON1);                // son can: yalnız sonuç duyurusu
        await expect(canli).not.toContainText('can kaldı');
        // Bitişten sonra sekme dönüşü: kart yok, duyuru sonuçta kalır
        await opSekmeGizleGoster(page);
        await page.clock.runFor(60);
        await expect(page.locator('.op-mini__devam')).toBeHidden();
        await expect(canli).toContainText('Bölüm ' + OP_BALON1);
        errors.assertClean();
    });

    opTestElma('Canavar: "Yün" etiketli sayaç (kalan yün); yazılan kutuda onay rozeti; temas duyurulur', async ({ page, errors }) => {
        opTestElma.setTimeout(120000);
        await opAc(page, OP_CANAVAR, OP_ELMA_N);
        await expect(page.locator('.op-canavar__guc-ad')).toHaveText('Yün');
        await expect(page.locator('.op-canavar__guc-ad')).toBeVisible();
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        const rozet = await page.locator('.op-canavar__kutu.is-yazildi').first().evaluate((e) => ({
            once: getComputedStyle(e, '::before').content, sonra: getComputedStyle(e, '::after').content,
            sonraKenar: getComputedStyle(e, '::after').borderRightWidth }));
        expect(rozet.once).not.toBe('none');
        expect(rozet.sonra).not.toBe('none');
        expect(parseFloat(rozet.sonraKenar)).toBeGreaterThan(1);
        for (let i = 0; i < 80 && (await opCanavar(page).getAttribute('data-can')) === '3'; i++) await page.clock.runFor(500);
        await page.clock.runFor(60);
        await expect(page.locator('.op-canli')).toHaveText('Yumak seni hoplattı. 2 can kaldı.');
        errors.assertClean();
    });

    opTestElma('sonuç şeridi telefonda (375 px): parçalar bölünmez, son parça ("sn") tek başına satırda kalmaz; sahnedeki sayaç bitişte tam', async ({ page, errors }) => {
        opTestElma.setTimeout(120000);
        await page.setViewportSize({ width: 375, height: 812 });
        await opAc(page, OP_CANAVAR, OP_ELMA_N);
        await opYaz(page, 'oyun', 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        const parca = await page.locator('.op-serit__parca').evaluateAll((d) => d.map((e) => {
            const r = e.getBoundingClientRect();
            return { t: e.textContent, ust: Math.round(r.top), h: r.height, satir: e.getClientRects().length };
        }));
        expect(parca.map((p) => p.t.replace(/ ·$/, '')).at(-1)).toMatch(/sn$/);
        for (const p of parca) expect(p.satir, p.t).toBe(1);                       // parça içinde bölünme yok
        const son = parca.at(-1);
        expect(parca.filter((p) => p.ust === son.ust).length, 'son parça yetim değil: ' + JSON.stringify(parca)).toBeGreaterThanOrEqual(2);
        await expect(page.locator('.op-canavar__guc-sayi')).toHaveText('0/' + OP_BOLUMLER[OP_CANAVAR - 1].metin.split(' ').length);
        errors.assertClean();
    });
});
