/* Sahte hub: tek kişilik hub oyununu (js/games/<slug>.js) gerçek motor (js/engine.js) ve gerçek kayıtla (js/progress.js)
   tarayıcısız koşturur. Saat sahtedir: ilerle(ms) çağrılmadan hiçbir zamanlayıcı işlemez, test saniyenin altında biter.
   Kullananlar: tests/{jigsaw,sayilarla-boyama,emoji-yapici,egim}-motor.mjs
   KOK=<klasör> verilirse oyunun kodu oradan okunur; testin eski kodda gerçekten düştüğü böyle gösterilir. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DEPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BOS = new Set(['input', 'br', 'img', 'hr']);

/** Tekrarlanabilir rastgelelik */
export function tohumlu(s) {
    return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SECICI = {};
/** ".a.b", "#id", "tag", "[data-x="y"]", ":not(.c)": oyunların kullandığı kadarı */
const secici = (s) => (SECICI[s] ||= {
    degil: s.match(/:not\(\.([\w-]+)\)/), veri: s.match(/\[data-([\w-]+)="([^"]*)"\]/),
    parca: [...s.replace(/:not\([^)]*\)|\[[^\]]*\]/g, '').matchAll(/([.#]?)([\w-]+)/g)],
});

const METIN = { set: (t, k, v) => { t[k] = String(v); return true; } };   // dataset her değeri metne çevirir

class El {
    constructor(tag) {
        Object.assign(this, { tagName: tag.toUpperCase(), children: [], parent: null, dataset: new Proxy({}, METIN), attr: {}, dinle: {}, id: '', value: '', offsetWidth: 40, onclick: null, _t: '', _c: new Set() });
        this.style = { setProperty() {} };
        const c = this._c;
        this.classList = {
            add: (...a) => a.forEach((x) => c.add(x)), remove: (...a) => a.forEach((x) => c.delete(x)), contains: (x) => c.has(x),
            toggle: (x, f) => { const v = f === undefined ? !c.has(x) : !!f; if (v) c.add(x); else c.delete(x); return v; },
        };
    }

    get className() { return [...this._c].join(' '); }

    set className(v) { this._c.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => this._c.add(x)); }

    get textContent() { return this._t + this.children.map((c) => c.textContent).join(''); }

    set textContent(v) { this.children = []; this._t = String(v); }

    get firstChild() { return this.children[0] || null; }

    set innerHTML(h) {
        this.textContent = '';
        const yigin = [this];
        for (const m of String(h).matchAll(/<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/g)) {
            const ust = yigin[yigin.length - 1];
            if (m[4]) { ust._t += m[4].trim(); continue; }
            if (m[1]) { yigin.pop(); continue; }
            const e = new El(m[2]);
            for (const a of m[3].matchAll(/([a-z-]+)="([^"]*)"/g)) e.setAttribute(a[1], a[2]);
            ust.appendChild(e);
            if (!BOS.has(m[2])) yigin.push(e);
        }
    }

    setAttribute(a, v) { if (a === 'class') this.className = v; else if (a === 'id') this.id = v; else if (a.startsWith('data-')) this.dataset[a.slice(5)] = v; else this.attr[a] = String(v); }

    getAttribute(a) { return this.attr[a] ?? null; }

    appendChild(c) { c.parent = this; this.children.push(c); return c; }

    removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parent = null; return c; }

    remove() { if (this.parent) this.parent.removeChild(this); }

    replaceWith(o) { const p = this.parent; p.children[p.children.indexOf(this)] = o; o.parent = p; this.parent = null; }

    cloneNode() { const e = new El(this.tagName); e.id = this.id; e.className = this.className; return e; }

    addEventListener(t, f) { (this.dinle[t] ||= new Set()).add(f); }

    removeEventListener(t, f) { this.dinle[t]?.delete(f); }

    focus() {}

    getBoundingClientRect() { return { left: 0, top: 0, width: 40, height: 40 }; }

    getContext() { return new Proxy({}, { get: (t, k) => t[k] ?? (/create.*Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); }

    uyar(s) {
        const { degil, veri, parca } = secici(s);
        if ((degil && this._c.has(degil[1])) || (veri && this.dataset[veri[1]] !== veri[2])) return false;
        return parca.every(([, t, ad]) => (t === '.' ? this._c.has(ad) : t === '#' ? this.id === ad : this.tagName === ad.toUpperCase()));
    }

    closest(s) { for (let e = this; e; e = e.parent) if (e instanceof El && e.uyar(s)) return e; return null; }

    querySelectorAll(s) { const o = []; for (const c of this.children) { if (c.uyar(s)) o.push(c); o.push(...c.querySelectorAll(s)); } return o; }

    querySelector(s) { return this.querySelectorAll(s)[0] || null; }
}

/** slug + modül adı → { oyna, alan, tikla, olay, ilerle, yildiz, ... }. depo: başlangıç localStorage kayıtları. */
export function sahteHub(slug, modul, { depo = {}, rnd = Math.random } = {}) {
    const KOK = process.env.KOK || DEPO;
    let simdi = 0, isler = [], no = 1, altindaki = null;
    const kur = (fn, ms = 0) => { isler.push({ id: no, t: simdi + Math.max(0, ms), fn }); return no++; };
    const sil = (id) => { isler = isler.filter((i) => i.id !== id); };
    const say = { sesler: {}, konfeti: 0, tostlar: [], yazilan: [] };

    const belge = new El('body');
    for (const id of ['game-area', 'game-title', 'toolbar-level', 'level-complete', 'complete-title', 'complete-stars', 'btn-replay', 'btn-home']) belge.appendChild(new El('div')).id = id;
    const document = {
        body: belge, createElement: (t) => new El(t), createElementNS: (_, t) => new El(t),
        getElementById: (id) => belge.querySelector('#' + id), querySelectorAll: () => [], elementFromPoint: () => altindaki,
        addEventListener: (t, f) => belge.addEventListener(t, f), removeEventListener: (t, f) => belge.removeEventListener(t, f),
    };
    const M = Object.create(Math, { random: { value: rnd } });
    const kutu = {
        document, console, Math: M, JSON, setTimeout: kur, clearTimeout: sil, requestAnimationFrame: (f) => kur(f, 1000 / 60), cancelAnimationFrame: sil,
        performance: { now: () => simdi }, addEventListener() {},
        getComputedStyle: () => ({ paddingLeft: '16', paddingRight: '16', paddingTop: '16', paddingBottom: '16' }),
        localStorage: { getItem: (k) => depo[k] ?? null, setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; } },
        AudioManager: { play: (n) => { say.sesler[n] = (say.sesler[n] || 0) + 1; } },
        Particles: { sparkle() {}, celebrate() { say.konfeti++; } },
        MobileUtils: { attachResponsiveCanvas: () => ({ disconnect() {} }), isTouchDevice: () => false, bindHoldButton() {} },
        App: { updateStarCounter() {} }, Dialog: { open() { say.pencere = (say.pencere || 0) + 1; }, close() {} },
        TR: { games: {}, complete: { perfect: 'Mükemmel!', great: 'Harika!', good: 'Aferin!' } },
        HubToast: { show: (m) => say.tostlar.push(m), once: (m) => say.tostlar.push(m) },
    };
    kutu.window = kutu;
    vm.createContext(kutu);
    const yukle = (kok, dosya, ad) => vm.runInContext(fs.readFileSync(path.join(kok, dosya), 'utf8') + `\n;globalThis.${ad}=${ad};`, kutu, { filename: dosya });
    yukle(DEPO, 'js/progress.js', 'Progress');
    yukle(DEPO, 'js/engine.js', 'GameEngine');
    yukle(KOK, `js/games/${slug}.js`, modul);
    const { Progress, GameEngine } = kutu, oyun = kutu[modul];
    const asil = Progress.setLevelStars;
    Progress.setLevelStars = (...a) => { say.yazilan.push([a[1], a[2]]); return asil(...a); };

    /** Olayı öğeden belgeye doğru taşır; dönüş: tarayıcının kendi işi engellendi mi */
    const olay = (el, tur, ek = {}) => {
        let engel = false;
        const e = { type: tur, target: el, preventDefault() { engel = true; }, stopPropagation() {}, ...ek };
        for (let d = el; d; d = d.parent) { if (tur === 'click' && d.onclick) d.onclick(e); for (const f of [...(d.dinle[tur] || [])]) f(e); }
        return engel;
    };
    return {
        depo, say, oyun, belge, olay, Progress, GameEngine,
        alan: () => document.getElementById('game-area'),
        oyna(bolum = 1) { GameEngine.startGame(oyun, bolum); return this; },
        cik() { GameEngine.destroy(); },
        tikla: (el) => olay(el, 'click'),
        ustunde(el) { altindaki = el; },
        ilerle(ms) {
            const son = simdi + ms;
            for (;;) { isler.sort((a, b) => a.t - b.t || a.id - b.id); if (!isler.length || isler[0].t > son) break; const i = isler.shift(); simdi = i.t; i.fn(); }
            simdi = son;
        },
        yildiz: (bolum = 1) => Progress.getLevelStars(slug, bolum),
        durum: () => GameEngine.getState(),
    };
}
