/* ============================================
   Labirent Dünyası — kurallar (SAF: DOM / zaman / rastgele yok; Node'da require edilince globalThis.LabirentDunyasiKurallar olur)
   --------------------------------------------
   Harita karakterleri (her satır aynı uzunlukta, dış çerçeve kapalı):
     #  duvar (temanın duvar modeli)        .  zemin          S  başlangıç       F  çıkış bayrağı
     *  yıldız (isteğe bağlı, 3 tane)       ~  su (geçilmez, alçak: karşısı görünür)
     =  köprü (suyun üstünden geçilir)      _  buz (üstüne basan engele çarpana dek kayar)
     o  kaya (geçilmez süs engeli)          a  anahtar        A  kapı (anahtarla açılır, açık kalır)
     m  meyve (hepsi toplanmadan çıkış açılmaz)
     1 2  ışınlanma halkaları (her rakam tam iki kez; birine basan ötekinden çıkar)
   Oyun sürekli hareketle oynanır ama buz, kapı ve ışınlanma kare kare aynı kuralla işler:
   çözücü (coz) bu kuralları kare düzeyinde dener → testler her labirentte çıkışın, üç yıldızın
   ve "her durumdan çıkışa dönülebildiğinin" (kilitlenme yok) kanıtını buradan alır; oyunun
   İpucu düğmesi de aynı aramayı kullanır (yolBul).
   ============================================ */
(function (kok) {
    'use strict';

    const YONLER = [[-1, 0], [1, 0], [0, -1], [0, 1]];   // kuzey, güney, batı, doğu (satır, sütun)
    const GECILMEZ = new Set(['#', '~', 'o']);
    const ISIK = new Set(['1', '2']);

    /** Haritayı okur: boyut, başlangıç, çıkış, eşyalar, ışınlanma eşleri. */
    function oku(harita) {
        const sat = harita.length, sut = harita[0].length;
        const k = { sat, sut, harita, S: null, F: null, yildizlar: [], meyveler: [], anahtar: null, kapi: null, esler: new Map() };
        const isiklar = {};
        for (let r = 0; r < sat; r++) {
            if (harita[r].length !== sut) throw new Error('Satır uzunluğu farklı: ' + r);
            for (let c = 0; c < sut; c++) {
                const ch = harita[r][c];
                const i = r * sut + c;
                if (ch === 'S') k.S = i;
                else if (ch === 'F') k.F = i;
                else if (ch === '*') k.yildizlar.push(i);
                else if (ch === 'm') k.meyveler.push(i);
                else if (ch === 'a') k.anahtar = i;
                else if (ch === 'A') k.kapi = i;
                else if (ISIK.has(ch)) (isiklar[ch] = isiklar[ch] || []).push(i);
            }
        }
        Object.values(isiklar).forEach((l) => { if (l.length === 2) { k.esler.set(l[0], l[1]); k.esler.set(l[1], l[0]); } });
        k.isiklar = isiklar;
        return k;
    }

    function kar(k, i) { return k.harita[(i / k.sut) | 0][i % k.sut]; }

    /** Durum: { i (kare), an (anahtar var), ka (kapı açık), me (toplanan meyve maskesi) } */
    function anahtarOf(d) { return d.i + '|' + (d.an ? 1 : 0) + (d.ka ? 1 : 0) + '|' + d.me; }

    function topla(k, d, i) {
        const ch = kar(k, i);
        if (ch === 'a') d.an = true;
        else if (ch === 'm') d.me |= (1 << k.meyveler.indexOf(i));
    }

    /** i karesine girilebilir mi? (kapı: açıksa ya da anahtar varsa) */
    function girilir(k, d, i) {
        const ch = kar(k, i);
        if (GECILMEZ.has(ch)) return false;
        if (ch === 'A') return d.ka || d.an;
        return true;
    }

    /**
     * d durumundan y yönüne bir hamle. Geçilen kareler (kayma dahil) `iz`e yazılır.
     * Dönen: yeni durum ya da null (duvar). Meyveler tamken bayrağa girilirse hamle orada biter
     * (oyun da orada biter): bayrağın ardındaki bir yıldıza bayrağın üstünden geçilerek gidilemez.
     */
    function hamle(k, d, y, iz) {
        const [dr, dc] = YONLER[y];
        let r = (d.i / k.sut) | 0, c = d.i % k.sut;
        const n = { i: d.i, an: d.an, ka: d.ka, me: d.me };
        let nr = r + dr, nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= k.sat || nc >= k.sut) return null;
        let ni = nr * k.sut + nc;
        if (!girilir(k, n, ni)) return null;
        if (kar(k, ni) === 'A') n.ka = true;
        n.i = ni; topla(k, n, ni); if (iz) iz.push(ni);
        if (hedefte(k, n)) return n;
        // Buz: üstündeyken bir sonraki kare girilebilir olduğu sürece kay
        while (kar(k, n.i) === '_') {
            r = (n.i / k.sut) | 0; c = n.i % k.sut;
            nr = r + dr; nc = c + dc;
            if (nr < 0 || nc < 0 || nr >= k.sat || nc >= k.sut) break;
            ni = nr * k.sut + nc;
            const ch = kar(k, ni);
            if (GECILMEZ.has(ch) || (ch === 'A' && !n.ka)) break;   // kayarken kapı açılmaz
            n.i = ni; topla(k, n, ni); if (iz) iz.push(ni);
            if (hedefte(k, n)) return n;
        }
        // Işınlanma halkası: eşinin üstünde çık
        if (k.esler.has(n.i)) { n.i = k.esler.get(n.i); if (iz) iz.push(n.i); }
        return n;
    }

    function hedefte(k, d) {
        return d.i === k.F && d.me === (1 << k.meyveler.length) - 1;
    }

    /**
     * Tam çözüm: başlangıçtan erişilen tüm durumlar, çıkışa dönebilen durumlar,
     * kilitlenme (erişilip de çıkışa dönemeyen durum) ve en kısa çözüm uzunluğu.
     */
    function coz(harita) {
        const k = oku(harita);
        const bas = { i: k.S, an: false, ka: false, me: 0 };
        const durumlar = new Map([[anahtarOf(bas), bas]]);
        const kenar = new Map();          // anahtar → [hedef anahtarlar]
        const geri = new Map();           // hedef anahtar → [kaynak anahtarlar]
        const mesafe = new Map([[anahtarOf(bas), 0]]);
        const kuyruk = [bas];
        const gezilen = new Set();        // geçilen (kayılan dahil) kareler
        gezilen.add(k.S);
        while (kuyruk.length) {
            const d = kuyruk.shift();
            const ka = anahtarOf(d);
            const liste = [];
            if (hedefte(k, d)) { kenar.set(ka, liste); continue; }   // bayrak: oyun biter
            for (let y = 0; y < 4; y++) {
                const iz = [];
                const n = hamle(k, d, y, iz);
                if (!n) continue;
                iz.forEach((i) => gezilen.add(i));
                const na = anahtarOf(n);
                liste.push(na);
                if (!geri.has(na)) geri.set(na, []);
                geri.get(na).push(ka);
                if (!durumlar.has(na)) {
                    durumlar.set(na, n);
                    mesafe.set(na, mesafe.get(ka) + 1);
                    kuyruk.push(n);
                }
            }
            kenar.set(ka, liste);
        }
        // Geriye doğru: çıkışa ulaşabilen durumlar
        const donebilir = new Set();
        const gk = [];
        durumlar.forEach((d, a) => { if (hedefte(k, d)) { donebilir.add(a); gk.push(a); } });
        while (gk.length) {
            const a = gk.pop();
            (geri.get(a) || []).forEach((b) => { if (!donebilir.has(b)) { donebilir.add(b); gk.push(b); } });
        }
        let enKisa = Infinity;
        durumlar.forEach((d, a) => { if (hedefte(k, d)) enKisa = Math.min(enKisa, mesafe.get(a)); });
        const kilitli = [];
        durumlar.forEach((d, a) => { if (!donebilir.has(a)) kilitli.push(d); });
        // Yıldız: geçilebilen bir karede ve o durumdan çıkışa dönülebiliyor mu?
        const yildizlar = k.yildizlar.map((i) => gezilen.has(i));
        return {
            k, cozulur: Number.isFinite(enKisa), enKisa, durumSayisi: durumlar.size,
            kilitli, yildizlar, gezilen,
        };
    }

    /**
     * İpucu: d durumundan hedefe (meyveler eksikse önce en yakın meyveye, sonra bayrağa)
     * giden en kısa yolun geçtiği kareler (kayma ve ışınlanma dahil, sırayla).
     */
    function yolBul(harita, d) {
        const k = typeof harita.sut === 'number' ? harita : oku(harita);
        const bas = { i: d.i, an: !!d.an, ka: !!d.ka, me: d.me | 0 };
        const tamam = (1 << k.meyveler.length) - 1;
        const hedefMi = (n) => (bas.me !== tamam ? n.me !== bas.me : hedefte(k, n));
        const once = new Map([[anahtarOf(bas), null]]);
        const kuyruk = [bas];
        while (kuyruk.length) {
            const s = kuyruk.shift();
            if (hedefMi(s)) {
                const yol = [];
                let a = anahtarOf(s);
                while (once.get(a)) { const o = once.get(a); yol.unshift(...o.iz); a = o.onceki; }
                return yol;
            }
            for (let y = 0; y < 4; y++) {
                const iz = [];
                const n = hamle(k, s, y, iz);
                if (!n) continue;
                const na = anahtarOf(n);
                if (once.has(na)) continue;
                once.set(na, { onceki: anahtarOf(s), iz });
                kuyruk.push(n);
            }
        }
        return [];
    }

    const api = { YONLER, GECILMEZ, oku, kar, hamle, girilir, hedefte, coz, yolBul };
    kok.LabirentDunyasiKurallar = api;
})(typeof window !== 'undefined' ? window : globalThis);
