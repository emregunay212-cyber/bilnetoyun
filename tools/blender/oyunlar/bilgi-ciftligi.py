"""Bilgi Çiftliği: toprak yatağı + dört ürünün üç aşaması, çiftlik manzarası, çiftçi Zıp, hayvanlar, ikonlar (bkz. arac.py).

Yataklar 45 derece yukarıdan görünür; bütün aşamalar aynı kare ölçüsündedir (108x124 çp), oyunda üst üste değişir.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

YESIL = lambda: malzeme('yaprak', '#4aa83c', 0.7, r2='#8ed94f', aralik=(0, 3), sss=0.05)
YESIL2 = lambda: malzeme('yaprak2', '#2f8f48', 0.7, r2='#66c25a', aralik=(0, 3), sss=0.05)
SAP = lambda: malzeme('sap', '#5fae3a', 0.7)


def yaprak(yer, boy, rot, mal, en=0.45):
    """Ucu sivri, ortası çukur yaprak; dibi yer noktasında."""
    d = bos('yd', C.KOK, yer, rot)
    kure('yaprak', (boy / 2, 0, 0), (boy / 2, boy * en / 2, boy * 0.06), mal, d, sekil=lambda x, y, z: (x, y * (1 - 0.55 * x * x) * (1 if x < 0 else 1 - 0.35 * x), z + 0.9 * y * y - 1.6 * (x + 1) ** 2 * 0.25), seg=20, hal=12)


# ---------------------------------------------------------------- yatak ve ürünler
def yatak():
    T, T2, A, A2 = malzeme('toprak', '#6b4327', 0.95, gurultu=0.18, gurultu_olcek=1.8), malzeme('toprak2', '#85542f', 0.95, gurultu=0.2, gurultu_olcek=2.4), malzeme('tahta', '#c98a4b', 0.65, gurultu=0.1, gurultu_olcek=1.2), malzeme('tahta2', '#b57738', 0.65, gurultu=0.1, gurultu_olcek=1.2)
    kutu('toprak', (0, 0, -0.55), (9.3, 9.3, 1.0), T, pah=0.2)
    for y in (-2.95, 0, 2.95):
        boru('karik', [(-4.2, y, -0.12), (0, y, -0.06), (4.2, y, -0.12)], (0.95, 1.05, 0.95), T2, C.KOK, n=20, seg=20, kabart=lambda t, a: 1 + 0.05 * math.cos(17 * t * 6.28 + 3 * a))
    for s in (-1, 1):
        kutu('tahta', (0, s * 4.85, -0.42), (10.4, 0.62, 1.35), A if s < 0 else A2, pah=0.14)
        kutu('tahta', (s * 4.92, 0, -0.42), (0.62, 9.3, 1.30), A2, pah=0.14)
        for t in (-1, 1):
            kutu('kose', (s * 4.92, t * 4.85, -0.30), (0.95, 0.95, 1.75), A, pah=0.18)


def dizi(nx, ny, tohum, kay=0.25):
    rnd = random.Random(tohum)
    X = {2: (-2.1, 2.1), 3: (-2.95, 0, 2.95)}[nx]
    Y = {2: (-2.2, 1.7), 3: (-2.95, 0, 2.95)}[ny]
    return rnd, [(x + rnd.uniform(-kay, kay), y + rnd.uniform(-kay * 0.6, kay * 0.6)) for y in reversed(Y) for x in X]


def fide(kod):
    rnd, N = dizi(3, 3, 3)
    M = dict(mat=YESIL, fen=YESIL2, en=YESIL, tr=lambda: malzeme('yaprakm', '#6fae7c', 0.7, r2='#a9d8a0', aralik=(0, 2)))[kod]()
    for x, y in N:
        a, b = rnd.uniform(-35, 35), rnd.uniform(0.85, 1.15)
        boru('sap', [(x, y, 0.6), (x + 0.03, y, 1.1), (x, y, 0.8 + 0.85 * b)], (0.13, 0.11, 0.09), SAP(), C.KOK, n=8, seg=10)
        for s in (0, 180):
            yaprak((x, y, 0.8 + 0.8 * b), 1.05 * b, (0, -28, a + s), M, 0.62)


def basak(x, y, b, mal_sap, mal, rnd, olgun):
    e, d = rnd.uniform(-0.45, 0.45) * (1.5 if olgun else 0.7), rnd.uniform(-0.3, 0.2)
    boru('sap', [(x, y, 0.5), (x + e * 0.25, y + d * 0.3, 0.6 + b * 0.55), (x + e, y + d, 0.6 + b)], (0.10, 0.09, 0.07), mal_sap, C.KOK, n=10, seg=8)
    kure('basak', (x + e * 1.12, y + d, 0.6 + b + 0.55), (0.30, 0.30, 0.85) if olgun else (0.20, 0.20, 0.62), mal, C.KOK, rot=(0, e * 26, 0), seg=18, hal=30, sekil=lambda p, q, z: (p * (1 + 0.26 * math.cos(z * 15)), q * (1 + 0.26 * math.cos(z * 15)), z))


def bugday(olgun):
    rnd, N = dizi(3, 3, 5)
    S = malzeme('bsap', '#d9b04a', 0.7) if olgun else SAP()
    B = malzeme('basak', '#f0a81f', 0.55, r2='#ffd95e', aralik=(3, 5.4), sss=0.08) if olgun else malzeme('basaky', '#8cc94a', 0.65)
    for x, y in N:
        for k in range(6 if olgun else 5):
            a = k * 1.05 + rnd.uniform(0, 0.5)
            basak(x + 0.72 * math.cos(a), y + 0.42 * math.sin(a), rnd.uniform(2.9, 3.6) if olgun else rnd.uniform(1.7, 2.3), S, B, rnd, olgun)
        for k in range(4):
            yaprak((x + rnd.uniform(-0.4, 0.4), y - 0.3, 0.7), rnd.uniform(1.5, 2.0), (0, rnd.uniform(-70, -48), rnd.choice((-20, 200)) + rnd.uniform(-25, 25)), S if olgun else YESIL(), 0.20)


def domates(olgun):
    rnd, N = dizi(2, 2, 9)
    K, YS = malzeme('dom', '#e8291c', 0.18, kaplama=0.8, r2='#ff6a4d', aralik=(0.6, 4)), malzeme('kap', '#3f9a3a', 0.7)
    for x, y in N:
        b = 1.0 if olgun else 0.66
        kutu('kazik', (x, y + 0.35, 2.3 * b + 0.4), (0.24, 0.24, 4.4 * b), malzeme('kazik', '#c99a62', 0.7), pah=0.06)
        T = [(x, y, 1.0 * b + 0.4, 1.25 * b), (x - 0.65 * b, y - 0.1, 1.9 * b + 0.3, 0.95 * b), (x + 0.65 * b, y, 2.1 * b + 0.3, 0.95 * b), (x, y - 0.1, 3.0 * b + 0.2, 0.90 * b)]
        kaynastir('cali', T, YESIL2(), aralik=0.13, yumusat=3)
        for k in range(16):
            t = rnd.choice(T)
            a, h = rnd.uniform(-3.4, 0.3), rnd.uniform(-0.2, 0.8)
            yaprak((t[0] + t[3] * 0.85 * math.cos(a), t[1] + t[3] * 0.85 * math.sin(a), t[2] + t[3] * h * 0.8), rnd.uniform(0.8, 1.15), (0, rnd.uniform(-25, 25), math.degrees(a)), YESIL(), 0.55)
        for dx, dz in (((-0.95, 1.05), (0.15, 0.72), (1.0, 1.35), (-0.45, 2.15), (0.75, 2.55), (-0.15, 3.35)) if olgun else ((-0.6, 0.9), (0.5, 1.2), (-0.1, 1.95))):
            on = min((t[1] - math.sqrt(max(0.05, t[3] ** 2 - (x + dx - t[0]) ** 2 - (dz + 0.35 - t[2]) ** 2)) for t in T))
            if olgun:
                kure('dom', (x + dx, on - 0.18, dz + 0.35), (0.58, 0.55, 0.52), K, C.KOK, seg=28, hal=18)
                for q in range(5):
                    yaprak((x + dx, on - 0.22, dz + 0.84), 0.36, (0, 12, q * 72), YS, 0.4)
            else:
                d = bos('cc', C.KOK, (x + dx, on - 0.1, dz + 0.4))
                for q in range(5):
                    a = q * 1.2566
                    kure('ta', (0.17 * math.cos(a), 0, 0.17 * math.sin(a)), (0.15, 0.06, 0.15), malzeme('sari', '#ffd83a', 0.5), d, seg=12, hal=8)
                kure('orta', (0, -0.06, 0), 0.09, malzeme('turuncu', '#f59a1c', 0.5), d, seg=10, hal=8)


def aycicegi_bas(yer, r, egim=-32, donus=0.0):
    d = bos('bas', C.KOK, yer, (egim, 0, donus))
    S, S2 = malzeme('tac', '#ffb400', 0.5, r2='#ffd83a', aralik=(-1, 1), sss=0.1), malzeme('tac2', '#ff9d0a', 0.5, sss=0.1)
    for halka, n, R, m, y in ((0, 14, 1.0, S2, 0.06), (1, 14, 0.92, S, -0.03)):
        for k in range(n):
            a = 360 * (k + 0.5 * halka) / n
            kure('tac', (R * r * 0.82 * math.cos(math.radians(a)), y, R * r * 0.82 * math.sin(math.radians(a))), (r * 0.42, r * 0.07, r * 0.19), m, d, rot=(0, -a, 0), sekil=lambda x, q, z: (x, q, z * (1 - 0.45 * x * x)), seg=18, hal=10)
    kure('goz', (0, -0.04 * r, 0), (r * 0.60, r * 0.24, r * 0.60), malzeme('goz', '#5b3216', 0.8, gurultu=0.35, gurultu_olcek=5), d, seg=40, hal=24)
    kure('goz2', (0, -0.16 * r, 0), (r * 0.34, r * 0.13, r * 0.34), malzeme('goz2', '#8a5424', 0.8, gurultu=0.35, gurultu_olcek=6), d, seg=30, hal=16)


def aycicegi(olgun):
    rnd, N = dizi(3, 2, 12, 0.18)
    for i, (x, y) in enumerate(N):
        b = (3.7 + 0.5 * (i % 2)) if olgun else 2.3
        boru('sap', [(x, y, 0.5), (x + 0.08, y, 0.5 + b * 0.5), (x, y - 0.1, 0.5 + b)], (0.19, 0.17, 0.15), SAP(), C.KOK, n=12, seg=12)
        for k in range(4 if olgun else 3):
            z = 0.9 + b * (0.16 + 0.19 * k)
            yaprak((x, y - 0.05, z), 1.35 if olgun else 1.1, (0, -14, (-25, 205, 10, 190)[k] + rnd.uniform(-14, 14)), YESIL(), 0.66)
        if olgun:
            aycicegi_bas((x, y - 0.35, 0.7 + b), 1.32, -34, rnd.uniform(-14, 14))
        else:
            kure('gonca', (x, y - 0.05, 0.75 + b), (0.52, 0.48, 0.60), malzeme('gonca', '#6fbf3f', 0.6), C.KOK, seg=24, hal=16)
            for k in range(6):
                yaprak((x + 0.35 * math.cos(k * 1.05), y + 0.35 * math.sin(k * 1.05), 0.65 + b), 0.72, (0, -72, k * 60), YESIL2(), 0.5)
            kure('uc', (x, y - 0.1, 1.28 + b), (0.24, 0.24, 0.20), malzeme('sari', '#ffd83a', 0.5), C.KOK, seg=14, hal=10)


def lavanta(olgun):
    rnd, N = dizi(3, 3, 15)
    Y = malzeme('lyap', '#6c9c7a', 0.8, r2='#9cc79a', aralik=(0, 2.2))
    M = [malzeme('lav1', '#7a4fd0', 0.6, r2='#b48cff', aralik=(1.6, 4.2), sss=0.08), malzeme('lav2', '#9160e0', 0.6, r2='#cfa8ff', aralik=(1.6, 4.2), sss=0.08)]
    G = malzeme('lavg', '#8f93c0', 0.7)
    for x, y in N:
        kaynastir('dip', [(x, y, 0.75, 0.80), (x - 0.5, y, 0.6, 0.5), (x + 0.5, y, 0.6, 0.5)], Y, aralik=0.13, yumusat=3)
        for k in range(9 if olgun else 7):
            a = k * 2.4
            r = 0.16 + 0.085 * k
            px, py, b = x + r * math.cos(a), y + r * 0.7 * math.sin(a), rnd.uniform(1.5, 2.2) if olgun else rnd.uniform(0.8, 1.2)
            e = (px - x) * 0.75
            boru('sap', [(px, py, 0.8), (px + e * 0.4, py, 0.9 + b * 0.5), (px + e, py - 0.05, 0.9 + b)], (0.06, 0.055, 0.05), malzeme('lsap', '#7fae72', 0.7), C.KOK, n=8, seg=8)
            kure('cicek', (px + e * 1.25, py - 0.06, 0.95 + b + (0.55 if olgun else 0.25)), (0.24, 0.24, 0.72) if olgun else (0.15, 0.15, 0.36), M[k % 2] if olgun else G, C.KOK, rot=(0, e * 24, 0), seg=16, hal=30, sekil=lambda p, q, z: (p * (1 - 0.35 * max(0, z)) * (1 + 0.24 * math.cos(z * 17)), q * (1 - 0.35 * max(0, z)) * (1 + 0.24 * math.cos(z * 17)), z))


URUN = dict(mat=bugday, fen=domates, en=aycicegi, tr=lavanta)


def yatak_karesi(kod, asama):
    def f():
        yatak()
        if asama == 0:
            fide(kod)
        elif asama:
            URUN[kod](asama == 2)
        else:                                                      # boş yatak: küçük artı levhası
            kutu('direk', (0, 0.6, 1.3), (0.34, 0.30, 2.4), malzeme('tahta2', '#b57738', 0.65), pah=0.08)
            d = bos('lev', C.KOK, (0, 0.25, 2.75), (-38, 0, 0))
            levha('levha', yuvarlak_kare(3.1, 2.5, 0.5), 0.36, malzeme('tahta', '#c98a4b', 0.65), d, pah=0.10)
            for o in ((1.55, 0.50), (0.50, 1.55)):
                levha('arti', yuvarlak_kare(o[0], o[1], 0.16), 0.30, malzeme('artib', '#fffaf0', 0.4, isima=0.1), d, y=-0.18, pah=0.06)
        cekim(f'{kod}_{asama}' if asama is not None else 'bos', 108, 124, 54, 84, 4, 45)
    return f


def yuvarlak_kare(w, h, r, n=6):
    P = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            P.append((sx * (w / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a)))
    return P


# ---------------------------------------------------------------- çiftlik manzarası
KIR = lambda: malzeme('ahir', '#d8412f', 0.7, r2='#ee6a4e', aralik=(0, 11), gurultu=0.05, gurultu_olcek=0.8)
BEY = lambda: malzeme('beyaz', '#fff8ea', 0.6)


def ahir(x, y, o=1.0):
    d = bos('ahir', C.KOK, (x, y, 0), (0, 0, -16))
    d.scale = (o, o, o)
    P = [(-4.4, 0), (4.4, 0), (4.4, 5.2), (0, 10.2), (-4.4, 5.2)]
    levha('govde', [(-4.3, 0), (4.3, 0), (4.3, 5.2), (3.0, 8.0), (0, 9.7), (-3.0, 8.0), (-4.3, 5.2)], 9, KIR(), d, pah=0.12)
    C_ = malzeme('cati', '#7b4a5c', 0.6, r2='#9a6478', aralik=(5, 10))
    for s in (-1, 1):
        for a, b in (((4.75, 4.9), (3.15, 8.15)), ((3.25, 8.0), (-0.12, 9.98))):
            ax, az, bx, bz = a[0] * s, a[1], b[0] * s, b[1]
            boyu, aci = math.hypot(bx - ax, bz - az), math.degrees(math.atan2(bz - az, bx - ax))
            kutu('cati', ((ax + bx) / 2, 0, (az + bz) / 2), (boyu, 10.2, 0.42), C_, eb=d, pah=0.10, rot=(0, -aci, 0))
    for sx in (-1, 1):                                              # kapı kanatları
        kutu('kapi', (sx * 1.18, -4.62, 1.95), (2.2, 0.30, 3.8), malzeme('ahir2', '#b8301f', 0.7), eb=d, pah=0.06)
        for z in (0.2, 3.7):
            kutu('per', (sx * 1.18, -4.82, z), (2.2, 0.18, 0.34), BEY(), eb=d, pah=0.05)
        for q in (0.16, 2.2):
            kutu('per', (sx * q, -4.82, 1.95), (0.30, 0.18, 3.8), BEY(), eb=d, pah=0.05)
        kutu('per', (sx * 1.18, -4.80, 1.95), (0.28, 0.14, 4.1), BEY(), eb=d, pah=0.05, rot=(0, 30 * sx, 0))
    kutu('pcer', (0, -4.62, 6.6), (2.1, 0.30, 1.9), BEY(), eb=d, pah=0.08)
    kutu('pic', (0, -4.74, 6.6), (1.5, 0.20, 1.3), malzeme('saman', '#ffcf5a', 0.8), eb=d, pah=0.05)
    boru('silo', [(6.6, 1, 0), (6.6, 1, 5), (6.6, 1, 9)], (1.9, 1.9, 1.9), malzeme('silo', '#c3cfdb', 0.4, kaplama=0.4), d, n=20, seg=40, kabart=lambda t, a: 1 + 0.012 * math.cos(t * 75))
    kure('kubbe', (6.6, 1, 9), (2.05, 2.05, 1.7), malzeme('kubbe', '#e4572e', 0.4, kaplama=0.5), d, sekil=lambda p, q, z: (p, q, max(0, z)), seg=48, hal=30)


def degirmen(x, y, o=1.0):
    d = bos('deg', C.KOK, (x, y, 0))
    d.scale = (o, o, o)
    G = malzeme('degov', '#fff3dc', 0.7, r2='#ffe2b4', aralik=(12, 0))
    boru('kule', [(0, 0, 0), (0, 0, 5), (0, 0, 9.6)], (2.5, 2.0, 1.6), G, d, n=20, seg=40)
    kure('kule2', (0, 0, 9.5), (1.85, 1.85, 1.9), malzeme('degk', '#3f8fd0', 0.5, kaplama=0.4), d, sekil=lambda p, q, z: (p * (1 - 0.25 * max(0, z)), q * (1 - 0.25 * max(0, z)), max(-0.1, z)), seg=44, hal=26)
    kutu('kap', (0, -2.35, 1.3), (1.3, 0.5, 2.5), malzeme('kapi', '#a5683a', 0.7), eb=d, pah=0.2)
    for z in (5.0, 7.3):
        kure('pen', (0, -1.95 if z < 6 else -1.72, z), (0.5, 0.25, 0.55), malzeme('pen', '#6cb6e8', 0.2, kaplama=0.7), d, seg=24, hal=14)


def kanat():
    B, T = malzeme('kbez', '#fffaf0', 0.8), malzeme('tahta2', '#b57738', 0.65)
    for k in range(4):
        d = bos('k', C.KOK, (0, 0, 0), (0, 90 * k + 20, 0))
        kutu('kol', (0, 0, 2.6), (0.28, 0.24, 5.2), T, eb=d, pah=0.06)
        kutu('bez', (0.68, 0.02, 3.2), (1.15, 0.12, 3.7), B, eb=d, pah=0.05)
        for z in (1.5, 2.6, 3.7, 4.8):
            kutu('cubuk', (0.62, -0.06, z), (1.35, 0.14, 0.16), T, eb=d, pah=0.04)
    kure('gobek', (0, -0.2, 0), 0.5, malzeme('degk', '#3f8fd0', 0.5, kaplama=0.4), C.KOK, seg=24, hal=16)
    cekim('kanat', 116, 116, 58, 58, 2.2, 0)


def cit(x0, x1, y, z=0.0):
    A = malzeme('cit', '#fff6e4', 0.6)
    n = round((x1 - x0) / 3.2)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        levha('direk', [(-0.34, 0), (0.34, 0), (0.34, 2.5), (0, 3.0), (-0.34, 2.5)], 0.4, A, C.KOK, y=y, pah=0.06, yer=(x, z))
    for h in (0.8, 1.9):
        kutu('ray', ((x0 + x1) / 2, y + 0.3, z + h), (x1 - x0, 0.28, 0.44), A, pah=0.06)


def balya(x, y, r=1.5, don=20):
    d = bos('balya', C.KOK, (x, y, r), (0, 0, don))
    S, S2 = malzeme('saman1', '#f0b840', 0.9, gurultu=0.2, gurultu_olcek=2.5), malzeme('saman2', '#d9992a', 0.9)
    levha('b', [(r * math.cos(6.2832 * k / 40), r * math.sin(6.2832 * k / 40)) for k in range(40)], 2.2, S, d, pah=0.18)
    boru('sarmal', [((0.15 + 0.030 * k) * r * math.cos(k * 0.62), -1.14, (0.15 + 0.030 * k) * r * math.sin(k * 0.62)) for k in range(26)], [0.07] * 26, S2, d, n=80, seg=8)


def manzara():
    rnd = random.Random(5)
    M0, M1, M2 = malzeme('t0', '#7cc3bd', 0.95, r2='#a4dcc4', aralik=(-4, 8)), malzeme('t1', '#74c56a', 0.95, r2='#9bd873', aralik=(-3, 5)), malzeme('t2', '#68bd49', 0.95)
    for i in range(8):
        kure('t0', (-92 + 26 * i + rnd.uniform(-4, 4), 90, -13), (21, 9, rnd.uniform(14, 21)), M0, C.KOK, seg=60, hal=36)
    for i in range(8):
        kure('t1', (-98 + 27 * i + rnd.uniform(-4, 4), 62, -7), (21, 9, rnd.uniform(7.5, 11.5)), M1, C.KOK, seg=60, hal=36)
    kutu('ova', (0, 24, -1.6), (220, 60, 3.0), M2, pah=0.2)
    gv = malzeme('ugv', '#8a5a3a', 0.9)
    for x, b in ((-86, 2.6), (-79, 3.4), (-60, 2.8), (-34, 3.0), (-29, 2.3), (22, 2.6), (27, 3.3), (56, 2.8), (82, 3.4), (88, 2.6)):
        C.agac(x, 26 + rnd.uniform(-4, 6), 0, b, gv, malzeme('uy%d' % (int(b * 10) % 2), ('#4fae4d', '#6cc24f')[int(b * 10) % 2], 0.9), rnd, 0)
    for x0, r1, r2 in ((-72, '#f0c044', '#ffdb6a'), (4, '#a77be0', '#c9a4f5'), (62, '#f0c044', '#ffdb6a')):   # ekili tarlalar
        for k in range(5):
            boru('sira', [(x0, 17 + 3.4 * k, 0), (x0 + 9, 17 + 3.4 * k, 0.1), (x0 + 18, 17 + 3.4 * k, 0)], (0.9, 1.0, 0.9), malzeme('sira' + r1, r1, 0.9, r2=r2, aralik=(-0.4, 0.9)), C.KOK, n=60, seg=14, kabart=lambda t, a: 1 + 0.12 * math.cos(t * 95))
    ahir(-17, 14, 1.35)
    degirmen(43, 14, 1.35)
    for x, y, r, a in ((-36, 6, 1.9, 24), (-40.5, 8, 1.9, -10), (15, 7, 1.7, 30)):
        balya(x, y, r, a)
    cit(-100, 100, 1.5)
    geri = isik_ayari(0.80, 0.7, 0.5, 0.9)
    cekim('manzara', 1700, 262, 850, 246, 1.18, 9)
    geri()


def cim():
    """Dört yanı birbirine eklenen çimen karosu (tepeden)."""
    rnd, B = random.Random(12), 40.0
    nesne('z', [(-60, -60, -0.4), (60, -60, -0.4), (60, 60, -0.4), (-60, 60, -0.4)], [(0, 1, 2, 3)], malzeme('cz', '#76c54c', 0.9), C.KOK, duz=True)
    MM = [malzeme('cz1', '#70c047', 0.9), malzeme('cz2', '#7dcb52', 0.9)]
    for i in range(420):
        x, y, r = rnd.uniform(-B / 2, B / 2), rnd.uniform(-B / 2, B / 2), rnd.choice((0.35, 0.5, 0.8, 1.3))
        a, rx, ry = rnd.uniform(0, 90), r * rnd.uniform(0.8, 1.4), r * rnd.uniform(0.8, 1.2)
        for kx in (-1, 0, 1):
            for ky in (-1, 0, 1):
                if abs(x + kx * B) < B / 2 + 2 and abs(y + ky * B) < B / 2 + 2:
                    kure('o', (x + kx * B, y + ky * B, -0.4), (rx, ry, r * 0.2), MM[i % 2], C.KOK, rot=(0, 0, a), seg=20, hal=8)
    for i in range(26):
        x, y = rnd.uniform(-B / 2 + 1, B / 2 - 1), rnd.uniform(-B / 2 + 1, B / 2 - 1)
        m = malzeme('cc%d' % (i % 3), ('#ffffff', '#ffd84a', '#ff9fc4')[i % 3], 0.6)
        for q in range(5):
            kure('t', (x + 0.26 * math.cos(q * 1.2566), y + 0.26 * math.sin(q * 1.2566), -0.2), (0.17, 0.17, 0.06), m, C.KOK, seg=10, hal=6)
        kure('g', (x, y, -0.16), 0.11, malzeme('cg', '#f5a623', 0.6), C.KOK, seg=10, hal=6)
    geri = isik_ayari(0.72, 0.5, 0.25, 0.9)
    cekim('cim', 400, 400, 0, 0, 1.3, 90)
    geri()


# ---------------------------------------------------------------- çiftlik halkı
def zip_ciftci(ad, poz, donuk, w=74, h=84):
    def f():
        kok = sincap('zip', poz, donuk)
        bpy.context.view_layer.update()
        kafa = max((o for o in kok.children_recursive if o.type == 'MESH' and o.name.startswith(('kafa', 'bas'))), key=lambda o: o.dimensions.x * o.dimensions.z, default=None)
        K_ = [kafa.matrix_world @ Vector(c) for c in kafa.bound_box]
        ust, mx, my = max(v.z for v in K_), sum(v.x for v in K_) / 8, sum(v.y for v in K_) / 8
        gen = max(v.x for v in K_) - min(v.x for v in K_)
        H, B = malzeme('hasir', '#f2c65a', 0.8, gurultu=0.15, gurultu_olcek=3), malzeme('kurdele', '#e4472e', 0.6)
        d = bos('sapka', C.KOK, (mx, my, ust - 0.42), (-8, 6, 0))
        r = gen / 2
        kure('kenar', (0, 0, 0), (r * 1.28, r * 1.28, 0.16), H, d, sekil=lambda x, y, z: (x, y, z - 1.6 * (x * x + y * y) * 0.6), seg=60, hal=20)
        kure('tepe', (0, 0, 0.02), (r * 0.68, r * 0.68, 0.98), H, d, sekil=lambda x, y, z: (x * (1.04 - 0.1 * max(0, z)), y * (1.04 - 0.1 * max(0, z)), max(0, min(z, 0.86))), seg=48, hal=30)
        boru('serit', [(r * 0.705 * math.cos(6.2832 * i / 30), r * 0.705 * math.sin(6.2832 * i / 30), 0.20) for i in range(31)], [0.12] * 31, B, d, n=60, seg=10)
        cekim(ad, w, h, w / 2, h - 10, 5, 10)
    return ad, f


def inek():
    B, KH, P, S = malzeme('ibeyaz', '#fffdf8', 0.6, sss=0.1), malzeme('kahve', '#a5623a', 0.6), malzeme('pembe', '#ffb3a8', 0.5, sss=0.1), malzeme('siyah', '#2b2320', 0.25, kaplama=0.8)
    kaynastir('govde', [(-0.9, 0, 2.5, 1.65), (0.9, 0, 2.55, 1.55), (0, 0, 2.7, 1.6)], B, aralik=0.10, yumusat=4)
    for x, y in ((-1.5, -0.75), (1.35, -0.75), (-1.5, 0.75), (1.35, 0.75)):
        boru('bacak', [(x, y, 1.7), (x, y, 0.9), (x, y, 0.25)], (0.50, 0.42, 0.42), B, C.KOK, n=8, seg=18)
        kure('toynak', (x, y, 0.20), (0.45, 0.47, 0.28), KH, C.KOK, seg=22, hal=12)
    for x, z, rx, rz in ((-1.2, 3.1, 0.85, 0.65), (0.45, 2.1, 0.70, 0.55), (0.8, 3.6, 0.6, 0.4)):
        y = -math.sqrt(max(0.1, 1.58 ** 2 - (z - 2.6) ** 2)) + 0.10
        kure('leke', (x, y, z), (rx, 0.22, rz), KH, C.KOK, rot=(-(z - 2.6) * 30, 0, 0), seg=28, hal=14)
    d = bos('kafa', C.KOK, (2.3, -0.9, 3.9), (0, 0, 22))
    kure('kafa', (0, 0, 0), (1.12, 1.0, 1.08), B, d)
    kure('leke', (0.58, -0.62, 0.42), (0.50, 0.34, 0.52), KH, d, rot=(0, 0, 30), seg=26, hal=14)
    kure('burun', (0, -0.72, -0.48), (0.78, 0.50, 0.52), P, d)
    for s in (-1, 1):
        kure('delik', (s * 0.27, -1.20, -0.42), (0.08, 0.05, 0.11), malzeme('kpembe', '#d9776c', 0.5), d, seg=12, hal=8)
        kure('goz', (s * 0.46, -0.93, 0.22), (0.15, 0.10, 0.21), S, d, seg=20, hal=14)
        kure('isik', (s * 0.46 - 0.05, -1.03, 0.30), 0.05, malzeme('gbeyaz', '#ffffff', 0.2, isima=0.8), d, seg=10, hal=8)
        kure('kulak', (s * 1.22, 0.05, 0.38), (0.52, 0.14, 0.28), KH if s > 0 else B, d, rot=(0, -s * 16, 0), seg=22, hal=12)
        boru('boynuz', [(s * 0.52, 0, 0.85), (s * 0.72, -0.05, 1.20), (s * 0.62, -0.1, 1.45)], (0.17, 0.13, 0.05), malzeme('boynuz', '#f3dfb8', 0.5), d, n=8, seg=12)
    boru('agiz', [(-0.30, -1.13, -0.70), (0, -1.17, -0.80), (0.30, -1.13, -0.70)], (0.035, 0.04, 0.035), malzeme('kpembe', '#d9776c', 0.5), d, n=8, seg=8)
    boru('kuyruk', [(-2.4, 0.2, 3.2), (-2.9, 0.1, 2.6), (-2.85, 0, 1.7)], (0.12, 0.10, 0.09), B, C.KOK, n=12, seg=10)
    kure('puskul', (-2.85, 0, 1.45), (0.22, 0.2, 0.38), KH, C.KOK, seg=16, hal=12)
    kure('can', (2.0, -1.62, 2.72), 0.27, malzeme('altin', '#ffc02e', 0.2, kaplama=0.8), C.KOK, seg=20, hal=14)
    boru('tasma', [(1.35, -1.35, 3.1), (2.0, -1.55, 2.95), (2.75, -1.2, 3.05)], (0.12, 0.12, 0.12), malzeme('tasma', '#e4472e', 0.5), C.KOK, n=10, seg=10)
    cekim('inek', 78, 66, 38, 59, 4, 10)


def tavuk():
    B, K, S = malzeme('tbeyaz', '#fffdf6', 0.7, sss=0.1), malzeme('ibik', '#e8382c', 0.4, kaplama=0.5), malzeme('gaga', '#ffab24', 0.4)
    kaynastir('govde', [(0, 0, 1.45, 1.15), (0.75, 0, 2.2, 0.72), (-0.85, 0, 1.85, 0.62), (0.80, 0, 2.75, 0.62)], B, aralik=0.07, yumusat=4)
    for k, (dx, dz) in enumerate(((-1.35, 2.35), (-1.2, 2.65), (-1.45, 2.0))):
        kure('kuyruk', (dx, 0, dz), (0.62, 0.16, 0.24), B, C.KOK, rot=(0, 40 + 14 * k, 0), seg=20, hal=12)
    kure('kanat', (-0.15, -1.02, 1.55), (0.72, 0.20, 0.46), malzeme('tkanat', '#f2e6cf', 0.7), C.KOK, rot=(0, 16, 0), seg=28, hal=16)
    for dx, dz, r in ((0.58, 3.38, 0.22), (0.86, 3.48, 0.26), (1.12, 3.30, 0.20)):
        kure('ibik', (dx, 0, dz), (r, 0.12, r * 1.25), K, C.KOK, seg=18, hal=12)
    kure('gaga', (1.55, 0, 2.78), (0.36, 0.17, 0.17), S, C.KOK, sekil=lambda x, y, z: (x, y * (1 - 0.8 * max(0, x)), z * (1 - 0.8 * max(0, x))), seg=20, hal=12)
    kure('sakal', (1.28, -0.02, 2.40), (0.15, 0.11, 0.25), K, C.KOK, seg=14, hal=10)
    kure('goz', (1.02, -0.56, 2.92), (0.10, 0.07, 0.14), malzeme('siyah', '#2b2320', 0.25, kaplama=0.8), C.KOK, seg=14, hal=10)
    for x in (-0.25, 0.35):
        boru('bacak', [(x, -0.2, 0.6), (x, -0.2, 0.12)], (0.09, 0.08), S, C.KOK, n=5, seg=10)
        for a in (-28, 0, 28):
            kure('parmak', (x + 0.18 * math.cos(math.radians(a)), -0.2 + 0.18 * math.sin(math.radians(a)) - 0.02, 0.07), (0.24, 0.06, 0.06), S, C.KOK, rot=(0, 0, a), seg=10, hal=6)
    cekim('tavuk', 42, 46, 21, 41, 5, 10)


def koyun():
    Y, K = malzeme('yun', '#fffaf0', 0.95, r2='#ffffff', aralik=(0, 4), sss=0.25), malzeme('kyuz', '#5a4a4a', 0.6)
    T = [(1.3 * math.cos(a) * q, -0.75 * math.sin(b), 2.0 + 1.0 * math.sin(a) * q, 0.62) for q, b in ((1.0, 0.2), (0.62, 1.1)) for a in (k * 0.7854 for k in range(8))] + [(0, 0, 2.0, 1.35), (0.6, 0, 2.0, 1.2), (-0.6, 0, 2.0, 1.2)]
    kaynastir('yun', T, Y, aralik=0.08, yumusat=2)
    for x in (-0.8, 0.75):
        for y in (-0.5, 0.5):
            boru('bacak', [(x, y, 1.0), (x, y, 0.15)], (0.24, 0.22), K, C.KOK, n=6, seg=14)
    d = bos('kafa', C.KOK, (1.75, -0.7, 2.55), (0, 0, 24))
    kure('kafa', (0, 0, 0), (0.62, 0.62, 0.76), K, d)
    kaynastir('perce', [(1.75, -0.65, 3.25, 0.45), (1.45, -0.6, 3.15, 0.36), (2.05, -0.65, 3.15, 0.36)], Y, aralik=0.07, yumusat=2)
    for s in (-1, 1):
        kure('kulak', (s * 0.75, 0.05, 0.12), (0.36, 0.11, 0.18), K, d, rot=(0, s * 24, 0), seg=18, hal=10)
        kure('gozb', (s * 0.25, -0.55, 0.12), (0.16, 0.09, 0.19), malzeme('gbeyaz', '#ffffff', 0.3), d, seg=18, hal=12)
        kure('goz', (s * 0.24, -0.63, 0.10), (0.085, 0.05, 0.12), malzeme('siyah', '#2b2320', 0.25, kaplama=0.8), d, seg=14, hal=10)
    kure('burun', (0, -0.62, -0.26), (0.14, 0.07, 0.08), malzeme('pembe', '#ffb3a8', 0.5), d, seg=14, hal=8)
    cekim('koyun', 56, 48, 26, 43, 4, 10)


# ---------------------------------------------------------------- ikonlar (28x28 çp)
def ikon(ad, f):
    return ad, lambda: (f(), cekim(ad, 28, 28, 14, 14, 6, 8))


def i_mat():
    rnd = random.Random(3)
    S, B = malzeme('bsap', '#d9b04a', 0.7), malzeme('basaki', '#f0a81f', 0.5, r2='#ffd95e', aralik=(-0.4, 1.2))
    for k, e in enumerate((-0.55, 0, 0.55)):
        boru('sap', [(e * 0.15, 0, -1.15), (e * 0.5, 0, -0.3), (e, 0, 0.2)], (0.07, 0.06, 0.05), S, C.KOK, n=10, seg=8)
        kure('b', (e * 1.18, -0.05, 0.62 + (0.12 if not e else 0)), (0.27, 0.27, 0.62), B, C.KOK, rot=(0, e * 34, 0), seg=20, hal=34, sekil=lambda p, q, z: (p * (1 + 0.28 * math.cos(z * 13)), q * (1 + 0.28 * math.cos(z * 13)), z))
    boru('bag', [(-0.2, -0.12, -0.62), (0, -0.2, -0.62), (0.2, -0.12, -0.62)], (0.1, 0.1, 0.1), malzeme('kurdele', '#e4472e', 0.6), C.KOK, n=6, seg=10)


def i_fen():
    kure('d', (0, 0, -0.15), (1.05, 0.95, 0.90), malzeme('dom2', '#e8291c', 0.15, kaplama=0.9, r2='#ff6a4d', aralik=(-1, 0.8)), C.KOK, sekil=lambda x, y, z: (x * (1 + 0.04 * math.cos(5 * math.atan2(y, x))), y * (1 + 0.04 * math.cos(5 * math.atan2(y, x))), z - 0.18 * math.exp(-7 * (x * x + y * y)) * (z > 0)), seg=64, hal=40)
    for q in range(6):
        yaprak((0, -0.05, 0.80), 0.86, (0, 14, q * 60 + 10), malzeme('kap', '#3f9a3a', 0.7), 0.34)
    boru('sap', [(0, 0, 0.62), (0.05, 0, 0.9), (0.16, 0, 1.12)], (0.10, 0.08, 0.08), SAP(), C.KOK, n=6, seg=10)


def i_en():
    aycicegi_bas((0, 0, 0), 1.12, 0)


def i_tr():
    M = malzeme('lavi', '#7a4fd0', 0.6, r2='#c39bff', aralik=(-0.6, 1.2))
    for k, e in enumerate((-0.6, 0, 0.6)):
        boru('sap', [(e * 0.1, 0, -1.15), (e * 0.5, 0, -0.4), (e, 0, 0.05)], (0.06, 0.055, 0.05), malzeme('lsap', '#7fae72', 0.7), C.KOK, n=10, seg=8)
        kure('c', (e * 1.2, -0.05, 0.50 + (0.15 if not e else 0)), (0.26, 0.26, 0.66), M, C.KOK, rot=(0, e * 32, 0), seg=20, hal=34, sekil=lambda p, q, z: (p * (1 - 0.3 * max(0, z)) * (1 + 0.24 * math.cos(z * 15)), q * (1 - 0.3 * max(0, z)) * (1 + 0.24 * math.cos(z * 15)), z))
    boru('bag', [(-0.2, -0.12, -0.62), (0, -0.2, -0.62), (0.2, -0.12, -0.62)], (0.1, 0.1, 0.1), malzeme('kurdele2', '#ffd257', 0.6), C.KOK, n=6, seg=10)


def traktor():
    K, S, J = malzeme('tkir', '#e4472e', 0.3, kaplama=0.7, r2='#ff7a55', aralik=(-0.6, 1)), malzeme('tsiyah', '#39424e', 0.7), malzeme('jant', '#ffd23f', 0.35, kaplama=0.5)
    kutu('kaput', (0.52, 0, 0.0), (1.05, 0.9, 0.72), K, pah=0.16)
    kutu('kabin', (-0.40, 0, 0.42), (0.95, 0.95, 1.05), malzeme('cam', '#a9e0ff', 0.12, kaplama=0.8), pah=0.12)
    kutu('cati', (-0.40, 0, 1.02), (1.20, 1.10, 0.20), K, pah=0.08)
    kutu('alt', (-0.35, 0, -0.12), (1.05, 1.0, 0.45), K, pah=0.12)
    boru('baca', [(0.72, -0.1, 0.3), (0.72, -0.1, 0.88)], (0.09, 0.09), S, C.KOK, n=5, seg=12)
    for x, z, r in ((-0.48, -0.42, 0.66), (0.80, -0.62, 0.44)):
        for q, m, y in ((1.0, S, 0.0), (0.58, J, -0.10), (0.22, S, -0.16)):
            levha('tek', [(q * r * math.cos(6.2832 * k / 36), q * r * math.sin(6.2832 * k / 36)) for k in range(36)], 0.42, m, C.KOK, y=-0.52 + y, pah=0.08 if q == 1 else 0.03, yer=(x, z))
    kure('far', (1.08, -0.2, 0.05), 0.13, J, C.KOK, seg=14, hal=10)


def sepet():
    S = malzeme('sepet', '#cf8f45', 0.8, r2='#e8b468', aralik=(-1, 0.3))
    kure('s', (0, 0, -0.10), (1.12, 0.82, 0.95), S, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.035 * math.cos(24 * math.atan2(y, x)) * math.cos(22 * z)), y, max(-0.85, min(z, 0.12))), seg=96, hal=50)
    boru('agiz', [(1.12 * math.cos(6.2832 * k / 30), 0.82 * math.sin(6.2832 * k / 30), 0.05) for k in range(31)], [0.12] * 31, malzeme('sepet2', '#b57738', 0.7), C.KOK, n=60, seg=10)
    boru('kulp', [(-1.05, 0, 0.05), (-0.8, 0, 0.85), (0, 0, 1.15), (0.8, 0, 0.85), (1.05, 0, 0.05)], [0.10] * 5, malzeme('sepet2', '#b57738', 0.7), C.KOK, n=30, seg=12)
    for x, m, r in ((-0.55, malzeme('dom2', '#e8291c', 0.15, kaplama=0.9), 0.40), (0.05, malzeme('elma', '#7cc63a', 0.2, kaplama=0.8), 0.42), (0.62, malzeme('por', '#ff9d1c', 0.3, kaplama=0.6), 0.38)):
        kure('m', (x, -0.12, 0.22), r, m, C.KOK, seg=28, hal=18)


def tarla():
    kutu('t', (0, 0, -0.3), (2.1, 1.6, 0.6), malzeme('toprak', '#7a4c2c', 0.95), pah=0.14, rot=(0, 0, 0))
    for x in (-0.65, 0, 0.65):
        yaprak((x, -0.5, 0.0), 0.62, (0, -40, 0), YESIL(), 0.6)
        yaprak((x, -0.5, 0.0), 0.62, (0, -40, 180), YESIL(), 0.6)
        boru('sap', [(x, -0.5, -0.05), (x, -0.5, 0.25)], (0.07, 0.06), SAP(), C.KOK, n=5, seg=8)


P = K.kareler()
CIFTCI = dict(P['dur_0'], agiz='gulus')
SEVINC = dict(P['sevinc_2'], agiz='acik')
isler = [('bos', yatak_karesi('bos', None))] + [(f'{k}_{a}', yatak_karesi(k, a)) for k in URUN for a in (0, 1, 2)]
isler += [('manzara', manzara), ('kanat', kanat), ('cim', cim), ('inek', inek), ('tavuk', tavuk), ('koyun', koyun), zip_ciftci('zip', CIFTCI, -66), zip_ciftci('zip_sevinc', SEVINC, -80, 84, 96)]
isler += [ikon('i_mat', i_mat), ikon('i_fen', i_fen), ikon('i_en', i_en), ikon('i_tr', i_tr), ikon('traktor', traktor), ikon('sepet', sepet), ikon('tarla', tarla)]
calistir(isler)
