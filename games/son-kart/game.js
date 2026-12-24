/* global SK_Deck, SK_Engine, SK_Bot, SonKartUI, SonKartNet */
/* ============================================
   SON KART — Akış: 10 masa, serbest masa, çevrim içi
   Kural engine.js, sözler ve masalar masalar.js, çizim ui.js, ağ net.js. Burası hamle sırasını, bekletmeleri ve kaydı yönetir.
   Zaman: bekle(sn, iş) oyun saatiyle çalışır; tek kişilikte mola, açık pencere ve gizli sekme saati durdurur, çevrim içinde durmaz.
   Çevrim içi: sırası gelen oyuncu yeni durumu yazar; başkası adına yazılan her şey işlemdir (net.islem), sıra ya da son hamle değiştiyse vazgeçilir.
   ============================================ */
/* global SK_Masalar */
(() => {
  'use strict';
  const Deck = SK_Deck, Engine = SK_Engine, Bot = SK_Bot, M = SK_Masalar, UI = SonKartUI, net = SonKartNet, { tone } = EduKit;

  /* ── Kayıt ve jeton ── */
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
  const STATS_KEY = 'sonkart_stats';
  let S = M.kayitOku(null);
  const kaydet = () => { window.storage.set(STATS_KEY, JSON.stringify(S)); };

  /* ── Ses ── */
  const Ses = {
    at: () => { tone(330, 0.06, 'triangle', 0.09); tone(196, 0.09, 'sine', 0.10, 0.03); },
    cek: () => { tone(520, 0.05, 'triangle', 0.04); tone(390, 0.07, 'triangle', 0.04, 0.05); },
    uymaz: () => { tone(247, 0.10, 'sine', 0.07); tone(220, 0.14, 'sine', 0.07, 0.09); },
    sira: () => { tone(587, 0.16, 'sine', 0.05); tone(784, 0.26, 'sine', 0.05, 0.13); },
    ceza: () => [330, 294, 247].forEach((f, i) => tone(f, 0.16, 'triangle', 0.06, i * 0.11)),
    son: () => { tone(784, 0.12, 'triangle', 0.08); tone(1047, 0.24, 'triangle', 0.08, 0.10); },
    kazan: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.26, 'triangle', 0.07, i * 0.10)),
    kayip: () => [440, 392, 349].forEach((f, i) => tone(f, 0.26, 'sine', 0.05, i * 0.16)),
  };
  for (const o of ['pointerdown', 'keydown']) addEventListener(o, EduKit.audio.init, { capture: true, passive: true });

  /* ── Durum ── */
  let kip = null;                          // 'tek' | 'ag'
  let s = null, ben = 'p0';                // motor durumu, benim kimliğim
  let masa = null, adim = 0;               // tek kişilik masa ({ no, … } ya da { serbest }), öğretici adımı
  let kisi = {};                           // pid → { ad, huy }
  let dedi = false, unuttu = false;        // bu hamle için "Son Kart" dedim mi; masada hiç unuttum mu
  let bekleyen = null, halka = 0;          // masaya konmuş ama "Son Kart" kararı bekleyen hamle { id, renk }; kalan süre
  let bitmis = false, klavye = false, sonSoz = ['', false];
  let isler = [];
  const bekle = (sn, is) => { const x = { sn, is }; isler.push(x); return x; };

  const el = () => s.hands[ben] || [];
  const benimSira = () => !!s && !s.winner && s.turn === ben;
  const cektim = () => benimSira() && !!s.last && s.last.action === 'draw' && s.last.by === ben;
  const joker = (c) => Deck.isWild(c);
  const sira1 = (p) => { let k = s.pids.indexOf(p); do k = (k + s.dir + s.pids.length) % s.pids.length; while (s.active[s.pids[k]] === false && s.pids[k] !== p); return s.pids[k]; };
  const ogretici = () => kip === 'tek' && !!masa && !!masa.ogretici;
  const uyanlar = () => {
    if (!benimSira() || bekleyen || cektim()) return [];
    const ids = Engine.legalMoves(s, ben), a = ogretici() && M.ADIM[adim];
    return a && a.bekle !== 'cek' ? ids.filter(id => a.bekle.includes(M.kisa(el().find(c => c.id === id)))) : ids;
  };

  /* ── Görünüş ── */
  /** "Son Kart" kararı beklerken kart masada görünür: hamle daha uygulanmadı */
  function gorunen() {
    if (!bekleyen) return s;
    const g = Engine.clone(s), h = g.hands[ben], c = h.find(x => x.id === bekleyen.id);
    g.hands[ben] = h.filter(x => x !== c); g.discard.push(c); g.curColor = bekleyen.renk || c.c;
    g.last = { by: ben, action: 'play', card: c, color: g.curColor, drew: 0 };
    return g;
  }
  function goster() {
    if (!s) return;
    const g = gorunen(), uyan = uyanlar(), n = g.pids.length, bas = Math.max(0, g.pids.indexOf(ben)), sirali = g.pids.map((_, i) => g.pids[(bas + i) % n]);
    UI.masa({
      ben, el: g.hands[ben] || [], uyar: new Set(uyan), benim: benimSira() && !bekleyen && !cektim(), ust: Engine.top(g), renk: g.curColor, yon: g.dir, son: g.last,
      masaAdi: kip === 'ag' ? 'Oda ' + net.code() : masa.serbest ? 'Serbest masa' : 'Masa ' + masa.no + ': ' + M.adDizisi(masa.rakip),
      oyuncular: sirali.map(p => ({
        pid: p, ben: p === ben, ad: kisi[p].ad, huy: kisi[p].huy, sayi: (g.hands[p] || []).length, sira: g.turn === p && !g.winner && !bekleyen,
        yok: g.active[p] === false || !hazir(p), poz: g.winner === p ? 'mutlu' : g.turn === p && !g.winner ? 'dusun' : 'bekle',
      })),
    });
    // Bant, deste, düğme, el işareti
    const a = ogretici() ? M.ADIM[adim] : null, bosEl = benimSira() && !uyan.length && !cektim() && !bekleyen;
    if (s.winner) UI.bant(s.winner === ben ? 'Kazandın!' : kisi[s.winner].ad + ' kazandı', s.winner === ben);
    else if (kip === 'ag' && s.active[ben] === false) UI.bant('Oyuna dönmek için dokun', true);
    else if (!benimSira()) UI.bant(kisi[s.turn].ad + ' düşünüyor', false);
    else if (a) UI.bant(a.soz, true);
    else UI.bant(bosEl ? 'Desteden çek!' : 'Sıra sende!', true);
    UI.desteCek(bosEl);
    UI.sonDugme(benimSira() && !bekleyen && !cektim() && el().length === 2 && uyan.length > 0, dedi);
    UI.isaret(!a || !benimSira() || bekleyen || cektim() ? null : a.bekle === 'cek' ? 'deste' : uyan[0]);
  }
  /** Son olayı yazar ve duyurur */
  function duyur(soz, onemli) {
    const l = s.last;
    if (!l) return;
    const b_ = l.by === ben, kurban = l.by && l.card && ['skip', 'd2', 'wd4'].includes(l.card.v) ? sira1(l.by) : null;
    const yazi = soz || M.olaySozu(l, kisi[l.by] ? kisi[l.by].ad : '', b_, kurban && kisi[kurban] ? kisi[kurban].ad : '', kurban === ben, s.pids.filter(p => s.active[p] !== false).length === 2);
    sonSoz = [yazi, onemli || (kurban === ben && !s.winner) || l.drew === -2];
    UI.haber(...sonSoz);
    if (l.drew === -2 || onemli || (kurban === ben && l.card.v !== 'skip')) Ses.ceza(); else if (l.action === 'play') Ses.at(); else if (l.action === 'draw' || (l.action === 'pass' && !b_)) Ses.cek();
  }
  function siraBana() {
    if (!benimSira() || cektim()) return;
    bekle(0.35, () => { if (benimSira() && !bekleyen) Ses.sira(); });
    if (klavye && !UI.acikPerde()) UI.gez(0);
  }

  /* ── Hamleyi uygula ── */
  function uygula(yeni, soz, onemli) {
    const onceSira = s.turn;
    s = yeni; dedi = false; bekleyen = null;
    if (kip === 'ag') { sonImza = imza(s); siraT = 0; uyardi = false; if (onceSira === ben) kendiBos = 0; yaz(s); }
    if (kip === 'tek' && masa.no > 1 && !s.winner) { S.yarim = M.yarimYaz(masa.no, s, unuttu); kaydet(); }
    goster(); duyur(soz, onemli);
    if (s.winner) { bitti(); return; }
    if (benimSira()) siraBana(); else if (kip === 'tek') botSirasi();
  }

  /* ── Çocuğun hamlesi ── */
  function at(id, cekilen) {
    if (!s || bitmis || bekleyen || UI.acikPerde()) return;
    const c = el().find(x => x.id === id);
    if (!c) return;
    if (!benimSira()) { UI.salla(id); Ses.uymaz(); if (!s.winner) UI.haber('Sıra sende değil, az bekle', false); return; }
    if (cektim() && !cekilen) return;
    if (!cekilen && !uyanlar().includes(id)) {
      goster(); UI.salla(id); Ses.uymaz(); UI.uyanlariZiplat();
      UI.haber(ogretici() ? M.ADIM[adim].soz : M.uymazSozu(Engine.top(s), s.curColor), true);
      return;
    }
    if (joker(c)) {
      const say = {}; for (const m of M.SIRA) say[m] = el().filter(x => x.c === m).length;
      UI.isaret(null);
      UI.mevsimSec(say, (renk) => { if (!benimSira()) return; if (renk) koy(c, renk); else if (cekilen) cekileniSor(); else goster(); });
    } else koy(c);
  }
  function koy(c, renk) {
    if (ogretici()) adim++;
    if (el().length === 2 && !dedi) {                                     // tek kart kaldı: kart masaya uçar, karar halkada
      bekleyen = { id: c.id, renk }; halka = 4;
      goster(); Ses.at();
      UI.halka(suresiz(), suresiz() ? 'Tek kartın kaldı: SON KART de!' : 'Tek kartın kaldı, çabuk bas!');
      return;
    }
    const son = el().length === 2;
    if (son) Ses.son();
    uygula(Engine.play(s, ben, c.id, renk, son), son ? 'Son Kart dedin!' : '');
  }
  const suresiz = () => kip === 'tek' && !!masa.no && M.suresiz(masa.no);
  function halkaBitti(bastim) {
    if (!bekleyen) return;
    const x = bekleyen;
    UI.perdeKapat('halka');
    if (bastim) Ses.son(); else unuttu = true;
    uygula(Engine.play(s, ben, x.id, x.renk, bastim), bastim ? 'Son Kart dedin!' : 'Unuttun: iki kart aldın', !bastim);
  }
  function son() { if (benimSira() && !bekleyen && !cektim() && el().length === 2 && !UI.acikPerde()) { dedi = true; Ses.son(); goster(); } }

  function cek() {
    if (!s || bitmis || bekleyen || UI.acikPerde() || cektim()) return;
    if (!benimSira()) { if (!s.winner) UI.haber('Sıra sende değil, az bekle', false); return; }
    if (uyanlar().some(id => !joker(el().find(c => c.id === id)))) { UI.uyanlariZiplat(); Ses.uymaz(); UI.haber('Atabileceğin kart var', true); return; }
    if (ogretici()) adim++;
    dedi = false;
    const y = Engine.draw(s, ben), uydu = y.lastDrawn !== null && Engine.legalMoves(y, ben).includes(y.lastDrawn);
    if (kip === 'ag' && !uydu) { uygula(Engine.pass(y, ben), y.lastDrawn === null ? 'Kart kalmadı, sıra geçti' : 'Uymadı, sıra geçti'); return; }
    s = y;
    if (kip === 'ag') { sonImza = imza(s); siraT = 0; kendiBos = 0; yaz(s); }
    goster(); duyur();
    if (uydu) bekle(0.45, cekileniSor); else bekle(0.8, () => { if (cektim()) uygula(Engine.pass(s, ben), y.lastDrawn === null ? 'Kart kalmadı, sıra geçti' : 'Uymadı, sıra geçti'); });
  }
  function cekileniSor() {
    if (!cektim()) return;
    const c = el().find(x => x.id === s.lastDrawn);
    if (!c || !Engine.legalMoves(s, ben).includes(c.id)) { uygula(Engine.pass(s, ben), 'Uymadı, sıra geçti'); return; }
    UI.cekilen(c, ogretici(), () => { UI.perdeKapat('cekilen'); if (cektim()) at(c.id, true); }, () => { UI.perdeKapat('cekilen'); if (cektim()) uygula(Engine.pass(s, ben), 'Kart sende kaldı, sıra geçti'); });
  }

  /* ── Bilgisayar rakipler ── */
  const ozelMi = () => s.last && s.last.action === 'play' && s.last.card && !/^\d$/.test(s.last.card.v);
  function botSirasi() { bekle(0.9 + Math.random() * 0.5 + (ozelMi() ? 0.6 : 0), botOyna); }
  function botAt(p, id, renk) {
    const unut = (s.hands[p] || []).length === 2 && !ogretici() && Bot.unutur(kisi[p].huy, sabir()), ad = kisi[p].ad, c = s.hands[p].find(x => x.id === id);
    const y = Engine.play(s, p, id, renk, !unut);
    uygula(y, unut ? ad + ' Son Kart demeyi unuttu, iki kart çekti!' : (y.hands[p].length === 1 && !['skip', 'd2', 'wd4'].includes(c.v) ? ad + ' ' + M.kartAdi(c) + ' attı: SON KART!' : ''));
  }
  const sabir = () => (masa.no ? M.sabir(S, masa.no) : 0);
  function botOyna() {
    if (kip !== 'tek' || !s || s.winner || s.turn === ben) return;
    const p = s.turn, h = ogretici() ? M.ogreticiRakip(s) : Bot.karar(s, p, kisi[p].huy, sabir());
    if (h.type === 'play') { botAt(p, h.cardId, h.color); return; }
    s = Engine.draw(s, p); goster(); duyur();
    bekle(0.8, () => {
      const c = s.hands[p].find(x => x.id === s.lastDrawn);
      if (c && Engine.legalMoves(s, p).includes(c.id)) botAt(p, c.id, joker(c) ? Bot.bestColor(s.hands[p].filter(x => x !== c)) : undefined);
      else uygula(Engine.pass(s, p), s.lastDrawn === null ? '' : kisi[p].ad + ' bir kart çekti, uymadı');
    });
  }

  /* ── Tek kişilik masa ── */
  function sifirla() { isler = []; bekleyen = null; dedi = unuttu = bitmis = false; adim = 0; s = null; UI.kapat(); UI.birak(); UI.kopuk(false); }
  function basla(m, bastan) {
    if (kip === 'ag') agdanCik();
    sifirla();
    kip = 'tek'; masa = m; ben = 'p0';
    const yarim = !bastan && m.no && S.yarim && S.yarim.no === m.no ? M.yarimAc(S.yarim) : null;
    if (yarim) unuttu = !!S.yarim.u;
    s = yarim || (m.serbest ? Engine.deal(['p0'].concat(m.rakip.map((_, i) => 'b' + (i + 1)))) : M.kur(m));
    kisi = { p0: { ad: 'Sen', huy: null } };
    m.rakip.forEach((h, i) => { kisi['b' + (i + 1)] = { ad: M.HAYVAN[h], huy: h }; });
    UI.hayvanYukle(m.rakip); UI.ekran('masa');
    goster();
    const hedef = () => UI.haber(M.hedefSozu(m), false, true), hedefli = !yarim && m.no && !m.ogretici;
    if (yarim) UI.haber('Kaldığın yerden sürüyor', false); else if (hedefli) hedef(); else duyur();
    if (m.yeni && !S.gordu.includes(m.yeni)) {
      const bek = bekle(2.5, () => UI.tanitBitir());
      UI.tanit(m.yeni, () => { bek.sn = Infinity; S.gordu.push(m.yeni); kaydet(); if (hedefli) hedef(); siraBana(); });
    } else if (benimSira()) siraBana(); else botSirasi();
  }
  const baslaNo = (no) => { if (M.acik(S, no)) basla(M.MASALAR[no - 1]); };
  const baslaSerbest = (i) => basla({ serbest: i + 1, rakip: M.SERBEST[i] });

  let odulT = 0;
  function bitti() {
    if (bitmis) return;
    bitmis = true; isler = []; UI.kapat();
    const kazandim = s.winner === ben, w = kisi[s.winner];
    if (kip === 'ag') { odaSil(); if (kazandim) { Ses.kazan(); UI.konfeti(); } else Ses.kayip(); bekle(1.3, agSonuc); return; }
    if (!kazandim) {
      if (masa.no) M.kaybetti(S, masa.no); else S.oyna++;
      kaydet(); Ses.kayip();
      bekle(1.3, () => UI.sonuc({ baslik: 'Bu sefer ' + w.ad + ' kazandı', soz: 'Bir daha dene, bu masa seni bekliyor!', huy: w.huy, poz: 'mutlu', devam: 'Bir daha dene' }));
      return;
    }
    Ses.kazan(); UI.konfeti();
    if (!masa.no) {
      S.oyna++; S.kazan++; kaydet();
      BilnetBridge.submitScore({ gameId: 'son-kart', score: 200, tier: 4 });
      bekle(1.3, () => UI.sonuc({ baslik: 'Kazandın!', soz: 'Elini ilk sen bitirdin.', huy: masa.rakip[0], poz: 'mutlu', devam: 'Bir daha oyna' }));
      return;
    }
    const y = M.yildizlar(masa, s, unuttu);
    M.kazandi(S, masa.no, y.yildiz); kaydet();
    BilnetBridge.submitScore({ gameId: 'son-kart', score: M.puan(y.yildiz), tier: Math.ceil(masa.no / 3) });
    bekle(0.5, () => { UI.odul(masa.no === 1 ? 'Kazandın!' : 'Masa ' + masa.no + ' bitti!', y.liste); odulT = 0.6; bekle(3, odulGec); });
  }
  function odulGec() {
    if (odulT > 0 || !bitmis || kip !== 'tek' || !masa.no || s.winner !== ben || UI.$('odul').hidden) return;
    if (masa.no < M.MASALAR.length) { baslaNo(masa.no + 1); return; }
    isler = [];
    UI.sonuc({ baslik: 'Ağaç evin ustası sensin!', soz: 'On masanın hepsini geçtin. Serbest masada bütün kartlar seni bekliyor.', huy: 'baykus', poz: 'mutlu', devam: 'Serbest masa' });
  }

  /* ── Menü ── */
  function menuyeDon() {
    if (kip === 'ag') agdanCik();
    sifirla(); kip = null; masa = null;
    UI.menu(S, !!odaOku());
  }

  /* ═════════ Çevrim içi ═════════ */
  const KOLTUK = ['rakun', 'tavsan', 'baykus', 'kaplumbaga'], BAGLANAMADI = 'Şu an bağlanılamıyor. Tek başına oynayabilirsin.';
  const HATA = { 'not-found': 'Bu kodda oda yok.', started: 'Bu odada oyun başlamış.', full: 'Bu oda dolu.', 'code-fail': 'Oda kurulamadı, bir daha dene.' };
  let oda = null, agIs = null, sonImza = '', sonEl = {};
  let siraT = 0, uyardi = false, kendiBos = 0, bosSay = {}, yokT = {}, kopukT = 0, geriIste = false, kolla = 4;

  const ODA_KEY = 'sk_oda';
  const odaOku = () => { try { const o = JSON.parse(sessionStorage.getItem(ODA_KEY)); return o && o.kod && o.pid ? o : null; } catch { return null; } };
  const odaYaz = () => { try { sessionStorage.setItem(ODA_KEY, JSON.stringify({ kod: net.code(), pid: ben })); } catch { /* kapalı */ } };
  const odaSil = () => { try { sessionStorage.removeItem(ODA_KEY); } catch { /* kapalı */ } };

  const damga = () => { try { return window.firebase.database.ServerValue.TIMESTAMP; } catch { return Date.now(); } };
  const ilkOda = (id, ad) => ({ hostId: id, state: 'WAITING', pids: [id], names: { [id]: ad }, createdAt: damga() });
  const hazir = (p) => kip !== 'ag' || !oda || !oda.presence || oda.presence[p] !== false;
  const varOlan = (r, p) => !r.presence || r.presence[p] !== false;
  const odayaCevir = (g) => ({ pids: g.pids, hands: g.hands, deck: g.deck, discard: g.discard, curColor: g.curColor, dir: g.dir, turn: g.turn, active: g.active, saidUno: g.saidUno, winner: g.winner || null, last: g.last, lastDrawn: g.lastDrawn === undefined ? null : g.lastDrawn, state: g.winner ? 'OVER' : 'PLAYING' });
  /** Veritabanı boş diziyi ve null'u saklamaz: eksikler burada tamamlanır */
  function odadan(r) {
    const pids = r.pids || [], hands = {}, active = {}, saidUno = {};
    pids.forEach(p => { hands[p] = Object.values((r.hands || {})[p] || []); active[p] = (r.active || {})[p] !== false; saidUno[p] = !!(r.saidUno || {})[p]; });
    const l = r.last || null;
    return { pids, hands, active, saidUno, deck: Object.values(r.deck || []), discard: Object.values(r.discard || []), curColor: r.curColor, dir: r.dir || 1, turn: r.turn, winner: r.winner || null,
      last: l && { by: l.by || null, action: l.action, card: l.card || null, color: l.color, drew: l.drew || 0 }, lastDrawn: r.lastDrawn === undefined ? null : r.lastDrawn };
  }
  const imza = (g) => [g.turn, g.winner, g.dir, g.last && g.last.by, g.last && g.last.action, g.last && g.last.card && g.last.card.id, g.deck.length, g.discard.length].join();
  const yaz = (g) => { try { Promise.resolve(net.update(odayaCevir(g))).catch(() => {}); } catch { /* bağlantı yok: gelince gider */ } };
  /** Yetkili yazım: oda hâlâ aynı hamledeyse fn(durum) yazılır */
  function yetkiliYaz(fn) {
    const i = imza(s);
    return net.islem(r => {
      if (r.state !== 'PLAYING') return undefined;
      const g = odadan(r);
      if (g.winner || imza(g) !== i) return undefined;
      const y = fn(g, r);
      return y ? Object.assign({}, r, odayaCevir(y)) : undefined;
    });
  }
  function adlar(r) {
    const say = {}, ad = (r.pids || []).map(p => { const n = String((r.names || {})[p] || '').trim(); return n && n !== 'Oyuncu' ? n.slice(0, 16) : ''; });
    ad.forEach(n => { say[n] = (say[n] || 0) + 1; });
    kisi = {};
    (r.pids || []).forEach((p, i) => { const huy = KOLTUK[i % 4], h = M.HAYVAN[huy]; kisi[p] = { huy, ad: !ad[i] ? h : say[ad[i]] > 1 ? ad[i] + ' (' + h + ')' : ad[i] }; });
  }

  /** Tek iş kilidi: kurma, katılma, eşleşme sürerken ikincisi başlamaz; vazgeçilince geç yanıt odayı bırakır (net.vazgec) */
  function agBasla(soz, is) {
    if (agIs) return;
    const x = agIs = {}, bitir = (yazi) => { if (agIs !== x) return; agIs = null; UI.agMesgul(false); UI.agIleti(yazi); };
    UI.agMesgul(true); UI.agIleti('Bağlanılıyor');
    x.bitir = bitir;
    const sure = setTimeout(() => { if (agIs === x) { net.vazgec(); bitir(BAGLANAMADI); } }, 12000);
    net.hazirla(10000).then(() => {
      if (agIs !== x) return null;
      UI.agIleti(soz);
      return is().then(() => { if (agIs === x) { bitir(''); odayaGir(); } });
    }).catch(e => bitir(HATA[e && e.message] || BAGLANAMADI)).finally(() => clearTimeout(sure));
  }
  function agVazgec() { if (!agIs) return; net.vazgec(); agIs.bitir(''); }
  function agEkrani() { UI.ekran('ag'); UI.agIleti(''); UI.agMesgul(!!agIs); }

  function odayaGir() {
    sifirla();
    kip = 'ag'; masa = null; ben = net.myId(); oda = null; sonImza = ''; sonEl = {}; siraT = 0; kendiBos = 0; bosSay = {}; yokT = {}; kopukT = 0; kolla = 4;
    odaYaz();
    net.baglanti((var_) => { if (var_) { UI.kopuk(false); if (kopukT > 0) geriIste = true; kopukT = 0; } });
    net.subscribe(odaGeldi);
  }
  function agdanCik() {
    if (kip !== 'ag') return;
    odaSil();
    if (s && !s.winner && oda && oda.state === 'PLAYING' && s.active[ben] !== false) {
      const b_ = ben;                                                     // koltuğumu hemen kapat: arkadaşlar beklemesin
      net.islem(r => { if (r.state !== 'PLAYING') return undefined; const g = odadan(r); return g.winner || g.active[b_] === false ? undefined : Object.assign({}, r, odayaCevir(Engine.deactivate(g, b_))); });
    }
    try { net.leave(); } catch { /* bağlantı yok */ }
    kip = null; oda = null;
  }
  function odaGeldi(r) {
    if (kip !== 'ag') return;
    if (!r) { EduKit.toast('Oda kapandı'); menuyeDon(); return; }
    const onceki = oda; oda = r;
    if (!(r.pids || []).includes(ben)) { if (onceki || r.state !== 'WAITING') { EduKit.toast(r.state === 'WAITING' ? 'Yeni el sensiz kuruldu' : 'Oyun sensiz başladı'); menuyeDon(); } return; }
    adlar(r);
    if (r.state === 'WAITING') { bekleme(r); return; }
    const once = s, y = odadan(r);
    if (!y.discard.length || !y.turn) return;                             // yarım gelen oda
    const i = imza(y), yeniHamle = i !== sonImza;
    if (!once) { bitmis = false; UI.kapat(); UI.hayvanYukle(y.pids.map(p => kisi[p].huy)); UI.ekran('masa'); odaYaz(); }
    s = y; sonImza = i;
    if (yeniHamle) { siraT = 0; uyardi = false; }
    if (!benimSira() && !y.winner && (bekleyen || ['mevsim', 'cekilen', 'halka'].includes(UI.acikPerde()))) {        // seçim sırasında sıra gitti: kart ele döner
      bekleyen = null; for (const p of ['cekilen', 'halka']) UI.perdeKapat(p);
      if (UI.acikPerde() === 'mevsim') UI.mevsimBitir(null);
    }
    goster();
    if (yeniHamle) {
      const l = y.last, aldi = l && l.by && l.action === 'pass' && l.by !== ben && (y.hands[l.by] || []).length > (sonEl[l.by] || 99);
      duyur(aldi ? kisi[l.by].ad + ' bir kart çekti, uymadı' : '');
      if (l && l.by && l.by !== ben && l.action === 'play') bosSay[l.by] = 0;
      if (cektim()) { if (!once) bekle(0.4, cekileniSor); } else siraBana();
    }
    y.pids.forEach(p => { sonEl[p] = y.hands[p].length; });
    if (y.winner) { if (!bitmis) bitti(); else if (UI.acikPerde() === 'sonuc') agSonuc(); return; }
    if (y.active[ben] === false && geriIste) geriDon(); else if (y.active[ben] !== false) geriIste = false;
  }
  /** Çocuk ekranda: boş geçen sıraları sayma, koltuğum kapandıysa geri al */
  function canli() { if (kip !== 'ag') return; kendiBos = 0; if (s && !s.winner && s.active[ben] === false && UI.acikPerde() !== 'cik') geriDon(); }
  /** Kapanan koltuğuma dönerim */
  function geriDon() { const b_ = ben; geriIste = true; kendiBos = 0; net.islem(r => { if (r.state !== 'PLAYING' || r.winner || !(r.pids || []).includes(b_) || !r.active || r.active[b_] !== false) return undefined; r.active[b_] = true; return r; }); }

  /* Bekleme odası */
  function bekleme(r) {
    if (s) { sifirla(); sonImza = ''; sonEl = {}; bosSay = {}; yokT = {}; odaYaz(); }
    const kurucu = r.hostId === ben, L = r.pids.filter(p => varOlan(r, p) || p === ben);
    UI.lobi({
      kod: net.code(), kurucu, baslar: L.length >= 2, koltuklar: L.map(p => ({ ad: kisi[p].ad, huy: kisi[p].huy, ben: p === ben, kurucu: p === r.hostId })),
      ileti: L.length < 2 ? 'Arkadaşın gelince başlarız' : kurucu ? 'Hazırsınız, başlat!' : 'Kurucu başlatınca başlar',
    });
  }
  function baslat() {
    if (kip !== 'ag' || !oda || oda.state !== 'WAITING' || oda.hostId !== ben) return;
    if (oda.pids.filter(p => varOlan(oda, p) || p === ben).length < 2) return;
    net.cancelRoomDisconnect();
    net.islem(r => {
      if (r.state !== 'WAITING') return undefined;
      const L = (r.pids || []).filter(p => varOlan(r, p) || p === ben);
      return L.length < 2 ? undefined : Object.assign({}, r, odayaCevir(Engine.deal(L)));
    }).then(oldu => { if (!oldu && kip === 'ag' && oda && oda.state === 'WAITING') { net.kurucuOl(); EduKit.toast('Başlatılamadı, bir daha dene'); } });
  }

  /* Hareketsiz ve kopan oyuncu; her saniye değil, her adımda */
  const cekGec = (g) => { const p = g.turn, y = cektiMi(g) ? g : Engine.draw(g, p); return Engine.pass(y, p); };
  const cektiMi = (g) => g.last && g.last.action === 'draw' && g.last.by === g.turn;
  let mesgul = false;
  function yetkiliIs(fn) { if (mesgul) return; mesgul = true; yetkiliYaz(fn).finally(() => { mesgul = false; }); }
  function agAdim(dt) {
    if (!net.bagli()) { kopukT += dt; if (kopukT > 2) UI.kopuk(true); }
    if (oda && oda.state === 'WAITING' && (kolla -= dt) <= 0) { kolla = 4; net.eskiyeGec().then(t => { if (t && kip === 'ag') odayaGir(); }); }
    if (!s || !oda || oda.state !== 'PLAYING' || s.winner) return;
    siraT += dt;
    const varlar = s.pids.filter(p => hazir(p)), k = Math.max(0, varlar.indexOf(ben));
    if (!net.bagli()) return;                                             // bağlantım yokken başkası adına karar vermem
    if (s.turn === ben) {
      if (siraT > 25 && !uyardi) { uyardi = true; Ses.sira(); UI.uyanlariZiplat(); UI.haber('Sıra sende!', true); }
      if (siraT > 45) {
        siraT = 0; uyardi = false; kendiBos++; bekleyen = null; dedi = false; UI.kapat();
        const cik = kendiBos >= 3;
        yetkiliIs(g => (cik ? Engine.deactivate(g, ben) : cekGec(g)));
      }
    } else if (siraT > 60 + 6 * k && hazir(s.turn)) {
      const p = s.turn; siraT = 0; bosSay[p] = (bosSay[p] || 0) + 1;
      const cik = bosSay[p] >= 3;
      yetkiliIs(g => (cik ? Engine.deactivate(g, p) : cekGec(g)));
    }
    for (const p of s.pids) {
      if (p === ben || s.active[p] === false || hazir(p)) { yokT[p] = 0; continue; }
      yokT[p] = (yokT[p] || 0) + dt;
      if (yokT[p] > 20 + 5 * k) { yokT[p] = 0; const ad = kisi[p].ad; yetkiliIs((g, r) => (varOlan(r, p) || g.active[p] === false ? null : Engine.deactivate(g, p))); EduKit.toast(ad + ' oyundan ayrıldı'); }
    }
  }

  /* Sonuç ve yeni el */
  const yetkili = () => oda && (oda.pids || []).find(p => varOlan(oda, p));
  function agSonuc() {
    if (kip !== 'ag' || !s || !s.winner) return;
    const kazandim = s.winner === ben, w = kisi[s.winner], yalniz = s.pids.filter(p => s.active[p] !== false).length < 2, kac = oda.pids.filter(p => varOlan(oda, p)).length;
    const y = yetkili() === ben && kac >= 2;
    UI.sonuc({ baslik: kazandim ? 'Kazandın!' : w.ad + ' kazandı', soz: yalniz ? 'Arkadaşların oyundan ayrıldı.' : y ? 'Aynı arkadaşlarla yeni bir el açabilirsin.' : 'Yeni el açılırsa sen de katılırsın.', huy: w.huy, poz: 'mutlu', devam: y ? 'Bir daha oyna' : '' });
  }
  function yeniEl() {
    net.islem(r => {
      if (r.state !== 'OVER') return undefined;
      const L = (r.pids || []).filter(p => varOlan(r, p) || p === ben), y = Object.assign({}, r, { state: 'WAITING', pids: L, hostId: ben, createdAt: damga(), names: {}, presence: {} });
      L.forEach(p => { y.names[p] = (r.names || {})[p] || 'Oyuncu'; y.presence[p] = true; });
      for (const a of ['hands', 'deck', 'discard', 'curColor', 'dir', 'turn', 'active', 'saidUno', 'winner', 'last', 'lastDrawn']) y[a] = null;
      return y;
    }).then(oldu => { if (oldu) net.kurucuOl(); });
  }

  /* ═════════ Saat ═════════ */
  let sonT = performance.now();
  function tik() {
    const t = performance.now(); let dt = (t - sonT) / 1000;
    sonT = t;
    if (kip === 'ag') agAdim(dt);
    else { if (!kip || document.hidden || durdu()) return; dt = Math.min(dt, 0.1); }
    if (odulT > 0) odulT -= dt;
    if (bekleyen && !suresiz()) { halka -= dt; UI.halkaSure(Math.max(0, halka / 4)); if (halka <= 0) halkaBitti(false); }
    const L = isler.filter(x => (x.sn -= dt) <= 0);
    if (L.length) { isler = isler.filter(x => !L.includes(x)); for (const x of L) x.is(); }
  }
  const durdu = () => ['mola', 'kural', 'cekilen', 'mevsim', 'sonuc'].includes(UI.acikPerde());
  (function kare() { tik(); requestAnimationFrame(kare); })();
  setInterval(() => { if (performance.now() - sonT > 400) tik(); }, 500);

  /* ═════════ Düğmeler ve klavye ═════════ */
  let kuralDonus = null;
  const isleri = {
    oyna: () => baslaNo(S.yarim ? S.yarim.no : M.sirada(S)), masa: baslaNo, serbest: () => UI.perdeAc('serbest', 'bSerbestGeri'), serbestKapat: () => UI.perdeKapat('serbest'), serbestBasla: baslaSerbest,
    arkadas: agEkrani, hizli: () => agBasla('Arkadaş aranıyor', () => net.quick(ilkOda)), odaKur: () => agBasla('Oda kuruluyor', () => net.create(ilkOda)), vazgec: agVazgec,
    katil: (kod) => { const k = net.norm(kod); if (agIs) return; if (k.length !== 4) { UI.agIleti('Oda kodu dört harflidir.'); return; } agBasla('Odaya giriliyor', () => net.join(k)); },
    don: () => { const o = odaOku(); if (!o) { menuyeDon(); return; } agEkrani(); agBasla('Oyuna dönülüyor', () => net.don(o.kod, o.pid).then(() => { geriIste = true; }, e => { if (e && e.message === 'not-found') { odaSil(); throw new Error('bitmis'); } throw e; })); },
    baslat, menu: menuyeDon, mola: () => { if (!s || bitmis) return; UI.perdeAc(kip === 'ag' ? 'cik' : 'mola', kip === 'ag' ? 'cikKal' : 'molaDevam'); },
    devam: () => { UI.perdeKapat('mola'); UI.perdeKapat('cik'); if (klavye) UI.gez(0); }, bastan: () => (masa ? basla(masa, true) : 0),
    kural: () => { const p = UI.acikPerde(); if (p && p !== 'mola') return; kuralDonus = p; UI.perdeKapat('mola'); UI.kurallar(); },
    kuralKapat: () => { UI.perdeKapat('kural'); if (kuralDonus === 'mola') UI.perdeAc('mola', 'molaDevam'); kuralDonus = null; },
    sonucDevam: () => { if (kip === 'ag') yeniEl(); else if (masa.no && s.winner === ben) { sifirla(); kip = null; UI.menu(S, false); UI.perdeAc('serbest', 'bSerbestGeri'); } else basla(masa); },
    at, cek, son, halka: () => halkaBitti(true), kalkti: () => UI.isaret(null), birakti: () => { if (s) goster(); }, odulGec, boyut: goster,
  };
  HATA.bitmis = 'O oyun bitmiş. Yeni bir oda kurabilirsin.';

  const TUS = { s: 'son', d: 'cek', p: 'mola' };
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.ctrlKey || e.altKey || e.metaKey) { if (e.key === 'Escape') e.target.blur(); return; }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, p = UI.acikPerde(), masada = document.body.dataset.ekran === 'masa';
    if (k !== 'Tab') klavye = true;
    canli();
    if (e.repeat && (k === 'Enter' || k === ' ')) { e.preventDefault(); return; }
    if (k === 'Tab' && p) {                                               // odak pencerenin içinde döner
      const L = [...UI.$(p).querySelectorAll('button')].filter(d => d.offsetWidth && !d.disabled), i = L.indexOf(document.activeElement);
      e.preventDefault(); if (L.length) L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus();
      return;
    }
    if (p) {
      if (k === 'Escape' || (k === 'p' && (p === 'mola' || p === 'cik'))) {
        if (p === 'mevsim') UI.mevsimBitir(null); else if (p === 'kural') isleri.kuralKapat(); else if (p === 'mola' || p === 'cik') isleri.devam(); else if (p === 'serbest') isleri.serbestKapat(); else if (p === 'tanit') UI.tanitBitir(); else return;
        e.preventDefault();
      } else if (p === 'mevsim' && /^[1-4]$/.test(k)) UI.mevsimBitir(M.SIRA[k - 1]);
      else if (p === 'mevsim' && /^Arrow/.test(k)) { const L = [...UI.$('mevsimler').children], i = L.indexOf(document.activeElement); L[(i + (k === 'ArrowLeft' || k === 'ArrowUp' ? 3 : 1)) % 4].focus(); e.preventDefault(); } else if (p === 'halka' && k === 's') halkaBitti(true);
      else if (p === 'tanit' && (k === 'Enter' || k === ' ')) { e.preventDefault(); UI.tanitBitir(); }
      return;
    }
    if (!masada) { if (k === 'Enter' && document.activeElement === document.body && document.body.dataset.ekran === 'menu') { e.preventDefault(); isleri.oyna(); } else if (k === 'Escape' && document.body.dataset.ekran === 'ag' && !agIs) menuyeDon(); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); UI.gez(k === 'ArrowLeft' ? -1 : 1); } else if (k === 'ArrowUp') { e.preventDefault(); UI.gez(0); } else if (k === 'Escape') isleri.mola(); else if (TUS[k]) isleri[TUS[k]]();
    else if ((k === 'Enter' || k === ' ') && !(document.activeElement instanceof HTMLButtonElement)) { e.preventDefault(); if (bitmis) odulGec(); else UI.gez(0); }
  });
  addEventListener('pointerdown', () => { klavye = false; canli(); }, { capture: true, passive: true });

  /* ── Başlangıç ── */
  UI.kur(isleri);
  net.init(ilkOda);
  UI.menu(S, !!odaOku());
  window.storage.get(STATS_KEY).then(r => { S = M.kayitOku(r && r.value); if (!kip && document.body.dataset.ekran === 'menu') UI.menu(S, !!odaOku()); }, () => {});
  window.SonKartOyun = { get s() { return s; }, get ben() { return ben; }, get kip() { return kip; }, get masa() { return masa; }, get S() { return S; }, get bekleyen() { return bekleyen; }, get oda() { return oda; }, uyanlar, kur(y) { s = y; bitmis = false; isler = []; bekleyen = null; goster(); siraBana(); } };
})();
