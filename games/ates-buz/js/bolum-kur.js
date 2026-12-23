/* Ateş & Buz — bölüm tanımını (yazıyla çizilmiş harita) motorun kullandığı veriye çevirir. Saf, Node'da da çalışır.
   Harita işaretleri (bir işaret = bir 36 px hücre):
     #  taş        ~  kaygan buz zemin      =  tahta (alttan geçilir, üstünde durulur)
     f  lav (Ateş yürür)   w  su (Buz yürür)   c  yeşil çamur (ikisi de düşer)
     B  buz bloğu (Ateş dokununca erir)        K  kor bloğu (Buz dokununca söner)   — bitişik bloklar birlikte gider
     1 / 2  Ateş / Buz başlangıcı              X / Y  Ateş / Buz kapısı
     k / m / *  kırmızı / mavi / yıldız taş
     o  taşınabilir küp
   Diğer harfler bölümün `parca` tablosundan okunur; işaret nesnenin durduğu hücredir (zemin onun bir altı). */
import { B, BOS, TAS, KAYGAN, TAHTA, LAV, SU, CAMUR, BUZBLOK, KORBLOK, KUP, OYUNCU } from './motor.js';

const KOD = { '.': BOS, '#': TAS, '~': KAYGAN, '=': TAHTA, f: LAV, w: SU, c: CAMUR, B: BUZBLOK, K: KORBLOK };
export const EN = 34, BOY = 20;

// parça yazım yardımcıları (bolumler.js)
export const dugme = (kanal, ayar) => ({ tur: 'dug', kanal, ...ayar });              // { sure: kare } → bırakınca bir süre basılı kalır
export const kol = (kanal, ayar) => ({ tur: 'kol', kanal, ...ayar });                // { acik: true }
export const makine = (kanal, en, boy, dx, dy, ayar) => ({ tur: 'mak', kanal, en, boy, dx, dy, ...ayar }); // hücre birimi; { ters, hiz, kalin: px, yer: px }
export const kapi = (kanal, boy, ayar) => ({ tur: 'kapi', kanal, boy, ...ayar });     // işaret: kapının en ÜST hücresi; kanal açılınca yukarı toplanır; { ters }
export const yel = (en, boy, kanal, ayar) => ({ tur: 'yel', kanal: kanal === undefined ? null : kanal, en, boy, ...ayar }); // işaret: sütunun en ALT hücresi
export const gecit = (no) => ({ tur: 'gecit', no });                                 // aynı numaralı iki işaret birbirine açılır

export function bolumKur(t) {
    const s = t.harita;
    if (s.length !== BOY) throw new Error(`${t.ad}: ${BOY} satır olmalı, ${s.length}`);
    const b = {
        ad: t.ad, dunya: t.dunya, ipucu: t.ipucu || '', en: EN, boy: BOY, izgara: new Array(EN * BOY).fill(BOS), blokNo: new Array(EN * BOY).fill(-1),
        ates: null, buz: null, kapi: [null, null], tas: [], kup: [], dug: [], kol: [], mak: [], yel: [], gecit: [], blok: [], kanallar: [],
    };
    const kanallar = new Map();
    const kanalNo = (ad) => {
        if (ad === null) return null;
        if (!kanallar.has(ad)) { kanallar.set(ad, b.kanallar.length); b.kanallar.push({ ad, hepsi: !!(t.hepsi && t.hepsi.includes(ad)) }); }
        return kanallar.get(ad);
    };
    for (const h of Object.keys(t.parca || {})) if (h in KOD || '12XYkm*o'.includes(h)) throw new Error(`${t.ad}: "${h}" harfi ayrılmış, parça adı olamaz`);
    const uclar = {};
    s.forEach((satir, r) => {
        if (satir.length !== EN) throw new Error(`${t.ad} satır ${r}: ${EN} işaret olmalı, ${satir.length}`);
        [...satir].forEach((h, c) => {
            const x = c * B, y = r * B, no = r * EN + c;
            if (h in KOD) { b.izgara[no] = KOD[h]; return; }
            const p = t.parca && t.parca[h];
            if (p) {
                if (p.tur === 'dug') b.dug.push({ x: x + B / 2, y: y + B, kanal: kanalNo(p.kanal), sure: p.sure || 0 });
                else if (p.tur === 'kol') b.kol.push({ x: x + B / 2, y: y + B, kanal: kanalNo(p.kanal), acik: !!p.acik });
                else if (p.tur === 'mak') {
                    const w = p.en * B, h2 = p.kalin || p.boy * B;
                    const yol = Math.max(Math.abs(p.dx), Math.abs(p.dy)) * B;
                    b.mak.push({ x, y: y + (p.yer || 0), w, h: h2, yol, yx: Math.sign(p.dx), yy: Math.sign(p.dy), kanal: kanalNo(p.kanal), ters: !!p.ters, hiz: p.hiz || 0, kapi: false });
                } else if (p.tur === 'kapi') b.mak.push({ x: x + 5, y, w: B - 10, h: p.boy * B, yol: p.boy * B - 6, yx: 0, yy: 0, kanal: kanalNo(p.kanal), ters: !!p.ters, hiz: 3, kapi: true });
                else if (p.tur === 'yel') b.yel.push({ x, y: y + B - p.boy * B, w: p.en * B, h: p.boy * B, kanal: kanalNo(p.kanal), ters: !!p.ters });
                else if (p.tur === 'gecit') (uclar[p.no] = uclar[p.no] || []).push({ x: x + B / 2, y: y + B - 28 });
                return;
            }
            const ayak = { x: x + (B - OYUNCU.w) / 2, y: y + B - OYUNCU.h };
            if (h === '1') b.ates = ayak;
            else if (h === '2') b.buz = ayak;
            else if (h === 'X') b.kapi[0] = { x: x + B / 2, y: y + B };
            else if (h === 'Y') b.kapi[1] = { x: x + B / 2, y: y + B };
            else if (h === 'k' || h === 'm' || h === '*') b.tas.push({ x: x + B / 2, y: y + B / 2, tip: h === 'k' ? 'ates' : h === 'm' ? 'buz' : 'yildiz' });
            else if (h === 'o') b.kup.push({ x: x + (B - KUP) / 2, y: y + B - KUP });
            else throw new Error(`${t.ad} (${c},${r}): bilinmeyen işaret "${h}"`);
        });
    });
    for (const no of Object.keys(uclar)) {
        if (uclar[no].length !== 2) throw new Error(`${t.ad}: geçit ${no} iki uçlu olmalı`);
        b.gecit.push(uclar[no]);
    }
    if (!b.ates || !b.buz || !b.kapi[0] || !b.kapi[1]) throw new Error(`${t.ad}: başlangıç ya da kapı eksik`);
    // Bitişik element blokları tek parça
    for (let i = 0; i < b.izgara.length; i++) {
        const kod = b.izgara[i];
        if ((kod !== BUZBLOK && kod !== KORBLOK) || b.blokNo[i] >= 0) continue;
        const no = b.blok.length, hucreler = [i];
        b.blokNo[i] = no;
        for (let q = 0; q < hucreler.length; q++) {
            const h = hucreler[q], c = h % EN;
            for (const k of [h - EN, h + EN, c > 0 ? h - 1 : -1, c < EN - 1 ? h + 1 : -1]) {
                if (k >= 0 && k < b.izgara.length && b.izgara[k] === kod && b.blokNo[k] < 0) { b.blokNo[k] = no; hucreler.push(k); }
            }
        }
        b.blok.push({
            kod, hucreler,
            ox: hucreler.reduce((a, h) => a + (h % EN) * B + B / 2, 0) / hucreler.length,
            oy: hucreler.reduce((a, h) => a + Math.floor(h / EN) * B + B / 2, 0) / hucreler.length,
        });
    }
    return b;
}
