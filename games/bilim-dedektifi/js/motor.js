/* global module */
/* Bilim Dedektifi — DOM'suz oyun motoru: yerleşim, vaka akışı, sınav, yıldız.
   Tarayıcıda window.BD_MOTOR, Node testinde module.exports (tests/bilim-dedektifi-motor.mjs). */
(function (kok, uret) {
  if (typeof module === 'object' && module.exports) module.exports = uret();
  else kok.BD_MOTOR = uret();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const AYAR = {
    IPUCU: 2,          // vaka başına ipucu
    KIPIR: 25,         // bu kadar saniye hiç bulunamazsa hedef kıpırdar
    OKU_EN_AZ: 2.5,    // son kanıtın gerekçesi ve sınav açıklaması en az bu kadar kalır (oyun saatiyle)
    OKU_SOZCUK: 0.4,   // her sözcük için eklenen süre: 2-3. sınıf çocuğu saniyede 1,5-2 sözcük okur
    OKU_YANLIS: 0.5,   // yanlışta hem doğrusu hem açıklaması okunur
    ORTU_KILIT: 0.4,   // örtü açılınca arkasındaki nesne bu süre seçilmez (çift dokunuş)
    SORU_KILIT: 0.5,   // yeni soru bu süre yanıt almaz; erken dokunuş süreyi yeniden başlatır…
    SORU_KILIT_COK: 1.2, // …ama toplam bekleme bunu geçmez
    GEC_KILIT: 0.45,   // yanıtlayan ya da son kanıtı seçen dokunuşun ikincisi açıklamayı geçmesin
    SORU: 3,
    GORUNSUN: 0.34,    // örtünün ardındaki nesnenin açıkta kalan en az payı
    OLCEK: { genis: 1.3, dar: 1.25 },   // nesneler çizim boyundan bu kadar büyük durur
  };
  const ORTU = { w: 110, h: 104 };

  /* Tohumlu rastgele (mulberry32): aynı tohum aynı yerleşimi verir. */
  function rng(tohum) {
    let a = tohum >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function karistir(D, r) {
    const K = D.slice();
    for (let i = K.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [K[i], K[j]] = [K[j], K[i]];
    }
    return K;
  }

  const YONLER = ['genis', 'dar'];

  /* Bir vakanın sahnesi. Örtü eşlemesi iki yerleşimde aynıdır: ekran dönünce bulunan ve açılan korunur.
     olcu(ad) → {w, h}: parçanın çizim pikseli ölçüsü ('n_tilki', 'o_orman'). */
  function yerlestir(vaka, salon, nesneler, tohum, olcu) {
    const r = rng(tohum);
    const ob = (olcu && olcu('o_' + vaka.salon)) || ORTU;
    const gizle = vaka.gizle || [];
    const ids = [...Object.keys(vaka.hedef), ...Object.keys(vaka.oteki)].filter((id) => !gizle.includes(id));
    const N = karistir(ids, r).map((id) => {
      const b = (olcu && olcu('n_' + id)) || { w: 88, h: 88 };
      const tur = id === 'gunes' && salon.gok ? 'gok' : nesneler[id][1];
      return { id, ad: nesneler[id][0], tur, hedef: id in vaka.hedef, w: b.w, h: b.h, asili: tur !== 'yer', ortu: -1, yon: 0, P: {} };
    });

    // Örtünün ardına girecekler: en az yarısı; hedeflerin de en az yarısı saklı, en az biri açıkta olsun
    const uygun = N.filter((n) => n.tur === 'yer' || n.tur === 'her');
    const enCok = Math.min(salon.yer.dar.length, 8);
    const istenen = Math.min(enCok, uygun.length, Math.ceil(N.length / 2) + (r() < 0.5 ? 1 : 0));
    const hedefler = uygun.filter((n) => n.hedef);
    const hs = Math.min(hedefler.length - (hedefler.length === vaka_hedefSayisi(vaka) ? 1 : 0), Math.ceil(vaka_hedefSayisi(vaka) / 2) + (r() < 0.4 ? 1 : 0));
    const sakli = hedefler.slice(0, hs);
    // yerde duranlar önce saklanır: havada durabilenler dışarıda kalınca yer noktası yeter
    for (const t of ['yer', 'her']) for (const n of uygun) if (n.tur === t && sakli.length < istenen && !n.hedef) sakli.push(n);
    for (const n of uygun) if (sakli.length < istenen && !sakli.includes(n)) sakli.push(n);

    const acikYer = N.filter((n) => n.tur === 'yer' && !sakli.includes(n));
    const havaSayisi = Math.min(salon.hava.genis.length, salon.hava.dar.length);
    const gezgin = N.filter((n) => (n.tur === 'her' || n.tur === 'hava') && !sakli.includes(n));
    // 'hava' olanlar önce yer bulur, sonra 'her' olanlar; artan 'her' yere iner
    gezgin.sort((a, b) => (a.tur === 'hava' ? 0 : 1) - (b.tur === 'hava' ? 0 : 1));
    const havada = gezgin.slice(0, havaSayisi);
    const yerde = [...sakli, ...acikYer, ...gezgin.slice(havaSayisi)];
    const bosOrtu = Math.max(0, Math.min(8 - sakli.length, 2, Math.min(salon.yer.genis.length, salon.yer.dar.length) - yerde.length));

    const ortu = sakli.map((n, i) => { n.ortu = i; return { nesne: N.indexOf(n), w: ob.w, h: ob.h, P: {} }; });
    for (let i = 0; i < bosOrtu; i++) ortu.push({ nesne: -1, w: ob.w, h: ob.h, P: {} });

    const havaVar = salon.hava.genis.length > 0 || !!salon.gok;
    for (const y of YONLER) {
      const Y = salon.yer[y];
      const ilk = Math.min(...Y.map((p) => p[1]));
      const sec = karistir(Y.map((_, i) => i), r).slice(0, yerde.length + bosOrtu);
      const yon = {};                                            // aynı sıradakiler hep aynı yana taşar: çakışmaz
      yerde.forEach((n, i) => {
        const [x, py] = Y[sec[i]];
        if (!(py in yon)) yon[py] = r() < 0.5 ? -1 : 1;
        const p = { x, y: py, dx: 0, dy: 0 };
        if (n.ortu >= 0) {
          const g = AYAR.GORUNSUN + r() * 0.04;
          const ust = !(havaVar && py === ilk) && r() < 0.34;
          if (ust) p.dy = -Math.max(0, ob.h - 6 + g * n.h - n.h - (n.asili ? 8 : 0));
          else p.dx = yon[py] * (ob.w / 2 + g * n.w - n.w / 2);
          ortu[n.ortu].P[y] = { x, y: py };
        }
        n.P[y] = p;
      });
      for (let i = 0; i < bosOrtu; i++) {
        const [x, py] = Y[sec[yerde.length + i]];
        ortu[sakli.length + i].P[y] = { x, y: py };
      }
      const H = karistir(salon.hava[y].map((_, i) => i), r);
      havada.forEach((n, i) => {
        const [x, py] = salon.hava[y][H[i]];
        n.P[y] = { x, y: py, dx: 0, dy: 0, hava: 1 };
      });
      for (const n of N) if (n.tur === 'gok') n.P[y] = { x: salon.gok[y][0][0], y: salon.gok[y][0][1], dx: 0, dy: 0, hava: 1 };
    }
    return { nesne: N, ortu };
  }
  function vaka_hedefSayisi(v) { return Object.keys(v.hedef).length; }

  /* Nesnenin sahnedeki kutusu. acik: 0 örtünün ardında … 1 ortaya çıkmış. */
  function kutu(n, yon, olcek = 1, acik = 0) {
    const p = n.P[yon], w = n.w * olcek, h = n.h * olcek, q = 1 - acik;
    const cx = p.x + p.dx * q * olcek;
    const alt = p.hava ? p.y + h / 2 : p.y + (p.dy * q - (n.asili ? 8 : 0)) * olcek;
    return { x: cx - w / 2, y: alt - h, w, h, cx, cy: alt - h / 2 };
  }
  function ortuKutu(o, yon, olcek = 1) {
    const p = o.P[yon], w = o.w * olcek, h = o.h * olcek;
    return { x: p.x - w / 2, y: p.y + 6 * olcek - h, w, h, cx: p.x, cy: p.y + 6 * olcek - h / 2 };
  }
  function gorunurPay(n, kapak) {
    const w = Math.max(0, Math.min(n.x + n.w, kapak.x + kapak.w) - Math.max(n.x, kapak.x));
    const h = Math.max(0, Math.min(n.y + n.h, kapak.y + kapak.h) - Math.max(n.y, kapak.y));
    return 1 - (w * h) / (n.w * n.h);
  }

  /* Nesnenin göze görünen dikdörtgeni: örtünün ardındaysa yalnız dışarı taşan parça. */
  function gorunenKutu(D, i, yon, olcek = 1) {
    const n = D.nesne[i], b = kutu(n, yon, olcek, n.acik ? 1 : 0);
    if (n.acik || n.ortu < 0) return b;
    const k = ortuKutu(D.ortu[n.ortu], yon, olcek);
    if (!n.P[yon].dx) return { x: b.x, y: b.y, w: b.w, h: k.y - b.y, cx: b.cx, cy: (b.y + k.y) / 2 };
    const sol = b.cx < k.cx, x = sol ? b.x : k.x + k.w, w = sol ? k.x - b.x : b.x + b.w - x;
    return { x, y: b.y, w, h: b.h, cx: x + w / 2, cy: b.cy };
  }
  /* Dokunulan yer: önce tam üstünde olan, yoksa `pay` kadar yakındaki en yakın nesne ya da kapalı örtü. */
  function vur(D, yon, olcek, sx, sy, pay = 14) {
    let iyi = null, en = pay;
    const uzak = (b, k) => {
      const ex = b.w * k, ey = b.h * k;
      return Math.hypot(Math.max(b.x + ex - sx, 0, sx - (b.x + b.w - ex)), Math.max(b.y + ey - sy, 0, sy - (b.y + b.h - ey)));
    };
    const dene = (tur, i, u) => { if (u < en || (u === en && !iyi)) { en = u; iyi = { tur, i }; } };
    D.nesne.forEach((n, i) => { if (!n.bulundu) dene('nesne', i, uzak(gorunenKutu(D, i, yon, olcek), 0)); });
    D.ortu.forEach((o, i) => { if (!o.acik) dene('ortu', i, uzak(ortuKutu(o, yon, olcek), 0.07)); });
    return iyi;
  }

  /* Sahnenin ekrana oturması: güvenli alan HER en/boy oranında görünür. Resimden geniş tuvalde x eksi olur; iki yan, resmin
     aynadaki devamıyla dolar (cizim.js `zemin`). */
  const GUVEN = { genis: { x: 112, y: 92, w: 1216, h: 760 }, dar: { x: 334, y: 92, w: 772, h: 760 } };
  function gorunum(w, h) {
    const yon = w / h >= GUVEN.genis.w / 900 ? 'genis' : 'dar';       // daha dik tuvalde geniş dizilişin iki ucu kesilirdi
    const g = GUVEN[yon];
    const s = Math.max(Math.min(w / g.w, h / g.h), h / 900);
    const vw = w / s, vh = h / s;
    const x = vw > 1440 ? 720 - vw / 2 : Math.min(Math.max(g.x + g.w / 2 - vw / 2, 0), 1440 - vw);
    const y = Math.min(Math.max(g.y + g.h / 2 - vh / 2, 0), 900 - vh);
    return { yon, s, x, y, w: vw, h: vh, olcek: AYAR.OLCEK[yon] };
  }
  /* Mercek: en az 1,8 kat; küçük ekranda nesne merceğin altında ≥ 74 piksel olur. */
  const mercekKat = (g) => Math.max(1.8, 76 / (84 * g.s * g.olcek));

  /* Seçilebilen her şeyin yeri: görünen nesneler ve kapalı örtüler. */
  function duraklar(D, yon, olcek) {
    const L = [];
    D.nesne.forEach((n, i) => { if (!n.bulundu) { const k = gorunenKutu(D, i, yon, olcek); L.push({ tur: 'nesne', i, x: k.cx, y: k.cy }); } });
    D.ortu.forEach((o, i) => { if (!o.acik) { const k = ortuKutu(o, yon, olcek); L.push({ tur: 'ortu', i, x: k.cx, y: k.cy }); } });
    return L;
  }
  /* Ok tuşu: (x, y)'den o yöndeki en yakın durak. Önce tam o yöndekiler (45° içi), yoksa o yarıdaki en yakını. */
  function komsu(L, x, y, dx, dy) {
    let iyi = null, en = Infinity;
    for (const h of L) {
      const ileri = (h.x - x) * dx + (h.y - y) * dy, yan = Math.abs((h.x - x) * dy + (h.y - y) * dx);
      if (ileri < 8) continue;
      const u = ileri + yan * 1.6 + (yan > ileri ? 2000 : 0);
      if (u < en) { en = u; iyi = h; }
    }
    return iyi;
  }

  function soruSec(vaka, r, sorulan) {
    const S = vaka.sorular.map((_, i) => i);
    const taze = karistir(S.filter((i) => !(sorulan || []).includes(i)), r);
    const eski = karistir(S.filter((i) => (sorulan || []).includes(i)), r);
    return [...taze, ...eski].slice(0, AYAR.SORU).map((i) => {
      const [soru, dogru, yanlis, aciklama] = vaka.sorular[i];
      const sik = karistir([dogru, ...yanlis], r);
      return { no: i, soru, sik, dogru: sik.indexOf(dogru), aciklama };
    });
  }

  const yildiz = (yanlis, dogru) => (yanlis <= 1 && dogru >= 3 ? 3 : yanlis <= 3 && dogru >= 2 ? 2 : 1);
  const puan = (bulunan, dogru, yanlis) => bulunan * 100 + dogru * 50 + Math.max(0, 100 - yanlis * 20);
  /* Vaka açık mı: ilk vaka, önceki vakası kapanmış olan ya da eskiden kapatılmış olan. */
  const acikMi = (V, yildizlar, i) => i === 0 || !!yildizlar[V[i].id] || !!yildizlar[V[i - 1].id];

  /* Tek vakanın durumu. asama: 'ara' → 'gecis' → 'sinav' ⇄ 'cevap' → 'bitti'. Bütün süreler ilerle(dt) ile akar:
     duraklatınca hiçbiri kaybolmaz. */
  /* Yazının okunma süresi: 1 sn bakış + sözcük başına süre, en az OKU_EN_AZ. */
  const okuma = (yazi, sn = AYAR.OKU_SOZCUK) => Math.max(AYAR.OKU_EN_AZ, 1 + yazi.trim().split(/\s+/).length * sn);

  class Vaka {
    constructor(vaka, salon, nesneler, { tohum = 1, olcu = null, sorulan = [] } = {}) {
      this.vaka = vaka;
      this.toplam = vaka_hedefSayisi(vaka);
      const Y = yerlestir(vaka, salon, nesneler, tohum, olcu);
      this.nesne = Y.nesne;
      this.ortu = Y.ortu;
      for (const n of this.nesne) Object.assign(n, { bulundu: false, elendi: false, acik: n.ortu < 0, kilit: 0 });
      for (const o of this.ortu) o.acik = false;
      this.sorular = soruSec(vaka, rng(tohum ^ 0x5bd1e995), sorulan);
      this.asama = 'ara';
      this.yanlis = 0;
      this.bulunan = [];
      this.ipucu = AYAR.IPUCU;
      this.bos = 0;
      this.kalan = 0;
      this.gecti = 0;      // bu aşamada geçen süre
      this.kilit = 0;      // yeni sorunun yanıt almadığı süre
      this.soruNo = 0;
      this.dogru = 0;
      this.secim = -1;
    }

    neden(n) { return n.hedef ? this.vaka.hedef[n.id] : this.vaka.oteki[n.id]; }

    ortuAc(i) {
      const o = this.ortu[i];
      if (!o || o.acik || this.asama !== 'ara') return null;
      o.acik = true;
      if (o.nesne >= 0) Object.assign(this.nesne[o.nesne], { acik: true, kilit: AYAR.ORTU_KILIT });
      return { tur: 'ortu', bos: o.nesne < 0, nesne: o.nesne };
    }

    sec(i) {
      const n = this.nesne[i];
      if (!n || this.asama !== 'ara' || n.bulundu || n.kilit > 0) return null;
      if (n.hedef) {
        n.bulundu = true;
        this.bulunan.push(n.id);
        this.bos = 0;
        if (this.bulunan.length === this.toplam) this.gir('gecis', okuma(this.neden(n)));
        return { tur: 'dogru', n, yazi: this.neden(n), son: this.asama === 'gecis' };
      }
      if (n.elendi) return { tur: 'tekrar', n, yazi: this.neden(n) };   // aynı yanlış iki kez sayılmaz
      n.elendi = true;
      this.yanlis++;
      return { tur: 'yanlis', n, yazi: this.neden(n) };
    }

    ipucuVer(r = Math.random) {
      if (this.asama !== 'ara' || this.ipucu <= 0) return -1;
      const H = this.nesne.map((n, i) => i).filter((i) => this.nesne[i].hedef && !this.nesne[i].bulundu);
      if (!H.length) return -1;
      this.ipucu--;
      return H[Math.floor(r() * H.length)];
    }

    cevapla(k) {
      if (this.asama !== 'sinav') return null;
      if (this.kilit > 0) { this.kilit = Math.max(this.kilit, Math.min(AYAR.SORU_KILIT, AYAR.SORU_KILIT_COK - this.gecti)); return null; }
      const s = this.sorular[this.soruNo];
      if (!(k >= 0 && k < s.sik.length)) return null;
      const dogru = k === s.dogru;
      this.secim = k;
      if (dogru) this.dogru++;
      this.gir('cevap', dogru ? okuma('Doğru! ' + s.aciklama) : okuma(`Doğrusu: ${s.sik[s.dogru]}. ${s.aciklama}`, AYAR.OKU_YANLIS));
      return { dogru, dogruSik: s.dogru, aciklama: s.aciklama };
    }

    gir(asama, kalan) { this.asama = asama; this.kalan = kalan; this.gecti = 0; }

    /* Okuyan çocuk beklemez: dokununca açıklama ya da son gerekçe geçilir. */
    gec() { if ((this.asama === 'cevap' || this.asama === 'gecis') && this.gecti >= AYAR.GEC_KILIT) this.kalan = 0; }

    /* Oyun saatini ilerletir; olan biteni sırayla döndürür. */
    ilerle(dt) {
      const O = [];
      this.gecti += dt;
      if (this.asama === 'ara') {
        for (const n of this.nesne) if (n.kilit > 0) n.kilit -= dt;
        const once = this.bos;
        this.bos += dt;
        if (Math.floor(once / AYAR.KIPIR) < Math.floor(this.bos / AYAR.KIPIR)) {
          const n = this.nesne.find((m) => m.hedef && !m.bulundu);
          if (n) O.push({ tur: 'kipir', nesne: this.nesne.indexOf(n) });
        }
      } else if (this.asama === 'sinav') {
        this.kilit = Math.max(0, this.kilit - dt);
      } else if (this.asama === 'gecis' || this.asama === 'cevap') {
        this.kalan -= dt;
        if (this.kalan <= 0) {
          this.secim = -1;
          if (this.asama === 'cevap') this.soruNo++;
          if (this.soruNo >= this.sorular.length) { this.gir('bitti', 0); O.push({ tur: 'bitti' }); }
          else { this.gir('sinav', 0); this.kilit = AYAR.SORU_KILIT; O.push({ tur: 'soru', no: this.soruNo }); }
        }
      }
      return O;
    }

    get yildiz() { return yildiz(this.yanlis, this.dogru); }
    get puan() { return puan(this.bulunan.length, this.dogru, this.yanlis); }
  }

  return { AYAR, ORTU, GUVEN, rng, karistir, yerlestir, kutu, ortuKutu, gorunenKutu, gorunurPay, vur, duraklar, komsu, gorunum, mercekKat, soruSec, yildiz, puan, acikMi, okuma, Vaka };
});
