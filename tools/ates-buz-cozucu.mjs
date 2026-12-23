/* Ateş & Buz — bölüm çözücü ve denetçi (yayına girmez).
   Her bölümü oyunun GERÇEK motoruyla iki karakterle oynar ve şunları söyler:
     • çözülüyor mu (iki kapıya birlikte), kaç hamle · toplanamayan taş var mı
     • kilitlenme var mı: ulaşılabilen her durumdan bitişe yol var mı (yoksa oyuncular bölümü baştan başlatmak zorunda kalır)
     • iş birliği gerekiyor mu: biri hiç kıpırdamadan öteki kapısına varabiliyor mu
   Çözüm (kare kare tuşlar, sıkıştırılmış) tests/ates-buz-cozumler.json'a yazılır; `npm run test:ates-buz` onu yeniden oynatır.

   node tools/ates-buz-cozucu.mjs [--bolum 1,2] [--yaz] [--isci 4] [--sinir 700]
   Yöntem: bir karakter dururken ötekinin gidebildiği her yer taranır (yürü/zıpla/bekle hazır hareketleri), "önemli yer"ler
   (düğme, makine üstü, kapı, bölge) ve dünyanın değiştiği durumlar düğüm olur; düğümler üzerinde enine arama yapılır. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { B, yeniDurum, kopya, adim, yelde, basar, serbest } from '../games/ates-buz/js/motor.js';
import { bolumKur } from '../games/ates-buz/js/bolum-kur.js';

const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DOSYA = path.join(KOK, 'tests', 'ates-buz-cozumler.json');
export const ozet = (t) => crypto.createHash('sha256').update(JSON.stringify([t.harita, t.parca, t.hepsi || null])).digest('hex').slice(0, 12);

/* Hazır hareketler: [ [kare, yön, zıpla], … ]; son parça yere basana dek sürer ('yer'). */
const HAREKETLER = [
    { ad: 'dur', l: [[4, 0, 0]], yer: [0], dur: true },
    { ad: 'bekle', l: [[45, 0, 0]], yer: [0] },
    { ad: 'sol', l: [[6, -1, 0]], yer: [-1] }, { ad: 'sag', l: [[6, 1, 0]], yer: [1] },
    { ad: 'solin', l: [[6, -1, 0]], yer: [0] }, { ad: 'sagin', l: [[6, 1, 0]], yer: [0] },
    { ad: 'z0', l: [[26, 0, 1]], yer: [0] },
    { ad: 'z-', l: [[26, -1, 1]], yer: [-1] }, { ad: 'z+', l: [[26, 1, 1]], yer: [1] },
    { ad: 'zk-', l: [[4, -1, 1]], yer: [-1] }, { ad: 'zk+', l: [[4, 1, 1]], yer: [1] },
    { ad: 'zg-', l: [[15, 0, 1], [11, -1, 1]], yer: [-1] }, { ad: 'zg+', l: [[15, 0, 1], [11, 1, 1]], yer: [1] },
    { ad: 'zd-', l: [[18, -1, 1], [8, 0, 1]], yer: [0] }, { ad: 'zd+', l: [[18, 1, 1], [8, 0, 1]], yer: [0] },
];
const HAREKETLI = HAREKETLER.filter((h) => ['bekle', 'sol', 'sag', 'z0', 'z-', 'z+'].includes(h.ad));     // dünya oynarken (kaba tarama)
const BOS_GIRIS = { sol: false, sag: false, zipla: false };
const giris = (yon, z) => ({ sol: yon < 0, sag: yon > 0, zipla: !!z });

// 0: düştü (geçersiz) · 1: tamam · 2: dünya `w` olmaktan çıktı (hareket orada kesilir)
function oynat(b, d, kim, h, kayit, w) {
    const o = d.p[kim], diger = d.p[1 - kim], ku = d.kup, izle = w !== undefined && ku.length > 0;
    const hx = izle ? ku.map((k) => Y(k.x - 1, B) * 64 + Y(k.y, B)) : null;      // küp hücre değiştirmediyse dünya adını yeniden kurma
    const kupOynadi = () => { let v = false; for (let i = 0; i < ku.length; i++) { const h = Y(ku[i].x - 1, B) * 64 + Y(ku[i].y, B); if (h !== hx[i]) { hx[i] = h; v = true; } } return v; };
    const kare = (yon, z) => {
        const g = giris(yon, z);
        adim(b, d, kim === 0 ? [g, BOS_GIRIS] : [BOS_GIRIS, g]);
        if (kayit) kayit.push([kim, yon, z ? 1 : 0]);
        if (o.bekle || diger.bekle) return 0;
        return w !== undefined && (d.olay.length > 0 || (izle && kupOynadi())) && dunya(d) !== w ? 2 : 1;
    };
    for (const [n, yon, z] of h.l) for (let i = 0; i < n; i++) { const s = kare(yon, z); if (s !== 1) return s; }
    if (h.yer) for (let i = 0; i < 70 && !o.yer; i++) {
        if (b.yel.length && yelde(b, d, o)) break;
        const s = kare(h.yer[0], 0);
        if (s !== 1) return s;
    }
    if (h.dur) for (let i = 0; i < 110 && !dingin(o); i++) { const s = kare(0, 0); if (s !== 1) return s; }
    // Düğme bir kare sonra işlenir: yeni basılan/bırakılan varsa o kareyi de oynat
    for (let i = 0; i < b.dug.length; i++) if (basar(b.dug[i], o) && !d.dug[i].basili) return kare(0, 0);
    return 1;
}
const dingin = (o) => o.yer && Math.abs(o.vx) < 0.05;

/* ── Arama ──────────────────────────────────────────────────────
   Dünya (makine, küp, kol, blok, düğme) DURGUNKEN bir karakterin hareketi ötekine bağlı değildir; bu yüzden "bu dünyada bu
   karakter nereden nereye gider" grafiği dünya başına bir kez kurulur (Grafik) ve paylaşılır. Grafikteki karşılıklı ulaşılabilen
   yerler tek "bölge"dir. Üst arama durumu = (dünya, Ateş'in bölgesi, Buz'un bölgesi). Dünyayı değiştiren hareket (düğmeye basmak,
   kol, küp itmek…) gerçek motorla dünya yeniden durana dek ayrıca taranır (oynanış sırasında kapanan kapıdan kaçmak dâhil). */
const Y = (v, n) => Math.round(v / n);
const kupAdi = (d, n) => d.kup.map((k) => Y(k.x - 1, n) + ':' + Y(k.y, n)).join(',');
let SURE = [];      // bölümün saatli düğmeleri (kare)
const dunya = (d) => d.mak.map((m) => Y(m.p, 12)).join(',') + '|' + kupAdi(d, B) + '|' + d.kol.map((k) => +k).join('') + '|' + d.blok.map((k) => (k > 0 ? 1 : 0)).join('')
    + '|' + d.dug.map((s, i) => (s.basili ? (s.sure < (SURE[i] || 0) ? 2 : 1) : 0)).join('');      // 2: saatli düğme geri sayıyor
const yakinKup = (d, i) => d.kup.map((k) => (Math.abs(k.x - d.p[i].x) < 70 && Math.abs(k.y - d.p[i].y) < 80 ? Y(k.x - 1, 8) : '')).join(',');
const zamanAdi = (d) => d.dug.map((s) => Math.ceil(s.sure / 15)).join('');
const hedefi = (b, d, i) => (d.kanal[b.mak[i].kanal] !== !!b.mak[i].ters ? b.mak[i].yol : 0);
function durgun(b, d) {
    for (let i = 0; i < d.mak.length; i++) if (Math.abs(d.mak[i].p - hedefi(b, d, i)) > 0.01) return false;
    if (d.kup.some((k) => !k.yer) || d.blok.some((x) => x > 0 && x < 1)) return false;
    return !d.dug.some((s, i) => s.sure > 0 && s.sure < b.dug[i].sure);
}
const yerKutusu = (d, i) => { const o = d.p[i]; return `${Y(o.x, 12)},${Y(o.y, 8)},${Y(o.vx, 2.4)},${o.yer ? 'y' : Y(o.vy, 3)}`; };
function etiket(b, d, i) {
    const o = d.p[i];
    if (o.kapida) return 'K';
    if (o.alt && o.alt.tur === 'mak' && !b.mak[o.alt.no].kapi) return 'M' + o.alt.no;
    if (o.alt && o.alt.tur === 'kup') return 'o' + o.alt.no;
    const ox = o.x + o.w / 2, y = b.yel.findIndex((v) => v.kanal !== null && ox > v.x && ox < v.x + v.w && o.y + o.h > v.y && o.y < v.y + v.h);
    return y >= 0 ? 'y' + y : '';
}

// Bekleyen karakter oynayacak bir makinenin yolunda ya da bir küpün yanında mı? (öyleyse sonuç onun yerine bağlıdır, paylaşılamaz)
function yolda(b, d, i) {
    const o = d.p[i];
    return b.mak.some((t) => { const x = t.kapi ? 0 : t.yx * t.yol, y = t.kapi ? 0 : t.yy * t.yol; return o.x + o.w > Math.min(t.x, t.x + x) - 8 && o.x < Math.max(t.x, t.x + x) + t.w + 8 && o.y + o.h > Math.min(t.y, t.y + y) - 8 && o.y < Math.max(t.y, t.y + y) + t.h + 8; })
        || d.kup.some((k) => Math.abs(k.x - o.x) < 150 && Math.abs(k.y - o.y) < 90);
}
// Grafikteki kopyada küp aynı hücrede ama birkaç piksel ötede olabilir: bekleyen karakterin içine giriyorsa gerçek yerine alınır
function yerlestir(b, d, n, kim) {
    const o = n.d.p[1 - kim], ic = (g, k) => g.x < k.x + k.w && g.x + g.w > k.x && g.y < k.y + k.h && g.y + g.h > k.y;
    d.p[1 - kim] = { ...o };
    for (let i = 0; i < d.kup.length; i++) {
        if (!ic(o, d.kup[i])) continue;
        if (ic(o, n.d.kup[i]) || ic(d.p[kim], n.d.kup[i])) return false;
        d.kup[i] = { ...n.d.kup[i] };
    }
    return true;
}
// Makine kıpırdamayan karaktere (ya da küpe) dayanıp kaldıysa o dal bırakılır: çekilince sürecek geçici durum
function sikisik(b, d, kim) {
    const o = d.p[kim];
    return d.mak.some((m, i) => m.dur && Math.abs(m.p - hedefi(b, d, i)) > 0.01 && !(o.x < m.x + m.w + 8 && o.x + o.w > m.x - 8 && o.y < m.y + m.h + 12 && o.y + o.h > m.y - 60));
}
function yakinda(b, d, kim) {
    if (d.dug.some((s, i) => s.sure > 0 && s.sure < b.dug[i].sure)) return true;
    const o = d.p[kim];
    return d.mak.some((m, i) => {
        return Math.abs(m.p - hedefi(b, d, i)) > 0.01 && o.x + o.w > m.x - 170 && o.x < m.x + m.w + 170 && o.y + o.h > m.y - 130 && o.y < m.y + m.h + 170;
    });
}

class Grafik {       // (dünya, karakter): yer → yer
    constructor(b, kim, w, tas) { this.b = b; this.kim = kim; this.w = w; this.tas = tas; this.dugum = []; this.no = new Map(); this.cikis = []; this.cikisNo = new Set(); this.bitti = 0; this.scc = []; }
    ekle(d) {
        const a = yerKutusu(d, this.kim) + (d.kup.length ? '|' + yakinKup(d, this.kim) : '');
        let i = this.no.get(a);
        if (i === undefined) { i = this.dugum.length; this.no.set(a, i); this.dugum.push({ d, a, et: etiket(this.b, d, this.kim), git: [], cik: [] }); }
        return i;
    }
    bul(d) {
        const o = d.p[this.kim];
        if (dingin(o) && !this.no.has(yerKutusu(d, this.kim) + (d.kup.length ? '|' + yakinKup(d, this.kim) : ''))) {     // yanında bilinen bir durak varsa o say
            const et = etiket(this.b, d, this.kim), ku = yakinKup(d, this.kim);
            for (let i = 0; i < this.dugum.length; i++) { const n = this.dugum[i], q = n.d.p[this.kim]; if (n.et === et && Math.abs(q.x - o.x) <= 13 && Math.round(q.y) === Math.round(o.y) && dingin(q) && (!ku || yakinKup(n.d, this.kim) === ku)) return i; }
        }
        const i = this.ekle(d);
        if (this.bitti < this.dugum.length) this.genislet();
        return i;
    }
    genislet() {
        const { b, kim } = this;
        while (this.bitti < this.dugum.length) {
            if (this.bitti > 12000) throw new Error('çok fazla yer: ' + this.w);
            const n = this.dugum[this.bitti++];
            for (const h of HAREKETLER) {
                if (h.ad === 'bekle' || (h.ad[0] === 'z' && !n.d.p[kim].yer)) continue;
                const d = kopya(n.d);
                const s = oynat(b, d, kim, h, null, this.w);
                for (let t = 0; t < d.tas.length; t++) if (d.tas[t]) this.tas.add(t);
                if (s === 0) continue;
                if (s === 1) { n.git.push(this.ekle(d)); continue; }
                // dünya değişti: çıkış (aynı değişiklik + yakın yer bir kez)
                const o = d.p[kim], a = dunya(d) + '#' + Y(o.x, 40) + ',' + Y(o.y, 24) + ',' + Math.sign(Math.round(o.vx));
                let c = this.cikisNo.has(a) ? this.cikis.findIndex((x) => x.a === a) : -1;
                if (c < 0) { c = this.cikis.length; this.cikisNo.add(a); this.cikis.push({ a, d, bellek: new Map() }); }
                n.cik.push(c);
            }
        }
        // Aynı zeminde yan yana duran iki yer yürüyerek karşılıklı ulaşılır (kutu yuvarlaması bölgeyi parçalamasın)
        const D = [];
        this.dugum.forEach((n, i) => { const o = n.d.p[kim]; if (dingin(o)) D.push([Math.round(o.y), o.x, i, n.d.kup.length ? yakinKup(n.d, kim) : '']); });
        D.sort((p, q) => p[0] - q[0] || (p[3] < q[3] ? -1 : p[3] > q[3] ? 1 : 0) || p[1] - q[1]);
        for (let i = 1; i < D.length; i++) if (D[i][0] === D[i - 1][0] && D[i][3] === D[i - 1][3] && D[i][1] - D[i - 1][1] <= 15) { this.dugum[D[i][2]].git.push(D[i - 1][2]); this.dugum[D[i - 1][2]].git.push(D[i][2]); }
        this.bolgeler();
    }
    bolgeler() {     // güçlü bağlı parçalar (Tarjan, yığınsız)
        const N = this.dugum.length, sira = new Int32Array(N).fill(-1), alt = new Int32Array(N), bolge = new Int32Array(N).fill(-1), yigin = [], ustte = new Uint8Array(N);
        let say = 0; this.bol = [];
        for (let k = 0; k < N; k++) {
            if (sira[k] >= 0) continue;
            const is = [[k, 0]];
            while (is.length) {
                const c = is[is.length - 1], v = c[0];
                if (c[1] === 0) { sira[v] = alt[v] = say++; yigin.push(v); ustte[v] = 1; }
                const g = this.dugum[v].git; let indi = false;
                while (c[1] < g.length) {
                    const w = g[c[1]++];
                    if (sira[w] < 0) { is.push([w, 0]); indi = true; break; }
                    if (ustte[w]) alt[v] = Math.min(alt[v], sira[w]);
                }
                if (indi) continue;
                if (alt[v] === sira[v]) {
                    const b = { uye: [], ad: '', et: new Map(), git: new Set(), cik: new Set() };
                    let w; do { w = yigin.pop(); ustte[w] = 0; bolge[w] = this.bol.length; b.uye.push(w); } while (w !== v);
                    let enk = N;       // ad = bölgenin ilk bulunan yeri: grafik büyüdükçe değişmez
                    for (const u of b.uye) { const n = this.dugum[u]; if (u < enk) enk = u; if (!b.et.has(n.et) && dingin(n.d.p[this.kim])) b.et.set(n.et, u); n.cik.forEach((x) => b.cik.add(x)); n.git.forEach((x) => { if (bolge[x] !== this.bol.length && bolge[x] >= 0) b.git.add(bolge[x]); }); }
                    // makine üstünde temsilci: ortasına en yakın duran (kenarda duran tavana takılır)
                    for (const [e, ilk] of b.et) if (e[0] === 'M') {
                        const m = this.b.mak[+e.slice(1)], uz = (u) => { const n = this.dugum[u].d; return Math.abs(n.p[this.kim].x + 12 - n.mak[+e.slice(1)].x - m.w / 2); };
                        let iyi = ilk;
                        for (const u of b.uye) if (this.dugum[u].et === e && dingin(this.dugum[u].d.p[this.kim]) && uz(u) < uz(iyi)) iyi = u;
                        b.et.set(e, iyi);
                    }
                    b.ad = '@' + enk; this.bol.push(b);
                }
                is.pop();
                if (is.length) alt[is[is.length - 1][0]] = Math.min(alt[is[is.length - 1][0]], alt[v]);
            }
        }
        this.bolge = bolge;
        this.ulas = new Map();
    }
    ulasilan(k) {    // k bölgesinden gidilebilen bölgeler (kendisi dâhil)
        if (this.ulas.has(k)) return this.ulas.get(k);
        const s = new Set([k]), q = [k];
        while (q.length) for (const g of this.bol[q.pop()].git) if (!s.has(g)) { s.add(g); q.push(g); }
        this.ulas.set(k, s);
        return s;
    }
}

export class Cozucu {
    constructor(t) { this.b = bolumKur(t); SURE = this.b.dug.map((x) => x.sure || 0); this.tas = new Set(); this.graf = new Map(); this.kare = 0; }
    grafik(d, kim, w = dunya(d)) {
        // Düğmeye kimin bastığı da ayrımdır: kendi bastığı düğme ayrılınca kalkar, başkasınınki kalkmaz
        const a = kim + w + '/' + this.b.dug.map((t) => +[d.p[1 - kim], ...d.kup].some((g) => basar(t, g))).join('');
        let g = this.graf.get(a);
        if (!g) { g = new Grafik(this.b, kim, w, this.tas); g.no_ = this.graf.size; this.graf.set(a, g); }
        return g;
    }
    // Durgun durum → üst düğüm adı ve bölgeler
    ad(d) {
        const w = dunya(d), y = [0, 1].map((k) => { const g = this.grafik(d, k, w), i = g.bul(d), et = etiket(this.b, d, k); return { g, i, et, ad: g.bol[g.bolge[i]].ad, parca: et ? '' : this.parca(g, [i], k)[0] }; });
        return { w, y, k: w + '#' + y.map((v) => v.g.no_ + v.ad + v.et + v.parca).join('#') };
    }
    // Düğmeler bırakılınca (kapı iner, rüzgâr diner, asansör döner) bölge parçalanır: yerin hangi parçada kaldığı
    dinlen(d, kim) {
        const { b } = this, r = kopya(d), ilk = kim ? b.ates : b.buz;
        Object.assign(r.p[1 - kim], { x: ilk.x, y: ilk.y, vx: 0, vy: 0, yer: true, bekle: 0, kapida: false });
        r.dug.forEach((s, i) => { s.sure = 0; s.basili = r.kup.some((k) => basar(b.dug[i], k)); if (s.basili) s.sure = b.dug[i].sure || 0; });
        for (let k = 0; k < b.kanallar.length; k++) {
            const l = [...b.dug.map((t, i) => [t.kanal, r.dug[i].basili]), ...b.kol.map((t, i) => [t.kanal, r.kol[i]])].filter((x) => x[0] === k).map((x) => x[1]);
            r.kanal[k] = b.kanallar[k].hepsi ? l.every(Boolean) : l.some(Boolean);
        }
        r.mak.forEach((m, i) => { const t = b.mak[i]; m.p = hedefi(b, r, i); if (t.kapi) m.h = t.h - m.p; else { m.x = t.x + t.yx * m.p; m.y = t.y + t.yy * m.p; } });
        return r;
    }
    parca(g, l, kim) {
        const { b } = this, sonuc = [], is = [];
        g.par = g.par || new Map();
        let R = null;
        l.forEach((u, j) => {
            if (g.par.has(u)) { sonuc[j] = g.par.get(u); return; }
            const d = g.dugum[u].d, o = d.p[kim], alt = o.y + o.h;
            const bas = b.dug.findIndex((t) => basar(t, o));
            // ters çalışanlar (basınca kapanan kapı, basınca çekilen köprü): hangi yanında
            const yan = b.mak.map((m) => (m.ters && Math.abs(m.y + (m.kapi ? m.h : 0) - alt) < 40 ? (o.x + 12 < m.x + m.w / 2 ? '<' : '>') : '')).join('');
            if (bas >= 0) { sonuc[j] = 'd' + bas + yan; g.par.set(u, sonuc[j]); return; }
            if (b.mak.some((m) => m.ters && m.kapi && o.x + o.w > m.x && o.x < m.x + m.w && o.y < m.y + m.h && alt > m.y)) { sonuc[j] = 'x'; g.par.set(u, 'x'); return; }     // açık kapının altında
            const r = this.dinlen(d, kim);
            if (r.kup.some((k) => !serbest(b, r, k, k.x, k.y))) { sonuc[j] = 'q'; return; }        // küp kapının altında: kapı zaten inemez
            if (!serbest(b, r, r.p[kim], o.x, o.y)) { sonuc[j] = 'x'; g.par.set(u, 'x'); return; }
            if (!R) R = this.grafik(r, kim);
            const Q = dunya(r) === R.w ? R : this.grafik(r, kim);
            is.push([j, u, Q, Q.ekle(r), yan]);
        });
        for (const Q of new Set(is.map((x) => x[2]))) if (Q.bitti < Q.dugum.length) Q.genislet();
        for (const [j, u, Q, i, yan] of is) { sonuc[j] = Q.bol[Q.bolge[i]].ad + yan; g.par.set(u, sonuc[j]); }
        return sonuc;
    }
    temsilci(g, bol, kim) {
        if (bol.tem && bol.temN === g.dugum.length) return bol.tem;
        const l = [...bol.et.entries()].filter(([e]) => e).map(([, u]) => u);
        const duz = bol.uye.filter((u) => !g.dugum[u].et && dingin(g.dugum[u].d.p[kim])).sort((p, q) => p - q), P = this.parca(g, duz, kim), gor = new Set();
        duz.forEach((u, j) => { if (!gor.has(P[j]) && (P[j] !== 'x' || duz.length === 1)) { gor.add(P[j]); l.push(u); } });
        bol.tem = l; bol.temN = g.dugum.length;
        return l;
    }
    // Hareketli dünyada `kim` oynarken dünya yeniden durana dek ulaşılan durgun durumlar. `hedef(d)` verilirse ilk uyan ve yolu döner.
    hareketli(d0, kim, hedef) {
        const { b } = this, gor = new Set(), q = [{ d: d0, on: null, h: null }], son = new Map();
        for (let i = 0; i < q.length && i < 6000; i++) {
            const n = q[i];
            if (durgun(b, n.d) && n.d.p[1 - kim].yer) {
                if (!dingin(n.d.p[kim])) {      // dünya durdu, karakter kayıyor: durmasını bekle
                    const d = kopya(n.d);
                    if (oynat(b, d, kim, HAREKETLER[0])) q.push({ d, on: n, h: HAREKETLER[0] });
                    continue;
                }
                const o = n.d.p[kim], a = dunya(n.d) + etiket(b, n.d, kim) + Y(o.x, 30) + ',' + Y(o.y, 8) + yerKutusu(n.d, 1 - kim);
                if (!son.has(a)) { son.set(a, n); if (hedef && hedef(n.d)) return n; }
                continue;
            }
            if (n.kare > 700 || sikisik(b, n.d, kim)) continue;
            const yakin = yakinda(b, n.d, kim);      // oynayan makine uzaktaysa kıpırdamanın anlamı yok: bekle
            for (const h of HAREKETLI) {
                if (!yakin && h.ad !== 'bekle') continue;
                if (h.ad[0] === 'z' && !n.d.p[kim].yer) continue;
                const d = kopya(n.d);
                if (!oynat(b, d, kim, h)) continue;
                for (let t = 0; t < d.tas.length; t++) if (d.tas[t]) this.tas.add(t);
                const o = d.p[kim], a = [Y(o.x, 30), Y(o.y, 24), Math.sign(Math.round(o.vx)), +o.yer, d.mak.map((m) => Y(m.p, 36)), kupAdi(d, 10), d.kol.map(Number).join(''), d.dug.map((s) => Math.ceil(s.sure / 30) + +s.basili).join(''), d.blok.map((x) => (x > 0 ? 1 : 0)).join('')].join('|');
                if (gor.has(a)) continue;
                gor.add(a); q.push({ d, on: n, h, kare: (n.kare || 0) + d.t - n.d.t });
            }
        }
        return hedef ? null : [...son.values()].map((n) => n.d);
    }
    // n durumundan `kim` oynayarak ulaşılan üst düğümler
    komsular(n, kim) {
        const { b } = this, y = n.y[kim], o = n.y[1 - kim], sonuc = new Map();
        const ulas = y.g.ulasilan(y.g.bolge[y.i]), cik = new Set();
        const digeri = n.d.p[1 - kim];
        for (const k of ulas) {
            const bol = y.g.bol[k];
            for (const u of this.temsilci(y.g, bol, kim)) { const d = kopya(y.g.dugum[u].d); if (yerlestir(b, d, n, kim)) sonuc.set('a' + u, d); }
            bol.cik.forEach((c) => cik.add(c));
        }
        for (const c of cik) {
            const C = y.g.cikis[c], ek = o.et && o.et !== 'K' ? o.et + (o.et[0] === 'M' ? Y(digeri.x - n.d.mak[+o.et.slice(1)].x, 40) : yerKutusu(n.d, 1 - kim)) : yolda(b, n.d, 1 - kim) ? yerKutusu(n.d, 1 - kim) : '';
            let l = C.bellek.get(ek);
            if (!l) { const d = kopya(C.d); l = yerlestir(b, d, n, kim) ? this.hareketli(d, kim) : []; C.bellek.set(ek, l); }
            l.forEach((x, i) => { const d = kopya(x); if (!ek) d.p[1 - kim] = { ...digeri }; sonuc.set('c' + c + '.' + i, d); });
        }
        return sonuc.values();
    }
    ara(yalniz, sinir) {
        const { b } = this, d0 = yeniDurum(b); durult(b, d0);
        const dugum = [{ d: d0, on: -1, cik: [], ...this.ad(d0) }], no = new Map([[dugum[0].k, 0]]);
        let son = -1, i = 0;
        for (; i < dugum.length && i < sinir; i++) {
            const n = dugum[i];
            if (yalniz >= 0 ? n.y[yalniz].et === 'K' : n.y[0].et === 'K' && n.y[1].et === 'K') { n.son = true; if (son < 0) son = i; if (yalniz >= 0) break; continue; }
            for (let kim = 0; kim < 2; kim++) {
                if (yalniz >= 0 && kim !== yalniz) continue;
                for (const d of this.komsular(n, kim)) {
                    const a = this.ad(d);
                    let j = no.get(a.k);
                    if (j === undefined) { j = dugum.length; no.set(a.k, j); dugum.push({ d, on: i, kim, cik: [], ...a }); }
                    n.cik.push(j);
                }
            }
        }
        return { dugum, son, islenen: Math.min(i, dugum.length), tasti: i < dugum.length && yalniz < 0 };
    }
}

function durult(b, d, kayit) {
    for (let i = 0; i < 200; i++) {
        adim(b, d, [BOS_GIRIS, BOS_GIRIS]);
        if (kayit) kayit.push([0, 0, 0]);
        if (i > 4 && durgun(b, d) && d.p.every((o) => o.yer && Math.abs(o.vx) < 0.05)) return true;
    }
    return false;
}
const adYaz = (n) => { const o = n.d.p[n.kim]; return (n.kim ? 'Buz' : 'Ateş') + '→' + (n.y[n.kim].et || '') + `(${Math.floor((o.x + 12) / B)},${Math.floor((o.y + o.h - 2) / B)})`; };

export function coz(t, { sinir = 1500, tam = true } = {}) {
    const c = new Cozucu(t), { b } = c;
    const { dugum, son, islenen, tasti } = c.ara(-1, sinir);
    const zincir = (i) => { const l = []; for (; i > 0; i = dugum[i].on) l.push(dugum[i]); return l.reverse(); };
    const sonuc = {
        cozuldu: son >= 0, dugum: islenen, toplam: dugum.length, tasti, dunyalar: c.graf.size / 2, kilit: 0,
        tasEksik: b.tas.map((m, i) => (c.tas.has(i) ? null : `${m.tip}(${Math.floor(m.x / B)},${Math.floor(m.y / B)})`)).filter(Boolean),
    };
    if (son >= 0) {
        // Üst aramanın yolu gerçek motorla baştan sona oynatılıp kare kare kaydedilir
        const kayit = [], d = yeniDurum(b), yol = zincir(son);
        let durum = d; durult(b, d, kayit);
        sonuc.izlek = yol.map(adYaz); sonuc.hamle = yol.length; sonuc.tekrar = true;
        let genis = -1;     // atlanan ara durak sonrakini çıkmaza soktuysa oraya geniş sınırla dönülür
        for (let i = 0; i < yol.length; i++) {
            const n = yol[i], ara = i + 1 < yol.length && yol[i + 1].kim === n.kim;      // ara durak: bulunamazsa aynı karakterin sonraki durağına doğrudan gidilir
            const w = n.w, uyar = (x) => { if (dunya(x) !== w || !durgun(b, x)) return false; 
                const v = c.ad(x).y[n.kim], h = n.y[n.kim], p = x.p[n.kim], q = n.d.p[n.kim];
                return v.g === h.g && v.et === h.et && v.parca === h.parca && (h.et === 'K' || v.g.bolge[v.i] === v.g.bolge[h.i] || (Math.abs(p.x - q.x) < 36 && Math.round(p.y) === Math.round(q.y)));
            };
            const s = somut(c, durum, n.kim, n, uyar, i <= genis ? 90000 : ara ? 5000 : 40000);
            if (!s && ara && i > genis) { sonuc.izlek[i] = '·'; continue; }
            if (!s && i > genis && sonuc.izlek[i - 1] === '·') { genis = i; while (sonuc.izlek[i - 1] === '·') { i--; sonuc.izlek[i] = adYaz(yol[i]); } i--; continue; }
            if (!s) { sonuc.tekrar = false; sonuc.takildi = adYaz(n); break; }
            const l = []; for (let q = s; q.h; q = q.on) l.push(q.h);
            for (const h of l.reverse()) oynat(b, durum, n.kim, h, kayit);
        }
        sonuc.hamle = sonuc.izlek.filter((x) => x !== '·').length;
        for (let i = 0; i < 70 && !durum.tamam; i++) { adim(b, durum, [BOS_GIRIS, BOS_GIRIS]); kayit.push([0, 0, 0]); }
        if (!durum.tamam) sonuc.tekrar = false;
        sonuc.kare = kayit.length;
        const rle = []; for (const k of kayit) { const s = k.join(','); const e = rle[rle.length - 1]; if (e && e[1] === s) e[0]++; else rle.push([1, s]); }
        sonuc.tuslar = rle.map(([n, s]) => `${n}x${s}`).join(';');
    }
    if (tam) {
        // Kilitlenme: bitişe geri yolu olmayan (taranmış) durumlar
        const geri = dugum.map(() => []); dugum.forEach((n, i) => n.cik.forEach((j) => geri[j].push(i)));
        const iyi = new Set(), s = [];
        dugum.forEach((n, i) => { if (n.son || i >= islenen) { iyi.add(i); s.push(i); } });
        while (s.length) for (const j of geri[s.pop()]) if (!iyi.has(j)) { iyi.add(j); s.push(j); }
        const kotu = dugum.map((n, i) => i).filter((i) => i < islenen && !iyi.has(i));
        sonuc.kilit = kotu.length;
        sonuc.kilitOrnek = kotu.slice(0, 3).map((i) => zincir(i).map(adYaz).join(' ') + '  [' + dugum[i].w + ']');
        sonuc.tek = [0, 1].map((k) => c.ara(k, 400).son >= 0);
    }
    return sonuc;
}
// Üst adımı gerçek durumdan başlayarak bul: hedefe yakın dal önce (A*), ilk uyan durgun durum
function somut(c, d0, kim, n0, uyar, sinir, dar = n0.w === dunya(d0)) {
    const { b } = c, w0 = dunya(d0), w1 = n0.w, h0 = n0.d.p[kim], gor = new Set(), yigin = [];
    const it = (n) => { let i = yigin.push(n) - 1; while (i > 0) { const u = (i - 1) >> 1; if (yigin[u].f <= n.f) break; yigin[i] = yigin[u]; i = u; } yigin[i] = n; };
    const cek = () => {
        const ust = yigin[0], son = yigin.pop();
        if (yigin.length) { let i = 0; for (;;) { let a = 2 * i + 1; if (a >= yigin.length) break; if (a + 1 < yigin.length && yigin[a + 1].f < yigin[a].f) a++; if (yigin[a].f >= son.f) break; yigin[i] = yigin[a]; i = a; } yigin[i] = son; }
        return ust;
    };
    it({ d: kopya(d0), on: null, h: null, f: 0 });
    for (let say = 0; yigin.length && say < sinir; say++) {
        const n = cek(), g = n.d.p[kim];
        // Yerine vardı ama dünya hâlâ oynuyor (saat işliyor, kapı iniyor): beklemekten başka yol deneme
        const vardi = !durgun(b, n.d) && dingin(g) && (n0.y[kim].et === 'K' ? g.kapida : Math.abs(g.x - h0.x) < 13 && Math.round(g.y) === Math.round(h0.y));
        for (const h of HAREKETLER) {
            if (vardi && h.ad !== 'bekle') continue;
            if (h.ad[0] === 'z' && !g.yer) continue;
            const d = kopya(n.d);
            if (!oynat(b, d, kim, h)) continue;
            const a = yerKutusu(d, kim) + '|' + dunya(d) + '|' + kupAdi(d, 8) + '|' + zamanAdi(d);
            if (gor.has(a)) continue;
            gor.add(a);
            const o = d.p[kim], y = { d, on: n, h, f: vardi ? n.f - 1 : d.t - d0.t + 2.5 * (Math.abs(o.x - h0.x) + 2 * Math.abs(o.y - h0.y)) / 3.3 };
            if (dingin(o) && d.p[1 - kim].yer && uyar(d)) return y;
            const w = dunya(d);
            if (w !== w0 && (dar || (w !== w1 && dingin(o) && durgun(b, d)))) continue;      // hedefe götürmeyen dünya
            it(y);
        }
    }
    return dar ? somut(c, d0, kim, n0, uyar, sinir, false) : null;      // aynı dünyaya dönen ama kapı açıkken geçilen yer (saatli düğme)
}

async function ana() {
    const arg = (a, v) => { const i = process.argv.indexOf('--' + a); return i < 0 ? v : process.argv[i + 1]; };
    const { BOLUMLER } = await import('../games/ates-buz/js/bolumler.js');
    const secili = arg('bolum') ? arg('bolum').split(',').map(Number) : BOLUMLER.map((_, i) => i + 1);
    const isci = Number(arg('isci', 4)), ayar = { sinir: Number(arg('sinir', 1500)), hizli: process.argv.includes('--hizli') };
    let siradaki = 0, hata = 0;
    const yaz = (n, s) => {      // her bölüm bitince yazılır: uzun koşu yarıda kesilse de bitenler kalır
        const l = fs.existsSync(DOSYA) ? JSON.parse(fs.readFileSync(DOSYA, 'utf8')) : {};
        l[n] = { ozet: ozet(BOLUMLER[n - 1]), kare: s.kare, hamle: s.hamle, tek: s.tek, kilit: s.kilit || 0, tuslar: s.tuslar };
        for (const k of Object.keys(l)) if (Number(k) > BOLUMLER.length) delete l[k];
        fs.writeFileSync(DOSYA, JSON.stringify(l, null, 1) + '\n');
    };
    await Promise.all(Array.from({ length: Math.min(isci, secili.length) }, () => new Promise((bitti) => {
        const w = new Worker(fileURLToPath(import.meta.url), { workerData: ayar });
        const ver = () => { if (siradaki >= secili.length) { w.terminate(); bitti(); return; } w.postMessage(secili[siradaki++]); };
        w.on('message', ({ n, s, sn }) => {
            if (s.tekrar && process.argv.includes('--yaz')) yaz(n, s);
            const sorun = !s.cozuldu || !s.tekrar || s.tasEksik.length || s.kilit;
            if (sorun) hata++;
            console.log(`${sorun ? '✗' : '✓'} ${n}. ${BOLUMLER[n - 1].ad}: ${s.cozuldu ? `${s.hamle} hamle, ${Math.round(s.kare / 60)} sn` : 'ÇÖZÜLMEDİ'} · ${s.dugum}/${s.toplam} durum, ${s.dunyalar} dünya${s.tasti ? ' (SINIRDA)' : ''}${s.hata ? ' HATA ' + s.hata : ''}${s.takildi ? ' kayıt takıldı: ' + s.takildi : ''}`
                + ` · tek başına: Ateş ${s.tek ? (s.tek[0] ? 'varır' : 'varamaz') : '?'}, Buz ${s.tek ? (s.tek[1] ? 'varır' : 'varamaz') : '?'} · ${sn} sn`
                + (s.tasEksik.length ? `\n    taş alınamıyor: ${s.tasEksik.join(' ')}` : '') + (s.kilit ? `\n    KİLİT ${s.kilit}: ${s.kilitOrnek.join('\n      ')}` : '') + (s.izlek ? `\n    ${s.izlek.join(' ')}` : ''));
            ver();
        });
        w.on('error', (e) => { console.error(e); hata++; bitti(); });
        ver();
    })));
    process.exit(hata ? 1 : 0);
}

if (!isMainThread) {
    const { BOLUMLER } = await import('../games/ates-buz/js/bolumler.js');
    parentPort.on('message', (n) => {
        const t0 = Date.now();
        let s; try { s = coz(BOLUMLER[n - 1], { sinir: workerData.sinir, tam: !workerData.hizli }); } catch (e) { s = { cozuldu: false, tasEksik: [], hata: String(e.message || e) }; }
        parentPort.postMessage({ n, s, sn: ((Date.now() - t0) / 1000).toFixed(1) });
    });
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await ana();
