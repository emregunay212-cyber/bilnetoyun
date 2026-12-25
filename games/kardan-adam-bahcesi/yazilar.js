/* Kardan Adam Bahçesi — oyunun içindeki yazılar.
   Derlemenin Unity kaynağı bizde yok ve Build/ değişmez: metin tablosu (global-metadata.dat), oyun açılırken bellekte düzeltilir.
   Eski metin birebir bulunmazsa (yeni derleme gelmişse) o yazıya dokunulmaz, oyun kendi yazısıyla açılır.
   tests/kardan-adam-bahcesi-motor.mjs bütün eski metinlerin derlemede olduğunu ve boyun yettiğini denetler. */
/* global module */
"use strict";
(function (kok, kur) {
    if (typeof module === "object" && module.exports) module.exports = kur();
    else kok.KardanAdamYazilar = kur();
})(typeof self !== "undefined" ? self : this, function () {
    // Oyunun yazıları yalnız <color>, <size>, <b> etiketlerini tanır; boy, 1080 satırlık ekrana göredir.
    const LACI = "#0B1F4F", YESIL = "#0B4F26", TURUNCU = "#7A2E00";      // karda en az 4,5 karşıtlık
    const MOR = "#4B1470";         // tıkın işi olmayan nişan yazısı: boot.js ikisini renginden ayırır (oyunaGidecek)
    function renk(kod, metin) { return "<color=" + kod + ">" + metin + "</color>"; }
    function boy(n, metin) { return "<size=" + n + ">" + metin + "</size>"; }
    // Nişan yazısı ortalıdır ve çocuğun başına biniyordu: baştaki boşluklar onu noktanın sağına iter.
    function sag(bosluk, metin) { return " ".repeat(bosluk) + metin; }

    // [derlemedeki metin, ekranda görünecek metin]
    const ORTAK = [
        ["Kar topu yuvarla, kardan adamını kur ve süsle!", ""],          // menünün alt başlığını sayfa yazar (boot.js, #ipucu)
        ["Hazır Gülümseme", "Gülümseme"],                                // iki satıra bölünüp alttaki ipucuna biniyordu
        ["Çok güzel! Şimdi kafa için en küçük topu en üste koy!", "Çok güzel! Şimdi en üste kafasını koy!"]
    ];
    const FARE = [
        ["Kar Topları: 0/3", "Kar Topları: 0"],                          // dördüncü topta "4/3" yazıyordu
        ["Kar Topları: {0}/{1}", "Kar Topları: {0}"],
        ["WASD", "Oklar"],
        ["Yürü", "Yürü (ya da WASD)"],
        ["Topu al / koy", "Al / koy (ya da tıkla)"],
        ["Kamera: TPS (V)", "Bakış: Uzak (V)"],
        ["Kamera: FPS (V)", "Bakış: Yakın (V)"],
        ["Kamera değiştir", "Uzak / yakın bak"],
        ["Basılı tut: Kar topu yap!", sag(42, renk(LACI, "Basılı tut: Kar topu yap!"))],
        ["Yürü ki top büyüsün!", sag(36, renk(LACI, "Bırakınca top hazır!"))],
        ["E / Tık: Topu al", sag(26, renk(YESIL, "Tıkla: Topu al"))],
        ["Tıkla: Yere bırak", sag(30, renk(LACI, "Tıkla: Yere bırak"))],
        ["Tıkla: Üstüne koy!", sag(32, renk(YESIL, "Tıkla: Üstüne koy!"))],
        ["Tıkla: Sihirle küçült ve koy!", sag(36, renk(TURUNCU, "Tıkla: Küçült ve koy!"))],
        ["Bir topun üstüne bak", sag(36, renk(MOR, "Bir topun üstüne bak"))],
        ["Büyük topa yaklaş", sag(32, renk(MOR, "Büyük topa yaklaş"))],
        ["Yere bak ve SOL TIK'a basılı tutarak yürü. Kar topun büyüsün!", "Yere bak. Farenin sol düğmesini basılı tut ve yürü: topun büyüsün!"],
        ["Önce yere bak, sonra sol tıka basılı tut!", "Önce yere bak, sonra farenin sol düğmesini basılı tut!"],
        ["Harika! Bir topa bakıp E'ye bas, sonra büyük topun üstüne koy!", "Topa yaklaş ve tıkla: eline al. Sonra büyük topa tıkla: üstüne koy!"],
        ["Şimdi daha büyük bir topa bak ve üstüne koy!", "Şimdi büyük topa yaklaş ve tıkla: üstüne koy!"],
        ["Vay! Kocaman oldu! Bırakmak için tıkı bırak.", "Vay! Kocaman oldu! Parmağını fareden çek, top hazır."],
        ["WASD: Yürü   |   Fare: Bak   |   Sol Tık (basılı): Kar topu   |   E: Al / Koy   |   V: Kamera   |   Shift: Koş   |   Esc: Fareyi bırak",
            renk(LACI, boy(30, "Oklar: Yürü   |   Fare: Bak   |   Basılı tut: Kar topu   |   Tıkla: Topu al / koy"))]
    ];
    // Telefonda ekran küçük: yazılar büyür. Boş metin paneli kapatır; o ipuçlarını sayfa kendisi yazar (boot.js, #ipucu),
    // çünkü oyunun paneli çocuğun, top ölçerin ve düğmelerin üstüne biniyordu.
    const DOKUNMATIK = [
        ["Kar Topları: 0/3", boy(38, "Kar Topları: 0")],
        ["Kar Topları: {0}/{1}", boy(38, "Kar Topları: {0}")],
        ["Kar Topu Yap", boy(46, "Kar Topu Yap")],                       // üst düğmeler 0,84 kat küçük çizilir
        ["Kardan Adamı Kur", boy(46, "Üst Üste Koy")],                   // uzunu büyüyünce düğmesine sığmıyor
        ["Süsle!", boy(46, "Süsle!")],
        ["Karakterini Seç", boy(38, "Karakterini Seç")],
        ["Küçük top", boy(38, "Küçük top")], ["Orta top", boy(38, "Orta top")], ["BÜYÜK TOP!", boy(38, "BÜYÜK TOP!")],
        ["KAR TOPU düğmesine basılı tut ve yürü. Kar topun büyüsün!", ""],
        ["Harika! Bir topa yaklaşıp AL / KOY'a bas, sonra büyük topun yanına götür!", ""],
        ["Vay! Kocaman oldu! Bırakmak için tıkı bırak.", ""],
        ["Şimdi büyük topa git ve AL / KOY ile üstüne koy!", ""],
        ["Önce yere bak, sonra sol tıka basılı tut!", "Önce yere bak, sonra KAR TOPU'na bas!"],
        ["KAMERA", boy(38, "BAKIŞ")],
        ["ZIPLA", boy(38, "ZIPLA")],
        ["AL /\nKOY", boy(40, "AL /\nKOY")],
        ["KAR\nTOPU", boy(42, "KAR\nTOPU")],
        ["Kamera: TPS (V)", boy(40, "Bakış: Uzak")],
        ["Kamera: FPS (V)", boy(40, "Bakış: Yakın")],
        ["Ses: Açık", boy(40, "Ses: Açık")],
        ["Ses: Kapalı", boy(40, "Ses: Kapalı")],
        ["Geri Al (Z)", boy(40, "Geri Al")],
        ["Temizle", boy(40, "Temizle")],
        ["Yürü (sonuna it: koş)", boy(38, "Yürü")],
        ["Etrafa bak", boy(38, "Etrafa bak")],
        ["Basılı tut: Kar topu", boy(38, "Basılı tut, yürü")],
        ["Topu al / koy", boy(38, "Topu al / koy")],
        ["Kamera değiştir", boy(38, "Uzak / yakın bak")],
        ["Zıpla", boy(38, "Zıpla")],
        ["Yürü ki top büyüsün!", sag(38, renk(LACI, boy(38, "Bırakınca top hazır!")))],
        ["AL / KOY: Topu al", sag(37, renk(YESIL, boy(38, "AL / KOY: Topu al")))],
        ["AL / KOY: Yere bırak", sag(40, renk(LACI, boy(38, "AL / KOY: Yere bırak")))],
        ["AL / KOY: Üstüne koy!", sag(40, renk(YESIL, boy(38, "AL / KOY: Üstüne koy!")))],
        ["AL / KOY: Sihirle küçült ve koy!", sag(38, renk(TURUNCU, boy(38, "AL / KOY: Küçült, koy!")))],
        ["Büyük topa yaklaş", sag(38, renk(LACI, boy(38, "Büyük topa yaklaş")))],
        ["Bir topun üstüne bak", sag(34, renk(LACI, boy(38, "Bir topa yaklaş")))],
        ["Parlayan yere bak: kardan adama tıklayınca parça oraya yerleşir!", "Parlayan yere bak: kardan adama dokununca parça oraya yerleşir!"],
        ["Bir parça seç, sonra kardan adama tıklayarak yapıştır!", "Bir parça seç, sonra kardan adama dokunarak yapıştır!"],
        ["Gözler", boy(36, "Gözler")], ["Burun", boy(36, "Burun")], ["Ağız", boy(36, "Ağız")], ["Düğmeler", boy(36, "Düğmeler")],
        ["Kollar", boy(36, "Kollar")], ["Şapka", boy(36, "Şapka")], ["Atkı", boy(36, "Atkı")], ["Ekstra", boy(36, "Ekstra")]
    ];
    // Yeni metinler eskilerinden uzun: yer, hiç ekrana çıkmayan İngilizce geliştirici iletileri kısaltılarak açılır.
    const KISALAN = [
        "ICU Data not available",
        "UpdateVolumeStack must not be called before VolumeManager.instance.Initialize",
        "Max Memory Budget for Adaptive Probe Volumes has been reached",
        "Trying to load Adaptive Probe Volumes data for a scene"
    ];
    function liste(dokunmatik) { return ORTAK.concat(dokunmatik ? DOKUNMATIK : FARE); }

    // global-metadata.dat (sürüm 108): başlıkta metin dizini (yer, boy, adet) ve metin havuzu (yer, boy) var.
    // Metnin sonu, sıradaki metnin başıdır; bu yüzden havuz baştan yazılır, toplam boy aşılamaz.
    const SIHIR = 0xFAB11BAF, SURUM = 108;
    function duzelt(bayt, dokunmatik) {
        const sonuc = { bulunan: 0, eksik: [], bosluk: 0, yazildi: false };
        const b = new DataView(bayt.buffer, bayt.byteOffset, bayt.byteLength);
        if (bayt.byteLength < 28 || b.getUint32(0, true) !== SIHIR || b.getUint32(4, true) !== SURUM) return sonuc;
        const dizin = b.getUint32(8, true), adet = b.getUint32(16, true) - 1;
        const havuz = b.getUint32(20, true), sigar = b.getUint32(24, true);
        const kodla = new TextEncoder(), coz = new TextDecoder();
        const yeni = new Map(liste(dokunmatik).map(function (d) { return [d[0], kodla.encode(d[1])]; }));
        const parca = [];
        let toplam = 0;
        for (let i = 0; i < adet; i++) {
            const bas = b.getUint32(dizin + i * 4, true), son = b.getUint32(dizin + i * 4 + 4, true);
            const metin = coz.decode(bayt.subarray(havuz + bas, havuz + son));
            const kisa = KISALAN.find(function (k) { return metin.startsWith(k); });
            const p = yeni.get(metin) || (kisa ? kodla.encode(kisa) : bayt.slice(havuz + bas, havuz + son));
            if (yeni.delete(metin)) sonuc.bulunan++;
            parca.push(p);
            toplam += p.length;
        }
        sonuc.eksik = Array.from(yeni.keys());
        sonuc.bosluk = sigar - toplam;
        if (toplam > sigar) return sonuc;
        let o = 0;
        parca.forEach(function (p, i) {
            b.setUint32(dizin + i * 4, o, true);
            bayt.set(p, havuz + o);
            o += p.length;
        });
        b.setUint32(dizin + adet * 4, o, true);
        sonuc.yazildi = true;
        return sonuc;
    }
    return { liste: liste, duzelt: duzelt };
});
