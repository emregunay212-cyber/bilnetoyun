"""Fredoka'nin eksik Turkce harflerini (ğ Ğ ş Ş İ) yazi tipinin kendi parcalarindan uretir.

Google'in dagittigi Fredoka'da bu bes harf yok; basliklarda tarayici onlari yedek yazi
tipinden (Nunito) ciziyordu, kelimenin icinde iki ayri yazi gorunuyordu. Lisans (SIL OFL 1.1)
degistirmeye izin verir, ayrilmis ad (Reserved Font Name) yoktur.

    python -X utf8 tools/font/fredoka-turkce.py            # uretir
    python -X utf8 tools/font/fredoka-turkce.py --denetle  # dosyada harfler var mi bakar

Girdi : assets/fonts/fredoka-v17-latin.woff2   (Google'dan indirilen, degistirilmez)
Cikti : assets/fonts/fredoka-v17-latin-tr.woff2 (sitenin kullandigi dosya)

Harfler bilesiktir: govde + isaret. Cengel ç'ninki, nokta ¨'nin tek noktasi; yalniz ğ'nin yayi
burada cizilir (cizgi kalinligi yazi tipinin ¯ ve ^ isaretlerine gore). Yazi tipi degiskendir
(300-700): her olcu iki uc icin verilir, aradakini tarayici bulur. Gereken: fonttools, brotli.
"""
import copy
import math
import sys
from pathlib import Path

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent, GlyphCoordinates
from fontTools.ttLib.tables.otTables import PairValueRecord
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.hvar import add_HVAR

KOK = Path(__file__).resolve().parents[2] / "assets" / "fonts"
GIRDI, CIKTI = KOK / "fredoka-v17-latin.woff2", KOK / "fredoka-v17-latin-tr.woff2"

# Yay (ince uc, kalin uc): yarim genislik, derinlik, cizgi kalinligi, en alt nokta
YAY = {"yarim": (105, 130), "derin": (62, 78), "kalin": (43, 100), "alt": (546, 546)}
# harf: (kod, ad, govde, isaret, x (ince, kalin), y (ince, kalin)); x isaretin sola dayali halinden kayma
HARFLER = [
    (0x011E, "Gbreve", "G", "uni0306", (174, 129), (200, 200)),
    (0x011F, "gbreve", "g", "uni0306", (100, 43), (0, 0)),
    (0x0130, "Idotaccent", "I", "uni0307", (25, -18), (200, 200)),
    (0x015E, "Scedilla", "S", "uni0327", (172, 125), (6, 6)),
    (0x015F, "scedilla", "s", "uni0327", (125, 85), (0, 0)),
]


def yay_noktalari(uc):
    """Cember yayinin yuvarlak uclu cizgisi: (nokta, egri_ustunde_mi) listesi; iki uc icin ayni yapida"""
    w, d, k, alt = (YAY[a][uc] for a in ("yarim", "derin", "kalin", "alt"))
    aci, r, h = 2 * math.atan2(d, w), (w * w + d * d) / (2 * d), k / 2
    mx, my = 45 + w + h, alt + h + r                      # cemberin ortasi; sol kenar 45 (oteki isaretler gibi)
    yer = lambda q, u, a: (q[0] + u * math.sin(a), q[1] - u * math.cos(a))
    nokta = []

    def yay(orta, u, bas, son, bol):
        for i in range(bol):
            a, b = bas + (son - bas) * i / bol, bas + (son - bas) * (i + 1) / bol
            nokta.append((yer(orta, u, a), 1))
            nokta.append((yer(orta, u / math.cos((b - a) / 2), (a + b) / 2), 0))

    m = (mx, my)
    # Saat yonunde (TrueType dis kontur): ic yay soldan saga, sag uc, dis yay sagdan sola, sol uc
    yay(m, r - h, -aci, aci, 6)
    yay(yer(m, r, aci), h, aci - math.pi, aci - 2 * math.pi, 4)
    yay(m, r + h, aci, -aci, 6)
    yay(yer(m, r, -aci), h, -aci, -aci - math.pi, 4)
    return [((round(x), round(y)), t) for (x, y), t in nokta]


def isaret_ekle(f, ad, glif, sapma):
    glif.recalcBounds(f["glyf"])
    f["glyf"][ad] = glif
    f["hmtx"][ad] = (0, glif.xMin)
    f["gvar"].variations[ad] = [TupleVariation({"wght": (0.0, 1.0, 1.0)}, sapma + [(0, 0)] * 4)]
    f["GDEF"].table.GlyphClassDef.classDefs[ad] = 3


def uret():
    f = TTFont(GIRDI)
    glyf, gvar = f["glyf"], f["gvar"]
    f.setGlyphOrder(f.getGlyphOrder() + ["uni0306", "uni0307"] + [h[1] for h in HARFLER])
    glyf.glyphOrder = f.getGlyphOrder()

    # ğ'nin yayi
    ince, kalin = yay_noktalari(0), yay_noktalari(1)
    kalem = TTGlyphPen(None)
    kalem.moveTo(ince[0][0])
    for i in range(1, len(ince), 2):
        kalem.qCurveTo(ince[i][0], ince[(i + 1) % len(ince)][0])
    kalem.closePath()
    yay = kalem.glyph()
    assert len(yay.coordinates) == len(ince), (len(yay.coordinates), len(ince))
    isaret_ekle(f, "uni0306", yay, [(b[0] - a[0], b[1] - a[1]) for (a, _), (b, _) in zip(ince, kalin)])

    # İ'nin noktasi: ¨'nin soldaki noktasi
    ikili = glyf["uni0308"]
    bas, son = ikili.endPtsOfContours[0] + 1, ikili.endPtsOfContours[1] + 1
    nokta = Glyph()
    nokta.numberOfContours, nokta.endPtsOfContours = 1, [son - bas - 1]
    nokta.coordinates, nokta.flags = GlyphCoordinates(list(ikili.coordinates)[bas:son]), ikili.flags[bas:son]
    nokta.program = copy.deepcopy(ikili.program)
    sapma = gvar.variations["uni0308"][0].coordinates
    assert len(gvar.variations["uni0308"]) == 1 and None not in sapma[bas:son], "isaretin sapmasi eksiksiz olmali"
    isaret_ekle(f, "uni0307", nokta, list(sapma[bas:son]))

    esler = {}
    for kod, ad, govde, isaret, x, y in HARFLER:
        g = Glyph()
        g.numberOfContours, g.components = -1, []
        for parca, px, py in ((govde, 0, 0), (isaret, x[0], y[0])):
            c = GlyphComponent()
            c.glyphName, c.x, c.y, c.flags = parca, px, py, 0x0004 | (0x0400 if parca == "uni0327" else 0)
            g.components.append(c)
        g.recalcBounds(glyf)
        glyf[ad] = g
        en = f["hmtx"][govde][0]
        f["hmtx"][ad] = (en, g.xMin)
        en_sapma = gvar.variations[govde][0].coordinates[-3]
        gvar.variations[ad] = [TupleVariation({"wght": (0.0, 1.0, 1.0)},
                               [(0, 0), (x[1] - x[0], y[1] - y[0]), (0, 0), en_sapma or (0, 0), (0, 0), (0, 0)])]
        f["GDEF"].table.GlyphClassDef.classDefs[ad] = 1
        for t in f["cmap"].tables:
            if t.isUnicode():
                t.cmap[kod] = ad
        esler[govde] = ad

    # Harf araligi: yeni harf, govdesiyle ayni ciftlere girer
    for bak in f["GPOS"].table.LookupList.Lookup:
        for s in bak.SubTable:
            s = getattr(s, "ExtSubTable", s)
            if type(s).__name__ != "PairPos":
                continue
            if s.Format == 1:
                for takim in s.PairSet:
                    for k in list(takim.PairValueRecord):
                        if k.SecondGlyph in esler:
                            yeni = PairValueRecord()
                            yeni.SecondGlyph, yeni.Value1, yeni.Value2 = esler[k.SecondGlyph], copy.deepcopy(k.Value1), copy.deepcopy(k.Value2)
                            takim.PairValueRecord.append(yeni)
                    takim.PairValueRecord.sort(key=lambda k: f.getGlyphID(k.SecondGlyph))
                    takim.PairValueCount = len(takim.PairValueRecord)
            for ad in f.getGlyphOrder():                  # kapsam glif sirasinda kalir
                govde = next((g for g, y in esler.items() if y == ad), None)
                if govde and govde in s.Coverage.glyphs:
                    if s.Format == 1:
                        s.PairSet.append(copy.deepcopy(s.PairSet[s.Coverage.glyphs.index(govde)]))
                        s.PairSetCount = len(s.PairSet)
                    elif govde in s.ClassDef1.classDefs:
                        s.ClassDef1.classDefs[ad] = s.ClassDef1.classDefs[govde]
                    s.Coverage.glyphs.append(ad)
                if govde and s.Format == 2 and govde in s.ClassDef2.classDefs:
                    s.ClassDef2.classDefs[ad] = s.ClassDef2.classDefs[govde]

    f["maxp"].recalc(f)
    del f["HVAR"]
    add_HVAR(f)
    for n in f["name"].names:
        if n.nameID == 5:
            n.string = str(n) + "; Turkish letters added (bilnetoyun.com)"
    f["head"].modified = f["head"].created                # ayni girdi, ayni cikti
    f.recalcTimestamp = False
    f.flavor = "woff2"
    f.save(CIKTI)
    print(f"{CIKTI.name}: {GIRDI.stat().st_size} -> {CIKTI.stat().st_size} bayt")


def denetle():
    kod = TTFont(CIKTI).getBestCmap()
    eksik = [h for h in "ğĞşŞıİçÇöÖüÜâÂîÎûÛ" if ord(h) not in kod]
    print("eksik harf: " + " ".join(eksik) if eksik else "Turkce harflerin hepsi var")
    return 1 if eksik else 0


if __name__ == "__main__":
    if "--denetle" not in sys.argv:
        uret()
    sys.exit(denetle())
