// @ts-check
/* global Auth */
/* ============================================
   Tuval'in resimleri girişte silinir (sahip kararı): ortak bilgisayarda sonraki çocuk öncekinin resmini görmez.
   Yenileme giriş sayılmaz; Google'da aynı hesap geri dönerse resimleri durur. Firebase sahtedir, canlıya gidilmez.
   ============================================ */
const { test, expect } = require('@playwright/test');
const RESIM = '[{"id":"a"}]';

// Oturum, sekme yenilense de sürsün diye sahte kullanıcı localStorage'da tutulur
function sahteFirebase() {
    const db = { ref: () => ({ on() {}, off() {}, once: async () => ({ val: () => null }), update: async () => {}, set: async () => {}, child() { return this; }, push() { return this; }, onDisconnect: () => ({ remove() {}, set() {} }) }) };
    const dinleyen = [], kim = () => { const u = localStorage.getItem('test_uid'); return u ? { uid: u, isAnonymous: false, displayName: 'Deneme', email: 'deneme@example.com' } : null; };
    const o = { onAuthStateChanged(f) { dinleyen.push(f); setTimeout(() => f(kim()), 0); return () => {}; },
        signOut: async () => { localStorage.removeItem('test_uid'); dinleyen.forEach((f) => f(null)); }, signInWithPopup: async () => {}, get currentUser() { return kim(); } };
    const auth = Object.assign(() => o, { GoogleAuthProvider: function () { this.setCustomParameters = () => {}; } });
    const database = Object.assign(() => db, { ServerValue: { TIMESTAMP: 0 } });
    // @ts-ignore
    window.firebase = { initializeApp() {}, database, auth };
    // @ts-ignore
    window.__gir = (uid) => { localStorage.setItem('test_uid', uid); dinleyen.forEach((f) => f(kim())); };
    localStorage.setItem('bo_janitor_last', String(Date.now()));
}
const koy = (page) => page.evaluate((r) => { localStorage.setItem('tuval_cizimler', r); localStorage.setItem('tuval_ayar', '{}'); localStorage.setItem('tuval_gonderilen', '{}'); }, RESIM);
const oku = (page) => page.evaluate(() => ['tuval_cizimler', 'tuval_ayar', 'tuval_gonderilen'].map((k) => localStorage.getItem(k)));
const SILINDI = [null, null, null], DURUYOR = [RESIM, '{}', '{}'];

test.beforeEach(async ({ context }) => {
    await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
    await context.route(/firebasedatabase\.app|firebaseio\.com|identitytoolkit|securetoken/, (r) => r.abort());
});

test('misafir: girişte silinir, yenilemede durur, çıkıp yeniden girince yine silinir', async ({ page, context }) => {
    await context.addInitScript(sahteFirebase);
    await page.goto('/'); await expect(page.locator('#login-guest')).toBeVisible();
    await koy(page);                                                     // önceki çocuktan kalan
    await page.locator('#login-guest').click(); await expect(page.locator('#login-screen')).toBeHidden();
    expect(await oku(page)).toEqual(SILINDI);
    await koy(page); await page.reload();
    await expect.poll(() => page.evaluate(() => Auth.getMode())).toBe('guest');
    expect(await oku(page), 'yenileyince kendi resmi durur').toEqual(DURUYOR);
    await page.evaluate(() => Auth.signOut()); await page.locator('#login-guest').click();
    expect(await oku(page), 'sonraki çocuk').toEqual(SILINDI);
});

test('Google: aynı hesabın resimleri durur, başka hesap ya da misafir girince silinir', async ({ page, context }) => {
    await context.addInitScript(sahteFirebase);
    await page.goto('/'); await expect(page.locator('#login-guest')).toBeVisible();
    const gir = async (uid) => { await page.evaluate((u) => /** @type {any} */ (window).__gir(u), uid); await expect.poll(() => page.evaluate(() => (Auth.getUser() || {}).uid)).toBe(uid); };
    await koy(page); await gir('ayse'); expect(await oku(page), 'misafirden kalan').toEqual(SILINDI);
    await koy(page); await page.reload(); await expect.poll(() => page.evaluate(() => Auth.getMode())).toBe('google');
    expect(await oku(page), 'yenileme').toEqual(DURUYOR);
    await page.evaluate(() => Auth.signOut()); await gir('ayse'); expect(await oku(page), 'aynı hesap geri döndü').toEqual(DURUYOR);
    await page.evaluate(() => Auth.signOut()); await gir('can'); expect(await oku(page), 'başka hesap').toEqual(SILINDI);
    await koy(page); await page.evaluate(() => Auth.signOut()); await page.locator('#login-guest').click(); expect(await oku(page), 'misafir').toEqual(SILINDI);
});

test('Firebase engelli: yeni sekme yeni giriştir, silinir; aynı sekmede yenileme silmez', async ({ page, context }) => {
    await page.goto('/'); await expect.poll(() => page.evaluate(() => Auth.getMode())).toBe('guest');
    await koy(page); await page.reload(); await expect.poll(() => page.evaluate(() => Auth.getMode())).toBe('guest');
    expect(await oku(page)).toEqual(DURUYOR);
    const yeni = await context.newPage(); await yeni.goto('/'); await expect.poll(() => yeni.evaluate(() => Auth.getMode())).toBe('guest');
    expect(await oku(yeni)).toEqual(SILINDI);
});
