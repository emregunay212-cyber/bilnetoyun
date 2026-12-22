"""Ana sayfadaki Zıp (çocuk ne oynamak istediğini anlatır, Zıp uyan oyunları bulur): bekler, el sallar, dinler, sevinir, bilemez.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/ana-sayfa.py -- --cikis <klasör> [--parca selam_0,dinle_*]
Bütün kareler aynı çerçevededir (dayanak: ayakların ortası); js/zip.js kareleri aynı noktaya çizer.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

BOY = (62, 66)
AYAK = (35, 62)
KB = (1.0, 1.0, 0.92)
AYAKLAR = dict(ayak_l=(0.16, 0.0, 0), ayak_r=(0.02, 0.0, 0))


def kare(ad, p, donuk=-58, kuyruk=0.0):
    def f():
        sincap('zip', K.poz(**{**AYAKLAR, **p}), donuk, kuyruk, KB)
        cekim(ad, *BOY, *AYAK, 7, 8)
    return ad, f


def isler():
    L = []
    for i in range(12):                               # bekler: nefes, kuyruk salınımı, bir göz kırpma
        a = 2 * math.pi * i / 12
        s = math.sin(a)
        L.append(kare(f'dur_{i}', dict(ezil=1 + 0.020 * s, bas_yer=(0, 0.04 * math.sin(a - 0.5)), bas=(2 * math.sin(a - 0.4), 1.5 + 1.5 * s, 0),
                                       el_l=(0.62, 1.02, 1.22 + 0.04 * s), el_r=(0.62, 1.02, 1.22 + 0.04 * s), kuyruk=0.55 * s, kulak=3 * math.sin(a + 0.6),
                                       atki=a, atki_kalk=0.1, agiz='acik', goz='kirp' if i == 8 else 'acik'), kuyruk=5 * s))
    for i in range(10):                               # el sallar (sağdaki el: konuşma balonuna yakın)
        a = 2 * math.pi * i / 10
        s = math.sin(2 * a)
        L.append(kare(f'selam_{i}', dict(ezil=1.01 + 0.012 * math.sin(2 * a), bas=(-5 + 2 * s, 4, 0), el_r=(0.30, 1.72 + 0.34 * s, 3.30 - 0.10 * abs(s)), el_l=(0.66, 1.00, 1.18),
                                         kuyruk=0.6 * math.sin(a), kulak=-6 + 4 * s, atki=a, atki_kalk=0.15, agiz='acik', goz='mutlu' if 3 <= i <= 6 else 'acik'), kuyruk=6 * math.sin(a)))
    for i in range(8):                                # dinler: el çenede, baş yana eğik, gözler yukarıda
        a = 2 * math.pi * i / 8
        s = math.sin(a)
        L.append(kare(f'dinle_{i}', dict(ezil=1 + 0.014 * s, bas=(9 + 1.5 * s, 7 + 1.5 * s, 0), el_r=(1.42, 0.36, 2.46 + 0.03 * s), el_l=(1.02, -0.10, 1.40),
                                         kuyruk=0.4 * s, kulak=-10 + 3 * s, atki=a, atki_kalk=0.1, goz='kirp' if i == 5 else 'acik'), kuyruk=4 * s))
    for i in range(8):                                # buldu: çömelir, zıplar, kollar havada
        a = 2 * math.pi * i / 8
        h = max(0.0, math.sin(a))
        L.append(kare(f'buldu_{i}', dict(kalca=0.75 * h - 0.10 * (h == 0), ezil=1.0 + 0.09 * math.sin(a), bas=(6 * math.cos(a), 6 * h, 0), ayak_l=(0.20, 0.62 * h, -16 * h), ayak_r=(-0.05, 0.62 * h, -16 * h),
                                         el_l=(0.20, 1.62, 2.5 + 0.8 * h), el_r=(0.20, 1.62, 2.5 + 0.8 * h), kuyruk=0.7 * math.sin(a + 1), kulak=-14 * h, atki=a, atki_kalk=0.4 + 0.8 * h, goz='mutlu', agiz='acik'), kuyruk=6 * math.cos(a)))
    for i in range(6):                                # bilemedi: omuz silker, iki el yanda açık
        a = 2 * math.pi * i / 6
        s = math.sin(a)
        L.append(kare(f'bilemedi_{i}', dict(ezil=0.98 + 0.015 * s, bas=(-9 + 1.5 * s, 2, 0), el_l=(0.62, 1.62, 1.95 + 0.10 * s), el_r=(0.62, 1.62, 1.95 + 0.10 * s), kuyruk=-0.3 + 0.2 * s, kuyruk_yat=0.25,
                                            kulak=22 + 3 * s, atki=a, atki_kalk=0.1, goz='kirp' if i == 4 else 'acik'), kuyruk=3 * s))
    return L


calistir(isler())
