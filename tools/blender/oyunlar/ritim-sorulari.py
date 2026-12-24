"""Ritim Soruları çizimleri: davul konseri. Bando ceketli Zıp ile Top, dört davul, ksilofon, perde, sahne, dekor, loca.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/ritim-sorulari.py -- --cikis <klasör> [--parca zip_*,davul_*] [--ornek 14]
Kamera karşıdan, 8° yukarıdan. Davulun dayanak noktası derisinin ortasıdır: sayı oraya yazılır. Dört derinin boyu ve rengi aynıdır.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

EG = 8
S, COS, PI2 = math.sin, math.cos, 2 * math.pi

CEVIZ = lambda: malzeme('ceviz', '#6b4630', 0.5, kaplama=0.35, gurultu=0.08, gurultu_olcek=0.6)
CEVIZ2 = lambda: malzeme('ceviz2', '#8a5c3c', 0.5, kaplama=0.3, gurultu=0.08, gurultu_olcek=0.6)
AHSAP = lambda: malzeme('ahsap', '#d9a566', 0.5, kaplama=0.3)
ALTIN = lambda: malzeme('altin', '#ffb92e', 0.22, kaplama=0.8, r2='#ffe07a', aralik=(-1, 1), isima=0.08)
KREM = lambda: malzeme('krem', '#fff4de', 0.6, sss=0.06)
KECE = lambda: malzeme('kece', '#fff1d6', 0.9, sss=0.1)
DERI = lambda: malzeme('deri', '#dacbac', 0.75)
MERCAN = lambda: malzeme('mercan', '#e4572e', 0.5, sss=0.05, kaplama=0.15)
MERCAN2 = lambda: malzeme('mercan2', '#b93c1b', 0.5)
PETROL = lambda: malzeme('petrol', '#1f5c63', 0.75, sss=0.03)
CELIK = lambda: malzeme('celik', '#dfe6e8', 0.25, kaplama=0.6, metal=0.35)
RENK = ('#e4572e', '#f2b01e', '#3f7fd0', '#4fa86a')
RENKA = ('#f5825b', '#ffd05a', '#74a9ea', '#7fce93')          # açığı


def donel(ad, profil, mal, n=96, eb=None, yer=(0, 0, 0), kabart=None):
    """(yarıçap, z) kesitini düşey eksende döndürür."""
    v = [(r * COS(PI2 * j / n) * (kabart(PI2 * j / n, z) if kabart else 1), r * S(PI2 * j / n) * (kabart(PI2 * j / n, z) if kabart else 1), z) for r, z in profil for j in range(n)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(profil) - 1) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(profil) - 1) * n, len(profil) * n))]
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    return o


def halka(r, z, kalin, mal, eb=None, seg=12, n=64):
    return boru('halka', [(r * COS(PI2 * i / n), r * S(PI2 * i / n), z) for i in range(n + 1)], [kalin] * (n + 1), mal, eb or C.KOK, n=n * 2, seg=seg)


def daire(r, n=48):
    return [(r * COS(PI2 * i / n), r * S(PI2 * i / n)) for i in range(n)]


# ================================================================ bando takımı: Zıp ve Top
def govde_r(a, z):
    """Sincap gövdesinin (armut + karın) z yüksekliğinde, a yönündeki dış yarıçapı (karakter.py ölçüleri)."""
    en = 0.05
    for cx, cz, rx, ry, rz in ((0, 1.36, 0.98, 0.90, 1.10), (0.235, 1.27, 0.84, 0.70, 0.90)):
        q = (z - cz) / rz
        if abs(q) >= 1:
            continue
        k = 1 - 0.16 * q
        A_, B_, C_ = (COS(a) / (rx * k)) ** 2 + (S(a) / (ry * k)) ** 2, -2 * cx * COS(a) / (rx * k) ** 2, (cx / (rx * k)) ** 2 - (1 - q * q)
        D = B_ * B_ - 4 * A_ * C_
        if D > 0:
            en = max(en, (-B_ + math.sqrt(D)) / (2 * A_))
    return en


def ceket(gov, A_, ANA, SUS, DUGME, poz):
    """Gövdeyi saran bando ceketi: iki sıra düğme, sırma kordonlar, omuzluk, yenler."""
    def yuz(a, z, dis=0.0):
        r = govde_r(a, max(z, 0.78)) + 0.09 + dis + (0.55 * (0.78 - z) if z < 0.78 else 0)
        return (r * COS(a), r * S(a), z)
    m, n = 26, 72
    v = [yuz(PI2 * j / n, 2.24 - (2.24 - 0.46) * i / m) for i in range(m + 1) for j in range(n)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m) for j in range(n)]
    o = nesne('ceket', v, f, ANA, gov)
    o.modifiers.new('k', 'SOLIDIFY').thickness = 0.07
    boru('etek', [yuz(PI2 * j / 48, 0.47, 0.02) for j in range(49)], [0.065] * 49, SUS, gov, n=110, seg=10)
    for z in (1.72, 1.36, 1.00):                                  # sırma kordon + iki düğme
        boru('kordon', [yuz(0.44 * u, z - 0.05 * (1 - u * u), 0.05) for u in [q / 6 - 1 for q in range(13)]], [0.050] * 13, SUS, gov, n=40, seg=8)
        for y in (-1, 1):
            kure('dugme', yuz(0.44 * y, z, 0.08), 0.115, DUGME, gov, seg=20, hal=12)
    for ad, y in (('l', -1), ('r', 1)):
        el = Vector((poz['el_' + ad][0], poz['el_' + ad][1] * y, poz['el_' + ad][2]))
        A_['kol_' + ad].data.materials[0] = ANA
        A_['kol_' + ad].scale = (1.0, 1.0, 1.0)
        omuz = Vector((0.05, 0.70 * y, 1.92))
        dirsek = (omuz + el) / 2 + Vector((-0.14, 0.14 * y, -0.12))
        p = dirsek.lerp(el, 0.66)
        kure('manset', p, (0.27, 0.27, 0.27), SUS, gov, seg=28, hal=18)
        om = bos('om', gov, (0.05, 0.92 * y, 1.98), (-30 * y, 0, 0))
        kure('omuzluk', (0, 0, 0.04), (0.33, 0.34, 0.12), SUS, om, seg=32, hal=20)
        for i in range(12):
            a = PI2 * i / 12
            kure('sacak', (0.29 * COS(a), 0.30 * S(a), -0.07), (0.075, 0.075, 0.13), SUS, om, seg=12, hal=8)


def kep(bas):
    """Küçük, eğik bando kepi: mercan gövde, altın şerit, koyu siperlik, krem tüy."""
    b = bos('kep', bas, (0.16, -0.04, 1.93), (9, 9, 0))
    donel('kepg', [(0.60, 0.0), (0.63, 0.08), (0.65, 0.50), (0.74, 0.74), (0.72, 0.82), (0.60, 0.86), (0.2, 0.88)], MERCAN(), eb=b)
    halka(0.655, 0.10, 0.085, ALTIN(), b)
    halka(0.735, 0.76, 0.055, ALTIN(), b)
    kure('siper', (0.48, 0, 0.06), (0.86, 0.72, 0.085), malzeme('siper', '#4a2f22', 0.25, kaplama=0.7), b, sekil=lambda x, y, z: (x, y, z - 1.3 * max(0, x) ** 2), seg=48, hal=24)
    kure('rozet', (0.70, 0, 0.46), (0.07, 0.19, 0.19), ALTIN(), b, rot=(0, -8, 0), seg=24, hal=16)
    boru('tuy', [(0.62, 0, 0.72), (0.66, 0, 1.02), (0.56, 0, 1.34)], (0.10, 0.17, 0.05), KECE(), b, n=16, seg=18)


def cubuk(gov, el, yon, uzun, uc, ucr, sap='#e9c48b'):
    """Eldeki davul çubuğu / ksilofon tokmağı."""
    d = Vector(yon).normalized()
    p = Vector(el)
    boru('cubuk', [p - d * 0.35, p + d * uzun * 0.5, p + d * uzun], (0.085, 0.075, 0.065), malzeme('csap' + sap, sap, 0.45, kaplama=0.3), gov, n=10, seg=14)
    kure('cuc', p + d * uzun, (ucr,) * 3, uc, gov, seg=24, hal=16)


def bandocu(ad, kim, poz, yonler, donuk=-62):
    """kim: zip (mercan ceket, kep) ya da top (krem ceket, kepsiz). yonler: sol ve sağ çubuğun yönü."""
    def f():
        kok = sincap(kim, poz, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        if kim == 'zip':
            ceket(A_['govde'], A_, MERCAN(), ALTIN(), ALTIN(), poz)
            for o in kok.children_recursive:
                if o.name.startswith('percem'):
                    o.hide_render = True
                if o.name.split('.')[0] == 'kulak':
                    o.location.y *= 1.34
                    o.location.z -= 0.20
                    o.rotation_euler.x *= 2.0
            kep(A_['bas'])
        else:
            ceket(A_['govde'], A_, malzeme('kremc', '#fff1d6', 0.55, sss=0.06), MERCAN(), MERCAN(), poz)
        for a, y, d in (('l', -1, yonler[0]), ('r', 1, yonler[1])):
            el = (poz['el_' + a][0], poz['el_' + a][1] * y, poz['el_' + a][2])
            cubuk(A_['govde'], el, d, 1.45 if kim == 'zip' else 1.30, KECE() if kim == 'zip' else MERCAN(), 0.15 if kim == 'zip' else 0.23)
        cekim(ad, 88, 84, 46, 78, 5.5, EG)
    return ad, f


def takim():
    P = K.kareler()
    YUK, YUKL, IL, AS = (0.40, 0.30, 1.0), (0.45, -0.45, 1.0), (1.0, 0.1, 0.35), (1.0, 0.0, -0.45)
    dz = [bandocu('zip_dur_0', 'zip', dict(P['dur_0'], el_l=(0.88, 0.95, 1.42), el_r=(1.02, 0.82, 1.50)), (YUKL, YUK)),
          bandocu('zip_dur_1', 'zip', dict(P['dur_2'], goz='acik', el_l=(0.90, 0.95, 1.52), el_r=(1.04, 0.82, 1.60)), (YUKL, YUK)),
          bandocu('zip_vur_0', 'zip', K.poz(egil=-2, bas=(0, 6, 0), ezil=1.04, el_l=(1.10, 0.90, 1.45), el_r=(0.70, 1.15, 2.95), kuyruk=-0.4, kulak=-8, agiz='acik'), (AS, (0.25, 0.25, 1.0))),
          bandocu('zip_vur_1', 'zip', K.poz(egil=9, bas=(0, -3, 0), ezil=0.96, el_l=(0.70, 1.05, 2.10), el_r=(1.38, 0.70, 1.35), kuyruk=0.6, kulak=8, goz='mutlu', agiz='acik'), (YUK, AS)),
          bandocu('zip_sevinc_0', 'zip', P['sevinc_0'], ((0, -0.35, 1.0), (0.1, 0.35, 1.0))),
          bandocu('zip_sevinc_1', 'zip', P['sevinc_1'], ((0, -0.5, 1.0), (0.1, 0.5, 1.0))),
          bandocu('zip_saskin', 'zip', K.poz(egil=-4, bas=(9, 6, 0), ezil=1.03, el_l=(0.92, 0.92, 1.90), el_r=(1.05, 0.80, 1.98), kuyruk=-0.6, kulak=-20, agiz='acik'), ((0.5, -0.5, 1.0), (0.5, 0.5, 1.0)))]
    return dz + [
        bandocu('top_dur_0', 'top', dict(P['dur_0'], el_l=(1.05, 0.90, 1.45), el_r=(1.18, 0.75, 1.55)), (IL, IL)),
        bandocu('top_dur_1', 'top', dict(P['dur_2'], goz='acik', el_l=(1.05, 0.90, 1.55), el_r=(1.18, 0.75, 1.65)), (IL, IL)),
        bandocu('top_cal_0', 'top', K.poz(egil=5, bas=(5, -4, 0), el_l=(1.30, 0.70, 1.35), el_r=(1.00, 0.95, 2.15), kuyruk=0.4, kulak=4, agiz='acik'), (AS, YUK)),
        bandocu('top_cal_1', 'top', K.poz(egil=5, bas=(-5, -4, 0), el_l=(0.90, 1.00, 2.15), el_r=(1.42, 0.60, 1.35), kuyruk=-0.4, kulak=-4, goz='mutlu', agiz='acik'), (YUK, AS)),
        bandocu('top_sevinc_0', 'top', P['sevinc_0'], ((0, -0.35, 1.0), (0.1, 0.35, 1.0))),
        bandocu('top_sevinc_1', 'top', P['sevinc_1'], ((0, -0.5, 1.0), (0.1, 0.5, 1.0)))]


# ================================================================ davullar (dayanak: derinin ortası; deri 40° bize eğik)
R = 5.4


def deri(d):
    """Dört davulda aynı: krem deri, çevresinde ince krem kasnak."""
    donel('deri', [(R - 0.30, -0.50), (R - 0.02, -0.34), (R - 0.10, -0.08), (R - 0.45, 0.0), (0.05, 0.02)], DERI(), eb=d)


def davul(i):
    def f():
        d = bos('davul', C.KOK, (0, 0, 0), (40, 0, 0))
        r1, r2 = RENK[i], RENKA[i]
        G = malzeme(f'dgov{i}', r1, 0.38, kaplama=0.55, r2=r2, eksen='x', aralik=(4.5, -5.5), isima=0.16)
        deri(d)
        if i == 0:                                                 # trampet: kısa gövde, çelik çember, gergi vidaları
            donel('g', [(R - 0.50, -5.6), (R - 0.22, -5.4), (R - 0.22, -0.7), (R - 0.4, -0.5)], G, eb=d)
            for z in (-0.62, -5.25):
                halka(R + 0.06, z, 0.30, CELIK(), d)
            for k in range(10):
                a = PI2 * (k + 0.5) / 10
                x, y = (R + 0.12) * COS(a), (R + 0.12) * S(a)
                boru('vida', [(x, y, -0.7), (x, y, -3.0), (x, y, -5.2)], (0.13, 0.13, 0.13), CELIK(), d, n=6, seg=10)
                kutu('kulp', (x * 0.985, y * 0.985, -3.0), (0.52, 0.52, 1.25), ALTIN(), d, pah=0.16, rot=(0, 0, math.degrees(a)))
            taban = -5.6
        elif i == 1:                                               # darbuka: kadeh gövde
            donel('g', [(3.5, -11.6), (3.8, -11.3), (3.5, -10.2), (2.75, -8.4), (2.65, -7.0), (3.2, -5.2), (4.4, -3.4), (R - 0.25, -1.6), (R - 0.35, -0.5)], G, eb=d)
            halka(R + 0.02, -0.66, 0.30, CEVIZ2(), d)
            for z, r in ((-2.0, R - 0.42), (-11.3, 3.80), (-7.6, 2.70)):
                halka(r + 0.06, z, 0.16, malzeme('dsus', '#fff1d6', 0.5), d)
            for k in range(14):
                a = PI2 * k / 14
                kure('benek', (4.62 * COS(a), 4.62 * S(a), -3.05), (0.36, 0.36, 0.36), malzeme('dben', '#e4572e', 0.4, kaplama=0.4), d, seg=16, hal=10)
            taban = -11.6
        elif i == 2:                                               # bongo: aşağı daralan fıçı, ahşap çemberler
            donel('g', [(3.6, -8.2), (3.8, -8.0), (4.35, -5.4), (4.95, -2.8), (R - 0.22, -0.9), (R - 0.4, -0.5)], G, eb=d)
            halka(R + 0.05, -0.70, 0.34, ALTIN(), d)
            for z, r in ((-3.0, 4.93), (-7.7, 3.90)):
                halka(r + 0.05, z, 0.26, CEVIZ2(), d)
            for k in range(12):
                a = PI2 * (k + 0.5) / 12
                r = 4.72
                boru('gergi', [((R + 0.02) * COS(a), (R + 0.02) * S(a), -0.8), (r * COS(a) * 1.06, r * S(a) * 1.06, -2.0), (4.98 * COS(a), 4.98 * S(a), -3.0)], (0.14, 0.12, 0.14), ALTIN(), d, n=8, seg=10)
            taban = -8.2
        else:                                                      # davul: büyük gövde, iki kasnak, çapraz ip
            donel('g', [(R - 0.55, -7.6), (R - 0.35, -7.4), (R - 0.28, -4.0), (R - 0.35, -0.7), (R - 0.5, -0.5)], G, eb=d)
            for z in (-1.05, -7.05):
                donel('kasnak', [(R - 0.2, z - 0.55), (R + 0.16, z - 0.5), (R + 0.20, z), (R + 0.16, z + 0.45), (R - 0.2, z + 0.5)], CEVIZ2(), eb=d)
            N = 12
            for k in range(N):
                a, b = PI2 * k / N, PI2 * (k + 0.5) / N
                p = lambda t, z: ((R - 0.12) * COS(t), (R - 0.12) * S(t), z)
                for u, w in ((a, b), (PI2 * (k + 1) / N, b)):
                    boru('ip', [p(u, -1.55), p((u + w) / 2, -4.05), p(w, -6.55)], (0.13, 0.13, 0.13), KECE(), d, n=8, seg=10)
            taban = -7.6
        # sehpa: davulun altından yere (darbuka kendi ayağında durur)
        alt = Vector((0, S(math.radians(40)), -COS(math.radians(40)))) * (-taban) * 0.80
        for x in (-2.6, 2.6) if i != 1 else ():
            boru('ayak', [(x * 0.8, alt.y - 0.4, alt.z + 0.6), (x * 1.25, alt.y - 1.0, -10.4)], (0.34, 0.30), CEVIZ(), C.KOK, n=6, seg=14)
            kure('pabuc', (x * 1.26, alt.y - 1.0, -10.45), (0.46, 0.46, 0.24), CEVIZ(), C.KOK, seg=20, hal=12)
        if i != 1:
            kutu('gergi2', (0, alt.y - 0.8, -8.9), (5.4, 0.36, 0.42), CEVIZ(), pah=0.12)
        cekim(f'davul_{i + 1}', 128, 160, 64, 46, 3.2, EG)
    return f


def tokmak():
    """Çocuğun vurduğu davula inen tokmak; dayanak keçe topun altı."""
    boru('sap', [(0, 0, 1.4), (0, 0, 4.2), (0, 0, 8.2)], (0.34, 0.30, 0.38), AHSAP(), C.KOK, n=16, seg=20)
    kure('bas', (0, 0, 1.35), (1.42, 1.42, 1.30), KECE(), C.KOK, seg=56, hal=36)
    halka(0.44, 2.62, 0.14, MERCAN(), seg=10)
    kure('topuz', (0, 0, 8.3), (0.50, 0.50, 0.42), MERCAN(), C.KOK, seg=28, hal=18)
    cekim('tokmak', 40, 96, 20, 92, 4, EG)


# ================================================================ ksilofon
CUBUK = ('#e4572e', '#f07b2c', '#f7a325', '#f8cf3a', '#a9cf4a', '#4fa86a', '#36a79c', '#3f8fd0', '#5a6fd0', '#8a63c8')


def ksilofon():
    """On çubuklu ksilofon; soldan sağa kısalır ve soğur. Dayanak: ayaklarının altı. Çubuk ortaları: x = -5.85 + 1.3 i."""
    d = bos('ks', C.KOK, (0, 0, 5.2), (38, 0, 0))
    for y0, y1 in ((-2.25, -1.25), (2.25, 1.25)):
        boru('ray', [(-7.0, y0, 0), (0, (y0 + y1) / 2, 0), (7.0, y1, 0)], (0.36, 0.36, 0.36), CEVIZ(), d, n=16, seg=18)
    for x, b in ((-6.85, 2.3), (6.85, 1.3)):
        boru('yan', [(x, -b, 0), (x, b, 0)], (0.36, 0.36), CEVIZ(), d, n=5, seg=18)
    for i, r in enumerate(CUBUK):
        x, b = -5.85 + 1.3 * i, 6.5 - 0.30 * i
        kutu('cubuk', (x, 0, 0.62), (1.06, b, 0.36), malzeme(f'cb{i}', r, 0.3, kaplama=0.6), d, pah=0.15)
        for y in (-1, 1):
            kure('civi', (x, y * (2.05 - 0.115 * i), 0.84), (0.15, 0.15, 0.08), KREM(), d, seg=14, hal=8)
    for x in (-5.6, 5.6):
        boru('ayak', [(x, 0.4, 5.0), (x * 1.04, 0.2, 2.6), (x * 1.08, 0.0, 0.2)], (0.36, 0.34, 0.34), CEVIZ(), C.KOK, n=8, seg=14)
        kure('pabuc', (x * 1.08, 0, 0.16), (0.5, 0.5, 0.24), CEVIZ(), C.KOK, seg=20, hal=12)
    boru('destek', [(-5.8, 0.2, 2.4), (5.8, 0.2, 2.4)], (0.22, 0.22), CEVIZ(), C.KOK, n=5, seg=12)
    cekim('ksilofon', 150, 88, 75, 82, 4, EG)


# ================================================================ sahne: perde, pelmet, zemin
def kumas_yuzey(ad, x0, x1, z0, z1, derin, mal, nx, nz, eb=None, xf=None):
    """Düşey kıvrımlı kumaş: y = derin(x, z); xf(x, z) yatay konumu değiştirir."""
    v, f = [], []
    for i in range(nz + 1):
        z = z0 + (z1 - z0) * i / nz
        for j in range(nx + 1):
            x = x0 + (x1 - x0) * j / nx
            v.append((xf(x, z) if xf else x, derin(x, z), z))
    for i in range(nz):
        for j in range(nx):
            a = i * (nx + 1) + j
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    return nesne(ad, v, f, mal, eb or C.KOK)


def perde_arka():
    """Arka perde: sönük petrol, 64 birimde bir yinelenen kıvrımlar (yatayda dikişsiz)."""
    w = PI2 / 64
    M = malzeme('parka', '#1c5158', 0.9, r2='#2a6f76', aralik=(-21, 21))
    kumas_yuzey('perde', -44, 44, -26, 26, lambda x, z: 0.85 * S(w * 11 * x + 0.9 * S(w * 3 * x)) + 0.30 * S(w * 23 * x + 1.3 + 0.03 * z), M, 520, 8)
    g = isik_ayari(ana=0.72, dolgu=0.8, dunya=0.9)
    cekim('perde_arka', 640, 420, 320, 210, 1.6, 0)
    g()


def perde_yan():
    """Toplanmış sol yan perde: üstte geniş, bağcıkta dar. Dayanak sol üst köşe."""
    ZB = -40.0                                                       # bağcığın yüksekliği

    def en(z):
        if z > ZB:
            u = (z - ZB) / -ZB
            return 6.6 + 13.8 * u ** 0.62
        u = min(1, (ZB - z) / 24.0)
        return 6.6 + 5.2 * (1 - (1 - u) ** 2.2)
    M = malzeme('pyan', '#1f5c63', 0.8, r2='#2f7c82', aralik=(-64, 0), sss=0.03)
    F = 7.5

    def derin(q, z):
        s = 6.6 / en(z)
        return (0.55 + 0.75 * s) * S(PI2 * F * q + 0.35 * S(z * 0.10)) - 1.2 * S(math.pi * q) * s
    kumas_yuzey('yan', 0, 1, -66, 3, derin, M, 260, 130, xf=lambda q, z: -1.0 + (en(z) + 1.0) * q)
    boru('kenar', [(en(z) + 0.02, derin(1, z) - 0.15, z) for z in [3 - 1.5 * i for i in range(46)]], [0.42] * 46, ALTIN(), C.KOK, n=180, seg=12)
    boru('bag', [(-1.2, -1.4, ZB + 0.9), (2.2, -2.9, ZB - 0.1), (5.0, -2.9, ZB + 0.1), (7.5, -1.0, ZB + 1.0)], (0.62, 0.68, 0.68, 0.6), ALTIN(), C.KOK, n=40, seg=18)
    boru('puskul', [(5.6, -3.1, ZB - 0.2), (5.9, -3.3, ZB - 2.2), (5.9, -3.3, ZB - 5.4)], (0.42, 0.62, 1.05), ALTIN(), C.KOK, n=20, seg=22, kabart=lambda t, a: 1 + 0.08 * COS(9 * a) * t)
    kure('topuz', (5.7, -3.2, ZB - 0.9), 0.85, malzeme('baltin', '#f0a51e', 0.3, kaplama=0.6), C.KOK, seg=28, hal=18)
    cekim('perde_yan', 220, 640, 2, 2, 2, 0)


def pelmet():
    """Üst saçak: üç kavis, bal püskül; 48 birimde bir yinelenir (yatayda dikişsiz)."""
    M = malzeme('pelm', '#1f5c63', 0.75, r2='#3a8d92', aralik=(-7.4, 0.5), sss=0.03)
    G = 16.0
    for k in range(-3, 4):
        cx = k * G
        n, m = 60, 26
        v, f = [], []
        for i in range(m + 1):
            u = i / m
            for j in range(n + 1):
                q = 2 * j / n - 1
                sark = (3.2 + 4.0 * (1 - q * q)) * u                  # ortası daha çok sarkar
                v.append((cx + q * G / 2, -1.2 * u * (1 - q * q) - 0.42 * S(PI2 * 2.6 * u) * (1 - 0.55 * q * q) - 0.4, 0.6 - sark))
        for i in range(m):
            for j in range(n):
                a = i * (n + 1) + j
                f.append((a, a + 1, a + n + 2, a + n + 1))
        nesne('kavis', v, f, M, C.KOK)
        alt = [v[m * (n + 1) + j] for j in range(0, n + 1, 5)]
        boru('serit', [(p[0], p[1] - 0.12, p[2]) for p in alt], [0.24] * len(alt), ALTIN(), C.KOK, n=60, seg=10)
        for j in range(1, n, 3):
            p = v[m * (n + 1) + j]
            boru('sacak', [(p[0], p[1] - 0.12, p[2]), (p[0], p[1] - 0.15, p[2] - 1.0)], (0.13, 0.17), ALTIN(), C.KOK, n=4, seg=8)
        x = cx + G / 2                                                # birleşim: püskül
        kure('dugum', (x, -1.0, -2.4), 0.72, ALTIN(), C.KOK, seg=26, hal=16)
        boru('puskul', [(x, -1.0, -2.9), (x, -1.1, -4.2), (x, -1.1, -6.4)], (0.40, 0.55, 0.85), ALTIN(), C.KOK, n=14, seg=20, kabart=lambda t, a: 1 + 0.09 * COS(8 * a) * t)
    kutu('korkuluk', (0, 0.2, 0.9), (130, 1.6, 1.7), CEVIZ(), pah=0.3)
    cekim('pelmet', 480, 92, 240, 12, 2, 0)


def zemin():
    """Tahta sahne: derinliğe uzanan 16 tahta, önde ceviz kenar; 102,4 birimde bir yinelenir. Dayanak: sahnenin ön üst kenarı."""
    T, N = 102.4, 16
    w = T / N
    rnd = random.Random(4)
    ton = [rnd.choice((0, 1, 2)) for _ in range(N)]
    M = [malzeme(f'tahta{i}', r, 0.6, kaplama=0.12, r2=r2, eksen='y', aralik=(-20, 20)) for i, (r, r2) in enumerate((('#a87c4e', '#b58a5b'), ('#a07446', '#ad8052'), ('#b1865a', '#bd9466')))]
    D = 42.0
    for k in range(-N, N):
        kutu('tahta', ((k + 0.5) * w, D / 2, -0.5), (w - 0.10, D, 1.0), M[ton[k % N]], pah=0.10, parca=2)
        if k % 2 == 0:                                               # tahtanın ek yeri
            kutu('ek', ((k + 0.5) * w, 9 + 17 * ((k % N) * 7 % N) / N, 0.0), (w - 0.3, 0.12, 0.03), malzeme('ekr', '#80592f', 0.8), pah=0.01)
    kutu('alt', (0, D / 2, -1.3), (T * 2, D, 1.0), malzeme('ara', '#8d6238', 0.9), pah=0.01)
    kutu('on', (0, -0.35, -3.2), (T * 2, 0.9, 6.2), CEVIZ(), pah=0.12)
    kutu('onust', (0, -0.55, -0.35), (T * 2, 1.5, 0.95), CEVIZ2(), pah=0.35)
    kutu('onserit', (0, -0.90, -2.0), (T * 2, 0.3, 0.45), ALTIN(), pah=0.12)
    cekim('zemin', 1024, 230, 512, 180, 1.5, 24)


# ================================================================ dekor, loca, spot, tabela, notalar
def tepe(x0, x1, z0, taban, dalga):
    return [(x0, taban)] + [(x0 + (x1 - x0) * i / 40, z0 + dalga(i / 40)) for i in range(41)] + [(x1, taban)]


def kontrplak(ad, P, r, y, r2=None, eb=None):
    """Boyalı kontrplak pano: ön yüz boyalı, kenarı açık ahşap."""
    levha(ad + 'k', P, 0.55, malzeme('kontr', '#e8c795', 0.7), eb or C.KOK, y=y + 0.22, pah=0.10)
    return levha(ad, P, 0.40, malzeme('boya' + r, r, 0.8, r2=r2, eksen='y', aralik=(-2, 22)) if r2 else malzeme('boya' + r, r, 0.8), eb or C.KOK, y=y, pah=0.16)


def yildiz(r, ic=0.48, n=5):
    return [((r if k % 2 == 0 else r * ic) * COS(math.pi / 2 + math.pi * k / n), (r if k % 2 == 0 else r * ic) * S(math.pi / 2 + math.pi * k / n)) for k in range(2 * n)]


def dekor_1():
    """Okul tiyatrosu dekoru: bal güneşi ve krem tepeler. Dayanak: alt kenarın ortası."""
    gx, gz = 7.5, 13.2
    for i in range(14):
        a = PI2 * i / 14
        p = [(gx + 6.1 * COS(a - 0.13), gz + 6.1 * S(a - 0.13)), (gx + 8.9 * COS(a), gz + 8.9 * S(a)), (gx + 6.1 * COS(a + 0.13), gz + 6.1 * S(a + 0.13))]
        kontrplak('isin', p[::-1], '#f0a93a', 1.6)
    kontrplak('gunes', [(gx + x, gz + z) for x, z in daire(5.6)], '#ffc864', 1.0)
    levha('gunes2', [(gx + x, gz + z) for x, z in daire(4.3)], 0.3, malzeme('gun2', '#ffdb8c', 0.8), C.KOK, y=0.72, pah=0.10)
    kontrplak('t3', tepe(-22.5, 6, 8.0, 0, lambda u: 5.2 * S(math.pi * u) ** 1.2), '#e6cf9d', 0.2)
    kontrplak('t2', tepe(-12, 22.5, 0.6, 0, lambda u: 9.6 * S(math.pi * u * 0.74) ** 1.1), '#d9b777', -0.6)
    kontrplak('t1', tepe(-22.5, 22.5, 3.6, 0, lambda u: 2.6 * S(math.pi * 2 * u + 0.4) * 0.6 + 1.0), '#c79a5c', -1.4)
    for x, z, r in ((-15.5, 19.2, 1.0), (-9, 21.2, 0.8)):              # ipte iki bulut
        boru('ip', [(x, 0.4, z + 1), (x, 0.4, 26)], (0.07, 0.07), malzeme('ipr', '#a9845a', 0.8), C.KOK, n=4, seg=6)
        kontrplak('bulut', [(x + r * 3.4 * COS(t) * (1 + 0.10 * COS(5 * t)), z + r * 1.6 * S(t) * (1 + 0.14 * COS(5 * t))) for t in [PI2 * k / 40 for k in range(40)]], '#fff4de', 0.4)
    g = isik_ayari(ana=0.72, dolgu=0.8, dunya=0.9)
    cekim('dekor_1', 460, 250, 230, 246, 2.2, EG)
    g()


def dekor_2():
    """Yamaç dekoru: kiremit tepeler, kontrplak çamlar, küçük bir dağ evi. Görünen pencere tabelanın altıdır (z 8-16, x -11..11)."""
    kontrplak('gunes', [(-6.6 + x, 12.4 + z) for x, z in daire(4.4)], '#f7b24a', 1.4)
    levha('gunes2', [(-6.6 + x, 12.4 + z) for x, z in daire(3.3)], 0.3, malzeme('gun2', '#ffd488', 0.8), C.KOK, y=1.12, pah=0.10)
    kontrplak('t3', tepe(-22.5, 22.5, 5.6, 0, lambda u: 5.6 * S(math.pi * u * 0.72) ** 1.8), '#dc9a63', 0.6)
    kontrplak('t2', tepe(-22.5, 22.5, 4.2, 0, lambda u: 3.6 * S(math.pi * (0.22 + u * 0.80)) ** 2 + 1.0), '#c97a48', -0.5)
    kontrplak('t1', tepe(-22.5, 22.5, 3.0, 0, lambda u: 2.4 * S(math.pi * 2 * u + 2.4) * 0.6 + 1.0), '#a9572f', -1.6)

    def cam(x, z, b, y, r):                                             # üç katlı çam
        kontrplak('govde', [(x - 0.35 * b, z - 1.2), (x - 0.35 * b, z + 0.6 * b), (x + 0.35 * b, z + 0.6 * b), (x + 0.35 * b, z - 1.2)], '#7a4a30', y + 0.15)
        kontrplak('cam', [(x + a * b, z + c * b) for a, c in ((-1.9, 0.4), (-0.95, 2.0), (-1.45, 2.0), (-0.7, 3.5), (-1.05, 3.5), (0, 5.6), (1.05, 3.5), (0.7, 3.5), (1.45, 2.0), (0.95, 2.0), (1.9, 0.4))], r, y)
    for x, z, b, y, r in ((7.6, 11.0, 0.72, 0.2, '#3f8f86'), (10.6, 10.8, 0.95, 0.2, '#2f7c82'), (-0.9, 9.6, 0.66, 0.2, '#3f8f86'), (18.0, 9.6, 1.1, 0.2, '#3f8f86'),
                          (-19.4, 5.2, 1.0, -1.0, '#2f7c82'), (-15.6, 6.4, 1.25, -1.1, '#256a72'), (15.2, 6.4, 1.2, -1.0, '#256a72'), (19.2, 5.0, 1.0, -1.1, '#2f7c82')):
        cam(x, z, b, y, r)
    kontrplak('ev', [(1.4, 9.0), (1.4, 12.6), (5.6, 12.6), (5.6, 9.0)], '#fff1d6', 0.1)
    kontrplak('dam', [(0.5, 12.4), (3.5, 15.4), (6.5, 12.4)], '#8f3f34', -0.2)
    levha('kapi', [(3.9, 9.2), (3.9, 11.8), (5.0, 11.8), (5.0, 9.2)], 0.2, malzeme('kapi', '#7a4a30', 0.8), C.KOK, y=-0.15, pah=0.06)
    levha('cam_', [(2.0, 10.7), (2.0, 11.8), (3.1, 11.8), (3.1, 10.7)], 0.2, malzeme('pencere', '#ffd76a', 0.6), C.KOK, y=-0.15, pah=0.06)
    g = isik_ayari(ana=0.78, dolgu=0.8, dunya=0.9)
    cekim('dekor_2', 460, 250, 230, 246, 2.2, EG)
    g()


def dekor_3():
    """Tırmanış dekoru: gün batımında mürdüm kayalıklar, arada teleferik."""
    for r, c, y in ((8.8, '#e9825a', 1.8), (6.8, '#f39a63', 1.5), (4.7, '#ffc27a', 1.2)):
        kontrplak('gun' + c, [(1.6 + x, 9.6 + z) for x, z in daire(r)], c, y)
    kontrplak('k3', [(-22.5, 0), (-22.5, 11.5), (-19.5, 15.6), (-15.4, 17.6), (-12.4, 16.6), (-10.0, 10.8), (-6.4, 6.6), (-2.0, 5.0), (3.0, 7.0), (6.0, 5.6), (9.6, 9.6), (11.8, 17.4), (15.6, 19.0), (19.0, 15.4), (22.5, 13.0), (22.5, 0)][::-1], '#8d5f80', 0.5)
    kontrplak('k2', [(-22.5, 0), (-22.5, 8.0), (-18.6, 10.8), (-15.0, 7.0), (-10.4, 8.4), (-5.0, 3.6), (2.0, 3.0), (8.0, 4.0), (12.0, 8.0), (16.4, 7.4), (19.6, 11.6), (22.5, 9.2), (22.5, 0)][::-1], '#6b4568', -0.5)
    kontrplak('k1', tepe(-22.5, 22.5, 2.6, 0, lambda u: 2.2 * S(math.pi * 2 * u + 1.2) * 0.6 + 1.0), '#4a3050', -1.6)
    ip = [(-13.6 + 26.0 * i / 24, -0.1, 16.8 + 0.8 * i / 24 - 2.4 * S(math.pi * i / 24)) for i in range(25)]
    boru('halat', ip, [0.10] * 25, malzeme('halat', '#5b3a34', 0.7), C.KOK, n=40, seg=8)
    x, z = -4.4, 14.8                                                   # vagon halatta asılı
    boru('aski', [(x, -0.2, z + 0.5), (x, -0.2, z - 1.3)], (0.13, 0.13), malzeme('halat', '#5b3a34', 0.7), C.KOK, n=4, seg=8)
    kontrplak('vagon', yuvarlak(x - 2.3, x + 2.3, z - 4.9, z - 1.2, 0.9), '#e4572e', -0.7)
    for k in (-1, 1):
        levha('vcam', yuvarlak(x + k * 1.02 - 0.82, x + k * 1.02 + 0.82, z - 3.2, z - 1.8, 0.3), 0.2, malzeme('vcam', '#ffe6a8', 0.5), C.KOK, y=-0.98, pah=0.06)
    for sx, sz, r in ((-10.5, 21.6, 0.9), (8.4, 22.0, 0.8)):
        boru('ip', [(sx, 0.5, sz), (sx, 0.5, 26)], (0.07, 0.07), malzeme('ipr', '#a9845a', 0.8), C.KOK, n=4, seg=6)
        kontrplak('yil', [(sx + a, sz + b) for a, b in yildiz(r)], '#ffc864', 0.3)
    cekim('dekor_3', 460, 250, 230, 246, 2.2, EG)


def dekor_4():
    """Yüksek basamakların dekoru: karlı doruk, ay, ipte yıldızlar."""
    kontrplak('ay', [(-12 + x, 18.3 + z) for x, z in daire(4.2)], '#ffe2a0', 1.2)
    for x, z, r in ((-14.0, 19.4, 0.75), (-10.8, 17.0, 0.95), (-12.6, 15.9, 0.5)):
        levha('kr', [(x + a, z + b) for a, b in daire(r, 24)], 0.2, malzeme('krater', '#f2c878', 0.8), C.KOK, y=0.95, pah=0.06)
    kontrplak('d3', [(-22.5, 0), (-22.5, 6), (-17, 11.5), (-12, 7.5), (-6, 13), (0, 7), (0, 0)][::-1], '#3d7f8c', 0.4)
    kontrplak('d2', [(-7, 0), (-3, 6.5), (4.2, 19.0), (7.0, 20.8), (10.0, 18.4), (17.5, 7.2), (22.5, 4.0), (22.5, 0)][::-1], '#27566b', -0.4)
    kontrplak('kar', [(1.85, 15.0), (4.2, 19.0), (7.0, 20.8), (10.0, 18.4), (12.3, 15.0), (10.4, 15.9), (8.9, 13.8), (7.0, 15.7), (5.0, 13.6), (3.6, 15.7)][::-1], '#fff4de', -0.8)
    kontrplak('d1', [(-22.5, 0), (-22.5, 4.4), (-14, 7.6), (-6, 3.6), (3, 6.4), (12, 3.0), (22.5, 6.6), (22.5, 0)][::-1], '#1b3f52', -1.4)
    for x, z, r in ((-20, 20.5, 1.25), (-4.5, 21.6, 1.35), (13.6, 21.8, 1.1), (18.6, 17.6, 1.4), (-2.0, 16.4, 0.95)):
        boru('ip', [(x, 0.5, z), (x, 0.5, 26)], (0.07, 0.07), malzeme('ipr', '#a9845a', 0.8), C.KOK, n=4, seg=6)
        kontrplak('yil', [(x + a, z + b) for a, b in yildiz(r)], '#ffc864', 0.3)
    cekim('dekor_4', 460, 250, 230, 246, 2.2, EG)


def loca():
    """Sol duvardaki ahşap balkon: petrol kumaş, bal kenar. Dayanak: korkuluğun üst kenarının ortası (seyirciler arkasında oturur)."""
    kutu('arka', (0, 5.0, 2.8), (17.6, 0.8, 9.6), malzeme('lic', '#3f2a20', 0.8), pah=0.2)
    levha('kemer', yuvarlak(-8.0, 8.0, -1.5, 7.2, 3.0), 0.5, malzeme('lic2', '#173f45', 0.8), C.KOK, y=4.5, pah=0.1)
    for x in (-8.7, 8.7):
        boru('direk', [(x, 1.2, -1.0), (x, 1.2, 7.4)], (0.62, 0.62), CEVIZ2(), C.KOK, n=5, seg=24)
        kure('topuz', (x, 1.2, 7.9), 0.9, ALTIN(), C.KOK, seg=28, hal=18)
    kutu('ust', (0, 2.0, 7.4), (19.0, 3.4, 0.9), CEVIZ(), pah=0.25)
    kutu('on', (0, 0, -3.0), (19.6, 1.2, 5.4), CEVIZ(), pah=0.35)
    kutu('korkuluk', (0, -0.3, -0.15), (20.4, 2.2, 0.95), CEVIZ2(), pah=0.35)
    kutu('taban', (0, 0.2, -5.9), (20.6, 2.4, 0.9), CEVIZ2(), pah=0.35)
    M = malzeme('lkum', '#1f5c63', 0.75, r2='#358389', aralik=(-4.6, -0.6))
    for k in range(3):
        cx, G, n, m = -6.2 + 6.2 * k, 6.2, 40, 14
        v = [(cx + (2 * j / n - 1) * G / 2, -0.95 - 0.25 * S(PI2 * 1.6 * i / m) - 0.3 * (i / m) * (1 - (2 * j / n - 1) ** 2), -0.75 - (1.5 + 2.1 * (1 - (2 * j / n - 1) ** 2)) * i / m) for i in range(m + 1) for j in range(n + 1)]
        nesne('kum', v, [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(m) for j in range(n)], M, C.KOK)
        alt = [v[m * (n + 1) + j] for j in range(0, n + 1, 5)]
        boru('serit', [(p[0], p[1] - 0.1, p[2]) for p in alt], [0.20] * len(alt), ALTIN(), C.KOK, n=40, seg=10)
    cekim('loca', 214, 176, 107, 94, 2.6, EG)


def spot():
    """Tavandan sarkan sahne ışığı; ağzı sağ aşağıya bakar. Dayanak: ışığın çıktığı ağız."""
    d = bos('sp', C.KOK, (0, 0, 0), (0, -28, 0))
    SY = malzeme('spsiyah', '#2d4a50', 0.4, kaplama=0.5)
    donel('govde', [(1.65, 0.0), (1.75, 0.15), (1.55, 1.5), (1.25, 3.0), (0.7, 3.5), (0.1, 3.55)], SY, eb=d)
    donel('cam', [(1.50, -0.05), (1.45, -0.16), (0.1, -0.30)], malzeme('spcam', '#ffe6a8', 0.3, isima=1.4), eb=d)
    halka(1.68, 0.05, 0.16, ALTIN(), d)
    boru('kol', [(-1.75, 0, 1.6), (-1.9, 0, 3.6), (0.2, 0, 4.5), (1.9, 0, 3.4), (1.75, 0, 1.6)], (0.16,) * 5, CEVIZ(), d, n=30, seg=10)
    cekim('spot', 64, 64, 40, 56, 3, EG)


def tabela():
    """Asılı krem levha, ceviz çerçeve, üstte iki ip. Dayanak: levhanın ortası; uçlar 60 birimdir, ortası gerilir."""
    levha('cerceve', yuvarlak(-18.4, 18.4, -4.5, 4.5, 1.9), 1.1, CEVIZ(), C.KOK, y=0.3, pah=0.30)
    levha('serit', yuvarlak(-17.75, 17.75, -3.85, 3.85, 1.5), 0.5, ALTIN(), C.KOK, y=-0.15, pah=0.12)
    levha('levha', yuvarlak(-17.4, 17.4, -3.5, 3.5, 1.25), 0.5, malzeme('tkrem', '#e6d9bd', 0.8), C.KOK, y=-0.32, pah=0.10)
    for x in (-14.6, 14.6):
        boru('ip', [(x, 0.4, 4.0), (x, 0.4, 9.0)], (0.20, 0.20), malzeme('tip', '#d9a566', 0.8), C.KOK, n=6, seg=10)
        kure('kanca', (x, -0.3, 4.35), (0.55, 0.4, 0.55), ALTIN(), C.KOK, seg=22, hal=14)
    g = isik_ayari(arka=0.5)
    cekim('tabela', 380, 112, 190, 62, 3, 0)
    g()


def nota(ad, r, r2, i):
    def f():
        M = malzeme('nota' + ad, r, 0.35, kaplama=0.6, r2=r2, aralik=(-1.0, 1.0)) if i >= 0 else malzeme('notab', r, 0.8)
        kure('bas', (-0.42, 0, -0.95), (0.74, 0.50, 0.56), M, C.KOK, rot=(0, -20, 0), seg=40, hal=26)
        boru('sap', [(0.18, 0, -0.80), (0.18, 0, 0.3), (0.18, 0, 1.30)], (0.17, 0.16, 0.17), M, C.KOK, n=8, seg=14)
        boru('bayrak', [(0.18, 0, 1.25), (0.62, 0, 0.72), (0.86, 0, 0.18), (0.66, 0, -0.30)], (0.24, 0.24, 0.17, 0.05), M, C.KOK, n=20, seg=14)
        cekim(ad, 26, 34, 13, 17, 4, 0)
    return ad, f


isler = takim()
isler += [(f'davul_{i + 1}', davul(i)) for i in range(4)] + [('tokmak', tokmak), ('ksilofon', ksilofon)]
isler += [('perde_arka', perde_arka), ('perde_yan', perde_yan), ('pelmet', pelmet), ('zemin', zemin), ('dekor_1', dekor_1), ('dekor_2', dekor_2), ('dekor_3', dekor_3), ('dekor_4', dekor_4), ('loca', loca), ('spot', spot), ('tabela', tabela)]
isler += [nota(f'nota_{i + 1}', RENK[i], RENKA[i], i) for i in range(4)] + [nota('nota_bos', '#cdbb9a', None, -1)]
if __name__ == '__main__':
    calistir(isler)
