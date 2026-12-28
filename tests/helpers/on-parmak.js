/* On Parmak tarayıcı testlerinin ortak parçaları: sahte Firebase + misafir tohumu fikstürü, fiziksel tuş taklidi,
   içerikten türeyen bölüm numaraları, seçiciden bölüm açma. Kullananlar: tests/on-parmak*.spec.js */
'use strict';
/* global Dialog */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('@playwright/test');

const ROOT = path.join(__dirname, '..', '..');

function loadIcerik() {
    const window = {};
    const rel = 'js/games/on-parmak-icerik.js';
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    return window.ON_PARMAK_ICERIK;
}

const { getActiveSlugs } = require('./slugs');
const { seedGuest } = require('./guest-seed');

const OP_FIREBASE_STUB = `(() => {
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
// Fiziksel basış taklidi: karakterin TR Q konumu (KlavyeDizilim.tusOf) → keydown { key, code, shiftKey, CapsLock }.
// __opType(ch, 'tr'|'us', { caps }): 'tr' = e.key Türkçe kapaktaki karakter; 'us' = AYNI fiziksel tuşun İngilizce
// dizilimdeki e.key'i (ı→'i', i→"'", ş→';', ğ→'[', ü→']', ö→',', ç→'.', .→'/', ,→'\\').
const OP_TYPER = `(() => {
    const US = { Backquote: ['\`', '~'], Minus: ['-', '_'], Equal: ['=', '+'], BracketLeft: ['[', '{'], BracketRight: [']', '}'],
        Semicolon: [';', ':'], Quote: ["'", '"'], Backslash: ['\\\\', '|'], Comma: [',', '<'], Period: ['.', '>'], Slash: ['/', '?'], Space: [' ', ' '] };
    const RAKAM_UST = ')!@#$%^&*(';
    const usKey = (code, shift) => {
        if (code.indexOf('Key') === 0) return shift ? code.slice(3) : code.slice(3).toLowerCase();
        if (code.indexOf('Digit') === 0) return shift ? RAKAM_UST[Number(code.slice(5))] : code.slice(5);
        return US[code] ? US[code][shift ? 1 : 0] : '';
    };
    window.__opType = (ch, layout, opt) => {
        const o = opt || {};
        const t = window.KlavyeDizilim.tusOf(ch);
        const shift = !!(t && t.shift);
        const key = layout === 'us' && t ? usKey(t.code, shift) : ch;
        document.dispatchEvent(new KeyboardEvent('keydown', {
            key, code: t ? t.code : '', shiftKey: shift, modifierCapsLock: !!o.caps,
            repeat: !!o.repeat, bubbles: true, cancelable: true,
        }));
    };
    window.__opBas = (ch, opt) => window.__opType(ch, 'tr', opt);
    // Ham tuş: { key, code } aynen (Numpad, CapsLock, Backspace, Enter, yanlış fiziksel tuş …)
    window.__opTus = (key, code, opt) => {
        const o = opt || {};
        document.dispatchEvent(new KeyboardEvent('keydown', { key, code, modifierCapsLock: !!o.caps, bubbles: true, cancelable: true }));
    };
})();`;
// document 'keydown' ve 'visibilitychange' dinleyici defteri: addEventListener/removeEventListener sarmalı
// (aynı tür+işlev+capture tek kayıt)
const OP_DINLEYICI = `(() => {
    const IZLENEN = ['keydown', 'visibilitychange'];
    const defter = [];
    const kayit = (t, f, o) => ({ t, f, c: typeof o === 'boolean' ? o : !!(o && o.capture) });
    const ayni = (a, b) => a.t === b.t && a.f === b.f && a.c === b.c;
    const ekle = document.addEventListener.bind(document);
    const sil = document.removeEventListener.bind(document);
    document.addEventListener = function (t, f, o) {
        if (IZLENEN.includes(t) && f) { const k = kayit(t, f, o); if (!defter.some((x) => ayni(x, k))) defter.push(k); }
        return ekle(t, f, o);
    };
    document.removeEventListener = function (t, f, o) {
        if (IZLENEN.includes(t) && f) { const k = kayit(t, f, o); const i = defter.findIndex((x) => ayni(x, k)); if (i >= 0) defter.splice(i, 1); }
        return sil(t, f, o);
    };
    window.__opKeydownSayisi = () => defter.filter((x) => x.t === 'keydown').length;
    window.__opDinleyiciSayisi = (t) => defter.filter((x) => x.t === t).length;
})();`;
const OP_SLUG = 'on-parmak';
const opLockKeys = (() => {
    const { solo, online } = getActiveSlugs();
    return [...solo, OP_SLUG, ...online.map((s) => 'mp:' + s)];
})();

// Fikstür fabrikası (elma, bilinmez): içerik dosyası yanıtı Kısım 1'e KISALTILIR ve ikinci test kısmı eklenir, katalogda
// levels 7 → 2 olur. Böylece fikstür bölümleri Kısım 1'in hemen ardından (genel no OP_SON + 1) gelir: Elma'nın tohumu
// (= bölüm numarası) gerçek içerik büyüse de değişmez (sahne ve doğuş planı testleri bu tohuma göre seçildi).
const OP_KISALT = 'window.ON_PARMAK_ICERIK.length = 1;\n';
// Peynir Nöbeti'nin tüm davranış testleri bu fikstürle (gerçek içerikte Kısım 2+'da ama kelimeleri testlere göre seçilmedi):
// ikinci test kısmı = Elma bölümü + ardından bir satır (kaybedince akışın sürdüğü görülsün). Kelimeler orta sıradan; f/j hiçbir kelimenin ilk harfi değil.
// Sıra testlere göre seçildi: 0 "hala" görünür başlar, 1 "dal" kenardan girer (ilk harfi farklı → giriş bitmeden seçilemez),
// 2 "kasa" ve 3 "kaş" aynı ilk harf (masaya en yakın olan kilitlenmeli).
const OP_ELMA_METIN = 'hala dal kasa kaş saha gaga şal ada sakal lala';
const OP_TEST_ELMA = "window.ON_PARMAK_ICERIK.push({ ad: 'Deneme: Elma', ornek: 'F J', hedefHiz: 8, el: true, bolumler: "
    + "[ { tur: 'oyun', ad: 'Peynir Nöbeti: deneme', oyun: 'elma', metin: '" + OP_ELMA_METIN + "' }, "
    + "{ tur: 'satir', ad: 'Deneme satırı', metin: 'fj jf fj jf fj jf fj jf fj jf' } ] });\n";
// Bilinmeyen oyun adı (güvenlik notu M3): miras ad 'constructor' ve olmayan 'yok' → console.error + bölüm atlanır
const OP_TEST_BILINMEZ = "window.ON_PARMAK_ICERIK.push({ ad: 'Deneme: bilinmez', ornek: 'F J', hedefHiz: 8, el: true, bolumler: "
    + "[ { tur: 'oyun', ad: 'Miras ad', oyun: 'constructor', metin: 'fj jf' }, { tur: 'oyun', ad: 'Olmayan oyun', oyun: 'yok', metin: 'fj jf' }, "
    + "{ tur: 'satir', ad: 'Deneme satırı', metin: 'fj jf fj jf fj jf fj jf fj jf' } ] });\n";
function opTestKur({ elma = false, bilinmez = false } = {}) {
    return test.extend({
        context: async ({ context }, use) => {
            await seedGuest(context, opLockKeys);
            await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
            if (elma || bilinmez) {
                // Hash'li çıktıda (SITE_ROOT=.build-check) URL ?h= alır → desen (\?|$)
                await context.route(/\/js\/catalog\.js(\?|$)/, async (route) => {
                    const res = await route.fetch();
                    const govde = (await res.text()).split('\n').map((satir) => (satir.includes('"slug":"on-parmak"')
                        ? satir.replace('"levels":7', '"levels":2') : satir)).join('\n');
                    await route.fulfill({ response: res, body: govde });
                });
                const ek = OP_KISALT + (elma ? OP_TEST_ELMA : OP_TEST_BILINMEZ);
                await context.route(/\/js\/games\/on-parmak-icerik\.js(\?|$)/, async (route) => {
                    const res = await route.fetch();
                    await route.fulfill({ response: res, body: (await res.text()) + '\n' + ek });
                });
            }
            await context.addInitScript(OP_FIREBASE_STUB);
            await context.addInitScript(OP_TYPER);
            await context.addInitScript(OP_DINLEYICI);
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
}
const opTest = opTestKur();
const opTestElma = opTestKur({ elma: true });
const opTestBilinmez = opTestKur({ bilinmez: true });

// Bölüm numaraları ve metinleri içerik dosyasından türer (sabit numara yok)
const OP_ICERIK = loadIcerik();
const OP_BOLUMLER = OP_ICERIK.flatMap((k, ki) => k.bolumler.map((b) => ({ ...b, kisim: ki })));
const OP_N = OP_BOLUMLER.length;
const opNo = (pred) => OP_BOLUMLER.findIndex(pred) + 1;
const OP_ILK_SATIR = opNo((b) => b.tur === 'satir');
const OP_ILK_VIRGUL = opNo((b) => b.tur === 'kutu' && b.yeni.includes(','));
const OP_SON = OP_ICERIK[0].bolumler.length;       // Kısım 1'in son bölümünün genel numarası

const opOyun = (page) => page.locator('.op-oyun');
const opPicker = (page) => page.locator('.op-picker');
const opOverlayAcik = (page) => page.evaluate(() => Dialog.isOpen(document.getElementById('level-complete')));

// Seçicide bölüm: önce kısmın afişi (biletleri görünür olsun), sonra numaralı bilet
async function opBolumSec(page, no) {
    const bilet = page.locator('.op-picker__bolum[data-bolum-sec="' + no + '"]');
    if (!await bilet.isVisible()) {
        const kisim = await bilet.evaluate((b) => [...document.querySelectorAll('.op-picker__bolumler')].indexOf(b.parentElement) + 1);
        await page.locator('.op-picker__kart[data-kisim="' + kisim + '"]').click();
    }
    await bilet.click();
}

// Derin bağlantı → seçici (ilk odak "Başla"). no yoksa Enter = baştan; no varsa o bölümün bileti
// hazirla(page): saat kurulduktan SONRA, sayfa yüklenmeden ÖNCE (ör. sahte rAF'ı saran addInitScript)
async function opAc(page, no, toplam = OP_N, hazirla = null) {
    await page.clock.install({ time: new Date('2026-10-19T09:00:00Z') });
    if (hazirla) await hazirla(page);
    await page.goto('/?oyun=' + OP_SLUG);
    await expect(page.locator('#login-screen')).toBeHidden();
    await expect(page.locator('#splash-screen')).toBeHidden();
    await expect(opPicker(page)).toBeVisible();
    await expect(page.locator('.op-picker__kisim')).toBeFocused();
    if (no) await opBolumSec(page, no);
    else await page.keyboard.press('Enter');
    await expect(opOyun(page)).toHaveAttribute('data-bolum', (no || 1) + '/' + toplam);
    await page.clock.pauseAt(new Date('2026-10-19T09:05:00Z'));
}

// Sıradaki beklenen karakterleri (data-beklenen) yazar; her basış arasında saat `ms` ilerler (son basıştan sonra
// ilerlemez). layout 'tr' | 'us'. Dönüş: basış sayısı
async function opYaz(page, mod, ms = 400, layout = 'tr', azami = 200) {
    let n = 0;
    for (; n < azami; n++) {
        const d = await opOyun(page).evaluate((r) => ({ mod: r.dataset.mod, ch: r.dataset.beklenen }));
        if (d.mod !== mod || !d.ch) break;
        const sonra = await page.evaluate(([ch, dz]) => { window.__opType(ch, dz); return document.querySelector('.op-oyun').dataset.mod; }, [d.ch, layout]);
        if (sonra !== mod) { n++; break; }          // bölüm bitti: saat ilerletilmez (şerit zamanlaması testte)
        if (ms) await page.clock.runFor(ms);
    }
    return n;
}

const OP_BALON1 = opNo((b) => b.tur === 'oyun' && b.oyun === 'balon');
const OP_BALON2 = OP_BALON1 + 1 + OP_BOLUMLER.slice(OP_BALON1).findIndex((b) => b.tur === 'oyun' && b.oyun === 'balon');
const opBalon = (page) => page.locator('.op-balon');
// Sahte rAF sarmalı: bekleyen istek kümesi (kare gelince ya da iptalde düşer) + ResizeObserver etkin sayısı.
// page.clock.install'dan SONRA eklenir (opAc hazirla) → saatin sahte rAF'ını sarar.
const OP_RAF = `(() => {
    const bekleyen = new Set();
    const r = window.requestAnimationFrame.bind(window), c = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => { const id = r((t) => { bekleyen.delete(id); f(t); }); bekleyen.add(id); return id; };
    window.cancelAnimationFrame = (id) => { bekleyen.delete(id); c(id); };
    window.__opRafBekleyen = () => bekleyen.size;
    const RO = window.ResizeObserver;
    let etkin = 0;
    if (RO) window.ResizeObserver = class extends RO {
        constructor(cb) { super(cb); this.__acik = false; }
        observe(...a) { if (!this.__acik) { this.__acik = true; etkin++; } return super.observe(...a); }
        disconnect() { if (this.__acik) { this.__acik = false; etkin--; } return super.disconnect(); }
    };
    window.__opRoEtkin = () => etkin;
})();`;
// Oyun bitene (mod 'oyun' değil) kadar saati 1 sn'lik adımlarla ilerletir (şerit 2,5 sn'de kendiliğinden geçer → adım küçük)
async function opOyunBitene(page, azamiSn = 120) {
    for (let i = 0; i < azamiSn; i++) {
        if (await opOyun(page).getAttribute('data-mod') !== 'oyun') return i;
        await page.clock.runFor(1000);
    }
    throw new Error('oyun ' + azamiSn + ' sn içinde bitmedi');
}
const opGorun = (page, v) => page.evaluate((d) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => d });
    document.dispatchEvent(new Event('visibilitychange'));
}, v);

// ── Mini oyun: Dev Yumak (tur:'oyun', kelime oyunu, js/games/on-parmak-canavar.js) ──
// Kelime + Boşluk yazılır (Boşluk ipi çeker; son kelimede son harf). Güç çubuğu = kelime sayısı. Kısım 1'in son
// bölümü → bitince kısım (tek kısımlı içerikte oyun) biter: "akış sürer" = kısım sonu (kutlama katmanı).
const OP_CANAVAR = opNo((b) => b.tur === 'oyun' && b.oyun === 'canavar');
const opCanavar = (page) => page.locator('.op-canavar');
async function opCanavarSonra(page) {
    // Şerit geçince akış sürer: sonraki bölüm ya da (son bölümse) kısım/oyun sonu; sahne kalkar
    await page.clock.runFor(2600);
    if (OP_CANAVAR < OP_N) await expect(opOyun(page)).toHaveAttribute('data-bolum', (OP_CANAVAR + 1) + '/' + OP_N);
    else await expect(opOyun(page)).toHaveAttribute('data-mod', 'bitti');
    await expect(opCanavar(page)).toHaveCount(0);
}
const opM = async (page) => Number(await opCanavar(page).getAttribute('data-m'));

// ── Mini oyun: Fener Gecesi (tur:'oyun', js/games/on-parmak-baloncuk.js) ──
// Kelime oyunu, çok hedef: ilk harf hedefi seçer (hedefSec: o harfle başlayan, tepeye en yakın), kilit kelime bitene dek
// sürer; BOŞLUK yazılmaz. Kaçan baloncuk = can. Öncelik (sapma 9): önce %80, sonra can.
const OP_BALONCUK = opNo((b) => b.tur === 'oyun' && b.oyun === 'baloncuk');
const OP_BALONCUK_B = OP_BOLUMLER[OP_BALONCUK - 1];
const OP_BALONCUK_K = OP_BALONCUK_B.metin.split(' ');
const opBaloncuk = (page) => page.locator('.op-baloncuk');
// Sahnedeki baloncuklar (DOM sırası): kelime, doğuş sırası, şerit, yükseklik p, kilit
const opBlc = (page) => page.evaluate(() => [...document.querySelectorAll('.op-baloncuk__b')].map((g) => ({
    k: g.dataset.kelime, sira: Number(g.dataset.sira), serit: g.dataset.serit, p: Number(g.dataset.p), kilit: g.classList.contains('is-kilitli'),
})));
async function opBaloncukSonra(page) {
    await page.clock.runFor(2600);
    await expect(opOyun(page)).toHaveAttribute('data-bolum', (OP_BALONCUK + 1) + '/' + OP_N);
    await expect(opBaloncuk(page)).toHaveCount(0);
}
// f/j hiçbir kelimenin harfi değil: kilitliyken de kilitsizken de yanlış
const opYanlisBas = (page) => page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen === 'f' ? 'j' : 'f'));
// Çok hedefli oyun (Baloncuk, Elma): data-beklenen'i yazar; beklenen boşsa (görünür hedef yok: çayırın arkasında ya da
// kenardan giriyor) saat ilerler ve bekler. Her basıştan sonra saat ms ilerler.
async function opCokYaz(page, ms = 300, azami = 400) {
    for (let n = 0; n < azami; n++) {
        const d = await opOyun(page).evaluate((r) => ({ mod: r.dataset.mod, ch: r.dataset.beklenen }));
        if (d.mod !== 'oyun') return;
        if (d.ch) await page.evaluate((ch) => window.__opBas(ch), d.ch);
        if (await opOyun(page).getAttribute('data-mod') !== 'oyun') return;
        await page.clock.runFor(ms || 100);
    }
    throw new Error('oyun bölümü bitmedi');
}
// Rastgele basma: her görünür hedefte önce yanlış (f/j), sonra doğru harf → doğruluk %50
async function opYarimYaz(page) {
    for (let n = 0; n < 400; n++) {
        const mod = await page.evaluate(() => {
            const r = document.querySelector('.op-oyun');
            if (r.dataset.mod === 'oyun' && r.dataset.beklenen) {
                window.__opBas(r.dataset.beklenen === 'f' ? 'j' : 'f');
                if (r.dataset.mod === 'oyun') window.__opBas(r.dataset.beklenen);
            }
            return r.dataset.mod;
        });
        if (mod !== 'oyun') return;
        await page.clock.runFor(200);
    }
    throw new Error('oyun bölümü bitmedi');
}
// Fener Gecesi doğuş planı Node'da (oyun başlığındaki sözleşme): kelime başına u, kay, faz; şerit = floor(u × n),
// bir öncekinin şeridine düşerse (+1) mod n. Dönüş: sıra → şerit
function opBaloncukPlan(tohum, kelimeler, n) {
    const rnd = loadOyunOrtak().rng(tohum);
    const plan = kelimeler.map(() => { const u = rnd(); rnd(); rnd(); return u; });
    let son = -1;
    return plan.map((u) => { let s = Math.min(n - 1, Math.floor(u * n)); if (s === son) s = (s + 1) % n; son = s; return s; });
}

// ── Mini oyun: Peynir Nöbeti (tur:'oyun', js/games/on-parmak-elma.js) ──
// Kelime oyunu, çok hedef: ilk harf GÖRÜNEN farelerden masaya en yakını seçer (hedefSec), kilit kelime bitene dek sürer;
// BOŞLUK yazılmaz. Ağaca varan fare bir elma alır (5 elma = can). opTestElma fikstürü (Kısım 1 + 2. kısım: Elma
// bölümü + satır). Öncelik (sapma 9): önce %80, sonra elmalar.
const OP_ELMA = OP_SON + 1;               // fikstürdeki Elma bölümünün genel numarası (= tohum)
const OP_ELMA_N = OP_SON + 2;             // fikstürle toplam bölüm
const OP_ELMA_K = OP_ELMA_METIN.split(' ');
const opElma = (page) => page.locator('.op-elma');
// Sahnedeki seçilebilir/yürüyen fareler (kaçanlar data-sira taşımaz): kelime, sıra, taraf, şerit, yol m, görünür, kilit, x
const opSnc = (page) => page.evaluate(() => [...document.querySelectorAll('.op-elma__s[data-sira]')].map((g) => ({
    k: g.dataset.kelime, sira: Number(g.dataset.sira), taraf: g.dataset.taraf, serit: g.dataset.serit, m: Number(g.dataset.m),
    gorunur: g.dataset.gorunur === '1', kilit: g.classList.contains('is-kilitli'),
    x: Number(/translate\(([-\d.]+)/.exec(g.getAttribute('transform'))[1]),
})).sort((a, b) => a.sira - b.sira));   // şeritler ayrı katman → DOM sırası değil doğuş sırası
async function opElmaSonra(page) {
    await page.clock.runFor(2600);
    await expect(opOyun(page)).toHaveAttribute('data-bolum', (OP_ELMA + 1) + '/' + OP_ELMA_N);
    await expect(opOyun(page)).toHaveAttribute('data-mod', 'satir');
    await expect(opElma(page)).toHaveCount(0);
}
// data-beklenen'i yazar; beklenen boşsa (yalnız giren fare var) saat ilerler ve bekler (ortak çok hedef yazıcı)
const opElmaYaz = (page, ms, azami) => opCokYaz(page, ms, azami);
async function opElmaAc(page, hazirla = null) { await opAc(page, OP_ELMA, OP_ELMA_N, hazirla); }

// ── Dört mini oyun birlikte (Elma fikstürü: Kısım 1 + Elma bölümü): yerleşim, Caps bandı, "Oyun durdu" şeridi,
// sonuç şeridi, renk dışı isabet, duyurular. Kabul geçidi bulguları (a2-final-fix-brief).
const OP_DORT = () => [['balon', OP_BALON1], ['canavar', OP_CANAVAR], ['baloncuk', OP_BALONCUK], ['elma', OP_ELMA]];
async function opBolumAc(page, no, ilk) {
    if (ilk) { await opAc(page, no, OP_ELMA_N); return; }
    await page.evaluate('GameEngine.startGame(OnParmak, 1)');
    await opBolumSec(page, no);
    await expect(opOyun(page)).toHaveAttribute('data-bolum', no + '/' + OP_ELMA_N);
    await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
}
const opDikdortgen = (loc) => loc.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; });
const opKesisir = (a, b, pay = 0) => a.x < b.r - pay && b.x < a.r - pay && a.y < b.b - pay && b.y < a.b - pay;
const opSekmeGizleGoster = (page) => page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
});
// Bir öğenin metin satırı sayısı (metin düğümlerinin satır kutularının ayrı üst kenarları)
const opSatirSayisi = (loc) => loc.evaluate((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size;
});

// Mini oyunların ortak çekirdeği (Node vm; tarayıcısız)
function loadOyunOrtak(ctxEkstra = {}) {
    const window = Object.assign({}, ctxEkstra);
    const rel = 'js/games/on-parmak-oyun-ortak.js';
    const document = { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), {
        window, Math, document, requestAnimationFrame() { return 1; }, cancelAnimationFrame() {},
    }, { filename: rel });
    return window.OnParmakOyunOrtak;
}

module.exports = { opBolumSec, loadOyunOrtak, ROOT, loadIcerik, OP_FIREBASE_STUB, OP_TYPER, OP_DINLEYICI, OP_SLUG, opLockKeys, OP_KISALT, OP_ELMA_METIN, OP_TEST_ELMA, OP_TEST_BILINMEZ, opTestKur, opTest, opTestElma, opTestBilinmez, OP_ICERIK, OP_BOLUMLER, OP_N, opNo, OP_ILK_SATIR, OP_ILK_VIRGUL, OP_SON, opOyun, opPicker, opOverlayAcik, opAc, opYaz, OP_BALON1, OP_BALON2, opBalon, OP_RAF, opOyunBitene, opGorun, OP_CANAVAR, opCanavar, opCanavarSonra, opM, OP_BALONCUK, OP_BALONCUK_B, OP_BALONCUK_K, opBaloncuk, opBlc, opBaloncukSonra, opYanlisBas, opCokYaz, opYarimYaz, opBaloncukPlan, OP_ELMA, OP_ELMA_N, OP_ELMA_K, opElma, opSnc, opElmaSonra, opElmaYaz, opElmaAc, OP_DORT, opBolumAc, opDikdortgen, opKesisir, opSekmeGizleGoster, opSatirSayisi, test, expect, getActiveSlugs, seedGuest };
