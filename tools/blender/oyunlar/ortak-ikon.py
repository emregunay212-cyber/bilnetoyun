"""Oyunların ortak 3B ikonları (emoji yerine): gösterge, düğme ve sonuç ekranı. Bkz. arac.py; paketle.py bunları tek tek <img> dosyası yapar."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

ALTIN = lambda: malzeme('ialtin', '#ffb515', 0.22, kaplama=0.8, r2='#ffdc55', aralik=(-1, 1), isima=0.12)
KIRMIZI = lambda: malzeme('ikirmizi', '#f2405a', 0.25, kaplama=0.7, r2='#ff7486', aralik=(-1, 1))
MAVI = lambda: malzeme('imavi', '#2f86e8', 0.25, kaplama=0.7, r2='#6cb6ff', aralik=(-1, 1))
YESIL = lambda: malzeme('iyesil', '#2fae52', 0.25, kaplama=0.7, r2='#78dc6c', aralik=(-1, 1))
BEYAZ = lambda: malzeme('ibeyaz', '#fffaf2', 0.35, kaplama=0.4)
KOYU = lambda: malzeme('ikoyu', '#3a4a66', 0.4, kaplama=0.4)
AHSAP = lambda: malzeme('iahsap', '#a5683a', 0.6)


def daire(r, n=56, x=0.0, z=0.0):
    return [(x + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def yildiz_p(r, ic=0.5, n=5):
    return [((r if i % 2 == 0 else r * ic) * math.cos(math.pi / 2 + math.pi * i / n), (r if i % 2 == 0 else r * ic) * math.sin(math.pi / 2 + math.pi * i / n)) for i in range(2 * n)]


def yildiz():
    levha('y', yildiz_p(1.15, 0.52), 0.62, ALTIN(), pah=0.20)


def jeton_():
    jeton(0.6, r=1.05)


def kalp():
    C.KOK.scale = (1, 1, 1)
    C.kalp()


def saat():
    levha('dis', daire(1.05), 0.62, KIRMIZI(), pah=0.16)
    levha('yuz', daire(0.80), 0.30, BEYAZ(), y=-0.24, pah=0.05)
    kutu('akrep', (0.0, -0.44, 0.24), (0.13, 0.10, 0.55), KOYU(), pah=0.05)
    kutu('yelkovan', (0.20, -0.46, 0.0), (0.46, 0.10, 0.13), KOYU(), pah=0.05)
    kure('orta', (0, -0.48, 0), 0.12, ALTIN(), C.KOK, seg=20, hal=12)
    for x in (-0.68, 0.68):
        kure('zil', (x, 0, 0.98), (0.34, 0.30, 0.26), ALTIN(), C.KOK, rot=(0, 34 if x > 0 else -34, 0), seg=28, hal=16)


def bayrak():
    boru('direk', [(-0.72, 0, -1.15), (-0.72, 0, 0), (-0.72, 0, 1.12)], (0.10, 0.10, 0.10), AHSAP(), C.KOK, n=10, seg=16)
    kure('top', (-0.72, 0, 1.2), 0.17, ALTIN(), C.KOK, seg=20, hal=12)
    A, B = BEYAZ(), KOYU()
    for i in range(4):
        for j in range(3):
            kutu('kare', (-0.42 + 0.42 * i, -0.02 - 0.10 * math.sin(i * 1.5), 0.86 - 0.42 * j), (0.42, 0.16, 0.42), A if (i + j) % 2 else B, pah=0.03, rot=(0, 0, 14 * math.cos(i * 1.5)))


def tik():
    levha('zemin', daire(1.08), 0.55, YESIL(), pah=0.18)
    boru('tik', [(-0.50, -0.36, 0.02), (-0.14, -0.38, -0.36), (0.52, -0.36, 0.44)], (0.17, 0.17, 0.17), BEYAZ(), C.KOK, n=3, seg=18)


def carpi():
    levha('zemin', daire(1.08), 0.55, KIRMIZI(), pah=0.18)
    for s in (-1, 1):
        boru('c', [(-0.42, -0.36, -0.42 * s), (0, -0.37, 0), (0.42, -0.36, 0.42 * s)], (0.17, 0.17, 0.17), BEYAZ(), C.KOK, n=3, seg=18)


def simsek():
    levha('s', [(0.28, 1.15), (-0.72, -0.16), (-0.08, -0.16), (-0.30, -1.15), (0.74, 0.30), (0.08, 0.30)], 0.55, ALTIN(), pah=0.06)


def ev():
    kutu('govde', (0, 0, -0.38), (1.45, 1.0, 1.15), malzeme('iduvar', '#fff0d0', 0.6), pah=0.12)
    levha('cati', [(-1.15, 0.10), (0, 1.08), (1.15, 0.10)], 1.25, KIRMIZI(), pah=0.12)
    levha('kapi', [(-0.26, -0.95), (0.26, -0.95), (0.26, -0.38)] + [(0.26 * math.cos(math.pi * i / 8), -0.38 + 0.26 * math.sin(math.pi * i / 8)) for i in range(9)] + [(-0.26, -0.38)], 0.2, MAVI(), y=-0.52, pah=0.04)
    kure('tokmak', (0.14, -0.66, -0.55), 0.06, ALTIN(), C.KOK, seg=12, hal=8)


def duraklat():
    for x in (-0.42, 0.42):
        kutu('d', (x, 0, 0), (0.52, 0.55, 1.75), BEYAZ(), pah=0.20)


def oynat():
    levha('o', [(-0.62, 0.95), (0.95, 0), (-0.62, -0.95)], 0.6, BEYAZ(), pah=0.20)


def tekrar_():
    n = 26
    N = [(0.78 * math.cos(math.radians(60 - 300 * i / n)), 0, 0.78 * math.sin(math.radians(60 - 300 * i / n))) for i in range(n + 1)]
    boru('halka', N[2:], [0.20] * (n - 1), BEYAZ(), C.KOK, n=50, seg=18)
    levha('ok', [(-0.05, 0.98), (0.72, 1.14), (0.62, 0.34)], 0.45, BEYAZ(), pah=0.12)


def kupa():
    A = ALTIN()
    kure('canak', (0, 0, 0.45), (0.80, 0.70, 0.95), A, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.14 * z), y * (1 + 0.14 * z), min(z, 0.55)), seg=56, hal=40)
    for x in (-1, 1):
        boru('kulp', [(0.68 * x, 0, 0.85), (1.16 * x, 0, 0.72), (1.05 * x, 0, 0.18), (0.55 * x, 0, -0.05)], (0.10, 0.11, 0.11, 0.09), A, C.KOK, n=20, seg=14)
    boru('sap', [(0, 0, -0.35), (0, 0, -0.70), (0, 0, -0.85)], (0.20, 0.15, 0.32), A, C.KOK, n=10, seg=24)
    kutu('kaide', (0, 0, -1.02), (1.20, 0.90, 0.36), AHSAP(), pah=0.10)
    d = bos('yd', C.KOK, (0, -0.70, 0.52))
    levha('y', yildiz_p(0.36, 0.5), 0.16, BEYAZ(), d, pah=0.05)


def kitap():
    kutu('kapak', (0, 0.10, 0), (1.55, 0.50, 1.95), MAVI(), pah=0.12)
    kutu('sayfa', (0.10, -0.02, 0), (1.44, 0.42, 1.76), BEYAZ(), pah=0.05)
    kutu('on', (0, -0.24, 0), (1.55, 0.12, 1.95), MAVI(), pah=0.05)
    kutu('serit', (-0.60, -0.31, 0), (0.18, 0.06, 1.95), ALTIN(), pah=0.02)
    levha('y', yildiz_p(0.40, 0.5), 0.14, ALTIN(), y=-0.34, pah=0.05, yer=(0.14, 0.18))


def damla():
    kure('d', (0, 0, -0.18), (0.82, 0.70, 0.95), malzeme('idamla', '#2f9be8', 0.10, kaplama=0.9, r2='#8fdcff', aralik=(-1, 1.2)), C.KOK, sekil=lambda x, y, z: (x * (1 - 0.92 * max(0, z) ** 1.3), y * (1 - 0.92 * max(0, z) ** 1.3), z * (1.32 if z > 0 else 0.92)), seg=64, hal=48)


def ampul():
    kure('cam', (0, 0, 0.32), (0.80, 0.80, 0.86), malzeme('icam', '#ffcf3a', 0.12, kaplama=0.9, r2='#fff0a0', aralik=(-0.8, 0.8), isima=0.35), C.KOK, sekil=lambda x, y, z: (x * (1 - 0.35 * max(0, -z) ** 2), y * (1 - 0.35 * max(0, -z) ** 2), z), seg=56, hal=40)
    for i in range(3):
        kure('duy', (0, 0, -0.58 - 0.17 * i), (0.42 - 0.04 * i, 0.42 - 0.04 * i, 0.13), malzeme('iduy', '#9fb0c6', 0.3, kaplama=0.6), C.KOK, seg=36, hal=16)
    kure('uc', (0, 0, -1.02), (0.20, 0.20, 0.12), KOYU(), C.KOK, seg=24, hal=12)


def kilit():
    kutu('govde', (0, 0, -0.38), (1.45, 0.70, 1.20), ALTIN(), pah=0.20)
    boru('kol', [(-0.46, 0, 0.15), (-0.46, 0, 0.62), (0, 0, 1.06), (0.46, 0, 0.62), (0.46, 0, 0.15)], [0.15] * 5, malzeme('iduy', '#9fb0c6', 0.3, kaplama=0.6), C.KOK, n=30, seg=16)
    kure('delik', (0, -0.36, -0.28), (0.17, 0.05, 0.17), KOYU(), C.KOK, seg=24, hal=12)
    kutu('delik2', (0, -0.37, -0.52), (0.14, 0.06, 0.40), KOYU(), pah=0.03)


def hedef():
    for r, m, k in ((1.08, KIRMIZI(), 0.0), (0.80, BEYAZ(), 0.06), (0.52, KIRMIZI(), 0.12), (0.24, BEYAZ(), 0.18)):
        levha('h', daire(r), 0.5, m, y=-k, pah=0.10 if r > 1 else 0.03)


ADLAR = dict(yildiz=yildiz, jeton=jeton_, saat=saat, bayrak=bayrak, tik=tik, carpi=carpi, simsek=simsek, ev=ev, duraklat=duraklat, oynat=oynat, tekrar=tekrar_, kupa=kupa, kitap=kitap, damla=damla, ampul=ampul, kilit=kilit, hedef=hedef)
calistir([(ad, lambda ad=ad, f=f: (f(), cekim(ad, 28, 28, 14, 14, 6, 8))) for ad, f in ADLAR.items()])
