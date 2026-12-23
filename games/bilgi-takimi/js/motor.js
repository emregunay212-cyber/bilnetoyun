/* ============================================
   Bilgi Takımı motoru: kurallar, DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Bölüm:  T = Motor.kur(S, no, { rnd })
           Motor.sec(T, id)     → o arkadaş öne çıkar (dinleniyorsa false)
           Motor.yanitla(T, i)  → { tip: 'dogru'|'yanlis'|'yok', kim, parca: 0-2, cift, dugum, once, bitti, ipBitti }
           Motor.ileri(T)       → sıradaki soru (null: bölüm bitti)
           Motor.gorunen(T)     → sıradaki en çok iki sorunun dersi
           Motor.yildiz(T) · Motor.puan(T)
   Kayıt:  Motor.kayit(ham) → { S, yeniUye: [id], eski } · Motor.kazan(S, STATS, T) → { yildiz, puan, uye, senlik } · Motor.siradaki(S) · Motor.acik(S, no)
           Motor.takimaAl(S, id) · Motor.takimdanCik(S, id) · Motor.oneri(S, no) → { gelen, giden } | null
   Kurallar: dersi bilen (usta) iki, bilmeyen bir parça taşır; taşıyan dinlenir (tek kişilik takım dinlenmez). Yanlışta bir ip gider, arkadaş yorulmaz;
   o soru en az iki soru sonra döner, doğru yapılana kadar. İp yokken yanlış: bölüm baştan. Süre, can, enerji yok.
   ============================================ */
/* global module, require, BTSorular, BTBolumler */
(function (kok, sorular, tablo) {
    'use strict';

    const { ARKADASLAR, BOLUMLER } = tablo, { BANKA, SOZCUKLER } = sorular;
    const YER = 3, GOR_SINIR = 120, ARA = 2;
    const kisi = (id) => ARKADASLAR.find((a) => a.id === id);

    const tam = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
    const sec1 = (rnd, dizi) => dizi[Math.floor(rnd() * dizi.length)];
    const karistir = (rnd, dizi) => {
        const a = dizi.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    };

    /* ── Matematik üretici ── */
    const obeb = (a, b) => (b ? obeb(b, a % b) : a);
    const YONELME = { 2: "'ye", 3: "'e", 4: "'e", 5: "'e", 6: "'ya", 7: "'ye", 8: "'e", 9: "'a" };          // "2'ye böl"
    const e = (n) => n + YONELME[n];

    // Yanlış şıklar: önce verilen yakın değerler, yetmezse ±2, ±3, ±5…; negatif ve yineleme yok
    function sayiSiklari(rnd, dogru, yakin) {
        const o = [dogru], ekle = (v) => { if (o.length < 4 && v >= 0 && Number.isInteger(v) && !o.includes(v)) o.push(v); };
        karistir(rnd, yakin).forEach(ekle);
        [2, -2, 3, 5, -3, 4, 6].forEach((f) => ekle(dogru + f));
        return o.map(String);
    }

    const MAT = {
        1: [
            (r) => {
                const a = tam(r, 12, 58), b = tam(r, 11, Math.min(39, 95 - a)), s = a + b;
                return [`${a} + ${b}`, sayiSiklari(r, s, [s + 1, s - 1, s + 10, s - 10]), `${a} + ${b - b % 10} = ${s - b % 10}` + (b % 10 ? `, ${s - b % 10} + ${b % 10} = ${s}` : '')];
            },
            (r) => {
                const a = tam(r, 31, 89), b = tam(r, 11, a - 12), s = a - b;
                return [`${a} − ${b}`, sayiSiklari(r, s, [s + 1, s - 1, s + 10, s - 10]), `${a} − ${b - b % 10} = ${s + b % 10}` + (b % 10 ? `, ${s + b % 10} − ${b % 10} = ${s}` : '')];
            },
            (r) => {
                const a = tam(r, 2, 5), b = tam(r, 2, 9), s = a * b;
                return [`${a} × ${b}`, sayiSiklari(r, s, [s + a, s - a, s + b, s - b, s + 1]), `${a} kere ${b}: ` + Array(a).fill(b).join(' + ') + ` = ${s}`];
            },
        ],
        2: [
            (r) => {
                const a = tam(r, 6, 9), b = tam(r, 3, 9), s = a * b;
                return [`${a} × ${b}`, sayiSiklari(r, s, [s + a, s - a, s + b, s - b, s + 1, s - 1]), `${a} × ${b - 1} = ${s - a}, ${s - a} + ${a} = ${s}`];
            },
            (r) => {
                const b = tam(r, 3, 9), s = tam(r, 3, 9), a = b * s;
                return [`${a} ÷ ${b}`, sayiSiklari(r, s, [s + 1, s - 1, s + 2, s - 2]), `${b} × ${s} = ${a}, öyleyse ${a} ÷ ${b} = ${s}`];
            },
            (r) => {
                const a = tam(r, 21, 58), b = tam(r, 12, 38), c = tam(r, 11, 29), s = a + b - c;
                return [`${a} + ${b} − ${c}`, sayiSiklari(r, s, [s + 1, s - 1, s + 10, s - 10]), `${a} + ${b} = ${a + b}, ${a + b} − ${c} = ${s}`];
            },
        ],
        3: [
            (r) => {
                const a = tam(r, 3, 9), b = tam(r, 4, 9), c = tam(r, 11, 39), s = a * b + c;
                return [`${a} × ${b} + ${c}`, sayiSiklari(r, s, [s + 1, s - 1, s + 10, s - 10, s + a, s - a]), `${a} × ${b} = ${a * b}, ${a * b} + ${c} = ${s}`];
            },
            (r) => {
                const a = tam(r, 12, 19), b = tam(r, 3, 8), s = a * b;
                return [`${a} × ${b}`, sayiSiklari(r, s, [s + b, s - b, s + 10, s - 10, s + 2]), `10 × ${b} = ${10 * b}, ${a - 10} × ${b} = ${(a - 10) * b}, toplam ${s}`];
            },
            (r) => {
                const p = tam(r, 5, 12), a = tam(r, 1, p - 3), b = tam(r, 1, p - 1 - a), s = a + b;
                return [`${a}/${p} + ${b}/${p}`, kesirSiklari(r, s, p, [[s, 2 * p], [s + 1, p], [s - 1, p], [Math.abs(a - b), p], [s + 2, p]]), `Paydalar aynı: ${a} + ${b} = ${s}, payda ${p} kalır.`];
            },
            (r) => {
                const [x, y] = sec1(r, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 6]]), k = tam(r, 2, y > 4 ? 3 : 5), a = x * k, b = y * k;
                return [`${a}/${b}`, kesirSiklari(r, x, y, [[x + 1, y], [x, y + 1], [x + 1, y + 1], [x, y + 2], [x + 1, y + 2]]), `Üstü de altı da ${e(k)} böl: ${x}/${y}`, 'sade'];
            },
        ],
    };
    // Kesir şıkları: doğruyla (ve birbirleriyle) aynı DEĞERDE şık olamaz
    function kesirSiklari(rnd, x, y, yakin) {
        const o = [[x, y]], ekle = ([a, b]) => { if (o.length < 4 && a > 0 && a < b && o.every(([c, d]) => a * d !== c * b)) o.push([a, b]); };
        karistir(rnd, yakin).forEach(ekle);
        for (let b = y + 1; o.length < 4 && b < y + 9; b++) for (let a = 1; a < b && o.length < 4; a++) if (obeb(a, b) === 1) ekle([a, b]);
        return o.map(([a, b]) => `${a}/${b}`);
    }
    function matSoru(rnd, z) {
        const [islem, o, n, tur] = sec1(rnd, MAT[z])(rnd);
        return { id: 'mat:' + (tur || '') + islem, d: 'mat', z, s: tur ? `${islem} kesrinin en sade hâli hangisidir?` : `${islem} = ?`, o, n };
    }

    /* ── İngilizce üretici ── */
    function enSoru(rnd, w, yon) {
        const [en, tr, z, grup] = w, ayni = SOZCUKLER.filter((x) => x !== w && x[2] === z && x[3] === grup), oteki = SOZCUKLER.filter((x) => x[2] === z && x[3] !== grup);
        const c = karistir(rnd, ayni).concat(karistir(rnd, oteki)).slice(0, 3);
        return yon ? { id: `en:${en}:1`, d: 'en', z, s: `“${tr}” İngilizcede nasıl söylenir?`, o: [en, ...c.map((x) => x[0])], n: `${tr} = ${en}` }
            : { id: `en:${en}:0`, d: 'en', z, s: `“${en}” Türkçede ne demektir?`, o: [tr, ...c.map((x) => x[1])], n: `${en} = ${tr}` };
    }

    /* ── Soru seçimi: bu bölümde sorulmayan, tercihen hiç görülmemiş; yoksa en eskiden görülen ── */
    function yeniSoru(T, d) {
        const r = T.rnd, ara = (T.b.dersZ && T.b.dersZ[d]) || null, z = ara ? tam(r, ara[0], ara[1]) : T.b.z[T.ok >= T.b.parca * 2 / 3 ? 1 : 0];
        let q = null;
        if (d === 'mat') {
            for (let i = 0; i < 40 && (!q || T.sorulan.has(q.id)); i++) q = matSoru(r, z);
        } else {
            const G = T.S.kamp.gorulen, kim = d === 'en' ? SOZCUKLER.filter((w) => w[2] === z).map((w) => ({ id: 'en:' + w[0], w })) : BANKA.filter((x) => x.d === d && x.z === z);
            const taze = kim.filter((x) => !T.sorulan.has(x.id)), aday = taze.length ? taze : kim, yeni = aday.filter((x) => !G.includes(x.id));
            const s = yeni.length ? sec1(r, yeni) : aday.reduce((x, y) => (G.indexOf(y.id) < G.indexOf(x.id) ? y : x));
            T.sorulan.add(s.id);
            T.S.kamp.gorulen = G.filter((x) => x !== s.id).concat(s.id).slice(-GOR_SINIR);
            q = s.w ? enSoru(r, s.w, r() < 0.5) : s;
        }
        T.sorulan.add(q.id);
        return q;
    }

    // Ders torbası: orana uyar, aynı ders üst üste en çok iki kez gelir
    function dersCek(T) {
        if (!T.torba.length) T.torba = karistir(T.rnd, T.b.dersler);
        const s = T.dersIz.slice(-2);
        let i = T.torba.findIndex((d) => !(s.length === 2 && s[0] === d && s[1] === d));
        if (i < 0) i = 0;
        const d = T.torba.splice(i, 1)[0];
        T.dersIz.push(d);
        return d;
    }
    const doldur = (T) => { while (T.kuyruk.length < ARA + 1) T.kuyruk.push({ d: dersCek(T), q: null }); };

    /* ── Takım ── */
    function uygun(T) {
        const h = T.takim.filter((id) => T.din[id] === 0);
        if (h.length) return h;
        const az = Math.min(...T.takim.map((id) => T.din[id]));
        return T.takim.filter((id) => T.din[id] === az);
    }
    function oneCikar(T) {                                   // sıradaki dinlenmiş kişi
        const u = uygun(T), n = T.takim.length, bas = T.takim.indexOf(T.son);
        for (let k = 1; k <= n; k++) { const id = T.takim[(bas + k) % n]; if (u.includes(id)) return id; }
        return u[0];
    }
    const usta = (id, d) => { const k = kisi(id); return k.ders === d || k.ders === 'mix'; };
    function sec(T, id) {
        if (T.durum !== 'soru' || !T.takim.includes(id) || !uygun(T).includes(id)) return false;
        T.onde = id;
        return true;
    }
    function takimKur(T, takim) {
        T.takim = takim.slice(0, YER);
        T.din = {};
        T.takim.forEach((id) => { T.din[id] = 0; });
        T.son = T.takim[T.takim.length - 1];
        T.onde = oneCikar(T);
    }

    /* ── Bölüm ── */
    function ileri(T) {
        if (T.durum === 'bitti' || T.durum === 'ip') return null;
        if (T.ok >= T.b.parca) {                             // parçalar tamam: yalnız yanlış yapılanlar kaldı ("son kontrol")
            T.kuyruk = T.kuyruk.filter((k) => k.q);
            T.kontrol = true;
            if (!T.kuyruk.length) { T.durum = 'bitti'; return null; }
        } else doldur(T);
        const k = T.kuyruk.shift(), q = k.q || yeniSoru(T, k.d);
        if (T.ok < T.b.parca) doldur(T);
        T.soruNo++;
        const yer = karistir(T.rnd, [0, 1, 2, 3]);
        T.soru = { id: q.id, d: q.d, z: q.z, s: q.s, n: q.n, ham: q, tekrar: !!k.q, siklar: yer.map((i) => q.o[i]), dogru: yer.indexOf(0) };
        T.durum = 'soru';
        T.onde = oneCikar(T);
        return T.soru;
    }
    function kur(S, no, ayar) {
        const T = {
            S, b: BOLUMLER[no - 1], rnd: (ayar && ayar.rnd) || Math.random, takim: [], din: {}, son: null, onde: null,
            ok: 0, yanlis: 0, dogruSay: 0, cift: 0, ip: BOLUMLER[no - 1].ip, soruNo: 0, soru: null, durum: 'soru', kontrol: false,
            kuyruk: [], torba: [], dersIz: [], sorulan: new Set(), yanlislar: [], kazanildi: false,
        };
        takimKur(T, takimHazirla(S));
        ileri(T);
        return T;
    }
    function gorunen(T) {
        const kalan = Math.max(0, T.b.parca - T.ok), don = T.kuyruk.filter((k) => k.q).length, bu = T.durum === 'soru' ? (T.kontrol ? 0 : 1) : 0;
        return T.kuyruk.slice(0, Math.min(2, Math.max(0, kalan - bu) + don)).map((k) => k.d);
    }
    function yanitla(T, i) {
        const q = T.soru, kim = T.onde, once = T.ok;
        if (T.durum !== 'soru' || !(i >= 0 && i < 4)) return { tip: 'yok' };
        const y = { tip: 'dogru', kim, once, parca: 0, cift: false, dugum: false, bitti: false, ipBitti: false };
        T.takim.forEach((id) => { T.din[id] = Math.max(0, T.din[id] - 1); });
        if (i === q.dogru) {
            T.dogruSay++;
            if (T.kontrol) y.dugum = true;
            else {
                const n = usta(kim, q.d) ? 2 : 1;
                y.parca = Math.min(n, T.b.parca - T.ok);
                y.cift = n === 2;
                if (y.cift) T.cift++;
                T.ok += y.parca;
            }
            if (T.takim.length > 1) T.din[kim] = kisi(kim).din;
            T.son = kim;
            y.bitti = T.ok >= T.b.parca && !T.kuyruk.some((k) => k.q);
            T.durum = y.bitti ? 'bitti' : 'gecis';
            return y;
        }
        y.tip = 'yanlis';
        T.yanlis++;
        if (!T.yanlislar.some((x) => x.id === q.id)) T.yanlislar.push(q.ham);
        if (T.ip === 0) { T.durum = 'ip'; y.ipBitti = true; return y; }
        T.ip--;
        if (!T.kontrol) doldur(T);
        T.kuyruk.splice(Math.min(ARA, T.kuyruk.length), 0, { d: q.d, q: q.ham });
        T.durum = 'gecis';
        return y;
    }
    const yildiz = (T) => (T.yanlis <= (T.b.no === 10 ? 2 : 1) ? 3 : T.yanlis <= (T.b.no === 10 ? 4 : 2) ? 2 : 1);
    const puan = (T) => 150 + T.cift * 10 + T.ip * 10 + (yildiz(T) === 3 ? 50 : 0);

    /* ── Kayıt ── */
    const dizi = (v) => (Array.isArray(v) ? v : []), sayi = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
    function kayit(ham) {
        const S = ham && typeof ham === 'object' && !Array.isArray(ham) ? Object.assign({}, ham) : {};
        S.xp = sayi(S.xp); S.score = sayi(S.score); S.questsDone = sayi(S.questsDone);
        S.chars = [...new Set(dizi(S.chars).filter((id) => kisi(id)))];
        if (!S.chars.includes('asli')) S.chars.unshift('asli');
        const k = S.kamp && typeof S.kamp === 'object' ? S.kamp : null, yeniUye = [], eski = !k && (S.chars.length > 1 || S.questsDone > 0);
        if (!k) {                                            // eski oyun her 5 görevde bir üye borçluydu; "Devam"a basmadan çıkan alamıyordu
            const hak = Math.min(ARKADASLAR.length, 1 + Math.floor(S.questsDone / 5));
            ARKADASLAR.forEach((a) => { if (S.chars.length < hak && !S.chars.includes(a.id)) { S.chars.push(a.id); yeniUye.push(a.id); } });
        }
        const yildiz_ = {};
        BOLUMLER.forEach((b) => { const v = k && k.yildiz && k.yildiz[b.no]; if (v >= 1 && v <= 3) yildiz_[b.no] = Math.floor(v); });
        S.kamp = Object.assign({}, k, { yildiz: yildiz_, takim: dizi(k && k.takim).filter((id, i, a) => S.chars.includes(id) && a.indexOf(id) === i).slice(0, YER), gorulen: dizi(k && k.gorulen).filter((x) => typeof x === 'string').slice(-GOR_SINIR), senlik: !!(k && k.senlik) });
        takimHazirla(S);
        return { S, yeniUye, eski };
    }
    function takimHazirla(S) {                               // boş yere kazanılmış ilk arkadaş oturur
        const t = S.kamp.takim;
        ARKADASLAR.forEach((a) => { if (t.length < YER && S.chars.includes(a.id) && !t.includes(a.id) && !(S.kamp.disari || []).includes(a.id)) t.push(a.id); });
        if (!t.length) t.push(S.chars[0]);
        return t;
    }
    function takimaAl(S, id) {
        const t = S.kamp.takim;
        if (!S.chars.includes(id) || t.includes(id) || t.length >= YER) return false;
        t.push(id);
        S.kamp.disari = (S.kamp.disari || []).filter((x) => x !== id);
        return true;
    }
    function takimdanCik(S, id) {
        const t = S.kamp.takim;
        if (!t.includes(id) || t.length <= 1) return false;
        t.splice(t.indexOf(id), 1);
        S.kamp.disari = (S.kamp.disari || []).filter((x) => x !== id).concat(id);
        return true;
    }
    // Yapının bir dersini takımda kimse bilmiyorsa: kamptaki usta ile yerini bırakacak kişi
    function oneri(S, no) {
        const D = BOLUMLER[no - 1].dersler, t = S.kamp.takim, eksik = [...new Set(D)].find((d) => !t.some((id) => usta(id, d)));
        if (!eksik) return null;
        const gelen = ARKADASLAR.find((a) => S.chars.includes(a.id) && !t.includes(a.id) && a.ders === eksik) || ARKADASLAR.find((a) => S.chars.includes(a.id) && !t.includes(a.id) && a.ders === 'mix');
        if (!gelen) return null;
        const giden = t.length < YER ? null : t.find((id) => !D.some((d) => usta(id, d))) || null;
        return t.length < YER || giden ? { gelen: gelen.id, giden, ders: eksik } : null;
    }
    const acik = (S, no) => no === 1 || !!S.kamp.yildiz[no - 1] || !!S.kamp.yildiz[no];
    const siradaki = (S) => { const b = BOLUMLER.find((x) => !S.kamp.yildiz[x.no]); return b ? b.no : 0; };

    function kazan(S, STATS, T) {                            // bölüm bittiği ANDA bir kez çağrılır
        if (T.durum !== 'bitti' || T.kazanildi) return null;
        T.kazanildi = true;
        const no = T.b.no, ilk = !S.kamp.yildiz[no], y = yildiz(T), p = puan(T);
        S.kamp.yildiz[no] = Math.max(y, S.kamp.yildiz[no] || 0);
        S.xp += 40; S.score += p; S.questsDone++;
        STATS.quests = sayi(STATS.quests) + 1; STATS.correct = sayi(STATS.correct) + T.dogruSay; STATS.wrong = sayi(STATS.wrong) + T.yanlis; STATS.seasonsCompleted = sayi(STATS.seasonsCompleted);
        let uye = null, senlik = false;
        if (ilk && T.b.odul) {
            const a = !S.chars.includes(T.b.odul) ? kisi(T.b.odul) : ARKADASLAR.find((x) => !S.chars.includes(x.id));
            if (a) { uye = a.id; S.chars.push(uye); takimHazirla(S); }
        }
        if (!S.kamp.senlik && BOLUMLER.every((b) => S.kamp.yildiz[b.no])) { S.kamp.senlik = senlik = true; STATS.seasonsCompleted++; }
        return { yildiz: y, puan: p, uye, senlik, ilk };
    }

    const M = { YER, kur, sec, yanitla, ileri, gorunen, uygun, usta, yildiz, puan, kisi, kayit, kazan, acik, siradaki, takimaAl, takimdanCik, takimKur, takimHazirla, oneri, matSoru, enSoru };
    if (typeof module !== 'undefined' && module.exports) module.exports = M;
    kok.BTMotor = M;
})(typeof window !== 'undefined' ? window : globalThis,
    typeof BTSorular !== 'undefined' ? BTSorular : require('./sorular.js'),
    typeof BTBolumler !== 'undefined' ? BTBolumler : require('./bolumler.js'));
