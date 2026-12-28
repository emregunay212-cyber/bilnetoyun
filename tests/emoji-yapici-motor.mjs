/* Emoji Yapıcı (Keçe Yüzler) kural testi, tarayıcısız: node tests/emoji-yapici-motor.mjs
   1. Duygu tablosu ve siparişler: tabloda yalnız mutlu ile heyecanlı örtüşür; her sipariş çözülür; hiçbir duygu ilk kez adsız sorulmaz.
   2. Robotlar: kusursuz 3 yıldız, rastgele basan neredeyse hiç, okumayıp yalnız örnek yüze bakan 3-4'te 3, 5'te en az 2 yıldız.
   3. Pano kaydı: her dikişte yazılır, yarım bölüm aynı siparişlerle sürer, bozuk metin oyunu düşürmez.
   4. Serbest: oyun 4 FARKLI yeni yüzle biter ve bu her girişte işler; dolu koleksiyona eklenen 25. yüz en eskisini habersiz silmez;
      3 yıldız: her yüzde en az 3 parça çocuğun seçtiğidir; bildirim yıldız vaat etmez (bkz. git geçmişi: eskiden aynı yüz 4 kez eklenince bitiyordu).
   ESKI=<klasör> verilirse yeni sürümün yazdığı 24 yüz o klasördeki eski oyunla açılıp kaydedilir: alan yitmez. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { sahteHub, tohumlu } from './helpers/sahte-hub.mjs';

const DEPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = createRequire(import.meta.url)('../js/games/emoji-yapici-motor.js');
const P3 = ['brow', 'eyes', 'mouth'];

// ---------------------------------------------------------------- 1. tablo, olaylar, siparişler
{
    const cift = new Set();
    for (let b = 0; b < 7; b++) for (let e = 0; e < 11; e++) for (let m = 0; m < 11; m++) for (const a of [0, M.YANAK]) {
        const y = { brow: b, eyes: e, mouth: m, accessory: a }, L = M.DUYGULAR.filter((d) => M.uyar(y, d));
        if (L.length > 1) cift.add(L.join('+'));
        const o = M.oku(y);
        if (L.length > 1) assert.equal(o.d, 'heyecanli');
        else assert.equal(o.d, L[0] || null);
        if (!o.d) assert.match(o.metin, /^Karışık: .+, .+\.$/);
    }
    assert.deepEqual([...cift], ['mutlu+heyecanli'], 'yalnız mutlu ile heyecanlı örtüşür');
    for (const d of M.DUYGULAR) {
        const [brow, eyes, mouth] = M.DUYGU[d].ornek, y = { brow, eyes, mouth, accessory: M.DUYGU[d].yanak ? M.YANAK : 0 };
        assert.deepEqual(M.DUYGULAR.filter((x) => M.uyar(y, x)), [d], d + ' örneği yalnız o duyguya uyar');
    }
    assert.ok(M.OLAYLAR.length >= 44, 'olay sayısı ' + M.OLAYLAR.length);
    assert.equal(new Set(M.OLAYLAR.map((o) => o.metin)).size, M.OLAYLAR.length);
    for (const o of M.OLAYLAR) {
        const s = `${o.metin}, ${M.DUYGU[o.duygu].ben}.`;
        assert.ok(s.length <= 45, `${s.length} harf: ${s}`);
        assert.ok(fs.existsSync(path.join(DEPO, 'assets/images/oyun/harf-tanima', `k_${o.resim}.webp`)), 'resmi var: ' + o.resim);
        assert.ok(o.kabul.every((d) => M.DUYGU[d]) && (!M.DUYGU[o.duygu].iki || (!o.adsiz && o.kabul.length === 1)), s);
    }
    for (const d of M.TEK) assert.ok(M.OLAYLAR.filter((o) => o.duygu === d && o.adsiz).length >= 3, d + ': adsız sorulacak en az üç olay');
    // Adı yazmayan olayda akla yatan duygu yanlış sayılmaz; iki duyguyu birden kabul eden olay ikisi bir arada olan yüzü de kabul eder
    for (const [olay, ...L] of [['Fil hortumuyla resim yaptı', 'mutlu'], ['Robotum kendi kendine dans etti', 'mutlu'], ['Kapımızı penguen çaldı', 'mutlu'], ['Havucum boyumdan uzun çıktı', 'mutlu'], ['Balkabağı ev kadar büyümüş', 'mutlu'],
        ['Cetvelimi sormadan aldılar', 'uzgun', 'kizginuzgun'], ['Muz kabuğunu yere atmışlar', 'uzgun'], ['Balonum uçtu', 'kizgin', 'saskinuzgun'], ['İlk kez trene biniyorum', 'korkmus', 'eglenceli']]) for (const d of L) assert.ok(M.OLAYLAR.find((o) => o.metin === olay).kabul.includes(d), `${olay}: ${d}`);
    assert.ok(M.OLAYLAR.filter((o) => /Otobüs yolu|Yeni sınıfta|Uçak çok|İlk kez trene/.test(o.metin)).every((o) => !o.adsiz), 'duygusu olaydan çıkmayan olay adsız sorulmaz');
    assert.ok(M.OLAYLAR.every((o) => !o.adsiz || !(o.kabul.includes('korkmus') && o.kabul.includes('heyecanli'))), 'korkuyu da sevinci de kabul eden olay adsız sorulmaz: parçaları birbirine karışınca yüz okunmuyor');
    for (const d of M.KARISIK) assert.ok(M.OLAYLAR.filter((o) => o.duygu === d).length >= 3);
    for (const a in M.ADSIZ) assert.ok(M.OLAYLAR.some((o) => o.adsiz && o.anahtar === a), a + ': bu seçenek satırını kullanan adsız olay var');
    for (const [d, S] of [...Object.entries(M.SECENEK), ...Object.entries(M.ADSIZ)]) for (const [j, k] of P3.entries()) {   // ilk öbek örneğin parçası; "kaş yok" hiç yok
        const L = S[k];
        assert.equal(L.length, 4); assert.deepEqual(L[0], [M.DUYGU[d.split('+')[0]].ornek[j]], d + ' ' + k);
        assert.equal(new Set(L.flat()).size, L.flat().length, d + ' ' + k + ': aynı parça iki öbekte');
        assert.ok(k !== 'brow' || !L.flat().includes(0));
        if (S === M.SECENEK[d]) for (const o of L) assert.equal(new Set(o.map((i) => M.DUYGU[d][k].includes(i))).size, 1, `${d} ${k} ${o}: öbeğin hepsi doğru ya da hepsi yanlış`);
    }
}

/** Bir siparişin bütün seçimlerini dener: { toplam, uyan } */
function birlesim(s) {
    let L = [{ ...s.sabit }];
    for (const k of s.sekmeler) L = L.flatMap((y) => s.secenek[k].map((i) => ({ ...y, [k]: i })));
    return { toplam: L.length, uyan: L.filter((y) => s.kabul.some((d) => M.uyar(y, d))).length };
}
/** Duyguyu doğru bilen çocuk haksız yere yanılmaz. Adsız siparişte:
    1. mutluyu ya da heyecanlıyı kabul eden olayda her gülen yüz (gülen ağız; çatık ya da kederli olmayan kaş; uykulu ya da yaşlı olmayan göz) kabul edilir
    2. parçalarının her biri kabul edilen bir duyguya uyan yüz, parçalar ayrı duygulardan gelse de kabul edilir. İki istisna, ikisi de 1-4. bölümde öğretilen fark:
       korkulu olay (titreyen ağzın kaşı havada değil, ortası kalkıktır) ve "Balonum uçtu"da açık ağız (o şaşkınlıktır, kederli ya da çatık kaşla olmaz)
    Adı yazan siparişte de:
    3. uykulu göz ve uyuyan (6. bölümde gülümseyen) ağızla, çatık olmayan her kaş kabul edilir
    4. yüzü o duyguya YAKIN gösteren ama tabloda olmayan parça seçeneklerde yoktur (kabul edilen başka duygununsa olur). Liste çizilmiş yüzlere bakılarak yazıldı; duygu tablosundan çıkarılamaz */
const YAKIN = {
    uzgun: { eyes: [2, 7], mouth: [3] }, kizgin: { eyes: [2, 7], mouth: [3] }, korkmus: { eyes: [2, 7] }, uykulu: { brow: [2, 6] }, utangac: { eyes: [7], mouth: [5] },
    sevincten: { brow: [4] }, kizginuzgun: { eyes: [2, 7], mouth: [3] }, saskinuzgun: { brow: [5], eyes: [2, 7] },
};
function haksizYok(s) {
    if (!s.sekmeler.includes('eyes')) return;
    const G = s.kabul.some((d) => d === 'mutlu' || d === 'heyecanli'), kabul = (d) => s.kabul.includes(d);
    for (const d of s.kabul) for (const k in YAKIN[d]) for (const i of YAKIN[d][k]) assert.ok(!s.secenek[k].includes(i) || s.kabul.some((x) => M.DUYGU[x][k].includes(i)), `${s.olay.metin}, ${d}: "${M.ADLAR[k][i]}" yüzü o duyguya yakın gösterir, sunulmaz`);
    for (const brow of s.secenek.brow) for (const eyes of s.secenek.eyes) for (const mouth of s.secenek.mouth) {
        const y = { brow, eyes, mouth, accessory: kabul('utangac') ? M.YANAK : 0 }, ad = `${s.olay.metin}: kaş ${brow}, göz ${eyes}, ağız ${mouth}`;
        if (s.kabul.some((d) => M.uyar(y, d))) continue;
        assert.ok(!(((kabul('uykulu') && [3, 5, 10].includes(mouth)) || (kabul('uykumutlu') && mouth === 0)) && eyes === 7 && brow !== 3), ad + ' uykulu yüz, yanlış sayılıyor');
        if (s.adli) continue;                                         // adı yazan siparişte başka duygunun yüzü yanlıştır, söz onu söyler
        assert.ok(!(G && [0, 1, 4, 6, 8].includes(mouth) && ![3, 5].includes(brow) && ![7, 9].includes(eyes)), ad + ' gülen yüz, yanlış sayılıyor');
        const karisim = P3.every((k) => s.kabul.some((d) => M.DUYGU[d][k].includes(y[k])));
        assert.ok(!karisim || (kabul('korkmus') && mouth === 9 && [2, 6].includes(brow)) || (kabul('uzgun') && kabul('saskin') && [3, 10].includes(mouth)), ad + ': her parçası kabul edilen bir duygunun, yüz yanlış sayılıyor');
    }
}
/** Adsız siparişte kabul edilen her tek duygunun yüzü, sekmelerdeki parçalarla gerçekten dikilebilir */
function yapilir(s) {
    for (const d of s.kabul.filter((k) => !M.DUYGU[k].iki)) {
        const T = M.tezgah(s);
        for (const k of P3) { const i = s.secenek[k].find((x) => M.DUYGU[d][k].includes(x)); assert.ok(i !== undefined && M.sec(T, k, i), `${s.olay.metin}: kabul edilen "${d}" için ${k} seçeneği yok`); }
        M.sec(T, 'accessory', M.DUYGU[d].yanak ? M.YANAK : 0);
        assert.ok(M.dik(T).dogru, `${s.olay.metin}: ${d}`);
    }
}
{
    let n = 0, enCok = 0, adsiz = 0;
    for (let t = 1; n < 5000; t++) {
        const gorulen = new Set(), metinler = [];
        for (let no = 1; no <= 6; no++) {
            const L = M.bolumKur(no, t * 7919 + no);
            assert.equal(L.length, 5);
            assert.equal(new Set(L.map((s) => s.olay.i)).size, 5, 'bir bölümde aynı olay iki kez gelmez');
            assert.deepEqual(L, M.bolumKur(no, t * 7919 + no), 'aynı tohum aynı siparişler');
            L.forEach((s, i) => {
                const { toplam, uyan } = birlesim(s), ad = `bölüm ${no} sipariş ${i + 1} ${s.duygu}`;
                n++; metinler.push(s.olay.metin);
                assert.ok(uyan >= 1, ad + ' çözülür');
                if (no <= 2) { assert.equal(uyan, 1, ad + ': tam bir seçenek uyar'); assert.equal(toplam, 4); } else { enCok = Math.max(enCok, uyan / toplam); assert.ok(uyan / toplam <= 0.15, `${ad}: rastgele birleşimin %${Math.round(100 * uyan / toplam)}'i uyuyor`); }
                assert.ok(s.color !== 0 || (s.shape !== 0 && !(s.secenek.eyes || []).includes(4)), 'sarı yuvarlak yüz ve sarı keçede yıldız göz sipariş edilmez');
                if (i) assert.notEqual(s.duygu, L[i - 1].duygu, ad + ': arka arkaya aynı duygu');
                const o = M.ornekYuz(s);
                assert.deepEqual(M.DUYGULAR.filter((d) => M.uyar(o, d)), [s.duygu], ad + ': örnek yalnız o duyguya uyar');
                for (const k of s.sekmeler) { assert.ok(s.secenek[k].includes(o[k]), ad + ': örneğin parçası seçeneklerde'); assert.equal(new Set(s.secenek[k]).size, k === 'accessory' ? 2 : 4); }
                haksizYok(s);
                if (s.adli) gorulen.add(s.duygu); else { adsiz++; assert.ok(gorulen.has(s.duygu), ad + ': adsız sorulmadan önce adıyla geçti'); assert.ok(s.olay.adsiz && s.sekmeler.includes('accessory')); yapilir(s); }
                assert.equal(s.adli, !(no === 5 && i >= 2), 'yalnız 5. bölümün son üçünde ad yok');
                assert.equal(s.ornek, no === 3 || no === 4 || (no === 2 && s.duygu === 'kizgin') || (no === 5 && i < 2));
            });
            if (no === 1) assert.equal(L[0].olay.metin, 'Balonum uçtu');
            if (no === 4) assert.deepEqual(L.slice(0, 2).map((s) => s.duygu), ['uykulu', 'korkmus']);
            if (no === 5) { assert.deepEqual(L.slice(0, 2).map((s) => s.duygu), ['utangac', 'heyecanli']); assert.equal(L[0].sabit.accessory, M.YANAK); assert.equal(L.slice(2).filter((s) => ['utangac', 'heyecanli'].includes(s.duygu)).length, 1); }
            if (no === 6) assert.deepEqual(new Set(L.map((s) => s.duygu)), new Set(M.KARISIK));
        }
    }
    const sorulan = new Set();
    for (let t = 1; t < 6000; t++) for (const s of M.bolumKur(5, t)) if (!s.adli) { sorulan.add(s.olay.i); yapilir(s); haksizYok(s); }
    assert.equal(sorulan.size, M.OLAYLAR.filter((o) => o.adsiz).length, 'adsız olayların hepsi denendi');
    console.log(`Sipariş: ${n} tanesi çözüldü (${adsiz} adsız); 3. bölümden sonra rastgele birleşimin en çok %${(enCok * 100).toFixed(1)}'i uyuyor`);
}

// ---------------------------------------------------------------- 2. robotlar
/** oyna(T, r): bir dikişlik seçim yapar. Dönüş: bölümün yıldızı */
function bolumOyna(no, tohum, oyna, r) {
    const puan = [];
    for (const s of M.bolumKur(no, tohum)) {
        const T = M.tezgah(s);
        let k = null;
        for (let g = 0; !(k && k.dogru); g++) {
            assert.ok(g < 14, 'takılmaz: ' + no + ' ' + s.duygu);
            oyna(T, r);
            assert.equal(M.eksik(T), null);
            k = M.dik(T);
            if (!k.dogru) { assert.ok(k.uymayan.length, 'neyin uymadığı söylenir'); assert.match(k.metin, / bak\.$/); assert.ok(T.adli && T.ornek, 'ilk yanlışta ad ve örnek çıkar'); }
            for (const t of s.sekmeler) assert.ok(s.secenek[t].some((i) => !T.sonuk[t].has(i)), 'basılacak seçenek kalır');
        }
        assert.match(k.metin, /^.+: .+\.$/);
        assert.ok(k.kisa.split(' ').length <= 6 && k.kisa.length < k.metin.length && /^\p{Lu}.*\.$/u.test(k.kisa), 'bölüm sonunun kısa sözü: ' + k.kisa);
        puan.push(k.puan);
    }
    return M.yildiz(puan);
}
const acik = (T, k) => T.s.secenek[k].filter((i) => !T.sonuk[k].has(i));
const rastgele = (T, r, hepsi) => { for (const k of T.s.sekmeler) if (hepsi || T.yuz[k] === null || k === 'accessory') { const L = acik(T, k); M.sec(T, k, L[Math.floor(r() * L.length)]); } };
const ornekGibi = (T) => { const o = M.ornekYuz(T.s); for (const k of T.s.sekmeler) assert.ok(M.sec(T, k, o[k]), 'örneğin parçası sönmez'); };
const yalnizOrnek = (T, r) => (T.ornek ? ornekGibi(T) : rastgele(T, r));
const bilen = (p) => (T, r) => { if (T.yanlis || r() < p) ornekGibi(T); else { do rastgele(T, r, true); while (T.s.kabul.some((d) => M.uyar(T.yuz, d))); } };
{
    const r = tohumlu(11), dagilim = (no, oyna, N) => { const y = [0, 0, 0, 0]; for (let i = 0; i < N; i++) y[bolumOyna(no, i * 31 + no, oyna, r)]++; return y; };
    const rapor = [];
    for (let no = 1; no <= 6; no++) {
        const kusursuz = dagilim(no, ornekGibi, 400);
        assert.equal(kusursuz[3], 400, 'kusursuz oynayan hep 3 yıldız');
        const N = no <= 2 ? 6000 : 3000, rst = dagilim(no, rastgele, N);
        assert.ok(rst[3] <= N * 0.01, `bölüm ${no}: rastgele basan 3 yıldız ${rst[3]}/${N}`);
        rapor.push((100 * rst[3] / N).toFixed(2));
        const okumayan = dagilim(no, yalnizOrnek, 600);
        if (no === 3 || no === 4) assert.equal(okumayan[3], 600, `bölüm ${no}: yalnız örneğe bakan 3 yıldız`);
        if (no === 5) assert.equal(okumayan[1], 0, 'bölüm 5: yalnız örneğe bakan en az 2 yıldız');
    }
    const orta = [0, 0, 0, 0]; for (let no = 1; no <= 6; no++) dagilim(no, bilen(0.75), 800).forEach((v, i) => { orta[i] += v; });
    const pay = orta.map((v) => v / 4800);
    assert.ok(pay[3] > 0.45 && pay[3] < 0.72 && pay[1] < 0.06, 'yüzde 75 bilen: ' + pay.map((v) => v.toFixed(2)));
    let hepsi = 0; for (let i = 0; i < 2000; i++) { let iyi = true; for (let no = 1; no <= 6 && iyi; no++) iyi = bolumOyna(no, i * 77 + no, rastgele, r) === 3; hepsi += iyi; }
    assert.equal(hepsi, 0, 'rastgele basan bütün bölümlerde birden 3 yıldız alamaz');
    console.log(`Robotlar: rastgele basanın 3 yıldız payı %${rapor.join(' · %')}; %75 bilen: %${Math.round(pay[3] * 100)} üç, %${Math.round(pay[2] * 100)} iki yıldız`);
}

{   // Yanak da seçilir: sekmesine bakılmadan dikilmez, yanlış sayılmaz. "Yanak yok" utangaçta tek yanlıştır, ötekilerde doğrudur. Bölüm sonunun kısa sözü çocuğun diktiği parçayı söyler.
    let s; for (let t = 1; !s; t++) s = M.bolumKur(5, t).find((x) => !x.adli && x.duygu === 'utangac' && x.kabul.length === 1);
    const T = M.tezgah(s), o = M.ornekYuz(s);
    for (const k of P3) M.sec(T, k, o[k]);
    assert.deepEqual([M.eksik(T), M.dik(T), T.yanlis], ['accessory', null, 0], 'bakılmayan yanak sekmesi puan düşürmez');
    assert.ok(M.sec(T, 'accessory', 0));
    assert.deepEqual(M.dik(T).uymayan, ['accessory']);
    for (let i = 0; i < 5; i++) assert.equal(M.dik(T), null, 'yüz değişmeden yeniden dikilmez');
    assert.deepEqual([T.yanlis, M.eksik(T), M.SEC.accessory, Object.keys(T.parlak).length], [1, 'accessory', 'Yanak seç', 0]);
    assert.ok(M.sec(T, 'accessory', M.YANAK));
    assert.equal(M.dik(T).puan, 1);
    const kisa = (no, d) => { for (let t = 1; ; t++) { const q = M.bolumKur(no, t).find((x) => x.duygu === d); if (q) { const Q = M.tezgah(q); ornekGibi(Q); return M.dik(Q).kisa; } } };
    assert.deepEqual([kisa(1, 'uzgun'), kisa(2, 'uzgun'), kisa(4, 'korkmus'), kisa(6, 'kizginuzgun')], ['Üzgün: ağzı aşağı bakıyor.', 'Üzgün: kaşının ortası kalkık.', 'Korkmuş: gözleri kocaman açılmış.', 'Kaşları çatık, gözünden yaş geliyor.']);
}

// ---------------------------------------------------------------- 3. pano kaydı
{
    const bos = M.panoOku(undefined);
    assert.equal(M.ilkBolum(bos), 1);
    const P = M.panoOku(null), dikilen = {};
    for (let no = 1; no <= 6; no++) {
        const L = M.bolumKur(no, 1000 + no);
        dikilen[no] = [];
        L.forEach((s, i) => {
            const y = M.ornekYuz(s); dikilen[no].push(y);
            const s1 = M.panoIsle(P, no, 1000 + no, y, i % 3 ? 2 : 1), geri = M.panoOku(JSON.parse(JSON.stringify(M.panoYaz(P))));
            assert.deepEqual(geri, P, 'kayıt okununca aynısı');
            if (i < 4) { assert.equal(s1.yildiz, 0); assert.equal(geri[no].suren.yuz.length, i + 1); assert.deepEqual(M.bolumKur(no, geri[no].suren.tohum), L); assert.equal(M.ilkBolum(geri), no); } else { assert.equal(s1.yildiz, 2); assert.equal(geri[no].suren, null); }
        });
        assert.equal(M.ilkBolum(P), no + 1);
        assert.deepEqual(P[no].biten, dikilen[no]);
    }
    assert.ok(M.panoDolu(P));
    for (const v of Object.values(M.panoYaz(P))) assert.equal(typeof v, 'string', 'dizi yazılmaz: buluttan bozuk dönüyor');
    M.panoIsle(P, 3, 5, dikilen[3][0], 2);                            // dolu cebi yeniden oynayan yarıda çıkarsa cep dolu kalır
    assert.ok(M.panoDolu(M.panoOku(M.panoYaz(P))));
    for (const bozuk of [[], 'x', { b1: ['a'] }, { b1: 'zz/1/2/3', b2: '999999/a//', b3: '/a/2/', b4: '////', b5: 5, b6: '02115a/a/0/02115' }]) assert.equal(M.ilkBolum(M.panoOku(bozuk)), 1, 'bozuk kayıt boş pano sayılır');
}

// ---------------------------------------------------------------- 4. Serbest (gerçek modül, sahte ekran)
const KAYIT = 'emojiyapici_save', ILERLEME = 'oyun_bahcesi_progress';
/* sahteHub yalnız js/games/<slug>.js'i yükler: motor, çizim ve ekran tek dosyada birleştirilip oradan okutulur */
const gecici = fs.mkdtempSync(path.join(os.tmpdir(), 'ey-'));
process.on('exit', () => { try { fs.unlinkSync(path.join(gecici, 'js/games/emoji-yapici.js')); fs.rmdirSync(path.join(gecici, 'js/games')); fs.rmdirSync(path.join(gecici, 'js')); fs.rmdirSync(gecici); } catch { /* geçici klasör */ } });
fs.mkdirSync(path.join(gecici, 'js/games'), { recursive: true });
fs.writeFileSync(path.join(gecici, 'js/games/emoji-yapici.js'), ['motor', 'cizim', ''].map((a) => fs.readFileSync(path.join(DEPO, `js/games/emoji-yapici${a && '-' + a}.js`), 'utf8')).join('\n;\n').replaceAll("typeof self !== 'undefined' ? self : this", 'window'));
const yeniHub = (ayar) => { process.env.KOK = gecici; try { return sahteHub('emoji-yapici', 'EmojiYapici', ayar); } finally { delete process.env.KOK; } };

const yuz = (n) => ({ shape: n % 6, color: n % 16, brow: n % 7, eyes: n % 11, mouth: (n * 3) % 11, accessory: Math.floor(n / 6) % 11 });
const DOLU_PANO = (() => { const P = M.panoOku(null); for (let no = 1; no <= 6; no++) M.bolumKur(no, no).forEach((s) => M.panoIsle(P, no, no, M.ornekYuz(s), 2)); return M.panoYaz(P); })();
const ilerleme = (pano, games = {}) => JSON.stringify({ version: 1, games, totalStars: 0, settings: { soundEnabled: true, ...(pano ? { emojiPano: pano } : {}) } });
/** Panosu dolu çocuk doğrudan Serbest'e girer: oyunun sonu (onComplete) oradadır */
const kur = (yuzler, rnd, pano = DOLU_PANO) => yeniHub({ rnd, depo: { [ILERLEME]: ilerleme(pano), ...(yuzler ? { [KAYIT]: JSON.stringify(yuzler) } : {}) } });
const kayit = (h) => JSON.parse(h.depo[KAYIT] || '[]');
const dugme = (h, yazi) => h.alan().querySelectorAll('.ey-btn').find((b) => b.textContent.includes(yazi));
const ekle = (h) => h.tikla(dugme(h, 'Ekle'));
const surpriz = (h) => h.tikla(dugme(h, 'Sürpriz'));
const sekme = (h, ad) => h.tikla(h.alan().querySelectorAll('.ey-tab').find((t) => t.textContent === ad));
const secenek = (h, i) => { const s = h.alan().querySelectorAll('.ey-option'); h.tikla(s[i % s.length]); };
/** Kutudaki yüze dokun, çıkan "Sil"e bas */
const sil = (h, i) => { h.tikla(h.alan().querySelectorAll('.ey-coll-item')[i]); h.tikla(h.alan().querySelector('.ey-coll-del')); };
/** Çocuğun yaptığı yüz: verilen sekmelerin her birinden bir parça seçer */
const yap = (h, n, sekmeler = ['Göz', 'Ağız', 'Aksesuar']) => { sekmeler.forEach((s, i) => { sekme(h, s); secenek(h, n + i); }); ekle(h); };
const yonerge = (h) => h.alan().querySelector('.game-instruction').textContent;
const IKI_DOKUNUS = 700;         // ms: bundan hızlı ikinci basış çift dokunuştur
const yazilan = (h) => h.say.yazilan.filter(([b]) => b === M.SERBEST).map(([, y]) => y);

{   // Hiçbir şeye dokunmadan aynı yüzü eklemek: bir kez saklanır, sayılmaz, neden olmadığı söylenir
    const h = kur().oyna();
    for (let i = 0; i < 10; i++) { ekle(h); h.ilerle(IKI_DOKUNUS); }
    assert.equal(kayit(h).length, 1, 'aynı yüz bir kez saklandı');
    assert.deepEqual(yazilan(h), [], 'aynı yüzle oyun bitmez');
    assert.match(h.say.tostlar.at(-1), /koleksiyonunda var/);
    assert.match(yonerge(h), /\(1\/4\)/);
    sil(h, 0);                                                   // silip yeniden eklemek de yeni yüz değildir
    for (let i = 0; i < 6; i++) { ekle(h); sil(h, 0); }
    assert.deepEqual(yazilan(h), []);
    assert.ok(h.say.tostlar.some((t) => /daha önce yapmıştın/.test(t)), 'neden sayılmadığı söylenir');
    assert.match(yonerge(h), /\(1\/4\)/);
}

{   // Hızlı çift dokunuş: yüz bir kez eklenir, "koleksiyonunda var" denmez; biraz sonra gelen basış ise açıklanır
    const h = kur().oyna(), say = () => h.say.tostlar.filter((t) => /koleksiyonunda var/.test(t)).length;
    ekle(h); h.ilerle(250); ekle(h);
    assert.equal(kayit(h).length, 1);
    assert.equal(say(), 0, 'çift dokunuş sessiz geçer');
    assert.match(h.say.tostlar.at(-1), /^Yüzün eklendi/);
    h.ilerle(IKI_DOKUNUS); ekle(h);
    assert.equal(say(), 1);
}

{   // Kural ve sayı baştan yazar; sayı her yeni yüzde artar, iki girişe bölünen yüzler neden bitirmediğini gösterir
    const h = kur().oyna();
    assert.match(yonerge(h), /4 yeni yüz.*\(0\/4\).*3 parça/);
    for (let i = 0; i < 2; i++) { yap(h, i); assert.match(yonerge(h), new RegExp(`\\(${i + 1}/4\\)`)); assert.match(h.say.tostlar.at(-1), new RegExp(`${i + 1}/4`), 'aşağı kaymış ekranda da görünsün'); }
    h.cik(); h.oyna();
    assert.equal(h.alan().querySelectorAll('.ey-coll-item').length, 2);
    assert.match(yonerge(h), /\(0\/4\)/);
    for (let i = 2; i < 6; i++) { assert.deepEqual(yazilan(h), []); yap(h, i); }
    assert.match(yonerge(h), /\(4\/4\)/);
    assert.deepEqual(yazilan(h), [3]);
}

{   // Emek veren çocuk: 4 farklı yüz → 3 yıldız, bir kez; sonraki girişte yine
    const h = kur().oyna();
    for (let i = 0; i < 3; i++) yap(h, i);
    assert.deepEqual(yazilan(h), [], '3 yüz yetmez');
    yap(h, 3);
    assert.deepEqual(yazilan(h), [3], '4. farklı yüzde, beklemeden');
    yap(h, 4); yap(h, 5);
    h.ilerle(3000);
    assert.deepEqual(yazilan(h), [3], 'bir kez yazılır');
    assert.equal(h.say.pencere, 1, 'pano dolu: oyun bitti penceresi');
    assert.equal(h.say.konfeti, 1, 'kutlamayı yalnız motor çalar');
    assert.equal(kayit(h).length, 6);
    h.oyna();                                                    // "Tekrar Oyna"
    for (let i = 6; i < 10; i++) yap(h, i);
    assert.deepEqual(yazilan(h), [3, 3], 'ikinci girişte de biter');
    assert.equal(kayit(h).length, 10, 'eski yüzler durur');
}

{   // Eski kayıt: 4 yüzü (ikisi aynı) olan çocuk da oyunu bitirebilir; eski yüzler olduğu gibi okunur, sayıya girmez
    const eski = [yuz(1), yuz(1), yuz(2), yuz(3)], h = kur(eski).oyna();
    assert.equal(h.alan().querySelectorAll('.ey-coll-item').length, 4);
    for (let i = 0; i < 3; i++) yap(h, i, ['Göz', 'Ağız', 'Kaş']);
    assert.deepEqual(yazilan(h), []);
    yap(h, 3, ['Göz', 'Ağız', 'Kaş']);
    assert.deepEqual(yazilan(h), [3]);
    assert.deepEqual(kayit(h).slice(0, 4), eski);
}

{   // Dolu koleksiyon: 25. yüz hiçbir şeyi silmez, çocuğa söylenir; bir yer açılınca eklenir
    const dolu = Array.from({ length: 24 }, (_, i) => yuz(i + 1)), h = kur(dolu).oyna();
    yap(h, 5, ['Göz', 'Kaş', 'Yüz']);
    assert.deepEqual(kayit(h), dolu, '24 yüz olduğu gibi duruyor');
    assert.match(h.say.tostlar.at(-1), /24 yüz.*sil/);
    sil(h, 7);
    ekle(h);
    assert.equal(kayit(h).length, 24);
    assert.deepEqual(kayit(h)[0], dolu[0], 'ilk yüz hâlâ yerinde');
    assert.notDeepEqual(kayit(h)[23], dolu[23], 'yeni yüz sona eklendi');
}

{   // Yıldız: yarı yarıya emek 2, hep Sürpriz 1
    const h = kur(null, tohumlu(3)).oyna();
    yap(h, 0); yap(h, 1); surpriz(h); ekle(h); surpriz(h); ekle(h);
    assert.deepEqual(yazilan(h), [2]);
    h.oyna();
    for (let i = 0; i < 4; i++) { surpriz(h); ekle(h); }
    assert.deepEqual(yazilan(h), [2, 1], 'yalnız Sürpriz ile 1 yıldız');
    assert.equal(h.yildiz(M.SERBEST), 2, 'kayıtlı yıldız düşmez');
}

{   // Aynı karakterin dört duygusu: ilk yüzün beş parçasını da çocuk seçer, sonra yalnız göz ve ağzı değiştirir → 3 yıldız
    const h = kur().oyna();
    yap(h, 1, ['Yüz', 'Kaş', 'Göz', 'Ağız', 'Aksesuar']);
    for (let i = 5; i < 8; i++) yap(h, i, ['Göz', 'Ağız']);
    assert.deepEqual(yazilan(h), [3], 'seçtiği parçalar sonraki yüzde de onundur');
    h.oyna();                                                    // Sürpriz ve Sıfırla ise o parçaları siler
    yap(h, 1, ['Yüz', 'Kaş', 'Göz']);
    for (let i = 5; i < 8; i++) { h.tikla(dugme(h, 'Sıfırla')); yap(h, i, ['Göz', 'Ağız']); }
    assert.deepEqual(yazilan(h), [3, 1]);
}

{   // İlk yüzde iki parça seçen çocuk: bildirim ne eksik kaldığını söyler, tutulmayacak söz vermez; sonuç 2 yıldız
    const h = kur().oyna();
    yap(h, 0, ['Göz', 'Ağız']);
    assert.match(h.say.tostlar.at(-1), /1\/4.*en az 3 parça/);
    for (let i = 1; i < 4; i++) yap(h, i, ['Göz', 'Ağız', 'Aksesuar', 'Kaş']);
    assert.deepEqual(yazilan(h), [2]);
    assert.equal(h.say.tostlar.filter((t) => /yıldız/i.test(t)).length, 0, 'yıldız vaadi yok: ' + h.say.tostlar.join(' | '));
}

{   // Pano dolmadan Serbest'i bitiren: yıldız yazılır, pencere açılmaz, yeni tur başlar
    const h = kur(null, undefined, null).oyna();
    h.tikla(h.alan().querySelectorAll('.ey-mod').find((b) => b.textContent.includes('Serbest')));
    for (let i = 0; i < 4; i++) yap(h, i);
    h.ilerle(4000);
    assert.deepEqual(yazilan(h), [3]);
    assert.equal(h.say.pencere || 0, 0);
    assert.match(yonerge(h), /\(0\/4\)/);
    for (let i = 4; i < 8; i++) yap(h, i);
    assert.deepEqual(yazilan(h), [3, 3], 'aynı girişte yeniden biter');
}

{   // Geri al: parça, Sürpriz, Sıfırla ve silme; düzeltilen yüz yerinde değişir ve sayılmaz; iki takı birlikte
    const S = M.serbestKur([yuz(1), yuz(2), yuz(3)]), r = tohumlu(5), ilk = { ...S.yuz };
    S.sec('mouth', 2); S.surpriz(r); S.sifirla();
    for (const beklenen of ['yuz', 'yuz', 'yuz', '']) assert.equal(S.geriAl(), beklenen);
    assert.deepEqual(S.yuz, ilk);
    S.sil(1); assert.equal(S.koleksiyon.length, 2); assert.equal(S.geriAl(), 'sil'); assert.deepEqual(S.koleksiyon, [yuz(1), yuz(2), yuz(3)], 'silinen yüz yerine döner');
    S.duzeltAc(1); S.sec('eyes', 4); assert.equal(S.ekle(0).tur, 'duzeldi');
    assert.equal(S.koleksiyon.length, 3); assert.equal(S.koleksiyon[1].eyes, 4); assert.equal(S.yeni, 0, 'düzeltilen sayılmaz');
    S.sifirla(); S.sec('accessory', 3); assert.deepEqual([S.yuz.accessory, S.yuz.bas], [3, undefined], 'tek takı eski alanda: eski sürüm de görür');
    S.sec('accessory', 1); assert.deepEqual([S.yuz.accessory, S.yuz.bas], [1, 3], 'gözlük ve şapka birlikte');
    S.sec('accessory', 4); assert.deepEqual([S.yuz.accessory, S.yuz.bas], [1, 4], 'iki baş takısı olmaz');
    S.sec('accessory', 1); assert.deepEqual([S.yuz.accessory, S.yuz.bas], [4, undefined], 'yeniden basınca çıkar');
    S.sec('accessory', 0); assert.equal(S.yuz.accessory, 0);
    assert.deepEqual(M.yuzAl({ ...yuz(1), bas: 99 }), yuz(1), 'bozuk ek alan yüzü attırmaz');
}

{   // Rastgele basan: bütün düğmelere gelişigüzel basar, 3 yıldız alamaz
    const rnd = tohumlu(21), N = 200, sayi = { 1: 0, 2: 0, 3: 0 };
    for (let i = 0; i < N; i++) {
        const h = kur(null, rnd).oyna();
        const kap = () => h.alan().querySelectorAll('button').filter((b) => !b.disabled && !b.closest('.ey-modlar') && !b.closest('.ey-pano') && !b.closest('.ey-siparis'));   // yalnız Serbest'in düğmeleri
        for (let g = 0; g < 4000 && !yazilan(h).length; g++) { const d = kap(); h.tikla(d[Math.floor(rnd() * d.length)]); }
        sayi[yazilan(h)[0]]++;
    }
    assert.ok(sayi[3] <= N * 0.01, 'rastgele basan 3 yıldız: ' + JSON.stringify(sayi));
    console.log(`Serbest: 4 farklı yüz her girişte bitirir, 24 yüz korunur; rastgele basan ${N} oyunda yıldız ${JSON.stringify(sayi)}`);
}

// ---------------------------------------------------------------- 5. siparişler gerçek modülde: kayıt anında, bir kez, kaldığı yerden
const dik = (h) => h.tikla(h.alan().querySelector('.ey-dik'));
const SEKME = { brow: 'Kaş', eyes: 'Göz', mouth: 'Ağız', accessory: 'Yanak' };
const panosu = (h) => M.panoOku(JSON.parse(h.depo[ILERLEME]).settings.emojiPano);
/** Ekrandaki siparişi örnek yüze göre diker (bölüm ve tohum panodan ya da ekrandan bilinir) */
function siparisDik(h) {
    const kok = h.alan().querySelector('.ey-kap'), s = M.bolumKur(Number(kok.dataset.bolum), parseInt(kok.dataset.tohum, 36))[Number(kok.dataset.sira)], o = M.ornekYuz(s);
    for (const k of s.sekmeler) {
        h.tikla(h.alan().querySelectorAll('.ey-sekme').find((t) => t.textContent === SEKME[k]));
        h.tikla(h.alan().querySelector(`[data-parca="${k}-${o[k]}"]`));
    }
    dik(h);
}
{
    const h = kur(null, tohumlu(9), null).oyna();
    assert.equal(h.GameEngine.getCurrentLevel(), 1);
    const kok = () => h.alan().querySelector('.ey-kap'), soz = () => h.alan().querySelector('.ey-metin').textContent;
    for (let i = 0; i < 3; i++) {
        siparisDik(h); assert.equal(panosu(h)[1].suren.yuz.length, i + 1, 'dikildiği an yazılır');
        if (i > 1) continue;
        const neden = soz();
        assert.match(neden, /^.+: .+, .+\.$/);
        h.ilerle(100); dik(h); h.ilerle(300); dik(h);            // çift dokunuş "Sıradaki"ye gelir: kutlama ve neden cümlesi atlanmaz
        h.ilerle(5500);
        assert.deepEqual([kok().dataset.sira, soz()], [String(i), neden], 'ses yokken neden cümlesi en az 6 sn durur');
        h.ilerle(3500);
        assert.equal(kok().dataset.sira, String(i + 1), 'sonra sıradaki sipariş kendiliğinden gelir');
    }
    h.cik(); h.oyna();                                           // 3. siparişin hemen ardından çıktı
    assert.equal(kok().dataset.sira, '3', 'kaldığı siparişten sürer');
    siparisDik(h); h.ilerle(800); dik(h);
    assert.equal(kok().dataset.sira, '4', '"Sıradaki" erken geçirir');
    siparisDik(h);
    assert.deepEqual(h.say.yazilan, [[1, 3]], 'yıldız 5. siparişte, gösteriden önce');
    assert.equal(panosu(h)[1].biten.length, 5);
    h.cik(); h.ilerle(5000);
    assert.deepEqual(h.say.yazilan, [[1, 3]], 'erken çıkan yitirmez, iki kez de yazılmaz');
    h.oyna();
    assert.equal(h.GameEngine.getCurrentLevel(), 2, 'ilk dolmamış cepten sürer');
    for (let i = 0; i < 5; i++) { siparisDik(h); h.ilerle(9000); }
    assert.equal(h.GameEngine.getCurrentLevel(), 3, 'sıradaki bölüm kendiliğinden');
    assert.equal(h.say.pencere || 0, 0, 'bölüm arasında pencere yok');
}
{   // Bütün oyun baştan sona: altı cep dolar, Serbest açılır, orada biter
    const h = kur(null, tohumlu(4), null).oyna();
    for (let no = 1; no <= 6; no++) { assert.equal(h.GameEngine.getCurrentLevel(), no); for (let i = 0; i < 5; i++) { siparisDik(h); h.ilerle(9000); } assert.equal(h.yildiz(no), 3); }
    assert.equal(h.GameEngine.getCurrentLevel(), 7);
    for (let i = 0; i < 4; i++) yap(h, i);
    h.ilerle(1000);
    assert.equal(h.say.pencere, 1); assert.equal(h.yildiz(7), 3);
}
{   // Yıldızı olan ama panosu boş (eski) oyuncu 1. bölümden ve öğretmeden başlar; eski yıldızı durur
    const h = yeniHub({ depo: { [ILERLEME]: ilerleme(null, { 'emoji-yapici': { levels: { 1: { stars: 3 } }, totalStars: 3 } }) } }).oyna();
    assert.equal(h.GameEngine.getCurrentLevel(), 1); assert.equal(h.yildiz(1), 3);
    for (let i = 0; i < 3; i++) dik(h);                          // öğretmeyi atlayıp boş "Dik"e basmak bir şey bozmaz
}

// ---------------------------------------------------------------- 6. yeni kayıt eski sürümle açılır, alan yitmez
if (process.env.ESKI) {
    const S = M.serbestKur([]), r = tohumlu(8);
    for (let i = 0; i < 24; i++) { S.surpriz(r); if (i % 2) { S.sec('accessory', 0); S.sec('accessory', M.BAS[i % 3]); S.sec('accessory', 1 + (i % 2)); } S.ekle(i * 1000); }
    assert.equal(S.koleksiyon.length, 24); assert.ok(S.koleksiyon.some((y) => y.bas));
    process.env.KOK = process.env.ESKI;
    const h = sahteHub('emoji-yapici', 'EmojiYapici', { depo: { [KAYIT]: JSON.stringify(S.koleksiyon) } }).oyna();
    delete process.env.KOK;
    const once = h.depo[KAYIT];
    h.tikla(h.alan().querySelectorAll('.ey-coll-del')[23]); ekle(h);
    assert.deepEqual(kayit(h).slice(0, 23), JSON.parse(once).slice(0, 23), 'eski sürüm yeni alanı yitirmez');
    console.log('Eski sürüm 24 yeni yüzü açıp kaydetti: alan yitmedi');
}
console.log('Tamam');
