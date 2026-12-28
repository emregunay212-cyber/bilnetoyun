'use strict';
/* Lingo — Büyüyen Tırtıl: akış. İpucu → boğumlara harf → Gir: harfler tek tek açılır, tahmin yaprağa yazılır → bilince dut, anlam panosu (6 sn çizgi)
   → tırtıl bir boğum uzar. Dokuzuncu kelimeden sonra koza ve kelebek. Kural ve kayıt js/motor.js, resimler js/sahne.js.
   Yıldız ana sayfadaki karta window.parent.LingoKopru ile yazılır (js/games/lingo.js); jeton her 100 puanda bilnet_score_queue'ya. */
/* global LingoMotor, LingoSahne, HarfKlavyesi, HarfIpucu, SozcukBankasi */
(function () {
    const $ = (id) => document.getElementById(id), B = document.body, DURGUN = LingoSahne.DURGUN;
    const USED = 'lingo_used', STATS = 'lingo_stats', KILIT = 700, CIFT = 500, ANLAM_SN = 6;      // CIFT: art arda dokunan çocuğun sıradaki dokunuşu bu süre içinde gelir (ms)
    const TAKIM = [{ ad: 'Kaplanlar', tur: 'kaplan' }, { ad: 'Yunuslar', tur: 'yunus' }];
    const S = LingoSahne.kur({ zemin: $('zemin'), tuval: $('tuval') });
    let M = null, klavye = null, darMi = null;
    // yaz: harf bekler · ac: tahmin açılıyor · kutla · anlam: pano · koza · ozet
    let faz = 'bos', kutular = [], satirlar = [], yer = null, sure = 0, sureAcik = false, sesli = true, bosta = 0, panoSn = 0, bekletildi = 0, panoT = 0, dizT = -1e4, iletiSn = 0, acemi = false, sorulan = null;

    /* ---------- kayıt ---------- */
    const depo = window.storage;
    const oku = async (k, yoksa) => { try { const r = await depo.get(k); return r && r.value ? JSON.parse(r.value) : yoksa; } catch { return yoksa; } };
    const yazK = (k, v) => { try { depo.set(k, JSON.stringify(v)); } catch { /* kayıt kapalıysa oyun yine oynanır */ } };
    const BilnetBridge = {
        KUYRUK: 'bilnet_score_queue', sira: Promise.resolve(),
        submitScore(p) {
            this.sira = this.sira.then(async () => {
                const q = await oku(this.KUYRUK, []), L = Array.isArray(q) ? q : [];
                L.push({ ...p, ts: Date.now() });
                yazK(this.KUYRUK, L.slice(-50));
            });
        },
    };
    /** Kart yıldızı: ana sayfa yazdığını söylerse true (oyun tek başına açıldıysa köprü yoktur) */
    function yildizVer(n) {
        try { const k = window.parent !== window && window.parent.LingoKopru; return !!k && k.yildiz(n) === true; } catch { return false; }
    }

    /* ---------- ses ---------- */
    const ses = (f, d = 0.09, tur = 'triangle', g = 0, v = 0.1) => { if (sesli) EduKit.tone(f, d, tur, v, g); };
    const SES = {
        harf: () => ses(520 + 26 * (M.yazilan.length % 8), 0.06, 'sine', 0, 0.09), sil: () => ses(300, 0.06, 'sine', 0, 0.07), dolu: () => ses(190, 0.12, 'sine', 0, 0.09),
        ac: (d, i) => ses(d === 'yerinde' ? 660 + i * 40 : d === 'baska' ? 480 : 250, 0.12, 'triangle', 0, 0.09),
        bil: () => [523, 659, 784, 1047].forEach((f, i) => ses(f, 0.2, 'triangle', i * 0.1)), ye: () => [220, 180, 240].forEach((f, i) => ses(f, 0.06, 'square', i * 0.09, 0.04)),
        olmadi: () => [392, 349, 330].forEach((f, i) => ses(f, 0.2, 'sine', i * 0.14, 0.09)), uza: () => [330, 440, 587].forEach((f, i) => ses(f, 0.1, 'sine', i * 0.06)),
        koza: () => ses(262, 0.5, 'sine', 0, 0.07), kelebek: () => [523, 659, 784, 1047, 1319].forEach((f, i) => ses(f, 0.28, 'triangle', i * 0.12)),
    };
    for (const t of ['pointerdown', 'keydown', 'touchstart']) document.addEventListener(t, () => EduKit.audio.init(), { capture: true, passive: true });

    /* ---------- küçük araçlar ---------- */
    function el(tag, sinif, yazi) { const e = document.createElement(tag); if (sinif) e.className = sinif; if (yazi != null) e.textContent = yazi; return e; }
    function resim(src, sinif) { const r = el('img', sinif); r.alt = ''; r.draggable = false; r.src = src; return r; }
    const ikon = (ad, sinif) => resim(window.OyunGorsel.yol('ortak', ad), sinif), gorsel = (ad) => resim(window.OyunGorsel.yol('lingo', ad));
    let isler = [], yutma = { t: -1e4, ilk: 0, x: 0, y: 0 };
    /** Oyun saatiyle gecikme: sekme gizliyken durur, hizlandir() ile hemen biter */
    const sonra = (sn, f) => { isler.push({ t: sn, f }); };
    function hizlandir() { let n = 0; while (isler.length && n++ < 200) { const j = isler.sort((a, b) => a.t - b.t).shift(); j.f(true); } }
    function soz(parcalar, sinif) {
        const m = $('msg'); m.textContent = ''; m.className = sinif || '';
        (Array.isArray(parcalar) ? parcalar : [parcalar]).forEach((p) => { if (p) m.append(typeof p === 'string' ? el('span', '', p) : p); });
        iletiSn = 2.6; B.classList.toggle('iletide', !!m.textContent);
    }
    /** "✓ 2 harf yerinde": yaprak ve tuşlardaki işaretin aynısı, anlamı yanında yazar */
    function isaretli(durum, yazi) { const s = el('span', 'is'), o = el('i', 'ornek'); HarfIpucu.isle(o, durum); s.append(o, yazi); return s; }
    /** Düğme: parmak KALKINCA çalışır (başka parmak dururken de), klavye ve ekran okuyucunun tıklaması da geçer */
    function dugme(b, f) {
        let no = null;
        b.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button === 0) no = e.pointerId; });
        b.addEventListener('pointerup', (e) => {
            if (e.pointerId !== no) return;
            no = null; const r = b.getBoundingClientRect();
            if (e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8) { yut(e); b.blur(); f(e); }
        });
        b.addEventListener('pointercancel', () => { no = null; });
        b.addEventListener('click', (e) => { if (e.detail === 0) { b.blur(); f(e); } });
    }
    // Düğme parmak kalkınca iş gördü ve ekran değişti. Aynı parmağın click'i de, art arda dokunan çocuğun aynı yere gelen ikinci, üçüncü dokunuşu da altından çıkan tuşa
    // ya da düğmeye geçmez: yutulan her dokunuş süreyi baştan başlatır (en çok 2 sn; orada gerçekten yazmak isteyen beklemez)
    const yut = (e) => { const t = performance.now(); yutma = { t, ilk: t, x: e.clientX, y: e.clientY }; };
    document.addEventListener('pointerdown', (e) => {
        const t = performance.now();
        if (t - yutma.t < CIFT && t - yutma.ilk < 4 * CIFT && Math.hypot(e.clientX - yutma.x, e.clientY - yutma.y) < 40) { yutma.t = t; e.stopPropagation(); }
    }, true);
    document.addEventListener('click', (e) => { if (e.detail !== 0 && performance.now() - yutma.t < CIFT && !(e.target.closest && e.target.closest('label'))) { e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    const pencere = () => !$('ayar').hidden || !$('soru').hidden || !$('summary').hidden;

    /* ---------- yerleşim ---------- */
    function olc() {
        const w = innerWidth, h = innerHeight, yatik = w > h && h < 430;
        const enli = yatik && (w < 700 || (h < 250 && w < 780)), mini = enli || (!yatik && h < 470), sinif = { dik: !yatik && w < 1230, genis: !yatik && w >= 1230, yatay: yatik && !enli, mini, enli, basik: yatik && !enli && h < 300, dar: w < 380 };
        for (const [k, v] of Object.entries(sinif)) B.classList.toggle(k, v);
        if (sinif.dar !== darMi) { darMi = sinif.dar; klavyeKur(); } else klavye.olc();
        S.boyut(w, h);
        $('el').hidden = true;                                // tuşlar yer değiştirdi: el bir sonraki karede yeni yerinde çıkar
        if (!M) return;
        if (faz === 'ac' && !M.bitti) hizlandir();
        turCiz(false);
    }
    function klavyeKur() {
        if (klavye) klavye.yoket();
        klavye = HarfKlavyesi.kur($('kb'), { dil: 'tr', gir: 'Gir', girKabi: darMi ? $('girKabi') : null, ad: 'Harf klavyesi', onHarf: harfGeldi, onSil: silGeldi, onGir: gonder });
        if (M) klavyeCiz();
    }
    function klavyeCiz() {
        klavye.durumlar(HarfIpucu.klavye([{ tahmin: M.harfler.map((h, i) => (M.acik[i] ? h : ' ')).join(''), sonuc: M.harfler.map(() => 'yerinde') }, ...M.gecmis.filter((g) => g.h.length).map((g) => ({ tahmin: g.h.join(''), sonuc: g.s }))].map(bosluksuz)));
        klavye.kapat(!!M.bitti || faz === 'koza' || faz === 'ozet');
    }
    const bosluksuz = (x) => { const T = Array.from(x.tahmin), L = T.map((h, i) => [h, x.sonuc[i]]).filter((c) => c[0] !== ' '); return { tahmin: L.map((c) => c[0]).join(''), sonuc: L.map((c) => c[1]) }; };

    /** Boğumları, yaprakları ve yazıları baştan kurar (yeni kelime, ölçü değişimi). buyu: uzayarak gelir */
    function turCiz(buyu) {
        ustCiz(); ipucuCiz();                                 // önce yazılar: ipucu iki satıra kayarsa sahne küçülür
        const kap = $('board'), a = $('sahne').getBoundingClientRect(), n = M.boy;
        kap.dataset.alan = Math.round(a.top) + ' ' + Math.round(a.height);
        S.tur(M.kip === 'team' ? TAKIM[M.sira].tur : 'yesil');
        yer = S.yerles({ x: a.left, y: a.top, w: a.width, h: a.height }, n, buyu);
        kap.textContent = '';
        const govde = el('div', 'tirtil' + (yer.yer.d < 46 ? ' ufak' : '')); kutular = yer.bogum.map((b) => {
            const t = el('div', 'tile'), d = b.d;
            Object.assign(t.style, { left: b.x - a.left - d / 2 + 'px', top: b.y - a.top - d / 2 + 'px', width: d + 'px', height: d + 'px', fontSize: Math.max(16, d * 0.54) + 'px' });
            govde.append(t); return t;
        });
        kap.append(govde);
        satirlar = yer.satir.map((s) => {
            const r = el('div', 'row');
            Object.assign(r.style, { left: s.x - a.left + 'px', top: s.y - a.top + 'px', width: s.w + 'px', height: s.h + 'px', gap: '1px', paddingRight: s.q * 0.35 + 'px', '--q': s.q + 'px' });
            kap.append(r); return r;
        });
        kap.style.setProperty('--n', n);
        S.kutular(kutular);
        govdeCiz(); yapraklar(); klavyeCiz();
    }
    /** Biten kelimede harfin doğru yazılışı: HİKAYE yazılır, HİKÂYE görünür */
    const yazim = (i) => { const L = Array.from(M.kelime.s); return L.length === M.boy ? L[i] : M.harfler[i]; };
    /** Boğumların yazısı ve rengi: açık harf mor + tik, yazılan harf gövde renginde */
    function govdeCiz() {
        if (faz === 'ac') return;
        const acik = M.acik, yaz = M.yazilan, bos = M.bos, bitti = M.bitti;
        kutular.forEach((t, i) => {
            const k = bos.indexOf(i), h = bitti ? yazim(i) : acik[i] || (k >= 0 && yaz[k]) || '';
            t.textContent = h; t.className = 'tile' + (acik[i] ? ' lock' : h ? ' filled' : k === yaz.length && !bitti ? ' cursor' : '');
            HarfIpucu.isle(t, acik[i] ? 'yerinde' : null);
            S.bogum(i, acik[i] ? 'yerinde' : h ? 'dolu' : 'acik');
        });
        S.imlec(bitti ? -1 : (bos[yaz.length] === undefined ? -1 : bos[yaz.length]));
        B.classList.toggle('hazir', !bitti && bos.length === yaz.length);
    }
    function yapraklar(yeni) {
        const g = M.gecmis, R = satirlar.length, bas = Math.max(0, g.length - R), kal = Math.max(0, LingoMotor.HAK - g.length);
        satirlar.forEach((r, i) => {
            const t = g[bas + i], q = yer.satir[i].q; r.textContent = ''; r.removeAttribute('aria-label');
            S.yaprak(i, !!t, yeni && bas + i === g.length - 1);
            if (!t) return;
            if (!t.h.length) { r.append(ikon('saat')); r.setAttribute('aria-label', 'Süre doldu'); return; }
            t.h.forEach((h, j) => { const c = el('span', 'tile', h); Object.assign(c.style, { width: q + 'px', height: q + 'px', fontSize: Math.max(14, q * 0.62) + 'px' }); HarfIpucu.isle(c, t.s[j]); r.append(c); });
        });
        const hak = $('hak'); hak.hidden = R >= LingoMotor.HAK || M.calma; hak.textContent = String(kal); hak.setAttribute('aria-label', kal + ' hak kaldı');
    }

    /* ---------- üst şerit ---------- */
    let lvEl = [], scTur = '';
    function ustCiz(yeniDut) {
        const takim = M.kip === 'team', L = $('levels'), say = M.bolumSay;
        if (lvEl.length !== say) { L.textContent = ''; lvEl = Array.from({ length: say }, () => { const s = el('span', 'lv'); L.append(s); return s; }); }
        const s = M.sonuclar, bit = s.length;
        lvEl.forEach((e, i) => { const r = s[i] && !(yeniDut === false && i === bit - 1) ? (s[i].r ? 'ok' : 'no') : '', cur = i === M.bolum - 1 && !r; e.className = 'lv' + (r ? ' ' + r : '') + (cur ? ' cur' : ''); });
        L.setAttribute('aria-label', `Kelime ${M.bolum} / ${say}, ${s.filter((x) => x.r).length} dut toplandı`);
        B.classList.toggle('takim', takim);
        if (scTur !== M.kip) {
            scTur = M.kip; const sc = $('scores'); sc.textContent = '';
            const ek = (r, ad, sinif) => { const d = el('div', 'sc' + (sinif || '')); d.append(r, el('small', '', ad), el('b', '', '0')); sc.append(d); };
            if (takim) TAKIM.forEach((t) => ek(gorsel(`bas_${t.tur}_bekle`), t.ad)); else { ek(ikon('kupa'), 'Puan'); ek(ikon('yildiz'), 'En iyi', ' enIyi'); }
        }
        const sc = $('scores').children, deger = takim ? M.puan : [M.toplam, M.stats.best];
        deger.forEach((v, i) => { sc[i].querySelector('b').textContent = String(v); sc[i].classList.toggle('on', takim && i === M.sira && !M.bitti); sc[i].setAttribute('aria-label', (takim ? TAKIM[i].ad : ['Puan', 'En iyi'][i]) + ' ' + v); });
        document.querySelectorAll('.kipSec button').forEach((b) => { const on = b.dataset.mode === M.kip; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
        $('pesBtn').disabled = !!M.bitti; $('pesBtn').style.visibility = M.bitti ? 'hidden' : '';
    }
    function ipucuCiz() {
        $('konu').textContent = [M.kelime.konu, M.boy + ' harf'].filter(Boolean).join(' · ');
        $('ipucuYazi').textContent = M.kelime.ipucu;
        $('timer').hidden = !sureAcik; $('sureYazi').textContent = `Süre (${M.sure} sn)`;
    }
    const sureCiz = () => { const b = $('timerBar'); b.style.transform = `scaleX(${Math.max(0, sure / M.sure).toFixed(3)})`; b.classList.toggle('low', sure <= 5); };

    /* ---------- tur ---------- */
    function turBasla(buyu) {
        isler = []; faz = 'yaz'; bosta = 0; sure = M.sure;
        $('alt').classList.remove('panoda'); $('anlam').hidden = true;
        turCiz(buyu); sureCiz();
        const takim = M.kip === 'team';
        if (takim && !M.calma) soz(`Sıra: ${TAKIM[M.sira].ad}`); else if (M.calma) soz(`${TAKIM[M.sira].ad}: tek hakkınız var!`);
        else soz(M.gecmis.length ? 'Kaldığın yerden devam' : M.bolum === 1 ? 'Kelimeyi bul, tırtıl büyüsün' : `${M.boy} boğum oldun!`);
        if (buyu) { S.ifade('sevin', 0.9); S.basZipla(170); SES.uza(); }
    }

    function harfGeldi(h) {
        bosta = 0; $('el').hidden = true;
        if (faz === 'ac' && !M.bitti) hizlandir();
        if (faz !== 'yaz' || pencere()) return;
        const once = M.yazilan, r = M.harfYaz(h);
        if (!r) { SES.dolu(); return; }
        if (M.yazilan.length) acemi = false;                 // yalnız açık harfe basan daha yazmadı: el yine yardım eder
        if (r.atla !== undefined) S.zipla(r.atla, 150);
        yerlestir(once); SES.harf();
    }
    /** Boğumlara giren (ya da yeri değişen) harfler zıplar: KU___ dururken K, L yazan çocuğun iki harfi birden yerine oturur */
    function yerlestir(once) {
        govdeCiz();
        const bos = M.bos; M.yazilan.forEach((h, k) => { if (h !== once[k]) S.zipla(bos[k], 200); });
    }
    function silGeldi() {
        bosta = 0;
        if (faz === 'ac' && !M.bitti) hizlandir();
        if (faz !== 'yaz' || pencere()) return;
        if (M.sil() >= 0) { govdeCiz(); SES.sil(); }
    }
    function gonder() {
        bosta = 0; $('el').hidden = true;
        if (faz !== 'yaz' || pencere()) return;
        if (!M.basildi && !M.yazilan.length && M.gecmis.length) { S.zipla(M.bos[0], 130); return; }      // Gir'e çift basan "2 harf yerinde" sözünü yitirmesin: yalnız yazılacak boğum kıpırdar
        if (performance.now() - dizT < CIFT) { dizT = performance.now(); return; }      // "Kelimen bu mu?" görülmeden ikinci basış hak götürmesin
        const once = M.yazilan, r = M.tahmin();
        if (!r) return;
        if (r.tur === 'dizildi') { dizT = performance.now(); yerlestir(once); soz('Kelimen bu mu?'); SES.harf(); return; }
        if (r.tur === 'eksik') { soz(r.eksik === 1 ? 'Bir boğum boş kaldı' : `${r.eksik} boğum boş kaldı`, 'sars'); SES.dolu(); return; }
        if (r.tur === 'gecersiz') { soz(r.son ? 'Listemizde yok. Bir dahaki sayılır.' : 'Listemizde yok. Hak gitmedi.', 'sars'); S.ifade('dusun', 1.6); SES.dolu(); return; }
        acilis(r);
    }
    /** Harfler soldan sağa döner, işaretini gösterir; sonra yaprağa yazılır. Çocuk yazmaya başlarsa hemen biter (hizlandir) */
    function acilis(r) {
        faz = 'ac'; S.imlec(-1); B.classList.remove('hazir');
        const adim = DURGUN ? 0 : Math.min(0.13, 0.85 / r.yazilan.length);
        r.yazilan.forEach((i, k) => sonra(k * adim, (hemen) => {
            const isle = () => { if (kutular[i]) { kutular[i].textContent = r.h[i]; HarfIpucu.isle(kutular[i], r.s[i]); } };
            if (hemen || DURGUN) { S.bogum(i, r.s[i]); isle(); } else S.cevir(i, r.s[i], isle);
            if (!hemen) SES.ac(r.s[i], k);
        }));
        sonra(r.yazilan.length * adim + (r.dogru ? 0.22 : 0.85), () => acildi(r));
    }
    function acildi(r) {
        yapraklar(true);
        if (r.bitti) { bitis(r); return; }
        const harf = [], yok = !r.yerinde && !r.baska;
        if (r.tur === 'sure') harf.push('Süre doldu'); else if (r.tur !== 'pes') {
            if (yok) harf.push(isaretli('yok', 'Bu harfler yok'));
            if (r.yerinde) harf.push(isaretli('yerinde', `${r.yerinde} harf yerinde`));
            if (r.baska) harf.push(isaretli('baska', `${r.baska} harf başka yerde`));
        }
        faz = 'yaz'; sure = M.sure;
        if (r.calma) {
            S.tur(TAKIM[M.sira].tur); S.ifade('sevin', 1); S.basZipla(220);
            soz([`${TAKIM[M.sira].ad}: tek hakkınız var!`, r.acilan >= 0 && !B.classList.contains('mini') ? 'Bir harf hediye' : '']);
        } else {
            if (r.acilan >= 0 && (harf.length < 2 || B.classList.contains('genis'))) harf.push('Bir harf açıldı');      // dar satıra üç söz sığmaz; açılan boğum zaten zıplar
            soz(harf); S.ifade(yok ? 'hmm' : 'dusun', 1.8);
        }
        govdeCiz(); ustCiz(); klavyeCiz(); sureCiz();
        if (r.acilan >= 0) S.zipla(r.acilan, 280);
    }
    function sureDoldu() {
        const r = M.sureDoldu(); if (!r) return;
        faz = 'ac'; SES.olmadi(); acildi(r);
    }
    function pes() {
        if (faz === 'ac' && !M.bitti) hizlandir();
        if (faz !== 'yaz' || pencere()) return;
        const r = M.pes(); if (!r) return;
        faz = 'ac'; acildi(r);
    }

    function bitis(r) {
        faz = 'kutla'; klavyeCiz(); $('el').hidden = true;
        govdeCizBitti(r);
        const takim = M.kip === 'team', dut = lvEl[M.bolum - 1].getBoundingClientRect();
        if (r.bitti === 'ok') {
            ustCiz(false);
            soz(takim ? `${TAKIM[M.sira].ad} bildi! +${r.kazanc} puan` : `Bildin! +${r.kazanc} puan`);
            SES.bil(); S.ifade('ye', 1.2);
            kutular.forEach((_, i) => sonra(i * 0.05, (h) => { if (!h) S.zipla(i, 230); }));
            const x = dut.width ? dut.left + dut.width / 2 : innerWidth / 2, y = dut.width ? dut.top + dut.height / 2 : 0;
            S.dutUcur(x, y, 'dut', () => { S.ifade('cigne', 0.75); SES.ye(); S.sac(16); ustCiz(); sonra(0.75, () => { S.ifade('sevin', 2.5); S.basZipla(260); }); });
            sonra(DURGUN ? 0.5 : 1.25, panoAc);
        } else {
            ustCiz(); SES.olmadi(); S.ifade('sasir', 1.4);
            soz(r.tur === 'sure' ? 'Süre doldu, kelime buydu' : 'Kelime buydu');
            sonra(DURGUN ? 0.4 : 0.9, panoAc);
        }
        panoDoldur(r);
    }
    function govdeCizBitti(r) {
        const acik = M.acik;
        kutular.forEach((t, i) => {
            t.textContent = yazim(i); const d = r.bitti === 'ok' || acik[i] ? 'yerinde' : null; HarfIpucu.isle(t, d); t.className = t.className.replace(/ (lock|filled|cursor)/g, '') + (d ? ' lock' : ' filled');
            if (d || DURGUN) S.bogum(i, d || 'dolu'); else S.cevir(i, 'dolu', () => { /* harf zaten yazılı */ });
        });
    }

    /* ---------- anlam panosu: klavyenin yerinde; çizgi dolunca kendiliğinden geçer, dokunan bekletir ---------- */
    function panoDoldur(r) {
        const k = M.kelime;
        $('kelimeYazi').textContent = k.s; $('kazanc').textContent = r.bitti === 'ok' ? `+${r.kazanc} puan` : '';
        $('anlamYazi').textContent = k.anlam || ''; $('cumleYazi').textContent = k.cumle || '';
        $('nextYazi').textContent = !M.son ? 'Sonraki kelime' : M.kip === 'team' ? 'Sonucu gör' : 'Koza zamanı';
    }
    function panoAc() {
        faz = 'anlam'; panoSn = 0; bekletildi = 0; panoT = performance.now();
        $('alt').classList.add('panoda'); const p = $('anlam'); p.hidden = false; p.classList.remove('bekler');
        if (!DURGUN && p.animate) p.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
    const kilitli = () => performance.now() - panoT < KILIT;          // son harfi yazan parmak ya da ikinci Enter anlamı okutmadan geçmesin
    function ilerle() {
        if (faz !== 'anlam' || kilitli() || pencere()) return;
        if (M.son) { seriSonu(); return; }
        M.ileri(); turBasla(true);
    }
    document.addEventListener('pointerdown', (e) => {
        if (faz === 'koza') { if (performance.now() - panoT > KILIT) { yut(e); S.kozaGec(); } return; }
        if (faz !== 'anlam' || pencere() || kilitli() || (e.target.closest && e.target.closest('button'))) return;
        if (!bekletildi) { bekletildi = performance.now(); $('anlam').classList.add('bekler'); } else if (performance.now() - bekletildi > CIFT) { yut(e); ilerle(); } else bekletildi = performance.now();
    });

    /* ---------- seri sonu: koza → kelebek → özet ---------- */
    function seriSonu() {
        const o = M.ozet();
        $('anlam').hidden = true; panoT = performance.now();
        if (o.kip === 'team' || !LingoSahne.GORSEL.resim('koza')) { ozetAc(o); return; }
        faz = 'koza'; B.classList.add('kozada'); S.temizle();
        S.koza(o.bulunan, (ad) => { if (ad === 'koza_acik') SES.kelebek(); else SES.koza(); }, () => { B.classList.remove('kozada'); ozetAc(o); });
    }
    let kelebekT = null;
    function ozetAc(o) {
        faz = 'ozet'; panoT = performance.now(); M.ozetGoruldu(); B.classList.add('ozette');
        const p = $('summary'), k = el('div', 'kart'), sol = el('div', 'sol'), ekle = (...x) => sol.append(...x), dug = el('div', 'dugmeler'), yeni = el('button', 'ana'); p.textContent = ''; kelebekT = null;
        const bas = el('h2', '', o.kip === 'team' ? (o.puan[0] === o.puan[1] ? 'Berabere!' : `${TAKIM[o.puan[0] > o.puan[1] ? 0 : 1].ad} kazandı!`) : o.rekor ? 'Yeni rekor, kelebek oldun!' : 'Kelebek oldun!'); bas.id = 'ozetBas';
        if (o.kip === 'team') {
            const t = el('div', 'sumTeams');
            TAKIM.forEach((x, i) => { const w = o.puan[i] >= o.puan[1 - i], d = el('div', 'sumTeam' + (w ? ' win' : '')); d.append(gorsel(`bas_${x.tur}_${w ? 'sevin' : 'bekle'}`), el('small', '', x.ad), el('b', '', String(o.puan[i]))); t.append(d); });
            ekle(bas, t);
        } else {
            const c = el('canvas'); c.id = 'kelebekCv'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Kanadında ${o.bulunan} benek olan kelebek`); kelebekT = { c, n: o.bulunan };
            const sr = el('div', 'sonuc'), y = el('div', 'yildizlar'); y.setAttribute('role', 'img'); y.setAttribute('aria-label', o.yildiz + ' yıldız'); for (let i = 0; i < 3; i++) y.append(ikon('yildiz', i < o.yildiz ? 'var' : ''));
            const s = el('div', 'sumScore', String(o.toplam)); s.append(' ', el('small', '', 'puan')); sr.append(y, s); ekle(bas, c, sr);
        }
        const st = el('div', 'sumStats');
        [[`${o.bulunan} / ${o.bolum}`, 'kelime bulundu'], ...(o.kip === 'solo' ? [[o.best, 'en iyi']] : []), [o.episodes, 'seri bitti']].forEach(([v, ad]) => { const d = el('span', 'sumStat'); d.append(el('b', '', String(v)), ' ' + ad); st.append(d); });
        ekle(st);
        const bil = o.kelimeler.filter((x) => !x.r && x.k);
                yeni.type = 'button'; yeni.id = 'againBtn'; yeni.append(ikon('tekrar'), 'Yeni seri');
        dugme(yeni, () => { if (!kilitli()) yeniSeri(M.kip); }); dug.append(yeni); ekle(dug); k.append(sol);
        if (bil.length) {
            const d = el('div', 'yeniler'), u = el('ul', 'bilinmeyen'); k.classList.add('iki');
            bil.forEach((x) => { const li = el('li'); li.append(el('b', '', x.k.s), ' ', x.k.anlam || x.k.ipucu); u.append(li); });
            d.append(el('h3', '', 'Bir daha oku'), u); k.append(d);
        }
        p.append(k); p.hidden = false; S.bahce(o.episodes); yeni.focus({ preventScroll: true }); SES.bil();
    }
    function yeniSeri(kip) {
        $('summary').hidden = true; kelebekT = null; S.bahce(0); B.classList.remove('kozada', 'ozette'); S.temizle();
        M.yeniSeri(kip); turBasla(false);
    }

    /* ---------- mola, kip değişimi ---------- */
    function ayarAc() { if (faz === 'koza' || pencere()) return; $('ayar').hidden = false; $('devamBtn').focus({ preventScroll: true }); arka(true); }
    function ayarKapat() { $('ayar').hidden = true; arka(false); }
    const arka = (evet) => { $('oyun').inert = evet; };           // Tab tuşu arkadaki düğmelere geçmesin
    /** Oynanmış seri sormadan silinmez; biten seride silinecek bir şey yoktur */
    function kipIste(kip, bastan) {
        if (!bastan && kip === M.kip) return;
        if (faz === 'ac' && !M.bitti) hizlandir();
        $('ayar').hidden = true;
        if (M.oynandi && !M.seriBitti) {
            sorulan = kip;
            $('soruMetin').textContent = `${kip === 'team' ? '2 Takım' : 'Tek kişi'} oyunu en baştan başlar, bu serideki puan silinir.`;
            $('soru').hidden = false; arka(true); $('soruDevam').focus({ preventScroll: true });
        } else { arka(false); yeniSeri(kip); }
    }
    const soruKapat = () => { $('soru').hidden = true; sorulan = null; arka(false); };
    dugme($('ayarBtn'), ayarAc); dugme($('devamBtn'), ayarKapat); dugme($('bastanBtn'), () => kipIste(M.kip, true));
    dugme($('soruDevam'), soruKapat); dugme($('soruBastan'), () => { const k = sorulan; soruKapat(); yeniSeri(k); });
    dugme($('pesBtn'), pes); dugme($('nextBtn'), ilerle);
    document.querySelectorAll('.kipSec button').forEach((b) => dugme(b, () => { if (faz !== 'koza') kipIste(b.dataset.mode); }));
    $('timerChk').addEventListener('change', (e) => { sureAcik = e.target.checked; M.ayar('sure', sureAcik); sure = M.sure; ipucuCiz(); olc(); sureCiz(); });
    $('sesChk').addEventListener('change', (e) => { sesli = e.target.checked; M.ayar('sessiz', !sesli); if (sesli) SES.harf(); });

    document.addEventListener('keydown', (e) => {
        bosta = 0; yutma.t = -1e4;                            // araya tuş girdiyse çift dokunuş değildir
        if (e.key === 'Escape') { if (!$('soru').hidden) soruKapat(); else if (!$('ayar').hidden) ayarKapat(); return; }
        if (e.ctrlKey || e.altKey || e.metaKey || (e.key !== 'Enter' && e.key !== ' ')) return;
        if (faz === 'koza') { e.preventDefault(); if (!e.repeat && !kilitli()) S.kozaGec(); return; }
        if (faz === 'ozet' && kilitli()) { e.preventDefault(); return; }
        if (pencere()) return;
        if (e.key === ' ' || M.bitti) e.preventDefault();                   // boşluk odaktaki düğmeye tık olmasın
        if (e.key === 'Enter' && !e.repeat) ilerle();
    });

    /* ---------- döngü: süre, gecikmeler, çizgi ve sahne aynı saatten; sekme gizliyken hepsi durur ---------- */
    let son = 0, agir = 0;
    function dongu(t) {
        requestAnimationFrame(dongu);
        const ham = t - son;                                  // art arda ağır kare: tuval inceliği iner, tırtıl eski tablette de takılmaz
        if (ham > 0 && ham < 400) { agir += ((ham > 45 ? 1 : 0) - agir) * 0.04; if (agir > 0.75) { agir = 0; S.hafifle(); } }
        const dt = Math.min(0.25, Math.max(0, (t - son) / 1000)); son = t;
        if (!M || document.hidden) return;
        const durdu = pencere();
        if (!durdu) {
            for (const j of isler.slice()) { j.t -= dt; if (j.t <= 0 && isler.includes(j)) { isler = isler.filter((x) => x !== j); j.f(false); } }
            if (faz === 'yaz') {
                bosta += dt;
                if (sureAcik) { sure -= dt; sureCiz(); if (sure <= 0) sureDoldu(); }
                elGoster();
            }
            if (faz === 'anlam' && !bekletildi) { panoSn += dt; $('cizgi').style.transform = `scaleX(${Math.min(1, panoSn / ANLAM_SN).toFixed(3)})`; if (panoSn >= ANLAM_SN) ilerle(); }
        }
        if (iletiSn > 0 && (iletiSn -= dt) <= 0) B.classList.remove('iletide');
        if (faz !== 'ozet' || $('summary').hidden === false) S.ciz(dt);
        if (kelebekT) S.kelebekKart(kelebekT.c, kelebekT.n, t / 1000);
    }
    /** İlk harfini yazana dek 4 sn duran acemiye el DOĞRU harfin tuşunu gösterir (öğretme turu); harfleri dizip bekleyene Gir tuşunu */
    function elGoster() {
        const e = $('el'), hepsi = M.bos.length === M.yazilan.length, goster = (hepsi && bosta > 3) || (acemi && bosta > 4 && !M.yazilan.length && !M.gecmis.length);
        if (goster === !e.hidden) return;
        e.hidden = !goster; if (!goster) return;
        const h = document.querySelector(hepsi ? '[data-harf="Gir"]' : `#kb [data-harf="${M.harfler[M.bos[0]]}"]`), r = h && h.getBoundingClientRect(); if (!r) { e.hidden = true; return; }
        // Parmak ucu harfin sağında durur: gösterilen harfin üstünü örtmez. Kenarda el ekrandan biraz taşar, uç tuştan ayrılmaz
        e.style.left = Math.min(innerWidth - 22, r.left + r.width * 0.75 - 5) + 'px'; e.style.top = Math.min(innerHeight - 42, r.top + r.height * 0.52) + 'px';
    }
    document.addEventListener('pointerdown', () => { bosta = 0; }, { capture: true, passive: true });

    /* ---------- açılış ---------- */
    // İnmeyen küçük resim kırık simge göstermesin; mola düğmesinde iki çizgi yazıyla kalır
    const resimsiz = (e) => { if (e.tagName === 'IMG' && e.parentElement) { e.hidden = true; e.parentElement.classList.add('resimsiz'); } };
    addEventListener('error', (e) => { if (e.target instanceof Element) resimsiz(e.target); }, true);
    document.querySelectorAll('img').forEach((e) => { if (e.complete && e.getAttribute('src') && !e.naturalWidth) resimsiz(e); });
    let olcZaman = 0;
    // Yazı tipi geç iner ya da ipucu satır değiştirirse sahne kayar: harfler (HTML) boğumlardan (tuval) ayrılmasın
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => { cancelAnimationFrame(olcZaman); olcZaman = requestAnimationFrame(() => { const a = $('sahne').getBoundingClientRect(); if (M && $('board').dataset.alan !== Math.round(a.top) + ' ' + Math.round(a.height)) olc(); }); }).observe($('sahne'));
    addEventListener('resize', () => { cancelAnimationFrame(olcZaman); olcZaman = requestAnimationFrame(olc); });
    (async () => {
        if (typeof SozcukBankasi === 'undefined' || !SozcukBankasi.liste({ dil: 'tr', harf: 2 }).length) { soz('Kelimeler gelmedi. Sayfayı yenile.'); return; }
        const used = await oku(USED, {}), st = await oku(STATS, null);
        acemi = !st && Object.values(used || {}).flatMap((v) => (Array.isArray(v) ? v : [])).length <= 1;      // hiç oynamamış; yalnız açıp kapatan da sayılır
        M = LingoMotor.kur({ banka: SozcukBankasi, degerlendir: HarfIpucu.degerlendir, kullanilan: used, stats: st || {},
            yaz: { used: (v) => yazK(USED, v), stats: (v) => yazK(STATS, v), jeton: (p) => BilnetBridge.submitScore({ gameId: 'lingo', score: p, tier: 1, stats: {} }), yildiz: (n) => yildizVer(n) } });
        SozcukBankasi.hazirla().catch(() => { /* geniş liste yoksa her tahmin kabul edilir */ });
        M.eskiKayit(yildizVer);
        sureAcik = M.ayar('sure'); sesli = !M.ayar('sessiz'); $('timerChk').checked = sureAcik; $('sesChk').checked = sesli;
        HarfIpucu.anahtar($('anahtar'));
        const nasil = M.basla();
        if (M.oynandi) acemi = false;
        olc();
        if (nasil === 'ozet') { faz = 'anlam'; turCiz(false); ozetAc(M.ozet()); } else turBasla(false);
        requestAnimationFrame(dongu);
    })();
}());
