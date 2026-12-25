/* Yapboz'un kural denetimi (tarayıcısız, bir saniye): node tests/yapboz-motor.mjs
   js/games/yapboz.js sayfasız yüklenir; Yapboz.__kural işlevleri doğrudan denenir:
   - yarım yapboz kaydı: yazılan aynen okunur; bozuk, yaşa uymayan ya da bitmiş kayıt yok sayılır;
   - bırakma kararı: parmak YA DA parça doğru gözdeyse oturur; hata yalnız ikisi de tahtada ve yanlışken;
     dokunmatikte parmak doğru gözün neresinde olursa olsun parça oturur (telefon + tablet, bütün parça sayıları);
   - klavye: tepsideki her parçaya ok tuşlarıyla ulaşılır (boş yuvalar nasıl dağılırsa dağılsın). */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const kok = new URL('..', import.meta.url);
const oku = (f) => readFileSync(new URL(f, kok), 'utf8');
const kutu = vm.createContext({ window: {}, console });
const Yapboz = vm.runInContext(`${oku('js/games/yapboz.js')}\nYapboz;`, kutu, { filename: 'js/games/yapboz.js' });
const { yarimMetni, yarimCoz, birakmaKarari, tepsideGez } = Yapboz.__kural;
const sade = (v) => JSON.parse(JSON.stringify(v));        // vm nesnesinin prototipi farklı: içerik karşılaştırılır
let sayi = 0;
const esit = (a, b, ad) => { sayi++; assert.deepEqual(a === null ? null : sade(a), b, ad); };

// ── yarım kayıt ──
for (let no = 1; no <= Yapboz.levels.length; no++) {
    for (const b of [0, 1]) {
        const [uzun, kisa] = Yapboz.levels[no - 1].basamak[b];
        const n = uzun * kisa;
        const hepsi = Array.from({ length: n }, (_, i) => i);
        for (const parcalar of [[0], [n - 1], hepsi.slice(1), hepsi.filter((i) => i % 2)]) {
            esit(yarimCoz(yarimMetni(b, 7, parcalar), no), { basamak: b, hata: 7, parcalar, n }, `yaş ${no}, basamak ${b}: yazılan okunur`);
        }
        esit(yarimCoz(yarimMetni(b, 0, hepsi), no), null, 'bitmiş yapboz yarım sayılmaz');
        esit(yarimCoz(yarimMetni(b, 0, [n]), no), null, 'olmayan parça');
        esit(yarimCoz(yarimMetni(b, 0, [1, 1]), no), null, 'aynı parça iki kez');
    }
}
for (const bozuk of [undefined, null, '', '0', '0.1.', '2.0.1', '0.0.1,', '0.-1.1', '0.0.a', {}, 5, '0.0.1;2']) esit(yarimCoz(bozuk, 4), null, `bozuk kayıt: ${JSON.stringify(bozuk)}`);

// ── bırakma kararı: [tahta eni, boyu] telefon, küçük telefon, tablet, bilgisayar; pay = oyunun parmak payı (en çok 44 px, gözün 0,55'i) ──
for (const [bw, bh] of [[358, 239], [288, 192], [230, 345], [752, 501], [420, 632], [780, 520]]) {
    for (const [sut, sat] of [[2, 2], [3, 2], [2, 3], [3, 3], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5], [5, 6]]) {
        const g = { bx: 8, by: 8, bw, bh, hw: bw / sut, hh: bh / sat };
        const pay = Math.min(g.hh * 0.55, 44);
        const karar = (p, x, y, payi) => birakmaKarari(g, p, { x, y: Math.max(0, y - payi) }, { x, y });
        for (let r = 0; r < sat; r++) for (let c = 0; c < sut; c++) {
            const p = { sat: r, sut: c };
            for (const oy of [0.02, 0.25, 0.5, 0.75, 0.98]) for (const ox of [0.05, 0.5, 0.95]) {
                const x = g.bx + (c + ox) * g.hw; const y = g.by + (r + oy) * g.hh;
                esit(karar(p, x, y, pay), 'otur', `${sut}x${sat} (${bw}x${bh}): parmak doğru gözün içinde`);
                esit(karar(p, x, y + pay, pay), 'otur', `${sut}x${sat}: parça doğru gözün içinde`);
                esit(karar(p, x, y, 0), 'otur', 'fare');
            }
            const uzak = { x: g.bx + ((c + Math.ceil(sut / 2)) % sut + 0.5) * g.hw, y: g.by + (r + 0.6) * g.hh };
            esit(karar(p, uzak.x, uzak.y, 0), 'iska', 'yanlış göz = hata');
            esit(karar(p, uzak.x, g.by + bh + 60, pay), 'don', 'tepsiye bırakmak hata değil');
        }
        esit(birakmaKarari(g, { sat: 0, sut: 0 }, { x: g.bx + bw - 2, y: g.by + bh - 2 }, { x: g.bx + bw - 2, y: g.by + bh + 20 }), 'don', 'parmak tahtanın dışında: vazgeçti');
    }
}

// ── klavye: tepside sağ ok baştan sona, sol ok sondan başa her parçaya uğrar; yukarı / aşağı hep o yöne gider ──
let t = 7;
const rnd = () => { t = (Math.imul(t, 1103515245) + 12345) & 0x7fffffff; return t / 0x7fffffff; };
for (let k = 0; k < 600; k++) {
    const c = 1 + Math.floor(rnd() * 8); const r = 1 + Math.floor(rnd() * 8); const seyrek = rnd();
    const dolu = Array.from({ length: c * r }, (_, i) => i).filter(() => rnd() > seyrek);
    if (!dolu.length) continue;
    const gez = (bas_, dx) => { const yol = [bas_]; for (let i = 1; i < dolu.length + 3; i++) yol.push(tepsideGez(dolu, c, yol[yol.length - 1], dx, 0)); return [...new Set(yol)]; };
    esit(gez(dolu[0], 1), dolu, 'sağ ok her parçaya uğrar');
    esit(gez(dolu[dolu.length - 1], -1), [...dolu].reverse(), 'sol ok her parçaya uğrar');
    for (const y of dolu) for (const dy of [-1, 1]) {
        const h = tepsideGez(dolu, c, y, 0, dy);
        const var_ = dolu.some((a) => (Math.floor(a / c) - Math.floor(y / c)) * dy > 0);
        sayi++;
        assert.ok(dolu.includes(h) && (var_ ? (Math.floor(h / c) - Math.floor(y / c)) * dy > 0 : h === y), 'yukarı / aşağı o yöndeki parçaya gider, yoksa yerinde kalır');
    }
}
console.log(`Yapboz kuralları: ${sayi} denetim geçti`);
