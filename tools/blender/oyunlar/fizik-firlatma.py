"""Fizik Fırlatma: sapan, gülen palamut, Zıp, tahta / taş / Ay üssü blokları (sağlam + çatlak), yıldız, zemin şeritleri, Ay ufku (bkz. arac.py).

Ölçü: oyundaki 1 birim (u) = U çizim pikseli. Blokların dayanak noktası ortasıdır; çerçeveleri çarpışma kutusuyla birebir aynıdır.
Uzak tepeler ve bulutlar cevap-kosusu.py çizimlerinden gelir (o render klasörü de paketleyiciye verilir).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

U = 32
B = U / 10                                    # oyundaki 1 birimin Blender karşılığı
PI2 = 2 * math.pi
AHSAP = lambda: malzeme('ahsap', '#a8683a', 0.72, gurultu=0.12, gurultu_olcek=1.6)
AHSAP2 = lambda: malzeme('ahsap2', '#dba262', 0.62, gurultu=0.10, gurultu_olcek=1.3)
AHSAP3 = lambda: malzeme('ahsap3', '#c98a4b', 0.66, gurultu=0.10, gurultu_olcek=1.3)
KOYU = lambda: malzeme('koyuic', '#4a2a17', 0.95)
CIVI = lambda: malzeme('civi', '#ffd98a', 0.3, kaplama=0.6)
IP = lambda: malzeme('ip', '#f7e0b0', 0.85)
SIYAH = lambda: malzeme('siyah', '#2a1a2e', 0.14, kaplama=0.8)
BEYAZ = lambda: malzeme('beyaz', '#ffffff', 0.35, isima=0.25)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
AGIZ = lambda: malzeme('agizic', '#7c2338', 0.6)
DIL = lambda: malzeme('dil', '#ff7f8f', 0.4, kaplama=0.4)
ALLIK = lambda: malzeme('allik', '#ff9aa8', 0.7)


def blok_cek(ad, w, h):
    """Blok karesi: çarpışma kutusu + 2 px pay; bakış düz karşıdan ki kenarlar kutuya otursun."""
    G, Y = round(w * U) + 4, round(h * U) + 4
    cekim(ad, G, Y, G / 2, Y / 2, 5, 2)


def catlak(noktalar, r=0.075, y=0.0, dallar=()):
    """Yüzeye oturan ince, köşeli, uçları sivrilen koyu şerit. y: yüzeyin önü."""
    for P in (noktalar,) + tuple(dallar):
        n = len(P)
        v = []
        for i, (x, z) in enumerate(P):
            (xa, za), (xb, zb) = P[max(0, i - 1)], P[min(n - 1, i + 1)]
            u = math.hypot(xb - xa, zb - za) or 1
            g = r * (0.12 if i == n - 1 else 1.0 - 0.45 * i / n)
            v += [(x - (zb - za) / u * g, y - 0.03, z + (xb - xa) / u * g), (x + (zb - za) / u * g, y - 0.03, z - (xb - xa) / u * g)]
        nesne('catlak', v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n - 1)], malzeme('catlakrenk', '#3a2116', 1.0), C.KOK, duz=True)


# ---------------------------------------------------------------- tahta bloklar
def kasa(kirik):
    def f():
        A, A2, A3 = AHSAP(), AHSAP2(), AHSAP3()
        h = B / 2
        kutu('ic', (0, 0.75, 0), (B - 0.2, 0.3, B - 0.2), KOYU(), pah=0.05)
        for i in range(4):
            g = (B - 0.5) / 4
            x = -B / 2 + 0.25 + g * (i + 0.5)
            if kirik and i == 2:                                 # ortadan kırılmış tahta
                kutu('t', (x, 0.35, -h + 0.72), (g - 0.06, 0.34, 0.95), A3, pah=0.06, rot=(0, 5, 0))
                kutu('t', (x, 0.35, h - 0.62), (g - 0.06, 0.34, 0.75), A3, pah=0.06, rot=(0, -7, 0))
            else:
                kutu('t', (x, 0.35 + 0.03 * (i % 2), 0), (g - 0.06, 0.34, B - 0.3), A2 if i % 2 else A3, pah=0.06)
        boru('capraz', [(-h + 0.45, 0.02, -h + 0.45), (h - 0.45, 0.02, h - 0.45)], (0.26, 0.26), A2, C.KOK, n=4, seg=8, yassi=0.55)
        for s in (-1, 1):
            kutu('dik', (s * (h - 0.24), -0.05, 0), (0.48, 0.5, B), A, pah=0.09)
        for s in (-1, 1):
            kutu('yatay', (0, -0.10, s * (h - 0.24)), (B, 0.5, 0.48), A, pah=0.09)
            for q in (-1, 1):
                kure('civi', (q * (h - 0.24), -0.36, s * (h - 0.24)), (0.11, 0.06, 0.11), CIVI(), C.KOK, seg=14, hal=10)
        if kirik:
            catlak([(-h + 0.9, h - 0.10), (-h + 1.05, h - 0.26), (-h + 0.93, h - 0.38), (-h + 1.10, h - 0.52)], 0.07, -0.37)
            catlak([(h - 0.42, 0.55), (h - 0.24, 0.30), (h - 0.34, 0.05), (h - 0.12, -0.25)], 0.07, -0.32)
        blok_cek(f'kasa_{int(kirik)}', 1, 1)
    return f


def dikme(kirik):
    def f():
        g, b = 0.5 * B, 2 * B
        KB = malzeme('kabuk', '#8f5a34', 0.85, gurultu=0.16, gurultu_olcek=2.2)
        n = 60
        boru('govde', [(0, 0, -b / 2 + 0.05), (0, 0, 0), (0, 0, b / 2 - 0.05)], (g / 2 - 0.05,) * 3, KB, C.KOK, n=40, seg=n, kabart=lambda t, a: 1 + 0.03 * math.cos(9 * a) + 0.012 * math.cos(17 * a + 9 * t))
        for s in (-1, 1):                                        # açık renk uç halkaları: kesilmiş kütük
            boru('uc', [(0, 0, s * (b / 2 - 0.42)), (0, 0, s * (b / 2 - 0.02))], (g / 2 - 0.02, g / 2 - 0.02), AHSAP2(), C.KOK, n=4, seg=40)
            boru('serit', [(0, 0, s * (b / 2 - 1.35)), (0, 0, s * (b / 2 - 0.95))], (g / 2 + 0.0, g / 2 + 0.0), IP(), C.KOK, n=12, seg=40, kabart=lambda t, a: 1 + 0.03 * math.cos(PI2 * 4 * t + a))
        kure('budak', (0.18, -g / 2 + 0.06, 0.55), (0.22, 0.10, 0.30), AHSAP2(), C.KOK, seg=20, hal=12)
        kure('budak', (0.18, -g / 2 + 0.01, 0.55), (0.11, 0.08, 0.16), AHSAP(), C.KOK, seg=16, hal=10)
        if kirik:
            catlak([(-g / 2 + 0.05, 0.20), (-0.42, -0.10), (-0.10, 0.10), (0.16, -0.30), (0.42, -0.12), (g / 2 - 0.05, -0.42)], 0.11, -g / 2 + 0.02, dallar=([(-0.10, 0.10), (-0.20, 0.60), (-0.02, 1.0)], [(0.16, -0.30), (0.02, -0.85), (0.18, -1.3)]))
        blok_cek(f'dikme_{int(kirik)}', 0.5, 2)
    return f


def kalas(kirik, w):
    def f():
        g, b = w * B, 0.5 * B
        A2, A3, A = AHSAP2(), AHSAP3(), AHSAP()
        for s, m in ((1, A2), (-1, A3)):
            kutu('t', (0.0, 0, s * b / 4), (g - 0.04, 0.9, b / 2 - 0.03), m, pah=0.10)
        for s in (-1, 1):                                        # uç kuşakları
            kutu('kusak', (s * (g / 2 - 0.75), -0.12, 0), (0.62, 0.9, b), A, pah=0.09)
            for q in (-1, 1):
                kure('civi', (s * (g / 2 - 0.75), -0.60, q * 0.42), (0.11, 0.06, 0.11), CIVI(), C.KOK, seg=14, hal=10)
        for x, z in ((-g * 0.16, 0.42), (g * 0.20, -0.38)):
            boru('damar', [(x - 0.8, -0.46, z), (x, -0.47, z + 0.07), (x + 0.8, -0.46, z)], (0.02, 0.045, 0.02), A, C.KOK, n=14, seg=6)
        if kirik:
            catlak([(-0.10, b / 2 - 0.03), (0.14, 0.42), (-0.12, 0.12), (0.18, -0.16), (-0.06, -0.45), (0.10, -b / 2 + 0.03)], 0.12, -0.48, dallar=([(-0.12, 0.12), (-0.7, 0.22), (-1.2, 0.08)], [(0.18, -0.16), (0.8, -0.30), (1.2, -0.16)]))
        blok_cek(f'kalas{w}_{int(kirik)}', w, 0.5)
    return f


# ---------------------------------------------------------------- taş bloklar
def tasblok(ad, w, h, kirik):
    def f():
        M_ = malzeme('tas', '#a9b0c0', 0.8, r2='#c9cfdb', aralik=(-h * B / 2, h * B / 2), gurultu=0.10, gurultu_olcek=1.4)
        kutu('tas', (0, 0, 0), (w * B, 1.4, h * B), M_, pah=0.26, parca=6)
        rnd = random.Random(int(w * 7 + h * 3))
        for _ in range(int(5 * w * h) + 2):                      # yüzeydeki oyuklar
            x, z = rnd.uniform(-w * B / 2 + 0.5, w * B / 2 - 0.5), rnd.uniform(-h * B / 2 + 0.5, h * B / 2 - 0.5)
            kure('oyuk', (x, -0.69, z), (rnd.uniform(0.10, 0.24), 0.05, rnd.uniform(0.07, 0.15)), malzeme('oyuk', '#8b93a6', 0.9), C.KOK, seg=16, hal=8)
        YS = malzeme('yosun', '#74c24c', 0.8, r2='#a5e36a', aralik=(h * B / 2 - 0.8, h * B / 2))
        k = w * B / 2
        kaynastir('yosun', [(-k + 0.45, -0.5, h * B / 2 - 0.26, 0.42, 0.42, 0.20), (-k + 1.0, -0.5, h * B / 2 - 0.25, 0.40, 0.42, 0.17), (-k + 0.32, -0.55, h * B / 2 - 0.62, 0.20, 0.3, 0.32)], YS, aralik=0.06, yumusat=4)
        if kirik:
            z1 = h * B / 2 - 0.05
            catlak([(0.45, z1), (0.20, z1 - 0.55), (0.55, z1 - 1.0), (0.15, z1 - 1.55), (0.42, z1 - 2.05), (0.18, z1 - 2.6)], 0.10, -0.69, dallar=([(0.55, z1 - 1.0), (1.0, z1 - 1.15), (1.35, z1 - 0.9)], [(0.15, z1 - 1.55), (-0.45, z1 - 1.75), (-0.85, z1 - 1.55), (-1.25, z1 - 1.85)]))
        blok_cek(f'{ad}_{int(kirik)}', w, h)
    return f


# ---------------------------------------------------------------- Ay üssü blokları
MB = lambda: malzeme('mbeyaz', '#eef2fb', 0.35, kaplama=0.5, r2='#ffffff', aralik=(-1.6, 1.6))
MM = lambda: malzeme('mmavi', '#4f8ff0', 0.3, kaplama=0.6)
MT = lambda: malzeme('mturuncu', '#ff9b3d', 0.35, kaplama=0.5)
MG = lambda: malzeme('mgri', '#9aa6c4', 0.45, kaplama=0.3)
MK = lambda: malzeme('mkoyu', '#3b4568', 0.7)


def aykasa(kirik):
    def f():
        h = B / 2
        kutu('k', (0, 0, 0), (B, 1.2, B), MB(), pah=0.34, parca=6)
        kutu('panel', (0, -0.52, 0), (B - 0.95, 0.3, B - 0.95), MG(), pah=0.12)
        kutu('panel2', (0, -0.58, 0), (B - 1.25, 0.3, B - 1.25), MM(), pah=0.10)
        levha('yil', [((0.62 if i % 2 == 0 else 0.30) * math.cos(math.pi / 2 + math.pi * i / 5), (0.62 if i % 2 == 0 else 0.30) * math.sin(math.pi / 2 + math.pi * i / 5)) for i in range(10)], 0.12, MB(), C.KOK, y=-0.76, pah=0.04)
        for x in (-1, 1):
            for z in (-1, 1):
                kure('vida', (x * (h - 0.36), -0.60, z * (h - 0.36)), (0.13, 0.07, 0.13), MT(), C.KOK, seg=16, hal=10)
        if kirik:
            catlak([(-h + 0.10, 0.75), (-0.95, 0.45), (-0.70, 0.75), (-0.25, 0.30), (0.10, 0.52), (0.60, 0.05), (1.0, 0.20), (h - 0.10, -0.25)], 0.09, -0.80, dallar=([(-0.25, 0.30), (-0.45, -0.30), (-0.20, -0.75)],))
        blok_cek(f'aykasa_{int(kirik)}', 1, 1)
    return f


def aydikme(kirik):
    def f():
        g, b = 0.5 * B, 2 * B
        boru('g', [(0, 0, -b / 2 + 0.3), (0, 0, b / 2 - 0.3)], (g / 2 - 0.16,) * 2, MB(), C.KOK, n=8, seg=48)
        for z in (-b / 2 + 0.28, b / 2 - 0.28):
            kutu('uc', (0, 0, z), (g, 1.5, 0.56), MG(), pah=0.14)
        for z in (-1.1, 1.1):
            boru('hal', [(0, 0, z - 0.17), (0, 0, z + 0.17)], (g / 2 - 0.07,) * 2, MT(), C.KOK, n=4, seg=48)
        kure('isik', (0, -g / 2 + 0.14, 0), (0.30, 0.12, 0.30), malzeme('aisik', '#7af0ff', 0.2, isima=0.8), C.KOK, seg=24, hal=14)
        if kirik:
            catlak([(-g / 2 + 0.18, 0.62), (-0.30, 0.40), (-0.05, 0.66), (0.28, 0.34), (g / 2 - 0.18, 0.55)], 0.10, -g / 2 + 0.12, dallar=([(0.28, 0.34), (0.12, -0.55), (0.34, -0.85)],))
        blok_cek(f'aydikme_{int(kirik)}', 0.5, 2)
    return f


def aykalas(kirik, w):
    def f():
        g, b = w * B, 0.5 * B
        for s in (-1, 1):
            kutu('ray', (0, 0, s * (b / 2 - 0.19)), (g, 0.8, 0.38), MB(), pah=0.10)
        n = round(w * 2)
        for i in range(n):                                       # kafes kiriş
            x0 = -g / 2 + 0.3 + (g - 0.6) * i / n
            x1 = -g / 2 + 0.3 + (g - 0.6) * (i + 1) / n
            z = b / 2 - 0.35
            boru('c', [(x0, 0, -z if i % 2 == 0 else z), (x1, 0, z if i % 2 == 0 else -z)], (0.13, 0.13), MM(), C.KOK, n=4, seg=12)
        for s in (-1, 1):
            kutu('uc', (s * (g / 2 - 0.22), 0, 0), (0.44, 0.9, b), MT(), pah=0.12)
        if kirik:
            catlak([(-0.12, b / 2 - 0.02), (0.10, b / 2 - 0.20), (-0.04, b / 2 - 0.38)], 0.08, -0.42, dallar=([(0.30, -b / 2 + 0.38), (0.12, -b / 2 + 0.20), (0.32, -b / 2 + 0.02)],))
        blok_cek(f'aykalas{w}_{int(kirik)}', w, 0.5)
    return f


# ---------------------------------------------------------------- palamut, yıldız, kırıntılar
def yuz(eb, y, z, o, mutlu=False, acik=True):
    for s in (-1, 1):
        x = s * 0.27 * o
        if mutlu:
            boru('g', [(x - 0.13 * o, y + 0.05 * o, z - 0.03 * o), (x, y - 0.03 * o, z + 0.10 * o), (x + 0.13 * o, y + 0.05 * o, z - 0.03 * o)], (0.035 * o, 0.045 * o, 0.035 * o), SIYAH(), eb, n=12, seg=8)
        else:
            kure('ga', (x, y, z), (0.19 * o, 0.12 * o, 0.23 * o), BEYAZ(), eb, seg=24, hal=16)
            kure('g', (x + 0.03 * o, y - 0.08 * o, z), (0.12 * o, 0.07 * o, 0.16 * o), SIYAH(), eb, seg=20, hal=12)
            kure('p', (x - 0.01 * o, y - 0.145 * o, z + 0.07 * o), 0.045 * o, PARLAK(), eb, seg=10, hal=8)
        kure('al', (s * 0.47 * o, y + 0.12 * o, z - 0.24 * o), (0.10 * o, 0.05 * o, 0.07 * o), ALLIK(), eb, seg=14, hal=10)
    kure('ag', (0, y - 0.01 * o, z - 0.25 * o), (0.15 * o, 0.07 * o, 0.13 * o), AGIZ(), eb, sekil=lambda a, b, c: (a, b, min(c, 0.2)), seg=20, hal=14)
    kure('di', (0, y - 0.05 * o, z - 0.32 * o), (0.08 * o, 0.05 * o, 0.05 * o), DIL(), eb, seg=12, hal=8)


def palamut(mutlu):
    def f():
        G_ = malzeme('pgovde', '#e8922a', 0.22, kaplama=0.8, r2='#ffc65a', aralik=(-0.9, 0.5), isima=0.05)
        SP, YP = malzeme('sapka', '#8f4f1e', 0.6, r2='#c07a38', aralik=(-0.1, 0.8)), malzeme('pyap', '#5fc43e', 0.5, r2='#a4ec5c', eksen='x', aralik=(0, 0.9))
        k = bos('p', C.KOK, (0, 0, -0.04), (0, 0, 0))
        kure('govde', (0, 0, -0.12), (0.92, 0.92, 0.90), G_, k, sekil=lambda x, y, z: (x * (1 + 0.10 * z), y * (1 + 0.10 * z), z - 0.10 * max(0, -z - 0.8) * 5), seg=56, hal=36)
        kure('sapka', (0, 0, 0.36), (1.02, 1.02, 0.58), SP, k, sekil=lambda x, y, z: (x, y, max(z, -0.16)), seg=56, hal=30)
        for h in range(3):
            n, zz, rr = (16, 13, 8)[h], (0.42, 0.64, 0.82)[h], (0.99, 0.85, 0.58)[h]
            for j in range(n):
                a = PI2 * (j + 0.5 * (h % 2)) / n
                kure('pul', (rr * math.cos(a), rr * math.sin(a), zz), 0.15, SP, k, seg=12, hal=8)
        boru('sap', [(0, 0, 0.88), (0.02, 0, 1.06), (0.10, 0, 1.20)], (0.12, 0.10, 0.11), SP, k, n=8, seg=12)
        kure('yaprak', (0.42, -0.05, 1.06), (0.42, 0.24, 0.06), YP, k, rot=(20, 10, 0), sekil=lambda x, y, z: (x, y * (1 - 0.45 * x), z))
        yuz(k, -0.86, -0.16, 1.05, mutlu)
        cekim('palamut_mutlu' if mutlu else 'palamut', 26, 28, 13, 15, 7, 4)
    return f


def yildiz():
    A = malzeme('yaltin', '#ffb515', 0.22, kaplama=0.8, r2='#ffe05e', aralik=(-1.2, 1.2), isima=0.14)
    P = [((1.45 if i % 2 == 0 else 0.82) * math.cos(math.pi / 2 + math.pi * i / 5), (1.45 if i % 2 == 0 else 0.82) * math.sin(math.pi / 2 + math.pi * i / 5)) for i in range(10)]
    levha('y', P, 0.75, A, pah=0.26)
    yuz(C.KOK, -0.42, 0.10, 1.05)
    cekim('yildiz', 34, 34, 17, 17, 6, 4)


def parca(ad, ciz):
    return ad, lambda: (ciz(), cekim(ad, 16, 16, 8, 8, 4, 6))


def kiymik(i):
    m = (AHSAP2, AHSAP, AHSAP3)[i]()
    P = [[(-0.6, -0.2), (0.5, -0.28), (0.66, 0.05), (0.2, 0.12), (-0.1, 0.30), (-0.62, 0.16)], [(-0.45, -0.34), (0.1, -0.2), (0.55, -0.32), (0.42, 0.25), (-0.3, 0.33)], [(-0.65, -0.12), (0.62, -0.18), (0.40, 0.16), (-0.5, 0.20)]][i]
    levha('k', P, 0.32, m, pah=0.05)


def cakil(i):
    tas((0, 0, 0.05), (0.62, 0.5, 0.55), malzeme('cakil', '#a9b0c0', 0.8, r2='#d3d8e2', aralik=(-0.4, 0.6)), 11 + i)


def aykirinti(i):
    kutu('k', (0, 0, 0), ((0.9, 0.7), (0.5, 0.9))[i][0:1] + (0.3,) + ((0.9, 0.7), (0.5, 0.9))[i][1:2], (MB, MM)[i](), pah=0.12, rot=(0, 18 - 40 * i, 0))


def toz():
    kaynastir('toz', [(0, 0, 0, 0.62), (0.45, 0, 0.12, 0.42), (-0.46, 0, 0.05, 0.45), (0.05, 0, 0.42, 0.42)], malzeme('toz', '#efe6d6', 0.9, r2='#ffffff', aralik=(-0.6, 0.7), sss=0.2), aralik=0.07, yumusat=5)


# ---------------------------------------------------------------- sapan: arka parça (gövde + uzak kol), ön parça (yakın kol); palamut ikisinin arasından geçer
SAPAN_Z = 1.9 * B


def sapan(on):
    def f():
        KB = malzeme('sapanag', '#9a5f34', 0.7, r2='#c98c52', aralik=(0, 6), gurultu=0.14, gurultu_olcek=1.8)
        if on:
            boru('kol', [(0.05, -0.30, 3.0), (-0.45, -0.62, 4.0), (-0.72, -0.78, 5.2), (-0.74, -0.82, SAPAN_Z + 0.62)], (0.50, 0.46, 0.38, 0.33), KB, C.KOK, n=28, seg=22)
            for z in (SAPAN_Z + 0.02, SAPAN_Z + 0.24):
                boru('sarim', [(-0.74 + 0.40 * math.cos(PI2 * i / 20), -0.80 + 0.40 * math.sin(PI2 * i / 20), z) for i in range(21)], [0.12] * 21, malzeme('lastik', '#e8504a', 0.5), C.KOK, n=60, seg=10)
        else:
            boru('govde', [(0.10, 0.1, -0.5), (0.06, 0.05, 0.6), (0.0, 0, 2.0), (0.05, -0.1, 3.2)], (0.78, 0.60, 0.52, 0.52), KB, C.KOK, n=36, seg=24, kabart=lambda t, a: 1 + 0.03 * math.cos(7 * a))
            boru('kol', [(0.05, 0.0, 2.9), (0.52, 0.35, 4.0), (0.80, 0.60, 5.2), (0.80, 0.66, SAPAN_Z + 0.62)], (0.50, 0.44, 0.36, 0.31), KB, C.KOK, n=28, seg=22)
            for z in (SAPAN_Z + 0.02, SAPAN_Z + 0.24):
                boru('sarim', [(0.80 + 0.38 * math.cos(PI2 * i / 20), 0.65 + 0.38 * math.sin(PI2 * i / 20), z) for i in range(21)], [0.12] * 21, malzeme('lastik', '#e8504a', 0.5), C.KOK, n=60, seg=10)
            for z in (1.55, 1.78, 2.01):
                boru('ip', [(0.03 + 0.57 * math.cos(PI2 * i / 24), 0.03 + 0.57 * math.sin(PI2 * i / 24), z) for i in range(25)], [0.13] * 25, IP(), C.KOK, n=60, seg=10)
        cekim('sapan_on' if on else 'sapan_arka', 40, 84, 20, 74, 5, 6)
    return f


def kese():
    kure('kese', (0, 0, 0), (0.80, 0.55, 0.95), malzeme('kese', '#7a4526', 0.6, r2='#a9683c', aralik=(-0.8, 0.8)), C.KOK, sekil=lambda x, y, z: (min(x, 0.30 - 0.55 * (1 - z * z)), y, z), seg=48, hal=32)
    kutu('dikis', (-0.10, -0.42, 0.72), (0.5, 0.08, 0.10), IP(), pah=0.03, rot=(0, 24, 0))
    kutu('dikis', (-0.10, -0.42, -0.72), (0.5, 0.08, 0.10), IP(), pah=0.03, rot=(0, -24, 0))
    cekim('kese', 24, 24, 12, 12, 6, 4)


# ---------------------------------------------------------------- Zıp
def zip_kare(ad, poz):
    def f():
        sincap('zip', poz, -24)
        cekim(ad, 72, 74, 38, 68, 4, 8)
    return ad, f


def zipler():
    P = K.kareler()
    L = [zip_kare(f'zip_dur_{i}', P[f'dur_{i}']) for i in range(8)] + [zip_kare(f'zip_sevinc_{i}', P[f'sevinc_{i}']) for i in range(6)]
    ger = K.poz(egil=-12, bas=(0, 4, 0), ayak_l=(0.35, 0.0, 0), ayak_r=(-0.30, 0.0, 0), el_l=(1.05, 1.0, 1.75), el_r=(1.15, 0.85, 1.95), kuyruk=0.3, kuyruk_yat=0.5, kulak=-14, agiz='gulus')
    at = K.poz(egil=10, bas=(0, 8, 0), ayak_l=(0.30, 0.0, 0), ayak_r=(-0.40, 0.10, -18), el_l=(1.10, 1.35, 2.55), el_r=(0.95, 1.25, 2.75), kuyruk=-0.4, kuyruk_yat=0.2, kulak=-24, agiz='acik')
    return L + [zip_kare('zip_ger', ger), zip_kare('zip_at', at), zip_kare('zip_uzgun', P['uzgun'])]


# ---------------------------------------------------------------- zemin şeritleri: T'de bir tekrar eder, dayanak üst yüzey çizgisi
T = 12 * B
ZEMIN = {
    'cayir': dict(ust=('#6cc044', '#a5e05c'), top=('#a86a3e', '#c98a54'), alt='#8a5230', tas='#d9b083', ot='#5cb83e'),
    'guz': dict(ust=('#d98a2e', '#f5c04e'), top=('#8f5a3c', '#b57a50'), alt='#74452c', tas='#d3a27a', ot='#e0942e'),
    'kar': dict(ust=('#e3eefc', '#ffffff'), top=('#7f8fc0', '#a3b4dc'), alt='#66749f', tas='#c5d3f0', ot='#bcd2f2'),
    'ay': dict(ust=('#aeb3cc', '#dfe2f0'), top=('#7d82a3', '#9da2c0'), alt='#63678a', tas='#b9bdd4', ot=None),
}


def zemin(t):
    R = ZEMIN[t]

    def f():
        rnd = random.Random(23)
        kutu('toprak', (0, 0.6, -4.2), (T + 12, 2.4, 7.6), malzeme('top' + t, R['top'][0], 0.9, r2=R['top'][1], aralik=(-6, -0.6), gurultu=0.10, gurultu_olcek=1.2), pah=0.1)
        for i in range(16):                                      # toprağın içindeki taşlar
            x, z, r = rnd.uniform(-T / 2, T / 2), rnd.uniform(-6.6, -1.7), rnd.uniform(0.22, 0.6)
            for xx in (x - T, x, x + T):
                if abs(xx) < T / 2 + 3:
                    kure('tas', (xx, -0.62, z), (r, 0.16, r * 0.72), malzeme('ts' + t, R['tas'], 0.85), C.KOK, seg=24, hal=12)
        n = 32
        D = [rnd.uniform(0.35, 1.05) for _ in range(n)]
        alt = [(-T / 2 - 4 + T * i / n, -0.42 - D[(i - 4) % n] * (1 if i % 2 else 0.35)) for i in range(int(n * (T + 8) / T) + 2)]
        cevre = [(-T / 2 - 4, 0.0)] + egri_2(alt) + [(alt[-1][0], 0.0)]
        levha('ortu', cevre[::-1], 3.0, malzeme('ust' + t, R['ust'][0], 0.8, r2=R['ust'][1], aralik=(-1.3, 0.0), sss=0.08), C.KOK, y=0.2, pah=0.16)
        if R['ot']:
            for i in range(26):
                x = rnd.uniform(-T / 2, T / 2)
                s = rnd.randrange(10 ** 6)
                for xx in (x - T, x, x + T):
                    if abs(xx) < T / 2 + 2:
                        ot(xx, -1.0, -0.05, malzeme('ot' + t, R['ot'], 0.7), 0.42, 4, random.Random(s))
        else:
            for x, r in ((-13, 1.5), (-3, 1.0), (7.5, 1.7), (14.5, 0.8)):
                kure('krater', (x, -1.32, -0.55), (r, 0.12, r * 0.24), malzeme('kr', '#8d92b2', 0.95), C.KOK, seg=36, hal=12)
        cekim(f'zemin_{t}', round(T * 10), 84, round(T * 5), 8, 4, 2)
    return f


def egri_2(P):
    """Damlalı kenar: komşu noktaları yumuşak geçişle birleştirir."""
    S_ = []
    for (x0, z0), (x1, z1) in zip(P, P[1:]):
        for k in range(6):
            u = k / 6
            q = (1 - math.cos(math.pi * u)) / 2
            S_.append((x0 + (x1 - x0) * u, z0 + (z1 - z0) * q))
    return S_ + [P[-1]]


# ---------------------------------------------------------------- Ay ufku ve Dünya
def ayufku():
    rnd = random.Random(5)
    G = 190.0
    for i in range(10):                                          # uzak sivri dağlar
        x = -G / 2 + G * (i + rnd.uniform(0.2, 0.8)) / 10
        b, r, D = rnd.uniform(13, 24), rnd.uniform(10, 15), rnd.uniform(0, 6)
        M_ = malzeme(f'ad{i}', '#4b5184', 0.95, r2='#8d93c2', aralik=(0, b))
        kure('dag', (x, 70 + 3 * (i % 3), -2), (r, r * 0.7, b), M_, C.KOK, sekil=lambda a, c, z, D=D: (a * (1 - 0.90 * max(0, z)) * (1 + 0.14 * math.cos(5 * math.atan2(c, a) + D) + 0.06 * math.cos(11 * math.atan2(c, a))), c * (1 - 0.90 * max(0, z)), z), seg=80, hal=50)
    for n, y, r, bas, r1, r2 in ((9, 42, 16, 0.50, '#666c9f', '#9298c4'), (9, 22, 15, 0.36, '#7d82ae', '#b0b5d4')):
        M_ = malzeme('as%d' % y, r1, 0.95, r2=r2, aralik=(0, r * bas * 0.8))
        for i in range(n):
            x = -G / 2 + G * (i + rnd.uniform(0.1, 0.9)) / n
            kure('tepe', (x, y + 0.3 * i, -4), (r * rnd.uniform(0.9, 1.3), r * 0.5, r * bas * rnd.uniform(0.8, 1.2)), M_, C.KOK, seg=72, hal=40)
    for i in range(7):                                           # kenarı kabarık kraterler
        x, r = -G / 2 + G * (i + rnd.uniform(0.25, 0.75)) / 7, rnd.uniform(3.2, 5.6)
        kure('kr', (x, 15 + i * 0.2, 0.0), (r, r * 0.6, r * 0.34), malzeme('akr', '#a4a9cb', 0.9, r2='#d9dcec', aralik=(0, 1.8)), C.KOK, sekil=lambda a, b, c: (a, b, c if a * a + b * b > 0.62 else c * 0.2 - 0.05), seg=80, hal=44)
    for i in range(16):
        x, r = -G / 2 + G * (i + rnd.uniform(0.2, 0.8)) / 16, rnd.uniform(0.5, 1.5)
        tas((x, 11.6, 0.1), (r, r * 0.8, r * 0.7), malzeme('ak', '#8f94b8', 0.9, r2='#ced1e6', aralik=(0, 1.6)), i)
    kutu('taban', (0, 13, -3.4), (G + 30, 2, 7.0), malzeme('atb', '#9297bb', 0.95), pah=0.3)
    cekim('ufuk_ay', 1600, 280, 800, 262, 1.25, 4)


def dunya():
    M_, Y_ = malzeme('deniz', '#3f8fe8', 0.35, kaplama=0.5, r2='#79c2ff', aralik=(-2, 2), isima=0.25), malzeme('kara', '#5fc25a', 0.7, r2='#9be07a', aralik=(-2, 2), isima=0.2)
    kure('d', (0, 0, 0), 2.6, M_, C.KOK, seg=72, hal=44)
    for x, z, r, rz in ((-0.9, 0.8, 0.95, 0.7), (0.9, 1.1, 0.7, 0.45), (0.3, -0.7, 1.0, 0.75), (-1.4, -0.9, 0.55, 0.5), (1.7, -0.2, 0.5, 0.7)):
        y = -math.sqrt(max(0.1, 2.6 ** 2 - x * x - z * z))
        for k in range(4):
            kure('kara', (x + 0.35 * r * math.cos(k * 1.9), y * 0.985, z + 0.35 * rz * math.sin(k * 2.3)), (r * 0.62, 0.14, rz * 0.62), Y_, C.KOK, rot=(-math.degrees(math.asin(z / 2.6)), 0, math.degrees(math.asin(x / 2.6))), seg=28, hal=14)
    for x, z, w in ((-0.7, 0.05, 1.0), (0.9, 0.45, 0.8), (0.1, -1.7, 0.9), (0.2, 1.75, 0.7)):
        y = -math.sqrt(max(0.1, 2.6 ** 2 - x * x - z * z)) * 1.02
        kaynastir('bul', [(x - w * 0.4, y, z, 0.24), (x, y, z + 0.07, 0.30), (x + w * 0.4, y, z, 0.22)], malzeme('dbul', '#ffffff', 0.8, isima=0.3), aralik=0.07, yumusat=4)
    cekim('dunya', 58, 58, 29, 29, 4, 4)


isler = [(f'kasa_{k}', kasa(k)) for k in (0, 1)] + [(f'dikme_{k}', dikme(k)) for k in (0, 1)] + [(f'kalas{w}_{k}', kalas(k, w)) for w in (2, 3) for k in (0, 1)]
isler += [(f'tas_{k}', tasblok('tas', 1, 1, k)) for k in (0, 1)] + [(f'tasdik_{k}', tasblok('tasdik', 1, 2, k)) for k in (0, 1)]
isler += [(f'aykasa_{k}', aykasa(k)) for k in (0, 1)] + [(f'aydikme_{k}', aydikme(k)) for k in (0, 1)] + [(f'aykalas{w}_{k}', aykalas(k, w)) for w in (2, 3) for k in (0, 1)]
isler += [('palamut', palamut(False)), ('palamut_mutlu', palamut(True)), ('yildiz', yildiz), ('sapan_arka', sapan(False)), ('sapan_on', sapan(True)), ('kese', kese)]
isler += [parca(f'kiymik_{i}', lambda i=i: kiymik(i)) for i in range(3)] + [parca(f'cakil_{i}', lambda i=i: cakil(i)) for i in range(2)] + [parca(f'aykirinti_{i}', lambda i=i: aykirinti(i)) for i in range(2)] + [parca('toz', toz)]
isler += zipler() + [(f'zemin_{t}', zemin(t)) for t in ZEMIN] + [('ufuk_ay', ayufku), ('dunya', dunya)]
calistir(isler)
