/* Yerçekimi Yolculuğu — sayfa katmanının kuralları (DOM yok; tests/yercekimi-yolculugu-motor.mjs dener).
   Yön: bütün parmaklar ve tuşlar birlikte izlenir, en son basan kazanır. Kayıt, oyunun konsol satırları ve gezegen bilgileri burada. */
/* global module */
"use strict";
(function (kok, kur) {
    if (typeof module === "object" && module.exports) module.exports = kur();
    else kok.YYKural = kur();
})(typeof self !== "undefined" ? self : this, function () {
    const SEVIYE = 6;
    const KAYIT = "yercekimi_ilerleme";
    const DURAN = 1500;      // bu kadar basılı duran parmak, yenisi basınca "duran parmak" sayılır (tableti tutan başparmak)
    const YENI_YER = 40;     // duran parmak bu kadar kayarsa yeniden oynuyor demektir
    const TUTMA = 900;       // seviye açılırken zaten basılı olan yön bu kadar sonra uçuşu başlatır

    // Sıra ve metinler Unity projesindeki PlanetInfo.cs ile aynıdır
    const GEZEGENLER = [
        { ad: "Merkür", resim: "merkur", bilgi: ["Güneş'e en yakın gezegen.", "Gündüz çok sıcak, gece çok soğuk."] },
        { ad: "Venüs", resim: "venus", bilgi: ["En sıcak gezegen.", "Kalın, sarı bulutlarla kaplı."] },
        { ad: "Dünya", resim: "dunya", bilgi: ["Bizim evimiz!", "Suyu ve canlıları olan gezegen."] },
        { ad: "Ay", resim: "ay", bilgi: ["Dünya'nın uydusu.", "Astronotlar Ay'da yürüdü."] },
        { ad: "Mars", resim: "mars", bilgi: ["Kızıl gezegen.", "Toprağı pas renginde, kırmızı."] },
        { ad: "Jüpiter", resim: "jupiter", bilgi: ["En büyük gezegen.", "İçine bin tane Dünya sığar."] },
        { ad: "Satürn", resim: "saturn", bilgi: ["Kocaman halkaları var.", "Halkaları buz ve taş parçaları."] },
        { ad: "Uranüs", resim: "uranus", bilgi: ["Yan yatmış gibi döner.", "Çok soğuk bir buz devi."] },
        { ad: "Neptün", resim: "neptun", bilgi: ["Güneş'e en uzak gezegen.", "En hızlı rüzgârlar burada eser."] }
    ];
    const gezegen = (ad) => GEZEGENLER.find((g) => g.ad === ad) || null;
    const soz = (g) => "Bu " + g.ad + ". " + g.bilgi.join(" ");

    /** Oyunun konsol satırı → olay. Unity bu satırları kendisi yazar (GameManager.cs, Debug.Log). */
    function olayCoz(satir) {
        const s = String(satir).split("\n")[0], i = s.indexOf("[Yerçekimi] ");
        if (i < 0) return null;
        const m = s.slice(i + 12);
        let e;
        if ((e = /^Seviye (\d+) hazır(?:: (\d+) gezegen)?/.exec(m))) return { tur: "hazir", seviye: +e[1], sayi: +e[2] || 0 };
        if ((e = /^Seviye (\d+) kazanıldı/.exec(m))) return { tur: "kazandi", seviye: +e[1] };
        if ((e = /^Çarpma: (\S+)/.exec(m))) return { tur: "carpma", gezegen: e[1] };
        if ((e = /^Geçti: (\S+)/.exec(m))) return { tur: "gecti", gezegen: e[1] };
        if ((e = /^Geldi: (\S+)/.exec(m))) return { tur: "geldi", gezegen: e[1] };
        if ((e = /^Yapı (\d+)/.exec(m))) return { tur: "yapi", no: +e[1] };
        return null;
    }

    /** Yön hakemi. Zaman (t) dışarıdan verilir, ms. */
    function Yon() {
        const k = new Map();       // kimlik → { yon, sira, bas, x, parmak, duran, tutulan }
        let sira = 0, hazirT = 0;
        return {
            bas(id, yon, t, x) {
                if (k.has(id)) return;
                const parmak = typeof x === "number";
                k.forEach((a) => { if (a.parmak && t - a.bas > DURAN) a.duran = true; });
                k.set(id, { yon, sira: ++sira, bas: t, x, parmak, duran: false, tutulan: false });
            },
            tasi(id, yon, x) {
                const a = k.get(id);
                if (!a) return;
                a.yon = yon;
                if (a.duran && Math.abs(x - a.x) > YENI_YER) { a.duran = a.tutulan = false; a.sira = ++sira; a.x = x; }
            },
            birak(id) { k.delete(id); },
            /** Çarpma ve mola: şu an basılı olan her şey kalkana kadar yok sayılır */
            birakilsin() { k.forEach((a) => { a.duran = true; a.x = NaN; }); },   // NaN: kaysa da yeniden sayılmaz
            /** Seviye açıldı: önceden basılı olan yön hemen değil, TUTMA kadar sonra sayılır */
            hazir(t) { hazirT = t; k.forEach((a) => { a.tutulan = true; }); },
            simdi(t) {
                let en = null;
                k.forEach((a) => { if (!a.duran && a.yon && (!a.tutulan || t - hazirT >= TUTMA) && (!en || a.sira > en.sira)) en = a; });
                return en ? en.yon : 0;
            },
            bosalt() { k.clear(); },
            sayi: () => k.size
        };
    }

    /** Dokunulan yer hangi yön: üstteki gösterge şeridi hiçbir yön değildir (y < 0: dönmüş ekranda tuvalin üstündeki boşluk) */
    const yerYon = (x, y, w, h) => (y >= 0 && y < h * 0.2 ? 0 : x < w / 2 ? -1 : 1);

    /** Üst göstergedeki simgelerin adları: eski derlemede sıra sabittir (Güneş'ten uzaklaşarak), her gezegen bir kez */
    const siradakiler = (sayi) => GEZEGENLER.slice(0, Math.min(GEZEGENLER.length, sayi));

    /** Kayıt: { acik: ulaşılan en ileri seviye, son: kaldığı seviye, bitti, sessiz } */
    function kayitOku(metin) {
        let v = null;
        try { v = JSON.parse(metin || "null"); } catch (e) { /* bozuk kayıt: baştan */ }
        const sv = (n) => Math.min(SEVIYE, Math.max(1, Math.round(Number(n)) || 1));
        const acik = sv(v && v.acik);
        return { acik, son: Math.min(acik, sv(v && v.son)), bitti: !!(v && v.bitti), sessiz: !!(v && v.sessiz) };
    }
    function kazandi(k, seviye) {
        const y = Object.assign({}, k);
        if (seviye >= SEVIYE) { y.acik = SEVIYE; y.bitti = true; y.son = 1; }
        else { y.acik = Math.max(k.acik, seviye + 1); y.son = seviye + 1; }
        return y;
    }

    /** Oyunun hoparlör simgesinin tuvaldeki yeri, üst göstergenin altı ve gösterge ölçeği (CSS px): GameManager.UiScale + OnGUI ile aynı hesap */
    function hoparlor(w, h, dpr) {
        const dikey = w < h * 1.1, ui = Math.min(1.6, Math.max(0.3, (dikey ? w / 560 : h / 720) * dpr)) / dpr;
        return dikey ? { x: w - 47 * ui, y: 60 * ui, alt: 110 * ui, ui } : { x: w - 52 * ui, y: 54 * ui, alt: 96 * ui, ui };
    }

    /** Oranı koruyarak kutuya sığdır (ekran dönünce uçuş aynı alanda sürer) */
    function sigdir(w, h, oran) {
        const g = Math.min(w, h * oran);
        return { w: Math.round(g), h: Math.round(g / oran) };
    }

    return { SEVIYE, KAYIT, TUTMA, GEZEGENLER, gezegen, soz, olayCoz, Yon, yerYon, siradakiler, kayitOku, kazandi, hoparlor, sigdir };
});
