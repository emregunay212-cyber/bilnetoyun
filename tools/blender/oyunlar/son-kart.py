"""Son Kart — "Ağaç Ev: dört mevsim kartları". Her renk bir mevsim: ilkbahar yeşil, yaz sarı, sonbahar kiremit, kış mavi, Rüzgâr mor.
Kart yüzünde DİK, kemerli bir pencere durur; sayı, mevsim adı ve amblem gerçek yazı/ayrı resimdir (kart resmine gömülmez).

python -X utf8 A/araclar/sira.py blender --kim isci-son-kart -- tools/blender/oyunlar/son-kart.py <klasör> [--parca kart_*,is_*] [--ornek 32]
Hazır parçalar (kitaplık): hayvanlar matematik-kafe, güneş bilgi-kulesi, yaprak ve kar bilim-dedektifi, el balon-labirenti, konfeti kelime-balonu.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

COS, SIN, PI = math.cos, math.sin, math.pi
MEVSIM = {                                            # kart rengi, açığı, mürekkep (kenar)
    'g': ('#4FA84A', '#7cc873', '#1F5A2A'), 'y': ('#F2B92E', '#ffd666', '#7A4700'), 'r': ('#D4552F', '#ec7f5a', '#7A2612'),
    'b': ('#3F87C9', '#78b4e6', '#173F73'), 'w': ('#7A6BB5', '#a598d8', '#3B2E70'),
}
KREM = lambda: malzeme('krem', '#FFF6E2', 0.9, isima=0.06)


def daire(x, z, r, n=40, a0=0.0, a1=360.0):
    return [(x + r * COS(math.radians(a0 + (a1 - a0) * i / n)), z + r * SIN(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + (a1 - a0 < 360))]


def kemer(cx, r, alt, kol):
    """Altı düz, üstü yarım daire pencere: (cx, kol) kemerin merkezi."""
    return [(cx - r, alt), (cx + r, alt)] + daire(cx, kol, r, 30, 0, 180)


def egik(P, x, z, boy=1.0, don=0.0):
    a = math.radians(don)
    return [(x + boy * (p * COS(a) - q * SIN(a)), z + boy * (p * SIN(a) + q * COS(a))) for p, q in P]


CINAR = [(0, 1.0), (0.17, 0.62), (0.40, 0.72), (0.36, 0.42), (0.95, 0.42), (0.74, 0.14), (0.86, -0.12), (0.42, -0.20), (0.46, -0.44), (0.07, -0.34), (0.06, -0.95),
         (-0.06, -0.95), (-0.07, -0.34), (-0.46, -0.44), (-0.42, -0.20), (-0.86, -0.12), (-0.74, 0.14), (-0.95, 0.42), (-0.36, 0.42), (-0.40, 0.72), (-0.17, 0.62)]


def cicek_bas(x, y, z, r, tac='#ffffff', orta='#ffc22e', n=7, eb=None):
    d = bos('cb', eb or C.KOK, (x, y, z))
    for i in range(n):
        a = 2 * PI * i / n + 0.2
        kure('tac', (0.60 * r * COS(a), 0.03 * (i % 2), 0.60 * r * SIN(a)), (0.44 * r, 0.13 * r, 0.27 * r), malzeme('tac' + tac, tac, 0.6, sss=0.12, isima=0.08), d, rot=(0, -math.degrees(a), 0), seg=24, hal=14)
    kure('orta', (0, -0.10 * r, 0), (0.31 * r, 0.20 * r, 0.31 * r), malzeme('orta' + orta, orta, 0.6), d, seg=24, hal=14)
    return d


def kabartma(m, M):
    """Kartın sağ üstünde, kendi renginin açığıyla mevsim kabartması."""
    x, z, y = 5.3, 9.9, -0.62
    if m == 'g':
        for i in range(6):
            a = 2 * PI * i / 6 + 0.26
            levha('kb', daire(x + 1.5 * COS(a), z + 1.5 * SIN(a), 1.18, 26), 0.3, M, y=y - 0.02 * (i % 2), pah=0.05)
        levha('kb', daire(x, z, 0.95, 26), 0.6, malzeme('kbo', '#c9efb0', 0.6), y=y, pah=0.14)
    elif m == 'y':
        levha('kb', daire(x, z, 1.55, 36), 0.3, M, y=y, pah=0.12)
        for i in range(10):
            a = 2 * PI * i / 10
            levha('kb', egik([(1.95, -0.42), (3.0, 0), (1.95, 0.42)], x, z, 1, math.degrees(a)), 0.3, M, y=y, pah=0.08)
    elif m == 'r':
        levha('kb', egik(CINAR, x, z + 0.1, 3.0, -16), 0.3, M, y=y, pah=0.08)
    elif m == 'b':
        for i in range(3):
            d = 60 * i + 30
            levha('kb', egik([(-2.8, -0.26), (2.8, -0.26), (2.8, 0.26), (-2.8, 0.26)], x, z, 1, d), 0.3 + 0.04 * i, M, y=y, pah=0.05)
        for i in range(6):
            for s in (-1, 1):
                a = math.radians(60 * i + 30)
                levha('kb', egik([(0, -0.22), (1.05, -0.22), (1.05, 0.22), (0, 0.22)], x + 1.7 * COS(a), z + 1.7 * SIN(a), 1, 60 * i + 30 + s * 52), 0.3, M, y=y, pah=0.07)
    else:
        for r0, dx, dz in ((1.25, -0.2, 0.7), (0.85, 1.4, -1.3)):          # rüzgâr kıvrımı
            P = [(x + dx + r0 * COS(t), y, z + dz + r0 * SIN(t)) for t in [math.radians(200 - 25 * k) for k in range(15)]]
            q = P[-1]
            boru('kb', [(x - 3.4, y, z + dz - r0), (x + dx - 0.6, y, z + dz - r0)] + [(x + dx + r0 * COS(math.radians(t)), y, z + dz + r0 * SIN(math.radians(t))) for t in range(-90, 150, 24)], (0.30, 0.28, 0.20), M, C.KOK, n=44, seg=12)
            del P, q


def sus(m):
    """Pencere eşiğinde mevsim süsü."""
    z0 = -11.05
    YS = malzeme('ysus', '#3f9a3c', 0.6, r2='#8fdc62', aralik=(-0.4, 1.4))
    if m == 'g':
        for x, z, r, t in ((-5.0, 0.9, 1.15, '#ffffff'), (-3.4, 0.35, 0.85, '#ffd9e8'), (7.3, 0.7, 1.0, '#ffd9e8')):
            for e in (-38, 34):
                kure('yp', (x + 0.02 * e, -1.5, z0 + z - 0.6), (0.85, 0.12, 0.34), YS, C.KOK, rot=(0, e, 0), seg=20, hal=12)
            cicek_bas(x, -1.75, z0 + z, r, t)
    elif m == 'y':
        for x, z, r in ((-4.9, 0.95, 1.25), (7.3, 0.7, 1.05)):
            for e in (-38, 34):
                kure('yp', (x + 0.02 * e, -1.5, z0 + z - 0.8), (0.95, 0.12, 0.36), YS, C.KOK, rot=(0, e, 0), seg=20, hal=12)
            cicek_bas(x, -1.75, z0 + z, r, '#ff9d2e', '#7a4a1e', 11)
    elif m == 'r':
        levha('yp', egik(CINAR, -4.9, z0 + 0.9, 1.55, 24), 0.22, malzeme('yr1', '#ffb04a', 0.6, isima=0.05), y=-1.75, pah=0.06)
        levha('yp', egik(CINAR, 7.5, z0 + 0.8, 1.25, -34), 0.22, malzeme('yr2', '#ffcf66', 0.6, isima=0.05), y=-1.75, pah=0.06)
        kure('pal', (-2.6, -1.7, z0 + 0.35), (0.56, 0.5, 0.72), malzeme('palg', '#d98a34', 0.35, kaplama=0.5), C.KOK, rot=(0, 24, 0))
        kure('pals', (-2.44, -1.72, z0 + 0.78), (0.64, 0.56, 0.36), malzeme('pals', '#7a4a22', 0.7), C.KOK, rot=(0, 24, 0))
    elif m == 'b':
        KR = malzeme('kar', '#ffffff', 0.7, sss=0.2, r2='#dcecff', aralik=(0.6, -0.8), isima=0.10)
        kaynastir('kar', [(-5.4, -1.7, z0, 1.5, 0.7, 0.85), (-3.4, -1.7, z0 - 0.1, 1.5, 0.7, 0.6), (-1.2, -1.7, z0 - 0.25, 1.6, 0.6, 0.4)], KR, aralik=0.10, yumusat=5)
        kaynastir('kar', [(7.0, -1.7, z0, 1.3, 0.7, 0.8), (5.4, -1.7, z0 - 0.2, 1.3, 0.6, 0.45)], KR, aralik=0.10, yumusat=5)
        kaynastir('kar', [(1.0 + 7.1 * COS(math.radians(a)), -1.2, -0.6 + 7.25 * SIN(math.radians(a)), 1.7, 0.6, 0.62 + 0.18 * SIN(a * 0.9)) for a in range(46, 126, 12)], KR, aralik=0.10, yumusat=9)
    else:
        BL = malzeme('bulutk', '#f3efff', 0.8, sss=0.2, isima=0.08)
        kaynastir('blt', [(-5.6, -1.7, z0 + 0.2, 1.0, 0.6, 0.8), (-4.3, -1.7, z0 + 0.6, 1.3, 0.6, 1.1), (-2.9, -1.7, z0 + 0.15, 1.0, 0.6, 0.7)], BL, aralik=0.09, yumusat=5)
        kaynastir('blt', [(6.4, -1.7, z0 + 0.1, 0.9, 0.6, 0.65), (7.5, -1.7, z0 + 0.35, 1.0, 0.6, 0.85)], BL, aralik=0.09, yumusat=5)


def kart(m):
    def f():
        R, AC, MU = MEVSIM[m]
        geri = isik_ayari(0.60, 0.72, 0.3, 0.92)
        levha('kenar', yuvarlak(-9.95, 9.95, -13.95, 13.95, 1.9, 10), 0.8, malzeme('mu' + m, MU, 0.6), pah=0.12)
        levha('yuz', yuvarlak(-9.35, 9.35, -13.35, 13.35, 1.45, 10), 0.9, malzeme('yz' + m, R, 0.55, r2=AC, aralik=(-9, 22), isima=0.10), y=-0.08, pah=0.10)
        kabartma(m, malzeme('kb' + m, AC, 0.6, isima=0.06))
        # köşe etiketi: üst üste duran elde yalnız burası görünür
        levha('etk', yuvarlak(-9.0, -3.0, 3.4, 13.0, 1.2, 8), 0.5, malzeme('mu' + m, MU, 0.6), y=-0.55, pah=0.08)
        levha('et', yuvarlak(-8.72, -3.28, 3.68, 12.72, 0.98, 8), 0.5, KREM(), y=-0.66, pah=0.06)
        # kemerli pencere
        levha('pk', kemer(1.0, 7.35, -11.9, -1.3), 0.8, malzeme('mu' + m, MU, 0.6), y=-0.50, pah=0.10)
        levha('pv', kemer(1.0, 7.05, -11.7, -1.3), 0.9, malzeme('pv' + m, AC, 0.5, kaplama=0.2, isima=0.06), y=-0.62, pah=0.28)
        levha('cam', kemer(1.0, 6.05, -11.0, -1.3), 0.9, KREM(), y=-0.80, pah=0.05)
        kutu('esik', (1.0, -1.1, -11.7), (16.0, 1.6, 0.95), malzeme('pv' + m, AC, 0.5, kaplama=0.2, isima=0.06), pah=0.28)
        sus(m)
        cekim('kart_' + m, 200, 280, 100, 140, 2, 0)
        geri()
    return ('kart_' + m, f)


def palamut_(x, z, o):
    d = bos('pl', C.KOK, (x, -1.4, z), (0, 14, 0))
    d.scale = (o,) * 3
    kure('g', (0, 0, -0.9), (1.5, 0.9, 2.0), malzeme('palg', '#e09a3e', 0.35, kaplama=0.5, r2='#ffc766', aralik=(-2, 1)), d, sekil=lambda a, b, c: (a * (1 + 0.16 * c), b, c - (0.35 * max(0, -c - 0.8))))
    kure('s', (0, -0.05, 0.5), (1.85, 1.1, 1.15), malzeme('pals', '#7a4a22', 0.7, r2='#a9692f', aralik=(-0.5, 1.2)), d, sekil=lambda a, b, c: (a, b, max(c, -0.3)))
    boru('sp', [(0, 0, 1.5), (0.1, 0, 2.1), (0.4, 0, 2.6)], (0.24, 0.20, 0.22), malzeme('pals2', '#7a4a22', 0.7), d, n=10, seg=10)
    kure('yp', (1.35, 0, 2.2), (1.05, 0.14, 0.5), malzeme('pyp', '#5fb044', 0.6, r2='#a0dd6a', eksen='x', aralik=(-1, 1)), d, rot=(0, -18, 0), seg=24, hal=14)


def arka():
    geri = isik_ayari(0.60, 0.72, 0.3, 0.92)
    KY, KA = malzeme('ark', '#24401f', 0.7), malzeme('ary', '#4b7040', 0.7, r2='#5f8850', aralik=(-14, 14), isima=0.05)
    levha('kenar', yuvarlak(-9.95, 9.95, -13.95, 13.95, 1.9, 10), 0.8, KY, pah=0.12)
    levha('yuz', yuvarlak(-9.35, 9.35, -13.35, 13.35, 1.45, 10), 0.9, KA, y=-0.08, pah=0.10)
    for x, z, a in ((-7.0, 10.9, 45), (7.0, 10.9, -45), (-7.0, -10.9, 135), (7.0, -10.9, -135)):
        kure('kose', (x, -0.62, z), (1.35, 0.14, 0.62), malzeme('arac', '#7fa86a', 0.7), C.KOK, rot=(0, a, 0), seg=26, hal=14)
    levha('pk', kemer(0, 6.3, -8.6, 1.9), 0.8, KY, y=-0.50, pah=0.10)
    levha('pv', kemer(0, 6.0, -8.35, 1.9), 0.9, malzeme('arp', '#e9d6a8', 0.6, isima=0.05), y=-0.62, pah=0.26)
    levha('cam', kemer(0, 5.1, -7.6, 1.9), 0.9, KREM(), y=-0.80, pah=0.05)
    palamut_(0, -0.8, 1.75)
    cekim('kart_arka', 200, 280, 100, 140, 2, 0)
    geri()


# ---------------------------------------------------------------- amblem ve özel kart işaretleri (96×96)
def amb_cicek():
    geri = isik_ayari(0.85, 0.9, 0.5, 1.0)
    cicek_bas(0, 0, 0, 4.1, '#ffffff', '#ffc22e', 8)
    cekim('amb_g', 96, 96, 48, 48, 2.5, 0)
    geri()


MOR = lambda: malzeme('isok', '#3B2E70', 0.45, kaplama=0.4, r2='#5c4c9c', aralik=(-3.5, 3.5))


def ok_ucu(x, z, a, o, mal, y=-0.4):
    levha('uc', egik([(1.75, 0), (-0.75, 1.55), (-0.30, 0), (-0.75, -1.55)], x, z, o, a), 0.9, mal, y=y, pah=0.22)


def is_atla():
    """Kütüğün üstünden atlayan ok: sıradaki atlanır."""
    d = tomruk(1.25, 3.0, malzeme('kbk', '#8a5a34', 0.85, r2='#a9713f', aralik=(-1.2, 1.2)), malzeme('ksk', '#f3d6a0', 0.7), malzeme('kh', '#cf9a5a', 0.7), (0, 0.2, -2.6), 34)
    del d
    M = malzeme('atok', '#e8772e', 0.4, kaplama=0.5, r2='#ffab4a', aralik=(-3, 3.6))
    boru('yay', [(-3.5 + 0.02 * k, -0.2, -2.2) for k in (0,)] + [(3.25 * -COS(t), -0.2, -1.5 + 4.6 * SIN(t)) for t in [PI * (0.06 + 0.80 * k / 14) for k in range(15)]], (0.52, 0.66, 0.62), M, C.KOK, n=60, seg=18)
    ok_ucu(3.08, 0.05, -72, 1.25, M, -0.3)
    cekim('is_atla', 96, 96, 48, 48, 2.5, 6)


def yaprak_ok(r, a0, a1, kal, o, M, M2, zy=1.0):
    """Çember boyunca giden, ucu yaprak biçiminde ok (saat yönünün tersine)."""
    P = [(r * COS(math.radians(a0 + (a1 - a0) * k / 16)), -0.2, zy * r * SIN(math.radians(a0 + (a1 - a0) * k / 16))) for k in range(17)]
    boru('yay', P, (kal * 0.45, kal * 0.95, kal * 1.05), M, C.KOK, n=60, seg=16)
    a = math.radians(a1)
    t = a1 + (90 if a1 > a0 else -90)
    ux, uz = r * COS(a) + o * 0.55 * COS(math.radians(t)), zy * r * SIN(a) + o * 0.55 * SIN(math.radians(t))
    YP = [(1.75, 0), (1.05, 0.75), (0.1, 1.25), (-0.9, 1.45), (-0.45, 0), (-0.9, -1.45), (0.1, -1.25), (1.05, -0.75)]
    levha('uc', egik(YP, ux, uz, o, t), 0.8, M, y=-0.35, pah=0.2)
    levha('dm', egik([(1.25, 0), (-0.45, 0.13), (-0.45, -0.13)], ux, uz, o, t), 0.9, M2, y=-0.42, pah=0.03)


def is_yon():
    M1, M2 = malzeme('yn1', '#2f8f86', 0.45, kaplama=0.4, r2='#63c4b6', aralik=(-3, 3)), malzeme('yn2', '#d9f5ee', 0.6)
    N1 = malzeme('yn3', '#c04a86', 0.45, kaplama=0.4, r2='#ea85b4', aralik=(-3, 3))
    yaprak_ok(2.95, 200, 322, 0.62, 1.15, M1, M2)
    yaprak_ok(2.95, 20, 142, 0.62, 1.15, N1, M2)
    cekim('is_yon', 96, 96, 48, 48, 2.5, 0)


def is_bulut():
    """Yanaklarını şişirmiş, üfleyen bulut."""
    B = malzeme('blt', '#ffffff', 0.8, sss=0.2, r2='#e2dcff', aralik=(1.5, -2.6), isima=0.05)
    kaynastir('blt', [(-0.6, 0, 0.2, 2.6, 1.6, 2.3), (-2.6, 0, -0.6, 1.5, 1.2, 1.35), (0.9, 0, 1.5, 1.6, 1.2, 1.5), (-1.4, 0, 1.7, 1.5, 1.2, 1.4), (1.5, 0, -0.6, 1.5, 1.3, 1.4), (-0.7, 0, -1.4, 2.0, 1.3, 1.1)], B, aralik=0.11, yumusat=5)
    G = malzeme('goz', '#2b2350', 0.3, kaplama=0.7)
    for x in (-1.15, 0.75):
        boru('goz', [(x - 0.42, -1.75, 0.80), (x, -1.80, 1.12), (x + 0.42, -1.75, 0.80)], (0.13, 0.15, 0.13), G, C.KOK, n=16, seg=10)
    for x in (-1.85, 1.55):
        kure('yanak', (x, -1.40, -0.18), (0.72, 0.30, 0.55), malzeme('yanak', '#ffb3c9', 0.8), C.KOK, seg=24, hal=14)
    kure('agiz', (-0.15, -1.72, -0.55), (0.42, 0.3, 0.46), malzeme('agz', '#7a3f6d', 0.6), C.KOK, seg=24, hal=14)
    M = MOR()
    for z, x0, x1 in ((-0.15, 2.9, 4.35), (-1.35, 2.5, 4.4), (-2.6, 0.5, 4.0)):
        boru('ruz', [(x0, -1.2, z), ((x0 + x1) / 2, -1.2, z + 0.16), (x1, -1.2, z)], (0.14, 0.24, 0.16), M, C.KOK, n=18, seg=10)
    cekim('is_bulut', 96, 96, 47, 47, 2.5, 4)


def yon_halka():
    M, M2 = malzeme('yh', '#6d9455', 0.6, r2='#8db873', aralik=(-14, 14)), malzeme('yh2', '#d6e8c2', 0.7)
    yaprak_ok(14.0, 206, 318, 0.95, 1.55, M, M2)
    yaprak_ok(14.0, 26, 138, 0.95, 1.55, M, M2)
    cekim('yon_halka', 320, 320, 160, 160, 1.5, 0)


# ---------------------------------------------------------------- ağaç evin duvarı: camın yeri saydam
TAHTA = ('#eeddba', '#ead7b0', '#f2e3c4', '#e7d2a8')


def duvar(dik):
    def f():
        AH = odunc('satranc').ahsap
        rnd = random.Random(5)
        L = 38.4 if dik else 96.0                       # yarı genişlik
        UST = 30.0
        wx, wr = (30.5, 7.0) if dik else (62.0, 6.5)    # pencere yarı eni, kemer yüksekliği
        z0, z1 = 4.0, 25.5                              # pencere altı ve üstü
        ustz = lambda x: z1 - wr + wr * math.sqrt(max(0.0, 1 - (x / wx) ** 2)) if abs(x) < wx else None
        n = 12 if dik else 28
        g = 2 * L / n
        for i in range(n):                              # dikey tahtalar; pencerenin üstündeki ve altındaki parçalar ayrı
            x0, x1 = -L + i * g + 0.05, -L + (i + 1) * g - 0.05
            r = TAHTA[(i * 5 + 1) % 4]
            M = AH('td%d' % (i % 4), TAHTA[i % 4], 0.045, 'z', 0.8)
            xs = [x0 + (x1 - x0) * k / 8 for k in range(9)]
            del r
            if x1 <= -wx or x0 >= wx:
                levha('tah', [(x0, -1), (x1, -1), (x1, UST + 1), (x0, UST + 1)], 1.0, M, pah=0.14)
                continue
            ic = [(x, ustz(x) if ustz(x) is not None else z0 + 2) for x in xs]
            if x0 < -wx < x1 or x0 < wx < x1:           # pencere kenarına denk gelen tahta: dışta kalan şerit düz iner
                s = -1 if x0 < 0 else 1
                a, b = (x0, -wx) if s < 0 else (wx, x1)
                if b - a > 0.2:
                    levha('tah', [(a, -1), (b, -1), (b, UST + 1), (a, UST + 1)], 1.0, M, pah=0.05)
                a, b = (-wx, x1) if s < 0 else (x0, wx)
                xs = [a + (b - a) * k / 8 for k in range(9)]
                ic = [(x, ustz(x) or z1 - wr) for x in xs]
                x0, x1 = a, b
            levha('tah', [(x0, UST + 1)] + ic + [(x1, UST + 1)], 1.0, M, pah=0.05)
            levha('tah', [(x0, -1), (x1, -1), (x1, z0), (x0, z0)], 1.0, M, pah=0.05)
        # pencere çerçevesi: yuvarlak dal, ortada ince iki çıta
        DAL = AH('dal', '#b98a56', 0.08, 'x', 0.7)
        P = [(-wx, -1.0, z0)] + [(-wx * COS(math.radians(a)), -1.0, z1 - wr + wr * SIN(math.radians(a))) for a in range(0, 181, 9)] + [(wx, -1.0, z0)]
        boru('cer', P, [1.15] * 3, DAL, C.KOK, n=120, seg=18)
        for x in ((-0.34 * wx, 0.34 * wx) if dik else (-0.6 * wx, -0.2 * wx, 0.2 * wx, 0.6 * wx)):
            boru('cita', [(x, -0.7, z0), (x, -0.7, ustz(x))], (0.42, 0.42), DAL, C.KOK, n=4, seg=12)
        kutu('esik', (0, -2.2, z0 - 0.3), (2 * wx + 5, 4.6, 1.5), AH('esik', '#c79a64', 0.07, 'x', 0.7), pah=0.4)
        # üstte tavan kirişi ve sarkan yapraklar
        d = tomruk(1.5, 2 * L + 8, malzeme('kirk', '#9c6f45', 0.85, r2='#b98a56', aralik=(-1.5, 1.5)), malzeme('ksk', '#f3d6a0', 0.7), malzeme('kh', '#cf9a5a', 0.7), (0, -1.6, UST - 0.4), 0)
        del d
        YA = [malzeme('yp%d' % k, a, 0.7, r2=b, aralik=(-1, 1), sss=0.05) for k, (a, b) in enumerate((('#5fa04a', '#93cf6a'), ('#4f9446', '#7fc05c'), ('#78b355', '#b2de80')))]
        for k in range(26 if dik else 62):
            x = rnd.uniform(-L, L)
            kenar = abs(x) / L
            z = UST - 1.0 - rnd.uniform(0, 2.4 + 5.0 * max(0, kenar - 0.72) / 0.28)
            b = rnd.uniform(1.0, 1.7)
            kure('yap', (x, -3.0 - rnd.uniform(0, 1.2), z), (b, 0.22, b * 0.52), YA[k % 3], C.KOK, rot=(rnd.uniform(-20, 20), rnd.uniform(25, 155), rnd.uniform(-30, 30)), sekil=lambda a, c, e: (a, c, e * (1 - 0.35 * a)), seg=26, hal=14)
        # eşikte saksı, duvarda fener ve ip merdiven
        def saksi(x, renk1, renk2, tac):
            kure('sk', (x, -2.6, z0 + 1.7), (1.9, 1.5, 2.0), malzeme('sk' + renk1, renk1, 0.6, r2=renk2, aralik=(-2, 2)), C.KOK, sekil=lambda a, b, c: (a * (0.82 + 0.16 * c), b * (0.82 + 0.16 * c), max(-0.6, min(c, 0.62))))
            for q in range(9):
                kure('yp', (x + 0.9 * COS(q * 2.4), -2.8, z0 + 3.9 + 0.5 * SIN(q * 1.7)), (1.35, 0.16, 0.5), YA[q % 3], C.KOK, rot=(0, -30 - 120 * ((q * 0.37) % 1), 0), seg=22, hal=12)
            for dx, dz in ((-1.1, 5.2), (0.9, 5.7), (0.0, 4.6)):
                cicek_bas(x + dx, -3.6, z0 + dz, 1.05, tac, '#ffc22e', 7)
        if dik:
            saksi(-25.0, '#c9663f', '#e58f63', '#ffffff')
        else:
            saksi(-56.0, '#c9663f', '#e58f63', '#ffffff')
            saksi(55.5, '#3f7f9a', '#6fb2c9', '#ffd9e8')
            IP = malzeme('ip', '#d8b377', 0.9)
            for s in (-1, 1):                           # sağda ip merdiven
                boru('ip', [(72.0 + s * 3.1, -1.6, -1), (72.0 + s * 2.9, -1.7, 18), (72.0 + s * 3.0, -1.6, UST)], (0.32, 0.32), IP, C.KOK, n=20, seg=10)
            for k in range(6):
                kutu('bas', (72.0, -1.9, 3.0 + k * 5.4), (7.6, 1.0, 1.0), AH('bas', '#b98a56', 0.08, 'x', 0.7), pah=0.35, rot=(0, (-1) ** k * 1.6, 0))
            kutu('raf', (-74.0, -2.2, 6.0), (15.0, 4.2, 0.9), AH('esik', '#c79a64', 0.07, 'x', 0.7), pah=0.3)   # solda raf: kitaplar ve küre fener
            for k, (w, h, r) in enumerate(((1.5, 6.4, '#8fb3a0'), (1.2, 7.2, '#d99a7c'), (1.7, 5.8, '#e3c27a'), (1.3, 6.8, '#93a9c9'))):
                kutu('ktp', (-79.5 + k * 1.65, -2.2, 6.5 + h / 2), (w, 3.0, h), malzeme('kt' + r, r, 0.7), pah=0.18)
            kure('fen', (-69.5, -2.4, 9.4), (2.2, 2.0, 2.5), malzeme('fen', '#fff0c0', 0.4, isima=0.55), C.KOK)
            kutu('fent', (-69.5, -2.4, 6.9), (3.2, 3.0, 0.8), malzeme('fnt', '#8a5f36', 0.7), pah=0.2)
            kutu('fenu', (-69.5, -2.4, 12.0), (3.0, 2.8, 0.8), malzeme('fnt', '#8a5f36', 0.7), pah=0.25)
            kutu('cerc', (-75.0, -0.9, 20.0), (9.5, 0.8, 8.0), AH('dal2', '#b98a56', 0.08, 'x', 0.7), pah=0.3)       # duvarda dört mevsim tablosu
            for k, r in enumerate(('#8fcf86', '#ffd97a', '#ec9a72', '#8fc0ea')):
                kutu('mv', (-77.0 + 4.0 * (k % 2), -1.4, 21.8 - 3.5 * (k // 2)), (3.7, 0.3, 3.2), malzeme('mv' + r, r, 0.8), pah=0.08)
        geri = isik_ayari(0.72, 0.8, 0.5, 1.0)
        cekim('duvar_dik' if dik else 'duvar_yatay', 768 if dik else 1920, 300, 384 if dik else 960, 296, 1.4 if dik else 1.2, 3)
        geri()
    return f


# ---------------------------------------------------------------- pencerenin dışı: aynı tepe ve ağaç, dört mevsim (soluk, düz)
DIS = {
    'g': dict(gok=('#d9f0f6', '#a9dbf0'), uzak=('#b9dcc4', '#cfeacb'), tepe=('#9fd08a', '#c0e6a2'), on=('#8cc673', '#b2df92'), tac=('#f0a8c4', '#ffd6e4'), tac2=('#8cc47a', '#b8e29a')),
    'y': dict(gok=('#fff0c4', '#9fd9f2'), uzak=('#a9cf9a', '#cfe6a8'), tepe=('#a4c763', '#d3e08a'), on=('#c9c25a', '#efe08c'), tac=('#5fa650', '#97cf74'), tac2=('#7dba5e', '#b4dd84')),
    'r': dict(gok=('#fbe6cf', '#d9cfe2'), uzak=('#cdb39e', '#e3cdb0'), tepe=('#d9a565', '#f0cc8c'), on=('#cf9450', '#ecc07e'), tac=('#dd7a3c', '#f7b25e'), tac2=('#c9593a', '#ee9560')),
    'b': dict(gok=('#eef6fd', '#b9d3ee'), uzak=('#c2d3ea', '#e3edf9'), tepe=('#d3e2f5', '#f3f8ff'), on=('#dde9f8', '#ffffff'), tac=('#cfe0f4', '#ffffff'), tac2=('#9fbfd6', '#eef5fd')),
}


def dis(m):
    def f():
        R, rnd = DIS[m], random.Random(3)
        nesne('gok', [(-70, 90, -20), (70, 90, -20), (70, 90, 60), (-70, 90, 60)], [(0, 1, 2, 3)], malzeme('gok' + m, R['gok'][0], 1.0, r2=R['gok'][1], aralik=(9, 26), isima=0.04), C.KOK, duz=True)
        for x, r, h in ((-38, 26, 10), (-6, 30, 12.5), (30, 28, 11)):
            kure('uz', (x, 60, 0), (r, 10, h), malzeme('uz' + m, R['uzak'][0], 0.95, r2=R['uzak'][1], aralik=(2, 12)), C.KOK, seg=60, hal=30)
        for x, y, r, h in ((-30, 34, 30, 8.0), (26, 30, 34, 9.0), (0, 38, 24, 6.4)):
            kure('tp', (x, y, -0.6), (r, 10, h), malzeme('tp' + m, R['tepe'][0], 0.95, r2=R['tepe'][1], aralik=(1, 8)), C.KOK, seg=60, hal=30)
        for x, r in ((-22, 40), (24, 42)):
            kure('on', (x, 14, -4.4), (r, 9, 7.4), malzeme('on' + m, R['on'][0], 0.95, r2=R['on'][1], aralik=(-1, 4)), C.KOK, seg=60, hal=30)
        KAR = m == 'b'
        for i, (x, y, z, b, t) in enumerate(((-33, 6, 1.0, 1.75, 'tac'), (-12, 16, 3.2, 0.95, 'tac2'), (14, 18, 3.6, 1.05, 'tac'), (31.5, 7, 0.6, 1.6, 'tac2'), (-23, 24, 6.4, 0.6, 'tac2'), (22, 26, 7.4, 0.65, 'tac'))):
            asil, C.KOK = C.KOK, bos('ag', C.KOK, (x, y, z - (1.5 if i in (0, 3) else 1.0)))
            if KAR and i in (1, 4, 5):
                cam_agaci('#7fa9a6', '#a7c9c4', '#a08468', 4, True, b * 0.85)
            else:
                yaprakli(R[t][0], R[t][1], '#a07d5c', '#c4a27e', 10 + i, None, b)
            C.KOK = asil
        # yerde ve havada küçük mevsim izleri
        for k in range(34):
            x, z = rnd.uniform(-44, 44), rnd.uniform(0.4, 2.8)
            if m == 'g':
                kure('cc', (x, 3, z), 0.36, malzeme('ct%d' % (k % 3), ('#ffffff', '#ffd0e0', '#fff0a0')[k % 3], 0.8, isima=0.1), C.KOK, seg=12, hal=8)
            elif m == 'y':
                kure('cc', (x, 3, z), (0.26, 0.2, 0.7), malzeme('bs', '#f7d25e', 0.8, isima=0.1), C.KOK, seg=12, hal=8)
            elif m == 'r':
                xx, zz = rnd.uniform(-44, 44), rnd.uniform(0.4, 24)
                levha('yp', egik(CINAR, xx, zz if k % 3 == 0 else z, 0.75, rnd.uniform(0, 360)), 0.1, malzeme('yy%d' % (k % 3), ('#e8873e', '#d9633c', '#f3b550')[k % 3], 0.8, isima=0.08), y=2.0, pah=0.02)
            else:
                kure('kk', (rnd.uniform(-44, 44), 2, rnd.uniform(1, 29)), rnd.uniform(0.18, 0.36), malzeme('kk', '#ffffff', 0.8, isima=0.5), C.KOK, seg=12, hal=8)
        if m == 'y':
            kure('gns', (7, 70, 14.5), 2.9, malzeme('gns', '#ffcf3e', 0.8, isima=0.25), C.KOK, seg=40, hal=24)
        geri = isik_ayari(0.52, 0.62, 0.25, 0.95)
        cekim('dis_' + m, 900, 300, 450, 286, 1.2, 4)
        geri()
    return ('dis_' + m, f)


def masa():
    """Huş masa, tam tepeden; dokusu belli belirsiz, gölgesiz: kartlar üstünde okunur."""
    AH = odunc('satranc').ahsap
    rnd = random.Random(4)
    kutu('alt', (0, 0, -1.2), (170, 120, 1), malzeme('derz', '#dcc292', 0.9), C.KOK, pah=0.01)
    b = 102.4 / 7
    for j in range(7):
        x = -90 - rnd.uniform(0, 30)
        while x < 90:
            g = rnd.uniform(48, 74)
            kutu('t', (x + g / 2, -51.2 + (j + 0.5) * b, 0), (g - 0.10, b - 0.10, 1), AH('ms%d' % ((j * 2 + int(x)) % 3), ('#e8d3ab', '#e5cea3', '#ebd7b2')[(j * 2 + int(x)) % 3], 0.035, 'x', 0.8, 0.35), C.KOK, pah=0.05, parca=1)
            x += g
    geri = isik_ayari(0.55, 0.6, 0.05, 1.05)
    cekim('masa', 1536, 1024, 768, 512, 0.9, 90)
    geri()


def masa_kenar():
    """Masanın karşı kenarı: hayvanların önünde yatay yuvarlak çıta."""
    AH = odunc('satranc').ahsap
    kutu('k', (0, 0, 0), (160, 3, 3.2), AH('mk', '#c79a5f', 0.07, 'x', 0.6, 0.5), C.KOK, pah=1.1)
    kutu('p', (0, 0.6, 1.4), (160, 3, 0.8), AH('mk2', '#e2bd83', 0.05, 'x', 0.6, 0.5), C.KOK, pah=0.35)
    geri = isik_ayari(0.8, 0.8, 0.5, 1.0)
    cekim('masa_kenar', 1536, 48, 768, 24, 1.0, 0)
    geri()


calistir([kart(m) for m in 'gyrbw'] + [('kart_arka', arka), ('amb_g', amb_cicek), ('is_atla', is_atla), ('is_yon', is_yon), ('is_bulut', is_bulut), ('yon_halka', yon_halka)]
         + [('duvar_yatay', duvar(False)), ('duvar_dik', duvar(True))] + [dis(m) for m in 'gyrb'] + [('masa', masa), ('masa_kenar', masa_kenar)])
