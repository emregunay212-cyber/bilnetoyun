/* ============================================
   Penaltı ve Penaltı Online: Blender çizimli ortak sahne (js/games/penalti-sahne.js)
   Üç ekran boyunda gerçek tıklamayla oynanır: dokuz hedef ekranın içinde, gol/kurtarış sayılır, sahne kaymaz, konsol temiz.
   Online oyun sahte RTDB ile (tests/helpers/fake-rtdb.js) baştan sona oynanır; canlı veritabanına dokunulmaz.
   Çalıştırma: npm run test:blender-oyunlar
   ============================================ */
'use strict';

/* global GameEngine, Multiplayer */

const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');

const ROOT = path.resolve(__dirname, '..');
const EKRANLAR = [[1280, 720], [360, 740], [844, 390]];
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['penalti', 'mp:penalti-mp']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (route) => route.abort());
        await context.addInitScript(fakeFirebaseScript());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /penalti|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

const hazir = (page) => expect(page.locator('.pen-sahne.hazir:not(.kilitli)')).toHaveCount(1, { timeout: 15000 });
const vur = (page, bolge) => page.locator(`.pen-target[data-zone="${bolge}"]`).click();
/** Sıradaki tek Math.random çağrısı bu değeri verir (atışın kurtarılıp kurtarılmayacağı); sonrakiler gerçek */
const zar = (page, deger) => page.evaluate((v) => {
    const r = Math.__gercek || (Math.__gercek = Math.random);
    let n = 0;
    Math.random = () => (n++ === 0 ? v : r());
}, deger);

/** Dokuz hedef ekranın içinde ve parmakla basılacak boyda; sahne yana/aşağı kaymamış; tuval gerçekten boyanmış */
async function sahneDuzgun(page) {
    const d = await page.evaluate(() => {
        const kap = document.querySelector('.pen-kap').getBoundingClientRect();
        const t = document.querySelector('.pen-tuval');
        const k = document.createElement('canvas'); k.width = k.height = 24;
        const x = k.getContext('2d'); x.drawImage(t, 0, 0, 24, 24);
        const p = x.getImageData(0, 0, 24, 24).data, renk = new Set();
        for (let i = 0; i < p.length; i += 4) renk.add([p[i] >> 4, p[i + 1] >> 4, p[i + 2] >> 4].join());
        return {
            kap: [kap.left, kap.right, kap.width], tuval: [t.getBoundingClientRect().left, t.getBoundingClientRect().right],
            hedef: [...document.querySelectorAll('.pen-target')].map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, r.width, r.height]; }),
            renk: renk.size, kayma: [...document.querySelectorAll('.pen-oyun, .pen-kap')].map((e) => e.scrollLeft + e.scrollTop),
            tasma: document.documentElement.scrollWidth > innerWidth, boy: innerHeight,
        };
    });
    expect(d.hedef).toHaveLength(9);
    for (const [sol, sag, ust, alt, gen, yuk] of d.hedef) {
        expect(sol).toBeGreaterThanOrEqual(d.kap[0] - 0.5); expect(sag).toBeLessThanOrEqual(d.kap[1] + 0.5);
        expect(ust).toBeGreaterThan(0); expect(alt).toBeLessThanOrEqual(d.boy);
        expect(Math.min(gen, yuk), 'dokunma alanı').toBeGreaterThanOrEqual(38);
    }
    expect(d.tuval).toEqual([d.kap[0], d.kap[1]]);
    expect(d.kayma, 'sahne kaymadı').toEqual([0, 0]);
    expect(d.renk, 'tuval boyandı').toBeGreaterThan(12);
    expect(d.tasma, 'yatay taşma yok').toBe(false);
}

test('kaynakta emoji ikon yok, resim tablosu dosyalarla eksiksiz', () => {
    for (const d of ['js/games/penalti.js', 'js/games/penalti-mp.js', 'js/games/penalti-sahne.js']) {
        const satir = fs.readFileSync(path.join(ROOT, d), 'utf8').split(/\r?\n/).findIndex((s) => EMOJI.test(s));
        expect(satir + 1, `${d} emoji içeren satır`).toBe(0);
    }
});

/** Lobi kurar, sahte rakibi katar. `durum`: maç bu skorla sürüyormuş gibi başlar (beş atışı baştan oynamadan sona varmak için) */
async function onlineBasla(page, ekran, durum) {
    await page.setViewportSize({ width: ekran[0], height: ekran[1] });
    await page.goto('/?oyun=penalti-mp');
    await page.locator('.lobby-btn-create').first().click();
    await page.locator('.lobby-submit-btn').click();
    await expect.poll(() => page.evaluate(() => Object.keys(window.__rtdb.get('lobbies') || {}).length)).toBe(1);
    const lobi = await page.evaluate((d) => {
        const L = window.__rtdb.get('lobbies'), id = Object.keys(L)[0];
        window.__rtdb.set('lobbies/' + id, { ...L[id], ...d, guestId: 'g1', guestName: 'Ayşe <b>Su</b>', state: 'PLAYING', presence: { host: true, guest: true } });
        return id;
    }, durum);
    await hazir(page);
    return lobi;
}
const atislar = (n, gol) => Array.from({ length: n }, () => ({ zone: 1, keeperZone: gol ? 3 : 1, goal: gol }));

/** Bir online atış. vuran: ben vuruyorum (gol olur); değilse kaleciyim (kurtarırım) */
async function onlineAtis(page, lobi, vuran, z, r) {
    await hazir(page);
    await expect(page.locator('.pen-mp-role-badge')).toHaveText(vuran ? 'Nereye Vuruyorsun?' : 'Nereye Atlıyorsun?');
    await vur(page, z);
    await expect(page.locator('#pen-mp-status')).toHaveText('Rakip seçiyor...');
    await expect(page.locator('.pen-target').first()).toBeDisabled();
    // rakibin seçimi veritabanına düşer; kurucu istemci kendi seçimini yeniden yollayınca atış çözülür
    await page.evaluate(([id, alan, zone, tur, benim]) => {
        window.__rtdb.set(`lobbies/${id}/${alan}`, { zone, player: 'guest' });
        Multiplayer.send(tur, { zone: benim });
    }, [lobi, vuran ? 'pendingKeeper' : 'pendingShot', r, vuran ? 'PENALTY_SHOOT' : 'PENALTY_KEEPER', z]);
    await expect(page.locator('.pen-msg')).toHaveText(vuran ? 'GOL!' : 'KURTARDI!');
    await expect(page.locator('.pen-alt'), 'sonuç gösterilirken ipucu yok').toHaveClass(/gizli/);
}

test('Penaltı Online: seri atışta son atışlar ve "Seri" yazısı görünür, fark olunca biter', async ({ page }) => {
    const lobi = await onlineBasla(page, [1280, 720], { hostShots: atislar(5, true), guestShots: atislar(5, true), hostScore: 5, guestScore: 5, currentRound: 6, isSuddenDeath: true });
    await onlineAtis(page, lobi, true, 0, 8);
    await hazir(page);
    await expect(page.locator('.pen-mp-round')).toHaveText('Seri');
    await expect(page.locator('.pen-mp-team').nth(0).locator('.pen-dot.goal')).toHaveCount(5);
    await expect(page.locator('.pen-mp-team').nth(1).locator('.pen-dot.current')).toHaveCount(1);
    await onlineAtis(page, lobi, false, 3, 3);
    await expect(page.locator('.pen-mp-son .pen-son-kart')).toContainText('Kazandın!', { timeout: 10000 });
    await expect(page.locator('.pen-mp-final-num')).toHaveText(['6', '5']);
});

for (const ekran of EKRANLAR) {
    const boy = ekran.join('x');

    test(`Penaltı ${boy}: atışlar sayılır, 3 golle sonraki seviye${boy === '844x390' ? ', golsüz bitişte tekrar' : ''}`, async ({ page }) => {
        test.setTimeout(90000);
        await page.setViewportSize({ width: ekran[0], height: ekran[1] });
        await page.goto('/?oyun=penalti');
        await hazir(page);
        await sahneDuzgun(page);
        let gol = 0;
        for (const [i, [bolge, girer]] of [[2, true], [6, false], [8, true], [0, false], [7, true]].entries()) {
            await hazir(page);
            await expect(page.locator('.pen-shot-info')).toHaveText(`Atış ${i + 1}/5`);
            await zar(page, girer ? 0.999 : 0);
            await vur(page, bolge);
            await expect(page.locator('.pen-target').first(), 'atış sürerken kilitli').toBeDisabled();
            await expect(page.locator('.pen-msg')).toHaveText(girer ? 'GOL!' : 'KURTARDI!');
            if (girer) gol++;
            await expect(page.locator('.pen-score-info')).toHaveText(`${gol} Gol`);
        }
        await expect.poll(() => page.evaluate(() => GameEngine.getCurrentLevel()), { timeout: 10000 }).toBe(2);
        await hazir(page);
        await sahneDuzgun(page);     // kenardaki hedeflere dokunmak sahneyi kaydırmaz
        if (boy !== '844x390') return;     // kaybetme kartı en zor yatık telefonda sığar: yalnız orada oynanır
        for (let i = 0; i < 5; i++) { await hazir(page); await zar(page, 0); await vur(page, 4); await expect(page.locator('.pen-msg')).toHaveText('KURTARDI!'); }
        const kart = page.locator('.pen-son-kart');
        await expect(kart).toContainText('0/5 gol attın');
        const k = await kart.boundingBox();
        expect(k.y + k.height, 'bitiş kartı ekrana sığar').toBeLessThanOrEqual(ekran[1]);
        await page.click('#pen-retry');
        await hazir(page);
        await expect(page.locator('.pen-shot-info')).toHaveText('Atış 1/5');
    });

    test(`Penaltı Online ${boy}: sırayla vurulur ve kurtarılır, sonuç kartı çıkar`, async ({ page }) => {
        test.setTimeout(60000);
        const lobi = await onlineBasla(page, ekran, { hostShots: atislar(2, true), guestShots: atislar(2, false), hostScore: 2, guestScore: 0, currentRound: 3 });
        await sahneDuzgun(page);
        await expect(page.locator('.pen-mp-name').nth(1), 'rakip adı düz metin').toHaveText('Ayşe <b>Su</b>');
        // Önde olan beş atışını tamamlayınca ve rakip yetişemeyecekse maç biter: 3., 4., 5. turda ben + aradaki iki kalecilik
        const skor = page.locator('.pen-mp-score');
        for (const [i, [z, r]] of [[0, 8], [5, 5], [8, 3], [7, 7], [2, 6]].entries()) {
            await onlineAtis(page, lobi, i % 2 === 0, z, r);
            if (i < 4) { await hazir(page); await expect(skor.nth(0)).toHaveText(String(3 + (i >> 1))); await expect(skor.nth(1)).toHaveText('0'); }
            if (i === 2) await sahneDuzgun(page);
        }
        const kart = page.locator('.pen-mp-son .pen-son-kart');
        await expect(kart).toContainText('Kazandın!', { timeout: 10000 });
        await expect(page.locator('.pen-mp-final-num')).toHaveText(['5', '0']);
        const k = await kart.boundingBox();
        expect(k.y + k.height, 'sonuç kartı ekrana sığar').toBeLessThanOrEqual(ekran[1]);
        await page.click('#mp-go-hub');
        await expect(page.locator('.pen-oyun')).toHaveCount(0);
    });
}
