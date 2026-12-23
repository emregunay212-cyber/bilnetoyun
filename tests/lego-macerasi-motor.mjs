/* ============================================
   Vinç Ustası (lego-macerasi) — kural ve bölüm testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
   Eski oyunda son seviyenin bir bulmacası çözülemiyor, oyun orada kalıyordu. Burada 24 işin her biri için:
     • kayıtlı çözüm işi bitirir, yuvaya sığar, içinde yalnız o işte verilen bloklar vardır, en az 1 yuva pay bırakır
     • tam arama: kayıtlı çözüm tekrarsız en kısa çözümden uzun değildir
     • Tekrarla işlerinde tekrarsız çözüm yuvaya sığmaz (blok gerçekten gerekir)
     • paletlerdeki parçalar plana yeter; her iş yapıya parça ekler
     • hata cümlesi o işin planıyla çelişmez: ulaşılabilen HER durumda, her blokla (cümledeki her söz plandan yeniden hesaplanır)
     • ilk ipucu yalnız yön gösterir, ikincisi yaklaştırır; ikisi de çözümü söylemez
     • "en kısa yoldan" sözü yalnız Tekrarla'lı tam aramanın da daha kısasını bulamadığı programda çıkar
   Ayrıca: rastgele 20.000 program motoru kilitlemez, parça kaybolmaz; her hata türünün Türkçe cümlesi vardır.
   Çalıştırma: node tests/lego-macerasi-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
const gerek = createRequire(import.meta.url);
const M = gerek('../js/games/lego-macerasi-motor.js'), I = gerek('../js/games/lego-macerasi-isler.js');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const say = (y) => y.flat().reduce((m, p) => ((m[p] = (m[p] || 0) + 1), m), {});

/* ---------- ipucu: yön → yaklaştırma; çözüm söylenmez ---------- */
const SAYI = { bir: 1, tek: 1, iki: 2, üç: 3, dört: 4, beş: 5 };
/** Cümledeki komutları programa çevirir: "Al, iki sola, bırak: üç kez" → T3(ALLB) */
function programa(c) {
    let s = '', sayi = 1, kez = 0;
    for (const k of c.toLocaleLowerCase('tr').replace(/[’'][a-zçğıöşü]+/g, '').match(/×\d|[a-zçğıöşü]+/g) || []) {
        if (SAYI[k]) { sayi = SAYI[k]; continue; }
        if (/^×/.test(k)) { kez = +k[1]; continue; }
        if (k === 'kez' || k === 'kere') { kez = sayi; sayi = 1; continue; }
        const t = /^(al|alın|alınır)$/.test(k) ? 'A' : /^bırak$/.test(k) ? 'B' : /^(sola|solda)$/.test(k) ? 'L' : /^(sağa|sağda)$/.test(k) ? 'R' : '';
        if (t) { s += t.repeat('LR'.includes(t) ? sayi : 1); sayi = 1; }
    }
    return { s, kez };
}
function ipucuBak(is, ad) {
    const I2 = [].concat(is.ipucu), cumleler = I2.map(programa);
    bak(I2.length === 2 && I2[0] !== I2[1], `${ad}: iki basamaklı ipucu yok`);
    for (const c of I2) bak(c.length >= 20 && c.length <= 58, `${ad}: ipucu ${c.length} harf: "${c}"`);
    bak(new Set(cumleler[0].s).size <= 1 && !cumleler[0].kez, `${ad}: ilk ipucu komut sayıyor: "${I2[0]}"`);
    const tur = new Set(is.cozum.replace(/[^LRAB]/g, '')).size;
    cumleler.forEach(({ s, kez }, i) => {
        bak(!(kez && is.cozum.includes('T' + kez + '(')), `${ad}: ${i + 1}. ipucu tekrarın sayısını söylüyor: "${I2[i]}"`);
        bak(new Set(s).size < tur, `${ad}: ${i + 1}. ipucu bütün komutları sayıyor: "${I2[i]}"`);
    });
}

/* ---------- hata cümlesi: içindeki her söz plandan yeniden hesaplanır ---------- */
function nedenBak(is, p, n, ad) {
    const ilk = I.yapi(p, n), son = I.yapi(p, 5), isim = (k) => I.PARCA[k], yanlis = new Map();
    const bosluk = (d) => is.sutun.map((s, i) => (s === 'B' ? is.plan[i][d.yigin[i].length] : undefined)).filter(Boolean);
    const kontrol = (d, c, eksik) => {
        const x = d.x, yapi = is.sutun[x] === 'B', boy = d.yigin[x].length, gerek = bosluk(d), m = (r) => c.match(r);
        const IDDIA = [
            [/burası boş kalacak/i, () => yapi && !son[x].length],
            [/burası için erken/i, () => yapi && is.plan[x].length === ilk[x].length && son[x].length > is.plan[x].length],
            [/buranın parçası kondu/i, () => yapi && is.plan[x].length > ilk[x].length && boy === is.plan[x].length],
            [/burası bitti/i, () => yapi && is.plan[x].length === ilk[x].length && son[x].length === is.plan[x].length],
            [/kesik çizgili yere koy/i, () => gerek.includes(d.kanca)],
            [/Önce (.+) konacak/, (q) => !gerek.includes(d.kanca) && q[1] === [...new Set(gerek.map(isim))].join(' ya da ')],
            [/buraya (.+) gelecek/i, (q) => yapi && q[1] === isim(is.plan[x][boy])],
            [/kancada(?: zaten)? (.+) var/i, (q) => q[1] === isim(d.kanca)],
            [/alınacak parça yok/, () => !boy], [/yerine oturdu/, () => yapi && boy > 0], [/bu palet doldu/i, () => !yapi && boy >= M.PALET_BOY],
            [/daha sola gidemez/, () => x === 0], [/daha sağa gidemez/, () => x === is.sutun.length - 1], [/kanca boştu/i, () => !d.kanca],
            [/ama (.+) hâlâ kancada/, (q) => q[1] === isim(d.kanca)],
            [/kesik çizgili (\d+) yer/, (q) => eksik && +q[1] === gerek.length + is.sutun.reduce((t, s, i) => t + (s === 'B' ? Math.max(0, is.plan[i].length - d.yigin[i].length - 1) : 0), 0)],
        ];
        const uyan = IDDIA.filter(([r]) => r.test(c));
        if (!uyan.length) yanlis.set(c, 'denetlenmeyen cümle');
        for (const [r, f] of uyan) if (!f(m(r))) yanlis.set(c, M.metin(d.iz.map((t) => ({ t }))) + ' → ' + r);
    };
    const imza = (d) => d.x + '|' + d.kanca + '|' + d.yigin.map((y) => y.join()).join('/'), bas = { ...M.basla(is), iz: [] }, gor = new Set([imza(bas)]);
    let sira = [bas], durum = 0;
    while (sira.length) {
        const yeni = [];
        for (const d of sira) {
            durum++;
            const e = M.eksik(d);
            if (!e) continue;
            kontrol(d, d.kanca ? I.neden('havada', { eksik: e, parca: d.kanca }) : I.neden('eksik', { eksik: e }), true);
            for (const t of 'LRAB') {
                const c = { ...M.kopya(d), iz: [...d.iz, t] }, s = M.yap(c, t);
                if (!s.tamam) { kontrol(c, I.neden(s.neden, s)); continue; }
                const q = imza(c);
                if (!gor.has(q)) { gor.add(q); yeni.push(c); }
            }
        }
        sira = yeni;
    }
    denenen += durum;
    bak(durum > 5 && !yanlis.size, `${ad}: ${yanlis.size} hata cümlesi planla çelişiyor, ör. ` + [...yanlis].slice(0, 2).map(([c, y]) => `"${c}" (${y})`).join(' · '));
}
let denenen = 0;

bak(I.PROJELER.length === 6 && I.PROJELER.every((p) => p.isler.length === 4), '6 proje × 4 iş');
const cizelge = [];
let gorulen = '';
for (let p = 1; p <= 6; p++) for (let n = 1; n <= 4; n++) {
    const is = I.kur(p, n), ad = `${p}-${n} ${is.ad}`, prog = M.yaz(is.cozum), blok = M.say(prog);
    const s = M.yurut(is, prog);
    bak(s.tamam, `${ad}: kayıtlı çözüm bitirmiyor (${s.neden}, adım ${s.adim})`);
    bak(M.metin(prog) === is.cozum, `${ad}: çözüm yazımı gidip geliyor`);
    bak(blok < is.yuva, `${ad}: çözüm ${blok} blok, yuva ${is.yuva} (en az 1 pay)`);
    bak(is.yuva <= 14, `${ad}: yuva telefonda iki satıra sığmalı`);
    const kullanilan = new Set(M.adimlar(prog).map((a) => a.t).concat(prog.some((b) => b.t === 'T') ? ['T'] : []));
    bak([...kullanilan].every((t) => is.blok.includes(t)), `${ad}: çözüm, verilmeyen blok istiyor`);
    for (const t of is.blok) if (!gorulen.includes(t)) { gorulen += t; bak(kullanilan.has(t), `${ad}: yeni verilen "${t}" bu işte gerekmiyor`); }
    const duz = M.enKisa(is);
    bak(duz !== null, `${ad}: tekrarsız da çözülebilmeli`);
    bak(blok <= duz.length, `${ad}: kayıtlı çözüm (${blok}) tekrarsız en kısadan (${duz.length}: ${duz}) uzun`);
    bak(M.yurut(is, M.yaz(duz)).tamam, `${ad}: aramanın bulduğu çözüm bitirmiyor`);
    if (!is.blok.includes('T')) bak(blok === duz.length, `${ad}: 3 yıldız sayısı en kısa çözüm değil (${blok} / ${duz.length})`);
    if (is.cozum.includes('T')) bak(duz.length > is.yuva, `${ad}: tekrarsız çözüm (${duz.length}) yuvaya (${is.yuva}) sığıyor, Tekrarla gerekmiyor`);
    const ekle = say(Object.values(is.ekle)), palet = say(is.yigin.filter((_, i) => is.sutun[i] === 'P'));
    bak(Object.keys(ekle).length > 0 && Object.keys(ekle).every((k) => (palet[k] || 0) >= ekle[k]), `${ad}: paletlerde yeterli parça yok`);
    bak(is.yigin.flat().concat(is.plan.flat()).every((k) => I.PARCA[k]), `${ad}: adı olmayan parça`);
    bak(is.soz && is.soz.length <= 52, `${ad}: söz kısa ve dolu (${is.soz.length})`);
    ipucuBak(is, ad);
    nedenBak(is, p, n, ad);
    const gercek = is.blok.includes('T') ? M.enKisa(is, { tekrar: true, en: blok }) : duz, az = M.say(M.yaz(gercek));
    for (const b of new Set([az, blok, blok + 1, blok + 3])) {
        const o = I.ovgu ? I.ovgu(is, b) : b <= blok ? 'En kısa yoldan yaptın' : '';
        bak(/en kısa yol/i.test(o) === (b <= az), `${ad}: ${b} blok için "${o}" (gerçek en kısa ${az}: ${gercek})`);
        if (/daha kısası/.test(o)) bak(b > az, `${ad}: ${b} bloktan kısası yok: "${o}"`);
    }
    bak(is.sutun[is.bas] !== undefined, `${ad}: vincin yeri`);
    cizelge.push(`${ad.padEnd(18)} çözüm ${String(blok).padStart(2)}  tekrarsız ${String(duz.length).padStart(2)}  yuva ${is.yuva}`);
}
for (let p = 1; p <= 6; p++) bak(I.yapi(p, 5).flat().length > I.yapi(p, 1).flat().length + 4, `proje ${p}: yapı büyüyor`);

/* ---------- kurallar tek tek ---------- */
const is11 = I.kur(1, 1), yap = (is, s) => M.yurut(is, M.yaz(s));
bak(yap(is11, 'B').neden === 'kanca_bos' && yap(is11, 'B').adim === 0, 'boş kancayla bırakma');
bak(yap(is11, 'LL').neden === 'sol_uc' && yap(is11, 'LL').adim === 1, 'rayın sol ucu');
bak(yap(is11, 'RRR').neden === 'sag_uc', 'rayın sağ ucu');
bak(yap(is11, 'LA').neden === 'alinacak_yok', 'boş palet');
bak(yap(is11, 'AA').neden === 'kanca_dolu', 'dolu kancayla alma');
bak(yap(is11, 'ARB').neden === 'yer_yok' || yap(is11, 'ARB').neden === 'yanlis_parca', 'planda olmayan yere bırakma');
bak(yap(I.kur(1, 3), 'ARBA').neden === 'sabit', 'konan parça sabit');
bak(yap(is11, 'ARRBA').tamam && yap(is11, 'ARRBA').adim === 4, 'plan dolunca iş biter, artan blok işi bozmaz');
bak(yap(is11, 'ARR').neden === 'havada', 'program bitti, parça kancada');
bak(yap(is11, 'R').neden === 'eksik' && yap(is11, '').neden === 'bos_program', 'eksik ve boş program');
bak(yap(I.kur(3, 2), 'ARRB').neden === 'yanlis_parca' && yap(I.kur(3, 2), 'ARRB').bilgi.beklenen === 'halka_k', 'yanlış parça ve beklenen');
const h = yap(I.kur(4, 1), 'T3(ARB)');
bak(!h.tamam && h.yol.join() === '0,0' && h.neden === 'sabit', 'tekrarın içindeki hatalı blok işaretlenir: ' + JSON.stringify(h.yol) + h.neden);
const turlu = I.neden(h.neden, h.bilgi, 2);
bak(/^2\. turda: [a-zçğıöşü]/.test(turlu), 'tekrarın içindeki hatada kaçıncı tur olduğu yazar: ' + turlu);
bak(M.yildiz(5, 5) === 3 && M.yildiz(4, 5) === 3 && M.yildiz(7, 5) === 2 && M.yildiz(8, 5) === 1, 'yıldız sayıları');
bak(M.say(M.yaz('AT4(R)B')) === 4 && M.adimlar(M.yaz('AT4(R)B')).length === 6, 'blok ve adım sayısı');

/* ---------- rastgele programlar ---------- */
let r = 12345;
const zar = (n) => { r = (r * 1103515245 + 12345) & 0x7fffffff; return (r >> 8) % n; };
const NEDEN = new Set();
let bitti = 0;
for (let i = 0; i < 20000; i++) {
    const is = I.kur(1 + zar(6), 1 + zar(4)), prog = [];
    while (M.say(prog) < is.yuva && zar(12)) {
        if (!zar(5)) prog.push({ t: 'T', n: 2 + zar(4), ic: Array.from({ length: zar(Math.min(6, is.yuva - M.say(prog))) }, () => ({ t: 'LRAB'[zar(4)] })) });
        else prog.push({ t: 'LRAB'[zar(4)] });
    }
    const once = JSON.stringify(say(is.yigin)), s = M.yurut(is, prog), D = s.durum;
    const sonra = say(D.yigin.concat(D.kanca ? [[D.kanca]] : []));
    const sirali = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
    if (sirali(JSON.parse(once)) !== sirali(sonra)) { bak(false, 'parça kayboldu: ' + M.metin(prog)); break; }
    if (D.x < 0 || D.x >= is.sutun.length) { bak(false, 'vinç raydan çıktı'); break; }
    if (s.tamam) bitti++; else NEDEN.add(s.neden);
}
bak(NEDEN.size >= 9, 'rastgele programlar her hata türüne uğradı: ' + [...NEDEN]);
for (const n of NEDEN) bak(typeof I.neden(n, { parca: 'kapi', beklenen: 'pencere', eksik: 2 }) === 'string' && I.neden(n, { parca: 'kapi', beklenen: 'pencere', eksik: 2 }).length > 12, `"${n}" hatasının cümlesi yok`);

console.log(cizelge.join('\n'));
console.log(`\nHata cümleleri ${denenen} durumda × 4 blokla plana karşı denendi`);
console.log(`Vinç Ustası motoru: ${gecen} denetim geçti, ${hata} hata (rastgele 20.000 programdan ${bitti} tanesi işi bitirdi)`);
process.exit(hata ? 1 : 0);
