/* ============================================
   Kelime Canavarları — akış: ev → oda (öğün) → büyüme → ev; çatı katında arkadaşlık partisi, albüm
   --------------------------------------------
   Süre yok: hiçbir soru kendiliğinden yanlış sayılmaz. Bütün beklemeler oyun saatiyle (sonra) yürür; sekme gizlenince ya da
   mola verilince saat durur. Kurallar js/motor.js'te; buradaki G yalnız ekranda olanı tutar.
   ============================================ */
/* global EduKit, Ciz, Motor, Kelimeler */
'use strict';

const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  /** Beklemesiz yazar (window.storage değil): sayfa kapanırken de çağrılır, çerçeve sökülünce söz (Promise) artık çalışmaz */
  submitScore(p) {
    try {
      const q = JSON.parse(localStorage.getItem(this.QUEUE_KEY) || '[]');
      q.push({ ...p, ts: Date.now() });
      while (q.length > 50) q.shift();
      localStorage.setItem(this.QUEUE_KEY, JSON.stringify(q));
    } catch (e) { /* depolama kapalı */ }
  },
};

/* ── Kayıt ── */
const SAVE_KEY = 'kelimecanavar_save';
let S = Motor.kayit(null), yuklendi = false;
function persist() { if (yuklendi) { try { window.storage.set(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* depolama kapalı */ } } }

/* ── Durum ── */
const $ = (id) => document.getElementById(id);
const cv = $('sahne'), c2 = cv.getContext('2d'), K = Kelimeler.KELIME, IKON = '../../assets/images/oyun/kelime-canavarlari/';
const AZ = window.matchMedia('(prefers-reduced-motion: reduce)');
const G = { ekran: 'ev', kat: null, yakin: 0, doydu: false, O: null, kilit: true, durdu: false, t: 0, nesil: 0, genis: true, monlar: [], tore: null, gecis: null, parti: null, son: {}, sonraki: null };
let W = 0, H = 0, DPR = 1, EVY = null, ODA = null, IS = [], evResim = null, evImza = '';

const sonra = (sn, fn) => { IS.push({ kalan: sn, fn, nesil: G.nesil }); };
function saat(dt) {
  const L = IS; IS = [];
  for (const i of L) { if (i.nesil !== G.nesil) continue; i.kalan -= dt; if (i.kalan > 0) IS.push(i); else i.fn(); }
}

/* ── Ses ── */
const Ses = {
  cal: (L, tip, v) => L.forEach(([f, t, d]) => EduKit.tone(f, d || 0.14, tip || 'triangle', v || 0.06, t)),
  dokun() { EduKit.audio.init(); this.cal([[520, 0, 0.07]], 'sine'); },      // her düğme önce buraya gelir: ses bağlamı burada açılır
  dogru() { this.cal([[660, 0], [880, 0.09], [1175, 0.18, 0.22]]); },
  oldu() { this.cal([[587, 0], [784, 0.1, 0.2]], 'sine', 0.05); },            // ikinci denemede bilince: daha sakin, ama sessiz değil
  yanlis() { this.cal([[300, 0, 0.16], [250, 0.13, 0.2]], 'sine', 0.05); },
  kitir() { for (let i = 0; i < 4; i++) this.cal([[210 + 60 * (i % 2), 0.13 * i, 0.05], [420 - 40 * i, 0.13 * i + 0.03, 0.04]], 'square', 0.022); },
  dolu() { this.cal([[190, 0, 0.16], [150, 0.12, 0.24]], 'sawtooth', 0.03); this.cal([[523, 0.45], [659, 0.55], [784, 0.65], [1047, 0.75, 0.3]]); },
  buyu() { this.cal([[392, 0], [523, 0.12], [659, 0.24], [784, 0.36], [1047, 0.48, 0.2], [1319, 0.62, 0.5]], 'triangle', 0.08); },
  catir() { this.cal([[900, 0, 0.04], [700, 0.06, 0.04], [1100, 0.14, 0.05]], 'square', 0.03); },
};
/** İngilizce okuma: yalnız cihazın kendi sesi varsa (uzak sesler metni sunucuya yollar) */
function ingilizSes() {
  try { return ('speechSynthesis' in window) ? window.speechSynthesis.getVoices().find((v) => /^en/i.test(v.lang) && v.localService) || null : null; } catch (e) { return null; }
}
function oku(yazi) {
  const v = ingilizSes();
  if (!v) return;
  try { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(yazi); u.lang = v.lang; u.voice = v; u.rate = 0.8; window.speechSynthesis.speak(u); } catch (e) { /* okuma isteğe bağlı */ }
}

/* ── Küçük DOM yardımcıları ── */
function oge(ad, sinif, yazi) { const e = document.createElement(ad); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; return e; }
const LEKE = 'M50 8c13-5 19 7 28 9s15 9 11 20 8 16 2 27-15 6-21 16-17 14-26 6-18 2-27-6-2-16-8-25-3-18 6-24 5-15 14-17 11-2 21-6z';
/** İkonun adresi; rengi değişecekse (Kelimeler.BOYA) dosya bir kez okunur, boyanmış hâli saklanır */
const BOYALI = {};
function ikonAdres(ad) {
  const yol = IKON + 'kelime/' + ad + '.svg';
  if (!Kelimeler.BOYA[ad]) return Promise.resolve(yol);
  return BOYALI[ad] || (BOYALI[ad] = fetch(yol).then((y) => (y.ok ? y.text() : Promise.reject(new Error(y.status)))).then((s) => 'data:image/svg+xml,' + encodeURIComponent(Kelimeler.boya(ad, s))).catch(() => { delete BOYALI[ad]; return yol; }));
}
/** Resim önden iner (odaya girince), sorusu gelince hazır olur */
const onden = (id) => { const k = K[id]; if (k.ikon) ikonAdres(k.ikon).then((a) => { new Image().src = a; }); };
/** Kelimenin resmi: ikon, boya lekesi ya da Zıp'ın halkalı yakın resmi. hazir: resim görününce (ya da yerine Türkçesi yazılınca) çözülen söz */
function kelimeResim(id, boy) {
  const k = K[id], d = oge('span', 'resim iniyor');
  let indi = Promise.resolve(true);
  if (k.ikon) {
    const r = new Image(); r.alt = ''; r.draggable = false; d.appendChild(r);
    indi = new Promise((tamam) => { r.onload = () => tamam(true); r.onerror = () => tamam(false); ikonAdres(k.ikon).then((a) => { r.src = a; }); });
  } else if (k.renk) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', 'boya');
    for (const [p, r, kal] of [[LEKE, k.renk, 4], ['M30 34c5-8 13-12 20-12', 'none', 5]]) {
      const y = document.createElementNS(NS, 'path');
      y.setAttribute('d', p); y.setAttribute('fill', r); y.setAttribute('stroke', r === 'none' ? 'rgba(255,255,255,.75)' : 'rgba(59,43,82,.45)'); y.setAttribute('stroke-width', kal); y.setAttribute('stroke-linecap', 'round');
      s.appendChild(y);
    }
    d.appendChild(s);
  } else if (k.halka) { const c = Ciz.vucut(k.halka, boy || 120); d.appendChild(c); indi = c.hazir; }
  d.yaz = () => {                                                  // resim inmedi: boş kart yanıtlanamaz, yerine Türkçesi yazar
    if (!d.classList.contains('iniyor')) return;
    const y = oge('span', '', k.tr);
    d.className = 'resim yazili'; d.replaceChildren(y);
    const kap = d.closest('.kart, #balon');                         // y en uzun kelimesi kadar geniştir: kart dar gelirse yazı küçülür
    for (let f = 22; kap && f > 11 && y.offsetWidth > kap.clientWidth - 14; f--) d.style.fontSize = f - 1 + 'px';
  };
  d.hazir = indi.then((v) => { if (v) d.classList.remove('iniyor'); else d.yaz(); });
  return d;
}

/* ── Yerleşim ── */
const yumusa = (u) => u * u * (3 - 2 * u);
function yerles() {
  W = window.innerWidth; H = window.innerHeight; DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  G.genis = W / H > 1.05; G.kisa = G.genis && H < 400;              // yatay telefon: üst çubuk yalnız sol yarıda, kartlara boydan boya yer kalır
  document.body.classList.toggle('genis', G.genis); document.body.classList.toggle('dik', !G.genis); document.body.classList.toggle('kisa', G.kisa);
  EVY = Ciz.evYer(W, H, G.genis ? (H < 480 ? 4 : 50) : 58, G.genis ? 6 : Math.max(8, Math.min(120, H * 0.09)));
  evImza = '';
  document.documentElement.style.setProperty('--ks', Math.round(EVY.oda[0].w / 13) + 'px');
  [...$('odalar').children].forEach((b, i) => kutula(b, EVY.oda[i]));
  kutula($('cati'), EVY.cati);
  EVY.etiket = $('odalar').firstChild ? $('odalar').firstChild.firstChild.offsetHeight + 5 : 30;
  odaYerles(); kartYerles();
}
function kutula(b, r) { b.style.left = r.x + 'px'; b.style.top = r.y + 'px'; b.style.width = r.w + 'px'; b.style.height = r.h + 'px'; }

/** ODA: odanın ve canavarın ekrandaki yeri. Dik ekranda kutlama ve doyma anında kartların yeri boşalır: oda bütün ekrana yayılır (yakin 0 → 1) */
function odaYerles() {
  const st = document.documentElement.style, cati = G.kat === 'cati';
  G.boy = G.genis ? Math.max(1, Math.min(1.6, H / 800)) : 1;      // büyük pencerede (akıllı tahta) balon, kartlar ve yazılar da büyür
  st.setProperty('--bk', G.boy);
  if (G.genis) {
    const k = Math.max(W / 600, H / 320) * 1.14, mx = W * 0.265;
    ODA = { k, alt: H, cx: Math.max(W - 300 * k, Math.min(300 * k, mx + 40 * k)), mx, my: H - 24 * k, yuk: H - 74, gen: W * 0.45, esya: [Math.max(W * 0.065, 24 * k), W * 0.445] };
    st.setProperty('--sol', '49%');
  } else {
    const p = Math.round(H * (H < 660 ? Math.max(0.36, 0.44 - 0.0009 * Math.max(0, 570 - H)) : 0.47)), alt = p + 52, k = Math.max(W / 600, alt / 320), alt2 = H * 0.86, k2 = Math.max(W / 600, alt2 / 320), u = yumusa(G.yakin), ara = (a, b) => a + (b - a) * u;
    ODA = { k: ara(k, k2), alt: ara(alt, alt2), cx: ara(W / 2 - (cati ? 84 * k : 0), W / 2 - (cati ? 146 * k2 : 0)), mx: W / 2, my: ara(Math.min(alt - 24 * k, p - 15), alt2 - 26 * k2), yuk: ara(p - 76, H * 0.56), gen: W * 0.88, p };
    st.setProperty('--panel', p + 'px');
  }
  monYerles();
}
/** Canavarların yeri ve boyu: ekrana göre; büyüdükçe gerçekten irileşir */
function monYerles() {
  const n = G.monlar.length;
  G.monlar.forEach((m, i) => {
    const boy = m.e ? Ciz.BOY[m.e - 1] : Ciz.YUM_BOY, en = m.e ? [128, 165, 205][m.e - 1] : 60, oran = m.e ? [0.62, 0.74, 0.88][m.e - 1] : 0.58;
    m.k = Math.min(ODA.yuk * (G.genis ? oran * 0.9 : oran) / boy, ODA.gen / n / en * (n > 1 ? 1.12 : 1));
    m.x = ODA.mx + (n > 1 ? (i ? 1 : -1) * ODA.gen * 0.25 : 0); m.y = ODA.my;
  });
}

/* ── Canavarın hareketi ── */
const yeniMon = (kat, e, resim) => ({ kat, e, resim: resim || Motor.TUR[kat].resim, x: 0, y: 0, k: 1, ex: 1, yuz: null, kol: [0.35, 0.35], kolH: 0.35, zip: 0, vz: 0, don: 0, salla: 0, cigne: 0, mutlu: 0, saril: 0, gorun: 1, kirp: 2 + Math.random() * 3, faz: Math.random() * 6 });
function monAdim(m, dt) {
  m.kirp -= dt; if (m.kirp < -0.13) m.kirp = 2 + Math.random() * 3.5;
  m.vz -= 900 * dt; m.zip += m.vz * dt;
  if (m.zip <= 0) { if (m.vz < -140) m.ex = 1.10; m.zip = 0; m.vz = m.mutlu > 0 ? 190 : 0; }
  m.ex += (1 - m.ex) * Math.min(1, dt * 9);
  for (const a of ['cigne', 'mutlu', 'salla', 'saril']) m[a] = Math.max(0, m[a] - dt);
  const s = Math.sin(G.t * 2.1 + m.faz);
  let h = 0.35 + 0.07 * s;
  if (m.saril > 0) h = -0.62; else if (m.mutlu > 0) h = 2.35 + 0.25 * Math.sin(G.t * 13); else if (m.salla > 0) h = 0.12; else if (m.kolH > 1) h = m.kolH + 0.12 * Math.sin(G.t * 6);
  for (const i of [0, 1]) m.kol[i] += (h - m.kol[i]) * Math.min(1, dt * 11);
  m.don = m.salla > 0 ? 0.11 * Math.sin(m.salla * 20) * Math.min(1, m.salla * 3) : (m.mutlu > 0 ? 0.05 * Math.sin(G.t * 9) : 0.012 * s);
}
function monCiz(m) {
  const cig = m.cigne > 0, nefes = 0.012 * Math.sin(G.t * 2.4 + m.faz), c = cig ? 0.05 * Math.sin(m.cigne * 26) : 0;
  const yuz = cig ? (Math.sin(m.cigne * 26) > 0 ? 'ac' : null) : (m.mutlu > 0 || m.saril > 0 ? 'mutlu' : m.yuz);
  const d = { zip: m.zip / m.k, don: m.don, ex: m.ex * (1 - nefes + c) * m.gorun, ey: (2 - m.ex) * (1 + nefes - c) * m.gorun, yuz, kirp: m.kirp < 0, kol: m.kol, catlak: m.catlak };
  if (m.e) Ciz.canavar(c2, m.resim, m.e - 1, m.x, m.y, m.k, d); else Ciz.yumurta(c2, m.resim, m.x, m.y, m.k, d);
}
const agizYer = (m) => { const q = m.e ? Ciz.CAPA[`${m.resim}_${m.e - 1}`] : null; return { x: m.x, y: m.y - (q ? q[2] : 2.5) * 9.9 * m.k }; };

/* ── Ev ── */
function evKur() {
  const o = $('odalar');
  o.textContent = '';
  Motor.KATLAR.forEach((kat) => {
    const b = oge('button', 'odaKapi'), e = oge('span', 'etiket'), cb = oge('span', 'cubuk');
    b.type = 'button'; b.dataset.kat = kat; cb.appendChild(oge('i')); e.append(oge('span', 'odaAd'), cb); b.appendChild(e);
    b.addEventListener('click', () => odaAc(kat));
    o.appendChild(b);
  });
}
function evYaz() {
  const ilk = Motor.KATLAR.every((k) => !S.counts[k]) && !Object.keys(S.bilgi).length;
  [...$('odalar').children].forEach((b, i) => {
    const kat = b.dataset.kat, t = Motor.TUR[kat], p = Motor.ilerleme(S, kat);
    b.querySelector('.odaAd').textContent = p.evre ? t.ad : t.oda;
    b.querySelector('i').style.width = Math.round(p.oran * 100) + '%';
    b.setAttribute('aria-label', `${t.oda} odası: ${p.evre ? `${t.ad}, ${Motor.EVRE_AD[p.evre]} canavar` : 'uyuyan yumurta'}${p.hedef ? `, ${p.n} / ${p.hedef}` : ', en büyük hâli'}`);
    b.classList.toggle('isaret', ilk && i === 0);
  });
  $('albumSayi').textContent = Motor.albumSayi(S) + '/24';
  const n = Motor.PARTILER.filter((p) => Motor.hazir(S, p) && !S.hybrids.includes(p)).length;
  $('partiRozet').hidden = !n; $('partiRozet').textContent = n;
  $('cati').setAttribute('aria-label', n ? `Arkadaşlık partisi: ${n} parti hazır` : 'Arkadaşlık partisi');
  evImza = '';
}
/** Menüde gereken resimler: ev, odalar, içindekilerin küçük resmi */
function evIste() {
  const L = [EVY.E.ad, 'ay', 'bulut_0', 'bulut_1', 'zip_salla_0', 'zip_salla_1'];
  for (const k of Motor.KATLAR) { const e = Motor.evre(S, k), r = Motor.TUR[k].resim; L.push(...Ciz.odaParca(k, e), ...(e ? [`${r}_${e - 1}`, `${r}_${e - 1}_kol`, `${r}_${e - 1}_mutlu`] : ['yum_' + r, `yum_${r}_uyu`])); }
  return Ciz.hepsi(L);
}
function evSahne() {
  const Y = EVY, k = Y.k;
  Ciz.gece(c2, W, H, G.t, Y.taban + 14 * k);
  // Zıp: evin yanında yer varsa el sallar
  const yan = W - Y.sag, zk = yan > 84 ? Math.min(2.2, yan / 62) : 0;
  if (!zk && H - Y.taban - 36 * k > 58) {                          // telefonda bahçenin önünde durur
    const z2 = Math.min(1.3, (H - Y.taban - 30 * k) / 84), zy = H - 12;
    G.zip = () => { Ciz.golge(c2, W * 0.83, zy, 17 * z2, 0.3); Ciz.tek(c2, 'zip_salla_' + (Math.floor(G.t * 3) % 2), W * 0.83, zy, z2); };
  } else G.zip = null;
  if (zk) { Ciz.golge(c2, W - yan * 0.52, Y.taban + 20 * k, 17 * zk, 0.3); Ciz.tek(c2, 'zip_salla_' + (Math.floor(G.t * 3) % 2), W - yan * 0.52, Y.taban + 20 * k, zk); }
  // Odalar değişmedikçe tek resimde durur (telefonda pil ve hız)
  const imza = [W, H, DPR, Ciz.inen.size, ...Motor.KATLAR.map((x) => S.counts[x])].join();
  if (imza !== evImza) {
    evImza = imza;
    evResim = evResim || document.createElement('canvas'); evResim.width = cv.width; evResim.height = cv.height;
    const g = evResim.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0);
    Y.oda.forEach((r, i) => {
      const kat = Motor.KATLAR[i], e = Motor.evre(S, kat), ok = Math.max(r.w / 600, r.h / 320);
      g.save(); g.beginPath(); g.rect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); g.clip();
      Ciz.oda(g, kat, e, r.x + r.w / 2, r.y + r.h, ok, 0);
      const gl = g.createRadialGradient(r.x + r.w / 2, r.y + r.h * 0.5, r.h * 0.2, r.x + r.w / 2, r.y + r.h * 0.5, r.w * 0.75), a = [0.44, 0.24, 0.12, 0][e];   // büyüdükçe oda aydınlanır
      gl.addColorStop(0, `rgba(64,48,120,${a * 0.35})`); gl.addColorStop(1, `rgba(64,48,120,${a})`); g.fillStyle = gl; g.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
      g.restore();
    });
  }
  c2.drawImage(evResim, 0, 0, W, H);
  Y.oda.forEach((r, i) => {
    const kat = Motor.KATLAR[i], e = Motor.evre(S, kat), t = Motor.TUR[kat], ok = r.h / 320, x = r.x + r.w / 2, y = r.y + r.h - Math.max(26 * ok, Y.etiket), s = Math.sin(G.t * 2.2 + i * 1.7);
    if (e) {
      const mk = ok * [1.62, 1.42, 1.26][e - 1], z = Math.max(0, Math.sin(G.t * 1.3 + i * 2.1) - 0.93) * 190 * ok;
      const kol = z ? 2.2 : 0.35 + 0.08 * s;
      Ciz.canavar(c2, t.resim, e - 1, x, y, mk, { zip: z / mk, don: 0.014 * Math.sin(G.t * 1.1 + i), ex: 1 - 0.013 * s, ey: 1 + 0.013 * s, yuz: z ? 'mutlu' : null, kirp: (G.t + i * 1.37) % (3.1 + i * 0.4) < 0.13, kol: [kol, kol] });
    } else {
      const kip = !S.counts[kat] && i === 0 ? 0.11 : 0.05, q = Math.sin(G.t * 0.9 + i * 1.9);
      Ciz.yumurta(c2, t.resim, x, y, ok * 2.0, { don: q > 0.6 ? kip * Math.sin(G.t * 11) : 0, ex: 1 - 0.01 * s, ey: 1 + 0.01 * s, yuz: 'uyu', catlak: S.counts[kat] / 5 });
    }
  });
  if (!Ciz.tek(c2, Y.E.ad, Y.cx, Y.taban, k)) { c2.strokeStyle = '#8a56a0'; c2.lineWidth = 12 * k; Y.oda.forEach((r) => c2.strokeRect(r.x - 6 * k, r.y - 6 * k, r.w + 12 * k, r.h + 12 * k)); }
  if (G.zip) G.zip();
}

/* ── Oda sahnesi ── */
function odaSahne(dt) {
  const e = G.kat === 'cati' ? 3 : G.odaEvre;
  const hedef = G.tore || G.doydu ? 1 : 0;
  if (G.yakin !== hedef) { G.yakin = AZ.matches ? hedef : Math.max(0, Math.min(1, G.yakin + (hedef ? dt : -dt) / 0.55)); if (!G.genis) odaYerles(); }
  Ciz.oda(c2, G.kat, e, ODA.cx, ODA.alt, ODA.k, G.t, H, ODA.esya);
  G.monlar.forEach((m) => monAdim(m, dt));
  if (G.tore) toreAdim(dt); else G.monlar.forEach(monCiz);
}

/* ── Geçiş: odaya yaklaş / evden uzaklaş ── */
function gecisBasla(yon, r, bitince) {
  if (AZ.matches) { G.gecis = null; bitince(); return; }
  G.gecis = { yon, r, t: 0, bitince };
}
function gecisCiz(dt) {
  const g = G.gecis; g.t = Math.min(1, g.t + dt / 0.5);
  const u = yumusa(g.yon > 0 ? g.t : 1 - g.t), s = 1 + (Math.max(W / g.r.w, H / g.r.h) - 1) * u, gx = g.r.x + g.r.w / 2, gy = g.r.y + g.r.h / 2;
  c2.save(); c2.translate(gx + (W / 2 - gx) * u, gy + (H / 2 - gy) * u); c2.scale(s, s); c2.translate(-gx, -gy); evSahne(); c2.restore();
  if (u > 0.55 && G.kat) { c2.save(); c2.globalAlpha = (u - 0.55) / 0.45; odaSahne(0); c2.restore(); }
  if (g.t >= 1) { G.gecis = null; g.bitince(); }
}

/* ── Odaya giriş / çıkış ── */
function odaHazirla(kat) {
  const e = Motor.evre(S, kat), r = Motor.TUR[kat].resim;
  G.kat = kat; G.odaEvre = e; G.monlar = [yeniMon(kat, e)]; G.yakin = 0; G.doydu = false;
  G.monlar[0].catlak = e ? 0 : S.counts[kat] / 5;
  Ciz.hepsi([...Ciz.odaParca(kat, e), ...(e ? Ciz.parcalar(`${r}_${e - 1}`) : Ciz.yumurtaParca(r))])
    .then(() => { if (e < 3) Ciz.hepsi(Ciz.parcalar(`${r}_${e}`)); });                                   // sıradaki hâli önceden insin
  if (kat === 'body') Ciz.hepsi(['vucut_zip', 'v_zip_vur']);
  Kelimeler.KAT[kat].forEach(onden);
  odaYerles();
}
function odaAc(kat) {
  if (G.ekran !== 'ev' || G.gecis) return;
  Ses.dokun();
  G.ekran = 'oda'; G.nesil++; G.parti = null;
  odaHazirla(kat); evGoster(false);
  gecisBasla(1, EVY.oda[Motor.KATLAR.indexOf(kat)], () => { odaGoster(true); ogunBasla(); });
}
function evGoster(v) { $('ev').classList.toggle('gizli', !v); $('ev').inert = !v; }
function odaGoster(v) { $('oda').hidden = !v; $('oda').classList.toggle('gizli', !v); $('masa').classList.add('sakla'); }

function eveDon() {
  if (G.ekran === 'ev' || G.gecis) return;
  const O = G.O, kat = G.kat;
  if (O && O.tur === 'ogun' && !G.tore && O.dogru > 0) sonucYaz(O);
  // öğün yarıda bırakıldı ama canavar büyüdüyse kutlama atlanmaz
  if (O && O.tur === 'ogun' && !G.tore && Motor.evre(S, kat) > G.odaEvre) { G.nesil++; tanitKapat(); toreBasla(); return; }
  if (O && O.tur === 'parti' && !G.tore && O.gonderildi) { G.nesil++; partiBitti(); return; }      // parti bitti, arkadaş kapıda: o da atlanmaz
  G.nesil++; G.tore = null; G.O = null; G.kilit = true; tanitKapat();
  $('duyuru').classList.remove('show'); odaGoster(false);
  G.ekran = 'ev'; evYaz(); evIste();
  gecisBasla(-1, kat === 'cati' ? EVY.cati : EVY.oda[Motor.KATLAR.indexOf(kat)], () => {
    G.kat = null; G.monlar = []; evGoster(true);
    const b = kat === 'cati' ? $('cati') : $('odalar').children[Motor.KATLAR.indexOf(kat)];
    b.focus({ preventScroll: true });
    if (Motor.albumSayi(S) === 24 && !S.profesor) profesor();
  });
}

/* ── Öğün ── */
function ogunBasla() {
  const kat = G.kat;
  G.doydu = false;
  G.O = Motor.ogunKur(S, kat, Math.random, G.son[kat]);
  G.son[kat] = G.O.kuyruk.slice();
  noktaKur(); buyumeYaz(); soruGetir();
}
function soruGetir() {
  const O = G.O, q = Motor.soruKur(S, O, Math.random);
  if (!q) { if (O.tur === 'parti') partiBitti(); else ogunBitti(); return; }
  G.kilit = true;
  if (q.yeni) tanit(q.id, () => soruGoster(q)); else soruGoster(q);
}
/** Yeni kelime önce tanıtılır: resim + İngilizcesi + Türkçesi; dokununca geçer */
function tanit(id, bitince) {
  const k = K[id], r = $('tanitResim');
  Motor.tanitildi(S, id); persist();
  r.textContent = ''; if (k.resimli) r.appendChild(kelimeResim(id, 150)).hazir.then(() => { if (r.querySelector('.yazili')) $('tanitKart').classList.add('resimsiz'); });   // Türkçesi zaten altta yazar
  $('tanitKart').classList.toggle('resimsiz', !k.resimli);
  $('tanitEn').textContent = k.en; $('tanitTr').textContent = k.tr;
  const b = $('tanitKart'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  $('tanit').classList.add('show'); b.focus({ preventScroll: true });
  if (G.monlar[0]) G.monlar[0].yuz = null;
  G.tanitBitir = () => { G.tanitBitir = null; $('tanit').classList.remove('show'); bitince(); };
  const no = (G.tanitNo = (G.tanitNo || 0) + 1);
  sonra(k.resimli ? 1.7 : 2.0, () => { if (G.tanitBitir && G.tanitNo === no) G.tanitBitir(); });
  oku(k.en);
}
function tanitKapat() { G.tanitBitir = null; $('tanit').classList.remove('show'); }

const ISTEK = { resim: ['Acıktım! Canım bunu istiyor:', 'Bana bunu verir misin?', 'Hangisi bu?'], yazi: ['Bunun İngilizcesi hangisi?'], ceviri: ['İngilizcesi hangisi?'], harf: ['Eksik harfi bulur musun?'] };
const okuDugme = (v) => { $('oku').hidden = !v; $('balon').classList.toggle('sesli', !!v); };
function soruGoster(q) {
  const k = K[q.id], s = $('soru'), kr = $('kartlar'), harf = q.bicim === 'harf', kelimeli = q.bicim === 'yazi' || q.bicim === 'ceviri';
  $('istek').textContent = G.O.tekrarda ? 'Bir daha deneyelim:' : ISTEK[q.bicim][(G.O.gecen + q.id.length) % ISTEK[q.bicim].length];
  s.textContent = ''; s.className = ''; s.style.fontSize = $('balon').style.minHeight = '';
  if (q.bicim === 'resim') { const b = oge('span', '', k.en); b.lang = 'en'; s.appendChild(b); }
  else if (q.bicim === 'ceviri') { s.textContent = k.tr; }
  else {
    if (k.resimli) s.appendChild(kelimeResim(q.id, 130));
    if (harf) {
      const b = oge('span'); b.lang = 'en';
      [...k.en].forEach((h, i) => b.appendChild(i === q.delik ? oge('span', 'delik', '?') : document.createTextNode(h)));
      if (!k.resimli) b.appendChild(oge('small', '', k.tr));
      s.appendChild(b); s.setAttribute('aria-label', `${k.tr}: ${[...k.en].map((h, i) => (i === q.delik ? 'boşluk' : h)).join(' ')}`);
    }
  }
  if (!harf) s.removeAttribute('aria-label');
  s.classList.toggle('uzun', s.textContent.length > 11);
  kr.textContent = ''; kr.className = kelimeli ? 'kelimeli' : harf ? 'harfli' : '';
  q.secenek.forEach((o, i) => {
    const b = oge('button', 'kart'); b.type = 'button'; b.dataset.i = i;
    if (q.bicim === 'resim') { b.appendChild(kelimeResim(o, 130)); b.setAttribute('aria-label', K[o].tr); }
    else { const y = oge('span', '', harf ? o : K[o].en); y.lang = 'en'; b.appendChild(y); }
    b.appendChild(oge('b', 'tus', String(i + 1))).setAttribute('aria-hidden', 'true');
    surukle(b, i); kr.appendChild(b);
  });
  okuDugme(q.bicim === 'resim' && ingilizSes());
  noktaYaz(); kartYerles();
  $('masa').classList.remove('sakla');
  G.monlar.forEach((m) => { m.yuz = null; m.kolH = 1.05; });
  sonra(0.9, () => { G.monlar.forEach((m) => { m.kolH = 0.35; }); });
  // tanıtım kartına çift dokunan ya da kart kapanırken dokunan çocuk altta beliren resmi seçmiş olmasın
  kr.style.animation = 'none'; void kr.offsetWidth; kr.style.animation = '';
  G.kilit = true;
  // yavaş ağ: resimler görünmeden kart açılmaz; 5 sn'de inmeyenin yerine Türkçesi yazar, soru yine yanıtlanır
  const R = [...document.querySelectorAll('#soru .resim, #kartlar .resim')], bas = G.t;
  let hazir = false; Promise.all(R.map((r) => r.hazir)).then(() => { hazir = true; });
  const bak = () => { if (!hazir && G.t - bas < 5) { sonra(0.1, bak); return; } if (!hazir) R.forEach((r) => r.yaz()); G.kilit = false; };
  sonra(0.4, bak);
}
/** Kart boyu: balon ve tepsi gerçekten ölçülür, kalan yere göre kartlar büyür; dar telefonda bile 3 resim yan yana en az 88 px */
function kartYerles() {
  const kr = $('kartlar'), n = kr.children.length, q = G.O && G.O.soru, kok = document.documentElement.style;
  if (!n || !q) return;
  const kelimeli = q.bicim === 'yazi' || q.bicim === 'ceviri', harf = q.bicim === 'harf', kisa = H < 480;
  kok.setProperty('--sr', Math.round(kisa ? 58 : G.genis ? Math.min(150 * G.boy, H * 0.17) : Math.min(100, H * 0.105)) + 'px');
  // en uzun kelimenin 17 px'teki gerçek eni: yan yana üç karta sığmıyorsa (568 px'lik yatay telefon) kartlar 2 + 1 dizilir, yazı küçülmez
  let en17 = 0;
  if (kelimeli) for (const y of kr.querySelectorAll('.kart > span[lang]:not(.anlam)')) { y.parentNode.style.fontSize = '17px'; en17 = Math.max(en17, y.getBoundingClientRect().width); }
  const gen = kr.clientWidth, ara = H < 520 ? 8 : 11, uc = G.genis && gen > 230, ikili = kelimeli && n === 3 && uc && en17 > (gen - ara * 2) / 3 - 10;
  const sut = harf ? 4 : kelimeli ? (n === 3 && !ikili ? (uc ? 3 : 1) : 2) : 3, sat = Math.ceil(n / sut), kw = (gen - ara * (sut - 1)) / sut;
  kr.classList.toggle('ikili', ikili);
  kr.style.setProperty('--n', sut); kr.style.setProperty('--kn', sut); kr.style.gap = ara + 'px';
  const bal = $('balon').offsetHeight, yer = G.kisa ? H - 16 - bal - 8 - 45 : G.genis ? H - 66 - 14 - bal - Math.max(10, Math.min(26, H * 0.03)) - 62 : H - ODA.p - bal + 10 - 26 - 29 - 20;
  const ust = kelimeli ? (sat > 1 ? 104 : 120) * G.boy : harf ? 130 * G.boy : Math.min(210 * G.boy, kw * 1.12);
  const kh = Math.max(46, Math.min(ust, (yer - ara * (sat - 1)) / sat)), enUzun = Math.max(...q.secenek.map((o) => (harf ? 1 : K[o].en.length)));
  kr.style.setProperty('--kb', Math.round(kh) + 'px'); kr.style.setProperty('--kr', Math.round(Math.min(kw - 14, kh - 14)) + 'px');
  [...kr.children].forEach((b) => { b.style.fontSize = kelimeli ? Math.floor(Math.min(Math.max(17, Math.min(34 * G.boy, kh * 0.52, (kw - 22) / (enUzun * 0.58))), en17 ? 17 * (kw - 10) / en17 : 34 * G.boy)) + 'px' : ''; });
}

/* ── Kart: dokun ya da ağzına sürükle ── */
function surukle(b, i) {
  let bas = null, mon = null, erken = false;                       // erken: parmak kilit açılmadan bastı, bırakınca da sayılmaz
  const agizda = (e) => { const a = agizYer(mon); return Math.hypot(e.clientX - a.x, e.clientY - a.y) < Math.max(95, mon.k * 62); };
  b.addEventListener('pointerdown', (e) => {
    erken = G.kilit;
    if (G.kilit || b.classList.contains('kapali') || e.button > 0) return;
    bas = { id: e.pointerId, x: e.clientX, y: e.clientY, oynadi: false }; mon = hedefMon();
    try { b.setPointerCapture(e.pointerId); } catch (h) { /* yapay olay */ }
  });
  b.addEventListener('pointermove', (e) => {
    if (!bas || e.pointerId !== bas.id || G.kilit) return;
    const dx = e.clientX - bas.x, dy = e.clientY - bas.y;
    if (!bas.oynadi && Math.hypot(dx, dy) < 9) return;
    bas.oynadi = true; b.classList.add('suruk');
    b.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-8, Math.min(8, dx * 0.03))}deg)`;
    const yakin = agizda(e); mon.yuz = yakin ? 'ac' : null; mon.kolH = yakin ? 1.35 : 0.9;
  });
  const birak = (e) => {
    if (!bas || e.pointerId !== bas.id) return;
    const s = bas; bas = null;
    if (!s.oynadi) return;                                        // düz dokunuş: click işler
    b.classList.remove('suruk'); G.surukle = performance.now();
    if (e.type === 'pointerup' && !G.kilit && (agizda(e) || (G.genis ? e.clientX < W * 0.46 : e.clientY < ODA.p))) sec(i);
    else { b.style.transform = ''; if (mon) { mon.yuz = null; mon.kolH = 0.35; } }
  };
  b.addEventListener('pointerup', birak); b.addEventListener('pointercancel', birak);
  b.addEventListener('click', (e) => { if (!(e.detail && erken) && performance.now() - (G.surukle || -999) > 60) sec(i); });
}
/** Partide kelimenin kategorisindeki canavar yer */
const hedefMon = () => G.monlar.find((m) => G.O && G.O.soru && m.kat === K[G.O.soru.id].kat) || G.monlar[0];

function sec(i) {
  const O = G.O, q = O && O.soru, b = $('kartlar').children[i];
  if (G.kilit || G.durdu || !q || !b) return;
  const r = Motor.cevap(S, O, i);
  if (!r) return;
  if (r.dogru && !O.kuyruk.length && !O.tekrar.length) sonucYaz(O);
  persist(); G.kilit = true;
  const m = hedefMon();
  if (r.dogru) ye(b, q, r, m); else hayir(b, i, q, m);
}
function ucur(b, x, y, o) {
  const k = b.getBoundingClientRect(), t = new DOMMatrixReadOnly(getComputedStyle(b).transform);
  b.classList.add('ucuyor'); b.style.transform = `translate(${x - k.left - k.width / 2 + t.m41}px, ${y - k.top - k.height / 2 + t.m42}px) scale(${o})`;
}
function ye(b, q, r, m) {
  const k = K[q.id], O = G.O, yemek = k.kat === 'food' || (O.tur === 'ogun' && G.kat === 'food'), a = agizYer(m);
  m.yuz = yemek ? 'ac' : null; m.kolH = 1.3;
  b.classList.add('parlak'); $('kartlar').querySelectorAll('.kart').forEach((x) => { if (x !== b) { x.classList.add('kapali'); x.style.opacity = 0.35; } });
  b.style.height = b.offsetHeight + 'px';                          // yazı yerine gelen resim satırı büyütmesin
  if (k.resimli && q.bicim !== 'resim') { b.style.setProperty('--kr', Math.max(64, Math.min(150, b.offsetHeight)) + 'px'); b.replaceChildren(kelimeResim(q.id, 130)); }   // yazıyı değil, yiyeceğin kendisini yer
  if (!k.resimli) b.classList.add('resimsiz');
  ucur(b, a.x, yemek ? a.y + 3 * m.k : m.y - Math.max(9, (m.y - a.y) / m.k * 0.5) * m.k, k.resimli ? 0.62 : 0.5);
  const s = $('soru'), B = $('balon'), by = B.offsetHeight; s.textContent = '';
  const y = oge('span', 'dogru'), en = oge('span', '', k.en); en.lang = 'en'; y.append(en, ' = ' + k.tr); s.appendChild(y); s.classList.toggle('uzun', y.textContent.length > 11);
  $('istek').textContent = r.ilk ? ['Nam nam!', 'Yaşasın!', 'Bayıldım!', 'Çok güzel!'][O.gecen % 4] : 'Oh, işte bu!';
  okuDugme(ingilizSes()); oku(k.en);
  B.style.minHeight = by + 'px';                                  // balon boyu değişmez, tepsi zıplamaz: uzun karşılık küçülür
  for (let f = parseFloat(getComputedStyle(s).fontSize); f > 16 && B.offsetHeight > by; f--) s.style.fontSize = f - 1 + 'px';
  sonra(0.30, () => {
    if (yemek) b.classList.add('yendi'); else sonra(0.55, () => b.classList.add('yendi'));   // yiyeceği çiğner, ötekine sarılır
    m.yuz = null; m.kolH = 0.35;
    if (yemek) { m.cigne = 0.62; Ses.kitir(); Ciz.sac('kirinti', a.x, a.y, 14, { renk: ['#ffb46a', '#ff8a8a', '#ffe08a', '#fff3d6'], hiz: 150, boy: 8 }); }
    else { m.saril = m.e ? 0.62 : 0; if (!m.e) m.mutlu = 0.6; Ciz.sac('kalp', a.x, a.y - 10, 7, { renk: ['#ff5f8c', '#ff9cc0', '#ffd36b'], hiz: 130, g: -60, boy: 9 }); }
    if (!m.e) m.catlak = S.counts[m.kat] / 5;
    noktaYaz(); buyumeYaz();
  });
  sonra(0.55, () => { if (r.ilk) Ses.dogru(); else Ses.oldu(); });
  sonra(0.95, () => { m.vz = 260; if (r.ilk) m.mutlu = Math.max(m.mutlu, 0.35); });
  sonra(1.55, soruGetir);
}
function hayir(b, i, q, m) {
  const o = q.secenek[i];
  b.style.transform = ''; b.classList.add('kapali'); b.setAttribute('aria-disabled', 'true');
  if (q.bicim !== 'harf') {
    const k = K[o], en = oge('span', 'anlam', k.en), tr = oge('span', 'anlam', k.tr); en.lang = 'en';
    const res = q.bicim === 'resim' ? b.querySelector('.resim') : null;
    b.style.fontSize = ''; b.textContent = ''; if (res) b.appendChild(res); b.append(en, tr); b.setAttribute('aria-label', `${k.en}: ${k.tr}`);
  }
  b.querySelectorAll('.anlam').forEach((a) => { for (let f = 14; f > 10 && a.offsetWidth > b.clientWidth - 6; f--) a.style.fontSize = f - 1 + 'px'; });   // "kaplumbağa" dar kartta küçülür
  void b.offsetWidth; b.classList.add('salla');
  $('istek').textContent = ['Hımm, bu değil. Bir daha bak!', 'Yok yok, bu değil!', 'Az kaldı, yine dene!'][q.deneme % 3];
  Ses.yanlis(); m.yuz = null; m.kolH = 0.35; m.salla = 0.7;
  sonra(0.45, () => { G.kilit = false; });
}

/* ── Göstergeler ── */
function noktaKur() { const d = $('noktalar'); d.textContent = ''; for (let i = 0; i < G.O.toplam; i++) d.appendChild(oge('i')); noktaYaz(); }
function noktaYaz() { const O = G.O; [...$('noktalar').children].forEach((n, i) => { n.className = i < O.gecen ? 'dolu' : i < O.gecen + O.tekrar.length ? 'yarim' : ''; }); }
function buyumeYaz() {
  const r = $('buyumeSonra'), sonraki = (ad, gizem) => { if (r.dataset.ad !== ad) { r.dataset.ad = ad; r.replaceChildren(Ciz.portre(ad, 46)); } r.className = gizem ? 'gizemli' : ''; };
  if (G.O.tur === 'parti') {
    const A = Motor.ARKADAS[G.parti], geldi = !!(G.tore && G.tore.patladi);      // kayıt daha önce yazılır, adı arkadaş görününce
    $('buyumeAd').textContent = geldi ? A.ad : 'Kim gelecek?'; $('buyumeDolu').style.width = Math.round(G.O.gecen / G.O.toplam * 100) + '%';
    sonraki(A.resim + '_2', !geldi); return;
  }
  const kat = G.kat, t = Motor.TUR[kat], p = Motor.ilerleme(S, kat), e = G.odaEvre, atladi = p.evre > e;
  const dar = W < 360 || G.kisa && W < 760;                        // en dar yerde yalnız ad sığar
  $('buyumeAd').textContent = e ? t.ad + (dar ? '' : ` · ${Motor.EVRE_AD[e]}`) : t.oda + (dar ? '' : ' yumurtası');
  $('buyumeDolu').style.width = atladi ? '100%' : Math.round(Math.max(0.04, p.oran) * 100) + '%';
  sonraki(`${t.resim}_${Math.min(2, e)}`, e < 3);
}
/** Öğünün ya da partinin sonucu, bir kez: son doğruyla birlikte yazılır; kapanışı beklemeden çıkan çocuk bir şey kaybetmez */
function sonucYaz(O) {
  if (O.gonderildi) return;
  O.gonderildi = true;
  if (O.tur === 'parti') {
    if (!S.hybrids.includes(O.hibrit)) S.hybrids.push(O.hibrit);
    BilnetBridge.submitScore({ gameId: 'kelime-canavarlari', score: 500, tier: 4, stats: { correct: O.dogru, wrong: O.yanlis, fusion: O.hibrit, success: true } });
  } else BilnetBridge.submitScore({ gameId: 'kelime-canavarlari', score: O.dogru * 15, tier: 2, stats: { correct: O.dogru, wrong: O.yanlis, cat: O.kat } });
}
function duyur(b, s) { $('duyuru').children[0].textContent = b; $('duyuru').children[1].textContent = s || ''; $('duyuru').classList.add('show'); }

/** Öğün bitti: gaz çıkarır, güler; büyüdüyse kutlama, yoksa ~2 sn sonra sıradaki öğün kendiliğinden */
function ogunBitti() {
  const O = G.O, m = G.monlar[0], p = Motor.ilerleme(S, G.kat);
  sonucYaz(O); G.kilit = true; $('masa').classList.add('sakla');
  if (p.evre > G.odaEvre) { toreBasla(); return; }
  Ses.dolu(); G.doydu = true; m.ex = 1.16; m.mutlu = 1.7;
  const a = agizYer(m); Ciz.sac('kirinti', a.x, a.y, 5, { renk: ['rgba(255,255,255,.8)'], hiz: 60, g: -40, boy: 16 });
  sonra(0.45, () => Ciz.sac('yildiz', m.x, m.y - Ciz.BOY[0] * m.k, 16, { renk: ['#ffd36b', '#fff0b0', '#ff9cc0'], hiz: 260, boy: 10 }));
  EduKit.toast(p.hedef ? `Gırrk! Doydum. Büyümeme ${p.hedef - p.n} kelime kaldı.` : `Gırrk! Doydum. ${O.dogru} kelime bildin!`, 2100);
  sonra(2.1, ogunBasla);
}

/* ── Büyüme töreni: yumurta çatlar / canavar büyür / yeni arkadaş gelir ── */
function toreBasla() {
  const kat = G.kat, e0 = G.odaEvre, e1 = Motor.evre(S, kat), t = Motor.TUR[kat];
  $('masa').classList.add('sakla'); G.kilit = true;
  G.tore = { tur: e0 ? 'buyu' : 'catla', t: 0, yeni: Object.assign(yeniMon(kat, e1), { gorun: 0 }), patladi: false };
  Ciz.hepsi([...Ciz.parcalar(`${t.resim}_${e1 - 1}`), ...Ciz.odaParca(kat, e1)]);
  Ses.catir();
}
function patla() {
  const T = G.tore, m = T.yeni, kat = G.kat, t = Motor.TUR[kat];
  T.patladi = true; T.eski = G.monlar[0]; G.monlar = [m]; monYerles(); G.odaEvre = m.e;
  Ses.buyu();
  Ciz.sac('konfeti', W * (G.genis ? 0.4 : 0.5), H * 0.12, 70, { hiz: 340, yay: W * 0.7, omur: 2.4, g: 260, boy: 9 });
  Ciz.sac('yildiz', m.x, m.y - 60 * m.k, 18, { renk: ['#ffd36b', '#fff0b0'], hiz: 360, boy: 11 });
  duyur(T.tur === 'catla' ? `${t.ad} yumurtadan çıktı!` : `${t.ad} büyüdü!`, m.e === 3 ? 'Artık partiye katılabilir.' : T.tur === 'catla' ? 'Merhaba, küçük canavar!' : 'Odasına yeni eşya da geldi.');
  buyumeYaz();
}
function toreAdim(dt) {
  const T = G.tore; T.t += dt;
  if (T.tur === 'dost') { dostAdim(); return; }
  const hx = G.genis ? W * 0.42 : W / 2, u = yumusa(Math.min(1, T.t / 0.9)), m = T.patladi ? T.yeni : G.monlar[0];
  m.x = ODA.mx + (hx - ODA.mx) * u;
  Ciz.isinlar(c2, m.x, m.y - 60 * m.k, Math.max(W, H) * 0.55, G.t, Math.min(0.75, T.t * 0.7));
  if (!T.patladi) {
    m.don = 0.09 * Math.sin(T.t * 34) * Math.min(1, T.t * 1.6); m.ex = 1 + 0.05 * Math.sin(T.t * 22) * T.t; if (!m.e) m.catlak = Math.min(1.1, 0.8 + T.t * 0.4);
    monCiz(m);
    if (T.t > 1.0) patla();
    return;
  }
  const s = T.t - 1.0;
  m.gorun = s < 0.55 ? Math.max(0.2, 1 + 0.32 * Math.sin(s * 9) * Math.exp(-s * 4) - Math.exp(-s * 11)) : 1;
  if (s > 0.5) m.mutlu = 0.2;
  monCiz(m);
  if (T.tur === 'catla') {                                        // kabuğun altı önde kalır, üstü uçar
    const k = T.eski.k, a = Math.max(0, Math.min(1, (1.15 - s) * 2.2));
    c2.save(); c2.globalAlpha = a; Ciz.tek(c2, `yum_${m.resim}_alt`, m.x, m.y, k); c2.restore();
    c2.save(); c2.globalAlpha = Math.max(0, 1 - s * 1.1); c2.translate(m.x + s * 190, m.y - 60 * k - s * 420 + s * s * 420); c2.rotate(s * 3.2); Ciz.tek(c2, `yum_${m.resim}_ust`, 0, 36 * k, k); c2.restore();
  }
  if (s < 0.22) { c2.fillStyle = `rgba(255,252,230,${0.85 * (1 - s / 0.22)})`; c2.fillRect(0, 0, W, H); }
  if (s > 2.5 && !T.bitti) { T.bitti = true; eveDon(); }
}

/* ── Arkadaşlık partisi ── */
function partiAc(p) {
  if (G.ekran !== 'ev' || G.gecis || !Motor.hazir(S, p) || S.hybrids.includes(p)) return;
  Ses.dokun(); pencere('davet', false);
  G.ekran = 'oda'; G.nesil++; G.parti = p; G.kat = 'cati'; G.odaEvre = 3;
  const A = p.split('+'), dost = Motor.ARKADAS[p].resim + '_2';
  G.monlar = A.map((k) => yeniMon(k, 3)); G.yakin = 0; G.doydu = false;
  Ciz.hepsi(['oda_cati', 'esya_isik', ...A.flatMap((k) => Ciz.parcalar(Motor.TUR[k].resim + '_2'))]).then(() => Ciz.hepsi([dost, dost + '_mutlu', dost + '_kol']));
  if (A.includes('body')) Ciz.hepsi(['vucut_zip', 'v_zip_vur']);
  odaYerles(); evGoster(false);
  gecisBasla(1, EVY.cati, () => { odaGoster(true); G.O = Motor.partiKur(S, p, Math.random); noktaKur(); buyumeYaz(); soruGetir(); });
}
function partiBitti() {
  const A = Motor.ARKADAS[G.parti];
  G.kilit = true; $('masa').classList.add('sakla');
  G.tore = { tur: 'dost', t: 0, yeni: Object.assign(yeniMon(null, 3, A.resim), { gorun: 0 }), ad: A.ad };
  Ses.catir();
}
function dostAdim() {
  monYerles();
  const T = G.tore, d = T.yeni, k = ODA.k, kx = ODA.cx + 146 * k, ky = ODA.alt - 62 * k, dk = G.genis ? Math.min(ODA.yuk * 0.70 / 158, W * 0.30 / 190) : Math.min(ODA.yuk * 0.62 / 158, W * 0.62 / 190);
  const g = c2.createRadialGradient(kx, ky - 90 * k, 0, kx, ky - 90 * k, 190 * k); g.addColorStop(0, `rgba(255,236,160,${Math.min(0.8, T.t * 0.8)})`); g.addColorStop(1, 'rgba(255,236,160,0)');
  c2.fillStyle = g; c2.fillRect(0, 0, W, ODA.alt);
  const a = yumusa(Math.min(1, T.t / 1.1));                       // iki ev sahibi yana açılır, ortaya yer kalır
  G.monlar.forEach((m, i) => {
    m.x += ((G.genis ? W * (i ? 0.79 : 0.2) : W * (i ? 0.79 : 0.21)) - m.x) * a;
    if (!G.genis) { m.y -= 20 * k * a; m.k *= 1 - 0.12 * a; }
    if (T.t > 1.2) m.mutlu = 0.2;
    monCiz(m);
  });
  const u = yumusa(Math.max(0, Math.min(1, (T.t - 0.7) / 1.3)));
  if (T.t > 0.7) {
    monAdim(d, 1 / 60);
    d.gorun = 1; d.k = dk * (0.42 + 0.58 * u); d.x = kx + (W / 2 - kx) * u; d.y = ky + (ODA.my + (G.genis ? 6 : 10 * k) - ky) * u; if (u < 1) d.zip = Math.abs(Math.sin(u * 9.4)) * 34 * d.k * (1 - u * 0.4);
    if (u >= 1) {
      d.mutlu = 0.2;
      if (!T.patladi) {
        T.patladi = true; Ses.buyu(); duyur(`Yeni arkadaş: ${T.ad}!`, 'Partiye hoş geldin!'); buyumeYaz();
        Ciz.sac('konfeti', W / 2, H * 0.10, 90, { hiz: 340, yay: W * 0.8, omur: 2.6, g: 240, boy: 9 }); Ciz.sac('kalp', d.x, d.y - 90 * d.k, 14, { renk: ['#ff5f8c', '#ff9cc0'], hiz: 260, g: 60, boy: 12 });
      }
    }
    monCiz(d);
  }
  if (T.t > 5.4 && !T.bitti) { T.bitti = true; eveDon(); }
}

/* ── Pencereler ── */
let oncekiOdak = null;
function pencere(id, ac) {
  const p = $(id);
  if (ac && !p.classList.contains('show')) { oncekiOdak = document.activeElement; p.classList.add('show'); const b = p.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
  else if (!ac && p.classList.contains('show')) { p.classList.remove('show'); if (oncekiOdak && oncekiOdak.focus) oncekiOdak.focus({ preventScroll: true }); }
}
const acikPencere = () => ['album', 'davet', 'mola', 'son'].find((i) => $(i).classList.contains('show'));
function albumAc() {
  if (G.ekran !== 'ev' || G.gecis) return;
  Ses.dokun();
  const L = $('albumListe'); L.textContent = '';
  for (const a of Motor.album(S)) {
    const d = oge('div', 'kare' + (a.var ? '' : ' yok')), r = Ciz.portre(a.resim, 100, a.var ? a.ad : 'Henüz gelmedi');
    d.append(r, oge('span', '', a.var ? a.ad : '?'), oge('small', '', a.alt)); L.appendChild(d);
  }
  $('albumBas').textContent = `Canavar albümü ${Motor.albumSayi(S)}/24`;
  pencere('album', true);
}
function davetAc() {
  if (G.ekran !== 'ev' || G.gecis) return;
  Ses.dokun();
  const L = $('davetListe'); L.textContent = '';
  const sira = (p) => (S.hybrids.includes(p) ? 2 : Motor.hazir(S, p) ? 0 : 1);
  for (const p of Motor.PARTILER.slice().sort((a, b) => sira(a) - sira(b))) {
    const A = Motor.ARKADAS[p], k = p.split('+'), geldi = S.hybrids.includes(p), d = oge('div', 'davet' + (geldi ? ' geldi' : ''));
    if (geldi) { d.append(Ciz.portre(A.resim + '_2', 116, A.ad), oge('span', '', `${A.ad} geldi!`)); }
    else {
      const i = oge('div', 'ikili');
      for (const x of k) { const r = Ciz.portre(Motor.TUR[x].resim + '_2', 90); if (Motor.evre(S, x) < 3) r.className = 'gizemli'; i.appendChild(r); }
      d.appendChild(i);
      if (Motor.hazir(S, p)) { const b = oge('button', 'oy-dugme yesil', 'Başla'); b.type = 'button'; b.setAttribute('aria-label', `${Motor.TUR[k[0]].ad} ve ${Motor.TUR[k[1]].ad} partisini başlat`); b.addEventListener('click', () => partiAc(p)); d.append(oge('span', '', `${Motor.TUR[k[0]].ad} ile ${Motor.TUR[k[1]].ad}`), b); }
      else { const eksik = k.filter((x) => Motor.evre(S, x) < 3).map((x) => Motor.TUR[x].ad); d.appendChild(oge('span', '', `${eksik.join(' ve ')} büyüyünce`)); }
    }
    L.appendChild(d);
  }
  pencere('davet', true);
}
function profesor() {
  S.profesor = true; persist(); Ses.buyu();
  $('sonYazi').textContent = `24 canavarın hepsi evinde. Tam ${S.solved} kez doğru bildin!`;
  const L = $('sonSira'); L.textContent = '';
  for (const p of Motor.PARTILER) L.appendChild(Ciz.portre(Motor.ARKADAS[p].resim + '_2', 104, Motor.ARKADAS[p].ad));
  Ciz.sac('konfeti', W / 2, H * 0.1, 120, { hiz: 340, yay: W, omur: 3, g: 200, boy: 9 });
  pencere('son', true);
}
function mola(v) {
  if (v === undefined) v = !G.durdu;
  if (v && (G.ekran !== 'oda' || G.gecis)) return;
  G.durdu = v; pencere('mola', v);
}

/* ── Girdi ── */
/* Bir parmak ekranda dururken (tableti tutan el) tarayıcı öbür parmağın dokunuşundan "click" üretmez: kapılar, kartlar ve düğmeler yine çalışsın.
   Düğmenin üstünde uzun duran parmak (yine tutan el) kalkınca basmış sayılmaz */
let ikinci = null, ikinciAn = -1e4;
const dugmesi = (e) => { const d = document.elementFromPoint(e.clientX, e.clientY); return d && d.closest('button:not(:disabled)'); };
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) ikinci = { id: e.pointerId, d: dugmesi(e), t: e.timeStamp }; });
addEventListener('pointerup', (e) => {
  const q = ikinci;
  if (!q || e.pointerId !== q.id) return;
  ikinci = null;
  if (q.d && q.d === dugmesi(e) && e.timeStamp - q.t < 900) { q.d.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); ikinciAn = performance.now(); }
});
addEventListener('click', (e) => { if (e.isTrusted && e.detail && performance.now() - ikinciAn < 350) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // tarayıcı yine de üretirse iki kez sayılmaz
addEventListener('contextmenu', (e) => e.preventDefault());            // uzun basınca tarayıcı menüsü açılmasın
/** Evde Enter'ın açtığı oda: büyümesi süren, yoksa uyuyan ilk canavar */
const siradakiOda = () => Motor.KATLAR.find((k) => S.counts[k] && Motor.evre(S, k) < 3) || Motor.KATLAR.find((k) => Motor.evre(S, k) < 3) || Motor.KATLAR[0];
function okGez(L, tus) {
  const i = L.indexOf(document.activeElement), a = L[i] || null;
  if (!a) { L[0].focus({ preventScroll: true }); return; }
  const m = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = m(a), y0 = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[tus];
  let en = null, puan = 1e9;
  for (const b of L) { if (b === a) continue; const [bx, by] = m(b), ileri = (bx - x) * y0[0] + (by - y) * y0[1], yan = Math.abs((bx - x) * y0[1]) + Math.abs((by - y) * y0[0]); if (ileri > 8 && ileri + yan * 2.2 < puan) { puan = ileri + yan * 2.2; en = b; } }
  if (en) en.focus({ preventScroll: true });
}
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const p = acikPencere();
  if (e.key === 'p' || e.key === 'P') { if (!p || p === 'mola') mola(); return; }
  if (p) { if (e.key === 'Escape' && p !== 'son') { if (p === 'mola') mola(false); else pencere(p, false); } return; }
  if (G.tanitBitir && (e.key === 'Enter' || e.key === ' ' || /^[1-4]$/.test(e.key))) { e.preventDefault(); if (!e.repeat) G.tanitBitir(); return; }
  const odak = document.activeElement, dugme = odak && odak.tagName === 'BUTTON' && odak.getClientRects().length > 0;
  if (G.ekran === 'ev' && !dugme && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) odaAc(siradakiOda()); return; }
  if (/^Arrow/.test(e.key)) {
    const L = G.ekran === 'ev' ? [...$('odalar').children, $('cati'), $('albumAc')] : [...$('kartlar').querySelectorAll('.kart:not(.kapali)')];
    if (L.length) { e.preventDefault(); okGez(L, e.key); }
    return;
  }
  if (G.ekran === 'oda' && /^[1-4]$/.test(e.key) && !e.repeat) sec(Number(e.key) - 1);
});
$('evDon').addEventListener('click', () => { Ses.dokun(); eveDon(); });
$('durdur').addEventListener('click', () => { Ses.dokun(); mola(true); });
$('molaDevam').addEventListener('click', () => { Ses.dokun(); mola(false); });
$('molaEv').addEventListener('click', () => { Ses.dokun(); mola(false); eveDon(); });
$('sonEv').addEventListener('click', () => pencere('son', false));
$('albumAc').addEventListener('click', albumAc);
$('cati').addEventListener('click', davetAc);
$('tanit').addEventListener('click', () => { if (G.tanitBitir) G.tanitBitir(); });
$('oku').addEventListener('click', () => { const q = G.O && G.O.soru; if (q) oku(K[q.id].en); });
for (const b of document.querySelectorAll('.kapat')) b.addEventListener('click', () => pencere(b.closest('.oy-perde').id, false));
for (const i of ['album', 'davet']) $(i).addEventListener('click', (e) => { if (e.target === $(i)) pencere(i, false); });

/* ── Döngü ── */
let sonKare = 0, gizli = false;
function ciz(dt) {
  c2.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.gecis) gecisCiz(dt); else if (G.ekran === 'ev') evSahne(); else odaSahne(dt);
  Ciz.parcacik(c2, dt);
}
function kare(z) {
  requestAnimationFrame(kare);
  const dt = Math.min(0.05, (z - sonKare) / 1000); sonKare = z;
  if (gizli || G.durdu || dt <= 0) return;
  G.t += dt; saat(dt); ciz(dt);
}
window.addEventListener('resize', yerles);
EduKit.onHidden(() => { gizli = true; persist(); try { window.speechSynthesis.cancel(); } catch (e) { /* yok */ } }, () => { gizli = false; });
const kayitSahibi = () => { try { return localStorage.getItem('bo_kayit_sahip'); } catch (e) { return null; } }, SAHIP = kayitSahibi();   // uyuyan sekme geç kapanırsa puan sonraki çocuğa yazılmaz
addEventListener('pagehide', () => { const O = G.O; if (O && O.tur === 'ogun' && O.dogru > 0 && kayitSahibi() === SAHIP) sonucYaz(O); });      // öğünün ortasında siteye dönen, bildiği kelimelerin puanını alır
try { window.speechSynthesis.getVoices(); } catch (e) { /* ses yok */ }

/* ── Başlat ── */
evKur(); evYaz(); yerles();
window.storage.get(SAVE_KEY).then((r) => {
  let h = null;
  if (r && r.value) { try { h = JSON.parse(r.value); } catch (e) { /* bozuk kayıt: sıfırdan */ } }
  S = Motor.kayit(h); yuklendi = true;
  evYaz(); G.hazir = evIste();
});
requestAnimationFrame(kare);
