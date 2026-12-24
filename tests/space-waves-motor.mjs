/* ============================================
   Space Waves "Işık Rotası" — kural testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
     • soru bankası: 10 konu × 11, dört ayrı şık, uzunluk sınırları, marka adı ve emoji yok; rotada yalnız o rotanın konusu sorulur
     • doğru şık her yere eşit düşer, aynı yere art arda en çok iki kez
     • her rota kusursuz pilotla çarpmadan uçulur; ilk engel 520 birim sonra; ışık topları alınabilir yerde
     • robotlar: rastgele basan geçemez, %75 bilen çocuk geçer (varsayılan 60 deneme; DENEME=1000 ile plan ölçüsü)
     • hız ekran tazelemesine bağlı değil; üst-alt kenar kalkan götürmez; dokunmayan ilk arayı kayıpsız geçer
     • kalkan, geri taşıma, iniş kapısı, yıldız, gizli kolaylık, Sonsuz Uçuş ve skoru
     • Sonsuz Uçuş'ta bilmek işe yarar: doğru yanıt kalkan ya da ışık verir, yanlış vermez; kaçırılan soru iki kapı sonra yine gelir
     • rastgele girişte oyun kilitlenmez
   Çalıştırma: node tests/space-waves-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
const gerek = createRequire(import.meta.url);
const M = gerek('../js/games/space-waves-motor.js'), { KONULAR, SORULAR } = gerek('../js/games/space-waves-questions.js');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const DENEME = +process.env.DENEME || 60;

/* ---------- soru bankası ---------- */
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
const MARKA = /google|word|excel|chrome|windows|microsoft|apple|android|iphone|youtube|instagram|whatsapp|zoom|scratch|minecraft|roblox|facebook|tiktok|gmail|firefox|safari|edge|paint/i;
bak(KONULAR.length === 10 && SORULAR.length === 110, 'banka 10 konu × 11 soru değil: ' + SORULAR.length);
bak(new Set(SORULAR.map((s) => s.id)).size === 110 && new Set(SORULAR.map((s) => s.s.toLocaleLowerCase('tr'))).size === 110, 'yinelenen soru var');
for (let k = 1; k <= 10; k++) bak(SORULAR.filter((s) => s.k === k).length === 11, `${k}. konuda 11 soru yok`);
for (const s of SORULAR) {
    const hepsi = [s.s, ...s.o, s.n].join(' ');
    bak(s.o.length === 4 && new Set(s.o.map((x) => x.toLocaleLowerCase('tr'))).size === 4, s.id + ': dört ayrı şık yok');
    bak(s.s.length <= 62 && s.n.length <= 62 && s.o.every((x) => x.length <= 26), s.id + ': yazı uzun');
    bak(/[?]$/.test(s.s) && /[.]$/.test(s.n), s.id + ': soru ya da neden noktalaması');
    bak(!EMOJI.test(hepsi) && !MARKA.test(hepsi), s.id + ': emoji ya da marka');
    bak(s.id.startsWith(s.k + '-'), s.id + ': konu numarası uymuyor');
}
{   // rotada yalnız o konunun soruları; beşi ayrı; kaçırılandan en çok biri öne alınır, görülmemiş önce gelir
    let kotu = 0;
    for (let t = 0; t < 500; t++) {
        const rnd = M.rasgele(t), k = 1 + t % 10, B = SORULAR.filter((s) => s.k === k), gor = M.karistir(B, rnd).slice(0, t % 12).map((s) => s.id), yan = gor.slice(0, 3);
        const L = M.rotaSorulari(SORULAR, k, { gor, yan }, rnd), yeni = L.filter((s) => !gor.includes(s.id)).length;
        if (L.length !== 5 || new Set(L).size !== 5 || L.some((s) => s.k !== k)) kotu++;
        if (gor.length && !L.some((s) => yan.includes(s.id))) kotu++;
        if (yeni < Math.min(gor.length ? 4 : 5, 11 - gor.length)) kotu++;
    }
    bak(!kotu, 'rota soruları: ' + kotu + ' tohumda yanlış');
}
{   // şık yeri
    const say = [0, 0, 0, 0], gecmis = [], rnd = M.rasgele(9);
    let ust = 0, bozuk = 0;
    for (let i = 0; i < 4000; i++) {
        const s = SORULAR[i % 110], q = M.sikla(s, rnd, gecmis);
        say[q.dogru]++;
        if (q.sik[q.dogru] !== s.o[0] || new Set(q.sik).size !== 4) bozuk++;
        if (i > 1 && gecmis[i] === gecmis[i - 1] && gecmis[i] === gecmis[i - 2]) ust++;
    }
    bak(!bozuk && !ust, `şık karıştırma: ${bozuk} bozuk, ${ust} kez üç art arda aynı yer`);
    bak(say.every((n) => n > 880 && n < 1120), 'doğru şık eşit dağılmıyor: ' + say);
    console.log('  doğru şıkkın yeri:', say.map((n) => '%' + (n / 40).toFixed(1)).join(' '));
}

/* ---------- robotlar ---------- */
function hedef(L, x, y, bak_) {
    const on = L.filter((o) => (o.c ? o.x + o.c : o.x + o.w) > x - 10 && o.x < x + bak_);
    if (!on.length) return 210;
    const x0 = Math.min(...on.map((o) => o.x)), g = on.filter((o) => o.x < x0 + 60);
    if (g[0].c) {
        const o = g[0], ust = o.y - o.c, alt = 420 - o.y - o.c;
        if (y < o.y - 6 && ust > 80) return ust / 2 + 8;
        if (y > o.y + 6 && alt > 80) return 420 - alt / 2 - 8;
        return ust > alt ? ust / 2 : 420 - alt / 2;
    }
    if (g.length === 2) return (Math.max(...g.map((o) => (o.a === 0 ? o.b : 0))) + Math.min(...g.map((o) => (o.a > 0 ? o.a : 420)))) / 2;
    return g[0].a === 0 ? (g[0].b + 420) / 2 : g[0].a / 2;
}
/** Aynı yol çok robotla uçulur: üretilmiş aralar saklanır. */
const YOLLAR = new Map();
function yollar(r, t) {
    const a = r + '/' + t;
    if (!YOLLAR.has(a)) YOLLAR.set(a, [0, 1, 2, 3, 4].map((k) => { const y = M.araUret(M.ROTA[r - 1], t, k); return { uzun: y.uzun, engel: y.engel, isik: [], halka: [] }; }));
    return YOLLAR.get(a).slice();
}
/** Rotayı bir robotla baştan sona oynar. kip: { tip, gecikme, pay, ara }, bilgi: ilk soruşta bilme olasılığı. */
function oyna(ayar, kip, bilgi, tohum) {
    const u = M.ucus(ayar), rnd = M.rasgele(tohum ^ 0x5bd1e995);
    let H = [], sonra = 0.2 + rnd() * 0.4, sure = 0;
    for (let i = 0; i < 60 * 900; i++) {
        if (u.durum === 'indi' || u.durum === 'bitti') return Object.assign(u, { sure });
        if (u.durum === 'soru') {
            const p = u.inisSoru ? (bilgi <= 0.25 ? bilgi : Math.min(1, bilgi + 0.2)) : bilgi;
            M.yanit(u, rnd() < p); M.gecir(u); H = [];
        } else if (u.durum === 'bekle') M.dokun(u);
        else if (kip.tip !== 'hic' && (u.durum === 'uc' || (u.durum === 'duz' && u.sayac > 0.45))) {
            const L = u.aralar[u.k].engel, hiz = M.hizi(u);
            if (kip.tip === 'kusursuz') {
                if (i % 6 === 0) { const k = M.pilotKarar(L, hiz, u); if (u.durum === 'duz' ? M.pilotKarar(L, hiz, { x: u.x, y: u.y, vy: -51, yon: -1, t: u.t }).iyi : k.cevir) M.dokun(u); }
            } else {
                sonra -= M.ADIM;
                if (kip.tip === 'rastgele') { if (sonra <= 0) { M.dokun(u); sonra = 0.15 + rnd() * 0.75; } } else {
                    H.push(hedef(L, u.x, u.y, 420));
                    const f = H[Math.max(0, H.length - 1 - Math.round(kip.gecikme * 60))] - (u.y + u.vy * 0.20);
                    if (sonra <= 0 && Math.abs(f) > kip.pay && (Math.sign(f) !== u.yon || u.durum === 'duz')) { M.dokun(u); sonra = kip.ara * (0.7 + rnd() * 0.8); }
                }
            }
        }
        const onceki = u.durum;
        M.adim(u);
        if (onceki === 'uc' || onceki === 'duz' || onceki === 'suzul') sure += M.ADIM;
        u.olay.length = 0;
    }
    return Object.assign(u, { neden: 'KİLİT', sure });
}

/* ---------- yol: pilot, ilk engel, ışıklar ---------- */
{
    let carpan = 0, erken = 0, uzakIsik = 0, isikEngelde = 0, yildizsiz = 0, ilkBos = 0, yeni = 0;
    const N = Math.max(20, Math.round(DENEME / 5));
    for (let r = 1; r <= 10; r++) for (let t = 0; t < N; t++) {
        const u = oyna({ rota: r, tohum: t * 13 + r }, { tip: 'kusursuz' }, 1, t);
        carpan += u.vurus; if (u.durum !== 'indi' || M.yildiz(u) !== 3) yildizsiz++;
        for (let k = 0; k < 5; k++) {
            const a = M.araUret(M.ROTA[r - 1], t * 13 + r, k), X = a.engel.map((o) => o.x);
            if (X.some((x) => x < 520 || x > a.uzun - 260)) erken++;
            for (const o of [...a.isik, ...a.halka]) { if (M.deger(a.engel, o.x, o.y, o.x / M.ROTA[r - 1].hiz, 0) >= 0) isikEngelde++; if (o.y < 18 || o.y > 402) uzakIsik++; }
            if (k === 0 && r === 1 && a.engel.length) ilkBos++;
            const ye = M.ROTA[r - 1].yeni;
            if (k === 0 && ['sutun', 'gecit', 'salinan'].includes(ye) && a.engel.some((o) => o.tur !== ye)) yeni++;
            if (k === 0 && ye === 'halka' && !a.halka.length) yeni++;
        }
    }
    bak(!carpan && !yildizsiz, `kusursuz pilot: ${carpan} çarpma, ${yildizsiz} rotada 3 yıldız yok (${N * 10} rota)`);
    bak(!erken, 'ilk engel 520\'den önce ya da kapıya yakın: ' + erken);
    bak(!isikEngelde && !uzakIsik, `ışık: ${isikEngelde} engelin içinde, ${uzakIsik} kenarda`);
    bak(!ilkBos && !yeni, `ilk ara: ${ilkBos} dolu, yeni öğe ${yeni} kez tanıtılmadı`);
}
{   // kenar kalkan götürmez; hiç dokunmayan ilk arayı kayıpsız geçer; dokunmadan bekleyen hiçbir şey kaybetmez
    let kayip = 0;
    for (let t = 0; t < 50; t++) {
        const u = M.ucus({ rota: 1, tohum: t });
        for (let i = 0; i < 1800; i++) M.adim(u);
        if (u.durum !== 'bekle' || u.x !== 0 || u.y !== 210) kayip++;
        M.dokun(u);
        while (u.durum !== 'soru') M.adim(u);
        if (u.vurus || u.kalkan !== 3 || !u.olay.includes('kenar')) kayip++;
    }
    bak(!kayip, 'dokunmayan çocuk ilk arada kayıp yaşıyor: ' + kayip);
}

/* ---------- robotların geçme oranı ---------- */
const KIP = { rastgele: [{ tip: 'rastgele' }, 0.25, (g) => g < 5], hic: [{ tip: 'hic' }, 0.25, (g) => g < 6],
    acemi: [{ tip: 'cocuk', gecikme: 0.34, pay: 34, ara: 0.45 }, 0.6, (g) => g >= 55], cocuk: [{ tip: 'cocuk', gecikme: 0.26, pay: 26, ara: 0.36 }, 0.75, (g) => g >= 83], iyi: [{ tip: 'cocuk', gecikme: 0.16, pay: 18, ara: 0.25 }, 0.95, (g) => g >= 97] };
for (const ad in KIP) {
    const [kip, bilgi, olmali] = KIP[ad], Y = [], V = [];
    let kilit = 0, top = 0, su = 0;
    for (let r = 1; r <= 10; r++) {
        let g = 0, v = 0;
        for (let i = 0; i < DENEME; i++) { const u = oyna({ rota: r, tohum: i % 25, aralar: yollar(r, i % 25) }, kip, bilgi, i * 97 + r); if (u.neden === 'KİLİT') kilit++; g += u.durum === 'indi'; v += u.vurus; su += u.sure; }
        Y.push(100 * g / DENEME); V.push(v / DENEME); top += g;
    }
    const ort = 100 * top / DENEME / 10;
    console.log(`  ${ad.padEnd(9)} iner %${ort.toFixed(1)} (rotalar ${Y.map((y) => y.toFixed(0)).join(' ')}), çarpma ${V.map((x) => x.toFixed(1)).join(' ')}, uçuş ${(su / DENEME / 10).toFixed(0)} sn`);
    bak(olmali(ort) && !kilit, `${ad}: iniş %${ort.toFixed(1)}, kilit ${kilit}`);
    // tek rotada örnek payı bırakılır (200 denemede standart sapma ~%3)
    const pay = 100 * 3 * Math.sqrt(0.2 / DENEME);
    bak(Y.every((y) => olmali(y) || olmali(y + (ort > 50 ? pay : -pay))), `${ad}: bir rota sınırın dışında: ${Y.map((y) => y.toFixed(0))}`);
}

/* ---------- hız ekrandan bağımsız: sayfadaki biriktirici ile aynı ---------- */
{
    const kos = (hz) => {
        const u = M.ucus({ rota: 1, tohum: 3 });
        let birik = 0, s = 0; const vurus = [0.05, 1.2, 2.3, 3.1, 4.4, 5.2, 6.6];
        M.dokun(u);
        for (let i = 0; i < hz * 8; i++) { birik += Math.min(0.05, 1 / hz); while (birik >= M.ADIM - 1e-9) { if (vurus.length && s >= vurus[0]) { M.dokun(u); vurus.shift(); } M.adim(u); s += M.ADIM; birik -= M.ADIM; } }
        return u;
    };
    const T = [30, 60, 120, 144].map(kos);
    bak(T.every((u) => Math.abs(M.yolu(u) - M.yolu(T[1])) <= 150 / 60 + 0.01 && Math.abs(u.y - T[1].y) <= 3), 'uçuş ekran hızına bağlı: ' + T.map((u) => M.yolu(u).toFixed(1) + '/' + u.y.toFixed(1)).join(' '));
}

/* ---------- kalkan, geri taşıma, iniş kapısı, yıldız ---------- */
{
    const u = M.ucus({ rota: 9, tohum: 4 });
    M.dokun(u);
    let tasi = 0, carp = 0, geldi = 0;
    for (let i = 0; i < 60 * 400 && u.durum !== 'bitti'; i++) { M.adim(u); for (const o of u.olay) { if (o === 'tasi') { tasi++; bak(u.kalkan <= 0, 'kalkan bitmeden taşıma'); } if (o === 'carpti') carp++; if (o === 'geldi') { geldi++; bak(u.x === 0 && u.kalkan === 3, 'kapıya dönünce kalkan dolmadı'); } } u.olay.length = 0; if (u.durum === 'soru') { M.yanit(u, false); M.gecir(u); } }
    bak(u.durum === 'bitti' && (u.neden === 'yakit' || (tasi === 2 && geldi === 2 && carp === 9)), `taşıma en çok 2: ${tasi}, çarpma ${carp}, neden ${u.neden}`);
}
function kapilar(cevaplar, inis) {                              // engellere bakmadan yalnız kapılar
    const u = M.ucus({ rota: 1, tohum: 1 });
    u.aralar.forEach((a) => { a.engel = []; });
    M.dokun(u);
    const O = [];
    for (let i = 0; i < 60 * 300 && u.durum !== 'indi' && u.durum !== 'bitti'; i++) {
        if (u.durum === 'soru') { bak(!M.dokun(u) && !M.gecir(u), 'soruda dokunuş ya da yanıtsız geçiş işledi'); M.yanit(u, u.inisSoru ? inis : cevaplar[u.k]); bak(!M.yanit(u, true), 'bir soru iki kez yanıtlandı'); M.gecir(u); u.aralar.forEach((a) => { if (a) a.engel = []; }); }
        M.adim(u); O.push(...u.olay); u.olay.length = 0;
    }
    return { u, O };
}
{
    const D = true, Y = false;
    let s = kapilar([D, D, D, D, D]);
    bak(s.u.durum === 'indi' && s.u.yakit === 5 && M.yildiz(s.u) === 3 && s.O.includes('acildi') && s.O.filter((o) => o === 'kapi').length === 5, 'hepsi doğru: iniş kapısı kendiliğinden açılmalı, 3 yıldız');
    s = kapilar([D, Y, D, D, D], D);
    bak(s.u.durum === 'indi' && s.u.yakit === 5 && M.yildiz(s.u) === 2 && s.O.filter((o) => o === 'kapi').length === 6, 'bir yanlış: iniş kapısında yeniden sorulur, 2 yıldız');
    s = kapilar([D, Y, D, D, D], Y);
    bak(s.u.durum === 'indi' && s.u.yakit === 4, '4 yakıt geçer');
    s = kapilar([Y, Y, D, D, D], D);
    bak(s.u.durum === 'indi' && s.u.yakit === 4, 'iki yanlış, inişte bildi: 4 yakıt geçer');
    s = kapilar([Y, Y, D, D, D], Y);
    bak(s.u.durum === 'bitti' && s.u.neden === 'yakit' && s.u.yakit === 3, '3 yakıt geçmez');
    bak(M.yildiz({ dogru: 5, vurus: 1 }) === 3 && M.yildiz({ dogru: 5, vurus: 2 }) === 2 && M.yildiz({ dogru: 4, vurus: 0 }) === 2 && M.yildiz({ dogru: 5, vurus: 5 }) === 1, 'yıldız kuralı');
}
{   // gizli kolaylık
    const a = M.ucus({ rota: 5, tohum: 2 }), b = M.ucus({ rota: 5, tohum: 2, kolay: 2 }), c = M.ucus({ rota: 5, tohum: 2, kolay: 9 });
    bak(Math.abs(b.r.hiz - a.r.hiz * 0.88) < 0.01 && Math.abs(b.r.bosluk - a.r.bosluk * 1.16) < 0.01 && Math.abs(c.r.hiz - a.r.hiz * 0.82) < 0.01, 'kolaylık oranı');
}

/* ---------- Sonsuz Uçuş ---------- */
{
    let hizli = 0, enUzak = 0, kilit = 0; const skorlar = [];
    for (let t = 0; t < 40; t++) {
        const u = oyna({ mod: 'sonsuz', tohum: t }, { tip: 'cocuk', gecikme: 0.26, pay: 26, ara: 0.36 }, 0.75, t);
        if (u.neden !== 'kalkan' && u.neden !== 'KİLİT') kilit++;
        bak(M.skor(u) === Math.floor(M.yolu(u) / 10) + u.isik * 10, 'skor formülü');
        hizli = Math.max(hizli, M.hizi(u)); enUzak = Math.max(enUzak, u.k); skorlar.push(M.skor(u));
    }
    bak(!kilit && hizli <= 244.01, 'Sonsuz Uçuş kalkan bitince biter, hız en çok 244');
    skorlar.sort((a, b) => a - b);
    console.log(`  Sonsuz Uçuş (çocuk robotu): skor ortancası ${skorlar[20]}, en iyi ${skorlar[39]}, en uzak kapı ${enUzak}`);
    const u = M.ucus({ mod: 'sonsuz', tohum: 1 }); M.dokun(u);
    let n = 0; while (u.durum !== 'bitti' && n++ < 60 * 600) { M.adim(u); if (u.durum === 'soru') { M.yanit(u, false); M.gecir(u); } }
    bak(u.durum === 'bitti' && u.donus === 0 && u.vurus - u.dogru >= 3, 'Sonsuz Uçuş\'ta geri taşıma yok');
    const rnd = M.rasgele(3), sorulan = []; let kotu = 0;
    for (let i = 0; i < 20; i++) { const s = M.sonsuzSoru(SORULAR, i, sorulan, rnd); if (s.k !== 1 + Math.floor(i / 2) || sorulan.includes(s.id)) kotu++; sorulan.push(s.id); }
    bak(!kotu, 'Sonsuz Uçuş soruları 1. konudan 10. konuya zorlaşır, yinelenmez');
}
{   // Sonsuz Uçuş'ta yanıtın karşılığı: kalkanlar tamken ışık, eksikken yarım yarım kalkan; yanlışta hiçbiri
    const kapida = (u, dogru) => { u.durum = 'soru'; u.yanitli = false; const once = [u.kalkan, u.isik]; M.yanit(u, dogru); return [u.odul, u.kalkan - once[0], u.isik - once[1], u.dolum]; };
    const es = (a, b) => JSON.stringify(a) === JSON.stringify(b), u = M.ucus({ mod: 'sonsuz', tohum: 2 });
    bak(es(kapida(u, true), ['isik', 0, 5, 0]), 'kalkanlar tamken doğru: +5 ışık');
    bak(es(kapida(u, false), ['', 0, 0, 0]), 'kalkanlar tamken yanlış: ödül yok');
    u.kalkan = 1;
    bak(es(kapida(u, true), ['dolum', 0, 0, 1]) && es(kapida(u, false), ['', 0, 0, 1]) && es(kapida(u, true), ['kalkan', 1, 0, 0]), 'iki doğru bir kalkan doldurur, aradaki yanlış yarımı bozmaz');
    const r = M.ucus({ rota: 3, tohum: 2 }); r.kalkan = 2;
    bak(es(kapida(r, true), ['kalkan', 1, 0, 0]) && r.yakit === 1 && es(kapida(r, true), ['', 0, 0, 0]) && r.yakit === 2, 'rotada her doğru yakıt verir, eksik kalkanı doldurur');
    // kaçırılan soru iki kapı sonra bir kez daha gelir
    const rnd = M.rasgele(6), kacan = [{ id: '1-3', n: 1 }], S = [1, 2, 3, 4].map((n) => M.sonsuzSoru(SORULAR, n, ['1-3'], rnd, n === 1 ? [] : kacan).id);
    bak(S[2] === '1-3' && S[0] !== '1-3' && S[1] !== '1-3' && S[3] !== '1-3' && !kacan.length, 'kaçırılan soru iki kapı sonra: ' + S);
    // aynı elle bilen, bilmeyenden belirgin ileri gider: okumadan basmak yetmez
    const orta = (bilgi) => { const L = []; for (let t = 0; t < 40; t++) L.push(M.skor(oyna({ mod: 'sonsuz', tohum: t }, { tip: 'cocuk', gecikme: 0.26, pay: 26, ara: 0.36 }, bilgi, t))); return L.sort((a, b) => a - b)[20]; };
    const [hic, cok, hep] = [0, 0.75, 1].map(orta);
    console.log(`  Sonsuz Uçuş, aynı el: hiç bilmeyen ${hic}, %75 bilen ${cok}, hepsini bilen ${hep}`);
    bak(hep >= hic * 1.4 && cok >= hic * 1.2, 'Sonsuz Uçuş\'ta bilmek yeterince işe yaramıyor');
}

/* ---------- rastgele giriş kilitlemez ---------- */
{
    let kotu = 0;
    for (let t = 0; t < 60; t++) {
        const rnd = M.rasgele(t + 77), u = M.ucus({ mod: t % 3 ? 'rota' : 'sonsuz', rota: 1 + t % 10, tohum: t, kolay: t % 4 });
        for (let i = 0; i < 20000 && u.durum !== 'indi' && u.durum !== 'bitti'; i++) {
            if (rnd() < 0.08) M.dokun(u);
            if (rnd() < 0.02) M.yanit(u, rnd() < 0.5);
            if (rnd() < 0.02) M.gecir(u);
            M.adim(u);
            if (!Number.isFinite(u.x + u.y + u.vy) || u.y < 0 || u.y > 420 || u.kalkan > 3 || u.yakit > 6) { kotu++; break; }
        }
        if (u.mod === 'rota' && u.durum !== 'indi' && u.durum !== 'bitti') kotu++;
    }
    bak(!kotu, 'rastgele girişte bozulan uçuş: ' + kotu);
}

console.log(hata ? `HATA: ${hata} (${gecen} geçti)` : `TAMAM: ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
