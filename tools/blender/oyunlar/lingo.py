"""Lingo — Büyüyen Tırtıl: dut dalında oturan tırtıl (baş, boğum, kuyruk), dut yaprağı, dut, dal, ağaç, uzak bahçe, koza, kelebek.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/lingo.py -- --cikis <klasör> [--parca bas_*,dal] [--ornek 14]
Boğumun önü düzdür, harfi oyun yazar. Baş ve boğumların dayanağı dala bastıkları noktadır. Yaprak ve dal üç dilimdir: ortaları kendini
yineler (yaprak 40, dal 160 çizim pikseli), oyun istediği kadar uzatır (games/lingo/js/sahne.js). Kanat tektir, öbürü aynalanır.
Kitaplıktan hazır: balon-labirenti/el, renk-eslestirme/kelebek_n, bilgi-kulesi/bulut_*. Yüz malzemeleri kelime-kurtarma'dan ödünç.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402,F401

S, COS, PI2, KOKU = math.sin, math.cos, 2 * math.pi, math.sqrt
KU, RT = odunc('kelime-kurtarma'), odunc('ritim-sorulari')
SIYAH, PARLAK, ALLIK, AGIZ, DIL = KU.SIYAH, KU.PARLAK, KU.ALLIK, KU.AGIZ, KU.DIL
KAT = 2.4

# gövde rengi: (alt, üst, ayak, süs)
RENK = {'yesil': ('#93c93a', '#cdee79', '#8b4aa3', '#5b9a2b'), 'kaplan': ('#f08a26', '#ffc163', '#7a4a2a', '#8a4316'), 'yunus': ('#4aa9e0', '#a5dcf8', '#2d5f96', '#2a6fb0')}


def ten(tur):
    a, u, _, _ = RENK[tur]
    return malzeme('ten_' + tur, a, 0.48, kaplama=0.28, sss=0.12, r2=u, aralik=(-4.4, 3.4))


def ayak(tur):
    return malzeme('ayak_' + tur, RENK[tur][2], 0.5, kaplama=0.3)


def yaprakm():
    return malzeme('dyap', '#3f9a3c', 0.55, kaplama=0.2, r2='#86cf57', aralik=(-0.5, 0.6))


# ================================================================ tırtıl
R = 4.4                                                  # boğum yarıçapı (birim): 88 çizim pikseli


def ayaklar(m, r, mal, x=0.36):
    for s in (-1, 1):
        kure('ayak', (m[0] + s * r * x, m[1] - r * 0.42, 0.62), (0.86, 0.80, 0.66), mal, C.KOK, seg=26, hal=16)


def desen(tur, m, r):
    """Kaplan çizgisi, yunus beneği: yalnız kenarda ve tepede, harfin yeri boş kalır."""
    M = malzeme('desen_' + tur, RENK[tur][3], 0.55)
    ust = lambda a, b, q=1.0: (m[0] + (r - q) * COS(b) * S(a), m[1] - (r - q) * 0.92 * COS(b) * COS(a), m[2] + (r - q) * S(b))
    if tur == 'kaplan':
        for a0, a1, b in ((-1.45, -0.82, 0.62), (0.82, 1.45, 0.62), (-1.5, -1.02, 0.02), (1.02, 1.5, 0.02), (-1.45, -0.86, -0.56), (0.86, 1.45, -0.56)):
            P = [ust(a0 + (a1 - a0) * k / 6, b, 0.42) for k in range(7)]
            boru('cizgi', P, (0.62, 0.62, 0.44) if a0 < 0 else (0.44, 0.62, 0.62), M, C.KOK, n=16, seg=14)
        boru('cizgi', [ust(-0.42, 1.10, 0.42), ust(0, 0.98, 0.42), ust(0.42, 1.10, 0.42)], (0.44, 0.60, 0.44), M, C.KOK, n=14, seg=14)
    elif tur == 'yunus':
        for a, b, k in ((-1.02, 0.62, 0.62), (1.05, 0.55, 0.52), (-1.20, -0.10, 0.50), (1.20, -0.20, 0.62), (-1.0, -0.66, 0.40), (0.1, 1.12, 0.55), (0.95, -0.74, 0.36)):
            kure('benek', ust(a, b, k * 1.25), (k * 1.55,) * 3, M, C.KOK, seg=28, hal=18)


def bogum(ad, tur='yesil', renk_=None, kucuk=1.0):
    def f():
        r = R * kucuk
        m = (0, 0, 0.45 + r)
        mal = malzeme('b_' + ad, renk_[0], 0.55, kaplama=0.12, sss=0.08, r2=renk_[1], aralik=(-4.4, 3.4)) if renk_ else ten(tur)
        kure('bogum', m, (r, r * 0.92, r), mal, C.KOK, seg=72, hal=46)
        ayaklar(m, r, malzeme('a_' + ad, renk_[2], 0.5) if renk_ else ayak(tur))
        if not renk_:
            desen(tur, m, r) if tur != 'yesil' else None
        cekim(ad, 104, 104, 52, 98, KAT, 8)
    return ad, f


def kuyruk(tur):
    ad = 'kuyruk_' + tur

    def f():
        mal = ten(tur)
        kure('k1', (0.6, 0.2, 2.6), (2.5, 2.3, 2.35), mal, C.KOK, seg=48, hal=30)
        kure('k2', (-2.2, 0.3, 2.1), (1.6, 1.5, 1.55), mal, C.KOK, seg=40, hal=26)
        boru('uc', [(-3.3, 0.3, 2.4), (-4.2, 0.3, 3.0), (-4.6, 0.3, 3.9)], (0.55, 0.42, 0.16), malzeme('uc_' + tur, RENK[tur][2], 0.5), C.KOK, n=14, seg=14)
        kure('ayak', (0.5, -1.4, 0.5), (0.72, 0.66, 0.55), ayak(tur), C.KOK, seg=22, hal=14)
        cekim(ad, 96, 64, 62, 58, KAT, 8)
    return ad, f


def yuz(m, r, ifade):
    """Baş yüzü. ifade: bekle kirp dusun sevin sasir ye cigne uyku hmm"""
    def on(px, pz, pay=0.0):
        return m[1] - (r[1] + pay) * KOKU(max(0.02, 1 - (px / r[0]) ** 2 - (pz / r[2]) ** 2))
    nk = lambda px, pz, pay=0.05: (m[0] + px, on(px, pz, pay), m[2] + pz)
    X, Z = 2.05, 0.35
    for s in (-1, 1):
        if ifade in ('sevin', 'cigne'):                  # gülen göz: ∩
            boru('goz', [nk(s * X + 1.0 * u, Z - 0.35 + 1.0 * (1 - u * u)) for u in [k / 4 - 1 for k in range(9)]], (0.18, 0.30, 0.34, 0.30, 0.18), SIYAH(), C.KOK, n=26, seg=12)
        elif ifade == 'kirp' or ifade == 'uyku':         # kapalı göz: ∪
            boru('goz', [nk(s * X + 0.95 * u, Z + 0.15 - 0.62 * (1 - u * u)) for u in [k / 4 - 1 for k in range(9)]], (0.16, 0.26, 0.28, 0.26, 0.16), SIYAH(), C.KOK, n=26, seg=12)
        else:
            by = 1.18 if ifade in ('sasir', 'ye') else 1.0
            bx, bz = {'dusun': (-0.34, 0.42), 'hmm': (-0.30, -0.30), 'ye': (-0.1, 0.36)}.get(ifade, (-0.16, 0.10))
            kure('ak', (m[0] + s * X, on(s * X, Z) + 0.16, m[2] + Z), (1.22 * by, 0.62, 1.46 * by), PARLAK(), C.KOK, seg=40, hal=26)
            kure('goz', (m[0] + s * X + bx, on(s * X + bx, Z + bz) - 0.22, m[2] + Z + bz), (0.80, 0.42, 0.98), SIYAH(), C.KOK, seg=34, hal=22)
            kure('p', (m[0] + s * X + bx - 0.24, on(s * X + bx, Z + bz) - 0.58, m[2] + Z + bz + 0.40), (0.30, 0.12, 0.33), PARLAK(), C.KOK, seg=18, hal=12)
            kure('p2', (m[0] + s * X + bx + 0.28, on(s * X + bx, Z + bz) - 0.56, m[2] + Z + bz - 0.38), (0.14, 0.09, 0.14), PARLAK(), C.KOK, seg=12, hal=8)
        if ifade in ('dusun', 'hmm', 'sasir'):           # kaş
            e = {'dusun': (0.42 if s > 0 else -0.05), 'hmm': (-0.30 if s > 0 else 0.10), 'sasir': 0.45}[ifade]
            boru('kas', [nk(s * X - 0.75, 2.45 + e * 0.5), nk(s * X, 2.75 + e * 0.8), nk(s * X + 0.75, 2.45 + e * 0.5)], (0.14, 0.22, 0.14), SIYAH(), C.KOK, n=14, seg=8)
        bz = 1.35 if ifade == 'cigne' else 1.0
        px, pz = s * 3.35, -1.15
        kure('allik', (m[0] + px, on(px, pz) + 0.12, m[2] + pz), (0.92 * bz, 0.34 * bz, 0.62 * bz), ALLIK(), C.KOK, rot=(0, 0, 32 * s), seg=26, hal=16)
    a = -1.75
    if ifade in ('sevin',):
        kure('agiz', (m[0], on(0, a) + 0.06, m[2] + a), (1.25, 0.42, 1.10), AGIZ(), C.KOK, sekil=lambda x, y, z: (x, y, min(z, 0.22)), seg=40, hal=26)
        kure('dil', (m[0], on(0, a - 0.55) - 0.22, m[2] + a - 0.62), (0.72, 0.30, 0.40), DIL(), C.KOK, seg=22, hal=14)
    elif ifade == 'ye':
        kure('agiz', (m[0], on(0, a - 0.1) + 0.10, m[2] + a - 0.05), (1.55, 0.50, 1.52), AGIZ(), C.KOK, seg=44, hal=28)
        kure('dil', (m[0], on(0, a - 0.9) - 0.20, m[2] + a - 0.92), (0.98, 0.34, 0.55), DIL(), C.KOK, seg=22, hal=14)
    elif ifade == 'sasir':
        kure('agiz', (m[0], on(0, a) + 0.04, m[2] + a - 0.05), (0.52, 0.30, 0.66), AGIZ(), C.KOK, seg=30, hal=20)
    elif ifade == 'uyku':
        kure('agiz', (m[0], on(0, a) + 0.05, m[2] + a), (0.66, 0.32, 0.52), AGIZ(), C.KOK, seg=30, hal=20)
    elif ifade == 'cigne' or ifade == 'hmm':
        boru('agiz', [nk(-0.95 + 0.38 * k, a + (0.16 if k % 2 else -0.12)) for k in range(6)], (0.13, 0.20, 0.13), SIYAH(), C.KOK, n=26, seg=10)
    else:
        w = 0.8 if ifade == 'dusun' else 1.05
        ka = 0.35 if ifade == 'dusun' else 0.0
        boru('agiz', [nk(ka + w * u, a + 0.10 - 0.42 * (1 - u * u)) for u in [k / 4 - 1 for k in range(9)]], (0.12, 0.21, 0.22, 0.21, 0.12), SIYAH(), C.KOK, n=26, seg=10)


def bas(tur, ifade, m=(0, 0, 6.2), taban=True, ad=None, kare=(150, 172, 75, 164)):
    ad = ad or f'bas_{ifade}' if tur == 'yesil' else f'bas_{tur}_{ifade}'

    def f():
        r = (5.9, 5.3, 5.55)
        mal = ten(tur)
        kure('bas', m, r, mal, C.KOK, seg=84, hal=54)
        yuz(m, r, ifade)
        kaldir = {'sevin': 0.7, 'sasir': 1.0, 'uyku': -1.0, 'hmm': -0.5}.get(ifade, 0.0)
        for s in (-1, 1):
            boru('anten', [(m[0] + s * 2.1, 0, m[2] + 4.7), (m[0] + s * 2.7, -0.2, m[2] + 6.8), (m[0] + s * (4.4 - 0.3 * kaldir), -0.4, m[2] + 7.9 + kaldir)], (0.36, 0.30, 0.26), mal, C.KOK, n=18, seg=12)
            kure('at', (m[0] + s * (4.5 - 0.3 * kaldir), -0.4, m[2] + 8.0 + kaldir), 0.80, ayak(tur), C.KOK, seg=26, hal=16)
        if tur == 'yesil':                               # tepesinde dut yaprağı
            for a, b in ((-28, 3.3), (34, 2.7)):
                y = bos('y', C.KOK, (m[0], -0.8, m[2] + 5.2), (0, -90 + a, 0))
                kure('yp', (b / 2, 0, 0), (b / 2, 0.30, b * 0.30), yaprakm(), y, sekil=lambda x, y_, z: (x, y_ - 0.5 * z * z, z * (1 - 0.40 * x)), seg=36, hal=22)
        elif tur == 'kaplan':
            for s in (-1, 1):
                kure('kulak', (m[0] + s * 4.2, 0.2, m[2] + 4.3), (1.6, 0.9, 1.6), mal, C.KOK, seg=34, hal=22)
                kure('kic', (m[0] + s * 4.2, -0.6, m[2] + 4.35), (0.95, 0.36, 0.95), malzeme('kic', '#fff0cf', 0.6), C.KOK, seg=26, hal=16)
            M = malzeme('desen_kaplan', RENK['kaplan'][3], 0.55)
            for x, u in ((0, 1.7), (-1.35, 1.2), (1.35, 1.2)):
                P = [(m[0] + x, m[1] - r[1] * KOKU(max(0.02, 1 - (x / r[0]) ** 2 - (z / r[2]) ** 2)) - 0.03, m[2] + z) for z in [3.0 + u * k / 4 for k in range(5)]]
                boru('cizgi', P, (0.10, 0.36, 0.20), M, C.KOK, n=14, seg=10)
        else:
            y = bos('y', C.KOK, (m[0], 0.3, m[2] + 5.0), (0, 0, 0))
            kure('yuzgec', (0.5, 0, 1.0), (1.5, 0.5, 2.1), malzeme('desen_yunus', RENK['yunus'][3], 0.55), y, rot=(0, 28, 0), sekil=lambda x, y_, z: (x * (1 - 0.55 * z) + 0.25 * z * z, y_, z), seg=36, hal=24)
            for x, z, k in ((-4.0, 2.6, 0.55), (4.1, 2.3, 0.45), (-3.0, 3.8, 0.38)):
                kure('benek', (m[0] + x, m[1] - r[1] * KOKU(max(0.02, 1 - (x / r[0]) ** 2 - (z / r[2]) ** 2)) + 0.1, m[2] + z), (k, 0.3, k), malzeme('desen_yunus', RENK['yunus'][3], 0.55), C.KOK, seg=20, hal=12)
        if taban:                                        # başın altındaki ön ayaklar
            for s in (-1, 1):
                kure('el', (m[0] + s * 1.7, -2.6, 0.75), (0.9, 0.85, 0.75), ayak(tur), C.KOK, seg=26, hal=16)
        cekim(ad, *kare, KAT, 8)
    return ad, f


# ================================================================ dut yaprağı: iki uç + 40 piksellik yinelenen orta (kare 400 x 72)
def yaprak(ad, alt, ust, damar):
    def f():
        T, L, H = 4.0, 19.0, 3.05                        # diş aralığı, yarı boy, yarı en
        M = malzeme('y_' + ad, alt, 0.62, kaplama=0.10, r2=ust, aralik=(-2.6, 2.8))
        n, hh = 380, 26
        v, fc = [], []
        for i in range(n + 1):
            x = -L + 2 * L * i / n
            sol, sag = max(0.0, (-9.0 - x) / (L - 9.0)), max(0.0, (x - 7.0) / (L - 7.0))
            yari = H * (KOKU(max(0.0, 1 - sol ** 2.2)) if sol else 1) * ((1 - sag ** 1.7) if sag else 1)
            d = ((x / (T / 2)) % 1.0)                     # testere: ucu sağa bakan diş
            yari *= 1 + 0.055 * (d - 0.5) * (1 - 0.6 * max(sol, sag))
            for j in range(hh + 1):
                u = -1 + 2 * j / hh
                y = -0.55 * (1 - u * u) - 0.30 * abs(u) ** 0.5 + 0.10 * COS(PI2 * (x / (T / 2) - abs(u) * 1.1)) * (1 - abs(u)) * abs(u)
                v.append((x, y, yari * u))
        for i in range(n):
            for j in range(hh):
                a, b = i * (hh + 1) + j, (i + 1) * (hh + 1) + j
                fc.append((a, b, b + 1, a + 1))
        nesne('yaprak', v, fc, M, C.KOK).modifiers.new('k', 'SOLIDIFY').thickness = 0.22
        D = malzeme('d_' + ad, damar, 0.6)
        boru('orta', [(-L - 1.6, 0.1, 0.9), (-L + 0.8, -0.62, 0.05), (0, -0.66, 0), (L - 2.2, -0.62, 0)], (0.34, 0.24, 0.17, 0.05), D, C.KOK, n=60, seg=10)
        for i in range(-9, 9):
            x = i * T / 2
            ic = 2.35 if -9 <= x <= 6 else 1.55
            for s in (-1, 1):
                boru('yan', [(x, -0.66, 0), (x + 0.75, -0.56, s * ic * 0.5), (x + 1.25, -0.40, s * ic)], (0.10, 0.08, 0.03), D, C.KOK, n=10, seg=8)
        cekim(ad, 420, 74, 210, 37, 2.0, 4)
    return ad, f


def dut(ad, a, u, sap='#6f9a3a'):
    def f():
        M = malzeme('m_' + ad, a, 0.30, kaplama=0.7, sss=0.15, r2=u, aralik=(-0.6, 0.9))
        rnd = random.Random(4)
        for k in range(6):
            z = -2.55 + 1.02 * k
            r = 2.05 * KOKU(max(0.05, 1 - ((z + 0.1) / 3.15) ** 2))
            n = max(3, round(r * 3.6))
            for i in range(n):
                t = PI2 * (i + 0.5 * (k % 2)) / n
                kure('tane', (r * COS(t), r * S(t), z + rnd.uniform(-0.08, 0.08)), 0.82, M, C.KOK, seg=22, hal=14)
        kure('uc', (0, 0, -3.0), 0.8, M, C.KOK, seg=22, hal=14)
        boru('sap', [(0, 0, 2.4), (0.1, 0, 3.7), (0.7, 0, 4.7)], (0.30, 0.24, 0.30), malzeme('sap_' + ad, sap, 0.7), C.KOK, n=12, seg=10)
        for x, b, q in ((0.1, 2.2, 200), (0.2, 1.9, -24)):
            y = bos('y', C.KOK, (x, -0.2, 3.3), (0, q, 0))
            kure('yp', (b / 2, 0, 0), (b / 2, 0.22, b * 0.28), yaprakm(), y, sekil=lambda p, q_, z: (p, q_ - 0.4 * z * z, z * (1 - 0.4 * p)), seg=30, hal=18)
        cekim(ad, 62, 98, 31, 52, 2.6, 8)
    return ad, f


# ================================================================ dal, ağaç, yaprak kümeleri
def kabuk():
    return malzeme('kabuk', '#8a5f3c', 0.85, r2='#bd8a5a', aralik=(-1.0, 1.1), gurultu=0.12, gurultu_olcek=0.7)


def yaprak_(yer, boy, rot, mal, y_=0.0):
    b = bos('y', C.KOK, yer, rot)
    kure('yp', (boy / 2, y_, 0), (boy / 2, 0.24, boy * 0.33), mal, b, sekil=lambda x, y, z: (x, y - 0.6 * z * z - 0.25 * x * x, z * (1 - 0.35 * x)), seg=36, hal=22)
    boru('damar', [(0.1, y_ - 0.18, 0), (boy * 0.5, y_ - 0.30, 0), (boy * 0.92, y_ - 0.42, 0)], (0.09, 0.07, 0.03), malzeme('damar', '#b9e08a', 0.6), b, n=12, seg=8)


def dal():
    """Üstü z = 0'da düz; 160 pikselde bir kendini yineler, kare 960 (iki ucu taşar)."""
    T = 16.0
    M = kabuk()
    kab = lambda t, a, L=96.0: 1 + 0.035 * COS(PI2 * 5 * (t * L) / T + 2 * a) + 0.03 * S(3 * a + PI2 * (t * L) / T)
    boru('dal', [(-48 + 4 * k, 0, -1.30 + 0.10 * COS(PI2 * k / 4)) for k in range(25)], (1.28,) * 25, M, C.KOK, n=384, seg=26, kabart=kab)
    rnd = random.Random(5)
    for i in range(-3, 4):
        x = i * T
        kure('budak', (x + 3.2, -1.05, -1.25), (0.62, 0.26, 0.48), malzeme('budak', '#74492b', 0.9), C.KOK, seg=22, hal=14)
        boru('surgun', [(x - 4.6, 0, -2.2), (x - 4.2, -0.2, -3.0), (x - 3.4, -0.2, -3.5)], (0.30, 0.22, 0.18), M, C.KOK, n=10, seg=10)
        yaprak_((x - 3.5, -0.3, -3.4), 3.6, (0, 50, 0), yaprakm())
        yaprak_((x - 3.9, -0.3, -3.1), 2.9, (0, 134, 0), yaprakm())
    del rnd
    cekim('dal', 640, 76, 320, 12, 1.8, 8)


def agac():
    """Soldaki gövde ve taç: ekranın sol kenarından girer. Dalın çıktığı yer (z = 0) dayanaktır."""
    M = malzeme('govde_kabuk', '#8a5f3c', 0.85, r2='#b98656', aralik=(-40, 36), gurultu=0.12, gurultu_olcek=0.5)
    boru('govde', [(-1.5, 0, -40), (-0.6, 0, -20), (0, 0, 0), (-0.8, 0, 22), (-0.2, 0, 40)], (6.6, 5.0, 4.6, 4.2, 3.6), M, C.KOK, n=120, seg=44, kabart=lambda t, a: 1 + 0.045 * COS(6 * a + 22 * t) + 0.03 * COS(11 * a - 13 * t))
    boru('kol', [(1.5, -0.4, -1.8), (6, -0.6, -1.35), (12, -0.4, -1.3)], (2.6, 1.6, 1.28), M, C.KOK, n=40, seg=26, kabart=lambda t, a: 1 + 0.03 * COS(5 * a + 30 * t))
    kure('kovuk', (0.4, -4.3, -14), (1.5, 0.5, 2.0), malzeme('kovuk', '#5a3820', 0.95), C.KOK, seg=30, hal=20)
    rnd = random.Random(12)
    Y1, Y2, Y3 = yaprakm(), malzeme('dyap2', '#4fae45', 0.55, kaplama=0.2, r2='#a4de6c', aralik=(-0.5, 0.6)), malzeme('dyap3', '#2f8337', 0.6, r2='#5fb84c', aralik=(-0.5, 0.6))
    kaynastir('tac', [(rnd.uniform(-9, 9), 3.0, 34 + rnd.uniform(-6, 9), rnd.uniform(3.6, 5.6)) for _ in range(16)], Y3, aralik=0.5, yumusat=4)
    for i in range(80):
        x, z = rnd.uniform(-13, 13), rnd.uniform(24, 44)
        if abs(x) > 12 - (24 - z) * -0.1 and z < 27:
            continue
        yaprak_((x, -1.5 - rnd.uniform(0, 3), z), rnd.uniform(3.2, 5.0), (rnd.uniform(-20, 20), rnd.uniform(20, 160), rnd.uniform(-14, 14)), (Y1, Y2, Y3)[i % 3])
    cekim('agac', 300, 860, 110, 440, 1.25, 6)


def kume():
    """Sağ üst köşeden sarkan yapraklı, dutlu ince dal."""
    M = kabuk()
    boru('ince', [(17, 0, 7), (9, 0, 4.2), (0, 0, 2.2), (-9, 0, -1.6), (-14, 0, -5)], (0.9, 0.72, 0.55, 0.38, 0.22), M, C.KOK, n=60, seg=16)
    rnd = random.Random(9)
    Y = [yaprakm(), malzeme('dyap2', '#4fae45', 0.55, kaplama=0.2, r2='#a4de6c', aralik=(-0.5, 0.6)), malzeme('dyap3', '#2f8337', 0.6, r2='#5fb84c', aralik=(-0.5, 0.6))]
    yol = egri([(17, 0, 7), (9, 0, 4.2), (0, 0, 2.2), (-9, 0, -1.6), (-14, 0, -5)], 24)
    for i, p in enumerate(yol):
        for s in (-1, 1):
            yaprak_((p.x, -0.3 - rnd.uniform(0, 1.4), p.z), rnd.uniform(3.4, 5.2), (rnd.uniform(-16, 16), (70 if s > 0 else -100) + rnd.uniform(-34, 34) + 60, rnd.uniform(-12, 12)), Y[(i + (s > 0)) % 3])
    D = malzeme('m_dut', '#4a1d66', 0.30, kaplama=0.7, sss=0.15, r2='#8a3fa8', aralik=(-0.6, 0.9))
    for x, z in ((-6, -4.4), (3.5, -2.6), (-11, -8.6), (10, 0.0)):
        for k in range(4):
            r = 0.98 * KOKU(max(0.05, 1 - ((k - 1.5) / 2.3) ** 2))
            for i in range(6):
                t = PI2 * (i + 0.5 * (k % 2)) / 6
                kure('tane', (x + r * COS(t), -2.6 + r * S(t), z - 0.62 * k), 0.50, D, C.KOK, seg=16, hal=10)
        boru('sap', [(x, -2.4, z + 0.4), (x + 0.1, -1.4, z + 2.2)], (0.13, 0.15), malzeme('sap', '#6f9a3a', 0.7), C.KOK, n=8, seg=8)
    cekim('kume', 340, 220, 170, 90, 1.7, 8)


def bahce():
    """Uzak bahçe: soluk tepeler, dut ağaçları, çit; altı çimen. Üst çizgi z = 0 ufuktur."""
    rnd = random.Random(21)
    t1, t2, t3 = malzeme('uz1', '#cfeadf', 0.95), malzeme('uz2', '#bfe6c0', 0.95), malzeme('uz3', '#b2dfa2', 0.95, r2='#cdeeb4', aralik=(-4, 5))
    for x, r, m, y, z in ((-62, 30, t1, 60, -12), (-20, 34, t1, 62, -16), (30, 32, t1, 60, -13), (72, 30, t1, 61, -12), (-44, 26, t2, 40, -14), (4, 30, t2, 42, -17), (52, 28, t2, 40, -15), (86, 24, t2, 41, -15), (-84, 24, t2, 41, -15)):
        kure('tepe', (x, y, z), (r, 10, r * 0.55), m, C.KOK, seg=80, hal=44)
    kure('cimen', (0, 10, -34), (150, 24, 31), t3, C.KOK, seg=120, hal=60)
    gv, y1, y2 = malzeme('uzgv', '#b8a084', 0.9), malzeme('uzy1', '#9fd29a', 0.9), malzeme('uzy2', '#b4dda0', 0.9)
    for i, x in enumerate((-78, -66, -50, -31, -12, 14, 33, 47, 63, 80)):
        C.agac(x + rnd.uniform(-2, 2), 14 - (i % 3), -4.5 - 0.0012 * x * x + rnd.uniform(-0.6, 0.6), rnd.uniform(3.4, 5.2), gv, (y1, y2)[i % 2], rnd)
    c = malzeme('cit', '#f4efdc', 0.8)
    for i in range(-31, 32):
        x = i * 2.8
        z = -9.6 - 0.0011 * x * x
        kutu('cit', (x, -8, z), (0.62, 0.4, 3.0), c, pah=0.2)
    for dz in (0.7, -0.6):
        boru('citk', [(x, -7.7, -9.6 - 0.0011 * x * x + dz) for x in range(-90, 91, 12)], (0.22,) * 16, c, C.KOK, n=60, seg=8)
    for i in range(70):
        x, z = rnd.uniform(-84, 84), rnd.uniform(-27, -13)
        kure('cicek', (x, -16, z), (0.42, 0.3, 0.42), malzeme(('ci1', 'ci2', 'ci3')[i % 3], ('#fff6da', '#e9c7ec', '#ffe39b')[i % 3], 0.7), C.KOK, seg=12, hal=8)
    cekim('bahce', 1680, 520, 840, 210, 1.0, 5)


# ================================================================ koza: üçü de aynı karede, aynı dalda
def koza_dal():
    M = kabuk()
    boru('kdal', [(-9.5, 0, 0.5), (-3, 0, 0.1), (3, 0, 0.0), (9.5, 0, 0.8)], (0.95, 0.85, 0.80, 0.6), M, C.KOK, n=40, seg=20)
    for x, b, a in ((-7.0, 4.6, -132), (-5.6, 3.8, 150), (6.2, 4.8, -40), (7.0, 4.0, 34)):
        yaprak_((x, -0.6, 0.3), b, (0, a, 0), yaprakm())
    boru('ip', [(0, -0.1, -0.4), (0, -0.1, -2.2)], (0.34, 0.5), malzeme('ipek', '#fbf3dc', 0.6), C.KOK, n=8, seg=12)


def ipek():
    return malzeme('koza_ip', '#d9bd86', 0.5, kaplama=0.3, sss=0.2, r2='#f8e8bf', aralik=(-7, 6))


KOZA = lambda x, y, z: ((x * (1 - 0.22 * z * z)) * (1 + 0.030 * COS(30 * z + 2.2 * x)), (y * (1 - 0.22 * z * z)) * (1 + 0.030 * COS(30 * z + 2.2 * x)), z)


def koza_bas(ifade, z, ol):
    """Kozadan bakan baş: bas() ile aynı yüz, küçültülmüş."""
    eski = C.KOK
    C.KOK = bos('kb', eski, (0, -0.6, z))
    r = (5.9, 5.3, 5.55)
    kure('bas', (0, 0, 0), r, ten('yesil'), C.KOK, seg=70, hal=44)
    yuz((0, 0, 0), r, ifade)
    for s in (-1, 1):
        boru('anten', [(s * 2.1, 0, 4.7), (s * 2.9, -0.2, 6.4), (s * 4.6, -0.4, 7.1)], (0.36, 0.30, 0.26), ten('yesil'), C.KOK, n=18, seg=12)
        kure('at', (s * 4.7, -0.4, 7.2), 0.80, ayak('yesil'), C.KOK, seg=26, hal=16)
    C.KOK.scale = (ol,) * 3
    C.KOK = eski


def koza(i):
    def f():
        koza_dal()
        m = (0, 0, -9.4)
        if i == 1:                                       # aşağı sarkan tırtıl, ilk ipek
            for k, (x, z, q) in enumerate(((0, -4.0, 2.4), (0.3, -7.2, 2.8), (0.2, -10.4, 3.0))):
                kure('b', (x, 0, z), (q, q * 0.92, q), ten('yesil'), C.KOK, seg=48, hal=30)
            koza_bas('sevin', -14.6, 0.66)
            for k in range(5):
                z = -3.4 - 1.35 * k
                boru('tel', [(3.0 * COS(t) * (0.86 + 0.05 * k), -2.9 * S(t) * (0.9 + 0.03 * k), z + 0.5 * S(2 * t + k)) for t in [PI2 * q / 14 for q in range(15)]], (0.20,) * 3, ipek(), C.KOK, n=60, seg=8)
        elif i == 2:                                     # yarısı örülü, yüz açıkta
            koza_bas('kirp', -8.4, 0.62)
            kure('koza', m, (4.5, 4.2, 7.2), ipek(), C.KOK, sekil=lambda x, y, z: KOZA(x, y, min(z, -0.10 + 0.05 * COS(9 * x))), seg=80, hal=120)
            for k in range(4):
                z = -5.0 + 0.9 * k
                boru('tel', [(4.0 * COS(t) * (0.80 - 0.10 * k), -3.7 * S(t) * (0.9 - 0.1 * k), z + 0.4 * S(2 * t + k)) for t in [PI2 * q / 14 for q in range(15)]], (0.20,) * 3, ipek(), C.KOK, n=60, seg=8)
        else:                                            # tam koza (uyuyan yüz)
            kure('koza', m, (4.5, 4.2, 7.2), ipek(), C.KOK, sekil=KOZA, seg=90, hal=130)
            for x in (-1.5, 1.5):
                boru('uyku', [(x - 0.75, -4.12, -8.2), (x, -4.28, -8.65), (x + 0.75, -4.12, -8.2)], (0.13, 0.20, 0.13), SIYAH(), C.KOK, n=16, seg=8)
                kure('allik', (x * 1.75, -3.72, -9.7), (0.62, 0.28, 0.40), ALLIK(), C.KOK, seg=20, hal=12)
            boru('gulus', [(-0.5, -4.35, -9.8), (0, -4.40, -10.05), (0.5, -4.35, -9.8)], (0.09, 0.15, 0.09), SIYAH(), C.KOK, n=12, seg=8)
        cekim(f'koza_{i}', 230, 230, 115, 40, 2.0, 6)
    return f'koza_{i}', f


def koza_acik():
    """Üstü açılmış koza, içinden bakan kelebek başı, kıvrık kanat uçları."""
    koza_dal()
    m = (0, 0, -9.4)
    kaplama = malzeme('kanat', '#6d2f8c', 0.5, kaplama=0.2, r2='#a765c4', aralik=(-6, 5))
    for s in (-1, 1):
        kure('kn', (s * 3.2, 0.6, -4.6), (2.0, 0.7, 3.6), kaplama, C.KOK, rot=(0, s * 24, 0), seg=44, hal=28)
    koza_bas('sevin', -5.6, 0.60)
    kure('koza', m, (4.5, 4.2, 7.2), ipek(), C.KOK, sekil=lambda x, y, z: KOZA(x, y, min(z, 0.14 + 0.09 * COS(11 * x) * (1 if y < 0 else 0.4))), seg=80, hal=120)
    cekim('koza_acik', 230, 230, 115, 40, 2.0, 6)


def kelebek():
    """Kelebeğin gövdesi ve başı; dayanak gövdenin ortası."""
    for k, (z, q) in enumerate(((1.0, 1.9), (-1.6, 1.75), (-4.0, 1.5), (-6.1, 1.15))):
        kure('g', (0, 0, z), (q, q * 0.9, q), ten('yesil'), C.KOK, seg=40, hal=26)
    koza_bas('sevin', 5.6, 0.72)
    for a, b in ((-28, 2.6), (34, 2.1)):
        y = bos('y', C.KOK, (0, -1.0, 9.2), (0, -90 + a, 0))
        kure('yp', (b / 2, 0, 0), (b / 2, 0.26, b * 0.30), yaprakm(), y, sekil=lambda x, y_, z: (x, y_ - 0.5 * z * z, z * (1 - 0.40 * x)), seg=36, hal=22)
    cekim('kelebek', 130, 216, 65, 126, 2.2, 6)


def kanat():
    """Sağ kanat (soldaki aynalanır); benekleri oyun boyar. Dayanak gövdeye değdiği yer."""
    M1, M2, M3 = malzeme('kanat', '#6d2f8c', 0.5, kaplama=0.2, r2='#a765c4', aralik=(-6, 5)), malzeme('kanat2', '#8a45a8', 0.5, kaplama=0.2, r2='#c58ae0', aralik=(-5, 4)), malzeme('kkenar', '#4a1d66', 0.6)
    kure('ustk', (6.6, 0.25, 5.4), (7.5, 0.6, 5.9), M3, C.KOK, rot=(0, -36, 0), sekil=lambda x, y, z: (x, y, z * (0.80 + 0.32 * x)), seg=72, hal=46)
    kure('ust', (6.5, 0, 5.3), (6.8, 0.75, 5.2), M1, C.KOK, rot=(0, -36, 0), sekil=lambda x, y, z: (x, y, z * (0.80 + 0.32 * x)), seg=72, hal=46)
    kure('altk', (5.0, 0.35, -4.6), (5.4, 0.55, 4.6), M3, C.KOK, rot=(0, 38, 0), sekil=lambda x, y, z: (x, y, z * (0.86 + 0.20 * x)), seg=64, hal=40)
    kure('alt', (4.9, 0.1, -4.5), (4.8, 0.70, 4.0), M2, C.KOK, rot=(0, 38, 0), sekil=lambda x, y, z: (x, y, z * (0.86 + 0.20 * x)), seg=64, hal=40)
    cekim('kanat', 160, 220, 8, 120, 2.0, 6)


MOR, KREM, SOLUK, ACIK = ('#6a2f86', '#8a48a8', '#4a1d66'), ('#efb651', '#ffdc92', '#a87a2c'), ('#a9b59c', '#cfd8c3', '#8d9882'), ('#b9dc66', '#e8f7b4', '#8b4aa3')
IFADE = ('bekle', 'kirp', 'dusun', 'sevin', 'sasir', 'ye', 'cigne', 'uyku', 'hmm')
isler = [bogum('bogum_yesil'), bogum('bogum_kaplan', 'kaplan'), bogum('bogum_yunus', 'yunus'), bogum('bogum_mor', renk_=MOR), bogum('bogum_krem', renk_=KREM), bogum('bogum_soluk', renk_=SOLUK, kucuk=0.93), bogum('bogum_acik', renk_=ACIK)]
isler += [kuyruk(t) for t in RENK] + [bas('yesil', i) for i in IFADE] + [bas(t, i) for t in ('kaplan', 'yunus') for i in ('bekle', 'sevin')]
isler += [yaprak('yaprak_taze', '#3f9a3c', '#8fd45c', '#a9de7c'), yaprak('yaprak_yazi', '#a9d47a', '#e4f6bd', '#c4e597')]
isler += [dut('dut', '#4a1d66', '#8a3fa8'), dut('dut_ham', '#b9cf6e', '#ecf3b8')]
isler += [('dal', dal), ('agac', agac), ('kume', kume), ('bahce', bahce), koza(1), koza(2), koza(3), ('koza_acik', koza_acik), ('kelebek', kelebek), ('kanat', kanat)]
if __name__ == '__main__':
    calistir(isler)
