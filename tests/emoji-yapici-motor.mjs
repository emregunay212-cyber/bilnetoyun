/* Emoji Yapıcı kural testi (tarayıcısız): node tests/emoji-yapici-motor.mjs
   Oyun 4 FARKLI yeni yüzle biter ve bu her girişte işler (eskiden aynı yüzü 4 kez eklemek yetiyor, kayıtta 4 yüz varsa oyun bir daha
   hiç bitmiyordu). Dolu koleksiyona eklenen 25. yüz en eskisini habersiz silmez. 3 yıldız: her yüzün en az 3 parçasını çocuk seçer. */
import assert from 'node:assert/strict';
import { sahteHub, tohumlu } from './helpers/sahte-hub.mjs';

const KAYIT = 'emojiyapici_save';
const yuz = (n) => ({ shape: n % 6, color: n % 16, brow: n % 7, eyes: n % 11, mouth: (n * 3) % 11, accessory: Math.floor(n / 6) % 11 });
const kur = (yuzler, rnd) => sahteHub('emoji-yapici', 'EmojiYapici', { rnd, depo: yuzler ? { [KAYIT]: JSON.stringify(yuzler) } : {} });
const kayit = (h) => JSON.parse(h.depo[KAYIT] || '[]');
const dugme = (h, yazi) => h.alan().querySelectorAll('.ey-btn').find((b) => b.textContent.includes(yazi));
const ekle = (h) => h.tikla(dugme(h, 'Ekle'));
const surpriz = (h) => h.tikla(dugme(h, 'Sürpriz'));
const sekme = (h, ad) => h.tikla(h.alan().querySelectorAll('.ey-tab').find((t) => t.textContent === ad));
const secenek = (h, i) => { const s = h.alan().querySelectorAll('.ey-option'); h.tikla(s[i % s.length]); };
/** Çocuğun yaptığı yüz: verilen sekmelerin her birinden bir parça seçer */
const yap = (h, n, sekmeler = ['Göz', 'Ağız', 'Aksesuar']) => { sekmeler.forEach((s, i) => { sekme(h, s); secenek(h, n + i); }); ekle(h); };
const yazilan = (h) => h.say.yazilan.map(([, y]) => y);

{   // Hiçbir şeye dokunmadan aynı yüzü eklemek: bir kez saklanır, sayılmaz, neden olmadığı söylenir
    const h = kur().oyna();
    for (let i = 0; i < 10; i++) ekle(h);
    assert.equal(kayit(h).length, 1, 'aynı yüz bir kez saklandı');
    assert.deepEqual(yazilan(h), [], 'aynı yüzle oyun bitmez');
    assert.match(h.say.tostlar.at(-1), /koleksiyonunda var/);
    h.tikla(h.alan().querySelector('.ey-coll-del'));             // silip yeniden eklemek de yeni yüz değildir
    for (let i = 0; i < 6; i++) { ekle(h); h.tikla(h.alan().querySelector('.ey-coll-del')); }
    assert.deepEqual(yazilan(h), []);
}

{   // Emek veren çocuk: 4 farklı yüz → 3 yıldız, bir kez; sonraki girişte yine
    const h = kur().oyna();
    for (let i = 0; i < 3; i++) yap(h, i);
    assert.deepEqual(yazilan(h), [], '3 yüz yetmez');
    yap(h, 3);
    assert.deepEqual(yazilan(h), [3], '4. farklı yüzde, beklemeden');
    yap(h, 4); yap(h, 5);
    h.ilerle(3000);
    assert.deepEqual(yazilan(h), [3], 'bir kez yazılır');
    assert.equal(kayit(h).length, 6);
    h.oyna();                                                    // "Tekrar Oyna"
    for (let i = 6; i < 10; i++) yap(h, i);
    assert.deepEqual(yazilan(h), [3, 3], 'ikinci girişte de biter');
    assert.equal(kayit(h).length, 10, 'eski yüzler durur');
}

{   // Eski kayıt: 4 yüzü (ikisi aynı) olan çocuk da oyunu bitirebilir; eski yüzler olduğu gibi okunur, sayıya girmez
    const eski = [yuz(1), yuz(1), yuz(2), yuz(3)], h = kur(eski).oyna();
    assert.equal(h.alan().querySelectorAll('.ey-coll-item').length, 4);
    for (let i = 0; i < 3; i++) yap(h, i, ['Göz', 'Ağız', 'Kaş']);
    assert.deepEqual(yazilan(h), []);
    yap(h, 3, ['Göz', 'Ağız', 'Kaş']);
    assert.deepEqual(yazilan(h), [3]);
    assert.deepEqual(kayit(h).slice(0, 4), eski);
}

{   // Dolu koleksiyon: 25. yüz hiçbir şeyi silmez, çocuğa söylenir; bir yer açılınca eklenir
    const dolu = Array.from({ length: 24 }, (_, i) => yuz(i + 1)), h = kur(dolu).oyna();
    yap(h, 5, ['Göz', 'Kaş', 'Yüz']);
    assert.deepEqual(kayit(h), dolu, '24 yüz olduğu gibi duruyor');
    assert.match(h.say.tostlar.at(-1), /24 yüz.*sil/);
    h.tikla(h.alan().querySelectorAll('.ey-coll-del')[7]);
    ekle(h);
    assert.equal(kayit(h).length, 24);
    assert.deepEqual(kayit(h)[0], dolu[0], 'ilk yüz hâlâ yerinde');
    assert.notDeepEqual(kayit(h)[23], dolu[23], 'yeni yüz sona eklendi');
}

{   // Yıldız: yarı yarıya emek 2, hep Sürpriz 1
    const h = kur(null, tohumlu(3)).oyna();
    yap(h, 0); yap(h, 1); surpriz(h); ekle(h); surpriz(h); ekle(h);
    assert.deepEqual(yazilan(h), [2]);
    h.oyna();
    for (let i = 0; i < 4; i++) { surpriz(h); ekle(h); }
    assert.deepEqual(yazilan(h), [2, 1], 'yalnız Sürpriz ile 1 yıldız');
    assert.equal(h.yildiz(), 2, 'kayıtlı yıldız düşmez');
}

{   // Rastgele basan: bütün düğmelere gelişigüzel basar, 3 yıldız alamaz
    const rnd = tohumlu(21), N = 120, yildiz = { 1: 0, 2: 0, 3: 0 };
    for (let i = 0; i < N; i++) {
        const h = kur(null, rnd).oyna();
        for (let g = 0; g < 4000 && !h.say.yazilan.length; g++) { const d = h.alan().querySelectorAll('button'); h.tikla(d[Math.floor(rnd() * d.length)]); }
        yildiz[yazilan(h)[0]]++;
    }
    assert.ok(yildiz[3] <= N * 0.01, 'rastgele basan 3 yıldız: ' + JSON.stringify(yildiz));
    console.log(`Tamam: 4 farklı yüz her girişte bitirir, 24 yüz korunur; rastgele basan ${N} oyunda yıldız ${JSON.stringify(yildiz)}`);
}
