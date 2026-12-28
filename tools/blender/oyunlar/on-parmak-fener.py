"""On Parmak'ın iki mini oyunu: Fener Gecesi (kâğıt fener sönük/yanık, gece bezi, ön tepe) ve Peynir Nöbeti (kurmalı oyuncak fare, kurma
anahtarı, peynir dilimi, tabaklı masa, mutfak bezi) + Zürafa ile Fil oyuncu pozları (bkz. arac.py; kuklalar on-parmak.py'den ödünç).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/on-parmak-fener.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Dayanaklar: fenerde kelime kartının ortası (kod yazıyı oraya koyar, feneri kelimeye göre enine uzatır); farede tekerleklerin yere değdiği
yer; anahtarda milin ucu (kod mil çevresinde döndürür: scaleX = cos); peynirde alt orta; masada üst yüzeyin ortası (tabaklar: MASA_TABAK);
kuklalarda ayak ucu; fon ve ön tepede sol üst. Resimlerde yazı yoktur, ateş yoktur: feneri Zürafa'nın yıldız değneği yakar.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

EY = odunc('emoji-yapici')                    # kece, yastik, yildiz, dikis
KB = odunc('kelime-balonu')                   # kumas_yuzey
P = odunc('on-parmak')                        # kukla, piksel
S, COS, PI2 = math.sin, math.cos, 2 * math.pi

ALTIN = lambda: malzeme('altin', '#d9932b', 0.32, kaplama=0.6, r2='#f7c558', aralik=(-1.2, 1.2))
IP = lambda: malzeme('ip', '#e8d9b8', 0.8)
DUGME = lambda: malzeme('dugme', '#1d1826', 0.10, kaplama=1.0)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.1)


def isikli(ad, r, r2, aralik, guc):
    """İçinden ışık gelen kâğıt."""
    return malzeme(ad, r, 0.9, r2=r2, aralik=aralik, isima=guc)


# ================================================================ Fener Gecesi
FENER = (('#a8574e', '#c8776a', '#ff7a52', '#ffb27a'),       # sönük alt, sönük üst, yanık alt, yanık üst
         ('#3f8286', '#5fa7a6', '#2fc6b4', '#8ff0d2'),
         ('#a37a35', '#c79c52', '#ffa92e', '#ffcf6a'))
F_RX, F_RZ, F_RY = 8.6, 3.95, 3.6


def fener(i, yanik):
    """Yassı kâğıt fener: yatay çemberli gövde, iki altın kapak, ip halka, kısa püskül; önde düz krem kelime kartı."""
    a, b, c, d = FENER[i]
    M = isikli(f'fk{i}', c, d, (-3.6, 3.6), 0.34) if yanik else malzeme(f'fs{i}', a, 0.9, r2=b, aralik=(-3.5, 3.5))
    n, hal = 96, 64
    v, f = [], []
    for k in range(hal + 1):
        t = math.pi * k / hal
        z = -COS(t)
        r = max(0.0, 1 - abs(z) ** 2.35) ** (1 / 2.35)
        kat = 1 + 0.022 * COS(PI2 * 5 * (z + 1))                       # çember çember kâğıt katları
        for j in range(n):
            q = PI2 * j / n
            v.append((F_RX * r * kat * COS(q), F_RY * r * kat * S(q), F_RZ * z))
    for k in range(hal):
        for j in range(n):
            f.append((k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))
    nesne('govde', v, f, M, C.KOK)
    tel = malzeme('tel_y' if yanik else 'tel', '#c25a2a' if yanik else '#6f4a44', 0.7)
    for z in (-0.62, 0.62):
        r = max(0.0, 1 - abs(z) ** 2.35) ** (1 / 2.35) * 1.02
        boru('cember', [(F_RX * r * COS(PI2 * k / 60), F_RY * r * S(PI2 * k / 60), F_RZ * z) for k in range(61)], [0.09] * 61, tel, C.KOK, n=120, seg=10)
    A = ALTIN()
    for z, h in ((F_RZ + 0.05, 0.62), (-F_RZ - 0.02, 0.5)):
        kutu('kapak', (0, 0, z), (5.0, 3.0, h), A, pah=0.24)
    boru('halka', [(0.62 * COS(PI2 * k / 24), 0, F_RZ + 0.72 + 0.55 * S(PI2 * k / 24)) for k in range(25)], [0.13] * 25, IP(), C.KOK, n=48, seg=10)
    PUS = malzeme('puskul', '#b23a4c', 0.8, r2='#d95a63', aralik=(-6, -4))
    kure('dugum', (0, -0.2, -F_RZ - 0.55), (0.42, 0.42, 0.36), A, C.KOK)
    for k in range(7):
        x = (k - 3) * 0.13
        boru('tel', [(x * 0.5, -0.2, -F_RZ - 0.7), (x * 1.1, -0.25, -F_RZ - 1.3), (x * 1.5, -0.2, -F_RZ - 1.85)], (0.11, 0.12, 0.10), PUS, C.KOK, n=8, seg=8)
    # kelime kartı: düz krem kâğıt, ince altın kenar
    kenar = malzeme('kartk', '#e0a23c', 0.5, isima=0.25 if yanik else 0.0)
    levha('kartk', yuvarlak(-6.35, 6.35, -2.27, 2.27, 0.85), 0.16, kenar, C.KOK, y=-F_RY - 0.22, pah=0.05)
    kart = malzeme('kart_y', '#fff1cc', 0.9, isima=0.16) if yanik else malzeme('kart', '#efe3cb', 0.9)
    levha('kart', yuvarlak(-6.1, 6.1, -2.03, 2.03, 0.68), 0.2, kart, C.KOK, y=-F_RY - 0.34, pah=0.04)
    geri = isik_ayari(0.72, 0.85, 0.9, 0.95) if yanik else isik_ayari(0.95, 1.0, 0.8, 1.0)
    cekim(f'fener_{i}' + ('_yanik' if yanik else ''), 190, 122, 95, 58, 2.2, 6)
    geri()


def bulut(x, z, s, mal, y=2.0):
    EY.yastik('bulut', [(x + s * a, z + s * b) for a, b in _bulut()], 0.35, mal, C.KOK, y=y, merkez=(x, z + 0.25 * s), et=0.12)


def _bulut():
    P = []
    for cx, cz, r, a0, a1 in ((2.1, 0.35, 0.75, -90, 60), (0.9, 1.0, 1.05, 10, 130), (-0.9, 0.8, 0.95, 60, 175), (-2.2, 0.3, 0.7, 110, 270)):
        P += [(cx + r * COS(math.radians(a0 + (a1 - a0) * k / 9)), cz + r * S(math.radians(a0 + (a1 - a0) * k / 9))) for k in range(10)]
    return P


def tepe(x0, x1, alt, fn, mal, y, kal=0.5):
    n = max(8, int((x1 - x0) / 0.6))
    ust = [(x0 + (x1 - x0) * k / n, fn(x0 + (x1 - x0) * k / n)) for k in range(n + 1)]
    return levha('tepe', [(x1, alt), (x0, alt)] + ust, kal, mal, C.KOK, y=y, pah=0.18)


def s_fener():
    """Gece bezi: iplere asılı keçe yıldızlar, sağda hilal, altta uyuyan köy. Ortası sade."""
    B = malzeme('gece', '#474f9e', 0.95, r2='#1f2456', aralik=(-29, -3))
    KB.kumas_yuzey('bez', 176, 34, lambda u, w: 0.34 * S(u * 150) * (0.45 + 0.55 * abs(2 * u - 1)) + 0.2 * S(u * 61 + 1), B, 520, 24)
    rnd = random.Random(11)
    BUL = ((-58, -12, 1.8), (-29, -6.5, 1.3), (22, -13.5, 1.4), (63, -14, 1.9))
    Y1, Y2 = EY.kece('ys1', '#8d92d8', 0.9), EY.kece('ys2', '#c9b36f', 0.9)
    for k in range(17):
        x = -76 + k * 9.5 + rnd.uniform(-2, 2)
        z = -rnd.uniform(4.5, 17.5)
        r = rnd.uniform(0.5, 0.95)
        if 41 < x < 53 or any(abs(x - bx) < 4.5 * bs and z > bz - 1.5 * bs for bx, bz, bs in BUL):
            continue
        EY.yastik('yil', [(x + a, z + b) for a, b in EY.yildiz(r)], 0.16, Y2 if k % 4 == 1 else Y1, C.KOK, y=-1.6, merkez=(x, z), et=0.1)
        boru('ip', [(x, -1.5, z + r), (x, -1.5, 2)], (0.035, 0.035), malzeme('ipk', '#6a70b8', 0.8), C.KOK, n=4, seg=6)
    # hilal
    cx, cz, R = 47, -8.6, 3.5
    P = [(cx + R * COS(math.radians(a)), cz + R * S(math.radians(a))) for a in range(-125, 126, 5)]
    P += [(cx - 1.55 + 2.85 * COS(math.radians(a)), cz + 2.85 * S(math.radians(a))) for a in range(100, -101, -5)]
    levha('ay', P, 0.6, EY.kece('ay', '#f0d58c', 0.9), C.KOK, y=-1.6, pah=0.22)
    BU = EY.kece('bulut', '#454d92', 0.92)
    for x, z, s in BUL:
        bulut(x, z, s, BU, -1.2)
    # köy: iki kat tepe, küçük evler, yanan pencereler
    T1, T2 = EY.kece('t1', '#38407f', 0.9), EY.kece('t2', '#2c3369', 0.9)
    f1 = lambda x: -24.2 + 1.5 * S(x * 0.085 + 0.6) + 0.7 * S(x * 0.21)
    f2 = lambda x: -26.6 + 1.0 * S(x * 0.11 + 2.2) + 0.5 * S(x * 0.27 + 1)
    tepe(-82, 82, -36, f1, T1, -2.0)
    EV = EY.kece('ev', '#4d5597', 0.92)
    CATI = EY.kece('cati', '#6d4a7d', 0.9)
    PEN = malzeme('pencere', '#ffcf6a', 0.6, isima=0.6)
    for x, g, h in ((-66, 3.2, 2.6), (-61.5, 2.6, 3.4), (-44, 3.0, 2.4), (-36.5, 2.6, 2.2), (-17, 2.8, 2.4), (-12.5, 2.4, 3.0), (15, 3.0, 2.5), (33, 2.6, 3.2), (37.5, 3.2, 2.5), (57, 2.8, 2.4), (68, 3.0, 3.0)):
        z = f1(x) - 1.3
        levha('ev', [(x - g / 2, z - 1), (x + g / 2, z - 1), (x + g / 2, z + h), (x - g / 2, z + h)], 0.5, EV, C.KOK, y=-2.7, pah=0.12)
        levha('cati', [(x - g / 2 - 0.45, z + h - 0.1), (x + g / 2 + 0.45, z + h - 0.1), (x, z + h + 1.5)], 0.6, CATI, C.KOK, y=-2.8, pah=0.14)
        levha('pen', yuvarlak(x - 0.42, x + 0.42, z + h - 1.75, z + h - 0.75, 0.2), 0.3, PEN, C.KOK, y=-3.1, pah=0.03)
    tepe(-82, 82, -36, f2, T2, -3.6)
    geri = isik_ayari(0.72, 0.8, 0.3, 0.9)
    cekim('s_fener', 1600, 320, 800, 0, 1.2, 0)
    geri()


def f_on():
    """Fenerlerin arkasından çıktığı ön dekor: keçe tepe + ahşap sahne kenarı."""
    K = EY.kece('on', '#2f6f5f', 0.86)
    fn = lambda x: -1.05 + 0.55 * S(x * 0.16 + 0.4) + 0.3 * S(x * 0.39 + 2)
    tepe(-82, 82, -9, fn, K, 0)
    rnd = random.Random(5)
    OT = EY.kece('ot', '#4a9676', 0.9)
    for k in range(30):
        x = -78 + k * 5.4 + rnd.uniform(-1.4, 1.4)
        for j in (-1, 0, 1):
            boru('ot', [(x + j * 0.2, -0.4, fn(x) - 0.5), (x + j * 0.42, -0.5, fn(x) + 0.25), (x + j * 0.7, -0.5, fn(x) + 0.75 - 0.2 * abs(j))], (0.12, 0.11, 0.05), OT, C.KOK, n=8, seg=8)
    ah = malzeme('ahsap', '#9a6438', 0.55, kaplama=0.15, gurultu=0.06, gurultu_olcek=0.8)
    ah2 = malzeme('ahsap2', '#7d4d2a', 0.6)
    kutu('sahne', (0, -4, -3.2), (170, 7, 1.6), ah, pah=0.12)
    kutu('alin', (0, -7.7, -4.6), (170, 0.6, 2.6), ah2, pah=0.1)
    geri = isik_ayari(0.85, 0.9, 0.5, 0.95)
    cekim('f_on', 1600, 60, 800, 16, 1.2, 14)
    geri()


# ================================================================ Peynir Nöbeti
FARE = (('#2f9c9a', '#5fcfc6', '#1f7f80'), ('#e56a4e', '#ff9b7a', '#c24f38'))       # gövde alt, üst, koyu (şerit, kol)


def fare(i, kare):
    """Kurmalı teneke fare: tekerlekli, 3/4 sağa bakar. kare: 0/1 yürüyüş, 'sevin' (kollar yukarı: peyniri de böyle taşır)."""
    a, b, k_ = FARE[i]
    G = malzeme(f'fg{i}', a, 0.28, kaplama=0.7, r2=b, aralik=(-1.9, 1.9))
    KOYU = malzeme(f'fk_{i}', k_, 0.35, kaplama=0.5)
    KREM = malzeme('fkrem', '#fff0d6', 0.45, kaplama=0.4)
    PEMBE = malzeme('fpembe', '#ffa9b4', 0.5, kaplama=0.3)
    sev = kare == 'sevin'
    g = bos('fare', C.KOK, (0, 0, 0), (0, 0, 40))
    e = bos('ust', g, (0, 0, 0), (0 if sev else (5 if kare == 0 else 2), 0, 0 if sev else (2.5 if kare == 0 else -2.5)))
    # taban ve tekerlekler (mil yerel x boyunca)
    kutu('taban', (0, 0.05, 0.92), (2.3, 2.7, 0.42), KOYU, g, pah=0.18)
    TK, GO = malzeme('teker', '#f6c445', 0.4, kaplama=0.5), malzeme('gobek', '#b5384a', 0.4, kaplama=0.4)
    don = 0 if kare == 0 else 60 if kare == 1 else 30
    for sx in (-1, 1):
        for y in (-0.95, 1.0):
            t = bos('t', g, (sx * 1.32, y, 0.62), (0, 0, 90))
            levha('tk', [(0.62 * COS(PI2 * j / 36), 0.62 * S(PI2 * j / 36)) for j in range(36)], 0.42, TK, t, pah=0.12)
            levha('gb', [(0.24 * COS(PI2 * j / 20), 0.24 * S(PI2 * j / 20)) for j in range(20)], 0.56, GO, t, pah=0.06)
            for j in range(3):
                q = math.radians(don + 120 * j)
                kure('civ', (0.42 * COS(q), 0, 0.42 * S(q)), (0.09, 0.27, 0.09), GO, t, seg=12, hal=8)
    # gövde: armut, krem göbek, teneke ek yeri
    kure('govde', (0, 0.1, 2.35), (1.62, 1.5, 1.6), G, e, sekil=lambda x, y, z: (x * (1 - 0.16 * max(0, z)), y * (1 - 0.16 * max(0, z)), z))
    kure('gobek', (0, -0.34, 2.18), (1.12, 1.16, 1.12), KREM, e)
    boru('ek', [(1.64 * COS(PI2 * j / 40), 0.1 + 1.52 * S(PI2 * j / 40), 1.62) for j in range(41)], [0.07] * 41, KOYU, e, n=80, seg=8)
    # kafa
    h = bos('kafa', e, (0, -0.35, 4.35), (6 if not sev else -6, 0, 0))
    kure('kafa', (0, 0, 0), (1.78, 1.6, 1.52), G, h)
    kure('burunluk', (0, -1.22, -0.34), (0.84, 0.62, 0.6), KREM, h)
    kure('burun', (0, -1.86, -0.12), (0.27, 0.2, 0.2), malzeme('fburun', '#e2566c', 0.25, kaplama=0.8), h, seg=20, hal=12)
    for s in (-1, 1):
        q = bos('kulak', h, (s * 1.38, 0.18, 1.22), (0, s * 24, s * 10))
        kure('k', (0, 0, 0), (1.16, 0.3, 1.16), G, q)
        kure('ki', (0, -0.2, 0), (0.8, 0.2, 0.8), PEMBE, q)
        if sev:
            boru('goz', [(s * 0.72 + 0.32 * COS(math.radians(200 - 22 * j)) * 1.0, -1.44 - 0.03, 0.18 + 0.32 * S(math.radians(200 - 22 * j))) for j in range(11)], [0.085] * 11, DUGME(), h, n=20, seg=10)
        else:
            kure('goz', (s * 0.70, -1.36, 0.24), (0.36, 0.2, 0.46), DUGME(), h, rot=(8, 0, s * 20), seg=24, hal=16)
            kure('isilti', (s * 0.70 + 0.12, -1.56, 0.42), (0.12, 0.06, 0.14), PARLAK(), h, seg=12, hal=8)
        kure('yanak', (s * 1.12, -1.12, -0.36), (0.34, 0.14, 0.24), PEMBE, h, rot=(0, 0, s * 38), seg=18, hal=10)
    if sev:
        kure('agiz', (0, -1.74, -0.58), (0.36, 0.14, 0.26), malzeme('fagiz', '#8a2f45', 0.6), h, rot=(-24, 0, 0), sekil=lambda x, y, z: (x, y, min(z, 0.25)), seg=24, hal=14)
    else:
        boru('agiz', [(-0.34, -1.72, -0.50), (0, -1.80, -0.68), (0.34, -1.72, -0.50)], (0.06, 0.07, 0.06), DUGME(), h, n=12, seg=8)
    # kollar
    for s in (-1, 1):
        if sev:
            N = [(s * 1.2, -0.1, 2.9), (s * 2.15, -0.35, 3.5), (s * 2.5, -0.5, 4.9)]
        else:
            o = (0.35 if kare == 0 else -0.35) * s
            N = [(s * 1.25, -0.25, 2.95), (s * 1.75, -0.85 - 0.3 * o, 2.45 + 0.5 * o), (s * 1.35, -1.55 - 0.2 * o, 2.5 + 0.9 * o)]
        boru('kol', N, (0.36, 0.33, 0.30), KOYU, e, n=16, seg=16)
        kure('el', N[-1], (0.42, 0.40, 0.40), KREM, e, seg=22, hal=14)
    # yaylı kuyruk
    P = [(0.34 * COS(t * 1.35), 1.6 + t * 0.21, 1.05 + 0.035 * t + 0.34 * S(t * 1.35)) for t in [j * 0.5 for j in range(22)]]
    boru('kuyruk', [(0, 1.2, 1.15)] + P, [0.14] * (len(P) + 1), PEMBE, e, n=110, seg=10)
    kure('uc', P[-1], 0.27, PEMBE, e, seg=18, hal=12)
    cekim(f'fare_{i}_{kare}', 84, 78, 42, 72, 2.4, 10)


def fare_anahtar():
    """Kurma anahtarı: kelebek kulplu, mili aşağıda (dayanak milin ucu)."""
    A = ALTIN()
    boru('mil', [(0, 0, -0.2), (0, 0, 1.7)], (0.24, 0.24), malzeme('mil', '#a8b0c2', 0.3, metal=0.5), C.KOK, n=6, seg=16)
    for s in (-1, 1):
        boru('kulp', [(s * (0.92 + 0.74 * COS(PI2 * k / 30)), 0, 2.4 + 0.62 * S(PI2 * k / 30)) for k in range(31)], [0.27] * 31, A, C.KOK, n=64, seg=14)
    kure('orta', (0, 0, 2.27), (0.42, 0.34, 0.5), A, C.KOK)
    cekim('fare_anahtar', 44, 40, 22, 36, 2.4, 4)


def dilim(yer=(0, 0, 0), eb=None, don=0):
    """Delikli peynir dilimi (üstten üçgen), 4,4 birim geniş."""
    M = malzeme('peynir', '#f5b52f', 0.5, sss=0.1, r2='#ffd75e', aralik=(-1.6, 1.4))
    KAB = malzeme('kabuk', '#e88f25', 0.5, kaplama=0.2)
    d = bos('dilim', eb or C.KOK, yer, (0, 0, don))
    # üstten bakışta üçgen: sivri uç önde solda, kabuk sağda arkada
    P = [(-2.35, -0.9), (1.75, -1.25), (2.05, 0.2), (1.7, 1.55)]
    o = levha('peynir', [(x, y) for x, y in P], 2.5, M, d, pah=0.2)
    o.rotation_euler = (0, 0, 0)
    o.location = (0, 0, 1.25)
    k = levha('kab', [(1.78, -1.32), (2.12, -1.28), (2.42, 0.2), (2.05, 1.65), (1.72, 1.6), (2.05, 0.2)], 2.54, KAB, d, pah=0.08)
    k.rotation_euler = (0, 0, 0)
    k.location = (0, 0, 1.25)
    KOYU = malzeme('delik', '#d98a1c', 0.7)
    for x, y, z, r in ((-0.95, -1.02, 1.55, 0.36), (0.35, -1.13, 0.85, 0.46), (0.95, -1.18, 1.95, 0.28), (-0.35, -1.07, 2.2, 0.2), (-1.5, -0.97, 0.7, 0.24)):
        kure('dl', (x, y + 0.02, z), (r, 0.10, r), KOYU, d, seg=24, hal=12)
    for x, y, r in ((0.6, 0.1, 0.42), (-0.6, -0.25, 0.26), (1.3, 0.75, 0.22)):
        kure('dl', (x, y, 2.49), (r, r * 0.9, 0.06), KOYU, d, seg=24, hal=12)
    return d


def peynir():
    dilim()
    cekim('peynir', 56, 40, 28, 34, 2.4, 14)


MASA_TABAK = ((-5.7, -1.1), (-2.9, 1.3), (0, -1.1), (2.9, 1.3), (5.7, -1.1))       # tabakların (x, y) yeri; koddaki YUVALAR bununla aynı


def masa():
    """Yuvarlak masa: bordo örtü, altın şerit, beş küçük beyaz tabak."""
    AH, AH2 = malzeme('masa', '#b87742', 0.5, kaplama=0.25), malzeme('masa2', '#8f5730', 0.55)
    n = 160
    v, f = [], []
    ORTU = malzeme('ortu', '#8f2036', 0.95, r2='#c04a5c', aralik=(-2.6, 0.1))
    for q, z in ((0.0, 0.0), (0.97, 0.0), (0.995, -0.06), (1.01, -0.22), (1.02, -0.8), (1.03, -1.6), (1.035, -2.3)):
        for j in range(n):
            t = PI2 * j / n
            dal = (1 + 0.022 * COS(20 * t) * min(1, -z / 1.2)) if z < 0 else 1
            v.append((8.6 * q * dal * COS(t), 3.9 * q * dal * S(t), z - (0.42 * abs(COS(10 * t)) if z < -2 else 0)))
    for k in range(6):
        for j in range(n):
            f.append((k * n + j, (k + 1) * n + j, (k + 1) * n + (j + 1) % n, k * n + (j + 1) % n))
    o = nesne('ortu', v, f, ORTU, C.KOK)
    BO = EY.kece('sacak', '#f2cf86', 0.9)
    boru('serit', [(8.6 * 1.045 * COS(PI2 * j / 80), 3.9 * 1.045 * S(PI2 * j / 80), -1.75) for j in range(81)], [0.17] * 81, BO, C.KOK, n=200, seg=8, yassi=1.0)
    boru('ayak', [(0, 0, -2), (0, 0, -4.4), (0, 0, -6.6), (0, 0, -7.6)], (1.15, 0.72, 0.8, 1.35), AH, C.KOK, n=24, seg=32)
    for t in (-62, 62, 180):
        x, y = S(math.radians(t)), -COS(math.radians(t))
        boru('kol', [(0, 0, -7.1), (x * 2.3, y * 1.5, -7.5), (x * 4.1, y * 2.6, -8.2)], (0.6, 0.5, 0.42), AH2, C.KOK, n=14, seg=18)
    TB, TK = malzeme('tabak', '#ffffff', 0.25, kaplama=0.6), malzeme('tabakk', '#7fb7d9', 0.3, kaplama=0.5)
    for x, y in MASA_TABAK:
        kure('tb', (x, y, 0.06), (2.0, 1.25, 0.16), TB, C.KOK)
        boru('tk', [(x + 1.72 * COS(PI2 * j / 40), y + 1.06 * S(PI2 * j / 40), 0.2) for j in range(41)], [0.07] * 41, TK, C.KOK, n=60, seg=8)
    cekim('masa', 192, 122, 96, 22, 2.2, 14)


def s_peynir():
    """Mutfak bezi: nane yeşili duvar, süpürgelik, açık kareli zemin; iki yanda raf ve kavanozlar. Ortası sade."""
    DU = malzeme('duvar', '#bfe0d6', 0.95, r2='#d6ece2', aralik=(-22, 0))
    KB.kumas_yuzey('duvar', 176, 24, lambda u, w: 0.16 * S(u * 120) * (0.4 + 0.6 * abs(2 * u - 1)), DU, 420, 16)
    # zemin: açık kareli keçe (z = -21.4'ten aşağı), kare boyu öne doğru büyür
    Z1, Z2 = malzeme('z1', '#f3dfc0', 0.95), malzeme('z2', '#ecd2ab', 0.95)
    sira = [(-21.2, -23.2, 5.0), (-23.2, -25.9, 6.0), (-25.9, -29.4, 7.2), (-29.4, -34.0, 8.6)]
    for r, (u, a, g) in enumerate(sira):
        u_g, a_g = 5.0 + (g - 5.0), g + 1.2
        m = int(82 / g) + 2
        for k in range(-m, m):
            P = [(k * u_g, u), ((k + 1) * u_g, u), ((k + 1) * a_g, a), (k * a_g, a)]
            levha('z', P, 0.3, (Z1, Z2)[(k + r) % 2], C.KOK, y=-1.0, pah=0.01)
    SU, AH = EY.kece('supur', '#fff6e4', 0.95), malzeme('raf', '#c58f5c', 0.7, kaplama=0.1)
    kutu('supur', (0, -1.4, -20.7), (176, 0.6, 1.5), SU, pah=0.2)
    # raflar ve kavanozlar (soluk renkler: arkada kalsın)
    REN = ['#e8a59a', '#a9c9e6', '#f0d28a', '#c3b1e0', '#a8d6a4']
    rnd = random.Random(4)
    for cx in (-60, -34, 34, 60):
        kutu('raf', (cx, -1.6, -13.4), (17, 2.2, 0.6), AH, pah=0.14)
        for s in (-1, 1):
            levha('dest', [(cx + s * 6.4 - 0.35, -13.6), (cx + s * 6.4 + 0.35, -13.6), (cx + s * 6.4 + 0.35, -15.2), (cx + s * 6.4 - 0.35, -15.2)], 0.6, AH, C.KOK, y=-1.4, pah=0.12)
        for k in range(5):
            x = cx - 6.4 + k * 3.2
            r, h = rnd.uniform(0.95, 1.25), rnd.uniform(1.8, 3.1)
            c = REN[rnd.randrange(5)]
            boru('kav', [(x, -1.8, -13.0), (x, -1.8, -13.0 + h * 0.5), (x, -1.8, -13.0 + h)], (r, r * 1.02, r * 0.86), malzeme('kv' + c, c, 0.5, kaplama=0.3), C.KOK, n=12, seg=28)
            kure('kpk', (x, -1.8, -13.0 + h + 0.35), (r * 0.82, r * 0.82, 0.42), SU, C.KOK)
    # üstte küçük bayraklar: tiyatro havası
    ipi = lambda x: -1.2 - 1.5 * (1 - ((x % 20) / 10 - 1) ** 2)
    boru('ip', [(x, -0.75, ipi(x)) for x in range(-84, 85, 2)], [0.08] * 85, malzeme('ipb', '#c9a27a', 0.8), C.KOK, n=340, seg=6)
    BAY = [EY.kece('b' + c, c, 0.93) for c in ('#e79a92', '#f4d58d', '#9cc7e6', '#b9dba0')]
    for k in range(48):
        x = -81 + k * 3.44
        z = ipi(x)
        levha('bay', [(x - 1.1, z), (x + 1.1, z), (x, z - 2.3)], 0.2, BAY[k % 4], C.KOK, y=-0.75, pah=0.05)
    geri = isik_ayari(0.72, 0.85, 0.3, 0.95)
    cekim('s_peynir', 1600, 320, 800, 0, 1.2, 0)
    geri()


# ================================================================ oyuncular (parmak kuklalarının kollu bacaklı hâli)
def kukla_isik():
    return isik_ayari(0.86, 0.95, 1.0, 1.0)


ZURAFA = {                                    # el yerleri kuklanın birimiyle; değnek hep sağ elde
    'dur': dict(poz=dict(kollar=((-3.2, -1.4, 3.1), (4.0, -2.2, 4.3))), yuz='dur', bas=(0, 0, -10), uc=(1.6, -0.3, 5.6)),
    'degnek': dict(poz=dict(kollar=((-3.3, -1.3, 3.2), (4.8, -1.8, 8.6)), egik=3), yuz='sevin', bas=(-6, 6, -14), uc=(3.2, -0.3, 6.0)),
    'sevin': dict(poz=dict(kollar=((-4.9, -1.2, 7.6), (4.9, -1.2, 7.8))), yuz='sevin', bas=(-4, 0, 0), uc=(2.0, -0.3, 6.2)),
    'sasir': dict(poz=dict(kollar=((-3.0, -3.4, 7.0), (4.2, -2.2, 3.6))), yuz='dur', bas=(-10, -10, -8), uc=(2.6, -0.3, 4.6)),
}


def zurafa(ad):
    """Elinde yıldız uçlu değnek tutan Zürafa. Dayanak ayak ucu; olcu.json 'uc' = yıldızın yeri (dayanaktan sağa, aşağı)."""
    D = ZURAFA[ad]
    k = P.kukla('zurafa', D['poz'], True, yuz=D['yuz'], bas=D['bas'], don=14, boy=15)
    ex, ey, ez = D['poz']['kollar'][1]
    ux, uy, uz = D['uc']
    e0, e1 = (ex - ux * 0.16, ey - 0.75, ez - uz * 0.16), (ex + ux, ey - 0.75 + uy, ez + uz)
    boru('degnek', [e0, tuple((a + b) / 2 for a, b in zip(e0, e1)), e1], (0.30, 0.27, 0.25), malzeme('dg', '#a9683a', 0.55, kaplama=0.3), k, n=16, seg=14)
    y = bos('yildiz', k, e1, (0, 12, -14))
    EY.yastik('yld', EY.yildiz(1.75), 0.75, malzeme('yld', '#ffc93c', 0.5, isima=0.42, r2='#ffe58a', aralik=(-1.6, 1.6)), y)
    geri = kukla_isik()
    cekim('zurafa_' + ad, 134, 166, 50, 158, 2.4, 10)
    geri()
    OLCU['zurafa_' + ad].update(uc=P.piksel(k, 'yildiz'))


FIL = {
    'dur': dict(poz=dict(kollar=((-3.7, -3.0, 4.2), (3.7, -3.0, 4.2))), yuz='dur', bas=(4, 0, 0)),
    'sevin': dict(poz=dict(kollar=((-5.0, -1.2, 7.4), (5.0, -1.2, 7.4))), yuz='sevin', bas=(-3, 5, 0)),
    'sasir': dict(poz=dict(kollar=((-4.7, -3.2, 6.6), (4.7, -3.2, 6.6))), yuz='dur', bas=(-8, -8, 0)),
}


def fil(ad):
    """Masanın arkasında duran Fil: alt yarısını masa örter. Dayanak ayak ucu."""
    D = FIL[ad]
    P.kukla('fil', D['poz'], True, yuz=D['yuz'], bas=D['bas'], boy=14)
    geri = kukla_isik()
    cekim('fil_' + ad, 152, 158, 76, 150, 2.4, 10)
    geri()


ISLER = [(f'fener_{i}' + ('_yanik' if y else ''), lambda i=i, y=y: fener(i, y)) for i in range(3) for y in (False, True)]
ISLER += [('s_fener', s_fener), ('f_on', f_on)]
ISLER += [(f'fare_{i}_{k}', lambda i=i, k=k: fare(i, k)) for i in (0, 1) for k in (0, 1, 'sevin')]
ISLER += [('fare_anahtar', fare_anahtar), ('peynir', peynir), ('masa', masa), ('s_peynir', s_peynir)]
ISLER += [('zurafa_' + k, lambda k=k: zurafa(k)) for k in ZURAFA] + [('fil_' + k, lambda k=k: fil(k)) for k in FIL]

calistir(ISLER)
