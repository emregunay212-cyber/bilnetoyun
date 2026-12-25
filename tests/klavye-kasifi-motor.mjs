/* Klavye Kâşifi — tarayıcısız deneyler (CI'a kendiliğinden girer: *-motor.mjs). Çalıştırma: node tests/klavye-kasifi-motor.mjs
   Resimler: çocuk sözcüğü resimden öğrenir → resim sözcüğün kendisi olmalı, içki / silah resmi olmamalı.
   Yıldız: bölüm bittiği ANDA yazılır, kısımda oynanan bölüm payıyladır, pay girişler arasında birikir, ölçü ilk basışta doğru tuştur. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { hub, rng, deneyci } = createRequire(import.meta.url)('./helpers/sahte-ekran.js');
const { dene, bitir } = deneyci();

const ac = (o) => { const H = hub('klavye-kasifi', 'KlavyeKasifi', o); H.ac(1); return H; };
const icerik = Array.from(ac().modul.levels);          // sayfanın dizisi → Node'un dizisi (deepEqual ayırır)
const kucuk = (s) => s.toLocaleLowerCase('tr-TR');
const resimliler = icerik.flatMap((k) => Array.from(k.stages).flatMap((b) => b.items.filter(Array.isArray).map(([metin, resim]) => ({ metin, resim, yer: k.name + ' / ' + b.name }))));
const harfResmi = ac().al('TR').letterImages;

// Resim neyi gösteriyor (karışmış olanlar ve sık kullanılanlar): resim bu sözcüğün geçmediği metne konamaz
const GOSTERIR = { '🍎': 'elma', '🍐': 'armut', '🍌': 'muz', '🍇': 'üzüm', '🪑': 'sandalye', '🎠': 'atlıkarınca', '☂️': 'şemsiye', '🍄': 'mantar', '🎵': 'nota',
    '🐱': 'kedi', '🐶': 'köpek', '🐿️': 'sincap', '🐝': 'arı', '🌙': 'ay', '🏠': 'ev', '🚪': 'kapı' };
const YASAK = ['🍾', '🍶', '🍷', '🍸', '🍹', '🍺', '🍻', '🥂', '🥃', '🚬', '🔫', '🔪', '💣', '🗡️'];

console.log('Resimler');
dene('resim, yanındaki sözcüğü gösterir (harf listesi, kelimeler, cümleler)', () => {
    const hepsi = resimliler.concat(Object.entries(harfResmi).flatMap(([h, l]) => l.map((x) => ({ metin: x.word, resim: x.emoji, yer: 'harf ' + h }))));
    const yanlis = hepsi.filter((x) => GOSTERIR[x.resim] && !kucuk(x.metin).includes(GOSTERIR[x.resim]));
    assert.deepEqual(yanlis.map((x) => `${x.yer}: «${x.metin}» ${x.resim} (${GOSTERIR[x.resim]})`), []);
    return hepsi.length + ' resim';
});
dene('harf listesinde iki sözcük aynı resmi paylaşmaz; sözcük o harfle başlar', () => {
    const gorulen = new Map(), sorun = [];
    for (const [h, l] of Object.entries(harfResmi)) {
        assert.ok(l.length, h + ' harfinin resmi yok');
        for (const x of l) {
            if (gorulen.has(x.emoji)) sorun.push(`${x.emoji}: ${gorulen.get(x.emoji)} ve ${x.word}`);
            gorulen.set(x.emoji, x.word);
            if (h !== 'Ğ' && x.word[0] !== h) sorun.push(`${h}: ${x.word}`);
        }
    }
    assert.deepEqual(sorun, []);
});
dene('içki, sigara ve silah resmi yok', () => {
    const l = resimliler.concat(Object.values(harfResmi).flat().map((x) => ({ metin: x.word, resim: x.emoji, yer: 'harf' })));
    assert.deepEqual(l.filter((x) => YASAK.includes(x.resim)).map((x) => `${x.yer}: «${x.metin}» ${x.resim}`), []);
});

// ── Yıldız ──
const bolumNo = (kisim, bolum) => icerik.slice(0, kisim).reduce((n, k) => n + k.stages.length, 0) + bolum + 1;
const TUSLAR = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZQWX '];
/* Çocuk: p = basışın doğru olma olasılığı; rastgele = tuşlara gelişigüzel basar. dur() true dönünce bırakır. */
function oyna(H, { p = 1, r = Math.random, rastgele = false, dur }) {
    for (let i = 0; i < 400000; i++) {
        if (dur()) return i;
        const b = H.kok().dataset.beklenen;
        if (!b) { H.ilerlet(100); continue; }
        H.tus({ key: rastgele ? TUSLAR[Math.floor(r() * TUSLAR.length)] : r() < p ? b : (b === 'A' ? 'S' : 'A'), code: '' });
        if (dur()) return i;                 // bölümün son harfi: saat ilerletilmeden bak
        H.ilerlet(150);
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

console.log('Yıldız');
dene('bölüm bittiği anda yıldız kayıtta: hemen çıkan çocuk yitirmez', () => {
    const H = ac();
    sec(H, 0, 0);
    oyna(H, { dur: turSonu(H, H.kok().querySelectorAll('.kk-slot').length) });
    assert.equal(H.kok().dataset.bolum, '1/39', 'sıradaki bölüm daha başlamadı');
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
dene('gelişigüzel basan çocuk en çok 1 yıldız', () => {
    for (const kisim of [0, 1]) for (const tohum of [1, 2]) assert.equal(kisimOyna(kisim, 0, { rastgele: true, r: rng(tohum) }).yildiz(kisim + 1), 1, icerik[kisim].name);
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
    assert.equal(ac({ depo: ayni }).yildiz(5), 1, '27. bölüm dört kez');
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
