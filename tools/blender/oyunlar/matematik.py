"""Matematik — Bal Peteği: lavanta tarlasında kovan. Arı Vız (dört poz, kanadı ayrı), peteği açık kovan (çatı · kat · ayak; 5 ve 10 gözlü),
iki renk bal, dört çiçek (ortası boş krem: sayıyı oyun yazar), kavanoz (boş ve dolu: oyun doluyu alttan açar), tarla (bkz. arac.py).

Göz aralığı 100 çizim pikselidir (GOZ); göz yerleri js/games/matematik.js KOVAN ile aynı olmalı.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

MK = odunc('matematik-kafe')
dondur, halka, cam, cok_ornek = MK.dondur, MK.halka, MK.cam, MK.cok_ornek
PI2, S, COS = 2 * math.pi, math.sin, math.cos
EG = 8                                              # kovan, bal ve çiçeklerin kamera eğimi
W = 10.0                                            # göz aralığı (birim); R: altıgenin köşe yarıçapı
R = W / math.sqrt(3)
SATIR = 1.5 * R
IC_YUK, YAN, UST = 2 * R + SATIR, 3.4, 2.4          # iki sıra gözün boyu, çerçevenin yan ve üst kalınlığı
KREM = lambda: malzeme('krem', '#f2dfba', 0.6, r2='#fff6e2', aralik=(0, 26))
MOR = lambda: malzeme('mor', '#7d5cc4', 0.5, kaplama=0.35)
MOR2 = lambda: malzeme('mor2', '#9a7bdb', 0.5, kaplama=0.35)
MOR3 = lambda: malzeme('mor3', '#b79df0', 0.5, kaplama=0.35)
SIYAH = lambda: malzeme('sy', '#2b1a24', 0.14, kaplama=0.8)
PARLAK = lambda: malzeme('prl', '#ffffff', 0.2, isima=1.0)
KOYU = lambda: malzeme('koyu', '#5e3414', 0.5, kaplama=0.3)
SARI = lambda: malzeme('sari', '#f7ac0c', 0.5, kaplama=0.3, r2='#ffd23a', aralik=(-3.6, 2.8), sss=0.06)


def daire(r, n=40):
    return [(r * COS(PI2 * i / n), r * S(PI2 * i / n)) for i in range(n)]


def altigen(r, yuvar=0.0, n=72):
    """Köşesi yukarıda altıgen; yuvar 0 keskin, 1 daire."""
    P = []
    ic = r * COS(math.pi / 6)
    for i in range(n):
        a = PI2 * i / n + math.pi / 2
        q = ic / COS(((a + math.pi / 6) % (math.pi / 3)) - math.pi / 6)
        P.append((((1 - yuvar) * q + yuvar * ic * 1.04) * COS(a), ((1 - yuvar) * q + yuvar * ic * 1.04) * S(a)))
    return P


def kabuk(ad, halkalar, mal, eb=None, yer=(0, 0, 0)):
    """[(altıgen boyu, yuvarlaklık, y, t)] halkalarını birleştirir; son halka ortada kapanır."""
    v, f, t = [], [], []
    n = 72
    for r, yu, y, tt in halkalar:
        v += [(x, y, z) for x, z in altigen(r, yu, n)]
        t += [tt] * n
    for k in range(len(halkalar) - 1):
        for j in range(n):
            f.append((k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))
    v.append((0, halkalar[-1][2] + (0.05 if halkalar[-1][2] > 1 else -0.03), 0))
    t.append(halkalar[-1][3])
    f += [((len(halkalar) - 1) * n + j, (len(halkalar) - 1) * n + (j + 1) % n, len(v) - 1) for j in range(n)]
    o = nesne(ad, v, f, mal, eb or C.KOK, nitelik={'t': t})
    o.location = yer
    return o


def delikli(ad, dis, delikler, kalinlik, mal, y=0.0):
    """(x, z) çokgeni; içindeki çokgenler delik kalır."""
    c = bpy.data.curves.new(ad, 'CURVE')
    c.dimensions, c.fill_mode = '2D', 'BOTH'
    c.extrude = kalinlik / 2
    for P in [dis] + delikler:
        s = c.splines.new('POLY')
        s.points.add(len(P) - 1)
        for p, (x, z) in zip(s.points, P):
            p.co = (x, z, 0, 1)
        s.use_cyclic_u = True
    c.materials.append(mal)
    o = bpy.data.objects.new(ad, c)
    bpy.context.scene.collection.objects.link(o)
    o.parent = C.KOK
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, y, 0)
    return o


# ================================================================ kovan
def goz_yerleri(n):
    """n = 5: 3 + 2, n = 10: 5 + 5 (alt sıra yarım göz sağda). Birim: katın tabanından."""
    ust = [((i - 1) * W, 0) for i in range(3)] if n == 5 else [((i - 2.25) * W, 0) for i in range(5)]
    alt = [((i - 0.5) * W, 1) for i in range(2)] if n == 5 else [((i - 1.75) * W, 1) for i in range(5)]
    return [(x, UST + R + (1 - s) * SATIR) for x, s in ust + alt]


IC_EN = {5: 3 * W + 1.2, 10: 5.5 * W + 0.4}


def kat_(n):
    """Kovanın bir katı: krem ahşap çerçeve içinde bal mumu petek; gözler boş."""
    def f():
        en = IC_EN[n] / 2
        mum = malzeme('mum', '#ffdf8c', 0.55, r2='#8a5218', nitelik='t', aralik=(0.0, 1.0), sss=0.05)
        for x, z in goz_yerleri(n):
            kabuk('goz', [(R * 1.003, 0, 0.10, 0.10), (R * 0.965, 0.02, -0.16, 0.0), (R * 0.92, 0.05, -0.22, 0.0), (R * 0.875, 0.09, -0.08, 0.06),
                          (R * 0.85, 0.12, 0.30, 0.28), (R * 0.82, 0.15, 1.2, 0.62), (R * 0.79, 0.2, 2.2, 0.85), (R * 0.66, 0.4, 2.9, 0.95), (R * 0.3, 1, 3.1, 1.0)], mum, yer=(x, 0, z))
        delikli('dolgu', yuvarlak(-en - 0.5, en + 0.5, UST - 0.5, UST + IC_YUK + 0.5, 0.2), [[(x + p * 0.985, z + q * 0.985) for p, q in altigen(R)] for x, z in goz_yerleri(n)], 0.7, malzeme('mum2', '#f3cb72', 0.6, gurultu=0.05, gurultu_olcek=0.6), y=0.45)
        kutu('sirt', (0, 3.8, UST + IC_YUK / 2), (2 * en + 2, 0.6, IC_YUK + 2), malzeme('sirt', '#8a5218', 0.7), pah=0.1)
        kenar = [malzeme('cr%d' % i, a, 0.55, r2=b, eksen='x', aralik=(-20, 20)) for i, (a, b) in enumerate((('#f6e4c0', '#fdf2da'), ('#ecd6ab', '#f8e8c8')))]
        for z, b in ((UST / 2, UST), (UST * 1.5 + IC_YUK, UST)):
            kutu('yatay', (0, 1.0, z), (2 * en + 2 * YAN, 4.4, b), kenar[0], pah=0.42)
        for s in (-1, 1):
            kutu('dikey', (s * (en + YAN / 2), 1.0, UST + IC_YUK / 2), (YAN, 4.0, IC_YUK + 0.5), kenar[1], pah=0.42)
            for z in (UST / 2, UST * 1.5 + IC_YUK):
                kure('civi', (s * (en + YAN / 2), -1.25, z), (0.52, 0.3, 0.52), MOR2(), C.KOK, seg=24, hal=14)
        G, Y = (2 * en + 2 * YAN) * 10 + 16, (IC_YUK + 2 * UST) * 10 + 24
        cekim(f'kat{n}', G, Y, G / 2, Y - 10, 2, EG)
    return f'kat{n}', f


def cati_(n):
    """Lavanta rengi pullu çatı; tepesinde altıgen rozet."""
    def f():
        en = IC_EN[n] / 2 + YAN
        for k, (dar, ust, mal) in enumerate(((0.62, 9.4, MOR3()), (0.80, 6.9, MOR2()), (1.0, 4.4, MOR()))):
            g = (en + 2.6) * dar
            ad = round(2 * g / 4.6)
            for i in range(ad):
                a, b = -g + 2 * g * i / ad, -g + 2 * g * (i + 1) / ad
                r = (b - a) / 2
                P = [((a + b) / 2 + r * 0.96 * COS(math.pi + math.pi * j / 14), ust - 2.3 + 1.9 * S(math.pi + math.pi * j / 14)) for j in range(15)] + [(b - 0.02 * r, ust + 1.2), (a + 0.02 * r, ust + 1.2)]
                levha('pul', P, 1.3, mal, y=-2.4 + 1.1 * (2 - k) * 1.0 + 0.06 * (i % 2), pah=0.34)
        levha('sirt', [(-(en + 2.0), 0.2), (en + 2.0, 0.2), ((en + 2) * 0.60, 10.0), (-(en + 2) * 0.60, 10.0)], 5.0, malzeme('mork', '#66489f', 0.7), y=2.6, pah=0.3)
        boru('sirtlik', [(-(en + 2.4) * 0.60, 0, 10.3), (0, 0, 10.7), ((en + 2.4) * 0.60, 0, 10.3)], (1.0, 1.05, 1.0), malzeme('kreml', '#fdf0d3', 0.5), C.KOK, n=30, seg=20)
        for s in (-1, 1):
            kure('top', (s * (en + 2.6) * 0.60, 0, 10.4), 1.45, malzeme('altin', '#f5a614', 0.3, kaplama=0.8, r2='#ffd34d', aralik=(-1, 1)), C.KOK, seg=30, hal=20)
        kabuk('rozet', [(5.2, 0.12, -1.9, 0), (4.9, 0.12, -2.9, 0), (4.4, 0.14, -3.2, 0)], malzeme('rz', '#fdf0d3', 0.5), yer=(0, 0, 7.6))
        kabuk('rozetb', [(3.9, 0.16, -3.0, 0), (3.6, 0.2, -3.6, 0), (2.4, 0.5, -4.0, 0)], malzeme('rzb', '#ffb414', 0.15, kaplama=1.0, isima=0.1), yer=(0, 0, 7.6))
        kure('p', (-1.3, -3.95, 9.2), (0.8, 0.1, 0.36), PARLAK(), C.KOK, rot=(0, -28, 0), seg=16, hal=10)
        G = (2 * en + 8) * 10
        cekim(f'cati{n}', G, 156, G / 2, 148, 2, EG)
    return f'cati{n}', f


def ayak_(n):
    def f():
        en = IC_EN[n] / 2 + YAN
        T1, T2 = malzeme('tah', '#d9a566', 0.7, r2='#eec38a', aralik=(-6, 0)), malzeme('tah2', '#b98048', 0.75, r2='#d6a066', aralik=(-6, 0))
        for s in (-1, 1):
            levha('bacak', [(s * (en - 5.5) - 1.5, -0.8), (s * (en - 5.5) + 1.5, -0.8), (s * (en - 3.6) + 1.3, -6.6), (s * (en - 3.6) - 1.3, -6.6)], 2.6, T2, y=1.0, pah=0.35)
        kutu('raf', (0, 0.2, -0.9), (2 * en + 4.4, 7.0, 1.9), T1, pah=0.5)
        G = (2 * en + 8) * 10
        cekim(f'ayak{n}', G, 100, G / 2, 24, 2, EG)
    return f'ayak{n}', f


def kapak():
    """Peteği örten panjur (istenince açılır): açık lila tahtalar, ortada krem altıgen (oyun üstüne ampul koyar)."""
    en, bo = IC_EN[10] / 2 + 0.7, IC_YUK + 1.0
    for i in range(5):
        kutu('tahta', (0, 0, bo * (i + 0.5) / 5), (2 * en, 1.0, bo / 5 - 0.18), malzeme('kp%d' % (i % 2), ('#c3aef2', '#b49cea')[i % 2], 0.6, r2=('#d2c1f8', '#c5b0f3')[i % 2], eksen='x', aralik=(-26, 26)), pah=0.34)
    for s in (-1, 1):
        kutu('kusak', (s * en * 0.72, -0.75, bo / 2), (3.0, 0.8, bo - 1.0), malzeme('kreml', '#fdf0d3', 0.5), pah=0.3)
        for z in (2.6, bo - 2.6):
            kure('civi', (s * en * 0.72, -1.2, z), (0.5, 0.3, 0.5), MOR(), C.KOK, seg=20, hal=12)
    kabuk('hx', [(7.0, 0.10, 0.2, 0), (6.8, 0.10, -1.3, 0), (6.3, 0.12, -1.7, 0)], malzeme('altin', '#f5a614', 0.3, kaplama=0.8), yer=(0, 0, bo / 2))
    kabuk('hx2', [(5.9, 0.12, -1.4, 0), (5.6, 0.12, -1.95, 0), (5.0, 0.14, -2.1, 0)], malzeme('kreml', '#fdf0d3', 0.5), yer=(0, 0, bo / 2))
    cekim('kapak', 2 * en * 10 + 12, bo * 10 + 20, en * 10 + 6, bo * 10 + 10, 1.7, EG)


def bal(ad, r1, r2):
    """Gözü dolduran bal: bombeli, parlak altıgen."""
    def f():
        m = malzeme(ad, r1, 0.16, kaplama=1.0, r2=r2, aralik=(-4, 4), sss=0.08, isima=0.22)
        q = R * 0.90
        kabuk('b', [(q, 0.10, 0.5, 0), (q * 0.99, 0.10, -0.1, 0), (q * 0.94, 0.12, -0.50, 0), (q * 0.84, 0.16, -0.82, 0), (q * 0.66, 0.3, -1.06, 0), (q * 0.42, 0.6, -1.18, 0), (q * 0.18, 1, -1.22, 0)], m)
        kure('p', (-1.75, -1.15, 2.15), (1.05, 0.14, 0.50), PARLAK(), C.KOK, rot=(0, -32, 0), seg=24, hal=14)
        kure('p', (-3.05, -0.95, 0.75), (0.30, 0.12, 0.42), PARLAK(), C.KOK, seg=16, hal=10)
        cekim(ad, 108, 124, 54, 62, 3, EG)
    return ad, f


def damla():
    m = malzeme('damla', '#ffad0a', 0.14, kaplama=1.0, r2='#ffd84a', aralik=(-3, 4), isima=0.22)
    kure('d', (0, 0, 0), (2.7, 2.7, 3.1), m, C.KOK, sekil=lambda x, y, z: (x * (1 if z < 0 else (1 - z) ** 0.62 * 1.0 + 0.0), y * (1 if z < 0 else (1 - z) ** 0.62), z * (1 if z < 0 else 1.35)), seg=48, hal=40)
    kure('p', (-1.0, -2.45, 0.35), (0.42, 0.14, 0.72), PARLAK(), C.KOK, rot=(0, 16, 0), seg=16, hal=12)
    cekim('damla', 64, 84, 32, 48, 3, EG)


# ================================================================ çiçekler
def cicek_(i):
    """Ortası geniş, boş krem göbekli çiçek; yaprak biçimi de renk gibi her birinde ayrı."""
    def f():
        a1, a2, a3 = (('#e8468f', '#ff9ac6', '#c42f74'), ('#2f86d8', '#86c8ff', '#1f66b4'), ('#d8412f', '#ff8a70', '#b02a20'), ('#25a08c', '#83dfc8', '#167a6a'))[i]
        n, en, boy, uz = ((8, 2.55, 3.1, 4.9), (6, 3.25, 3.0, 4.75), (12, 1.75, 3.1, 4.95), (7, 2.75, 3.2, 4.8))[i]
        for kat, (k, r, mal) in enumerate(((1.0, 0.5, malzeme('ta%d' % i, a3, 0.6, r2=a1, nitelik='t', aralik=(0.0, 0.7))), (0.95, 0, malzeme('tb%d' % i, a1, 0.55, r2=a2, nitelik='t', aralik=(0.1, 1.0), sss=0.1)))):
            for j in range(n):
                a = 360 * (j + r) / n
                d = bos('y', C.KOK, (0, 0.5 - 0.9 * kat, 0), (0, a, 0))
                sek = {0: lambda x, y, z: (x * (1 - 0.18 * z), y + 0.35 * x * x, z), 1: lambda x, y, z: (x, y + 0.3 * x * x, z - 0.22 * max(0, z) * math.exp(-(x / 0.3) ** 2)), 2: lambda x, y, z: (x * (1 - 0.1 * z), y + 0.25 * x * x, z), 3: lambda x, y, z: (x * (1 - 0.62 * max(0, z) ** 1.6), y + 0.35 * x * x, z)}[i]
                v, fc = kure_ag(40, 26)
                P = [sek(*p) for p in v]
                o = nesne('tac', [(p[0] * en * k, p[1] * 0.62 - 0.5 * max(0, p[2]), p[2] * boy * k) for p in P], fc, mal, d, nitelik={'t': [(q[2] + 1) / 2 for q in v]})
                o.location = (0, 0, uz * (1 - 0.02 * kat))
        kure('gobek', (0, -0.9, 0), (4.75, 1.5, 4.75), malzeme('gobek', '#fff3cf', 0.65, r2='#fffbee', aralik=(-4, 4)), C.KOK, seg=80, hal=50)
        for j in range(30):
            a = PI2 * j / 30
            kure('toz', (4.72 * COS(a), -1.15, 4.72 * S(a)), (0.46, 0.42, 0.46), malzeme('toz', '#f2a818', 0.5, r2='#ffcf4a', aralik=(-0.5, 0.5)), C.KOK, seg=16, hal=10)
        cekim(f'cicek_{i}', 172, 172, 86, 86, 2.4, EG)
    return f'cicek_{i}', f


def kure_ag(seg, hal):
    import ortak
    return ortak._kure(seg, hal)


def sap():
    """Sap ve iki yaprak; dayanak: üst ucu (çiçeğin göbeği)."""
    boru('sap', [(0, 0.8, 0), (0.25, 0.8, -7), (-0.1, 0.8, -15), (0, 0.8, -24)], (0.62, 0.68, 0.74, 0.8), malzeme('sap_', '#4d9a45', 0.65, r2='#86c65a', eksen='x', aralik=(-0.8, 0.8)), C.KOK, n=30, seg=18)
    for s, z, a, l in ((-1, -15.5, 30, 6.6), (1, -18.0, 26, 7.2)):
        d = bos('yp', C.KOK, (0, 0.6, z), (0, 0, 0))
        kure('yaprak', (s * l * 0.52, 0, l * 0.32), (l / 2, 0.5, l * 0.20), malzeme('ypr', '#4fa04a', 0.6, r2='#9ad86a', aralik=(-1.6, 1.8)), d, rot=(18, -s * a, 0), sekil=lambda x, y, z, s=s: (x, y + 0.5 * x * x, z * (1 - 0.75 * max(0, s * x)) - 0.12 * x * x), seg=36, hal=22)
    cekim('sap', 170, 250, 85, 6, 2, EG)


def lavanta(i):
    """Ön plandaki lavanta kümesi."""
    def f():
        rnd = random.Random(31 + i)
        ys, m1, m2 = malzeme('lvy', '#6fa35c', 0.8, r2='#9cc878', aralik=(0, 9)), malzeme('lv1', '#8f74d2', 0.7, r2='#b9a2ee', aralik=(-0.6, 0.6)), malzeme('lv2', '#7a5ec0', 0.7, r2='#a68be2', aralik=(-0.6, 0.6))
        n = (7, 5)[i]
        for k in range(n):
            u = (k - (n - 1) / 2) / ((n - 1) / 2)
            b = (13.5 - 3.4 * u * u) * rnd.uniform(0.88, 1.06) * (1, 0.8)[i]
            ux, y = u * 5.4 + rnd.uniform(-0.4, 0.4), rnd.uniform(-1.2, 1.2)
            boru('s', [(u * 1.4, y, -0.5), (u * 2.6, y, b * 0.4), (ux, y, b)], (0.20, 0.17, 0.12), ys, C.KOK, n=14, seg=8)
            for j in range(9):
                z = b - 5.2 + j * 0.66
                w = 0.98 * S(math.pi * (j + 1.2) / 11) + 0.18
                q = 0.62 + 0.38 * max(0, (z / b))
                xx = u * 2.6 + (ux - u * 2.6) * max(0.0, (z - b * 0.4) / (b * 0.6)) ** 1.2
                for a in range(4):
                    an = PI2 * a / 4 + j * 0.8
                    kure('t', (xx + 0.52 * w * COS(an), y + 0.52 * w * S(an), z), (0.56 * w * q + 0.1, 0.56 * w * q + 0.1, 0.52), (m1, m2)[(j + a) % 2], C.KOK, seg=12, hal=8)
        for k in range(12):
            t = rnd.uniform(-1, 1)
            boru('y', [(t * 1.6, rnd.uniform(-1, 1), -0.5), (t * 3.2, 0, 2.4), (t * 5.6, 0, rnd.uniform(3.2, 5.4))], (0.26, 0.24, 0.05), ys, C.KOK, n=10, seg=8)
        cekim(f'lavanta_{i}', 160, 170, 80, 158, 2, EG)
    return f'lavanta_{i}', f


# ================================================================ kavanoz
def kavanoz(dolu):
    ad = 'kavanoz_dolu' if dolu else 'kavanoz_bos'
    IC = [(0.3, 0.5), (4.5, 0.52), (5.0, 1.0), (5.12, 3.2), (5.12, 8.6), (4.95, 9.9), (4.4, 10.8), (3.9, 11.4), (3.75, 12.0), (0.3, 12.02)]

    def f():
        if dolu:
            dondur('bal', IC, malzeme('kvbal', '#f59a06', 0.2, kaplama=0.7, r2='#ffc93a', aralik=(0, 12), isima=0.24, sss=0.1), n=80)
        else:
            dondur('icb', [(r * 0.98, z) for r, z in IC], cam('icb', '#fff8e6', 0.16), n=80)
        dondur('cam', [(0.3, 0.05), (4.6, 0.08), (5.3, 0.6), (5.5, 2.4), (5.5, 9.0), (5.25, 10.4), (4.55, 11.4), (4.2, 12.0), (4.2, 13.1)], cam('kvcam', '#e2f4fb', 0.13), n=80)
        dondur('dip', [(0.2, 0.0), (4.6, 0.02), (5.2, 0.42), (4.9, 0.66), (0.2, 0.66)], malzeme('kvdip', '#cfe9f3', 0.12, kaplama=0.8), n=80)
        halka(4.25, 13.0, 0.42, malzeme('kvag', '#eaf8fd', 0.12, kaplama=0.8))
        halka(4.55, 11.55, 0.26, malzeme('kvag', '#eaf8fd', 0.12, kaplama=0.8))
        kure('p', (-3.6, -4.15, 6.4), (0.34, 0.14, 2.9), PARLAK(), C.KOK, seg=20, hal=16)
        kure('p', (-3.0, -4.6, 10.0), (0.24, 0.12, 0.5), PARLAK(), C.KOK, seg=16, hal=12)
        # etiket: krem altıgen, ortasında bal damlası
        kabuk('et', [(2.9, 0.12, -5.0, 0), (2.8, 0.12, -5.62, 0), (2.5, 0.14, -5.8, 0)], malzeme('etk', '#fff7e4', 0.6), yer=(0.9, 0, 5.6))
        kure('dm', (0.9, -5.95, 5.3), (0.98, 0.3, 1.12), malzeme('dmk', '#8a5fd0', 0.4, kaplama=0.4), C.KOK, sekil=lambda x, y, z: (x * (1 if z < 0 else (1 - z) ** 0.62), y, z * (1 if z < 0 else 1.4)), seg=36, hal=28)
        cekim(ad, 128, 156, 64, 146, 2.6, 6)
    return ad, cok_ornek(f, 90)


def kapak_bez():
    """Kavanozun kareli bez kapağı ve kurdelesi; dayanak: kavanozun altı (öbürleriyle aynı)."""
    b = lambda a, z: 1 + (0.055 * COS(12 * a) if z < 11.6 else 0)
    dondur('bez', [(6.0, 10.3), (5.55, 11.2), (4.75, 11.9), (4.85, 12.9), (4.7, 13.7), (3.6, 14.3), (0.3, 14.6)], malzeme('bez', '#9676dc', 0.75, r2='#c0a9f4', aralik=(10, 14.5)), n=96, kabart=b)
    halka(4.9, 12.0, 0.42, malzeme('kreml', '#fdf0d3', 0.5))
    for s in (-1, 1):
        kure('fy', (s * 1.35, -5.2, 12.0), (1.35, 0.5, 0.85), malzeme('kreml', '#fdf0d3', 0.5), C.KOK, rot=(0, -s * 14, 0), sekil=lambda x, y, z, s=s: (x, y, z * (0.62 + 0.42 * s * x)), seg=28, hal=18)
    kure('dg', (0, -5.5, 12.0), 0.55, malzeme('altin', '#f5a614', 0.3, kaplama=0.8), C.KOK, seg=20, hal=14)
    cekim('kapak_bez', 140, 170, 70, 160, 2.6, 6)


# ================================================================ Arı Vız
def viz(poz):
    """Dayanak: gövdenin ortası. Kanat ayrı resimdir (kanat), oyun omuzda çırpar."""
    def f():
        d = bos('viz', C.KOK, (0, 0, 0), (0, 0, {'uc': 46}.get(poz, 16)))
        g = bos('gov', d, (0, 0, 0), ((-34, 0, 0) if poz == 'uc' else (0, 0, 0)))
        KR = malzeme('ykrem', '#fff0cf', 0.75, sss=0.1)
        # karın: sarı, iki kahverengi kuşak
        a, c = 3.15, 3.55
        kure('karin', (0, 0.6, -3.4), (a, a * 0.94, c), SARI(), g, seg=80, hal=50)
        for z0, z1 in ((-0.42, 0.02), (-0.92, -0.62)):
            P = [(0.985, z0)] + [(1.035, z0 + (z1 - z0) * (0.12 + 0.76 * i / 6)) for i in range(7)] + [(0.985, z1)]
            dondur('kusak', [(a * q * math.sqrt(max(0.0, 1 - z * z)), c * z) for q, z in P], KOYU(), g, yer=(0, 0.6, -3.4), n=72)
        for s in (-1, 1):                                              # kısa bacaklar
            y0 = {'sevin': 0.8, 'uc': 1.6}.get(poz, 0.2)
            boru('bacak', [(s * 1.25, 0.2, -6.2), (s * 1.45, 0.1 + y0 * 0.4, -7.2), (s * (1.5 + (0.6 if poz == 'sevin' else 0)), 0.1 + y0, -8.0)], (0.5, 0.46, 0.44), KOYU(), g, n=12, seg=14)
            kure('ayak', (s * (1.55 + (0.7 if poz == 'sevin' else 0)), -0.35 + y0, -8.35), (0.86, 1.15, 0.62), MOR(), g, seg=28, hal=18)
        # yaka ve lavanta atkı
        kaynastir('yaka', [(2.35 * COS(PI2 * i / 11), 0.35 + 2.2 * S(PI2 * i / 11), -0.55 + 0.12 * (i % 2), 0.95) for i in range(11)], KR, g, aralik=0.10, yumusat=3)
        # kafa
        kf = bos('kf', g, (0, -0.1, 3.0), {'dusun': (4, -10, 0), 'sevin': (-6, 0, 0), 'uc': (26, 0, 0)}.get(poz, (0, 0, 0)))
        kure('kafa', (0, 0, 0), (4.35, 3.85, 3.95), malzeme('kafas', '#f9b414', 0.5, kaplama=0.3, r2='#ffdb52', aralik=(-3.6, 3.4), sss=0.06), kf, seg=90, hal=60)
        kure('yuz', (0, -0.62, -0.62), (3.45, 3.42, 2.85), malzeme('yuzk', '#ffeec2', 0.6, sss=0.1), kf, seg=80, hal=50)
        # yüz parçaları kafa ile yüz yamasından hangisi öndeyse onun üstüne oturur
        on = lambda x, z, ek=0.0: min(-0.62 - 3.42 * math.sqrt(max(0.0, 1 - (x / 3.45) ** 2 - ((z + 0.62) / 2.85) ** 2)), -3.85 * math.sqrt(max(0.0, 1 - (x / 4.35) ** 2 - (z / 3.95) ** 2))) - ek
        for s in (-1, 1):
            x, z = s * 1.62, 0.05
            if poz == 'sevin':
                boru('goz', [(x + a_, on(x + a_, z + b_, 0.05), z + b_) for a_, b_ in ((-0.86, -0.20), (-0.50, 0.34), (0, 0.56), (0.50, 0.34), (0.86, -0.20))], (0.17, 0.21, 0.22, 0.21, 0.17), SIYAH(), kf, n=26, seg=12)
            else:
                bx, bz = {'dusun': (0.16, 0.30)}.get(poz, (0.0, 0.0))
                kure('goz', (x, on(x, z) + 0.22, z), (0.86, 0.42, 1.12), SIYAH(), kf, rot=(0, 0, s * 20), seg=36, hal=24)
                kure('isik', (x - 0.24 + bx, on(x, z) - 0.17, z + 0.38 + bz * 0.4), (0.30, 0.12, 0.34), PARLAK(), kf, seg=16, hal=12)
                kure('isik', (x + 0.24 + bx, on(x, z) - 0.13, z - 0.42), (0.14, 0.08, 0.16), PARLAK(), kf, seg=12, hal=10)
            kure('yanak', (s * 2.45, on(s * 2.45, -1.15) + 0.10, -1.15), (0.66, 0.24, 0.42), malzeme('yanak', '#ff8f86', 0.7), kf, rot=(0, 0, s * 42), seg=24, hal=16)
            zz = 1.72 + (0.30 if poz == 'sevin' or (poz == 'dusun' and s > 0) else 0)
            boru('kas', [(x - 0.55, on(x - 0.5, 1.5) + 0.05, zz - 0.10), (x, on(x, 1.6) + 0.0, zz + 0.10), (x + 0.55, on(x + 0.5, 1.5) + 0.05, zz - 0.10)], (0.09, 0.13, 0.09), KOYU(), kf, n=10, seg=10)
            # duyarga
            ey = {'sevin': 0.5, 'dusun': -0.3 * s}.get(poz, 0)
            boru('duyarga', [(s * 1.3, 0.1, 3.5), (s * 1.7, -0.1, 5.0), (s * (2.5 + ey), -0.5, 6.0 + 0.2 * ey)], (0.19, 0.17, 0.15), KOYU(), kf, n=14, seg=10)
            kure('ucu', (s * (2.6 + ey), -0.55, 6.2 + 0.2 * ey), 0.66, malzeme('mor2', '#9a7bdb', 0.5, kaplama=0.35), kf, seg=24, hal=16)
        if poz == 'sevin' or poz == 'uc':
            P = [(x, -1.35 - 0.0 * x * x) for x in (-0.95, -0.5, 0, 0.5, 0.95)] + [(0.72, -1.95), (0, -2.25), (-0.72, -1.95)]
            v = [(x, on(x, z, 0.08), z) for x, z in P]
            m_ = [(0, on(0, -1.7, 0.10), -1.7)]
            nesne('agiz', v + m_, [((i + 1) % 8, i, 8) for i in range(8)], malzeme('agiz', '#8c2a2a', 0.5), kf)
            kure('dil', (0, on(0, -1.95) - 0.02, -2.0), (0.46, 0.14, 0.18), malzeme('dil', '#ff7f7a', 0.6), kf, seg=20, hal=12)
            boru('dudak', [(x, on(x, z, 0.10), z) for x, z in ((-1.05, -1.28), (-0.5, -1.38), (0, -1.40), (0.5, -1.38), (1.05, -1.28))], (0.07, 0.09, 0.09, 0.09, 0.07), KOYU(), kf, n=20, seg=10)
        else:
            q = 0.72 if poz == 'dusun' else 0.95
            kx = 0.25 if poz == 'dusun' else 0
            boru('agiz', [(kx + q * a_, on(kx + q * a_, -1.35 + q * b_, 0.04), -1.35 + q * b_) for a_, b_ in ((-1, 0), (-0.58, -0.36), (0, -0.50), (0.58, -0.36), (1, 0.12 if poz == 'dusun' else 0))], (0.09, 0.12, 0.13, 0.12, 0.09), KOYU(), kf, n=26, seg=10)
        # kollar
        K_ = {'bekle': (((-2.5, -0.2, -1.5), (-3.5, -0.9, -2.5), (-3.2, -1.7, -3.2)), ((2.5, -0.2, -1.5), (3.5, -0.9, -2.5), (3.2, -1.7, -3.2))),
              'sevin': (((-2.4, 0, -1.3), (-4.4, -0.7, -0.2), (-5.3, -1.1, 1.9)), ((2.4, 0, -1.3), (4.4, -0.7, -0.2), (5.3, -1.1, 1.9))),
              'dusun': (((-2.5, -0.2, -1.5), (-3.2, -1.7, -2.7), (-1.5, -3.0, -2.6)), ((2.5, -0.2, -1.5), (3.7, -2.3, -2.4), (2.2, -4.0, -0.35))),
              'uc': (((-2.3, -0.4, -1.5), (-2.9, -1.7, -2.6), (-2.3, -3.5, -2.9)), ((2.3, -0.4, -1.5), (2.9, -1.7, -2.6), (2.3, -3.5, -2.9)))}[poz]
        for P in K_:
            boru('kol', P, (0.52, 0.46, 0.44), KOYU(), g, n=16, seg=14)
            kure('el', P[-1], 0.80, malzeme('ele', '#7a4a20', 0.5, kaplama=0.3), g, seg=28, hal=18)
        # atkı: yakanın altında, ucu yanda
        boru('atki', [(2.55 * COS(math.radians(a)), 0.35 + 2.45 * S(math.radians(a)), -1.15 - 0.25 * S(math.radians(a)) * -1) for a in range(-180, 181, 20)], [0.62] * 19, MOR2(), g, n=60, seg=16, yassi=0.7)
        boru('atkiuc', [(1.5, -2.2, -1.3), (1.9, -2.9, -2.4), (2.3, -2.7, -3.9)], (0.5, 0.72, 0.62), MOR2(), g, n=14, seg=14, yassi=0.45)
        kure('dugum', (1.45, -2.35, -1.25), (0.78, 0.6, 0.72), MOR(), g, seg=24, hal=16)
        cekim('viz_' + poz, 190, 210, 95, 112, 2.6, 8)
    return 'viz_' + poz, f


def kanat():
    """Sağ kanat çifti (sol: aynası); dayanak: omuz. Hafif buz mavisi, damarlı."""
    m = malzeme('kan', '#dcefff', 0.3, kaplama=0.6, r2='#ffffff', eksen='x', aralik=(0, 8), isima=0.18)
    dm = malzeme('dam', '#a9cdf0', 0.5)
    for (l, w, a, z, y) in ((9.2, 3.1, -34, 0.6, 0.5), (6.3, 2.3, 12, -0.8, 0.9)):
        d = bos('k', C.KOK, (0, y, z), (0, a, 0))
        kure('kanat', (l / 2, 0, 0), (l / 2, 0.28, w), m, d, sekil=lambda x, y_, z_: (x, y_, z_ * (0.62 + 0.38 * x) * 1.02), seg=60, hal=34)
        boru('kenar', [(l / 2 + l / 2 * COS(t), 0, w * S(t) * (0.62 + 0.38 * COS(t)) * 1.02) for t in [PI2 * i / 40 for i in range(41)]], [0.13] * 41, dm, d, n=110, seg=8)
        for q in (-0.42, 0.0, 0.42):
            boru('damar', [(0.6, -0.26, 0), (l * 0.45, -0.32, q * w * 0.62), (l * 0.82, -0.26, q * w * 1.1)], (0.10, 0.08, 0.03), dm, d, n=14, seg=6)
    cekim('kanat', 116, 130, 10, 78, 2.4, 0)


# ================================================================ tarla
def tarla():
    """Lavanta sıraları ufka doğru daralır (düz bakışlı kamera, küçülme elle); üstte uzak tepeler ve serviler. Altı ve gök css'te."""
    G, Y, UF = 1600, 620, 150                        # UF: ufkun üstünde kalan boy (px)
    rnd = random.Random(8)
    H = (Y - UF) / 10
    # tepeler
    for i, (x, gx, gz, y, r1, r2) in enumerate(((-52, 40, 11.5, 90, '#a9b6e6', '#c6cdf2'), (18, 46, 13.5, 92, '#a9b6e6', '#c6cdf2'), (70, 34, 10, 90, '#a9b6e6', '#c6cdf2'), (-78, 38, 8.6, 84, '#a5c6b6', '#c5dcc4'), (-14, 40, 6.4, 83, '#a5c6b6', '#c5dcc4'), (50, 44, 8.0, 84, '#a5c6b6', '#c5dcc4'))):
        kure('tepe', (x, y, -0.6), (gx, 3, gz), malzeme('tp' + r1, r1, 0.95, r2=r2, aralik=(0, 12)), C.KOK, seg=90, hal=50)
    # serviler ve toplu ağaçlar
    for x, b in ((-66, 1.0), (-62.5, 1.25), (-59, 0.9), (-30, 0.75), (33, 0.8), (57, 1.15), (61, 0.9), (72, 1.2)):
        kure('servi', (x, 78, 3.2 * b), (1.15 * b, 1.1 * b, 4.6 * b), malzeme('servi', '#7ba98c', 0.9, r2='#a2c9a4', aralik=(-4, 4)), C.KOK, sekil=lambda x_, y_, z_: (x_ * (1 - 0.5 * z_), y_ * (1 - 0.5 * z_), z_), seg=24, hal=18)
    for x, b in ((-45, 1.0), (-41.5, 0.8), (14, 0.7), (44, 1.0), (47, 0.75)):
        kaynastir('agac', [(x, 78, 1.8 * b, 1.7 * b), (x - 1.3 * b, 78, 1.3 * b, 1.2 * b), (x + 1.3 * b, 78, 1.4 * b, 1.2 * b)], malzeme('agc', '#8fbf92', 0.9, r2='#b5d9ac', aralik=(0, 3.5)), C.KOK, aralik=0.16, yumusat=2)
    # zemin: açık yeşil, öne doğru daha açık
    kutu('zemin', (0, 70, -H / 2 - 0.2), (G / 10 * 1.2, 1, H + 1.0), malzeme('zem', '#d9e8b4', 0.95, r2='#c8dfa8', aralik=(-H / 2, H / 2)), C.KOK, pah=0.05)
    # lavanta sıraları: her öbek alçak yeşil gövde + dik başaklar; d = uzaklık, 1/d küçülme
    v0, f0 = kure_ag(8, 6)
    v, f, t = [], [], []

    def topak(x, y, z, rx, ry, rz, t0, t1):
        n = len(v)
        for p in v0:
            v.append((x + p[0] * rx, y + p[1] * ry, z + p[2] * rz))
            t.append(t0 + (t1 - t0) * (0.5 + 0.5 * p[2]))
        f.extend(tuple(q + n for q in c) for c in f0)
    d, satirlar = 1.0, []
    while d < 17:
        satirlar.append(d)
        d *= 1.045
    for d in reversed(satirlar):                      # uzaktan yakına
        z = -H * (1 / d - 1 / 17) / (1 - 1 / 17)
        k, y = 1 / d, 8 + d * 3.4
        son = int(86 / (15.5 * k)) + 1
        for s in range(-son - 1, son + 1):
            x = (s + 0.5) * 15.5 * k + rnd.uniform(-0.25, 0.25) * k
            if abs(x) > 87:
                continue
            topak(x, y, z + 1.1 * k, 4.3 * k, 2.2 * k, 2.3 * k, 0.0, 0.42)
            for j in range(9 if d < 3 else 5 if d < 7 else 3):
                u = rnd.uniform(-1, 1)
                topak(x + u * 4.0 * k, y - rnd.uniform(0.3, 1.8) * k, z + (3.6 - 1.7 * u * u + rnd.uniform(-0.9, 0.9)) * k, 0.72 * k, 0.6 * k, rnd.uniform(1.6, 2.3) * k, 0.55, 1.0)
    nesne('lav', v, f, malzeme('lav', '#bcd79f', 0.95, r2='#c9b8ee', nitelik='t', aralik=(0.30, 0.66)), C.KOK, nitelik={'t': t})
    cekim('tarla', G, Y, G / 2, UF, 1.0, 0)


def on_cim():
    """Öndeki yumuşak çim tepesi: çiçekler bunun üstünde açar."""
    G, Y = 1600, 300
    rnd = random.Random(5)
    ust = lambda x: 19.5 + 3.2 * COS(x / 80 * 1.25) + 0.6 * S(x * 0.11 + 1)
    P = [(-82, -8)] + [(x, ust(x)) for x in range(-82, 83, 2)] + [(82, -8)]
    levha('cim', P[::-1], 6, malzeme('cimo', '#a9d67c', 0.95, r2='#c9ea9a', aralik=(2, 24)), C.KOK, y=4, pah=1.6)
    m = [malzeme('ot%d' % i, r, 0.9) for i, r in enumerate(('#8cc264', '#9ad072', '#7fb75c'))]
    for i in range(64):
        x = rnd.uniform(-80, 80)
        ot(x, 1.0, ust(x) - rnd.uniform(0.6, 2.0), m[i % 3], boy=rnd.uniform(1.8, 3.0), n=6, rnd=rnd)
    for i in range(26):
        x, z = rnd.uniform(-80, 80), rnd.uniform(3, 15)
        ot(x, 0.4, z, m[i % 2], boy=rnd.uniform(1.4, 2.1), n=5, rnd=rnd)
    for i in range(34):                                                  # küçük papatyalar
        x, z = rnd.uniform(-79, 79), rnd.uniform(1.5, 17)
        r = rnd.uniform(0.62, 0.95)
        for j in range(7):
            q = PI2 * j / 7 + i
            kure('pap', (x + r * COS(q), 0.2, z + r * S(q)), (r * 0.52, 0.16, r * 0.52), malzeme('papa', '#ffffff', 0.7), C.KOK, seg=12, hal=8)
        kure('papo', (x, 0.0, z), (r * 0.5, 0.2, r * 0.5), malzeme('papo', '#ffc93a', 0.6), C.KOK, seg=12, hal=8)
    cekim('on', G, Y, G / 2, Y - 10, 1.0, 0)


isler = [kat_(10), kat_(5), cati_(10), cati_(5), ayak_(10), ayak_(5), ('kapak', kapak), bal('bal_a', '#ffa600', '#ffc72c'), bal('bal_b', '#e2540a', '#ff8c2e'), ('damla', damla)]
isler += [cicek_(i) for i in range(4)] + [('sap', sap), lavanta(0), lavanta(1), kavanoz(False), kavanoz(True), ('kapak_bez', kapak_bez)]
isler += [viz(p) for p in ('bekle', 'sevin', 'dusun', 'uc')] + [('kanat', kanat), ('tarla', tarla), ('on', on_cim)]
calistir(isler)
