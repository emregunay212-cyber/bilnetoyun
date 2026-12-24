/* ============================================
   Çevrim içi oda yolları (js/lobby.js + js/multiplayer.js): iki ayrı cihaz, gerçek Firebase SDK'sı, sahte sunucu
   --------------------------------------------
   cevrim-ici-oda.spec.js oyunları baştan sona oynar; burada ters giden yollar vardır: çift dokunma, beklerken vazgeçme,
   sayfayı yenileme, ağın kopması, iki çocuğun aynı anda "Hızlı Oyun"a basması, bağlantının hiç kurulamaması.
   Kural: hiçbir çocuk çıkışı olmayan bir ekranda ya da rakibi olmayan bir maçta kalmaz; geride hayalet oda durmaz.
   Çalıştırma: npx playwright test tests/cevrim-ici-yollar.spec.js
   ============================================ */
'use strict';

const { test, expect } = require('@playwright/test');
const { cihaz, ac, ikiCihaz, kapatHepsi } = require('./helpers/iki-cihaz');
const { SahteSunucu } = require('./helpers/sahte-sunucu');

test.describe.configure({ timeout: 120000 });

const bas = (s, q) => s.p.locator(q).first().click();
const odalar = (sunucu) => Object.values(sunucu.al('lobbies') || {});
const yetim = (sunucu) => Object.entries(sunucu.al('lobbies') || {}).filter(([, o]) => !o.state).map(([k]) => k);
const canliOda = (sunucu) => odalar(sunucu).filter((o) => o.presence && (o.presence.host || o.presence.guest));
const hazir = { 'hava-hokeyi': 'iframe.hh-iframe', 'kod-macerasi': '.kod-mp-row', satranc: '.st-mp .chess-board' };
const macta = (s) => expect(s.p.locator(hazir[s.slug]).first(), `${s.ad} maçta`).toBeVisible({ timeout: 20000 });
const hatasiz = (S) => expect(S.flatMap((s) => s.hatalar), 'JS hatası yok').toEqual([]);

async function odaAc(s, sunucu) {
    await bas(s, '.lobby-btn-create');
    await bas(s, '.lobby-submit-btn');
    await s.p.waitForSelector('.lobby-code');
    const kod = await s.p.locator('.lobby-code').textContent();
    await expect.poll(() => sunucu.al(`lobbies/${kod}/presence/host`)).toBe(true);
    return kod;
}
const listeAc = async (s, kod) => { await bas(s, '.lobby-btn-join'); await s.p.waitForSelector(`.lobby-join-btn[data-id="${kod}"]`); };
async function macKur(sunucu, A, B) {
    const kod = await odaAc(A, sunucu);
    await listeAc(B, kod);
    await bas(B, `.lobby-join-btn[data-id="${kod}"]`);
    for (const s of [A, B]) await macta(s);
    return kod;
}

for (const slug of ['hava-hokeyi', 'kod-macerasi']) {
    test(`${slug}: "Oluştur"a iki kez dokunmak tek oda açar`, async ({ browser, baseURL }) => {
        const sunucu = new SahteSunucu(), A = await cihaz(browser, sunucu, slug, 'Ada', { baseURL });
        sunucu.gecikme = 250;
        await bas(A, '.lobby-btn-create');
        await A.p.locator('.lobby-submit-btn').evaluate((e) => { e.click(); e.click(); });
        await A.p.waitForSelector('.lobby-code');
        await A.p.waitForTimeout(1200);
        expect(odalar(sunucu).length, 'açılan oda').toBe(1);
        expect(await A.p.locator('.lobby-code').textContent()).toBe(odalar(sunucu)[0].id);
        await kapatHepsi([A]);
    });

    test(`${slug}: oda açılırken çıkan çocuğun arkasında hayalet oda kalmaz`, async ({ browser, baseURL }) => {
        const sunucu = new SahteSunucu(), A = await cihaz(browser, sunucu, slug, 'Ada', { baseURL });
        await bas(A, '.lobby-btn-create');
        sunucu.gecikme = 700;
        await bas(A, '.lobby-submit-btn');
        await bas(A, '#game-home');
        await expect(A.p.locator('#hub')).toBeVisible();
        await A.p.waitForTimeout(3000);
        expect(canliOda(sunucu), 'listede görünen oda').toEqual([]);
        await kapatHepsi([A]);
    });

    test(`${slug}: katılırken çıkan çocuk kurucuyu boş maçta bırakmaz`, async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await ikiCihaz(browser, slug, { baseURL }), kod = await odaAc(A, sunucu);
        await listeAc(B, kod);
        sunucu.gecikme = 700;
        await bas(B, `.lobby-join-btn[data-id="${kod}"]`);
        await B.p.waitForTimeout(300);
        await bas(B, '#game-home');
        await expect(B.p.locator('#hub')).toBeVisible();
        await B.p.waitForTimeout(3500);
        // Ya oda bekliyor (başkası katılabilir) ya da kapanmış: içinde çıkan çocuğun koltuğu duran, oynanan bir oda olamaz
        const o = sunucu.al(`lobbies/${kod}`);
        expect(o && [o.state, o.guestId || null, !!(o.presence && o.presence.guest)]).toEqual(['WAITING', null, false]);
        await expect(A.p.locator('.lobby-code'), 'kurucu beklemeyi sürdürür').toBeVisible();
        await kapatHepsi([A, B]);
    });

    test(`${slug}: kurucusu gitmiş odaya dokunan çocuk boş maça girmez, hemen öğrenir`, async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await ikiCihaz(browser, slug, { baseURL }), kod = await odaAc(A, sunucu);
        await listeAc(B, kod);
        B.hat.kes();                                          // Bora'nın listesi eski kalsın
        await A.p.reload();                                   // kurucu sayfayı yeniledi
        await expect.poll(() => sunucu.al(`lobbies/${kod}/presence`)).toBe(null);
        await B.p.locator(`.lobby-join-btn[data-id="${kod}"]`).evaluate((e) => e.click());
        B.hat.ac();
        await expect(B.p.locator('.lobby-error-toast, .lobby-empty').first()).toBeVisible({ timeout: 25000 });
        await expect(B.p.locator(hazir[slug])).toHaveCount(0);
        expect((sunucu.al(`lobbies/${kod}`) || { state: 'WAITING' }).state).toBe('WAITING');
        await kapatHepsi([A, B]);
    });

    test(`${slug}: ikisi aynı anda "Hızlı Oyun"a basınca eşleşir`, async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await ikiCihaz(browser, slug, { baseURL });
        sunucu.gecikme = 400;                                 // ikisi de "bekleyen oda yok" yanıtını alır, ikisi de oda açar
        await Promise.all([A, B].map((s) => s.p.locator('.lobby-btn-quick').evaluate((e) => e.click())));
        for (const s of [A, B]) await macta(s);
        expect(odalar(sunucu).filter((o) => o.state === 'PLAYING').length, 'tek maç').toBe(1);
        await expect.poll(() => canliOda(sunucu).length, 'boşta kalan oda yok').toBe(1);
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });

    test(`${slug}: beklerken ağı kopan kurucunun odası ağ gelince yeniden listede, maç başlar`, async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await ikiCihaz(browser, slug, { baseURL }), kod = await odaAc(A, sunucu);
        A.hat.kes();
        await expect.poll(() => sunucu.al(`lobbies/${kod}/presence`)).toBe(null);
        await expect(A.p.locator('.lobby-baglanti'), 'çocuk ağın koptuğunu görür').toBeVisible({ timeout: 10000 });
        A.hat.ac();
        await expect.poll(() => sunucu.al(`lobbies/${kod}/presence/host`), { timeout: 40000 }).toBe(true);
        await expect(A.p.locator('.lobby-baglanti')).toBeHidden();
        await listeAc(B, kod);
        await bas(B, `.lobby-join-btn[data-id="${kod}"]`);
        for (const s of [A, B]) await macta(s);
        await kapatHepsi([A, B]);
    });

    test(`${slug}: maçta sayfayı yenileyen gidince kalan çocuğa söylenir, yeniden oynayabilirler`, async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await ikiCihaz(browser, slug, { baseURL });
        await macKur(sunucu, A, B);
        await ac(B);
        if (slug === 'kod-macerasi') await expect(A.p.locator('.kod-gameover-title')).toHaveText('Rakip Ayrıldı', { timeout: 20000 });
        await A.p.waitForTimeout(slug === 'kod-macerasi' ? 0 : 7000);
        await bas(A, '#game-home');
        await expect.poll(() => canliOda(sunucu).length, { timeout: 15000 }).toBe(0);
        await ac(A);
        await macKur(sunucu, A, B);
        for (const s of [A, B]) await bas(s, '#game-home');
        await expect.poll(() => sunucu.al('lobbies'), { timeout: 10000 }).toBe(null);
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });

    test(`${slug}: kısa kopma maçı bozmaz; çocuk koptuğunu ve geri geldiğini görür`, async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await ikiCihaz(browser, slug, { baseURL }), kod = await macKur(sunucu, A, B);
        await expect.poll(() => sunucu.al(`lobbies/${kod}/presence/guest`)).toBe(true);
        B.hat.kes();
        await expect(B.p.locator('.lobby-baglanti')).toBeVisible({ timeout: 10000 });
        B.hat.ac();
        await expect.poll(() => sunucu.al(`lobbies/${kod}/presence/guest`), { timeout: 40000 }).toBe(true);
        await expect(B.p.locator('.lobby-baglanti')).toBeHidden();
        for (const s of [A, B]) await macta(s);
        await expect(A.p.locator('#game-area')).not.toContainText(/ayrıldı/i);
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });
}

for (const [ad, q] of [['Oda Kur', '.lobby-btn-create'], ['Odaya Katıl', '.lobby-btn-join'], ['Hızlı Oyun', '.lobby-btn-quick']]) {
    test(`ağ yokken "${ad}": çocuk bekleme ekranında takılmaz, menüye döner ve nedenini okur`, async ({ browser, baseURL }) => {
        const sunucu = new SahteSunucu(), A = await cihaz(browser, sunucu, 'hava-hokeyi', 'Ada', { baseURL });
        A.hat.kes();
        await bas(A, q);
        if (ad === 'Oda Kur') await A.p.locator('.lobby-submit-btn').click({ timeout: 5000 }).catch(() => {});
        await expect(A.p.locator('.lobby-error-toast')).toContainText(/bağlan/i, { timeout: 25000 });
        await expect(A.p.locator('.lobby-main')).toBeVisible();
        A.hat.ac();
        await bas(A, '.lobby-btn-create');
        await expect(A.p.locator('.lobby-create'), 'ağ gelince tek dokunuş yeter').toBeVisible({ timeout: 12000 });
        await kapatHepsi([A]);
    });
}

test('bekleme ekranlarında "Vazgeç" vardır: çıkışı olmayan ekran yok', async ({ browser, baseURL }) => {
    const sunucu = new SahteSunucu(), A = await cihaz(browser, sunucu, 'hava-hokeyi', 'Ada', { baseURL });
    sunucu.gecikme = 2500;
    await bas(A, '.lobby-btn-quick');
    await A.p.locator('.lobby-loading-screen .lobby-back-btn').click();
    await expect(A.p.locator('.lobby-main')).toBeVisible();
    await A.p.waitForTimeout(6000);
    await expect(A.p.locator('.lobby-main'), 'geç gelen yanıt çocuğu geri çekmez').toBeVisible();
    expect(canliOda(sunucu)).toEqual([]);
    await kapatHepsi([A]);
});

test('Firebase hiç yüklenemezse (okul ağı) lobi "Bağlanıyor"da kalmaz', async ({ page, context }) => {
    const { seedGuest } = require('./helpers/guest-seed');
    await seedGuest(context, ['mp:hava-hokeyi']);
    await page.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
    await page.goto('/');
    await page.evaluate(() => { /* global Lobby */ document.getElementById('game-container').classList.remove('hidden'); Lobby.show('hava-hokeyi', document.getElementById('game-area'), {}); });
    await page.locator('.lobby-btn-quick').click();
    await expect(page.locator('.lobby-error-toast')).toBeVisible();
    await expect(page.locator('.lobby-main')).toBeVisible();
});

test('yeni açılan oda listede kendiliğinden belirir, kapanan kendiliğinden kalkar', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await ikiCihaz(browser, 'hava-hokeyi', { baseURL });
    await bas(B, '.lobby-btn-join');
    await expect(B.p.locator('.lobby-empty')).toBeVisible();
    const kod = await odaAc(A, sunucu), kart = B.p.locator('.lobby-list-card', { has: B.p.locator(`[data-id="${kod}"]`) });
    await expect(kart).toBeVisible();
    await expect(kart, 'aynı adlı odalar koddan ayırt edilir').toContainText(kod);
    await bas(A, '[data-action="cancel"]');
    await expect(kart).toHaveCount(0);
    await expect(B.p.locator('.lobby-empty')).toBeVisible();
    await kapatHepsi([A, B]);
});

test('Hızlı Oyun\'da bekleyen, kendisinden SONRA "Oda Oluştur"la açılan odaya gider', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await ikiCihaz(browser, 'hava-hokeyi', { baseURL });
    await bas(A, '.lobby-btn-quick');
    await A.p.waitForSelector('.lobby-code');
    await odaAc(B, sunucu);
    for (const s of [A, B]) await expect(s.p.locator(hazir['hava-hokeyi'])).toBeVisible({ timeout: 35000 });
    expect(odalar(sunucu).length, 'tek oda').toBe(1);
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

test('kelime-tahmin: ikisi aynı anda "Hızlı Oyun"a basınca ikisi de kelime yazma ekranına gelir', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await ikiCihaz(browser, 'kelime-tahmin', { baseURL });
    sunucu.gecikme = 400;
    await Promise.all([A, B].map((s) => s.p.locator('.lobby-btn-quick').evaluate((e) => e.click())));
    for (const [s, rakip] of [[A, 'Bora'], [B, 'Ada']]) await expect(s.p.locator('.word-setup-opponent')).toContainText(rakip, { timeout: 20000 });
    expect(odalar(sunucu).length, 'tek oda').toBe(1);
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

test('saati yanlış tablet odaları görür: oda yaşı cihazın değil sunucunun saatiyle ölçülür', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await ikiCihaz(browser, 'satranc', { baseURL }), kod = await odaAc(A, sunucu);
    await B.p.addInitScript(() => {      // cihazın saati üç saat ileri: Date.now() da new Date() de (SDK farkı ikincisiyle ölçer)
        const D = Date, ileri = () => D.now() + 3 * 3600e3;
        window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [ileri()])); } static now() { return ileri(); } };
    });
    await ac(B);
    await listeAc(B, kod);
    await bas(B, `.lobby-join-btn[data-id="${kod}"]`);
    for (const s of [A, B]) await macta(s);
    await kapatHepsi([A, B]);
});

test('ağı kopukken rakibi çıkan çocuk dönünce bunu öğrenir; silinen oda yarım kayıtla geri gelmez', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await ikiCihaz(browser, 'satranc', { baseURL }), kod = await macKur(sunucu, A, B);
    B.hat.kes();
    await expect(B.p.locator('.lobby-baglanti')).toBeVisible({ timeout: 10000 });
    await bas(A, '#game-home');
    await expect.poll(() => sunucu.al(`lobbies/${kod}/state`)).toBe(null);
    B.hat.ac();
    await expect(B.p.locator('.st-mp-kart')).toContainText('Rakip ayrıldı', { timeout: 40000 });
    await bas(B, '#game-home');
    await expect.poll(() => yetim(sunucu), { timeout: 10000 }).toEqual([]);
    await kapatHepsi([A, B]);
});

test('alçak ekranda her lobi ekranı başından açılır; uzun ad "Katıl" düğmesine değmez', async ({ browser, baseURL }) => {
    const sunucu = new SahteSunucu(), A = await cihaz(browser, sunucu, 'kod-macerasi', 'Ada', { baseURL, baglam: { viewport: { width: 568, height: 274 } } });
    sunucu.koy('lobbies/ABCDE', { id: 'ABCDE', gameType: 'kod-macerasi', gridSize: 5, state: 'WAITING', hostName: 'Muhammed Emirhan Kay', hostId: 'P1', createdAt: Date.now(), presence: { host: true } });
    const basta = (q) => expect(A.p.locator(q)).toBeInViewport({ ratio: 1 });
    await bas(A, '.lobby-btn-create');      // menüde aşağı kaydırılıp basılır
    await basta('.lobby-create h2');
    await A.p.locator('.lobby-back-btn').click();
    await basta('.lobby-header h2');
    await bas(A, '.lobby-btn-join');
    await basta('.lobby-list-screen h2');
    const [ad, dugme] = await Promise.all(['.lobby-list-card strong', '.lobby-join-btn'].map((q) => A.p.locator(q).evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return { yazi: r.getBoundingClientRect().right, sol: e.getBoundingClientRect().left }; })));
    expect(dugme.sol - ad.yazi, 'ad ile düğme arası').toBeGreaterThanOrEqual(8);
    await kapatHepsi([A]);
});

test('320 px telefonda lobi yazıları en az 14 px, hiçbir ekran yana kaymaz (uzun adlı oda ve üstüne gelinen kart dahil)', async ({ browser, baseURL }) => {
    const sunucu = new SahteSunucu(), A = await cihaz(browser, sunucu, 'hava-hokeyi', 'Ada', { baseURL, baglam: { viewport: { width: 320, height: 568 } } });
    sunucu.koy('lobbies/ABCDE', { id: 'ABCDE', gameType: 'hava-hokeyi', state: 'WAITING', hostName: 'Abdurrahmanoğullarıı', hostId: 'P1', createdAt: Date.now(), presence: { host: true } });
    const olc = () => A.p.evaluate(() => {
        const alan = document.getElementById('game-area'), D = [];
        for (const e of [alan, ...alan.querySelectorAll('*')]) {
            const g = getComputedStyle(e), yazi = !e.children.length && e.textContent.trim(), r = e.getBoundingClientRect();
            if (!r.width || g.visibility === 'hidden') continue;
            if (yazi && parseFloat(g.fontSize) < 14) D.push(`küçük yazı ${g.fontSize}: ${yazi}`);
            if (/auto|scroll/.test(g.overflowX) && e.scrollWidth > e.clientWidth) D.push(`yana kayıyor: ${e.id || e.className} ${e.scrollWidth} > ${e.clientWidth}`);
            if (r.right > innerWidth + 0.5) D.push(`ekran dışı: ${e.className} ${yazi || ''}`);
        }
        return D;
    });
    await expect(A.p.locator('.lobby-badge')).toBeVisible();
    await expect.poll(olc, 'menü').toEqual([]);
    await bas(A, '.lobby-btn-join');
    const kart = A.p.locator('.lobby-list-card');
    await expect(kart).toBeVisible();
    await expect.poll(olc, 'oda listesi').toEqual([]);
    await kart.hover();
    await expect.poll(olc, 'karta gelince').toEqual([]);
    await A.p.locator('.lobby-back-btn').click();
    await bas(A, '.lobby-btn-create');
    await expect.poll(olc, 'oda aç').toEqual([]);
    await bas(A, '.lobby-submit-btn');
    await expect(A.p.locator('.lobby-code')).toBeVisible();
    await expect.poll(olc, 'bekleme').toEqual([]);
    await kapatHepsi([A]);
});

test('kod-macerasi: zorluk sözcükle seçilir, odaya yine kenar uzunluğu yazılır, listede aynı sözcük görünür', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await ikiCihaz(browser, 'kod-macerasi', { baseURL });
    await bas(A, '.lobby-btn-create');
    await expect(A.p.locator('.pill')).toHaveText(['Kolay', 'Orta', 'Zor']);
    await expect(A.p.locator('.pill.active')).toHaveText('Kolay');
    await A.p.locator('.pill', { hasText: 'Zor' }).click();
    await bas(A, '.lobby-submit-btn');
    await expect(A.p.locator('.lobby-nasil')).toContainText('Ada');
    const kod = await A.p.locator('.lobby-code').textContent();
    await expect.poll(() => sunucu.al(`lobbies/${kod}/gridSize`)).toBe(7);
    await listeAc(B, kod);
    await expect(B.p.locator('.lobby-list-card')).toContainText('Zor');
    await kapatHepsi([A, B]);
});
