/* ============================================
   Balon Labirenti testleri — saf fizik + seviye içeriği (Node, tarayıcısız) ve canlı akış (Playwright).
   --------------------------------------------
   1) Çözülebilirlik: her labirentin kayıtlı `cozum` atışı ve 3×3 tolerans ızgarası (açı ±1°, kuvvet ±2)
      aynı deterministik simülasyonla tüm balonları patlatır; çözüm ≤ 10 s. Fizik değişirse burası kırılır.
   2) Determinizm + tünelleme değişmezi: aynı atış iki kez → bit-bit aynı yol; alt adımda yer değiştirme
      duvar yarı kalınlığının altında.
   3) Seviye yapısı: 6 bölüm × 5 labirent, geometri kuralları (kenar payı, duvar içi balon yok, süpürme
      kesişmez, bölüm-mekanik kapıları).
   4) Canlı akış: çekiş, ıska, ipucu, klavye, hub'a dönüş. 5) Yenilenen kısım: kayıt ve "Devam et", harita, yardım
      kademeleri, duraklatma, bölümün kendiliğinden geçişi, üç dik telefonda gerçek dokunuşla çözüm, masaüstü genişliği.
   6) Son bakış: iki parmak, çift dokunuş, yarım kalan çekiş, basılı tuş, inmeyen resimde istek sayısı.
   Zorluk tablosu ve kurallar tarayıcısız: tests/balon-labirenti-motor.mjs.
   Saf dosyalar `vm.runInNewContext` ile `{ window: {} }` içinde koşar: document/performance yok →
   DOM'a dokunan kod burada fırlatır (saflık kontrolü). Canlı akış testleri (4-5) tarayıcıda koşar.
   Çalıştırma: npm run test:balon (PORT=8765 ile başka port; SITE_ROOT=.build-check hash'li çıktı)
   ============================================ */
/* global GameEngine, BalonLabirenti, AudioManager, Progress */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.join(__dirname, '..');
const SLUG = 'balon-labirenti';

// ── Canlı testler için fixture: misafir tohumu, Firebase CDN engeli, hata toplayıcı (tests/hub-ia.spec.js kalıbı) ──
const { solo, online } = getActiveSlugs();
const allLockKeys = [...solo, ...online.map((id) => 'mp:' + id)];
// Sahte Firebase (sayfa betiklerinden ÖNCE): adminConfig boş, oturum misafir; canlı RTDB'ye dokunulmaz.
const FIREBASE_STUB = `(() => {
    const ref = (p) => ({
        on(ev, cb) { if (p === 'adminConfig') setTimeout(() => cb({ val: () => ({}) }), 0); },
        off() {}, once() { return Promise.resolve({ val: () => null }); },
        set() { return Promise.resolve(); }, update() { return Promise.resolve(); },
        orderByChild() { return this; }, endAt() { return this; }, limitToFirst() { return this; },
    });
    const auth = () => ({ onAuthStateChanged(cb) { setTimeout(() => cb(null), 0); }, signOut() { return Promise.resolve(); } });
    auth.GoogleAuthProvider = function () {};
    window.firebase = { initializeApp() {}, database() { return { ref }; }, auth };
})();`;
const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, allLockKeys);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.addInitScript(FIREBASE_STUB);
        await use(context);
    },
    errors: async ({ page }, use) => {
        const pageErrors = [];
        const consoleErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.stack || String(err)));
        page.on('console', (msg) => {
            if (msg.type() !== 'error') return;
            const text = msg.text();
            if (/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(text)) return;
            consoleErrors.push(text);
        });
        await use({
            assertClean() {
                expect.soft(pageErrors, 'yakalanmamış JS hatası').toEqual([]);
                expect.soft(consoleErrors, 'console.error').toEqual([]);
            },
        });
    },
});
const PURE_FILES = ['js/games/balon-labirenti-fizik.js', 'js/games/balon-labirenti-levels.js'];
const BOLUM_SAYISI = 6;
const LABIRENT_PER_BOLUM = 5;

// Saf dosyaları tarayıcısız yükle: yalnız `window` var, DOM yok.
function loadPure() {
    const window = {};
    const sandbox = { window };
    for (const rel of PURE_FILES) {
        const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        vm.runInNewContext(src, sandbox, { filename: rel });
    }
    return { F: window.BALON_LABIRENTI_FIZIK, LEVELS: window.BALON_LABIRENTI_LEVELS };
}

// ── Geometri yardımcıları (test bağımsız hesaplar; fizik dosyasına güvenmez) ──
const inRect = (px, py, r, pad = 0) => px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
const rectsOverlap = (a, b, pad = 0) => a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
const rectInCanvas = (r, W, H) => r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H;
// Hareketli platformun süpürdüğü alan: başlangıç ve hedef dikdörtgenlerinin birleşim kutusu (eksene paralel hareket)
function sweepBox(p) {
    const x0 = Math.min(p.x, p.hedef.x), y0 = Math.min(p.y, p.hedef.y);
    const x1 = Math.max(p.x, p.hedef.x) + p.w, y1 = Math.max(p.y, p.hedef.y) + p.h;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

test.describe('Balon Labirenti — saf fizik ve seviye içeriği (tarayıcısız)', () => {
    test('her labirent kayıtlı çözümle ve 3×3 toleransla temizlenir', () => {
        const { F, LEVELS } = loadPure();
        const hatalar = [];
        for (const m of LEVELS) {
            for (const da of [-1, 0, 1]) {
                for (const dk of [-2, 0, 2]) {
                    const shot = { aci: (m.cozum.aci + da + 360) % 360, kuvvet: m.cozum.kuvvet + dk };
                    const r = F.simulate(m, shot);
                    if (!r.hepsi) {
                        hatalar.push(`${m.id} aci=${shot.aci} kuvvet=${shot.kuvvet} → ${r.sonuc} (${r.patlayan.length}/${m.balonlar.length})`);
                    }
                }
            }
            const merkez = F.simulate(m, m.cozum);
            if (merkez.sure > 10) hatalar.push(`${m.id} çözüm ${merkez.sure.toFixed(2)} s > 10 s`);
        }
        expect(hatalar, hatalar.join('\n')).toEqual([]);
    });

    test('fizik deterministik, tünelleme sınırı içinde, sonuç sözlüğü sabit', () => {
        const { F, LEVELS } = loadPure();
        const S = F.SABIT;
        // Alt adımda en fazla yer değiştirme < duvar yarı kalınlığı → yanlış yüzden çözülme yok
        expect(S.HIZ_TAVAN * S.ADIM / S.ALT_ADIM).toBeLessThan(S.DUVAR_MIN / 2);
        expect(S.HIZ_TAVAN).toBeGreaterThanOrEqual(Math.sqrt(S.HIZ_MAX * S.HIZ_MAX + 2 * S.G * S.H)); // enerji sınırı
        const m = LEVELS[0];
        const a = F.simulate(m, m.cozum, { yol: true });
        const b = F.simulate(m, m.cozum, { yol: true });
        expect(a.yol).toEqual(b.yol);
        expect(a.yol.length).toBeGreaterThan(10);
        expect(a.sonuc).toBe('temiz');
        // Boşluğa atış: top kanvası terk eder
        const bos = F.simulate({ ...m, duvarlar: [], hareketli: [], hava: [], balonlar: [{ x: 700, y: 60 }] }, { aci: 270, kuvvet: 50 });
        expect(bos.sonuc).toBe('dustu');
        expect(bos.hepsi).toBe(false);
        // Çekiş → atış dönüşümü: kısa çekiş iptal, tam çekiş kuvvet 100, sola çekiş sağa atar (açı 0)
        expect(F.pullToShot(4, 4)).toBeNull();
        expect(F.pullToShot(-S.CEKME_MAX * 2, 0)).toEqual({ aci: 0, kuvvet: 100 });
        expect(F.pullToShot(0, S.CEKME_MAX / 2)).toEqual({ aci: 90, kuvvet: 50 });
    });

    test(`seviye yapısı: ${BOLUM_SAYISI} bölüm × ${LABIRENT_PER_BOLUM} labirent, geometri kuralları`, () => {
        const { F, LEVELS } = loadPure();
        const { W, H, BALON_R, DUVAR_MIN, PLATFORM_HIZ_MAX, HAVA_GUC } = F.SABIT;
        const hatalar = [];
        const err = (m, msg) => hatalar.push(`${m.id}: ${msg}`);

        expect(LEVELS.length).toBe(BOLUM_SAYISI * LABIRENT_PER_BOLUM);
        const ids = new Set();
        for (let b = 1; b <= BOLUM_SAYISI; b++) {
            const grup = LEVELS.filter((m) => m.bolum === b);
            expect(grup.map((m) => m.sira), `bölüm ${b} sıra`).toEqual([1, 2, 3, 4, 5]);
        }
        for (const m of LEVELS) {
            if (!/^b[1-6]-[1-5]$/.test(m.id) || m.id !== `b${m.bolum}-${m.sira}`) err(m, 'id biçimi');
            if (ids.has(m.id)) err(m, 'id tekrarı');
            ids.add(m.id);
            if (typeof m.ad !== 'string' || !m.ad.trim()) err(m, 'ad boş');
            const duvarlar = m.duvarlar || [];
            const hareketli = m.hareketli || [];
            const hava = m.hava || [];
            const balonlar = m.balonlar || [];

            if (balonlar.length < 1) err(m, 'balon yok');
            for (const d of duvarlar) {
                if (d.w < DUVAR_MIN || d.h < DUVAR_MIN) err(m, `duvar ${d.x},${d.y} ince (${d.w}×${d.h})`);
                if (!rectInCanvas(d, W, H)) err(m, `duvar ${d.x},${d.y} kanvas dışı`);
            }
            balonlar.forEach((b, i) => {
                if (b.x < 24 || b.x > W - 24 || b.y < 24 || b.y > H - 24) err(m, `balon ${i} kenara yakın`);
                for (const d of duvarlar) if (inRect(b.x, b.y, d, BALON_R + 4)) err(m, `balon ${i} duvar içinde/yapışık`);
                for (const p of hareketli) if (inRect(b.x, b.y, sweepBox(p), BALON_R + 4)) err(m, `balon ${i} platform süpürmesinde`);
                for (let j = i + 1; j < balonlar.length; j++) {
                    const o = balonlar[j];
                    if (Math.hypot(o.x - b.x, o.y - b.y) < 30) err(m, `balon ${i}-${j} çok yakın`);
                }
            });
            const s = m.baslangic;
            if (!s || s.x < 40 || s.x > W - 40 || s.y < 40 || s.y > H - 40) err(m, 'başlangıç kenara yakın');
            else {
                for (const d of duvarlar) if (inRect(s.x, s.y, d, 60)) err(m, 'başlangıcın 60 px içinde duvar');
                for (const p of hareketli) if (inRect(s.x, s.y, sweepBox(p), 60)) err(m, 'başlangıcın 60 px içinde platform süpürmesi');
            }
            for (const p of hareketli) {
                if (m.bolum < 4) err(m, 'bölüm 4 öncesi hareketli platform');
                if (p.w < DUVAR_MIN || p.h < DUVAR_MIN) err(m, 'platform ince');
                if (!rectInCanvas(p, W, H) || !rectInCanvas({ x: p.hedef.x, y: p.hedef.y, w: p.w, h: p.h }, W, H)) err(m, 'platform süpürmesi kanvas dışı');
                if (p.x !== p.hedef.x && p.y !== p.hedef.y) err(m, 'platform çapraz hareket ediyor (yalnız yatay/dikey)');
                const yol = Math.hypot(p.hedef.x - p.x, p.hedef.y - p.y);
                if (!(p.sure > 0) || yol * 2 / p.sure > PLATFORM_HIZ_MAX) err(m, `platform hızı > ${PLATFORM_HIZ_MAX}`);
                for (const d of duvarlar) if (rectsOverlap(sweepBox(p), d)) err(m, 'platform süpürmesi duvarla kesişiyor');
            }
            for (const z of hava) {
                if (m.bolum < 5) err(m, 'bölüm 5 öncesi sıcak hava');
                if (!(z.guc >= HAVA_GUC[0] && z.guc <= HAVA_GUC[1])) err(m, `hava gücü ${z.guc} aralık dışı`);
                if (!rectInCanvas(z, W, H)) err(m, 'hava kutusu kanvas dışı');
            }
            const c = m.cozum;
            if (!c || !Number.isInteger(c.aci) || c.aci < 0 || c.aci > 359) err(m, 'cozum.aci tamsayı 0-359 olmalı');
            if (!c || !Number.isInteger(c.kuvvet) || c.kuvvet < 12 || c.kuvvet > 98) err(m, 'cozum.kuvvet tamsayı 12-98 olmalı (tolerans payı)');
        }
        expect(hatalar, hatalar.join('\n')).toEqual([]);
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Canlı akış (tarayıcı): çekiş → uçuş → temiz/ıska → ipucu; klavye; hub'a dönüş → yeniden açılış (sızıntı yok)
const wrap = (page) => page.locator('.bl-wrap');
async function openGame(page) {
    await page.goto('/?oyun=' + SLUG);
    await expect(page.locator('#login-screen')).toBeHidden();
    await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan');
    await expect(wrap(page).locator('canvas')).toBeVisible();
    // Açılış ekranı 500 ms solarak kalkar (js/app.js hideSplash); görünmezken de işaretçiyi yutar → kalkmasını bekle
    await expect(page.locator('#splash-screen')).toBeHidden();
}
// Kayıtlı çözümü (ya da verilen atışı) kanvasta fare çekişine çevirir: çekiş = fırlatma yönünün tersi.
async function cekVeBirak(page, atis) {
    const canvas = wrap(page).locator('canvas');
    const box = await canvas.boundingBox();
    const m = await page.evaluate(() => {
        const w = document.querySelector('.bl-wrap');
        const idx = parseInt(w.dataset.labirent, 10) - 1;
        const bolum = parseInt(w.dataset.bolum, 10) || 1;
        const maze = window.BALON_LABIRENTI_LEVELS.filter((x) => x.bolum === bolum)[idx];
        const S = window.BALON_LABIRENTI_FIZIK.SABIT;
        return { baslangic: maze.baslangic, cozum: maze.cozum, CEKME_MAX: S.CEKME_MAX, W: S.W };
    });
    const a = atis || m.cozum;
    const s = box.width / m.W;
    const rad = a.aci * Math.PI / 180;
    const uz = a.kuvvet / 100 * m.CEKME_MAX * s;
    const from = { x: box.x + m.baslangic.x * s, y: box.y + m.baslangic.y * s };
    const to = { x: from.x - Math.cos(rad) * uz, y: from.y + Math.sin(rad) * uz };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
    return a;
}

test.describe('Balon Labirenti — canlı akış', () => {
    test('kayıtlı çözüm labirenti temizler, ıska sayılır, ikinci ıskada ipucu belirir', async ({ page, errors }) => {
        await openGame(page);
        await expect(wrap(page)).toHaveAttribute('data-labirent', '1/5');
        const a = await cekVeBirak(page);
        const atis = (await wrap(page).getAttribute('data-atis')).split(',').map(Number);
        expect(Math.abs(atis[0] - a.aci)).toBeLessThanOrEqual(1);
        expect(Math.abs(atis[1] - a.kuvvet)).toBeLessThanOrEqual(2);
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5', { timeout: 5000 });
        await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan');
        expect(await page.evaluate(() => GameEngine.getScore())).toMatchObject({ correct: 1, wrong: 0, total: 5 });

        // Kasıtlı ıska: boşluğa (sola, alçak) at
        await cekVeBirak(page, { aci: 200, kuvvet: 40 });
        await expect(wrap(page)).toHaveAttribute('data-durum', 'kacirdi', { timeout: 15000 });
        expect(await page.evaluate(() => GameEngine.getScore())).toMatchObject({ correct: 1, wrong: 1 });
        await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan', { timeout: 5000 });
        await expect(wrap(page)).not.toHaveAttribute('data-ipucu', '1');
        await cekVeBirak(page, { aci: 200, kuvvet: 40 });
        await expect(wrap(page)).toHaveAttribute('data-durum', 'kacirdi', { timeout: 15000 });
        await expect(wrap(page)).toHaveAttribute('data-ipucu', '1', { timeout: 5000 });
        await expect(page.locator('.bl-yeniden')).toBeVisible();
        errors.assertClean();
    });

    test('klavye nişanı: ok tuşları okumayı açar, Enter atar; duyuru metni gelir', async ({ page, errors }) => {
        await openGame(page);
        await page.locator('.bl-wrap canvas').focus();
        await page.keyboard.press('ArrowLeft');
        await expect(page.locator('.bl-okuma')).toHaveClass(/is-acik/);
        await expect(page.locator('.bl-okuma')).toContainText('açı 78°');
        await page.keyboard.press('ArrowUp');
        await expect(page.locator('.bl-okuma')).toContainText('kuvvet 30');
        await page.keyboard.press('Enter');
        await expect(wrap(page)).toHaveAttribute('data-durum', 'ucus');
        await expect(wrap(page)).toHaveAttribute('data-atis', '78,30');
        await expect(page.locator('.bl-duyuru')).toContainText(/temizlendi|Iskaladın/, { timeout: 15000 });
        errors.assertClean();
    });

    test('hub\'a dönüş temiz: döngü durur, kanvas kalmaz; yeniden açılışta tek sahne ve tek ses', async ({ page, errors }) => {
        await openGame(page);
        await page.locator('#game-home').click();
        await expect(page.locator('#hub')).toBeVisible();
        await expect(wrap(page)).toHaveCount(0);
        expect(await page.evaluate(() => BalonLabirenti.durum().rafAktif)).toBe(false);
        // Hub kartından yeniden aç (aynı sayfa → sızıntı gerçek olurdu)
        await page.locator(`#hub-grid .game-card[data-game="${SLUG}"]`).first().click();
        await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan');
        await expect(wrap(page)).toHaveCount(1);
        expect(await page.evaluate(() => BalonLabirenti.durum().rafAktif)).toBe(true);
        // Ses casusu: bir temiz atışta pop sesi en çok balon sayısı kadar (çift dinleyici = iki kat), en az 1
        // (modül aynı karede patlayan balonlar için sesi 16 ms'de bire indirir → tam eşitlik beklenmez).
        await page.evaluate(() => {
            window.__popSayac = 0;
            const orj = AudioManager.play;
            AudioManager.play = function (ad) { if (ad === 'pop') window.__popSayac++; return orj.apply(this, arguments); };
        });
        await cekVeBirak(page);
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        const balon = await page.evaluate(() => window.BALON_LABIRENTI_LEVELS[0].balonlar.length);
        const pop = await page.evaluate(() => window.__popSayac);
        expect(pop).toBeGreaterThanOrEqual(1);
        expect(pop).toBeLessThanOrEqual(balon);
        errors.assertClean();
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Kayıt, harita, yardım, duraklatma, telefon
const KAYIT = 'balonlabirenti_ilerleme';
const kayitKoy = (context, il) => context.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KAYIT, JSON.stringify(il)]);
const kayit = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KAYIT);
// Fırlatıcının sayfadaki yeri: dik telefonda nişan yastığı, ötekilerde sahnedeki kendisi. o: 1 dünya biriminin pikseli
const firlatici = (page) => page.evaluate(() => {
    const d = BalonLabirenti.durum(), g = d.yer, r = document.querySelector('.bl-sahne').getBoundingClientRect();
    const m = window.BALON_LABIRENTI_LEVELS.find((x) => x.bolum === d.bolum && x.sira === d.labirentIdx + 1);
    return Object.assign({ cozum: m.cozum, sagda: m.baslangic.x > 400 }, g.yastik ? { x: r.left + g.yastik.cx, y: r.top + g.yastik.y + g.yastik.cy, o: g.yastik.olcek }
        : { x: r.left + g.ox + (m.baslangic.x - g.x0) * g.s, y: r.top + g.oy + m.baslangic.y * g.s, o: g.s });
});
async function cek(page, atis) {
    const f = await firlatici(page), a = atis || f.cozum, rad = a.aci * Math.PI / 180, uz = a.kuvvet * 1.4 * f.o;
    await page.mouse.move(f.x, f.y);
    await page.mouse.down();
    await page.mouse.move(f.x - Math.cos(rad) * uz, f.y + Math.sin(rad) * uz, { steps: 8 });
    await page.mouse.up();
}
// Hedefin tersine, alçaktan: fırlatıcı soldaysa sola, sağdaysa sağa
async function iskala(page) {
    const { sagda } = await firlatici(page);
    await cek(page, { aci: sagda ? 340 : 200, kuvvet: 40 });
    await expect(wrap(page)).toHaveAttribute('data-durum', 'kacirdi', { timeout: 15000 });
    await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan', { timeout: 5000 });
}

test.describe('Balon Labirenti — kayıt, harita ve yardım', () => {
    test('yarıda bırakıp dönünce aynı labirentten sürer; haritada yıldızlar doğru', async ({ page, errors }) => {
        await openGame(page);
        await cek(page);
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5', { timeout: 15000 });
        expect(await kayit(page)).toEqual({ v: 1, lab: { 'b1-1': 3 }, son: 'b1-2' });
        await page.locator('#game-home').click();
        await expect(wrap(page)).toHaveCount(0);
        await page.locator(`#hub-grid .game-card[data-game="${SLUG}"]`).first().click();
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5');
        await expect(page.locator('.bl-panel')).toHaveCount(0);          // 1. bölümde soru sorulmaz
        await page.locator('.bl-harita-ac').click();
        await expect(page.locator('.bl-kare')).toHaveCount(30);
        await expect(page.locator('.bl-kare:not(:disabled)')).toHaveCount(2);
        await expect(page.locator('[data-lab="b1-1"] img:not(.is-bos)')).toHaveCount(3);
        await page.locator('[data-lab="b1-1"]').click();
        await expect(wrap(page)).toHaveAttribute('data-labirent', '1/5');
        expect((await kayit(page)).son).toBe('b1-2');                    // geri dönmek kalınan yeri bozmaz
        errors.assertClean();
    });

    test('ileride bırakılan oyun "Devam et" kartıyla açılır; Baştan 1. bölümü başlatır', async ({ context, page, errors }) => {
        await kayitKoy(context, { v: 1, lab: { 'b1-1': 3, 'b3-1': 2 }, son: 'b3-2' });
        await openGame(page);
        await expect(page.locator('.bl-panel')).toContainText('Devam et: 3. bölüm');
        await page.getByRole('button', { name: 'Baştan' }).click();
        await expect(page.locator('.bl-panel')).toHaveCount(0);
        await expect(wrap(page)).toHaveAttribute('data-bolum', '1');
        await page.evaluate(() => GameEngine.startGame(GameEngine.getCurrentGame(), 1));
        await page.getByRole('button', { name: 'Devam et: 3. bölüm' }).click();
        await expect(wrap(page)).toHaveAttribute('data-bolum', '3');
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5');
        await expect(page.locator('.bl-panel')).toHaveCount(0);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(3);
        errors.assertClean();
    });

    test('ıskaladıkça yardım artar; altıncıda "Bunu sonra çözeyim" labirenti yıldızsız geçer', async ({ page, errors }) => {
        test.setTimeout(90000);
        await openGame(page);
        const kademeler = [];
        for (let i = 0; i < 6; i++) { await iskala(page); kademeler.push(await wrap(page).getAttribute('data-kademe')); }
        expect(kademeler).toEqual([null, '1', '1', '2', '2', '3']);
        await page.locator('.bl-sonra').click();
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5');
        await expect(page.locator('.bl-sonra')).toBeHidden();
        expect(await kayit(page)).toEqual({ v: 1, lab: { 'b1-1': 0 }, son: 'b1-2' });
        errors.assertClean();
    });

    test('P duraklatır: top havada durur, sürdürünce uçuş biter; düğme de aynı işi yapar', async ({ page, errors }) => {
        await openGame(page);
        await cek(page, { aci: 75, kuvvet: 80 });
        await page.waitForTimeout(300);
        await page.keyboard.press('p');
        await expect(page.locator('.bl-panel')).toContainText('Mola');
        await page.waitForTimeout(2500);
        await expect(wrap(page)).toHaveAttribute('data-durum', 'ucus');
        await page.keyboard.press('p');
        await expect(page.locator('.bl-panel')).toHaveCount(0);
        await expect(wrap(page)).toHaveAttribute('data-durum', /kacirdi|temizlendi/, { timeout: 15000 });
        await page.locator('.bl-dur').click();
        await page.getByRole('button', { name: 'Devam et' }).click();
        await expect(page.locator('.bl-panel')).toHaveCount(0);
        errors.assertClean();
    });

    test('birinci bölüm baştan sona: beş labirent, pencere açılmadan ikinci bölüm', async ({ page, errors }) => {
        test.setTimeout(120000);
        await openGame(page);
        for (let i = 1; i <= 5; i++) {
            await expect(wrap(page)).toHaveAttribute('data-labirent', i + '/5', { timeout: 15000 });
            await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan');
            await expect(page.locator('.bl-panel, dialog[open]')).toHaveCount(0);
            await cek(page);
            await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        }
        await expect(wrap(page)).toHaveAttribute('data-bolum', '2', { timeout: 10000 });
        await expect(wrap(page)).toHaveAttribute('data-labirent', '1/5');
        await expect(page.locator('dialog[open]')).toHaveCount(0);
        expect(await page.evaluate((s) => Progress.getLevelStars(s, 1), SLUG)).toBe(3);
        expect((await kayit(page)).son).toBe('b2-1');
        errors.assertClean();
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Denetim turu 1: her kusurun kendi testi
const okuma = (page) => page.locator('.bl-okuma');
async function labirenteGit(page, id) {
    await page.locator('.bl-harita-ac').click();
    await page.locator(`[data-lab="${id}"]`).click();
    await expect(wrap(page)).toHaveAttribute('data-bolum', id[1]);
    await expect(wrap(page)).toHaveAttribute('data-labirent', id[3] + '/5');
    await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan');
}
const HEPSI_ACIK = { v: 1, lab: { 'b6-5': 1 }, son: 'b1-1' };

test.describe('Balon Labirenti — denetim 1', () => {
    test('klavyede nişan almadan Enter, Enter labirenti çözmez', async ({ context, page, errors }) => {
        await kayitKoy(context, HEPSI_ACIK);
        await openGame(page);
        for (const id of ['b1-1', 'b1-2', 'b6-1']) {                    // eski başlangıç nişanı (45° / 60) üçünü de çözüyordu
            await labirenteGit(page, id);
            await page.keyboard.press('Enter');
            await expect(okuma(page)).toHaveClass(/is-acik/);
            await page.keyboard.press('Enter');
            await expect(wrap(page)).toHaveAttribute('data-durum', /kacirdi|temizlendi/, { timeout: 15000 });
            await expect(wrap(page), id).toHaveAttribute('data-durum', 'kacirdi');
            await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan', { timeout: 5000 });
        }
        errors.assertClean();
    });

    test('ıskadan sonra klavye nişanı son atıştan sürer; yeni labirentte başa döner', async ({ page, errors }) => {
        await openGame(page);
        for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('ArrowDown');
        await expect(okuma(page)).toContainText('açı 87°');
        await page.keyboard.press('Enter');
        await expect(wrap(page)).toHaveAttribute('data-atis', '87,20');
        await expect(wrap(page)).toHaveAttribute('data-durum', 'kacirdi', { timeout: 15000 });
        await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan', { timeout: 5000 });
        await page.keyboard.press('Enter');                             // önce nişanı gösterir
        await expect(okuma(page)).toContainText('açı 87°');
        await expect(okuma(page)).toContainText('kuvvet 20');
        await page.keyboard.press('ArrowRight');
        await expect(okuma(page)).toContainText('açı 84°');
        await page.keyboard.press('Enter');
        await expect(wrap(page)).toHaveAttribute('data-atis', '84,20');
        await expect(wrap(page)).toHaveAttribute('data-durum', 'kacirdi', { timeout: 15000 });
        await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan', { timeout: 5000 });
        await page.keyboard.press('ArrowUp');                           // oka basınca da oradan sürer
        await expect(okuma(page)).toContainText('açı 84°');
        await expect(okuma(page)).toContainText('kuvvet 25');
        await cek(page);                                                // fareyle çöz → yeni labirent, yeni başlangıç
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5', { timeout: 15000 });
        await page.keyboard.press('Enter');
        await expect(okuma(page)).toContainText('açı 75°');
        errors.assertClean();
    });

    for (const [ad, w, h] of [['masaüstü', 1366, 768], ['dik telefon', 390, 780]]) {
        test(`${ad}: yatayın altına inince "aşağı 1°" yazar, açı yayı tam çember olmaz`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await openGame(page);
            // Yayın kırmızı pikselleri: 1° ile 359° neredeyse aynı kalmalı
            const kirmizi = async (dy) => {
                // Tam piksel: WebKit fare konumunu yuvarlar, kesirli çekiş 1° yerine 2° okunabilir
                const f = await firlatici(page), x = Math.round(f.x), y = Math.round(f.y), uz = Math.round(0.5 * 140 * f.o);
                await page.mouse.move(x, y);
                await page.mouse.down();
                await page.mouse.move(x - uz, y + dy, { steps: 4 });
                await expect(okuma(page)).toHaveClass(/is-acik/);
                const say = () => page.evaluate(() => {
                    const c = document.querySelector(BalonLabirenti.durum().yer.yastik ? '.bl-yastik' : '.bl-hareket');
                    const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                    let t = 0;
                    for (let i = 0; i < p.length; i += 4) if (p[i] === 229 && p[i + 1] === 83 && p[i + 2] === 61 && p[i + 3] === 255) t++;
                    return t;
                });
                await expect.poll(say).toBeGreaterThan(100);            // ok ucu çizilene dek bekle (WebKit'te ilk kare gecikebilir)
                await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
                const n = await say(), yazi = await okuma(page).textContent();
                await page.evaluate(() => document.querySelector('.bl-sahne').dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })));
                await page.mouse.up();
                return { n, yazi };
            };
            const ust = await kirmizi(1), alt = await kirmizi(-1);
            expect(ust.yazi).toMatch(/^açı 1°/);
            expect(alt.yazi).toMatch(/^aşağı 1°/);
            expect(alt.n).toBeLessThan(ust.n * 1.4 + 40);
        });
    }

    for (const [ad, w, h] of [['masaüstü', 1366, 768], ['dik telefon', 390, 780], ['en dar telefon', 320, 568], ['yatay telefon', 844, 390]]) {
        test(`${ad}: üst yazılar hiçbir karede birbirine binmez, en uzunları da sığar`, async ({ context, page, errors }) => {
            test.setTimeout(90000);
            await page.setViewportSize({ width: w, height: h });
            await kayitKoy(context, HEPSI_ACIK);
            await openGame(page);
            // b2-3: ipucu en uzunlardan. Her karede görünen yazıların kutuları karşılaştırılır
            await labirenteGit(page, 'b2-3');
            await page.evaluate(() => {
                window.__binen = new Set(); window.__gorulen = new Set();
                const bak = () => {
                    const g = [...document.querySelectorAll('.bl-okuma, .bl-toast, .bl-sonra')].filter((e) => !e.hidden && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.02);
                    for (const e of g) window.__gorulen.add(e.textContent.replace(/\d+/g, '#'));
                    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
                        const a = g[i].getBoundingClientRect(), b = g[j].getBoundingClientRect();
                        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) window.__binen.add(g[i].textContent + ' × ' + g[j].textContent);
                    }
                    requestAnimationFrame(bak);
                };
                bak();
            });
            for (let i = 0; i < 6; i++) await iskala(page);
            await expect(page.locator('.bl-sonra')).toBeVisible({ timeout: 4000 });
            await page.waitForTimeout(300);
            await page.locator('.bl-sonra').click();
            await expect(wrap(page)).toHaveAttribute('data-labirent', '4/5');
            await expect(page.locator('.bl-toast')).toContainText('geri dönebilirsin');
            await expect(okuma(page)).toHaveClass(/is-ipucu/, { timeout: 4000 });   // yeni labirentin ipucu sırasını bekler
            const { binen, gorulen } = await page.evaluate(() => ({ binen: [...window.__binen], gorulen: [...window.__gorulen] }));
            expect(binen).toEqual([]);
            for (const y of ['Bunu sonra çözeyim', 'Olmadı, bir daha!', 'Bölümler\'den geri dönebilirsin.']) expect(gorulen).toContain(y);
            // En uzun metinler: ekrandan ve yan göstergelerden taşmaz; nişan kutusu ile düğme, balonlardan kaçış hesabındaki boyu aşmaz
            const olcu = await page.evaluate(() => {
                const K = window.BALON_LABIRENTI_KURAL, L = window.BALON_LABIRENTI_LEVELS, g = BalonLabirenti.durum().yer, sahne = document.querySelector('.bl-sahne').getBoundingClientRect();
                const o = document.querySelector('.bl-okuma'), y = o.firstElementChild, t = document.querySelector('.bl-toast'), s = document.querySelector('.bl-sonra'), sorun = [];
                const yan = [...document.querySelectorAll('.bl-sol, .bl-sag')].map((e) => e.getBoundingClientRect());
                const bak = (e, ad) => {
                    const r = e.getBoundingClientRect();
                    if (r.left < sahne.left + 2 || r.right > sahne.right - 2) sorun.push('taşıyor: ' + ad);
                    for (const b of yan) if (r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom) sorun.push('göstergeye biniyor: ' + ad);
                    return r;
                };
                o.style.marginLeft = ''; o.className = 'bl-okuma is-acik is-ipucu';
                // İpucu kendi labirentinin hiçbir duvarını ve balonunu örtmez (ölçüler o labirent açıkken geçerli olan yerleşimden)
                for (const m of L) {
                    y.textContent = m.ipucu;
                    const r = bak(o, m.ipucu), p = window.BalonSahne.yerlesim(sahne.width, sahne.height, K.kameraKutusu(m));
                    const ortuyor = (x, y0, w, h) => { const sol = sahne.left + p.ox + (x - p.x0) * p.s, ust = sahne.top + p.oy + y0 * p.s; return sol < r.right && r.left < sol + w * p.s && ust < r.bottom && r.top < ust + h * p.s; };
                    if (m.duvarlar.some((d) => ortuyor(d.x, d.y, d.w, d.h)) || m.balonlar.some((b) => ortuyor(b.x - 16, b.y - 16, 32, 32))) sorun.push(m.id + ' ipucu labirenti örtüyor');
                }
                o.className = 'bl-okuma is-acik';
                const n = document.createElement('span'); n.className = 'bl-okuma__ayrac'; n.textContent = '·';
                y.replaceChildren(K.aciYaz(202), n, 'kuvvet 100');
                const boy = K.okumaBoyu(g), r1 = bak(o, 'nişan'), sinir = (r, ad) => { if (r.width / 2 > boy.yari + 1 || r.bottom - sahne.top > boy.alt + 1) sorun.push(`${ad} ${Math.round(r.width / 2)}×${Math.round(r.bottom - sahne.top)} > ${boy.yari}×${Math.round(boy.alt)}`); };
                sinir(r1, 'nişan kutusu');
                s.hidden = false; sinir(bak(s, 'sonra'), 'sonra düğmesi'); s.hidden = true;
                for (const [tur, yazi] of [['iska', '3 balon patladı, 5 kaldı.'], ['iska', 'Az kaldı! 2 balon kaldı.'], ['bilgi', 'Bölümler\'den geri dönebilirsin.'], ['bilgi', 'Baştan! Yine 3 yıldız alabilirsin.']]) { t.className = 'bl-toast is-acik is-' + tur; t.style.transition = 'none'; t.textContent = yazi; bak(t, yazi); }
                return sorun;
            });
            expect(olcu).toEqual([]);
            errors.assertClean();
        });
    }

    test('eski hub yıldızı olan çocukta harita açık, oyun kaldığı bölümü önerir', async ({ page, errors }) => {
        await openGame(page);
        await page.locator('#game-home').click();
        await page.evaluate(([s, k]) => { for (let b = 1; b <= 4; b++) Progress.setLevelStars(s, b, 2); localStorage.removeItem(k); }, [SLUG, KAYIT]);
        await page.locator(`#hub-grid .game-card[data-game="${SLUG}"]`).first().click();
        await expect(page.locator('.bl-panel')).toContainText('Devam et: 5. bölüm');
        await page.getByRole('button', { name: 'Baştan' }).click();
        await page.locator('.bl-harita-ac').click();
        await expect(page.locator('.bl-kare:not(:disabled)')).toHaveCount(21);
        await expect(page.locator('[data-lab="b5-1"]')).toBeEnabled();
        errors.assertClean();
    });

    test('"Yeniden" atış yokken görünmez; ıskadan sonra atış sayısını sıfırlar, yardım kalır', async ({ page, errors }) => {
        await openGame(page);
        const dugme = page.locator('.bl-yeniden');
        await expect(dugme).toBeHidden();
        for (let i = 0; i < 3; i++) await iskala(page);
        await expect(dugme).toBeVisible();
        await dugme.click();
        await expect(dugme).toBeHidden();
        expect(await page.evaluate(() => BalonLabirenti.durum().atis)).toBe(0);
        await expect(wrap(page)).toHaveAttribute('data-ipucu', '1');
        await cek(page);
        await expect(wrap(page)).toHaveAttribute('data-durum', 'ucus');
        await expect(dugme).toBeVisible();
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        expect((await kayit(page)).lab['b1-1']).toBe(3);
        // Kutlama sürerken basılacak bir iş yok: düğme durum değişmeden gizlenmiş olmalı
        expect(await page.evaluate(() => [document.querySelector('.bl-wrap').dataset.durum, getComputedStyle(document.querySelector('.bl-yeniden')).visibility])).toEqual(['temizlendi', 'hidden']);
        errors.assertClean();
    });

    test('"Yeniden" ıska yazısı dururken de çalışır, boşa basılmaz', async ({ page, errors }) => {
        await openGame(page);
        await cek(page, { aci: 100, kuvvet: 30 });
        await expect(wrap(page)).toHaveAttribute('data-durum', 'kacirdi', { timeout: 15000 });
        const sonuc = await page.evaluate(() => {
            const w = document.querySelector('.bl-wrap'), once = w.dataset.durum;
            document.querySelector('.bl-yeniden').click();
            return [once, w.dataset.durum, BalonLabirenti.durum().atis];
        });
        expect(sonuc).toEqual(['kacirdi', 'nisan', 0]);
        await expect(page.locator('.bl-yeniden')).toBeHidden();
        await page.waitForTimeout(1500);                                // iptal edilen bekleme sonradan araya girmez
        await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan');
        await cek(page);
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        expect((await kayit(page)).lab['b1-1']).toBe(3);
        errors.assertClean();
    });

    test('ortak ikonlar da inmezse kırık resim kutusu kalmaz, harita ve yıldızlar okunur', async ({ context, page }) => {
        await kayitKoy(context, { v: 1, lab: { 'b1-1': 3, 'b1-2': 1 }, son: 'b1-3' });
        await page.route(/assets\/images\/oyun\//, (route) => route.abort());
        await openGame(page);
        const kirik = () => page.evaluate(() => [...document.querySelectorAll('.bl-sahne img')].filter((i) => i.complete && !i.naturalWidth).length);
        await expect.poll(kirik).toBe(0);
        for (const k of ['.bl-harita-ac', '.bl-dur']) await expect(page.locator(k + ' .bl-yedek')).toBeVisible();
        await page.locator('.bl-harita-ac').click();
        await expect.poll(kirik).toBe(0);
        await expect(page.locator('.bl-kapat .bl-yedek')).toBeVisible();
        await expect(page.locator('[data-lab="b1-1"] .bl-yedek:not(.is-bos)')).toHaveCount(3);
        await expect(page.locator('[data-lab="b1-2"] .bl-yedek:not(.is-bos)')).toHaveCount(1);
        await page.locator('.bl-kapat').click();
        await expect(page.locator('.bl-panel')).toHaveCount(0);
    });
});

test.describe('Balon Labirenti — ekranlar', () => {
    test('çizimler inmezse düz çizimle oynanır', async ({ page }) => {
        const patlak = [];
        page.on('pageerror', (e) => patlak.push(e.message));
        await page.route(/assets\/images\/oyun\/balon-labirenti\//, (route) => route.abort());
        await openGame(page);
        // Sahne boş kalmasın: hareketli tuvalde fırlatıcı ve balonlar, sabit tuvalde duvarlar boyanmış olmalı
        for (const k of ['.bl-canvas', '.bl-hareket']) {
            const dolu = await page.locator(k).evaluate((c) => {
                const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                let n = 0;
                for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
                return n / (d.length / 4);
            });
            expect(dolu, k).toBeGreaterThan(0.004);
        }
        if (process.env.YEDEK_RESIM) await page.screenshot({ path: process.env.YEDEK_RESIM });
        await cek(page);
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5', { timeout: 15000 });
        expect(patlak).toEqual([]);
    });

    test('sekme gizlenince oyun kendini duraklatır', async ({ page, errors }) => {
        await openGame(page);
        await cek(page, { aci: 75, kuvvet: 80 });
        await page.evaluate(() => {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await expect(page.locator('.bl-panel')).toContainText('Mola');
        await expect(wrap(page)).toHaveAttribute('data-durum', 'ucus');
        errors.assertClean();
    });

    test('1366×768: sahne en az 1000 px, göstergeler sahnenin dışında', async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 768 });
        await openGame(page);
        const s = await wrap(page).boundingBox();
        expect(s.width).toBeGreaterThanOrEqual(1000);
        for (const k of ['.bl-sol', '.bl-sag']) {
            const b = await page.locator(k).boundingBox();
            expect(b.x + b.width <= s.x + 2 || b.x >= s.x + s.width - 2, k).toBe(true);
        }
    });

    for (const [w, h] of [[390, 780], [360, 640], [320, 568]]) {
        test(`${w}×${h} dik telefon: hiçbir şey yan yatmaz, labirent dokunuşla çözülür`, async ({ browser, browserName, baseURL }) => {
            const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, baseURL });
            await seedGuest(c, allLockKeys);
            await c.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
            await c.addInitScript(FIREBASE_STUB);
            const page = await c.newPage();
            await openGame(page);
            const b = await wrap(page).boundingBox();
            expect(await wrap(page).evaluate((e) => getComputedStyle(e).transform)).toBe('none');
            expect(b.width).toBeGreaterThan(b.height);
            expect(b.x).toBeGreaterThanOrEqual(-1);
            expect(b.x + b.width).toBeLessThanOrEqual(w + 1);
            await expect(page.locator('.bl-yastik')).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
            for (const d of await page.locator('.bl-sag button').all()) {
                const k = await d.boundingBox();
                expect(Math.min(k.width, k.height)).toBeGreaterThanOrEqual(44);
                expect(k.x + k.width).toBeLessThanOrEqual(w);
            }
            const sol = await page.locator('.bl-sol').boundingBox(), sag = await page.locator('.bl-sag').boundingBox();
            expect(sol.x + sol.width).toBeLessThanOrEqual(sag.x);
            if (browserName === 'chromium') {                            // gerçek parmak: CDP dokunma olayları
                const f = await firlatici(page), rad = f.cozum.aci * Math.PI / 180, uz = f.cozum.kuvvet * 1.4 * f.o, cdp = await c.newCDPSession(page);
                const nokta = (k) => [{ x: f.x - Math.cos(rad) * uz * k, y: f.y + Math.sin(rad) * uz * k }];
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: nokta(0) });
                for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: nokta(i / 8) });
                await expect(page.locator('.bl-okuma')).toContainText('kuvvet');
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            } else await cek(page);
            await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
            await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5', { timeout: 5000 });
            await c.close();
        });
    }
});

test.describe('Balon Labirenti — son dokunuş', () => {
    test('tuvalde duran parmak varken öteki parmakla nişan alınır', async ({ browser, browserName, baseURL }) => {
        const c = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, baseURL });
        await seedGuest(c, allLockKeys);
        await c.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await c.addInitScript(FIREBASE_STUB);
        const page = await c.newPage();
        await openGame(page);
        const f = await firlatici(page), rad = f.cozum.aci * Math.PI / 180, uz = f.cozum.kuvvet * 1.4 * f.o, s = await page.locator('.bl-sahne').boundingBox();
        const bas = { x: s.x + 30, y: s.y + s.height - 40, id: 1 }, nokta = (k) => ({ x: f.x - Math.cos(rad) * uz * k, y: f.y + Math.sin(rad) * uz * k, id: 2 });
        if (browserName === 'chromium') {                                // gerçek parmak: CDP dokunma olayları
            const cdp = await c.newCDPSession(page), yolla = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
            await yolla('touchStart', [bas]);
            await yolla('touchMove', [{ ...bas, x: bas.x + 6 }]);        // başparmak hafifçe kayar
            await yolla('touchStart', [{ ...bas, x: bas.x + 6 }, nokta(0)]);
            for (let i = 1; i <= 8; i++) await yolla('touchMove', [{ ...bas, x: bas.x + 6 }, nokta(i / 8)]);
            await expect(okuma(page)).toContainText('kuvvet');
            await yolla('touchEnd', [nokta(1)]);                         // yalnız nişan parmağı kalkar
        } else {
            await page.evaluate(([b, l]) => {
                const yolla = (tur, n) => document.querySelector('.bl-sahne').dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: n.id, pointerType: 'touch', clientX: n.x, clientY: n.y, button: 0 }));
                yolla('pointerdown', b); yolla('pointermove', { ...b, x: b.x + 6 });
                yolla('pointerdown', l[0]); l.forEach((n) => yolla('pointermove', n)); yolla('pointerup', l[l.length - 1]);
            }, [bas, [0, 0.25, 0.5, 0.75, 1].map(nokta)]);
        }
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        await c.close();
    });

    test('son labirent kutlanırken çıkılırsa bölüm yıldızı hem oyunda hem hub\'da kalır', async ({ context, page, errors }) => {
        await kayitKoy(context, { v: 1, lab: { 'b1-1': 3, 'b1-2': 3, 'b1-3': 3, 'b1-4': 3 }, son: 'b1-5' });
        await openGame(page);
        await expect(wrap(page)).toHaveAttribute('data-labirent', '5/5');
        await cek(page);
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        await page.evaluate(() => document.querySelector('#game-home').click());
        await expect(wrap(page)).toHaveCount(0);
        const k = await kayit(page);
        expect([k.lab['b1-5'], k.son]).toEqual([3, 'b2-1']);
        expect(await page.evaluate((s) => Progress.getLevelStars(s, 1), SLUG)).toBe(3);
        errors.assertClean();
    });

    test('bitmiş ama hub yıldızı eksik kalmış eski kayıt açılışta tamamlanır; yarım bölüm yıldız almaz', async ({ context, page, errors }) => {
        await kayitKoy(context, { v: 1, lab: { 'b1-1': 3, 'b1-2': 3, 'b1-3': 2, 'b1-4': 1, 'b1-5': 1, 'b2-1': 3, 'b2-2': 3 }, son: 'b2-3' });
        await openGame(page);
        expect(await page.evaluate((s) => [1, 2, 3].map((b) => Progress.getLevelStars(s, b)), SLUG)).toEqual([2, 0, 0]);
        errors.assertClean();
    });

    test('yavaş ağda hemen başlayınca oyunda kalınır, resimler sonradan gelir', async ({ page, errors }) => {
        test.setTimeout(60000);
        await page.route(/assets\/images\/oyun\/balon-labirenti\//, async (route) => { await new Promise((r) => setTimeout(r, 7000)); await route.continue().catch(() => {}); });
        await openGame(page);
        await cek(page);
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5', { timeout: 15000 });
        await page.waitForTimeout(6000);
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5');
        await expect(page.locator('.bl-balon-ikon canvas')).toBeVisible();
        errors.assertClean();
    });

    for (const [w, h] of [[1366, 625], [2560, 1300], [320, 568], [568, 320], [700, 600]]) {
        test(`${w}×${h}: gösterge, harita, mola ve "Devam et" kartı kesilmez`, async ({ context, page, errors }) => {
            await page.setViewportSize({ width: w, height: h });
            await kayitKoy(context, HEPSI_ACIK);
            const kesik = (secim) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => {
                const r = e.getBoundingClientRect();
                return r.width && (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 || e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1);
            }).map((e) => e.className), secim);
            await page.goto('/');
            await openGame(page);
            await labirenteGit(page, 'b3-2');                            // tek sözcüklü en uzun ad: bölünemez
            expect(await kesik('.bl-etiket, .bl-ad')).toEqual([]);
            await labirenteGit(page, 'b4-3');                            // adı en uzun labirent
            expect(await kesik('.bl-wrap, .bl-sol, .bl-ad, .bl-etiket, .bl-kalan, .bl-sag button, .bl-okuma, .bl-yastik')).toEqual([]);
            await page.locator('.bl-harita-ac').click();
            expect(await kesik('.bl-panel, .bl-panel button, .bl-harita__bolum')).toEqual([]);
            const elHizi = () => page.waitForTimeout(400);               // dar ekranda düğmeler üst üste denk gelir: 350 ms içindeki ikinci basış çift dokunuş sayılır
            await elHizi();
            await page.locator('.bl-kapat').click();
            await elHizi();
            await page.locator('.bl-dur').click();
            await expect(page.locator('.bl-panel')).toContainText('Mola');
            expect(await kesik('.bl-panel, .bl-panel button')).toEqual([]);
            errors.assertClean();
        });
    }

    test('hub sesi kapalıyken oyun susar; uzun basınca tarayıcı menüsü açılmaz', async ({ page }) => {
        await page.addInitScript(() => { window.__ton = 0; for (const T of [window.AudioContext, window.webkitAudioContext]) if (T) { const o = T.prototype.createOscillator; T.prototype.createOscillator = function () { window.__ton++; return o.call(this); }; } });
        await openGame(page);
        await page.evaluate(() => { AudioManager.setEnabled(false); window.__ton = 0; });
        await cek(page);
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        expect(await page.evaluate(() => window.__ton)).toBe(0);
        const engelli = await page.evaluate(() => ['.bl-canvas', '.bl-hareket', '.bl-dur img', '.bl-sol'].map((q) => !document.querySelector(q).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))));
        expect(engelli).toEqual([true, true, true, true]);
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Son bakış: iki parmak, çift dokunuş, yarım kalan çekiş, basılı tuş, inmeyen resim
async function telefon(browser, baseURL, [width, height], il) {
    const c = await browser.newContext({ viewport: { width, height }, hasTouch: true, baseURL, reducedMotion: 'reduce' });
    await seedGuest(c, allLockKeys);
    await c.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
    await c.addInitScript(FIREBASE_STUB);
    if (il) await kayitKoy(c, il);
    const page = await c.newPage();
    await openGame(page);
    return { c, page };
}
// Parmaklar: Chromium'da gerçek dokunma (CDP; touchEnd listesi kalkan parmaktır), WebKit'te aynı işaretçi olayları
async function parmaklar(c, page, browserName) {
    const cdp = browserName === 'chromium' ? await c.newCDPSession(page) : null, P = new Map();
    const elle = (tur, id) => page.evaluate(([t, n, ilk]) => {
        window.__hedef = window.__hedef || {};
        const h = t === 'pointerdown' ? (window.__hedef[n.id] = document.elementFromPoint(n.x, n.y)) : window.__hedef[n.id];
        h.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: n.id, pointerType: 'touch', isPrimary: ilk, clientX: n.x, clientY: n.y, button: t === 'pointermove' ? -1 : 0 }));
    }, [tur, P.get(id), [...P.keys()][0] === id]);
    const yolla = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const o = {
        async koy(id, x, y) { P.set(id, { x, y, id }); await (cdp ? yolla('touchStart', [...P.values()]) : elle('pointerdown', id)); },
        async oynat(id, x, y) { P.set(id, { x, y, id }); await (cdp ? yolla('touchMove', [...P.values()]) : elle('pointermove', id)); },
        async kaldir(id) { const q = P.get(id); if (!cdp) await elle('pointerup', id); P.delete(id); if (cdp) await yolla('touchEnd', P.size ? [q] : []); },
        async dokun(id, secim, sure = 40) {
            const b = await page.locator(secim).boundingBox();
            await o.koy(id, b.x + b.width / 2, b.y + b.height / 2);
            await page.waitForTimeout(sure);
            await o.kaldir(id);
        },
    };
    return o;
}

test.describe('Balon Labirenti — son bakış', () => {
    test('ekranda duran parmak varken düğmeler öteki parmakla çalışır; kilitli kare ve uzun duran parmak basmaz', async ({ browser, browserName, baseURL }) => {
        const { c, page } = await telefon(browser, baseURL, [1024, 768], { v: 1, lab: { 'b1-1': 3 }, son: 'b1-2' });
        const p = await parmaklar(c, page, browserName), s = await page.locator('.bl-sahne').boundingBox(), panel = page.locator('.bl-panel');
        await p.koy(1, s.x + 40, s.y + s.height - 30);                   // tableti tutan el
        await p.dokun(2, '.bl-dur');
        await expect(panel).toContainText('Mola');
        await p.dokun(2, '.bl-dugme--ana');
        await expect(panel).toHaveCount(0);
        await p.dokun(2, '.bl-harita-ac');
        await expect(panel).toContainText('Bölümler');
        await p.dokun(2, '[data-lab="b3-3"]');                          // kilitli
        await expect(panel).toBeVisible();
        await p.dokun(2, '[data-lab="b1-1"]');
        await expect(wrap(page)).toHaveAttribute('data-labirent', '1/5');
        await expect(panel).toHaveCount(0);
        await p.dokun(2, '.bl-dur', 1100);                              // düğmenin üstünde duran el
        await expect(panel).toHaveCount(0);
        await p.kaldir(1);
        await page.locator('.bl-dur').tap();                            // tek parmak yine bir kez basar
        await expect(panel).toContainText('Mola');
        await c.close();
    });

    test('topta bekleyen parmağın yanına avuç konunca çekiş boşa gitmez', async ({ browser, browserName, baseURL }) => {
        const { c, page } = await telefon(browser, baseURL, [390, 780]);
        const p = await parmaklar(c, page, browserName), f = await firlatici(page), rad = f.cozum.aci * Math.PI / 180, uz = f.cozum.kuvvet * 1.4 * f.o;
        await p.koy(1, f.x, f.y);
        await page.waitForTimeout(300);
        await p.koy(2, 50, 750);                                        // avuç
        for (let i = 1; i <= 8; i++) await p.oynat(1, f.x - Math.cos(rad) * uz * i / 8, f.y + Math.sin(rad) * uz * i / 8);
        await expect(okuma(page)).toContainText('kuvvet ' + f.cozum.kuvvet);
        await p.oynat(2, 56, 750);                                      // kıpırdayan avuç nişanı almaz
        await expect(okuma(page)).toContainText('kuvvet ' + f.cozum.kuvvet);
        await p.kaldir(1);
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 15000 });
        await p.kaldir(2);
        await expect(wrap(page)).toHaveAttribute('data-labirent', '2/5', { timeout: 5000 });
        await c.close();
    });

    test('Mola\'da "Bölümler"e çift dokununca haritadaki kareye basılmış olmaz', async ({ browser, browserName, baseURL }) => {
        const { c, page } = await telefon(browser, baseURL, [390, 780], HEPSI_ACIK);
        await page.locator('.bl-dur').tap();
        const b = await page.locator('.bl-perde--dur .bl-dugme:not(.bl-dugme--ana)').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        if (browserName === 'chromium') { await page.touchscreen.tap(x, y); await page.touchscreen.tap(x, y); } else await page.mouse.click(x, y, { clickCount: 2 });
        await page.waitForTimeout(500);
        await expect(page.locator('.bl-perde--harita')).toBeVisible();
        await expect(wrap(page)).toHaveAttribute('data-bolum', '1');
        await page.locator('[data-lab="b2-2"]').tap();                  // sonraki gerçek dokunuş çalışır
        await expect(wrap(page)).toHaveAttribute('data-bolum', '2');
        await c.close();
    });

    test('çekerken sekme gizlenirse "açı · kuvvet" kutusu dönünce ekranda kalmaz', async ({ page, errors }) => {
        await openGame(page);
        const f = await firlatici(page);
        await page.mouse.move(f.x, f.y);
        await page.mouse.down();
        await page.mouse.move(f.x - 80, f.y + 60, { steps: 5 });
        await expect(okuma(page)).toContainText('kuvvet');
        await page.evaluate(() => {
            for (const gizli of [true, false]) {
                Object.defineProperty(document, 'hidden', { configurable: true, get: () => gizli });
                document.dispatchEvent(new Event('visibilitychange'));
            }
        });
        await page.mouse.up();
        await expect(okuma(page)).not.toContainText('kuvvet', { timeout: 2000 });
        await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan');
        errors.assertClean();
    });

    test('basılı tutulan Enter nişanı açar, topu atmaz', async ({ page, errors }) => {
        await openGame(page);
        for (let i = 0; i < 6; i++) await page.keyboard.down('Enter');   // ilkinden sonrakiler tuş tekrarıdır
        await page.keyboard.up('Enter');
        await expect(okuma(page)).toContainText('kuvvet');
        await expect(wrap(page)).toHaveAttribute('data-durum', 'nisan');
        await page.keyboard.press('Enter');
        await expect(wrap(page)).toHaveAttribute('data-durum', 'ucus');
        errors.assertClean();
    });

    test('resimler inmezken harita ve bölümler gezilince aynı dosya 5 saniyede en çok 2 kez istenir', async ({ context, page }) => {
        await kayitKoy(context, HEPSI_ACIK);
        const istek = {};
        await context.route(/assets\/images\/oyun\//, (route) => { const u = new URL(route.request().url()).pathname; (istek[u] = istek[u] || []).push(Date.now()); return route.abort(); });
        await openGame(page);
        await page.waitForTimeout(300);
        for (let i = 0; i < 3; i++) { await page.locator('.bl-harita-ac').click(); await page.waitForTimeout(150); await page.locator('.bl-kapat').click(); await page.waitForTimeout(400); }
        for (const id of ['b4-1', 'b5-1', 'b6-1']) { await labirenteGit(page, id); await page.waitForTimeout(200); }
        const cok = Object.entries(istek).filter(([, l]) => l.some((t, i) => l[i + 2] - t < 5000)).map(([u, l]) => u.split('/').pop() + ' ' + l.length);
        expect(cok).toEqual([]);
        await cek(page);                                                // yine oynanır
        await expect(wrap(page)).toHaveAttribute('data-durum', 'temizlendi', { timeout: 20000 });
    });
});
