/* ============================================
   Klavye Kâşifi (Tıkır'ın Gezi Defteri) testleri — kesintisiz akış (13 Eki 2026, yeni dünya 25 Ara 2026)
   --------------------------------------------
   1) İçerik (Node, tarayıcısız): kısım sırası Harfler → Heceler → Kelimeler → Cümleler → Rakamlar → Noktalama;
      klavyedeki 32 harfin, 10 rakamın ve . , ? ! işaretlerinin hepsi gelir; cümle kısmı noktalamasız;
      yalnız ekran klavyesindeki karakterler; bölüm ≤ 12 tur; data/games.json levels = kısım sayısı.
   2) "35 dakikalık ders" bütçesi: hatasız, okuma payı SIFIR alt sınırla bile 30 kelime/dk (2,5 vuruş/sn)
      bitiremez; 48 kelime/dk (4 vuruş/sn, usta) bitirir. İçerik kısalırsa burası kırılır.
   3) Canlı akış (tarayıcı, page.clock): açılışta başlangıç seçici (Enter = baştan; kısım kartı; bölüm numarası →
      motor o kısımla başlar); bölümler düğmesiz geçer; kısım sonunda yıldız sessizce kaydedilir, kutlama katmanı
      yalnız SON kısımda açılır, "Tekrar Oyna" seçiciye döner; TR Q ve İngilizce dizilimde (TR kapak) fiziksel
      tuşlar; ekran klavyesinde Shift; yanlış sayımı; çıkıp girince seçici yeniden (kaldığı yerden devam yok).
   4) Dokunma, hız, sığma: 60 ms arayla yazılan üç sözcükte kayıp harf 0; ekranda bir parmak dururken öteki yazar;
      dar tuşta isabet; beş boyda kaydırmasız; fotoğrafın altındaki söz her tuşta fotoğrafın içinde; resimler inmezse sözcükle oynanır.
   Kurallar (yıldız, fotoğraf sözleri, küçük harf öğretimi) tarayıcısız: tests/klavye-kasifi-motor.mjs.
   Çalıştırma: npm run test:klavye
   ============================================ */
'use strict';

/* global GameEngine, Progress, Dialog, KlavyeKasifi */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.join(__dirname, '..');
const SLUG = 'klavye-kasifi';

// ── Fixture: sahte Firebase + misafir tohumu + hata toplayıcı (tests/balon-labirenti.spec.js kalıbı) ──
const { solo, online } = getActiveSlugs();
const allLockKeys = [...solo, ...online.map((id) => 'mp:' + id)];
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
// Fiziksel basış taklidi: window.__kkType(ch, 'tr' | 'us') — 'tr' TR Q işletim sistemi dizilimi;
// 'us' İngilizce dizilim + TR Q kapaklı klavye (e.key kapakla uyuşmaz, e.code konumu verir).
const TYPER = `(() => {
    const TR = { '.': ['.', 'Slash'], ',': [',', 'Backslash'], '?': ['?', 'Minus', 1], '!': ['!', 'Digit1', 1], ' ': [' ', 'Space'] };
    const US = { 'Ş': [';', 'Semicolon'], 'İ': ["'", 'Quote'], 'Ğ': ['[', 'BracketLeft'], 'Ü': [']', 'BracketRight'],
        'Ö': [',', 'Comma'], 'Ç': ['.', 'Period'], 'I': ['i', 'KeyI'], '.': ['/', 'Slash'], ',': ['\\\\', 'Backslash'],
        '?': ['_', 'Minus', 1], '!': ['!', 'Digit1', 1], ' ': [' ', 'Space'] };
    window.__kkType = (ch, layout) => {
        const m = (layout === 'us' ? US : TR)[ch];
        let key, code, shiftKey = false;
        if (m) { key = m[0]; code = m[1]; shiftKey = !!m[2]; }
        else if (/[0-9]/.test(ch)) { key = ch; code = 'Digit' + ch; }
        else { key = ch.toLocaleLowerCase(layout === 'us' ? 'en-US' : 'tr-TR'); code = ''; }
        document.dispatchEvent(new KeyboardEvent('keydown', { key, code, shiftKey, bubbles: true, cancelable: true }));
    };
})();`;
const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, allLockKeys);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (route) => route.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
        await context.addInitScript(FIREBASE_STUB);
        await context.addInitScript(TYPER);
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

function loadContent() {
    const window = {};
    const rel = 'js/games/klavye-kasifi-icerik.js';
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    return window.KLAVYE_KASIFI_ICERIK;
}
const textOf = (item) => (Array.isArray(item) ? item[0] : item);
const upper = (s) => s.toLocaleUpperCase('tr-TR');
const LETTERS = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZQWX'];
const DIGITS = [...'0123456789'];
const PUNCT = ['.', ',', '?', '!'];

test.describe('Klavye Kâşifi — içerik (tarayıcısız)', () => {
    test('kısım sırası, kapsam ve karakter kümesi', () => {
        const C = loadContent();
        expect(C.map((s) => s.id)).toEqual(['harf', 'hece', 'kelime', 'cumle', 'rakam', 'noktalama']);
        C.forEach((s) => expect(typeof s.sample === 'string' && s.sample.length > 0, s.id + '.sample').toBe(true));
        const byId = Object.fromEntries(C.map((s) => [s.id, s]));
        const keysOf = (sec) => new Set(sec.stages.filter((st) => st.kind === 'key').flatMap((st) => st.items.map(textOf)));
        const textsOf = (sec) => sec.stages.flatMap((st) => st.items.map(textOf));

        // Önce klavyedeki tüm harfler (tek tuş), rakam ve işaretler kendi kısımlarında tek tuş olarak da gelir
        expect([...keysOf(byId.harf)].sort()).toEqual([...LETTERS].sort());
        expect([...keysOf(byId.rakam)].sort()).toEqual(DIGITS);
        expect([...keysOf(byId.noktalama)].sort()).toEqual([...PUNCT].sort());
        // Noktalama kısmının cümlelerinde dört işaret ve sayı geçer
        const nk = textsOf(byId.noktalama).join('');
        PUNCT.forEach((p) => expect(nk).toContain(p));
        expect(nk).toMatch(/[0-9]/);

        // Hece/kelime yalnız büyük harf ("Büyük ve küçük" bölümü tek tuşlardır, küçük harfi orada öğretir); cümle kısmı noktalamasız (noktalama ve rakam sona bırakıldı — sahip kararı)
        const onlyLetters = /^[A-ZÇĞIİÖŞÜ]+$/;
        byId.kelime.stages.filter((st) => st.kind === 'word').concat(byId.hece.stages).forEach((st) => st.items.map(textOf).forEach((t) => expect(t, t).toMatch(onlyLetters)));
        expect(byId.kelime.stages.filter((st) => st.kind !== 'word').map((st) => [st.name, st.kind, st.order])).toEqual([['Büyük ve küçük', 'key', 'fixed']]);
        textsOf(byId.cumle).forEach((t) => expect(upper(t), t).toMatch(/^[A-ZÇĞIİÖŞÜ ]+$/));

        const allowed = new Set([...LETTERS, ...DIGITS, ...PUNCT, ' ']);
        const problems = [];
        for (const sec of C) {
            expect(sec.stages.length).toBeGreaterThan(0);
            for (const st of sec.stages) {
                const at = sec.id + ' / ' + st.name;
                if (!['key', 'word', 'sentence'].includes(st.kind)) problems.push(at + ': kind ' + st.kind);
                if (!['always', 'delayed'].includes(st.hint)) problems.push(at + ': hint ' + st.hint);
                if (st.items.length < 1 || st.items.length > 12) problems.push(at + ': ' + st.items.length + ' tur (1–12)');
                for (const it of st.items) {
                    const t = textOf(it);
                    if (st.kind === 'key' && [...t].length !== 1) problems.push(at + ': tek tuş değil «' + t + '»');
                    if (st.kind !== 'sentence' && t.includes(' ')) problems.push(at + ': boşluk «' + t + '»');
                    if (st.kind === 'sentence' && (/ {2}/.test(t) || t !== t.trim())) problems.push(at + ': boşluk düzeni «' + t + '»');
                    [...upper(t)].forEach((ch) => { if (!allowed.has(ch)) problems.push(at + ': ekran klavyesinde yok «' + ch + '» (' + t + ')'); });
                }
            }
        }
        expect(problems, problems.join('\n')).toEqual([]);

        // Kayıt defteri: levels = kısım sayısı, içerik dosyası modülden önce yüklenir
        const entry = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/games.json'), 'utf8')).games.find((g) => g.slug === SLUG);
        expect(entry.levels).toBe(C.length);
        expect(entry.files.js).toEqual(['js/games/klavye-dizilim.js', 'js/oyun-gorsel.js', 'js/gorsel/klavye-kasifi.js',
            'js/games/klavye-kasifi-icerik.js', 'js/games/klavye-kasifi-motor.js', 'js/games/klavye-kasifi.js']);
    });

    test('35 dakikalık ders: orta hız bitiremez, usta bitirir', () => {
        const C = loadContent();
        // Modül sabitleri (js/games/klavye-kasifi.js): NEXT_ROUND 0,12, bölümün son turu 1,6, bölüm şeridi 2, kısım şeridi 4,2 sn
        const kod = fs.readFileSync(path.join(ROOT, 'js/games/klavye-kasifi.js'), 'utf8'), sabit = (ad) => Number(new RegExp('const ' + ad + ' = (\\d+)').exec(kod)[1]) / 1000;
        let keys = 0, rounds = 0, stages = 0;
        for (const sec of C) {
            for (const st of sec.stages) {
                stages++;
                for (const it of st.items) {
                    rounds++;
                    keys += [...textOf(it)].length + (st.kind === 'word' ? 1 : 0);   // kelime sonunda Boşluk
                }
            }
        }
        const fixed = (rounds - stages) * sabit('NEXT_ROUND_MS') + stages * sabit('LAST_ROUND_MS') + (stages - C.length) * sabit('STAGE_BANNER_MS') + (C.length - 1) * sabit('SECTION_BANNER_MS');   // sn
        const minutes = (cps) => (keys / cps + fixed) / 60;   // hatasız, okuma/arama payı sıfır → ALT sınır
        expect(minutes(2.5), '30 kelime/dk bitirmemeli').toBeGreaterThan(35);
        expect(minutes(4), '48 kelime/dk (usta) bitirebilmeli').toBeLessThan(35);
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Ortak dizilim (tarayıcısız): ROWS/CODE_MAP artık js/games/klavye-dizilim.js'in Kâşifi görünümünden gelir.
// Aşağıdaki iki sabit, dizilim modülüne taşınmadan ÖNCEKİ Kâşifi değerleridir (fikstür): görünüm bunlarla
// derin-eşit kalmalı — Kâşifi'nin ekran klavyesi ve fiziksel tuş eşlemesi hiç değişmemeli.
const ESKI_ROWS = [
    [['1', '!'], ['2', "'"], ['3', '^'], ['4', '+'], ['5', '%'], ['6', '&'], ['7', '/'], ['8', '('], ['9', ')'], ['0', '='], ['*', '?']],
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ', [',', ';']],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', ['.', ':']],
];
const ESKI_CODE_MAP = {
    Semicolon: ['Ş', 'Ş'], Quote: ['İ', 'İ'], BracketLeft: ['Ğ', 'Ğ'], BracketRight: ['Ü', 'Ü'],
    Comma: ['Ö', 'Ö'], Period: ['Ç', 'Ç'], KeyI: ['I', 'I'],
    Slash: ['.', ':'], Backslash: [',', ';'], Minus: ['*', '?'],
};
ESKI_ROWS[0].slice(0, 10).forEach((k) => { ESKI_CODE_MAP['Digit' + k[0]] = k; });

function loadDizilim() {
    const window = {};
    const rel = 'js/games/klavye-dizilim.js';
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    return window.KlavyeDizilim;
}

test.describe('Klavye Kâşifi — ortak dizilim görünümü (tarayıcısız)', () => {
    test('kasifi.satirlar() / kodHaritasi() bugünkü ROWS / CODE_MAP ile derin-eşit', () => {
        const D = loadDizilim();
        expect(D.kasifi.satirlar()).toEqual(ESKI_ROWS);
        expect(D.kasifi.kodHaritasi()).toEqual(ESKI_CODE_MAP);
        expect(Object.keys(D.kasifi.kodHaritasi()).sort(), 'anahtar kümesi aynen').toEqual(Object.keys(ESKI_CODE_MAP).sort());
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Canlı akış (tarayıcı, page.clock): zaman durdurulur, tur geçişleri elle ilerletilir
const game = (page) => page.locator('.kk-game');
const overlayOpen = (page) => page.evaluate(() => Dialog.isOpen(document.getElementById('level-complete')));

const picker = (page) => page.locator('.kk-picker');

// Derin bağlantı → başlangıç seçici → Enter (ilk odak Harfler) = baştan
async function openGame(page) {
    await page.clock.install({ time: new Date('2026-10-13T09:00:00Z') });
    await page.goto('/?oyun=' + SLUG);
    await expect(page.locator('#login-screen')).toBeHidden();
    await expect(page.locator('#splash-screen')).toBeHidden();
    await expect(picker(page)).toBeVisible();
    await expect(page.locator('.kk-picker__kart[data-kisim="harf"] .kk-picker__kisim')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(game(page)).toHaveAttribute('data-bolum', '1/40');
    await page.clock.pauseAt(new Date('2026-10-13T09:05:00Z'));
}

// Seçiciden belirli bölüme gider (seçici açık değilse motoru seviye 1 ile yeniden başlatıp açar)
async function startAt(page, no) {
    if (!(await picker(page).count())) await page.evaluate(() => GameEngine.startGame(KlavyeKasifi, 1));
    let si = 0, son = 0;
    for (const k of loadContent()) { son += k.stages.length; if (no <= son) break; si++; }
    await page.locator('.kk-picker__ac').nth(si).click();             // "Bölüm" → o durağın numaraları
    await page.locator(`.kk-picker__bolum[data-bolum-sec="${no}"]`).click();
    await expect(game(page)).toHaveAttribute('data-bolum', no + '/40');
}

// Gösteren elin ucundaki tuş: 'Shift' ya da kapağın üstündeki karakter
const elinYeri = (page) => page.evaluate(() => {
    const e = document.querySelector('.kk-el');
    if (e.hidden) return null;
    const r = e.getBoundingClientRect();
    const b = [...document.querySelectorAll('.kk-key')].find((x) => { const q = x.getBoundingClientRect(); return r.left > q.left && r.left < q.right && r.top > q.top && r.top < q.bottom; });
    return !b ? 'boşlukta' : b.classList.contains('kk-key--shift') ? 'Shift' : b.dataset.ust || b.dataset.key;
});

// Turun kalanını beklenen tuşlarla yazar (tek evaluate); dönüş: yazılan vuruş sayısı
const typeRound = (page, layout = 'tr') => page.evaluate((lay) => {
    const root = document.querySelector('.kk-game');
    let n = 0;
    while (root.dataset.beklenen && n < 400) { window.__kkType(root.dataset.beklenen, lay); n++; }
    return n;
}, layout);

// Sıradaki tur başlayana (beklenen dolu) ya da kutlama katmanı açılana kadar zamanı ilerletir
async function nextRound(page) {
    for (let i = 0; i < 20; i++) {
        await page.clock.fastForward(500);
        const s = await page.evaluate(() => ({
            exp: document.querySelector('.kk-game') ? document.querySelector('.kk-game').dataset.beklenen : '',
            done: Dialog.isOpen(document.getElementById('level-complete')),
        }));
        if (s.exp || s.done) return s;
    }
    throw new Error('sıradaki tur başlamadı');
}

// Aktif kısmı sonuna kadar oynar; her turdan sonra katman açık mı, bölüm sayacı nasıl ilerledi kaydedilir
async function playSection(page, layout = 'tr') {
    const seen = [];
    let overlayMidway = false;
    const startKisim = await game(page).getAttribute('data-kisim');
    for (let i = 0; i < 200; i++) {
        seen.push(await game(page).getAttribute('data-bolum'));
        await typeRound(page, layout);
        const s = await nextRound(page);
        if (s.done) return { seen, overlayMidway, finished: true };
        if (await overlayOpen(page)) overlayMidway = true;
        if ((await game(page).getAttribute('data-kisim')) !== startKisim) return { seen, overlayMidway, finished: false };
    }
    throw new Error('kısım bitmedi');
}

test.describe('Klavye Kâşifi — canlı akış', () => {
    test('Harfler kısmı düğmesiz biter: bölümler kendiliğinden geçer, yıldız sessizce kaydedilir', async ({ page, errors }) => {
        test.setTimeout(120000);
        await openGame(page);
        await expect(game(page)).toHaveAttribute('data-kisim', 'harf');
        const r = await playSection(page);
        expect(r.finished).toBe(false);
        expect(r.overlayMidway, 'kısım içinde kutlama katmanı açılmamalı').toBe(false);
        expect([...new Set(r.seen)]).toEqual(['1/40', '2/40', '3/40', '4/40', '5/40', '6/40']);
        // Kısım geçişi: motor seviyesi 2, yıldız kaydı 3 (hatasız), araç çubuğu 2. noktada, katman kapalı
        await expect(game(page)).toHaveAttribute('data-kisim', 'hece');
        await expect(game(page)).toHaveAttribute('data-bolum', '7/40');
        expect(await overlayOpen(page)).toBe(false);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(2);
        expect(await page.evaluate(() => Progress.getLevelStars('klavye-kasifi', 1))).toBe(3);
        await expect(page.locator('#toolbar-level .level-dot').nth(1)).toHaveClass(/active/);
        await expect(page.locator('#toolbar-level .level-dot').nth(0)).toHaveClass(/done/);
        // Hece turu: harfler + Boşluk
        expect(await typeRound(page)).toBeGreaterThanOrEqual(3);
        errors.assertClean();
    });

    test('son kısım (Noktalama) bitince kutlama katmanı açılır; ? ve ! Shift ile yazılır', async ({ page, errors }) => {
        test.setTimeout(240000);      // 72 tur: ekran kartsız WebKit'te tek başına 80 sn, yüklü bilgisayarda 120 sn'yi aşıyor
        await openGame(page);
        await startAt(page, 32);
        await expect(game(page)).toHaveAttribute('data-kisim', 'noktalama');
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(6);
        const r = await playSection(page);
        expect(r.finished).toBe(true);
        expect(r.overlayMidway).toBe(false);
        expect([...new Set(r.seen)]).toEqual(['32/40', '33/40', '34/40', '35/40', '36/40', '37/40', '38/40', '39/40', '40/40']);
        expect(await page.evaluate(() => Progress.getLevelStars('klavye-kasifi', 6))).toBe(3);
        // "Tekrar Oyna" son kısmı değil seçiciyi açar
        await page.locator('#btn-replay').click();
        await expect(picker(page)).toBeVisible();
        expect(await overlayOpen(page)).toBe(false);
        errors.assertClean();
    });

    test('İngilizce dizilim + TR kapak: Ş İ Ğ Ü Ö Ç I ve . , ? ! kapaktaki gibi kabul edilir', async ({ page, errors }) => {
        test.setTimeout(90000);
        await openGame(page);
        // Harfler: orta, üst, alt sıra (Ş İ / I Ğ Ü / Ö Ç) hatasız
        for (const bolum of ['1/40', '2/40', '3/40']) {
            await expect(game(page)).toHaveAttribute('data-bolum', bolum);
            while ((await game(page).getAttribute('data-bolum')) === bolum) {
                await typeRound(page, 'us');
                await nextRound(page);
            }
        }
        expect(await page.evaluate(() => GameEngine.getScore().wrong)).toBe(0);
        // Noktalama: nokta/virgül ve soru/ünlem tuşları
        await startAt(page, 32);
        for (const bolum of ['32/40', '33/40']) {
            await expect(game(page)).toHaveAttribute('data-bolum', bolum);
            while ((await game(page).getAttribute('data-bolum')) === bolum) {
                await typeRound(page, 'us');
                await nextRound(page);
            }
        }
        expect(await page.evaluate(() => GameEngine.getScore())).toMatchObject({ correct: 16, wrong: 0 });
        errors.assertClean();
    });

    test('ekran klavyesi: Shift\'e dokun + tuş = Shift karakteri; yanlış tur bir kez sayılır, ipucu yanar', async ({ page, errors }) => {
        await openGame(page);
        // Yanlış: ilk yanlış sayılır, ikincisi sayılmaz; ipucu (is-target ya da is-hint) hedef tuşta
        const exp = await game(page).getAttribute('data-beklenen');
        const other = exp === 'A' ? 'S' : 'A';
        await page.locator(`.kk-key[data-key="${other}"]`).click();
        await page.locator(`.kk-key[data-key="${other}"]`).click();
        expect(await page.evaluate(() => GameEngine.getScore().wrong)).toBe(1);
        await expect(page.locator(`.kk-key[data-key="${exp}"]`)).toHaveClass(/is-target|is-hint/);

        await startAt(page, 32);
        // Nokta ve virgül: ekran tuşuna dokunarak
        while ((await game(page).getAttribute('data-bolum')) === '32/40') {
            const ch = await game(page).getAttribute('data-beklenen');
            await page.locator(`.kk-key[data-key="${ch}"]`).click();
            await nextRound(page);
        }
        // Soru/ünlem: Shift'siz dokunuş yanlış (taban karakter), Shift + tuş doğru; Shift tuşları ipucunda yanar
        await expect(game(page)).toHaveAttribute('data-bolum', '33/40');
        const ch = await game(page).getAttribute('data-beklenen');
        const keyBtn = page.locator(`.kk-key[data-key="${ch === '?' ? '*' : '1'}"]`);
        await expect(page.locator('.kk-key--shift-left')).toHaveClass(/is-target/);
        await keyBtn.click();
        expect(await page.evaluate(() => GameEngine.getScore())).toMatchObject({ correct: 8, wrong: 1 });
        // Tuş doğru, eksik olan Shift: söz bunu der. İkincide el Shift'i gösterir; Shift açılınca el de ışık da işaretin tuşuna geçer
        await expect(page.locator('.kk-instruction')).toHaveText("Tuş doğru! Shift'i basılı tut, yeniden bas.");
        await keyBtn.click();
        await page.clock.fastForward(500);                             // yanlış tuşun turuncusu geçsin
        const isik = (sel) => page.locator(sel).evaluate((e) => getComputedStyle(e).backgroundColor), sari = await isik('.kk-key--shift-left');
        expect(await elinYeri(page)).toBe('Shift');
        await page.locator('.kk-key--shift-left').click();
        await expect(page.locator('.kk-key--shift-left')).toHaveAttribute('aria-pressed', 'true');
        expect(await elinYeri(page)).toBe(ch);
        expect(await isik('.kk-key--shift-left'), 'açık Shift yanmaz').not.toBe(sari);
        expect(await isik(`.kk-key[data-ust="${ch}"]`)).toBe(sari);
        // Shift'e çift dokunan onu geri kapatmaz
        await page.locator('.kk-key--shift-left').click();
        await expect(page.locator('.kk-key--shift-left')).toHaveAttribute('aria-pressed', 'true');
        await keyBtn.click();
        expect(await page.evaluate(() => GameEngine.getScore())).toMatchObject({ correct: 9, wrong: 1 });
        await expect(page.locator('.kk-key--shift-left')).toHaveAttribute('aria-pressed', 'false');
        errors.assertClean();
    });

    test('gerçek klavyede Shift basılıyken el işaretin tuşuna geçer, bırakınca Shift\'e döner', async ({ page, errors }) => {
        await openGame(page);
        await startAt(page, 33);
        const ch = await game(page).getAttribute('data-beklenen'), taban = ch === '?' ? 'Minus' : 'Digit1';
        for (let i = 0; i < 2; i++) await page.evaluate(([k, c]) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true, cancelable: true })), [ch === '?' ? '*' : '1', taban]);
        expect(await elinYeri(page)).toBe('Shift');
        await page.keyboard.down('Shift');
        expect(await elinYeri(page)).toBe(ch);
        await page.keyboard.up('Shift');
        expect(await elinYeri(page)).toBe('Shift');
        await typeRound(page);
        expect(await page.evaluate(() => GameEngine.getScore())).toMatchObject({ correct: 1, wrong: 1 });
        errors.assertClean();
    });

    test('çıkıp yeniden girince seçici yeniden açılır (kaldığı yerden devam yok)', async ({ page, errors }) => {
        await openGame(page);
        while ((await game(page).getAttribute('data-bolum')) === '1/40') {
            await typeRound(page);
            await nextRound(page);
        }
        await expect(game(page)).toHaveAttribute('data-bolum', '2/40');
        // Tek bölüm oynayan çocuk da yıldızını alır: bölüm sonunda yazıldı, kısmın bitmesi beklenmez
        expect(await page.evaluate(() => Progress.getLevelStars('klavye-kasifi', 1))).toBe(1);
        await page.locator('#game-home').click();
        await page.clock.fastForward(1000);
        await expect(page.locator('#hub')).toBeVisible();
        await page.locator('.game-card[data-game="klavye-kasifi"]').first().click();   // hub kartı seviye 1 ile açar
        await page.clock.fastForward(500);
        await expect(picker(page)).toBeVisible();
        await page.locator('.kk-picker__kart[data-kisim="harf"] .kk-picker__kisim').click();
        await expect(game(page)).toHaveAttribute('data-bolum', '1/40');
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(1);
        errors.assertClean();
    });

    // Sayfanın kapanıp açılması tests/klavye-kasifi-motor.mjs'te (guest-seed her yüklemede kaydı baştan yazar)
    test('yıldız payı girişler arasında birikir: Rakamlar 28-31, her gün bir bölüm → 1, 2, 2, 3 yıldız', async ({ page, errors }) => {
        test.setTimeout(90000);
        await openGame(page);
        const yildiz = [];
        for (const no of [28, 29, 30, 31]) {
            await startAt(page, no);
            const turlar = await page.locator('.kk-slot').count();
            for (let i = 1; i <= turlar; i++) { await typeRound(page); if (i < turlar) await nextRound(page); }
            await page.locator('#game-home').click();                 // son harften hemen sonra çıkar
            await page.clock.fastForward(1000);
            await expect(page.locator('#hub')).toBeVisible();
            yildiz.push(await page.evaluate(() => Progress.getLevelStars('klavye-kasifi', 5)));
            await page.locator('.game-card[data-game="klavye-kasifi"]').first().click();
            await page.clock.fastForward(500);
            await expect(picker(page)).toBeVisible();
        }
        expect(yildiz).toEqual([1, 2, 2, 3]);
        errors.assertClean();
    });

    test('başlangıç seçici: kısım kartı ve bölüm numarası — motor seviyesi, araç çubuğu ve yıldız o kısma', async ({ page, errors }) => {
        test.setTimeout(60000);
        await openGame(page);
        // Kelimeler kartı → kısmın ilk bölümü (12), motor seviyesi 3, araç çubuğunda 3. nokta
        await page.evaluate(() => GameEngine.startGame(KlavyeKasifi, 1));
        await page.locator('.kk-picker__kart[data-kisim="kelime"] .kk-picker__kisim').click();
        await expect(game(page)).toHaveAttribute('data-bolum', '12/40');
        await expect(game(page)).toHaveAttribute('data-kisim', 'kelime');
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(3);
        await expect(page.locator('#toolbar-level .level-dot').nth(2)).toHaveClass(/active/);
        // Bölüm 18 (Kelimeler'in son bölümü) → bitince Cümleler'e düğmesiz geçer, yıldız seviye 3'e yazılır
        await startAt(page, 18);
        expect(await page.evaluate(() => GameEngine.getScore().total)).toBe(12);   // yalnız oynanan bölümün turları
        const r = await playSection(page);
        expect(r.overlayMidway).toBe(false);
        await expect(game(page)).toHaveAttribute('data-bolum', '19/40');
        await expect(game(page)).toHaveAttribute('data-kisim', 'cumle');
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(4);
        // Yedi bölümden yalnız biri oynandı → 1 yıldız (yıldız oynanan bölüm payıyla)
        expect(await page.evaluate(() => Progress.getLevelStars('klavye-kasifi', 3))).toBe(1);
        expect(await page.evaluate(() => Progress.getLevelStars('klavye-kasifi', 1))).toBe(0);
        errors.assertClean();
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Dokunma, hız, sığma (gerçek saat)
async function oynaAc(page, no, hazirlik) {
    await page.goto('/?oyun=' + SLUG);
    await expect(picker(page)).toBeVisible();
    if (hazirlik) await page.evaluate(hazirlik);
    await startAt(page, no);
}
// Ekranda duran parmak + öteki parmağın dokunuşları. Chromium'da gerçek çok parmaklı dokunma; WebKit'te aynı olaylar elle gönderilir
async function parmaklar(page, browserName) {
    if (browserName === 'chromium') {
        const cdp = await page.context().newCDPSession(page);
        const gonder = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l });
        let duran = [];
        return {
            dur: async (x, y) => { duran = [{ x, y, id: 1 }]; await gonder('touchStart', duran); },
            dokun: async (x, y) => { await gonder('touchStart', [...duran, { x, y, id: 2 }]); await gonder('touchEnd', [{ x, y, id: 2 }]); },   // touchEnd yalnız KALKAN parmağı alır
        };
    }
    const olay = (tur, x, y, id) => page.evaluate(([t, px, py, k]) => {
        const h = document.elementFromPoint(px, py) || document.body, o = { bubbles: true, cancelable: true, clientX: px, clientY: py, pointerId: k, pointerType: 'touch', isPrimary: k === 1, button: 0 };
        t.forEach((ad) => h.dispatchEvent(new PointerEvent(ad, o)));
    }, [tur, x, y, id]);
    return { dur: (x, y) => olay(['pointerdown'], x, y, 1), dokun: (x, y) => olay(['pointerdown', 'pointerup'], x, y, 2) };
}
const kutu = (page, tus) => page.evaluate((t) => {
    const e = t === ' ' ? document.querySelector('.kk-key--space') : [...document.querySelectorAll('.kk-key[data-key]')].find((x) => x.dataset.key === t || x.dataset.ust === t);
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
}, tus);
const puan = (page) => page.evaluate(() => GameEngine.getScore());

test.describe('Klavye Kâşifi — dokunma, hız, sığma', () => {
    test.describe.configure({ timeout: 90000 });      // bir test siteyi dört kez açar: yüklü bilgisayarda WebKit 30 sn'ye sığmıyor
    test('60 ms arayla yazılan üç sözcükte kayıp harf yok', async ({ page, errors }) => {
        await oynaAc(page, 12, () => { Math.random = () => 0.999; });          // karıştırma sırayı bozmaz: sözcükler baştan belli
        const uc = loadContent()[2].stages[0].items.slice(0, 3).map(textOf);
        await page.keyboard.type(uc.map((x) => x.toLocaleLowerCase('tr-TR') + ' ').join(''), { delay: 60 });
        await expect.poll(async () => (await puan(page)).correct).toBe(3);
        expect((await puan(page)).wrong).toBe(0);
        await expect(page.locator('.kk-slot.is-filled')).toHaveCount(3, { timeout: 10000 });
        errors.assertClean();
    });

    test.describe('telefon', () => {
        test.use({ viewport: { width: 390, height: 720 }, hasTouch: true });

        test('ekranda bir parmak dururken öteki yazar: 10 vuruşta 10', async ({ page, browserName, errors }) => {
            await oynaAc(page, 1);
            const P = await parmaklar(page, browserName);
            const kart = await page.locator('.kk-card').boundingBox();
            await P.dur(kart.x + 20, kart.y + 20);
            for (let i = 1; i <= 10; i++) {
                await expect.poll(() => game(page).getAttribute('data-beklenen')).not.toBe('');
                const k = await kutu(page, await game(page).getAttribute('data-beklenen'));
                await P.dokun(k.x + k.w / 2, k.y + k.h / 2);
                await expect.poll(async () => (await puan(page)).correct).toBe(i);
            }
            expect((await puan(page)).wrong).toBe(0);
            errors.assertClean();
        });

        test('çift dokunuş yanlış sayılmaz: seçicide de, on bir harfin hepsinde de; bölüm 3 yıldız', async ({ page, browserName, errors }) => {
            await page.goto('/?oyun=' + SLUG);
            await expect(picker(page)).toBeVisible();
            const P = await parmaklar(page, browserName), cift = async (x, y, ara) => { await P.dokun(x, y); await page.waitForTimeout(ara); await P.dokun(x, y); };
            // "Bölüm" listesi açık kalır: ikinci dokunuş onu kapatmaz, altına gelen numarayı başlatmaz
            const l = await page.locator('.kk-picker__ac').first().boundingBox();
            for (let i = 0; i < 2; i++) { await page.mouse.click(l.x + l.width / 2, l.y + l.height / 2); await page.waitForTimeout(60); }
            await expect(page.locator('.kk-picker__bolum:visible')).toHaveCount(6);
            await page.keyboard.press('Escape');       // Safari düğmeye tıklayınca odağı ona vermez; tuş yine listeye gitmeli
            await expect(page.locator('.kk-picker__bolum:visible')).toHaveCount(0);
            // Liman durağı klavyenin üstüne gelir: ikinci dokunuş altından çıkan tuşa yazmaz
            const d = await page.locator('.kk-picker__kart[data-kisim="noktalama"] .kk-picker__kisim').boundingBox();
            if (browserName === 'chromium') await cift(d.x + d.width / 2, d.y + d.height / 2, 60);
            else { await page.mouse.click(d.x + d.width / 2, d.y + d.height / 2); await P.dokun(d.x + d.width / 2, d.y + d.height / 2); }
            await expect(game(page)).toHaveAttribute('data-bolum', '32/40');
            await page.waitForTimeout(150);
            expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });

            await startAt(page, 1);
            for (let i = 1; i <= 11; i++) {
                await expect.poll(() => game(page).getAttribute('data-beklenen')).not.toBe('');
                const k = await kutu(page, await game(page).getAttribute('data-beklenen'));
                await cift(k.x + k.w / 2, k.y + k.h / 2, [20, 60, 110, 160][i % 4]);
                await expect.poll(async () => (await puan(page)).correct).toBe(i);
                await page.waitForTimeout(150);
            }
            expect((await puan(page)).wrong).toBe(0);
            expect(await page.evaluate(() => Progress.getSettings().kkBolumYildiz)).toEqual({ k1b1: 3 });
            errors.assertClean();
        });

        test('hızlı iki parmak: harften hemen sonra dokunulan Shift, click\'i geç gelse de açık kalır; harf ikinci kez yazılmaz', async ({ page, errors }) => {
            await oynaAc(page, 33);
            const o = await page.evaluate(async () => {
                const kok = document.querySelector('.kk-game'), sh = kok.querySelector('.kk-key--shift-left'), bk = (ms) => new Promise((f) => setTimeout(f, ms));
                const olay = (h, tur, id) => { const r = h.getBoundingClientRect(); h.dispatchEvent(new (tur === 'click' ? MouseEvent : PointerEvent)(tur, { bubbles: true, cancelable: true, detail: 1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: id, pointerType: 'touch', button: 0 })); };
                const harf = kok.querySelector('.kk-key[data-key="Q"]'), tus = kok.querySelector(`.kk-key[data-ust="${kok.dataset.beklenen}"]`), once = GameEngine.getScore().wrong;
                olay(harf, 'pointerdown', 1); olay(harf, 'pointerup', 1); olay(harf, 'click', 1);        // harf (yanlış tuş: bir kez sayılır)
                await bk(30);
                olay(sh, 'pointerdown', 2); await bk(90); olay(sh, 'pointerup', 2); await bk(100); olay(sh, 'click', 2);
                const acik = sh.getAttribute('aria-pressed');
                olay(tus, 'pointerdown', 3); olay(tus, 'pointerup', 3); await bk(100); olay(tus, 'click', 3);
                return { acik, yanlis: GameEngine.getScore().wrong - once, dogru: GameEngine.getScore().correct };
            });
            expect(o).toEqual({ acik: 'true', yanlis: 1, dogru: 1 });
            errors.assertClean();
        });

        test('dar tuşta komşunun kenarı beklenene sayılır, komşunun ortası yanlıştır; uzun basış menüsü açılmaz', async ({ page, browserName, errors }) => {
            await page.setViewportSize({ width: 320, height: 568 });
            await oynaAc(page, 1, () => { Math.random = () => 0.999; });       // ilk harf A
            await expect(game(page)).toHaveAttribute('data-beklenen', 'A');
            const P = await parmaklar(page, browserName), s = await kutu(page, 'S');
            await P.dokun(s.x + s.w / 2, s.y + s.h / 2);
            expect(await puan(page)).toMatchObject({ correct: 0, wrong: 1 });
            await P.dokun(s.x + 2, s.y + s.h / 2);
            expect(await puan(page)).toMatchObject({ correct: 1, wrong: 1 });
            expect(await page.evaluate(() => document.querySelector('.kk-key').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))), 'menü engellenir').toBe(false);
            errors.assertClean();
        });
    });

    for (const [w, h] of [[1366, 625], [844, 390], [667, 375], [390, 664], [320, 568]]) {
        test(`kaydırmasız sığar: ${w}x${h}, hece, sayı, uzun kelime ve en uzun paragraf`, async ({ page, errors }) => {
            await page.setViewportSize({ width: w, height: h });
            for (const no of [7, 30, 17, 40]) {
                await oynaAc(page, no);
                const o = await page.evaluate(() => {
                    const k = document.querySelector('.kk-game'), R = k.getBoundingClientRect(), dis = [];
                    k.querySelectorAll('.kk-key, .kk-card, .kk-instruction, .kk-tile, .kk-ch').forEach((e) => {
                        const r = e.getBoundingClientRect();
                        if (r.width && (r.left < R.left - 1 || r.right > R.right + 1 || r.top < R.top - 1 || r.bottom > R.bottom + 1)) dis.push(e.className);
                    });
                    const q = k.querySelector('.kk-key[data-key="Q"]').getBoundingClientRect(), kart = k.querySelector('.kk-card'), ana = k.querySelector('.kk-word, .kk-line');
                    const ic = kart.getBoundingClientRect(), kenar = [...ana.querySelectorAll('.kk-tile, .kk-bosluk, .kk-ch')].map((e) => e.getBoundingClientRect());
                    return { pay: Math.min(...kenar.map((x) => Math.min(x.top - ic.top, ic.bottom - x.bottom, x.left - ic.left, ic.right - x.right))), dis, en: q.width, boy: q.height, kart: ana.scrollHeight - kart.clientHeight, kaydi: k.scrollHeight - k.clientHeight, punto: Math.min(...[...k.querySelectorAll('.kk-instruction, .kk-key__cap, .kk-tile, .kk-ch')].map((e) => parseFloat(getComputedStyle(e).fontSize))) };
                });
                expect(o.dis, 'ekran dışında').toEqual([]);
                expect(o.kart, 'metin kartına sığar').toBeLessThanOrEqual(1);
                expect(o.pay, no + '. bölüm: harfler ve Boşluk kutusu kartın kenarlığına değmez').toBeGreaterThanOrEqual(2);
                expect(o.kaydi).toBeLessThanOrEqual(1);
                expect(o.punto).toBeGreaterThanOrEqual(14);
                if (h !== 375) expect(o.boy).toBeGreaterThanOrEqual(w === 844 && no === 40 ? 40 : 44);
                if (w === 1366) expect(o.en).toBeGreaterThanOrEqual(56);
                if (w === 844) expect(o.en).toBeGreaterThanOrEqual(44);
            }
            errors.assertClean();
        });
    }

    // Sözcük uzadıkça altyazı fotoğraftan taşıp dar telefonda ekranın kenarında kesiliyordu ("KAPLUMBA…")
    for (const [w, h, bolumler] of [[320, 568, [17, 24, 40]], [360, 640, [17, 24, 26]], [390, 664, [26, 36]], [844, 390, [17, 26, 40]], [1366, 625, [26]]]) {
        test(`fotoğrafın altındaki söz sonuna kadar okunur: ${w}x${h}, bölüm ${bolumler.join(', ')}`, async ({ page, errors }) => {
            await page.setViewportSize({ width: w, height: h });
            for (const no of bolumler) {
                await oynaAc(page, no);
                const o = await page.evaluate(async () => {
                    const kok = document.querySelector('.kk-game'), soz = kok.querySelector('.kk-foto .kk-caption'), foto = soz.closest('.kk-foto'), tasan = new Set(), yazilan = new Set();
                    const n = kok.querySelectorAll('.kk-slot').length, r = document.createRange(), punto = parseFloat(getComputedStyle(soz).fontSize);
                    for (let tur = 0; tur < n; tur++) {
                        while (!kok.dataset.beklenen) await new Promise((f) => setTimeout(f, 20));
                        while (kok.dataset.beklenen) {
                            window.__kkType(kok.dataset.beklenen, 'tr');
                            r.selectNodeContents(soz);
                            const s = r.getBoundingClientRect(), k = foto.getBoundingClientRect();
                            if (s.width) yazilan.add(soz.textContent);
                            if (s.width && (s.left < Math.max(0, k.left) || s.right > Math.min(innerWidth, k.right) || s.bottom > k.bottom)) tasan.add(soz.textContent);
                        }
                    }
                    return { tasan: [...tasan], yazilan: yazilan.size, punto, en: foto.offsetWidth };
                });
                expect(o.tasan, no + '. bölüm: fotoğraftan taşan söz').toEqual([]);
                expect(o.yazilan, no + '. bölüm: ölçülen söz').toBeGreaterThan(40);
                expect(o.punto).toBeGreaterThanOrEqual(14);
            }
            errors.assertClean();
        });
    }

    test('bölüm şeridi klavyeyi örtmez, zor tuş hem şeritte hem klavyede yanar', async ({ page, errors }) => {
        for (const [w, h] of [[1366, 625], [844, 390], [320, 568], [768, 1024]]) {
            await page.setViewportSize({ width: w, height: h });
            await oynaAc(page, 1);
            const tur = await page.locator('.kk-slot').count();
            for (let i = 0; i < tur; i++) {
                await expect.poll(() => game(page).getAttribute('data-beklenen')).not.toBe('');
                if (i === 0) await page.keyboard.press('KeyZ');            // 1. bölümde Z sorulmaz: yanlış
                await typeRound(page);
            }
            await expect(page.locator('.kk-banner')).toHaveClass(/is-visible/);
            const o = await page.evaluate(() => ({
                serit: document.querySelector('.kk-zor__tus').textContent,
                yanan: [...document.querySelectorAll('.kk-key.is-hint')].map((e) => e.dataset.key),
                alt: document.querySelector('.kk-banner').offsetTop + document.querySelector('.kk-banner').offsetHeight,
                sag: document.querySelector('.kk-banner').offsetLeft + document.querySelector('.kk-banner').offsetWidth,
                kart: [document.querySelector('.kk-card').offsetLeft, document.querySelector('.kk-card').offsetWidth], yer: [document.querySelector('.kk-banner').offsetLeft, document.querySelector('.kk-banner').offsetWidth],
                satir: ['.kk-banner__title', '.kk-zor__soz', '.kk-zor__tus', '.kk-banner__sub'].map((s) => document.querySelector(s).getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.bottom)]),
                punto: ['.kk-banner__title', '.kk-zor__soz', '.kk-banner__sub'].map((s) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize)),
                ust: document.querySelector('.kk-keyboard').offsetTop, sol: document.querySelector('.kk-keyboard').offsetLeft,
            }));
            expect(o.yanan).toEqual([o.serit]);
            expect(o.alt <= o.ust + 1 || o.sag <= o.sol + 1, `${w}x${h}: ${JSON.stringify(o)}`).toBe(true);
            if (w < h) {                                                   // dik ekran: kart eninde, satırlar alt alta
                expect(o.yer, `${w}x${h}`).toEqual(o.kart);
                o.satir.slice(1).forEach((s, i) => expect(s[0], `${w}x${h}: ${JSON.stringify(o.satir)}`).toBeGreaterThanOrEqual(o.satir[i][1] - 1));
            }
            if (w === 768) { expect(o.punto[0]).toBeGreaterThanOrEqual(32); expect(Math.min(...o.punto)).toBeGreaterThanOrEqual(24); }
        }
        errors.assertClean();
    });

    test('resimler inmezse oyun sözcükle oynanır', async ({ page, errors }) => {
        await page.route(/\/assets\/images\/oyun\//, (r) => r.abort());
        await oynaAc(page, 13);
        await expect(page.locator('.kk-foto .is-renk .kk-resim__soz')).toHaveText(/\p{L}+/u);
        for (let i = 1; i <= 2; i++) {
            await expect.poll(() => game(page).getAttribute('data-beklenen')).not.toBe('');
            expect(await typeRound(page)).toBe(5);
        }
        await expect(page.locator('.kk-slot.is-filled')).toHaveCount(2, { timeout: 10000 });
        for (const [w, h] of [[320, 568], [844, 390], [1024, 768]]) {               // resmin yerine yazan uzun sözcük fotoğrafa da defterin gözüne de sığar
            await page.setViewportSize({ width: w, height: h });
            await oynaAc(page, 17);
            const kesik = await page.evaluate(async () => {
                const kok = document.querySelector('.kk-game'), l = new Set(), r = document.createRange();
                for (let tur = 0; tur < kok.querySelectorAll('.kk-slot').length; tur++) {
                    while (!kok.dataset.beklenen) await new Promise((f) => setTimeout(f, 20));
                    kok.querySelectorAll('.kk-resim__soz').forEach((e) => {
                        r.selectNodeContents(e);
                        const s = r.getBoundingClientRect(), k = e.closest('.kk-foto__cam, .kk-slot').getBoundingClientRect();
                        if (s.width && (s.left < k.left || s.right > k.right)) l.add(e.closest('.kk-slot, .kk-foto').className + ' ' + e.textContent);
                    });
                    while (kok.dataset.beklenen) window.__kkType(kok.dataset.beklenen, 'tr');
                }
                await new Promise((f) => setTimeout(f, 1600));                    // son fotoğraflar deftere kondu
                return [...l];
            });
            expect(kesik, w + 'x' + h).toEqual([]);
        }
        errors.assertClean();
    });

    test('bölüm listesi: açılır, Esc ile kapanır, odak düğmesine döner', async ({ page, errors }) => {
        await page.goto('/?oyun=' + SLUG);
        const ac = page.locator('.kk-picker__ac').nth(3);
        await ac.click();
        await expect(ac).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('.kk-picker__bolum:visible')).toHaveCount(9);
        await page.keyboard.press('Escape');
        await expect(page.locator('.kk-picker__bolum:visible')).toHaveCount(0);
        await expect(ac).toBeFocused();
        errors.assertClean();
    });
});
