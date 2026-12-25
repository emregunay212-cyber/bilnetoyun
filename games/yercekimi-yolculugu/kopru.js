/* Yerçekimi Yolculuğu — ESKİ Unity derlemesinin (Yapı 1) eksiklerini sayfadan kapatan köprü. Yeni derleme ("Yapı 2") gelince hiç çalışmaz, silinebilir.
   Neden: eski derleme hangi gezegenin hangi yandan geldiğini söylemez ve roket duvara dayanınca uyarı okunu ters çevirir.
   Nasıl: GameManager nesnesi bellekte ardışık altı ayar değeriyle bulunur (GameManager.cs "Çekim modeli": 3.4, 1, 0.6, 1, 5, 0.4),
   öteki alanlar ona göre sabit uzaklıktadır (Build/ değişmediği için). Doğrulanamayan tek şey bile varsa köprü kurulmaz, oyun eskisi gibi oynanır.
   Yalnız okunur; yazılan tek şey okun görünme uzaklığıdır (ters dönen ok gizlenir). */
/* global module */
"use strict";
(function (kok, kur) {
    if (typeof module === "object" && module.exports) module.exports = kur();
    else kok.YYKopru = kur();
})(typeof self !== "undefined" ? self : this, function () {
    const AYAR = [3.4, 1, 0.6, 1, 5, 0.4].map(Math.fround);
    const OK = [1.6, 7.5, 3.6].map(Math.fround);           // arrowNear, arrowHideDistance, arrowIncomingHeight
    // AYAR'ın başına göre sözcük (4 bayt) uzaklıkları
    const DURUM = 8, SEVIYE = 9, GECEN = 10, CEKIM = 11, SON = 12, LISTE = 16;

    /** Bellek görünümleri: bellek büyüyünce Unity yeni tampon açar, eskisi boşalır */
    function gorunum(modul) {
        const t = modul.HEAPU32.buffer;
        return { f: new Float32Array(t), u: new Uint32Array(t), i: new Int32Array(t) };
    }

    /** Canlı GameManager'ı bulur → kökün sözcük sırası ya da -1. Sahne dosyasının bellekteki kopyası da aynı altı değeri taşır: ondan sonraki alanlar elenir. */
    function kokBul(b) {
        const { f, u, i } = b, n = f.length - 80, bas = AYAR[0], bulunan = [];
        const adres = (s) => u[s] > 1024 && u[s] % 4 === 0 && u[s] < f.length * 4;
        for (let s = f.indexOf(bas); s >= 0 && s < n; s = f.indexOf(bas, s + 1)) {
            if (!AYAR.every((v, k) => f[s + k] === v)) continue;
            if (!adres(s + 6) || !adres(s + LISTE) || u[s + DURUM] > 5 || u[s + SEVIYE] > 5 || i[s + SON] < -1 || i[s + SON] > 8) continue;
            bulunan.push(s);
        }
        return bulunan.length === 1 ? bulunan[0] : -1;
    }

    function kur(modul) {
        let b = gorunum(modul);
        const s = kokBul(b);
        if (s < 0) return null;
        let ok = -1;
        for (let k = s + 17; k < s + 70; k++) if (OK.every((v, j) => b.f[k + j] === v)) { ok = k; break; }
        if (ok < 0) return null;
        let acik = true, kim = 0, onceki = 0, artis = 0;
        const taze = () => { if (b.u.buffer !== modul.HEAPU32.buffer) b = gorunum(modul); return b; };

        /** Ekrandaki gezegen: { no: PlanetInfo sırası, yan: -1 sol / 1 sağ, kimlik } ya da null */
        function gezegen() {
            const { f, u, i } = taze(), sinir = u.length - 16;
            const gec = (p) => p > 1024 && p % 4 === 0 && p / 4 < sinir ? p / 4 : 0;
            const liste = gec(u[s + LISTE]);
            if (!liste || u[liste + 3] < 1 || u[liste + 3] > 4) return null;
            const dizi = gec(u[liste + 2]), oge = dizi && gec(u[dizi + 4]);
            if (!oge) return null;
            const no = i[oge + 4], r = f[oge + 3], gor = gec(u[oge + 2]);
            if (no < 0 || no > 8 || !gor) return null;
            for (let k = gor + 2; k < gor + 8; k++) if (f[k] === r && Math.abs(f[k + 1]) === 1) return { no, yan: f[k + 1], kimlik: u[dizi + 4] };
            return null;
        }
        return {
            gezegen,
            /** Oyunun oku gezegenin geldiği yanı mı gösteriyor? Ok yönü = çekimin yönü (tek gezegen varken ikisi de merkezine bakar).
                Oyun oku aynı karede çizdiği için bir kare sonrası da tahmin edilir: ters ok bir kare bile görünmesin. */
            okDogru(g) {
                const c = taze().f[s + CEKIM];
                if (g.kimlik !== kim) { kim = g.kimlik; artis = 0; } else if (c !== onceki) artis = c - onceki;
                onceki = c;
                return c * g.yan >= 0 && (c + artis) * g.yan >= 0;
            },
            okGoster(goster) {
                if (goster === acik) return;
                acik = goster;
                const { f } = taze();
                f[ok + 1] = goster ? OK[1] : 0;
                f[ok + 2] = goster ? OK[2] : 1e6;
            },
            gecen: () => taze().u[s + GECEN],
            okunan: () => { const { f, u, i } = taze(); return { durum: u[s + DURUM], seviye: u[s + SEVIYE], gecen: u[s + GECEN], cekim: f[s + CEKIM], son: i[s + SON], ok: [f[ok], f[ok + 1], f[ok + 2]] }; }
        };
    }
    return { kur, kokBul, AYAR, OK };
});
