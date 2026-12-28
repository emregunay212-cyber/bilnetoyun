/* ============================================
   Günlük Kelime motoru — "Dere Kenarı Gazetesi" (DOM yok; denetim: node tests/gunluk-kelime-motor.mjs)
   --------------------------------------------
   Manşette bir sözcük eksiktir; çocuk altı kâğıtta bulur. Her yanlış baskı (ya da İpucu kolu) bir kâğıt gider ve sıradaki ipucunu açar.
     const o = GunlukMotor.kur({ banka, isaretle, gecerliMi, simdi, yaz(anahtar, metin), gonder(puanKaydi) });
     o.yukle(saveMetni, statsMetni);
     o.bas('tr', 'DENİZ') → { tur }      kisa · bilinmiyor · unlusuz · ayni · kilitli (kâğıt gitmez) | yanlis · dogru · bilemedi | izBasildi
                                         yanlis: `ilk` = çocuğun ilk kez gördüğü işaretler [[durum, harf], …] (bir kez döner)
     o.ipucuAc('tr') · o.ipuclari('tr') · o.gunBak() · o.raf() · o.hatirla() · o.hatirYanit(i)
     const z = GunlukMotor.dizgi(acikHarfler, sozcukMu);   yuvalardaki harfler: z.harf(h) · z.sil() · z.sec(k) · z.yuvalar() · z.oku()
   Sonuç (puan, seri, arşiv) son basışın içinde BİR kez yazılır; ekran ne yaparsa yapsın yitmez, ikilenmez.

   Kayıt (eski sürüm açınca da bozulmaz)
     gunlukkelime_save   { day, tr:{ rows:[{guess,marks:[g|y|x]} | {guess:'',marks:[],ip:1}], done, win, w, iz }, en:{…} }
     gunlukkelime_stats  { plays, wins, streak, lastWinDay, best, dist[6], arsiv:{ tr:{ '2026-12-25':[sözcük, baskı (0: bilemedi), sonradan, basıldığı gün (gazetenin gününden başkaysa)] }, en }, hatir,
                           isaret:['yerinde', …] (anlatılmış işaretler) }
   ============================================ */
/* global module */
(function (kok, kur) { if (typeof module === 'object' && module.exports) module.exports = kur(); else kok.GunlukMotor = kur(); })(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const KAGIT = 6, GERI = 14, DILLER = ['tr', 'en'];
    const BOY = { tr: 5, en: 4 }, SAYI = { tr: 180, en: 120 }, TOHUM = { tr: 20261, en: 40127 };
    // Her giden kâğıdın açtığı ipucu
    const ADIM = { tr: ['ipucu', 'ilk', 'anlam', 'harf', 'harf'], en: ['ipucu', 'ilk', 'anlam', 'harf', null] };
    const UNLU = { tr: 'AEIİOÖUÜ', en: 'AEIOUY' };
    const KOD = { yerinde: 'g', baska: 'y', yok: 'x' }, COZ = { g: 'yerinde', y: 'baska', x: 'yok' };
    const SIFIR = Date.UTC(2026, 0, 1), GUN_MS = 86400000;
    const SAVE = 'gunlukkelime_save', STATS = 'gunlukkelime_stats';

    /* ---- gün: yerel takvim ---- */
    const gunNo = (ms) => { const d = new Date(ms); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - SIFIR) / GUN_MS); };
    const gunTarih = (no) => { const d = new Date(SIFIR + no * GUN_MS); return { yil: d.getUTCFullYear(), ay: d.getUTCMonth() + 1, gun: d.getUTCDate(), hafta: d.getUTCDay() }; };
    const gunAdi = (no) => { const t = gunTarih(no); return `${t.yil}-${t.ay}-${t.gun}`; };
    const gunOku = (ad) => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(ad || ''); return m ? Math.round((Date.UTC(+m[1], m[2] - 1, +m[3]) - SIFIR) / GUN_MS) : null; };

    /* ---- sabit karışım: herkese aynı gün aynı sözcük ---- */
    function zar(t) { return () => { t = (t + 0x6D2B79F5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
    function karisik(n, tohum) { const a = Array.from({ length: n }, (_, i) => i), r = zar(tohum); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

    const buyut = (s, dil) => (dil === 'tr' ? String(s).toLocaleUpperCase('tr') : String(s).toUpperCase().replace(/İ/g, 'I'));
    const puan = (baski) => (KAGIT + 1 - baski) * 50;
    const muhur = (baski) => (baski < 1 ? 0 : baski <= 3 ? 3 : baski <= 5 ? 2 : 1);

    /** Cümleyi eksik sözcüğün iki yanına böler; sözcük geçmiyorsa null */
    function bol(cumle, sozcuk, dil) {
        const h = /[\p{L}\p{M}]/u, C = [...(cumle || '')], S = [...sozcuk], es = (a, b) => buyut(a, dil) === buyut(b, dil);
        for (let i = 0; i + S.length <= C.length; i++) if (S.every((x, k) => es(C[i + k], x)) && !(i && h.test(C[i - 1])) && !(C[i + S.length] && h.test(C[i + S.length]))) return [C.slice(0, i).join(''), C.slice(i + S.length).join('')];
        return null;
    }

    /* ---- dizgi çubuğu ---- */
    /** Açık harfi kimi çocuk yeniden yazar, kimi atlayıp yalnız eksikleri yazar. İkisine de uyan bütün dizilişler denenir (`bas` yuvasından başlar, sondan başa döner):
        gerçek bir sözcüğü tamamlayan seçilir, yoksa ilki: yazılan harf açık harfle aynıysa onun üstüne oturur (`atla(k)` doğruysa önce boş yuvaya). Hiçbiri sığmıyorsa null. */
    function yerlestir(T, acik, bas, sozcukMu, atla = () => false) {
        const L = acik.length, Y = [], yer = (p) => (bas + p) % L;
        (function git(i, p, c) {
            if (i === T.length) { Y.push(c); return; }
            if (p >= L) return;
            const k = yer(p), gec = () => { if (acik[k]) git(i, p + 1, c); }, once = atla(k);
            if (once) gec();
            if (!acik[k] || acik[k] === T[i]) git(i + 1, p + 1, c.map((h, n) => (n === k ? T[i] : h)));
            if (!once) gec();
        })(0, 0, acik.map(() => ''));
        const dolu = (c) => c.map((h, k) => h || acik[k]);
        return Y.find((c) => dolu(c).every(Boolean) && sozcukMu(dolu(c).join(''))) || Y[0] || null;
    }
    /** Yuvaların durumu. acikAl() → yuva yuva açık harfler ('' boş). Harf akışla dizilir; yuvaya dokunan çocuk için dizilmişler yerinde sabitlenir,
        akış o yuvadan sürer; harf çıkardıysa çıkardıklarının en soldakinden. Boş yerlere sığmayan yazı başka bir sözcüktür: açık harflerin üstüne baştan dizilir. */
    function dizgi(acikAl, sozcukMu = () => false) {
        let T = [], sabit = [], bas = 0, secili = false, cikan = [], fazla = '';      // cikan[k]: çocuk bu yuvadan harf çıkardı; fazla: sayılmayan son basış
        const elle = () => secili || sabit.some(Boolean);
        const dene = (ustune) => yerlestir(T, acikAl().map((h, k) => sabit[k] || (ustune && cikan[k] ? '' : h)), bas, sozcukMu, (k) => elle() && !!(sabit[k] || !cikan[k]));
        const akis = () => dene(false) || dene(true);           // önce boş yuvalara; sığmazsa çıkardığı harfin altından görünen açık harfin üstüne
        const yuvalar = () => { const c = akis(), A = acikAl(); return A.map((_, k) => (c ? c[k] || sabit[k] : T[k]) || ''); };
        const gorunen = () => { const A = acikAl(); return yuvalar().map((h, k) => h || A[k]); };
        const temizle = () => { T = []; sabit = []; bas = 0; secili = false; cikan = []; fazla = ''; };
        const cikar = (k) => { sabit = yuvalar(); if (sabit[k]) cikan[k] = true; sabit[k] = ''; T = []; fazla = ''; };
        const soldaki = () => cikan.findIndex((x, n) => x && !sabit[n]);            // çocuğun boşalttığı yuvaların en soldakisi
        const z = {
            yuvalar, temizle,
            oku: () => gorunen().join(''),
            dolu: () => yuvalar().some(Boolean),
            tam: () => gorunen().every(Boolean),
            /** Sıradaki harfin oturacağı yuva; yer kalmadıysa -1 */
            siradaki() {
                const Y = yuvalar(), A = acikAl(), L = A.length, ustune = !dene(false);
                if (!akis()) return T.length < L ? T.length : -1;
                for (let p = 0; p < L; p++) { const k = (bas + p) % L; if (!Y[k] && (!A[k] || (ustune && cikan[k]))) return k; }
                return secili && !T.length ? bas : -1;
            },
            /** Harf alınmadıysa false. Sözcük tamamken son harfe bir kez daha basmak yeni harf değildir; başka sözcüğün çift harfiyse arkasından gelen harfle birlikte dizilir (SE açıkken ROOM). */
            harf(h) {
                const L = acikAl().length, once = T, cift = [...T, fazla, h], bankada = (X) => X.length === L && sozcukMu(X.join(''));
                if (T.length >= L) return false;
                if (h === T[T.length - 1] && z.tam() && akis() && (sozcukMu(z.oku()) || !bankada([...T, h]))) { fazla = h; return false; }
                T = [...T, h];
                if (fazla && !elle() && cift.length <= L && (!akis() || bankada(cift))) T = cift;
                fazla = '';
                if (elle() && !akis()) { T = once; return false; }
                return true;
            },
            /** Son yazılanı siler; akışta harf kalmadıysa en sağdakini. Yazı, boşaltılanların en soldakinden sürer: yuvaya dokunup Sil'e de basan çocuğun harfi dokunduğu yere gider */
            sil() {
                fazla = '';
                if (T.length) { T.pop(); if (!T.length && !sabit.some(Boolean)) temizle(); return true; }
                const c = yuvalar(); let k = c.length - 1;
                while (k >= 0 && !c[k]) k--;
                if (k < 0) { temizle(); return false; }
                cikar(k); secili = true; bas = soldaki(); if (!sabit.some(Boolean)) temizle();
                return true;
            },
            /** Yuvaya dokunuldu. Boşsa sıradaki harf oraya oturur. Doluysa harfi çıkar; art arda çıkarılanlar hangi sırayla çıkarılırsa çıkarılsın soldan sağa yeniden dizilir. Açık harfe dokunmak bir şey yapmaz. */
            sec(k) {
                const c = yuvalar();
                if (!c[k] && (acikAl()[k] || k === z.siradaki())) return '';
                cikar(k); secili = true;
                bas = c[k] ? soldaki() : k;
                return c[k] ? 'cikti' : 'secildi';
            },
            /** Yazarken k. harf açıldı (once: açılmadan önceki yuvalar): akış yeniden dizilir; dizilemiyorsa harfler yerinde kalır, açılanın üstündeki uymayan harf çekilir; çocuğun boşalttığı yuvalar unutulmaz. Hepsi açıldıysa çubuk boşalır */
            ac(k, once) { const h = acikAl()[k]; if (h && !elle() && akis()) return; const C = cikan; temizle(); if (h) { cikan = C; sabit = once.map((x, n) => (n === k && x !== h ? '' : x || '')); } },
        };
        return z;
    }

    function kur({ banka, isaretle, gecerliMi = () => null, simdi = () => Date.now(), yaz = () => {}, gonder = () => {} }) {
        const depo = {};                                       // dil → { liste, sira, bul }
        const hedefi = (s, dil) => buyut(s.duz || s.s, dil);
        function bankaDil(dil) {
            if (depo[dil]) return depo[dil];
            const hepsi = banka.liste({ dil, harf: BOY[dil] }) || [], liste = hepsi.slice(0, SAYI[dil]);
            return (depo[dil] = { hepsi, liste, sira: karisik(liste.length, TOHUM[dil]), bul: new Map(hepsi.map((s) => [hedefi(s, dil), s])) });
        }
        const satirBul = (dil, w) => bankaDil(dil).bul.get(w) || null;
        const ciplak = (w) => ({ s: w, duz: w, konu: '', ipucu: '', anlam: '', cumle: '', tr: '', cumleTr: '' });
        function gununSozcugu(dil, gun) { const b = bankaDil(dil), n = b.liste.length; return b.liste[b.sira[((gun % n) + n) % n]]; }

        const tahta = (dil, gun, satir, ek) => Object.assign({ dil, gun, satir, hedef: hedefi(satir, dil), rows: [], bitti: false, kazandi: false, iz: false, sonradan: false }, ek);
        const bos = (dil, gun) => tahta(dil, gun, gununSozcugu(dil, gun));
        const IST = () => ({ plays: 0, wins: 0, streak: 0, lastWinDay: '', best: 0, dist: [0, 0, 0, 0, 0, 0], arsiv: { tr: {}, en: {} } });
        let T = {}, ist = IST();
        const bugun = () => gunNo(simdi());

        /* ---------------- kayıt ---------------- */
        const coz = (m) => { try { const o = JSON.parse(m); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } };
        const satirSag = (r) => r && typeof r.guess === 'string' && Array.isArray(r.marks) && (r.ip || r.guess.length === r.marks.length);

        function yukle(saveMetni, statsMetni) {
            const S = coz(saveMetni) || {}, gun = bugun(), ad = gunAdi(gun);
            ist = Object.assign(IST(), coz(statsMetni) || {});
            if (!Array.isArray(ist.dist) || ist.dist.length !== KAGIT) ist.dist = IST().dist;
            const a = ist.arsiv && typeof ist.arsiv === 'object' ? ist.arsiv : {};
            ist.arsiv = { ...a, tr: a.tr || {}, en: a.en || {} };
            let degisti = false;
            for (const dil of DILLER) {
                const b = S.day === ad && S[dil] ? S[dil] : null, rows = (b && Array.isArray(b.rows) ? b.rows : []).filter(satirSag).slice(0, KAGIT);
                let t = bos(dil, gun);
                if (b && typeof b.w === 'string' && b.w.length === BOY[dil]) t = tahta(dil, gun, satirBul(dil, b.w) || ciplak(b.w), { rows, bitti: !!b.done, kazandi: !!(b.done && b.win), iz: !!(b.done && !b.win && b.iz) });
                else if (b && b.done && b.win && rows.length) {      // eski sürümde kazanılmış: sözcük son satırdadır; kilitli kalır, rafa puansız girer
                    const w = rows[rows.length - 1].guess;
                    t = tahta(dil, gun, satirBul(dil, w) || ciplak(w), { rows, bitti: true, kazandi: true });
                    if (!ist.arsiv[dil][ad]) { ist.arsiv[dil][ad] = [w, rows.length, 0]; degisti = true; }
                }
                const k = ist.arsiv[dil][ad];                       // rafta bugünün sayfası var ama tahta sıfırlanmış: ikinci kez oynanmaz
                if (k && !t.bitti) t = tahta(dil, gun, satirBul(dil, k[0]) || ciplak(k[0]), { rows: k[1] ? Array.from({ length: k[1] }, () => ({ guess: '', marks: [], ip: 1 })) : [], bitti: true, kazandi: k[1] > 0 });
                T[dil] = t;
            }
            if (degisti) yazIst();
            yazTahta();
        }
        function yazTahta() {
            const G = Math.max(T.tr.gun, T.en.gun), S = { day: gunAdi(G) };
            for (const dil of DILLER) { const t = T[dil]; S[dil] = t.gun === G ? { rows: t.rows, done: t.bitti, win: t.kazandi, w: t.hedef, ...(t.iz ? { iz: 1 } : {}) } : { rows: [], done: false, win: false }; }
            yaz(SAVE, JSON.stringify(S));
        }
        const yazIst = () => yaz(STATS, JSON.stringify(ist));

        /** Öteki sekmede ilerlemiş olabilir: aynı günün daha dolu tahtası ve raf kaydı alınır */
        function tazele(saveMetni, statsMetni) {
            const S = coz(saveMetni), I = coz(statsMetni);
            if (!S || !I) return false;
            const ileri = DILLER.some((d) => S[d] && S.day === gunAdi(T[d].gun) && Array.isArray(S[d].rows) && (S[d].rows.length > T[d].rows.length || (S[d].done && !T[d].bitti)));
            if (ileri || (I.plays || 0) > ist.plays) { yukle(saveMetni, statsMetni); return true; }
            return false;
        }

        /* ---------------- ipuçları ---------------- */
        /** Giden her kâğıdın açtığı ve şimdiye dek bilinen harfler */
        function acilanlar(t) {
            const H = [...t.hedef], L = H.length, n = t.rows.length, bilinen = H.map(() => false), verilen = H.map(() => false), s = t.satir;
            const varMi = (ne) => (ne === 'ipucu' ? !!s.ipucu : !!(t.dil === 'tr' ? s.anlam : s.tr));
            const siradaki = () => bilinen.indexOf(false);
            const acilan = [];                                      // k. kâğıdın açtığı: 'ipucu' | 'anlam' | harfin yeri | null
            const ac = (ne) => { if ((ne === 'ipucu' || ne === 'anlam') && varMi(ne)) return ne; if (!ne) return null; const y = ne === 'ilk' && !bilinen[0] ? 0 : siradaki(); if (y < 0) return null; bilinen[y] = verilen[y] = true; return y; };
            for (let k = 0; k < n; k++) { t.rows[k].marks.forEach((m, i) => { if (m === 'g' && i < L) bilinen[i] = true; }); acilan.push(k < KAGIT - 1 ? ac(ADIM[t.dil][k]) : null); }
            return { harfler: H.map((h, i) => (t.iz || bilinen[i] ? h : '')), verilen, acilan, varMi, siradaki };
        }
        function ipuclari(t) {
            const { harfler, verilen, acilan, varMi, siradaki } = acilanlar(t), n = t.rows.length, s = t.satir;
            const yeni = !t.bitti && n < KAGIT - 1 ? ADIM[t.dil][n] : null;
            const acikMi = (ne) => acilan.includes(ne);
            return {
                konu: s.konu || '', cumle: bol(s.cumle, s.s, t.dil), ipucu: acikMi('ipucu') ? s.ipucu : '',
                anlam: acikMi('anlam') ? (t.dil === 'tr' ? s.anlam : s.tr) : '', cumleTr: acikMi('anlam') && t.dil === 'en' ? s.cumleTr || '' : '',
                harfler, verilen, acilan,
                kolAcik: !!yeni && ((['ipucu', 'anlam'].includes(yeni) && varMi(yeni)) || siradaki() >= 0),
            };
        }

        /* ---------------- basmak ---------------- */
        const kagit = (t) => KAGIT - t.rows.length;
        function sonuclan(t, kazandi) {
            const ad = gunAdi(t.gun), raf = ist.arsiv[t.dil], onceki = raf[ad], baski = t.rows.length, gun = bugun();
            t.bitti = true; t.kazandi = kazandi; t.iz = !kazandi;
            const p = kazandi && !t.sonradan && !onceki ? puan(baski) : 0;
            if (!onceki) {
                raf[ad] = [t.hedef, kazandi ? baski : 0, t.sonradan ? 1 : 0, ...(gun === t.gun ? [] : [gunAdi(gun)])];
                if (!t.sonradan) {
                    ist.plays++;
                    if (kazandi) {
                        ist.wins++; ist.dist[baski - 1]++;
                        const son = gunOku(ist.lastWinDay);
                        if (son === null || son < t.gun) { ist.streak = son === t.gun - 1 ? ist.streak + 1 : 1; ist.lastWinDay = ad; }
                        if (p > ist.best) ist.best = p;
                    }
                }
                yazIst();
            }
            if (p > 0) gonder({ gameId: 'gunluk-kelime', score: p, tier: 1, stats: { tries: baski, mode: t.dil, word: t.hedef } });
            return p;
        }
        const kaydet = (t) => { if (!t.sonradan) yazTahta(); };
        /** Her işaret ilk çıktığında bir kez anlatılır; "yok" sona kalır ve sözcükte hiç geçmeyen bir harfle gösterilir (çift yazılan harfin fazlası da "yok"tur) */
        function ilkIsaretler(t, yazi, isaret) {
            const H = [...yazi], bilinen = Array.isArray(ist.isaret) ? ist.isaret : [];
            const yer = (d) => isaret.findIndex((x, i) => x === d && (d !== 'yok' || !t.hedef.includes(H[i]))), yeni = (d) => !bilinen.includes(d) && yer(d) >= 0;
            const y = ['yerinde', 'baska'].filter(yeni);
            if (!y.length && yeni('yok')) y.push('yok');
            if (y.length) { ist.isaret = [...bilinen, ...y]; yazIst(); }
            return y.map((d) => [d, H[yer(d)]]);
        }

        /** t: tahta ya da 'tr' | 'en' (bugünün tahtası) */
        const tahtaAl = (t) => (typeof t === 'string' ? T[t] : t);
        /** Dizgi çubuğu için. Bütün harfler açıksa (iz) sözcüğün tümü yeniden dizilir: boş yuvayla BAS'a basan bedava kazanmasın */
        const acikHarfler = (hangi) => { const H = acilanlar(tahtaAl(hangi)).harfler; return H.every(Boolean) ? H.map(() => '') : H; };
        const sozcukMu = (hangi, w) => { const t = tahtaAl(hangi); return !!satirBul(t.dil, w) || (t.dil === 'tr' && gecerliMi(w) === true); };
        function bas(hangi, yazi) {
            const t = tahtaAl(hangi), L = BOY[t.dil];
            if (t.bitti && !t.iz) return { tur: 'kilitli' };
            if ([...yazi].length < L) return { tur: 'kisa', eksik: L - [...yazi].length };
            if (t.iz) { if (yazi !== t.hedef) return { tur: 'izYanlis' }; t.iz = false; kaydet(t); return { tur: 'izBasildi' }; }
            if (yazi !== t.hedef) {
                if (![...yazi].some((h) => UNLU[t.dil].includes(h))) return { tur: 'unlusuz' };
                if (t.rows.some((r) => r.guess === yazi)) return { tur: 'ayni' };
                if (t.dil === 'tr' && !satirBul('tr', yazi) && gecerliMi(yazi) === false) return { tur: 'bilinmiyor' };
            }
            const isaret = isaretle(yazi, t.hedef);
            t.rows.push({ guess: yazi, marks: isaret.map((d) => KOD[d]) });
            const baski = t.rows.length, dogru = yazi === t.hedef;
            if (dogru || baski >= KAGIT) { const p = sonuclan(t, dogru); kaydet(t); return { tur: dogru ? 'dogru' : 'bilemedi', isaret, baski, puan: p, muhur: dogru ? muhur(baski) : 0 }; }
            kaydet(t);
            return { tur: 'yanlis', isaret, baski, kalan: kagit(t), acilan: ipuclari(t).acilan[baski - 1], ilk: ilkIsaretler(t, yazi, isaret) };
        }
        function ipucuAc(hangi) {
            const t = tahtaAl(hangi);
            if (t.bitti || !ipuclari(t).kolAcik) return { tur: 'kapali' };
            t.rows.push({ guess: '', marks: [], ip: 1 });
            kaydet(t);
            return { tur: 'acildi', acilan: ipuclari(t).acilan[t.rows.length - 1], kalan: kagit(t) };
        }

        /* ---------------- gün dönümü ---------------- */
        const surer = (t) => t.rows.length > 0 && !t.bitti;
        const yeniGunVar = (dil) => T[dil].gun !== bugun() && !surer(T[dil]);
        /** Günü geçmiş, yarım kalmamış tahtaların yerine yeni gazete koyar; yarım tahta kendi günüyle sürer. Değişen dilleri döner. */
        function gunBak(yalniz) {
            const d = DILLER.filter((dil) => (!yalniz || yalniz === dil) && yeniGunVar(dil));
            if (d.length) { d.forEach((dil) => { const g = bugun(), k = ist.arsiv[dil][gunAdi(g)]; T[dil] = k ? tahta(dil, g, satirBul(dil, k[0]) || ciplak(k[0]), { bitti: true, kazandi: k[1] > 0 }) : bos(dil, g); }); yazTahta(); }
            return d;
        }
        const seri = () => { const son = gunOku(ist.lastWinDay); return son !== null && bugun() - son <= 1 ? ist.streak : 0; };

        /* ---------------- raf ve Hatırla köşesi ---------------- */
        function sayfa(dil, gun) {
            const k = ist.arsiv[dil][gunAdi(gun)];
            return k ? { dil, gun, sozcuk: k[0], baski: k[1], sonradan: !!k[2], basildi: gunOku(k[3]) ?? gun, muhur: k[2] ? 0 : muhur(k[1]), satir: satirBul(dil, k[0]) || ciplak(k[0]) } : null;
        }
        function raf() {                                            // eskiden yeniye; aynı günde Türkçe önce
            const o = [];
            for (const dil of DILLER) for (const ad of Object.keys(ist.arsiv[dil])) { const g = gunOku(ad), k = ist.arsiv[dil][ad]; if (g !== null && Array.isArray(k) && typeof k[0] === 'string') o.push(sayfa(dil, g)); }
            return o.sort((a, b) => a.gun - b.gun || (a.dil === 'tr' ? -1 : 1));
        }
        /** Son 14 günün basılmamış sayfaları; puansız ve serisiz oynanır */
        const eksikler = (dil) => { const g = bugun(), o = []; for (let i = 1; i <= GERI; i++) if (!ist.arsiv[dil][gunAdi(g - i)]) o.push(g - i); return o; };
        const eskiTahta = (dil, gun) => (eksikler(dil).includes(gun) ? Object.assign(bos(dil, gun), { sonradan: true }) : null);

        const anlami = (s, dil) => (dil === 'tr' ? s.anlam || s.ipucu : s.tr) || '';
        /** Günde bir soru: en az iki gün önce BASILAN bir sözcüğün anlamı (eski sayıyı bugün basan çocuğa ekrandaki sayfası sorulmaz). Soru yoksa null; yanıtlanmışsa { yapildi } */
        function hatirla() {
            const g = bugun(), h = ist.hatir || {};
            if (h.gun === gunAdi(g)) return { yapildi: true };
            const aday = raf().filter((x) => g - x.basildi >= 2 && anlami(x.satir, x.dil));
            if (!aday.length) return null;
            const r = zar(g * 7919 + 13), x = aday[Math.floor(r() * aday.length)], dogru = anlami(x.satir, x.dil), S = [dogru];
            const oteki = bankaDil(x.dil).hepsi.filter((s) => hedefi(s, x.dil) !== x.sozcuk && s.konu !== x.satir.konu && anlami(s, x.dil));
            for (let i = 0; i < 200 && S.length < 3 && oteki.length; i++) { const a = anlami(oteki[Math.floor(r() * oteki.length)], x.dil); if (!S.includes(a)) S.push(a); }
            if (S.length < 3) return null;
            const sira = karisik(3, g * 31 + 5), secenek = sira.map((i) => S[i]);
            return { dil: x.dil, gun: x.gun, sozcuk: x.satir.s, secenek, dogru: secenek.indexOf(dogru) };
        }
        function hatirYanit(i) {
            const s = hatirla();
            if (!s || s.yapildi) return null;
            const e = ist.hatir || {}, dogru = i === s.dogru;
            ist.hatir = { gun: gunAdi(bugun()), sorulan: (e.sorulan || 0) + 1, dogru: (e.dogru || 0) + (dogru ? 1 : 0) };
            yazIst();
            return { dogru, soru: s };
        }

        return { yukle, tazele, bas, ipucuAc, ipuclari: (h) => ipuclari(tahtaAl(h)), acikHarfler, sozcukMu, kagit: (h) => kagit(tahtaAl(h)), tahta: tahtaAl, gunBak, yeniGunVar, seri, sayfa, raf, eksikler, eskiTahta, hatirla, hatirYanit, gununSozcugu, bugun, istatistik: () => ist, bankaDil };
    }

    return { KAGIT, GERI, BOY, SAYI, ADIM, UNLU, COZ, SAVE, STATS, gunNo, gunAdi, gunOku, gunTarih, karisik, bol, buyut, puan, muhur, yerlestir, dizgi, kur };
});
