/* ============================================
   Çizim Kutusu — tarayıcı testleri: çocuğun gönderme penceresi ve yöneticinin çizim ekranı
   --------------------------------------------
   Canlı Firebase'e HİÇ dokunulmaz (tests/helpers/tuval-kutu-sahte.js): veritabanı test sürecindedir ve
   database.rules.json'u gerçekten uygular. Yönetici girişi sahte `auth` ile; gerçek şifre yok.
   Pencere, Tuval oyunundan bağımsız sınanır: hub açılır, üç dosya sayfaya eklenir, TuvalGonder.sor çağrılır.
   Çalıştırma: npx playwright test tests/tuval-kutu.spec.js   (kurallar: node tests/tuval-kutu-motor.mjs)
   ============================================ */
'use strict';

/* global TuvalGonder, db, firebase, TuvalVeri */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');
const { KuralliVeritabani } = require('./helpers/kural-veritabani');
const { sahteKur, KOK } = require('./helpers/tuval-kutu-sahte');
const M = require('../js/games/tuval-motor.js');
const CP = require('../js/cizim-parca.js');

const GUN = 24 * 60 * 60 * 1000;
const EKRANLAR = [[1366, 768], [1280, 720], [390, 780], [360, 640], [320, 568], [844, 390], [568, 320]];
const CSP = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8')).headers[0].headers.find((h) => /^Content-Security/.test(h.key)).value;

// ── Örnek çizimler ──
/** 32 × 32: gökyüzü zemin üstünde (8,8)-(19,15) kırmızı dikdörtgen, içinde gökyüzü renginde (10,10) deliği */
function cizim(renk = '#e8332c', kare = 1, n = 32) {
    const b = M.yeni(n), T = M.ac(b);
    T.vurus('dortgen', { renk: M.renk('#87ceeb'), boy: 1, ayna: 0, dolu: true }, 0, 0).bitir();
    const boya = (d, x0, y0, x1, y1, r) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) d[y * n + x] = M.renk(r); };
    const kareler = Array.from({ length: kare }, (_, i) => { const k = [0, 1, 2].map(() => new Uint32Array(n * n)); boya(k[0], 0, 0, n - 1, n - 1, '#87ceeb'); boya(k[0], 8 + i, 8, 19 + i, 15, renk); boya(k[0], 10, 10, 10, 10, '#87ceeb'); return k; });
    return M.duzYaz({ n, kareler, goz: [1, 1, 1], hiz: 1 });
}
const renk = (i) => '#' + (0x100000 + i * 4099).toString(16).slice(-6);

// ── Kurulum ──
const test = base.extend({
    vt: async ({}, use) => { await use(new KuralliVeritabani()); },
    /** ac('uye') → { page, S }: o kimlikle açılmış ayrı tarayıcı bağlamı; bitince konsol temiz ve istekler yalnız sahteye gitmiş olmalı */
    ac: async ({ browser, vt }, use) => {
        const acik = [];
        await use(async (kimlik, ayar = {}) => {
            const c = await browser.newContext({ acceptDownloads: true, ...ayar.baglam });
            await seedGuest(c, ['tuval']);
            const S = await sahteKur(c, { vt, kimlik, ...ayar });
            const page = await c.newPage(), hata = [];
            page.on('pageerror', (e) => hata.push(e.stack || String(e)));
            page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED|due to access control checks/.test(m.text())) hata.push(m.text()); });
            acik.push({ c, hata });
            return { page, S, c };
        });
        for (const { c, hata } of acik) { expect.soft(hata, 'konsol temiz olmalı').toEqual([]); await c.close(); }
    },
});

async function hubAc(page) {
    await page.goto('/');
    await expect(page.locator('#hub')).toBeVisible();
    await page.addStyleTag({ url: '/css/tuval-gonder.css' });
    for (const d of ['tuval-veri', 'tuval-motor', 'tuval-gonder']) await page.addScriptTag({ url: `/js/games/${d}.js` });
}
const sor = (page, kayit) => page.evaluate((k) => { window.__sonuc = null; TuvalGonder.sor({ kap: document.body, kayit: k, onizleme: null }).then((s) => { window.__sonuc = s; }); }, kayit);
const sonuc = (page) => expect.poll(() => page.evaluate(() => window.__sonuc));
const pencere = (page) => page.locator('.tg-pencere');
const bas = (page, ad) => pencere(page).getByRole('button', { name: ad, exact: true }).click();
/** Tekrar turları için: imleci oynatmadan tıklar. Ekran kartsız WebKit'te gerçek tıklama ~1 sn sürer, 10 tur süreyi aşardı */
const hizliBas = (page, ad) => pencere(page).getByRole('button', { name: ad, exact: true }).dispatchEvent('click');
const yazilan = (S) => S.istekler.filter((i) => /cizimler/.test(i.adres));

// ═══════════════════════════════ Çocuk ═══════════════════════════════
test.describe('Gönderme penceresi', () => {
    test('Gönder: tek istek, yalnız kareler ve boy gider; hesabı açık çocuğun kimliği hiçbir yerde yok; aynı resim ikinci kez gitmez', async ({ ac, vt }) => {
        const { page, S } = await ac('uye');
        await hubAc(page);
        const kayit = cizim();
        await sor(page, { ...kayit, ad: 'Ayşe Yılmaz', uid: 'uye-1', cihaz: 'abc' });
        await expect(pencere(page).getByRole('heading')).toHaveText('Resmini Bilnet\'e göndereyim mi?');
        await expect(pencere(page)).toContainText('Bilnet\'teki görevliler bakacak. Beğenilen parçalar buradaki hazır resimlere eklenebilir.');
        await expect(pencere(page)).toContainText('Resme adını yazma.');
        expect(yazilan(S), 'sormadan bir şey gitmemeli').toHaveLength(0);
        await bas(page, 'Gönder');
        await expect(pencere(page).getByRole('heading')).toHaveText('Resmin gitti!');
        await bas(page, 'Tamam');
        await sonuc(page).toBe('gonderildi');

        const [i, ...fazla] = yazilan(S);
        expect(fazla).toHaveLength(0);
        expect([i.yontem, i.adres]).toEqual(['POST', KOK + 'cizimler.json']);
        expect(JSON.parse(i.govde)).toEqual({ ...kayit, t: { '.sv': 'timestamp' } });
        expect(Object.keys(i.baslik).filter((b) => /^(authorization|cookie|referer|x-)/i.test(b)), 'kimlik taşıyan başlık').toEqual([]);
        expect(JSON.stringify(i)).not.toMatch(/uye-1|Ay\u015fe|example\.com|abc/);
        const [id, o] = Object.entries(vt.al('cizimler'))[0];
        expect(Object.keys(o).sort()).toEqual(['boy', 'en', 'hiz', 'k', 'p', 't', 'v']);
        expect(id).toMatch(/^-[\w-]{19}$/);
        expect(Math.abs(o.t - Date.now())).toBeLessThan(60000);

        // Cihazda kalan yalnız gün, sayı ve özet
        const defter = await page.evaluate(() => JSON.parse(localStorage.getItem('tuval_gonderilen')));
        expect(Object.keys(defter).sort()).toEqual(['g', 'n', 'o']);
        expect([defter.n, defter.o.length]).toEqual([1, 1]);
        await sor(page, kayit);
        await expect(pencere(page).getByRole('heading')).toHaveText('Bu resmi zaten gönderdin');
        await bas(page, 'Tamam');
        await sonuc(page).toBe('sinir');
        expect(yazilan(S)).toHaveLength(1);
        await expect(pencere(page)).toHaveCount(0);
    });

    test('Bende kalsın, Esc ve pencerenin dışı: hiçbir şey gitmez, hiçbir şey yazılmaz; Enter\'a basan yanlışlıkla göndermez', async ({ ac, vt }) => {
        const { page, S } = await ac(null);
        await hubAc(page);
        for (const kapat of [() => bas(page, 'Bende kalsın'), () => page.keyboard.press('Escape'), () => page.mouse.click(5, 5)]) {
            await sor(page, cizim());
            await expect(pencere(page).getByRole('heading')).toBeFocused();
            await page.keyboard.press('Enter');
            await page.keyboard.press('Space');
            await expect(pencere(page)).toHaveAttribute('data-ekran', 'soru');
            await kapat();
            await sonuc(page).toBe('vazgecti');
            await expect(pencere(page)).toHaveCount(0);
        }
        expect(yazilan(S)).toHaveLength(0);
        expect(vt.al('cizimler')).toBe(null);
        expect(await page.evaluate(() => localStorage.getItem('tuval_gonderilen'))).toBe(null);
        // İki düğme eşit: aynı boy, aynı renk
        await sor(page, cizim());
        const [a, b] = await pencere(page).locator('.tg-dugme').evaluateAll((L) => L.map((d) => { const r = d.getBoundingClientRect(), s = getComputedStyle(d); return [Math.round(r.width), Math.round(r.height), s.backgroundColor, s.color, s.borderColor, s.fontSize].join(); }));
        expect(a).toBe(b);
        await page.evaluate(() => TuvalGonder.kapat());
        await sonuc(page).toBe('vazgecti');
    });

    test('klavye: oklarla düğmeye gidilir, Enter gönderir; tuşlar arkadaki oyuna sızmaz', async ({ ac, vt }) => {
        const { page } = await ac(null);
        await hubAc(page);
        await page.evaluate(() => { window.__sizan = []; for (const t of ['keydown', 'pointerdown', 'pointermove']) document.addEventListener(t, (e) => window.__sizan.push(t + (e.key || ''))); });
        await sor(page, cizim());
        await page.keyboard.press('ArrowRight');
        await expect(pencere(page).getByRole('button', { name: 'Bende kalsın' })).toBeFocused();
        await page.keyboard.press('ArrowRight');
        await expect(pencere(page).getByRole('button', { name: 'Gönder', exact: true })).toBeFocused();
        await page.keyboard.press('b');
        await page.keyboard.press('Enter');
        await expect(pencere(page).getByRole('heading')).toHaveText('Resmin gitti!');
        await expect(pencere(page).getByRole('heading')).toBeFocused();
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        await sonuc(page).toBe('gonderildi');
        expect(await page.evaluate(() => window.__sizan)).toEqual([]);
        expect(Object.keys(vt.al('cizimler'))).toHaveLength(1);
    });

    test('boş, düz boyalı ya da bozuk kayıt gitmez', async ({ ac, vt }) => {
        const { page, S } = await ac(null);
        await hubAc(page);
        const n = 32, az = (say, zemin) => { const d = new Uint32Array(n * n).fill(zemin ? M.renk(zemin) : 0); for (let i = 0; i < say; i++) d[i * 7] = M.renk('#e8332c'); return M.duzYaz({ n, kareler: [[d, new Uint32Array(n * n), new Uint32Array(n * n)]], goz: [1, 1, 1], hiz: 1 }); };
        for (const k of [az(0), az(30), az(0, '#87ceeb'), az(30, '#ffffff')]) {
            await sor(page, k);
            await expect(pencere(page).getByRole('heading')).toHaveText('Bu sayfa neredeyse boş');
            await bas(page, 'Tamam');
            await sonuc(page).toBe('vazgecti');
        }
        expect(await page.evaluate((k) => TuvalGonder.uygun(k), az(31)), '%3 boyalı yeter').toBe('tamam');
        for (const k of [null, {}, 'x', { ...cizim(), k: '1.0' }]) {
            await sor(page, k);
            await expect(pencere(page).getByRole('heading')).toHaveText('Şu an gönderemedim');
            await hizliBas(page, 'Tamam');
            await sonuc(page).toBe('hata');
        }
        expect(yazilan(S)).toHaveLength(0);
        expect(vt.al('cizimler')).toBe(null);
    });

    test('günde en çok 10; ertesi gün yeniden açılır, eski resim hatırlanır, bozuk defter kilitlemez', async ({ ac, vt }) => {
        const { page, S } = await ac(null);
        await hubAc(page);
        for (let i = 0; i < 10; i++) {
            await sor(page, cizim(renk(i)));
            await hizliBas(page, 'Gönder');
            await hizliBas(page, 'Tamam');
            await sonuc(page).toBe('gonderildi');
        }
        await sor(page, cizim(renk(10)));
        await expect(pencere(page).getByRole('heading')).toHaveText('Bugünlük bu kadar');
        await bas(page, 'Tamam');
        await sonuc(page).toBe('sinir');
        expect(Object.keys(vt.al('cizimler'))).toHaveLength(10);
        expect(yazilan(S)).toHaveLength(10);
        await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('tuval_gonderilen')); o.g = '2026-1-1'; localStorage.setItem('tuval_gonderilen', JSON.stringify(o)); });
        expect(await page.evaluate((k) => TuvalGonder.uygun(k), cizim(renk(10)))).toBe('tamam');
        expect(await page.evaluate((k) => TuvalGonder.uygun(k), cizim(renk(3))), 'eski resim ertesi gün de hatırlanır').toBe('ayni');
        await page.evaluate(() => localStorage.setItem('tuval_gonderilen', '{bozuk'));
        expect(await page.evaluate((k) => TuvalGonder.uygun(k), cizim(renk(12))), 'depo bozulsa da bu sayfanın sayımı durur').toBe('sinir');
        await hubAc(page);
        expect(await page.evaluate((k) => TuvalGonder.uygun(k), cizim(renk(12))), 'bozuk defter pencereyi kilitlemez').toBe('tamam');
        expect(yazilan(S)).toHaveLength(10);
    });

    test('ağ: yavaşsa 10 saniyede vazgeçer ve istek kesilir, Tekrar dene çalışır; engelleyen okul sayfası ve reddeden kural "gitti" sayılmaz', async ({ ac, vt }) => {
        const { page, S } = await ac(null);
        await page.clock.install();
        await hubAc(page);
        const dusen = [];
        page.on('requestfailed', (q) => { if (/cizimler/.test(q.url())) dusen.push(q.url()); });
        S.askida = true;
        await sor(page, cizim());
        await bas(page, 'Gönder');
        await expect(pencere(page).getByRole('heading')).toHaveText('Gönderiyorum…');
        await page.clock.fastForward(9000);
        await expect(pencere(page)).toHaveAttribute('data-ekran', 'gidiyor');
        await page.clock.fastForward(1100);
        await expect(pencere(page).getByRole('heading')).toHaveText('Şu an gönderemedim');
        await expect(pencere(page)).toContainText('Resmin sende duruyor.');
        await expect.poll(() => dusen.length, { message: 'istek gerçekten kesilmeli' }).toBe(1);
        expect(await page.evaluate(() => localStorage.getItem('tuval_gonderilen')), 'gitmeyen resim sayılmaz').toBe(null);

        S.askida = false; S.govde = '<html>Bu site engellendi</html>';
        await bas(page, 'Tekrar dene');
        await expect(pencere(page)).toHaveAttribute('data-ekran', 'hata');
        S.govde = null; S.agKes = true;
        await bas(page, 'Tekrar dene');
        await expect(pencere(page)).toHaveAttribute('data-ekran', 'hata');
        S.agKes = false;
        const kural = vt.kurallar;
        vt.kurallar = { ...kural, cizimler: undefined };                 // kural henüz yüklenmemiş canlı veritabanı
        await bas(page, 'Tekrar dene');
        await expect(pencere(page)).toHaveAttribute('data-ekran', 'hata');
        expect(vt.al('cizimler')).toBe(null);
        vt.kurallar = kural;
        await bas(page, 'Tekrar dene');
        await expect(pencere(page)).toHaveAttribute('data-ekran', 'gitti');
        await bas(page, 'Tamam');
        await sonuc(page).toBe('gonderildi');

        // Giderken vazgeçmek de isteği keser
        S.askida = true;
        await sor(page, cizim('#2b7de0'));
        await bas(page, 'Gönder');
        await bas(page, 'Vazgeç');
        await sonuc(page).toBe('vazgecti');
        await expect.poll(() => dusen.length).toBeGreaterThanOrEqual(2);
        expect(Object.keys(vt.al('cizimler'))).toHaveLength(1);
    });

    test('hazir(): çevrimdışıyken, Firebase yokken ve adresi olmayan sahte veritabanında false; hiç istek çıkmaz', async ({ ac, browser }) => {
        const { page, S, c } = await ac(null);
        await hubAc(page);
        expect(await page.evaluate(() => TuvalGonder.hazir())).toBe(true);
        await c.setOffline(true);
        expect(await page.evaluate(() => TuvalGonder.hazir())).toBe(false);
        await sor(page, cizim());
        await expect(pencere(page).getByRole('heading')).toHaveText('Şu an gönderemedim');
        await bas(page, 'Bende kalsın');
        await sonuc(page).toBe('hata');
        await c.setOffline(false);
        await page.evaluate(() => { window.FIREBASE_OK = false; });
        expect(await page.evaluate(() => TuvalGonder.hazir())).toBe(false);
        expect(yazilan(S)).toHaveLength(0);

        const c2 = await browser.newContext(), giden = [];
        await seedGuest(c2, ['tuval']);
        await c2.route(/gstatic\.com|firebasedatabase\.app|googleapis\.com/, (r) => { if (!/gstatic/.test(r.request().url())) giden.push(r.request().url()); return r.abort(); });
        await c2.addInitScript(fakeFirebaseScript());
        const p2 = await c2.newPage();
        await hubAc(p2);
        expect(await p2.evaluate(() => [window.FIREBASE_OK, TuvalGonder.hazir()])).toEqual([true, false]);
        expect(giden).toEqual([]);
        await c2.close();
    });

    test('özellik kapalıyken (tuval-veri.js GONDERME_ACIK) düğme çıkmaz, zorla çağrılsa da istek gitmez', async ({ ac }) => {
        const { page, S } = await ac(null, { acik: false });
        await hubAc(page);
        const acik = await page.evaluate(() => TuvalVeri.GONDERME_ACIK);
        expect(await page.evaluate(() => TuvalGonder.hazir())).toBe(acik);       // sitedeki ayar neyse o
        await page.evaluate(() => { TuvalVeri.GONDERME_ACIK = false; });
        expect(await page.evaluate(() => TuvalGonder.hazir())).toBe(false);
        await sor(page, cizim());
        await expect(pencere(page).getByRole('heading')).toHaveText('Şu an gönderemedim');
        await bas(page, 'Bende kalsın');
        await sonuc(page).toBe('hata');
        expect(yazilan(S)).toHaveLength(0);
    });

    test('önizleme giden kaydın kendisidir; bütün ekran boylarında pencere kaydırmadan sığar, düğmeler 44 pikselden küçük değil', async ({ ac }) => {
        const { page } = await ac(null);
        await hubAc(page);
        for (const [w, h] of EKRANLAR) {
            await page.setViewportSize({ width: w, height: h });
            await sor(page, cizim());
            await expect(pencere(page)).toBeVisible();
            const o = await pencere(page).evaluate((d) => {
                const k = d.querySelector('.tg-kart').getBoundingClientRect(), t = d.querySelector('canvas'), c = t.getContext('2d'), r = t.getBoundingClientRect();
                return { kart: [k.left, k.top, k.right, k.bottom], kayar: d.scrollHeight > d.clientHeight + 1 || d.scrollWidth > d.clientWidth + 1, dugme: [...d.querySelectorAll('.tg-dugme')].map((b) => { const q = b.getBoundingClientRect(); return [q.width, q.height, b.scrollWidth > b.clientWidth + 1]; }), kare: [t.width, t.height, r.width], renk: [[8, 8], [10, 10], [0, 0]].map(([x, y]) => [...c.getImageData(x, y, 1, 1).data].join()) };
            });
            const nerede = `${w} × ${h}`;
            expect.soft(o.kayar, nerede + ' kaydırma').toBe(false);
            expect.soft(o.kart[0] >= 0 && o.kart[1] >= 0 && o.kart[2] <= w && o.kart[3] <= h, nerede + ' kart taştı: ' + o.kart).toBe(true);
            for (const [en, boy, tasan] of o.dugme) { expect.soft(Math.min(en, boy), nerede + ' düğme boyu').toBeGreaterThanOrEqual(44); expect.soft(tasan, nerede + ' düğme yazısı taştı').toBe(false); }
            expect.soft(o.kare[2], nerede + ' resim çok küçük').toBeGreaterThan(80);
            expect.soft([o.kare[0], o.kare[1]]).toEqual([32, 32]);
            expect.soft(o.renk).toEqual(['232,51,44,255', '135,206,235,255', '135,206,235,255']);
            await bas(page, 'Bende kalsın');
            await sonuc(page).toBe('vazgecti');
        }
    });
});

// ═══════════════════════════════ Yönetici ═══════════════════════════════
const kart = (page) => page.locator('#ciz-izgara .ciz-kart');
const buyuk = (page) => page.locator('.ciz-pencere');
async function panelAc(page, csp = true) {
    if (csp) await page.route('**/admin.html', async (r) => { const y = await r.fetch(); await r.fulfill({ response: y, headers: { ...y.headers(), 'content-security-policy': CSP } }); });   // canlıda yalnız rapor kipinde; burada zorunlu
    await page.goto('/admin.html');
}
/** n çizim koyar; i büyüdükçe yeni. Kimlikleri döndürür */
function koy(vt, n, ek = {}, yas = 0) {
    const L = [];
    for (let i = 0; i < n; i++) { const id = vt.anahtar(); vt.koy('cizimler/' + id, { ...cizim(renk(i), ek.kare || 1), t: Date.now() - yas - (n - i) * 60000, ...(ek.d ? { d: ek.d } : {}) }); L.push(id); }
    return L;
}
async function surukle(page, tuval, n, [x0, y0], [x1, y1], boy = n) {
    const k = await tuval.boundingBox(), q = (x, y) => [k.x + (x + 0.5) * k.width / n, k.y + (y + 0.5) * k.height / boy];
    await page.mouse.move(...q(x0, y0));
    await page.mouse.down();
    await page.mouse.move(...q((x0 + x1) / 2, (y0 + y1) / 2), { steps: 3 });
    await page.mouse.move(...q(x1, y1), { steps: 3 });
    await page.mouse.up();
}
/** Yalnız bu testin PNG'leri için küçük çözücü: { en, boy, al(x, y) → 'r,g,b,a' } */
function pngOku(b) {
    const en = b.readUInt32BE(16), boy = b.readUInt32BE(20), tip = b[25], kat = tip === 6 ? 4 : 3, p = [];
    for (let o = 8; o < b.length;) { const u = b.readUInt32BE(o); if (b.toString('latin1', o + 4, o + 8) === 'IDAT') p.push(b.subarray(o + 8, o + 8 + u)); o += 12 + u; }
    const h = zlib.inflateSync(Buffer.concat(p)), s = en * kat, d = Buffer.alloc(s * boy);
    for (let y = 0; y < boy; y++) {
        const f = h[y * (s + 1)];
        for (let x = 0; x < s; x++) {
            const a = x >= kat ? d[y * s + x - kat] : 0, u = y ? d[(y - 1) * s + x] : 0, c = x >= kat && y ? d[(y - 1) * s + x - kat] : 0, t = a + u - c, A = Math.abs(t - a), U = Math.abs(t - u), C = Math.abs(t - c);
            d[y * s + x] = h[y * (s + 1) + 1 + x] + [0, a, u, (a + u) >> 1, A <= U && A <= C ? a : U <= C ? u : c][f];
        }
    }
    return { en, boy, al: (x, y) => { const i = y * s + x * kat; return [d[i], d[i + 1], d[i + 2], kat === 4 ? d[i + 3] : 255].join(); } };
}

test.describe('Yönetici: Çocukların Çizimleri', () => {
    test('uçtan uca: çocuğun gönderdiği resim yöneticinin listesinde en üstte açılır; başka çocuk göremez', async ({ ac, vt }) => {
        koy(vt, 2);
        const cocuk = await ac(null), kayit = cizim('#8a46d6', 3);
        await hubAc(cocuk.page);
        await sor(cocuk.page, kayit);
        await bas(cocuk.page, 'Gönder');
        await expect(pencere(cocuk.page)).toHaveAttribute('data-ekran', 'gitti');
        const { page } = await ac('yonetici');
        await panelAc(page);
        await expect(kart(page)).toHaveCount(3);
        await expect(kart(page).first()).toContainText('3 kare');
        await kart(page).first().click();
        await expect(buyuk(page)).toContainText('32 × 32 kare, 3 karelik canlandırma');
        await expect(buyuk(page).locator('.ciz-kare'), 'yönetici her kareyi görmeli').toHaveCount(3);
        const oku = (p) => p.evaluate(() => db.ref('cizimler').once('value').then(() => 'okudu', (e) => e.code));
        expect(await oku(page)).toBe('okudu');
        expect(await oku(cocuk.page)).toBe('PERMISSION_DENIED');
        expect(await oku((await ac('uye').then(async (u) => { await u.page.goto('/'); return u; })).page)).toBe('PERMISSION_DENIED');
    });

    test('yönetici olmayan: panel açılmaz, çizimler istenmez; çıkış yapınca ekranda çizim kalmaz', async ({ ac, vt }) => {
        koy(vt, 3);
        for (const kim of [null, 'uye']) {
            const { page, S } = await ac(kim);
            await panelAc(page);
            await expect(page.locator('#login-view')).toBeVisible();
            await expect(page.locator('#panel-view')).toBeHidden();
            await page.waitForTimeout(300);
            expect(S.islemler).toEqual([]);
            await expect(kart(page)).toHaveCount(0);
        }
        const { page } = await ac('yonetici');
        await panelAc(page);
        await kart(page).first().click();
        await expect(buyuk(page)).toBeVisible();
        await page.evaluate(() => firebase.auth().signOut());
        await expect(buyuk(page)).toBeHidden();
        await expect(page.locator('#login-view')).toBeVisible();
        await expect(kart(page)).toHaveCount(0);
        await expect(page.locator('.parca')).toHaveCount(0);
    });

    test('liste: yeni üstte, 30\'ar gelir; beğenilen ayrılır; silmek onay ister; görünenler topluca silinir', async ({ ac, vt }) => {
        const L = koy(vt, 65), { page, S } = await ac('yonetici');
        await panelAc(page);
        await expect(kart(page)).toHaveCount(30);
        await expect(page.locator('#ciz-durum')).toHaveText('Toplam 65 çizim, 30 tanesi gösteriliyor.');
        const kimler = () => kart(page).evaluateAll((k) => k.map((b) => b.dataset.id));
        expect(await kimler()).toEqual(L.slice(35).reverse());
        await page.locator('#ciz-daha').click();
        await expect(kart(page)).toHaveCount(60);
        await page.locator('#ciz-daha').click();
        await expect(kart(page)).toHaveCount(65);
        await expect(page.locator('#ciz-daha')).toBeHidden();
        expect(vt.dizinsiz, 'sıralanan her alan .indexOn\'da olmalı').toEqual([]);

        // Beğen, sıradakine geç, beğeniyi kaldır
        await kart(page).first().click();
        await buyuk(page).getByRole('button', { name: 'Beğen', exact: true }).click();
        await expect(buyuk(page).getByRole('button', { name: 'Beğeniyi kaldır' })).toBeVisible();
        await expect(buyuk(page).locator('.toast')).toHaveText('Beğenilenlere eklendi.');
        expect(vt.al('cizimler/' + L[64] + '/d')).toBe('b');
        await buyuk(page).getByRole('button', { name: 'Sonraki' }).click();
        await expect(buyuk(page)).toHaveAttribute('data-id', L[63]);
        await buyuk(page).getByRole('button', { name: 'Beğen', exact: true }).click();
        await expect.poll(() => vt.al('cizimler/' + L[63] + '/d')).toBe('b');
        await buyuk(page).getByRole('button', { name: 'Kapat' }).click();
        await expect(page.locator('#ciz-yeni')).toHaveText('Yeni (63)');
        await page.locator('#ciz-begenilen').click();
        expect(await kimler()).toEqual([L[64], L[63]]);
        await expect(page.locator('#ciz-toplu'), 'beğenilenler topluca silinemez').toBeHidden();
        await kart(page).last().click();
        await buyuk(page).getByRole('button', { name: 'Beğeniyi kaldır' }).click();
        await expect(page.locator('#ciz-begenilen')).toHaveText('Beğenilen (1)');
        expect(vt.al('cizimler/' + L[63] + '/d')).toBe(null);
        await buyuk(page).getByRole('button', { name: 'Kapat' }).click();

        // Silme: vazgeçilirse durur
        await page.locator('#ciz-yeni').click();
        const sorulan = [];
        let kabul = false;
        page.on('dialog', (d) => { sorulan.push(d.message()); return kabul ? d.accept() : d.dismiss(); });
        await kart(page).first().click();
        await buyuk(page).getByRole('button', { name: 'Sil', exact: true }).click();
        await expect.poll(() => sorulan.length).toBe(1);
        expect(sorulan[0]).toContain('Geri alınamaz');
        expect(vt.al('cizimler/' + L[63])).not.toBe(null);
        kabul = true;
        await buyuk(page).getByRole('button', { name: 'Sil', exact: true }).click();
        await expect(buyuk(page)).toHaveAttribute('data-id', L[62]);
        expect(vt.al('cizimler/' + L[63])).toBe(null);
        await buyuk(page).getByRole('button', { name: 'Kapat' }).click();
        await page.locator('#ciz-yenile').click();
        await expect(page.locator('#ciz-durum')).toHaveText('Toplam 63 çizim, 30 tanesi gösteriliyor.');
        await page.locator('#ciz-toplu').click();
        await expect(page.locator('#ciz-durum')).toHaveText('Toplam 33 çizim, 30 tanesi gösteriliyor.');
        expect(sorulan.at(-1)).toBe('Ekranda görünen 30 yeni çizim silinecek. Geri alınamaz. Emin misiniz?');
        expect(Object.keys(vt.al('cizimler')).sort()).toEqual([...L.slice(0, 33), L[64]].sort());
        expect(S.islemler.filter((i) => i.islem === 'yaz' && !/^cizimler\/-[\w-]{19}(\/d)?$/.test(i.yol))).toEqual([]);
    });

    test('300\'den çok çizim: sayı "+" ile yazılır, devamı istenince iner, hiçbiri atlanmaz ya da yinelenmez', async ({ ac, vt }) => {
        koy(vt, 20, { d: 'b' }, GUN);
        const L = koy(vt, 330), { page } = await ac('yonetici');
        await panelAc(page);
        await expect(page.locator('#ciz-yeni')).toHaveText('Yeni (301+)');
        await expect(page.locator('#ciz-begenilen')).toHaveText('Beğenilen (20)');
        for (let i = 0; i < 10; i++) await page.locator('#ciz-daha').click();
        await expect(kart(page)).toHaveCount(330);
        await expect(page.locator('#ciz-yeni')).toHaveText('Yeni (330)');
        expect(await kart(page).evaluateAll((k) => k.map((b) => b.dataset.id))).toEqual(L.slice().reverse());
    });

    test('1 yıllık temizlik: eski ve beğenilmemiş çizimler silinir ve kaç tane olduğu yazar; saat sunucununkidir', async ({ ac, vt }) => {
        const eski = koy(vt, 130, {}, 366 * GUN), begeni = koy(vt, 120, { d: 'b' }, 367 * GUN), sinirda = koy(vt, 2, {}, 364 * GUN), yeni = koy(vt, 2);
        // Cihaz saati 2 yıl ileri: sunucu saatiyle bakılmazsa yeniler de silinirdi
        const yanlis = await ac('yonetici', { kayma: -2 * 365 * GUN });
        await yanlis.page.clock.install({ time: Date.now() + 2 * 365 * GUN });
        await panelAc(yanlis.page);
        await expect(yanlis.page.locator('#ciz-temizlik')).toHaveText('1 yıldan eski 130 çizim silindi.');
        expect(Object.keys(vt.al('cizimler')).sort()).toEqual([...begeni, ...sinirda, ...yeni].sort());
        expect(eski.some((id) => vt.al('cizimler/' + id))).toBe(false);
        const { page } = await ac('yonetici');
        await panelAc(page);
        await expect(kart(page)).toHaveCount(4);
        await expect(page.locator('#ciz-temizlik')).toBeEmpty();
    });

    test('sunucu saati okunamazsa hiçbir şey silinmez', async ({ ac, vt }) => {
        koy(vt, 3, {}, 400 * GUN);
        const { page, c } = await ac('yonetici');
        await c.addInitScript(() => { const D = window.firebase.database; window.firebase.database = Object.assign(() => { const d = D(); return { ref: (p) => (p === '.info/serverTimeOffset' ? { once: () => Promise.resolve({ val: () => null }) } : d.ref(p)) }; }, { ServerValue: D.ServerValue }); });
        await panelAc(page);
        await expect(kart(page)).toHaveCount(3);
        expect(Object.keys(vt.al('cizimler'))).toHaveLength(3);
    });

    test('parça seç: dikdörtgen kareye oturur, dışındaki renk ve elle seçilen kare silinir; parça eklenir, dosyaya iner, silinir', async ({ ac, vt }) => {
        const [id] = koy(vt, 1), { page } = await ac('yonetici');
        await panelAc(page);
        await kart(page).first().click();
        const P = buyuk(page), dik = () => P.locator('[data-dik]').evaluateAll((L) => L.map((g) => +g.value));
        await expect(P.getByRole('button', { name: 'Parçalara ekle' }), 'seçim yokken form kapalı').toBeHidden();
        await surukle(page, P.locator('.ciz-buyuk'), 32, [21, 17], [6, 7]);        // sağ alttan sol üste de çizilebilir
        expect(await dik()).toEqual([6, 7, 16, 11]);
        const kutu = await P.locator('.ciz-kutu').evaluate((k) => { const a = k.getBoundingClientRect(), b = k.parentElement.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.width, a.height].map((v) => Math.round(v / b.width * 32 * 100) / 100); });
        kutu.forEach((v, i) => expect(v).toBeCloseTo([6, 7, 16, 11][i], 1));
        // Kâğıdın dışına taşan sürükleme kâğıtta kalır
        await surukle(page, P.locator('.ciz-buyuk'), 32, [28, 28], [40, 40]);
        expect(await dik()).toEqual([28, 28, 4, 4]);
        // Sayıyla da seçilir
        for (const [a, v] of [['x', 6], ['y', 7], ['en', 16], ['boy', 11]]) await P.locator(`[data-dik="${a}"]`).fill(String(v));
        const dolu = () => P.locator('.ciz-parca-tuval').evaluate((t) => { const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return [t.width, t.height, n]; });
        expect(await dolu()).toEqual([16, 11, 176]);
        await P.getByRole('button', { name: 'Dışındaki rengi sil' }).click();
        expect(await dolu(), '12 × 8 dikdörtgen, içindeki delik dâhil').toEqual([16, 11, 96]);
        await surukle(page, P.locator('.ciz-parca-tuval'), 16, [2, 1], [2, 1], 11);
        const boyOrani = await P.locator('.ciz-parca-tuval').evaluate((t) => t.getBoundingClientRect().width / t.getBoundingClientRect().height);
        expect(boyOrani).toBeCloseTo(16 / 11, 1);
        expect((await dolu())[2]).toBe(95);
        await P.getByRole('button', { name: 'Baştan al' }).click();
        expect(await dolu()).toEqual([16, 11, 176]);
        await P.getByRole('button', { name: 'Dışındaki rengi sil' }).click();

        // Eksik bilgi
        await P.getByRole('button', { name: 'Parçalara ekle' }).click();
        await expect(P.getByRole('alert')).toHaveText('Parçaya bir ad yazın.');
        await P.getByLabel('Parçanın adı').fill('  Şirin   <b>kutu</b> ');
        await P.getByRole('button', { name: 'Parçalara ekle' }).click();
        await expect(P.getByRole('alert')).toHaveText('Grubunu seçin.');
        expect(vt.al('cizimParcalari')).toBe(null);
        expect(await P.getByLabel('Grubu').locator('option').allTextContents()).toEqual(['Seçin', ...CP.GRUPLAR.map((g) => g[1])]);
        await P.getByLabel('Grubu').selectOption('esya');
        await P.getByRole('button', { name: 'Parçalara ekle' }).click();
        await expect(page.locator('.parca')).toHaveCount(1);
        await expect(page.locator('.parca-ad')).toHaveText('Şirin <b>kutu</b>Oyuncak ve eşya');
        const [[pid, o]] = Object.entries(vt.al('cizimParcalari'));
        expect(pid).toMatch(/^cocuk-sirin-b-kutu-b-[0-9a-z]{4}$/);
        expect([o.ad, o.grup, o.en, o.boy, o.p]).toEqual(['Şirin <b>kutu</b>', 'esya', 12, 8, '100000,87ceeb']);
        expect(vt.al('cizimler/' + id), 'çizimin kendisi değişmez').not.toBe(null);
        await P.getByRole('button', { name: 'Kapat' }).click();

        // Dosya
        const [iner] = await Promise.all([page.waitForEvent('download'), page.locator('#parca-indir').click()]);
        expect(iner.suggestedFilename()).toBe('cocuk-damgalar.json');
        const D = JSON.parse(fs.readFileSync(await iner.path(), 'utf8'));
        expect(D).toEqual([{ id: pid, ad: o.ad, grup: 'esya', en: 12, boy: 8, p: o.p, k: o.k }]);
        const px = CP.oku(D[0]).px;
        expect([px[0], px[2 * 12 + 2], px.filter(Boolean).length]).toEqual(['#100000', '#87ceeb', 96]);

        page.on('dialog', (d) => d.accept());
        await page.reload();
        await expect(page.locator('.parca')).toHaveCount(1);
        await page.locator('.parca').getByRole('button').click();
        await expect(page.locator('#parca-durum')).toHaveText('Henüz parça ayrılmadı.');
        expect(vt.al('cizimParcalari')).toBe(null);
        await expect(page.locator('#parca-indir')).toBeDisabled();
    });

    test('canlandırma: her kareden parça ayrılır, oynat döner; PNG keskin ve en az 1024 piksel', async ({ ac, vt }) => {
        koy(vt, 1, { kare: 3 });
        const { page } = await ac('yonetici');
        await panelAc(page);
        await kart(page).first().click();
        const P = buyuk(page), piksel = (x, y) => P.locator('.ciz-buyuk').evaluate((t, [a, b]) => [...t.getContext('2d').getImageData(a, b, 1, 1).data].join(), [x, y]);
        expect(await piksel(8, 8)).toBe('16,0,0,255');
        await P.getByRole('button', { name: '3. kare' }).click();
        expect(await piksel(8, 8)).toBe('135,206,235,255');
        const [iner] = await Promise.all([page.waitForEvent('download'), P.getByRole('button', { name: 'PNG indir' }).click()]);
        expect(iner.suggestedFilename()).toMatch(/^cizim-[A-Za-z0-9]{1,8}\.png$/);
        const G = pngOku(fs.readFileSync(await iner.path()));
        expect([G.en, G.boy]).toEqual([1024, 1024]);
        expect([G.al(10 * 32, 8 * 32), G.al(10 * 32 - 1, 8 * 32), G.al(22 * 32 - 1, 16 * 32 - 1), G.al(22 * 32, 16 * 32)], 'kare sınırında ara ton yok').toEqual(['16,0,0,255', '135,206,235,255', '16,0,0,255', '135,206,235,255']);
        await P.getByRole('button', { name: 'Oynat' }).click();
        await expect.poll(() => P.locator('.ciz-kare[aria-pressed="true"]').getAttribute('aria-label')).not.toBe('3. kare');
        await P.getByRole('button', { name: 'Durdur' }).click();
        await expect(P.getByRole('button', { name: 'Oynat' })).toBeVisible();
    });

    test('bozuk ve kötü niyetli kayıtlar: panel çökmez, hiçbir şey HTML ya da kod olarak çalışmaz, silinebilir', async ({ ac, vt }) => {
        const B = '<img src=x onerror="window.__calisti=1"><script>window.__calisti=1</script>', iyi = cizim(), t = Date.now();
        // Kuralların zaten almayacağı kayıtlar da konur: kural bir gün gevşese bile panel güvenli kalmalı
        const kotu = ['metin', 5, true, { t }, { ...iyi, t, p: B }, { ...iyi, t, k: B }, { ...iyi, t, en: B }, { ...iyi, t: B }, { ...iyi, t, en: 1e9, boy: 1e9 }, { ...iyi, t, p: 'red;background:url(x)' }, { ...iyi, t, k: '1.1' }, { v: 1, en: 16, boy: 16, hiz: 1, p: 'ff0000', k: Array(12).fill('1.1').join('|'), t }, { ...iyi, t, d: B }, { ...iyi, t, hiz: 9 }];
        kotu.forEach((o) => vt.koy('cizimler/' + vt.anahtar(), o));
        vt.koy('cizimler/' + B.replace(/[.#$[\]/]/g, '_'), { ...iyi, t });
        vt.koy('cizimParcalari/a', { ad: B, grup: B, en: 2, boy: 2, p: 'ff0000', k: '4.1' });
        vt.koy('cizimParcalari/b', 'metin');
        vt.koy('cizimParcalari/c', { ad: { x: 1 }, grup: 'constructor', en: 2, boy: 2, p: B, k: B });
        vt.koy('cizimler/' + vt.anahtar(), { ...iyi, t: t + 1000 });
        const { page } = await ac('yonetici');
        const uyari = [];
        page.on('dialog', (d) => { uyari.push(d.type()); return d.accept(); });
        await panelAc(page, false);                                        // CSP yokken de güvenli olmalı
        await expect(kart(page)).toHaveCount(kotu.length + 2);
        await expect(page.locator('.parca')).toHaveCount(3);
        await expect(page.locator('.parca').first().locator('.parca-ad')).toContainText('<img src=x');
        const n = await kart(page).count();
        await kart(page).first().click();
        for (let i = 1; i < n; i++) await buyuk(page).getByRole('button', { name: 'Sonraki' }).click();
        await buyuk(page).getByRole('button', { name: 'Kapat' }).click();
        const bozukId = await page.locator('.ciz-kart:has(.ciz-bozuk)').first().getAttribute('data-id');
        await page.locator('.ciz-kart:has(.ciz-bozuk)').first().click();
        await expect(buyuk(page)).toContainText('Bu kayıt bozuk, açılamadı. Silebilirsiniz.');
        await expect(buyuk(page).getByRole('button', { name: 'PNG indir' })).toBeHidden();
        await buyuk(page).getByRole('button', { name: 'Sil', exact: true }).click();
        await expect.poll(() => vt.al('cizimler/' + bozukId)).toBe(null);
        await buyuk(page).getByRole('button', { name: 'Kapat' }).click();
        const [iner] = await Promise.all([page.waitForEvent('download'), page.locator('#parca-indir').click()]);
        expect(JSON.parse(fs.readFileSync(await iner.path(), 'utf8')).map((p) => p.id), 'bozuk parça dosyaya girmez').toEqual(['a']);
        expect(await page.evaluate(() => [window.__calisti, document.querySelectorAll('#cizim-kart img, #parca-kart img, .ciz-pencere img, #cizim-kart script, #parca-kart script').length])).toEqual([undefined, 0]);
        expect(uyari).toEqual(['confirm']);
    });

    test('veritabanı izin vermezse (kural yüklenmemiş) panelin geri kalanı çalışır, açık yazı çıkar', async ({ ac, vt }) => {
        const { page } = await ac('yonetici');
        vt.kurallar = { ...vt.kurallar, cizimler: undefined, cizimParcalari: undefined };
        await panelAc(page);
        await expect(page.locator('#ciz-durum')).toContainText('Çizimler okunamadı (PERMISSION_DENIED)');
        await expect(page.locator('#lock-list .lock-row').first()).toBeVisible();
    });

    test('bütün ekran boylarında yana taşma yok, düğmeler en az 44 piksel; dokunarak da parça seçilir', async ({ ac, vt }) => {
        koy(vt, 4, { kare: 12 });
        vt.koy('cizimParcalari/cocuk-uzun-0001', { ad: 'Ç'.repeat(40), grup: 'zip', en: 2, boy: 2, p: 'ff0000', k: '4.1', t: 1 });
        const { page } = await ac('yonetici');
        await panelAc(page);
        for (const [w, h] of EKRANLAR) {
            await page.setViewportSize({ width: w, height: h });
            const olc = (kok) => page.evaluate((k) => {
                const d = document.querySelector('.ciz-pencere[open]') || document.scrollingElement;
                return { tasma: d.scrollWidth - d.clientWidth, kucuk: [...document.querySelectorAll(k)].flatMap((e) => [...e.querySelectorAll('button, input, select')]).filter((b) => b.offsetWidth && (b.offsetWidth < 44 || b.offsetHeight < 44)).map((b) => b.textContent || b.type) };
            }, kok);
            expect.soft(await olc('#cizim-kart, #parca-kart'), `${w} × ${h} liste`).toEqual({ tasma: 0, kucuk: [] });
            await kart(page).first().click();
            await surukle(page, buyuk(page).locator('.ciz-buyuk'), 32, [4, 4], [12, 9]);
            await expect(buyuk(page).locator('[data-dik="en"]')).toHaveValue('9');
            expect.soft(await olc('.ciz-pencere'), `${w} × ${h} büyük görünüm`).toEqual({ tasma: 0, kucuk: [] });
            await buyuk(page).getByRole('button', { name: 'Kapat' }).click();
            await expect(buyuk(page)).toBeHidden();
        }
        // Parmakla: sürüklerken sayfa kaymaz, seçim yapılır
        const t = await ac('yonetici', { baglam: { hasTouch: true, viewport: { width: 390, height: 780 } } });
        await panelAc(t.page);
        await kart(t.page).first().click();
        expect(await buyuk(t.page).locator('.ciz-buyuk').evaluate((e) => getComputedStyle(e).touchAction)).toBe('none');
        await buyuk(t.page).locator('.ciz-buyuk').evaluate((e) => {
            const r = e.getBoundingClientRect(), y = (tur, x, z) => e.dispatchEvent(new PointerEvent(tur, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: r.left + (x + 0.5) * r.width / 32, clientY: r.top + (z + 0.5) * r.height / 32 }));
            y('pointerdown', 3, 3); y('pointermove', 10, 10); y('pointerup', 10, 10); y('pointermove', 20, 20);
        });
        await expect(buyuk(t.page).locator('[data-dik="en"]')).toHaveValue('8');
    });
});
