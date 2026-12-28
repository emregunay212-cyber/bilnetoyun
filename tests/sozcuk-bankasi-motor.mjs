/* SÖZCÜK BANKASI (P2) motor testi — tarayıcı yok:  node tests/sozcuk-bankasi-motor.mjs
   Her satırın alanı, boyu, yinelenmesi; konu sayıları; ipucunda ve anlamda sözcüğün kökü; cümlede sözcüğün eksiz ve bir kez geçmesi.
   Geniş liste (hazirla, gecerliMi, gosterilebilir): gerçek games/kelimelik/dict.js ve listeleriyle, betikler sayfadaki gibi bir vm sayfasında çalışır.
   Çocuğa uygun olmayan sözcükler düz yazı DURMAZ: games/kelimelik/suzgec.txt'deki özetlerle bulunur, hata iletisi sözcüğü değil özetini yazar. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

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

/* ── Geniş liste ── */
const oku = (y) => fs.readFileSync(path.join(KOK, y), 'utf8');
const SITE = 'https://ornek.test/', SOZLUK = 'games/kelimelik/dict.js', LISTELER = ['words.txt', 'yaygin.txt', 'suzgec.txt'].map((a) => 'games/kelimelik/' + a);
/**
 * Bankanın yüklendiği bir sayfa: ana sayfa da oyun çerçevesi de aynı betik adresini kullanır. Ortak küresel alan tarayıcıdaki gibidir (dict.js'in `const`u dahil).
 * dosya(yol): metin | null (404) | 'ASILI' (yanıt hiç gelmez). Saatler altmış kat hızlıdır (15 sn → 250 ms: yoğun bilgisayarda dosyayı diskten okumak o süreyi aşmasın). S.istek: istenen yollar, S.adres: tam adresler
 */
function sayfa(dosya = oku, hal = 'complete') {
    const S = { istek: [], adres: [], betik: 0, asili: [] };
    const iste = (u) => { S.adres.push(u); const y = u.replace(SITE, '').replace(/[?#].*/, ''); S.istek.push(y); return dosya(y); };
    const belge = {
        readyState: hal,
        currentScript: { src: SITE + 'js/sozcuk-bankasi.js?h=0123456789' },
        createElement: () => ({ belgesi: belge, remove() { S.betik--; } }),
        implementation: { createHTMLDocument: () => ({ adoptNode(e) { e.belgesi = null; S.betik--; } }) },
        head: { appendChild(e) {
            S.betik++;
            const m = iste(e.src);
            e.calis = (metin) => { if (e.belgesi !== belge) return; belge.currentScript = { src: e.src }; vm.runInContext(metin, S.p); belge.currentScript = null; e.onload(); };
            if (m === 'ASILI') S.asili.push(e); else setTimeout(() => (m === null ? e.onerror() : e.calis(m)), 1);
        } },
    };
    const fetch = async (u) => { const m = iste(u); if (m === 'ASILI') return new Promise(() => {}); return { ok: m !== null, status: m === null ? 404 : 200, text: async () => m }; };
    S.p = vm.createContext({ document: belge, URL, AbortController, TextDecoder, fetch, clearTimeout, setTimeout: (f, ms) => setTimeout(f, ms / 60) });
    S.p.window = { addEventListener: (tur, f) => { if (tur === 'load') S.yuklendi = f; } };
    vm.runInContext(oku('js/sozcuk-bankasi.js'), S.p);
    belge.currentScript = null;
    S.B = S.p.SozcukBankasi;
    return S;
}
const say = (S, y) => S.istek.filter((x) => x === y).length;

await test('liste istenmeden: hiçbir şey inmez; bankadaki geçerli ve gösterilebilir, gerisi bilinmiyor ve gösterilemez', async () => {
    assert.equal(await B.hazirla(), false, 'tarayıcı yoksa liste de yok');
    const S = sayfa();
    for (const b of [B, S.B]) {
        assert.deepEqual(['araba', 'hikâye', 'zzzzz', 'fish'].map((w) => b.gecerliMi(w)), [true, true, null, null]);
        assert.deepEqual(['araba', 'hikaye', 'zzzzz', 'fish', '', null].map((w) => b.gosterilebilir(w)), [true, true, false, false, false, false]);
        assert.equal(b.olmazSozu('pencere'), 'Kelime listesi inmedi, önerilerden seç.');
    }
    assert.deepEqual(S.istek, []);
});

const G = sayfa(), D = () => vm.runInContext('KelimelikDict', G.p);
await test('hazirla(): dosyalar sitenin kökünden, aynı andaki çağrılarda da birer kez iner; betik sayfada kalmaz', async () => {
    assert.deepEqual(await Promise.all([G.B.hazirla(), G.B.hazirla(), G.B.hazirla()]), [true, true, true]);
    assert.equal(await G.B.hazirla(), true);
    assert.deepEqual([...G.istek].sort(), [SOZLUK, ...LISTELER].sort());
    assert.ok(G.adres.every((a) => a.startsWith(SITE + 'games/kelimelik/')), G.adres.join(' '));
    assert.equal(G.betik, 0);
});

await test('sayfa daha inerken: betik load olayından sonra eklenir (o olayı bekletmez); olay gelmezse en çok 5 sn beklenir', async () => {
    const S = sayfa(oku, 'interactive'), s = S.B.hazirla();
    await new Promise((f) => setTimeout(f, 2));
    assert.deepEqual(S.istek, []);
    S.yuklendi();
    assert.equal(await s, true);
    assert.equal(await sayfa(oku, 'interactive').B.hazirla(), true, 'load hiç gelmedi');
});

await test('tools/build.js sözlük yolunu tanır (yayında ?h= alır)', () => {
    const { jsRefs } = createRequire(import.meta.url)(path.join(KOK, 'tools/lib/refs.js'));
    assert.deepEqual(jsRefs(oku('js/sozcuk-bankasi.js')).map((r) => r.value), [SOZLUK]);
});

await test('bankadaki 450 sözcüğün hepsi geniş listede de gösterilebilir', () => {
    bos(TR.filter((r) => !D().gosterilebilir(r.duz) || !D().gosterilebilir(r.s) || !D().isValid(r.duz)).map((r) => r.s));
});

await test('liste inince: listedeki geçer, olmayan geçmez; çekimli biçim yazılır ama gösterilmez; şapka ve küçük harf serbest', () => {
    const b = G.B;
    for (const w of ['pencere', 'PENCERE', ' yağmurluk ', 'tezgâh', 'tezgah', 'ıhlamur']) assert.deepEqual([b.gecerliMi(w), b.gosterilebilir(w)], [true, true], w);
    for (const w of ['evler', 'KEDİLER', 'kitabı', 'geldim']) assert.deepEqual([b.gecerliMi(w), b.gosterilebilir(w)], [true, false], w);
    for (const w of ['yanlız', 'ORJİN', 'ZZZZZ', 'fish', 'KTRB', '', null, undefined]) assert.deepEqual([b.gecerliMi(w), b.gosterilebilir(w)], [false, false], String(w));
    assert.deepEqual(['yanlız', 'EVLER'].map((w) => b.olmazSozu(w)), ['Bunu listemizde bulamadık, başka dene.', 'Ekli kelime olmaz. Eksiz bir kelime dene.']);
});

await test('çocuğa uygun olmayan sözcük gösterilmez, uygunsuz olan yazılınca da sayılmaz', () => {
    const { ozet } = D(), b = G.B, z = Object.fromEntries(oku(LISTELER[2]).split(/\r?\n/).filter(Boolean).map((s) => { const [ad, d] = s.split(' '); return [ad, new Set(d.match(/.{5}/g))]; }));
    const yasak = (w) => z.A.has(ozet(w)) || z.F.has(ozet(w)), ortu = (L) => L.slice(0, 8).map((w) => `[${ozet(w)}]`).join(' ');
    const gizli = oku(LISTELER[0]).split(/\r?\n/).filter((w) => w && z.B.has(ozet(w)));
    assert.ok(gizli.length > 3000, 'gizli sözcük bulunamadı: ' + gizli.length);
    assert.equal(ortu(gizli.filter((w) => b.gosterilebilir(w) || b.gecerliMi(w) !== true)), '', 'gizli sözcük');
    assert.equal(b.olmazSozu(gizli[0]), 'Bu kelime olmaz, başka dene.', 'nedeni söylenmez, "ekli" de denmez');
    const H = [...HARF], kotu = []; let bulunan = 0;                    // 2-4 harfli bütün dizilişler
    const tara = (w, n) => { for (const h of H) { const x = w + h; if (x.length > 1 && yasak(x)) { bulunan++; if (b.gosterilebilir(x) || b.gecerliMi(x) !== false) kotu.push(x); } if (n > 1) tara(x, n - 1); } };
    tara('', 4);
    assert.ok(bulunan > 40, 'tarama süzgeci bulamıyor: ' + bulunan);
    assert.equal(ortu(kotu), '');
    // Uygunsuz yazılan sözcüğün I/İ kardeşi temizse bile öneri yapılmaz
    const cevir = (w) => [...w].map((h) => (h === 'I' ? 'İ' : h === 'İ' ? 'I' : h)).join('');
    const kardes = []; const gez = (w, n) => { for (const h of H) { const x = w + h; if (x.length > 2 && /[Iİ]/.test(x) && yasak(x) && b.gosterilebilir(cevir(x))) kardes.push(x); if (n > 1) gez(x, n - 1); } };
    gez('', 4);
    assert.equal(ortu(kardes.filter((x) => b.olmazSozu(x) !== 'Bunu listemizde bulamadık, başka dene.')), '', 'uygunsuza öneri');
});

await test("I ile İ'yi karıştıran çocuğa doğrusu sorulur; iki karşılığı olana, olmayana ve çekimliye sorulmaz", () => {
    const b = G.B, S = { KITAP: 'KİTAP mı', KİRMIZI: 'KIRMIZI mı', DENIZ: 'DENİZ mi', LİMON: null, BILGI: 'BİLGİ mi', TILKI: 'TİLKİ mi', IPLIK: 'İPLİK mi', ZZIZZ: null, YANLIZ: null };
    for (const [w, c] of Object.entries(S)) if (b.gecerliMi(w) === false) assert.equal(b.olmazSozu(w), c ? c + ' demek istedin?' : 'Bunu listemizde bulamadık, başka dene.', w);
    // Bankadaki her I/İ'li sözcük, bütün noktaları ters yazılınca da bulunur ve söz ekrana sığacak kadar kısadır
    let n = 0;
    for (const r of TR) { const t = [...r.duz].map((h) => (h === 'I' ? 'İ' : h === 'İ' ? 'I' : h)).join(''); if (t === r.duz || b.gecerliMi(t) !== false) continue; const s = b.olmazSozu(t); if (s.startsWith(r.duz + ' m')) n++; assert.ok(s.length <= 41, s); }
    assert.ok(n > 100, 'öneri sayısı ' + n);
});

await test('sayfadaki sözlük eskiyse (gosterilebilir\'i yok) false: hiçbir liste kullanılmaz', async () => {
    const S = sayfa((y) => (y === SOZLUK ? 'const KelimelikDict = { load: async () => true, isValid: () => true };' : oku(y)));
    assert.equal(await S.B.hazirla(), false); assert.equal(await S.B.hazirla(), false);
    assert.deepEqual(S.istek, [SOZLUK]);
    assert.equal(S.B.gosterilebilir('ZZZZZ'), false); assert.equal(S.B.gecerliMi('ZZZZZ'), null);
});

await test('sayfada sözlük zaten varsa onu kullanır, betik eklenmez', async () => {
    const S = sayfa();
    vm.runInContext('const KelimelikDict = { load: async () => true, isValid: (w) => w === "KAREK", gosterilebilir: (w) => w === "KAREK", isExact: () => true };', S.p);
    assert.equal(await S.B.hazirla(), true);
    assert.deepEqual(S.istek, []); assert.equal(S.B.gosterilebilir('karek'), true);
});

for (const [ad, eksik] of [['sözlük betiği', SOZLUK], ['sözcük listesi', LISTELER[0]], ['süzgeç', LISTELER[2]]]) {
    await test(`${ad} 404: false, sözcükler bilinmiyor; sonraki çağrı yeniden dener ve iner`, async () => {
        let kapali = true;
        const S = sayfa((y) => (kapali && y === eksik ? null : oku(y)));
        assert.equal(await S.B.hazirla(), false);
        assert.equal(S.B.gecerliMi('pencere'), null); assert.equal(S.B.gosterilebilir('pencere'), false); assert.equal(S.B.gosterilebilir('araba'), true);
        kapali = false;
        assert.equal(await S.B.hazirla(), true);
        assert.equal(S.B.gecerliMi('pencere'), true); assert.equal(say(S, SOZLUK), eksik === SOZLUK ? 2 : 1); assert.equal(S.betik, 0);
    });
}

await test('sözlük betiği asılı kalırsa bir süre sonra false; yeniden denenir, geç gelen eski betik ikinci kez tanımlamaz', async () => {
    let asili = true;
    const S = sayfa((y) => (asili && y === SOZLUK ? 'ASILI' : oku(y)));
    assert.equal(await S.B.hazirla(), false);
    assert.equal(S.betik, 0);
    asili = false;
    assert.equal(await S.B.hazirla(), true);
    S.asili[0].calis(oku(SOZLUK));                     // tanımlansaydı: "KelimelikDict has already been declared"
    assert.equal(S.B.gosterilebilir('pencere'), true);
});

console.log(`Sözcük bankası: ${gecen} geçti, ${dusen} düştü`);
process.exit(dusen ? 1 : 0);
