/* global HarfTahminMotor, HarfTahminSahne */
/* ============================================
   OYUN: Harf Tahmin — Işıklı Tabela
   --------------------------------------------
   Akşam çarşısında iki dükkân: arkadaşının sönük tabelasını harf harf yak. Doğru harf bütün yerlerini yakar ve sıra sende
   kalır, yanlış harf bir yedek ampul harcar ve sıra geçer. Üç parça:
     çevrim içi maç     init(alan, GAME_START)        oda ve kurallar js/multiplayer.js, olay sözleşmesi tests/tahmin-ag-motor.mjs
     "Zıp'la oyna"      init(alan, { tek:true, dukkan })   ağsız altı dükkân, kurallar js/games/harf-tahmin-motor.js
     lobideki ekler     lobi.ekran / ana / yaz        sokak, "Zıp'la oyna", "Üç kelime öner" (js/lobby.js çağırır)
   Ekran js/games/harf-tahmin-sahne.js, klavye js/harf-klavyesi.js (P1), sözcükler js/sozcuk-bankasi.js (P2).
   ============================================ */
const HarfTahmin = (() => {
    const id = 'harf-tahmin', isMultiplayer = true;
    const DUSUNME = 45000;            // rakip bu kadar oynamazsa çocuğa çıkabileceği söylenir
    const GECIS = 6000;               // dükkânın sonucu bu kadar durur, sonra sıradaki dükkân kendiliğinden gelir
    const ZIP_ILK = 950, ZIP_SONRA = 1050;
    const VITRIN = ['firin', 'manav', 'kitapci', 'cicekci', 'oyuncakci', 'sinema'];

    let kap = null, S = null, K = null, veri = null;
    let siramda = false, bitti = false, bekleyen = null, basilan = null;      // bekleyen: gönderilmiş, sonucu gelmemiş harf
    let varlar = [], yoklar = [];
    let donusSaati = null, dusunSaati = null, gecis = null;
    let mac = null, gorulen = [];
    let ipucu = '';                   // yanlıştan sonra verilecek ipucu: sıra çocuğa dönünce yazılır, harf seçene kadar durur

    // Güvenlik (XSS): ad, kelime ve harf ağdan gelir; ekrana yalnız textContent ile yazılır
    const h = (...a) => HarfTahminSahne.h(...a);
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* sessiz oynanır */ } };
    const kayitOku = () => { let y = null; try { y = localStorage.getItem(HarfTahminMotor.ANAHTAR); } catch (e) { /* kapalı */ } return HarfTahminMotor.kayitCoz(y); };
    const kayitYaz = (k) => { try { localStorage.setItem(HarfTahminMotor.ANAHTAR, JSON.stringify(k)); } catch (e) { /* dolu ya da kapalı */ } };
    const adi = () => String((veri && veri.opponentName) || 'Arkadaşın').slice(0, 20);
    const kisaAd = () => { const a = adi().split(' ')[0]; return a.length > 11 ? a.slice(0, 10) + '…' : a; };      // rozette yer dar

    /* ================================================================ ortak: klavye ve dükkân ================ */
    function temizle() {
        clearTimeout(donusSaati); clearTimeout(dusunSaati);
        if (gecis) gecis.dur();
        if (K) K.yoket();
        if (S) S.yoket();
        S = K = gecis = mac = null;
        bekleyen = basilan = null; bitti = false; siramda = false; varlar = []; yoklar = []; ipucu = '';
    }
    function klavyeKur(harfSoyle) {
        K = window.HarfKlavyesi.kur(S.klavye, {
            onHarf: (harf, kaynak) => {
                S.el(null);
                if (bitti || !siramda || bekleyen || varlar.includes(harf) || yoklar.includes(harf)) return;
                basilan = S.klavye.querySelector(`[data-harf="${harf}"]`);
                harfSoyle(harf, kaynak);
            },
        });
        klavyeYenile();
    }
    function klavyeYenile() {
        const D = {};
        varlar.forEach((x) => { D[x] = 'yerinde'; });
        yoklar.forEach((x) => { D[x] = 'yok'; });
        K.durumlar(D, { yerinde: 'yandı', yok: 'bu tabelada yok' });
        K.kilitle(varlar.concat(yoklar).join(''));
        K.kapat(bitti || !siramda);
    }

    /* ================================================================ çevrim içi maç ================ */
    function init(alan, data) {
        temizle();
        kap = alan;
        if (data && data.tek) { tekBasla(data.dukkan); return; }
        // wordLength odadan gelir, kuralda doğrulanmaz: tam sayıya ve 3-8 aralığına çekilir (js/lobby.js ile aynı sınır)
        const n = Math.min(Math.max(parseInt(data.wordLength, 10) || 5, 3), 8);
        // kalip (ünlülerin yeri) isteğe bağlıdır. Gelmediyse null: ampul yansız biçimde durur, harfi yanınca biçimini alır
        const kalip = Array.isArray(data.kalip) && data.kalip.length >= n ? data.kalip.slice(0, n).map(Boolean) : Array(n).fill(null);
        const hak = Number(data.maxTurns) >= 999 ? null : Math.min(Math.max(parseInt(data.maxTurns, 10) || 10, 1), 15);
        veri = data;
        S = HarfTahminSahne.kur(kap, {
            kalip, hak, benim: Array.from(String(data.yourWord || '')).slice(0, 8).join('') || '•'.repeat(n), ben: data.yourRole === 'guest' ? 'top' : 'zip',
            buyukAd: `${adi()} sakladı`, vitrin: VITRIN[(n - 3) % 6], kucukVitrin: VITRIN[(n + 1) % 6],
        });
        klavyeKur((harf) => {
            // Sonuç (LETTER_RESULT) gelene kadar ikinci harf gönderilmez: art arda iki yazı birbirini ezmesin
            bekleyen = harf;
            Multiplayer.send('GUESS_LETTER', { letter: harf });
        });
        kalanGoster(data);
        siraGoster(!!data.siraSende || (data.siraSende === undefined && data.currentTurn === data.yourRole), data);
        // Kural, harf seçecek olana yazılır: sıra rakipteyse çocuğa dönünce (ipucu yerine)
        const eski = data.yeniKural === false, kural = eski ? 'Harf seç. Bu maçta her harf bir ampul harcar.' : 'Harf seç. Varsa yanar, yine sen seç.';
        if (!siramda && (eski || !kayitOku().gosterildi)) ipucu = eski ? 'Her harf bir ampul harcar.' : kural;
        S.soz(siramda ? kural : `Önce ${kisaAd()} seçiyor. Bulduğu harf senin tabelanda yanar.`);
        dinle();
    }
    const kalanGoster = (d) => S.kalan(d.kalan ? d.kalan.sen : veri.maxTurns, d.kalan ? d.kalan.rakip : null);

    function siraGoster(bende, d = {}) {
        siramda = bende;
        S.sira(bende, bende ? (d.sonHak && veri.yourRole === 'guest' ? 'Son sıran!' : 'Sıra sende!') : `${kisaAd()} seçiyor…`);
        klavyeYenile();
        clearTimeout(dusunSaati);
        if (!bende && !bitti) dusunSaati = setTimeout(() => { if (S && !bitti && !siramda) S.soz(`${kisaAd()} düşünüyor… İstersen çıkabilirsin.`, { dugme: ['Çık', cik] }); }, DUSUNME);
    }
    function cik() {
        Multiplayer.send('LEAVE_LOBBY');
        Multiplayer.offAll();
        App.showHub();
    }

    function dinle() {
        Multiplayer.on('LETTER_RESULT', (d) => {
            const benim = d.guesser === veri.yourRole;
            if (benim) {
                if (bekleyen === d.letter) bekleyen = null;
                const L = d.hit ? varlar : yoklar;
                if (!L.includes(d.letter)) L.push(d.letter);
            }
            // Açılan yerler odadaki tam listeden gelir: birlikte gelen iki harf yitmez
            const yeni = S.yak(benim ? 'buyuk' : 'kucuk', d.revealed, { harf: d.letter, kaynak: benim ? basilan : null });
            ses(d.hit ? 'success' : benim ? 'pop' : 'tap');
            S.poz(benim ? 'ben' : 'o', d.hit ? 'sevinc' : 'pit');
            kalanGoster(d);
            siraGoster(d.siraSende, d);
            soyle(benim ? benimSozum(d, yeni) : rakipSozu(d, yeni));
        });
        Multiplayer.on('YOUR_TURN', (d) => { if (siramda) return; siraGoster(true, d || {}); ses('tap'); });
        Multiplayer.on('WAIT_TURN', (d) => { if (siramda) siraGoster(false, d || {}); });
        Multiplayer.on('GAME_OVER', macBitti);
        Multiplayer.on('OPPONENT_LEFT', () => {
            bitti = true;
            clearTimeout(dusunSaati);
            siramda = false;
            klavyeYenile();
            S.sira(null, `${kisaAd()} ayrıldı`);
            S.soz('Birazdan ana sayfaya dönüyoruz.');
            uyar(TR.mp.opponentLeft);
            clearTimeout(donusSaati);
            donusSaati = setTimeout(() => App.showHub(), 3000);
        });
        Multiplayer.on('ERROR', (d) => {
            bekleyen = null;                      // gönderim reddedildi: klavye açılır
            if (d.code === 'ALREADY_GUESSED') siraGoster(true);
            S.soz(d.message || 'Olmadı, bir daha dene.');
        });
    }
    /** Sıradaki çocuğa yazılan ipucu, o harf seçene kadar durur */
    const soyle = (yazi) => S.soz(yazi, { kalici: siramda && !!ipucu && yazi.includes(ipucu) });
    function benimSozum(d, adet) {
        const hepsi = d.revealed.every(Boolean), ad = kisaAd(), yok = HarfTahminMotor.yokSozu(d.letter);
        ipucu = d.hit ? '' : ipucuBul(yoklar.length);
        if (hepsi && d.sonHak && veri.yourRole === 'host') return `Tabelayı yaktın! ${ad} son sırasını oynuyor.`;
        if (d.hit) return veri.yeniKural === false && d.kalan && d.kalan.sen !== null && !d.siraSende ? `${d.letter} yandı!` : HarfTahminMotor.dogruSozu(d.letter, adet || d.positions.length);
        if (d.kalan && d.kalan.sen === 0) return `${d.letter} yok. Ampullerin bitti, ${ad} sürdürüyor.`;
        return `${yok} ${ipucu || (d.siraSende && d.kalan && d.kalan.rakip === 0 ? `${ad} için ampul kalmadı, yine sen seç.` : '')}`.trim();
    }
    const unluKaldi = () => Array.from(S.kok.querySelectorAll('#my-reveal .it-ampul[data-tur="unlu"]')).some((a) => !a.classList.contains('yanik'));
    const ipucuBul = (kacinci) => HarfTahminMotor.ipucu(kacinci, unluKaldi(), varlar.concat(yoklar));
    function rakipSozu(d) {
        const hepsi = d.revealed.every(Boolean), ad = kisaAd();
        if (hepsi && d.sonHak && d.siraSende) return `${ad} tabelanı yaktı! Son sıran: sen de yak.`;
        return d.hit ? `${ad} ${d.letter} dedi: senin tabelanda yandı.` : `${ad} ${d.letter} dedi: sende yok.${d.siraSende ? ' ' + (ipucu || 'Sıra sende!') : ''}`;
    }

    function macBitti(d) {
        if (bitti || !S) return;
        bitti = true;
        clearTimeout(dusunSaati);
        // Maç sayısı hemen yazılır (sonuç kartını beklemeden çıkan yitirmez); sokaktaki ışık ipine bir ampul takılır
        const k = kayitOku();
        k.mac += 1; k.gosterildi = true;
        kayitYaz(k);
        const ben = veri.yourRole, o = ben === 'host' ? 'guest' : 'host', onun = String(d[o + 'Word'] || ''), sonuc = HarfTahminMotor.sonucYazisi(d, adi());
        S.sira(null, sonuc.sinif === 'win' ? 'Kazandın!' : 'Maç bitti');
        K.kapat(true);
        S.soz('');
        const kazandim = sonuc.sinif !== 'lose';
        S.later(() => {
            S.yak('buyuk', Array.from(onun), { sonradan: true });
            S.yak('kucuk', Array.from(veri.yourWord || ''), { sonradan: true });
            S.poz('ben', kazandim ? 'sevinc' : 'dur', 0);
            S.poz('o', 'sevinc', 0);
            ses(kazandim ? 'complete' : 'star');
            if (sonuc.sinif === 'win') { try { Particles.celebrate(); } catch (e) { /* süs */ } }
            const kart = kartKur(sonuc, [[`${adi()} sakladı`, onun], ['Senin kelimen', String(veri.yourWord || '')]]);
            dugme(kart.dip, 'Tekrar Oyna', 'mp-play-again', () => {
                Multiplayer.offAll();
                menuye();
            }).focus({ preventScroll: true });
            dugme(kart.dip, 'Ana Sayfa', 'mp-go-hub', () => { Multiplayer.offAll(); Multiplayer.disconnect(); App.showHub(); }, true);
            S.sonuc(kart.kok);
        }, HarfTahminSahne.AZ() ? 250 : 850);
    }

    /* ================================================================ sonuç kartı ================ */
    /** kelimeler: [[başlık, kelime]]. Bankada olmayan kelimenin anlam satırı çizilmez */
    function kartKur(sonuc, kelimeler, yildiz) {
        const kok = h('div', `mp-game-over it-son ${sonuc.sinif || 'win'}`), bas = h('div', 'it-son-bas', kok);
        kok.setAttribute('role', 'group');
        kok.setAttribute('aria-label', 'Sonuç');
        if (yildiz) {
            const y = h('div', 'it-yildizlar', bas);
            y.setAttribute('role', 'img');
            y.setAttribute('aria-label', `${yildiz} yıldız`);
            for (let i = 0; i < 3; i++) HarfTahminSahne.resim('', i < yildiz ? 'var' : 'bos', y, HarfTahminSahne.ortak('yildiz'));
        }
        h('h2', '', bas, sonuc.baslik);
        h('p', 'it-neden', bas, sonuc.neden);
        const L = h('dl', 'it-anlamlar', kok);
        for (const [ad, k] of kelimeler) {
            const s = window.SozcukBankasi && window.SozcukBankasi.bul(k), g = h('div', '', L), t = h('dt', '', g);
            h('span', '', t, ad);
            h('b', '', t, s && s.dil === 'tr' ? s.s : k);
            if (s && s.dil === 'tr' && s.anlam) h('dd', '', g, s.anlam);
        }
        return { kok, dip: h('div', 'it-dugmeler', kok) };
    }
    function dugme(ust, yazi, kimlik, is_, ikinci) {
        const b = h('button', 'it-dugme' + (ikinci ? ' ikinci' : ''), ust);
        b.type = 'button';
        h('span', '', b, yazi);
        if (kimlik) b.id = kimlik;
        b.onclick = is_;
        return b;
    }
    /** Rakip çıkınca: sayfanın üstünde, okunacak kadar duran bildirim */
    function uyar(yazi) {
        const t = h('div', 'lobby-error-toast', kap, yazi);
        t.setAttribute('role', 'alert');
        setTimeout(() => t.remove(), 3000);
    }

    /* ================================================================ Zıp'la oyna ================ */
    function tekBasla(istenen) {
        const alan = kap, kayit = kayitOku();
        temizle();
        kap = alan;
        veri = { opponentName: 'Zıp' };
        const d = Number.isInteger(istenen) && HarfTahminMotor.DUKKANLAR[istenen] ? istenen : HarfTahminMotor.siradaki(kayit), D = HarfTahminMotor.DUKKANLAR[d];
        const m = mac = HarfTahminMotor.kur(d, { haric: gorulen, ilkMi: d === 0 && !HarfTahminMotor.yildizi(kayit, 0) });
        gorulen = gorulen.concat(m.sen.kelime, m.zip.kelime).slice(-24);
        S = HarfTahminSahne.kur(kap, {
            kalip: HarfTahminMotor.kalip(m.sen.kelime), hak: HarfTahminMotor.HAK, benim: m.zip.kelime, ben: 'top', buyukAd: D.ad,
            vitrin: VITRIN[d], kucukVitrin: VITRIN[(d + 3) % 6],
        });
        S.kok.dataset.dukkan = d + 1;
        klavyeKur((harf) => cocukSoyler(m, harf));
        tekGoster(m);
        S.soz(D.soz);
        if (d === 0 && !kayit.gosterildi) S.el('A');
    }
    function tekGoster(m) {
        siramda = !m.bitti && m.sira === 'sen';
        S.kalan(HarfTahminMotor.kalan(m.sen), HarfTahminMotor.kalan(m.zip));
        if (!m.bitti) S.sira(siramda, siramda ? 'Sıra sende!' : 'Zıp seçiyor…');
        klavyeYenile();
    }
    const acikHarfler = (t) => Array.from(t.kelime).map((x, i) => (t.acik[i] ? x : null));
    function cocukSoyler(m, harf) {
        const r = HarfTahminMotor.soyle(m, 'sen', harf);
        if (!r) return;
        (r.var ? varlar : yoklar).push(harf);
        const adet = S.yak('buyuk', acikHarfler(m.sen), { harf, kaynak: basilan });
        ses(r.var ? 'success' : 'pop');
        S.poz('ben', r.var ? 'sevinc' : 'pit');
        // Sıra Zıp'a geçiyorsa ipucu şimdi yazılmaz: okunmadan silinirdi. Sıra çocuğa dönünce yazılır (zipSirasi)
        ipucu = r.var || m.bitti ? '' : ipucuBul(m.sen.yanlis);
        soyle(r.var ? HarfTahminMotor.dogruSozu(harf, adet) : `${HarfTahminMotor.yokSozu(harf)} ${m.sira === 'sen' ? ipucu : ''}`.trim());
        tekGoster(m);
        if (m.bitti) dukkanBitti(m); else if (m.sira === 'zip') zipSirasi(m, ZIP_ILK + (r.var ? 0 : 500));
    }
    function zipSirasi(m, ms) {
        S.later(() => {
            if (mac !== m || m.bitti || m.sira !== 'zip') return;
            const r = HarfTahminMotor.soyle(m, 'zip', HarfTahminMotor.zipHarfi(m));
            S.yak('kucuk', acikHarfler(m.zip), { harf: r.harf });
            ses(r.var ? 'star' : 'tap');
            S.poz('o', r.var ? 'sevinc' : 'pit');
            tekGoster(m);
            soyle(r.tamam ? `Zıp senin tabelanı yaktı! ${ipucu || 'Sen de sürdür, seninki yanabilir.'}` : r.var ? `Zıp ${r.harf} dedi: senin tabelanda yandı.` : `Zıp ${r.harf} dedi: sende yok. ${ipucu || 'Sıra sende!'}`);
            if (m.sira === 'zip') zipSirasi(m, ZIP_SONRA); else ses('tap');
        }, ms);
    }

    function dukkanBitti(m) {
        bitti = true;
        // Son harfte yazılır: sonuç kartını beklemeden çıkan çocuk yıldızını yitirmez
        const k = kayitOku(), y = HarfTahminMotor.yildiz(m);
        HarfTahminMotor.yildizYaz(k, m.dukkan, y);
        k.gosterildi = true;
        kayitYaz(k);
        klavyeYenile();
        S.sira(null, m.sen.tamam ? 'Tabela yandı!' : 'Dükkân kapandı');
        S.later(() => {
            S.yak('buyuk', Array.from(m.sen.kelime), { sonradan: true });
            S.yak('kucuk', Array.from(m.zip.kelime), { sonradan: true });
            S.poz('ben', m.sen.tamam ? 'sevinc' : 'dur', 0);
            S.poz('o', 'sevinc', 0);
            S.soz('');
            ses(m.sen.tamam ? 'complete' : 'star');
            if (m.sen.tamam) { try { Particles.celebrate(); } catch (e) { /* süs */ } }
            const kart = kartKur({ ...HarfTahminMotor.dukkanSonucu(m), sinif: m.sen.tamam ? 'win' : 'lose' }, [[HarfTahminMotor.DUKKANLAR[m.dukkan].ad, m.sen.kelime], ['Senin tabelan', m.zip.kelime]], y);
            const son = m.sen.tamam && m.dukkan === HarfTahminMotor.DUKKANLAR.length - 1;
            const ileri = () => { if (gecis) gecis.dur(); if (son) sokakSonu(); else tekBasla(m.sen.tamam ? m.dukkan + 1 : m.dukkan); };
            dugme(kart.dip, 'Menü', 'it-menu', menuye, true);
            const b = dugme(kart.dip, m.sen.tamam ? 'Sonraki' : 'Bir daha dene', 'it-ileri', ileri);
            gecis = gecisKur(kart.kok, b, ileri);
            S.sonuc(kart.kok);
            b.focus({ preventScroll: true });
        }, HarfTahminSahne.AZ() ? 250 : 900);
    }
    /** Sonuç kartı 6 sn'de dolan çizgiyle durur, sonra kendiliğinden geçer. Karta dokunan bekletir, yeniden dokununca geçer */
    function gecisKur(kart, b, ileri) {
        const cizgi = h('i', 'it-cizgi', b), t0 = 250;
        let gecen = 0, durdu = false, saat = null;
        const adim = () => { if (!durdu && !document.hidden) gecen += t0; cizgi.style.transform = `scaleX(${Math.min(1, gecen / GECIS)})`; if (gecen >= GECIS) ileri(); };
        const dur = () => { clearInterval(saat); saat = null; };
        saat = setInterval(adim, t0);
        kart.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button') || !saat) return;
            if (durdu) { ileri(); return; }
            durdu = true;
            kart.classList.add('bekliyor');
        });
        return { dur };
    }
    function menuye() {
        const alan = kap;
        temizle();
        Lobby.show(id, alan, { onGameStart: (g) => init(alan, g) });
    }
    /** Altıncı dükkândan sonra: bütün sokak, toplam yıldız */
    function sokakSonu() {
        const alan = kap, k = kayitOku(), L = HarfTahminMotor.DUKKANLAR, yanan = L.filter((_, i) => HarfTahminMotor.yandi(k, i)).length, hepsi = yanan === L.length;
        temizle();
        kap = alan;
        kap.innerHTML = '';
        const kok = h('div', 'it it-final duz', kap);
        HarfTahminSahne.taze(kok);
        HarfTahminSahne.resimler(kok);
        h('div', 'it-arka', kok);
        HarfTahminSahne.resim('zip_sevinc', 'it-dans sol', kok);
        HarfTahminSahne.resim('top_sevinc', 'it-dans sag', kok);
        const p = h('div', 'it-final-kart mp-game-over', kok);
        h('h2', '', p, hepsi ? 'Bütün sokak ışıl ışıl!' : 'Sokağın sonuna geldin!');
        h('p', 'it-neden', p, hepsi ? `${L.reduce((t, _, i) => t + HarfTahminMotor.yildizi(k, i), 0)} yıldız topladın.` : `${yanan} tabela yanıyor, ${L.length - yanan} tabela seni bekliyor.`);
        sokak(p, k, (i) => tekBasla(i));
        const d = h('div', 'it-dugmeler', p);
        dugme(d, 'Menü', 'it-menu', menuye, true);
        dugme(d, hepsi ? 'Baştan başla' : 'Devam et', 'it-ileri', () => tekBasla(hepsi ? 0 : HarfTahminMotor.siradaki(k))).focus({ preventScroll: true });
        S = { yoket: () => kok.remove(), later() {} };
        ses('complete');
        if (hepsi) { try { Particles.celebrate(); } catch (e) { /* süs */ } }
    }

    /* ================================================================ lobi ================ */
    /** Altı dükkânlık sokak: yanan dükkânın camı ışıklı, tabelasında yıldızları. Dükkâna dokununca oradan başlar */
    function sokak(ust, k, sec) {
        const s = h('div', 'it-sokak', ust), sira = HarfTahminMotor.siradaki(k), n = HarfTahminMotor.ipAmpulu(k);
        s.setAttribute('role', 'group');
        s.setAttribute('aria-label', 'Dükkânlar');
        if (n) { const ip = h('div', 'it-ip', s); ip.setAttribute('role', 'img'); ip.setAttribute('aria-label', `Işık ipinde ${n} ampul`); for (let i = 0; i < n; i++) h('i', '', ip).style.setProperty('--i', i); }
        HarfTahminMotor.DUKKANLAR.forEach((D, i) => {
            const y = HarfTahminMotor.yildizi(k, i), b = h('button', 'it-dukkan' + (HarfTahminMotor.yandi(k, i) ? ' yanik' : '') + (i === sira ? ' siradaki' : ''), s);
            b.type = 'button';
            b.dataset.dukkan = i + 1;
            b.setAttribute('aria-label', `${D.ad}, ${y ? y + ' yıldız' : 'sönük'}`);
            HarfTahminSahne.resim('v_' + VITRIN[i], 'it-mal', h('span', 'it-ev', b));
            const yl = h('span', 'it-mini', b);
            for (let j = 0; j < 3; j++) HarfTahminSahne.resim('', j < y ? 'var' : 'bos', yl, HarfTahminSahne.ortak('yildiz'));
            h('span', 'it-ad', b, D.ad);
            b.onclick = () => sec(i);
        });
        return s;
    }
    const lobi = {
        /** Lobinin her yeni ekranı. Çift dokunuşun ikincisi yeni gelen düğmeye düşmez: "Oluştur"unki "İptal"e gelip odayı kapatıyordu */
        ekran(kok) {
            kok.dataset.oyun = id;                          // css/harf-tahmin.css
            HarfTahminSahne.taze(kok);
        },
        /** Lobinin ana ekranı. api.oyna(veri): oyunu açar */
        ana(ek, api) {
            const kok = ek.closest('[data-oyun]') || ek, k = kayitOku(), d = HarfTahminMotor.siradaki(k);
            kok.classList.add('it-lobi', 'duz');
            HarfTahminSahne.resimler(kok);
            sokak(ek, k, (i) => api.oyna({ tek: true, dukkan: i }));
            const b = dugme(ek, 'Zıp\'la oyna', 'it-tek', () => api.oyna({ tek: true, dukkan: d }));
            h('small', '', b, HarfTahminMotor.DUKKANLAR[d].ad);
            h('p', 'it-ya', ek, 'ya da arkadaşınla:');
            b.focus({ preventScroll: true });                          // Enter sıradaki dükkânı açar
        },
        /**
         * "Kelimeni yaz" ekranı: tabela diliyle yönerge, ünlü kutuları yuvarlak, üç öneri. api: { uzunluk, koy(kelime) }
         * Yönerge, öneriler ve uyarı tek yeri paylaşır (data-mesaj, css): küçük telefonda klavye ve "Gönder" hep ekranda kalır
         */
        yaz(ekran, api) {
            const M = HarfTahminMotor, al = (q) => ekran.querySelector(q), kutular = al('.word-boxes'), durum = al('.word-setup-status'), gir = al('.word-gir');
            ekran.classList.add('it-yaz', 'duz');
            HarfTahminSahne.resimler(ekran);
            ekran.style.setProperty('--n', api.uzunluk);
            al('h2').textContent = 'Tabelana bir kelime sakla';
            al('.word-setup-info').textContent = `${api.uzunluk} harfli olsun. ${al('.word-setup-opponent strong').textContent} harf harf yakacak.`;
            const yer = h('div', 'it-oneriler');
            al('.word-setup-info').after(yer);

            const oneriler = () => Array.from(yer.children);
            /** Kısa haber ("Rakip hazır!") açık öneriyi örtmez; uyarı ve kabul örter */
            const goster = () => {
                ekran.dataset.mesaj = durum.textContent && (!yer.childElementCount || /error|accepted/.test(durum.className)) ? 'durum' : yer.childElementCount ? 'oneri' : 'bilgi';
                oner.disabled = durum.classList.contains('accepted');      // kelime gitti: öneri de "Gönder" gibi söner
            };
            const uyariSil = () => { if (durum.classList.contains('error')) { durum.textContent = ''; durum.className = 'word-setup-status'; } };
            const bicim = () => Array.from(kutular.children).forEach((b) => b.classList.toggle('unlu', M.unlu(b.textContent)));
            /** Yan yana sığmayan öneri gizlenir (dar yatık telefonda uzun kelime) */
            const sigdir = () => { const L = oneriler(); L.forEach((b) => { b.style.visibility = ''; }); L.forEach((b) => { if (b.offsetTop > L[0].offsetTop + 4) b.style.visibility = 'hidden'; }); };
            const izle = (oge, f) => { if (typeof MutationObserver === 'function') new MutationObserver(f).observe(oge, { childList: true, subtree: true, characterData: true, attributeFilter: ['class'] }); };
            izle(kutular, () => { bicim(); uyariSil(); });                 // kelime değişti: eski uyarı kalkar
            izle(durum, goster);
            const gozcu = typeof ResizeObserver === 'function' ? new ResizeObserver(() => requestAnimationFrame(sigdir)) : null;      // ekran döndü ya da yazı tipi geç indi

            let verilen = [];
            const oner = h('button', 'it-oneri yeni', null, 'Kelime öner');
            oner.type = 'button';
            oner.onclick = () => {
                const L = window.SozcukBankasi.oner(api.uzunluk, 3, verilen);
                verilen = verilen.concat(L.map((r) => r.duz)).slice(-15);
                yer.textContent = '';
                L.forEach((r) => { const b = h('button', 'it-oneri', yer, r.duz); b.type = 'button'; b.onclick = () => { api.koy(r.duz); bicim(); }; });
                oner.textContent = 'Başka öner';
                uyariSil();
                goster();
                sigdir();
                if (gozcu) { gozcu.disconnect(); [yer, ...oneriler()].forEach((e) => gozcu.observe(e)); }
            };
            gir.prepend(oner);
            goster();
        },
    };

    function destroy() {
        temizle();
        Multiplayer.offAll();
        if (kap) kap.innerHTML = '';
    }

    return { id, isMultiplayer, init, destroy, lobi };
})();
