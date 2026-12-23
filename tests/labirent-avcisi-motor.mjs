/* ============================================
   Labirent Avcısı — labirent, yerleşim ve kural testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
   Eski oyunda harfler rastgele serpiliyordu: "Zirve"de yerleşimlerin %61,7'si yanlış harfe değmeden bitirilemiyordu.
   Burada her bölüm iki yönde (yatık / dik) denenir:
     • labirent bağlı, çıkmaz sokak yok, hiçbir oda tek başına yolu kesmiyor
     • her an (bulut harfi uçurunca da) sıradaki harfe öteki harflere değmeden yol var
     • düşünen bot bölümü yanlış harfsiz bitirir; rastgele basan çocuk da sonunda bitirir, kilitlenme yok
     • duraklama, telefon döndürme, geri dönüş, fiske, kovuk, sincap geçidi kuralları
     • taş doğduğu anda bulutun altında, telefon dönünce de kovuk çıkışında değil; buluta yakalanmak puan kazandırmaz
   Kelime bankası: harfler Türk alfabesinden, resim dosyası var, tekrar yok.
   Çalıştırma: node tests/labirent-avcisi-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const gerek = createRequire(import.meta.url), KLASOR = '../games/labirent-avcisi/js/';
const Lab = gerek(KLASOR + 'labirent.js'), M = gerek(KLASOR + 'motor.js'), { DUNYALAR, BOLUMLER, dosya } = gerek(KLASOR + 'bolumler.js');

const SN = Math.round(1 / M.DT);                            // bir saniyedeki adım
let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const sec = (b, tohum) => Lab.karistir(b.havuz.slice(), Lab.rastgele(tohum)).slice(0, b.kac);

/* ── Kelimeler ve bölümler ── */
bak(DUNYALAR.length === 5 && BOLUMLER.length === 20, '5 dünya, 20 bölüm olmalı');
for (const b of BOLUMLER) {
    const ad = `${b.no + 1}. bölüm`;
    bak(new Set(b.havuz).size === b.havuz.length && b.havuz.length >= b.kac + 1, `${ad}: havuz tekrarlı ya da kısa`);
    for (const k of b.havuz) {
        bak(/^[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]{3,8}$/.test(k), `${ad}: ${k} geçersiz harf ya da uzunluk`);
        bak(existsSync(fileURLToPath(new URL(`../assets/images/oyun/labirent-avcisi/kelime/${dosya(k)}.svg`, import.meta.url))), `${ad}: ${k} resmi yok (${dosya(k)}.svg)`);
    }
}

/* ── Labirentler ── */
/** Sıradaki harfe, öteki taşlara değmeden (geçitsiz, kovuksuz) yol var mı? */
function yolVar(D) {
    const h = M.siradaki(D);
    if (!h) return true;
    const hedef = new Set(D.taslar.filter((t) => t.h === h).map((t) => t.i)), engel = new Set(D.taslar.filter((t) => t.h !== h).map((t) => t.i));
    const u = Lab.uzaklik(D.L, M.yakinOda(D.L, D.zip), false, (i) => engel.has(i));
    return hedef.size > 0 && [...hedef].some((i) => u[i] >= 0);
}
for (const b of BOLUMLER) for (const dik of [false, true]) {
    const D = M.kur(b, { dik, tohum: 5, kelimeler: sec(b, 1) }), L = D.L, n = L.W * L.H, ad = `${b.no + 1}. bölüm ${dik ? 'dik' : 'yatık'}`;
    bak(dik ? L.W === b.h && L.H === b.w : L.W === b.w && L.H === b.h, `${ad}: boyut`);
    bak(Lab.uzaklik(L, 0, false).every((v) => v >= 0), `${ad}: ulaşılamayan oda`);
    for (let i = 0; i < n; i++) if (Lab.yollar(L, i, false).length < 2) bak(false, `${ad}: ${i}. oda çıkmaz sokak`);
    bak(Lab.kesenler(L).length === 0, `${ad}: yolu tek başına kesen oda var`);
    bak(Lab.halkaSayisi(L) >= Math.max(...b.havuz.map((k) => k.length)) + (b.sahte || 0) + 3, `${ad}: ${Lab.halkaSayisi(L)} döngü az`);
    bak(Lab.bosAlan(L) <= 2, `${ad}: duvarsız meydan ${Lab.bosAlan(L)}`);
    const gecit = [...L.sag, ...L.alt].filter((v) => v === 2).length;
    bak(gecit === (b.gecit || 0), `${ad}: ${gecit} geçit`);
    bak(L.kovuk.length === (b.kovuk ? 2 : 0) && L.kovuk.every((k) => k.oda < L.W && k.es !== k.oda), `${ad}: kovuk`);
    bak(D.bulutlar.every((c) => Lab.uzaklik(L, D.zip.i, true)[c.i] >= 4), `${ad}: bulut Zıp'ın dibinde başlıyor`);
}

/* ── Yerleşim: çok sayıda rastgele kuruluş ── */
let yerlesim = 0, kotu = 0, ortulu = 0, bulutAlti = 0, cevirme = 0, kovukAgzi = 0;
/** Bulutun durduğu ve girmekte olduğu odalar */
const bulutOda = (D) => new Set(D.bulutlar.flatMap((c) => [c.i, c.y >= 0 ? Lab.komsu(D.L, c.i, c.y) : c.i]));
const agizda = (D) => D.L.kovuk.some((k) => D.taslar.some((t) => t.i === k.oda) || (D.kure && D.kure.i === k.oda));
for (const b of BOLUMLER) for (const dik of [false, true]) for (let s = 1; s <= 30; s++) {
    const D = M.kur(b, { dik, tohum: s * 97, kelimeler: sec(b, s) });
    yerlesim++;
    const odalar = D.taslar.map((t) => t.i), kelime = M.kelime(D);
    if (!Lab.adilMi(D.L, new Set(odalar)) || new Set(odalar).size !== odalar.length || !yolVar(D) || D.taslar.length !== kelime.length + (b.sahte || 0) || odalar.includes(D.zip.i)) kotu++;
    if (odalar.some((i) => [0, 1, 2, 3].some((y) => Lab.aralik(D.L, i, y) === 2))) ortulu++;
    if (D.taslar.filter((t) => !kelime.includes(t.h)).length !== (b.sahte || 0)) kotu++;
    const B = bulutOda(D);
    if (odalar.some((i) => B.has(i))) bulutAlti++;
    if (b.kovuk) for (let k = 0; k < 4; k++) { M.cevir(D); cevirme++; if (agizda(D)) kovukAgzi++; if (!yolVar(D)) kotu++; }
}
bak(kotu === 0, `${yerlesim} yerleşimin ${kotu} tanesi adil değil`);
bak(ortulu === 0, `${ortulu} yerleşimde taş kütük ağzında kaldı`);
bak(bulutAlti === 0, `${yerlesim} kuruluşun ${bulutAlti} tanesinde harf bulutun altında kaldı`);
bak(kovukAgzi === 0, `${cevirme} döndürmenin ${kovukAgzi} tanesinde taş kovuk ağzına geldi`);

/* ── Düşünen bot: 20 bölüm × 2 yön × tohumlar ── */
/** Hedefe ilk adım: öteki harfler engel; yolun ilk üç adımında bulut varsa önce ondan kaçınmayı dener */
function botYon(D) {
    const z = D.zip, h = M.siradaki(D), bas = z.y >= 0 ? Lab.komsu(D.L, z.i, z.y) : z.i;
    const engel = new Set(D.taslar.filter((t) => t.h !== h).map((t) => t.i));
    if (z.y >= 0 && engel.has(bas) && !engel.has(z.i)) return (z.y + 2) % 4;       // önündeki taş artık yanlış: geri dön
    const bulut = new Set(D.don > 0 || z.dokunma > 0.6 ? [] : D.bulutlar.flatMap((b) => [b.i, b.y >= 0 ? Lab.komsu(D.L, b.i, b.y) : b.i, ...Lab.yollar(D.L, b.i, false).map((y) => Lab.komsu(D.L, b.i, y))]));
    const T = D.taslar.filter((t) => t.h === h && !t.ucus);
    for (const tehlike of [bulut, new Set()]) {
        const u = Lab.uzaklik(D.L, bas, true, (i) => engel.has(i) || tehlike.has(i));
        const kure = D.kure && u[D.kure.i] >= 0 && u[D.kure.i] <= 4 && !engel.has(D.kure.i) && D.zip.i !== D.kure.i ? D.kure : null;
        const t = kure || T.filter((o) => u[o.i] >= 0).sort((a, b) => u[a.i] - u[b.i])[0];
        if (t) return Lab.ilkAdim(D.L, bas, t.i, true, (i) => engel.has(i) || tehlike.has(i));
        if (tehlike.size && [...Array(4).keys()].some((y) => Lab.acikMi(D.L, bas, y, true) && !engel.has(Lab.komsu(D.L, bas, y)) && !tehlike.has(Lab.komsu(D.L, bas, y))) && D.sure % 20 < 12) {
            const Y = [0, 1, 2, 3].filter((y) => Lab.acikMi(D.L, bas, y, true) && !engel.has(Lab.komsu(D.L, bas, y)) && !tehlike.has(Lab.komsu(D.L, bas, y)));
            return Y[Math.floor(D.sure * 1.3) % Y.length];
        }
    }
    return -1;
}
const ozet = [];
for (const b of BOLUMLER) {
    let sure = 0, carp = 0, n = 0, uc = 0, alti = 0, dogum = 0;
    for (const dik of [false, true]) for (let s = 1; s <= 5; s++) {
        const D = M.kur(b, { dik, tohum: s * 31 + 7, kelimeler: sec(b, s + 5) });
        let yol = true, k = 0;
        D.olaylar.length = 0;                               // kuruluş yukarıda denetlendi
        for (; k < SN * 400 && !D.bitti; k++) {
            if (k % 8 === 0) { const y = botYon(D); M.iste(D, y >= 0 ? [y] : []); }
            M.adim(D);
            for (const o of D.olaylar.splice(0)) if (o.tip === 'carpti' || o.tip === 'yeni') {
                yol = yol && yolVar(D) && Lab.adilMi(D.L, new Set(D.taslar.map((t) => t.i)));
                const B = bulutOda(D), yeni = o.tip === 'yeni' ? D.taslar : D.taslar.filter((t) => t.ucus);   // kelime başı: hepsi yeni; çarpınca yalnız uçan harf
                dogum++; if (yeni.some((t) => B.has(t.i))) alti++;
            }
        }
        bak(D.bitti, `${b.no + 1}. bölüm ${dik ? 'dik' : 'yatık'} tohum ${s}: bot bitiremedi`);
        bak(yol, `${b.no + 1}. bölüm: oyun sırasında harfe giden yol kapandı`);
        bak(D.yanlis === 0, `${b.no + 1}. bölüm ${dik ? 'dik' : 'yatık'} tohum ${s}: bot ${D.yanlis} yanlış harfe değmek zorunda kaldı`);
        if (b.kovuk) for (let c = 0; c < 2; c++) { M.cevir(D); bak(!agizda(D), `${b.no + 1}. bölüm: oyun sonunda döndürünce taş kovuk ağzında`); }
        sure += D.sure; carp += D.carpma; n++; if (M.yildizlar(D).every(Boolean)) uc++;
    }
    bak(alti === 0, `${b.no + 1}. bölüm: oyun sırasında ${dogum} taş doğumunun ${alti} tanesi bulutun altında`);
    bak(uc >= 2, `${b.no + 1}. bölüm: dikkatli bot 10 denemede yalnız ${uc} kez üç yıldız aldı`);
    ozet.push(`${b.no + 1}: ${(sure / n).toFixed(0)}sn ${(carp / n).toFixed(1)}⚡ ${uc}/10★`);
}
console.log('  bot (süre · buluta değme · üç yıldız):\n   ' + ozet.join('\n   '));

/* ── Dikkatsiz çocuk (üçte bir rastgele basar, buluta ve yanlış harfe aldırmaz) + telefonu döndürme: hep biter, durum hep geçerli ── */
for (const b of BOLUMLER) {
    const rnd = Lab.rastgele(b.no + 900), D = M.kur(b, { dik: b.no % 2 === 1, tohum: b.no + 3, kelimeler: sec(b, 3) });
    let k = 0, bozuk = '', enCok = 0;
    for (; k < SN * 900 && !D.bitti; k++) {
        if (k % 28 === 0) {
            const r = rnd(), y = Math.floor(rnd() * 4), t = D.taslar.find((o) => o.h === M.siradaki(D)), o = D.zip.y >= 0 ? Lab.komsu(D.L, D.zip.i, D.zip.y) : D.zip.i;
            if (r < 0.12) M.iste(D, [y]); else if (r < 0.18) M.iste(D, []); else if (r < 0.27) M.fiske(D, y); else if (r < 0.36) M.dokun(D, y);
            else if (t) { const g = Lab.ilkAdim(D.L, o, t.i, true); M.iste(D, g < 0 ? [] : [g]); }
        }
        if (k % 5000 === 3400) M.cevir(D);
        M.adim(D); D.olaylar.length = 0;
        enCok = Math.max(enCok, D.gecen);
        const p = M.konum(D.L, D.zip), n = D.L.W * D.L.H;
        if (!(p.x >= 0 && p.x <= D.L.W - 1 && p.y >= 0 && p.y <= D.L.H - 1) || D.taslar.some((t) => !(t.i >= 0 && t.i < n)) || D.bulutlar.some((c) => c.y >= 0 && !Lab.acikMi(D.L, c.i, c.y, false)) || (D.zip.y >= 0 && !Lab.acikMi(D.L, D.zip.i, D.zip.y, true))) { bozuk = 'geçersiz durum'; break; }
        if (k % 1200 === 0 && !yolVar(D)) { bozuk = 'yol yok'; break; }
        if (!D.ara && D.taslar.length - (b.sahte || 0) !== M.kelime(D).length - D.hNo) { bozuk = 'eksik harf'; break; }
    }
    bak(!bozuk && D.bitti, `${b.no + 1}. bölüm: rastgele girişte ${bozuk || 'bitmedi'} (${(k / SN).toFixed(0)} sn)`);
}

/* ── Hareket kuralları ── */
{
    const b = BOLUMLER[0], yeni = () => M.kur(b, { tohum: 3, kelimeler: ['MUZ'] });
    let D = yeni(), y = Lab.yollar(D.L, D.zip.i, true)[0], bas = D.zip.i;
    M.iste(D, [y]); M.adim(D);
    bak(D.zip.y === y && D.zip.t > 0, 'basınca ilk adımda yürümeli');
    for (let k = 0; k < 12; k++) M.adim(D);
    M.iste(D, [(y + 2) % 4]); M.adim(D);
    bak(D.zip.y === (y + 2) % 4, 'yolun ortasında geri dönüş hemen olmalı');
    M.iste(D, []);
    for (let k = 0; k < SN; k++) M.adim(D);
    bak(D.zip.y === -1 && D.zip.i === bas, 'bırakınca oda ortasında durmalı');
    D = yeni(); y = Lab.yollar(D.L, D.zip.i, true)[0];
    M.dokun(D, y); for (let k = 0; k < SN; k++) M.adim(D);
    bak(D.zip.i === Lab.komsu(D.L, bas, y) && D.zip.y === -1, 'kısa basış bir oda yürütmeli');
    D = yeni(); M.fiske(D, y); for (let k = 0; k < 6 * SN; k++) M.adim(D);
    bak(D.zip.y === -1 && D.zip.i !== bas && (Lab.yollar(D.L, D.zip.i, true).length !== 2 || !Lab.acikMi(D.L, D.zip.i, y, true)), 'fiske yol ayrımında ya da duvarda durmalı');
}
{   // kovuk: birinden gir, öbüründen çık; bulut ve taş kovuk önünde engel değil
    const D = M.kur(BOLUMLER[9], { tohum: 3, kelimeler: ['YAPRAK', 'HEDİYE'] }), [a, z] = D.L.kovuk;
    D.bulutlar = []; D.zip.i = a.oda; D.zip.y = -1;
    bak(!D.taslar.some((t) => t.i === a.oda || t.i === z.oda), 'kovuk önüne harf konmamalı');
    M.iste(D, [0]); for (let k = 0; k < 0.83 * SN; k++) M.adim(D);
    bak(D.zip.i === z.oda && !D.zip.kovuk, 'kovuğa giren öbüründen çıkmalı');
    for (let k = 0; k < SN; k++) M.adim(D);
    bak(D.zip.i === z.oda, 'tuş basılı kalınca kovuğa hemen geri girilmemeli');
    M.iste(D, []); M.adim(D); M.iste(D, [0]); for (let k = 0; k < 0.83 * SN; k++) M.adim(D);
    bak(D.zip.i === a.oda, 'bırakıp yeniden basınca geri dönülmeli');
}
{   // buluta değme: son harf uçar, dokunulmazlık, kar küresi
    const D = M.kur(BOLUMLER[1], { tohum: 9, kelimeler: ['KEDİ'] }), c = D.bulutlar[0];
    for (let k = 0; k < 2 * SN; k++) M.adim(D);
    D.hNo = 1; D.taslar.splice(D.taslar.findIndex((t) => t.h === 'K'), 1);
    c.i = D.zip.i; c.y = -1; c.uyku = 1; D.olaylar.length = 0; M.adim(D);
    bak(D.carpma === 1 && D.hNo === 0 && D.taslar.some((t) => t.h === 'K' && t.ucus), 'buluta değince son harf başka odaya uçmalı');
    M.iste(D, [Lab.yollar(D.L, D.zip.i, true)[0]]); const i = D.zip.i; for (let k = 0; k < SN; k++) M.adim(D);
    bak(D.zip.i === i && D.zip.y === -1, 'sersemken yürümemeli');
    c.i = D.zip.i; c.y = -1; for (let k = 0; k < 1.5 * SN; k++) { c.i = M.yakinOda(D.L, D.zip); c.y = -1; M.adim(D); }
    bak(D.carpma === 1, 'dokunulmazlık sürerken bulut yeniden değmemeli');
    D.zip.dokunma = 0; D.don = 5; c.i = M.yakinOda(D.L, D.zip); c.y = -1; const once = c.i; for (let k = 0; k < SN; k++) M.adim(D);
    bak(D.carpma === 1 && c.i === once, 'donmuş bulut kıpırdamamalı, değmemeli');
}
{   // telefon dönünce öbür kovuktan çıkan Zıp haksız yanlış harfe basmaz
    let haksiz = 0, deneme = 0;
    for (const b of BOLUMLER.filter((o) => o.kovuk)) for (let s = 1; s <= 12; s++) {
        const D = M.kur(b, { dik: s % 2 === 0, tohum: s * 13, kelimeler: sec(b, s) });
        M.cevir(D); D.bulutlar = []; D.zip.i = D.L.kovuk[0].oda; D.zip.y = -1;
        M.iste(D, [0]); for (let k = 0; k < SN; k++) M.adim(D);
        deneme++; if (D.yanlis || D.zip.i !== D.L.kovuk[1].oda) haksiz++;
    }
    bak(haksiz === 0, `${deneme} kovuk geçişinin ${haksiz} tanesinde Zıp çıkışta seçeneksiz yanlış harfe bastı`);
}
{   // puan: hiç yakalanmayan, 20 kez yakalanandan her zaman en az bir jeton (100 puan) çok alır; yakalanmak hiçbir zaman puan artırmaz
    const oyna = (b, tohum, vurus, kelimeler) => {       // gerçek motor: bulut Zıp'ın üstüne konur, harfler yeniden toplanır
        const D = M.kur(b, { tohum, kelimeler });
        for (let k = 0; k < SN * 300 && !D.bitti; k++) {
            const h = M.siradaki(D), t = D.taslar.find((o) => o.h === h && !o.ucus), z = D.zip;
            for (const c of D.bulutlar) { c.i = 0; c.y = -1; c.uyku = 9; }
            if (z.sersem <= 0 && !D.ara) {
                if (D.carpma < vurus && D.hNo > 0) { z.dokunma = 0; D.bulutlar[0].i = z.i; } else if (t) { t.soluk = 0; z.i = t.i; z.y = -1; }
            }
            M.adim(D); D.olaylar.length = 0;
        }
        return D;
    };
    const b = BOLUMLER[1], P = [0, 1, 2, 20].map((v) => { const D = oyna(b, 4, v, ['KEDİ']); return D.bitti && D.carpma === v ? M.puan(D) : NaN; });
    bak(P[0] === 4 * 40 + 300, `yakalanmayan 460 almalı: ${P[0]}`);
    bak(P[0] > P[1] && P[1] > P[2] && P[2] > P[3] && P[3] > 0, `yakalandıkça puan azalmalı: ${P}`);
    let enAz = Infinity;
    for (const o of BOLUMLER.filter((x) => x.bulut.length)) {        // en kötü eş: temiz oynayan kısa kelimeyle ve çok yanlışla, öteki uzun kelimeyle yanlışsız
        const K = o.havuz.slice().sort((x, y) => x.length - y.length), D = (kelimeler, yanlis, carpma) => ({ b: o, kelimeler, yanlis, carpma, harf: kelimeler.join('').length + carpma });
        enAz = Math.min(enAz, M.puan(D(K.slice(0, o.kac), 30, 0)) - M.puan(D(K.slice(-o.kac), 0, 20)));
    }
    bak(enAz >= 100, `hiç yakalanmayanla 20 kez yakalanan arasında en az 100 puan olmalı: ${enAz}`);
}
console.log(hata ? `HATA: ${hata} sorun, ${gecen} denetim geçti` : `Labirent Avcısı motoru: ${gecen} denetim geçti (${yerlesim} yerleşim, hepsi adil)`);
process.exit(hata ? 1 : 0);
