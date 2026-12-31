/* On Parmak — çekirdek testler: Türkçe Q dizilimi ve karakterOf (Node vm), ölçüm, içerik kuralları, ekran (klavye + eller), oyun akışı, mini oyun kabuğu.
   Mini oyunlar: on-parmak-oyun-1/-2.spec.js · her boyda sığma: on-parmak-yerlesim.spec.js. Çalıştırma: npm run test:on-parmak */
'use strict';
/* global GameEngine, Progress */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { opBolumSec, loadOyunOrtak, ROOT, loadIcerik, OP_SLUG, opTest, opTestBilinmez, OP_ICERIK, OP_BOLUMLER, OP_N, opNo, OP_ILK_SATIR, OP_ILK_VIRGUL, OP_SON, opOyun, opPicker, opOverlayAcik, opAc, opYaz, opCokYaz, test, expect } = require('./helpers/on-parmak');

function loadDizilim() {
    const window = {};
    const rel = 'js/games/klavye-dizilim.js';
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    return window.KlavyeDizilim;
}
const D = loadDizilim();

// Fiziksel basış taklidi (gerçek KeyboardEvent'in kullanılan yüzü): getModifierState('CapsLock')
const ev = (key, code, { shift = false, caps = false } = {}) => ({
    key, code, shiftKey: shift, getModifierState: (m) => m === 'CapsLock' && caps,
});

test.describe('KlavyeDizilim — veri (tarayıcısız)', () => {
    test('4 satır, tuş sırası ve karakterler Türkçe Q ile birebir', () => {
        const SATIR = [
            // Satır 0: Backquote … Equal
            [['Backquote', '"', 'é'], ['Digit1', '1', '!'], ['Digit2', '2', "'"], ['Digit3', '3', '^'], ['Digit4', '4', '+'],
                ['Digit5', '5', '%'], ['Digit6', '6', '&'], ['Digit7', '7', '/'], ['Digit8', '8', '('], ['Digit9', '9', ')'],
                ['Digit0', '0', '='], ['Minus', '*', '?'], ['Equal', '-', '_']],
            // Satır 1
            [['KeyQ', 'q', 'Q'], ['KeyW', 'w', 'W'], ['KeyE', 'e', 'E'], ['KeyR', 'r', 'R'], ['KeyT', 't', 'T'], ['KeyY', 'y', 'Y'],
                ['KeyU', 'u', 'U'], ['KeyI', 'ı', 'I'], ['KeyO', 'o', 'O'], ['KeyP', 'p', 'P'], ['BracketLeft', 'ğ', 'Ğ'],
                ['BracketRight', 'ü', 'Ü']],
            // Satır 2
            [['KeyA', 'a', 'A'], ['KeyS', 's', 'S'], ['KeyD', 'd', 'D'], ['KeyF', 'f', 'F'], ['KeyG', 'g', 'G'], ['KeyH', 'h', 'H'],
                ['KeyJ', 'j', 'J'], ['KeyK', 'k', 'K'], ['KeyL', 'l', 'L'], ['Semicolon', 'ş', 'Ş'], ['Quote', 'i', 'İ'],
                ['Backslash', ',', ';']],
            // Satır 3: pasif `< >` Z'nin solunda
            [['IntlBackslash', '<', '>'], ['KeyZ', 'z', 'Z'], ['KeyX', 'x', 'X'], ['KeyC', 'c', 'C'], ['KeyV', 'v', 'V'],
                ['KeyB', 'b', 'B'], ['KeyN', 'n', 'N'], ['KeyM', 'm', 'M'], ['Comma', 'ö', 'Ö'], ['Period', 'ç', 'Ç'],
                ['Slash', '.', ':']],
        ];
        expect(D.SATIRLAR.map((satir) => satir.map((t) => [t.code, t.alt, t.ust]))).toEqual(SATIR);
        // Pasif yalnız IntlBackslash
        const pasif = D.SATIRLAR.flat().filter((t) => t.pasif).map((t) => t.code);
        expect(pasif).toEqual(['IntlBackslash']);
        // Boşluk ve iki Shift
        expect(D.BOSLUK).toMatchObject({ code: 'Space', alt: ' ', ust: ' ', parmak: 'basparmak' });
        expect(Object.keys(D.SHIFT)).toEqual(['ShiftLeft', 'ShiftRight']);
        expect(D.SHIFT.ShiftLeft.parmak).toBe('sol-serce');
        expect(D.SHIFT.ShiftRight.parmak).toBe('sag-serce');
    });

    test('her karakter tek tuşta; harf tuşunda büyük/küçük Türkçe kuralıyla (I↔ı, İ↔i)', () => {
        const tuslar = [...D.SATIRLAR.flat(), D.BOSLUK];
        const hepsi = tuslar.flatMap((t) => (t.alt === t.ust ? [t.alt] : [t.alt, t.ust]));
        expect(new Set(hepsi).size, 'aynı karakter iki tuşta').toBe(hepsi.length);
        // Harf tuşu = alt !== ust && alt.toLocaleUpperCase('tr-TR') === ust: 29 Türkçe harf + Q W X = 32
        const harfler = tuslar.filter((t) => t.alt !== t.ust && t.alt.toLocaleUpperCase('tr-TR') === t.ust);
        expect(harfler).toHaveLength(32);
        expect(D.tusOf('ı')).toEqual({ code: 'KeyI', shift: false });
        expect(D.tusOf('I')).toEqual({ code: 'KeyI', shift: true });
        expect(D.tusOf('i')).toEqual({ code: 'Quote', shift: false });
        expect(D.tusOf('İ')).toEqual({ code: 'Quote', shift: true });
    });

    test('parmak haritası spec §5.1 ile aynı; her parmak adı geçerli', () => {
        // Spec §5.1 tablosu (Shift'siz karakterler; `"` sol serçe, `i` ve `,` `.` sağ serçe)
        const HARITA = {
            'sol-serce': '"1qaz', 'sol-yuzuk': '2wsx', 'sol-orta': '3edc', 'sol-isaret': '45rtfgvb',
            'sag-isaret': '67yuhjnm', 'sag-orta': '8ıkö', 'sag-yuzuk': '9olç', 'sag-serce': '0*-pğüşi,.',
            basparmak: ' ',
        };
        const beklenen = Object.fromEntries(Object.entries(HARITA).flatMap(([parmak, chars]) => [...chars].map((c) => [c, parmak])));
        // Aynı küme: pasif hariç her tuşun Shift'siz karakteri + Boşluk
        const dizilim = Object.fromEntries([...D.SATIRLAR.flat().filter((t) => !t.pasif), D.BOSLUK].map((t) => [t.alt, t.parmak]));
        expect(dizilim).toEqual(beklenen);
        // Shift'li karakter tuşunun parmağıyla aynı parmakta basılır (Shift ayrı: parmaklarOf'un ilk elemanı)
        for (const t of D.SATIRLAR.flat().filter((x) => !x.pasif)) {
            expect(D.parmaklarOf(t.alt).slice(-1), t.alt).toEqual([t.parmak]);
            expect(D.parmaklarOf(t.ust).slice(-1), t.ust).toEqual([t.parmak]);
        }
        D.SATIRLAR.flat().forEach((t) => expect(D.PARMAKLAR, t.code).toContain(t.parmak));
        expect(D.PARMAKLAR).toEqual(['sol-serce', 'sol-yuzuk', 'sol-orta', 'sol-isaret', 'sag-isaret', 'sag-orta', 'sag-yuzuk', 'sag-serce', 'basparmak']);
    });
});

test.describe('KlavyeDizilim — tusOf / parmaklarOf / shiftTusuOf / elOf / yazilabilir (tarayıcısız)', () => {
    // [karakter, tusOf, parmaklarOf, shiftTusuOf, elOf]
    const TABLO = [
        ['ı', { code: 'KeyI', shift: false }, ['sag-orta'], null, 'sag'],
        ['i', { code: 'Quote', shift: false }, ['sag-serce'], null, 'sag'],
        ['İ', { code: 'Quote', shift: true }, ['sol-serce', 'sag-serce'], 'ShiftLeft', 'sag'],
        ['I', { code: 'KeyI', shift: true }, ['sol-serce', 'sag-orta'], 'ShiftLeft', 'sag'],
        ['ş', { code: 'Semicolon', shift: false }, ['sag-serce'], null, 'sag'],
        ['?', { code: 'Minus', shift: true }, ['sol-serce', 'sag-serce'], 'ShiftLeft', 'sag'],
        ['"', { code: 'Backquote', shift: false }, ['sol-serce'], null, 'sol'],
        ['^', { code: 'Digit3', shift: true }, ['sag-serce', 'sol-orta'], 'ShiftRight', 'sol'],
        ['F', { code: 'KeyF', shift: true }, ['sag-serce', 'sol-isaret'], 'ShiftRight', 'sol'],
        ['f', { code: 'KeyF', shift: false }, ['sol-isaret'], null, 'sol'],
        [' ', { code: 'Space', shift: false }, ['basparmak'], null, null],
    ];
    for (const [ch, tus, parmaklar, shiftTusu, el] of TABLO) {
        test(`örnek «${ch === ' ' ? 'Boşluk' : ch}»`, () => {
            expect(D.tusOf(ch)).toEqual(tus);
            expect(D.parmaklarOf(ch)).toEqual(parmaklar);
            expect(D.shiftTusuOf(ch)).toBe(shiftTusu);
            expect(D.elOf(ch)).toBe(el);
            expect(D.yazilabilir(ch)).toBe(true);
        });
    }

    test('Shift gereken karakterde karşı elin Shift tuşu: sol el → ShiftRight, sağ el → ShiftLeft (tüm dizilim)', () => {
        for (const t of D.SATIRLAR.flat().filter((x) => !x.pasif && x.alt !== x.ust)) {
            const el = t.parmak.startsWith('sol-') ? 'sol' : 'sag';
            expect(D.shiftTusuOf(t.ust), t.ust).toBe(el === 'sol' ? 'ShiftRight' : 'ShiftLeft');
            expect(D.shiftTusuOf(t.alt), t.alt).toBeNull();
            expect(D.elOf(t.alt), t.alt).toBe(el);
            expect(D.elOf(t.ust), t.ust).toBe(el);
        }
    });

    test('pasif `< >` yazılabilir değil; bilinmeyen karakter null / boş / false', () => {
        expect(D.tusOf('<')).toEqual({ code: 'IntlBackslash', shift: false });
        expect(D.tusOf('>')).toEqual({ code: 'IntlBackslash', shift: true });
        expect(D.yazilabilir('<')).toBe(false);
        expect(D.yazilabilir('>')).toBe(false);
        for (const ch of ['@', '€', 'ñ', 'wx', '', 'constructor', undefined, null, 5]) {
            expect(D.yazilabilir(ch), String(ch)).toBe(false);
            expect(D.tusOf(ch), String(ch)).toBeNull();
            expect(D.parmaklarOf(ch), String(ch)).toEqual([]);
            expect(D.shiftTusuOf(ch), String(ch)).toBeNull();
            expect(D.elOf(ch), String(ch)).toBeNull();
        }
        // Pasif dışında dizilimdeki her karakter yazılabilir
        const yazilabilirler = [...D.SATIRLAR.flat().filter((t) => !t.pasif), D.BOSLUK].flatMap((t) => [t.alt, t.ust]);
        yazilabilirler.forEach((ch) => expect(D.yazilabilir(ch), ch).toBe(true));
    });
});

test.describe('KlavyeDizilim.karakterOf — fiziksel tuş = konum (tarayıcısız)', () => {
    test('TR Q dizilimi', () => {
        expect(D.karakterOf(ev('ı', 'KeyI'))).toBe('ı');
        expect(D.karakterOf(ev('I', 'KeyI', { shift: true }))).toBe('I');
        expect(D.karakterOf(ev('i', 'Quote'))).toBe('i');
        expect(D.karakterOf(ev('İ', 'Quote', { shift: true }))).toBe('İ');
        expect(D.karakterOf(ev('ş', 'Semicolon'))).toBe('ş');
        expect(D.karakterOf(ev('?', 'Minus', { shift: true }))).toBe('?');
        expect(D.karakterOf(ev('!', 'Digit1', { shift: true }))).toBe('!');
        expect(D.karakterOf(ev('a', 'KeyA'))).toBe('a');
        expect(D.karakterOf(ev('A', 'KeyA', { shift: true }))).toBe('A');
        expect(D.karakterOf(ev(' ', 'Space'))).toBe(' ');
    });

    test('İngilizce dizilim (TR kapaklı klavye): karakter e.key\'den değil konumdan gelir', () => {
        expect(D.karakterOf(ev('i', 'KeyI'))).toBe('ı');
        expect(D.karakterOf(ev('I', 'KeyI', { shift: true }))).toBe('I');
        expect(D.karakterOf(ev("'", 'Quote'))).toBe('i');
        expect(D.karakterOf(ev('"', 'Quote', { shift: true }))).toBe('İ');
        expect(D.karakterOf(ev(',', 'Comma'))).toBe('ö');
        expect(D.karakterOf(ev('<', 'Comma', { shift: true }))).toBe('Ö');
        expect(D.karakterOf(ev(';', 'Semicolon'))).toBe('ş');
        expect(D.karakterOf(ev(':', 'Semicolon', { shift: true }))).toBe('Ş');
        expect(D.karakterOf(ev('[', 'BracketLeft'))).toBe('ğ');
        expect(D.karakterOf(ev(']', 'BracketRight'))).toBe('ü');
        expect(D.karakterOf(ev('.', 'Period'))).toBe('ç');
        expect(D.karakterOf(ev('/', 'Slash'))).toBe('.');
        expect(D.karakterOf(ev('?', 'Slash', { shift: true }))).toBe(':');
        expect(D.karakterOf(ev('\\', 'Backslash'))).toBe(',');
        // Kod kazanır: e.key kapakla uyuşmasa da
        expect(D.karakterOf(ev('x', 'KeyI'))).toBe('ı');
    });

    test('Caps Lock: harfte Shift ile XOR; rakam ve noktalama etkilenmez', () => {
        expect(D.karakterOf(ev('F', 'KeyF', { caps: true }))).toBe('F');
        expect(D.karakterOf(ev('f', 'KeyF', { caps: true, shift: true }))).toBe('f');
        expect(D.karakterOf(ev('f', 'KeyF'))).toBe('f');
        // Türkçe harfler (tr-TR büyük/küçük)
        expect(D.karakterOf(ev('ı', 'KeyI', { caps: true }))).toBe('I');
        expect(D.karakterOf(ev('i', 'Quote', { caps: true }))).toBe('İ');
        expect(D.karakterOf(ev('İ', 'Quote', { caps: true, shift: true }))).toBe('i');
        expect(D.karakterOf(ev('ş', 'Semicolon', { caps: true }))).toBe('Ş');
        // Harf olmayan tuşlar
        expect(D.karakterOf(ev('1', 'Digit1', { caps: true }))).toBe('1');
        expect(D.karakterOf(ev('!', 'Digit1', { caps: true, shift: true }))).toBe('!');
        expect(D.karakterOf(ev('.', 'Slash', { caps: true }))).toBe('.');
        // getModifierState yoksa Caps Lock kapalı sayılır
        expect(D.karakterOf({ key: 'f', code: 'KeyF', shiftKey: false })).toBe('f');
    });

    test('ölü tuş: Windows TR Q\'da ^ (e.key "Dead") koddan doğru çıkar', () => {
        expect(D.karakterOf(ev('Dead', 'Digit3', { shift: true }))).toBe('^');
        expect(D.karakterOf(ev('3', 'Digit3'))).toBe('3');
    });

    test('haritada olmayan kod → null (Numpad, F tuşları, Shift, Enter, Caps Lock …)', () => {
        expect(D.karakterOf(ev('4', 'Numpad4'))).toBeNull();
        expect(D.karakterOf(ev('/', 'NumpadDivide'))).toBeNull();
        expect(D.karakterOf(ev('Enter', 'NumpadEnter'))).toBeNull();
        for (const [key, code] of [['F5', 'F5'], ['Shift', 'ShiftLeft'], ['Shift', 'ShiftRight'], ['Enter', 'Enter'],
            ['Backspace', 'Backspace'], ['CapsLock', 'CapsLock'], ['Tab', 'Tab'], ['Escape', 'Escape'], ['ArrowLeft', 'ArrowLeft']]) {
            expect(D.karakterOf(ev(key, code)), code).toBeNull();
        }
    });

    test('boş e.code (sanal klavye): tek karakterlik e.key dizilimdeyse o; değilse null', () => {
        expect(D.karakterOf(ev('a', ''))).toBe('a');
        expect(D.karakterOf(ev('A', ''))).toBe('A');
        expect(D.karakterOf(ev('ı', ''))).toBe('ı');
        expect(D.karakterOf(ev(' ', ''))).toBe(' ');
        expect(D.karakterOf({ key: 'a' })).toBe('a');                    // e.code hiç yok
        expect(D.karakterOf(ev('Enter', ''))).toBeNull();
        expect(D.karakterOf(ev('Shift', ''))).toBeNull();
        expect(D.karakterOf(ev('@', ''))).toBeNull();
        expect(D.karakterOf(ev('Unidentified', ''))).toBeNull();
        expect(D.karakterOf({ code: '' })).toBeNull();
        expect(D.karakterOf({})).toBeNull();
        expect(D.karakterOf(null)).toBeNull();
        expect(D.karakterOf(undefined)).toBeNull();
    });

    test('pasif `< >` tuşu tepkisiz: karakterOf null (e.code ile de, boş e.code ile de)', () => {
        expect(D.karakterOf(ev('<', 'IntlBackslash'))).toBeNull();
        expect(D.karakterOf(ev('>', 'IntlBackslash', { shift: true }))).toBeNull();
        expect(D.karakterOf(ev('<', ''))).toBeNull();
        expect(D.karakterOf(ev('>', ''))).toBeNull();
        expect(D.yazilabilir('<')).toBe(false);
    });

    test('gidiş-dönüş: dizilimdeki her karakter için tusOf → basış → karakterOf aynı karakteri verir', () => {
        const hepsi = [...D.SATIRLAR.flat().filter((t) => !t.pasif), D.BOSLUK].flatMap((t) => [t.alt, t.ust]);
        for (const ch of new Set(hepsi)) {
            const { code, shift } = D.tusOf(ch);
            expect(D.karakterOf(ev(ch, code, { shift })), ch).toBe(ch);
        }
    });
});

/* ---------- OnParmakOlcum (saf ölçüm, tarayıcısız) ---------- */
function loadOlcum() {
    const window = {};
    const rel = 'js/games/on-parmak-olcum.js';
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    return window.OnParmakOlcum;
}

test.describe('OnParmakOlcum — ölçüm (tarayıcısız)', () => {
    test('dogruluk: yüzde; 0/0 → 0; tam isabet 100', () => {
        const O = loadOlcum();
        expect(O.dogruluk(0, 0)).toBe(0);
        expect(O.dogruluk(10, 10)).toBe(100);
        expect(O.dogruluk(8, 10)).toBe(80);
        expect(O.dogruluk(0, 5)).toBe(0);
        expect(O.dogruluk(19, 20)).toBe(95);
    });

    test('hiz: karakter/5/dakika; ms < 1000 → 0', () => {
        const O = loadOlcum();
        expect(O.hiz(100, 60000)).toBe(20);
        expect(O.hiz(50, 30000)).toBe(20);
        expect(O.hiz(100, 1000)).toBe(1200);
        expect(O.hiz(100, 999)).toBe(0);
        expect(O.hiz(100, 0)).toBe(0);
        expect(O.hiz(100, -5)).toBe(0);
    });

    test('bolumYildizi: doğruluk sınırları 79,9 / 80 / 90 / 95', () => {
        const O = loadOlcum();
        const y = (d, h = 100, hedefHiz = 8) => O.bolumYildizi({ dogruluk: d, hiz: h, hedefHiz });
        expect(y(79.9)).toBe(0);
        expect(y(80)).toBe(1);
        expect(y(89.9)).toBe(1);
        expect(y(90)).toBe(2);
        expect(y(94.9)).toBe(2);
        expect(y(95)).toBe(3);
        expect(y(100)).toBe(3);
        expect(y(0)).toBe(0);
    });

    test('bolumYildizi: 3. yıldız hız şartı — tam hedefte verilir, altında 2', () => {
        const O = loadOlcum();
        expect(O.bolumYildizi({ dogruluk: 96, hiz: 8, hedefHiz: 8 })).toBe(3);
        expect(O.bolumYildizi({ dogruluk: 96, hiz: 7.9, hedefHiz: 8 })).toBe(2);
        expect(O.bolumYildizi({ dogruluk: 96, hiz: 0, hedefHiz: 8 })).toBe(2);
        expect(O.bolumYildizi({ dogruluk: 92, hiz: 50, hedefHiz: 8 })).toBe(2);
    });

    test('bolumYildizi: hedefHiz yoksa 3. yıldız yalnız doğruluk ≥ 95', () => {
        const O = loadOlcum();
        expect(O.bolumYildizi({ dogruluk: 95, hiz: 0 })).toBe(3);
        expect(O.bolumYildizi({ dogruluk: 94.9, hiz: 99 })).toBe(2);
        expect(O.bolumYildizi({ dogruluk: 85, hiz: 99 })).toBe(1);
    });

    test('bolumYildizi: canliBitti:false → en çok 1; %80 kuralı önce', () => {
        const O = loadOlcum();
        expect(O.bolumYildizi({ dogruluk: 70, hiz: 99, hedefHiz: 8, canliBitti: false })).toBe(0);
        expect(O.bolumYildizi({ dogruluk: 98, hiz: 99, hedefHiz: 8, canliBitti: false })).toBe(1);
        expect(O.bolumYildizi({ dogruluk: 80, hiz: 99, canliBitti: false })).toBe(1);
        expect(O.bolumYildizi({ dogruluk: 98, hiz: 99, hedefHiz: 8, canliBitti: true })).toBe(3);
    });

    test('kisimYildizi: ortalama, en yakın tama; boş → 0', () => {
        const O = loadOlcum();
        expect(O.kisimYildizi([])).toBe(0);
        expect(O.kisimYildizi([3, 3, 3])).toBe(3);
        expect(O.kisimYildizi([1, 2])).toBe(2);       // 1,5 → 2
        expect(O.kisimYildizi([1, 1, 2])).toBe(1);    // 1,33 → 1
        expect(O.kisimYildizi([2, 2, 3])).toBe(2);    // 2,33 → 2
        expect(O.kisimYildizi([2, 3, 3])).toBe(3);    // 2,67 → 3
        expect(O.kisimYildizi([0, 0, 1])).toBe(1);    // bölüm geçen çocuk yıldızsız kalmaz
    });

    test('kisimYildizi: bölüm sayısı verilirse oynanmayan bölüm 0 sayılır, en az 1', () => {
        const O = loadOlcum();
        expect(O.kisimYildizi([], 18)).toBe(0);
        expect(O.kisimYildizi([3], 18)).toBe(1);                        // yalnız bir bölüm
        expect(O.kisimYildizi(Array(9).fill(3), 18)).toBe(2);           // yarısı
        expect(O.kisimYildizi(Array(17).fill(3), 18)).toBe(3);
        expect(O.kisimYildizi(Array(18).fill(3), 18)).toBe(3);
        expect(O.kisimYildizi(Array(18).fill(1), 18)).toBe(1);
    });

    test('saf: yalnız window.OnParmakOlcum yayımlanır, başka global yok', () => {
        const ctx = { window: {} };
        const rel = 'js/games/on-parmak-olcum.js';
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
        expect(Object.keys(ctx.window)).toEqual(['OnParmakOlcum']);
        expect(Object.keys(ctx)).toEqual(['window']);
    });
});

/* ---------- ON_PARMAK_ICERIK (içerik kuralları, tarayıcısız) ---------- */

test.describe('ON_PARMAK_ICERIK — içerik kuralları (tarayıcısız)', () => {
    // Bölümleri genel numarasıyla (diziden türer, sabit numara yok) düzleştirir; öğrenilmiş küme birikimlidir.
    function bolumler() {
        const kume = new Set();
        const sonuc = [];
        let no = 0;
        loadIcerik().forEach((kisim, ki) => {
            for (const b of kisim.bolumler) {
                no += 1;
                (b.yeni || []).forEach((k) => kume.add(k));
                if (b.yeniShift) {
                    // Karşı elin Shift'i: 'sol' Shift → sağ el harfleri büyük (sapma 11)
                    const hedefEl = b.yeniShift === 'sol' ? 'sag' : 'sol';
                    for (const k of [...kume]) {
                        if (D.elOf(k) === hedefEl && k.toLocaleUpperCase('tr-TR') !== k) kume.add(k.toLocaleUpperCase('tr-TR'));
                    }
                }
                // Bölümün hedefHiz'i kısmınkini geçersiz kılar (Kısım 7)
                sonuc.push({ no, kisim: ki, kisimAd: kisim.ad, hedefHiz: b.hedefHiz || kisim.hedefHiz, b, ogrenilen: new Set(kume) });
            }
        });
        return sonuc;
    }
    const etiket = (x) => `bölüm ${x.no} (${x.b.ad})`;

    const OYUNLAR = ['balon', 'canavar', 'baloncuk', 'elma'];
    const HARF_OYUNLARI = ['balon'];        // diğerleri kelime oyunu

    test('şema: kısım alanları, tur kutu|satir|oyun, oyun adı 4 oyundan biri, metin dolu', () => {
        const icerik = loadIcerik();
        expect(Array.isArray(icerik)).toBe(true);
        expect(icerik.length).toBeGreaterThan(0);
        for (const k of icerik) {
            expect(typeof k.ad).toBe('string');
            expect(typeof k.ornek).toBe('string');
            expect(k.hedefHiz).toBeGreaterThan(0);
            expect(typeof k.el).toBe('boolean');
            expect(k.bolumler.length).toBeGreaterThan(0);
        }
        for (const x of bolumler()) {
            expect(['kutu', 'satir', 'oyun'], etiket(x)).toContain(x.b.tur);
            if (x.b.tur === 'oyun') expect(OYUNLAR, etiket(x)).toContain(x.b.oyun);
            else expect(x.b.oyun, etiket(x)).toBeUndefined();
            expect(typeof x.b.ad, etiket(x)).toBe('string');
            expect(x.b.metin.length, etiket(x)).toBeGreaterThan(0);
            if (x.b.tur === 'kutu') expect(Array.isArray(x.b.yeni) && x.b.yeni.length > 0, etiket(x)).toBe(true);
        }
    });

    test('her karakter dizilimde yazılabilir', () => {
        // Harf başına expect yok: her biri rapora ayrı adım yazar, binlercesi yarım dakika sürüyordu
        const bozuk = bolumler().flatMap((x) => [...x.b.metin].filter((ch) => D.yazilabilir(ch) !== true).map((ch) => `${etiket(x)} "${ch}"`));
        expect(bozuk).toEqual([]);
    });

    test('birikimli öğrenilmiş küme dışında karakter yok', () => {
        const erken = bolumler().flatMap((x) => [...x.b.metin].filter((ch) => !x.ogrenilen.has(ch)).map((ch) => `${etiket(x)} "${ch}" henüz öğrenilmedi`));
        expect(erken).toEqual([]);
    });

    test('kutu 21–35 karakter; satır ≥ 50 ve ≤ hedefHiz × 10 (kutuda hedef 8); oyun ≤ hedefHiz × 10', () => {
        for (const x of bolumler()) {
            const n = [...x.b.metin].length;
            if (x.b.tur === 'kutu') {
                expect(n, etiket(x)).toBeGreaterThanOrEqual(21);
                expect(n, etiket(x)).toBeLessThanOrEqual(35);
            } else if (x.b.tur === 'satir') {
                expect(n, etiket(x)).toBeGreaterThanOrEqual(50);
                expect(n, etiket(x)).toBeLessThanOrEqual(x.hedefHiz * 10);
            } else {
                expect(n, etiket(x)).toBeLessThanOrEqual(x.hedefHiz * 10);
            }
        }
    });

    test('oyun metni: harf oyununda boşluksuz ≥ 20 harf; kelime oyununda ≥ 8 kelime', () => {
        for (const x of bolumler().filter((y) => y.b.tur === 'oyun')) {
            if (HARF_OYUNLARI.includes(x.b.oyun)) {
                expect(x.b.metin.includes(' '), etiket(x)).toBe(false);
                expect([...x.b.metin].length, etiket(x)).toBeGreaterThanOrEqual(20);
            } else {
                expect(x.b.metin.split(' ').length, etiket(x)).toBeGreaterThanOrEqual(8);
            }
        }
    });

    test('kutu bölümünün yeni tuşları kendi metninde geçer', () => {
        for (const x of bolumler().filter((y) => y.b.tur === 'kutu')) {
            for (const k of x.b.yeni) expect(x.b.metin.includes(k), `${etiket(x)} yeni "${k}"`).toBe(true);
        }
    });

    test('metinde baştaki/sondaki boşluk ve çift boşluk yok', () => {
        for (const x of bolumler()) {
            expect(x.b.metin, etiket(x)).toBe(x.b.metin.trim());
            expect(x.b.metin.includes('  '), etiket(x)).toBe(false);
        }
    });

    test('metin ve bölüm adı NFC (birleşik harf yok: kod noktası okuma = ekrandaki harf)', () => {
        for (const x of bolumler()) {
            expect(x.b.metin === x.b.metin.normalize('NFC'), etiket(x)).toBe(true);
            expect(x.b.ad === x.b.ad.normalize('NFC'), etiket(x)).toBe(true);
        }
    });

    test('çocuğa uygunsuz sözcük yok (yasak liste; metindeki her sözcük denetlenir)', () => {
        const yasak = new Set(['silah', 'kan', 'öl', 'ölüm', 'katil', 'kavga', 'savaş', 'bomba', 'ateş', 'aşk', 'fal',
            'sahaf', 'şarap', 'rakı', 'içki', 'sigara', 'kumar', 'bahis', 'ihanet', 'intihar', 'cinsel', 'seks', 'şiddet']);
        for (const x of bolumler()) {
            for (const w of x.b.metin.split(/[ ,]+/).filter(Boolean)) {
                expect(yasak.has(w), `${etiket(x)} "${w}"`).toBe(false);
            }
        }
    });

    test('Kısım 1 (Orta sıra): el açık, hedefHiz 8; Ponpon Yolu "D K tekrar" ve "İlk kelimeler"den, Fener Gecesi "G H tekrar ve kelimeler"den sonra, Dev Yumak kısım sonunda', () => {
        const k1 = loadIcerik()[0];
        expect(k1.ad).toBe('Orta sıra');
        expect(k1.hedefHiz).toBe(8);
        expect(k1.el).toBe(true);
        const oyunlar = k1.bolumler.map((b, i) => ({ b, onceki: k1.bolumler[i - 1] })).filter((x) => x.b.tur === 'oyun');
        expect(oyunlar.map((x) => [x.onceki.ad, x.b.oyun, x.b.ad])).toEqual([
            ['D K tekrar', 'balon', 'Ponpon Yolu: F J D K'],
            ['İlk kelimeler', 'balon', 'Ponpon Yolu: ilk sekiz tuş'],
            ['G H tekrar ve kelimeler', 'baloncuk', 'Fener Gecesi: orta sıra'],
            ['Orta sıra kelimeleri', 'canavar', 'Dev Yumak: orta sıra kelimeleri'],
        ]);
        expect(k1.bolumler[k1.bolumler.length - 1].oyun).toBe('canavar');
    });

    test('Kısım 1 yeni tuş sırası: f j, boşluk, d k, s l, a ş, g h, i ,', () => {
        const yeniler = loadIcerik()[0].bolumler.filter((b) => b.tur === 'kutu').map((b) => b.yeni.join(''));
        expect(yeniler).toEqual(['fj', ' ', 'dk', 'sl', 'aş', 'gh', 'i,']);
    });

    test('kayıt: içerikte geçen her oyun adının dosyası files.js içinde (js/games/on-parmak-<ad>.js), modülden önce', () => {
        const kayit = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/games.json'), 'utf8')).games.find((g) => g.slug === 'on-parmak');
        const modul = kayit.files.js.indexOf('js/games/on-parmak.js');
        const adlar = new Set(bolumler().filter((x) => x.b.tur === 'oyun').map((x) => x.b.oyun));
        expect(adlar.size).toBeGreaterThan(0);
        for (const ad of adlar) {
            const dosya = 'js/games/on-parmak-' + ad + '.js';
            const i = kayit.files.js.indexOf(dosya);
            expect(i, dosya).toBeGreaterThanOrEqual(0);
            expect(i, dosya).toBeLessThan(modul);
            expect(fs.existsSync(path.join(ROOT, dosya)), dosya).toBe(true);
        }
    });

    test('kayıt: data/games.json levels = ON_PARMAK_ICERIK.length (7); açık; dosya sırası dizilim → çizimler → ölçüm → içerik → ekran → oyun ortak → oyunlar → modül', () => {
        const kayit = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/games.json'), 'utf8')).games.find((g) => g.slug === 'on-parmak');
        expect(kayit, 'on-parmak kaydı').toBeTruthy();
        expect(kayit.levels).toBe(loadIcerik().length);
        expect(kayit.levels).toBe(7);
        expect(kayit.active).toBe(true);
        expect(kayit.module).toBe('OnParmak');
        expect(kayit.files.js).toEqual(['js/games/klavye-dizilim.js', 'js/oyun-gorsel.js', 'js/gorsel/on-parmak.js', 'js/gorsel/on-parmak-el.js', 'js/games/on-parmak-olcum.js', 'js/games/on-parmak-icerik.js',
            'js/games/on-parmak-ekran.js', 'js/games/on-parmak-oyun-ortak.js', 'js/games/on-parmak-balon.js', 'js/games/on-parmak-canavar.js',
            'js/games/on-parmak-baloncuk.js', 'js/games/on-parmak-elma.js', 'js/games/on-parmak.js']);
        expect(kayit.files.css).toEqual(['css/on-parmak.css', 'css/on-parmak-oyun1.css', 'css/on-parmak-oyun2.css']);
    });

    test('boşluk öğrenildikten sonra her satır birden çok sözcük içerir', () => {
        for (const x of bolumler().filter((y) => y.b.tur === 'satir' && y.ogrenilen.has(' '))) {
            expect(x.b.metin.split(' ').length, etiket(x)).toBeGreaterThanOrEqual(5);
        }
    });

    // ── Adım 3: tam içerik (7 kısım) sıkı kuralları ──
    test('7 kısım (spec §5.2 sırası, hedefHiz, el çizimi); toplam 90–110 bölüm', () => {
        const icerik = loadIcerik();
        expect(icerik.map((k) => k.ad)).toEqual(['Orta sıra', 'Üst sıra', 'Alt sıra', 'Büyük harf', 'Rakamlar', 'Noktalama', 'Akıcı yazma']);
        expect(icerik.map((k) => k.hedefHiz)).toEqual([8, 10, 12, 12, 10, 10, 15]);
        expect(icerik.map((k) => k.el)).toEqual([true, true, true, false, false, false, false]);
        const n = bolumler().length;
        expect(n).toBeGreaterThanOrEqual(90);
        expect(n).toBeLessThanOrEqual(110);
    });

    test('dört oyunun her biri akışta en az iki kez; Peynir Nöbeti ilk kez Kısım 2\'de', () => {
        const oyunlar = bolumler().filter((x) => x.b.tur === 'oyun');
        for (const ad of OYUNLAR) expect(oyunlar.filter((x) => x.b.oyun === ad).length, ad).toBeGreaterThanOrEqual(2);
        expect(oyunlar.find((x) => x.b.oyun === 'elma').kisim).toBe(1);
    });

    test('Kısım 7: bölüm hedefHiz 15 → 25 (azalmaz, son bölüm 25); satır 150 – hedefHiz × 10 karakter', () => {
        const k7 = bolumler().filter((x) => x.kisim === 6);
        const hizlar = k7.filter((x) => x.b.tur === 'satir').map((x) => x.hedefHiz);
        for (let i = 1; i < hizlar.length; i++) expect(hizlar[i]).toBeGreaterThanOrEqual(hizlar[i - 1]);
        expect(hizlar[0]).toBeGreaterThanOrEqual(15);
        expect(hizlar[hizlar.length - 1]).toBe(25);
        for (const x of k7.filter((y) => y.b.tur === 'satir')) expect([...x.b.metin].length, etiket(x)).toBeGreaterThanOrEqual(150);
        // Bölüm hedefHiz'i yalnız Kısım 7'de
        for (const x of bolumler().filter((y) => y.kisim !== 6)) expect(x.b.hedefHiz, etiket(x)).toBeUndefined();
    });

    test('Q, W, X yalnız adında o harfi anan tanıtım/tekrar bölümünde (Türkçe kelime ve cümlede yok)', () => {
        for (const x of bolumler()) {
            for (const h of ['q', 'w', 'x']) {
                if (!x.b.metin.toLocaleLowerCase('tr-TR').includes(h)) continue;
                expect(new RegExp('(^| )' + h.toUpperCase() + '( |$)').test(x.b.ad), `${etiket(x)} "${h}"`).toBe(true);
                expect(['kutu', 'satir'], etiket(x)).toContain(x.b.tur);
            }
        }
    });

    test('Kısım 4: iki Shift kutu bölümü (sol, sağ); ondan önce büyük harf yok; özel adlar yalnız Kısım 4+', () => {
        const hepsi = bolumler();
        const shiftler = hepsi.filter((x) => x.b.yeniShift);
        expect(shiftler.map((x) => [x.kisim, x.b.tur, x.b.yeniShift])).toEqual([[3, 'kutu', 'sol'], [3, 'kutu', 'sag']]);
        // yeni büyük harfler o Shift'in karşı elinde
        for (const x of shiftler) {
            for (const k of x.b.yeni) expect(D.elOf(k), `${etiket(x)} "${k}"`).toBe(x.b.yeniShift === 'sol' ? 'sag' : 'sol');
        }
        const buyuk = (s) => [...s].some((c) => c.toLocaleLowerCase('tr-TR') !== c);
        for (const x of hepsi.filter((y) => y.no < shiftler[0].no)) expect(buyuk(x.b.metin), etiket(x)).toBe(false);
    });

    test('tek el bölümleri ("Sol el kelimeleri" / "Sağ el kelimeleri"): harfler yalnız o elde, boşluk istisna', () => {
        const tek = bolumler().filter((x) => /^(Sol|Sağ) el kelimeleri$/.test(x.b.ad));
        expect(tek.map((x) => x.b.ad)).toEqual(['Sol el kelimeleri', 'Sağ el kelimeleri']);
        for (const x of tek) {
            const el = x.b.ad.startsWith('Sol') ? 'sol' : 'sag';
            for (const c of x.b.metin) if (c !== ' ') expect(D.elOf(c), `${etiket(x)} "${c}"`).toBe(el);
        }
    });
});

// ── Ekran: klavye + üstündeki iki el (js/games/on-parmak-ekran.js, TARAYICI) ──
// Fikstür dosyası yok: düz bir sayfaya (404.html, hub'sız) dizilim + ekran modülü + CSS eklenir, olustur() bir kapta çağrılır.
test.describe('OnParmakEkran — klavye + eller (tarayıcı)', () => {
    test.use({ hasTouch: true });
    test.beforeEach(async ({ page }) => {
        await page.goto('/404.html');
        await page.addStyleTag({ url: '/css/on-parmak.css' });
        for (const js of ['games/klavye-dizilim', 'oyun-gorsel', 'gorsel/on-parmak-el', 'games/on-parmak-ekran']) await page.addScriptTag({ url: '/js/' + js + '.js' });
        await page.evaluate(() => {
            document.body.replaceChildren();
            const oyun = document.createElement('div');
            oyun.className = 'op-oyun';
            const kap = document.createElement('div');
            kap.id = 'kap';
            kap.className = 'op-ekran-kap';
            oyun.appendChild(kap);
            document.body.prepend(oyun);
            window.__basilan = [];
            window.__ekran = window.OnParmakEkran.olustur(kap, {
                el: true, klavye: true, basinca: (ch) => window.__basilan.push(ch),
            });
        });
    });

    const hedefler = (page) => page.evaluate(() => ({
        tuslar: [...document.querySelectorAll('#kap [data-code].is-hedef')].map((g) => g.dataset.code).sort(),
        eller: Object.fromEntries([...document.querySelectorAll('#kap .op-el')].map((r) => [r.dataset.el, r.dataset.kare])),
        yanan: [...document.querySelectorAll('#kap .op-el.is-hedef')].map((r) => r.dataset.el),
    }));

    test('dizilimdeki her tuş (pasif < > dahil) + Boşluk + iki Shift; iki el, tıklanmaz', async ({ page }) => {
        const r = await page.evaluate(() => {
            const kap = document.getElementById('kap');
            const D = window.KlavyeDizilim;
            return {
                beklenen: D.SATIRLAR.flat().map((t) => t.code).concat(['Space', 'ShiftLeft', 'ShiftRight']).sort(),
                kodlar: [...kap.querySelectorAll('[data-code]')].map((g) => g.dataset.code).sort(),
                eller: [...kap.querySelectorAll('.op-el')].map((r) => r.dataset.el),
                pointer: getComputedStyle(kap.querySelector('.op-eller')).pointerEvents,
            };
        });
        expect(r.kodlar).toEqual(r.beklenen);
        expect(r.eller).toEqual(['sol', 'sag']);
        expect(r.pointer).toBe('none');
    });

    test('tuş yüzü: harfin büyüğü ve küçüğü (I ı · İ i ayrı tuş), rakam/noktalama iki yüzlü, F ve J çıkıntılı, < > pasif', async ({ page }) => {
        const r = await page.evaluate(() => {
            const k = (code) => document.querySelector(`#kap [data-code="${code}"]`);
            const yazi = (code, a, b) => [k(code).querySelector('.op-tus__' + a).textContent, k(code).querySelector('.op-tus__' + b).textContent];
            const harf = (code) => yazi(code, 'buyuk', 'kucuk');
            const iki = (code) => yazi(code, 'ust', 'alt');
            return {
                f: harf('KeyF'), noktasiz: harf('KeyI'), noktali: harf('Quote'), turkce: ['BracketLeft', 'BracketRight', 'Semicolon', 'Comma', 'Period'].map(harf),
                bir: iki('Digit1'), tirnak: iki('Backquote'), eksi: iki('Equal'),
                cikinti: [...document.querySelectorAll('#kap .op-tus__cikinti')].map((c) => c.closest('[data-code]').dataset.code),
                pasif: k('IntlBackslash').classList.contains('is-pasif'),
            };
        });
        expect(r.f).toEqual(['F', 'f']);
        expect(r.noktasiz).toEqual(['I', 'ı']);
        expect(r.noktali).toEqual(['İ', 'i']);
        expect(r.turkce).toEqual([['Ğ', 'ğ'], ['Ü', 'ü'], ['Ş', 'ş'], ['Ö', 'ö'], ['Ç', 'ç']]);
        expect(r.bir).toEqual(['!', '1']);
        expect(r.tirnak).toEqual(['é', '"']);
        expect(r.eksi).toEqual(['_', '-']);
        expect(r.cikinti).toEqual(['KeyF', 'KeyJ']);
        expect(r.pasif).toBe(true);
    });

    test('her tuş kendisine basan parmağın renginde; komşu parmakların rengi farklı', async ({ page }) => {
        const r = await page.evaluate(() => {
            const D = window.KlavyeDizilim, parmak = {}, sorun = [];
            for (const t of D.SATIRLAR.flat().concat([D.BOSLUK])) {
                const renk = getComputedStyle(document.querySelector(`#kap [data-code="${t.code}"]`)).getPropertyValue('--p').trim();
                if (!parmak[t.parmak]) parmak[t.parmak] = renk;
                if (!renk || parmak[t.parmak] !== renk) sorun.push(t.code);
            }
            return { parmak, sorun };
        });
        expect(r.sorun).toEqual([]);
        for (const yan of ['sol', 'sag']) expect(new Set(['serce', 'yuzuk', 'orta', 'isaret'].map((p) => r.parmak[yan + '-' + p])).size).toBe(4);
        expect(r.parmak['sol-isaret'], 'iki işaret parmağı yan yana: F G ile H J ayrılsın').not.toBe(r.parmak['sag-isaret']);
    });

    test('vurgula: sıradaki tuş + o tuşa uzanan el; Shift\'li karakterde öteki el Shift\'te; boşlukta iki el; boşta orta sıra', async ({ page }) => {
        const v = async (ch) => { await page.evaluate((c) => window.__ekran.vurgula(c), ch); return hedefler(page); };
        expect(await v('f')).toEqual({ tuslar: ['KeyF'], eller: { sol: 'KeyF', sag: 'ev' }, yanan: ['sol'] });
        expect(await v('F')).toEqual({ tuslar: ['KeyF', 'ShiftRight'], eller: { sol: 'KeyF', sag: 'ShiftRight' }, yanan: ['sol', 'sag'] });
        expect(await v('Ş')).toEqual({ tuslar: ['Semicolon', 'ShiftLeft'], eller: { sol: 'ShiftLeft', sag: 'Semicolon' }, yanan: ['sol', 'sag'] });
        expect(await v('ı')).toEqual({ tuslar: ['KeyI'], eller: { sol: 'ev', sag: 'KeyI' }, yanan: ['sag'] });
        expect(await v('i')).toEqual({ tuslar: ['Quote'], eller: { sol: 'ev', sag: 'Quote' }, yanan: ['sag'] });
        expect(await v('İ')).toEqual({ tuslar: ['Quote', 'ShiftLeft'], eller: { sol: 'ShiftLeft', sag: 'Quote' }, yanan: ['sol', 'sag'] });
        expect(await v(' ')).toEqual({ tuslar: ['Space'], eller: { sol: 'Space', sag: 'Space' }, yanan: ['sol', 'sag'] });
        expect(await v(null)).toEqual({ tuslar: [], eller: { sol: 'ev', sag: 'ev' }, yanan: [] });
    });

    test('her tuşun el resmi var ve iner; eller tuş ızgarasına oturur, harf okunacak kadar saydam', async ({ page }) => {
        const r = await page.evaluate(async () => {
            const D = window.KlavyeDizilim, sorun = [];
            for (const t of D.SATIRLAR.flat().filter((x) => !x.pasif).concat([D.BOSLUK])) for (const ch of [t.alt, t.ust]) {
                if (!ch) continue;
                window.__ekran.vurgula(ch);
                for (const im of document.querySelectorAll('#kap .op-el')) {
                    if (!im.src.includes('/' + im.dataset.el + '_' + im.dataset.kare + '.webp')) sorun.push(ch + ': ' + im.src);
                    try { await im.decode(); } catch (e) { sorun.push(ch + ': inmedi'); }
                }
            }
            const olc = (sayi) => {
                window.__ekran.ayarla({ sayi });
                const b = (s) => document.querySelector('#kap ' + s).getBoundingClientRect(), f = b('[data-code="KeyF"]'), u = f.width, sol = b('.op-el--sol'), sag = b('.op-el--sag');
                return [(f.left - sol.left) / u, (f.left - sag.left) / u, (f.top - sol.top) / f.height, sol.width / u, sol.height / f.height].map((n) => Math.round(n * 100) / 100);
            };
            return { sorun, sayili: olc(true), sayisiz: olc(false), saydam: Number(getComputedStyle(document.querySelector('.op-el')).opacity) };
        });
        expect(r.sorun).toEqual([]);
        expect(r.sayili).toEqual([5.15, -0.35, 2.55, 8.8, 8.55]);        // F: x 4,75, sıra 2; resmin köşesi x −0,4 / 5,1, sıra −0,55
        expect(r.sayisiz, 'sayı sırası gizlenince eller tuşlarla birlikte kayar').toEqual(r.sayili);
        expect(r.saydam).toBeGreaterThan(0.4);
        expect(r.saydam).toBeLessThan(0.8);
    });

    test('yardim: yanlıştan sonra doğru tuş belirginleşir; sıradaki tuşta söner', async ({ page }) => {
        const yardimda = () => page.evaluate(() => [...document.querySelectorAll('#kap .is-yardim')].map((d) => d.dataset.code));
        await page.evaluate(() => { window.__ekran.vurgula('ğ'); window.__ekran.yardim(true); });
        expect(await yardimda()).toEqual(['BracketLeft']);
        await page.evaluate(() => window.__ekran.vurgula('a'));
        expect(await yardimda()).toEqual([]);
    });

    test('bas: doğru basış kısa süre is-down, yanlış is-yanlis; sonra kendiliğinden söner', async ({ page }) => {
        // Aynı evaluate içinde okunur: basılı görünüm 160 ms sürer, ayrı çağrılar arasında sönebilir
        const [f, j] = await page.evaluate(() => {
            window.__ekran.bas('f', true); window.__ekran.bas('j', false);
            return ['KeyF', 'KeyJ'].map((c) => document.querySelector(`#kap [data-code="${c}"]`).className);
        });
        const sinif = (code) => page.evaluate((c) => document.querySelector(`#kap [data-code="${c}"]`).className, code);
        expect(f).toContain('is-down');
        expect(j).toContain('is-yanlis');
        await expect.poll(() => sinif('KeyF')).not.toContain('is-down');
        await expect.poll(() => sinif('KeyJ')).not.toContain('is-yanlis');
    });

    test('dokunma: tuşa basış basinca(karakter) çağırır; pasif < > tepkisiz; Shift sıradaki tek tuşa', async ({ page }) => {
        // Gerçek dokunma: Playwright noktadaki en üst öğenin tuş olduğunu doğrular → el katmanı engellerse düşer
        await page.locator('#kap [data-code="KeyA"]').tap();
        await page.locator('#kap [data-code="KeyJ"]').tap();
        await page.locator('#kap [data-code="Digit1"]').tap();
        await page.locator('#kap [data-code="Space"]').tap();
        await page.locator('#kap [data-code="IntlBackslash"]').tap();
        const tutulu = () => page.evaluate(() => [...document.querySelectorAll('#kap [data-code].is-tutulu')].map((g) => g.dataset.code));
        await page.locator('#kap [data-code="ShiftLeft"]').tap();
        expect(await page.evaluate(() => window.__basilan), 'Shift tek başına karakter vermez').toEqual(['a', 'j', '1', ' ']);
        expect(await tutulu()).toEqual(['ShiftLeft', 'ShiftRight']);
        await page.locator('#kap [data-code="Minus"]').tap();
        expect(await tutulu(), 'tek tuşluk: kendi söner').toEqual([]);
        await page.locator('#kap [data-code="Minus"]').tap();
        await page.locator('#kap [data-code="ShiftRight"]').tap();
        await page.locator('#kap [data-code="ShiftRight"]').tap();          // ikinci dokunuş vazgeçer
        await page.locator('#kap [data-code="KeyA"]').tap();
        expect(await page.evaluate(() => window.__basilan)).toEqual(['a', 'j', '1', ' ', '?', '*', 'a']);
    });

    test('fareyle basılmaz: tuş, Boşluk ve Shift tepkisiz; aynı tuş parmakla çalışır', async ({ page }) => {
        for (const c of ['KeyA', 'Space', 'ShiftLeft']) await page.locator(`#kap [data-code="${c}"]`).click();
        expect(await page.evaluate(() => window.__basilan)).toEqual([]);
        await expect(page.locator('#kap .is-tutulu')).toHaveCount(0);
        await page.locator('#kap [data-code="KeyA"]').tap();
        expect(await page.evaluate(() => window.__basilan)).toEqual(['a']);
    });

    // Gerçek iki parmak: CDP dokunuşu, tarayıcı pointerdown'ı kendi üretir (ikinci parmak isPrimary: false)
    test('iki parmak: biri dururken öteki yazar; Shift tutulurken üst karakter, bırakınca alt', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'CDP yalnız Chromium');
        const cdp = await page.context().newCDPSession(page);
        const yer = (code) => page.evaluate((c) => {
            const k = document.querySelector(`#kap [data-code="${c}"]`).getBoundingClientRect();
            return { x: k.left + k.width / 2, y: k.top + k.height / 2 };
        }, code);
        const gonder = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        const duran = { ...await yer('KeyF'), id: 1 };
        await gonder('touchStart', [duran]);
        await gonder('touchStart', [duran, { ...await yer('KeyJ'), id: 2 }]);
        await gonder('touchEnd', []);
        expect(await page.evaluate(() => window.__basilan)).toEqual(['f', 'j']);

        const shift = { ...await yer('ShiftLeft'), id: 1 };
        await gonder('touchStart', [shift]);
        const soru = { ...await yer('Minus'), id: 2 };
        await gonder('touchStart', [shift, soru]);
        await gonder('touchStart', [shift, soru, { ...await yer('KeyJ'), id: 3 }]);
        await gonder('touchEnd', []);
        await gonder('touchStart', [{ ...await yer('KeyJ'), id: 1 }]);
        await gonder('touchEnd', []);
        expect(await page.evaluate(() => window.__basilan)).toEqual(['f', 'j', '?', 'J', 'j']);

        // Shift dokunulup açılmışken basılı tutulur: harf yine üst karakterdir, bırakınca söner
        const yanan = () => page.locator('#kap .op-tus.is-tutulu').count();
        await gonder('touchStart', [shift]);
        await gonder('touchEnd', []);
        expect(await yanan()).toBe(2);
        await gonder('touchStart', [shift]);
        await gonder('touchStart', [shift, soru]);
        expect(await yanan()).toBe(2);
        await gonder('touchEnd', []);
        expect(await yanan()).toBe(0);
        expect(await page.evaluate(() => window.__basilan)).toEqual(['f', 'j', '?', 'J', 'j', '?']);
    });

    test('ayarla: sayı sırası gizlenir; öğrenilmemiş tuş soluk, öğrenilen renkli; dokunmatik düzen 12 sütun, eller yok sayılır', async ({ page }) => {
        const oku = () => page.evaluate(() => ({
            sayi: getComputedStyle(document.querySelector('#kap [data-code="Digit1"]')).display !== 'none',
            solgun: [...document.querySelectorAll('#kap [data-code].is-solgun')].length,
            renkli: [...document.querySelectorAll('#kap [data-code]:not(.is-solgun):not(.is-pasif)')].map((d) => d.dataset.code).sort(),
        }));
        await page.evaluate(() => window.__ekran.ayarla({ sayi: false, ogrenilen: new Set(['f', 'j', ' ']) }));
        let r = await oku();
        expect(r.sayi).toBe(false);
        expect(r.renkli).toEqual(['KeyF', 'KeyJ', 'Space']);
        await page.evaluate(() => window.__ekran.ayarla({ sayi: true, ogrenilen: new Set(['f', 'J']) }));
        r = await oku();
        expect(r.sayi).toBe(true);
        expect(r.renkli, 'büyük harf öğrenildi → Shift de').toEqual(['KeyF', 'KeyJ', 'ShiftLeft', 'ShiftRight']);
        await page.evaluate(() => window.__ekran.ayarla({ sayi: false, ogrenilen: null, dokunmatik: true }));
        r = await oku();
        expect(r.solgun).toBe(0);
        const dar = await page.evaluate(() => {
            window.__ekran.vurgula('ğ');
            const k = (c) => document.querySelector(`#kap [data-code="${c}"]`);
            const y = (c) => Number(k(c).style.getPropertyValue('--x')) + Number(k(c).style.getPropertyValue('--w'));
            return { sonlar: ['BracketRight', 'Backslash', 'ShiftRight'].map(y), pasif: k('IntlBackslash').hidden };
        });
        expect(dar).toEqual({ sonlar: [12, 12, 12], pasif: true });
    });

    test('klavye gerçek Türkçe Q (105 tuş) biçiminde: 15 birim, sıra kaymaları, iki sıralı Enter, geniş sağ Shift, alt sıra; tablette de aynı', async ({ page }) => {
        const oku = () => page.evaluate(() => {
            const kap = document.getElementById('kap'), f = kap.querySelector('[data-code="KeyF"]').getBoundingClientRect(), u = f.width, sol = kap.querySelector('.op-ekran').getBoundingClientRect().left;
            const yer = (d) => { const r = d.getBoundingClientRect(); return [Math.round((r.left - sol) / u * 100) / 100, Math.round(r.width / u * 100) / 100]; };
            const g = (d) => d.getClientRects().length > 0;
            const tus = {};
            for (const c of ['Backquote', 'Equal', 'KeyQ', 'BracketRight', 'KeyA', 'Backslash', 'ShiftLeft', 'IntlBackslash', 'KeyZ', 'Slash', 'ShiftRight', 'Space']) tus[c] = yer(kap.querySelector('[data-code="' + c + '"]'));
            const islev = [...kap.querySelectorAll('.op-tus--islev')].filter(g).map((d) => [d.textContent, ...yer(d)]);
            const ust = kap.querySelector('.op-tus--enter-ust .op-tus__kapak').getBoundingClientRect(), alt = kap.querySelector('.op-tus--enter-alt .op-tus__kapak').getBoundingClientRect();
            const harf = [...kap.querySelectorAll('[data-code] .op-tus__kucuk')].filter(g).length;
            return { tus, islev, enterBitisik: alt.top <= ust.bottom && Math.abs(alt.right - ust.right) < 1, harf };
        });
        const BEKLENEN = {
            Backquote: [0, 1], Equal: [12, 1], KeyQ: [1.5, 1], BracketRight: [12.5, 1], KeyA: [1.75, 1], Backslash: [12.75, 1],
            ShiftLeft: [0, 1.25], IntlBackslash: [1.25, 1], KeyZ: [2.25, 1], Slash: [11.25, 1], ShiftRight: [12.25, 2.75], Space: [3.75, 6.25],
        };
        const ISLEV = [['Backspace', 13, 2], ['Tab', 0, 1.5], ['Enter', 13.5, 1.5], ['', 13.75, 1.25], ['Caps Lock', 0, 1.75], ['Ctrl', 0, 1.25], ['Win', 1.25, 1.25],
            ['Alt', 2.5, 1.25], ['Alt Gr', 10, 1.25], ['Win', 11.25, 1.25], ['Menü', 12.5, 1.25], ['Ctrl', 13.75, 1.25]];
        for (const ayar of [{ sayi: true }, { sayi: true, dokunmatik: true, tam: true }]) {
            await page.evaluate((a) => window.__ekran.ayarla(a), ayar);
            const r = await oku();
            expect(r.tus).toEqual(BEKLENEN);
            expect(r.islev).toEqual(ISLEV);
            expect(r.enterBitisik).toBe(true);
            expect(r.harf, 'gerçek klavyedeki gibi yalnız büyük harf').toBe(0);
        }
    });

    test('göz yormaz: hareket yok, yalnız sıradaki tuş dolu renkli, tuş yazıları ellerin üstünde', async ({ page }) => {
        const r = await page.evaluate(() => {
            window.__ekran.ayarla({ sayi: true, ogrenilen: null });
            const olc = (ch) => {
                window.__ekran.vurgula(ch);
                window.__ekran.yardim(true);
                const dolu = [...document.querySelectorAll('#kap [data-code]')].filter((d) => getComputedStyle(d.firstElementChild).backgroundColor === getComputedStyle(d).getPropertyValue('--p').trim().replace(/^#(..)(..)(..)$/, (m, a, b, c) => 'rgb(' + [a, b, c].map((x) => parseInt(x, 16)).join(', ') + ')')).map((d) => d.dataset.code);
                // Yazı ellerin üstünde kalsın: tuşta ve kapağında yığın bağlamı açan özellik yok
                const kapali = [...document.querySelectorAll('#kap .op-tus, #kap .op-tus__kapak')].filter((d) => { const s = getComputedStyle(d); return s.zIndex !== 'auto' || s.transform !== 'none' || s.opacity !== '1' || s.filter !== 'none'; }).length;
                const elZ = Number(getComputedStyle(document.querySelector('#kap .op-eller')).zIndex);
                const yaziZ = Math.min(...[...document.querySelectorAll('#kap .op-tus__kapak > span')].map((d) => Number(getComputedStyle(d).zIndex)));
                return { dolu, kapali, ustte: yaziZ > elZ };
            };
            const f = olc('f'), g = olc('Ğ');
            return { f, g, hareket: document.getAnimations().length };
        });
        expect(r.f).toEqual({ dolu: ['KeyF'], kapali: 0, ustte: true });
        expect(r.g.dolu.sort()).toEqual(['BracketLeft', 'ShiftLeft']);
        expect(r.g.kapali).toBe(0);
        expect(r.hareket).toBe(0);
    });

    test('goster: el ve klavye ayrı ayrı gizlenir; ikisi kapalıysa ekran hiç yer kaplamaz', async ({ page }) => {
        const gorunur = () => page.evaluate(() => {
            const kap = document.getElementById('kap');
            const g = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
            return { ekran: g(kap.querySelector('.op-ekran')), el: g(kap.querySelector('.op-eller')), tus: g(kap.querySelector('[data-code="KeyF"]')) };
        });
        expect(await gorunur()).toEqual({ ekran: true, el: true, tus: true });
        await page.evaluate(() => window.__ekran.goster({ el: false, klavye: true }));
        expect(await gorunur()).toEqual({ ekran: true, el: false, tus: true });
        await page.evaluate(() => window.__ekran.goster({ el: true, klavye: false }));
        expect(await gorunur()).toEqual({ ekran: true, el: true, tus: false });
        await page.evaluate(() => window.__ekran.goster({ el: false, klavye: false }));
        expect((await gorunur()).ekran).toBe(false);
        await page.evaluate(() => window.__ekran.goster({ el: true, klavye: true }));
        expect(await gorunur()).toEqual({ ekran: true, el: true, tus: true });
    });

    test('yokEt: DOM temizlenir, bekleyen söndürme zamanlayıcısı kopuk düğüme yazmaz, dinleyici kalmaz', async ({ page }) => {
        const r = await page.evaluate(async () => {
            const kap = document.getElementById('kap');
            const tus = kap.querySelector('[data-code="KeyA"]');
            window.__ekran.bas('a', true);
            window.__ekran.yokEt();
            const bos = kap.childNodes.length === 0;
            await new Promise((res) => setTimeout(res, 700));
            tus.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            return { bos, sinif: tus.className, basilan: window.__basilan.length };
        });
        expect(r.bos).toBe(true);
        expect(r.sinif).toContain('is-down');     // söndürme iptal edildi: kopuk düğüme dokunulmadı
        expect(r.basilan).toBe(0);
    });
});

opTest.describe('OnParmak — oyun modülü (tarayıcı)', () => {
    opTest('seçici → tanıtım (yanlış tuş geçirmez) → kutu alıştırması → sonuç şeridi; konsol hatası 0', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page);
        const oyun = opOyun(page);

        // Oyunun en başı: parmaklar yerine (F ve J'deki çizgi), Boşluk ile geçilir
        await expect(oyun).toHaveAttribute('data-mod', 'tanitim');
        await expect(oyun).toHaveAttribute('data-beklenen', ' ');
        await expect(page.locator('.op-tanitim__cumle')).toHaveText('F ve J tuşlarındaki küçük çizgiyi bul, işaret parmaklarını oraya koy. Hazır olunca Boşluk’a bas.');
        await page.keyboard.press('Space');
        // Tanıtım: f, sonra j; yanlış tuş ilerletmez ve sayılmaz, doğru tuş parlar
        await expect(oyun).toHaveAttribute('data-beklenen', 'f');
        await expect(page.locator('.op-tanitim__tus')).toHaveText('Ff');
        await expect(page.locator('.op-tanitim__cumle')).toContainText('sol işaret parmağınla');
        await page.evaluate(() => window.__opBas('j'));
        await expect(oyun).toHaveAttribute('data-beklenen', 'f');
        await expect(page.locator('.op-tus.is-yardim')).toHaveAttribute('data-code', 'KeyF');
        await page.evaluate(() => window.__opBas('f'));
        await expect(oyun).toHaveAttribute('data-beklenen', 'j');
        await expect(page.locator('.op-tanitim__cumle')).toContainText('sağ işaret parmağınla');
        await page.evaluate(() => window.__opBas('j'));

        // 1,2 sn "Şimdi alıştıralım" şeridi: basışlar yok sayılır
        await expect(oyun).toHaveAttribute('data-mod', 'serit');
        await expect(page.locator('.op-serit')).toContainText('Şimdi alıştıralım');
        await page.clock.runFor(1300);
        await expect(oyun).toHaveAttribute('data-mod', 'kutu');
        await expect(page.locator('.op-kutu')).toHaveCount(7);

        // Kutu: yanlış basış bekletir; kutuda YAZILACAK harf kalır, doğru tuş parlar, cümle parmağı söyler. Düzeltilen kutu ✓ almaz
        await page.evaluate(() => window.__opBas('d'));
        const ilk = page.locator('.op-kutu[data-i="0"]');
        await expect(ilk).toHaveClass(/is-yanlis/);
        await expect(ilk.locator('.op-kutu__harf')).toHaveText('f');
        await expect(page.locator('.op-tus.is-yardim')).toHaveAttribute('data-code', 'KeyF');
        await expect(page.locator('.op-yonerge')).toHaveText('F harfi burada: sol işaret parmağın.');
        await page.evaluate(() => window.__opBas('f'));
        await expect(ilk).toHaveClass(/is-duzeltildi/);
        await expect(ilk.locator('.op-kutu__tik')).toHaveCount(0);
        await expect(page.locator('.op-tus.is-yardim')).toHaveCount(0);
        await expect(page.locator('.op-yonerge')).toHaveText('Renkli tuşa, elin gösterdiği parmakla bas.');

        // Kalanı hatasız: 24 karakterde 1 yanlış → 23/24 = %95 → 3 yıldız (kutuda hız şartı yok; yanlış kutu bir kez sayılır)
        await opYaz(page, 'kutu');
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit')).toHaveClass(/is-acik/);
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm 1 tamam!');
        await expect(page.locator('.op-serit__alt')).toContainText('doğruluk %95');
        await expect(page.locator('.op-serit .op-yildiz.is-kazanildi')).toHaveCount(3);
        await page.clock.runFor(100);
        await expect(page.locator('.op-canli')).toContainText('3 üzerinden 3 yıldız');

        // Enter ilk 400 ms'de yok sayılır, sonra sıradaki bölüme geçirir
        await page.keyboard.press('Enter');
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
        await page.clock.runFor(400);
        await page.keyboard.press('Enter');
        await expect(oyun).toHaveAttribute('data-bolum', '2/' + OP_N);
        await expect(oyun).toHaveAttribute('data-mod', 'tanitim');
        await expect(oyun).toHaveAttribute('data-beklenen', ' ');
        errors.assertClean();
    });

    opTest('satır bölümü: canlı ölçüm, %80 altı "Bir daha deneyelim" + aynı bölüm baştan; Caps Lock açıkken basış sayılmaz', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page);
        await page.evaluate('GameEngine.startGame(OnParmak, 1)');   // dizge: test dosyasında oyun globalleri tanımsız (eslint)
        await opBolumSec(page, OP_ILK_SATIR);
        const oyun = opOyun(page);
        await expect(oyun).toHaveAttribute('data-bolum', OP_ILK_SATIR + '/' + OP_N);
        await expect(oyun).toHaveAttribute('data-mod', 'satir');
        await expect(page.locator('.op-olcum')).toBeHidden();

        // Caps Lock: uyarı görünür, basış sayılmaz (imleç ilerlemez); kapanınca yazma sürer
        await page.evaluate(() => window.__opBas('f', { caps: true }));
        await expect(page.locator('.op-caps')).toBeVisible();
        await expect(page.locator('.op-harf.is-imlec')).toHaveCount(1);
        expect(await page.locator('.op-harf.is-dogru, .op-harf.is-yanlis').count()).toBe(0);
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));
        await expect(page.locator('.op-caps')).toBeHidden();

        // Her harfte önce yanlış, sonra doğru tuş: imleç yanlışta bekler, ölçüm ilk basıştan sonra görünür
        await page.evaluate(() => window.__opBas('k'));
        await expect(page.locator('.op-olcum')).toBeVisible();
        await expect(page.locator('.op-harf').first()).toHaveClass(/is-yanlis/);
        await expect(page.locator('.op-harf').first()).toHaveClass(/is-imlec/);
        for (let i = 0; i < 80; i++) {
            const mod = await page.evaluate(() => {
                const r = document.querySelector('.op-oyun');
                if (r.dataset.mod === 'satir') { window.__opBas('k'); window.__opBas(r.dataset.beklenen); }
                return r.dataset.mod;
            });
            if (mod !== 'satir') break;
            await page.clock.runFor(300);
        }
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bir daha deneyelim');
        await expect(page.locator('.op-serit__alt')).toContainText('hedef %80');
        // Tekrar şeridinde hız gösterilmez (yalnız doğruluk ve hedef): ne şeritte ne arkadaki canlı ölçümde
        await expect(page.locator('.op-serit__alt')).not.toContainText('kelime/dk');
        await expect(page.locator('.op-olcum__oge--hiz')).toBeHidden();
        await expect(page.locator('.op-olcum__oge--dogruluk')).toBeVisible();
        await page.clock.runFor(100);
        await expect(page.locator('.op-canli')).not.toContainText('kelime');
        // ~2,5 sn sonra aynı bölüm baştan (tanıtım yok — satır bölümü), ölçüm sıfırlanır
        await page.clock.runFor(2500);
        await expect(oyun).toHaveAttribute('data-bolum', OP_ILK_SATIR + '/' + OP_N);
        await expect(oyun).toHaveAttribute('data-mod', 'satir');
        await expect(page.locator('.op-olcum')).toBeHidden();
        expect(await page.locator('.op-harf.is-yanlis').count()).toBe(0);
        errors.assertClean();
    });

    opTest('seçici: afişler ve biletler içerikten; ilk odak Başla; afiş kısmı seçer, bilet doğru bölümü ve başlığı açar', async ({ page, errors }) => {
        await opAc(page, 5);
        const oyun = opOyun(page);
        await expect(page.locator('.op-ilerleme__no')).toHaveText('Bölüm 5/' + OP_N);
        await expect(page.locator('.op-ilerleme__ad')).toHaveText(OP_BOLUMLER[4].ad);
        await expect(oyun).toHaveAttribute('data-kisim', '1');
        await expect(oyun).toHaveAttribute('data-tur', OP_BOLUMLER[4].tur);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(1);

        // Afişler ve biletler içerik dizisinden türer; yalnız seçili kısmın biletleri görünür
        await page.evaluate('GameEngine.startGame(OnParmak, 1)');
        await expect(opPicker(page)).toBeVisible();
        await expect(page.locator('.op-picker__kart')).toHaveCount(OP_ICERIK.length);
        await expect(page.locator('.op-picker__bolum')).toHaveCount(OP_N);
        await expect(page.locator('.op-picker__bolum:visible')).toHaveCount(OP_ICERIK[0].bolumler.length);
        await expect(page.locator('.op-picker__kisim')).toBeFocused();
        const k3 = page.locator('.op-picker__kart[data-kisim="3"]');
        await k3.click();
        await expect(k3).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('.op-picker__kart[aria-pressed="true"]')).toHaveCount(1);
        await expect(page.locator('.op-picker__bolum:visible')).toHaveCount(OP_ICERIK[2].bolumler.length);
        await expect(page.locator('.op-picker__secili')).toContainText(OP_ICERIK[2].ad);
        // Başla (ya da seçili afişe ikinci tıklama) kısmın ilk bölümünü açar
        await page.locator('.op-picker__kisim').click();
        await expect(oyun).toHaveAttribute('data-kisim', '3');
        await page.evaluate('GameEngine.startGame(OnParmak, 1)');
        await k3.dblclick();
        await expect(oyun).toHaveAttribute('data-kisim', '3');
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(3);
        errors.assertClean();
    });

    opTest('satır: yanlışta imleç bekler, doğru tuş parlar; doğru harf düzeltir; canlı hız/doğruluk; Backspace ve Enter sayılmaz', async ({ page, errors }) => {
        opTest.setTimeout(60000);
        await opAc(page, OP_ILK_SATIR);
        const oyun = opOyun(page);
        await expect(oyun).toHaveAttribute('data-mod', 'satir');

        // Backspace / Enter / Numpad: ne ilerler ne sayılır (ölçüm başlamaz)
        await page.evaluate(() => {
            window.__opTus('Backspace', 'Backspace');
            window.__opTus('Enter', 'Enter');
            window.__opTus('4', 'Numpad4');
        });
        await expect(page.locator('.op-olcum')).toBeHidden();
        expect(await page.locator('.op-harf.is-dogru, .op-harf.is-yanlis').count()).toBe(0);
        await expect(page.locator('.op-harf').first()).toHaveClass(/is-imlec/);

        // Yanlış basış: harf işaretlenir, imleç BEKLER, doğru tuş parlar, ölçüm %0; ikinci yanlış ayrıca sayılmaz
        const harf = (i) => page.locator('.op-harf').nth(i);
        const hedef0 = await oyun.getAttribute('data-beklenen');
        await page.evaluate(() => { window.__opBas('z'); window.__opBas('z'); });
        await expect(harf(0)).toHaveClass(/is-yanlis/);
        await expect(harf(0)).toHaveClass(/is-imlec/);
        await expect(oyun).toHaveAttribute('data-beklenen', hedef0);
        const kod = await page.evaluate((c) => window.KlavyeDizilim.tusOf(c).code, hedef0);
        await expect(page.locator('.op-tus.is-yardim')).toHaveAttribute('data-code', kod);
        await expect(page.locator('.op-yonerge')).toHaveClass(/is-yardim/);
        await expect(page.locator('.op-olcum')).toBeVisible();
        await expect(page.locator('.op-olcum__deger').nth(1)).toHaveText('%0');

        // Doğru harf: düzeldi, imleç yürür, yardım söner. Sonraki doğru: doğruluk 1/2 = %50; hız 2 karakter / 1,1 sn = 21,8 → 21
        await page.evaluate((ch) => window.__opBas(ch), hedef0);
        await expect(harf(0)).toHaveClass(/is-duzeltildi/);
        await expect(harf(1)).toHaveClass(/is-imlec/);
        await expect(page.locator('.op-tus.is-yardim')).toHaveCount(0);
        await expect(page.locator('.op-yonerge')).not.toHaveClass(/is-yardim/);
        await page.clock.runFor(1100);
        await page.evaluate(() => window.__opBas(document.querySelector('.op-oyun').dataset.beklenen));
        await expect(harf(1)).toHaveClass(/is-dogru/);
        await expect(page.locator('.op-olcum__deger').nth(1)).toHaveText('%50');
        await expect(page.locator('.op-olcum__deger').first()).toHaveText('21');

        // Yazma sırasında Backspace/Enter hâlâ sayılmaz
        await page.evaluate(() => { window.__opTus('Backspace', 'Backspace'); window.__opTus('Enter', 'Enter'); });
        await expect(page.locator('.op-olcum__deger').nth(1)).toHaveText('%50');
        await expect(harf(2)).toHaveClass(/is-imlec/);
        errors.assertClean();
    });

    opTest('sonuç şeridi page.clock ile kendiliğinden geçer (2,5 sn) ve sıradaki bölüm başlar', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_ILK_SATIR);
        const oyun = opOyun(page);
        await opYaz(page, 'satir', 100);
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
        await expect(page.locator('.op-serit')).toHaveClass(/is-acik/);
        await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + OP_ILK_SATIR + ' tamam!');
        expect(await page.evaluate(() => Progress.getLevelStars('on-parmak', 1)), 'yıldız bölüm geçilince yazılır, kısmın bitmesi beklenmez').toBe(1);
        // Sonuç hızı Math.floor ile (ham değer kararda): n karakter, basışlar arası 100 ms → (n/5) / ((n−1)·100 ms)
        const n = OP_BOLUMLER[OP_ILK_SATIR - 1].metin.length;
        const hizHam = (n / 5) / (((n - 1) * 100) / 60000);
        expect(hizHam % 1).not.toBe(0);
        await expect(page.locator('.op-serit__alt')).toContainText(Math.floor(hizHam) + ' kelime/dk');
        await page.clock.runFor(2400);
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');             // henüz kalkmadı
        await page.clock.runFor(150);
        await expect(oyun).toHaveAttribute('data-bolum', (OP_ILK_SATIR + 1) + '/' + OP_N);
        await expect(page.locator('.op-serit')).not.toHaveClass(/is-acik/);
        errors.assertClean();
    });

    opTest('son bölüm → kutlama katmanı açılır; "Tekrar Oyna" (gerçek düğme) seçiciyi açar', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_N);
        const oyun = opOyun(page);
        await opYaz(page, OP_BOLUMLER[OP_N - 1].tur, 100);           // son bölüm (oyun ya da satır)
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
        expect(await opOverlayAcik(page)).toBe(false);
        await page.clock.runFor(400);
        await page.keyboard.press('Enter');                                   // Enter şeridi geçer
        await expect(oyun).toHaveAttribute('data-mod', 'bitti');
        await page.clock.runFor(500);                                         // motor 400 ms sonra katmanı açar
        await expect.poll(() => opOverlayAcik(page)).toBe(true);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(OP_ICERIK.length);
        expect(await page.evaluate((n) => Progress.getLevelStars('on-parmak', n), OP_ICERIK.length)).toBeGreaterThan(0);
        await page.locator('#btn-replay').click();
        await expect(opPicker(page)).toBeVisible();
        expect(await opOverlayAcik(page)).toBe(false);
        errors.assertClean();
    });

    opTest('Caps Lock açıkken doğru tuş bile sayılmaz (kutu); kapanınca yazma sürer', async ({ page, errors }) => {
        await opAc(page, OP_ILK_VIRGUL);
        const oyun = opOyun(page);
        await page.evaluate(() => { window.__opType('i', 'tr'); window.__opType(',', 'tr'); });   // tanıtım
        await page.clock.runFor(1300);
        await expect(oyun).toHaveAttribute('data-mod', 'kutu');
        const hedef = await oyun.getAttribute('data-beklenen');
        await page.evaluate((ch) => window.__opType(ch, 'tr', { caps: true }), hedef);
        await expect(page.locator('.op-caps')).toBeVisible();
        await expect(page.locator('.op-kutu[data-i="0"]')).toHaveClass(/is-etkin/);
        await expect(page.locator('.op-kutu[data-i="0"]')).not.toHaveClass(/is-(yanlis|dogru|duzeltildi)/);
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));
        await expect(page.locator('.op-caps')).toBeHidden();
        await page.evaluate((ch) => window.__opType(ch, 'tr'), hedef);
        await expect(page.locator('.op-kutu[data-i="0"]')).toHaveClass(/is-dogru/);
        errors.assertClean();
    });

    opTest('İngilizce dizilim (TR kapak): kapaktaki tuş doğru, yanlış fiziksel tuş yanlış, Numpad yok sayılır', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_ILK_VIRGUL);
        const oyun = opOyun(page);

        // Tanıtım: i ("'" tuşu), sonra virgül (\ tuşu). Comma tuşu (e.key ',') virgül DEĞİL: Türkçe ö konumu
        await expect(oyun).toHaveAttribute('data-beklenen', 'i');
        await page.evaluate(() => window.__opType('i', 'us'));
        await expect(oyun).toHaveAttribute('data-beklenen', ',');
        await page.evaluate(() => window.__opTus(',', 'Comma'));
        await expect(oyun).toHaveAttribute('data-beklenen', ',');            // yanlış fiziksel tuş: ilerlemedi
        await page.evaluate(() => window.__opTus('4', 'Numpad4'));           // Numpad: yok sayıldı
        await page.evaluate(() => window.__opTus(',', 'NumpadComma'));
        await expect(oyun).toHaveAttribute('data-beklenen', ',');
        await page.evaluate(() => window.__opType(',', 'us'));
        await expect(oyun).toHaveAttribute('data-mod', 'serit');
        await page.clock.runFor(1300);
        await expect(oyun).toHaveAttribute('data-mod', 'kutu');

        // Kutu: Comma tuşu = ö → yanlış (ekranda ö tuşu işaretlenir); Numpad sayılmaz
        await page.evaluate(() => { window.__opTus('4', 'Numpad4'); window.__opTus(',', 'NumpadComma'); });
        await expect(page.locator('.op-kutu[data-i="0"]')).not.toHaveClass(/is-yanlis/);
        const isaretli = await page.evaluate(() => {
            window.__opTus(',', 'Comma');
            return [...document.querySelectorAll('.op-tus.is-yanlis')].map((t) => t.querySelector('.op-tus__kucuk').textContent);
        });
        expect(isaretli).toEqual(['ö']);
        await expect(page.locator('.op-kutu[data-i="0"]')).toHaveClass(/is-yanlis/);

        // Kalanı İngilizce dizilimde doğru tuşlarla: bölüm biter
        await opYaz(page, 'kutu', 0, 'us');
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
        errors.assertClean();
    });

    opTest('ekran klavyesine dokunma = basış (tanıtımda ve kutuda); yanlış tuş sayılmaz', async ({ page, errors }) => {
        await opAc(page);
        const oyun = opOyun(page);
        const dokun = (code) => page.locator('.op-ekran-kap [data-code="' + code + '"]').dispatchEvent('pointerdown', { button: 0, pointerId: 5, pointerType: 'touch' }).then(() => page.locator('.op-ekran-kap [data-code="' + code + '"]').dispatchEvent('pointerup', { button: 0, pointerId: 5, pointerType: 'touch' }));
        await dokun('Space');
        await expect(oyun).toHaveAttribute('data-beklenen', 'f');
        await dokun('KeyA');                                                  // yanlış tuş
        await expect(oyun).toHaveAttribute('data-beklenen', 'f');
        await dokun('KeyF');
        await expect(oyun).toHaveAttribute('data-beklenen', 'j');
        await dokun('KeyJ');
        await expect(oyun).toHaveAttribute('data-mod', 'serit');
        await page.clock.runFor(1300);
        await expect(oyun).toHaveAttribute('data-mod', 'kutu');
        const kod = await page.evaluate((ch) => window.KlavyeDizilim.tusOf(ch).code, await oyun.getAttribute('data-beklenen'));
        await dokun(kod);
        await expect(page.locator('.op-kutu[data-i="0"]')).toHaveClass(/is-dogru/);
        // Ekranda açık kalan Shift gerçek klavyenin ilk tuşunda söner, basış doğru sayılır
        const yanan = page.locator('.op-ekran-kap .op-tus.is-tutulu');
        await dokun('ShiftLeft');
        await expect(yanan).toHaveCount(2);
        await page.keyboard.press(await page.evaluate((ch) => window.KlavyeDizilim.tusOf(ch).code, await oyun.getAttribute('data-beklenen')));
        await expect(yanan).toHaveCount(0);
        await expect(page.locator('.op-kutu[data-i="1"]')).toHaveClass(/is-dogru/);
        errors.assertClean();
    });

    opTest('Shift bölümü ekrana dokunarak: tanıtım doğru parmağı söyler, cümle 320 ve 390 px\'te sığar, kutuya büyük harf yazılır', async ({ page, errors }) => {
        const no = opNo((b) => b.yeniShift === 'sol');
        const oyun = opOyun(page);
        const dokun = (code) => page.locator('.op-ekran-kap [data-code="' + code + '"]').dispatchEvent('pointerdown', { button: 0, pointerId: 5, pointerType: 'touch' }).then(() => page.locator('.op-ekran-kap [data-code="' + code + '"]').dispatchEvent('pointerup', { button: 0, pointerId: 5, pointerType: 'touch' }));
        await opAc(page, no);
        await expect(oyun).toHaveAttribute('data-beklenen', 'Shift');
        await dokun('ShiftRight');                                            // yanlış yan: geçirmez
        await expect(oyun).toHaveAttribute('data-beklenen', 'Shift');
        await dokun('ShiftLeft');
        await expect(oyun).toHaveAttribute('data-beklenen', 'J');
        await expect(page.locator('.op-tanitim__cumle')).toHaveText('Sol serçe parmağınla Shift’i tut, J tuşuna sağ işaret parmağınla bas.');
        for (const en of [320, 390]) {
            await page.setViewportSize({ width: en, height: 780 });
            const r = await page.evaluate(() => {
                const k = (s) => document.querySelector(s).getBoundingClientRect();
                const s = k('.op-sahne'), t = k('.op-tanitim__tus'), c = k('.op-tanitim__cumle');
                return { ust: t.top - s.top, alt: s.bottom - c.bottom, sol: c.left - s.left, sag: s.right - c.right, arasi: c.top - t.bottom, tasma: document.documentElement.scrollWidth - innerWidth };
            });
            for (const y of ['ust', 'alt', 'sol', 'sag', 'arasi']) expect(r[y], en + ' px, ' + y).toBeGreaterThanOrEqual(4);
            expect(r.tasma, en + ' px, yana taşma').toBeLessThanOrEqual(0);
        }
        for (const ch of OP_BOLUMLER[no - 1].yeni) {
            await expect(oyun).toHaveAttribute('data-beklenen', ch);
            await dokun('ShiftLeft');
            await dokun(await page.evaluate((c) => window.KlavyeDizilim.tusOf(c).code, ch));
        }
        await page.clock.runFor(1300);
        await expect(oyun).toHaveAttribute('data-mod', 'kutu');
        const ilk = await oyun.getAttribute('data-beklenen');
        await dokun('ShiftRight');
        await dokun(await page.evaluate((c) => window.KlavyeDizilim.tusOf(c).code, ilk));
        await expect(page.locator('.op-kutu[data-i="0"]')).toHaveClass(/is-dogru/);
        errors.assertClean();
    });

    opTest('hub\'a dönüşte document keydown dinleyicisi açılış öncesine döner (sızıntı yok)', async ({ page, errors }) => {
        await page.clock.install({ time: new Date('2026-10-19T09:00:00Z') });
        await page.goto('/?oyun=' + OP_SLUG);
        await expect(opPicker(page)).toBeVisible();
        // İlk tuş vuruşu mobile-utils'in tek seferlik yakalayıcısını (capture) söker; taban çizgisi ondan SONRA alınır
        await page.keyboard.press('Shift');
        const once = await page.evaluate(() => window.__opKeydownSayisi());
        await page.keyboard.press('Enter');                                   // Kısım 1 baştan: oyun dinleyicisi kurulur
        await expect(opOyun(page)).toHaveAttribute('data-bolum', '1/' + OP_N);
        expect(await page.evaluate(() => window.__opKeydownSayisi())).toBeGreaterThan(once);
        await page.locator('#game-home').click();
        await page.clock.fastForward(1000);
        await expect(page.locator('#hub')).toBeVisible();
        expect(await page.evaluate(() => window.__opKeydownSayisi())).toBe(once);
        errors.assertClean();
    });

    // Spec §8 "yazma odağı kaybolursa tıklama/tuş geri getirir": fareyle odaklanmış araç çubuğu düğmesi yazılabilir
    // tuşu yutmaz (odak bırakılır, basış sayılır; Boşluk düğmeyi tetiklemez). Klavyeyle odaklanmış düğmede Tab/Enter tarayıcının.
    opTest('odak kaçışı: fareyle tıklanan tam ekran düğmesinden sonra f sayılır, Boşluk düğmeyi tetiklemez', async ({ page, errors }) => {
        await opAc(page);
        const oyun = opOyun(page);
        const kap = page.locator('#game-container');
        await page.keyboard.press('Space');
        await expect(oyun).toHaveAttribute('data-beklenen', 'f');
        await page.locator('#game-fullscreen').click();                       // fareyle: üst çubuk odağı almaz (js/app.js)
        await expect(kap).toHaveClass(/is-fullscreen/);
        await expect(page.locator('#game-fullscreen')).not.toBeFocused();
        await page.keyboard.press('f');
        await expect(oyun).toHaveAttribute('data-beklenen', 'j');

        // Tekrar fareyle bas; Boşluk (beklenen değil → tanıtımda yanlış, sayılmaz) düğmeyi tetiklememeli
        await page.locator('#game-fullscreen').click();
        await expect(kap).not.toHaveClass(/is-fullscreen/);
        await page.keyboard.press('Space');
        await expect(kap).not.toHaveClass(/is-fullscreen/);
        await expect(oyun).toHaveAttribute('data-beklenen', 'j');

        // Oyun içindeki El düğmesine fareyle tıklama da yazmayı durdurmaz
        await page.locator('.op-dugme').first().click();
        await page.keyboard.press('j');
        await expect(oyun).toHaveAttribute('data-mod', 'serit');
        errors.assertClean();
    });

    opTest('odak kaçışı: klavyeyle (Tab) odaklanan düğmede Enter düğmeyi etkinleştirir, oyun yutmaz', async ({ page, errors }) => {
        await opAc(page);
        const elDugme = page.locator('.op-dugme').first();
        await expect(elDugme).toHaveAttribute('aria-pressed', 'true');
        await elDugme.focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');                               // klavye etkileşimi → :focus-visible
        await expect(elDugme).toBeFocused();
        expect(await elDugme.evaluate((b) => b.matches(':focus-visible'))).toBe(true);
        await page.keyboard.press('Enter');
        await expect(elDugme).toHaveAttribute('aria-pressed', 'false');
        await expect(elDugme).toBeFocused();
        errors.assertClean();
    });

    // Yerleşim kararlılığı: bölüm türü (tanıtım / kutu / satır) ve Caps uyarısı klavyeyi dikeyde oynatmaz
    for (const [ad, vp] of [['masaüstü 1366×768', { width: 1366, height: 768 }], ['telefon 375×812', { width: 375, height: 812 }]]) {
        opTest('yerleşim: tanıtım, kutu, satır ve Caps uyarısında klavyenin üstü aynı (±2 px) — ' + ad, async ({ page, errors }) => {
            opTest.setTimeout(60000);
            await page.setViewportSize(vp);
            const ust = () => page.locator('.op-ekran').evaluate((s) => s.getBoundingClientRect().top);
            await opAc(page);
            const oyun = opOyun(page);
            await expect(oyun).toHaveAttribute('data-mod', 'tanitim');
            const t0 = await ust();
            await page.evaluate(() => { window.__opBas(' '); window.__opBas('f'); window.__opBas('j'); });
            await page.clock.runFor(1300);
            await expect(oyun).toHaveAttribute('data-mod', 'kutu');
            expect(Math.abs((await ust()) - t0)).toBeLessThanOrEqual(2);
            await page.evaluate(() => window.__opBas('f', { caps: true }));
            await expect(page.locator('.op-caps')).toBeVisible();
            expect(Math.abs((await ust()) - t0)).toBeLessThanOrEqual(2);
            await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: false }));

            await page.evaluate('GameEngine.startGame(OnParmak, 1)');
            await opBolumSec(page, OP_ILK_SATIR);
            await expect(oyun).toHaveAttribute('data-mod', 'satir');
            expect(Math.abs((await ust()) - t0)).toBeLessThanOrEqual(2);
            await page.evaluate(() => window.__opBas('f', { caps: true }));
            await expect(page.locator('.op-caps')).toBeVisible();
            expect(Math.abs((await ust()) - t0)).toBeLessThanOrEqual(2);

            // Caps uyarısı açıkken de ekran (klavye + eller) görünüm alanına sığar; yatay taşma yok
            const r = await page.locator('.op-ekran').evaluate((s) => {
                const b = s.getBoundingClientRect();
                return { alt: b.bottom, sol: b.left, sag: b.right, gen: innerWidth, yuk: innerHeight, kaydir: document.documentElement.scrollWidth };
            });
            expect(r.alt).toBeLessThanOrEqual(r.yuk + 1);
            expect(r.sol).toBeGreaterThanOrEqual(0);
            expect(r.sag).toBeLessThanOrEqual(r.gen);
            expect(r.kaydir).toBeLessThanOrEqual(r.gen);
            errors.assertClean();
        });
    }

    opTest('telefon (375 px): dokunmatik düzen — eller yok, tuşlar ekranı doldurur; Klavye düğmesi başlıkla aynı satırda, adı erişilebilir', async ({ page, errors }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await opAc(page, OP_ILK_SATIR);
        await expect(opOyun(page)).toHaveClass(/op-oyun--dar/);
        await expect(page.locator('.op-eller')).toBeHidden();
        const ilerleme = await page.locator('.op-ilerleme__no').boundingBox();
        await expect(page.locator('.op-dugme:visible'), 'el gösterilmediği için El düğmesi de yok').toHaveCount(1);
        const d = page.locator('.op-dugme:visible');
        await expect(d).toHaveAccessibleName('Klavye');
        const b = await d.boundingBox();
        expect(b.width).toBeGreaterThanOrEqual(44);                           // dokunma hedefi
        const orta = b.y + b.height / 2;                                      // aynı satır: düğmenin ortası başlığın dikey aralığında
        expect(orta).toBeGreaterThan(ilerleme.y);
        expect(orta).toBeLessThan(ilerleme.y + ilerleme.height);
        const t = await page.locator('.op-tus[data-code]:visible').evaluateAll((d2) => d2.map((x) => x.getBoundingClientRect()).map((r) => ({ sol: r.left, sag: r.right, en: r.width, boy: r.height })));
        expect(Math.min(...t.map((x) => x.sol))).toBeLessThanOrEqual(8);
        expect(Math.max(...t.map((x) => x.sag))).toBeGreaterThanOrEqual(375 - 8);
        expect(Math.min(...t.map((x) => x.en)), 'en dar tuş (alt sıra: Shift yazısı sığsın diye harfler biraz dar)').toBeGreaterThanOrEqual(27);
        expect(Math.min(...t.map((x) => x.boy)), 'en alçak tuş').toBeGreaterThanOrEqual(44);
        errors.assertClean();
    });

    opTest('Caps duyurusu sonuç duyurusunu ezmez: sonuç metni korunur, Caps bilgisi eklenir', async ({ page, errors }) => {
        opTest.setTimeout(60000);
        await opAc(page, OP_ILK_SATIR);
        const oyun = opOyun(page);
        await opYaz(page, 'satir', 100);
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
        await page.clock.runFor(100);
        await expect(page.locator('.op-canli')).toContainText('Bölüm ' + OP_ILK_SATIR + ' tamam');
        await page.evaluate(() => window.__opTus('CapsLock', 'CapsLock', { caps: true }));
        await page.clock.runFor(100);
        await expect(page.locator('.op-canli')).toContainText('Bölüm ' + OP_ILK_SATIR + ' tamam');
        await expect(page.locator('.op-canli')).toContainText('Büyük harf kilidi açık');
        errors.assertClean();
    });

    // Her kısım tek akış (kısım başına bir test → paralel): seçicide kısmın ilk bölümü, sonra kısmın son bölümüne dek;
    // metinler içerikten (ekrandaki kutu/satır metni = içerik metni), her bölüm sonu "Bölüm N tamam!", son kısımda kutlama
    // katmanı, diğerlerinde sıradaki kısmın ilk bölümü. Hız 0 (sahte saat durur) → satırda 2, kutu ve oyunda 3 yıldız.
    OP_ICERIK.forEach((kisim, ki) => {
    const ilk = OP_BOLUMLER.findIndex((b) => b.kisim === ki);
    const son = ilk + kisim.bolumler.length;      // dışlayan
    opTest('Kısım ' + (ki + 1) + ' (' + kisim.ad + ') tek akış: bölüm ' + (ilk + 1) + ' → ' + son + '; tanıtım, kutu, satır ve oyun içerikten', async ({ page, errors }) => {
        opTest.setTimeout(180000);
        await opAc(page, ilk + 1);
        const oyun = opOyun(page);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(ki + 1);
        for (let i = ilk; i < son; i++) {
            const b = OP_BOLUMLER[i];
            await expect(oyun).toHaveAttribute('data-bolum', (i + 1) + '/' + OP_N);
            await expect(page.locator('.op-ilerleme__ad')).toHaveText(b.ad);
            if (b.tur === 'kutu') {
                // Shift tanıtımı (Kısım 4): ÖNCE tek Shift ekranı; örnek büyük harfle Shift tuşu ve karşı serçe yanar
                if (b.yeniShift) {
                    const kod = b.yeniShift === 'sol' ? 'ShiftLeft' : 'ShiftRight';
                    await expect(oyun).toHaveAttribute('data-mod', 'tanitim');
                    await expect(oyun).toHaveAttribute('data-beklenen', 'Shift');
                    await expect(page.locator('.op-tanitim__tus')).toHaveText('Shift');
                    await expect(page.locator('[data-code="' + kod + '"].is-hedef')).toHaveCount(1);
                    // Yanlış Shift ilerletmez
                    await page.evaluate((k) => window.__opTus('Shift', k), b.yeniShift === 'sol' ? 'ShiftRight' : 'ShiftLeft');
                    await expect(oyun).toHaveAttribute('data-beklenen', 'Shift');
                    await page.evaluate((k) => window.__opTus('Shift', k), kod);
                }
                if (i === 0) {                                                // oyunun başı: parmaklar yerine
                    await expect(oyun).toHaveAttribute('data-beklenen', ' ');
                    await page.evaluate(() => window.__opBas(' '));
                }
                // Tanıtım: yeni tuşlar sırayla, içerikteki sırada (yeni yoksa tanıtım da yok)
                for (const ch of b.yeni || []) {
                    await expect(oyun).toHaveAttribute('data-mod', 'tanitim');
                    await expect(oyun).toHaveAttribute('data-beklenen', ch);
                    await page.evaluate((c) => window.__opBas(c), ch);
                }
                if ((b.yeni || []).length) {
                    await expect(oyun).toHaveAttribute('data-mod', 'serit');
                    await page.clock.runFor(1300);
                }
                await expect(oyun).toHaveAttribute('data-mod', 'kutu');
                const ilkSayfa = await page.locator('.op-kutu .op-kutu__harf').allTextContents();
                expect(ilkSayfa.join('')).toBe(b.metin.slice(0, 7).split(' ').join('␣'));
            } else if (b.tur === 'oyun') {
                // Oyun bölümü: sahnedeki harfler/kelime içerikten, sıra korunur; ilk hedef ilk harf
                await expect(oyun).toHaveAttribute('data-mod', 'oyun');
                if (b.oyun === 'balon') {
                    const harfler = await page.locator('.op-balon__b[data-harf]').evaluateAll((d) => d.map((g) => g.dataset.harf));
                    expect(harfler.join('')).toBe(b.metin);
                } else if (b.oyun === 'baloncuk') {
                    // Fener Gecesi: başta iki baloncuk, metnin ilk iki kelimesi (sırayla); en acil = ilk kelime
                    const k = b.metin.split(' ');
                    await expect(page.locator('.op-baloncuk__b')).toHaveCount(2);
                    expect(await page.locator('.op-baloncuk__b').evaluateAll((d) => d.map((g) => g.dataset.kelime))).toEqual(k.slice(0, 2));
                } else if (b.oyun === 'elma') {
                    // Peynir Nöbeti: başta iki fare, metnin ilk iki kelimesi (doğuş sırasıyla); ilki görünür, ikincisi girişte
                    const k = b.metin.split(' ');
                    const s = page.locator('.op-elma__s[data-sira]');
                    await expect(s).toHaveCount(2);
                    const kelimeler = await s.evaluateAll((d) => d.sort((a, c) => a.dataset.sira - c.dataset.sira).map((g) => g.dataset.kelime));
                    expect(kelimeler).toEqual(k.slice(0, 2));
                } else {
                    // Canavar: ilk kelime kutularda (+ Boşluk kutusu), güç çubuğu = kelime sayısı
                    const ilk = b.metin.split(' ')[0];
                    await expect(page.locator('.op-canavar__kutu:not(.op-canavar__kutu--bosluk)')).toHaveText([...ilk]);
                    await expect(page.locator('.op-canavar__dilim.is-dolu')).toHaveCount(b.metin.split(' ').length);
                }
                await expect(oyun).toHaveAttribute('data-beklenen', b.metin[0]);
            } else {
                await expect(oyun).toHaveAttribute('data-mod', 'satir');
                const yazi = await page.locator('.op-satirlar .op-harf').allTextContents();
                expect(yazi.join('')).toBe(b.metin);
            }
            // Hatasız yaz (tek evaluate: hızlı). Çok hedefli oyunda yeni doğan hedef önce görünmeli → saatli yazıcı
            if (b.tur === 'oyun' && (b.oyun === 'baloncuk' || b.oyun === 'elma')) await opCokYaz(page, 300);
            else await page.evaluate((m) => {
                const r = document.querySelector('.op-oyun');
                for (let n = 0; n < 400 && r.dataset.mod === m && r.dataset.beklenen; n++) window.__opBas(r.dataset.beklenen);
            }, b.tur);
            await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
            await expect(page.locator('.op-serit__baslik')).toHaveText('Bölüm ' + (i + 1) + ' tamam!');
            // satırda hız şartı (sahte saat → hız 0) 3. yıldızı tutar; kutu ve oyunda hız şartı yok
            await expect(page.locator('.op-serit .op-yildiz.is-kazanildi')).toHaveCount(b.tur === 'satir' ? 2 : 3);
            if (i < son - 1) await page.clock.runFor(2600);
        }
        expect(await opOverlayAcik(page)).toBe(false);
        if (ki === OP_ICERIK.length - 1) {
            await page.clock.runFor(2600);
            await expect(oyun).toHaveAttribute('data-mod', 'bitti');
            await page.clock.runFor(500);
            await expect.poll(() => opOverlayAcik(page)).toBe(true);
        } else {
            // Kısım şeridi → sıradaki kısmın ilk bölümü (katman açılmaz)
            await page.clock.runFor(2600);
            await page.clock.runFor(2900);
            await expect(oyun).toHaveAttribute('data-kisim', String(ki + 2));
            await expect(oyun).toHaveAttribute('data-bolum', (son + 1) + '/' + OP_N);
            expect(await opOverlayAcik(page)).toBe(false);
        }
        expect(await page.evaluate((n) => Progress.getLevelStars('on-parmak', n), ki + 1)).toBeGreaterThan(0);
        errors.assertClean();
    });
    });
});

opTestBilinmez.describe('OnParmak — bilinmeyen oyun adı (güvenlik notu)', () => {
    opTestBilinmez('miras ad ("constructor") ve olmayan oyun: console.error + bölüm atlanır, akış satıra geçer; sayfa hatası yok', async ({ page }) => {
        const hatalar = [], sayfa = [];
        page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
        page.on('pageerror', (e) => sayfa.push(String(e)));
        const N = OP_SON + 3;
        await page.clock.install({ time: new Date('2026-10-19T09:00:00Z') });
        await page.goto('/?oyun=' + OP_SLUG);
        await expect(opPicker(page)).toBeVisible();
        await opBolumSec(page, OP_SON + 1);
        await expect(opOyun(page)).toHaveAttribute('data-bolum', N + '/' + N);
        await expect(opOyun(page)).toHaveAttribute('data-mod', 'satir');
        await expect(page.locator('.op-mini')).toHaveCount(0);
        expect(hatalar.filter((t) => /bilinmeyen oyun "constructor"/.test(t))).toHaveLength(1);
        expect(hatalar.filter((t) => /bilinmeyen oyun "yok"/.test(t))).toHaveLength(1);
        expect(sayfa).toEqual([]);
    });
});

// Kısım geçişi GERÇEK veriyle (Adım 3; yamasız): Kısım 1'in son bölümü bitince katman açılmaz, araç çubuğu 2. seviye,
// Kısım 2'nin ilk bölümü başlar; seçicide son kısım kartı → motor son seviye.
opTest.describe('OnParmak — kısım geçişi (gerçek içerik)', () => {
    opTest('Kısım 1 bitince katman AÇILMAZ: araç çubuğu 2. seviye, yıldız kaydı, Kısım 2 başlar; seçici Kısım 7 kartı → seviye 7', async ({ page, errors }) => {
        opTest.setTimeout(90000);
        await opAc(page, OP_SON);
        const oyun = opOyun(page);
        expect(await page.evaluate(() => GameEngine.getCurrentGame().levels.length)).toBe(OP_ICERIK.length);
        await opYaz(page, OP_BOLUMLER[OP_SON - 1].tur, 100);         // Kısım 1'in son bölümü (oyun ya da satır)
        await expect(oyun).toHaveAttribute('data-mod', 'sonuc');
        await page.clock.runFor(2600);                                         // şerit geçer → kısım biter → onLevelUp
        expect(await opOverlayAcik(page)).toBe(false);
        await expect(page.locator('#toolbar-level .level-dot').nth(1)).toHaveClass(/active/);
        await expect(page.locator('#toolbar-level .level-dot').nth(0)).toHaveClass(/done/);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(2);
        expect(await page.evaluate(() => Progress.getLevelStars('on-parmak', 1))).toBeGreaterThan(0);
        await expect(page.locator('.op-serit__baslik')).toContainText('tamam');
        await page.clock.runFor(2900);                                         // geçiş şeridi → Kısım 2'nin ilk bölümü
        await expect(oyun).toHaveAttribute('data-kisim', '2');
        await expect(oyun).toHaveAttribute('data-bolum', (OP_SON + 1) + '/' + OP_N);
        await expect(page.locator('.op-ilerleme__ad')).toHaveText(OP_ICERIK[1].bolumler[0].ad);
        expect(await opOverlayAcik(page)).toBe(false);

        // Seçici: son kısım kartı → motor seviyesi 7, kısmın ilk bölümü
        const k7 = OP_ICERIK.length;
        const k7Ilk = OP_BOLUMLER.findIndex((b) => b.kisim === k7 - 1) + 1;
        await page.evaluate('GameEngine.startGame(OnParmak, 1)');
        await expect(opPicker(page)).toBeVisible();
        await expect(page.locator('.op-picker__kart')).toHaveCount(k7);
        await page.locator('.op-picker__kart[data-kisim="' + k7 + '"]').click();
        await page.locator('.op-picker__kisim').click();
        await expect(oyun).toHaveAttribute('data-kisim', String(k7));
        await expect(oyun).toHaveAttribute('data-bolum', k7Ilk + '/' + OP_N);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(k7);
        await expect(page.locator('#toolbar-level .level-dot').nth(k7 - 1)).toHaveClass(/active/);
        errors.assertClean();
    });
});

// Satır taşması (Adım 3): satır genişliği her karakter ölçülerek bölünür → büyük harf, rakam ve noktalama içeren uzun
// satırlar (Kısım 4, 6, 7) telefonda ve masaüstünde satırdan taşmaz; sözcük ortadan bölünmez.
for (const [ad, boyut] of [['masaüstü', { width: 1280, height: 800 }], ['telefon 375 px', { width: 375, height: 740 }]]) {
    opTest.describe('OnParmak — satır taşması, ' + ad, () => {
        opTest.use({ viewport: boyut });
        // Kısım 4, 6 ve 7'nin en uzun satırı
        const ornekler = [3, 5, 6].map((ki) => OP_BOLUMLER.map((b, i) => ({ b, no: i + 1 }))
            .filter((x) => x.b.kisim === ki && x.b.tur === 'satir')
            .sort((a, c) => c.b.metin.length - a.b.metin.length)[0]);
        for (const x of ornekler) {
            opTest('bölüm ' + x.no + ' (' + x.b.ad + '): hiçbir satır kabından taşmaz, sözcük bölünmez, metin tam', async ({ page, errors }) => {
                opTest.setTimeout(60000);
                await opAc(page, x.no);
                await expect(opOyun(page)).toHaveAttribute('data-mod', 'satir');
                const r = await page.evaluate(() => {
                    const pencere = document.querySelector('.op-satirlar');
                    const pk = pencere.getBoundingClientRect();
                    return [...document.querySelectorAll('.op-satirlar__ic > .op-satir')].map((s) => {
                        const harfler = [...s.querySelectorAll('.op-harf')];
                        const sag = Math.max(...harfler.map((h) => h.getBoundingClientRect().right));
                        return { metin: harfler.map((h) => h.textContent).join(''), tasma: sag - pk.right, tek: new Set(harfler.map((h) => Math.round(h.getBoundingClientRect().top))).size };
                    });
                });
                expect(r.map((s) => s.metin).join('')).toBe(x.b.metin);
                for (const s of r) {
                    expect(s.tasma, s.metin).toBeLessThanOrEqual(0.5);
                    expect(s.tek, 'satır tek görsel satır: ' + s.metin).toBe(1);
                }
                // Satır sonu: ya metnin sonu ya da boşluk (sözcük bölünmez; tek sözcük satırdan uzun değil)
                r.slice(0, -1).forEach((s) => expect(s.metin.endsWith(' '), s.metin).toBe(true));
                errors.assertClean();
            });
        }
    });
}

// Fiziksel klavyesi olmayan aygıt (telefon, tablet): tek girdi ekran klavyesi. Klavye takılınca masaüstü düzenine döner
for (const [ad, boyut] of [['telefon', { width: 390, height: 664 }], ['yatık telefon', { width: 844, height: 390 }], ['tablet', { width: 768, height: 1024 }]]) {
    opTest.describe('OnParmak — fiziksel klavyesi olmayan ' + ad, () => {
        opTest.use({ viewport: boyut, hasTouch: true, isMobile: true });

        const dokun = async (page) => {                       // sıradaki karakterin tuşuna (gerekiyorsa önce Shift'e) parmakla dokun
            const kodlar = await opOyun(page).evaluate((r) => {
                const ch = r.dataset.beklenen, K = window.KlavyeDizilim;
                if (ch === 'Shift') return [document.querySelector('.op-tus.is-hedef[data-code^="Shift"]').dataset.code];
                const t = K.tusOf(ch);
                return t.shift ? [K.shiftTusuOf(ch), t.code] : [t.code];
            });
            for (const k of kodlar) await page.locator('.op-tus[data-code="' + k + '"]').tap();
        };

        opTest('yalnız dokunarak bir bölüm biter; tuşlar parmağa yeter, eller ve El/Klavye düğmeleri yok, sayfa kaymaz', async ({ page, errors }) => {
            opTest.setTimeout(90000);
            await opAc(page, 3);
            await expect(opOyun(page)).toHaveClass(/op-oyun--dar/);
            await expect(page.locator('.op-dugme').filter({ visible: true })).toHaveCount(0);
            await expect(page.locator('.op-eller').filter({ visible: true })).toHaveCount(0);
            const harf = await page.locator('.op-tus[data-code="KeyF"]').boundingBox();
            expect(harf.width).toBeGreaterThan(29);
            expect(harf.height).toBeGreaterThan(29);
            for (let i = 0; i < 90 && await opOyun(page).getAttribute('data-mod') !== 'sonuc'; i++) { await dokun(page); await page.clock.runFor(350); }
            await expect(opOyun(page)).toHaveAttribute('data-mod', 'sonuc');
            await expect(opOyun(page)).toHaveAttribute('data-sonuc', '3');
            expect(await page.evaluate(() => [scrollX, scrollY, document.documentElement.scrollWidth - innerWidth])).toEqual([0, 0, 0]);
            errors.assertClean();
        });

        opTest('yanlış dokunuşta doğru tuş parlar; Shift dokun-bırak büyük harf yazar', async ({ page, errors }) => {
            await opAc(page, OP_BOLUMLER.findIndex((b) => b.yeniShift) + 1);
            await dokun(page);                                                     // Shift tanıtımı: gösterilen Shift tuşu
            await page.clock.runFor(400);
            const ch = await opOyun(page).getAttribute('data-beklenen');
            expect(ch).toBe(ch.toLocaleUpperCase('tr-TR'));
            await page.locator('.op-tus[data-code="KeyA"]').tap();                 // Shift'siz, yanlış harf
            await expect(page.locator('.op-tus.is-hedef.is-yardim')).not.toHaveCount(0);
            await expect(opOyun(page)).toHaveAttribute('data-beklenen', ch);
            await dokun(page);
            await expect.poll(() => opOyun(page).evaluate((r) => r.dataset.mod + r.dataset.beklenen)).not.toBe('tanitim' + ch);
            errors.assertClean();
        });

        opTest('klavye takılıp ilk gerçek tuşa basılınca masaüstü düzeni gelir ve basış sayılır', async ({ page, errors }) => {
            await opAc(page, 1);
            await expect(opOyun(page)).toHaveAttribute('data-beklenen', ' ');
            await page.keyboard.press('Space');
            await expect(opOyun(page)).toHaveAttribute('data-beklenen', 'f');
            if (boyut.width >= 600) {
                await expect(opOyun(page)).not.toHaveClass(/op-oyun--dar/);
                await expect(page.locator('.op-dugme').filter({ visible: true })).toHaveCount(2);
            }
            errors.assertClean();
        });
    });
}

/* ---- OnParmakOyunOrtak — ortak oyun parçaları ---- */
test.describe('OnParmakOyunOrtak — rng / hedefSec / uyarlanirHiz (tarayıcısız)', () => {
    const O = loadOyunOrtak();

    test('rng: mulberry32 deterministik, [0,1), tohuma bağlı', () => {
        const dizi = (r) => Array.from({ length: 50 }, () => r());
        const A = dizi(O.rng(42)), B = dizi(O.rng(42)), C = dizi(O.rng(43));
        expect(A).toEqual(B);
        expect(A).not.toEqual(C);
        for (const x of A) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); }
        expect(new Set(A).size).toBe(50);
        expect(O.rng(1)()).toBeCloseTo(0.6270739405881613, 12);   // bilinen mulberry32(1) ilk değeri
    });

    test('hedefSec: ilk harfle eşleşen, tehlikeye en yakın; eşleşme yoksa null; harf büyüklüğü duyarlı', () => {
        const a = { kelime: 'elma', tehlike: 0.2 }, b = { kelime: 'ekmek', tehlike: 0.7 },
            c = { kelime: 'ağaç', tehlike: 0.9 }, d = { kelime: 'ışık', tehlike: 0.5 };
        const h = [a, b, c, d];
        expect(O.hedefSec(h, 'e')).toBe(b);
        expect(O.hedefSec(h, 'ğ')).toBe(null);
        expect(O.hedefSec(h, 'ı')).toBe(d);
        expect(O.hedefSec(h, 'I')).toBe(null);
        expect(O.hedefSec([], 'e')).toBe(null);
        expect(O.hedefSec([{ kelime: 'ev', tehlike: 1 }, { kelime: 'el', tehlike: 1 }], 'e').kelime).toBe('ev');   // eşitte ilk
    });

    test('hedefSec: kilit kelime bitene dek korunur; başlanmış hedef yeniden seçilmez; kilit listeden çıkınca serbest', () => {
        const a = { kelime: 'elma', tehlike: 0.2, ilerleme: 1 }, b = { kelime: 'ekmek', tehlike: 0.9 };
        expect(O.hedefSec([a, b], 'k', a)).toBe(a);              // kilitliyken başka harf de kilidi döndürür (hata sayımı oyunda)
        expect(O.hedefSec([a, b], 'e', a)).toBe(a);              // tehlikesi daha yüksek b'ye geçmez
        expect(O.hedefSec([a, b], 'e')).toBe(b);                 // kilitsiz: a başlanmış, b seçilir
        expect(O.hedefSec([b], 'e', a)).toBe(b);                 // kilit artık listede yok
    });

    test('enAcil / beklenenHarf: kilit varsa kilitli kelimenin sıradaki harfi; yoksa tehlikesi en yüksek hedefin ilk harfi (eşitte ilk)', () => {
        const a = { kelime: 'elma', tehlike: 0.2 }, b = { kelime: 'ışık', tehlike: 0.7 }, c = { kelime: 'ağaç', tehlike: 0.7 };
        expect(O.enAcil([a, b, c])).toBe(b);
        expect(O.enAcil([])).toBe(null);
        expect(O.beklenenHarf([a, b, c])).toBe('ı');
        expect(O.beklenenHarf([a, b], { kelime: 'şişe', ilerleme: 2 })).toBe('ş');
        expect(O.beklenenHarf([a], { kelime: 'elma', ilerleme: 4 })).toBe(null);   // bitmiş kilit
        expect(O.beklenenHarf([])).toBe(null);
        // en acilin ilk harfi basılırsa hedefSec de AYNI hedefi seçer (vurgu ile seçim tutarlı)
        expect(O.hedefSec([a, b, c], O.beklenenHarf([a, b, c]))).toBe(b);
    });

    test('hedefBildirici: yalnız değişince kok.dataset.hedef + geri çağrı; null ve boş aynı', () => {
        const kok = { dataset: {} }, gelen = [];
        const yaz = O.hedefBildirici(kok, (ch) => gelen.push(ch));
        yaz('a'); yaz('a'); yaz(null); yaz(''); yaz('b');
        expect(gelen).toEqual(['a', null, 'b']);
        expect(kok.dataset.hedef).toBe('b');
        const yalniz = O.hedefBildirici(kok);                     // geri çağrısız da çalışır
        yalniz(null);
        expect(kok.dataset.hedef).toBe('');
    });

    test('uyarlanirHiz: taban başlangıç, başarıda artar (≤ max), can kaybında azalır (≥ min); reduced-motion tabanı düşürür', () => {
        const ayar = { taban: 100, min: 60, max: 130, artis: 10, azalis: 25 };
        const h = O.uyarlanirHiz({ ...ayar, azaltilmisHareket: false });
        expect(h.deger()).toBe(100);
        expect([h.basari(), h.basari(), h.basari(), h.basari()]).toEqual([110, 120, 130, 130]);
        expect([h.canKaybi(), h.canKaybi(), h.canKaybi(), h.canKaybi()]).toEqual([105, 80, 60, 60]);
        expect(O.uyarlanirHiz({ ...ayar, azaltilmisHareket: true }).deger()).toBe(60);
        expect(O.uyarlanirHiz({ ...ayar, taban: 50, azaltilmisHareket: false }).deger()).toBe(60);   // min'e kenetlenir
        const m = loadOyunOrtak({ matchMedia: (q) => ({ matches: /reduce/.test(q) }) });
        expect(m.uyarlanirHiz(ayar).deger()).toBe(60);           // matchMedia'dan okur
    });

    test('azaltilmisHareket: tek kaynak — matchMedia yoksa false, reduce eşleşirse true', () => {
        expect(O.azaltilmisHareket()).toBe(false);
        expect(loadOyunOrtak({ matchMedia: (q) => ({ matches: /reduce/.test(q) }) }).azaltilmisHareket()).toBe(true);
        expect(loadOyunOrtak({ matchMedia: () => ({ matches: false }) }).azaltilmisHareket()).toBe(false);
    });

    test('secilebilir: yalnız görünür hedefler (gorunur !== false); hedefSec/beklenenHarf görünmeyeni seçmez', () => {
        const a = { kelime: 'kasa', tehlike: 0.9, gorunur: false }, b = { kelime: 'kaş', tehlike: 0.4, gorunur: true },
            c = { kelime: 'dal', tehlike: 0.1 };
        expect(O.secilebilir([a, b, c])).toEqual([b, c]);
        expect(O.hedefSec(O.secilebilir([a, b, c]), 'k')).toBe(b);   // tehlikesi yüksek ama görünmeyen a değil
        expect(O.beklenenHarf(O.secilebilir([a, c]))).toBe('d');
        expect(O.hedefSec(O.secilebilir([a]), 'k')).toBe(null);      // görünmeyenin ilk harfi = hata
    });

    test('harf okuma: hedefSec ile beklenenHarf aynı yöntem (kod noktası; vekil çift ilk harf de eşleşir)', () => {
        const a = { kelime: '\u{1F600}x', tehlike: 1 };            // ilk "harf" iki UTF-16 birimi
        expect(O.beklenenHarf([a])).toBe('\u{1F600}');
        expect(O.hedefSec([a], O.beklenenHarf([a]))).toBe(a);
    });
});

test.describe('OnParmakOyunOrtak.dongu (tarayıcı, sahte saat)', () => {
    test.beforeEach(async ({ page }) => {
        await page.clock.install({ time: 0 });
        await page.goto('/404.html');
        await page.addScriptTag({ url: '/js/games/on-parmak-oyun-ortak.js' });
        await page.clock.pauseAt(60000);                                         // saat yalnız runFor ile akar: kare sayıları belirleyici
        await page.evaluate(() => {
            window.__raf = { iste: 0, iptal: 0 };
            const r = window.requestAnimationFrame.bind(window), c = window.cancelAnimationFrame.bind(window);
            window.requestAnimationFrame = (f) => { window.__raf.iste++; return r(f); };
            window.cancelAnimationFrame = (i) => { window.__raf.iptal++; return c(i); };
            window.__adim = [];
            window.__durumlar = [];
            window.__gorun = (v) => {
                Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
                document.dispatchEvent(new Event('visibilitychange'));
            };
            window.__d = window.OnParmakOyunOrtak.dongu((dt) => window.__adim.push(dt), { durumDegisti: (d) => window.__durumlar.push(d) });
        });
    });

    test('adım çağrılır, dt azami 100 ms; durdur() döngüyü bitirir ve tekrar çağrılabilir', async ({ page }) => {
        await page.clock.runFor(500);
        expect(await page.evaluate(() => window.__adim.length)).toBeGreaterThan(10);
        expect(await page.evaluate(() => Math.max(...window.__adim))).toBeLessThanOrEqual(100);
        expect(await page.evaluate(() => window.__d.durum())).toBe('calisiyor');
        // saat sahte ama akıyor: sayımı durdurmayla aynı eşzamanlı blokta al
        const n = await page.evaluate(() => { window.__d.durdur(); window.__d.durdur(); return window.__adim.length; });
        await page.clock.runFor(500);
        expect(await page.evaluate(() => window.__adim.length)).toBe(n);
        expect(await page.evaluate(() => window.__d.durum())).toBe('durdu');
        expect(await page.evaluate(() => window.__d.devamTusu())).toBe(false);
    });

    test('sekme gizlenince rAF durur; görünür olunca devam bekler; devam tuşu yutulur (true), sonraki tuş normal (false)', async ({ page }) => {
        await page.clock.runFor(200);
        await page.evaluate(() => window.__gorun('hidden'));
        expect(await page.evaluate(() => window.__d.durum())).toBe('gizli');
        const n = await page.evaluate(() => window.__adim.length);
        await page.clock.runFor(1000);
        expect(await page.evaluate(() => window.__adim.length)).toBe(n);
        expect(await page.evaluate(() => window.__d.devamTusu())).toBe(true);   // gizliyken de yutulur, döngü başlamaz
        expect(await page.evaluate(() => window.__d.durum())).toBe('gizli');
        await page.evaluate(() => window.__gorun('visible'));
        expect(await page.evaluate(() => window.__d.durum())).toBe('devam-bekliyor');
        await page.clock.runFor(1000);
        expect(await page.evaluate(() => window.__adim.length)).toBe(n);        // tuşa kadar akmaz
        expect(await page.evaluate(() => window.__d.devamTusu())).toBe(true);   // devam tuşu: yutuldu
        expect(await page.evaluate(() => window.__d.durum())).toBe('calisiyor');
        expect(await page.evaluate(() => window.__d.devamTusu())).toBe(false);  // sonraki tuş normal sayılır
        await page.clock.runFor(300);
        expect(await page.evaluate(() => window.__adim.length)).toBeGreaterThan(n);
        expect(await page.evaluate(() => Math.max(...window.__adim))).toBeLessThanOrEqual(100);   // bekleme süresi dt'ye sıçramaz
        expect(await page.evaluate(() => window.__durumlar)).toEqual(['gizli', 'devam-bekliyor', 'calisiyor']);
    });

    test('durdur() sonrası visibilitychange dinleyicisi kalmaz; rAF iptal edilir ve adım gelmez', async ({ page }) => {
        const n0 = await page.evaluate(() => { window.__d.durdur(); window.__gorun('hidden'); window.__gorun('visible'); return window.__adim.length; });
        expect(await page.evaluate(() => window.__durumlar)).toEqual([]);
        expect(await page.evaluate(() => window.__d.durum())).toBe('durdu');
        expect(await page.evaluate(() => window.__raf.iptal)).toBeGreaterThan(0);
        await page.clock.runFor(300);
        expect(await page.evaluate(() => window.__adim.length)).toBe(n0);       // durdurma anındaki sayı = son sayı
    });

    test('adimFn fırlatırsa console.error + döngü durur (durum durdu)', async ({ page }) => {
        const r = await page.evaluate(async () => {
            const hata = [];
            const eski = console.error;
            console.error = (...a) => hata.push(a.map(String).join(' '));
            let n = 0;
            const d = window.OnParmakOyunOrtak.dongu(() => { n++; throw new Error('patladi'); });
            window.__t = { d, say: () => n, hata, geri: () => { console.error = eski; } };
            return null;
        });
        expect(r).toBe(null);
        await page.clock.runFor(500);
        const s = await page.evaluate(() => { window.__t.geri(); return { n: window.__t.say(), durum: window.__t.d.durum(), hata: window.__t.hata }; });
        expect(s.n).toBe(1);
        expect(s.durum).toBe('durdu');
        expect(s.hata.length).toBe(1);
        expect(s.hata[0]).toContain('patladi');
    });

    test('duraklat/surdur: rAF durur, adım gelmez, devamTusu false; nedenler bağımsız; surdur hemen sürer, dt sıçramaz', async ({ page }) => {
        await page.clock.runFor(200);
        await page.evaluate(() => { window.__d.duraklat('caps'); window.__d.duraklat('baska'); });
        expect(await page.evaluate(() => window.__d.durum())).toBe('duraklatildi');
        const n = await page.evaluate(() => window.__adim.length);
        await page.clock.runFor(2000);
        expect(await page.evaluate(() => window.__adim.length)).toBe(n);
        expect(await page.evaluate(() => window.__d.devamTusu())).toBe(false);        // tuş yutulmaz (çağıranın işi)
        await page.evaluate(() => window.__d.surdur('caps'));
        expect(await page.evaluate(() => window.__d.durum())).toBe('duraklatildi');  // bir neden daha var
        await page.clock.runFor(500);
        expect(await page.evaluate(() => window.__adim.length)).toBe(n);
        await page.evaluate(() => window.__d.surdur('baska'));
        expect(await page.evaluate(() => window.__d.durum())).toBe('calisiyor');     // devam tuşu gerekmez
        await page.clock.runFor(300);
        const adimlar = await page.evaluate(() => window.__adim);
        expect(adimlar.length).toBeGreaterThan(n);
        expect(adimlar[n]).toBe(0);                                                  // ilk adım: bekleme süresi dt'ye girmez
        expect(await page.evaluate(() => window.__durumlar)).toEqual(['duraklatildi', 'calisiyor']);
    });

    test('gizli + duraklat: görünür olunca devam bekler; neden sürerken devam tuşu sürdürmez; neden kalkınca tuşla sürer', async ({ page }) => {
        await page.clock.runFor(200);
        await page.evaluate(() => window.__d.duraklat('caps'));
        await page.evaluate(() => window.__gorun('hidden'));
        expect(await page.evaluate(() => window.__d.durum())).toBe('gizli');
        await page.evaluate(() => window.__gorun('visible'));
        expect(await page.evaluate(() => window.__d.durum())).toBe('devam-bekliyor');
        const n = await page.evaluate(() => window.__adim.length);
        expect(await page.evaluate(() => window.__d.devamTusu())).toBe(true);         // yutulur ama SÜRDÜRMEZ
        expect(await page.evaluate(() => window.__d.durum())).toBe('devam-bekliyor');
        await page.evaluate(() => window.__d.surdur('caps'));
        expect(await page.evaluate(() => window.__d.durum())).toBe('devam-bekliyor');  // sekme dönüşü yine tuş ister
        await page.clock.runFor(500);
        expect(await page.evaluate(() => window.__adim.length)).toBe(n);
        expect(await page.evaluate(() => window.__d.devamTusu())).toBe(true);
        expect(await page.evaluate(() => window.__d.durum())).toBe('calisiyor');
        await page.clock.runFor(300);
        expect(await page.evaluate(() => window.__adim.length)).toBeGreaterThan(n);
        await page.evaluate(() => { window.__d.durdur(); window.__d.duraklat('x'); window.__d.surdur('x'); });
        expect(await page.evaluate(() => window.__d.durum())).toBe('durdu');
    });

    test('başta gizli sekme: durumDegisti(gizli) dongu() döndükten sonra gelir (eşzamanlı değil)', async ({ page }) => {
        const r = await page.evaluate(async () => {
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
            const olaylar = [];
            let donduktenSonra = false;
            const d = window.OnParmakOyunOrtak.dongu(() => {}, { durumDegisti: (x) => olaylar.push([x, donduktenSonra]) });
            donduktenSonra = true;
            const eszamanli = olaylar.length;
            await Promise.resolve(); await Promise.resolve();
            d.durdur();
            return { eszamanli, olaylar, durum: d.durum() };
        });
        expect(r.eszamanli).toBe(0);
        expect(r.olaylar).toEqual([['gizli', true]]);
    });
});

test.describe('OnParmakOyunOrtak — tepeYolu (tarayıcısız)', () => {
    test('tepeYolu: belirleyici, tepe başına tam bir rnd(), kapalı yol; uçlar parametreden', () => {
        let n = 0;
        const O = loadOyunOrtak();
        const r = O.rng(5);
        const say = () => { n++; return r(); };
        const a = O.tepeYolu(say, { x0: -200, son: 400, adim: 120, taban: 238, genlik: 70, alt: 320 });
        expect(n).toBe(6);                                       // x = -200, -80, 40, 160, 280, 400
        expect(a.startsWith('M-200 320 L-200 238 Q-140 ')).toBe(true);
        expect(a.endsWith(' L520 320 Z')).toBe(true);
        expect(a.match(/Q/g).length).toBe(6);
        const b = O.tepeYolu(O.rng(5), { x0: -200, son: 400, adim: 120, taban: 238, genlik: 70, alt: 320 });
        expect(b).toBe(a);
        for (const y of [...a.matchAll(/Q\S+ (\S+) /g)].map((m) => Number(m[1]))) {
            expect(y).toBeLessThanOrEqual(238 - 70 * 0.4 + 0.05);
            expect(y).toBeGreaterThanOrEqual(238 - 70 - 0.05);
        }
    });

    test('yayımlanan API: çekirdek + sahne yardımcıları + kabuk', () => {
        const O = loadOyunOrtak();
        expect(Object.keys(O).sort()).toEqual(['azaltilmisHareket', 'beklenenHarf', 'canlarHud', 'devamKatmani', 'dongu', 'easeOut', 'enAcil',
            'hedefBildirici', 'hedefSec', 'htmlEl', 'oyunKabugu', 'resim', 'resimYolu', 'rng', 'secilebilir', 'svgEl', 'tepeYolu', 'tikCiz', 'uyarlanirHiz'].sort());
        expect(O.easeOut(0)).toBe(0);
        expect(O.easeOut(1)).toBe(1);
        expect(O.easeOut(0.5)).toBeCloseTo(0.875, 9);
    });
});

test.describe('OnParmakOyunOrtak — canlarHud / devamKatmani / oyunKabugu (tarayıcı, sahte saat)', () => {
    test.beforeEach(async ({ page }) => {
        await page.clock.install({ time: 0 });
        await page.goto('/404.html');
        await page.evaluate(() => {
            const RO = window.ResizeObserver;
            window.__ro = 0;
            window.ResizeObserver = class extends RO {
                observe(...a) { window.__ro++; return super.observe(...a); }
                disconnect() { window.__ro--; return super.disconnect(); }
            };
        });
        await page.addScriptTag({ url: '/js/games/on-parmak-oyun-ortak.js' });
        await page.clock.pauseAt(60000);
    });

    test('svgEl / htmlEl: SVG ad alanı, öznitelik, ebeveyn; metin textContent ile (HTML yorumlanmaz)', async ({ page }) => {
        const r = await page.evaluate(() => {
            const O = window.OnParmakOyunOrtak;
            const kap = document.createElement('div');
            const g = O.svgEl('g', { class: 'x', transform: 'translate(1 2)' }, kap);
            const h = O.htmlEl('span', 'a b', '<b>kalın</b>');
            return { ns: g.namespaceURI, cls: g.getAttribute('class'), tr: g.getAttribute('transform'), ebeveyn: g.parentNode === kap,
                hcls: h.className, metin: h.textContent, cocuk: h.children.length, bos: O.htmlEl('i').textContent };
        });
        expect(r).toEqual({ ns: 'http://www.w3.org/2000/svg', cls: 'x', tr: 'translate(1 2)', ebeveyn: true,
            hcls: 'a b', metin: '<b>kalın</b>', cocuk: 0, bos: '' });
    });

    test('canlarHud: n kalp, aria-label; guncelle giden canları is-gitti yapar', async ({ page }) => {
        const r = await page.evaluate(() => {
            const h = window.OnParmakOyunOrtak.canlarHud(3);
            const durum = () => [...h.el.querySelectorAll('.op-mini__can')].map((c) => c.classList.contains('is-gitti'));
            const a = { sinif: h.el.className, rol: h.el.getAttribute('role'), etiket: h.el.getAttribute('aria-label'), d: durum() };
            h.guncelle(1);
            return { a, b: { etiket: h.el.getAttribute('aria-label'), d: durum() } };
        });
        expect(r.a).toEqual({ sinif: 'op-mini__canlar', rol: 'img', etiket: 'Can: 3 / 3', d: [false, false, false] });
        expect(r.b).toEqual({ etiket: 'Can: 1 / 3', d: [false, true, true] });
        // Seçenekler: ad (aria-label), ikon yolu, ek sınıf (Peynir Nöbeti: 5 elma)
        const e = await page.evaluate(() => {
            const h = window.OnParmakOyunOrtak.canlarHud(5, { ad: 'Elma', yol: 'M1 1h2v2z', sinif: 'x-elma' });
            h.guncelle(4);
            const c = h.el.querySelectorAll('.op-mini__can');
            return { n: c.length, sinif: c[0].getAttribute('class'), yol: c[0].querySelector('path').getAttribute('d'),
                etiket: h.el.getAttribute('aria-label'), gitti: c[4].classList.contains('is-gitti') };
        });
        expect(e).toEqual({ n: 5, sinif: 'op-mini__can x-elma', yol: 'M1 1h2v2z', etiket: 'Elma: 4 / 5', gitti: true });
    });

    test('devamKatmani: başta gizli, canlı bölge DEĞİL (duyuru modülün aria-live bölgesinde), iki parça metin', async ({ page }) => {
        const r = await page.evaluate(() => {
            const el = window.OnParmakOyunOrtak.devamKatmani();
            return { sinif: el.className, rol: el.getAttribute('role'), gizli: el.hidden, metin: [...el.children].map((c) => c.textContent) };
        });
        expect(r).toEqual({ sinif: 'op-mini__devam', rol: null, gizli: true, metin: ['Oyun durdu', 'Devam etmek için bir tuşa bas'] });
    });

    test('oyunKabugu: ölçü → viewBox + olcu(W); baslat → döngü + tutamaç; sekme/caps durumu; durdur her şeyi söker', async ({ page }) => {
        const r = await page.evaluate(() => {
            const O = window.OnParmakOyunOrtak;
            const kok = O.htmlEl('div');
            kok.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:320px';
            const svg = O.svgEl('svg', {}, kok);
            const devam = O.devamKatmani();
            kok.appendChild(devam);
            document.body.appendChild(kok);
            window.__kayit = { olcu: [], adim: 0, bas: [] };
            const k = O.oyunKabugu({ kok, svg, H: 320, devam, adim: () => { window.__kayit.adim++; }, olcu: (W) => window.__kayit.olcu.push(W) });
            const once = { W: k.W, vb: svg.getAttribute('viewBox'), olcu: window.__kayit.olcu.slice(), ro: window.__ro, dongu: k.dongu };
            window.__k = k; window.__kok = kok; window.__devam = devam;
            window.__t = k.baslat((ch) => window.__kayit.bas.push(ch));
            return { once, durum: kok.dataset.durum, anahtar: Object.keys(window.__t).sort() };
        });
        expect(r.once).toEqual({ W: 640, vb: '0 0 640 320', olcu: [640], ro: 1, dongu: null });
        expect(r.durum).toBe('calisiyor');
        expect(r.anahtar).toEqual(['bas', 'devamTusu', 'duraklat']);
        await page.clock.runFor(200);
        expect(await page.evaluate(() => window.__kayit.adim)).toBeGreaterThan(0);
        await page.evaluate(() => window.__t.bas('f'));
        // Caps: duraklat(true) → 'duraklatildi', adım gelmez; false → hemen sürer
        await page.evaluate(() => window.__t.duraklat(true));
        expect(await page.evaluate(() => window.__kok.dataset.durum)).toBe('duraklatildi');
        const a1 = await page.evaluate(() => window.__kayit.adim);
        await page.clock.runFor(500);
        expect(await page.evaluate(() => window.__kayit.adim)).toBe(a1);
        await page.evaluate(() => window.__t.duraklat(false));
        expect(await page.evaluate(() => window.__kok.dataset.durum)).toBe('calisiyor');
        // Sekme: gizli → devam bekler (katman görünür), tuş yutulur → katman gizlenir
        await page.evaluate(() => {
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
            document.dispatchEvent(new Event('visibilitychange'));
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
            document.dispatchEvent(new Event('visibilitychange'));
        });
        expect(await page.evaluate(() => ({ d: window.__kok.dataset.durum, g: window.__devam.hidden }))).toEqual({ d: 'devam-bekliyor', g: false });
        expect(await page.evaluate(() => window.__t.devamTusu())).toBe(true);
        expect(await page.evaluate(() => ({ d: window.__kok.dataset.durum, g: window.__devam.hidden }))).toEqual({ d: 'calisiyor', g: true });
        // Boyut değişince ölçü yenilenir
        await page.evaluate(() => { window.__kok.style.width = '960px'; });
        await page.clock.runFor(100);
        await expect.poll(() => page.evaluate(() => window.__k.W)).toBe(960);
        // durdur: döngü + RO sökülür, kök çıkar; sonra tutamaç/ölçü/durum etkisiz; tekrar çağrılabilir
        const son = await page.evaluate(() => {
            const k = window.__k;
            k.durdur(); k.durdur();
            const adim = window.__kayit.adim;
            window.__t.bas('j');
            const devamT = window.__t.devamTusu();
            window.__t.duraklat(true);
            return { ro: window.__ro, bagli: window.__kok.isConnected, etkin: k.etkin(), dongu: k.dongu.durum(), bas: window.__kayit.bas, devamT, adim };
        });
        expect(son).toMatchObject({ ro: 0, bagli: false, etkin: false, dongu: 'durdu', bas: ['f'], devamT: false });
        await page.clock.runFor(500);
        expect(await page.evaluate(() => window.__kayit.adim)).toBe(son.adim);
    });

    test('oyunKabugu: ilk çizim tek sefer (RO ilk bildirimi olcu çağırmaz); "Oyun durdu" duyurulur; bitir sonrası devam kartı hiç yok', async ({ page }) => {
        await page.evaluate(() => {
            const O = window.OnParmakOyunOrtak;
            const kok = O.htmlEl('div');
            kok.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:320px';
            const svg = O.svgEl('svg', {}, kok);
            const devam = O.devamKatmani();
            kok.appendChild(devam);
            document.body.appendChild(kok);
            window.__kayit = { olcu: 0, adim: 0, duyuru: [] };
            window.__k = O.oyunKabugu({ kok, svg, H: 320, devam, adim: () => { window.__kayit.adim++; },
                olcu: () => { window.__kayit.olcu++; }, duyur: (m) => window.__kayit.duyuru.push(m) });
            window.__kok = kok; window.__devam = devam;
            window.__t = window.__k.baslat(() => {});
        });
        await page.clock.runFor(300);
        await page.waitForTimeout(100);                          // RO bildirimi (çizim adımı) gelsin
        await page.clock.runFor(100);
        expect(await page.evaluate(() => window.__kayit.olcu)).toBe(1);
        const gizleGoster = () => page.evaluate(() => {
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
            document.dispatchEvent(new Event('visibilitychange'));
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await gizleGoster();
        expect(await page.evaluate(() => ({ g: window.__devam.hidden, d: window.__kayit.duyuru }))).toEqual({
            g: false, d: ['Oyun durdu. Devam etmek için bir tuşa bas.'] });
        await page.evaluate(() => window.__t.devamTusu());
        // Bitiş: kart gizli; sekme dönüşünde kart çıkmaz, döngü tuşsuz sürer, devamTusu false (tuş sonuç şeridine)
        await page.evaluate(() => window.__k.bitir('canli'));
        expect(await page.evaluate(() => window.__kok.dataset.bitti)).toBe('canli');
        await gizleGoster();
        const r = await page.evaluate(() => ({ g: window.__devam.hidden, d: window.__kok.dataset.durum, n: window.__kayit.duyuru.length,
            tus: window.__t.devamTusu() }));
        expect(r).toEqual({ g: true, d: 'calisiyor', n: 1, tus: false });
        const a = await page.evaluate(() => window.__kayit.adim);
        await page.clock.runFor(300);
        expect(await page.evaluate(() => window.__kayit.adim)).toBeGreaterThan(a);
        // Boyut değişince olcu yeniden (yalnız o zaman)
        await page.evaluate(() => { window.__kok.style.width = '900px'; });
        await expect.poll(async () => { await page.clock.runFor(50); return page.evaluate(() => window.__kayit.olcu); }).toBe(2);
        await page.evaluate(() => window.__k.durdur());
    });
});
