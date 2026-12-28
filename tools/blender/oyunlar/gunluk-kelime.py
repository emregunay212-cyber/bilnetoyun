"""Günlük Kelime çizimleri: Dizgici Kunduz, baskı presi, kolu ve merdanesi, harf kalıbı, dere mührü, cilt, matbaa duvarı (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/gunluk-kelime.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Renkler: gazete kâğıdı, mürekkep laciverti, sabah turuncusu. Kunduz tezgâhın arkasındadır (z = 0 tezgâhın üst kenarı); kafa ve gövde
kalıbı matematik-kafe'den, pencere eslestirme-ustasi'ndan ödünçtür. Resimlerde yazı yoktur.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

MK = odunc('matematik-kafe')
S, COS, PI2 = math.sin, math.cos, 2 * math.pi

KURK = lambda: malzeme('kurk', '#8d5530', 0.7, sss=0.08, r2='#b57a48', aralik=(-2, 2.4))
KURK2 = lambda: malzeme('kurk2', '#6b3c20', 0.7, sss=0.05)
YUZ = lambda: malzeme('yuzk', '#f0d0a4', 0.65, sss=0.12)
LACI = lambda: malzeme('laci', '#33437c', 0.6)
LACI2 = lambda: malzeme('laci2', '#22305e', 0.55)
DEMIR = lambda: malzeme('demir', '#3a4b86', 0.35, kaplama=0.4, r2='#4d61a4', aralik=(-6, 8))
DEMIR2 = lambda: malzeme('demir2', '#27356a', 0.4, kaplama=0.3)
CELIK = lambda: malzeme('celik', '#b9c3d8', 0.25, kaplama=0.6)
TUR = lambda: malzeme('turuncu', '#f28c38', 0.4, kaplama=0.3)
TUR2 = lambda: malzeme('turuncu2', '#cf6414', 0.45, kaplama=0.2)
KREM = lambda: malzeme('krem', '#e9dfc6', 0.75, sss=0.05)
KREM2 = lambda: malzeme('krem2', '#cfc2a2', 0.8)
SIYAH, BEYAZ = MK.SIYAH, MK.BEYAZ


def dalga(eb, x0, x1, z, r, mal, y=0.0, boy=0.35, n=2.0, faz=0.0):
    """Derenin işareti: tek yatay dalga (mühür, cilt, pres arması)."""
    return boru('dalga', [(x0 + (x1 - x0) * k / 24, y, z + boy * S(PI2 * n * k / 24 + faz)) for k in range(25)], [r] * 25, mal, eb or C.KOK, n=60, seg=12)


# ================================================================ Dizgici Kunduz
def kol(g, s, el, dirsek=None, r=0.62):
    o, e = Vector((s * 1.85, -0.35, 3.1)), Vector(el)
    d = Vector(dirsek) if dirsek else (o + e) / 2 + Vector((s * 0.85, -0.2, -0.45))
    boru('kol', [o, d, e], (r, r * 0.95, r * 0.82), KURK(), g, n=22, seg=24)
    kure('el', e + Vector((0, -0.06, 0)), (r * 1.06, r * 0.98, r * 0.94), KURK2(), g, seg=36, hal=24)
    boru('kolluk', [o + (d - o) * 0.80, d + (e - d) * 0.18], (r * 1.24, r * 1.24), KREM(), g, n=8, seg=24)          # dizgicinin kolluğu


def onluk(g):
    """Lacivert önlük: göğüs parçası, askılar, turuncu mendilli cep."""
    v, f, m, n = [], [], 26, 24
    for i in range(m + 1):
        z = 3.35 - 4.3 * i / m
        w = 1.05 if z > 2.0 else 1.05 + (2.0 - z) * 0.36
        for j in range(n + 1):
            x = w * (2 * j / n - 1)
            v.append((x, MK.govde_y(x, max(z, -0.9), dis=0.13), z))
    for i in range(m):
        for j in range(n):
            f.append((i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j))
    o = nesne('onluk', v, f, LACI(), g)
    t = o.modifiers.new('k', 'SOLIDIFY')
    t.thickness, t.offset = 0.10, 0
    for s in (-1, 1):
        MK.ustune(g, [(s * 1.0, 3.3), (s * 1.18, 3.9), (s * 1.25, 4.3)], (0.17, 0.17, 0.17), LACI2(), dis=0.12)
        kure('dugme', (s * 0.86, MK.govde_y(0.86, 3.12) - 0.24, 3.12), 0.17, TUR(), g, seg=20, hal=12)
    MK.ustune(g, [(-0.62, 1.95), (-0.62, 0.95), (0.62, 0.95), (0.62, 1.95)], (0.07,) * 4, KREM(), dis=0.22)
    MK.ustune(g, [(-0.70, 1.98), (0.70, 1.98)], (0.10, 0.10), KREM(), dis=0.22)
    for x, r in ((-0.22, 24), (0.18, -8)):
        kure('mendil', (x, MK.govde_y(x, 2.2) - 0.18, 2.12), (0.24, 0.10, 0.36), TUR(), g, rot=(0, r, 0), seg=20, hal=14)


def siperlik(k):
    """Dizgicinin turuncu siperliği: alında bant, önde kısa gölgelik."""
    b = bos('siper', k.g, (0, 0, 0.98), (-13, 0, 0))
    N = [(2.60 * S(a), -2.22 * COS(a), 0.0) for a in [math.radians(-112 + 224 * i / 30) for i in range(31)]]
    boru('bant', N, [0.25] * 31, TUR2(), b, n=70, seg=14)
    v, f, n, m = [], [], 32, 8
    for i in range(m + 1):
        u = i / m
        for j in range(n + 1):
            a = math.radians(-66 + 132 * j / n)
            r = 1 + 0.80 * u * max(0.0, COS(a * 90 / 66)) ** 0.55
            v.append((2.58 * r * S(a) * (1 - 0.10 * u), -2.24 * r * COS(a), -0.02 - 0.42 * u - 0.16 * (a * 1.2) ** 2))
    for i in range(m):
        for j in range(n):
            f.append((i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j))
    o = nesne('golgelik', v, f, TUR(), b)
    t = o.modifiers.new('k', 'SOLIDIFY')
    t.thickness, t.offset = 0.16, 0
    boru('kenar', [v[m * (n + 1) + j] for j in range(n + 1)], [0.10] * (n + 1), TUR2(), b, n=60, seg=10)


def kuyruk(g, don=0):
    """Kunduzun yassı, kürek biçimli kuyruğu; üstünde baklava çizgiler."""
    q = bos('kuyruk', g, (1.7, 1.3, 0.9), (0, 38 + don, 0))
    kure('kuy', (0, 0, 2.9), (1.45, 0.42, 2.75), KURK2(), q, sekil=lambda x, y, z: (x * (0.72 + 0.30 * z - 0.10 * z * z), y, z), seg=60, hal=40)
    CZ = malzeme('kuycz', '#54301a', 0.8)
    for i in range(-3, 5):
        for s in (-1, 1):
            P = []
            for k in range(9):
                x, z = -1.3 + 2.6 * k / 8, 2.9 + i * 0.72 + s * (-1.3 + 2.6 * k / 8) * 0.75
                zz = (z - 2.9) / 2.75
                if abs(zz) < 0.94 and abs(x) < 1.45 * (0.72 + 0.30 * zz - 0.10 * zz * zz) * math.sqrt(1 - zz * zz) * 0.92:
                    P.append((x, -0.42 * math.sqrt(max(0, 1 - zz * zz - (x / 1.45) ** 2)) - 0.05, z))
            if len(P) > 2:
                boru('cz', P, [0.055] * len(P), CZ, q, n=16, seg=6)


def kunduz(ad, duygu, eller, bas=(3, 3, 0), goz=None, elde=None, kalk=0.0, egik=0, kuy=0, dirsek=(None, None)):
    def f():
        g = bos('g', C.KOK, (0, 0, kalk), (0, egik, 0))
        kuyruk(g, kuy)
        MK.govde(g, KURK(), a=2.2, b=1.75)
        onluk(g)
        for s, e, d in zip((-1, 1), eller, dirsek):
            kol(g, s, e, d)
        if elde:
            elde(g)
        k = MK.Kafa(g, 5.45, 2.78, 2.38, 2.20, KURK(), bas, sekil=lambda x, y, z: (x * (1 + 0.10 * max(0, -z) * (1 - abs(z))), y, z))
        for s in (-1, 1):
            kure('kulak', (s * 2.02, 0.35, 1.62), (0.72, 0.42, 0.70), KURK(), k.g, rot=(0, s * 22, 0), seg=36, hal=24)
            kure('kulic', (s * 2.04, 0.08, 1.64), (0.42, 0.26, 0.42), YUZ(), k.g, rot=(0, s * 22, 0), seg=28, hal=18)
            k.tak('gozalt', s * 1.10, 0.02, (0.74, 0.18, 0.84), YUZ(), -0.10, don=-s * 10)
        for s in (-1, 1):                                          # iri yanaklı burunluk
            kure('burunluk', (s * 0.62, k.y(s * 0.62, -0.92) + 0.06, -0.92), (1.02, 0.72, 0.76), YUZ(), k.g, seg=48, hal=32)
        y = k.y(0.62, -0.92) + 0.06 - 0.70
        if duygu == 'mutlu':
            kure('agiz', (0, y + 0.24, -1.42), (0.66, 0.34, 0.52), MK.AGIZ(), k.g, sekil=lambda a, b, c: (a * (1 + 0.12 * c), b, min(c, 0.42)), seg=40, hal=30)
        elif duygu == 'dusun':
            kure('agiz', (0.30, y + 0.16, -1.48), (0.20, 0.12, 0.20), MK.AGIZ(), k.g, seg=24, hal=16)
        else:
            for s in (-1, 1):
                boru('gulus', [(0, y + 0.08, -1.10), (s * 0.30, y + 0.06, -1.38), (s * 0.78, y + 0.14, -1.32), (s * 1.16, y + 0.42, -1.02)], (0.06, 0.09, 0.09, 0.05), SIYAH(), k.g, n=20, seg=10)
        if duygu != 'dusun':                                       # iki ön diş
            for s in (-1, 1):
                kutu('dis', (s * 0.225, y + 0.00, -1.50 if duygu == 'mutlu' else -1.62), (0.42, 0.18, 0.60), BEYAZ(), eb=k.g, pah=0.09)
        kure('burun', (0, y - 0.02, -0.52), (0.52, 0.34, 0.36), SIYAH(), k.g, sekil=lambda x, yy, z: (x * (1 + 0.25 * z), yy, z), seg=36, hal=24)
        kure('bparla', (-0.14, y - 0.30, -0.38), (0.13, 0.06, 0.08), MK.PARLAK(), k.g, seg=16, hal=10)
        k.gozler(1.08, 0.04, 0.42, goz or duygu)
        k.allik(1.86, -0.62, 0.40)
        siperlik(k)
        cekim(ad, 128, 114, 58, 100, 3, 8)
    return ad, f


def el_kalip(g):
    """Elindeki harf kalıbı: krem tahta, yüzünde lacivert kare iz (harf yok)."""
    b = bos('kb', g, (0.15, -3.05, 2.35), (-14, 6, 0))
    kutu('kalip', (0, 0, 0), (1.7, 1.5, 1.9), KREM(), b, pah=0.2)
    kutu('kaliy', (0, -0.72, 0.05), (1.05, 0.2, 1.2), LACI2(), b, pah=0.08)


def kunduzlar():
    DUR = ((-1.55, -2.35, 0.85), (1.55, -2.35, 0.85))
    return [kunduz('k_dur', 'bekle', DUR), kunduz('k_kirp', 'bekle', DUR, goz='mutlu'),
            kunduz('k_goster', 'bekle', ((-1.55, -2.35, 0.85), (4.4, -1.9, 3.5)), bas=(2, 6, 14), kuy=-6),
            kunduz('k_diz', 'bekle', ((-0.95, -2.85, 1.9), (1.25, -2.85, 1.9)), bas=(13, 0, 0), elde=el_kalip),
            kunduz('k_dusun', 'dusun', ((-1.55, -2.35, 0.85), (1.20, -2.95, 3.35)), bas=(-5, 10, 8), kuy=4),
            kunduz('k_bas', 'mutlu', ((2.4, -2.6, 3.9), (4.6, -1.5, 4.6)), bas=(2, 8, 18), egik=7, kuy=-10, dirsek=((-0.7, -2.9, 2.6), None)),
            kunduz('k_sevinc_0', 'mutlu', ((-3.6, -1.0, 5.2), (3.6, -1.0, 5.2)), bas=(-7, 0, 0), kalk=0.3, dirsek=((-3.1, -0.7, 3.3), (3.1, -0.7, 3.3))),
            kunduz('k_sevinc_1', 'mutlu', ((-3.9, -1.0, 5.9), (3.9, -1.0, 5.9)), bas=(-9, -5, 0), kalk=0.9, egik=-4, kuy=10, dirsek=((-3.3, -0.7, 3.9), (3.3, -0.7, 3.9)))]


# ================================================================ pres
def pres():
    """El presi: demir masa, iki sütun, baskı levhası, tepede dere arması. Kol ile merdane ayrı parçadır (CSS döndürür)."""
    D, D2 = DEMIR(), DEMIR2()
    for s in (-1, 1):
        kutu('ayak', (s * 5.1, 0, 1.5), (1.9, 5.4, 3.2), D2, pah=0.4)
        kutu('ayak2', (s * 5.1, -0.1, 0.35), (2.7, 6.2, 0.8), D, pah=0.3)
    boru('kiris', [(-5, -0.4, 1.7), (5, -0.4, 1.7)], (0.42, 0.42), CELIK(), C.KOK, n=8, seg=20)
    kutu('yatak', (0, 0, 3.7), (13.6, 6.6, 1.5), D, pah=0.45)
    kutu('ray', (0, -3.2, 4.1), (13.0, 0.35, 0.35), TUR(), pah=0.1)
    kutu('tas', (0, -0.1, 4.62), (9.6, 5.2, 0.5), malzeme('tasb', '#e4e8f1', 0.4, kaplama=0.3), pah=0.12)
    kutu('kagitp', (0, -0.3, 4.95), (7.6, 4.4, 0.14), KREM(), pah=0.04)
    for i in range(4):
        kutu('satir', (0, -1.9 + 0.95 * i, 5.03), (5.6 if i else 3.6, 0.32, 0.03), LACI2(), pah=0.01)
    for s in (-1, 1):
        MK.dondur('sutun', [(0.2, 4.3), (1.05, 4.35), (1.1, 5.0), (0.72, 5.5), (0.68, 8.0), (0.72, 11.0), (1.05, 11.5), (1.05, 12.0), (0.2, 12.05)], D, yer=(s * 5.0, 0.3, 0), n=48)
        MK.halka(0.82, 8.2, 0.24, TUR(), n=40, yer=(s * 5.0, 0.3))
    kutu('basilk', (0, 0.2, 7.5), (8.6, 4.8, 1.3), D2, pah=0.35)
    kutu('basilk2', (0, 0.0, 8.35), (4.4, 3.0, 0.7), D, pah=0.25)
    MK.dondur('vida', [(0.2, 8.6), (0.85, 8.62)] + [(0.78 + 0.10 * (i % 2), 8.8 + 0.26 * i) for i in range(12)] + [(0.2, 12.0)], CELIK(), yer=(0, 0.2, 0), n=36)
    kutu('ust', (0, 0.3, 12.9), (13.4, 3.4, 2.3), D, pah=0.7)
    kutu('ustc', (0, -1.35, 12.9), (11.6, 0.4, 1.3), D2, pah=0.3)
    levha('arma', [(3.0 * COS(math.pi * k / 24), 3.0 * S(math.pi * k / 24)) for k in range(25)], 1.2, TUR(), y=0.1, pah=0.25, yer=(0, 13.9))
    for z, w in ((14.6, 1.9), (15.5, 1.35)):
        dalga(None, -w, w, z, 0.17, KREM(), y=-0.62, boy=0.22, n=1.5)
    cekim('pres', 176, 186, 82, 174, 3, 9)


def kol_():
    """Presin kolu: çelik çubuk, ucunda turuncu topuz. Dayanak: döndüğü pim."""
    MK.dondur('gobek', [(0.2, -0.9), (1.25, -0.85), (1.35, -0.6), (1.35, 0.6), (1.25, 0.85), (0.2, 0.9)], TUR2(), rot=(90, 0, 0), n=48)
    kure('pim', (0, -0.95, 0), (0.55, 0.25, 0.55), CELIK(), C.KOK, seg=28, hal=18)
    boru('cubuk', [(0.6, -0.2, 0.0), (3.5, -0.5, 0.25), (7.4, -0.6, 0.0)], (0.55, 0.42, 0.40), CELIK(), C.KOK, n=24, seg=22)
    kure('topuz', (8.4, -0.6, 0.0), 1.22, TUR(), C.KOK, seg=44, hal=30)
    cekim('kol', 116, 32, 16, 16, 3, 0)


def merdane():
    """Gazetenin üstünden geçen mürekkep merdanesi; iki ucunda çelik kulp."""
    boru('mil', [(-15.6, 0, 0), (15.6, 0, 0)], (0.42, 0.42), CELIK(), C.KOK, n=6, seg=20)
    MK.dondur('mer', [(0.2, -14.0), (1.4, -13.98), (1.62, -13.7), (1.62, 13.7), (1.4, 13.98), (0.2, 14.0)], LACI2(), rot=(0, 90, 0), n=64)
    for s in (-1, 1):
        MK.dondur('bilezik', [(0.2, -0.35), (1.72, -0.33), (1.76, 0), (1.72, 0.33), (0.2, 0.35)], TUR(), yer=(s * 13.4, 0, 0), rot=(0, 90, 0), n=56)
        kure('kulp', (s * 15.7, 0, 0), (0.75, 0.75, 0.75), TUR(), C.KOK, seg=28, hal=18)
    cekim('merdane', 336, 44, 168, 22, 3, 10)


# ================================================================ küçük parçalar
def kalip():
    """Harf kalıbının yüzü: krem tahta blok, içi dümdüz (harfi oyun yazar)."""
    kutu('k', (0, 0, 0), (4.5, 1.2, 4.5), malzeme('kal', '#e0cfa6', 0.6, sss=0.06, gurultu=0.03, gurultu_olcek=0.8), pah=0.42, parca=6)
    kutu('ky', (0, -0.42, 0.10), (3.7, 0.7, 3.7), malzeme('kal2', '#efe4c8', 0.55, sss=0.06), pah=0.30, parca=5)
    cekim('kalip', 46, 46, 23, 23, 4, 0)


def muhur():
    """Dere mührü: tırtıklı turuncu rozet, üç dalga."""
    levha('m', [(1.98 * COS(PI2 * k / 90), 1.98 * S(PI2 * k / 90)) for k in range(90)], 0.6, TUR2(), pah=0.12)
    for k in range(18):
        kure('tir', (1.95 * COS(PI2 * k / 18), 0, 1.95 * S(PI2 * k / 18)), (0.36, 0.30, 0.36), TUR2(), C.KOK, seg=20, hal=14)
    levha('m2', [(1.78 * COS(PI2 * k / 60), 1.78 * S(PI2 * k / 60)) for k in range(60)], 0.5, TUR(), y=-0.25, pah=0.14)
    for z, w in ((0.72, 1.05), (0.0, 1.28), (-0.72, 1.05)):
        dalga(None, -w, w, z, 0.16, KREM(), y=-0.50, boy=0.19, n=1.5)
    cekim('muhur', 50, 50, 25, 25, 4, 0)


def cilt():
    """Yedi sayfalık cilt: lacivert kapak, turuncu sırt, krem yapraklar."""
    b = bos('c', C.KOK, (0, 0, 2.6), (0, 0, 24))
    kutu('yaprak', (0.1, 0, 0), (3.5, 1.05, 4.5), KREM(), b, pah=0.1)
    for y in (-0.72, 0.72):
        kutu('kapak', (0, y, 0), (4.0, 0.34, 5.0), LACI(), b, pah=0.14)
    kutu('sirt', (-1.95, 0, 0), (0.55, 1.75, 5.0), TUR(), b, pah=0.24)
    for z in (0.55, -0.15):
        dalga(b, -0.85, 1.25, z, 0.14, TUR(), y=-0.94, boy=0.17, n=1.5)
    boru('ayrac', [(0.9, -0.1, -2.1), (1.0, -0.5, -2.7), (0.8, -0.7, -3.1)], (0.16, 0.18, 0.14), TUR2(), b, n=12, seg=10, yassi=0.4)
    cekim('cilt', 60, 66, 29, 60, 4, 12)


def deste():
    """Boş kâğıt destesi (kalan kâğıt göstergesi)."""
    for i, (don, x) in enumerate(((4, 0.1), (-5, -0.1), (2, 0.0), (-2, 0.1))):
        b = bos('d', C.KOK, (x, 0, 0.35 + 0.46 * i), (0, 0, don))
        kutu('k', (0, 0, 0), (4.3, 5.2, 0.34), KREM() if i % 2 else KREM2(), b, pah=0.10)
    for i in range(3):
        kutu('s', (0.05, 1.3 - 1.0 * i, 1.94), (2.7 if i else 1.6, 0.34, 0.04), LACI(), pah=0.01)
    cekim('deste', 56, 52, 28, 32, 4, 48)


def tabaka(ad, w, h, renk, gx, gz, kivrim, y=0.0):
    """İnce kâğıt: ortası dümdüz (yazı gelir), köşeleri hafif kıvrık."""
    v, f, n = [], [], 44
    for i in range(n + 1):
        for j in range(n + 1):
            x, z = gx + w * (j / n - 0.5), gz + h * (i / n - 0.5)
            c = lambda sx, sz: max(0.0, 1 - math.hypot(x - gx - sx * w / 2, z - gz - sz * h / 2) / 3.6) ** 2
            v.append((x, y - kivrim * (c(1, -1) + 0.55 * c(-1, 1)) - 0.10 * S(x * 0.9) * max(0.0, abs(z - gz) * 2 / h - 0.8), z))
    for i in range(n):
        for j in range(n):
            f.append((i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j))
    o = nesne(ad, v, f, renk, C.KOK)
    t = o.modifiers.new('k', 'SOLIDIFY')
    t.thickness, t.offset = 0.12, 0


def kagit():
    """Gazete yaprağı: dokuz parçaya bölünüp (border-image) her boya gerilir; altında ikinci yaprak."""
    tabaka('alt', 27.2, 27.0, KREM2(), 0.35, -0.42, 0.5, y=1.1)
    tabaka('ust', 27.4, 27.2, malzeme('gazete', '#eee5cf', 0.85, sss=0.04), -0.1, 0.25, 1.9)
    cekim('kagit', 290, 290, 145, 145, 2, 0)


def kasa():
    """Harf kasasının tepsisi (border-image): lacivert çerçeve, içi açık mürekkep mavisi."""
    kutu('dis', (0, 0.6, 0), (31.4, 1.6, 21.4), LACI(), pah=1.0, parca=6)
    kutu('kenar', (0, 0.1, 0), (31.0, 1.8, 21.0), malzeme('kasak', '#4a5da3', 0.45, kaplama=0.3), pah=0.8, parca=6)
    kutu('ic', (0, -0.62, 0), (29.2, 0.6, 19.2), LACI2(), pah=0.28, parca=5)
    kutu('ic2', (0, -0.70, -0.12), (28.8, 0.6, 18.7), malzeme('kasai', '#7f8fc4', 0.75), pah=0.24, parca=5)
    cekim('kasa', 320, 220, 160, 110, 2, 0)


def yuva():
    """Dizgi çubuğunun boş yuvası: çelik kenar, içi koyu."""
    kutu('d', (0, 0, 0), (4.6, 1.2, 4.8), CELIK(), pah=0.42, parca=6)
    kutu('i', (0, -0.42, 0.0), (3.9, 0.6, 4.1), LACI2(), pah=0.28, parca=5)
    kutu('i2', (0, -0.50, -0.16), (3.6, 0.6, 3.7), malzeme('yuvai', '#34457f', 0.8), pah=0.22, parca=5)
    cekim('yuva', 47, 49, 23.5, 24.5, 4, 0)


def el():
    """Kunduzun gösteren patisi; dayanak parmağın ucu."""
    b = bos('g', C.KOK, (0, 0, 0), (0, -24, 0))
    K1, K2 = malzeme('pati', '#9a5f36', 0.6, sss=0.08), malzeme('pati2', '#7a4726', 0.6)
    g = bos('h', b, (0.46, 0, -2.0))
    kure('avuc', (0.05, 0, -0.55), (1.12, 0.66, 1.05), K1, g, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y, z), seg=50, hal=34)
    boru('isaret', [(-0.42, -0.05, -0.1), (-0.46, -0.10, 0.9), (-0.46, -0.12, 1.64)], (0.40, 0.38, 0.35), K1, g, n=20, seg=24)
    for x, z in ((0.20, 0.20), (0.68, 0.06), (1.04, -0.24)):
        boru('parmak', [(x, -0.05, z - 0.2), (x + 0.02, -0.52, z + 0.10), (x, -0.66, z - 0.42)], (0.33, 0.34, 0.28), K2, g, n=16, seg=20)
    boru('bas', [(-0.80, -0.2, -0.95), (-0.58, -0.64, -0.55), (0.10, -0.90, -0.38)], (0.35, 0.34, 0.29), K1, g, n=18, seg=22)
    boru('bilek', [(0, 0, -1.3), (0.12, 0, -2.6)], (0.86, 0.94), KREM(), g, n=8, seg=30)
    cekim('el', 52, 60, 14, 8, 4, 0)


# ================================================================ matbaa
def pozla(e):
    bpy.context.scene.view_settings.exposure = e


def pencere(x0, x1, z0, z1):
    """Dere kıyısına bakan pencere: turuncu sabah güneşi, tepeler, kıvrılan dere (kalıbı eslestirme-ustasi'ndan)."""
    cx, r, y0 = (x0 + x1) / 2, (x1 - x0) / 2, 0.0
    kem = [(x0, z0), (x1, z0)] + [(cx + r * COS(math.pi * k / 30), z1 - r * 0.5 + r * 0.5 * S(math.pi * k / 30)) for k in range(31)]
    levha('gok', kem, 0.1, malzeme('gok', '#ffdcae', 1.0, r2='#c5d8ef', eksen='y', aralik=(z0 + 7, z1), isima=0.2), y=-0.10, pah=0.01)
    levha('gunes', [(cx + r * 0.32 + 2.7 * COS(PI2 * k / 48), z0 + 10.4 + 2.7 * S(PI2 * k / 48)) for k in range(48)], 0.1, malzeme('gun', '#ff9d45', 1.0, isima=0.5), y=-0.18, pah=0.01)
    tp = lambda h, g, a, f: [(x0 + 0.1, z0)] + [(x0 + 0.1 + (x1 - x0 - 0.2) * k / 24, z0 + h + g * S(k * a + f)) for k in range(25)] + [(x1 - 0.1, z0)]
    levha('t1', tp(8.2, 1.6, 0.30, 0.4), 0.1, malzeme('t1', '#b9cfd9', 1.0, isima=0.1), y=-0.26, pah=0.01)
    levha('t2', tp(5.6, 1.3, 0.36, 2.8), 0.1, malzeme('t2', '#a5c9ae', 1.0, isima=0.08), y=-0.34, pah=0.01)
    D = [(cx + r * 0.05 + 1.2 * S(k * 0.5), z0 + 5.4 - 5.4 * k / 12, 0.35 + 0.30 * k) for k in range(13)]
    levha('dere', [(x - w, z) for x, z, w in D] + [(x + w, z) for x, z, w in reversed(D)], 0.1, malzeme('dere', '#8fbfe0', 0.5, isima=0.15), y=-0.42, pah=0.01)
    CR = malzeme('cer', '#fbf8ef', 0.55)
    N = [(x0, z0)] + [(cx - r * COS(math.pi * k / 24), z1 - r * 0.5 + r * 0.5 * S(math.pi * k / 24)) for k in range(25)] + [(x1, z0)]
    for a, b in zip(N, N[1:]):
        boru('cr', [(a[0], -0.9, a[1]), (b[0], -0.9, b[1])], (0.8, 0.8), CR, C.KOK, n=3, seg=14)
    kutu('cr', (cx, -0.7, (z0 + z1) / 2 + y0), (0.8, 1.0, z1 - z0), CR, pah=0.2)
    kutu('cr', (cx, -0.65, z0 + (z1 - z0) * 0.55), (x1 - x0, 1.0, 0.8), CR, pah=0.2)
    kutu('den', (cx, -2.2, z0 - 0.5), (x1 - x0 + 3.5, 4.6, 1.2), malzeme('raf', '#8d9ac4', 0.6), pah=0.3)


def harf_dolabi(x0, z0, n, m, gw=6.4, gh=2.9):
    """Harf kasalarının durduğu çekmeceli dolap; her çekmecede turuncu kulp ve krem etiket."""
    W, H = n * gw + 1.6, m * gh + 1.8
    kutu('dolap', (x0 + W / 2, -1.2, z0 + H / 2), (W, 5.0, H), malzeme('dolap', '#7686b8', 0.6), pah=0.4)
    kutu('dolapust', (x0 + W / 2, -1.6, z0 + H + 0.35), (W + 1.4, 6.0, 0.9), malzeme('dolap2', '#5f70a6', 0.55), pah=0.25)
    for i in range(n):
        for j in range(m):
            x, z = x0 + 0.8 + (i + 0.5) * gw, z0 + 0.9 + (j + 0.5) * gh
            kutu('cek', (x, -3.85, z), (gw - 0.5, 0.8, gh - 0.45), malzeme('cek', '#93a2cf', 0.6), pah=0.22)
            kutu('etk', (x - gw * 0.18, -4.3, z + 0.15), (gw * 0.36, 0.14, gh * 0.36), KREM(), pah=0.05)
            boru('kulp', [(x + gw * 0.14, -4.3, z + 0.1), (x + gw * 0.21, -4.8, z - 0.15), (x + gw * 0.28, -4.3, z + 0.1)], (0.17,) * 3, TUR(), C.KOK, n=12, seg=10)


def kagit_destesi(x, z, w, h, don=0):
    b = bos('ds', C.KOK, (x, -1.8, z), (0, 0, don))
    n = max(2, round(h / 0.5))
    for i in range(n):
        kutu('k', (0.12 * S(i * 2.1), 0, h * (i + 0.5) / n), (w, w * 0.6, h / n - 0.06), KREM() if i % 3 else KREM2(), b, pah=0.08)


def hokka(x, z, o, mal):
    """Mürekkep tenekesi; önünde krem etiket."""
    MK.dondur('hokka', [(0.1, 0), (1.5 * o, 0.02), (1.6 * o, 0.2 * o), (1.6 * o, 2.6 * o), (1.75 * o, 2.75 * o), (1.75 * o, 3.0 * o), (0.1, 3.05 * o)], mal, yer=(x, -2.0, z), n=44)
    levha('het', yuvarlak(-0.9 * o, 0.9 * o, -0.6 * o, 0.6 * o, 0.2 * o), 0.2, KREM(), y=-2.0 - 1.62 * o, pah=0.06, yer=(x, z + 1.35 * o))
    dalga(None, x - 0.6 * o, x + 0.6 * o, z + 1.35 * o, 0.10 * o, LACI2(), y=-2.0 - 1.76 * o, boy=0.14 * o, n=1.5)


def lamba(x, ust, z):
    boru('tel', [(x, -5, ust), (x, -5, z + 3.2)], (0.16, 0.16), LACI2(), C.KOK, n=4, seg=10)
    MK.dondur('sapka', [(0.3, 3.4), (0.9, 3.3), (1.2, 2.6), (3.6, 0.5), (3.9, 0.1), (3.7, 0.05), (1.0, 2.2), (0.2, 2.5)], TUR(), yer=(x, -5, z), n=60)
    kure('ampul', (x, -5, z + 0.5), (1.15, 1.15, 1.15), malzeme('ampul', '#fff3d2', 0.3, isima=1.4), C.KOK, seg=30, hal=20)


def rulo(x, z, r, boy):
    MK.dondur('rulo', [(0.45, 0), (r, 0.02), (r, boy), (0.45, boy), (0.45, 0)], KREM(), yer=(x, -2.4, z), n=48)
    MK.halka(r * 0.62, boy + z, 0.05, KREM2(), n=30, yer=(x, -2.4))


def duvar_kur(x0, x1, ust):
    DV = malzeme('duvar', '#dbe1ee', 0.95, r2='#e9e6e6', aralik=(10, 50))
    kutu('dv', ((x0 + x1) / 2, 1.0, ust / 2), (x1 - x0, 2.0, ust + 20), DV, pah=0.02, parca=1)
    kutu('sup', ((x0 + x1) / 2, -0.35, 4), (x1 - x0, 0.9, 22), malzeme('sup', '#b3bedb', 0.8), pah=0.1)
    n = round((x1 - x0) / 7.5)
    g = (x1 - x0) / n
    for i in range(n):
        kutu('supi', (x0 + (i + 0.5) * g, -0.72, 4), (g - 1.1, 0.6, 18), malzeme('sup2', '#becae4', 0.8), pah=0.25)
    kutu('cita', ((x0 + x1) / 2, -0.95, 15.2), (x1 - x0, 1.7, 1.0), malzeme('cita', '#8d9ac4', 0.6), pah=0.25)


def raf_(x0, x1, z):
    kutu('rf', ((x0 + x1) / 2, -2.2, z), (x1 - x0, 5.0, 0.9), malzeme('raf', '#8d9ac4', 0.6), pah=0.25)
    for x in (x0 + 2, x1 - 2):
        kutu('ay', (x, -1.6, z - 1.3), (0.7, 3.2, 1.9), malzeme('raf2', '#7382b4', 0.6), pah=0.2)


def matbaa():
    """Geniş ekranın duvarı: solda dereye bakan pencere, sağda harf dolabı ve raf; orta sakin (önüne gazete gelir)."""
    duvar_kur(-52, 52, 52)
    pencere(-44, -29, 20, 42)
    raf_(27, 46, 30.5)
    for x, r, h in ((30, 1.9, 6.2), (34.2, 1.7, 7.4), (38, 1.9, 5.6)):
        rulo(x, 31, r, h)
    hokka(42.6, 31, 1.05, TUR())
    harf_dolabi(24.5, 2.0, 3, 6, gw=6.9)
    kagit_destesi(30, 22.0, 6.2, 2.6, 4)
    hokka(37.4, 22.0, 1.15, LACI())
    hokka(42.2, 22.0, 0.95, TUR2())
    raf_(-25, -14, 24)
    kagit_destesi(-20.8, 24.5, 5.0, 3.0, -5)
    hokka(-16.5, 24.5, 0.9, LACI())
    for x in (-14, 14):
        lamba(x, 54, 40)
    pozla(-0.25)
    cekim('matbaa', 960, 480, 480, 464, 1.6, 5)
    pozla(0)


def matbaa_dik():
    """Dik ekranın duvarı: üstte pencere ve raf; altı sakin."""
    duvar_kur(-26, 26, 90)
    pencere(-8, 8, 52, 74)
    raf_(10.5, 25, 60)
    rulo(14, 60.5, 1.8, 6.4)
    rulo(18, 60.5, 1.6, 5.2)
    hokka(22, 60.5, 0.95, TUR())
    raf_(-25, -10.5, 60)
    kagit_destesi(-20.5, 60.5, 5.2, 2.8, 5)
    hokka(-14.5, 60.5, 1.0, LACI())
    harf_dolabi(-25, 17, 7, 9, gw=6.9)
    pozla(-0.25)
    cekim('matbaa_dik', 480, 880, 240, 864, 1.5, 5)
    pozla(0)


def tezgah():
    """Kunduz ile presin önündeki tezgâh; yan yana dikişsiz tekrar eder (64 birim), z = 0 üst kenar."""
    kutu('tab', (0, -1.6, -0.75), (200, 6.0, 1.5), malzeme('tab', '#c9d1e4', 0.4, kaplama=0.35), pah=0.4)
    kutu('gov', (0, 0, -9), (200, 5.0, 16), malzeme('gov', '#5d6ea8', 0.6), pah=0.1)
    kutu('cizgi', (0, -2.55, -2.6), (200, 0.4, 0.55), TUR(), pah=0.1)
    for i in range(-12, 12):
        kutu('pano', (4 + 8 * i, -2.5, -9.4), (7.0, 0.5, 10.6), malzeme('pano', '#6f80b8', 0.6), pah=0.24)
    pozla(-0.1)
    cekim('tezgah', 640, 150, 320, 10, 1.6, 5)
    pozla(0)


calistir([*kunduzlar(), ('pres', pres), ('kol', kol_), ('merdane', merdane), ('kalip', kalip), ('muhur', muhur), ('cilt', cilt), ('deste', deste), ('kagit', kagit), ('kasa', kasa), ('yuva', yuva), ('el', el), ('matbaa', matbaa), ('matbaa_dik', matbaa_dik), ('tezgah', tezgah)])
