/* ============================================
   Kelime Canavarları — motor ve kelime bankası testi (Node; tarayıcı gerekmez).
   --------------------------------------------
     • her kelimenin resmi/ikonu gerçekten var, kategori başına en az 14 kelime, yazımlar temiz
     • resmi iki yanıta da uyan çiftler (yeşil pastel boya / green) hiç yan yana gelmiyor; ikon boyaları dosyayla uyumlu
     • 1000 tohumda: öğünde kelime tekrarı yok, seçenekler ayrı, tek doğru var, karışan çiftler yan yana gelmiyor
     • sıfırdan başlayan bot 24/24'e ulaşıyor (arada yanlış yapan bot da)
     • eski kayıtlarda evre ve albüm sayısı hiç düşmüyor; her evre atlayışında görünen resim değişiyor
   Çalıştırma: node tests/kelime-canavarlari-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
const gerek = createRequire(import.meta.url);
const M = gerek('../games/kelime-canavarlari/js/motor.js'), D = gerek('../games/kelime-canavarlari/js/kelimeler.js');
const KOK = new URL('../assets/images/oyun/kelime-canavarlari/', import.meta.url);

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else if (++hata <= 25) console.error('  ✗ ' + ne); };
const rasgele = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

// ---- kelime bankası
const ikonlar = new Set();
for (const kat of M.KATLAR) {
    const L = D.KAT[kat];
    bak(L.length >= 14, `${kat}: en az 14 kelime olmalı (${L.length})`);
    bak(L.filter((id) => D.KELIME[id].resimli).length >= 12, `${kat}: yumurta evresi için yeterli resimli kelime yok`);
    bak(new Set(L.map((id) => D.KELIME[id].en)).size === L.length && new Set(L.map((id) => D.KELIME[id].tr)).size === L.length, `${kat}: aynı kelime iki kez`);
    for (const id of L) {
        const k = D.KELIME[id];
        bak(/^[a-z ]+$/.test(k.en), `${id}: İngilizcesi küçük harf olmalı`);
        bak(k.tr === k.tr.toLocaleLowerCase('tr') && /^[a-zçğıöşüâîû ]+$/.test(k.tr), `${id}: Türkçe yazım (${k.tr})`);
        if (k.ikon) { ikonlar.add(k.ikon + '.svg'); bak(existsSync(new URL(`kelime/${k.ikon}.svg`, KOK)), `${id}: ikon dosyası yok`); }
    }
}
bak(D.KELIME.paper.tr === 'kâğıt' && D.KELIME.wind.tr === 'rüzgâr', 'düzeltme işaretli yazımlar');
for (const c of D.KARISIR) for (const p of c.startsWith('orange-renk-') ? ['orange-renk', c.slice(12)] : c.split('-')) bak(!!D.KELIME[p], `KARISIR: ${p} diye kelime yok`);

// ---- resmi iki yanıta da uyan çiftler: resimde görünen ya da resme benzeyen kelime o resmin yanında seçenek olamaz (resimlere tek tek bakılarak yazıldı)
const GORUNEN = {
    crayon: 'green yellow', paint: 'blue red yellow', brush: 'red yellow blue', palette: 'yellow blue green red crayon',
    sandwich: 'cake cheese cookie bread', bread: 'cheese', pizza: 'cheese', soup: 'rice', salad: 'egg cherry', orange: 'lemon',
    cactus: 'tree', moon: 'star', sea: 'wind', wind: 'river', mountain: 'snow', rainbow: 'cloud', snowflake: 'star',
    tail: 'leg', leg: 'arm', egg: 'candy', panda: 'owl cat', penguin: 'owl', cat: 'lion fox', bear: 'monkey dog', book: 'paper', notebook: 'lesson',
};
for (const [a, L] of Object.entries(GORUNEN)) for (const b of L.split(' ')) bak(D.KELIME[a].kat === D.KELIME[b].kat && D.karisir(a, b), `${a} resminin yanında "${b}" da doğru sayılır`);
for (const id of ['sandwich']) bak(!D.KELIME[id].resimli, `${id}: ikonu tanınmıyor, yalnız yazıyla sorulmalı`);
// kaynaktaki ikon değişmez, gösterirken boyanır: değişecek renk dosyada gerçekten var, sonunda meyve ve sebzede mavi yaprak kalmaz
for (const [ad, L] of Object.entries(D.BOYA || {})) {
    bak(!!D.KELIME[ad] && !!D.KELIME[ad].ikon, `BOYA: ${ad} ikonu yok`);
    const svg = readFileSync(new URL(`kelime/${ad}.svg`, KOK), 'utf8');
    for (const [renk] of L) bak(svg.includes(renk), `BOYA: ${ad} içinde ${renk} yok`);
}
for (const ad of ['orange', 'cherry', 'carrot', 'grape', 'apple', 'lemon']) bak(!(D.boya ? D.boya(ad, readFileSync(new URL(`kelime/${ad}.svg`, KOK), 'utf8')) : '#4C9FE6').includes('#4C9FE6'), `${ad}: yaprağı ya da sapı mavi`);
for (const f of readdirSync(new URL('kelime/', KOK))) bak(ikonlar.has(f), `kullanılmayan ikon: ${f}`);

// ---- sorular
function soruBak(q, ne) {
    const k = D.KELIME[q.id], harf = q.bicim === 'harf';
    bak(new Set(q.secenek).size === q.secenek.length, `${ne}: aynı seçenek iki kez`);
    bak(q.secenek.length === (q.bicim === 'harf' || q.bicim === 'ceviri' ? 4 : 3), `${ne}: seçenek sayısı ${q.secenek.length}`);
    if (harf) {
        bak(q.secenek.filter((h) => h === k.en[q.delik]).length === 1 && q.secenek[q.dogru] === k.en[q.delik], `${ne}: eksik harf`);
        bak(k.en !== 'gray' || !q.secenek.includes('e') || k.en[q.delik] === 'e', `${ne}: grey de doğru olurdu`);
        return;
    }
    const S = q.secenek.map((id) => D.KELIME[id]);
    bak(S[q.dogru].id === q.id && S.filter((x) => x.en === k.en || x.tr === k.tr).length === 1, `${ne}: tek doğru olmalı`);
    for (const a of S) for (const b of S) bak(a === b || !D.karisir(a.id, b.id), `${ne}: ${a.id} ile ${b.id} yan yana`);
    if (q.bicim === 'resim') bak(S.every((x) => x.resimli), `${ne}: resimsiz seçenek`);
    if (q.bicim === 'yazi') bak(k.resimli, `${ne}: resimsiz soru`);
}
const bicimler = new Set();
for (let t = 0; t < 1000; t++) {
    const r = rasgele(t), S = M.kayit({ counts: Object.fromEntries(M.KATLAR.map((k) => [k, Math.floor(r() * 50)])) });
    for (const id of Object.keys(D.KELIME)) if (r() < 0.5) S.bilgi[id] = Math.floor(r() * 6);
    const kat = M.KATLAR[t % 6], O = t % 4 ? M.ogunKur(S, kat, r) : M.partiKur(S, M.PARTILER[t % 6], r), L = O.kuyruk.slice();
    bak(L.length === O.toplam && new Set(L).size === L.length, `tohum ${t}: ${O.tur} içinde tekrar`);
    if (O.tur === 'ogun') {
        const yeni = L.filter((id) => M.yeniMi(S, id)).length;
        bak(yeni <= 4 || D.KAT[kat].filter((id) => !M.yeniMi(S, id)).length < 6, `tohum ${t}: ${yeni} yeni kelime çok`);
        const enAz = Math.min(...D.KAT[kat].filter((id) => !M.yeniMi(S, id) && !L.includes(id) && (O.evre || D.KELIME[id].resimli)).map((id) => S.bilgi[id]));
        bak(L.every((id) => M.yeniMi(S, id) || S.bilgi[id] <= enAz), `tohum ${t}: daha az bilinen kelime dışarıda kaldı`);
    } else bak(L.filter((id) => D.KELIME[id].kat === O.hibrit.split('+')[0]).length === 5, `tohum ${t}: parti iki kategoriden eşit değil`);
    for (let n = 0; n < O.toplam; n++) { const q = M.soruKur(S, O, r); bicimler.add(O.evre + q.bicim); soruBak(q, `tohum ${t} ${q.id}/${q.bicim}`); M.cevap(S, O, q.dogru); }
    bak(M.soruKur(S, O, r) === null, `tohum ${t}: ${O.tur} bitmedi`);
}
for (const b of ['0resim', '1yazi', '1ceviri', '2ceviri', '3harf', '3resim', '3yazi', '3ceviri']) bak(bicimler.has(b), `soru biçimi hiç çıkmadı: ${b}`);

// ---- yanlış yanıt, tekrar, puan
{
    const r = rasgele(5), S = M.kayit(null), O = M.ogunKur(S, 'food', r), ilk = M.soruKur(S, O, r), y = (ilk.dogru + 1) % 3;
    bak(ilk.yeni, 'ilk soruda kelime yeni');
    bak(M.cevap(S, O, y).dogru === false && S.wrong === 1, 'yanlış sayılır');
    bak(M.cevap(S, O, y) === null && S.wrong === 1, 'kapalı karta ikinci dokunuş boşa gider');
    const c = M.cevap(S, O, ilk.dogru);
    bak(c.dogru && !c.ilk && c.puan === 0 && S.counts.food === 0, 'ikinci denemede bilinen puan vermez');
    bak(M.cevap(S, O, ilk.dogru) === null, 'biten soruya ikinci yanıt boşa gider');
    let son = null;
    for (let q; (q = M.soruKur(S, O, r));) { son = q.id; M.cevap(S, O, q.dogru); }
    bak(son === ilk.id && O.dogru === 6 && S.counts.food === 6 && O.gecen === 6, 'bilinemeyen kelime sonda döner ve puanını verir');
}

// ---- botlar
function bot(tohum, bilme) {
    const r = rasgele(tohum), S = M.kayit(null), resim = {};
    let ogun = 0, soru = 0;
    const oyna = (O) => {
        for (let q; (q = M.soruKur(S, O, r));) {
            soru++;
            for (const i of M.karistir(q.secenek.map((_, j) => j), r)) if (i !== q.dogru && r() > bilme) M.cevap(S, O, i);
            M.cevap(S, O, q.dogru);
            if (soru > 20000) return;
        }
    };
    for (const kat of M.KATLAR) {
        let son = [];
        while (M.evre(S, kat) < 3 && ogun < 3000) {
            const once = M.evre(S, kat), O = M.ogunKur(S, kat, r, son);
            son = O.kuyruk.slice(); oyna(O); ogun++;
            const e = M.evre(S, kat);
            bak(e - once <= 1, `bot: bir öğünde iki evre (${kat})`);
            if (e > once) resim[kat + e] = M.album(S).filter((a) => a.kat === kat && a.var).pop().resim;
        }
        const g = [1, 2, 3].map((e) => resim[kat + e]);
        bak(new Set(g).size === 3 && g.every(Boolean), `${kat}: her evrede başka resim olmalı (${g})`);
    }
    for (const p of M.PARTILER) { bak(M.hazir(S, p), `${p}: parti açılmalı`); const O = M.partiKur(S, p, r); oyna(O); bak(O.dogru === 10, `${p}: parti bitmeli`); S.hybrids.push(p); }
    return { S, ogun, soru };
}
const b1 = bot(1, 1), b2 = bot(2, 0.7);
bak(M.albumSayi(b1.S) === 24 && M.albumSayi(b2.S) === 24, 'bot 24/24');
bak(b1.ogun <= 6 * 7, `hatasız bot bir canavarı ~6 öğünde büyütmeli (${b1.ogun} öğün)`);

// ---- eski kayıtlar: evre/albüm düşmez (eski eşikler 10 / 25 / 60 / 120)
const eskiEvre = (n) => (n >= 120 ? 3 : n >= 60 ? 2 : n >= 25 ? 1 : n >= 10 ? 0 : -1);
const eskiAlbum = (n) => { const s = eskiEvre(n); return s < 0 ? 0 : Math.max(1, s); };
let onceki = 0;
for (const n of [0, 4, 5, 10, 12, 24, 25, 26, 59, 60, 61, 119, 120, 121, 400]) {
    const S = M.kayit(JSON.parse(JSON.stringify({ counts: { animals: n }, hybrids: n >= 120 ? ['animals+food'] : [], solved: n, wrong: 3 }))), a = M.album(S).filter((x) => x.kat === 'animals' && x.var).length;
    bak(S.counts.animals === n && S.solved === n && S.wrong === 3, `eski kayıt ${n}: sayılar korunmalı`);
    bak(M.evre(S, 'animals') >= eskiEvre(n) && a >= eskiAlbum(n) && a >= onceki, `eski kayıt ${n}: evre ya da albüm düştü`);
    if (n >= 120) bak(S.hybrids.length === 1, 'eski arkadaş korunur');
    onceki = a;
}
for (const bozuk of [null, undefined, 'x', [], { counts: { animals: 'on', food: -3 }, hybrids: 'a', bilgi: { cat: 'x', yok: 3 } }]) {
    const S = M.kayit(bozuk);
    bak(M.KATLAR.every((k) => S.counts[k] === 0) && !Object.keys(S.bilgi).length && M.albumSayi(S) === 0, 'bozuk kayıt sıfırdan açılır');
}

console.log(`${gecen} denetim geçti, ${hata} hata · hatasız bot ${b1.ogun} öğün, ${b1.soru} soru; yanılan bot ${b2.ogun} öğün, ${b2.soru} soru`);
process.exit(hata ? 1 : 0);
