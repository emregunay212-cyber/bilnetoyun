/* ============================================
   Tarayıcısız ekran: hub oyununun GERÇEK kodu (js/engine.js + js/progress.js + oyunun games.json dosyaları) küçük bir
   sahte DOM ve sahte saatle Node'da koşar. Yerleşim ölçülmez; akış, yıldız kaydı ve basış sayımı denenir.
   Kullananlar: tests/klavye-kasifi-motor.mjs, tests/on-parmak-motor.mjs, tests/donanim-dagi-motor.mjs.
   KOK=<klasör> verilirse kod oradan okunur (eski sürümde kırmızı mı, denemek için).
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const KOK = process.env.KOK || path.resolve(__dirname, '..', '..');
const oku = (p) => fs.readFileSync(path.join(KOK, p), 'utf8');

// Seçici → düğüm sınayan işlev: etiket, #kimlik, .sınıf, [öz], [öz="değer"]; virgülle seçenek (torun birleşimi yok: son parça aranır)
const secici = new Map();
function uyarMi(metin) {
    if (secici.has(metin)) return secici.get(metin);
    const secenek = metin.split(',').map((parca) => {
        const m = /^([a-zA-Z*][\w-]*)?((?:[.#][\w-]+|\[[^\]]+\])*)$/.exec(parca.trim().split(/\s+/).pop());
        if (!m) return () => false;
        const etiket = m[1] && m[1] !== '*' ? m[1].toUpperCase() : null;
        const kosul = (m[2].match(/[.#][\w-]+|\[[^\]]+\]/g) || []).map((p) => {
            if (p[0] === '.') return (e) => e.sinif.has(p.slice(1));
            if (p[0] === '#') return (e) => e.oz.id === p.slice(1);
            const a = /^\[([\w-]+)(?:="?([^"\]]*)"?)?\]$/.exec(p);
            return a[2] === undefined ? (e) => a[1] in e.oz : (e) => e.oz[a[1]] === a[2];
        });
        return (e) => (!etiket || e.tagName === etiket) && kosul.every((k) => k(e));
    });
    const f = (e) => secenek.some((x) => x(e));
    secici.set(metin, f);
    return f;
}
const ozAdi = (k) => 'data-' + String(k).replace(/[A-Z]/g, (h) => '-' + h.toLowerCase());

class Dugum {
    constructor(etiket) {
        const ben = this;
        const sinif = new Set();
        this.tagName = etiket.toUpperCase(); this.cocuk = []; this.parentNode = null; this.oz = {}; this.dinleyen = {}; this.yazi = '';
        this.sinif = sinif;
        this.classList = {
            add: (...c) => c.forEach((x) => sinif.add(x)), remove: (...c) => c.forEach((x) => sinif.delete(x)), contains: (c) => sinif.has(c),
            toggle: (c, f) => { const v = f === undefined ? !sinif.has(c) : !!f; if (v) sinif.add(c); else sinif.delete(c); return v; },
        };
        this.dataset = new Proxy({}, {
            set(t, k, v) { ben.oz[ozAdi(k)] = String(v); return true; },
            get(t, k) { return ben.oz[ozAdi(k)]; },
            deleteProperty(t, k) { delete ben.oz[ozAdi(k)]; return true; },
        });
        this.style = { setProperty() {}, removeProperty() {} };
    }
    get className() { return [...this.sinif].join(' '); }
    set className(v) { this.sinif.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => this.sinif.add(c)); }
    get id() { return this.oz.id || ''; }
    set id(v) { this.oz.id = String(v); }
    get children() { return this.cocuk.filter((c) => c instanceof Dugum); }
    get childNodes() { return this.cocuk; }
    get lastChild() { return this.cocuk[this.cocuk.length - 1] || null; }
    get textContent() { return this.yazi + this.cocuk.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
    set textContent(v) { this.bosalt(); this.yazi = String(v); }
    set innerHTML(v) { this.bosalt(); }
    bosalt() { this.cocuk.forEach((c) => { if (c.parentNode) c.parentNode = null; }); this.cocuk = []; this.yazi = ''; }
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); this.cocuk.push(c); if (c instanceof Dugum) c.parentNode = this; return c; }
    append(...a) { a.forEach((c) => this.appendChild(c)); }
    insertBefore(c, once) { if (c.parentNode) c.parentNode.removeChild(c); const i = this.cocuk.indexOf(once); this.cocuk.splice(i < 0 ? this.cocuk.length : i, 0, c); c.parentNode = this; return c; }
    removeChild(c) { this.cocuk = this.cocuk.filter((x) => x !== c); c.parentNode = null; return c; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    replaceWith(yeni) { const p = this.parentNode; if (!p) return; p.insertBefore(yeni, this); this.remove(); }
    cloneNode() { const n = new Dugum(this.tagName); n.className = this.className; Object.assign(n.oz, this.oz); return n; }
    setAttribute(k, v) { if (k === 'class') this.className = v; else this.oz[k] = String(v); }
    getAttribute(k) { if (k === 'class') return this.className; return this.oz[k] === undefined ? null : this.oz[k]; }
    removeAttribute(k) { delete this.oz[k]; }
    torun(o = []) { this.children.forEach((c) => { o.push(c); c.torun(o); }); return o; }
    ilk(uyar) { for (const c of this.cocuk) { if (!(c instanceof Dugum)) continue; if (uyar(c)) return c; const t = c.ilk(uyar); if (t) return t; } return null; }
    querySelectorAll(s) { const u = uyarMi(s); return this.torun().filter(u); }
    querySelector(s) { return this.ilk(uyarMi(s)); }
    getElementById(k) { return this.ilk((e) => e.oz.id === k); }
    closest(s) { let e = this; const u = uyarMi(s); while (e) { if (u(e)) return e; e = e.parentNode; } return null; }
    contains(x) { while (x) { if (x === this) return true; x = x.parentNode; } return false; }
    getBoundingClientRect() { return { left: 0, top: 0, right: 18, bottom: 18, width: 18, height: 18 }; }
    getClientRects() { return [1]; }
    get clientWidth() { return 900; }
    get scrollWidth() { return 900; }
    get clientHeight() { return 600; }
    get offsetWidth() { return 1; }
    get offsetHeight() { return 1; }
    get offsetTop() { return 420; }
    addEventListener(t, f) { (this.dinleyen[t] = this.dinleyen[t] || []).push(f); }
    removeEventListener(t, f) { this.dinleyen[t] = (this.dinleyen[t] || []).filter((x) => x !== f); }
    gonder(t, e = {}) { (this.dinleyen[t] || []).slice().forEach((f) => f({ target: this, preventDefault() {}, ...e })); }
    focus() {}
    blur() {}
}

// Belirli tohumdan rastgele (mulberry32): deney her koşuda aynı
const rng = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* Hub'ı kurar ve oyunu 1. seviyeyle açar (kart ve derin bağlantı da öyle açar).
   modulAdi: oyunun global adı. kayit: baştaki yıldızlar { seviye: yıldız }. depo: önceki hub'ın deposu → aynı cihazda sayfa
   yeniden açılmış gibi (ertesi gün). Dönüş: ac(seviye), cik(), yildiz(seviye), yazilan, depo … */
function hub(slug, modulAdi, { tohum = 1, kayit = {}, depo = new Map() } = {}) {
    let t = 1.7e12, no = 0;
    const isler = [];
    const doc = new Dugum('document');
    doc.body = new Dugum('body'); doc.appendChild(doc.body); doc.activeElement = doc.body; doc.hidden = false; doc.visibilityState = 'visible';
    doc.currentScript = { src: 'http://sahte/js/dosya.js' };
    doc.createElement = (x) => new Dugum(x);
    doc.createElementNS = (n, x) => new Dugum(x);
    doc.createTextNode = (x) => String(x);
    ['game-area', 'game-title', 'toolbar-level', 'toolbar-stars', 'level-complete', 'complete-title', 'complete-stars', 'btn-replay', 'total-stars']
        .forEach((k) => { const d = new Dugum('div'); d.id = k; doc.body.appendChild(d); });
    const kur = (f, ms) => { const kimlik = ++no; isler.push({ kimlik, z: t + (ms || 0), f }); return kimlik; };
    const sil = (kimlik) => { const i = isler.findIndex((x) => x.kimlik === kimlik); if (i >= 0) isler.splice(i, 1); };
    const pencere = [];
    const g = {
        URL, Image: class {}, document: doc, console, Promise, performance: { now: () => t },
        Date: class extends Date { static now() { return t; } },
        setTimeout: kur, clearTimeout: sil, requestAnimationFrame: (f) => kur(f, 50), cancelAnimationFrame: sil,
        matchMedia: () => ({ matches: false }), getComputedStyle: () => ({ fontSize: '20px' }), addEventListener() {}, removeEventListener() {},
        localStorage: { getItem: (k) => (depo.has(k) ? depo.get(k) : null), setItem: (k, v) => depo.set(k, String(v)), removeItem: (k) => depo.delete(k) },
        AudioManager: { play() {} }, Particles: { sparkle() {}, celebrate() {} }, App: { updateStarCounter() {} },
        Dialog: { open: (d) => pencere.push(d.id), close() {}, isOpen: () => false },
    };
    g.window = g;
    const katalog = JSON.parse(oku('data/games.json')).games, oyun = katalog.find((x) => x.slug === slug);
    g.GAME_CATALOG = katalog;
    const c = vm.createContext(g);
    g.rastgele = rng(tohum);
    vm.runInContext('Math.random = rastgele', c);
    ['js/i18n.js', 'js/progress.js', 'js/engine.js', ...oyun.files.js].forEach((d) => vm.runInContext(oku(d), c, { filename: d }));
    const al = (ifade) => vm.runInContext(ifade, c);
    const Progress = al('Progress'), GameEngine = al('GameEngine'), modul = al(modulAdi);
    Object.keys(kayit).forEach((s) => Progress.setLevelStars(slug, Number(s), kayit[s]));
    const yazilan = [];                     // her KAYIT yazımında oyunun yıldızları (aynı yıldız iki kez yazılırsa iki satır olur)
    Progress.setSyncHook((v) => yazilan.push(JSON.stringify(Object.fromEntries(Object.entries(v.games[slug] ? v.games[slug].levels : {}).map(([k, x]) => [k, x.stars])))));
    const ilerlet = (ms) => {
        const son = t + ms;
        for (;;) {
            let en = null;
            for (const x of isler) if (x.z <= son && (!en || x.z < en.z || (x.z === en.z && x.kimlik < en.kimlik))) en = x;
            if (!en) break;
            t = Math.max(t, en.z); sil(en.kimlik); en.f(t);
        }
        t = son;
    };
    return {
        g, al, doc, modul, GameEngine, Progress, yazilan, pencere, depo, ilerlet, simdi: () => t,
        alan: () => doc.getElementById('game-area'), kok: () => doc.getElementById('game-area').children[0],
        ac: (seviye = 1) => GameEngine.startGame(modul, seviye), cik: () => GameEngine.destroy(),
        yildiz: (s) => Progress.getLevelStars(slug, s), toplam: () => Progress.getGameTotalStars(slug),
        tus: (e) => doc.gonder('keydown', { target: doc.body, shiftKey: false, getModifierState: () => false, ...e }),
    };
}

// Küçük deney koşucusu: dene(ad, fn) … bitir() → hata varsa çıkış kodu 1
function deneyci() {
    let kalan = 0, n = 0;
    return {
        dene(ad, fn) { n++; try { const ek = fn(); console.log('  ✓ ' + ad + (ek ? '  (' + ek + ')' : '')); } catch (e) { kalan++; console.error('  ✗ ' + ad + '\n      ' + String(e.message).split('\n').slice(0, 14).join('\n      ')); } },
        bitir() { console.log(kalan ? `\n${kalan}/${n} deney KIRMIZI` : `\n${n} deneyin hepsi yeşil`); process.exitCode = kalan ? 1 : 0; },
    };
}

module.exports = { hub, rng, deneyci, oku };
