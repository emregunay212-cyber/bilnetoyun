/* ============================================
   Sahte Firebase: bulut ve oturum bu tarayıcının localStorage'ında durur (test_*), canlı veritabanına gidilmez.
   Gerçeğine benzeyen yanları (tests/jeton-sekmeler.spec.js bunları dener):
   - Oturum sekmeler arasında ORTAKTIR ama öteki sekme GEÇ duyar: `window.__gec` ms sonra (null: hiç duymaz).
     Aynı hesap yeniden girerse değişiklik bildirilmez (onAuthStateChanged susar), yalnız signInWithPopup döner.
   - Ağ kesikken (`test_kesik`) okuma da yazma da bekler; sayfa kapanırsa bekleyen yazım kaybolur, bu arada çıkış yapıldıysa
     bağlantı gelince reddedilir.
   - transaction: önce null ile dener (yerelde bilinen değer yok), sonra buluttakiyle; on('value'): değer değişince haber verir.
   ============================================ */
'use strict';

function sahteFirebase() {
    if (window !== window.top) return;
    const W = /** @type {any} */ (window);
    if (W.__gec === undefined) W.__gec = 800;
    const uyu = (ms) => new Promise((t) => { setTimeout(t, ms); });
    const kesik = () => localStorage.getItem('test_kesik') !== null;
    const bulut = () => JSON.parse(localStorage.getItem('test_bulut') || '{}');
    const uidOku = () => localStorage.getItem('test_uid');
    const oku = (p) => p.reduce((o, k) => (o == null ? null : o[k] ?? null), bulut());
    const canli = [];
    const duyur = () => { if (!kesik()) canli.forEach((d) => { const v = JSON.stringify(oku(d.p)); if (v !== d.son) { d.son = v; d.cb({ val: () => JSON.parse(v) }); } }); };
    const yaz = (p, v) => {
        const b = bulut(); let o = b;
        p.slice(0, -1).forEach((k) => { o[k] = o[k] || {}; o = o[k]; });
        const son = p[p.length - 1];
        if (v === null) delete o[son]; else o[son] = JSON.parse(JSON.stringify(v));
        localStorage.setItem('test_bulut', JSON.stringify(b));
        setTimeout(duyur, 0);
    };
    /** Bağlantı varken yazım hemen gider; yokken bekler, bu arada çıkış yapıldıysa reddedilir */
    const yetki = async (uid) => { while (kesik()) await uyu(40); if (uidOku() !== uid) throw new Error('PERMISSION_DENIED (deneme)'); };
    const ref = (yol) => {
        const p = String(yol).split('/').slice(1), uid = p[0];
        return {
            orderByChild() { return this; }, endAt() { return this; }, limitToFirst() { return this; },
            on(olay, cb) { if (yol.startsWith('users/')) { canli.push({ p, cb, son: undefined }); setTimeout(duyur, 20); } },
            off(olay, cb) { const i = canli.findIndex((d) => d.cb === cb); if (i >= 0) canli.splice(i, 1); },
            async once() { do await uyu(30); while (kesik()); const v = oku(p); return { val: () => v }; },
            async set(v) { if (kesik()) await yetki(uid); yaz(p, v); },
            async update(v) { if (kesik()) await yetki(uid); for (const k in v) yaz([...p, k], v[k]); },
            async transaction(f) { if (kesik()) await yetki(uid); f(null); const v = f(oku(p)); yaz(p, v); return { committed: true, snapshot: { val: () => v } }; },
        };
    };
    const dinleyen = [];
    let bilinen;                       // bu sekmenin bildiği hesap
    const hesap = () => { const u = uidOku(); return u ? { uid: u, isAnonymous: false, displayName: u, email: '' } : null; };
    const haber = () => { const u = uidOku(); if (u === bilinen) return; bilinen = u; dinleyen.forEach((f) => f(hesap())); };
    const o = {
        onAuthStateChanged(f) { dinleyen.push(f); setTimeout(() => { bilinen = uidOku(); f(hesap()); }, 0); },
        async signOut() { localStorage.removeItem('test_uid'); haber(); },
        async signInWithPopup() { localStorage.setItem('test_uid', W.__secilen); haber(); return { user: hesap() }; },
    };
    window.addEventListener('storage', (e) => {
        if (e.key === 'test_uid' && W.__gec !== null) setTimeout(haber, W.__gec);
        if (e.key === 'test_bulut' || e.key === 'test_kesik') duyur();
    });
    const auth = Object.assign(() => o, { GoogleAuthProvider: function () {} });
    Object.assign(window, { firebase: { initializeApp() {}, database: () => ({ ref }), auth }, __haber: haber, __bulutaYaz: yaz });
    localStorage.setItem('bo_janitor_last', String(Date.now()));
}

module.exports = { sahteFirebase };
