"""Kelime Kurtarma: pilot Top, hasır sepet, balonlar, paraşüt, 6 yavru hayvan (3 renk, 2 duruş), mor taşlı uçan adalar, bulutlar (bkz. arac.py).

Dayanak noktaları: sepet ve Top → sepet ağzının ortası; balon → düğümün altı (ip oraya bağlanır); yavru ve ada → basılan yüzey.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

PI2 = 2 * math.pi
EG = 12                                       # bakış: hafif yukarıdan
BALON = ['#ff6b5e', '#ffc23d', '#3cc8a0', '#8b6cf0', '#37a8f0']
SIYAH = lambda: malzeme('siyah', '#2b1c3a', 0.12, kaplama=0.9)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
ALLIK = lambda: malzeme('allik', '#ff9fb2', 0.7)
AGIZ = lambda: malzeme('agizic', '#8d2f4b', 0.6)
DIL = lambda: malzeme('dil', '#ff8d9d', 0.4, kaplama=0.4)
HASIR = lambda: malzeme('hasir', '#c98a4b', 0.62, gurultu=0.14, gurultu_olcek=1.5)
HASIR2 = lambda: malzeme('hasir2', '#e0a566', 0.58, gurultu=0.12, gurultu_olcek=1.4)
HASIR3 = lambda: malzeme('hasir3', '#9c6233', 0.66, gurultu=0.12, gurultu_olcek=1.4)
KREM = lambda: malzeme('krem', '#fff3dc', 0.6)
MERCAN = lambda: malzeme('mercan', '#ff6b5e', 0.55)
ALTIN = lambda: malzeme('altin', '#ffc23d', 0.25, kaplama=0.7, isima=0.06)


def halka(rx, ry, z, a0=0.0, a1=PI2, n=48, dalga=0.0, kac=0, faz=0.0):
    """Elips üstünde noktalar; dalga: örgünün içeri dışarı oynaması."""
    P = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        k = 1 + dalga * math.cos(kac * a + faz)
        P.append((rx * k * math.cos(a), ry * k * math.sin(a), z))
    return P


# ---------------------------------------------------------------- sepet: arka (iç duvar + arka ağız) ve ön (örgü + ağız); arasına Top ile yavru girer
SX, SY, SH = 4.3, 2.7, 4.3                     # ağız yarıçapları, boy


def sepet_cap(z):
    """z: 0 ağız, -SH dip."""
    u = -z / SH
    return 1 - 0.20 * u ** 1.4


def sepet(on):
    def f():
        kac = 26
        if on:
            a0, a1 = math.pi - 0.02, PI2 + 0.02
            n = 9
            for j in range(n):                                   # yatay hasır şeritleri: bir üstten bir alttan
                z = -0.52 - (SH - 0.75) * j / (n - 1)
                q = sepet_cap(z)
                P = halka(SX * q, SY * q, z, a0, a1, 150, 0.030, kac / 2, math.pi * (j % 2))
                boru('serit', P, [0.27] * len(P), (HASIR2 if j % 2 else HASIR)(), C.KOK, n=300, seg=10, yassi=0.62)
            for i in range(kac // 2 + 1):                        # dikme çubuklar
                a = a0 + (a1 - a0) * i / (kac // 2)
                P = [(SX * sepet_cap(z) * 0.985 * math.cos(a), SY * sepet_cap(z) * 0.985 * math.sin(a), z) for z in (0, -1.5, -3, -SH)]
                boru('cubuk', P, (0.15,) * 4, HASIR3(), C.KOK, n=12, seg=10)
            q = sepet_cap(-SH)
            o = levha('dip', [(SX * q * 0.98 * math.cos(PI2 * i / 48), SY * q * 0.98 * math.sin(PI2 * i / 48)) for i in range(48)], 0.5, HASIR3(), C.KOK, pah=0.2)
            o.rotation_euler, o.location = (0, 0, 0), (0, 0, -SH)
            for z, r in ((-SH + 0.06, 0.30),):
                P = halka(SX * q * 1.02, SY * q * 1.02, z, a0, a1, 60)
                boru('dipkenar', P, [r] * len(P), HASIR3(), C.KOK, n=120, seg=14)
            bayraklar()
        else:
            a0, a1 = 0.0, math.pi
            v, fc, n = [], [], 60                                # iç duvar
            for z in (0.0, -1.2, -2.6):
                for i in range(n + 1):
                    a = PI2 * i / n
                    v.append((SX * 0.95 * sepet_cap(z) * math.cos(a), SY * 0.95 * sepet_cap(z) * math.sin(a), z))
            for k in range(2):
                for i in range(n):
                    b = k * (n + 1) + i
                    if math.sin(PI2 * (i + 0.5) / n) > -0.05:
                        fc.append((b, b + 1, b + n + 2, b + n + 1))
            nesne('ic', v, fc, malzeme('ic', '#7a4a28', 0.9), C.KOK)
            o = levha('taban', [(SX * 0.9 * math.cos(PI2 * i / 40), SY * 0.9 * math.sin(PI2 * i / 40)) for i in range(40)], 0.2, malzeme('ic2', '#5c3519', 0.95), C.KOK, pah=0.05)
            o.rotation_euler, o.location = (0, 0, 0), (0, 0, -2.4)
        for faz, m in ((0, HASIR2()), (math.pi, HASIR())):       # burgulu ağız
            P = []
            for i in range(161):
                a = a0 + (a1 - a0) * i / 160
                b = faz + a * 17
                P.append(((SX + 0.17 * math.cos(b)) * math.cos(a), (SY + 0.17 * math.cos(b)) * math.sin(a), 0.02 + 0.17 * math.sin(b)))
            boru('agiz', P, [0.27] * len(P), m, C.KOK, n=420, seg=12)
        for s in (-1, 1):                                        # ip kulpları
            if on:
                P = [(s * (SX + 0.05) + 0.42 * math.cos(PI2 * i / 20), -0.35, 0.45 + 0.42 * math.sin(PI2 * i / 20)) for i in range(21)]
                boru('kulp', P, [0.13] * 21, ALTIN(), C.KOK, n=60, seg=12)
        cekim('sepet_on' if on else 'sepet_arka', 104, 66, 52, 14, 4, EG)
    return f


def bayraklar():
    """Sepetin önündeki renkli flama dizisi."""
    n = 5
    ip = []
    for i in range(41):
        u = i / 40
        a = math.pi + 0.42 + (math.pi - 0.84) * u
        sark = 0.62 * (1 - math.cos(PI2 * u * 3)) / 2 * 0.55
        z = -0.55 - sark
        q = sepet_cap(z) * 1.10
        ip.append(((SX * q) * math.cos(a), (SY * q) * math.sin(a), z))
    boru('flamaip', ip, [0.07] * len(ip), KREM(), C.KOK, n=140, seg=8)
    for i in range(n):
        u = (i + 0.5) / n
        a = math.pi + 0.42 + (math.pi - 0.84) * u
        z = -0.72 - 0.10 * math.sin(PI2 * u * 3)
        q = sepet_cap(z) * 1.115
        x, y = SX * q * math.cos(a), SY * q * math.sin(a)
        e = bos('flama', C.KOK, (x, y, z), (0, 0, math.degrees(math.atan2(SX * math.sin(a), SY * math.cos(a))) + 90))
        levha('fl', [(-0.62, 0), (0.62, 0), (0, -1.45)][::-1], 0.14, malzeme('fl' + BALON[i], BALON[i], 0.6), e, pah=0.05)


# ---------------------------------------------------------------- balonlar
def balon_bicim(x, y, z):
    k = 1 - 0.34 * max(0.0, -z) ** 1.8
    return (x * k, y * k, z * (1.0 if z > 0 else 1.10))


def balon(i):
    r = BALON[i]
    B = malzeme('blm' + r, r, 0.13, sss=0.30, kaplama=1.0, isima=0.10)
    kure('balon', (0, 0, 3.45), (2.12, 2.12, 2.36), B, C.KOK, sekil=balon_bicim, seg=72, hal=48)
    boru('boyun', [(0, 0, 1.02), (0, 0, 0.62), (0, 0, 0.36)], (0.42, 0.20, 0.17), B, C.KOK, n=14, seg=20)
    boru('dugum', [(0, 0, 0.40), (0, 0, 0.16), (0, 0, 0.02)], (0.16, 0.30, 0.42), B, C.KOK, n=12, seg=24, kabart=lambda t, a: 1 + 0.10 * t * math.cos(6 * a))
    kure('isilti', (-0.98, -1.66, 4.25), (0.34, 0.16, 0.66), PARLAK(), C.KOK, rot=(20, 28, -30), seg=24, hal=16)   # pencere ışıltısı
    cekim(f'balon_{i}', 46, 66, 23, 60, 4, EG)


def sonmus(i):
    r = BALON[i]
    B = malzeme('blm' + r, r, 0.2, sss=0.25, kaplama=0.8, isima=0.08)
    # havası kaçmış, buruşuk küçük balon: gövde sola, düğüm sağa
    boru('s', [(-1.0, 0, 0.12), (-0.62, 0, 0.16), (0.0, 0, 0.10), (0.62, 0, -0.06), (1.0, 0, -0.14)], (0.78, 0.98, 0.80, 0.40, 0.17), B, C.KOK, n=60, seg=48, yassi=0.62, kabart=lambda t, a: 1 + 0.035 * math.cos(7 * a) * math.sin(math.pi * t))
    boru('dugum', [(0.96, 0, -0.13), (1.20, 0, -0.18), (1.40, 0, -0.22)], (0.15, 0.26, 0.36), B, C.KOK, n=12, seg=20)
    kure('isilti', (-0.78, -0.50, 0.55), (0.30, 0.06, 0.12), PARLAK(), C.KOK, rot=(0, -10, 0), seg=16, hal=10)
    cekim(f'sonmus_{i}', 42, 28, 21, 14, 4, EG)


# ---------------------------------------------------------------- paraşüt: 12 dilim, dalgalı etek
def parasut():
    n, m, kol = 12, 14, 9
    R, H = 8.3, 5.6
    for k in range(n):
        v, f = [], []
        for i in range(m + 1):
            u = i / m                                            # 0 tepe, 1 etek
            for j in range(kol + 1):
                t = j / kol
                a = PI2 * (k + t) / n
                sis = 1 + 0.085 * math.sin(math.pi * t) * u
                th = u * math.radians(88)
                rr = R * math.sin(th) * sis
                z = H * math.cos(th) + 0.75 * u ** 5 * math.sin(math.pi * t)
                v.append((rr * math.cos(a), rr * math.sin(a), z))
        for i in range(m):
            for j in range(kol):
                b = i * (kol + 1) + j
                f.append((b, b + kol + 1, b + kol + 2, b + 1))
        r = ('#ff6b5e', '#fff3dc', '#ffc23d', '#fff3dc')[k % 4]
        o = nesne('dilim', v, f, malzeme('pr' + r, r, 0.55, sss=0.15), C.KOK)
        s = o.modifiers.new('kalin', 'SOLIDIFY')
        s.thickness = 0.10
    kure('tepe', (0, 0, H + 0.12), (0.55, 0.55, 0.34), MERCAN(), C.KOK)
    cekim('parasut', 190, 98, 95, 70, 3, EG)


# ---------------------------------------------------------------- Top (pilot) ve Zıp
def gozluk(kok):
    """Alına takılı pilot gözlüğü."""
    bas = next(o for o in kok.children_recursive if o.name.startswith('bas'))
    KAYIS, CERC, CAM = malzeme('kayis', '#7a4526', 0.6), ALTIN(), malzeme('cam', '#8fe3ff', 0.06, kaplama=1.0, isima=0.18, r2='#d8f7ff', aralik=(-0.4, 0.4))

    def cap(z, pay):
        return (1.30 + pay) * math.sqrt(max(0.0, 1 - ((z - 1.02) / 1.14) ** 2))
    P = []
    for i in range(41):
        a = PI2 * i / 40
        z = 1.48 + 0.28 * math.cos(a)
        P.append((0.05 + cap(z, 0.07) * math.cos(a), cap(z, 0.07) * math.sin(a), z))
    boru('kayis', P, [0.15] * 41, KAYIS, bas, n=90, seg=12, yassi=0.55)
    for y in (-1, 1):
        e = bos('cam', bas, (0.05 + cap(1.80, 0.10) * 0.93, 0.44 * y, 1.80), (0, -42, 23 * y))
        kure('cerceve', (0, 0, 0), (0.17, 0.44, 0.40), CERC, e, seg=40, hal=24)
        kure('mercek', (0.07, 0, 0), (0.15, 0.33, 0.29), CAM, e, seg=40, hal=24)
        kure('isilti', (0.20, -0.10, 0.11), (0.03, 0.10, 0.06), PARLAK(), e, rot=(30, 0, 0), seg=14, hal=10)


TOPS = 1.46


def top_kare(ad, p, kim='top'):
    def f():
        kok = sincap(kim, p, -63)
        kok.scale = (K.BOY * TOPS,) * 3
        kok.location = (0, 0, -1.22 * TOPS)
        if kim == 'top':
            gozluk(kok)
        cekim(ad, 112, 106, 62, 76, 3.6, EG)
    return ad, f


def toplar():
    L = []
    for i in range(4):                                           # eller sepetin ağzında, hafif salınım
        a = PI2 * i / 4
        L.append(top_kare(f'top_dur_{i}', K.poz(ezil=1 + 0.02 * math.sin(a), bas=(0, 7 + 2.5 * math.sin(a), 2 * math.cos(a)), bas_yer=(0, 0.05 * math.sin(a - 0.5)), kuyruk=0.5 * math.sin(a), atki=a, atki_kalk=0.7 + 0.25 * math.sin(a),
                                                kulak=4 * math.sin(a + 0.6), el_l=(1.02, 0.95, 1.95), el_r=(1.10, 0.72, 2.0), agiz='gulus')))
    for i in range(2):
        L.append(top_kare(f'top_saskin_{i}', K.poz(ezil=0.96 + 0.06 * i, bas=(0, 14, 0), kuyruk=-0.8 + 0.5 * i, kulak=-30 + 8 * i, atki=2 + i, atki_kalk=1.4, el_l=(0.55, 1.45, 2.65 + 0.15 * i), el_r=(0.75, 1.35, 2.70 + 0.15 * i), agiz='acik')))
    for i in range(4):
        a = PI2 * i / 4
        h = max(0.0, math.sin(a))
        L.append(top_kare(f'top_sevinc_{i}', K.poz(kalca=0.30 * h, ezil=1 + 0.07 * math.sin(a), bas=(7 * math.cos(a), 8, 0), kuyruk=0.8 * math.sin(a + 1), kulak=-14 * math.sin(a), atki=a, atki_kalk=0.8 + 0.6 * h,
                                                   el_l=(-0.05, 1.50, 2.95 + 0.45 * h), el_r=(0.95, 1.40, 3.05 + 0.45 * math.cos(a)), goz='mutlu', agiz='acik')))
    return L


def zip_kare(i):
    def f():
        p = K.poz(bas=(4 - 8 * i, 5, 0), kuyruk=-0.3 + 0.6 * i, atki=i * 1.5, atki_kalk=0.5, el_l=(0.35, 1.55, 2.95 + 0.25 * i), el_r=(0.72, 0.85, 1.35), agiz='acik')
        sincap('zip', p, -124)
        cekim(f'zip_salla_{i}', 80, 74, 34, 68, 3.6, EG)
    return f


# ---------------------------------------------------------------- yavrular: hepsi yüzü bize dönük, oturur ya da ayakta; iki duruş (bekler, sevinir)
def yavru_yuz(eb, m, r, z, x, mutlu, boy=1.0, ag=None, allik=True, y_ek=0.0):
    """m: başın ortası, r: yarıçapları; z: gözlerin başa göre yüksekliği, x: gözlerin yarı arası; ag: ağzın yeri (yoksa çizilmez)."""
    def on(px, pz, pay=0.0):
        return m[1] - (r[1] + pay) * math.sqrt(max(0.02, 1 - (px / r[0]) ** 2 - (pz / r[2]) ** 2)) - y_ek
    for s in (-1, 1):
        if mutlu:
            P = []
            for k in range(7):
                u = k / 3 - 1
                px, pz = s * x + 0.34 * boy * u, z - 0.06 + 0.26 * boy * (1 - u * u)
                P.append((m[0] + px, on(px, pz, 0.03), m[2] + pz))
            boru('gozyay', P, (0.06, 0.09, 0.10, 0.105, 0.10, 0.09, 0.06), SIYAH(), eb, n=24, seg=12)
        else:
            kure('goz', (m[0] + s * x, on(s * x, z) + 0.07, m[2] + z), (0.31 * boy, 0.17, 0.40 * boy), SIYAH(), eb, rot=(0, 0, 0), seg=32, hal=20)
            yy = on(s * x, z) - 0.10
            kure('p', (m[0] + s * x - 0.09 * boy, yy, m[2] + z + 0.15 * boy), (0.115 * boy, 0.05, 0.13 * boy), PARLAK(), eb, seg=16, hal=10)
            kure('p2', (m[0] + s * x + 0.11 * boy, yy, m[2] + z - 0.14 * boy), (0.055 * boy, 0.04, 0.055 * boy), PARLAK(), eb, seg=12, hal=8)
        if allik:
            px, pz = s * (x + 0.40 * boy), z - 0.50 * boy
            kure('allik', (m[0] + px, on(px, pz) + 0.03, m[2] + pz), (0.25 * boy, 0.09, 0.16 * boy), ALLIK(), eb, rot=(0, 0, 30 * s), seg=20, hal=12)
    if ag is not None:
        yy = on(0, ag)
        if mutlu:
            kure('agiz', (m[0], yy + 0.02, m[2] + ag - 0.06), (0.30 * boy, 0.12, 0.26 * boy), AGIZ(), eb, sekil=lambda a, b, c: (a, b, min(c, 0.25)), seg=24, hal=16)
            kure('dil', (m[0], yy - 0.05, m[2] + ag - 0.20 * boy), (0.17 * boy, 0.09, 0.10 * boy), DIL(), eb, seg=16, hal=10)
        else:
            for s in (-1, 1):
                boru('gulus', [(m[0], on(0, ag, 0.03), m[2] + ag), (m[0] + 0.12 * s, on(0.12, ag, 0.03), m[2] + ag - 0.10), (m[0] + 0.27 * s, on(0.27, ag, 0.03), m[2] + ag - 0.02)], (0.05, 0.055, 0.04), SIYAH(), eb, n=12, seg=8)
    return on


def kol(eb, mal, s, mutlu, omuz=(1.05, -0.35, 1.95), r=0.36, uc=None):
    x, y, z = omuz
    if mutlu:
        P = [(s * x, y, z), (s * (x + 0.62), y - 0.15, z + 0.55), (s * (x + 0.82), y - 0.25, z + 1.35)]
    else:
        P = [(s * x, y, z), (s * (x + 0.22), y - 0.55, z - 0.55), (s * (x - 0.42), y - 1.02, z - 0.72)]
    boru('kol', P, (r, r * 0.92, r * 0.86), mal, eb, n=20, seg=18)
    kure('el', P[-1], (r * 1.02,) * 3, uc or mal, eb, seg=22, hal=14)


def ayaklar(eb, mal, x=0.72, taban=None, r=(0.62, 0.72, 0.42)):
    for s in (-1, 1):
        kure('ayak', (s * x, -0.55, 0.40), r, mal, eb, seg=28, hal=18)
        if taban:
            kure('taban', (s * x, -0.55 - r[1] * 0.90, 0.42), (r[0] * 0.58, 0.12, r[2] * 0.62), taban, eb, seg=20, hal=12)


def civciv(rk, mutlu, eb):
    r1, r2, _ = rk
    T = malzeme('cv' + r1, r1, 0.72, sss=0.22, r2=r2, aralik=(-1.7, 1.6))
    GAGA = malzeme('gaga', '#ff8a2b', 0.35, kaplama=0.5)
    m, r = (0, 0, 2.15), (1.78, 1.58, 1.86)
    kure('govde', m, r, T, eb, sekil=lambda x, y, z: (x * (1 - 0.12 * z), y * (1 - 0.12 * z), z), seg=72, hal=48)
    kure('gobek', (0, -0.42, 1.55), (1.22, 1.22, 1.12), malzeme('cvg' + r1, r2, 0.75, sss=0.2), eb, seg=56, hal=36)
    on = yavru_yuz(eb, m, (1.70, 1.54, 1.86), 0.55, 0.66, mutlu, 1.05)
    for ust in (1, -1):                                          # gaga: üst ve alt
        kure('gaga', (0, on(0, 0.18) - 0.10, m[2] + 0.16 - (0.0 if ust > 0 else (0.24 if mutlu else 0.13))), (0.40, 0.50, 0.20), GAGA, eb, rot=(-8 if ust > 0 else 14, 0, 0), sekil=lambda x, y, z: (x * (1 - 0.55 * max(0, -y)), y, z), seg=24, hal=16)
    for s in (-1, 1):                                            # kanatlar
        kure('kanat', (s * 1.66, -0.10, 2.35 if mutlu else 1.85), (0.34, 0.72, 0.98), T, eb, rot=(0, s * (118 if mutlu else 16), 0), sekil=lambda x, y, z: (x, y * (1 + 0.25 * z), z), seg=32, hal=20)
        for dx in (-0.24, 0, 0.24):
            boru('parmak', [(s * 0.70, -0.30, 0.42), (s * 0.70 + dx * 0.6, -0.75, 0.24), (s * 0.70 + dx * 1.7, -1.22, 0.16)], (0.13, 0.13, 0.12), GAGA, eb, n=10, seg=10)
        boru('bacak', [(s * 0.70, -0.20, 0.75), (s * 0.70, -0.30, 0.35)], (0.13, 0.13), GAGA, eb, n=6, seg=10)
    for dx, b in ((-0.18, 0.55), (0.02, 0.80), (0.22, 0.50)):
        boru('tutam', [(dx * 0.6, 0, 3.90), (dx, 0, 4.0 + b * 0.55), (dx * 2.4, -0.05, 4.0 + b)], (0.17, 0.14, 0.03), T, eb, n=10, seg=12)


def kuzu(rk, mutlu, eb):
    r1, r2, yz = rk
    Y = malzeme('yun' + r1, r1, 0.95, sss=0.25, r2=r2, aralik=(0.3, 3.8))
    TEN = malzeme('ten' + yz, yz, 0.6, sss=0.2)
    TIR = malzeme('tirnak' + yz, '#7b5a6e', 0.5)
    rnd = random.Random(4)
    T = [(0, 0.1, 1.55, 1.42)]
    for i in range(26):
        a, b = rnd.uniform(0, PI2), math.acos(rnd.uniform(-0.75, 0.9))
        T.append((1.36 * math.sin(b) * math.cos(a), 0.1 + 1.15 * math.sin(b) * math.sin(a), 1.55 + 1.20 * math.cos(b), rnd.uniform(0.42, 0.56)))
    kaynastir('yun', T, Y, eb, aralik=0.085, yumusat=3)
    m, r = (0, -0.55, 3.05), (1.22, 1.08, 1.12)
    kure('yuz', m, r, TEN, eb, sekil=lambda x, y, z: (x * (1 + 0.06 * z), y, z), seg=64, hal=40)
    B = [(0, -0.40, 4.05, 0.72), (-0.72, -0.35, 3.86, 0.58), (0.72, -0.35, 3.86, 0.58), (-0.38, -0.95, 4.02, 0.44), (0.38, -0.95, 4.02, 0.44), (-1.12, -0.1, 3.40, 0.46), (1.12, -0.1, 3.40, 0.46), (0, 0.35, 3.45, 1.1), (0, -0.55, 4.42, 0.46)]
    kaynastir('perma', B, Y, eb, aralik=0.08, yumusat=3)
    yavru_yuz(eb, m, r, 0.02, 0.52, mutlu, 0.95, ag=-0.62)
    kure('burun', (0, m[1] - r[1] * 0.98, m[2] - 0.38), (0.17, 0.10, 0.11), malzeme('kbur', '#e2738f', 0.4, kaplama=0.4), eb, seg=16, hal=10)
    for s in (-1, 1):
        k = bos('kulak', eb, (s * 1.10, -0.45, 3.45), (0, s * ((58 if mutlu else 104)), 0))
        kure('k', (0, 0, 0.55), (0.32, 0.20, 0.72), TEN, k, seg=28, hal=18)
        kure('k2', (0, -0.12, 0.55), (0.18, 0.12, 0.50), ALLIK(), k, seg=20, hal=12)
        kol(eb, TEN, s, mutlu, (1.02, -0.62, 1.85), 0.30, TIR)
    ayaklar(eb, TEN, 0.66, None, (0.46, 0.56, 0.44))
    for s in (-1, 1):
        kure('tirnak', (s * 0.66, -0.86, 0.34), (0.42, 0.36, 0.34), TIR, eb, seg=22, hal=14)


def fil(rk, mutlu, eb):
    r1, r2, ic = rk
    T = malzeme('fil' + r1, r1, 0.62, sss=0.14, r2=r2, aralik=(-1.6, 1.8))
    IC = malzeme('filic' + ic, ic, 0.65, sss=0.2)
    TIR = malzeme('filt', '#fff6ea', 0.4, kaplama=0.3)
    kure('govde', (0, 0.05, 1.42), (1.42, 1.22, 1.38), T, eb, seg=64, hal=40)
    kure('gobek', (0, -0.36, 1.28), (0.98, 0.92, 0.95), malzeme('filg' + r1, r2, 0.68, sss=0.14), eb, seg=48, hal=32)
    m, r = (0, -0.30, 3.12), (1.42, 1.26, 1.26)
    kure('bas', m, r, T, eb, seg=72, hal=48)
    on = yavru_yuz(eb, m, r, 0.14, 0.70, mutlu, 1.0)
    for s in (-1, 1):
        k = bos('kulak', eb, (s * 1.22, 0.10, 3.45), (0, 0, s * (16 if mutlu else 30)))
        kb = lambda x, y, z: (x * (1 - 0.16 * z), y, z * (1 - 0.10 * s * x))
        kure('k', (s * 0.98, 0, -0.05), (1.16, 0.22, 1.30), T, k, sekil=kb, seg=48, hal=32)
        kure('k2', (s * 0.98, -0.15, -0.08), (0.84, 0.16, 0.98), IC, k, sekil=kb, seg=40, hal=26)
        kol(eb, T, s, mutlu, (1.12, -0.40, 1.95), 0.42)
    y0 = on(0, -0.30)
    H = [(0, y0 + 0.35, 2.92), (0, y0 - 0.32, 2.62), (0.10, y0 - 0.62, 2.05), (0.42, y0 - 0.72, 1.68), (0.80, y0 - 0.78, 1.86)] if not mutlu else [(0, y0 + 0.35, 2.92), (0, y0 - 0.38, 2.52), (0.52, y0 - 0.72, 2.10), (1.20, y0 - 0.62, 2.22), (1.50, y0 - 0.55, 2.78)]
    boru('hortum', H, (0.50, 0.43, 0.34, 0.29, 0.31), T, eb, n=54, seg=26, kabart=lambda t, a: 1 + 0.045 * math.cos(PI2 * 9 * t))
    ayaklar(eb, T, 0.80, None, (0.62, 0.68, 0.50))
    for s in (-1, 1):
        for d in (-0.30, 0, 0.30):
            kure('tirnak', (s * 0.80 + d, -1.17 + 0.10 * abs(d) / 0.3, 0.28), (0.13, 0.08, 0.12), TIR, eb, seg=14, hal=10)
    if mutlu:
        kure('agiz', (0, y0 - 0.02, 2.44), (0.28, 0.14, 0.20), AGIZ(), eb, seg=20, hal=14)
    for dx in (-0.14, 0.10):
        boru('sac', [(dx, -0.30, 4.30), (dx * 1.6, -0.32, 4.62), (dx * 3.2, -0.34, 4.80)], (0.09, 0.07, 0.02), T, eb, n=10, seg=10)


def kopek(rk, mutlu, eb):
    r1, r2, kl, lk = rk
    T = malzeme('kp' + r1, r1, 0.68, sss=0.14, r2=r2, aralik=(-1.6, 1.6))
    KL = malzeme('kpk' + kl, kl, 0.66, sss=0.1)
    KR = malzeme('kpkrem', '#fff6e8', 0.68, sss=0.2)
    kure('govde', (0, 0.05, 1.38), (1.26, 1.10, 1.36), T, eb, seg=64, hal=40)
    kure('gobek', (0, -0.38, 1.26), (0.86, 0.82, 1.02), KR, eb, seg=48, hal=32)
    boru('kuyruk', [(0.9, 0.6, 0.8), (1.65, 0.6, 1.10), (1.85 if not mutlu else 2.15, 0.5, 1.85 if not mutlu else 1.95)], (0.30, 0.27, 0.10), T, eb, n=20, seg=16)
    m, r = (0, -0.35, 3.05), (1.46, 1.28, 1.26)
    kure('bas', m, r, T, eb, sekil=lambda x, y, z: (x * (1 - 0.05 * z), y, z), seg=72, hal=48)
    kure('leke', (0.66, -0.62, 3.32), (0.66, 1.06, 0.72), malzeme('leke' + lk, lk, 0.68), eb, rot=(0, 12, 0), seg=48, hal=30)
    kure('burunluk', (0, -1.22, 2.66), (0.72, 0.62, 0.50), KR, eb, seg=48, hal=30)
    on = yavru_yuz(eb, m, (1.48, 1.34, 1.30), 0.20, 0.64, mutlu, 1.0)
    kure('burun', (0, -1.82, 2.90), (0.27, 0.17, 0.19), SIYAH(), eb, seg=24, hal=14)
    kure('bp', (-0.08, -1.96, 2.98), (0.08, 0.03, 0.04), PARLAK(), eb, seg=10, hal=8)
    if mutlu:
        kure('agiz', (0, -1.66, 2.46), (0.30, 0.16, 0.24), AGIZ(), eb, seg=20, hal=14)
        kure('dil', (0.02, -1.80, 2.30), (0.21, 0.12, 0.27), DIL(), eb, seg=20, hal=14)
    else:
        for s in (-1, 1):
            boru('gulus', [(0, -1.86, 2.66), (s * 0.14, -1.82, 2.55), (s * 0.34, -1.68, 2.60)], (0.045, 0.05, 0.035), SIYAH(), eb, n=10, seg=8)
    for s in (-1, 1):
        k = bos('kulak', eb, (s * 1.16, -0.42, 3.95), (0, -s * (74 if mutlu else 20), 0))
        kure('k', (0, -0.05, -0.80), (0.50, 0.28, 1.08), KL, k, sekil=lambda x, y, z: (x * (1 - 0.30 * z), y, z), seg=36, hal=24)
        kol(eb, T, s, mutlu, (1.0, -0.42, 1.90), 0.35, KR)
    ayaklar(eb, T, 0.76, ALLIK(), (0.56, 0.70, 0.44))


def koala(rk, mutlu, eb):
    r1, r2, ic = rk
    T = malzeme('ko' + r1, r1, 0.78, sss=0.16, r2=r2, aralik=(-1.6, 1.6))
    AK = malzeme('koak' + ic, ic, 0.85, sss=0.2)
    kure('govde', (0, 0.05, 1.38), (1.34, 1.14, 1.36), T, eb, seg=64, hal=40)
    kure('gobek', (0, -0.38, 1.30), (0.92, 0.84, 1.02), AK, eb, seg=48, hal=32)
    m, r = (0, -0.30, 3.05), (1.56, 1.28, 1.24)
    kure('bas', m, r, T, eb, sekil=lambda x, y, z: (x * (1 - 0.07 * z), y, z), seg=72, hal=48)
    for s in (-1, 1):
        kaynastir('kulak', [(s * 1.60, 0.05, 3.88, 0.88, 0.42, 0.86)] + [(s * 1.60 + 0.74 * math.cos(PI2 * d / 9), 0.0, 3.88 + 0.72 * math.sin(PI2 * d / 9), 0.27) for d in range(9)], T, eb, aralik=0.065, yumusat=5)
        kaynastir('kulakic', [(s * 1.62, -0.34, 3.86, 0.52, 0.20, 0.52)] + [(s * 1.62 + 0.42 * math.cos(PI2 * d / 7), -0.34, 3.86 + 0.42 * math.sin(PI2 * d / 7), 0.17, 0.14, 0.17) for d in range(7)], AK, eb, aralik=0.055, yumusat=4)
        kol(eb, T, s, mutlu, (1.05, -0.42, 1.92), 0.38)
    on = yavru_yuz(eb, m, r, 0.12, 0.76, mutlu, 0.95)
    kure('burun', (0, on(0, -0.08) - 0.10, 2.94), (0.36, 0.26, 0.50), malzeme('koburun', '#4a3d5c', 0.3, kaplama=0.7), eb, seg=32, hal=20)
    kure('bp', (-0.12, on(0, -0.08) - 0.36, 3.18), (0.09, 0.03, 0.13), PARLAK(), eb, seg=12, hal=8)
    y0 = on(0, -0.74)
    if mutlu:
        kure('agiz', (0, y0 + 0.02, 2.30), (0.26, 0.13, 0.19), AGIZ(), eb, seg=20, hal=14)
    else:
        boru('gulus', [(-0.24, y0 - 0.02, 2.36), (0, y0 - 0.03, 2.27), (0.24, y0 - 0.02, 2.36)], (0.04, 0.05, 0.04), SIYAH(), eb, n=12, seg=8)
    ayaklar(eb, T, 0.80, AK, (0.58, 0.68, 0.46))


def tavsan(rk, mutlu, eb):
    r1, r2, ic = rk
    T = malzeme('tv' + r1, r1, 0.75, sss=0.2, r2=r2, aralik=(-1.6, 1.6))
    IC = malzeme('tvic' + ic, ic, 0.7, sss=0.2)
    AK = malzeme('tvak', '#fffaf4', 0.8, sss=0.2)
    kure('govde', (0, 0.05, 1.32), (1.22, 1.08, 1.30), T, eb, seg=64, hal=40)
    kure('gobek', (0, -0.36, 1.22), (0.84, 0.80, 0.96), AK, eb, seg=48, hal=32)
    m, r = (0, -0.30, 2.82), (1.38, 1.22, 1.16)
    kure('bas', m, r, T, eb, sekil=lambda x, y, z: (x * (1 - 0.05 * z), y, z), seg=72, hal=48)
    for s in (-1, 1):
        k = bos('kulak', eb, (s * 0.58, -0.05, 3.72), (0, s * (10 if mutlu else (13 if s < 0 else 26)), 0))
        kure('k', (0, 0, 0.88), (0.38, 0.24, 1.18), T, k, sekil=lambda x, y, z: (x * (1 - 0.12 * z), y, z), seg=36, hal=26)
        kure('k2', (0, -0.15, 0.84), (0.22, 0.14, 0.88), IC, k, seg=28, hal=20)
        kure('yanak', (s * 0.26, -1.30, 2.44), (0.36, 0.30, 0.28), AK, eb, seg=32, hal=20)
        kol(eb, T, s, mutlu, (0.96, -0.42, 1.80), 0.33, AK)
        for d in (-1, 1):
            boru('biyik', [(s * 0.55, -1.42, 2.48 + 0.04 * d), (s * 0.95, -1.40, 2.50 + 0.12 * d), (s * 1.30, -1.25, 2.52 + 0.20 * d)], (0.022, 0.02, 0.01), SIYAH(), eb, n=8, seg=6)
    kure('burun', (0, -1.62, 2.66), (0.16, 0.10, 0.11), malzeme('tvbur', '#f07b95', 0.35, kaplama=0.5), eb, seg=18, hal=12)
    kutu('dis', (0, -1.50, 2.12 if mutlu else 2.18), (0.30, 0.08, 0.26), malzeme('dis', '#ffffff', 0.3, isima=0.3), eb, pah=0.05)
    yavru_yuz(eb, m, r, 0.14, 0.60, mutlu, 1.0)
    ayaklar(eb, T, 0.72, IC, (0.50, 0.86, 0.40))


YAVRU = [
    ('civciv', civciv, [('#ffbf1f', '#ffe06a', 0), ('#ff8f8a', '#ffc4b8', 0), ('#54b9f2', '#a5e0ff', 0)]),
    ('kuzu', kuzu, [('#efe3d6', '#ffffff', '#f5c6a5'), ('#f7a8c6', '#ffd9e8', '#fbe3d2'), ('#a98ff0', '#dccfff', '#f6d9c8')]),
    ('fil', fil, [('#6f9be0', '#a4c8f7', '#ffb3c4'), ('#ee86ac', '#ffb9d0', '#ffe0d0'), ('#4fc3a0', '#97e6cb', '#fff0b8')]),
    ('kopek', kopek, [('#c98548', '#e6ad72', '#7d4824', '#a9693a'), ('#d9d3e6', '#fbf8ff', '#6a5b93', '#b3a5da'), ('#f5b042', '#ffd584', '#c8702a', '#e39a4a')]),
    ('koala', koala, [('#8f9ab8', '#bcc6dc', '#f4f2fa'), ('#a587dc', '#cdb8f2', '#f8eeff'), ('#d08f76', '#ecb9a2', '#fff1e4')]),
    ('tavsan', tavsan, [('#e6dcef', '#ffffff', '#ffb0c4'), ('#cf8a52', '#ecb684', '#ffd2bd'), ('#6f82bd', '#a3b4e2', '#ffc2d2')]),
]


def yavru_kare(tur, ciz, no, rk, mutlu):
    def f():
        eb = bos('yavru', C.KOK, (0, 0, 0.42 if mutlu else 0), (0, 0, 0))
        ciz(rk, mutlu, eb)
        cekim(f'{tur}_{no}_{int(mutlu)}', 74, 68, 37, 63, 3.5, EG)
    return f'{tur}_{no}_{int(mutlu)}', f


# ---------------------------------------------------------------- uçan adalar: mor taş, sarkan kristaller, yumuşak örtü, rota süsü
ADA = [  # örtü alt, örtü üst, süs
    ('#36ab8f', '#7fe3bf'), ('#b98fe0', '#ecd3ff'), ('#1fa9b5', '#7fe6df'), ('#e88f3a', '#ffd07a'), ('#58bf86', '#b9f2c4'), ('#3e63b8', '#86b2f5'),
]


def ada_tas(tohum, W=8.6):
    rnd = random.Random(tohum)
    TAS = malzeme('adatas', '#6d52a8', 0.85, r2='#b397e6', aralik=(-8.5, 0.3), gurultu=0.10, gurultu_olcek=0.9)
    v, f, n, hal = [], [], 14, 7
    prof = [(0.82, -0.8), (0.91, -1.9), (0.88, -3.0), (0.66, -4.5), (0.46, -6.0), (0.27, -7.4), (0.09, -8.8)]
    for h, (q, z) in enumerate(prof):                            # iri yontulmuş yüzler
        for j in range(n):
            a = PI2 * (j + 0.5 * (h % 2)) / n
            k = q * (1 + rnd.uniform(-0.17, 0.15) * (h > 0))
            v.append((W * k * math.cos(a) + 0.5 * (h / hal) * (tohum % 3 - 1), W * 0.55 * k * math.sin(a), z + rnd.uniform(-0.35, 0.35) * (h > 0)))
    for h in range(len(prof) - 1):
        for j in range(n):
            a, b, c, d = h * n + j, h * n + (j + 1) % n, (h + 1) * n + (j + 1) % n, (h + 1) * n + j
            f += [(a, d, b), (b, d, c)] if h % 2 == 0 else [(a, d, c), (a, c, b)]
    f.append(tuple(range(n)))
    f.append(tuple(range((len(prof) - 1) * n, len(prof) * n))[::-1])
    o = nesne('tas', v, f, TAS, C.KOK, duz=True)
    m = o.modifiers.new('pah', 'BEVEL')
    m.width, m.segments, m.limit_method = 0.22, 3, 'NONE'
    KR = malzeme('kris', '#a884f5', 0.18, kaplama=0.8, isima=0.22, r2='#e6d6ff', aralik=(0, 3))
    for x, z, r, b, e in ((-5.0, -2.7, 0.85, 3.9, -12), (-3.7, -3.9, 0.62, 2.7, 6), (3.7, -3.6, 0.90, 4.0, -8), (5.3, -2.5, 0.60, 2.5, -20), (0.6, -6.6, 0.70, 3.2, 3)):
        kristal((x, -3.0 + abs(x) * 0.16, z), r, b, KR, C.KOK, (180, e, 0))


def ada_ortu(i, W=8.9):
    r1, r2 = ADA[i]
    U = malzeme('ortu' + r1, r1, 0.85, r2=r2, aralik=(-1.7, 0.25), sss=0.12)
    rnd = random.Random(60 + i)
    T = [(0, 0, -0.62, W * 1.02, W * 0.57, 0.70)]
    n = 21
    for j in range(n):                                           # kenardan sarkan, boyları farklı yumuşak damlalar
        a = PI2 * (j + rnd.uniform(-0.18, 0.18)) / n
        d = rnd.choice((0.25, 0.55, 0.9, 1.45))
        T.append((W * 0.90 * math.cos(a), W * 0.49 * math.sin(a), -0.70 - d * 0.55, rnd.uniform(1.25, 1.6), 1.0, 0.62 + d * 0.62))
    kaynastir('ortu', T, U, aralik=0.12, yumusat=12)


def fener():
    A = malzeme('direk', '#7a4a34', 0.7)
    boru('direk', [(0, 0, -0.2), (0.05, 0, 2.4), (0, 0, 4.9), (-0.65, 0, 5.75), (-1.35, 0, 5.55)], (0.30, 0.22, 0.19, 0.17, 0.15), A, C.KOK, n=40, seg=16)
    kutu('tabla', (-1.35, 0, 5.10), (1.05, 1.05, 0.22), A, pah=0.08)
    boru('cam', [(-1.35, 0, 5.0), (-1.35, 0, 4.4), (-1.35, 0, 3.75)], (0.42, 0.62, 0.42), malzeme('fcam', '#ffd45e', 0.3, isima=1.1), C.KOK, n=20, seg=28)
    kutu('alt', (-1.35, 0, 3.62), (0.86, 0.86, 0.20), A, pah=0.08)


def pamuk():
    D = malzeme('dal', '#8a6a5a', 0.8)
    PM = malzeme('pamuk', '#f3e2ff', 0.95, sss=0.3, r2='#ffffff', aralik=(2.2, 5.6))
    for P, r in (([(0, 0, -0.2), (0.1, 0, 1.5), (-0.1, 0, 3.4)], 0.32), ([(0.05, 0, 1.2), (1.0, 0, 2.1), (1.5, -0.1, 3.0)], 0.20), ([(0, 0, 1.0), (-1.0, 0, 1.8), (-1.5, -0.1, 2.5)], 0.20)):
        boru('dal', P, (r, r * 0.8, r * 0.6), D, C.KOK, n=14, seg=14)
    for x, z, r in ((-0.1, 4.5, 1.15), (1.65, 3.5, 0.92), (-1.65, 3.0, 0.88)):
        kaynastir('pm', [(x, 0, z, r)] + [(x + r * 0.72 * math.cos(PI2 * k / 7 + r), -0.15, z + r * 0.66 * math.sin(PI2 * k / 7 + r), r * 0.52) for k in range(7)], PM, aralik=0.09, yumusat=4)


def ucurtma_sus():
    boru('kazik', [(1.1, 0, -0.2), (1.0, 0, 1.5)], (0.20, 0.16), malzeme('direk', '#7a4a34', 0.7), C.KOK, n=8, seg=14)
    boru('ip', [(1.0, -0.1, 1.4), (0.5, -0.1, 2.6), (-0.4, -0.1, 3.6)], (0.05, 0.05, 0.05), KREM(), C.KOK, n=24, seg=8)
    e = bos('uc', C.KOK, (-1.0, -0.1, 4.7), (0, -24, 0))
    D = [(0, 1.75), (1.25, 0.35), (0, -1.75), (-1.25, 0.35)]
    for k, r in enumerate(('#ff6b5e', '#ffc23d', '#8b6cf0', '#37a8f0')):
        a, b = D[k], D[(k + 1) % 4]
        levha('p', [(0, 0.35), b, a][::1 if k < 4 else -1], 0.14, malzeme('fl' + r, r, 0.6), e, pah=0.03)
    boru('cita', [(0, -0.12, 1.75), (0, -0.12, -1.75)], (0.06, 0.06), KREM(), e, n=4, seg=8)
    boru('cita', [(-1.25, -0.12, 0.35), (1.25, -0.12, 0.35)], (0.06, 0.06), KREM(), e, n=4, seg=8)
    boru('kuyruk', [(0, 0, -1.75), (0.35, 0, -2.4), (-0.15, 0, -3.0), (0.3, 0, -3.6)], (0.05,) * 4, KREM(), e, n=30, seg=8)
    for x, z, r in ((0.32, -2.35, '#ffc23d'), (-0.12, -3.0, '#ff6b5e')):
        for s in (-1, 1):
            kure('fy', (x + s * 0.24, -0.05, z), (0.26, 0.08, 0.17), malzeme('fl' + r, r, 0.6), e, seg=16, hal=10)


def can():
    A = malzeme('direk2', '#8a4f3a', 0.7)
    for s in (-1, 1):
        boru('d', [(s * 1.45, 0, -0.2), (s * 1.40, 0, 2.2), (s * 1.35, 0, 4.5)], (0.26, 0.21, 0.20), A, C.KOK, n=12, seg=16)
    levha('cati', [(-2.35, 4.25), (0, 5.75), (2.35, 4.25), (2.05, 4.0), (0, 5.2), (-2.05, 4.0)][::-1], 1.5, malzeme('cati', '#e2574c', 0.6), C.KOK, pah=0.12)
    kure('can', (0, -0.05, 3.05), (0.98, 0.98, 1.15), ALTIN(), C.KOK, sekil=lambda x, y, z: (x * (1 + 0.34 * max(0, -z) ** 2), y * (1 + 0.34 * max(0, -z) ** 2), max(z, -0.72)), seg=48, hal=32)
    kure('tokmak', (0, -0.1, 2.05), 0.26, malzeme('tokmak', '#a8641c', 0.4), C.KOK, seg=20, hal=12)
    boru('ask', [(0, 0, 4.1), (0, 0, 4.9)], (0.13, 0.13), A, C.KOK, n=4, seg=10)


def posta():
    boru('d', [(0, 0, -0.2), (0, 0, 2.6)], (0.24, 0.22), KREM(), C.KOK, n=8, seg=18)
    R = malzeme('posta', '#e8453f', 0.35, kaplama=0.6)
    P = [(-1.25, 0), (1.25, 0), (1.25, 1.2)] + [(1.25 * math.cos(math.pi * i / 14), 1.2 + 1.05 * math.sin(math.pi * i / 14)) for i in range(1, 14)] + [(-1.25, 1.2)]
    levha('k', P, 1.7, R, C.KOK, yer=(0, 2.45), pah=0.16)
    kutu('yarik', (0, -0.88, 4.05), (1.35, 0.1, 0.22), malzeme('koyu', '#5a1a24', 0.9), pah=0.04)
    levha('zarf', [(-0.72, 0), (0.72, 0), (0.72, 0.95), (-0.72, 0.95)], 0.12, KREM(), C.KOK, y=-0.95, yer=(0, 2.75), pah=0.05)
    boru('zc', [(-0.62, -1.04, 3.60), (0, -1.05, 3.18), (0.62, -1.04, 3.60)], (0.05, 0.05, 0.05), MERCAN(), C.KOK, n=10, seg=8)
    kutu('bayrak', (1.42, -0.2, 4.35), (0.14, 0.2, 1.5), ALTIN(), pah=0.05)
    kutu('bayrak2', (1.42, -0.45, 4.85), (0.16, 0.65, 0.5), ALTIN(), pah=0.06)


def teleskop():
    A = malzeme('direk', '#7a4a34', 0.7)
    for x, y in ((-1.1, -0.4), (1.1, -0.4), (0.1, 0.8)):
        boru('a', [(0, 0, 2.7), (x * 0.6, y * 0.6, 1.2), (x, y, -0.2)], (0.17, 0.16, 0.14), A, C.KOK, n=8, seg=12)
    e = bos('t', C.KOK, (0, 0, 3.05), (0, -38, 0))
    MAV = malzeme('tmavi', '#8b6cf0', 0.3, kaplama=0.7)
    boru('g', [(-1.6, 0, 0), (0.2, 0, 0)], (0.42, 0.46), MAV, e, n=8, seg=32)
    boru('g2', [(0.2, 0, 0), (2.1, 0, 0)], (0.60, 0.68), MAV, e, n=8, seg=32)
    for x, r in ((-1.75, 0.50), (0.25, 0.68), (2.1, 0.80)):
        boru('h', [(x - 0.15, 0, 0), (x + 0.15, 0, 0)], (r, r), ALTIN(), e, n=4, seg=32)
    kure('mercek', (2.32, 0, 0), (0.12, 0.62, 0.62), malzeme('tcam', '#c9f3ff', 0.1, isima=0.4, kaplama=0.8), e, seg=24, hal=16)


SUS = [fener, pamuk, ucurtma_sus, can, posta, teleskop]


def ada(i):
    def f():
        ada_tas(20 + i)
        ada_ortu(i)
        o = C.KOK
        s = bos('sus', o, (4.9, 1.0, 0.0))
        eski = set(o.children)
        SUS[i]()
        for c in list(o.children):
            if c not in eski:
                c.parent = s
        s.scale = (1.30,) * 3
        rnd = random.Random(90 + i)
        r1, r2 = ADA[i]
        for x in (-7.2, -5.7, 2.3, 7.4):                         # küçük çiçekler ve otlar
            if i != 5:
                cicek(x, -1.9 + rnd.uniform(-0.6, 0.6), 0.0, ('#fff3dc', '#ff9fb2', '#ffd34d', '#ffffff', '#ff8f8a', '#fff')[i], 1.5, 0.5)
            else:
                kristal((x, -1.6, -0.1), 0.26, 1.1, malzeme('kris2', '#8fd4ff', 0.15, kaplama=0.8, isima=0.5), None, (0, rnd.uniform(-14, 14), 0))
        for _ in range(12):
            ot(rnd.uniform(-7.8, 7.8), rnd.uniform(-3.4, -1.2), -0.05, malzeme('ot' + r2, r2, 0.7), 0.55, 4, rnd)
        cekim(f'ada_{i}', 204, 202, 102, 94, 3, EG)
    return f'ada_{i}', f


# ---------------------------------------------------------------- bulutlar
BL = lambda: malzeme('bulut', '#b9a4e4', 0.95, r2='#eee4fa', aralik=(-2.0, 2.0), sss=0.2)


def bulut(i):
    w, h, tohum = ((190, 84, 3), (150, 66, 8), (120, 56, 15), (230, 84, 21))[i]

    def f():
        rnd = random.Random(tohum)
        W = w / 10 - 2.6
        T = [(0, 0, -0.55, W / 2, 1.5, 0.85)]
        n = 5 + (i == 3) * 2
        for k in range(n):
            u = (k + 0.5) / n
            q = (0.75 + 1.25 * math.sin(math.pi * u) * rnd.uniform(0.75, 1.15)) * h / 80
            T.append((-W / 2 + W * u, rnd.uniform(-0.5, 0.5), -0.2 + q * 0.62, q * 1.12))
        for k in range(n + 2):
            u = k / (n + 1)
            T.append((-W / 2 * 0.94 + W * 0.94 * u, -0.9, -0.55, rnd.uniform(0.62, 0.95) * h / 80 + 0.1))
        kaynastir('bulut', T, BL(), aralik=0.12, yumusat=6, seg=28, hal=18)
        cekim(f'bulut_{i}', w, h, w / 2, h * 0.70, 2.6, EG)
    return f'bulut_{i}', f


def deniz():
    """Bulut denizi: yan yana dizilince dikişsiz şerit; dayanak üst çizgisi."""
    T_ = 56.0
    rnd = random.Random(12)
    T = []
    for y, z, adim, r0 in ((3.5, -0.4, 4.7, 2.9), (0.0, -2.6, 4.0, 2.5), (-3.5, -5.0, 4.7, 2.7)):
        n = round(T_ / adim)
        for k in range(n):
            x, r, dz = -T_ / 2 + T_ * k / n + rnd.uniform(-0.5, 0.5), r0 * rnd.uniform(0.78, 1.18), rnd.uniform(-0.4, 0.4)
            for xx in (x - T_, x, x + T_):
                if abs(xx) < T_ / 2 + 5:
                    T.append((xx, y, z + dz, r))
    T += [(xx, y, z, 9.0, 1.8, 3.4) for y, z in ((3.5, -3.6), (0.0, -5.6), (-3.5, -8.4)) for xx in range(-36, 37, 6)]
    kaynastir('deniz', T, malzeme('denizb', '#a893dc', 0.95, r2='#efe6fb', aralik=(-7.0, 2.4), sss=0.2), aralik=0.20, yumusat=8, seg=28, hal=16)
    cekim('deniz', 560, 130, 280, 44, 2, EG)


def ay():
    M_ = malzeme('aym', '#f2d98a', 0.8, r2='#fff8d8', aralik=(-3, 3), isima=0.35)
    o = kure('ay', (0, 0, 0), 3.6, M_, C.KOK, seg=96, hal=64)
    for x, z, r in ((-1.2, 1.1, 0.75), (1.35, 0.25, 0.95), (-0.5, -1.45, 0.62), (0.75, 1.95, 0.42), (-2.2, -0.35, 0.42), (1.3, -1.9, 0.40)):
        y = -math.sqrt(3.6 ** 2 - x * x - z * z)
        d = Vector((x, y, z)).normalized()
        k = kure('krater', d * 3.52, (r, r, 0.16), malzeme('krater', '#e3bf63', 0.9, isima=0.25), C.KOK, seg=32, hal=16)
        k.rotation_mode = 'QUATERNION'
        k.rotation_quaternion = d.to_track_quat('Z', 'Y')
    cekim('ay', 80, 80, 40, 40, 3, 2)


ISLER = toplar() + [(f'zip_salla_{i}', zip_kare(i)) for i in range(2)] + [('sepet_arka', sepet(False)), ('sepet_on', sepet(True)), ('parasut', parasut)]
ISLER += [(f'balon_{i}', lambda i=i: balon(i)) for i in range(5)] + [(f'sonmus_{i}', lambda i=i: sonmus(i)) for i in range(5)]
ISLER += [yavru_kare(tur, ciz, no, rk, mutlu) for tur, ciz, renkler in YAVRU for no, rk in enumerate(renkler) for mutlu in (False, True)]
ISLER += [ada(i) for i in range(6)] + [bulut(i) for i in range(4)] + [('deniz', deniz), ('ay', ay)]
if __name__ == '__main__':
    calistir(ISLER)
