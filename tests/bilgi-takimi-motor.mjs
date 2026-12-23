/* ============================================
   Bilgi Takımı: soru bankası, kurallar ve kayıt testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
     • banka: sayılar, yineleme yok, dört ayrı şık, uzunluklar; üretilen matematikte sonuç bağımsız hesaplanır, şıklar aynı değerde olamaz
     • bölüm: sorduğu dersler ve basamaklar tablodakiyle aynı, aynı soru yinelenmez (yanlış yapılan dışında)
     • kural: usta iki, öteki bir parça; taşıyan dinlenir; yanlış soru en az iki soru sonra, doğru yapılana kadar döner; ip bitince bölüm biter
     • robotlar: karalayan geçemez, %75 bilen geçer, her bölüm biter, rastgele girişte kilitlenme yok
     • kayıt: eski kayıt bozulmaz, borçlu üye bir kez verilir, kazanç bir kez yazılır
   Çalıştırma: node tests/bilgi-takimi-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
const gerek = createRequire(import.meta.url), kok = '../games/bilgi-takimi/js/';
const M = gerek(kok + 'motor.js'), { BANKA, SOZCUKLER } = gerek(kok + 'sorular.js'), { DERSLER, ARKADASLAR, BOLUMLER } = gerek(kok + 'bolumler.js');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; if (hata < 40) console.error('  ✗ ' + ne); } };
const tohumlu = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const kucuk = (s) => s.toLocaleLowerCase('tr'), tekil = (d) => new Set(d).size === d.length;
const bosKayit = (chars, takim) => { const { S } = M.kayit({ chars }); if (takim) S.kamp.takim = takim.slice(); return S; };
const DORT = { 1: ['asli'], 2: ['asli', 'defne'], 3: ['asli', 'defne', 'burak'], 4: ['asli', 'burak', 'lina'], 5: ['kerem', 'burak', 'lina'], 6: ['kerem', 'pamuk', 'burak'], 7: ['kerem', 'gulce', 'burak'], 8: ['kerem', 'gulce', 'lina'], 9: ['kerem', 'baykus', 'gulce'], 10: ['selin', 'kerem', 'baykus'] };
const HEPSI = ARKADASLAR.map((a) => a.id);

/* ── 1) Banka ── */
bak(BANKA.length >= 110 && SOZCUKLER.length >= 70, `banka küçük: ${BANKA.length} soru, ${SOZCUKLER.length} sözcük`);
bak(tekil(BANKA.map((q) => q.id)), 'kimlik yineleniyor');
{ const m = BANKA.map((q) => kucuk(q.s) + '|' + kucuk(q.o[0])); bak(tekil(m), 'soru yineleniyor: ' + m.filter((x, i) => m.indexOf(x) !== i)); }
for (const q of BANKA) {
    bak(['tr', 'fen'].includes(q.d) && [1, 2, 3].includes(q.z), `${q.id}: ders ya da basamak yanlış`);
    bak(q.o.length === 4 && tekil(q.o.map(kucuk)), `${q.id}: dört ayrı şık yok`);
    bak(q.s.length <= 64 && q.o.every((o) => o.length <= 22) && q.n.length <= 60, `${q.id}: uzun (soru ${q.s.length}, şık ${Math.max(...q.o.map((o) => o.length))}, neden ${q.n.length})`);
    bak(/[?.]$/.test(q.s) && q.n.length > 5 && !/ {2}|\.\.\./.test(q.s + q.n), `${q.id}: yazım`);
    bak(!/['"]/.test(q.s.replace(/\p{Lu}\p{L}*'\p{Ll}+/gu, '')), `${q.id}: tırnaklar “ ” olmalı`);
}
for (const [d, z] of [['tr', 1], ['tr', 2], ['tr', 3], ['fen', 1], ['fen', 2], ['fen', 3]]) bak(BANKA.filter((q) => q.d === d && q.z === z).length >= 12, `${d} ${z}. basamakta soru az`);
bak(tekil(SOZCUKLER.map((w) => w[0])) && tekil(SOZCUKLER.map((w) => w[1])), 'İngilizce sözcük ya da karşılığı yineleniyor');
for (const z of [1, 2, 3]) bak(SOZCUKLER.filter((w) => w[2] === z).length >= 16, `İngilizce ${z}. basamak az`);

/* ── 2) Üretilen sorular: sonucu burada ayrıca hesaplanır ── */
const deger = (s) => { const [a, b] = s.split('/').map(Number); return b ? a / b : a; };
const hesap = (s) => {
    const p = s.replace(' = ?', '').split(' ');
    if (p.length === 1) return deger(p[0]);
    const u = (a, i, b) => (i === '+' ? a + b : i === '−' ? a - b : i === '×' ? a * b : i === '÷' ? a / b : NaN);
    let v = u(deger(p[0]), p[1], deger(p[2]));
    if (p.length === 5) v = u(v, p[3], deger(p[4]));
    return v;
};
{
    const r = tohumlu(11), ebob = (a, b) => (b ? ebob(b, a % b) : a), gor = {};
    for (let i = 0; i < 4500; i++) {
        const z = 1 + i % 3, q = M.matSoru(r, z), d = q.o.map(deger), sade = q.id.startsWith('mat:sade');
        bak(q.o.length === 4 && tekil(q.o), `mat: şık eksik ya da yineliyor: ${q.s} ${q.o}`);
        bak(d.every((v) => v >= 0 && Number.isFinite(v)) && d.every((v, k) => d.every((w, j) => j === k || Math.abs(v - w) > 1e-9)), `mat: aynı değerde iki şık: ${q.s} ${q.o}`);
        bak(Math.abs(hesap(sade ? q.s.split(' ')[0] : q.s) - d[0]) < 1e-9, `mat: sonuç yanlış: ${q.s} → ${q.o[0]}`);
        if (sade) { const [a, b] = q.o[0].split('/').map(Number); bak(ebob(a, b) === 1, `mat: en sade değil: ${q.o[0]}`); }
        bak(q.n.length <= 60 && q.s.length <= 64 && !/undefined|NaN/.test(q.n + q.s), `mat: neden uzun ya da bozuk: ${q.n}`);
        // neden satırındaki her eşitlik doğru olmalı
        for (const m of q.n.matchAll(/(\d+(?: [+−×÷] \d+)+) = (\d+)/g)) {
            const p = m[1].split(' '); let v = +p[0];
            for (let k = 1; k < p.length; k += 2) v = p[k] === '+' ? v + +p[k + 1] : p[k] === '−' ? v - p[k + 1] : p[k] === '×' ? v * p[k + 1] : v / p[k + 1];
            bak(v === +m[2], `mat: neden yanlış: ${m[0]} (${q.s})`);
        }
        (gor[z] = gor[z] || new Set()).add(q.id);
    }
    for (const z of [1, 2, 3]) bak(gor[z].size > 100, `mat ${z}. basamakta çeşit az: ${gor[z].size}`);
    const son = { 2: 'ye', 3: 'e', 4: 'e', 5: 'e' };         // yönelme eki sayının okunuşuna göre
    for (let i = 0; i < 600; i++) { const m = M.matSoru(r, 3).n.match(/da (\d)'(\S+) böl/); if (m) bak(son[m[1]] === m[2], 'ek yanlış: ' + m[0]); }
    for (let i = 0; i < 1000; i++) {
        const w = SOZCUKLER[i % SOZCUKLER.length], yon = i % 2, q = M.enSoru(r, w, yon);
        bak(q.o.length === 4 && tekil(q.o) && q.o[0] === w[yon ? 0 : 1] && q.o.every((o) => SOZCUKLER.some((x) => x[yon ? 0 : 1] === o && x[2] === w[2])), `en: ${q.s} ${q.o}`);
        bak(q.s.length <= 64 && q.o.every((o) => o.length <= 22), `en uzun: ${q.s}`);
    }
}

/* ── 3) Kurallar ── */
const yanlis = (T) => (T.soru.dogru + 1) % 4;
{
    const T = M.kur(bosKayit(HEPSI, ['asli', 'defne', 'burak']), 3, { rnd: tohumlu(3) });
    for (let i = 0; i < 40 && T.durum === 'soru'; i++) {
        const u = M.uygun(T), id = u[i % u.length], usta = M.kisi(id).ders === T.soru.d, once = T.ok;
        bak(M.sec(T, id), 'dinlenmiş arkadaş seçilemedi');
        const y = M.yanitla(T, T.soru.dogru), bek = Math.min(usta ? 2 : 1, 9 - once);
        bak(y.parca === bek && y.cift === usta && T.ok === once + bek, `parça ${y.parca}, beklenen ${bek}`);
        bak(M.yanitla(T, 0).tip === 'yok', 'aynı soruya ikinci yanıt alındı');
        if (M.ileri(T)) bak(!M.sec(T, id) && T.din[id] === 1 && T.onde !== id, 'taşıyan dinlenmiyor');
    }
    bak(T.durum === 'bitti' && T.ok === 9, 'üçüncü bölüm bitmedi');
}
{
    const T = M.kur(bosKayit(HEPSI, ['kerem', 'asli', 'defne']), 4, { rnd: tohumlu(8) });
    M.sec(T, 'kerem'); const y = M.yanitla(T, T.soru.dogru);
    bak(y.parca === 2 && T.din.kerem === 2, 'gezgin iki parça taşımadı ya da iki tur dinlenmiyor');
    M.ileri(T); M.yanitla(T, T.soru.dogru); bak(T.din.kerem === 1, 'Kerem ikinci turda da dinlenmeli');
    M.ileri(T); bak(!M.sec(T, 'kerem'), 'Kerem erken kalktı'); M.yanitla(T, T.soru.dogru); M.ileri(T); bak(M.sec(T, 'kerem'), 'Kerem iki tur sonra hazır olmalı');
    const S1 = M.kur(bosKayit(['asli']), 1, { rnd: tohumlu(5) });
    for (let i = 0; i < 3; i++) { M.yanitla(S1, S1.soru.dogru); M.ileri(S1); bak(S1.din.asli === 0 && S1.onde === 'asli', 'tek kişilik takım dinlenmemeli'); }
}
{                                                            // yanlış yapılan soru: iki soru sonra döner, şıkları karışır, doğru yapılınca bir daha gelmez; arkadaş yorulmaz
    let donen = 0, karisan = 0;
    for (let t = 0; t < 60; t++) {
        const T = M.kur(bosKayit(HEPSI, ['asli', 'defne', 'burak']), 6, { rnd: tohumlu(100 + t) });
        M.yanitla(T, T.soru.dogru); M.ileri(T);
        const id = T.soru.id, eski = T.soru.siklar.join(), kim = T.onde, y = M.yanitla(T, yanlis(T));
        bak(y.tip === 'yanlis' && y.parca === 0 && T.ip === 3 && T.din[kim] === 0, 'yanlışta ip gitmeli, arkadaş yorulmamalı');
        let ara = 0;
        while (M.ileri(T) && T.soru.id !== id) { ara++; M.yanitla(T, T.soru.dogru); if (ara > 20) break; }
        bak(T.soru.id === id && ara === 2 && T.soru.tekrar, `dönen soru ${ara} soru sonra geldi`);
        if (T.soru.id === id) { donen++; if (T.soru.siklar.join() !== eski) karisan++; }
        M.yanitla(T, T.soru.dogru);
        let bir = 0; while (M.ileri(T)) { if (T.soru.id === id) bir++; M.yanitla(T, T.soru.dogru); }
        bak(bir === 0 && T.durum === 'bitti', 'doğru yapılan soru yeniden geldi');
    }
    bak(donen === 60 && karisan > 45, `dönen ${donen}, şıkları karışan ${karisan}`);
}
{                                                            // son parçada yanlış: "son kontrol" parça eklemez, düğüm atar
    const T = M.kur(bosKayit(['asli']), 1, { rnd: tohumlu(21) });
    let y;
    while (T.ok < 8) { M.yanitla(T, T.soru.dogru); if (T.durum !== 'bitti') M.ileri(T); }
    bak(T.durum === 'soru' && T.ok === 8, 'son parçada soru yok');
    {
        y = M.yanitla(T, yanlis(T)); bak(y.tip === 'yanlis' && !y.bitti, 'yanlış bitirdi');
        while (M.ileri(T) && !T.kontrol) M.yanitla(T, T.soru.dogru);
        bak(T.kontrol && T.ok === 9 && T.soru.tekrar, 'son kontrol açılmadı');
        y = M.yanitla(T, T.soru.dogru); bak(y.dugum && y.parca === 0 && y.bitti, 'son kontrol bölümü bitirmedi');
    }
    const K = M.kur(bosKayit(['asli']), 1, { rnd: tohumlu(22) });
    for (let i = 0; i < 3; i++) { y = M.yanitla(K, yanlis(K)); bak(!y.ipBitti && K.ip === 2 - i, 'ip sayısı'); M.ileri(K); }
    y = M.yanitla(K, yanlis(K)); bak(y.ipBitti && K.durum === 'ip' && M.ileri(K) === null && K.yanlislar.length >= 1, 'ip yokken yanlış bölümü bitirmeli');
}

/* ── 4) Ders, basamak, şık yeri, yineleme ── */
const yerSay = [0, 0, 0, 0]; let yerTop = 0;
for (const b of BOLUMLER) {
    const D = {}, izin = new Set(b.dersler);
    for (let t = 0; t < 120; t++) {
        const T = M.kur(bosKayit(HEPSI, DORT[b.no]), b.no, { rnd: tohumlu(b.no * 1000 + t) }), gor = [];
        do {
            const q = T.soru, a = b.dersZ && b.dersZ[q.d] ? b.dersZ[q.d] : b.z;
            D[q.d] = (D[q.d] || 0) + 1; gor.push(q.id); yerSay[q.dogru]++; yerTop++;
            bak(izin.has(q.d) && q.z >= a[0] && q.z <= a[1], `${b.ad}: ${q.d} ${q.z} tabloda yok`);
            bak(tekil(q.siklar) && q.siklar[q.dogru] === q.ham.o[0], 'karışık şıklarda doğru kaydı');
            const g = M.gorunen(T); bak(g.length <= 2 && g.every((d) => izin.has(d)), 'görünen dersler');
            const once = g[0]; M.yanitla(T, q.dogru);
            if (M.ileri(T) && once) bak(T.soru.d === once, `${b.ad}: gösterilen ders ${once}, gelen ${T.soru.d}`);
        } while (T.durum === 'soru');
        bak(tekil(gor), `${b.ad}: soru yinelendi`);
        bak(T.durum === 'bitti' && M.yildiz(T) === 3, `${b.ad}: hep bilen 3 yıldız almadı`);
        bak(M.puan(T) >= 200 && M.puan(T) <= 400, `${b.ad}: puan ${M.puan(T)}`);
        if (b.no === 10) bak(T.dogruSay >= 10, 'Keskin Nişancı yolu kapandı');
    }
    const top = Object.values(D).reduce((x, y) => x + y, 0);
    for (const d of izin) { const bek = b.dersler.filter((x) => x === d).length / b.dersler.length, o = (D[d] || 0) / top; bak(Math.abs(o - bek) < 0.12, `${b.ad}: ${d} payı %${Math.round(o * 100)}, tablo %${Math.round(bek * 100)}`); }
}
bak(yerSay.every((n) => n / yerTop > 0.2 && n / yerTop < 0.3), 'doğru şıkkın yeri dengesiz: ' + yerSay);
{                                                            // art arda oynayan çocuk aynı bankadan soruyu geç görür
    const S = bosKayit(HEPSI, DORT[3]), r = tohumlu(77), g = [];
    for (let k = 0; k < 3; k++) { const T = M.kur(S, 3, { rnd: r }); do { g.push(T.soru.id); M.yanitla(T, T.soru.dogru); } while (M.ileri(T)); }
    bak(tekil(g), 'üç kez oynanan bölümde soru yinelendi');
    bak(S.kamp.gorulen.length <= 120, 'görülenler sınırı');
}

/* ── 5) Robotlar ── */
function oyna(no, takim, rnd, bilme, ustaSec, donen) {
    const T = M.kur(bosKayit(HEPSI, takim), no, { rnd }); let n = 0;
    while (T.durum === 'soru' && n++ < 400) {
        const u = M.uygun(T), us = u.filter((id) => M.usta(id, T.soru.d));
        M.sec(T, us.length && rnd() < ustaSec ? us[Math.floor(rnd() * us.length)] : u[Math.floor(rnd() * u.length)]);
        const p = bilme === null ? 0.25 : T.soru.tekrar ? donen : bilme;
        M.yanitla(T, bilme === null ? Math.floor(rnd() * 4) : rnd() < p ? T.soru.dogru : yanlis(T));
        M.ileri(T);
    }
    bak(n < 400, `${no}. bölüm bitmiyor`);
    return T.durum === 'bitti' ? T : null;
}
const satir = [];
for (const b of BOLUMLER) {
    const r = tohumlu(b.no * 31), say = (f, N = 2000) => { let k = 0; for (let i = 0; i < N; i++) if (f()) k++; return k / N * 100; };
    const iyi = say(() => oyna(b.no, DORT[b.no], r, 0.75, 0.6, 0.9)), duz = say(() => oyna(b.no, HEPSI.slice(0, Math.min(3, b.no)), r, 0.75, 0.3, 0.9));
    const ras = say(() => oyna(b.no, DORT[b.no], r, null, 0), 8000), rasUsta = say(() => oyna(b.no, DORT[b.no], r, null, 1), 8000);
    bak(iyi >= 88, `${b.ad}: %75 bilen yalnız %${iyi.toFixed(1)} geçiyor`);
    bak(duz >= 80, `${b.ad}: takımı hiç değiştirmeyen %75 bilen yalnız %${duz.toFixed(1)} geçiyor`);
    bak(ras <= 2.5 && rasUsta <= 2.5, `${b.ad}: karalayan %${ras.toFixed(1)} / %${rasUsta.toFixed(1)} geçiyor`);
    satir.push(`${b.ad} ${iyi.toFixed(0)}/${duz.toFixed(0)}/${Math.max(ras, rasUsta).toFixed(1)}`);
}

/* ── 6) Kayıt ── */
{
    const eski = { energy: 3, energyDay: '2026-12-1', xp: 460, score: 1500, chars: ['asli', 'max', 'burak', 'selin'], questsDone: 23, daily: [{ tip: 'fast' }], dailyDay: 'x', seasonKey: '2026-12', seasonDone: [1, 2] };
    const { S, yeniUye, eski: e } = M.kayit(JSON.parse(JSON.stringify(eski)));
    bak(e && ['asli', 'max', 'burak', 'selin'].every((id) => S.chars.includes(id)), 'eski üye kayboldu');
    bak(S.chars.length === 5 && yeniUye.length === 1, `borçlu üye: ${S.chars}`);
    bak(['energy', 'energyDay', 'daily', 'dailyDay', 'seasonKey', 'seasonDone'].every((k) => JSON.stringify(S[k]) === JSON.stringify(eski[k])) && S.xp === 460 && S.score === 1500 && S.questsDone === 23, 'eski alan değişti');
    const iki = M.kayit(JSON.parse(JSON.stringify(S)));
    bak(!iki.eski && iki.yeniUye.length === 0 && iki.S.chars.length === 5, 'borçlu üye ikinci kez verildi');
    const b5 = M.kayit({ questsDone: 5, chars: ['asli'] }); bak(b5.S.chars.length === 2, 'yalnız Aslı kalmış kayıt tamamlanmadı');
    for (const h of [null, undefined, 3, 'x', [], {}, { chars: 'asli' }, { chars: [], kamp: 5 }, { kamp: { yildiz: { 1: 9, 2: 'a', 3: 2 }, takim: ['yok', 'asli', 'asli'], gorulen: 7 } }, { chars: ['yok'], questsDone: -4, xp: 'NaN' }]) {
        const k = M.kayit(h); bak(k.S.chars.includes('asli') && k.S.kamp.takim.length >= 1 && M.kur(k.S, 1, { rnd: tohumlu(1) }).soru, 'bozuk kayıtta açılmadı: ' + JSON.stringify(h));
    }
}
{                                                            // baştan sona: her bölüm bir arkadaş, on bölümde şenlik; kazanç bir kez
    const { S } = M.kayit(null), STATS = {}, r = tohumlu(9), gelen = [];
    for (const b of BOLUMLER) {
        bak(M.acik(S, b.no) && M.siradaki(S) === b.no && (b.no === 10 || !M.acik(S, b.no + 1)), `${b.ad}: kilit`);
        const T = M.kur(S, b.no, { rnd: r });
        bak(M.kazan(S, STATS, T) === null, 'bitmeden kazanç');
        do M.yanitla(T, T.soru.dogru); while (M.ileri(T));
        const k = M.kazan(S, STATS, T); bak(k && k.ilk && k.uye === b.odul && k.senlik === (b.no === 10), `${b.ad}: ödül ${k && k.uye}`);
        bak(M.kazan(S, STATS, T) === null, 'kazanç iki kez');
        gelen.push(k.uye);
        const kez = M.oneri(S, Math.min(10, b.no + 1)); if (kez) bak(S.chars.includes(kez.gelen) && !S.kamp.takim.includes(kez.gelen) && M.usta(kez.gelen, kez.ders), 'öneri tutarsız');
    }
    bak(S.chars.length === 10 && STATS.quests === 10 && STATS.seasonsCompleted === 1 && STATS.wrong === 0 && M.siradaki(S) === 0, 'on bölüm sonu kaydı');
    const T = M.kur(S, 2, { rnd: r }); let y = 0; do { if (y < 2) { M.yanitla(T, yanlis(T)); y++; } else M.yanitla(T, T.soru.dogru); } while (M.ileri(T));
    const k = M.kazan(S, STATS, T); bak(k.yildiz === 2 && S.kamp.yildiz[2] === 3 && !k.uye && !k.senlik && STATS.seasonsCompleted === 1, 'yineleme yıldızı düşürdü ya da yeniden ödül verdi');
    // takım: en çok üç, en az bir; çıkarılan kendiliğinden geri oturmaz
    bak(!M.takimaAl(S, 'max') && M.takimdanCik(S, S.kamp.takim[0]) && M.takimaAl(S, 'max') && S.kamp.takim.length === 3, 'takım yerleri');
    while (S.kamp.takim.length > 1) M.takimdanCik(S, S.kamp.takim[0]); bak(!M.takimdanCik(S, S.kamp.takim[0]) && M.takimHazirla(S).length < 4, 'takım boşaldı');
    const o4 = bosKayit(['asli', 'defne', 'burak', 'lina'], ['asli', 'defne', 'burak']), o = M.oneri(o4, 4);
    bak(o && o.gelen === 'lina' && o.giden === 'defne', 'flamalarda Lina önerilmeli: ' + JSON.stringify(o));
}
for (const a of ARKADASLAR) bak(DERSLER[a.ders] && a.tam.endsWith(a.ad), `${a.id} tablosu`);
bak(tekil(BOLUMLER.map((b) => b.odul)), 'aynı ödül iki bölümde');

if (hata) { console.error(`\n${hata} hata, ${gecen} geçti`); process.exit(1); }
console.log(`Bilgi Takımı motoru: ${gecen} denetim geçti (${BANKA.length} soru, ${SOZCUKLER.length} sözcük)\n  bölüm: %75 bilen / takım seçmeyen / karalayan geçişi (yüzde)\n  ${satir.join(' · ')}`);
