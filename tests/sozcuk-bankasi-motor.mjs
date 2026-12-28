/* SÖZCÜK BANKASI (P2) motor testi — tarayıcı yok:  node tests/sozcuk-bankasi-motor.mjs
   Her satırın alanı, boyu, yinelenmesi; konu sayıları; ipucunda ve anlamda sözcüğün kökü; cümlede sözcüğün eksiz ve bir kez geçmesi. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = createRequire(import.meta.url)(path.join(KOK, 'js/sozcuk-bankasi.js'));

const TR = B.liste(), EN = B.liste({ dil: 'en' }), HEPSI = [...TR, ...EN];
const BOY = { 2: 20, 3: 45, 4: 60, 5: 180, 6: 45, 7: 35, 8: 25, 9: 20, 10: 20 };
const HARF = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
const kucuk = (y) => y.toLocaleLowerCase('tr').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
const sozler = (y) => kucuk(y).match(/[a-zçğıöşü]+/g) || [];

// Türemiş ve bileşik sözcüklerin kökleri: ipucunda bunlar da geçmez
const KOKLER = {
    GÖZLÜK: 'göz', KİTAPLIK: 'kitap', BUZDOLABI: 'buz dola', DENİZALTI: 'deniz alt', DENİZATI: 'deniz at', YANARDAĞ: 'yan dağ', SONBAHAR: 'son bahar', ANAOKULU: 'ana okul ilkokul',
    ÖĞRETMEN: 'öğre', ÖĞRENCİ: 'öğre', HAVAALANI: 'hava alan', GÖKKUŞAĞI: 'gök kuşa', ZEYTİNYAĞI: 'zeytin yağ', ÇAYDANLIK: 'çay', SİVRİSİNEK: 'sinek sivri', KARTPOSTAL: 'kart posta', KOLTUK: 'kol',
    KAHVERENGİ: 'kahve reng renk', FOTOĞRAFÇI: 'fotoğraf foto', ELEKTRİKÇİ: 'elektri', DONDURMACI: 'dondur', KALEMTIRAŞ: 'kalem tıraş', ÇARKIFELEK: 'çark', DİKDÖRTGEN: 'dik dört', ÜÇGEN: 'üç',
    İTFAİYECİ: 'itfaiye', VOLEYBOLCU: 'voleybol', YASTIK: 'yasla', SÜPÜRGE: 'süpür', UÇURTMA: 'uçur', UÇAK: 'uçar uçan uçu', YATAK: 'yat', SALINCAK: 'sallan salın', KAYDIRAK: 'kay', KAYAK: 'kay',
    SİLGİ: 'sil', TARAK: 'tara', KIZAK: 'kız', DURAK: 'dur', YAZAR: 'yaz', KAPLUMBAĞA: 'kaplu', DONDURMA: 'don', BİLGİSAYAR: 'bilgi say', BULMACA: 'bul', YARIŞ: 'yarış', TERLİK: 'ter',
    BEŞİK: 'beşi', GEZEGEN: 'gez', SINAV: 'sına', DÜĞME: 'düğ', HASTANE: 'hasta', SÖZLÜK: 'söz', ÖDEV: 'öde', YÜZ: 'yüz', KÜTÜPHANE: 'kütüph',
};
/** Metinde sözcüğün kendisi ya da kökü geçiyor mu? Kısa sözcükte (2-3 harf) yalnız kendisi ve belli ekleri aranır: ET ararken "eteğine" sayılmaz. */
function kokuGecen(r, metin) {
    const w = kucuk(r.duz), S = sozler(metin), yumusak = { k: 'ğ', p: 'b', ç: 'c', t: 'd' }[w.at(-1)];
    const govde = [w, ...(yumusak ? [w.slice(0, -1) + yumusak] : [])];
    const EK = '(?:[lnd]?[aeıiuü]r?|[ıiuü][nm]|[nyms]?[ıiuüae]|[dt][ae]n?|l[ae]r.*|l[ıiuü]k?|s[ıiuü]z|[ıiuü]?m[ıiuü]z.*|[ıiuü]n[ıiuüae]?|[csyç][ıiuüae]|[sy]?[ıiuü]nd[ae]n?)';
    const kendi = w.length >= 4 ? (s) => govde.some((g) => s.startsWith(g)) || (w.length >= 6 && s.startsWith(w.slice(0, -1))) : (s) => govde.some((g) => s === g || new RegExp(`^${g}${EK}$`).test(s));
    const kokler = (KOKLER[r.duz] || '').split(' ').filter(Boolean);
    return S.filter((s) => kendi(s) || kokler.some((k) => (k.length <= 3 ? s === k || new RegExp(`^${k}${EK}$`).test(s) : s.startsWith(k))));
}

let gecen = 0, dusen = 0;
async function test(ad, f) {
    try { await f(); gecen++; } catch (e) { dusen++; console.error('DÜŞTÜ ' + ad + '\n  ' + String(e.message).split('\n').slice(0, 12).join('\n  ')); }
}
const bos = (L, ad) => assert.deepEqual(L, [], ad);

await test('sayılar: 450 Türkçe (2-10 harf), 120 İngilizce (4 harf); günlük sözcük 180 ve 120 gün yinelenmez', () => {
    assert.equal(TR.length, 450); assert.equal(EN.length, 120);
    for (const [n, k] of Object.entries(BOY)) assert.equal(B.liste({ harf: n }).length, k, n + ' harf');
    assert.equal(B.liste({ dil: 'en', harf: 4 }).length, 120);
    assert.equal(new Set(TR.map((r) => r.duz)).size, 450); assert.equal(new Set(EN.map((r) => r.duz)).size, 120);
    for (const D of [TR, EN]) assert.equal(new Set(D.map((r) => r.ipucu)).size, D.length, 'aynı ipucu iki sözcükte');
});

await test('harfler: her sözcük klavyeyle yazılır, duz şapkasızdır', () => {
    bos(TR.filter((r) => [...r.duz].some((h) => !HARF.includes(h)) || r.duz !== B.duz(r.s) || r.duz !== r.duz.normalize('NFC')).map((r) => r.s));
    bos(EN.filter((r) => !/^[A-Z]{4}$/.test(r.duz)).map((r) => r.s));
    assert.deepEqual(['HİKÂYE', 'KÂĞIT', 'RÜZGÂR'].map((w) => B.bul(w).duz), ['HİKAYE', 'KAĞIT', 'RÜZGAR']);
});

await test('konular: sekiz ad; Türkçe 4, 5 ve 6 harfte her konuda en az 5 sözcük', () => {
    assert.deepEqual(B.KONULAR, ['Hayvan', 'Yiyecek', 'Doğa', 'Eşya', 'Okul', 'İnsan', 'Taşıt ve yer', 'Oyun ve sanat']);
    bos(HEPSI.filter((r) => !B.KONULAR.includes(r.konu)).map((r) => r.s));
    for (const n of [4, 5, 6]) for (const k of B.KONULAR) assert.ok(B.liste({ harf: n, konu: k }).length >= 5, `${n} harf, ${k}`);
    const gunler = B.liste({ harf: 5 });
    bos(gunler.filter((r, i) => i && r.konu === gunler[i - 1].konu).map((r) => r.s), 'art arda iki gün aynı konu');
});

await test('ipucu: dolu, en çok 45 harf, sözcüğün kökü geçmez; İngilizcede Türkçesi de geçmez', () => {
    bos(HEPSI.filter((r) => !r.ipucu || r.ipucu.length > 45 || r.ipucu !== r.ipucu.trim()).map((r) => `${r.s} ${r.ipucu.length}`));
    bos(TR.flatMap((r) => kokuGecen(r, r.ipucu).map((s) => `${r.s}: ${s}`)));
    bos(EN.flatMap((r) => r.tr.split(', ').flatMap((t) => kokuGecen({ duz: B.duz(t.split(' ')[0]) }, r.ipucu)).map((s) => `${r.s}: ${s}`)));
});

await test('anlam ve cümle: dolu ve boyunda; anlamda kök geçmez, cümlede sözcük eksiz ve bir kez geçer', () => {
    bos(HEPSI.filter((r) => !r.cumle || (r.dil === 'tr' ? !r.anlam : !r.tr || !r.cumleTr || r.anlam)).map((r) => r.s), 'boş alan');
    bos(HEPSI.filter((r) => r.cumle.length > 60 || r.anlam.length > 80 || (r.cumleTr || '').length > 60).map((r) => `${r.s} ${r.anlam.length} ${r.cumle.length}`), 'uzun');
    bos(HEPSI.flatMap((r) => kokuGecen(r, r.anlam).map((s) => `${r.s}: ${s}`)), 'anlamda kök');
    const say = (r) => (r.dil === 'en' ? r.cumle.toUpperCase().match(/[A-Zİ]+/g) : r.cumle.toLocaleUpperCase('tr').match(/[A-ZÇĞİÖŞÜÂÎÛ]+/g)).filter((s) => s === r.s).length;
    bos(HEPSI.filter((r) => say(r) !== 1).map((r) => `${r.s}: ${r.cumle}`), 'cümlede eksiz ve bir kez');
    bos(TR.filter((r) => sozler(r.cumle).filter((s) => s === kucuk(r.duz) || (r.duz.length > 3 && s.startsWith(kucuk(r.duz)))).length !== 1).map((r) => `${r.s}: ${r.cumle}`), 'cümlede ekli hâli de var');
    bos(HEPSI.filter((r) => r.cumle.includes(`${r.s[0]}${kucuk(r.s).slice(1)}'`) || !/[.!?]$/.test(r.cumle) || (r.cumleTr && !/[.!?]$/.test(r.cumleTr))).map((r) => r.s), 'ek ya da eksik nokta');
    assert.equal(new Set(HEPSI.map((r) => r.cumle)).size, HEPSI.length, 'aynı cümle iki sözcükte');
});

await test('cümle doğal: sözcük eksiz kalsın diye zorlanmaz ("kaya üstünde"), özne ad takımı sanılmaz ("Hakem düdüğünü")', () => {
    const TAMAM = new Set(['MİKROSKOP', 'KARNE']);      // "mikroskop altında" ve "karne günü" yerleşik söyleyiştir
    const sonra = (r) => (kucuk(r.cumle).split(kucuk(r.s) + ' ')[1] || '').split(' ')[0];
    bos(TR.filter((r) => !TAMAM.has(r.duz) && /^(üst|alt|etraf|iç|yan|ön|arka|kenar)[ıiuüa]\S*nd[ae]|^\S+[^aeıioöuü](ını|ini|unu|ünü)$|^\S+(sını|sini|sunu|sünü)$/.test(sonra(r))).map((r) => `${r.s}: ${r.cumle}`));
});

await test('yazılar düzgün: çift boşluk, sonda nokta, küçük harfle başlama yok', () => {
    bos(HEPSI.flatMap((r) => [r.ipucu, r.anlam, r.cumle, r.cumleTr].filter((y) => y && (/ {2}|\s[,.;?]|^\s|\s$/.test(y) || /^[a-zçğıöşü]/.test(y))).map((y) => `${r.s}: ${y}`)));
    bos(HEPSI.filter((r) => /\.$/.test(r.ipucu)).map((r) => r.s), 'ipucu noktayla bitmez');
});

await test('bul, duz, liste, oner', () => {
    assert.equal(B.duz(' hikâye '), 'HİKAYE'); assert.equal(B.duz('ılık'), 'ILIK'); assert.equal(B.duz(null), '');
    assert.equal(B.bul('araba').s, 'ARABA'); assert.equal(B.bul('hikaye').s, 'HİKÂYE'); assert.equal(B.bul('fish').tr, 'balık'); assert.equal(B.bul('qqqq'), null); assert.equal(B.bul(undefined), null);
    assert.equal(B.bul('park').dil, 'tr', 'iki dilde de olan sözcükte Türkçesi gelir');
    assert.deepEqual(B.liste({ harf: 5 }).map((r) => r.s), B.liste({ harf: 5 }).map((r) => r.s));
    for (let i = 0; i < 200; i++) {
        const n = 2 + (i % 9), L = B.oner(n, 3, ['ARABA', 'hikâye']);
        assert.equal(new Set(L).size, 3); assert.ok(L.every((r) => r.duz.length === n && r.duz !== 'ARABA' && r.duz !== 'HİKAYE'));
        if (n > 3 && n < 7) assert.equal(new Set(L.map((r) => r.konu)).size, 3, 'öneriler ayrı konulardan');
    }
    const iki = B.liste({ harf: 2 }).map((r) => r.duz);
    assert.equal(B.oner(2, 3, new Set(iki.slice(1))).filter((r) => r.duz === iki[0]).length, 1, 'yeni sözcük önce'); assert.equal(B.oner(2, 3, iki).length, 3, 'yeni kalmayınca baştan');
});

await test('geniş sözlük bağlı değil: hazirla() false; bankadaki geçerli ve gösterilebilir, gerisi bilinmiyor ve gösterilemez', async () => {
    assert.equal(await B.hazirla(), false);
    globalThis.KelimelikDict = { load: async () => true, isValid: () => true };           // temiz listesi (gosterilebilir) olmayan eski sözlük
    try { assert.equal(await B.hazirla(), false); assert.equal(B.gosterilebilir('ZZZZZ'), false); } finally { delete globalThis.KelimelikDict; }
    assert.deepEqual(['araba', 'hikâye', 'zzzzz', 'fish'].map(B.gecerliMi), [true, true, null, null]);
    assert.deepEqual(['araba', 'hikaye', 'zzzzz', 'fish', ''].map(B.gosterilebilir), [true, true, false, false, false]);
});

console.log(`Sözcük bankası: ${gecen} geçti, ${dusen} düştü`);
process.exit(dusen ? 1 : 0);
