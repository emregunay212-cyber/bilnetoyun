/* ============================================
   Bilim Dedektifi — veri ve motor testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
   • 16 görev: hedef sayıları, her nesnenin İKİ görevde de dolu ve ayrı gerekçesi, emoji yok
   • ≥ 80 soru: dört farklı şık, tek doğru; doğru şığın yeri dengeli (%15-35)
   • 1000 tohum × 16 görev × (geniş, dar): her saklı nesnenin en az %25'i açıkta,
     iki nesne üst üste binmez, hiçbir şey sahnenin güvenli alanından taşmaz
   • Vaka akışı: yanlış ceza yok, aynı yanlış bir kez sayılır, son nesne → sınav oyun saatiyle, yıldız kuralı
   Çalıştırma: node tests/bilim-dedektifi-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
const gerek = createRequire(import.meta.url);
const M = gerek('../games/bilim-dedektifi/js/motor.js'), V = gerek('../games/bilim-dedektifi/js/vakalar.js');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; if (hata < 40) console.error('  ✗ ' + ne); } };

/* ---- çizim ölçüleri: paketlenmiş tablo varsa gerçeği */
const yol = new URL('../js/gorsel/bilim-dedektifi.js', import.meta.url);
let KARE = null, TEK = null;
if (existsSync(yol)) {
    const w = {};
    vm.runInNewContext(readFileSync(yol, 'utf8'), { window: w });
    KARE = w.OYUN_GORSEL['bilim-dedektifi'].kare;
    TEK = w.OYUN_GORSEL['bilim-dedektifi'].tek;
    for (const id of Object.keys(V.NESNELER)) bak(KARE['n_' + id], `çizimi yok: ${id}`);
    for (const s of Object.keys(V.SALONLAR)) { bak(TEK['sahne_' + s], `sahnesi yok: ${s}`); bak(KARE['o_' + s], `örtüsü yok: ${s}`); }
}
const olcu = (ad) => { const k = KARE && KARE[ad]; return k ? { w: k[7], h: k[8] } : ad[0] === 'o' ? { w: 110, h: 104 } : { w: 100, h: 100 }; };

/* ---- veri */
const HEDEF = { orman: 5, mutfak: 4, geridonusum: 5, uzay: 5, vucut: 5, deniz: 5, hava: 5, elektrik: 5, orman2: 5, mutfak2: 4, geridonusum2: 5, uzay2: 5, vucut2: 4, deniz2: 5, hava2: 4, elektrik2: 4 };
const KIMLIK = ['orman', 'mutfak', 'geridonusum', 'uzay', 'vucut', 'deniz', 'hava', 'elektrik'];
bak(V.VAKALAR.map((v) => v.id).join() === [...KIMLIK, ...KIMLIK.map((k) => k + '2')].join(), 'vaka kimlikleri ve sırası');
bak(V.VAKALAR.map((v) => v.tier).join('') === '1122334411223344', 'zorluk basamakları');
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
bak(!EMOJI.test(JSON.stringify(V)), 'veride emoji var');
bak(!/[<>]/.test(JSON.stringify(V)), 'veride HTML var');
let soruSayisi = 0;
const metinler = new Set();
for (const v of V.VAKALAR) {
    const h = Object.keys(v.hedef), o = Object.keys(v.oteki);
    bak(h.length === HEDEF[v.id], `${v.id}: hedef sayısı ${h.length}`);
    bak(v.gorev.split('{n}').length === 2 && v.gorev.length <= 60, `${v.id}: görev cümlesi`);
    bak(!h.some((x) => o.includes(x)), `${v.id}: bir nesne hem hedef hem değil`);
    for (const id of [...h, ...o]) {
        const y = v.hedef[id] || v.oteki[id];
        bak(V.NESNELER[id], `${v.id}: tanımsız nesne ${id}`);
        bak(typeof y === 'string' && y.length >= 12 && y.length <= 100 && /[.!?]$/.test(y), `${v.id}/${id}: gerekçe eksik ya da uzun (${(y || '').length})`);
    }
    for (const g of v.gizle || []) bak(o.includes(g), `${v.id}: gizlenen ${g} hedef olamaz`);
    // aynı salonun iki görevinde de her nesnenin gerekçesi yazılı
    const es = V.VAKALAR.find((w) => w.salon === v.salon && w !== v);
    for (const id of [...h, ...o]) bak(es.hedef[id] || es.oteki[id] || V.VAKALAR.some((w) => w.salon !== v.salon && (w.hedef[id] || w.oteki[id])), `${id}: ikinci görevde gerekçesi yok`);
    for (const id of h) bak(!es.hedef[id], `${id}: aynı salonda iki kez hedef`);
    bak(v.sorular.length >= 5, `${v.id}: soru havuzu ${v.sorular.length}`);
    for (const [soru, dogru, yanlis, ac] of v.sorular) {
        soruSayisi++;
        bak(!metinler.has(soru), `yinelenen soru: ${soru}`);
        metinler.add(soru);
        bak(yanlis.length === 3 && new Set([dogru, ...yanlis].map((x) => x.toLocaleLowerCase('tr'))).size === 4, `dört farklı şık yok: ${soru}`);
        bak(soru.endsWith('?') && soru.length <= 80, `soru biçimi: ${soru}`);
        bak([dogru, ...yanlis].every((x) => x.length <= 44), `uzun şık: ${soru}`);
        bak(ac.length > 10 && ac.length <= 90, `açıklama: ${soru} (${ac.length})`);
    }
}
bak(soruSayisi >= 80, `toplam soru ${soruSayisi}`);
bak(V.DEFTER.length >= 70 && new Set(V.DEFTER.map((d) => d.id)).size === V.DEFTER.length, 'kanıt defteri');

/* ---- doğru şığın yeri */
const YER = [0, 0, 0, 0];
const SORULAN = new Set();
for (const v of V.VAKALAR) for (let t = 0; t < 400; t++) {
    const S = M.soruSec(v, M.rng(t * 7919 + 13), []);
    bak(S.length === 3 && new Set(S.map((s) => s.no)).size === 3, `${v.id}: üç ayrı soru`);
    for (const s of S) { YER[s.dogru]++; SORULAN.add(v.id + s.no); bak(s.sik[s.dogru] === v.sorular[s.no][1], 'doğru şık işareti'); }
}
const T = YER.reduce((a, b) => a + b);
bak(YER.every((n) => n / T >= 0.15 && n / T <= 0.35), `doğru şık dağılımı ${YER.map((n) => Math.round(n / T * 100))}`);
bak(SORULAN.size === soruSayisi, 'her soru bir gün çıkar');
{ const v = V.VAKALAR[0], a = M.soruSec(v, M.rng(1), []).map((s) => s.no), b = M.soruSec(v, M.rng(2), a).map((s) => s.no); bak(!b.some((x) => a.includes(x)), 'ikinci oynayışta yeni sorular'); }

/* ---- yerleşim */
const cakisma = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 2;
let enAz = 1, sakliPay = 0, toplamPay = 0;
for (const v of V.VAKALAR) {
    const salon = V.SALONLAR[v.salon];
    for (let t = 0; t < 1000; t++) {
        const Y = M.yerlestir(v, salon, V.NESNELER, t * 104729 + 7, olcu);
        const sakli = Y.nesne.filter((n) => n.ortu >= 0).length;
        sakliPay += sakli; toplamPay += Y.nesne.length;
        bak(sakli >= Math.floor(Y.nesne.length / 2), `${v.id}#${t}: saklı ${sakli}/${Y.nesne.length}`);
        bak(Y.nesne.some((n) => n.hedef && n.ortu < 0) && Y.nesne.some((n) => n.hedef && n.ortu >= 0), `${v.id}#${t}: hedeflerin hepsi açık ya da hepsi saklı`);
        for (const yon of ['genis', 'dar']) {
            const o = M.AYAR.OLCEK[yon];
            const G = M.GUVEN[yon];
            const once = Y.nesne.map((n) => M.kutu(n, yon, o, n.ortu < 0 ? 1 : 0)), sonra = Y.nesne.map((n) => M.kutu(n, yon, o, 1));
            const K = Y.ortu.map((k) => M.ortuKutu(k, yon, o));
            Y.nesne.forEach((n, i) => {
                if (n.ortu >= 0) {
                    const p = M.gorunurPay(once[i], K[n.ortu]);
                    enAz = Math.min(enAz, p);
                    bak(p >= 0.25, `${v.id}#${t} ${yon}: ${n.id} yalnız %${Math.round(p * 100)} görünüyor`);
                }
                for (const b of [once[i], sonra[i]]) bak(b.x >= G.x - 12 && b.x + b.w <= G.x + G.w + 12 && b.y >= G.y - 6 && b.y + b.h <= G.y + G.h + 4, `${v.id}#${t} ${yon} ${o}: ${n.id} taşıyor (${Math.round(b.x)}, ${Math.round(b.y)}, ${Math.round(b.w)}×${Math.round(b.h)})`);
                for (let j = 0; j < i; j++) {
                    bak(!cakisma(once[i], once[j]), `${v.id}#${t} ${yon} ${o}: ${n.id} ile ${Y.nesne[j].id} üst üste`);
                    bak(!cakisma(sonra[i], sonra[j]), `${v.id}#${t} ${yon} ${o}: açılınca ${n.id} ile ${Y.nesne[j].id} üst üste`);
                }
                K.forEach((k, j) => { if (j !== n.ortu) bak(!cakisma(once[i], k), `${v.id}#${t} ${yon} ${o}: ${n.id} başkasının örtüsüne giriyor`); });
            });
            // ok tuşlarıyla her nesneye ve örtüye ulaşılır; görünen yerin ortasına dokunmak onu seçer
            if (t < 150) {
                for (const n of Y.nesne) n.acik = n.ortu < 0;
                const L = M.duraklar(Y, yon, o), Q = [L[0]], G2 = new Set(Q);
                while (Q.length) { const h = Q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = M.komsu(L, h.x, h.y, dx, dy); if (k && !G2.has(k)) { G2.add(k); Q.push(k); } } }
                bak(G2.size === L.length, `${v.id}#${t} ${yon}: okla ulaşılamayan ${L.length - G2.size} durak`);
                for (const h of L) { const w = M.vur(Y, yon, o, h.x, h.y); bak(w && w.tur === h.tur && w.i === h.i, `${v.id}#${t} ${yon}: ${h.tur} ${h.i} yerine ${w && w.tur} ${w && w.i} seçiliyor`); }
            }
            for (let i = 0; i < K.length; i++) for (let j = 0; j < i; j++) bak(!cakisma(K[i], K[j]), `${v.id}#${t} ${yon}: örtüler üst üste`);
        }
    }
}
bak(sakliPay / toplamPay >= 0.5, `saklı pay ${sakliPay / toplamPay}`);

/* ---- görünüm: güvenli alan her ekranda içeride; telefonda mercek altında nesne ≥ 70 piksel */
for (const [w, h] of [[960, 600], [1000, 610], [560, 300], [344, 400], [326, 330], [300, 250], [700, 760], [700, 540], [964, 380], [936, 463], [1932, 1138], [2158, 723], [3038, 723]]) {
    const g = M.gorunum(w, h), S = M.GUVEN[g.yon];
    bak(g.x <= S.x + 1 && g.y <= S.y + 1 && g.x + g.w >= S.x + S.w - 1 && g.y + g.h >= S.y + S.h - 1, `${w}×${h}: güvenli alan kesiliyor`);
    // resimden geniş tuvalde sahne ortada durur, iki yanı aynadaki resim doldurur (yanlara birer resim yeter)
    bak(g.y >= -0.01 && g.y + g.h <= 900.01 && (g.w <= 1440 ? g.x >= -0.01 && g.x + g.w <= 1440.01 : Math.abs(g.x + g.w / 2 - 720) < 0.01 && g.w <= 3 * 1440), `${w}×${h}: resmin dışı görünüyor`);
    bak(84 * g.s * g.olcek * M.mercekKat(g) >= 70, `${w}×${h}: mercek altında nesne küçük`);
}

/* ---- vaka akışı */
const oyna = (id, tohum = 5) => { const v = V.VAKALAR.find((x) => x.id === id); return new M.Vaka(v, V.SALONLAR[v.salon], V.NESNELER, { tohum, olcu }); };
{
    const k = oyna('orman');
    const y = k.nesne.findIndex((n) => !n.hedef);
    bak(k.sec(y).tur === 'yanlis' && k.yanlis === 1, 'yanlış sayılır');
    bak(k.sec(y).tur === 'tekrar' && k.yanlis === 1, 'aynı yanlış bir daha sayılmaz');
    const H = k.nesne.map((n, i) => i).filter((i) => k.nesne[i].hedef);
    bak(k.ipucuVer(() => 0) === H[0] && k.ipucu === 1, 'ipucu bir hedefi gösterir');
    let kipir = 0;
    for (let t = 0; t < 26; t++) kipir += k.ilerle(1).filter((o) => o.tur === 'kipir').length;
    bak(kipir === 1, '25 saniyede hedef kıpırdar');
    H.forEach((i, j) => { const s = k.sec(i); bak(s.tur === 'dogru' && s.son === (j === H.length - 1), 'doğru seçim'); });
    bak(k.asama === 'gecis' && k.sec(y) === null, 'son nesneden sonra seçim kapanır');
    bak(k.ilerle(0).length === 0 && k.asama === 'gecis', 'saat durunca (duraklatma) geçiş bekler');
    k.ilerle(0.9);
    bak(k.ilerle(8)[0].tur === 'soru' && k.asama === 'sinav', 'süre dolunca sınav açılır');
    for (let i = 0; i < 3; i++) {
        k.ilerle(0.6);
        const c = k.cevapla(k.sorular[i].dogru);
        bak(c && c.dogru && k.cevapla(0) === null, 'bir soruya bir yanıt');
        k.ilerle(8);
    }
    bak(k.asama === 'bitti' && k.yildiz === 3 && k.puan === 500 + 150 + 80, `bitiş: ${k.asama} ${k.yildiz} ${k.puan}`);
}
{
    const k = oyna('mutfak', 9);
    k.nesne.forEach((n, i) => { if (!n.hedef) k.sec(i); });
    k.nesne.forEach((n, i) => { if (n.hedef) k.sec(i); });
    k.ilerle(8);
    for (let i = 0; i < 3; i++) { k.ilerle(0.6); const c = k.cevapla((k.sorular[i].dogru + 1) % 4); bak(c && !c.dogru && c.aciklama, 'yanlış yanıtta açıklama'); k.ilerle(0.6); k.gec(); k.ilerle(0.01); }
    bak(k.asama === 'bitti' && k.yildiz === 1, 'her şey yanlışken de vaka kapanır (1 yıldız)');
}
/* ---- hızlı dokunan çocuk: görmediğini seçmez, okumadığını yanıtlamaz */
{
    let denendi = 0;
    for (let t = 1; t < 40; t++) {
        const k = oyna('orman', t), o = k.ortu.findIndex((r) => r.nesne >= 0 && !k.nesne[r.nesne].hedef);
        if (o < 0) continue;
        denendi++;
        const n = k.ortu[o].nesne, baska = k.nesne.findIndex((m, i) => i !== n && m.hedef);
        k.ortuAc(o);
        bak(k.sec(n) === null && k.yanlis === 0, 'örtüyü açan dokunuşun ikincisi arkadakini seçmez');
        k.ilerle(0); k.ilerle(0.3);
        bak(k.sec(n) === null && k.yanlis === 0, 'örtü kilidi 0,3 sn sonra da sürer');
        bak(k.sec(baska) && k.bulunan.length === 1, 'kilit yalnız yeni açılan nesnededir');
        k.ilerle(0.12);
        bak(k.sec(n) && k.yanlis === 1, '0,4 sn sonra nesne seçilir');
    }
    bak(denendi > 20, 'örtü kilidi denendi');
}
const bitir = (k) => { k.nesne.forEach((n, i) => { if (n.hedef) k.sec(i); }); };
const soruyaGel = (k) => { for (let i = 0; i < 400 && k.asama !== 'sinav'; i++) k.ilerle(0.05); };
{
    const k = oyna('deniz', 4);
    bitir(k); soruyaGel(k);
    bak(k.cevapla(k.sorular[0].dogru) === null && k.asama === 'sinav', 'yeni soru gelir gelmez yanıt sayılmaz');
    k.ilerle(0.55);
    bak(k.cevapla(k.sorular[0].dogru), 'yarım saniye sonra yanıt sayılır');
    k.gec();
    bak(k.ilerle(0.01).length === 0 && k.asama === 'cevap', 'yanıtlayan dokunuşun ikincisi açıklamayı geçmez');
    k.ilerle(0.5); k.gec();
    bak(k.ilerle(0.01).length === 1 && k.soruNo === 1, 'sonra dokununca açıklama geçilir');
}
{   // son kanıttan sonra hiç durmadan dokunan: ilk soru en az bir saniye yanıtlanmaz
    const k = oyna('deniz', 6);
    bitir(k); soruyaGel(k);
    let gecenSure = 0;
    while (k.asama === 'sinav' && gecenSure < 3) { if (k.cevapla(0)) break; k.ilerle(0.15); gecenSure += 0.15; }
    bak(gecenSure >= 1 && gecenSure < 2, `durmadan dokunanın ilk yanıtı ${gecenSure.toFixed(2)} sn sonra`);
}
/* ---- yazılar okunacak kadar kalır: en az 2,5 sn ve sözcük başına 0,3 sn */
const sozcuk = (y) => y.trim().split(/\s+/).length;
const kalma = (k, asama) => { let t = 0; while (k.asama === asama && t < 30) { k.ilerle(0.05); t += 0.05; } return t + 0.001; };
for (const v of V.VAKALAR) {
    const yer = M.Vaka && new M.Vaka(v, V.SALONLAR[v.salon], V.NESNELER, { tohum: 11, olcu });
    for (let h = 0; h < yer.toplam; h++) {                                   // her kanıt "son bulunan" olunca
        const k = new M.Vaka(v, V.SALONLAR[v.salon], V.NESNELER, { tohum: 11, olcu }), H = k.nesne.map((n, i) => i).filter((i) => k.nesne[i].hedef);
        const son = H.splice(h, 1)[0];
        H.forEach((i) => k.sec(i));
        const y = k.sec(son).yazi, t = kalma(k, 'gecis');
        bak(t >= 2.5 && t >= sozcuk(y) * 0.3, `${v.id}: son kanıtın gerekçesi ${t.toFixed(1)} sn, ${sozcuk(y)} sözcük`);
    }
    v.sorular.forEach((q, no) => {
        for (const dogru of [true, false]) {
            const k = new M.Vaka(v, V.SALONLAR[v.salon], V.NESNELER, { tohum: 11, olcu });
            bitir(k); soruyaGel(k); k.ilerle(1);
            const ilk = k.sorular[0];
            Object.assign(ilk, { soru: q[0], sik: [q[1], ...q[2]], dogru: 0, aciklama: q[3] });
            k.cevapla(dogru ? 0 : 1);
            const y = (dogru ? 'Doğru! ' : `Doğrusu: ${q[1]}. `) + q[3], t = kalma(k, 'cevap');
            bak(t >= 2.5 && t >= sozcuk(y) * 0.3, `${v.id} soru ${no + 1} ${dogru ? 'doğru' : 'yanlış'}: açıklama ${t.toFixed(1)} sn, ${sozcuk(y)} sözcük`);
        }
    });
}
/* ---- ikircikli nesne ve söz yok */
{
    const v = V.VAKALAR.find((x) => x.id === 'elektrik2'), G2 = new Set();
    for (let t = 0; t < 300; t++) for (const n of M.yerlestir(v, V.SALONLAR.elektrik, V.NESNELER, t * 31 + 1, olcu).nesne) G2.add(n.id);
    bak(['mum', 'lamba', 'televizyon', 'bilgisayar', 'vantilator', 'buzdolabi'].every((x) => !G2.has(x)), 'iletken vakasında metal parçası olan (pirinç şamdan, araçlar) görünmez: ' + [...G2]);
    const YAZI = V.VAKALAR.flatMap((x) => [x.gorev, ...Object.values(x.hedef), ...Object.values(x.oteki), ...x.sorular.flat(2)]);
    bak(!YAZI.some((y) => /elektrikli ara[cç]|elektrikle çalışan (bir |{n} )?ara[cç]/i.test(y)), '"elektrikli araç" otomobil sanılır: "alet" denir');
    bak(!YAZI.some((y) => /neden (oluşur|yapılır)/.test(y)), '"neden oluşur" niçin diye okunur: "neyden / nelerden" denir');
}
for (const [y, d, b] of [[0, 3, 3], [1, 3, 3], [2, 3, 2], [1, 2, 2], [3, 2, 2], [4, 3, 1], [0, 1, 1]]) bak(M.yildiz(y, d) === b, `yıldız(${y}, ${d}) = ${M.yildiz(y, d)}`);
{
    const a = (s, i) => M.acikMi(V.VAKALAR, s, i);
    bak(a({}, 0) && !a({}, 1) && a({ orman: 1 }, 1) && a({ deniz: 2 }, 5) && a({ deniz: 2 }, 6) && !a({ deniz: 2 }, 4), 'kilit: sırayla, eski kayıt açık gelir');
}

console.log(`${gecen} denetim geçti, ${hata} hata · en az görünen pay %${Math.round(enAz * 100)} · saklı %${Math.round(sakliPay / toplamPay * 100)} · doğru şık ${YER.map((n) => Math.round(n / T * 100)).join('/')} · ${soruSayisi} soru, ${V.DEFTER.length} kanıt${KARE ? '' : ' · (çizim tablosu yok, ölçü 100 × 100)'}`);
process.exit(hata ? 1 : 0);
