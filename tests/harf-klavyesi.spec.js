/* ============================================
   Ortak harf klavyesi (js/harf-klavyesi.js) ve harf ipucu (js/harf-ipucu.js)
   --------------------------------------------
   Klavye boş bir deneme sayfasında kurulur (sayfa testin içinde üretilir, sitede yoktur): tuş ölçüsü, parmaklar, gerçek klavye,
   odak, işaretler ve iki giysinin karşıtlığı. Sonra gerçek yerinde: ana sayfadaki "Kelimeni yaz" ekranı.
   Çalıştırma: npx playwright test tests/harf-klavyesi.spec.js      Kural denetimi: node tests/harf-klavyesi-motor.mjs
   ============================================ */
'use strict';

const { test, expect } = require('@playwright/test');
const { ikiSayfa, odaKur, disariKapali } = require('./helpers/iki-sayfa');
const BANKA = require('../js/sozcuk-bankasi.js');

const TR = Array.from('ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ');
/* İki oyun giysisi örneği: gazete kâğıdı ve gece tabelası */
const GIYSI = {
    sade: '',
    gazete: '--hk-zemin:#d9ccb0;--hk-tus:#f6f0e1;--hk-yazi:#1f2a52;--hk-golge:#b9a67e;--hk-basili:#f28c38;--hk-yuvarlak:4px;--hi-yerinde:#1f2a52;--hi-yerinde-yazi:#f6f0e1;--hi-baska:#ffc98f;--hi-baska-yazi:#1f2a52;--hi-yok:#cfc5ae;--hi-yok-yazi:#544c3a',
    gece: '--hk-zemin:#2a1f4a;--hk-tus:#4b3b78;--hk-yazi:#fff4d6;--hk-golge:#1c1433;--hk-basili:#7a5fc0;--hk-yuvarlak:6px;--hk-yuvarlak-unlu:22px;--hi-yerinde:#ffd35a;--hi-yerinde-yazi:#2a1f4a;--hi-baska:#9fdccc;--hi-baska-yazi:#2a1f4a;--hi-yok:#33294f;--hi-yok-yazi:#b7accf',
};
const sayfa = (giysi) => `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>klavye</title>
<link rel="stylesheet" href="/css/fonts.css"><link rel="stylesheet" href="/css/harf-klavyesi.css"><style>body{margin:0;font-family:Nunito,sans-serif}#kap{margin:8px auto 0}</style></head>
<body style="${giysi}"><div id="kap"></div><div id="gir"></div><button id="diger">Diğer</button><input id="yazi"><dialog id="pencere"><p>Mola</p></dialog><div id="anahtar"></div>
<script src="/js/harf-ipucu.js"></script><script src="/js/harf-klavyesi.js"></script></body></html>`;

const test1 = test.extend({
    page: async ({ page, context }, use) => {
        await disariKapali(context);
        const hatalar = [];
        page.on('pageerror', (e) => hatalar.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error') hatalar.push('konsol: ' + m.text()); });
        for (const [ad, g] of Object.entries(GIYSI)) await page.route(`**/__klavye-${ad}`, (r) => r.fulfill({ contentType: 'text/html', body: sayfa(g) }));
        await page.route('**/__klavye-cerceve', (r) => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><meta charset="utf-8"><title>c</title><style>body{margin:0}iframe{border:0;width:360px;height:420px}</style><button id="ana">Ana</button><br><iframe src="/__klavye-sade"></iframe>' }));
        await use(page);
        expect.soft(hatalar, 'konsol temiz').toEqual([]);
    },
});
/** Klavyeyi kurar; yazılanlar window.Y'de, giriş sayısı window.G'de, kaynaklar window.N'de birikir. */
async function kur(yer, { en = 360, ayar = {}, giysi = 'sade', ac = true } = {}) {
    if (ac) await yer.goto('/__klavye-' + giysi);
    await yer.evaluate(([w, a]) => {
        document.getElementById('kap').style.width = w + 'px';
        window.Y = ''; window.G = 0; window.N = [];
        const o = { gir: 'Gir', ...a, onHarf: (h, n) => { window.Y += h; window.N.push(n); }, onSil: () => { window.Y = window.Y.slice(0, -1); }, onGir: () => { window.G += 1; if (window.girince) window.girince(); } };
        if (o.girKabi) o.girKabi = document.querySelector(o.girKabi);
        if (o.silYok) delete o.onSil;
        window.k = window.HarfKlavyesi.kur(document.getElementById('kap'), o);
    }, [en, ayar]);
}
const Y = (p) => p.evaluate(() => window.Y);
const T = (p, h) => p.locator(`[data-harf="${h}"]`);
const orta = (p, h) => p.evaluate((x) => { const r = document.querySelector(`[data-harf="${x}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, h);

test1.describe('tuş ölçüsü', () => {
    for (const [w, h] of [[1366, 625], [390, 664], [844, 390], [320, 568]]) {
        test1(`${w}x${h}: her ende tuş en az 44x44, taşma yok, en değişince düğme aynı kalır`, async ({ page }) => {
            await page.setViewportSize({ width: Math.max(w, 1366), height: h });
            await kur(page, { en: 284, ayar: { girKabi: '#gir' } });
            await page.evaluate(() => { window.ilk = [...document.querySelectorAll('#kap .hk-tus')]; });
            for (const gir of ['ayrı', 'içeride']) {
                if (gir === 'içeride') { await page.evaluate(() => window.k.yoket()); await kur(page, { en: 284, ac: false }); await page.evaluate(() => { window.ilk = [...document.querySelectorAll('#kap .hk-tus')]; }); }
                for (const en of [284, 288, 320, 343, 379, 380, 414, 539, 540, 720, 900, 1334]) {
                    await page.evaluate((e) => { document.getElementById('kap').style.width = e + 'px'; }, en);
                    const sutun = en >= 540 ? 11 : en >= 380 ? 8 : 6, sira = { 6: 5, 8: 4, 11: 3 }[sutun] + (gir === 'içeride' && sutun === 6 ? 1 : 0);
                    await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector('.hk-izgara')).gridTemplateColumns.split(' ').length), `${en}: sütun`).toBe(sutun);
                    const o = await page.evaluate(() => {
                        const T = [...document.querySelectorAll('#kap .hk-tus')], R = T.map((b) => b.getBoundingClientRect()), g = document.querySelector('.hk-izgara').getBoundingClientRect(), kap = document.getElementById('kap').getBoundingClientRect();
                        return {
                            ayni: T.length === window.ilk.length && T.every((b, i) => b === window.ilk[i]), en: Math.min(...R.map((r) => r.width)), boy: Math.min(...R.map((r) => r.height)), sira: new Set(R.map((r) => Math.round(r.top))).size,
                            yazi: Math.min(...T.map((b) => (b.dataset.harf.length === 1 ? parseFloat(getComputedStyle(b).fontSize) : 99))), dis: g.left < kap.left - 0.5 || g.right > kap.right + 0.5 || R.some((r) => r.right > g.right + 0.5), tasan: T.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.dataset.harf),
                            yukseklik: g.height, genis: g.width, sirali: T.slice(0, 29).map((b) => b.dataset.harf).join(''),
                        };
                    });
                    const ad = `kap ${en}, Gir ${gir}`;
                    expect(o.en, ad).toBeGreaterThanOrEqual(43.99); expect(o.boy, ad).toBeGreaterThanOrEqual(43.99); expect(o.yazi, ad).toBeGreaterThanOrEqual(18);
                    expect([o.ayni, o.dis, o.tasan, o.sira, o.sirali], ad).toEqual([true, false, [], sira, TR.join('')]);
                    expect(o.genis, ad).toBeLessThanOrEqual(720.5);
                    const [enAz, enCok] = { 6: [236, 320], 8: [188, 252], 11: [142, 190] }[sutun];
                    if (gir === 'ayrı') { expect(o.yukseklik, ad).toBeGreaterThanOrEqual(enAz - 0.5); expect(o.yukseklik, ad).toBeLessThanOrEqual(enCok + 0.5); }
                }
            }
        });
    }
});

test1.describe('tuş yazısı', () => {
    test1('"Boşluk" ve "Gönder" tuşuna sığar: sığmayan yeni sıraya geçer', async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 625 });
        await kur(page, { en: 284, ayar: { bosluk: true, gir: 'Gönder' } });
        for (const en of [284, 343, 379, 380, 414, 500, 539, 540, 620, 720, 1334]) {
            const o = await page.evaluate(async (e) => {
                document.getElementById('kap').style.width = e + 'px';
                await document.fonts.ready; for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
                const T = [...document.querySelectorAll('#kap .hk-tus')], g = document.querySelector('.hk-izgara').getBoundingClientRect(), R = T.map((b) => b.getBoundingClientRect()), son = {};
                R.forEach((r) => { son[Math.round(r.top)] = Math.round(g.right - r.right); });
                return {
                    tasan: T.filter((b, i) => { const r = document.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().width > R[i].width - 6; }).map((b, i) => b.dataset.harf + i),
                    kucuk: R.filter((r) => r.width < 43.99 || r.height < 43.99).length, bosluk: Object.values(son).filter((x) => x > 1).length, disari: R.filter((r) => r.right > g.right + 0.5).length,
                };
            }, en);
            expect(o, 'kap ' + en).toEqual({ tasan: [], kucuk: 0, bosluk: 0, disari: 0 });
        }
    });
});

test1.describe('parmak', () => {
    test1.use({ hasTouch: true, viewport: { width: 390, height: 664 } });

    test1('bir parmak dururken öteki ELMA yazar; duran parmağın kalkması yazmaz', async ({ page, browserName }) => {
        await kur(page);
        if (browserName === 'chromium') {
            const cdp = await page.context().newCDPSession(page), gonder = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
            const duran = { x: 300, y: 600, id: 1 };
            await gonder('touchStart', [duran]);
            for (const h of 'ELMA') { const p = { ...await orta(page, h), id: 2 }; await gonder('touchStart', [duran, p]); await gonder('touchEnd', [p]); }      // touchEnd listesi KALKAN parmaktır
            await gonder('touchEnd', []);
            expect(await Y(page)).toBe('ELMA');
            // Duran parmak bir tuşun üstündeyse o harf bir kez yazılır, öteki parmak yine çalışır
            const ustte = { ...await orta(page, 'Z'), id: 1 };
            await gonder('touchStart', [ustte]);
            for (const h of 'AL') { const p = { ...await orta(page, h), id: 2 }; await gonder('touchStart', [ustte, p]); await gonder('touchEnd', [p]); }
            await gonder('touchEnd', []);
        } else {
            await page.evaluate(() => {
                const ol = (el, tur, id, detay) => el.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 1, button: 0, ...detay }));
                const T = (h) => document.querySelector(`[data-harf="${h}"]`);
                ol(document.body, 'pointerdown', 1);
                for (const h of 'ELMA') { ol(T(h), 'pointerdown', 2); ol(T(h), 'pointerup', 2); }
                ol(document.body, 'pointerup', 1);
                ol(T('Z'), 'pointerdown', 1);
                for (const h of 'AL') { ol(T(h), 'pointerdown', 2); ol(T(h), 'pointerup', 2); }
                ol(T('Z'), 'pointerup', 1);
            });
        }
        expect(await Y(page)).toBe('ELMAZAL');
        await expect(page.locator('.hk-basili'), 'basılı kalan tuş yok').toHaveCount(0);
    });

    test1('60 ms arayla 30 harf eksiksiz ve sıralı; her dokunuş bir harf', async ({ page, browserName }) => {
        await kur(page);
        const dizi = [...TR, 'A'].map((_, i, D) => D[(i * 7) % 30]);
        const yer = Object.fromEntries(await page.evaluate(() => [...document.querySelectorAll('.hk-tus')].map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.harf, { x: r.left + r.width / 2, y: r.top + r.height / 2 }]; })));
        const cdp = browserName === 'chromium' && await page.context().newCDPSession(page);
        const bas = Date.now();
        for (const [i, h] of dizi.entries()) {
            if (cdp) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...yer[h], id: 1 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
            else await page.touchscreen.tap(yer[h].x, yer[h].y);
            await page.waitForTimeout(Math.max(0, bas + (i + 1) * 60 - Date.now()));
        }
        await page.waitForTimeout(800);      // geciken click de ikinci kez yazmaz
        expect(await Y(page)).toBe(dizi.join(''));
        expect(await page.evaluate(() => new Set(window.N).size === 1 && window.N[0])).toBe('ekran');
    });

    test1('harf basınca yazılır; ardından gelen click yazmaz, yalnız başına click yazar', async ({ page }) => {
        await kur(page);
        const o = await orta(page, 'K');
        await page.mouse.move(o.x, o.y); await page.mouse.down();
        expect(await Y(page), 'kalkması beklenmez').toBe('K');
        await expect(T(page, 'K')).toHaveClass(/hk-basili/);
        await page.waitForTimeout(900);      // uzun basış
        await page.mouse.up();
        await page.waitForTimeout(50);
        expect(await Y(page)).toBe('K');
        // Basıp kaydırarak bırakan çocuk ikinci harf yazmaz; ardından ekran okuyucuyla yazılan aynı harf yitmez
        const l = await orta(page, 'L');
        await page.mouse.move(o.x, o.y); await page.mouse.down(); await page.mouse.move(l.x, l.y); await page.mouse.up();
        expect(await Y(page)).toBe('KK');
        await T(page, 'K').evaluate((b) => b.click()); await T(page, 'Sil').evaluate((b) => b.click()); await T(page, 'M').evaluate((b) => b.click());
        expect(await Y(page)).toBe('KKM');
        await T(page, 'A').click(); await T(page, 'A').click();
        expect(await Y(page)).toBe('KKMAA');
    });

    /* "Gir" basınca çalışır: ekran, parmak daha kalkmadan değişebilir. Kalkışın click'i yeni ekrana düşerse çocuk istemeden harf atar. */
    test1('Gir basılıyken ekran değişirse kalkan parmak yeni ekranda bir şeye basmaz; sonraki dokunuş çalışır', async ({ page, browserName }) => {
        const cdp = browserName === 'chromium' && await page.context().newCDPSession(page), parmak = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        for (const yeni of ['klavye', 'düğme']) for (const yol of cdp ? ['basılı', 'dokunuş', 'fare'] : ['dokunuş', 'fare']) {
            await kur(page, { ayar: { girKabi: '#gir' } });
            await page.evaluate(([ne, gec]) => {
                window.C = 0;
                const degis = () => {
                    const r = document.querySelector('[data-harf="Gir"]').getBoundingClientRect(), o = document.createElement('div');
                    window.k.yoket();
                    o.id = 'yeni'; o.style.cssText = 'position:fixed;inset:0;background:#fff';
                    o.onclick = () => { window.C += 1; };
                    document.body.append(o);
                    if (ne === 'düğme') { o.innerHTML = `<button id="alt" style="position:absolute;left:${r.left - 20}px;top:${r.top - 20}px;width:200px;height:100px">Ana Sayfa</button>`; return; }
                    o.innerHTML = `<div id="yk" style="position:absolute;left:${r.left}px;top:${r.top - 60}px;width:300px"></div>`;
                    window.k = window.HarfKlavyesi.kur(document.getElementById('yk'), { gir: 'Gir', onHarf: (h) => { window.Y += h; }, onSil: () => { window.Y += '-'; }, onGir: () => { window.Y += '+'; } });
                };
                window.girince = gec ? () => setTimeout(degis, 60) : degis;
            }, [yeni, yol === 'basılı']);
            const g = await orta(page, 'Gir'), ad = `${yeni}, ${yol}`;
            if (yol === 'basılı') { await parmak('touchStart', [{ ...g, id: 1 }]); await page.waitForSelector('#yeni'); await page.waitForTimeout(250); await parmak('touchEnd', []); }
            else if (yol === 'fare') { await page.mouse.move(g.x, g.y); await page.mouse.down(); await page.waitForSelector('#yeni'); await page.mouse.up(); }
            else await page.touchscreen.tap(g.x, g.y);
            expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest('#yeni button'), [g.x, g.y]), ad + ': parmağın altında yeni düğme var').toBe(true);
            await page.waitForTimeout(500);      // olmaması beklenen click: yutma süresinden (400 ms) uzun
            expect(await page.evaluate(() => [window.G, window.Y, window.C]), ad).toEqual([1, '', 0]);
            await page.touchscreen.tap(g.x, g.y);
            await expect.poll(() => page.evaluate(() => [window.Y.length, window.C]), ad + ': sonraki dokunuş').toEqual([yeni === 'klavye' ? 1 : 0, 1]);
        }
    });

    test1('başka düğmede başlayan basış yeni klavyeye harf yazmaz; ekran okuyucunun iki yolu da bir harf yazar', async ({ page }) => {
        await page.goto('/__klavye-sade');
        await page.evaluate(() => {
            window.Y = '';
            const b = document.getElementById('diger');
            b.style.cssText = 'position:fixed;left:60px;top:300px;width:200px;height:60px';
            b.onpointerdown = () => { b.remove(); const o = document.createElement('div'); o.style.cssText = 'position:fixed;left:10px;top:220px;width:360px'; document.body.append(o); window.k = window.HarfKlavyesi.kur(o, { onHarf: (h) => { window.Y += h; } }); };
        });
        await page.touchscreen.tap(150, 330);
        expect(await page.evaluate(() => !!document.elementFromPoint(150, 330).closest('[data-harf]'))).toBe(true);
        await page.waitForTimeout(500);
        expect(await Y(page)).toBe('');
        // Okuyucu ya basış ile click'i birlikte (click'in detail'i 1 ya da 0) ya da yalnız click (0) gönderir
        for (const [h, detail] of [['S', 1], ['E', 0]]) await page.evaluate(([h2, d]) => {
            const b = document.querySelector(`[data-harf="${h2}"]`), o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', button: 0 };
            for (const t of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(t, o));
            b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: d }));
        }, [h, detail]);
        expect(await Y(page)).toBe('SE');
        for (const h of 'EL') await T(page, h).evaluate((b) => b.click());
        expect(await Y(page)).toBe('SEEL');
    });

    test1('iki tuşun arasına basınca yakın tuş yazılır; uzun basınca menü açılmaz, sayfa kaymaz', async ({ page }) => {
        await kur(page);
        const ara = await page.evaluate(() => { const [a, b] = ['A', 'B'].map((h) => document.querySelector(`[data-harf="${h}"]`).getBoundingClientRect()); return { sol: a.right + 1, sag: b.left - 1, y: a.top + 20, alt: a.bottom + 1, x: a.left + 20 }; });
        await page.mouse.click(ara.sol, ara.y); await page.mouse.click(ara.sag, ara.y); await page.mouse.click(ara.x, ara.alt);
        expect(await Y(page)).toBe('ABA');
        expect(await T(page, 'A').evaluate((b) => b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(false);
        expect(await page.evaluate(() => ['.hk', '.hk-tus'].map((s) => getComputedStyle(document.querySelector(s)).touchAction))).toEqual(['none', 'none']);
        await expect(page.locator('#kap input, #kap [contenteditable]'), 'aygıt klavyesi açılmaz').toHaveCount(0);
        expect(await page.evaluate(() => document.activeElement === document.body), 'dokunuş odağı oyundan almaz').toBe(true);
    });

    test1('kapalıyken yazmaz; basılı tuşta açılıp kapanma harf üretmez', async ({ page }) => {
        await kur(page);
        await page.evaluate(() => window.k.kapat(true));
        const o = await orta(page, 'A');
        await page.mouse.move(o.x, o.y); await page.mouse.down(); await page.evaluate(() => window.k.kapat(false)); await page.mouse.up();
        expect(await Y(page)).toBe('');
        await page.evaluate(() => window.k.kapat(true));
        await page.keyboard.press('a');
        await T(page, 'A').evaluate((b) => b.click());
        expect(await Y(page)).toBe('');
        expect(await page.evaluate(() => ['Backspace', 'Enter'].map((key) => !document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))), 'Backspace sayfayı geri götürmez, Enter düğmelere kalır').toEqual([true, false]);
        await expect(T(page, 'A')).toHaveAttribute('aria-disabled', 'true');
        await page.evaluate(() => { window.k.kapat(false); window.k.kilitle('AB'); });
        await page.mouse.click(o.x, o.y); await page.keyboard.type('abc');
        expect(await Y(page)).toBe('C');
        await page.evaluate(() => window.k.kilitle('')); await page.mouse.click(o.x, o.y);
        expect(await Y(page)).toBe('CA');
    });
});

test1.describe('gerçek klavye', () => {
    test1('ELMA, Sil, Enter; İngilizce düzende noktalama tuşları Türkçe harf', async ({ page }) => {
        await kur(page);
        await page.keyboard.type('elma'); expect(await Y(page)).toBe('ELMA');
        await page.keyboard.press('Backspace'); await page.keyboard.press('Enter');
        expect(await page.evaluate(() => [window.Y, window.G, window.N[0]])).toEqual(['ELM', 1, 'klavye']);
        await page.keyboard.type("i;'[],.qwx7"); expect(await Y(page)).toBe('ELMİŞİĞÜÖÇ');
        await page.keyboard.press('Shift+I'); await page.keyboard.press('Control+a'); await page.keyboard.press('Alt+b');
        expect(await Y(page)).toBe('ELMİŞİĞÜÖÇI');
        await page.evaluate(() => { window.k.dil('en'); window.Y = ''; });
        await expect(page.locator('#kap [data-harf]')).toHaveCount(28);
        await page.keyboard.type('quiz;'); expect(await Y(page)).toBe('QUIZ');
        await T(page, 'W').click(); expect(await Y(page)).toBe('QUIZW');
    });

    test1('yazı kutusunda ve açık pencerede sayılmaz', async ({ page }) => {
        await kur(page);
        await page.locator('#yazi').click(); await page.keyboard.type('masa'); expect(await Y(page)).toBe('');
        await page.locator('#yazi').evaluate((e) => e.blur());
        await page.evaluate(() => document.getElementById('pencere').showModal());
        await page.keyboard.type('ab'); await page.keyboard.press('Enter');
        expect(await page.evaluate(() => [window.Y, window.G])).toEqual(['', 0]);
        await page.evaluate(() => document.getElementById('pencere').close());
        await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div role="dialog" hidden>kapalı</div><div role="dialog" style="opacity:0;pointer-events:none">sönük</div>'));
        await page.keyboard.type('ab'); expect(await Y(page), 'gizli pencere engel değil').toBe('AB');
    });

    test1('Enter fareyle basılmış düğmeye gitmez; Tab ile gelinmişse o düğmenindir', async ({ page }) => {
        await kur(page);
        await page.evaluate(() => { window.D = 0; document.getElementById('diger').onclick = () => { window.D += 1; }; });
        await page.locator('#diger').click(); await page.evaluate(() => document.getElementById('diger').focus());
        await page.keyboard.type('ev'); await page.keyboard.press('Enter');
        expect(await page.evaluate(() => [window.Y, window.G, window.D])).toEqual(['EV', 1, 1]);
        // Tarayıcı düğmeleri Tab sırasına almasa da ölçülür: önce Tab, sonra odak
        await page.keyboard.press('Tab'); await page.evaluate(() => document.getElementById('diger').focus());
        await page.keyboard.press('Enter');
        expect(await page.evaluate(() => [window.G, window.D])).toEqual([1, 2]);
        await page.keyboard.press('Space'); expect(await page.evaluate(() => [window.G, window.D])).toEqual([1, 3]);
        await page.keyboard.press('a'); await page.keyboard.press('Enter');
        expect(await page.evaluate(() => [window.Y, window.G, window.D]), 'yazmaya başlayınca Enter yine gönderir').toEqual(['EVA', 2, 3]);
    });

    test1('klavyede tek Tab durağı, oklarla gezilir', async ({ page }) => {
        await kur(page);
        expect(await page.locator('#kap [tabindex="0"]').count()).toBe(1);
        await page.evaluate(() => document.querySelector('#kap [tabindex="0"]').focus());
        for (const [ok, h] of [['ArrowRight', 'B'], ['ArrowDown', 'G'], ['ArrowLeft', 'F'], ['ArrowUp', 'A'], ['ArrowUp', 'A']]) { await page.keyboard.press(ok); expect(await page.evaluate(() => document.activeElement.dataset.harf), ok).toBe(h); }
        expect(await page.locator('#kap [tabindex="0"]').count()).toBe(1);
        await page.keyboard.press('Tab'); await page.evaluate(() => document.querySelector('[data-harf="A"]').focus());
        await page.keyboard.press('Enter'); await page.keyboard.press('Space');
        expect(await page.evaluate(() => [window.Y, window.G])).toEqual(['AA', 0]);
    });

    test1('çerçevedeki oyunda ilk dokunuştan sonra gerçek klavye de oyuna yazar', async ({ page }) => {
        await page.goto('/__klavye-cerceve');
        const c = page.frames().find((f) => /__klavye-sade/.test(f.url())) || await page.waitForEvent('framenavigated');
        await c.waitForFunction(() => !!window.HarfKlavyesi);
        await kur(c, { ac: false });
        await page.locator('#ana').click();
        await c.locator('[data-harf="M"]').click(); await page.keyboard.type('or');
        expect(await c.evaluate(() => window.Y)).toBe('MOR');
    });

    test1('sayfadan çıkarılan klavye kendini kapatır, yok edilen iz bırakmaz', async ({ page }) => {
        await kur(page); await page.keyboard.press('a');
        await page.evaluate(() => { document.getElementById('kap').textContent = ''; });
        await page.keyboard.press('b'); expect(await Y(page)).toBe('A');
        await kur(page, { ac: false, ayar: { girKabi: '#gir' } }); await page.keyboard.press('c'); expect(await Y(page), 'yeni klavye tek kez yazar').toBe('C');
        await page.evaluate(() => window.k.yoket()); await page.keyboard.press('d');
        expect(await Y(page)).toBe('C'); await expect(page.locator('[data-harf]')).toHaveCount(0);
    });
});

test1.describe('işaretler', () => {
    for (const giysi of Object.keys(GIYSI)) {
        test1(`${giysi}: yazı karşıtlığı en az 4,5; üç durum renksiz de ayrılır; okunuşu var`, async ({ page }) => {
            await kur(page, { giysi });
            await page.evaluate(() => { window.k.durumlar({ A: 'yerinde', E: 'yerinde', K: 'baska', L: 'baska', M: 'yok', N: 'yok' }); window.HarfIpucu.anahtar(document.getElementById('anahtar')); });
            const o = await page.evaluate(() => {
                const say = (r) => r.match(/[\d.]+/g).slice(0, 3).map(Number), isik = (r) => { const [a, b, c] = say(r).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a + 0.7152 * b + 0.0722 * c; };
                const kars = (a, b) => { const [x, y] = [isik(a), isik(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
                const bak = (h) => { const b = document.querySelector(`[data-harf="${h}"]`), s = getComputedStyle(b), i = getComputedStyle(b, '::after'), c = getComputedStyle(b, '::before'); return { yazi: kars(s.color, s.backgroundColor), isaret: i.content !== 'none' && kars(i.backgroundColor, s.backgroundColor), resim: ((i.maskImage || i.webkitMaskImage || '').match(/viewBox='[^']+'/) || [''])[0], kesik: c.content !== 'none' && c.borderTopStyle, soz: b.getAttribute('aria-label') }; };
                return Object.fromEntries('ABKM'.split('').map((h) => [h, bak(h)]));
            });
            for (const [h, v] of Object.entries(o)) expect(v.yazi, `${h} yazı`).toBeGreaterThanOrEqual(4.5);
            for (const h of 'AK') expect(o[h].isaret, `${h} işaret`).toBeGreaterThanOrEqual(3);
            expect(o.A.resim).not.toBe(''); expect(o.K.resim).not.toBe(''); expect(o.A.resim).not.toBe(o.K.resim);
            expect([o.A.kesik, o.K.kesik, o.M.kesik, o.M.isaret, o.B.isaret]).toEqual([false, 'dashed', false, false, false]);
            expect([o.A.soz, o.B.soz, o.K.soz, o.M.soz]).toEqual(['A, yerinde', 'B', 'K, başka yerde', 'M, yok']);
            await expect(page.locator('.hi-anahtar li')).toHaveText(['Yerinde', 'Başka yerde', 'Bu harf yok']);
            await page.evaluate(() => window.k.durumlar({ B: 'yok' }, { yok: 'bu tabelada yok' }));
            await expect(page.locator('#kap [data-durum]')).toHaveCount(1);
            await expect(T(page, 'B')).toHaveAttribute('aria-label', 'B, bu tabelada yok');
        });
    }
    test1('harflerin dışındaki tuşlar isteğe bağlı: Sil ve Gir yoksa yalnız 29 harf', async ({ page }) => {
        await kur(page, { ayar: { gir: null, silYok: true } });
        await expect(page.locator('[data-harf]')).toHaveCount(29);
        await expect(page.locator('[data-unlu]')).toHaveText(['A', 'E', 'I', 'İ', 'O', 'Ö', 'U', 'Ü']);
        await page.keyboard.press('Enter'); expect(await page.evaluate(() => window.G), 'Gir tuşu yokken Enter yine gider').toBe(1);
        await expect(page.getByRole('group', { name: 'Harf klavyesi' })).toBeVisible();
    });
});

test.describe('ana sayfada "Kelimeni yaz" ekranı', () => {
    test.describe.configure({ timeout: 90000 });

    test('yan yatık ve alçak telefonda sekiz harf kutusuna sığar, "Gönder" ve bütün tuşlar ekranda', async ({ context }) => {
        const [A, B] = await ikiSayfa(context, 'kelime-tahmin', { width: 667, height: 375 });
        await odaKur(A, B, 'oda', async (p) => {
            await p.locator('.pill-selector[data-name="wordLength"] .pill[data-value="8"]').click();
            await p.evaluate(() => { const E = (window.LobiEk || {})['kelime-tahmin']; if (E) delete E.yazma; });      // ölçülen ortak sade ekran; oyunun kendi ekranını oyunun testi ölçer
        });
        await A.p.waitForSelector('.word-setup'); await A.p.bringToFront(); await A.p.keyboard.type('merdiven');
        for (const [w, h] of [[844, 390], [740, 360], [736, 414], [667, 375], [640, 360], [568, 320], [568, 274], [375, 553], [320, 490], [320, 454]]) {
            await A.p.setViewportSize({ width: w, height: h });
            const olc = () => A.p.evaluate(async () => {
                const W = document.querySelector('.word-setup'), g = document.getElementById('game-area').getBoundingClientRect(), n = [];
                await document.fonts.ready; for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
                for (const b of W.querySelectorAll('.word-box')) {
                    const r = document.createRange(); r.selectNodeContents(b); const y = r.getBoundingClientRect(), k = b.getBoundingClientRect();
                    if (k.width < 28 || y.width > k.width - 6) n.push(`kutu ${Math.round(k.width)} px, ${b.textContent.trim()} ${Math.round(y.width)} px`);
                    for (const p of W.querySelectorAll('h2, p')) { const q = p.getBoundingClientRect(); if (q.width > 2 && q.bottom > k.top && q.top < k.bottom && q.left < k.right && q.right > k.left) n.push(`"${p.textContent.slice(0, 12)}" kutuya değiyor`); }
                }
                for (const e of W.querySelectorAll('.lobby-submit-btn, [data-harf]')) { const r = e.getBoundingClientRect(); if (r.top < g.top || r.bottom > innerHeight + 0.5 || r.left < 0 || r.right > innerWidth || r.width < 43.99 || r.height < 43.99) n.push(`${e.dataset.harf} ${Math.round(r.left)},${Math.round(r.top)}-${Math.round(r.bottom)}`); }
                return [...new Set(n)];
            });
            await expect.poll(olc, { message: `${w}x${h}` }).toEqual([]);
        }
        expect([...A.hatalar, ...B.hatalar]).toEqual([]);
    });

    for (const harf of [8, 5]) {
        test(`${harf} harf, uzun rakip adı: tuşlar ve ileti hiçbir boyda ekranın altında kalmaz, "Rakip hazır!" klavyeyi kaydırmaz`, async ({ context }) => {
            const S = await ikiSayfa(context, 'kelime-tahmin', { width: 390, height: 664 }), [A, B] = S;
            A.ad = 'Muhammed Abdurrahman'; B.ad = 'Ayşegül Karabulutlar';
            for (const x of S) await x.p.evaluate(() => { const E = (window.LobiEk || {})['kelime-tahmin']; if (E) delete E.yazma; });      // iki sayfada da yalnız ortak sade ekran
            await odaKur(A, B, 'oda', async (p) => {
                await p.locator(`.pill-selector[data-name="wordLength"] .pill[data-value="${harf}"]`).click();
            });
            const olc = (p) => p.evaluate(async () => {
                await document.fonts.ready; for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
                const W = document.querySelector('.word-setup'), alan = document.getElementById('game-area').getBoundingClientRect(), n = [], R = (q) => [...W.querySelectorAll(q)].map((e) => e.getBoundingClientRect());
                const ekranda = (r) => r.top >= alan.top - 0.5 && r.bottom <= innerHeight + 0.5 && r.left > -0.5 && r.right < innerWidth + 0.5;
                const gitti = W.querySelector('.accepted'), kutu = R('.word-box'), [gonder] = R('.lobby-submit-btn'), r = document.createRange();
                if (!ekranda(gonder)) n.push('Gönder');
                if (!gitti && !R('[data-harf]').every(ekranda)) n.push('tuş');
                const ileti = W.querySelector('.word-setup-status'), I = ileti.getBoundingClientRect();
                if (ileti.textContent && I.width > 2) { r.selectNodeContents(ileti); if (!ekranda(I) || r.getClientRects().length !== 1) n.push('ileti'); } else if (gitti) n.push('ileti yok');
                if (innerWidth < 740 && innerHeight <= 500 && innerWidth > innerHeight && !(gonder.left - kutu.at(-1).right > 0 && gonder.left - kutu.at(-1).right < 24 && gonder.top < kutu[0].bottom)) n.push('Gönder kutudan uzak');
                return n;
            });
            const TUS = {}, tusYeri = (p) => p.evaluate(() => { const r = document.querySelector('.word-setup [data-harf="A"]').getBoundingClientRect(); return [r.left, r.top]; });
            const bak = async (sayfalar, durum) => {
                for (const [w, h] of [[320, 454], [320, 568], [360, 570], [480, 320], [480, 331], [480, 345], [540, 320], [563, 306], [640, 304], [667, 375], [740, 286], [844, 390],
                    [411, 415], [412, 340], [457, 336], [457, 412], [500, 345], [512, 358], [600, 504], [740, 504], [1024, 501]]) {      // ikinci sıra: bölünmüş ekran ve alçak pencere
                    for (const s of sayfalar) {
                        await s.p.setViewportSize({ width: w, height: h }); await expect.poll(() => olc(s.p), { message: `${durum}, ${s.ad} ${w}x${h}` }).toEqual([]);
                        if (s !== B) continue;      // B hep yazıyor; ikinci bakışta "Rakip hazır!" gelmiştir: tuşlar parmağının altından kaymaz
                        const yer = await tusYeri(B.p), once = TUS[`${w}x${h}`] = TUS[`${w}x${h}`] || yer;
                        expect(Math.hypot(yer[0] - once[0], yer[1] - once[1]), `${w}x${h}: tuşlar kaydı`).toBeLessThan(1);
                    }
                }
            };
            await A.p.waitForSelector('.word-setup'); await B.p.waitForSelector('.word-setup');
            await bak([B], 'iki çocuk da yazıyor');
            for (const t of harf === 8 ? 'MERDİVEN' : 'KALEM') await A.p.locator(`.word-setup [data-harf="${t}"]`).click();
            await A.p.locator('.word-setup .lobby-submit-btn').click();
            await expect(B.p.locator('.word-setup-status')).toHaveText('Rakip hazır!');
            await bak(S, 'biri gönderdi');
            expect(S.flatMap((s) => s.hatalar)).toEqual([]);
        });
    }

    for (const [slug, w, h, yer] of [['harf-tahmin', 390, 664, 0.5], ['harf-tahmin', 390, 664, 0.25], ['kelime-tahmin', 320, 568, 0.25]]) {
        test(`${slug} ${w}x${h}: "Gönder"e basılı tutan çocuk (%${yer * 100}) açılan oyunda harf atmaz`, async ({ browser, browserName, baseURL }) => {
            const context = await browser.newContext({ baseURL, hasTouch: true, locale: 'tr-TR', reducedMotion: 'reduce' });
            const [A, B] = await ikiSayfa(context, slug, { width: w, height: h });
            await odaKur(A, B, 'oda');
            for (const s of [B, A]) {      // kurucu en son gönderir: ilk sıra onundur
                await s.p.waitForSelector('.word-setup');
                for (const t of BANKA.liste({ dil: 'tr', harf: await s.p.locator('.word-box').count() })[0].duz) await s.p.locator(`.word-setup [data-harf="${t}"]`).click();
                if (s === B) { await s.p.locator('.word-setup .lobby-submit-btn').click(); await expect(s.p.locator('.word-setup [data-harf="A"]')).toHaveAttribute('aria-disabled', 'true'); }
            }
            const durum = () => A.p.evaluate(() => [...Object.entries(Object.values(window.__rtdb.get('lobbies'))[0]).filter(([k]) => /guess|turn/i.test(k)), [...document.querySelectorAll('.guess-cell')].map((e) => e.textContent).join('')]);
            await A.p.bringToFront();
            const r = await A.p.locator('.word-setup .lobby-submit-btn').boundingBox(), x = r.x + r.width * yer, y = r.y + r.height / 2;
            const cdp = browserName === 'chromium' && await context.newCDPSession(A.p);
            if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] });
            else { await A.p.mouse.move(x, y); await A.p.mouse.down(); }
            await expect(A.p.locator('.mp-game')).toBeVisible();
            const once = await durum();
            if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await A.p.mouse.up();
            await A.p.waitForTimeout(500);      // olmaması beklenen click
            expect(await durum()).toEqual(once);
            expect([...A.hatalar, ...B.hatalar]).toEqual([]);
            await context.close();
        });
    }

    for (const [oyun, w, h] of ['kelime-tahmin', 'harf-tahmin'].flatMap((o) => [[o, 1366, 625], [o, 390, 664], [o, 320, 568], [o, 844, 390]])) {
        test(`${oyun} ${w}x${h}: hepsi ekranda, tuş en az 44x44, gerçek klavye ve Enter çalışır`, async ({ context }) => {
            const S = await ikiSayfa(context, oyun, { width: w, height: h }), [A, B] = S;
            await odaKur(A, B, 'oda', (p) => p.locator('.pill-selector[data-name="wordLength"] .pill[data-value="8"]').click());      // en uzun kelime
            for (const s of S) await expect(s.p.locator('.word-setup')).toHaveAttribute('data-oyun', oyun);
            const o = await A.p.evaluate(async () => {
                await Promise.all(document.querySelector('.word-setup').getAnimations().map((x) => x.finished));      // ekran girerken küçük ölçülür
                const alan = document.getElementById('game-area').getBoundingClientRect(), Q = ['h2', '.word-boxes', '.word-box:first-child', '.word-box:last-child', '.word-klavye', '.lobby-submit-btn'].map((q) => [q, document.querySelector('.word-setup ' + q).getBoundingClientRect()]);
                const R = [...document.querySelectorAll('.word-setup [data-harf]')].map((b) => b.getBoundingClientRect());
                return { dis: Q.filter(([, r]) => r.top < alan.top - 0.5 || r.bottom > Math.min(alan.bottom, innerHeight) + 0.5 || r.left < -0.5 || r.right > innerWidth + 0.5).map(([q, r]) => `${q} ${Math.round(r.top)}-${Math.round(r.bottom)}`), en: Math.min(...R.map((r) => r.width)), boy: Math.min(...R.map((r) => r.height)), yana: document.getElementById('game-area').scrollWidth > alan.width + 1 };
            });
            expect(o.dis, 'ekran dışı').toEqual([]); expect(o.yana).toBe(false);
            expect(o.en).toBeGreaterThanOrEqual(43.99); expect(o.boy).toBeGreaterThanOrEqual(43.99);
            const gonder = A.p.locator('.lobby-submit-btn'), kutu = () => A.p.locator('.word-box').allTextContents();
            await expect(gonder).toHaveAttribute('aria-disabled', 'true');
            await A.p.bringToFront(); await A.p.keyboard.type('merdiven');
            expect((await kutu()).join('')).toBe('MERDİVEN');
            await A.p.locator('[data-harf="A"]').click(); expect((await kutu()).join(''), 'dokuzuncu harf sığmaz').toBe('MERDİVEN');
            await A.p.keyboard.press('Backspace'); await expect(gonder).toHaveAttribute('aria-disabled', 'true');
            await A.p.locator('[data-harf="N"]').click(); await A.p.keyboard.press('Enter');
            await expect(A.p.locator('.word-setup-status')).toHaveClass(/accepted/);
            await A.p.keyboard.press('Backspace'); expect((await kutu()).join(''), 'giden kelime değişmez').toBe('MERDİVEN');
            for (const h2 of 'ÇİKOLATA') await B.p.locator(`[data-harf="${h2}"]`).click();
            await B.p.locator('.lobby-submit-btn').click();
            for (const s of S) await expect(s.p.locator('.mp-game')).toBeVisible();
            await expect(A.p.locator('.word-setup [data-harf]')).toHaveCount(0);
            await A.p.keyboard.type('a');
            expect(await A.p.evaluate(() => [window.SozcukBankasi.liste().length, window.SozcukBankasi.bul('merdiven').konu]), 'sözcük bankası oyunla iner').toEqual([450, 'Eşya']);
            expect(S.flatMap((s) => s.hatalar)).toEqual([]);
        });
    }
});
