"""Labirent Avcısı çizimleri: kaşif Zıp (bize / yana / uzağa), üç Unutkanlık Bulutu, beş dünyanın duvarı, zemini ve süsleri,
sincap geçidi (içi boş kütük), ağaç kovuğu, harf taşı, kar küresi.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/labirent-avcisi.py -- --cikis <klasör> [--parca a,b*] [--is 4]
Ölçü (js/cizim.js ile aynı): oda 64, duvar 26, adım 90 çizim pikseli. Duvar parçası direkten direğe uzanır (94): köşede direk örter,
düz giden duvarda direk konmaz, parçalar birbirinin üstüne biner. Dayanak noktası duvarın yerdeki izinin ortasıdır.
Yer tam tepeden, duvarlar 50° çekilir: yerdeki derinlik / sin 50° ile kurulur, böylece izleri oyundaki ölçüye oturur.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402
from mathutils import Euler  # noqa: E402

EG, EC = 30, 50                      # karakter / duvar kamerası
S, COS, PI2 = math.sin, math.cos, 2 * math.pi
SE = S(math.radians(EC))
UZ, EN = 9.4, 2.6                    # duvar parçasının boyu ve eni (ekrandaki, birim)
H = 2.8                              # duvar yüksekliği
DUNYA = ('bahce', 'oyuncak', 'kar', 'kristal', 'kitap')

SIYAH = lambda: malzeme('siyah', '#2a1a2e', 0.14, kaplama=0.8)
BEYAZ = lambda: malzeme('beyazg', '#ffffff', 0.35, isima=0.25)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
ALTIN = lambda: malzeme('altin', '#f7b21f', 0.25, kaplama=0.7, r2='#ffdc6a', aralik=(-1, 1), isima=0.05)
KARM = lambda: malzeme('kar', '#f4f9ff', 0.6, sss=0.25)


def pozla(f, e):
    """Yukarıdan bakışta güneş tepeye dik düşer: yer ve duvarlar daha kısık çekilir."""
    def g():
        v = bpy.context.scene.view_settings
        v.exposure = e
        try:
            f()
        finally:
            v.exposure = 0
    return g


def yigin(ad, L, mal, eb=None, seg=12, hal=8, sekil=None):
    """[(yer, ölçek, dönüş°)] küreciklerini tek mesh yapar (yaprak, çakıl, kar tanesi)."""
    import ortak
    v0, f0 = ortak._kure(seg, hal)
    v, f = [], []
    for yer, ol, rot in L:
        ol = (ol,) * 3 if isinstance(ol, (int, float)) else ol
        M = Matrix.Translation(yer) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*ol, 1))
        n = len(v)
        v += [tuple(M @ Vector(sekil(*p) if sekil else p)) for p in v0]
        f += [tuple(i + n for i in q) for q in f0]
    return nesne(ad, v, f, mal, eb or C.KOK)


def yildiz_kur(eb, yer, r, mal, rot=(0, 0, 0), kal=0.34):
    P = []
    for k in range(10):
        a, q = math.pi / 2 + PI2 * k / 10, r * (1.0 if k % 2 == 0 else 0.52)
        P.append((q * COS(a), q * S(a)))
    levha('yildiz', P, kal * r * 2, mal, bos('y', eb, yer, rot), pah=0.10 * r)


def halka(ad, r, kalin, mal, eb=None, yer=(0, 0, 0), rot=(0, 0, 0), n=24, ry=None):
    b = bos(ad, eb or C.KOK, yer, rot)
    boru(ad, [(r * COS(PI2 * i / n), (ry or r) * S(PI2 * i / n), 0) for i in range(n + 1)], [kalin] * (n + 1), mal, b, n=n * 3, seg=10)
    return b


def silindir(ad, r, z0, z1, mal, eb=None, yer=(0, 0), pah=0.12, r2=None, n=48):
    levha(ad, [(r * COS(PI2 * k / n), (r2 or r) * S(PI2 * k / n)) for k in range(n)], z1 - z0, mal, bos(ad, eb or C.KOK, (yer[0], yer[1], (z0 + z1) / 2), (90, 0, 0)), pah=pah)


def yaprakla(T, tohum, z0, z1, r=0.42, sik=1.0):
    """[(x, y, z, r)] kürelerinden tacın yüzünü üç tonda yaprakla kaplar (çitlerle aynı doku)."""
    rnd = random.Random(tohum)
    Y = [malzeme('ypk%d_%d' % (i, tohum), a, 0.8, r2=b, aralik=(z0, z1), sss=0.05) for i, (a, b) in enumerate((('#1d6b35', '#3f9e44'), ('#237a3a', '#5fbd4c'), ('#2f8f3f', '#8bd85a')))]
    L = ([], [], [])
    for x, y, z, R in T:
        kure('ic', (x, y, z), R * 0.96, Y[0], C.KOK, seg=36, hal=24)
        n = round(4.2 * R * R / (r * r) * sik)
        for k in range(n):
            w = 1 - 2 * (k + 0.5) / n
            a, q = k * 2.39996 + tohum, math.sqrt(1 - w * w)
            p = (x + R * q * COS(a), y + R * q * S(a), z + R * w)
            if p[1] > y + R * 0.5 or any((p[0] - u) ** 2 + (p[1] - v) ** 2 + (p[2] - t) ** 2 < (o * 0.93) ** 2 for u, v, t, o in T if (u, v, t) != (x, y, z)):
                continue
            b = r * rnd.uniform(0.8, 1.25)
            L[rnd.choices((0, 1, 2), (0.2, 0.45, 0.35 if w > 0.1 else 0.10))[0]].append((p, (b, b * 0.8, b * 0.5), (rnd.uniform(-30, 30) - math.degrees(q * S(a)) * 0.9, rnd.uniform(-30, 30) + math.degrees(q * COS(a)) * 0.9, rnd.uniform(0, 180))))
    for m, l in zip(Y, L):
        yigin('yaprak', l, m, seg=10, hal=7)


# ---------------------------------------------------------------- kaşif Zıp
BAKIS = {'on': -72, 'yan': -24, 'arka': 124}


def kasif(yon, tur, i):
    ad = f'zip_{yon}_{tur}_{i}' if tur in ('yuru', 'dur') else f'zip_{tur}_{i}'

    def f():
        P = K.kareler()
        if tur == 'yuru':
            a = PI2 * i / 6

            def ayak(g):
                z = 0.66 * max(0.0, -S(g)) ** 0.8 if S(g) < 0 else 0.0
                return (0.80 * COS(g), z, 22 * COS(g) if z == 0 else 44 * S(g) + 8 * COS(g))
            sek = 0.18 * abs(S(a + 0.35))
            p = K.poz(kalca=sek, egil=11, ezil=1.03 - 0.06 * COS(a + 0.35) ** 2, bas=(0, 7 + 2.5 * COS(2 * a), 0), ayak_l=ayak(a), ayak_r=ayak(a + math.pi),
                      el_l=(0.30 - 0.85 * COS(a), 1.08, 1.40 + 0.30 * abs(COS(a))), el_r=(0.36 + 0.85 * COS(a), 1.02, 1.40 + 0.30 * abs(COS(a))),
                      kuyruk=0.55 * S(a - 0.6), kuyruk_yat=0.45, kulak=-12 + 5 * S(2 * a - 1), atki=a, atki_kalk=0.8, agiz='acik' if i in (1, 2, 4, 5) else 'gulus')
        elif tur == 'dur':
            p = dict(P[f'dur_{i * 4}'], goz='kirp' if i else 'acik', kuyruk=-0.35 if i else 0.35)
            p.update(el_l=(0.42, 1.06, 1.22), el_r=(0.42, 1.02, 1.22), bas=(0, 5, 0))
        elif tur == 'sersem':
            s = -1 if i else 1
            p = K.poz(ezil=0.95, egil=-3, bas=(13 * s, 4, 7 * s), bas_yer=(0, -0.03), ayak_l=(0.24, 0, 4), ayak_r=(-0.10, 0, 0), el_l=(0.40, 1.42, 1.55 + 0.22 * s), el_r=(0.40, 1.42, 1.55 - 0.22 * s),
                      kuyruk=0.7 * s, kuyruk_yat=0.35, kulak=24, atki=1.0 + s, atki_kalk=0.1, goz='kirp', agiz='acik')
        else:                                                       # sevinç
            p = dict(P[f'sevinc_{(0, 1, 2, 4)[i]}'])
        kok = sincap('zip', p, BAKIS[yon] + (0 if tur in ('yuru', 'dur') else 10))
        for o in kok.children_recursive:
            if o.name.startswith('percem'):
                o.hide_render = True
        bul = lambda ad_: next(o for o in kok.children_recursive if o.name.split('.')[0] == ad_)
        sapka(bul('bas'))
        canta(bul('govde'))
        cekim(ad, 100, 96, 50, 80, 3, EG)
    return ad, f


def sapka(bas):
    """Haki kaşif şapkası: yuvarlak tepe, geniş kenar, koyu kuşak."""
    HK, HK2 = malzeme('haki', '#c79f52', 0.82, r2='#ecd191', aralik=(-0.1, 1.0)), malzeme('haki2', '#b98f45', 0.82, r2='#dcbc74', aralik=(-0.1, 0.5))
    b = bos('sapka', bas, (-0.10, 0, 1.72), (0, -13, 0))
    kure('kubbe', (0, 0, 0.02), (1.04, 0.98, 1.02), HK, b, sekil=lambda x, y, z: (x * (1 - 0.16 * max(0, z)), y * (1 - 0.20 * max(0, z)), max(z, 0.0) * (1 - 0.13 * math.exp(-(y * 5) ** 2) * max(0, z))), seg=64, hal=40)
    n = 72
    v, fa = [], []
    for q, zz in ((0.90, 0.13), (1.20, 0.05), (1.56, -0.03), (1.62, 0.04), (1.56, 0.10), (1.20, 0.18), (0.90, 0.28)):
        for i in range(n):
            a = PI2 * i / n
            u = max(0, q - 0.9) / 0.7
            yan = S(a) ** 2
            v.append((q * COS(a) * 1.02, q * (0.98 - 0.10 * u * yan) * S(a), zz + u * (0.34 * yan ** 2 - 0.12 * COS(a) ** 2)))
    for k in range(7):
        for i in range(n):
            j = (i + 1) % n
            fa.append((k * n + i, k * n + j, ((k + 1) % 7) * n + j, ((k + 1) % 7) * n + i))
    nesne('kenar', v, fa, HK2, b)
    boru('kusak', [(1.02 * COS(PI2 * i / 24), 0.96 * S(PI2 * i / 24), 0.27) for i in range(25)], [0.135] * 25, malzeme('kusak', '#7b3f24', 0.6), b, n=72, seg=12, yassi=1.0)
    kure('dugme', (0, 0, 0.90), (0.13, 0.13, 0.09), malzeme('haki2', '#b98f45', 0.82), b, seg=16, hal=10)


def canta(gov):
    """Yana asılan küçük deri çanta ve çapraz kayışı."""
    DR, DR2 = malzeme('deri', '#8a4b25', 0.55, r2='#b9713d', aralik=(-0.5, 0.5), kaplama=0.2), malzeme('deri2', '#6b3517', 0.55)
    t = math.radians(44)
    P = []
    for i in range(25):
        a = PI2 * i / 24
        x, u = 1.10 * COS(a) + 0.06, 1.12 * S(a)
        P.append((x, u * COS(t) * 0.86, 1.52 + u * S(t) * 0.80))
    boru('kayis', P, [0.10] * 25, DR2, gov, n=72, seg=10)
    b = bos('canta', gov, (-0.30, -1.08, 0.70), (8, 0, 0))
    kutu('torba', (0, 0, 0), (1.10, 0.46, 0.86), DR, b, pah=0.16)
    kutu('kapak', (0, -0.05, 0.22), (1.18, 0.50, 0.50), DR2, b, pah=0.16)
    kure('toka', (0, -0.32, 0.02), (0.13, 0.08, 0.13), ALTIN(), b, seg=16, hal=10)


# ---------------------------------------------------------------- Unutkanlık Bulutları
BULUT = {'uykulu': ('#5f7ce0', '#bccdfb', '#5a72cf'), 'merakli': ('#9160dc', '#d9bffa', '#8156cb'), 'sakaci': ('#e9609a', '#ffc4db', '#d4558c')}


def bulut(ad, tur):
    """tur: 0-1 yüzer, mutlu: güler, don: kar şapkalı (üçünde aynı)."""
    no = 'bulut_don' if tur == 'don' else f'bulut_{ad}_{tur}'

    def f():
        r1, r2, koyu = BULUT[ad]
        don = tur == 'don'
        faz = {'0': 0.0, '1': math.pi, 'mutlu': 1.2, 'don': 0.5}[tur]
        M_ = malzeme('blt_buz', '#8fd3f5', 0.2, sss=0.2, kaplama=0.8, r2='#f2fbff', aralik=(-1.3, 1.3), isima=0.06) if don else \
            malzeme('blt' + ad, r1, 0.75, sss=0.25, r2=r2, aralik=(-1.35, 0.95), isima=0.05)
        g = bos('blt', C.KOK, (0, 0, 2.05), (-10, 0, 0))
        q = 0.07 * S(faz)
        T = [(-1.55, 0, -0.22 + q, 0.98), (1.55, 0, -0.22 - q, 0.98), (0, 0.05, 0.10, 1.62), (-0.88, 0.05, 0.86 - q, 1.02), (0.55, 0.05, 1.08 + q, 1.12), (1.28, 0.05, 0.52, 0.86), (-1.5, 0.05, 0.35, 0.72),
             (0, -0.12, -0.55, 1.75, 1.20, 0.82), (-0.95, -0.1, -0.72 - q, 0.72), (0.95, -0.1, -0.72 + q, 0.72)]
        kaynastir('pof', [t if len(t) == 6 else (*t[:3], t[3], t[3] * 0.92, t[3]) for t in T], M_, g, aralik=0.09, yumusat=5, seg=28, hal=18)
        for s in (-1, 1):                                           # küçük pofuduk eller
            kol = 0.55 if tur == 'mutlu' else 0.10 * S(faz + s)
            kure('el', (s * 2.42, -0.62, -0.36 + kol), (0.44, 0.40, 0.42), M_, g, seg=24, hal=16)
        Y = -1.42
        PMB = malzeme('allikb', '#ff8fb4' if ad != 'sakaci' else '#ff5f95', 0.7)
        for s in (-1, 1):
            kure('allik', (s * 1.02, Y + 0.22, -0.40), (0.26, 0.10, 0.17), PMB, g, rot=(0, 0, s * 20), seg=18, hal=12)
        kapali = don or (tur == '1' and ad == 'uykulu')
        for s in (-1, 1):
            x = s * 0.58
            if tur == 'mutlu' or (ad == 'sakaci' and s == 1 and not don):  # gülen / kırpan göz
                boru('gulgoz', [(x - 0.30, Y + 0.02, -0.02), (x, Y - 0.10, 0.24), (x + 0.30, Y + 0.02, -0.02)], (0.065, 0.085, 0.065), SIYAH(), g, n=14, seg=10)
            elif kapali:
                boru('uyur', [(x - 0.30, Y + 0.02, 0.12), (x, Y - 0.10, -0.10), (x + 0.30, Y + 0.02, 0.12)], (0.065, 0.085, 0.065), SIYAH(), g, n=14, seg=10)
            else:
                o = 0.40 if ad == 'merakli' else 0.36
                kure('gozak', (x, Y + 0.06, 0.08), (o, o * 0.55, o * 1.10), BEYAZ(), g, seg=36, hal=24)
                bak = (0.10 if tur == '0' else -0.10) if ad == 'merakli' else 0.04
                kure('goz', (x + bak, Y - 0.10, 0.04 if ad != 'uykulu' else -0.04), (o * 0.62, o * 0.30, o * 0.72), SIYAH(), g, seg=28, hal=18)
                kure('isik', (x + bak - 0.08, Y - 0.22, 0.17), 0.075, PARLAK(), g, seg=12, hal=8)
                if ad == 'uykulu':                                  # yarı inik göz kapağı
                    kure('kapak', (x, Y + 0.05, 0.10), (o * 1.10, o * 0.66, o * 1.18), malzeme('kpk' + ad, koyu, 0.7), g, rot=(-8, 0, 0), sekil=lambda a, b_, c: (a, b_, max(c, 0.06)), seg=36, hal=24)
        if tur == 'mutlu' or (ad == 'sakaci' and not don):
            kure('agiz', (0, Y + 0.05, -0.46), (0.34, 0.16, 0.25), malzeme('agizb', '#7c2338', 0.6), g, sekil=lambda a, b_, c: (a, b_, min(c, 0.25)), seg=32, hal=20)
            kure('dil', (0.04, Y - 0.02, -0.60), (0.20, 0.12, 0.11), malzeme('dilb', '#ff7f8f', 0.4), g, seg=20, hal=12)
        elif ad == 'uykulu' and not don:
            kure('esne', (0, Y + 0.02, -0.46), (0.14, 0.10, 0.12 if tur == '0' else 0.19), malzeme('agizb', '#7c2338', 0.6), g, seg=20, hal=12)
        else:
            boru('gulus', [(-0.24, Y + 0.02, -0.38), (-0.10, Y - 0.05, -0.50), (0.10, Y - 0.05, -0.50), (0.24, Y + 0.02, -0.38)], (0.05, 0.06, 0.06, 0.05), SIYAH(), g, n=14, seg=8)
        if don:                                                     # kar şapkası ve buz sarkıtları
            kaynastir('kars', [(-0.95, -0.05, 1.45, 0.72, 0.80, 0.42), (0.10, -0.05, 1.98, 1.00, 0.95, 0.46), (1.0, -0.05, 1.42, 0.66, 0.80, 0.40), (0.55, -0.45, 1.65, 0.7, 0.6, 0.4), (-0.45, -0.45, 1.62, 0.7, 0.6, 0.4)], KARM(), g, aralik=0.08, yumusat=5)
            for x in (-1.7, -1.25, 1.35, 1.8):
                boru('sark', [(x, -0.80, -0.85), (x, -0.82, -1.15), (x, -0.80, -1.50 + 0.12 * abs(x))], (0.14, 0.09, 0.01), malzeme('sark', '#dff7ff', 0.12, kaplama=0.8, isima=0.12), g, n=10, seg=10)
        elif ad == 'uykulu':                                        # yatma şapkası
            A, B = malzeme('gece', '#3f51b5', 0.8, r2='#6478dc', aralik=(-0.2, 1.4)), malzeme('gece2', '#ffffff', 0.8)
            b = bos('sp', g, (0.10, 0.0, 1.75), (0, 12, 0))
            boru('kulah', [(0, 0, 0), (0.05, 0, 0.55), (0.42, 0, 1.05), (1.05, -0.05, 1.12), (1.55, -0.10, 0.72)], (0.95, 0.78, 0.52, 0.32, 0.16), A, b, n=36, seg=28)
            halka('kenar', 0.96, 0.21, B, b, (0, 0, 0.02))
            kure('pon', (1.62, -0.12, 0.56), 0.27, B, b, seg=20, hal=14)
        elif ad == 'merakli':                                       # yuvarlak gözlük
            for s in (-1, 1):
                halka('cam', 0.52, 0.075, ALTIN(), g, (s * 0.60, Y - 0.16, 0.06), (90, 0, 0))
            boru('kopru', [(-0.13, Y - 0.18, 0.12), (0, Y - 0.22, 0.18), (0.13, Y - 0.18, 0.12)], (0.06, 0.06, 0.06), ALTIN(), g, n=8, seg=8)
            boru('percem', [(0.35, -0.2, 2.05), (0.45, -0.25, 2.55), (0.10, -0.25, 2.78), (-0.12, -0.25, 2.52)], (0.24, 0.20, 0.15, 0.06), M_, g, n=20, seg=14)
        else:                                                       # parti şapkası
            b = bos('sp', g, (-0.45, 0.0, 1.70), (0, -16, 0))
            boru('koni', [(0, 0, 0), (0, 0, 0.75), (0, 0, 1.55)], (0.74, 0.42, 0.04), malzeme('parti', '#25a6b8', 0.5, kaplama=0.4), b, n=24, seg=30)
            for k, z in enumerate((0.18, 0.62, 1.02)):
                halka('serit', 0.70 - 0.42 * z, 0.09, malzeme('parti2', '#ffd447', 0.5), b, (0, 0, z))
            kure('pon', (0, 0, 1.55), 0.26, malzeme('parti3', '#ff5c5c', 0.7), b, seg=20, hal=14)
        cekim(no, 76, 78, 38, 66, 3, EG)
    return no, f


# ---------------------------------------------------------------- toplananlar, geçit, kovuk
def harf(i):
    """Harf taşı: yüzü boş, harfi oyun yazar. 0: olağan, 1: sıradaki (altın)."""
    def f():
        KN, YZ = (malzeme('hk1', '#ef7d12', 0.35, kaplama=0.6, r2='#ffb12e', aralik=(-2, 2)), malzeme('hy1', '#ffe48a', 0.5)) if i else \
            (malzeme('hk0', '#1f5fae', 0.35, kaplama=0.6, r2='#3d8fe0', aralik=(-2, 2)), malzeme('hy0', '#fff8e6', 0.5))
        b = bos('h', C.KOK, (0, 0, 0), (0, 0, 0))
        levha('kasnak', yuvarlak(-2.55, 2.55, -2.55, 2.55, 1.05, 8), 1.05, KN, b, pah=0.28)
        levha('yuz', yuvarlak(-2.05, 2.05, -2.05, 2.05, 0.72, 8), 0.3, YZ, b, y=-0.46, pah=0.12)
        cekim(f'harf_{i}', 58, 62, 29, 31, 3, 14)
    return f'harf_{i}', f


def kure_():
    """Kar küresi: içinde çam ve kar."""
    kure('arka', (0, 0.05, 2.35), 1.72, malzeme('kbuz', '#7cc8f2', 0.4, r2='#d8f2ff', aralik=(-1.6, 1.6)), C.KOK, seg=64, hal=40, sekil=lambda x, y, z: (x, max(y, -0.10), z))
    kure('tumsek', (0, -0.30, 1.25), (1.45, 0.9, 0.62), KARM(), C.KOK, seg=48, hal=30)
    CM = malzeme('kcam', '#1f8a4c', 0.7, r2='#48c06d', aralik=(0, 1))
    for z, r, h in ((1.75, 0.78, 0.75), (2.25, 0.60, 0.70), (2.72, 0.40, 0.66)):
        boru('kat', [(0, -0.75, z), (0, -0.75, z + h * 0.5), (0, -0.75, z + h)], (r, r * 0.5, 0.02), CM, C.KOK, n=14, seg=24)
    kure('karu', (0, -0.95, 3.22), (0.20, 0.18, 0.16), KARM(), C.KOK, seg=16, hal=10)
    rnd = random.Random(4)
    yigin('kar', [((rnd.uniform(-1.15, 1.15), -1.05, rnd.uniform(1.9, 3.6)), 0.085, (0, 0, 0)) for _ in range(16)], PARLAK())
    boru('parla', [(-1.18, -1.15, 2.40), (-1.05, -1.10, 3.05), (-0.62, -1.05, 3.55)], (0.05, 0.13, 0.05), PARLAK(), C.KOK, n=16, seg=12)
    kure('parla2', (0.95, -1.20, 1.85), (0.11, 0.05, 0.16), PARLAK(), C.KOK, seg=14, hal=10)
    halka('cam', 1.72, 0.09, malzeme('kcerc', '#e8f8ff', 0.2, kaplama=0.8, isima=0.2), C.KOK, (0, 0, 2.35), (90 - 12, 0, 0), n=32)
    KT, KT2 = malzeme('ktab', '#e0463f', 0.4, kaplama=0.5, r2='#ff7a5c', aralik=(0, 1)), ALTIN()
    boru('taban', [(0, 0, 0.12), (0, 0, 0.45), (0, 0, 0.92)], (1.50, 1.42, 1.22), KT, C.KOK, n=12, seg=40)
    halka('bilezik', 1.36, 0.13, KT2, C.KOK, (0, 0, 0.88), n=32)
    cekim('kure', 46, 54, 23, 45, 3, 20)


def kutuk(yon):
    """Sincap geçidi: duvarı delip geçen içi boş kütük. 'y': yukarı-aşağı geçilir, 'd': sağa-sola geçilir."""
    ad = 'gecit_' + yon

    def f():
        rnd = random.Random(5)
        R, IC, z0 = 1.72, 1.34, 1.72
        L = 4.3 / SE if yon == 'y' else 4.9
        KB = malzeme('kabuk', '#9a5a2e', 0.85, r2='#cf8a4c', aralik=(-1.9, 1.9))
        KS, IS = malzeme('kesit', '#f3cf95', 0.7), malzeme('icbos', '#3a1f14', 0.9)
        d_ = bos('kut', C.KOK, (0, 0, z0), (0, 0, 90 if yon == 'y' else 0))        # kütüğün ekseni x
        n, hal = 64, 22
        egik = 0.0 if yon == 'y' else 0.30                                          # yandan bakılan kütükte ağızlar öne eğik kesilir: deliği görünsün
        V, F = [], []
        kabart = lambda a, u: 1 + 0.030 * COS(9 * a + 1.2 * u) + 0.018 * COS(17 * a)
        for k in range(hal):
            u = 2 * k / (hal - 1) - 1
            for j in range(n):
                a = PI2 * j / n
                r = R * kabart(a, u)
                y, z = r * COS(a), r * S(a)
                V.append((u * (L / 2 + egik * y), y, z))
        for k in range(hal - 1):
            for j in range(n):
                F.append((k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))
        nesne('kabuk', V, F, KB, d_)
        for yan in (-1, 1):                                                         # iki ağız: açık renk halka + karanlık iç
            V, F = [], []
            for r in (R * 1.01, IC):
                for j in range(n):
                    a = PI2 * j / n
                    q = r * (kabart(a, yan) if r > IC else 1)
                    y, z = q * COS(a), q * S(a)
                    V.append((yan * (L / 2 + egik * y + (0.0 if r > IC else 0.05)), y, z))
            for j in range(n):
                q = (j, (j + 1) % n, n + (j + 1) % n, n + j)
                F.append(q if yan < 0 else q[::-1])
            o = nesne('halka', V, F, KS, d_)
            o.modifiers.new('k', 'SOLIDIFY').thickness = 0.12
            V = [(yan * (L / 2 - 0.25 + egik * IC * COS(PI2 * j / n)), IC * COS(PI2 * j / n), IC * S(PI2 * j / n)) for j in range(n)]
            nesne('ic', V, [tuple(range(n)) if yan > 0 else tuple(range(n))[::-1]], IS, d_, duz=True)
        YP = malzeme('kyap', '#3f9e45', 0.7, r2='#86d25a', aralik=(-0.3, 0.6))
        for k, (u, y, s) in enumerate(((-0.42, -0.25, 1.0), (-0.12, 0.15, 0.85), (0.34, -0.05, 0.95))):      # üstünde iki üç yaprak
            kure('yap', (u * L * 0.5, y, R * 1.02), (0.62 * s, 0.36 * s, 0.14), YP, d_, rot=(12, -10, 40 + 70 * k), seg=20, hal=12, sekil=lambda x, yy, z: (x, yy * (1 - 0.45 * x), z))
        kure('pal', (0.12 * L, 0, R * 1.0 + 0.16), (0.36, 0.36, 0.42), malzeme('palm', '#e08a2e', 0.4, kaplama=0.5), d_, seg=24, hal=16)
        kure('palk', (0.12 * L, 0, R * 1.0 + 0.40), (0.42, 0.42, 0.24), malzeme('palk', '#7b4522', 0.8), d_, seg=24, hal=16)
        cekim(ad, 76, 92, 38, 58, 3, EC)
    return ad, f


def kovuk():
    """Ağaç kovuğu: duvarın içinde duran gövde; önünde ışıklı oyuk. Birinden giren ötekinden çıkar."""
    n, hal = 72, 30
    KB = malzeme('kvkb', '#7d4526', 0.85, r2='#c98549', aralik=(0, 5.2))
    V, F = [], []
    for k in range(hal):
        u = k / (hal - 1)
        r = 2.35 * (1 - 0.14 * u + 0.42 * max(0, 1 - u * 3.2) ** 2 + 0.10 * max(0, u - 0.8))
        for j in range(n):
            a = PI2 * j / n
            q = r * (1 + (0.10 * max(0, 1 - u * 2.2) + 0.030) * COS(7 * a + 0.4) + 0.014 * COS(19 * a + 3 * u))
            V.append((q * COS(a), q * S(a) * 0.80, u * 4.9 - 0.05))
    for k in range(hal - 1):
        for j in range(n):
            F.append((k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))
    nesne('govde', V, F, KB, C.KOK)
    ust = malzeme('kesit', '#f3cf95', 0.7)
    for q, m, z in ((0.99, ust, 4.82), (0.70, malzeme('kesit2', '#dba866', 0.7), 4.88), (0.58, ust, 4.92), (0.30, malzeme('kesit2', '#dba866', 0.7), 4.96), (0.20, ust, 5.00)):
        kure('kes', (0, 0, z), (2.10 * q, 1.68 * q, 0.16), m, C.KOK, seg=48, hal=12)
    # oyuk: açık renk pervaz, içinde dönen ışık
    y0 = -2.02
    b = bos('oy', C.KOK, (0, y0, 2.15), (-6, 0, 0))
    ov = lambda q, o=1.0: [(1.30 * q * COS(PI2 * k / 40), 1.72 * q * o * S(PI2 * k / 40)) for k in range(40)]
    levha('pervaz', ov(1.20), 0.55, malzeme('pervaz', '#f0b764', 0.6, r2='#ffd995', aralik=(-1.6, 1.8)), b, pah=0.24)
    levha('oyuk', ov(0.98), 0.60, malzeme('oyukk', '#2b1840', 0.9), b, pah=0.05)
    for q, a0, m in ((0.70, 0.3, malzeme('girdap1', '#3fd6c8', 0.4, isima=0.8)), (0.42, 2.2, malzeme('girdap2', '#b5fff0', 0.4, isima=1.0))):
        for s in (0, math.pi):
            boru('girdap', [(1.30 * q * (1 - 0.10 * t) * COS(a0 + s + 0.42 * t), -0.36, 1.72 * q * (1 - 0.10 * t) * S(a0 + s + 0.42 * t)) for t in range(6)], (0.03, 0.12, 0.17, 0.16, 0.10, 0.02), m, b, n=30, seg=10)
    YS = malzeme('kvyos', '#4a9a3c', 0.9, r2='#8fd657', aralik=(4.1, 5.6), sss=0.08)
    kaynastir('yosun', [(-1.75, -0.5, 4.72, 0.72, 0.7, 0.42), (-1.1, -1.05, 4.72, 0.8, 0.6, 0.42), (-0.4, -1.35, 4.60, 0.55, 0.4, 0.45), (-1.95, -0.3, 4.2, 0.42, 0.5, 0.6), (1.75, -0.7, 4.68, 0.6, 0.6, 0.38), (1.95, -0.5, 4.15, 0.35, 0.4, 0.5)], YS, aralik=0.09, yumusat=4)
    for s, z, dz in ((-1, 2.9, 0.9), (1, 3.4, 0.8)):                 # iki dal, uçlarında yaprak
        boru('dal', [(s * 1.7, -0.2, z), (s * 2.7, -0.35, z + 0.35 * dz), (s * 3.2, -0.4, z + dz)], (0.42, 0.28, 0.16), KB, C.KOK, n=14, seg=14)
        yigin('yap', [((s * (3.15 + 0.34 * COS(a)), -0.55, z + dz + 0.34 * S(a)), (0.44, 0.16, 0.27), (0, -math.degrees(a), 0)) for a in (0.4, 1.6, 2.8)], malzeme('kyap2', '#4aa848', 0.7), seg=18, hal=12)
    cekim('kovuk', 84, 96, 42, 78, 3, EC - 14)


# ---------------------------------------------------------------- duvarlar
def ortu(W, D, z, kalin, mal, rnd, yer=(0, 0), dal=0.22, r=1.1, eb=None):
    """Kenarı dalgalı, üstü düz yumuşak örtü (kar)."""
    P0 = yuvarlak(-W / 2, W / 2, -D / 2, D / 2, min(r, W * 0.45, D * 0.45), 8)
    P, f1, f2, yol = [], rnd.uniform(0, 6), rnd.uniform(0, 6), 0.0
    for k in range(len(P0)):
        a, b = Vector(P0[k]), Vector(P0[(k + 1) % len(P0)])
        m = max(1, round((b - a).length / 0.30))
        for t in range(m):
            p = a.lerp(b, t / m)
            yol += (b - a).length / m
            q = dal * (0.6 * S(yol * 2.3 + f1) + 0.4 * S(yol * 1.1 + f2))
            u = p.normalized()
            P.append((p.x + u.x * q, p.y + u.y * q))
    levha('ortuk', P, kalin, mal, bos('ortu', eb or C.KOK, (yer[0], yer[1], z), (90, 0, 0)), pah=kalin * 0.42)


def cicek3(x, y, z, renk_, r=0.46, yon=0):
    """Kameraya dönük iri çiçek."""
    b = bos('cc', C.KOK, (x, y, z), (-42, 0, yon))
    yp = malzeme('tac_' + renk_, renk_, 0.55, sss=0.15)
    yigin('tac', [((r * 0.62 * COS(PI2 * i / 5 + 0.3), 0, r * 0.62 * S(PI2 * i / 5 + 0.3)), (r * 0.50, r * 0.24, r * 0.50), (0, 0, 0)) for i in range(5)], yp, b, seg=16, hal=10)
    kure('orta', (0, -r * 0.22, 0), (r * 0.34, r * 0.24, r * 0.34), malzeme('orta', '#ffce2e' if renk_ != '#ffd23e' else '#f08a24', 0.4), b, seg=14, hal=8)


def cit(G, D, h, tohum, cicekler=(), yer=(0, 0, 0), yuv=0.7):
    """Budanmış yeşil çit: yumuşak kutu + üç tonda yaprak."""
    rnd = random.Random(tohum)
    x0, y0, z0 = yer
    Y = [malzeme('cit%d' % i, r, 0.8, r2=r2, aralik=(-0.2, H + 0.5), sss=0.05) for i, (r, r2) in enumerate((('#1d6b35', '#3f9e44'), ('#237a3a', '#55b548'), ('#2f8f3f', '#7acb52')))]
    kutu('govde', (x0, y0, z0 + h / 2), (G - 0.35, D - 0.35, h - 0.10), Y[0], C.KOK, pah=yuv, parca=6)
    L = ([], [], [])

    def yaprak(x, y, z, nx, ny, nz):
        r = rnd.uniform(0.34, 0.52)
        L[rnd.choices((0, 1, 2), (0.25, 0.45, 0.30 if nz > 0.5 else 0.12))[0]].append(((x0 + x, y0 + y, z0 + z), (r, r * 0.8, r * 0.55), (rnd.uniform(-35, 35) - 60 * ny * -1 * (abs(ny) > 0.5), rnd.uniform(-35, 35) + 60 * nx * (abs(nx) > 0.5), rnd.uniform(0, 180))))
    ad = 0.52
    for i in range(max(2, round(G / ad))):
        for j in range(max(2, round(D / ad))):                      # üst
            x, y = -G / 2 + (i + 0.5) * G / max(2, round(G / ad)), -D / 2 + (j + 0.5) * D / max(2, round(D / ad))
            kx, ky = max(0, abs(x) - G / 2 + yuv), max(0, abs(y) - D / 2 + yuv)
            yaprak(x * 0.96 + rnd.uniform(-0.2, 0.2), y * 0.94 + rnd.uniform(-0.2, 0.2), h - 0.16 - 0.42 * (kx * kx + ky * ky), 0, 0, 1)
        for j in range(max(2, round(h / ad))):                      # ön ve arka
            for s in (-1, 1):
                yaprak(-G / 2 + (i + 0.5) * G / max(2, round(G / ad)) + rnd.uniform(-0.2, 0.2), s * (D / 2 - 0.18), (j + 0.5) * h / max(2, round(h / ad)), 0, s, 0)
    for i in range(max(2, round(D / ad))):
        for j in range(max(2, round(h / ad))):
            for s in (-1, 1):
                yaprak(s * (G / 2 - 0.18), -D / 2 + (i + 0.5) * D / max(2, round(D / ad)) + rnd.uniform(-0.2, 0.2), (j + 0.5) * h / max(2, round(h / ad)), s, 0, 0)
    for m, l in zip(Y, L):
        yigin('yaprak', l, m, seg=10, hal=7)
    for (x, y, z), r in cicekler:
        cicek3(x, y, z, r, 0.56)


def bloklar(G, D, h, renkler, yatik, sekil=True):
    """Tahta oyuncak bloklar; ön yüzlerinde kakma şekiller. yatik: bloklar x boyunca dizilir."""
    n = len(renkler)
    KR = malzeme('kakma', '#fff3d6', 0.6)
    for i, (r, r2) in enumerate(renkler):
        M_ = malzeme('blk' + r, r, 0.42, kaplama=0.45, r2=r2, aralik=(-1.4, 1.4))
        boy = (G / n - 0.06, D - 0.05, h) if yatik else (G, D / n - 0.06, h)
        x, y = (-G / 2 + G / n * (i + 0.5), 0) if yatik else (0, -D / 2 + D / n * (i + 0.5))
        kutu('blok', (x, y, h / 2), boy, M_, C.KOK, pah=0.24)
        kutu('cerc', (x, y, h - 0.03), (boy[0] - 0.62, boy[1] - 0.80, 0.14), malzeme('blkc' + r, r2, 0.5), C.KOK, pah=0.06)
        if sekil and (yatik or i == 0):                             # ön yüz: yıldız, yuvarlak, kalp yerine üçgen
            b = bos('sk', C.KOK, (x, y - boy[1] / 2 - 0.02, h * 0.46))
            k = (i + (0 if yatik else 1)) % 3
            if k == 0:
                yildiz_kur(b, (0, 0, 0), 0.78, KR, kal=0.10)
            elif k == 1:
                levha('yuv', [(0.66 * COS(PI2 * t / 32), 0.66 * S(PI2 * t / 32)) for t in range(32)], 0.16, KR, b, pah=0.05)
            else:
                levha('ucg', [(-0.72, -0.55), (0.72, -0.55), (0, 0.72)], 0.16, KR, b, pah=0.06)


def buzlar(G, D, h, n, yatik, tohum):
    """Koyu mavi buz blokları, üstünde kar öbekleri."""
    rnd = random.Random(tohum)
    BZ = malzeme('dbuz', '#1f6fc4', 0.18, sss=0.10, kaplama=0.8, r2='#6db9f0', aralik=(-1.4, 1.6), isima=0.05)
    UB = malzeme('ubuz', '#2b7fd2', 0.16, sss=0.08, kaplama=0.8, r2='#4ea0e6', eksen='x' if yatik else 'y', aralik=(-1.6, 1.6), isima=0.05)
    DM = malzeme('damar', '#d3efff', 0.3, isima=0.25)
    for i in range(n):
        boy = (G / n - 0.08, D - 0.05, h) if yatik else (G, D / n - 0.08, h)
        x, y = (-G / 2 + G / n * (i + 0.5), 0) if yatik else (0, -D / 2 + D / n * (i + 0.5))
        kutu('blok', (x, y, h / 2), boy, BZ, C.KOK, pah=0.34)
        kutu('ust', (x, y, h), (boy[0] - 0.42, boy[1] - 0.50, 0.24), UB, C.KOK, pah=0.10)
        for k in range(2):
            kutu('piri', (x - 0.25 + 0.42 * k, y + 0.05, h + 0.13), (0.15 - 0.04 * k, min(boy[1], 3.2) * (0.42 - 0.14 * k), 0.04), DM, C.KOK, pah=0.015, rot=(0, 0, -30))
        if yatik or i == 0:
            kutu('damar', (x + rnd.uniform(-0.5, 0.5), y - boy[1] / 2, h * 0.45), (0.13, 0.06, h * 0.34), DM, C.KOK, pah=0.02, rot=(0, 34, 0))
    return rnd


def kayalik(G, D, h, tohum, seyrek=1.0):
    """Mağara duvarı: iç içe yontulmuş mor kayalar."""
    rnd = random.Random(tohum)
    T_ = [malzeme('mkaya%d' % i, r, 0.7, r2=r2, aralik=(-1.2, 1.3)) for i, (r, r2) in enumerate((('#46307e', '#7f63bd'), ('#3a2870', '#6d52ab'), ('#523a8e', '#8f74cb')))]
    nx, ny = max(1, round(G / 1.75 * seyrek)), max(1, round(D / 2.0 * seyrek))
    kutu('dolgu', (0, 0, h * 0.42), (G - 0.3, D - 0.6, h * 0.84), T_[1], C.KOK, pah=0.4)
    for i in range(nx):
        for j in range(ny):
            x, y = -G / 2 + G * (i + 0.5) / nx, -D / 2 + D * (j + 0.5) / ny
            r = rnd.uniform(0.96, 1.18)
            tas((x + rnd.uniform(-0.12, 0.12), y + rnd.uniform(-0.12, 0.12), h * 0.46 + rnd.uniform(-0.1, 0.25)), (min(r * 1.3 if nx == 1 else r, G / nx * 0.68), min(r * 1.05, D / ny * 0.68), h * 0.60), T_[rnd.randrange(3)], tohum * 31 + i * 7 + j)
    return rnd


KRIS = {'camg': ('#1fc4e8', '#c6fbff'), 'pembe': ('#f060c4', '#ffd6f2'), 'sari': ('#ffb52e', '#fff0b0')}


def kristaller(x, y, z, o, r, rnd, n=3):
    M_ = malzeme('kr' + r, KRIS[r][0], 0.14, isima=0.40, kaplama=0.8, r2=KRIS[r][1], aralik=(0, 2.2))
    for k in range(n):
        u = k - (n - 1) / 2
        kristal((x + 0.62 * o * u, y + 0.12 * (k % 2), z), 0.40 * o * (1 if k == n // 2 else 0.8), (1.9 if k == n // 2 else 1.2 + 0.2 * rnd.random()) * o, M_, rot=(-6, 20 * u, 25 * k))


KITAPR = ('#d8443c', '#2f7fd0', '#2f9e58', '#f0a92a', '#8a55c8', '#e8709a', '#1fa3a0')


def kitaplik(G, D, h, tohum, yatik, uc=True):
    """Kitaplık: ceviz gövde, önde renkli kitap sırtları, üstte birkaç yatık kitap."""
    rnd = random.Random(tohum)
    CV, CV2, IC = malzeme('ceviz', '#7a4224', 0.5, kaplama=0.35, r2='#9c5c33', aralik=(-1.4, 1.4)), malzeme('ceviz2', '#a9663a', 0.5, kaplama=0.35, r2='#bf7c49', eksen='y', aralik=(-2, 2)), malzeme('cevizi', '#3d1f14', 0.9)
    kutu('sirt', (0, 0.30, h / 2), (G, D - 0.60, h - 0.1), IC if yatik else CV, C.KOK, pah=0.08)
    kutu('taban', (0, 0, 0.14), (G, D, 0.28), CV, C.KOK, pah=0.07)
    kutu('tabla', (0, 0, h - 0.10), (G, D + 0.12, 0.34), CV2, C.KOK, pah=0.12)
    for k in range(1, 4 if yatik else 2):                           # tabladaki ince oluk
        kutu('oluk', (-G / 2 + G * k / 4 if yatik else 0, 0, h + 0.065), (0.07, D - 0.3, 0.03) if yatik else (0.07, D - 0.3, 0.03), CV, C.KOK, pah=0.01)
    x, son = -G / 2 + 0.10, G / 2 - 0.10
    while x < son - 0.12:                                           # öndeki kitaplar
        g = min(rnd.uniform(0.40, 0.72), son - x)
        b = (h - 0.62) * rnd.uniform(0.78, 0.98)
        r = KITAPR[rnd.randrange(7)]
        kutu('kitap', (x + g / 2, -D / 2 + 0.52, 0.28 + b / 2), (g - 0.05, 0.9, b), malzeme('ktp' + r, r, 0.55), C.KOK, pah=0.07)
        if g > 0.5:
            kutu('bant', (x + g / 2, -D / 2 + 0.06, 0.28 + b * 0.74), (g - 0.07, 0.06, 0.14), malzeme('ktbant', '#ffe2a0', 0.4), C.KOK, pah=0.01)
        x += g
    return rnd


def yatik_kitap(x, y, z, don, r, rnd, boy=(1.5, 2.0, 0.36)):
    b = bos('yk', C.KOK, (x, y, z), (0, 0, don))
    kutu('sayfa', (0.05, 0, boy[2] / 2), (boy[0] - 0.12, boy[1] - 0.14, boy[2] - 0.12), malzeme('sayfa', '#fff4dc', 0.8), b, pah=0.04)
    for zz in (0.04, boy[2] - 0.04):
        kutu('kap', (0, 0, zz), (boy[0], boy[1], 0.10), malzeme('ktp' + r, r, 0.55), b, pah=0.04)
    kutu('sirtk', (-boy[0] / 2, 0, boy[2] / 2), (0.12, boy[1], boy[2] + 0.02), malzeme('ktp' + r, r, 0.55), b, pah=0.05)


def kurulan(d, tur, i):
    """d dünyasının yatay / dikey duvarı."""
    ad = f'{tur}_{d}_{i}'
    yatik = tur == 'yatay'

    def f():
        G, D = (UZ, EN / SE) if yatik else (EN, UZ / SE)
        rnd = random.Random(i * 7 + DUNYA.index(d))
        o = D / 2
        if d == 'bahce':
            if yatik:
                C_ = [[((-3.1, -1.1, H + 0.05), '#ffffff'), ((-2.2, 0.2, H + 0.1), '#ff8fc0'), ((1.9, -1.62, 1.5), '#ffffff')], [((2.7, -0.8, H + 0.08), '#ffd23e'), ((-0.6, -1.72, 1.7), '#ff8fc0'), ((1.7, 0.5, H + 0.1), '#ffffff')]][i]
            else:
                C_ = [[((0.35, 2.9, H + 0.08), '#ff8fc0'), ((-0.5, 1.6, H + 0.1), '#ffffff')], [((-0.35, -2.4, H + 0.08), '#ffffff'), ((0.4, -3.5, H + 0.08), '#ffd23e')]][i]
            cit(G + (0.2 if yatik else -0.35), D - (0.45 if yatik else -0.2), H, i * 5 + (1 if yatik else 2), C_)
        elif d == 'oyuncak':
            A, B, Y_, M_, T_ = ('#2f74d8', '#5b9cf2'), ('#dd3f46', '#f7706c'), ('#2f9e5a', '#5cc982'), ('#8450cf', '#ab7cf0'), ('#1b9bb0', '#49c6d6')
            bloklar(G, D, H, ([[A, T_, A], [B, A, M_]] if yatik else [[A, M_, T_, A], [T_, A, B, A]])[i], yatik)
        elif d == 'kar':
            r = buzlar(G, D, H, 3 if yatik else 4, yatik, i + (3 if yatik else 9))
            KR = KARM()
            if yatik:
                for x, y, w, dd in ([(-2.9, 0.75, 3.0, 1.5), (3.1, -0.6, 1.9, 1.3)], [(0.5, 0.8, 3.4, 1.4), (-3.6, -0.5, 1.6, 1.4)])[i]:
                    ortu(w, dd, H + 0.12, 0.55, KR, r, (x, y), 0.24)
                for x in ([-3.7, -2.6, -1.9, 2.6, 3.6], [-3.9, -0.6, 0.4, 1.5, 3.8])[i]:
                    u = r.uniform(0.5, 1.0)
                    boru('sark', [(x, -o - 0.14, H - 0.05), (x, -o - 0.16, H - u * 0.6), (x, -o - 0.14, H - 0.05 - u)], (0.17, 0.10, 0.01), malzeme('sark', '#dff7ff', 0.12, kaplama=0.8, isima=0.12), C.KOK, n=10, seg=10)
            else:
                for x, y, w, dd in ([(-0.35, 3.0, 1.6, 2.4), (0.45, -2.3, 1.3, 1.8)], [(0.3, 0.6, 1.6, 2.8), (-0.45, -4.0, 1.2, 1.5)])[i]:
                    ortu(w, dd, H + 0.12, 0.55, KR, r, (x, y), 0.20)
        elif d == 'kristal':
            r = kayalik(G, D, H, i * 3 + (4 if yatik else 11))
            if yatik:
                kristaller(*((-2.3, -0.5) if i == 0 else (2.1, 0.0)), H * 0.72, 1.05, ('camg', 'pembe')[i], r)
            else:
                kristaller(*((0.1, 1.4) if i == 0 else (-0.1, -2.6)), H * 0.72, 0.92, ('pembe', 'camg')[i], r)
        else:
            r = kitaplik(G, D, H, i * 3 + (2 if yatik else 5), yatik)
            if yatik:
                if i == 0:
                    yatik_kitap(-2.6, 0.1, H + 0.06, 74, '#2f7fd0', r)
                    yatik_kitap(-2.5, 0.0, H + 0.42, 98, '#f0a92a', r, (1.3, 1.8, 0.32))
                else:
                    yatik_kitap(2.4, 0.1, H + 0.06, 100, '#2f9e58', r)
            elif i == 0:
                yatik_kitap(0.0, 2.6, H + 0.06, 8, '#d8443c', r)
                yatik_kitap(0.05, 2.6, H + 0.42, -14, '#1fa3a0', r, (1.3, 1.8, 0.32))
            else:
                yatik_kitap(0.0, -2.2, H + 0.06, -8, '#8a55c8', r)
        if yatik:
            cekim(ad, 112, 78, 56, 54, 2.5, EC)
        else:
            cekim(ad, 50, 156, 25, 90, 2.5, EC)
    return ad, f


def direk(d, i):
    """Köşe direği; duvardan biraz iri ve yüksek."""
    ad = f'direk_{d}_{i}'

    def f():
        rnd = random.Random(i + 40)
        if d == 'bahce':                                            # yuvarlak budanmış ağaççık
            Y = [malzeme('top%d' % k, r, 0.8, r2=r2, aralik=(1.2, 5.0), sss=0.05) for k, (r, r2) in enumerate((('#1d6b35', '#3f9e44'), ('#237a3a', '#5fbd4c'), ('#2f8f3f', '#8bd85a')))]
            kure('ic', (0, 0, 2.55), (1.72, 1.90, 1.80), Y[0], C.KOK, seg=40, hal=26)
            L = ([], [], [])
            for k in range(230):
                z = 1 - 2 * (k + 0.5) / 230
                a, q = k * 2.39996, math.sqrt(1 - z * z)
                r = rnd.uniform(0.32, 0.50)
                L[rnd.choices((0, 1, 2), (0.2, 0.45, 0.35 if z > 0.2 else 0.1))[0]].append(((1.72 * q * COS(a), 1.90 * q * S(a), 2.55 + 1.80 * z), (r, r * 0.8, r * 0.55), (rnd.uniform(-30, 30) - math.degrees(q * S(a)) * 0.9, rnd.uniform(-30, 30) + math.degrees(q * COS(a)) * 0.9, rnd.uniform(0, 180))))
            for m, l in zip(Y, L):
                yigin('yaprak', l, m, seg=10, hal=7)
            if i:
                for x, y, z, r in ((-0.85, -1.05, 3.75, '#ff8fc0'), (0.55, -1.45, 3.35, '#ffffff'), (0.2, -0.35, 4.35, '#ff8fc0'), (-0.35, -1.85, 2.55, '#ffffff'), (1.15, -0.6, 3.75, '#ffffff')):
                    cicek3(x, y, z, r, 0.52)
        elif d == 'oyuncak':                                        # oyuncak kale kulesi
            r, r2 = (('#f2a71b', '#ffd05a'), ('#dd3f46', '#f7706c'))[i]
            GV, KP = malzeme('kule', '#f1d3a0', 0.55, r2='#fbe6c2', aralik=(0, 3.2)), malzeme('kulek' + r, r, 0.4, kaplama=0.5, r2=r2, aralik=(-0.2, 1.4))
            levha('govde', [(1.50 * COS(PI2 * k / 40), 1.60 * S(PI2 * k / 40)) for k in range(40)], 3.1, GV, bos('gv', C.KOK, (0, 0, 1.55), (90, 0, 0)), pah=0.12)
            halka('bant', 1.53, 0.17, malzeme('kuleb', '#2f74d8', 0.45, kaplama=0.4), C.KOK, (0, 0, 0.75), n=32, ry=1.62)
            halka('bant2', 1.55, 0.20, KP, C.KOK, (0, 0, 3.05), n=32, ry=1.64)
            kure('kubbe', (0, 0, 3.12), (1.50, 1.58, 1.45), KP, C.KOK, sekil=lambda x, y, z: (x, y, max(z, 0)), seg=48, hal=30)
            kure('top', (0, 0, 4.70), 0.38, malzeme('kuleb', '#2f74d8', 0.45, kaplama=0.4), C.KOK, seg=24, hal=16)
        elif d == 'kar':
            if i:                                                   # karlı küçük çam
                CM = malzeme('dcam', '#14674a', 0.75, r2='#35a06c', aralik=(0.6, 5.0))
                for z, r, h in ((0.55, 1.75, 2.0), (1.75, 1.45, 1.9), (2.95, 1.10, 1.9)):
                    dil = lambda q: (lambda x, y, z_: (x * (1 - 0.86 * max(0, z_)) * (1 + q * COS(8 * math.atan2(y, x))), y * (1 - 0.86 * max(0, z_)) * (1 + q * COS(8 * math.atan2(y, x))), z_ if z_ > 0 else z_ * 0.2))
                    kure('kat', (0, 0, z), (r, r * 1.12, h), CM, C.KOK, sekil=dil(0.07), seg=80, hal=36)
                    kure('kk', (0, -0.02, z + 0.36 * h), (r * 0.76, r * 0.84, h * 0.72), KARM(), C.KOK, sekil=dil(0.13), seg=80, hal=36)
            else:                                                   # karlı buz sütunu
                BZ = malzeme('dbuzs', '#1f6fc4', 0.18, sss=0.10, kaplama=0.8, r2='#79c3f4', aralik=(-1.8, 1.8), isima=0.05)
                kutu('sutun', (0, 0, 1.75), (2.95, 3.5, 3.5), BZ, C.KOK, pah=0.5)
                kaynastir('tepe', [(-0.55, 0.1, 3.55, 1.0, 1.25, 0.6), (0.6, 0.0, 3.55, 0.95, 1.2, 0.55), (0, -0.7, 3.45, 1.1, 0.9, 0.5), (0, 0.2, 3.9, 0.95, 1.0, 0.62), (-1.1, -1.35, 3.05, 0.35, 0.35, 0.55), (0.75, -1.5, 3.1, 0.38, 0.3, 0.45)], KARM(), aralik=0.09, yumusat=5)
                kutu('damar', (0.45, -1.76, 1.6), (0.15, 0.06, 1.2), malzeme('damar', '#d3efff', 0.3, isima=0.25), C.KOK, pah=0.02, rot=(0, 34, 0))
        elif d == 'kristal':
            r = kayalik(3.1, 3.7, 3.2, 60 + i, 1.15)
            kristaller(0, -0.2, 2.35, 1.45, ('camg', 'pembe')[i], r)
        else:                                                       # oymalı ayak, üstünde lamba / kitap yığını
            CV, CV2 = malzeme('cevizd', '#6b3a20', 0.45, kaplama=0.4, r2='#94552e', aralik=(-1.6, 1.6)), malzeme('ceviz2d', '#b06d3f', 0.5, kaplama=0.35)
            kutu('ayak', (0, 0, 1.6), (2.75, 3.4, 3.2), CV, C.KOK, pah=0.22)
            kutu('pano', (0, -1.72, 1.55), (1.7, 0.12, 1.9), CV2, C.KOK, pah=0.06)
            kutu('baslik', (0, 0, 3.25), (3.05, 3.75, 0.42), CV2, C.KOK, pah=0.16)
            if i == 0:
                boru('lsap', [(0, 0, 3.4), (0, 0, 3.8), (0, 0, 4.1)], (0.62, 0.24, 0.20), ALTIN(), C.KOK, n=12, seg=20)
                kure('lamba', (0, 0, 4.72), (0.92, 0.92, 0.92), malzeme('lamba', '#ffd873', 0.4, isima=0.75, r2='#fff6cf', aralik=(-0.9, 0.6)), C.KOK, seg=40, hal=26)
                halka('lk', 0.60, 0.10, ALTIN(), C.KOK, (0, 0, 4.02), n=24)
            else:
                yatik_kitap(0.0, 0.0, 3.46, 12, '#2f7fd0', r_ := random.Random(3), (1.9, 2.3, 0.46))
                yatik_kitap(0.05, 0.05, 3.92, -10, '#d8443c', r_, (1.7, 2.1, 0.44))
                yatik_kitap(-0.05, 0.0, 4.36, 22, '#f0a92a', r_, (1.5, 1.9, 0.40))
        cekim(ad, 58, 84, 29, 62, 2.5, EC)
    return ad, f


# ---------------------------------------------------------------- yer döşemeleri (dikişsiz, 360 px)
TZ = 36.0


def sarmal(x, y, pay):
    """Döşemenin kenarına düşen parçanın öbür kenardaki kopyaları."""
    return [(x + i * TZ, y + j * TZ) for i in (-1, 0, 1) for j in (-1, 0, 1) if abs(x + i * TZ) < TZ / 2 + pay and abs(y + j * TZ) < TZ / 2 + pay]


def serp(n, uzak, rnd):
    """Birbirine en az `uzak` duran noktalar (döşeme kenarından sararak)."""
    P = []
    for _ in range(n * 60):
        if len(P) >= n:
            break
        x, y = rnd.uniform(-TZ / 2, TZ / 2), rnd.uniform(-TZ / 2, TZ / 2)
        if all(min(abs(x - a), TZ - abs(x - a)) ** 2 + min(abs(y - b), TZ - abs(y - b)) ** 2 > uzak * uzak for a, b in P):
            P.append((x, y))
    return P


def duz(r, z=0.0):
    nesne('duz', [(-40, -40, z), (40, -40, z), (40, 40, z), (-40, 40, z)], [(0, 1, 2, 3)], malzeme('duz' + r, r, 0.95), C.KOK)


def tumsek(r, r2, rnd, genlik, dalga=3):
    """Dikişsiz yumuşak tümsekli yüzey (kar)."""
    D = [(rnd.randint(-dalga, dalga), rnd.randint(-dalga, dalga), rnd.uniform(0, 6), rnd.uniform(0.4, 1)) for _ in range(9)]
    n = 150
    boy = TZ + 8
    V = []
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = -boy / 2 + boy * i / n, -boy / 2 + boy * j / n
            V.append((x, y, genlik * sum(g * S(PI2 * (a * x + b * y) / TZ + f) for a, b, f, g in D) / 3))
    F = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    nesne('tumsek', V, F, malzeme('tum' + r, r, 0.85, r2=r2, aralik=(-genlik, genlik)), C.KOK)


def zemin(d):
    """Labirentin yolu: açık, az doygun, sakin."""
    def f():
        rnd = random.Random(DUNYA.index(d) + 5)
        if d == 'bahce':                                            # krem çakıl
            duz('#e6d8b6')
            M_ = [malzeme('ck%d' % i, r, 0.9) for i, r in enumerate(('#efe4c8', '#eadcbc', '#f3ead3', '#e6d6b4'))]
            L = [[], [], [], []]
            for x, y in serp(430, 1.35, rnd):
                r, k, a = rnd.uniform(0.62, 0.95), rnd.randrange(4), rnd.uniform(0, 180)
                L[k] += [((X, Y, 0), (r, r * rnd.uniform(0.7, 0.9), 0.20), (0, 0, a)) for X, Y in sarmal(x, y, 1.2)]
            for m, l in zip(M_, L):
                yigin('cakil', l, m, seg=18, hal=10)
        elif d == 'oyuncak':                                        # açık ahşap
            duz('#dcbf8f', -0.16)
            M_ = [malzeme('tht%d' % i, r, 0.75) for i, r in enumerate(('#f0d9ae', '#ecd2a3', '#f4e0ba', '#e9cd9b'))]
            DM = malzeme('thd', '#e2c390', 0.8)
            for j in range(6):
                y, x = -TZ / 2 + 6 * (j + 0.5), -TZ / 2 + (j * 7.3) % TZ
                for k, g in enumerate((TZ * 0.56, TZ * 0.44)):
                    for X, Y in sarmal(x + g / 2, y, g / 2 + 1):
                        kutu('tahta', (X, Y, -0.45), (g - 0.10, 5.90, 0.9), M_[(j * 2 + k * 3 + (j > 2)) % 4], C.KOK, pah=0.14)
                        for t in range(3):
                            s = random.Random(j * 10 + k * 3 + t)
                            yy, xx = Y - 1.9 + 1.8 * t + s.uniform(-0.3, 0.3), X + s.uniform(-g * 0.2, g * 0.2)
                            boru('dmr', [(xx - g * 0.22, yy, 0), (xx, yy + s.uniform(-0.25, 0.25), 0), (xx + g * 0.22, yy, 0)], (0.01, 0.07, 0.01), DM, C.KOK, n=14, seg=6, yassi=1)
                    x += g
        elif d == 'kar':                                            # basılmış açık kar
            tumsek('#dfe9f5', '#f3f8fd', rnd, 0.16)
            yigin('pul', [((X, Y, 0.10), rnd.uniform(0.07, 0.13), (0, 0, 0)) for x, y in serp(46, 3.2, rnd) for X, Y in sarmal(x, y, 0.5)], malzeme('pul', '#ffffff', 0.4, isima=0.2))
        elif d == 'kristal':                                        # açık lila taş
            duz('#bfb2da', -0.3)
            M_ = [malzeme('lt%d' % i, r, 0.85) for i, r in enumerate(('#d9d0ec', '#d3c9e8', '#dfd7f0', '#cec3e4'))]
            hh = TZ / 5
            for r in range(5):
                ge = [rnd.uniform(0.8, 1.25) for _ in range(4)]
                x = -TZ / 2 + (hh * 0.55 if r % 2 else 0)
                for k in range(4):
                    g = ge[k] / sum(ge) * TZ
                    dn, z = rnd.uniform(-1.6, 1.6), rnd.uniform(-0.04, 0.04)
                    for X, Y in sarmal(x + g / 2, -TZ / 2 + hh * (r + 0.5), g / 2 + 1):
                        kutu('lt', (X, Y, -0.5 + z), (g - 0.30, hh - 0.30, 1.0), M_[(k * 3 + r * 2) % 4], C.KOK, pah=0.42, rot=(0, 0, dn))
                    x += g
        else:                                                       # açık halı, kendi renginde baklava deseni
            duz('#ecd9cf')
            DS, NK = malzeme('hali1', '#e8d1c6', 0.95), malzeme('hali2', '#f4e6de', 0.95)
            a = TZ / 4
            for i in range(-6, 7):
                for s in (-1, 1):
                    boru('ip', [(i * a - 30, -30 * s, -0.17), (i * a, 0, -0.17), (i * a + 30, 30 * s, -0.17)], (0.26, 0.26, 0.26), DS, C.KOK, n=20, seg=8)
            for i in range(-3, 4):
                for j in range(-6, 7):
                    X, Y = i * a + (a / 2 if j % 2 else 0), j * a / 2
                    if abs(X) < TZ / 2 + 2 and abs(Y) < TZ / 2 + 2:
                        yigin('nakis', [((X + 0.95 * COS(PI2 * k / 4), Y + 0.95 * S(PI2 * k / 4), 0), (0.62, 0.34, 0.12), (0, 0, 90 * k)) for k in range(4)] + [((X, Y, 0), (0.30, 0.30, 0.14), (0, 0, 0))], NK)
        cekim('zemin_' + d, 360, 360, 180, 180, 2, 90)
    return 'zemin_' + d, f


def dis(d):
    """Labirentin dışındaki yer: yoldan koyu, duvarın çerçevesi gibi."""
    def f():
        rnd = random.Random(DUNYA.index(d) + 15)
        if d == 'bahce':                                            # çimen
            tumsek('#7cc255', '#92d264', rnd, 0.5)
            OT = [malzeme('oth%d' % i, r, 0.8) for i, r in enumerate(('#6ab54a', '#a2dc72'))]
            for q, m in enumerate(OT):
                L = []
                for x, y in serp(75, 2.4, rnd):
                    for X, Y in sarmal(x, y, 1.4):
                        L += [((X + 0.30 * u, Y + 0.30 * abs(u) * -1, 0.35), (0.13, 0.50, 0.10), (0, 0, -28 * u)) for u in (-1, 0, 1)]
                yigin('ot', L, m, seg=8, hal=6)
            for x, y in serp(9, 7.5, rnd):
                for X, Y in sarmal(x, y, 1):
                    yigin('pap', [((X + 0.42 * COS(PI2 * k / 5), Y + 0.42 * S(PI2 * k / 5), 0.6), (0.30, 0.30, 0.12), (0, 0, 0)) for k in range(5)], malzeme('pap', '#ffffff', 0.7))
                    kure('papo', (X, Y, 0.66), (0.24, 0.24, 0.14), malzeme('orta', '#ffce2e', 0.4), C.KOK, seg=12, hal=8)
        elif d == 'oyuncak':                                        # yapboz minder
            M_ = [malzeme('mnd%d' % i, r, 0.9) for i, r in enumerate(('#79bfe2', '#8ccbe9'))]
            a = TZ / 4
            for i in range(-3, 4):
                for j in range(-3, 4):
                    X, Y = (i + 0.5) * a, (j + 0.5) * a
                    kutu('mnd', (X, Y, -0.5), (a - 0.10, a - 0.10, 1.0), M_[(i + j) % 2], C.KOK, pah=0.22)
                    for ux, uy in ((1, 0), (0, 1)):
                        s = 1 if (i * 3 + j * 5) % 4 < 2 else -1
                        px, py = X + ux * a / 2, Y + uy * a / 2
                        t = s * 0.85
                        boru('dis', [(px + ux * (t + 0.95 * COS(q) * s) + uy * 0.95 * S(q), py + uy * (t + 0.95 * COS(q) * s) + ux * 0.95 * S(q), -0.02) for q in [math.radians(-138 + 276 * k / 12) for k in range(13)]], [0.10] * 13, malzeme('mndc', '#68afd4', 0.9), C.KOK, n=40, seg=8)
        elif d == 'kar':
            tumsek('#a9c6e8', '#c9ddf3', rnd, 0.8)
            yigin('pul', [((X, Y, 0.8), rnd.uniform(0.09, 0.18), (0, 0, 0)) for x, y in serp(60, 3.0, rnd) for X, Y in sarmal(x, y, 0.5)], malzeme('pul', '#ffffff', 0.4, isima=0.2))
        elif d == 'kristal':
            tumsek('#57427f', '#6c5698', rnd, 0.7)
            M_ = [malzeme('mgc%d' % i, r, 0.85) for i, r in enumerate(('#6f5a9e', '#7d68ad', '#4e3a75'))]
            for x, y in serp(48, 3.2, rnd):
                r, k, q = rnd.uniform(0.4, 1.0), rnd.randrange(3), rnd.uniform(0, 180)
                for X, Y in sarmal(x, y, 1.2):
                    yigin('ck', [((X, Y, 0.35), (r, r * 0.76, 0.4), (0, 0, q))], M_[k], seg=14, hal=9)
        else:                                                       # balıksırtı parke
            duz('#6f4527', -0.5)
            M_ = [malzeme('prk%d' % i, r, 0.6, kaplama=0.2) for i, r in enumerate(('#a06a3e', '#96613a', '#ab7446', '#8e5a35'))]
            en, boy = TZ / 12, TZ / 3                               # 3 × 12: kareye sarar
            for j in range(-8, 8):
                for i in range(-3, 4):
                    x, y = i * boy + (boy / 2 if j % 2 else 0) + (0 if j % 4 < 2 else boy * 0.22), (j + 0.5) * en
                    if abs(y) < TZ / 2 + 2 and abs(x) < TZ / 2 + boy:
                        kutu('prk', (x, y, -0.45), (boy - 0.09, en - 0.09, 0.9), M_[((i % 3) * 5 + (j % 12) * 3 + (j % 12) // 4) % 4], C.KOK, pah=0.10)
        cekim('dis_' + d, 360, 360, 180, 180, 1.6, 90)
    return 'dis_' + d, f


# ---------------------------------------------------------------- dış süsler
def sus(d, i):
    ad = f'sus_{d}_{i}'

    def f():
        rnd = random.Random(i + 70)
        gen, yuk, ay = 116, 124, 100
        if d == 'bahce':
            if i == 0:
                govde(5.0, 0.85, malzeme('agcg', '#7a4a2b', 0.85, r2='#b0744a', aralik=(0, 5)), 0.2)
                T = [(0, 0, 6.6, 2.5), (-2.3, -0.2, 5.6, 1.75), (2.3, -0.2, 5.8, 1.7), (-1.1, -0.6, 8.3, 1.7), (1.3, -0.5, 8.3, 1.55), (0, -1.5, 5.6, 1.6)]
                yaprakla(T, 3, 4.0, 9.6, 0.46)
                for x, z in ((-2.6, 5.6), (-1.0, 6.3), (0.5, 5.3), (2.5, 6.2), (1.2, 7.7), (-0.9, 8.6), (-0.2, 7.1)):
                    y = min(v - math.sqrt(max(0, o * o - (x - u) ** 2 - (z - t) ** 2)) for u, v, t, o in T if o * o > (x - u) ** 2 + (z - t) ** 2)
                    kure('elma', (x, y - 0.16, z), 0.46, malzeme('elma', '#e5342f', 0.3, kaplama=0.6, r2='#ff7a5c', aralik=(-0.4, 0.5)), C.KOK, seg=22, hal=14)
            elif i == 1:                                            # çiçekli çalı
                T = [(-2.6, 0, 1.3, 1.7), (0, 0.1, 2.2, 2.4), (2.6, 0, 1.4, 1.75), (0.6, -1.2, 1.2, 1.6), (-1.2, -1.1, 1.2, 1.55)]
                yaprakla(T, 5, 0.0, 4.4, 0.46)
                for k, (x, z) in enumerate(((-3.2, 1.9), (-2.1, 2.5), (-1.4, 1.2), (-0.7, 3.6), (0.3, 2.4), (1.1, 3.7), (1.3, 1.3), (2.4, 2.5), (3.4, 1.7), (-0.2, 1.0))):
                    y = min([v - math.sqrt(max(0, o * o - (x - u) ** 2 - (z - t) ** 2)) for u, v, t, o in T if o * o > (x - u) ** 2 + (z - t) ** 2] or [-0.6])
                    cicek3(x, y - 0.22, z, ('#ff8fc0', '#ffffff', '#ffd23e')[k % 3], 0.72)
            else:                                                   # taş çeşme
                TS, TS2, SU = malzeme('cesme', '#a9b3c0', 0.8, r2='#dfe5ec', aralik=(-1.0, 1.0)), malzeme('cesme2', '#c9d1db', 0.8), malzeme('csu', '#2ea6e2', 0.12, kaplama=0.8, r2='#8fdcfb', aralik=(-0.2, 0.2), isima=0.1)
                silindir('havuz', 4.0, 0, 1.6, TS, pah=0.3)
                halka('kenar', 3.7, 0.42, TS2, C.KOK, (0, 0, 1.75), n=40)
                silindir('su', 3.5, 1.4, 1.78, SU, pah=0.05)
                silindir('orta', 0.75, 1.5, 3.7, TS)
                kure('tas', (0, 0, 3.9), (1.9, 1.9, 0.75), TS2, C.KOK, sekil=lambda x, y, z: (x, y, min(z, 0.25)), seg=48, hal=24)
                silindir('su2', 1.62, 3.9, 4.16, SU, pah=0.05)
                FS = malzeme('fsu', '#a9e6ff', 0.15, kaplama=0.8, isima=0.25)
                for k in range(8):
                    a = PI2 * k / 8 + 0.3
                    boru('fis', [(0.1 * COS(a), 0.1 * S(a), 4.2), (0.55 * COS(a), 0.55 * S(a), 5.9), (1.25 * COS(a), 1.25 * S(a), 5.7), (1.9 * COS(a), 1.9 * S(a), 4.0)], (0.10, 0.16, 0.17, 0.20), FS, C.KOK, n=22, seg=10)
                    yigin('dml', [((2.5 * COS(a), 2.5 * S(a), 2.0), (0.30, 0.30, 0.12), (0, 0, 0))], FS)
                yigin('nlf', [((x, y, 1.86), (0.62, 0.62, 0.08), (0, 0, 0)) for x, y in ((-2.6, -1.4), (2.3, -1.9), (0.3, -2.9))], malzeme('nilufer', '#3fa04a', 0.7))
        elif d == 'oyuncak':
            if i == 0:                                              # oturan oyuncak ayı
                A, B = malzeme('ayi', '#b9793f', 0.85, r2='#d99a5a', aralik=(-2, 2), sss=0.08), malzeme('ayi2', '#f7dcae', 0.85)
                g = bos('ayi', C.KOK, (0, 0, 0), (0, 0, 14))
                kure('gvd', (0, 0, 2.3), (2.3, 2.0, 2.4), A, g, seg=48, hal=30)
                kure('gbk', (0, -0.55, 2.2), (1.55, 1.6, 1.7), B, g, seg=40, hal=26)
                kure('kfa', (0, -0.2, 6.0), (2.25, 2.05, 2.0), A, g, seg=48, hal=30)
                kure('brn', (0, -1.75, 5.55), (1.05, 0.85, 0.80), B, g, seg=32, hal=20)
                kure('bnr', (0, -2.55, 5.85), (0.36, 0.24, 0.26), SIYAH(), g, seg=20, hal=14)
                boru('agz', [(-0.42, -2.45, 5.30), (0, -2.60, 5.12), (0.42, -2.45, 5.30)], (0.06, 0.08, 0.06), SIYAH(), g, n=12, seg=8)
                for s in (-1, 1):
                    kure('klk', (s * 1.65, -0.1, 7.5), (0.85, 0.55, 0.85), A, g, seg=30, hal=20)
                    kure('klki', (s * 1.65, -0.48, 7.5), (0.50, 0.30, 0.50), B, g, seg=24, hal=16)
                    kure('goz', (s * 0.85, -2.0, 6.35), (0.27, 0.17, 0.34), SIYAH(), g, seg=20, hal=14)
                    kure('gi', (s * 0.85 - 0.08, -2.16, 6.47), 0.09, PARLAK(), g, seg=10, hal=8)
                    kure('bck', (s * 1.75, -2.0, 0.95), (0.95, 1.5, 0.95), A, g, rot=(0, 0, s * 16), seg=36, hal=24)
                    kure('tbn', (s * 2.1, -3.35, 1.0), (0.62, 0.22, 0.64), B, g, rot=(0, 0, s * 16), seg=24, hal=16)
                    boru('kol', [(s * 1.7, -0.4, 3.7), (s * 2.7, -1.0, 2.8), (s * 2.5, -1.7, 2.1)], (0.70, 0.66, 0.62), A, g, n=16, seg=22)
                boru('fyn', [(-1.0, -1.75, 4.15), (0, -2.0, 4.0), (1.0, -1.75, 4.15)], (0.50, 0.16, 0.50), malzeme('fyn', '#e0463f', 0.6), g, n=20, seg=16)
            elif i == 1:                                            # üst üste küpler ve top
                for x, y, z, r, r2, dn in ((-1.7, 0.6, 1.5, '#2f74d8', '#5b9cf2', 8), (1.6, 0.9, 1.5, '#2f9e5a', '#5cc982', -12), (-0.1, 0.7, 4.4, '#f2a71b', '#ffd05a', 20)):
                    b = bos('kb', C.KOK, (x, y, z), (0, 0, dn))
                    kutu('kup', (0, 0, 0), (2.9, 2.9, 2.9), malzeme('kp' + r, r, 0.42, kaplama=0.45, r2=r2, aralik=(-1.4, 1.4)), b, pah=0.32)
                    yildiz_kur(b, (0, -1.46, 0), 1.0, malzeme('kakma', '#fff3d6', 0.6), kal=0.08)
                n_ = 6
                for k in range(n_):                                 # dilimli top
                    a0, a1 = PI2 * k / n_, PI2 * (k + 1) / n_
                    kure('dlm', (0.6, -3.1, 1.45), 1.45, malzeme('dlm%d' % (k % 3), ('#e0463f', '#ffffff', '#2f74d8')[k % 3], 0.35, kaplama=0.6), C.KOK, rot=(20, 24, 0), seg=60, hal=36,
                         sekil=lambda x, y, z, a0=a0, a1=a1: (lambda a, q: (q * COS(a0 + (a1 - a0) * a), q * S(a0 + (a1 - a0) * a), z))((math.atan2(y, x) % PI2) / PI2, math.hypot(x, y)))
            else:                                                   # oyuncak roket
                GV, KR, MV = malzeme('rkt', '#f4f7fb', 0.35, kaplama=0.6), malzeme('rkt2', '#e0463f', 0.4, kaplama=0.6), malzeme('rkt3', '#2f74d8', 0.3, kaplama=0.7)
                boru('gvd', [(0, 0, 1.6), (0, 0, 3.2), (0, 0, 5.6), (0, 0, 7.4)], (1.55, 2.0, 1.75, 1.05), GV, C.KOK, n=36, seg=44)
                boru('brn', [(0, 0, 7.0), (0, 0, 8.0), (0, 0, 9.3)], (1.24, 0.90, 0.06), KR, C.KOK, n=20, seg=40)
                halka('pen', 0.86, 0.22, KR, C.KOK, (0, -1.78, 5.0), (84, 0, 0))
                kure('cam', (0, -1.70, 5.0), (0.80, 0.26, 0.80), MV, C.KOK, seg=36, hal=22)
                kure('cp', (-0.25, -1.98, 5.28), (0.20, 0.06, 0.20), PARLAK(), C.KOK, seg=12, hal=8)
                for a in (-90, 30, 150):
                    b = bos('kn', C.KOK, (0, 0, 0), (0, 0, a))
                    levha('kanat', [(1.3, 1.2), (3.2, 0.1), (3.5, 1.4), (1.7, 3.9)], 0.5, KR, b, pah=0.16)
                boru('ek', [(0, 0, 0.9), (0, 0, 1.3), (0, 0, 1.8)], (1.25, 1.1, 1.3), malzeme('rkt4', '#f2a71b', 0.35, kaplama=0.6), C.KOK, n=10, seg=36)
        elif d == 'kar':
            if i == 0:
                cam_agaci('#14674a', '#35a06c', '#7a4a2b', kar=True, boy=0.95)
            elif i == 1:                                            # kardan adam
                KR, KM = KARM(), malzeme('komur', '#2c2f3d', 0.6)
                for z, r in ((1.75, 2.15), (4.7, 1.62), (7.0, 1.25)):
                    kure('top', (0, 0, z), (r, r, r * 0.94), KR, C.KOK, seg=48, hal=30)
                for s in (-1, 1):
                    kure('gz', (s * 0.45, -1.16, 7.25), (0.17, 0.12, 0.21), KM, C.KOK, seg=16, hal=12)
                    boru('dal', [(s * 1.4, -0.2, 5.0), (s * 2.6, -0.4, 5.7), (s * 3.3, -0.5, 6.6)], (0.16, 0.13, 0.08), malzeme('dalk', '#6b4026', 0.8), C.KOK, n=12, seg=10)
                    boru('dalc', [(s * 2.7, -0.4, 5.85), (s * 3.2, -0.45, 5.85)], (0.10, 0.05), malzeme('dalk', '#6b4026', 0.8), C.KOK, n=6, seg=8)
                boru('hvc', [(0, -1.15, 6.95), (0.05, -1.75, 6.90), (0.1, -2.25, 6.85)], (0.24, 0.15, 0.02), malzeme('havuc', '#f58220', 0.5), C.KOK, n=12, seg=14)
                boru('gls', [(-0.48, -1.14, 6.60), (0, -1.28, 6.42), (0.48, -1.14, 6.60)], (0.07, 0.08, 0.07), KM, C.KOK, n=12, seg=8)
                for z in (5.2, 4.4):
                    kure('dgm', (0, -1.58, z), 0.20, KM, C.KOK, seg=16, hal=12)
                halka('atk', 1.18, 0.38, malzeme('atkk', '#e0463f', 0.8), C.KOK, (0, 0, 5.98), n=32)
                boru('atu', [(0.75, -1.15, 5.9), (0.95, -1.55, 5.1), (0.85, -1.70, 4.2)], (0.32, 0.36, 0.36), malzeme('atkk', '#e0463f', 0.8), C.KOK, n=14, seg=16, yassi=0.4)
                boru('spk', [(0, 0, 7.95), (0, 0, 8.7), (0, 0, 9.5)], (0.98, 0.95, 0.98), malzeme('spk', '#2b3f8f', 0.6), C.KOK, n=14, seg=36)
                halka('spkk', 1.25, 0.20, malzeme('spk', '#2b3f8f', 0.6), C.KOK, (0, 0, 7.98), n=32)
                halka('spkb', 1.0, 0.16, malzeme('atkk', '#e0463f', 0.8), C.KOK, (0, 0, 8.3), n=32)
            else:                                                   # kar evi
                KR, AR, IC = malzeme('iglo', '#d3e6f7', 0.6, sss=0.2, r2='#ffffff', aralik=(0, 4.5)), malzeme('igloa', '#8fb9de', 0.8), malzeme('igloi', '#28486f', 0.9)
                kure('kbb', (0, 0.6, 0), (4.0, 4.0, 4.3), AR, C.KOK, sekil=lambda x, y, z: (x, y, max(z, 0)), seg=60, hal=40)
                for k in range(5):
                    t0, t1 = math.radians(18 * k), math.radians(18 * (k + 1))
                    m = (14, 13, 11, 8, 4)[k]
                    for j in range(m):
                        a0 = PI2 * (j + 0.5 * (k % 2)) / m
                        V = []
                        for q in (4.02, 4.26):
                            for t, a in ((t0 + 0.02, a0 + 0.03), (t0 + 0.02, a0 + PI2 / m - 0.03), (t1 - 0.02, a0 + PI2 / m - 0.03), (t1 - 0.02, a0 + 0.03)):
                                V.append((q * COS(t) * COS(a), 0.6 + q * COS(t) * S(a), q * 1.06 * S(t)))
                        o = nesne('tgl', V, [(4, 5, 6, 7), (0, 3, 2, 1), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], KR, C.KOK)
                        md = o.modifiers.new('p', 'BEVEL')
                        md.width, md.segments, md.limit_method = 0.09, 3, 'NONE'
                P = [(1.65 * COS(math.pi * k / 20), 2.3 * S(math.pi * k / 20)) for k in range(21)]
                levha('tunel', P + [(-1.65, 0), (1.65, 0)], 2.6, KR, C.KOK, y=-3.7, pah=0.2)
                levha('agz', [(x * 0.72, z * 0.76) for x, z in P], 0.3, IC, C.KOK, y=-4.92, pah=0.05)
        elif d == 'kristal':
            if i == 0:
                T_ = malzeme('mkaya0', '#46307e', 0.7, r2='#7f63bd', aralik=(-1.2, 1.3))
                for x, y, r in ((-2.4, 0, 1.5), (2.3, 0.2, 1.6), (0, -1.0, 1.7), (0.4, 1.2, 1.6)):
                    tas((x, y, 0.7), (r, r, r * 0.8), T_, round(x * 10 + 60))
                for x, y, r, b, m, e in ((0, 0.2, 1.05, 8.2, 'camg', 2), (-1.7, 0, 0.80, 5.6, 'camg', -18), (1.75, -0.2, 0.78, 5.2, 'pembe', 20), (-0.7, -1.1, 0.62, 3.4, 'pembe', -9), (2.9, 0.2, 0.55, 3.0, 'camg', 34), (-2.9, 0.1, 0.5, 2.8, 'pembe', -36)):
                    kristal((x, y, 0.4), r, b, malzeme('bkr' + m, KRIS[m][0], 0.14, isima=0.35, kaplama=0.8, r2=KRIS[m][1], aralik=(0, 7)), rot=(-4, e, 20 * x))
            elif i == 1:                                            # ışıklı mantarlar
                for x, y, o, r, r2 in ((-1.6, 0.3, 1.0, '#1fb9a8', '#a5fff0'), (1.5, 0.5, 0.78, '#f060c4', '#ffd0ee'), (0.4, -1.4, 0.52, '#1fb9a8', '#a5fff0'), (-3.2, -0.8, 0.42, '#f060c4', '#ffd0ee')):
                    b = bos('mn', C.KOK, (x, y, 0))
                    b.scale = (o,) * 3
                    boru('sap', [(0, 0, 0), (0.2, 0, 2.6), (0, 0, 5.2)], (0.85, 0.62, 0.72), malzeme('msap', '#f3ead9', 0.7, r2='#ffffff', aralik=(0, 5)), b, n=16, seg=24)
                    kure('spk', (0, 0, 5.0), (2.7, 2.6, 2.3), malzeme('mspk' + r, r, 0.4, kaplama=0.5, r2=r2, aralik=(-0.4, 2.3), isima=0.28), b, sekil=lambda x_, y_, z: (x_, y_, max(z, -0.12)), seg=50, hal=30)
                    yigin('ben', [((2.75 * COS(a) * q, 2.65 * S(a) * q, 5.0 + 2.35 * math.sqrt(1 - q * q)), (0.42, 0.42, 0.22), (0, 0, 0)) for a, q in ((-1.6, 0.75), (-0.6, 0.62), (-2.6, 0.62), (-1.4, 0.30), (0.6, 0.55), (2.4, 0.55))], malzeme('mben', '#ffffff', 0.5, isima=0.3), b, seg=16, hal=10)
            else:                                                   # dikitler ve taşa asılı fener
                for x, y, r, b, k in ((-2.0, 0.2, 1.7, 7.4, 0), (0.6, 0.6, 1.4, 5.2, 1), (2.5, 0.1, 1.2, 4.0, 2), (-0.4, -1.4, 0.9, 2.4, 1)):
                    n, hal = 40, 14
                    V, F = [], []
                    for q in range(hal):
                        u = q / (hal - 1)
                        for j in range(n):
                            a = PI2 * j / n
                            R = r * (1 - u) ** 0.75 * (1 + 0.10 * COS(5 * a + q * 0.4 + k) + 0.05 * S(q * 2.1)) + 0.04
                            V.append((x + R * COS(a), y + R * S(a), u * b))
                    for q in range(hal - 1):
                        for j in range(n):
                            F.append((q * n + j, q * n + (j + 1) % n, (q + 1) * n + (j + 1) % n, (q + 1) * n + j))
                    nesne('dikit', V, F, malzeme('dkt%d' % k, ('#46307e', '#523a8e', '#3a2870')[k], 0.65, r2=('#a489d8', '#ae93e0', '#8f74cb')[k], aralik=(0, 7)), C.KOK)
                kristaller(1.7, -1.6, 0.0, 1.5, 'sari', rnd)
        else:
            if i == 0:                                              # dünya küresi
                AH = malzeme('gay', '#8a4b25', 0.4, kaplama=0.5)
                silindir('ayk', 2.1, 0, 0.55, AH, pah=0.2)
                silindir('ayk2', 1.5, 0.5, 0.95, AH, pah=0.2)
                boru('sap', [(0, 0, 0.8), (0, 0, 1.6), (0, 0, 2.2)], (0.35, 0.42, 0.30), ALTIN(), C.KOK, n=10, seg=20)
                g = bos('kr', C.KOK, (0, 0, 5.2), (0, 23, -20))
                kure('dnz', (0, 0, 0), 2.9, malzeme('dnz', '#2f8fd8', 0.3, kaplama=0.6, r2='#6cc0f2', aralik=(-2.9, 2.9)), g, seg=64, hal=44)
                KA = malzeme('kara', '#4fae45', 0.6, r2='#9ad662', aralik=(-2.5, 2.5))
                for a, e, w, h_ in ((-100, 28, 1.05, 0.72), (-70, -12, 0.62, 0.95), (-128, -20, 0.55, 0.42), (-40, 40, 0.72, 0.5), (-22, 2, 0.62, 0.72), (-92, 66, 0.72, 0.28), (-140, 22, 0.5, 0.6)):
                    a, e = math.radians(a), math.radians(e)
                    o = kure('kt', (2.80 * COS(e) * COS(a), 2.80 * COS(e) * S(a), 2.80 * S(e)), (0.24, w, h_), KA, g, seg=30, hal=20, sekil=lambda x, y, z: (x, y * (1 + 0.22 * S(5 * z)), z * (1 + 0.2 * COS(4 * y))))
                    o.rotation_euler = (0, -e, a)
                b = bos('yay', C.KOK, (0, 0, 5.2), (0, 23, 0))
                boru('yayy', [(3.35 * S(math.radians(t)), 0.0, 3.35 * COS(math.radians(t))) for t in range(0, 181, 12)], [0.17] * 16, ALTIN(), b, n=50, seg=12)
                for z in (3.3, -3.3):
                    kure('uc', (0, 0, z), 0.28, ALTIN(), b, seg=16, hal=12)
            elif i == 1:                                            # kitap kulesi
                z = 0.0
                for k, (r, w, dd, h_, dn) in enumerate((('#2f7fd0', 6.2, 4.6, 1.25, 6), ('#d8443c', 5.6, 4.4, 1.05, -8), ('#2f9e58', 5.8, 4.2, 1.35, 12), ('#f0a92a', 4.9, 3.9, 0.95, -5), ('#8a55c8', 4.5, 3.6, 1.10, 14))):
                    b = bos('kt', C.KOK, (rnd.uniform(-0.2, 0.2), 0, z), (0, 0, dn))
                    M_ = malzeme('ktb' + r, r, 0.5, kaplama=0.25)
                    kutu('syf', (0.1, 0.06, h_ / 2), (w - 0.35, dd - 0.35, h_ - 0.3), malzeme('sayfa', '#fff4dc', 0.8), b, pah=0.05)
                    for zz in (0.11, h_ - 0.11):
                        kutu('kp', (0, 0, zz), (w, dd, 0.22), M_, b, pah=0.08)
                    kutu('sr', (0, -dd / 2 + 0.08, h_ / 2), (w, 0.26, h_), M_, b, pah=0.10)
                    for s in (-1, 1):
                        kutu('bn', (s * w * 0.33, -dd / 2 - 0.05, h_ / 2), (0.32, 0.08, h_ - 0.1), malzeme('ktbant', '#ffe2a0', 0.4), b, pah=0.02)
                    z += h_
                b = bos('fc', C.KOK, (0.3, -0.2, z))                # üstte çay fincanı değil: küçük saksı
                boru('sks', [(0, 0, 0.1), (0, 0, 0.7), (0, 0, 1.4)], (0.75, 0.90, 1.05), malzeme('saksi', '#e07a4a', 0.7), b, n=12, seg=28)
                yigin('yp', [((0.75 * COS(a) * q, 0.75 * S(a) * q, 1.9 + 0.9 * (1 - q)), (0.75, 0.34, 0.16), (0, -40 - 30 * (1 - q), math.degrees(a))) for a, q in [(PI2 * k / 7, 1.0) for k in range(7)] + [(PI2 * k / 5 + 0.4, 0.55) for k in range(5)]], malzeme('syap', '#3f9e45', 0.6, r2='#8fd657', aralik=(1.4, 3.2)), b, seg=18, hal=12)
            else:                                                   # okuma koltuğu
                KD, KD2 = malzeme('kltk', '#1f8f8a', 0.75, r2='#4cc4b8', aralik=(0, 6), sss=0.05), malzeme('kltk2', '#ffd98a', 0.7)
                g = bos('kl', C.KOK, (0, 0, 0), (0, 0, 16))
                kutu('otr', (0, 0, 1.55), (5.0, 4.2, 1.9), KD, g, pah=0.55)
                kutu('mnd', (0, -0.35, 2.75), (3.7, 3.7, 0.9), KD, g, pah=0.42)
                kutu('ark', (0, 1.75, 4.3), (4.7, 1.35, 5.4), KD, g, pah=0.65, rot=(-8, 0, 0))
                for s in (-1, 1):
                    kutu('kly', (s * 2.45, -0.1, 2.5), (1.25, 4.4, 2.9), KD, g, pah=0.58)
                    for y in (-1.7, 1.7):
                        boru('ayk', [(s * 2.1, y, 0.8), (s * 2.2, y, 0.0)], (0.26, 0.18), malzeme('cevizd', '#6b3a20', 0.45, kaplama=0.4), g, n=6, seg=14)
                kutu('ysk', (0.2, 0.75, 4.05), (2.6, 0.9, 2.3), KD2, g, pah=0.42, rot=(-16, 12, 0))
        if (d, i) == ('kar', 2):
            C.KOK.scale = (0.86,) * 3
        cekim(ad, gen, yuk, gen / 2, ay, 2.2, 38)
    return ad, f


def portre():
    """Menüdeki büyük Zıp: el sallıyor."""
    p = K.poz(egil=2, bas=(5, 4, 0), el_l=(0.42, 1.10, 1.20), el_r=(0.55, 1.62, 3.10), ayak_l=(0.20, 0, 4), kuyruk=0.4, kuyruk_yat=0.1, atki=0.6, atki_kalk=0.3, agiz='acik')
    kok = sincap('zip', p, -58)
    for o in kok.children_recursive:
        if o.name.startswith('percem'):
            o.hide_render = True
    bul = lambda ad_: next(o for o in kok.children_recursive if o.name.split('.')[0] == ad_)
    sapka(bul('bas'))
    canta(bul('govde'))
    cekim('zip_portre', 92, 90, 48, 80, 6, 12)


isler = [kasif(y, 'yuru', i) for y in BAKIS for i in range(6)] + [kasif(y, 'dur', i) for y in BAKIS for i in range(2)]
isler += [kasif('on', 'sersem', i) for i in range(2)] + [kasif('on', 'sevinc', i) for i in range(4)] + [('zip_portre', portre)]
isler += [bulut(ad, t) for ad in BULUT for t in ('0', '1', 'mutlu')] + [bulut('uykulu', 'don')]
isler += [harf(0), harf(1), ('kure', kure_), ('kovuk', pozla(kovuk, -0.25))] + [(a, pozla(f, -0.45)) for a, f in (kutuk('y'), kutuk('d'))]
for d_ in DUNYA:
    isler += [(a, pozla(f, -0.60)) for a, f in [kurulan(d_, t, i) for t in ('yatay', 'dikey') for i in range(2)] + [direk(d_, i) for i in range(2)]]
    isler += [(a, pozla(f, e)) for (a, f), e in ((zemin(d_), -0.68), (dis(d_), -0.85))] + [(a, pozla(f, -0.35)) for a, f in (sus(d_, i) for i in range(3))]
if __name__ == '__main__':
    calistir(isler, dunya=('#dfeaff', 0.55))
