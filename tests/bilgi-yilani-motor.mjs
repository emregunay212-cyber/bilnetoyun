/* ============================================
   Bilgi Yılanı — kural, soru ve bölüm testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
     • soru bankası: her satır hesaplanır; yanıt tek, tam sayı, yanlışlar ayrı ve artı
     • bot 25 bölümü iki yönde (13 × 9 ve 9 × 13) baştan sona bitirir
     • her meyve ulaşılır: baştan ≥ 4 adım, birbirinden ≥ 3 hücre, engele/kenara bitişik değil, gövdede değil
     • on yanlış üst üste oyunu bitirmez, boy 3'ün altına inmez; çarpma 3 hücre geri + koruma
     • akıcılık: iki karede hücre sıçraması yok; 30 / 60 / 144 Hz aynı sürede aynı yerde
     • rastgele girişte kilitlenme ve bozuk durum yok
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
function botla(D, ayar = {}) {
    if (D.durum === 'bekle') { const d = (D.soru && yolBul(D, D.dugum[0].x, D.dugum[0].y, D.dugum[0].d, hedefKume(D, ayar), ayar.yanlis)) || M.YONLER.find((q) => !(q.x === -D.dugum[0].d.x && q.y === -D.dugum[0].d.y) && M.hedef(D, q)); M.yon(D, d); return; }
    if (D.durum !== 'yuru' || D.sira.length || D.p < 0.5) return;
    const h = M.hedef(D);
    if (!h) return;
    const d = yolBul(D, h.x, h.y, D.yon, hedefKume(D, ayar), ayar.yanlis) || guvenli(D, h);
    if (d && (d.x !== D.yon.x || d.y !== D.yon.y)) M.yon(D, d);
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
    D.meyveler = [];
    M.yon(D, { x: 1, y: 0 });
    for (let n = 0; n < 60 * 40 && D.durum !== 'yandi'; n++) {
        M.ilerle(D, 1 / 60); D.meyveler = [];
        if (D.durum === 'bekle') { yer.push([D.dugum[0].x, D.yaprak, D.koruma]); M.yon(D, D.yon); if (yer.length > 3) break; D.koruma = 0; }
    }
    bak(D.durum === 'yandi' && yer.length === 2 && yer[0][0] === 9 && yer[0][1] === 2 && yer[1][1] === 1 && yer[0][2] === M.KORUMA, `çarpma sırası ${JSON.stringify(yer)} ${D.durum}`);
    // koruma sürerken duvar yaprak almaz; dönünce yoluna gider
    const E = kur({ ...b, harita: b.harita.map((r) => r.replace(/u/g, '.')) }, 9);
    M.yon(E, { x: 1, y: 0 }); E.koruma = 99;
    for (let n = 0; n < 60 * 8; n++) { M.ilerle(E, 1 / 60); }
    bak(E.durum === 'dayan' && E.yaprak === 3, 'korumada duvar yaprak aldı'); M.yon(E, { x: 0, y: -1 }); M.ilerle(E, 0.5);
    bak(E.durum === 'yuru' && E.dugum[0].y < 4, 'korumada duvardan dönemedi');
    // duvara değdikten hemen sonra dönen kurtulur
    const F = kur({ ...b, harita: b.harita.map((r) => r.replace(/u/g, '.')) }, 9);
    M.yon(F, { x: 1, y: 0 }); while (F.durum !== 'dayan') { M.ilerle(F, 1 / 240); F.meyveler = []; }
    M.ilerle(F, 0.08); M.yon(F, { x: 0, y: 1 }); M.ilerle(F, 0.3);
    bak(F.yaprak === 3 && F.durum === 'yuru' && F.dugum[0].y === 5, 'son anda dönüş kurtarmadı');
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
const ort = sure.reduce((t, s) => t + s[1], 0) / sure.length;
console.log(`${gecen} denetim geçti, ${hata} hata · ${sayi} soru · bot bölüm süresi ort. ${ort.toFixed(0)} sn · başın bir karede en uzun yolu ${enSic.toFixed(3)} hücre · konamayan meyve %${(eksik / (konan + eksik) * 100).toFixed(2)}`);
process.exit(hata ? 1 : 0);
