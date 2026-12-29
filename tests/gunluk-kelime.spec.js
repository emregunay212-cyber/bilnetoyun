/* ============================================
   Günlük Kelime (Dere Kenarı Gazetesi) — gerçek tarayıcıda: her ekran boyunda cümle, yuva, BAS, kasa ve basılan kâğıtlar birlikte
   ve üst üste binmeden görünür; bilen çocuk hemen öteki dile geçse de sayfayı kapatsa da kendi sonucunu alır; ikinci parmak
   basışı yutmaz; resim ve sözlük inmese de oynanır. Kural ve kayıt tarayıcısız: node tests/gunluk-kelime-motor.mjs
   Çalıştırma: npx playwright test tests/gunluk-kelime.spec.js
   ============================================ */
'use strict';

/* global o, tahta, harf, sil, bas, ciz, dilSec, ui, manset, soyle, DUR, IZSOZ, ipucuSozu, isaretSozu, GunlukMotor, SozcukBankasi, KelimelikDict */
const { test: temel, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const { listeAgi, listeIndi } = require('./helpers/genis-liste');

const YOL = '/games/gunluk-kelime/index.html';
// Oyuna kalan çerçeve [en, boy] ← ekran 1366x625, 1366x768, 1920x945, 390x664, 390x780, 320x568, 844x390, 568x320, tabletler
const CERCEVE = [
    [1334, 533], [1334, 676], [1888, 853], [390, 608], [390, 724], [412, 859], [375, 611], [360, 584], [360, 744], [320, 512], [844, 344], [568, 274],
    [768, 968], [992, 676], [736, 612],
];

const test = temel.extend({
    context: async ({ context }, use) => {
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        // "access control checks": WebKit, inmesi süren liste yenilemede yarım kalınca böyle yazar; Playwright bunu kimi zaman sayfa hatası diye verir
        page.on('pageerror', (e) => { if (!/\/games\/kelimelik\/\S+ due to access control checks/.test(String(e))) h.push(String(e)); });
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|\/games\/kelimelik\/\S+ due to access control checks/.test(m.text())) h.push(m.text()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

async function ac(page, boy = { width: 390, height: 608 }) {
    await page.setViewportSize(boy);
    await page.goto(YOL);
    await expect(page.locator('body')).toHaveClass(/hazir/);
}
const cevap = (page, dil) => page.evaluate((d) => o.tahta(d).hedef, dil);
/** Ekrandaki kasadan dizer, BAS'a basar: gerçek dokunuş */
async function yaz(page, w) {
    for (const h of w) await page.locator(`#kasa [data-harf="${h}"]`).click();
    await page.locator('#bBas').click();
}
const kayit = (page) => page.evaluate(() => ({
    ist: JSON.parse(localStorage.getItem('gunlukkelime_stats')), tahta: JSON.parse(localStorage.getItem('gunlukkelime_save')),
    kuyruk: (JSON.parse(localStorage.getItem('bilnet_score_queue')) || []).map((k) => [k.gameId, k.score, k.stats.mode]),
}));
/** Sayfa içinde: n yanlış deneme basar (bankadan gerçek sözcükler: geniş liste inse de sayılır) */
function yanlisBas(n) {
    const t = tahta();
    SozcukBankasi.liste({ dil: t.dil, harf: t.hedef.length }).map((r) => r.duz).filter((g) => g !== t.hedef && !t.rows.some((r) => r.guess === g)).slice(0, n).forEach((g) => { [...g].forEach(harf); bas(); });
}
/** Sayfa içinde: üst üste binen, taşan, küçük ya da örtülü öğeler */
function kusurlar() {
    const r = (e) => e.getBoundingClientRect(), gor = (e) => r(e).width > 0 && getComputedStyle(e).visibility !== 'hidden', ad = (e) => e.id || e.dataset.harf || e.textContent.trim().slice(0, 14) || e.className;
    const L = [...document.querySelectorAll('.dil, #seriCip, #kagitCip, #bIpucu, #bRaf, #gazete, .yuva, #bBas, .prova, .hk-tus')].filter(gor), k = [];
    for (const [i, a] of L.entries()) {
        const x = r(a);
        if (x.left < -0.5 || x.top < -0.5 || x.right > innerWidth + 0.5 || x.bottom > innerHeight + 0.5) k.push(`${ad(a)} ekrandan taşıyor (${[x.left, x.top, x.right, x.bottom].map(Math.round)})`);
        for (const b of L.slice(i + 1)) { const y = r(b); if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) k.push(`${ad(a)} ile ${ad(b)} üst üste`); }
        if (!a.matches('button') || a.disabled) continue;
        if (x.width < 43.5 || x.height < 43.5) k.push(`${ad(a)} ${Math.round(x.width)}x${Math.round(x.height)}`);
        for (const [px, py] of [[0.5, 0.5], [0.5, 0.9], [0.5, 0.1]]) if (!a.contains(document.elementFromPoint(x.left + x.width * px, x.top + x.height * py))) { k.push(`${ad(a)} basılamıyor`); break; }
    }
    const g = document.getElementById('gazete'), m = document.getElementById('manset');
    if (g.scrollHeight > g.clientHeight + 1 || m.scrollHeight > m.clientHeight + 1 || m.scrollWidth > m.clientWidth + 1) k.push('gazetenin yazısı sığmıyor');
    if (!m.offsetHeight) k.push('cümle görünmüyor');
    if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth) k.push(`sayfa ${document.documentElement.scrollWidth - innerWidth},${document.documentElement.scrollHeight - innerHeight} px kayıyor`);
    return k;
}

test('cümle, yuvalar, BAS, kasa ve beş kâğıt her boyda birlikte; hiçbir şey binmez, taşmaz, kaymaz (iki dil, geniş yazı)', async ({ page }) => {
    test.setTimeout(90000);
    await page.addInitScript(() => { const x = new Date(); x.setDate(x.getDate() - 1); localStorage.setItem('gunlukkelime_stats', JSON.stringify({ plays: 128, wins: 120, streak: 128, lastWinDay: `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`, best: 300, dist: [9, 9, 9, 9, 9, 9] })); });   // uzun seri çipi
    await ac(page);
    const sorun = [];
    const olc = async (ne) => {
        for (const [width, height] of CERCEVE) {
            await page.setViewportSize({ width, height });       // sayfa yenilenmez: telefon dönmüş gibi
            for (const dil of ['tr', 'en']) for (const aralik of ['', '.02em']) {
                await page.evaluate(([d, a]) => { document.body.style.letterSpacing = a; dilSec(d); dispatchEvent(new Event('resize')); }, [dil, aralik]);
                await page.waitForTimeout(30);
                const k = await page.evaluate(kusurlar);
                if (k.length) sorun.push(`${width}x${height} ${dil} ${ne} ${aralik}: ${k.slice(0, 4).join(' · ')}`);
            }
        }
    };
    await olc('boş');
    for (const dil of ['tr', 'en']) { await page.evaluate((d) => dilSec(d), dil); await page.evaluate(yanlisBas, 5); }
    expect(await page.locator('.prova:not(.bos)').count()).toBe(5);
    await olc('beş kâğıt');
    expect(sorun).toEqual([]);
});

// Her boy ayrı test: tek testte on boy, yavaş bilgisayarda WebKit'e bir buçuk dakikaya sığmıyor. Son üçü: tarayıcı çubukları açık küçük telefon
for (const [width, height] of [[1334, 533], [390, 608], [844, 344], [360, 744], [375, 611], [320, 512], [568, 274], [320, 434], [360, 484], [375, 497]]) {
    test(`300 günlük sözcüğün cümlesi, ipucu ve anlamı gazeteye sığar: ${width}x${height}`, async ({ page }) => {
        test.setTimeout(60000);
        await ac(page, { width, height });
        const sorun = await page.evaluate((boy) => {
            const k = [], g = document.getElementById('gazete'), m = document.getElementById('manset'), gun = o.bugun();
            const tas = () => g.scrollHeight > g.clientHeight + 1 || m.scrollHeight > m.clientHeight + 1 || m.scrollWidth > m.clientWidth + 1;
            const yer = () => { const L = [], w = document.createTreeWalker(m, NodeFilter.SHOW_TEXT); while (w.nextNode()) { if (w.currentNode.parentNode.closest('.bosluk')) continue; const r = document.createRange(); r.selectNodeContents(w.currentNode); for (const c of r.getClientRects()) L.push(Math.round(c.left), Math.round(c.top)); } return L.join(); };
            for (const [dil, n] of [['tr', 180], ['en', 120]]) for (let i = 0; i < n; i++) {
                const satir = o.gununSozcugu(dil, gun + i), hedef = GunlukMotor.buyut(satir.duz || satir.s, dil);
                const yanlis = [...hedef].map(() => 'yok');
                ui.eski = { dil, gun, satir, hedef, bitti: false, kazandi: false, iz: false, sonradan: true, rows: Array.from({ length: 5 }, (_, x) => ({ guess: 'KALEM'.slice(0, hedef.length - 1) + 'ABCDE'[x], marks: yanlis.map(() => 0) })) };
                ciz();
                const cift = g.classList.contains('cift'), dugme = document.getElementById('bYuz');
                if (g.scrollHeight > g.clientHeight + 1 || m.scrollHeight > m.clientHeight + 1 || m.scrollWidth > m.clientWidth + 1) k.push(`${boy} ${satir.s}: cümle sığmıyor`);
                for (let x = 0; cift && x < 3; x++) { dugme.click(); if (g.dataset.yuz === 'manset') break; if (g.scrollHeight > g.clientHeight + 1 || m.offsetHeight) k.push(`${boy} ${satir.s}: ipucu yüzü ${x} sığmıyor`); }
                if (innerWidth === 320 && document.getElementById('kunduz').getBoundingClientRect().bottom > m.getBoundingClientRect().top + 1) k.push(`${boy} ${satir.s}: Kunduz cümleye biniyor`);
                if (g.dataset.yuz !== 'manset') k.push(`${boy} ${satir.s}: cümleye dönmüyor`);
                // Harf dizilince satır düzeni değişmez: cevap ve en geniş harf
                const once = yer();
                for (const w of [hedef, 'M'.repeat(hedef.length)]) { ui.cur = [...w]; manset(); if (tas()) k.push(`${boy} ${satir.s}: ${w} dizilince taşıyor`); if (yer() !== once) k.push(`${boy} ${satir.s}: ${w} dizilince cümle oynuyor`); }
                ui.cur = [];
            }
            ui.eski = null; ciz(); return k;
        }, `${width}x${height}`);
        expect(sorun.slice(0, 12), `${sorun.length} sorun`).toEqual([]);
    });
}

test('bil, hemen İngilizceye geç: kendi sonucun yazılıdır, öteki cevap görünmez; hemen kapatan ve iki kez basan tek puan alır', async ({ page }) => {
    await ac(page);
    const [tr, en] = [await cevap(page, 'tr'), await cevap(page, 'en')];
    await yaz(page, tr);
    await page.locator('.dil[data-m="en"]').click();             // sayfa basılırken
    await expect(page.locator('.dil[data-m="en"]')).toHaveAttribute('aria-pressed', 'true');
    let k = await kayit(page);
    expect(k.kuyruk).toEqual([['gunluk-kelime', 300, 'tr']]);
    expect([k.ist.plays, k.ist.wins, k.ist.best, Object.keys(k.ist.arsiv.tr).length, Object.keys(k.ist.arsiv.en || {}).length]).toEqual([1, 1, 300, 1, 0]);
    await expect(page.locator('#bitti')).toBeHidden();
    expect((await page.locator('#oyun').innerText()).toLocaleUpperCase('en')).not.toContain(en);
    await page.locator('.dil[data-m="tr"]').click();
    await expect(page.locator('#bitti .sayfa')).toContainText('1. baskıda bulundu');
    await expect(page.locator('#bitti .sayfa .muhur:not(.bos)')).toHaveCount(3);
    await page.locator('#bSonraki').click();
    // İngilizceyi de bil: gerçek klavye, çift Enter, sayfadan hemen çık
    await page.keyboard.type(en.toLowerCase());
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.goto('about:blank');
    await page.goto(YOL);
    await expect(page.locator('#bitti .sayfa')).toBeVisible();
    k = await kayit(page);
    expect(k.kuyruk).toEqual([['gunluk-kelime', 300, 'tr'], ['gunluk-kelime', 300, 'en']]);
    expect([k.ist.plays, k.ist.wins, k.ist.streak, k.ist.best, k.ist.dist]).toEqual([2, 2, 1, 300, [2, 0, 0, 0, 0, 0]]);
    await expect(page.locator('#yarin')).toBeVisible();
});

test('altı kâğıtta bulamayan sözcüğün izi üstünden dizer ve sayfasını basar; takılmaz, 0 puan', async ({ page }) => {
    await ac(page);
    const w = await cevap(page, 'tr');
    await page.evaluate(yanlisBas, 6);
    await expect(page.locator('.yuva.iz')).toHaveCount(5);
    await page.reload();                                          // yarıda çıkan izi yine bulur
    await expect(page.locator('.yuva.iz')).toHaveCount(5);
    const baska = [...'KLMNPRST'].find((h) => h !== w[0]);
    await page.locator(`#kasa [data-harf="${baska}"]`).click();   // izde yalnız sıradaki harf oturur
    await expect(page.locator('.yuva.dolu')).toHaveCount(0);
    await yaz(page, w);
    await expect(page.locator('#bitti .sayfa')).toContainText('Birlikte bastık');
    await expect(page.locator('#bitti .sayfa .muhur')).toHaveCount(0);
    const k = await kayit(page);
    expect(k.kuyruk).toEqual([]);
    expect([k.ist.plays, k.ist.wins]).toEqual([1, 0]);
});

test('sözlük olmayan ekranda da ünlüsüz yazım kâğıt yakmaz; bankada olmayan İngilizce sözcük basılır; dolu tahtada Sil hatasız', async ({ page }) => {
    await ac(page);
    await yaz(page, 'ZZZZZ');
    await expect(page.locator('.prova:not(.bos)')).toHaveCount(0);
    await expect(page.locator('.yuva.dolu')).toHaveCount(5);
    await expect(page.locator('#kagitSay')).toHaveText('6');
    for (let i = 0; i < 7; i++) await page.locator('#kasa [data-harf="Sil"]').first().click();
    await expect(page.locator('.yuva.dolu')).toHaveCount(0);
    await page.locator('.dil[data-m="en"]').click();
    await yaz(page, 'ZZZZ');
    await expect(page.locator('#kagitSay')).toHaveText('6');
    await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace');
    const disi = await page.evaluate(() => ['JUMP', 'QUIZ', 'WISE', 'LAZY', 'EXAM'].find((w) => w !== o.tahta('en').hedef && !SozcukBankasi.bul(w)));
    await yaz(page, disi);
    await expect(page.locator('#kagitSay')).toHaveText('5');
});

test('sözlük inince: sözlükte olmayan sözcük kâğıt götürmez ve nedeni yazar; bankada olmayan gerçek sözcük ve çekimli biçim basılır; İngilizceye karışmaz', async ({ page }) => {
    const L = await listeAgi(page);
    await ac(page);
    await listeIndi(page);
    expect([...L.istek].sort()).toEqual(['dict.js', 'suzgec.txt', 'words.txt', 'yaygin.txt']);
    const kagit = page.locator('#kagitSay'), sil = async () => { for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace'); };
    for (const w of ['ORJİN', 'KUTRE']) {
        await yaz(page, w);
        await expect(page.locator('#balon')).toHaveText('Bu sözcük sözlükte yok. Kâğıt gitmedi.');
        await expect(kagit).toHaveText('6');
        await expect(page.locator('.yuva.dolu'), 'harfler durur, düzeltilir').toHaveCount(5);
        await sil();
    }
    expect((await kayit(page)).tahta?.tr.rows || []).toEqual([]);
    const [melek, evler] = await page.evaluate(() => [SozcukBankasi.bul('MELEK'), KelimelikDict.isExact('EVLER')]);
    expect([melek, evler], 'bankada yok / yalnız çekimli').toEqual([null, false]);
    await yaz(page, 'MELEK'); await expect(kagit).toHaveText('5');
    await yaz(page, 'EVLER'); await expect(kagit).toHaveText('4');
    await page.locator('.dil[data-m="en"]').click();
    const disi = await page.evaluate(() => ['JUMP', 'QUIZ', 'WISE', 'LAZY', 'EXAM'].find((w) => w !== o.tahta('en').hedef && !SozcukBankasi.bul(w)));
    await yaz(page, disi);
    await expect(kagit, 'İngilizce sözcük Türkçe listeye sorulmaz').toHaveText('5');
});

test('sözlük inmezse (404) her sözcük basılır; oyun sırasında inerse dizilen harfler ve kâğıt yerinde kalır', async ({ page }) => {
    const L = await listeAgi(page);
    L.kapat();
    await ac(page);
    await expect.poll(() => L.istek.length).toBeGreaterThan(0);
    const kagit = page.locator('#kagitSay');
    await yaz(page, 'ORJİN'); await expect(kagit).toHaveText('5');
    L.tut();
    await page.reload();                                          // asılı liste sayfanın load olayını bekletmez
    await expect(page.locator('body')).toHaveClass(/hazir/);
    await yaz(page, 'KUTRE'); await expect(kagit).toHaveText('4');
    for (const h of 'OR') await page.locator(`#kasa [data-harf="${h}"]`).click();
    L.ac();
    await listeIndi(page);
    await expect(page.locator('.yuva.dolu')).toHaveText(['O', 'R']);
    await expect(page.locator('.prova:not(.bos)')).toHaveCount(2);
    await yaz(page, 'DEK');                                       // ORDEK: listede yok
    await expect(page.locator('#balon')).toHaveText('Bu sözcük sözlükte yok. Kâğıt gitmedi.');
    await expect(kagit).toHaveText('4');
    for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace');
    await yaz(page, await cevap(page, 'tr'));
    await expect(page.locator('#bitti .sayfa')).toContainText('3. baskıda bulundu');
});

test('bir parmak ekranda dururken sekme, BAS ve İpucu çalışır; harfle Enter birlikte tek deneme sayılır', async ({ page }) => {
    await ac(page);
    const parmak = (sec, id, tur) => page.evaluate(([s, i, t]) => {
        const e = document.querySelector(s), b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
        for (const ad of t) (document.elementFromPoint(x, y) || e).dispatchEvent(new PointerEvent(ad, { pointerId: i, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y, isPrimary: false }));
    }, [sec, id, tur]);
    await parmak('#gazete', 11, ['pointerdown']);                 // duran parmak
    await parmak('#bIpucu', 12, ['pointerdown', 'pointerup']);
    await expect(page.locator('#kagitSay')).toHaveText('5');
    await expect(page.locator('#ipuclari .ipucu')).toHaveCount(1);
    const w = await cevap(page, 'tr');
    const [yanlis, ikinci] = ['ARABA', 'AKREP', 'AYRAN'].filter((x) => x !== w);
    for (const h of yanlis) await parmak(`#kasa [data-harf="${h}"]`, 13, ['pointerdown', 'pointerup']);
    await parmak('#bBas', 14, ['pointerdown', 'pointerup']);
    await expect(page.locator('#kagitSay')).toHaveText('4');
    await parmak('.dil[data-m="en"]', 15, ['pointerdown', 'pointerup']);
    await expect(page.locator('.yuva')).toHaveCount(4);
    await parmak('.dil[data-m="tr"]', 16, ['pointerdown', 'pointerup']);
    await parmak('#gazete', 11, ['pointerup']);
    // Tuşa dokunurken Enter: harf bir kez yazılır, eksik sözcük basılmaz; tam sözcükte Enter bir kez basar
    await page.locator('#kasa [data-harf="A"]').click();
    await page.keyboard.press('Enter');
    await expect(page.locator('.yuva.dolu')).toHaveCount(1);
    await expect(page.locator('#kagitSay')).toHaveText('4');
    for (const h of ikinci.slice(1)) await page.locator(`#kasa [data-harf="${h}"]`).click();
    await page.locator('#bBas').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#kagitSay')).toHaveText('3');
});

test('raf: basılan sayfa okunur, kaçırılan gün puansız oynanır, hatırla köşesi doğruyu gösterir', async ({ page }) => {
    await page.addInitScript(() => {
        if (localStorage.getItem('gunlukkelime_stats')) return;
        const a = { tr: {}, en: {} }, g = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
        for (let i = 3; i < 11; i++) a.tr[g(i)] = [['HAVUÇ', 'ORMAN', 'KALEM', 'MASAL', 'PERDE', 'ARMUT', 'BALIK', 'DENİZ'][i - 3], (i % 6) + 1, 0];
        localStorage.setItem('gunlukkelime_stats', JSON.stringify({ plays: 8, wins: 8, streak: 8, lastWinDay: g(3), best: 300, dist: [2, 2, 2, 1, 1, 0], arsiv: a }));
    });
    await ac(page);
    await page.locator('#bRaf').click();
    await expect(page.locator('#raf .cilt.tam')).toHaveCount(1);
    await page.locator('#raf .kart').filter({ hasText: 'PERDE' }).click();
    await expect(page.locator('#rafSayfa .sayfa')).toContainText('Dere Kenarı Gazetesi');
    await page.keyboard.press('Escape');
    await page.locator('#raf .kart.acik').first().click();
    await expect(page.locator('#raf')).toBeHidden();
    const w = await page.evaluate(() => [ui.dil, tahta().hedef, tahta().sonradan]);
    expect(w[2]).toBe(true);
    await yaz(page, w[1]);
    await expect(page.locator('#bitti .sayfa')).toContainText('Sonradan basıldı');
    let k = await kayit(page);
    expect([k.kuyruk.length, k.ist.plays]).toEqual([0, 8]);
    await expect(page.locator('#hatirla')).toBeVisible();
    const dogru = await page.evaluate(() => o.hatirla().dogru);
    const yanlis = page.locator('.secenek').nth((dogru + 1) % 3), dogruMetin = await page.locator('.secenek').nth(dogru).innerText();
    await yanlis.click();
    await expect(page.locator('.secenek.dogru')).toContainText(dogruMetin);
    await expect(page.locator('.secenek.degil')).toHaveCount(1);
    await page.locator('#bSonraki').click();
    await expect(page.locator('#gazete')).toBeVisible();
    k = await kayit(page);
    expect(k.kuyruk).toEqual([]);
});

test('ilk kez oynayan: el ilk baskıdan sonra çekilir; her işaret ilk çıktığında harfiyle anlatılır; çift dokunuş ne sözü siler ne ikinci kâğıdı götürür', async ({ page }) => {
    // İşaretleri tam istenen sırayla çıkaran harfler uydurma sözcükler ister: liste kapalıyken denenir (sözlüklü ekran aşağıda)
    (await listeAgi(page)).kapat();
    await ac(page);
    const balon = page.locator('#balon'), el = page.locator('#el'), w = await cevap(page, 'tr');
    const [bir, iki, uc] = await page.evaluate(() => {           // yalnız "yerinde" · yalnız "başka yerde" · hiçbiri yeni değil ama "yok" var
        const H = [...tahta().hedef], B = [...'KLMNPRSTYZBCDFGHV'].filter((h) => !H.includes(h)), U = [...'AEIİOÖUÜ'].filter((h) => !H.includes(h));
        const iki = [B[2], U[1], B[3], U[2]];                    // ilk harf, sözcükte kendisinin olmadığı bir yere konur (ARABA gibi sözcükte son yer de A)
        iki.splice([4, 3, 2, 1].find((i) => H[i] !== H[0]), 0, H[0]);
        return [[H[0], U[0], B[0], U[1], B[1]], iki, [H[0], U[2], B[4], U[0], B[5]]].map((x) => x.join(''));
    });
    await expect(el).toHaveClass(/var/);
    for (const h of bir) await page.locator(`#kasa [data-harf="${h}"]`).click();
    await expect(el).toHaveClass(/var/);                          // BAS'ı gösterir
    await page.locator('.yuva').last().click();
    await expect(el, 'eksik sözcükte BAS gösterilmez').not.toHaveClass(/var/);
    await page.locator(`#kasa [data-harf="${bir[4]}"]`).click();
    const cift = (q) => page.evaluate((s) => { const e = document.querySelector(s), b = e.getBoundingClientRect(); for (let i = 0; i < 2; i++) for (const ad of ['pointerdown', 'pointerup']) e.dispatchEvent(new PointerEvent(ad, { pointerId: 21, pointerType: 'touch', bubbles: true, cancelable: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 })); }, q);
    await cift('#bBas');
    await expect(balon).toHaveText(`${w[0]} yerinde!`);
    await expect(balon.locator('.hi-yerinde')).toHaveText(w[0]);
    await expect(el, 'el yanlıştan sonra BAS\'ı göstermez').not.toHaveClass(/var/);
    await expect(balon, 'ardından açılan ipucu söylenir').toHaveText('Gazetede yeni ipucu var!', { timeout: 8000 });
    await yaz(page, iki);
    await expect(balon).toHaveText(`${w[0]} var, yeri başka.`);
    await expect(balon.locator('.hi-baska')).toHaveText(w[0]);
    await page.reload();                                          // anlatılan işaret yeniden anlatılmaz
    await expect(page.locator('body')).toHaveClass(/hazir/);
    await yaz(page, uc);
    await expect(balon).toContainText('sözcükte yok.');
    await expect(balon.locator('.hi-yok')).toHaveCount(1);
    await expect(page.locator('#kagitSay')).toHaveText('3');
    await expect(page.locator('#bIpucu small')).toBeVisible();    // telefonda da "−1"
    await cift('#bIpucu');
    await expect(page.locator('#kagitSay')).toHaveText('2');
    await expect(balon).toContainText('Bir kâğıt gitti');
});

/** Sayfa içinde: bugünün sözcüğünü sabitler (ölçü o günün sözcüğüne bağlı kalmasın) */
function sabitle(w) { const t = o.tahta('tr'); t.satir = SozcukBankasi.liste({ dil: 'tr', harf: w.length }).find((s) => GunlukMotor.buyut(s.duz || s.s, 'tr') === w); t.hedef = w; t.rows = []; ciz(); }
/** Sayfa içinde: yuvalarda görünen; (X) açık harf, _ boş */
const gorunen = () => [...document.querySelectorAll('.yuva')].map((y) => (y.classList.contains('dolu') ? y.textContent : y.classList.contains('iz') ? `(${y.textContent})` : '_')).join(' ');

test('harfler açıkken: baştan yazan da yalnız eksikleri yazan da ilk boştan sürdüren de doğru yuvaya dizer; söz ekrandaki boşu sayar', async ({ page }) => {
    test.setTimeout(60000);                                       // elli dokunuş: yavaş WebKit yarım dakikada yetişmiyor
    await ac(page);
    await page.evaluate(sabitle, 'DÜNYA');
    for (const w of ['ÇİÇEK', 'KİTAP', 'KÖPEK', 'BEBEK']) await yaz(page, w);   // yeşili olmayan dört yanlış: D ve Ü açıldı
    const dokun = async (w) => { for (const h of w) await page.locator(`#kasa [data-harf="${h}"]`).click(); }, balon = page.locator('#balon');
    const bosalt = () => page.evaluate(() => { for (let i = 0; i < 6; i++) sil(); });
    expect(await page.evaluate(gorunen)).toBe('(D) (Ü) _ _ _');
    for (const [w, ne] of [['DÜNYA', 'D Ü N Y A'], ['NYA', '(D) (Ü) N Y A'], ['ÜNYA', '(D) Ü N Y A'], ['KAĞIT', 'K A Ğ I T']]) {
        await dokun(w);
        expect(await page.evaluate(gorunen), w).toBe(ne);
        await expect(page.locator('#bBas'), w).toHaveClass(/hazir/);
        await bosalt();
    }
    // Eksik basış: söylenen sayı görünen boş yuvaların sayısı, kâğıt gitmez
    await dokun('NY');
    expect(await page.evaluate(gorunen)).toBe('(D) (Ü) N Y _');
    await page.locator('#bBas').click();
    await expect(balon).toHaveText('1 harf daha diz.');
    await expect(page.locator('#kagitSay')).toHaveText('2');
    await bosalt();
    // Dokunulan yuvaya yazılır, sonra kalanlar tamamlanır
    await page.locator('.yuva').nth(3).click();
    await expect(page.locator('.yuva').nth(3)).toHaveClass(/sirada/);
    await dokun('Y');
    expect(await page.evaluate(gorunen)).toBe('(D) (Ü) _ Y _');
    await dokun('AN');
    expect(await page.evaluate(gorunen)).toBe('(D) (Ü) N Y A');
    await page.locator('#bBas').click();
    await expect(balon).toContainText('Basıldı!');
});

test('iki yanlış harfini yuvaya dokunarak çıkaran çocuk soldan sağa yeniden yazar, sözcük düzelir; tamamlanan sözcükte son harfe bir kez daha basmak kaydırmaz', async ({ page }) => {
    const dokun = async (w) => { for (const h of w) await page.locator(`#kasa [data-harf="${h}"]`).click(); }, balon = page.locator('#balon'), yuva = (k) => page.locator('.yuva').nth(k - 1);
    const bastan = async () => { await ac(page); await page.evaluate(() => localStorage.clear()); await ac(page); await page.evaluate(sabitle, 'DÜNYA'); };
    for (const [klavye, once, C, puan] of [[false, [], [3, 4], 300], [false, ['KALEM', 'SABUN'], [3, 4], 200], [true, ['KALEM', 'SABUN'], [4, 3], 200]]) {
        await bastan();
        for (const w of once) await yaz(page, w);                             // iki yanlıştan sonra D açık
        const yazi = klavye ? async (w) => { for (const h of w) await page.keyboard.press(h.toLowerCase()); } : dokun, ad = `${klavye ? 'klavye' : 'dokunuş'}, ${once.length} yanlış, önce ${C[0]}. yuva`;
        await dokun('DÜYNA');
        for (const k of C) await yuva(k).click();
        expect(await page.evaluate(gorunen), ad).toBe('D Ü _ _ A');
        await expect(yuva(3), ad).toHaveClass(/sirada/);                      // çerçeve çıkarılanların en solunda
        await yazi('N');
        await expect(yuva(4), ad).toHaveClass(/sirada/);
        await yazi('Y');
        expect(await page.evaluate(gorunen), ad).toBe('D Ü N Y A');
        await page.locator('#bBas').click();
        await expect(balon, ad).toContainText(`Basıldı! ${puan} puan.`);
    }
    await bastan();
    for (const w of ['KALEM', 'SABUN']) await yaz(page, w);
    await dokun('ÜNYAA');
    expect(await page.evaluate(gorunen)).toBe('(D) Ü N Y A');
    await page.locator('#kasa [data-harf="Sil"]').click();
    expect(await page.evaluate(gorunen), 'Sil bir harf çıkarır').toBe('(D) Ü N Y _');
    await dokun('AA');
    await page.locator('#bBas').click();
    await expect(balon).toContainText('Basıldı! 200 puan.');
});

test('üst üste dört kez basan çocuk: BAS işaret sözünü silmez, İpucu tek kâğıt götürür (aralık 350, 450, 580 ms)', async ({ page }) => {
    test.setTimeout(60000);
    const balon = page.locator('#balon');
    const bekle = (ms) => page.evaluate((n) => { window.saat += n; }, ms);
    for (const ara of [350, 450, 580]) {
        await ac(page); await page.evaluate(() => localStorage.clear()); await ac(page);
        await page.evaluate(() => { window.saat = performance.now(); performance.now = () => window.saat; });   // aralık makinenin hızına bağlı kalmasın
        await page.evaluate(sabitle, 'DÜNYA');
        for (const h of 'DENİZ') await page.locator(`#kasa [data-harf="${h}"]`).click();
        await page.locator('#bBas').click();
        const soz = await balon.textContent();
        for (let i = 0; i < 3; i++) { await bekle(ara); await page.locator('#bBas').click(); }
        expect(await balon.textContent(), `BAS ${ara} ms`).toBe(soz);
        expect(soz).not.toContain('harf daha diz');
        await expect(page.locator('#kagitSay'), `BAS ${ara} ms`).toHaveText('5');
        for (let i = 0; i < 4; i++) { await bekle(i ? ara : 5000); await page.locator('#bIpucu').click(); }
        await expect(page.locator('#kagitSay'), `İpucu ${ara} ms`).toHaveText('4');
        await bekle(1100); await page.locator('#bIpucu').click();   // bekleyen çocuk ikinci ipucunu alır
        await expect(page.locator('#kagitSay'), `İpucu ${ara} ms, bekledi`).toHaveText('3');
    }
});

test('küçük telefonda balonun hiçbir sözü 300 cümleden birinin üstüne binmez; uzun söz cümle cümle söylenir', async ({ page }) => {
    test.setTimeout(90000);
    await ac(page, { width: 390, height: 608 });
    await expect(page.locator('#balon')).toHaveText('Manşette bir sözcük eksik. Harfleri diz, BAS!');
    const sorun = [];
    for (const [width, height] of [[320, 512], [320, 434], [360, 584], [375, 611]]) {
        await ac(page, { width, height });
        await expect(page.locator('#balon'), `${width}x${height} açılış`).toHaveText(width < 375 ? 'Harfleri diz, BAS!' : /Harfleri diz, BAS!$/);
        sorun.push(...await page.evaluate((boy) => {
            const k = [], m = document.getElementById('manset'), b = document.getElementById('balon'), gun = o.bugun();
            const S = [document.getElementById('balon').textContent, DUR.unlusuz(), DUR.bilinmiyor(), DUR.ayni(), 'Sözcük DÜNYA. ' + IZSOZ, ipucuSozu(2), isaretSozu({ isaret: ['yerinde', 'baska'], ilk: [['yerinde', 'M'], ['baska', 'Ü']] })];
            for (const [dil, n] of [['tr', 180], ['en', 120]]) for (let i = 0; i < n; i++) {
                const satir = o.gununSozcugu(dil, gun + i);
                ui.eski = { dil, gun, satir, hedef: GunlukMotor.buyut(satir.duz || satir.s, dil), bitti: false, kazandi: false, iz: false, sonradan: true, rows: [] }; ciz();
                const punto = parseFloat(m.style.fontSize), L = [], w = document.createTreeWalker(m, NodeFilter.SHOW_TEXT);
                while (w.nextNode()) { const r = document.createRange(); r.selectNodeContents(w.currentNode); L.push(...r.getClientRects()); }
                for (const s of S) {
                    soyle(s); const c = b.getBoundingClientRect();
                    const bin = Math.max(0, ...L.filter((q) => q.left < c.right - 1 && q.right > c.left + 1 && q.top < c.bottom && q.bottom > c.top).map((q) => c.bottom - (q.top + (q.height - punto * 0.72) / 2 - punto * 0.12)));   // harfin noktasına dek
                    if (bin > 1) k.push(`${boy} ${satir.s}: "${b.textContent}" ${bin.toFixed(1)} px biniyor`);
                }
            }
            ui.eski = null; ciz(); return k;
        }, `${width}x${height}`));
    }
    expect(sorun.slice(0, 12), `${sorun.length} sorun`).toEqual([]);
    await page.setViewportSize({ width: 320, height: 512 });
    await yaz(page, 'KLMNP');
    await expect(page.locator('#balon')).toHaveText('Ünlü harfi yok, okunmuyor.');
    await expect(page.locator('#balon')).toHaveText('Kâğıt gitmedi.', { timeout: 8000 });
});

test('küçük kâğıtta noktalı ve kuyruklu harf kutusundan taşmaz, işaretine değmez', async ({ page }) => {
    await ac(page);
    await page.evaluate(() => document.fonts.load('700 16px Fredoka', 'ÜİÖĞÇŞg'));
    const sorun = [];
    for (const [width, height] of CERCEVE) {
        await page.setViewportSize({ width, height });
        sorun.push(...await page.evaluate((boy) => {
            const k = [], O = document.createElement('canvas').getContext('2d');
            for (const [dil, w, L] of [['tr', 'DÜNYA', ['ÜİÖĞÇ', 'ŞÜMİĞ']], ['en', 'PLAY', ['GYJP', 'QLTI']]]) {
                const satir = SozcukBankasi.liste({ dil, harf: w.length }).find((s) => GunlukMotor.buyut(s.duz || s.s, dil) === w);
                ui.eski = { dil, gun: o.bugun(), satir, hedef: w, bitti: false, kazandi: false, iz: false, sonradan: true, rows: L.map((guess, n) => ({ guess, marks: [...guess].map(() => 'gy'[n]) })) }; ciz();
                for (const i of document.querySelectorAll('.prova i.hi-yerinde, .prova i.hi-baska')) {
                    const c = getComputedStyle(i), im = getComputedStyle(i, '::after'), r = document.createRange(); r.selectNodeContents(i.firstChild);
                    const s = r.getBoundingClientRect(), q = i.getBoundingClientRect(); O.font = `${c.fontWeight} ${c.fontSize} Fredoka`;
                    const m = O.measureText(i.textContent), a = m.fontBoundingBoxAscent, taban = s.top + (s.height - a - m.fontBoundingBoxDescent) / 2 + a;
                    const ust = taban - m.actualBoundingBoxAscent - q.top, alt = q.bottom - parseFloat(im.bottom) - parseFloat(im.height) - taban - m.actualBoundingBoxDescent;
                    // İşaretin çizimi kutusunun ortasındadır: 2 px'e dek yaklaşan kuyruk çizime değmez
                    if (ust < -0.5 || alt < -2.1 || parseFloat(c.fontSize) < 14) k.push(`${boy} ${i.textContent}: üstte ${ust.toFixed(1)}, işaretle arası ${alt.toFixed(1)} px, ${c.fontSize}`);
                }
            }
            ui.eski = null; ciz(); return k;
        }, `${width}x${height}`));
    }
    expect(sorun).toEqual([]);
});

test('klavyeyle oynayan çocuk basılan sayfadan Enter ile öteki dile geçer; sözcüğü basan Enter\'ın çifti sayfayı atlatmaz', async ({ page }) => {
    await ac(page, { width: 1334, height: 533 });
    await page.locator('.dil[data-m="en"]').click();              // odak farenin bıraktığı düğmede
    await page.keyboard.type((await cevap(page, 'en')).toLowerCase());
    await page.evaluate(() => { const an = performance.now(); performance.now = () => an; });      // çift basışın aralığı makinenin hızına bağlı kalmasın
    await page.keyboard.press('Enter');
    await expect(page.locator('#bitti .sayfa')).toBeVisible();
    await page.keyboard.press('Enter');                           // çift basışın ikincisi
    await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true })));
    await expect(page.locator('#bitti')).toBeVisible();
    await page.evaluate(() => { ui.bittiAn -= 1000; });
    await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true })));
    await expect(page.locator('#bitti')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('.yuva')).toHaveCount(5);
    await expect(page.locator('.dil[data-m="tr"]')).toHaveAttribute('aria-pressed', 'true');
    expect((await kayit(page)).kuyruk).toEqual([['gunluk-kelime', 300, 'en']]);
});

test('küçük telefonda Hatırla köşesi açıkken de 300 sayfanın sözcüğü ve anlamı tam okunur, ekran kaymaz', async ({ page }) => {
    test.setTimeout(90000);
    await page.addInitScript(() => localStorage.setItem('gunlukkelime_stats', JSON.stringify({ plays: 1, wins: 1, streak: 1, lastWinDay: '2026-1-5', best: 300, dist: [1, 0, 0, 0, 0, 0], arsiv: { tr: { '2026-1-5': ['HAVUÇ', 1, 0] }, en: {} } })));
    await ac(page);
    const sorun = [];
    for (const [width, height] of [[320, 512], [360, 584], [568, 274]]) {
        await page.setViewportSize({ width, height });
        sorun.push(...await page.evaluate((boy) => {
            const k = [], gun = o.bugun(), A = o.istatistik().arsiv, ad = GunlukMotor.gunAdi(gun), a = document.getElementById('hatirla');
            for (const [dil, n] of [['tr', 180], ['en', 120]]) for (let i = 0; i < n; i++) {
                const satir = o.gununSozcugu(dil, gun + i), hedef = GunlukMotor.buyut(satir.duz || satir.s, dil);
                A[dil][ad] = [hedef, 1, 0];
                ui.eski = { dil, gun, satir, hedef, bitti: true, kazandi: true, iz: false, sonradan: false, rows: [{ guess: hedef, marks: [...hedef].map(() => 'g') }] };
                ciz(); delete A[dil][ad];
                const s = document.querySelector('#sayfaYeri .sayfa'), alt = s.getBoundingClientRect().bottom;
                if (a.hidden) k.push(`${boy} ${satir.s}: Hatırla köşesi yok`);
                if ([...s.querySelectorAll('.sManset, .sAnlam > *, .sAlt')].some((e) => e.getBoundingClientRect().bottom > alt - 3)) k.push(`${boy} ${satir.s}: sayfa kesik`);
                if (document.documentElement.scrollHeight > innerHeight + 1) k.push(`${boy} ${satir.s}: ${document.documentElement.scrollHeight - innerHeight} px kayıyor`);
            }
            ui.eski = null; ciz(); return k;
        }, `${width}x${height}`));
    }
    expect(sorun.slice(0, 12), `${sorun.length} sorun`).toEqual([]);
});

test('resimler inmese de oynanır', async ({ page }) => {
    await page.route(/assets\/images\/oyun\/gunluk-kelime\//, (r) => r.abort());
    await ac(page);
    await expect(page.locator('body')).toHaveClass(/kunduzsuz/);
    expect(await page.evaluate(kusurlar)).toEqual([]);
    await yaz(page, await cevap(page, 'tr'));
    await expect(page.locator('#bitti .sayfa')).toBeVisible();
    expect(await page.locator('.sayfa').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(246, 240, 225)');
});

test.describe('sitenin içinde', () => {
    test.use({ hasTouch: true });
    test('küçük telefonda, yatık telefonda ve basık okul ekranında "İngilizce"nin altına dokununca dil değişir, oyun kaymaz', async ({ page, context }) => {
        await seedGuest(context, ['gunluk-kelime']);
        for (const [width, height] of [[390, 664], [320, 568], [844, 390], [1366, 625]]) {
            await page.setViewportSize({ width, height });
            await page.goto('/?oyun=gunluk-kelime');
            const oyun = page.frameLocator('#game-area iframe'), dugme = oyun.locator('.dil[data-m="en"]');
            await expect(oyun.locator('.yuva')).toHaveCount(5);
            await page.waitForTimeout(400);
            const b = await dugme.boundingBox();
            await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height - 3);
            await expect(dugme, `${width}x${height}`).toHaveAttribute('aria-pressed', 'true');
            await expect(oyun.locator('.yuva')).toHaveCount(4);
            const son = await oyun.locator('#kasa .hk-tus').last().boundingBox();
            expect(son.y + son.height, `${width}x${height} kasanın altı ekranda`).toBeLessThanOrEqual(height);
            expect(await oyun.locator('body').evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
        }
    });
    // Parmağın ardından gelen click, yeni açılan ekranda aynı yerdeki düğmeye ya da tuşa düşmesin
    test('dokunuş tek iş yapar: raf açık kalır ve kapanır, "İngilizce sayfa" boş tahta açar, sayfa rafta okunur', async ({ page, context }) => {
        await seedGuest(context, ['gunluk-kelime']);
        for (const [width, height] of [[390, 780], [320, 568], [844, 390]]) {
            await page.setViewportSize({ width, height });
            await page.goto('/?oyun=gunluk-kelime');
            const oyun = page.frameLocator('#game-area iframe'), dokun = (q) => oyun.locator(q).first().tap(), raf = oyun.locator('#raf');
            await expect(oyun.locator('body')).toHaveClass(/hazir/);
            await oyun.locator('body').evaluate(() => { localStorage.removeItem('gunlukkelime_save'); localStorage.removeItem('gunlukkelime_stats'); location.reload(); });
            await expect(oyun.locator('body')).toHaveClass(/hazir/);
            const ne = `${width}x${height}`;
            for (let i = 0; i < 2; i++) {
                await dokun('#bRaf'); await page.waitForTimeout(150); await expect(raf, `${ne} raf açılır`).toBeVisible();
                await dokun('#bRafKapat'); await page.waitForTimeout(150); await expect(raf, `${ne} raf kapanır`).toBeHidden();
            }
            for (const h of await oyun.locator('body').evaluate(() => tahta().hedef)) await dokun(`#kasa [data-harf="${h}"]`);
            await dokun('#bBas');
            await dokun('#bSonraki'); await page.waitForTimeout(150);
            await expect(oyun.locator('.yuva')).toHaveCount(4);
            await expect(oyun.locator('.yuva.dolu'), `${ne} hayalet harf yok`).toHaveCount(0);
            await dokun('#bRaf'); await dokun('#raf .kart:not(.acik)'); await page.waitForTimeout(150);
            await expect(oyun.locator('#rafSayfa .sayfa'), `${ne} sayfa rafta okunur`).toBeVisible();
        }
    });
});
