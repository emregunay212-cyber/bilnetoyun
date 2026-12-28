/* ============================================
   Ortak oda kodu (js/lobby.js + js/multiplayer.js): onu kullanan SEKİZ oyunun hepsi, iki gerçek sayfayla
   --------------------------------------------
   Her oyunda: oda kurulur, öteki katılır, oyun iki tarafta da BİR kez kurulur; ortasında ayrılan söylenir; ikisi yeniden oynar.
   Bitişi olan oyunlarda: iki çocuk da kendi sonucunu görür ve öteki çıksa da, biten oda silinse de o sonuç değişmez.
   Satrançta ayrıca: yenilen çocuk mat hamlesini görür, alınan taş tek sayılır.
   Veritabanı sahtedir (tests/helpers/iki-sayfa.js); canlı Firebase'in HTTP ve WebSocket yolu sayfa açılmadan kapanır.
   Çalıştırma: npx playwright test tests/cevrim-ici-oda.spec.js
   ============================================ */
'use strict';

/* global Multiplayer */
const { test, expect } = require('@playwright/test');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');
const { seedGuest } = require('./helpers/guest-seed');
const { disariKapali, ikiSayfa, oyunuAc, odaKur, say } = require('./helpers/iki-sayfa');
const { sahteBanka } = require('./helpers/sahte-banka');

// Kelime oyunları yalnız temiz listedeki sözcüğü rakibe yollar; oyunun kendi bankası inerse bunun yerine geçer
test.beforeEach(({ context }) => context.addInitScript(sahteBanka, { genis: true }));

test.describe.configure({ timeout: 120000 });      // iki sayfa, WebKit yoğun makinede bir dakikayı buluyor

const veri = (s, yol) => s.p.evaluate((y) => window.__rtdb.get(y), yol);
const yaz = (s, yol, v) => s.p.evaluate(([y, d]) => window.__rtdb.set(y, d), [yol, v]);
const hatasiz = (S) => expect(S.flatMap((s) => s.hatalar), 'JS hatası yok').toEqual([]);

/* ---- kelime oyunları: iki çocuk da kelimesini ekrandaki klavyeyle yazar ---- */
const tus = (p, h) => p.locator(`#game-area [data-harf="${h}"], #game-area .kb-key[data-key="${h}"]`).first();     // P1 ya da oyunun kendi eski klavyesi
async function harfler(p, kelime) { for (const h of kelime) await tus(p, h).click(); }
async function kelimeler(A, B) {
    for (const [s, k] of [[A, 'KAR'], [B, 'BAL']]) { await s.p.waitForSelector('.word-setup'); await harfler(s.p, k); await s.p.locator('.word-setup .lobby-submit-btn').click(); }
}
const ucHarf = (p) => p.locator('.pill-selector[data-name="wordLength"] .pill[data-value="3"]').click();

/* ---- satranç: kare, tahtayı gören oyuncunun yönüne göre bulunur ---- */
const kare = (p, k, siyah) => { const c = k.charCodeAt(0) - 97, r = 8 - Number(k[1]); return p.locator('.st-mp .chess-cell').nth(siyah ? (7 - r) * 8 + 7 - c : r * 8 + c); };
/** Kurucu beyaz (oda ayarında Beyaz seçili). Her hamle ötekinin tahtasına inince sıradakine geçilir. */
async function hamleler(A, B, liste) {
    let i = 0;
    for (const h of liste.split(' ')) {
        const [oynayan, oteki] = i++ % 2 ? [B, A] : [A, B], siyah = oynayan === B, [a, b] = [h.slice(0, 2), h.slice(2)];
        await expect(oynayan.p.locator('.chess-mp-turn')).toHaveClass(/my-turn/);
        await kare(oynayan.p, a, siyah).click();
        await kare(oynayan.p, b, siyah).click();
        await expect(kare(oteki.p, b, !siyah), `${h} öteki tahtada`).toHaveClass(/last-move/);
    }
}

/* ---- Kod Macerası: robotu en kısa yoldan hedefe götürür ---- */
function yolBul(z) {
    const D = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, dolu = new Set((z.obstacles || []).map((o) => o.x + ',' + o.y)), K = [[z.start.x, z.start.y, []]];
    for (const [x, y, L] of K) {
        if (x === z.target.x && y === z.target.y) return L;
        for (const t in D) { const u = x + D[t][0], v = y + D[t][1], k = u + ',' + v; if (u < 0 || v < 0 || u >= z.size || v >= z.size || dolu.has(k)) continue; dolu.add(k); K.push([u, v, L.concat(t)]); }
    }
    return [];
}
/** Blokları dizip Başlat'a basar (kuyruklu sürüm); her oka basınca robotu yürüten eski sürümde Enter boşa gider. Kazanan yazılana dek bekler */
async function turKazan(s, oda, kim) {
    const r = await veri(s, `lobbies/${oda}/currentRound`), z = await veri(s, `lobbies/${oda}/rounds/${r}/${kim}Puzzle`);
    await s.p.bringToFront();
    for (const t of yolBul(z)) await s.p.keyboard.press(t);
    await s.p.keyboard.press('Enter');
    await expect.poll(() => veri(s, `lobbies/${oda}/rounds/${r}/winner`), { timeout: 30000 }).toBe(kim);
}

/* ---- Penaltı: iki çocuk da köşesini seçer ---- */
async function atis(A, B, vuranA, vur, kurtar) {
    for (const [s, z] of [[A, vuranA ? vur : kurtar], [B, vuranA ? kurtar : vur]]) {
        await expect(s.p.locator('.pen-target').first()).toBeEnabled({ timeout: 15000 });
        await s.p.locator('.pen-target').nth(z).click();
    }
}

/* hazir: oyun ekranda · sur: iki sayfa birbirini görüyor · ayrildi: kalan çocuğun gördüğü */
const OYUNLAR = {
    satranc: {
        hazir: '.st-mp .chess-board',
        sur: (A, B) => hamleler(A, B, 'e2e4 e7e5'),
        ayrildi: (s) => expect(s.p.locator('.st-mp-kart')).toContainText('Rakip ayrıldı'),
    },
    'kod-macerasi': {
        hazir: '.kod-mp-row',
        async sur(A, B, oda) { await turKazan(B, oda, 'guest'); for (const s of [A, B]) await expect(s.p.locator('.kod-round-card')).toBeVisible(); await expect(A.p.locator('.kod-mp-round')).toHaveText('Tur 2/3', { timeout: 15000 }); await expect(B.p.locator('.kod-mp-round')).toHaveText('Tur 2/3'); },
        ayrildi: (s) => expect(s.p.locator('.kod-gameover-title')).toHaveText('Rakip Ayrıldı'),
    },
    'penalti-mp': {
        hazir: '.pen-mp-game',
        async sur(A, B) { await atis(A, B, true, 0, 8); for (const s of [A, B]) await expect(s.p.locator('.pen-mp-score').first()).toHaveText('1', { timeout: 15000 }); },
        ayrildi: (s) => expect(s.p.locator('.lobby-error-toast')).toHaveText('Rakip oyundan ayrıldı!'),
        kendiDoner: true,
    },
    'ates-buz': {
        hazir: 'iframe.ab-iframe',
        sur: (A, B, oda) => expect.poll(async () => [!!(await veri(B, `lobbies/${oda}/ab/hostState`)), !!(await veri(A, `lobbies/${oda}/ab/presence/guest`))], { timeout: 20000 }).toEqual([true, true]),
        ayrildi: (s) => expect(s.p.frameLocator('iframe.ab-iframe').getByText('Bora oyundan ayrıldı. Geri gelmesi bekleniyor…')).toBeVisible({ timeout: 15000 }),
    },
    'zipla-topla-coop': {
        hazir: '#game-area canvas',
        sur: (A, B, oda) => expect.poll(async () => [!!(await veri(B, `lobbies/${oda}/zt/hostState`)), !!(await veri(A, `lobbies/${oda}/zt/guestInput`)) || !!(await veri(A, `lobbies/${oda}/zt/presence/guest`))], { timeout: 20000 }).toEqual([true, true]),
        ayrildi: (s) => expect(s.p.locator('.zt-modal-title')).toHaveText('Arkadaşın Ayrıldı', { timeout: 15000 }),
    },
    'hava-hokeyi': {
        hazir: 'iframe.hh-iframe',
        sur: (A, B, oda) => expect.poll(async () => [!!(await veri(B, `lobbies/${oda}/hh/hostState`)), !!(await veri(A, `lobbies/${oda}/hh/guestInput`))], { timeout: 20000 }).toEqual([true, true]),
        ayrildi: (s) => expect.poll(() => s.p.frames().find((f) => /games\/hava-hokeyi/.test(f.url())).evaluate(() => window.__tuvalYazi.has('Rakip ayrıldı')), { timeout: 15000 }).toBe(true),
    },
    'kelime-tahmin': {
        ayar: ucHarf, once: kelimeler, hazir: '.mp-game',
        async sur(A, B) { await harfler(A.p, 'KAR'); await A.p.locator('#mp-guess-btn').click(); await expect(B.p.locator('.mp-turn-badge')).toHaveClass(/your-turn/); },
        ayrildi: (s) => expect(s.p.locator('.lobby-error-toast')).toHaveText('Rakip oyundan ayrıldı!'),
        kendiDoner: true,
    },
    'harf-tahmin': {
        ayar: ucHarf, once: kelimeler, hazir: '.mp-game',
        async sur(A, B) { await tus(A.p, 'Z').click(); await expect(B.p.locator('.mp-turn-badge')).toHaveClass(/your-turn/); },
        ayrildi: (s) => expect(s.p.locator('.lobby-error-toast')).toHaveText('Rakip oyundan ayrıldı!'),
        kendiDoner: true,
    },
};

async function macaGir(S, o, yol) {
    const [A, B] = S, oda = await odaKur(A, B, yol, o.ayar);
    if (o.once) await o.once(A, B);
    for (const s of S) await expect(s.p.locator(o.hazir).first()).toBeVisible({ timeout: 15000 });
    return oda;
}
const hubda = (s) => expect(s.p.locator('#hub')).toBeVisible({ timeout: 10000 });
const anaSayfa = async (s) => { await s.p.locator('#game-home').click(); await hubda(s); };

for (const [slug, o] of Object.entries(OYUNLAR)) {
    test(`${slug}: oyun iki tarafta bir kez kurulur; ortasında ayrılan söylenir; ikisi yeniden oynar`, async ({ context }) => {
        const S = await ikiSayfa(context, slug), [A, B] = S;
        const oda = await macaGir(S, o, 'oda');
        for (const s of S) expect((await say(s)).kurulum, `${s.ad}: kurulum`).toBe(1);
        await o.sur(A, B, oda);
        await anaSayfa(B);
        await o.ayrildi(A);
        if (o.kendiDoner) await hubda(A); else await anaSayfa(A);
        // Aynı iki çocuk yeniden: bu kez Hızlı Oyun
        for (const s of S) await oyunuAc(s, slug);
        const ayarli = { ...o, ayar: undefined, once: o.once && (async () => { for (const [s, k] of [[A, 'KALEM'], [B, 'KİTAP']]) { await s.p.waitForSelector('.word-setup'); await harfler(s.p, k); await s.p.locator('.word-setup .lobby-submit-btn').click(); } }) };
        expect(await macaGir(S, ayarli, 'hizli'), 'yeni oda').not.toBe(oda);
        for (const s of S) expect((await say(s)).kurulum, `${s.ad}: ikinci maçta kurulum`).toBe(2);
        hatasiz(S);
    });
}

/** İki sonuç da ekranda; biten oda silinir (öteki çıktı ya da 5 sn doldu): sonuçlar yerinde kalır, "ayrıldı" sözü çıkmaz. */
async function sonucKalir(S, kart, sozler, oda) {
    for (const [i, s] of S.entries()) await expect(s.p.locator(kart)).toContainText(sozler[i], { timeout: 15000 });
    await yaz(S[0], `lobbies/${oda}`, null);
    await S[0].p.waitForTimeout(6000);      // iki tarafın kendi 5 saniyelik silme saati de geçer
    for (const [i, s] of S.entries()) {
        await expect(s.p.locator(kart)).toContainText(sozler[i]);
        await expect(s.p.locator('#game-area')).not.toContainText(/ayrıldı/i);
    }
}

test('satranc: yenilen mat hamlesini görür, iki kartta "Şah mat!" yazar, oda silinince kart değişmez', async ({ context }) => {
    const S = await ikiSayfa(context, 'satranc'), [A, B] = S, oda = await macaGir(S, OYUNLAR.satranc, 'oda');
    await hamleler(A, B, 'e2e4 e7e5 d2d4 e5d4 d1h5 b8c6 f1c4 g8f6');
    // Bora bir piyon aldı: iki tarafta da BİR taş görünür
    await expect(A.p.locator('.chess-player-info.opponent .chess-captured > *'), 'kurucuda rakibin aldığı').toHaveCount(1);
    await expect(B.p.locator('.chess-player-info.player .chess-captured > *')).toHaveCount(1);
    await kare(A.p, 'h5').click();
    await kare(A.p, 'f7').click();
    for (const s of S) {
        await expect(s.p.locator('.chess-mp-turn'), `${s.ad}: durum yazısı`).toHaveText('Şah mat!');
        await expect(kare(s.p, 'f7', s === B), `${s.ad}: mat hamlesi tahtada`).toHaveClass(/last-move/);
        await expect(kare(s.p, 'f7', s === B).locator('.chess-piece')).toHaveAttribute('src', /tas_bv|tas_bq/);
        await expect(kare(s.p, 'e8', s === B), `${s.ad}: şah ışığı`).toHaveClass(/in-check/);
    }
    await sonucKalir(S, '.st-mp-kart', ['Tebrikler!', 'İyi oyundu!'], oda);
    for (const s of S) await expect(s.p.locator('.st-mp-neden')).toHaveText('Şah mat!');
    await B.p.locator('.st-mp-dugme').click();
    await hubda(B);
    hatasiz(S);
});

test('satranc: kazanan mat eder etmez çıksa da yenilen kendi sonucunu görür', async ({ context }) => {
    const S = await ikiSayfa(context, 'satranc'), [A, B] = S;
    await macaGir(S, OYUNLAR.satranc, 'oda');
    await hamleler(A, B, 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6');
    await kare(A.p, 'h5').click();
    await kare(A.p, 'f7').click();
    await anaSayfa(A);
    await expect(B.p.locator('.st-mp-kart')).toContainText('İyi oyundu!');
    await expect(B.p.locator('.st-mp-neden')).toHaveText('Şah mat!');
    await B.p.waitForTimeout(1500);
    await expect(B.p.locator('.st-mp-kart')).not.toContainText('ayrıldı');
    hatasiz(S);
});

test('kod-macerasi: son turdan sonra iki sonuç da kalır', async ({ context }) => {
    const S = await ikiSayfa(context, 'kod-macerasi'), [A, B] = S, oda = await macaGir(S, OYUNLAR['kod-macerasi'], 'oda');
    await yaz(A, `lobbies/${oda}/totalRounds`, 1);      // tek tur: üç tur 12 saniye sürüyor
    await turKazan(B, oda, 'guest');
    await sonucKalir(S, '.kod-gameover-card', ['İyi Oyundu!', 'Tebrikler!'], oda);
    hatasiz(S);
});

/** Kurucu önce buldu: maç bitmez, katılan son hakkını oynar */
async function sonHak(A, B) {
    await expect(B.p.locator('.mp-turn-badge')).toHaveClass(/your-turn/);
    for (const s of [A, B]) await expect(s.p.locator('.mp-game-over')).toHaveCount(0);
}

for (const [slug, bitir, kart, sozler, tekrar] of [
    ['penalti-mp', async (A, B, oda) => {
        const L = (gol) => Array.from({ length: 4 }, () => ({ zone: 1, keeperZone: gol ? 3 : 1, goal: gol }));
        for (const [k, v] of Object.entries({ hostShots: L(true), guestShots: L(false), hostScore: 4, currentRound: 5 })) await yaz(A, `lobbies/${oda}/${k}`, v);
        await atis(A, B, true, 0, 8);
    }, '.pen-mp-son', ['Kazandın!', 'Kaybettin!'], '#mp-play-again'],
    ['kelime-tahmin', async (A, B) => {
        await harfler(A.p, 'BAL'); await A.p.locator('#mp-guess-btn').click();
        await sonHak(A, B);
        await harfler(B.p, 'GÜL'); await B.p.locator('#mp-guess-btn').click();
    }, '.mp-game-over', ['Kazandın', 'İyi oyundu'], '#mp-play-again'],
    ['harf-tahmin', async (A, B) => {
        for (const h of 'BAL') { await harfler(A.p, h); await expect(A.p.locator('#my-reveal')).toContainText(h); }
        await sonHak(A, B);
        await harfler(B.p, 'Z');
    }, '.mp-game-over', ['Kazandın', 'önce yaktı'], '#mp-play-again'],
]) {
    test(`${slug}: iki sonuç da kalır; "Tekrar Oyna" ile kurulan yeni oda eski maçın saatiyle kapanmaz`, async ({ context }) => {
        const S = await ikiSayfa(context, slug), [A, B] = S, o = OYUNLAR[slug], oda = await macaGir(S, o, 'oda');
        await bitir(A, B, oda);
        await sonucKalir(S, kart, sozler, oda);
        const once = await say(A);
        for (const s of S) await s.p.locator(tekrar).click();
        const yeni = await macaGir(S, o, 'oda');
        expect((await say(A)).dinleyici - once.dinleyici, 'yeniden oynarken de bir kez kurulur').toBe(1);
        await o.sur(A, B, yeni);
        hatasiz(S);
    });
}

test('biten maçtan 5 saniye geçmeden kurulan yeni maç kapanmaz', async ({ context }) => {
    const S = await ikiSayfa(context, 'penalti-mp'), [A, B] = S, o = OYUNLAR['penalti-mp'], oda = await macaGir(S, o, 'oda');
    await yaz(A, `lobbies/${oda}/winner`, 'host');
    await yaz(A, `lobbies/${oda}/state`, 'FINISHED');
    for (const s of S) await s.p.locator('#mp-play-again').click();
    const yeni = await macaGir(S, o, 'oda');
    await A.p.waitForTimeout(5500);
    expect(await veri(A, `lobbies/${oda}`), 'eski oda silindi').toBe(null);
    expect(await veri(A, `lobbies/${yeni}/state`), 'yeni oda duruyor').toBe('PLAYING');
    await o.sur(A, B, yeni);
    hatasiz(S);
});

test('listeden katılırken çift dokunmak ya da dolu odadan sonra başka oda seçmek oyunu iki kez kurmaz', async ({ context }) => {
    const S = await ikiSayfa(context, 'satranc'), [A, B] = S;
    // Kapanmış oda listede kalmış: önce ona dokunulur
    await yaz(B, 'lobbies/KAPAN', { id: 'KAPAN', gameType: 'satranc', state: 'WAITING', hostName: 'Can', hostId: 'P1', guestId: 'P2', presence: { host: true }, createdAt: Date.now() });
    await A.p.locator('.lobby-name-input').fill('Ada');
    await A.p.locator('.lobby-btn-create').first().click();
    await A.p.locator('.lobby-submit-btn').click();
    await A.p.waitForSelector('.lobby-code');
    const oda = await A.p.locator('.lobby-code').textContent();
    await expect.poll(() => veri(B, `lobbies/${oda}/presence/host`)).toBe(true);
    await B.p.locator('.lobby-btn-join').first().click();
    await B.p.locator('.lobby-join-btn[data-id="KAPAN"]').click();
    await expect(B.p.locator('.lobby-error-toast')).toHaveText('Bu odaya senden önce biri katıldı');
    await B.p.locator(`.lobby-join-btn[data-id="${oda}"]`).evaluate((e) => { e.click(); e.click(); });
    for (const s of [B, A]) { await expect(s.p.locator('.st-mp .chess-board')).toBeVisible(); expect((await say(s)).kurulum, s.ad).toBe(1); }
    await hamleler(A, B, 'e2e4 d7d5 e4d5');
    await expect(B.p.locator('.chess-player-info.opponent .chess-captured > *')).toHaveCount(1);
    hatasiz(S);
});

test('rakip kopunca "ayrıldı" bir kez söylenir: 20 saniyelik kurucu denetimi ikinci kez söylemez', async ({ page, context }) => {
    await disariKapali(context);
    await seedGuest(context, []);
    await context.addInitScript(fakeFirebaseScript());
    await page.clock.install();
    await page.goto('/');
    await page.evaluate(async () => {
        window.__ayrildi = [];
        window.__rtdb.set('lobbies/ABCDE', { id: 'ABCDE', gameType: 'penalti-mp', state: 'WAITING', hostName: 'Ada', hostId: 'P1', currentShooter: 'host', presence: { host: true } });
        await Multiplayer.connect();
        Multiplayer.on('OPPONENT_LEFT', (d) => window.__ayrildi.push(d.reason));
        await Multiplayer.send('JOIN_LOBBY', { lobbyId: 'ABCDE' });
    });
    await expect.poll(() => page.evaluate(() => window.__rtdb.get('lobbies/ABCDE/presence/guest'))).toBe(true);
    await page.evaluate(() => window.__rtdb.set('lobbies/ABCDE/presence/host', null));
    await page.clock.fastForward(11000);
    await expect.poll(() => page.evaluate(() => window.__ayrildi)).toEqual(['presence_lost']);
    await page.clock.fastForward(15000);
    expect(await page.evaluate(() => window.__ayrildi)).toEqual(['presence_lost']);
});
