/* On Parmak — mini oyunlar 2: Fener Gecesi (iç ad baloncuk) ve Peynir Nöbeti (iç ad elma), tarayıcı */
'use strict';

const { loadOyunOrtak, OP_SLUG, opTest, opTestElma, OP_N, opOyun, opPicker, opAc, opBolumSec, OP_RAF, opOyunBitene, opGorun, OP_BALONCUK, OP_BALONCUK_B, OP_BALONCUK_K, opBaloncuk, opBlc, opBaloncukSonra, opYanlisBas, opCokYaz, opYarimYaz, opBaloncukPlan, OP_ELMA, OP_ELMA_N, OP_ELMA_K, opElma, opSnc, opElmaSonra, opElmaYaz, opElmaAc, opKesisir, expect } = require('./helpers/on-parmak');

opTest.describe('OnParmak — Fener Gecesi (oyun bölümü)', () => {
    opTest('kazanma: ilk harf kilitler, kelime bitince fener yanar, yenisi doğar → liste biter, canlı → 3 yıldız', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALONCUK);
        const k = OP_BALONCUK_K;
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await expect(opBaloncuk(page)).toHaveAttribute('data-can', '3');
        await expect(page.locator('.op-mini__can')).toHaveCount(3);
        await expect(page.locator('.op-baloncuk__ilerleme')).toHaveAttribute('aria-label', 'Kelime: 0 / ' + k.length + ', yanan fener: 0');
        await expect(page.locator('.op-baloncuk__ilerleme')).toHaveText('0/' + k.length);
        // İki başlangıç baloncuğu da çayırın üstünde (seçilebilir)
        await expect(page.locator('.op-baloncuk__b[data-gorunur="1"]')).toHaveCount(2);
        await expect(page.locator('.op-ilerleme__ad')).toHaveText('Fener Gecesi: orta sıra');
        expect((await opBlc(page)).map((b) => b.k)).toEqual(k.slice(0, 2));
        // Kilitsiz: beklenen = en acil (tepeye en yakın) baloncuğun ilk harfi; klavyede o tuş yanar
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][0]);
        const kod = await page.evaluate((ch) => window.KlavyeDizilim.tusOf(ch).code, k[0][0]);
        await expect(page.locator('.op-tus[data-code="' + kod + '"]')).toHaveClass(/is-hedef/);
        // Oyun bölümünde klavye küçülür (tuş adımı 0,086 × yükseklik; yazma bölümünde 0,105): sahneye yer kalır
        const opH = (await opOyun(page).boundingBox()).height;
        expect((await page.locator('.op-ekran').boundingBox()).width).toBeLessThanOrEqual(opH * 0.086 * 14 + 2);
        await page.clock.runFor(2000);
        const b0 = await opBlc(page);
        expect(b0[0].p).toBeGreaterThan(0.32);                  // süzülüyor
        expect(b0[0].p).toBeGreaterThan(b0[1].p);
        // İlk harf → kilit; sıradaki harf altı çizili, diğer baloncuklar soluk; Boşluk beklenmez
        await page.evaluate((c) => window.__opBas(c), k[0][0]);
        await expect(opBaloncuk(page)).toHaveAttribute('data-kilit', '0');
        await expect(page.locator('.op-baloncuk__b.is-kilitli')).toHaveAttribute('data-kelime', k[0]);
        await expect(page.locator('.op-baloncuk__b.is-kilitli tspan.is-sira')).toHaveText(k[0][1]);
        await expect(page.locator('.op-baloncuk__b.is-kilitli tspan.is-yazildi')).toHaveCount(1);
        await expect(opBaloncuk(page)).toHaveClass(/is-kilitli/);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][1]);
        for (const ch of [...k[0]].slice(1)) await page.evaluate((c) => window.__opBas(c), ch);
        // Patladı: sayılır, kilit düşer, eksilen yerine sıradaki kelime hemen doğar (eşzamanlı ≥ 2)
        await expect(opBaloncuk(page)).toHaveAttribute('data-patlayan', '1');
        await expect(opBaloncuk(page)).toHaveAttribute('data-kilit', '');
        await expect(page.locator('.op-baloncuk__pop')).toHaveCount(1);
        await expect(page.locator('.op-baloncuk__pop .op-mini__tik')).toHaveCount(1);    // renk dışı isabet: onay işareti
        await expect(page.locator('.op-baloncuk__yanan')).toHaveCount(1);                // fener yandı, gökteki diziye katılır
        await expect(page.locator('.op-baloncuk__zurafa')).toHaveAttribute('data-ad', 'zurafa_degnek');
        expect((await opBlc(page)).map((b) => b.k)).toEqual(k.slice(1, 3));
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[1][0]);
        await page.clock.runFor(400);
        await expect(page.locator('.op-baloncuk__pop')).toHaveCount(0);
        await opCokYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opBaloncuk(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(opBaloncuk(page)).toHaveAttribute('data-patlayan', String(k.length));
        await expect(page.locator('.op-baloncuk__ilerleme')).toHaveText(k.length + '/' + k.length);
        await expect(opBaloncuk(page)).toHaveAttribute('data-can', '3');
        await expect(page.locator('.op-baloncuk__b')).toHaveCount(0);
        await expect(page.locator('.op-baloncuk__yanan')).toHaveCount(k.length);
        await expect(page.locator('.op-baloncuk__zurafa')).toHaveAttribute('data-ad', 'zurafa_sevin');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', '3');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_BALONCUK + ' tamam!');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        await opBaloncukSonra(page);
        errors.assertClean();
    });

    opTest('yavaş ama doğru: kilitli baloncuk kaçar (can + kilit gider), 3 kaçış → en çok 1 yıldız, akış sürer', async ({ page, errors }) => {
        opTest.setTimeout(150000);
        await opAc(page, OP_BALONCUK);
        const k = OP_BALONCUK_K;
        await page.evaluate(() => { const r = document.querySelector('.op-oyun'); window.__opBas(r.dataset.beklenen); window.__opBas(r.dataset.beklenen); });
        await expect(opBaloncuk(page)).toHaveAttribute('data-kilit', '0');
        for (let i = 0; i < 80 && (await opBaloncuk(page).getAttribute('data-can')) === '3'; i++) await page.clock.runFor(1000);
        await expect(opBaloncuk(page)).toHaveAttribute('data-can', '2');
        await expect(page.locator('.op-mini__can.is-gitti')).toHaveCount(1);
        await expect(opBaloncuk(page)).toHaveAttribute('data-kilit', '');        // kilitli baloncuk kaçtı
        await expect(page.locator('.op-baloncuk__b[data-sira="0"]')).toHaveCount(0);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[1][0]);    // sıradaki en acil
        await opOyunBitene(page, 200);
        await expect(opBaloncuk(page)).toHaveAttribute('data-can', '0');
        await expect(opBaloncuk(page)).toHaveAttribute('data-bitti', 'canlar');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', '1');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_BALONCUK + ' bitti');
        await expect(page.locator('.op-serit .op-yildiz.is-kazanildi')).toHaveCount(1);
        await expect(page.locator('.op-serit__alt')).toContainText('canlar');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        await opBaloncukSonra(page);
        errors.assertClean();
    });

    opTest('hiç basmadan 3 baloncuk kaçar → tekrar (önce %80 kuralı); aynı bölüm 3 canla, ilk iki kelimeyle baştan', async ({ page, errors }) => {
        opTest.setTimeout(150000);
        await opAc(page, OP_BALONCUK);
        await opOyunBitene(page, 200);
        await expect(opBaloncuk(page)).toHaveAttribute('data-bitti', 'canlar');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', 'tekrar');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bir daha deneyelim');
        await expect(page.locator('.op-serit__alt')).toHaveText('doğruluk %0, hedef %80');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', OP_BALONCUK + '/' + OP_N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await expect(opBaloncuk(page)).toHaveAttribute('data-can', '3');
        expect((await opBlc(page)).map((b) => b.k)).toEqual(OP_BALONCUK_K.slice(0, 2));
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', OP_BALONCUK_B.metin[0]);
        errors.assertClean();
    });

    opTest('rastgele basma (doğruluk < %80) canlı bitse de tekrar', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALONCUK);
        await opYarimYaz(page);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opBaloncuk(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', 'tekrar');
        await expect(page.locator('.op-serit__alt')).toHaveText('doğruluk %50, hedef %80');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', OP_BALONCUK + '/' + OP_N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        errors.assertClean();
    });

    opTest('ilk harf: kilitsizken eşleşmeyen harf hata; aynı harfle başlayanlardan tepeye en yakını kilitlenir; kilitliyken yanlış harf (öbürünün ilk harfi de) hata, kilit sürer', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALONCUK);
        await page.clock.runFor(1500);
        // Kilitsiz, hiçbir baloncuğun ilk harfi değil → hata, kilit yok
        await opYanlisBas(page);
        await expect(opBaloncuk(page)).toHaveAttribute('data-kilit', '');
        await expect(page.locator('.op-baloncuk__b.is-kilitli')).toHaveCount(0);
        // Aynı ilk harfli en az iki baloncuk: en yüksek p olan kilitlenmeli
        const once = await opBlc(page);
        const harf = [...new Set(once.map((b) => b.k[0]))].find((h) => once.filter((b) => b.k[0] === h).length >= 2);
        expect(harf, 'aynı ilk harfli iki baloncuk (içerik: ' + OP_BALONCUK_B.metin + ')').toBeTruthy();
        const adaylar = once.filter((b) => b.k[0] === harf).sort((a, b) => b.p - a.p);
        expect(adaylar[0].p).toBeGreaterThan(adaylar[1].p);
        await page.evaluate((c) => window.__opBas(c), harf);
        await expect(opBaloncuk(page)).toHaveAttribute('data-kilit', String(adaylar[0].sira));
        await expect(page.locator('.op-baloncuk__b.is-kilitli')).toHaveCount(1);
        await expect(page.locator('.op-baloncuk__b.is-kilitli')).toHaveAttribute('data-sira', String(adaylar[0].sira));
        // Kilitliyken öbür baloncuğun ilk harfi (sıradaki harf değil) → hata; kilit ve ilerleme yerinde
        const sira = adaylar[0].k[1];
        expect(harf).not.toBe(sira);
        await page.evaluate((c) => window.__opBas(c), harf);
        await expect(page.locator('.op-baloncuk__b.is-kilitli')).toHaveAttribute('data-sira', String(adaylar[0].sira));
        await expect(page.locator('.op-baloncuk__b.is-kilitli tspan.is-sira')).toHaveClass(/is-yanlis/);
        await expect(page.locator('.op-baloncuk__b.is-kilitli tspan.is-yazildi')).toHaveCount(1);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', sira);
        await page.evaluate((c) => window.__opBas(c), sira);
        await expect(page.locator('.op-baloncuk__b.is-kilitli tspan.is-yazildi')).toHaveCount(2);
        await expect(page.locator('.op-baloncuk__b.is-kilitli tspan.is-yanlis')).toHaveCount(0);
        await opCokYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opBaloncuk(page)).toHaveAttribute('data-bitti', 'canli');
        // 2 hata; basış = metnin boşluksuz harf sayısı + 2
        const harfSayisi = OP_BALONCUK_K.join('').length;
        const yuzde = Math.floor((harfSayisi / (harfSayisi + 2)) * 100);
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %' + yuzde);
        errors.assertClean();
    });

    opTest('sekme gizlenince durur; görünür olunca "Devam etmek için bir tuşa bas"; devam tuşu sayılmaz', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALONCUK);
        const k = OP_BALONCUK_K;
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await page.clock.runFor(500);
        await opGorun(page, 'hidden');
        await expect(opBaloncuk(page)).toHaveAttribute('data-durum', 'gizli');
        const once = (await opBlc(page))[0].p;
        await page.clock.runFor(40000);                        // gizliyken baloncuklar yükselmez, kaçış yok
        expect((await opBlc(page))[0].p).toBe(once);
        await opGorun(page, 'visible');
        await expect(opBaloncuk(page)).toHaveAttribute('data-durum', 'devam-bekliyor');
        await expect(page.locator('.op-mini__devam')).toBeVisible();
        await expect(page.locator('.op-mini__devam')).toContainText('Devam etmek için bir tuşa bas');
        await page.clock.runFor(5000);
        expect((await opBlc(page))[0].p).toBe(once);
        await expect(opBaloncuk(page)).toHaveAttribute('data-can', '3');
        // Devam tuşu YANLIŞ harf: sayılsaydı doğruluk %100 olmazdı; yanlış işareti yok, kilit/hedef aynı
        await opYanlisBas(page);
        await expect(opBaloncuk(page)).toHaveAttribute('data-durum', 'calisiyor');
        await expect(page.locator('.op-mini__devam')).toBeHidden();
        await expect(page.locator('tspan.is-yanlis')).toHaveCount(0);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][1]);
        await page.clock.runFor(1000);
        expect((await opBlc(page))[0].p).toBeGreaterThan(once);
        await opCokYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTest('yalnız GÖRÜNÜR baloncuk seçilir: çayırın arkasındakinin ilk harfi kilitlemez, hata sayılır; çıkınca kilitlenir', async ({ page, errors }) => {
        opTest.setTimeout(120000);
        await opAc(page, OP_BALONCUK);
        // Çayırın arkasında, ilk harfi hiçbir görünür baloncuğunkiyle aynı olmayan bir baloncuk bekle
        const gizliAday = () => page.evaluate(() => {
            const b = [...document.querySelectorAll('.op-baloncuk__b')].map((g) => ({ k: g.dataset.kelime, sira: g.dataset.sira, gor: g.dataset.gorunur === '1' }));
            const gorunenIlk = new Set(b.filter((x) => x.gor).map((x) => [...x.k][0]));
            return b.find((x) => !x.gor && !gorunenIlk.has([...x.k][0])) || null;
        });
        let aday = null;
        for (let i = 0; i < 120 && !(aday = await gizliAday()); i++) await page.clock.runFor(250);
        expect(aday, 'çayırın arkasında ayrı ilk harfli baloncuk').toBeTruthy();
        const harf = [...aday.k][0];
        await expect(opOyun(page)).not.toHaveAttribute('data-beklenen', harf);       // görünmeyen vurgulanmaz
        await page.evaluate((c) => window.__opBas(c), harf);
        await expect(opBaloncuk(page)).toHaveAttribute('data-kilit', '');               // kilitlemedi
        await expect(page.locator('.op-tus.is-yanlis')).toHaveCount(1);                 // hata olarak işaretlendi
        // Çayırın üstüne çıkınca aynı harf kilitler (başka görünür eşi yoksa)
        const sel = '.op-baloncuk__b[data-sira="' + aday.sira + '"]';
        for (let i = 0; i < 200 && (await page.locator(sel).getAttribute('data-gorunur')) !== '1'; i++) await page.clock.runFor(100);
        await expect(page.locator(sel)).toHaveAttribute('data-gorunur', '1');
        // Çok hedef: kilitsiz basış, aday en acil olmayabilir → eşleşen görünür baloncuk kilitlenir (adayın ilk harfi tektir)
        const kilitliVarMi = await opBaloncuk(page).getAttribute('data-kilit');
        if (!kilitliVarMi) {
            await page.evaluate((c) => window.__opBas(c), harf);
            await expect(opBaloncuk(page)).toHaveAttribute('data-kilit', aday.sira);
        }
        await opCokYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        // Görünmeyene basış hata sayıldı (doğruluk < %100)
        await expect(page.locator('.op-serit__alt')).not.toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTest('Caps Lock açıkken oyun durur (baloncuk yükselmez, basış sayılmaz); kapanınca hemen sürer', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALONCUK);
        const k = OP_BALONCUK_K;
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await page.clock.runFor(300);
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: true }));
        await expect(page.locator('.op-caps')).toBeVisible();
        await expect(opBaloncuk(page)).toHaveAttribute('data-durum', 'duraklatildi');
        const once = (await opBlc(page))[0].p;
        await page.clock.runFor(60000);
        expect((await opBlc(page))[0].p).toBe(once);
        await expect(opBaloncuk(page)).toHaveAttribute('data-can', '3');
        await page.evaluate((ch) => window.__opBas(ch, { caps: true }), k[0][1]);        // Caps açıkken: sayılmaz
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][1]);
        await expect(page.locator('.op-mini__devam')).toBeHidden();
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));
        await expect(page.locator('.op-caps')).toBeHidden();
        await expect(opBaloncuk(page)).toHaveAttribute('data-durum', 'calisiyor');
        await page.clock.runFor(2000);
        expect((await opBlc(page))[0].p).toBeGreaterThan(once);
        await opCokYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTest('rAF: oyun sürerken bekleyen kare + ResizeObserver; bitince oyun durur (RO 0, sahne yok)', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_BALONCUK, OP_N, (p) => p.addInitScript(OP_RAF));
        await page.clock.runFor(200);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.__opDinleyiciSayisi('visibilitychange'))).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(1);
        await opCokYaz(page, 100);
        await opBaloncukSonra(page);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(0);
        errors.assertClean();
    });

    opTest('aynı tohum (bölüm numarası) iki açılışta aynı baloncuk sırası, şeritleri ve hedef dizisi; başka tohum başka sahne', async ({ page, errors }) => {
        opTest.setTimeout(120000);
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
            const tohum = await opBaloncuk(p).getAttribute('data-tohum');
            const yildizlar = await p.locator('.op-baloncuk__yildiz').evaluateAll((d) => d.map((g) => g.getAttribute('transform')).join('|'));
            // Doğuş sırası + şerit + yatay konum (dikey konum kare zamanlamasına göre birkaç birim oynar; karşılaştırılmaz)
            const konum = () => p.locator('.op-baloncuk__b').evaluateAll((d) => d.map((g) => g.dataset.sira + ':' + g.dataset.serit + '@' + /translate\(([-\d.]+)/.exec(g.getAttribute('transform'))[1]).join(','));
            const bas = await konum();
            // 12 doğru harf; görünür baloncuk yoksa (yeni doğan çayırın arkasında) saat ilerler
            const hedefler = [];
            for (let n = 0; n < 60 && hedefler.length < 12; n++) {
                const ch = await opOyun(p).getAttribute('data-beklenen');
                if (!ch) { await p.clock.runFor(250); continue; }
                hedefler.push(ch);
                await p.evaluate((c) => window.__opBas(c), ch);
            }
            const dogan = [];
            for (let i = 0; i < 20; i++) { await p.clock.runFor(1000); dogan.push(await konum()); }
            return { tohum, yildizlar, bas, hedefler, dogan, n: Number(await opBaloncuk(p).getAttribute('data-seritler')) };
        };
        const a = await iz(page, OP_BALONCUK);
        const b = await iz(page, OP_BALONCUK);
        expect(a.tohum).toBe(String(OP_BALONCUK));
        // Doğuş ANI kare evresine göre saniye sınırının öbür yanına düşebilir; sıra, şerit ve konum birebir aynı kalır
        const dogus = (x) => [...new Set(x.dogan.flatMap((k) => k.split(',').filter(Boolean)))];
        const da = dogus(a), db = dogus(b), ortakBoy = Math.min(da.length, db.length);
        expect({ ...b, dogan: null }).toEqual({ ...a, dogan: null });
        expect(Math.abs(da.length - db.length)).toBeLessThanOrEqual(1);
        expect(db.slice(0, ortakBoy)).toEqual(da.slice(0, ortakBoy));
        expect(a.hedefler.join('')).toBe(OP_BALONCUK_K.join('').slice(0, 12));
        // Şerit YALNIZ plandan (rng(tohum) + şerit sayısı): Node'da hesaplanan planla birebir; kare zamanlamasına,
        // doluluğa bakan bir seçim bu eşitliği bozar
        expect(a.n).toBeGreaterThanOrEqual(2);
        const plan = opBaloncukPlan(OP_BALONCUK, OP_BALONCUK_K, a.n);
        const gorulen = {};
        for (const kare of [a.bas, ...a.dogan]) for (const x of kare.split(',').filter(Boolean)) {
            const [sira, serit] = x.split('@')[0].split(':').map(Number);
            gorulen[sira] = serit;
        }
        expect(Object.keys(gorulen).length).toBeGreaterThan(4);
        for (const s of Object.keys(gorulen)) expect(gorulen[s], 'plan, sıra ' + s).toBe(plan[s]);
        // Zamanla baloncuk doğdu (doğuş sırası metin sırası; şerit tohumdan)
        const sonSiralar = a.dogan[a.dogan.length - 1].split(',').map((x) => Number(x.split(':')[0]));
        expect(Math.max(...sonSiralar)).toBeGreaterThan(4);
        const c = await page.evaluate(() => {
            const kap = document.createElement('div');
            kap.style.cssText = 'position:fixed;width:800px;height:360px;left:0;top:0';
            document.body.appendChild(kap);
            const oy = window.OnParmakOyunlari.baloncuk;
            oy.baslat(kap, { metin: 'hala daha', tohum: 999 }, { tus() {}, bitti() {} });
            const x = [...kap.querySelectorAll('.op-baloncuk__yildiz')].map((g) => g.getAttribute('transform')).join('|');
            oy.durdur();
            const bos = kap.childElementCount;
            kap.remove();
            return { x, bos };
        });
        expect(c.x.length).toBeGreaterThan(20);
        expect(c.x).not.toBe(a.yildizlar);
        expect(c.bos).toBe(0);
        errors.assertClean();
    });

    opTest('rAF: oyun ortasında hub\'a dönünce bekleyen kare 0, dinleyiciler açılış öncesine döner', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await page.clock.install({ time: new Date('2026-10-19T09:00:00Z') });
        await page.addInitScript(OP_RAF);
        await page.goto('/?oyun=' + OP_SLUG);
        await expect(opPicker(page)).toBeVisible();
        await page.keyboard.press('Shift');
        await page.clock.runFor(500);
        const once = await page.evaluate(() => ({ k: window.__opKeydownSayisi(), v: window.__opDinleyiciSayisi('visibilitychange'), raf: window.__opRafBekleyen() }));
        await opBolumSec(page, OP_BALONCUK);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await page.evaluate(() => { const r = document.querySelector('.op-oyun'); for (let i = 0; i < 2; i++) window.__opBas(r.dataset.beklenen); });
        await page.clock.runFor(150);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBeGreaterThan(once.raf);
        await page.locator('#game-home').click();
        await page.clock.runFor(1000);
        await expect(page.locator('#hub')).toBeVisible();
        await page.clock.runFor(1000);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBe(0);
        expect(await page.evaluate(() => window.__opKeydownSayisi())).toBe(once.k);
        expect(await page.evaluate(() => window.__opDinleyiciSayisi('visibilitychange'))).toBe(once.v);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(0);
        await expect(opBaloncuk(page)).toHaveCount(0);
        errors.assertClean();
    });
});

// Normal hız yolu: salınım, patlama halkası + damlalar, kaçış pufu, kazanınca kutlama baloncukları
opTest.describe('OnParmak — Fener Gecesi, normal hareket', () => {
    opTest.use({ reducedMotion: 'no-preference' });
    opTest('fenerler salınarak yükselir; yanma halkası genişleyip söner (kıvılcımlar); kaçan fener söner; kazanma ≥ 1 yıldız', async ({ page, errors }) => {
        opTest.setTimeout(120000);
        await opAc(page, OP_BALONCUK);
        const k = OP_BALONCUK_K;
        expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
        // Salınım: aynı şeritte x değişir; normal hız azaltılmıştan yüksek (1 sn'de > 0,04 p)
        const xOf = () => page.locator('.op-baloncuk__b[data-sira="0"]').evaluate((g) => Number(/translate\(([-\d.]+)/.exec(g.getAttribute('transform'))[1]));
        const p0 = (await opBlc(page))[0].p;
        const x0 = await xOf();
        await page.clock.runFor(1000);
        expect(Math.abs((await xOf()) - x0)).toBeGreaterThan(0.5);
        expect((await opBlc(page))[0].p - p0).toBeGreaterThan(0.04);
        // Patlama: halka + 8 damla, ~280 ms'de söner
        for (const ch of k[0]) await page.evaluate((c) => window.__opBas(c), ch);
        await expect(page.locator('.op-baloncuk__pop')).toHaveCount(1);
        await expect(page.locator('.op-baloncuk__damla')).toHaveCount(8);
        const rBas = await page.locator('.op-baloncuk__pop-halka').evaluate((c) => Number(c.getAttribute('r')));
        await page.clock.runFor(150);
        expect(await page.locator('.op-baloncuk__pop-halka').evaluate((c) => Number(c.getAttribute('r')))).toBeGreaterThan(rBas);
        await page.clock.runFor(300);
        await expect(page.locator('.op-baloncuk__pop')).toHaveCount(0);
        // Kaçış: fener yanmadan (kelimesiz) yükselip söner, Zürafa şaşırır
        for (let i = 0; i < 300 && (await opBaloncuk(page).getAttribute('data-can')) === '3'; i++) await page.clock.runFor(100);
        await expect(opBaloncuk(page)).toHaveAttribute('data-can', '2');
        await expect(page.locator('.op-baloncuk__puf .op-baloncuk__govde')).toHaveCount(1);
        await expect(page.locator('.op-baloncuk__puf text')).toHaveCount(0);
        await expect(page.locator('.op-baloncuk__zurafa')).toHaveAttribute('data-ad', 'zurafa_sasir');
        await page.clock.runFor(500);
        await expect(page.locator('.op-baloncuk__puf')).toHaveCount(0);
        await opCokYaz(page, 250);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opBaloncuk(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(page.locator('.op-baloncuk__kutlama')).toHaveCount(1);
        // Bir baloncuk kaçtı ama sayaç tamamlanmış durumu gösterir (ele alınan kelime = toplam)
        await expect(page.locator('.op-baloncuk__ilerleme')).toHaveText(k.length + '/' + k.length);
        expect(Number(await opBaloncuk(page).getAttribute('data-patlayan'))).toBeLessThan(k.length);
        expect(Number(await opOyun(page).getAttribute('data-sonuc'))).toBeGreaterThanOrEqual(1);
        errors.assertClean();
    });
});

opTestElma.describe('OnParmak — Peynir Nöbeti (oyun bölümü, test fikstürü)', () => {
    opTestElma('kazanma: ilk harf kilitler, kelime bitince fare evine döner, yenisi doğar → kelimeler biter, 5 dilim peynir → 3 yıldız', async ({ page, errors }) => {
        opTestElma.setTimeout(90000);
        await opElmaAc(page);
        const k = OP_ELMA_K;
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await expect(page.locator('.op-ilerleme__ad')).toHaveText('Peynir Nöbeti: deneme');
        await expect(opElma(page)).toHaveAttribute('data-elma', '5');
        await expect(opElma(page)).toHaveAttribute('data-tohum', String(OP_ELMA));
        await expect(page.locator('.op-elma__hud-elma')).toHaveCount(5);
        await expect(page.locator('.op-elma .op-mini__canlar')).toHaveAttribute('aria-label', 'Peynir: 5 / 5');
        await expect(page.locator('.op-elma__ilerleme')).toHaveAttribute('aria-label', 'Kelime: 0 / ' + k.length + ', evine dönen fare: 0');
        await expect(page.locator('.op-elma__yuva:not(.is-alindi)')).toHaveCount(5);
        const ilk = await opSnc(page);
        expect(ilk.map((b) => b.k)).toEqual(k.slice(0, 2));
        expect(ilk.map((b) => b.taraf).sort()).toEqual(['sag', 'sol']);       // ilk çift iki yandan
        expect(ilk[0].gorunur).toBe(true);
        // Kilitsiz: beklenen = masaya en yakın GÖRÜNEN farenin ilk harfi; klavyede o tuş yanar; Boşluk beklenmez
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][0]);
        const kod = await page.evaluate((ch) => window.KlavyeDizilim.tusOf(ch).code, k[0][0]);
        await expect(page.locator('.op-tus[data-code="' + kod + '"]')).toHaveClass(/is-hedef/);
        await page.clock.runFor(2000);
        const s0 = await opSnc(page);
        expect(s0[0].m).toBeGreaterThan(0.2);                                   // masaya yürüyor
        expect(s0[1].gorunur).toBe(true);                                       // giriş bitti
        // İlk harf → kilit; sıradaki harf altı çizili, kilitli etiket işaretli, diğerleri soluk
        await page.evaluate((c) => window.__opBas(c), k[0][0]);
        await expect(opElma(page)).toHaveAttribute('data-kilit', '0');
        await expect(opElma(page)).toHaveClass(/is-kilitli/);
        await expect(page.locator('.op-elma__etiket.is-kilitli tspan.is-sira')).toHaveText(k[0][1]);
        await expect(page.locator('.op-elma__etiket.is-kilitli tspan.is-yazildi')).toHaveCount(1);
        await expect(page.locator('.op-elma__s.is-kilitli')).toHaveAttribute('data-kelime', k[0]);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][1]);
        for (const ch of [...k[0]].slice(1)) await page.evaluate((c) => window.__opBas(c), ch);
        // Kelime bitti: fare kaçar (seçilemez, etiketsiz), sayılır, kilit düşer, eksilen yerine sıradaki doğar
        await expect(opElma(page)).toHaveAttribute('data-biten', '1');
        await expect(opElma(page)).toHaveAttribute('data-kilit', '');
        await expect(page.locator('.op-elma__ilerleme')).toHaveAttribute('aria-label', 'Kelime: 1 / ' + k.length + ', evine dönen fare: 1');
        await expect(page.locator('.op-elma__s.is-kaciyor')).toHaveCount(1);
        await expect(page.locator('.op-elma__etiket[data-sira="0"]')).toHaveCount(0);
        await expect(page.locator('.op-elma__etiket--pop .op-mini__tik')).toHaveCount(1);   // renk dışı isabet: onay
        expect((await opSnc(page)).map((b) => b.k)).toEqual(k.slice(1, 3));
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[1][0]);
        await page.clock.runFor(3000);
        await expect(page.locator('.op-elma__s.is-kaciyor')).toHaveCount(0);   // kaçan sahneden çıktı (azaltılmış: soldu)
        await opElmaYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opElma(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(opElma(page)).toHaveAttribute('data-biten', String(k.length));
        await expect(opElma(page)).toHaveAttribute('data-elma', '5');
        await expect(page.locator('.op-elma__ilerleme')).toHaveText(k.length + '/' + k.length);
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', '3');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_ELMA + ' tamam!');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        await opElmaSonra(page);
        errors.assertClean();
    });

    opTestElma('yavaş ama doğru: kilitli fare masaya varır (elma + kilit gider), 5 elma biter → en çok 1 yıldız, akış sürer', async ({ page, errors }) => {
        opTestElma.setTimeout(150000);
        await opElmaAc(page);
        const k = OP_ELMA_K;
        await page.evaluate(() => { const r = document.querySelector('.op-oyun'); window.__opBas(r.dataset.beklenen); window.__opBas(r.dataset.beklenen); });
        await expect(opElma(page)).toHaveAttribute('data-kilit', '0');
        for (let i = 0; i < 80 && (await opElma(page).getAttribute('data-elma')) === '5'; i++) await page.clock.runFor(1000);
        await expect(opElma(page)).toHaveAttribute('data-elma', '4');
        await expect(page.locator('.op-elma .op-mini__can.is-gitti')).toHaveCount(1);
        await expect(page.locator('.op-elma .op-mini__canlar')).toHaveAttribute('aria-label', 'Peynir: 4 / 5');
        await expect(page.locator('.op-elma__yuva.is-alindi')).toHaveCount(1);
        await expect(opElma(page)).toHaveAttribute('data-kilit', '');           // kilitli fare masaya vardı
        await expect(page.locator('.op-elma__s[data-sira="0"]')).toHaveCount(0);
        const kalan = await opSnc(page);
        expect(kalan.length).toBeGreaterThan(0);
        for (const b of kalan) expect(k.slice(1)).toContain(b.k);
        await opOyunBitene(page, 300);
        await expect(opElma(page)).toHaveAttribute('data-elma', '0');
        await expect(page.locator('.op-elma__yuva.is-alindi')).toHaveCount(5);
        await expect(opElma(page)).toHaveAttribute('data-bitti', 'elmalar');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', '1');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_ELMA + ' bitti');
        await expect(page.locator('.op-serit .op-yildiz.is-kazanildi')).toHaveCount(1);
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        await opElmaSonra(page);
        errors.assertClean();
    });

    opTestElma('hiç basmadan 5 elma gider → tekrar (önce %80 kuralı); aynı bölüm 5 elmayla, ilk iki kelimeyle baştan', async ({ page, errors }) => {
        opTestElma.setTimeout(150000);
        await opElmaAc(page);
        await opOyunBitene(page, 300);
        await expect(opElma(page)).toHaveAttribute('data-bitti', 'elmalar');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', 'tekrar');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bir daha deneyelim');
        await expect(page.locator('.op-serit__alt')).toHaveText('doğruluk %0, hedef %80');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', OP_ELMA + '/' + OP_ELMA_N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await expect(opElma(page)).toHaveAttribute('data-elma', '5');
        await expect(page.locator('.op-elma__yuva.is-alindi')).toHaveCount(0);
        expect((await opSnc(page)).map((b) => b.k)).toEqual(OP_ELMA_K.slice(0, 2));
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', OP_ELMA_K[0][0]);
        errors.assertClean();
    });

    opTestElma('rastgele basma (doğruluk < %80) canlı bitse de tekrar', async ({ page, errors }) => {
        opTestElma.setTimeout(90000);
        await opElmaAc(page);
        for (let n = 0; n < 400 && (await opOyun(page).getAttribute('data-mod')) === 'oyun'; n++) {
            await page.evaluate(() => {
                const r = document.querySelector('.op-oyun');
                if (!r.dataset.beklenen) return;                          // yalnız giren fare: bekle
                window.__opBas('f');                                      // hiçbir kelimenin harfi değil → hata
                if (r.dataset.mod === 'oyun') window.__opBas(r.dataset.beklenen);
            });
            await page.clock.runFor(100);
        }
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opElma(page)).toHaveAttribute('data-bitti', 'canli');
        await expect(opOyun(page)).toHaveAttribute('data-sonuc', 'tekrar');
        await expect(page.locator('.op-serit__alt')).toHaveText('doğruluk %50, hedef %80');
        await page.clock.runFor(2600);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', OP_ELMA + '/' + OP_ELMA_N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        errors.assertClean();
    });

    opTestElma('ilk harf: sahneye girmemiş fare seçilemez; aynı harfle başlayanlardan masaya en yakını kilitlenir; kilitliyken yanlış harf (öbürünün ilk harfi de) hata, kilit sürer', async ({ page, errors }) => {
        opTestElma.setTimeout(120000);
        await opElmaAc(page);
        const k = OP_ELMA_K;
        // Açılışta 2. fare ("dal") kenardan giriyor: görünmüyor → ilk harfi hata, kilit yok, vurgu onu göstermez
        const bas = await opSnc(page);
        expect(bas[1].k).toBe(k[1]);
        expect(bas[1].gorunur).toBe(false);
        await expect(page.locator('.op-elma__s[data-sira="1"]')).toHaveAttribute('data-gorunur', '0');
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][0]);
        await page.evaluate((c) => window.__opBas(c), k[1][0]);
        await expect(opElma(page)).toHaveAttribute('data-kilit', '');
        // Kilitsiz, hiçbir farenin ilk harfi değil → hata
        await page.evaluate(() => window.__opBas('f'));
        await expect(opElma(page)).toHaveAttribute('data-kilit', '');
        // Giriş bitince aynı harf onu kilitler
        await page.clock.runFor(1200);
        await expect(page.locator('.op-elma__s[data-sira="1"]')).toHaveAttribute('data-gorunur', '1');
        await page.evaluate((c) => window.__opBas(c), k[1][0]);
        await expect(opElma(page)).toHaveAttribute('data-kilit', '1');
        // Kilitliyken öbür farenin ilk harfi (sıradaki harf değil) → hata; kilit ve ilerleme yerinde, sıradaki harf kırmızı
        expect(k[0][0]).not.toBe(k[1][1]);
        await page.evaluate((c) => window.__opBas(c), k[0][0]);
        await expect(opElma(page)).toHaveAttribute('data-kilit', '1');
        await expect(page.locator('.op-elma__etiket.is-kilitli tspan.is-sira')).toHaveClass(/is-yanlis/);
        await expect(page.locator('.op-elma__etiket.is-kilitli tspan.is-yazildi')).toHaveCount(1);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[1][1]);
        for (const ch of [...k[1]].slice(1)) await page.evaluate((c) => window.__opBas(c), ch);
        await expect(opElma(page)).toHaveAttribute('data-biten', '1');
        // "kasa" ve "kaş" (aynı ilk harf) ikisi de görünür olana dek bekle; "k" masaya en yakın olanı kilitler
        let adaylar = [];
        for (let i = 0; i < 40; i++) {
            adaylar = (await opSnc(page)).filter((b) => b.gorunur && b.k[0] === 'k');
            if (adaylar.length >= 2) break;
            await page.clock.runFor(500);
        }
        expect(adaylar.length, 'aynı ilk harfli iki görünür fare').toBeGreaterThanOrEqual(2);
        adaylar.sort((a, b) => b.m - a.m);
        expect(adaylar[0].m).toBeGreaterThan(adaylar[1].m);
        expect(adaylar[0].taraf).not.toBe(adaylar[1].taraf);                   // iki yandan
        await page.evaluate(() => window.__opBas('k'));
        await expect(opElma(page)).toHaveAttribute('data-kilit', String(adaylar[0].sira));
        await expect(page.locator('.op-elma__s.is-kilitli')).toHaveCount(1);
        await expect(page.locator('.op-elma__s.is-kilitli')).toHaveAttribute('data-sira', String(adaylar[0].sira));
        await opElmaYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opElma(page)).toHaveAttribute('data-bitti', 'canli');
        // 3 hata (girmemiş farenin harfi, f, kilitliyken öbür harf); basış = boşluksuz harf sayısı + 3
        const harfSayisi = k.join('').length;
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %' + Math.floor((harfSayisi / (harfSayisi + 3)) * 100));
        errors.assertClean();
    });

    opTestElma('sekme gizlenince durur; görünür olunca "Devam etmek için bir tuşa bas"; devam tuşu sayılmaz', async ({ page, errors }) => {
        opTestElma.setTimeout(90000);
        await opElmaAc(page);
        const k = OP_ELMA_K;
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await page.clock.runFor(500);
        await opGorun(page, 'hidden');
        await expect(opElma(page)).toHaveAttribute('data-durum', 'gizli');
        const once = (await opSnc(page))[0].m;
        await page.clock.runFor(60000);                        // gizliyken fareler yürümez, elma gitmez
        expect((await opSnc(page))[0].m).toBe(once);
        await opGorun(page, 'visible');
        await expect(opElma(page)).toHaveAttribute('data-durum', 'devam-bekliyor');
        await expect(page.locator('.op-mini__devam')).toBeVisible();
        await expect(page.locator('.op-mini__devam')).toContainText('Devam etmek için bir tuşa bas');
        await page.clock.runFor(5000);
        expect((await opSnc(page))[0].m).toBe(once);
        await expect(opElma(page)).toHaveAttribute('data-elma', '5');
        // Devam tuşu YANLIŞ harf: sayılsaydı doğruluk %100 olmazdı; yanlış işareti yok, kilit/hedef aynı
        await page.evaluate(() => window.__opBas('f'));
        await expect(opElma(page)).toHaveAttribute('data-durum', 'calisiyor');
        await expect(page.locator('.op-mini__devam')).toBeHidden();
        await expect(page.locator('tspan.is-yanlis')).toHaveCount(0);
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][1]);
        await page.clock.runFor(1000);
        expect((await opSnc(page))[0].m).toBeGreaterThan(once);
        await opElmaYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTestElma('Caps Lock açıkken oyun durur (fare yürümez, basış sayılmaz); kapanınca hemen sürer', async ({ page, errors }) => {
        opTestElma.setTimeout(90000);
        await opElmaAc(page);
        const k = OP_ELMA_K;
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await page.clock.runFor(300);
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: true }));
        await expect(page.locator('.op-caps')).toBeVisible();
        await expect(opElma(page)).toHaveAttribute('data-durum', 'duraklatildi');
        const once = (await opSnc(page))[0].m;
        await page.clock.runFor(60000);
        expect((await opSnc(page))[0].m).toBe(once);
        await expect(opElma(page)).toHaveAttribute('data-elma', '5');
        await page.evaluate((ch) => window.__opBas(ch, { caps: true }), k[0][1]);   // Caps açıkken: sayılmaz
        await expect(opOyun(page)).toHaveAttribute('data-beklenen', k[0][1]);
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));
        await expect(page.locator('.op-caps')).toBeHidden();
        await expect(opElma(page)).toHaveAttribute('data-durum', 'calisiyor');
        await page.clock.runFor(2000);
        expect((await opSnc(page))[0].m).toBeGreaterThan(once);
        await opElmaYaz(page, 300);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %100');
        errors.assertClean();
    });

    opTestElma('rAF: oyun sürerken bekleyen kare + ResizeObserver; bitince oyun durur (RO 0, sahne yok)', async ({ page, errors }) => {
        opTestElma.setTimeout(90000);
        await opElmaAc(page, (p) => p.addInitScript(OP_RAF));
        await page.clock.runFor(200);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.__opDinleyiciSayisi('visibilitychange'))).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(1);
        await opElmaYaz(page, 100);
        await opElmaSonra(page);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(0);
        errors.assertClean();
    });

    opTestElma('rAF: oyun ortasında hub\'a dönünce bekleyen kare 0, dinleyiciler açılış öncesine döner', async ({ page, errors }) => {
        opTestElma.setTimeout(90000);
        await page.clock.install({ time: new Date('2026-10-19T09:00:00Z') });
        await page.addInitScript(OP_RAF);
        await page.goto('/?oyun=' + OP_SLUG);
        await expect(opPicker(page)).toBeVisible();
        await page.keyboard.press('Shift');
        await page.clock.runFor(500);
        const once = await page.evaluate(() => ({ k: window.__opKeydownSayisi(), v: window.__opDinleyiciSayisi('visibilitychange'), raf: window.__opRafBekleyen() }));
        await opBolumSec(page, OP_ELMA);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'oyun');
        await page.evaluate(() => { const r = document.querySelector('.op-oyun'); for (let i = 0; i < 4; i++) window.__opBas(r.dataset.beklenen); });
        await page.clock.runFor(150);
        await expect(page.locator('.op-elma__s.is-kaciyor')).toHaveCount(1);   // kaçış efekti sürüyor
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBeGreaterThan(once.raf);
        await page.locator('#game-home').click();
        await page.clock.runFor(1000);
        await expect(page.locator('#hub')).toBeVisible();
        await page.clock.runFor(1000);
        expect(await page.evaluate(() => window.__opRafBekleyen())).toBe(0);
        expect(await page.evaluate(() => window.__opKeydownSayisi())).toBe(once.k);
        expect(await page.evaluate(() => window.__opDinleyiciSayisi('visibilitychange'))).toBe(once.v);
        expect(await page.evaluate(() => window.__opRoEtkin())).toBe(0);
        await expect(opElma(page)).toHaveCount(0);
        errors.assertClean();
    });

    opTestElma('aynı tohum iki açılışta aynı doğuş sırası, taraf, şerit ve konum; taraf/şerit basış zamanlamasından bağımsız; başka tohum başka sahne', async ({ page, errors }) => {
        opTestElma.setTimeout(180000);
        // Açılışlar hub kartından (saat duruk → kare zamanlaması iki açılışta birebir aynı); ilk açılış yalnız giriş
        await opElmaAc(page);
        const ac = async (p) => {
            await p.locator('#game-home').click();
            await p.clock.runFor(1000);
            await p.locator('.game-card[data-game="on-parmak"]').first().click();
            await p.clock.runFor(500);
            await expect(opPicker(p)).toBeVisible();
            await opBolumSec(p, OP_ELMA);
            await expect(opOyun(p)).toHaveAttribute('data-bolum', OP_ELMA + '/' + OP_ELMA_N);
        };
        // Doğuş sırası + taraf + şerit birebir; x (= yoldaki ilerleme) kare evresine göre ±birkaç birim oynar → toleransla
        const konum = async (p) => (await opSnc(p)).map((b) => ({ id: b.sira + ':' + b.taraf + ':' + b.serit, x: b.x }));
        const ayniKonum = (u, v) => {
            expect(u.map((o) => o.id)).toEqual(v.map((o) => o.id));
            u.forEach((o, i) => expect(Math.abs(o.x - v[i].x), o.id).toBeLessThan(4));
        };
        // Sıra → taraf:şerit haritası (doğan her fare)
        const harita = async (p, h) => { for (const b of await opSnc(p)) h[b.sira] = b.taraf + ':' + b.serit; };
        const iz = async (p, yaz) => {
            await ac(p);
            const kirinti = await p.locator('.op-elma__kirinti').evaluateAll((d) => d.map((e) => e.getAttribute('cx') + ',' + e.getAttribute('cy')).join('|'));
            const bas = await konum(p);
            const h = {};
            const hedefler = [], seyir = [];
            for (let i = 0; i < 40; i++) {
                await harita(p, h);
                if (yaz && i % 2 === 0) {
                    const ch = await opOyun(p).getAttribute('data-beklenen');
                    hedefler.push(ch);
                    if (ch) await p.evaluate((c) => window.__opBas(c), ch);
                }
                await p.clock.runFor(700);
                if (await opOyun(p).getAttribute('data-mod') !== 'oyun') break;
                seyir.push(await konum(p));
            }
            return { tohum: await opElma(p).getAttribute('data-tohum'), kirinti, bas, hedefler, seyir, harita: h };
        };
        const a = await iz(page, true);
        const b = await iz(page, true);
        expect(a.tohum).toBe(String(OP_ELMA));
        expect([b.tohum, b.kirinti, b.hedefler, b.harita]).toEqual([a.tohum, a.kirinti, a.hedefler, a.harita]);
        ayniKonum(b.bas, a.bas);
        expect(b.seyir.length).toBe(a.seyir.length);
        a.seyir.forEach((u, i) => ayniKonum(b.seyir[i], u));
        expect(Object.keys(a.harita).length).toBeGreaterThan(5);
        // Hiç basmadan (bambaşka zamanlama): açılış aynı; aynı sıra numarasının tarafı ve şeridi aynı
        const c = await iz(page, false);
        ayniKonum(c.bas, a.bas);
        const ortak = Object.keys(c.harita).filter((s) => a.harita[s]);
        expect(ortak.length).toBeGreaterThan(3);
        for (const s of ortak) expect(c.harita[s], 'sıra ' + s).toBe(a.harita[s]);
        // Sözleşme: taraf/şerit YALNIZ rng(tohum)'dan (oyun başlığındaki plan): çift başına bir rnd() (ilki hangi yandan),
        // her yanda şerit yakın(1)/uzak(0) sırayla. Kare zamanlamasına, doluluğa bakan bir seçim bu eşitliği bozar.
        const rnd = loadOyunOrtak().rng(OP_ELMA);
        const plan = {}, sayac = { sol: 0, sag: 0 };
        for (let i = 0; i < OP_ELMA_K.length; i += 2) {
            const once = rnd() < 0.5 ? 'sol' : 'sag', sonra = once === 'sol' ? 'sag' : 'sol';
            [once, sonra].forEach((t, j) => { if (i + j < OP_ELMA_K.length) plan[i + j] = t + ':' + (1 - (sayac[t]++ % 2)); });
        }
        for (const h of [a.harita, c.harita]) for (const s of Object.keys(h)) expect(h[s], 'plan, sıra ' + s).toBe(plan[s]);
        // Başka tohum → yerdeki kırıntılar başka yerde; durdur DOM'u boşaltır
        const d = await page.evaluate(() => {
            const kap = document.createElement('div');
            kap.style.cssText = 'position:fixed;width:800px;height:360px;left:0;top:0';
            document.body.appendChild(kap);
            const oy = window.OnParmakOyunlari.elma;
            oy.baslat(kap, { metin: 'hala daha', tohum: 999 }, { tus() {}, bitti() {} });
            const x = [...kap.querySelectorAll('.op-elma__kirinti')].map((e) => e.getAttribute('cx') + ',' + e.getAttribute('cy')).join('|');
            oy.durdur();
            const bos = kap.childElementCount;
            kap.remove();
            return { x, bos };
        });
        expect(d.x.length).toBeGreaterThan(20);
        expect(d.x).not.toBe(a.kirinti);
        expect(d.bos).toBe(0);
        errors.assertClean();
    });
});

// Normal hız yolu: sekme, kaçışta zıplama + koşu (sahneden çıkar), peynirin tabaktan başa uçuşu, kazanınca elma zıplaması
opTestElma.describe('OnParmak — Peynir Nöbeti, normal hareket', () => {
    opTestElma.use({ reducedMotion: 'no-preference' });
    opTestElma('fareler sekerek yürür; dönen fare koşarak sahneden çıkar; peynir tabaktan uçup fareyle gider; kazanma ≥ 1 yıldız, peynirler zıplar', async ({ page, errors }) => {
        opTestElma.setTimeout(150000);
        await opElmaAc(page);
        const k = OP_ELMA_K;
        expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
        // Sekme: iç grupta dikey öteleme değişir; normal hız azaltılmıştan yüksek (1 sn'de > 0,04 m)
        const sek = () => page.locator('.op-elma__s[data-sira="0"] > g').getAttribute('transform');
        const m0 = (await opSnc(page))[0].m;
        const s1 = await sek();
        await page.clock.runFor(1000);
        expect(await sek()).not.toBe(s1);
        expect((await opSnc(page))[0].m - m0).toBeGreaterThan(0.04);
        // Kaçış: ilk kelimeyi bitir → fare kendi kenarına doğru koşar ve sahneden çıkar
        const taraf = (await opSnc(page))[0].taraf;
        for (const ch of k[0]) await page.evaluate((c) => window.__opBas(c), ch);
        const kacan = page.locator('.op-elma__s.is-kaciyor');
        await expect(kacan).toHaveCount(1);
        await expect(page.locator('.op-elma__etiket--pop')).toHaveCount(1);     // etiket yerinde büyüyüp söner
        const xOf = () => kacan.evaluate((g) => Number(/translate\(([-\d.]+)/.exec(g.getAttribute('transform'))[1]));
        const x0 = await xOf();
        await page.clock.runFor(400);
        const x1 = await xOf();
        if (taraf === 'sol') expect(x1).toBeLessThan(x0 - 40); else expect(x1).toBeGreaterThan(x0 + 40);
        await expect(page.locator('.op-elma__etiket--pop')).toHaveCount(0);
        await page.clock.runFor(2500);
        await expect(kacan).toHaveCount(0);
        // Elma alma: bir fare masaya varınca peynir tabaktan uçar (fare bekler), sonra fareyle gider
        for (let i = 0; i < 400 && (await opElma(page).getAttribute('data-elma')) === '5'; i++) await page.clock.runFor(100);
        await expect(opElma(page)).toHaveAttribute('data-elma', '4');
        await expect(page.locator('.op-elma__s.is-aliyor')).toHaveCount(1);
        const tasinan = page.locator('.op-elma__tasinan');
        await expect(tasinan).toHaveCount(1);
        const yer = (l) => l.evaluate((g) => /translate\(([-\d.]+) ([-\d.]+)/.exec(g.getAttribute('transform')).slice(1).map(Number));
        const [px0, py0] = await yer(tasinan);
        await page.clock.runFor(500);
        await expect(page.locator('.op-elma__s.is-aliyor')).toHaveCount(0);
        await expect(page.locator('.op-elma__s.is-kaciyor')).toHaveCount(1);
        // Tabaktan farenin başına geçti: yolu 40 birimden uzun, artık fareyle birlikte ve ayaklarından yukarıda
        const [px1, py1] = await yer(tasinan), [fx, fy] = await yer(page.locator('.op-elma__s.is-kaciyor'));
        expect(Math.hypot(px1 - px0, py1 - py0)).toBeGreaterThan(40);
        expect(Math.abs(px1 - fx)).toBeLessThan(6);
        expect(fy - py1).toBeGreaterThan(40);
        await tasinan.evaluate((g) => { g.dataset.iz = '1'; });
        await page.clock.runFor(3000);
        await expect(page.locator('.op-elma__tasinan[data-iz]')).toHaveCount(0);   // fareyle sahneden çıktı
        await opElmaYaz(page, 250);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
        await expect(opElma(page)).toHaveAttribute('data-bitti', 'canli');
        expect(Number(await opOyun(page).getAttribute('data-sonuc'))).toBeGreaterThanOrEqual(1);
        // Kutlama: daldaki elmalar sırayla zıplar
        await page.clock.runFor(150);
        expect(await page.locator('.op-elma__yuva:not(.is-alindi) .op-elma__elma').first().getAttribute('transform')).toMatch(/translate\(0 -/);
        errors.assertClean();
    });

    opTestElma('yeniden boyutlandırma kutlamayı kaybettirmez (yeni kurulan peynirler zıplar); ölçü değişmeden masa yeniden çizilmez', async ({ page, errors }) => {
        opTestElma.setTimeout(120000);
        await opElmaAc(page);
        // İlk çizim tek sefer: ağaç düğümü ResizeObserver'ın ilk bildiriminden sonra da aynı düğüm
        await page.locator('.op-elma__masa').evaluate((g) => { g.dataset.iz = '1'; });
        await page.clock.runFor(300);
        await page.waitForTimeout(100);
        await page.clock.runFor(100);
        await expect(page.locator('.op-elma__masa[data-iz]')).toHaveCount(1);
        await opElmaYaz(page, 250);
        await expect(opElma(page)).toHaveAttribute('data-bitti', 'canli');
        // Kutlama başında sahne daralır → ağaç ve elmalar yeniden kurulur
        await page.locator('.op-alan').evaluate((e) => { e.style.width = '70%'; });
        await expect.poll(async () => { await page.clock.runFor(16); return page.locator('.op-elma__masa[data-iz]').count(); }).toBe(0);
        const zipliyor = async () => {
            for (let i = 0; i < 20; i++) {
                const t = await page.locator('.op-elma__yuva:not(.is-alindi) .op-elma__elma').evaluateAll((d) => d.map((g) => g.getAttribute('transform') || ''));
                if (t.some((x) => /translate\(0 -[1-9]/.test(x))) return true;
                await page.clock.runFor(30);
            }
            return false;
        };
        expect(await zipliyor()).toBe(true);
        errors.assertClean();
    });
});

opTestElma.describe('OnParmak — Fener Gecesi telefonda', () => {
    opTestElma('telefon (375 px): 2 şerit; fenerler üst üste binmez; kilit halkası sahne kenarına değmez', async ({ page, errors }) => {
        opTestElma.setTimeout(150000);
        await page.setViewportSize({ width: 375, height: 812 });
        await opAc(page, OP_BALONCUK, OP_ELMA_N);
        await expect(opBaloncuk(page)).toHaveAttribute('data-seritler', '2');
        const olc = () => page.evaluate(() => {
            const k = document.querySelector('.op-mini').getBoundingClientRect();
            const kutu = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; };
            return { kok: { x: k.left, r: k.right },
                govde: [...document.querySelectorAll('.op-baloncuk__b .op-baloncuk__govde')].map(kutu),
                halka: [...document.querySelectorAll('.op-baloncuk__b.is-kilitli .op-baloncuk__halka')].map(kutu) };
        });
        for (let i = 0; i < 70; i++) {
            const o = await olc();
            for (let a = 0; a < o.govde.length; a++) for (let b = a + 1; b < o.govde.length; b++) {
                expect(opKesisir(o.govde[a], o.govde[b], 0), 'fenerler ' + a + '/' + b).toBe(false);      // yassı gövde: çember yerine kutu
            }
            for (const h of o.halka) { expect(h.x).toBeGreaterThanOrEqual(o.kok.x); expect(h.r).toBeLessThanOrEqual(o.kok.r); }
            if (i % 4 === 0) {
                const ch = await opOyun(page).getAttribute('data-beklenen');
                if (ch) await page.evaluate((c) => window.__opBas(c), ch);
            }
            await page.clock.runFor(300);
            if (await opOyun(page).getAttribute('data-mod') !== 'oyun') break;
        }
        errors.assertClean();
    });
});

opTestElma.describe('OnParmak — Fener Gecesi ve Peynir Nöbeti yatık telefonda', () => {
    for (const [ad, no, sec] of [['Fener Gecesi', OP_BALONCUK, '.op-baloncuk__b'], ['Peynir Nöbeti', OP_ELMA, '.op-elma__etiket:not(.op-elma__etiket--pop)']]) {
        for (const [w, h] of [[844, 390], [740, 300]]) {
            opTestElma(ad + ' ' + w + '×' + h + ': kelime en az 14 px; can/sayaç haplarının altına ve başka kelimeye binmez', async ({ page, errors }) => {
                opTestElma.setTimeout(150000);
                await page.setViewportSize({ width: w, height: h });
                await opAc(page, no, OP_ELMA_N);
                const olc = () => page.evaluate((s) => {
                    const kutu = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; };
                    return { hud: [...document.querySelectorAll('.op-mini__canlar, .op-mini__sayac')].map(kutu),
                        kelime: [...document.querySelectorAll(s)].filter((g) => !g.classList.contains('is-giris')).map((g) => {
                            const y = g.querySelector('text'), m = y.getScreenCTM();
                            return { ad: y.textContent, px: parseFloat(y.getAttribute('font-size')) * Math.hypot(m.c, m.d), k: kutu(y) };
                        }) };
                }, sec);
                let gorulen = 0;
                for (let i = 0; i < 45; i++) {
                    const { hud, kelime } = await olc();
                    for (const k of kelime) {
                        gorulen += 1;
                        expect(k.px, k.ad + ' yazı boyu').toBeGreaterThanOrEqual(14);
                        for (const c of hud) expect(opKesisir(k.k, c, 0), k.ad + ' / hap').toBe(false);
                        for (const d of kelime) if (d !== k) expect(opKesisir(k.k, d.k, 1), k.ad + ' / ' + d.ad).toBe(false);
                    }
                    if (i % 3 === 0) {
                        const ch = await opOyun(page).getAttribute('data-beklenen');
                        if (ch) await page.evaluate((c) => window.__opBas(c), ch);
                    }
                    await page.clock.runFor(400);
                    if (await opOyun(page).getAttribute('data-mod') !== 'oyun') break;
                }
                expect(gorulen).toBeGreaterThan(20);
                errors.assertClean();
            });
        }
    }
});

opTestElma.describe('OnParmak — Peynir Nöbeti telefonda ve yeniden boyutlandırmada', () => {
    opTestElma('telefon (375 px): etiket başka fareye ve başka etikete binmez; sap faresine iner; giriş sırasında CSS geçişi kapalı', async ({ page, errors }) => {
        opTestElma.setTimeout(150000);
        await page.setViewportSize({ width: 375, height: 812 });
        await opElmaAc(page);
        const olc = () => page.evaluate(() => {
            const kutu = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; };
            const etiket = [...document.querySelectorAll('.op-elma__etiket:not(.op-elma__etiket--pop)')].map((e) => ({
                sira: e.dataset.sira, k: kutu(e.querySelector('.op-elma__etiket-zemin')), giris: e.classList.contains('is-giris'),
                gecis: getComputedStyle(e).transitionDuration, op: e.style.opacity }));
            const fare = [...document.querySelectorAll('.op-elma__s[data-sira]')].map((g) => ({ sira: g.dataset.sira, k: kutu(g.querySelector('.op-elma__duz')) }));
            return { etiket, fare };
        });
        let girisGoruldu = false;
        for (let i = 0; i < 60; i++) {
            const { etiket, fare } = await olc();
            for (const e of etiket) {
                for (const s of fare) if (s.sira !== e.sira) expect(opKesisir(e.k, s.k, 1), 'etiket ' + e.sira + ' / fare ' + s.sira).toBe(false);
                for (const f of etiket) if (f.sira !== e.sira) expect(opKesisir(e.k, f.k, 1), 'etiket ' + e.sira + ' / etiket ' + f.sira).toBe(false);
                if (e.giris) { girisGoruldu = true; expect(e.gecis, 'girişte geçiş kapalı').toBe('0s'); }
            }
            if (i % 3 === 0) {
                const ch = await opOyun(page).getAttribute('data-beklenen');
                if (ch) await page.evaluate((c) => window.__opBas(c), ch);
            }
            await page.clock.runFor(400);
            if (await opOyun(page).getAttribute('data-mod') !== 'oyun') break;
        }
        expect(girisGoruldu).toBe(true);
        errors.assertClean();
    });
});
