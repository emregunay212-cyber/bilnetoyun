/* On Parmak — tarayıcısız deneyler (CI'a kendiliğinden girer: *-motor.mjs). Çalıştırma: node tests/on-parmak-motor.mjs
   Tanıtım cümlesi doğru parmağı söyler (58 tuşun hepsi) · yalnız ekrana dokunan çocuk 102 bölümü de bitirir ·
   iki parmak · yıldız bölüm bittiği anda, geçilen bölüm payıyla; pay girişler arasında birikir. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { hub, rng, deneyci } = createRequire(import.meta.url)('./helpers/sahte-ekran.js');
const { dene, bitir } = deneyci();

const ac = (o) => { const H = hub('on-parmak', 'OnParmak', o); H.ac(1); return H; };
const ilk = ac();
const D = ilk.al('window.KlavyeDizilim');
const icerik = ilk.modul.levels;
const bolumler = icerik.flatMap((k, kisim) => k.bolumler.map((b, i) => ({ ...b, kisim, sonuncu: i === k.bolumler.length - 1 })));
const sec = (H, no) => H.alan().querySelector(`[data-bolum-sec="${no}"]`).gonder('click');
const bilgi = (H) => H.kok().dataset;
const cumle = (H) => H.alan().querySelector('.op-tanitim__cumle').textContent;

const klavye = (H, ch) => { const k = D.tusOf(ch); H.tus({ code: k.code, key: ch, shiftKey: k.shift }); };
const parmakla = (H, code, o = {}) => H.alan().querySelector('.op-klavye').gonder(o.tur || 'pointerdown', { button: 0, isPrimary: true, pointerId: 1, target: H.alan().querySelector(`[data-code="${code}"]`), ...o });
const dokun = (H, ch) => { const k = D.tusOf(ch); if (k.shift) { parmakla(H, D.shiftTusuOf(ch)); parmakla(H, D.shiftTusuOf(ch), { tur: 'pointerup' }); } parmakla(H, k.code); parmakla(H, k.code, { tur: 'pointerup' }); };
// Tanıtımın Shift ekranı: cümlenin söylediği Shift'e basılır
const shiftKodu = (H) => (/sol Shift/.test(cumle(H)) ? 'ShiftLeft' : 'ShiftRight');

/* Çocuk: bas(H, ch) nasıl yazdığı; p = doğru basma olasılığı. dur() true dönünce bırakır; süre dolarsa false. */
function oyna(H, { bas = klavye, p = 1, r = Math.random, dur, sinir = 6000 }) {
    for (let i = 0; i < sinir; i++) {
        if (dur()) return true;
        const { mod, beklenen: b } = bilgi(H);
        if (mod === 'tanitim' && b === 'Shift') { if (bas === klavye) H.tus({ code: shiftKodu(H), key: 'Shift', shiftKey: true }); else parmakla(H, shiftKodu(H)); }
        else if (b && mod !== 'serit') bas(H, r() < p ? b : (b === 'f' ? 'g' : 'f'));
        if (dur()) return true;              // bölümün son harfi: saat ilerletilmeden bak
        H.ilerlet(250);
    }
    return false;
}
const sonuc = (H) => () => bilgi(H).mod === 'sonuc';

console.log('Tanıtım');
dene('yeni tuşların cümlesi tuşa basan parmağı söyler; Shift gerekiyorsa onu da, doğru serçeyle', () => {
    const ADI = { 'sol-serce': 'sol serçe', 'sol-yuzuk': 'sol yüzük', 'sol-orta': 'sol orta', 'sol-isaret': 'sol işaret', 'sag-isaret': 'sağ işaret', 'sag-orta': 'sağ orta', 'sag-yuzuk': 'sağ yüzük', 'sag-serce': 'sağ serçe', basparmak: 'baş' };
    const tuslar = new Map(D.SATIRLAR.flat().concat([D.BOSLUK]).flatMap((t) => [[t.alt, t], [t.ust, t]]));
    const gorulen = new Set(), sorun = [];
    bolumler.forEach((b, i) => {
        if (b.tur !== 'kutu') return;
        const H = ac();
        sec(H, i + 1);
        while (bilgi(H).mod === 'tanitim') {
            const ch = bilgi(H).beklenen;
            if (ch === 'Shift') { H.tus({ code: shiftKodu(H), key: 'Shift', shiftKey: true }); continue; }
            if (i === 0 && ch === ' ') { assert.match(cumle(H), /^F ve J .*işaret parmaklarını.*Boşluk’a bas\.$/); klavye(H, ch); continue; }   // oyunun başı: parmaklar yerine
            const metin = cumle(H), son = metin.slice(metin.lastIndexOf(' tuşuna ')), bas = metin.slice(0, metin.lastIndexOf(' tuşuna ')).toLocaleLowerCase('tr-TR');
            const parmak = ADI[tuslar.get(ch).parmak];
            if (!son.includes(parmak)) sorun.push(`bölüm ${i + 1} «${ch}»: "${metin}" — doğrusu ${parmak}`);
            const shift = tuslar.get(ch).parmak.startsWith('sol') ? 'sağ serçe' : 'sol serçe';
            if (D.tusOf(ch).shift !== (bas.includes('shift') && bas.includes(shift))) sorun.push(`bölüm ${i + 1} «${ch}»: "${metin}" — Shift ${D.tusOf(ch).shift ? shift + ' ile tutulmalı' : 'gerekmez'}`);
            gorulen.add(ch);
            klavye(H, ch);
        }
        H.ilerlet(40);
    });
    assert.deepEqual(sorun, []);
    assert.equal(gorulen.size, new Set(bolumler.flatMap((b) => b.yeni || [])).size);
    assert.equal(gorulen.size, 58);
    return gorulen.size + ' tuş';
});
dene('ekran okuyucuya giden cümle ekrandakiyle aynı parmağı söyler', () => {
    const H = ac();
    sec(H, bolumler.findIndex((b) => b.yeni && b.yeni.includes('(')) + 1);
    H.ilerlet(40);
    assert.equal(H.alan().querySelector('.op-canli').textContent, cumle(H));
    assert.match(cumle(H), /^Sol serçe parmağınla Shift’i tut, ayraç aç tuşuna sağ orta parmağınla bas\.$/);
});

console.log('Dokunmatik');
dene('yalnız ekrana dokunan çocuk 102 bölümün hepsini geçer (Shift: dokun, sonra tuş)', () => {
    const takilan = [];
    bolumler.forEach((b, i) => {
        const H = ac();
        sec(H, i + 1);
        if (!oyna(H, { bas: dokun, dur: sonuc(H) })) takilan.push(`${i + 1} kilitli (${bilgi(H).mod})`);
        else if (bilgi(H).sonuc === 'tekrar') takilan.push(`${i + 1} hep baştan`);
    });
    assert.deepEqual(takilan, []);
    return bolumler.length + ' bölüm';
});
const NOKTALAMA = bolumler.findIndex((b) => b.yeni && b.yeni.includes('?')) + 1;
const kutuya = (H) => assert.ok(oyna(H, { bas: dokun, dur: () => bilgi(H).mod === 'kutu' }));
dene('Shift basılı TUTULURKEN öteki parmakla üst karakterler art arda gelir, bırakınca alt karaktere döner', () => {
    const H = ac();
    sec(H, NOKTALAMA);
    kutuya(H);                                              // metin: ?? !! ?! !? ne? …
    const kutu = (i) => H.alan().querySelector(`[data-i="${i}"]`);
    parmakla(H, 'ShiftLeft', { pointerId: 5 });
    parmakla(H, 'Minus', { pointerId: 6, isPrimary: false });
    parmakla(H, 'Minus', { pointerId: 6, isPrimary: false });
    assert.deepEqual([kutu(0), kutu(1)].map((k) => k.classList.contains('is-dogru')), [true, true]);
    parmakla(H, 'ShiftLeft', { tur: 'pointerup', pointerId: 5 });
    parmakla(H, 'Space', { pointerId: 6 });
    parmakla(H, 'Digit1', { pointerId: 6 });
    assert.ok(kutu(3).classList.contains('is-yanlis'), 'Shift bırakıldı: 1 tuşu "1" verir, "!" değil');
});
dene('Shift\'e dokununca yanar, ikinci dokunuş söndürür; tuştan sonra kendi söner', () => {
    const H = ac();
    sec(H, NOKTALAMA);
    kutuya(H);
    const yanar = () => ['ShiftLeft', 'ShiftRight'].map((k) => H.alan().querySelector(`[data-code="${k}"]`).classList.contains('is-tutulu'));
    const tikla = (k) => { parmakla(H, k); parmakla(H, k, { tur: 'pointerup' }); };
    tikla('ShiftRight');
    assert.deepEqual(yanar(), [true, true]);
    tikla('ShiftRight');
    assert.deepEqual(yanar(), [false, false]);
    tikla('ShiftLeft');
    tikla('Minus');
    assert.deepEqual(yanar(), [false, false]);
});
const yanan = (H) => ['ShiftLeft', 'ShiftRight'].filter((k) => H.alan().querySelector(`[data-code="${k}"]`).classList.contains('is-tutulu')).length;
dene('Shift açıkken (dokunulmuş) basılı tutulup harfe basılırsa üst karakter gider; bırakınca söner', () => {
    const H = ac();
    sec(H, NOKTALAMA);
    kutuya(H);
    parmakla(H, 'ShiftLeft', { pointerId: 5 });
    parmakla(H, 'ShiftLeft', { tur: 'pointerup', pointerId: 5 });
    parmakla(H, 'ShiftLeft', { pointerId: 6 });
    parmakla(H, 'Minus', { pointerId: 7, isPrimary: false });
    parmakla(H, 'Minus', { pointerId: 7, isPrimary: false, tur: 'pointerup' });
    parmakla(H, 'Minus', { pointerId: 8, isPrimary: false });
    assert.deepEqual([0, 1].map((i) => H.alan().querySelector(`[data-i="${i}"]`).classList.contains('is-dogru')), [true, true]);
    assert.equal(yanan(H), 2, 'parmak hâlâ Shift\'in üstünde');
    parmakla(H, 'ShiftLeft', { tur: 'pointerup', pointerId: 6 });
    assert.equal(yanan(H), 0);
});
dene('gerçek klavyeyle yazınca ekranda açık kalan Shift ilk tuşta söner, basış doğru sayılır', () => {
    // birakildi: dokunup bıraktı; değilse fareyle basıp klavyenin dışında bıraktı (pointerup hiç gelmez)
    for (const birakildi of [true, false]) {
        const H = ac();
        sec(H, 3);
        parmakla(H, 'ShiftLeft');
        if (birakildi) parmakla(H, 'ShiftLeft', { tur: 'pointerup' });
        assert.equal(yanan(H), 2);
        klavye(H, bilgi(H).beklenen);
        assert.deepEqual([yanan(H), H.alan().querySelectorAll('.is-dogru').length], [0, 1]);
    }
});
dene('ekranda bir parmak dururken öteki parmağın bastığı tuş sayılır; sağ düğme sayılmaz', () => {
    const H = ac();
    sec(H, 3);
    const n = () => H.alan().querySelectorAll('.is-dogru').length;
    parmakla(H, D.tusOf(bilgi(H).beklenen).code, { isPrimary: false, pointerId: 9 });
    assert.equal(n(), 1);
    parmakla(H, D.tusOf(bilgi(H).beklenen).code, { button: 2 });
    assert.equal(n(), 1);
});

// ── Yanlış basış: çocuk cezalanmaz, doğru tuş görünür ──
console.log('Yanlış basış');
const SATIR = bolumler.findIndex((b) => b.tur === 'satir' && b.metin.length > 60) + 1, SM = bolumler[SATIR - 1].metin;
const sinifli = (H, c) => H.alan().querySelector('.op-satirlar__ic').querySelectorAll('.' + c).length;
const yazMetin = (H, m) => [...m].forEach((ch) => klavye(H, ch));
const dogrulukYazi = (H) => H.alan().querySelector('.op-serit__alt').textContent;
dene('satırda fazla basılan bir tuş yalnız o harfi yanlış yapar, satırın kalanı kaymaz', () => {
    const H = ac(); sec(H, SATIR);
    yazMetin(H, SM.slice(0, 4)); klavye(H, 'z'); yazMetin(H, SM.slice(4));
    assert.equal(bilgi(H).mod, 'sonuc');
    assert.deepEqual([sinifli(H, 'is-dogru'), sinifli(H, 'is-duzeltildi'), sinifli(H, 'is-yanlis')], [SM.length - 1, 1, 0]);
    assert.match(dogrulukYazi(H), new RegExp('%' + Math.floor((SM.length - 1) * 100 / SM.length)));
});
dene('satırda yanlış basılan ya da atlanan harften sonra yazmayı sürdüren çocuk da yerini yitirmez', () => {
    // i: kendisi, sonraki ve ondan sonraki harf birbirinden farklı olan ilk yer
    const i = [...SM].findIndex((c, j) => j > 3 && c !== SM[j + 1] && c !== SM[j + 2] && SM[j + 1] !== SM[j + 2]);
    for (const m of [SM.slice(0, i) + 'z' + SM.slice(i + 1), SM.slice(0, i) + SM.slice(i + 1)]) {
        const H = ac(); sec(H, SATIR);
        yazMetin(H, m);
        assert.equal(bilgi(H).mod, 'sonuc', m);
        assert.deepEqual([sinifli(H, 'is-dogru'), sinifli(H, 'is-yanlis')], [SM.length - 1, 1], m);
    }
});
dene('yanlıştan sonra doğru tuş ve kuklası belirginleşir, cümle parmağı söyler; doğruda söner', () => {
    const H = ac(); sec(H, 3);
    const b = bilgi(H).beklenen, tus = () => H.alan().querySelector(`[data-code="${D.tusOf(b).code}"]`).classList.contains('is-yardim');
    klavye(H, 'z'); klavye(H, 'z');
    assert.equal(tus(), true);
    assert.match(H.alan().querySelector('.op-yonerge').textContent, /burada: s(ol|ağ) işaret parmağın\.$/);
    klavye(H, b);
    assert.equal(tus(), false);
    assert.doesNotMatch(H.alan().querySelector('.op-yonerge').textContent, /burada/);
});
dene('kutuda aynı harfe iki kez yanlış basmak bir yanlış sayılır', () => {
    const H = ac(), no = bolumler.findIndex((b) => b.tur === 'kutu' && !b.metin.includes(' ')) + 1, n = bolumler[no - 1].metin.length;
    sec(H, no);
    assert.ok(oyna(H, { dur: () => bilgi(H).mod === 'kutu' }));
    klavye(H, 'z'); klavye(H, 'z');
    assert.ok(oyna(H, { dur: sonuc(H) }));
    assert.match(dogrulukYazi(H), new RegExp('%' + Math.floor((n - 1) * 100 / n)));
});
dene('takılan çocuk: ilk tekrar aynı metin, sonra kısalır (en çok 2 yıldız); başarınca sıradaki bölüm yine tam', () => {
    const H = ac(); sec(H, SATIR);
    const boy = () => H.alan().querySelector('.op-satirlar__ic').torun().filter((e) => e.classList.contains('op-harf')).length, boylar = [boy()];
    for (let i = 0; i < 3; i++) { assert.ok(oyna(H, { p: 0, dur: sonuc(H), bas: (h, c) => { klavye(h, 'z'); klavye(h, D.tusOf(bilgi(h).beklenen) ? bilgi(h).beklenen : c); } })); H.ilerlet(2600); boylar.push(boy()); }
    assert.equal(boylar[1], boylar[0]);
    assert.ok(boylar[2] < boylar[1] && boylar[3] < boylar[2] && boylar[3] >= 15, boylar.join(' '));
    assert.ok(oyna(H, { dur: sonuc(H) }));
    assert.equal(bilgi(H).sonuc, '2');
    return boylar.join(' → ');
});
dene('her beş harften birinde yanılan çocuk takılmadan ilerler (20 çocuk)', () => {
    let tekrar = 0;
    for (let c = 1; c <= 20; c++) {
        const H = ac(), r = rng(c * 77); let onceki = false;
        sec(H, 1);
        assert.ok(oyna(H, { p: 0.8, r, dur: () => { const t = bilgi(H).sonuc === 'tekrar'; if (t && !onceki) tekrar++; onceki = t; return bilgi(H).bolum === '5/' + bolumler.length; }, sinir: 9000 }), 'çocuk ' + c + ' takıldı');
    }
    return 'ilk 4 bölümde çocuk başına ' + (tekrar / 20).toFixed(1) + ' tekrar';
});

// ── Yıldız ──
const ILK = icerik[0].bolumler.length;
const kisimSonu = (kisim) => icerik.slice(0, kisim + 1).reduce((n, k) => n + k.bolumler.length, 0);
const kisimBitti = (H, kisim) => () => H.GameEngine.getCurrentLevel() > kisim + 1 || H.GameEngine.getState() === 'COMPLETED';
console.log('Yıldız');
dene('bölüm geçildiği anda yıldız kayıtta: sonuç şeridini beklemeden çıkan çocuk yitirmez', () => {
    const H = ac();
    sec(H, 1);
    assert.ok(oyna(H, { dur: sonuc(H) }));
    H.cik();
    assert.equal(H.yildiz(1), 1);
});
dene('kısımda 1-17. bölümler hatasız, son bölümden önce çıkış → 3 yıldız (eskiden 0)', () => {
    const H = ac();
    sec(H, 1);
    assert.ok(oyna(H, { dur: () => bilgi(H).bolum === ILK + '/' + bolumler.length, sinir: 60000 }));
    H.cik();
    assert.equal(H.yildiz(1), 3);
});
dene('yalnız kısım sonlarını oynayan bütün yıldızları toplamaz (eskiden 7 bölümle 21 yıldız)', () => {
    const y = icerik.map((k, i) => { const H = ac(); sec(H, kisimSonu(i)); assert.ok(oyna(H, { dur: kisimBitti(H, i) })); return H.yildiz(i + 1); });
    assert.ok(y.every((x) => x === 1), 'yıldızlar ' + y.join(' '));
});
dene('kısmın tamamı hatasız → 3 yıldız; bölüm başına bir, yükselen kısım yıldızı başına bir yazım', () => {
    const H = ac();
    sec(H, 1);
    assert.ok(oyna(H, { dur: kisimBitti(H, 0), sinir: 60000 }));
    assert.equal(H.yildiz(1), 3);
    assert.deepEqual([...new Set(H.yazilan)].filter((x) => x !== '{}'), ['{"1":1}', '{"1":2}', '{"1":3}']);
    assert.equal(H.yazilan.length, ILK + 3);
});
// Bir gün: sayfa yeniden açılır (aynı depo), bas–son arası bölümler oynanır, son sonuç şeridinde çıkılır
function gun(depo, bas, son = bas, cocuk = {}) {
    const H = ac({ depo });
    sec(H, bas);
    assert.ok(oyna(H, { ...cocuk, sinir: 90000, dur: () => bilgi(H).mod === 'sonuc' && bilgi(H).sonuc !== 'tekrar' && bilgi(H).bolum === son + '/' + bolumler.length }));
    H.cik();
    return H;
}
dene('kısmı günlere bölen çocuk da 3 yıldız alır: 1-9 bugün, 10-18 yarın; 5. kısım her gün bir bölüm', () => {
    const depo = new Map();
    assert.equal(gun(depo, 1, 9).yildiz(1), 2);
    assert.equal(gun(depo, 10, 18).yildiz(1), 3);
    const tek = new Map();
    let H;
    for (let no = kisimSonu(3) + 1; no <= kisimSonu(4); no++) H = gun(tek, no);
    assert.deepEqual([H.yildiz(5), H.toplam()], [3, 3]);
});
dene('aynı bölümü tekrarlamak birikmez; kötü tekrar hiçbir şey yazmaz; seçici ve öteki ayarlar değişmez', () => {
    const depo = new Map(), secici = () => ac({ depo }).kok().torun().map((e) => e.tagName + e.className + JSON.stringify(e.oz) + e.textContent).join('|'), once = secici();
    for (let i = 0; i < 4; i++) gun(depo, 3);
    const kotu = gun(depo, 3, 3, { p: 0.88, r: rng(6) });
    assert.deepEqual([kotu.yildiz(1), kotu.yazilan, secici()], [1, [], once]);
    const s = ac({ depo }).Progress.getSettings();
    assert.equal(s.soundEnabled, true);
    assert.deepEqual(Object.values(s.opBolumYildiz), [3]);
    assert.match(Object.keys(s.opBolumYildiz)[0], /^[a-z]/, 'salt sayı anahtar bulutta diziye döner');
});
dene('geçilemeyen (%80 altı) bölüm ve gelişigüzel basan çocuk yıldız almaz; eski kayıt düşmez', () => {
    const H = ac({ kayit: { 1: 2 } });
    sec(H, 3);
    const r = rng(4), kume = [...'fjdkslaş '];
    oyna(H, { bas: (h) => klavye(h, kume[Math.floor(r() * kume.length)]), dur: () => bilgi(H).bolum !== '3/' + bolumler.length, sinir: 3000 });
    assert.equal(bilgi(H).bolum, '3/' + bolumler.length, 'gelişigüzel basan bölümü geçemez');
    assert.deepEqual([H.yildiz(1), H.yazilan], [2, []]);
});

bitir();
