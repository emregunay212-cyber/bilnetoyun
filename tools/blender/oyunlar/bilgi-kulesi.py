"""Bilgi Kulesi (Uyuyan Saat Kulesi): kule katları, saat, çan odası, kubbe, çan, şemsiye, Tırmanan Zıp, kasaba, meydan (bkz. arac.py).

Bir kat ekranda tam 120 çizim pikselidir. Kat parçalarının dayanağı ön yüzün alt ortasıdır ve gövde karenin dışına taşar: üst üste dizilince dikiş kalmaz.
Çıkıntı ile balkonun dayanağı basılan yüzeydir. Baykuş, Top, ay, güneş ve bulut kitaplıktan (hazır klasörü) gelir.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

EG = 6
CE = math.cos(math.radians(EG))
PI2 = 2 * math.pi
H = 12 / CE                                   # bir kat
HK, HS, HC = 14 / CE, 24 / CE, 17 / CE        # kapı katı, saat katı, çan odası
ZO = 1.36                                     # Zıp'ın bu oyundaki boyu

TAS = lambda: malzeme('tas', '#dccbb0', 0.85)
TAS2 = lambda: malzeme('tas2', '#c9b28d', 0.85)
TAS3 = lambda: malzeme('tas3', '#ebdfc8', 0.85)
TABAN = lambda: malzeme('taban', '#b89f78', 0.85, gurultu=0.05, gurultu_olcek=0.8)
BAKIR = lambda: malzeme('bakir', '#c0703a', 0.34, kaplama=0.55, r2='#d98c52', aralik=(-0.5, 0.9))
BAKIR2 = lambda: malzeme('bakir2', '#a65a2c', 0.4, kaplama=0.45)
PARLAK_BAKIR = lambda: malzeme('bakirp', '#e39a5c', 0.25, kaplama=0.8, isima=0.05)
YESIL = lambda: malzeme('patina', '#6fb7a4', 0.55, kaplama=0.15)
YESIL2 = lambda: malzeme('patina2', '#4f9a88', 0.6)
YESIL3 = lambda: malzeme('patina3', '#8fcfbd', 0.5, kaplama=0.2)
KOYU = lambda: malzeme('koyu', '#3a2418', 0.5, kaplama=0.3)
KREM = lambda: malzeme('krem', '#f0e4cc', 0.7)
ISIK = lambda: malzeme('isik', '#f7a53a', 0.6, isima=0.42, r2='#ffd57e', aralik=(2.5, 9.8))
IP = lambda: malzeme('ip', '#f0d29a', 0.8)
IP2 = lambda: malzeme('ip2', '#cfa566', 0.85)
AHSAP = lambda: malzeme('ahsap', '#9a5a34', 0.6, gurultu=0.10, gurultu_olcek=1.2)
AHSAP2 = lambda: malzeme('ahsap2', '#7f4727', 0.65)


# ---------------------------------------------------------------- mesh yardımcıları
def prizma(ad, P, z0, z1, mal, pah=0.12, eb=None):
    """(x, y) çokgenini (yukarıdan saatin tersi) z boyunca uzatır."""
    n = len(P)
    v = [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = nesne(ad, v, f, mal, eb or C.KOK)
    m = o.modifiers.new('pah', 'BEVEL')
    m.width, m.segments, m.limit_method, m.harden_normals = pah, 4, 'NONE', True
    return o


def sekizgen(p=0.0):
    """Kulenin kesiti: ön yüz ±10, yan yüzler ±14'e kaçar; p dışa taşma."""
    q = 0.42 * p
    return [(-10 - q, -p), (10 + q, -p), (14 + p, 4.5 - q), (14 + p, 15), (-14 - p, 15), (-14 - p, 4.5 - q)]


def govde(z0, z1):
    return prizma('govde', sekizgen(), z0, z1, TAS(), 0.35)


def daire(r, n=64, x=0.0, z=0.0):
    return [(x + r * math.cos(PI2 * i / n), z + r * math.sin(PI2 * i / n)) for i in range(n)]


def kemer(g, z0, z1, n=22):
    return [(-g, z0), (g, z0)] + [(g * math.cos(math.pi * i / n), z1 - g + g * math.sin(math.pi * i / n)) for i in range(n + 1)]


def donel(ad, profil, mal, eb=None, seg=80, dilim=None):
    """Döner gövde: [(yarıçap, z)] arası yumuşak; dilim(açı) yarıçapı bozar."""
    n = (len(profil) - 1) * 6 + 1
    Q = egri([Vector((r, 0, z)) for r, z in profil], n)
    v, f = [], []
    for p in Q:
        r = max(0.001, p.x)
        v += [(r * (dilim(PI2 * j / seg) if dilim else 1) * math.cos(PI2 * j / seg), r * (dilim(PI2 * j / seg) if dilim else 1) * math.sin(PI2 * j / seg), p.z) for j in range(seg)]
    for i in range(n - 1):
        for j in range(seg):
            f.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    return nesne(ad, v, f, mal, eb or C.KOK)


def halka(ad, yer, R, r, mal, eb=None, eksen='y', n=80):
    x, y, z = yer
    P = [(x + R * math.cos(PI2 * i / n), y, z + R * math.sin(PI2 * i / n)) if eksen == 'y' else (x + R * math.cos(PI2 * i / n), y + R * math.sin(PI2 * i / n), z) for i in range(n + 1)]
    return boru(ad, P, [r] * (n + 1), mal, eb or C.KOK, n=n * 2, seg=14)


# ---------------------------------------------------------------- kule katları
def duvar(z0, z1, tohum, bosluk, yerde=False):
    """Gövde + köşe taşları + serpilmiş taşlar. bosluk(x, z): pencerenin yerine taş konmaz. yerde: altında kat yok, duvar z0'da biter."""
    rnd = random.Random(tohum)
    govde(z0 if yerde else -30, 60)
    adim = H / 6
    for i in range(0 if yerde else -2, round((z1 - z0) / adim) + 2):
        z = z0 + (i + 0.5) * adim
        g = 2.5 if i % 2 else 1.6
        for s in (-1, 1):
            kutu('kose', (s * (10.05 - g / 2), 0.02, z), (g, 0.5, adim - 0.16), TAS3() if i % 2 else TAS2(), pah=0.14)
            b = bos('yan', C.KOK, (s * 10, 0, z), (0, 0, s * 48.4))
            g2 = 1.5 if i % 2 else 2.3
            kutu('kose2', (s * g2 / 2, 0.02, 0), (g2, 0.5, adim - 0.16), TAS3() if i % 2 else TAS2(), b, pah=0.14)
    n, koyulan = 0, []
    for _ in range(300):
        g, h = rnd.uniform(1.6, 2.7), rnd.choice((0.95, 1.1))
        x, z = rnd.uniform(-6.2, 6.2), z0 + rnd.uniform(1.6, z1 - z0 - 1.2)
        if n >= 7 or bosluk(abs(x) - g / 2, z) or abs(x) + g / 2 > 7.3 or any(abs(x - a) < (g + b) / 2 + 0.12 and abs(z - c) < 1.2 for a, b, c in koyulan):
            continue
        koyulan.append((x, g, z))
        kutu('serpme', (x, 0.05, z), (g, 0.42, h), (TAS2(), TAS3(), TAS2())[n % 3], pah=0.16)
        n += 1


def kusak():
    prizma('kusakalt', sekizgen(0.42), -0.95, -0.35, YESIL(), 0.14)
    prizma('kusak', sekizgen(0.85), -0.45, 0.75, BAKIR(), 0.22)


def kepenk_dilim(g, z0, z1, s, mal, mal2, y, acik, yar=None):
    """Pencere kepengi: kemerin yarısı; acik ise yana açılmış durur."""
    gen = (lambda z: g if z < z1 - g else math.sqrt(max(0.0, g * g - (z - z1 + g) ** 2))) if yar is None else yar
    n = 26
    dis = [(gen(z), z) for z in (z0 + (z1 - z0) * i / n for i in range(n + 1))]
    if acik:                                             # menteşe dışta: düz kenar dışarı, kavis içeri değil; genişlik perspektifle daralır
        k = 0.80
        P = [(s * (g + 0.55 + (g - x) * 0.0), z) for x, z in ((g, z0), (g, z1 - 0.2))]
        P = [(s * (g + 0.55), z0)] + [(s * (g + 0.55 + x * k), z) for x, z in dis] + [(s * (g + 0.55), z1)]
    else:
        P = [(s * 0.06, z0)] + [(s * max(0.07, x - 0.10), z) for x, z in dis] + [(s * 0.06, z1 - 0.05)]
    P = [p for i, p in enumerate(P) if i == 0 or math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 0.02]
    levha('kepenk', P if s > 0 else P[::-1], 0.34, mal, C.KOK, y=y, pah=0.08)
    z = z0 + 0.9
    while z < z1 - 0.8:                                  # yatay çıtalar
        w = gen(z + 0.25) - 0.62
        if w > 0.5:
            orta = (g + 0.55 + (w * 0.80) / 2 + 0.22) if acik else w / 2 + 0.32
            kutu('cita', (s * orta, y - 0.20, z), (w * (0.80 if acik else 1.0), 0.20, 0.52), mal2, pah=0.09, rot=(18, 0, 0))
        z += 0.88


def saksi(z, g):
    kutu('saksi', (0, -0.95, z), (2 * g + 1.0, 1.1, 0.95), BAKIR2(), pah=0.18)
    rnd = random.Random(5)
    kaynastir('yesillik', [(-g + 2 * g * i / 8, -1.0 + rnd.uniform(-0.1, 0.1), z + 0.62 + rnd.uniform(-0.1, 0.18), 0.52) for i in range(9)], malzeme('yaprak', '#5fa355', 0.8, r2='#8cc873', aralik=(z, z + 1.3)), aralik=0.09, yumusat=2)
    for i in range(7):
        x = -g + 0.2 + (2 * g - 0.4) * i / 6
        r = ('#ff7d6b', '#fff3dc', '#ffc64a')[i % 3]
        kure('cic', (x, -1.42, z + 0.95 + 0.25 * (i % 2)), (0.40, 0.26, 0.40), malzeme('cic' + r, r, 0.6), C.KOK, seg=20, hal=12)
        kure('gobek', (x, -1.66, z + 0.95 + 0.25 * (i % 2)), 0.13, malzeme('cicg', '#e08a2a', 0.6), C.KOK, seg=12, hal=8)


def kat(tur, isikli):
    def f():
        duvar(0, H, 11 + tur, lambda x, z: x < 4.3 or z < 1.9)
        kusak()
        if tur == 0:
            g, z0, z1 = 3.0, 2.9, 10.3
            P = kemer(g, z0, z1)
            if isikli:
                levha('cam', P, 0.2, ISIK(), C.KOK, y=-0.10, pah=0.03)
                kutu('kayit', (0, -0.28, (z0 + z1) / 2), (0.26, 0.2, z1 - z0), BAKIR(), pah=0.06)
                kutu('kayit2', (0, -0.28, 6.3), (2 * g, 0.2, 0.26), BAKIR(), pah=0.06)
            else:
                levha('ic', P, 0.2, KOYU(), C.KOK, y=-0.05, pah=0.03)
            for s in (-1, 1):
                kepenk_dilim(g, z0, z1, s, YESIL(), YESIL3() if isikli else YESIL2(), -0.28, isikli)
            boru('cerceve', [(x, -0.28, z) for x, z in P[1:]] + [(-g, -0.28, z0)], [0.38] * (len(P)), BAKIR(), C.KOK, n=120, seg=14)
            levha('kilittasi', [(-0.62, z1 - 0.15), (0.62, z1 - 0.15), (0.85, z1 + 1.05), (-0.85, z1 + 1.05)], 0.7, TAS3(), C.KOK, y=-0.30, pah=0.14)
            kutu('denizlik', (0, -0.45, z0 - 0.15), (2 * g + 1.6, 1.0, 0.5), BAKIR(), pah=0.14)
            if isikli:
                saksi(z0 - 0.35, g - 0.1)
        else:
            r, zo = 3.25, 6.5
            if isikli:
                levha('cam', daire(r, x=0, z=zo), 0.2, ISIK(), C.KOK, y=-0.10, pah=0.03)
                for a in (0, 90):
                    kutu('kayit', (0, -0.28, zo), (0.26, 0.2, 2 * r), BAKIR(), pah=0.06, rot=(0, a, 0))
                halka('gobek', (0, -0.30, zo), 0.95, 0.15, BAKIR())
            else:
                levha('ic', daire(r, x=0, z=zo), 0.2, KOYU(), C.KOK, y=-0.05, pah=0.03)
            yar = lambda z: math.sqrt(max(0.0, r * r - (z - zo) ** 2))
            for s in (-1, 1):
                kepenk_dilim(r, zo - r, zo + r, s, YESIL(), YESIL3() if isikli else YESIL2(), -0.28, isikli, yar)
            halka('cerceve', (0, -0.28, zo), r, 0.42, BAKIR())
            for a in (45, 135, 225, 315):
                kure('percin', ((r + 0.02) * math.cos(math.radians(a)), -0.66, zo + r * math.sin(math.radians(a))), 0.20, PARLAK_BAKIR(), C.KOK, seg=16, hal=10)
        cekim(f'kat_{tur}' + ('_isik' if isikli else ''), 304, 138, 152, 122, 2.6, EG)
    return f


def fener(x, z):
    """Kapının iki yanındaki duvar feneri."""
    boru('kol', [(x, 0, z + 1.6), (x, -0.9, z + 1.9), (x, -1.3, z + 1.3)], (0.14, 0.13, 0.12), KOYU(), C.KOK, n=14, seg=10)
    kure('fcam', (x, -1.3, z), (0.62, 0.62, 0.86), malzeme('fcam', '#ffd27a', 0.3, isima=1.2), C.KOK, seg=28, hal=18)
    donel('fsapka', [(0.95, z + 0.62), (0.75, z + 0.95), (0.2, z + 1.4), (0.02, z + 1.45)], BAKIR(), seg=32).location = (x, -1.3, 0)
    donel('falt', [(0.02, z - 1.05), (0.5, z - 1.0), (0.62, z - 0.68), (0.55, z - 0.6)], BAKIR(), seg=32).location = (x, -1.3, 0)


def kat_kapi():
    duvar(0, HK, 31, lambda x, z: x < 5.6 or z < 3, yerde=True)     # yoksa kaidenin altından sarkar
    prizma('taban', sekizgen(1.3), -0.2, 1.9, TABAN(), 0.3)
    prizma('taban2', sekizgen(0.8), 1.8, 2.5, BAKIR(), 0.18)
    g, z1 = 3.7, 11.6
    levha('kapikas', kemer(g + 1.15, -0.1, z1 + 1.15), 1.6, TAS3(), C.KOK, y=-0.75, pah=0.25)
    levha('kapi', kemer(g, 0.0, z1), 0.5, AHSAP(), C.KOK, y=-1.55, pah=0.10)
    for x in (-2.75, -1.85, -0.92, 0.92, 1.85, 2.75):    # tahta araları
        yk = z1 - g + math.sqrt(g * g - x * x) - 0.3
        kutu('ara', (x, -1.80, yk / 2), (0.10, 0.10, yk), AHSAP2(), pah=0.03)
    kutu('orta', (0, -1.82, 5.6), (0.24, 0.16, 11.4), AHSAP2(), pah=0.04)
    for z in (2.6, 7.4):
        for s in (-1, 1):
            boru('mentese', [(s * 3.4, -1.95, z), (s * 2.0, -1.95, z), (s * 1.0, -1.95, z + 0.05)], (0.26, 0.20, 0.10), BAKIR(), C.KOK, n=12, seg=12, yassi=0.6)
    boru('kasa', [(x, -1.60, z) for x, z in kemer(g, 0.0, z1)[1:]] + [(-g, -1.60, 0.0)], [0.34] * (len(kemer(g, 0, z1))), BAKIR(), C.KOK, n=120, seg=14)
    for s in (-1, 1):
        halka('tokmak', (s * 0.75, -2.05, 5.0), 0.42, 0.11, PARLAK_BAKIR(), n=28)
    levha('kilittasi', [(-0.8, z1 + 0.1), (0.8, z1 + 0.1), (1.1, z1 + 1.7), (-1.1, z1 + 1.7)], 2.2, BAKIR(), C.KOK, y=-0.75, pah=0.18)
    for y, w, z in ((-3.4, 12.4, 0.55), (-2.3, 10.6, 1.05)):
        kutu('basamak', (0, y, z / 2 - 0.1), (w, 2.6, z + 0.2), TABAN(), pah=0.2)
    for s in (-1, 1):
        fener(s * 7.0, 7.2)
    cekim('kat_kapi', 326, 152, 163, 144, 2.6, EG)


def balkon():
    """Dayanak: basılan yüzey."""
    prizma('dose', sekizgen(3.4), -1.0, -0.12, BAKIR2(), 0.25)
    prizma('dose2', sekizgen(3.0), -0.40, 0.0, malzeme('dosek', '#c9a878', 0.85), 0.12)
    prizma('dose3', sekizgen(3.75), -0.72, -0.18, BAKIR(), 0.22)
    for x in (-8.6, -3.0, 3.0, 8.6):                     # taşıyıcı kıvrımlar
        P = [(0.0, -0.9), (-3.0, -0.9), (-2.9, -1.5), (-1.7, -2.0), (-0.9, -3.0), (-0.6, -4.2), (0.0, -4.4)]
        o = levha('tasiyici', P[::-1], 0.9, YESIL(), C.KOK, y=0, pah=0.16)
        o.rotation_euler = (math.pi / 2, 0, math.pi / 2)
        o.location = (x, 0, 0)
    cekim('balkon', 366, 66, 183, 14, 2.6, EG)


def balkon_on():
    C_ = sekizgen(3.05)
    yol = [(C_[5][0], C_[5][1] + 1.5), C_[5], C_[0], C_[1], C_[2], (C_[2][0], C_[2][1] + 1.5)]
    for z, r, m in ((2.75, 0.34, BAKIR()), (0.30, 0.22, BAKIR2())):
        for a, b in zip(yol, yol[1:]):
            boru('ray', [(a[0], a[1], z), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z), (b[0], b[1], z)], (r, r, r), m, C.KOK, n=6, seg=14)
    n = 0
    for a, b in zip(yol[1:4], yol[2:5]):
        u = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(2, round(u / 1.75))
        for i in range(k):
            x, y = a[0] + (b[0] - a[0]) * (i + 0.5) / k, a[1] + (b[1] - a[1]) * (i + 0.5) / k
            donel('dik', [(0.10, 0.2), (0.13, 0.7), (0.27, 1.2), (0.13, 1.8), (0.11, 2.7)], YESIL3() if n % 2 else BAKIR(), seg=18).location = (x, y, 0)
            n += 1
    for x, y in (C_[5], C_[0], C_[1], C_[2]):
        kutu('direk', (x, y, 1.6), (0.72, 0.72, 3.2), BAKIR(), pah=0.14)
        kure('top', (x, y, 3.55), 0.52, PARLAK_BAKIR(), C.KOK, seg=28, hal=18)
    cekim('balkon_on', 366, 58, 183, 46, 2.6, EG)


def pervaz():
    """Zıp'ın konduğu çıkıntı; dayanak basılan yüzey."""
    kutu('p', (0, -0.9, -0.48), (11.0, 3.6, 0.80), BAKIR(), pah=0.22)
    kutu('ust', (0, -0.9, -0.10), (10.2, 3.1, 0.24), malzeme('dosek', '#c9a878', 0.85), pah=0.10)
    for x in (-3.4, 3.4):
        P = [(0.0, -0.8), (-2.0, -0.8), (-1.8, -1.3), (-0.8, -1.8), (-0.4, -2.6), (0.0, -2.7)]
        o = levha('tasiyici', P[::-1], 0.8, YESIL(), C.KOK, y=0, pah=0.14)
        o.rotation_euler = (math.pi / 2, 0, math.pi / 2)
        o.location = (x, 0, 0)
    cekim('pervaz', 122, 40, 61, 8, 2.8, EG)


def saat_kat():
    """Boş kadran: rakamlar ile ibreler oyunda yazılır. Göbek ekranda kat tabanından tam 122 px yukarıdadır."""
    duvar(0, HS, 47, lambda x, z: x < 9.6)
    kusak()
    z = 12.2 / CE
    levha('kadranarka', daire(9.7, 96, 0, z), 1.0, BAKIR2(), C.KOK, y=-0.30, pah=0.25)
    levha('kadran', daire(8.9, 96, 0, z), 0.5, KREM(), C.KOK, y=-0.72, pah=0.10)
    halka('cerceve', (0, -0.85, z), 9.15, 0.62, BAKIR(), n=96)
    halka('ince', (0, -0.98, z), 5.55, 0.09, malzeme('inceb', '#d9a77a', 0.6), n=80)
    for i in range(12):
        a = PI2 * i / 12
        kure('percin', (9.15 * math.sin(a), -1.45, z + 9.15 * math.cos(a)), 0.27, PARLAK_BAKIR(), C.KOK, seg=18, hal=12)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b = bos('sus', C.KOK, (sx * 8.4, -0.15, z + sz * 9.1))
            for k in range(3):
                a = math.radians(45 + (k - 1) * 42)
                kure('yaprak', (-sx * 0.0 + sx * 0.55 * math.cos(a), 0, sz * 0.55 * math.sin(a)), (0.85, 0.28, 0.38), YESIL(), b, rot=(0, -math.degrees(math.atan2(sz * math.sin(a), sx * math.cos(a))), 0), seg=24, hal=14)
            kure('g', (0, -0.1, 0), 0.36, BAKIR(), b, seg=18, hal=12)
    cekim('saat_kat', 304, 258, 152, 242, 2.4, EG)


def ibre(kisa):
    def f():
        u, g = (5.0, 0.62) if kisa else (7.2, 0.42)
        P = [(-g * 0.55, -1.5), (g * 0.55, -1.5), (g * 0.7, 0), (g, u * 0.62), (g * 2.1 if kisa else g * 1.7, u * 0.70), (0, u), (-(g * 2.1 if kisa else g * 1.7), u * 0.70), (-g, u * 0.62), (-g * 0.7, 0)]
        levha('ibre', P, 0.4, KOYU(), C.KOK, y=0, pah=0.12)
        if not kisa:
            levha('gobek', daire(1.0, 40), 0.7, BAKIR(), C.KOK, y=-0.1, pah=0.2)
            kure('g', (0, -0.5, 0), 0.42, PARLAK_BAKIR(), C.KOK, seg=24, hal=16)
        cekim('akrep' if kisa else 'yelkovan', 36, 100, 18, 80, 2.4, 0)
    return f


def can_kemeri(y, mal, mal2, kalin):
    ust = HC - 0.4
    P = [(-12.6, ust), (-12.6, 8.8), (-8.4, 8.8)]
    n = 26
    P += [(-8.4 * math.cos(math.pi * i / n), 8.8 + 5.6 * math.sin(math.pi * i / n)) for i in range(1, n)]
    P += [(8.4, 8.8), (12.6, 8.8), (12.6, ust)]
    levha('kemer', P, kalin, mal, C.KOK, y=y, pah=0.18)
    for s in (-1, 1):
        kutu('ayak', (s * 10.5, y, 4.6), (3.6, kalin, 9.6), mal, pah=0.25)
        kutu('baslik', (s * 10.5, y - 0.1, 8.8), (4.5, kalin + 0.8, 0.8), mal2, pah=0.18)
        kutu('kaide', (s * 10.5, y - 0.1, 1.1), (4.5, kalin + 0.8, 0.9), mal2, pah=0.18)


def can_kat():
    """Çan odasının arkası: zemin, arka kemer, çanın kirişi."""
    prizma('zemin', sekizgen(-0.6), -0.6, 0.9, TAS2(), 0.2)
    can_kemeri(12.6, malzeme('tasg', '#cdb48f', 0.85), malzeme('bakirg', '#9a5630', 0.5), 2.0)
    kutu('kiris', (0, 5.0, HC - 1.4), (22, 1.4, 1.5), AHSAP(), pah=0.2)
    for s in (-1, 1):
        kutu('kiris2', (s * 2.6, 5.0, HC - 1.4), (0.9, 1.8, 1.9), BAKIR(), pah=0.14)
    cekim('can_kat', 312, 196, 156, 180, 2.2, EG)


def can_kat_on():
    kusak()
    can_kemeri(1.3, TAS(), BAKIR(), 2.6)
    for s in (-1, 1):
        for y in (4.0, 8.0):
            kutu('yanayak', (s * 13.1, y + 2, 6), (1.6, 2.0, 12.5), TAS2(), pah=0.2)
    levha('kilittasi', [(-0.9, 13.6), (0.9, 13.6), (1.3, 15.9), (-1.3, 15.9)], 3.0, BAKIR(), C.KOK, y=1.1, pah=0.2)
    prizma('ust', sekizgen(0.35), HC - 1.0, HC, TAS3(), 0.2)
    cekim('can_kat_on', 312, 196, 156, 180, 2.2, EG)


def kubbe():
    g = bos('g', C.KOK, (0, 6.5, 0))
    prizma('sacak', sekizgen(1.5), -0.5, 0.7, BAKIR(), 0.3)
    prizma('sacak2', sekizgen(0.8), 0.6, 1.3, YESIL2(), 0.2)
    k8 = lambda a: 1 + 0.030 * abs(math.sin(4 * a)) ** 0.7
    Y = malzeme('kubbe', '#4f9d8a', 0.5, kaplama=0.35, r2='#93d6c3', aralik=(0, 15))
    donel('kubbe', [(14.0, 0.9), (13.9, 2.0), (13.2, 4.4), (11.4, 7.6), (8.2, 10.4), (4.6, 12.4), (2.2, 13.8), (1.35, 15.6), (1.1, 17.2)], Y, g, seg=128, dilim=k8)
    for i in range(8):                                   # bakır kaburgalar
        a = PI2 * i / 8
        P = [(r * math.cos(a), r * math.sin(a), z) for r, z in ((14.1, 1.0), (13.3, 4.4), (11.5, 7.6), (8.3, 10.4), (4.7, 12.4), (2.3, 13.8), (1.4, 15.6))]
        boru('kaburga', P, (0.40, 0.38, 0.36, 0.32, 0.27, 0.22, 0.18), BAKIR(), g, n=50, seg=12)
    donel('bilezik', [(1.0, 16.6), (1.9, 16.9), (1.9, 17.5), (1.0, 17.8)], BAKIR(), g, seg=40)
    kure('top', (0, 0, 19.0), 1.45, PARLAK_BAKIR(), g, seg=40, hal=26)
    boru('mil', [(0, 0, 20), (0, 0, 22), (0, 0, 24.6)], (0.24, 0.2, 0.16), BAKIR2(), g, n=6, seg=12)
    y = -0.2                                             # rüzgâr oku: bulut ve uç
    boru('ok', [(-4.2, y, 23.2), (0, y, 23.2), (4.0, y, 23.2)], (0.20, 0.20, 0.20), BAKIR2(), g, n=6, seg=12)
    levha('uc', [(3.7, 22.2), (5.7, 23.2), (3.7, 24.2)], 0.5, BAKIR(), g, y=y, pah=0.12)
    kaynastir('bulutcuk', [(-3.9, y, 23.7, 0.85), (-3.0, y, 24.2, 0.95), (-2.1, y, 23.7, 0.80), (-3.0, y, 23.4, 1.5, 0.5, 0.6)], PARLAK_BAKIR(), g, aralik=0.09, yumusat=3)
    kure('pencere', (0, -13.75, 4.9), (2.05, 0.8, 2.05), BAKIR(), g, seg=48, hal=30)
    kure('pcam', (0, -14.15, 4.85), (1.45, 0.62, 1.45), malzeme('kcam', '#ffd98c', 0.3, isima=0.7), g, seg=40, hal=24)
    cekim('kubbe', 336, 282, 168, 262, 2.0, EG)


# ---------------------------------------------------------------- çan, şemsiye, dişli, simgeler
def can(gri):
    def f():
        A = malzeme('cang' if gri else 'canb', '#878da3' if gri else '#c46a2e', 0.3, kaplama=0.7, r2='#b9bfd2' if gri else '#f2ad6c', aralik=(-8.4, -1.4), isima=0.03)
        B = malzeme('cang2' if gri else 'canb2', '#71778e' if gri else '#a24f1f', 0.4, kaplama=0.5)
        K_ = malzeme('cang3' if gri else 'canb3', '#c9cede' if gri else '#ffd08c', 0.3, kaplama=0.7)
        donel('govde', [(0.02, -1.25), (0.9, -1.35), (1.75, -2.0), (2.05, -3.2), (2.25, -4.6), (2.75, -6.2), (3.65, -7.5), (3.95, -7.95), (3.75, -8.2), (3.2, -7.9)], A, seg=96)
        donel('ic', [(3.6, -7.85), (3.0, -7.6), (0.02, -7.4)], malzeme('canic', '#4c2412' if not gri else '#4a5064', 0.8), seg=64)
        for z, r in ((-2.55, 1.96), (-6.35, 2.88), (-7.15, 3.42)):
            halka('serit', (0, 0, z), r, 0.13, B, eksen='z', n=72)
        halka('kulp', (0, 0, -0.72), 0.62, 0.24, B, n=40)
        kure('tokmak', (0, -0.3, -8.35), (0.85, 0.85, 0.78), B, C.KOK, seg=32, hal=20)
        P = []
        for k in range(10):
            a, q = math.pi / 2 + PI2 * k / 10, 0.85 if k % 2 == 0 else 0.40
            P.append((q * math.cos(a), q * math.sin(a)))
        o = levha('yildiz', P, 0.35, K_, C.KOK, y=-2.42, pah=0.08, yer=(0, -4.55))
        o.rotation_euler = (math.pi / 2 - 0.16, 0, 0)
        cekim('can_gri' if gri else 'can', 92, 100, 46, 6, 3.2, EG)
    return f


def semsiye_kur(g):
    R = malzeme('sm0', '#5fb3a0', 0.5, kaplama=0.3), malzeme('sm1', '#fff3dc', 0.55, kaplama=0.2)
    n, h = 8, 14
    for d in range(n):
        v, f = [], []
        for i in range(h + 1):
            t = i / h * math.radians(84)
            for j in range(9):
                u = j / 8
                a = PI2 * (d + u) / n + 0.2
                r = 3.0 * math.sin(t) * (1 - 0.055 * math.sin(math.pi * u) * math.sin(t) ** 2)
                v.append((r * math.cos(a), r * math.sin(a), 2.0 + 2.15 * math.cos(t) + 0.32 * math.sin(math.pi * u) * (i / h) ** 3))
        for i in range(h):
            for j in range(8):
                a = i * 9 + j
                f.append((a, a + 1, a + 10, a + 9))
        o = nesne('dilim', v, f, R[d % 2], g)
        o.modifiers.new('kalin', 'SOLIDIFY').thickness = 0.10
    boru('sap', [(0, 0, 4.0), (0, 0, -1.3), (0.05, 0, -1.9), (0.55, 0, -2.25), (1.0, 0, -1.85), (1.02, 0, -1.55)], (0.12, 0.12, 0.17, 0.18, 0.17, 0.15), BAKIR2(), g, n=70, seg=16)
    kure('uc', (0, 0, 4.35), (0.17, 0.17, 0.40), PARLAK_BAKIR(), g, seg=16, hal=12)


def semsiye():
    g = bos('g', C.KOK, (0, 0, -1), (0, 14, 0))
    semsiye_kur(g)
    cekim('semsiye', 78, 78, 39, 44, 3, 4)


def disli():
    P, n = [], 12
    for i in range(n):
        for q, r in ((-0.30, 6.1), (-0.21, 7.5), (0.21, 7.5), (0.30, 6.1)):
            a = PI2 * (i + q) / n
            P.append((r * math.cos(a), r * math.sin(a)))
    levha('dis', P, 1.2, BAKIR(), C.KOK, y=0.4, pah=0.22)
    levha('cukur', daire(4.9), 1.4, malzeme('dislic', '#a35c30', 0.5), C.KOK, y=0.40, pah=0.12)
    halka('cember', (0, -0.35, 0), 4.9, 0.36, PARLAK_BAKIR())
    for i in range(5):
        a = PI2 * i / 5
        kutu('kol', (2.6 * math.cos(a), -0.35, 2.6 * math.sin(a)), (4.6, 0.7, 1.0), BAKIR(), pah=0.2, rot=(0, -math.degrees(a), 0))
    levha('gobek', daire(1.7), 1.6, PARLAK_BAKIR(), C.KOK, y=-0.1, pah=0.25)
    kure('percin', (0, -0.95, 0), 0.7, BAKIR2(), C.KOK, seg=28, hal=18)
    cekim('disli', 160, 160, 80, 80, 2, 0)


def i_esinti():
    R = malzeme('ruzgar', '#ffffff', 0.4, r2='#bfeadd', aralik=(-1.8, 1.8), kaplama=0.4)
    for z, x0, x1, r, yon in ((0.80, -2.0, 0.70, 0.72, 1), (0.05, -1.7, 1.30, 0.58, -1), (-0.95, -2.0, -0.35, 0.48, -1)):
        P = [(x0, 0, z), ((x0 + x1) / 2, 0, z)]
        P += [(x1 + r * math.sin(a), 0, z + yon * (r - r * math.cos(a))) for a in (math.radians(q) for q in range(0, 281, 35))]
        boru('r', P, [0.10, 0.26] + [0.29 - 0.020 * i for i in range(len(P) - 2)], R, C.KOK, n=90, seg=16)
    cekim('i_esinti', 48, 48, 24, 25, 4, 0)


def halat_topu(eb, o=1.0):
    """Sarılmış halat halkası."""
    for i, (dy, r) in enumerate(((0.0, 1.35), (-0.30, 1.42), (-0.60, 1.35), (-0.15, 1.02), (-0.48, 1.02))):
        n = 60
        P = [(o * r * math.cos(PI2 * k / n), o * dy, o * r * math.sin(PI2 * k / n)) for k in range(n + 1)]
        boru('halka', P, [o * 0.21] * (n + 1), IP(), eb, n=150, seg=12, kabart=lambda t, a: 1 + 0.13 * math.cos(3 * a + PI2 * 20 * t))
    boru('dugum', [(-0.1 * o, -0.75 * o, 1.75 * o), (0, -0.95 * o, 1.2 * o), (0.05 * o, -0.75 * o, 0.65 * o)], [0.30 * o] * 3, IP2(), eb, n=16, seg=14)


def i_halat():
    halat_topu(bos('h', C.KOK, (0, 0, 0.12)), 1.0)
    boru('uc', [(0.9, -0.3, -1.0), (1.3, -0.4, -1.5), (1.9, -0.4, -1.55)], (0.2, 0.2, 0.22), IP(), C.KOK, n=20, seg=12)
    cekim('i_halat', 48, 48, 24, 25, 4, 0)


# ---------------------------------------------------------------- Tırmanan Zıp: omuzda halat, alında kafa lambası
def donat(kok):
    bas = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'bas')
    gov = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'govde')

    def cap(z, pay):
        return (1.30 + pay) * math.sqrt(max(0.0, 1 - ((z - 1.02) / 1.14) ** 2))
    P = []
    for i in range(41):
        a = PI2 * i / 40
        z = 1.42 + 0.30 * math.cos(a)
        P.append((0.05 + cap(z, 0.07) * math.cos(a), cap(z, 0.07) * math.sin(a), z))
    boru('kayis', P, [0.15] * 41, KOYU(), bas, n=90, seg=12, yassi=0.55)
    e = bos('lamba', bas, (0.05 + cap(1.74, 0.02), 0, 1.80), (0, 48, 0))      # yerel z ileri bakar
    donel('l', [(0.50, -0.05), (0.56, 0.12), (0.56, 0.38), (0.44, 0.46)], BAKIR(), e, seg=40)
    kure('mercek', (0, 0, 0.36), (0.44, 0.44, 0.24), malzeme('lisik', '#ffe9a0', 0.2, isima=1.25, kaplama=0.6), e, seg=36, hal=20)
    t = math.radians(52)
    for k in (-1, 0, 1):                                 # çapraz halat
        o, L_ = 0.20 * k, []
        for i in range(49):
            a = PI2 * i / 48
            u, w = 1.10 * math.cos(a), 1.20 * math.sin(a)
            L_.append((0.03 + u, w * math.cos(t) + o * math.sin(t), 1.42 - w * math.sin(t) + o * math.cos(t)))
        boru('capraz', L_, [0.125] * 49, IP() if k else IP2(), gov, n=130, seg=10, kabart=lambda q, a: 1 + 0.12 * math.cos(3 * a + PI2 * 16 * q))
    h = bos('kalca', gov, (0.10, -1.02, 0.95), (0, 0, 8))
    halat_topu(h, 0.40)
    return bas, gov


def zip_kare(ad, poz, donuk=K.DONUK, sem=None):
    def f():
        kok = sincap('zip', poz, donuk)
        donat(kok)
        kok.scale = (K.BOY * ZO,) * 3
        if sem is not None:
            g = bos('sem', C.KOK, (1.95, -0.35, 5.35), (0, sem, 0))      # sap, kaldırdığı elin içinden geçer
            g.scale = (1.16 * ZO,) * 3
            semsiye_kur(g)
            cekim(ad, 122, 160, 58, 152, 2.8, EG)
        else:
            cekim(ad, 100, 104, 56, 97, 3, EG)
    return ad, f


def zipler():
    P = K.kareler()
    L = [zip_kare(f'zip_dur_{i}', P[f'dur_{k}']) for i, k in enumerate((0, 2, 4, 6))]
    dusun = K.poz(ezil=0.99, bas=(9, 5, 0), bas_yer=(-0.02, 0), el_l=(1.28, 0.42, 2.28), el_r=(0.70, 0.62, 1.30), kuyruk=-0.4, kulak=-8, atki=1.4, atki_kalk=0.2)
    L += [zip_kare('zip_dusun', dusun), zip_kare('zip_sicra', P['yukari']), zip_kare('zip_tepe', P['tepe']), zip_kare('zip_kon', P['asagi'])]
    L += [zip_kare(f'zip_sevinc_{i}', P[f'sevinc_{k}']) for i, k in enumerate((0, 1, 3, 4))]
    for i in range(2):                                   # şemsiyeyle süzülme: iki el sapta, ayaklar sallanır
        a = math.pi * i
        L.append(zip_kare(f'zip_semsiye_{i}', K.poz(kalca=0.45, egil=-3 + 5 * i, ezil=1.04, bas=(0, 7, 0), ayak_l=(0.35 - 0.45 * i, 0.30 + 0.2 * i, 14 - 26 * i), ayak_r=(-0.15 + 0.45 * i, 0.52 - 0.2 * i, -14 + 26 * i),
                                                    el_l=(-0.10 - 0.25 * i, 1.55, 2.25 + 0.3 * i), el_r=(1.05, 1.00, 3.00), kuyruk=0.6 * math.cos(a), kuyruk_yat=-0.25, kulak=16, atki=2 + a, atki_kalk=1.5, agiz='acik'), sem=-14 + 5 * i))
    ip = (K.poz(ezil=1.08, bas=(0, 16, 0), ayak_l=(0.22, 0.10, -14), ayak_r=(-0.22, 0.12, -14), el_l=(1.50, -0.60, 2.75), el_r=(1.15, 1.20, 3.15), kuyruk=-0.4, kulak=-10, atki=0.6, atki_kalk=0.4, agiz='acik'),
          K.poz(ezil=0.86, egil=8, bas=(0, 4, 0), ayak_l=(0.35, 0, 0), ayak_r=(-0.30, 0, 0), el_l=(1.50, -0.55, 1.50), el_r=(1.35, 0.90, 1.95), kuyruk=0.7, kulak=14, atki=2.6, atki_kalk=1.2, goz='mutlu', agiz='acik'))
    return L + [zip_kare(f'zip_ip_{i}', p) for i, p in enumerate(ip)]


# ---------------------------------------------------------------- kasaba ve meydan
def ev(x, y, z, o, duv, dam, tur, gece, don=0):
    """Dar, yüksek kasaba evi. tur 0: beşik çatı, 1: kubbeli yuvarlak, 2: kırma çatı."""
    b = bos('ev', C.KOK, (x, y, z), (0, 0, don))
    b.scale = (o,) * 3
    D, T = malzeme('evd' + duv, duv, 0.8), malzeme('evt' + dam, dam, 0.6, kaplama=0.15)
    CAM = malzeme('evcg', '#ffb347', 0.5, isima=1.25) if gece else malzeme('evcd', '#8fc4d8', 0.2, kaplama=0.7, r2='#cfeaf2', aralik=(0, 8))
    PER = malzeme('evp', '#fff3dc', 0.7)
    if tur == 1:
        donel('duvar', [(2.7, -1), (2.7, 0), (2.65, 7.4), (2.65, 8.2)], D, b, seg=48)
        donel('sacak', [(2.6, 7.9), (3.15, 8.0), (3.15, 8.5), (2.6, 8.6)], malzeme('evb', '#c77b45', 0.4, kaplama=0.4), b, seg=48)
        donel('kubbe', [(2.95, 8.4), (2.85, 9.6), (2.1, 11.1), (0.9, 12.0), (0.15, 12.9), (0.02, 13.6)], T, b, seg=48)
        on = -2.68
        P = [(0, 5.6), (0, 2.0)]
        for x_, z_ in P:
            kure('cam', (x_, on + 0.35, z_), (0.78, 0.5, 1.05), CAM, b, seg=28, hal=18)
        return
    g, h = (6.2, 6.6) if tur == 0 else (5.0, 8.6)
    kutu('duvar', (0, 0, h / 2 - 0.5), (g, 4.4, h + 1), D, b, pah=0.10)
    if tur == 0:
        levha('alin', [(-g / 2, h - 0.2), (g / 2, h - 0.2), (0, h + 2.9)], 4.3, D, b, pah=0.06)
        for s in (-1, 1):
            a = math.degrees(math.atan2(3.1, g / 2))
            kutu('dam', (s * (g / 4 + 0.22), -0.05, h + 1.42), (math.hypot(g / 2, 3.1) + 0.9, 5.2, 0.42), T, b, pah=0.14, rot=(0, s * a, 0))
        kure('tepecam', (0, -2.16, h + 0.75), (0.55, 0.14, 0.55), CAM, b, seg=24, hal=14)
    else:
        kutu('sacak', (0, 0, h + 0.05), (g + 0.9, 5.3, 0.5), T, b, pah=0.15)
        v = [(-g / 2 - 0.2, -2.5, h + 0.2), (g / 2 + 0.2, -2.5, h + 0.2), (g / 2 + 0.2, 2.5, h + 0.2), (-g / 2 - 0.2, 2.5, h + 0.2), (-0.7, 0, h + 3.4), (0.7, 0, h + 3.4)]
        c = nesne('kirma', v, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)], T, b)
        m = c.modifiers.new('pah', 'BEVEL')
        m.width, m.segments, m.harden_normals = 0.14, 3, True
    kutu('baca', (g * 0.26, 0.7, h + 2.5), (0.95, 0.95, 2.4), malzeme('evbaca', '#b8694a', 0.8), b, pah=0.08)
    kutu('bacab', (g * 0.26, 0.7, h + 3.75), (1.25, 1.25, 0.4), PER, b, pah=0.08)
    X = (-g * 0.27, g * 0.27)
    for z_ in ((4.9,) if tur == 0 else (6.6, 3.9)):
        for x_ in X:
            kutu('per', (x_, -2.22, z_), (1.55, 0.14, 1.75), PER, b, pah=0.05)
            kutu('cam', (x_, -2.30, z_), (1.15, 0.10, 1.35), CAM, b, pah=0.03)
            kutu('kay', (x_, -2.37, z_), (0.10, 0.05, 1.35), PER, b, pah=0.02)
    kutu('kapi', (X[0] if tur == 0 else 0, -2.24, 1.25), (1.5, 0.2, 2.9), T, b, pah=0.12)
    kutu('kcam', (X[1], -2.26, 1.7), (1.5, 0.12, 1.3), CAM, b, pah=0.05) if tur == 0 else None


def kasaba(gece):
    def f():
        rnd = random.Random(12)
        for n, y, r, bas, z in ((8, 60, 17, 0.42, -1), (9, 34, 15, 0.26, -2.5)):
            TP = malzeme(f'tepe{n}', '#a9cf9a' if n == 8 else '#8fc07f', 0.9, r2='#cfe6bd', aralik=(-3, 6))
            for i in range(n):
                x = -84 + 168 * (i + rnd.uniform(0.2, 0.8)) / n
                kure('tepe', (x, y, z), (r * rnd.uniform(1.0, 1.35), r * 0.5, r * bas * rnd.uniform(0.85, 1.2)), TP, C.KOK, seg=64, hal=36)
        kutu('taban', (0, 10, -8), (190, 40, 16), malzeme('ktaban', '#a8c98a', 0.9), pah=0.3)
        DUV = ('#f6e0b8', '#f3c9a5', '#e9d5e0', '#cfe3dc', '#f9efd9', '#f0b99a')
        DAM = ('#cf6a45', '#6fb7a4', '#b9553c', '#4f8f9f', '#c98a3d')
        i = 0
        for y, o, n, z in ((22, 1.02, 15, 1.4), (5, 1.18, 13, -0.6)):
            for k in range(n):
                x = -72 + 144 * (k + (0.5 if y > 10 else 0.42) + rnd.uniform(-0.12, 0.12)) / n
                ev(x, y + rnd.uniform(-1, 1), z, o * rnd.uniform(0.92, 1.1), DUV[(i * 5 + i // 3) % 6], DAM[(i * 3 + i // 4) % 5], (0, 2, 0, 1, 2, 0, 2)[i % 7], gece, rnd.uniform(-7, 7))
                i += 1
        GV, YP = malzeme('agacgv', '#8a5a38', 0.85), (malzeme('agacy1', '#6fae5c', 0.8, r2='#9fd382', aralik=(0, 6)), malzeme('agacy2', '#57a08a', 0.8, r2='#8fcfb0', aralik=(0, 6)))
        for k in range(17):
            x = -74 + 148 * (k + rnd.uniform(0.2, 0.8)) / 17
            C.agac(x, 0.5 + rnd.uniform(-1, 1), 0, rnd.uniform(1.5, 2.3), GV, YP[k % 2], rnd, kok=0.8)
        L_ = bpy.data.lights
        renkler = [tuple(L_[a].color) for a in ('ana', 'dolgu', 'arka')]
        if gece:
            for a, r in (('ana', '#6f88ff'), ('dolgu', '#6a7cf0'), ('arka', '#9fb2ff')):
                L_[a].color = renk(r)[:3]
        geri = isik_ayari(0.30, 0.26, 0.20, 0.22) if gece else isik_ayari(0.80, 0.62, 0.7, 0.85)
        cekim('kasaba_gece' if gece else 'kasaba_gunduz', 1536, 260, 768, 226, 1.2, 7)
        geri()
        for a, c in zip(('ana', 'dolgu', 'arka'), renkler):
            L_[a].color = c
    return f


def meydan():
    """Kulenin önündeki taş döşeli meydan: 480 px'te bir yinelenen şerit; dayanak basılan çizgi."""
    T = 48.0
    rnd = random.Random(7)
    kutu('dose', (0, 6, -0.9), (T + 40, 16, 1.6), malzeme('derz', '#b59f7f', 0.9), pah=0.05)
    R = [malzeme(f'tasd{i}', r, 0.8) for i, r in enumerate(('#d8c6a6', '#cbb591', '#e3d4b8', '#d2bd9a'))]
    x, i = -T / 2, 0
    while x < T / 2 - 0.1:
        g = min(rnd.uniform(2.6, 4.2), T / 2 - x)
        if T / 2 - x - g < 1.6:
            g = T / 2 - x
        for xx in C.tekrar(T, x + g / 2):
            kutu('tas', (xx, -1.6, -0.72), (g - 0.18, 1.6, 1.42), R[i % 4], pah=0.24)
        x, i = x + g, i + 1
    CIM = malzeme('cim', '#5f9f57', 0.8, r2='#93cc74', aralik=(-7, -1.6))
    n, KU = 15, []                                       # öndeki çimen: kabarık kenar
    for k in range(n):
        x = -T / 2 + T * (k + 0.5) / n
        q, d = rnd.uniform(0.9, 1.25), rnd.uniform(-0.15, 0.2)
        KU += [(xx, -3.4 + d, -3.2, 2.7 * q, 1.5, 1.75 * q) for xx in C.tekrar(T, x, 8)]
    kaynastir('cim', KU + [(xx, -3.2, -6.0, 2.6, 1.7, 3.2) for xx in (i * 2.0 - 34 for i in range(35))], CIM, aralik=0.22, yumusat=8, seg=28, hal=18)
    kutu('cimalt', (0, -2.6, -9.6), (T + 40, 3.0, 9.0), CIM, pah=0.1)
    kutu('gol', (0, -1.7, -2.4), (T + 40, 1.0, 2.6), malzeme('derz2', '#8f7a5c', 0.9), pah=0.05)
    for k in range(11):
        x = -T / 2 + T * (k + rnd.uniform(0.15, 0.85)) / 11
        r, z = ('#ff7d6b', '#fff3dc', '#ffc64a', '#b8a2f0')[k % 4], rnd.uniform(-5.6, -2.2)
        for xx in C.tekrar(T, x, 3):
            for j in range(5):
                a = PI2 * j / 5
                kure('yap', (xx + 0.42 * math.cos(a), -5.2, z + 0.42 * math.sin(a)), (0.34, 0.14, 0.34), malzeme('mc' + r, r, 0.6), C.KOK, seg=16, hal=10)
            kure('g', (xx, -5.36, z), 0.26, malzeme('mcg', '#e08a2a', 0.6), C.KOK, seg=14, hal=10)
    geri = isik_ayari(0.85, 0.7, 0.8, 0.9)
    cekim('meydan', 480, 96, 240, 12, 2, EG)
    geri()


ISLER = [('kat_0', kat(0, False)), ('kat_1', kat(1, False)), ('kat_0_isik', kat(0, True)), ('kat_1_isik', kat(1, True)), ('kat_kapi', kat_kapi),
         ('balkon', balkon), ('balkon_on', balkon_on), ('pervaz', pervaz), ('saat_kat', saat_kat), ('akrep', ibre(True)), ('yelkovan', ibre(False)),
         ('can_kat', can_kat), ('can_kat_on', can_kat_on), ('kubbe', kubbe), ('can', can(False)), ('can_gri', can(True)), ('semsiye', semsiye), ('disli', disli),
         ('i_esinti', i_esinti), ('i_halat', i_halat)] + zipler() + [('kasaba_gece', kasaba(True)), ('kasaba_gunduz', kasaba(False)), ('meydan', meydan)]

if __name__ == '__main__':
    calistir(ISLER)
