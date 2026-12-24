/* ============================================
   Altın Avı — kurallar ve sözler (DOM'suz; tarayıcıda window.AltinAviKural, Node'da require)
   --------------------------------------------
   Sayılar ODA VERİSİNİ etkiler: bekleme, ceza, ödül havuzu ve %20 oranı değişmez (tests/altin-avi-motor.mjs kilitler).
   Buradaki her şey YERELDİR: kaptan, soru sırası ve sözler veritabanına yazılmaz; aynı kimlik her cihazda aynı kaptandır.
   ============================================ */
/* global module */
'use strict';

(function (kok, kur) {
  if (typeof module === 'object' && module.exports) module.exports = kur();
  else kok.AltinAviKural = kur();
})(typeof self !== 'undefined' ? self : this, function () {
  const CORRECT_SPLASH_MS = 900;              // doğru ekranı: kısa sevinç, sonra sandıklar
  const STEAL_RATE = 0.20;                    // dalga sandığı: seçilen sandaldaki altının %20'si
  const GOLD_CAP = 999999;
  const WRONG_LOCK_MS = [3000, 5000, 8000];   // art arda 1., 2., 3.+ yanlış → geçilemeyen bekleme; doğruda sıfırlanır
  const WRONG_GOLD_PENALTY = 10;              // yanlışta kaybedilen altın (elindekinden fazlası değil)
  // Okuma kilidi: soru uzadıkça uzar, en çok 3 sn (yavaş okuyan 7 yaşı da bekletmez, okumadan basmayı keser)
  const READ_LOCK_BASE_MS = 900;
  const READ_LOCK_PER_CHAR_MS = 25;
  const READ_LOCK_MAX_MS = 3000;
  // Ağ onayı ekranı bu süreden fazla bekletmez (yazım arkada sürer)
  const DOUBLE_WAIT_MS = 800;
  const WAVE_WAIT_MS = 2500;
  const TEKRAR_ARA = 5;                       // yanlış bilinen soru bu kadar soru sonra bir kez döner

  // Sandık ödülleri (ağırlıklı çekiliş); sıra önemli: test son dilimi (dalga) zorlar
  const CHEST_POOL = [
    { type: 'gold', amount: 10, w: 25 },
    { type: 'gold', amount: 25, w: 30 },
    { type: 'gold', amount: 50, w: 20 },
    { type: 'gold', amount: 75, w: 10 },
    { type: 'double', w: 5 },
    { type: 'steal', w: 10 },
  ];

  const HAYVANLAR = [['tavsan', 'Tavşan'], ['rakun', 'Rakun'], ['panda', 'Panda'], ['baykus', 'Baykuş'], ['kaplumbaga', 'Kaplumbağa'], ['kedi', 'Kedi'], ['penguen', 'Penguen']];
  const RENKLER = ['#D9553B', '#F2B632', '#2E8B57', '#3B7DD8', '#8A5BC7', '#E0709B'];

  function okumaSuresi(metin) {
    return Math.min(READ_LOCK_MAX_MS, READ_LOCK_BASE_MS + String(metin || '').length * READ_LOCK_PER_CHAR_MS);
  }

  function karistir(d, rastgele) {
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(rastgele() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  // Oda verisindeki sorularda zorluk yazmaz (eski sürüm de okuyor): kendi bankamızdan soru metniyle bulunur, yoksa orta sayılır.
  function zorluklar(sorular, banka) {
    const z = {};
    (banka || []).forEach((q) => { z[q.q] = q.difficulty; });
    return (sorular || []).map((q) => z[q.q] || 2);
  }

  // Kolaydan zora: ilk 6 soru zorluk 1; 7-18 zorluk 1 ile 2 dönüşümlü; sonrası kalanların karışığı. Her soru bir kez.
  function soruSirasi(zor, rastgele) {
    const kova = { 1: [], 2: [], 3: [] };
    zor.forEach((d, i) => { (kova[d] || kova[2]).push(i); });
    [1, 2, 3].forEach((d) => karistir(kova[d], rastgele));
    const al = (a, b) => (kova[a].length ? kova[a] : kova[b].length ? kova[b] : kova[3]).pop();
    const bas = [];
    const n = zor.length;
    for (let k = 0; k < 18 && bas.length < n; k++) bas.push(k < 6 || k % 2 === 0 ? al(1, 2) : al(2, 1));
    return bas.concat(karistir(kova[1].concat(kova[2], kova[3]), rastgele));
  }

  // Yanlış bilinen soru 5 soru sonra BİR kez daha gelir. donen: daha önce geri konan sorular (Set).
  function yanlisiDondur(sira, konum, donen) {
    const s = sira[konum];
    if (donen.has(s)) return false;
    donen.add(s);
    sira.splice(Math.min(sira.length, konum + TEKRAR_ARA), 0, s);
    return true;
  }

  // TEK rastgele sayı çeker. Dalga kapalıysa havuzdan çıkar (ağırlıklar kalanlara dağılır).
  function odulCek(rastgele, dalgaAcik) {
    const havuz = dalgaAcik ? CHEST_POOL : CHEST_POOL.filter((c) => c.type !== 'steal');
    let r = rastgele() * havuz.reduce((s, c) => s + c.w, 0);
    for (const c of havuz) {
      r -= c.w;
      if (r <= 0) return c;
    }
    return havuz[0];
  }

  // Kimlikten kaptan: aynı oyuncu bütün ekranlarda aynı hayvan ve aynı flama rengi
  function kaptan(id) {
    let k = 2166136261;
    const s = String(id || '');
    for (let i = 0; i < s.length; i++) { k ^= s.charCodeAt(i); k = Math.imul(k, 16777619); }
    k ^= k >>> 15; k = Math.imul(k, 2246822507); k ^= k >>> 13; k >>>= 0;
    const h = HAYVANLAR[k % HAYVANLAR.length];
    return { hayvan: h[0], ad: h[1], renk: RENKLER[Math.floor(k / 7) % RENKLER.length] };
  }

  // Çok altından aza; eşitlikte kimlik sırası (bütün cihazlar aynı sırayı gösterir)
  function sirala(oyuncular) {
    return oyuncular.slice().sort((a, b) => (b.gold || 0) - (a.gold || 0) || (String(a.id) < String(b.id) ? -1 : 1));
  }

  // ── Sözler: ada ve sayıya ek getirilmez ("Ege'den", "40'ı" yok); kalıplar buna göre kurulu ──
  const S = {
    kaptanAdi: (ad) => ad || 'Kaptan',
    altin: (n) => '+' + n + ' altın!',
    kayip: (n) => '−' + n + ' altın',
    ikiKat: (n) => (n > 0 ? 'Altının ikiye katlandı! +' + n : 'Kesen boştu. Bir dahaki sefere katlanır.'),
    ikiKatYolda: 'Altının ikiye katlanıyor!',
    dalgaGetirdi: (ad, n) => (n > 0 ? 'Dalga, ' + ad + ' kaptandan ' + n + ' altın getirdi.' : ad + ' kaptanın sandalı boşmuş.'),
    dalgaYolda: 'Dalga yola çıktı, altın birazdan kesende.',
    dalgaGoturdu: (n) => 'Dalga ' + n + ' altınını başka sandala taşıdı.',
    yukseldin: (sira) => sira + '. sıraya çıktın!',
    dogrusu: (sik) => 'Doğrusu: ' + sik,
    dogruSayisi: (dogru, cevap) => dogru + ' / ' + cevap,
    odaOzeti: (dk, dalga) => dk + ' dakika, dalga sandığı ' + (dalga ? 'açık' : 'kapalı'),
    lobiSozu: (kurucu, kisi) => (!kurucu ? 'Odayı kuran kişi başlatınca yarış açılır.'
      : kisi < 2 ? 'Kodu arkadaşlarına söyle. Tek başına da başlayabilirsin.' : 'Herkes geldiyse yarışı başlat.'),
    basariBasligi: (sira) => (sira === 1 ? 'Birinci kaptan sensin!' : sira > 0 && sira <= 3 ? 'Kürsüdesin!' : 'Yarış bitti, eline sağlık!'),
    // Herkes kendi başarısını okur; kimse "kaybettin" görmez
    sonSozu: (sira, altin, cevap, dogru) => (sira > 0 ? sira + '. oldun · ' : '') + altin + ' altın' + (cevap > 0 ? ' · ' + cevap + ' soruda ' + dogru + ' doğru' : ''),
    konum(sirali, benimKimlik) {
      const i = sirali.findIndex((p) => p.id === benimKimlik);
      const yap = (sira, ...parca) => ({ sira, parca, soz: parca.join('') });   // parca: [önü, ad, ardı]; dar ekranda yalnız ad kısalır
      if (i < 0) return yap('', '', '', '');
      if (sirali.length < 2) return yap('1.', 'Koyda tek kaptansın', '', '');
      const o = sirali[i === 0 ? 1 : i - 1], fark = Math.abs((o.gold || 0) - (sirali[i].gold || 0));
      return yap((i + 1) + '.', i === 0 ? 'arkanda ' : 'önünde ', S.kaptanAdi(o.name), fark ? ', ' + fark + ' altın fark' : ', altınınız eşit');
    },
  };

  return {
    CORRECT_SPLASH_MS, STEAL_RATE, GOLD_CAP, WRONG_LOCK_MS, WRONG_GOLD_PENALTY, READ_LOCK_BASE_MS, READ_LOCK_PER_CHAR_MS, READ_LOCK_MAX_MS,
    DOUBLE_WAIT_MS, WAVE_WAIT_MS, TEKRAR_ARA, CHEST_POOL, HAYVANLAR, RENKLER,
    okumaSuresi, karistir, zorluklar, soruSirasi, yanlisiDondur, odulCek, kaptan, sirala, SOZ: S,
  };
});
