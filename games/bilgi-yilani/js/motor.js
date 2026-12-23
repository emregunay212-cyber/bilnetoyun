/* ============================================
   Bilgi Yılanı motoru — ızgara kuralları + akıcı ilerleme, DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Kıvrık'ın başı dugum[0]'ın ortasından sıradaki hücreye doğru `p` (0..1) kadar ilerlemiştir. Hücreye p = 0,5'te girilir: meyve o an yenir,
   engele o an değilir; p = 1'de hücre dugum[0] olur. Süre olay olay bölünür: 30, 60 ve 144 Hz'te aynı anda aynı yerdedir.
   Dönüş: hücre ortasını yeni geçtiyse (p < GEC) hemen döner, geçtiyse sıraya girer (en çok 2) ve sıradaki ortada döner.
   Soru okunurken (okuma) çarpma yaprak götürmez: Kıvrık çitte durur, kendi gövdesinden geri kayar, çocuğun yönünü bekler. Beklerken her zaman gidilecek bir yön vardır.
     D = Motor.kur(bolum, rng, { sorucu })   Motor.yon(D, {x, y})   Motor.ilerle(D, sn)   Motor.yol(D, s) → çizim için konum
   D.olaylar'a düşenler: yola, soru, ye, carp, geri, durt, ugur, ugurUc, tunel, kenar, bitis, bitti, yandi
   Harita hep yatık (13 × 9) hesaplanır; dik ekranda çizim ve girdi satır-sütun değiştirir (Motor.cevir), kural değişmez.
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const GEC = 0.4, AF = 0.14, KORUMA = 1.5, GERI_HUCRE = 3, GERI_SURE = 0.6, EN_AZ = 3, YAPRAK = 3, ARTIK = 5;
    const ARA_DOGRU = 0.9, ARA_YANLIS = 2.2, BITIS_HIZ = 9, UGUR_HIZ = 1.1, UGUR_SABIR = 0.7, KAY_SURE = 0.075;
    const ONU_BOS = 3, DUR_P = 0;   // sn: soru gelince önünde meyve olmayan süre · beklerken başın hücre içindeki yeri
    const SAKIN = [0.55, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95];   // yeni soruda yarım hücrelik hız çarpanları: okumaya zaman
    const YONLER = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
    const ayni = (a, b) => a.x === b.x && a.y === b.y, ters = (a, b) => a.x === -b.x && a.y === -b.y;

    function kur(B, rng, ayar) {
        const H = B.harita.length, W = B.harita[0].length, engel = new Set(), tunel = new Map(), cift = {}, ugurYol = [];
        let bas = null;
        B.harita.forEach((satir, y) => [...satir].forEach((c, x) => {
            const k = y * W + x;
            if (c === '#') engel.add(k);
            else if (c === 'a' || c === 'b') (cift[c] = cift[c] || []).push(k);
            else if (c === 'u') ugurYol.push({ x, y });
            else if (c === 'S') bas = { x, y };
        }));
        for (const c in cift) { const [a, b] = cift[c]; tunel.set(a, b); tunel.set(b, a); }
        const D = {
            B, W, H, rng: rng || Math.random, engel, tunel, cift, sorucu: ayar && ayar.sorucu,
            dugum: [], boy: B.boy, yon: { x: 1, y: 0 }, p: 0, islendi: false, sira: [], durum: 'bekle', dayan: 0, nazik: false, koruma: 0, okuma: 0, sakin: 0,
            meyveler: [], soru: null, ara: null, dogru: 0, yanlis: 0, yaprak: YAPRAK, enUzun: B.boy, zaman: 0, olaylar: [], kay: { x: 0, y: 0 }, geri: null, bitis: null, hedefSayi: B.hedef || 8,
            ugur: ugurYol.length ? { yol: ugurYol, i: 0, yon: 1, p: 0, bekle: 0 } : null, no: 0,
        };
        for (let i = 0; i < B.boy; i++) D.dugum.push(dugum(mod(bas.x - i, W), bas.y, D.yon));
        soruSor(D);
        return D;
    }
    const mod = (a, n) => ((a % n) + n) % n;
    /** gx, gy: hücreye girilen yer (tünelde öteki sepet); d: girerken gidilen yön */
    const dugum = (x, y, d, gx, gy) => ({ x, y, d, gx: gx === undefined ? x : gx, gy: gy === undefined ? y : gy });

    /** (x, y)'den d yönündeki komşu: { x, y, gx, gy, kenar, tunel } ya da null (engel / kapalı kenar) */
    function komsu(D, x, y, d) {
        let nx = x + d.x, ny = y + d.y, kenar = false;
        if (nx < 0 || ny < 0 || nx >= D.W || ny >= D.H) {
            if (D.B.kapali) return null;
            nx = mod(nx, D.W); ny = mod(ny, D.H); kenar = true;
        }
        const k = ny * D.W + nx;
        if (D.engel.has(k)) return null;
        if (D.tunel.has(k)) { const o = D.tunel.get(k); return { x: o % D.W, y: Math.floor(o / D.W), gx: nx, gy: ny, kenar, tunel: true }; }
        return { x: nx, y: ny, gx: nx, gy: ny, kenar, tunel: false };
    }
    const hedef = (D, d) => komsu(D, D.dugum[0].x, D.dugum[0].y, d || D.yon);
    /** Gövde hedefte mi (kuyruğun ucu çekileceği için sayılmaz) */
    function govdede(D, h) {
        if (!D.B.kendi || h.tunel || D.koruma > 0) return false;
        for (let i = 1; i < D.boy - 1; i++) if (D.dugum[i].x === h.x && D.dugum[i].y === h.y) return true;
        return false;
    }
    const acik = (D, d) => { const h = hedef(D, d); return !!h && !govdede(D, h); };

    /* ---------------- girdi ---------------- */
    /** Dönüş komutu. Baş o an yolun başka yerine geçerse fark `kay`da kalır ve ~0,15 sn'de erir: dönüş anında başlar, baş sıçramaz. */
    function yon(D, d) {
        const o = yol(D, D.p), ok = yonVer(D, d);
        if (ok) { const y = yol(D, D.p); D.kay.x += o.x - y.x; D.kay.y += o.y - y.y; }
        return ok;
    }
    function yonVer(D, d) {
        if (D.durum === 'bekle') {
            if (ters(d, D.dugum[0].d) || !hedef(D, d)) return false;
            D.yon = d; D.p = 0; D.islendi = false; D.sira = []; D.durum = 'yuru';
            D.olaylar.push({ t: 'yola' });
            return true;
        }
        if (D.durum !== 'yuru' && D.durum !== 'dayan') return false;
        // dururken bakılan yönün tersi de yoldur (köşede açık tek çıkış o olabilir), sırada kalan eski dönüş sayılmaz
        const dur = D.durum === 'dayan', son = !dur && D.sira.length ? D.sira[D.sira.length - 1] : D.yon;
        if (ayni(d, son) || (!dur && ters(d, son))) return false;
        if (!ters(d, D.dugum[0].d) && (dur || (!D.sira.length && D.p < 0.5 && !D.islendi && (D.p < GEC || !acik(D, D.yon))))) {
            if (acik(D, d)) {                                  // hücre ortasından yeni ayrıldı: şimdi dön
                D.yon = d; D.durum = 'yuru'; D.islendi = false; D.ugurda = D.nazik = false; D.p = Math.min(D.p, GEC);
                if (dur) D.sira = [];
                return true;
            }
        }
        if (dur || D.sira.length >= 2) return false;
        D.sira.push(d);
        return true;
    }

    /* ---------------- ilerleme ---------------- */
    function hiz(D) {
        if (D.durum === 'bitis') return BITIS_HIZ;
        const k = D.sakin > 0 ? SAKIN[SAKIN.length - D.sakin] : 1;
        return D.B.hiz * k;
    }
    function ilerle(D, sn) {
        const sure = sn;
        for (let tur = 0; sn > 1e-9 && tur < 400; tur++) {
            const e = Math.min(sn, siradakiOlay(D));
            sn -= e;
            zamanla(D, e);
        }
        const s = Math.exp(-sure / KAY_SURE);
        D.kay.x *= s; D.kay.y *= s;
    }
    /** Bir sonraki eşiğe kalan süre: hücre eşikleri, sayaçlar */
    function siradakiOlay(D) {
        let e = Infinity;
        if (D.durum === 'yuru' || D.durum === 'bitis') e = ((D.islendi ? 1 : 0.5) - D.p) / hiz(D);
        else if (D.durum === 'dayan') e = D.nazik && !D.ugurda ? Infinity : D.dayan;
        else if (D.durum === 'geri') e = D.geri.sure - D.geri.t;
        else if (D.durum === 'giris') e = (D.boy + 1 - D.giren) / BITIS_HIZ;
        if (D.ara && kosar(D)) e = Math.min(e, D.ara.kalan);
        if (D.ugur && kosar(D)) e = Math.min(e, D.ugur.bekle > 0 ? D.ugur.bekle : (1 - D.ugur.p) / ugurHiz(D));
        if (D.koruma > 0 && D.durum === 'yuru') e = Math.min(e, D.koruma);
        if (D.okuma > 0 && D.durum === 'yuru') e = Math.min(e, D.okuma);
        return Math.max(e, 0);
    }
    const kosar = (D) => D.durum === 'yuru' || D.durum === 'dayan' || D.durum === 'geri' || D.durum === 'bekle';
    function zamanla(D, e) {
        if (D.durum !== 'bekle' && D.durum !== 'bitti' && D.durum !== 'yandi') D.zaman += e;
        if (D.koruma > 0 && D.durum === 'yuru') D.koruma = D.koruma - e < 1e-9 ? 0 : D.koruma - e;
        if (D.okuma > 0 && D.durum === 'yuru') D.okuma = D.okuma - e < 1e-9 ? 0 : D.okuma - e;
        if (D.ugur && kosar(D)) ugurla(D, e);
        if (D.ara && kosar(D)) { D.ara.kalan -= e; if (D.ara.kalan < 1e-9) { D.ara = null; soruSor(D); } }
        if (D.durum === 'yuru' || D.durum === 'bitis') {
            D.p += hiz(D) * e;
            if (!D.islendi && D.p > 0.5 - 1e-9) { D.p = 0.5; esik(D); } else if (D.p > 1 - 1e-9) varis(D);
        } else if (D.durum === 'dayan') {
            D.dayan -= e;
            if (D.ugurda) { if (D.dayan < 1e-9) { ugurUc(D); D.dayan = UGUR_SABIR; } if (!ugurVar(D, hedef(D) || {})) { D.ugurda = false; D.nazik = false; D.durum = 'yuru'; } } else if (D.nazik) D.p = Math.max(Math.min(D.p, DUR_P), D.p - 2.4 * e);      // başını çitin altından çeker
            else if (D.dayan < 1e-9) carp(D);
        } else if (D.durum === 'geri') {
            const g = D.geri;
            g.t += e;
            const u = Math.min(1, g.t / g.sure);
            D.p = g.bas + (-g.k - g.bas) * (1 - (1 - u) ** 3);
            if (u > 1 - 1e-9) geriBitti(D);
        } else if (D.durum === 'giris') {
            D.giren += BITIS_HIZ * e;
            if (D.giren > D.boy + 1 - 1e-9) { D.durum = 'bitti'; D.olaylar.push({ t: 'bitti' }); }
        }
    }
    /** p = 0,5: baş sıradaki hücreye giriyor */
    function esik(D) {
        D.islendi = true;
        if (D.sakin > 0) D.sakin--;
        if (D.durum === 'bitis') return;
        const h = hedef(D);
        if (!h || govdede(D, h)) return dayan(D, !h ? 'engel' : 'govde');
        if (ugurVar(D, h)) { D.durum = 'dayan'; D.nazik = true; D.ugurda = true; D.islendi = false; D.dayan = UGUR_SABIR; ugurKac(D); D.olaylar.push({ t: 'ugur' }); return; }
        const i = D.meyveler.findIndex((m) => m.x === h.x && m.y === h.y);
        if (i >= 0 && !h.tunel) ye(D, i);
    }
    /** Engele değdi: AF saniye içinde dönerse sayılmaz; koruma sürerken ya da soru okunurken yaprak gitmez: çitte durup yön bekler, kendi gövdesindeyse geri kayar (beklese kuyruk çekilmez, yol açılmazdı) */
    function dayan(D, ne) {
        D.durum = 'dayan'; D.ne = ne; D.islendi = false; D.nazik = D.koruma > 0 || D.okuma > 0; D.dayan = AF;
        // sırada bekleyen dönüş varsa ve yol açıksa çocuk zaten kurtulmuştur
        if (D.sira.length && acik(D, D.sira[0])) {
            const o = yol(D, D.p);
            D.yon = D.sira.shift(); D.durum = 'yuru'; D.p = GEC;
            const y = yol(D, D.p);
            D.kay.x += o.x - y.x; D.kay.y += o.y - y.y;
            return;
        }
        if (!D.nazik) return;
        D.olaylar.push({ t: 'durt' });
        // çitte de açık tek yönü kendi gövdesi kapatıyorsa beklemek onu kurtarmaz
        if (ne === 'govde' || !YONLER.some((d) => !ayni(d, D.yon) && !ters(d, D.dugum[0].d) && acik(D, d))) gerile(D);
    }
    function varis(D) {
        const h = D.durum === 'bitis' ? komsu(D, D.dugum[0].x, D.dugum[0].y, D.yon) : hedef(D);
        D.dugum.unshift(dugum(h.x, h.y, D.yon, h.gx, h.gy));
        D.dugum.length = Math.min(D.dugum.length, D.boy + ARTIK);
        D.p = 0; D.islendi = false;
        if (D.sakin > 0) D.sakin--;
        if (h.tunel && D.B.kapali) D.okuma = Math.max(D.okuma, 0.8);     // sepetten çıkınca nerede olduğunu görsün
        if (h.tunel) D.olaylar.push({ t: 'tunel', x: h.x, y: h.y });
        if (h.kenar) D.olaylar.push({ t: 'kenar' });
        if (D.durum === 'bitis') {
            if (D.bitis.yol.length) D.yon = D.bitis.yol.shift();
            else { D.durum = 'giris'; D.giren = 0; }
            return;
        }
        if (D.sira.length) D.yon = D.sira.shift();
    }
    function carp(D) {
        D.yaprak--;
        D.olaylar.push({ t: 'carp', ne: D.ne, yaprak: D.yaprak });
        gerile(D);
    }
    function gerile(D) {
        D.geri = { t: 0, sure: GERI_SURE, bas: D.p, k: Math.max(0, Math.min(GERI_HUCRE, D.dugum.length - D.boy)) };
        D.durum = 'geri'; D.sira = [];
    }
    function geriBitti(D) {
        D.dugum.splice(0, D.geri.k);
        D.p = 0; D.islendi = false; D.geri = null; D.yon = D.dugum[0].d;
        if (D.yaprak <= 0) { D.durum = 'yandi'; D.olaylar.push({ t: 'yandi' }); return; }
        D.durum = 'bekle'; D.koruma = KORUMA; D.sakin = 0;
        D.olaylar.push({ t: 'geri' });
    }

    /* ---------------- uğur böceği ---------------- */
    const ugurYeri = (D) => { const u = D.ugur, a = u.yol[u.i], b = u.yol[u.i + u.yon] || a; return { x: a.x + (b.x - a.x) * u.p, y: a.y + (b.y - a.y) * u.p, a, b, dx: b.x - a.x, dy: b.y - a.y }; };
    const ugurVar = (D, h) => { if (!D.ugur) return false; const u = ugurYeri(D); return Math.hypot(u.x - h.x, u.y - h.y) < 0.8; };
    const ugurHiz = (D) => UGUR_HIZ * (D.ugurda ? 2.5 : 1);
    /** Kıvrık'tan uzağa yürüsün */
    function ugurKac(D) {
        const u = D.ugur, y = ugurYeri(D), b = D.dugum[0];
        u.bekle = 0;
        if ((y.x - b.x) * y.dx + (y.y - b.y) * y.dy < 0) { u.i += u.yon; u.p = 1 - u.p; u.yon = -u.yon; if (u.p > 1 - 1e-9) { u.i += u.yon; u.p = 0; } }
    }
    /** Kaçacak yeri yoksa kanatlanıp yolunun öteki ucuna konar */
    function ugurUc(D) {
        const u = D.ugur, y = ugurYeri(D), h = hedef(D) || D.dugum[0], son = u.yol.length - 1, uz = (q) => Math.abs(q.x - h.x) + Math.abs(q.y - h.y);
        const bas = uz(u.yol[0]) > uz(u.yol[son]);
        u.i = bas ? 0 : son; u.yon = bas ? 1 : -1; u.p = 0; u.bekle = 0.6;
        D.olaylar.push({ t: 'ugurUc', x: y.x, y: y.y, x2: u.yol[u.i].x, y2: u.yol[u.i].y });
    }
    function ugurla(D, e) {
        const u = D.ugur;
        if (u.bekle > 0) { u.bekle -= e; if (u.bekle < 1e-9) u.bekle = 0; return; }
        if (!u.yol[u.i + u.yon]) u.yon = -u.yon;
        u.p += ugurHiz(D) * e;
        if (u.p > 1 - 1e-9) {
            u.i += u.yon; u.p = 0;
            if (!u.yol[u.i + u.yon]) u.yon = -u.yon;
            const s = u.yol[u.i + u.yon];                         // yolunda gövde varsa bekler
            if (D.dugum.slice(0, D.boy).some((n) => n.x === s.x && n.y === s.y)) u.bekle = 0.5;
        }
    }

    /* ---------------- meyve ve soru ---------------- */
    function ye(D, i) {
        const m = D.meyveler[i], kalan = D.meyveler.filter((_, j) => j !== i);
        D.meyveler = [];
        D.olaylar.push({ t: 'ye', dogru: m.dogru, m, kalan, soru: D.soru });
        if (m.dogru) {
            D.dogru++; D.boy++; D.enUzun = Math.max(D.enUzun, D.boy);
            if (D.dogru >= D.hedefSayi) { D.sonraBitis = true; bitir(D); return; }
            D.ara = { kalan: ARA_DOGRU };
        } else {
            D.yanlis++; D.boy = Math.max(EN_AZ, D.boy - 1);
            if (D.sorucu) D.sorucu.yanlis(D.soru);
            D.ara = { kalan: ARA_YANLIS };
        }
        D.okuma = Math.max(D.okuma, D.ara.kalan + 0.3);                  // yanıta bakarken de çit yaprak götürmez
    }
    function soruSor(D) {
        if (!D.sorucu) return;
        D.soru = D.sorucu.sonraki(D.B.meyve);
        D.meyveler = yerlestir(D, D.soru);
        D.sakin = SAKIN.length; D.okuma = D.B.oku || 0;
        D.olaylar.push({ t: 'soru', soru: D.soru });
    }
    /** Baştan (gidilen yönün tersine dönmeden) yol uzaklıkları; kapali: girilemeyecek hücreler */
    function uzaklik(D, kapali) {
        const U = new Map(), b = D.dugum[0], W = D.W, Q = [[b.x, b.y, 0]];
        U.set(b.y * W + b.x, 0);
        for (let q = 0; q < Q.length; q++) {
            const [x, y, u] = Q[q];
            for (const d of YONLER) {
                if (u === 0 && ters(d, D.yon)) continue;
                const h = komsu(D, x, y, d);
                if (!h) continue;
                const k = h.y * W + h.x;
                if (U.has(k) || (kapali && kapali.has(k))) continue;
                U.set(k, u + 1); Q.push([h.x, h.y, u + 1]);
            }
        }
        return U;
    }
    function yerlestir(D, soru) {
        const { W, H } = D, dolu = new Set(D.dugum.slice(0, D.boy + ARTIK - 1).map((n) => n.y * W + n.x)), govde = new Set(D.B.kendi ? D.dugum.slice(1, D.boy).map((n) => n.y * W + n.x) : []);
        const yasak = new Set(dolu), U = uzaklik(D, govde);
        // engelin, sepetin ve uğur böceği yolunun çevresi boş kalır; meyve kenara da konmaz (karşıdan çıkan çocuk üstüne düşmesin)
        for (const k of [...D.engel, ...D.tunel.keys()]) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) yasak.add(k + a * W + b);
        if (D.ugur) for (const u of D.ugur.yol) yasak.add(u.y * W + u.x);
        // Kıvrık'ın düz giderken geçeceği hücreler boş kalır: soru okunurken meyve kendiliğinden yutulmasın (doğrusu da: öndeki meyve ipucu olmasın)
        for (const sira of [D.sira, []]) {
            let n = D.dugum[0], d = D.yon;
            for (let i = 0; i < Math.ceil(D.B.hiz * ONU_BOS) && (n = komsu(D, n.x, n.y, d)); i++) { yasak.add(n.y * W + n.x); d = sira[i] || d; }
        }
        const aday = [];
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (!yasak.has(k) && U.has(k) && U.get(k) >= 4) aday.push({ x, y, k }); }
        const secenek = soru.secenek.slice().sort((a, b) => (b === soru.y) - (a === soru.y));   // önce doğru meyve yer bulur
        let en = null;
        for (let dene = 0; dene < 60; dene++) {
            const yer = [], ara = 3;
            const S = karistir(aday, D.rng);
            for (const c of S) {
                if (yer.length >= secenek.length) break;
                if (yer.every((q) => Math.hypot(q.x - c.x, q.y - c.y) >= ara)) yer.push(c);
            }
            if (!yer.length) break;
            // doğruya, yanlış meyvelere değmeden gidilebilmeli
            const kap = new Set([...govde, ...yer.slice(1).map((q) => q.k)]), V = uzaklik(D, kap);
            const iyi = V.has(yer[0].k);
            if (iyi && (!en || yer.length > en.length)) en = yer;
            if (en && en.length >= secenek.length) break;
        }
        if (!en) {                                                    // çok sıkıştı: yalnız doğru meyve, ulaşılan en uzak hücreye
            const c = [...uzaklik(D, null)].filter(([k]) => !dolu.has(k) && !D.tunel.has(k)).sort((a, b) => b[1] - a[1])[0];
            en = [{ x: c[0] % W, y: Math.floor(c[0] / W), k: c[0] }];
        }
        const tur = karistir([0, 1, 2, 3, 4, 5, 6, 7], D.rng);
        return karistir(en.map((c, i) => ({ x: c.x, y: c.y, deger: secenek[i], dogru: secenek[i] === soru.y, tur: tur[i], no: ++D.no })), D.rng);
    }
    const karistir = (d, rng) => { d = d.slice(); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };

    /** Son doğru: piknik sepeti yakına konur, Kıvrık kendiliğinden gidip içine kıvrılır */
    function bitir(D) {
        const h = hedef(D), W = D.W, U = new Map(), ilk = h.y * W + h.x, Q = [[h.x, h.y, 0]], once = new Map();
        U.set(ilk, 0);
        for (let q = 0; q < Q.length; q++) {
            const [x, y, u] = Q[q];
            for (const d of YONLER) {
                if (u === 0 && ters(d, D.yon)) continue;
                const n = komsu(D, x, y, d);
                if (!n || n.tunel || n.kenar || U.has(n.y * W + n.x)) continue;
                const k = n.y * W + n.x;
                U.set(k, u + 1); once.set(k, [y * W + x, d]); Q.push([n.x, n.y, u + 1]);
            }
        }
        const ic = (k) => { const x = k % W, y = Math.floor(k / W); return x > 1 && y > 1 && x < W - 2 && y < D.H - 2; };
        const orta = (k) => Math.hypot(k % W - (W - 1) / 2, Math.floor(k / W) - (D.H - 1) / 2);
        const cevreBos = (k) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (D.engel.has(k + a * W + b) || D.tunel.has(k + a * W + b)) return false; return true; };
        const A = [...U.keys()].filter((k) => U.get(k) >= 3), G = A.filter((k) => ic(k) && cevreBos(k));
        const s = (G.length ? G : A.length ? A : [...U.keys()]).sort((a, b) => (Math.abs(U.get(a) - 5) + orta(a) * 0.6) - (Math.abs(U.get(b) - 5) + orta(b) * 0.6))[0];
        const yol = [];
        for (let k = s; k !== ilk; k = once.get(k)[0]) yol.unshift(once.get(k)[1]);
        D.durum = 'bitis'; D.sira = []; D.ara = null; D.sakin = 0; D.koruma = 0;
        D.bitis = { x: s % W, y: Math.floor(s / W), yol };
        D.olaylar.push({ t: 'bitis' });
    }

    /* ---------------- çizim için yol ---------------- */
    /** Baştan s kadar ileri/geri (s = p: baş; s = p - d: başın d hücre gerisi) → { x, y, dx, dy, kopuk } hücre birimi; köşeler yuvarlak.
        Kenardan geçerken konum haritanın dışına taşar (çizen, karşı kenara kopyasını da çizer). */
    function yol(D, s) {
        let i = Math.floor(-s + 0.5), n, giren, cikan;
        const son = D.dugum.length - 1;
        if (i < 0) {                                                  // başın gittiği hücre
            const h = komsu(D, D.dugum[0].x, D.dugum[0].y, D.yon), b = D.dugum[0];
            n = h || { x: b.x + D.yon.x, y: b.y + D.yon.y, gx: b.x + D.yon.x, gy: b.y + D.yon.y };
            giren = D.yon; cikan = D.durum === 'bitis' ? (D.bitis.yol[0] || D.yon) : D.sira[0] || D.yon; i = -1;
        } else {
            if (i > son) { const q = D.dugum[son]; return { x: q.gx - q.d.x * (-s - son), y: q.gy - q.d.y * (-s - son), dx: q.d.x, dy: q.d.y }; }
            n = D.dugum[i]; giren = n.d; cikan = i === 0 ? D.yon : D.dugum[i - 1].d;
        }
        const u = Math.min(1, Math.max(0, s + i + 0.5));
        if (n.gx !== n.x || n.gy !== n.y) {                           // tünel: girişte öteki sepet, çıkışta bu
            return u < 0.5 ? { x: n.gx - giren.x * (0.5 - u), y: n.gy - giren.y * (0.5 - u), dx: giren.x, dy: giren.y, delik: 0.5 - u }
                : { x: n.x + cikan.x * (u - 0.5), y: n.y + cikan.y * (u - 0.5), dx: cikan.x, dy: cikan.y, delik: u - 0.5 };
        }
        const a = 0.5 * (1 - u) * (1 - u), b = 0.5 * u * u, dx = giren.x * (1 - u) + cikan.x * u, dy = giren.y * (1 - u) + cikan.y * u, L = Math.hypot(dx, dy) || 1;
        return { x: n.x - giren.x * a + cikan.x * b, y: n.y - giren.y * a + cikan.y * b, dx: dx / L, dy: dy / L };
    }

    /** Başın görünen yeri (dönüş payı eklenmiş) */
    const bas = (D) => { const y = yol(D, D.p); return { ...y, x: y.x + D.kay.x, y: y.y + D.kay.y }; };

    /** Dik ekran: satır ile sütun yer değiştirir (konum da yön de) */
    const cevir = (v) => ({ x: v.y, y: v.x });
    const cevirBolum = (B) => ({ ...B, harita: Array.from({ length: B.harita[0].length }, (_, x) => B.harita.map((r) => r[x]).join('')) });
    const yildiz = (D) => (D.yanlis <= 1 && D.yaprak === YAPRAK ? 3 : D.yanlis <= 3 ? 2 : 1);

    kok.YilanMotor = { kur, yon, ilerle, yol, bas, hedef, komsu, acik, uzaklik, ugurYeri, cevir, cevirBolum, yildiz, YONLER, YAPRAK, EN_AZ, GEC, KORUMA };
    if (typeof module === 'object' && module.exports) module.exports = kok.YilanMotor;
})(typeof self !== 'undefined' ? self : this);
