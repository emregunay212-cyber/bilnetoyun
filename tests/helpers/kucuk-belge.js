/* ============================================
   Küçük sahte belge + sahte saat: kelime oyunlarının GERÇEK game.js dosyasını tarayıcısız koşar (Günlük Kelime, Lingo).
   --------------------------------------------
   ac(oyun, { store, now, en, yukseklik, tohum }) → { $, tus, yaz, saat, gizle, store, hatalar, ev, bekle }
   - Betikler index.html'deki sırayla yüklenir (EduKit, ortak parçalar, sözcük listesi, oyun): yeni betik burada elle yazılmaz.
   - tus(key, ek) gerçek klavye olayıdır; ekrandaki harf klavyesi (js/harf-klavyesi.js) de bu belgede kurulur. bas(öğe) parmakla basar.
   - index.html okunur, id'li ve data-m / data-mode / data-pool'lu öğeler kurulur; yerleşim yoktur (yukseklik: #gridWrap'in kalan boyu).
   - saat.ilerle(ms) setTimeout / setInterval işlerini sırayla koşar; Date de bu saati gösterir.
   - ac(null) oyunsuz, boş belge açar: ortak parça tek başına sınanır (betiğini ev() ile yükle).
   - KOK=<klasör> başka bir sürümü sınar (denetimin eski kodda düştüğünü görmek için).
   ============================================ */
'use strict';

const fs = require('fs'), path = require('path'), vm = require('vm');
const KOK = process.env.KOK || path.join(__dirname, '..', '..');

class Sinif {
    constructor(e) { this.e = e; }
    get l() { return this.e.className.split(/\s+/).filter(Boolean); }
    add(...x) { this.e.className = [...new Set([...this.l, ...x])].join(' '); }
    remove(...x) { this.e.className = this.l.filter((c) => !x.includes(c)).join(' '); }
    contains(x) { return this.l.includes(x); }
    toggle(x, f) { const v = f === undefined ? !this.contains(x) : !!f; if (v) this.add(x); else this.remove(x); return v; }
}

class Oge {
    constructor(ad, belge) {
        Object.assign(this, { tagName: ad.toUpperCase(), belge, oz: {}, cocuk: [], ust: null, className: '', yazi: '', html: '', dataset: {}, dinle: {}, id: '', hidden: false, value: '', checked: false, offsetWidth: 1, clientHeight: 0 });
        this.style = { setProperty(k, v) { this[k] = v; } };
        this.classList = new Sinif(this);
    }
    get children() { return this.cocuk.filter((k) => k instanceof Oge); }
    get childNodes() { return this.cocuk; }
    get isConnected() { let e = this; while (e.ust) e = e.ust; return e === this.belge.body; }
    appendChild(k) { if (k instanceof Oge) { k.remove(); k.ust = this; } this.cocuk.push(k); return k; }
    append(...L) { L.forEach((k) => this.appendChild(k instanceof Oge || (k && k.data !== undefined) ? k : { data: String(k) })); }
    contains(k) { for (let e = k; e; e = e.ust) if (e === this) return true; return false; }
    remove() { if (this.ust) this.ust.cocuk = this.ust.cocuk.filter((x) => x !== this); this.ust = null; }
    set textContent(v) { this.cocuk.forEach((k) => { if (k instanceof Oge) k.ust = null; }); this.cocuk = []; this.yazi = String(v); }
    get textContent() { return this.cocuk.length ? this.cocuk.map((k) => (k instanceof Oge ? k.textContent : k.data)).join('') : this.yazi; }
    set innerHTML(v) { this.textContent = ''; this.html = v; }
    get innerHTML() { return this.html; }
    setAttribute(k, v) { this.oz[k] = String(v); } getAttribute(k) { return k in this.oz ? this.oz[k] : null; }
    hasAttribute(k) { return k in this.oz; } removeAttribute(k) { delete this.oz[k]; }
    addEventListener(t, f) { (this.dinle[t] = this.dinle[t] || []).push(f); }
    removeEventListener(t, f) { this.dinle[t] = (this.dinle[t] || []).filter((x) => x !== f); }
    /** Olay kabarır: data-mode düğmesine basınca #modeSeg'deki dinleyici de çalışır */
    olay(t, ek) { for (let e = this; e; e = e.ust) (e.dinle[t] || []).slice().forEach((f) => f({ type: t, target: this, detail: 0, preventDefault() {}, ...ek })); }
    click() { this.olay('click'); }
    focus() { this.belge.activeElement = this; }
    blur() { this.belge.activeElement = null; }
    matches() { return false; }
    closest(s) {
        const d = /^\[data-(\w+)\]$/.exec(s);
        if (d) { for (let e = this; e; e = e.ust) if (d[1] in e.dataset) return e; return null; }
        const id = s.split(',').map((x) => x.trim()).filter((x) => x[0] === '#').map((x) => x.slice(1)); for (let e = this; e; e = e.ust) if (id.includes(e.id)) return e; return null;
    }
}

const BOS = new Set(['META', 'LINK', 'INPUT', 'BR', 'IMG']);

function ac(oyun, { store = {}, now = new Date(2026, 11, 25, 12).getTime(), en = 1000, yukseklik = 1000, tohum = 0 } = {}) {
    const belge = { hidden: false, dinle: {}, activeElement: null }, govde = new Oge('body', belge), hatalar = [];
    // Etiketler iç içe kurulur: olay kabarması ve closest gerçeğe uysun
    const sayfa = (oyun ? fs.readFileSync(path.join(KOK, 'games', oyun, 'index.html'), 'utf8') : '<body></body>').replace(/<!--[\s\S]*?-->|<style>[\s\S]*?<\/style>/g, ''), html = sayfa.split(/<body[^>]*>/)[1];
    let su = govde;
    for (const m of html.matchAll(/<(\/?)([a-z]\w*)([^>]*)>/gi)) {
        const ad = m[2].toUpperCase();
        if (m[1]) { let e = su; while (e !== govde && e.tagName !== ad) e = e.ust; if (e !== govde) su = e.ust; continue; }
        const e = new Oge(ad, belge), al = (k) => (new RegExp(`\\s${k}="([^"]*)"`).exec(m[3]) || [])[1];
        e.id = al('id') || ''; e.className = al('class') || ''; e.hidden = /\shidden(\s|$)/.test(m[3]); e.checked = /\schecked(\s|$)/.test(m[3]);
        for (const k of ['m', 'mode', 'pool']) if (al('data-' + k)) e.dataset[k] = al('data-' + k);
        su.appendChild(e);
        if (!BOS.has(ad)) su = e;
    }
    const gez = (e, f, o = []) => { e.children.forEach((k) => { if (f(k)) o.push(k); gez(k, f, o); }); return o; };
    const $ = (id) => gez(govde, (e) => e.id === id)[0] || null;
    if ($('gridWrap')) $('gridWrap').clientHeight = yukseklik;

    let T = now, no = 1, isler = [];
    const guvenli = (f) => { try { f(); } catch (e) { hatalar.push(String(e)); } };
    const saat = {
        simdi: () => T,
        ilerle(ms) {
            const son = T + ms;
            for (;;) {
                isler.sort((a, b) => a.t - b.t || a.i - b.i);
                const j = isler[0];
                if (!j || j.t > son) break;
                isler.shift(); T = Math.max(T, j.t);
                if (j.her) isler.push({ ...j, t: T + j.her });
                guvenli(j.f);
            }
            T = son;
        },
    };
    class Tarih extends Date { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } }
    let r = tohum; const Mat = Object.create(Math);
    if (tohum) Mat.random = () => { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    Object.assign(belge, {
        body: govde, getElementById: $, createElement: (t) => new Oge(t, belge), createTextNode: (d) => ({ data: d }), querySelector: () => null,
        querySelectorAll: (s) => gez(govde, (e) => e.classList.contains(s.replace('.', ''))),
        addEventListener(t, f) { (belge.dinle[t] = belge.dinle[t] || []).push(f); },
        removeEventListener(t, f) { belge.dinle[t] = (belge.dinle[t] || []).filter((x) => x !== f); },
    });
    const pencere = {}, kur = (her) => (f, ms = 0) => { isler.push({ t: T + ms, f, i: no, her: her ? ms : 0 }); return no++; }, sil = (i) => { isler = isler.filter((x) => x.i !== i); };
    const g = {
        document: belge, console, Date: Tarih, Math: Mat, innerWidth: en, matchMedia: () => ({ matches: false }),
        localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
        setTimeout: kur(false), setInterval: kur(true), clearTimeout: sil, clearInterval: sil,
        addEventListener: (t, f) => { (pencere[t] = pencere[t] || []).push(f); },
        removeEventListener: (t, f) => { pencere[t] = (pencere[t] || []).filter((x) => x !== f); },
    };
    g.window = g; vm.createContext(g);
    const betikler = [...sayfa.matchAll(/<script[^>]*\ssrc="([^"?#]+)[^"]*"/g)].map((m) => path.posix.join('games', oyun, m[1]));
    if (oyun && !betikler.length) throw new Error(`games/${oyun}/index.html içinde betik yok`);
    for (const p of betikler) vm.runInContext(fs.readFileSync(path.join(KOK, p), 'utf8'), g, { filename: p });

    const gonder = (l, ev) => (l || []).slice().forEach((f) => guvenli(() => f(ev)));
    const tus = (key, ek) => { const ev = { key, code: '', target: belge.activeElement || govde, preventDefault() { ev.defaultPrevented = true; }, ...ek }; gonder(belge.dinle.keydown, ev); gonder(pencere.keydown, ev); };
    // Parmak: basar, kaldırır; tarayıcı ardından click de gönderir
    let parmak = 1;
    const bas = (el) => { const e = { pointerId: ++parmak, pointerType: 'touch', button: 0 }; guvenli(() => el.olay('pointerdown', e)); gonder(pencere.pointerup, { type: 'pointerup', target: el, ...e }); guvenli(() => el.olay('click', { detail: 1 })); };
    return {
        $, tus, bas, saat, store, hatalar, g, belge, yaz: (s) => [...s].forEach(tus),
        olay: (t) => gonder(pencere[t], {}),
        gizle: (v) => { belge.hidden = v; gonder(belge.dinle.visibilitychange, {}); },
        ev: (c) => vm.runInContext(c, g),
        bekle: async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); },
        oku: (k) => (store[k] ? JSON.parse(store[k]) : null),
    };
}

module.exports = { ac, KOK };
