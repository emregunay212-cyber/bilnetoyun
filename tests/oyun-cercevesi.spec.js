// Oyun çerçevesi: iframe ile açılan her oyunun çerçeve sınıfı kendi css listesinde tanımlı olmalı (yoksa 304×154'lük kutuda açılır),
// çerçeve yatay telefonda ekrandan taşmamalı. Hub ile çerçevedeki oyun arasındaki bağ da burada: ses düğmesi, klavye odağı, üst çubuk yıldızları.
'use strict';
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { seedGuest, GUEST_KEY, PROGRESS_KEY, JANITOR_LAST_KEY } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const oku = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const { games } = JSON.parse(oku('data/games.json'));
const OYUNLAR = ['son-kart', 'kelimelik', 'zindan-okcusu', 'fizik-firlatma', 'cevap-kosusu', 'bilgi-ciftligi', 'bilgi-savunmasi', 'bilgi-madencisi',
    'labirent-avcisi', 'kelime-kurtarma', 'sayi-ninja', 'bilgi-yilani', 'patidoku', 'bilim-dedektifi', 'matematik-kafe', 'kelime-canavarlari', 'ritim-sorulari', 'eslestirme-ustasi', 'matematik-patlatma', 'bilgi-kulesi', 'kesir-2048', 'bilgi-takimi', 'kelime-balonu', 'gunluk-kelime', 'lingo']
    .filter((s) => games.find((g) => g.slug === s).active);   // kapalı oyun (active: false) açılmaz
const EKRANLAR = [[1366, 768], [390, 780], [844, 390]];

test('her iframe sınıfı, oyunun yüklediği css dosyalarında tanımlı', () => {
    const ortak = [...oku('index.html').matchAll(/<link[^>]+href="(css\/[^"?]+)/g)].map((m) => oku(m[1])).join('\n');
    const eksik = [];
    let bakilan = 0;
    for (const g of games) {
        for (const js of (g.files && g.files.js) || []) {
            for (const [, sinif] of oku(js.split('?')[0]).matchAll(/frame\.className\s*=\s*['"]([\w-]+)/gi)) {
                bakilan++;
                const css = ortak + ((g.files.css || []).map((c) => oku(c.split('?')[0])).join('\n'));
                if (!css.includes('.' + sinif)) eksik.push(`${g.slug}: .${sinif}`);
            }
        }
    }
    expect(bakilan).toBeGreaterThan(20);
    expect(eksik).toEqual([]);
});

for (const oyun of OYUNLAR) {
    test(`${oyun}: çerçeve üç ekranda da geniş ve ekranın içinde`, async ({ page, context }) => {
        await seedGuest(context, [oyun, 'mp:' + oyun]);
        await page.goto('/?oyun=' + oyun);
        const cerceve = page.locator(`iframe[src*="games/${oyun}/"]`);
        await expect(cerceve).toBeVisible();
        for (const [w, h] of EKRANLAR) {
            await page.setViewportSize({ width: w, height: h });
            await expect.poll(async () => {
                const k = await cerceve.boundingBox();
                return k.width > w * 0.85 && k.height > h * 0.7 && k.y + k.height <= h + 1;
            }, { message: `${w}×${h}` }).toBe(true);
        }
    });
}

const cerceve = (page, oyun) => page.frameLocator(`iframe[src*="games/${oyun}/"]`);
const pencere = async (page, oyun) => (await page.locator(`iframe[src*="games/${oyun}/"]`).elementHandle()).contentFrame();

test('üst çubuktaki üç yıldız çerçevedeki oyunda gizlenir, başlık kaymaz; yıldızını oraya yazan oyunda durur', async ({ page, context }) => {
    await seedGuest(context, ['labirent-avcisi', 'lego-macerasi']);
    await page.goto('/?oyun=labirent-avcisi');
    await expect(cerceve(page, 'labirent-avcisi').locator('body')).toBeVisible();
    await expect(page.locator('#toolbar-stars')).toBeHidden();
    await expect(page.locator('#toolbar-stars'), 'yeri durur: başlık ortada kalır').toHaveCSS('visibility', 'hidden');
    expect((await page.locator('#toolbar-stars').boundingBox()).width).toBeGreaterThan(60);
    await page.goto('/?oyun=lego-macerasi');
    await expect(page.locator('#game-area > *').first()).toBeVisible();
    await expect(page.locator('#toolbar-stars')).toBeVisible();
});

test('üst çubuğa ve çerçevenin kenarına basınca klavye oyunda kalır; tam ekran düğmesi Enter ile geri dönmez', async ({ page, context }) => {
    await seedGuest(context, ['labirent-avcisi']);
    await page.goto('/?oyun=labirent-avcisi');
    await expect(cerceve(page, 'labirent-avcisi').locator('body')).toBeVisible();
    const f = await pencere(page, 'labirent-avcisi');
    await f.waitForLoadState('load');
    await f.evaluate(() => { window.__tus = []; addEventListener('keydown', (e) => window.__tus.push(e.key), true); });
    const ulasir = async (tus, ne) => { await page.keyboard.press(tus); expect(await f.evaluate(() => window.__tus.splice(0)), ne).toEqual([tus]); };
    const k = await page.locator('#game-area iframe').boundingBox();
    const buyuk = async (evet) => {
        await page.waitForTimeout(400);                                  // tarayıcının kendi tam ekranı geriden gelir, çıkış olayı küçültür
        const kap = expect(page.locator('#game-container'));
        await (evet ? kap.toHaveClass(/is-fullscreen/) : kap.not.toHaveClass(/is-fullscreen/));
    };

    await page.mouse.click(k.x + 5, k.y + k.height - 5); await ulasir('ArrowUp', 'oyuna tıkladı');
    await page.mouse.click(k.x + k.width * 0.7, k.y / 2); await ulasir('ArrowLeft', 'çubuğun boş yeri');
    await page.mouse.click(k.x / 2, k.y + 200); await ulasir('ArrowRight', 'çerçevenin yanı');
    await page.locator('#game-fullscreen').click(); await buyuk(true); await ulasir('ArrowUp', 'tam ekran düğmesi');
    await ulasir('Enter', 'Enter oyuna gider'); await buyuk(true);
    await page.locator('#game-fullscreen').click(); await buyuk(false); await ulasir('ArrowDown', 'küçültünce');
    await page.locator('#game-fullscreen').focus(); await page.keyboard.press('Enter'); await buyuk(true); await ulasir('ArrowUp', 'düğmeye klavyeyle basınca da');
});

// Bir parmak oyunda dururken (tableti tutan el) tarayıcı öteki parmaktan tık üretmez; gerçek dokunma yalnız Chromium'da verilebilir
for (const oyun of ['sayi-ninja', 'balon-labirenti']) {
    test(`ekranda bir parmak dururken üst çubuk öteki parmakla çalışır: ${oyun}`, async ({ browser, browserName }) => {
        test.skip(browserName !== 'chromium', 'çok parmaklı gerçek dokunma yalnız Chromium (CDP)');
        const context = await browser.newContext({ hasTouch: true, viewport: { width: 1024, height: 768 } }), page = await context.newPage();
        await seedGuest(context, [oyun, 'mp:' + oyun]);
        await page.goto('/?oyun=' + oyun);
        await expect(page.locator('#game-area iframe, #game-area canvas').first()).toBeVisible();
        await page.waitForTimeout(700);                     // açılış perdesi
        const cdp = await context.newCDPSession(page), dur = { x: 60, y: 600, id: 1 };
        const bas = async (secici) => {
            const k = await page.locator(secici).boundingBox(), p = { x: k.x + k.width / 2, y: k.y + k.height / 2, id: 2 };
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [dur] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [dur, p] });
            await page.waitForTimeout(60);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [p] });   // yalnız öteki parmak kalkar
        };
        await bas('#game-fullscreen');
        await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await bas('#game-home');
        await expect(page.locator('#hub')).toBeVisible();
        await expect(page.locator('#game-container')).toBeHidden();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await context.close();
    });
}

test('çerçevesiz oyunda da: tam ekran düğmesine fareyle basınca Boşluk ve Enter büyütmeyi geri almaz', async ({ page, context }) => {
    await seedGuest(context, ['penalti']);
    await page.goto('/?oyun=penalti');
    await expect(page.locator('#game-area > *').first()).toBeVisible();
    await page.locator('#game-fullscreen').click();
    await page.waitForTimeout(400);
    for (const tus of ['Space', 'Enter']) {
        await page.keyboard.press(tus);
        await expect(page.locator('#game-container'), tus).toHaveClass(/is-fullscreen/);
    }
});

// Hoparlöre giden son düğümden sonra ses düzeyini ölçer (her çerçevede). Hangi yolla susturulduğuna bakmaz.
function sesOlcer() {
    if (window.__olc || typeof AudioNode === 'undefined') return;
    const bagla = AudioNode.prototype.connect, L = [];
    AudioNode.prototype.connect = function (hedef, ...a) {
        const s = bagla.call(this, hedef, ...a);
        if (hedef instanceof AudioDestinationNode) { const n = this.context.createAnalyser(); n.fftSize = 8192; bagla.call(this, n); L.push(n); }
        return s;
    };
    // Süre sesin kendi saatiyle sayılır: bilgisayar yoğunken ses bir iki saniye geç başlıyor, saat o sırada 0'da durur
    window.__olc = async (cal) => {
        const b = new Float32Array(8192), c = L[0].context; let tepe = 0;   // son 0,2 saniye; iki bakış arasında ses kaçmaz
        const gecsin = async (sn, bak) => { for (const son = c.currentTime + sn; c.currentTime < son; bak()) await new Promise((t) => setTimeout(t, 20)); };
        await gecsin(0.25, () => {});                                    // önceki ses pencereden çıksın
        cal();
        await gecsin(0.3, () => { for (const n of L) { n.getFloatTimeDomainData(b); for (const v of b) tepe = Math.max(tepe, Math.abs(v)); } });
        return tepe > 0.001 ? 'ses var' : 'sessiz';
    };
}
// Yönetici ayarı canlı gelir: test window.__yonetici({...}) ile değiştirir
function sahteYonetici() {
    if (window !== window.top) return;
    let dinle = () => {};
    const ref = (p) => ({ on(o, f) { if (p !== 'adminConfig') return; dinle = f; setTimeout(() => f({ val: () => ({}) }), 0); }, off() {}, once: async () => ({ val: () => null }), set: async () => {}, update: async () => {}, orderByChild() { return this; }, endAt() { return this; }, limitToFirst() { return this; } });
    const auth = Object.assign(() => ({ onAuthStateChanged(f) { setTimeout(() => f(null), 0); }, signOut: async () => {} }), { GoogleAuthProvider: function () {} });
    window.firebase = { initializeApp() {}, database: () => ({ ref }), auth };
    window.__yonetici = (a) => dinle({ val: () => a });
}
const SESLI = {   // biri ortak kitin sesini kullanır, öteki kendi AudioContext'ini kurar
    'sayi-ninja': { basla: async (o) => { await o.locator('#bOyna').click(); }, cal: () => window.__olc(() => window.EduKit.tone(440, 0.2)) },
    'patidoku': { basla: async (o) => { await o.locator('#hero').click(); }, cal: () => window.__olc(() => document.getElementById('hero').click()) },   // kitin bağlamına kendi sesini bağlar
    'zindan-okcusu': { basla: async (o, f) => { await o.locator('#goMapBtn').click(); await f.evaluate('startChapter(0)'); }, cal: () => window.__olc(() => window.beep(440, 0.2)) },
};
for (const [oyun, S] of Object.entries(SESLI)) {
    test(`ses düğmesi ve yöneticinin ses ayarı çerçevedeki oyunu da susturur: ${oyun}`, async ({ page, context }) => {
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.addInitScript(sahteYonetici);
        await context.addInitScript(sesOlcer);
        await page.goto('/robots.txt');                                  // seedGuest kaydı her çerçevede yeniden yazar, ses ayarını da açar: burada bir kez
        await page.evaluate(([g, p, j, o]) => {
            sessionStorage.setItem(g, '1'); localStorage.setItem(j, String(Date.now()));
            localStorage.setItem(p, JSON.stringify({ version: 1, games: {}, totalStars: 0, settings: { soundEnabled: true, teacherUnlocks: { [o]: true } } }));
        }, [GUEST_KEY, PROGRESS_KEY, JANITOR_LAST_KEY, oyun]);
        await page.goto('/');
        test.skip(await page.evaluate(() => typeof AudioContext === 'undefined'), 'bu tarayıcıda Web Audio yok');
        const ac = async () => {
            await page.locator(`.game-card[data-game="${oyun}"]`).first().click();
            const f = await pencere(page, oyun);
            await f.waitForLoadState('load');
            await S.basla(cerceve(page, oyun), f);
            return f;
        };
        await page.locator('#btn-sound').click();
        let f = await ac();
        expect(await f.evaluate(S.cal), 'düğme kapalı').toBe('sessiz');
        const yonetici = (sound) => page.evaluate((s) => window.__yonetici(s ? { sound: s } : {}), sound);
        await yonetici('on'); expect(await f.evaluate(S.cal), 'yönetici sesi açtı, oyun açıkken').toBe('ses var');
        await yonetici('off'); expect(await f.evaluate(S.cal), 'yönetici kapattı').toBe('sessiz');
        await yonetici(''); expect(await f.evaluate(S.cal), 'Otomatik: cihazın kendi ayarı (kapalı)').toBe('sessiz');
        await page.locator('#game-home').click();
        await page.locator('#btn-sound').click();
        f = await ac();
        expect(await f.evaluate(S.cal), 'düğme açık').toBe('ses var');
    });
}
