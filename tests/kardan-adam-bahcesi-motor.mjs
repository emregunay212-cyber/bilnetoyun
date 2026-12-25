/* ============================================
   Kardan Adam Bahçesi — oyun içi yazılar (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
   Oyunun Unity kaynağı bizde yok, Build/ değişmez: yazılar oyun açılırken bellekteki metin tablosunda düzeltilir
   (games/kardan-adam-bahcesi/yazilar.js). Burada gerçek derlemenin tablosu düzeltilir ve denetlenir:
     • düzeltilecek her eski metin derlemede vardır (yeni derleme gelip metin değişirse burada görülür) ve yer yeter
     • yalnız o metinler değişir; öteki 6 bin metin, sıraları ve tablonun dışındaki her bayt aynı kalır
     • eski kusurlar geri gelmez: karda okunmayan renk, "TPS / FPS", "Esc: Fareyi bırak", "4/3", telefonda tuş adı
     • tanınmayan tabloya dokunulmaz
   Çalıştırma: node tests/kardan-adam-bahcesi-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import zlib from 'node:zlib';
const gerek = createRequire(import.meta.url);
const Y = gerek('../games/kardan-adam-bahcesi/yazilar.js');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };

// UnityWebData1.0: 16 baytlık ad, başlık boyu, sonra (yer, boy, ad boyu, ad) satırları
const d = zlib.brotliDecompressSync(fs.readFileSync(new URL('../games/kardan-adam-bahcesi/Build/kardan-adam-bahcesi.data.unityweb', import.meta.url)));
let asil = null;
for (let o = 20; o < d.readUInt32LE(16);) {
    const yer = d.readUInt32LE(o), boy = d.readUInt32LE(o + 4), n = d.readUInt32LE(o + 8);
    if (/global-metadata\.dat$/.test(d.toString('utf8', o + 12, o + 12 + n))) asil = d.subarray(yer, yer + boy);
    o += 12 + n;
}
bak(asil, 'derlemede global-metadata.dat var');
const baytla = () => new Uint8Array(asil);
function metinler(bayt) {
    const b = Buffer.from(bayt.buffer, bayt.byteOffset, bayt.byteLength);
    const dizin = b.readUInt32LE(8), adet = b.readUInt32LE(16) - 1, havuz = b.readUInt32LE(20);
    return Array.from({ length: adet }, (_, i) => b.toString('utf8', havuz + b.readUInt32LE(dizin + i * 4), havuz + b.readUInt32LE(dizin + i * 4 + 4)));
}
const isik = (hex) => {
    const [r, g, m] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * m;
};
const karsit = (a, b) => (Math.max(isik(a), isik(b)) + 0.05) / (Math.min(isik(a), isik(b)) + 0.05);
const KAR = '#E6EDFF', GOLGE = '#A3BAF5';         // oyunun karı: güneşte ve gölgede (ekrandan ölçüldü)

const eski = metinler(baytla());
bak(eski.length > 5000, `metin tablosu okunuyor (${eski.length} metin)`);
for (const dokunmatik of [false, true]) {
    const nerede = dokunmatik ? 'dokunmatik' : 'fare';
    const bayt = baytla(), s = Y.duzelt(bayt, dokunmatik), liste = Y.liste(dokunmatik);
    bak(s.yazildi && s.eksik.length === 0 && s.bulunan === liste.length, `${nerede}: ${s.bulunan}/${liste.length} metin bulundu, eksik: ${s.eksik.join(' | ')}`);
    bak(s.bosluk >= 0, `${nerede}: yer yeter (kalan ${s.bosluk} bayt)`);
    const yeni = metinler(bayt), harita = new Map(liste);
    bak(harita.size === liste.length, `${nerede}: aynı metin iki kez düzeltilmiyor`);
    const bozuk = [], kisalan = [];
    eski.forEach((m, i) => {
        if (harita.has(m)) { if (yeni[i] !== harita.get(m)) bozuk.push(m); }
        else if (yeni[i] !== m) kisalan.push(m);
    });
    bak(yeni.length === eski.length && bozuk.length === 0, `${nerede}: düzeltilen metinler yerinde (${bozuk.join(' | ')})`);
    bak(kisalan.length <= 6 && kisalan.every((m) => /^[\x20-\x7e\r\n]+$/.test(m) && /[a-z] [a-z]/i.test(m) && m.length > 60), `${nerede}: yer açmak için yalnız İngilizce geliştirici iletisi kısalır (${kisalan.length})`);
    // Tablonun dışı bayt bayt aynı
    const b = Buffer.from(asil), dizin = b.readUInt32LE(8), dizinBoy = b.readUInt32LE(12), havuz = b.readUInt32LE(20), havuzBoy = b.readUInt32LE(24);
    const sonra = Buffer.from(bayt);
    bak(sonra.subarray(0, dizin).equals(b.subarray(0, dizin)) && sonra.subarray(havuz + havuzBoy).equals(b.subarray(havuz + havuzBoy)) &&
        dizin + dizinBoy <= havuz && sonra.subarray(dizin + dizinBoy, havuz).equals(b.subarray(dizin + dizinBoy, havuz)), `${nerede}: tablonun dışındaki baytlar aynı`);

    for (const [, m] of liste) {
        const yalin = m.replace(/<[^>]+>/g, '');
        for (const [, kod] of m.matchAll(/<color=(#[0-9A-F]{6})>/g)) {
            bak(karsit(kod, KAR) >= 4.5, `${nerede}: "${yalin.trim()}" güneşli karda ${karsit(kod, KAR).toFixed(1)}:1`);
            bak(karsit(kod, GOLGE) >= 4.2, `${nerede}: "${yalin.trim()}" gölgeli karda ${karsit(kod, GOLGE).toFixed(1)}:1`);
        }
        const yigin = [];
        for (const [, kapa, ad] of m.matchAll(/<(\/?)(\w+)[^>]*>/g)) { if (kapa) bak(yigin.pop() === ad, `${nerede}: etiket kapanışı: ${m}`); else yigin.push(ad); }
        bak(yigin.length === 0, `${nerede}: açık etiket kalmaz: ${m}`);
        bak(!/TPS|FPS|Esc|kamera|tıkı/i.test(yalin), `${nerede}: çocuk dili: ${yalin.trim()}`);
        if (dokunmatik) bak(!/WASD|tıkla|Sol Tık|\([A-Z]\)|fare/i.test(yalin), `dokunmatikte tuş ve fare sözü yok: ${yalin.trim()}`);
    }
    const yalin = yeni.map((m) => m.replace(/<[^>]+>/g, ''));
    bak(yalin.includes('Kar Topları: {0}') && !yalin.some((m) => /^Kar Topları: .*\//.test(m)), `${nerede}: dördüncü topta "4/3" yazmaz`);
}

// Oyun uzaktaki topu almıyor: kurma yönergesi önce yaklaşmayı söyler
const fare = new Map(Y.liste(false)), dokun = new Map(Y.liste(true));
bak(/^Topa yaklaş ve tıkla/.test(fare.get("Harika! Bir topa bakıp E'ye bas, sonra büyük topun üstüne koy!")), 'farede kurma yönergesi "yaklaş" diye başlar');
// Tık oyunda bir işe yaramıyorsa Ses / Bakış düğmesi basılabilir olmalı. boot.js bunu nişan yazısının renginden bilir:
// "Yere bırak" boot.js'teki YAZI rengindedir, tıkın işe yaramadığı iki yazı ondan (eşik 36'dan) belirgin ayrıdır.
const boot = fs.readFileSync(new URL('../games/kardan-adam-bahcesi/boot.js', import.meta.url), 'utf8');
const [YAZI, MOR] = ['YAZI', 'MOR'].map((ad) => new RegExp(ad + ' = \\[(\\d+), (\\d+), (\\d+)\\]').exec(boot).slice(1).map(Number));
const uzak = (m, renk) => /<color=#(..)(..)(..)>/.exec(fare.get(m)).slice(1).reduce((t, h, i) => t + Math.abs(parseInt(h, 16) - renk[i]), 0);
bak(uzak('Tıkla: Yere bırak', YAZI) === 0, '"Yere bırak" boot.js\'in aradığı renkte');
for (const m of ['Bir topun üstüne bak', 'Büyük topa yaklaş']) bak(uzak(m, MOR) === 0 && uzak(m, YAZI) > 72, `"${m}" boot.js'in aradığı öbür renkte`);
// 844x390 telefonda 38 boy = 14 px (üstteki üç adım 0,84 kat çizilir, 46 ister): oyun içinde küçük kalmış yazı yok
const ADIM = ['Kar Topu Yap', 'Kardan Adamı Kur', 'Süsle!'];
for (const m of [...ADIM, 'Kar Topları: 0/3', 'Kar Topları: {0}/{1}', 'Karakterini Seç', 'Küçük top', 'Orta top', 'BÜYÜK TOP!',
    'Ses: Açık', 'Ses: Kapalı', 'Kamera: TPS (V)', 'Kamera: FPS (V)', 'KAMERA', 'ZIPLA', 'AL /\nKOY', 'KAR\nTOPU', 'Geri Al (Z)', 'Temizle']) {
    bak(Number(/<size=(\d+)>/.exec(dokun.get(m) || '')?.[1]) >= (ADIM.includes(m) ? 46 : 38), `dokunmatikte "${m.replace('\n', ' ')}" okunur boyda`);
}

// Tanınmayan tablo (yeni Unity sürümü) ve metni değişmiş derleme: oyun kendi yazısıyla açılır
const surum = baytla();
new DataView(surum.buffer).setUint32(4, 999, true);
const oncesi = Buffer.from(surum);
const r = Y.duzelt(surum, false);
bak(!r.yazildi && Buffer.from(surum).equals(oncesi), 'başka sürüm tabloya dokunulmaz');
const degisik = baytla(), hedef = Buffer.from('Tıkla: Yere bırak'), yeri = Buffer.from(degisik.buffer).indexOf(hedef);
bak(yeri > 0, '"Tıkla: Yere bırak" bulundu');
degisik.set(Buffer.from('Bas'), yeri);
const q = Y.duzelt(degisik, false);
bak(q.yazildi && q.eksik.length === 1 && q.eksik[0] === 'Tıkla: Yere bırak', 'değişmiş metin eksik diye bildirilir, ötekiler düzelir');
bak(!Y.duzelt(new Uint8Array(8), false).yazildi, 'boş dosyada hata vermez');

console.log(hata ? `kardan-adam-bahcesi-motor: ${hata} HATA, ${gecen} denetim geçti` : `kardan-adam-bahcesi-motor: ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
