/* Kelime Tahmin ve Harf Tahmin'in ortak çevrim içi temeli (js/multiplayer.js), tarayıcısız: node tests/tahmin-ag-motor.mjs
   Gerçek multiplayer.js + iki oyun modülü, iki "cihaz", bellek içi sahte veritabanı (tests/helpers/fake-rtdb.js). Canlı veritabanı yok.
   KOK=<klasör> başka bir sürümü sınar (eski kodda hangi denetimin düştüğünü görmek için).

   ODA (değişmedi): hostWord guestWord currentTurn turnNumber maxTurns hostGuesses guestGuesses hostRevealed guestRevealed hostGuessedWord
   guestGuessedWord state winner. İsteğe bağlı yeni: hostKural, guestKural (yalnız harf-tahmin, 2). İkisi de 2 ise yeni harf kuralı.
   OLAYLAR: GAME_START { …, yourWord, yeniKural, kalip (harf-tahmin: ünlünün yeri) } · GUESS_RESULT { guess, results, isaret, gizli, guesser } · LETTER_RESULT { letter, hit,
   positions, revealed, guesser } · YOUR_TURN / WAIT_TURN { turnNumber } · hepsinde { siraSende, sonHak, kalan: { sen, rakip } } ·
   GAME_OVER { winner, neden: 'buldu'|'ikisi'|'hak'|'ayrildi', hostWord, guestWord, … } · ERROR { code: WORD_NOT_LISTED | INVALID_GUESS | … }
   Olaylarda listesiz yabancı sözcük HİÇ bulunmaz, yerinde '•••••' vardır. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const KOK = process.env.KOK || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb.js');
const { sahteBanka } = require('./helpers/sahte-banka.js');
const { eski } = require('./helpers/eski-surum.js');

const zar = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const rast = zar(20261225), sec = (a) => a[Math.floor(rast() * a.length)];
const Mat = Object.create(Math, { random: { value: rast } });

// ---------------------------------------------------------------- sahte veritabanı ve cihazlar
const dbWin = {};
vm.runInNewContext(fakeFirebaseScript(), { window: dbWin, Date, Promise, JSON, Object, Array, String, setTimeout });
const db = dbWin.firebase.database(), rtdb = dbWin.__rtdb;
const tik = async (n = 14) => { for (let i = 0; i < n; i++) await Promise.resolve(); };

/** Oyunların kullandığı kadar DOM. yazilanlar: ekrana giren her HTML ve metin */
function kap(yazilanlar) {
    const oge = () => {
        const o = { dataset: {}, disabled: false, parca: {}, classList: { add() {}, remove() {}, toggle() {} }, remove() {}, querySelectorAll: () => [], querySelector: (s) => (o.parca[s] = o.parca[s] || oge()), appendChild(e) { o.son = e; } };
        for (const a of ['innerHTML', 'textContent']) { let v = ''; Object.defineProperty(o, a, { configurable: true, get: () => v, set(y) { v = String(y); yazilanlar.push(v); } }); }
        return o;
    };
    const c = oge(), ic = Object.getOwnPropertyDescriptor(c, 'innerHTML'), ilk = [oge(), oge()];
    let tuslar = [];
    Object.defineProperty(c, 'innerHTML', { get: ic.get, set(h) {
        ic.set(h); c.parca = {};
        tuslar = [...h.matchAll(/class="(kb-key[^"]*)" data-key="([^"]+)" ?(disabled)?/g)].map((m) => Object.assign(oge(), { dataset: { key: m[2] }, disabled: !!m[3] }));
    } });
    c.querySelector = (s) => (c.parca[s] = c.parca[s] || oge());
    c.querySelectorAll = (s) => (s === '.kb-key' ? tuslar : s === '.harf-progress' ? ilk : []);
    c.bas = (h) => { const t = tuslar.find((x) => x.dataset.key === h), olur = !!(t && !t.disabled && t.onclick); if (olur) t.onclick(); return olur; };
    c.ilerleme = ilk; c.oge = oge;
    return c;
}

/** Yeni Kelime Tahmin ekranı öğeleri tek tek kurar (innerHTML yok): onun istediği kadar DOM. Klavye ve resim yoktur, sözler toplanır */
function agac(yazilanlar) {
    const oge = () => {
        const sinif = new Set(), o = {
            dataset: {}, style: { setProperty() {} }, children: [], hidden: false, disabled: false, clientWidth: 0, clientHeight: 0, offsetWidth: 0,
            classList: { add: (...a) => a.forEach((x) => sinif.add(x)), remove: (...a) => a.forEach((x) => sinif.delete(x)), contains: (x) => sinif.has(x), toggle: (x, e) => { if (e === undefined ? !sinif.has(x) : e) sinif.add(x); else sinif.delete(x); } },
            append(...L) { L.forEach((x) => { if (typeof x === 'string') yazilanlar.push(x); else { x.ust = o; o.children.push(x); } }); }, prepend(x) { x.ust = o; o.children.unshift(x); },
            replaceChildren(...L) { o.children = []; o.append(...L); }, replaceWith(x) { x.ust = o.ust; o.ust.children[o.ust.children.indexOf(o)] = x; },
            remove() { if (o.ust) o.ust.children = o.ust.children.filter((x) => x !== o); }, setAttribute(a, v) { yazilanlar.push(String(v)); }, removeAttribute() {}, addEventListener() {}, removeEventListener() {}, focus() {},
            querySelector: () => oge(), querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
            get firstChild() { return o.children[0]; }, get lastChild() { return o.children.at(-1); },
        };
        for (const a of ['innerHTML', 'textContent']) { let v = ''; Object.defineProperty(o, a, { get: () => v, set(y) { v = String(y); yazilanlar.push(v); } }); }
        return o;
    };
    const c = oge();
    c.oge = oge;
    return c;
}
const YENI_EKRAN = yeniKaynakMi();
function yeniKaynakMi() { try { return fs.readFileSync(path.join(KOK, 'js/games/kelime-tahmin.js'), 'utf8').includes('KelimeTahminMotor'); } catch (e) { return false; } }

const DOSYA = { Multiplayer: 'js/multiplayer.js', KelimeTahmin: 'js/games/kelime-tahmin.js', HarfTahmin: 'js/games/harf-tahmin.js' };
const yeniKaynak = (p) => fs.readFileSync(path.join(KOK, p), 'utf8');
/** Harf Tahmin'in ekranı (js/games/harf-tahmin-sahne.js) ve klavyesi yerine: yazılanı, yanan harfleri ve klavyenin açıklığını tutar.
    Gerçek ekran tests/harf-tahmin.spec.js ve tests/tahmin-ag.spec.js'te */
function harfEkrani(c, g, pencere) {
    const motor = path.join(KOK, 'js/games/harf-tahmin-motor.js');
    if (!fs.existsSync(motor)) return;                                    // eski sürüm sınanıyor
    vm.runInContext(fs.readFileSync(motor, 'utf8'), g);
    const oge = () => Object.assign(c.kap.oge(), { setAttribute() {}, append() {}, focus() {} }), yaz = (...a) => c.yazilanlar.push(JSON.stringify(a));
    g.HarfTahminSahne = {
        AZ: () => true, h: (e, s, u, yazi) => { yaz(yazi); return oge(); }, resim: oge, ortak: () => '',
        kur(kap, A) {
            yaz(A); kap.yanan = { buyuk: A.kalip.map(() => null), kucuk: A.kalip.map(() => null) };
            return {
                klavye: Object.assign(oge(), { kap }), kok: oge(), kalan: yaz, sira: yaz, soz: yaz, poz() {}, el() {}, sonuc() {}, yoket() {}, later: (f, ms) => g.setTimeout(f, ms),
                yak(yan, harfler) { yaz(harfler); let yeni = 0; harfler.forEach((h, i) => { if (h && !kap.yanan[yan][i]) { kap.yanan[yan][i] = h; yeni++; } }); return yeni; },
            };
        },
    };
    const oteki = pencere.HarfKlavyesi;                                    // Kelime Tahmin'in taklit klavyesi aynı adı kullanır
    pencere.HarfKlavyesi = { kur(yer, ayar) {
        if (!yer.kap) return oteki.kur(yer, ayar);
        const { onHarf } = ayar;
        let kapali = false, kilit = '';
        yer.kap.bas = (h) => { const olur = !kapali && !kilit.includes(h); if (olur) onHarf(h, 'ekran'); return olur; };
        return { durumlar() {}, kilitle(k) { kilit = k; }, kapat(k) { kapali = k; }, yoket() {} };
    } };
}
/** genis: geniş sözcük listesi indi mi · banka: false → sözcük bankası hiç yok */
function cihaz(ad, kaynak = yeniKaynak, { genis = true, banka = true } = {}) {
    const c = { ad, olaylar: [], yazilanlar: [], saatler: [], hub: 0, kapi: null };
    const pencere = { addEventListener() {}, removeEventListener() {} };
    if (banka) sahteBanka({ window: pencere, genis });
    c.pencere = pencere;
    if (YENI_EKRAN && kaynak === yeniKaynak) {
        pencere.HarfIpucu = { ...require(path.join(KOK, 'js/harf-ipucu.js')), isle: (o, d) => { o.dataset.durum = d; }, anahtar() {} };
        pencere.KelimeTahminMotor = require(path.join(KOK, 'js/games/kelime-tahmin-motor.js'));
        pencere.HarfKlavyesi = { kur: () => ({ girDugme: c.kap.oge(), durumlar() {}, kilitle() {}, kapat() {}, girAcik() {}, yoket() {} }) };
        c.yeniEkran = true;
    }
    // Yavaş cihaz: c.kapi doluysa once() yanıtı o söz çözülünce gelir (değer istendiği anki değerdir)
    const sar = (ref) => ({ ...ref, child: (p) => sar(ref.child(p)), once: async (...a) => { const s = await ref.once(...a), v = s.val(); if (c.kapi) await c.kapi; return { ...s, val: () => v }; } });
    const g = {
        window: pencere, navigator: { onLine: true }, db: { ref: (y) => sar(db.ref(y)) }, firebase: dbWin.firebase, console, Promise, Date, Math: Mat, JSON, Object, Array, String, Set, Map, Number, parseInt, Error,
        setTimeout: (f, ms) => { c.saatler.push({ f, ms, no: c.saatler.length + 1 }); return c.saatler.length; },
        clearTimeout: (n) => { const s = c.saatler.find((x) => x.no === n); if (s) s.f = null; },
        AudioManager: { play() {} }, Particles: { celebrate() {} }, App: { showHub() { c.hub++; } }, Lobby: { show() {} }, GAME_CATALOG: [],
        document: { createElement: () => c.kap.oge() },
    };
    c.kap = kap(c.yazilanlar);
    vm.createContext(g);
    vm.runInContext(yeniKaynak('js/i18n.js') + ';this.TR=TR;', g);
    for (const [ad2, p] of Object.entries(DOSYA)) vm.runInContext(`${kaynak(p)};this.${ad2}=${ad2};`, g, { filename: p });
    harfEkrani(c, g, pencere);
    c.M = g.Multiplayer; c.g = g;
    /** ms sürelik saatler (iptal edilmemişse) çalar */
    c.saat = (ms) => { const L = c.saatler.filter((s) => s.f && s.ms === ms); L.forEach((s) => { const f = s.f; s.f = null; f(); }); return L.length; };
    return c;
}
const TUR = ['ERROR', 'WORD_ACCEPTED', 'GAME_START', 'GUESS_RESULT', 'LETTER_RESULT', 'YOUR_TURN', 'WAIT_TURN', 'GAME_OVER', 'OPPONENT_LEFT'];
const olay = (c, tur) => c.olaylar.filter((o) => o.tur === tur).map((o) => o.d);
const sonuncu = (c, tur) => olay(c, tur).at(-1);

/** Odayı kurar; kelimeler verilirse maç başlar. ekran: oyun modülü de kurulur */
async function mac(A, B, oyun, kA, kB, { harf = [...(kA || kB)].length, tur = 10, ekran = false } = {}) {
    let oda;
    for (const c of [A, B]) { c.olaylar = []; c.yazilanlar.length = 0; c.saatler.length = 0; await c.M.connect(); c.M.send('SET_NAME', { name: c.ad }); c.M.offAll(); }
    const dinle = (c) => TUR.forEach((t) => c.M.on(t, (d) => c.olaylar.push({ tur: t, d })));
    for (const c of [A, B]) {
        dinle(c);
        if (ekran) c.M.on('GAME_START', (d) => { c.M.offAll(); c.kap = (c.yeniEkran && oyun === 'kelime-tahmin' ? agac : kap)(c.yazilanlar); c.oyun = c.g[oyun === 'kelime-tahmin' ? 'KelimeTahmin' : 'HarfTahmin']; c.oyun.init(c.kap, d); dinle(c); });
    }
    A.M.on('LOBBY_CREATED', (d) => { oda = d.lobbyId; });
    await A.M.send('CREATE_LOBBY', { gameType: oyun, wordLength: harf, maxTurns: tur }); await tik();
    await B.M.send('JOIN_LOBBY', { lobbyId: oda }); await tik();
    if (kA) { await A.M.send('SET_WORD', { word: kA }); await tik(); }
    if (kB) { await B.M.send('SET_WORD', { word: kB }); await tik(); }
    return { oda, oku: () => rtdb.get('lobbies/' + oda), yaz: (y, v) => rtdb.set(`lobbies/${oda}/${y}`, v) };
}
const son = async (A, B, m) => { await A.M.send('LEAVE_LOBBY'); await B.M.send('LEAVE_LOBBY'); rtdb.set('lobbies/' + m.oda, null); await tik(); rtdb.writes.length = 0; };
const kelime = async (c, k) => { await c.M.send('GUESS_WORD', { guess: k }); await tik(); };
const harf = async (c, h) => { await c.M.send('GUESS_LETTER', { letter: h }); await tik(); };
const YANLIS_SOZ = ['AAAAA', 'ZXQWV', 'ĞĞĞĞĞ', 'YANLIZ'];

// ---------------------------------------------------------------- denetimler
const D = [];
const denet = (ad, f) => D.push([ad, f]);
const ikili = (ayar) => [cihaz('Ada', yeniKaynak, ayar), cihaz('Bora', yeniKaynak, ayar)];

for (const oyun of ['kelime-tahmin', 'harf-tahmin']) {
    denet(`süzgeç, ${oyun}: listede olmayan sözcük odaya yazılmaz, çocuk yeniden yazar`, async () => {
        const [A, B] = ikili(), m = await mac(A, B, oyun, null, 'KALEM');
        for (const w of [...YANLIS_SOZ, 'PERDE', '', 'x<b>y']) {
            await A.M.send('SET_WORD', { word: w }); await tik();
            assert.equal(m.oku().hostWord, undefined, 'odaya yazıldı: ' + w);
        }
        assert.equal(olay(A, 'ERROR').length, YANLIS_SOZ.length + 3);
        assert.equal(sonuncu(A, 'ERROR').code, 'WORD_NOT_LISTED');
        assert.equal(m.oku().state, 'WORD_SETUP');
        await A.M.send('SET_WORD', { word: 'kitap' }); await tik();
        assert.equal(m.oku().hostWord, 'KİTAP');
        assert.equal(m.oku().state, 'PLAYING');
        await son(A, B, m);
    });

    denet(`süzgeç, ${oyun}: banka hiç inmediyse hiçbir sözcük gitmez; geniş liste inmediyse yalnız bankadaki gider`, async () => {
        const A = cihaz('Ada', yeniKaynak, { banka: false }), B = cihaz('Bora', yeniKaynak, { genis: false }), m = await mac(A, B, oyun, 'KALEM', 'MELAK');
        assert.deepEqual([m.oku().hostWord, m.oku().guestWord], [undefined, undefined]);
        await B.M.send('SET_WORD', { word: 'KİTAP' }); await tik();
        assert.equal(m.oku().guestWord, 'KİTAP');
        await son(A, B, m);
    });

    denet(`süzgeç, ${oyun}: liste hâlâ iniyorken yazılan sözcük, inince kabul edilir`, async () => {
        const [A, B] = ikili({ genis: false }), m = await mac(A, B, oyun, null, 'KALEM');
        let indi; const eskiBanka = A.pencere.SozcukBankasi;
        eskiBanka.hazirla = () => new Promise((c) => { indi = c; });
        const soz = A.M.send('SET_WORD', { word: 'MELAK' }); await tik();
        assert.equal(olay(A, 'ERROR').length, 0);
        eskiBanka.gosterilebilir = (w) => w === 'MELAK'; indi(true);
        await soz; await tik();
        assert.equal(m.oku().hostWord, 'MELAK');
        await son(A, B, m);
    });

    denet(`süzgeç, ${oyun}: eski rakibin listesiz sözcüğü ne ekrana ne olaya girer; maç yine biter`, async () => {
        const [A, B] = ikili(), m = await mac(A, B, oyun, 'KALEM', null, { ekran: true, tur: 5 });
        m.yaz('guestWord', 'ZXQWV'); m.yaz('state', 'PLAYING'); await tik();
        assert.equal(olay(A, 'GAME_START').length, 1);
        if (oyun === 'kelime-tahmin') {
            await kelime(A, 'ZXAAA');      // gizli sözcük listede yok: denetim kalkar, yoksa bulunamazdı
            assert.equal(olay(A, 'ERROR').length, 0);
            assert.equal(sonuncu(A, 'GUESS_RESULT').gizli, '•••••');
            await kelime(B, 'KİTAP');
            for (let i = 0; i < 4; i++) { await kelime(A, 'KİTAP'); await kelime(B, 'KİTAP'); }
        } else {
            await harf(A, 'Z');
            assert.deepEqual([...sonuncu(A, 'LETTER_RESULT').revealed], ['•', null, null, null, null]);
            for (const h of 'ABCÇDEFGĞ') { if (m.oku().state !== 'PLAYING') break; await harf(A, h); await harf(B, 'JBCÇDFGĞH'['ABCÇDEFGĞ'.indexOf(h)]); }
        }
        assert.equal(m.oku().state, 'FINISHED');
        assert.equal(sonuncu(A, 'GAME_OVER').guestWord, '•••••');
        assert.equal(sonuncu(A, 'GAME_OVER').hostWord, 'KALEM');
        assert.ok(!A.yazilanlar.some((y) => /ZXQWV/.test(y)), 'ekrana yazıldı');
        assert.ok(!JSON.stringify(A.olaylar).includes('ZXQWV'), 'olayda var');
        await son(A, B, m);
    });

    denet(`ayrıldı saati, ${oyun}: çıkıp başka oyun açan çocuk atılmaz; bekleyen ana sayfaya döner`, async () => {
        for (const cikti of [true, false]) {
            const [A, B] = ikili(), m = await mac(A, B, oyun, 'KALEM', 'KİTAP', { ekran: true });
            await B.M.send('LEAVE_LOBBY'); await tik();
            assert.equal(olay(A, 'OPPONENT_LEFT').length, 1);
            if (cikti) A.oyun.destroy();
            A.saat(3000);
            assert.equal(A.hub, cikti ? 0 : 1);
            await son(A, B, m);
        }
    });

    denet(`başlangıç, ${oyun}: GAME_START iki tarafa kendi kelimesini verir`, async () => {
        const [A, B] = ikili(), m = await mac(A, B, oyun, 'KALEM', 'KİTAP');
        assert.deepEqual([A, B].map((c) => olay(c, 'GAME_START').map((d) => [d.yourWord, d.siraSende, d.kalan.sen, d.kalan.rakip])), [[['KALEM', true, 10, 10]], [['KİTAP', false, 10, 10]]]);
        assert.ok(![A, B].some((c, i) => JSON.stringify(olay(c, 'GAME_START')).includes(['KİTAP', 'KALEM'][i])), 'rakibin kelimesi başta verilmez');
        await son(A, B, m);
    });

    denet(`başlangıç, ${oyun}: yavaş cihazın geç gelen "maç başladı" yazısı oynanmış hamlenin sırasını geri almaz`, async () => {
        const [A, B] = ikili(), m = await mac(A, B, oyun, null, null, { harf: 5 });
        let ac; B.kapi = new Promise((c) => { ac = c; });
        m.yaz('hostWord', 'KALEM');                                      // Ada'nın yazısı önce ulaştı
        const bora = B.M.send('SET_WORD', { word: 'KİTAP' }); await tik();
        await A.M.send('SET_WORD', { word: 'KALEM' }); await tik();
        assert.equal(m.oku().state, 'PLAYING');
        await (oyun === 'kelime-tahmin' ? kelime(A, 'BALIK') : harf(A, 'Z'));
        assert.equal(m.oku().currentTurn, 'guest');
        ac(); B.kapi = null; await bora; await tik();
        assert.equal(m.oku().currentTurn, 'guest', 'sıra geri alındı');
        await son(A, B, m);
    });
}

denet('kopma, harf-tahmin: birlikte gelen iki doğru harfin ikisi de açılır (K · · A ·, 2/5)', async () => {
    const [A, B] = ikili(), m = await mac(A, B, 'harf-tahmin', 'KİTAP', 'KALEM', { ekran: true });
    await harf(A, 'Z');
    rtdb.set('lobbies/' + m.oda, { ...m.oku(), guestGuesses: [{ letter: 'K', hit: true, positions: [0] }, { letter: 'A', hit: true, positions: [3] }], guestRevealed: [0, 3] }); await tik();
    const L = olay(A, 'LETTER_RESULT').filter((d) => d.guesser === 'guest');
    assert.deepEqual(L.map((d) => [d.letter, d.revealed && [...d.revealed].map((h) => h || '·').join('')]), [['K', 'K····'], ['A', 'K··A·']]);
    assert.deepEqual([...A.kap.yanan.kucuk].map((h) => h || '·').join(' '), 'K · · A ·');      // kendi tabelasında yanan
    await son(A, B, m);
});

denet('kopma, kelime-tahmin: birlikte gelen iki tahminin ikisi de bildirilir', async () => {
    const [A, B] = ikili(), m = await mac(A, B, 'kelime-tahmin', 'KALEM', 'KİTAP', { ekran: true });
    rtdb.set('lobbies/' + m.oda, { ...m.oku(), guestGuesses: ['BALIK', 'ZXQWV'].map((guess) => ({ guess, results: [...guess].map((letter) => ({ letter, status: 'red' })) })) }); await tik();
    assert.deepEqual(olay(A, 'GUESS_RESULT').map((d) => d.guess), ['BALIK', '•••••'], 'listesiz tahmin noktalı gelir');
    if (A.yeniEkran) assert.ok(A.yazilanlar.includes('Bora 2. tahminini yaptı.')); else assert.match(A.kap.parca['.opponent-progress'].textContent, /2$/);
    // Odaya elle yazılmış aşırı uzun tahmin: en uzun kelime 8 harf, harfsiz kutu çıkmaz
    rtdb.set('lobbies/' + m.oda + '/guestGuesses/2', { guess: 'Z'.repeat(40) }); await tik();
    const uzun = sonuncu(A, 'GUESS_RESULT');
    assert.deepEqual([uzun.guess, uzun.results.length, uzun.results.every((r) => r.letter === '•')], ['••••••••', 8, true]);
    await son(A, B, m);
});

denet('kelime-tahmin: işareti alıcı hesaplar (KALEM / MELAK → başka başka yerinde başka başka); odadaki biçim eskisi', async () => {
    const [A, B] = ikili(), m = await mac(A, B, 'kelime-tahmin', 'BALIK', 'KALEM');
    await kelime(A, 'MELAK');
    for (const c of [A, B]) {
        const d = sonuncu(c, 'GUESS_RESULT');
        assert.deepEqual([[...d.isaret], d.gizli, d.guess, d.guesser], [['baska', 'baska', 'yerinde', 'baska', 'baska'], 'KALEM', 'MELAK', 'host']);
    }
    assert.deepEqual(m.oku().hostGuesses, [{ guess: 'MELAK', results: [['M', 'red'], ['E', 'red'], ['L', 'green'], ['A', 'red'], ['K', 'red']].map(([letter, status]) => ({ letter, status })) }]);
    await son(A, B, m);
});

denet('kelime-tahmin: listede olmayan tahmin hak yemez; liste inmediyse kabul edilir', async () => {
    let [A, B] = ikili(), m = await mac(A, B, 'kelime-tahmin', 'BALIK', 'KALEM', { ekran: true });
    for (const w of ['AAAAA', 'PERDE']) await kelime(A, w);
    assert.deepEqual(olay(A, 'ERROR').map((d) => d.code), ['INVALID_GUESS', 'INVALID_GUESS']);
    assert.deepEqual([m.oku().hostGuesses, m.oku().currentTurn], [undefined, 'host']);
    await kelime(A, 'KİTAP');
    assert.equal(m.oku().hostGuesses.length, 1);
    await son(A, B, m);
    [A, B] = ikili({ genis: false }); m = await mac(A, B, 'kelime-tahmin', 'BALIK', 'KALEM');
    await kelime(A, 'MELAK');
    assert.equal(m.oku().hostGuesses.length, 1);
    await son(A, B, m);
});

denet('kelime-tahmin: kurucu önce bulursa katılan son hakkını oynar (bilemez: kurucu; bilir: ikisi de)', async () => {
    for (const [tahmin, kazanan, neden] of [['BALIK', 'host', 'buldu'], ['KALEM', 'draw', 'ikisi']]) for (const tur of [10, 5]) {
        const [A, B] = ikili(), m = await mac(A, B, 'kelime-tahmin', 'KALEM', 'KİTAP', { tur });
        if (tur === 5) for (let i = 0; i < 4; i++) { await kelime(A, 'BALIK'); await kelime(B, 'BALIK'); }      // son turda da
        await kelime(A, 'KİTAP');
        assert.deepEqual([m.oku().state, m.oku().currentTurn, m.oku().hostGuessedWord], ['PLAYING', 'guest', true]);
        for (const c of [A, B]) assert.equal(olay(c, 'GAME_OVER').length, 0);
        assert.deepEqual([sonuncu(A, 'WAIT_TURN').sonHak, sonuncu(B, 'YOUR_TURN').sonHak], [true, true]);
        await kelime(B, tahmin);
        for (const c of [A, B]) assert.deepEqual(olay(c, 'GAME_OVER').map((d) => [d.winner, d.neden, d.hostWord, d.guestWord]), [[kazanan, neden, 'KALEM', 'KİTAP']]);
        await son(A, B, m);
    }
});

denet('kelime-tahmin: katılan önce bulursa maç biter; haklar biterse berabere', async () => {
    let [A, B] = ikili(), m = await mac(A, B, 'kelime-tahmin', 'KALEM', 'KİTAP');
    await kelime(A, 'BALIK'); await kelime(B, 'KALEM');
    assert.deepEqual([m.oku().state, m.oku().winner, sonuncu(A, 'GAME_OVER').neden], ['FINISHED', 'guest', 'buldu']);
    await son(A, B, m);
    [A, B] = ikili(); m = await mac(A, B, 'kelime-tahmin', 'KALEM', 'KİTAP', { tur: 5 });
    for (let i = 0; i < 5; i++) { await kelime(A, 'BALIK'); await kelime(B, 'BALIK'); }
    assert.deepEqual([m.oku().state, m.oku().winner, sonuncu(B, 'GAME_OVER').neden, sonuncu(B, 'GUESS_RESULT').kalan.sen], ['FINISHED', 'draw', 'hak', 0]);
    await son(A, B, m);
});

denet('kurucu bulduktan sonra katılan çıkarsa (ya da kopup dönmezse) kurucu kazanır, "ayrıldı" denmez', async () => {
    for (const oyun of ['kelime-tahmin', 'harf-tahmin']) for (const yol of ['cikti', 'koptu']) {
        const [A, B] = ikili(), m = await mac(A, B, oyun, 'KALEM', 'KİTAP');
        if (oyun === 'kelime-tahmin') await kelime(A, 'KİTAP'); else for (const h of 'KİTAP') await harf(A, h);
        assert.equal(m.oku().state, 'PLAYING');
        if (yol === 'cikti') { await B.M.send('LEAVE_LOBBY'); await tik(); } else { m.yaz('presence/guest', null); await tik(); A.saat(10000); }
        assert.deepEqual(olay(A, 'GAME_OVER').map((d) => [d.winner, d.neden]), [['host', 'ayrildi']], `${oyun} ${yol}`);
        assert.equal(olay(A, 'OPPONENT_LEFT').length, 0);
        A.saat(5000); await tik();
        assert.equal(m.oku(), null, 'oda silindi');
        await son(A, B, m);
    }
});

denet('harf-tahmin: hakkı yalnız yanlış harf yer; kurucu önce bitirirse katılan son sırasını oynar', async () => {
    for (const [harfler, kazanan, neden] of [['KZ', 'host', 'buldu'], ['KALEM', 'draw', 'ikisi']]) {
        const [A, B] = ikili(), m = await mac(A, B, 'harf-tahmin', 'KALEM', 'KİTAP', { tur: 5, ekran: true });
        assert.deepEqual([m.oku().hostKural, m.oku().guestKural, olay(A, 'GAME_START')[0].yeniKural], [2, 2, true]);
        assert.deepEqual(olay(A, 'GAME_START')[0].kalip, [false, true, false, true, false], 'ünlünün yeri: KİTAP');
        for (const h of 'KİTA') { await harf(A, h); assert.deepEqual([sonuncu(A, 'LETTER_RESULT').siraSende, sonuncu(A, 'LETTER_RESULT').kalan.sen], [true, 5]); }
        await harf(A, 'P');
        assert.deepEqual([m.oku().state, m.oku().currentTurn], ['PLAYING', 'guest']);
        assert.equal(sonuncu(B, 'YOUR_TURN').sonHak, true);
        for (const h of harfler) { assert.equal(m.oku().state, 'PLAYING'); await harf(B, h); }
        for (const c of [A, B]) assert.deepEqual(olay(c, 'GAME_OVER').map((d) => [d.winner, d.neden]), [[kazanan, neden]]);
        await son(A, B, m);
    }
});

denet('harf-tahmin: hakkı biten bekler, öteki oynar; ikisi de bitince çok harf açan kazanır', async () => {
    const [A, B] = ikili(), m = await mac(A, B, 'harf-tahmin', 'KALEM', 'KİTAP', { tur: 5, ekran: true });
    // Bora'nın hakkı önce biter (Ada'nın 4 yanlışına karşı 5): Ada doğru bildikçe sırayı tutar
    for (const h of 'ZÜÖŞ') { await harf(A, h); await harf(B, h); }
    await harf(A, 'K'); await harf(A, 'V');                               // Ada 5 yanlış, 1 açık: hakkı bitti
    assert.equal(m.oku().currentTurn, 'guest');
    await harf(B, 'K'); await harf(B, 'A');
    assert.equal(m.oku().state, 'PLAYING');
    await harf(B, 'V');
    assert.deepEqual([m.oku().state, m.oku().winner, sonuncu(A, 'GAME_OVER').neden, sonuncu(A, 'GAME_OVER').guestRevealed], ['FINISHED', 'guest', 'hak', 2]);
    await son(A, B, m);
    // Katılanın hakkı bitti, kurucununki duruyor: kurucunun yanlışı sırayı geçirmez, ekranı kilitlenmez
    const [C, E] = ikili(), n = await mac(C, E, 'harf-tahmin', 'KALEM', 'KİTAP', { tur: 5, ekran: true });
    await harf(C, 'Z');
    n.yaz('guestGuesses', [...'ZÜÖŞV'].map((letter) => ({ letter, hit: false }))); n.yaz('currentTurn', 'host'); await tik();
    assert.ok(C.kap.bas('Ü')); await tik();
    assert.equal(n.oku().currentTurn, 'host');
    assert.ok(C.kap.bas('Ö'), 'klavye açık kaldı');
    await son(C, E, n);
});

denet('harf-tahmin: ilk harfini son hakkında bulan, sayısıyla kazanır (3 harf, 5 tur)', async () => {
    const A = cihaz('Ada'), B = cihaz('Bora'), m = await mac(A, B, 'harf-tahmin', 'KAR', 'BAL', { tur: 5, ekran: true });
    m.yaz('guestKural', null); await tik();                              // eski kuralla: her harf hak yer
    for (const h of 'ZÜÖŞ') { await harf(A, h); await harf(B, h); }
    await harf(A, 'V'); await harf(B, 'K');
    assert.deepEqual([m.oku().state, m.oku().winner], ['FINISHED', 'guest']);
    for (const c of [A, B]) assert.equal(sonuncu(c, 'GAME_OVER').winner, 'guest');
    await son(A, B, m);
});

denet('Hızlı Oyun: kelime 5 harf 10 hak, harf 5 harf 15 hak (10 hakta sık harfleri söyleyen iki çocuğun maçlarının %80\'i tabela yanmadan bitiyordu)', async () => {
    for (const [oyun, hak, kural] of [['kelime-tahmin', 10, undefined], ['harf-tahmin', 15, 2]]) {
        const A = cihaz('Ada'); let oda;
        await A.M.connect(); A.M.on('LOBBY_CREATED', (d) => { oda = d.lobbyId; });
        await A.M.send('QUICK_PLAY', { gameType: oyun }); await tik();
        const o = rtdb.get('lobbies/' + oda);
        assert.deepEqual([o.wordLength, o.maxTurns, o.hostKural], [5, hak, kural], oyun);
        await A.M.send('LEAVE_LOBBY'); await tik();
    }
});

// ---------------------------------------------------------------- robotlar
const HARF = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'];
const havuz = (n) => { const w = {}; sahteBanka({ window: w }); return w.SozcukBankasi.BANKA.filter((k) => k.length === n); };
/** Sözcük bilen ya da rastgele harf söyleyen iki eşit robot. Sonuç bağımsız sayımla karşılaştırılır */
async function harfRobotlari(A, B, N, { uz, tur, bilen, yeni }) {
    const S = havuz(uz), T = { kur: 0, kat: 0, ber: 0, yanlis: 0, hic: 0, takildi: 0, ayri: 0 };
    for (let n = 0; n < N; n++) {
        const k = { host: sec(S), guest: sec(S) }, m = await mac(A, B, 'harf-tahmin', k.host, k.guest, { tur });
        const G = { host: new Set(), guest: new Set() };
        let d = m.oku(), z = 0;
        while (d.state === 'PLAYING' && z++ < 90) {
            const r = d.currentTurn, hedef = k[r === 'host' ? 'guest' : 'host'], de = G[r], kalanlar = HARF.filter((h) => !de.has(h));
            const aday = bilen ? S.filter((w) => [...w].every((h, i) => (de.has(hedef[i]) ? h === hedef[i] : !de.has(h)))) : [], iyi = aday.length ? [...new Set(sec(aday))].filter((h) => !de.has(h)) : [];
            const h = iyi.length ? sec(iyi) : sec(kalanlar);
            de.add(h);
            await (r === 'host' ? A : B).M.send('GUESS_LETTER', { letter: h }); await tik(8);
            d = m.oku();
        }
        if (d.state !== 'FINISHED') { T.takildi++; await son(A, B, m); continue; }
        const acik = { host: [...k.guest].filter((h) => G.host.has(h)).length, guest: [...k.host].filter((h) => G.guest.has(h)).length };
        const tam = { host: acik.host === uz, guest: acik.guest === uz };
        const dogru = tam.host && tam.guest ? 'draw' : tam.host ? 'host' : tam.guest ? 'guest' : acik.host > acik.guest ? 'host' : acik.guest > acik.host ? 'guest' : 'draw';
        if (d.winner !== dogru) T.yanlis++;
        if ([A, B].some((c) => { const L = olay(c, 'GAME_OVER'); return L.length !== 1 || L[0].winner !== dogru; })) T.ayri++;
        if (!G.guest.size) T.hic++;
        T[d.winner === 'host' ? 'kur' : d.winner === 'guest' ? 'kat' : 'ber']++;
        if (yeni !== undefined) assert.equal(olay(A, 'GAME_START')[0].yeniKural, yeni);
        await son(A, B, m);
    }
    return T;
}
async function kelimeRobotlari(A, B, N, { uz = 5, tur = 10 } = {}) {
    const S = havuz(uz), T = { kur: 0, kat: 0, ber: 0, takildi: 0, ayri: 0 };
    for (let n = 0; n < N; n++) {
        const k = { host: sec(S), guest: sec(S) }, m = await mac(A, B, 'kelime-tahmin', k.host, k.guest, { tur }), aday = { host: S, guest: S };
        let d = m.oku(), z = 0;
        while (d.state === 'PLAYING' && z++ < 60) {
            const r = d.currentTurn, hedef = k[r === 'host' ? 'guest' : 'host'], t = sec(aday[r]), iz = (w, g) => [...g].map((h, i) => +(w[i] === h)).join('');
            aday[r] = aday[r].filter((w) => w !== t && iz(w, t) === iz(hedef, t));
            await (r === 'host' ? A : B).M.send('GUESS_WORD', { guess: t }); await tik(8);
            d = m.oku();
        }
        if (d.state !== 'FINISHED') T.takildi++;
        const s = [A, B].map((c) => olay(c, 'GAME_OVER').map((x) => x.winner).join());
        if (s[0] !== s[1] || s[0] !== d.winner) T.ayri++;
        T[d.winner === 'host' ? 'kur' : d.winner === 'guest' ? 'kat' : 'ber']++;
        await son(A, B, m);
    }
    return T;
}
const oran = (T) => T.kur / (T.kur + T.kat), yaz = (T) => JSON.stringify({ ...T, kurucu: +(100 * oran(T)).toFixed(1) });
const bilgi = [];

denet('robotlar, harf-tahmin: 1200 maçta yanlış kazanan 0, katılan oynamadan biten 0, takılan 0, kurucu %45-55', async () => {
    const [A, B] = ikili(), hepsi = { kur: 0, kat: 0 };
    for (const [N, a] of [[600, { uz: 5, tur: 10, bilen: true, yeni: true }], [300, { uz: 3, tur: 5, bilen: false, yeni: true }], [300, { uz: 5, tur: 5, bilen: true, yeni: true }]]) {
        const T = await harfRobotlari(A, B, N, a);
        bilgi.push(`harf ${a.uz}/${a.tur} ${a.bilen ? 'sözcük bilen' : 'rastgele'}: ${yaz(T)}`);
        assert.deepEqual([T.yanlis, T.ayri, T.hic, T.takildi], [0, 0, 0, 0], yaz(T));
        hepsi.kur += T.kur; hepsi.kat += T.kat;
    }
    assert.ok(oran(hepsi) >= 0.45 && oran(hepsi) <= 0.55, `kurucu ${oran(hepsi)}`);
});
denet('robotlar, kelime-tahmin: 2000 maçta kurucu %45-55 (beraberlik dışında), takılan 0', async () => {
    const [A, B] = ikili(), T = await kelimeRobotlari(A, B, 2000);
    bilgi.push('kelime 5/10: ' + yaz(T));
    assert.deepEqual([T.takildi, T.ayri], [0, 0]);
    assert.ok(oran(T) >= 0.45 && oran(T) <= 0.55, `kurucu ${oran(T)}`);
});

// ---------------------------------------------------------------- yayındaki eski sürümle
const eskiVar = eski(DOSYA.Multiplayer) !== null;
if (!eskiVar) console.log('ATLANDI: eski sürüm git geçmişinde yok (ESKI=<klasör> verilebilir), uyum denetimleri koşmadı');
else for (const yon of ['kurucu yeni, katılan eski', 'kurucu eski, katılan yeni']) {
    const kur = () => { const y = yon.startsWith('kurucu yeni'); return [cihaz('Ada', y ? yeniKaynak : eski), cihaz('Bora', y ? eski : yeniKaynak)]; };
    denet(`eski sürüm (${yon}): iki oyunda da maç biter, iki taraf aynı sonucu görür`, async () => {
        let [A, B] = kur();
        const H = await harfRobotlari(A, B, 150, { uz: 5, tur: 10, bilen: true, ...(yon.startsWith('kurucu yeni') ? { yeni: false } : {}) });
        bilgi.push(`harf, ${yon}: ${yaz(H)}`);
        assert.equal(H.takildi, 0);
        const K = await kelimeRobotlari(A, B, 150);
        bilgi.push(`kelime, ${yon}: ${yaz(K)}`);
        assert.deepEqual([K.takildi, K.ayri], [0, 0]);
        assert.deepEqual([A, B].flatMap((c) => olay(c, 'ERROR')), []);
        // Ekranla: oyun modülleri de kurulu, tuşla oynanır
        [A, B] = kur();
        const m = await mac(A, B, 'harf-tahmin', 'KALEM', 'KİTAP', { ekran: true });
        for (const h of 'ZÜ') { assert.ok(A.kap.bas(h)); await tik(); assert.ok(B.kap.bas(h)); await tik(); }
        for (const h of 'KİTAP') { assert.ok(A.kap.bas(h), h); await tik(); }
        assert.deepEqual([m.oku().state, m.oku().winner], ['FINISHED', 'host'], 'eski kural: biten anda biter');
        for (const c of [A, B]) assert.equal(olay(c, 'GAME_OVER').length, 1);
        await son(A, B, m);
    });
}
if (eskiVar) denet('eski sürüm: yeni kurucu önce bulur, eski katılan son hakkını kendi ekranında oynar ve maç doğru biter', async () => {
    for (const [t, kazanan] of [['BALIK', 'host'], ['KALEM', 'draw']]) {
        const A = cihaz('Ada'), B = cihaz('Bora', eski), m = await mac(A, B, 'kelime-tahmin', 'KALEM', 'KİTAP', { ekran: true });
        await kelime(A, 'KİTAP');
        for (const h of t) assert.ok(B.kap.bas(h), 'eski ekranda klavye açık');
        B.kap.parca['#mp-guess-btn'].onclick(); await tik();
        for (const c of [A, B]) assert.equal(sonuncu(c, 'GAME_OVER').winner, kazanan);
        await son(A, B, m);
    }
});

// ---------------------------------------------------------------- koş
const basla = Date.now(), hata = [];
for (const [ad, f] of D) {
    try { await f(); if (process.env.DOK) console.log('  yeşil   ' + ad); } catch (e) { hata.push(ad); console.log(`  KIRMIZI ${ad}\n          ${String(e.message).split('\n').filter(Boolean).slice(0, 6).join(' | ').slice(0, 300)}`); }
    rtdb.set('lobbies', null); await tik();
}
bilgi.forEach((b) => console.log('  ' + b));
console.log(`tahmin-ag-motor: ${D.length} denetim, ${hata.length} hata, ${((Date.now() - basla) / 1000).toFixed(1)} sn`);
process.exit(hata.length ? 1 : 0);
