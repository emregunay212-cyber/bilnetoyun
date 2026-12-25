/* Yerçekimi Yolculuğu — sayfa katmanının kuralları ve Unity derlemesiyle anlaşması (tarayıcı gerekmez).
   Çalıştır: node tests/yercekimi-yolculugu-motor.mjs
   1) Yön hakemi: duran parmak kilitlemez, son basan kazanır, çarpma/mola sonrası basılı kalan parmak sayılmaz.
   2) Kayıt, konsol satırları, gezegen bilgileri, hoparlör yeri, oran koruma.
   3) Eski derlemenin köprüsü (kopru.js): doğru nesneyi bulur, ters oku yakalar, şüphede kurulmaz.
   4) Derlemenin içinde sayfa katmanının dayandığı kancalar gerçekten var mı (Build/ elle düzenlenmez, yeniden derlenince bozulmasın). */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const iste = createRequire(import.meta.url);
const K = iste('../games/yercekimi-yolculugu/kural.js'), Kopru = iste('../games/yercekimi-yolculugu/kopru.js');
const yol = (y) => fileURLToPath(new URL('../' + y, import.meta.url));
let kotu = 0, sayi = 0;
function esit(gelen, beklenen, ad) {
    sayi += 1;
    const a = JSON.stringify(gelen), b = JSON.stringify(beklenen);
    if (a !== b) { kotu += 1; console.error(`HATA ${ad}\n   gelen    ${a}\n   beklenen ${b}`); }
}

// ── 1) Yön ──
{
    const y = K.Yon();
    y.bas('p1', 1, 0, 700);
    esit(y.simdi(10), 1, 'tek parmak sağ');
    y.bas('p2', -1, 200, 100);
    esit(y.simdi(210), -1, 'iki parmak: son basan kazanır');
    y.birak('p2');
    esit(y.simdi(300), 1, 'ikinci kalkınca ilk parmak sürer (kısa süredir basılı)');
    y.birak('p1');
    esit(y.simdi(310), 0, 'hepsi kalkınca dümdüz');
}
{   // tableti tutan başparmak: ekranda durur, öteki parmak oynar
    const y = K.Yon();
    y.bas('duran', 1, 0, 700);
    y.bas('oynayan', -1, 3000, 100);
    esit(y.simdi(3010), -1, 'duran parmak varken sol çalışır');
    y.birak('oynayan');
    esit(y.simdi(3100), 0, 'oynayan kalkınca duran parmak roketi sürüklemez');
    y.tasi('duran', 1, 715);
    esit(y.simdi(3200), 0, 'duran parmağın titremesi sayılmaz');
    y.tasi('duran', 1, 760);
    esit(y.simdi(3300), 1, 'duran parmak gerçekten kayarsa yeniden oynar');
}
{   // üst gösterge şeridindeki parmak başlatmayı engellemez
    const y = K.Yon();
    y.bas('ust', K.yerYon(400, 20, 800, 450), 0, 400);
    esit(y.simdi(1), 0, 'şeritteki parmak yön değildir');
    y.bas('alt', K.yerYon(700, 400, 800, 450), 5, 700);
    esit(y.simdi(6), 1, 'şeritte parmak varken aşağıdaki parmak çalışır');
}
{   // çarpma anında basılı olan yön, bırakılana kadar yok
    const y = K.Yon();
    y.bas('ArrowRight', 1, 0);
    y.bas('p1', -1, 10, 100);
    y.birakilsin();
    esit(y.simdi(20), 0, 'çarpınca basılı olanlar silinir');
    y.tasi('p1', -1, 400);
    esit(y.simdi(30), 0, 'kayan eski parmak da sayılmaz');
    y.bas('ArrowRight', 1, 40);
    esit(y.simdi(50), 0, 'bırakılmadan yinelenen tuş sayılmaz');
    y.birak('ArrowRight');
    y.bas('ArrowRight', 1, 60);
    esit(y.simdi(61), 1, 'bırakıp yeniden basınca sayılır');
}
{   // seviye açılırken basılı olan yön uçuşu hemen başlatmaz
    const y = K.Yon();
    y.bas('p1', 1, 0, 700);
    y.hazir(100);
    esit(y.simdi(100 + K.TUTMA - 1), 0, 'yeni seviyede basılı duran yön hemen sayılmaz');
    esit(y.simdi(100 + K.TUTMA), 1, 'ama tutmayı sürdüren çocuk uçar');
    y.bas('p2', -1, 200, 100);
    esit(y.simdi(201), -1, 'yeni basış beklemez');
    y.bosalt();
    esit([y.simdi(300), y.sayi()], [0, 0], 'odak gidince hiçbir şey basılı kalmaz');
}

// ── 2) Kayıt, satırlar, bilgiler ──
esit(K.kayitOku(null), { acik: 1, son: 1, bitti: false, sessiz: false }, 'kayıt yok');
esit(K.kayitOku('{bozuk'), { acik: 1, son: 1, bitti: false, sessiz: false }, 'bozuk kayıt');
esit(K.kayitOku('{"acik":99,"son":-3,"sessiz":1}'), { acik: 6, son: 1, bitti: false, sessiz: true }, 'sınır dışı kayıt');
esit(K.kayitOku('{"acik":2,"son":5}').son, 2, 'kaldığı seviye açılandan ileri olamaz');
esit(K.kayitOku('{"acik":"üç","son":null}'), { acik: 1, son: 1, bitti: false, sessiz: false }, 'sayı olmayan kayıt');
{
    let k = K.kayitOku(null);
    for (let s = 1; s <= 5; s++) { k = K.kazandi(k, s); esit([k.acik, k.son, k.bitti], [s + 1, s + 1, false], `seviye ${s} kazanılınca`); }
    esit(K.kazandi(k, 2), { acik: 6, son: 3, bitti: false, sessiz: false }, 'eski seviyeyi oynamak ilerlemeyi geri almaz');
    k = K.kazandi(k, 6);
    esit([k.acik, k.son, k.bitti], [6, 1, true], 'son seviye: bitti, sonraki açılış baştan ama hepsi açık');
    esit(K.kazandi(k, 1).bitti, true, 'bitti işareti silinmez');
}
const satirlar = [
    ['[Yerçekimi] Seviye 3 hazır: 7 gezegen\nUnityEngine.Debug:Log', { tur: 'hazir', seviye: 3, sayi: 7 }],
    ['[Yerçekimi] Seviye 2 hazır', { tur: 'hazir', seviye: 2, sayi: 0 }],
    ['[Yerçekimi] Seviye 6 kazanıldı', { tur: 'kazandi', seviye: 6 }],
    ['[Yerçekimi] Çarpma: Jüpiter', { tur: 'carpma', gezegen: 'Jüpiter' }],
    ['[Yerçekimi] Geçti: Ay', { tur: 'gecti', gezegen: 'Ay' }],
    ['[Yerçekimi] Geldi: Satürn', { tur: 'geldi', gezegen: 'Satürn' }],
    ['[Yerçekimi] Yapı 2', { tur: 'yapi', no: 2 }],
    ['[Yerçekimi] Sesli bilgi: Bu Ay.', null],
    ['Seviye 3 hazır', null],
    ['[UnityMemory] Configuration Parameters', null],
];
for (const [s, o] of satirlar) esit(K.olayCoz(s), o, 'satır: ' + s.split('\n')[0]);

esit(K.GEZEGENLER.map((g) => g.ad).join(' '), 'Merkür Venüs Dünya Ay Mars Jüpiter Satürn Uranüs Neptün', 'dokuz gök cismi');
for (const g of K.GEZEGENLER) {
    esit(existsSync(yol(`assets/images/oyun/yercekimi-yolculugu/${g.resim}.webp`)), true, g.ad + ' resmi var');
    esit(K.gezegen(g.ad), g, g.ad + ' adıyla bulunur');
    esit(g.bilgi.length, 2, g.ad + ' iki kısa bilgi');
    for (const b of g.bilgi) esit(b.length <= 34 && /[.!]$/.test(b), true, 'kısa cümle: ' + b);
    esit(K.soz(g).startsWith(`Bu ${g.ad}. `), true, g.ad + ' okunacak söz adla başlar');
}
esit(K.gezegen('Plüton'), null, 'bilinmeyen gezegen');
esit([3, 5, 13, 0].map((n) => K.siradakiler(n).map((g) => g.ad).join(' ')), ['Merkür Venüs Dünya', 'Merkür Venüs Dünya Ay Mars', K.GEZEGENLER.map((g) => g.ad).join(' '), ''], 'göstergedeki simgelerin adları, her gezegen bir kez');
esit([K.yerYon(100, -40, 390, 180), K.yerYon(300, -40, 390, 180), K.yerYon(300, 10, 390, 180), K.yerYon(300, 400, 390, 180)], [-1, 1, 0, 1], 'dönmüş ekranda tuvalin üstü ve altı da yön verir');

for (const [w, h, d] of [[1366, 768, 1], [844, 390, 2], [390, 700, 2], [360, 560, 2], [768, 900, 2]]) {
    const s = K.hoparlor(w, h, d);
    esit(s.x > w * 0.5 && s.x < w && s.y > 0 && s.y < s.alt && s.alt < h * 0.25, true, `hoparlör üst şeritte ${w}x${h}@${d}`);
    esit([s.ui > 0.4 && s.ui <= 1.6 / d, Math.round(s.alt / s.ui)], [true, w < h ? 110 : 96], `gösterge ölçeği ${w}x${h}@${d}`);
}
for (const [w, h, o] of [[390, 844, 2.16], [844, 390, 0.46], [1000, 500, 2]]) {
    const s = K.sigdir(w, h, o);
    esit(s.w <= w && s.h <= h && Math.abs(s.w / s.h - o) < 0.02 && (s.w === w || s.h >= h - 1), true, `oran korunur ${w}x${h} (${o}) → ${s.w}x${s.h}`);
}

// ── 3) Köprü: Unity belleğinin küçük bir taklidi ──
function bellek() {
    const u = new Uint32Array(8192), f = new Float32Array(u.buffer), i = new Int32Array(u.buffer), GM = 600;
    f.set([3.4, 1, 0.6, 1, 5, 0.4], 300);                       // sahne dosyasının kopyası: arkasında 6 seviye, 3 gezegen, 5.2 sn…
    u[306] = 6; u[307] = 3; f[308] = 5.2; f[309] = 43.8;
    f.set([3.4, 1, 0.6, 1, 5, 0.4], GM);
    u.set([8000, 8040, 0, 0, 0], GM + 6);
    i.set([-1, -1], GM + 12);
    u[GM + 16] = 1000 * 4;
    f.set([1.6, 7.5, 3.6], GM + 40);
    u[1002] = 1100 * 4;
    const m = { HEAPU32: u };
    return { m, u, f, i, GM, ek: (no, yan, cekim, gecen) => { u[1003] = 1; u[1104] = 1200 * 4; u[1202] = 1300 * 4; f[1203] = 0.9; i[1204] = no; f[1305] = 0.9; f[1306] = yan; f[GM + 11] = cekim; u[GM + 10] = gecen; u[GM + 8] = 1; } };
}
{
    const b = bellek(), k = Kopru.kur(b.m);
    esit(Kopru.kokBul({ f: b.f, u: b.u, i: b.i }), b.GM, 'canlı nesne bulunur, dosya kopyası elenir');
    esit(k.gezegen(), null, 'gezegen yokken');
    b.ek(4, 1, 12, 2);
    const g = k.gezegen();
    esit([K.GEZEGENLER[g.no].ad, g.yan, k.gecen()], ['Mars', 1, 2], 'gelen gezegen ve yanı');
    esit(k.okDogru(g), true, 'roket gezegenin içeri yanında: ok doğru');
    b.f[b.GM + 11] = -9;
    esit(k.okDogru(g), false, 'roket duvarla gezegenin arasında: ok ters döner');
    for (const [cekim, dogru, ne] of [[8, true, 'geri döndü'], [7, true, 'yavaş azalıyor'], [3, false, 'gelecek karede dönecek: şimdiden gizlenir'], [3, false, 'aynı karede yine sorulunca karar değişmez'], [2.6, true, 'dönmedi']]) {
        b.f[b.GM + 11] = cekim;
        esit(k.okDogru(g), dogru, 'çekim ' + cekim + ': ' + ne);
    }
    b.f[b.GM + 11] = -9;
    k.okGoster(false);
    esit([b.f[b.GM + 41], b.f[b.GM + 42]], [0, 1e6], 'ters ok gizlenir');
    k.okGoster(true);
    esit([...b.f.subarray(b.GM + 40, b.GM + 43)], Kopru.OK, 'doğru ok geri gelir, ayarlar eskisi gibi');
    b.m.HEAPU32 = new Uint32Array(b.u.buffer.slice(0));         // bellek büyüdü: yeni tampon
    b.u.fill(0);
    esit(k.gezegen() && k.gezegen().yan, 1, 'bellek büyüyünce yeni görünümden okur');
    new Uint32Array(b.m.HEAPU32.buffer)[1104] = 0xfffffff0;
    esit(k.gezegen(), null, 'bozuk adres okunmaz');
}
{
    const b = bellek();
    b.f.set([3.4, 1, 0.6, 1, 5, 0.4], 2000);
    b.u.set([8000, 8040, 0, 0, 0, 0, 0], 2006); b.u[2016] = 4000;
    esit(Kopru.kur(b.m), null, 'iki aday varsa köprü kurulmaz');
    const c = bellek();
    c.f[c.GM + 41] = 7;
    esit(Kopru.kur(c.m), null, 'ok ayarı tanınmazsa köprü kurulmaz');
    esit(Kopru.kur({ HEAPU32: new Uint32Array(4096) }), null, 'nesne yoksa köprü kurulmaz');
}

// ── 4) Derleme ile anlaşma ──
const cerceve = gunzipSync(readFileSync(yol('games/yercekimi-yolculugu/Build/yercekimi-yolculugu.framework.js.unityweb'))).toString('utf8');
for (const parca of ['pauseMainLoop', 'resumeMainLoop', 'performance.now()', 'devicePixelRatio', 'case 5:console.log(str)', 'Module["HEAPU32"]=HEAPU32']) esit(cerceve.includes(parca), true, 'framework: ' + parca);
const boot = readFileSync(yol('games/yercekimi-yolculugu/boot.js'), 'utf8');
const sayfa = readFileSync(yol('games/yercekimi-yolculugu/index.html'), 'utf8');
for (const id of new Set([...boot.matchAll(/\$\("([\w-]+)"\)/g)].map((m) => m[1]))) esit(sayfa.includes(`id="${id}"`), true, 'index.html: #' + id);
esit(/<script(?![^>]*\bsrc=)/.test(sayfa) || / on\w+="/.test(sayfa), false, 'satır içi script yok (CSP)');

if (kotu) { console.error(`\n${kotu} / ${sayi} başarısız`); process.exit(1); }
console.log(`Yerçekimi Yolculuğu: ${sayi} denetim tamam`);
