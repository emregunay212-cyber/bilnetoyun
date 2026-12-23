/* Ateş & Buz — oyun akışı: döngü, tuşlar, bölüm seçme, kayıt, ses ve iki oyunculu eşitleme.
   Kurallar motor.js'te, çizim cizim.js'te, bölümler bolumler.js'te, Firebase network.js'te.
   İki biçim: çevrim içi (hub lobisi; adreste role + lobbyId) ve bu sayfada tek başına (aynı klavyede iki oyuncu).
   Çevrim içi: kurucu bütün dünyayı yürütür, misafirin karakterini `uzak` olarak koyar; misafir yalnız kendi karakterini
   yürütür, dünyayı ve eşini kurucudan alır. Ağdan gelen konumlar `Akis` ile birkaç kare gecikmeli ve ara değerli oynatılır. */
/* global OyunGorsel, EduKit */
import { yeniDurum, kopya, adim, adimMisafir, disaridanTasi } from './motor.js';
import { bolumKur } from './bolum-kur.js';
import { BOLUMLER, DUNYALAR } from './bolumler.js';
import { sahne } from './cizim.js';
import {
    initNetwork, isOnline, getMyRole, getMyElement, getOpponentName, broadcastHostState, broadcastGuestInput, sendGuestStars,
    setOnHostState, setOnGuestInput, setOnGuestStars, setOnOpponentLeft, setOnOpponentReturned,
} from './network.js';
import { setupSwapUI } from './takas.js';

const ADIM_MS = 1000 / 60, KAYIT = 'atesbuz_ilerleme';
const $ = (s) => document.querySelector(s);
const kisit = (v, a, z) => Math.max(a, Math.min(z, v));
const yuvar = (v) => Math.round(v * 10) / 10;

/* ── Kayıt: her bölüm için yıldız (0-3) ───────────────────────── */
const kayit = (() => {
    let k = { y: [], ses: true };
    try { k = Object.assign(k, JSON.parse(localStorage.getItem(KAYIT) || '{}')); } catch (e) { /* bozuk kayıt: baştan */ }
    k.y = BOLUMLER.map((_, i) => kisit(Number((k.y || [])[i]) || 0, 0, 3));
    return {
        yildiz: k.y,
        get ses() { return k.ses; },
        set ses(v) { k.ses = !!v; this.yaz(); },
        yaz() { try { localStorage.setItem(KAYIT, JSON.stringify(k)); } catch (e) { /* özel pencere: kaydetmeden oyna */ } },
    };
})();
let esYildiz = [];      // çevrim içi: arkadaşın açtığı bölümler de seçilebilir
const acikMi = (n) => n === 1 || kayit.yildiz[n - 2] > 0 || esYildiz[n - 2] > 0 || kayit.yildiz[n - 1] > 0;

/* ── Ses (kısa tınılar; ses dosyası yok) ─────────────────────── */
const ses = (() => {
    const t = (f, s, tur, g, w) => { if (kayit.ses) EduKit.tone(f, s, tur, g, w); };
    let sonIndi = 0;
    return {
        olaylar(l) {
            for (const o of l) {
                const buz = o.kim === 'buz';
                if (o.tur === 'zipla') t(buz ? 520 : 430, 0.1, 'sine', 0.05);
                else if (o.tur === 'indi') { if (performance.now() - sonIndi > 140) { sonIndi = performance.now(); t(150, 0.06, 'sine', 0.05); } }
                else if (o.tur === 'dustu') { t(300, 0.16, 'triangle', 0.06); t(190, 0.22, 'triangle', 0.05, 0.1); }
                else if (o.tur === 'dogdu') { t(440, 0.09, 'sine', 0.05); t(660, 0.12, 'sine', 0.05, 0.08); }
                else if (o.tur === 'tas') { t(o.tip === 'yildiz' ? 784 : 880, 0.09, 'triangle', 0.07); t(o.tip === 'yildiz' ? 1175 : 1320, 0.16, 'triangle', 0.06, 0.07); }
                else if (o.tur === 'bas') t(330, 0.07, 'square', 0.03);
                else if (o.tur === 'birak') t(240, 0.07, 'square', 0.025);
                else if (o.tur === 'kol') { t(260, 0.06, 'square', 0.03); t(390, 0.07, 'square', 0.03, 0.06); }
                else if (o.tur === 'makine') t(o.acik ? 180 : 140, 0.28, 'triangle', 0.045);
                else if (o.tur === 'erime') t(700, 0.3, 'sine', 0.025);
                else if (o.tur === 'eridi') { t(520, 0.1, 'triangle', 0.05); t(390, 0.16, 'triangle', 0.05, 0.08); }
                else if (o.tur === 'gecit') { t(500, 0.12, 'sine', 0.05); t(750, 0.14, 'sine', 0.05, 0.08); t(1000, 0.16, 'sine', 0.04, 0.16); }
                else if (o.tur === 'kupIndi') t(120, 0.12, 'triangle', 0.07);
                else if (o.tur === 'tamam') [523, 659, 784, 1047].forEach((f, i) => t(f, 0.18, 'triangle', 0.07, i * 0.11));
            }
        },
        tik() { t(600, 0.05, 'sine', 0.05); },
    };
})();

/* ── Tuşlar ──────────────────────────────────────────────────── */
const TUS = {
    ArrowLeft: [0, 'sol'], ArrowRight: [0, 'sag'], ArrowUp: [0, 'zipla'],
    a: [1, 'sol'], d: [1, 'sag'], w: [1, 'zipla'], ' ': [1, 'zipla'],
    't-sol': [2, 'sol'], 't-sag': [2, 'sag'], 't-zipla': [2, 'zipla'],     // ekran düğmeleri: seçili karakter
};
const basili = new Set();
let cevrim = false, ev = true, ben = -1, secili = 0;       // ev: dünyayı bu ekran yürütüyor · ben: çevrim içi kendi karakterin (0 Ateş, 1 Buz)
function girisler() {
    const g = [{}, {}];
    if (tekrar) { const t = tekrar.shift(); if (t) { g[t[0]] = { sol: t[1] < 0, sag: t[1] > 0, zipla: !!t[2] }; return g; } tekrar = null; }
    if (!d.tamam) for (const t of basili) {
        const [k, is] = TUS[t];
        g[cevrim ? ben : k === 2 ? secili : k][is] = true;
    }
    return g;
}
const adi = (e) => (e.key && e.key.length === 1 ? e.key.toLocaleLowerCase('en') : e.key);
function tusBas(e) {
    if (e.key === 'p' || e.key === 'P') { if (!e.repeat) duraklatDegis(); return; }
    const t = adi(e);
    if (!TUS[t] || mod !== 'oyun' || !$('#ab-panel').hidden) return;
    e.preventDefault();
    if (!e.repeat) basili.add(t);
    EduKit.audio.init();
}
function tusBirak(e) { basili.delete(adi(e)); }

/* ── Ağdan gelen konumlar ───────────────────────────────────── */
class Akis {
    constructor(gecikme = 6) { this.gecikme = gecikme; this.sil(); }
    sil() { this.l = []; this.z = 0; }
    ekle(t, v) {
        const son = this.l[this.l.length - 1];
        if (son && t <= son.t) { if (son.t - t < 300) return; this.sil(); }     // eski paket; çok gerideyse karşı taraf yenilenmiştir
        if (!this.l.length) this.z = t - this.gecikme;
        this.l.push({ t, v });
        if (this.l.length > 60) this.l.shift();
    }
    // Bir kare ilerler → [önceki, sonraki, oran]; veri yoksa null
    ilerle() {
        const { l } = this;
        if (!l.length) return null;
        const son = l[l.length - 1].t, hedef = son - this.gecikme;
        this.z += 1 + kisit((hedef - this.z) * 0.06, -0.6, 1);
        if (hedef - this.z > 45) this.z = hedef;
        if (l.length > 1 && l[1].t - l[0].t > 6 && this.z < l[1].t - 3) this.z = Math.max(this.z, Math.min(l[1].t - 3, hedef));   // arada kıpırtı yoktu: bekleme
        this.z = Math.min(this.z, son);
        while (l.length > 1 && l[1].t <= this.z) l.shift();
        if (l.length < 2) return [l[0].v, l[0].v, 0];
        const bas = Math.max(l[0].t, l[1].t - 3);
        return [l[0].v, l[1].v, kisit((this.z - bas) / (l[1].t - bas), 0, 1)];
    }
}
const akis = new Akis();
const konumYaz = (o) => ({ x: yuvar(o.x), y: yuvar(o.y), vx: yuvar(o.vx), vy: yuvar(o.vy), f: (o.yer ? 1 : 0) | (o.itiyor ? 2 : 0) | (o.yon < 0 ? 4 : 0) | (o.bekle ? 8 : 0) | (o.kapida ? 16 : 0) | (o.kaygan ? 32 : 0) });
// Uzak karakteri yaz; duruş değişimlerinden olay üretir (zıpladı, indi, düştü, belirdi)
function konumOku(o, p, s, u, olay) {
    const uzak = Math.abs(p.x - s.x) > 60 || Math.abs(p.y - s.y) > 60, v = uzak ? (u > 0.5 ? s : p) : p;
    const once = { yer: o.yer, bekle: o.bekle > 0 };
    o.x = uzak ? v.x : p.x + (s.x - p.x) * u; o.y = uzak ? v.y : p.y + (s.y - p.y) * u;
    o.vx = v.vx; o.vy = v.vy; o.yer = !!(v.f & 1); o.itiyor = !!(v.f & 2); o.yon = v.f & 4 ? -1 : 1; o.kaygan = !!(v.f & 32);
    o.bekle = v.f & 8 ? 2 : 0; o.alt = null;
    const e = { x: o.x + o.w / 2, y: o.y + o.h, kim: o.tip };
    if (o.bekle && !once.bekle) olay.push({ ...e, tur: 'dustu', y: e.y - 24 });
    else if (!o.bekle && once.bekle) olay.push({ ...e, tur: 'dogdu', y: e.y - 24 });
    else if (once.yer && !o.yer && o.vy < -5) olay.push({ ...e, tur: 'zipla' });
    else if (!once.yer && o.yer) olay.push({ ...e, tur: 'indi' });
    return !!(v.f & 16);
}

// Misafirin ittiği küp: yerini misafir söyler, kurucu küpü oraya getirir (iki ekranda ayrı itilse birkaç piksel ayrışır, küp içinden geçilirdi)
const itis = [];        // küp i'yi en son ne zaman ben ittim
function kupYaz() {
    const o = d.p[ben];
    d.kup.forEach((k, i) => { if (o.itiyor && Math.abs(o.y + o.h - k.y - k.h) < 8 && Math.abs(o.x + o.w / 2 - k.x - k.w / 2) < 36) itis[i] = saat; });
    let no_ = -1;
    d.kup.forEach((k, i) => { if (saat - (itis[i] || -99) < 25 && (no_ < 0 || itis[i] > itis[no_])) no_ = i; });
    return no_ < 0 ? {} : { k: [no_, yuvar(d.kup[no_].x), yuvar(d.kup[no_].y)].join() };
}
function kupOku(p, s, u) {
    if (!p && !s) return null;
    const P = sayilar(p || s), S_ = sayilar(s || p);
    return P[0] === S_[0] ? { no: P[0], x: P[1] + (S_[1] - P[1]) * u, y: S_[2] } : { no: S_[0], x: S_[1], y: S_[2] };
}

let saat = 0;           // kare sayacı (yayın damgası)
const dunyaYaz = () => [
    d.mak.map((m) => Math.round(m.p)).join(), d.kup.map((k) => yuvar(k.x) + ',' + yuvar(k.y)).join(';'), d.dug.map((s) => (s.basili ? Math.max(1, s.sure) : 0)).join(),
    d.kol.map(Number).join(''), d.blok.map((x) => Math.round(x * 26)).join(), d.tas.join(''), d.kanal.map(Number).join(''), d.tamam ? 1 : 0,
].join('|');
const sayilar = (s) => (s ? s.split(',').map(Number) : []);
const dunyaCoz = (y) => {
    const [mak, kup, dug, kol, blok, tas, kanal, tamam] = String(y).split('|');
    return { mak: sayilar(mak), kup: kup ? kup.split(';').map(sayilar) : [], dug: sayilar(dug), kol: [...kol].map(Number), blok: sayilar(blok), tas: [...tas].map(Number), kanal: [...kanal].map(Number), tamam: tamam === '1' };
};
function yayinla() {
    const no_ = mod === 'oyun' ? no : mod === 'bitti' ? -1 : 0, ek = no_ > 0 ? { fire: konumYaz(d.p[0]), water: konumYaz(d.p[1]), w: dunyaYaz() } : {};
    broadcastHostState({ b: no_, r: tur, t: saat, ...ek }, no_ + '/' + tur + JSON.stringify(ek));
}
// Misafir: kurucunun dünyasını kendi ekranına uygular
function dunyaUygula(p, s, u, olay) {
    const P = p.w_ || (p.w_ = dunyaCoz(p.w)), S_ = s.w_ || (s.w_ = dunyaCoz(s.w)), o = d.p[ben];
    d.mak.forEach((m, i) => {
        const t = b.mak[i], q = P.mak[i] + (S_.mak[i] - P.mak[i]) * u;
        m.p = q;
        if (!t.kapi) { disaridanTasi(b, d, 'mak', i, t.x + t.yx * q, t.y + t.yy * q); return; }
        let h = t.h - q;
        if (!o.bekle && o.x < m.x + m.w && o.x + o.w > m.x && o.y + 1 > m.y) h = Math.min(h, Math.max(m.h, 0), o.y - m.y);     // altındayken üstüme inmez (kurucu da bekletir)
        m.h = Math.max(0, h);
    });
    d.kup.forEach((k, i) => {
        const x = P.kup[i][0] + (S_.kup[i][0] - P.kup[i][0]) * u, y = P.kup[i][1] + (S_.kup[i][1] - P.kup[i][1]) * u;
        const uz = Math.hypot(x - k.x, y - k.y);
        if (saat - (itis[i] || -99) < 25 && uz < 60) return;       // kendi ittiğim küp: kurucudaki eşi yetişene dek geri çekme
        const a = uz > 90 ? 1 : Math.min(1, 5 / (uz || 1));
        disaridanTasi(b, d, 'kup', i, k.x + (x - k.x) * a, k.y + (y - k.y) * a);
    });
    P.dug.forEach((v, i) => { const s1 = d.dug[i]; if (s1.basili !== v > 0) olay.push({ tur: v ? 'bas' : 'birak', x: b.dug[i].x, y: b.dug[i].y }); s1.basili = v > 0; s1.sure = v; });
    P.kol.forEach((v, i) => { if (d.kol[i] !== !!v) olay.push({ tur: 'kol', x: b.kol[i].x, y: b.kol[i].y, acik: !!v }); d.kol[i] = !!v; });
    P.kanal.forEach((v, i) => { if (d.kanal[i] !== !!v) olay.push({ tur: 'makine', kanal: i, acik: !!v }); d.kanal[i] = !!v; });
    P.blok.forEach((v, i) => {
        const once = d.blok[i], n = b.blok[i]; d.blok[i] = v / 26;
        if (!once && v) olay.push({ tur: 'erime', no: i, x: n.ox, y: n.oy });
        if (once < 1 && v >= 26) olay.push({ tur: 'eridi', no: i, x: n.ox, y: n.oy, kod: n.kod });
    });
    P.tas.forEach((v, i) => { if (v && !d.tas[i]) { d.tas[i] = 1; olay.push({ tur: 'tas', x: b.tas[i].x, y: b.tas[i].y, tip: b.tas[i].tip }); } });
    if (P.tamam && !d.tamam) { d.tamam = true; olay.push({ tur: 'tamam' }); }
}

/* ── Durum ve döngü ─────────────────────────────────────────── */
let G = null, S = null, b = null, d = null, onceki = null, no = 1;
let mod = 'yukleniyor';      // yukleniyor · menu · oyun · bitti
let tur = 0;                 // bölüm her başladığında artar (yeniden başlatmayı misafir buradan anlar)
let durakladi = false, eksik = false, bitisSay = 0, birikim = 0, sonZaman = 0, tekrar = null;
const kutu = { s: 1, kx: 0, ky: 0, w: 1, h: 1, ben: -1 };
const dokunmatik = window.matchMedia('(pointer: coarse)').matches;
const cv = $('#canvas'), ctx = cv.getContext('2d');

const anlik = () => ({ p: d.p.map((o) => ({ x: o.x, y: o.y })), kup: d.kup.map((k) => ({ x: k.x, y: k.y })), mak: d.mak.map((m) => ({ x: m.x, y: m.y, h: m.h })) });

function bolumBaslat(n, t = tur + 1) {
    tur = t;
    no = kisit(n, 1, BOLUMLER.length);
    b = bolumKur(BOLUMLER[no - 1]); d = yeniDurum(b); S = sahne(G, b); onceki = anlik();
    basili.clear(); akis.sil(); itis.length = 0; bitisSay = 0; birikim = 0; tekrar = null;
    uzaklar();
    mod = 'oyun'; durakladi = false;
    document.body.dataset.mod = mod; document.body.dataset.dunya = b.dunya; document.body.dataset.bolum = no;
    for (const s of ['#ab-menu', '#ab-panel', '#ab-son', '#ab-kutlama', '#ab-bekle']) $(s).hidden = true;
    $('#ab-ad').textContent = `${no} · ${b.ad}`;
    ipucuGoster(b.ipucu);
    sayac(true);
    boyutla();
}
function uzaklar() {
    if (!d || !cevrim) return;
    kutu.ben = ben;
    d.p.forEach((o, i) => { o.uzak = i !== ben; });
}

// Bir oyun karesi
function kare() {
    saat++;
    const ek = [];
    if (!cevrim) {
        adim(b, d, girisler());
    } else if (ev) {
        const a = akis.ilerle();
        if (a) { konumOku(d.p[1 - ben], a[0], a[1], a[2], ek); d.p[1 - ben].itKup = kupOku(a[0].k, a[1].k, a[2]); }
        adim(b, d, girisler());
    } else {
        const a = akis.ilerle();
        if (a) {
            const el = ben ? 'fire' : 'water';
            dunyaUygula(a[0], a[1], a[2], ek);
            const kapida = konumOku(d.p[1 - ben], a[0][el], a[1][el], a[2], ek);
            d.p[1 - ben].kapida = kapida;
        }
        d.olay.length = 0;
        if (!d.tamam) adimMisafir(b, d, ben, girisler()[ben]);
        const yaz = { ...konumYaz(d.p[ben]), ...kupYaz() };
        broadcastGuestInput({ r: tur, el: ben ? 'water' : 'fire', t: saat, ...yaz }, tur + JSON.stringify(yaz));
    }
    const olay = ek.concat(d.olay);
    S.olaylar(olay); ses.olaylar(olay); S.kare(d);
    if (olay.some((o) => o.tur === 'tas')) sayac();
    if (d.tamam && ++bitisSay === 8) bolumBitti();
    if (bitisSay >= 150 && ev) { if (no < BOLUMLER.length) bolumBaslat(no + 1); else bittiAc(); }
}

function dongu(z) {
    requestAnimationFrame(dongu);
    const gecen = Math.min(120, z - sonZaman); sonZaman = z;
    ilerlet(gecen);
    if (d && mod === 'oyun') cizdir();
}
function ilerlet(ms) {
    if (mod === 'oyun' && !durakladi && !eksik) {
        birikim += ms;
        while (birikim >= ADIM_MS - 0.01 && mod === 'oyun') { onceki = anlik(); kare(); birikim -= ADIM_MS; }
        birikim = Math.max(0, birikim);
    } else saat++;
    if (cevrim && ev) yayinla();
}
function cizdir() {
    const u = kisit(birikim / ADIM_MS, 0, 1);
    // Küçük ekranda yakınlaştırılmış görüntü oynanan karakteri izler
    const gen = kutu.w / kutu.s, dunyaGen = b.en * 36;
    if (gen < dunyaGen - 1) {
        const o = d.p[cevrim ? ben : secili], hedef = kisit(o.x + 12 + o.vx * 14 - gen / 2, 0, dunyaGen - gen);
        kutu.kx += Math.abs(hedef - kutu.kx) > 500 ? hedef - kutu.kx : (hedef - kutu.kx) * 0.09;
    } else kutu.kx = 0;
    S.ciz(ctx, d, onceki, u, kutu);
}
function boyutla() {
    const W = document.documentElement.clientWidth, H = window.innerHeight, o = Math.min(2, window.devicePixelRatio || 1);
    // Yatay telefonda sahne düğmelerin arasına oturur (solda iki, sağda bir düğmelik yer); dikeyde küçülmez, yana kayar
    const yan = dokunmatik && W > H * 1.4 ? [142, 86] : [0, 0], sigan = Math.min(W / 1224, H / 720);
    const s = W > H ? Math.max(Math.min((W - yan[0] - yan[1]) / 1224, H / 720), Math.min(sigan, 0.5)) : Math.min(Math.max(sigan, 0.56), H / 720);
    const w = Math.min(W, 1224 * s), h = 720 * s, bos = W - w, pay = yan[0] + yan[1];
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.style.left = Math.round(!pay ? bos / 2 : bos < pay ? bos * yan[0] / pay : yan[0] + (bos - pay) / 2) + 'px'; cv.style.top = Math.round((H - h) / 2) + 'px';
    cv.width = Math.round(w * o); cv.height = Math.round(h * o);
    kutu.s = s * o; kutu.w = cv.width; kutu.h = cv.height; kutu.ky = 0;
    if (b) { const g = kutu.w / kutu.s; kutu.kx = g < 1223 && d ? kisit(d.p[cevrim ? ben : secili].x - g / 2, 0, 1224 - g) : 0; }
    document.documentElement.style.setProperty('--ab-ust', Math.max(0, (H - h) / 2) + 'px');
    document.body.classList.toggle('ab-dik', H - h > 130);
}

/* ── Arayüz ─────────────────────────────────────────────────── */
const oge = (ad, sinif, yazi) => { const n = document.createElement(ad); if (sinif) n.className = sinif; if (yazi !== undefined) n.textContent = yazi; return n; };
function resimOge(oyun, ad, sinif) { const r = oge('img', sinif); r.alt = ''; r.draggable = false; r.src = OyunGorsel.yol(oyun, ad); return r; }
let ipucuZaman = 0;
function ipucuGoster(yazi) {
    const k = $('#ab-ipucu');
    clearTimeout(ipucuZaman);
    k.textContent = yazi; k.hidden = !yazi;
    ipucuZaman = setTimeout(() => { k.hidden = true; }, 9000);
}
const taslar = (tip) => b.tas.map((t, i) => (t.tip === tip ? d.tas[i] : -1)).filter((v) => v >= 0);
function sayac(kur) {
    const k = $('#ab-tas');
    if (kur) { k.textContent = ''; for (const tip of ['ates', 'buz', 'yildiz']) { const n = oge('span', 'ab-tas-say'); n.dataset.tip = tip; n.append(G.oge('m_' + tip + '_0', 22), oge('b')); k.append(n); } }
    k.querySelectorAll('.ab-tas-say').forEach((n) => {
        const l = taslar(n.dataset.tip), v = l.filter(Boolean).length;
        n.hidden = !l.length;
        const once = n.lastChild.textContent;
        n.lastChild.textContent = `${v}/${l.length}`;
        n.classList.toggle('tam', v === l.length);
        if (!kur && once !== n.lastChild.textContent) { n.classList.remove('artti'); void n.offsetWidth; n.classList.add('artti'); }
    });
    k.setAttribute('aria-label', 'Toplanan taşlar');
}
const yildizHesap = () => 1 + (taslar('ates').concat(taslar('buz')).every(Boolean) ? 1 : 0) + (taslar('yildiz').every(Boolean) ? 1 : 0);
function yildizlar(n, sinif) { const k = oge('span', sinif || 'ab-yildizlar'); for (let i = 0; i < 3; i++) { const r = resimOge('ortak', 'yildiz'); if (i >= n) r.className = 'bos'; k.append(r); } k.setAttribute('role', 'img'); k.setAttribute('aria-label', `${n} yıldız`); return k; }

function bolumBitti() {
    const n = yildizHesap(), k = $('#ab-kutlama');
    if (n > kayit.yildiz[no - 1]) { kayit.yildiz[no - 1] = n; kayit.yaz(); if (cevrim && !ev) sendGuestStars(kayit.yildiz.join('')); }
    basili.clear();
    k.textContent = '';
    k.append(oge('strong', '', ['Başardınız!', 'Çok iyi!', 'Harika!'][n - 1]), yildizlar(n));
    if (no < BOLUMLER.length) k.append(oge('span', 'ab-siradaki', `Sıradaki: ${BOLUMLER[no].ad}`));
    k.hidden = false; $('#ab-ipucu').hidden = true;
}

function menuAc() {
    mod = 'menu'; durakladi = false; basili.clear();
    document.body.dataset.mod = mod;
    for (const s of ['#ab-panel', '#ab-son', '#ab-kutlama', '#ab-bekle', '#ab-ipucu']) $(s).hidden = true;
    const k = $('#ab-dunyalar'), secer = ev;
    $('#ab-menu-not').textContent = secer ? (cevrim ? 'Bölümü sen seçiyorsun. Arkadaşın seninle birlikte başlar.' : dokunmatik ? 'Ateş / Buz düğmesiyle oynadığın karakteri değiştir.' : 'Ateş: ok tuşları · Buz: A, D ve W') : `${getOpponentName()} bölüm seçiyor. Birazdan başlıyorsunuz…`;
    k.textContent = '';
    DUNYALAR.forEach((w) => {
        const kart = oge('section', 'ab-dunya'), l = oge('div', 'ab-bolumler');
        kart.style.backgroundImage = `url("${OyunGorsel.yol('ates-buz', 'arka_' + w.id)}")`;
        kart.append(oge('h2', '', w.ad), l);
        BOLUMLER.forEach((t, i) => {
            if (t.dunya !== w.id) return;
            const n = i + 1, acik = acikMi(n), y = Math.max(kayit.yildiz[i], Number(esYildiz[i]) || 0), dg = oge('button', 'ab-bolum');
            dg.type = 'button'; dg.disabled = !acik || !secer; dg.dataset.no = n; dg.title = t.ad;
            dg.classList.toggle('kilitli', !acik);
            dg.classList.toggle('yeni', acik && !y);
            dg.setAttribute('aria-label', `${n}. bölüm: ${t.ad}` + (acik ? (y ? `, ${y} yıldız` : '') : ', kilitli'));
            dg.append(acik ? oge('b', '', String(n)) : resimOge('ortak', 'kilit', 'ab-kilit'));
            if (acik) dg.append(yildizlar(y));
            dg.addEventListener('click', () => { EduKit.audio.init(); ses.tik(); dg.blur(); bolumBaslat(n); });
            l.append(dg);
        });
        k.append(kart);
    });
    $('#ab-menu').hidden = false;
}
function bittiAc() {
    mod = 'bitti'; document.body.dataset.mod = mod; basili.clear();
    for (const s of ['#ab-menu', '#ab-panel', '#ab-kutlama', '#ab-ipucu', '#ab-bekle']) $(s).hidden = true;
    $('#ab-son-yildiz').textContent = `${kayit.yildiz.reduce((t, v) => t + v, 0)} / ${BOLUMLER.length * 3} yıldız`;
    $('#ab-son-dugmeler').hidden = !ev;
    $('#ab-son').hidden = false;
}
function duraklatDegis(ac = $('#ab-panel').hidden) {
    if (mod !== 'oyun' || d.tamam) return;
    basili.clear();
    durakladi = ac && !cevrim;       // çevrim içinde oyun arkadaşın için sürer
    $('#ab-panel-ad').textContent = `${no} · ${b.ad}`;
    $('#ab-panel-ipucu').textContent = b.ipucu;
    $('#ab-panel h2').textContent = cevrim ? 'Menü' : 'Duraklatıldı';
    $('#ab-bastan').hidden = $('#ab-bolumlere').hidden = !ev;
    $('#ab-panel').hidden = !ac;
    if (ac) $('#ab-devam').focus({ preventScroll: true });
}
function sesDugmesi() {
    document.querySelectorAll('.ab-ses').forEach((n) => { n.setAttribute('aria-pressed', String(kayit.ses)); n.setAttribute('aria-label', kayit.ses ? 'Sesi kapat' : 'Sesi aç'); n.dataset.ses = kayit.ses ? 'acik' : 'kapali'; });
}

function arayuzKur() {
    window.addEventListener('keydown', tusBas);
    window.addEventListener('keyup', tusBirak);
    window.addEventListener('blur', () => basili.clear());
    window.addEventListener('resize', boyutla);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { basili.clear(); if (!cevrim && mod === 'oyun') duraklatDegis(true); } });
    const tikla = (s, f) => $(s).addEventListener('click', (e) => { EduKit.audio.init(); e.currentTarget.blur(); ses.tik(); f(); });
    tikla('#ab-duraklat', () => duraklatDegis());
    tikla('#ab-devam', () => duraklatDegis(false));
    tikla('#ab-bastan', () => bolumBaslat(no));
    tikla('#ab-bolumlere', menuAc);
    tikla('#ab-son-tekrar', () => bolumBaslat(1));
    tikla('#ab-son-bolumler', menuAc);
    document.querySelectorAll('.ab-ses').forEach((n) => n.addEventListener('click', () => { EduKit.audio.init(); kayit.ses = !kayit.ses; n.blur(); sesDugmesi(); ses.tik(); }));
    sesDugmesi();
    // Ekran düğmeleri: parmak düğmeden düğmeye kayabilir
    const alan = $('#ab-dokun'), parmak = new Map();
    const guncelle = () => {
        const basilan = new Set(parmak.values());
        for (const t of ['t-sol', 't-sag', 't-zipla']) { if (basilan.has(t)) basili.add(t); else basili.delete(t); }
        alan.querySelectorAll('[data-tus]').forEach((n) => n.classList.toggle('basili', basilan.has(n.dataset.tus)));
    };
    const neresi = (e) => { const n = document.elementFromPoint(e.clientX, e.clientY), t = n && n.closest('[data-tus]'); return t ? t.dataset.tus : null; };
    alan.addEventListener('pointerdown', (e) => { const t = neresi(e); if (!t || mod !== 'oyun') return; e.preventDefault(); EduKit.audio.init(); parmak.set(e.pointerId, t); guncelle(); });
    window.addEventListener('pointermove', (e) => { if (!parmak.has(e.pointerId)) return; const t = neresi(e), o = parmak.get(e.pointerId); if (t !== o && (t || o === 't-zipla')) { parmak.set(e.pointerId, t); guncelle(); } });
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => { if (parmak.delete(e.pointerId)) guncelle(); });
    alan.addEventListener('contextmenu', (e) => e.preventDefault());
    $('#ab-degis').addEventListener('click', () => { secili = 1 - secili; basili.clear(); degisYaz(); });
}
function degisYaz() { const n = $('#ab-degis'); n.hidden = cevrim; n.dataset.el = secili ? 'water' : 'fire'; n.textContent = secili ? 'Buz' : 'Ateş'; n.setAttribute('aria-label', `Oynanan: ${n.textContent}. Karakteri değiştir`); kutu.ben = cevrim ? ben : dokunmatik ? secili : -1; }

/* ── Çevrim içi bağlantı ────────────────────────────────────── */
function agKur() {
    ev = getMyRole() === 'host'; ben = getMyElement() === 'fire' ? 0 : 1;
    const bekle = (yazi) => { $('#ab-bekle').textContent = yazi; $('#ab-bekle').hidden = !yazi; };
    if (!ev) {
        bekle(`${getOpponentName()} bekleniyor…`);
        sendGuestStars(kayit.yildiz.join(''));
        setOnHostState((v) => {
            if (v.b > 0) {
                if (mod !== 'oyun' || no !== v.b || tur !== v.r) bolumBaslat(v.b, v.r);
                if (v.fire && v.water && v.w) akis.ekle(v.t, v);
            } else if (v.b === 0 && mod !== 'menu') menuAc();
            else if (v.b === -1 && mod !== 'bitti') bittiAc();
        });
    } else {
        setOnGuestInput((v) => { if (mod === 'oyun' && v.r === tur && v.el === (ben ? 'fire' : 'water')) akis.ekle(v.t, v); });
        setOnGuestStars((y) => { esYildiz = [...y].map(Number); if (mod === 'menu') menuAc(); });
    }
    setOnOpponentLeft(() => { eksik = true; basili.clear(); bekle(`${getOpponentName()} oyundan ayrıldı. Geri gelmesi bekleniyor…`); });
    setOnOpponentReturned(() => { eksik = false; bekle(''); });
    setupSwapUI({ onSwapped: (el) => { basili.clear(); ben = el === 'fire' ? 0 : 1; if (ev) akis.sil(); uzaklar(); d && d.p.forEach((o) => { o.vx = 0; o.itiyor = false; o.itKup = null; }); } });
}

export async function basla() {
    if (window.__ab) return;
    window.__ab = {         // geliştirme ve test kancası
        get d() { return d; }, get b() { return b; }, get mod() { return mod; }, get no() { return no; }, get S() { return S; }, basla: bolumBaslat, menu: menuAc, bitti: bittiAc,
        get oynuyor() { return !!tekrar; }, oynat(kareler) { tekrar = kareler.slice(); }, ilerlet(kareSay, ciz = true) { for (let i = 0; i < kareSay; i++) ilerlet(ADIM_MS); if (d && ciz) cizdir(); }, dur(v) { durakladi = v; }, yildiz: kayit.yildiz, kopya: () => kopya(d),
    };
    cevrim = initNetwork() && isOnline();
    document.body.classList.toggle('ab-cevrim', cevrim);
    G = OyunGorsel.ac('ates-buz');
    arayuzKur(); degisYaz(); boyutla();
    if (cevrim) agKur();
    try { await G.hazir; } catch (e) { $('#ab-yukle').textContent = 'Resimler yüklenemedi. Sayfayı yenileyip tekrar dene.'; throw e; }
    $('#ab-yukle').hidden = true;
    window.__ab.hazir = true;
    if (!cevrim) menuAc();
    else if (ev) { if (kayit.yildiz.some((v) => v > 0)) menuAc(); else bolumBaslat(1); }
    requestAnimationFrame((z) => { sonZaman = z; dongu(z); });
}
