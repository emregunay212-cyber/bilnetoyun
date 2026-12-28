"use strict";
/* Günlük Kelime: "Dere Kenarı Gazetesi" ekranı. Kurallar, kayıt, gün: js/motor.js (GunlukMotor). Çizimler: tools/blender/oyunlar/gunluk-kelime.py.
   Ekran hep motorun durumundan çizilir (`ciz`): dil değişince, sayfa yenilenince, telefon dönünce hiçbir sonuç yitmez.
   Motor sonucu basış ânında yazar; buradaki süreler yalnız gösteri içindir. Yazı beklemez: prova serilirken sonraki harf dizilir. */
/* global GunlukMotor, HarfIpucu, HarfKlavyesi, SozcukBankasi, OyunGorsel */

const M = GunlukMotor, KOD = 'gunluk-kelime', $ = (id) => document.getElementById(id);
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const HAFTA = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const DILAD = { tr: 'Türkçe', en: 'İngilizce' };
const AZ = matchMedia('(prefers-reduced-motion: reduce)');
const el = (ad, sinif, yazi) => { const e = document.createElement(ad); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; return e; };
const tarih = (gun) => { const t = M.gunTarih(gun); return `${t.gun} ${AYLAR[t.ay - 1]}`; };
/** Gazete başlığındaki tarih; yıl ile gün adı dar ekranda gizlenir */
const tarihYaz = (kap, gun) => { const t = M.gunTarih(gun); kap.textContent = ''; kap.append(tarih(gun), el('span', 'uzun', ` ${t.yil} ${HAFTA[t.hafta]}`)); return kap; };

/* ================= ses (EduKit: tek AudioContext) ================= */
const { init: sesAc, tone } = EduKit.audio;
const SES = {
  harf: () => tone(620, 0.05, 'square', 0.022),
  sil: () => tone(300, 0.05, 'square', 0.02),
  kol: () => { tone(150, 0.12, 'sawtooth', 0.04); tone(95, 0.16, 'triangle', 0.09, 0.12); },
  serme: () => tone(880, 0.05, 'triangle', 0.03, 0.2),
  ipucu: () => [659, 880].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, i * 0.09)),
  dur: () => tone(210, 0.12, 'triangle', 0.05),
  dogru: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.07, 0.35 + i * 0.11)),
};

/* ================= puan kuyruğu (hub okur) ================= */
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  async submitScore(p) {
    const rec = { ...p, ts: Date.now() };
    try {
      const r = await window.storage.get(this.QUEUE_KEY); let q = [];
      try { q = r && r.value ? JSON.parse(r.value) : []; if (!Array.isArray(q)) q = []; } catch (e) { q = []; }   // bozuk kuyruk sıfırlanır, puan sessizce kaybolmaz
      q.push(rec); while (q.length > 50) q.shift(); await window.storage.set(this.QUEUE_KEY, JSON.stringify(q));
    } catch (e) { /* kayıt kapalıysa oyun yine sürer */ }
  },
};

/* ================= motor ================= */
const o = M.kur({
  banka: SozcukBankasi, isaretle: HarfIpucu.degerlendir, gecerliMi: (w) => SozcukBankasi.gecerliMi(w),
  yaz: (k, m) => { try { window.storage.set(k, m); } catch (e) { /* kayıt kapalı */ } }, gonder: (p) => BilnetBridge.submitScore(p),
});
const ui = { dil: 'tr', cur: [],                                      // cur: yuvalarda duran harfler (`dizi`den okunur)
   eski: null, gosteri: 0, sozSaat: 0, basAn: -1e9, ipucuAn: -1e9, bittiAn: -1e9, hazir: false };
/** Üst üste basış mı (ad: ui'deki basış ânı)? Sayılmayan her basış süreyi yeniden başlatır: üç, dört kez basan çocuğun sonuncusu da geçmez */
const cokBasti = (ad, ms = 600) => { const an = performance.now(), cok = an - ui[ad] < ms; if (cok) ui[ad] = an; return cok; };
const tahta = () => ui.eski || o.tahta(ui.dil);
const boy = () => M.BOY[tahta().dil];
/** Dizgi çubuğu: açık harfi yeniden yazan da atlayan da doğru yuvaya dizer; yuvalarda ne görünüyorsa BAS onu basar */
const dizi = M.dizgi(() => o.acikHarfler(tahta()), (w) => o.sozcukMu(tahta(), w));
const temizle = () => { dizi.temizle(); ui.cur = []; };
const goster = (h) => (tahta().dil === 'en' ? h.toLowerCase() : h);   // İngilizce küçük harfle: büyük I Türk çocuğuna "ı" okutur
const yeniTanisma = () => !o.istatistik().plays && !o.raf().length;

/* ================= dokunma: her parmak ayrı ================= */
/** Tarayıcı ikinci parmaktan click üretmez; basış pointer olaylarından sayılır. aninda: parmak inince (BAS), değilse aynı öğede kalkınca */
let sonBasis = null;
/* Parmak kalkınca ekran değişirse tarayıcının ardından gelen click'i altta yeni beliren düğmeye ya da tuşa düşer (raf açılır açılmaz kapanırdı): o click yutulur */
addEventListener('click', (ev) => {
  const b = sonBasis; sonBasis = null;
  if (b && ev.detail && performance.now() - b.t < 700 && !b.e.contains(ev.target)) { ev.stopImmediatePropagation(); ev.preventDefault(); }
}, true);
function dokun(e, is, aninda) {
  const inen = new Set(); let son = -1e9;
  const yap = (ev) => { son = performance.now(); if (ev.type !== 'click') sonBasis = { e, t: son }; sesAc(); is(ev); };
  e.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'mouse' && ev.button) return; if (e.disabled) return; inen.add(ev.pointerId); e.classList.add('basili'); if (aninda) yap(ev); });
  const birak = (ev) => { if (!inen.delete(ev.pointerId)) return; if (!inen.size) e.classList.remove('basili'); if (ev.type === 'pointerup' && !aninda && !e.disabled) { const r = e.getBoundingClientRect(); if (ev.clientX >= r.left - 8 && ev.clientX <= r.right + 8 && ev.clientY >= r.top - 8 && ev.clientY <= r.bottom + 8) yap(ev); } else if (ev.type === 'pointerup') son = performance.now(); };
  addEventListener('pointerup', birak, true); addEventListener('pointercancel', birak, true);
  e.addEventListener('click', (ev) => { if (ev.detail && performance.now() - son < 700) return; if (!e.disabled) yap(ev); });   // klavye ve ekran okuyucu
  return e;
}

/* ================= Kunduz ve balonu ================= */
const POZ = { dur: 'k_dur', kirp: 'k_kirp', goster: 'k_goster', diz: 'k_diz', dusun: 'k_dusun', bas: 'k_bas', sevin: 'k_sevinc_0', sevin2: 'k_sevinc_1' };
let pozSaat = 0;
function poz(ad, ms) {
  const r = $('kunduz'), T = window.OYUN_GORSEL && window.OYUN_GORSEL[KOD];
  clearTimeout(pozSaat);
  if (!T || !T.tek[POZ[ad]]) { document.body.classList.add('kunduzsuz'); return; }
  const yol = OyunGorsel.yol(KOD, POZ[ad]);
  if (r.getAttribute('src') !== yol) r.src = yol;
  r.dataset.poz = ad;
  if (ms) pozSaat = setTimeout(() => poz(tahta().bitti && !tahta().iz ? 'sevin' : 'dur'), ms);
}
$('kunduz').addEventListener('error', () => document.body.classList.add('kunduzsuz'));
$('kunduz').addEventListener('load', () => document.body.classList.remove('kunduzsuz'));
setInterval(() => { const r = $('kunduz').getAttribute('src') || ''; if (!AZ.matches && r.includes('k_dur')) poz('kirp', 160); }, 4300);
/** Balondaki söz okunacak kadar durur, sonra bekleyen soruya döner; küçük ekranda bekleyen soru görünmez (`bekler`), gazetenin başlığı görünür.
   m: söz ya da [öğe, söz, …]; sonra: bu söz okununca söylenecek ikinci söz. Balona sığmayan söz cümle cümle söylenir */
function soyle(m, ms, sonra) {
  clearTimeout(ui.sozSaat); ui.ders = false;
  const bekleyen = !m || m === bekleyenSoz(), izli = tahta().iz;
  const [, ilk, kalan] = (!bekleyen && !balonaYaz(m) && typeof m === 'string' && /^(.*?\p{L}[.!?]) (.+)$/u.exec(m)) || [];
  balonaYaz(ilk || m);
  document.body.classList.toggle('sozlu', !!m); document.body.classList.toggle('bekler', bekleyen && !izli);
  const devam = () => (kalan ? soyle(kalan, 0, sonra) : soyle(sonra || (document.body.classList.contains('bitti') ? '' : bekleyenSoz())));
  if (m && !bekleyen) ui.sozSaat = setTimeout(devam, ms || 2200 + $('balon').textContent.length * 55);
}
/** Sözü balona yazar; balon gazetenin konu satırından aşağı, cümlenin üstüne sarkıyorsa false (küçük telefonda tek satırlık yer var) */
function balonaYaz(m) {
  const b = $('balon'), ic = el('span'); ic.append(...[m || ''].flat()); b.replaceChildren(ic);
  const g = $('gazete').getBoundingClientRect(), k = $('kose').getBoundingClientRect(), sol = k.left + b.offsetLeft;
  return !g.height || sol >= g.right || sol + b.offsetWidth <= g.left || k.top + b.offsetTop + b.offsetHeight <= $('konuSira').getBoundingClientRect().bottom + 3;
}
const bekleyenSoz = () => { const t = tahta(); return t.iz ? IZSOZ : t.sonradan && !t.rows.length ? `${tarih(t.gun)} sayısı: puansız, keyfine bak.` : 'Manşetin eksik sözcüğü ne?'; };

/* ================= çizim ================= */
const yuvalar = [];
let klavye = null;

function manset() {
  const t = tahta(), i = o.ipuclari(t), kok = $('manset'); kok.textContent = '';
  kok.lang = t.dil;
  const b = el('span', 'bosluk'); b.setAttribute('role', 'img');
  for (let k = 0; k < boy(); k++) { const h = ui.cur[k], s = el('i', h ? 'dolu' : i.harfler[k] ? 'iz' : '', h ? goster(h) : i.harfler[k] ? goster(i.harfler[k]) : ''); b.append(s); }
  b.setAttribute('aria-label', 'boşluk');
  const ic = el('span'); ic.append(...(i.cumle ? [i.cumle[0], b, i.cumle[1]] : [b])); kok.append(ic);
}
/** Gazeteyi kutusuna sığdırır: önce punto; sığmazsa ipucu ile anlam sırayla (`tek`); o da sığmazsa cümle ile ipuçları sırayla (`cift`).
   Gazeteye dokununca sıradaki yüz görünür, yeni açılan ipucu kendiliğinden öne gelir. */
const yuz = { cift: 'manset', tek: 'anlam' };
function sigdir() {
  const k = $('manset'), g = $('gazete'), S = g.classList; if (g.hidden) return;
  const acik = Number($('ipuclari').dataset.acik), enAz = innerHeight < 420 && innerWidth < 700 ? 14 : 17;
  const dar = () => k.scrollHeight <= k.clientHeight + 1 && k.scrollWidth <= k.clientWidth + 1 && g.scrollHeight <= g.clientHeight + 1;
  const sigar = (p) => { k.style.fontSize = p + 'px'; return (S.contains('tek') ? ['ipucu', 'anlam'] : ['anlam']).every((ip) => { g.dataset.ip = ip; return dar(); }); };
  S.remove('tek', 'cift'); g.dataset.yuz = 'manset';
  if (acik === 2 && !sigar(enAz)) S.add('tek');
  $('bYuz').hidden = true;
  if (acik && !sigar(enAz)) { S.remove('tek'); S.add('cift'); $('bYuz').hidden = false; }
  let a = enAz, b = Math.min(88, Math.round(g.clientWidth / 9));
  if (!sigar(b)) { while (b - a > 1) { const m = (a + b) >> 1; if (sigar(m)) a = m; else b = m; } k.style.fontSize = a + 'px'; }
  const cift = S.contains('cift');
  if (cift && acik === 2) { g.dataset.yuz = 'ipucu'; if (!dar()) S.add('tek'); }
  g.dataset.yuz = cift ? yuz.cift : 'manset'; g.dataset.ip = yuz.tek;
  $('bYuz').textContent = sonrakiYuz()[2];
}
/** `cift` düzende sıradaki yüz: cümle → ipucu (→ anlam, ikisi birden sığmıyorsa) → cümle */
function sonrakiYuz() {
  const tekTek = $('gazete').classList.contains('tek');
  if (yuz.cift === 'manset') return ['ipucu', 'ipucu', 'İpucu'];
  return tekTek && yuz.tek === 'ipucu' ? ['ipucu', 'anlam', 'Anlamı'] : ['manset', yuz.tek, 'Cümle'];
}
function cevir() {
  const g = $('gazete');
  if (g.classList.contains('cift')) [yuz.cift, yuz.tek] = sonrakiYuz(); else if (g.classList.contains('tek')) yuz.tek = yuz.tek === 'anlam' ? 'ipucu' : 'anlam'; else return;
  sigdir();
}
function ipucuSatirlari() {
  const t = tahta(), i = o.ipuclari(t), kok = $('ipuclari'); kok.textContent = '';
  const satir = (ad, metin, sinif) => { const p = el('p', 'ip ' + sinif); p.append(el('b', '', ad), ' ', el('span', '', metin), ' ', el('u', 'diger', ad === 'İpucu' ? 'Anlamı' : 'İpucu')); kok.append(p); };
  if (i.ipucu) satir('İpucu', i.ipucu, 'ipucu'); else if (t.satir.ipucu) kok.append(el('p', 'ip kapali'));
  if (i.anlam) satir('Anlamı', i.anlam + (i.cumleTr ? ` · ${i.cumleTr}` : ''), 'anlam'); else kok.append(el('p', 'ip kapali'));
  kok.dataset.acik = i.anlam ? 2 : i.ipucu ? 1 : 0;
}
function yuvaCiz() {
  const t = tahta(), i = o.ipuclari(t), L = boy();
  while (yuvalar.length < L) { const y = el('button', 'yuva'), k = yuvalar.length; y.append(el('span')); yuvalar.push(y); $('yuvalar').append(y); dokun(y, () => yuvaSec(k)); }
  while (yuvalar.length > L) yuvalar.pop().remove();
  $('yuvalar').lang = t.dil; $('oyun').style.setProperty('--n', L);
  if (!ui.gosteri) ui.cur = dizi.yuvalar();
  const sira = ui.gosteri ? -1 : dizi.siradaki();
  yuvalar.forEach((y, k) => {
    const h = ui.cur[k] || '', iz = i.harfler[k];
    const yazi = h ? goster(h) : iz ? goster(iz) : '', yeni = h && y.dataset.h !== h;
    y.firstChild.textContent = yazi; y.dataset.h = h;
    y.classList.toggle('dolu', !!h); y.classList.toggle('iz', !h && !!iz);
    y.classList.toggle('sirada', k === sira);
    if (yeni) oyna(y.firstChild, 'otur');
    y.setAttribute('aria-label', h ? `${k + 1}. harf ${yazi}, dokun ve çıkar` : iz ? `${k + 1}. harf, ipucu ${yazi}` : `${k + 1}. harf boş, dokun ve buraya diz`);
  });
  $('bBas').classList.toggle('hazir', !ui.gosteri && dizi.tam());
  manset();
}
/** Bir kezlik sınıf canlandırması: ardarda basınca baştan başlar */
function oyna(e, sinif) { e.classList.remove(sinif); void e.offsetWidth; e.classList.add(sinif); }

/** Kâğıttaki ve balondaki işaretli küçük harf; noktası ya da kuyruğu olan kutusunda ona göre yer alır */
function kalip(h, durum) { const y = goster(h), k = el('i', /[ÜİÖĞ]/.test(y) ? 'noktali' : /[ÇŞj]/.test(y) ? 'kuyruklu' : /[gpqy]/.test(y) ? 'kuyruklu alcak' : '', y); HarfIpucu.isle(k, durum); return k; }
function provaCiz(yeniSon) {
  const t = tahta(), L = $('provaListe'); L.textContent = '';
  t.rows.forEach((r, n) => {
    const li = el('li', r.ip ? 'prova ip' : 'prova');
    if (r.ip) { li.append(ikon('ampul'), el('span', '', 'İpucu')); li.setAttribute('aria-label', `${n + 1}. kâğıt: ipucu`); }
    else {
      li.lang = t.dil; const O = HarfIpucu.OKUNUS;
      [...r.guess].forEach((h, k) => { const c = kalip(h, M.COZ[r.marks[k]]); c.style.setProperty('--k', k); li.append(c); });
      li.setAttribute('aria-label', `${n + 1}. kâğıt ` + [...r.guess].map((h, k) => `${goster(h)} ${O[M.COZ[r.marks[k]]]}`).join(', '));
    }
    if (yeniSon && n === t.rows.length - 1) li.classList.add('yeni');
    L.append(li);
  });
  for (let n = t.rows.length; n < M.KAGIT; n++) { const b = el('li', 'prova bos'); b.setAttribute('aria-hidden', 'true'); L.append(b); }   // geniş ekranda altı kâğıtlık pano
}
const ikon = (ad) => { const r = el('img', 'oy-ikon'); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };

function klavyeCiz() {
  const t = tahta(), kapa = t.bitti && !t.iz && !ui.gosteri;
  if (!klavye) klavye = HarfKlavyesi.kur($('kasa'), { dil: t.dil, onHarf: harf, onSil: sil, onGir: bas, ad: 'Harf kasası' });
  klavye.dil(t.dil); $('kasa').lang = t.dil; $('kasa').dataset.dil = t.dil;
  klavye.durumlar(HarfIpucu.klavye(t.rows.filter((r) => !r.ip).map((r) => ({ tahmin: r.guess, sonuc: r.marks.map((m) => M.COZ[m]) }))));
  klavye.kapat(kapa);
}
function ustCiz() {
  const t = tahta(), n = o.kagit(t), s = o.seri();
  document.querySelectorAll('.dil').forEach((b) => { const d = b.dataset.m, x = o.tahta(d); b.setAttribute('aria-pressed', String(d === ui.dil && !ui.eski)); b.classList.toggle('basildi', x.bitti && !x.iz); });
  $('kagitSay').textContent = n; $('kagitCip').setAttribute('aria-label', `${n} kâğıt kaldı`); $('kagitCip').hidden = t.bitti;
  $('seriCip').hidden = s < 2; $('seriCip').textContent = `${s} gün üst üste`;
  $('bIpucu').disabled = !o.ipuclari(t).kolAcik; $('bIpucu').hidden = t.bitti;
  $('bIpucu').setAttribute('aria-label', 'İpucu aç, bir kâğıt gider');
}
function ciz(sec = {}) {
  const t = tahta(), son = t.bitti && !t.iz && !ui.gosteri;
  document.body.classList.toggle('bitti', son); document.body.classList.toggle('izli', t.iz);
  $('bitti').hidden = !son;
  for (const id of ['gazete', 'dizgi', 'provalar', 'kasa']) $(id).hidden = son;
  tarihYaz($('gGun'), t.gun); $('konu').textContent = t.satir.konu || ''; $('konu').hidden = !t.satir.konu;
  ustCiz(); ipucuSatirlari(); yuvaCiz(); provaCiz(sec.yeniProva); klavyeCiz(); sigdir();
  if (son) bittiCiz();
  if (!sec.sozKalsin) soyle(son ? '' : bekleyenSoz());
  elGoster();
}

/* ================= harf dizmek ================= */
const oynanir = () => { const t = tahta(); return ui.hazir && !ui.gosteri && (!t.bitti || t.iz) && $('raf').hidden; };
function harf(h) {
  if (!oynanir()) return;
  sesAc();
  const t = tahta(), sira = t.iz ? [...t.hedef][dizi.siradaki()] : h;
  if (sira && sira !== h) { SES.dur(); oyna($('yuvalar'), 'salla'); soyle(`Sıradaki harf ${goster(sira)}.`); return; }   // izde yalnız doğru harf oturur: kimse takılmaz
  if (!dizi.harf(h)) { oyna($('bBas'), 'hopla'); return; }
  SES.harf(); yuvaCiz(); if (yuz.cift !== 'manset') { yuz.cift = 'manset'; sigdir(); } elGoster();
  if (dizi.tam()) poz('goster', 1600); else poz('diz', 700);
}
function sil() { if (oynanir() && dizi.sil()) { SES.sil(); yuvaCiz(); elGoster(); } }
/** Yuvaya dokunmak: boş yuva seçilir; dizilmiş harf çıkar, birkaçını çıkaran soldan sağa yeniden yazar */
function yuvaSec(k) { const n = oynanir() && dizi.sec(k); if (!n) return; if (n === 'cikti') SES.sil(); yuvaCiz(); elGoster(); }

/* ================= basmak ================= */
const IZSOZ = 'İzin üstünden diz, BAS!';
const DUR = {
  kisa: (r) => (o.ipuclari(tahta()).harfler.every(Boolean) ? IZSOZ : `${r.eksik} harf daha diz.`),
  unlusuz: () => 'Ünlü harfi yok, okunmuyor. Kâğıt gitmedi.',
  bilinmiyor: () => 'Bu sözcük sözlükte yok. Kâğıt gitmedi.',
  ayni: () => 'Bunu bastık! Başka sözcük dene.',
};
const ISARET = { yerinde: ' yerinde! ', baska: ' var, yeri başka. ', yok: ' sözcükte yok.' };
/** İlk kez çıkan işaretin sözü: harf balonda da kâğıttaki işaretiyle durur (işaret tablosu yalnız geniş ekranda var) */
function isaretSozu(r) {
  if (r.isaret.every((d) => d === 'yok')) return 'Bu harfler sözcükte yok.';
  return r.ilk.flatMap(([d, h]) => { const k = kalip(h, d); k.classList.add('im'); return [k, ISARET[d]]; });
}
function acilanSozu(a) { return a === 'ipucu' ? 'Gazetede yeni ipucu var!' : a === 'anlam' ? 'Anlamı da basıldı, bak!' : a === null || a === undefined ? 'Bir kâğıt daha!' : `${a + 1}. harf açıldı!`; }
/** İpucu düğmesinin sözü bedelini de söyler; küçük telefonda balona tek satır sığar */
function ipucuSozu(a) { return `Bir kâğıt gitti, ${a === 'ipucu' ? 'ipucu geldi!' : a === 'anlam' ? 'anlamı geldi!' : `${a + 1}. harf açıldı!`}`; }
const kolCek = () => { const p = $('kose'); oyna(p, 'cek'); oyna($('bBas'), 'cekildi'); };

function bas() {
  if (!oynanir()) return;
  if (!dizi.dolu() && cokBasti('basAn')) return;                      // boş yuvayla üst üste basmak az önceki sözü silmesin
  if (!dizi.dolu() && ui.ders) { SES.dur(); oyna($('yuvalar'), 'salla'); return; }   // bir kez anlatılan işaret okunurken de silinmesin
  sesAc();
  const t = tahta(), yazi = dizi.oku(), r = o.bas(t, yazi);
  if (DUR[r.tur]) { SES.dur(); oyna($('yuvalar'), 'salla'); soyle(DUR[r.tur](r)); poz('dusun', 1800); if (dizi.tam()) $('el').classList.remove('var'); return; }   // el, basılmayan sözcükte BAS'ı göstermeyi bırakır
  ui.basAn = performance.now(); temizle(); kolCek(); SES.kol(); poz('bas', 700);
  if (r.tur === 'yanlis') {
    ciz({ yeniProva: true, sozKalsin: true }); SES.serme();
    if (typeof r.acilan === 'string') { yuz.cift = 'ipucu'; yuz.tek = r.acilan; sigdir(); }
    if (r.ilk.length) { soyle(isaretSozu(r), 0, acilanSozu(r.acilan)); ui.ders = true; } else soyle(acilanSozu(r.acilan));
    if (typeof r.acilan === 'string') oyna($('ipuclari'), 'yeniSatir');
    return;
  }
  if (r.tur === 'bilemedi') { ciz({ yeniProva: true, sozKalsin: true }); soyle(`Sözcük ${sozcukYaz(t)}. İzin üstünden diz, BAS!`); return; }
  if (r.tur !== 'dogru' && r.tur !== 'izBasildi') return;
  // Doğru sözcük: kalıp manşete oturur, merdane geçer, sayfa çıkar. Kayıt çoktan yazıldı.
  ui.cur = [...yazi];
  if (r.tur === 'dogru') SES.dogru();
  gosteriBasla(r);
}
const sozcukYaz = (t) => (t.dil === 'en' ? t.hedef.toLowerCase() : t.satir.s);
function gosteriBasla(r) {
  const t = tahta();
  ui.gosteri = setTimeout(gosteriBitir, AZ.matches ? 350 : 1000);
  ciz({ yeniProva: r.tur === 'dogru', sozKalsin: true });
  document.body.classList.add('basiliyor');
  soyle(r.tur !== 'dogru' ? 'Sayfa çıkıyor!' : t.sonradan ? 'Basıldı! Rafa kaldırıyorum.' : `Basıldı! ${r.puan} puan.`); poz('sevin', 0);
}
function gosteriBitir() { clearTimeout(ui.gosteri); ui.gosteri = 0; ui.bittiAn = performance.now(); temizle(); document.body.classList.remove('basiliyor'); ciz(); }

function ipucuBas() {
  if (!oynanir() || cokBasti('ipucuAn', 1000)) return;                // üst üste dokunan çocuğun iki kâğıdı gitmesin; yeni ipucu önce okunsun
  const t = tahta(), r = o.ipucuAc(t);
  if (r.tur !== 'acildi') { soyle(o.kagit(t) === 1 ? 'Son kâğıt: bunu sen bulacaksın!' : 'Başka ipucu kalmadı.'); return; }
  ui.ipucuAn = performance.now(); SES.ipucu(); kolCek(); poz('goster', 1500);
  if (typeof r.acilan === 'string') { yuz.cift = 'ipucu'; yuz.tek = r.acilan; } else if (r.acilan !== null) dizi.ac(r.acilan, ui.cur);
  ciz({ yeniProva: true, sozKalsin: true }); soyle(ipucuSozu(r.acilan)); oyna($('kagitCip'), 'hopla');
  if (typeof r.acilan === 'string') oyna($('ipuclari'), 'yeniSatir');
}

/* ================= basılan sayfa ================= */
/** Sayfanın bütün yazıları `em`: kutuya sığan en büyük ölçü bulunur. Alçak kutuda (küçük telefonda Hatırla köşesiyle) süs ve alt satır
   çekilir (`kisa`); o da yetmezse sayfa yazısı kadar uzar, ekran kayar: anlam hiçbir zaman kesilmez */
function sayfaSigdir(k) {
  if (!k || !k.clientHeight) return;
  const alt = k.lastElementChild, govde = k.querySelector('.sGovde');
  const pay = () => k.getBoundingClientRect().bottom - (alt.offsetHeight ? alt : govde).getBoundingClientRect().bottom - 6;   // yazının altında kalan boşluk
  const sigar = (p) => { k.style.fontSize = p + 'px'; return pay() >= 0 && k.scrollWidth <= k.clientWidth + 1; };
  let a = 11, b = 46;
  k.style.minHeight = ''; k.classList.remove('kisa');
  if (!sigar(a)) { k.classList.add('kisa'); if (!sigar(a)) k.style.minHeight = Math.ceil(k.offsetHeight - pay()) + 'px'; }
  while (b - a > 0.5) { const m = (a + b) / 2; if (sigar(m)) a = m; else b = m; }
  k.style.fontSize = a + 'px';
}
const sayfalariSigdir = () => document.querySelectorAll('.sayfa').forEach(sayfaSigdir);
function sayfaKur(s) {
  const k = el('article', 'sayfa'), en = s.dil === 'en', w = en ? s.sozcuk.toLowerCase() : s.satir.s, b = M.bol(s.satir.cumle, s.satir.s, s.dil);
  const ust = el('div', 'gBas'); ust.append(el('b', 'gAd', 'Dere Kenarı Gazetesi'), tarihYaz(el('span'), s.gun));
  k.append(ust);
  const m = el('p', 'sManset'); m.lang = s.dil;
  if (b) { m.append(b[0], el('mark', '', en ? w : s.satir.cumle.slice(b[0].length, s.satir.cumle.length - b[1].length)), b[1]); k.append(m); }
  const g = el('div', 'sGovde'), a = el('div', 'sAnlam'), ad = el('h2', '', w); ad.lang = s.dil; a.append(ad);
  const anlam = en ? s.satir.tr : s.satir.anlam;
  if (anlam) a.append(el('p', '', anlam));
  if (en && s.satir.cumleTr) a.append(el('p', 'ceviri', s.satir.cumleTr));
  g.append(a);
  const mu = el('div', 'muhurler'); mu.setAttribute('role', 'img');
  if (s.muhur) { for (let i = 0; i < 3; i++) mu.append(el('i', i < s.muhur ? 'muhur' : 'muhur bos')); mu.setAttribute('aria-label', `${s.muhur} mühür`); g.append(mu); }
  k.append(g, el('i', 'sSutun'));
  k.append(el('p', 'sAlt', s.sonradan ? 'Sonradan basıldı' : s.baski ? `${s.baski}. baskıda bulundu` : 'Birlikte bastık'));
  return k;
}
function bittiCiz() {
  const t = tahta(), s = o.sayfa(t.dil, t.gun), yer = $('sayfaYeri'); yer.textContent = '';
  if (s) yer.append(sayfaKur(s));
  const oteki = ui.dil === 'tr' ? 'en' : 'tr', x = o.tahta(oteki), b = $('bSonraki');
  ui.sonraki = ui.eski ? { ad: 'Bugünün gazetesi', is: () => dilSec(ui.dil) } : o.yeniGunVar(ui.dil) ? { ad: 'Yeni gazete geldi!', is: () => { o.gunBak(); dilSec(ui.dil); } } : !x.bitti || x.iz ? { ad: `${DILAD[oteki]} sayfa`, is: () => dilSec(oteki) } : null;
  b.hidden = !ui.sonraki; $('yarin').hidden = !!ui.sonraki;
  if (ui.sonraki) b.textContent = ui.sonraki.ad;
  $('yarin').textContent = 'İki sayfa da basıldı. Yarın yeni gazete çıkar!';
  hatirlaCiz(); sayfalariSigdir(); poz('sevin', 0);
}
function hatirlaCiz() {
  const h = ui.hYanit ? ui.hYanit.soru : o.hatirla(), k = $('hatirla');
  k.hidden = !h || !!h.yapildi; if (k.hidden) return;
  const w = h.dil === 'en' ? h.sozcuk.toLowerCase() : h.sozcuk;
  const soru = $('hSoru'), b = el('b', '', w); b.lang = h.dil; soru.textContent = ''; soru.append(b, ' ne demekti?');
  const kap = $('hSecenek'); kap.textContent = '';
  h.secenek.forEach((s, i) => {
    const d = el('button', 'secenek'); d.append(el('span', '', s));
    if (ui.hYanit) { d.disabled = true; if (i === h.dogru) { d.classList.add('dogru'); d.prepend(ikon('tik')); } else if (i === ui.hYanit.secilen) d.classList.add('degil'); }
    else dokun(d, () => { const y = o.hatirYanit(i); if (!y) return; ui.hYanit = { ...y, secilen: i }; if (y.dogru) SES.ipucu(); else SES.dur(); hatirlaCiz(); soyle(y.dogru ? 'Evet, hatırladın!' : 'Doğrusu tikli olan.', 5000); });
    kap.append(d);
  });
}

/* ================= raf ================= */
function rafCiz() {
  const L = o.raf(), I = o.istatistik(), kok = $('rafIc'); kok.textContent = '';
  const oz = $('rafOzet'); oz.textContent = L.length ? `${L.length} sayfa` : 'İlk sayfanı basınca buraya gelecek.';
  if (L.length && I.streak > 1 && o.seri()) oz.append(el('span', 'uzun', ` · ${o.seri()} gün üst üste`));
  const kart = (s) => { const b = el('button', 'kart'), w = el('b', '', s.dil === 'en' ? s.sozcuk.toLowerCase() : s.satir.s); w.lang = s.dil; b.append(el('small', '', tarih(s.gun)), w); const m = el('span', 'mk'); for (let i = 0; i < s.muhur; i++) m.append(el('i', 'muhur')); b.append(m); dokun(b, () => rafSayfaAc(s)); return b; };
  for (let c = Math.ceil(L.length / 7) - 1; c >= 0; c--) {
    const P = L.slice(c * 7, c * 7 + 7), k = el('section', 'cilt' + (P.length === 7 ? ' tam' : '')), h = el('h3'); h.append(el('i', 'ciltResim'), `${c + 1}. cilt`, el('small', '', P.length === 7 ? 'tamam' : `${7 - P.length} sayfa daha`));
    const g = el('div', 'kartlar'); P.forEach((s) => g.append(kart(s))); for (let i = P.length; i < 7; i++) g.append(el('span', 'kart yok')); k.append(h, g); kok.append(k);
  }
  const e = el('section', 'cilt eksik'), g = el('div', 'kartlar'); e.append(el('h3', '', 'Basılmamış sayılar'), el('p', 'not', 'Puansız; istediğini aç.'), g);
  const gunler = [...new Set(['tr', 'en'].flatMap((d) => o.eksikler(d)))].sort((a, b) => b - a);
  for (const gun of gunler) for (const d of ['tr', 'en']) if (o.eksikler(d).includes(gun)) { const b = el('button', 'kart acik'); b.append(el('small', '', tarih(gun)), el('b', '', DILAD[d])); dokun(b, () => eskiAc(d, gun)); g.append(b); }
  if (gunler.length) kok.append(e);
}
let rafOdak = null;
function rafAc() { rafOdak = document.activeElement; rafCiz(); rafSayfaKapat(); $('raf').hidden = false; $('rafIc').scrollTop = 0; $('oyun').inert = true; $('bRafKapat').focus({ preventScroll: true }); }
function rafKapat() { if (!$('rafSayfa').hidden) { rafSayfaKapat(); return; } $('raf').hidden = true; $('oyun').inert = false; if (rafOdak && rafOdak.isConnected) rafOdak.focus({ preventScroll: true }); }
function rafSayfaAc(s) { const k = $('rafSayfa'); k.textContent = ''; k.append(sayfaKur(s)); k.hidden = false; $('rafIc').hidden = true; sayfalariSigdir(); $('bRafKapat').focus({ preventScroll: true }); }
function rafSayfaKapat() { $('rafSayfa').hidden = true; $('rafIc').hidden = false; }
function eskiAc(dil, gun) { const t = o.eskiTahta(dil, gun); if (!t) return; rafSayfaKapat(); rafKapat(); birak(); ui.eski = t; ui.dil = dil; ciz(); }

/* ================= dil, gün, el ================= */
/** Yarım yazıyı ve süren gösteriyi bırakır (kayıt motorda, yitmez) */
function birak() { yuz.cift = 'manset'; yuz.tek = 'anlam'; clearTimeout(ui.gosteri); ui.gosteri = 0; temizle(); ui.hYanit = null; document.body.classList.remove('basiliyor'); }
function dilSec(d) { birak(); ui.eski = null; ui.dil = d; if (o.yeniGunVar(d)) o.gunBak(d); ciz(); poz(tahta().bitti && !tahta().iz ? 'sevin' : 'dur'); }

/** İlk kez açan çocuğa el: önce harf kasasını, harfler dolunca BAS'ı gösterir; ilk kâğıt gidince çekilir (her çizimde yeniden bakılır) */
function elGoster() {
  const e = $('el'), t = tahta(), goz = ui.hazir && !ui.eski && yeniTanisma() && !t.rows.length && oynanir();
  const hedef = !goz ? null : dizi.tam() ? $('bBas') : !dizi.dolu() ? $('kasa').querySelector('[data-harf="A"]') : null;
  e.classList.toggle('var', !!hedef); if (!hedef) return;
  const r = hedef.getBoundingClientRect(); e.style.transform = `translate(${Math.round(r.left + r.width / 2)}px, ${Math.round(r.top + r.height * 0.55)}px)`;
}
function gunBak(donus) {
  if (!ui.hazir) return;
  const bos = !dizi.dolu() && !ui.gosteri && !ui.eski, t = tahta();
  if (!donus && (t.bitti || !bos)) { if (t.bitti && !ui.gosteri && !document.body.classList.contains('basiliyor') && o.yeniGunVar(ui.dil) && !$('bitti').hidden) bittiCiz(); return; }   // okuyan çocuğun önünden sayfa kaçmaz: düğme "Yeni gazete geldi!" der
  if (bos && o.gunBak().length) { ui.hYanit = null; ciz(); }
}
async function tazele() {
  if (!ui.hazir) return;
  const [a, b] = await Promise.all([M.SAVE, M.STATS].map((k) => window.storage.get(k)));
  if (o.tazele(a && a.value, b && b.value) && !ui.gosteri) { temizle(); ciz(); }
  gunBak(true);
}

/* ================= düğmeler ================= */
document.querySelectorAll('.dil').forEach((b) => dokun(b, () => { if (ui.eski || ui.dil !== b.dataset.m) dilSec(b.dataset.m); }));
dokun($('bBas'), bas, true); dokun($('bIpucu'), ipucuBas); dokun($('bRaf'), rafAc); dokun($('bRafKapat'), rafKapat); dokun($('gazete'), cevir); dokun($('bSonraki'), () => ui.sonraki && ui.sonraki.is());
/* Klavyeyle oynayan çocuk fareye geçmesin: basılan sayfada Enter ana düğmenindir. Tab ile bir düğmeye gelinmişse o düğmenin; sözcüğü basan
   Enter'ın ardından gelen (çift ya da basılı tutulan) sayılmaz. */
let sekmeyle = false;
addEventListener('pointerdown', () => { sekmeyle = false; }, true);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('raf').hidden) { e.preventDefault(); rafKapat(); }
  if (e.key === 'Tab') sekmeyle = true;
  if (e.key !== 'Enter' || $('bitti').hidden || !$('raf').hidden || !ui.sonraki || (sekmeyle && document.activeElement.matches('button'))) return;
  e.preventDefault();
  if (!e.repeat && !cokBasti('bittiAn')) ui.sonraki.is();
});
addEventListener('resize', () => { sigdir(); sayfalariSigdir(); elGoster(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (ui.hazir) { sigdir(); sayfalariSigdir(); } });
addEventListener('contextmenu', (e) => e.preventDefault());
HarfIpucu.anahtar($('anahtar'));
EduKit.onHidden(() => {}, tazele);
setInterval(() => gunBak(false), 20000);

/* ================= resimler: inmezse sayfa düz renklerle durur ================= */
const RESIM = window.OYUN_GORSEL && window.OYUN_GORSEL[KOD];
const istendi = new Set();
function resimIste(ad) {
  if (!RESIM || !RESIM.tek[ad] || istendi.has(ad)) return;
  istendi.add(ad);
  const r = new Image(), yol = OyunGorsel.yol(KOD, ad);
  if (!ad.startsWith('k_')) r.onload = () => { document.documentElement.style.setProperty('--g-' + ad, `url("${yol}")`); document.documentElement.classList.add('g-' + ad); };
  r.src = yol;
}
const DIK = matchMedia('(orientation: portrait)'), duvar = () => resimIste(DIK.matches ? 'matbaa_dik' : 'matbaa');   // iki duvardan yalnız görüneni iner
duvar(); DIK.addEventListener('change', duvar);
if (RESIM) Object.keys(RESIM.tek).forEach((ad) => { if (!ad.startsWith('matbaa')) resimIste(ad); });

Promise.all([M.SAVE, M.STATS].map((k) => window.storage.get(k))).then(([a, b]) => {
  o.yukle(a && a.value, b && b.value);
  if (o.tahta('tr').bitti && !o.tahta('tr').iz && !o.tahta('en').bitti && o.tahta('en').rows.length) ui.dil = 'en';   // yarım kalan sayfadan sürdür
  ciz(); ui.hazir = true; poz(tahta().bitti && !tahta().iz ? 'sevin' : 'dur');
  if (yeniTanisma() && !tahta().rows.length) { const uzun = 'Manşette bir sözcük eksik. Harfleri diz, BAS!'; soyle(balonaYaz(uzun) ? uzun : 'Harfleri diz, BAS!'); }
  document.body.classList.add('hazir'); setTimeout(elGoster, 700);
});
SozcukBankasi.hazirla().catch(() => false);   // geniş liste: inmezse motor her sözcüğü kabul eder
