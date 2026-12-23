/* ============================================
   Çizim Kutusu tarayıcı testleri için sahte Firebase — canlı veritabanına HİÇ bağlanmaz
   --------------------------------------------
   Üç parça birleşir:
     • tests/helpers/fake-rtdb.js → `window.firebase` (yazılamaz: gerçek SDK gelirse test düşer); lobi, ayar gibi her şey orada
     • `cizimler` ve `cizimParcalari` yolları → test sürecindeki KURALLI veritabanı (tests/helpers/kural-veritabani.js).
       Yani tarayıcıdaki kod gerçek kurallara çarpar; bir sayfada gönderilen resmi yönetici sayfası görür.
     • `*.firebasedatabase.app` istekleri tarayıcıdan çıkmadan yakalanır, REST olarak aynı kurallı veritabanına gider

     const S = await sahteKur(context, { vt, kimlik: null | 'yonetici' | 'uye', gecikme, kayma, acik })     kayma: sunucu saati − cihaz saati (ms)
     S.istekler   → [{ yontem, adres, baslik, govde }]   tarayıcının veritabanına attığı her istek
     S.agKes = true → istek düşer · S.askida = true → istek hiç yanıtlanmaz · S.govde = '<html>' → 200 ile başka sayfa döner
   ============================================ */
'use strict';

const { fakeFirebaseScript } = require('./fake-rtdb');
const { YONETICI, UYE } = require('./kural-veritabani');

const KOK = 'https://childsplaylogic-default-rtdb.europe-west1.firebasedatabase.app/';
const KISI = { yonetici: YONETICI, uye: UYE };

function ortu(kok, kimlik) {
    const F = window.firebase, asil = F.database;
    const bizim = (p) => /^(cizimler|cizimParcalari)(\/|$)/.test(p);
    let ben = kimlik;
    const iste = async (islem, yol, veri) => {
        const y = await window.__kutuIste({ islem, yol, veri, kimlik: ben });
        if (y.izin) return y;
        const e = new Error('PERMISSION_DENIED: Permission denied');
        e.code = 'PERMISSION_DENIED';
        throw e;
    };
    const anlik = (yol, v, sirali) => ({ key: yol.split('/').pop(), val: () => v, exists: () => v !== null, forEach(f) { for (const [k, x] of sirali || Object.entries(v || {})) if (f(anlik(yol + '/' + k, x)) === true) return true; return false; } });
    const sorgu = (yol, q) => {
        const ek = (o) => sorgu(yol, { ...q, ...o }), uc = (v, k) => (k === undefined ? [v] : [v, k]);
        return {
            equalTo: (v) => ek({ esit: v }), startAt: (v, k) => ek({ bas: uc(v, k) }), endAt: (v, k) => ek({ son: uc(v, k) }), limitToFirst: (n) => ek({ ilk: n }), limitToLast: (n) => ek({ sonN: n }),
            async once() { const y = await iste('sorgu', yol, q); return anlik(yol, y.liste.length ? Object.fromEntries(y.liste) : null, y.liste); },
        };
    };
    const ref = (yol) => ({
        key: yol.split('/').pop(), toString: () => kok + yol, child: (p) => ref(yol + '/' + p), orderByChild: (k) => sorgu(yol, { sirala: k }),
        async once() { return anlik(yol, (await iste('oku', yol)).deger); },
        async set(v) { await iste('yaz', yol, v); }, async remove() { await iste('yaz', yol, null); }, async update(o) { await iste('coklu', yol, o); },
    });
    F.database = () => { const d = asil(); return { ref: (p) => (bizim(String(p || '')) ? ref(p) : d.ref(p)) }; };
    F.database.ServerValue = asil.ServerValue;
    const dinleyen = [], kisi = () => (ben === 'yonetici' ? { uid: 'yonetici-1', email: 'admin@bilnetoyun.com' } : ben === 'uye' ? { uid: 'uye-1', email: 'biri@example.com', displayName: 'Ayşe Yılmaz' } : null);
    const oturum = { onAuthStateChanged(f) { dinleyen.push(f); setTimeout(() => f(kisi()), 0); return () => {}; }, async signOut() { ben = null; dinleyen.forEach((f) => f(null)); }, async signInWithEmailAndPassword() { throw new Error('testte giriş yok'); }, get currentUser() { return kisi(); } };
    F.auth = () => oturum;
    F.auth.GoogleAuthProvider = function () {};
}

async function sahteKur(context, { vt, kimlik = null, gecikme = 0, kayma = 0, acik = true }) {
    const S = { istekler: [], agKes: false, askida: false, govde: null, islemler: [] };
    await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
    await context.routeWebSocket(/firebasedatabase\.app|firebaseio\.com/, (w) => { S.istekler.push({ yontem: 'WS', adres: w.url() }); w.close(); });
    await context.route(/firebasedatabase\.app|firebaseio\.com|googleapis\.com/, async (r) => {
        const q = r.request();
        S.istekler.push({ yontem: q.method(), adres: q.url(), baslik: await q.allHeaders().catch(() => q.headers()), govde: q.postData() });
        if (S.askida) return;
        if (S.agKes) { await r.abort('internetdisconnected'); return; }
        const ust = { 'access-control-allow-origin': '*' };
        if (S.govde !== null) { await r.fulfill({ status: 200, contentType: 'text/html', headers: ust, body: S.govde }); return; }
        if (gecikme) await new Promise((t) => { setTimeout(t, gecikme); });
        const y = vt.rest({ yontem: q.method(), yol: new URL(q.url()).pathname, govde: q.postData() });
        await r.fulfill({ status: y.durum, contentType: 'application/json', headers: ust, body: JSON.stringify(y.govde) }).catch(() => {});   // çocuk vazgeçtiyse istek kapanmıştır
    });
    await context.exposeBinding('__kutuIste', (_, { islem, yol, veri, kimlik: k }) => {
        S.islemler.push({ islem, yol, veri });
        const a = KISI[k] || null;
        return islem === 'oku' ? vt.oku(a, yol) : islem === 'sorgu' ? vt.sorgu(a, yol, veri) : islem === 'coklu' ? vt.coklu(a, yol, veri) : vt.yaz(a, yol, veri);
    });
    if (acik) await context.addInitScript(() => { window.__tuvalGonderDene = true; });       // özellik sitede kapalı olsa da sınanır (tuval-veri.js GONDERME_ACIK)
    await context.addInitScript(fakeFirebaseScript({ offset: kayma }));
    await context.addInitScript(`(${ortu.toString()})(${JSON.stringify(KOK)}, ${JSON.stringify(kimlik)});`);
    return S;
}

module.exports = { sahteKur, KOK };
