"""Harf Tanıma (Kum Harfler) çizimleri: sabah kumsalı, silen dalga, plaj havluları, kumdan kale parçaları, deniz kabukları, hasır şapkalı Top
ve kitaplıkta olmayan sözcük resimleri (k_*). Öteki sözcük resimleri kitaplıktan hazır alındı (bkz. paket/harf-tanima.json).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/harf-tanima.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Harfler resim değildir: oyun onları js/games/harf-tanima-motor.js'teki çizgi yollarından kuma oyar.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

D = odunc('bilim-dedektifi')
L = odunc('labirent-avcisi')
torna, halka, daire, yildiz_p = D.torna, D.halka, D.daire, D.yildiz_p
S, COS, PI2 = math.sin, math.cos, 2 * math.pi

m = lambda r, puruz=0.45, kaplama=0.35, **k: malzeme('d' + r + str(k.get('r2', '')) + str(puruz), r, puruz, kaplama=kaplama, **k)
KOYU = lambda: malzeme('goz', '#2b2230', 0.12, kaplama=0.9)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=0.9)
KREM = '#fff6e4'


# ---------------------------------------------------------------- sözcük resimleri: 100 × 100 kare, tek nesne, ilk bakışta tanınır
def soz(f, egim=12, kat=2.5, isik=None):
    def g():
        geri = isik_ayari(**isik) if isik else None
        f()
        if f.__name__ in KAYDIR:                     # büyük gelen: küçült, karenin ortasına al
            o, x, z = KAYDIR[f.__name__]
            C.KOK.scale, C.KOK.location = (o,) * 3, (x, 0, z)
        cekim('k_' + f.__name__, 100, 100, 50, 50, kat, egim)
        if geri:
            geri()
    return 'k_' + f.__name__, g


KAYDIR = {'istakoz': (0.86, 0, 0.1), 'nar': (0.90, 0, -0.35), 'lolipop': (0.93, 0, 0.2), 'sapka': (0.94, -0.35, 0.6), 'ucak': (0.90, 0.25, 0), 'robot': (0.96, 0, -0.1), 'utu': (0.94, 0, -0.2), 'onluk': (0.95, 0, -0.2), 'ordek': (0.98, 0.1, 0.2), 'cadir': (0.95, 0, 0)}


def goz(x, y, z, r=0.34):
    kure('goz', (x, y, z), (r, r * 0.6, r * 1.2), KOYU(), C.KOK, seg=30, hal=20)
    kure('isik', (x - r * 0.28, y - r * 0.52, z + r * 0.45), (r * 0.34, 0.06, r * 0.38), PARLAK(), C.KOK, seg=16, hal=10)


def teker(x, y, z, r):
    levha('lastik', daire(r), 0.9, m('#2f3547', 0.7, 0.1), y=y, pah=0.16, yer=(x, z))
    levha('jant', daire(r * 0.52), 1.0, m('#e9edf4', 0.3, 0.6), y=y - 0.04, pah=0.08, yer=(x, z))


def araba():
    G = m('#e8443a', 0.28, 0.9)
    kutu('govde', (0, 0, -0.7), (8.4, 3.6, 1.9), G, pah=0.75, parca=8)
    kutu('kabin', (-0.35, 0, 1.0), (4.9, 3.2, 2.4), G, pah=0.95, parca=8)
    for x, g in ((-1.45, 1.65), (0.65, 1.75)):
        kutu('cam', (x, -1.62, 1.10), (g, 0.16, 1.25), m('#a9e4f7', 0.12, 1.0), pah=0.28)
    for x in (-2.5, 2.5):
        teker(x, -1.65, -1.75, 1.15)
        teker(x, 1.65, -1.75, 1.15)
    kure('far', (4.05, -1.0, -0.4), (0.30, 0.42, 0.42), m('#ffe27a', 0.2, 0.8, isima=0.4), C.KOK)
    kutu('tampon', (0, 0, -1.55), (8.9, 3.3, 0.55), m('#f4f0e8', 0.4), pah=0.25)
    kutu('kapi', (-0.42, -1.82, -0.6), (0.10, 0.06, 1.5), m('#a92a26', 0.5), pah=0.02)
    kutu('kol', (0.15, -1.86, -0.15), (0.6, 0.14, 0.18), m('#f4f0e8', 0.4), pah=0.06)


def cetvel():
    d = bos('d', C.KOK, (0, 0, 0), (0, -24, 0))
    kutu('govde', (0, 0, 0), (9.6, 0.5, 2.3), m('#ffc531', 0.35, 0.6), d, pah=0.16)
    for i in range(17):
        b = 1.05 if i % 4 == 0 else 0.6
        kutu('c', (-4.3 + 8.6 * i / 16, -0.27, 1.10 - b / 2), (0.13, 0.06, b), m('#7a4a12', 0.6, 0), d, pah=0.02, parca=1)
    levha('delik', daire(0.34), 0.08, m('#a86a1c', 0.7, 0), d, y=-0.26, pah=0.02, yer=(4.1, -0.62))


def ceviz():
    def kabuk(x, y, z):
        a = math.atan2(z, x)
        q = 1 + 0.05 * S(7 * a + 6 * y) * (1 - y * y) + 0.03 * S(13 * a - 9 * y)
        return (x * q, y * q, z * q * (1 + 0.10 * max(0, z) ** 3))
    M = m('#a8713a', 0.7, 0.15, r2='#d8a566', aralik=(-2.6, 2.6))
    kure('ceviz', (-1.25, 0.3, 0.5), (2.55, 2.4, 2.8), M, C.KOK, sekil=kabuk, rot=(0, -14, 0), seg=90, hal=60)
    boru('dikis', [(-1.25 + 2.62 * S(a) * S(-0.24) + 0.0, 0.3 - 2.45 * COS(a), 0.5 + 2.85 * S(a)) for a in [math.radians(-80 + 160 * i / 12) for i in range(13)]], [0.17] * 13, m('#8a5727', 0.7, 0), C.KOK, n=40, seg=10)
    # açık yarım: içinde ceviz içi
    d = bos('d', C.KOK, (2.0, -1.5, -1.7), (28, 0, -10))
    torna('yarim', [(0.01, -1.5), (1.2, -1.3), (1.95, -0.5), (2.15, 0.35), (1.95, 0.45), (1.75, 0.2), (0.01, 0.05)], M, d, rot=(90, 0, 0), n=60)
    rnd = random.Random(4)
    kaynastir('ic', [(rnd.uniform(-1.15, 1.15), -0.35, rnd.uniform(-1.15, 1.15), rnd.uniform(0.42, 0.66)) for _ in range(20)], m('#f0cf96', 0.6, 0.1), d, aralik=0.07, yumusat=3)
    kutu('ara', (0, -0.95, 0), (0.16, 0.5, 2.7), m('#c08c4c', 0.7, 0), d, pah=0.06)


def cadir():
    B1, B2 = m('#ff8a3c', 0.7, 0.05), m('#ffd08a', 0.75, 0.05)
    U = [(-4.5, -3.3), (0, 3.5), (4.5, -3.3)]
    levha('arka', U, 5.0, B1, y=1.6, pah=0.28)
    levha('ic', [(-2.1, -3.25), (0, 1.5), (2.1, -3.25)], 0.2, m('#6a3a2a', 0.9, 0), y=-0.95, pah=0.02)
    for s in (-1, 1):
        levha('perde', [(s * 2.25, -3.25), (s * 0.05, 1.7), (s * 1.5, -0.8), (s * 3.2, -3.25)][::s], 0.22, B2, y=-1.15, pah=0.08)
        boru('kaz', [(s * 4.6, -0.9, -3.3), (s * 0.18, -0.9, 3.9)], (0.17, 0.17), m('#8a5a30', 0.6), C.KOK, n=6, seg=12)
        boru('ip', [(s * 4.4, -1.0, -2.9), (s * 5.0, -1.6, -3.7)], (0.07, 0.07), m('#f4ead2', 0.8, 0), C.KOK, n=5, seg=8)
    levha('bayrak', [(0, 3.9), (1.7, 4.35), (0, 4.8)][::-1], 0.14, m('#2fa9c9', 0.6), y=-0.9, pah=0.04)
    boru('direk', [(0, -0.9, 3.3), (0, -0.9, 4.9)], (0.13, 0.13), m('#8a5a30', 0.6), C.KOK, n=5, seg=10)
    kure('cim', (0, 0, -3.5), (5.1, 2.6, 0.55), m('#7cc957', 0.9, 0), C.KOK)


def gokkusagi():
    for i, r in enumerate(('#ef4b45', '#ff9a32', '#ffd23c', '#53b84c', '#3f93e6', '#8f60d6')):
        q = 4.35 - 0.56 * i
        halka('yay', q, 0.31, m(r, 0.4, 0.4), rz=q * 1.0, yer=(0, 0, -1.7), a0=0, a1=180, n=80)
    for s in (-1, 1):
        kaynastir('bulut', [(s * 2.9, -0.4, -1.95, 1.25), (s * 4.0, -0.3, -2.1, 0.95), (s * 1.9, -0.3, -2.2, 0.9), (s * 3.3, -0.5, -1.35, 0.85)], m('#ffffff', 0.85, 0, sss=0.2, isima=0.08), aralik=0.10, yumusat=6)


def hamburger():
    EK = m('#d98a3a', 0.5, 0.35, r2='#f3b766', aralik=(-1, 1.6))
    kure('ust', (0, 0, 0.75), (3.9, 3.9, 2.9), EK, C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.05)), seg=70, hal=40)
    rnd = random.Random(2)
    for i in range(34):
        a, q = rnd.uniform(0, PI2), rnd.uniform(0.1, 0.86)
        x, y = q * COS(a), q * S(a)
        kure('susam', (3.92 * x, 3.92 * y, 0.75 + 2.95 * math.sqrt(1 - q * q)), (0.20, 0.13, 0.09), m('#fff0cc', 0.6, 0.1), C.KOK, rot=(0, 0, rnd.uniform(0, 180)), seg=14, hal=8)
    torna('marul', [(0.01, 0.35), (4.0, 0.35), (4.25, 0.55), (4.0, 0.75), (0.01, 0.75)], m('#79c94a', 0.6, 0.1), n=120, kabart=lambda t, a: 1 + 0.035 * S(15 * a))
    kutu('peynir', (0, 0, 0.15), (6.4, 6.4, 0.34), m('#ffc93a', 0.45), pah=0.12, rot=(0, 0, 45))
    torna('kofte', [(0.01, -1.05), (3.6, -1.05), (3.95, -0.55), (3.6, 0.0), (0.01, 0.0)], m('#7a432a', 0.85, 0.05), n=70)
    torna('domates', [(0.01, -1.4), (3.7, -1.4), (3.85, -1.22), (3.7, -1.05), (0.01, -1.05)], m('#e8443a', 0.35, 0.5), n=60)
    torna('alt', [(0.01, -2.9), (3.2, -2.9), (3.85, -2.3), (3.9, -1.55), (0.01, -1.45)], EK, n=70)


def ispanak():
    Y, Y2 = m('#2f9a3f', 0.6, 0.2, r2='#5cc158', aralik=(-1, 4)), m('#c9ecae', 0.6, 0.1)
    for i, (a, b, y) in enumerate(((-46, 3.6, 0.4), (46, 3.7, 0.5), (-24, 4.7, 0.1), (25, 4.6, 0.0), (0, 5.4, 0.3), (-10, 3.6, -0.9), (14, 3.4, -1.0))):
        d = bos('y', C.KOK, (0, y, -2.6), (0, a, 0))
        kure('yaprak', (0, 0, b), (1.45, 0.26, 2.0), Y, d, sekil=lambda x, y_, z: (x * (1 + 0.10 * S(9 * z)) * (1.0 - 0.28 * z), y_ + 0.5 * x * x, z), seg=48, hal=40)
        boru('sap', [(0, -0.02, -1.0), (0, -0.05, b * 0.5), (0, -0.24, b + 1.3)], (0.24, 0.17, 0.05), Y2, d, n=16, seg=10)
    kutu('bag', (0, -0.3, -2.7), (2.3, 1.7, 0.9), m('#e8443a', 0.5), pah=0.35)
    kaynastir('kok', [(-0.55, 0, -3.6, 0.45), (0.05, -0.1, -3.75, 0.5), (0.6, 0, -3.6, 0.42)], m('#f3b9a4', 0.7, 0), aralik=0.10)


def istakoz():
    R, R2 = m('#e8402f', 0.3, 0.8), m('#ff7a5c', 0.35, 0.6)
    for i in range(5):
        q = 1.42 - 0.17 * i
        kure('kuyruk', (0, 0.1, -0.7 - 0.92 * i), (q, q * 0.8, 0.72), R if i % 2 == 0 else R2, C.KOK, seg=40, hal=24)
    for a in (-42, -14, 14, 42):
        kure('yuzgec', (1.15 * S(math.radians(a)) * 1.25, 0.1, -4.5 - 0.55 * COS(math.radians(a))), (0.52, 0.24, 0.98), R2, C.KOK, rot=(0, -a, 0), seg=26, hal=18)
    kure('govde', (0, 0, 1.0), (1.75, 1.35, 2.1), R, C.KOK, seg=60, hal=40)
    for s in (-1, 1):
        boru('kol', [(s * 1.3, 0, 1.6), (s * 2.7, -0.1, 1.5), (s * 3.2, -0.2, 2.5)], (0.36, 0.32, 0.36), R2, C.KOK, n=18, seg=12)
        kure('kiskac', (s * 3.35, -0.3, 3.75), (1.08, 0.62, 1.45), R, C.KOK, rot=(0, s * 10, 0), seg=44, hal=30)
        levha('yarik', [(s * 3.2, 5.6), (s * 3.02, 3.9), (s * 2.75, 5.5)][::s], 1.7, m('#a92a26', 0.6), y=-0.3, pah=0.03)
        for k in range(3):
            boru('bacak', [(s * 1.4, 0, 0.7 - 0.55 * k), (s * 2.5, -0.1, 0.5 - 0.7 * k), (s * 2.9, 0, -0.5 - 0.75 * k)], (0.17, 0.15, 0.07), R2, C.KOK, n=14, seg=10)
        boru('anten', [(s * 0.5, -0.3, 2.8), (s * 1.2, -0.5, 4.1), (s * 1.0, -0.6, 5.0)], (0.10, 0.08, 0.04), R2, C.KOK, n=14, seg=8)
        kure('gb', (s * 0.62, -1.15, 1.95), (0.50, 0.42, 0.54), malzeme('gozak', '#ffffff', 0.25, kaplama=0.8), C.KOK, seg=26, hal=18)
        goz(s * 0.58, -1.55, 1.97, 0.27)
    D.gulus(0, -1.42, 0.95, 0.55)


def ip():
    H, H2 = m('#f0cf8a', 0.75, 0.05), m('#d9ab55', 0.8, 0.05)
    P = [(-3.3, 0, -1.9), (-4.3, 0, 1.2), (-2.6, -0.2, 3.7), (0.3, -0.3, 3.2), (1.9, -0.4, 0.8), (0.2, -0.5, -1.5), (-1.6, -0.3, 0.2), (-0.4, 0.2, 2.2), (2.4, 0.3, 2.5), (4.2, 0, 0.6), (3.3, 0, -1.9)]
    boru('ip', P, [0.34] * len(P), H, C.KOK, n=260, seg=14, kabart=lambda t, a: 1 + 0.13 * S(2 * a + 150 * t))
    for x, r in ((-3.3, '#e8443a'), (3.3, '#e8443a')):
        boru('sap', [(x, 0, -1.7), (x, 0, -4.3)], (0.62, 0.72), m(r, 0.35, 0.6), C.KOK, n=10, seg=24)
        boru('bant', [(x, 0, -2.6), (x, 0, -3.1)], (0.70, 0.73), m('#ffd23c', 0.4), C.KOK, n=5, seg=24)


def incir():
    M_ = m('#5c3a78', 0.45, 0.4, r2='#8a62a8', aralik=(-2.6, 2.2))
    armut = lambda x, y, z: (x * (1 - 0.42 * max(0, z) ** 1.4) * (1 + 0.02 * COS(9 * math.atan2(y, x))), y * (1 - 0.42 * max(0, z) ** 1.4), z * (1.10 if z > 0 else 0.86))
    kure('incir', (-1.5, 0.6, 0.3), (2.7, 2.6, 3.1), M_, C.KOK, sekil=armut, rot=(0, -12, 0), seg=80, hal=50)
    boru('sap', [(-2.2, 0.6, 3.4), (-2.5, 0.5, 4.5)], (0.30, 0.22), m('#7fae4a', 0.7), C.KOK, n=6, seg=12)
    # kesilmiş yarım: pembe içi görünür
    d = bos('d', C.KOK, (2.0, -1.4, -1.0), (0, 10, 0))
    P = [(COS(a) * 2.15 * (1 - 0.40 * max(0, S(a)) ** 1.4), S(a) * 2.5 * (1.12 if S(a) > 0 else 0.86)) for a in [PI2 * i / 60 for i in range(60)]]
    levha('kabuk', P, 1.5, M_, d, y=0.4, pah=0.4)
    levha('beyaz', [(x * 0.90, z * 0.90) for x, z in P], 0.3, m('#fbeccf', 0.6, 0.1), d, y=-0.35, pah=0.06)
    levha('ic', [(x * 0.70, z * 0.70) for x, z in P], 0.3, m('#e0566a', 0.4, 0.4, r2='#f08a86', aralik=(-1.6, 1.8)), d, y=-0.45, pah=0.08)
    rnd = random.Random(5)
    for _ in range(46):
        a, q = rnd.uniform(0, PI2), rnd.uniform(0.08, 0.62)
        kure('cek', (q * 2.1 * COS(a) * (1 - 0.3 * max(0, S(a))), -0.62, q * 2.4 * S(a)), (0.11, 0.06, 0.14), m('#ffe3a0', 0.4), d, seg=12, hal=8)


def lolipop():
    boru('sap', [(0.5, 0.2, -5.0), (0, 0.2, 0.5)], (0.23, 0.23), m('#ffffff', 0.5), C.KOK, n=8, seg=14)
    levha('disk', daire(3.05), 1.0, m('#ffffff', 0.25, 0.9), y=0, pah=0.42, yer=(0, 1.55))
    for k, r in enumerate(('#ef4b7a', '#ffc531', '#36b3c8')):
        P = []
        for i in range(46):
            u = i / 45
            a = PI2 * (k / 3) + u * 7.4
            q = 0.18 + 2.62 * u
            P.append((q * COS(a), -0.52 + 0.20 * u ** 6, 1.55 + q * S(a)))
        boru('sarmal', P, [0.10 + 0.40 * min(1, i / 30) for i in range(46)], m(r, 0.25, 0.9), C.KOK, n=130, seg=12, yassi=0.42)


def nar():
    M_ = m('#d92f3f', 0.35, 0.5, r2='#f0604e', aralik=(-3, 3))
    kure('nar', (-0.6, 0.4, -0.2), (3.7, 3.5, 3.5), M_, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.022 * COS(6 * math.atan2(y, x))), y * (1 + 0.022 * COS(6 * math.atan2(y, x))), z), seg=90, hal=60)
    torna('boyun', [(1.0, 0), (0.78, 0.7), (0.95, 1.2)], M_, yer=(-0.6, 0.4, 3.0), n=40)
    for i in range(6):
        a = PI2 * i / 6 + 0.3
        kure('tac', (-0.6 + 0.95 * COS(a), 0.4 + 0.95 * S(a), 4.35), (0.36, 0.18, 0.72), M_, C.KOK, rot=(18 * S(a), 18 * COS(a), math.degrees(a) + 90), seg=20, hal=14)
    # yarık: krem zar ve parlak taneler
    d = bos('d', C.KOK, (0.7, -2.9, -0.55), (0, 0, 12))
    levha('zar', [(1.95 * COS(PI2 * i / 40) * (1 + 0.05 * S(3 * PI2 * i / 40)), 1.75 * S(PI2 * i / 40)) for i in range(40)], 0.7, m('#ffe9b8', 0.6, 0.1), d, y=0, pah=0.22)
    T = [(x * 0.62 + (0.31 if j % 2 else 0), j * 0.56) for j in range(-2, 3) for x in range(-2, 3)]
    for x, z in T:
        if (x / 1.65) ** 2 + (z / 1.45) ** 2 < 1:
            kure('tane', (x, -0.42, z), (0.31, 0.28, 0.34), m('#e0143c', 0.08, 1.0, r2='#ff5a6a', aralik=(-0.3, 0.4)), d, seg=22, hal=16)


def nota():
    N = m('#7a4fd0', 0.25, 0.9)
    for x, z in ((-2.35, -2.7), (2.05, -2.0)):
        kure('bas', (x, 0, z), (1.45, 0.75, 1.08), N, C.KOK, rot=(0, -22, 0), seg=44, hal=28)
    boru('sap', [(-1.15, 0, -2.4), (-1.15, 0, 3.0)], (0.30, 0.30), N, C.KOK, n=6, seg=16)
    boru('sap', [(3.25, 0, -1.7), (3.25, 0, 3.7)], (0.30, 0.30), N, C.KOK, n=6, seg=16)
    levha('kiris', [(-1.43, 2.1), (3.53, 2.8), (3.53, 4.2), (-1.43, 3.5)], 0.95, N, y=0, pah=0.24)


def nal():
    M_ = m('#8fa0b5', 0.25, 0.8, r2='#c3cfdd', aralik=(-4, 4))
    P = []
    for i in range(21):
        a = math.radians(-52 + 284 * i / 20)
        P.append((3.15 * COS(a), 0, 0.5 + 3.5 * S(a)))
    boru('nal', P, [0.88] * 21, M_, C.KOK, n=90, seg=20, yassi=0.62)
    for s in (-1, 1):
        kutu('uc', (s * 1.95, 0, -2.5), (1.35, 1.1, 0.9), M_, pah=0.28, rot=(0, s * 34, 0))
    for i in range(7):
        a = math.radians(-22 + 224 * i / 6)
        kure('civi', (3.15 * COS(a), -0.62, 0.5 + 3.5 * S(a)), (0.26, 0.14, 0.26), m('#4c586b', 0.4), C.KOK, seg=18, hal=12)


def otobus():
    G = m('#ffb524', 0.3, 0.8)
    kutu('govde', (0, 0, 0.45), (9.2, 3.4, 5.0), G, pah=0.8, parca=8)
    kutu('serit', (0, 0, -0.85), (9.3, 3.5, 0.5), m('#e8443a', 0.4), pah=0.2)
    for x in (-3.0, -0.95, 1.1):
        kutu('cam', (x, -1.68, 1.45), (1.65, 0.14, 1.75), m('#a9e4f7', 0.12, 1.0), pah=0.26)
    kutu('kapi', (3.05, -1.68, 0.55), (1.55, 0.14, 3.6), m('#8fd6ee', 0.12, 1.0), pah=0.26)
    kutu('kapic', (3.05, -1.78, 0.55), (0.12, 0.08, 3.5), G, pah=0.03)
    for x in (-2.7, 1.5):
        teker(x, -1.45, -2.2, 1.15)
    kure('far', (4.5, -1.0, -1.3), (0.24, 0.4, 0.4), m('#fff2b0', 0.2, 0.8, isima=0.4), C.KOK)


def ok():
    levha('ok', [(-4.3, -1.15), (0.3, -1.15), (0.3, -3.1), (4.4, 0), (0.3, 3.1), (0.3, 1.15), (-4.3, 1.15)], 1.7, m('#2f9be0', 0.3, 0.8, r2='#56bdf2', aralik=(-3, 3)), y=0, pah=0.26)


def ordek():
    G = m('#ffcf33', 0.5, 0.25, sss=0.05)
    kaynastir('ord', [(0.3, 0, -1.7, 3.0, 2.1, 1.75), (-1.6, 0, 0.2, 1.3, 1.2, 1.4), (-1.9, 0, 2.2, 1.85, 1.75, 1.8), (3.1, 0, -0.9, 0.9, 0.8, 0.9)], G, aralik=0.13, yumusat=8)
    kure('kanat', (1.0, -1.95, -1.4), (1.65, 0.45, 1.0), m('#f5b81f', 0.55, 0.2), C.KOK, rot=(0, -14, 0), seg=40, hal=26)
    kure('gaga', (-3.75, -0.2, 1.95), (1.05, 0.85, 0.36), m('#ff8a2b', 0.4), C.KOK, seg=30, hal=18)
    kure('gaga2', (-3.55, -0.2, 1.62), (0.80, 0.70, 0.24), m('#e87418', 0.4), C.KOK, seg=30, hal=18)
    goz(-2.55, -1.55, 2.75, 0.36)
    kure('su', (0.2, 0, -3.25), (4.7, 2.6, 0.22), m('#8fdcf2', 0.15, 0.9), C.KOK, seg=60, hal=20)
    kure('su2', (0.2, 0, -3.1), (3.7, 2.0, 0.22), m('#c5f0fb', 0.15, 0.9), C.KOK, seg=60, hal=20)


def onluk():
    T, T2 = m('#e8566e', 0.75, 0.05), m('#fff6e4', 0.75, 0.05)
    P = [(-1.6, 3.4), (-1.75, 2.0), (-2.6, 0.9), (-3.5, 0.6), (-3.75, -3.4), (-3.2, -3.95), (3.2, -3.95), (3.75, -3.4), (3.5, 0.6), (2.6, 0.9), (1.75, 2.0), (1.6, 3.4)]
    levha('bez', P, 0.5, T, y=0, pah=0.14)
    levha('cep', [(-1.75, -0.7), (-1.65, -2.4), (-1.2, -2.8), (1.2, -2.8), (1.65, -2.4), (1.75, -0.7)], 0.3, T2, y=-0.33, pah=0.10)
    boru('boyun', [(-1.4, 0, 3.3), (-1.55, 0, 4.4), (0, 0.1, 5.0), (1.55, 0, 4.4), (1.4, 0, 3.3)], [0.20] * 5, T2, C.KOK, n=40, seg=12)
    for s in (-1, 1):
        boru('bag', [(s * 3.4, 0, 0.5), (s * 4.5, -0.1, 0.3), (s * 4.3, -0.2, -1.4)], (0.19, 0.19, 0.17), T2, C.KOK, n=24, seg=12)
    boru('serit', [(-3.6, -0.27, -3.1), (3.6, -0.27, -3.1)], (0.16, 0.16), T2, C.KOK, n=6, seg=10)


def robot():
    G, A_, KR = m('#4fb6d8', 0.3, 0.7), m('#ff8a3c', 0.35, 0.6), m('#eef3f8', 0.3, 0.7)
    kutu('bas', (0, 0, 2.35), (4.6, 3.2, 3.0), G, pah=0.7, parca=8)
    kutu('yuz', (0, -1.55, 2.35), (3.6, 0.3, 1.95), m('#20344f', 0.2, 0.9), pah=0.45)
    for x in (-0.85, 0.85):
        kure('gz', (x, -1.74, 2.55), (0.42, 0.14, 0.50), m('#7ff0ff', 0.2, 0.5, isima=0.9), C.KOK, seg=26, hal=18)
    boru('gul', [(-0.6, -1.76, 1.85), (0, -1.80, 1.66), (0.6, -1.76, 1.85)], (0.10, 0.12, 0.10), m('#7ff0ff', 0.2, 0.5, isima=0.9), C.KOK, n=14, seg=10)
    boru('anten', [(0, 0, 3.8), (0, 0, 4.6)], (0.16, 0.16), KR, C.KOK, n=5, seg=10)
    kure('top', (0, 0, 4.75), 0.42, m('#e8443a', 0.3, 0.8), C.KOK)
    kutu('boyun', (0, 0, 0.7), (1.4, 1.4, 0.7), KR, pah=0.15)
    kutu('govde', (0, 0, -1.25), (4.0, 2.8, 3.4), G, pah=0.6, parca=8)
    kutu('panel', (0, -1.40, -1.1), (2.5, 0.22, 1.8), KR, pah=0.30)
    for x, r in ((-0.7, '#e8443a'), (0, '#ffc531'), (0.7, '#53b84c')):
        kure('dug', (x, -1.56, -0.8), (0.24, 0.12, 0.24), m(r, 0.3, 0.7), C.KOK, seg=18, hal=12)
    kutu('cizgi', (0, -1.54, -1.55), (1.7, 0.08, 0.28), m('#9db0c4', 0.4), pah=0.06)
    for s in (-1, 1):
        kure('kulak', (s * 2.45, 0, 2.35), (0.42, 0.75, 0.75), A_, C.KOK)
        boru('kol', [(s * 2.1, 0, -0.3), (s * 3.3, -0.2, -0.9), (s * 3.4, -0.5, -2.0)], (0.42, 0.40, 0.42), KR, C.KOK, n=16, seg=14)
        kure('el', (s * 3.4, -0.6, -2.45), 0.68, A_, C.KOK)
        kutu('ayak', (s * 1.05, -0.3, -3.65), (1.6, 2.4, 1.3), A_, pah=0.42)


def hasir(kok):
    """Hasır plaj şapkası, mercan kurdele (sözcük resmi ve Top'un başı aynı biçim)."""
    malzeme('haki', '#e2b04c', 0.82, r2='#f8dc92', aralik=(-0.1, 1.0), gurultu=0.08, gurultu_olcek=6)
    malzeme('haki2', '#dba845', 0.82, r2='#f3d080', aralik=(-0.1, 0.5), gurultu=0.08, gurultu_olcek=6)
    malzeme('kusak', '#ff6a58', 0.55)
    L.sapka(kok)


def sapka():
    d = bos('d', C.KOK, (0.25, 0, -3.9), (8, 13, 0))
    d.scale = (2.65,) * 3
    hasir(d)


def ucak():
    B_, K_ = m('#f4f7fb', 0.3, 0.8), m('#e8443a', 0.3, 0.8)
    d = bos('d', C.KOK, (0, 0, 0), (0, -14, 0))
    kure('govde', (0, 0, 0), (4.5, 1.35, 1.45), B_, d, sekil=lambda x, y, z: (x, y * (1 - 0.45 * max(0, -x) ** 1.6), z * (1 - 0.45 * max(0, -x) ** 1.6) + 0.25 * max(0, -x) ** 2), seg=70, hal=44)
    kure('karin', (0.1, 0, -0.35), (4.1, 1.28, 1.18), K_, d, sekil=lambda x, y, z: (x, y * (1 - 0.45 * max(0, -x) ** 1.6), min(z, 0.02) * (1 - 0.3 * max(0, -x))), seg=60, hal=40)
    kure('kanat', (-0.2, -2.6, -1.5), (1.35, 3.0, 0.24), K_, d, rot=(38, 0, 16), seg=44, hal=20)
    kure('kanat', (-0.1, 2.3, 1.2), (1.25, 2.6, 0.24), K_, d, rot=(28, 0, -14), seg=44, hal=20)
    levha('kuyruk', [(-4.4, 0.4), (-5.0, 2.9), (-4.0, 3.0), (-2.5, 0.8)][::-1], 0.42, K_, d, y=0, pah=0.16)
    kure('kuyruk2', (-4.0, -0.9, 0.55), (0.62, 1.25, 0.16), K_, d, seg=30, hal=14)
    for x in (-1.6, -0.4, 0.8):
        kure('cam', (x, -1.22, 0.42), (0.36, 0.14, 0.40), m('#5cc3ec', 0.1, 1.0), d, seg=24, hal=16)
    kure('kokpit', (2.85, -0.45, 0.68), (0.95, 0.75, 0.52), m('#5cc3ec', 0.1, 1.0), d, seg=30, hal=20)


def ucgen():
    levha('uc', [(-4.2, -3.4), (4.2, -3.4), (0, 3.9)], 1.6, m('#ff8a2b', 0.35, 0.6, r2='#ffb04a', aralik=(-3.4, 3.9)), y=0, pah=0.22)


def utu():
    G, A_ = m('#36b3c8', 0.3, 0.8), m('#dfe7ee', 0.18, 1.0)
    taban = [(-4.0, -1.0), (-3.9, 1.0), (-1.5, 1.7), (1.4, 1.45), (4.6, 0), (1.4, -1.45), (-1.5, -1.7)]

    def kat(z0, z1, k0, k1, mal):
        n = len(taban)
        P = egri([Vector((x, y)) for x, y in taban + taban[:1]], 61)[:-1]
        v = [(p.x * k0, p.y * k0 * 1.25, z0) for p in P] + [(p.x * k1 - 0.2 * (1 - k1), p.y * k1 * 1.25, z1) for p in P]
        q = len(P)
        f = [(i, (i + 1) % q, q + (i + 1) % q, q + i) for i in range(q)] + [tuple(range(q))[::-1], tuple(range(q, 2 * q))]
        o = nesne('kat', v, f, mal, C.KOK)
        b = o.modifiers.new('p', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = 0.22, 4, 'ANGLE', math.radians(40)
    kat(-2.9, -2.35, 1.0, 1.0, A_)
    kat(-2.35, -0.2, 0.95, 0.70, G)
    boru('kulp', [(-2.9, 0, -0.4), (-3.0, 0, 1.9), (-0.8, 0, 2.7), (2.1, 0, 2.2), (2.2, 0, -0.2)], (0.62, 0.58, 0.62, 0.58, 0.62), m('#2b7f93', 0.4), C.KOK, n=60, seg=20)
    kure('dug', (0.0, -1.35, -0.9), (0.62, 0.30, 0.62), m('#ffc531', 0.35), C.KOK)
    boru('kablo', [(-3.2, 0, 1.0), (-4.6, 0.3, 1.6), (-4.5, 0.6, 3.3), (-3.2, 0.6, 4.0)], [0.17] * 4, m('#3a4256', 0.6), C.KOK, n=36, seg=10)


def yildiz():
    levha('y', yildiz_p(4.5, 0.52), 1.7, m('#ffb81c', 0.3, 0.7, r2='#ffe05a', aralik=(-4, 4.4)), y=0, pah=0.24)


SOZLER = [araba, cetvel, ceviz, cadir, gokkusagi, hamburger, ispanak, istakoz, ip, incir, lolipop, nar, nota, nal, otobus, ok, ordek, onluk, robot, sapka, ucak, ucgen, utu, yildiz]


# ---------------------------------------------------------------- kumsal: yukarıdan bakış. Üstte ince gök ve sığ deniz, köpük, ıslak kum, açık kuru kum
KUM = lambda: malzeme('kumi', '#cf9748', 0.95, r2='#efbe74', aralik=(-3, 13), gurultu=0.05, gurultu_olcek=3.2)


def pur(a, b, t):
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def kumsal(ad, gen, yuk, kat, ufuk, kiyi, islak, bas=0):
    """ufuk, kiyi: karenin üstünden oran; islak: ıslak şeridin eni (birim). Kumun ortası sadedir, üstünde oyun durur."""
    def f():
        E = 34
        geri = isik_ayari(ana=0.62, dolgu=0.70, arka=0.25, dunya=0.88)
        se = S(math.radians(E))
        G, Y = gen / BIRIM, yuk / BIRIM
        rnd = random.Random(7)
        yer = lambda oran: (0.5 - oran) * Y / se
        yu, yk, ya, X = yer(ufuk), yer(kiyi), yer(1.10), G * 0.56
        kiyi_y = lambda x: yk + 3.0 * S(x * 0.046 + 1.1) + 1.5 * S(x * 0.11 + 0.4)
        nesne('gok', [(-G, yu + 1, -3), (G, yu + 1, -3), (G, yu + 1, Y), (-G, yu + 1, Y)], [(0, 1, 2, 3)], malzeme('gokk%d' % gen, '#ffd9a0', 1.0, r2='#6cc4ea', eksen='z', aralik=(0.0, Y * ufuk / COS(math.radians(E)) * 1.1), isima=0.16), C.KOK, duz=True)

        def izgara(nx, ny, nokta, nit, mal):
            v, fc, q_ = [], [], []
            for j in range(ny + 1):
                for i in range(nx + 1):
                    p, t = nokta(-X + 2 * X * i / nx, j / ny)
                    v.append(p)
                    q_.append(t)
            for j in range(ny):
                for i in range(nx):
                    p = j * (nx + 1) + i
                    fc.append((p, p + nx + 1, p + nx + 2, p + 1))
            nesne(nit, v, fc, mal, C.KOK, nitelik={nit: q_})

        def su(x, q):
            y = yu + 2 - (yu + 2 - (yk - 9)) * q
            return (x, y, (0.12 + 0.24 * q) * (1 - 0.88 * pur(0.55, 0.82, q)) * (S(y * 0.36 + 1.2 * S(x * 0.045)) * 0.6 + S(y * 0.8 + x * 0.13) * 0.26) - 0.45), pur(0, 1, 1 - (y - kiyi_y(x)) / (yu - yk) * 1.05)
        izgara(200, 120, su, 'sig', malzeme('denizk', '#1fa9b5', 0.28, r2='#a5eee0', nitelik='sig', aralik=(0.10, 0.98), kaplama=0.4))

        def kum(x, q):
            y0 = kiyi_y(x) + 5
            y = y0 - (y0 - ya) * q
            d = kiyi_y(x) - y
            # rüzgâr izleri: kıyıya yakın yok, aşağıda çok hafif
            iz = 0.055 * S(d * 0.62 + 1.6 * S(x * 0.05) + 0.7 * S(x * 0.17)) * pur(islak, islak + 24, d)
            return (x, y, -0.85 + 1.35 * pur(-4, 13, d) + 0.10 * S(x * 0.13 + y * 0.07) + iz), pur(islak * 0.35, islak * 1.25, d + 2.2 * S(x * 0.07 + 2))
        izgara(300, 260, kum, 'kuru', malzeme('kumk', '#e2b06f', 0.62, r2='#ffe4b0', isima=0.10, nitelik='kuru', aralik=(0.04, 0.96), gurultu=0.022, gurultu_olcek=0.9))
        K0 = malzeme('kopukk', '#ffffff', 0.85, isima=0.14)
        for kay, r, fz in ((0.2, 0.95, 0.0), (8.0, 0.42, 2.1), (15.0, 0.26, 4.0)):
            P = [(-X + 2 * X * i / 100, 0, 0) for i in range(101)]
            P = [(x, kiyi_y(x) + kay + 0.8 * S(x * 0.31 + fz), 0.02) for x, _, _ in P]
            boru('kop', P, [r * (0.70 + 0.30 * S(i * 0.8 + fz)) for i in range(101)], K0, C.KOK, n=330, seg=10, yassi=2.2)
        for i in range(260):                          # köpük baloncukları
            x = rnd.uniform(-X, X)
            kure('kb', (x, kiyi_y(x) + rnd.uniform(-1.6, 3.4), 0.05), rnd.uniform(0.12, 0.42), K0, C.KOK, seg=12, hal=8)
        KV = malzeme('kivrimk', '#e6fff9', 0.6, isima=0.12)
        for i in range(26 if gen > 1000 else 16):
            q = rnd.uniform(0.06, 0.74)
            y, x, b = yu + (yk - yu) * q, rnd.uniform(-G * 0.5, G * 0.5), rnd.uniform(1.8, 4.2) * (0.5 + 0.7 * q)
            boru('kv', [(x - b, y, 0.15), (x - b * 0.4, y + 0.6, 0.3), (x + b * 0.35, y - 0.4, 0.3), (x + b, y + 0.3, 0.15)], [0.03, 0.15 * (0.5 + q), 0.15 * (0.5 + q), 0.03], KV, C.KOK, n=18, seg=8, yassi=2.0)
        # ufukta yelkenli
        d = bos('yel', C.KOK, (bas * G, yu - 3, 0))
        d.scale = (0.42 if gen > 1000 else 0.30,) * 3
        levha('tekne', [(-5.5, 1.6), (-4.2, 0), (4.2, 0), (5.5, 1.6)][::-1], 2.4, malzeme('tekne', '#ff6a58', 0.5), d, y=0, pah=0.3)
        levha('yel1', [(0.4, 2.2), (0.4, 11), (5.4, 2.2)][::-1], 0.4, malzeme('yel1', '#ffffff', 0.7, isima=0.2), d, y=0, pah=0.1)
        levha('yel2', [(-0.4, 2.2), (-3.8, 2.2), (-0.4, 9.2)][::-1], 0.4, malzeme('yel2', '#ffd45c', 0.7, isima=0.1), d, y=0, pah=0.1)
        # kenarlarda birkaç kabuk ve çakıl; orta boş
        for i in range(20):
            x = (1 if i % 2 else -1) * rnd.uniform(0.30, 0.49) * G
            y = yk - islak - 6 - (yk - islak - 6 - yer(0.99)) * rnd.uniform(0.02, 1)
            kure('ck', (x, y, 0.62), (rnd.uniform(0.35, 0.85), rnd.uniform(0.3, 0.65), 0.3), malzeme('ckk%d' % (i % 3), ('#f0cf98', '#f6b7a2', '#bfe3dc')[i % 3], 0.6), C.KOK, seg=18, hal=10)
        kamera(gen, yuk, 0, 0, kat, E)
        OLCU[ad] = dict(w=gen, h=yuk, ax=gen / 2, ay=yuk / 2)
        bpy.context.view_layer.update()
        cek(os.path.join(arguman('cikis'), ad + '.png'))
        geri()
    return ad, f


def dalga():
    """Silen dalganın ön kenarı: kabarık köpük, arkasında sığ turkuaz su. Suyun gerisini oyun düz renkle sürdürür (#48c3c4)."""
    geri = isik_ayari(ana=0.62, dolgu=0.70, arka=0.25, dunya=0.88)
    rnd = random.Random(3)
    X = 84
    on = lambda x: 2.6 * S(x * 0.105 + 0.5) + 1.5 * S(x * 0.23 + 1.7) + 0.8 * S(x * 0.51)
    v, fc, sig = [], [], []
    nx, ny = 300, 60
    for j in range(ny + 1):
        q = j / ny
        for i in range(nx + 1):
            x = -X + 2 * X * i / nx
            y = on(x) * (1 - q) ** 2 + 34 * q
            v.append((x, y, 0.9 * min(1, q * 9) ** 0.5 + 0.22 * S(y * 0.5 + 0.8 * S(x * 0.08))))
            sig.append(q)
    for j in range(ny):
        for i in range(nx):
            p = j * (nx + 1) + i
            fc.append((p, p + 1, p + nx + 2, p + nx + 1))
    nesne('su', v, fc, malzeme('suon', '#c9f6ec', 0.25, r2='#48c3c4', nitelik='sig', aralik=(0.05, 0.75), kaplama=0.5), C.KOK, nitelik={'sig': sig})
    K0 = malzeme('kopukk', '#ffffff', 0.85, isima=0.14)
    T = []
    for i in range(330):
        x = -X + 2 * X * i / 329
        T.append((x + rnd.uniform(-0.3, 0.3), on(x) + rnd.uniform(-0.5, 0.9), 0.5 + rnd.uniform(-0.1, 0.4), rnd.uniform(0.75, 1.35)))
    kaynastir('kopuk', T, K0, aralik=0.16, yumusat=4)
    for kay, r, fz in ((6.0, 0.5, 1.2), (12.5, 0.32, 3.0)):
        P = [(x, on(x) * 0.7 + kay + 1.1 * S(x * 0.27 + fz), 1.0) for x in [-X + 2 * X * i / 110 for i in range(111)]]
        boru('kop', P, [r * (0.6 + 0.4 * S(i * 0.7 + fz)) for i in range(111)], K0, C.KOK, n=360, seg=10, yassi=2.0)
    for i in range(420):
        x = rnd.uniform(-X, X)
        kure('kb', (x, on(x) + rnd.uniform(-1.5, 7.0) + 1.0, 0.95), rnd.uniform(0.12, 0.38), K0, C.KOK, seg=12, hal=8)
    cekim('dalga', 1600, 250, 800, 214, 1.0, 40)
    geri()


# ---------------------------------------------------------------- havlu: kuma serili, ortası krem, uçları çizgili ve püsküllü
def havlu(ad, r, r2):
    def f():
        geri = isik_ayari(ana=0.62, dolgu=0.75, arka=0.2, dunya=0.95)
        B, H = 5.5, 6.0
        z = lambda x, y: 0.16 * S(x * 0.85 + 0.6 * y) + 0.13 * S(y * 1.05 + 1.3) + 0.10 * S(1.9 * x - 0.8 * y)

        def serit(y0, y1, mal):
            nx, ny = 70, max(4, round((y1 - y0) * 7))
            v = [(-B + 2 * B * i / nx, y0 + (y1 - y0) * j / ny, z(-B + 2 * B * i / nx, y0 + (y1 - y0) * j / ny)) for j in range(ny + 1) for i in range(nx + 1)]
            fc = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
            o = nesne('bez', v, fc, mal, C.KOK)
            k = o.modifiers.new('k', 'SOLIDIFY')
            k.thickness, k.offset = 0.30, 1
        R, R2_, KR = malzeme('hv' + r, r, 0.9), malzeme('hv' + r2, r2, 0.9), malzeme('hvk', '#fffaf0', 0.95)
        for s in (-1, 1):
            L_ = [(6.0, 5.55, R), (5.55, 5.25, KR), (5.25, 4.45, R2_), (4.45, 4.15, KR), (4.15, 3.95, R)]
            for a, b, q in L_:
                serit(min(s * a, s * b), max(s * a, s * b), q)
            for i in range(17):
                x = -B + 0.32 + (2 * B - 0.64) * i / 16
                boru('pus', [(x, s * 5.95, z(x, s * 6) + 0.1), (x + 0.06 * S(i * 2.1), s * 6.5, 0.12), (x + 0.12 * S(i * 1.3), s * 6.95, 0.05)], (0.15, 0.17, 0.11), R if i % 2 else KR, C.KOK, n=8, seg=8)
        serit(-3.95, 3.95, KR)
        cekim(ad, 124, 146, 62, 74, 2.6, 82)
        geri()
    return ad, f


# ---------------------------------------------------------------- kumdan kale: her tur bir parça gelir; hepsi aynı çerçevede
def dis(x, y, z, r, n, mal, boy=0.9, a0=0.0):
    for i in range(n):
        a = PI2 * i / n + a0
        kutu('dis', (x + r * COS(a), y + r * S(a), z), (boy, 0.8, 1.0), mal, pah=0.14, rot=(0, 0, math.degrees(a) + 90))


def kule(x, y, r, b, z0=0.0):
    M_ = KUM()
    torna('kule', [(r * 1.18, z0), (r * 1.08, z0 + b * 0.3), (r * 1.0, z0 + b * 0.8), (r * 1.18, z0 + b * 0.88), (r * 1.18, z0 + b), (0.01, z0 + b)], M_, yer=(x, y, 0), n=60)
    dis(x, y, z0 + b + 0.35, r * 1.0, 8, M_, r * 0.42, 0.2)
    for a in (-0.5, 0.35):
        kutu('pen', (x + r * 1.02 * S(a), y - r * 1.02 * COS(a), z0 + b * 0.55), (r * 0.30, 0.3, b * 0.17), malzeme('kumd', '#8a5c2e', 0.95), pah=0.10, rot=(0, 0, math.degrees(a)))


def kale(i):
    def f():
        M_ = KUM()
        KD = malzeme('kumd', '#8a5c2e', 0.95)
        if i == 1:
            kure('tepe', (0, 0, -0.1), (11.4, 5.4, 1.5), M_, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.03 * S(7 * math.atan2(y, x))), y, max(z, -0.05)), seg=80, hal=30)
            kutu('duvar', (0, -1.2, 2.9), (12.6, 2.2, 3.8), M_, pah=0.35)
            for k in range(7):
                kutu('dis', (-5.4 + 1.8 * k, -1.2, 5.2), (1.0, 1.7, 1.0), M_, pah=0.16)
            levha('kapi', [(x, z) for x, z in yuvarlak(-1.45, 1.45, 0.1, 3.9, 1.44, 10)], 0.5, KD, y=-2.25, pah=0.10)
        elif i == 2:
            kule(-6.9, -0.6, 2.35, 7.6)
        elif i == 3:
            kule(6.9, -0.6, 2.35, 7.6)
        elif i == 4:
            kule(0, 2.6, 3.3, 12.2)
        elif i == 5:
            for x in (-6.9, 6.9):
                torna('kulah', [(2.55, 8.5), (1.9, 9.9), (0.9, 11.9), (0.05, 13.4)], malzeme('kulah', '#ff7a5c', 0.6, kaplama=0.2), yer=(x, -0.6, 0), n=48)
                kure('ucu', (x, -0.6, 13.4), 0.42, malzeme('ucu', '#ffe08a', 0.4), C.KOK)
            for x, r in ((-3.6, '#ff9ab0'), (3.6, '#7fd6d0')):
                kure('kab', (x, -2.4, 2.9), (0.95, 0.35, 0.85), malzeme('kab' + r, r, 0.4, kaplama=0.5), C.KOK, sekil=lambda a, b, c: (a * (1 + 0.05 * COS(12 * math.atan2(c, a))), b, c * (1 + 0.05 * COS(12 * math.atan2(c, a)))), seg=60, hal=24)
        else:
            torna('kulah', [(3.5, 13.1), (2.7, 14.6), (1.3, 17.2), (0.05, 19.0)], malzeme('kulah2', '#26a9b8', 0.6, kaplama=0.2), yer=(0, 2.6, 0), n=48)
            boru('direk', [(0, 2.6, 18.6), (0, 2.6, 22.6)], (0.17, 0.14), malzeme('drk', '#fff6e4', 0.5), C.KOK, n=5, seg=10)
            levha('bayrak', [(0.1, 20.2), (4.2, 21.2), (0.1, 22.4)], 0.22, malzeme('byr', '#ffc531', 0.6), y=2.6, pah=0.06)
        cekim('kale_%d' % i, 240, 250, 120, 228, 2.0, 14)
    return 'kale_%d' % i, f


# ---------------------------------------------------------------- deniz kabuğu (nötr gri: rengi oyun verir), içinde incili açık kabuk
def tarak(eb, r, mal, oluk=0.09, kubbe=1.25, ters=1):
    n, h = 132, 40
    v, f = [], []
    for i in range(h + 1):
        q = i / h
        for j in range(n + 1):
            a = math.radians(-78 + 156 * j / n)
            t = COS(19 * a)
            kenar = 1 - 0.10 * abs(a) ** 2.2 + 0.030 * t * q
            v.append((r * q * kenar * S(a) * 1.02, ters * (-kubbe * S(math.pi * min(1, q * 0.60 + 0.12)) * COS(a * 1.02) - oluk * q * t * (0.4 + 0.6 * abs(q - 0.35) / 0.65)), r * q * kenar * COS(a)))
    for i in range(h):
        for j in range(n):
            a = i * (n + 1) + j
            f.append((a, a + 1, a + n + 2, a + n + 1))
    o = nesne('kabuk', v, f, mal, eb)
    k = o.modifiers.new('kalin', 'SOLIDIFY')
    k.thickness = 0.22
    return o


def kabuk():
    G = malzeme('kabn', '#8f8f8f', 0.4, r2='#e9e9e9', aralik=(0.4, 8.6), kaplama=0.5)
    d = bos('d', C.KOK, (0, 0, -4.3))
    tarak(d, 9.0, G)
    kutu('kulak', (0, -0.55, 0.35), (4.6, 0.7, 1.3), malzeme('kabn2', '#8a8a8a', 0.45, kaplama=0.4), d, pah=0.36)
    cekim('kabuk_n', 190, 120, 95, 66, 2.2, 4)


def inci():
    G = malzeme('kabn', '#8f8f8f', 0.4, r2='#e9e9e9', aralik=(0.4, 8.6), kaplama=0.5)
    IC = malzeme('kabic', '#f4f4f4', 0.25, kaplama=0.9)
    u = bos('u', C.KOK, (0, 1.6, -1.6), (-22, 0, 0))
    tarak(u, 8.2, G, ters=-1)
    a = bos('a', C.KOK, (0, 1.4, -1.8), (-104, 0, 0))
    tarak(a, 8.0, G, ters=1)
    kure('ic', (0, -2.4, -1.9), (5.6, 3.6, 0.7), IC, C.KOK, seg=60, hal=24)
    kure('inci', (0, -3.0, -0.2), 1.75, malzeme('inci', '#ffffff', 0.12, kaplama=1.0, isima=0.10), C.KOK, seg=60, hal=40)
    cekim('inci_n', 190, 130, 95, 84, 2.2, 16)


# ---------------------------------------------------------------- kova ve kürek (kürek harfi yazan kalemdir: ucu dayanak noktası)
def kova():
    KR = malzeme('kovar', '#ff5d5d', 0.35, kaplama=0.6, r2='#ff8b7a', aralik=(0, 6))
    torna('kova', [(0.01, 0), (2.9, 0), (3.0, 0.3), (3.8, 5.8), (4.1, 5.95), (4.1, 6.4), (3.7, 6.4), (3.55, 5.2), (0.01, 5.2)], KR, n=64)
    torna('bant', [(3.18, 1.7), (3.32, 1.75), (3.58, 3.6), (3.42, 3.65)], malzeme('kbant2', '#ffd45c', 0.5), n=64)
    kure('kum', (0, 0, 5.4), (3.55, 3.55, 1.5), KUM(), C.KOK, seg=60, hal=26)
    boru('kulp', [(-3.95, 0, 6.1), (-3.9, -1.6, 4.6), (-2.4, -3.6, 3.3), (0, -4.5, 2.8), (2.4, -3.6, 3.3), (3.9, -1.6, 4.6), (3.95, 0, 6.1)], [0.22] * 7, malzeme('kulp', '#ffffff', 0.4, kaplama=0.5), C.KOK, n=60, seg=12)
    levha('yil', yildiz_p(0.85, 0.5), 0.3, malzeme('kbant2', '#ffd45c', 0.5), y=-3.62, pah=0.08, yer=(0, 4.5))
    cekim('kova', 100, 92, 50, 80, 2.4, 14)


def kurek():
    M_ = malzeme('kurekm', '#23a9bd', 0.32, kaplama=0.6, r2='#4fd0da', aralik=(0, 13))
    d = bos('d', C.KOK, (0, 0, 0), (0, 34, 0))
    kure('bas', (0, 0, 2.3), (1.75, 0.42, 2.35), M_, d, sekil=lambda x, y, z: (x * (1 + 0.18 * z), y + 0.32 * x * x, z), seg=48, hal=30)
    boru('sap', [(0, 0, 4.2), (0, 0, 10.2)], (0.52, 0.46), M_, d, n=10, seg=18)
    boru('tut', [(-1.5, 0, 10.9), (0, 0, 10.4), (1.5, 0, 10.9)], (0.46, 0.52, 0.46), malzeme('tutm', '#ffd45c', 0.4, kaplama=0.4), d, n=20, seg=16)
    cekim('kurek', 104, 124, 12, 114, 2.4, 8)


# ---------------------------------------------------------------- Top: hasır şapka, mercan mendil
K.PALET['top'].update(atki='#ff6a58', atki2='#d9473a')
P_ = K.kareler()


def topcuk(ad, poz, donuk=-48):
    def f():
        kok = sincap('top', poz, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith('percem'):
                o.hide_render = True
        hasir(A_['bas'])
        cekim(ad, 112, 112, 52, 98, 4.0, 8)
    return ad, f


TOPLAR = [
    topcuk('top_bekle', dict(P_['dur_0'], el_l=(0.55, 1.0, 1.20), el_r=(0.80, 0.85, 1.30), agiz='acik')),
    topcuk('top_goster', K.poz(egil=4, bas=(0, 2, 0), el_l=(0.40, 1.0, 1.15), el_r=(1.75, 0.55, 2.25), kuyruk=0.3, kulak=-8, goz='acik', agiz='acik')),
    topcuk('top_dusun', K.poz(egil=2, bas=(9, 5, 0), el_l=(1.32, 0.22, 2.30), el_r=(0.80, 0.70, 1.20), kuyruk=-0.4, kulak=10, goz='acik', agiz='gulus')),
    topcuk('top_sevin', P_['sevinc_1']),
]

HAVLULAR = [havlu('havlu_%d' % i, a, b) for i, (a, b) in enumerate((('#14a3b3', '#7fdcd8'), ('#f2604c', '#ffb199'), ('#f0a916', '#ffdf80'), ('#7f62c9', '#cbb6f2')))]
ISLER = [soz(f) for f in SOZLER] + HAVLULAR + [kale(i) for i in range(1, 7)] + [('kabuk_n', kabuk), ('inci_n', inci), ('kova', kova), ('kurek', kurek), ('dalga', dalga)] + TOPLAR
ISLER += [kumsal('kumsal_yatay', 1536, 864, 1.0, 0.085, 0.235, 24, -0.13), kumsal('kumsal_dik', 780, 1400, 1.1, 0.045, 0.135, 20, -0.16)]
if __name__ == '__main__' or arguman('cikis'):
    calistir(ISLER)
