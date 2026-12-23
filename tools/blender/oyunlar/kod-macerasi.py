"""Kod Macerası: dalgıç robot Köpük, altı kum dünyasının kareleri, engeller, inci, sandık, akıntı oluğu, istiridye kapısı, hazineler, deniz dibi (bkz. arac.py).

Ölçü: oyunda bir kare KARE_G x KARE_Y çizim pikselidir (tepeden 48° bakış). Karelerin dayanak noktası üst yüzün ortası,
ayaktaki parçalarınki bastıkları yerdir. Ayaktakiler daha alçak açıdan çekilir (30-38°): yüzleri ve boyları okunur.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

COS, SIN, PI2 = math.cos, math.sin, 2 * math.pi
EG = 48                                       # karelerin bakış açısı
KG, KD = 7.2, 5.4 / SIN(math.radians(48))     # bir karenin eni ve derinliği (birim); ekranda 72 x 54
SARI = lambda: malzeme('ksari', '#ffb81c', 0.32, kaplama=0.7, r2='#ffd34a', aralik=(-1.8, 2.0), isima=0.04)
LACI = lambda: malzeme('klaci', '#1f4a68', 0.4, kaplama=0.5)
MERC = lambda: malzeme('kmerc', '#ff6a55', 0.35, kaplama=0.5)
BEYAZ = lambda: malzeme('kbeyaz', '#ffffff', 0.35, kaplama=0.4)
CAM = lambda: malzeme('kcam', '#8fe0f0', 0.12, kaplama=0.9, isima=0.20)
SIYAH = lambda: malzeme('ksiyah', '#17263a', 0.14, kaplama=0.8)
PARLAK = lambda: malzeme('kparlak', '#ffffff', 0.2, isima=1.0)
METAL = lambda: malzeme('kmetal', '#eaf2f7', 0.25, kaplama=0.7)


def isikli(f, e, **isik):
    """Yukarı bakan yüzler güneşi dik alır: zemin ve eşyalar daha kısık pozla (e), daha yandan ışıkla çekilir; renk solmaz, kabartı okunur."""
    def g():
        v, geri = bpy.context.scene.view_settings, isik_ayari(**isik)
        v.exposure = e
        try:
            f()
        finally:
            v.exposure = 0
            geri()
    return g


ZEMIN_ISIK = dict(ana=1.05, dolgu=0.5, arka=0.25, dunya=0.75)
ESYA_ISIK = dict(ana=1.0, dolgu=0.8, arka=0.7, dunya=0.85)


def halka(eb, yer, R, r, mal, rot=(0, 0, 0), n=56, m=16, yassi=1.0):
    """Simit; rot (0,0,0) iken ekseni y'dir (yüzü bize bakar)."""
    v, f = [], []
    for i in range(n):
        a = PI2 * i / n
        for j in range(m):
            b = PI2 * j / m
            q = R + r * COS(b)
            v.append((q * COS(a), r * SIN(b) * yassi, q * SIN(a)))
    for i in range(n):
        for j in range(m):
            f.append((i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m))
    o = nesne('halka', v, f, mal, eb)
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


# ---------------------------------------------------------------- Köpük
DON = {'on': 0, 'yan': 54, 'arka': 180}


def kopuk_kur(yon='on', faz=None, goz='acik', agiz='gul', kol='yan', egil=0.0, kalk=0.0, bas=(0, 0), per=0.0, cok=0.0):
    """faz: yürüyüş evresi 0..1 (None = durur). kol: yan | yukari | one. egil: gövdenin öne/arkaya eğimi. kalk: yerden yükseklik."""
    kok = bos('kopuk', C.KOK, (0, 0, kalk), (0, 0, DON[yon]))
    sallan = 0.0
    adim = {-1: (0.0, 0.0, 0.0), 1: (0.0, 0.0, 0.0)}
    if faz is not None:
        for s, q in ((-1, faz), (1, faz + 0.5)):
            c, k = COS(PI2 * q), max(0.0, SIN(PI2 * q))
            adim[s] = (-0.95 * c, 0.75 * k, -22 * k + 8 * c)
        sallan = 0.16 * abs(SIN(PI2 * faz))
    # bacaklar: lacivert paçalar, mercan rengi palet ayakkabılar
    for s in (-1, 1):
        y, z, a = adim[s]
        boru('bacak', [(s * 0.80, 0.05, 1.75 + sallan), (s * 0.86, y * 0.5, 1.25 + z * 0.5), (s * 0.90, y, 0.62 + z)], (0.50, 0.46, 0.46), LACI(), kok, n=12, seg=20)
        p = bos('palet', kok, (s * 0.94, y, 0.36 + z), (a, 0, s * 9))
        kure('ayk', (0, -0.18, 0.04), (0.68, 0.98, 0.46), MERC(), p, sekil=lambda x, y_, z_: (x * (1 + 0.16 * max(0, -y_)), y_, max(z_, -0.62) * (1 - 0.28 * max(0, -y_))), seg=32, hal=20)
        kure('uc', (0, -0.98, -0.08), (0.62, 0.26, 0.24), BEYAZ(), p, seg=24, hal=14)
    g = bos('govde', kok, (0, 0, 1.55 + sallan - cok), (egil, 0, 0))
    # gövde: tombul sarı kazan, beyaz karın göstergesi, lacivert kuşak
    kure('gov', (0, 0, 1.10), (1.78, 1.55, 1.50), SARI(), g, sekil=lambda x, y, z: (x * (1 + 0.06 * -z), y * (1 + 0.06 * -z), z), seg=56, hal=36)
    halka(g, (0, 0, 0.42), 1.62, 0.17, LACI(), rot=(90, 0, 0)).scale = (1, 1, 0.89)
    kure('gos', (0, -1.42, 1.18), (0.66, 0.24, 0.62), METAL(), g, rot=(6, 0, 0), seg=32, hal=20)
    kure('gos2', (0, -1.60, 1.20), (0.44, 0.12, 0.41), malzeme('kgos', '#5fd6e6', 0.15, kaplama=0.8, isima=0.35), g, rot=(6, 0, 0), seg=28, hal=16)
    # sırt pervanesi: koruma halkası + üç mercan kanat
    p = bos('perv', g, (0, 1.62, 1.35), (-4, 0, 0))
    kure('hub', (0, -0.10, 0), (0.52, 0.62, 0.52), LACI(), p, seg=24, hal=16)
    halka(p, (0, 0.42, 0), 1.18, 0.15, METAL())
    for i in range(3):
        k = bos('kn', p, (0, 0.42, 0), (0, per + 120 * i, 0))
        kure('kanat', (0, 0, 0.62), (0.34, 0.12, 0.52), MERC(), k, rot=(0, 0, 28), seg=20, hal=14)
    kure('hub2', (0, 0.52, 0), (0.26, 0.24, 0.26), SARI(), p, seg=20, hal=12)
    # kollar
    for s in (-1, 1):
        sal = 0.0 if faz is None else -adim[s][0] * 0.75
        if kol == 'yukari':
            P = [(s * 1.55, -0.1, 1.75), (s * 2.35, -0.25, 2.35), (s * 2.55, -0.35, 3.35)]
        elif kol == 'one':
            P = [(s * 1.50, -0.3, 1.70), (s * 1.70, -1.25, 1.75), (s * 0.95, -2.05, 2.05)]
        elif kol == 'agiz':
            P = [(s * 1.50, -0.3, 1.70), (s * 2.05, -1.25, 1.95), (s * 1.75, -1.95, 2.75)]
        else:
            P = [(s * 1.55, -0.05, 1.70), (s * 2.12, sal * 0.5 - 0.1, 1.15), (s * 2.10, sal - 0.3, 0.45)]
        boru('kol', P, (0.36, 0.33, 0.33), LACI(), g, n=14, seg=18)
        kure('el', P[-1], (0.47, 0.47, 0.47), SARI(), g, seg=24, hal=16)
        halkay = Vector(P[-1]) * 0.7 + Vector(P[-2]) * 0.3
        kure('bilek', halkay, 0.42, BEYAZ(), g, seg=20, hal=14)
    # başlık: yuvarlak sarı kask, beyaz çerçeveli geniş cam, iki yanda cıvatalı kapak, tepede mercan toplu anten
    b = bos('bas', g, (0, -0.05, 2.35), (bas[0], bas[1], 0))
    halka(b, (0, 0, 0.12), 1.36, 0.26, LACI(), rot=(90, 0, 0))
    kure('kask', (0, 0.10, 1.95), (2.32, 2.22, 2.12), SARI(), b, seg=72, hal=48)
    yz = bos('yuz', b, (0, 0.10, 1.95), (-13, 0, 0))
    halka(yz, (0, -1.46, 0), 1.60, 0.23, METAL(), yassi=0.9).scale = (1.05, 1, 0.92)
    kure('cam', (0, -1.16, 0), (1.72, 1.16, 1.52), CAM(), yz, seg=56, hal=36)
    for s in (-1, 1):
        x, y, z = s * 0.66, -2.12, 0.08
        if goz == 'acik':
            kure('g', (x, y, z), (0.41, 0.20, 0.58), SIYAH(), yz, rot=(0, 0, s * 15), seg=28, hal=20)
            kure('p', (x - 0.11, y - 0.19, z + 0.23), (0.155, 0.06, 0.175), PARLAK(), yz, seg=14, hal=10)
            kure('p2', (x + 0.12, y - 0.17, z - 0.20), (0.065, 0.04, 0.075), PARLAK(), yz, seg=12, hal=8)
        elif goz == 'kirp':
            boru('g', [(x - 0.30, y + 0.02, z + 0.02), (x, y - 0.12, z - 0.10), (x + 0.30, y + 0.02, z + 0.02)], (0.05, 0.085, 0.05), SIYAH(), yz, n=14, seg=10)
        elif goz == 'mutlu':
            boru('g', [(x - 0.34, y + 0.04, z - 0.14), (x, y - 0.12, z + 0.24), (x + 0.34, y + 0.04, z - 0.14)], (0.07, 0.115, 0.07), SIYAH(), yz, n=16, seg=10)
        elif goz == 'saskin':
            kure('ga', (x * 1.02, y + 0.03, z + 0.06), (0.56, 0.20, 0.66), PARLAK(), yz, rot=(0, 0, s * 15), seg=28, hal=20)
            kure('g', (x * 0.94, y - 0.13, z + 0.02), (0.26, 0.12, 0.31), SIYAH(), yz, seg=20, hal=14)
            kure('p', (x * 0.98 - 0.06, y - 0.23, z + 0.10), 0.065, PARLAK(), yz, seg=10, hal=8)
        kure('al', (s * 1.06, -1.98, -0.46), (0.24, 0.10, 0.15), malzeme('kallik', '#ff9fb0', 0.6, isima=0.12), yz, rot=(0, 0, s * 30), seg=18, hal=12)
        kap = bos('kap', b, (s * 2.16, 0.18, 1.90), (0, 0, s * 90))
        kure('kapak', (0, 0, 0), (0.66, 0.34, 0.66), LACI(), kap, seg=32, hal=18)
        kure('civ', (0, -0.28, 0), (0.30, 0.14, 0.30), METAL(), kap, seg=20, hal=12)
    ay = -2.20
    if agiz == 'gul':
        boru('ag', [(-0.26, ay + 0.02, -0.42), (0, ay - 0.05, -0.56), (0.26, ay + 0.02, -0.42)], (0.045, 0.075, 0.045), SIYAH(), yz, n=14, seg=10)
    elif agiz == 'acik':
        kure('ag', (0, ay + 0.02, -0.40), (0.34, 0.14, 0.34), malzeme('kagiz', '#8a2438', 0.5), yz, sekil=lambda x, y, z: (x, y, min(z, 0.18)), seg=24, hal=16)
        kure('dil', (0, ay - 0.06, -0.60), (0.19, 0.08, 0.12), malzeme('kdil', '#ff8592', 0.4), yz, seg=16, hal=10)
    elif agiz == 'o':
        kure('ag', (0, ay + 0.02, -0.56), (0.17, 0.10, 0.20), malzeme('kagiz', '#8a2438', 0.5), yz, seg=20, hal=14)
    # anten: yürürken geriye yaylanır
    sal = 0.0 if faz is None else 0.10 * SIN(PI2 * 2 * faz)
    boru('ant', [(0, 0.15, 3.95), (0, 0.22, 4.45), (0, 0.36 + sal, 4.95)], (0.13, 0.10, 0.09), LACI(), b, n=10, seg=14)
    kure('anttop', (0, 0.40 + sal, 5.10), 0.34, MERC(), b, seg=24, hal=16)
    return kok


def kopuk(ad, **k):
    def f():
        kopuk_kur(**k)
        cekim(ad, 80, 104, 40, 89, 3, 30)
    return ad, f


def kopukler():
    L = []
    for y in ('on', 'yan', 'arka'):
        L += [kopuk(f'{y}_dur', yon=y)]
        n = 8 if y == 'yan' else 4                      # önden ve arkadan ikinci yarı birincinin aynasıdır
        L += [kopuk(f'{y}_yuru_{i}', yon=y, faz=i / 8, per=15 * i, bas=(3, 0)) for i in range(n)]
    L += [kopuk('on_kirp', yon='on', goz='kirp'), kopuk('yan_kirp', yon='yan', goz='kirp')]
    L += [kopuk('bip_0', yon='on', goz='saskin', agiz='o', kol='agiz', egil=-9, bas=(-6, 0)), kopuk('bip_1', yon='on', goz='saskin', agiz='o', kol='agiz', egil=3, cok=0.22, bas=(5, 0))]
    L += [kopuk('topla', yon='on', goz='mutlu', agiz='acik', kol='yukari')]
    L += [kopuk('sevinc_0', yon='on', goz='mutlu', agiz='acik', kol='yukari', cok=0.30), kopuk('sevinc_1', yon='on', goz='mutlu', agiz='acik', kol='yukari', kalk=0.0, bas=(-6, 7), per=40),
          kopuk('sevinc_2', yon='on', goz='mutlu', agiz='acik', kol='yukari', kalk=0.0, bas=(-6, -7), per=80)]
    return L


# ---------------------------------------------------------------- zemin kareleri
# dünya: (açık ton, koyu ton, yan yüz, kabartı)
KARE = {
    1: (('#fbe9bf', '#f4dca9'), '#d9ae6d', 'kum'), 2: (('#fde4d6', '#f8d2c2'), '#d99a86', 'kum'), 3: (('#fae4ae', '#f2d594'), '#cf9f58', 'dalga'),
    4: (('#dff3e4', '#c8e8dc'), '#7dbcae', 'kum'), 5: (('#ece4f8', '#dccff0'), '#a690cf', 'kum'), 6: (('#e2dcfa', '#cfc5f2'), '#8f82cc', 'pul'),
}


def yuzey(g, d, kal, boz, mal, yan, r=0.75, pah=0.30, adim=0.12, eb=None):
    """Üstü kabartılı, köşeleri yuvarlak kum levhası. boz(x, y) → yükseklik. Üst yüz ve yan yüz ayrı malzeme."""
    nx, ny = round(g / adim), round(d / adim)
    v, f = [], []
    def ic(x, y):                                   # kenardan içeri uzaklık (yuvarlak köşeli dikdörtgen)
        qx, qy = abs(x) - (g / 2 - r), abs(y) - (d / 2 - r)
        return r - (math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0))
    def kis(x, y):                                  # dışarı taşan noktayı yuvarlak kenara çek
        qx, qy = abs(x) - (g / 2 - r), abs(y) - (d / 2 - r)
        if qx > 0 and qy > 0:
            u = math.hypot(qx, qy)
            if u > r:
                x, y = math.copysign(g / 2 - r + qx * r / u, x), math.copysign(d / 2 - r + qy * r / u, y)
        return x, y
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = kis(-g / 2 + g * i / nx, -d / 2 + d * j / ny)
            e = max(0.0, min(pah, ic(x, y)))
            z = -pah + math.sqrt(max(0.0, pah * pah - (pah - e) ** 2))
            v.append((x, y, z + boz(x, y) * min(1, max(0, ic(x, y)) / 0.9)))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    ust = nesne('ust', v, f, mal, eb or C.KOK)
    n, P = 12, []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            P.append((cx * (g / 2 - r) + r * COS(a), cy * (d / 2 - r) + r * SIN(a)))
    m = len(P)
    vv = [(x, y, -pah + 0.02) for x, y in P] + [(x * 0.985, y * 0.985, -kal) for x, y in P]
    nesne('yan', vv, [(i, i + m, (i + 1) % m + m, (i + 1) % m) for i in range(m)], yan, eb or C.KOK)
    return ust


def kare(w, t):
    def f():
        (acik, koyu), yan, tur = KARE[w]
        r = acik if t == 0 else koyu
        rnd = random.Random(w * 10 + t)
        T = [(rnd.uniform(-3, 3), rnd.uniform(-3, 3), rnd.uniform(0.7, 1.6), rnd.uniform(-0.10, 0.12)) for _ in range(9)]
        def boz(x, y):
            z = sum(h * math.exp(-((x - a) ** 2 + (y - b) ** 2) / (q * q)) for a, b, q, h in T)
            if tur == 'dalga':
                z += 0.13 * SIN(2.6 * y + 0.7 * SIN(0.85 * x + 1.3 * t) + 2.1 * t)
            elif tur == 'pul':
                z += 0.06 * SIN(1.7 * x + 0.8 * SIN(y)) * SIN(1.9 * y + t)
            else:
                z += 0.055 * SIN(1.6 * y + 0.9 * SIN(0.8 * x + 2 * t) + t)
            return z
        M_ = malzeme(f'kum{w}{t}', r, 0.92, gurultu=0.035, gurultu_olcek=5.0)
        yuzey(KG - 0.16, KD - 0.16, 1.9, boz, M_, malzeme(f'kumyan{w}', yan, 0.9))
        for _ in range(3 if t == 0 else 4):             # birkaç çakıl: kum olduğu anlaşılsın, göze batmasın
            x, y = rnd.uniform(-2.9, 2.9), rnd.uniform(-2.9, 2.9)
            kure('cakil', (x, y, boz(x, y) + 0.01), (rnd.uniform(0.10, 0.17), rnd.uniform(0.09, 0.14), 0.07), malzeme(f'cakil{w}', koyu if t == 0 else acik, 0.8), C.KOK, seg=14, hal=8)
        cekim(f'kare{w}_{t}', 76, 76, 38, 30, 3, EG)
    return f'kare{w}_{t}', f


# ---------------------------------------------------------------- engeller ve süsler
def kaya(i):
    def f():
        R = [('#54708a', '#a9bfd0'), ('#5b6b91', '#b0b8dc'), ('#4f7f86', '#a5cfcf')][i]
        M_ = malzeme(f'kaya{i}', R[0], 0.85, r2=R[1], aralik=(-1.4, 1.7), gurultu=0.08, gurultu_olcek=1.1)
        if i == 0:
            tas((-0.15, 0.2, 1.35), (2.45, 2.1, 2.1), M_, 5)
            tas((1.65, -0.9, 0.65), (1.35, 1.15, 1.05), M_, 8)
            yildizcik((-0.75, -1.65, 2.05), 0.62, '#ff8a5c', (58, 0, 12))
        elif i == 1:
            tas((-0.95, 0.4, 1.15), (1.95, 1.8, 1.9), M_, 21)
            tas((1.15, 0.0, 1.55), (1.75, 1.7, 2.35), M_, 27)
            tas((-0.1, -1.55, 0.45), (1.1, 0.8, 0.75), M_, 30)
        else:
            tas((0.25, 0.2, 1.05), (2.6, 2.0, 1.65), M_, 41)
            tas((-1.55, -0.8, 0.6), (1.2, 1.1, 0.95), M_, 44)
        YS = malzeme('kyosun', '#3fae86', 0.8, r2='#7fdca6', aralik=(-0.2, 0.5), sss=0.05)
        rnd = random.Random(i + 3)
        for k in range(5):
            a = rnd.uniform(-2.6, -0.5)
            yaprak((1.9 * COS(a) + 0.2, 1.7 * SIN(a), 0.0), rnd.uniform(0.9, 1.6), rnd.uniform(-25, 25), YS, 0.20)
        cekim(f'kaya_{i}', 72, 68, 36, 48, 3, 38)
    return f'kaya_{i}', f


def yildizcik(yer, r, renk_, rot=(0, 0, 0), yuz=False, eb=None):
    """Beş kollu, tombul denizyıldızı (düz yatar; rot ile dikilir)."""
    M_ = malzeme('dy' + renk_, renk_, 0.55, sss=0.12, kaplama=0.2)
    g = bos('dy', eb or C.KOK, yer, rot)
    def bic(x, y, z):
        a, q = math.atan2(y, x), math.hypot(x, y)
        k = 0.44 + 0.56 * (0.5 + 0.5 * COS(5 * a)) ** 1.5
        return (x * k, y * k, z * (0.34 - 0.10 * q))
    o = kure('dyg', (0, 0, 0), r, M_, g, sekil=bic, seg=120, hal=40)
    o.rotation_euler = (0, 0, math.radians(90))
    for i in range(5):
        a = math.radians(90 + 72 * i)
        for q, b in ((0.34, 0.10), (0.56, 0.075), (0.74, 0.05)):
            kure('ben', (r * q * COS(a), r * q * SIN(a), r * (0.31 - 0.16 * q)), r * b, malzeme('dyb', '#fff0d8', 0.5), g, seg=12, hal=8)
    return g


def yaprak(yer, boy, egik, mal, gen=0.28, kiv=0.35, eb=None, faz=0.0):
    """Yukarı doğru salınan yassı deniz yosunu."""
    x, y, z = yer
    n = 6
    P = [(x + math.tan(math.radians(egik)) * boy * u + kiv * SIN(u * 5 + faz) * u, y, z + boy * u) for u in (i / (n - 1) for i in range(n))]
    return boru('yap', P, [gen * k for k in (0.55, 0.95, 1.0, 0.9, 0.62, 0.05)], mal, eb or C.KOK, n=26, seg=14, yassi=0.32)


def yosun(i):
    def f():
        rnd = random.Random(70 + i)
        A, B_ = [('#1f8f6d', '#7fe0a0'), ('#6a49b8', '#c79bf2')][i]
        for k in range(11):
            a = PI2 * k / 11 + rnd.uniform(-0.2, 0.2)
            q = rnd.uniform(0.5, 1.75)
            b = rnd.uniform(2.6, 4.9) * (1 - 0.12 * q)
            yaprak((q * COS(a) * 1.15, q * SIN(a) * 0.9, 0), b, 16 * COS(a) + rnd.uniform(-6, 6), malzeme(f'yos{i}', A, 0.6, r2=B_, aralik=(0.2, 4.4), sss=0.08), rnd.uniform(0.34, 0.50), 0.30, faz=rnd.uniform(0, 6))
        tas((0.9, -1.25, 0.25), (0.75, 0.6, 0.5), malzeme('kaya0', '#54708a', 0.85, r2='#a9bfd0', aralik=(-1.4, 1.7), gurultu=0.08, gurultu_olcek=1.1), 3)
        tas((-1.2, -1.0, 0.2), (0.6, 0.5, 0.42), malzeme('kaya0', '#54708a'), 4)
        cekim(f'yosun_{i}', 72, 76, 36, 58, 3, 38)
    return f'yosun_{i}', f


def dal(kok_, yon, boy, r, mal, uc, rnd, kat=0):
    """Çatallanan mercan dalı."""
    a = Vector(kok_)
    y = Vector(yon).normalized()
    b = a + y * boy * 0.55 + Vector((rnd.uniform(-0.12, 0.12), 0, 0.08))
    c = a + y * boy
    boru('dal', [a, b, c], (r, r * 0.86, r * 0.74), mal, C.KOK, n=12, seg=16)
    if kat >= 2:
        kure('duc', c, r * 0.86, uc, C.KOK, seg=18, hal=12)
        return
    for s in (-1, 1):
        q = Matrix.Rotation(math.radians(s * rnd.uniform(24, 36)), 3, 'Y') @ y
        q = Matrix.Rotation(math.radians(rnd.uniform(-24, 24)), 3, 'X') @ q
        dal(c, (q.x, q.y, abs(q.z) + 0.15), boy * rnd.uniform(0.66, 0.82), r * 0.78, mal, uc, rnd, kat + 1)


def mercan(i):
    def f():
        rnd = random.Random(50 + i)
        KM = malzeme('kaya0', '#54708a', 0.85, r2='#a9bfd0', aralik=(-1.4, 1.7), gurultu=0.08, gurultu_olcek=1.1)
        if i == 0:                                                       # dallı kırmızı mercan
            A, U = malzeme('mrk', '#f2503f', 0.6, sss=0.1, r2='#ff8f78', aralik=(0, 4.5)), malzeme('mrku', '#ffd3c4', 0.6, sss=0.2)
            for yon in ((-0.55, 0, 1), (0.05, 0.1, 1.1), (0.62, -0.1, 0.9)):
                dal((yon[0] * 0.6, yon[1], 0.35), yon, 1.55, 0.40, A, U, rnd)
            tas((0, 0.1, 0.30), (1.65, 1.25, 0.72), KM, 9)
        elif i == 1:                                                     # boru mercan
            for x, y, b, r in ((-1.35, 0.3, 2.5, 0.62), (-0.35, 0.7, 3.9, 0.72), (0.85, 0.4, 3.2, 0.66), (1.65, -0.3, 1.9, 0.56), (0.25, -0.7, 2.1, 0.60), (-0.95, -0.7, 1.4, 0.52)):
                A = malzeme('mrb', '#f08a2c', 0.6, sss=0.1, r2='#ffc65c', aralik=(0, 3.8))
                e = x * 0.16
                boru('tup', [(x, y, 0), (x + e * 0.5, y, b * 0.5), (x + e, y, b)], (r * 0.80, r * 0.84, r), A, C.KOK, n=16, seg=26, kabart=lambda t, a: 1 + 0.03 * COS(8 * a))
                halka(C.KOK, (x + e, y, b + r * 0.42), r * 0.72, r * 0.26, malzeme('mrb2', '#ffe2a8', 0.6), rot=(90, 0, 0), n=32, m=12)
                kure('ic', (x + e, y, b + r * 0.52), (r * 0.62, r * 0.62, 0.10), malzeme('mrb3', '#a8481a', 0.9), C.KOK, seg=20, hal=10)
            tas((0, 0.0, 0.18), (2.2, 1.5, 0.55), KM, 12)
        elif i == 2:                                                     # beyin mercanı: kıvrımlı top
            A = malzeme('mrc', '#d8488c', 0.65, sss=0.1, r2='#ff94bf', aralik=(-0.6, 1.0), nitelik=None)
            def kiv(x, y, z):
                n = abs(SIN(6.5 * x + 1.9 * SIN(4.2 * z + 1) + 1.3 * SIN(5 * y))) ** 0.6 * 0.13 - 0.08
                return (x * (1 + n), y * (1 + n), max(z * (1 + n), -0.35))
            kure('beyin', (0, 0.2, 0.95), (2.35, 2.0, 2.05), A, C.KOK, sekil=kiv, seg=200, hal=120)
            kure('beyin2', (1.75, -1.05, 0.45), (0.95, 0.85, 0.85), A, C.KOK, sekil=kiv, seg=120, hal=70)
        else:                                                            # yelpaze mercan
            A = malzeme('mrd', '#8a4fd0', 0.6, sss=0.1, r2='#d3a2ff', aralik=(0, 4.8))
            for k in range(9):
                a = math.radians(-62 + 124 * k / 8)
                b = 3.9 + 0.7 * COS(a * 1.4)
                boru('yel', [(0, 0.1, 0.3), (0.30 * b * SIN(a) * 0.7, 0.1, 0.3 + 0.45 * b * COS(a)), (b * SIN(a) * 0.82, 0.05 * (k % 2), 0.3 + b * COS(a))], (0.22, 0.16, 0.12), A, C.KOK, n=14, seg=10)
            for q in (0.40, 0.58, 0.76, 0.93):
                boru('ag', [(q * (3.9 + 0.7 * COS(math.radians(-62 + 124 * k / 16) * 1.4)) * SIN(math.radians(-62 + 124 * k / 16)) * 0.82, 0.05, 0.3 + q * (3.9 + 0.7 * COS(math.radians(-62 + 124 * k / 16) * 1.4)) * COS(math.radians(-62 + 124 * k / 16))) for k in range(17)], [0.09] * 17, A, C.KOK, n=60, seg=8)
            tas((0, 0.0, 0.25), (1.5, 1.1, 0.62), KM, 15)
        cekim(f'mercan_{i}', 76, 78, 38, 60, 3, 36)
    return f'mercan_{i}', f


def kristaller(i):
    def f():
        rnd = random.Random(90 + i)
        r = ('#7fe3ff', '#c08bff')[i]
        cm = malzeme('kcam' + r, r, 0.12, isima=0.50, kaplama=0.6)
        for x, y, b, q, e in ((0, 0.4, 4.3, 0.85, 0), (-1.25, 0.1, 3.0, 0.66, -20), (1.25, 0.0, 3.3, 0.70, 18), (0.55, -0.9, 2.0, 0.52, 10), (-0.65, -0.9, 1.7, 0.48, -12)):
            kristal((x, y, 0.1), q, b, cm, rot=(0, e, rnd.uniform(0, 60)))
        tas((0, 0.1, 0.15), (2.2, 1.6, 0.55), malzeme('kaya1', '#5b6b91', 0.85, r2='#b0b8dc', aralik=(-1.4, 1.7), gurultu=0.08, gurultu_olcek=1.1), 6)
        cekim(f'kristal_{i}', 72, 72, 36, 54, 3, 36)
    return f'kristal_{i}', f


# ---------------------------------------------------------------- inci, sandık
def tarak(eb, r, mal, n=7, bombe=0.42):
    """Yelpaze biçimli deniz kabuğu: menteşesi (0,0,0), ağzı -y yönünde, bombesi yukarı."""
    v, f = [], []
    a0, a1, K, H = math.radians(-74), math.radians(74), 72, 18
    for h in range(H + 1):
        u = h / H
        for k in range(K + 1):
            t = k / K
            a = a0 + (a1 - a0) * t
            oluk = 0.5 + 0.5 * COS(PI2 * n * t)
            R = r * (1.0 + 0.030 * oluk * u) * (0.90 + 0.10 * COS(a * 1.2))
            q = R * u
            z = bombe * r * math.sin(math.pi * (0.10 + 0.90 * u) ** 0.8) * COS(a * 0.72) + 0.045 * r * oluk * u ** 0.6
            v.append((q * SIN(a), -q * COS(a), z))
    for h in range(H):
        for k in range(K):
            a = h * (K + 1) + k
            f.append((a, a + K + 1, a + K + 2, a + 1))
    o = nesne('tarak', v, f, mal, eb)
    m = o.modifiers.new('kal', 'SOLIDIFY')
    m.thickness = 0.10 * r
    m.offset = -1
    for s in (-1, 1):
        kure('kul', (s * 0.24 * r, 0.02 * r, 0.10 * r), (0.26 * r, 0.14 * r, 0.10 * r), mal, eb, seg=20, hal=12)
    return o


def inci_yuva():
    """Kumda açık duran istiridye: inci alınınca boş kalır."""
    P, Pi = malzeme('istd', '#e2608f', 0.5, kaplama=0.3, sss=0.1), malzeme('isti', '#ffd3df', 0.3, kaplama=0.6, sss=0.1)
    for ad, yer, rot, r, m, b in (('alt', (0, 1.55, 0.95), (0, 180, 0), 2.75, P, 0.30), ('alt2', (0, 1.50, 1.10), (0, 180, 0), 2.52, Pi, 0.28),
                                  ('ust', (0, 1.30, 0.75), (-106, 0, 0), 2.75, P, 0.30), ('ust2', (0, 1.17, 0.80), (-106, 0, 0), 2.52, Pi, 0.27)):
        tarak(bos(ad, C.KOK, yer, rot), r, m, bombe=b)
    kure('yastik', (0, 0.35, 0.78), (1.75, 1.25, 0.42), malzeme('yastik', '#ffb3c8', 0.35, kaplama=0.5, sss=0.2), C.KOK, seg=36, hal=22)
    cekim('inci_yuva', 68, 64, 34, 44, 3, 36)


def inci():
    M_ = malzeme('inci', '#ffd9e6', 0.14, kaplama=0.9, sss=0.3, r2='#ffffff', aralik=(-1.0, 0.6), isima=0.22)
    kure('inci', (0, 0, 0), 1.12, M_, C.KOK, seg=48, hal=32)
    kure('isik', (-0.38, -0.80, 0.55), (0.26, 0.12, 0.20), PARLAK(), C.KOK, rot=(-30, 0, 25), seg=18, hal=12)
    cekim('inci', 28, 28, 14, 14, 4, 20)


def sandik(i):
    """i: 0 kapalı, 1 aralık, 2 açık (içi altın ve inci dolu)."""
    def f():
        G = malzeme('sg', '#8f4a22', 0.55, r2='#cf8347', aralik=(-0.9, 1.4), kaplama=0.25, gurultu=0.10, gurultu_olcek=1.6)
        S_ = malzeme('ss', '#ffc53a', 0.22, kaplama=0.8, r2='#ffe07a', aralik=(-1.5, 1.5), isima=0.06)
        d = bos('d', C.KOK, (0, 0.2, 0), (0, 0, -9))
        kutu('govde', (0, 0, 1.15), (4.9, 3.2, 2.2), G, d, pah=0.20)
        for z in (0.62, 1.32):
            kutu('derz', (0, -1.58, z), (4.6, 0.10, 0.07), malzeme('derz', '#5d2d12', 0.9), d, pah=0.02)
        for x in (-2.05, 2.05):
            kutu('kus', (x, 0, 1.16), (0.52, 3.38, 2.28), S_, d, pah=0.12)
        kutu('dudak', (0, 0, 2.20), (5.1, 3.42, 0.30), S_, d, pah=0.10)
        P = [(1.62 * COS(math.pi * k / 20), 1.42 * SIN(math.pi * k / 20)) for k in range(21)]
        k = bos('kap', d, (0, 1.60, 2.36), (-[0, 26, 104][i], 0, 0))
        kk = bos('kapi', k, (0, -1.60, 0), (0, 0, 90))
        levha('kapak', P, 4.9, G, kk, pah=0.16)
        for x in (-2.05, 2.05):
            levha('kusk', [(a * 1.06, b * 1.07) for a, b in P], 0.52, S_, kk, y=-x, pah=0.10)
        kutu('kdud', (0, -1.60, 0.10), (5.0, 3.30, 0.22), S_, k, pah=0.08)
        kutu('kadife', (0, -1.60, -0.02), (4.3, 2.66, 0.14), malzeme('kadife', '#d8486a', 0.8, r2='#f2708c', eksen='y', aralik=(-1.4, 1.4)), k, pah=0.06)
        kl = bos('kl', k if i else d, (0, -3.32, 0.05) if i else (0, -1.72, 2.30))
        kure('kilit', (0, 0, 0), (0.62, 0.24, 0.66), S_, kl, seg=32, hal=20)
        kure('kili2', (0, -0.18, 0.02), (0.36, 0.14, 0.38), malzeme('kilinci', '#ff6a8c', 0.15, kaplama=0.9, isima=0.2), kl, seg=24, hal=16)
        if i:
            kutu('icisik', (0, 0, 2.10), (4.5, 2.8, 0.30), malzeme('icisik', '#ffe27a', 0.5, isima=1.0), d, pah=0.1)
            rnd = random.Random(4)
            for _ in range(34 if i == 2 else 12):
                x, y = rnd.uniform(-1.9, 1.9), rnd.uniform(-1.1, 1.1)
                z = 2.30 + 0.75 * max(0, 1 - (x / 2.3) ** 2 - (y / 1.6) ** 2) + rnd.uniform(-0.05, 0.12)
                a = rnd.uniform(0, 180)
                p = kure('para', (x, y, z), (0.42, 0.42, 0.09), malzeme('kpara', '#ffd23f', 0.2, kaplama=0.8, isima=0.18), d, rot=(rnd.uniform(-50, 10), rnd.uniform(-35, 35), a), seg=24, hal=10)
            for x, y in ((-1.0, -0.6), (0.5, -0.85), (1.35, 0.1)):
                kure('inc', (x, y, 2.95 - 0.12 * abs(x)), 0.36, malzeme('inci', '#ffd9e6', 0.14, kaplama=0.9, isima=0.22), d, seg=24, hal=16)
        cekim(f'sandik_{i}', 76, 84, 38, 62, 3, 34)
    return f'sandik_{i}', f


# ---------------------------------------------------------------- akıntı oluğu, kapı, düğme, başlangıç
RENK2 = {1: ('#7a4fd6', '#b48cff', '#efe4ff'), 2: ('#f07a1c', '#ffb14a', '#fff0d2')}      # mor çift, turuncu çift


def oluk():
    """Karenin içindeki akarsu: okları ve akan çizgileri oyun çizer."""
    boz = lambda x, y: 0.05 * SIN(3.0 * x + 1.2 * SIN(1.4 * y)) * SIN(2.6 * y + 0.8 * SIN(1.7 * x))
    yuzey(KG - 0.75, KD - 0.75, 0.3, lambda x, y: 0.0, malzeme('olkum', '#6fb8b4', 0.8), malzeme('olkum2', '#4f9a9c', 0.8), r=1.25, pah=0.16)
    o = yuzey(KG - 1.25, KD - 1.25, 0.2, boz, malzeme('olsu', '#2fb7d8', 0.10, kaplama=0.9, isima=0.10, r2='#6fe0ee', aralik=(-0.07, 0.07)), malzeme('olsu2', '#2a9cc0', 0.3), r=1.05, pah=0.10)
    o.location = (0, 0, 0.05)
    cekim('oluk', 76, 62, 38, 31, 3, EG)


def goz_uyku(eb, x, y, z, r, mal):
    boru('gu', [(x - r, y + 0.03, z + r * 0.12), (x, y - 0.08, z - r * 0.42), (x + r, y + 0.03, z + r * 0.12)], (0.05, 0.09, 0.05), mal, eb, n=14, seg=10)


def kapi(renk_, acik):
    """Uykulu istiridye: kapalıyken dik durup yolu keser, düğmeye basılınca kuma yatar."""
    def f():
        A, B_, I = RENK2[renk_]
        D_, IC = malzeme(f'kpd{renk_}', A, 0.45, kaplama=0.4, r2=B_, eksen='y', aralik=(-0.3, -3.9), sss=0.05), malzeme(f'kpi{renk_}', I, 0.35, kaplama=0.5)
        if acik:
            alt = bos('a', C.KOK, (0, 1.75, 0.02))
            tarak(alt, 3.35, D_, bombe=0.10).scale = (0.98, 1, 1)
            cekim(f'kapi{renk_}_1', 76, 60, 38, 30, 3, 44)
            return
        for y, rot, m in ((0.55, -84, IC), (0.15, -90, D_)):
            k = bos('k', C.KOK, (0, y, 0.30), (rot, 0, 0))
            tarak(k, 4.35 if m is D_ else 4.45, m, bombe=0.30)
        on = bos('on', C.KOK, (0, -1.24, 3.05), (0, 0, 0))
        S_ = SIYAH()
        for s in (-1, 1):
            goz_uyku(on, s * 0.85, 0.0, 0.25, 0.42, S_)
            kure('al', (s * 1.45, 0.12, -0.42), (0.30, 0.10, 0.18), malzeme('kallik', '#ff9fb0', 0.6, isima=0.12), on, seg=16, hal=10)
        boru('ag', [(-0.26, 0.0, -0.45), (0, -0.07, -0.58), (0.26, 0.0, -0.45)], (0.045, 0.075, 0.045), S_, on, n=12, seg=10)
        cekim(f'kapi{renk_}_0', 84, 76, 42, 58, 3, 34)
    return f'kapi{renk_}_{int(acik)}', f


def dugme(renk_, basik):
    def f():
        A, B_, I = RENK2[renk_]
        kure('taban', (0, 0, 0.10), (2.55, 2.55, 0.50), malzeme('dgt', '#dfe9f0', 0.4, kaplama=0.5), C.KOK, sekil=lambda x, y, z: (x, y, max(-0.3, min(z, 0.62))), seg=56, hal=30)
        h = 0.16 if basik else 0.78
        kure('dg', (0, 0, h - 0.25), (1.95, 1.95, 0.95), malzeme(f'dg{renk_}{int(basik)}', A, 0.25, kaplama=0.8, r2=B_, aralik=(0.1, 0.9), isima=0.30 if basik else 0.08), C.KOK, sekil=lambda x, y, z: (x * (1 - 0.06 * max(z, 0)), y * (1 - 0.06 * max(z, 0)), min(z, 0.80)), seg=56, hal=36)
        t = bos('t', C.KOK, (0, 0.95, h + 0.50), (0, 0, 0))
        tarak(t, 1.75, malzeme(f'dgi{renk_}', I, 0.35, kaplama=0.5, isima=0.15), bombe=0.10)
        cekim(f'dugme{renk_}_{int(basik)}', 64, 56, 32, 32, 3, 44)
    return f'dugme{renk_}_{int(basik)}', f


def simit():
    """Başlangıç: kuma yatırılmış cankurtaran simidi."""
    n = 64
    for i in range(8):
        a0, a1 = PI2 * i / 8 + 0.2, PI2 * (i + 1) / 8 + 0.2
        boru('sm', [(2.55 * COS(a0 + (a1 - a0) * q / 6), 2.55 * SIN(a0 + (a1 - a0) * q / 6), 0.12) for q in range(7)], [0.50] * 7, MERC() if i % 2 else BEYAZ(), C.KOK, n=20, seg=18, yassi=1.0)
    cekim('simit', 72, 60, 36, 30, 3, EG)


# ---------------------------------------------------------------- hazineler (6 biçim x 5 renk)
HAZ = [('#f2503f', '#ff9b84'), ('#f59a12', '#ffd257'), ('#12a886', '#6fe6c0'), ('#2f80ea', '#8cc6ff'), ('#8a4fe0', '#cfa6ff')]


def hazine(b, r):
    def f():
        A, B_ = HAZ[r]
        k = bos('h', C.KOK, (0, 0, 0), (0, 0, 0))
        AL = malzeme('haltin', '#ffc02e', 0.2, kaplama=0.8, r2='#ffe07a', aralik=(-1.6, 1.6), isima=0.08)
        if b == 0:                                               # tarak kabuğu
            t = bos('t', k, (0, 0, -1.55), (-78, 0, 0))
            tarak(t, 3.3, malzeme(f'h0{r}', A, 0.35, kaplama=0.6, r2=B_, eksen='y', aralik=(-0.4, -3.2), sss=0.08), bombe=0.34)
            kure('i', (0, -0.35, -1.35), 0.42, malzeme('inci', '#ffd9e6', 0.14, kaplama=0.9), k, seg=24, hal=16)
        elif b == 1:                                             # gülen denizyıldızı
            yildizcik((0, 0, 0), 1.95, A, (76, 0, 0), eb=k)
            for s in (-1, 1):
                kure('g', (s * 0.36, -0.66, 0.10), (0.15, 0.10, 0.22), SIYAH(), k, seg=18, hal=12)
                kure('p', (s * 0.36 - 0.05, -0.76, 0.19), 0.06, PARLAK(), k, seg=10, hal=8)
            boru('ag', [(-0.16, -0.68, -0.22), (0, -0.74, -0.32), (0.16, -0.68, -0.22)], (0.035, 0.06, 0.035), SIYAH(), k, n=12, seg=8)
        elif b == 2:                                             # sarmal salyangoz kabuğu
            M_ = malzeme(f'h2{r}', A, 0.3, kaplama=0.7, r2=B_, nitelik='t', aralik=(0.25, 1.0))
            P, R = [], []
            for i in range(60):
                u = i / 59
                a, q = -0.3 + PI2 * 2.35 * u, 0.10 + 1.42 * u ** 1.55
                P.append((q * COS(a), 0.75 * (1 - u) * -0.9, q * SIN(a) + 0.1))
                R.append(0.14 + 0.80 * u ** 1.3)
            boru('sar', P, R, M_, k, n=200, seg=26, kabart=lambda t, a: 1 + 0.035 * COS(PI2 * 22 * t))
            boru('ser', [(x * 1.0, y - r_ * 0.93, z) for (x, y, z), r_ in zip(P, R)], [q * 0.26 for q in R], malzeme('hser', '#fff3df', 0.4, kaplama=0.5), k, n=160, seg=12, yassi=0.5)
            uc = P[-1]
            kure('agz', (uc[0] + 0.02, uc[1] - 0.05, uc[2] + 0.55), (0.70, 0.66, 0.22), malzeme('hag', '#fff0dc', 0.4, kaplama=0.4), k, seg=28, hal=14)
        elif b == 3:                                             # pusula
            c = bos('c', k, (0, 0, 0), (-10, 0, 0))
            kure('gv', (0, 0, 0), (1.95, 0.55, 1.95), malzeme(f'h3{r}', A, 0.25, kaplama=0.8, r2=B_, aralik=(-1.8, 1.8)), c, seg=56, hal=30)
            halka(c, (0, -0.40, 0), 1.55, 0.20, AL)
            kure('yz', (0, -0.42, 0), (1.46, 0.20, 1.46), malzeme('hyz', '#fff8e8', 0.4, kaplama=0.8), c, seg=48, hal=20)
            for s, m in ((1, malzeme('hib', '#e8413c', 0.3, kaplama=0.5)), (-1, malzeme('hib2', '#3a5672', 0.3, kaplama=0.5))):
                a = math.radians(32)
                u = (SIN(a) * s, COS(a) * s)
                nesne('ibre', [(u[0] * 1.15, -0.74, u[1] * 1.15), (-u[1] * 0.26, -0.70, u[0] * 0.26), (u[1] * 0.26, -0.70, -u[0] * 0.26), (0, -0.86, 0)], [(0, 1, 3), (0, 3, 2)], m, c, duz=True)
            kure('mil', (0, -0.80, 0), 0.17, AL, c, seg=16, hal=10)
            halka(c, (0, 0, 2.15), 0.36, 0.12, AL)
        elif b == 4:                                             # sandık anahtarı
            c = bos('c', k, (0.1, 0, 0.1), (0, 40, 0))
            boru('gv', [(0, 0, 0.55), (0, 0, -2.0)], (0.27, 0.27), AL, c, n=6, seg=20)
            halka(c, (0, 0, 1.15), 0.80, 0.27, AL)
            kure('tas', (0, 0, 1.15), (0.58, 0.32, 0.58), malzeme(f'h4{r}', A, 0.10, kaplama=0.9, r2=B_, aralik=(-0.5, 0.5), isima=0.25), c, seg=28, hal=18)
            for z, u in ((-1.75, 0.85), (-1.15, 0.62)):
                kutu('dis', (u / 2 + 0.05, 0, z), (u, 0.40, 0.36), AL, c, pah=0.10)
            kure('bg', (0, 0, 0.30), (0.42, 0.40, 0.22), AL, c, seg=24, hal=12)
        else:                                                    # kesme mücevher
            M_ = malzeme(f'h5{r}', A, 0.06, kaplama=0.9, r2=B_, aralik=(-1.5, 1.2), isima=0.34)
            n, v = 8, []
            for z, q, o in ((0.95, 1.05, 0.5), (0.45, 1.80, 0), (0.25, 1.80, 0)):
                v += [(q * COS(PI2 * (i + o) / n), q * SIN(PI2 * (i + o) / n), z) for i in range(n)]
            v.append((0, 0, -1.75))
            f_ = [tuple(range(n))]
            for i in range(n):
                j = (i + 1) % n
                f_ += [(i, n + i, n + j), (i, n + j, j), (n + i, 2 * n + i, 2 * n + j, n + j), (2 * n + i, 3 * n, 2 * n + j)]
            c = bos('c', k, (0, 0, 0.35), (-6, 12, 14))
            o = nesne('mu', v, f_, M_, c, duz=True)
            m = o.modifiers.new('pah', 'BEVEL')
            m.width, m.segments = 0.05, 2
            for x, z, q in ((-1.55, 1.35, 0.34), (1.75, 0.15, 0.22)):
                levha('prl', [((q if i % 2 == 0 else q * 0.30) * COS(PI2 * i / 8), (q if i % 2 == 0 else q * 0.30) * SIN(PI2 * i / 8)) for i in range(8)], 0.06, PARLAK(), k, y=-2.0, pah=0.01, yer=(x, z))
        cekim(f'hazine_{b}{r}', 72, 64, 36, 34, 2.4, 14)
    return f'hazine_{b}{r}', f


# ---------------------------------------------------------------- balıklar, küçük süsler, baloncuk
def balik(i, k):
    def f():
        A, B_, S_ = [('#ff8a1f', '#ffc24a', '#ffffff'), ('#2f8df0', '#7fd0ff', '#ffe066'), ('#f0558c', '#ffa3c0', '#ffffff')][i]
        G = malzeme(f'bl{i}', A, 0.35, kaplama=0.6, r2=B_, aralik=(0.9, -0.9), sss=0.06)
        Y = malzeme(f'bly{i}', B_, 0.4, kaplama=0.4, sss=0.1)
        kure('gv', (0.2, 0, 0), (1.55, 0.72, 1.05), G, C.KOK, sekil=lambda x, y, z: (x, y, z * (1 - 0.25 * max(0, -x))), seg=48, hal=30)
        for x in (0.45, -0.45):
            q = math.sqrt(1 - ((x - 0.2) / 1.55) ** 2)
            boru('sr', [(x, -0.74 * q * COS(a), 1.03 * q * SIN(a)) for a in (math.radians(v) for v in (-78, -40, 0, 40, 78))], [0.10] * 5, malzeme(f'bls{i}', S_, 0.4), C.KOK, n=20, seg=10)
        kk = bos('kk', C.KOK, (-1.30, 0, 0), (0, 0, 26 if k else -26))
        for s in (-1, 1):
            kure('ky', (-0.62, 0, s * 0.42), (0.80, 0.14, 0.40), Y, kk, rot=(0, s * 32, 0), seg=24, hal=14)
        kure('yz', (0.1, 0, 1.05), (0.75, 0.12, 0.42), Y, C.KOK, rot=(0, 14, 0), seg=24, hal=14)
        kure('yy', (0.15, -0.72, -0.25), (0.42, 0.10, 0.26), Y, C.KOK, rot=(0, 30 if k else 10, 12), seg=20, hal=12)
        kure('ga', (1.05, -0.50, 0.26), (0.30, 0.16, 0.32), BEYAZ(), C.KOK, seg=20, hal=14)
        kure('g', (1.11, -0.62, 0.26), (0.18, 0.10, 0.21), SIYAH(), C.KOK, seg=18, hal=12)
        kure('p', (1.06, -0.72, 0.34), 0.06, PARLAK(), C.KOK, seg=10, hal=8)
        cekim(f'balik_{i}{k}', 60, 40, 32, 20, 2.5, 12)
    return f'balik_{i}{k}', f


def sus_yildiz():
    yildizcik((0, 0, 0.3), 1.6, '#ff8a5c', (0, 0, 14))
    cekim('s_yildiz', 40, 34, 20, 18, 3, 44)


def sus_kabuk():
    t = bos('t', C.KOK, (0.1, 1.1, 0.05), (0, 0, 24))
    tarak(t, 2.0, malzeme('skb', '#ffb9a0', 0.45, kaplama=0.4, r2='#fff0e0', eksen='y', aralik=(-2.0, -0.2)), bombe=0.42)
    cekim('s_kabuk', 40, 34, 20, 18, 3, 44)


def baloncuk():
    m = bpy.data.materials.new('balon')
    nt = m.node_tree
    nt.nodes.clear()
    cik, kar, say, isi, kat = (nt.nodes.new(t) for t in ('ShaderNodeOutputMaterial', 'ShaderNodeMixShader', 'ShaderNodeBsdfTransparent', 'ShaderNodeEmission', 'ShaderNodeLayerWeight'))
    ram = nt.nodes.new('ShaderNodeMapRange')
    kat.inputs[0].default_value = 0.35
    isi.inputs[0].default_value = renk('#e6fbff')
    for a, b in (('From Min', 0.15), ('From Max', 0.95), ('To Min', 0.10), ('To Max', 0.95)):
        ram.inputs[a].default_value = b
    nt.links.new(kat.outputs['Facing'], ram.inputs['Value'])
    nt.links.new(ram.outputs[0], kar.inputs[0])
    nt.links.new(say.outputs[0], kar.inputs[1])
    nt.links.new(isi.outputs[0], kar.inputs[2])
    nt.links.new(kar.outputs[0], cik.inputs[0])
    kure('b', (0, 0, 0), 2.6, m, C.KOK, seg=64, hal=40)
    kure('p', (-1.05, -2.1, 1.15), (0.55, 0.10, 0.32), PARLAK(), C.KOK, rot=(0, -42, 0), seg=24, hal=12)
    kure('p', (1.15, -2.2, -1.05), (0.26, 0.08, 0.16), PARLAK(), C.KOK, rot=(0, -42, 0), seg=18, hal=10)
    cekim('baloncuk', 56, 56, 28, 28, 3, 0)


def i_paket():
    """Paket bloğunun simgesi: kurdeleli kutu."""
    k = bos('k', C.KOK, (0, 0, -0.2), (0, 0, 28))
    KT, KP, SR = malzeme('pkk', '#e9a552', 0.5, r2='#ffc97c', aralik=(-1.3, 1.0)), malzeme('pkp', '#ffd592', 0.45), malzeme('pks', '#ff5f7c', 0.35, kaplama=0.6)
    kutu('kutu', (0, 0, -0.35), (2.7, 2.7, 1.9), KT, k, pah=0.16)
    kutu('kapak', (0, 0, 0.75), (3.0, 3.0, 0.62), KP, k, pah=0.16)
    for b in ((0.62, 3.08, 0.68), (3.08, 0.62, 0.68)):
        kutu('kur', (0, 0, 0.76), b, SR, k, pah=0.10)
    for b in ((0.62, 2.78, 1.88), (2.78, 0.62, 1.88)):
        kutu('kur', (0, 0, -0.35), b, SR, k, pah=0.10)
    for s_ in (-1, 1):
        halka(C.KOK, (s_ * 0.62, -0.1, 1.35), 0.46, 0.20, SR, rot=(0, s_ * 24, s_ * 20), yassi=1.2)
    kure('dg', (0, -0.15, 1.12), 0.30, SR, C.KOK, seg=20, hal=12)
    cekim('i_paket', 44, 44, 22, 23, 4, 26)


def i_harita():
    """Harita düğmesinin simgesi: kesik çizgili yol, kırmızı çarpı."""
    n, v = 60, []
    G = 3.7
    for i in range(n + 1):
        x = (i / n - 0.5) * G
        y = 0.16 * SIN(x * 3.4)
        for z in (-1.35, 1.35):
            v.append((x, y, z + 0.08 * SIN(x * 5 + z)))
    o = nesne('kagit', v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], malzeme('kagit', '#ffe9b8', 0.8), C.KOK)
    m = o.modifiers.new('k', 'SOLIDIFY')
    m.thickness = 0.16
    for s_ in (-1, 1):
        boru('rulo', [(s_ * G / 2, 0.16 * SIN(s_ * G / 2 * 3.4), -1.50), (s_ * G / 2, 0.16 * SIN(s_ * G / 2 * 3.4), 1.50)], (0.24, 0.24), malzeme('rulo', '#f0c77c', 0.7), C.KOK, n=6, seg=20)
    yol = egri([(-1.35, 0, -0.80), (-0.75, 0, 0.35), (0.0, 0, -0.35), (0.62, 0, 0.42)], 9)
    for i, p in enumerate(yol[:-1]):
        q = yol[i + 1]
        a = p * 0.8 + q * 0.2
        b = p * 0.25 + q * 0.75
        f_ = lambda u: (u.x, 0.16 * SIN(u.x * 3.4) - 0.17, u.z)
        boru('c', [f_(a), f_(b)], (0.10, 0.10), malzeme('hyol', '#2f7fc4', 0.5), C.KOK, n=4, seg=10)
    for s_ in (-1, 1):
        boru('x', [(1.12 - 0.36, -0.36, 0.62 - s_ * 0.36), (1.12 + 0.36, -0.36, 0.62 + s_ * 0.36)], (0.15, 0.15), malzeme('hx', '#e8413c', 0.4, kaplama=0.5), C.KOK, n=4, seg=12)
    cekim('i_harita', 48, 40, 24, 20, 4, 8)


def portre():
    """Karttaki büyük Köpük: el sallar."""
    kopuk_kur('on', goz='mutlu', agiz='acik', kol='yukari', bas=(-4, 6), per=20)
    cekim('kopuk_portre', 80, 104, 40, 89, 6, 24)


# ---------------------------------------------------------------- deniz dibi (sahnenin arkası)
def arka():
    G, Y = 1536, 900
    g, d = G / 10, Y / 10 / SIN(math.radians(EG))
    nx, ny = 300, 220
    rnd = random.Random(12)
    T = [(rnd.uniform(-g / 2, g / 2), rnd.uniform(-d / 2, d / 2), rnd.uniform(9, 24), rnd.uniform(5, 13), rnd.uniform(-0.8, 2.6)) for _ in range(46)]
    def yuk(x, y):
        z = sum(h * math.exp(-((x - a) / q) ** 2 - ((y - b) / s) ** 2) for a, b, q, s, h in T)
        k = 0.5 + 0.5 * SIN(0.055 * x + 1.3 * SIN(0.045 * y))
        return z + 0.30 * k * SIN(1.05 * y + 1.6 * SIN(0.12 * x) + 0.9 * SIN(0.31 * x + 0.2 * y))
    v = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = (i / nx - 0.5) * (g + 6), (j / ny - 0.5) * (d + 10)
            v.append((x, y, yuk(x, y)))
    nesne('dip', v, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], malzeme('dip', '#8fd0c8', 0.95, r2='#c4ebdc', aralik=(-1.0, 3.4), gurultu=0.03, gurultu_olcek=0.5), C.KOK)
    cekim('arka', G, Y, G / 2, Y / 2, 1, EG)


def esya(ad_f, e=-0.32):
    return ad_f[0], isikli(ad_f[1], e, **ESYA_ISIK)


isler = [(a, isikli(f, -0.10)) for a, f in kopukler()] + [(a, isikli(f, -0.30, **ZEMIN_ISIK)) for a, f in [kare(w, t) for w in KARE for t in (0, 1)] + [('arka', arka)]]
isler += [esya(q) for q in [kaya(i) for i in range(3)] + [mercan(i) for i in range(4)] + [yosun(i) for i in range(2)] + [kristaller(i) for i in range(2)]]
isler += [esya(q) for q in [('inci_yuva', inci_yuva), ('inci', inci), ('oluk', oluk), ('simit', simit)] + [sandik(i) for i in range(3)] + [kapi(r, a) for r in (1, 2) for a in (0, 1)] + [dugme(r, a) for r in (1, 2) for a in (0, 1)]]
isler += [(a, isikli(f, -0.12)) for a, f in [hazine(b, r) for b in range(6) for r in range(5)] + [balik(i, k) for i in range(3) for k in (0, 1)]]
isler += [esya(q) for q in [('s_yildiz', sus_yildiz), ('s_kabuk', sus_kabuk)]] + [('baloncuk', baloncuk), ('kopuk_portre', isikli(portre, -0.10)), ('i_paket', isikli(i_paket, -0.2)), ('i_harita', isikli(i_harita, -0.15))]
if __name__ == '__main__':
    calistir(isler)
