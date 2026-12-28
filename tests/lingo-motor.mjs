/* ============================================
   Lingo (Büyüyen Tırtıl) — kural ve kayıt testi (Node; tarayıcı gerekmez, birkaç saniye): node tests/lingo-motor.mjs
   --------------------------------------------
     • kusursuz 540 puan 3 yıldız; takımlar kusursuz oynarsa 260-260, sıra A B B A A B B A, iki takıma 26 harf
     • rastgele basan 1000 seride 1 yıldızı geçmez, takılmaz (kelime denetimi her tahmini geri çevirse de)
     • her hamleden sonra kapat-aç: kelime, tahminler, puan ve jeton aynı; hiçbir şey iki kez yazılmaz
     • eski kayıt okunur, yıldızı yalnız ilk açılışta verilir; yeni yıldız seri bittiği anda
     • açık harfler, üç yanlışta açılan harf, geçersiz kelime, süre, pes
     • yazma biçimleri: yalnız eksikleri, baştan sona, ilk harften sonrasını… yazan ve silip yeniden yazan çocuk (gerçek bankanın bütün kelime ve açık harf düzenleri)
     • gerçek bankada her uzunlukta yeter kelime var, art arda yinelenmez
   ============================================ */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const gerek = createRequire(import.meta.url), M = gerek('../games/lingo/js/motor.js'), { degerlendir } = gerek('../js/harf-ipucu.js');

let hata = 0, gecen = 0;
const dene = (ad, is) => { try { const not = is(); gecen++; console.log(`  tamam  ${ad}${not ? '  (' + not + ')' : ''}`); } catch (e) { hata++; console.log(`  DÜŞTÜ  ${ad}\n         ${String(e.message).split('\n').slice(0, 8).join('\n         ')}`); } };
const tohumlu = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const ABC = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'], kopya = (v) => JSON.parse(JSON.stringify(v));

// Kurallar uydurma bir bankayla denenir (harf başına 12 kelime): gerçek banka değişince bu testler oynamasın
const r0 = tohumlu(5), UYDURMA = [];
for (let n = 2; n <= 10; n++) for (let i = 0; i < 12; i++) { const w = Array.from({ length: n }, () => ABC[Math.floor(r0() * 29)]).join(''); UYDURMA.push({ s: w, duz: w, konu: 'Deneme', ipucu: 'İpucu', anlam: 'Anlam', cumle: 'Cümle' }); }
const banka = (gecerli = () => null, ek = []) => ({ liste: ({ harf }) => [...ek, ...UYDURMA].filter((k) => [...k.duz].length === harf), bul: (w) => [...ek, ...UYDURMA].find((k) => k.duz === w) || null, gecerliMi: gecerli });

/** Oyun + kaydı: kapat() aynı kayıttan yeni oyun açar (kopya: bellekte kalan bir şeye yaslanmasın) */
function oyun(o = {}) {
    const g = { used: o.used || {}, stats: o.stats || {}, jeton: [], yildiz: [], statsYazma: 0, usedYazma: 0, b: o.b || banka(), kopru: o.kopru !== false };
    g.ac = () => {
        g.m = M.kur({ banka: g.b, degerlendir, rnd: o.rnd || tohumlu(o.tohum || 7), kullanilan: kopya(g.used), stats: kopya(g.stats), yaz: {
            used: (v) => { g.used = kopya(v); g.usedYazma++; }, stats: (v) => { g.stats = kopya(v); g.statsYazma++; }, jeton: (p) => g.jeton.push(p), yildiz: (n) => { if (g.kopru) g.yildiz.push(n); return g.kopru; } } });
        g.nasil = g.m.basla();
        return g;
    };
    return g.ac();
}
const eksik = (m) => m.bos.map((i) => m.harfler[i]).join('');
const yanlis = (m) => m.bos.map((i) => (m.harfler[i] === 'J' ? 'V' : 'J')).join('');
const bilHepsi = (g) => { let n = 0; for (;;) { const r = g.m.tahmin(eksik(g.m)); n++; if (r.son) return n; g.m.ileri(); } };

dene('Kusursuz seri: 9 kelime, 540 puan, 3 yıldız, 5 jeton; yıldız ve rekor bittiği anda bir kez', () => {
    for (const tohum of [1, 2, 3]) {
        const g = oyun({ tohum }); assert.equal(bilHepsi(g), 9);
        const o = g.m.ozet(); assert.deepEqual([o.toplam, o.yildiz, o.bulunan, o.bolum, o.rekor], [540, 3, 9, 9, true]);
        assert.deepEqual(g.stats, { best: 540, episodes: 1 }); assert.deepEqual(g.yildiz, [3]); assert.deepEqual(g.jeton, [100, 100, 100, 100, 100]);
    }
});
dene('Puan: her hak harf x 2 eksiltir; yıldız eşikleri 270 ve 432', () => {
    for (let hak = 1; hak <= 5; hak++) { const g = oyun(); for (let i = 1; i < hak; i++) assert.equal(g.m.tahmin(yanlis(g.m)).bitti, null); assert.equal(g.m.tahmin(eksik(g.m)).kazanc, (6 - hak) * 2 * 2); }
    assert.deepEqual([0, 269, 270, 431, 432, 540].map(M.yildizSay), [1, 1, 2, 2, 3, 3]);
});
dene('Açık harfler: 2-6 harfte 1, 7-8\'de 1 ve 5, 9-10\'da 1, 4 ve 7; üç yanlıştan sonra biri açılır, tek boş kalmışsa açılmaz', () => {
    const g = oyun(), acik = [], sonra = [];
    for (;;) {
        acik.push(g.m.acik.map((h, i) => (h ? i + 1 : 0)).filter(Boolean).join(' '));
        let r; for (let i = 0; i < 3; i++) { r = g.m.tahmin(yanlis(g.m)); assert.equal(r.acilan >= 0, i === 2 && g.m.boy > 2, `${g.m.boy} harf, ${i + 1}. yanlış`); }
        sonra.push(g.m.bos.length); assert.ok(g.m.bos.length >= 1);
        if (g.m.tahmin(eksik(g.m)).son) break; g.m.ileri();
    }
    assert.deepEqual(acik, ['1', '1', '1', '1', '1', '1 5', '1 5', '1 4 7', '1 4 7']); assert.deepEqual(sonra, [1, 1, 2, 3, 4, 4, 5, 5, 6]);
});
dene('İki takım: sıra A B B A A B B A, 3-10 harf, iki takıma 26 harf; ikisi de kusursuzsa 260 - 260, yıldız ve rekor yazılmaz', () => {
    const g = oyun(); g.m.yeniSeri('team'); const sira = [], harf = [0, 0];
    for (;;) { sira.push(g.m.sira); harf[g.m.sira] += g.m.boy; if (g.m.tahmin(eksik(g.m)).son) break; g.m.ileri(); }
    assert.deepEqual(sira, [0, 1, 1, 0, 0, 1, 1, 0]); assert.deepEqual(harf, [26, 26]); assert.deepEqual(g.m.ozet().puan, [260, 260]);
    assert.deepEqual(g.yildiz, []); assert.deepEqual(g.stats, { best: 0, episodes: 1 }); assert.equal(g.jeton.length, 5, 'iki takımın toplamı 520');
});
dene('Takımda bilemeyenin ve pes edenin rakibi tek hak alır; açılan harf yoksa hediye denmez; sonraki sıra bozulmaz', () => {
    for (const yol of ['yanlis', 'pes', 'sure']) {
        const g = oyun(); g.m.yeniSeri('team'); let r;
        if (yol === 'pes') r = g.m.pes(); else for (let i = 0; i < 5; i++) r = yol === 'sure' ? g.m.sureDoldu() : g.m.tahmin(yanlis(g.m));
        assert.deepEqual([r.calma, g.m.sira, g.m.bitti], [true, 1, null], yol); assert.equal(r.acilan >= 0, yol === 'pes', 'iki boştan biri açılır, tek boş kalmışsa açılmaz');
        const k = g.m.tahmin(eksik(g.m)); assert.equal(k.kazanc, 6); assert.deepEqual(g.m.puan, [0, 6]);
        g.m.ileri(); assert.deepEqual([g.m.sira, g.m.boy, g.m.calma], [1, 4, false]);
        g.m.pes(); assert.equal(g.m.sira, 0); const s = g.m.pes(); assert.deepEqual([s.bitti, s.kazanc], ['no', 0], 'rakip de pes ederse kelime biter');
    }
});
dene('Kelime denetimi: geçersiz tahminde hak gitmez, aynı hakta üçüncüsü sayılır; bilinmiyorsa (null) her tahmin sayılır', () => {
    const g = oyun({ b: banka(() => false) }); assert.equal(g.m.tahmin(yanlis(g.m)).tur, 'gecersiz'); assert.equal(g.m.tahmin(yanlis(g.m)).tur, 'gecersiz'); assert.equal(g.m.gecmis.length, 0);
    g.ac(); const r = g.m.tahmin(yanlis(g.m)); assert.equal(r.tur, 'tahmin', 'kapat-aç sayacı sıfırlamaz'); assert.equal(g.m.gecmis.length, 1);
    assert.equal(g.m.tahmin(yanlis(g.m)).tur, 'gecersiz'); assert.equal(g.m.tahmin(eksik(g.m)).bitti, 'ok', 'gizli kelime listede olmasa da kabul');
    assert.equal(oyun().m.tahmin('').tur, 'eksik'); assert.equal(oyun().m.tahmin(yanlis(oyun().m)).tur, 'tahmin');
});
dene('Yazma: yalnız boşları dolduran da kelimeyi baştan yazan da aynı kelimeyi yazar (DİKKAT); silme açık harfe dokunmaz', () => {
    const k = { s: 'DİKKAT', duz: 'DİKKAT', konu: 'Okul', ipucu: 'x', anlam: '', cumle: '' }, b = { ...banka(), liste: ({ harf }) => (harf === 6 ? [k] : UYDURMA.filter((x) => x.duz.length === harf)), bul: (w) => (w === 'DİKKAT' ? k : UYDURMA.find((x) => x.duz === w) || null) };
    const alti = () => { const g = oyun({ b }); while (g.m.boy < 6) { g.m.tahmin(eksik(g.m)); g.m.ileri(); } return g.m; };
    const yazdir = (m, w) => [...w].map((h) => m.harfYaz(h)).map((r) => (!r ? '-' : r.atla === undefined ? r.i : '.')).join('');
    let m = alti(); assert.equal(yazdir(m, 'İKKAT'), '12345'); assert.equal(m.tahmin().bitti, 'ok');
    m = alti(); assert.equal(yazdir(m, 'DİKKAT'), '.12345'); assert.equal(m.harfYaz('A'), null, 'dolu'); assert.equal(m.tahmin().bitti, 'ok');
    m = alti(); m.tahmin('İKZZZ'); assert.deepEqual(m.bos, [3, 4, 5]); assert.equal(yazdir(m, 'KAT'), '345', 'ikinci K açık K\'yi "geçmiş" sayılmaz'); assert.equal(m.tahmin().bitti, 'ok');
    m = alti(); m.tahmin('İKZZZ'); assert.equal(yazdir(m, 'DİKKAT'), '...345'); assert.equal(m.tahmin().bitti, 'ok');
    m = alti(); m.tahmin('JJJAT'); assert.deepEqual(m.bos, [1, 2, 3]); assert.equal(yazdir(m, 'DİKKAT'), '.123..'); m.sil(); m.sil(); m.sil(); assert.equal(m.sil(), -1); assert.equal(m.acik.filter(Boolean).join(''), 'DAT');
});
dene('Çift harf: KAPAK gizliyken KAKAO: ikinci A yerinde, ikinci K başka yerde sayılır', () => { assert.deepEqual(degerlendir('KAKAO', 'KAPAK'), ['yerinde', 'yerinde', 'baska', 'yerinde', 'yok']); assert.deepEqual(degerlendir('AABB', 'ACCC'), ['yerinde', 'yok', 'yok', 'yok']); });
dene('Süre: boyla 20, 30, 40 sn; dolunca bir hak gider, beşincide kelime gösterilir', () => {
    assert.deepEqual([2, 6, 7, 8, 9, 10].map(M.sureSn), [20, 20, 30, 30, 40, 40]);
    const g = oyun(); for (let i = 0; i < 4; i++) assert.equal(g.m.sureDoldu().bitti, null); assert.equal(g.m.sureDoldu().bitti, 'no'); assert.equal(g.m.sureDoldu(), null, 'bitmiş turda süre işlemez'); assert.equal(g.m.pes(), null); assert.equal(g.m.tahmin('AAAA'), null);
});

dene('Rastgele basan: 1000 seri biter, hepsi 1 yıldız, en çok 60 puan dolayı (kelime denetimi açık, kapalı ve hep "hayır")', () => {
    let en = 0, seri = 0, ucYildiz = 0;
    for (const gecerli of [() => null, () => false, () => true]) for (let t = 0; t < 334; t++) {
        const rnd = tohumlu(1000 + t), g = oyun({ rnd, b: banka(gecerli) }); let n = 0;
        for (;;) { assert.ok(++n < 400, 'takıldı'); const r = g.m.tahmin(g.m.bos.map(() => ABC[Math.floor(rnd() * 29)]).join('')); if (r.bitti && r.son) break; if (r.bitti) assert.ok(g.m.ileri()); }
        const o = g.m.ozet(); seri++; en = Math.max(en, o.toplam); if (o.yildiz > 1) ucYildiz++; assert.deepEqual(g.yildiz, [1]);
    }
    assert.equal(ucYildiz, 0); assert.ok(en <= 90, 'en çok ' + en); return `${seri} seri, en çok ${en} puan`;
});
dene('Her hamleden sonra kapat-aç: kelime, tahminler, açık harf, puan, sıra ve jeton aynı; hiçbir şey iki kez yazılmaz', () => {
    const resim = (m) => ({ kip: m.kip, k: m.kelime.duz, acik: m.acik, g: m.gecmis, p: [...m.puan], s: m.sonuclar, c: m.calma, a: m.sira, b: m.bolum, o: m.bitti });
    let kapat = 0;
    for (let t = 0; t < 60; t++) {
        const rnd = tohumlu(90 + t), g = oyun({ rnd, b: banka(() => (rnd() < 0.3 ? false : null)) }); if (t % 2) g.m.yeniSeri('team');
        for (;;) {
            const z = rnd(), r = z < 0.45 ? g.m.tahmin(eksik(g.m)) : z < 0.9 ? g.m.tahmin(yanlis(g.m)) : z < 0.95 ? g.m.sureDoldu() : g.m.pes(), once = resim(g.m), jet = g.jeton.length, st = g.statsYazma, y = g.yildiz.length; kapat++;
            g.ac(); assert.deepEqual([g.jeton.length, g.statsYazma, g.yildiz.length], [jet, st, y], 'açılış yeniden yazmaz');
            if (r.bitti && r.son) { assert.equal(g.nasil, 'ozet'); assert.deepEqual(g.m.ozet().puan, once.p); break; }
            assert.equal(g.nasil, 'sur');
            if (r.bitti) { assert.equal(g.m.bolum, once.b + 1, 'biten kelimede sıradaki açılır'); assert.deepEqual(g.m.puan, once.p); assert.deepEqual(g.m.sonuclar, once.s); } else assert.deepEqual(resim(g.m), once);
        }
        assert.equal(g.jeton.length, Math.floor(g.m.ozet().toplam / 100)); assert.equal(g.stats.episodes, 1); assert.equal(g.yildiz.length, t % 2 ? 0 : 1);
        g.m.ozetGoruldu(); g.ac(); assert.equal(g.nasil, 'yeni', 'özet görülünce yeni seri'); assert.equal(g.stats.episodes, 1);
    }
    return kapat + ' kapat-aç';
});
dene('Eski kayıt: rekor, seri sayısı ve gösterilen kelimeler okunur; yıldızı yalnız ilk açılışta ve köprü varsa verilir', () => {
    for (const [st, n] of [[{ best: 480, episodes: 3 }, 3], [{ best: 300, episodes: 0 }, 2], [{ best: 120, episodes: 2 }, 1], [{ best: 120, episodes: 0 }, 0], [{}, 0]]) {
        const g = oyun({ stats: st, used: { 2: [UYDURMA[0].duz], 3: [] } }), L = []; const ver = (x) => { L.push(x); return true; };
        assert.equal(g.m.eskiKayit(() => false), 0, 'köprü yok'); assert.ok(!g.used.yildiz);
        g.ac(); assert.equal(g.m.eskiKayit(ver), n); assert.equal(g.used.yildiz, 1); g.ac(); g.m.eskiKayit(ver); assert.deepEqual(L, [n], JSON.stringify(st));
        assert.equal(g.m.stats.best, st.best || 0); assert.ok(g.used[2].includes(UYDURMA[0].duz)); assert.notEqual(g.m.kelime.duz, UYDURMA[0].duz);
    }
    const g = oyun({ kopru: false, used: { yildiz: 1 } }); bilHepsi(g); assert.ok(!g.used.yildiz, 'kart yazılamadıysa'); g.ac(); let v = 0; g.m.eskiKayit((n) => { v = n; return true; }); assert.equal(v, 3, 'ana sayfadan açılınca verilir');
});
dene('Bozuk kayıt oyunu durdurmaz', () => {
    for (const used of [[], 'x', { 2: 'AY', seri: 5 }, { seri: { v: 1 } }, { seri: { v: 1, m: 'solo', b: 99, s: [] } }, { seri: { v: 1, m: 'solo', b: 0, w: 'YOKBÖYLE', s: [], k: null, h: 7 } }, { seri: { v: 1, m: 'solo', b: 0, w: UYDURMA[0].duz, s: [], k: [0], h: ['AB', 'AB', 'AB', 'AB', 'AB'], o: null } }, { seri: { v: 2, m: 'solo', b: 1, s: [] } }, { seri: { v: 1, m: 'team', b: 0, s: [] } }]) {
        const g = oyun({ used, stats: { best: 'çok', episodes: -4 } }); assert.deepEqual(kopya(g.m.stats), { best: 0, episodes: 0 }); while (g.m.boy > 2) g.m.yeniSeri('solo'); bilHepsi(g); assert.equal(g.stats.episodes, 1);
    }
});
dene('Kelimeler yinelenmez: uzunluğun bütün kelimeleri çıkmadan hiçbiri geri gelmez, sonra da art arda gelmez', () => {
    const rnd = tohumlu(3), g = oyun({ rnd }), gor = [];
    for (let i = 0; i < 30; i++) { gor.push(g.m.kelime.duz); g.m.yeniSeri('solo'); }
    assert.equal(new Set(gor.slice(0, 12)).size, 12); for (let i = 1; i < 30; i++) assert.ok(!gor.slice(Math.max(0, i - 6), i).includes(gor[i]), i + '. seride yinelendi');
});

let gercek = null; try { gercek = gerek('../js/sozcuk-bankasi.js'); } catch { console.log('  (kelime bankası yok, gerçek banka denetimi atlandı)'); }
if (gercek && gercek.liste) dene('Gerçek banka: 2-10 harfin her birinde yeter kelime; ipucu dolu ve kelimeyi söylemiyor; 40 seri takılmadan', () => {
    const sayi = [];
    for (let n = 2; n <= 10; n++) { const L = gercek.liste({ dil: 'tr', harf: n }); sayi.push(L.length); assert.ok(L.length >= 8, `${n} harfli ${L.length} kelime`); for (const k of L) { assert.ok(k.ipucu, k.duz + ' ipucusuz'); assert.equal([...k.duz].length, n); assert.ok([...k.duz].every((h) => ABC.includes(h)), k.duz); } }
    for (let t = 0; t < 40; t++) assert.equal(bilHepsi(oyun({ b: gercek, tohum: t + 1 })), 9);
    return sayi.join(' ');
});

/* Yazma biçimleri: açık harf dururken çocuklar kelimeyi başka başka yazar. İki tur üst üste bir biçim düzelirken öteki bozuldu: kural değişince HEPSİ burada ölçülür.
   W: yazılmak istenen kelime, b: boş boğumlar (soldan sağa). '<' Sil, '<<' hepsini sil, '>e' imleçten sonra yalnız eksikler, '>s' imleçten kelimenin sonuna */
const BICIM = {
    'yalnız eksikler': (W, b) => b.map((i) => W[i]),
    'baştan sona': (W) => W,
    'ilk harf, sonra eksikler': (W, b) => [W[0], ...b.map((i) => W[i])],
    'ilk boştan sona': (W, b) => W.slice(b[0]),
    'ilk harften sonrası': (W) => W.slice(1),
    'baştaki açıklar, sonra eksikler': (W, b) => [...W.slice(0, b[0]), ...b.map((i) => W[i])],
    'ilk harf, sonra ilk boştan sona': (W, b) => [W[0], ...W.slice(b[0])],
    'ilk harf, sonra baştan sona': (W) => [W[0], ...W],
    'ortada bir açık harfe basıp ötekileri geçen': (W, b) => { let n = 0; return W.filter((_, i) => b.includes(i) || i < b[0] || !n++); },
};
const ANA = Object.keys(BICIM).slice(0, 5);
for (const [n, ad] of ANA.entries()) {
    BICIM[`${ad}; araya yanlış harf girer, siler, imleçten sürdürür`] = (W, b) => { const T = BICIM[ad](W, b), p = Math.floor(T.length / 2); return [...T.slice(0, p), '?', '<', n === 0 || n === 2 ? '>e' : '>s']; };
    BICIM[`${ad}; sonu yanlış, hepsini siler, başka biçimde yeniden yazar`] = (W, b) => [...BICIM[ad](W, b).slice(0, -1), '?', '<<', ...BICIM[ANA[(n + 1) % 5]](W, b)];
}
BICIM['baştan sona; son iki boğumu siler, yeniden yazar'] = (W, b) => [...W, '<', '<', '>e'];
const yarim = (w, k) => ({ yildiz: 1, seri: { v: 1, m: 'solo', b: w.length - 2, w: w.join(''), k, h: [], p: [0, 0], s: Array.from({ length: w.length - 2 }, () => ({ w: 'AY', r: 0, t: 0 })), r: 0, c: 0, a: 0, j: 0, x: 0, o: null } });
/** Kelimeyi verilen biçimde yazar → boş boğumlarda görünenler. '?' kabul edilmediyse (boğumlar dolu) Sil'e de basılmaz: çocuk ekrana bakar */
function yazdir(m, W, bicim) {
    const b = m.bos; let girdi = true; m.yazBosalt();
    const bas = (h) => {
        if (h === '<') { if (girdi) m.sil(); } else if (h === '<<') { while (m.sil() >= 0); } else if (h[0] === '>') { if (m.yazilan.length < b.length) (h === '>e' ? b.slice(m.yazilan.length).map((i) => W[i]) : W.slice(b[m.yazilan.length])).forEach(bas); }
        else girdi = !!m.harfYaz(h === '?' ? 'J' : h);
    };
    BICIM[bicim](W, b).forEach(bas);
    return m.yazilan.join('');
}
if (gercek && gercek.liste) dene('Yazma biçimleri: gerçek bankanın her kelimesi, olabilecek her açık harfiyle, her biçimde boğumlara doğru oturur', () => {
    let durum = 0; const kusur = {};
    for (const k of gercek.liste({ dil: 'tr' })) {
        const G = [...k.duz], n = G.length;
        for (let x = 1; x < 2 ** n - 1; x += 2) {          // ilk harf hep açık
            const m = oyun({ b: gercek, used: yarim(G, G.map((_, i) => i).filter((i) => (x >> i) & 1)) }).m, w = eksik(m); durum++;
            for (const ad of Object.keys(BICIM).slice(0, durum % 4 ? 9 : undefined)) {      // silip yeniden yazanlar düzenlerin dörtte birinde: test kısa kalsın
                const y = yazdir(m, G, ad); if (y !== w) (kusur[ad] = kusur[ad] || []).push(`${m.acik.map((h) => h || '_').join('')} ${k.duz}: ${y}`);
            }
        }
    }
    assert.deepEqual(Object.entries(kusur).map(([ad, L]) => `${ad}: ${L.length} (${L.slice(0, 3).join(', ')})`), []);
    return `${durum} durum x ${Object.keys(BICIM).length} biçim`;
});
if (gercek && gercek.liste) dene('Yanlış kelime de istendiği gibi yazılır: en çok %1 kayar; eksik görünen Gir\'de yerine oturur, hak gitmez', () => {
    const kayan = {}; let deneme = 0;
    for (let n = 3; n <= 10; n++) {
        const L = gercek.liste({ dil: 'tr', harf: n }).map((k) => [...k.duz]);
        for (const G of L) for (const T of L) {
            const ortak = G.map((_, i) => i).filter((i) => G[i] === T[i]); if (!ortak.includes(0) || ortak.length === n) continue;
            const m = oyun({ b: gercek, used: yarim(G, ortak) }).m, w = m.bos.map((i) => T[i]).join(''); deneme++;
            for (const ad of Object.keys(BICIM).slice(0, 9)) {
                let y = yazdir(m, T, ad); if (y.length < w.length) { assert.equal(m.tahmin().tur, 'dizildi', `${ad}: ${G.join('')} iken ${T.join('')}`); assert.equal(m.gecmis.length, 0); y = m.yazilan.join(''); }
                if (y !== w) (kayan[ad] = kayan[ad] || []).push(`${m.acik.map((h) => h || '_').join('')} ${T.join('')}: ${y}`);
            }
        }
    }
    for (const [ad, L] of Object.entries(kayan)) assert.ok(L.length <= deneme * 0.01, `${ad}: ${L.length}/${deneme} (${L.slice(0, 4).join(', ')})`);
    return `${deneme} yanlış kelime, en çok ${Math.max(0, ...Object.values(kayan).map((L) => L.length))} kayan`;
});
dene('Yazma: denetimde bozulan örnekler (BALON, KELEBEK, TELEVİZYON, KUKLA, MUM) ve sınırlar', () => {
    const w = (s) => ({ s, duz: s, konu: 'x', ipucu: 'x', anlam: '', cumle: '' }), b = banka(() => null, ['BALON', 'KELEBEK', 'TELEVİZYON', 'KUKLA', 'MUM', 'KÖY', 'EKMEK', 'DEDE'].map(w)), ac = (s, k) => oyun({ b, used: yarim([...s], k) }).m;
    const gorunen = (m, yazilan) => { for (const h of yazilan) m.harfYaz(h); return m.acik.map((h, i) => h || m.yazilan[m.bos.indexOf(i)] || '_').join(''); };
    for (const [s, k, L] of /** @type {[string, number[], string[]][]} */ ([['BALON', [0, 1], ['LON', 'BLON', 'BALON', 'ALON', 'BBALON']], ['KELEBEK', [0, 4], ['ELEEK', 'ELEBEK', 'KELEBEK', 'KELEEK', 'KKELEBEK']], ['TELEVİZYON', [0, 3, 6], ['ELVİYON', 'ELEVİZYON', 'TELEVİZYON', 'TELVİYON']], ['KUKLA', [0, 1], ['KLA', 'KUKLA', 'KKLA', 'UKLA']], ['MUM', [0, 1], ['M', 'MUM', 'UM', 'MM']], ['EKMEK', [0, 1, 2], ['EK', 'EKMEK', 'EEK', 'KMEK']]])) for (const y of L) assert.equal(gorunen(ac(s, k), y), s, `${s} [${k}] ${y}`);
    let m = ac('KÖY', [0, 1]); assert.deepEqual(m.harfYaz('K'), { atla: 0 }); assert.equal(gorunen(m, ''), 'KÖ_', 'baştan yazan da olabilir'); assert.equal(m.tahmin().tur, 'dizildi'); assert.equal(gorunen(m, ''), 'KÖK'); assert.equal(m.gecmis.length, 0, 'hak gitmedi'); assert.equal(m.tahmin().tur, 'tahmin');
    m = ac('KÖY', [0, 1]); assert.equal(gorunen(m, 'KK'), 'KÖK', 'yeniden basınca girer'); assert.equal(m.harfYaz('Z'), null, 'yer yok'); assert.equal(gorunen(m, ''), 'KÖK');
    m = ac('EKMEK', [0, 1, 2]); assert.equal(gorunen(m, 'EKMAK'), 'EKMAK', 'EK dolmuşken baştan yazan sürdürebilir'); m = ac('DEDE', [0, 1]); assert.equal(gorunen(m, 'DEVE'), 'DEVE');
    m = ac('BALON', [0]); assert.equal(gorunen(m, 'BBBBBB'), 'B____', 'ilk harfe basıp duranın boğumları B ile dolmaz'); assert.equal(m.tahmin().tur, 'eksik'); assert.ok(m.basildi); assert.equal(m.sil(), -1);
    m = ac('KUKLA', [0, 1]); assert.equal(gorunen(m, 'KLR'), 'KUKLR', 'yanlış harf öncekileri oynatmaz'); m.sil(); assert.equal(gorunen(m, 'A'), 'KUKLA');
});
console.log(`\nlingo-motor: ${gecen} tamam, ${hata} düştü`);
process.exit(hata ? 1 : 0);
