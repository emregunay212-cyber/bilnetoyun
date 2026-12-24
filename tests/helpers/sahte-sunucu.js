/* ============================================
   Sahte Realtime Database SUNUCUSU: gerçek Firebase SDK'sı buna bağlanır, canlı veritabanına istek çıkmaz.
   --------------------------------------------
   fake-rtdb.js `firebase` nesnesinin yerine geçer; burada SDK gerçektir, taklit edilen yalnız karşıdaki sunucudur (WebSocket
   protokolü v5 + REST). Böylece SDK'nın kendi davranışı da sınanır: yerel yankı, transaction yinelemesi, kopunca yeniden
   bağlanma, onDisconnect. Yazılar database.rules.json'a göre kabul edilir ya da reddedilir (kural-veritabani.js).

     const sunucu = new SahteSunucu();
     await sunucu.kur(context);                 // sayfa açılmadan ÖNCE; aynı sunucuyu iki bağlama kurarsan veri ortaktır
     const hat = await sunucu.kur(page);        // tek sayfanın hattı: hat.kes() ağı koparır, hat.ac() geri getirir
     sunucu.al(yol) · sunucu.koy(yol, değer)    // kuralsız okuma / test hazırlığı (bağlı sayfalara haber gider)
     sunucu.gunluk                              // [{ yol, deger, izin }] istemcilerin yazdıkları

   Her test bağlamı zaten böyle boş bir sunucuyla açılır (canli-kapali.js); veriye bakmak isteyen test kendi sunucusunu kurar.
   ============================================ */
'use strict';

const { createHash } = require('crypto');
const { KuralliVeritabani } = require('./kural-veritabani');

const VERITABANI = /^(https?|wss?):\/\/([^/:]+\.)?(firebasedatabase\.app|firebaseio\.com)(:\d+)?(\/|$)/;
const parcala = (p) => String(p).split('/').filter(Boolean);
const nesne = (v) => v !== null && typeof v === 'object';
const icinde = (ust, alt) => ust.every((k, i) => alt[i] === k);

/* SDK transaction yazarken "sunucuda şu değer var sanıyorum" diye bir özet yollar; tutmazsa sunucu "eskidi" der, SDK yeniden dener */
const sha = (s) => createHash('sha1').update(s, 'utf8').digest('base64');
const sayiHex = (n) => { const b = Buffer.alloc(8); b.writeDoubleBE(n); return b.toString('hex'); };
const tam = (k) => (/^(0|-?[1-9]\d{0,9})$/.test(k) && Math.abs(Number(k)) < 2147483648 ? Number(k) : null);
const anahtarSira = (a, b) => { const x = tam(a), y = tam(b); if (x !== null && y !== null) return x - y; if (x !== null) return -1; if (y !== null) return 1; return a < b ? -1 : a > b ? 1 : 0; };
function ozet(v) {
    if (v === null || v === undefined) return '';
    if (!nesne(v)) return sha(typeof v + ':' + (typeof v === 'number' ? sayiHex(v) : v));
    const s = Object.keys(v).sort(anahtarSira).map((k) => ':' + k + ':' + ozet(v[k])).join('');
    return s ? sha(s) : '';
}

class SahteSunucu {
    constructor(ayar = {}) {
        this.ayar = ayar;
        this.baglar = new Set();
        this.gunluk = [];
        this.gecikme = ayar.gecikme || 0;      // ms: her yanıt bu kadar geç gider (yavaş ağ)
    }
    get vt() { return (this._vt = this._vt || new KuralliVeritabani(this.ayar)); }      // kural dosyası ilk bağlantıda okunur
    al(yol) { return this.vt.al(yol); }
    koy(yol, v) { this.vt.koy(yol, v); if (!this.vt.agac) this.vt.agac = {}; this.duyur([parcala(yol)]); }

    /** @param hedef BrowserContext ya da Page */
    async kur(hedef) {
        const hat = { kesik: false, baglar: new Set(), kes: () => { hat.kesik = true; for (const b of [...hat.baglar]) b.kapat(); }, ac: () => { hat.kesik = false; } };
        await hedef.route((u) => VERITABANI.test(u.href), (r) => (hat.kesik ? r.abort('internetdisconnected') : this.http(r)));
        await hedef.routeWebSocket(VERITABANI, (ws) => { if (hat.kesik) return ws.close({ code: 1001, reason: 'ağ yok' }); hat.baglar.add(this.baglan(ws, hat)); });
        return hat;
    }

    async http(r) {
        const i = r.request(), u = new URL(i.url()), basliklar = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-sahte-veritabani', 'x-sahte-veritabani': '1' };
        if (!u.pathname.endsWith('.json')) return r.abort();                 // SDK'nın yedek yolu (.lp): yalnız WebSocket taklit edilir
        const y = this.vt.rest({ yontem: i.method(), yol: decodeURIComponent(u.pathname), govde: i.postData() });
        if (i.method() !== 'GET') this.duyur([parcala(u.pathname.replace(/\.json$/, ''))]);
        return r.fulfill({ status: y.durum, headers: basliklar, contentType: 'application/json', body: JSON.stringify(y.govde ?? null) });
    }

    baglan(ws, hat) {
        const b = { dinler: new Map(), ayrilinca: new Map(), auth: null, acik: true };
        const yolla = (o) => { const s = JSON.stringify(o), git = () => { if (b.acik) try { ws.send(s); } catch (e) { /* sayfa kapanmış */ } }; if (this.gecikme) setTimeout(git, this.gecikme); else git(); };
        b.veri = (d) => yolla({ t: 'd', d });
        const bitti = () => {
            if (!b.acik) return;
            b.acik = false; this.baglar.delete(b); hat.baglar.delete(b);
            for (const [yol, v] of b.ayrilinca) this.yaz(null, yol, v);      // onDisconnect: sunucu yazar
        };
        b.kapat = () => { const a = b.acik; bitti(); if (a) try { ws.close({ code: 1001, reason: 'ağ koptu' }); } catch (e) { /* kapanmış */ } };
        ws.onClose(bitti);
        let kalan = 0, parca = '';
        ws.onMessage((m) => {
            m = String(m);
            if (kalan) { parca += m; if (--kalan) return; m = parca; parca = ''; }
            else if (/^\d+$/.test(m)) { kalan = Number(m); return; }            // "0" canlı tutma, n: ardından n parça gelecek
            const o = JSON.parse(m); if (o.t === 'd') this.istek(b, o.d);
        });
        this.baglar.add(b);
        yolla({ t: 'c', d: { t: 'h', d: { ts: this.vt.saat(), v: '5', h: new URL(ws.url()).host, s: 'sahte' + this.baglar.size } } });
        return b;
    }

    istek(b, { r, a, b: g }) {
        const yanit = (s, d = '') => b.veri({ r, b: { s, d } }), ret = (yol) => yanit('permission_denied', `Permission denied: ${yol}`);
        if (a === 'q') {
            const y = parcala(g.p);
            if (!this.vt.oku(b.auth, y.join('/')).izin) return ret(g.p);
            const D = { y, q: g.q, t: g.t }; b.dinler.set(this.dinAd(g), D); this.gonder(b, D);
            return yanit('ok', {});
        }
        if (a === 'n') { b.dinler.delete(this.dinAd(g)); return yanit('ok'); }
        if (a === 'g') { const o = this.vt.oku(b.auth, parcala(g.p).join('/')); return o.izin ? yanit('ok', g.q ? this.suz(parcala(g.p), g.q) : o.deger) : ret(g.p); }
        if (a === 'p') {
            if (g.h !== undefined && ozet(this.vt.al(g.p)) !== g.h) { for (const D of b.dinler.values()) if (icinde(D.y, parcala(g.p)) || icinde(parcala(g.p), D.y)) this.gonder(b, D); return yanit('datastale', 'Data stale'); }
            return this.yaz(b.auth, g.p, g.d) ? yanit('ok') : ret(g.p);
        }
        if (a === 'm') return this.yaz(b.auth, g.p, g.d, true) ? yanit('ok') : ret(g.p);
        if (a === 'o') { b.ayrilinca.set(g.p, g.d); return yanit('ok'); }
        if (a === 'om') { for (const k in g.d) b.ayrilinca.set(g.p + '/' + k, g.d[k]); return yanit('ok'); }
        if (a === 'oc') { for (const k of [...b.ayrilinca.keys()]) if (icinde(parcala(g.p), parcala(k))) b.ayrilinca.delete(k); return yanit('ok'); }
        if (a === 'auth' || a === 'gauth') { b.auth = this.kimlik(g.cred); return yanit('ok', { auth: b.auth }); }
        if (a === 'unauth') b.auth = null;
        return yanit('ok');
    }
    kimlik(jwt) { try { const o = JSON.parse(Buffer.from(String(jwt).split('.')[1], 'base64url').toString('utf8')); return { uid: o.user_id || o.sub, token: { email: o.email || null } }; } catch (e) { return null; } }
    dinAd(g) { return parcala(g.p).join('/') + '|' + (g.t ?? '') + '|' + JSON.stringify(g.q || null); }

    yaz(auth, yol, v, coklu = false) {
        const kisa = (d) => { const o = this.arttir(d, yol); return o === undefined ? null : o; };
        const s = coklu ? this.vt.coklu(auth, yol, kisa(v)) : this.vt.yaz(auth, yol, kisa(v));
        for (const [k, d] of coklu ? Object.entries(v) : [['', v]]) this.gunluk.push({ yol: [...parcala(yol), ...parcala(k)].join('/'), deger: d, izin: s.izin });
        if (!this.vt.agac) this.vt.agac = {};
        if (s.izin) this.duyur(coklu ? Object.keys(v).map((k) => [...parcala(yol), ...parcala(k)]) : [parcala(yol)]);
        return s.izin;
    }
    /** ServerValue.increment: eldeki sayıya eklenir (timestamp'i kural-veritabani çözer) */
    arttir(v, yol) {
        if (!nesne(v)) return v;
        if (nesne(v['.sv']) && 'increment' in v['.sv']) return (Number(this.vt.al(yol)) || 0) + v['.sv'].increment;
        return '.sv' in v ? v : Object.fromEntries(Object.entries(v).map(([k, d]) => [k, this.arttir(d, yol + '/' + k)]));
    }

    /** Değişen yolları ilgili dinleyicilere tek seferde yollar: çok alanlı güncelleme yarım görünmez */
    duyur(yollar) {
        for (const b of this.baglar) for (const D of b.dinler.values()) {
            const ust = yollar.some((y) => icinde(y, D.y)), alt = yollar.filter((y) => icinde(D.y, y));
            if (!ust && !alt.length) continue;
            if (ust || D.q) { this.gonder(b, D); continue; }
            if (alt.length === 1) b.veri({ a: 'd', b: { p: alt[0].join('/'), d: this.vt.al(alt[0].join('/')) } });
            else b.veri({ a: 'm', b: { p: D.y.join('/'), d: Object.fromEntries(alt.map((y) => [y.slice(D.y.length).join('/'), this.vt.al(y.join('/'))])) } });
        }
    }
    gonder(b, D) { b.veri({ a: 'd', b: { p: D.y.join('/'), d: D.q ? this.suz(D.y, D.q) : this.vt.al(D.y.join('/')), ...(D.t !== undefined ? { t: D.t } : {}) } }); }
    /** Sorgu: i sıralanan alan, sp/ep uçlar (sn/en anahtar), l adet, vf 'l' baştan 'r' sondan */
    suz(y, q) {
        const uc = (v, n) => (v === undefined ? undefined : [v, n]), al = q.l ? (q.vf === 'r' ? { sonN: q.l } : { ilk: q.l }) : {};
        const L = q.i === '.key' ? Object.entries(this.vt.al(y.join('/')) || {}).sort((a, b) => anahtarSira(a[0], b[0])).filter(([k]) => (q.sp === undefined || anahtarSira(k, String(q.sp)) >= 0) && (q.ep === undefined || anahtarSira(k, String(q.ep)) <= 0)).slice(...(al.sonN ? [-al.sonN] : [0, al.ilk]))
            : this.vt.sorgu({ uid: 'sahte', token: { email: 'admin@bilnetoyun.com' } }, y.join('/'), { sirala: q.i || '.priority', bas: uc(q.sp, q.sn), son: uc(q.ep, q.en), ...al }).liste;
        return L.length ? Object.fromEntries(L) : null;
    }
}

/**
 * Ağı kesip açan testler için: SDK ağ kopunca "WebSocket çalışmıyor" diye not alıp uzun yoklamaya (/.lp) geçer. Gerçek sunucu onu da
 * yanıtlar, sahtesi yalnız WebSocket konuşur: not tutulmaz, SDK ağ gelince yine WebSocket dener. Bekleme süreleri SDK'nın kendisinindir.
 */
const yalnizWebSocket = (hedef) => hedef.addInitScript(() => {
    const yaz = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k !== 'firebase:previous_websocket_failure') yaz.call(this, k, v); };
});

module.exports = { SahteSunucu, VERITABANI, ozet, yalnizWebSocket };
