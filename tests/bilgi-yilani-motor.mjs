/* ============================================
   Bilgi Yılanı — kural, soru ve bölüm testi (Node; tarayıcı gerekmez, yaklaşık 15 saniye).
   --------------------------------------------
     • soru bankası: her satır hesaplanır; yanıt tek, tam sayı, yanlışlar ayrı ve artı
     • bot 25 bölümü iki yönde (13 × 9 ve 9 × 13) baştan sona bitirir
     • her meyve ulaşılır: baştan ≥ 4 adım, birbirinden ≥ 3 hücre, engele/kenara bitişik değil, gövdede değil
     • on yanlış üst üste oyunu bitirmez, boy 3'ün altına inmez; çarpma 3 hücre geri + koruma
     • akıcılık: iki karede hücre sıçraması yok; 30 / 60 / 144 Hz aynı sürede aynı yerde
     • rastgele girişte kilitlenme ve bozuk durum yok; 2000'den çok rastgele oyunda komut beklenen her duruşta en az bir yön kabul edilir
     • doğru yanıtın büyüklük sırası her bölümde dengeli; soru gelince önünde meyve yok; zorluk bahçeden bahçeye basamak basamak artar
   Çalıştırma: node tests/bilgi-yilani-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
const gerek = createRequire(import.meta.url);
const M = gerek('../games/bilgi-yilani/js/motor.js'), B = gerek('../games/bilgi-yilani/js/bolumler.js');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; if (hata < 40) console.error('  ✗ ' + ne); } };
const zar = (t) => () => { t |= 0; t = t + 0x6D2B79F5 | 0; let r = Math.imul(t ^ t >>> 15, 1 | t); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };
const kur = (b, tohum) => { const r = zar(tohum); return M.kur(b, r, { sorucu: B.sorucu(b, r) }); };

/* ---------------- sorular ---------------- */
/** Soruyu metninden bağımsız çözer: '?' yerine 1..400 dener, yalnız bir sayı tutmalı */
function coz(s) {
    const y = s.match(/^(\d+) sayısının %(\d+)'(si|i|u) kaç\?$/);
    if (y) return [+y[1] * +y[2] / 100];
    const [sol, sag] = s.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').split(' = ');
    const fark = Function('v', `return Math.abs((${sol.replace('?', 'v')}) - (${sag.replace('?', 'v')}))`), cikan = [];
    for (let v = 1; v <= 400; v++) if (fark(v) < 1e-9) cikan.push(v);
    return cikan;
}
const EK = { 50: 'si', 20: 'si', 10: 'u', 25: 'i' };
let sayi = 0;
for (const [tur, L] of Object.entries(B.HAVUZ)) {
    bak(new Set(L.map((q) => q.s)).size === L.length, `${tur}: aynı soru iki kez`);
    for (const q of L) {
        sayi++;
        const c = coz(q.s);
        bak(c.length === 1 && c[0] === q.y && Number.isInteger(q.y) && q.y > 0, `${q.s} → ${q.y}, hesap ${c}`);
        bak(q.yan.length >= 3 && q.yan.every((v) => Number.isInteger(v) && v > 0 && v !== q.y) && new Set(q.yan).size === q.yan.length, `${q.s}: yanlışlar ${q.yan}`);
        const yz = q.s.match(/%(\d+)'(\w+)/);
        if (yz) bak(EK[yz[1]] === yz[2] && q.tam === q.s.replace('kaç?', q.y), `${q.s}: ek ya da tam hali`);
        else { const t = q.tam.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').split(' = '); bak(Function(`return (${t[0]}) === (${t[1]})`)(), `tam hali tutmuyor: ${q.tam}`); }
        bak(q.y < 1000 && q.yan.every((v) => v < 1000), `${q.s}: üç basamağı aşıyor`);
    }
}
bak(sayi > 1500, `soru sayısı ${sayi}`);
// bahçenin konu yazısı sorduğu her işlemi anar; işlem sırası sözü havuzdaki çıkarmayı da söyler
for (const [bas, soz] of [['top', /toplama/i], ['cik', /çıkarma/i], ['carp', /çarpma/i], ['bol', /bölme/i], ['eksik', /eksik sayı/i], ['oncelik', /işlem sırası/i], ['yuzde', /yüzde/i]])
    for (const b of B.BOLUMLER) if (b.tur.some((t) => t.startsWith(bas))) bak(soz.test(b.konu.replace(/İ/g, 'i')), `${b.kod}: konu "${b.konu}" ${bas} sorularını anmıyor`);
for (const t of ['oncelikKolay', 'oncelik']) {
    const b = B.BOLUMLER.find((q) => q.tur[0] === t), var_ = (i) => B.HAVUZ[t].some((q) => q.s.includes(i));
    bak((!var_('+') || /topla/.test(b.soz)) && (!var_('−') || /çıkar/.test(b.soz)), `${b.kod}: "${b.soz}" sorulan işlemleri anmıyor`);
}
{
    let n = 0;
    for (let t = 1; n < 5000; t++) for (const b of B.BOLUMLER) {
        const S = B.sorucu(b, zar(t * 97 + n)), gor = new Set();
        for (let i = 0; i < B.HEDEF; i++) {
            const q = S.sonraki(b.meyve); n++;
            bak(q.secenek.length === b.meyve && new Set(q.secenek).size === b.meyve && q.secenek.filter((v) => v === q.y).length === 1 && q.secenek.every((v) => Number.isInteger(v) && v > 0), `${b.kod} ${q.s}: ${q.secenek}`);
            bak(!gor.has(q.s), `${b.kod}: soru tekrar etti ${q.s}`); gor.add(q.s);
        }
    }
    // doğru yanıtın sırası rastgele: hiçbir yer ezici değil
    const yer = [0, 0, 0, 0], S = B.sorucu(B.BOLUMLER[20], zar(5));
    for (let i = 0; i < 2000; i++) { const q = S.sonraki(4); yer[q.secenek.indexOf(q.y)]++; }
    bak(Math.min(...yer) > 400, `yanıt yeri dağılımı ${yer}`);
    // yanlış yapılan soru birkaç soru sonra bir kez daha gelir
    const S2 = B.sorucu(B.BOLUMLER[10], zar(3)), ilk = S2.sonraki(3); S2.yanlis(ilk);
    const gelen = Array.from({ length: 9 }, () => S2.sonraki(3).s);
    bak(gelen.indexOf(ilk.s) === 3 && gelen.filter((x) => x === ilk.s).length === 1, `yanlış soru geri gelmedi: ${gelen.indexOf(ilk.s)}`);
}

/* ---------------- bot ---------------- */
/** Baştan hedef meyveye en kısa yol (gövde, engel, yanlış meyve yok); ilk yönü döndürür. baslangic: karar verilecek hücre */
function yolBul(D, x0, y0, yon0, hedefler, yanlis) {
    const W = D.W, gov = new Set(D.B.kendi ? D.dugum.slice(0, D.boy - 1).map((n) => n.y * W + n.x) : []), kap = new Set(D.meyveler.filter((m) => m.dogru === !!yanlis).map((m) => m.y * W + m.x));
    const Q = [[x0, y0, null]], gor = new Set([y0 * W + x0]);
    for (let q = 0; q < Q.length; q++) {
        const [x, y, ilk] = Q[q];
        if (hedefler.has(y * W + x) && ilk) return ilk;
        for (const d of M.YONLER) {
            if (!ilk && d.x === -yon0.x && d.y === -yon0.y) continue;
            const h = M.komsu(D, x, y, d);
            if (!h) continue;
            const k = h.y * W + h.x;
            if (gor.has(k) || gov.has(k) || kap.has(k)) continue;
            gor.add(k); Q.push([h.x, h.y, ilk || d]);
        }
    }
    return null;
}
const karar = new WeakMap();   // aynı hücrede, aynı soru ve meyvelerle "dümdüz" kararı değişmez: her karede yeniden aranmaz
function botla(D, ayar = {}) {
    if (D.durum === 'bekle') { const d = (D.soru && yolBul(D, D.dugum[0].x, D.dugum[0].y, D.dugum[0].d, hedefKume(D, ayar), ayar.yanlis)) || M.YONLER.find((q) => !(q.x === -D.dugum[0].d.x && q.y === -D.dugum[0].d.y) && M.hedef(D, q)); M.yon(D, d); return; }
    if (D.durum !== 'yuru' || D.sira.length || D.p < 0.5) return;
    const h = M.hedef(D), k = karar.get(D);
    if (!h || (k && k[0] === D.dugum[0] && k[1] === D.soru && k[2] === D.meyveler.length)) return;
    const d = yolBul(D, h.x, h.y, D.yon, hedefKume(D, ayar), ayar.yanlis) || guvenli(D, h);
    if (d && (d.x !== D.yon.x || d.y !== D.yon.y)) M.yon(D, d); else karar.set(D, [D.dugum[0], D.soru, D.meyveler.length]);
}
const hedefKume = (D, a) => new Set(D.meyveler.filter((m) => m.dogru === !a.yanlis).map((m) => m.y * D.W + m.x));
/** Meyve yokken: en geniş boşluğa */
function guvenli(D, h) {
    let en = null, eb = -1;
    for (const d of M.YONLER) {
        if (d.x === -D.yon.x && d.y === -D.yon.y) continue;
        let x = h.x, y = h.y, n = 0;
        const gov = new Set(D.dugum.slice(0, D.boy).map((q) => q.y * D.W + q.x)), mey = new Set(D.meyveler.map((q) => q.y * D.W + q.x));
        for (; n < 6; n++) { const k = M.komsu(D, x, y, d); if (!k || (D.B.kendi && gov.has(k.y * D.W + k.x)) || mey.has(k.y * D.W + k.x)) break; x = k.x; y = k.y; }
        if (n > eb) { eb = n; en = d; }
    }
    return en;
}
function yerDenetle(D, ad) {
    const W = D.W, H = D.H, m = D.meyveler;
    bak(m.filter((q) => q.dogru).length === 1, `${ad}: doğru meyve sayısı ${m.filter((q) => q.dogru).length}`);
    bak(new Set(m.map((q) => q.deger)).size === m.length && new Set(m.map((q) => q.tur)).size === m.length, `${ad}: aynı değer ya da aynı meyve`);
    const gov = new Set(D.B.kendi ? D.dugum.slice(1, D.boy).map((n) => n.y * W + n.x) : []), U = M.uzaklik(D, gov);
    for (const q of m) {
        const k = q.y * W + q.x;
        bak(U.has(k) && U.get(k) >= (D.p < 0.1 ? 3 : 4), `${ad}: meyve başa yakın ya da ulaşılamaz (${U.get(k)})`);
        bak(q.x > 0 && q.y > 0 && q.x < W - 1 && q.y < H - 1, `${ad}: meyve kenarda`);
        bak(!D.dugum.slice(0, D.boy).some((n) => n.x === q.x && n.y === q.y), `${ad}: meyve gövdede`);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) bak(!D.engel.has(k + a * W + b) && !D.tunel.has(k + a * W + b), `${ad}: meyve engele bitişik`);
        for (const r of m) if (r !== q) bak(Math.hypot(r.x - q.x, r.y - q.y) >= 3, `${ad}: iki meyve yakın`);
    }
}

let eksik = 0, konan = 0, enSic = 0;
const sure = [];
for (const dik of [false, true]) for (const b0 of B.BOLUMLER) for (let t = 1; t <= 3; t++) {
    const b = dik ? M.cevirBolum(b0) : b0, D = kur(b, t * 131 + b0.bahce * 7 + b0.sira), ad = `${b.kod}${dik ? ' dik' : ''} #${t}`;
    let n = 0, once = null;
    while (D.durum !== 'bitti' && D.durum !== 'yandi' && n < 60 * 400) {
        botla(D);
        M.ilerle(D, 1 / 60); n++;
        for (const o of D.olaylar) if (o.t === 'soru') { if (n > 1 || !once) yerDenetle(D, ad); konan += D.meyveler.length; eksik += b.meyve - D.meyveler.length; }
        D.olaylar.length = 0;
        // akıcılık: görünen baş bir karede hiç hücre sıçramaz; dönüşte de en çok köşeyi keser (kenar ve tünel geçişi dışında)
        const y = M.bas(D), v = D.durum === 'bitis' ? 9 : b.hiz;
        if (once && D.durum === 'yuru' && once.durum === 'yuru') {
            const u = Math.hypot(y.x - once.x, y.y - once.y);
            if (u < 2 && y.delik === undefined && !once.delik) enSic = Math.max(enSic, u), bak(u <= v / 60 * 1.05 + 0.05, `${ad}: baş ${u.toFixed(3)} hücre sıçradı`);
        }
        once = { x: y.x, y: y.y, durum: D.durum, delik: y.delik };
    }
    bak(D.durum === 'bitti', `${ad}: bot bitiremedi (${D.durum}, doğru ${D.dogru}, yaprak ${D.yaprak}, ${(n / 60).toFixed(0)} sn)`);
    bak(D.dogru === B.HEDEF && D.boy === b.boy + B.HEDEF - Math.min(D.yanlis, 99) || D.yanlis > 0, `${ad}: boy ${D.boy}`);
    if (!dik) sure.push([b.kod, n / 60]);
}
bak(eksik / (konan + eksik) < 0.02, `istenen meyvelerin %${(eksik / (konan + eksik) * 100).toFixed(1)}'i konamadı`);

/* ---------------- yanlış ve çarpma ---------------- */
for (const i of [0, 7, 12, 17, 22]) {
    const D = kur(B.BOLUMLER[i], 77 + i);
    let n = 0, enaz = 99;
    while (D.yanlis < 10 && D.durum !== 'yandi' && n++ < 60 * 300) { botla(D, { yanlis: true }); M.ilerle(D, 1 / 60); enaz = Math.min(enaz, D.boy); D.olaylar.length = 0; }
    bak(D.yanlis >= 10 && D.durum !== 'yandi' && enaz >= 3, `${B.BOLUMLER[i].kod}: on yanlış → ${D.durum}, yanlış ${D.yanlis}, en kısa ${enaz}`);
}
{
    // duvara dümdüz: her çarpmada bir yaprak, 3 hücre geri, sonra komut bekler; üçüncüde biter
    const b = B.BOLUMLER[15], D = kur({ ...b, harita: b.harita.map((r) => r.replace(/u/g, '.')) }, 9), yer = [];
    D.meyveler = []; D.okuma = 0;
    M.yon(D, { x: 1, y: 0 });
    for (let n = 0; n < 60 * 40 && D.durum !== 'yandi'; n++) {
        M.ilerle(D, 1 / 60); D.meyveler = [];
        if (D.durum === 'bekle') { yer.push([D.dugum[0].x, D.yaprak, D.koruma]); M.yon(D, D.yon); if (yer.length > 3) break; D.koruma = 0; }
    }
    bak(D.durum === 'yandi' && yer.length === 2 && yer[0][0] === 9 && yer[0][1] === 2 && yer[1][1] === 1 && yer[0][2] === M.KORUMA, `çarpma sırası ${JSON.stringify(yer)} ${D.durum}`);
    // koruma sürerken duvar yaprak almaz; dönünce yoluna gider
    const E = kur({ ...b, harita: b.harita.map((r) => r.replace(/u/g, '.')) }, 9);
    M.yon(E, { x: 1, y: 0 }); E.koruma = 99; E.okuma = 0;
    for (let n = 0; n < 60 * 8; n++) { M.ilerle(E, 1 / 60); }
    bak(E.durum === 'dayan' && E.yaprak === 3, 'korumada duvar yaprak aldı'); M.yon(E, { x: 0, y: -1 }); M.ilerle(E, 0.5);
    bak(E.durum === 'yuru' && E.dugum[0].y < 4, 'korumada duvardan dönemedi');
    // duvara değdikten hemen sonra dönen kurtulur
    const F = kur({ ...b, harita: b.harita.map((r) => r.replace(/u/g, '.')) }, 9);
    F.okuma = 0; M.yon(F, { x: 1, y: 0 }); while (F.durum !== 'dayan') { M.ilerle(F, 1 / 240); F.meyveler = []; }
    M.ilerle(F, 0.08); M.yon(F, { x: 0, y: 1 }); M.ilerle(F, 0.3);
    bak(F.yaprak === 3 && F.durum === 'yuru' && F.dugum[0].y === 5, 'son anda dönüş kurtarmadı');
    // soru okunurken çit yaprak götürmez: Kıvrık durup başını içeri çeker, istediği kadar bekler; okuma bitince çarpma yine sayılır
    const G = kur({ ...b, harita: b.harita.map((r) => r.replace(/u/g, '.')) }, 9);
    M.yon(G, { x: 1, y: 0 }); G.meyveler = [];
    bak(G.okuma === b.oku && b.oku > 3 && G.koruma === 0, `okuma süresi ${G.okuma}`);
    for (let n = 0; n < 60 * 20; n++) M.ilerle(G, 1 / 60);
    bak(G.durum === 'dayan' && G.yaprak === 3 && M.bas(G).x < 12.2, `okurken çit: ${G.durum}, yaprak ${G.yaprak}, baş ${M.bas(G).x}`);
    M.yon(G, { x: 0, y: 1 }); M.yon(G, { x: 1, y: 0 }); G.okuma = 0; M.ilerle(G, 1.2);
    bak(G.yaprak === 2, 'okuma bitince çit yaprak götürmedi');
    // Kıvrık'ı hücre hücre dizer (baştan kuyruğa); son 3 hücre iz: geri kaymaya yer
    const diz = (L) => { const D = kur({ ...b, harita: b.harita.map((r) => r.replace(/u/g, '.')) }, 9); D.dugum = L.map(([x, y], i) => { const q = L[i + 1] || [2 * x - L[i - 1][0], 2 * y - L[i - 1][1]]; return { x, y, gx: x, gy: y, d: { x: x - q[0], y: y - q[1] } }; }); return Object.assign(D, { boy: L.length - 3, yon: D.dugum[0].d, durum: 'yuru', meyveler: [], sorucu: null, okuma: 9 }); };
    // okurken gövdesine çarpan yaprak vermez: geri kayar ve yön bekler; okuma bitince aynı çarpma bir yaprak götürür
    for (const okuma of [9, 0]) {
        const Y = diz([[6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [1, 4], [1, 5], [1, 6], [1, 7], [2, 7], [3, 7]]), O = [];
        Y.okuma = okuma;
        for (const [x, y] of [[0, 1], [-1, 0], [0, -1]]) { const n0 = Y.dugum[0]; while (Y.dugum[0] === n0) M.ilerle(Y, 1 / 120); M.yon(Y, { x, y }); }
        for (let n = 0; n < 60 * 3; n++) { M.ilerle(Y, 1 / 60); O.push(...Y.olaylar.map((o) => o.t)); Y.olaylar.length = 0; }
        bak(Y.durum === 'bekle' && Y.yaprak === (okuma ? 3 : 2) && O.includes('carp') === !okuma && Y.koruma === M.KORUMA && M.YONLER.some((d) => M.yon({ ...Y, dugum: Y.dugum.slice(), sira: [], kay: { x: 0, y: 0 }, olaylar: [] }, d)), `gövdeye çarpma (okuma ${okuma}): ${Y.durum}, yaprak ${Y.yaprak}, olaylar ${O.join(' ')}, baş ${Y.dugum[0].x},${Y.dugum[0].y}`);
    }
    // köşede açık tek yönü kendi gövdesi kapatıyorsa kilitlenmez: yaprak vermeden geri kayar, sonra yön kabul eder
    const Z = diz([[11, 0], [10, 0], [9, 0], [9, 1], [10, 1], [11, 1], [12, 1], [12, 2], [12, 3], [12, 4], [12, 5], [12, 6], [12, 7]]);
    M.ilerle(Z, 3);
    bak(Z.durum === 'bekle' && Z.yaprak === 3 && M.YONLER.some((d) => M.yon({ ...Z, dugum: Z.dugum.slice(), sira: [], kay: { x: 0, y: 0 }, olaylar: [] }, d)), `gövdeyle kapanan köşe: ${Z.durum}, yaprak ${Z.yaprak}, baş ${Z.dugum[0].x},${Z.dugum[0].y}`);
}
/* ---------------- dönüş ---------------- */
{
    const D = kur(B.BOLUMLER[1], 4); D.meyveler = [];
    M.yon(D, { x: 1, y: 0 });
    bak(M.yon(D, { x: -1, y: 0 }) === false && M.yon(D, { x: 1, y: 0 }) === false, 'ters ya da aynı yön kabul edildi');
    M.ilerle(D, 0.05);
    bak(D.p > 0 && M.yon(D, { x: 0, y: -1 }) && D.yon.y === -1 && !D.sira.length, 'hücre ortasından yeni çıkınca hemen dönmedi');
    bak(M.yon(D, { x: -1, y: 0 }) && D.yon.y === -1 && D.sira.length === 1, 'U dönüşünün ikinci yarısı sıraya girmedi');
    while (D.dugum[0].y !== 3) M.ilerle(D, 1 / 120);
    bak(D.yon.x === -1 && D.dugum[0].x === 4, `U dönüşü ${D.dugum[0].x},${D.dugum[0].y}`);
    while (D.p < 0.6) M.ilerle(D, 1 / 240);
    M.yon(D, { x: 0, y: -1 }); M.yon(D, { x: 1, y: 0 }); bak(M.yon(D, { x: 0, y: 1 }) === false && D.sira.length === 2, 'kuyruk ikiden fazla aldı');
}
/* ---------------- kare hızı ---------------- */
for (const i of [0, 12, 23]) {
    const son = [30, 60, 144].map((hz) => {
        const D = kur({ ...B.BOLUMLER[i] }, 21); let t = 0; const T = [[0, { x: 1, y: 0 }], [0.9, { x: 0, y: -1 }], [1.6, { x: -1, y: 0 }], [2.5, { x: 0, y: 1 }]];
        while (t < 3.2 - 1e-9) { let dt = Math.min(1 / hz, 3.2 - t); if (T.length && T[0][0] <= t + 1e-9) M.yon(D, T.shift()[1]); else if (T.length) dt = Math.min(dt, T[0][0] - t); M.ilerle(D, dt); t += dt; }
        const y = M.yol(D, D.p); return [y.x, y.y, D.zaman, D.boy];
    });
    bak(son.every((s) => s.every((v, k) => Math.abs(v - son[1][k]) < 0.01)), `${B.BOLUMLER[i].kod}: kare hızı sonucu değiştirdi ${JSON.stringify(son)}`);
}
/* ---------------- gövde çizim yolu: kopukluk yok ---------------- */
for (const i of [3, 13, 22]) {
    const D = kur(B.BOLUMLER[i], 5);
    for (let n = 0; n < 60 * 60 && D.durum !== 'bitti'; n++) {
        botla(D); M.ilerle(D, 1 / 60); D.olaylar.length = 0;
        let o = null;
        for (let d = 0; d < D.boy - 1; d += 0.1) {
            const y = M.yol(D, D.p - d), t = y.delik === undefined && o && o.delik === undefined;
            if (t) { let dx = Math.abs(y.x - o.x), dy = Math.abs(y.y - o.y); if (dx > D.W / 2) dx = D.W - dx; if (dy > D.H / 2) dy = D.H - dy; bak(Math.hypot(dx, dy) < 0.13, `${B.BOLUMLER[i].kod}: gövde koptu ${dx.toFixed(2)},${dy.toFixed(2)}`); }
            o = y;
        }
    }
}
/* ---------------- rastgele giriş ---------------- */
for (const b of B.BOLUMLER) for (let t = 0; t < 3; t++) {
    const r = zar(900 + t * 31 + b.bahce * 5 + b.sira), D = kur(b, 50 + t);
    let bekle = 0;
    for (let n = 0; n < 60 * 45 && D.durum !== 'bitti' && D.durum !== 'yandi'; n++) {
        if (r() < 0.08) M.yon(D, M.YONLER[Math.floor(r() * 4)]);
        M.ilerle(D, r() < 0.02 ? 0.05 : 1 / 60); D.olaylar.length = 0;
        bekle = D.durum === 'bekle' || D.durum === 'dayan' ? bekle + 1 : 0;
        const y = M.yol(D, D.p);
        bak(Number.isFinite(y.x + y.y + D.p) && D.boy >= 3 && D.dugum.length >= D.boy - 1 && D.sira.length <= 2 && bekle < 60 * 20, `${b.kod}: bozuk durum ${D.durum} p=${D.p} boy=${D.boy} dugum=${D.dugum.length}`);
        if (D.engel.has(D.dugum[0].y * D.W + D.dugum[0].x)) bak(false, `${b.kod}: baş engelin içinde`);
    }
}
/* ---------------- denetim turu 1: kilit, tahmin edilebilirlik, öndeki meyve, zorluk ---------------- */
/** Kurala dokunmadan sorar: şu an bu yöne basılsa kabul edilir miydi */
const kopya = (D, ek) => ({ ...D, dugum: D.dugum.slice(), sira: D.sira.slice(), meyveler: D.meyveler.slice(), kay: { ...D.kay }, geri: D.geri && { ...D.geri }, ara: D.ara && { ...D.ara }, ugur: D.ugur && { ...D.ugur }, olaylar: [], ...ek });
const kabul = (D) => M.YONLER.filter((d) => M.yon(kopya(D), d));
const bekliyor = (D) => D.durum === 'bekle' || (D.durum === 'dayan' && D.nazik && !D.ugurda);   // yalnız çocuğun komutuyla kımıldar
/** Haritada çıkmaz hücre yok: nereden girilirse girilsin geri dönmeden bir çıkış var */
for (const b of B.BOLUMLER) {
    const D = kur(b, 1);
    for (let y = 0; y < D.H; y++) for (let x = 0; x < D.W; x++) if (!D.engel.has(y * D.W + x)) for (const d of M.YONLER) {
        const h = M.komsu(D, x, y, d);
        if (h) bak(M.YONLER.some((q) => !(q.x === -d.x && q.y === -d.y) && M.komsu(D, h.x, h.y, q)), `${b.kod}: ${h.x},${h.y} çıkmaz`);
    }
}
{
    // çarpıp geri kaydıktan sonra köşeye giren Kıvrık açık yöne dönebilir (dört köşe, iki geliş yönü, 4. ve 5. bahçe)
    let n = 0;
    for (const b0 of B.BOLUMLER.slice(15)) for (const k of [1, -1]) for (const a of [1, -1]) for (const eksen of [0, 1]) for (const sirada of [false, true]) {
        const b = eksen ? M.cevirBolum(b0) : b0, D = kur({ ...b, harita: b.harita.map((r) => r.replace(/[^S]/g, '.')) }, 3 + n++);
        const kx = k > 0 ? D.W - 1 : 0, ky = a > 0 ? D.H - 1 : 0, ileri = { x: k, y: 0 }, yan = { x: 0, y: a };
        D.ugur = null; D.sorucu = null; D.meyveler = [];
        D.dugum = Array.from({ length: D.boy }, (_, i) => ({ x: kx - k * (2 + i), y: ky, gx: kx - k * (2 + i), gy: ky, d: ileri }));
        Object.assign(D, { durum: 'bekle', yon: ileri, p: 0, koruma: M.KORUMA });
        M.yon(D, ileri);
        while (D.dugum[0].x !== kx) M.ilerle(D, 1 / 120);
        if (sirada) { while (D.p < 0.45) M.ilerle(D, 1 / 240); }
        M.yon(D, yan);
        for (let i = 0; i < 60; i++) M.ilerle(D, 1 / 60);
        const K = kabul(D);
        bak(!bekliyor(D) || K.length > 0, `${b0.kod}: köşede (${kx},${ky}) hiçbir yön kabul edilmedi, açık: ${M.YONLER.filter((d) => M.acik(D, d)).length}`);
        const y0 = D.yaprak; let o = M.bas(D), sic = 0; M.yon(D, { x: 0, y: -a });
        for (let i = 0; i < 60; i++) { M.ilerle(D, 1 / 60); const y = M.bas(D); sic = Math.max(sic, Math.hypot(y.x - o.x, y.y - o.y)); o = y; }
        bak(sic < 0.3, `${b0.kod}: köşeden dönerken baş ${sic.toFixed(2)} hücre sıçradı`);
        bak(D.durum === 'yuru' && D.yaprak === y0 && Math.abs(D.dugum[0].y - ky) >= 1, `${b0.kod}: köşeden çıkamadı (${D.durum})`);
    }
}
{
    // rastgele basan bot: komut beklenen hiçbir duruşta dört yön birden geri çevrilmez. Beklerken hiçbir şey değişmediği için yönler duruş başlarken bir kez sorulur.
    // Oyunların yarısında okuma süresi hiç bitmez: her çit durdurur, yaprak gitmez; aynı sürede kat kat çok duruş görülür.
    const kilit = {}; let oyun = 0, durus = 0, enUzun = 0;
    B.BOLUMLER.forEach((b, i) => {
        for (let t = 0, T = b.kapali ? 160 : 40; t < T; t++) {
            const r = zar(t * 77 + i * 1313 + 5), D = M.kur(b, r, { sorucu: B.sorucu(b, r) }), sik = 0.04 + 0.16 * r(), hep = t % 2 > 0;
            let yok = 0, once = ''; oyun++;
            for (let n = 0; n < 30 * (hep ? 40 : 60) && D.durum !== 'bitti' && D.durum !== 'yandi'; n++) {
                if (hep) D.okuma = 99;
                if (r() < sik) M.yon(D, M.YONLER[Math.floor(r() * 4)]);
                M.ilerle(D, 1 / 30); D.olaylar.length = 0;
                if (D.durum !== 'bekle' && D.durum !== 'dayan') { yok = 0; once = ''; continue; }
                if (once === D.durum && !yok && bekliyor(D)) continue;
                if (once !== D.durum) durus++;
                once = D.durum;
                if (kabul(D).length) { yok = 0; continue; }
                yok += 1 / 30; enUzun = Math.max(enUzun, yok);
                if (bekliyor(D) || yok > 2) { const g = b.bahce + 1; kilit[g] = (kilit[g] || 0) + 1; break; }
            }
        }
    });
    bak(oyun >= 2000 && durus > 15000 && !Object.keys(kilit).length, `kilit: ${oyun} oyunda bahçe başına ${JSON.stringify(kilit)} (${durus} duruş)`);
    console.log(`kilit: ${oyun} rastgele oyun, ${durus} duruş, hiçbir yön kabul edilmeyen: ${Object.values(kilit).reduce((a, v) => a + v, 0)} (uğur böceği önündeyken en uzun ${enUzun.toFixed(2)} sn)`);
}
{
    // doğru yanıt hesap yapmadan seçilemez: en küçük / ortanca / en büyük hep aynı sıklıkta
    const satir = [];
    for (const b of B.BOLUMLER) {
        const say = Array(b.meyve).fill(0); let n = 0, orta = 0;
        for (let t = 0; t < 500; t++) {
            const S = B.sorucu(b, zar(t * 211 + b.bahce * 17 + b.sira));
            for (let i = 0; i < B.HEDEF; i++) {
                const q = S.sonraki(b.meyve), L = q.secenek.slice().sort((x, y) => x - y), o = L.reduce((x, y) => x + y, 0) / L.length; n++;
                say[L.indexOf(q.y)]++;
                if (L.slice().sort((x, y) => Math.abs(x - o) - Math.abs(y - o))[0] === q.y) orta++;
                if (i === 2) S.yanlis(q);
            }
        }
        const pay = say.map((v) => v / n), e = 1 / b.meyve;
        satir.push(`${b.kod} ${pay.map((v) => (v * 100).toFixed(0)).join('/')}`);
        bak(pay.every((v) => v > e * 0.8 && v < e * 1.2), `${b.kod}: doğru yanıtın sırası (küçükten büyüğe) %${pay.map((v) => (v * 100).toFixed(0)).join(' / ')}`);
        if (b.meyve > 2) bak(orta / n < e * 1.6, `${b.kod}: ortalamaya en yakın sayı %${(orta / n * 100).toFixed(0)} doğru`);
    }
    console.log('doğru yanıtın sırası (küçükten büyüğe, %): ' + satir.join(' · '));
}
{
    // soru gelince hiçbir şeye basılmazsa 3 sn içinde meyve yutulmaz (yanlış da doğru da: öndeki meyve ipucu vermesin), yaprak da gitmez
    const satir = [];
    for (let g = 0; g < 5; g++) {
        let n = 0, yanlis = 0, dogru = 0, giden = 0;
        for (const b of B.BOLUMLER.slice(g * 5, g * 5 + 5)) for (let t = 0; t < 10; t++) {
            const D = kur(b, 700 + t * 19 + b.sira); D.olaylar.length = 0;
            for (let k = 0; k < 30 * 120 && D.durum !== 'bitti' && D.durum !== 'yandi'; k++) {
                botla(D); M.ilerle(D, 1 / 30);
                for (const o of D.olaylar) if (o.t === 'soru' && D.durum === 'yuru') for (const sira of [D.sira.slice(), []]) {
                    const E = kopya(D, { sira, ugur: null, sorucu: null }); n++;
                    for (let i = 0; i < 90 && !bekliyor(E); i++) { M.ilerle(E, 1 / 30); const y = E.olaylar.find((q) => q.t === 'ye'); if (y) { if (y.dogru) dogru++; else yanlis++; break; } }
                    if (E.yaprak < D.yaprak) giden++;
                }
                D.olaylar.length = 0;
            }
        }
        satir.push(`${(100 * yanlis / n).toFixed(1)}`);
        bak(giden === 0, `bahçe ${g + 1}: dokunmadan 3 sn içinde ${n} sorunun ${giden} tanesinde yaprak gitti`);
        bak(n > 500 && yanlis / n < 0.003 && dogru / n < 0.01, `bahçe ${g + 1}: dokunmadan 3 sn içinde yanlış meyve %${(100 * yanlis / n).toFixed(1)}, doğru %${(100 * dogru / n).toFixed(1)} (${n} soru)`);
    }
    console.log(`dokunmadan 3 sn içinde yutulan yanlış meyve, bahçe 1-5: %${satir.join(' / ')}`);
}
/* Çocuk gibi oynayan bot (denetçinin modeli): soruyu okurken yolunu bilmez, önünü her hücrede "gor" olasılıkla fark eder, tuşu "tepki" kadar sapar. */
function cocuk(b, tohum, { dusun, tepki, gor, bilme }) {
    const r = zar(tohum), D = M.kur(b, r, { sorucu: B.sorucu(b, r) }), W = D.W, dt = 1 / 30;
    let t = 0, biliyor = dusun, sanilan = null, emir = [], son = null;
    const bfs = (x0, y0, yon0, m) => {
        const kap = new Set(D.meyveler.filter((q) => q !== m).map((q) => q.y * W + q.x)), Q = [[x0, y0, null]], gz = new Set([y0 * W + x0]);
        if (D.B.kendi) D.dugum.slice(0, D.boy - 1).forEach((n) => kap.add(n.y * W + n.x));
        for (let q = 0; q < Q.length; q++) for (const d of M.YONLER) {
            const [x, y, ilk] = Q[q];
            if (!ilk && d.x === -yon0.x && d.y === -yon0.y) continue;
            const h = M.komsu(D, x, y, d), k = h && h.y * W + h.x;
            if (!h || gz.has(k) || kap.has(k)) continue;
            if (h.x === m.x && h.y === m.y) return ilk || d;
            gz.add(k); Q.push([h.x, h.y, ilk || d]);
        }
        return null;
    };
    for (let n = 0; n < 30 * 600 && D.durum !== 'bitti' && D.durum !== 'yandi'; n++) {
        t += dt;
        while (emir.length && t >= emir[0].t) M.yon(D, emir.shift().d);
        const bil = t > biliyor, m = bil && D.meyveler.length ? D.meyveler.find((q) => q.no === sanilan) || D.meyveler[0] : null;
        if (bekliyor(D) && !emir.length && bil) {
            const b0 = D.dugum[0], ters = (d) => d.x === -b0.d.x && d.y === -b0.d.y;
            emir.push({ t: t + 0.5, d: (m && bfs(b0.x, b0.y, b0.d, m)) || M.YONLER.find((d) => !ters(d) && M.acik(D, d)) || M.YONLER[0] });
        }
        if (D.durum === 'yuru' && !emir.length && !D.sira.length && D.dugum[0] !== son) {
            const h = M.hedef(D); son = D.dugum[0];
            if (h) {
                const y = m && bfs(h.x, h.y, D.yon, m);
                if (y) { if (y.x !== D.yon.x || y.y !== D.yon.y) emir.push({ t: t + Math.max(0, 0.08 + (r() + r() - 1) * tepki), d: y }); } else {
                    const kotu = (k) => !k || (D.B.kendi && !k.tunel && D.dugum.slice(0, D.boy - 1).some((q) => q.x === k.x && q.y === k.y)) || D.meyveler.some((q) => q.x === k.x && q.y === k.y);
                    const bos = (d, en) => { let q = h, v = 0; for (; v < en; v++) { q = M.komsu(D, q.x, q.y, d); if (kotu(q)) break; } return v; }, u = bos(D.yon, 4);
                    if (u < 3 && r() < gor) { const A = M.YONLER.filter((d) => d.x * D.yon.x + d.y * D.yon.y === 0).map((d) => [d, bos(d, 6)]).sort((a, c) => c[1] - a[1]); if (A[0][1] > u) emir.push({ t: t + r() * tepki, d: A[0][0] }); }
                }
            }
        }
        M.ilerle(D, dt);
        for (const o of D.olaylar) if (o.t === 'soru') { biliyor = t + dusun * (0.5 + r()); const dg = r() < bilme, L = D.meyveler.filter((q) => q.dogru === dg); sanilan = (L[Math.floor(r() * L.length)] || D.meyveler[0]).no; }
        D.olaylar.length = 0;
    }
    return D.durum === 'bitti';
}
{
    // ilk denemede bitirme: 3 → 4 → 5. bahçe basamak basamak zorlaşır, birden değil
    const COCUK = { dikkatli: { N: 10, dusun: 4, tepki: 0.15, gor: 0.85, bilme: 0.95 }, orta: { N: 20, dusun: 6, tepki: 0.25, gor: 0.65, bilme: 0.85 }, zorlanan: { N: 20, dusun: 9, tepki: 0.35, gor: 0.45, bilme: 0.7 } };
    const EN_AZ = { dikkatli: [0.9, 0.9, 0.8], orta: [0.88, 0.75, 0.6], zorlanan: [0.75, 0.55, 0.4] };
    for (const [ad, a] of Object.entries(COCUK)) {
        const L = B.BOLUMLER.map((b, i) => { let n = 0; if (i < 10) return 1; for (let t = 0; t < a.N; t++) n += cocuk(b, i * 1000 + t * 7 + 1, a); return n / a.N; });   // 1. ve 2. bahçede eşik yok, koşulmaz
        const G = [0, 1, 2, 3, 4].map((g) => L.slice(g * 5, g * 5 + 5).reduce((x, y) => x + y, 0) / 5), yz = (v) => (v * 100).toFixed(0);
        console.log(`çocuk modeli, ${ad}: ilk denemede bitirme, bahçe 3-5: %${G.slice(2).map(yz).join(' / ')} · 4. bahçe bölüm bölüm %${L.slice(15, 20).map(yz).join(' / ')} · 5. bahçe %${L.slice(20).map(yz).join(' / ')}`);
        [2, 3, 4].forEach((g) => bak(G[g] >= EN_AZ[ad][g - 2], `${ad}: bahçe ${g + 1} ilk denemede %${yz(G[g])}, en az %${yz(EN_AZ[ad][g - 2])} olmalı`));
        for (const g of [3, 4]) bak(G[g - 1] - G[g] <= 0.25, `${ad}: ${g}. bahçeden ${g + 1}. bahçeye %${yz(G[g - 1])} → %${yz(G[g])} birden düşüyor`);
        if (ad !== 'zorlanan') bak(L[15] >= 0.7, `${ad}: 4-1 ilk denemede %${yz(L[15])}, en az %70 olmalı`);
    }
}
const ort = sure.reduce((t, s) => t + s[1], 0) / sure.length;
console.log(`${gecen} denetim geçti, ${hata} hata · ${sayi} soru · bot bölüm süresi ort. ${ort.toFixed(0)} sn · başın bir karede en uzun yolu ${enSic.toFixed(3)} hücre · konamayan meyve %${(eksik / (konan + eksik) * 100).toFixed(2)}`);
process.exit(hata ? 1 : 0);
