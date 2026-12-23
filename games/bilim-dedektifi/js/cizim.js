/* Bilim Dedektifi — tuval: salon resmi, nesneler, örtüler, ışık ve büyüteç.
   Kural bilmez; game.js'in verdiği vaka durumunu çizer. Resim inmezse aynı yerlere adlı düz şekiller çizer. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  // örtü açılınca savrulan parçalar ve resimsiz çizimin düz renkleri
  const RENK = {
    orman: ['#5f9e3f', '#86bf52', '#3f7d33'], mutfak: ['#d95f4b', '#f2b35c', '#fff1da'], geridonusum: ['#c79458', '#e0b57c', '#9a6b3a'],
    uzay: ['#8f8fb8', '#b9b9d6', '#6a6a94'], vucut: ['#e58ca0', '#f6c0c9', '#c96a82'], deniz: ['#3f9c6a', '#6cc48a', '#2b7a55'],
    hava: ['#ffffff', '#dcebfa', '#b9d2ea'], elektrik: ['#d9a441', '#f3cc73', '#a87722'],
  };
  const yumusa = (t) => (t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3));
  const zipla = (t) => { const c = 1.9; const u = Math.min(1, Math.max(0, t)) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

  function ac({ cv, mercek, gorsel, motor, zemin }) {
    const ctx = cv.getContext('2d'), mx = mercek.getContext('2d');
    const S = { g: null, vaka: null, salon: '', dpr: 1, w: 0, h: 0, t: 0, parca: [], isik: null, sade: false, yedek: false, R: 78 };

    function boyutla(w, h) {
      S.dpr = Math.min(2, window.devicePixelRatio || 1);
      S.w = w; S.h = h;
      cv.width = Math.round(w * S.dpr); cv.height = Math.round(h * S.dpr);
      S.g = motor.gorunum(w, h);
      S.kat = motor.mercekKat(S.g);
    }
    function mercekBoyu(R) {
      S.R = R;
      mercek.width = mercek.height = Math.round(2 * R * S.dpr);
      mercek.style.width = mercek.style.height = 2 * R + 'px';
    }
    function yeni(vaka, salon) {
      S.vaka = vaka; S.salon = salon; S.parca = []; S.isik = null; S.t = 0;
      for (const n of vaka.nesne) n.v = { ac: n.acik ? 1 : 0, salla: 0, kipir: 0, soluk: 0, dogus: 0 };
      for (const o of vaka.ortu) o.v = { ac: 0, salla: 0 };
    }

    const sahneX = (px) => S.g.x + px / S.g.s, sahneY = (py) => S.g.y + py / S.g.s;
    const ekranX = (x) => (x - S.g.x) * S.g.s, ekranY = (y) => (y - S.g.y) * S.g.s;

    function sac(x, y, renkler, n, hiz) {
      if (S.sade) return;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI * (0.12 + 0.76 * Math.random()), h = hiz * (0.5 + Math.random() * 0.7);
        S.parca.push({ x: x + (Math.random() - 0.5) * 60, y: y - Math.random() * 40, vx: Math.cos(a) * h, vy: Math.sin(a) * h, r: 5 + Math.random() * 7, d: Math.random() * TAU, t: 0, o: 0.55 + Math.random() * 0.35, k: renkler[i % renkler.length] });
      }
    }
    function yildizSac(x, y) {
      if (S.sade) return;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU;
        S.parca.push({ x, y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, r: i % 2 ? 7 : 11, d: a, t: 0, o: 0.6, k: i % 2 ? '#fff3c4' : '#ffc83d', yildiz: 1 });
      }
    }

    function ilerle(dt) {
      if (!S.vaka) return;
      S.t += dt;
      const hizli = S.sade ? 40 : 1;
      for (const n of S.vaka.nesne) {
        const v = n.v;
        v.dogus = Math.min(1, v.dogus + dt * 2.6 * hizli);
        if (n.acik && v.ac < 1) v.ac = Math.min(1, v.ac + dt / 0.38 * hizli);
        if (n.elendi && v.soluk < 1) v.soluk = Math.min(1, v.soluk + dt / 0.5 * hizli);
        if (v.salla > 0) v.salla = Math.max(0, v.salla - dt / 0.5);
        if (v.kipir > 0) v.kipir = Math.max(0, v.kipir - dt / 1.6);
      }
      for (const o of S.vaka.ortu) {
        if (o.acik && o.v.ac < 1) o.v.ac = Math.min(1, o.v.ac + dt / 0.42 * hizli);
        if (o.v.salla > 0) o.v.salla = Math.max(0, o.v.salla - dt / 1.6);
      }
      for (const p of S.parca) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.yildiz ? 0 : 620) * dt; p.vx *= 1 - (p.yildiz ? 3.2 : 1) * dt; if (p.yildiz) p.vy *= 1 - 3.2 * dt; p.d += dt * 4; }
      S.parca = S.parca.filter((p) => p.t < p.o);
      if (S.isik) { S.isik.t += dt; if (S.isik.t > S.isik.sure) S.isik = null; }
    }

    function yuvarlak(c, x, y, w, h, r) {
      c.beginPath();
      if (c.roundRect) c.roundRect(x, y, w, h, r);
      else { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    }
    function golge(c, x, y, w, alfa) {
      c.save();
      c.translate(x, y); c.scale(1, 0.24);
      const r = w * 0.56, G = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
      const k = S.salon === 'uzay' || S.salon === 'deniz' ? '10,18,48' : '58,40,24';
      G.addColorStop(0, `rgba(${k},${alfa})`); G.addColorStop(0.6, `rgba(${k},${alfa * 0.55})`); G.addColorStop(1, `rgba(${k},0)`);
      c.fillStyle = G; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.restore();
    }

    function nesneCiz(c, n, i) {
      const g = S.g, v = n.v, p = n.P[g.yon];
      const b = motor.kutu(n, g.yon, g.olcek, n.ortu < 0 ? 1 : zipla(v.ac));
      const suz = p.hava && !S.sade ? Math.sin(S.t * 1.25 + i * 1.7) * 3.2 : 0;
      const dog = S.sade ? 1 : zipla(Math.max(0, v.dogus * 1.5 - (i % 6) * 0.08));
      if (dog <= 0.01) return;
      if (!p.hava) golge(c, b.cx, b.y + b.h - 3 + (n.asili ? 8 * g.olcek : 0), b.w * dog, n.asili ? 0.2 : 0.34);
      const aci = Math.sin(v.salla * 22) * 0.16 * v.salla + Math.sin(v.kipir * 34) * 0.13 * Math.min(1, v.kipir * 2);
      c.save();
      c.translate(b.cx, b.y + b.h + suz);
      if (aci) c.rotate(aci);
      const k = dog * (1 - 0.06 * v.soluk);
      c.scale(k, k);
      c.globalAlpha = 1 - 0.55 * v.soluk;
      const o = gorsel && gorsel.olcu('n_' + n.id);
      if (!(o && !S.yedek && gorsel.ciz(c, 'n_' + n.id, -b.w / 2 - o.x * g.olcek, -b.h - o.y * g.olcek, g.olcek)) && S.yedek) {
        yuvarlak(c, -b.w / 2, -b.h, b.w, b.h, 18);
        c.fillStyle = n.tur === 'yer' ? '#fff7e3' : '#e6f3ff'; c.fill();
        c.lineWidth = 4; c.strokeStyle = '#22304c'; c.stroke();
        c.fillStyle = '#22304c'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 17px Nunito, sans-serif';
        n.ad.split(' ').forEach((s, j, D) => c.fillText(s, 0, -b.h / 2 + (j - (D.length - 1) / 2) * 20, b.w - 8));
      }
      c.restore();
    }
    function ortuCiz(c, o) {
      const g = S.g, a = yumusa(o.v.ac);
      if (a >= 1) return;
      const b = motor.ortuKutu(o, g.yon, g.olcek), p = o.P[g.yon];
      const dog = S.sade ? 1 : zipla(Math.min(1, S.t * 3));
      golge(c, b.cx, b.y + b.h - 6, b.w * (1 - a) * dog, 0.36);
      c.save();
      c.translate(p.x, b.y + b.h);
      const aci = Math.sin(o.v.salla * 34) * 0.07 * Math.min(1, o.v.salla * 2);
      if (aci) c.rotate(aci);
      c.scale(dog * (1 + 0.18 * a), dog * (1 - 0.85 * a));
      c.globalAlpha = 1 - a * a;
      const ad = 'o_' + S.salon, ol = gorsel && gorsel.olcu(ad);
      if (!(ol && !S.yedek && gorsel.ciz(c, ad, -(ol.x + ol.w / 2) * g.olcek, -(ol.y + ol.h) * g.olcek, g.olcek)) && S.yedek) {
        yuvarlak(c, -b.w / 2, -b.h, b.w, b.h, 40);
        c.fillStyle = RENK[S.salon][0]; c.fill();
        c.lineWidth = 5; c.strokeStyle = RENK[S.salon][2]; c.stroke();
      }
      c.restore();
    }

    function sahne(c) {
      const V = S.vaka, g = S.g, r = gorsel && gorsel.resim('sahne_' + S.salon);
      if (r) {
        c.drawImage(r, 0, 0, 1440, 900);
        // resimden geniş tuval (basık pencere): iki yan resmin aynadaki devamı, ek yeri görünmez
        if (g.x < 0) for (const x of [0, 2880]) { c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(r, 0, 0, 1440, 900); c.restore(); }
      } else {
        const G = c.createLinearGradient(0, 0, 0, 900);
        G.addColorStop(0, zemin(S.salon)); G.addColorStop(1, RENK[S.salon][1]);
        c.fillStyle = G; c.fillRect(-1440, 0, 4320, 900);
      }
      if (!V) return;
      const L = [];
      V.nesne.forEach((n, i) => { if (!n.bulundu) L.push([n.P[g.yon].hava ? -1 : n.P[g.yon].y + (n.ortu >= 0 && n.v.ac < 0.5 ? -0.5 : 0.25), n, i, 0]); });
      V.ortu.forEach((o, i) => { if (o.v.ac < 1) L.push([o.P[g.yon].y, o, i, 1]); });
      L.sort((a, b) => a[0] - b[0]);
      for (const [, n, i, ortu] of L) ortu ? ortuCiz(c, n) : nesneCiz(c, n, i);
      if (S.isik) {
        // ipucu feneri: salon loşlaşır, aranan köşe aydınlık kalır (her zeminde aynı açıklıkta okunur)
        const q = S.isik, a = Math.min(1, q.t * 4, (q.sure - q.t) * 2), r2 = q.r * (S.sade ? 1 : 1 + 0.05 * Math.sin(q.t * 6));
        const G = c.createRadialGradient(q.x, q.y, r2 * 0.72, q.x, q.y, r2 * 1.12);
        G.addColorStop(0, 'rgba(18,27,60,0)'); G.addColorStop(1, `rgba(18,27,60,${0.58 * a})`);
        c.fillStyle = G; c.fillRect(-1440, 0, 4320, 900);
        c.lineWidth = 6; c.strokeStyle = `rgba(255,214,90,${0.95 * a})`;
        c.beginPath(); c.arc(q.x, q.y, r2 * 0.9, 0, TAU); c.stroke();
      }
      for (const p of S.parca) {
        c.save(); c.globalAlpha = 1 - p.t / p.o; c.fillStyle = p.k; c.translate(p.x, p.y); c.rotate(p.d);
        c.beginPath();
        if (p.yildiz) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = i % 2 ? p.r * 0.45 : p.r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
        else c.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, TAU);
        c.fill(); c.restore();
      }
    }

    function ciz() {
      if (!S.g || !S.salon) return;
      const k = S.g.s * S.dpr;
      ctx.setTransform(k, 0, 0, k, -S.g.x * k, -S.g.y * k);
      sahne(ctx);
    }
    /* Merceğin camı: sahnenin (x, y) noktası ortada, S.kat kat büyük. */
    function camCiz(x, y) {
      const k = S.g.s * S.kat * S.dpr, R = S.R * S.dpr;
      mx.setTransform(1, 0, 0, 1, 0, 0);
      mx.fillStyle = '#2c3b5e'; mx.fillRect(0, 0, 2 * R, 2 * R);
      mx.setTransform(k, 0, 0, k, R - x * k, R - y * k);
      sahne(mx);
    }

    return { S, boyutla, mercekBoyu, yeni, ilerle, ciz, camCiz, sahneX, sahneY, ekranX, ekranY, sac, yildizSac, RENK };
  }

  window.BD_CIZIM = { ac };
})();
