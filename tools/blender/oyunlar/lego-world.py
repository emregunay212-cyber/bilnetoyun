"""Lego Dünyası: oyuncak blok kasabası. Gerçek zamanlı 3B modeller (GLB) + zemin dokuları + arayüz resimleri.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/lego-world.py -- --cikis <klasör> --parca model|zip|<resim adı>,... [--is 4]
  model → <klasör>/kasaba.glb   zip → <klasör>/zip.glb   (ikisi de assets/models/lego-world/ altına konur)
  resimler (cim, yol, p_*, b_*, canta, evcik, anahtar, tamir) → paketle.py lego-world <klasör>
Binalar kat kattır: <bina>_0 hep durur (yarım kalmış hâl), <bina>_1.._n tamir edilince sırayla yerine oturur.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
import karakter as K  # noqa: E402
import ortak as O  # noqa: E402
from blok3b import Parca, blendere, blok, cubuk, dugme, glb_yaz, golgele, kure as kure3, lin, prizma, torna, yer  # noqa: E402

U, H = 0.4, 0.36            # blok birimi ve kat yüksekliği
# Oyundaki parça renkleri (js/games/lego-world.js PIECE_TYPES ile aynı)
RENK = {'red': '#e8483a', 'blue': '#2f8fe0', 'yellow': '#fbc62a', 'green': '#36b85c', 'orange': '#ff8f2b', 'white': '#fbf7ee', 'brown': '#9a6440', 'gray': '#9fabb6', 'black': '#3b4656'}
KREM, AHSAP, AHSAP2, CAM, CAM2 = '#fff1d6', '#d99a5b', '#b9763d', '#7fd0f2', '#cdeffc'
TASZ, CIM = '#d9cdb8', '#5cba4a'


# ---------------------------------------------------------------- bina parçaları (ön yüz -y)
def taban(P, w, d, r=TASZ, r2=None, dug=True):
    """Binanın altındaki plaka; önünde düğmeler görünür."""
    blok(P, -w / 2, -d / 2, 0, w, d, 0.13, r, 0.04)
    if dug:
        n = int(w / U)
        for i in range(n):
            dugme(P, -n * U / 2 + (i + 0.5) * U, -d / 2 + 0.2, 0.13, r2 or r)


def aralik(a, b, kes, kay):
    """[a, b] doğrusunu açıklıklardan (kes) arındırıp 2U boyunda bloklara böler."""
    parca, x = [], a
    for k0, k1 in sorted(kes):
        if k0 > x:
            parca.append((x, k0))
        x = max(x, k1)
    if x < b:
        parca.append((x, b))
    cik = []
    for p0, p1 in parca:
        x = p0
        while x < p1 - 1e-6:
            s = a + kay + 2 * math.floor((x - a - kay) / 2 + 1 + 1e-6)
            s = min(s, p1)
            if p1 - s < 0.99:
                s = p1
            cik.append((x, s))
            x = s
    return cik


def duvar(sec, nx, ny, k0, k1, renk, acik=(), z0=0.13, dugmeli=False):
    """nx x ny (U) boyunda duvar halkası, k0..k1 katları. sec(x, y, kat) → Parca. acik: [(yüz 'on'|'sag'|'sol', a0, a1, r0, r1)]"""
    for k in range(k0, k1):
        r = renk(k) if callable(renk) else renk
        z, tek = z0 + k * H, k % 2
        def koy(x, y, w, d):
            P = sec(x + w / 2, y + d / 2, k)
            X, Y = (x - nx / 2) * U, (y - ny / 2) * U
            blok(P, X, Y, z, w * U, d * U, H, r, alt=False)
            if dugmeli and k == k1 - 1:
                for i in range(round(w)):
                    for j in range(round(d)):
                        dugme(P, X + (i + 0.5) * U, Y + (j + 0.5) * U, z + H, r)
        for yuz, y in (('on', 0), ('arka', ny - 1)):
            a, b = (0, nx) if tek == 0 else (1, nx - 1)
            for p0, p1 in aralik(a, b, [(q[1], q[2]) for q in acik if q[0] == yuz and q[3] <= k < q[4]], tek * 0):
                koy(p0, y, p1 - p0, 1)
        for yuz, x in (('sol', 0), ('sag', nx - 1)):
            a, b = (1, ny - 1) if tek == 0 else (0, ny)
            for p0, p1 in aralik(a, b, [(q[1], q[2]) for q in acik if q[0] == yuz and q[3] <= k < q[4]], 0):
                koy(x, p0, 1, p1 - p0)


def yuzde(P, nx, ny, yuz):
    """Yüze göre yerel eksen: x duvar boyunca (U, soldan), y dışa -."""
    if yuz == 'on':
        return yer(-nx / 2 * U, -ny / 2 * U, 0)
    if yuz == 'sag':
        return yer(nx / 2 * U, -ny / 2 * U, 0, rz=90)
    return yer(-nx / 2 * U, ny / 2 * U, 0, rz=-90)


def pencere(P, nx, ny, yuz, a0, a1, r0, r1, cer=KREM, z0=0.13, saksi=None):
    e = P.M
    P.M = e @ yuzde(P, nx, ny, yuz)
    x, z, w, h, c = a0 * U, z0 + r0 * H, (a1 - a0) * U, (r1 - r0) * H, 0.075
    blok(P, x + 0.02, 0.10, z + 0.02, w - 0.04, 0.08, h - 0.04, CAM, 0.01, True)
    V = [(x + w * 0.16, z + c), (x + w * 0.42, z + c), (x + w * 0.80, z + h - c), (x + w * 0.54, z + h - c)]
    P.ekle([(q[0], 0.095, q[1]) for q in V], [(0, -1, 0)] * 4, [(0, 1, 2, 3)], lin(CAM2))
    for (X, Z, W, Hh) in ((x, z, w, c), (x, z + h - c, w, c), (x, z + c - 0.02, c, h - 2 * c + 0.04), (x + w - c, z + c - 0.02, c, h - 2 * c + 0.04), (x + w / 2 - 0.025, z + c, 0.05, h - 2 * c)):
        blok(P, X, -0.035, Z, W, 0.16, Hh, cer, 0.018, True)
    blok(P, x - 0.05, -0.12, z - 0.05, w + 0.10, 0.20, 0.07, cer, 0.02, True)
    if saksi:
        blok(P, x + 0.02, -0.22, z - 0.02, w - 0.04, 0.16, 0.13, AHSAP2, 0.02)
        for i in range(3):
            kure3(P, x + w * (i + 0.5) / 3, -0.14, z + 0.15, 0.085, saksi if i % 2 == 0 else '#ffffff', 8, 5)
    P.M = e


def kapi(P, nx, ny, a0, a1, r1, r, cer=KREM, z0=0.13, cift=False):
    e = P.M
    P.M = e @ yuzde(P, nx, ny, 'on')
    x, w, h, c = a0 * U, (a1 - a0) * U, r1 * H, 0.085
    blok(P, x, 0.06, z0, w, 0.10, h, r, 0.015, True)
    for i in range(2):                                # kapı aynaları / kanatlar
        ww = (w - 2 * c) / 2
        X = x + c + i * ww
        blok(P, X + 0.02, 0.02, z0 + 0.03, ww - 0.04, 0.08, h - c - 0.05, r, 0.02)
        blok(P, X + 0.07, -0.005, z0 + h * 0.52, ww - 0.14, 0.05, h * 0.26, CAM, 0.012, True)
        kure3(P, x + w / 2 + (0.06 if i else -0.06), -0.02, z0 + h * 0.40, 0.032, RENK['yellow'], 8, 5)
    for (X, Z, W, Hh) in ((x, z0, c, h), (x + w - c, z0, c, h), (x, z0 + h - c, w, c)):
        blok(P, X, -0.05, Z, W, 0.18, Hh, cer, 0.022, True)
    P.M = e


def besik(P, x0, x1, y0, y1, z, yuk, r, duv, sac=0.18, sira=4, r2=None):
    """Beşik çatı: mahya x boyunca; kiremitler eğimli bloklar. duv: iki uçtaki üçgen duvar rengi."""
    ym, yari = (y0 + y1) / 2, (y1 - y0) / 2
    for s in (0, 1):                                  # üçgen alınlıklar
        e = P.M
        X = x0 + 0.10 if s == 0 else x1 - 0.10
        P.M = e @ yer(X, ym, z, rz=-90 if s == 0 else 90)
        prizma(P, [(-yari + 0.02, 0), (yari - 0.02, 0), (0, yuk)], -0.02, 0.18, duv, 0.02, sabit=True)
        P.M = e
    egim = math.degrees(math.atan2(yuk, yari))
    boy = math.hypot(yuk, yari) + sac
    adim, n = boy / sira, max(2, round((x1 - x0 + 2 * sac * 0.6) / (2 * U)))
    X0, gen = x0 - sac * 0.6, (x1 - x0 + 1.2 * sac)
    for yon in (1, -1):
        e = P.M
        P.M = e @ yer(0, ym, z + yuk, rz=0 if yon > 0 else 180) @ yer(0, 0, 0, rx=egim)
        for i in range(sira):                         # yerel: -y aşağı doğru
            kes = [0] + [(j + (0.5 if i % 2 else 0)) * gen / n for j in range(1 if i % 2 == 0 else 0, n + (0 if i % 2 == 0 else 1))] + [gen]
            kes = sorted(set(round(min(gen, max(0, q)), 4) for q in kes))
            for a, b in zip(kes, kes[1:]):
                X = X0 + a if yon > 0 else -(X0 + b)
                blok(P, X, -(i + 1) * adim - 0.04, 0.02 + 0.035 * (1 if i % 2 else 0), b - a, adim + 0.06, 0.13, r2 if r2 and i % 2 else r, 0.032)
        P.M = e
    n = round(gen / (2 * U))
    for i in range(n):                                # mahya
        w = gen / n
        blok(P, X0 + i * w, ym - 0.17, z + yuk + 0.02, w, 0.34, 0.20, r, 0.04)
        for k in (0.25, 0.75):
            dugme(P, X0 + (i + k) * w, ym, z + yuk + 0.22, r, 0.10, 0.07)


def duz_cati(P, nx, ny, z, r, kor, bos=()):
    """Düz çatı: düğmeli plaka + kenar korkuluğu. bos: düğmesiz bırakılan (x, y, yarıçap)"""
    w, d = nx * U, ny * U
    blok(P, -w / 2 + 0.05, -d / 2 + 0.05, z - 0.03, w - 0.10, d - 0.10, 0.16, r, 0.02)
    for i in range(1, nx - 1):
        for j in range(1, ny - 1):
            X, Y = (i + 0.5) * U - w / 2, (j + 0.5) * U - d / 2
            if not any(math.hypot(X - bx, Y - by) < br for bx, by, br in bos):
                dugme(P, X, Y, z + 0.13, r)
    for (x, y, ww, dd) in ((-w / 2 - 0.06, -d / 2 - 0.06, w + 0.12, 0.30), (-w / 2 - 0.06, d / 2 - 0.24, w + 0.12, 0.30), (-w / 2 - 0.06, -d / 2 + 0.24, 0.30, d - 0.48), (w / 2 - 0.24, -d / 2 + 0.24, 0.30, d - 0.48)):
        blok(P, x, y, z, ww, dd, 0.30, kor, 0.045, True)


def yildiz5(R, r, n=5, mz=0.0):
    return [((R if k % 2 == 0 else r) * math.cos(math.pi / 2 + math.pi * k / n), mz + (R if k % 2 == 0 else r) * math.sin(math.pi / 2 + math.pi * k / n)) for k in range(2 * n)]


def kalp2(k, n=28):
    return [(k * 0.0625 * 16 * math.sin(t) ** 3, k * 0.0625 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in (2 * math.pi * i / n for i in range(n))]


def daire2(r, n=24):
    return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def saksi_agac(P, x, y, z, k=1.0):
    torna(P, x, y, z, [(0.11 * k, 0), (0.15 * k, 0.20 * k), (0.12 * k, 0.21 * k), (0, 0.21 * k)], AHSAP2, 10)
    kure3(P, x, y, z + 0.40 * k, 0.22 * k, '#3fae4c', 10, 7, '#86d65f')


# Her bina: (adı, taban ölçüsü w x d, [kat parçaları]) döndürür
def okul():
    r, m, nx, ny = RENK['red'], RENK['blue'], 9, 7
    L = [Parca(10 + i) for i in range(6)]
    taban(L[0], 4.5, 3.9)
    blok(L[0], -0.62, -1.95, 0.13, 1.24, 0.60, 0.05, '#c9b99c', 0.02)
    AC = [('on', 3, 6, 0, 3), ('on', 1, 2.5, 2, 4), ('on', 6.5, 8, 2, 4), ('sag', 2, 5, 2, 4), ('sol', 2, 5, 2, 4)]
    kose = lambda x, y, k: L[0] if k < 2 or (k == 2 and y > 3.5) or (k == 3 and x < 3 and y > 5) else L[1] if k < 4 else L[2]
    duvar(kose, nx, ny, 0, 6, lambda k: KREM if k == 5 else r, AC)
    for x, y in ((0.5, 0.5), (1.5, 0.5), (2.5, 0.5), (6.5, 0.5), (7.5, 0.5), (8.5, 0.5), (0.5, 1.5), (0.5, 2.5), (8.5, 1.5), (8.5, 2.5)):
        dugme(L[0], (x - nx / 2) * U, (y - ny / 2) * U, 0.13 + 2 * H, r)
    pencere(L[1], nx, ny, 'on', 1, 2.5, 2, 4, saksi=RENK['yellow'])
    pencere(L[1], nx, ny, 'on', 6.5, 8, 2, 4, saksi=RENK['yellow'])
    pencere(L[1], nx, ny, 'sag', 2, 5, 2, 4)
    pencere(L[1], nx, ny, 'sol', 2, 5, 2, 4)
    kapi(L[1], nx, ny, 3, 6, 3, m)
    z = 0.13 + 6 * H
    besik(L[3], -nx / 2 * U, nx / 2 * U, -ny / 2 * U, ny / 2 * U, z, 1.05, m, r, r2='#2a80cc')
    # saat kulesi: girişin üstünde
    t = L[4]
    blok(t, -0.62, -1.62, z - 0.34, 1.24, 1.10, 1.50, KREM, 0.04)
    for k in range(3):
        blok(t, -0.66, -1.66, z - 0.36 + k * 0.62, 1.32, 1.18, 0.13, r, 0.03)
    prizma_yaz = t.M
    t.M = yer(0, -1.64, z + 0.55)
    prizma(t, daire2(0.40), -0.10, 0.06, m, 0.03)
    prizma(t, daire2(0.32), -0.13, -0.05, '#ffffff', 0.01, sabit=True)
    cubuk(t, (0, -0.15, 0), (0, -0.15, 0.22), 0.028, RENK['black'], 6)
    cubuk(t, (0, -0.15, 0), (0.15, -0.15, -0.05), 0.028, RENK['black'], 6)
    kure3(t, 0, -0.15, 0, 0.05, r, 8, 5)
    t.M = prizma_yaz
    c = L[5]
    torna(c, 0, -1.07, z + 1.16, [(0.98, 0), (0.98, 0.07), (0.10, 0.80), (0, 0.80)], m, 4, sabit=True, r2='#56b0f5')
    torna(c, 0, -1.07, z + 1.90, [(0.12, 0), (0.12, 0.10), (0, 0.10)], KREM, 10)
    c.M = yer(0, -1.07, z + 2.20)
    prizma(c, yildiz5(0.27, 0.125), -0.07, 0.07, RENK['yellow'], 0.03, sabit=True)
    c.M = yer()
    cubuk(c, (2.05, -1.72, 0.13), (2.05, -1.72, 3.0), 0.045, '#ffffff', 8)   # bayrak direği
    kure3(c, 2.05, -1.72, 3.02, 0.075, RENK['yellow'], 8, 6)
    n = 6
    V = [(2.05 - 0.85 * i / n, -1.72 + 0.07 * math.sin(i * 1.3), 2.94 - q * 0.50) for i in range(n + 1) for q in (0, 1)]
    for yon in (1, -1):
        c.ekle([(q[0], q[1] + (0 if yon > 0 else 0.03), q[2]) for q in V], [(0, -yon, 0)] * len(V), [((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) if yon < 0 else (2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)) for i in range(n)], lin(RENK['orange']))
    return 4.5, 3.9, L


def hastane():
    w, r, nx, ny = RENK['white'], RENK['red'], 9, 7
    L = [Parca(30 + i, 0.02) for i in range(6)]
    taban(L[0], 4.5, 3.9, '#cfd8dc')
    blok(L[0], -0.62, -1.95, 0.13, 1.24, 0.60, 0.05, '#b8c4ca', 0.02)
    AC = [('on', 3, 6, 0, 3), ('on', 1, 2.5, 1, 3), ('on', 6.5, 8, 1, 3), ('on', 1, 2.5, 4, 6), ('on', 6.5, 8, 4, 6), ('sag', 2, 5, 1, 3), ('sol', 2, 5, 1, 3), ('sag', 2, 5, 4, 6), ('sol', 2, 5, 4, 6)]
    kose = lambda x, y, k: L[0] if k < 1 or (k < 3 and y > 3.5) or (k == 3 and x > 6 and y > 5) else L[1] if k < 4 else L[2]
    duvar(kose, nx, ny, 0, 7, lambda k: r if k == 3 else w, AC)
    for x in range(9):
        if not 3 <= x < 6:
            dugme(L[0], (x + 0.5 - nx / 2) * U, (0.5 - ny / 2) * U, 0.13 + H, w)
    for y_ in ('on',):
        for a in ((1, 2.5), (6.5, 8)):
            pencere(L[1], nx, ny, y_, *a, 1, 3, '#ffffff')
            pencere(L[2], nx, ny, y_, *a, 4, 6, '#ffffff')
    for y_ in ('sag', 'sol'):
        pencere(L[1], nx, ny, y_, 2, 5, 1, 3, '#ffffff')
        pencere(L[2], nx, ny, y_, 2, 5, 4, 6, '#ffffff')
    kapi(L[1], nx, ny, 3, 6, 3, '#58b9dc', '#ffffff')
    z = 0.13 + 7 * H
    duz_cati(L[3], nx, ny, z, '#dfe6e9', r, [(0, 0, 1.05)])
    t = L[4]                                          # girişin saçağı + kalp tabelası
    blok(t, -0.85, -2.02, 0.13 + 3 * H + 0.04, 1.70, 0.72, 0.13, r, 0.035)
    for i in range(4):
        dugme(t, -0.6 + 0.4 * i, -1.80, 0.13 + 3 * H + 0.17, r)
    for x in (-0.76, 0.76):
        cubuk(t, (x, -1.92, 0.13), (x, -1.92, 0.13 + 3 * H + 0.05), 0.05, '#ffffff', 8)
    t.M = yer(0, -1.42, 0.13 + 5.15 * H)
    prizma(t, [(-0.56, -0.50), (0.56, -0.50), (0.56, 0.50), (-0.56, 0.50)], -0.10, 0.03, '#ffffff', 0.03, sabit=True)
    prizma(t, kalp2(0.38), -0.19, -0.08, r, 0.035, merkez=(0, 0.02), sabit=True)
    t.M = yer()
    c = L[5]                                          # çatıda yuvarlak pist + kocaman kalp
    torna(c, 0, 0, z + 0.12, [(1.02, 0), (1.02, 0.07), (0.98, 0.10), (0, 0.10)], '#ffffff', 28, sabit=True)
    torna(c, 0, 0, z + 0.13, [(0.88, 0), (0.88, 0.105), (0, 0.105)], '#58b9dc', 28, sabit=True)
    c.M = yer(0, -0.02, z + 0.24, rx=-90)
    prizma(c, kalp2(0.66), -0.16, 0.02, r, 0.05, merkez=(0, 0.02), sabit=True)
    c.M = yer()
    for x in (-1.95, 1.95):
        saksi_agac(c, x, -1.62, 0.13)
    return 4.5, 3.9, L


def itfaiye():
    r, s, nx, ny = '#dc3b2f', RENK['yellow'], 10, 6
    L = [Parca(50 + i) for i in range(6)]
    taban(L[0], 4.9, 4.1, '#c3c9cd')
    for x in (-1.0, 0.8):
        blok(L[0], x - 0.62, -2.04, 0.125, 1.24, 0.90, 0.03, '#aeb6bb', 0.01)
    AC = [('on', 1, 4.5, 0, 4), ('on', 5.5, 9, 0, 4), ('sol', 1.5, 4.5, 2, 4)]
    kay = 0.0
    kose = lambda x, y, k: L[0] if k < 2 or (k == 2 and y > 3) else L[1] if k < 4 else L[2]
    for p in L:
        p.M = yer(0, 0.30, 0)
    duvar(kose, nx, ny, 0, 6, lambda k: s if k == 4 else r, AC)
    for x in (0.5, 5.0, 9.5):
        dugme(L[0], (x - nx / 2) * U, (0.5 - ny / 2) * U, 0.13 + 2 * H, r)
    for y in (1.5, 2.5):
        for x in (0.5, 9.5):
            dugme(L[0], (x - nx / 2) * U, (y - ny / 2) * U, 0.13 + 2 * H, r)
    pencere(L[1], nx, ny, 'sol', 1.5, 4.5, 2, 4)
    e = L[1].M
    L[1].M = e @ yuzde(L[1], nx, ny, 'on')
    for a in (1, 5.5):                                # kepenkler: soldaki yarı açık
        x, w = a * U, 3.5 * U
        for k in range(8):
            if a == 1 and k < 5:
                continue
            blok(L[1], x + 0.03, 0.10, 0.13 + k * 0.18, w - 0.06, 0.09, 0.175, '#f6efe2', 0.025)
        for (X, Z, W, Hh) in ((x - 0.02, 0.13, 0.11, 4 * H), (x + w - 0.09, 0.13, 0.11, 4 * H), (x - 0.02, 0.13 + 4 * H - 0.10, w + 0.04, 0.11)):
            blok(L[1], X, -0.05, Z, W, 0.18, Hh, s, 0.025, True)
    blok(L[1], 1 * U + 0.05, 0.42, 0.13, 3.4 * U, 0.05, 3.2 * H, '#4a3a38', 0.01, True)
    L[1].M = e
    z = 0.13 + 6 * H
    duz_cati(L[3], nx, ny, z, RENK['gray'], r, [(1.15, 0.35, 0.85)])
    t = L[4]                                          # kule
    blok(t, 0.62, -0.18, z + 0.02, 1.14, 1.14, 0.95, r, 0.04)
    blok(t, 0.56, -0.24, z + 0.90, 1.26, 1.26, 0.16, s, 0.035)
    for x in (0.70, 1.68):
        for y in (-0.10, 0.88):
            cubuk(t, (x, y, z + 1.02), (x, y, z + 1.62), 0.055, '#ffffff', 8)
    torna(t, 1.19, 0.39, z + 1.20, [(0.24, 0), (0.22, 0.05), (0.15, 0.24), (0.06, 0.33), (0, 0.33)], '#ffd34d', 14)
    torna(t, 1.19, 0.39, z + 1.58, [(1.0, 0), (1.0, 0.07), (0.08, 0.66), (0, 0.66)], s, 4, sabit=True, r2='#ffe27a')
    kure3(t, 1.19, 0.39, z + 2.28, 0.10, r, 10, 7)
    t.M = t.M @ yer(1.19, -0.20, z + 0.48)
    prizma(t, [(0.27 * math.cos(math.pi / 2 + q), 0.27 * math.sin(math.pi / 2 + q)) for q in (2 * math.pi * k / 6 for k in range(6))], -0.09, 0.02, s, 0.03, sabit=True)
    prizma(t, [(0, 0.17), (-0.10, 0.0), (-0.09, -0.10), (0, -0.16), (0.09, -0.10), (0.10, 0.0)], -0.13, -0.05, '#3fa9e8', 0.02, sabit=True)
    c = L[5]                                          # itfaiye arabası
    c.M = yer(1.05, -1.55, 0.14)
    blok(c, -0.62, -0.42, 0.16, 1.24, 0.66, 0.34, r, 0.05)
    blok(c, -0.62, -0.42, 0.48, 0.50, 0.66, 0.36, r, 0.06)
    blok(c, -0.55, -0.445, 0.54, 0.34, 0.05, 0.22, CAM, 0.02, True)
    blok(c, -0.645, -0.34, 0.54, 0.05, 0.50, 0.22, CAM, 0.02, True)
    blok(c, -0.62, -0.435, 0.26, 1.24, 0.05, 0.08, '#ffffff', 0.015, True)
    for x in (-0.36, 0.36):
        for y in (-0.44, 0.26):
            c.M = yer(1.05 + x, -1.55 + y, 0.14 + 0.16)
            prizma(c, daire2(0.17, 16), -0.07, 0.07, RENK['black'], 0.03)
            prizma(c, daire2(0.08, 10), -0.09, 0.09, '#e8edf0', 0.02)
    c.M = yer(1.05, -1.55, 0.14)
    for y in (-0.30, 0.10):                           # merdiven
        cubuk(c, (-0.10, y, 0.60), (0.72, y, 0.66), 0.035, '#f4f6f7', 6)
    for i in range(5):
        cubuk(c, (0.0 + i * 0.16, -0.30, 0.61 + i * 0.012), (0.0 + i * 0.16, 0.10, 0.61 + i * 0.012), 0.025, '#f4f6f7', 6)
    blok(c, -0.50, -0.26, 0.84, 0.16, 0.34, 0.10, '#41a7f0', 0.03, True)
    return 4.9, 4.1, L


def kutuphane():
    r, o, nx, ny = RENK['brown'], RENK['orange'], 9, 6
    L = [Parca(70 + i) for i in range(6)]
    taban(L[0], 4.6, 4.1, '#e3d3b4')
    for k in range(2):
        blok(L[0], -1.5 + 0.12 * k, -2.0 + 0.2 * k, 0.13 + 0.09 * k, 3.0 - 0.24 * k, 0.9, 0.09, '#f3e6cb', 0.025, True)
    AC = [('on', 3, 6, 0, 4), ('on', 0.99, 2, 2, 4), ('on', 7, 8.01, 2, 4), ('sag', 1.5, 4.5, 2, 4), ('sol', 1.5, 4.5, 2, 4)]
    kose = lambda x, y, k: L[0] if k < 2 or (k == 2 and y > 3) or (k == 3 and x > 6 and y > 4) else L[1] if k < 4 else L[2]
    for p in L:
        p.M = yer(0, 0.35, 0)
    duvar(kose, nx, ny, 0, 6, lambda k: '#b87d50' if k == 5 else r, AC)
    for x in (0.5, 1.5, 2.5, 6.5, 7.5, 8.5):
        dugme(L[0], (x - nx / 2) * U, (0.5 - ny / 2) * U, 0.13 + 2 * H, r)
    pencere(L[1], nx, ny, 'on', 1, 2, 2, 4)
    pencere(L[1], nx, ny, 'on', 7, 8, 2, 4)
    pencere(L[1], nx, ny, 'sag', 1.5, 4.5, 2, 4)
    pencere(L[1], nx, ny, 'sol', 1.5, 4.5, 2, 4)
    kapi(L[1], nx, ny, 3, 6, 4, o)
    z = 0.13 + 6 * H
    besik(L[3], -nx / 2 * U, nx / 2 * U, -ny / 2 * U, ny / 2 * U, z, 0.95, o, r, r2='#f58220')
    t = L[4]                                          # sütunlu giriş
    t.M = yer()
    for x in (-1.18, -0.42, 0.42, 1.18):
        torna(t, x, -1.52, 0.30, [(0.17, 0), (0.17, 0.08), (0.12, 0.12), (0.11, 1.62), (0.17, 1.68), (0.17, 1.78), (0, 1.78)], KREM, 14, sabit=True)
    blok(t, -1.45, -1.80, 2.06, 2.90, 1.05, 0.17, KREM, 0.04, True)
    t.M = yer(0, -1.62, 2.23)
    prizma(t, [(-1.40, 0), (1.40, 0), (0, 0.72)], -0.14, 0.80, o, 0.04, sabit=True)
    prizma(t, yildiz5(0.20, 0.09, mz=0.25), -0.20, -0.12, '#fff1d6', 0.02, merkez=(0, 0.25), sabit=True)
    c = L[5]                                          # çatıda açık kitap, kapının iki yanında kitap yığını
    for yon in (-1, 1):
        c.M = yer(0, 0.10, z + 1.42, rx=38) @ yer(0, 0, 0, ry=-13 * yon)
        blok(c, 0.0 if yon > 0 else -0.92, -0.60, 0.0, 0.92, 1.20, 0.09, RENK['blue'], 0.03, True)
        blok(c, 0.03 if yon > 0 else -0.87, -0.54, 0.08, 0.84, 1.08, 0.12, '#fffaf0', 0.05, True)
        for i in range(4):
            blok(c, 0.16 if yon > 0 else -0.76, -0.40 + 0.24 * i, 0.195, 0.60 - 0.14 * (i == 0), 0.07, 0.02, '#c9b99c', 0.008, True)
    for x, R_ in ((-1.95, (RENK['red'], RENK['green'], RENK['yellow'])), (1.95, (RENK['blue'], RENK['orange'], RENK['green']))):
        for i, q in enumerate(R_):
            c.M = yer(x, -1.55, 0.13 + 0.17 * i, rz=(-14, 9, -4)[i])
            blok(c, -0.25, -0.33, 0, 0.50, 0.66, 0.05, q, 0.015, True)
            blok(c, -0.22, -0.31, 0.04, 0.45, 0.62, 0.09, '#fffaf0', 0.01, True)
            blok(c, -0.25, -0.33, 0.12, 0.50, 0.66, 0.05, q, 0.015, True)
            blok(c, -0.26, -0.33, 0.0, 0.06, 0.66, 0.17, q, 0.02, True)
    return 4.6, 4.1, L


def park():
    g, s, m = RENK['green'], RENK['yellow'], RENK['blue']
    L = [Parca(90 + i) for i in range(6)]
    P = L[0]
    blok(P, -2.4, -2.1, 0, 4.8, 4.2, 0.14, g, 0.05)
    for i in range(12):
        for j in range(10):
            if i in (0, 11) or j in (0,) or (j == 9 and i % 2 == 0):
                dugme(P, -2.2 + 0.4 * i, -1.8 + 0.4 * j - 0.1, 0.14, g)
    blok(P, -0.45, -2.05, 0.13, 0.9, 2.3, 0.04, '#f2dfae', 0.02, True)
    for x in (-2.32, 2.16):                           # yarım çit
        for k in range(5):
            blok(P, x, -1.2 + k * 0.62, 0.14, 0.16, 0.16, 0.44, '#ffffff', 0.04, True)
        blok(P, x + 0.04, -1.2, 0.36, 0.08, 2.64, 0.09, '#ffffff', 0.02, True)
    a = L[1]                                          # kaydırak
    a.M = yer(-1.42, -0.35, 0.14)
    for x in (-0.30, 0.30):
        for y in (0.25, 0.85):
            cubuk(a, (x, y, 0), (x, y, 1.30), 0.05, m, 8)
    blok(a, -0.36, 0.18, 0.84, 0.72, 0.74, 0.09, s, 0.03, True)
    for i in range(4):
        cubuk(a, (-0.26, 0.90 + 0.02, 0.18 + 0.19 * i), (0.26, 0.92, 0.18 + 0.19 * i), 0.035, m, 6)
    torna(a, 0, 0.55, 1.28, [(0.62, 0), (0.62, 0.05), (0.06, 0.42), (0, 0.42)], RENK['red'], 4, sabit=True, r2='#ff7a5c')
    N = [(0.22, 0.86), (-0.10, 0.80), (-0.45, 0.52), (-0.80, 0.20), (-1.12, 0.07), (-1.36, 0.06)]
    for (y0, z0), (y1, z1) in zip(N, N[1:]):
        k = math.hypot(y1 - y0, z1 - z0)
        e = a.M
        a.M = e @ yer(0, y0, z0, rx=math.degrees(math.atan2(z0 - z1, y0 - y1)))
        blok(a, -0.27, -k - 0.02, 0, 0.54, k + 0.04, 0.05, s, 0.015, True)
        for x in (-0.31, 0.25):
            blok(a, x, -k - 0.02, 0, 0.06, k + 0.04, 0.15, '#ffb01f', 0.02, True)
        a.M = e
    b = L[2]                                          # ağaç + bank
    disk_agac(b, 1.66, -1.10, 0.14, 0.80)
    b.M = yer(1.35, -0.30, 0.14, rz=-62)
    for x in (-0.42, 0.34):
        blok(b, x, 0, 0, 0.08, 0.34, 0.24, RENK['gray'], 0.02)
    for y in (0.0, 0.12, 0.24):
        blok(b, -0.52, y, 0.24, 1.04, 0.10, 0.05, AHSAP, 0.02)
    for q in (0.40, 0.54):
        blok(b, -0.52, 0.35, q, 1.04, 0.05, 0.10, AHSAP, 0.02)
    for x in (-0.42, 0.34):
        blok(b, x, 0.36, 0.2, 0.08, 0.06, 0.42, RENK['gray'], 0.02)
    b.M = yer()
    c = L[3]                                          # dönme dolabın ayağı
    for y in (0.62, 1.62):
        for x in (-0.95, 0.95):
            cubuk(c, (x + 0.35, y, 0.14), (0.35, y, 2.12), 0.085, m, 10)
        kure3(c, 0.35, y, 2.12, 0.17, s, 12, 8)
        blok(c, -0.78, y - 0.14, 0.13, 0.36, 0.28, 0.12, m, 0.03, True)
        blok(c, 1.12, y - 0.14, 0.13, 0.36, 0.28, 0.12, m, 0.03, True)
    d = L[4]                                          # çark: kendi merkezinde (oyun döndürür) → düğüm adı park_cark
    for y in (-0.36, 0.36):
        n = 24
        for i in range(n):
            q0, q1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            cubuk(d, (1.38 * math.cos(q0), y, 1.38 * math.sin(q0)), (1.38 * math.cos(q1), y, 1.38 * math.sin(q1)), 0.055, s, 6, uc=False)
        for i in range(8):
            q = math.pi * 2 * i / 8
            cubuk(d, (0, y, 0), (1.36 * math.cos(q), y, 1.36 * math.sin(q)), 0.035, '#ffffff', 6, uc=False)
    cubuk(d, (0, -0.52, 0), (0, 0.52, 0), 0.10, RENK['red'], 10)
    k = L[5]                                          # kabin: tek kopya; oyun 8 tane asar → park_kabin
    R_ = '#ffffff'
    torna(k, 0, 0, -0.44, [(0.16, 0), (0.22, 0.05), (0.23, 0.20), (0.20, 0.22), (0, 0.16)], R_, 12, sabit=True)
    for q in range(4):
        x, y = 0.18 * math.cos(math.pi / 4 + q * math.pi / 2), 0.18 * math.sin(math.pi / 4 + q * math.pi / 2)
        cubuk(k, (x, y, -0.26), (x * 0.9, y * 0.9, -0.05), 0.018, '#ffffff', 5)
    torna(k, 0, 0, -0.06, [(0.27, 0), (0.26, 0.04), (0.05, 0.16), (0, 0.16)], R_, 12, sabit=True)
    return 4.8, 4.2, L


def kopru():
    g, s = RENK['gray'], RENK['black']
    L = [Parca(110 + i, 0.06) for i in range(6)]
    P = L[0]                                          # gölet + iki ayak
    torna(P, 0, 0, 0, [(2.62, 0), (2.62, 0.10), (2.52, 0.16), (2.34, 0.16), (2.28, 0.10)], '#d8cdb6', 40)
    torna(P, 0, 0, 0.0, [(2.30, 0.095), (0, 0.095)], '#3fb4e6', 40, sabit=True)
    for rr, q in ((1.5, 0.55), (0.9, 0.4)):
        torna(P, 0.3, -0.55, 0.0, [(rr, 0.100), (rr - 0.07, 0.101)], '#8fdcf7', 36, sabit=True)
    for x, y, r_ in ((-1.25, -1.35, 0.24), (1.45, -1.15, 0.28), (0.95, 1.60, 0.24), (-1.55, 1.15, 0.22)):
        torna(P, x, y, 0.10, [(r_, 0), (r_, 0.03), (r_ - 0.03, 0.045), (0, 0.045)], '#49b85a', 12)
        if r_ > 0.23:
            for i in range(6):
                q = 2 * math.pi * i / 6
                kure3(P, x + 0.08 * math.cos(q), y + 0.08 * math.sin(q), 0.19, (0.06, 0.06, 0.09), '#ffc3dc', 6, 5)
            kure3(P, x, y, 0.21, 0.05, s and RENK['yellow'], 6, 5)
    R, r, D = 1.95, 1.42, 0.62                        # kemer: dış, iç yarıçap, yarı derinlik
    n, z0 = 11, -0.42
    for i in range(n):
        q0, q1 = math.pi * (0.065 + 0.87 * i / n), math.pi * (0.065 + 0.87 * (i + 1) / n)
        T = L[0] if i in (0, 1, n - 1, n - 2, n - 3) else L[1] if i in (2, 3, 4) else L[2]
        T.M = yer(0, 0, z0)
        C_ = [(r * math.cos(q0), r * math.sin(q0)), (R * math.cos(q0), R * math.sin(q0)), (R * math.cos(q1), R * math.sin(q1)), (r * math.cos(q1), r * math.sin(q1))]
        prizma(T, C_, -D, D, g if i % 2 else '#b3bec8', 0.035)
        T.M = yer()
    n = 14                                            # yürüyüş yolu: kemerin üstünde kavisli plakalar, iki yana iner
    def yol_z(x):
        return z0 + 0.02 + math.sqrt(max(0.0, (R + 0.02) ** 2 - x * x)) if abs(x) < 1.55 else None
    X = [-2.60 + 5.20 * i / n for i in range(n + 1)]
    Z = []
    for x in X:
        u = min(1, abs(x) / 2.6)
        Z.append(0.16 + (1.50 - 0.16) * (0.5 + 0.5 * math.cos(math.pi * u ** 1.15)))
    for i in range(n):
        T = L[3]
        a = math.degrees(math.atan2(Z[i + 1] - Z[i], X[i + 1] - X[i]))
        k = math.hypot(Z[i + 1] - Z[i], X[i + 1] - X[i])
        T.M = yer(X[i], 0, Z[i], ry=-a)
        blok(T, 0, -0.70, -0.03, k + 0.012, 1.40, 0.13, '#cdd5dc' if i % 2 else '#bcc6cf', 0.03)
        T.M = yer()
    for y in (-0.70, 0.70):
        for i in range(0, n + 1):
            cubuk(L[4], (X[i] * 0.985, y, Z[i] + 0.02), (X[i] * 0.985, y, Z[i] + 0.50), 0.045 if i % 2 else 0.06, s, 7, uc=False)
        for i in range(n):
            cubuk(L[4], (X[i] * 0.985, y, Z[i] + 0.50), (X[i + 1] * 0.985, y, Z[i + 1] + 0.50), 0.05, s, 7, uc=i in (0, n - 1))
    c = L[5]                                          # fenerler + ördek
    for x in (-2.55, 2.55):
        for y in (-0.70, 0.70):
            cubuk(c, (x, y, 0.1), (x, y, 1.15), 0.06, s, 8)
            torna(c, x, y, 1.13, [(0.10, 0), (0.15, 0.06), (0.15, 0.26), (0, 0.26)], '#ffe58a', 10, sabit=True)
            torna(c, x, y, 1.38, [(0.21, 0), (0.05, 0.13), (0, 0.13)], s, 10)
    c.M = yer(0.25, -1.45, 0.12, rz=-35)
    kure3(c, 0, 0, 0.12, (0.27, 0.19, 0.16), '#ffd23c', 12, 8)
    kure3(c, 0.20, 0, 0.35, 0.145, '#ffd23c', 12, 8)
    kure3(c, 0.35, 0, 0.33, (0.09, 0.07, 0.035), '#ff8f2b', 8, 5)
    for y in (-0.075, 0.075):
        kure3(c, 0.305, y, 0.39, 0.026, '#2a1712', 6, 5)
    return 5.2, 4.0, L


BINA = {'okul': okul, 'hastane': hastane, 'itfaiye': itfaiye, 'kutuphane': kutuphane, 'park': park, 'kopru': kopru}


# ---------------------------------------------------------------- çevre
def disk_agac(P, x, y, z, k=1.0, r='#3fae4c', r2='#8ad864'):
    """Üst üste yuvarlak plakalardan ağaç; tepesinde düğme."""
    e = P.M
    P.M = e @ yer(x, y, z, k=k)
    torna(P, 0, 0, 0, [(0.25, 0), (0.17, 0.12), (0.15, 0.75), (0, 0.75)], AHSAP2, 10)
    a, b = lin(r), lin(r2)
    for i, (rr, zz, h) in enumerate(((0.62, 0.62, 0.40), (0.78, 1.00, 0.44), (0.60, 1.42, 0.40), (0.36, 1.80, 0.32))):
        c = tuple(p + (q - p) * i / 3 for p, q in zip(a, b))
        torna(P, 0.03 * (-1) ** i, 0, zz, [(rr - 0.10, 0), (rr, 0.09), (rr, h - 0.11), (rr - 0.04, h - 0.03), (rr - 0.12, h), (0, h)], c, 18)
    dugme(P, 0, 0, 2.12, tuple(b), 0.15, 0.10, 12)
    P.M = e


def cevre():
    A = {}
    p = A['agac_a'] = Parca(201)
    disk_agac(p, 0, 0, 0)
    p = A['agac_b'] = Parca(202)                      # çam
    torna(p, 0, 0, 0, [(0.22, 0), (0.16, 0.10), (0.15, 0.55), (0, 0.55)], AHSAP2, 10)
    for i, (rr, zz, h) in enumerate(((0.82, 0.42, 0.74), (0.66, 0.92, 0.70), (0.49, 1.40, 0.64), (0.31, 1.84, 0.56))):
        torna(p, 0, 0, zz, [(rr - 0.10, 0), (rr, 0.07), (rr - 0.02, 0.13), (0.10, h), (0, h)], ('#23885a', '#2b9a62', '#36ac69', '#4cc07a')[i], 16)
    dugme(p, 0, 0, 2.36, '#4cc07a', 0.09, 0.10, 10)
    p = A['agac_c'] = Parca(203)                      # meyve ağacı
    disk_agac(p, 0, 0, 0, 0.86, '#6fbf3a', '#c3e86a')
    for i in range(7):
        q, rr, zz = 2.4 * i, (0.66, 0.54, 0.52)[i % 3], (1.10, 1.42, 0.80)[i % 3]
        kure3(p, rr * math.cos(q), rr * math.sin(q), zz, 0.095, RENK['red'], 8, 6)
    p = A['cali'] = Parca(204)
    for x, y, rr, h in ((-0.22, 0.05, 0.30, 0.36), (0.24, 0.0, 0.27, 0.30), (0.02, -0.14, 0.24, 0.24)):
        torna(p, x, y, 0, [(rr - 0.04, 0), (rr, 0.07), (rr, h - 0.09), (rr - 0.09, h), (0, h)], '#4fb552', 14, r2='#86d65f')
        dugme(p, x, y, h, '#86d65f', 0.10, 0.06, 10)
    for ad, r in (('cicek_a', '#ff6b8f'), ('cicek_b', '#ffd23c'), ('cicek_c', '#ffffff')):
        p = A[ad] = Parca(205)
        for (x, y, h) in ((0, 0, 0.30), (0.20, 0.12, 0.22), (-0.17, 0.13, 0.24)):
            cubuk(p, (x, y, 0), (x, y, h), 0.022, '#3fae4c', 5)
            for i in range(5):
                q = 2 * math.pi * i / 5
                kure3(p, x + 0.062 * math.cos(q), y + 0.062 * math.sin(q), h, (0.05, 0.05, 0.03), r, 6, 4)
            kure3(p, x, y, h + 0.015, 0.038, '#ffb01f' if r != '#ffd23c' else '#ff8f2b', 6, 4)
        torna(p, 0.1, -0.1, 0, [(0.05, 0), (0.09, 0.02), (0, 0.10)], '#5cc24e', 6)
    p = A['tas'] = Parca(206)
    blok(p, -0.32, -0.24, 0, 0.62, 0.48, 0.26, '#aab4bd', 0.07)
    blok(p, -0.22, -0.14, 0.24, 0.38, 0.34, 0.20, '#bcc6ce', 0.06)
    blok(p, 0.20, -0.36, 0, 0.30, 0.28, 0.17, '#98a3ad', 0.05)
    dugme(p, -0.03, 0.03, 0.44, '#bcc6ce', 0.09, 0.06)
    p = A['lamba'] = Parca(207)
    torna(p, 0, 0, 0, [(0.17, 0), (0.17, 0.07), (0.07, 0.14), (0.055, 1.55), (0, 1.55)], RENK['black'], 10)
    torna(p, 0, 0, 1.53, [(0.10, 0), (0.17, 0.07), (0.17, 0.30), (0, 0.30)], '#ffe99a', 12, sabit=True)
    torna(p, 0, 0, 1.82, [(0.24, 0), (0.24, 0.03), (0.06, 0.16), (0, 0.16)], RENK['black'], 12)
    p = A['cit'] = Parca(208)                         # 2 birimlik çit; oyun alanının kenarı
    for x in (-0.80, -0.27, 0.27, 0.80):
        blok(p, x - 0.15, -0.055, 0, 0.30, 0.11, 0.56, '#fffaf0', 0.035, True)
        p.M = yer(x, 0, 0.56)
        prizma(p, [(-0.15, -0.01), (0.15, -0.01), (0, 0.13)], -0.055, 0.055, '#fffaf0', 0.02, sabit=True)
        p.M = yer()
    for z in (0.16, 0.38):
        blok(p, -1.0, 0.045, z, 2.0, 0.06, 0.09, '#f1e2c8', 0.02, True)
    p = A['kaldirim'] = Parca(209)                    # 1 birimlik yol kenarı
    blok(p, -0.49, -0.11, -0.02, 0.98, 0.22, 0.12, '#e9ddc4', 0.035, True)
    p = A['parca'] = Parca(210)                       # toplanan blok (beyaz; oyun boyar)
    blok(p, -0.36, -0.36, 0, 0.72, 0.72, 0.36, '#ffffff', 0.045, True)
    for x in (-0.18, 0.18):
        for y in (-0.18, 0.18):
            dugme(p, x, y, 0.36, '#ffffff', 0.115, 0.085, 14)
    p = A['iskele'] = Parca(211)                      # tamir bekleyen binanın yanındaki ahşap iskele
    for x in (-0.55, 0.55):
        for y in (-0.22, 0.22):
            cubuk(p, (x, y, 0), (x, y, 2.35), 0.05, AHSAP2, 7)
    for z in (0.85, 1.70):
        for i in range(3):
            blok(p, -0.68, -0.27 + 0.18 * i, z, 1.36, 0.17, 0.06, AHSAP, 0.02)
        cubuk(p, (-0.55, -0.24, z + 0.32), (0.55, -0.24, z + 0.32), 0.035, AHSAP2, 6)
    cubuk(p, (-0.55, 0.22, 0.05), (0.55, 0.22, 0.82), 0.03, AHSAP2, 6)
    cubuk(p, (0.55, 0.22, 0.90), (-0.55, 0.22, 1.66), 0.03, AHSAP2, 6)
    blok(p, -0.30, -0.12, 0.91, 0.34, 0.26, 0.17, RENK['orange'], 0.03)
    dugme(p, -0.21, 0.0, 1.08, RENK['orange'], 0.06, 0.05)
    dugme(p, -0.05, 0.0, 1.08, RENK['orange'], 0.06, 0.05)
    p = A['bariyer'] = Parca(212)
    for x in (-0.52, 0.52):
        cubuk(p, (x, -0.14, 0), (x, 0, 0.62), 0.04, AHSAP2, 7)
        cubuk(p, (x, 0.14, 0), (x, 0, 0.62), 0.04, AHSAP2, 7)
    for i in range(6):
        blok(p, -0.66 + i * 0.22, -0.055, 0.40, 0.222, 0.08, 0.20, RENK['orange'] if i % 2 == 0 else '#ffffff', 0.02, True)
    p = A['koni'] = Parca(213)
    blok(p, -0.18, -0.18, 0, 0.36, 0.36, 0.06, RENK['orange'], 0.02, True)
    for r0, r1, z0_, z1_, r in ((0.135, 0.105, 0.05, 0.18, RENK['orange']), (0.105, 0.075, 0.18, 0.30, '#ffffff'), (0.075, 0.035, 0.30, 0.46, RENK['orange'])):
        torna(p, 0, 0, 0, [(r0, z0_), (r1, z1_)] + ([(0, z1_)] if r1 < 0.05 else []), r, 12, sabit=True)
    p = A['kasa'] = Parca(214)                        # blok dolu sandık
    for x, y, w, d in ((-0.40, -0.30, 0.80, 0.07), (-0.40, 0.23, 0.80, 0.07), (-0.40, -0.23, 0.07, 0.46), (0.33, -0.23, 0.07, 0.46)):
        for z in (0, 0.17):
            blok(p, x, y, z, w, d, 0.155, AHSAP, 0.02)
    blok(p, -0.34, -0.24, 0.0, 0.68, 0.48, 0.14, AHSAP2, 0.01)
    for x, y, z, a, r in ((-0.18, -0.05, 0.16, 20, 'red'), (0.14, 0.03, 0.18, -25, 'blue'), (-0.02, 0.08, 0.32, 48, 'yellow')):
        p.M = yer(x, y, z, rz=a, rx=8)
        blok(p, -0.13, -0.13, 0, 0.26, 0.26, 0.17, RENK[r], 0.025)
        for q in ((-0.06, -0.06), (0.06, -0.06), (-0.06, 0.06), (0.06, 0.06)):
            dugme(p, *q, 0.17, RENK[r], 0.042, 0.035, 8)
        p.M = yer()
    return A


def bina_kur(ad, bitmis=False):
    """{düğüm adı: Parca} (gölgelenmiş). park'ın çarkı ve kabini kendi merkezlerinde durur."""
    w, d, L = BINA[ad]()
    if ad == 'park':
        dur, cark, kabin = L[:4], L[4], L[5]
        golgele(dur)
        golgele([cark], zemin=False, guc=0.4)
        golgele([kabin], zemin=False, guc=0.4)
        S = {f'park_{i}': p for i, p in enumerate(dur)}
        S['park_cark'], S['park_kabin'] = cark, kabin
        return S
    golgele(L)
    return {f'{ad}_{i}': p for i, p in enumerate(L)}


def modeller():
    S = {}
    for ad in BINA:
        S.update(bina_kur(ad))
    for ad, p in cevre().items():
        golgele([p], guc=0.5 if ad != 'parca' else 0.35, zemin=ad != 'parca')
        S[ad] = p
    glb_yaz(os.path.join(arguman('cikis'), 'kasaba.glb'), S)


# ---------------------------------------------------------------- Zıp: kemikli, gerçek zamanlı
OLCEK = 0.37
ZIP_KEMIK = {}


def zip_model():
    """karakter.py'nin sincabını düşük köşeyle kurar; her parçayı kemiğine bağlar, hareketleri yazar."""
    kayit = []                                        # (nesne, ad, renk tarifi)

    def malz(ad, r, puruz=0.55, r2=None, aralik=(0, 1), nitelik=None, **_):
        return dict(ad=ad, r=lin(r), r2=lin(r2) if r2 else None, aralik=aralik, nitelik=nitelik)

    def seg_kure(b):
        return (30, 20) if b > 0.8 else (18, 12) if b > 0.45 else (12, 8) if b > 0.2 else (8, 5)

    def k_kure(ad, yer_, olcek, mal, ebeveyn=None, rot=(0, 0, 0), sekil=None, seg=0, hal=0):
        s, h = seg_kure(max(olcek) if hasattr(olcek, '__len__') else olcek)
        o = O.kure(ad, yer_, olcek, None, ebeveyn, rot, sekil, s, h)
        kayit.append((o, ad, mal))
        return o

    def k_boru(ad, noktalar, yaricaplar, mal, ebeveyn=None, n=28, seg=20, **a):
        k = max(yaricaplar)
        s = 16 if k > 0.8 else 10 if k > 0.24 else 6
        o = O.boru(ad, noktalar, yaricaplar, None, ebeveyn, n=20 if k > 0.8 else 26 if ad == 'atki' else 8, seg=s, **a)
        kayit.append((o, ad, mal))
        return o
    K.kure, K.boru, K.malzeme = k_kure, k_boru, malz
    K.DONUK = -90                                     # yüzü -y'ye (oyunda +z'ye) bakar
    p = K.poz(ayak_l=(0.05, 0, 0), ayak_r=(0.05, 0, 0), el_l=(0.10, 1.16, 1.02), el_r=(0.10, 1.16, 1.02), atki=0.4, atki_kalk=0.35, agiz='gulus')
    kok = K.sincap('zip', p)
    bpy.context.view_layer.update()

    gov = next(o for o in bpy.data.objects if o.name == 'govde')
    bas = next(o for o in bpy.data.objects if o.name == 'bas')
    W = lambda o, q: (o.matrix_world @ Vector(q)) * OLCEK
    KM = {'kok': ((0, 0, 0), (0, 0, 0.3), None)}
    KM['govde'] = (W(gov, (0, 0, 0.75)), W(gov, (0, 0, 2.0)), 'kok')
    KM['bas'] = (W(gov, (0.10, 0, 2.15)), W(gov, (0.10, 0, 4.0)), 'govde')
    KT = [(-0.55, 0, 0.85), (-1.45, 0, 0.78), (-2.20, 0, 1.55), (-2.25, 0, 2.70), (-1.95, 0, 3.65), (-2.90, 0, 4.25)]
    for i in range(5):
        KM[f'kuyruk{i}'] = (W(gov, KT[i]), W(gov, KT[i + 1]), 'govde' if i == 0 else f'kuyruk{i - 1}')
    for y, s in ((-1, 'l'), (1, 'r')):
        om, el = Vector((0.05, 0.70 * y, 1.92)), Vector((0.10, 1.16 * y, 1.02))
        di = (om + el) / 2 + Vector((-0.14, 0.14 * y, -0.12))
        KM['kol_' + s] = (W(gov, om), W(gov, di), 'govde')
        KM['onkol_' + s] = (W(gov, di), W(gov, el), 'kol_' + s)
        ka, bi = Vector((-0.02, 0.46 * y * 0.92, 0.95)), Vector((-0.05, 0.46 * y, 0.34))
        dz = (ka + bi) / 2 + Vector((0.30, 0.46 * y * 0.12, 0.05))
        KM['bacak_' + s] = (W(kok, ka), W(kok, dz), 'kok')
        KM['baldir_' + s] = (W(kok, dz), W(kok, bi), 'bacak_' + s)
        KM['ayak_' + s] = (W(kok, bi), W(kok, (0.5, 0.46 * y, 0.2)), 'baldir_' + s)
        KM['kulak_' + s] = (W(bas, (-0.12, 0.66 * y, 1.80)), W(bas, (-0.2, 0.8 * y, 3.0)), 'bas')
        KM['goz_' + s] = (W(bas, (1.0, 0.53 * y, 1.17)), W(bas, (1.6, 0.53 * y, 1.17)), 'bas')
    KM['atki'] = (W(gov, (-0.35, -0.85, 2.15)), W(gov, (-1.4, -1.0, 1.6)), 'govde')

    V, F, C, N, AG = [], [], [], [], {}
    yumus = lambda a, b, t: max(0.0, min(1.0, (t - a) / (b - a))) ** 2 * (3 - 2 * max(0.0, min(1.0, (t - a) / (b - a))))
    for o, ad, m in kayit:
        me = o.data
        M = o.matrix_world
        b = len(V)
        yan = 'l' if (M @ Vector((0, 0, 0))).x < 0 else 'r'
        # yan: kolların / kulakların tarafı parça merkezinden
        mer = sum((v.co for v in me.vertices), Vector()) / len(me.vertices)
        yerel_y = (kok.matrix_world.inverted() @ M @ mer).y
        yan = 'l' if yerel_y < 0 else 'r'
        t_ = [q.value for q in me.attributes['t'].data] if 't' in me.attributes else None
        nm = M.to_3x3().inverted().transposed()
        for i, v in enumerate(me.vertices):
            V.append((M @ v.co) * OLCEK)
            N.append((nm @ v.normal).normalized())
            c = m['r']
            if m['r2']:
                q = t_[i] if m['nitelik'] else v.co.z
                a0, a1 = m['aralik']
                u = yumus(a0, a1, q)
                c = tuple(x + (y - x) * u for x, y in zip(m['r'], m['r2']))
            C.append(c)
            if ad == 'kuyruk':
                q = t_[i] * 5
                k = min(4, int(q))
                w = q - k
                gg = [(f'kuyruk{k}', 1.0)] if (k == 4 and w > 0.5) else [(f'kuyruk{k}', 1 - max(0, w - 0.5)), (f'kuyruk{min(4, k + 1)}', max(0, w - 0.5))] if w > 0.5 else [(f'kuyruk{k}', 0.5 + w), (f'kuyruk{k - 1}' if k else 'govde', 0.5 - w)]
            elif ad.startswith('bacak'):
                w = yumus(0.35, 0.65, t_[i])
                gg = [('bacak_' + yan, 1 - w), ('baldir_' + yan, w)]
            elif ad.startswith('kol'):
                w = yumus(0.35, 0.65, t_[i])
                gg = [('kol_' + yan, 1 - w), ('onkol_' + yan, w)]
            elif ad.startswith('ayak'):
                gg = [('ayak_' + yan, 1)]
            elif ad.startswith('el_'):
                gg = [('onkol_' + yan, 1)]
            elif ad in ('kulakdis', 'kulakic', 'puskul'):
                gg = [('kulak_' + yan, 1)]
            elif ad.startswith('goz') or ad.startswith('parlak'):
                gg = [('goz_' + yan, 1)]
            elif ad == 'atkiuc':
                w = yumus(0.0, 0.45, t_[i])
                gg = [('govde', 1 - w), ('atki', w)]
            elif ad in ('gövde', 'karin', 'atki', 'dugum'):
                gg = [('govde', 1)]
            else:
                gg = [('bas', 1)]
            for g, w in gg:
                if w > 0.001:
                    AG.setdefault(g, []).append((b + i, w))
        F += [tuple(b + i for i in f.vertices) for f in me.polygons]

    P = Parca()
    P.v, P.n, P.c, P.f = V, N, C, F
    golgele([P], guc=0.42, uzak=0.7, n=56)
    O.sil(kok)
    me = bpy.data.meshes.new('zip')
    me.from_pydata(P.v, [], P.f)
    a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', [q for c in P.c for q in (*c, 1)])
    me.color_attributes.active_color = a
    me.shade_smooth()
    me.normals_split_custom_set_from_vertices(P.n)
    o = bpy.data.objects.new('zip', me)
    bpy.context.scene.collection.objects.link(o)
    ZM = bpy.data.materials.new('kurk')
    b = ZM.node_tree.nodes.get('Principled BSDF')
    b.inputs['Roughness'].default_value = 0.7
    r = ZM.node_tree.nodes.new('ShaderNodeVertexColor')
    r.layer_name = 'Color'
    ZM.node_tree.links.new(r.outputs[0], b.inputs['Base Color'])
    me.materials.append(ZM)
    for g, L in AG.items():
        vg = o.vertex_groups.new(name=g)
        for i, w in L:
            vg.add([i], w, 'REPLACE')

    ar = bpy.data.armatures.new('iskelet')
    ao = bpy.data.objects.new('iskelet', ar)
    bpy.context.scene.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao
    ao.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for ad, (h, t, e) in KM.items():
        eb = ar.edit_bones.new(ad)
        eb.head, eb.tail = h, t
        if e:
            eb.parent = ar.edit_bones[e]
    bpy.ops.object.mode_set(mode='OBJECT')
    o.parent = ao
    o.modifiers.new('iskelet', 'ARMATURE').object = ao
    zip_hareket(ao)
    return ao, o


def zip_hareket(ao):
    """Hareketler dünya ekseninde yazılır: x sağa (karakterin solu), -y ileri, z yukarı."""
    s = bpy.context.scene
    s.render.fps = 24
    ao.animation_data_create()
    for b in ao.pose.bones:
        b.rotation_mode = 'QUATERNION'

    def yaz(kare, D):
        """D: {kemik: dict(x=, y=, z= derece; yer=(x,y,z); boy=(..))}; olmayan kemik dinlenir."""
        for b in ao.pose.bones:
            d = D.get(b.name, {})
            R = b.bone.matrix_local.to_3x3()
            W = Matrix.Rotation(math.radians(d.get('z', 0)), 3, 'Z') @ Matrix.Rotation(math.radians(d.get('y', 0)), 3, 'Y') @ Matrix.Rotation(math.radians(d.get('x', 0)), 3, 'X')
            b.rotation_quaternion = (R.inverted() @ W @ R).to_quaternion()
            b.location = R.inverted() @ Vector(d.get('yer', (0, 0, 0)))
            b.scale = d.get('boy', (1, 1, 1))
            for k in ('rotation_quaternion', 'location', 'scale'):
                b.keyframe_insert(k, frame=kare)

    def hareket(ad, n, f):
        a = bpy.data.actions.new(ad)
        a.use_fake_user = True
        ao.animation_data.action = a
        for i in range(n + 1):
            yaz(i, f(2 * math.pi * i / n, i))
        return a
    sin, cos = math.sin, math.cos

    def dur(a, i):
        D = {'govde': dict(yer=(0, 0, 0.012 * sin(a)), y=1.2 * sin(a)), 'bas': dict(x=2.5 * sin(a - 0.5), y=-2 * sin(a), z=5 * sin(a + 1)),
             'kol_l': dict(y=5 + 3 * sin(a)), 'kol_r': dict(y=-5 - 3 * sin(a)), 'kulak_l': dict(x=4 * sin(2 * a)), 'kulak_r': dict(x=4 * sin(2 * a + 0.8)), 'atki': dict(z=6 * sin(a + 0.7))}
        for k in range(5):
            D[f'kuyruk{k}'] = dict(z=0, y=(3 + 2.2 * k) * sin(a - 0.55 * k), x=1.5 * sin(2 * a - 0.5 * k))
        kirp = {30: 0.5, 31: 0.08, 32: 0.08, 33: 0.5}.get(i)
        if kirp:
            for s_ in 'lr':
                D['goz_' + s_] = dict(boy=(1, 1, kirp))
        return D

    def yuru(a, i):
        D = {'kok': dict(yer=(0, 0, 0.085 * abs(sin(a + 0.35)))), 'govde': dict(x=13, y=3.5 * sin(a), z=5 * sin(a)), 'bas': dict(x=-9 + 3 * cos(2 * a), z=-5 * sin(a)),
             'atki': dict(x=-24 + 12 * sin(2 * a), z=10 * sin(a))}
        for s_, f, y in (('l', a, 1), ('r', a + math.pi, -1)):
            ileri = sin(f)                            # +1 bacak önde
            kalk = max(0.0, cos(f))                   # öne giderken diz bükülür
            D['bacak_' + s_] = dict(x=-46 * ileri - 10 * kalk)
            D['baldir_' + s_] = dict(x=62 * kalk + 6)
            D['ayak_' + s_] = dict(x=-12 * ileri + 18 * max(0, -ileri))
            D['kol_' + s_] = dict(x=44 * ileri, y=16 * y)
            D['onkol_' + s_] = dict(x=-38 - 14 * ileri)
            D['kulak_' + s_] = dict(x=-14 + 9 * sin(2 * a - 1))
        for k in range(5):
            D[f'kuyruk{k}'] = dict(x=(-9 if k < 2 else 5) + 5 * sin(2 * a - 0.7 * k), y=6 * sin(a - 0.6 * k))
        return D

    def sevin(a, i):
        h = max(0.0, sin(a))
        c = max(0.0, -sin(a))
        D = {'kok': dict(yer=(0, 0, 0.62 * h)), 'govde': dict(yer=(0, 0, -0.05 * c), x=5 * c - 3 * h), 'bas': dict(x=-9 * h + 4 * c, y=7 * sin(a)), 'atki': dict(x=-34 * h + 10 * c)}
        for s_, y in (('l', 1), ('r', -1)):
            D['kol_' + s_] = dict(y=(84 + 30 * h) * y, x=-16)
            D['onkol_' + s_] = dict(y=(18 + 12 * sin(2 * a)) * y)
            D['bacak_' + s_] = dict(x=-20 * h - 16 * c, y=9 * h * y)
            D['baldir_' + s_] = dict(x=34 * h + 26 * c)
            D['ayak_' + s_] = dict(x=-10 * c + 14 * h)
            D['kulak_' + s_] = dict(x=-14 * h + 12 * c)
        for k in range(5):
            D[f'kuyruk{k}'] = dict(x=6 * sin(a - 0.6 * k), y=7 * sin(a - 0.5 * k))
        return D
    hareket('dur', 48, dur)
    hareket('yuru', 14, yuru)
    hareket('sevin', 18, sevin)


def zip_yaz():
    ao, o = zip_model()
    print('zip', len(o.data.vertices), 'köşe')
    bpy.ops.object.select_all(action='DESELECT')
    ao.select_set(True)
    o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(arguman('cikis'), 'zip.glb'), export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_animation_mode='ACTIONS', export_force_sampling=False, export_optimize_animation_size=True, export_yup=True)
    print('GLB', os.path.getsize(os.path.join(arguman('cikis'), 'zip.glb')) // 1024, 'KB')


# ---------------------------------------------------------------- resimler
def goster(P, k=1.0, M=None):
    """Parçaları (Parca listesi) çizim sahnesine koyar; 1 oyun birimi = k Blender birimi."""
    for i, p in enumerate(P):
        o = blendere(f'g{i}', p, k)
        if M:
            o.matrix_world = M
        o.parent = C.KOK
    return C.KOK


def resim_bina(ad):
    S = bina_kur(ad)
    P = [p for k, p in S.items() if k not in ('park_cark', 'park_kabin')]
    if ad == 'park':
        c = Parca()
        for v in (S['park_cark'],):
            v.v = [q + Vector((0.35, 1.12, 2.12)) for q in v.v]
            P.append(v)
        for i in range(8):
            q = 2 * math.pi * i / 8 + 0.2
            c = Parca()
            r = lin((RENK['red'], RENK['blue'], RENK['yellow'], RENK['green'])[i % 4])
            c.v = [v + Vector((0.35 + 1.38 * math.cos(q), 1.12, 2.12 + 1.38 * math.sin(q))) for v in S['park_kabin'].v]
            c.n, c.f = S['park_kabin'].n, S['park_kabin'].f
            c.c = [tuple(a * b for a, b in zip(x, r)) for x in S['park_kabin'].c]
            P.append(c)
    goster(P, 3.2, Matrix.Rotation(math.radians(-24), 4, 'Z'))
    cekim('b_' + ad, 220, 200, 110, 142, 3, 27)


def resim_parca(r):
    p = Parca()
    blok(p, -0.36, -0.36, 0, 0.72, 0.72, 0.36, RENK[r], 0.05, True)
    for x in (-0.18, 0.18):
        for y in (-0.18, 0.18):
            dugme(p, x, y, 0.36, RENK[r], 0.115, 0.085, 28)
    goster([p], 6.0, Matrix.Rotation(math.radians(-32), 4, 'Z'))
    cekim('p_' + r, 84, 72, 42, 46, 3, 32)


def resim_cim():
    """Düğmeli çim plakası, tam tepeden; 4 x 4 düğme = 2 oyun birimi. Kenarları birbirini tamamlar."""
    m = malzeme('cimplaka', CIM, 0.5)
    m2 = malzeme('cimdugme', '#66c653', 0.42)
    kutu('plaka', (0, 0, -0.5), (40, 40, 1), m, C.KOK, pah=0.01)
    n = 4
    for i in range(-3, n + 3):
        for j in range(-3, n + 3):
            d = 2.0
            x, y = (i + 0.5 - n / 2) * d, (j + 0.5 - n / 2) * d
            v, f = [], []
            seg = 40
            for r_, z in ((0.60, -0.02), (0.60, 0.20), (0.585, 0.245), (0.55, 0.265), (0, 0.265)):
                v += [(x + r_ * math.cos(2 * math.pi * k / seg), y + r_ * math.sin(2 * math.pi * k / seg), z) for k in range(seg)]
            for h in range(4):
                f += [(h * seg + k, h * seg + (k + 1) % seg, (h + 1) * seg + (k + 1) % seg, (h + 1) * seg + k) for k in range(seg)]
            o = nesne('d', v, f, m2, C.KOK)
            o.data.set_sharp_from_angle(angle=math.radians(35))
    geri = isik_ayari(0.62, 0.6, 0.6, 0.75)
    cekim('cim', 80, 80, 40, 40, 6.4, 90)
    geri()


def resim_yol():
    """Taş döşeme, tepeden; 2 oyun birimi, dikişsiz."""
    kutu('derz', (0, 0, -0.6), (60, 60, 1), malzeme('derz', '#b9a98c', 0.9), C.KOK, pah=0.01)
    rnd = random.Random(5)
    T = [malzeme(f'tas{i}', r, 0.75) for i, r in enumerate(('#e6d9bf', '#ddcfb2', '#eee2ca', '#d6c7a8'))]
    # 8 x 8 birimlik karo; satır 2 birim, taşlar 2-3 birim geniş
    S = [[(0, 3), (3, 2), (5, 3)], [(-1, 2), (1, 3), (4, 3)], [(0, 2), (2, 3), (5, 3)], [(-1.5, 3), (1.5, 2), (3.5, 3)]]
    for j, st in enumerate(S):
        for x, w in st:
            mt, dz, a = T[rnd.randrange(4)], rnd.uniform(-0.05, 0.05), rnd.uniform(-1, 1)
            for ix in (-8, 0, 8):
                for iy in (-8, 0, 8):
                    kutu('tas', (x + w / 2 - 4 + ix, j * 2 + 1 - 4 + iy, -0.05 + dz), (w - 0.16, 1.84, 0.4), mt, C.KOK, pah=0.14, rot=(0, 0, a))
    geri = isik_ayari(0.55, 0.55, 0.55, 0.7)
    cekim('yol', 80, 80, 40, 40, 6.4, 90)
    geri()


def resim_canta():
    p = Parca(3, 0.02)
    r, r2 = RENK['orange'], '#d9661a'
    p.M = yer(k=(1, 0.66, 1))
    torna(p, 0, 0, 0, [(0, 0), (0.36, 0), (0.44, 0.07), (0.45, 0.40), (0.42, 0.74), (0.34, 0.90), (0.18, 0.99), (0, 1.01)], r, 36, sabit=True)
    p.M = yer(0, -0.02, 0)
    blok(p, -0.30, -0.36, 0.08, 0.60, 0.20, 0.36, '#ffb14e', 0.08, True)
    blok(p, -0.30, -0.375, 0.36, 0.60, 0.10, 0.12, r2, 0.04, True)
    blok(p, -0.05, -0.41, 0.30, 0.10, 0.08, 0.13, RENK['yellow'], 0.02, True)
    for i in range(8):
        q0, q1 = math.pi * i / 8, math.pi * (i + 1) / 8
        cubuk(p, (0.14 * math.cos(q0), 0, 0.97 + 0.14 * math.sin(q0)), (0.14 * math.cos(q1), 0, 0.97 + 0.14 * math.sin(q1)), 0.045, r2, 10)
    p.M = yer(0.50, -0.05, 0.0, rz=14)
    blok(p, -0.13, -0.13, 0, 0.26, 0.26, 0.18, RENK['blue'], 0.03, True)
    dugme(p, 0, 0, 0.18, RENK['blue'], 0.07, 0.05, 16)
    golgele([p], guc=0.4)
    goster([p], 5.4, Matrix.Rotation(math.radians(-24), 4, 'Z'))
    cekim('canta', 90, 96, 45, 74, 3, 18)


def resim_ev():
    """Tamir edilen bina sayacı: küçük blok ev."""
    p = Parca(4, 0.03)
    for k in range(3):
        for i in range(3):
            blok(p, -0.45 + i * 0.30, -0.28, k * 0.2, 0.30, 0.56, 0.2, RENK['red'] if (i + k) % 2 else '#f0604f', 0.03, True)
    blok(p, -0.12, -0.31, 0, 0.24, 0.10, 0.38, KREM, 0.03, True)
    blok(p, -0.08, -0.33, 0, 0.16, 0.06, 0.33, AHSAP2, 0.02, True)
    besik(p, -0.45, 0.45, -0.28, 0.28, 0.6, 0.34, RENK['blue'], RENK['red'], 0.12, 2)
    golgele([p], guc=0.4)
    goster([p], 5.6, Matrix.Rotation(math.radians(-28), 4, 'Z'))
    cekim('evcik', 90, 90, 45, 68, 3, 20)


def anahtar(P, r='#b9c6d2'):
    """İngiliz anahtarı, (x, z) düzleminde; uzunluğu yaklaşık 1.6"""
    blok(P, -0.10, -0.08, -0.52, 0.20, 0.16, 1.0, r, 0.05, True)
    e = P.M
    for z, k in ((0.62, 1.0), (-0.62, 0.78)):
        n, ag = 30, math.radians(34)                  # ağzı açık halka: dış yay gidiş, iç yay dönüş
        A_ = [math.pi / 2 + ag + (2 * math.pi - 2 * ag) * i / n for i in range(n + 1)]
        C_ = [(0.34 * k * math.cos(q), 0.34 * k * math.sin(q)) for q in A_] + [(0.155 * k * math.cos(q), 0.155 * k * math.sin(q)) for q in reversed(A_)]
        P.M = e @ yer(0, 0, z) @ (yer() if z > 0 else yer(ry=180))
        prizma(P, C_, -0.11, 0.11, r, 0.035, keskin=50, sabit=True)
    P.M = e


def resim_anahtar():
    p = Parca()
    p.M = yer(ry=38)
    anahtar(p)
    goster([p], 5.0, Matrix.Translation((0, 0, 4.0)) @ Matrix.Rotation(math.radians(-14), 4, 'Z'))
    cekim('anahtar', 90, 90, 45, 85, 3, 8)


def resim_tamir():
    """Bina üstünde süzülen işaret: krem balon içinde anahtar."""
    p = Parca()
    n = 48
    D = [(0.98 * math.cos(2 * math.pi * i / n), 0.98 * math.sin(2 * math.pi * i / n)) for i in range(n)]
    p.M = yer(0, 0, 1.55)
    alt = [(x, z) if not (z < 0 and abs(x) < 0.33) else (x, z - 0.42 * (1 - abs(x) / 0.33)) for x, z in D]
    prizma(p, alt, -0.12, 0.16, RENK['orange'], 0.08, keskin=50, sabit=True, merkez=(0, 0))
    prizma(p, daire2(0.80, 40), -0.18, -0.05, '#fffaf0', 0.05, sabit=True)
    p.M = yer(0, -0.26, 1.55, ry=40, k=0.72)
    anahtar(p, '#8fa3b5')
    goster([p], 4.0)
    cekim('tamir', 90, 112, 45, 106, 3, 4)


def onizle():
    """Deneme: Zıp'ın pozları yan yana (oyuna girmez)."""
    ao, o = zip_model()
    ao.scale = (5, 5, 5)
    for k, (ad, kare) in enumerate((('dur', 0), ('dur', 31), ('yuru', 0), ('yuru', 3), ('yuru', 7), ('sevin', 5))):
        ao.animation_data.action = bpy.data.actions[ad]
        bpy.context.scene.frame_set(kare)
        for j, d in enumerate((0, 90) if ad == 'yuru' else (25,)):
            ao.rotation_euler = (0, 0, math.radians(d))
            cekim(f'z{k}{j}_{ad}_{kare}', 130, 130, 62, 118, 2, 22)


def main():
    sec = arguman('parca', '').split(',')
    os.makedirs(arguman('cikis'), exist_ok=True)
    if 'model' in sec:
        temizle()
        modeller()
    if 'zip' in sec:
        temizle()
        zip_yaz()
    isler = [('cim', resim_cim), ('yol', resim_yol), ('canta', resim_canta), ('evcik', resim_ev), ('anahtar', resim_anahtar), ('tamir', resim_tamir), ('onizle', onizle)]
    isler += [('p_' + r, lambda r=r: resim_parca(r)) for r in RENK] + [('b_' + b, lambda b=b: resim_bina(b)) for b in BINA]
    if any(s not in ('model', 'zip') for s in sec):
        calistir(isler)


if __name__ == '__main__':
    main()
