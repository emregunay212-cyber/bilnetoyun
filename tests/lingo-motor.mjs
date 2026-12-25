/* Lingo — kayıt, iki takım ve kip sorusu denetimi (tarayıcısız): node tests/lingo-motor.mjs   (KOK=<klasör> → başka sürüm)
   Oyunun gerçek game.js dosyası sahte belge ve saatle koşar (tests/helpers/kucuk-belge.js). */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { ac } = createRequire(import.meta.url)('./helpers/kucuk-belge.js');
const KAPLAN = 0, YUNUS = 1, BEKLE = 2500;
let gecen = 0, kalan = 0;
async function dene(ad, is) { const t = Date.now(); try { const not = await is(); gecen++; console.log(`  tamam  ${ad}${not ? '  (' + not + ')' : ''}  ${Date.now() - t} ms`); } catch (e) { kalan++; console.log(`  DÜŞTÜ  ${ad}\n         ${e.message.split('\n').slice(0, 6).join('\n         ')}`); } }

async function yeni(o = {}) {
  const a = ac('lingo', { tohum: 7, ...o }); await a.bekle();
  const satir = () => a.$('board').children.find((r) => r.style.display !== 'none' && r.children.some((t) => /cursor|lock|filled/.test(t.className)));
  const boy = () => a.$('board').children[0].children.length;
  const b = Object.assign(a, {
    satir, boy,
    hedef: () => { const u = a.oku('lingo_used')[boy()]; return [...u[u.length - 1]]; },
    // Kilitli (bulunmuş) harfler dışında kalanı yazar
    eksik: () => b.hedef().filter((h, i) => !satir().children[i].classList.contains('lock')).join(''),
    gonder: (s) => { a.yaz(s); a.tus('Enter'); },
    bil: () => { b.gonder(b.eksik()); a.saat.ilerle(BEKLE); },
    ileri: () => { a.$('nextBtn').click(); a.saat.ilerle(50); },
    puan: (i = 0) => Number(a.$('scores').children[i].children[1].textContent),
    sira: () => a.$('scores').children.findIndex((x) => x.classList.contains('on')),
    kip: (m) => a.$('modeSeg').children.find((x) => x.dataset.mode === m).click(),
    acikKip: () => a.$('modeSeg').children.find((x) => x.classList.contains('on')).dataset.mode,
    soru: () => { const e = a.$('soru'); return !!e && !e.hidden; },
    ist: () => a.oku('lingo_stats'),
  });
  return b;
}

await dene('İki takım adil: 3 harften 10 harfe 8 bölüm, sıra A B B A A B B A, iki takıma 26 harf; ikisi de kusursuzsa 260 - 260', async () => {
  for (const tohum of [3, 11, 29]) {
    const a = await yeni({ tohum }); a.kip('team');
    const sira = [], boy = [], harf = [0, 0];
    for (let i = 0; i < 8; i++) {
      const t = a.sira(); sira.push(t); boy.push(a.boy()); harf[t] += a.boy();
      assert.ok(a.$('msg').textContent.startsWith(`Bölüm ${i + 1}/8 · ${i + 3} harf`), a.$('msg').textContent);
      a.bil(); if (i < 7) a.ileri();
    }
    assert.deepEqual([a.puan(KAPLAN), a.puan(YUNUS)], [260, 260]);
    assert.deepEqual(sira, [0, 1, 1, 0, 0, 1, 1, 0]); assert.deepEqual(boy, [3, 4, 5, 6, 7, 8, 9, 10]); assert.deepEqual(harf, [26, 26]);
    assert.deepEqual(a.$('levels').children.filter((x) => x.style.display !== 'none').map((x) => x.textContent), ['3', '4', '5', '6', '7', '8', '9', '10']);
    a.ileri(); const oz = a.$('summary').textContent; assert.match(oz, /Berabere/); assert.match(oz, /8 \/ 8/); assert.match(a.$('msg').textContent, /Yeni seri 3 harften başlar/);
    a.$('nextBtn').click(); assert.equal(a.boy(), 3, 'yeni seri yine 3 harften'); assert.deepEqual(a.hatalar, []);
  }
});
await dene('Takım bilemezse hak rakibe geçer, sonraki bölümün sırası bozulmaz', async () => {
  const a = await yeni(); a.kip('team');
  for (let i = 0; i < 5; i++) { a.gonder('J'.repeat(10)); a.saat.ilerle(BEKLE); }
  assert.equal(a.sira(), YUNUS); a.bil(); assert.deepEqual([a.puan(0), a.puan(1)], [0, 6]);
  a.ileri(); assert.equal(a.sira(), YUNUS, '4 harf Yunuslar'); assert.equal(a.boy(), 4);
});
await dene('Rekor kelime bilinince ANINDA yazılır: kutular dönerken çıkan çocuk da yitirmez', async () => {
  const a = await yeni(); a.gonder(a.eksik()); await a.bekle(); assert.deepEqual(a.ist(), { best: 20, episodes: 0 }, 'Enter anında');
  const b = await yeni({ store: a.store }); assert.equal(b.puan(2), 20, 'yeniden açınca "En iyi" 20');
  for (let i = 0; i < 5; i++) { b.bil(); b.ileri(); } assert.equal(b.ist().best, 10 * (2 + 3 + 4 + 5 + 6), 'yarıda bırakılan seri');
});
await dene('Seri bitince özet açılmadan her şey kayıtlı (540, 1 seri); özet açılınca ikinci kez yazılmaz', async () => {
  const a = await yeni(); for (let i = 0; i < 9; i++) { a.bil(); if (i < 8) a.ileri(); }
  assert.equal(a.puan(), 540); assert.deepEqual(a.ist(), { best: 540, episodes: 1 });
  a.gizle(true); a.gizle(false); a.ileri(); a.saat.ilerle(BEKLE); assert.match(a.$('summary').textContent, /Yeni rekor!540/); assert.deepEqual(a.ist(), { best: 540, episodes: 1 });
  a.$('nextBtn').click(); for (let i = 0; i < 9; i++) { a.ileri(); a.ileri(); } assert.match(a.$('summary').textContent, /Seri tamamlandı!0/); assert.deepEqual(a.ist(), { best: 540, episodes: 2 });
});
await dene('Eski kayıt bozulmaz: rekor yalnız geçilince yükselir, takım oyunu tek kişilik rekora dokunmaz', async () => {
  const a = await yeni({ store: { lingo_stats: '{"best":100,"episodes":3}' } });
  const gor = []; for (let i = 0; i < 5; i++) { a.bil(); gor.push(a.ist().best); a.ileri(); } assert.deepEqual(gor, [100, 100, 100, 140, 200]);
  const b = await yeni({ store: { lingo_stats: '{"best":100,"episodes":3}' } }); b.kip('team'); for (let i = 0; i < 8; i++) { b.bil(); b.ileri(); }
  assert.deepEqual(b.ist(), { best: 100, episodes: 4 }); assert.doesNotMatch(b.$('summary').textContent, /rekor/);
});
await dene('"2 Takım"a dokunmak sormadan sıfırlamaz: "Devam et" seriyi olduğu gibi sürdürür, "Baştan başla" yeni oyunu açar', async () => {
  const a = await yeni(); for (let i = 0; i < 6; i++) { a.bil(); a.ileri(); }
  const once = a.hedef().join(''); assert.equal(a.puan(), 270); a.kip('team');
  assert.equal(a.acikKip(), 'solo'); assert.equal(a.puan(), 270, 'puan silinmedi'); assert.ok(a.soru(), 'soru açık');
  a.yaz('ABC'); a.tus('Enter'); assert.ok(!a.satir().children.some((t) => t.classList.contains('filled')), 'soru açıkken harf oyuna gitmez');
  a.$('soruDevam').click(); assert.ok(!a.soru()); assert.equal(a.boy(), 8); assert.equal(a.hedef().join(''), once); a.bil(); assert.equal(a.puan(), 350);
  a.kip('team'); a.tus('Escape'); assert.ok(!a.soru()); assert.equal(a.puan(), 350);
  a.kip('team'); a.$('soruBastan').click(); assert.ok(!a.soru()); assert.equal(a.acikKip(), 'team'); assert.equal(a.boy(), 3); assert.deepEqual([a.puan(0), a.puan(1)], [0, 0]);
  a.bil(); a.kip('solo'); assert.ok(a.soru(), 'takımdan dönerken de sorar'); a.$('soruBastan').click(); assert.equal(a.boy(), 2); assert.equal(a.ist().best, 350, 'rekor durur');
});
await dene('Oynanmamış seride soru çıkmaz; ilk bölümde tek tahmin bile varsa sorulur', async () => {
  const a = await yeni(); a.kip('team'); assert.ok(!a.soru()); assert.equal(a.acikKip(), 'team'); a.kip('solo'); assert.equal(a.acikKip(), 'solo');
  a.gonder('J'); a.saat.ilerle(BEKLE); a.kip('team'); assert.equal(a.acikKip(), 'solo'); assert.ok(a.soru());
});
await dene('Biten seride sorulmaz: rekor kayıtlı, silinecek puan yok (son bölüm bitince de, özet açıkken de)', async () => {
  const a = await yeni(); for (let i = 0; i < 9; i++) { a.bil(); if (i < 8) a.ileri(); }
  a.kip('team'); assert.ok(!a.soru(), 'son bölüm bitti'); assert.equal(a.acikKip(), 'team'); assert.equal(a.boy(), 3); assert.deepEqual(a.ist(), { best: 540, episodes: 1 });
  for (let i = 0; i < 8; i++) { a.bil(); a.ileri(); } a.kip('solo'); assert.ok(!a.soru(), 'özet açık'); assert.equal(a.acikKip(), 'solo'); assert.equal(a.boy(), 2);
});
await dene('Soru açıkken süre durur, "Devam et" kaldığı yerden sürdürür', async () => {
  const a = await yeni(); a.$('timerChk').checked = true; a.$('timerChk').olay('change'); a.bil(); a.ileri();
  const en = () => parseInt(a.$('timerBar').style.width, 10); a.saat.ilerle(5000); const once = en(); assert.equal(once, 75);
  a.kip('team'); a.saat.ilerle(60000); assert.equal(en(), once); assert.ok(a.soru());
  a.$('soruDevam').click(); a.saat.ilerle(2000); assert.equal(en(), 65);
  a.kip('team'); a.$('soruBastan').click(); a.saat.ilerle(3000); assert.equal(en(), 85, 'yeni oyunda süre baştan ve tek hızda');
});
await dene('Rastgele basan çocuk rekor kuramaz (kusursuz seri 540)', async () => {
  const H = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'], N = 60; let top = 0, enCok = 0;
  for (let s = 1; s <= N; s++) {
    const a = await yeni({ tohum: s * 7919 });
    for (let i = 0; i < 9; i++) { const no = `Bölüm ${i + 1}/9`; assert.ok(a.$('msg').textContent.startsWith(no)); for (let t = 0; t < 5 && a.$('nextBtn').textContent === 'Pes et'; t++) { a.gonder(Array.from({ length: 10 }, () => H[Math.floor(Math.random() * H.length)]).join('')); a.saat.ilerle(BEKLE); } a.ileri(); }
    const p = a.ist().best; top += p; enCok = Math.max(enCok, p); assert.equal(a.ist().episodes, 1);
  }
  assert.ok(top / N < 15 && enCok < 108, `ortalama ${top / N}, en çok ${enCok}`); return `ortalama ${(top / N).toFixed(1)}, en çok ${enCok}`;
});

console.log(`Lingo: ${gecen} geçti, ${kalan} düştü`);
process.exit(kalan ? 1 : 0);
