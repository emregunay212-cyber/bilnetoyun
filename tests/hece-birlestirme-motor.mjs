/* ============================================
   Hece Birleştirme — kural motoru testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • sözcükler: heceler birleşince sözcük, hece sayısı = ünlü sayısı, resmi pakette var, hiçbir sözcükte aynı hece iki kez geçmez
     • her bölümün torbası tur sayısının en az iki katı; aynı oturumda sözcük tekrarlanmaz
     • tahtalar (şaşırtmacalarla birlikte) hiçbir dizilişte BAŞKA bir sözcük kurmaz (games/kelimelik/words.txt)
     • üç ve daha çok heceli sözcükte tahtalar hazır sırayla durmaz
     • 4. bölüm: 1, 2, 3, 4 her oturumda sorulur, aynı sayı arka arkaya gelmez
     • sırası gelmeyen tahta sürüklenerek kendi yerine konur; aynı yanlış yıldız için bir kez, yardım için her seferinde sayılır
     • kusursuz robot hep 3 yıldız; rastgele basan robot her bölümü bitirir ama 1 yıldız alır
   Çalıştırma: node tests/hece-birlestirme-motor.mjs
   ============================================ */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../js/games/hece-birlestirme-motor.js');

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else { hata++; if (hata < 25) console.error('  ✗ ' + ne); } };
const TOHUM = 400;
const zar = (t) => () => { t |= 0; t = t + 0x6D2B79F5 | 0; let r = Math.imul(t ^ t >>> 15, 1 | t); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };
const dizilis = (d, k) => (k === 0 ? [[]] : d.flatMap((x, i) => dizilis(d.filter((_, j) => j !== i), k - 1).map((r) => [x, ...r])));
const unlu = (s) => (s.match(/[aeıioöuü]/g) || []).length;
const sozluk = new Set(fs.readFileSync(new URL('../games/kelimelik/words.txt', import.meta.url), 'utf8').split(/\r?\n/).map((x) => x.trim().toLocaleLowerCase('tr')));

// ---- sözcükler
const paket = new URL('../js/gorsel/hece-birlestirme.js', import.meta.url);
const kare = fs.existsSync(paket) ? fs.readFileSync(paket, 'utf8') : null;
bak(kare, 'resim paketi yok: tools/blender/oyunlar/paketle.py hece-birlestirme …');
for (const [ad, [yazi, sas]] of Object.entries(M.BANKA)) {
    const h = M.heceler(ad), w = M.sozcuk(ad);
    bak(h.length === unlu(w) && h.every((x) => unlu(x) === 1), `${yazi}: her hecede bir ünlü`);
    bak(new Set(h).size === h.length, `${yazi}: aynı hece iki kez`);
    bak(['balkabağı', 'lolipop'].includes(w) || sozluk.has(w), `${w}: sözlükte yok`);
    if (kare) bak(new RegExp(`["']?s_${ad}["']?:`).test(kare), `${ad}: resmi pakette yok`);
    const S = sas ? sas.split(' ') : [];
    bak(S.every((x) => unlu(x) === 1 && !h.includes(x)) && new Set(S).size === S.length, `${yazi}: şaşırtmacalar ${sas}`);
    bak(S.every((x) => !h.some((y) => y[0] === x[0])), `${yazi}: şaşırtmaca bir heceyle aynı harfle başlamaz (${sas})`);
    // aynı anda tahtada duran şaşırtmacalarla (en çok birlikte sorulan kadarı) başka sözcük kurulmaz
    const n = Math.max(0, ...M.BOLUMLER.flatMap((B) => B.turlar.filter((t) => t && t[0].includes(ad)).map((t) => t[1])));
    for (const ek of dizilis(S, n)) for (const d of dizilis([...h, ...ek], h.length)) { const x = d.join(''); if (x !== w) bak(!sozluk.has(x), `${w} yerine ${x} de kurulur (${ek})`); }
}

// ---- bölümler
bak(M.BOLUMLER.length === 6, 'altı bölüm');
const torbalar = new Map();
M.BOLUMLER.forEach((B, b) => {
    if (B.tip === 'say') return;
    const say = new Map();
    for (const [torba] of B.turlar) say.set(torba, (say.get(torba) || 0) + 1);
    for (const [torba, n] of say) {
        torbalar.set(torba, b);
        bak(torba.length >= Math.min(12, n * 1.5), `${b + 1}. bölüm: torba ${torba.length} sözcük, ${n} tur`);
    }
    const hepsi = [...say.keys()].flat();
    bak(hepsi.length >= 12 && new Set(hepsi).size === hepsi.length, `${b + 1}. bölüm: ${hepsi.length} sözcük`);
});
const kurulan = [...torbalar.keys()].flat();
bak(new Set(kurulan).size === kurulan.length, 'kurulan sözcükler bölümler arasında tekrarlanmaz');
bak([...kurulan, ...M.SAY.flat()].every((ad) => M.BANKA[ad]), 'torbadaki her ad bankada');
bak(Object.keys(M.BANKA).every((ad) => kurulan.includes(ad) || M.SAY.flat().includes(ad)), 'bankadaki her sözcük kullanılır');
M.SAY.forEach((t, i) => bak(t.length >= 3 && t.every((ad) => M.heceler(ad).length === i + 1), `kaç hece torbası ${i + 1}`));

for (let b = 1; b <= 6; b++) for (let t = 0; t < TOHUM; t++) {
    const O = M.baslat(b, zar(t * 7 + b)), L = O.liste;
    bak(L.length === M.BOLUMLER[b - 1].turlar.length && new Set(L.map((s) => s.ad)).size === L.length, `${b}: tekrarsız sözcük`);
    for (const s of L) {
        if (s.tip === 'say') continue;
        bak(s.tahtalar.length <= 6 && s.tahtalar.length - s.h.length <= 2, `${b}: tahta sayısı ${s.tahtalar.length}`);
        bak(s.h.every((h) => s.tahtalar.includes(h)) && new Set(s.tahtalar).size === s.tahtalar.length, `${b}: ${s.soz} tahtaları`);
        if (s.h.length > 2) bak(s.tahtalar.filter((h) => s.h.includes(h)).join('') !== s.soz, `${b}: ${s.soz} hazır dizili`);
    }
    if (b === 4) {
        const n = L.map((s) => s.h.length);
        bak([1, 2, 3, 4].every((k) => n.includes(k)) && n.every((k, i) => !i || k !== n[i - 1]), `4: sayılar ${n}`);
    }
}
bak(M.baslat(1, zar(1)).liste.every((s) => s.h.length === 2) && M.baslat(3, zar(1)).liste.every((s) => s.h.length === 3), 'hece sayısı bölümle artar');
bak(M.baslat(6, zar(1)).liste.some((s) => s.h.length === 5), '6. bölümde beş heceli var');

// ---- hamleler
{
    const O = M.baslat(3, zar(5)), s = O.soru, yeri = (k) => s.tahtalar.indexOf(s.h[k]);
    let r = O.dene({ t: yeri(1) });                                        // dokunuş ilk boş yere gider: yanlış
    bak(r.sonuc === 'yanlis' && r.y === 0 && r.say === 'yanlis' && r.parla === -1, 'ilk yanlış: ' + JSON.stringify(r));
    bak(O.sonuk().join() === String(yeri(1)), 'yanlış tahta söner');
    r = O.dene({ t: yeri(1) });
    bak(r.sonuc === 'yok' && r.sonuk && O.yanlis === 1, 'sönük tahtaya dokunmak yanlış saymaz');
    r = O.dene({ t: yeri(2) });
    bak(r.sonuc === 'yanlis' && r.parla === yeri(0), 'ikinci yanlışta doğrusu parlar');
    r = O.dene({ t: yeri(1), y: 1 });
    bak(r.sonuc === 'dogru' && r.y === 1 && !r.turBitti, 'sırası gelmeyen tahta kendi yerine sürüklenir');
    r = O.dene({ t: yeri(1) }); bak(r.sonuc === 'yok', 'köprüdeki tahta yeniden oynanmaz');
    r = O.dene({ t: yeri(0) }); bak(r.sonuc === 'dogru' && r.y === 0 && O.siradaki() === 2 && !O.sonuk().length, 'yeni yerde sönükler açılır');
    r = O.dene({ t: yeri(2), y: 1 }); bak(r.sonuc === 'dogru' && r.y === 2 && r.turBitti && r.say === 'dogru', 'dolu yere bırakılan ilk boş yere gider: ' + JSON.stringify(r));
    bak(O.dene({ t: 0 }).sonuc === 'yok' && !s.temiz && O.siradaki() === -1, 'biten soru kilitlidir');
}
{
    const O = M.baslat(4, zar(3)), n = O.soru.h.length, w = [1, 2, 3, 4].filter((k) => k !== n);
    let r = O.dene({ n: w[0] }); bak(r.sonuc === 'yanlis' && r.fark === w[0] - n && r.parla === -1, 'sayma: yanlış');
    r = O.dene({ n: w[0] }); bak(r.sonuc === 'yok' && r.sonuk && O.yanlis === 1, 'sayma: aynı yanlış bir kez');
    r = O.dene({ n: w[1] }); bak(r.parla === n && O.sonuk().length === 2, 'sayma: ikinci yanlışta doğrusu parlar');
    r = O.dene({ n }); bak(r.turBitti && O.sonuk().length === 0, 'sayma: doğru');
}

// ---- robotlar: gerçek oyuncu gibi sönük olana basmaz
function oyna(b, rnd, kusursuz) {
    const O = M.baslat(b, rnd);
    let adim = 0;
    do {
        while (!O.soru.bitti && adim++ < 900) {
            const s = O.soru, sonuk = O.sonuk();
            if (s.tip === 'say') { const L = s.secenek.filter((n) => !sonuk.includes(n)); O.dene({ n: kusursuz ? O.dogru() : L[Math.floor(rnd() * L.length)] }); } else {
                const L = s.tahtalar.map((_, i) => i).filter((i) => !s.yer.includes(i) && !sonuk.includes(i));
                O.dene({ t: kusursuz ? O.dogru() : L[Math.floor(rnd() * L.length)] });
            }
        }
    } while (O.sonraki());
    return { bitti: O.liste.every((s) => s.bitti), yildiz: O.yildiz() };
}
for (let b = 1; b <= 6; b++) {
    let iki = 0;
    for (let t = 0; t < 2000; t++) {
        if (t < 200) { const k = oyna(b, zar(t + b * 31), true); bak(k.bitti && k.yildiz === 3, `${b}: kusursuz oyun 3 yıldız`); }
        const r = oyna(b, zar(t * 13 + b), false);
        bak(r.bitti, `${b}: rastgele oyun da biter`);
        if (r.yildiz > 1) iki++;
    }
    bak(iki / 2000 <= 0.05, `${b}: rastgele basan %${(iki / 20).toFixed(1)} oranında 1 yıldızdan çok aldı`);
}

console.log(hata ? `✗ ${hata} hata` : `✓ ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
