/* ============================================
   Kod Macerası — motor ve bölüm testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
   Eski oyunda hedef blok sayıları elle ve YANLIŞ yazılmıştı: 3. seviyede kusursuz çözüm 1 yıldız alıyordu. Burada kanıtlanır:
     • 30 bölümün kayıtlı çözümü sandığı açar ve yuvalara sığar (3 yıldız her bölümde gerçekten alınabilir)
     • hedef = kurallara göre EN AZ blok (ok, tekrar, paket ayrı ayrı aranır); yalnız ok bölümlerinde bu, BFS en kısa yoludur
     • Tekrarla ve Paket bölümlerinde yuva, o blok olmadan çözüme yetmez (kavram gerçekten gerekir)
     • rastgele 20.000 program motoru kilitlemez, durum hep haritanın içinde ve tutarlı kalır; akıntı sonsuz dönmez
   Çalıştırma: node tests/kod-macerasi-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
const gerek = createRequire(import.meta.url);
const M = gerek('../js/games/kod-macerasi-motor.js'), DUNYALAR = gerek('../js/games/kod-macerasi-bolumler.js');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const HEPSI = DUNYALAR.flatMap((d, i) => d.bolumler.map((b, j) => ({ ...b, bloklar: b.bloklar || d.bloklar, ad: `${i + 1}-${j + 1}`, dunya: i + 1, H: M.kur(b) })));

/** Bağımsız BFS (motorun enKisa'sını kullanmaz): yalnız oklarla en kısa program */
function bfs(H) {
    const a = (d) => [d.x, d.y, d.inci, d.kapi].join();
    let K = [M.basla(H)], g = new Set([a(K[0])]);
    for (let n = 1; K.length; n++) {
        const Y = [];
        for (const d of K) for (const o of 'URDL') {
            const r = M.adim(H, d, o);
            if (r.durum.bitti) return n;
            if (r.olaylar[0].tip === 'carp' || g.has(a(r.durum))) continue;
            g.add(a(r.durum));
            Y.push(r.durum);
        }
        K = Y;
    }
    return Infinity;
}

bak(DUNYALAR.length === 6 && DUNYALAR.every((d) => d.bolumler.length === 5), '6 dünya x 5 bölüm olmalı');
bak(new Set(HEPSI.map((b) => b.harita.join('|'))).size === 30, 'aynı harita iki kez kullanılmış');
const SINIR = { 1: [5, 4], 2: [5, 4], 3: [6, 4], 4: [6, 4], 5: [6, 5], 6: [7, 5] };
let yon = {};
for (const b of HEPSI) {
    const P = M.oku(b.cozum), K = (b.paket || '').split(''), hedef = M.say(P, K), r = M.calistir(b.H, P, K);
    bak(b.H.bas && b.H.sandik && b.harita.join('').split('B').length === 2 && b.harita.join('').split('S').length === 2, `${b.ad}: tek başlangıç ve tek sandık olmalı`);
    bak(b.H.en <= SINIR[b.dunya][0] && b.H.boy <= SINIR[b.dunya][1], `${b.ad}: harita ${b.H.en}x${b.H.boy}, sınır ${SINIR[b.dunya]}`);
    bak(r.basari, `${b.ad}: kayıtlı çözüm sandığı açmıyor (${r.neden})`);
    bak(M.yaz(P) === b.cozum, `${b.ad}: çözüm yazımı oku/yaz turunda bozuldu`);
    bak(hedef <= b.yuva, `${b.ad}: çözüm ${hedef} blok, yuva ${b.yuva}`);
    bak(M.yildiz(hedef, hedef) === 3, `${b.ad}: hedef çözümü 3 yıldız vermeli`);
    bak(b.ilk && b.ilk.length <= 60, `${b.ad}: Köpük'ün sözü yok ya da uzun (${(b.ilk || '').length})`);
    const ok = bfs(b.H), T = b.bloklar === 'tekrar' || b.bloklar === 'hepsi', PK = b.bloklar === 'paket' || b.bloklar === 'hepsi';
    const en = M.enKisa(b.H, { tekrar: T, paket: PK, tavan: hedef });
    bak(en && en.n === hedef, `${b.ad}: hedef ${hedef}, gerçek en az blok ${en && en.n} (${en && en.program})`);
    if (en) { const q = M.calistir(b.H, M.oku(en.program), en.paket.split('')); bak(q.basari && M.say(M.oku(en.program), en.paket.split('')) === en.n, `${b.ad}: çözücünün bulduğu program çalışmıyor`); }
    if (!T && !PK) bak(hedef === ok, `${b.ad}: hedef ${hedef}, BFS ${ok}`);
    else {
        bak(b.yuva < ok, `${b.ad}: yuva ${b.yuva}, yalnız oklarla ${ok} blok yetiyor (kavram gereksiz)`);
        if (PK) { const t = M.enKisa(b.H, { tekrar: T, tavan: b.yuva }); bak(!t, `${b.ad}: paketsiz ${t && t.n} blokla çözülüyor (yuva ${b.yuva})`); }
        if (b.cozum.includes('(')) bak(/[2-5]\(/.test(b.cozum), `${b.ad}: tekrar sayısı 2-5 olmalı`);
    }
    // robot bir kareden uzundur, arkasındaki kareyi kapatır: orada sandık, inci, düğme, kapı ya da akıntı başlamasın
    const arka = b.H.bas.y ? b.harita[b.H.bas.y - 1][b.H.bas.x] : ' ';
    bak(!/[SoDdKk<>^v]/.test(arka), `${b.ad}: robot başlarken arkasındaki "${arka}" karesini kapatıyor`);
    // süs için eklenmiş ama ulaşılmayan inci/düğme olmasın; ilk hareketin yönü bölümden bölüme değişsin
    bak(b.H.kapilar.every((k) => b.H.dugmeler.some((d) => d.renk === k.renk)), `${b.ad}: düğmesi olmayan kapı var`);
    const v = Math.sign(b.H.sandik.x - b.H.bas.x) + ',' + Math.sign(b.H.sandik.y - b.H.bas.y);
    yon[v] = (yon[v] || 0) + 1;
}
bak(Object.keys(yon).length >= 6 && Math.max(...Object.values(yon)) <= 10, `sandık hep aynı yönde: ${JSON.stringify(yon)}`);

// ---------- motor kuralları
{
    const H = M.kur({ harita: ['B>>.S'] });
    let r = M.adim(H, M.basla(H), 'R');
    bak(r.durum.x === 3 && r.olaylar.filter((o) => o.tip === 'surukle').length === 2, 'akıntı iki kare sürüklemeli');
    r = M.adim(H, r.durum, 'L');
    bak(r.durum.x === 3, 'akıntıya karşı girince geri taşınmalı');
    const D = M.kur({ harita: ['B><S'] });
    bak(M.adim(D, M.basla(D), 'R').olaylar.length < 6, 'karşılıklı akıntı sonsuz dönmemeli');
    const K = M.kur({ harita: ['BKdkS', 'D....'] });
    bak(M.adim(K, M.basla(K), 'R').olaylar[0].neden === 'kapi', 'kapalı kapı durdurmalı');
    bak(M.adim(K, M.basla(K), 'U').olaylar[0].neden === 'kenar', 'kenar durdurmalı');
    const a = M.adim(K, M.basla(K), 'D').durum, b2 = M.adim(K, M.adim(K, a, 'U').durum, 'R');
    bak(b2.durum.x === 1, 'mor düğmeden sonra mor kapı açık olmalı');
    bak(M.engel(K, b2.durum, 3, 0) === 'kapi', 'mor düğme turuncu kapıyı açmamalı');
    const I = M.kur({ harita: ['BSo'] }), e = M.calistir(I, M.oku('R'), []);
    bak(!e.basari && e.neden === 'inci' && e.eksik === 1, 'inci eksikken sandık açılmamalı');
    bak(M.calistir(I, M.oku('RRL'), []).basari, 'inci alınıp dönülünce sandık açılmalı');
    const L = M.derle(M.oku('2(RP)U'), ['U', 'L']);
    bak(L.map((o) => o.yon).join('') === 'RULRULU' && L[4].tur === 1 && L[4].p === 0 && L[4].j === 1 && L[6].i === 1 && L[6].j === -1, 'derleme sırası ya da blok yeri yanlış');
    const c = M.calistir(M.kur({ harita: ['B.#S'] }), M.oku('RR'), []);
    bak(c.takilan && c.takilan.i === 1 && c.neden === 'kaya', 'takılınan blok yanlış');
    bak(M.yildiz(5, 5) === 3 && M.yildiz(7, 5) === 2 && M.yildiz(8, 5) === 1, 'yıldız sınırları yanlış');
}

// ---------- rastgele 20.000 program
let tohum = 20261223;
const zar = (n) => { tohum = (tohum * 16807) % 2147483647; return tohum % n; };
const ok = () => 'URDL'[zar(4)];
let kazanan = 0, uzun = 0, bozuk = 0;
const bas = Date.now();
for (let i = 0; i < 20000; i++) {
    const b = HEPSI[i % 30], paket = Array.from({ length: zar(5) }, ok);
    const P = Array.from({ length: 1 + zar(10) }, () => { const q = zar(10); return q < 6 ? ok() : q < 8 ? 'P' : { t: 'T', n: 2 + zar(4), ic: Array.from({ length: zar(5) }, () => (zar(4) ? ok() : 'P')) }; });
    const r = M.calistir(b.H, P, paket);
    if (r.basari) kazanan++;
    uzun = Math.max(uzun, r.adimlar.length);
    for (const a of r.adimlar) {
        const d = a.durum;
        if (M.engel(b.H, d, d.x, d.y) || a.olaylar.length > 40 || d.inci > b.H.hepsi || (d.bitti && d.inci !== b.H.hepsi)) bozuk++;
    }
    if (r.basari !== r.durum.bitti || (r.neden === null) !== r.basari) bozuk++;
}
bak(bozuk === 0, `${bozuk} programda durum tutarsız`);
bak(kazanan > 20, `rastgele programlardan ${kazanan} tanesi kazandı (motor hiç bitirmiyor olabilir)`);
bak(Date.now() - bas < 8000, `20.000 program ${Date.now() - bas} ms sürdü`);

console.log(`${gecen} denetim geçti, ${hata} hata · 20.000 rastgele program: ${kazanan} kazandı, en uzun ${uzun} adım`);
console.log(HEPSI.map((b) => `${b.ad}:${M.say(M.oku(b.cozum), (b.paket || '').split(''))}/${b.yuva}`).join('  '));
process.exit(hata ? 1 : 0);
