/* Ateş & Buz — çizim (tuval). Oyun kuralı yoktur: motorun durumunu okur, olaylarından efekt üretir.
   Resimler Blender'dan gelir (tools/blender/oyunlar/ates-buz.py → paketle.py → js/gorsel/ates-buz.js); burada yalnız dizilir.
   Kullanım: const S = sahne(G, bolum); S.olaylar(d.olay); S.kare(); S.ciz(ctx, d, onceki, ara, gorunum). Birim: bölüm pikseli. */
import { B, TAS, KAYGAN, TAHTA, LAV, SU, CAMUR, BUZBLOK } from './motor.js';

const RENK = ['sari', 'mor', 'yesil', 'pembe', 'turkuaz', 'beyaz'];
const GECIT_RENK = ['turkuaz', 'pembe', 'kahve', 'lacivert', 'beyaz', 'yesil', 'mor'];
const ISIK = { sari: '#ffc93c', mor: '#a86bff', yesil: '#4fd06b', pembe: '#ff6fae', turkuaz: '#35d6cf', beyaz: '#ffffff', kahve: '#c08a5e', lacivert: '#6f83e8' };
const CIZGI = { tapinak: '#4a3524', ates: '#2b1420', buz: '#2c5b8f', bulut: '#8a6a9c' };
const SIVI_AD = { [LAV]: 'lav', [SU]: 'su', [CAMUR]: 'camur' };
const SIVI_DAMLA = { [LAV]: ['#ffb02e', '#ff6a2a', '#ffe08a'], [SU]: ['#6fc4ff', '#2f86ea', '#e8f8ff'], [CAMUR]: ['#9aa84a', '#6c7a2e', '#d3dc8a'] };
const KIM = { ates: { iz: '#ff8a3c', parca: ['#ffd34d', '#ff8a3c', '#ff5a36'] }, buz: { iz: '#6fc4ff', parca: ['#e8f8ff', '#8fd3ff', '#3f98f5'] } };

const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const kisit = (v, a, z) => Math.max(a, Math.min(z, v));
const yumusak = (u) => u * u * (3 - 2 * u);

/* Tekrarlanan şerit: ortası `donem` pikselde bir yinelenir, uçlarda ayrı parça (varsa) durur */
function serit(G, x, orta, donem, sol, sag, x0, x1, y) {
    const u = sol && sag ? Math.min(30, (x1 - x0) / 2) : 30;
    const kes = (a, z, f) => { if (z - a < 0.5) return; x.save(); x.beginPath(); x.rect(a, y - 60, z - a, 120); x.clip(); f(); x.restore(); };
    kes(x0 + (sol ? u : 0), x1 - (sag ? u : 0), () => { for (let k = Math.floor(x0 / donem); k * donem < x1; k++) G.ciz(x, orta, k * donem + donem / 2, y, 1); });
    if (sol) kes(x0 - 4, x0 + u, () => G.ciz(x, sol, x0, y, 1));
    if (sag) kes(x1 - u, x1 + 4, () => G.ciz(x, sag, x1, y, 1));
}

/* Bölümün durağan resmi: arka plan, duvarlar, zemin örtüleri, tahtalar (bölüm başına bir kez) */
function duraganCiz(G, b, k) {
    const { en, boy, dunya } = b, t = tuval(en * B * k, boy * B * k), x = t.getContext('2d');
    const kod = (c, r) => (c < 0 || r < 0 || c >= en || r >= boy ? TAS : b.izgara[r * en + c]);
    const duvar = (c, r) => { const h = kod(c, r); return h === TAS || h === KAYGAN; };
    const dolu = (c, r) => duvar(c, r) || !!SIVI_AD[kod(c, r)];
    x.scale(k, k);
    x.imageSmoothingQuality = 'high';
    x.drawImage(G.resim('arka_' + dunya), 0, 0, en * B, boy * B);
    // Oynanan boşluk hafif süt beyazı/koyu perdeyle öne çıkar: arka plan geride kalsın
    x.fillStyle = dunya === 'ates' ? 'rgba(30,10,24,.28)' : 'rgba(255,255,255,.16)';
    x.fillRect(0, 0, en * B, boy * B);

    const yol = new Path2D();
    for (let r = 0; r < boy; r++) for (let c = 0; c < en; c++) {
        if (duvar(c, r)) yol.rect(c * B, r * B, B, B);
        else if (SIVI_AD[kod(c, r)]) yol.rect(c * B, r * B + 14, B, B - 14);
    }
    x.save(); x.shadowColor = 'rgba(20,10,40,.5)'; x.shadowBlur = 16 * k; x.shadowOffsetY = 7 * k; x.fillStyle = CIZGI[dunya]; x.fill(yol); x.restore();
    // kenar çizgisi: duvar biraz geniş koyu, üstüne doku
    x.save(); x.strokeStyle = CIZGI[dunya]; x.lineWidth = 5; x.lineJoin = 'round'; x.stroke(yol); x.restore();
    x.save(); x.clip(yol);
    const doku = G.resim('doku_' + dunya);
    for (let y = 0; y < boy * B; y += 144) for (let a = 0; a < en * B; a += 288) x.drawImage(doku, a, y, 288, 144);
    // derinlik: havaya uzak taşlar koyulaşır, kenarlar aydınlık kalır
    const uzak = new Int8Array(en * boy).fill(9), q = [];
    for (let i = 0; i < en * boy; i++) if (!dolu(i % en, Math.floor(i / en))) { uzak[i] = 0; q.push(i); }
    for (let i = 0; i < q.length; i++) {
        const c = q[i] % en, r = Math.floor(q[i] / en);
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = c + u, e = r + v, n = e * en + a;
            if (a >= 0 && e >= 0 && a < en && e < boy && uzak[n] > uzak[q[i]] + 1) { uzak[n] = uzak[q[i]] + 1; q.push(n); }
        }
    }
    for (let i = 0; i < en * boy; i++) if (uzak[i] > 1) { x.fillStyle = `rgba(24,12,40,${uzak[i] > 2 ? 0.3 : 0.17})`; x.fillRect((i % en) * B, Math.floor(i / en) * B, B, B); }
    // yan ve alt kenarlarda gölge / ışık
    for (let r = 0; r < boy; r++) for (let c = 0; c < en; c++) {
        if (!dolu(c, r)) continue;
        const X = c * B, Y = r * B;
        const kenar = (x0, y0, x1, y1, rx, ry, rw, rh, renk) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, renk); g.addColorStop(1, renk.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(rx, ry, rw, rh); };
        if (!dolu(c - 1, r)) kenar(X, 0, X + 10, 0, X, Y, 10, B, 'rgba(255,255,255,.3)');
        if (!dolu(c + 1, r)) kenar(X + B, 0, X + B - 12, 0, X + B - 12, Y, 12, B, 'rgba(24,12,40,.34)');
        if (!dolu(c, r + 1)) kenar(0, Y + B, 0, Y + B - 14, X, Y + B - 14, B, 14, 'rgba(24,12,40,.42)');
    }
    x.restore();
    // zemin örtüleri ve tahtalar
    for (let r = 1; r < boy; r++) for (let c = 0; c < en;) {
        const h = kod(c, r), acik = (n) => !dolu(n, r - 1);
        if (h === TAHTA) {
            let z = c; while (kod(z, r) === TAHTA) z++;
            serit(G, x, 'tahta_' + dunya, 144, 'tahta_sol_' + dunya, 'tahta_sag_' + dunya, c * B, z * B, r * B);
            c = z; continue;
        }
        if (!duvar(c, r) || !acik(c)) { c++; continue; }
        let z = c; while (z < en && kod(z, r) === h && acik(z)) z++;
        const ad = h === KAYGAN ? 'kaygan' : 'ust', ek = h === KAYGAN ? '' : '_' + dunya;
        serit(G, x, ad + ek, 288, duvar(c - 1, r) ? null : ad + '_sol' + ek, duvar(z, r) ? null : ad + '_sag' + ek, c * B, z * B, r * B);
        c = z;
    }
    return t;
}

export function sahne(G, b) {
    const renk = (i) => RENK[i % RENK.length], hareketAz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let durgun = null, durgunK = 0, saat = 0;
    const parca = [], kisi = [0, 1].map(() => ({ yol: 0, ex: 1, ey: 1, belir: 1, sevinc: 0, x: null })), kapi = [0, 0];
    const makResim = b.mak.map(() => null);
    // havuz bölümleri: yan yana aynı sıvı tek dalga
    const sivilar = [];
    for (let r = 0; r < b.boy; r++) for (let c = 0; c < b.en;) {
        const h = b.izgara[r * b.en + c]; let z = c;
        if (!SIVI_AD[h]) { c++; continue; }
        while (z < b.en && b.izgara[r * b.en + z] === h) z++;
        sivilar.push({ kod: h, x0: c * B, x1: z * B, y: r * B }); c = z;
    }
    const gecitRenk = b.gecit.map((_, i) => GECIT_RENK.filter((r) => !b.kanallar.some((__, k) => renk(k) === r))[i] || 'beyaz');

    function sac(n, x, y, ayar) {
        if (hareketAz) n = Math.ceil(n / 3);
        for (let i = 0; i < n && parca.length < 260; i++) {
            const a = ayar.aci !== undefined ? ayar.aci + (Math.random() - 0.5) * (ayar.yay || 1) : Math.random() * 6.283, h = (ayar.hiz || 2) * (0.4 + Math.random() * 0.8);
            parca.push({
                x: x + (Math.random() - 0.5) * (ayar.gen || 6), y: y + (Math.random() - 0.5) * (ayar.boy || 6), vx: Math.cos(a) * h, vy: Math.sin(a) * h,
                r: (ayar.r || 3) * (0.6 + Math.random() * 0.8), om: 0, son: (ayar.sure || 36) * (0.7 + Math.random() * 0.6), g: ayar.g || 0, sur: ayar.sur || 0.94,
                renk: ayar.renk[Math.floor(Math.random() * ayar.renk.length)], buyu: ayar.buyu || 0, tur: ayar.tur || 'nokta', don: Math.random() * 6,
            });
        }
    }
    const TOZ = ['rgba(255,255,255,.8)', 'rgba(236,228,214,.8)'];

    function olaylar(l) {
        for (const o of l) {
            const kim = o.kim === 'buz' ? 1 : 0, k = kisi[kim], P = KIM[o.kim] || KIM.ates;
            if (o.tur === 'zipla') { k.ex = 0.82; k.ey = 1.2; sac(6, o.x, o.y, { renk: TOZ, hiz: 1.4, aci: Math.PI / 2, yay: 2.8, r: 3, sure: 20, buyu: 0.08 }); }
            else if (o.tur === 'indi') { k.ex = 1.2; k.ey = 0.8; sac(8, o.x, o.y, { renk: TOZ, hiz: 1.8, aci: -Math.PI / 2, yay: 3.1, r: 3.2, sure: 22, buyu: 0.08 }); }
            else if (o.tur === 'dustu') {
                sac(16, o.x, o.y, { renk: ['rgba(255,255,255,.9)', 'rgba(226,232,244,.9)'], hiz: 2.4, r: 7, sure: 44, buyu: 0.14, sur: 0.9, g: -0.05 });
                sac(10, o.x, o.y, { renk: SIVI_DAMLA[o.kod] || P.parca, hiz: 4, aci: -Math.PI / 2, yay: 2, r: 3, sure: 34, g: 0.2, sur: 0.98 });
            } else if (o.tur === 'dogdu') { k.belir = 0; sac(14, o.x, o.y, { renk: P.parca, hiz: 2.6, r: 3, sure: 30, tur: 'yildiz' }); }
            else if (o.tur === 'tas') sac(14, o.x, o.y, { renk: o.tip === 'yildiz' ? ['#ffe27a', '#ffc93c', '#fff6d0'] : KIM[o.tip].parca, hiz: 3, r: 3.4, sure: 34, tur: 'yildiz' });
            else if (o.tur === 'erime') sac(8, o.x, o.y, { renk: ['rgba(255,255,255,.75)'], hiz: 1, aci: -Math.PI / 2, yay: 1.4, r: 6, sure: 46, buyu: 0.1, g: -0.03, gen: 20 });
            else if (o.tur === 'eridi') for (const h of b.blok[o.no].hucreler) {
                const buz = o.kod === BUZBLOK;
                sac(7, (h % b.en) * B + 18, Math.floor(h / b.en) * B + 18, { renk: buz ? ['#dff4ff', '#9fd8ff', '#ffffff'] : ['#6b5a58', '#4a3d3f', '#ff9a3c'], hiz: 2.4, r: 4, sure: 38, g: 0.12, gen: 26, boy: 26 });
            } else if (o.tur === 'gecit') {
                for (const [X, Y] of [[o.x, o.y], [o.x2, o.y2]]) sac(12, X, Y, { renk: ['#ffffff', '#d9f7ff', '#ffe9b0'], hiz: 3, r: 3, sure: 28, tur: 'yildiz' });
            } else if (o.tur === 'kupIndi') sac(8, o.x, o.y, { renk: TOZ, hiz: 1.8, aci: -Math.PI / 2, yay: 3.1, r: 3, sure: 22, gen: 30, buyu: 0.08 });
            else if (o.tur === 'tamam') for (const q of b.kapi) sac(26, q.x, q.y - 40, { renk: ['#ffd34d', '#ff8a3c', '#6fc4ff', '#7be08a', '#ff8ac0'], hiz: 5, aci: -Math.PI / 2, yay: 2.4, r: 3.6, sure: 80, g: 0.13, sur: 0.97, tur: 'konfeti' });
        }
    }

    // Bir oyun karesi (60/sn): parçacıklar ve canlandırma sayaçları
    function kare(d) {
        saat++;
        for (let i = parca.length - 1; i >= 0; i--) {
            const p = parca[i];
            if (++p.om >= p.son) { parca.splice(i, 1); continue; }
            p.vx *= p.sur; p.vy = p.vy * p.sur + p.g; p.x += p.vx; p.y += p.vy; p.r += p.buyu; p.don += 0.12;
        }
        d.p.forEach((o, i) => {
            const k = kisi[i];
            k.ex += (1 - k.ex) * 0.2; k.ey += (1 - k.ey) * 0.2; k.belir = Math.min(1, k.belir + 0.06);
            if (k.x !== null && Math.abs(o.x - k.x) < 12) k.yol += Math.abs(o.x - k.x);
            k.x = o.x;
            if (d.tamam) k.sevinc++; else k.sevinc = 0;
            kapi[i] = kisit(kapi[i] + (o.kapida || d.tamam ? 0.28 : -0.28), 0, 4);
            if (!hareketAz && o.yer && !o.bekle && Math.abs(o.vx) > 2.6 && saat % 9 === i * 4) sac(1, o.x + o.w / 2 - o.yon * 8, o.y + o.h - 1, { renk: TOZ, hiz: 0.6, aci: -Math.PI / 2, yay: 2, r: 2.4, sure: 18, buyu: 0.06 });
        });
        if (hareketAz) return;
        for (const s of sivilar) if (Math.random() < (s.x1 - s.x0) / B * 0.012) {
            const X = s.x0 + 8 + Math.random() * (s.x1 - s.x0 - 16);
            if (s.kod === LAV) sac(1, X, s.y + 8, { renk: ['#ffd34d', '#ff8a3c'], hiz: 1.2, aci: -Math.PI / 2, yay: 0.8, r: 2.4, sure: 60, sur: 0.985 });
            else sac(1, X, s.y + 10, { renk: SIVI_DAMLA[s.kod].slice(2), hiz: 0.5, aci: -Math.PI / 2, yay: 0.8, r: 1.8, sure: 26 });
        }
        b.yel.forEach((y) => {
            if (!yelAcik(d, y) || Math.random() > y.w / B * 0.14) return;
            parca.push({ x: y.x + 6 + Math.random() * (y.w - 12), y: y.y + y.h - 10, vx: 0, vy: -5.5 - Math.random() * 2, r: 14 + Math.random() * 16, om: 0, son: y.h / 6.4, g: 0, sur: 1, renk: '#ffffff', buyu: 0, tur: 'esinti', don: 0 });
        });
    }
    const yelAcik = (d, y) => y.kanal === null || d.kanal[y.kanal] !== !!y.ters;

    function makineResmi(i) {       // asansör/köprü tablası: bir kez dizilir
        const m = b.mak[i], r = renk(m.kanal), t = tuval((m.w + 12) * 2, 60), x = t.getContext('2d');
        x.scale(2, 2);
        serit(G, x, `mak_${r}_orta`, 144, `mak_${r}_sol`, `mak_${r}_sag`, 6, 6 + m.w, 4);
        return t;
    }
    function yuvarlak(x, a, y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(a, y, w, h, r); else x.rect(a, y, w, h); }

    function karakter(x, d, o, i, X, Y) {
        if (o.bekle) return;
        const k = kisi[i], ad = o.tip, ox = X + o.w / 2, alt = Y + o.h;
        let kareAdi, ek = 0;
        if (d.tamam) { kareAdi = 'sevinc_' + (Math.floor(k.sevinc / 5) % 6); ek = 0; }
        else if (!o.yer) kareAdi = o.vy < -2.4 ? 'yukari' : o.vy < 2.2 ? 'tepe' : 'asagi';
        else if (o.itiyor) kareAdi = 'it_' + (Math.floor(k.yol / 9) % 6);
        else if (Math.abs(o.vx) > 0.4) kareAdi = 'kosu_' + (Math.floor(k.yol / 9) % 8);
        else kareAdi = 'dur_' + (Math.floor((saat + i * 20) / 8) % 8);
        if (o.yer) { x.fillStyle = 'rgba(20,10,40,.28)'; x.beginPath(); x.ellipse(ox, alt, 15, 3.6, 0, 0, 7); x.fill(); }
        // son: kapıdan içeri girerken küçülüp kaybolur
        const cik = d.tamam ? kisit((k.sevinc - 62) / 34, 0, 1) : 0, b1 = yumusak(k.belir), s = (0.4 + 0.6 * b1) * (1 - cik * 0.35);
        G.ciz(x, ad + '_' + kareAdi, ox, alt + ek - cik * 4, 1.04, { aynala: o.yon < 0, ex: k.ex * s, ey: k.ey * s, alfa: b1 * (1 - cik) });
    }

    // g: { s (ölçek), kx, ky (kamera), w, h (tuval pikseli), ben: 0|1|-1, adlar }
    function ciz(x, d, on, ara, g) {
        const L = (a, z) => (Math.abs(z - a) > 70 ? z : a + (z - a) * ara);
        const hedefK = kisit(Math.ceil(g.s * B) / B, 0.5, 2);
        if (!durgun || Math.abs(durgunK - hedefK) > 0.01) { durgun = duraganCiz(G, b, hedefK); durgunK = hedefK; }
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        x.drawImage(durgun, g.kx * durgunK, g.ky * durgunK, g.w / g.s * durgunK, g.h / g.s * durgunK, 0, 0, g.w, g.h);
        x.setTransform(g.s, 0, 0, g.s, -g.kx * g.s, -g.ky * g.s);

        // rüzgâr sütunları (arkada)
        for (const y of b.yel) {
            const acik = yelAcik(d, y), n = Math.max(1, Math.round(y.w / 80)), kk = y.w / n / 72, r = y.kanal === null ? 'beyaz' : renk(y.kanal);
            if (acik) { const q = x.createLinearGradient(0, y.y + y.h, 0, y.y); q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,.05)'); x.fillStyle = q; x.fillRect(y.x + 3, y.y, y.w - 6, y.h); }
            for (let i = 0; i < n; i++) G.ciz(x, 'yel_' + (acik ? Math.floor(saat / 2) % 3 : 0), y.x + y.w / n * (i + 0.5), y.y + y.h - 6 * kk, kk);
            if (y.kanal !== null) { x.fillStyle = ISIK[r]; x.globalAlpha = acik ? 1 : 0.55; yuvarlak(x, y.x + 6, y.y + y.h - 5, y.w - 12, 5, 2.5); x.fill(); x.globalAlpha = 1; }
        }
        // kapılar (bitiş)
        b.kapi.forEach((k, i) => G.ciz(x, `kapi_${i ? 'buz' : 'ates'}_${Math.round(kapi[i])}`, k.x, k.y, 1));
        // geçitler
        b.gecit.forEach((u, i) => u.forEach((p, j) => {
            const r = gecitRenk[i], y = p.y - 6;
            x.save(); x.beginPath(); x.ellipse(p.x, y - 2, 15, 25, 0, 0, 7); x.clip();
            x.fillStyle = ISIK[r]; x.globalAlpha = 0.45; x.fillRect(p.x - 20, y - 32, 40, 62); x.globalAlpha = 1;
            x.translate(p.x, y - 2); x.scale(0.75, 1.15); G.ciz(x, 'girdap', 0, 0, 1, { don: (j ? -1 : 1) * saat / 22, alfa: 0.85 }); x.restore();
            G.ciz(x, 'gecit_' + r, p.x, y, 1);
        }));
        // kol ve düğmeler
        b.kol.forEach((k, i) => G.ciz(x, `kol_${renk(k.kanal)}_${d.kol[i] ? 1 : 0}`, k.x, k.y, 1));
        b.dug.forEach((t, i) => {
            const s = d.dug[i], r = renk(t.kanal);
            G.ciz(x, `dugme_${r}_${s.basili ? 1 : 0}`, t.x, t.y, 1);
            if (!t.sure) return;
            const u = s.basili ? s.sure / t.sure : 0, y = t.y - 26;      // saatli düğme: kalan süre halkası
            x.lineCap = 'round';
            x.lineWidth = 7; x.strokeStyle = 'rgba(30,20,50,.55)'; x.beginPath(); x.arc(t.x, y, 8, 0, 6.284); x.stroke();
            x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(t.x, y, 8, 0, 6.284); x.stroke();
            if (u > 0) { x.strokeStyle = u < 0.3 && Math.floor(saat / 6) % 2 ? '#ffffff' : ISIK[r]; x.beginPath(); x.arc(t.x, y, 8, -1.571, -1.571 + 6.283 * u); x.stroke(); }
        });
        // element blokları (erirken küçülür)
        b.blok.forEach((o, i) => {
            const u = d.blok[i]; if (u >= 1) return;
            for (const h of o.hucreler) G.ciz(x, o.kod === BUZBLOK ? 'blok_buz' : 'blok_kor', (h % b.en) * B + 18, Math.floor(h / b.en) * B + 18, 1.02 - u * 0.35, u ? { alfa: 1 - u * 0.7 } : undefined);
        });
        // makineler
        b.mak.forEach((t, i) => {
            const m = d.mak[i], e = on.mak[i], X = L(e.x, m.x), Y = L(e.y, m.y), r = renk(t.kanal);
            if (t.kapi) {
                const h = L(e.h, m.h), boy = Math.round(t.h / B), cx = t.x + t.w / 2;
                if (h > 1) { x.save(); x.beginPath(); x.rect(t.x - 8, t.y - 2, t.w + 16, h + 3); x.clip(); G.ciz(x, `surgu_${r}_${boy}`, cx, t.y - (t.h - h), 1); x.restore(); }
                G.ciz(x, 'surgu_kasa', cx, t.y, 1);
                x.fillStyle = ISIK[r]; yuvarlak(x, cx - 9, t.y - 3.5, 18, 5, 2.5); x.fill();
                return;
            }
            if (!makResim[i]) makResim[i] = makineResmi(i);
            // ray: tablanın gidip geldiği yol
            const x1 = t.x + t.yx * t.yol, y1 = t.y + t.yy * t.yol;
            x.strokeStyle = 'rgba(30,20,50,.32)'; x.lineWidth = 4; x.setLineDash([2, 9]); x.lineCap = 'round'; x.beginPath();
            x.moveTo(t.x + t.w / 2, t.y + 8); x.lineTo(x1 + t.w / 2, y1 + 8); x.stroke(); x.setLineDash([]);
            if (t.h > 24) { x.fillStyle = '#6b6480'; yuvarlak(x, X + 3, Y + 8, t.w - 6, t.h - 8, 6); x.fill(); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(X + 8, Y + 20, t.w - 16, 3); }
            x.drawImage(makResim[i], X - 6, Y - 4, t.w + 12, 30);
        });
        // taşlar
        b.tas.forEach((t, i) => {
            if (d.tas[i]) return;
            const y = t.y + (hareketAz ? 0 : Math.sin(saat / 24 + i * 1.7) * 3);
            if (t.tip === 'yildiz') { x.fillStyle = 'rgba(255,226,122,.28)'; x.beginPath(); x.arc(t.x, y, 19 + Math.sin(saat / 14) * 1.5, 0, 7); x.fill(); }
            const sira = Math.floor(saat / 6 + i * 3) % 8;     // yıldız tam dönmez, sallanır: yandan bakınca çizgi gibi kalıyordu
            G.ciz(x, `m_${t.tip}_${hareketAz ? 0 : t.tip === 'yildiz' ? [0, 1, 2, 1, 0, 7, 6, 7][sira] : sira}`, t.x, y, 1.12);
        });
        // küpler
        d.kup.forEach((k, i) => { const e = on.kup[i]; G.ciz(x, 'kup', L(e.x, k.x) + k.w / 2, L(e.y, k.y) + k.h / 2, 1); });
        // karakterler: kendi karakterin önde
        const sira = g.ben === 0 ? [1, 0] : [0, 1];
        for (const i of sira) karakter(x, d, d.p[i], i, L(on.p[i].x, d.p[i].x), L(on.p[i].y, d.p[i].y));
        // sıvılar karakterin önünde (ayak batar)
        for (const s of sivilar) {
            const ad = SIVI_AD[s.kod] + '_' + (hareketAz ? 0 : Math.floor(saat / 7) % 8);
            x.save(); x.beginPath(); x.rect(s.x0, s.y, s.x1 - s.x0, B - 5); x.clip();
            for (let a = Math.floor(s.x0 / 72) * 72; a < s.x1; a += 72) G.ciz(x, ad, a + 36, s.y + 8, 1);
            x.restore();
        }
        // parçacıklar
        for (const p of parca) {
            const u = 1 - p.om / p.son;
            x.globalAlpha = p.tur === 'esinti' ? Math.min(u, 1 - u) * 1.3 : Math.min(1, u * 1.8);
            x.fillStyle = p.renk;
            if (p.tur === 'esinti') { yuvarlak(x, p.x - 1.4, p.y, 2.8, p.r, 1.4); x.fill(); }
            else if (p.tur === 'konfeti') { x.save(); x.translate(p.x, p.y); x.rotate(p.don); x.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); x.restore(); }
            else if (p.tur === 'yildiz') { const r = p.r * u; x.beginPath(); x.moveTo(p.x, p.y - r * 1.9); x.quadraticCurveTo(p.x, p.y, p.x + r * 1.9, p.y); x.quadraticCurveTo(p.x, p.y, p.x, p.y + r * 1.9); x.quadraticCurveTo(p.x, p.y, p.x - r * 1.9, p.y); x.quadraticCurveTo(p.x, p.y, p.x, p.y - r * 1.9); x.fill(); }
            else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
        }
        x.globalAlpha = 1;
        // kendi karakterini gösteren ok
        if (g.ben >= 0 && !d.tamam && !d.p[g.ben].bekle) {
            const o = d.p[g.ben], X = L(on.p[g.ben].x, o.x) + o.w / 2, Y = L(on.p[g.ben].y, o.y) - 24 + Math.sin(saat / 12) * 2.5;
            x.fillStyle = g.ben ? '#3f98f5' : '#ff6a2a'; x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.lineJoin = 'round';
            x.beginPath(); x.moveTo(X - 7, Y - 8); x.lineTo(X + 7, Y - 8); x.lineTo(X, Y + 1); x.closePath(); x.stroke(); x.fill();
        }
        // yakınlaştırılmış ekranda görünmeyen arkadaşın yönü
        if (g.ben >= 0) {
            const e = d.p[1 - g.ben], ox = e.x + e.w / 2, sol = g.kx, sag = g.kx + g.w / g.s;
            if (!e.bekle && (ox < sol - 6 || ox > sag + 6)) {
                const X = ox < sol ? sol + 26 : sag - 26, Y = kisit(e.y + 20, g.ky + 40, g.ky + g.h / g.s - 40), y1 = ox < sol ? -1 : 1;
                x.fillStyle = g.ben ? '#ff6a2a' : '#3f98f5'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, 17, 0, 7); x.fill(); x.stroke();
                x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X + y1 * 9, Y); x.lineTo(X - y1 * 5, Y - 8); x.lineTo(X - y1 * 5, Y + 8); x.closePath(); x.fill();
            }
        }
    }
    return { olaylar, kare, ciz, sac, renk, get saat() { return saat; } };
}
