/* GEÇİCİ: On Parmak ekran görüntüleri ve ölçümler (gecici/on-parmak-ekran dalı; master'a girmez) */
'use strict';
const fs = require('fs');
const path = require('path');
const { opTest, expect, OP_BOLUMLER, OP_BALON1, OP_CANAVAR, OP_BALONCUK, opBolumSec, opOyun } = require('./helpers/on-parmak');
const CIKTI = process.env.CIKTI || 'cikti';
fs.mkdirSync(CIKTI, { recursive: true });
const no = (p) => OP_BOLUMLER.findIndex(p) + 1;
const ELMA = no((b) => b.oyun === 'elma');
// Gerçek (trusted) Türkçe Q tuş olayı: e.key Türkçe karakter, e.code fiziksel yer
async function bas(page, cdp, ch) {
    const t = await page.evaluate((c) => window.KlavyeDizilim.tusOf(c), ch);
    const mod = t.shift ? 8 : 0;
    if (t.shift) await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16, modifiers: 8 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, code: t.code, text: ch, modifiers: mod });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch, code: t.code, modifiers: mod });
    if (t.shift) await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
}
const EKRAN = {
    bilgisayar: { viewport: { width: 1366, height: 650 } },
    buyuk: { viewport: { width: 1920, height: 950 } },
    tahta: { viewport: { width: 1920, height: 1080 }, hasTouch: true, isMobile: true },
    tablet: { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true },
    tabletdik: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
    telefon: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
};
for (const [ad, ek] of Object.entries(EKRAN)) {
    opTest.describe('ekran ' + ad, () => {
        opTest.use({ ...ek, reducedMotion: 'no-preference' });
        const adimlar = [
            ['01-secici', 0], ['02-tanitim', 1], ['03-kutu', 4], ['04-satir', 17], ['05-yanlis', 17], ['06-kelime', 47],
            ['07-buyuk', 61], ['08-rakam', 69], ['09-nokta', 83], ['10-akici', 89], ['11-ponpon', OP_BALON1 + 6], ['12-yumak', OP_CANAVAR],
            ['13-fener', OP_BALONCUK], ['14-peynir', ELMA], ['15-sonuc', 2], ['16-noktasiz', 22],
        ];
        for (const [dosya, bolum] of adimlar) {
            opTest(dosya, async ({ page }) => {
                await page.goto('/?oyun=on-parmak');
                await expect(page.locator('.op-picker')).toBeVisible();
                const cek = async () => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(CIKTI, ad + '-' + dosya + '.png') }); };
                if (!bolum) { await page.waitForTimeout(1200); await cek(); return; }
                await opBolumSec(page, bolum);
                const cdp = await page.context().newCDPSession(page);
                const dokun = !!ek.hasTouch;
                const yaz = async (ch) => (dokun ? page.evaluate((c) => {
                    const t = window.KlavyeDizilim.tusOf(c);
                    const v = (code) => { const d = document.querySelector('[data-code="' + code + '"]'); ['pointerdown', 'pointerup'].forEach((e) => d.dispatchEvent(new PointerEvent(e, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', button: 0 }))); };
                    if (t.shift) v('ShiftLeft');
                    v(t.code);
                }, ch) : bas(page, cdp, ch));
                const bekle = () => opOyun(page).evaluate((r) => ({ mod: r.dataset.mod, ch: r.dataset.beklenen }));
                const hedefMod = dosya === '02-tanitim' || dosya === '16-noktasiz' ? null : /^1[1-4]/.test(dosya) ? 'oyun' : null;
                if (dosya === '02-tanitim') await yaz(' ');
                else if (dosya === '16-noktasiz') await yaz('e');
                else if (dosya === '15-sonuc') {
                    for (let i = 0; i < 60; i++) {
                        const d = await bekle();
                        if (d.mod === 'sonuc') break;
                        if (d.ch) await yaz(d.ch); else await page.waitForTimeout(300);
                    }
                } else {
                    // Tanıtımları geç, sonra birkaç harf yaz
                    for (let i = 0; i < 12; i++) {
                        const d = await bekle();
                        if (d.mod !== 'tanitim' && d.mod !== 'serit') break;
                        if (d.mod === 'tanitim') { if (d.ch === 'Shift') await page.keyboard.press('ShiftLeft'); else await yaz(d.ch); } else await page.waitForTimeout(400);
                    }
                    if (hedefMod === 'oyun') await page.waitForTimeout(2200);
                    for (let i = 0; i < (hedefMod === 'oyun' ? 3 : 9); i++) {
                        const d = await bekle();
                        if (d.ch) await yaz(d.ch);
                        await page.waitForTimeout(hedefMod === 'oyun' ? 250 : 60);
                    }
                    if (dosya === '05-yanlis') { const d = await bekle(); await yaz(d.ch === 'k' ? 'd' : 'k'); }
                }
                await cek();
                const olc = await page.evaluate(() => {
                    const r = (s) => { const d = document.querySelector(s); if (!d) return null; const b = d.getBoundingClientRect(); return b.width ? [b.left + b.width / 2, b.top + b.height / 2, b.width, b.height].map(Math.round) : null; };
                    const metin = r('.op-harf.is-imlec') || r('.op-kutu.is-etkin');
                    const tus = r('.op-tus.is-hedef:not([data-code^="Shift"])');
                    const kucuk = [...document.querySelectorAll('.op-oyun *')].filter((d) => d.childElementCount === 0 && d.textContent.trim() && d.getClientRects().length).map((d) => parseFloat(getComputedStyle(d).fontSize));
                    return { metin, tus, enKucukYazi: Math.min(...kucuk), suren: document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().iterations === Infinity).map((a) => a.animationName), ogeSayisi: document.querySelectorAll('.op-tus:not([hidden]) span').length,
                        tasma: document.documentElement.scrollWidth > innerWidth, u: r('[data-code="KeyF"]') };
                });
                fs.writeFileSync(path.join(CIKTI, ad + '-' + dosya + '.json'), JSON.stringify(olc));
            });
        }
    });
}
// Gerçek tuşlarla: 48 tuşun hepsi, küçük ve Shift'li; sonra ı İ ğ ş ç ö ü içeren bölümler hatasız biter mi
opTest('tuslar', async ({ page }) => {
    opTest.setTimeout(240000);
    await page.goto('/?oyun=on-parmak');
    await expect(page.locator('.op-picker')).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    const hepsi = await page.evaluate(() => { window.__duy = []; document.addEventListener('keydown', (e) => { window.__duy.push([e.isTrusted, e.code, e.key, window.KlavyeDizilim.karakterOf(e)]); }, true);
        return window.KlavyeDizilim.SATIRLAR.flat().filter((t) => !t.pasif).flatMap((t) => [t.alt, t.ust]); });
    const sonuc = { tus: {}, bolum: {} };
    for (const ch of hepsi) {
        await page.evaluate(() => { window.__duy = []; });
        await bas(page, cdp, ch);
        const d = await page.evaluate(() => window.__duy.filter((x) => x[1].indexOf('Shift')).at(-1));
        sonuc.tus[ch] = d;
    }
    for (const b of [22, 28, 36, 43, 52, 57, 60, 64, 85]) {
        await page.goto('/?oyun=on-parmak');
        await expect(page.locator('.op-picker')).toBeVisible();
        await opBolumSec(page, b);
        for (let i = 0; i < 400; i++) {
            const d = await opOyun(page).evaluate((r) => ({ mod: r.dataset.mod, ch: r.dataset.beklenen }));
            if (d.mod === 'sonuc') break;
            if (d.ch === 'Shift') { const c = await page.evaluate(() => document.querySelector('.op-tus.is-hedef[data-code^="Shift"]').dataset.code); await page.keyboard.press(c); } else if (d.ch) await bas(page, cdp, d.ch); else await page.waitForTimeout(200);
        }
        sonuc.bolum[b] = await page.evaluate(() => document.querySelector('.op-serit').textContent);
    }
    fs.writeFileSync(path.join(CIKTI, 'tuslar.json'), JSON.stringify(sonuc, null, 1));
});
