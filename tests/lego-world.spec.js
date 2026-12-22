/* ============================================
   LEGO World: Blender modelli 3B kasaba (js/games/lego-world.js kural + yerleşim, lego-world-sahne.js three.js sahnesi)
   Tarayıcısız: rastgele kurulan her kasabada (9 bölüm × yüzlerce tohum) parçalar yeter, hiçbiri bina / ağaç içinde değil, hepsine ve her
   binaya yürünerek varılır; model dosyalarında sahnenin istediği her parça ve Zıp'ın üç hareketi var; emoji ikon yok.
   Tarayıcıda: üç ekran boyunda 1. bölüm gerçek tuşlarla (telefonda yön düğmeleriyle) baştan sona; 9. bölüm altı bina; eksik parçada kart,
   E ile kapatma, tam ayrıntılı malzemeler (ekran kartı varmış gibi), model inmezse "Tekrar dene", çıkışta döngü ve WebGL bağlamı kalmaz.
   Çalıştırma: npm run test:lego-world
   ============================================ */
'use strict';
/* global LegoWorld, GameEngine -- sayfanın kendi betikleri (page.evaluate içinde) */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;
const oku = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

/** Oyunun yerleşim işlevi, tohumlu rastgelelikle (tarayıcısız) */
function kaynak() {
    const matematik = Object.fromEntries(Object.getOwnPropertyNames(Math).map((k) => [k, Math[k]]));
    const c = vm.createContext({ Math: matematik });
    vm.runInContext(oku('js/games/lego-world.js') + '\nthis.O = LegoWorld;', c);
    return { O: c.O, tohum(n) { let t = n * 7919 + 1; matematik.random = () => (t = (t * 48271) % 2147483647) / 2147483647; } };
}

/** (0,0)'dan yürünebilen kareler: oyunun çarpışma ölçüleriyle (oyuncu yarıçapı 0.35), 0.25 birimlik ızgara */
function gezilen(plan) {
    const s = plan.boy / 2 - 1, A = 0.25, n = Math.floor(s / A), en = 2 * n + 1, BOY = 0.35;
    const dolu = new Uint8Array(en * en);
    const isaretle = (x0, x1, z0, z1, f) => {
        for (let i = Math.max(0, Math.floor(x0 / A) + n); i <= Math.min(en - 1, Math.ceil(x1 / A) + n); i++) {
            for (let j = Math.max(0, Math.floor(z0 / A) + n); j <= Math.min(en - 1, Math.ceil(z1 / A) + n); j++) if (f((i - n) * A, (j - n) * A)) dolu[i * en + j] = 1;
        }
    };
    plan.B.forEach((b) => { const w = b.def.w + BOY, d = b.def.d + BOY; isaretle(b.x - w, b.x + w, b.z - d, b.z + d, (x, z) => Math.abs(x - b.x) < w && Math.abs(z - b.z) < d); });
    plan.agac.map((a) => [a.x, a.z, 0.26 * a.k + BOY]).concat(plan.sus.filter((a) => a.ad === 'lamba' || a.ad === 'tas').map((a) => [a.x, a.z, (a.ad === 'tas' ? 0.34 : 0.1) + BOY]))
        .forEach(([ax, az, r]) => isaretle(ax - r, ax + r, az - r, az + r, (x, z) => Math.hypot(x - ax, z - az) < r));
    const var_ = new Uint8Array(en * en), sira = [n * en + n];
    var_[sira[0]] = 1;
    for (let k = 0; k < sira.length; k++) {
        const i = Math.floor(sira[k] / en), j = sira[k] % en;
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
            const m = a * en + b;
            if (a >= 0 && b >= 0 && a < en && b < en && !dolu[m] && !var_[m]) { var_[m] = 1; sira.push(m); }
        }
    }
    return { dogusBos: !dolu[n * en + n], yakin: (x, z, r) => { const R = Math.ceil(r / A), I = Math.round(x / A) + n, J = Math.round(z / A) + n; for (let i = I - R; i <= I + R; i++) for (let j = J - R; j <= J + R; j++) if (i >= 0 && j >= 0 && i < en && j < en && var_[i * en + j] && Math.hypot((i - n) * A - x, (j - n) * A - z) < r) return true; return false; } };
}

base('her kasaba bitirilebilir: parçalar yeter, hepsine ve her binaya yürünür (9 bölüm × 100 kasaba)', () => {
    base.setTimeout(120000);
    const { O, tohum } = kaynak();
    const kusur = [];
    O.levels.forEach((L, b) => {
        for (let t = 1; t <= 100; t++) {
            tohum(b * 1000 + t);
            const p = O.plan(L), G = gezilen(p), ad = `bölüm ${b + 1} tohum ${t}: `;
            const say = {}, gerek = {};
            p.P.forEach((x) => { say[x.type] = (say[x.type] || 0) + 1; });
            p.B.forEach((x) => Object.entries(x.def.required).forEach(([k, n]) => { gerek[k] = (gerek[k] || 0) + n; }));
            if (p.B.length !== L.buildings || p.P.length !== L.pieceCount) kusur.push(`${ad}${p.B.length} bina, ${p.P.length} parça`);
            if (p.P.length > L.capacity) kusur.push(ad + 'çantaya sığmaz');
            Object.entries(gerek).forEach(([k, n]) => { if ((say[k] || 0) < n + 1) kusur.push(`${ad}${k} ${say[k]} < ${n + 1}`); });
            if (!G.dogusBos) kusur.push(ad + 'doğduğu yer kapalı');
            p.P.forEach((x) => { if (!G.yakin(x.x, x.z, 1.15)) kusur.push(`${ad}${x.type} parçasına varılmıyor (${x.x.toFixed(1)}, ${x.z.toFixed(1)})`); });
            p.P.forEach((x) => { if (p.B.some((y) => Math.abs(x.x - y.x) < y.def.w && Math.abs(x.z - y.z) < y.def.d)) kusur.push(ad + 'parça binanın içinde'); });
            p.B.forEach((x, i) => {
                if (!G.yakin(x.x, x.z, 3.9)) kusur.push(`${ad}${x.def.name} binasına varılmıyor`);
                if (Math.abs(x.x) - x.def.w < 1.7 || Math.abs(x.z) - x.def.d < 1.7) kusur.push(`${ad}${x.def.name} yolun üstünde`);
                if (Math.max(Math.abs(x.x) + x.def.w, Math.abs(x.z) + x.def.d) > L.worldSize / 2 - 0.5) kusur.push(`${ad}${x.def.name} çitin dışında`);
                p.B.slice(i + 1).forEach((y) => { if (Math.abs(x.x - y.x) < x.def.w + y.def.w + 0.8 && Math.abs(x.z - y.z) < x.def.d + y.def.d + 0.8) kusur.push(`${ad}${x.def.name} ile ${y.def.name} iç içe`); });
            });
        }
    });
    expect(kusur.slice(0, 12)).toEqual([]);
});

/** GLB'nin JSON bölümü */
const glb = (ad) => { const b = fs.readFileSync(path.join(ROOT, 'assets/models/lego-world', ad)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };

base('model ve resim dosyaları eksiksiz, three.js yerel, emoji ikon yok', () => {
    const kasaba = glb('kasaba.glb').nodes.map((n) => n.name), zip = glb('zip.glb');
    const { O, tohum } = kaynak();
    tohum(1);
    const p = O.plan(O.levels[8]);
    for (const b of p.B) expect(kasaba.filter((a) => a.startsWith(b.def.ad + '_')).length, b.def.ad + ' katmanları').toBeGreaterThanOrEqual(4);
    for (const ad of ['agac_a', 'agac_b', 'agac_c', 'cali', 'cicek_a', 'cicek_b', 'cicek_c', 'tas', 'lamba', 'cit', 'kaldirim', 'parca', 'iskele', 'bariyer', 'koni', 'kasa', 'park_cark', 'park_kabin']) expect(kasaba, ad).toContain(ad);
    expect(zip.animations.map((a) => a.name).sort()).toEqual(['dur', 'sevin', 'yuru']);

    const w = {};
    vm.runInNewContext(oku('js/gorsel/lego-world.js'), { window: w });
    const tek = Object.keys(w.OYUN_GORSEL['lego-world'].tek), js = oku('js/games/lego-world.js');
    for (const ad of tek) expect(fs.existsSync(path.join(ROOT, 'assets/images/oyun/lego-world', ad + '.webp')), ad).toBe(true);
    for (const ad of [...p.B.map((b) => 'b_' + b.def.ad), ...[...js.matchAll(/^\s{4}(\w+):\s+\{ color/gm)].map((m) => 'p_' + m[1]), 'canta', 'evcik', 'anahtar']) expect(fs.existsSync(path.join(ROOT, 'assets/images/oyun/lego-world', ad + '.webp')), ad).toBe(true);
    expect(tek.sort()).toEqual(['cim', 'yol']);

    const kayit = JSON.parse(oku('data/games.json')).games.find((g) => g.slug === 'lego-world');
    expect(kayit.files.js.filter((f) => /^https?:/.test(f))).toEqual([]);
    for (const f of kayit.files.js) expect(fs.existsSync(path.join(ROOT, f)), f).toBe(true);
    for (const f of ['js/games/lego-world.js', 'js/games/lego-world-sahne.js', 'css/lego-world.css']) expect(oku(f).split(/\r?\n/).findIndex((s) => EMOJI.test(s)) + 1, f + ' emoji içeren satır').toBe(0);
});

// ── TARAYICI ──
const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['lego-world']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (route) => route.abort());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /lego|gorsel|three|GLTF/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

const hazir = (page) => page.waitForFunction(() => typeof LegoWorld !== 'undefined' && LegoWorld.durum().hazir, null, { timeout: 45000 });
async function ac(page) {
    await page.goto('/?oyun=lego-world');
    await hazir(page);
}

/** Zıp'ı hedefe (x, z, yarıçap) yürütür: yol ızgarada bulunur, gerçek tuş olayları gönderilir. Varınca true; süre dolarsa false */
const yuru = (page, hedef, sure = 60000) => page.evaluate(({ hedef, sure }) => new Promise((bitir) => {
    const D = LegoWorld.durum(), A = 0.5, BOY = 0.42;
    const s = Math.max(...D.pieces.map((p) => Math.max(Math.abs(p.x), Math.abs(p.z)))) + 0.6;
    const bos = (x, z) => Math.abs(x) <= s && Math.abs(z) <= s && !D.buildings.some((b) => Math.abs(x - b.x) < b.def.w + BOY && Math.abs(z - b.z) < b.def.d + BOY) && !D.engeller.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + 0.07);
    const ad = (i, j) => i + ',' + j, bas = [Math.round(D.oyuncu.x / A), Math.round(D.oyuncu.z / A)];
    const once = new Map([[ad(...bas), null]]), sira = [bas];
    let son = null;
    for (let k = 0; k < sira.length && !son; k++) {
        const [i, j] = sira[k];
        if (Math.hypot(i * A - hedef.x, j * A - hedef.z) < hedef.r - 0.2) { son = [i, j]; break; }
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!once.has(ad(i + a, j + b)) && bos((i + a) * A, (j + b) * A)) { once.set(ad(i + a, j + b), [i, j]); sira.push([i + a, j + b]); }
    }
    if (!son) { bitir(false); return; }
    const yol = [];
    for (let n = son; n; n = once.get(ad(...n))) yol.unshift([n[0] * A, n[1] * A]);
    const basili = {}, tus = (k, v) => { if (!!basili[k] !== v) { basili[k] = v; document.dispatchEvent(new KeyboardEvent(v ? 'keydown' : 'keyup', { key: k, bubbles: true })); } };
    const bitis = performance.now() + sure, dur = (v) => { ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].forEach((k) => tus(k, false)); bitir(v); };
    const adim = () => {
        const o = D.oyuncu;
        while (yol.length > 1 && Math.hypot(yol[0][0] - o.x, yol[0][1] - o.z) < 0.34) yol.shift();
        if (Math.hypot(hedef.x - o.x, hedef.z - o.z) < hedef.r) { dur(true); return; }
        if (performance.now() > bitis) { dur(false); return; }
        const dx = yol[0][0] - o.x, dz = yol[0][1] - o.z;
        tus('ArrowRight', dx > 0.16); tus('ArrowLeft', dx < -0.16); tus('ArrowDown', dz > 0.16); tus('ArrowUp', dz < -0.16);
        requestAnimationFrame(adim);
    };
    adim();
}), { hedef, sure });

/** Gereken parçaları toplar, binaları tamir eder. Sonunda her bina ayakta */
async function kasabayiBitir(page, tamirEt) {
    const plan = await page.evaluate(() => { const D = LegoWorld.durum(); return { B: D.buildings.map((b) => ({ ad: b.def.name, x: b.x, z: b.z, gerek: b.def.required })), n: D.buildings.length, bolum: GameEngine.getCurrentLevel() }; });
    for (let i = 0; i < plan.n; i++) {
        const b = plan.B[i];
        for (;;) {   // bu bina için eksik olan en yakın parça
            const p = await page.evaluate((gerek) => { const D = LegoWorld.durum(); return D.pieces.filter((q) => !q.collected && (D.inventory[q.type] || 0) < (gerek[q.type] || 0)).map((q) => ({ x: q.x, z: q.z, u: Math.hypot(q.x - D.oyuncu.x, q.z - D.oyuncu.z) })).sort((a, c) => a.u - c.u)[0]; }, b.gerek);
            if (!p) break;
            expect(await yuru(page, { x: p.x, z: p.z, r: 1.1 }), `${b.ad}: parçaya yürür`).toBe(true);
            await page.waitForFunction(([x, z]) => LegoWorld.durum().pieces.some((q) => q.collected && q.x === x && q.z === z), [p.x, p.z]);
        }
        expect(await yuru(page, { x: b.x, z: b.z + 2.9, r: 0.95 }) || await yuru(page, { x: b.x, z: b.z, r: 3.6 }), b.ad + ' önüne yürür').toBe(true);
        await expect(page.locator('#lw-hint')).toContainText('tamir bekliyor');
        await tamirEt(b);
        await page.waitForFunction(([k, n]) => GameEngine.getCurrentLevel() !== n || LegoWorld.durum().buildings[k].repaired, [i, plan.bolum]);   // son binadan sonra oyun yeni bölüme geçmiş olabilir
    }
}

for (const [en, boy] of [[1280, 720], [360, 740], [844, 390]]) {
    test.describe(`${en}×${boy}`, () => {
        test.use({ viewport: { width: en, height: boy }, hasTouch: en !== 1280 });
        test('1. bölüm baştan sona: eksik parçada kart kapanır, okul kurulur, yıldız gelir', async ({ page }) => {
            test.setTimeout(150000);
            await ac(page);
            await expect(page.locator('.lw-hud-bag')).toHaveText(/0\s*\/12/);
            // Eksik parçayla: kart açılır, düğme kapalı; E kartı kapatır
            const okul = await page.evaluate(() => { const b = LegoWorld.durum().buildings[0]; return { x: b.x, z: b.z }; });
            expect(await yuru(page, { x: okul.x, z: okul.z, r: 3.7 })).toBe(true);
            await expect(page.locator('#lw-hint.lw-hint-show')).toContainText('Okul tamir bekliyor');
            await page.keyboard.press('e');
            const kart = page.locator('.lw-repair-card');
            await expect(kart.locator('h2')).toHaveText('Okul');
            const d = await kart.evaluate((k) => { const r = k.getBoundingClientRect(); return { sol: r.left, sag: innerWidth - r.right, ust: r.top, alt: innerHeight - r.bottom, dugme: [...k.querySelectorAll('.lw-btn')].map((b) => b.getBoundingClientRect().height) }; });
            expect(Math.min(d.sol, d.sag, d.ust, d.alt), 'kart ekranın içinde').toBeGreaterThanOrEqual(0);
            await expect.poll(() => kart.evaluate((k) => [...k.querySelectorAll('img')].every((i) => i.complete && i.naturalWidth > 0)), { message: 'karttaki resimler iner' }).toBe(true);
            expect(Math.min(...d.dugme), 'parmakla basılır').toBeGreaterThanOrEqual(40);
            if ((await page.locator('.lw-btn-repair').isDisabled())) await page.keyboard.press('e');
            else await page.locator('.lw-btn-close').click();
            await expect(kart).toHaveCount(0);

            // Bitince oyun kendiliğinden 2. bölüme geçer; yavaş makinede "1/1" bakılmadan kaybolur, o yüzden göstergenin gördüğü değerler yazılır
            await page.evaluate(() => {
                window.__bina = [];
                new MutationObserver(() => { const q = document.querySelector('.lw-hud-buildings'), t = q && q.textContent.replace(/\s/g, ''); if (t && !window.__bina.includes(t)) window.__bina.push(t); })
                    .observe(document.body, { childList: true, subtree: true, characterData: true });
            });
            await kasabayiBitir(page, async () => {
                if (en === 1280) { await page.keyboard.press('e'); await expect(page.locator('.lw-btn-repair')).toBeEnabled(); await page.keyboard.press('e'); }
                else { await page.locator('.lw-joy-action').tap(); await page.locator('.lw-btn-repair').tap(); }
            });
            await expect.poll(() => page.evaluate(() => window.__bina), { message: 'gösterge 1/1 oldu' }).toContain('1/1');
            await expect.poll(() => page.evaluate(() => GameEngine.getCurrentLevel()), { timeout: 20000, message: 'kendiliğinden 2. bölüme geçer' }).toBe(2);
            await hazir(page);
            expect(await page.evaluate(() => document.querySelectorAll('canvas').length && LegoWorld.durum().buildings.length)).toBe(2);
        });
    });
}

/** Oyunu verilen bölümde, tohumlu kasabayla yeniden kurar; bitince window.__yildiz */
const kur = (page, bolum, tohum) => page.evaluate(([n, t0]) => {
    const alan = LegoWorld.durum().sahne.tuval.parentElement, r = Math.random;
    let t = t0;
    Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
    LegoWorld.destroy();
    LegoWorld.init(alan, n, { onCorrect() { window.__dogru = (window.__dogru || 0) + 1; }, onWrong() {}, onComplete(y) { window.__yildiz = y; } });
    Math.random = r;
}, [bolum, tohum]);

test('9. bölüm: altı bina da kurulur, yıldız hesaplanır', async ({ page }) => {
    test.setTimeout(420000);
    await page.setViewportSize({ width: 640, height: 400 });
    await ac(page);
    await kur(page, 9, 77);
    await hazir(page);
    await kasabayiBitir(page, async () => { await page.keyboard.press(' '); await expect(page.locator('.lw-btn-repair')).toBeEnabled(); await page.keyboard.press(' '); });
    await page.waitForFunction(() => window.__yildiz !== undefined);
    expect(await page.evaluate(() => [window.__dogru, window.__yildiz >= 1 && window.__yildiz <= 3])).toEqual([6, true]);
});

test('ekran kartlı bilgisayardaki tam malzemeler ve bütün hafif kademeler hatasız çizilir', async ({ page }) => {
    test.setTimeout(150000);
    await page.addInitScript(() => { for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) { const f = C.prototype.getParameter; C.prototype.getParameter = function (k) { return k === 0x9246 ? 'Deneme Kartı' : f.call(this, k); }; } });
    await page.setViewportSize({ width: 400, height: 260 });
    await ac(page);
    const renk = await page.evaluate(() => {
        const { sahne, oyuncu } = LegoWorld.durum(), k = document.createElement('canvas'), x = k.getContext('2d', { willReadFrequently: true }), sonuc = [];
        k.width = k.height = 32;
        do {
            sahne.kare(0.016, oyuncu);
            x.drawImage(sahne.tuval, 0, 0, 32, 32);
            const d = x.getImageData(0, 0, 32, 32).data, r = new Set();
            for (let i = 0; i < d.length; i += 4) r.add([d[i] >> 4, d[i + 1] >> 4, d[i + 2] >> 4].join());
            sonuc.push(r.size);
        } while (sahne.hafiflet());
        return sonuc;
    });
    expect(renk.length, 'en az üç kademe').toBeGreaterThanOrEqual(3);
    expect(Math.min(...renk), 'her kademede sahne boyalı: ' + renk).toBeGreaterThan(20);
});

test('parçalar kendi renginde görünür', async ({ page }) => {
    await ac(page);
    const r = await page.evaluate(() => {
        const D = LegoWorld.durum(), k = document.createElement('canvas'), x = k.getContext('2d', { willReadFrequently: true }), t = D.sahne.tuval, sonuc = {};
        k.width = k.height = 9;
        for (const p of D.pieces) {
            if (!['red', 'blue'].includes(p.type) || sonuc[p.type]) continue;
            D.oyuncu.x = p.x; D.oyuncu.z = p.z + 2.4;
            for (let i = 0; i < 40; i++) D.sahne.kare(0.2, D.oyuncu);
            const y = D.sahne.ekran(p.x, 0.55, p.z), o = t.getBoundingClientRect(), b = t.width / o.width;
            x.drawImage(t, (y.x - o.left) * b - 4, (y.y - o.top) * b - 4, 9, 9, 0, 0, 9, 9);
            const d = x.getImageData(0, 0, 9, 9).data; let K = 0, M = 0;
            for (let i = 0; i < d.length; i += 4) { K += d[i]; M += d[i + 2]; }
            sonuc[p.type] = [Math.round(K / 81), Math.round(M / 81)];
        }
        return sonuc;
    });
    expect(r.red[0], 'kırmızı blok: ' + r.red).toBeGreaterThan(r.red[1] + 50);
    expect(r.blue[1], 'mavi blok: ' + r.blue).toBeGreaterThan(r.blue[0] + 50);
});

test.describe('dokunmatik', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    test('yön düğmesine basılı tutunca yürür, parmak kayınca çapraz gider, kalkınca durur', async ({ page }) => {
        await ac(page);
        const konum = () => page.evaluate(() => { const o = LegoWorld.durum().oyuncu; return [o.x, o.z]; });
        const dokun = (tur, dx, dy) => page.evaluate(([tur, dx, dy]) => {
            const p = document.querySelector('.lw-joystick'), r = p.getBoundingClientRect();
            const e = new Event(tur, { bubbles: true, cancelable: true });   // Safari'de Touch elle kurulamıyor
            Object.defineProperty(e, 'changedTouches', { value: [{ identifier: 5, clientX: r.left + r.width / 2 + dx * r.width * 0.36, clientY: r.top + r.height / 2 + dy * r.height * 0.36 }] });
            p.dispatchEvent(e);
        }, [tur, dx, dy]);
        await dokun('touchstart', 1, 0);
        await expect.poll(async () => (await konum())[0]).toBeGreaterThan(1);
        expect(Math.abs((await konum())[1])).toBeLessThan(0.7);
        await expect(page.locator('.lw-joy-btn[data-dir="right"]')).toHaveClass(/lw-basili/);
        const once = await konum();
        await dokun('touchmove', -0.8, 0.8);
        await expect.poll(async () => { const k = await konum(); return k[0] < once[0] - 0.6 && k[1] > once[1] + 0.4; }).toBe(true);
        await dokun('touchend', -0.8, 0.8);
        await page.waitForTimeout(150);
        const durdu = await konum();
        await page.waitForTimeout(400);
        expect(await konum()).toEqual(durdu);
        const tus = await page.locator('.lw-joy-btn').evaluateAll((d) => d.map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height, r.left, innerWidth - r.right, innerHeight - r.bottom]; }));
        for (const [w, h, ...pay] of tus) { expect(Math.min(w, h)).toBeGreaterThanOrEqual(44); expect(Math.min(...pay)).toBeGreaterThanOrEqual(0); }
    });
});

test('model inmezse kart çıkar, "Tekrar dene" kasabayı kurar', async ({ page }) => {
    let kes = true;
    await page.route(/kasaba(\.[0-9a-f]+)?\.glb/, (r) => (kes ? r.abort() : r.continue()));
    await page.goto('/?oyun=lego-world');
    const kart = page.locator('.lw-repair-card[role="alert"]');
    await expect(kart).toContainText('Kasaba yüklenemedi', { timeout: 20000 });
    kes = false;
    await kart.locator('button').click();
    await hazir(page);
    await expect(kart).toHaveCount(0);
});

test('çıkınca döngü, dinleyici ve WebGL bağlamı kalmaz; art arda kurulunca tek sahne olur', async ({ page }) => {
    test.setTimeout(120000);
    await ac(page);
    const r = await page.evaluate(async () => {
        const alan = LegoWorld.durum().sahne.tuval.parentElement, bekle = (ms) => new Promise((t) => setTimeout(t, ms)), cb = { onCorrect() {}, onWrong() {}, onComplete() {} };
        const kapanan = [];
        for (let i = 0; i < 4; i++) {
            const gl = LegoWorld.durum().sahne.tuval.getContext('webgl2') || LegoWorld.durum().sahne.tuval.getContext('webgl');
            LegoWorld.destroy();
            kapanan.push(gl.isContextLost());
            LegoWorld.init(alan, 1 + i, cb);
            if (i % 2) await new Promise((t) => { const f = () => (LegoWorld.durum().hazir ? t() : setTimeout(f, 30)); f(); });   // yarısı model beklenmeden kapatılır
        }
        const tuval = alan.querySelectorAll('canvas').length, hud = alan.querySelectorAll('.lw-hud').length;
        LegoWorld.destroy();
        let kare = 0;
        const raf = window.requestAnimationFrame;
        window.requestAnimationFrame = (f) => { if (/sahne\.kare/.test(String(f))) kare++; return raf.call(window, f); };
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
        window.dispatchEvent(new Event('resize'));
        await bekle(300);
        window.requestAnimationFrame = raf;
        return { kapanan, tuval, hud, kare, kalan: alan.children.length };
    });
    expect(r).toEqual({ kapanan: [true, true, true, true], tuval: 1, hud: 1, kare: 0, kalan: 0 });
});
