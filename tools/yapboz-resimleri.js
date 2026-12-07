#!/usr/bin/env node
'use strict';
/*
 * Yapboz oyununun GERÇEK resimleri (fotoğraf + tablo) — tek kaynak data/yapboz.json.
 *
 *   node tools/yapboz-resimleri.js --al [id,id…] [--yenile]   kayıttaki resmi kaynağından indirir, lisansı kaynağın
 *                                                               API'sinden okur (CC0 / kamu malı değilse DURUR), kırpıp
 *                                                               küçültür, dosyaları ve özetleri yazar, js/games/yapboz-resimler.js üretir
 *   node tools/yapboz-resimleri.js --uret                      yalnız üretilenleri yeniler: js/games/yapboz-resimler.js ve
 *                                                               GORSEL-KAYNAKLARI.md'deki resim tablosu (işaretler arası)
 *   node tools/yapboz-resimleri.js --check                     (CI) dosyalar yerinde mi, gerçek JPEG mi, ölçü ve sha256 kayıtla aynı mı,
 *                                                               lisans ve künye yazılı mı, kayıtsız dosya var mı, üretilenler güncel mi
 *
 * Kaynak türleri (kayıtta "kaynak"):
 *   { "tur": "commons", "baslik": "File:….jpg" }   Wikimedia Commons — lisans imageinfo.extmetadata'dan (LicenseShortName)
 *   { "tur": "met", "no": 436535 }                 The Metropolitan Museum of Art açık erişim — isPublicDomain: true şart (CC0)
 *
 * Elle yazılan alanlar: id, grup, ad, alt, altyazi, kaynak, (isteğe bağlı) kirp [x0,y0,x1,y1] (0–1) ve odak [x,y] (0–1).
 * Araç yazar: kunye (yapan, lisans, adres, indirme, kaynakSha256), dosya, kucuk, en, boy, sha256, kucukSha256.
 * Görsel işleme Playwright'ın Chromium'uyla yapılır (canvas; ek bağımlılık yok). Resmin içeriği değiştirilmez:
 * yalnız kırpılır ve küçültülür. Ağ isteklerinde siteye ya da kişiye ait bilgi gönderilmez.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const VERI = path.join(ROOT, 'data', 'yapboz.json');
const URETILEN = path.join(ROOT, 'js', 'games', 'yapboz-resimler.js');
const BELGE = path.join(ROOT, 'GORSEL-KAYNAKLARI.md');
const TABLO_BAS = '<!-- yapboz-resimleri:bas (ÜRETİLEN tablo: node tools/yapboz-resimleri.js --uret; elle düzenlenmez) -->';
const TABLO_SON = '<!-- yapboz-resimleri:son -->';
const KLASOR = 'assets/images/yapboz';
const KUCUK_KLASOR = `${KLASOR}/kucuk`;
const IKON_KLASOR = 'assets/images/oyun/yapboz';             // oyunun arayüz ikonları (Plush, data/icons.json "dosyalar")
const ARAYUZ_IKONLARI = ['hepsi', 'geri', 'goz', 'kutlama']; // grup-<id> dışında oyunun kullandıkları
const UA = 'yapboz-resim-araci/1.0 (otomatik; saatte birkaç istek)';

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const IZINLI_LISANS = /^(CC0( 1\.0)?|Public domain)$/i;      // açık depoda barındırmaya ve değiştirmeye koşulsuz izin verenler
const KAYITLI_LISANS = /^(CC0 1\.0|Kamu malı)( |$)/;         // kayda yazılan biçim

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('base64');
const oku = () => JSON.parse(fs.readFileSync(VERI, 'utf8'));
const yaz = (d) => fs.writeFileSync(VERI, `${JSON.stringify(d, null, 2)}\n`);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const duzMetin = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/* JPEG ölçüsü: SOF0–SOF15 işaretçisinden (DHT/JPG/DAC hariç). Gerçek JPEG değilse null. */
function jpegBoyut(buf) {
    if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
    let i = 2;
    while (i + 9 < buf.length) {
        if (buf[i] !== 0xFF) return null;
        const m = buf[i + 1];
        if (m === 0xFF) { i += 1; continue; }
        if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
            return { boy: buf.readUInt16BE(i + 5), en: buf.readUInt16BE(i + 7) };
        }
        i += 2 + buf.readUInt16BE(i + 2);
    }
    return null;
}

/* Oyunun okuduğu dosya: yalnız oyunun gösterdiği alanlar (künye ve özetler JSON'da kalır). */
function uretilenMetin(d) {
    const veri = {
        gruplar: d.gruplar.map((g) => ({ id: g.id, ad: g.ad })),
        resimler: d.resimler.map((r) => ({
            id: r.id, grup: r.grup, ad: r.ad, alt: r.alt, altyazi: r.altyazi, dosya: r.dosya, kucuk: r.kucuk, en: r.en, boy: r.boy,
        })),
    };
    return '/* ÜRETİLEN DOSYA — elle düzenlenmez. Kaynak: data/yapboz.json → node tools/yapboz-resimleri.js --uret\n'
        + '   Yapboz oyununun resim listesi (gerçek fotoğraf ve tablolar; kaynak ve lisans: GORSEL-KAYNAKLARI.md). */\n'
        + `window.YAPBOZ_VERI = ${JSON.stringify(veri, null, 2)};\n`;
}

/* GORSEL-KAYNAKLARI.md'deki resim tablosu: her resmin yapanı, lisansı ve kaynak sayfası (kayıttan üretilir). */
function tabloMetni(d) {
    const grupAd = Object.fromEntries(d.gruplar.map((g) => [g.id, g.ad]));
    const kacis = (s) => String(s).replace(/\|/g, '\\|');
    return [
        TABLO_BAS,
        '| Resim | Grup | Yapan / eser | Lisans | Kaynak sayfası | Depodaki yer |',
        '|---|---|---|---|---|---|',
        ...d.resimler.map((r) => `| ${kacis(r.ad)} | ${kacis(grupAd[r.grup])} | ${kacis(r.kunye.yapan)} | ${kacis(r.kunye.lisans)} | [kaynak](<${r.kunye.adres}>) | \`${r.dosya}\` |`),
        TABLO_SON,
    ].join('\n');
}
/* → { metin, guncel } (işaretler yoksa null): belgenin tablo bölümü kayıttan üretilenle değiştirilmiş hâli. */
function belgeTablosu(d) {
    if (!fs.existsSync(BELGE)) return null;
    const ham = fs.readFileSync(BELGE, 'utf8');
    const nl = ham.includes('\r\n') ? '\r\n' : '\n';
    const duz = ham.replace(/\r\n/g, '\n');
    const a = duz.indexOf(TABLO_BAS); const b = duz.indexOf(TABLO_SON);
    if (a < 0 || b < a) return null;
    const yeni = duz.slice(0, a) + tabloMetni(d) + duz.slice(b + TABLO_SON.length);
    return { metin: yeni.replace(/\n/g, nl), guncel: yeni === duz };
}
function uretilenleriYaz(d) {
    fs.writeFileSync(URETILEN, uretilenMetin(d));
    const t = belgeTablosu(d);
    if (t && !t.guncel) fs.writeFileSync(BELGE, t.metin);
    console.log('[yapboz] js/games/yapboz-resimler.js üretildi' + (t ? '; GORSEL-KAYNAKLARI.md tablosu ' + (t.guncel ? 'güncel.' : 'güncellendi.') : '; GORSEL-KAYNAKLARI.md\'de tablo işaretleri yok (atlandı).'));
}

function kayitHatalari(d) {
    const h = [];
    if (!d.olcu || !(d.olcu.uzunKenar > 0) || !(d.olcu.kucukUzunKenar > 0)) h.push('olcu.uzunKenar / olcu.kucukUzunKenar yok');
    if (!Array.isArray(d.gruplar) || !d.gruplar.length) h.push('gruplar boş');
    if (!Array.isArray(d.resimler) || !d.resimler.length) h.push('resimler boş');
    const grupIdleri = new Set((d.gruplar || []).map((g) => g.id));
    const gorulen = new Set();
    for (const r of d.resimler || []) {
        const ad = `resim "${r.id}"`;
        if (!ID_RE.test(r.id || '')) h.push(`${ad}: id küçük harf/rakam/tire olmalı`);
        if (gorulen.has(r.id)) h.push(`${ad}: id iki kez yazılmış`);
        gorulen.add(r.id);
        if (!grupIdleri.has(r.grup)) h.push(`${ad}: grup "${r.grup}" gruplar listesinde yok`);
        for (const alan of ['ad', 'alt', 'altyazi']) if (!String(r[alan] || '').trim()) h.push(`${ad}: "${alan}" boş`);
        const k = r.kaynak || {};
        if (k.tur === 'commons') { if (!/^File:.+\.(jpe?g)$/i.test(k.baslik || '')) h.push(`${ad}: kaynak.baslik "File:….jpg" olmalı`); }
        else if (k.tur === 'met') { if (!Number.isInteger(k.no)) h.push(`${ad}: kaynak.no tam sayı olmalı`); }
        else h.push(`${ad}: kaynak.tur "commons" ya da "met" olmalı`);
        if (r.kirp && !(Array.isArray(r.kirp) && r.kirp.length === 4 && r.kirp.every((v) => v >= 0 && v <= 1) && r.kirp[2] > r.kirp[0] && r.kirp[3] > r.kirp[1])) {
            h.push(`${ad}: kirp [x0,y0,x1,y1] (0–1) olmalı`);
        }
    }
    return h;
}

function check() {
    const d = oku();
    const h = kayitHatalari(d);
    const kayitliDosya = new Set();
    for (const r of d.resimler || []) {
        const ad = `resim "${r.id}"`;
        const beklenen = { dosya: `${KLASOR}/${r.id}.jpg`, kucuk: `${KUCUK_KLASOR}/${r.id}.jpg` };
        for (const [alan, yol] of Object.entries(beklenen)) {
            if (r[alan] !== yol) { h.push(`${ad}: "${alan}" ${yol} olmalı (şimdi: ${r[alan]}) — "--al ${r.id}" çalıştırın`); continue; }
            kayitliDosya.add(yol);
            const tam = path.join(ROOT, yol);
            if (!fs.existsSync(tam)) { h.push(`${ad}: ${yol} depoda yok`); continue; }
            const buf = fs.readFileSync(tam);
            const boyut = jpegBoyut(buf);
            if (!boyut) { h.push(`${ad}: ${yol} gerçek bir JPEG değil`); continue; }
            const ozet = alan === 'dosya' ? r.sha256 : r.kucukSha256;
            if (sha256(buf) !== ozet) h.push(`${ad}: ${yol} kayıttaki özetle aynı değil (dosya elle değişmiş ya da kayıt eski)`);
            const uzun = alan === 'dosya' ? d.olcu.uzunKenar : d.olcu.kucukUzunKenar;
            if (Math.max(boyut.en, boyut.boy) !== uzun) h.push(`${ad}: ${yol} uzun kenarı ${uzun} px olmalı (şimdi ${boyut.en}×${boyut.boy})`);
            if (alan === 'dosya') {
                if (boyut.en !== r.en || boyut.boy !== r.boy) h.push(`${ad}: en/boy kaydı (${r.en}×${r.boy}) dosyayla (${boyut.en}×${boyut.boy}) aynı değil`);
                const oran = Math.max(boyut.en, boyut.boy) / Math.min(boyut.en, boyut.boy);
                if (oran > d.olcu.enCokOran + 0.01) h.push(`${ad}: en-boy oranı ${oran.toFixed(2)} (en çok ${d.olcu.enCokOran}) — parçalar çok uzun çıkar`);
            }
        }
        const k = r.kunye || {};
        if (!KAYITLI_LISANS.test(k.lisans || '')) h.push(`${ad}: kunye.lisans "CC0 1.0" ya da "Kamu malı" ile başlamalı (şimdi: ${k.lisans})`);
        for (const alan of ['yapan', 'adres', 'indirme', 'kaynakSha256']) if (!String(k[alan] || '').trim()) h.push(`${ad}: kunye.${alan} boş`);
        if (k.adres && !/^https:\/\/(commons\.wikimedia\.org|www\.metmuseum\.org)\//.test(k.adres)) h.push(`${ad}: kunye.adres beklenen kaynakta değil (${k.adres})`);
    }
    // Kayıtsız dosya: depoya giren her resmin kaynağı ve lisansı yazılı olmalı
    for (const klasor of [KLASOR, KUCUK_KLASOR]) {
        const tam = path.join(ROOT, klasor);
        if (!fs.existsSync(tam)) continue;
        for (const f of fs.readdirSync(tam)) {
            const yol = `${klasor}/${f}`;
            if (fs.statSync(path.join(ROOT, yol)).isDirectory()) continue;
            if (!kayitliDosya.has(yol)) h.push(`${yol}: data/yapboz.json'da kaydı yok (kaynağı/lisansı belirsiz dosya depoda durmaz)`);
        }
    }
    // Her grubun çipi ve başlığı hazır bir ikon ister (js/games/yapboz.js: grup-<id>.svg). İkon data/icons.json "dosyalar"dan gelir.
    for (const ad of [...(d.gruplar || []).map((g) => `grup-${g.id}`), ...ARAYUZ_IKONLARI]) {
        const yol = `${IKON_KLASOR}/${ad}.svg`;
        if (!fs.existsSync(path.join(ROOT, yol))) h.push(`${yol} yok — data/icons.json "dosyalar"a ekleyip "npm run icons" çalıştırın`);
    }
    const beklenenJs = uretilenMetin(d);
    const simdikiJs = fs.existsSync(URETILEN) ? fs.readFileSync(URETILEN, 'utf8').replace(/\r\n/g, '\n') : '';
    if (simdikiJs !== beklenenJs) h.push('js/games/yapboz-resimler.js güncel değil — "node tools/yapboz-resimleri.js --uret" çalıştırın');
    const t = belgeTablosu(d);
    if (!t) h.push('GORSEL-KAYNAKLARI.md: yapboz resim tablosunun işaretleri yok (yapboz-resimleri:bas / :son)');
    else if (!t.guncel) h.push('GORSEL-KAYNAKLARI.md: yapboz resim tablosu güncel değil — "node tools/yapboz-resimleri.js --uret" çalıştırın');

    if (h.length) {
        console.error(`[yapboz] ${h.length} sorun:`);
        for (const s of h) console.error('  - ' + s);
        process.exit(1);
    }
    const lisanslar = {};
    for (const r of d.resimler) lisanslar[r.kunye.lisans.split(' (')[0]] = (lisanslar[r.kunye.lisans.split(' (')[0]] || 0) + 1;
    console.log(`[yapboz] ${d.resimler.length} resim + ${d.resimler.length} küçük resim kayıtla aynı (`
        + Object.entries(lisanslar).map(([l, n]) => `${n} × ${l}`).join(', ') + '); üretilen liste ve belge tablosu güncel.');
}

/* ───────────────────────────── indirme ───────────────────────────── */

async function getir(adres) {
    for (let d = 0; d < 5; d++) {
        const r = await fetch(adres, { headers: { 'User-Agent': UA } });
        if (r.ok) return r;
        const ra = Number(r.headers.get('retry-after')) || 0;
        console.error(`    ${r.status} — bekleniyor (${Math.max(ra, 5 * (d + 1))} sn)`);
        await bekle(Math.max(ra * 1000, 5000 * (d + 1)));
    }
    throw new Error('indirilemedi: ' + adres);
}

/* → { bayt, kunye: { yapan, lisans, adres } }  (lisans uygun değilse hata) */
async function kaynaktanAl(r) {
    const k = r.kaynak;
    if (k.tur === 'commons') {
        const u = new URL('https://commons.wikimedia.org/w/api.php');
        u.search = new URLSearchParams({
            action: 'query', format: 'json', titles: k.baslik, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1920',
        }).toString();
        const j = await (await getir(u)).json();
        const sayfa = Object.values((j.query || {}).pages || {})[0];
        const ii = sayfa && (sayfa.imageinfo || [])[0];
        if (!ii) throw new Error(`Commons'ta bulunamadı: ${k.baslik}`);
        const m = ii.extmetadata || {};
        const lisans = duzMetin((m.LicenseShortName || {}).value);
        if (!IZINLI_LISANS.test(lisans)) throw new Error(`${k.baslik}: lisans "${lisans}" — yalnız CC0 / kamu malı alınır`);
        if (ii.mime !== 'image/jpeg') throw new Error(`${k.baslik}: JPEG değil (${ii.mime})`);
        const bayt = Buffer.from(await (await getir(ii.thumburl || ii.url)).arrayBuffer());
        return {
            bayt,
            kunye: {
                yapan: duzMetin((m.Artist || {}).value).slice(0, 120),
                lisans: /^cc0/i.test(lisans) ? 'CC0 1.0' : 'Kamu malı (Wikimedia Commons: Public domain)',
                adres: ii.descriptionurl,
            },
        };
    }
    const o = await (await getir(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${k.no}`)).json();
    if (o.isPublicDomain !== true || !o.primaryImage) throw new Error(`Met ${k.no}: açık erişimde değil (isPublicDomain ${o.isPublicDomain})`);
    const bayt = Buffer.from(await (await getir(o.primaryImage)).arrayBuffer());
    return {
        bayt,
        kunye: {
            yapan: `${o.artistDisplayName || 'Bilinmiyor'} — ${duzMetin(o.title).slice(0, 90)} (${o.objectDate})`,
            lisans: 'CC0 1.0 (The Met Open Access)',
            adres: o.objectURL,
        },
    };
}

/* Sayfa içinde: kırp → oranı sınırla → uzun kenara küçült → JPEG. Kademeli yarılama keskinliği korur. */
function sayfadaIsle(a) {
    return (async () => {
        const img = new Image();
        img.src = '/kaynak.jpg';
        await img.decode();
        let sx = 0; let sy = 0; let sw = img.naturalWidth; let sh = img.naturalHeight;
        if (a.kirp) {
            sx = a.kirp[0] * img.naturalWidth; sy = a.kirp[1] * img.naturalHeight;
            sw = (a.kirp[2] - a.kirp[0]) * img.naturalWidth; sh = (a.kirp[3] - a.kirp[1]) * img.naturalHeight;
        }
        const oran = sw / sh;
        const hedef = oran >= 1 ? Math.min(oran, a.enCokOran) : Math.max(oran, 1 / a.enCokOran);
        if (hedef < oran) { const w = sh * hedef; sx += (sw - w) * a.odak[0]; sw = w; }
        else if (hedef > oran) { const h = sw / hedef; sy += (sh - h) * a.odak[1]; sh = h; }
        sx = Math.round(sx); sy = Math.round(sy); sw = Math.round(sw); sh = Math.round(sh);

        function tuval(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
        function kucult(uzun) {
            const k = uzun / Math.max(sw, sh);
            const w = Math.round(sw * k); const h = Math.round(sh * k);
            let c = tuval(sw, sh);
            c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
            while (c.width / 2 >= w * 1.02) {
                const y = tuval(Math.round(c.width / 2), Math.round(c.height / 2));
                const x = y.getContext('2d');
                x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
                x.drawImage(c, 0, 0, y.width, y.height);
                c = y;
            }
            const son = tuval(w, h);
            const x = son.getContext('2d');
            x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
            x.drawImage(c, 0, 0, w, h);
            return { w, h, veri: son.toDataURL('image/jpeg', a.kalite).split(',')[1] };
        }
        if (Math.max(sw, sh) < a.uzun) throw new Error(`kaynak küçük: ${sw}×${sh}`);
        return { kaynak: [img.naturalWidth, img.naturalHeight], kesit: [sx, sy, sw, sh], buyuk: kucult(a.uzun), kucuk: kucult(a.kucukUzun) };
    })();
}

async function al(idler, yenile) {
    const d = oku();
    const h = kayitHatalari(d);
    if (h.length) { console.error('[yapboz] kayıt hatalı:\n  - ' + h.join('\n  - ')); process.exit(1); }
    const secilen = d.resimler.filter((r) => (idler.length ? idler.includes(r.id) : true))
        .filter((r) => yenile || idler.length || !r.sha256 || !fs.existsSync(path.join(ROOT, `${KLASOR}/${r.id}.jpg`)));
    for (const id of idler) if (!d.resimler.some((r) => r.id === id)) { console.error(`[yapboz] kayıtta yok: ${id}`); process.exit(1); }
    if (!secilen.length) { console.log('[yapboz] indirilecek resim yok (hepsi yerinde; yeniden almak için --yenile).'); }
    else {
        const { chromium } = require('@playwright/test');
        fs.mkdirSync(path.join(ROOT, KUCUK_KLASOR), { recursive: true });
        const browser = await chromium.launch();
        const context = await browser.newContext();
        let kaynakBayt = Buffer.alloc(0);
        await context.route('http://yapboz.yerel/**', (route) => {
            if (route.request().url().endsWith('/kaynak.jpg')) return route.fulfill({ contentType: 'image/jpeg', body: kaynakBayt });
            return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>yapboz</title>' });
        });
        try {
            for (const r of secilen) {
                console.log(`[yapboz] ${r.id} ← ${r.kaynak.tur === 'commons' ? r.kaynak.baslik : 'Met ' + r.kaynak.no}`);
                const { bayt, kunye } = await kaynaktanAl(r);
                if (!jpegBoyut(bayt)) throw new Error(`${r.id}: inen dosya JPEG değil`);
                kaynakBayt = bayt;
                const page = await context.newPage();
                await page.goto('http://yapboz.yerel/');
                const s = await page.evaluate(sayfadaIsle, {
                    kirp: r.kirp || null, odak: r.odak || [0.5, 0.5], enCokOran: d.olcu.enCokOran,
                    uzun: d.olcu.uzunKenar, kucukUzun: d.olcu.kucukUzunKenar, kalite: d.olcu.kalite,
                });
                await page.close();
                const buyuk = Buffer.from(s.buyuk.veri, 'base64');
                const kucuk = Buffer.from(s.kucuk.veri, 'base64');
                r.dosya = `${KLASOR}/${r.id}.jpg`;
                r.kucuk = `${KUCUK_KLASOR}/${r.id}.jpg`;
                fs.writeFileSync(path.join(ROOT, r.dosya), buyuk);
                fs.writeFileSync(path.join(ROOT, r.kucuk), kucuk);
                r.en = s.buyuk.w; r.boy = s.buyuk.h;
                r.sha256 = sha256(buyuk); r.kucukSha256 = sha256(kucuk);
                r.kunye = { ...kunye, indirme: new Date().toISOString().slice(0, 10), kaynakSha256: sha256(bayt) };
                console.log(`    ${kunye.lisans} · ${kunye.yapan.slice(0, 60)} · kaynak ${s.kaynak.join('×')} → ${r.en}×${r.boy} `
                    + `(${Math.round(buyuk.length / 1024)} KB) + küçük ${s.kucuk.w}×${s.kucuk.h} (${Math.round(kucuk.length / 1024)} KB)`);
                yaz(d);                       // her resimden sonra: yarıda kesilirse alınanlar kayıtlı kalır
                await bekle(1500);            // kaynağa yüklenme
            }
        } finally {
            await browser.close();
        }
    }
    fs.writeFileSync(URETILEN, uretilenMetin(d));
    console.log('[yapboz] js/games/yapboz-resimler.js üretildi.');
}

const args = process.argv.slice(2);
if (args.includes('--check')) check();
else if (args.includes('--uret')) uretilenleriYaz(oku());
else if (args.includes('--al')) {
    const sonraki = args[args.indexOf('--al') + 1];
    const idler = sonraki && !sonraki.startsWith('--') ? sonraki.split(',').map((s) => s.trim()).filter(Boolean) : [];
    al(idler, args.includes('--yenile')).catch((e) => { console.error('[yapboz] ' + (e && e.message ? e.message : e)); process.exit(1); });
} else {
    console.log('Kullanım: node tools/yapboz-resimleri.js --al [id,id…] [--yenile] | --uret | --check');
    process.exit(2);
}
