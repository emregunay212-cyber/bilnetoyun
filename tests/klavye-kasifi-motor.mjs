/* Klavye Kâşifi (Tıkır'ın Gezi Defteri) — tarayıcısız deneyler (CI'a kendiliğinden girer: *-motor.mjs). Çalıştırma: node tests/klavye-kasifi-motor.mjs
   Fotoğraflar: çocuk sözcüğü resimden öğrenir → fotoğrafın sözü metinde geçmeli, emoji hiç yok.
   Küçük harf: büyüğü gösterilmeden sorulmaz. Yıldız: bölüm bittiği ANDA yazılır, kısımda oynanan bölüm payıyladır, pay girişler
   arasında birikir, ölçü ilk basışta doğru tuştur. Doğru tuşa çift basmak yanlış sayılmaz. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

// Resim yükleyicisi tarayıcı ister (currentScript, URL): sahte ekranda yerine "resim yok" konur, oyun sözcükle oynanır
const asilOku = fs.readFileSync;
fs.readFileSync = (d, ...a) => (/js[\\/]oyun-gorsel\.js$/.test(String(d)) ? 'window.OyunGorsel = null;' : asilOku(d, ...a));
const { hub, rng, deneyci } = createRequire(import.meta.url)('./helpers/sahte-ekran.js');
const { dene, bitir } = deneyci();

const ac = (o) => { const H = hub('klavye-kasifi', 'KlavyeKasifi', o); H.ac(1); return H; };
const icerik = Array.from(ac().modul.levels);          // sayfanın dizisi → Node'un dizisi (deepEqual ayırır)
const M = ac().al('KlavyeKasifiMotor'), FOTO = ac().al('KLAVYE_KASIFI_FOTO'), HARF = ac().al('KLAVYE_KASIFI_HARF');
const kucuk = (s) => s.toLocaleLowerCase('tr-TR');
const oge = (o) => (Array.isArray(o) ? o : [o, null]);
const bolumler = icerik.flatMap((k) => Array.from(k.stages).map((b) => ({ k, b })));
const sozBasinda = (metin, kok) => (' ' + kucuk(metin).replace(/[^a-zçğıöşü0-9]+/g, ' ')).includes(' ' + kok);

console.log('Fotoğraflar');
dene('fotoğrafın sözü yanındaki metinde geçer (kelimeler, cümleler, küçük harfler)', () => {
    const sorun = [];
    let sayi = 0;
    bolumler.forEach(({ b }) => b.items.forEach((o) => {
        const [metin, foto] = oge(o);
        if (!foto) return;
        sayi++;
        const f = FOTO[foto];
        if (!f) { sorun.push(foto + ': listede yok'); return; }
        const uyar = b.kind === 'key' ? (metin === 'ğ' ? f.kok[0].includes('ğ') : f.kok[0].startsWith(kucuk(metin))) : Array.from(f.kok).some((x) => sozBasinda(metin, x));
        if (!uyar) sorun.push(`${b.name}: «${metin}» ${foto}`);
    }));
    assert.deepEqual(sorun, []);
    return sayi + ' fotoğraf';
});
dene('harf listesi: söz o harfle başlar (Ğ içinde), iki harf aynı fotoğrafı paylaşmaz', () => {
    const gorulen = new Map(), sorun = [];
    for (const [h, l] of Object.entries(HARF)) {
        assert.ok(l.length, h + ' harfinin fotoğrafı yok');
        for (const ad of l) {
            if (!FOTO[ad]) { sorun.push(ad + ' listede yok'); continue; }
            if (gorulen.has(ad)) sorun.push(`${ad}: ${gorulen.get(ad)} ve ${h}`);
            gorulen.set(ad, h);
            const soz = FOTO[ad].kok[0];
            if (h === 'Ğ' ? !soz.includes('ğ') : soz[0] !== kucuk(h)) sorun.push(`${h}: ${soz}`);
        }
    }
    assert.deepEqual(sorun, []);
});
dene('her fotoğrafın ve manzaranın resmi üretilmiş, listede olmayan resim yok; emoji hiç yok', () => {
    const T = ac().al('OYUN_GORSEL')['klavye-kasifi'], kare = Object.keys(T.kare).filter((k) => k.startsWith('f_')).map((k) => k.slice(2));
    const istenen = Object.keys(FOTO).filter((k) => !FOTO[k].manzara);
    assert.deepEqual(istenen.filter((k) => !kare.includes(k)), [], 'resmi olmayan');
    assert.deepEqual(kare.filter((k) => !istenen.includes(k)), [], 'kullanılmayan');
    icerik.forEach((k) => assert.ok(T.tek[k.manzara], k.manzara));
    ['klavye-kasifi.js', 'klavye-kasifi-icerik.js', 'klavye-kasifi-motor.js'].forEach((d) =>
        assert.deepEqual(asilOku(new URL('../js/games/' + d, import.meta.url), 'utf8').match(/\p{Extended_Pictographic}/gu), null, d));
    return istenen.length + ' fotoğraf';
});

console.log('Bölümler');
dene('40 bölüm; küçük harf büyüğü gösterilmeden sorulmaz (18. bölüm, sırası her girişte aynı)', () => {
    assert.equal(bolumler.length, 40);
    const { b } = bolumler[17];
    assert.deepEqual([b.name, b.kind, b.order], ['Büyük ve küçük', 'key', 'fixed']);
    const ogretilen = new Set();
    b.items.forEach((o) => {
        const [metin, , ek] = oge(o);
        if (ek && ek.es) { assert.equal(ek.es, metin.toLocaleUpperCase('tr-TR')); ogretilen.add(metin); } else assert.ok(ogretilen.has(metin), 'tanıtılmadan soruldu: ' + metin);
    });
    // Başka hiçbir harf bölümü küçük harf sormaz; cümleler (küçük harfle yazılı) bu bölümden sonra gelir
    bolumler.forEach(({ b: x }, i) => { if (x.kind !== 'sentence' && i !== 17) x.items.forEach((o) => assert.equal(oge(o)[0], oge(o)[0].toLocaleUpperCase('tr-TR'), x.name)); });
    assert.ok(bolumler.findIndex((x) => x.b.kind === 'sentence') > 17);
    // Kapakta iki harf (A a) yalnız 18-21'de
    assert.deepEqual(bolumler.map((x, i) => (x.b.kapak === 'iki' ? i + 1 : 0)).filter(Boolean), [18, 19, 20, 21]);
});
dene('30 kelime/dakika 35 dakikada bitiremez, 48 kelime/dakika bitirir', () => {
    // 5 vuruş = 1 kelime. Oyunun beklettiği: tur arası 0,12 sn, bölümün son fotoğrafı 1,6 sn, şerit 2 sn, kısım 4,2 sn
    const vurus = bolumler.reduce((n, { b }) => n + b.items.reduce((m, o) => m + M.vurus(b, o), 0), 0);
    const tur = bolumler.reduce((n, { b }) => n + b.items.length, 0), bekleme = (tur - 40) * 0.12 + 40 * 1.6 + 34 * 2 + 5 * 4.2;
    const dk = (kelime) => (vurus / (kelime * 5 / 60) + bekleme) / 60;
    assert.ok(dk(30) > 35, dk(30).toFixed(1) + ' dk');
    assert.ok(dk(48) < 30, dk(48).toFixed(1) + ' dk');
    return `30 → ${dk(30).toFixed(1)} dk, 48 → ${dk(48).toFixed(1)} dk`;
});

console.log('Kurallar');
dene('yanlışta fark söylenir', () => {
    const S = M.yanlisSozu;
    assert.equal(S('G', 'S'), 'Bu G. S yanan tuşta.');
    assert.equal(S('I', 'İ'), 'Bu noktasız I. Noktalı İ yanan tuşta.');
    assert.equal(S('İ', 'I'), 'Bu noktalı İ. Noktasız I yanan tuşta.');
    assert.equal(S('İ', 'I', true), 'Bu noktalı i. Noktasız ı yanan tuşta.');
    assert.equal(S('S', 'Ş'), 'Bu çengelsiz S. Çengelli Ş yanan tuşta.');
    assert.equal(S('A', ' '), 'Bu A. Şimdi yanan Boşluk tuşuna bas.');
    assert.equal(S(' ', 'A'), 'Bu Boşluk. A yanan tuşta.');
    assert.equal(S('?', '.'), 'Bu soru işareti. Nokta yanan tuşta.');
    // "Bu 3. 8 yanan tuşta" üçüncü ya da 3.8 diye okunurdu
    assert.equal(S('3', '8'), 'Bu 3 tuşu. 8 yanan tuşta.');
    assert.equal(S('3', 'A'), 'Bu 3 tuşu. A yanan tuşta.');
});
dene("Shift'li işarette tuş doğruysa söylenen Shift'tir; işaretlerin hepsinin adı var", () => {
    const T = {}, ad = (h) => M.ISARET[h] || h, isaret = [];
    ac().al('KlavyeDizilim').kasifi.satirlar().flat().forEach((k) => { if (Array.isArray(k)) { T[k[1]] = k[0]; isaret.push(k[0], k[1]); } });
    const S = (b, i) => M.yanlisSozu(b, i, false, T);
    assert.equal(S('*', '?'), "Tuş doğru! Shift'i basılı tut, yeniden bas.");
    assert.equal(S('1', '!'), "Tuş doğru! Shift'i basılı tut, yeniden bas.");
    assert.equal(S('M', '?'), "Bu M. Shift'i basılı tut, yanan tuşa bas.");
    assert.equal(S('=', '?'), "Shift'i basılı tut, yanan tuşa bas.");
    assert.equal(S(':', '.'), "Tuş doğru! Bu kez Shift'e basmadan.");
    assert.equal(S('!', '1'), "Tuş doğru! Bu kez Shift'e basmadan.");
    assert.equal(S(';', '.'), 'Bu noktalı virgül. Nokta yanan tuşta.');
    assert.deepEqual(isaret.filter((h) => !/\d/.test(h) && ad(h) === h), [], 'adı olmayan işaret');
});
dene('çift basış yalnız hemen ardından gelen aynı tuştur', () => {
    const C = M.ciftBasis, son = { tus: 'KeyK', an: 1000 };
    assert.equal(C(son, { tus: 'KeyK', an: 1030 }), true);
    assert.equal(C(son, { tus: 'KeyK', an: 1330 }), true);
    assert.equal(C(son, { tus: 'KeyK', an: 1400 }), false, 'yeni harfi görecek kadar bekledi');
    assert.equal(C(son, { tus: 'KeyL', an: 1030 }), false);
    assert.equal(C(null, { tus: 'KeyK', an: 1030 }), false);
});
dene('dar tuşta beklenenin alanı 44 pikseldir, komşunun ortası yine komşudur', () => {
    const b = { x: 100, y: 0, w: 24, h: 48 }, k = { x: 127, y: 0, w: 24, h: 48 };
    assert.equal(M.beklenenMi(131, 24, b, k), true, 'komşunun beklenene bakan kenarı');
    assert.equal(M.beklenenMi(139, 24, b, k), false, 'komşunun ortası');
    assert.equal(M.beklenenMi(125.5, 24, b, null), true, 'aralık');
    assert.equal(M.beklenenMi(95, 24, b, null), true);
    assert.equal(M.beklenenMi(80, 24, b, null), false);
    const genis = { x: 100, y: 0, w: 60, h: 50 };
    assert.equal(M.beklenenMi(163, 24, genis, { x: 165, y: 0, w: 60, h: 50 }), false, 'geniş tuş büyümez');
});
dene('fotoğrafın eni bölümde altına yazılabilecek her söze göre kurulur: yazılan sözcük, noktalaması, biten fotoğrafın her adayı', () => {
    bolumler.forEach(({ b }) => {
        const l = Array.from(M.altYazilar(b, b.items, FOTO, HARF)), eksik = new Set();
        b.items.forEach((o) => {
            const metin = oge(o)[0];
            if (b.kind !== 'key') metin.split(' ').forEach((s) => { if (!l.includes(s)) eksik.add(s); });
            for (let i = 0; i < 24; i++) { const { ad } = M.hedefKur(b, o, FOTO, HARF, () => i / 24); if (ad && !l.includes(ad)) eksik.add(ad); }
        });
        assert.deepEqual([...eksik], [], b.name);
        assert.ok(l.length && l.every((s) => s && !s.includes('\n')), b.name);
    });
    const kelime = icerik[2].stages[5], cumle = icerik[5].stages[8];
    assert.ok(Array.from(M.altYazilar(kelime, kelime.items, FOTO, HARF)).includes('KAPLUMBAĞA'));
    assert.ok(Array.from(M.altYazilar(cumle, cumle.items, FOTO, HARF)).includes('yazabiliyorum.'));
});
dene('zor tuşlar en çok üç, en çok takılan önde; ızgara', () => {
    assert.deepEqual(Array.from(M.zorTuslar({ A: 1, B: 3, C: 0, D: 2, E: 1 })), ['B', 'D', 'A']);
    [8, 9, 10, 11, 12].forEach((n) => assert.equal(Math.ceil(n / M.izgara(n, true)), 2, n + ' fotoğraf iki sıra'));
});

// ── Yıldız ──
const bolumNo = (kisim, bolum) => icerik.slice(0, kisim).reduce((n, k) => n + k.stages.length, 0) + bolum + 1;
const TUSLAR = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZQWX '];
/* Çocuk: p = basışın doğru olma olasılığı; rastgele = tuşlara gelişigüzel basar; cift = her tuşa bu kadar ms arayla iki kez basar.
   dur() true dönünce bırakır. */
function oyna(H, { p = 1, r = Math.random, rastgele = false, cift = 0, dur }) {
    for (let i = 0; i < 400000; i++) {
        if (dur()) return i;
        const b = H.kok().dataset.beklenen;
        if (!b) { H.ilerlet(100); continue; }
        const key = rastgele ? TUSLAR[Math.floor(r() * TUSLAR.length)] : r() < p ? b : (b === 'A' ? 'S' : 'A');
        H.tus({ key, code: '' });
        if (dur()) return i;                 // bölümün son harfi: saat ilerletilmeden bak
        if (cift) { H.ilerlet(cift); H.tus({ key, code: '' }); if (dur()) return i; H.ilerlet(420); } else H.ilerlet(150);
    }
    throw new Error('bölüm bitmedi');
}
const sec = (H, kisim, bolum) => H.alan().querySelector(`[data-bolum-sec="${bolumNo(kisim, bolum)}"]`).gonder('click');
const kisimBitti = (H, kisim) => () => H.GameEngine.getCurrentLevel() > kisim + 1 || H.GameEngine.getState() === 'COMPLETED';
// Biten tur sayısı hedefe varınca true (bölümün son harfinde, sıradaki bölüm başlamadan)
const turSonu = (H, hedef) => { let tur = 0, bos = false; return () => { const b = !H.kok().dataset.beklenen; if (b && !bos) tur++; bos = b; return tur >= hedef; }; };
// Bir gün: sayfa yeniden açılır (aynı depo), bölümden başlanır, adet bölüm oynanır, son harften hemen sonra çıkılır
function gun(depo, kisim, bolum, adet = 1, cocuk = {}) {
    const H = ac({ depo });
    sec(H, kisim, bolum);
    oyna(H, { ...cocuk, dur: turSonu(H, Array.from(icerik[kisim].stages).slice(bolum, bolum + adet).reduce((n, s) => n + s.items.length, 0)) });
    H.cik();
    return H;
}
const kisimOyna = (kisim, bolum, cocuk, o) => { const H = ac(o); sec(H, kisim, bolum); oyna(H, { ...cocuk, dur: kisimBitti(H, kisim) }); return H; };

console.log('Akış');
dene('40 bölüm baştan sona biter; 18. bölümün sırası iki girişte aynı', () => {
    const H = ac(), gorulen = [];
    sec(H, 0, 0);
    oyna(H, { dur: () => { const b = H.kok().dataset.bolum; if (gorulen[gorulen.length - 1] !== b) gorulen.push(b); return H.GameEngine.getState() === 'COMPLETED'; } });
    assert.deepEqual(gorulen, Array.from({ length: 40 }, (_, i) => `${i + 1}/40`));
    assert.equal(H.toplam(), 18);
    const sira = (tohum) => { const h = ac({ tohum }), l = []; sec(h, 2, 6); oyna(h, { dur: () => { const b = h.kok().dataset.beklenen; if (b && h.kok().dataset.bolum === '18/40') l.push(h.kok().querySelector('.kk-letter__ana').textContent); return h.kok().dataset.bolum !== '18/40'; } }); return l.join(''); };
    assert.equal(sira(1), sira(99));
});
dene('hızlı yazan harf yitirmez: turlar arasında basılan tuşlar sıraya girer', () => {
    const H = ac();
    sec(H, 2, 1);                                     // dört harfli kelimeler
    const harf = () => H.kok().dataset.beklenen;
    let basilan = 0;
    for (let i = 0; i < 3; i++) {
        while (harf()) { H.tus({ key: harf(), code: '' }); basilan++; H.ilerlet(20); }
        // Yeni sözcük 120 ms sonra gelecek; çocuk 60 ms arayla sürdürüyor. Sözcüğü bilmediğimizden doğru harf yerine herhangi biri: hepsi işlenmeli
        const dolu = H.kok().querySelectorAll('.kk-tile').filter((x) => x.classList.contains('is-done')).length;
        assert.equal(dolu, 4);
        H.tus({ key: 'q', code: 'KeyQ' });
        H.ilerlet(130);
        assert.ok(/^Bu Q\./.test(H.kok().querySelector('.kk-instruction').textContent), 'arada basılan tuş sonra işlendi');
    }
    assert.equal(basilan, 15);
});
dene('ikiz harf hızla yazılır: dört harfli 12 kelime (SAAT dahil) 20 ms arayla, yanlış 0', () => {
    const H = ac();
    sec(H, 2, 1);
    for (let i = 0; i < 12; i++) { while (H.kok().dataset.beklenen) { H.tus({ key: H.kok().dataset.beklenen, code: '' }); H.ilerlet(20); } H.ilerlet(130); }
    assert.deepEqual([H.GameEngine.getScore().correct, H.GameEngine.getScore().wrong], [12, 0]);
});
dene('doğru tuşa çift basan yanlış yapmış sayılmaz; aynı tuşa sonradan basmak yanlıştır, takılı da kalmaz', () => {
    const H = ac(), harf = () => H.kok().dataset.beklenen, yanlis = () => H.GameEngine.getScore().wrong;
    sec(H, 0, 0);
    const ilk = harf();
    H.tus({ key: ilk, code: '' });
    H.ilerlet(60); H.tus({ key: ilk, code: '' });      // sırada beklerken
    H.ilerlet(200); H.tus({ key: ilk, code: '' });     // yeni harf geldikten sonra
    assert.notEqual(harf(), ilk);
    assert.equal(yanlis(), 0);
    H.ilerlet(200); H.tus({ key: ilk, code: '' });
    assert.equal(yanlis(), 1, 'aynı tuşa basıp duran çocuğa doğrusu gösterilir');
});
dene("Shift'i unutan çocuğa Shift söylenir; cümlede sıra işarete gelince bölümün Shift sözü yeniden yazar", () => {
    const H = ac(), harf = () => H.kok().dataset.beklenen, soz = () => H.kok().querySelector('.kk-instruction').textContent, taban = { '?': '*', '!': '1' };
    sec(H, 5, 1);                                     // 33. bölüm: tek tuş
    H.tus({ key: taban[harf()], code: '' });
    assert.equal(soz(), "Tuş doğru! Shift'i basılı tut, yeniden bas.");
    H.cik(); H.ac(1); sec(H, 5, 3);                   // 35. bölüm: soru cümleleri
    H.tus({ key: 'x', code: '' });
    while (harf() !== '?') { H.tus({ key: harf(), code: '' }); H.ilerlet(150); if (harf() !== '?') assert.match(soz(), /^Doğru!/); }
    assert.equal(soz(), 'Soru işareti için Shift tuşunu basılı tut!');
    H.tus({ key: '*', code: '' });
    assert.equal(soz(), "Tuş doğru! Shift'i basılı tut, yeniden bas.");
});
dene('durağı Boşluk\'la seçerken çift basan ilk harfte yanlış yapmış sayılmaz', () => {
    const H = ac(), yanlis = () => H.GameEngine.getScore().wrong;
    sec(H, 0, 0);
    H.ilerlet(150); H.tus({ key: ' ', code: 'Space' });
    assert.equal(yanlis(), 0);
    H.ilerlet(400); H.tus({ key: ' ', code: 'Space' });
    assert.equal(yanlis(), 1);
});
dene('Enter Boşluk değildir: Boşluk yanar, yanlış sayılmaz', () => {
    const H = ac();
    sec(H, 1, 0);
    while (H.kok().dataset.beklenen !== ' ') { H.tus({ key: H.kok().dataset.beklenen, code: '' }); }
    H.tus({ key: 'Enter', code: 'Enter' });
    assert.equal(H.kok().dataset.beklenen, ' ');
    assert.ok(H.kok().querySelector('.kk-key--space').classList.contains('is-target'));
    assert.match(H.kok().querySelector('.kk-instruction').textContent, /Boşluk/);
    assert.equal(H.kok().querySelectorAll('.is-wrong').length, 0);
});

console.log('Yıldız');
dene('bölüm bittiği anda yıldız kayıtta: hemen çıkan çocuk yitirmez', () => {
    const H = ac();
    sec(H, 0, 0);
    oyna(H, { dur: turSonu(H, H.kok().querySelectorAll('.kk-slot').length) });
    assert.equal(H.kok().dataset.bolum, '1/40', 'sıradaki bölüm daha başlamadı');
    H.cik();
    assert.equal(H.yildiz(1), 1);
});
dene('kısmın tamamı hatasız → her kısımda 3 yıldız; yalnız kendi kısmına yazılır', () => {
    icerik.forEach((k, i) => {
        const H = kisimOyna(i, 0, {});
        assert.equal(H.yildiz(i + 1), 3, k.name);
        assert.equal(H.toplam(), 3, k.name + ': başka kısma yıldız gitmedi');
    });
});
dene('her tuşa çift basan kusursuz çocuk da 3 yıldız alır: altı kısım, 30-330 ms arayla', () => {
    icerik.forEach((k, i) => {
        const H = kisimOyna(i, 0, { cift: [30, 100, 180, 250, 330, 140][i] });
        assert.equal(H.yildiz(i + 1), 3, k.name);
        const y = H.Progress.getSettings().kkBolumYildiz;
        assert.deepEqual(Object.values(y), Array.from(k.stages, () => 3), k.name + ': her bölüm 3');
    });
});
dene('yalnız son bölümü oynayan bütün kısmın yıldızını almaz (eskiden 6 bölümle 18 yıldız)', () => {
    const y = icerik.map((k, i) => kisimOyna(i, k.stages.length - 1, {}).yildiz(i + 1));
    assert.ok(y.every((x) => x === 1), 'yıldızlar ' + y.join(' '));
});
dene('aynı çocuk her kısımda aynı ölçüyle: 100 basışta 95 doğru → 3, 82 doğru → 2, 60 doğru → 1 yıldız (Cümleler dahil)', () => {
    for (const [p, beklenen] of [[0.95, 3], [0.82, 2], [0.6, 1]]) {
        for (const kisim of [1, 2, 3, 5]) for (const tohum of [1, 2, 3]) {
            assert.equal(kisimOyna(kisim, 0, { p, r: rng(tohum * 97 + kisim) }).yildiz(kisim + 1), beklenen, `${icerik[kisim].name}, %${p * 100}, çocuk ${tohum}`);
        }
    }
});
dene('gelişigüzel basan çocuk takılmaz ve en çok 1 yıldız alır: 40 bölüm, 25 çocuk', () => {
    let uc = 0, iki = 0, say = 0;
    bolumler.forEach(({ b }, i) => {
        for (let t = 1; t <= 25; t++) {
            // Kural yeter: yanlışta doğru tuş yanar ama rastgele basan onu da rastgele bulur → ilk basışta doğru oranı 1 / tuş sayısı
            const r = rng(i * 131 + t), n = b.items.reduce((m, o) => m + M.vurus(b, o), 0), tus = b.items.some((o) => /[0-9.,?!]/.test(oge(o)[0])) ? 47 : 33;
            let ilk = 0;
            for (let k = 0; k < n; k++) if (r() < 1 / tus) ilk++;
            const y = M.bolumYildizi(ilk, n);
            say++; if (y === 3) uc++; if (y === 2) iki++;
        }
    });
    assert.deepEqual([uc, iki], [0, 0]);
    for (const kisim of [0, 1]) for (const tohum of [1, 2]) assert.equal(kisimOyna(kisim, 0, { rastgele: true, r: rng(tohum) }).yildiz(kisim + 1), 1, icerik[kisim].name);
    return say + ' bölüm hesabı + 4 gerçek kısım';
});
dene('kısmı günlere bölen çocuk da 3 yıldız alır: her gün bir bölüm ya da yarısı bugün yarısı yarın', () => {
    icerik.forEach((k, i) => {
        const depo = new Map();
        let H;
        k.stages.forEach((s, b) => { H = gun(depo, i, b); });
        assert.deepEqual([H.yildiz(i + 1), H.toplam()], [3, 3], k.name + ', her gün bir bölüm');
    });
    const depo = new Map();
    assert.equal(gun(depo, 0, 0, 3).yildiz(1), 2, 'ilk gün 1-3');
    assert.equal(gun(depo, 0, 3, 3).yildiz(1), 3, 'ertesi gün 4-6');
});
dene('aynı bölümü tekrarlamak birikmez; kötü tekrar düşürmez, iyi tekrar yükseltir', () => {
    const ayni = new Map();
    for (let i = 0; i < 4; i++) gun(ayni, 4, 0);
    assert.equal(ac({ depo: ayni }).yildiz(5), 1, '28. bölüm dört kez');
    const depo = new Map(), kotu = { p: 0.5, r: rng(8) };
    for (const b of [0, 1, 2, 3]) gun(depo, 4, b, 1, kotu);
    assert.equal(ac({ depo }).yildiz(5), 1, 'yarı yarıya yanlış');
    for (const b of [0, 1, 2, 3]) gun(depo, 4, b);
    assert.equal(ac({ depo }).yildiz(5), 3, 'aynı bölümler hatasız');
    const saklanan = () => JSON.stringify(ac({ depo }).Progress.getSettings().kkBolumYildiz), once = saklanan();
    const H = gun(depo, 4, 1, 1, kotu);
    assert.deepEqual([H.yildiz(5), saklanan(), H.yazilan], [3, once, []], 'kötü tekrar hiçbir şey yazmaz');
});
dene('saklanan yıldız kaldığı yeri göstermez, öteki ayarlara dokunmaz, buluttan aynı biçimde döner', () => {
    const depo = new Map(), H0 = ac({ depo }), secici = () => ac({ depo }).kok().torun().map((e) => e.tagName + e.className + JSON.stringify(e.oz) + e.textContent).join('|');
    H0.Progress.saveSetting('kkSpeech', true);
    const once = secici();
    gun(depo, 4, 0, 2);
    assert.equal(secici(), once, 'seçici ilk günküyle aynı');
    const s = ac({ depo }).Progress.getSettings();
    assert.deepEqual([s.kkSpeech, s.soundEnabled], [true, true]);
    // Realtime Database anahtarları salt sayı olan nesneyi diziye çevirir: anahtar harfle başlamalı
    assert.deepEqual(Object.keys(s.kkBolumYildiz).filter((k) => !/^[a-z][a-z0-9]*$/.test(k)), []);
});
dene('yıldız iki kez yazılmaz; eski kayıt düşmez', () => {
    const y = kisimOyna(0, 0, {}).yazilan;
    assert.deepEqual([...new Set(y)].filter((x) => x !== '{}'), ['{"1":1}', '{"1":2}', '{"1":3}']);
    assert.equal(y.length, icerik[0].stages.length + 3, 'bölüm başına bir, yükselen kısım yıldızı başına bir yazım; kısım sonunda yok');
    const H = kisimOyna(0, 0, { p: 0.6, r: rng(5) }, { kayit: { 1: 3, 4: 2 } });
    assert.deepEqual([H.yildiz(1), H.yildiz(4), [...new Set(H.yazilan)]], [3, 2, ['{"1":3,"4":2}']]);
});

bitir();
