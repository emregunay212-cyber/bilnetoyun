/* Donanım Dağı — tarayıcısız deneyler (CI'a kendiliğinden girer: *-motor.mjs). Çalıştırma: node tests/donanim-dagi-motor.mjs
   Yıldız son harfte yazılır · çıkıp giren çocuk ilk yıldızsız bölümden sürdürür · iki parmakla yazılır. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { hub, rng, deneyci } = createRequire(import.meta.url)('./helpers/sahte-ekran.js');
const { dene, bitir } = deneyci();

const ac = (o) => { const H = hub('donanim-dagi', 'DonanimDagi', o); H.ac(1); return H; };
const N = ac().modul.levels.length;
const kod = (H, ch) => H.al('window.KlavyeDizilim').tusOf(ch).code;
const pano = (H) => H.alan().querySelector('.dd-kelime').dataset;
const siradaki = (H) => pano(H).kelime[Number(pano(H).imlec)];
const seviye = (H) => Number(H.kok().dataset.seviye);
const bitti = (H) => H.alan().querySelector('.dd-panel').classList.contains('is-bitti');
// Son harfe kadar yazar; son harften sonra saat ilerletilmez
function yaz(H, { rastgele = null, ms = 150 } = {}) {
    for (let i = 0; i < 60000 && !bitti(H); i++) {
        const ch = rastgele ? 'abcçdefgğhıijklmnoöprsştuüvyzqwx '[Math.floor(rastgele() * 33)] : siradaki(H);
        H.tus({ code: kod(H, ch), key: ch });
        if (!bitti(H)) H.ilerlet(ms);
    }
    assert.ok(bitti(H), 'bölüm bitti');
}

console.log('Yıldız');
dene('son harf yazıldığı anda yıldız kayıtta: tavşan daha havadayken çıkan çocuk yitirmez', () => {
    const H = ac();
    yaz(H);
    assert.equal(H.alan().querySelector('.dd-ozet'), null, 'özet daha açılmadı');
    H.cik();
    assert.equal(H.yildiz(1), 3);
});
dene('Zirve (son bölüm): "Devam"a basmadan çıkan çocuk da bitirmiş sayılır', () => {
    const H = ac();
    H.ac(N);
    yaz(H);
    H.ilerlet(20000);
    assert.ok(H.alan().querySelector('.dd-ozet'), 'özet açık');
    H.cik();
    assert.equal(H.yildiz(N), 3);
});
dene('yıldız bir kez yazılır; özetten sonra sıradaki bölüm kendi başlar', () => {
    const H = ac();
    yaz(H);
    H.ilerlet(15000);
    assert.equal(seviye(H), 2);
    assert.deepEqual(H.yazilan, ['{"1":3}']);
});
dene('gelişigüzel basan çocuk 1 yıldız; eski yıldız düşmez', () => {
    const H = ac();
    yaz(H, { rastgele: rng(3) });
    assert.equal(H.yildiz(1), 1);
    const E = ac({ kayit: { 1: 3, 2: 2 } });
    E.ac(2);
    yaz(E, { rastgele: rng(4) });
    E.ilerlet(15000);
    assert.deepEqual([E.yildiz(1), E.yildiz(2), E.yazilan], [3, 2, []]);
});

console.log('Kaldığı bölüm');
const dolu = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1]));
dene('ilk yıldızsız bölümden açılır, araç çubuğu ve kayıt da o bölümde; hiç yıldız yoksa 1, hepsi yıldızlıysa yine 1', () => {
    for (const [kayit, beklenen] of [[{}, 1], [dolu(1), 2], [dolu(6), 7], [{ 1: 3, 3: 2 }, 2], [dolu(N), 1]]) {
        const H = ac({ kayit });
        assert.equal(seviye(H), beklenen, JSON.stringify(kayit));
        assert.equal(H.GameEngine.getCurrentLevel(), beklenen);
    }
});
dene('1. bölümü bitirip çıkan çocuk yeniden girince 2. bölümde', () => {
    const H = ac();
    yaz(H);
    H.cik();
    H.ac(1);
    assert.equal(seviye(H), 2);
    yaz(H);
    assert.equal(H.yildiz(2), 3, 'yıldız oynanan bölüme yazılır');
});
dene('istenen bölüm (2 ve üstü) olduğu gibi açılır', () => {
    const H = ac({ kayit: dolu(6) });
    H.ac(3);
    assert.equal(seviye(H), 3);
});

console.log('Dokunmatik');
dene('ekranda bir parmak dururken öteki parmağın bastığı harf sayılır; sağ düğme sayılmaz', () => {
    const H = ac();
    const bas = (o) => H.alan().querySelector('.dd-klavye').gonder('pointerdown', { button: 0, pointerId: 7, target: H.alan().querySelector(`[data-ch="${siradaki(H)}"]`), ...o });
    bas({ isPrimary: false });
    assert.equal(pano(H).imlec, '1');
    bas({ button: 2, isPrimary: true });
    assert.equal(pano(H).imlec, '1');
});

bitir();
