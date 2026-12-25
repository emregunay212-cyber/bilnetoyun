"""Boyama çizimleri: 20 boyama sayfası + boya masası.

Boyama sayfaları elle çizgi değildir: her sahne Blender'da modellenir, üç çekim alınır:
  h_<ad>  bölge haritası (her bölge tek düz renk, kenar yumuşatması yok)
  a_<ad>  aynı harita, öndeki kahraman yokken (resim canlanınca arkası görünür)
  o_<ad>  yalnız kahraman (önünde dalga gibi bir şey duruyorsa: on=2)
  g_<ad>  bembeyaz kil gölgesi
boyama-harita.py bunlardan oyunun okuduğu bölge ve çizgi yollarını (assets/images/oyun/boyama/r/<ad>.json) ve gölge resmini üretir.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/boyama.py -- --cikis <klasör> [--parca ev,kedi,kalem] [--cek h,a,o,g] [--ornek 16]
Sahne ölçüsü: resmin asıl karesi x -12..12, z 0..24 birimdir; çerçeve ondan geniştir (x -18..18, z -3.3..28.7): geniş kâğıtta yanlar, uzun
kâğıtta üst görünür. Her bölgenin ortası asıl karede kalır. Kamera -y'den tam karşıdan bakar; derinlik kâğıt kesme gibi sığ tutulur.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

GEN, YUK, AX, AY = 360, 320, 180, 286.7
S_, COS, PI2 = math.sin, math.cos, 2 * math.pi
MURK, INCE, AK = '_murekkep', '_ince', '_ak'                     # boyanmayan: göz, ağız · gözdeki parıltı
SAHNE = {}
D = {'on': 0, 'sub': 0}


# ---------------------------------------------------------------- bölge etiketli parçalar. ad: bölge adı, alt: aynı bölgenin iç çizgisi
# on: 1 = bitince canlanan kahraman, 2 = onun önünde duran parça, 0 = arka
def etiket(o, ad, alt=None, on=None):
    D['sub'] += 1
    on = int(D['on'] if on is None else on)
    o['b'], o['alt'], o['on'] = ad + ('0' if ad[0] == '_' and on != 1 else ''), alt if alt is not None else D['sub'], on
    return o


def e(ad, x, z, rx, rz=None, y=0.0, ry=None, don=0, alt=None, sekil=None, on=None):
    """Kameraya bakan elipsoit; don: saat yönünün tersine derece."""
    rz = rx if rz is None else rz
    o = kure('e', (x, y, z), (rx, ry or min(rx, rz) * 0.45, rz), None, C.KOK, rot=(0, -don, 0), sekil=sekil, seg=72, hal=40)
    return etiket(o, ad, alt, on)


def yum(P, n=10):
    """Noktalardan geçen kapalı yumuşak çevre."""
    c, m = [], len(P)
    for i in range(m):
        a, b, c_, d = (Vector(P[(i + k - 1) % m]) for k in range(4))
        for j in range(n):
            t = j / n
            c.append(tuple((b * 2 + (c_ - a) * t + (a * 2 - b * 5 + c_ * 4 - d) * t * t + (b * 3 - a - c_ * 3 + d) * t * t * t) * 0.5))
    return c


def l(ad, P, y=0.0, kal=0.8, alt=None, yumusat=False, pah=0.22, on=None):
    """(x, z) çokgeninden kalın levha."""
    P = yum(P) if yumusat else P
    if sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))) < 0:
        P = P[::-1]
    return etiket(levha('l', P, kal, None, y=y, pah=min(pah, kal * 0.45)), ad, alt, on)


def dd(ad, x0, x1, z0, z1, r=0.5, y=0.0, kal=0.8, alt=None, on=None):
    r = min(r, (x1 - x0) / 2 - 0.01, (z1 - z0) / 2 - 0.01)
    return l(ad, yuvarlak(x0, x1, z0, z1, r), y, kal, alt, on=on)


def daire(ad, x, z, r, y=0.0, kal=0.8, alt=None, rz=None, on=None):
    return l(ad, [(x + r * COS(PI2 * i / 72), z + (rz or r) * S_(PI2 * i / 72)) for i in range(72)], y, kal, alt, on=on)


def b(ad, N, R, y=0.0, alt=None, on=None, yassi=0.6, n=40):
    """(x, z) noktalarından geçen boru."""
    N = [(p[0], y, p[1]) if len(p) == 2 else p for p in N]
    if R == 0.02:                                                 # bölge içi ince çizgi: mürekkeptir, bölgeyi bölmez
        ad, R, alt = INCE, 0.062, 0
    return etiket(boru('b', N, R if hasattr(R, '__len__') else [R] * len(N), None, C.KOK, n=n, seg=20, yassi=yassi), ad, alt, on)


def k(ad, T, y=0.0, alt=None, on=None, aralik=0.16):
    """[(x, z, r)] ya da [(x, z, rx, rz)] → tek yumuşak kütle."""
    T = [(t[0], y, t[1], t[2], (t[2] if len(t) < 4 else min(t[2:])) * 0.5, t[2] if len(t) < 4 else t[3]) for t in T]
    return etiket(kaynastir('k', T, None, aralik=aralik, yumusat=6), ad, alt, on)


# ---------------------------------------------------------------- hazır küçük parçalar
def goz(x, z, r=0.42, y=-3.0, yon=0.25):
    e(MURK, x, z, r * 0.86, r * 1.18, y=y, ry=0.3, alt=0)
    e(AK, x + r * yon, z + r * 0.48, r * 0.36, r * 0.40, y=y - 0.4, ry=0.1, alt=0)


def gulus(x, z, w, y=-3.0, kal=0.14, derin=0.55):
    b(MURK, [(x + w * u, z - w * derin * (1 - u * u)) for u in (-1, -0.6, -0.2, 0.2, 0.6, 1)], kal, y=y, alt=0)


def agiz_acik(x, z, w, y=-3.0):
    l(MURK, yum([(x - w, z), (x, z - w * 0.12), (x + w, z), (x + w * 0.62, z - w * 0.95), (x, z - w * 1.2), (x - w * 0.62, z - w * 0.95)]), y=y, kal=0.3, alt=0, pah=0.05)


def yanak(ad, x, z, r=0.55, y=-2.6):
    """Yüzdeki yanak: ayrı bölge değil, ince halka çizgisi."""
    e(ad, x, z, r, r * 0.8, y=y, ry=0.2)


def yuz(x, z, o=1.0, y=-3.0, ad=None, ara=1.0, acik=False):
    goz(x - ara * o, z, 0.40 * o, y)
    goz(x + ara * o, z, 0.40 * o, y)
    (agiz_acik if acik else gulus)(x, z - 0.55 * o, 0.62 * o, y)
    if ad:
        yanak(ad, x - (ara + 0.95) * o, z - 0.75 * o, 0.5 * o, y + 0.35)
        yanak(ad, x + (ara + 0.95) * o, z - 0.75 * o, 0.5 * o, y + 0.35)


def gok(ad='gok', y=5):
    l(ad, [(-24, -8), (24, -8), (24, 34), (-24, 34)], y=y, kal=0.4)


def yer(ad, P, y=3.0, kal=1.0):
    """Alttan başlayan zemin: P üst kenarın noktaları (soldan sağa)."""
    N = [tuple(v) for v in egri([(p[0], 0, p[1]) for p in P], 60)]
    l(ad, [(-24, -9)] + [(p[0], p[2]) for p in N] + [(24, -9)], y=y, kal=kal)


def bulut(ad, x, z, o=1.0, y=2.0, on=None):
    k(ad, [(x - 1.9 * o, z - 0.1 * o, 1.05 * o), (x - 0.7 * o, z + 0.65 * o, 1.35 * o), (x + 0.75 * o, z + 0.45 * o, 1.2 * o), (x + 1.95 * o, z - 0.15 * o, 0.95 * o), (x, z - 0.35 * o, 2.3 * o, 0.75 * o)], y=y, on=on)


def yildiz_cevre(x, z, r, r2=0.5, n=5, don=90, yuvar=0.0):
    P = []
    for i in range(2 * n):
        a, q = math.radians(don) + math.pi * i / n, r if i % 2 == 0 else r * r2
        P.append((x + q * COS(a), z + q * S_(a)))
    if not yuvar:
        return P
    # köşeleri yuvarlat
    Q = []
    for i, p in enumerate(P):
        o_, s_ = Vector(P[i - 1]), Vector(P[(i + 1) % len(P)])
        p = Vector(p)
        a1, a2 = p.lerp(o_, yuvar), p.lerp(s_, yuvar)
        for t in (0, 0.25, 0.5, 0.75, 1):
            Q.append(tuple(a1 * (1 - t) ** 2 + p * 2 * t * (1 - t) + a2 * t * t))
    return Q


def hilal(c0, r0, c1, r1):
    """İki çemberin arası: dış yay c0, iç yay c1; uçlar kesişme noktaları."""
    dx, dz = c1[0] - c0[0], c1[1] - c0[1]
    u, yon = math.hypot(dx, dz), math.atan2(dz, dx)
    a0 = math.acos((u * u + r0 * r0 - r1 * r1) / (2 * u * r0))
    a1 = math.acos((u * u + r1 * r1 - r0 * r0) / (2 * u * r1))
    dis = [(c0[0] + r0 * COS(t), c0[1] + r0 * S_(t)) for t in (yon + a0 + (PI2 - 2 * a0) * i / 60 for i in range(61))]
    ic = [(c1[0] + r1 * COS(t), c1[1] + r1 * S_(t)) for t in (yon + math.pi - a1 + 2 * a1 * i / 60 for i in range(61))]
    return dis + (ic if math.dist(ic[0], dis[-1]) < math.dist(ic[-1], dis[-1]) else ic[::-1])[1:-1]


def cicekcik(ad, orta, x, z, r=1.0, n=5, y=0.0, don=90, on=None):
    for i in range(n):
        a = math.radians(don) + PI2 * i / n
        e(ad, x + r * 0.62 * COS(a), z + r * 0.62 * S_(a), r * 0.52, r * 0.42, y=y, don=math.degrees(a), alt=i + 1, on=on)
    e(orta, x, z, r * 0.40, y=y - 0.5, on=on)


def sahne_(ad, hareket=None):
    def f(is_):
        SAHNE[ad] = is_
        return is_
    return f


# ================================================================ KOLAY
@sahne_('gunes')
def gunes():
    gok()
    yer('cim', [(-24, 2.4), (-13, 3.0), (-4, 4.4), (5, 3.4), (13, 2.2), (24, 3.0)])
    D['on'] = 1
    l('isin', yildiz_cevre(0, 14.9, 8.9, 0.68, 12, 90, 0.24), y=0.5, kal=1.0, pah=0.3)
    e('gunes', 0, 14.9, 5.6, 5.6, y=-0.5, ry=1.6)
    yuz(0, 15.6, 1.55, -3, 'gunes', 1.15, True)
    D['on'] = 0
    bulut('bulut1', -7.6, 4.9, 1.35, y=-1.2)
    bulut('bulut2', 7.7, 3.9, 1.25, y=-1.2)


@sahne_('balik')
def balik():
    gok('su')
    yer('kum', [(-24, 2.6), (-14, 3.4), (-6, 2.5), (3, 3.3), (12, 2.4), (24, 3.2)], y=2.5)
    for i, (x, z, r) in enumerate(((9.3, 17.0, 0.95), (8.0, 19.6, 0.62), (10.0, 21.4, 0.45))):
        e('su', x, z, r, y=3.5, ry=0.3)
    for x, z1, f in ((10.3, 9.8, 0.0), (6.9, 6.4, 1.2), (-9.4, 5.6, 0.4)):
        b('yosun', [(x + 0.55 * S_(i * 1.3 + f), 1.2 + (z1 - 1.2) * i / 6) for i in range(7)], [0.7, 0.85, 0.9, 0.9, 0.8, 0.6, 0.16], y=1.2)
    D['on'] = 1
    l('kuyruk', yum([(-4.2, 13.2), (-6.8, 16.6), (-9.6, 18.2), (-10.2, 16.4), (-8.6, 13.0), (-10.2, 9.4), (-9.4, 7.9), (-6.6, 9.6)]), y=0.6, kal=1.0)
    l('yuzgec', yum([(-3.4, 16.6), (-1.2, 20.4), (2.6, 21.2), (3.4, 20.0), (3.6, 17.2)]), y=0.6, kal=1.0)
    l('yuzgec', yum([(-2.0, 9.6), (-2.6, 6.8), (-0.8, 6.2), (2.0, 7.2), (2.6, 9.4)]), y=0.6, kal=1.0)
    e('govde', 0.9, 13.1, 7.2, 5.1, y=-0.6, ry=1.6, sekil=lambda x, y, z: (x, y * (1 + 0.16 * x), z * (1 + 0.16 * x - 0.06 * x * x)))
    b('govde', [(3.3, 17.4), (2.4, 15.2), (2.3, 12.8), (3.2, 9.4)], 0.02, y=-3.2, alt=71)
    l('yuzgec', yum([(0.6, 13.0), (-2.2, 14.2), (-4.0, 12.8), (-3.4, 10.9), (-0.9, 10.8)]), y=-2.6, kal=0.6)
    goz(5.2, 14.4, 0.92, -3.4, 0.28)
    gulus(5.9, 12.0, 1.15, -3.4, 0.17)
    D['on'] = 0


@sahne_('cicek')
def cicek_():
    gok()
    yer('cim', [(-24, 4.0), (-13, 3.4), (-5, 4.8), (4, 5.2), (13, 3.6), (24, 4.4)])
    D['on'] = 1
    b('yaprak', [(0.3, 2.6), (0.5, 5.4), (0.0, 9.0)], 0.62, y=1.4, alt=9)
    l('yaprak', yum([(0.4, 5.0), (3.0, 7.8), (6.6, 8.6), (7.6, 8.0), (6.2, 5.4), (3.2, 4.0)]), y=1.0, kal=0.7)
    l('yaprak', yum([(0.2, 4.6), (-2.6, 7.2), (-6.0, 7.6), (-7.2, 6.8), (-5.8, 4.4), (-2.8, 3.2)]), y=1.0, kal=0.7)
    for i in range(8):
        a = PI2 * i / 8 + PI2 / 16
        e('tac1' if i % 2 else 'tac2', 5.0 * COS(a), 15.2 + 5.0 * S_(a), 3.1, 2.2, y=0.2 if i % 2 else 0.7, ry=0.8, don=math.degrees(a), alt=i + 1)
    e('orta', 0, 15.2, 3.9, y=-0.7, ry=1.3)
    yuz(0, 15.9, 1.2, -3, 'orta', 1.1, True)
    D['on'] = 0


@sahne_('yildiz')
def yildiz_():
    gok()
    # hilal: dış yay + iç yay
    l('ay', hilal((-1.6, 12.4), 9.4, (1.9, 15.4), 7.9), y=1.0, kal=1.0, pah=0.25)
    bulut('bulut', -6.2, 3.2, 1.75, y=-0.6)
    for x, z, r in ((9.0, 3.4, 1.7), (-9.9, 19.4, 1.35), (9.9, 20.0, 1.2)):
        l('minik', yildiz_cevre(x, z, r, 0.52, yuvar=0.28), y=1.6, kal=0.6, pah=0.15)
    D['on'] = 1
    l('yildiz', yildiz_cevre(2.8, 14.4, 7.3, 0.62, yuvar=0.33, don=96), y=-0.6, kal=1.8, pah=0.6)
    yuz(2.7, 14.9, 1.45, -3, 'yildiz', 1.05)
    D['on'] = 0


@sahne_('agac')
def agac_():
    gok()
    yer('cim', [(-24, 4.0), (-13, 4.8), (-5, 4.0), (4, 5.0), (13, 3.8), (24, 4.6)])
    l('govde', yum([(-1.7, 11.0), (-1.75, 6.4), (-2.3, 3.9), (-4.2, 2.6), (0, 2.9), (4.2, 2.5), (2.3, 3.9), (1.75, 6.4), (2.0, 9.0), (4.2, 11.4), (3.0, 12.0), (0, 11.2)]), y=1.2, kal=1.4, pah=0.5)
    e('govde', 0.1, 6.6, 0.75, 1.0, y=0.1, ry=0.3)
    D['on'] = 1
    k('tac', [(0, 15.6, 5.4), (-4.7, 13.4, 3.7), (4.8, 13.4, 3.7), (-2.6, 18.9, 3.5), (2.9, 18.7, 3.4), (0, 11.8, 4.2, 2.4), (0, 20.2, 2.6)], y=0.2, aralik=0.2)
    for i, (x, z) in enumerate(((-4.9, 14.4), (-1.0, 18.8), (4.3, 16.9), (0.6, 13.2), (5.6, 12.2))):
        e('elma', x, z, 1.18, 1.1, y=-2.6, ry=0.5)
        b(MURK, [(x + 0.05, z + 0.95), (x + 0.28, z + 1.7)], 0.12, y=-2.7, alt=0)
    D['on'] = 0
    cicekcik('cim', 'cim', -8.6, 3.0, 1.35, y=1.8)
    cicekcik('cim', 'cim', 8.4, 2.4, 1.35, y=1.8)


@sahne_('ordek')
def ordek():
    gok()
    yer('su', [(-24, 7.4), (-15, 7.0), (-9, 7.8), (-3, 7.0), (3, 7.8), (9, 7.0), (15, 7.8), (24, 7.2)], y=2.4)
    D['on'] = 1
    l('govde', yum([(-8.6, 13.2), (-7.4, 11.4), (-6.8, 7.4), (-3.6, 4.4), (1.8, 4.0), (5.8, 5.4), (7.4, 8.6), (6.2, 11.6), (3.6, 12.4), (-0.6, 11.4), (-4.4, 11.8)]), y=0.4, kal=2.2, pah=0.8, alt=1)
    e('govde', 4.0, 15.6, 4.1, 3.9, y=0.1, ry=1.9, alt=1)
    b('govde', [(3.3, 19.2), (3.2, 20.6), (2.1, 21.4)], [0.42, 0.34, 0.08], y=0.2, alt=1)
    l('gaga', yum([(7.4, 15.4), (9.4, 15.7), (11.0, 14.7), (10.6, 13.7), (8.6, 13.4), (7.0, 13.9)]), y=-0.6, kal=1.2, pah=0.4)
    b('gaga', [(7.4, 14.55), (9.2, 14.55), (10.9, 14.5)], 0.02, y=-1.4, alt=5)
    l('kanat', yum([(-5.6, 9.8), (-2.2, 10.2), (1.6, 9.6), (3.0, 7.8), (1.4, 6.0), (-2.2, 5.8), (-4.6, 7.2)]), y=-1.6, kal=0.9, pah=0.35)
    goz(5.2, 16.6, 0.72, -3, 0.3)
    D['on'] = 2
    yer('dalga', [(-24, 4.4), (-16, 5.4), (-12, 4.2), (-8, 5.4), (-4, 4.2), (0, 5.4), (4, 4.2), (8, 5.4), (12, 4.2), (16, 5.4), (24, 4.4)], y=-3.4)
    D['on'] = 0


@sahne_('dondurma')
def dondurma():
    gok('fon')
    b('fon', [(-20, 1.6), (0, 1.6), (20, 1.6)], 0.02, y=3.0)
    D['on'] = 1
    l('bardak', yum([(-2.7, 6.6), (0, 6.2), (2.7, 6.6), (2.1, 4.0), (1.1, 3.0), (1.2, 2.2), (3.0, 1.5), (2.9, 0.9), (0, 0.7), (-2.9, 0.9), (-3.0, 1.5), (-1.2, 2.2), (-1.1, 3.0), (-2.1, 4.0)]), y=-1.2, kal=1.2, pah=0.4)
    l('kulah', [(-4.1, 11.4), (-0.75, 1.6), (0, 1.2), (0.75, 1.6), (4.1, 11.4)], y=0.8, kal=1.6, pah=0.5)
    for i in (-1, 0, 1):                                          # külahın kareli çizgisi
        for yon in (-1, 1):
            N = [(yon * (i * 2.6 + t * 0.52), 11.2 - t) for t in range(0, 10)]
            N = [(x, z) for x, z in N if abs(x) < (z - 1.2) * 0.385]
            if len(N) > 2:
                b('kulah', N, 0.02, y=-0.6, alt=80 + i + 10 * yon)
    k('top1', [(0, 13.0, 4.6, 3.3), (-3.4, 11.4, 1.6), (-1.2, 10.9, 1.7), (1.3, 11.0, 1.7), (3.5, 11.4, 1.6)], y=0.0)
    e('top2', 0, 17.2, 4.2, 3.8, y=-0.8, ry=1.7)
    e('kiraz', 0.5, 21.4, 1.55, y=-0.4, ry=0.8)
    b(MURK, [(0.6, 22.6), (1.1, 23.3), (2.2, 23.7)], 0.15, y=-0.9, alt=0)
    yuz(0, 17.6, 1.4, -3.4, 'top2', 1.05)
    D['on'] = 0


@sahne_('kardan')
def kardan():
    gok()
    yer('kar', [(-24, 5.0), (-14, 5.8), (-6, 4.2), (3, 4.0), (12, 5.6), (24, 4.8)])
    rnd = random.Random(4)
    for x, z in ((-9.6, 18.0), (-7.0, 13.4), (-10.6, 10.2), (8.6, 19.4), (10.4, 14.6), (7.9, 11.0), (-6.4, 21.4)):
        e('gok', x, z, rnd.uniform(0.38, 0.55), y=4.4, ry=0.2)
    D['on'] = 1
    b(MURK, [(-3.8, 10.4), (-6.2, 12.2), (-8.2, 14.0)], [0.26, 0.2, 0.14], y=0.6, alt=0)
    b(MURK, [(-6.6, 12.6), (-7.0, 14.2)], [0.16, 0.1], y=0.6, alt=0)
    b(MURK, [(3.8, 10.4), (6.2, 12.2), (8.2, 14.0)], [0.26, 0.2, 0.14], y=0.6, alt=0)
    b(MURK, [(6.6, 12.6), (7.0, 14.2)], [0.16, 0.1], y=0.6, alt=0)
    e('govde', 0, 6.3, 5.4, 4.6, y=0.4, ry=2.2)
    e('govde', 0, 14.2, 4.1, 3.8, y=0.0, ry=1.8)
    l('atki', yum([(-3.7, 11.9), (0, 10.5), (3.7, 11.9), (3.9, 10.6), (3.3, 9.6), (0, 8.6), (-3.3, 9.6), (-3.9, 10.6)]), y=-2.0, kal=0.8, pah=0.3)
    l('atki', yum([(1.0, 9.6), (2.9, 9.9), (3.7, 6.2), (3.2, 5.2), (1.6, 5.4)]), y=-2.6, kal=0.7, pah=0.25)
    dd('sapka', -4.7, 4.7, 16.7, 18.1, 0.6, y=-0.8, kal=1.6)
    dd('sapka', -2.9, 2.9, 17.6, 22.2, 0.7, y=-0.2, kal=1.6)
    dd('sapka', -2.95, 2.95, 18.1, 19.4, 0.2, y=-0.5, kal=1.7)
    goz(-1.45, 14.9, 0.50, -3)
    goz(1.45, 14.9, 0.50, -3)
    l('burun', yum([(-0.6, 14.1), (0.2, 14.3), (3.0, 13.2), (3.1, 12.9), (0.0, 12.7), (-0.7, 13.2)]), y=-3.2, kal=0.8, pah=0.3)
    gulus(-0.4, 12.6, 1.1, -3, 0.14, 0.4)
    for z in (4.0, 6.3):
        e(MURK, -0.4, z, 0.46, y=-3, ry=0.3, alt=0)
    D['on'] = 0


# ================================================================ ORTA
@sahne_('ev')
def ev():
    gok()
    yer('cim', [(-24, 5.4), (-13, 5.0), (-4, 6.0), (6, 5.2), (13, 5.8), (24, 5.0)])
    e('gunes', -8.6, 20.0, 2.0, y=3.0, ry=0.5)
    D['on'] = 1
    dd('baca', 3.6, 6.0, 15.0, 21.0, 0.3, y=1.4, kal=1.4)
    dd('baca', 3.2, 6.4, 20.0, 21.3, 0.3, y=1.1, kal=1.6)
    dd('duvar', -6.6, 6.6, 4.0, 14.6, 0.4, y=1.0, kal=1.6)
    l('cati', yum([(-8.9, 13.2), (-4.4, 17.4), (0, 21.3), (4.4, 17.4), (8.9, 13.2), (8.3, 12.2), (0, 12.5), (-8.3, 12.2)], 12), y=-0.4, kal=1.6, pah=0.4)
    for z, w in ((14.6, 6.6), (16.8, 4.5)):
        b('cati', [(-w + 2 * w * i / 12, z - 0.42 * abs(S_(math.pi * i / 2))) for i in range(13)], 0.02, y=-1.5, alt=60 + int(z), n=100)
    dd('kapi', -1.9, 1.9, 3.8, 10.0, 1.7, y=0.0, kal=1.0)
    e(MURK, 1.05, 6.6, 0.34, y=-1.4, ry=0.2, alt=0)
    for x in (-4.4, 4.4):
        dd('pencere', x - 1.45, x + 1.45, 7.2, 10.6, 0.5, y=0.0, kal=0.8)
        b(MURK, [(x, 7.3), (x, 10.5)], 0.11, y=-0.7, alt=0)
        b(MURK, [(x - 1.35, 8.9), (x + 1.35, 8.9)], 0.11, y=-0.7, alt=0)
    D['on'] = 0
    l('yol', yum([(-1.9, 4.4), (1.9, 4.4), (2.6, 2.4), (4.4, 0.0), (6.4, -4.4), (-3.4, -4.4), (-2.9, 0.0), (-2.0, 2.4)]), y=0.4, kal=0.6)
    k('cali', [(-8.0, 5.0, 1.9), (-6.4, 4.4, 1.5), (-9.7, 4.4, 1.5)], y=-0.6)
    k('cali', [(8.3, 4.8, 1.9), (6.9, 4.2, 1.4), (9.9, 4.2, 1.5)], y=-0.6)
    k('duman', [(4.7, 22.3, 0.7), (3.2, 22.8, 0.95), (1.4, 22.9, 1.1), (-0.5, 22.8, 1.0), (-2.0, 22.6, 0.75)], y=2.4)


@sahne_('kelebek')
def kelebek():
    gok()
    yer('cim', [(-24, 3.4), (-13, 4.4), (-4, 3.0), (5, 4.2), (13, 3.2), (24, 4.2)])
    D['on'] = 1
    for s in (-1, 1):
        l('ustkanat', yum([(s * 0.5, 14.6), (s * 2.6, 19.2), (s * 6.8, 21.6), (s * 10.2, 20.4), (s * 10.6, 16.4), (s * 7.6, 13.2), (s * 3.2, 12.4)]), y=0.6, kal=0.8, pah=0.3)
        l('altkanat', yum([(s * 0.5, 12.8), (s * 3.6, 13.0), (s * 7.6, 12.2), (s * 8.8, 9.2), (s * 7.2, 6.4), (s * 4.4, 5.8), (s * 1.6, 8.8)]), y=0.9, kal=0.8, pah=0.3)
        e('ustbenek', s * 7.2, 17.4, 2.0, 2.3, y=-0.1, ry=0.35, don=-s * 30)
        e('altbenek', s * 5.6, 9.3, 1.55, 1.75, y=0.2, ry=0.35, don=s * 20)
        b(MURK, [(s * 0.5, 18.0), (s * 1.3, 20.2), (s * 2.6, 21.4)], [0.15, 0.13, 0.13], y=-0.8, alt=0)
        e(MURK, s * 2.7, 21.5, 0.36, y=-0.8, alt=0)
    e('govde', 0, 11.4, 1.15, 5.2, y=-0.8, ry=0.9, alt=1)
    for z in (7.9, 9.5, 11.1):
        b('govde', [(-1.1, z + 0.12), (0, z - 0.18), (1.1, z + 0.12)], 0.02, y=-2.4, alt=int(z * 10))
    e('bas', 0, 16.6, 2.0, 1.9, y=-1.0, ry=1.0)
    yuz(0, 16.9, 0.78, -3.2, None, 0.95)
    D['on'] = 0
    for x, z in ((-8.0, 3.2), (8.2, 3.0)):
        b(MURK, [(x, -4), (x, z - 0.8)], 0.17, y=0.6, alt=0)
        cicekcik('cicek', 'gobek', x, z, 2.4, y=-0.2)


@sahne_('araba')
def araba():
    gok()
    yer('cim', [(-24, 9.0), (-15, 10.4), (-7, 8.8), (1, 10.8), (9, 9.4), (16, 10.6), (24, 9.4)], y=3)
    yer('yol', [(-24, 5.4), (-8, 5.4), (8, 5.4), (24, 5.4)], y=2.2)
    for x in (-15, -7.5, 0, 7.5, 15):
        dd('yol', x - 1.7, x + 1.7, 0.5, 1.4, 0.4, y=1.4, kal=0.3)
    bulut('bulut', -6.2, 20.6, 1.25)
    bulut('bulut', 7.2, 22.0, 0.95)
    D['on'] = 1
    l('kabin', yum([(-6.0, 11.0), (-4.7, 15.4), (-3.2, 17.4), (0, 17.9), (3.0, 17.4), (4.8, 15.2), (6.2, 11.0), (0, 10.4)], 12), y=0.6, kal=1.6, pah=0.4)
    l('cam', yum([(-4.6, 11.6), (-3.7, 15.0), (-2.6, 16.2), (-0.55, 16.4), (-0.5, 11.5)], 8), y=-0.5, kal=0.8, pah=0.2)
    l('cam', yum([(0.6, 11.5), (0.65, 16.4), (2.5, 16.1), (3.8, 14.6), (4.9, 11.6)], 8), y=-0.5, kal=0.8, pah=0.2)
    l('govde', yum([(-10.4, 7.2), (-10.2, 10.0), (-8.0, 11.6), (-4, 11.9), (2, 11.9), (7.2, 11.5), (10.0, 10.2), (10.6, 7.4), (9.6, 5.4), (0, 5.0), (-9.6, 5.4)], 12), y=-0.4, kal=2.2, pah=0.6, alt=1)
    b('govde', [(0.05, 11.7), (0.2, 8.6), (0.0, 5.4)], 0.02, y=-2.0, alt=31)
    b(MURK, [(-2.4, 9.9), (-1.1, 9.9)], 0.18, y=-2.1, alt=0)
    b('tampon', [(9.2, 6.0), (11.0, 6.2)], 0.85, y=-1.7)
    b('tampon', [(-11.0, 6.2), (-9.2, 6.0)], 0.85, y=-1.7)
    e('far', 9.5, 9.0, 1.15, 1.25, y=-1.7, ry=0.6)
    for x in (-5.9, 5.9):
        daire('teker', x, 4.9, 3.15, y=-2.2, kal=1.2)
        daire('jant', x, 4.9, 1.75, y=-3.0, kal=0.8)
        e('jant', x, 4.9, 0.6, y=-3.6, ry=0.3)
    D['on'] = 0


@sahne_('kedi')
def kedi():
    gok('duvar')
    for x in (-15, -9, 9, 15):
        b('duvar', [(x, 6), (x, 30)], 0.02, y=4.6, alt=3 + int(abs(x)))
    yer('zemin', [(-24, 6.4), (-8, 6.4), (8, 6.4), (24, 6.4)])
    e('hali', 0, 2.6, 11.4, 2.7, y=2.0, ry=0.4)
    D['on'] = 1
    b('kuyruk', [(4.0, 3.2), (7.6, 3.4), (9.7, 6.0), (9.0, 9.4), (9.9, 11.6)], [1.15, 1.2, 1.2, 1.15, 0.95], y=1.0, alt=1)
    l('govde', yum([(-4.4, 2.4), (-5.4, 5.2), (-4.4, 9.4), (0, 11.0), (4.4, 9.4), (5.4, 5.2), (4.4, 2.4), (0, 1.8)]), y=0.6, kal=2.0, pah=0.8, alt=1)
    e('karin', 0, 6.0, 2.7, 3.7, y=-0.7, ry=0.6)
    for s in (-1, 1):
        l('govde', yum([(s * 1.4, 18.0), (s * 5.6, 22.8), (s * 6.5, 22.4), (s * 6.7, 15.6)], 12), y=0.8, kal=1.2, pah=0.4, alt=2)
        l('kulak', yum([(s * 2.9, 18.6), (s * 5.3, 21.4), (s * 5.7, 21.1), (s * 5.8, 17.0)], 12), y=-0.1, kal=0.7, pah=0.25)
        e('govde', s * 2.5, 2.4, 1.9, 1.25, y=-1.6, ry=0.8, alt=5 + s)
    e('govde', 0, 14.4, 7.0, 5.4, y=-0.6, ry=2.2, alt=2)
    e('tasma', 0, 9.5, 3.9, 1.0, y=-1.0, ry=1.0)
    e('can', 0, 8.6, 1.05, y=-2.4, ry=0.5)
    b(MURK, [(0, 8.5), (0, 7.9)], 0.13, y=-3.2, alt=0)
    e('agizlik', -1.35, 12.4, 1.75, 1.45, y=-2.9, ry=0.6, alt=1)
    e('agizlik', 1.35, 12.4, 1.75, 1.45, y=-2.9, ry=0.6, alt=1)
    e('burun', 0, 13.6, 1.0, 0.75, y=-3.8, ry=0.4)
    b(MURK, [(0, 13.0), (0, 12.4), (-0.7, 11.8), (-1.5, 12.1)], 0.12, y=-4.2, alt=0)
    b(MURK, [(0, 13.0), (0, 12.4), (0.7, 11.8), (1.5, 12.1)], 0.12, y=-4.2, alt=0)
    goz(-2.9, 15.4, 0.88, -4)
    goz(2.9, 15.4, 0.88, -4)
    for s in (-1, 1):
        for dz in (0.55, -0.35):
            b(MURK, [(s * 5.0, 12.9 + dz * 0.4), (s * 8.6, 13.0 + dz * 1.6)], 0.08, y=-4, alt=0)
        b('govde', [(s * 1.1, 19.4), (s * 0.9, 17.7)], 0.02, y=-3.2, alt=40 + s)
    b('govde', [(0, 19.7), (0, 17.4)], 0.02, y=-3.2, alt=44)
    D['on'] = 0
    e('yumak', -8.6, 3.2, 2.7, y=-1.2, ry=1.2)
    for i in range(3):
        b('yumak', [(-10.9, 3.6 - i * 1.1), (-9.0, 4.6 - i * 0.9), (-6.6, 4.4 - i * 1.3)], 0.02, y=-2.8, alt=90 + i)
    b(MURK, [(-6.6, 1.6), (-4.6, 0.6), (-2.2, 1.2), (0.0, 0.4)], 0.11, y=-3, alt=0)


@sahne_('gokkusagi')
def gokkusagi():
    gok()
    yer('cim', [(-24, 3.6), (-13, 3.0), (-5, 4.6), (4, 4.4), (13, 3.0), (24, 4.0)], y=-0.4)
    e('gunes', 0, 9.2, 2.35, y=1.6, ry=0.8)
    R = [11.4, 9.75, 8.1, 6.45, 4.8, 3.2]
    for i in range(5):
        P = [(R[i] * COS(math.radians(a)), 5.4 + R[i] * 1.32 * S_(math.radians(a))) for a in range(0, 181, 4)]
        P += [(-R[i], -2), (-R[i + 1], -2)] + [(R[i + 1] * COS(math.radians(a)), 5.4 + R[i + 1] * 1.32 * S_(math.radians(a))) for a in range(180, -1, -4)] + [(R[i + 1], -2), (R[i], -2)]
        l('serit%d' % (i + 1), P, y=1.0, kal=1.0, pah=0.3)
    D['on'] = 1
    bulut('bulut1', -7.6, 5.0, 1.75, y=-1.6)
    yuz(-7.7, 5.5, 0.95, -4)
    bulut('bulut2', 7.6, 5.0, 1.75, y=-1.6)
    yuz(7.5, 5.5, 0.95, -4)
    D['on'] = 0


@sahne_('roket')
def roket():
    gok()
    e('gezegen', -8.0, 18.8, 2.7, y=3.0, ry=0.8)
    for dz in (-0.9, 0.5):
        b('gezegen', [(-10.4, 18.6 + dz), (-8.0, 18.2 + dz), (-5.6, 18.9 + dz)], 0.02, y=1.6, alt=55 + int(dz * 10))
    for x, z, r in ((8.2, 19.0, 1.5), (-8.8, 10.6, 1.35), (9.0, 11.6, 1.15), (6.6, 23.0, 1.0)):
        l('yildiz', yildiz_cevre(x, z, r, 0.5, yuvar=0.25), y=3.0, kal=0.5, pah=0.12)
    yer('zemin', [(-24, 2.0), (-14, 3.0), (-6, 1.6), (4, 1.4), (12, 2.8), (24, 1.8)], y=2)
    for x, z, r in ((-9.4, 1.4, 1.3), (9.0, 0.9, 1.6)):
        e('zemin', x, z, r, r * 0.42, y=1.3, ry=0.2)
    D['on'] = 1
    l('alev', yum([(-2.6, 6.2), (-3.0, 3.6), (-1.6, 2.6), (-1.0, 1.2), (0, 0.1), (1.0, 1.2), (1.6, 2.6), (3.0, 3.6), (2.6, 6.2)]), y=1.0, kal=0.7)
    l('alevic', yum([(-1.35, 6.2), (-1.5, 4.0), (0, 1.9), (1.5, 4.0), (1.35, 6.2)]), y=0.3, kal=0.5)
    for s in (-1, 1):
        l('kanat', yum([(s * 3.4, 12.4), (s * 6.4, 9.6), (s * 7.6, 5.6), (s * 7.0, 4.6), (s * 4.6, 6.0), (s * 2.6, 6.6)]), y=0.6, kal=1.0, pah=0.35)
    l('govde', yum([(-2.7, 6.0), (-3.9, 9.4), (-4.2, 13.4), (-3.4, 17.2), (0, 18.4), (3.4, 17.2), (4.2, 13.4), (3.9, 9.4), (2.7, 6.0), (0, 5.6)]), y=-0.2, kal=2.4, pah=0.9)
    l('burun', yum([(-3.55, 16.9), (-2.4, 19.8), (-0.6, 22.6), (0, 23.0), (0.6, 22.6), (2.4, 19.8), (3.55, 16.9), (0, 17.5)]), y=-0.8, kal=2.0, pah=0.7)
    dd('serit', -3.9, 3.9, 6.6, 8.6, 0.5, y=-1.0, kal=1.6)
    daire('halka', 0, 12.6, 3.25, y=-1.7, kal=0.7)
    e('cam', 0, 12.6, 2.15, y=-2.2, ry=0.7)
    yuz(0, 13.0, 0.85, -3.6, None, 0.95)
    D['on'] = 0


@sahne_('tekne')
def tekne():
    gok()
    e('gunes', 8.0, 19.6, 2.5, y=3.6, ry=0.6)
    bulut('bulut', -8.0, 18.6, 1.05, y=2.8)
    yer('deniz', [(-24, 7.4), (-16, 8.0), (-8, 7.2), (0, 8.0), (8, 7.2), (16, 8.0), (24, 7.4)], y=2.4)
    D['on'] = 1
    b('direk', [(0.0, 7.0), (0.0, 23.7)], 0.62, y=0.8)
    l('yelken1', yum([(0.9, 20.6), (1.0, 9.6), (4.6, 9.3), (8.0, 9.8), (5.6, 14.6)], 14), y=0.4, kal=0.8, pah=0.3)
    l('yelken2', yum([(-0.9, 19.0), (-0.9, 9.7), (-4.0, 9.4), (-6.4, 9.8), (-4.2, 14.2)], 14), y=0.4, kal=0.8, pah=0.3)
    # bayrak sola uçar: sağ üstte telefonda "geri al" düğmesi durur
    l('bayrak', yum([(-0.3, 23.4), (-2.4, 22.9), (-4.6, 23.2), (-4.2, 21.8), (-4.6, 20.9), (-2.4, 20.9), (-0.3, 21.3)], 8), y=0.7, kal=0.4, pah=0.12)
    l('govde', yum([(-9.0, 8.8), (0, 8.2), (9.6, 9.2), (9.2, 7.4), (7.0, 3.0), (0, 2.2), (-6.4, 3.0), (-8.6, 6.8)], 12), y=-0.4, kal=2.0, pah=0.6)
    l('serit', yum([(-9.0, 8.8), (0, 8.2), (9.6, 9.2), (9.35, 7.4), (0, 6.5), (-8.75, 7.1)], 12), y=-1.2, kal=1.2, pah=0.3)
    for x in (-3.8, 0, 3.8):
        daire(AK, x, 5.2, 0.62, y=-2.0, kal=0.4, alt=0)
    D['on'] = 2
    yer('dalga', [(-24, 3.4), (-17, 4.6), (-12.5, 3.2), (-8, 4.6), (-4, 3.2), (0, 4.6), (4, 3.2), (8, 4.6), (12.5, 3.2), (17, 4.6), (24, 3.4)], y=-2.4)
    D['on'] = 0


@sahne_('zip')
def zip_():
    gok(y=10)
    yer('cim', [(-24, 5.0), (-13, 4.2), (-4, 5.0), (5, 4.2), (13, 5.2), (24, 4.4)], y=8, kal=1)
    M_ = {'kurk': 'govde', 'alt': 'govde', 'krem': 'karin', 'kuyruk': 'kuyruk', 'atki': 'atki', 'atki2': 'atki', 'ayak': 'ayak', 'kulakic': 'karin', 'koyu': 'govde',
          'goz': MURK, 'burun': MURK, 'agiz': MURK, 'dil': MURK, 'beyaz': AK, 'yanak': 'karin'}
    p = K.kareler()['dur_0']
    p = K.poz(**{**p, 'el_l': (0.95, 0.62, 1.45), 'el_r': (0.95, 0.55, 1.45), 'kuyruk': 0.2, 'goz': 'acik', 'agiz': 'gulus', 'atki_kalk': 0.0})
    kok = sincap('zip', p, -52)
    kok.scale = (3.75,) * 3
    kok.location = (1.6, 0, 2.6)
    for o in list(kok.children_recursive):
        if o.type != 'MESH':
            continue
        if o.name.startswith(('allik', 'dis', 'dil', 'puskul')):
            sil(o) if o.name.startswith(('allik', 'dil')) else etiket(o, AK if o.name.startswith('dis') else 'govde', on=1)
            continue
        m = o.data.materials[0].name.replace('_zip', '')
        etiket(o, M_.get(m, 'govde'), alt={'kol_l': 21, 'el_l': 21, 'kol_r': 22, 'el_r': 22}.get(o.name.split('.')[0]), on=1)
    D['on'] = 0
    # palamut (sağ önde) ve mantar
    y = -14
    l('palamut', yum([(7.2, 5.0), (7.4, 2.6), (8.9, 0.7), (10.4, 2.6), (10.6, 5.0)]), y=y, kal=1.6, pah=0.6)
    l('palamutsap', yum([(6.6, 4.8), (6.9, 6.2), (8.9, 7.2), (10.9, 6.2), (11.2, 4.8), (8.9, 4.4)]), y=y - 0.4, kal=1.6, pah=0.6)
    b(MURK, [(8.9, 7.0), (9.2, 8.2)], 0.24, y=y, alt=0)
    l('mantarsap', yum([(-9.4, 4.0), (-9.8, 1.2), (-6.4, 1.2), (-6.8, 4.0)]), y=y, kal=1.2, pah=0.4)
    l('mantar', yum([(-11.4, 3.8), (-10.6, 6.2), (-8.1, 7.6), (-5.6, 6.2), (-4.8, 3.8), (-8.1, 3.4)]), y=y - 0.6, kal=1.4, pah=0.5)
    for x, z, r in ((-9.6, 5.3, 0.62), (-7.4, 6.2, 0.55), (-6.3, 4.7, 0.5)):
        e('mantar', x, z, r, y=y - 1.6, ry=0.2)


# ================================================================ ZENGİN
@sahne_('tren')
def tren():
    gok()
    e('gunes', -8.8, 20.6, 1.9, y=4, ry=0.4)
    yer('tepe', [(-24, 9.0), (-15, 11.6), (-8, 9.6), (0, 12.2), (8, 9.8), (15, 12.0), (24, 9.6)], y=3.4)
    yer('cim', [(-24, 5.4), (24, 5.4)], y=2.6)
    dd('ray', -24, 24, 1.7, 2.7, 0.3, y=1.2, kal=0.8)
    for x in range(-18, 19, 3):
        dd('ray', x - 0.55, x + 0.55, 0.7, 2.0, 0.2, y=1.6, kal=0.6)
    k('duman', [(9.0, 19.4, 1.3), (7.2, 21.0, 1.7), (4.6, 21.8, 1.4)], y=2.2)
    D['on'] = 1
    # lokomotif sağa gider
    dd('kabin', 0.6, 5.2, 5.0, 14.4, 0.4, y=0.4, kal=2.0)
    dd('kabincati', 0.0, 5.9, 14.0, 15.6, 0.7, y=-0.4, kal=2.4)
    dd('pencere', 1.5, 4.3, 9.4, 12.9, 0.5, y=-0.9, kal=0.7)
    dd('kazan', 4.8, 11.0, 5.0, 11.2, 2.0, y=0.6, kal=2.0)
    b('bilezik', [(7.0, 5.0), (7.0, 11.2)], 0.62, y=-0.9)
    l('baca', yum([(8.0, 10.9), (8.2, 13.6), (7.6, 15.6), (10.6, 15.6), (10.0, 13.6), (10.2, 10.9)], 6), y=0.4, kal=1.4, pah=0.4)
    e('far', 10.6, 8.3, 1.15, y=-1.0, ry=0.5)
    dd('bilezik', 0.2, 11.4, 3.7, 5.4, 0.5, y=-0.4, kal=2.0)
    # vagon
    dd('vagon', -11.2, -1.4, 4.4, 9.4, 0.8, y=0.2, kal=2.0)
    b(MURK, [(-1.6, 4.9), (0.6, 4.9)], 0.24, y=0.6, alt=0)
    # yolcular: ayı ve tavşan
    for s in (-1, 1):
        e('ayi', -8.7 + s * 1.75, 13.9, 1.05, y=1.6, ry=0.5, alt=1)
    e('ayi', -8.7, 11.6, 2.45, 2.55, y=1.2, ry=1.0, alt=1)
    e('ayi', -8.7, 10.7, 0.95, 0.72, y=0.0, ry=0.3)
    e(MURK, -8.7, 11.0, 0.36, 0.26, y=-0.5, ry=0.2, alt=0)
    goz(-9.7, 12.2, 0.36, -0.4)
    goz(-7.7, 12.2, 0.36, -0.4)
    for s in (-1, 1):
        e('tavsan', -3.7 + s * 0.95, 15.6, 0.78, 2.3, y=1.6, ry=0.5, don=-s * 10, alt=1)
    e('tavsan', -3.7, 11.6, 2.15, 2.35, y=1.2, ry=1.0, alt=1)
    e(MURK, -3.7, 11.3, 0.28, 0.2, y=-0.3, ry=0.2, alt=0)
    gulus(-3.7, 11.0, 0.45, -0.3, 0.10)
    goz(-4.6, 12.2, 0.36, -0.4)
    goz(-2.8, 12.2, 0.36, -0.4)
    for x, r in ((-9.0, 1.75), (-3.8, 1.75), (2.8, 2.2), (6.6, 1.75), (9.8, 1.75)):
        daire('teker', x, 2.5 + r - 0.6, r, y=-1.8, kal=0.8)
        e('teker', x, 2.5 + r - 0.6, r * 0.45, y=-2.4, ry=0.2)
    D['on'] = 0


@sahne_('pasta')
def pasta():
    gok('duvar')
    yer('masa', [(-24, 5.0), (-8, 5.0), (8, 5.0), (24, 5.0)])
    # flamalar
    b(MURK, [(-18, 23.4), (-9, 21.6), (0, 21.0), (9, 21.6), (18, 23.4)], 0.12, y=3.4, alt=0)
    for i, x in enumerate((-14.4, -10.8, -7.2, -3.6, 0, 3.6, 7.2, 10.8, 14.4)):
        z = 21.0 + 0.0074 * x * x + 0.05
        l('flama1' if i % 2 else 'flama2', [(x - 1.5, z + 0.02), (x + 1.5, z + 0.02), (x, z - 3.0)], y=3.2, kal=0.4, pah=0.12)
    for s, ad in ((-1, 'balon1'), (1, 'balon2')):
        x = s * 9.4
        b(MURK, [(x, 12.4), (x - s * 0.5, 9.6), (x + s * 0.3, 7.0), (x - s * 0.2, 5.0)], 0.10, y=1.8, alt=0)
        l(ad, [(x - 0.6, 11.4), (x + 0.6, 11.4), (x, 12.6)], y=1.8, kal=0.4, pah=0.1)
        e(ad, x, 14.8, 2.3, 2.75, y=1.6, ry=0.9)
    D['on'] = 1
    l('tabak', yum([(-10.0, 4.4), (0, 4.9), (10.0, 4.4), (8.0, 3.0), (0, 2.5), (-8.0, 3.0)], 12), y=0.8, kal=1.2, pah=0.4)
    dd('kat1', -7.4, 7.4, 3.6, 9.4, 0.8, y=0.2, kal=2.0)
    dd('kat2', -5.2, 5.2, 9.0, 13.6, 0.8, y=0.2, kal=2.0)
    dd('kat3', -3.1, 3.1, 13.2, 17.0, 0.7, y=0.2, kal=2.0)

    def krema(ad, w, z, n, dam):
        P = [(-w, z)] + [(-w - 0.35, z - 0.7)]
        for i in range(n):
            x0, x1 = -w - 0.2 + (2 * w + 0.4) * i / n, -w - 0.2 + (2 * w + 0.4) * (i + 1) / n
            d_ = dam * (1.0 if i % 2 else 0.62)
            for t in range(1, 10):
                P.append((x0 + (x1 - x0) * t / 10, z - 1.0 - d_ * S_(math.pi * t / 10) ** 0.75))
        P += [(w + 0.35, z - 0.7), (w, z), (0, z + 0.35)]
        l(ad, P, y=-1.0, kal=0.9, pah=0.3)
    krema('krema1', 7.4, 9.5, 7, 1.9)
    krema('krema2', 5.2, 13.7, 5, 1.7)
    krema('krema3', 3.1, 17.1, 3, 1.5)
    for x in (-4.6, 0, 4.6):
        e('cilek', x, 5.2, 0.95, 0.95, y=-1.2, ry=0.5)
    for x in (-1.9, 0, 1.9):
        dd('mum', x - 0.55, x + 0.55, 16.8, 20.0, 0.2, y=0.6, kal=0.8)
        l('alev', yum([(x, 20.2), (x - 0.72, 21.1), (x, 23.0), (x + 0.72, 21.1)]), y=0.4, kal=0.5, pah=0.15)
    D['on'] = 0


@sahne_('sato')
def sato():
    gok()
    bulut('bulut', -4.9, 21.6, 1.0, y=3)
    yer('tepe', [(-24, 3.4), (-14, 4.4), (-6, 6.0), (4, 6.0), (12, 4.6), (24, 3.2)])
    D['on'] = 1
    dd('ortakule', -2.7, 2.7, 9.0, 17.2, 0.3, y=1.6, kal=1.6)
    l('ortacati', yum([(-3.7, 17.0), (-1.4, 20.2), (0, 22.8), (1.4, 20.2), (3.7, 17.0), (0, 16.5)], 10), y=1.2, kal=1.6, pah=0.4)
    dd('pencere', -1.0, 1.0, 12.4, 15.2, 0.95, y=0.5, kal=0.7)
    for s, ad in ((-1, 'solkule'), (1, 'sagkule')):
        x = s * 7.4
        dd(ad, x - 2.3, x + 2.3, 4.4, 14.4, 0.3, y=0.6, kal=1.8)
        dd(ad, x - 2.75, x + 2.75, 13.0, 14.6, 0.3, y=0.2, kal=2.0)
        l(ad.replace('kule', 'cati'), yum([(x - 3.3, 14.4), (x - 1.3, 17.4), (x, 20.0), (x + 1.3, 17.4), (x + 3.3, 14.4), (x, 13.9)], 10), y=-0.2, kal=1.6, pah=0.4)
        dd('pencere', x - 0.9, x + 0.9, 9.0, 11.8, 0.85, y=-0.4, kal=0.7)
    # sur + mazgal
    P = [(-5.4, 4.2), (5.4, 4.2), (5.4, 11.8)]
    n = 7
    for i in range(n):
        x1 = 5.4 - 10.8 * i / n
        x0 = 5.4 - 10.8 * (i + 1) / n
        z = 11.8 if i % 2 == 0 else 10.5
        P += [(x1, z), (x0, z)]
    l('duvar', P, y=0.0, kal=1.6, pah=0.15)
    dd('kapi', -2.3, 2.3, 4.0, 9.2, 2.2, y=-0.9, kal=0.8)
    for x in (-0.8, 0.8):
        b('kapi', [(x, 4.2), (x, 9.0)], 0.02, y=-1.5, alt=70 + int(x * 10))
    for x, z in ((0, 22.6), (-7.4, 19.8), (7.4, 19.8)):
        b(MURK, [(x, z), (x, z + 2.6)], 0.13, y=0.4, alt=0)
        l('bayrak', yum([(x + 0.1, z + 2.6), (x + 2.6, z + 1.9), (x + 0.1, z + 1.1)], 6), y=0.4, kal=0.4, pah=0.1)
    D['on'] = 0
    l('yol', yum([(-2.2, 4.6), (2.2, 4.6), (3.0, 2.4), (5.0, 0), (6.6, -4.4), (-5.0, -4.4), (-3.8, 0), (-2.6, 2.4)]), y=-0.3, kal=0.6)
    for x in (-8.9, 9.3):
        k('cali', [(x, 3.6, 2.0), (x - 1.5, 2.6, 1.4), (x + 1.5, 2.6, 1.4)], y=-1.6)


@sahne_('deniz')
def deniz():
    gok('su')
    yer('kum', [(-24, 3.0), (-14, 4.4), (-6, 3.2), (3, 3.8), (12, 4.8), (24, 3.4)], y=2.6)
    for x, z, r in ((0.6, 21.0, 0.8), (1.8, 23.0, 0.5), (-10.2, 13.6, 0.7), (10.3, 14.4, 0.6)):
        e('su', x, z, r, y=4.0, ry=0.3)
    # mercanlar
    for N, R in ((((-10.0, 1.4), (-10.0, 5.6), (-10.8, 9.4)), (0.95, 0.85, 0.75)), (((-10.0, 4.2), (-8.2, 6.0), (-7.8, 8.6)), (0.8, 0.8, 0.72)), (((-10.2, 6.0), (-11.6, 7.4), (-11.8, 8.4)), (0.6, 0.6, 0.55))):
        b('mercan', N, R, y=1.6, alt=1)
    for x, z1, f in ((10.9, 10.6, 0.0), (8.6, 6.6, 1.2)):
        b('yosun', [(x + 0.6 * S_(i * 1.35 + f), 1.6 + (z1 - 1.6) * i / 6) for i in range(7)], [0.55, 0.72, 0.8, 0.8, 0.7, 0.5, 0.12], y=1.4, alt=7)
    # deniz yıldızı, kabuk
    l('denizyildizi', yildiz_cevre(-5.4, 2.4, 2.3, 0.5, yuvar=0.33, don=80), y=0.4, kal=0.7, pah=0.25)
    e(MURK, -5.8, 2.7, 0.22, y=-0.4, ry=0.1, alt=0)
    e(MURK, -5.0, 2.7, 0.22, y=-0.4, ry=0.1, alt=0)
    gulus(-5.4, 2.3, 0.35, -0.4, 0.08)
    l('kabuk', yum([(2.8, 0.9), (1.4, 2.8), (2.4, 4.6), (4.4, 5.2), (6.4, 4.6), (7.4, 2.8), (6.0, 0.9)], 10), y=0.2, kal=0.9, pah=0.35)
    for a in (60, 80, 100, 120):
        b('kabuk', [(4.4, 1.0), (4.4 + 4.2 * COS(math.radians(a)), 1.0 + 4.0 * S_(math.radians(a)))], 0.02, y=-0.8, alt=a)
    D['on'] = 1
    # kaplumbağa üst ortada
    for P in ([(-6.4, 16.0), (-8.8, 14.6), (-9.6, 12.6), (-8.4, 12.2), (-5.4, 14.2)], [(-1.4, 14.4), (-0.4, 11.8), (0.8, 11.0), (1.4, 12.0), (0.6, 14.8)], [(-8.0, 18.2), (-9.8, 18.0), (-9.4, 16.8), (-7.6, 16.6)]):
        l('kaplumbaga', yum(P), y=0.6, kal=0.7, pah=0.25, alt=len(P) + int(P[0][0] * 10))
    e('kaplumbaga', 2.6, 17.4, 2.35, 2.05, y=0.0, ry=1.0)
    l('kabuk2', yum([(-8.0, 16.2), (-6.8, 19.4), (-3.4, 21.0), (0.0, 19.4), (1.2, 16.0), (-3.4, 14.6)]), y=-0.4, kal=1.6, pah=0.6)
    l('desen', yum([(-5.0, 16.4), (-5.2, 18.4), (-3.4, 19.4), (-1.6, 18.4), (-1.8, 16.4), (-3.4, 15.8)]), y=-1.4, kal=0.6, pah=0.2)
    goz(3.3, 18.0, 0.46, -2.0)
    gulus(3.5, 16.9, 0.6, -2.0, 0.12)
    D['on'] = 0
    # iki balık
    for x, z, o, ad, ad2, s in ((6.4, 12.2, 1.0, 'balik1', 'balik1y', -1), (-2.6, 8.0, 1.0, 'balik2', 'balik2y', 1)):
        l(ad2, yum([(x - s * 2.4 * o, z), (x - s * 4.4 * o, z + 1.9 * o), (x - s * 4.9 * o, z + 0.9 * o), (x - s * 4.2 * o, z), (x - s * 4.9 * o, z - 0.9 * o), (x - s * 4.4 * o, z - 1.9 * o)]), y=0.4, kal=0.6, pah=0.2)
        l(ad2, yum([(x - s * 1.4 * o, z + 1.5 * o), (x - s * 0.8 * o, z + 3.0 * o), (x + s * 1.0 * o, z + 3.0 * o), (x + s * 1.2 * o, z + 1.4 * o)]), y=0.4, kal=0.6, pah=0.2)
        e(ad, x, z, 3.1 * o, 2.05 * o, y=-0.2, ry=0.9)
        goz(x + s * 1.6 * o, z + 0.45 * o, 0.42 * o, -1.8, 0.25 * s)
        gulus(x + s * 2.0 * o, z - 0.5 * o, 0.5 * o, -1.8, 0.10)


# ================================================================ üç çekim
def kamera_kur(kat):
    kamera(GEN, YUK, (GEN / 2 - AX) / BIRIM, (AY - YUK / 2) / BIRIM, kat, 0)


def duz_mal(r, g):
    ad = 'id_%d_%d' % (r, g)
    m = bpy.data.materials.get(ad)
    if not m:
        m = bpy.data.materials.new(ad)
        nt = m.node_tree
        nt.nodes.clear()
        em, ck = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
        em.inputs[0].default_value = (r / 255, g / 255, 0.5, 1)
        nt.links.new(em.outputs[0], ck.inputs[0])
    return m


def parcalar():
    return [o for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE') and 'b' in o]


def mal_ver(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)


def harita(ad, adlar, gizli):
    """Her (bölge, alt) çifti ayrı renk; boş yer saydam. gizli: çekime girmeyen katmanlar (on değerleri)."""
    s = bpy.context.scene
    altlar = {}
    for o in parcalar():
        o.hide_render = o['on'] in gizli
        r = 8 * (adlar.index(o['b']) + 1)
        c = altlar.setdefault(o['b'], {})
        g = 6 * (c.setdefault(o['alt'], len(c)) + 1)
        mal_ver(o, duz_mal(r, min(g, 252)))
    eski = (s.cycles.samples, s.cycles.use_denoising, s.cycles.filter_width, s.view_settings.view_transform)
    s.cycles.samples, s.cycles.use_denoising, s.cycles.pixel_filter_type, s.cycles.filter_width, s.view_settings.view_transform = 1, False, 'BOX', 0.01, 'Raw'
    s.render.dither_intensity = 0
    kamera_kur(4)
    bpy.context.view_layer.update()
    cek(os.path.join(arguman('cikis'), ad + '.png'))
    s.cycles.samples, s.cycles.use_denoising, s.cycles.filter_width, s.view_settings.view_transform = eski
    s.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'
    for o in parcalar():
        o.hide_render = False


def sayfa_cek(ad):
    def f():
        D['on'] = D['sub'] = 0
        SAHNE[ad]()
        P = parcalar()
        adlar = sorted({o['b'] for o in P})
        kat = {n: sorted({o['b'] for o in P if o['on'] == n and o['b'][0] != '_'}) for n in (1, 2)}
        json.dump(dict(adlar=adlar, on=kat[1], ust=kat[2]), open(os.path.join(arguman('cikis'), ad + '.json'), 'w', encoding='utf-8'))
        ne = arguman('cek', 'h,a,o,g')
        if 'h' in ne:
            harita('h_' + ad, adlar, ())
        if 'a' in ne and kat[1]:
            harita('a_' + ad, adlar, (1,))
        if 'o' in ne and kat[2]:
            harita('o_' + ad, adlar, (0, 2))
        if 'g' in ne:
            kil = malzeme('kil', '#e8e8e8', 0.95)
            for o in P:
                mal_ver(o, kil)
                o.hide_render = o['b'][0] == '_'                  # göz, ağız, ince çizgi gölge düşürmez
            geri = isik_ayari(0.62, 0.3, 0, 1.35)
            ana = bpy.data.objects['ana']                         # karşıdan, geniş güneş: gölge parçanın dibinde kalır
            don, ana.data.angle, ana.rotation_euler = ana.rotation_euler.copy(), math.radians(50), (math.radians(70), 0, math.radians(-16))
            kamera_kur(1.5)
            bpy.context.view_layer.update()
            cek(os.path.join(arguman('cikis'), 'g_' + ad + '.png'))
            geri()
            ana.data.angle, ana.rotation_euler = math.radians(14), don
    return ad, f


import json  # noqa: E402

# ================================================================ boya masası
def donel(ad, P, mal, seg=72, eb=None):
    """(yarıçap, z) çizgisini z ekseni çevresinde döndürür."""
    v = [(r * COS(PI2 * j / seg), r * S_(PI2 * j / seg), z) for r, z in P for j in range(seg)]
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(P) - 1) for j in range(seg)]
    f += [tuple(range(seg))[::-1], tuple((len(P) - 1) * seg + j for j in range(seg))]
    return nesne(ad, v, f, mal, eb or C.KOK)


def kalem():
    """Beyaz mum boya, ucu yukarıda: rengini oyun verir (çarpma). Dayanak: ucun tepesi."""
    MUM = malzeme('mum', '#ffffff', 0.45, kaplama=0.25, sss=0.05)
    KAGIT = malzeme('kagit', '#d9d9d9', 0.8)
    BANT = malzeme('bant', '#5a5a5a', 0.7)
    donel('mum', [(2.02, -16), (2.02, -3.5), (1.96, -3.32), (1.80, -3.2), (1.04, -0.62), (0.95, -0.32), (0.76, -0.11), (0.48, -0.02), (0.1, 0)], MUM)
    donel('kagit', [(2.14, -16), (2.14, -4.45), (2.10, -4.3), (1.9, -4.25)], KAGIT)
    donel('bant', [(2.0, -5.6), (2.165, -5.6), (2.165, -5.05), (2.0, -5.05)], BANT)
    donel('bant', [(2.0, -14.4), (2.165, -14.4), (2.165, -13.85), (2.0, -13.85)], BANT)
    kure('oval', (0, -1.25, -9.4), (1.45, 1.0, 2.2), BANT, C.KOK)
    geri = isik_ayari(0.95, 0.12, 0.1, 0.42)
    cekim('kalem', 46, 150, 23, 1, 5, 0)
    geri()


def silgi():
    """Pembe silgi, mavi kâğıt kılıfta. Dayanak: üst orta."""
    kutu('silgi', (0, 0, -5), (4.2, 2.6, 10), malzeme('pembe', '#ff9db4', 0.6, sss=0.15, r2='#ffb7c6', aralik=(-3, 5)), C.KOK, pah=0.75, parca=8)
    kutu('kilif', (0, 0, -11), (4.45, 2.8, 11), malzeme('kilif', '#f7f5ee', 0.6), C.KOK, pah=0.3)
    for x in (-1.35, 0, 1.35):
        kutu('serit', (x, -0.06, -11), (0.62, 2.8, 11.02), malzeme('serit', '#3d7de0', 0.6), C.KOK, pah=0.05)
    geri = isik_ayari(0.95, 0.2, 0.1, 0.55)
    cekim('silgi', 48, 150, 24, 1, 4, 0)
    geri()


def ahsap_mal(ad, a, b_, tohum=0.0, olcek=(0.045, 0.62, 0.62)):
    m = malzeme(ad, a, 0.6)
    nt = m.node_tree
    tc, es, n, r = (nt.nodes.new(t) for t in ('ShaderNodeNewGeometry', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB'))
    es.inputs['Scale'].default_value, es.inputs['Location'].default_value = olcek, (tohum * 17.3, tohum * 7.1, 0)
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = 1.0, 5, 0.5
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.32, 0.70
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = renk(b_), renk(a)
    nt.links.new(tc.outputs['Position'], es.inputs['Vector'])
    nt.links.new(es.outputs[0], n.inputs['Vector'])
    nt.links.new(n.outputs[0], r.inputs[0])
    nt.links.new(r.outputs[0], nt.nodes.get('Principled BSDF').inputs['Base Color'])
    return m


def masa():
    """Açık huş masa, tepeden. Resim hem yatık hem dik ekranda ortalanarak kaplanır."""
    kutu('alt', (0, 0, -1.6), (170, 130, 1), malzeme('derz', '#b98d5c', 0.95), C.KOK)
    for i in range(9):
        a, b_ = (('#f1dcb8', '#e6c998'), ('#eed6ae', '#e2c391'), ('#f4e1c0', '#e9cfa2'))[i * 5 % 3]
        kutu('tahta', ((i % 2) * 9 - 4, -56 + i * 14, 0), (176, 13.86, 1.6), ahsap_mal('tahta%d' % i, a, b_, i), C.KOK, pah=0.16)
    geri = isik_ayari(0.6, 0.6, 0.2, 0.8)
    cekim('masa', 1200, 900, 600, 450, 1.2, 90)
    geri()


def kasa():
    """Kalem kutusunun ön rafı: yatay döşenen koyu ceviz çıta. Dayanak: sol üst."""
    kutu('raf', (0, 0, -1.5), (60, 2, 3.0), ahsap_mal('ceviz', '#b87a48', '#9a6136', 3, (0.12, 1, 1.6)), C.KOK, pah=0.45, parca=6)
    cekim('raf', 300, 30, 150, 0, 3, 0)


calistir([sayfa_cek(a) for a in SAHNE] + [('kalem', kalem), ('silgi', silgi), ('masa', masa), ('raf', kasa)])
