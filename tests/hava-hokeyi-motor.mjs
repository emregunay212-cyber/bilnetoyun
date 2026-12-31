/* ============================================
   Hava Hokeyi — motor testi (tarayıcısız): fizik, rakip zorluğu, Sektirme Okulu, sorular, kayıt
   Çalıştırma: node tests/hava-hokeyi-motor.mjs [--dok]   (--dok: rakip başına kazanma oranlarını da yazar)
   ============================================ */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const al = createRequire(import.meta.url), M = al('../games/hava-hokeyi/js/motor.js'), R = al('../games/hava-hokeyi/js/rakip.js'), K = al('../games/hava-hokeyi/js/kural.js'), O = al('../games/hava-hokeyi/js/ongoru.js');
globalThis.window = {}; al('../games/hava-hokeyi/js/ag.js'); const AG = globalThis.window.HokeyAg; delete globalThis.window;
const S = M.S, DOK = process.argv.includes('--dok'), rapor = [];
const tohum = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const hiz = (d) => Math.hypot(d.vx, d.vy), sabit = (t, x, y) => { t.x = t.hx = x; t.y = t.hy = y; };
const dene = (ad, f) => { const b = Date.now(); let s; try { s = f(); } catch (e) { console.log(rapor.join('\n')); throw e; } rapor.push(`ok   ${ad}${s ? ': ' + s : ''} (${Date.now() - b} ms)`); };

dene('hız ekran tazelemesine bağlı değil (30-165 Hz)', () => {
    const yer = [], sayim = [];
    for (const hz of [30, 50, 60, 75, 90, 120, 144, 165]) {
        const s = M.saat(), m = M.yeni({ yok: true }); sabit(m.t[0], 420, 756); M.diskKoy(m, 240, 620); m.d.vx = 5; m.d.vy = -9;
        let n = 0, kare = 0, y1 = null, sn = 0;
        while (n < 180) { kare++; s.ilerle(1000 / hz, () => { M.adim(m); if (++n === 60) y1 = [m.d.x, m.d.y]; if (n === 180) sn = kare / hz; }); }
        yer.push(y1); sayim.push(sn);
    }
    for (const [i, y] of yer.entries()) { assert.ok(Math.hypot(y[0] - yer[2][0], y[1] - yer[2][1]) <= 2, 'diskin 1 sn sonraki yeri'); assert.ok(Math.abs(sayim[i] - 3) <= 0.05, '180 adım 3 sn: ' + sayim[i]); }
    return '3 sn = ' + sayim.map((x) => x.toFixed(2)).join(' ');
});

dene('dönüş açısı geliş açısına eşit', () => {
    let en = 0;
    for (let a = 15; a <= 75; a += 5) {
        const m = M.yeni({ yok: true }); sabit(m.t[0], 60, 756); m.d = { x: 420, y: 600, vx: 10 * Math.cos(a * Math.PI / 180), vy: -10 * Math.sin(a * Math.PI / 180) };
        while (m.d.vx > 0) M.adim(m);
        en = Math.max(en, Math.abs(Math.atan2(-m.d.vy, -m.d.vx) * 180 / Math.PI - a));
    }
    assert.ok(en < 0.05, 'açı farkı ' + en);
});

dene('tokmak diskin içinden geçmez', () => {
    let n = 0;
    for (const v of [5, 20, 40, 80, 150, 390]) for (let f = 0; f < 40; f++) for (const yon of [0, 1]) {
        const m = M.yeni(), t = m.t[0]; m.d = { x: 240, y: 600, vx: 0, vy: 0 };
        if (yon) sabit(t, 60, 610); else sabit(t, 245, 750);
        let q = (f + 1) * v / 41;
        for (let i = 0; i < 200 && q < 400; i++) { if (yon) t.hx = 60 + q; else t.hy = 750 - q; q += v; M.adim(m); }
        if (yon) t.hx = 440; else t.hy = 430;
        for (let i = 0; i < 14; i++) M.adim(m);
        assert.ok(hiz(m.d) >= 0.1, `delip geçti: ${v} birim/adım, faz ${f}, yön ${yon}`); n++;
    }
    return `0/${n}`;
});

dene('hızlı savrulan tokmak diski önünde götürür, arkasında bırakmaz; geri çekilen el kendi kalesine taşımaz', () => {
    let n = 0;
    for (const maxV of [9, 11, 13]) for (const v of [8, 13, 20, 30, 40, 60]) for (let kay = -30; kay <= 30; kay += 3) {
        const m = M.yeni({ maxV }), t = m.t[0]; M.diskKoy(m, 240, 560); sabit(t, 240 + kay, 700);
        for (let i = 1; i <= 40; i++) {
            t.hy = Math.max(440, 700 - v * i); M.adim(m);
            assert.ok(m.d.y < t.y + 10 || Math.abs(m.d.x - t.x) > 60, `disk arkada: tavan ${maxV}, el ${v}, kayma ${kay}, adım ${i}`);
            assert.ok(Math.hypot(m.d.x - t.x, m.d.y - t.y) >= S.DR + S.TR - 1, 'iç içe'); assert.ok(hiz(m.d) <= maxV + 0.01, 'hız tavanı');
        }
        n++;
    }
    for (const v of [20, 30, 40]) for (const kay of [-24, -12, 12, 24]) {
        const m = M.yeni(), t = m.t[0]; M.diskKoy(m, 240, 560); sabit(t, 240 + kay, 460);
        for (let i = 1; i <= 12; i++) { t.hy = Math.min(740, 460 + v * i); M.adim(m); assert.equal(t.it, null, 'geri çekilen el taşıdı'); }
        assert.ok(m.d.y < t.y, `geri çekilen el diski kaleye götürdü: ${v}, ${kay}`);
    }
    return `0/${n}`;
});

dene('duvara ve köşeye bastırınca disk takılmaz, masadan çıkmaz', () => {
    const cik = [];
    for (const [ad, dx, dy] of [['yan', 30, 0], ['arka', 0, -30], ['köşe', 22, -22], ['yan-üst', 28, -10], ['ters köşe', -22, -22]]) {
        const m = M.yeni(); M.diskKoy(m, 130, 640); let su = 0, en = 0, ox = 0, oy = 0, dis = 0;
        for (let i = 0; i < 900; i++) {
            m.t[0].hx = m.d.x + dx; m.t[0].hy = m.d.y + dy;
            if (M.adim(m) >= 0) M.diskKoy(m, 130, 640);
            if (Math.hypot(m.d.x - ox, m.d.y - oy) < 0.5) en = Math.max(en, ++su); else su = 0;
            ox = m.d.x; oy = m.d.y;
            if (ox < M.L - 1 || ox > S.W - M.L + 1) dis++;
            assert.ok(hiz(m.d) <= S.MAXV + 0.01, 'hız tavanı');
        }
        assert.ok(en / 60 <= 0.3, `${ad}: ${en / 60} sn kıpırdamadı`); assert.equal(dis, 0, ad + ': masanın dışında');
        cik.push(ad + ' ' + (en / 60).toFixed(2) + ' sn');
    }
    return cik.join(', ');
});

dene('rastgele savrulan iki tokmak: disk hep masada, hız tavanda', () => {
    const r = tohum(5), m = M.yeni({ rnd: r });
    for (let i = 0; i < 60 * 600; i++) {
        if (i % 7 === 0) for (const t of m.t) { t.hx = r() * 560 - 40; t.hy = r() * 900 - 50; }
        if (M.adim(m) >= 0) { M.servis(m, i % 2); continue; }
        assert.ok(m.d.x >= M.L - 1 && m.d.x <= S.W - M.L + 1 && m.d.y > -5 && m.d.y < S.H + 5, `disk dışarıda: ${m.d.x},${m.d.y}`);
        assert.ok(Number.isFinite(m.d.vx + m.d.vy) && hiz(m.d) <= S.MAXV + 0.01);
        for (const [k, t] of m.t.entries()) assert.ok(t.x >= 43.9 && t.x <= 436.1 && (k ? t.y <= 370.1 : t.y >= 429.9), 'tokmak kendi yarısında');
    }
});

dene('duran diski masa üfler, kalkan bir golü geri çevirir', () => {
    const m = M.yeni({ rnd: tohum(1) }); sabit(m.t[0], 60, 740); sabit(m.t[1], 60, 60);
    let n = 0; while (hiz(m.d) < 0.8 && n < 400) { M.adim(m); n++; }
    assert.ok(n > 150 && n < 200, 'üfleme ' + n);
    const k = M.yeni(); sabit(k.t[0], 60, 740); sabit(k.t[1], 60, 60); k.kalkan[0] = 1;
    const at = () => { k.d = { x: 240, y: 600, vx: 0, vy: 12 }; for (let i = 0; i < 80; i++) { const g = M.adim(k); if (g >= 0) return g; } return -1; };
    assert.equal(at(), -1, 'ilk gol geri döner'); assert.equal(k.kalkan[0], 0); assert.equal(at(), 1, 'ikincisi gol');
});

dene('misafirin 25 Hz paketi kurucuyla eşit vurur', () => {
    const cik = [];
    for (const v of [180, 240, 420]) {
        const c = [[], []];
        for (const mis of [0, 1]) for (let f = 0; f < 12; f++) {
            const m = M.yeni(), t = m.t[1]; m.d = { x: 240, y: 340, vx: 0, vy: 0 }; sabit(t, 240, 160); sabit(m.t[0], 240, 756); let son = -99;
            for (let i = 0; i < 120; i++) { const ms = i * 1000 / 60 + f * 3.3, y = Math.min(368, 160 + v * ms / 1000); if (!mis) t.hy = y; else if (ms - son >= 40) { son = ms; M.paket(m, 1, 240, Math.round(y)); } M.adim(m); if (m.d.vy > 0.1) { for (let j = 0; j < 6; j++) M.adim(m); c[mis].push(hiz(m.d)); break; } }
        }
        const o = c.map((L) => L.reduce((a, b) => a + b, 0) / L.length); assert.ok(Math.abs(o[1] / o[0] - 1) <= 0.1, `${v}: ${o}`); cik.push(o.map((x) => x.toFixed(1)).join('/'));
    }
    return 'kurucu/misafir ' + cik.join(' ');
});

/* ---------- rakip zorluğu: çocuk örnekleri de bottur ---------- */
const COCUK = { acemi: { hiz: 10, guc: 13, gec: 21, hata: 60, bekle: 24, ongoru: 0, sektir: 0.05, dalgin: 0.12 }, orta: { hiz: 14, guc: 18, gec: 17, hata: 36, bekle: 12, ongoru: 0, sektir: 0.15, dalgin: 0.05 }, iyi: { hiz: 19, guc: 24, gec: 13, hata: 20, bekle: 5, ongoru: 1, sektir: 0.3, dalgin: 0 } };
let enDuran = 0; const sureler = [];
function mac(cocuk, no, kez, r) {      // kez: üst üste yenilgi (0-5)
    const z = R.kolay(R.HUY[no - 1], kez), m = M.yeni({ maxV: z.maxV, kale: [S.KALE, z.kale], rnd: r }), k = K.macKur({ kale: [S.KALE, z.kale] }), B = R.bot(z, 1, r); let dur = 0;
    if (kez) m.kalkan[0] = 1;
    while (!k.bitti) {
        cocuk(m); B(m);
        const g = M.adim(m);
        if (g >= 0) { K.golYaz(k, g, m); M.servis(m, 1 - g); dur = 0; continue; }
        if (hiz(m.d) < 0.8) enDuran = Math.max(enDuran, ++dur); else dur = 0;
        K.macAdim(k, m);
        assert.ok(k.n < 60 * 600, 'maç bitmiyor');
    }
    sureler.push(k.n / 60);
    return k;
}
const oran = (yap, no, kez, N, t) => { let w = 0; for (let i = 0; i < N; i++) { const r = tohum(t + i * 101 + no * 7919), k = mac(yap(r), no, kez, r); if (k.sk[0] > k.sk[1]) w++; } return Math.round(100 * w / N); };
const ornek = (ad) => (r) => R.bot(COCUK[ad], 0, r);
/* Gerçek çocuğa yakın örnek: diski `gec` adım geriden görür, eli adımda en çok `el` birim gider, `sas` kadar şaşar.
   kovala: hep diskin arkasında · karisik: arkasına geçip vurur · ort: yalnız kalesini örter */
const cocuk = (tur, gec, el, sas) => (r) => {
    const G = []; let sx = 0, say = 0, vx = 0, vy = 0, faz = 0;
    return (m) => {
        G.push({ ...m.d }); const g = G.length > gec ? G.shift() : G[0], t = m.t[0];
        if (--say <= 0) { say = 30 + r() * 30; sx = (r() * 2 - 1) * sas; }
        const px = Math.min(450, Math.max(30, g.x + g.vx * gec * 0.6)), py = g.y + g.vy * gec * 0.6; let hx, hy = 700;      // gecikmenin yarısı kadar ilerisini kestirir
        if (tur === 'ort') hx = px + sx;
        else if (tur === 'kovala') { if (py > 400) { hx = px + sx * 0.5; hy = t.y > py + 20 ? py - 10 : Math.min(756, py + 60); } else { hx = 240 + (px - 240) * 0.4 + sx * 0.5; hy = 690; } } else if (py > 400 && g.vy < 4) {
            if (faz > 0) { faz--; hx = px + (px - t.x) * 0.2; hy = py - 40; } else { hx = px + sx * 0.5; hy = Math.min(752, py + 60); if (Math.hypot(t.x - px, t.y - (py + 60)) < 30) faz = 9; }
        } else hx = (py > 400 ? px : 240 + (px - 240) * 0.5) + sx * 0.5;
        const dx = hx - t.x, dy = hy - t.y, u = Math.hypot(dx, dy) || 1, k = Math.min(el, u * 0.45) / u;
        vx += (dx * k - vx) * 0.6; vy += (dy * k - vy) * 0.6; t.hx = t.x + vx; t.hy = t.y + vy;
    };
};
const KUCUK = [cocuk('kovala', 22, 13, 50), cocuk('karisik', 22, 13, 50)];      // 370 ms gecikme
const gezgin = (r) => { let n = 0; return (m) => { if (n++ % 20 === 0) { m.t[0].hx = 40 + r() * 400; m.t[0].hy = 430 + r() * 330; } }; };

const N = DOK ? 200 : 40, PAY = DOK ? 0 : 12;      // CI'da az maç: ölçüye örnekleme payı eklenir
dene(`rakip zorluğu (${N} maç)`, () => {
    const cik = [];
    for (let no = 1; no <= 9; no++) {
        const o = oran(ornek('orta'), no, 0, N, 11), a3 = oran(ornek('acemi'), no, 3, N, 23), g = oran(gezgin, no, 0, N, 31);
        cik.push(`${no} ${K.MAC[no].ad}: orta %${o}, 3 yenilgi sonrası acemi %${a3}, rastgele %${g}` + (DOK ? `, acemi %${oran(ornek('acemi'), no, 0, N, 41)}, iyi %${oran(ornek('iyi'), no, 0, N, 51)}, 3 yenilgi sonrası orta %${oran(ornek('orta'), no, 3, N, 61)}` : ''));
        if (!DOK || process.argv.includes('--sik')) {
            assert.ok(o >= (no <= 3 ? 75 : no <= 6 ? 45 : 30) - PAY, `${no}: orta çocuk %${o}`); if (no > 6) assert.ok(o <= 65 + PAY, `${no}: çok kolay %${o}`);
            assert.ok(a3 >= 45 - PAY, `${no}: 3 yenilgi sonrası %${a3}`); assert.ok(g <= (no === 1 ? 15 : 5) + PAY / 3, `${no}: rastgele robot %${g}`);
        }
    }
    sureler.sort((a, b) => a - b); const q = (p) => Math.round(sureler[Math.floor(sureler.length * p)]);
    assert.ok(q(0.95) <= 200, 'maçların %95’i ' + q(0.95) + ' sn'); assert.ok(enDuran < 240, 'disk en çok ' + enDuran / 60 + ' sn durdu');
    return '\n       ' + cik.join('\n       ') + `\n       süre ortanca ${q(0.5)} sn, %95'i ${q(0.95)} sn; duran disk en çok ${(enDuran / 60).toFixed(1)} sn`;
});

dene('yenilen çocuğa el verme: 5 kademe, her kademede kolaylaşır', () => {
    assert.equal(R.YARDIM.length - 1, K.EN_YENILGI, 'kayıt ile yardım aynı kademede biter');
    for (let no = 1; no <= 9; no++) for (let k = 1; k <= 5; k++) { const a = R.kolay(R.HUY[no - 1], k - 1), b = R.kolay(R.HUY[no - 1], k); assert.ok(b.hiz <= a.hiz && b.guc <= a.guc && b.maxV <= a.maxV && b.gec >= a.gec && b.hata >= a.hata && b.kale >= a.kale, `${no}, ${k}. kademe zorlaştı`); }
    assert.deepEqual(R.kolay(R.HUY[8], 9), R.kolay(R.HUY[8], 5)); assert.deepEqual({ ...R.kolay(R.HUY[8], 0) }, { ...R.HUY[8] }, 'yenilmeyene rakip aynı');
    const cik = [];
    for (const no of [7, 8, 9]) for (const [i, y] of KUCUK.entries()) {
        const o = [0, 3, 5].map((kez) => oran(y, no, kez, 2 * N, 71));
        assert.ok(o[1] >= 45 - PAY && o[2] >= 60 - PAY && o[1] > o[0], `${no}: ${o}`); cik.push(`${no}${i ? 'b' : 'a'} %${o.join(' → %')}`);
    }
    return 'küçük çocuk 0, 3, 5 yenilgi sonrası ' + cik.join(', ');
});

dene('altın gol uzamaz: yalnız kalesini örten çocuğun maçı da 5 dakikadan önce biter', () => {
    const b = sureler.length; let en = 0, uzun = 0;
    for (const [q, y] of [cocuk('ort', 12, 28, 15), cocuk('ort', 18, 16, 35)].entries()) for (let no = 1; no <= 9; no++) for (let i = 0; i < N / 2; i++) { const r = tohum(501 + i * 37 + no * 91 + q), k = mac(y(r), no, i % 2 * 3, r); en = Math.max(en, k.n / 60); if (k.n > 12000) uzun++; }
    sureler.length = b;
    assert.ok(en <= 300, 'en uzun ' + en); assert.ok(uzun <= N * 9 * 0.05, '200 saniyeyi aşan ' + uzun);
    const m = M.yeni({ rnd: tohum(3) }), k = K.macKur({}); let ses = ''; for (let i = 0; i < K.SURE + 599; i++) K.macAdim(k, m); assert.equal(m.enAz, 0); for (let i = 0; i < 2; i++) ses = K.macAdim(k, m) || ses; assert.equal(ses, 'hizli', 'çocuğa bir kez söylenir');
    assert.equal(M.yeni().enAz, 0, 'çevrim içi maçta ve okulda kapalı');
    return `en uzun ${en.toFixed(0)} sn, 200 sn'yi aşan ${uzun}/${N * 9}`;
});

dene('Sektirme Okulu: her görevin geniş bir yolu var, 3-6 düz vuruşla geçilmez, çizgi gerçek yolu gösterir', () => {
    const cik = [];
    for (let no = 1; no <= 6; no++) {
        const [c] = K.okulCozum(no); assert.ok(c && c.genis >= 5, `${no}: gol açısı ${c && c.genis}`); cik.push(`${no}: ${c.genis}°`);
        assert.ok(K.OKUL[no].soz.length <= 45);
        const m = K.okulMasa(no);
        if (no >= 3) for (let a = -80; a <= 80; a += 0.5) { const y = M.yol(m, 10 * Math.sin(a * Math.PI / 180), -10 * Math.cos(a * Math.PI / 180), 0); assert.ok(y.gol !== 0 || y.sek.length > 0, `${no}: düz yol ${a}°`); }
        // çizgi ile gerçek vuruş: tokmak diske çözüm yönünde vurur
        const a = c.aci * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a), cizgi = M.yol(m, 12 * ux, 12 * uy, 2), t = m.t[0];
        sabit(t, m.d.x - ux * 60, m.d.y - uy * 60); let ilk = null, gol = -1;
        for (let i = 0; i < 300 && gol < 0; i++) { if (i < 6) { t.hx += ux * 10; t.hy += uy * 10; } gol = M.adim(m); const d = m.olay.find((o) => o[0] === 'duvar'); if (d && !ilk) ilk = d; }
        assert.equal(gol, 0, `${no}: çözüm yönünde vuruş gol olmadı`);
        if (no >= 3) assert.ok(Math.hypot(ilk[1] - cizgi.sek[0].x, ilk[2] - cizgi.sek[0].y) <= 8, `${no}: çizgi ${cizgi.sek[0].y}, gerçek ${ilk[2]}`);
    }
    return cik.join(', ');
});

dene('sorular: tek doğru, üç ayrı şık, doğru yer eşit dağılır', () => {
    const r = tohum(77), adet = 2000;
    for (const [tur, kupa] of [['yansima', 1], ['nisan', 2], ['gol', 1], ['gol', 2], ['gol', 3], ['aci', 3]]) {
        const yer = [0, 0, 0], n = tur === 'nisan' ? 600 : adet;
        for (let i = 0; i < n; i++) {
            const q = K.URET[tur](r, kupa); yer[q.dogru]++;
            assert.equal(new Set(q.sik).size, 3, JSON.stringify(q)); assert.ok(q.metin.length <= 75 && q.ders.length <= 50);
            if (tur === 'yansima') { const { t, yol } = q.resim; assert.equal(yol[q.dogru], t); assert.equal(yol.filter((x) => Math.abs(x - t) < 18).length, 1); }
            if (tur === 'nisan') { q.resim.nokta.forEach((y, k) => { const s = K.nisanYolu(q.resim, y); assert.equal(s.gol === 0 && s.sek.length === 1, k === q.dogru, JSON.stringify(q.resim)); }); const P = q.resim.nokta; assert.ok(P[0] - P[1] >= 60 && P[1] - P[2] >= 60); }
            if (tur === 'aci') { const t = q.resim.t; assert.equal(q.sik[q.dogru], t < 90 ? 'Dar' : t === 90 ? 'Dik' : 'Geniş'); }
            if (tur === 'gol') {
                const [a, b] = q.metin.match(/\d+/g).map(Number), c = +q.sik[q.dogru];
                if (kupa === 1) assert.ok(a - b === c && a <= 10 && c > 0);
                if (kupa === 2) assert.ok(a * b === c && a >= 2 && a <= 5 && b >= 2 && b <= 6);
                if (kupa === 3) { const bol = { İki: 2, Üç: 3, Dört: 4, Beş: 5 }[q.metin.match(/(İki|Üç|Dört|Beş) vuruştan/)[1]]; assert.ok(c * bol === a && c >= 2 && c <= 9); }
                assert.ok(q.sik.every((x) => +x > 0));
            }
        }
        for (const y of yer) assert.ok(Math.abs(y / n - 1 / 3) <= 0.05, `${tur}: ${yer}`);
    }
    for (let k = 1; k <= 3; k++) for (let i = 0; i < 200; i++) { const a = K.soru(k, '', r), b = K.soru(k, a.tur, r); assert.notEqual(a.tur, b.tur); assert.ok(K.TURLER[k].includes(a.tur) && K.TURLER[k].includes(b.tur)); }
});

dene('kurallar: yıldız, altın gol, sıra, kayıt, ad', () => {
    const m = M.yeni(), k = K.macKur({}); m.sonVuran = 0; m.sekme = 1;
    K.golYaz(k, 0, m); m.sekme = 0; K.golYaz(k, 1, m); K.golYaz(k, 0, m); assert.equal(K.macYildiz(k), 2, 'sürerken kazanma yazılmaz'); assert.equal(K.golYaz(k, 0, m), true);
    assert.deepEqual(K.gorevler(k), [true, true, true]); assert.equal(K.macYildiz(k), 3);
    const y = K.macKur({ sk: [0, 3], bitti: true, sektirme: true }); assert.equal(K.macYildiz(y), 0, 'kaybedene yıldız yok');
    const a = K.macKur({}); let h = ''; for (let i = 0; i < K.SURE; i++) h = K.macAdim(a, m) || h; assert.equal(h, 'altin'); for (let i = 0; i < 3000; i++) K.macAdim(a, m); assert.deepEqual(m.kale, [300, 300]); assert.equal(K.golYaz(a, 1, m), true);
    const s = K.macKur({ sk: [2, 1] }); let b = ''; for (let i = 0; i < K.SURE; i++) b = K.macAdim(s, m) || b; assert.equal(b, 'bitti');
    assert.equal(K.siradaki(K.oku('')), 'okul-1'); assert.equal(K.siradaki(K.oku('{"v":1,"okul":{"1":2,"2":1,"3":1},"mac":{"1":1}}')), 'mac-2');
    assert.equal(K.sozu('mac-5'), 'Sınıf Kupası, 2. maç: Penguen'); assert.equal(K.sozu('okul-4'), 'Sektirme Okulu, 4. görev');
    for (const bozuk of ['{', 'null', '[]', '{"v":2}', '{"v":1,"mac":7,"okul":{"1":"x","99":3},"kupa":null,"son":"kötü"}', '"a"']) assert.deepEqual(K.oku(bozuk), { v: 1, mac: {}, okul: {}, kupa: {}, yenilgi: {}, son: '' });
    assert.equal(K.adKisalt('Ada %1'), 'Ada %1'); assert.equal(K.adKisalt(''), 'Rakip'); assert.equal(Array.from(K.adKisalt('🦊'.repeat(20))).length, 12); assert.equal(K.adKisalt('Abdurrahmangazi'), 'Abdurrahman…');
    assert.equal(K.oku('{"v":1,"yenilgi":{"9":5,"8":3}}').yenilgi[9], 5); assert.equal(K.oku('{"v":1,"yenilgi":{"8":3}}').yenilgi[8], 3, 'eski kayıt geçerli'); assert.equal(new Set([1, 2, 3].map(K.ogut)).size, 3);
    assert.equal(K.macPuan(true, 3), 300); assert.equal(K.macPuan(false, 3), 100);
});

/* ---------- çevrim içi: gecikmeli, titreyen ağ. Misafir ekranda GÖRDÜĞÜNE göre oynar ---------- */
function agMaci(gidis, tohumu, sn, bozuk) {
    const r = tohum(tohumu), m = M.yeni({ rnd: r }), on = O.ac(), A = R.bot(COCUK.orta, 0, r), B = R.bot(COCUK.orta, 1, r), G = { d: { ...m.d, y: 300 }, t: [{ x: 240, y: 660 }, { x: 240, y: 140 }] };
    const kutu = [[], []], son = [0, 0], yolla = (i, t, v) => { son[i] = Math.max(son[i] + 0.01, t + gidis(r)); kutu[i].push({ t: son[i], v }); };
    const s = { kare: 0, ic: 0, en: 0, oEn: 0, serbest: 0, kirik: 0, vurus: [0, 0], gol: 0 }; let bekle = 0, p1 = null, p2 = null, oyna = false, sus = 0;
    for (let n = 0; n < sn * 60; n++) {
        const t = n * S.ADIM;
        for (; kutu[0].length && kutu[0][0].t <= t; kutu[0].shift()) M.paket(m, 1, kutu[0][0].v.px, kutu[0][0].v.py);
        if (bekle) { bekle--; M.yalnizTokmak(m); if (bekle === 40) M.servis(m, n & 1); } else { A(m); if (M.adim(m) >= 0) { bekle = 90; s.gol++; } }
        if (bozuk && n % 600 === 300) sus = t + bozuk;                      // bağlantı bir süre susar
        if (n % 2 === 0 && t > sus) yolla(1, t, AG.paketle(m, [0, 0], bekle > 40 ? 2 : bekle ? 0 : 1, 1, null));
        for (; kutu[1].length && kutu[1][0].t <= t; kutu[1].shift()) { const v = kutu[1][0].v; oyna = v.ph === 1; on.paket(v, on.simdi() + r() * 10, oyna); }
        if (oyna) B(G);
        const c = on.adim(G.t[1].hx === undefined ? 240 : G.t[1].hx, G.t[1].hy === undefined ? 140 : G.t[1].hy, oyna);
        Object.assign(G.d, { x: c.x, y: c.y, vx: c.vx, vy: c.vy }); G.t[1].x = c.bx; G.t[1].y = c.by; G.t[0].x = c.hx; G.t[0].y = c.hy;
        if (n % 3 === 0) { on.yollandi(Math.round(c.bx), Math.round(c.by)); yolla(0, t, { px: Math.round(c.bx), py: Math.round(c.by) }); }
        for (const e of c.olay) if (e[0] === 'vurus') s.vurus[e[4]]++;
        assert.ok(Number.isFinite(c.x + c.y + c.bx + c.by + c.hx + c.hy), 'sayı değil');
        if (!oyna || t < sus + 900) { p1 = p2 = null; continue; }
        const u = Math.hypot(c.x - c.bx, c.y - c.by), w = Math.hypot(c.x - c.hx, c.y - c.hy), R0 = S.DR + S.TR; s.kare++;
        if (R0 - u > 3) s.ic++;
        s.en = Math.max(s.en, R0 - u); s.oEn = Math.max(s.oEn, R0 - w);
        if (p2 && Math.min(u, w) > 90 && c.x > 48 && c.x < 432 && c.y > 48 && c.y < 752) { const v1 = [p1[0] - p2[0], p1[1] - p2[1]], v2 = [c.x - p1[0], c.y - p1[1]], h = Math.max(Math.hypot(...v1), Math.hypot(...v2)); if (h > 3) { s.serbest++; if (Math.hypot(v2[0] - v1[0], v2[1] - v1[1]) / h > 0.35) s.kirik++; } }
        p2 = p1; p1 = [c.x, c.y];
    }
    s.yas = on.gecikme(); return s;
}
dene('çevrim içi: geciken ağda disk misafirin tokmağının içinden geçmez, takılmadan akar', () => {
    const cik = [];
    for (const [ad, g, enKirik, bozuk] of [['ev', (r) => 35 + r() * 10, 8], ['okul', (r) => 60 + r() * 30 + (r() < 0.03 ? 60 * r() : 0), 10], ['zayıf', (r) => 110 + r() * 60 + (r() < 0.05 ? 150 * r() : 0), 12], ['kesilen', (r) => 60 + r() * 30, 12, 1200]]) {
        const T = { kare: 0, ic: 0, en: 0, oEn: 0, serbest: 0, kirik: 0, vurus: [0, 0], gol: 0 };
        for (let i = 0; i < 4; i++) { const s = agMaci(g, 90 + i * 13, 90, bozuk); for (const k of ['kare', 'ic', 'serbest', 'kirik', 'gol']) T[k] += s[k]; T.en = Math.max(T.en, s.en); T.oEn = Math.max(T.oEn, s.oEn); T.vurus = T.vurus.map((x, k) => x + s.vurus[k]); T.yas = s.yas; }
        const ic = 100 * T.ic / T.kare, kirik = 100 * T.kirik / T.serbest;
        cik.push(`${ad}: iç içe kare %${ic.toFixed(2)}, en derin ${T.en.toFixed(1)}/${T.oEn.toFixed(1)}, takılan kare %${kirik.toFixed(1)}, vuruş ${T.vurus.join('/')}, gol ${T.gol}, haberin yaşı ${T.yas.toFixed(0)} ms`);
        if (DOK) continue;
        assert.ok(ic <= 0.5 && T.en <= 8 && T.oEn <= 8, ad + ' içinden geçti: ' + cik.at(-1)); assert.ok(kirik <= enKirik, ad + ' takılıyor: ' + cik.at(-1));
        assert.ok(Math.min(...T.vurus) > 40 && T.gol > 0, ad + ' maç oynanmadı: ' + cik.at(-1));
    }
    return '\n       ' + cik.join('\n       ');
});

console.log(rapor.join('\n') + '\nHava Hokeyi motor testi: tamam');
