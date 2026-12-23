/* ============================================
   Ateş & Buz — motor ve bölüm testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
   Eski oyunda bölümler elle denenmişti: kapılar üst üste biniyor, taşlar düğmenin arkasında kalıyor, son bölümler boştu.
   Burada her bölümün KAYITLI bir çözümü var (tests/ates-buz-cozumler.json, `tools/ates-buz-cozucu.mjs` üretir):
     • çözüm bugünkü motorla kare kare oynatılır → iki karakter de kapısına varmalı, yolda hiç düşmemeli
     • harita ya da parça değişmişse özet tutmaz → çözücü yeniden koşulmadan yeşil olmaz
     • çözücünün bulguları: hiçbir bölümde geri dönülmez kilit yok, ilk bölüm dışında tek başına bitirilemez
   Ayrıca: bölüm verisi (taş, kapı, kanal eşleşmesi), zıplama kuralları ve rastgele tuşlarla dayanıklılık (duvara girme, kaybolma).
   Çalıştırma: node tests/ates-buz-motor.mjs   (npm run test:ates-buz içinde)
   ============================================ */
import fs from 'node:fs';
import { yeniDurum, adim, kopya, HAREKET, B } from '../games/ates-buz/js/motor.js';
import { bolumKur, EN, BOY } from '../games/ates-buz/js/bolum-kur.js';
import { BOLUMLER, DUNYALAR } from '../games/ates-buz/js/bolumler.js';
import { ozet } from '../tools/ates-buz-cozucu.mjs';

const cozumler = JSON.parse(fs.readFileSync(new URL('./ates-buz-cozumler.json', import.meta.url), 'utf8'));
let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const giris = (yon, zipla) => ({ sol: yon < 0, sag: yon > 0, zipla: !!zipla });
const ac = (s) => s.split(';').flatMap((p) => { const [n, t] = p.split('x'); return Array(Number(n)).fill(t.split(',').map(Number)); });

/* ── 1. Kayıtlı çözümler ── */
bak(BOLUMLER.length === 20, '20 bölüm olmalı, ' + BOLUMLER.length);
BOLUMLER.forEach((t, i) => {
    const n = i + 1, c = cozumler[n];
    if (!c) { bak(false, `${n}. ${t.ad}: kayıtlı çözüm yok → node tools/ates-buz-cozucu.mjs --bolum ${n} --yaz`); return; }
    bak(c.ozet === ozet(t), `${n}. ${t.ad}: harita değişmiş → node tools/ates-buz-cozucu.mjs --bolum ${n} --yaz`);
    bak(c.kilit === 0, `${n}. ${t.ad}: ${c.kilit} kilitlenme durumu var`);
    if (n > 1) bak(!c.tek[0] && !c.tek[1], `${n}. ${t.ad}: tek karakterle bitiyor`);
    const b = bolumKur(t), d = yeniDurum(b);
    let dusus = 0;
    for (const [kim, yon, zipla] of ac(c.tuslar)) {
        const g = [giris(0), giris(0)]; g[kim] = giris(yon, zipla);
        adim(b, d, g);
        dusus += d.olay.filter((o) => o.tur === 'dustu').length;
        if (d.tamam) break;
    }
    bak(d.tamam, `${n}. ${t.ad}: kayıtlı çözüm bitişe varmıyor (Ateş ${Math.round(d.p[0].x / B)},${Math.round(d.p[0].y / B)} · Buz ${Math.round(d.p[1].x / B)},${Math.round(d.p[1].y / B)})`);
    bak(dusus === 0, `${n}. ${t.ad}: çözümde ${dusus} düşüş`);
});

/* ── 2. Bölüm verisi ── */
const adlar = new Set();
BOLUMLER.forEach((t, i) => {
    const b = bolumKur(t), kim = `${i + 1}. ${t.ad}`;
    bak(b.en === EN && b.boy === BOY, kim + ': ölçü');
    bak(!adlar.has(t.ad), kim + ': ad yineleniyor'); adlar.add(t.ad);
    bak(DUNYALAR.some((w) => w.id === t.dunya), kim + ': dünya');
    bak(t.ipucu && t.ipucu.length <= 75, kim + ': ipucu yok ya da uzun');
    const say = (tip) => b.tas.filter((m) => m.tip === tip).length;
    bak(say('ates') > 0 && say('ates') === say('buz') && say('yildiz') === 1, `${kim}: taş sayısı (ateş ${say('ates')}, buz ${say('buz')}, yıldız ${say('yildiz')})`);
    b.kanallar.forEach((k, c) => {
        bak([...b.dug, ...b.kol].some((x) => x.kanal === c), `${kim}: "${k.ad}" kanalını açan düğme/kol yok`);
        bak([...b.mak, ...b.yel].some((x) => x.kanal === c), `${kim}: "${k.ad}" kanalı hiçbir şeyi çalıştırmıyor`);
    });
    // Başlangıç ve kapılar boşlukta ve zeminde
    const d = yeniDurum(b);
    for (let k = 0; k < 60; k++) adim(b, d, [giris(0), giris(0)]);
    bak(d.p.every((o) => o.yer && !o.bekle), kim + ': başlangıçta zemin yok');
    b.kapi.forEach((k, c) => { const e = kopya(d); Object.assign(e.p[c], { x: k.x - 12, y: k.y - 48, vx: 0, vy: 0 }); for (let j = 0; j < 20; j++) adim(b, e, [giris(0), giris(0)]); bak(e.p[c].kapida, `${kim}: ${c ? 'Buz' : 'Ateş'} kapısında durulamıyor`); });
});
for (const w of DUNYALAR) bak(BOLUMLER.filter((t) => t.dunya === w.id).length === 5, w.ad + ': 5 bölüm olmalı');

/* ── 3. Hareket kuralları (düz deneme alanı) ── */
const alan = (satirlar) => {
    const bos = '#' + '.'.repeat(EN - 2) + '#', l = Array(BOY).fill(bos); l[0] = l[BOY - 1] = '#'.repeat(EN);
    for (const [r, s] of Object.entries(satirlar)) l[r] = s.padEnd(EN - 1, r === String(BOY - 1) ? '#' : '.').slice(0, EN - 1) + '#';
    const b = bolumKur({ ad: 'deneme', dunya: 'tapinak', ipucu: '', harita: l, parca: {} }), d = yeniDurum(b);
    for (let i = 0; i < 30; i++) adim(b, d, [giris(0), giris(0)]);
    return { b, d };
};
const taban = { 18: '#.1.2....................X..Y', 3: '#..k.m.*' };
const yukselis = (tut) => { const { b, d } = alan(taban), y0 = d.p[0].y; let en = 0; for (let i = 0; i < 80; i++) { adim(b, d, [giris(0, i < tut), giris(0)]); en = Math.max(en, y0 - d.p[0].y); } return en; };
bak(yukselis(40) > 3 * B + 6 && yukselis(40) < 4 * B - 6, `tam zıplama 3 basamak çıkar, 4 çıkmaz (${yukselis(40).toFixed(0)} px)`);
bak(yukselis(3) < yukselis(40) * 0.6, `kısa basış kısa zıplar (${yukselis(3).toFixed(0)} px)`);
{   // kenardan çıktıktan sonra kısa süre zıplanabilir, sonra zıplanamaz
    const dene = (gec) => { const { b, d } = alan({ ...taban, 18: '#.........................X..Y', 14: '#.1', 15: '####', 13: '#.2' }); let k = 0; while (d.p[0].yer && k++ < 200) adim(b, d, [giris(1), giris(0)]); for (let i = 0; i < gec; i++) adim(b, d, [giris(1), giris(0)]); const y = d.p[0].y; let en = 0; for (let i = 0; i < 20; i++) { adim(b, d, [giris(1, true), giris(0)]); en = Math.max(en, y - d.p[0].y); } return en > 20; };
    bak(dene(HAREKET.COYOTE - 3), 'kenardan yeni çıkan zıplayabilir'); bak(!dene(HAREKET.COYOTE + 4), 'geç kalan havada zıplayamaz');
}
{   // yere değmeden az önce basılan zıplama unutulmaz
    const { b, d } = alan(taban); adim(b, d, [giris(0, true), giris(0)]); let i = 0; while (!(d.p[0].vy > 0 && d.p[0].y > 16.9 * B) && i++ < 90) adim(b, d, [giris(0), giris(0)]);
    let yeniden = false; for (let k = 0; k < 24; k++) { adim(b, d, [giris(0, k < 12), giris(0)]); if (d.olay.some((o) => o.tur === 'zipla' && o.kim === 'ates')) yeniden = true; } bak(yeniden, 'inmeden hemen önceki basış inince zıplatır');
}
{   // yanlış havuz: bölüm baştan başlamaz, taş kaybolmaz, karakter güvenli yerde belirir; doğru havuzda yürünür
    const { b, d } = alan({ ...taban, 18: '#.2.1..k..................X..Y', 19: '##########www#######fff####' });
    let dustu = 0, dogdu = 0, tas = 0;
    for (let i = 0; i < 260; i++) { adim(b, d, [giris(i < 100 ? 1 : 0), giris(0)]); for (const o of d.olay) { if (o.tur === 'dustu' && o.kim === 'ates') dustu++; if (o.tur === 'dogdu' && o.kim === 'ates') dogdu++; } tas = d.tas.filter(Boolean).length; }
    bak(dustu >= 1 && dogdu === dustu, `Ateş suya düşünce geri gelir (${dustu}/${dogdu})`); bak(tas === 1, 'düşünce toplanan taş kaybolmaz'); bak(d.p[0].yer && d.p[0].x < 10 * B, 'güvenli yerde belirir');
    let buz = 0; for (let i = 0; i < 150; i++) { adim(b, d, [giris(0), giris(1)]); if (d.olay.some((o) => o.tur === 'dustu' && o.kim === 'buz')) buz++; } bak(buz === 0 && d.p[1].x > 12 * B, 'Buz suda yürür');
}

/* ── 4. Rastgele tuşlar: hiçbir şey duvara girmez, alanın dışına çıkmaz ── */
let tohum = Number(process.env.SEED || 7);
const rast = () => { tohum = (tohum * 1103515245 + 12345) & 0x7fffffff; return tohum / 0x7fffffff; };
const KARE = Number(process.env.FRAMES || 4000);
BOLUMLER.forEach((t, i) => {
    const b = bolumKur(t), d = yeniDurum(b); let g = [giris(0), giris(0)], sorun = '';
    for (let k = 0; k < KARE && !sorun; k++) {
        if (k % 9 === 0) g = g.map((e) => (rast() < 0.45 ? giris(Math.floor(rast() * 3) - 1 || (rast() < 0.5 ? 1 : -1), rast() < 0.5) : e));
        adim(b, d, g); d.tamam = false;
        for (const o of [...d.p, ...d.kup]) {
            if (!Number.isFinite(o.x + o.y) || o.x < B - 1 || o.x + o.w > (EN - 1) * B + 1 || o.y < 0 || o.y > BOY * B) { sorun = `alan dışı (${o.tip || 'küp'} ${o.x},${o.y}, kare ${k})`; break; }
            if (o.bekle) continue;
            const c0 = Math.floor((o.x + 3) / B), c1 = Math.floor((o.x + o.w - 3) / B), r0 = Math.floor((o.y + 3) / B), r1 = Math.floor((o.y + o.h - 3) / B);
            for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (b.izgara[r * EN + c] === 1 || (b.izgara[r] && b.izgara[r][c] === 1)) sorun = `duvarın içinde (${o.tip || 'küp'} ${c},${r}, kare ${k})`;
        }
    }
    bak(!sorun, `${i + 1}. ${t.ad}: ${sorun}`);
});

console.log(hata ? `✗ ${hata} hata, ${gecen} denetim geçti` : `✓ ${gecen} denetim geçti (20 bölüm, ${KARE} rastgele kare/bölüm)`);
process.exit(hata ? 1 : 0);
