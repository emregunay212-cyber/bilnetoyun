/* ============================================
   Oyun ekran görüntüleri — data/games.json → assets/images/ekran/<slug>.jpg (1200×630)
   ============================================
   Oyun sayfalarında (/oyunlar/<slug>/, seo/build_seo.py) görsel, VideoGame.image ve og:image olarak kullanılır.
   Görüntü oyunun KENDİ ekranıdır (elle çizim / hazır görsel değil): yerel sunucudan /?oyun=<slug> açılır, misafir
   tohumu ile giriş atlanır, oyun alanı (#game-area) çekilir. Firebase CDN engellenir (canlı veriye dokunulmaz).

   Kullanım:
     npm run goruntuler                 # eksik görüntüleri çeker
     npm run goruntuler -- --all        # hepsini yeniden çeker (oyun görselleri değişince)
     npm run goruntuler -- --only harf-tanima,penalti
   Sonra: python seo/build_seo.py  (sayfalar görüntüyü yalnız dosya varsa kullanır)

   Yalnız solo sürümü olan (module'lü) aktif oyunlar çekilir: yalnız-online oyunlar iki oyuncu ister, tek başına
   açılınca hepsi aynı lobi ekranını gösterir → görüntü üretilmez, sayfa görselsiz kalır. İstisna: oyunun lobisiz
   açılan kendi sayfası varsa (ADIMLAR'da `sayfa`), görüntü oradan çekilir (ör. Ateş & Buz).
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');
const { chromium } = require('@playwright/test');
const { seedGuest } = require('../tests/helpers/guest-seed.js');

const ROOT = path.resolve(__dirname, '..');
const OUT_REL = 'assets/images/ekran';
const PORT = Number(process.env.PORT || 8791);
// Çıktı 1200×630 (og:image oranı). Sayfa 800×420 CSS pikselinde 1,5 ölçekle çizilir: oyun arayüzü kadrajı doldurur,
// yazılar net kalır (1200 px genişlikte küçük oyunlar boş alanda kayboluyordu).
const W = 800;
const H = 420;
const OLCEK = 1.5;
const KALITE = 78;

// Açılışta menü/seviye ekranı gösteren oyunlar: oyunun kendisi görünsün diye sırayla tıklanacak seçiciler
// (oyun iframe içindeyse seçici iframe'de aranır; bulunamayan seçici atlanır) ve beklemeler (ms):
//   once = ilk tıklamadan önce, sonra = son tıklamadan sonra; bekle = tıklamadan önce görünmesi beklenen seçici (en çok 60 sn);
//   tam = iframe kadraja sığdırılır (tam ekrandaki gibi; yoksa en az 520 px'lik çerçevenin altı kesilir);
//   kur = oyunun iframe'inde (iframe yoksa sayfada) çalışan kod (boş başlayan oyunda sahneyi oyunun kendi verisiyle kurar);
//   kartli = 3B oyun ekran kartı varmış gibi açılır (yazılım WebGL'deki yalın görünüm yerine öğrencinin gördüğü tam görünüm);
//   tut = [tuş, ms]: çekimden hemen önce basılı tutulur (karakter kadrajın ortasına yürüsün). Yeni oyun eklenince görüntü menüde kalıyorsa buraya yazılır.
//   sayfa = yalnız-online oyunun lobisiz açılan kendi sayfası: hub yerine doğrudan o açılır, bütün kadraj çekilir.
// Kaydı olmayan oyunda VARSAYILAN denenir: games/<slug>/ "Bilgi serisi" oyunlarının ortak başlat düğmesi.
const VARSAYILAN = { tikla: ['#bPlay'] };
const ADIMLAR = {
    'sayi-sayma': { once: 1500, sonra: 700,                    // 2. bölüm: üç yolcu sayılmış
        kur: `(async () => {
              let t = 68; Math.random = () => (t = (t * 16807) % 2147483647) / 2147483647;
              const bekle = (f) => new Promise((r) => { const s = setInterval(() => { if (f()) { clearInterval(s); r(); } }, 50); });
              GameEngine.startGame(GameEngine.getCurrentGame(), 2);
              await bekle(() => { const d = document.querySelector('.ss-duyuru'); return d && /\\?$/.test(d.textContent); });
              [...document.querySelectorAll('.ss-yolcu')].slice(0, 3).forEach((b) => b.click());
              await document.fonts.ready; await new Promise((r) => setTimeout(r, 300));
            })()` },
    'renk-eslestirme': { sonra: 900,                            // 1. bölümün son turu: gökkuşağı neredeyse tamam, çayır renkli; her çekimde aynı nesneler
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), M = RenkMotor, S = (q) => document.querySelector(q), r = Math.random;
              let t = 11; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              GameEngine.startGame(GameEngine.getCurrentGame(), 1, true); Math.random = r;
              while (!S('.re-nesne') || S('.re-r.duz')) await B(50);
              for (let i = 0; i < 7; i++) {
                const ad = S('.re-yazi').textContent.split(' ')[0], renk = Object.keys(M.RENKLER).find((k) => M.RENKLER[k].ad === ad);
                [...document.querySelectorAll('.re-nesne')].find((b) => M.NESNELER[renk].includes(b.querySelector('.re-nes').dataset.r)).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
                while (S('.re-nesne.tamam') || !S('.re-nesne')) await B(40);
              }
            })()`,
    },
    'sekil-bulmaca': { once: 3500, kur: "(async () => { let s = 5; const r = Math.random; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; GameEngine.startGame(GameEngine.getCurrentGame(), 3); Math.random = r; for (let h; (h = SekilBulmaca.durum().siradaki());) { document.querySelector('.sb-parca[data-parca=\"' + h.parca + '\"]').click(); document.querySelector('.sb-oyuk[data-oyuk=\"' + h.oyuk + '\"]').click(); } await new Promise((q) => setTimeout(q, 900)); })()" },   // gülen tekne
    'ates-buz': { sayfa: '/games/ates-buz/index.html', boy: [1224, 643],      // bölüm sahnesi kadrajı doldursun
        kur: `(async () => { const { basla, ilerlet } = window.__ab; basla(8); window.__ab.dur(true); ilerlet(66);
              const k = window.__ab.d.p; k[0].f = k[1].f = 0; ilerlet(1); document.getElementById('ab-ipucu').hidden = true; })()` },
    'bil-ve-fethet': { tikla: ['#btnSingle'] },
    'minik-kodcu': { once: 1500, kur: `(async () => { localStorage.setItem('minikkodcu_ilerleme', JSON.stringify({ v: 1, y: { 4: 7 }, b: {} })); GameEngine.startGame(GameEngine.getCurrentGame(), 2, true); await new Promise((f) => setTimeout(f, 700)); document.querySelector('.mk-D').click(); await new Promise((f) => setTimeout(f, 600)); document.querySelector('.mk-R').click(); await new Promise((f) => setTimeout(f, 700)); localStorage.removeItem('minikkodcu_ilerleme'); })()` },      // 4 yaş, köşeli yol
    'patidoku': { sayfa: '/games/patidoku/index.html', boy: [1200, 630],      // 9×9 bir bölüm: dört sincap bulunmuş, birkaç çarpı konmuş (geniş ekran düzeni)
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), S = (q) => document.querySelector(q), no = 30;
              S('#hMap').click(); S('[data-l="' + no + '"]').click(); await B(2600);
              const b = [...LEVELS[no]].map(Number), n = Math.sqrt(b.length), c = Logic.solve(n, b, 1)[0], kare = document.querySelectorAll('#board .c');
              const bas = (k, d) => { const r = kare[k].getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: d, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }; kare[k].dispatchEvent(new PointerEvent('pointerdown', o)); window.dispatchEvent(new PointerEvent('pointerup', o)); };
              for (const r of [0, 2, 3, 5]) { bas(r * n + c[r], 2); await B(900); }
              for (let k = 0, a = 0; k < n * n && a < 12; k++) if (k % n !== c[Math.floor(k / n)] && !/sincap$/.test(kare[k].getAttribute('aria-label')) && [0, 2, 3, 5].some((r) => Logic.attacks(n, b, k, r * n + c[r]))) { bas(k, 0); a++; await B(60); }
              await B(3600);
            })()` },
    'cevap-kosusu': { tam: true, tikla: ['#bPlay'], sonra: 3600 },
    'bilgi-ciftligi': { tam: true,                             // yeni çiftlik boş: ekili ve hasada hazır yataklar görünsün
        kur: `const D = ['mat', 'fen', 'en', 'tr']; F.plots = {};
              for (let i = 0; i < 9; i++) if (i !== 4) F.plots[Math.floor(i / 3) + ',' + (i % 3)] = { d: D[[0, 2, 3, 1, 0, 2, 3, 1, 0][i]], t: 1, at: Date.now() - CONFIG.GROW_MS[1] * (i === 1 || i === 3 ? 0.7 : 1.1) };
              renderFarm();`,
    },
    'bilgi-madencisi': { tam: true, tikla: ['#bPlay'], sonra: 1900 },      // taşlar yerleşmiş, pençe yana açılmış
    'bilgi-savunmasi': { tam: true,                            // iki dostla başlar; canavarcıklar bahçeye girsin
        tikla: ['#bPlay', '.shopBtn[data-k="fistikci"]', '.cellF[data-r="1"][data-c="1"]', '.cellF[data-r="3"][data-c="0"]'], ara: 350, sonra: 11000,
    },
    'klavye-kasifi': { bekle: '.kk-picker',                     // Kelimeler, 14. bölüm: dört fotoğraf defterde, beşincinin yarısı renkli; her çekimde aynı
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), r = Math.random; let t = 7;
              Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              document.querySelector('.kk-picker__bolum[data-bolum-sec="14"]').click(); Math.random = r;
              const g = document.querySelector('.kk-game'), vur = () => { const c = g.dataset.beklenen; if (c) document.dispatchEvent(new KeyboardEvent('keydown', { key: c.toLocaleLowerCase('tr'), code: c === ' ' ? 'Space' : '', bubbles: true, cancelable: true })); return !!c; };
              for (let k = 0; k < 4; k++) { while (!g.dataset.beklenen) await B(40); while (vur()) await B(40); }
              while (!g.dataset.beklenen) await B(40);
              for (let i = 0; i < 3; i++) { vur(); await B(120); }
              await B(2200);
            })()` },
    'gunluk-kelime': { tam: true,                             // üç kâğıt basılmış, iki harf dizilmiş (sözcük güne bağlı değil)
        kur: `(() => { const s = SozcukBankasi.bul('BULUT'), h = s.duz;
              ui.eski = { dil: 'tr', gun: o.bugun(), satir: s, hedef: h, rows: [['KALEM', 'xxgxx'], ['SABUN', 'xxygx'], ['KUTUP', 'xgygx']].map(([g, m]) => ({ guess: g, marks: [...m] })), bitti: false, kazandi: false, iz: false, sonradan: true };
              ciz(); harf('B'); harf('U'); soyle('Tık! Yerine oturdu.', 9000); })()`,
    },
    'lingo': { tam: true, tikla: ['#ayarBtn', '#devamBtn'], ara: 300, sonra: 1800,      // 7 harfli kelimenin ortası: iki tahmin yaprakta; hep aynı kelimeler (yarım seri kaydı + yeniden açılış)
        kur: `localStorage.setItem('lingo_used', JSON.stringify({ yildiz: 1, seri: { v: 1, m: 'solo', b: 5, w: 'KELEBEK', k: [0, 4], h: ['KEMERLİ', 'KELEPÇE'], p: [150, 0],
              s: ['AY', 'KUŞ', 'KEDİ', 'KALEM', 'YASTIK'].map((w, i) => ({ w, r: i === 2 ? 0 : 1, t: 0 })), r: 0, c: 0, a: 0, j: 0, x: 0, o: null } })); setTimeout(() => location.reload(), 50); 0` },
    'sayilarla-boyama': {                                       // balığın son altı taşı; her çekimde aynı
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), S = (q) => document.querySelector(q), r = Math.random; let t = 68; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              GameEngine.startGame(GameEngine.getCurrentGame(), 4); Math.random = r; await B(700);
              for (let n = document.querySelectorAll('.sbn-cell').length - 6; n > 0;) {
                  const a = S('.sbn-swatch.active'), k = a && !S('.kayiyor') && [...document.querySelectorAll('.sbn-cell[data-num="' + a.dataset.num + '"][data-colored="false"]')].find((e) => !e.hidden);
                  if (!k) { await B(50); continue; }
                  const b = k.getBoundingClientRect(), o = { bubbles: true, cancelable: true, isPrimary: true, pointerId: 7, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 };
                  k.dispatchEvent(new PointerEvent('pointerdown', o)); document.dispatchEvent(new PointerEvent('pointerup', o)); n--;
              }
              await B(1800);
            })()`,
    },
    'emoji-yapici': { sonra: 700,                    // 4. bölüm: üçüncü yüz mutlu, dikilmeye hazır
    kur: `(async () => {
          const M = EmojiYapiciMotor, P = M.panoOku(null), B = (ms) => new Promise((f) => setTimeout(f, ms));
          for (const no of [1, 2, 3]) M.bolumKur(no, no).forEach((s) => M.panoIsle(P, no, no, M.ornekYuz(s), 2));
          const L = M.bolumKur(4, 2953), o = M.ornekYuz(L[2]);
          L.slice(0, 2).forEach((s) => M.panoIsle(P, 4, 2953, M.ornekYuz(s), 2));
          Progress.saveSetting('emojiPano', M.panoYaz(P)); GameEngine.startGame(GameEngine.getCurrentGame(), 4);
          while (!document.querySelector('.ey-kap[data-bolum="4"]') || !EmojiYapiciCizim.resimli()) await B(50);
          const S = [...document.querySelectorAll('.ey-sekme')];
          for (const [i, k] of ['brow', 'eyes', 'mouth'].entries()) { S[i].click(); await B(60); document.querySelector('[data-parca="' + k + '-' + o[k] + '"]').click(); await B(60); }
          await document.fonts.ready; await B(700);
        })()` },
    'kelimelik': { sayfa: '/games/kelimelik/index.html', boy: [1224, 643],       // robotla sekiz hamlelik maç, sıra çocukta: hep aynı tahta
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), M = KelimelikMac, yeni = M.yeni; let son = null;
              const bas = async (yazi) => { let d; while (!(d = [...document.querySelectorAll('button')].find((x) => x.textContent.includes(yazi)))) await B(50); d.click(); };
              M.yeni = (P) => {
                  let t = 68; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
                  let o = yeni(P);
                  for (let i = 0; i < 8; i += 1) { const h = KelimelikAI.findBestMove(M.tahta(o), M.eli(o, P[i % 2]), 'kolay'); if (h) { o = M.hamle(o, P[i % 2], h.placed); son = h; } }
                  return o;
              };
              await bas('Yapay Zekaya'); await bas('Kolay');
              while (!son) await B(50);
              document.getElementById('kl-msg').textContent = 'Yapay Zeka +' + son.score + ' puan (' + son.words.map((w) => w.word).join(', ') + '). Sıra sende.';
              await document.fonts.ready; await B(700);
            })()` },
    'harf-tahmin': { sayfa: '/?oyun=harf-tahmin', boy: [1224, 643], once: 2500,
        kur: `(async () => {
              let t = 9; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              const { files } = GAME_CATALOG.find((g) => g.slug === 'harf-tahmin'); await AssetLoader.load([...files.css, ...files.js]);   // çevrim içi oyunun dosyaları girişten sonra iner
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), k = HarfTahminMotor.kur; let m;
              HarfTahminMotor.kur = function () { return (m = k.apply(this, arguments)); };
              localStorage.setItem('harftahmin_stats', JSON.stringify({ dukkan: {}, mac: 0, gosterildi: true }));
              for (const id of ['hub', 'top-bar']) document.getElementById(id).classList.add('hidden');
              document.getElementById('game-container').classList.remove('hidden');
              document.getElementById('game-area').style.cssText = 'position:fixed;inset:0;z-index:99;height:100vh;max-width:none;margin:0;border-radius:0';
              HarfTahmin.init(document.getElementById('game-area'), { tek: true, dukkan: 2 });
              while (document.querySelector('.it.duz') || !document.querySelector('.it')) await B(50);
              for (const h of [...new Set(m.sen.kelime)].slice(0, 3)) {
                  document.querySelector('.it-klavye [data-harf="' + h + '"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, isPrimary: true, pointerId: 5 }));
                  await B(400);
              }
              await document.fonts.ready; await B(700);
            })()` },
    'labirent-dunyasi': { bekle: '.ld[data-durum="tanitim"]', tikla: ['.ld-basla'], sonra: 2500 },   // 3B sahne yazılım WebGL'de yavaş yüklenir
    'lego-world': { kartli: true, bekle: '.lw-hud',            // iki bina tamirli, Zıp okulun önünde
        kur: `(async () => {
              const hazir = async () => { while (!LegoWorld.durum().hazir) await new Promise((f) => setTimeout(f, 50)); };
              await hazir();
              window.requestAnimationFrame = () => 0;
              const alan = LegoWorld.durum().sahne.tuval.parentElement, r = Math.random; let t = 5;
              Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              LegoWorld.destroy(); LegoWorld.init(alan, 3, { onCorrect() {}, onWrong() {}, onComplete() {} });
              Math.random = r; await hazir();
              const D = LegoWorld.durum(), o = D.oyuncu, b = D.buildings[0], gl = D.sahne.tuval.getContext('webgl2') || D.sahne.tuval.getContext('webgl');
              D.sahne.tamirEt(0); D.sahne.tamirEt(1); document.querySelector('.lw-hud-buildings b').textContent = 2; o.x = b.x - 1.9; o.z = b.z + 3.9; o.yon = -0.5;
              for (let i = 0; i < 9; i++) { D.sahne.kare(i < 8 ? 0.35 : 0.01, o); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
            })()`,
    },
    'buz-kulesi': { bekle: '.bk-wrap.hazir',                   // Zıp üçüncü basamaktan zıplamış; yerleşim her çekimde aynı
        kur: `(async () => {
              const alan = document.getElementById('game-area'), r = Math.random, kur = BuzSahne.kur; let t = 11, d = null, s = null;
              Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              BuzSahne.kur = (...a) => { s = kur(...a); const c = s.ciz; s.ciz = (x, g) => { d = x; c(x, g); }; return s; };
              BuzKulesi.destroy(); BuzKulesi.init(alan);
              while (!d) await new Promise((f) => setTimeout(f, 30));
              window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 60));
              Math.random = r;
              const p = d.oyuncu, b = d.basamaklar[3], u = d.basamaklar[4]; p.x = b.x + b.w / 2 - 14; p.y = b.y - p.h - 46; p.dy = -260; p.onGround = false; p.dir = u.x > b.x ? 1 : -1; d.kameraY = -70;
              document.querySelector('.bk-cip b').textContent = '9 m'; s.ciz(d, 0.016);
            })()`,
    },
    'fizik-firlatma': {                                         // Zıp sapanı germiş, nişan köprüye; sahne her çekimde aynı
        kur: `(async () => {
              await GORSEL.hazir;
              startLevel(2); G.nesil++; document.getElementById('ammoVeil').classList.remove('show');
              G.ammo = 3; G.state = 'playing'; G.angle = 24; G.power = 76; G.zip = 'ger'; G.t = 0; refreshHUD();
              await new Promise((f) => setTimeout(f, 250));
              window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 60));
              const gor = parent.innerHeight - frameElement.getBoundingClientRect().top;      // çerçevenin kadraja giren boyu
              V.s = Math.min(V.w / 14.6, gor / 7.4); V.x0 = 3.1; V.yer = gor - V.s * 1.05; G.t = 2; draw();
            })()`,
    },
    'labirent-avcisi': {                                        // Zıp sıradaki harfin yanında, Uykulu Bulut üstünde; sahne her çekimde aynı
        kur: `(async () => {
              await Sahne.G.hazir;
              const r = Math.random; let t = 7; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              startLevel(3); await Sahne.yukle('bahce'); await document.fonts.ready; Math.random = r;
              ilkAdim(); document.getElementById('toast').classList.remove('show');
              window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 60));
              const D = G.D, W = D.L.W, k = [...Motor.kelime(D)], z = D.zip.i;
              D.hNo = 2; kelimeGoster();
              D.taslar.splice(0, D.taslar.length, ...D.taslar.filter((o) => o.h !== k[0] && o.h !== k[1])); for (const o of D.taslar) o.yas = 1;
              D.taslar.find((o) => o.h === k[2]).i = z + 1; D.bulutlar[0].i = z - W; D.bulutlar[0].y = -1;
              Sahne.ciz(D, { t: 1.2, zipT: 0, zip: 'sevinc', yol: 0.3, balon: '', kol: null, durgun: true });
              })()`,
    },
    'kelime-kurtarma': { tam: true,                            // üçüncü kelime yarım, tavşan adada bekliyor
        kur: `(async () => {
              await GORSEL.hazir; durakAc(4); D.no = 2; Sahne.S.ilerle = 2;
              D.kelime = rota().duraklar[1].find((x) => x.w === 'HAVUÇ'); D.havuz = M.havuz('HAVUÇ', rota().dil, rota().celdirici, () => 0.42); kelimeGoster();
              for (const h of 'HAV') harfBas(h);
            })()` },
    'sayi-ninja': { tam: true, sonra: 900, kur: `let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; G.bahce = 2; G.no = 1; basla(); const O = G.O; O.dalgaNo = 2; while (O.fenerler.length < 5 || O.fenerler.at(-1).t < 0.9) M.adim(O, 1 / 60); olaylar(); for (const f of O.fenerler.filter((x) => x.dogru).slice(0, 2)) M.yak(O, f); olaylar(); setTimeout(() => { G.durakli = true; }, 330);` },
    'bilgi-yilani': { tam: true,                               // Kıvrık 20'li elmaya uzanmış, kumsal
        kur: `(async () => {
                const r = Math.random; let t = 5; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
                Oyun.basla(6); Math.random = r; await YilanCizim.bahceYukle(1);
                document.getElementById('soz').style.display = 'none';
                const D = Oyun.O.D, C = YilanCizim, s = { x: 1, y: 0 }, a = { x: 0, y: 1 };
                D.dugum = [[6, 4, s], [5, 4, s], [4, 4, a], [4, 3, s], [3, 3, s], [2, 3, a], [2, 2, a], [2, 1, a]].map(([x, y, d]) => ({ x, y, gx: x, gy: y, d }));
                D.boy = 7; C.G.boy = 7; D.yon = s; D.p = 0.35; D.durum = 'yuru';
                D.soru.s = '5 × 4 = ?'; D.meyveler = [[8, 4, 20, 0], [10, 1, 25, 3], [6, 7, 16, 6]].map(([x, y, deger, tur], i) => ({ x, y, deger, tur, dogru: !i, no: 90 + i }));
                document.getElementById('soru').innerHTML = '<span>5</span><span>×</span><span>4</span><span>=</span><span class="bilinmez">?</span>';
                [5, 2, 4, 7].forEach((m) => { Oyun.O.toplanan.push(m); C.sepeteDustu(m); }); document.getElementById('sayi').textContent = '4/8';
                window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 80));
                for (let i = 0; i < 40; i++) C.ciz(D, 1 + i / 60, 1 / 60);
              })()`,
    },
    'lego-macerasi': { bekle: '.vu-wrap.hazir',                 // vinç kapıyı iki kulenin arasına indiriyor
        kur: `(async () => {
              const is = {}; for (let i = 0; i < 19; i++) is[(i >> 2) + 1 + '-' + (i % 4 + 1)] = 3;
              localStorage.setItem('legomacerasi_ilerleme', JSON.stringify({ v: 1, is, son: '5-4' }));
              const alan = document.getElementById('game-area'), bas = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
              LegoMacerasi.destroy(); LegoMacerasi.init(alan, 5, { onCorrect() {}, onWrong() {}, onComplete() {} });
              while (!alan.querySelector('.vu-wrap.hazir')) await new Promise((f) => setTimeout(f, 50));
              { const a = alan.querySelector('.vu-ana'); if (a) a.click(); } await new Promise((f) => setTimeout(f, 400));
              for (const k of ['t', 'a', 'ArrowLeft', 'b', 'ArrowRight', 't', 'ArrowLeft', 't', 'a', 'ArrowLeft', 'ArrowLeft', 'b', 'ArrowRight', 'ArrowRight', 't']) bas(k);
              await new Promise((f) => setTimeout(f, 300)); alan.querySelector('.vu-oynat').click();
              const S = LegoMacerasi.durum().sahne; let n = 0;
              for (let i = 0, once = null; i < 4000 && n < 3; i++) { S.hizlandir(0.05); await null; const t = S.durum().tasi; if (t && !once) n++; once = t; }
              for (let i = 0; i < 24; i++) { S.hizlandir(0.05); await null; }
              window.requestAnimationFrame = () => 0;
            })()`,
    },
    'bilim-dedektifi': { tam: true,                             // orman salonu: Zıp üç kanıt bulmuş, büyüteç baykuşun üstünde; her çekimde aynı
        kur: `(async () => {
              const r = Math.random; let t = 140; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              startCase(SCENES[0]); Math.random = r; G.tanit = G.ilkBilgi = 0;
              while (!G.hazir) await new Promise((f) => setTimeout(f, 50));
              await document.fonts.ready;
              const L = G.vaka.nesne, no = (id) => L.findIndex((n) => n.id === id);
              for (const id of ['tilki', 'kurbaga', 'kirpi']) nesneSec(no(id));
              await new Promise((f) => setTimeout(f, 1500));
              G.bilgiKalan = 0; gorevYaz(); zipKoy('zip_bak'); G.zipKalan = 99; document.getElementById('ucan').replaceChildren();
              const i = no('baykus'), k = M.gorunenKutu(G.vaka, i, C.S.g.yon, C.S.g.olcek);
              Object.assign(B, { acik: true, tur: 'fare', x: k.cx, y: k.cy, hedef: { tur: 'nesne', i }, sure: 1 });
              await new Promise((f) => setTimeout(f, 300)); window.requestAnimationFrame = () => 0;
              })()`,
    },
    'matematik-kafe': {                                         // panda ısmarlıyor, arkasında tavşan ile baykuş; pano ve sıra her çekimde aynı
        kur: `(async () => {
              await GOR.hazir;
              G.tohum = 7; gunBasla(8); G.turler = ['panda', 'tavsan', 'baykus', 'penguen', 'kedi', 'rakun', 'panda', 'kedi']; G.isler = [];
              document.getElementById('afis').hidden = true; siradaki(); G.isler = [];
              for (let i = 0; i < 80; i++) S.ilerle(0.05);
              siparisAc(); for (let i = 0; i < 40; i++) S.ilerle(0.05);
              await new Promise((f) => setTimeout(f, 500));
              window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 60)); S.ciz();
            })()`,
    },
    'kelime-canavarlari': { tam: true, sonra: 2600, kur: "(async () => { const B = (ms) => new Promise((r) => setTimeout(r, ms)); S = Motor.kayit({ counts: { food: 40 } }); for (const w of Kelimeler.KAT.food) S.bilgi[w] = 2; evYaz(); odaAc('food'); while (G.gecis || !G.O) await B(50); G.nesil++; tanitKapat(); G.O.evre = 0; G.O.gecen = 2; G.O.kuyruk = ['apple', 'cherry', 'cake', 'milk']; G.O.soru = null; soruGetir(); await B(900); G.monlar[0].mutlu = 9; })()" },
    'kod-macerasi': {                                           // Köpük inciye yürürken durur; süsler her çekimde aynı
        bekle: '.kms-wrap.hazir',
        kur: `(async () => {
                const r = Math.random; let t = 7;
                Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
                GameEngine.startGame(KodMacerasi, 2);
                while (!KodMacerasi.bak() || !KodMacerasi.bak().hazir) await new Promise((c) => setTimeout(c, 30));
                const bas = (key) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
                const TUS = { U: 'ArrowUp', R: 'ArrowRight', D: 'ArrowDown', L: 'ArrowLeft' };
                KmBolumler[1].bolumler[0].cozum.split('').forEach((c) => bas(TUS[c])); bas('Enter');
                const x = { ...KodMacerasi.bak().robot }, yol = () => { const n = KodMacerasi.bak().robot; return Math.abs(n.x - x.x) + Math.abs(n.y - x.y); };
                while (yol() < 1.45) await new Promise((c) => requestAnimationFrame(c));
                window.requestAnimationFrame = () => 0; Math.random = r;
              })()`,
    },
    'tuval': { bekle: '.tv-kagit', tikla: ['.tv [aria-label="Resimlerim"]', '.tv-pencere [aria-label="Boş kâğıt"]', '.tv-boy >> nth=2'],   // balık kâğıtta
    kur: `(() => { const { T, K } = Tuval.durum(), k = TuvalMotor.duzOku({ v: 1, en: 32, boy: 32, hiz: 1, p: '6cc9f5,ffffff,1f1f2b,2b7de0,ffd21f,ff7ab8,2fae4b', k: '2r.1,2.2,t.1,1.2,2.1,1.2,s.1,1.2,2.1,1.2,1.1,1.2,5.1,1.3,l.1,2.2,7.1,1.3,1.4,1.3,t.1,1.3,2.4,2.3,q.1,1.3,5.4,1.3,h.1,1.2,6.1,7.3,1.1,1.3,9.1,1.3,b.1,3.3,6.5,3.3,7.1,2.3,a.1,1.3,c.5,1.3,5.1,2.3,a.1,1.3,1.5,3.2,a.5,1.3,2.1,2.3,1.4,1.3,a.1,1.3,1.5,2.3,1.2,4.5,1.4,5.5,1.3,1.1,1.3,3.4,1.3,9.1,1.3,2.5,2.3,1.2,b.5,1.3,3.4,1.3,a.1,1.3,6.5,1.4,5.5,1.4,3.5,1.3,3.4,1.3,a.1,1.3,4.5,2.6,a.5,1.3,3.4,1.3,a.1,2.3,2.5,1.3,5.5,1.4,6.5,1.3,3.4,1.3,b.1,4.3,b.5,1.3,1.1,1.3,3.4,1.3,6.1,1.7,3.1,1.3,5.5,1.4,5.5,1.4,2.5,1.3,2.1,2.3,1.4,1.3,6.1,1.7,4.1,1.3,c.5,1.3,5.1,2.3,6.1,1.7,5.1,3.3,6.5,3.3,7.1,2.3,5.1,1.7,8.1,7.3,a.1,1.3,4.1,1.7,b.1,1.3,2.4,1.3,g.1,1.7,3.1,1.7,7.1,1.3,1.4,1.3,i.1,1.7,2.1,1.7,8.1,1.3,j.1,1.7,2.1,1.7,k.1,1.7,2.1,1.7,4.1,1.7,1.1,1.7,l.1,1.7,2.1,1.7,2.1,2.5,1.7,1.5,1.7,l.5,1.7,2.5,1.7,2q.5' }).kareler[0], p = TuvalMotor.parca(32, 32); k.forEach((r, i) => { if (r) p.px[i] = TuvalMotor.renk(r); }); T.yapistir([{ p, x: 0, y: 0 }]); document.querySelector('.tv-ipucu-el')?.remove(); K.kirlet(); })()` },
    'balon-labirenti': { bekle: '.bl-wrap[data-durum="nisan"]', kur: "GameEngine.startGame(GameEngine.getCurrentGame(), 5)", sonra: 1600 },
    'ritim-sorulari': { tam: true, sonra: 700, kur: `(async () => { for (let k = 0; k < 60 && !['zip', 'top', 'calgi', 'seyirci', 'loca', 'perde_yan', 'dekor_2'].every((x) => RitimCizim.inen[x]); k++) { if (!k) { C.dekor(2); C.oyunYukle(); } await new Promise((r) => setTimeout(r, 100)); } STATS = M.kayitOku(JSON.stringify({ plays: 9, bolum: { '1-1': 3, '1-2': 3, '1-3': 3, '1-4': 2, '2-1': 3 } })); basla('2-2'); const O = G.O = new M.Oyun('2-2', { tohum: 7 }); C.perde(false, true); for (let k = 0; k < 900 && !(O.i === 5 && O.hal === 'soru' && O.t > O.acik + 0.1); k++) { O.ilerle(0.05); islet(); if (O.i < 5 && O.hal === 'soru' && O.t >= O.acik) { O.vur(O.hedefDavul()); islet(); } } C.olay.temizle(); simdi(); })()` },
    'eslestirme-ustasi': { tam: true,                           // Zıp seviniyor, "fish = balık" zarfları açık; masa her çekimde aynı
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms));
              durakAc('en', 0); await Promise.all([...ZARF_RESIM, 'duvar', 'pano', 'pul', 'cuval_1'].map(resimAl)); while (!zipHazir) await B(40);
              const r = Math.random; let t = 31; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              G.d = M.masaKur('en', 0, Math.random); M.masayaGec(G.d, 1); Math.random = r; isler = []; masaAc();
              const k = G.d.kartlar, cift = [...new Set(k.map((x) => x.cift))].map((c) => k.map((x, i) => i).filter((i) => k[i].cift === c));
              for (const i of cift[2]) { G.d.eslesen[i] = true; masa.children[i].classList.add('bos'); }
              for (const i of cift[0]) { acGoster(i); masa.children[i].classList.add('dogru'); }
              sayilar(); balon(null, G.d.ciftler[k[cift[0][0]].cift].soz, 'iyi'); iptal(zipSira); zipPoz = 'zip_sevinc_2'; zipCiz();
              await B(700); window.requestAnimationFrame = () => 0; await B(60); document.getAnimations().forEach((a) => a.finish());
            })()`,
    },
    'matematik-patlatma': { tam: true, tikla: ['#bOyna'], ara: 300, sonra: 1500,      // zincir kurulu, kova yarı dolu; Top tavanın yanında seviniyor (kart kırpmasında taneler ve Top birlikte görünsün)
    kur: `let s = 11; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; basla('2-3'); G.O.kova = G.kovada = 17; G.O.puan = 236; $('puan').textContent = 236;
          const L = PatlatmaMotor.cozumler(G.O, 400); G.O.zincir = (L.find((y) => y.length > 2 && y.every((i) => i % 6 > 3 && i > 11)) || L[0]).slice(0, 2); islemYaz(); $('balon').classList.remove('show');
          Object.assign(V.top, { x: V.pano.x + V.pano.w + 50, k: 3.4 }); V.kova.x = V.pano.x + V.pano.w + 160; C.topHis('zafer'); Object.defineProperty(C.TOP, 't', { get: () => 0.12, set() {} });` },
    'bilgi-kulesi': { tam: true,                               // Zıp 8. katta, Top balkonda bekliyor, gün ağarmış
        kur: `(async () => {
              await Sahne.GORSEL.hazir; S.plays = 5; S.can = { 1: 3 };
              tirman(2, { c: 2, b: 6, y: 0, s: 5, d: 0, k: [1, 1, 1] }); T.kat = 8; Sahne.basla(8);
              T.soru = Object.assign({}, T.soru, { d: 'fen', s: 'Güneş sistemindeki en büyük gezegen hangisidir?', siklar: ['Mars', 'Jüpiter', 'Dünya', 'Venüs'], dogru: 1 });
              soruYaz(); yerlesim(); await document.fonts.ready;
              for (let i = 0; i < 40; i++) zaman(1 / 30);
              window.requestAnimationFrame = () => 0;
            })()` },
    'kesir-2048': { tam: true,                                // dolu tezgâh: müşteri yarım istiyor, işlem yeni yazılmış
        kur: `basla('2-2', 7); G.S.sip = [{ no: 0, v: 12, payda: 2 }, { no: 1, v: 24, payda: 1 }]; KesirCizim.V.vitrin = 3;
              const P = { 3: 8, 6: 4, 12: 2, 18: 4 }; G.S.hucre = [3, 0, 6, 12, 0, 6, 0, 3, 3, 0, 12, 18, 0, 6, 0, 3].map((v, i) => v ? { id: 900 + i, v, payda: P[v], tur: 'domates' } : null);
              siparis(); gosterge(); serit('{1/4} + {1/4} = {1/2}');`,
    },
    'bilgi-takimi': { tam: true,                               // Burak tahtayı taşıyor, çadırların yarısı kurulu
        kur: `(async () => {
                while (!['hayvan', 'zip', 'fon_gol', 'kamp1', 'kamp2'].every((a) => Sahne.hazir[a])) await new Promise((f) => setTimeout(f, 50));
                S.chars = ['asli', 'defne', 'burak']; S.questsDone = 2; S.kamp = { yildiz: { 1: 3, 2: 3 }, takim: ['asli', 'defne', 'burak'], gorulen: [], senlik: false };
                basla(3); T.ok = Sahne.S.kurulu = 5; T.soru = Object.assign({}, T.soru, { d: 'fen', s: 'Tırtıl büyüyünce ne olur?', siklar: ['kuş', 'kelebek', 'örümcek', 'kurbağa'], dogru: 1 }); T.onde = 'burak';
                soruYaz(); ustYaz(); takimYaz(); balon(''); Sahne.zipGit(5, true); yerlesim(); await document.fonts.ready;
                for (let i = 0; i < 40; i++) zaman(1 / 30);
                yanit(1); for (let i = 0; i < 14; i++) zaman(1 / 30);
                window.requestAnimationFrame = () => 0;
              })()` },
    'space-waves': { once: 1800, tikla: ['.uw-menu .uw-ana'], ara: 300, sonra: 1,          // ilk rota, roket ortada ve önünde kaya varken durur
        kur: `new Promise((bitti) => { let son = -1; setTimeout(bitti, 15000); const tik = () => {
                const { u } = SpaceWaves.durum(); if (u.durum === 'uc' && !u.k) { u.k = 1; u.x = 60; }          // ilk aralık boş, ikincide kaya var
                const T = Math.floor(u.t / 0.1), L = u.aralar[u.k].engel;
                const bas = () => document.querySelector('.uw-tuval').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, clientX: 200, clientY: 200 }));
                if (u.durum === 'uc' && Math.abs(u.y - 215) < 25 && L.some((e) => e.x > u.x + 150 && e.x < u.x + 330)) { window.requestAnimationFrame = () => 0; document.querySelector('.uw-soz').hidden = true; bitti(); return; }
                if (u.durum === 'bekle') bas(); else if (u.durum === 'uc' && T !== son) { son = T; if (SwMotor.pilotKarar(L, u.hizSimdi || SwMotor.hizi(u), u).cevir) bas(); }
                requestAnimationFrame(tik); }; tik(); })` },
    'kelime-balonu': { tam: true, sonra: 1200,                  // yastık ipi: tavşan çarşafta, r ve a ipte; Zıp leğende. Her çekimde aynı
        kur: `(async () => { let s = 11; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
              for (let i = 0; i < 60; i++) { basla('4-1'); if (G.O.kel.en === 'rabbit') break; }
              const B = (ms) => new Promise((r) => setTimeout(r, ms)); await B(1200);
              for (let i = 0; i < 2; i++) { at(KBMotor.dogruKopuk(G.O)); await B(900); } })()` },
    'desen': { once: 3500, kur: `(async () => { let O, t = 7; const r = Math.random, b = DesenMotor.baslat; Math.random = () => (t = (t * 16807) % 2147483647) / 2147483647; DesenMotor.baslat = (...a) => (O = b(...a)); GameEngine.startGame(GameEngine.getCurrentGame(), 6, true); Math.random = r; DesenMotor.baslat = b; for (let i = 0; i < 5; i++) { while (O.i < i) await new Promise((q) => setTimeout(q, 100)); await new Promise((q) => setTimeout(q, 500)); for (const n of O.soru.dogru.slice()) document.querySelector('.ds-goz[data-no="' + n + '"]').click(); } })()` },   // sevinen Panda, asılı kolyeler
    'matematik': { once: 1500, kur: `(async () => { const M = MatematikMotor, k = M.turKur, B = (ms) => new Promise((r) => setTimeout(r, ms)); M.turKur = (n) => k(n, M.rastgele(77)); GameEngine.startGame(GameEngine.getCurrentGame(), 2); M.turKur = k; while (document.querySelector('.mt-kok').dataset.asama !== 'soru') await B(100); document.querySelectorAll('.mt-goz:is([data-hal=a], [data-hal=b])').forEach((b) => b.click()); await B(300); })()` },   // peteği sayılmış 4 + 3
    'hafiza-kartlari': { sonra: 700,                            // 5. bölümün ortası: dört ikizin odası ışıklı, dört kapı kapalı; her çekimde aynı komşular
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), acik = () => document.querySelector('.hk-kapi.acik'), r = Math.random;
              let t = 7; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              GameEngine.startGame(GameEngine.getCurrentGame(), 5, true); Math.random = r;
              while (!acik()) await B(40);
              while (acik()) await B(40);
              const G = {}, bas = (b) => b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
              document.querySelectorAll('.hk-kapi').forEach((b) => { const k = b.querySelector('.hk-komsu').dataset.kim; (G[k] = G[k] || []).push(b); });
              for (const [a, b] of Object.values(G).slice(0, 4)) { bas(a); await B(120); bas(b); await B(420); }
              await B(1700);
            })()`,
    },
    'hece-birlestirme': { sonra: 0,                            // 3. bölüm: "kelebek" köprüsünün iki tahtası yerinde, sonuncusu suda
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), M = HeceMotor, f = M.baslat, S = (q) => document.querySelector(q);
              M.baslat = (...a) => { const O = f(...a), i = O.liste.findIndex((s) => s.ad === 'kelebek'); if (i < 0) return M.baslat(...a); O.liste.unshift(...O.liste.splice(i, 1)); return O; };
              GameEngine.startGame(GameEngine.getCurrentGame(), 3, true); M.baslat = f;
              while (S('.hb-s.duz') || S('.hb-kirpi .duz') || S('.hb-levha.duz')) await B(50);
              for (const h of ['ke', 'le']) { [...document.querySelectorAll('.hb-tepsi .hb-tahta')].find((b) => b.textContent === h).click(); await B(700); }
            })()`,
    },
    'siralama': { once: 3500, kur: "(async () => { const B = (ms) => new Promise((r) => setTimeout(r, ms)); let s = 8; const r = Math.random; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; GameEngine.startGame(GameEngine.getCurrentGame(), 2); Math.random = r; await B(1100); for (const o of Siralama.durum().ogeler.filter((q) => q.sira < 3)) { document.querySelector('.si-oge[data-oge=\"' + o.i + '\"]').click(); await B(60); document.querySelector('.si-yer[data-yer=\"' + o.sira + '\"]').click(); await B(300); } await B(1500); })()" },   // fare, kedi, kuzu yolda; fil sırada
    'harf-tanima': {                                           // 1. bölümün beşinci turu: kale büyümüş, harf yazılmış; her çekimde aynı harf ve resimler
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), S = (q) => document.querySelector(q), r = Math.random;
              const hazir = async () => { while (!S('.ht-alan .ht-havlu') || S('.ht-kap.gecis') || S('.ht-kap.oldu')) await B(50); };
              let t = 266; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              GameEngine.startGame(GameEngine.getCurrentGame(), 1, true); Math.random = r;
              for (let i = 0; i < 4; i++) {
                await hazir();
                const h = S('.ht-yazi').textContent[0];
                [...document.querySelectorAll('.ht-alan .ht-havlu')].find((b) => HarfMotor.ILK[b.dataset.no] === h).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
                await B(300);
              }
              await hazir(); await B(2600);
            })()`,
    },
    'boyama': {                                                 // kuyruğu boyanmamış kedi; her çekimde aynı
        kur: `(async () => {
              const B = (ms) => new Promise((f) => setTimeout(f, ms)), D = () => Boyama.durum();
              localStorage.setItem('boyama_resimler', JSON.stringify({ v: 1, r: { kedi: { duvar: 6, zemin: 11, hali: 8, govde: 2, karin: 10, kulak: 9, tasma: 7, can: 3, agizlik: 10, burun: 1 } }, b: [] }));
              GameEngine.startGame(GameEngine.getCurrentGame(), 1);
              document.querySelector('.by-kart[data-ad="kedi"]').click(); while (!D() || !D().golge) await B(50);
              const k = D().bolge.find((b) => b.ad === 'yumak'), t = document.querySelector('.by-kagit'), o = { clientX: k.x, clientY: k.y, pointerId: 7, isPrimary: true, bubbles: true, cancelable: true };
              document.querySelector('.by-kalem[data-kalem="9"]').click(); t.dispatchEvent(new PointerEvent('pointerdown', o)); t.dispatchEvent(new PointerEvent('pointerup', o));
            })()`,
    },
    'satranc': { bekle: '.st-basla',
        kur: `(async () => {
              localStorage.setItem('satranc_ilerleme', JSON.stringify({ v: 1, rakip: {}, okul: {}, mac: { r: 'kedi', h: 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c1g5 h7h6 g5f6 d8f6 b1c3 c6d4', y: 0 } }));
              const alan = document.querySelector('.st-kap').parentElement, bos = () => {};
              Satranc.destroy(); Satranc.init(alan, 1, { onLevelPick: bos, onLevelRepeat: bos, onComplete: bos });
              document.querySelector('.st-basla').click();
              await new Promise((r) => setTimeout(r, 600));
              document.querySelector('.chess-cell[data-kare="c3"]').click();
            })()` },
    'obur-delik': { tikla: ['.bolum-kart'], sabir: 20000, sonra: 8500 },      // 3B sahne + geri sayım; yazılım WebGL'de tıklama 3 sn'yi bulur
    'on-parmak': { sonra: 900,                                  // Bölüm 22: noktasız I tanıtımı (kukla, kardeş tuş İ, klavyede saydam eller)
        kur: `(async () => {
              const B = (ms) => new Promise((r) => setTimeout(r, ms)), oyun = () => document.querySelector('.op-oyun');
              document.querySelector('[data-bolum-sec="22"]').click(); await B(400);
              for (let i = 0; i < 6 && oyun().dataset.beklenen !== 'ı'; i++) {
                  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: KlavyeDizilim.tusOf(oyun().dataset.beklenen).code, bubbles: true })); await B(500);
              }
              await document.fonts.ready; await B(600);
            })()` },
    'ritim-kosusu': { tikla: ['.bolum-kart'], sonra: 700 },     // koşu kendiliğinden başlar; ilk engelden önce
    'yapboz': { tikla: ['.yb-kart'], sonra: 900 },             // ilk resim seçilsin, parçalar tepsiye dizilsin
    'zipla-topla': { tut: ['ArrowRight', 900] },               // sincap ilk platformun altına yürüsün
    'zindan-okcusu': {                                          // Zıp yayını germiş, çevresinde dört yaratık ve kral yılan; yerleşim her çekimde aynı
        kur: `(async () => {
              await G.hazir; await G.yukle('yilan');
              const r = Math.random; let t = 9; Math.random = () => (t = (t * 48271) % 2147483647) / 2147483647;
              startChapter(0); setupRoom(2); Math.random = r;
              window.requestAnimationFrame = () => 0;
              enemies.length = pProj.length = eProj.length = gems.length = walls.length = waters.length = 0; const m = W / 2, o = H / 2 + 24;
              walls.push({ x: m - 290, y: o + 96, w: 100, h: 42, i: 3 }); waters.push({ x: m + 150, y: o + 70, w: 158, h: 92, i: 2 }); susDiz();
              const koy = (tur, x, y, yon, k) => { spawnEnemy(tur, { x: m + x, y: o + y }); const e = enemies[enemies.length - 1]; e.x = m + x; e.y = o + y; e.born = 0; e.face = yon; e.anim = k; e.affix = null; };
              koy('boss', 235, -78, -1, 0.1); enemies[0].bossKind = 'serpent'; koy('chaser', -190, -20, 1, 0.1); koy('bomber', -110, -120, 1, 0.3); koy('splitter', 60, -128, -1, 0.2); koy('tank', -20, 130, 1, 0.2);
              player.x = m - 20; player.y = o + 6; player.fireTimer = player.fireInterval * 0.8; player.shootFx = 0; player.anim = 0; aimAngle = -0.2; lastMoveAng = -0.2;
              nearestEnemy = () => enemies[0]; runGold = 48; runTime = 63; player.xp = player.xpToNext * 0.6;
              await new Promise((f) => setTimeout(f, 200)); player.invuln = 0;   // sıradaki kare işlesin, sonra sahne sabit
              pProj.length = 0; pProj.push({ x: player.x + 118, y: player.y - 40, ang: -0.3, r: 7, alpha: 1 }); updateHUD(); render();
            })()`,
    },
    // Unity derlemeleri: açılış logosu geçsin
    'kardan-adam-bahcesi': { once: 16000 },
    'yercekimi-yolculugu': { once: 16000 },
    // geri sayım bitsin
    'hava-hokeyi': { tam: true, bekle: '#basla',                 // 1. maç: tokmak diske yeni vurmuş, disk uçuyor
    kur: `(async () => { document.querySelector('.macKart').click(); const C = document.querySelector('canvas'), B = (ms) => new Promise((r) => setTimeout(r, ms));
  const it = (x, y) => { const e = HokeyDurum().ekran(x, y); C.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', pointerId: 1, clientX: e[0], clientY: e[1] })); };
  for (let i = 0; i < 1500; i++) { const d = HokeyDurum(), k = d.disk; if (d.evre === 'oyna') {
      if (d.n > 75 && Math.hypot(k.vx, k.vy) > 5 && k.vy < 0 && k.y > 430 && k.y < 560) { window.requestAnimationFrame = () => 0; return; }
      if (d.n > 75 && k.y > 405) it(k.x - 8, k.y - 20); else it(k.x + 10, 690); } await B(12); } })()` },
    'son-kart': { tam: true, tikla: ['#bSerbest', '#serbestler button:nth-child(3)'], ara: 400, sonra: 1500,      // üç rakip, ortada sonbahar 9; el her çekimde aynı
        kur: `(async () => {
              const O = SonKartOyun, s = SK_Engine.clone(O.s), D = SK_Deck.buildDeck(), al = (k) => D.splice(D.findIndex((c) => c.c === k[0] && c.v === k.slice(1)), 1)[0];
              s.hands = { p0: ['g7', 'gd2', 'y4', 'r7', 'rrev', 'b7', 'wwild'].map(al), b1: ['g1', 'y1', 'b1', 'r1'].map(al), b2: ['g2', 'y2'].map(al), b3: ['g3', 'y3', 'b3', 'r3', 'g4'].map(al) };
              s.discard = ['y9', 'r9'].map(al); s.curColor = 'r'; s.deck = D; s.turn = 'p0'; s.dir = 1; s.saidUno = {}; s.lastDrawn = null; s.last = { by: 'b3', action: 'play', card: s.discard[1], color: 'r', drew: 0 };
              O.kur(s); SonKartUI.haber('Rakun sonbahar 9 attı', false); await document.fonts.ready;
            })()` },
    'tetris': { once: 1500,                                   // tezgâh yarı dolu, duvardaki kilim büyüyor
        kur: `(async () => {
              const s = {}; for (let r = 1; r <= 3; r++) for (let k = 1; k <= 4; k++) if (r < 3 || k < 3) s[r + '-' + k] = 3;
              localStorage.setItem('tetris_ilerleme', JSON.stringify({ v: 1, s, p: {}, d: {}, ogr: { kaydir: 1, cevir: 1, sepet: 1 }, son: '3-3' }));
              const alan = document.getElementById('game-area'), bas = (k) => { for (const t of ['keydown', 'keyup']) document.dispatchEvent(new KeyboardEvent(t, { key: k, code: k === ' ' ? 'Space' : k, bubbles: true })); };
              let t = 5; Math.random = () => (t = (t * 16807) % 2147483647) / 2147483647;
              Tetris.destroy(); Tetris.init(alan, 1, { onCorrect() {}, onWrong() {}, onComplete() {}, onLevelPick() {}, onLevelRepeat() {} });
              await new Promise((f) => setTimeout(f, 900));
              alan.querySelector('.tt-kilim[data-no="3-3"]').click(); await new Promise((f) => setTimeout(f, 1200));
              for (const kay of [-4, 4, 0, -2, 3, -4, 1, 4, -1]) { for (let i = 0; i < Math.abs(kay); i++) bas(kay < 0 ? 'ArrowLeft' : 'ArrowRight'); bas(' '); await new Promise((f) => setTimeout(f, 700)); }
            })()`,
    },
};

const args = process.argv.slice(2);
const all = args.includes('--all');
const onlyArg = args.includes('--only') ? (args[args.indexOf('--only') + 1] || '') : '';
const only = onlyArg ? new Set(onlyArg.split(',').map((s) => s.trim()).filter(Boolean)) : null;

function reachable(url) {
    return new Promise((resolve) => {
        const req = http.get(url, (res) => { res.resume(); resolve(res.statusCode === 200); });
        req.on('error', () => resolve(false));
        req.setTimeout(1500, () => { req.destroy(); resolve(false); });
    });
}

async function main() {
    const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/games.json'), 'utf8')).games;
    const active = games.filter((g) => g.active);
    const targets = active.filter((g) => (g.module || (ADIMLAR[g.slug] || {}).sayfa) && (!only || only.has(g.slug)));
    const lockKeys = active.filter((g) => g.module).map((g) => g.slug);
    fs.mkdirSync(path.join(ROOT, OUT_REL), { recursive: true });

    const server = spawn(process.execPath, ['tests/static-server.js', '--port', String(PORT), '--root', '.'], { cwd: ROOT, stdio: 'ignore' });
    const base = `http://localhost:${PORT}`;
    try {
        let up = false;
        for (let i = 0; i < 40 && !up; i += 1) { up = await reachable(base + '/'); if (!up) await new Promise((r) => setTimeout(r, 250)); }
        if (!up) throw new Error('yerel sunucu açılmadı (port ' + PORT + ')');

        const browser = await chromium.launch();
        let done = 0; let skipped = 0; const failed = [];

        // Oyun alanı tam W×H olsun diye pencere yüksekliği bir kez ölçülür: araç çubuğu vb. pay = pencere − oyun alanı.
        // Böylece oyun kadraja göre yerleşir (tuval ölçeklenir, alt düğmeler kesilmez).
        let pay = 120;
        const hubda = targets.find((g) => !(ADIMLAR[g.slug] || {}).sayfa);
        if (hubda) {
            const context = await browser.newContext({ viewport: { width: W, height: H + pay }, deviceScaleFactor: OLCEK, locale: 'tr-TR' });
            await seedGuest(context, lockKeys);
            await context.route(/gstatic\.com\/firebasejs\//, (route) => route.abort());
            const page = await context.newPage();
            await page.goto(`${base}/?oyun=${hubda.slug}`, { waitUntil: 'load' });
            await page.waitForSelector('#game-area > *', { state: 'attached', timeout: 20000 });
            const box = await page.locator('#game-area').boundingBox();
            pay = Math.round(H + pay - box.height);
            await context.close();
        }
        for (const g of targets) {
            const file = path.join(ROOT, OUT_REL, g.slug + '.jpg');
            if (!all && !only && fs.existsSync(file)) { skipped += 1; continue; }
            if ((ADIMLAR[g.slug] || {}).sayfa) {
                const plan = ADIMLAR[g.slug]; const [gen, yuk] = plan.boy;
                const page = await browser.newPage({ viewport: { width: gen, height: yuk }, deviceScaleFactor: 1200 / gen, locale: 'tr-TR' });
                try {
                    await page.route(/gstatic\.com\/firebasejs\//, (route) => route.abort());   // canlı veritabanına bağlanmasın
                    await page.goto(base + plan.sayfa, { waitUntil: 'load' });
                    await page.waitForTimeout(plan.once || 1500);
                    if (plan.kur) { await page.evaluate(plan.kur); await page.waitForTimeout(700); }
                    await page.screenshot({ path: file, type: 'jpeg', quality: KALITE });
                    done += 1;
                    console.log(`[goruntu] ${g.slug} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
                } catch (e) { failed.push(g.slug + ': ' + String(e.message).split('\n')[0]); }
                await page.close();
                continue;
            }
            const context = await browser.newContext({ viewport: { width: W, height: H + pay }, deviceScaleFactor: OLCEK, locale: 'tr-TR' });
            await seedGuest(context, lockKeys);
            await context.route(/gstatic\.com\/firebasejs\//, (route) => route.abort());
            if ((ADIMLAR[g.slug] || {}).kartli) {
                await context.addInitScript(() => {
                    for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
                        const f = C.prototype.getParameter;
                        C.prototype.getParameter = function (k) { return k === 0x9246 ? 'ekran karti' : f.call(this, k); };
                    }
                });
            }
            const page = await context.newPage();
            try {
                await page.goto(`${base}/?oyun=${g.slug}`, { waitUntil: 'load' });
                await page.waitForSelector('#game-area > *', { state: 'attached', timeout: 20000 });
                await page.waitForSelector('#game-area .game-loading', { state: 'detached', timeout: 30000 }).catch(() => {});
                const plan = ADIMLAR[g.slug] || VARSAYILAN;
                if (plan.tam) await page.addStyleTag({ content: `#game-area iframe { height: ${H}px !important; min-height: 0 !important; border-radius: 0 !important; }` });
                await page.waitForTimeout(plan.once || 2500);
                const kok = (await page.locator('#game-area iframe').count()) ? page.frameLocator('#game-area iframe').first() : page;
                if (plan.bekle) await kok.locator(plan.bekle).first().waitFor({ timeout: 60000 }).catch(() => {});
                let tiklandi = false;
                for (const sel of plan.tikla || []) {
                    const el = kok.locator(sel).first();
                    if (!(await el.count())) continue;
                    await el.click({ timeout: plan.sabir || 3000 }).then(() => { tiklandi = true; }).catch(() => {});
                    await page.waitForTimeout(plan.ara || 900);
                }
                if (plan.kur) { const f = page.frames().find((x) => x.url().includes('/games/' + g.slug + '/')) || page.mainFrame(); await f.evaluate(plan.kur); await page.waitForTimeout(700); }
                if (tiklandi) await page.waitForTimeout(plan.sonra || 2500);
                if (plan.tut) { await page.keyboard.down(plan.tut[0]); await page.waitForTimeout(plan.tut[1]); await page.keyboard.up(plan.tut[0]); await page.waitForTimeout(500); }
                // Geçici bildirimler (günlük giriş, hata şeridi) oyunun parçası değil: görüntüye girmesin
                await page.evaluate(() => { for (const id of ['meta-toast', 'app-toast']) { const t = document.getElementById(id); if (t) t.remove(); } });
                const box = await page.locator('#game-area').boundingBox();
                if (!box || box.width < W - 2 || box.height < H - 2) throw new Error('oyun alanı beklenen boyutta değil: ' + JSON.stringify(box));
                await page.screenshot({ path: file, type: 'jpeg', quality: KALITE, clip: { x: box.x, y: box.y, width: W, height: Math.min(H, Math.floor(box.height)) } });
                done += 1;
                console.log(`[goruntu] ${g.slug} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
            } catch (e) {
                failed.push(g.slug + ': ' + String(e.message).split('\n')[0]);
            } finally {
                await context.close();
            }
        }
        await browser.close();
        console.log(`[goruntu] çekilen ${done}, atlanan (zaten var) ${skipped}, hata ${failed.length}`);
        for (const f of failed) console.log('  HATA ' + f);
        if (failed.length) process.exitCode = 1;
    } finally {
        server.kill();
    }
}

main().catch((e) => { console.error('[goruntu] ' + e.message); process.exit(1); });
