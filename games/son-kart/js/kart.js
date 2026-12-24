/* ============================================
   SON KART — Kart düğümü ve uçuş (tarayıcı)
   Kart yüzü resimdir (kart_g … kart_w), sayı ve ad gerçek yazıdır. Resim inmezse yüzü CSS çizer (.resimsiz).
   Boy: --w (kart eni). Üst üste duran elde yalnız sol üstteki etiket görünür: sayı + mevsim amblemi.
   ============================================ */
/* global SK_Masalar, OyunGorsel */
const SonKartKart = (() => {
  'use strict';
  const M = SK_Masalar, el = (etiket, sinif, metin) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin !== undefined) e.textContent = metin; return e; };
  const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
  const ISARET = { skip: 'is_atla', rev: 'is_yon', wild: 'is_bulut', wd4: 'is_bulut' };
  const ETIKET = { skip: 'ATLA', rev: 'YÖN', d2: 'İKİ KART', wild: 'RÜZ\u00ADGÂR', wd4: 'RÜZ\u00ADGÂR' };       // yumuşak tire: dar köşede iki satır

  /* Resim ancak ilk kare çizildikten sonra istenir: hepsi baştan istenirse Safari'nin motoru (WebKit) yavaş ağda
     resimler inene dek hiç kare çizmez, çocuk boş ekran görür ve "Oyna" çalışmaz. */
  let sirada = [];
  const iste = (is) => { if (sirada) sirada.push(is); else is(); };
  requestAnimationFrame(() => requestAnimationFrame(() => { const s = sirada; sirada = null; s.forEach((is) => is()); }));
  // index.html'deki resimler de bekler: data-ikon yazılsa oyun-gorsel.js onları hemen isterdi
  for (const r of document.querySelectorAll('img[data-resim]')) { r.draggable = false; iste(() => { r.src = OyunGorsel.yol(...r.dataset.resim.split('/')); }); }

  const resim = (ad, sinif) => { const r = el('img', sinif); r.alt = ''; r.draggable = false; iste(() => { r.src = OyunGorsel.yol('son-kart', ad); }); return r; };
  /** Mevsim amblemi; resim inmezse baş harfi görünür */
  const amblem = (m, sinif) => { const s = el('span', 'amb m-' + m + (sinif ? ' ' + sinif : '')); s.append(resim('amb_' + m)); s.dataset.harf = M.MEVSIM_BAS[m][0]; return s; };

  /** c: { c, v, id }. etiketli: düğme mi (elde), süs mü */
  function kur(c, etiket) {
    const k = el(etiket || 'span', 'kart m-' + c.c + ' v-' + c.v), kose = el('span', 'kose'), pen = el('span', 'pen');
    k.dataset.id = c.id;
    if (etiket === 'button') k.type = 'button';
    const yazi = c.v === 'd2' ? '+2' : c.v === 'wd4' ? '+4' : /^\d$/.test(c.v) ? c.v : '';
    if (yazi) kose.append(el('b', yazi.length > 1 ? 'cift' : '', yazi));
    if (ISARET[c.v]) { kose.append(resim(ISARET[c.v], 'isk')); kose.dataset.ad = ETIKET[c.v]; }      // işaret inmezse adı görünür
    if (c.c !== 'w') kose.append(amblem(c.c));
    if (ISARET[c.v]) pen.append(resim(ISARET[c.v], 'isb'));
    if (yazi) pen.append(el('b', yazi.length > 1 ? 'cift' : '', yazi));
    k.append(kose, pen);
    if (ETIKET[c.v]) k.append(el('span', 'ad', ETIKET[c.v]));
    if (c.v === '6' || c.v === '9') k.classList.add('alti');            // 6 ile 9 karışmasın: altı çizili
    for (const e of [kose, pen]) e.setAttribute('aria-hidden', 'true');
    return k;
  }
  const arka = (sinif) => el('span', 'kart arka' + (sinif ? ' ' + sinif : ''));

  /** Düğümü, `kutu` dikdörtgeninden kendi yerine uçurur. sabit: kendi duruşu (dönüklük) */
  function gel(dugum, kutu, { sure = 260, gecik = 0, sabit = '', son } = {}) {
    if (!kutu || DURGUN.matches || !dugum.animate) { if (son) son(); return; }
    const h = dugum.getBoundingClientRect(), k = dugum.offsetWidth || 1;
    const dx = kutu.left + kutu.width / 2 - (h.left + h.width / 2), dy = kutu.top + kutu.height / 2 - (h.top + h.height / 2);
    const a = dugum.animate([
      { transform: `translate(${dx}px, ${dy}px) ${sabit} scale(${kutu.width / k})`, offset: 0 },
      { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 26}px) ${sabit} scale(${(1.12 + kutu.width / k) / 2})`, offset: 0.6 },
      { transform: sabit || 'none', offset: 1 },
    ], { duration: sure, delay: gecik, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' });
    dugum.classList.add('ucuyor');
    a.onfinish = a.oncancel = () => { dugum.classList.remove('ucuyor'); if (son) son(); };
  }
  /** a kutusundan b kutusuna kapalı (ya da verilen) bir kart uçar, varınca kaybolur */
  function ucur(a, b, { sure = 300, gecik = 0, dugum } = {}) {
    if (DURGUN.matches || !a || !b || !b.width) return;
    const k = dugum || arka();
    k.classList.add('ucan');
    k.style.setProperty('--w', a.width + 'px');
    k.style.left = a.left + 'px'; k.style.top = a.top + 'px';
    document.body.append(k);
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
    const an = k.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.6}px, ${dy * 0.6 - 20}px) scale(.8)`, opacity: 1, offset: 0.6 }, { transform: `translate(${dx}px, ${dy}px) scale(${Math.min(1, b.width / a.width) * 0.7})`, opacity: 0.2 }],
      { duration: sure, delay: gecik, easing: 'ease-in-out', fill: 'both' });
    an.onfinish = an.oncancel = () => k.remove();
  }

  return { el, iste, resim, amblem, kur, arka, gel, ucur, DURGUN };
})();
window.SonKartKart = SonKartKart;
