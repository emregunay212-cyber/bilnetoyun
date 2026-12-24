'use strict';
/* Eşleştirme Ustası — "Postacı Zıp ve Karışan Mektuplar": harita, masa, zarf açma, damga, balon, mola, ses, kayıt.
   Kurallar js/motor.js'te (DOM'suz), desteler js/desteler.js'te. Ekran DOM + CSS'tir: her zarf gerçek bir <button>.
   Zaman oyun saatiyle akar (bekle): mola sırasında ve sekme gizliyken durur. */
/* global EslestirmeMotor, EslestirmeDeste, OyunGorsel */
const M = EslestirmeMotor, D = EslestirmeDeste, KOD = 'eslestirme-ustasi', { clamp } = EduKit;
const $ = (id) => document.getElementById(id), govde = document.body, masa = $('masa');
const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
const SURE = { acilis: 280, yanlis: 1400, erken: 350, soz: 1800, ucus: 700, goster: 3000, kutla: 2600 };      // ms

/* ── Kayıt ── */
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  async submitScore(p) {
    try {
      const r = await window.storage.get(this.QUEUE_KEY), q = r && r.value ? JSON.parse(r.value) : [];
      q.push({ ...p, ts: Date.now() });
      while (q.length > 50) q.shift();
      await window.storage.set(this.QUEUE_KEY, JSON.stringify(q));
    } catch { /* kayıt kapalıysa oyun yine oynanır */ }
  },
};
const STATS_KEY = 'eslestirme_stats';
let STATS = M.kayitOku(null);
const kaydet = () => { window.storage.set(STATS_KEY, JSON.stringify(STATS)); };

/* ── Ses: hepsi EduKit üzerinden (hub'ın ses ayarı geçerli kalsın) ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio;
  return {
    init,
    zarf: () => { [2100, 1500, 2600].forEach((f, i) => tone(f, 0.035, 'triangle', 0.018, i * 0.028)); tone(480, 0.09, 'sine', 0.05, 0.05); },
    kapan: () => tone(330, 0.07, 'sine', 0.03),
    olmaz: () => tone(230, 0.08, 'sine', 0.045),
    damga: () => { tone(130, 0.12, 'square', 0.05); tone(95, 0.18, 'sine', 0.12); tone(660, 0.13, 'triangle', 0.06, 0.10); tone(880, 0.16, 'triangle', 0.06, 0.19); },
    cuval: () => { tone(200, 0.10, 'sine', 0.07); tone(150, 0.14, 'sine', 0.05, 0.06); },
    pul: () => { tone(520, 0.12, 'triangle', 0.06); tone(390, 0.16, 'triangle', 0.06, 0.11); tone(300, 0.22, 'sine', 0.05, 0.22); },
    yildiz: (i) => tone([659, 784, 1047][i] || 659, 0.22, 'triangle', 0.08),
    durak: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.07, i * 0.1)),
    bas: () => tone(620, 0.06, 'triangle', 0.05),
  };
})();

/* İngilizce sözcüğü okur: yalnız cihazın kendi sesi varsa (uzak sesler metni sunucuya yollar) ve hub'ın ses düğmesi açıksa */
const ses = () => { try { return speechSynthesis.getVoices().find((v) => /^en/i.test(v.lang) && v.localService); } catch { return null; } };
const sessiz = () => { const k = window.__bilnetKisici; return !!k && [...k.values()].some((g) => !g.gain.value); };      // js/app.js cerceveSesi()
ses();                                       // tarayıcı ses listesini ilk soruşta hazırlar
function oku(yuz) {
  const v = G.d.yol === 'en' && typeof yuz === 'string' && /^[a-z]/i.test(yuz) && !sessiz() && ses();
  if (!v) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(yuz); u.voice = v; u.lang = v.lang; u.rate = 0.8; speechSynthesis.speak(u); } catch { /* okuma isteğe bağlı */ }
}

/* ── Resimler: menü önce kendi resimlerini ister, masanınkiler ardından iner. İnmeyenin yerinde düz renkli hâli kalır ── */
const GORSEL = OyunGorsel.ac(KOD, { once: [] }), RESIM = {};
function resimAl(ad) {                       // bir kez istenir; inince CSS değişkeni olur (--g-<ad>)
  return RESIM[ad] || (RESIM[ad] = GORSEL.yukle(ad).then(() => { document.documentElement.style.setProperty('--g-' + ad, `url("${OyunGorsel.yol(KOD, ad)}")`); return true; }, () => false));
}
const ZARF_RESIM = ['zarf_kraft_kapali', 'zarf_kraft_arka', 'zarf_kraft_on', 'zarf_ucak_kapali', 'zarf_ucak_arka', 'zarf_ucak_on', 'mektup'];
function masaResimleri() {
  Promise.all(ZARF_RESIM.map(resimAl)).then((L) => { if (L.every(Boolean)) govde.classList.add('zarfli'); });    // yarım takım karışık durur: ya hepsi ya düz çizim
  ['duvar', 'tezgah', 'pano', 'pul', 'damga', 'damga_izi', 'cuval_0', 'cuval_1', 'cuval_2', 'zip_kapak'].forEach((ad) => resimAl(ad).then((v) => { if (v) govde.classList.add('r-' + ad); }));
}
let zipHazir = false;
GORSEL.yukle('zip').then(() => { zipHazir = true; zipCiz(); mZipCiz(); }, () => {});

/* ── Oyun saati ── */
let isler = [], saat = 0, sonKare = 0;
const bekle = (ms, is) => { const i = { ms, is }; isler.push(i); return i; };
const iptal = (i) => { if (i) isler = isler.filter((x) => x !== i); };
function zaman(dt) {
  if (G.mola) return;
  saat += dt;
  for (const i of [...isler]) if (isler.includes(i)) { i.ms -= dt; if (i.ms <= 0) { iptal(i); i.is(); } }
  if (G.acikSure) {
    G.acikSure.kalan -= dt;
    $('bakisCubuk').firstElementChild.style.transform = `scaleX(${clamp(G.acikSure.kalan / G.acikSure.tam, 0, 1)})`;
    if (G.acikSure.kalan <= 0) acikBitir();
  }
}
function kare(t) { const dt = clamp(t - sonKare, 0, 100); sonKare = t; zaman(dt); requestAnimationFrame(kare); }

/* ── Durum ──
   evre: 'menu' · 'oyna' · 'bakis' (masa açık, süre işler) · 'goster' (telefon çevrildi, açılmış zarflar yeniden görünür)
         'ara' (masalar arası) · 'kutla' · 'kaldi' · 'yolsonu' */
const G = { evre: 'menu', yol: 'en', d: null, mola: false, yanlis: null, kuyruk: [], acikSure: null, dizildi: false, sutun: 0, sik: false, duzen: '', kaydedildi: false };
const el = (etiket, sinif, metin) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin !== undefined) e.textContent = metin; return e; };
const ikon = (ad) => { const r = el('img', 'oy-ikon'); r.dataset.ikon = ad; r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };
// İnmeyen simgenin yerinde kırık resim kutusu kalmasın: yıldız ve mola CSS'le çizilir, yanında yazısı olan ötekiler kalkar
function ikonKirik(r) { const s = el('span', `${r.className} kirik i-${r.dataset.ikon}`); s.style.cssText = r.style.cssText; r.replaceWith(s); }
addEventListener('error', (e) => { if (e.target.dataset && e.target.dataset.ikon) ikonKirik(e.target); }, true);
for (const r of document.querySelectorAll('img[data-ikon]')) if (r.src && r.complete && !r.naturalWidth) ikonKirik(r);
const YOL = (kod) => D.YOLLAR.find((y) => y.kod === kod);
const zarflar = () => [...masa.children];
const oyunda = () => G.evre !== 'menu';
function ekran(ad) { for (const e of document.querySelectorAll('.ekran')) e.classList.toggle('show', e.id === 'ekran-' + ad); }

/* ── Zıp: tuvaldeki tek kare, poz değişince çizilir ── */
const ZK = { w: 45, h: 57, x: 24, y: 54.5 };                   // karenin dolu penceresi (çizim pikseli) ve içindeki ayak noktası
function zipKare(cv, ad) {
  const boy = cv.clientHeight, o = Math.min(2, devicePixelRatio || 1), k = boy / ZK.h * o;
  if (!boy) return;
  const w = Math.round(ZK.w * k), h = Math.round(ZK.h * k);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = cv.getContext('2d'); c.clearRect(0, 0, w, h);
  if (zipHazir) GORSEL.ciz(c, ad, ZK.x * k, ZK.y * k, k);
}
let zipPoz = 'zip_dur_0', zipSira = null;
const zipCiz = () => zipKare($('zip'), zipPoz);
function zipOyna(...L) {                     // ('zip_damga_0', 90, 'zip_damga_1', 200): sırayla gösterir, sonra durur
  iptal(zipSira);
  if (!L.length) { zipPoz = 'zip_dur_0'; zipCiz(); zipSira = bekle(2600 + Math.random() * 1800, () => zipOyna('zip_dur_1', 140)); return; }
  zipPoz = L[0]; zipCiz();
  zipSira = bekle(L[1], () => zipOyna(...L.slice(2)));
}
function zipSevin() { if (G.evre !== 'kutla' && G.evre !== 'yolsonu') return; zipOyna('zip_sevinc_0', 110, 'zip_sevinc_1', 130, 'zip_sevinc_2', 170, 'zip_sevinc_3', 130); bekle(545, zipSevin); }

/* ── Mektubun yüzü: yazı ya da resim ── */
function yuzOge(y, sinif) {
  const s = el('span', sinif);                 // resim inene kadar yerinde adı yazar
  if (typeof y === 'string') s.textContent = sinif === 'bYuz' ? D.ad(y) : y;
  else { const r = el('img'); r.src = '../../' + D.resimYolu(y.r); r.alt = y.ad; r.draggable = false; s.append(r); s.classList.add('resimli'); s.dataset.ad = y.ad; r.onload = () => s.classList.add('geldi'); r.onerror = () => { s.classList.remove('resimli'); s.textContent = y.ad; olcuYaz(); }; }
  return s;
}

/* ── Balon: son açılan mektup büyük yazılır, altında tek cümle ── */
let balonIs = null;
function balon(yuz, soz, tur, sonra) {
  const b = $('balonIc'); iptal(balonIs);
  b.textContent = ''; $('balon').className = tur || '';
  if (yuz) { const s = yuzOge(yuz, 'bYuz'); if (typeof yuz !== 'string') s.append(el('b', '', yuz.ad)); b.append(s); }
  if (soz) b.append(el('span', 'bSoz', soz));
  balonOlc();
  if (sonra) balonIs = bekle(SURE.soz, sonra);
}
function balonOlc() {
  const b = $('balon'), i = $('balonIc'), ust = govde.classList.contains('genis') ? clamp(b.clientWidth / 8.4, 19, 40) : govde.classList.contains('yatay') ? clamp(b.clientWidth / 7.4, 16, 24) : clamp(Math.min(b.clientHeight / 3.4, b.clientWidth / 12), 22, 34);
  for (let f = ust; f >= 11; f--) { i.style.fontSize = f + 'px'; if (i.scrollHeight <= b.clientHeight - 6 && i.scrollWidth <= i.clientWidth + 1) return; }
}
function sozNorm() {                         // bekleyen iş kalmayınca balonun ana cümlesi
  if (G.evre !== 'oyna') return;
  const m = G.d.masa;
  if (m.tur === 'tani') balon(null, G.d.ilk < 0 ? 'İlgili iki mektuba dokun!' : 'Bununla ilgili olan hangisi?');
  else if (G.d.ilk >= 0) balon(G.d.kartlar[G.d.ilk].yuz, 'Eşi hangi zarfta?');
  else balon(null, m.tek ? 'Bütün zarflar aynı renk. Bir zarf aç!' : 'Bir zarf aç, sonra öteki renkten eşini bul!');
}

/* ── Yerleşim: sütun sayısı ve zarf boyu ekrandan hesaplanır; bütün zarflar aynı anda görünür, yazı hiç taşmaz ── */
const olcek = el('span', 'olcu'); govde.append(olcek);
function yaziBoyu(metin, w, h, ust, alt = 14) {        // kutuya sığan en büyük yazı; en küçüğü (14 px) bile sığmıyorsa 0
  olcek.style.width = w + 'px'; olcek.textContent = metin;
  const sigar = (f) => { olcek.style.fontSize = f + 'px'; return olcek.scrollWidth <= Math.ceil(w) && olcek.offsetHeight <= h; };
  if (!sigar(alt)) return 0;
  let a = alt, b = Math.max(alt, Math.floor(ust));
  while (a < b) { const o = Math.ceil((a + b) / 2); if (sigar(o)) a = o; else b = o - 1; }
  return a;
}
// Yazıya kalan yer GÖRÜNEN kağıttır: mektup.webp'in dört kenarı saydam (yandan %3,75, üstten ve alttan %4), kağıt .mek kutusundan dardır. `sik`: stil.css .sik .mek
const yaziAlani = (w, h, sik) => (sik ? [w * 0.943 - 2, G.d.masa.tur === 'tani' ? h * 0.86 - 8 : h * 0.9] : [w * 0.87 - 2, Math.min(h * 0.86 - 8, h * 0.78)]);
// Önce hecelemeden ve kenar payı bırakarak dener; dar ekranda payı bırakır ama yazıyı 14 px'te tutar (kağıdın kenarına dayanmasın), sonra heceler (\u00AD), en son küçültür
function yaziSec(metin, w, h, ust) {
  const [a, b] = yaziAlani(w, h, G.sik), duz = metin.replace(/\u00AD/g, '');
  for (const [y, k] of [[duz, 0.92], [duz, 1], [metin, 0.92], [metin, 1]]) { const f = yaziBoyu(y, a * k, b * (k < 1 ? 0.94 : 1), k < 1 ? ust : 14); if (f) return [f, y, a * k]; }
  return [yaziBoyu(metin, a, b, 13, 11) || 11, metin, a];
}
function duzenler(n, W, H, ara, oran) {      // oran: zarfın eni boyunun en çok kaç katı
  const L = [], tavan = clamp(W * 0.24, 200, 360);
  for (let s = 2; s <= n; s++) {
    const r = Math.ceil(n / s);
    let w = (W - ara * (s - 1)) / s, h = (H - ara * (r - 1)) / r;
    w = Math.min(w, h * oran, tavan); h = Math.min(h, w / 0.94);
    if (w > 30) L.push({ s, w: Math.floor(w), h: Math.floor(h), deger: w * (1 - (s * r - n) * 0.035 - Math.abs(Math.log(s * w * H / (r * h * W))) * 0.06) });     // dolu sıralar ve panoya benzeyen biçim öne geçer
  }
  return L.sort((a, b) => b.deger - a.deger);
}
function duzenSec(n, W, H, ara) {
  const yazilar = G.d.kartlar.filter((k) => typeof k.yuz === 'string').map((k) => k.yuz);
  const sigan = (sik, f) => duzenler(n, W, H, ara, sik ? 1.6 : 1.25).filter((d, _, L) => { const [w, h] = yaziAlani(d.w, d.h, sik); d.sik = sik; return d.deger > L[0].deger * 0.62 && yazilar.every((y) => yaziBoyu(y, w, h, f, f)); });
  let uygun = sigan(false, 14);
  for (let f = 14; !uygun.length && f >= 11; f--) uygun = sigan(true, f);        // küçük telefon, çok zarf: basık zarf ve zarfı kaplayan mektup; o da yetmezse yazı 14 px'in altına iner
  const ayni = uygun.find((d) => d.s === G.sutun);             // küçük boy değişiminde zarfların yeri oynamasın
  return ayni && uygun[0].deger < ayni.deger * 1.16 ? ayni : uygun[0] || { ...duzenler(n, W, H, ara, 1.6)[0], sik: true };
}
function yerlesim() {
  const W = innerWidth, H = innerHeight, yatay = H < 480 && W > H * 1.25, dik = !yatay && W < Math.max(700, H), s = govde.style, px = (ad, v) => s.setProperty(ad, Math.round(v) + 'px');
  govde.classList.toggle('yatay', yatay); govde.classList.toggle('dik', dik); govde.classList.toggle('genis', !yatay && !dik);
  govde.classList.toggle('ufak', W < 350 || (yatay && W < 720)); govde.classList.toggle('alcak', !yatay && H < 560);
  if (!oyunda()) { haritaCiz(); return false; }
  if (yatay) { px('--yan', clamp(W * 0.19, 132, 190)); px('--alt', 0); }
  else if (dik) { px('--yan', W); px('--alt', clamp(H * 0.135, 80, 150)); }
  else { px('--yan', clamp(W * 0.178, 156, 420)); px('--alt', clamp(H * 0.12, 54, 130)); }
  const p = $('pano'), cs = getComputedStyle(p), en = p.clientWidth - parseFloat(cs.paddingLeft) * 2, boy = p.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const ara = Math.round(clamp(Math.min(en, boy) * 0.018, 4, 14)), eski = G.duzen;
  const o = duzenSec(G.d.kartlar.length, en, boy, ara);
  G.sutun = o.s; G.sik = o.sik; govde.classList.toggle('sik', o.sik); G.duzen = (yatay ? 'y' : dik ? 'd' : 'g') + o.s;
  px('--w', o.w); px('--h', o.h); px('--ara', ara); px('--satir', o.s * o.w + (o.s - 1) * ara + 1);
  olcuYaz(); balonOlc(); zipCiz();
  return eski && eski !== G.duzen;
}
function olcuYaz() {
  if (!G.d) return;
  const w = parseFloat(govde.style.getPropertyValue('--w')), h = parseFloat(govde.style.getPropertyValue('--h'));
  const L = G.d.kartlar.map((k) => (typeof k.yuz === 'string' ? yaziSec(k.yuz, w, h, clamp(h * 0.38, 14, 60)) : null)), [ra, rb] = yaziAlani(w, h, G.sik), enAz = Math.min(...L.filter(Boolean).map((s) => s[0]));
  zarflar().forEach((z, i) => {                                // aynı masada yazılar birbirine yakın boyda dursun
    z.querySelector('.mek').style.fontSize = (L[i] ? Math.min(L[i][0], Math.round(enAz * 1.5)) : yaziBoyu(G.d.kartlar[i].yuz.ad, ra, rb, 16, 11) || 11) + 'px';      // resimlide: resim inene kadar yazan ad
    if (L[i]) { const y = z.querySelector('.yz'); y.textContent = L[i][1]; y.style.maxWidth = Math.ceil(L[i][2]) + 'px'; }      // ölçülen en: satırlar ölçüldüğü gibi kırılsın
  });
}

/* ── Masa ── */
const TURAD = ['kraft', 'ucak'];
function etiketle(i) {
  const z = masa.children[i], k = G.d.kartlar[i], tani = G.d.masa.tur === 'tani';
  const yer = `${Math.floor(i / G.sutun) + 1}. sıra ${i % G.sutun + 1}`, yuz = D.ad(k.yuz);
  z.setAttribute('aria-label', G.d.eslesen[i] ? `${yuz}, eşleşti` : tani ? `${yuz}, açık mektup${z.classList.contains('secili') ? ', seçili' : ''}` : z.classList.contains('acik') ? `${yuz}, açık` : `Kapalı ${z.classList.contains('ucak') ? 'uçak postası' : 'kraft'} zarf, ${yer}`);
}
function masaKur() {
  const d = G.d, tani = d.masa.tur === 'tani';
  G.yanlis = null; G.kuyruk = []; G.acikSure = null; G.dizildi = false; G.sutun = 0; G.duzen = '';
  masa.textContent = ''; masa.className = tani ? 'tani' : 'kapali'; masa.dataset.renk = '';
  d.kartlar.forEach((k, i) => {
    const z = el('button', 'zarf ' + TURAD[d.masa.tek ? 0 : k.yan]), m = el('span', 'mek');
    z.type = 'button'; z.dataset.i = i; z.tabIndex = i ? -1 : 0; z.style.setProperty('--s', i);
    m.append(yuzOge(k.yuz, 'yz'));
    z.append(el('span', 'z-arka'), el('span', 'z-on'), m, el('span', 'z-kapali'));
    masa.append(z);
  });
  if (!tani) d.kartlar.forEach((k, i) => { if (d.eslesen[i]) masa.children[i].classList.add('bos'); });
  yerlesim();
  d.kartlar.forEach((_, i) => etiketle(i));
  masa.classList.add('gelis'); bekle(700, () => masa.classList.remove('gelis'));
}
function masaAc() {
  const d = G.d, tani = d.masa.tur === 'tani';
  masaKur(); sayilar(); odakla();
  if (d.masa.bakis) { bakisBasla(); return; }
  G.evre = 'oyna';
  if (tani) { sozNorm(); ipucu(d.durak === 0 && !STATS.plays ? 900 : 5000); }
  else balon(null, d.kartlar.length > d.masalar[0].kartlar.length ? 'Bu mektuplar ve yenileri zarflarda. Bir zarf aç!' : 'Aynı mektuplar şimdi zarflarda. Bir zarf aç!');
}
function sayilar() {
  const d = G.d, kalan = d.pul - d.giden, bulunan = d.kartlar.filter((_, i) => d.eslesen[i]).length / 2;
  $('pulSay').textContent = kalan; $('pulCip').setAttribute('aria-label', `Kalan pul: ${kalan}`);
  $('pullar').setAttribute('aria-label', `Kalan pul: ${kalan}, toplam ${d.pul}`);
  [...$('pullar').children].forEach((p, i) => p.classList.toggle('gitti', i >= kalan));
  $('ciftSay').textContent = `${bulunan}/${d.kartlar.length / 2}`; $('ciftSay').setAttribute('aria-label', `Bulunan çift: ${bulunan}, toplam ${d.kartlar.length / 2}`);
  const c = $('cuvalResim'); c.className = G.evre === 'kutla' ? 'c2' : bulunan >= Math.min(2, d.kartlar.length / 4) ? 'c1' : 'c0';
}
// Çocuk beklerse bir mektup zıplar, dokunmazsa az sonra eşi de zıplar: ne yapılacağı yazı okumadan anlaşılır
let ipucuIs = null;
function ipucu(ms) {
  iptal(ipucuIs);
  ipucuIs = bekle(ms, () => {
    if (G.evre !== 'oyna' || G.d.masa.tur !== 'tani') return;
    const i = G.d.ilk >= 0 ? G.d.ilk : G.d.eslesen.indexOf(false), j = M.esi(G.d, i);
    if (G.d.ilk < 0) zipla(i);
    ipucuIs = bekle(G.d.ilk < 0 ? 3200 : 0, () => { if (G.evre === 'oyna' && !G.d.eslesen[i]) { zipla(i); zipla(j); } ipucu(4200); });
  });
}
function oynat(e, sinif, ms) { e.classList.remove(sinif); void e.offsetWidth; e.classList.add(sinif); bekle(ms, () => e.classList.remove(sinif)); }
const zipla = (i) => { if (masa.children[i]) oynat(masa.children[i], 'zipla', 700); };

function acGoster(i) { const z = masa.children[i]; z.classList.remove('kapan'); z.classList.add('acik'); etiketle(i); }
function kapaGoster(i) { const z = masa.children[i]; if (!z.classList.contains('acik')) return; z.classList.remove('acik', 'yanlis', 'kesif'); oynat(z, 'kapan', 200); etiketle(i); }
function renkSoluk() { const d = G.d; masa.dataset.renk = d.masa.tur === 'zarf' && !d.masa.tek && d.ilk >= 0 ? TURAD[d.kartlar[d.ilk].yan] : ''; }

/* ── Dokunuş ── */
function dokun(i) {
  if (G.mola || G.evre !== 'oyna') return;
  if (G.yanlis) {
    if (saat - G.yanlis.t < SURE.erken) { if (G.kuyruk.length < 2 && !G.kuyruk.includes(i)) G.kuyruk.push(i); return; }      // erken dokunuş unutulmaz, sıraya girer
    yanlisKapat(i);
  }
  iptal(ipucuIs);
  const d = G.d, tani = d.masa.tur === 'tani', s = M.ac(d, i), z = masa.children[i];
  if (s.tur === 'olmaz') {
    if (s.sebep === 'renk') { oynat(z, 'kipir', 320); Ses.olmaz(); balon(d.kartlar[d.ilk].yuz, 'Şimdi öteki renkten aç!'); }
    return;
  }
  Ses.zarf(); oku(d.kartlar[i].yuz);
  if (tani) {
    for (const x of zarflar()) x.classList.remove('secili');
    if (d.ilk >= 0) masa.children[d.ilk].classList.add('secili');
    zarflar().forEach((_, j) => etiketle(j));
    if (s.tur === 'acildi' || s.tur === 'birak') { sozNorm(); zipOyna('zip_bak_0', 900); ipucu(7000); return; }
  } else acGoster(i);
  renkSoluk();
  if (s.tur === 'acildi') { balon(d.kartlar[i].yuz, 'Eşi hangi zarfta?'); zipOyna('zip_bak_0', 900); return; }
  if (s.tur === 'es') dogru(s, tani); else yanlis(s, tani);
}
function dogru(s, tani) {
  const d = G.d;
  if (s.masaBitti) G.evre = 'ara';
  if (s.bitti) kazan();                      // yıldız ve puan masa bittiği ANDA yazılır; kutlamada çıkan çocuk kaybetmez
  const A = masa.children[s.a], B = masa.children[s.b];
  A.classList.add('dogru'); B.classList.add('dogru');
  bekle(tani ? 40 : SURE.acilis, () => {
    balon(null, s.soz, 'iyi', sozNorm);
    zipOyna('zip_damga_0', 150, 'zip_damga_1', 220, 'zip_damga_2', 500);
    damgala(A, B);
    odakKaydir();
  });
  if (s.masaBitti) bekle((tani ? 40 : SURE.acilis) + SURE.ucus + 260, () => {
    if (s.bitti) kutla();
    else { M.masayaGec(d, d.m + 1); masaAc(); }
  });
  else if (tani) ipucu(7000);
}
// Pul neden gitti: söz de yanındaki yüz de gerçekten unutulan mektubu anlatır (neden: motor.js ac)
const PUL_SOZ = { tani: 'İlgili değiller! Bir pul gitti.', es: 'Eşini görmüştün! Bir pul gitti.', zarf: 'Bu zarfı açmıştın! Bir pul gitti.' };
function yanlis(s, tani) {
  const d = G.d, hangi = s.neden === 'es' ? s.a : s.b, yuz = d.kartlar[hangi].yuz, pul = s.tur === 'pul';
  G.yanlis = { ...s, t: saat, bitis: bekle(SURE.yanlis - (tani ? 300 : 0), () => yanlisKapat(-1)) };
  if (s.kaldi) G.evre = 'kaldi';
  for (const i of [s.a, s.b]) masa.children[i].classList.add(pul ? 'yanlis' : 'kesif');
  bekle(tani ? 40 : SURE.acilis - 60, () => {
    if (pul) { sayilar(); pulUcur(); Ses.pul(); zipOyna('zip_dusun_0', 700, 'zip_dusun_1', 700); balon(yuz, PUL_SOZ[s.neden], 'uyari', sozNorm); if (!tani) oynat(masa.children[hangi], 'kipir', 320); }
    else { zipOyna('zip_dusun_0', 900); balon(yuz, 'Yeni mektup, aklında tut!', '', sozNorm); }
  });
  if (s.kaldi) { bekle(SURE.yanlis + 250, kaldi); return; }
  bekle(SURE.erken + 1, () => { const L = G.kuyruk; G.kuyruk = []; L.forEach(dokun); });
  if (tani) ipucu(6000);
}
function yanlisKapat(haric) {
  const y = G.yanlis; if (!y) return;
  G.yanlis = null; iptal(y.bitis);
  for (const i of [y.a, y.b]) {
    masa.children[i].classList.remove('yanlis', 'kesif');
    if (G.d.masa.tur === 'zarf' && i !== haric) kapaGoster(i);
  }
  if (y.yardim >= 0) { const z = masa.children[y.yardim]; oynat(z, 'parla', 900); }          // üst üste iki pul: ilk mektubun eşi bir an parlar
}
function pulUcur() {
  const p = govde.classList.contains('genis') ? $('pullar').children[G.d.pul - G.d.giden] : $('pulCip');
  if (p) oynat(p, 'dus', 500);
}

/* Damga ve çuval: iki mektubun kopyası buluşur, damga basılır, çuvala uçar. Kopyalar dokunuşu engellemez. */
function damgala(A, B) {
  const U = $('ucus'), P = $('pano').getBoundingClientRect(), C = $('cuval').getBoundingClientRect(), a = A.getBoundingClientRect(), b = B.getBoundingClientRect(), w = a.width, h = a.height;
  const kopya = (z, r) => { const k = el('div', 'kopya ' + (z.classList.contains('ucak') ? 'ucak' : 'kraft')), m = z.querySelector('.mek').cloneNode(true); k.style.cssText = `left:${r.left}px;top:${r.top}px;width:${w}px;height:${h}px`; k.append(m); U.append(k); return k; };
  const L = [kopya(A, a), kopya(B, b)], damga = el('div', 'damga'), sade = DURGUN.matches || !L[0].animate;
  for (const z of [A, B]) { z.classList.remove('acik', 'secili', 'dogru'); z.classList.add('bos'); }
  G.d.kartlar.forEach((_, i) => { if (G.d.eslesen[i]) etiketle(i); });
  const cuval = () => { sayilar(); Ses.cuval(); oynat($('cuval'), 'zipla', 700); };
  if (sade) { Ses.damga(); bekle(420, () => { L.forEach((k) => k.remove()); cuval(); }); return; }
  const x = clamp((a.left + b.left) / 2, P.left + w * 0.62, P.right - w * 1.62), y = clamp((a.top + b.top) / 2, P.top + 8, P.bottom - h - 8), cx = C.left + C.width / 2 - w / 2, cy = C.top + C.height * 0.3 - h / 2;
  L.forEach((k, i) => {
    const r = i ? b : a, yan = (a.left <= b.left) === !i ? -1 : 1, dx = x + yan * w * 0.5 - r.left, dy = y - r.top, son = `translate(${cx - r.left}px, ${cy - r.top}px) scale(.18) rotate(${yan * 14}deg)`;
    k.animate([{ transform: 'none', easing: 'cubic-bezier(.2,.9,.3,1)' }, { transform: `translate(${dx}px, ${dy}px)`, offset: 0.26 }, { transform: `translate(${dx}px, ${dy}px)`, offset: 0.40 }, { transform: `translate(${dx}px, ${dy + 5}px) scale(.97)`, offset: 0.46 }, { transform: `translate(${dx}px, ${dy}px)`, offset: 0.62, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: son, opacity: 1, offset: 0.97 }, { transform: son, opacity: 0 }], { duration: SURE.ucus, fill: 'forwards' });
    if (yan < 0) { k.style.zIndex = 1; const iz = el('i', 'iz'); k.append(iz); iz.animate([{ opacity: 0 }, { opacity: 0, offset: 0.44 }, { opacity: 0.85, offset: 0.46 }, { opacity: 0.85 }], { duration: SURE.ucus, fill: 'forwards' }); }
  });
  const db = clamp(h * 0.95, 60, 130);
  damga.style.cssText = `left:${x + w / 2 - db * 0.41}px;top:${y + h * 0.62 - db}px;width:${db * 0.82}px;height:${db}px`; U.append(damga);
  damga.animate([{ transform: 'translateY(-60px)', opacity: 0 }, { transform: 'translateY(-46px)', opacity: 1, offset: 0.24 }, { transform: 'translateY(0)', opacity: 1, offset: 0.44, easing: 'ease-in' }, { transform: 'translateY(0)', opacity: 1, offset: 0.50 }, { transform: 'translateY(-44px)', opacity: 0, offset: 0.68 }, { transform: 'translateY(-44px)', opacity: 0 }], { duration: SURE.ucus, fill: 'forwards' });
  bekle(SURE.ucus * 0.42, () => Ses.damga());
  bekle(SURE.ucus, () => { L.forEach((k) => k.remove()); damga.remove(); cuval(); });
}

/* ── Açık gösterim: kısa bakış (durak başı) ve telefon çevrilince yeniden bakış ── */
function acikGoster(L, ms) {
  for (const i of L) acGoster(i);
  G.acikSure = { L, tam: ms, kalan: ms };
  $('pano').classList.add('bakis');
}
function bakisBasla() {
  G.evre = 'bakis'; govde.classList.add('bakista');
  acikGoster(G.d.kartlar.map((_, i) => i), G.d.masa.bakis);
  balon(null, 'İyi bak, zarflar kapanacak!');
  zipOyna('zip_bak_0', 1600);
}
function goster() {
  const d = G.d, L = d.kartlar.map((_, i) => i).filter((i) => d.gorulen[i] && !d.eslesen[i] && i !== d.ilk);
  G.dizildi = false;
  if (!L.length) return;
  yanlisKapat(-1); G.kuyruk = [];
  G.evre = 'goster'; acikGoster(L, SURE.goster);
  balon(null, 'Zarflar yeniden dizildi, bir daha bak!');
}
function acikBitir() {
  const s = G.acikSure; if (!s) return;
  G.acikSure = null; $('pano').classList.remove('bakis'); govde.classList.remove('bakista');
  s.L.forEach(kapaGoster); Ses.kapan();
  G.evre = 'oyna'; sozNorm(); yerlesim();
  if (document.activeElement === $('bHazir') || document.activeElement === document.body) odakla();
}

/* ── Durak akışı ── */
function durakAc(yol, durak, zorla) {
  isler = []; $('ucus').textContent = ''; $('kutla').textContent = ''; $('pano').className = '';
  G.d = M.masaKur(yol, durak, Math.random, zorla); G.yol = yol; G.mola = false; G.kaydedildi = false; G.evre = 'ara';
  govde.dataset.yol = yol; govde.classList.remove('bakista');
  pencere(null); ekran('oyun'); masaResimleri();
  $('durakNo').textContent = durak + 1; $('durakAd').textContent = YOL(yol).duraklar[durak];
  $('durakCip').setAttribute('aria-label', `${YOL(yol).ad}, ${durak + 1}. durak: ${YOL(yol).duraklar[durak]}`);
  $('pullar').textContent = ''; $('pullar').style.setProperty('--n', G.d.pul > 10 ? 7 : 5);
  for (let i = 0; i < G.d.pul; i++) $('pullar').append(el('i', 'pulResim'));
  zipOyna(); masaAc();
}
function kazan() {
  if (G.kaydedildi) return;
  G.kaydedildi = true;
  const d = G.d, s = M.isle(STATS, d);
  G.sonuc = s; kaydet();
  BilnetBridge.submitScore({ gameId: KOD, score: s.puan, tier: d.tier, stats: { pairs: d.ciftler.length, moves: d.hamle, stars: s.yildiz, ders: d.yol } });
}
function kutla() {
  const d = G.d, s = G.sonuc, k = $('kutla'), Y = YOL(d.yol), son = d.durak === M.DURAK.length - 1;
  G.evre = 'kutla'; sayilar(); zipSevin(); Ses.durak();
  k.textContent = '';
  const y = el('div', 'yildizlar');
  for (let i = 0; i < 3; i++) { const r = ikon('yildiz'); r.className = i < s.yildiz ? 'var' : 'yok'; r.style.setProperty('--s', i); y.append(r); if (i < s.yildiz) bekle(250 + i * 260, () => Ses.yildiz(i)); }
  k.append(y, el('b', 'kBaslik', son ? `${Y.yolu} tamam!` : `${d.durak + 1}. durak tamam!`), el('span', 'kSoz', s.yildiz === 3 ? (d.giden ? 'Harika! Mektuplar yerini buldu.' : 'Harika! Hiçbir mektubu unutmadın.') : `${d.giden} pul gitti. ${s.yildiz === 2 ? 'Çok iyi!' : 'Bir daha oynarsan yıldızın artar.'}`));
  const r = el('div', 'rota'); r.setAttribute('aria-hidden', 'true');
  Y.duraklar.forEach((_, i) => r.append(el('i', STATS.yol[d.yol][i] ? 'oldu' : '')));
  const cv = el('canvas'); r.append(cv); k.append(r);
  if (!son) k.append(el('span', 'kSira', `Sıradaki: ${d.durak + 2}. durak, ${Y.duraklar[d.durak + 1]}`));
  $('pano').classList.add('kutlama');
  balon(null, son ? 'Bütün mektuplar yerini buldu!' : 'Çuval hazır, yola çıkıyoruz!', 'iyi');
  const x = (i) => `${(i + 0.5) / 8 * 100}%`, hedef = Math.min(7, d.durak + 1); let n = 0;
  cv.style.left = x(d.durak);
  const adim = () => { zipKare(cv, son ? 'zip_dur_0' : `zip_yuru_${n++ % 4}`); if (n < 10 && !son) bekle(90, adim); else zipKare(cv, 'zip_dur_0'); };
  bekle(1000, () => { cv.style.left = x(hedef); adim(); }); zipKare(cv, 'zip_dur_0');
  if (son) { bekle(SURE.kutla - 600, yolSonu); return; }
  bekle(SURE.kutla, () => durakAc(d.yol, d.durak + 1));
}
function yolSonu() {
  const Y = YOL(G.d.yol), top = STATS.yol[G.d.yol].reduce((a, b) => a + b, 0), oteki = D.YOLLAR.find((y) => y.kod !== Y.kod && STATS.yol[y.kod].some((v) => !v));
  G.evre = 'yolsonu'; sonAc(`${Y.yolu} tamam!`, `Sekiz durağın mektupları yerini buldu. Bu yolda ${top} yıldızın var${top < 24 ? `, ${24 - top} yıldız daha toplayabilirsin.` : ', hepsi senin!'}`, [], oteki ? `${oteki.yolu}na geç` : 'Haritaya dön', () => (oteki ? durakAc(oteki.kod, M.siradaki(STATS, oteki.kod)) : menuAc()));
}
function kaldi() {
  const d = G.d; yanlisKapat(-1);
  sonAc('Mektuplar karıştı', 'Pul bitti ama sorun değil. Kalan eşler bunlardı:', M.kalanCiftler(d).map((c) => c.soz), 'Bir daha dene', () => durakAc(d.yol, d.durak));
}
function sonAc(ad, soz, liste, dugme, is) {
  $('sonAd').textContent = ad; $('sonSoz').textContent = soz; $('sonListe').textContent = '';
  for (const s of liste) $('sonListe').append(el('li', '', s));
  $('sonListe').hidden = !liste.length; $('son').classList.toggle('sevinc', !liste.length);
  $('sTekrar').textContent = ''; $('sTekrar').append(ikon(liste.length ? 'tekrar' : 'oynat'), ' ' + dugme); G.sonIs = is;
  $('sMenu').hidden = dugme === 'Haritaya dön';
  pencere('son'); $('sTekrar').focus({ preventScroll: true });
}
function pencere(ad) {                       // açık pencere varken arkadaki ekran odak ve dokunuş almaz
  for (const p of ['mola', 'son']) $(p).classList.toggle('show', p === ad);
  $('ekran-oyun').inert = !!ad;
}

/* ── Mola ── */
function molaAc() {
  if (!oyunda() || G.mola || G.evre === 'kaldi' || G.evre === 'yolsonu') return;
  G.mola = true;
  $('molaSoz').textContent = `${YOL(G.d.yol).ad} · ${G.d.durak + 1}. durak: ${YOL(G.d.yol).duraklar[G.d.durak]}`;
  pencere('mola'); $('mDevam').focus({ preventScroll: true });
}
function molaKapat() {
  if (!G.mola) return;
  G.mola = false; pencere(null); sonKare = performance.now();
  if (G.evre === 'bakis') bakisBasla();                         // yarıda kalan bakış baştan başlar: çocuk bir şey kaybetmez
  else if (G.dizildi && G.evre === 'oyna') goster();
  odakla();
}

/* ── Klavye odağı ── */
const oncelik = (i) => G.d && !G.d.eslesen[i];
function odakVer(i, sessiz) { zarflar().forEach((z, j) => { z.tabIndex = j === i ? 0 : -1; }); if (!sessiz && masa.children[i]) masa.children[i].focus({ preventScroll: true }); }
function odakla() { const i = zarflar().findIndex((z) => z.tabIndex === 0); odakVer(i >= 0 && oncelik(i) ? i : G.d.eslesen.indexOf(false)); }
const orta = (z) => { const r = z.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function enYakin(i, uygun) {
  const [x, y] = orta(masa.children[i]); let iyi = -1, en = 1e9;
  zarflar().forEach((z, j) => { if (j === i || !oncelik(j)) return; const [a, b] = orta(z), u = uygun(a - x, b - y); if (u < en) { en = u; iyi = j; } });
  return iyi;
}
function odakKaydir() {                      // odaktaki zarf eşleşip boşaldıysa odak en yakındaki dolu zarfa geçer
  const i = zarflar().findIndex((z) => z.tabIndex === 0);
  if (i < 0 || oncelik(i)) return;
  const j = enYakin(i, (dx, dy) => dx * dx + dy * dy);
  if (j >= 0) odakVer(j, document.activeElement !== masa.children[i] && document.activeElement !== document.body);
}
const OK = { ArrowLeft: (dx, dy) => (dx < -4 && Math.abs(dy) < 20 ? -dx : 1e9), ArrowRight: (dx, dy) => (dx > 4 && Math.abs(dy) < 20 ? dx : 1e9), ArrowUp: (dx, dy) => (dy < -20 ? -dy * 3 + Math.abs(dx) : 1e9), ArrowDown: (dx, dy) => (dy > 20 ? dy * 3 + Math.abs(dx) : 1e9) };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  govde.classList.add('klavye'); Ses.init();
  const tus = e.key;
  if (tus === 'p' || tus === 'P') { if (oyunda() && !e.repeat) { if (G.mola) molaKapat(); else molaAc(); } return; }
  const dugme = document.activeElement && document.activeElement.closest('button');
  if (e.repeat && (tus === 'Enter' || tus === ' ')) { e.preventDefault(); return; }      // basılı kalan tuş zarfı açıp kapatmasın
  if (!oyunda()) {
    if (OK[tus]) { e.preventDefault(); menuOk(tus); }
    else if (tus === 'Enter' && !dugme && !e.repeat) { e.preventDefault(); basla(); }
    return;
  }
  if (G.mola || G.evre === 'kaldi' || G.evre === 'yolsonu') { if (tus === 'Enter' && !dugme && !e.repeat) { if (G.mola) molaKapat(); else if ($('son').classList.contains('show')) G.sonIs(); } return; }
  if (OK[tus]) {
    e.preventDefault();
    const i = zarflar().findIndex((z) => z.tabIndex === 0);
    if (document.activeElement.parentNode !== masa) { odakla(); return; }
    const j = enYakin(i, OK[tus]); if (j >= 0) odakVer(j);
  } else if ((tus === 'Enter' || tus === ' ') && !dugme) { e.preventDefault(); odakla(); }
});

/* ── İşaretçi: her parmak ayrı izlenir; duran parmak ötekini engellemez, kalkması dokunuş sayılmaz ── */
let sonBirak = -1e9;
addEventListener('pointerdown', () => { govde.classList.remove('klavye'); }, true);
addEventListener('pointerup', () => { sonBirak = performance.now(); }, true);
const gercekTik = (e) => e.detail === 0 || performance.now() - sonBirak > 1000;       // klavye ve ekran okuyucu tıkı; parmağın ardından gelen yankı değil
masa.addEventListener('pointerdown', (e) => {
  const z = e.target.closest('.zarf');
  if (!z || e.button) return;
  e.preventDefault(); Ses.init(); odakVer(+z.dataset.i, true); dokun(+z.dataset.i);
});
masa.addEventListener('click', (e) => { const z = e.target.closest('.zarf'); if (z && gercekTik(e)) { Ses.init(); dokun(+z.dataset.i); } });
function bas(dugme, is) {
  let id = null;
  dugme.addEventListener('pointerdown', (e) => { if (!e.button) { id = e.pointerId; Ses.init(); } });
  dugme.addEventListener('pointercancel', () => { id = null; });
  dugme.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return;
    id = null; const r = dugme.getBoundingClientRect();
    if (e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8) { Ses.bas(); is(e); }
  });
  dugme.addEventListener('click', (e) => { if (gercekTik(e)) { Ses.init(); Ses.bas(); is(e); } });
}
addEventListener('contextmenu', (e) => e.preventDefault());

/* ── Menü: posta haritası ── */
const mz = { yuru: 0, kirp: false, is: null };
function menuAc() {
  isler = []; G.evre = 'menu'; G.mola = false; G.d = null; G.duzen = ''; G.acikSure = null; iptal(balonIs);
  $('ucus').textContent = ''; govde.classList.remove('bakista'); pencere(null); ekran('menu');
  yolSec(STATS.son); yerlesim(); mzKirp();
  $('bBasla').focus({ preventScroll: true });
}
function yolSec(kod) {
  G.yol = kod; STATS.son = kod; govde.dataset.yol = kod;
  for (const b of document.querySelectorAll('.yol')) {
    const y = b.dataset.yol, t = STATS.yol[y].reduce((a, c) => a + c, 0);
    b.setAttribute('aria-pressed', y === kod); b.querySelector('small').textContent = `${t}/24`; b.setAttribute('aria-label', `${YOL(y).yolu}, ${t} yıldız, toplam 24`);
  }
  G.secili = M.siradaki(STATS, kod);
  duraklariKur(); baslaYaz();
}
function baslaYaz() {
  const yeni = !STATS.yol[G.yol].some(Boolean);
  $('baslaAd').textContent = yeni ? 'Yola çık' : 'Yola devam et';
  $('baslaAlt').textContent = `${G.secili + 1}. durak: ${YOL(G.yol).duraklar[G.secili]}`;
}
function duraklariKur() {
  const h = $('harita'), acik = M.acikDuraklar(STATS, G.yol);
  for (const b of h.querySelectorAll('.durak')) b.remove();
  YOL(G.yol).duraklar.forEach((ad, i) => {
    const b = el('button', 'durak'), n = STATS.yol[G.yol][i], kilitli = i >= acik;
    b.type = 'button'; b.dataset.i = i; b.disabled = kilitli;
    b.classList.toggle('oldu', n > 0); b.classList.toggle('sira', i === G.secili); b.classList.toggle('kilitli', kilitli);
    const kutu = el('span', 'kutu'), yazi = el('span', 'dYazi'), y = el('span', 'dYildiz');
    kutu.append(el('b', '', i + 1));
    if (kilitli) y.append(ikon('kilit')); else for (let k = 0; k < 3; k++) { const r = ikon('yildiz'); if (k >= n) r.classList.add('yok'); y.append(r); }
    yazi.append(el('span', 'dAd', ad.replace('Hayvanların', 'Hayvan\u00ADların')), y); b.append(kutu, yazi);
    b.setAttribute('aria-label', `${i + 1}. durak: ${ad}${kilitli ? ', kapalı' : n ? `, ${n} yıldız` : ', açık'}`);
    bas(b, () => { if (!b.disabled) durakAc(G.yol, i); });
    h.append(b);
  });
}
function haritaCiz() {
  const h = $('harita'), W = h.clientWidth, H = h.clientHeight, dik = govde.classList.contains('dik'), sut = dik ? 2 : 4, sat = 8 / sut, L = [...h.querySelectorAll('.durak')];
  if (!W || !L.length) return;
  const kucuk = govde.classList.contains('yatay') && govde.classList.contains('ufak');      // en küçük yatay telefon: solda Zıp'ın yeri kalır, artan en kartların
  const pay = govde.classList.contains('genis') ? 46 : W < 350 ? 5 : kucuk ? 19 : 18, hx = (W - pay - (kucuk ? 6 : pay)) / sut, hy = H / sat;
  const pw = Math.min(govde.classList.contains('genis') ? clamp(W * 0.175, 250, 380) : 230, hx - (dik ? 10 : govde.classList.contains('genis') ? 60 : kucuk ? 8 : 14)), ph = clamp(hy - (dik ? 14 : 26), 56, dik ? 92 : clamp(H * 0.19, 116, 170)), N = [];
  for (let i = 0; i < 8; i++) { const r = Math.floor(i / sut), c = r % 2 ? sut - 1 - i % sut : i % sut; N.push([pay + (c + 0.5) * hx, (r + 0.5) * hy]); }
  h.style.setProperty('--pw', Math.floor(pw) + 'px'); h.style.setProperty('--ph', Math.floor(ph) + 'px');
  L.forEach((b, i) => { b.style.left = N[i][0] + 'px'; b.style.top = N[i][1] + 'px'; });
  // Yol: sıra sıra gider, uçlarda döner
  const donus = Math.min(pay + hx * 0.36, hy * 0.62 + 20);
  const cizgi = (son) => { let y = `M${N[0]}`; for (let i = 1; i <= son; i++) { const [a, b] = N[i - 1], [c, d] = N[i]; if (Math.abs(b - d) < 2) y += `L${c} ${d}`; else { const s = (Math.floor((i - 1) / sut) % 2 ? -1 : 1) * donus; y += `C${a + s} ${b} ${c + s} ${d} ${c} ${d}`; } } return y; };
  const s = $('yolCizgi'), gidilen = STATS.yol[G.yol].reduce((a, n, i) => (n ? Math.min(7, i + 1) : a), 0);
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.style.setProperty('--k', clamp(ph / 4, 14, 30));
  s.innerHTML = `<path class="kenar" d="${cizgi(7)}"/><path class="toprak" d="${cizgi(7)}"/><path class="kesik" d="${cizgi(7)}"/>${gidilen ? `<path class="gidildi" d="${cizgi(gidilen)}"/>` : ''}`;
  mz.N = N; mz.pw = pw; mz.ph = ph;
  mZipYer(G.secili, false);
  kapakYaz();
}
function kapakYaz() { resimAl(govde.classList.contains('dik') ? 'kasaba_dik' : 'kasaba'); }
function mZipYer(i, yuru) {                  // Zıp seçili durağın kutusunun önünde durur
  const cv = $('mZip'), [x, y] = mz.N[i], kose = x - mz.pw / 2, yazi = kose + $('harita').querySelector('.dYazi').offsetLeft - 1;      // Zıp durağın adına binmez
  const boy = Math.min(Math.max(61, mz.ph * (govde.classList.contains('genis') ? 1.24 : 1.06)), (yazi - Math.max(2, kose - 24)) * ZK.h / ZK.w), en = boy * ZK.w / ZK.h;
  const sol = Math.min(kose + Math.min(mz.ph * 0.62, mz.pw * 0.34) / 2 + 5, yazi - en / 2);
  cv.style.height = boy + 'px'; cv.style.width = boy * ZK.w / ZK.h + 'px';
  cv.style.transitionDuration = yuru ? '700ms' : '0ms';
  cv.style.left = sol + 'px'; cv.style.top = y + mz.ph / 2 - boy - 1 + 'px';
  if (yuru) { mz.yuru = 8; mzKirp(); } else mZipCiz();
}
function mZipCiz() { if (!oyunda()) zipKare($('mZip'), mz.yuru > 0 ? `zip_yuru_${mz.yuru % 4}` : mz.kirp ? 'zip_dur_1' : 'zip_dur_0'); }
function mzKirp() {                          // menüdeki Zıp: yürür, durunca arada göz kırpar
  iptal(mz.is); mZipCiz();
  if (mz.yuru > 0) { mz.yuru--; mz.is = bekle(88, mzKirp); return; }
  mz.is = bekle(mz.kirp ? 130 : 2600 + Math.random() * 1500, () => { mz.kirp = !mz.kirp; mzKirp(); });
}
function sec(i) {
  if (i === G.secili) return;
  G.secili = i;
  for (const b of document.querySelectorAll('.durak')) b.classList.toggle('sira', +b.dataset.i === i);
  mZipYer(i, true); baslaYaz(); Ses.bas();
}
function menuOk(tus) {
  const n = M.acikDuraklar(STATS, G.yol), k = D.YOLLAR.findIndex((y) => y.kod === G.yol);
  if (tus === 'ArrowRight') sec(Math.min(n - 1, G.secili + 1));
  else if (tus === 'ArrowLeft') sec(Math.max(0, G.secili - 1));
  else { yolSec(D.YOLLAR[(k + (tus === 'ArrowDown' ? 1 : 2)) % 3].kod); haritaCiz(); kaydet(); }
  $('bBasla').focus({ preventScroll: true });
}
const basla = () => { if (!oyunda()) durakAc(G.yol, G.secili); };

/* ── Bağlantılar ── */
bas($('bBasla'), basla);
for (const b of document.querySelectorAll('.yol')) bas(b, () => { yolSec(b.dataset.yol); haritaCiz(); kaydet(); });
bas($('bMola'), molaAc); bas($('bHazir'), () => { if (G.evre === 'bakis') acikBitir(); });
bas($('mDevam'), molaKapat); bas($('mBastan'), () => durakAc(G.d.yol, G.d.durak)); bas($('mMenu'), menuAc);
bas($('sTekrar'), () => G.sonIs()); bas($('sMenu'), menuAc);
let boyIs = 0;
function boyDegisti() {
  const yeni = yerlesim();
  if (!yeni || !G.d || G.d.masa.tur !== 'zarf') return;
  G.d.kartlar.forEach((_, i) => etiketle(i));
  if (G.mola) G.dizildi = true;                                 // yerleri molada değişti: dönünce gösterilir
  else if (G.evre === 'bakis') bakisBasla();
  else if (G.evre === 'oyna' || G.evre === 'goster') { if (G.acikSure) { G.acikSure.L.forEach(kapaGoster); G.acikSure = null; G.evre = 'oyna'; } goster(); }
}
addEventListener('resize', () => { cancelAnimationFrame(boyIs); boyIs = requestAnimationFrame(boyDegisti); });
EduKit.onHidden(molaAc, () => { sonKare = performance.now(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => yerlesim());

menuAc();
['kutu_0', 'kutu_1'].forEach(resimAl);
window.storage.get(STATS_KEY).then((r) => { if (r && r.value) { STATS = M.kayitOku(r.value); if (!oyunda()) menuAc(); } }).catch(() => {}).then(() => setTimeout(masaResimleri, 600));
requestAnimationFrame((t) => { sonKare = t; kare(t); });
