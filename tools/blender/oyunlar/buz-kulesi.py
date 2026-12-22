"""Buz Kulesi: bereli sincap Zıp, dört kuşağın basamakları, buz tuğlalı kule duvarı, karlı köy, dağlar, bulut denizi, kuzey ışıkları (bkz. arac.py).

Basamakların dayanak noktası üst yüzeylerinin ortasıdır (oyundaki pl.y). Duvar döşemesi dikey olarak DUVAR_T birimde bir tekrar eder.
Bulutlar ve ay cevap-kosusu.py çizimlerinden gelir.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

GENLER = (62, 80, 102, 128, 158)            # basamak genişlikleri (çizim pikseli); oyun en yakınını en çok %13 esnetir
DUVAR_G, DUVAR_T = 3.4, 24.0

KAR = lambda: malzeme('kar', '#ffffff', 0.6, sss=0.25, r2='#e2eefc', aralik=(0.2, -1.2))
KARZ = lambda: malzeme('karz', '#e3eefc', 0.8, sss=0.15, r2='#fbfdff', aralik=(-1.0, 1.6))
BUZ = lambda: malzeme('buz', '#8fdcff', 0.12, sss=0.15, kaplama=0.8, r2='#e6fbff', aralik=(-1.6, 0.2), isima=0.12)
AHSAP = lambda: malzeme('ahsap', '#8f5a30', 0.75, gurultu=0.12, gurultu_olcek=1.6)
AHSAP2 = lambda: malzeme('ahsap2', '#c98b4e', 0.65, gurultu=0.10, gurultu_olcek=1.4)
CAM = lambda: malzeme('isikcam', '#ffd76a', 0.3, isima=1.1)
PIRINC = lambda: malzeme('pirinc', '#ffd257', 0.25, kaplama=0.6)


# ---------------------------------------------------------------- Zıp: atkısıyla takım bere
def bereli(poz, donuk=K.DONUK, kuyruk=0.0):
    kok = sincap('zip', poz, donuk, kuyruk)
    for o in kok.children_recursive:
        if o.name.startswith('percem'):
            o.hide_render = True
    bas = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'bas')
    b = bos('bere', bas, (0.0, 0, 1.12), (0, -7, 0))
    ORGU, SERIT = malzeme('bere', '#16b9b0', 0.85, r2='#35d3c4', aralik=(0.3, 1.2)), malzeme('bereserit', '#fff3dc', 0.85)
    kure('kubbe', (0, 0, 0), (1.35, 1.35, 1.30), ORGU, b, sekil=lambda x, y, z: (x * (1 + 0.018 * math.cos(18 * math.atan2(y, x))), y * (1 + 0.018 * math.cos(18 * math.atan2(y, x))), max(z, 0.46)), seg=108, hal=48)
    h = [(1.23 * math.cos(2 * math.pi * i / 36), 1.23 * math.sin(2 * math.pi * i / 36), 0.62) for i in range(37)]
    boru('serit', h, [0.215] * 37, SERIT, b, n=108, seg=14, kabart=lambda t, a: 1 + 0.07 * math.cos(2 * math.pi * 27 * t))
    kaynastir('ponpon', [(0, 0, 1.52, 0.34)] + [(0.24 * math.cos(q) * math.cos(e), 0.24 * math.sin(q) * math.cos(e), 1.52 + 0.24 * math.sin(e), 0.17) for q, e in ((k * 2.4, math.asin(-0.9 + 1.8 * k / 17)) for k in range(18))], SERIT, b, aralik=0.05, yumusat=1)
    return kok


def zip_kare(ad, poz, donuk=K.DONUK, orta=False):
    def f():
        if orta:                                     # havada takla: dayanak noktası gövdenin ortası (oyunda döndürülür)
            C.KOK.location = (0.25, 0, -1.85)
        bereli(poz, donuk)
        cekim(ad, 72, 74, 40, 37 if orta else 68, 4, 10)
    return ad, f


def zipler():
    P = K.kareler()
    L = [zip_kare(f'dur_{i}', P[f'dur_{i}']) for i in range(8)] + [zip_kare(f'kosu_{i}', P[f'kosu_{i}']) for i in range(8)]
    L += [zip_kare(a, P[a]) for a in ('yukari', 'tepe', 'asagi')]
    kayma = K.poz(kalca=0.35, egil=-5, bas=(0, -2, 0), ayak_l=(0.72, 0.62, 58), ayak_r=(0.62, 0.18, 52), el_l=(1.12, 0.85, 2.35), el_r=(1.12, 0.75, 2.75),
                  kuyruk=0.8, kuyruk_yat=-0.35, kulak=16, atki=3.4, atki_kalk=1.9, agiz='acik')
    takla = K.poz(kalca=0.10, egil=24, ezil=0.90, bas=(0, -20, 0), ayak_l=(0.62, 0.55, -8), ayak_r=(0.42, 0.72, -14), el_l=(0.85, 0.85, 1.05), el_r=(0.95, 0.75, 1.15),
                  kuyruk=-0.5, kuyruk_yat=0.9, kulak=-30, atki=1.0, atki_kalk=0.6, goz='mutlu', agiz='acik')
    return L + [zip_kare('kayma', kayma, -24), zip_kare('takla', takla, orta=True)]


# ---------------------------------------------------------------- basamaklar
def sarkitlar(W, z, rnd, mal, boy=1.0, sik=0.85, y=-0.45):
    n = max(3, round(W / sik))
    for i in range(n):
        x = -W / 2 + W * (i + rnd.uniform(0.25, 0.75)) / n
        if abs(x) > W / 2 - 0.45 or rnd.random() < 0.2:
            continue
        b, r = rnd.uniform(0.45, 1.35) * boy, rnd.uniform(0.12, 0.20)
        boru('sarkit', [(x, y, z), (x, y, z - b * 0.55), (x, y, z - b)], (r, r * 0.62, 0.012), mal, C.KOK, n=12, seg=12)


def kar_ortusu(W, rnd, derin=0.42, alt=-0.30, kalin=1.55):
    levha('ortu', dalgali(-W / 2 - 0.12, W / 2 + 0.12, 0.0, alt, 0.95, derin, rnd, uc=0.28), kalin, KAR(), y=-0.05, pah=0.17)


def basamak_orman(W, rnd):
    KB = malzeme('kabuk', '#8a5630', 0.85, gurultu=0.16, gurultu_olcek=2.2)
    IC, IC2 = malzeme('kesit', '#f0c48a', 0.7), malzeme('halka', '#c98f55', 0.7)
    tomruk(0.60, W - 0.25, KB, IC, IC2, (0, 0, -0.68), 0)
    for x in (-W / 2 + 0.95, W / 2 - 0.95):          # halat sargı
        for k in range(3):
            q = x + 0.17 * (k - 1)
            boru('halat', [(q, 0.66 * math.cos(2 * math.pi * i / 16), -0.68 + 0.66 * math.sin(2 * math.pi * i / 16)) for i in range(17)], [0.10] * 17, malzeme('ip', '#f4d9a4', 0.8), C.KOK, n=34, seg=8)
    sarkitlar(W, -1.10, rnd, BUZ(), 0.75)
    kar_ortusu(W, rnd)


def basamak_buz(W, rnd):
    G = malzeme('buzgovde', '#3fa9ee', 0.16, sss=0.1, kaplama=0.9, r2='#a6e8ff', aralik=(-0.55, 0.5), isima=0.10)
    kutu('govde', (0, 0, -0.62), (W, 1.5, 1.18), G, pah=0.26)
    for i in range(max(2, round(W / 1.9))):          # buzun içindeki açık damarlar
        x = -W / 2 + 0.6 + (W - 1.2) * rnd.random()
        kutu('damar', (x, -0.75, -0.66 + rnd.uniform(-0.12, 0.12)), (0.12, 0.05, rnd.uniform(0.35, 0.70)), malzeme('damar', '#e9fbff', 0.3, isima=0.4), pah=0.02, rot=(0, rnd.uniform(24, 44), 0))
    kutu('parlak', (0, -0.05, -0.10), (W + 0.10, 1.62, 0.22), malzeme('buzust', '#cbf3ff', 0.2, kaplama=0.7, isima=0.10), pah=0.10)
    sarkitlar(W, -1.10, rnd, BUZ(), 1.0, 0.75)
    for x in ((-W / 2 + rnd.uniform(0.9, 1.4)), (W / 2 - rnd.uniform(0.9, 1.6))):
        g = rnd.uniform(0.7, 1.05)
        levha('karyama', dalgali(x - g, x + g, 0.03, -0.24, 0.6, 0.30, rnd, uc=0.14), 1.68, KAR(), y=-0.05, pah=0.12)


def basamak_bulut(W, rnd):
    M = malzeme('bulutb', '#ffb9c6', 0.9, r2='#fff7f2', aralik=(-1.35, -0.25), sss=0.2)
    n = max(4, round(W / 1.25))
    T = []
    for i in range(n):
        u = (i + 0.5) / n
        r = 0.62 + 0.24 * math.sin(math.pi * u) + rnd.uniform(-0.05, 0.10)
        T.append((-W / 2 + 0.55 + (W - 1.1) * u, rnd.uniform(-0.25, 0.1), -0.62 - rnd.uniform(0, 0.22), r))
    T.append((0, 0, -0.50, W / 2 - 0.35, 0.80, 0.55))
    kaynastir('bulut', T, M, aralik=0.07, yumusat=5, kes=0.0)
    for x in (-W * 0.26, W * 0.22):
        P = []
        for k in range(10):
            a, q = math.pi / 2 + 2 * math.pi * k / 10, 0.26 if k % 2 == 0 else 0.12
            P.append((q * math.cos(a), q * math.sin(a)))
        levha('yildiz', P, 0.14, malzeme('altin2', '#ffcf3a', 0.25, kaplama=0.7, isima=0.25), y=-0.92, pah=0.04, yer=(x, -0.72))


def basamak_gece(W, rnd):
    G = malzeme('gecegovde', '#5a43c4', 0.2, kaplama=0.8, r2='#9b7bff', aralik=(-0.6, 0.5), isima=0.16)
    kutu('govde', (0, 0, -0.60), (W, 1.45, 1.12), G, pah=0.24)
    kutu('kenar', (0, -0.05, -0.11), (W + 0.14, 1.62, 0.24), malzeme('geceust', '#c3b2ff', 0.3, kaplama=0.6, isima=0.14), pah=0.11)
    n = max(3, round(W / 1.5))
    for i in range(n):                               # alttan sarkan ışıklı kristaller
        x = -W / 2 + 0.55 + (W - 1.1) * (i + rnd.uniform(0.2, 0.8)) / n
        r = ('#6ff5e0', '#ff9df0', '#8fc3ff')[i % 3]
        kristal((x, -0.35, -1.02), rnd.uniform(0.17, 0.26), rnd.uniform(0.7, 1.35), malzeme('gk' + r, r, 0.15, isima=0.6, kaplama=0.5), rot=(180, rnd.uniform(-14, 14), 20 * i))
    for i in range(max(2, round(W / 2.6))):
        x = -W / 2 + 0.8 + (W - 1.6) * rnd.random()
        kure('isilti', (x, -0.74, -0.62 + rnd.uniform(-0.2, 0.2)), 0.075, malzeme('beyazisik', '#ffffff', 0.3, isima=1.2), C.KOK, seg=12, hal=8)


BASAMAK = {'orman': basamak_orman, 'buz': basamak_buz, 'bulut': basamak_bulut, 'gece': basamak_gece}


def basamak(tema, g):
    def f():
        BASAMAK[tema](g / 10, random.Random(g * 7 + len(tema)))
        cekim(f'{tema}_{g}', g + 16, 44, g / 2 + 8, 12, 3.4, 10)
    return f'{tema}_{g}', f


# ---------------------------------------------------------------- kule duvarı (dikey döşeme)
def duvar():
    rnd = random.Random(9)
    R = [malzeme(f'tugla{i}', r, 0.22, sss=0.1, kaplama=0.7, gurultu=0.05, gurultu_olcek=0.9, isima=0.06) for i, r in enumerate(('#7cc8f2', '#93d6f8', '#6ab6e8', '#a9e2fb'))]
    ARA = malzeme('derz', '#e4f3ff', 0.8, isima=0.05)
    kutu('derz', (0, 0.5, 0), (DUVAR_G - 0.5, 1.2, DUVAR_T * 3), ARA, pah=0.05)
    n = 10
    h = DUVAR_T / n
    for i in range(n):
        orta = (-0.55, 0.6, 0.0)[i % 3] + rnd.uniform(-0.12, 0.12)
        sag = DUVAR_G / 2 - rnd.uniform(0.0, 0.28)
        sol = -DUVAR_G / 2 + rnd.uniform(0.0, 0.28)
        parcalar = [(sol, orta - 0.06), (orta + 0.06, sag)] if i % 4 != 3 else [(sol, sag)]
        for j, (a, b) in enumerate(parcalar):
            m, y = R[rnd.randrange(4)], rnd.uniform(-0.18, 0.05)
            for k in (-1, 0, 1):
                kutu('tugla', ((a + b) / 2, y, (i + 0.5) * h - DUVAR_T / 2 + k * DUVAR_T), (b - a, 1.6, h - 0.14), m, pah=0.24)
        if i % 3 == 0:                               # derzde kar birikintisi
            x, g = rnd.uniform(-0.6, 0.6), rnd.uniform(0.55, 0.95)
            for k in (-1, 0, 1):
                kure('karcik', (x, -0.78, i * h - DUVAR_T / 2 + 0.04 + k * DUVAR_T), (g, 0.30, 0.17), KAR(), C.KOK, seg=28, hal=14)
    cekim('duvar', 40, round(DUVAR_T * 10), 20, round(DUVAR_T * 5), 3.4, 0)


# ---------------------------------------------------------------- süsler, tabela, parçacıklar
def yildiz_(r, kalin, m, eb=None, y=0.0, yer=(0, 0), pah=0.05):
    P = []
    for k in range(10):
        a, q = math.pi / 2 + 2 * math.pi * k / 10, (1.0 if k % 2 == 0 else 0.48) * r
        P.append((q * math.cos(a), q * math.sin(a)))
    return levha('yildiz', P, kalin, m, eb, y=y, pah=pah, yer=yer)


def kardanadam(x=0.0, y=0.0, z=0.0, o=1.0):
    b = bos('kardan', C.KOK, (x, y, z), (0, 0, -14))
    b.scale = (o,) * 3
    M = malzeme('karadam', '#ffffff', 0.6, sss=0.25, r2='#dbe9fb', aralik=(0.8, -0.9))
    for zz, r in ((0.78, 0.98), (2.05, 0.70), (3.02, 0.55)):
        kure('top', (0, 0, zz), (r, r, r * 0.94), M, b, seg=48, hal=30)
    KOM, AT = malzeme('komur', '#3b3140', 0.5), malzeme('katki', '#ff6f59', 0.75)
    for dx in (-0.19, 0.19):
        kure('goz', (dx, -0.50, 3.14), 0.072, KOM, b, seg=14, hal=10)
    for i in range(5):
        a = math.radians(-42 + 21 * i)
        kure('agiz', (0.27 * math.sin(a), -0.515, 2.98 - 0.17 * math.cos(a)), 0.036, KOM, b, seg=10, hal=8)
    boru('havuc', [(0, -0.50, 3.03), (0.05, -0.75, 3.02), (0.10, -1.02, 3.00)], (0.10, 0.07, 0.01), malzeme('havuc', '#ff8c2a', 0.5), b, n=10, seg=12)
    for zz in (1.90, 2.22):
        kure('dugme', (0, -0.69, zz), 0.075, KOM, b, seg=12, hal=8)
    boru('atki', [(0.50 * math.cos(2 * math.pi * i / 20), 0.50 * math.sin(2 * math.pi * i / 20), 2.60) for i in range(21)], [0.17] * 21, AT, b, n=50, seg=12)
    boru('atkiuc', [(0.26, -0.48, 2.55), (0.36, -0.68, 2.10), (0.34, -0.72, 1.70)], (0.16, 0.18, 0.17), AT, b, n=14, seg=12, yassi=0.35)
    for s in (-1, 1):
        boru('dal', [(0.55 * s, 0, 2.15), (1.05 * s, -0.05, 2.50), (1.45 * s, -0.05, 2.85)], (0.07, 0.055, 0.03), AHSAP(), b, n=10, seg=8)
        boru('dal2', [(1.10 * s, -0.05, 2.55), (1.38 * s, -0.08, 2.52)], (0.04, 0.02), AHSAP(), b, n=5, seg=6)
    kure('sapka', (0, 0, 3.42), (0.50, 0.50, 0.42), malzeme('ksapka', '#7a6ff0', 0.8), b, sekil=lambda x, yy, zz: (x, yy, max(zz, -0.05)), seg=36, hal=20)
    kure('spon', (0, 0, 3.92), 0.15, malzeme('bereserit', '#fff3dc', 0.85), b, seg=16, hal=10)
    return b


def fener(x=0.0, y=0.0, z=0.0, o=1.0):
    """Karlı sokak lambası: sarı ışıklı cam."""
    b = bos('fener', C.KOK, (x, y, z))
    b.scale = (o,) * 3
    D = malzeme('demir', '#4a5a7a', 0.4, kaplama=0.5)
    boru('direk', [(0, 0, -0.1), (0, 0, 1.8), (0, 0, 3.6)], (0.16, 0.10, 0.10), D, b, n=10, seg=14)
    kure('taban', (0, 0, 0.05), (0.36, 0.36, 0.22), D, b, seg=20, hal=12)
    kutu('cam', (0, 0, 4.12), (0.72, 0.72, 0.92), CAM(), b, pah=0.10)
    for sx in (-1, 1):
        for sy in (-1, 1):
            kutu('cita', (0.35 * sx, 0.35 * sy, 4.12), (0.10, 0.10, 0.98), D, b, pah=0.03)
    kutu('tab', (0, 0, 3.62), (0.95, 0.95, 0.14), D, b, pah=0.05)
    kure('cati', (0, 0, 4.58), (0.72, 0.72, 0.44), D, b, sekil=lambda x_, y_, z_: (x_ * (1 - 0.6 * max(0, z_)), y_ * (1 - 0.6 * max(0, z_)), max(z_, 0)), seg=24, hal=16)
    kure('kar', (0, -0.02, 4.72), (0.62, 0.62, 0.40), KAR(), b, sekil=lambda x_, y_, z_: (x_ * (1 - 0.5 * max(0, z_)), y_ * (1 - 0.5 * max(0, z_)), max(z_, -0.1)), seg=24, hal=16)
    return b


def karyigin(x0, x1, rnd, z=0.0, y=-0.3, b=0.35):
    n = max(3, round((x1 - x0) / 0.8))
    kaynastir('yigin', [(x0 + (x1 - x0) * (i + 0.5) / n, y + rnd.uniform(-0.15, 0.15), z, rnd.uniform(0.6, 0.9), 0.55, b * rnd.uniform(0.7, 1.2)) for i in range(n)], KAR(), aralik=0.06, yumusat=4)


def tabela():
    """Her on basamakta bir: üstüne sayıyı oyun yazar (pano ortası dayanak noktasının 27 piksel üstünde, 26 x 15)."""
    A, B = AHSAP(), AHSAP2()
    boru('direk', [(0, 0.15, -0.05), (0, 0.15, 1.5), (0, 0.15, 3.7)], (0.17, 0.14, 0.14), A, C.KOK, n=10, seg=14)
    kutu('cerceve', (0, 0, 2.72), (3.20, 0.36, 2.05), B, pah=0.18)
    kutu('pano', (0, -0.17, 2.72), (2.72, 0.16, 1.58), malzeme('pano', '#fff2cf', 0.6), pah=0.08)
    levha('kar', dalgali(-1.72, 1.72, 4.02, 3.66, 0.7, 0.26, random.Random(3), uc=0.16), 0.62, KAR(), y=0.0, pah=0.13)
    karyigin(-0.7, 0.7, random.Random(5), b=0.30)
    cekim('tabela', 42, 50, 21, 45, 4, 10)


def sus(ad, gen, yuk, kur, kat=4):
    def f():
        kur()
        cekim('s_' + ad, gen, yuk, gen / 2, yuk - 5, kat, 10)
    return 's_' + ad, f


def s_cam():
    b = C.KOK
    C.KOK = bos('kucuk', b)
    C.KOK.scale = (0.40,) * 3
    cam_agaci('#2d7a6d', '#5fb39a', '#6a4a3c', 3, kar=True)
    C.KOK = b
    karyigin(-0.7, 0.7, random.Random(2), b=0.26)


def s_kristal():
    for x, r, b, t, r_ in ((0, 0.40, 2.3, 2, '#58e6ff'), (-0.62, 0.27, 1.5, -16, '#8f9bff'), (0.60, 0.28, 1.7, 15, '#62f0c0')):
        kristal((x, -abs(x) * 0.2, -0.05), r, b, malzeme('ck' + r_, r_, 0.15, isima=0.55, kaplama=0.5), rot=(0, t, 20))
    karyigin(-0.9, 0.9, random.Random(3), b=0.26)


def s_yildiz():
    M = malzeme('altin2', '#ffcf3a', 0.25, kaplama=0.7, isima=0.35)
    boru('cubuk', [(0, 0.05, 0), (0, 0.05, 1.0), (0, 0.05, 1.9)], (0.08, 0.07, 0.07), malzeme('geceust', '#c3b2ff', 0.3, kaplama=0.6, isima=0.14), C.KOK, n=8, seg=10)
    yildiz_(0.85, 0.36, M, yer=(0, 2.45), pah=0.09)


def tane():
    """Altı kollu kar tanesi: kombo izi."""
    M = malzeme('tane', '#ffffff', 0.25, kaplama=0.7, isima=0.45, r2='#cfeeff', aralik=(0.9, -0.9))
    for i in range(6):
        k = bos('kol', C.KOK, rot=(0, 60 * i, 0))
        kutu('kol', (0, 0, 0.46), (0.17, 0.17, 0.92), M, k, pah=0.06)
        for s in (-1, 1):
            kutu('cata', (0.15 * s, 0, 0.62), (0.13, 0.14, 0.40), M, k, pah=0.05, rot=(0, 45 * s, 0))
    kure('orta', (0, 0, 0), (0.24, 0.16, 0.24), M, C.KOK, seg=20, hal=12)
    cekim('tane', 24, 24, 12, 12, 4, 0)


def kartoz():
    kaynastir('toz', [(-0.8, 0, 0.45, 0.55), (0.0, 0, 0.75, 0.68), (0.85, 0, 0.42, 0.50), (0.2, -0.3, 0.35, 0.55)], malzeme('kartoz', '#d6e7fb', 0.95, r2='#ffffff', aralik=(0, 1.2), sss=0.2), aralik=0.07, yumusat=5)
    cekim('kartoz', 34, 24, 17, 20, 3, 10)


# ---------------------------------------------------------------- manzara katmanları (1600 genişlik, x = 0 kulenin ortası)
def dag():
    rnd = random.Random(14)
    T = 190.0
    for sira, (y, n, b0, b1, r0, r1, alt, ust) in enumerate(((120, 8, 20, 29, 16, 21, '#8fb0e4', '#dbe9fd'), (78, 9, 12, 20, 12, 16, '#5f89cf', '#f4f9ff'))):
        for i in range(n):
            x = -T / 2 + T * (i + rnd.uniform(0.25, 0.75)) / n
            b, r = rnd.uniform(b0, b1), rnd.uniform(r0, r1)
            M = malzeme(f'dag{sira}{i}', alt, 0.95, r2=ust, aralik=(b * 0.30, b * 0.52))
            D = rnd.uniform(0, 6)
            kure('dag', (x, y + 3 * (i % 3), -2), (r, r * 0.7, b), M, C.KOK, sekil=lambda a, c, z, D=D: (a * (1 - 0.94 * max(0, z)) * (1 + 0.17 * math.cos(5 * math.atan2(c, a) + D) + 0.09 * math.cos(11 * math.atan2(c, a) + 4 * z) + 0.045 * math.cos(23 * math.atan2(c, a) - 7 * z)), c * (1 - 0.94 * max(0, z)), z * (1 + 0.05 * math.cos(7 * math.atan2(c, a) + D))), seg=132, hal=64)
    for n, y, r, bas, renk_, z in ((9, 52, 18, 0.46, ('#a7c6f0', '#d3e4fb'), -4), (10, 34, 16, 0.38, ('#bdd5f5', '#e2eefd'), -5)):
        M = malzeme('tepe' + renk_[0], renk_[0], 0.95, r2=renk_[1], aralik=(1, 7))
        for i in range(n):
            x = -T / 2 + T * (i + rnd.uniform(0.1, 0.9)) / n
            kure('tepe', (x, y + 0.3 * i, z), (r * rnd.uniform(0.9, 1.3), r * 0.5, r * bas * rnd.uniform(0.8, 1.2)), M, C.KOK, seg=72, hal=40)
    kutu('taban', (0, 20, -4.0), (T + 30, 2, 8.0), malzeme('dagtaban', '#c3d9f6', 0.95), pah=0.3)
    geri = isik_ayari(0.70, 0.55, 0.5, 0.85)
    cekim('dag', 1600, 420, 800, 400, 1.25, 4)
    geri()


def ev(x, y, z, o, duv, dam, don=0):
    """Karlı küçük ev: ışıklı pencereler, kapı, tüten baca."""
    b = bos('ev', C.KOK, (x, y, z), (0, 0, don))
    b.scale = (o,) * 3
    D, T, A = malzeme('evd' + duv, duv, 0.8, gurultu=0.06, gurultu_olcek=0.8), malzeme('evt' + dam, dam, 0.7), AHSAP()
    kutu('duvar', (0, 0, 1.7), (5.4, 4.0, 3.6), D, b, pah=0.12)
    levha('alin', [(-2.7, 3.4), (2.7, 3.4), (0, 6.1)], 3.9, D, b, pah=0.06)
    for s in (-1, 1):
        kutu('dam', (1.62 * s, 0, 4.92), (4.35, 4.9, 0.34), T, b, pah=0.10, rot=(0, 45 * s, 0))
        kutu('damkar', (1.52 * s, -0.05, 5.26), (4.10, 5.05, 0.52), KAR(), b, pah=0.24, rot=(0, 45 * s, 0))
    kure('mahya', (0, -0.05, 6.72), (0.62, 2.55, 0.42), KAR(), b, seg=28, hal=16)
    kutu('baca', (1.55, 0.6, 6.4), (0.85, 0.85, 2.0), malzeme('tugla', '#c0694c', 0.85), b, pah=0.08)
    kure('bacakar', (1.55, 0.6, 7.45), (0.62, 0.62, 0.30), KAR(), b, seg=24, hal=12)
    for x_ in (-1.45, 1.45):
        kutu('per', (x_, -2.03, 2.0), (1.35, 0.14, 1.35), A, b, pah=0.05)
        kutu('cam', (x_, -2.10, 2.0), (1.08, 0.10, 1.08), CAM(), b, pah=0.03)
        kutu('kay', (x_, -2.17, 2.0), (0.11, 0.06, 1.10), A, b, pah=0.02)
        kutu('kay', (x_, -2.17, 2.0), (1.10, 0.06, 0.11), A, b, pah=0.02)
        kure('kayk', (x_, -2.25, 1.28), (0.80, 0.24, 0.15), KAR(), b, seg=24, hal=12)
    kutu('kapi', (0, -2.05, 1.05), (1.15, 0.14, 2.1), malzeme('kapi' + dam, dam, 0.6), b, pah=0.10)
    kure('tokmak', (0.36, -2.17, 1.05), 0.09, PIRINC(), b, seg=12, hal=8)
    kure('tepecam', (0, -1.98, 4.45), (0.46, 0.10, 0.46), CAM(), b, seg=28, hal=16)
    n = 5
    kaynastir('duman', [(1.55 + 0.28 * i + 0.2 * math.sin(2 * i), 0.6, 8.1 + 0.72 * i, 0.26 + 0.11 * i) for i in range(n)], malzeme('duman', '#f2f6fd', 0.95, sss=0.2), b, aralik=0.09, yumusat=5)


def agac_koy(x, y, z, o, kur):
    ana = C.KOK
    C.KOK = bos('agac', ana, (x, y, z), (0, 0, 40 * x))
    C.KOK.scale = (o,) * 3
    kur()
    C.KOK = ana


CAMLAR = [lambda: cam_agaci('#2d7a6d', '#5fb39a', '#6a4a3c', kar=True), lambda: cam_agaci('#37867e', '#74c2ad', '#6a4a3c', 3, kar=True, boy=0.85), lambda: cam_agaci('#2a6f78', '#58a8a4', '#6a4a3c', kar=True, boy=0.95)]


def koy():
    rnd = random.Random(22)
    T = 190.0
    KA = malzeme('koykar', '#cfe0f8', 0.9, sss=0.1, r2='#fbfdff', aralik=(-3, 4))
    for n, y, r, bas, z in ((8, 44, 17, 0.40, 1.0), (9, 20, 15, 0.30, -1.5), (9, 6, 13, 0.22, -2.6)):
        for i in range(n):
            x = -T / 2 + T * (i + rnd.uniform(0.15, 0.85)) / n
            kure('tepe', (x, y + 0.2 * i, z), (r * rnd.uniform(1.0, 1.4), r * 0.5, r * bas * rnd.uniform(0.8, 1.2)), KA, C.KOK, seg=72, hal=40)
    kutu('taban', (0, 0.5, -7.3), (T + 30, 12, 12.0), malzeme('koytaban', '#dbe8fb', 0.9), pah=0.4)
    for i in range(26):
        x = -86 + 172 * (i + rnd.uniform(0.1, 0.9)) / 26
        agac_koy(x, 34 + rnd.uniform(0, 5), rnd.uniform(4.2, 6.5), rnd.uniform(0.85, 1.25), CAMLAR[i % 3])
    for i in range(20):
        x = -86 + 172 * (i + rnd.uniform(0.1, 0.9)) / 20
        agac_koy(x, 15 + rnd.uniform(0, 3), rnd.uniform(0.6, 1.8), rnd.uniform(0.8, 1.15), CAMLAR[(i + 1) % 3])
    for x, y, z, o, d, dam, don in ((-61, 9, 0.2, 1.35, '#f2c98f', '#d9543f', 12), (-33, 10, 0.4, 1.20, '#e8a56b', '#3f7fc0', 6), (-9.5, 9, 0.1, 1.15, '#f6d7a2', '#4c9a6a', 8),
                                    (11.5, 11, 0.6, 1.0, '#f0b98a', '#d9543f', -8), (37, 9, 0.2, 1.3, '#f4cf98', '#7a6ff0', -10), (66, 10, 0.4, 1.2, '#e8a56b', '#d9543f', -14)):
        ev(x, y, z, o, d, dam, don)
    for x in (-74, -47.5, -21.5, 1.5, 24.5, 51.5, 79):
        agac_koy(x, 7, rnd.uniform(-0.6, 0.0), rnd.uniform(0.75, 1.0), CAMLAR[int(abs(x)) % 3])
    for x in (-41.5, -2.6, 18.5, 46):
        fener(x, 5.5, -0.2, 1.25)
    geri = isik_ayari(0.74, 0.62, 0.7, 0.85)
    cekim('koy', 1600, 330, 800, 262, 1.25, 7)
    geri()


def yer():
    """Kulenin dibi: üst yüzeyi z = 0 olan kar; süsler oyun alanının arkasında."""
    rnd = random.Random(33)
    kutu('zemin', (0, 5.8, -6.0), (190, 14, 12.0), malzeme('zeminkar', '#f6faff', 0.8, sss=0.15, r2='#a9c9ef', aralik=(5.4, -4.5)), pah=0.5)
    for i in range(16):
        x = -86 + 172 * (i + rnd.uniform(0.1, 0.9)) / 16
        if abs(x) > 25:
            kure('tumsek', (x, 8.5, -0.6), (rnd.uniform(5, 9), 3.2, rnd.uniform(1.2, 2.6)), KARZ(), C.KOK, seg=60, hal=30)
    for i in range(40):                              # önde kar öbekleri: düz çizgi kırılsın
        x = -86 + 172 * (i + rnd.uniform(0.1, 0.9)) / 40
        kure('obek', (x, -1.05, -rnd.uniform(0.35, 0.8)), (rnd.uniform(1.6, 3.6), 0.65, rnd.uniform(0.35, 0.62)), KARZ(), C.KOK, seg=40, hal=20)
    for x, y, o in ((-29, 5, 1.05), (-37, 7, 1.3), (-52, 6, 1.15), (-70, 7, 1.35), (31, 6, 1.2), (47, 7, 1.35), (59, 5, 1.0), (75, 7, 1.3)):
        agac_koy(x, y, -0.1, o, CAMLAR[int(abs(x)) % 3])
    kardanadam(-13.6, 3.6, -0.05, 1.45)
    kardanadam(39.5, 2.5, -0.05, 1.7)
    fener(14.6, 3.6, -0.05, 1.35)
    fener(-43.5, 2.6, -0.05, 1.6)
    fener(53.5, 2.6, -0.05, 1.6)
    M = malzeme('kkaya', '#8c98b5', 0.8, r2='#c3cde2', aralik=(-0.7, 0.9))
    for x, o in ((-61, 1.5), (66, 1.7), (24.8, 0.9), (-24.6, 0.8)):
        tas((x, 2.2, 0.3 * o), (1.5 * o, 1.0 * o, 1.0 * o), M, int(abs(x)))
        kure('taskar', (x, 2.0, 1.05 * o), (1.05 * o, 0.8 * o, 0.36 * o), KAR(), C.KOK, seg=32, hal=16)
    geri = isik_ayari(0.76, 0.62, 0.7, 0.85)
    cekim('yer', 1600, 260, 800, 150, 1.25, 10)
    geri()


def bulutdeniz():
    rnd = random.Random(41)
    T = 190.0
    for y, z, r, m, n in ((24, 1.2, 4.6, malzeme('bd1', '#f6b3c8', 0.95, r2='#ffdfe6', aralik=(-3, 5), sss=0.1), 46), (10, -1.2, 4.0, malzeme('bd2', '#f9c0cf', 0.95, r2='#ffeef0', aralik=(-3, 3.6), sss=0.1), 54), (0, -3.6, 3.6, malzeme('bd3', '#ffd3dc', 0.95, r2='#fff8f6', aralik=(-3, 1.8), sss=0.1), 60)):
        L = []
        for i in range(n):
            q = r * rnd.choice((0.45, 0.65, 0.85, 1.1)) * rnd.uniform(0.9, 1.1)
            L.append((-T / 2 + T * (i + rnd.uniform(0, 1)) / n, y, z, q * 1.5, q, q))
        if y:                                        # sıraların arası dolu; en öndeki sıranın altı bulut gibi dalgalı kalır
            kutu('dolgu', (0, y + 0.5, (z - 5.2) / 2), (T + 30, 2.4, z + 5.2), m, pah=0.5)
        kaynastir('deniz', L, m, aralik=0.28, yumusat=12)
    geri = isik_ayari(0.74, 0.6, 0.7, 0.9)
    cekim('bulutdeniz', 1600, 240, 800, 120, 1.2, 8)
    geri()


def isikperde(ad, renkler, tohum):
    """Kuzey ışığı: dikey çizgili, yukarı doğru eriyen ışık perdesi (yarı saydam)."""
    m = bpy.data.materials.get(ad) or bpy.data.materials.new(ad)
    nt = m.node_tree
    nt.nodes.clear()
    N, B = nt.nodes.new, nt.links.new
    cik, kar_, say, isi = N('ShaderNodeOutputMaterial'), N('ShaderNodeMixShader'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeEmission')
    t, u = N('ShaderNodeAttribute'), N('ShaderNodeAttribute')
    t.attribute_name, u.attribute_name = 't', 'u'
    rampa = N('ShaderNodeValToRGB')
    rampa.color_ramp.elements[0].color, rampa.color_ramp.elements[1].color = renk(renkler[0]), renk(renkler[2])
    rampa.color_ramp.elements.new(0.42).color = renk(renkler[1])
    boyca = N('ShaderNodeValToRGB')                    # alt kenarda hızla belirir, yukarıda erir
    boyca.color_ramp.interpolation = 'EASE'
    E = boyca.color_ramp.elements
    E[0].position, E[0].color, E[1].position, E[1].color = 0.0, (0, 0, 0, 1), 1.0, (0, 0, 0, 1)
    E.new(0.10).color = (1, 1, 1, 1)
    E.new(0.45).color = (0.42, 0.42, 0.42, 1)
    gur = N('ShaderNodeTexNoise')
    gur.noise_dimensions = '1D'
    gur.inputs['Scale'].default_value, gur.inputs['Detail'].default_value = 26, 4
    ar, c1, c2, uc = N('ShaderNodeMapRange'), N('ShaderNodeMath'), N('ShaderNodeMath'), N('ShaderNodeValToRGB')
    ar.inputs['From Min'].default_value, ar.inputs['From Max'].default_value, ar.inputs['To Min'].default_value, ar.inputs['To Max'].default_value = 0.30, 0.72, 0.25, 0.85
    uc.color_ramp.interpolation = 'EASE'
    U = uc.color_ramp.elements
    U[0].position, U[0].color, U[1].position, U[1].color = 0.0, (0, 0, 0, 1), 1.0, (0, 0, 0, 1)
    U.new(0.22).color = (1, 1, 1, 1)
    U.new(0.78).color = (1, 1, 1, 1)
    c1.operation = c2.operation = 'MULTIPLY'
    B(t.outputs['Fac'], rampa.inputs[0]); B(rampa.outputs[0], isi.inputs['Color']); B(t.outputs['Fac'], boyca.inputs[0])
    B(u.outputs['Fac'], gur.inputs['W']); B(gur.outputs[0], ar.inputs['Value']); B(ar.outputs[0], c1.inputs[0]); B(boyca.outputs[0], c1.inputs[1])
    B(u.outputs['Fac'], uc.inputs[0]); B(c1.outputs[0], c2.inputs[0]); B(uc.outputs[0], c2.inputs[1])
    B(c2.outputs[0], kar_.inputs[0]); B(say.outputs[0], kar_.inputs[1]); B(isi.outputs[0], kar_.inputs[2]); B(kar_.outputs[0], cik.inputs['Surface'])
    isi.inputs['Strength'].default_value = 1.0
    rnd = random.Random(tohum)
    f1, f2, f3 = (rnd.uniform(0, 6) for _ in range(3))
    n, h = 260, 24
    v, f, T_, U_ = [], [], [], []
    for i in range(n + 1):
        q = i / n
        x = -42 + 84 * q
        taban = 2.6 * math.sin(2.1 * math.pi * q + f1) + 1.1 * math.sin(5.3 * math.pi * q + f2)
        boy = 15 + 4.5 * math.sin(3.1 * math.pi * q + f3)
        for j in range(h + 1):
            s = j / h
            v.append((x + 2.2 * s, 3 * math.sin(7 * q + f1), taban + boy * s))
            T_.append(s)
            U_.append(q)
    for i in range(n):
        for j in range(h):
            a = i * (h + 1) + j
            f.append((a, a + h + 1, a + h + 2, a + 1))
    o = nesne('perde', v, f, m, C.KOK)
    for ad_, L in (('t', T_), ('u', U_)):
        a = o.data.attributes.get(ad_) or o.data.attributes.new(ad_, 'FLOAT', 'POINT')
        a.data.foreach_set('value', L)
    return o


def kuzey():
    isikperde('perde1', ('#5dffc0', '#3fd8e8', '#8f6bff'), 3)
    o = isikperde('perde2', ('#7dffd8', '#7a9bff', '#e07bff'), 8)
    o.location = (6, 8, 5.5)
    cekim('kuzey', 960, 300, 480, 240, 1.0, 0)


# ---------------------------------------------------------------- arayüz resimleri
def zip_kar():
    """Bitiş kartı: yumuşak kara oturmuş, neşesi yerinde Zıp."""
    p = K.poz(kalca=-0.50, egil=-6, ezil=0.98, bas=(0, 6, 4), ayak_l=(1.15, 0.12, 62), ayak_r=(1.05, 0.12, 60), el_l=(0.45, 1.15, 0.95), el_r=(0.60, 1.05, 1.0), kuyruk=0.4, kuyruk_yat=0.1, kulak=4, atki=1.0, atki_kalk=0.2, goz='acik', agiz='acik')
    kok = bereli(p, -58)
    kok.location.z = 0.05
    bas = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'bas')
    kaynastir('baskar', [(0.62, -0.42, 2.14, 0.34, 0.34, 0.17), (0.35, -0.78, 2.04, 0.26, 0.26, 0.14)], KAR(), bas, aralik=0.06, yumusat=3)
    rnd = random.Random(6)
    kaynastir('yigin', [(rnd.uniform(-2.5, 2.5), rnd.uniform(-1.6, 1.0), -0.15, rnd.uniform(0.8, 1.3), 0.9, rnd.uniform(0.35, 0.72)) for _ in range(20)] + [(0, 0, -0.25, 3.2, 2.0, 0.55)], KAR(), aralik=0.08, yumusat=5)
    cekim('zip_kar', 92, 78, 46, 66, 7, 12)


def zip_sevinc():
    bereli(dict(K.kareler()['sevinc_2'], kalca=0.5), -58, 4)
    cekim('zip_sevinc', 76, 84, 40, 76, 7, 12)


def i_kule():
    M = malzeme('ikdag', '#5f9be6', 0.6, r2='#ffffff', aralik=(0.55, 1.15))
    for x, y, r, b in ((-0.55, 0.3, 1.0, 1.9), (0.45, 0, 1.15, 2.5)):
        kure('d', (x, y, 0), (r, r * 0.8, b), M, C.KOK, sekil=lambda a, c, z: (a * (1 - 0.92 * max(0, z)) * (1 + 0.10 * math.cos(5 * math.atan2(c, a))), c * (1 - 0.92 * max(0, z)), max(z, 0)), seg=60, hal=40)
    boru('gonder', [(0.45, 0, 2.3), (0.45, 0, 2.9), (0.45, 0, 3.5)], (0.07, 0.06, 0.06), AHSAP(), C.KOK, n=6, seg=10)
    levha('flama', [(0.48, 2.85), (1.45, 3.12), (0.48, 3.45)], 0.12, malzeme('flama', '#ff6f59', 0.5), y=0, pah=0.05)
    karyigin(-1.5, 1.7, random.Random(4), b=0.3)
    cekim('i_kule', 40, 46, 20, 40, 8, 10)


def i_ok():
    """Dokunmatik düğmenin oku (sağa bakar; oyunda çevrilir)."""
    levha('ok', [(-0.95, 0.42), (0.10, 0.42), (0.10, 1.02), (1.15, 0.0), (0.10, -1.02), (0.10, -0.42), (-0.95, -0.42)], 0.55, malzeme('ok', '#ffffff', 0.35, kaplama=0.5, isima=0.12), pah=0.20)
    cekim('i_ok', 30, 30, 15, 15, 6, 0)


isler = zipler() + [basamak(t, g) for t in BASAMAK for g in GENLER] + [('duvar', duvar), ('tabela', tabela), ('tane', tane), ('kartoz', kartoz)]
isler += [sus('cam', 30, 44, s_cam), sus('kardan', 34, 48, lambda: kardanadam(o=0.92)), sus('kristal', 32, 34, s_kristal), sus('fener', 22, 54, lambda: (fener(o=0.92), karyigin(-0.6, 0.6, random.Random(8), b=0.24))), sus('yildiz', 28, 42, s_yildiz)]
isler += [('dag', dag), ('koy', koy), ('yer', yer), ('bulutdeniz', bulutdeniz), ('kuzey', kuzey), ('zip_kar', zip_kar), ('zip_sevinc', zip_sevinc), ('i_kule', i_kule), ('i_ok', i_ok)]
calistir(isler)
