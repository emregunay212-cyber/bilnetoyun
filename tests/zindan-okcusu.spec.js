/* ============================================
   Zindan Okçusu: Blender çizimleri, ekranlar ve oyun kuralları
   Yaratıklar her yönde kendi karesiyle çizilir, yenilen uçar gider; dört bölge, bütün beceriler ve birleşimler hatasız çalışır.
   Eski kayıt (altın, eşya, bölüm) korunur; telefon ve akıllı tahtada taşma yok. Emoji ikon yok.
   Çalıştırma: npm run test:blender-oyunlar
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..');
const OYUN = path.join(ROOT, 'games/zindan-okcusu');
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;
const EKRANLAR = [[1280, 720], [360, 740], [844, 390], [1920, 1080]];

/* global G, TALENTS, CHESTS, UPGRADES, FUSIONS, SLOTS, BIOMES, YARATIK, BUYUK, BOSS_BY_CH, WHEEL_SYM, SLOT_META, W, H, OLCEK, ST, walls, waters, hazards, state:writable, save, player, enemies, ucanlar, odaNo, wave:writable, spawnBudget:writable, moveJoy, inputDir, bounds, pProj, stageIndex, startChapter, startEndless, setupRoom, spawnEnemy, damageEnemy, update, render, goHub, addItem, makeItem, openLevelUp, gameOver, ikYol, roomClear */

async function ac(page, [width, height], kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push('JS: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push('konsol: ' + m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript((k) => { if (!localStorage.getItem('zindan_okcusu_save_v1')) localStorage.setItem('zindan_okcusu_save_v1', k); }, JSON.stringify(kayit));
    await page.setViewportSize({ width, height });
    await page.goto('/games/zindan-okcusu/index.html');
    await page.evaluate(() => G.hazir);
    return hatalar;
}
const resimlerIner = (page) => expect.poll(() => page.evaluate(() => [...document.images].filter((r) => r.getAttribute('src')).every((r) => r.complete && r.naturalWidth > 0)), { message: 'resimler iner' }).toBe(true);

test('kaynakta emoji ve dış adres yok; istenen her ikon dosyası var', () => {
    const html = fs.readFileSync(path.join(OYUN, 'index.html'), 'utf8');
    for (const ad of ['index.html', 'game.js', 'canavarlar.html', 'canavarlar.js']) {
        const metin = fs.readFileSync(path.join(OYUN, ad), 'utf8');
        expect(metin.split(/\r?\n/).findIndex((s) => EMOJI.test(s)) + 1, `${ad} emoji içeren satır`).toBe(0);
        expect(metin, ad).not.toMatch(/fonts\.googleapis|assets\/enemy|archer\.png/);
    }
    expect(html, 'satır içi script yok (CSP)').not.toMatch(/<script>|\son\w+="/);
    for (const [, ad] of html.matchAll(/data-plus="([^"]+)"/g)) expect(fs.existsSync(path.join(ROOT, 'assets/images/oyun/zindan-okcusu/ikon', ad + '.svg')), ad).toBe(true);
    for (const [, ad] of html.matchAll(/data-ikon="([^"]+)"/g)) expect(fs.existsSync(path.join(ROOT, 'assets/images/oyun/ortak', ad + '.webp')), ad).toBe(true);
});

for (const ekran of EKRANLAR) {
    test(`ekranlar ${ekran.join('x')}: resimler iner, yatay taşma yok, düğmeler ekranda`, async ({ page }) => {
        const hatalar = await ac(page, ekran);
        const bak = async (ad) => {
            await resimlerIner(page);
            const o = await page.evaluate(() => {
                const e = document.querySelector('.screen.show, .overlay.show');
                return { tasma: Math.max(document.documentElement.scrollWidth - innerWidth, e.scrollWidth - e.clientWidth), dar: [...e.querySelectorAll('button')].filter((b) => { const k = b.getBoundingClientRect(); return k.width && (k.left < -1 || k.right > innerWidth + 1); }).length };
            });
            expect(o, ad).toEqual({ tasma: 0, dar: 0 });
        };
        await bak('üs');
        await page.click('#goMapBtn'); await bak('harita'); await page.click('#mapBack');
        await page.evaluate(() => { save.gold = 9000; for (const s of SLOTS) for (const r of ['common', 'rare', 'epic', 'legendary', 'mythic']) addItem(makeItem(s, r)); });
        await page.click('#goEquipBtn'); await page.locator('#invGrid .invCell').last().click(); await bak('ekipman'); await page.click('#eqBack');
        await page.click('#goTalentsBtn'); await bak('yetenekler'); await page.click('#talBack');
        await page.evaluate(() => { startChapter(0); player.hp = player.maxHp = 9999; openLevelUp(); }); await bak('seviye atlama');
        await page.locator('#cards .card').first().click();
        await page.evaluate(() => { document.querySelectorAll('.overlay').forEach((o) => o.classList.remove('show')); state = ST.PLAYING; });
        await page.click('#skillBtn'); await bak('beceriler'); await page.click('#skillClose');
        await page.click('#pauseBtn'); await bak('mola'); await page.click('#resumeBtn');
        const ust = await page.evaluate(() => { const k = (s) => document.querySelector(s).getBoundingClientRect(); const b = k('.barlar'), m = k('#miniBtns'); return b.right <= m.left + 1 || b.bottom <= m.top; });
        expect(ust, 'can çubuğu düğmelerin altına girmez').toBe(true);
        await page.evaluate(() => gameOver()); await bak('oyun sonu');
        expect(hatalar).toEqual([]);
    });
}

test('dört bölge: zemin, duvar, havuz ve bütün yaratıklar kendi resmiyle çizilir', async ({ page }) => {
    const hatalar = await ac(page, [1280, 720]);
    for (let b = 0; b < 4; b++) {
        await page.evaluate((i) => { save.chapterProgress = 4; startChapter(i); player.hp = player.maxHp = 1e6; }, b);
        await expect.poll(() => page.evaluate((i) => { const a = BIOMES[i].ad; return !!(G.resim('zemin_' + a) && G.resim('sur_' + a) && G.resim('oda_' + a) && G.resim(BUYUK[BOSS_BY_CH[i]])); }, b), { message: 'bölge ve büyük yaratık iner' }).toBe(true);
        const eksik = await page.evaluate((i) => {
            const yok = new Set(), asil = G.ciz;
            G.ciz = (c, ad, ...a) => { const s = asil(c, ad, ...a); if (!s) yok.add(ad); return s; };
            try {
                enemies.length = 0; spawnBudget = 0;
                for (const [t] of Object.entries(YARATIK)) spawnEnemy(t);
                spawnEnemy('boss'); enemies[enemies.length - 1].bossKind = BOSS_BY_CH[i];
                for (const e of enemies) { e.born = 0; e.hp = e.maxHp = 1e6; }
                for (const arka of [false, true]) for (let k = 0; k < 6; k++) { for (const e of enemies) { e.arka = arka; e.anim = k / (e.type === 'boss' ? 8 : YARATIK[e.type].hiz) + 0.001; e.flash = k % 2 ? 0.1 : 0; } render(); }
                walls.length = waters.length = 0;
                for (let d = 0; d < 5; d++) { walls.push({ x: 60 + d * 130, y: 150, w: 100, h: 60, i: d }); waters.push({ x: 60 + d * 200, y: 300, w: 180, h: 90, i: d }); }
                setupRoom(stageIndex); render();
            } finally { G.ciz = asil; }
            return [...yok];
        }, b);
        expect(eksik, `bölge ${b + 1}: çizilemeyen parça`).toEqual([]);
    }
    expect(hatalar).toEqual([]);
});

test('yenilen yaratık gülümseyerek uçar ve kaybolur, oda bitince de donup kalmaz', async ({ page }) => {
    const hatalar = await ac(page, [1280, 720]);
    const o = await page.evaluate(() => {
        startChapter(0); enemies.length = 0; spawnBudget = 0;
        spawnEnemy('chaser', { x: 300, y: 300 }); const e = enemies[0]; damageEnemy(e, 1e9, false);
        return { p: ucanlar.map((u) => u.p), cizilir: ucanlar.every((u) => !!G.olcu(u.p)) };
    });
    expect(o).toEqual({ p: ['fare_mutlu'], cizilir: true });
    expect(await page.evaluate(() => { roomClear(); for (let i = 0; i < 60; i++) update(0.02); return ucanlar.length; })).toBe(0);
    const mutlu = await page.evaluate(() => [...Object.values(YARATIK).map((y) => y.ad), ...Object.values(BUYUK)].filter((ad) => !G.var || !G.olcu(ad + '_mutlu')));
    expect(mutlu).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('bütün beceriler ve birleşimler hatasız çalışır, ikonları iner', async ({ page }) => {
    test.setTimeout(60000);
    const hatalar = await ac(page, [1280, 720]);
    const yollar = await page.evaluate(() => [...UPGRADES.map((u) => u.icon), ...FUSIONS.map((f) => f.icon), ...TALENTS.map((t) => t.icon), ...CHESTS.map((c) => c.icon), ...Object.values(SLOT_META).map((s) => s.icon), ...Object.values(WHEEL_SYM), 'wand-sparkles', 'handshake', 'dices', 'heart'].map(ikYol));
    expect(yollar.length).toBeGreaterThan(60);
    const bozuk = await page.evaluate((L) => Promise.all([...new Set(L)].map((u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth ? null : u); i.onerror = () => r(u); i.src = u; }))).then((S) => S.filter(Boolean)), yollar);
    expect(bozuk).toEqual([]);
    for (const v of [0, 1]) {
        const s = await page.evaluate((secim) => {
            startEndless(); for (const u of UPGRADES) u.apply(player); for (const f of FUSIONS) f.variants[secim].apply(player);
            player.hp = player.maxHp = 1e6; let atis = 0;
            for (let i = 0; i < 900; i++) { if (i % 30 === 0) for (const t of ['chaser', 'tank', 'swarm']) spawnEnemy(t); if (state !== ST.PLAYING) { document.querySelectorAll('.overlay').forEach((o) => o.classList.remove('show')); state = ST.PLAYING; } update(0.033); if (i % 6 === 0) render(); atis = Math.max(atis, pProj.length); }
            return { atis, can: Number.isFinite(player.hp), x: player.x > 0 && player.x < W };
        }, v);
        expect(s.atis).toBeGreaterThan(3);
        expect([s.can, s.x]).toEqual([true, true]);
    }
    expect(hatalar).toEqual([]);
});

test('sonsuz mod: her 5 dalgada bölge değişir, resimleri iner', async ({ page }) => {
    const hatalar = await ac(page, [1280, 720]);
    await page.evaluate(() => { startEndless(); player.hp = player.maxHp = 1e6; });
    for (const [dalga, no] of [[1, 0], [6, 1], [11, 2], [16, 3], [21, 0]]) {
        await page.evaluate((d) => { wave = d; render(); }, dalga);
        expect(await page.evaluate(() => odaNo)).toBe(no);
        await expect.poll(() => page.evaluate((n) => !!G.resim('zemin_' + BIOMES[n].ad), no)).toBe(true);
    }
    expect(hatalar).toEqual([]);
});

test('eski kayıt korunur: altın, eşya, bölüm ve rekor; eski sert adlar yumuşar', async ({ page }) => {
    const esya = (uid, slot, variant, name, rarity, level) => ({ uid, slot, variant, name, rarity, level });
    const eski = { gold: 777, chapterProgress: 2, bestEndless: 4321, _uid: 9, talents: { t_dmg: 3 }, equipped: { silah: 'i1', zirh: null, yuzuk: 'i2', bot: null, tilsim: null },
        inventory: [esya('i1', 'silah', 'power', 'Kan Ağır Yay', 'epic', 7), esya('i2', 'yuzuk', 'critd', 'Kadim Vahşi Mühür', 'rare', 3)] };
    const hatalar = await ac(page, [1280, 720], eski);
    const s = await page.evaluate(() => ({ altin: save.gold, bolum: save.chapterProgress, rekor: save.bestEndless, adlar: save.inventory.map((i) => i.name), seviye: save.inventory.map((i) => i.level), takili: [save.equipped.silah, save.equipped.yuzuk], yetenek: save.talents.t_dmg }));
    expect(s).toEqual({ altin: 777, bolum: 2, rekor: 4321, adlar: ['Mercan Ağır Yay', 'Kadim Cesur Mühür'], seviye: [7, 3], takili: ['i1', 'i2'], yetenek: 3 });
    await page.evaluate(() => { save.gold += 1; goHub(); });
    await page.click('#goTalentsBtn'); await page.locator('#talentList button').first().click();
    await page.reload();
    expect(await page.evaluate(() => save.talents.t_dmg), 'değişiklik kaydedilir').toBe(4);
    expect(await page.evaluate(() => save.gold)).toBeLessThan(778);
    expect(hatalar).toEqual([]);
});

test('akıllı tahtada dünya büyümez, çizimler büyür; dokunma dünya birimine çevrilir', async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, hasTouch: true });
    const page = await c.newPage();
    const hatalar = await ac(page, [1920, 1080]);
    await page.evaluate(() => { startChapter(0); player.hp = player.maxHp = 1e6; walls.length = waters.length = 0; });
    const o = await page.evaluate(() => ({ olcek: OLCEK, w: W * OLCEK, h: H * OLCEK, cv: document.getElementById('game').getBoundingClientRect().width }));
    expect(o.olcek).toBeGreaterThan(1.4);
    expect([Math.round(o.w), Math.round(o.h), o.cv]).toEqual([1920, 1080, 1920]);
    const yon = await page.evaluate(() => {
        const cv = document.getElementById('game'), dok = (ad, x, y) => { const t = { identifier: 1, target: cv, clientX: x, clientY: y }; cv.dispatchEvent(Object.assign(new Event(ad, { cancelable: true, bubbles: true }), { changedTouches: [t], touches: [t] })); };   // WebKit new Touch()'a izin vermiyor
        const x0 = player.x; dok('touchstart', 900, 700); dok('touchmove', 1000, 700); for (let i = 0; i < 12; i++) update(0.03);
        const s = { bx: Math.round(moveJoy.bx * OLCEK), sag: player.x - x0 > 5, yon: [inputDir.x > 0.9, Math.abs(inputDir.y) < 0.1] }; dok('touchend', 1000, 700); return s;
    });
    expect(yon).toEqual({ bx: 900, sag: true, yon: [true, true] });
    expect(hatalar).toEqual([]);
    await c.close();
});

test('engeller çizimle aynı boyda, oyuncunun doğduğu yer boş', async ({ page }) => {
    const hatalar = await ac(page, [1280, 720]);
    const o = await page.evaluate(() => {
        let kotu = 0, dolu = 0, say = 0;
        for (let i = 0; i < 40; i++) {
            save.chapterProgress = 4; startChapter(i % 4); setupRoom((i % 4) * 5 + i % 5);
            for (const [L, on] of [[walls, 'duvar_'], [waters, 'havuz_']]) for (const r of L) {
                say++; const olcu = G.olcu(on + BIOMES[i % 4].ad + '_' + r.i);
                if (olcu && Math.abs(olcu.w - r.w) > 34) kotu++;
                if (r.x < bounds.left || r.x + r.w > bounds.right || r.y < bounds.top || r.y + r.h > bounds.bottom) kotu++;
                if (player.x > r.x - 14 && player.x < r.x + r.w + 14 && player.y > r.y - 14 && player.y < r.y + r.h + 14) dolu++;
            }
        }
        return { kotu, dolu, var: say > 40, fici: Array.isArray(hazards) };
    });
    expect(o).toEqual({ kotu: 0, dolu: 0, var: true, fici: true });
    expect(hatalar).toEqual([]);
});

test('yaratık sayfası açılır ve on iki yaratık çizilir', async ({ page }) => {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    await page.goto('/games/zindan-okcusu/canavarlar.html');
    await expect(page.locator('.y')).toHaveCount(12);
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.y canvas')].filter((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 64) if (d[i]) return true; return false; }).length), { timeout: 10000 }).toBe(12);
    expect(hatalar).toEqual([]);
});
