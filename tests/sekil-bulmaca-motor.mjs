/* ============================================
   Şekil Bulmaca — kural motoru testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • 6 bölüm × 3 tahta × 400 tohum: parça sayısı = oyuk sayısı, oyuklar binmez ve tahtadan taşmaz, her parça ≥ 22 birim (320 px'te 56 px)
     • 1. bölümde kare ile dikdörtgen birlikte gelmez, 2. bölümde kare/dikdörtgen ve daire/oval yan yana öğretilir ve on şeklin hepsi görünür
     • 4. bölümde yanlış boy oturmaz · 5. bölümde her parça ters gelir, en çok 3 dokunuşla döner · bakışımlı açı doğru sayılır
     • 4. bölümde parça tepside de gerçek boyundadır: göze güvenen çocuk her ekranda doğru oyuğu bulur
     • aynı yanlış yıldız için bir kez, yardım için her seferinde sayılır: ikincisinde doğru yer parlar, yönü tersse el döndürmeyi gösterir
     • 6. bölümde hedefin bütün dizilişleri (elle sayılan sayı), her diziliş alanın ≥ %98'ini örter; hangi sırayla konursa konsun kilitlenmez
     • kusursuz robot hep 3 yıldız; rastgele basan robot her bölümü bitirir ama 1 yıldız alır
   Çalıştırma: node tests/sekil-bulmaca-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../js/games/sekil-bulmaca-motor.js');

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else { hata++; if (hata < 25) console.error('  ✗ ' + ne); } };
const TOHUM = 400, ENAZ = 22;
const cok = (y) => M.cevir(M.SEKIL[y.sekil].cevre, y.boy, y.don, y.x, y.y);
const kutusu = (P) => ({ x0: Math.min(...P.map((p) => p[0])), y0: Math.min(...P.map((p) => p[1])), x1: Math.max(...P.map((p) => p[0])), y1: Math.max(...P.map((p) => p[1])) });
/** İki çokgen arasındaki en kısa uzaklık; biri ötekinin içindeyse 0. */
function aralik(A, B) {
    if (A.some((p) => M.icinde(B, p[0], p[1])) || B.some((p) => M.icinde(A, p[0], p[1]))) return 0;
    let en = 1e9;
    for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) {
        const a = Q[i], b = Q[(i + 1) % Q.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        en = Math.min(en, Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]));
    }
    return en;
}

// ---- şekiller
for (const [ad, s] of Object.entries(M.SEKIL)) {
    bak(Math.abs(s.cevre.reduce((t, p) => t + p[0], 0)) < 1e9 && s.cevre.length >= 20, ad + ': çevre noktaları');
    bak(M.alan(s.cevre) > s.alan * 0.96 && M.alan(s.cevre) <= s.alan * 1.001, ad + ': yuvarlatma alanı bozmaz');
    if (s.bakisim && s.bakisim < 360) {                                   // bakışım açısı gerçekten kendine götürür, yarısı götürmez
        const fark = (d) => { const P = s.P, Q = M.cevir(P, 1, d); return Math.max(...Q.map((q) => Math.min(...P.map((p) => Math.hypot(p[0] - q[0], p[1] - q[1]))))); };
        bak(fark(s.bakisim) < 0.02, ad + ': bakışım ' + s.bakisim); bak(fark(s.bakisim / 2) > 0.02 || ad === 'oval', ad + ': yarım bakışım farklı');
    }
}
bak(M.esAci('kare', 0, 270) && !M.esAci('kare', 45, 0) && M.esAci('daire', 13, 0) && M.esAci('dikdortgen', 180, 0) && !M.esAci('kalp', 180, 0) && M.esAci('ucgen', 120, 0) && !M.esAci('ucgen', 90, 0), 'eş açı');

// ---- 6. bölümün dizilişleri elle sayılanla aynı, her biri hedefi örter
const SAYI = { kare_ucgen: 2, kare_dik: 2, kare_kare: 1, kare_karma: 4, daire_yarim: 2, daire_ceyrek: 4, altigen_yamuk: 3, altigen_eskenar: 2, altigen_karma: 12, ucgen_yamuk: 3, ucgen_karma: 3 };
for (const t in M.TARIF) for (const S of [48, 56, 82, 98]) {
    const [ad, P] = M.TARIF[t], D = M.dizilisler(ad, S, P.map((p) => [p[0], p[1] * S]));
    bak(D.length === SAYI[t], `${t} @${S}: ${D.length} diziliş ≠ ${SAYI[t]}`);
    const h = M.cevir(M.SEKIL[ad].cevre, S, 0);
    for (const L of D) {
        const Q = L.map(cok); let ic = 0, orten = 0, cift = 0;
        for (let x = -S; x < S; x += S / 60) for (let y = -S; y < S; y += S / 60) if (M.icinde(h, x, y)) { ic++; const n = Q.filter((q) => M.icinde(q, x, y)).length; if (n) orten++; if (n > 1) cift++; }
        bak(orten / ic >= 0.98, `${t}: örtme ${(orten / ic).toFixed(3)}`); bak(cift / ic < 0.004, `${t}: binme ${(cift / ic).toFixed(3)}`);
    }
}

// ---- tahtalar
const r = M.rastgele(20261224), gorulen = new Set(), yerPay = {};
for (let no = 1; no <= 6; no++) for (let t = 0; t < TOHUM; t++) {
    const B = M.bolum(no, r), ne = `${no}. bölüm`;
    bak(B.length === 3, ne + ': 3 tahta');
    bak(new Set(B.map((T) => T.parcalar.map((p) => p.sekil + p.boy.toFixed(0) + (T.oyuncak || '')).sort().join() + JSON.stringify(T.oyuklar.map((o) => o.x | 0)))).size === 3, ne + ': aynı tahta arka arkaya gelmez');
    for (const T of B) {
        const P = T.parcalar, O = T.oyuklar;
        if (T.tur === 'oyuk') bak(P.length === O.length, ne + ': parça = oyuk'); else bak(O.reduce((s, o) => s + o.diziler[0].length, 0) === P.length && O.every((o) => o.diziler.every((d) => d.length === o.diziler[0].length)), ne + ': parça = yer');
        bak(P.length >= (no === 6 ? 3 : 3) && P.length <= 6, ne + ': parça sayısı ' + P.length);
        const C = O.map(cok);
        C.forEach((c, i) => {
            const k = kutusu(c); bak(k.x0 >= 2 && k.y0 >= 2 && k.x1 <= M.W - 2 && k.y1 <= M.H - 2, `${ne} ${T.oyuncak || ''} ${O[i].sekil}: tahtadan taşıyor ${JSON.stringify(k)}`);
            for (let j = i + 1; j < C.length; j++) if (t < 60 || T.oyuncak) { const u = aralik(c, C[j]); bak(u >= 1.8, `${ne} ${T.oyuncak || ''} ${O[i].sekil}/${O[j].sekil}: aralık ${u.toFixed(2)}`); }
        });
        for (const p of P) { const k = kutusu(cok({ ...p, x: 0, y: 0 })); bak(Math.max(k.x1 - k.x0, k.y1 - k.y0) >= ENAZ, `${ne} ${p.sekil}: küçük parça ${p.boy.toFixed(1)}`); bak(/^#[0-9A-F]{6}$/i.test(p.renk), 'renk'); }
        if (T.tur === 'oyuk') for (const p of P) { const u = O.filter((o) => M.uyuyor(p, o)); const es = P.filter((q) => q.sekil === p.sekil && Math.abs(q.boy - p.boy) < 1e-6 && (p.adim || Math.abs(q.don - p.don) < 1e-6)).length; bak(u.length === es && es === (T.oyuncak === 'robot' && p.sekil === 'daire' ? 2 : 1), `${ne}: ${p.sekil} yalnız kendi oyuğuna uyar (robotun iki tekerleği eştir)`); }
        if (T.tur === 'oyuk' && P.length === 3) { const i = P.findIndex((p) => p.id === 0); yerPay[i] = (yerPay[i] || 0) + 1; }
        if (no === 1) bak(!(P.some((p) => p.sekil === 'kare') && P.some((p) => p.sekil === 'dikdortgen')), '1. bölüm: kare ve dikdörtgen birlikte');
        if (no === 5) for (const p of P) {
            const o = O.find((x) => M.uyuyor(p, x));
            if (!p.adim) { bak(p.sekil === 'daire', '5. bölüm: dönmeyen yalnız daire'); continue; }
            bak(!M.esAci(p.sekil, p.don, o.don), '5. bölüm: parça ters gelir'); let n = 0; const q = { ...p };
            while (!M.esAci(q.sekil, q.don, o.don) && n < 9) { M.dondur(q); n++; }
            bak(n >= 1 && n <= 3, `5. bölüm: ${p.sekil} ${n} dokunuş`);
        }
        if (no === 4) for (const p of P) for (const o of O) if (p.sekil === o.sekil && p.id !== o.id) bak(Math.abs(p.boy - o.boy) / Math.min(p.boy, o.boy) > 0.25, '4. bölüm: boylar gözle ayrılır');
    }
    if (no === 2) { const S = B.map((T) => T.parcalar.map((p) => p.sekil)); bak(S.some((s) => s.includes('kare') && s.includes('dikdortgen')) && S.some((s) => s.includes('daire') && s.includes('oval')), '2. bölüm: ikizler yan yana'); bak(new Set(S.flat()).size === 10, '2. bölüm: on şeklin hepsi'); }
    if (no === 3) B.forEach((T) => gorulen.add(T.oyuncak));
}
bak(gorulen.size === Object.keys(M.OYUNCAK).length, '3. bölüm: bütün oyuncaklar sırayla gelir');
const top3 = yerPay[0] + yerPay[1] + yerPay[2]; for (const i of [0, 1, 2]) bak(yerPay[i] / top3 > 0.2, `tepside ilk oyuğun parçası ${i}. yerde payı ${(yerPay[i] / top3).toFixed(2)}`);

// ---- yerleşim: on iki ekranda her tahtanın bütün parçaları tepsiye sığar, binmez, en küçüğü bile görünür kalır
for (const [E, Y, alt] of [[1366, 712, 84], [1366, 569, 80], [1920, 889, 130], [2560, 1244, 180], [1280, 664, 80], [768, 968, 84], [1024, 712, 62], [390, 724, 64], [360, 584, 56], [320, 512, 48], [844, 344, 60], [568, 274, 36], [320, 398, 35]]) {
    let enKucuk = 1e9, enAzOran = 1;
    for (let no = 1; no <= 6; no++) for (let t = 0; t < 8; t++) for (const T of M.bolum(no, r)) {
        const y = M.yerlesim(T, E, Y), ne = `${E}x${Y} ${no}. bölüm ${T.oyuncak || ''}`; if (!y) { bak(false, ne + ': yerleşim yok'); continue; }
        const K = T.parcalar.map((p, i) => { const k = M.parcaKutusu(p), w = Math.max(y.enAz, k.w * y.u * y.s), h = Math.max(y.enAz, k.h * y.u * y.s); return { x0: y.Y[i][0] - w / 2, x1: y.Y[i][0] + w / 2, y0: y.Y[i][1] - h / 2, y1: y.Y[i][1] + h / 2 }; });
        for (let i = 0; i < K.length; i++) { bak(K[i].x0 >= y.tepsi.x + 6 && K[i].x1 <= y.tepsi.x + y.tepsi.w - 6 && K[i].y0 >= y.tepsi.y + 6 && K[i].y1 <= y.tepsi.y + y.tepsi.h - 6, ne + ': parça tepside'); for (let j = 0; j < i; j++) bak(Math.min(K[i].x1, K[j].x1) - Math.max(K[i].x0, K[j].x0) < 0.5 || Math.min(K[i].y1, K[j].y1) - Math.max(K[i].y0, K[j].y0) < 0.5, ne + ': parçalar biner'); }
        const c = Math.min(...T.parcalar.map(M.capi)) * y.u * y.s; if (c < enKucuk) enKucuk = c; enAzOran = Math.min(enAzOran, y.s);
        bak(c >= alt, `${ne}: en küçük parça ${c.toFixed(0)} px < ${alt}`);
        if (no === 4) {                                                    // "Boyuna bak": tepside gördüğü boya en yakın oyuk, parçanın kendi oyuğudur
            bak(y.s >= 0.97, `${ne}: tepside parça küçültülmüş (${y.s.toFixed(2)})`);
            for (const p of T.parcalar) { const s = T.oyuklar.filter((o) => o.sekil === p.sekil).reduce((a, b) => (Math.abs(b.boy - p.boy * y.s) < Math.abs(a.boy - p.boy * y.s) ? b : a)); bak(s.id === p.id, `${ne}: ${p.ad} tepside ${s.ad} gibi görünüyor`); }
        }
    }
    if (process.env.OLCU) console.log(`${E}x${Y}: en küçük parça ${enKucuk.toFixed(0)} px, en küçük tepsi ölçeği ${enAzOran.toFixed(2)}`);
}

// ---- yanlış boy, yanlış yön, yanlış şekil; aynı yanlış ikinci kez sayılmaz; oyuk dışı bırakmak yanlış değildir
{
    const [T] = M.bolum(4, r), k = T.parcalar.slice().sort((a, b) => a.boy - b.boy), o = (p) => T.oyuklar.find((x) => M.uyuyor(p, x));
    let s = M.deneOyuk(T, k[0], o(k[2]).id); bak(s.s === 'boy' && s.yeni && k[0].yanlis === 1 && !k[0].yer, 'küçük parça büyük oyuğa oturmaz');
    bak(M.yardim(T, k[0]) === '', 'ilk yanlışta yardım yok');
    s = M.deneOyuk(T, k[0], o(k[2]).id); bak(!s.yeni && k[0].yanlis === 1, 'aynı yanlış ikinci kez sayılmaz');
    bak(M.yardim(T, k[0]) === 'yer' && M.yardim(T, k[1]) === '', 'aynı yanlış iki kez: o parçanın yeri parlar, ötekilerinki parlamaz');
    bak(M.deneOyuk(T, k[2], o(k[0]).id).s === 'boy', 'büyük parça küçük oyuğa oturmaz');
    bak(M.dene(T, k[1], -30, -30, 5).s === 'bos' && k[1].yanlis === 0, 'tahta dışı bırakış yanlış sayılmaz');
    const [m0, m1] = M.orta(o(k[1])); bak(M.dene(T, k[1], m0 + k[1].boy * 0.45, m1 + k[1].boy * 0.45, 9).s === 'oturdu', 'kıyısına bırakılan parça yerine oturur');
    bak(M.deneOyuk(T, k[1], o(k[1]).id).s === 'bos', 'oturan parça yeniden konmaz');
}

{
    const [T] = M.bolum(5, r), p = T.parcalar.find((q) => q.adim), o = T.oyuklar.find((x) => M.uyuyor(p, x)), dis = T.oyuklar.find((x) => x.sekil !== p.sekil);
    M.deneOyuk(T, p, o.id); const s = M.deneOyuk(T, p, o.id); bak(s.s === 'yon' && p.yanlis === 1 && M.yardim(T, p) === 'cevir', 'ters yönde ikinci deneme: döndürme gösterilir');
    M.deneOyuk(T, p, dis.id); bak(M.yardim(T, p) === 'yer', 'yanlış oyuk: doğru oyuk parlar');
    M.deneOyuk(T, p, o.id); bak(M.yardim(T, p) === 'cevir', 'yeniden ters yön: döndürme gösterilir');
    while (!M.esAci(p.sekil, p.don, o.don)) M.dondur(p);
    bak(M.yardim(T, p) === 'yer' && M.deneOyuk(T, p, o.id).s === 'oturdu' && M.yardim(T, p) === '', 'yönü düzelince oyuk parlar, oturunca yardım biter');
}
{
    const [T] = M.bolum(6, r), p = T.parcalar[0], o = T.oyuklar.find((x) => !M.yerler(T, p).some((y) => y.oyuk === x.id));
    M.deneOyuk(T, p, o.id, o.x, o.y, 5); M.deneOyuk(T, p, o.id, o.x, o.y, 5); bak(p.yanlis === 1 && M.yardim(T, p) === 'yer', '6. bölüm: aynı yanlış iki kez, yeri parlar');
}

// ---- robotlar
function oyna(no, kural) {
    const B = M.bolum(no, r); let adim = 0;
    for (const T of B) while (!M.bitti(T) && adim++ < 4000) kural(T);
    return { bitti: B.every(M.bitti), ...M.sonuc(B) };
}
const bosta = (T) => T.parcalar.filter((p) => !p.yer), rs = (L) => L[Math.floor(r() * L.length)];
const usta = (T) => { const p = rs(bosta(T)), y = rs(M.yerler(T, p)); if (!y) { bak(false, 'usta tıkandı'); throw new Error('tıkandı'); } if (p.adim) while (!M.esAci(p.sekil, p.don, y.don)) M.dondur(p); const m = M.orta(y), e = M.dene(T, p, m[0], m[1], 8); bak(e.s === 'oturdu', 'usta oturtamadı: ' + e.s + ' ' + p.sekil); };
const rastgele = (T) => {
    const p = rs(bosta(T)); if (p.adim && r() < 0.6) { M.dondur(p); return; }
    const o = rs(T.oyuklar.filter((x) => !x.dolu)), k = M.kutu(o.sekil, o.boy, o.don);
    M.deneOyuk(T, p, o.id, o.x + k.x0 + r() * (k.x1 - k.x0), o.y + k.y0 + r() * (k.y1 - k.y0), 8);
};
for (let no = 1; no <= 6; no++) {
    for (let i = 0; i < 150; i++) { const s = oyna(no, usta); bak(s.bitti && s.yildiz === 3, `${no}. bölüm: usta ${s.yildiz} yıldız`); }
    const Y = [0, 0, 0, 0]; let n = 0;
    for (let i = 0; i < 1500; i++) { const s = oyna(no, rastgele); if (!s.bitti) n++; Y[s.yildiz]++; }
    console.log(`${no}. bölüm rastgele robot: bitiremeyen ${n} · 1 yıldız %${(Y[1] / 15).toFixed(1)} · 2 yıldız %${(Y[2] / 15).toFixed(1)} · 3 yıldız %${(Y[3] / 15).toFixed(1)}`);
    bak(n === 0, `${no}. bölüm: rastgele robot takıldı`); bak(Y[1] / 1500 > 0.85, `${no}. bölüm: rastgele robot 1 yıldız alır`); bak(Y[3] / 1500 < 0.02, `${no}. bölüm: rastgele robot 3 yıldız alamaz`);
}
bak(M.yildiz(6, 6) === 3 && M.yildiz(5, 6) === 2 && M.yildiz(4, 6) === 1 && M.yildiz(9, 10) === 3, 'yıldız eşikleri');
console.log(hata ? `✗ ${hata} hata, ${gecen} geçti` : `✓ Şekil Bulmaca motoru: ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
