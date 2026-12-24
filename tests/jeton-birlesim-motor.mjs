/* ============================================
   Jeton kaydı birleştirme kuralı (js/bilnet-meta.js → birlestir, kuyrukBirlestir), tarayıcısız.
   Aynı çocuğun iki kaydı (iki sekme, iki cihaz, bağlantısız oynanan) tek kayda inerken jeton, seri, rozet AZALMAZ; aynı şey
   iki kez sayılmaz; sıra ve tekrar sonucu değiştirmez. Örnekler elle, sonra 4000 rastgele geçmiş: iki cihaz gün gün oynar,
   bazen bağlantısız kalır, sonra birleşir. Son bölüm: takvimi farklı iki cihaz aynı anda açık. Çalıştırma: node tests/jeton-birlesim-motor.mjs
   ============================================ */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const kaynak = fs.readFileSync(new URL('../js/bilnet-meta.js', import.meta.url), 'utf8');
let bugun = '2026-12-24';
/** Bir sekme: kendi belleği, verilen depo. Saat dışarıdan; saat.kayma: cihazın takvimi kaç gün ileride (eksi: geride). */
function sekme(depo, saat = { kayma: 0 }) {
    const T = class extends Date { constructor(...a) { if (a.length) super(...a); else { super(bugun + 'T12:00:00'); this.setDate(this.getDate() + saat.kayma); } } };
    const kap = {
        localStorage: { getItem: (k) => depo[k] ?? null, setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; } },
        document: { readyState: 'loading', addEventListener() {}, getElementById: () => null }, window: { addEventListener() {} }, setInterval() {}, setTimeout() {}, clearTimeout() {}, Date: T,
    };
    vm.runInNewContext(kaynak + '\n;globalThis.B = BilnetMeta;', kap);
    return kap.B;
}
const B = sekme({});
const k = (o) => JSON.stringify({ coins: 0, dayKey: '', coinsToday: 0, streak: 0, bestStreak: 0, lastDay: '', lastTs: 0, badges: [], matPoints: 0, seenGames: [], ...o });
const bir = (a, b) => JSON.parse(B.birlestir(a, b));
const kume = (o) => ({ ...o, badges: [...o.badges].sort(), seenGames: [...o.seenGames].sort() });

/* ── Elle seçilmiş durumlar ── */
const iyi = k({ coins: 640, streak: 6, bestStreak: 9, lastDay: '2026-12-24', lastTs: 100, badges: ['a', 'b'] });
let r = bir(k({ coins: 55, streak: 1, bestStreak: 1, lastDay: '2026-12-24', lastTs: 200, badges: ['c'] }), iyi);
assert.deepEqual([r.coins, r.streak, r.bestStreak, r.lastTs, r.badges.sort().join()], [640, 6, 9, 100, 'a,b,c'], 'bozuk kayıt sağlamı ezmez');
r = bir(k({ coins: 200, streak: 2, lastDay: '2026-12-23' }), k({ coins: 9, streak: 1, lastDay: '2026-12-24' }));
assert.deepEqual([r.coins, r.streak, r.lastDay], [215, 3, '2026-12-24'], 'dünkü seri bugünkü girişle uzar, giriş ve seri jetonu eklenir');
r = bir(k({ coins: 300, streak: 5, lastDay: '2026-12-21' }), k({ coins: 120, streak: 8, lastDay: '2026-12-24' }));
assert.deepEqual([r.streak, r.lastDay], [8, '2026-12-24'], 'bağlantısız sürdürülen seri kırılmış sayılmaz');
r = bir(k({ coins: 300, streak: 5, bestStreak: 5, lastDay: '2026-12-10' }), k({ coins: 10, streak: 1, lastDay: '2026-12-24' }));
assert.deepEqual([r.streak, r.bestStreak], [1, 5], 'arada gün varsa seri gerçekten kırılmıştır, rekor durur');
r = bir(k({ coins: 100, streak: 4, lastDay: '2026-12-24' }), k({ coins: 90, streak: 1, lastDay: '2027-06-01' }));
assert.deepEqual([r.streak, r.lastDay], [4, '2026-12-24'], 'saati ileri cihazın günü seriyi bozmaz');
r = bir(k({ coins: 640, streak: 6, lastDay: '2026-12-24' }), k({ coins: 640, streak: 7, lastDay: '2026-12-25' }));
assert.deepEqual([r.coins, r.streak, r.lastDay], [640, 7, '2026-12-25'], 'takvimi bir gün ileri cihazda uzayan seri durur');
r = bir(k({ coins: 640, streak: 6, lastDay: '2026-12-24' }), k({ coins: 645, streak: 1, lastDay: '2026-12-28' }));
assert.deepEqual([r.coins, r.streak, r.lastDay], [645, 6, '2026-12-24'], 'takvimi ileri cihazın baştan başlattığı seri sağlamı ezmez');
for (const bos of [null, undefined]) { assert.equal(B.birlestir(bos, iyi), iyi); assert.equal(B.birlestir(iyi, bos), iyi); assert.equal(B.birlestir(bos, null), null); }
for (const bozuk of ['', '{', 'null', '[]', '"x"', '{"coins":"9","badges":{}}']) assert.deepEqual(bir(bozuk, iyi), JSON.parse(iyi), 'bozuk kayıt: ' + bozuk);
assert.equal(B.eksik(iyi, k({ coins: 640, streak: 6, lastDay: '2026-12-24', badges: ['b', 'a'] })), false, 'sıra farkı eksik sayılmaz (iki sekme birbirine durmadan yazmaz)');
assert.equal(B.eksik(null, iyi), true);
assert.equal(B.eksik(iyi, null), false, 'kayıt yoksa buluttaki silinmez');
const q = (...ts) => JSON.stringify(ts.map((t) => ({ gameId: 'g', ts: t, score: 100 })));
assert.deepEqual(JSON.parse(B.kuyrukBirlestir(q(5, 1), q(3, 5))).map((x) => x.ts), [1, 3, 5]);
assert.equal(JSON.parse(B.kuyrukBirlestir(q(...Array.from({ length: 50 }, (_, i) => i + 1)), q(60, 61))).length, 50);

/* ── Rastgele geçmişler ── */
let tohum = 20261224;
const z = (n) => { tohum = (tohum * 1103515245 + 12345) & 0x7fffffff; return Math.floor((tohum / 0x80000000) * n); };
const gun = (g) => new Date(Date.UTC(2026, 10, 1 + g)).toISOString().slice(0, 10);
let birlesme = 0;
const depo = [{}, {}], S = depo.map((d) => sekme(d));
for (let deneme = 0; deneme < 4000; deneme++) {
    for (const d of [0, 1]) { for (const a of Object.keys(depo[d])) delete depo[d][a]; S[d].oturumKapat(); }
    let ts = 1, toplam = 0;                                 // toplam: gerçekte kazanılan (hiç ortak sayılmadan)
    const oku = (d) => JSON.parse(depo[d].bilnet_meta || k({}));
    for (const d of [0, 1]) depo[d].bo_kayit_sahip = 'ayse';
    let g = z(5);
    for (let adim = 0; adim < 12; adim++) {
        if (z(3) === 0) g += 1 + (z(6) === 0 ? 2 : 0);
        bugun = gun(g);
        const d = z(2), once = oku(d).coins;
        if (z(3) === 0) S[d].oturumAc('ayse');
        else if (oku(d).lastDay) {
            const l = JSON.parse(depo[d].bilnet_score_queue || '[]');
            l.push({ gameId: 'oyun' + z(7), score: z(900), ts: ts++, stats: { correct: z(14), wrong: z(2) } });
            depo[d].bilnet_score_queue = JSON.stringify(l.slice(-50));
            S[d].processQueue();
        }
        toplam += oku(d).coins - once;
        if (z(4) === 0) {                                   // bağlantı geldi: iki yönde birleşir
            const [a, b] = [depo[0].bilnet_meta ?? null, depo[1].bilnet_meta ?? null];
            if (!a || !b) continue;
            const m = bir(a, b), A = JSON.parse(a), C = JSON.parse(b); birlesme++;
            const ne = `deneme ${deneme}: ${a} + ${b} → ${JSON.stringify(m)}`;
            assert.deepEqual(kume(m), kume(bir(b, a)), 'sıra değiştirmez ' + ne);
            assert.deepEqual(kume(bir(JSON.stringify(m), a)), kume(m), 'yinelenince değişmez ' + ne);
            assert.deepEqual(kume(bir(b, JSON.stringify(m))), kume(m), 'yinelenince değişmez ' + ne);
            assert.ok(m.coins >= Math.max(A.coins, C.coins) && m.matPoints >= Math.max(A.matPoints, C.matPoints) && m.bestStreak >= Math.max(A.bestStreak, C.bestStreak), 'azalmaz ' + ne);
            assert.ok([...A.badges, ...C.badges].every((x) => m.badges.includes(x)) && [...A.seenGames, ...C.seenGames].every((x) => m.seenGames.includes(x)), 'rozet eksilmez ' + ne);
            for (const x of [A, C]) if (x.lastDay === m.lastDay) assert.ok(m.streak >= x.streak, 'seri azalmaz ' + ne);
            const kuyruk = B.kuyrukBirlestir(depo[0].bilnet_score_queue ?? null, depo[1].bilnet_score_queue ?? null);
            for (const i of [0, 1]) { depo[i].bilnet_meta = JSON.stringify(m); if (kuyruk) depo[i].bilnet_score_queue = kuyruk; }
            for (const i of [0, 1]) S[i].kayitDegisti(JSON.stringify(m));
            assert.deepEqual(kume(oku(0)), kume(oku(1)), 'iki cihaz aynı yere varır');
            // Tek başına 1. gün sanılan giriş birleşince serinin 3, 5, 7. günü çıkabilir: yalnız o günün seri jetonu eklenir
            const seriEki = m.streak > Math.max(A.streak, C.streak) ? { 3: 10, 5: 15, 7: 25 }[m.streak] || 0 : 0;
            assert.ok(oku(0).coins <= toplam + seriEki, `fazladan jeton yok: ${oku(0).coins} > ${toplam} ` + ne);
            toplam = oku(0).coins;
        }
    }
}

/* ── Takvimi farklı iki cihaz, ikisi de açık (js/auth.js gibi: buluttan gelen birleşir, yalnız kazanılan eksikse cevap yazılır) ── */
let cevap = 0;
const saat = [{ kayma: 0 }, { kayma: 0 }], D = [{}, {}], C = D.map((d, i) => sekme(d, saat[i]));
for (let deneme = 0; deneme < 3000; deneme++) {
    for (const d of [0, 1]) { for (const a of Object.keys(D[d])) delete D[d][a]; C[d].oturumKapat(); D[d].bo_kayit_sahip = 'ayse'; }
    bugun = '2026-12-24'; saat[1].kayma = z(9) - 7;                         // -7 … +1
    const seri = 1 + z(9), dun = z(2);
    let bulut = k({ coins: 100 + z(600), streak: seri, bestStreak: seri + z(3), lastDay: dun ? '2026-12-23' : '2026-12-24', badges: ['a'] }), ts = 1;
    const oku = (d) => JSON.parse(D[d].bilnet_meta);
    const ne = () => `kayma ${saat[1].kayma}, deneme ${deneme}: bulut ${bulut} | ${D[0].bilnet_meta} | ${D[1].bilnet_meta}`;
    const enAz = { coins: 0, streak: 0, bestStreak: 0 };
    const bak = (m) => { for (const a in enAz) { assert.ok(m[a] >= enAz[a], a + ' azalmaz ' + ne()); enAz[a] = m[a]; } assert.ok(m.badges.includes('a')); };
    const yaz = (d) => { bulut = C[d].birlestir(bulut, D[d].bilnet_meta); bak(JSON.parse(bulut)); };
    bak(JSON.parse(bulut));
    const yatis = () => {                                                   // haberleşme: cevaplar kendiliğinden biter
        for (let tur = 0; ; tur++) {
            assert.ok(tur < 4, 'iki cihaz durmadan birbirine yazıyor ' + ne());
            let yazan = 0;
            for (const d of [0, 1]) if (D[d].bilnet_meta) { C[d].kayitDegisti(bulut); if (C[d].eksik(bulut, D[d].bilnet_meta, false)) { yaz(d); yazan++; cevap++; } }
            if (!yazan) return;
        }
    };
    const gir = (d) => { D[d].bilnet_meta = bulut; C[d].oturumAc('ayse'); bak(oku(d)); if (C[d].eksik(bulut, D[d].bilnet_meta)) yaz(d); yatis(); };
    // Takvimi ileri cihaz, dünden sonra ilk giren olursa kendi takvimine göre bir gün atlanmıştır: seri gerçekten kırılır, denenmez
    const ilk = dun && saat[1].kayma > 0 ? 0 : z(2); gir(ilk); gir(1 - ilk);
    for (let i = 0; i < 5; i++) {
        const d = z(2), once = oku(d).coins, l = JSON.parse(D[d].bilnet_score_queue || '[]');
        l.push({ gameId: 'oyun' + z(7), score: 200, ts: ts++ }); D[d].bilnet_score_queue = JSON.stringify(l);
        C[d].processQueue(); assert.equal(oku(d).coins, once + 2, 'puan bir kez sayılır ' + ne());
        yaz(d); yatis();
        for (const x of [0, 1]) assert.equal(oku(x).coins, once + 2, 'iki cihaz aynı jetonu gösterir ' + ne());
    }
    yaz(1); yaz(0); yaz(1);                                                 // takvimi farklı olan en son kapanır
    assert.ok(JSON.parse(bulut).streak >= seri, 'seri azalmaz ' + ne());
}
console.log(`Jeton birleştirme: ${birlesme} rastgele birleşme, takvimi farklı cihazlarla 3000 oturum (${cevap} cevap yazımı) ve elle seçilen durumlar geçti`);
