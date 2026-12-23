"""Matematik Kafe çizimleri: aşçı Zıp, yedi müşteri, yiyecek içecek, oyuncak para, kafenin duvarı, tezgâhı ve süsleri (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/matematik-kafe.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Tezgâhın arkasından karşıya bakarız: müşteriler -y'ye (kameraya) dönüktür, z = 0 tezgâhın üst kenarıdır; altında kalanı tezgâh örter.
Para OYUNCAKTIR: rengi, resmi (palamut damgası) gerçek liraya benzemez; üstündeki sayıyı oyun yazar.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI2 = math.sin, math.cos, 2 * math.pi

SIYAH = lambda: malzeme('siyah', '#2a1a1c', 0.12, kaplama=0.8)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=0.9)
BEYAZ = lambda: malzeme('beyaz', '#fffaf2', 0.55, sss=0.08)
KREM = lambda: malzeme('krem', '#fff0d8', 0.6, sss=0.1)
ALLIK = lambda: malzeme('allik', '#ff9d92', 0.65, sss=0.15)
AGIZ = lambda: malzeme('agizic', '#8d2f2b', 0.5)
DIL = lambda: malzeme('dil', '#ff8f8f', 0.45)
TEAL = lambda: malzeme('teal', '#2fa39a', 0.45, kaplama=0.25)
TEAL2 = lambda: malzeme('teal2', '#1f7f7a', 0.5)
MERCAN = lambda: malzeme('mercan', '#f26b4e', 0.45, kaplama=0.25)
AHSAP = lambda: malzeme('ahsap', '#b9743f', 0.6, gurultu=0.07, gurultu_olcek=0.7)
AHSAP2 = lambda: malzeme('ahsap2', '#8f5529', 0.65, gurultu=0.08, gurultu_olcek=0.7)
ACIK = lambda: malzeme('acik', '#f3d3a4', 0.5, kaplama=0.2, gurultu=0.04, gurultu_olcek=0.6)
PORSELEN = lambda: malzeme('porselen', '#fffaf0', 0.22, kaplama=0.7)
ALTIN = lambda: malzeme('altin', '#ffb92e', 0.2, kaplama=0.8, r2='#ffe07a', aralik=(-1, 1), isima=0.08)
YESIL = lambda: malzeme('yesil', '#4fae45', 0.6, r2='#93d957', aralik=(0, 3), sss=0.06)


def daire(r, n=48, rz=None):
    return [(r * COS(PI2 * k / n), (rz or r) * S(PI2 * k / n)) for k in range(n)]


def halka(r, z, kalin, mal, eb=None, n=48, ry=None, seg=12, yer=(0, 0)):
    return boru('halka', [(yer[0] + r * COS(PI2 * i / n), yer[1] + (ry or r) * S(PI2 * i / n), z) for i in range(n + 1)], [kalin] * (n + 1), mal, eb or C.KOK, n=n * 2, seg=seg)


def dondur(ad, kesit, mal, eb=None, yer=(0, 0, 0), n=56, rot=(0, 0, 0), kabart=None):
    """[(yarıçap, z)] kesitini z ekseni çevresinde döndürür (bardak, kase, kavanoz)."""
    P = egri([(r, 0, z) for r, z in kesit], len(kesit) * 6)
    v, f = [], []
    for p in P:
        for j in range(n):
            a = PI2 * j / n
            r = max(0.0, p[0]) * (kabart(a, p[2]) if kabart else 1)
            v.append((r * COS(a), r * S(a), p[2]))
    for i in range(len(P) - 1):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    f += [tuple(range(n))[::-1], tuple((len(P) - 1) * n + j for j in range(n))]
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def yaprak(yer, boy, rot, mal, en=0.45, eb=None):
    d = bos('yd', eb or C.KOK, yer, rot)
    kure('yaprak', (boy / 2, 0, 0), (boy / 2, boy * en / 2, boy * 0.07), mal, d, sekil=lambda x, y, z: (x, y * (1 - 0.55 * x * x) * (1 if x < 0 else 1 - 0.35 * x), z + 0.7 * y * y), seg=20, hal=12)


# ================================================================ müşteriler
class Kafa:
    """Elips kafa; yüz parçaları yüzeyine oturur (yüz -y'ye bakar)."""

    def __init__(self, eb, z, a, b, c, mal, egik=(0, 0, 0), sekil=None, y=-0.15):
        self.g = bos('kafa', eb, (0, y, z), egik)
        self.a, self.b, self.c = a, b, c
        self.o = kure('kafak', (0, 0, 0), (a, b, c), mal, self.g, sekil=sekil, seg=96, hal=64)

    def y(self, x, z, dis=0.0):
        return -(self.b + dis) * math.sqrt(max(0.0, 1 - (x / self.a) ** 2 - (z / self.c) ** 2))

    def aci(self, x, z):
        n = Vector((x / self.a ** 2, self.y(x, z) / self.b ** 2, z / self.c ** 2)).normalized()
        return (-math.degrees(math.asin(n.z)), 0, math.degrees(math.atan2(n.x, -n.y)))

    def tak(self, ad, x, z, boy, mal, dis=0.0, don=0.0, sekil=None):
        r = self.aci(x, z)
        return kure(ad, (x, self.y(x, z, dis), z), boy, mal, self.g, rot=(r[0], don, r[2]), sekil=sekil, seg=48, hal=32)

    def gozler(self, x, z, r, duygu, isik=1.0):
        for s in (-1, 1):
            if duygu == 'mutlu':
                N = []
                for k in range(7):
                    u = k / 3 - 1
                    xx, zz = s * x + r * 1.05 * u, z - 0.1 + r * 0.95 * (1 - u * u)
                    N.append((xx, self.y(xx, zz, 0.10), zz))
                boru('gulgoz', N, (0.10, 0.15, 0.17, 0.18, 0.17, 0.15, 0.10), SIYAH(), self.g, n=26, seg=12)
                continue
            self.tak('goz', s * x, z, (r, 0.24, r * 1.34), SIYAH(), 0.02)
            bx, bz = (0.02, 0.62) if duygu == 'dusun' else (-0.28, 0.48)
            self.tak('isik', s * x + bx * r, z + bz * r, (r * 0.36, 0.09, r * 0.42), PARLAK(), 0.20)
            self.tak('isik2', s * x + 0.30 * r, z - 0.55 * r, (r * 0.17, 0.06, r * 0.19), PARLAK(), 0.22)

    def kaslar(self, x, z, mal, duygu, r=0.10, boy=0.42):
        for s in (-1, 1):
            k = (0.34 if s > 0 else 0.0) if duygu == 'dusun' else 0.16 if duygu == 'mutlu' else 0.0
            N = [(s * x + boy * u, 0, z + k + 0.16 * (1 - u * u) + (0.10 * u if duygu == 'dusun' else 0)) for u in (-1, -0.4, 0.4, 1)]
            boru('kas', [(q[0], self.y(q[0], q[2], 0.05), q[2]) for q in N], (r * 0.6, r, r, r * 0.6), mal, self.g, n=14, seg=10)

    def allik(self, x, z, r=0.42, mal=None):
        for s in (-1, 1):
            self.tak('allik', s * x, z, (r, 0.10, r * 0.66), mal or ALLIK(), -0.02)


def agiz(eb, x, y, z, duygu, r=0.5):
    """bekle: ince gülüş, mutlu: açık ağız, dusun: küçük yuvarlak."""
    if duygu == 'mutlu':
        kure('agiz', (x, y + 0.06, z - 0.22), (r * 0.92, 0.30, r * 0.95), AGIZ(), eb, sekil=lambda a, b, c: (a * (1 + 0.12 * c), b, min(c, 0.42)), seg=40, hal=30)
        kure('dil', (x, y - 0.10, z - 0.22 - r * 0.50), (r * 0.58, 0.20, r * 0.34), DIL(), eb, seg=24, hal=14)
    elif duygu == 'dusun':
        kure('agiz', (x + 0.22, y + 0.02, z - 0.20), (r * 0.30, 0.13, r * 0.34), AGIZ(), eb, seg=24, hal=16)
    else:
        for s in (-1, 1):
            boru('gulus', [(x, y - 0.02, z), (x + s * r * 0.42, y - 0.03, z - r * 0.50), (x + s * r * 0.92, y + 0.02, z - r * 0.40), (x + s * r * 1.32, y + 0.22, z + r * 0.12)], (0.07, 0.10, 0.10, 0.055), SIYAH(), eb, n=20, seg=10)


def kollar(g, duygu, kol, el, r=0.62, omuz=(1.75, -0.35, 3.0), pati=None):
    """Üç duruş: tezgâha dayanır, kollar havada, eli çenesinde."""
    P = {'bekle': ((-1.45, -2.35, 0.85), (1.45, -2.35, 0.85)), 'mutlu': ((-3.55, -1.0, 5.1), (3.55, -1.0, 5.1)), 'dusun': ((-1.35, -2.35, 0.85), (1.15, -3.0, 3.55))}[duygu]
    for s, e in zip((-1, 1), P):
        o, e = Vector((s * omuz[0], omuz[1], omuz[2])), Vector(e)
        d = (o + e) / 2 + (Vector((s * 0.75, 0.1, -0.35)) if duygu == 'mutlu' else Vector((s * 0.85, -0.2, -0.45)))
        boru('kol', [o, d, e], (r, r * 0.92, r * 0.80), kol, g, n=20, seg=24)
        kure('el', e + Vector((0, -0.08, 0.02)), (r * 1.02, r * 0.96, r * 0.92), el, g, seg=36, hal=24)
        if pati:
            pati(g, e, s)


def govde(g, mal, a=2.05, b=1.7, h=2.75, z=1.55):
    return kure('govde', (0, 0, z), (a, b, h), mal, g, sekil=lambda x, y, zz: (x * (1 - 0.16 * zz), y * (1 - 0.14 * zz), zz), seg=72, hal=48)


def govde_y(x, z, a=2.05, b=1.7, h=2.75, z0=1.55, dis=0.0):
    zz = (z - z0) / h
    k, m = 1 - 0.16 * zz, 1 - 0.14 * zz
    return -(b + dis) * m * math.sqrt(max(0.0, 1 - zz * zz - (x / (a * k)) ** 2))


def ustune(g, N, r, mal, dis=0.04, **k):
    """(x, z) çizgisini gövdenin önüne serer (askı, düğme sırası, yaka)."""
    return boru('serit', [(x, govde_y(x, z, dis=dis), z) for x, z in N], r, mal, g, n=30, seg=12, **k)


def burun(k, z, r, mal):
    k.tak('burun', 0, z, (r, r * 0.62, r * 0.72), mal, 0.42, sekil=lambda x, y, zz: (x * (1 + 0.25 * zz), y, zz))


def burunluk(k, z, mal, r=0.78, x=0.50, ileri=0.10):
    """Yanaklı burunluk; ağız yüksekliğini ve önünü verir."""
    for s in (-1, 1):
        kure('burunluk', (s * x, k.y(s * x, z) - ileri + 0.12, z), (r, 0.58, r * 0.72), mal, k.g, seg=48, hal=32)
    return k.y(x, z) - ileri + 0.12 - 0.56


def tavsan(g, d, e):
    KK, IC, GM = malzeme('tav', '#e6a898', 0.65, sss=0.12, r2='#f3c6b8', aralik=(-2, 2)), malzeme('tavic', '#f58f8f', 0.6, sss=0.2), malzeme('tavgm', '#ffc93c', 0.7)
    CN, CN2 = malzeme('canta', '#3f7fd0', 0.55), malzeme('canta2', '#2c5fa8', 0.55)
    kutu('canta', (0, 1.75, 2.35), (4.3, 1.7, 4.0), CN, eb=g, pah=0.7)
    govde(g, GM)
    for s in (-1, 1):
        ustune(g, [(s * 1.35, 3.75), (s * 1.28, 2.4), (s * 1.38, 0.9), (s * 1.6, -0.3)], (0.24, 0.26, 0.26, 0.24), CN2, dis=0.10, yassi=0.6)
    kollar(g, d, GM, KK)
    k = Kafa(g, 5.35, 2.62, 2.35, 2.22, KK, e)
    for s in (-1, 1):
        q = bos('kulak', k.g, (s * 1.05, 0.25, 1.72), (6 if d != 'dusun' else -4, s * (13 if d == 'bekle' else 22 if d == 'mutlu' else 9), 0))
        yap = lambda x, y, z: (x * (1 - 0.22 * z * z + 0.10 * z), y, z)
        kure('kulak', (0, 0, 1.75), (0.72, 0.42, 2.05), KK, q, sekil=yap, seg=48, hal=36)
        kure('kulic', (0, -0.26, 1.75), (0.42, 0.24, 1.55), IC, q, sekil=yap, seg=40, hal=30)
    y = burunluk(k, -0.86, BEYAZ())
    burun(k, -0.42, 0.34, malzeme('pburun', '#e8667a', 0.35, kaplama=0.5))
    agiz(k.g, 0, y, -0.80, d, 0.52)
    if d != 'dusun':
        for s in (-1, 1):
            kutu('dis', (s * 0.15, y + 0.02 if d == 'bekle' else y - 0.10, -1.08 if d == 'bekle' else -0.92), (0.28, 0.16, 0.36), BEYAZ(), eb=k.g, pah=0.06)
    k.gozler(1.10, 0.10, 0.46, d)
    k.allik(1.78, -0.72)
    kaynastir('percem', [(0, -1.0, 2.05, 0.42), (-0.35, -1.0, 2.0, 0.30), (0.35, -1.0, 2.0, 0.30), (0, -1.25, 1.85, 0.30)], KK, k.g, aralik=0.09, yumusat=3)


def rakun(g, d, e):
    KK, MS, AC = malzeme('rak', '#8e94ad', 0.7, sss=0.08, r2='#b3b9cd', aralik=(-2, 2)), malzeme('rakm', '#4a4c66', 0.65), malzeme('raka', '#f4f1ea', 0.65, sss=0.1)
    HD, HD2 = malzeme('kapus', '#f26b4e', 0.75), malzeme('kapus2', '#d24e34', 0.75)
    KY = [(1.0, 1.2, 0.2), (3.0, 1.5, 0.5), (4.15, 1.4, 2.1), (3.95, 1.3, 3.9), (3.3, 1.2, 4.9)]        # halkalı kuyruk
    boru('kuyruk', KY, (0.7, 1.0, 1.08, 0.92, 0.25), malzeme('rakk', '#8e94ad', 0.7, r2='#4a4c66', nitelik='serit', aralik=(0.45, 0.55)), g, n=70, seg=28)
    o = bpy.context.scene.collection.objects[-1]
    t = [v.value for v in o.data.attributes['t'].data]
    a = o.data.attributes.new('serit', 'FLOAT', 'POINT')
    a.data.foreach_set('value', [0.5 + 0.5 * S(u * 26) for u in t])
    govde(g, HD)
    ustune(g, [(-0.45, 3.4), (-0.42, 2.6), (-0.45, 1.9)], (0.09, 0.09, 0.12), BEYAZ(), dis=0.05)
    ustune(g, [(0.45, 3.4), (0.42, 2.6), (0.45, 1.9)], (0.09, 0.09, 0.12), BEYAZ(), dis=0.05)
    halka(1.75, 3.55, 0.48, HD2, g, ry=1.55)
    kollar(g, d, HD, MS)
    k = Kafa(g, 5.45, 2.78, 2.35, 2.15, KK, e, sekil=lambda x, y, z: (x * (1 + 0.10 * max(0, -z) * (1 - abs(z))), y, z))
    for s in (-1, 1):
        q = bos('kulak', k.g, (s * 1.75, 0.2, 1.50), (0, s * 34, 0))
        siv = lambda x, y, z: (x * (1 - 0.30 * z), y, z)
        kure('kulak', (0, 0, 0.45), (0.78, 0.42, 0.86), KK, q, sekil=siv)
        kure('kulic', (0, -0.24, 0.40), (0.48, 0.25, 0.58), AC, q, sekil=siv)
        k.tak('maske', s * 1.18, -0.02, (0.98, 0.22, 0.72), MS, -0.06, don=s * 20)
        k.tak('maske2', s * 1.22, 0.92, (0.84, 0.16, 0.24), AC, -0.03, don=s * (12 if d == 'dusun' and s < 0 else 4))
        k.tak('yanak', s * 1.95, -0.62, (0.60, 0.20, 0.42), AC, -0.06, don=s * 26)
    y = burunluk(k, -0.86, AC)
    k.tak('serit', 0, 0.55, (0.24, 0.12, 0.95), MS, -0.02)
    burun(k, -0.40, 0.40, SIYAH())
    agiz(k.g, 0, y, -0.82, d, 0.52)
    k.gozler(1.08, 0.04, 0.44, d)
    if d == 'mutlu':                                              # koyu maskede gülen göz açık renk
        for o in k.g.children:
            if o.name.startswith('gulgoz'):
                o.data.materials[0] = AC


def panda(g, d, e):
    BY, SY = malzeme('pnd', '#fffaf2', 0.65, sss=0.12), malzeme('pnds', '#3d3a4a', 0.65)
    TS, KL = malzeme('ptis', '#8ccf4d', 0.7), malzeme('kulaklik', '#f26b4e', 0.3, kaplama=0.6)
    govde(g, TS)
    halka(1.35, 3.72, 0.22, malzeme('ptis2', '#5fa531', 0.7), g, ry=1.2)
    for s in (-1, 1):                                             # göğüste küçük kalp
        kure('kalp', (s * 0.20, govde_y(0.2, 2.15) - 0.02, 2.20), (0.32, 0.12, 0.42), KL, g, rot=(0, s * 38, 0), seg=26, hal=16)
    kollar(g, d, SY, SY)
    k = Kafa(g, 5.45, 2.80, 2.38, 2.28, BY, e)
    for s in (-1, 1):
        kure('kulak', (s * 1.72, 0.25, 1.88), (0.88, 0.52, 0.86), SY, k.g)
        k.tak('gozluk', s * 1.12, -0.02, (0.80, 0.22, 0.98), SY, -0.07, don=-s * 24)
        kure('kulaklik', (s * 2.72, -0.15, -0.05), (0.52, 0.95, 1.02), KL, k.g)
        kure('kulaklik2', (s * 3.02, -0.15, -0.05), (0.42, 0.62, 0.68), PORSELEN(), k.g)
    boru('kbant', [(2.72 * COS(a), -0.1, 2.62 * S(a) - 0.05) for a in [math.pi * i / 12 for i in range(13)]], [0.26] * 13, KL, k.g, n=50, seg=16)
    y = burunluk(k, -0.90, BY, 0.70, 0.40, 0.02)
    burun(k, -0.48, 0.38, SIYAH())
    agiz(k.g, 0, y, -0.86, d, 0.48)
    k.gozler(1.02, 0.02, 0.42, d)
    if d == 'mutlu':
        for o in k.g.children:
            if o.name.startswith('gulgoz'):
                o.data.materials[0] = BY
    k.allik(1.80, -0.88, 0.40)


def baykus(g, d, e):
    KK, KK2, YZ = malzeme('bay', '#a5663c', 0.75, sss=0.05, r2='#c98a55', aralik=(-2, 2.5)), malzeme('bay2', '#7c4526', 0.75), malzeme('bayy', '#ffe7c4', 0.7, sss=0.1)
    GG, YL = malzeme('gaga', '#ffae2b', 0.35, kaplama=0.5), malzeme('yelek', '#3a5a9a', 0.7)
    kure('govde', (0, 0, 1.6), (2.25, 1.8, 2.9), KK, g, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y * (1 - 0.12 * z), z), seg=72, hal=48)
    for r_ in range(4):                                           # göğüs tüyleri
        for j in range(4 - r_ % 2):
            x = (j - (3 - r_ % 2) / 2) * 0.72
            kure('tuy', (x, -1.70 - 0.05 * r_ + 0.10 * abs(x), 3.0 - r_ * 0.75), (0.40, 0.20, 0.46), YZ, g, rot=(-10, 0, 0), seg=22, hal=14)
    for s in (-1, 1):                                             # papyon
        kure('papyon', (s * 0.62, -1.92, 3.55), (0.62, 0.26, 0.42), YL, g, sekil=lambda x, y, z, s=s: (x, y, z * (0.45 + 0.55 * (s * x + 1) / 2 + 0.25)), seg=28, hal=18)
    kure('papyon', (0, -2.05, 3.55), (0.24, 0.24, 0.26), malzeme('yelek2', '#27407a', 0.7), g)
    P = {'bekle': ((-2.35, -1.5, 0.9), (2.35, -1.5, 0.9)), 'mutlu': ((-3.9, -0.6, 5.0), (3.9, -0.6, 5.0)), 'dusun': ((-2.35, -1.5, 0.9), (1.05, -2.95, 3.6))}[d]
    for s, u in zip((-1, 1), P):
        o, u = Vector((s * 1.85, -0.2, 3.3)), Vector(u)
        boru('kanat', [o, (o + u) / 2 + Vector((s * 0.65, -0.1, -0.3 if d != 'mutlu' else -0.7)), u], (0.75, 1.05, 0.42), KK2, g, n=26, seg=28, yassi=0.62)
    k = Kafa(g, 5.45, 2.85, 2.30, 2.18, KK, e)
    for s in (-1, 1):
        k.tak('yuzdisk', s * 1.12, 0.02, (1.32, 0.26, 1.36), YZ, -0.10)
        boru('puskul', [(s * 1.35, -0.4, 1.62), (s * 1.95, -0.35, 2.35), (s * 2.55, -0.2, 2.75)], (0.72, 0.46, 0.05), KK2, k.g, n=18, seg=20)
        N = []
        for i in range(33):                                       # yuvarlak gözlük
            a = PI2 * i / 32
            xx, zz = s * 1.12 + 1.02 * COS(a), 0.05 + 1.02 * S(a)
            N.append((xx, k.y(s * 1.12, 0.05, 0.42) + 0.10 * abs(COS(a)) * (1 if s * COS(a) > 0 else 0) * 3, zz))
        boru('gozluk', N, [0.13] * 33, malzeme('cerceve', '#c23b2e', 0.3, kaplama=0.7), k.g, n=66, seg=12)
    boru('kopru', [(-0.2, k.y(1.12, 0.05, 0.42), 0.22), (0, k.y(1.12, 0.05, 0.50), 0.32), (0.2, k.y(1.12, 0.05, 0.42), 0.22)], [0.12] * 3, malzeme('cerceve', '#c23b2e', 0.3, kaplama=0.7), k.g, n=10, seg=10)
    k.gozler(1.10, 0.04, 0.50, d)
    kure('gaga', (0, k.y(0, -0.62) - 0.12, -0.62), (0.42, 0.58, 0.46), GG, k.g, sekil=lambda x, y, z: (x * (1 + 0.45 * z), y, z), seg=36, hal=24)
    if d == 'mutlu':
        kure('gagaalt', (0, k.y(0, -1.05) - 0.02, -1.12), (0.34, 0.44, 0.30), AGIZ(), k.g, seg=28, hal=18)
        kure('gagaalt2', (0, k.y(0, -1.05) - 0.10, -1.28), (0.32, 0.42, 0.20), GG, k.g, seg=28, hal=18)
    k.allik(1.95, -0.95, 0.40)


def kaplumbaga(g, d, e):
    KK, AC, KB, KB2 = malzeme('kap', '#79c25a', 0.55, sss=0.12, r2='#a5dd78', aralik=(-2, 2)), malzeme('kapac', '#f3e6a8', 0.6, sss=0.1), malzeme('kabuk', '#8a6a3a', 0.5, kaplama=0.3), malzeme('kabuk2', '#b9924f', 0.5, kaplama=0.3)
    HS, KR = malzeme('hasir', '#f2cf74', 0.85, gurultu=0.10, gurultu_olcek=3), malzeme('kurdele', '#f26b4e', 0.6)
    kure('kabuk', (0, 1.0, 2.0), (3.05, 1.9, 2.9), KB, g, seg=72, hal=48)
    halka(3.0, 0, 0.30, KB2, bos('kh', g, (0, 0.65, 2.0), (90, 0, 0)), ry=2.85)
    govde(g, AC, a=2.0, b=1.65)
    for z in (0.6, 1.7, 2.8):
        ustune(g, [(-1.5, z + 0.05), (-0.7, z - 0.08), (0.7, z - 0.08), (1.5, z + 0.05)], (0.04, 0.06, 0.06, 0.04), malzeme('kapc', '#d8c67c', 0.6), dis=0.0)
    kollar(g, d, KK, KK, 0.66)
    boru('boyun', [(0, 0, 3.2), (0, -0.1, 4.4)], (1.15, 1.2), KK, g, n=8, seg=28)
    halka(1.30, 3.75, 0.36, KR, g, ry=1.25)
    k = Kafa(g, 5.40, 2.55, 2.35, 2.05, KK, e, sekil=lambda x, y, z: (x * (1 + 0.08 * max(0, -z)), y, z))
    k.tak('cene', 0, -0.95, (1.55, 0.35, 0.72), AC, -0.12)
    y = k.y(0, -0.95) - 0.34
    for s in (-1, 1):
        k.tak('delik', s * 0.20, -0.32, (0.08, 0.07, 0.11), malzeme('kapd', '#4d8a37', 0.6), 0.0)
    if d == 'bekle':
        boru('gulus', [(-1.05, k.y(1.05, -0.62) - 0.22, -0.60), (-0.55, y + 0.05, -0.98), (0.55, y + 0.05, -0.98), (1.05, k.y(1.05, -0.62) - 0.22, -0.60)], (0.06, 0.10, 0.10, 0.06), SIYAH(), k.g, n=26, seg=10)
    else:
        agiz(k.g, 0, y, -0.72, d, 0.72)
    k.gozler(1.08, 0.12, 0.46, d)
    k.allik(1.72, -0.60)
    h = bos('sapka', k.g, (0.05, 0.1, 1.30), (-9, 5, 0))
    kure('kenar', (0, 0, 0), (3.25, 3.0, 0.32), HS, h, sekil=lambda x, y, z: (x, y, z - 1.1 * (x * x + y * y)), seg=72, hal=24)
    kure('tepe', (0, 0, 0.10), (1.75, 1.65, 1.55), HS, h, sekil=lambda x, y, z: (x * (1.05 - 0.14 * max(0, z)), y * (1.05 - 0.14 * max(0, z)), max(0, min(z, 0.88))), seg=60, hal=36)
    halka(1.80, 0.36, 0.24, KR, h, ry=1.70, seg=16)


def kedi(g, d, e):
    KK, CZ, AC = malzeme('ked', '#f3c777', 0.65, sss=0.12, r2='#fbdf9f', aralik=(-2, 2)), malzeme('kedc', '#c98a3c', 0.65), malzeme('keda', '#fff6e4', 0.65, sss=0.12)
    TR, TR2, BR = malzeme('triko', '#fffaf0', 0.75), malzeme('triko2', '#2f5f9e', 0.75), malzeme('bere', '#d8402f', 0.8)
    boru('kuyruk', [(0.9, 1.3, 0.3), (3.0, 1.5, 0.6), (3.7, 1.4, 2.4), (3.0, 1.3, 3.7), (3.6, 1.2, 4.6)], (0.40, 0.44, 0.44, 0.42, 0.34), KK, g, n=50, seg=20)
    govde(g, TR)
    for z in (-0.2, 0.65, 1.5, 2.35, 3.15):                       # çizgili denizci triko
        zz = (z - 1.55) / 2.75
        q = math.sqrt(1 - zz * zz)
        halka(2.05 * (1 - 0.16 * zz) * q + 0.02, z, 0.17, TR2, g, ry=1.7 * (1 - 0.14 * zz) * q + 0.02)
    kollar(g, d, TR, KK)
    k = Kafa(g, 5.40, 2.72, 2.35, 2.12, KK, e)
    for s in (-1, 1):
        q = bos('kulak', k.g, (s * 1.62, 0.1, 1.25), (0, s * 27, 0))
        siv = lambda x, y, z: (x * (1 - 0.62 * max(0, z)), y * (1 - 0.5 * max(0, z)), z)
        kure('kulak', (0, 0, 0.40), (1.02, 0.52, 1.35), KK, q, sekil=siv, seg=44, hal=30)
        kure('kulic', (0, -0.30, 0.34), (0.64, 0.28, 0.98), malzeme('kedic', '#f79a8e', 0.6, sss=0.2), q, sekil=siv, seg=40, hal=26)
        for j, zz in enumerate((-0.30, -0.72)):
            k.tak('cizgi', s * 2.22, zz, (0.52, 0.09, 0.13), CZ, 0.0, don=s * (6 + 16 * j))
        for j, zz in enumerate((-0.62, -0.95)):
            x0 = s * 1.15
            boru('biyik', [(x0, k.y(x0, zz) - 0.35, zz), (s * 2.2, k.y(1.9, zz) - 0.55, zz + 0.10 - 0.18 * j), (s * 3.15, k.y(2.2, zz) - 0.30, zz + 0.22 - 0.42 * j)], (0.045, 0.045, 0.02), AC, k.g, n=12, seg=8)
    y = burunluk(k, -0.88, AC)
    burun(k, -0.46, 0.30, malzeme('pburun', '#e8667a', 0.35, kaplama=0.5))
    agiz(k.g, 0, y, -0.82, d, 0.55)
    k.gozler(1.10, 0.06, 0.46, d)
    k.allik(1.72, -0.55, 0.36)
    b = bos('bere', k.g, (-0.45, 0.05, 1.62), (-6, -13, 0))
    kure('bere', (0, 0, 0.42), (2.15, 2.0, 0.72), BR, b, sekil=lambda x, y, z: (x, y, z * (1 if z > 0 else 0.6)), seg=60, hal=36)
    halka(1.45, 0.02, 0.24, malzeme('bere2', '#a82c20', 0.8), b, ry=1.35)
    boru('sap', [(0, 0, 1.05), (0.05, 0, 1.35), (0.22, 0, 1.55)], (0.15, 0.12, 0.11), malzeme('bere2', '#a82c20', 0.8), b, n=8, seg=12)


def penguen(g, d, e):
    KK, BY, GG = malzeme('pen', '#3b5f96', 0.6, sss=0.08, r2='#5a82bd', aralik=(-2, 2)), malzeme('penb', '#fffaf2', 0.65, sss=0.12), malzeme('gaga', '#ffae2b', 0.35, kaplama=0.5)
    A1, A2 = malzeme('atki1', '#e4472e', 0.8), malzeme('atki2', '#fff3dc', 0.8)
    kure('govde', (0, 0, 1.6), (2.25, 1.8, 2.9), KK, g, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y * (1 - 0.12 * z), z), seg=72, hal=48)
    kure('gobek', (0, -0.42, 1.2), (1.72, 1.55, 2.6), BY, g, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y * (1 - 0.12 * z), z), seg=72, hal=48)
    P = {'bekle': ((-2.45, -1.6, 0.8), (2.45, -1.6, 0.8)), 'mutlu': ((-3.9, -0.6, 4.9), (3.9, -0.6, 4.9)), 'dusun': ((-2.45, -1.6, 0.8), (1.10, -2.95, 3.5))}[d]
    for s, u in zip((-1, 1), P):
        o, u = Vector((s * 1.85, -0.2, 3.2)), Vector(u)
        boru('kanat', [o, (o + u) / 2 + Vector((s * 0.6, -0.1, -0.3 if d != 'mutlu' else -0.6)), u], (0.65, 0.85, 0.40), KK, g, n=26, seg=28, yassi=0.60)
    k = Kafa(g, 5.40, 2.70, 2.35, 2.25, KK, e)
    for s in (-1, 1):
        k.tak('yuz', s * 0.98, 0.10, (1.22, 0.26, 1.18), BY, -0.10, don=-s * 12)
    k.tak('yuz2', 0, -0.95, (1.75, 0.30, 0.90), BY, -0.12)
    k.gozler(1.05, 0.10, 0.46, d)
    kure('gaga', (0, k.y(0, -0.50) - 0.22, -0.48), (0.56, 0.72, 0.30), GG, k.g, seg=40, hal=26)
    if d == 'mutlu':
        kure('agizi', (0, k.y(0, -0.8) + 0.02, -0.82), (0.44, 0.42, 0.34), AGIZ(), k.g, seg=30, hal=20)
        kure('gaga2', (0, k.y(0, -0.8) - 0.05, -1.04), (0.42, 0.50, 0.18), GG, k.g, seg=36, hal=20)
    else:
        kure('gaga2', (0, k.y(0, -0.7) - 0.02, -0.74), (0.42, 0.50, 0.17), malzeme('gagak', '#e8901a', 0.4), k.g, seg=36, hal=20)
    k.allik(1.60, -0.78, 0.42)
    for j, (dx, dz) in enumerate(((-0.25, 0), (0.05, 0.18), (0.32, 0.02))):
        boru('tel', [(dx * 0.5, 0, 2.1), (dx, -0.05, 2.65 + dz), (dx * 2.1, -0.1, 3.0 + dz)], (0.22, 0.17, 0.04), KK, k.g, n=12, seg=14)
    n = 14                                                        # çizgili atkı
    for i in range(n):
        a0, a1 = PI2 * i / n, PI2 * (i + 1) / n
        boru('atki', [(1.62 * COS(a0 + (a1 - a0) * t), 1.50 * S(a0 + (a1 - a0) * t), 3.62 - 0.12 * S(a0 + (a1 - a0) * t)) for t in (0, 0.5, 1)], (0.52, 0.52, 0.52), A1 if i % 2 else A2, g, n=8, seg=18)
    for j in range(4):
        kutu('atkiuc', (-0.95 - 0.06 * j, -2.02 + 0.03 * j, 3.0 - 0.52 * j), (0.95, 0.42, 0.54), A2 if j % 2 else A1, eb=g, pah=0.13, rot=(8, -6, 0))


TUR = dict(tavsan=tavsan, rakun=rakun, panda=panda, baykus=baykus, kaplumbaga=kaplumbaga, kedi=kedi, penguen=penguen)


def musteri(tur, duygu):
    def f():
        g = bos('g', C.KOK, (0, 0, 0.35 if duygu == 'mutlu' else 0.0), (0, 0, 0))
        TUR[tur](g, duygu, {'bekle': (3, 3, 0), 'mutlu': (-7, 0, 0), 'dusun': (-5, 11, 8)}[duygu])
        cekim(f'{tur}_{duygu}', 116, 136, 58, 110, 3, 8)
    return f'{tur}_{duygu}', f


# ================================================================ aşçı Zıp
def onluk(gov):
    """Gövdenin önünü saran turkuaz önlük, cebi ve beli."""
    def yuz(y, z):
        en = -9
        for cx, cz, rx, ry, rz in ((0, 1.36, 0.98, 0.90, 1.10), (0.235, 1.27, 0.84, 0.70, 0.90)):
            q = (z - cz) / rz
            if abs(q) < 1:
                k = 1 - 0.16 * q
                t = 1 - q * q - (y / (ry * k)) ** 2
                if t > 0:
                    en = max(en, cx + rx * k * math.sqrt(t))
        return en if en > -9 else 0.05
    m, n, v, f = 30, 26, [], []
    for i in range(m + 1):
        z = 2.02 - 1.80 * i / m
        w = egri([0.40, 0.46, 0.60, 0.86, 0.90, 0.92, 0.94], 61)[round(60 * i / m)]
        for j in range(n + 1):
            y = w * (2 * j / n - 1)
            x = yuz(y, max(z, 0.92)) + 0.07 + (0.34 * (0.92 - z) if z < 0.92 else 0) + 0.04 * COS(y * 14) * max(0, 0.9 - z)
            v.append((x, y, z))
    for i in range(m):
        for j in range(n):
            f.append((i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j))
    o = nesne('onluk', v, f, TEAL(), gov)
    t = o.modifiers.new('k', 'SOLIDIFY')
    t.thickness, t.offset = 0.07, 1
    boru('etek', [(yuz(0.93 * u, 0.92) + 0.35 + 0.04 * COS(0.93 * u * 14) * 0.68, 0.93 * u, 0.25) for u in [q / 8 - 1 for q in range(17)]], [0.055] * 17, BEYAZ(), gov, n=50, seg=10)
    boru('bel', [(yuz(0.86 * u, 1.36) + 0.10, 0.86 * u, 1.36) for u in [q / 8 - 1 for q in range(17)]], [0.075] * 17, TEAL2(), gov, n=50, seg=10)
    boru('yaka', [(yuz(0.40 * u, 2.0) + 0.09, 0.40 * u, 2.0) for u in (-1, -0.5, 0, 0.5, 1)], [0.055] * 5, BEYAZ(), gov, n=20, seg=10)
    c = [(-0.32, 1.10), (0.32, 1.10), (0.29, 0.76), (0.14, 0.66), (-0.14, 0.66), (-0.29, 0.76)]
    boru('cep', [(yuz(y, max(z, 0.92)) + 0.13 + (0.34 * (0.92 - z) if z < 0.92 else 0), y, z) for y, z in c + c[:1]], [0.045] * 7, BEYAZ(), gov, n=50, seg=8)


def kulah(bas):
    """Beyaz aşçı külahı; kulaklar iki yanından çıkar."""
    B, B2 = malzeme('kulah', '#fffdf8', 0.7, sss=0.12), malzeme('kulah2', '#f1e6d6', 0.75)
    b = bos('kulah', bas, (0.10, 0, 1.92), (0, 7, 0))
    dondur('serit', [(0.80, 0.0), (0.82, 0.12), (0.82, 0.62), (0.80, 0.72)], B2, b)
    T = [(0, 0, 1.12, 0.80)] + [(0.66 * COS(PI2 * i / 7), 0.66 * S(PI2 * i / 7), 1.02, 0.52) for i in range(7)] + [(0.05, 0, 1.45, 0.62)]
    kaynastir('kabarik', T, B, b, aralik=0.07, yumusat=5)


def zip_asci(ad, poz, donuk=-52):
    def f():
        kok = sincap('zip', poz, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith(('percem', 'bacak')):               # bacak: önlüğün altından taşıyordu
                o.hide_render = True
            if o.name.split('.')[0] == 'kulak':
                o.location.y *= 1.38
                o.location.z -= 0.22
                o.rotation_euler.x *= 2.0
        onluk(A_['govde'])
        kulah(A_['bas'])
        cekim(ad, 88, 88, 50, 78, 5, 8)
    return ad, f


def ziplar():
    P = K.kareler()
    return [zip_asci('zip_dur_0', dict(P['dur_0'], el_l=(0.62, 1.0, 1.20), el_r=(0.80, 0.85, 1.30))),
            zip_asci('zip_dur_1', dict(P['dur_2'], goz='acik', el_l=(0.62, 1.0, 1.26), el_r=(0.80, 0.85, 1.36))),
            zip_asci('zip_uzat_0', K.poz(egil=6, bas=(0, 2, 0), el_l=(1.25, 0.85, 1.55), el_r=(1.45, 0.60, 1.75), kuyruk=0.2, kulak=-6, agiz='acik')),
            zip_asci('zip_uzat_1', K.poz(egil=11, bas=(0, 0, 0), ezil=1.04, el_l=(1.62, 0.55, 1.95), el_r=(1.75, 0.45, 2.10), kuyruk=-0.3, kulak=-14, goz='mutlu', agiz='acik')),
            zip_asci('zip_sevinc_0', P['sevinc_0']), zip_asci('zip_sevinc_1', P['sevinc_1']), zip_asci('zip_sevinc_2', P['sevinc_2']),
            zip_asci('zip_dusun', K.poz(egil=2, bas=(9, 7, 0), el_l=(1.32, 0.22, 2.30), el_r=(0.80, 0.70, 1.20), kuyruk=-0.4, kulak=10, goz='acik', agiz='gulus'))]


# ================================================================ yiyecek içecek (dayanak: altının ortası)
def cam(ad, r, alfa):
    m = malzeme(ad, r, 0.06, kaplama=0.9)
    m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alfa
    return m


def cok_ornek(f, n=220):
    """Saydam camda saydamlık kanalı gürültüden arındırılmaz: küçük parçalarda örnek sayısını artır."""
    def g():
        c = bpy.context.scene.cycles
        eski, c.samples = c.samples, max(c.samples, n)
        f()
        c.samples = eski
    return g


def urun(ad, ciz, egim=22, boy=52):
    def f():
        ciz()
        cekim(ad, boy, boy, boy / 2, boy - 7, 5, egim)
    return ad, cok_ornek(f) if ad in ('cay', 'limonata', 'portakal') else f


def simit():
    g = bos('g', C.KOK, (0, 0, 2.05), (28, 0, 0))
    M = malzeme('simit', '#99470f', 0.45, kaplama=0.3, r2='#d97f28', eksen='y', aralik=(0.5, -0.8))
    R, r = 1.66, 0.58
    boru('halka', [(R * COS(PI2 * i / 40), 0, R * S(PI2 * i / 40)) for i in range(41)], [r] * 41, M, g, n=160, seg=36, kabart=lambda t, a: 1 + 0.13 * COS(2 * a + PI2 * 9 * t))
    rnd = random.Random(4)
    SU = malzeme('susam', '#ffe6b0', 0.5)
    for _ in range(170):
        a, b = rnd.uniform(0, PI2), rnd.uniform(-1.3, 1.3)
        q = R + (r * 1.07) * S(b) * 1.0
        kure('susam', (q * COS(a), -(r * 1.06) * COS(b), q * S(a)), (0.13, 0.06, 0.075), SU, g, rot=(0, rnd.uniform(0, 180), 0), seg=10, hal=8)


def bardak(kesit, ic, camr='#e9f7ff', alfa=0.30, seviye=0.86):
    """İçeceği dolu bardak: içindeki sıvı + ince cam kenar + yandan parlama."""
    (r0, z0), (r1, z1) = kesit[-2:]
    rs, zs = r0 + (r1 - r0) * seviye, z0 + (z1 - z0) * seviye
    dondur('sivi', kesit[:-1] + [(rs, zs), (rs * 0.6, zs + 0.02)], ic)
    n = 48
    v = [(r * COS(PI2 * j / n), r * S(PI2 * j / n), z) for r, z in ((rs, zs), (r1, z1)) for j in range(n)]
    nesne('cam', v, [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)], cam('cam' + camr, camr, alfa), C.KOK)
    halka(r1, z1, 0.085, malzeme('camkenar', '#ffffff', 0.15, isima=0.25), n=40)
    dondur('dip', [(0.1, kesit[0][1] - 0.12), (kesit[1][0] * 0.98, kesit[0][1] - 0.12), (kesit[1][0] * 1.02, kesit[1][1] + 0.10), (0.1, kesit[1][1] + 0.10)], malzeme('camdip', '#e6f3fa', 0.12, kaplama=0.8))


def pipet(x0, x1, z0, z1, m1, y=-0.2, r=0.15):
    n = 9
    for i in range(n):
        a, b = i / n, (i + 1) / n
        boru('pipet', [(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t) for t in (a, (a + b) / 2, b)], [r] * 3, m1 if i % 2 else BEYAZ(), C.KOK, n=4, seg=14)


def dilim(yer, r, kab, ic, rot=(0, 0, 0), yarim=False):
    """Turunçgil dilimi: kabuk, beyaz zar, dilimler."""
    d = bos('dil', C.KOK, yer, rot)
    AK = malzeme('zar', '#fff6d8', 0.6)
    Y = [(q * COS(a), q * S(a)) for q, a in [(1, math.pi * i / 24) for i in range(25)]] if yarim else [(COS(PI2 * i / 40), S(PI2 * i / 40)) for i in range(40)]
    levha('kab', [(x * r, z * r) for x, z in Y], 0.34, kab, d, pah=0.10)
    levha('zar', [(x * r * 0.88, z * r * 0.88 + (0.06 * r if yarim else 0)) for x, z in Y], 0.40, AK, d, pah=0.05)
    n = 4 if yarim else 8
    for k in range(n):
        a0, a1 = (math.pi if yarim else PI2) * (k + 0.10) / n, (math.pi if yarim else PI2) * (k + 0.90) / n
        P = [(0.10 * r * COS((a0 + a1) / 2), 0.10 * r * S((a0 + a1) / 2) + (0.08 * r if yarim else 0))] + [(0.80 * r * COS(a0 + (a1 - a0) * j / 6), 0.80 * r * S(a0 + (a1 - a0) * j / 6) + (0.08 * r if yarim else 0)) for j in range(7)]
        levha('d', P, 0.46, ic, d, pah=0.05)
    return d


def cay():
    dondur('tabak', [(0.2, 0.0), (1.3, 0.04), (2.05, 0.30), (2.12, 0.42), (1.9, 0.38), (1.2, 0.20), (0.2, 0.18)], PORSELEN())
    halka(1.98, 0.42, 0.075, MERCAN())
    bardak([(0.10, 0.22), (0.78, 0.26), (1.02, 0.75), (0.98, 1.25), (0.72, 2.0), (0.80, 2.6), (1.10, 3.45)], malzeme('cay', '#8f1f06', 0.15, kaplama=0.6, r2='#e2551a', aralik=(0.3, 2.9), isima=0.16), alfa=0.30, seviye=0.45)
    kure('p', (-0.62, -0.62, 0.95), (0.10, 0.06, 0.34), PARLAK(), C.KOK, seg=16, hal=10)
    for x, y, a in ((1.52, -0.75, 20), (1.25, -1.25, -14)):
        kutu('seker', (x, y, 0.62), (0.50, 0.50, 0.46), malzeme('seker', '#ffffff', 0.7, isima=0.12), pah=0.08, rot=(0, 0, a))
    boru('kasik', [(-1.75, -0.95, 0.55), (-0.9, -1.45, 0.52), (0.3, -1.62, 0.50)], (0.09, 0.08, 0.10), malzeme('metal', '#d7dde6', 0.2, metal=0.6, kaplama=0.5), C.KOK, n=14, seg=10)
    kure('kasikb', (0.62, -1.64, 0.50), (0.42, 0.26, 0.12), malzeme('metal', '#d7dde6', 0.2, metal=0.6, kaplama=0.5), C.KOK, seg=20, hal=12)


def ekmek_cevre(w, h):
    P = []
    for x, z in ((-w, -h), (w, -h), (w, h * 0.35), (w * 1.12, h * 0.70), (w * 0.75, h * 1.05), (0, h * 1.12), (-w * 0.75, h * 1.05), (-w * 1.12, h * 0.70), (-w, h * 0.35)):
        P.append((x, 0, z))
    Q = egri(P + P[:1], 60)
    return [(q[0], q[2]) for q in Q[:-1]]


def tost():
    g = bos('g', C.KOK, (0, 0, 2.05), (-58, 0, 0))
    e = bos('e', g, (0, 0, 0), (0, 14, 0))
    EK, KB, PY, IZ = malzeme('ekm', '#e9a850', 0.7, r2='#f4c67a', aralik=(-1.6, 1.6)), malzeme('kab', '#b8691f', 0.6), malzeme('peynir', '#ffd23c', 0.35, kaplama=0.4), malzeme('izgara', '#8a4a18', 0.7)
    D = ekmek_cevre(1.62, 1.45)
    levha('alt', [(x, z) for x, z in D], 0.52, KB, e, y=0.62, pah=0.16)
    levha('py', [(x * 1.10 + 0.06 * S(9 * z), z * 1.10 + 0.07 * COS(8 * x)) for x, z in D], 0.30, PY, e, y=0.24, pah=0.12)
    levha('jambon', [(x * 1.03, z * 1.03 - 0.05) for x, z in D], 0.20, malzeme('jambon', '#f08a7a', 0.5), e, y=0.02, pah=0.08)
    levha('kabuk', D, 0.50, KB, e, y=-0.30, pah=0.18)
    levha('ust', [(x * 0.88, z * 0.88) for x, z in D], 0.52, EK, e, y=-0.34, pah=0.14)
    for k in range(4):
        t = -1.05 + 0.70 * k
        u = 1.32 if k in (1, 2) else 0.95
        boru('iz', [(-u * 0.72 + t * 0.62, -0.60, -u * 0.72 - t * 0.62), (u * 0.72 + t * 0.62, -0.60, u * 0.72 - t * 0.62)], (0.12, 0.12), IZ, e, n=6, seg=10, yassi=0.35)
    for x, b in ((-0.85, 0.30), (0.75, 0.50)):          # eriyen kaşar
        boru('dam', [(x, 0.12, -1.35), (x, 0.05, -1.60 - b * 0.4), (x, 0.05, -1.62 - b)], (0.52, 0.34, 0.24), PY, e, n=14, seg=16)


def ayran():
    MV, BA = malzeme('mavi', '#3f8fd8', 0.3, kaplama=0.5, r2='#66aeec', aralik=(0, 3)), malzeme('ayran', '#ffffff', 0.5, sss=0.15)
    dondur('bardak', [(0.2, 0.05), (1.10, 0.08), (1.20, 0.5), (1.42, 2.5), (1.48, 3.05)], MV)
    R = lambda z: 1.20 + 0.22 * (z - 0.5) / 2.0
    n, v = 120, []
    for q in range(2):                                            # beyaz dalga kuşağı
        for i in range(n):
            a, z = PI2 * i / n, (1.05, 1.95)[q] + 0.16 * S(7 * PI2 * i / n)
            v.append(((R(z) + 0.035) * COS(a), (R(z) + 0.035) * S(a), z))
    nesne('kusak', v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], BA, C.KOK)
    halka(1.48, 3.05, 0.13, BA)
    kaynastir('kopuk', [(0.88 * COS(PI2 * i / 9), 0.88 * S(PI2 * i / 9), 3.15, 0.56) for i in range(9)] + [(0, 0, 3.45, 0.80), (-0.25, -0.35, 3.62, 0.50), (0.35, 0.1, 3.55, 0.5)], malzeme('kopuk', '#ffffff', 0.85, sss=0.2), aralik=0.08, yumusat=2)
    rnd = random.Random(2)
    for _ in range(10):
        a, q = rnd.uniform(math.pi, PI2), rnd.uniform(0.5, 1.15)
        kure('b', (q * COS(a), q * S(a), 3.72 - 0.30 * q * q), rnd.uniform(0.10, 0.19), BA, C.KOK, seg=14, hal=10)
    for a in (-35, 35, 160):
        yaprak((0.10, -0.55, 3.98), 1.15, (0, -26, a), YESIL(), 0.66)


def kurabiye():
    g = bos('g', C.KOK, (0, 0, 2.05), (-26, 0, 0))
    M = malzeme('kurab', '#d98f3e', 0.75, r2='#f2bd6e', eksen='y', aralik=(0.4, -0.6), gurultu=0.05, gurultu_olcek=2)
    rnd = random.Random(3)
    F = [rnd.uniform(0, 6) for _ in range(4)]
    kure('k', (0, 0, 0), (2.0, 0.62, 1.95), M, g, sekil=lambda x, y, z: (x * (1 + 0.03 * S(5 * math.atan2(z, x) + F[0]) + 0.02 * S(9 * math.atan2(z, x) + F[1])), y * (1 + 0.10 * S(4 * x + F[2]) * COS(5 * z + F[3])), z * (1 + 0.03 * S(5 * math.atan2(z, x) + F[0]))), seg=90, hal=60)
    CK = malzeme('cikolata', '#5a2c17', 0.25, kaplama=0.7)
    for i, (x, z, r) in enumerate(((-0.75, 0.80, 0.36), (0.55, 1.05, 0.32), (1.12, 0.05, 0.34), (-1.20, -0.35, 0.30), (0.10, 0.05, 0.40), (-0.35, -1.02, 0.34), (0.80, -1.00, 0.33), (-0.10, 1.45, 0.20), (1.30, 0.85, 0.2), (-1.35, 0.55, 0.2))):
        kure('c', (x, -0.60 * math.sqrt(max(0, 1 - (x * x + z * z) / 4)) - 0.04, z), (r, 0.24, r * 0.88), CK, g, rot=(0, i * 40, 0), sekil=lambda a, b, c: (a * (1 + 0.18 * abs(c)), b, c), seg=24, hal=16)


def limonata():
    bardak([(0.2, 0.05), (1.10, 0.08), (1.18, 0.6), (1.28, 2.4), (1.32, 3.35)], malzeme('limon', '#f7b500', 0.18, kaplama=0.5, r2='#ffe24a', aralik=(0.2, 3.2), isima=0.10), alfa=0.30, seviye=0.70)
    pipet(-0.15, -0.85, 1.6, 4.75, MERCAN())
    dilim((0.98, -0.45, 3.35), 0.98, malzeme('limkab', '#ffd21f', 0.4, kaplama=0.4), malzeme('limic', '#ffe95c', 0.3, kaplama=0.5), (0, -12, 14))
    for a in (-30, 60, 150):
        yaprak((-0.15, -0.55, 3.12), 0.80, (0, -30, a), YESIL(), 0.6)
    kure('p', (-0.85, -0.92, 1.7), (0.10, 0.06, 0.75), PARLAK(), C.KOK, rot=(0, 3, 0), seg=16, hal=10)


def sandvic():
    g = bos('g', C.KOK, (0, 0.2, 0.30), (0, 0, -34))
    EK, KB = malzeme('beyek', '#fff0cf', 0.75, sss=0.05), malzeme('kabs', '#c98238', 0.6)
    U = lambda o, d=0.0: [(-1.95 * o, 0 - d), (1.95 * o, 0 - d), (1.75 * o, 0.45), (0.22, 3.05 * o), (-0.22, 3.05 * o), (-1.75 * o, 0.45)]
    def dilim_(y):
        levha('kab', U(1.0), 0.62, KB, g, y=y, pah=0.10)
        levha('ek', [(x * 0.93, z * 0.93 + 0.09) for x, z in U(1.0)], 0.66, EK, g, y=y, pah=0.10)
    dilim_(1.15)
    dilim_(-0.95)
    MR = malzeme('marul', '#5fbf3c', 0.55, r2='#a8e35e', aralik=(0, 3), sss=0.08)
    P = [(x * 1.06 + 0.0, z * 1.05) for x, z in U(1.0)]
    Q = []
    for (xa, za), (xb, zb) in zip(P, P[1:] + P[:1]):
        k = max(1, round(math.hypot(xb - xa, zb - za) / 0.18))
        Q += [(xa + (xb - xa) * i / k, za + (zb - za) * i / k) for i in range(k)]
    levha('marul', [(x * (1 + 0.035 * S(i * 1.3)), z * (1 + 0.03 * S(i * 1.3)) + 0.02) for i, (x, z) in enumerate(Q)], 0.30, MR, g, y=0.62, pah=0.10)
    levha('domates', [(x * 1.0, z) for x, z in U(1.0)], 0.42, malzeme('dom', '#ea3b2a', 0.25, kaplama=0.6), g, y=0.20, pah=0.10)
    levha('peynir', [(x * 1.04, z * 1.02) for x, z in U(1.0)], 0.26, malzeme('peynir', '#ffd23c', 0.35, kaplama=0.4), g, y=-0.20, pah=0.06)
    levha('marul2', [(x * (1 + 0.035 * S(i * 1.5)), z * (1 + 0.03 * S(i * 1.5)) + 0.02) for i, (x, z) in enumerate(Q)], 0.26, MR, g, y=-0.52, pah=0.10)


def pogaca():
    M = malzeme('pog', '#c76f1e', 0.28, kaplama=0.6, r2='#f7bf5e', aralik=(-0.6, 1.5))
    dondur('kagit', [(0.2, 0.0), (1.95, 0.02), (2.25, 0.35), (2.30, 0.42), (1.9, 0.25), (0.2, 0.2)], BEYAZ(), kabart=lambda a, z: 1 + 0.03 * COS(26 * a) * min(1, z * 3))
    kure('p', (0, 0, 1.35), (2.0, 1.75, 1.60), M, C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.72) * (1 if z > 0 else 0.8) - 0.10 * math.exp(-18 * (y + 0.35 - 0.25 * x * x) ** 2) * (z > 0)), seg=90, hal=60)
    rnd = random.Random(8)
    CO = malzeme('corek', '#2d2422', 0.5)
    for _ in range(26):
        a, q = rnd.uniform(0, PI2), math.sqrt(rnd.uniform(0, 0.42))
        x, y = q * COS(a), q * S(a) - 0.22
        kure('c', (2.0 * x, 1.75 * y, 1.35 + 1.60 * math.sqrt(max(0, 1 - x * x - y * y)) + 0.0), (0.10, 0.065, 0.055), CO, C.KOK, rot=(0, 0, rnd.uniform(0, 180)), seg=10, hal=8)


def pizza():
    g = bos('g', C.KOK, (0, 0, 2.2), (-30, 0, 0))
    e = bos('e', g, (0, 0, 0), (0, -12, 0))
    HM, PY, SC = malzeme('hamur', '#d98d3c', 0.65, r2='#f3bd6c', aralik=(-0.5, 0.6)), malzeme('kasar', '#ffcf45', 0.35, kaplama=0.35, r2='#ffe27c', aralik=(-2, 2)), malzeme('sucuk', '#d23c2a', 0.4, kaplama=0.4)
    levha('taban', [(0.0, -2.35), (0.25, -2.25), (1.85, 1.25), (1.6, 1.6), (-1.6, 1.6), (-1.85, 1.25), (-0.25, -2.25)], 0.42, HM, e, y=0.16, pah=0.12)
    P = [(0.0, -2.05), (0.28, -1.85), (0.55, -1.40), (0.80, -0.62), (1.15, -0.10), (1.38, 0.62), (1.62, 1.35), (-1.62, 1.35), (-1.42, 0.60), (-1.10, 0.05), (-0.95, -0.50), (-0.50, -1.25), (-0.28, -1.85)]
    levha('kasar', P, 0.36, PY, e, y=-0.06, pah=0.12)
    boru('kenar', [(-1.95, -0.05, 1.42), (-1.1, -0.12, 1.78), (0, -0.14, 1.90), (1.1, -0.12, 1.78), (1.95, -0.05, 1.42)], (0.36, 0.46, 0.48, 0.46, 0.36), HM, e, n=40, seg=20, kabart=lambda t, a: 1 + 0.05 * S(t * 30))
    for x, z, r in ((-0.68, 0.78, 0.50), (0.66, 0.42, 0.50), (-0.05, -0.62, 0.42)):
        kure('s', (x, -0.24, z), (r, 0.14, r), SC, e, seg=32, hal=16)
        kure('s2', (x, -0.30, z), (r * 0.80, 0.12, r * 0.80), malzeme('sucuk2', '#ea5a3e', 0.4, kaplama=0.4), e, seg=30, hal=14)
    for x, z in ((0.08, 1.08), (-0.55, -0.05), (0.45, -0.32), (0.05, -1.30), (1.12, 1.02)):
        halka(0.20, 0, 0.075, YESIL(), bos('b', e, (x, -0.28, z), (90, 0, 0)), n=16)
    kure('zeytin', (-1.10, -0.26, 1.18), (0.18, 0.12, 0.18), SIYAH(), e, seg=16, hal=10)
    boru('uz', [(-0.78, -0.05, -0.55), (-0.86, -0.08, -1.05), (-0.86, -0.08, -1.35)], (0.17, 0.13, 0.14), PY, e, n=10, seg=12)


def kek():
    dondur('kagit', [(0.2, 0.02), (1.18, 0.05), (1.55, 1.55), (1.45, 1.60), (0.2, 1.5)], MERCAN(), kabart=lambda a, z: 1 + 0.045 * COS(22 * a))
    kure('kek', (0, 0, 1.62), (1.68, 1.68, 0.62), malzeme('kek', '#c98037', 0.75), C.KOK, seg=48, hal=28)
    KR = malzeme('krema', '#ffd9e4', 0.45, sss=0.2, kaplama=0.25)
    N, R = [], []
    for i in range(121):
        t = i / 120
        a, q = PI2 * 3.15 * t, 1.18 * (1 - t) ** 0.85
        N.append((q * COS(a), q * S(a), 1.98 + 2.0 * t))
        R.append(0.56 * (1 - 0.62 * t))
    boru('sarmal', N, R, KR, C.KOK, n=240, seg=24)
    kure('dolgu', (0, 0, 2.3), (1.1, 1.1, 1.1), KR, C.KOK)
    kure('kiraz', (0.02, -0.05, 4.22), 0.42, malzeme('kiraz', '#d9202c', 0.12, kaplama=0.9), C.KOK, seg=32, hal=22)
    kure('p', (-0.12, -0.40, 4.38), (0.09, 0.05, 0.10), PARLAK(), C.KOK, seg=10, hal=8)
    boru('sap', [(0.02, 0, 4.55), (0.14, 0, 4.85), (0.42, 0, 5.05)], (0.05, 0.05, 0.06), malzeme('kirazsap', '#4a8a3a', 0.6), C.KOK, n=10, seg=8)
    rnd = random.Random(6)
    for i in range(22):
        a, t = rnd.uniform(math.pi, PI2), rnd.uniform(0.05, 0.62)
        q = 1.18 * (1 - t) ** 0.85 + 0.52 * (1 - 0.62 * t)
        kure('sus', (q * COS(a), q * S(a), 2.05 + 2.0 * t), (0.15, 0.055, 0.055), malzeme('s' + str(i % 3), ('#2fa39a', '#ffd23c', '#7c5cd6')[i % 3], 0.4), C.KOK, rot=(0, rnd.uniform(-60, 60), math.degrees(a) + 90), seg=10, hal=8)


def kakao():
    g = bos('g', C.KOK, (-0.35, 0, 0), (0, 0, 0))
    M = TEAL()
    dondur('kupa', [(0.2, 0.04), (1.30, 0.06), (1.55, 0.45), (1.62, 1.6), (1.62, 2.72), (1.50, 2.78), (1.45, 2.4), (0.2, 2.3)], M, g)
    boru('kulp', [(1.52, 0, 2.25), (2.35, 0, 2.30), (2.55, 0, 1.45), (2.15, 0, 0.75), (1.50, 0, 0.72)], (0.27, 0.27, 0.27, 0.26, 0.27), M, g, n=40, seg=18)
    kure('kakao', (0, 0, 2.52), (1.46, 1.46, 0.10), malzeme('kakao', '#6b3518', 0.25, kaplama=0.5), g, seg=48, hal=16)
    LK = malzeme('lokum', '#fffafa', 0.7, sss=0.25)
    for x, y, a, r in ((-0.55, -0.45, 20, '#fff'), (0.42, -0.62, -25, 'p'), (0.05, 0.40, 50, '#fff'), (0.85, 0.15, 5, 'p')):
        dondur('lokum', [(0.05, 0), (0.36, 0.02), (0.42, 0.14), (0.42, 0.44), (0.36, 0.56), (0.05, 0.58)], LK if r != 'p' else malzeme('lokump', '#ffb9c4', 0.7, sss=0.25), g, yer=(x, y, 2.45), rot=(14, 8, a), n=28)
    for s in (-1, 1):
        kure('kalp', (s * 0.28, -1.60, 1.45), (0.42, 0.14, 0.56), BEYAZ(), g, rot=(0, s * 38, 0), seg=26, hal=16)


def dondurma():
    C.KOK.scale = (0.80,) * 3
    KN = malzeme('kulahd', '#e3a04c', 0.7, r2='#f4c37a', aralik=(0, 2.6))
    KC = malzeme('kulahc', '#c27a2c', 0.7)
    dondur('koni', [(0.05, 0.0), (0.20, 0.12), (1.22, 2.35), (1.30, 2.45), (0.2, 2.4)], KN)
    for k in range(7):                                            # gofret çizgileri iki yönde
        for yon in (-1, 1):
            N = []
            for i in range(14):
                z = 0.25 + 2.1 * i / 13
                a = -math.pi / 2 + (k - 3) * 0.52 + yon * 0.75 * (z / 2.4 - 0.5)
                r = 0.20 + 1.02 * (z - 0.12) / 2.23 + 0.015
                N.append((r * COS(a), r * S(a), z))
            boru('c', N, [0.045] * 14, KC, C.KOK, n=26, seg=8)
    kaynastir('top1', [(0, 0, 2.95, 1.42)] + [(1.18 * COS(PI2 * i / 9), 1.18 * S(PI2 * i / 9), 2.42, 0.36) for i in range(9)], malzeme('cilek', '#f7859b', 0.6, sss=0.2, r2='#ffb1bf', aralik=(1.6, 4.2)), aralik=0.09, yumusat=2)
    kaynastir('top2', [(0.05, 0, 4.35, 1.16)] + [(0.05 + 0.95 * COS(PI2 * i / 8 + 0.3), 0.95 * S(PI2 * i / 8 + 0.3), 3.88, 0.30) for i in range(8)], malzeme('vanilya', '#ffe8ac', 0.6, sss=0.2, r2='#fff6d8', aralik=(3.4, 5.5)), aralik=0.09, yumusat=2)
    boru('gofret', [(0.55, 0.2, 4.6), (1.05, 0.25, 5.35), (1.35, 0.3, 5.8)], (0.24, 0.24, 0.24), KC, C.KOK, n=10, seg=14)
    CK = malzeme('cikolata', '#5a2c17', 0.25, kaplama=0.7)
    rnd = random.Random(1)
    for _ in range(12):
        a, b = rnd.uniform(-2.9, -0.2), rnd.uniform(0.25, 1.3)
        kure('d', (0.05 + 1.16 * COS(b) * COS(a), 1.16 * COS(b) * S(a), 4.35 + 1.14 * S(b)), (0.14, 0.06, 0.06), CK, C.KOK, rot=(0, rnd.uniform(-60, 60), 0), seg=8, hal=6)


def meyve():
    dondur('tabak', [(0.2, 0.0), (1.6, 0.04), (2.35, 0.38), (2.42, 0.50), (2.2, 0.46), (1.4, 0.24), (0.2, 0.2)], PORSELEN())
    halka(2.28, 0.50, 0.08, TEAL())
    d = bos('k', C.KOK, (-0.55, 0.35, 0.55), (-12, 0, 6))         # karpuz
    Y = [(COS(math.pi * i / 24), S(math.pi * i / 24)) for i in range(25)]
    levha('kk', [(1.75 * x, 1.75 * z * 1.35) for x, z in Y], 0.62, malzeme('karkab', '#2f8f3e', 0.35, kaplama=0.4), d, pah=0.12)
    levha('kb', [(1.56 * x, 1.56 * z * 1.35 + 0.02) for x, z in Y], 0.70, malzeme('karb', '#e9f7c8', 0.5), d, pah=0.10)
    levha('ki', [(1.42 * x, 1.42 * z * 1.35 + 0.03) for x, z in Y], 0.76, malzeme('karic', '#f4414e', 0.4, kaplama=0.3), d, pah=0.10)
    for x, z in ((-0.7, 0.45), (0, 0.55), (0.7, 0.45), (-0.38, 1.05), (0.38, 1.05), (0, 1.5)):
        kure('cek', (x, -0.39, z), (0.075, 0.05, 0.13), SIYAH(), d, seg=12, hal=8)
    boru('muz', [(0.35, 0.05, 0.9), (1.25, -0.15, 1.15), (1.85, -0.1, 1.95), (1.95, 0.05, 2.75)], (0.18, 0.46, 0.46, 0.16), malzeme('muz', '#ffd53a', 0.45, kaplama=0.2), C.KOK, n=36, seg=20)
    kure('muzu', (1.96, 0.05, 2.85), (0.13, 0.13, 0.18), malzeme('muzu', '#7a5a22', 0.7), C.KOK, seg=12, hal=8)
    for x, y, r in ((-1.05, -1.25, 0), (0.0, -1.45, 24)):         # çilek
        kure('cil', (x, y, 0.88), (0.52, 0.48, 0.60), malzeme('cil', '#ea2b3a', 0.25, kaplama=0.6), C.KOK, rot=(0, r, 0), sekil=lambda a, b, c: (a * (1 + 0.28 * c), b * (1 + 0.28 * c), c), seg=32, hal=22)
        for q in range(5):
            yaprak((x + 0.2 * S(math.radians(r)), y - 0.05, 1.42), 0.42, (0, 16, q * 72), YESIL(), 0.5)
        for a, b in ((-0.2, 0.15), (0.18, 0.2), (0, -0.12), (-0.25, -0.1), (0.22, -0.12)):
            kure('n', (x + a, y - 0.50 + abs(a) * 0.35, 0.88 + b), (0.035, 0.02, 0.05), malzeme('susam', '#ffe6b0', 0.5), C.KOK, seg=8, hal=6)
    for x, y, z in ((0.95, -1.15, 0.72), (1.42, -0.85, 0.75), (1.15, -0.95, 1.12), (1.62, -0.5, 1.05), (0.78, -1.45, 0.62)):
        kure('uz', (x, y, z), 0.34, malzeme('uzum', '#7d4bc4', 0.2, kaplama=0.7, r2='#a678e8', aralik=(-0.3, 0.3)), C.KOK, seg=24, hal=16)


def portakal():
    bardak([(0.2, 0.05), (0.95, 0.08), (1.30, 0.55), (1.50, 1.5), (1.42, 2.65), (1.36, 3.0)], malzeme('porsu', '#f06a00', 0.18, kaplama=0.5, r2='#ff9a1f', aralik=(0.2, 2.8), isima=0.08), alfa=0.30, seviye=0.35)
    pipet(0.10, 0.95, 1.5, 4.55, TEAL())
    dilim((-0.75, -0.55, 2.95), 1.12, malzeme('porkab', '#ff8c1a', 0.4, kaplama=0.4), malzeme('poric', '#ffb02e', 0.3, kaplama=0.5), (0, 8, -12))
    kure('p', (0.95, -1.02, 1.6), (0.10, 0.06, 0.55), PARLAK(), C.KOK, rot=(0, -3, 0), seg=16, hal=10)


def yumurta():
    kure('y', (0, 0, 2.15), (1.55, 1.50, 1.98), malzeme('yum', '#e8a868', 0.4, sss=0.12, kaplama=0.2, r2='#fbd3a4', aralik=(-1.8, 1.6)), C.KOK, sekil=lambda x, y, z: (x * (1 - 0.14 * z), y * (1 - 0.14 * z), z), seg=72, hal=48)
    kure('p', (-0.55, -1.15, 3.05), (0.24, 0.10, 0.34), malzeme('yparlak', '#ffffff', 0.3, isima=0.5), C.KOK, rot=(-30, 24, -20), seg=18, hal=12)


def un():
    dondur('kase', [(0.2, 0.04), (0.95, 0.06), (1.05, 0.28), (1.75, 1.0), (2.10, 1.95), (2.16, 2.12), (1.96, 2.10), (1.7, 1.5), (0.2, 1.4)], malzeme('kase', '#3f8fd8', 0.3, kaplama=0.5))
    halka(2.08, 2.12, 0.13, PORSELEN())
    N = [(1.80 * COS(a), 1.80 * S(a), 1.18) for a in [PI2 * i / 40 for i in range(41)]]
    boru('bant', N, [0.09] * 41, PORSELEN(), C.KOK, n=80, seg=10)
    kaynastir('un', [(0, 0, 2.15, 1.45, 1.45, 0.95), (0.25, -0.1, 2.75, 0.85, 0.85, 0.70), (-0.6, -0.3, 2.35, 0.8, 0.8, 0.6), (0.75, -0.35, 2.25, 0.75, 0.75, 0.55), (0, 0, 2.0, 1.85, 1.85, 0.35)], malzeme('un', '#fffdf6', 0.95, sss=0.2), aralik=0.10, yumusat=5)


def seker():
    g = bos('g', C.KOK, (0, 0, 1.75), (0, -36, 0))
    TH = malzeme('kasik', '#c98a4b', 0.6, gurultu=0.08, gurultu_olcek=2)
    boru('sap', [(0.4, 0, 0), (1.6, 0, 0.05), (3.0, 0, 0)], (0.24, 0.20, 0.26), TH, g, n=20, seg=16)
    kure('kepce', (-0.75, 0, 0), (1.42, 1.18, 0.62), TH, g, sekil=lambda x, y, z: (x, y, z if z < 0.1 else 0.1 - (z - 0.1) * 0.5), seg=56, hal=36)
    kaynastir('sek', [(-0.75, 0, 0.28, 1.28, 1.05, 0.62), (-0.70, -0.05, 0.85, 0.90, 0.78, 0.66), (-1.2, -0.1, 0.6, 0.6, 0.6, 0.5), (-0.6, 0, 1.30, 0.45, 0.4, 0.42)], malzeme('toz', '#ffffff', 0.7, sss=0.2, isima=0.12), g, aralik=0.08, yumusat=3)
    rnd = random.Random(5)
    for _ in range(26):
        kure('t', (-0.75 + rnd.uniform(-0.9, 0.9), rnd.uniform(-0.75, 0.3), 0.80 + rnd.uniform(-0.05, 0.5)), 0.07, malzeme('parlak', '#ffffff', 0.2, isima=0.9), g, seg=8, hal=6)


URUN = dict(simit=simit, cay=cay, tost=tost, ayran=ayran, kurabiye=kurabiye, limonata=limonata, sandvic=sandvic, pogaca=pogaca, pizza=pizza, kek=kek, kakao=kakao, dondurma=dondurma, meyve=meyve, portakal=portakal, m_yumurta=yumurta, m_un=un, m_seker=seker)


# ================================================================ oyuncak para, kalp, küçük eşya
def damga(eb, x, z, o, M, M2, y=0.0):
    """Palamut kabartması."""
    kure('pg', (x, y, z - 0.10 * o), (0.40 * o, 0.10, 0.50 * o), M, eb, sekil=lambda a, b, c: (a * (1 + 0.16 * c), b, c - (0.10 if c < -0.85 else 0)), seg=30, hal=20)
    kure('ps', (x, y - 0.03, z + 0.28 * o), (0.48 * o, 0.11, 0.26 * o), M2, eb, sekil=lambda a, b, c: (a, b, max(c, -0.45)), seg=30, hal=18)
    boru('sp', [(x, y - 0.03, z + 0.48 * o), (x + 0.05 * o, y - 0.03, z + 0.70 * o)], (0.08 * o, 0.07 * o), M2, eb, n=5, seg=10)


def bozuk(ad, r1, r2, koyu, R):
    def f():
        A_, B_, D_ = malzeme('b1' + ad, r1, 0.25, kaplama=0.6, isima=0.08), malzeme('b2' + ad, r2, 0.3, kaplama=0.5, isima=0.08), malzeme('b3' + ad, koyu, 0.4)
        levha('p', daire(R, 60), 0.5, A_, pah=0.16)
        levha('c', daire(R * 0.80, 60), 0.52, B_, pah=0.05)
        for k in range(20):
            a = PI2 * k / 20
            kure('n', (R * 0.90 * COS(a), -0.26, R * 0.90 * S(a)), (0.07, 0.05, 0.07), D_, C.KOK, seg=10, hal=8)
        cekim(ad, 34, 34, 17, 17, 6, 0)
    return ad, f


def kagit(ad, r1, r2, koyu):
    def f():
        A_, B_, D_ = malzeme('k1' + ad, r1, 0.5, kaplama=0.3), malzeme('k2' + ad, r2, 0.55), malzeme('k3' + ad, koyu, 0.5)
        levha('p', yuvarlak(-3.05, 3.05, -1.65, 1.65, 0.42), 0.34, A_, pah=0.12)
        levha('i', yuvarlak(-2.74, 2.74, -1.36, 1.36, 0.28), 0.37, B_, pah=0.04)
        levha('d', daire(0.98, 40), 0.44, A_, y=0.0, pah=0.05, yer=(-1.55, 0))
        damga(C.KOK, -1.55, -0.02, 1.12, D_, malzeme('k4' + ad, koyu, 0.4, kaplama=0.4), y=-0.24)
        for z in (-1.02, 1.02):
            for i in range(5):
                kure('n', (0.10 + i * 0.52, -0.19, z), (0.09, 0.05, 0.09), A_, C.KOK, seg=10, hal=8)
        cekim(ad, 64, 36, 32, 18, 5, 0)
    return ad, f


def kalp():
    def bicim(x, y, z):                                           # küreyi kalbe çevirir: üstte iki tepe, altta sivri uç
        a = math.atan2(x, z)
        q = math.hypot(x, z)
        t = abs(a) / math.pi
        r = 0.98 + 0.42 * math.exp(-((t - 0.20) / 0.17) ** 2) - 0.34 * math.exp(-(t / 0.085) ** 2) - 0.10 * math.exp(-((t - 0.68) / 0.18) ** 2) + 0.30 * math.exp(-((t - 1.0) / 0.10) ** 2)
        return (x * r * 1.04, y * (1 - 0.15 * q), z * r)
    o = kure('k', (0, 0, 0), (1.28, 0.72, 1.18), malzeme('kalp', '#e8332f', 0.2, kaplama=0.8, r2='#ff7a66', aralik=(-1.2, 1.2), isima=0.10), C.KOK, sekil=bicim, seg=96, hal=96)
    m = o.modifiers.new('y', 'SMOOTH')
    m.factor, m.iterations = 0.5, 5
    kure('p', (-0.66, -0.62, 0.62), (0.26, 0.07, 0.17), PARLAK(), C.KOK, rot=(0, 38, 0), seg=16, hal=10)
    cekim('kalp', 34, 34, 17, 16, 6, 0)


# ================================================================ mekân
def pozla(e):
    bpy.context.scene.view_settings.exposure = e


def tepsi():
    M, M2 = malzeme('tepsi', '#c98a4b', 0.45, kaplama=0.4, gurultu=0.05, gurultu_olcek=0.8), malzeme('tepsi2', '#e2ab6c', 0.45, kaplama=0.35, gurultu=0.05, gurultu_olcek=0.8)
    d_ = bos('t', C.KOK)
    d_.scale = (1, 0.52, 1)
    dondur('tepsi', [(0.3, 0.0), (5.4, 0.02), (5.95, 0.40), (6.15, 0.72), (5.85, 0.74), (5.5, 0.40), (5.1, 0.24), (0.3, 0.22)], M, d_, n=96)
    levha('ic', daire(5.05, 80), 0.08, M2, bos('i', d_, (0, 0, 0.27), (90, 0, 0)), pah=0.02)
    for s_ in (-1, 1):
        boru('kulp', [(s_ * 5.75, -1.0, 0.62), (s_ * 6.75, -0.7, 0.95), (s_ * 6.75, 0.7, 0.95), (s_ * 5.75, 1.0, 0.62)], (0.24, 0.24, 0.24, 0.24), TEAL(), C.KOK, n=24, seg=14)
    cekim('tepsi', 148, 52, 74, 30, 4, 22)


def kavanoz(n):
    """Bahşiş kavanozu; n: doluluk 0-3."""
    def f():
        rnd = random.Random(11)
        A1, A2 = malzeme('jt', '#e08a00', 0.25, kaplama=0.6), malzeme('jt2', '#f7b21c', 0.3, kaplama=0.5)
        adet, tepe = (0, 9, 22, 40)[n], (0, 1.5, 2.9, 4.5)[n]
        for i in range(adet):
            z = 0.45 + tepe * (i / max(1, adet - 1)) ** 0.9 * 0.92
            a = i * 2.4 + rnd.uniform(-0.3, 0.3)
            q = rnd.uniform(0.9, 1.75) if i % 4 else rnd.uniform(0, 0.7)
            g = bos('j', C.KOK, (q * COS(a), q * S(a) - 0.1, z), (rnd.uniform(-75, -20), rnd.uniform(-30, 30), rnd.uniform(-60, 60)))
            levha('p', daire(0.72, 32), 0.26, A2, g, pah=0.08)
            levha('p2', daire(0.50, 28), 0.30, A1, g, pah=0.03)
        dondur('cam', [(0.3, 0.05), (2.25, 0.08), (2.60, 0.45), (2.66, 2.0), (2.62, 4.3), (2.15, 5.25), (1.90, 5.45), (1.90, 5.85)], cam('kvcam', '#e9f8fc', 0.09))
        dondur('dip', [(0.2, 0.0), (2.2, 0.02), (2.5, 0.22), (2.3, 0.34), (0.2, 0.34)], malzeme('kvdip', '#d6eef6', 0.12, kaplama=0.8))
        halka(1.98, 5.85, 0.24, malzeme('kvag', '#f4fcff', 0.12, kaplama=0.8))
        halka(2.62, 4.32, 0.13, MERCAN())                          # kurdele
        for s_ in (-1, 1):
            kure('fiyonk', (s_ * 0.62, -2.72, 4.34), (0.58, 0.22, 0.36), MERCAN(), C.KOK, rot=(0, -s_ * 14, 0), sekil=lambda x, y, z, s_=s_: (x, y, z * (0.62 + 0.42 * s_ * x)), seg=28, hal=18)
        kure('dugum', (0, -2.80, 4.32), 0.26, malzeme('mercan2', '#d24e34', 0.5), C.KOK, seg=18, hal=12)
        kure('p', (-1.62, -2.02, 2.3), (0.16, 0.08, 1.25), PARLAK(), C.KOK, seg=18, hal=14)
        kure('p', (-1.30, -2.24, 3.75), (0.11, 0.07, 0.24), PARLAK(), C.KOK, seg=14, hal=10)
        cekim(f'kavanoz_{n}', 64, 80, 32, 70, 4, 16)
    return f'kavanoz_{n}', cok_ornek(f)


def makine():
    """Kahve makinesi: turkuaz gövde, krom kafa, altında fincan."""
    M, M2, KR, KY = TEAL(), TEAL2(), malzeme('krom', '#dfe6ec', 0.18, metal=0.55, kaplama=0.6), malzeme('koyu', '#4a3a36', 0.5)
    kutu('taban', (0, 0.2, 0.55), (9.6, 5.6, 1.1), M2, pah=0.35)
    kutu('izgara', (0, -1.3, 1.16), (8.4, 2.4, 0.16), KR, pah=0.06)
    for i in range(12):
        kutu('ci', (-3.8 + i * 0.69, -1.3, 1.26), (0.20, 2.1, 0.10), KY, pah=0.03)
    kutu('sirt', (0, 1.5, 4.0), (9.0, 2.9, 6.4), M, pah=0.5)
    kutu('ust', (0, 0.4, 7.6), (9.8, 5.2, 2.6), M, pah=0.75)
    kutu('bant', (0, -2.18, 7.0), (8.4, 0.24, 0.34), malzeme('krembant', '#fff0d2', 0.4), pah=0.08)
    halka(0.95, 0, 0.18, KR, bos('g', C.KOK, (0, -2.26, 7.85), (90, 0, 0)), n=30)
    levha('gosterge', daire(0.90, 40), 0.18, malzeme('gost', '#fffdf4', 0.3, isima=0.1), y=-2.24, pah=0.04, yer=(0, 7.85))
    boru('ibre', [(0, -2.40, 7.80), (0.42, -2.40, 8.25)], (0.07, 0.05), MERCAN(), C.KOK, n=4, seg=8)
    for x, m in ((-2.7, MERCAN()), (2.7, malzeme('sari', '#ffc93c', 0.4, kaplama=0.3))):
        kure('dugme', (x, -2.25, 7.85), (0.52, 0.34, 0.52), m, C.KOK, seg=28, hal=18)
    for x in (-2.35, 2.35):
        dondur('grup', [(0.2, 0), (1.05, 0.02), (1.05, 0.85), (0.8, 1.0), (0.2, 1.0)], KR, yer=(x, -1.35, 5.35))
        boru('kol', [(x, -2.3, 5.55), (x, -3.5, 5.40), (x, -4.3, 5.30)], (0.22, 0.30, 0.34), KY, C.KOK, n=10, seg=16)
        dondur('fincan', [(0.2, 0), (0.62, 0.02), (0.95, 0.95), (0.98, 1.10), (0.85, 1.05), (0.2, 0.95)], PORSELEN(), yer=(x, -1.4, 1.30))
        boru('akis', [(x, -1.4, 5.3), (x, -1.4, 2.35)], (0.09, 0.08), malzeme('kahve', '#6b3518', 0.3, kaplama=0.4), C.KOK, n=5, seg=8)
        kure('kahve', (x, -1.4, 2.33), (0.80, 0.80, 0.06), malzeme('kahve', '#6b3518', 0.3, kaplama=0.4), C.KOK, seg=26, hal=10)
    for i, x in enumerate((-3.2, -1.1, 1.0, 3.1)):               # üstünde ısınan fincanlar
        dondur('fi', [(0.2, 0), (0.62, 0.02), (0.95, 0.95), (0.98, 1.10), (0.85, 1.05), (0.2, 0.95)], (PORSELEN(), MERCAN(), PORSELEN(), malzeme('sari', '#ffc93c', 0.4, kaplama=0.3))[i], yer=(x, 0.2, 8.85))
        boru('fk', [(x + 0.85, 0.2, 9.65), (x + 1.35, 0.2, 9.55), (x + 1.2, 0.2, 9.1), (x + 0.75, 0.2, 9.1)], [0.11] * 4, (PORSELEN(), MERCAN(), PORSELEN(), malzeme('sari', '#ffc93c', 0.4, kaplama=0.3))[i], C.KOK, n=16, seg=10)
    cekim('makine', 116, 124, 58, 110, 3, 14)


def sus_cicek():
    dondur('vazo', [(0.2, 0.05), (1.0, 0.08), (1.55, 1.1), (1.35, 2.2), (0.95, 2.9), (1.20, 3.3), (1.0, 3.2), (0.2, 3.0)], MERCAN())
    N = [(1.50 * COS(a), 1.50 * S(a), 1.35 + 0.14 * S(6 * a)) for a in [PI2 * i / 60 for i in range(61)]]
    boru('d', N, [0.09] * 61, BEYAZ(), C.KOK, n=120, seg=8)
    rnd = random.Random(7)
    for i, (x, z, r, c_, y) in enumerate(((-1.9, 5.0, 0.86, '#ffffff', 0), (0.0, 6.2, 1.0, '#ffd23c', 0.1), (1.9, 5.3, 0.90, '#ff9ab4', 0), (-0.95, 4.6, 0.80, '#ff9ab4', -0.8), (0.95, 4.35, 0.82, '#ffffff', -0.9), (-2.1, 6.6, 0.70, '#8f7be0', 0.5), (1.5, 6.9, 0.72, '#8f7be0', 0.5))):
        boru('sap', [(x * 0.15, y * 0.3, 3.0), (x * 0.55, y * 0.6, z - 1.2), (x, y, z)], (0.10, 0.09, 0.08), YESIL(), C.KOK, n=12, seg=8)
        g = bos('c', C.KOK, (x, y - 0.15, z), (rnd.uniform(-14, 6), x * 8, 0))
        T = malzeme('tac' + c_, c_, 0.55, sss=0.18)
        for k in range(6):
            a = PI2 * k / 6
            kure('t', (r * 0.60 * COS(a), 0, r * 0.60 * S(a)), (r * 0.46, r * 0.18, r * 0.36), T, g, rot=(0, -math.degrees(a), 0), seg=20, hal=12)
        kure('o', (0, -r * 0.16, 0), (r * 0.32, r * 0.20, r * 0.32), malzeme('orta2', '#f59a1c' if c_ != '#ffd23c' else '#a5602a', 0.6), g, seg=20, hal=12)
    for a, z, b in ((-150, 3.5, 1.9), (-25, 3.6, 1.9), (200, 4.0, 1.5), (30, 3.9, 1.5), (-90, 3.4, 1.4)):
        yaprak((0, -0.2, z), b, (0, -26, a), YESIL(), 0.55)
    cekim('sus_cicek', 64, 88, 32, 80, 4, 10)


def sus_lamba():
    """Tavana asılan renkli ampul dizisi; bir parça 40 birim, yan yana döşenir."""
    T = malzeme('tel', '#5a4038', 0.7)
    for k in (-1, 0, 1):
        for y in range(2):
            x0 = k * 20 + y * 10 - 20
        N = [(k * 20 - 10 + 20 * i / 24, 0, 2.6 * ((i / 12 - 1) ** 2) - 2.6) for i in range(25)]
        boru('tel', N, [0.10] * 25, T, C.KOK, n=60, seg=8)
        for j, u in enumerate((1.5, 5.5, 10, 14.5, 18.5)):
            i = u / 20
            x, z = k * 20 - 10 + u, 2.6 * ((2 * i - 1) ** 2) - 2.6
            c_ = ('#ffcf3a', '#f26b4e', '#5fd0c4', '#ff9ab4', '#a6de5a')[j]
            dondur('duy', [(0.05, 0), (0.30, -0.02), (0.34, -0.45), (0.05, -0.5)], T, yer=(x, 0, z), n=20)
            kure('amp', (x, 0, z - 1.05), (0.62, 0.62, 0.78), malzeme('amp' + c_, c_, 0.2, kaplama=0.6, isima=0.55), C.KOK, sekil=lambda x_, y_, z_: (x_ * (1 - 0.22 * z_), y_ * (1 - 0.22 * z_), z_), seg=28, hal=20)
            kure('amp2', (x - 0.18, -0.55, z - 0.95), (0.12, 0.05, 0.18), PARLAK(), C.KOK, seg=12, hal=8)
    cekim('sus_lamba', 200, 56, 100, 8, 3, 0)


def sus_plak():
    """Korna borulu plak çalar."""
    M = malzeme('plkutu', '#8b5bb8', 0.45, kaplama=0.35)
    kutu('kutu', (0, 0, 1.0), (5.8, 4.8, 2.0), M, pah=0.35)
    kutu('bant', (0, -2.42, 0.95), (5.0, 0.14, 0.9), malzeme('krembant', '#fff0d2', 0.4), pah=0.06)
    for x in (-1.6, 0, 1.6):
        kure('d', (x, -2.52, 0.95), (0.26, 0.16, 0.26), (MERCAN(), ALTIN(), TEAL())[int(x / 1.6) + 1], C.KOK, seg=18, hal=12)
    dondur('plak', [(0.1, 0), (2.05, 0.01), (2.10, 0.09), (0.1, 0.16)], malzeme('plak', '#2d2a33', 0.18, kaplama=0.7), yer=(-0.2, -0.1, 2.08))
    dondur('plak2', [(0.05, 0), (0.75, 0.01), (0.70, 0.06), (0.05, 0.07)], MERCAN(), yer=(-0.2, -0.1, 2.24))
    KN = malzeme('korna', '#f0a010', 0.22, kaplama=0.8, r2='#ffd95e', aralik=(0, 3.6), isima=0.05)
    boru('kolb', [(2.1, 1.3, 2.0), (2.5, 1.5, 3.6), (2.0, 1.2, 4.7), (1.25, 0.5, 5.0)], (0.24, 0.24, 0.26, 0.34), KN, C.KOK, n=30, seg=16)
    g = bos('hu', C.KOK, (1.35, 0.55, 5.0), (0, 0, 32))
    h = bos('hu2', g, (0, 0, 0), (0, -62, 0))
    dondur('huni', [(0.30, -0.1), (0.42, 1.0), (0.80, 2.2), (1.55, 3.3), (2.65, 4.1), (2.72, 4.2), (2.50, 4.12)], KN, h, n=80, kabart=lambda a, z: 1 + 0.05 * max(0, z - 1.5) / 2.7 * COS(10 * a))
    kure('ic', (0, 0, 3.92), (2.35, 2.35, 0.24), malzeme('kornaic', '#b0660f', 0.6), h, seg=60, hal=24)
    kure('ic2', (0, 0, 4.06), (1.15, 1.15, 0.12), malzeme('kornaic2', '#6e3a08', 0.7), h, seg=40, hal=16)
    cekim('sus_plak', 88, 104, 44, 94, 4, 12)


def sus_balon():
    """Bir tutam balon, ipleri küçük bir ağırlığa bağlı."""
    kutu('agirlik', (0, 0, 0.45), (1.5, 1.2, 0.9), MERCAN(), pah=0.25)
    for i, (x, y, z, r, c_) in enumerate(((-2.0, 0.3, 8.2, 1.65, '#f26b4e'), (2.0, 0.3, 8.6, 1.65, '#2fb8ac'), (0.0, 0.8, 10.4, 1.75, '#ffc93c'), (-0.35, -0.8, 7.2, 1.55, '#8f7be0'), (1.55, -0.9, 6.4, 1.30, '#ff9ab4'))):
        boru('ip', [(0, 0, 0.9), (x * 0.35, y * 0.5, z * 0.45), (x, y, z - r * 1.15)], (0.045, 0.045, 0.045), malzeme('ip', '#fff6e8', 0.7), C.KOK, n=20, seg=6)
        M = malzeme('bal' + c_, c_, 0.16, kaplama=0.8, sss=0.15)
        kure('b', (x, y, z), (r, r, r * 1.18), M, C.KOK, sekil=lambda a, b, c: (a * (1 + 0.10 * c), b * (1 + 0.10 * c), c), seg=48, hal=32)
        kure('bu', (x, y, z - r * 1.20), (0.20, 0.20, 0.18), M, C.KOK, seg=12, hal=8)
        kure('bp', (x - r * 0.42, y - r * 0.80, z + r * 0.45), (r * 0.15, r * 0.07, r * 0.24), PARLAK(), C.KOK, rot=(-20, 26, 0), seg=14, hal=10)
    cekim('sus_balon', 88, 140, 44, 130, 3, 6)


def sus_kupa():
    A_, A2 = malzeme('kupa', '#f5a614', 0.18, kaplama=0.8, r2='#ffe07a', aralik=(1.5, 7), isima=0.10), malzeme('kupa2', '#e08a10', 0.3, kaplama=0.5)
    kutu('taban', (0, 0, 0.65), (3.8, 3.0, 1.3), AHSAP2(), pah=0.22)
    kutu('plaket', (0, -1.55, 0.65), (2.3, 0.14, 0.72), A_, pah=0.08)
    dondur('ayak', [(0.2, 1.3), (1.25, 1.32), (1.15, 1.6), (0.42, 2.1), (0.38, 2.7), (0.9, 3.1)], A2)
    dondur('kap', [(0.3, 3.0), (1.1, 3.1), (1.95, 4.2), (2.20, 5.9), (2.32, 6.3), (2.05, 6.25), (0.3, 5.9)], A_)
    for s_ in (-1, 1):
        boru('kulp', [(s_ * 2.05, 0, 5.7), (s_ * 3.25, 0, 5.75), (s_ * 3.15, 0, 4.3), (s_ * 1.75, 0, 3.9)], (0.24, 0.26, 0.26, 0.22), A2, C.KOK, n=30, seg=14)
    g = bos('fin', C.KOK, (0, -2.12, 5.05), (-8, 0, 0))            # üstünde fincan kabartması
    P = [(-0.62, 0.42), (0.62, 0.42), (0.52, -0.25), (0.25, -0.50), (-0.25, -0.50), (-0.52, -0.25)]
    levha('f', P, 0.24, BEYAZ(), g, pah=0.08)
    halka(0.24, 0, 0.085, BEYAZ(), bos('fk', g, (0.72, 0, 0.05), (90, 0, 0)), n=20)
    for x in (-0.25, 0.22):
        boru('b', [(x, -0.02, 0.62), (x + 0.12, -0.02, 0.82), (x, -0.02, 1.02)], (0.06, 0.08, 0.04), BEYAZ(), g, n=10, seg=8)
    cekim('sus_kupa', 76, 84, 38, 74, 4, 12)


def tezgah():
    """Bizim taraftan görünen tezgâh: açık üst, ahşap ön, çini kuşak. z = 0 üst yüzün arka kenarı."""
    UST, CV = malzeme('tust', '#e3b887', 0.42, kaplama=0.35), malzeme('ceviz', '#8a5230', 0.6, gurultu=0.03, gurultu_olcek=0.4)
    for i in range(3):                                             # boydan boya üç tahta
        kutu('ust', (0, -1.75 - 3.55 * i, -0.45), (170, 3.50, 0.9), UST, pah=0.12 if i < 2 else 0.28)
    kutu('on', (0, -9.9, -10.6), (170, 0.8, 19.6), CV, pah=0.1)
    kutu('pervaz', (0, -10.45, -1.75), (170, 0.7, 1.2), malzeme('ceviz2', '#6b3f24', 0.55), pah=0.25)
    kutu('kusak', (0, -10.32, -4.55), (170, 0.35, 3.6), malzeme('derz', '#fff3dc', 0.7), pah=0.05)
    for i in range(-27, 28):                                       # iki tonlu çini
        x = i * 3.0
        M = TEAL() if i % 2 else malzeme('cini2', '#f7e2bd', 0.35, kaplama=0.4)
        kutu('cini', (x, -10.55, -4.55), (2.78, 0.36, 2.78), M, pah=0.16)
        levha('dm', [(1.0, 0), (0, 1.0), (-1.0, 0), (0, -1.0)], 0.30, malzeme('cini2', '#f7e2bd', 0.35, kaplama=0.4) if i % 2 else MERCAN(), y=-10.68, pah=0.08, yer=(x, -4.55))
    for i in range(-14, 15):
        kutu('lata', (i * 6.0, -10.35, -13.4), (5.62, 0.5, 13.0), CV, pah=0.22)
    pozla(-0.35)
    cekim('tezgah', 1536, 190, 768, 6, 1.35, 22)
    pozla(0)


def bulanik_agac(x, z, r, M, y=30):
    kaynastir('agac', [(x, y, z, r), (x - r * 0.8, y, z - r * 0.35, r * 0.75), (x + r * 0.8, y, z - r * 0.3, r * 0.78), (x + r * 0.1, y, z + r * 0.6, r * 0.72)], M, aralik=0.35, yumusat=4)


def duvar():
    """Kafenin arka duvarı: solda boş duvar (fiyat panosu yazısı oraya gelir), kapı, geniş pencere, sağda raflar. Işık pencereden."""
    DV = malzeme('duvar', '#f8e5c9', 0.9, gurultu=0.015, gurultu_olcek=0.25)
    LM, LM2 = malzeme('lambri', '#86c8be', 0.7, gurultu=0.02, gurultu_olcek=0.3), malzeme('lambri2', '#a9dad2', 0.6)
    CR, CR2 = malzeme('cerceveb', '#fff8ea', 0.5), malzeme('cerceveg', '#e9d5b2', 0.6)
    Y = 0.0
    # duvarı pencere (-20..32, 17..53) ve kapı (-41..-26, 0..47) boşluklarıyla parça parça kur
    X0, X1, PX0, PX1, PZ0, PZ1, KX0, KX1, KZ = -80, 80, -18.5, 33, 18.5, 52, -42, -25.5, 46.5
    def blok(a, b, z0, z1):
        kutu('dv', ((a + b) / 2, 1.0, (z0 + z1) / 2), (b - a, 2.0, z1 - z0), DV, pah=0.02, parca=1)
    blok(X0, KX0, -4, 66); blok(KX0, KX1, KZ, 66); blok(KX1, PX0, -4, 66); blok(PX0, PX1, PZ1, 66); blok(PX0, PX1, -4, PZ0); blok(PX1, X1, -4, 66)
    # lambri ve çıta
    for a, b in ((X0, KX0 - 1.4), (KX1 + 1.4, X1)):
        n = round((b - a) / 4.2)
        for i in range(n):
            g = (b - a) / n
            kutu('lm', (a + (i + 0.5) * g, -0.25, 5.2), (g - 0.18, 0.5, 18.6), LM, pah=0.18)
        kutu('cita', ((a + b) / 2, -0.55, 14.9), (b - a, 1.1, 1.0), LM2, pah=0.25)
        kutu('kemer', ((a + b) / 2, -0.35, 58.2), (b - a, 0.7, 1.0), CR2, pah=0.2)
    kutu('kemer', ((KX0 + KX1) / 2, -0.35, 58.2), (KX1 - KX0 + 3, 0.7, 1.0), CR2, pah=0.2)
    # dışarısı: ikindi göğü, tepeler, ağaçlar, karşı ev (kendinden aydınlık, açık ve az doygun)
    gk = malzeme('gok', '#ffe6bf', 1.0, r2='#a9d7ee', aralik=(-14, 22), isima=0.42)
    kutu('gok', (0, 60, 30), (190, 1, 90), gk, pah=0.01, parca=1)
    kaynastir('tepe', [(-34, 50, 8, 26, 6, 15), (8, 52, 6, 30, 6, 16), (44, 50, 8, 26, 6, 17)], malzeme('tepe', '#b4d9b4', 0.9, r2='#d3e8c4', aralik=(8, 26), isima=0.26), aralik=0.9, yumusat=4)
    A1, A2 = malzeme('dagac', '#93c79a', 0.9, r2='#c3e0ac', aralik=(14, 32), isima=0.24), malzeme('dagac2', '#a5d09c', 0.9, r2='#d5e8b6', aralik=(14, 34), isima=0.24)
    for x, z, r, m in ((-13, 25, 5.2, A1), (-3, 22.5, 4.2, A2), (29, 26, 5.6, A1), (38, 23, 5, A2), (-36, 24, 5.5, A2)):
        kutu('gv', (x, 31, z - r - 3), (1.3, 1.3, 9), malzeme('dgov', '#c4a58a', 0.9), pah=0.3)
        bulanik_agac(x, z, r, m)
    EV = malzeme('ev', '#f7dcc6', 0.8, isima=0.28)
    kutu('ev', (14, 36, 22), (15, 6, 16), EV, pah=0.3)
    levha('cati', [(-9, 0), (9, 0), (0, 7.5)], 8, malzeme('evcati', '#ecb29c', 0.8, isima=0.20), y=35, pah=0.4, yer=(14, 29.8))
    for x in (10, 18):
        kutu('evp', (x, 32.8, 24), (3.2, 0.6, 3.8), malzeme('evpen', '#fff6d8', 0.5, isima=0.6), pah=0.2)
    kutu('cimd', (0, 34, 11), (190, 20, 6), malzeme('dcim', '#bfe0a8', 0.9, isima=0.22), pah=0.5)
    # pencere: kalın çerçeve, dikmeler, denizlik, saksılar
    for z in (PZ0, PZ1):
        kutu('cr', ((PX0 + PX1) / 2, -0.3, z), (PX1 - PX0 + 3.2, 2.4, 1.8), CR, pah=0.35)
    for x in (PX0, PX0 + (PX1 - PX0) / 3, PX0 + 2 * (PX1 - PX0) / 3, PX1):
        kutu('cr', (x, -0.1, (PZ0 + PZ1) / 2), (1.7 if x in (PX0, PX1) else 1.1, 2.0, PZ1 - PZ0), CR, pah=0.3)
    kutu('crx', ((PX0 + PX1) / 2, 0.0, 43.2), (PX1 - PX0, 1.5, 0.9), CR, pah=0.25)
    kutu('denizlik', ((PX0 + PX1) / 2, -1.4, PZ0 - 1.3), (PX1 - PX0 + 5.5, 4.0, 1.1), malzeme('denizlik', '#d9a066', 0.5, kaplama=0.2, gurultu=0.05, gurultu_olcek=0.5), pah=0.3)
    # dışarıda çizgili tente
    n = 18
    for i in range(n):
        g = (PX1 - PX0 + 4) / n
        x = PX0 - 2 + (i + 0.5) * g
        M = TEAL() if i % 2 == 0 else BEYAZ()
        kutu('tn', (x, 6.0, 50.2), (g, 9.0, 0.35), M, pah=0.05, rot=(26, 0, 0))
        kure('tns', (x, 10.0, 47.7), (g / 2, 0.35, 1.35), M, C.KOK, sekil=lambda a, b, c: (a, b, min(c, 0.4)), seg=24, hal=16)
    # saksılar
    def saksi(x, m, tur, o=1.0):
        g = bos('sk', C.KOK, (x, -1.6, PZ0 - 0.75))
        g.scale = (o,) * 3
        dondur('s', [(0.2, 0), (1.25, 0.02), (1.65, 2.2), (1.75, 2.3), (1.75, 2.7), (1.45, 2.7), (0.2, 2.5)], m, g, n=36)
        if tur == 'kaktus':
            kure('k', (0, 0, 4.2), (1.15, 1.0, 1.9), malzeme('kaktus', '#4fa85a', 0.7, r2='#86cf74', aralik=(-2, 2)), g, seg=48, hal=24, sekil=lambda a, b, c: (a * (1 + 0.06 * COS(9 * math.atan2(b, a))), b * (1 + 0.06 * COS(9 * math.atan2(b, a))), c))
            kure('kc', (0.2, -0.5, 6.1), 0.45, malzeme('kcicek', '#ff8fae', 0.5), g, seg=18, hal=12)
        else:
            for k in range(11):
                a = k * 2.4
                yaprak((0, 0, 2.5), 2.6 + 0.4 * S(k), (0, -38 - 14 * COS(k * 1.7), math.degrees(a)), YESIL(), 0.42, eb=g)
    saksi(-15.2, MERCAN(), 'ot')
    saksi(28.6, malzeme('saksis', '#ffc93c', 0.5), 'kaktus')
    saksi(24.2, malzeme('saksib', '#fff6e4', 0.5), 'ot', 0.8)
    # kapı: turkuaz, camlı, üstünde zil
    KP, KP2 = malzeme('kapi', '#2f9c94', 0.45, kaplama=0.25, gurultu=0.03, gurultu_olcek=0.4), malzeme('kapi2', '#1f7f7a', 0.5)
    ko = (KX0 + KX1) / 2
    for x in (KX0, KX1):
        kutu('kc', (x, -0.4, KZ / 2 - 2), (1.9, 2.6, KZ + 5), CR, pah=0.35)
    kutu('kc', (ko, -0.62, KZ + 0.8), (KX1 - KX0 + 3.2, 2.6, 2.0), CR, pah=0.35)
    W = KX1 - KX0 - 1.9
    for x in (-W / 2 + 1.25, W / 2 - 1.25):
        kutu('kd', (ko + x, 0.6, KZ / 2 - 1.4), (2.5, 1.2, KZ + 1.5), KP, pah=0.25)
    for z, h in ((KZ - 2.0, 2.4), (16.0, 2.6)):
        kutu('kd', (ko, 0.75, z), (W - 1, 1.1, h), KP, pah=0.25)
    kutu('kalt', (ko, 0.8, 5), (W - 4, 1.0, 20), KP2, pah=0.3)
    kutu('cub', (ko, 0.5, 30.5), (0.8, 0.9, 27), KP, pah=0.2)
    kutu('cub', (ko, 0.62, 31), (W - 4, 0.9, 0.8), KP, pah=0.2)
    kure('kol', (ko + W / 2 - 1.3, -0.7, 21), (0.75, 0.75, 0.75), ALTIN(), C.KOK, seg=24, hal=16)
    boru('zilk', [(ko - 3, -1.2, KZ + 3.6), (ko - 3, -3.0, KZ + 3.8), (ko - 3, -3.2, KZ + 2.9)], (0.16, 0.16, 0.16), malzeme('koyu', '#4a3a36', 0.5), C.KOK, n=10, seg=10)
    dondur('zil', [(0.1, 1.9), (0.7, 1.75), (1.05, 0.6), (1.45, 0.05), (1.3, 0.0), (0.1, 0.1)], ALTIN(), yer=(ko - 3, -3.2, KZ + 0.9))
    # sağda iki raf: fincanlar, kavanozlar, bitki
    rnd = random.Random(21)
    RF = malzeme('raf', '#c98a52', 0.55, kaplama=0.15, gurultu=0.06, gurultu_olcek=0.5)
    for z in (27.5, 42.0):
        kutu('raf', (57.5, -2.4, z), (37, 4.8, 1.0), RF, pah=0.25)
        for x in (43, 72):
            kutu('ayak', (x, -1.6, z - 1.5), (0.9, 2.8, 2.2), RF, pah=0.2)
    RK = [MERCAN(), PORSELEN(), malzeme('sari', '#ffc93c', 0.4, kaplama=0.3), TEAL(), malzeme('leyla', '#b7a3e8', 0.4, kaplama=0.3)]
    for i, x in enumerate((42.5, 47.0, 51.5)):
        M = RK[i]
        dondur('fk', [(0.2, 0), (1.2, 0.02), (1.65, 0.6), (1.75, 2.9), (1.55, 2.9), (0.2, 2.6)], M, yer=(x, -2.6, 28.0), n=36)
        boru('fkk', [(x + 1.6, -2.8, 30.2), (x + 2.6, -2.8, 30.0), (x + 2.5, -2.8, 28.9), (x + 1.6, -2.8, 28.8)], [0.24] * 4, M, C.KOK, n=14, seg=10)
    for i, (x, m) in enumerate(((58.0, '#8a5230'), (63.0, '#f0b04a'), (68.0, '#d8746a'))):
        dondur('kv', [(0.2, 0), (1.9, 0.02), (2.0, 0.4), (2.0, 4.4), (1.7, 4.8), (0.2, 4.8)], malzeme('kvd' + m, m, 0.35, kaplama=0.6), yer=(x, -2.6, 28.0), n=36)
        dondur('kp', [(0.2, 0), (1.95, 0.02), (1.95, 0.9), (0.5, 1.0), (0.4, 1.5), (0.1, 1.55)], RF, yer=(x, -2.6, 32.7), n=36)
    for i in range(6):                                            # üst raf: tabaklar ve çaydanlık
        dondur('tb', [(0.2, 0), (2.4, 0.1), (2.9, 0.38), (2.8, 0.42), (0.2, 0.3)], RK[(i * 2 + 1) % 5], yer=(45.5, -2.6, 42.5 + i * 0.45), n=40)
    kure('cd', (55.5, -2.6, 45.0), (2.9, 2.4, 2.4), MERCAN(), C.KOK, seg=48, hal=30)
    boru('cdb', [(57.8, -2.8, 44.6), (59.6, -2.9, 45.8), (60.3, -2.9, 47.2)], (0.65, 0.45, 0.35), MERCAN(), C.KOK, n=14, seg=14)
    boru('cdk', [(53.6, -2.7, 46.6), (53.9, -2.7, 49.4), (57.1, -2.7, 49.4), (57.4, -2.7, 46.6)], (0.28, 0.28, 0.28, 0.28), RF, C.KOK, n=24, seg=12)
    kure('cdt', (55.5, -2.6, 47.5), (0.5, 0.5, 0.45), ALTIN(), C.KOK, seg=16, hal=10)
    g = bos('sr', C.KOK, (68.0, -2.6, 42.5))
    dondur('s', [(0.2, 0), (1.5, 0.02), (1.95, 2.6), (2.05, 3.0), (1.7, 3.0), (0.2, 2.8)], malzeme('saksib', '#fff6e4', 0.5), g, n=36)
    for k in range(9):                                            # sarkan sarmaşık
        a = -math.pi * (k + 0.5) / 9
        u = rnd.uniform(4.0, 8.5)
        N = [(0, 0, 2.9), (1.9 * COS(a), 1.9 * S(a), 3.5), (2.5 * COS(a), 2.5 * S(a), 2.4 - u * 0.4), (2.7 * COS(a), 2.6 * S(a), 2.6 - u)]
        boru('sm', N, (0.12, 0.11, 0.09, 0.06), YESIL(), g, n=18, seg=8)
        for t in range(5):
            q = egri(N, 11)[2 * t + 2]
            yaprak(tuple(q), 1.3, (0, 30, math.degrees(a) + (50 if t % 2 else -50)), YESIL(), 0.75, eb=g)
    # tavandan sarkan üç lamba
    for x in (-52, 7, 58):
        boru('kablo', [(x, -7, 66), (x, -7, 58.5)], (0.13, 0.13), malzeme('koyu', '#4a3a36', 0.5), C.KOK, n=4, seg=8)
        dondur('abajur', [(0.35, 3.4), (0.8, 3.3), (1.4, 2.5), (3.3, 0.5), (3.5, 0.0), (3.2, 0.0), (0.3, 2.0)], MERCAN(), yer=(x, -7, 55.4), n=44)
        kure('amp', (x, -7, 55.3), (1.15, 1.15, 1.1), malzeme('ampul', '#fff2c0', 0.3, isima=1.6), C.KOK, seg=24, hal=16)
    for o in C.KOK.children_recursive:                             # duvardan uzak lambanın gölgesi kopuk leke gibi duruyordu
        if o.name.split('.')[0] in ('kablo', 'abajur', 'amp'):
            o.visible_shadow = False
    pozla(-0.32)
    cekim('duvar', 1536, 620, 768, 596, 1.3, 6)
    pozla(0)


def pano():
    """Kara tahta çerçevesi (dokuz dilim olarak esner: kenar 26 piksel)."""
    levha('ic', yuvarlak(-14.4, 14.4, -10.4, 10.4, 0.6), 0.5, malzeme('tahta', '#2e4a46', 0.85, gurultu=0.05, gurultu_olcek=0.22), y=0.4, pah=0.05)
    CR = malzeme('pcerceve', '#c98a4b', 0.5, kaplama=0.25, gurultu=0.05, gurultu_olcek=0.6)
    for z in (-10.2, 10.2):
        kutu('c', (0, 0, z), (30, 1.4, 1.6), CR, pah=0.35)
    for x in (-14.2, 14.2):
        kutu('c', (x, 0.05, 0), (1.6, 1.3, 19.6), CR, pah=0.2)
        for z in (-10.2, 10.2):
            kure('v', (x, -0.72, z), (0.42, 0.22, 0.42), ALTIN(), C.KOK, seg=20, hal=12)
    cekim('pano', 300, 220, 150, 110, 2, 0)


isler = [musteri(t, d) for t in TUR for d in ('bekle', 'mutlu', 'dusun')] + ziplar() + [urun(ad, f) for ad, f in URUN.items()]
isler += [bozuk('para_1', '#d98a4a', '#f0b27c', '#a85f28', 1.42), bozuk('para_5', '#8f9fd8', '#c0ccf5', '#5a6bb0', 1.62),
          kagit('para_10', '#3fb8a0', '#c4f0e2', '#1f8a76'), kagit('para_20', '#ee7fb0', '#ffd6e8', '#c04a80'), kagit('para_50', '#8b6fe0', '#ddd0ff', '#5a40ae'), kagit('para_100', '#f0b020', '#ffeaa6', '#b87a08'), ('kalp', kalp)]
isler += [('tepsi', tepsi)] + [kavanoz(n) for n in range(4)] + [(f.__name__, f) for f in (makine, sus_cicek, sus_lamba, sus_plak, sus_balon, sus_kupa, tezgah, duvar, pano)]

if __name__ == '__main__':
    calistir(isler)
