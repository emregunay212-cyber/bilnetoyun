/* ============================================
   SON KART — Ekranlar (çizen katman): yerleşim, masa, el, rakipler, pencereler. Kural bilmez; game.js söyler, burası gösterir.
   Boyların tek kaynağı yerlesim(). Bütün yazılar textContent ile yazılır.
   ============================================ */
/* global SK_Masalar, SonKartKart, OyunGorsel */
const SonKartUI = (() => {
  'use strict';
  const M = SK_Masalar, K = SonKartKart, { el, amblem } = K, { clamp } = EduKit;
  const $ = (id) => document.getElementById(id), b = document.body, kok = document.documentElement.style;
  const px = (ad, v) => kok.setProperty(ad, Math.round(v * 10) / 10 + 'px');
  const ikon = (ad, sinif) => { const r = el('img', sinif || 'oy-ikon'); K.iste(() => { r.src = OyunGorsel.yol('ortak', ad); }); r.alt = ''; r.draggable = false; return r; };
  let is_ = {};                          // game.js'in verdiği işler
  let G = null, v = null;                // v: masanın son görünüşü
  let D = { kg: 78, gen: 300, mk: 90, duzen: null, L: [] };

  /* ── Çift dokunuş ── küçük çocuk çoğu şeye iki kez dokunur. İkinci dokunuş, ilkinin açtığı pencereye ya da parmağın altına yeni gelen düğmeye, karta sayılmaz. ── */
  const CIFT = 550;
  let acildi = -CIFT, iz = { t: -CIFT, x: 0, y: 0, d: null };       // son pencerenin açıldığı an; iş yapan son dokunuş
  const izle = (e, d) => { iz = { t: performance.now(), x: e.clientX, y: e.clientY, d }; };
  const ikinciMi = (e, d) => d !== iz.d && performance.now() - iz.t < CIFT && Math.hypot(e.clientX - iz.x, e.clientY - iz.y) < 40;

  /* ── Düğme: basan parmak AYNI düğmede kalkınca çalışır; ekranda duran başka parmak engellemez. Klavyenin click'i (detail 0) ayrıca. ──
     Son basan parmak geçerlidir: o sırada başka düğmede ya da kartta duran parmağın kalkması bir şey yapmaz. */
  let basan = null;
  function bas(d, is) {
    let id = null;
    const birak = () => { id = null; d.classList.remove('basili'); };
    d.addEventListener('pointerdown', (e) => { if (e.button > 0 || d.disabled || ikinciMi(e, d)) return; id = e.pointerId; basan = { id, birak }; d.classList.add('basili'); try { d.setPointerCapture(id); } catch { /* yapay olay */ } });
    d.addEventListener('pointerup', (e) => {
      if (e.pointerId !== id) return;
      birak();
      const k = d.getBoundingClientRect();
      if (e.clientX >= k.left - 8 && e.clientX <= k.right + 8 && e.clientY >= k.top - 8 && e.clientY <= k.bottom + 8 && !d.disabled) { izle(e, d); is(e); }
    });
    d.addEventListener('pointercancel', (e) => { if (e.pointerId === id) birak(); });
    d.addEventListener('click', (e) => { if (e.detail === 0 && !d.disabled) is(e); });
  }
  /** Pencerede boşa dokunuş (her: neresi olursa). Basış da orada başlamış olmalı; pencere açılır açılmaz gelen dokunuş sayılmaz. */
  function bosaDokun(id, her, is) {
    const p = $(id);
    let par = null;
    p.addEventListener('pointerdown', (e) => { par = null; if (!her && e.target !== p) return; const t = performance.now(); if (t - acildi < CIFT) acildi = t; else par = e.pointerId; });
    p.addEventListener('pointerup', (e) => { if (e.pointerId !== par) return; par = null; if (her || e.target === p) { izle(e, p); is(); } });
  }

  /* ── Resimler ── kart yüzleri ve duvar ilk açılışta, mevsimler ve hayvanlar gerekince iner; inmezse düz şekiller durur */
  const istendi = new Set();
  function zemin(ad, hedef) {
    if (istendi.has(ad)) return;
    istendi.add(ad);
    const r = new Image(), url = OyunGorsel.yol('son-kart', ad);
    r.onload = () => hedef(`url("${url}")`);
    K.iste(() => { r.src = url; });
  }
  const mevsimResmi = (m) => zemin('dis_' + m, (u) => { document.querySelector(`.dis[data-m="${m}"]`).style.backgroundImage = u; });
  function resimler() {
    let kalan = 6;
    for (const a of ['g', 'y', 'r', 'b', 'w', 'arka']) zemin('kart_' + a, (u) => { kok.setProperty('--r-kart_' + a, u); if (!--kalan) b.classList.remove('resimsiz'); });
    zemin('masa', (u) => { $('tabla').style.backgroundImage = 'linear-gradient(rgba(255,206,124,.26), rgba(255,206,124,.26)), ' + u; });
    zemin('masa_kenar', (u) => { $('kenar').style.backgroundImage = u; });
    mevsimResmi('g');
  }
  const duvarResmi = (dar) => zemin(dar ? 'duvar_dik' : 'duvar_yatay', (u) => { D[dar ? 'dar' : 'en'] = u; duvarKoy(); });
  const duvarKoy = () => { const u = D[b.classList.contains('genis') ? 'en' : 'dar']; $('duvarResim').style.backgroundImage = u || ''; };
  /* Pencerenin dışında süzülenler: ilkbaharda taç yaprağı, sonbaharda yaprak, kışın kar */
  function suzulKur() { const k = el('div', 'suz'); for (let i = 0; i < 9; i++) { const t = el('i'); t.style.cssText = `left:${4 + i * 11}%;animation-duration:${7 + (i * 37 % 5)}s;animation-delay:-${i * 53 % 11}s`; k.append(t); } $('cam').append(k); }
  function mevsim(m) { if (!M.MEVSIM[m]) return; mevsimResmi(m); b.dataset.mevsim = m; }

  /* Hayvan yüzü tuvale çizilir. tur 'masa': masanın arkasında belden yukarı; 'yuz': yuvarlak içinde yüz */
  const yuzler = new Set();
  function yuz(c, huy, poz, g, y, tur) {
    const o = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(g * o) || c.height !== Math.round(y * o)) { c.width = Math.round(g * o); c.height = Math.round(y * o); }
    c.style.width = g + 'px'; c.style.height = y + 'px';
    const ctx = c.getContext('2d');
    ctx.setTransform(o, 0, 0, o, 0, 0); ctx.clearRect(0, 0, g, y);
    c._yuz = { huy, poz, g, y, tur };
    yuzler.add(c);
    if (!huy) return;
    const k = tur === 'masa' ? y / 97 : g / 96, ayak = y + (tur === 'masa' ? 15 : 14) * k;
    if (G && G.ciz(ctx, huy + '_' + poz, g / 2, ayak, k)) return;
    ctx.fillStyle = '#c98f5a'; ctx.beginPath(); ctx.arc(g / 2, y / 2 + 4, Math.min(g, y) * 0.42, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.min(g, y) * 0.42}px Fredoka, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(M.HAYVAN[huy][0], g / 2, y / 2 + 6);
  }
  function hayvanYukle(huylar) {
    for (const h of huylar) {
      if (!h || istendi.has('hayvan ' + h) || !G) continue;
      istendi.add('hayvan ' + h);
      G.yukle(h).then(() => { for (const c of yuzler) { if (!c.isConnected) yuzler.delete(c); else if (c._yuz.huy === h) yuz(c, h, c._yuz.poz, c._yuz.g, c._yuz.y, c._yuz.tur); } }, () => {});
    }
  }

  /* ── Yerleşim ── dik: telefon ve tablet; yatay: yan çevrilmiş telefon; genis: bilgisayar */
  function yerlesim() {
    const W = innerWidth, H = innerHeight, dik = W / H < 0.95, yatay = !dik && H < 430, genis = !dik && !yatay;
    const tur = b.dataset.ekran === 'masa' ? 'masa' : 'menu';
    b.classList.toggle('dik', dik); b.classList.toggle('yatay', yatay); b.classList.toggle('genis', genis); b.classList.toggle('yatay-perde', H < 430 && W > 480); b.classList.toggle('basik', yatay && H < 300);
    duvarResmi(!genis);
    const o = genis ? clamp(Math.min(W / 1334, H / 676), 1, 1.75) : 1;
    kok.setProperty('--o', o);
    const buyuk = clamp(Math.min(W * 0.34, H * 0.24), H < 300 ? 92 : 72, 170);
    px('--buyuk', buyuk);
    let tabla, sol = 0;
    if (tur === 'menu') {
      if (yatay) { sol = Math.round(W * 0.42); tabla = 0; } else {
        const gerek = genis ? 250 : H < 440 ? 236 : 306;
        tabla = Math.round(clamp(H - gerek, H * 0.34, H * (genis ? 0.56 : 0.47)));
      }
      const bw = yatay ? sol : W, bh = yatay ? H : tabla, dar = yatay && H < 270;
      const h1 = clamp(Math.min(bw * 0.17, bh * 0.30), 32, genis ? 104 * o : 92), mk0 = clamp(Math.min(bw * 0.17, bh * 0.36), 40, 260);
      const sozY = H < 300 ? 0 : bw < 480 ? 50 : 32 * o, bosA = yatay ? H * 0.10 : 14, mk = Math.min(mk0, (bh - bosA - sozY - h1 * 1.02 - 4) / 1.55);
      $('menuKartlar').hidden = mk < 34;
      px('--h1', h1); px('--soz-alt', bosA); px('--h1-alt', bosA + sozY + h1 * 0.14); px('--mkart-alt', bosA + sozY + h1 * 1.02);
      const n = $('menuKartlar').children.length;
      [...$('menuKartlar').children].forEach((k, i) => { const t = i - (n - 1) / 2; k.style.setProperty('--w', mk + 'px'); k.style.transform = `translate(${-mk / 2 + t * mk * 0.72}px, ${Math.abs(t) * Math.abs(t) * mk * 0.07}px) rotate(${t * 9}deg)`; });
      const ku = $('menuKutu').style, ma = $('masalar').style;
      ma.gridTemplateColumns = `repeat(${genis ? 10 : 5}, minmax(44px, 1fr))`;
      ku.left = yatay ? sol + 'px' : ''; ku.transform = yatay ? 'none' : ''; ku.width = yatay ? W - sol + 'px' : ''; ku.top = yatay ? '0' : '';
      px('--kutu-en', genis ? Math.min(W * 0.62, 820) : 560);
      if (genis) { ku.transform = `translateX(-50%) scale(${o})`; ku.transformOrigin = '50% 0'; ku.height = (H - tabla) / o + 'px'; ku.bottom = 'auto'; } else { ku.transformOrigin = ku.height = ku.bottom = ''; }
      px('--ust-pay', yatay ? 6 : H < 440 ? 14 : 22); px('--ara', yatay ? (dar ? 6 : 12) : H < 440 ? 8 : clamp(((H - tabla) / o - 250) / 4, 12, 26));
      px('--masa-boy', dar ? 44 : H < 440 ? 48 : genis ? 64 : 58); px('--masa-ara', dar ? 5 : 8);
    } else if (v) tabla = masaYerlesimi(W, H, dik, yatay, o, (s) => { sol = s; });
    else tabla = Math.round(H * 0.3);
    px('--tabla', tabla); px('--sol', sol);
    // Duvar: pencere resmi bölgeyi tam örter, altı masaya oturur
    const dw = yatay ? sol : W, dh = yatay ? H : tabla, oran = genis ? 1920 / 300 : 768 / 300;
    px('--duvar-en', Math.max(dw, dh * oran)); px('--cam-h', Math.max(dw / oran, dh) * 0.74);
    duvarKoy();
  }

  function masaYerlesimi(W, H, dik, yatay, o, solVer) {
    const kg = Math.round(H < 300 ? 52 : clamp(dik ? Math.min(H * 0.122, W * 0.2) : H * 0.155, 56, 170)), n = v.oyuncular.length - 1, kisaH = dik && H < 470;
    let gen, elX, tabla, ortaY, ortaX = 0, ortaEn = W, mkEn, haber = 40, bant = H > 700 ? 44 : 36, sol = 0;
    const rakipYer = [];
    if (yatay) {
      sol = Math.round(clamp(W * 0.235, 146, 214)); solVer(sol);
      gen = W - sol - 16; elX = sol + 8; tabla = 0; ortaY = 4; ortaX = sol; ortaEn = W - sol; mkEn = kg * 1.3; haber = 0; bant = 32;
      const satir = Math.min(104, (H - 6) / n), yuzB = clamp(Math.min(satir - 14, sol - 142), 42, 66), bas0 = (H - satir * n) / 2;
      px('--yuz', yuzB); px('--bilgi', sol - yuzB - 20);
      for (let i = 0; i < n; i++) rakipYer.push({ x: 7, y: bas0 + satir * i + (satir - yuzB) / 2, yuzB });
      px('--mola-x', W - 100);
    } else {
      px('--mola-x', 6);
      const ust = kisaH || !dik ? 0 : 48;
      if (dik) {
        px('--isim', n > 2 && W < 380 ? 14 : 15);
        const rH = kisaH ? 92 : clamp(H * 0.215, 92, 260);
        tabla = Math.round(ust + rH - 44); gen = W - 12; elX = 6; ortaY = tabla + 46; mkEn = Math.min(kg * 1.45, W * 0.26);
      } else {
        tabla = Math.round(clamp(H * 0.30, 100, 420)); gen = Math.min(W, 1900) * 0.62; elX = (W - gen) / 2; ortaY = tabla + 44 * o; mkEn = kg * 1.4; haber = 0; bant = 37 * o;
      }
      const icW = Math.min(W, 1500), yuzY = tabla - ust - 2;
      for (let i = 0; i < n; i++) {
        const cx = dik ? W * (i + 0.5) / n : W / 2 + (i - (n - 1) / 2) * icW * (n > 2 ? 0.26 : 0.30);
        rakipYer.push({ x: cx, ax: kisaH ? clamp(cx, 82, W - 82) : cx, y: tabla + (dik ? 6 : 13), yuzY: Math.min(yuzY, dik ? 150 : 300), en: dik ? W / n - 4 : 0 });
      }
    }
    const L = M.sirala(v.el), duzen = M.elDuzeni(L.map((c) => ({ uyan: v.uyar.has(c.id) })), gen, kg), elBoy = kg * 1.4 + duzen.adim * Math.max(0, duzen.sira - 1) + 16;
    const bantY = H - 6 - elBoy - bant - 2;
    let ortaBoy = bantY - ortaY;
    const kisa = yatay || (dik && ortaBoy < kg * 1.4 + haber + 8);
    b.classList.toggle('kisa', kisa); b.classList.toggle('kisaH', kisaH);
    if (dik && !kisa) { px('--haber-x', 4); px('--haber-en', W - 8); px('--haber-y', ortaY); px('--haber-boy', haber); ortaY += haber; ortaBoy -= haber; }
    const mk = Math.round(clamp((ortaBoy - 10) / (n > 1 && !dik ? 1.62 : 1.4), 38, mkEn));
    if (yatay) ortaEn = Math.max(W - sol - 108, mk * 3 + 30);
    if (!dik && !yatay) { const ie = clamp(W * 0.24, 200, 420); px('--haber-x', W / 2 - mk * 1.7 - 26 - ie); px('--haber-en', ie); px('--haber-y', ortaY); px('--haber-boy', ortaBoy); }
    px('--orta-x', ortaX); px('--orta-en', ortaEn); px('--orta-y', ortaY); px('--orta-boy', ortaBoy); px('--orta-ara', dik ? Math.min(20, W * 0.045) : mk * 0.24); const lev = Math.max(82, mk * 0.95);
    px('--levha', lev); px('--levha-yazi', clamp((lev - 10) / 4.65, 14, 30));             // "Sonbahar" 4,33 em: geniş yazıda da çerçeveye değmez
    px('--kg', kg); px('--mk', mk); px('--el-x', elX); px('--el-en', gen); px('--el-boy', elBoy); px('--bant-x', yatay ? sol : 0); px('--bant-en', yatay ? W - sol : W); px('--bant-y', bantY); px('--bant-boy', bant);
    const ortX = elX + gen / 2, sonX = ortX + kg + 16, sonEn = clamp(W - sonX - 6, 70, Math.max(104, kg * 1.3));
    px('--son-x', sonX); px('--son-en', sonEn); px('--son-yazi', sonEn * 0.21); px('--son-y', H - 6 - kg * 0.7 - 30);
    D = Object.assign(D, { kg, gen, mk, duzen, L, elBoy, rakipYer, yatay, dik });
    return tabla;
  }

  /* ── Menü ── */
  const NE = [{ c: 'g', v: '7' }, { c: 'y', v: '3' }, { c: 'r', v: '3' }, { c: 'b', v: '5' }];
  function menu(S, donulebilir) {
    ekran('menu'); mevsim('g'); kapat();
    const m = M.MASALAR[(S.yarim ? S.yarim.no : M.sirada(S)) - 1];
    $('oynaYazi').textContent = S.yarim ? 'Devam et' : 'Oyna';
    $('oynaAlt').textContent = 'Masa ' + m.no + ': ' + M.adDizisi(m.rakip);
    $('bDon').hidden = !donulebilir; b.toggleAttribute('data-don', donulebilir);
    if (!$('menuKartlar').children.length) NE.forEach((c, i) => $('menuKartlar').append(K.kur({ ...c, id: 'm' + i })));
    const kutu = $('masalar');
    kutu.replaceChildren(...M.MASALAR.map((x) => {
      const d = el('button', 'masaD' + (x.no === m.no ? ' sirada' : '')), acik = M.acik(S, x.no), y = S.masa[x.no] || 0;
      d.type = 'button'; d.disabled = !acik; d.dataset.no = x.no;
      d.append(el('span', '', String(x.no)));
      if (acik) { const s = el('span', 'yl'); for (let i = 0; i < 3; i++) s.append(ikon('yildiz', i < y ? '' : 'bos')); d.append(s); } else d.append(ikon('kilit', 'kilit'));
      d.setAttribute('aria-label', 'Masa ' + x.no + ', ' + M.adDizisi(x.rakip) + (acik ? ', ' + y + ' yıldız' : ', kilitli'));
      bas(d, () => is_.masa(x.no));
      return d;
    }));
    yerlesim();
    if (klavyeyle) odakla($(donulebilir ? 'bDon' : 'bOyna'));
  }
  function ekran(ad) { b.dataset.ekran = ad; if (ad !== 'masa') { v = null; masaTemizle(); } else masaTemizle(); yerlesim(); }
  let klavyeyle = false;
  addEventListener('keydown', () => { klavyeyle = true; }, true); addEventListener('pointerdown', () => { klavyeyle = false; }, true);
  function odakla(d) { try { d.focus({ preventScroll: true }); } catch { /* yok */ } }

  /** Dar yerde heceden bölünsün: "Kaplum-bağa" */
  const hecele = (ad) => ad.replace('Kaplumbağa', 'Kap\u00ADlum\u00ADba\u00ADğa');

  /* ── Arkadaşınla ve bekleme odası ── */
  function agIleti(t) { $('agIleti').textContent = t || ''; }
  function agMesgul(evet) { for (const id of ['bHizli', 'bKur', 'bKatil', 'kod']) $(id).disabled = evet; $('bVazgec').hidden = !evet; $('bAgGeri').hidden = evet; }
  function lobi({ kod, koltuklar, kurucu, baslar, ileti }) {
    if (b.dataset.ekran !== 'lobi') { ekran('lobi'); kapat(); }
    $('lobiKod').textContent = kod;
    const k = $('koltuklar');
    k.replaceChildren(...[0, 1, 2, 3].map((i) => {
      const o = koltuklar[i], d = el('div', 'koltuk' + (o ? '' : ' bos')), c = el('canvas'), boy = innerHeight < 480 ? 46 : 62;
      d.append(c, el('span', '', o ? hecele(o.ad) : 'Boş'));
      if (o && o.ben) d.append(el('small', '', 'sen')); else if (o && o.kurucu) d.append(el('small', '', 'kurucu'));
      yuz(c, o && o.huy, 'bekle', boy, boy, 'yuz');
      return d;
    }));
    hayvanYukle(koltuklar.map((o) => o.huy));
    $('lobiIleti').textContent = ileti;
    $('bBaslat').hidden = !kurucu; $('bBaslat').disabled = !baslar;
  }

  /* ── Masa ── görünüş: { oyuncular: [{ pid, ad, huy, sayi, sira, ben, yok, tek, poz }], el, uyar: Set, benim, ust, renk, yon, masaAdi } */
  const elDugum = new Map(), rakipD = new Map();
  let ustId = null, sayilar = {};
  function masaTemizle() {
    elDugum.forEach((d) => d.remove()); elDugum.clear(); rakipD.forEach((r) => { r.etiket.remove(); r.ark.remove(); }); rakipD.clear();
    $('iskarta').replaceChildren(); $('kutlama').replaceChildren(); $('odul').hidden = true; ustId = null; sayilar = {};
    haber(''); isaret(null); $('bSon').hidden = true; onizleKapat(); tut = null;
  }
  const kutusu = (d) => (d && d.isConnected ? d.getBoundingClientRect() : null);

  function masa(yeni) {
    const ilk = !v, onceki = ilk ? null : v;
    v = yeni;
    const ayni = onceki && onceki.oyuncular.map((o) => o.pid + o.huy).join() === v.oyuncular.map((o) => o.pid + o.huy).join();
    if (!ayni) { rakipD.forEach((r) => { r.etiket.remove(); r.ark.remove(); }); rakipD.clear(); }
    yerlesim(); mevsim(v.renk);
    if (v.masaAdi !== $('masaAdi').dataset.y) { $('masaAdi').dataset.y = v.masaAdi; $('masaAdi').replaceChildren(el('span', '', v.masaAdi)); }
    // Rakipler
    v.oyuncular.filter((o) => !o.ben).forEach((o, i) => {
      let r = rakipD.get(o.pid);
      if (!r) {
        r = { etiket: el('div', 'rakip'), ark: el('div', 'ark'), c: el('canvas'), isim: el('span', 'isim'), say: el('span', 'say'), n: el('span') };
        r.say.append(K.arka(), r.n);
        const bilgi = el('div', 'bilgi'); r.bilgi = bilgi;
        rakipD.set(o.pid, r); $('rakipler').append(r.etiket); $('arkadaslar').append(r.ark);
      }
      const Y = D.rakipYer[i];
      if (D.yatay) { r.bilgi.append(r.isim, r.say); r.etiket.replaceChildren(r.c, r.bilgi); r.ark.hidden = true; yuz(r.c, o.huy, o.poz, Y.yuzB, Y.yuzB, 'yuz'); r.etiket.style.maxWidth = ''; } else {
        r.etiket.replaceChildren(r.isim, r.say); r.ark.replaceChildren(r.c); r.ark.hidden = false; yuz(r.c, o.huy, o.poz, Math.round(Y.yuzY * 1.25), Y.yuzY, 'masa');
        r.ark.style.left = Y.ax + 'px'; r.ark.style.bottom = `calc(100% - var(--tabla))`; r.etiket.style.maxWidth = Y.en ? Y.en + 'px' : '';
      }
      r.etiket.style.left = Y.x + 'px'; r.etiket.style.top = Y.y + 'px';
      r.isim.textContent = hecele(o.ad); r.n.textContent = o.sayi === 1 ? 'SON KART' : String(o.sayi);
      for (const d of [r.etiket, r.ark]) { d.classList.toggle('sirada', o.sira); d.classList.toggle('yok', !!o.yok); d.classList.toggle('ayrildi', !!o.yok); }
      r.etiket.classList.toggle('tek', o.sayi === 1);
      r.etiket.setAttribute('aria-label', o.ad + ', ' + o.sayi + ' kart' + (o.sira ? ', sıra onda' : ''));
    });
    // Deste, ıskarta, mevsim levhası
    if (!$('deste').children.length) for (let i = 0; i < 3; i++) $('deste').append(K.arka());
    const l = $('levha'); l.className = 'm-' + v.renk;
    if (l.dataset.m !== v.renk) { l.dataset.m = v.renk; l.replaceChildren(amblem(v.renk), el('span', '', M.MEVSIM_BAS[v.renk])); }
    const yon = $('yon'); yon.hidden = v.oyuncular.filter((o) => !o.yok).length < 3; yon.classList.toggle('ters', v.yon < 0);
    const by = v.son && v.son.by, atan = by && by !== v.ben ? rakipD.get(by) : null, benimAt = by === v.ben;
    if (v.ust && ustId !== v.ust.id) {
      const eskiYer = benimAt && elDugum.get(v.ust.id) ? kutusu(elDugum.get(v.ust.id)) : atan ? kutusu(D.yatay ? atan.c : atan.say) : null;
      const k = K.kur(v.ust), don = ((v.ust.id * 37) % 13 - 6) * 1.1;
      k.style.setProperty('--don', don + 'deg'); k.classList.toggle('genis', D.mk >= 76);
      const y = $('iskarta'); y.append(k); while (y.children.length > 3) y.firstChild.remove();
      if (eskiYer && !ilk) K.gel(k, eskiYer, { sabit: `rotate(${don}deg)` });
      ustId = v.ust.id;
    }
    $('iskarta').setAttribute('aria-label', 'Ortada ' + M.kartAdi(v.ust) + ', mevsim ' + M.MEVSIM[v.renk]);
    [...$('iskarta').children].forEach((k) => k.classList.toggle('genis', D.mk >= 76));
    // Rakiplere desteden uçan kartlar
    const deste = kutusu($('deste'));
    v.oyuncular.filter((o) => !o.ben).forEach((o) => {
      const n = o.sayi - (sayilar[o.pid] === undefined ? o.sayi : sayilar[o.pid]) + (by === o.pid && v.son.action === 'play' ? 1 : 0), r = rakipD.get(o.pid);
      if (!ilk) for (let i = 0; i < Math.min(n, 4); i++) K.ucur(deste, kutusu(D.yatay ? r.c : r.say), { gecik: 180 + i * 150 });
      sayilar[o.pid] = o.sayi;
    });
    elCiz(ilk, deste);
  }

  function elCiz(ilk, deste) {
    const { duzen, L, kg } = D, kutu = $('el');
    if (!duzen) return;
    kutu.classList.toggle('ben', v.benim);
    const varlar = new Set(L.map((c) => c.id));
    elDugum.forEach((d, id) => { if (!varlar.has(id)) { d.remove(); elDugum.delete(id); } });
    let yeniSay = 0;
    L.forEach((c, i) => {
      let d = elDugum.get(c.id);
      const yer = duzen.yer[i], yeniMi = !d, uyan = v.benim && v.uyar.has(c.id);
      if (yeniMi) { d = K.kur(c, 'button'); d._c = c; elDugum.set(c.id, d); d.addEventListener('click', (e) => { if (e.detail === 0) is_.at(c.id); }); }
      if (kutu.children[i] !== d) { const odak = document.activeElement === d; kutu.insertBefore(d, kutu.children[i] || null); if (odak) odakla(d); }
      d._yer = { x: yer.x, y: 16 + yer.s * duzen.adim }; d.style.setProperty('--x', yer.x + 'px'); d.style.setProperty('--y', d._yer.y + 'px'); d.style.zIndex = yer.s * 40 + i + 1 > 58 ? 58 : yer.s * 20 + i + 1;
      d.classList.toggle('uyan', uyan); d.classList.toggle('genis', kg >= 76);
      d.setAttribute('aria-label', M.kartAdi(c) + (uyan ? ', atabilirsin' : v.benim ? ', uymuyor' : ''));
      d.tabIndex = -1;
      if (yeniMi) {
        if (!ilk) { d.classList.add('yeni'); setTimeout(() => d.classList.remove('yeni'), 2100); }
        K.gel(d, deste, { sure: 300, gecik: (ilk ? 60 : 160) * yeniSay++, sabit: `translate(${yer.x}px, ${d._yer.y - (uyan ? 14 : 0)}px)` });
      }
    });
    const ilkD = [...elDugum.values()].find((d) => d.classList.contains('uyan')) || [...elDugum.values()][0];
    if (ilkD) ilkD.tabIndex = 0;
  }

  /* ── Sözler ── bant: sıra kimde (kısa ekranda önemli olay da orada durur); haber: son olay */
  let haberZ = 0, bantSon = ['', ''];
  function bantYaz(yazi, tur) { const x = $('bant'); x.className = tur; x.replaceChildren(el('span', '', yazi)); }
  function bant(yazi, ben) { bantSon = [yazi, ben ? 'ben' : '']; if (!haberZ) bantYaz(...bantSon); }
  /** bantta: kısa ekranda haber satırı yoktur, söz iki saniye bantta durur (önemli olaylar hep durur) */
  function haber(yazi, onemli, bantta) {
    const h = $('haber');
    h.replaceChildren(...(yazi ? [el('span', '', yazi)] : [])); h.className = (yazi ? 'dolu' : '') + (onemli ? ' onemli' : '');
    clearTimeout(haberZ); haberZ = 0;
    if (yazi && (onemli || bantta) && b.classList.contains('kisa')) { bantYaz(yazi, onemli ? 'uzun onemli' : 'uzun'); haberZ = setTimeout(() => { haberZ = 0; bantYaz(...bantSon); }, 2100); } else if (bantSon[0]) bantYaz(...bantSon);
  }
  function sonDugme(goster, dedi) {
    const d = $('bSon'); d.hidden = !goster; if (!goster) return;
    if (d.dataset.d !== String(!!dedi)) { d.dataset.d = String(!!dedi); d.classList.toggle('dedi', !!dedi); d.replaceChildren(...(dedi ? [ikon('tik', ''), ' Dedin'] : ['SON', el('br'), 'KART!'])); }
  }
  /** El işareti: 'deste', 'son', 'halka' ya da kart kimliği; null gizler */
  function isaret(neye) {
    const r = $('isaret');
    if (neye === null || neye === undefined) { r.hidden = true; return; }
    const d = neye === 'deste' ? $('deste') : elDugum.get(neye), k = kutusu(d);
    if (!k) { r.hidden = true; return; }
    r.hidden = false;
    const x = d === $('deste') ? k.left + k.width * 0.55 : $('el').getBoundingClientRect().left + d._yer.x + D.kg * 0.52, y = d === $('deste') ? k.top + k.height * 0.5 : $('el').getBoundingClientRect().top + d._yer.y + D.kg * 0.62;
    r.style.transform = `translate(${Math.min(x, innerWidth - 74)}px, ${Math.min(y, innerHeight - 74)}px)`;
  }
  const canlandir = (d, ad, ms) => { if (!d) return; d.classList.remove(ad); void d.offsetWidth; d.classList.add(ad); setTimeout(() => d.classList.remove(ad), ms); };
  const salla = (id) => canlandir(elDugum.get(id), 'salla', 340);
  const uyanlariZiplat = () => elDugum.forEach((d) => { if (d.classList.contains('uyan')) canlandir(d, 'zip', 440); });
  const desteCek = (evet) => $('deste').classList.toggle('cek', evet);

  /* ── Elden seçme ── basınca kart kalkar, parmak kayınca altındakine geçer, bırakınca atılır; yukarı sürüklenen kart parmağı izler.
     Tek seçim vardır, son basan parmağındır: elde duran başparmak seçimi ona bırakır, sonra kalkması bir şey yapmaz. */
  let tut = null, onizZ = 0;
  function kartBul(x, y) {
    const r = $('el').getBoundingClientRect(), W = D.kg, H = D.kg * 1.4;
    let bul = null, z = -1;
    elDugum.forEach((d) => { const X = r.left + d._yer.x, Y = r.top + d._yer.y - (d.classList.contains('uyan') ? 14 : 0), dz = +d.style.zIndex; if (x >= X && x <= X + W && y >= Y && y <= Y + H + 14 && dz > z) { z = dz; bul = d; } });
    return bul;
  }
  function kaldir(d) { elDugum.forEach((k) => { if (k !== d) { k.classList.remove('kalkik'); k.style.translate = ''; } }); if (d) d.classList.add('kalkik'); }
  function onizle(d) {
    const c = d._c, k = K.kur({ ...c, id: 'o' }), y = $('onizle'), boy = clamp(D.kg * 1.55, 96, 190), r = $('el').getBoundingClientRect();
    k.style.setProperty('--w', boy + 'px'); k.classList.add('genis');
    y.replaceChildren(...(M.ACIKLAMA[c.v] ? [el('p', '', M.ACIKLAMA[c.v])] : []), k); y.hidden = false;
    const g = y.offsetWidth, h = y.offsetHeight, ust = r.top + d._yer.y - 38;
    y.style.transform = `translate(${clamp(r.left + d._yer.x + D.kg / 2 - g / 2, 6, innerWidth - g - 6)}px, ${Math.max(4, ust - h)}px)`;
  }
  function onizleKapat() { clearTimeout(onizZ); $('onizle').hidden = true; }
  function birak() { onizleKapat(); if (tut) { tut.d.style.translate = ''; tut.d.classList.remove('kalkik'); } tut = null; }
  function secmeKur() {
    const kutu = $('el');
    addEventListener('pointerdown', (e) => {
      if (!e.target.closest('button')) return;
      if (basan && e.pointerId !== basan.id) { basan.birak(); basan = null; }
      if (tut && e.pointerId !== tut.id) { birak(); is_.birakti(); }
    }, true);
    kutu.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      const d = kartBul(e.clientX, e.clientY) || e.target.closest('.kart');
      if (!d || ikinciMi(e, d)) return;
      if (tut) birak();
      tut = { id: e.pointerId, d, x: e.clientX, y: e.clientY, t: performance.now(), sira: v.benim }; kaldir(d); is_.kalkti();
      clearTimeout(onizZ); onizZ = setTimeout(() => { if (tut) onizle(tut.d); }, 170);
    });
    addEventListener('pointermove', (e) => {
      if (!tut || e.pointerId !== tut.id) return;
      const ust = kutu.getBoundingClientRect().top;
      if (e.clientY < ust - 6) {                                      // yukarı: kart parmakla gelir
        onizleKapat(); tut.surukle = true; tut.d.style.translate = `${e.clientX - tut.x}px ${e.clientY - tut.y}px`; return;
      }
      if (tut.surukle) { tut.surukle = false; tut.d.style.translate = ''; }
      if (Math.hypot(e.clientX - tut.x, e.clientY - tut.y) < 9 && !tut.kaydi) return;
      const d = kartBul(e.clientX, e.clientY);
      if (d && d !== tut.d) { tut.d = d; tut.kaydi = true; tut.x = e.clientX; tut.y = e.clientY; kaldir(d); onizle(d); }
    });
    addEventListener('pointerup', (e) => {
      if (!tut || e.pointerId !== tut.id) return;
      const { d, surukle } = tut, duran = !tut.sira && !tut.kaydi && performance.now() - tut.t > 600, r = kutu.getBoundingClientRect(), o = $('orta').getBoundingClientRect(), x = e.clientX, y = e.clientY;
      const elde = y >= r.top - 40 && y <= r.bottom + 40 && x >= r.left - 40 && x <= r.right + 40, ortada = surukle && y > o.top - 20 && y < o.bottom + 20 && x > o.left && x < o.right;
      birak();
      if (!ortada && (!elde || duran)) { is_.birakti(); return; }        // duran: rakibin sırasında konup kalmış parmak (elde gezinen parmak kart seçiyordur)
      is_.at(d._c.id);
      if (!d.isConnected || acikPerde()) izle(e, d);                     // kart gitti ya da pencere açıldı: ikinci dokunuş altına gelene sayılmaz
    });
    addEventListener('pointercancel', (e) => { if (tut && e.pointerId === tut.id) { birak(); is_.birakti(); } });
  }
  /** Klavye: yon -1/1 kart gezer; 0 sonraki uyan karta atlar */
  function gez(yon) {
    const A_ = [...elDugum.values()].sort((a, c) => D.L.indexOf(a._c) - D.L.indexOf(c._c)), i = A_.indexOf(document.activeElement);
    if (!A_.length) return;
    let h;
    if (yon) h = A_[(i < 0 ? (yon > 0 ? 0 : A_.length - 1) : i + yon + A_.length) % A_.length];
    else { const U = A_.filter((d) => d.classList.contains('uyan')); if (!U.length) return; h = U.find((d) => A_.indexOf(d) > i) || U[0]; }
    A_.forEach((d) => { d.tabIndex = d === h ? 0 : -1; }); odakla(h);
  }

  /* ── Pencereler ── */
  let mevsimIs = null, tanitIs = null;
  const perdeAc = (id, odak) => { acildi = performance.now(); $(id).classList.add('show'); if (odak) odakla($(odak)); };
  const perdeKapat = (id) => $(id).classList.remove('show');
  const acikPerde = () => { const p = document.querySelector('.oy-perde.show, .perde.show'); return p && p.id; };
  function kapat() { document.querySelectorAll('.oy-perde.show, .perde.show').forEach((p) => p.classList.remove('show')); mevsimIs = null; tanitIs = null; onizleKapat(); }
  /** say: elde o mevsimden kaç kart var. bitti(renk) ya da bitti(null) */
  function mevsimSec(say, bitti) {
    mevsimIs = bitti;
    $('mevsimler').replaceChildren(...M.SIRA.map((m, i) => {
      const d = el('button', 'mvD m-' + m); d.type = 'button'; d.dataset.m = m; d.setAttribute('aria-keyshortcuts', String(i + 1));
      d.append(amblem(m), el('span', '', M.MEVSIM_BAS[m]), el('small', '', 'elinde ' + say[m]));
      bas(d, () => { if (performance.now() - acildi >= CIFT || !klavyeyle) mevsimBitir(m); });      // Enter'a iki kez basan da mevsimi görmeden seçmez
      return d;
    }));
    perdeAc('mevsim'); odakla($('mevsimler').firstChild);
  }
  function mevsimBitir(m) { const f = mevsimIs; mevsimIs = null; perdeKapat('mevsim'); if (f) f(m); }
  function cekilen(c, tekli, atIs, kalsinIs) {
    const k = K.kur({ ...c, id: 'c' }); k.classList.add('genis');
    $('cekilenKart').replaceChildren(k); $('cekilen').firstElementChild.classList.toggle('tekli', !!tekli);
    is_.cekilenAt = atIs; is_.cekilenKalsin = kalsinIs;
    perdeAc('cekilen', 'bAt');
  }
  function halka(suresiz, soz) { $('halka').classList.toggle('suresiz', !!suresiz); $('halkaSoz').textContent = soz; halkaSure(1); perdeAc('halka', 'bHalka'); }
  const halkaSure = (oran) => { $('halkaSure').style.strokeDashoffset = String(100 - 100 * oran); };
  function tanit(deger, bitti) {
    const k = K.kur({ c: deger === 'wild' || deger === 'wd4' ? 'w' : { skip: 'g', d2: 'r', rev: 'b' }[deger], v: deger, id: 't' }); k.classList.add('genis');
    $('tanitKart').replaceChildren(k); $('tanitAd').textContent = M.OZEL[deger]; $('tanitSoz').textContent = M.ACIKLAMA[deger];
    tanitIs = bitti; perdeAc('tanit');
  }
  function tanitBitir() { const f = tanitIs; tanitIs = null; perdeKapat('tanit'); if (f) f(); }
  function odul(baslik, liste) {
    const u = el('ul'); liste.forEach((x, i) => { const li = el('li', x.tamam ? '' : 'yok'), r = ikon('yildiz', ''); r.style.animationDelay = 250 + i * 260 + 'ms'; li.append(r, el('span', '', x.soz)); u.append(li); });
    $('odul').replaceChildren(el('h2', '', baslik), u); $('odul').hidden = false;
  }
  function konfeti() {
    if (K.DURGUN.matches) return;
    const kutu = $('kutlama'); kutu.replaceChildren();
    for (let i = 0; i < 34; i++) {
      const r = K.resim('konfeti_' + (i % 6)), x = Math.random() * 100; r.style.left = x + '%'; r.style.top = '-30px'; kutu.append(r);
      const a = r.animate([{ transform: 'translate(0, 0) rotate(0)' }, { transform: `translate(${(Math.random() - 0.5) * 160}px, ${innerHeight + 60}px) rotate(${(Math.random() - 0.5) * 1100}deg)` }], { duration: 1700 + Math.random() * 1300, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'both' });
      a.onfinish = () => r.remove();
    }
  }
  function sonuc({ baslik, soz, huy, poz, devam }) {
    $('sonucBas').textContent = baslik; $('sonucSoz').textContent = soz; $('sonucDevam').textContent = devam || ''; $('sonucDevam').hidden = !devam;
    const boy = innerHeight < 480 ? 72 : 120; yuz($('sonucYuz'), huy, poz, boy, boy, 'yuz'); if (huy) hayvanYukle([huy]);
    $('odul').hidden = true; perdeAc('sonuc', devam ? 'sonucDevam' : 'sonucMenu');
  }
  const KURAL = [[{ c: 'b', v: '5' }, 'Aynı mevsimi ya da aynı sayıyı at. Uyan yoksa desteden çek.'], [{ c: 'g', v: 'skip' }, 'Atla: sıradaki bu tur bekler.'], [{ c: 'r', v: 'rev' }, 'Yön: oyun ters yöne döner.'],
    [{ c: 'y', v: 'd2' }, '+2: sıradaki iki kart alır ve bekler.'], [{ c: 'w', v: 'wild' }, 'Rüzgâr: her karta uyar, mevsimi sen seç. +4 dört kart aldırır.'], [{ c: 'g', v: '1' }, 'Tek kartın kalınca SON KART de, demezsen iki kart alırsın.']];
  function kurallar() {
    if (!$('kurallar').children.length) $('kurallar').append(...KURAL.map(([c, t], i) => { const d = el('div'), k = K.kur({ ...c, id: 'k' + i }); delete k.firstChild.dataset.ad; d.append(k, el('p', '', t)); return d; }));
    perdeAc('kural', 'kuralKapat');
  }
  const kopuk = (evet) => { $('kopuk').hidden = !evet; };

  function kur(isler) {
    is_ = isler;
    G = OyunGorsel.ac('son-kart', { once: [] }); G.hazir.catch(() => {});
    addEventListener('error', (e) => { const r = e.target; if (r instanceof HTMLImageElement) { r.classList.add('inmedi'); if (r.matches('.isk, .isb')) r.closest('.kart').classList.add('adli'); if (r.parentElement && r.parentElement.classList.contains('amb')) r.parentElement.classList.add('inmedi'); } }, true);
    resimler(); secmeKur(); suzulKur();
    kok.setProperty('--r-yaprak', `url("${OyunGorsel.yol('son-kart', 'amb_r')}")`);
    addEventListener('resize', () => { yerlesim(); if (v) { masa(v); is_.boyut(); } });
    document.addEventListener('contextmenu', (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });
    const D_ = { bOyna: 'oyna', bDon: 'don', bSerbest: 'serbest', bArkadas: 'arkadas', bKitap: 'kural', bKural: 'kural', bHizli: 'hizli', bKur: 'odaKur', bVazgec: 'vazgec', bAgGeri: 'menu', bBaslat: 'baslat', bAyril: 'menu', bMola: 'mola', deste: 'cek', bSon: 'son', bHalka: 'halka',
      molaDevam: 'devam', molaBastan: 'bastan', molaKural: 'kural', molaMenu: 'menu', cikKal: 'devam', cikCik: 'menu', sonucDevam: 'sonucDevam', sonucMenu: 'menu', kuralKapat: 'kuralKapat', bSerbestGeri: 'serbestKapat', bAt: 'cekilenAt', bKalsin: 'cekilenKalsin' };
    for (const id in D_) bas($(id), () => is_[D_[id]]());
    $('kodForm').addEventListener('submit', (e) => { e.preventDefault(); is_.katil($('kod').value); });
    $('serbestler').replaceChildren(...M.SERBEST.map((h, i) => { const d = el('button', 'ikinci', (i + 1) + ' rakip: ' + M.adDizisi(h)); d.type = 'button'; bas(d, () => is_.serbestBasla(i)); return d; }));
    bosaDokun('mevsim', false, () => mevsimBitir(null));
    bosaDokun('tanit', true, tanitBitir);
    $('odul').addEventListener('pointerup', (e) => { izle(e, null); is_.odulGec(); });
  }

  return { kur, $, ekran, menu, agIleti, agMesgul, lobi, masa, hayvanYukle, mevsim, bant, haber, sonDugme, isaret, salla, uyanlariZiplat, desteCek, gez, perdeAc, perdeKapat, acikPerde, kapat,
    mevsimSec, mevsimBitir, cekilen, halka, halkaSure, tanit, tanitBitir, odul, konfeti, sonuc, kurallar, kopuk, birak, get gorunus() { return v; } };
})();
