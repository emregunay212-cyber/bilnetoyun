"""Bilgi Savunması: ikram eden sincaplar, karpuz mancınığı, duvar, aç canavarcıklar (önlüklü, kaşıklı), bahçe (bkz. arac.py).

Şiddet yok: canavarcıklar vurulmaz, doyar; `mutlu` karesinde gülümseyip giderler. Savunanlar sağa, canavarcıklar sola bakar.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

SIYAH = lambda: malzeme('siyah', '#2b2320', 0.2, kaplama=0.9)
BEYAZ = lambda: malzeme('beyaz', '#ffffff', 0.35, kaplama=0.4)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=0.9)
TAHTA = lambda: malzeme('tahta', '#c98a4b', 0.65, gurultu=0.1, gurultu_olcek=1.2)
TAHTA2 = lambda: malzeme('tahta2', '#9c6230', 0.7, gurultu=0.1, gurultu_olcek=1.2)


# ---------------------------------------------------------------- ikramlar
def fistik(yer=(0, 0, 0), o=1.0, eb=None, rot=(0, 30, 0)):
    M_ = malzeme('fistik', '#e0a65a', 0.75, r2='#f2c886', aralik=(-0.6, 0.6), gurultu=0.12, gurultu_olcek=5)
    kure('fistik', yer, (0.95 * o, 0.48 * o, 0.48 * o), M_, eb or C.KOK, rot=rot, sekil=lambda x, y, z: (x, y * (0.60 + 1.0 * abs(x) ** 1.6) * (1 + 0.025 * math.cos(24 * x)), z * (0.60 + 1.0 * abs(x) ** 1.6) * (1 + 0.025 * math.cos(24 * x))), seg=40, hal=26)


def kestane(yer=(0, 0, 0), o=1.0, eb=None):
    kure('kestane', yer, (0.66 * o, 0.60 * o, 0.62 * o), malzeme('kestane', '#7a3a1c', 0.2, kaplama=0.9, r2='#a8562c', aralik=(-0.5, 0.6)), eb or C.KOK, sekil=lambda x, y, z: (x, y, z + 0.28 * math.exp(-9 * (x * x + y * y)) * (z > 0)), seg=36, hal=26)
    kure('taban', (yer[0], yer[1], yer[2] - 0.30 * o), (0.54 * o, 0.50 * o, 0.36 * o), malzeme('kestane2', '#e2b98a', 0.7), eb or C.KOK, seg=30, hal=16)


def karpuz(yer=(0, 0, 0), o=1.0, eb=None):
    d = bos('karpuz', eb or C.KOK, yer, (0, 24, 0))
    kure('k', (0, 0, 0), (1.0 * o, 0.92 * o, 0.86 * o), malzeme('karpuz', '#5cbf4a', 0.25, kaplama=0.8), d, seg=48, hal=30)
    for i in range(9):
        a = 2 * math.pi * i / 9
        boru('cizgi', [(o * 1.012 * math.cos(t), o * 0.93 * math.sin(t) * math.cos(a), o * 0.872 * math.sin(t) * math.sin(a)) for t in (0.35 + 2.44 * k / 12 for k in range(13))], [0.02 * o] + [0.085 * o * (1 + 0.35 * (k % 2)) for k in range(11)] + [0.02 * o], malzeme('karpuz2', '#1f7a3a', 0.3, kaplama=0.7), d, n=40, seg=8)


def dilim():
    levha('kabuk', [(1.2 * math.cos(math.pi + math.pi * i / 24), 0.45 + 1.2 * math.sin(math.pi + math.pi * i / 24)) for i in range(25)], 0.42, malzeme('karpuz2', '#1f7a3a', 0.3, kaplama=0.7), pah=0.08)
    levha('ak', [(1.06 * math.cos(math.pi + math.pi * i / 24), 0.46 + 1.06 * math.sin(math.pi + math.pi * i / 24)) for i in range(25)], 0.48, malzeme('kak', '#f4ffd9', 0.5), pah=0.05)
    levha('ic', [(0.96 * math.cos(math.pi + math.pi * i / 24), 0.47 + 0.96 * math.sin(math.pi + math.pi * i / 24)) for i in range(25)], 0.54, malzeme('kic', '#ff4d55', 0.35, kaplama=0.4), pah=0.05)
    for x, z in ((-0.5, 0.15), (0, -0.1), (0.5, 0.15), (-0.25, 0.22), (0.27, 0.24)):
        kure('cek', (x, -0.29, z), (0.06, 0.04, 0.10), SIYAH(), C.KOK, seg=10, hal=8)
    cekim('dilim', 30, 24, 15, 12, 5, 6)


# ---------------------------------------------------------------- savunanlar
def atici(kim, kare):
    def f():
        P = K.kareler()
        if kare == 0:
            p = dict(P['dur_0'], agiz='gulus', el_l=(0.45, 1.35, 1.95), el_r=(0.95, 1.10, 1.70), egil=-4)
        elif kare == 1:
            p = dict(P['dur_2'], agiz='gulus', el_l=(-0.85, 1.40, 2.85), el_r=(1.05, 1.20, 1.95), egil=-13)
        else:
            p = dict(P['dur_0'], agiz='acik', el_l=(1.70, 1.00, 2.30), el_r=(-0.35, 1.30, 1.35), egil=13)
        kok = sincap(kim, p, -38)
        bpy.context.view_layer.update()
        if kare < 2:                                               # elindeki ikram
            el, el2 = ([o for o in kok.children_recursive if o.name.startswith('el_' + s)][0].matrix_world.translation for s in 'lr')
            for i, e in enumerate((el, el2) if kim == 'top' else (el,)):
                yer = (e.x + 0.05, e.y - 0.12, e.z + 0.42)
                fistik(yer, 0.62, rot=(0, 60, 0)) if kim == 'zip' else kestane(yer, 0.72)
        cekim(f'{kim}_{kare}', 72, 66, 36, 58, 5, 14)
    return f


def duvar(hasar):
    def f():
        rnd = random.Random(4)
        T = [malzeme('tug%d' % i, r, 0.75, gurultu=0.1, gurultu_olcek=2) for i, r in enumerate(('#e08457', '#d2704a', '#ec9a6a'))]
        n = 0
        for kat_ in range(6):
            G = [1.62, 1.62, 1.62] if kat_ % 2 == 0 else [0.8, 1.62, 1.62, 0.8]
            x = -sum(G) / 2 - 0.08 * (len(G) - 1) / 2
            for j, g in enumerate(G):
                cx = x + g / 2
                x += g + 0.08
                n += 1
                if hasar == 1 and (kat_, j) in ((5, 3), (5, 2), (4, 2), (3, 3)) or hasar == 2 and (kat_ == 5 or kat_ == 4 and j > 0 or kat_ == 3 and j > 1 or kat_ == 2 and j == 2):
                    continue
                kutu('tug', (cx, rnd.uniform(-0.06, 0.06), 0.45 + 0.86 * kat_), (g, 1.5, 0.78), T[n % 3], pah=0.15, rot=(0, rnd.uniform(-1.5, 1.5) * (1 + 2 * hasar), rnd.uniform(-2, 2)))
        sira = (5, 2.5, 1.5)[hasar]                                    # harç: dolu sıraların arkasında
        kutu('harc', (0, 0.12, 0.45 + 0.43 * sira), (4.6, 1.1, 0.86 * sira), malzeme('harc', '#f3e3cb', 0.9), pah=0.1)
        YS = malzeme('yosun', '#6cc044', 0.8, r2='#9be05c', aralik=(0, 5.4))
        if hasar == 0:
            kaynastir('yosun', [(-1.6, -0.1, 5.22, 0.8, 0.75, 0.22), (-0.7, 0, 5.24, 0.7, 0.7, 0.2), (1.7, 0, 5.2, 0.6, 0.7, 0.2)], YS, aralik=0.07, yumusat=4)
        for x in (-2.3, -0.4, 1.9):
            ot(x, -0.95, 0, malzeme('cayirot', '#5cb83e', 0.7), 0.7, 5, rnd)
        cekim(f'duvar_{hasar}', 62, 68, 31, 60, 5, 14)
    return f


def mancinik(kare):
    def f():
        A, B, IP = TAHTA(), TAHTA2(), malzeme('ip', '#f4d9a4', 0.8)
        for y in (-1.15, 1.15):
            kutu('ray', (0, y, 0.75), (5.0, 0.45, 0.55), A, pah=0.12)
            for s in (-1, 1):
                boru('ayak', [(s * 1.15 - 0.3, y, 0.9), (0.1, y, 3.05)], (0.24, 0.20), B, C.KOK, n=6, seg=14)
            for x in (-1.75, 1.75):
                levha('teker', [(0.68 * math.cos(6.2832 * k / 36), 0.68 * math.sin(6.2832 * k / 36)) for k in range(36)], 0.34, B, C.KOK, y=y + (0.42 if y > 0 else -0.42), pah=0.08, yer=(x, 0.66))
                levha('gobek', [(0.24 * math.cos(6.2832 * k / 24), 0.24 * math.sin(6.2832 * k / 24)) for k in range(24)], 0.46, malzeme('altin', '#ffc02e', 0.3, kaplama=0.7), C.KOK, y=y + (0.42 if y > 0 else -0.46), pah=0.05, yer=(x, 0.66))
        boru('mil', [(0.1, -1.5, 3.0), (0.1, 1.5, 3.0)], (0.20, 0.20), A, C.KOK, n=4, seg=14)
        for x in (-2.2, 2.2):
            kutu('capraz', (x, 0, 0.75), (0.45, 2.2, 0.45), B, pah=0.1)
        aci = {0: 118, 1: 128, 2: 20}[kare]                          # kol: geride kurulu / iyice geride / öne atmış
        a = math.radians(aci)
        ux, uz = 0.1 + 3.35 * math.cos(a), 3.0 + 3.35 * math.sin(a) * (1 if kare < 2 else 1.15)
        if kare < 2:
            ux, uz = -2.75 - 0.25 * kare, 3.55 - 0.35 * kare
        boru('kol', [(0.1 - (ux - 0.1) * 0.28, 0, 3.0 - (uz - 3.0) * 0.28), (0.1, 0, 3.0), (ux, 0, uz)], (0.24, 0.24, 0.19), A, C.KOK, n=14, seg=16)
        kure('kepce', (ux - 0.1, 0, uz + 0.05), (0.92, 0.85, 0.5), B, C.KOK, sekil=lambda x, y, z: (x, y, min(z, 0.05)), rot=(0, 0 if kare < 2 else 60, 0), seg=36, hal=22)
        boru('sarim', [(0.1 + 0.29 * math.cos(6.2832 * i / 10), -0.24 + 0.05 * i / 3, 3.0 + 0.29 * math.sin(6.2832 * i / 10)) for i in range(31)], [0.07] * 31, IP, C.KOK, n=80, seg=8)
        if kare < 2:
            karpuz((ux - 0.1, -0.05, uz + 0.75), 0.92)
        cekim(f'mancinik_{kare}', 78, 74, 40, 66, 5, 14)
    return f


# ---------------------------------------------------------------- aç canavarcıklar
TUR = {
    'yesil': dict(r='#58b947', r2='#a5e36a', karin='#e6f7b0', boynuz='#fff0c8'),
    'mor': dict(r='#8a5ad6', r2='#c39bff', karin='#eadcff', boynuz='#ffd257'),
    'turuncu': dict(r='#f0822e', r2='#ffc060', karin='#ffecc0', boynuz='#7ed6f0'),
    'pembe': dict(r='#f06aa0', r2='#ffb0cf', karin='#ffe4ef', boynuz='#fff27a'),
    'dev': dict(r='#2f7fd0', r2='#7cc8ff', karin='#dff3ff', boynuz='#fff0c8'),
}


def goz(x, y, z, r, eb, mutlu, bak=-0.18):
    if mutlu:                                                      # kapalı, gülen göz
        boru('gulgoz', [(x - r * 0.75, y - r * 0.45, z - r * 0.12), (x, y - r * 0.72, z + r * 0.42), (x + r * 0.75, y - r * 0.45, z - r * 0.12)], (r * 0.13, r * 0.17, r * 0.13), SIYAH(), eb, n=14, seg=10)
        return
    kure('gozak', (x, y, z), (r, r * 0.72, r * 1.05), BEYAZ(), eb, seg=36, hal=24)
    kure('goz', (x + bak * r, y - r * 0.52, z + 0.02), (r * 0.52, r * 0.30, r * 0.58), SIYAH(), eb, seg=28, hal=18)
    kure('isik', (x + bak * r - r * 0.14, y - r * 0.80, z + r * 0.24), r * 0.16, PARLAK(), eb, seg=12, hal=8)
    kure('isik2', (x + bak * r + r * 0.16, y - r * 0.78, z - r * 0.18), r * 0.08, PARLAK(), eb, seg=10, hal=8)


def canavar(tur, kare):
    def f():
        T, mutlu = TUR[tur], kare == 'mutlu'
        faz = 0 if mutlu else 2 * math.pi * int(kare) / 6
        o = 1.55 if tur == 'dev' else 1.0
        zip_ = abs(math.sin(faz)) * 0.22 if not mutlu else 0.35
        ez = 1 + 0.05 * math.cos(2 * faz) if not mutlu else 1.04
        kok = bos('kok', C.KOK, (0, 0, 0), (0, 5 * math.sin(faz) if not mutlu else 0, -40 if not mutlu else -24))
        kok.scale = (o, o, o)
        GOV = malzeme('gov' + tur, T['r'], 0.75, r2=T['r2'], aralik=(0.3, 4.2 * o), sss=0.12)
        KAR, BOY = malzeme('kar' + tur, T['karin'], 0.7, sss=0.1), malzeme('boy' + tur, T['boynuz'], 0.4, kaplama=0.4)
        for s in (-1, 1):                                           # ayaklar
            k = 0 if mutlu else max(0, math.sin(faz + (0 if s > 0 else math.pi)))
            kure('ayak', (s * 0.68, -0.25 - (0 if mutlu else 0.35 * math.cos(faz + (0 if s > 0 else math.pi))), 0.30 + 0.42 * k), (0.56, 0.72, 0.36), GOV, kok, seg=30, hal=20)
        g = bos('g', kok, (0, 0, zip_))
        g.scale = (1 / math.sqrt(ez), 1 / math.sqrt(ez), ez)
        rx, rz, cz = {'yesil': (1.62, 1.62, 2.0), 'mor': (1.72, 1.45, 1.9), 'turuncu': (1.32, 1.92, 2.3), 'pembe': (1.45, 1.45, 1.95), 'dev': (1.75, 1.70, 2.05)}[tur]
        if tur == 'pembe':                                          # pofuduk
            altin = math.pi * (3 - math.sqrt(5))
            T_ = [(0, 0, cz, 1.36)]
            for i in range(64):
                q = 1 - 2 * (i + 0.5) / 64
                h = math.sqrt(1 - q * q)
                T_.append((1.28 * h * math.cos(altin * i), 1.18 * h * math.sin(altin * i), cz + 1.28 * q, 0.36))
            kaynastir('govde', T_, GOV, eb=g, aralik=0.075, yumusat=2)
        else:
            kure('govde', (0, 0, cz), (rx, rx * 0.92, rz), GOV, g, sekil=lambda x, y, z: (x * (1 - 0.16 * z) * (1 + 0.012 * math.cos(26 * math.atan2(y, x)) * math.cos(17 * z)), y * (1 - 0.16 * z), z), seg=96, hal=60)
        on = -rx * 0.92
        kure('karin', (0, on * 0.40, cz - 0.42 * rz), (rx * 0.72, rx * 0.66, rz * 0.56), KAR, g, seg=48, hal=30)
        # yüz
        gz = cz + rz * 0.30
        if tur == 'yesil':
            goz(0, on * 0.80, gz, 0.72, g, mutlu)
        elif tur == 'turuncu':
            for s in (-1, 1):
                boru('sapcik', [(s * 0.38, -0.1, cz + rz * 0.80), (s * 0.55, -0.25, cz + rz + 0.35)], (0.19, 0.15), GOV, g, n=6, seg=14)
                goz(s * 0.60, -0.35, cz + rz + 0.62, 0.45, g, mutlu)
        else:
            for s in (-1, 1):
                goz(s * 0.56, on * 0.78, gz, 0.46 if tur != 'dev' else 0.44, g, mutlu)
        # ağız: açık, dilli
        az = cz - rz * (0.22 if tur != 'turuncu' else -0.10)
        ab = 1.25 if mutlu else 1.0
        kure('agiz', (0, on * 0.90, az), (0.62 * ab, 0.30, 0.34 * ab), malzeme('agiz', '#7c2338', 0.6), g, sekil=lambda x, y, z: (x, y, min(z, 0.35) - 0.35 * (1 - x * x) * 0.3), seg=40, hal=24)
        kure('dil', (0.02, on * 1.00, az - 0.20 * ab), (0.34 * ab, 0.20, 0.16 * ab), malzeme('dil', '#ff7f8f', 0.4, kaplama=0.4), g, seg=24, hal=14)
        for s in ((-1, 1) if tur in ('mor', 'dev') else (1,)):
            kure('dis', (s * 0.24, on * 1.065, az + 0.10), (0.13, 0.08, 0.13), BEYAZ(), g, seg=16, hal=10)
        for s in (-1, 1):
            kure('allik', (s * rx * 0.66, on * 0.70, az + 0.14), (0.24, 0.12, 0.17), malzeme('allik', '#ff9aa8', 0.7), g, rot=(0, 0, s * 38), seg=18, hal=12)
        # önlük: boynu saran bez, puantiyeli
        oz = az - 0.62
        if tur != 'dev' or True:
            ON = malzeme('onluk', '#fffdf6', 0.8)
            kure('onluk', (0, on * 0.72, oz - 0.10), (0.92, 0.50, 0.56), ON, g, seg=44, hal=26)
            for x, z in ((-0.52, 0.05), (0, -0.18), (0.52, 0.05), (-0.30, -0.36), (0.30, -0.36)):
                y = on * 0.72 - 0.50 * math.sqrt(max(0, 1 - (x / 0.92) ** 2 - (z / 0.56) ** 2))
                kure('puan', (x, y, oz - 0.10 + z), (0.10, 0.05, 0.10), malzeme('puan', '#ef4a4a', 0.6), g, seg=12, hal=8)
        # kollar, kaşık
        for s in (-1, 1):
            u = (0.55 if mutlu else 0.10 + 0.16 * math.sin(faz + s))
            boru('kol', [(s * rx * 0.86, -0.25, cz - 0.15), (s * (rx + 0.42), -0.55, cz + u * 0.4), (s * (rx + 0.52), -0.85, cz + 0.30 + u)], (0.27, 0.22, 0.20), GOV, g, n=12, seg=16)
            kure('el', (s * (rx + 0.52), -0.90, cz + 0.36 + u), 0.30, GOV, g, seg=22, hal=16)
        KAS = malzeme('kasik', '#d5dee8', 0.15, kaplama=0.9, metal=0.4)
        u = 0.55 if mutlu else 0.10 + 0.16 * math.sin(faz - 1)
        boru('sap', [(-(rx + 0.52), -1.12, cz + u), (-(rx + 0.56), -1.16, cz + 1.25 + u)], (0.08, 0.07), KAS, g, n=5, seg=10)
        kure('kasik', (-(rx + 0.57), -1.16, cz + 1.55 + u), (0.27, 0.10, 0.38), KAS, g, seg=24, hal=16)
        # tepe süsleri
        tz = cz + rz
        if tur in ('yesil', 'mor'):
            for s in (-1, 1):
                q = 1 if tur == 'mor' else 0.7
                boru('boynuz', [(s * 0.66, 0, tz - 0.30), (s * (0.92 + 0.12 * q), 0, tz + 0.25 * q), (s * (0.80 + 0.05 * q), 0, tz + 0.72 * q)], (0.26, 0.19, 0.06), BOY, g, n=14, seg=18)
        if tur == 'mor':
            for x, z, r in ((-1.0, 0.75, 0.22), (1.12, 0.5, 0.18), (0.9, 1.0, 0.14)):
                kure('benek', (x, -math.sqrt(max(0.02, (rx * 0.92) ** 2 * (1 - (x / rx) ** 2 - (z / rz) ** 2))), cz + z), (r, 0.08, r), KAR, g, seg=16, hal=10)
        if tur == 'pembe':
            for s in (-1, 1):
                boru('anten', [(s * 0.35, 0, tz + 0.1), (s * 0.5, 0, tz + 0.65), (s * 0.78, -0.05, tz + 0.95)], (0.07, 0.06, 0.06), GOV, g, n=10, seg=10)
                kure('top', (s * 0.82, -0.05, tz + 1.05), 0.24, BOY, g, seg=22, hal=14)
        if tur == 'yesil':
            for i in range(3):
                kure('tuy', (-0.2 + 0.2 * i, 0, tz + 0.14 - 0.05 * abs(i - 1)), (0.13, 0.13, 0.32), GOV, g, rot=(0, -26 + 26 * i, 0), seg=14, hal=10)
        if tur == 'dev':
            ALT = malzeme('tac', '#ffc02e', 0.2, kaplama=0.8, r2='#ffe07a', aralik=(5, 8))
            n = 60
            v, fa = [], []
            for j, (rr, zz) in enumerate(((0.80, 0), (0.92, 1), (0.84, 1), (0.72, 0))):
                for i in range(n):
                    a = 2 * math.pi * i / n
                    v.append((rr * math.cos(a), rr * math.sin(a), tz - 0.16 + zz * (0.45 + 0.38 * abs(math.cos(2.5 * a)) ** 1.5)))
            for j in range(4):
                for i in range(n):
                    fa.append((j * n + i, j * n + (i + 1) % n, ((j + 1) % 4) * n + (i + 1) % n, ((j + 1) % 4) * n + i))
            nesne('tac', v, fa, ALT, g)
            for i in range(5):
                a = math.radians(-90 + 72 * i)
                kure('tas', (0.86 * math.cos(a), 0.86 * math.sin(a), tz + 0.10), 0.13, malzeme('yakut', '#ef4a6a', 0.15, kaplama=0.9), g, seg=16, hal=10)
        if tur == 'dev':
            cekim(f'dev_{kare}', 88, 96, 47, 86, 4, 12)
        else:
            cekim(f'{tur}_{kare}', 58, 72, 31, 64, 5, 12)
    return f


# ---------------------------------------------------------------- bahçe
def sebze(ad):
    def f():
        kaynastir('oz', [(-1.4, 0, 0.0, 1.5, 1.3, 0.55), (0, 0, 0.05, 1.6, 1.4, 0.6), (1.4, 0, 0.0, 1.5, 1.3, 0.55)], malzeme('toprak', '#7a4c2c', 0.95, gurultu=0.18, gurultu_olcek=2), aralik=0.09, yumusat=3)
        YP, YP2 = malzeme('hyap', '#3fa03c', 0.7, r2='#8edb52', aralik=(0.5, 3)), malzeme('lah', '#7cc95a', 0.65, r2='#c9f29a', aralik=(0.3, 2.4))
        if ad == 'havuc':
            for x in (-1.5, 0, 1.5):
                kure('hav', (x, -0.35, 0.62), (0.42, 0.42, 0.62), malzeme('hav', '#ff8a1f', 0.45, kaplama=0.3), C.KOK, seg=30, hal=20)
                for k in range(7):
                    a = -70 + 23 * k
                    boru('yap', [(x, -0.35, 1.15), (x + 0.35 * math.sin(math.radians(a)), -0.35, 1.65), (x + 0.85 * math.sin(math.radians(a)), -0.38, 1.6 + 0.75 * math.cos(math.radians(a)))], (0.09, 0.13, 0.04), YP, C.KOK, n=12, seg=8)
        else:
            for x in (-1.45, 1.45):
                kure('gobek', (x, -0.2, 1.05), (0.80, 0.78, 0.74), YP2, C.KOK, seg=36, hal=24)
                for k in range(9):
                    a = 40 * k
                    kure('yap', (x + 0.72 * math.cos(math.radians(a)), -0.2 + 0.62 * math.sin(math.radians(a)), 0.82), (0.62, 0.14, 0.62), YP2, C.KOK, rot=(-24 * math.sin(math.radians(a)), 24 * math.cos(math.radians(a)), a + 90), seg=24, hal=14)
        cekim(ad, 62, 38, 31, 31, 4, 22)
    return ad, f


def cali_kenar():
    cali('#2f9048', '#7dd05a', 14)
    cekim('cali', 50, 34, 25, 28, 4, 14)


def kalp():
    """Doyan canavarcığın üstünden uçan kalp."""
    n, kat = 72, 14
    V, F = [], []
    for k in range(kat + 1):
        a = -math.pi / 2 + math.pi * k / kat
        r = math.cos(a) ** 0.55 if 0 < k < kat else 0.0
        for i in range(n):
            t = 2 * math.pi * i / n
            V.append((16 * math.sin(t) ** 3 / 17 * r, 0.5 * math.sin(a), (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17 * r))
    F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(kat) for i in range(n)]
    nesne('kalp', V, F, malzeme('kalp', '#ff3f6e', 0.2, kaplama=0.9), C.KOK)
    cekim('kalp', 26, 26, 13, 12, 5, 6)


isler = [(f'{k}_{i}', atici(k, i)) for k in ('zip', 'top') for i in range(3)] + [(f'duvar_{i}', duvar(i)) for i in range(3)] + [(f'mancinik_{i}', mancinik(i)) for i in range(3)]
isler += [('fistik', lambda: (fistik(o=1.0), cekim('fistik', 26, 20, 13, 10, 5, 6))), ('kestane', lambda: (kestane(o=1.1), cekim('kestane', 20, 20, 10, 10, 5, 6))), ('karpuz', lambda: (karpuz(o=1.2), cekim('karpuz', 28, 26, 14, 13, 5, 6))), ('dilim', dilim)]
isler += [(f'{t}_{i}', canavar(t, i)) for t in TUR for i in (0, 1, 2, 3, 4, 5, 'mutlu')] + [sebze('havuc'), sebze('lahana'), ('cali', cali_kenar), ('kalp', kalp)]
calistir(isler)
