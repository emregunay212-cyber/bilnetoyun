/* Ateş & Buz — oyun motoru (saf: DOM, tuval, ağ yok; Node'da da çalışır).
   Kural ve hareket yalnız buradadır. Çizim `cizim.js`, ağ ve döngü `oyun.js`, bölümler `bolumler.js`.
   Birim: piksel ve kare (60 kare/sn, sabit adım). Hücre 36 px. y aşağı artar.
   Testler ve bölüm çözücü aynı dosyayı kullanır: tests/ates-buz-motor.mjs, tools/ates-buz-cozucu.mjs. */

export const B = 36;

/* Hareket sabitleri. Değişirse bölümlerin ölçüsü değişir: `npm run test:ates-buz` + çözücü yeniden koşulur.
   Tam zıplama 122 px (3 hücrelik basamağa çıkar, 4 hücreliğe çıkamaz), düz zeminde ≈ 4 hücre ileri. */
export const HAREKET = {
    HIZ: 3.3, IVME_YER: 0.75, IVME_HAVA: 0.5, IVME_BUZ: 0.11, DUR_YER: 0.9, DUR_HAVA: 0.35, DUR_BUZ: 0.045,
    ZIPLA: 10.1, CEKIM_YUKARI: 0.4, CEKIM_ASAGI: 0.56, DUSME: 10, KES: 0.45,
    COYOTE: 6, BELLEK: 8, BASAMAK: 15, KOSE: 11,
    ITME: 1.7, MAKINE: 2.4, KAPAN: 6, YEL: 0.95, YEL_HIZ: 5.4,
    HAVUZ: 14, HAVUZ_ISLAK: 9, ERIME: 1 / 26, PUF: 42, KAPI: 36,
};
export const OYUNCU = { w: 24, h: 48 };
export const KUP = 34;

// Izgara kodları
export const BOS = 0, TAS = 1, KAYGAN = 2, TAHTA = 3, LAV = 4, SU = 5, CAMUR = 6, BUZBLOK = 7, KORBLOK = 8;
const havuzMu = (k) => k === LAV || k === SU || k === CAMUR;
const UYGUN = { ates: LAV, buz: SU };       // kendi havuzunda yürür
const ERITIR = { ates: BUZBLOK, buz: KORBLOK };

const cakisir = (a, x, y, w, h) => a.x < x + w && a.x + a.w > x && a.y < y + h && a.y + a.h > y;

/* ── Bölüm durumu ───────────────────────────────────────────────
   b: bölüm (değişmez; bolum-kur.js üretir) · d: durum (her karede değişir, düz veri → kopyalanabilir) */
export function yeniDurum(b) {
    return {
        t: 0,
        p: [oyuncu('ates', b.ates), oyuncu('buz', b.buz)],
        kup: b.kup.map((k) => ({ x: k.x, y: k.y, w: KUP, h: KUP, vx: 0, vy: 0, yer: false, alt: null })),
        mak: b.mak.map((m) => ({ x: m.x, y: m.y, w: m.w, h: m.h, p: 0, dur: false })),
        dug: b.dug.map(() => ({ basili: false, sure: 0 })),
        kol: b.kol.map((k) => !!k.acik),
        blok: b.blok.map(() => 0),
        tas: b.tas.map(() => 0),            // mücevher: 0 duruyor, 1 toplandı
        kanal: b.kanallar.map(() => false),
        bitis: 0, tamam: false, olay: [],
    };
}
function oyuncu(tip, yer) {
    return {
        tip, x: yer.x, y: yer.y, w: OYUNCU.w, h: OYUNCU.h, vx: 0, vy: 0, yon: 1, yer: false, alt: null, kaygan: false,
        coyote: 0, bellek: 0, basili: false, zip: false, bekle: 0, gecit: -1, itiyor: false, kapida: false, dusus: 0,
        gx: yer.x, gy: yer.y, uzak: false,
    };
}

export function kopya(d) {
    return {
        t: d.t, p: d.p.map((o) => ({ ...o })), kup: d.kup.map((o) => ({ ...o })), mak: d.mak.map((o) => ({ ...o })),
        dug: d.dug.map((o) => ({ ...o })), kol: d.kol.slice(), blok: d.blok.slice(), tas: d.tas.slice(), kanal: d.kanal.slice(),
        bitis: d.bitis, tamam: d.tamam, olay: [],
    };
}

/* ── Katı parçalar ──────────────────────────────────────────── */
export function hucre(b, d, c, r) {
    if (c < 0 || c >= b.en || r < 0 || r >= b.boy) return TAS;
    const k = b.izgara[r * b.en + c];
    if (k === BUZBLOK || k === KORBLOK) return d.blok[b.blokNo[r * b.en + c]] >= 1 ? BOS : k;
    return k;
}

// Kutuyla çakışan katılar: { x, y, w, h, tur: 'hucre'|'mak'|'kup', no, kod }. Tahta yalnız `tahta` istenirse gelir (tek yönlü).
function katilar(b, d, x, y, w, h, haric, tahta) {
    const l = [];
    const c0 = Math.floor(x / B), c1 = Math.ceil((x + w) / B) - 1, r0 = Math.floor(y / B), r1 = Math.ceil((y + h) / B) - 1;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const k = hucre(b, d, c, r);
        if (k === BOS || (k === TAHTA && !tahta)) continue;
        const ust = havuzMu(k) ? HAREKET.HAVUZ : 0;
        if (y + h > r * B + ust) l.push({ x: c * B, y: r * B + ust, w: B, h: B - ust, tur: 'hucre', no: r * b.en + c, kod: k });
    }
    for (let i = 0; i < d.mak.length; i++) {
        const m = d.mak[i];
        if (haric !== m && cakisir(m, x, y, w, h)) l.push({ x: m.x, y: m.y, w: m.w, h: m.h, tur: 'mak', no: i, kod: TAS });
    }
    for (let i = 0; i < d.kup.length; i++) {
        const k = d.kup[i];
        if (haric !== k && cakisir(k, x, y, w, h)) l.push({ x: k.x, y: k.y, w: k.w, h: k.h, tur: 'kup', no: i, kod: TAS });
    }
    return l;
}
const PAY = 0.001;
export const serbest = (b, d, g, x, y, haric) => !katilar(b, d, x + PAY, y + PAY, g.w - 2 * PAY, g.h - 2 * PAY, g).some((k) => !haric || !haric(k));

/* ── Hareket ────────────────────────────────────────────────── */
function ustundekiler(d, tur, no) {
    const l = [];
    for (const g of [...d.p, ...d.kup]) if (g.alt && g.alt.tur === tur && g.alt.no === no) l.push(g);
    return l;
}

// Küpü yatay iter; üstündekiler de gelir. Ne kadar gittiğini döndürür.
function kupIt(b, d, no, dx) {
    const k = d.kup[no];
    if (!serbest(b, d, k, k.x + dx, k.y)) {
        // engele tam yaslan
        const l = katilar(b, d, k.x + dx, k.y + PAY, k.w, k.h - 2 * PAY, k);
        let hedef = k.x + dx;
        for (const s of l) hedef = dx > 0 ? Math.min(hedef, s.x - k.w) : Math.max(hedef, s.x + s.w);
        if (Math.sign(hedef - k.x) !== Math.sign(dx)) return 0;
        dx = hedef - k.x;
    }
    // Karşıda oyuncu varsa itme (arada ezilmesin)
    for (const o of d.p) if (!o.bekle && cakisir(o, k.x + dx, k.y + PAY, k.w, k.h - 2 * PAY) && !cakisir(o, k.x, k.y + PAY, k.w, k.h - 2 * PAY)) return 0;
    k.x += dx;
    for (const g of ustundekiler(d, 'kup', no)) if (!g.uzak && serbest(b, d, g, g.x + dx, g.y)) g.x += dx;
    return dx;
}

function yatay(b, d, g, dx, oyuncuMu) {
    if (!dx) return;
    g.x += dx;
    for (let deneme = 0; deneme < 4; deneme++) {
        const l = katilar(b, d, g.x + PAY, g.y + PAY, g.w - 2 * PAY, g.h - 2 * PAY, g);
        if (!l.length) return;
        // en önce değdiğimiz engel
        let s = l[0];
        for (const k of l) if (dx > 0 ? k.x < s.x : k.x + k.w > s.x + s.w) s = k;
        if (oyuncuMu) {
            const ust = Math.min(...l.map((k) => k.y));
            if (g.yer && g.y + g.h - ust <= HAREKET.BASAMAK && l.every((k) => k.tur !== 'kup')) {   // alçak basamak (havuz kenarı): çık
                if (serbest(b, d, g, g.x, ust - g.h)) { g.y = ust - g.h; return; }
            }
            if (s.tur === 'kup' && g.yer && g.y + g.h > s.y + 6) {
                g.itiyor = true;
                const once = d.kup[s.no].x;
                const git = kupIt(b, d, s.no, Math.sign(dx) * Math.min(Math.abs(dx), HAREKET.ITME));
                if (git) {
                    g.x = dx > 0 ? once + git - g.w : once + git + s.w;
                    g.vx = git;
                    if (serbest(b, d, g, g.x, g.y)) return;
                }
            }
        }
        g.x = dx > 0 ? s.x - g.w : s.x + s.w;
        g.vx = 0;
    }
}

function dikey(b, d, g, dy, oyuncuMu) {
    const onceAlt = g.y + g.h;
    g.y += dy;
    g.yer = false; g.alt = null; g.kaygan = false;
    let l = katilar(b, d, g.x + PAY, g.y + PAY, g.w - 2 * PAY, g.h - 2 * PAY, g, dy > 0)
        .filter((k) => k.kod !== TAHTA || onceAlt <= k.y + 0.5);
    if (!l.length) return;
    if (dy >= 0) {
        let s = null;
        const orta = g.x + g.w / 2;
        for (const k of l) {
            if (!s || k.y < s.y - PAY) s = k;
            else if (Math.abs(k.y - s.y) <= PAY && Math.abs(k.x + k.w / 2 - orta) < Math.abs(s.x + s.w / 2 - orta)) s = k;
        }
        g.y = s.y - g.h; g.vy = 0; g.yer = true;
        g.alt = { tur: s.tur, no: s.no, kod: s.kod };
        g.kaygan = s.kod === KAYGAN;
        return;
    }
    // tavan: köşeye azıcık takıldıysa yana sıyır
    if (oyuncuMu) {
        const sol = Math.min(...l.map((k) => k.x)), sag = Math.max(...l.map((k) => k.x + k.w));
        const sagaKay = sag - g.x, solaKay = g.x + g.w - sol;
        for (const kay of [sagaKay, -solaKay]) {
            if (Math.abs(kay) <= HAREKET.KOSE && serbest(b, d, g, g.x + kay, g.y)) { g.x += kay; return; }
        }
    }
    g.y = Math.max(...l.map((k) => k.y + k.h)); g.vy = 0; g.zip = false;
}

/* ── Makineler (asansör, köprü, sal; kapı): kanal açılınca p: 0 → yol ── */
function makineler(b, d) {
    for (let i = 0; i < d.mak.length; i++) {
        const m = d.mak[i], t = b.mak[i];
        const acik = d.kanal[t.kanal] !== !!t.ters;
        const hedef = acik ? t.yol : 0, fark = hedef - m.p;
        m.dur = false;
        if (!fark) continue;
        const adim = Math.sign(fark) * Math.min(Math.abs(fark), fark < 0 && t.kapi ? HAREKET.KAPAN : t.hiz || HAREKET.MAKINE);     // kapı hızlı iner: düğmeyi bırakıp altından kaçılamaz
        if (t.kapi) {       // kapı yukarı toplanır, inerken altında biri varsa bekler
            const h = t.h - (m.p + adim);
            if (h > m.h && [...d.p, ...d.kup].some((g) => !g.bekle && cakisir(g, m.x + PAY, m.y, m.w - 2 * PAY, h - PAY))) { m.dur = true; continue; }
            m.h = h; m.p += adim;
            continue;
        }
        const dx = t.x + t.yx * (m.p + adim) - m.x, dy = t.y + t.yy * (m.p + adim) - m.y;
        if (makineTasi(b, d, i, dx, dy)) m.p += adim; else m.dur = true;
    }
}
function makineTasi(b, d, no, dx, dy) {
    const m = d.mak[no];
    const binen = [];
    const topla = (tur, n) => { for (const g of ustundekiler(d, tur, n)) if (!binen.includes(g)) { binen.push(g); const k = d.kup.indexOf(g); if (k >= 0) topla('kup', k); } };
    topla('mak', no);
    const yx = m.x + dx, yy = m.y + dy;
    const itilen = [...d.p, ...d.kup].filter((g) => !g.bekle && !binen.includes(g) && cakisir(g, yx + PAY, yy + PAY, m.w - 2 * PAY, m.h - 2 * PAY));
    const hepsi = [...binen, ...itilen];
    const grup = (k) => (k.tur === 'mak' && k.no === no) || (k.tur === 'kup' && hepsi.includes(d.kup[k.no]));
    const yeni = [];
    for (const g of hepsi) {
        if (g.uzak) {                       // ağdaki oyuncu kendi ekranında taşınır; burada yalnız ezilmesin
            if (itilen.includes(g) && Math.abs(g.y + g.h - m.y) > 26) return false;
            continue;
        }
        if (g.bekle) continue;
        // Yatay makine binenin üstünden kayabilir, dikeyde binen birlikte gider
        if (serbest(b, d, g, g.x + dx, g.y + dy, grup)) yeni.push(g);
        else if (itilen.includes(g) || dy < 0) {
            // Kenardan taşan binen tavana takılacaksa makinenin ortasına doğru çekilir; yer yoksa makine bekler
            const yon = Math.sign(m.x + m.w / 2 - g.x - g.w / 2) || 1;
            let s = 1;
            for (; s <= 26 && !serbest(b, d, g, g.x + dx + yon * s, g.y + dy, grup); s++);
            if (s > 26 || itilen.includes(g)) return false;
            g.x += yon * s;
            yeni.push(g);
        }
    }
    m.x = yx; m.y = yy;
    for (const g of yeni) { g.x += dx; g.y += dy; }
    return true;
}

/* ── Bir kare ────────────────────────────────────────────────
   giris: [ {sol,sag,zipla}, {sol,sag,zipla} ] (Ateş, Buz). `uzak` oyuncu (ağdaki eş) burada hareket ettirilmez:
   konumu dışarıdan yazılır, yalnız düğmeye basar, taş toplar, küp iter. */
export function adim(b, d, giris) {
    d.t++;
    d.olay.length = 0;
    dugmeler(b, d);
    makineler(b, d);
    kupler(b, d);
    for (let i = 0; i < 2; i++) oyuncuAdim(b, d, d.p[i], giris[i] || {});
    temaslar(b, d);
    return d;
}

/* Misafirin ekranı: dünya (makine, küp, düğme, taş) ev sahibinden gelir; yalnız kendi oyuncusu burada hesaplanır.
   Makine/küp konumu dışarıdan `tasi` ile yazılır (üstündeki oyuncu birlikte gider). */
export function adimMisafir(b, d, ben, giris) {
    d.t++;
    d.olay.length = 0;
    oyuncuAdim(b, d, d.p[ben], giris);
    temasOyuncu(b, d, d.p[ben], ben, true);
}
export function disaridanTasi(b, d, tur, no, x, y) {
    const g = d[tur][no], dx = x - g.x, dy = y - g.y;
    if (!dx && !dy) return;
    const binen = ustundekiler(d, tur, no).filter((o) => o.tip && !o.uzak);
    g.x = x; g.y = y;
    for (const o of binen) if (serbest(b, d, o, o.x + dx, o.y + dy, (k) => k.tur === tur && k.no === no)) { o.x += dx; o.y += dy; }
    // Gövdesine giren makine/küp oyuncuyu dışarı iter
    for (const o of d.p) {
        if (o.uzak || o.bekle || !cakisir(o, g.x + PAY, g.y + PAY, g.w - 2 * PAY, g.h - 2 * PAY)) continue;
        const kac = [[g.x - o.w - o.x, 0], [g.x + g.w - o.x, 0], [0, g.y - o.h - o.y], [0, g.y + g.h - o.y]]
            .sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]));
        for (const [ax, ay] of kac) if (serbest(b, d, o, o.x + ax, o.y + ay)) { o.x += ax; o.y += ay; break; }
    }
}

export function basar(t, g) {     // g (oyuncu/küp) t düğmesinin üstünde mi
    const pay = g.tip ? 2 : 8;
    return !g.bekle && g.yer && Math.abs(g.y + g.h - t.y) <= 5 && g.x + g.w - pay > t.x - 15 && g.x + pay < t.x + 15;
}
function dugmeler(b, d) {
    for (let i = 0; i < b.dug.length; i++) {
        const t = b.dug[i], s = d.dug[i];
        let basan = basar(t, d.p[0]) || basar(t, d.p[1]);
        for (let j = 0; j < d.kup.length && !basan; j++) basan = basar(t, d.kup[j]);
        const once = s.basili;
        if (basan) s.sure = t.sure || 0; else if (s.sure > 0) s.sure--;
        s.basili = basan || s.sure > 0;
        if (s.basili !== once) d.olay.push({ tur: s.basili ? 'bas' : 'birak', x: t.x, y: t.y });
    }
    // Kanal: bağlı düğme/kollardan biri yeter; `hepsi` işaretli kanalda tümü gerekir
    for (let k = 0; k < b.kanallar.length; k++) {
        let acik = 0, tum = 0;
        for (let i = 0; i < b.dug.length; i++) if (b.dug[i].kanal === k) { tum++; if (d.dug[i].basili) acik++; }
        for (let i = 0; i < b.kol.length; i++) if (b.kol[i].kanal === k) { tum++; if (d.kol[i]) acik++; }
        const v = b.kanallar[k].hepsi ? acik === tum : acik > 0;
        if (v !== d.kanal[k]) { d.kanal[k] = v; d.olay.push({ tur: 'makine', kanal: k, acik: v }); }
    }
}

function kupler(b, d) {
    for (const k of d.kup) {
        const dustu = !k.yer, hiz = k.vy;
        k.vy = Math.min(k.vy + HAREKET.CEKIM_ASAGI, HAREKET.DUSME);
        const yel = yelde(b, d, k);
        if (yel) k.vy = Math.max(k.vy - HAREKET.YEL, -HAREKET.YEL_HIZ * 0.7);
        dikey(b, d, k, k.vy, false);
        if (k.yer && dustu && hiz > 3) d.olay.push({ tur: 'kupIndi', x: k.x + k.w / 2, y: k.y + k.h });
        gecitler(b, d, k);
    }
}

export function yelde(b, d, g) {
    const ox = g.x + g.w / 2, oy = g.y + g.h / 2;
    for (const y of b.yel) {
        if (y.kanal !== null && d.kanal[y.kanal] === !!y.ters) continue;
        if (ox > y.x && ox < y.x + y.w && oy > y.y && oy < y.y + y.h) return y;
    }
    return null;
}

function yaklas(v, hedef, adimBoyu) { return v < hedef ? Math.min(hedef, v + adimBoyu) : Math.max(hedef, v - adimBoyu); }

function oyuncuAdim(b, d, o, g) {
    if (o.bekle) {
        if (--o.bekle === 0) dirilt(b, d, o);
        return;
    }
    if (o.uzak) { uzakIt(b, d, o); return; }
    const H = HAREKET;
    const yon = (g.sag ? 1 : 0) - (g.sol ? 1 : 0);
    if (yon) o.yon = yon;
    o.itiyor = false;
    const ivme = yon ? (o.yer ? (o.kaygan ? H.IVME_BUZ : H.IVME_YER) : H.IVME_HAVA) : (o.yer ? (o.kaygan ? H.DUR_BUZ : H.DUR_YER) : H.DUR_HAVA);
    o.vx = yaklas(o.vx, yon * H.HIZ, ivme);

    if (g.zipla && !o.basili) o.bellek = H.BELLEK; else if (o.bellek > 0) o.bellek--;
    o.basili = !!g.zipla;
    if (o.yer) o.coyote = H.COYOTE; else if (o.coyote > 0) o.coyote--;
    if (o.bellek > 0 && o.coyote > 0) {
        o.vy = -H.ZIPLA; o.bellek = 0; o.coyote = 0; o.yer = false; o.zip = true;
        d.olay.push({ tur: 'zipla', x: o.x + o.w / 2, y: o.y + o.h, kim: o.tip });
    }
    if (o.zip && o.vy < 0 && !g.zipla) { o.vy *= H.KES; o.zip = false; }
    if (o.vy >= 0) o.zip = false;

    o.vy = Math.min(o.vy + (o.vy < 0 ? H.CEKIM_YUKARI : H.CEKIM_ASAGI), H.DUSME);
    if (yelde(b, d, o)) { o.vy = Math.max(o.vy - H.YEL, -H.YEL_HIZ); o.zip = false; }

    yatay(b, d, o, o.vx, true);
    const havada = !o.yer, hiz = o.vy;
    dikey(b, d, o, o.vy, true);
    if (o.yer && havada && hiz > 4) d.olay.push({ tur: 'indi', x: o.x + o.w / 2, y: o.y + o.h, kim: o.tip });
    gecitler(b, d, o);
    guvenliYer(b, d, o);
}

// Misafirin ittiği küp: yerini o bildirir (itKup), kurucudaki küp oraya yürütülür
function uzakIt(b, d, o) {
    const t = o.itKup, k = t && d.kup[t.no];
    if (k && Math.abs(k.y - t.y) < 20) kupIt(b, d, t.no, Math.max(-6, Math.min(6, t.x - k.x)));
}

// Son güvenli durak: iki ayağı da sabit zeminde, havuzda değil. Düşen oyuncu buraya döner (kilitlenme olmaz).
function guvenliYer(b, d, o) {
    if (!o.yer || !o.alt || o.alt.tur !== 'hucre' || (o.alt.kod !== TAS && o.alt.kod !== KAYGAN)) return;
    const r = Math.round((o.y + o.h) / B);
    const s = hucre(b, d, Math.floor((o.x - 3) / B), r), g = hucre(b, d, Math.floor((o.x + o.w + 3) / B), r);
    if ((s !== TAS && s !== KAYGAN) || (g !== TAS && g !== KAYGAN)) return;
    if (d.mak.some((m) => cakisir(o, m.x - 4, m.y - 4, m.w + 8, m.h + 8))) return;
    o.gx = o.x; o.gy = o.y;
}
function dirilt(b, d, o) {
    const ilk = o.tip === 'ates' ? b.ates : b.buz;
    let [x, y] = [o.gx, o.gy];
    if (!serbest(b, d, o, x, y)) [x, y] = [ilk.x, ilk.y];
    Object.assign(o, { x, y, vx: 0, vy: 0, yer: false, alt: null, coyote: 0, bellek: 0, zip: false, gecit: -1, itiyor: false });
    d.olay.push({ tur: 'dogdu', x: x + o.w / 2, y: y + o.h / 2, kim: o.tip });
}

function gecitler(b, d, g) {
    const ox = g.x + g.w / 2, oy = g.y + g.h / 2;
    if (g.gecit >= 0) {
        const u = b.gecit[g.gecit >> 1][g.gecit & 1];
        if (Math.hypot(ox - u.x, oy - u.y) > 40) g.gecit = -1;
        return;
    }
    for (let i = 0; i < b.gecit.length; i++) for (let u = 0; u < 2; u++) {
        const p = b.gecit[i][u];
        if (Math.abs(ox - p.x) > 13 || Math.abs(oy - p.y) > 26) continue;
        const h = b.gecit[i][1 - u];
        const x = h.x - g.w / 2, y = h.y + B - (g.h === KUP ? KUP : OYUNCU.h) - (B - 28);
        if (!serbest(b, d, g, x, y)) continue;
        d.olay.push({ tur: 'gecit', x: ox, y: oy, x2: h.x, y2: h.y });
        g.x = x; g.y = y; g.yer = false; g.alt = null; g.gecit = i * 2 + (1 - u);
        return;
    }
}

function temaslar(b, d) {
    d.p.forEach((o, i) => temasOyuncu(b, d, o, i, false));
    for (let i = 0; i < d.blok.length; i++) {
        if (d.blok[i] <= 0 || d.blok[i] >= 1) continue;
        d.blok[i] += HAREKET.ERIME;
        if (d.blok[i] >= 1) { d.blok[i] = 1; const o = b.blok[i]; d.olay.push({ tur: 'eridi', no: i, x: o.ox, y: o.oy, kod: o.kod }); }
    }
    // Bitiş: ikisi de kendi kapısında
    if (!d.tamam) {
        d.bitis = d.p[0].kapida && d.p[1].kapida ? d.bitis + 1 : 0;
        if (d.bitis >= HAREKET.KAPI) { d.tamam = true; d.olay.push({ tur: 'tamam' }); }
    }
}

function temasOyuncu(b, d, o, i, misafir) {
    if (o.bekle) { o.kapida = false; return; }
    const ox = o.x + o.w / 2, alt = o.y + o.h;
    // havuz (uzak oyuncunun düşmesine kendi ekranı karar verir)
    if (!o.uzak) {
        const r = Math.floor((alt + 0.5) / B);
        if (alt > r * B + HAREKET.HAVUZ_ISLAK) for (const x of [o.x + 5, ox, o.x + o.w - 5]) {
            const k = hucre(b, d, Math.floor(x / B), r);
            if (havuzMu(k) && k !== UYGUN[o.tip]) { dus(d, o, k); return; }
        }
        if (o.y > b.boy * B + 200) { dus(d, o, BOS); return; }
    }
    // mücevher
    for (let n = 0; n < b.tas.length; n++) {
        const m = b.tas[n];
        if (d.tas[n] || (m.tip !== 'yildiz' && m.tip !== o.tip)) continue;
        if (cakisir(o, m.x - 15, m.y - 15, 30, 30)) { d.tas[n] = 1; d.olay.push({ tur: 'tas', x: m.x, y: m.y, tip: m.tip }); }
    }
    // kapı
    const k = b.kapi[i];
    o.kapida = !!(o.yer && Math.abs(ox - k.x) < 17 && Math.abs(alt - k.y) < 6);
    if (misafir) return;
    // kol: yürüdüğü yöne yatar
    for (let n = 0; n < b.kol.length; n++) {
        const l = b.kol[n];
        const hiz = o.vx;
        if (Math.abs(hiz) < 0.6 || !o.yer || Math.abs(ox - l.x) > 14 || Math.abs(alt - l.y) > 6) continue;
        const v = hiz > 0;
        if (d.kol[n] !== v) { d.kol[n] = v; d.olay.push({ tur: 'kol', x: l.x, y: l.y, acik: v }); }
    }
    // element bloğu: dokunan eritir, başladıysa kendi biter
    if (b.blok.length) {
        const c0 = Math.floor((o.x - 3) / B), c1 = Math.floor((o.x + o.w + 3) / B), r0 = Math.floor((o.y + 4) / B), r1 = Math.floor((alt + 2) / B);
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
            if (hucre(b, d, c, r) !== ERITIR[o.tip]) continue;
            const no = b.blokNo[r * b.en + c];
            if (d.blok[no] === 0) { d.blok[no] = HAREKET.ERIME; d.olay.push({ tur: 'erime', no, x: ox, y: o.y + o.h / 2 }); }
        }
    }
}
function dus(d, o, kod) {
    o.bekle = HAREKET.PUF; o.vx = 0; o.vy = 0; o.kapida = false; o.itiyor = false; o.yer = false; o.alt = null; o.dusus++;
    d.olay.push({ tur: 'dustu', x: o.x + o.w / 2, y: o.y + o.h / 2, kim: o.tip, kod });
}
