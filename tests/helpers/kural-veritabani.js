/* ============================================
   Kurallı sahte Realtime Database — database.rules.json'u gerçekten uygulayan bellek içi sunucu (Node)
   --------------------------------------------
   Neden: tests/helpers/fake-rtdb.js her yazıyı kabul eder; Çizim Kutusu'nda sınanan şeyin kendisi KURAL.
   Kural metni dosyadan okunur ve çalıştırılır: kural gevşerse test düşer. Canlı veritabanına hiç bağlanmaz.

     const vt = new KuralliVeritabani({ saat: () => ms });
     vt.yaz(auth, 'cizimler/<id>', değer)     → { izin, neden }     auth: null | { uid, token: { email } }
     vt.coklu(auth, 'cizimler', { id1: null, id2: … })              ya hepsi ya hiçbiri
     vt.oku(auth, yol) → { izin, deger }  ·  vt.sorgu(auth, yol, { sirala, bas, son, esit, ilk, sonN }) → { izin, liste: [[anahtar, değer]] }
     vt.rest({ yontem, yol, govde }) → { durum, govde }             kimliksiz REST (js/games/tuval-gonder.js böyle yollar)
     vt.koy(yol, değer)  kuralsız tohum (test hazırlığı)  ·  vt.al(yol)

   Firebase'in uyguladığı sıra: .write kökten yola doğru HERHANGİ birinde doğruysa izin; sonra yolun üstündeki ve
   altındaki, değeri boş olmayan her düğümün .validate'i doğru olmalı. .read da kökten aşağı iner. Hata veren ifade = yanlış.
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');

const KURALLAR = path.join(__dirname, '..', '..', 'database.rules.json');
const ZAMAN = { '.sv': 'timestamp' };
const PUSH = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';

const parcala = (p) => String(p).split('/').filter(Boolean);
const kopya = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));
const nesne = (v) => v !== null && typeof v === 'object';

// Kural dilindeki .matches / .contains JS metinlerinde yok: ifade çevrilirken bu adlara bağlanır
const eslesir = (s, d) => { if (typeof s !== 'string') throw new Error('metin değil'); return d.test(s); };

/** Kural ifadesi → işlev. Tanınmayan ad kural dosyasında yazım hatasıdır: baştan fırlatır. */
const TANINAN = new Set(['auth', 'token', 'email', 'uid', 'data', 'newData', 'root', 'now', 'exists', 'val', 'isString', 'isNumber', 'isBoolean',
    'hasChildren', 'hasChild', 'child', 'parent', 'matches', 'length', 'null', 'true', 'false']);
const derlenen = new Map();
let dosyadaki = null;            // kural dosyası bir kez okunur
function derle(ifade, joker) {
    const im = ifade + '§' + joker.join();
    if (!derlenen.has(im)) {
        const yalin = ifade.replace(/\/(?:[^/\\\n]|\\.)+\/(?=\))/g, '').replace(/'[^']*'/g, '');
        for (const ad of yalin.match(/[$A-Za-z_][\w$]*/g) || []) {
            if (!TANINAN.has(ad) && !joker.includes(ad)) throw new Error(`Kuralda tanınmayan ad "${ad}": ${ifade}`);
        }
        const js = ifade.replace(/((?:newData|data)\.val\(\)|\$\w+)\.matches\(/g, '__eslesir($1, ');
        if (/\.matches\(/.test(js)) throw new Error('matches yalnız val() ya da $joker üstünde kullanılabilir: ' + ifade);
        derlenen.set(im, new Function('__eslesir', 'auth', 'root', 'data', 'newData', 'now', ...joker, 'return (' + js + ');'));
    }
    return derlenen.get(im);
}

class Anlik {
    constructor(v) { this.v = v === undefined ? null : v; }
    val() { return kopya(this.v); }
    exists() { return this.v !== null; }
    isString() { return typeof this.v === 'string'; }
    isNumber() { return typeof this.v === 'number'; }
    isBoolean() { return typeof this.v === 'boolean'; }
    child(p) { let n = this.v; for (const k of parcala(p)) n = nesne(n) && Object.hasOwn(n, k) ? n[k] : null; return new Anlik(n); }
    hasChild(p) { return this.child(p).exists(); }
    hasChildren(L) { return L ? L.every((k) => this.hasChild(k)) : nesne(this.v) && Object.keys(this.v).length > 0; }
}

class KuralliVeritabani {
    constructor(ayar = {}) {
        this.kurallar = ayar.kurallar || (dosyadaki = dosyadaki || JSON.parse(fs.readFileSync(KURALLAR, 'utf8')).rules);
        this.saat = ayar.saat || (() => Date.now());
        this.agac = {};
        this.gunluk = [];          // { islem, yol, izin, deger }
        this.dizinsiz = [];        // .indexOn'da olmayan sıralamalar (canlıda bütün düğüm iner)
        this.sayac = 0;
    }

    // ── Ağaç ──
    al(yol) { return kopya(new Anlik(this.agac).child(yol).v); }
    koy(yol, v) { this.simdi = this.saat(); this.agac = this.degistir(this.agac, parcala(yol), this.cozSaat(v)); }
    cozSaat(v) {
        if (!nesne(v)) return v === undefined ? null : v;
        if (v['.sv'] === 'timestamp') return this.simdi;       // kuraldaki `now` ile aynı an: Firebase'de de tek işlemin tek saati vardır
        const o = {};
        for (const k of Object.keys(v)) { const r = this.cozSaat(v[k]); if (r !== null) o[k] = r; }
        return Object.keys(o).length ? o : null;
    }
    degistir(dugum, yol, v) {
        if (!yol.length) return v;
        const o = nesne(dugum) ? { ...dugum } : {}, alt = this.degistir(Object.hasOwn(o, yol[0]) ? o[yol[0]] : null, yol.slice(1), v);
        if (alt === null) delete o[yol[0]]; else Object.defineProperty(o, yol[0], { value: alt, enumerable: true, configurable: true, writable: true });
        return Object.keys(o).length ? o : null;
    }

    // ── Kural yürütme ──
    /** Yolun kural düğümleri: kökten yaprağa [{ kural, yol, joker }] (tanımsızsa kural null) */
    dugumler(yol) {
        const L = [{ kural: this.kurallar, yol: [], joker: {} }];
        for (const k of yol) {
            const u = L[L.length - 1];
            let kural = null, joker = u.joker;
            if (u.kural) {
                if (Object.hasOwn(u.kural, k) && nesne(u.kural[k])) kural = u.kural[k];
                else {
                    const j = Object.keys(u.kural).find((a) => a[0] === '$');
                    if (j) { kural = u.kural[j]; joker = { ...joker, [j]: k }; }
                }
            }
            L.push({ kural, yol: [...u.yol, k], joker });
        }
        return L;
    }
    dogru(ifade, d, auth, yeni) {
        if (typeof ifade === 'boolean') return ifade;
        const J = Object.keys(d.joker), eski = new Anlik(this.agac);
        const f = derle(ifade, J);
        try {
            return f(eslesir, auth, eski, eski.child(d.yol.join('/')), new Anlik(yeni === undefined ? this.agac : yeni).child(d.yol.join('/')), this.simdi, ...J.map((j) => d.joker[j])) === true;
        } catch (e) { return false; }
    }
    okunur(auth, yol) {
        this.simdi = this.saat();
        return this.dugumler(yol).some((d) => d.kural && d.kural['.read'] !== undefined && this.dogru(d.kural['.read'], d, auth));
    }
    /** Yazının reddedilme nedeni ya da null */
    red(auth, yol, yeni) {
        const D = this.dugumler(yol);
        if (!D.some((d) => d.kural && d.kural['.write'] !== undefined && this.dogru(d.kural['.write'], d, auth, yeni))) return '.write';
        const gecerli = (d) => !d.kural || d.kural['.validate'] === undefined || this.dogru(d.kural['.validate'], d, auth, yeni);
        const Y = new Anlik(yeni);
        for (const d of D) if (Y.child(d.yol.join('/')).exists() && !gecerli(d)) return '.validate ' + d.yol.join('/');
        const in_ = (y) => {
            const v = Y.child(y.join('/')).v;
            if (!nesne(v)) return null;
            for (const k of Object.keys(v)) {
                const alt = [...y, k], L = this.dugumler(alt);
                if (!gecerli(L[L.length - 1])) return '.validate ' + alt.join('/');
                const r = in_(alt);
                if (r) return r;
            }
            return null;
        };
        return in_(yol);
    }

    // ── İşlemler ──
    yaz(auth, yol, v) { return this.coklu(auth, '', { [yol]: v }); }
    coklu(auth, taban, o) {
        this.simdi = this.saat();
        const Y = Object.keys(o).map((k) => ({ yol: [...parcala(taban), ...parcala(k)], v: this.cozSaat(o[k]) }));
        let yeni = this.agac, neden = null;
        for (const y of Y) {
            const kotu = [...y.yol, ...this.anahtarlar(y.v)].find((k) => k.length > 768 || /[.#$[\]/\u0000-\u001f\u007f]/.test(k));
            if (kotu !== undefined) neden = 'geçersiz anahtar';
            yeni = this.degistir(yeni, y.yol, y.v) || {};
        }
        for (const y of Y) neden = neden || this.red(auth, y.yol, yeni);
        for (const y of Y) this.gunluk.push({ islem: y.v === null ? 'sil' : 'yaz', yol: y.yol.join('/'), izin: !neden, deger: kopya(y.v) });
        if (!neden) this.agac = yeni;
        return { izin: !neden, neden };
    }
    anahtarlar(v) { return nesne(v) ? Object.keys(v).flatMap((k) => [k, ...this.anahtarlar(v[k])]) : []; }
    oku(auth, yol) {
        const izin = this.okunur(auth, parcala(yol));
        this.gunluk.push({ islem: 'oku', yol, izin });
        return izin ? { izin, deger: this.al(yol) } : { izin, neden: '.read' };
    }
    /** bas / son: [değer, anahtar?] (ikisi de dâhil) · esit: değer (null = alanı olmayan) · ilk / sonN: adet */
    sorgu(auth, yol, q) {
        const r = this.oku(auth, yol);
        if (!r.izin) return r;
        const D = this.dugumler(parcala(yol)), dizin = (D[D.length - 1].kural || {})['.indexOn'] || [];
        if (![].concat(dizin).includes(q.sirala)) this.dizinsiz.push(yol + ' → ' + q.sirala);
        const sinif = (v) => (v === null ? 0 : typeof v === 'boolean' ? 1 : typeof v === 'number' ? 2 : 3);
        const kars = (a, b) => (a < b ? -1 : a > b ? 1 : 0), degerK = (a, b) => sinif(a) - sinif(b) || kars(a, b);
        const alan = (e) => (nesne(e[1]) && e[1][q.sirala] !== undefined ? e[1][q.sirala] : null);
        const uc = (e, s) => degerK(alan(e), s[0]) || (s[1] === undefined ? 0 : kars(e[0], s[1]));
        let L = Object.entries(r.deger || {}).sort((a, b) => degerK(alan(a), alan(b)) || kars(a[0], b[0]));
        if (q.esit !== undefined) L = L.filter((e) => degerK(alan(e), q.esit) === 0);
        if (q.bas) L = L.filter((e) => uc(e, q.bas) >= 0);
        if (q.son) L = L.filter((e) => uc(e, q.son) <= 0);
        if (q.ilk) L = L.slice(0, q.ilk);
        if (q.sonN) L = L.slice(-q.sonN);
        return { izin: true, liste: L };
    }
    /** Firebase'in ürettiği biçimde anahtar: '-' ile başlayan 20 harf, zamana göre sıralı */
    anahtar() {
        let t = this.saat(), s = '';
        for (let i = 0; i < 8; i++) { s = PUSH[t % 64] + s; t = Math.floor(t / 64); }
        let n = ++this.sayac, r = '';
        for (let i = 0; i < 12; i++) { r = PUSH[n % 64] + r; n = Math.floor(n / 64); }
        return s + r;
    }
    rest({ yontem, yol, govde }) {
        const y = String(yol).replace(/^\/|\.json$/g, '');
        const yok = { durum: 401, govde: { error: 'Permission denied' } };
        let v = null;
        if (yontem !== 'GET' && yontem !== 'DELETE') { try { v = JSON.parse(govde); } catch (e) { return { durum: 400, govde: { error: 'Invalid data; couldn\'t parse JSON object.' } }; } }
        if (yontem === 'GET') { const r = this.oku(null, y); return r.izin ? { durum: 200, govde: r.deger } : yok; }
        if (yontem === 'POST') { const id = this.anahtar(); return this.yaz(null, y + '/' + id, v).izin ? { durum: 200, govde: { name: id } } : yok; }
        if (yontem === 'PATCH') return this.coklu(null, y, v).izin ? { durum: 200, govde: v } : yok;
        return this.yaz(null, y, v).izin ? { durum: 200, govde: v } : yok;
    }
}

const YONETICI = Object.freeze({ uid: 'yonetici-1', token: { email: 'admin@bilnetoyun.com' } });
const UYE = Object.freeze({ uid: 'uye-1', token: { email: 'biri@example.com' } });

module.exports = { KuralliVeritabani, Anlik, derle, YONETICI, UYE, ZAMAN, KURALLAR };
