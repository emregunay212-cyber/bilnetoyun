/* On Parmak — mini oyunlar 1: Ponpon Yolu (iç ad balon) ve Dev Yumak (iç ad canavar), tarayıcı */
'use strict';

const { opBolumSec, OP_SLUG, opTest, OP_BOLUMLER, OP_N, opOyun, opPicker, opAc, opYaz, OP_BALON1, OP_BALON2, opBalon, OP_RAF, opOyunBitene, opGorun, OP_CANAVAR, opCanavar, opCanavarSonra, opM, expect } = require('./helpers/on-parmak');

opTest.describe('OnParmak — Ponpon Yolu (oyun bölümü)', () => {
    opTest('kazanma: metin yazılır → canlı biter → yıldız (hız şartı yok); sahne harfleri içerikten, klavye küçük', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALON1);
        const b = OP_BOLUMLER[OP_BALON1 - 1];
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await expect(opOyun(page)).toHaveAttribute('data-tur', 'oyun');
        await expect(opBalon(page)).toHaveAttribute('data-can', '3');
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[0]);
        // Sıradaki tuş ekran klavyesinde yanar
        const kod = await page.evaluate((ch) => window.KlavyeDizilim.tusOf(ch).code, b.metin[0]);
        await expect(page.locator('.op-tus[data-code="' + kod + '"]')).toHaveClass(/is-hedef/);
        // Gösteride klavye küçülür, yer sahnenin: sahne klavye ile kuklalardan yüksek
        expect((await opBalon(page).boundingBox()).height).toBeGreaterThan((await page.locator('.op-ekran').boundingBox()).height);
        const n = await opYaz(page, 'oyun', 400);
        expect(n).toBe(b.metin.length);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opBalon(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', '3');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_BALON1 + ' tamam!');
        await expect(page.locator('.op-serit .op-yildiz.is-kazanildi')).toHaveCount(3);
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', (OP_BALON1 + 1) + '/' + OP_N);
        await expect(opBalon(page)).toHaveCount(0);
        errors.assertClean();
    });

    opTest('yavaş ama doğru: birkaç doğru basış, sonra canlar biter → en çok 1 yıldız, akış sonraki bölüme geçer', async ({ page, errors }) => {
        opTest.setTimeout(120000);
        await opAc(page, OP_BALON1);
        const b = OP_BOLUMLER[OP_BALON1 - 1];
        for (let i = 0; i < 3; i++) await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[3]);
        await opOyunBitene(page);
        await expect(opBalon(page)).toHaveAttribute('data-can', '0');
        await expect(opBalon(page)).toHaveAttribute('data-bitti', 'canlar');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', '1');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_BALON1 + ' bitti');
        await expect(page.locator('.op-serit .op-yildiz.is-kazanildi')).toHaveCount(1);
        await expect(page.locator('.op-serit__alt')).toContainText('canlar');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', (OP_BALON1 + 1) + '/' + OP_N);
        errors.assertClean();
    });

    opTest('hiç basmadan canlar biter → tekrar (önce %80 kuralı); aynı bölüm 3 canla baştan', async ({ page, errors }) => {
        opTest.setTimeout(120000);
        await opAc(page, OP_BALON1);
        await opOyunBitene(page);
        await expect(opBalon(page)).toHaveAttribute('data-bitti', 'canlar');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', 'tekrar');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bir daha deneyelim');
        await expect(page.locator('.op-serit__alt')).toHaveText('doğruluk %0, hedef %80');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', OP_BALON1 + '/' + OP_N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await expect(opBalon(page)).toHaveAttribute('data-can', '3');
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', OP_BOLUMLER[OP_BALON1 - 1].metin[0]);
        errors.assertClean();
    });

    opTest('rastgele basma (doğruluk < %80) canlı bitse de tekrar', async ({ page, errors }) => {
        await opAc(page, OP_BALON1);
        // Her harften önce bir yanlış harf: doğruluk %50; yanlış basış ilerletmez, hedef ponponun harfi büyür
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen === 'f' ? 'j' : 'f'));
        await expect(page.locator('.op-balon__b.is-hedef')).toHaveClass(/is-yanlis/);
        await page.evaluate(() => {
            const r = document.querySelector('.op-oyun');
            window.__opBas(r.dataset.beklenen);
            for (let n = 0; n < 200 && r.dataset.mod === 'oyun'; n++) {
                window.__opBas(r.dataset.beklenen === 'f' ? 'j' : 'f');
                if (r.dataset.mod === 'oyun') window.__opBas(r.dataset.beklenen);
            }
        });
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opBalon(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', 'tekrar');
        await expect(page.locator('.op-serit__alt')).toHaveText('doğruluk %50, hedef %80');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', OP_BALON1 + '/' + OP_N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        errors.assertClean();
    });

    opTest('sekme gizlenince oyun durur; görünür olunca "Devam etmek için bir tuşa bas"; devam tuşu sayılmaz', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALON1);
        const b = OP_BOLUMLER[OP_BALON1 - 1];
        await page.evaluate(() => { window.__opBas(document.querySelector('.op-oyun').dataset.beklenen); window.__opBas(document.querySelector('.op-oyun').dataset.beklenen); });
        await page.clock.runFor(500);
        await opGorun(page, 'hidden');
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'gizli');
        const konum = () => page.locator('.op-balon__oyuncu').getAttribute('transform');
        const once = await konum();
        await page.clock.runFor(20000);                        // gizliyken ponpon alçalmaz, can gitmez
        expect(await konum()).toBe(once);
        await opGorun(page, 'visible');
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'devam-bekliyor');
        await expect(page.locator('.op-mini__devam')).toBeVisible();
        await expect(page.locator('.op-mini__devam')).toContainText('Devam etmek için bir tuşa bas');
        await page.clock.runFor(5000);
        expect(await konum()).toBe(once);
        await expect(opBalon(page)).toHaveAttribute('data-can', '3');
        // Devam tuşu: YANLIŞ harf — sayılsaydı doğruluk %100 olmazdı; hedef de değişmez
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen === 'f' ? 'j' : 'f'));
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'calisiyor');
        await expect(page.locator('.op-mini__devam')).toBeHidden();
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[2]);
        await opYaz(page, 'oyun', 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTest('Caps Lock açıkken oyun durur (can gitmez, ponpon alçalmaz, basış sayılmaz); kapanınca hemen sürer', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALON1);
        const b = OP_BOLUMLER[OP_BALON1 - 1];
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await page.clock.runFor(300);
        const konum = () => page.locator('.op-balon__oyuncu').getAttribute('transform');
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: true }));
        await expect(page.locator('.op-caps')).toBeVisible();
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'duraklatildi');
        const once = await konum();
        await page.clock.runFor(20000);
        expect(await konum()).toBe(once);
        await expect(opBalon(page)).toHaveAttribute('data-can', '3');
        await page.evaluate((ch) => window.__opBas(ch, { caps: true }), b.metin[1]);        // Caps açıkken: sayılmaz
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[1]);
        await expect(page.locator('.op-mini__devam')).toBeHidden();                        // devam tuşu istenmez
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));
        await expect(page.locator('.op-caps')).toBeHidden();
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'calisiyor');            // hemen sürer
        await page.clock.runFor(2000);
        expect(await konum()).not.toBe(once);                                                // alçalma sürüyor
        await opYaz(page, 'oyun', 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTest('sekme dönüşünde Caps Lock açıksa Caps tuşu ve harfler oyunu sürdürmez; Caps kapanınca tuşla sürer', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALON1);
        const b = OP_BOLUMLER[OP_BALON1 - 1];
        await page.clock.runFor(300);
        await opGorun(page, 'hidden');
        await opGorun(page, 'visible');
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'devam-bekliyor');
        const konum = () => page.locator('.op-balon__oyuncu').getAttribute('transform');
        const once = await konum();
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: true }));   // Caps tuşu (açtı): sürdürmez
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'devam-bekliyor');
        await page.evaluate((ch) => window.__opBas(ch, { caps: true }), b.metin[0]);       // harf de sürdürmez, sayılmaz
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'devam-bekliyor');
        await page.clock.runFor(10000);
        expect(await konum()).toBe(once);
        await expect(opBalon(page)).toHaveAttribute('data-can', '3');
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[0]);
        // Caps'i kapatan tuş: Caps artık kapalı → devam tuşu sayılır (yutulur, sayılmaz)
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));
        await expect(opBalon(page)).toHaveAttribute('data-durum', 'calisiyor');
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[0]);
        await opYaz(page, 'oyun', 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTest('rAF: oyun sürerken bekleyen kare ve ResizeObserver var; oyundan sonraki bölüme geçişte ikisi de 0', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALON1, OP_N, (p) => p.addInitScript(OP_RAF));
        await page.clock.runFor(200);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.__opDinleyiciSayisi('visibilitychange'))).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(1);
        // Oyun bölümünden sonraki bölüme geçişte de oyun durur (kazan → şerit → sonraki bölüm)
        await opYaz(page, 'oyun', 0);
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', (OP_BALON1 + 1) + '/' + OP_N);
        await page.clock.runFor(200);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(0);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBe(0);
        errors.assertClean();
    });

    opTest('rAF: oyun ortasında hub\'a dönünce bekleyen kare 0, dinleyiciler açılış öncesine döner', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await page.clock.install({ time: new Date('2026-10-19T09:00:00Z') });
        await page.addInitScript(OP_RAF);
        await page.goto('/?oyun=' + OP_SLUG);
        await expect(opPicker(page)).toBeVisible();
        await page.keyboard.press('Shift');                     // mobile-utils'in tek seferlik yakalayıcısı sökülsün
        await page.clock.runFor(500);
        const once = await page.evaluate(() => ({ k: window.__opKeydownSayisi(), v: window.__opDinleyiciSayisi('visibilitychange'), raf: window.__opRafBekleyen() }));
        await opBolumSec(page, OP_BALON1);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await page.clock.runFor(300);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBeGreaterThan(once.raf);
        await page.locator('#game-home').click();
        await page.clock.runFor(1000);
        await expect(page.locator('#hub')).toBeVisible();
        await page.clock.runFor(1000);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBe(0);
        expect(await page.evaluate(() => window.__opKeydownSayisi())).toBe(once.k);
        expect(await page.evaluate(() => window.__opDinleyiciSayisi('visibilitychange'))).toBe(once.v);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(0);
        errors.assertClean();
    });

    opTest('aynı tohum (bölüm numarası) iki açılışta aynı sahne ve aynı ilk hedef dizisi; başka bölüm başka sahne', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        // İlk açılış derin bağlantıyla; sonrakiler hub'a dönüp kartla (aynı sayfa, modül yeniden init)
        let ilk = true;
        const iz = async (p, no) => {
            if (ilk) { ilk = false; await opAc(p, no); } else {
                await p.locator('#game-home').click();
                await p.clock.runFor(1000);
                await p.locator('.game-card[data-game="on-parmak"]').first().click();
                await p.clock.runFor(500);
                await expect(opPicker(p)).toBeVisible();
                await opBolumSec(p, no);
                await expect(opOyun(p)).toHaveAttribute('data-bolum', no + '/' + OP_N);
            }
            const sahne = await p.locator('.op-balon__b[data-harf]').evaluateAll((d) => d.map((g) => g.dataset.harf + ':' + g.dataset.yuk + ':' + g.dataset.renk));
            const tohum = await p.locator('.op-balon').getAttribute('data-tohum');
            const hedefler = await p.evaluate(() => {
                const r = document.querySelector('.op-oyun');
                const d = [];
                for (let n = 0; n < 6; n++) { d.push(r.dataset.beklenen); window.__opBas(r.dataset.beklenen); }
                return d;
            });
            return { sahne, tohum, hedefler };
        };
        const a = await iz(page, OP_BALON1);
        const b = await iz(page, OP_BALON1);
        expect(a.tohum).toBe(String(OP_BALON1));
        expect(b).toEqual(a);
        expect(a.hedefler.join('')).toBe(OP_BOLUMLER[OP_BALON1 - 1].metin.slice(0, 6));
        const c = await iz(page, OP_BALON2);
        expect(c.tohum).toBe(String(OP_BALON2));
        const yer = (s) => s.slice(0, 20).map((x) => x.split(':').slice(1).join(':'));   // yükseklik:renk
        expect(yer(c.sahne)).not.toEqual(yer(a.sahne));
        errors.assertClean();
    });
});

// Normal hız yolu (prefers-reduced-motion yok): atlayış yayı, salınım, sallanma ve kamera yumuşatması açık
opTest.describe('OnParmak — Ponpon Yolu, normal hareket', () => {
    opTest.use({ reducedMotion: 'no-preference' });
    opTest('kazanma ve can kaybı normal hareket yolunda da aynı: canlı bitiş ≥ 1 yıldız; yastığa oturunca can gider, hedef ilerler', async ({ page, errors }) => {
        opTest.setTimeout(120000);
        await opAc(page, OP_BALON1);
        const b = OP_BOLUMLER[OP_BALON1 - 1];
        expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
        // Can kaybı: basmadan bekle → bir can gider, Tavşan sıradaki ponpona alınır (o harf atlanır)
        for (let i = 0; i < 60 && (await opBalon(page).getAttribute('data-can')) === '3'; i++) await page.clock.runFor(500);
        await expect(opBalon(page)).toHaveAttribute('data-can', '2');
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[1]);
        await expect(page.locator('.op-mini__can.is-gitti')).toHaveCount(1);
        await page.clock.runFor(700);                           // yastıktan kalkış biter
        await opYaz(page, 'oyun', 250);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opBalon(page)).toHaveAttribute('data-bitti', 'canli');
        expect(Number(await opOyun(page).getAttribute('data-sonuc'))).toBeGreaterThanOrEqual(1);
        errors.assertClean();
    });
});

opTest.describe('OnParmak — Dev Yumak (oyun bölümü)', () => {
    opTest('kazanma: kelimeler + Boşluk yazılır → her kelimede ip çekilir, yün çubuğu azalır, yumak geri yuvarlanır → canlı biter', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_CANAVAR);
        const b = OP_BOLUMLER[OP_CANAVAR - 1];
        const kelimeler = b.metin.split(' ');
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await expect(opCanavar(page)).toHaveAttribute('data-can', '3');
        await expect(opCanavar(page)).toHaveAttribute('data-saglik', String(kelimeler.length));
        await expect(page.locator('.op-canavar__dilim')).toHaveCount(kelimeler.length);
        await expect(page.locator('.op-canavar__guc')).toHaveAttribute('aria-label', 'Kalan yün: ' + kelimeler.length + ' / ' + kelimeler.length);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[0]);
        await expect(page.locator('.op-canavar__kutu.is-sira')).toHaveText(b.metin[0]);
        await expect(page.locator('.op-canavar__kutu--bosluk')).toHaveCount(1);
        const kod = await page.evaluate((ch) => window.KlavyeDizilim.tusOf(ch).code, b.metin[0]);
        await expect(page.locator('.op-tus[data-code="' + kod + '"]')).toHaveClass(/is-hedef/);
        expect((await opCanavar(page).boundingBox()).height).toBeGreaterThan((await page.locator('.op-ekran').boundingBox()).height);
        // Yumak yaklaşır; ilk kelimenin harfleri → beklenen Boşluk (elde ilmek), Boşluk → çekiş
        await page.clock.runFor(3000);
        const m0 = await opM(page);
        expect(m0).toBeLessThan(1);
        for (const ch of kelimeler[0]) await page.evaluate((c) => window.__opBas(c), ch);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', ' ');
        await expect(page.locator('.op-canavar__oyuncu')).toHaveClass(/is-hazir/);
        await expect(page.locator('.op-canavar__kutu.is-yazildi')).toHaveCount(kelimeler[0].length);
        await page.evaluate(() => window.__opBas(' '));
        await expect(opCanavar(page)).toHaveAttribute('data-saglik', String(kelimeler.length - 1));
        await expect(page.locator('.op-canavar__dilim.is-dolu')).toHaveCount(kelimeler.length - 1);
        await expect(opCanavar(page)).toHaveAttribute('data-kelime', '1');
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', kelimeler[1][0]);
        await expect(page.locator('.op-canavar__kutu:not(.op-canavar__kutu--bosluk)')).toHaveText([...kelimeler[1]]);
        await expect(page.locator('.op-canavar__yumak')).toHaveClass(/is-vuruldu/);   // azaltılmış harekette çekiş anında işler
        await page.clock.runFor(100);
        expect(await opM(page)).toBeCloseTo(Math.min(1, m0 + 0.5), 1);              // geri yuvarlandı
        // Son harften önce dur: son çekiş (yün biter) yumağı geri yuvarlamaz — küçülmüş hâlde yerinde kalır
        const kalan = b.metin.length - kelimeler[0].length - 1;
        const n = await opYaz(page, 'oyun', 300, 'tr', kalan - 1);
        expect(n).toBe(kalan - 1);
        const mSon = await opM(page);
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opCanavar(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(opCanavar(page)).toHaveAttribute('data-saglik', '0');
        await expect(opCanavar(page)).toHaveAttribute('data-can', '3');
        await page.clock.runFor(100);
        expect(await opM(page)).toBeCloseTo(mSon, 3);           // son çekiş geri yuvarlamadı
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', '3');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_CANAVAR + ' tamam!');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        await opCanavarSonra(page);
        errors.assertClean();
    });

    opTest('yavaş ama doğru: birkaç doğru basış, yumak 3 kez değer (ilerleme korunur) → en çok 1 yıldız, akış sürer', async ({ page, errors }) => {
        opTest.setTimeout(150000);
        await opAc(page, OP_CANAVAR);
        const b = OP_BOLUMLER[OP_CANAVAR - 1];
        for (let i = 0; i < 3; i++) await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[3]);
        // İlk temas: bir can gider, yumak başa yuvarlanır, kelime ve ilerleme yerinde kalır
        for (let i = 0; i < 80 && (await opCanavar(page).getAttribute('data-can')) === '3'; i++) await page.clock.runFor(1000);
        await expect(opCanavar(page)).toHaveAttribute('data-can', '2');
        await expect(page.locator('.op-mini__can.is-gitti')).toHaveCount(1);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[3]);
        await expect(opCanavar(page)).toHaveAttribute('data-kelime', '0');
        expect(await opM(page)).toBeGreaterThan(0.9);
        await opOyunBitene(page, 200);
        await expect(opCanavar(page)).toHaveAttribute('data-can', '0');
        await expect(opCanavar(page)).toHaveAttribute('data-bitti', 'canlar');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', '1');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_CANAVAR + ' bitti');
        await expect(page.locator('.op-serit .op-yildiz.is-kazanildi')).toHaveCount(1);
        await expect(page.locator('.op-serit__alt')).toContainText('canlar');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        await opCanavarSonra(page);
        errors.assertClean();
    });

    opTest('hiç basmadan canlar biter → tekrar (önce %80 kuralı); aynı bölüm 3 canla, tam yünle baştan', async ({ page, errors }) => {
        opTest.setTimeout(150000);
        await opAc(page, OP_CANAVAR);
        const b = OP_BOLUMLER[OP_CANAVAR - 1];
        await opOyunBitene(page, 200);
        await expect(opCanavar(page)).toHaveAttribute('data-bitti', 'canlar');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', 'tekrar');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bir daha deneyelim');
        await expect(page.locator('.op-serit__alt')).toHaveText('doğruluk %0, hedef %80');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', OP_CANAVAR + '/' + OP_N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await expect(opCanavar(page)).toHaveAttribute('data-can', '3');
        await expect(opCanavar(page)).toHaveAttribute('data-saglik', String(b.metin.split(' ').length));
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[0]);
        errors.assertClean();
    });

    opTest('rastgele basma (doğruluk < %80) canlı bitse de tekrar; yanlış basış ilerletmez, sıradaki kutu büyür', async ({ page, errors }) => {
        await opAc(page, OP_CANAVAR);
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen === 'f' ? 'j' : 'f'));
        await expect(page.locator('.op-canavar__kutu.is-sira')).toHaveClass(/is-yanlis/);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', OP_BOLUMLER[OP_CANAVAR - 1].metin[0]);
        await page.clock.runFor(400);
        await expect(page.locator('.op-canavar__kutu.is-yanlis')).toHaveCount(0);           // işaret kendiliğinden söner
        await page.evaluate(() => {
            const r = document.querySelector('.op-oyun');
            window.__opBas(r.dataset.beklenen);
            for (let n = 0; n < 400 && r.dataset.mod === 'oyun'; n++) {
                window.__opBas(r.dataset.beklenen === 'f' ? 'j' : 'f');
                if (r.dataset.mod === 'oyun') window.__opBas(r.dataset.beklenen);
            }
        });
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opCanavar(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', 'tekrar');
        await expect(page.locator('.op-serit__alt')).toHaveText('doğruluk %50, hedef %80');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', OP_CANAVAR + '/' + OP_N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        errors.assertClean();
    });

    opTest('sekme gizlenince durur; görünür olunca "Devam etmek için bir tuşa bas"; devam tuşu sayılmaz', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_CANAVAR);
        const b = OP_BOLUMLER[OP_CANAVAR - 1];
        await page.evaluate(() => { window.__opBas(document.querySelector('.op-oyun').dataset.beklenen); window.__opBas(document.querySelector('.op-oyun').dataset.beklenen); });
        await page.clock.runFor(500);
        await opGorun(page, 'hidden');
        await expect(opCanavar(page)).toHaveAttribute('data-durum', 'gizli');
        const once = await opM(page);
        await page.clock.runFor(30000);                        // gizliyken yumak yuvarlanmaz, can gitmez
        expect(await opM(page)).toBe(once);
        await opGorun(page, 'visible');
        await expect(opCanavar(page)).toHaveAttribute('data-durum', 'devam-bekliyor');
        await expect(page.locator('.op-mini__devam')).toBeVisible();
        await expect(page.locator('.op-mini__devam')).toContainText('Devam etmek için bir tuşa bas');
        await page.clock.runFor(5000);
        expect(await opM(page)).toBe(once);
        await expect(opCanavar(page)).toHaveAttribute('data-can', '3');
        // Devam tuşu: YANLIŞ harf — sayılsaydı doğruluk %100 olmazdı; hedef de değişmez
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen === 'f' ? 'j' : 'f'));
        await expect(opCanavar(page)).toHaveAttribute('data-durum', 'calisiyor');
        await expect(page.locator('.op-mini__devam')).toBeHidden();
        await expect(page.locator('.op-canavar__kutu.is-yanlis')).toHaveCount(0);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[2]);
        await page.clock.runFor(1000);
        expect(await opM(page)).toBeLessThan(once);            // yuvarlanma sürüyor
        await opYaz(page, 'oyun', 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTest('Caps Lock açıkken oyun durur (yumak yuvarlanmaz, can gitmez, basış sayılmaz); kapanınca hemen sürer', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_CANAVAR);
        const b = OP_BOLUMLER[OP_CANAVAR - 1];
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await page.clock.runFor(300);
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: true }));
        await expect(page.locator('.op-caps')).toBeVisible();
        await expect(opCanavar(page)).toHaveAttribute('data-durum', 'duraklatildi');
        const once = await opM(page);
        await page.clock.runFor(40000);
        expect(await opM(page)).toBe(once);
        await expect(opCanavar(page)).toHaveAttribute('data-can', '3');
        await page.evaluate((ch) => window.__opBas(ch, { caps: true }), b.metin[1]);        // Caps açıkken: sayılmaz
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', b.metin[1]);
        await expect(page.locator('.op-mini__devam')).toBeHidden();
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));
        await expect(page.locator('.op-caps')).toBeHidden();
        await expect(opCanavar(page)).toHaveAttribute('data-durum', 'calisiyor');
        await page.clock.runFor(2000);
        expect(await opM(page)).toBeLessThan(once);
        await opYaz(page, 'oyun', 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTest('rAF: oyun sürerken bekleyen kare + ResizeObserver; bitince oyun durur (RO 0, sahne yok)', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_CANAVAR, OP_N, (p) => p.addInitScript(OP_RAF));
        await page.clock.runFor(200);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.__opDinleyiciSayisi('visibilitychange'))).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(1);
        await opYaz(page, 'oyun', 0);
        await opCanavarSonra(page);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(0);
        errors.assertClean();
    });

    opTest('aynı tohum (bölüm numarası) iki açılışta aynı sahne ve aynı hedef dizisi; başka tohum başka sahne', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        let ilk = true;
        const iz = async (p, no) => {
            if (ilk) { ilk = false; await opAc(p, no); } else {
                await p.locator('#game-home').click();
                await p.clock.runFor(1000);
                await p.locator('.game-card[data-game="on-parmak"]').first().click();
                await p.clock.runFor(500);
                await expect(opPicker(p)).toBeVisible();
                await opBolumSec(p, no);
                await expect(opOyun(p)).toHaveAttribute('data-bolum', no + '/' + OP_N);
            }
            const kok = opCanavar(p);
            const sahne = { renk: await kok.getAttribute('data-renk'),
                sus: await p.locator('.op-canavar__sus').evaluateAll((d) => d.map((g) => g.dataset.x).join(',')) };
            const tohum = await kok.getAttribute('data-tohum');
            const hedefler = await p.evaluate(() => {
                const r = document.querySelector('.op-oyun');
                const d = [];
                for (let n = 0; n < 8; n++) { d.push(r.dataset.beklenen); window.__opBas(r.dataset.beklenen); }
                return d;
            });
            return { sahne, tohum, hedefler };
        };
        const a = await iz(page, OP_CANAVAR);
        const b = await iz(page, OP_CANAVAR);
        expect(a.tohum).toBe(String(OP_CANAVAR));
        expect(b).toEqual(a);
        expect(a.hedefler.join('')).toBe(OP_BOLUMLER[OP_CANAVAR - 1].metin.slice(0, 8));
        // Başka tohum: sahne değişir (oyun doğrudan, ayrı kapta kurulur ve durdurulur)
        const c = await page.evaluate(() => {
            const kap = document.createElement('div');
            kap.style.cssText = 'position:fixed;width:800px;height:320px;left:0;top:0';
            document.body.appendChild(kap);
            const oy = window.OnParmakOyunlari.canavar;
            oy.baslat(kap, { metin: 'fil dil', tohum: 999 }, { tus() {}, bitti() {} });
            const x = [...kap.querySelectorAll('.op-canavar__sus')].map((g) => g.dataset.x).join(',');
            oy.durdur();
            kap.remove();
            return x;
        });
        expect(c).not.toBe(a.sahne.sus);
        errors.assertClean();
    });
});

// Normal hız yolu: ilmek ipte koşar, yumak ezilip geri yuvarlanır, temasta yumuşakça başa döner
opTest.describe('OnParmak — Dev Yumak, normal hareket', () => {
    opTest.use({ reducedMotion: 'no-preference' });
    opTest('çekiş: ilmek ipte koşar (yumak bekler), varınca yumak geri yuvarlanır; temas → can gider, yumuşak başa dönüş; kazanma ≥ 1 yıldız', async ({ page, errors }) => {
        opTest.setTimeout(120000);
        await opAc(page, OP_CANAVAR);
        const b = OP_BOLUMLER[OP_CANAVAR - 1];
        const kelimeler = b.metin.split(' ');
        expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
        for (let i = 0; i < 60 && (await opCanavar(page).getAttribute('data-can')) === '3'; i++) await page.clock.runFor(500);
        await expect(opCanavar(page)).toHaveAttribute('data-can', '2');
        expect(await opM(page)).toBeLessThan(0.95);             // başa dönüş sürüyor (anında değil)
        await page.clock.runFor(900);
        expect(await opM(page)).toBeGreaterThan(0.95);
        await page.clock.runFor(8000);
        for (const ch of kelimeler[0]) await page.evaluate((c) => window.__opBas(c), ch);
        const m0 = await opM(page);
        await page.evaluate(() => window.__opBas(' '));
        await expect(opCanavar(page)).toHaveAttribute('data-saglik', String(kelimeler.length - 1));
        await expect(page.locator('.op-canavar__atislar > .op-canavar__ilmek')).toHaveCount(1);   // ipte koşuyor
        await expect(page.locator('.op-canavar__yumak')).not.toHaveClass(/is-vuruldu/);
        await page.clock.runFor(200);
        expect(await opM(page)).toBeCloseTo(m0, 2);             // ilmek yoldayken yumak bekler
        await page.clock.runFor(200);
        await expect(page.locator('.op-canavar__yumak')).toHaveClass(/is-vuruldu/);
        await expect(page.locator('.op-canavar__atislar > .op-canavar__ilmek')).toHaveCount(0);
        await page.clock.runFor(600);
        expect(m0).toBeLessThan(0.75);
        expect(await opM(page)).toBeCloseTo(Math.min(1, m0 + 0.5), 1);   // geri yuvarlandı (tavan 1; sekme bitti, yuvarlanma sürüyor)
        await opYaz(page, 'oyun', 250);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opCanavar(page)).toHaveAttribute('data-bitti', 'canli');
        expect(Number(await opOyun(page).getAttribute('data-sonuc'))).toBeGreaterThanOrEqual(1);
        errors.assertClean();
    });

    opTest('yanlış basışın sallanması sıradaki kutuya geçmez (280 ms içinde doğru basış)', async ({ page, errors }) => {
        await opAc(page, OP_CANAVAR);
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen === 'f' ? 'j' : 'f'));
        await page.clock.runFor(60);
        const ilk = page.locator('.op-canavar__kutu').nth(0);
        expect(await ilk.evaluate((e) => e.style.transform)).not.toBe('');                   // ilk kutu sallanıyor
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        for (let i = 0; i < 4; i++) {
            await page.clock.runFor(60);
            const d = await page.locator('.op-canavar__kutu').evaluateAll((k) => k.map((e) => e.style.transform + '|' + e.classList.contains('is-yanlis')));
            expect(d.every((x) => x === '|false'), d.join(' ')).toBe(true);
        }
        errors.assertClean();
    });

    opTest('rAF: oyun ortasında (ilmek yoldayken) hub\'a dönünce bekleyen kare 0, dinleyiciler açılış öncesine döner', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await page.clock.install({ time: new Date('2026-10-19T09:00:00Z') });
        await page.addInitScript(OP_RAF);
        await page.goto('/?oyun=' + OP_SLUG);
        await expect(opPicker(page)).toBeVisible();
        await page.keyboard.press('Shift');
        await page.clock.runFor(500);
        const once = await page.evaluate(() => ({ k: window.__opKeydownSayisi(), v: window.__opDinleyiciSayisi('visibilitychange'), raf: window.__opRafBekleyen() }));
        await opBolumSec(page, OP_CANAVAR);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await page.evaluate(() => { const r = document.querySelector('.op-oyun'); for (let i = 0; i < 6; i++) window.__opBas(r.dataset.beklenen); });
        await page.clock.runFor(150);
        await expect(page.locator('.op-canavar__atislar > .op-canavar__ilmek')).toHaveCount(1);   // ilmek gerçekten yolda
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBeGreaterThan(once.raf);
        await page.locator('#game-home').click();
        await page.clock.runFor(1000);
        await expect(page.locator('#hub')).toBeVisible();
        await page.clock.runFor(1000);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBe(0);
        expect(await page.evaluate(() => window.__opKeydownSayisi())).toBe(once.k);
        expect(await page.evaluate(() => window.__opDinleyiciSayisi('visibilitychange'))).toBe(once.v);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(0);
        await expect(opCanavar(page)).toHaveCount(0);
        errors.assertClean();
    });

});

// Sahne ölçüleri: oyun doğrudan, ayrı kapta kurulur (içerikten bağımsız boylar)
opTest.describe('OnParmak — Ponpon Yolu ve Dev Yumak: renk, boy, hız', () => {
    opTest('ponponun rengi harfi basan parmağın rengi (ekran klavyesindeki tuşla aynı)', async ({ page, errors }) => {
        await opAc(page, OP_BALON2);
        const d = await page.locator('.op-balon__b[data-harf]').evaluateAll((g) => g.map((b) => ({ harf: b.dataset.harf, renk: b.dataset.renk,
            parmak: window.KlavyeDizilim.parmaklarOf(b.dataset.harf).at(-1) })));
        const renk = { 'sol-serce': '0', 'sag-serce': '0', 'sol-yuzuk': '1', 'sag-yuzuk': '1', 'sol-orta': '2', 'sag-orta': '2', 'sol-isaret': '3', 'sag-isaret': '4' };
        expect(new Set(d.map((x) => x.renk)).size).toBeGreaterThan(3);
        for (const x of d) expect(x.renk, x.harf + ' → ' + x.parmak).toBe(renk[x.parmak]);
        errors.assertClean();
    });

    for (const [ad, ekran, w, h, oph] of [['1366×270', [1366, 625], 1366, 270, 569], ['1920×420', [1920, 945], 1920, 420, 889], ['390×240', [390, 664], 390, 240, 608], ['844×170', [844, 390], 844, 170, 344], ['844×148', [844, 390], 844, 148, 344], ['568×95', [568, 274], 568, 95, 228]]) {
        opTest('sahne ' + ad + ': harf en az 14 px; can ve sayaç sıradaki ponponu, Tavşan\'ı ve kelimeyi örtmez', async ({ page, errors }) => {
            await page.setViewportSize({ width: ekran[0], height: ekran[1] });
            await opAc(page, OP_BALON1);
            const r = await page.evaluate(([w, h, oph]) => {
                const kap = document.createElement('div');
                kap.className = 'op-oyun';
                kap.dataset.tur = 'oyun';
                kap.style.cssText = 'position:fixed;display:block;margin:0;left:0;top:0;width:' + w + 'px;height:' + h + 'px;--op-h:' + oph + 'px';
                document.body.appendChild(kap);
                const kutu = (e) => { const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom }; };
                const kesisir = (a, b) => a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5;
                const hud = () => [...kap.querySelectorAll('.op-mini__hud > *')].map(kutu);
                const O = window.OnParmakOyunlari, bos = { tus() {}, bitti() {} }, d = {};
                O.balon.durdur();
                O.balon.baslat(kap, { metin: 'asdfjklşasdf', tohum: 7 }, bos);
                const kat = kap.querySelector('.op-balon__svg').getScreenCTM().a;
                d.harf = [...kap.querySelectorAll('.op-balon__harf')].map((t) => parseFloat(getComputedStyle(t).fontSize) * kat);
                const hedef = kutu(kap.querySelector('.is-hedef .op-balon__govde')), ilk = kutu(kap.querySelector('.op-balon__b--bos .op-balon__govde'));
                d.balon = hud().map((q) => kesisir(q, hedef) || kesisir(q, ilk));
                d.icinde = hedef.x >= 0 && hedef.r <= w && hedef.y >= 0 && hedef.b <= h;
                O.balon.durdur();
                O.canavar.baslat(kap, { metin: 'bilgisayar gökkuşağı', tohum: 7 }, bos);
                const k = kap.querySelector('.op-canavar__kelime'), kr = kutu(k), yr = kutu(kap.querySelector('.op-canavar__yumak-govde'));
                d.kutu = parseFloat(getComputedStyle(kap.querySelector('.op-canavar__kutu')).fontSize);
                d.canavar = hud().map((q) => kesisir(q, kr));
                d.kelime = kr.x >= 0 && kr.r <= w && !kesisir(kr, yr);
                O.canavar.durdur();
                kap.remove();
                return d;
            }, [w, h, oph]);
            expect(Math.min(...r.harf)).toBeGreaterThanOrEqual(14);
            expect(r.kutu).toBeGreaterThanOrEqual(14);
            expect(r.balon, 'Ponpon Yolu: HUD ile çakışma').toEqual([false, false]);
            expect(r.icinde, 'sıradaki ponpon sahnenin içinde').toBe(true);
            expect(r.canavar, 'Dev Yumak: HUD ile çakışma').toEqual([false, false]);
            expect(r.kelime, 'kelime sahneye sığar, yumağın üstüne binmez').toBe(true);
            errors.assertClean();
        });
    }

    opTest('hizKat: yavaş yazan çocukta yumak daha yavaş gelir', async ({ page, errors }) => {
        await opAc(page, OP_CANAVAR);
        const yol = async (hizKat) => {
            await page.evaluate((k) => {
                const O = window.OnParmakOyunlari.canavar, kap = document.querySelector('.op-alan--oyun');
                O.baslat(kap, { metin: 'dalga silgi', tohum: 3, hizKat: k }, { tus() {}, bitti() {} });
            }, hizKat);
            await page.clock.runFor(4000);
            return 1 - await opM(page);
        };
        const tam = await yol(1), yavas = await yol(0.6);
        expect(tam).toBeGreaterThan(0.05);
        expect(yavas / tam).toBeCloseTo(0.6, 1);
        await page.evaluate(() => window.OnParmakOyunlari.canavar.durdur());
        errors.assertClean();
    });
});
