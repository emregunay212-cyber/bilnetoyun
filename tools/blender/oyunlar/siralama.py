"""Sıralama — Geçit Töreni: parkta bayram alayı. Bando şefi Zıp, sıraya dizilecek nesneler, hayvanlar, uzun şeyler, sayı davulları, olay resimleri.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/siralama.py -- --cikis <klasör> [--parca zip_*,fil] [--ornek 14]
Ödünç modeller: yavru hayvanlar kelime-kurtarma, karınca/uğur böceği/kelebek/diş/koçan bilim-dedektifi, bando ceketi ritim-sorulari, davul ritim-sorulari,
kardan adam buz-kulesi, hediye ve top sayi-sayma, kek ve dondurma matematik-kafe. Hepsi bu oyunun ölçüsünde yeniden çekilir.
Uzun şeyler (kalem, bayrak, kurdele, aycicegi) boyuna çekilir; oyun ortasını uzatıp kısaltır (js/games/siralama.js DILIM), bu yüzden gövdeleri boyunca aynıdır.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI2, RAD = math.sin, math.cos, 2 * math.pi, math.radians
EG = 10
D, KU, RT = odunc('bilim-dedektifi'), odunc('kelime-kurtarma'), odunc('ritim-sorulari')
_cek = D.nesne_cek
BOS = lambda *a, **k: None

LEYLAK, LEYLAK2, KOYU, LIMON, LIMON2, KREM = '#8b63d6', '#ab8bea', '#5b3a9e', '#ffd21f', '#ffe976', '#fff8e6'
SIYAH, PARLAK, ALLIK, AGIZ, DIL = KU.SIYAH, KU.PARLAK, KU.ALLIK, KU.AGIZ, KU.DIL
ALTIN = lambda: malzeme('altin', '#f7b526', 0.24, kaplama=0.8, r2='#ffe07a', aralik=(-1, 1), isima=0.06)
AHSAP = lambda: malzeme('sap', '#8a5a34', 0.75, r2='#a8703f', aralik=(0, 3))


def sig(ad, boy=100, kat=3.4, egim=EG, donuk=0, **k):
    """KOK'taki her şeyi ölçer, uzun kenarı `boy` çizim pikseline getirip çeker."""
    _cek(ad, boy, kat=kat, egim=egim, donuk=donuk, **k)


def bilim(ad, f, boy=100, kat=3.4, **ek):
    """bilim-dedektifi nesnesini kendi adımız ve boyumuzla çeker."""
    def g():
        D.nesne_cek = lambda _a, _b=84, **k: sig(ad, boy, kat, **{**{q: k[q] for q in ('egim', 'donuk') if q in k}, **ek})
        getattr(D, f)()
    return ad, g


# ================================================================ bando şefi Zıp
def sako(bas):
    """Uzun bando şapkası: leylak gövde, limon şerit, altın rozet, limon tüy."""
    b = bos('sako', bas, (0.10, 0, 1.90), (0, 7, 0))
    RT.donel('sakog', [(0.66, 0.0), (0.69, 0.10), (0.70, 0.60), (0.80, 1.18), (0.80, 1.28), (0.66, 1.34), (0.2, 1.36)], malzeme('sako', LEYLAK, 0.55, kaplama=0.2, r2=LEYLAK2, aralik=(0, 1.3)), eb=b)
    RT.halka(0.715, 0.12, 0.10, malzeme('sakos', LIMON, 0.4, kaplama=0.4), b)
    RT.halka(0.81, 1.22, 0.07, malzeme('sakos', LIMON), b)
    kure('siper', (0.50, 0, 0.05), (0.92, 0.80, 0.09), malzeme('siper', '#3b2670', 0.22, kaplama=0.8), b, sekil=lambda x, y, z: (x, y, z - 1.4 * max(0, x) ** 2), seg=48, hal=24)
    kure('rozet', (0.74, 0, 0.66), (0.08, 0.25, 0.25), ALTIN(), b, rot=(0, -8, 0), seg=28, hal=18)
    boru('tuy', [(0.55, 0, 1.15), (0.62, 0, 1.70), (0.45, 0, 2.20), (0.10, 0, 2.42)], (0.12, 0.25, 0.23, 0.05), malzeme('tuy', LIMON2, 0.9, sss=0.15, r2='#fff6c0', aralik=(1.2, 2.4)), b, n=26, seg=20)


def asa(gov, el, yon, uzun=1.75):
    """Bando asası: krem sap, altın topuz, leylak püskül."""
    d, p = Vector(yon).normalized(), Vector(el)
    boru('asa', [p - d * 0.55, p + d * uzun * 0.5, p + d * uzun], (0.075, 0.075, 0.075), malzeme('asa', '#fff6df', 0.35, kaplama=0.5), gov, n=10, seg=14)
    kure('topuz', p + d * (uzun + 0.18), (0.27, 0.27, 0.27), ALTIN(), gov, seg=30, hal=20)
    kure('dip', p - d * 0.60, (0.13, 0.13, 0.13), ALTIN(), gov, seg=18, hal=12)
    for k in range(3):
        q = p + d * uzun
        boru('puskul', [q, q + Vector((0.05 + 0.08 * k, 0.10 * (k - 1), -0.35)), q + Vector((0.02 + 0.10 * k, 0.16 * (k - 1), -0.75))], (0.05, 0.08, 0.05), malzeme('asap', LEYLAK2, 0.7), gov, n=10, seg=10)


def sef(ad, poz, yon, donuk=-58, gen=112, ax=56):
    def f():
        kok = sincap('zip', poz, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        RT.ceket(A_['govde'], A_, malzeme('ceket', LEYLAK, 0.55, sss=0.05, kaplama=0.15, r2=LEYLAK2, aralik=(0.4, 2.2)), malzeme('sirma', LIMON, 0.4, kaplama=0.45), ALTIN(), poz)
        for o in kok.children_recursive:
            if o.name.startswith('percem') or o.name.startswith('atki'):
                o.hide_render = True
            if o.name.split('.')[0] == 'kulak':              # kulaklar şapkanın yanından çıkar
                o.location.y *= 1.34
                o.location.z -= 0.20
                o.rotation_euler.x *= 2.0
        sako(A_['bas'])
        asa(A_['govde'], (poz['el_r'][0], poz['el_r'][1], poz['el_r'][2]), yon)
        cekim(ad, gen, 122, ax, 116, 6.4, EG)
    return ad, f


def sefler():
    P = K.kareler()
    DIK = (0.15, 0.10, 1.0)
    return [
        sef('zip_dur_0', dict(P['dur_0'], el_l=(0.42, 1.02, 1.12), el_r=(1.05, 0.95, 1.62)), DIK),
        sef('zip_dur_1', dict(P['dur_5'], el_l=(0.42, 1.02, 1.12), el_r=(1.05, 0.95, 1.62)), DIK),
        sef('zip_goster', K.poz(egil=6, bas=(0, 4, 0), el_l=(0.40, 1.05, 1.15), el_r=(1.45, 0.75, 1.95), kuyruk=0.3, kulak=6, agiz='acik'), (1.0, 0.35, 0.42)),
        sef('zip_dusun', K.poz(egil=-3, bas=(10, 7, 0), ezil=1.02, el_l=(1.08, 0.40, 2.05), el_r=(0.78, 1.10, 1.30), kuyruk=-0.5, kulak=-14, agiz='gulus'), (0.25, 0.55, 1.0)),
        sef('zip_sevinc_0', P['sevinc_0'], (0.1, 0.4, 1.0)),
        sef('zip_sevinc_1', P['sevinc_1'], (0.1, 0.7, 1.0)),
        sef('zip_yuru_0', dict(P['kosu_0'], egil=4, kuyruk_yat=0.15, el_l=(-0.35, 1.05, 1.45), el_r=(1.10, 0.90, 2.25), agiz='acik'), (0.3, 0.1, 1.0), donuk=-44),
        sef('zip_yuru_1', dict(P['kosu_4'], egil=4, kuyruk_yat=0.15, el_l=(0.85, 1.00, 1.55), el_r=(0.95, 0.95, 1.75), agiz='acik'), (0.3, 0.1, 1.0), donuk=-44),
    ]


# ================================================================ hayvanlar: hepsi oturur, yüzü bize dönük (kelime-kurtarma'nın yavru takımı + dört yeni)
def yavru(ad, ciz, rk, kat=3.4):
    def f():
        eb = bos('yavru', C.KOK, (0, 0, 0))
        ciz(rk, False, eb)
        sig(ad, 100, kat, KU.EG)
    return ad, f


def _biyik(eb, y, z, x=0.55, boy=0.75):
    for s in (-1, 1):
        for d in (-1, 0, 1):
            boru('biyik', [(s * x, y, z + 0.05 * d), (s * (x + boy * 0.55), y + 0.04, z + 0.13 * d), (s * (x + boy), y + 0.18, z + 0.22 * d)], (0.026, 0.022, 0.01), SIYAH(), eb, n=8, seg=6)


def kedi(rk, mutlu, eb):
    r1, r2, ic = rk
    T, AK, IC, CZ = malzeme('ked', r1, 0.72, sss=0.16, r2=r2, aralik=(-1.6, 1.6)), malzeme('kedak', '#fffaf0', 0.8, sss=0.2), malzeme('kedic', ic, 0.7, sss=0.2), malzeme('kedcz', '#d9741f', 0.75)
    kure('govde', (0, 0.05, 1.35), (1.22, 1.08, 1.32), T, eb, seg=64, hal=40)
    kure('gobek', (0, -0.38, 1.24), (0.84, 0.80, 0.98), AK, eb, seg=48, hal=32)
    boru('kuyruk', [(0.9, 0.5, 0.55), (1.85, 0.45, 0.70), (2.20, 0.35, 1.65), (1.78, 0.30, 2.40)], (0.27, 0.28, 0.27, 0.16), T, eb, n=34, seg=18)
    kure('kuc', (1.79, 0.30, 2.38), (0.25, 0.24, 0.27), AK, eb, seg=20, hal=14)
    m, r = (0, -0.30, 2.98), (1.50, 1.26, 1.20)
    kure('bas', m, r, T, eb, sekil=lambda x, y, z: (x * (1 - 0.07 * z), y, z), seg=72, hal=48)
    ucgen = lambda x, y, z: (x * (1 - 0.88 * max(-0.2, z) ** 1.0 if z > 0 else 1), y, z)
    for s in (-1, 1):
        k = bos('kulak', eb, (s * 0.92, -0.10, 3.72), (0, s * 20, 0))
        kure('k', (0, 0, 0.30), (0.56, 0.28, 0.86), T, k, sekil=ucgen, seg=36, hal=26)
        kure('k2', (0, -0.18, 0.28), (0.32, 0.16, 0.56), IC, k, sekil=ucgen, seg=28, hal=20)
        kure('yanak', (s * 0.26, -1.36, 2.62), (0.36, 0.30, 0.27), AK, eb, seg=32, hal=20)
        KU.kol(eb, T, s, mutlu, (0.98, -0.42, 1.85), 0.33, AK)
    for x, b in ((-0.34, 0.42), (0, 0.56), (0.34, 0.42)):                # alındaki üç çizgi
        P = [(x * (1 - 0.25 * t), m[1] - r[1] * math.sqrt(max(0.02, 1 - (x / r[0]) ** 2 - (zz / r[2]) ** 2)) - 0.02, m[2] + zz) for t, zz in ((q / 5, 0.98 - b * q / 5) for q in range(6))]
        boru('cizgi', P, (0.07, 0.10, 0.10, 0.09, 0.07, 0.03), CZ, eb, n=16, seg=10)
    kure('burun', (0, -1.66, 2.80), (0.17, 0.10, 0.12), malzeme('kedbur', '#f07b95', 0.35, kaplama=0.5), eb, seg=18, hal=12)
    _biyik(eb, -1.50, 2.62)
    KU.yavru_yuz(eb, m, r, 0.10, 0.66, mutlu, 1.0)
    KU.ayaklar(eb, T, 0.74, IC, (0.52, 0.74, 0.42))


def fare(rk, mutlu, eb):
    r1, r2, ic = rk
    T, AK, IC = malzeme('far', r1, 0.75, sss=0.16, r2=r2, aralik=(-1.6, 1.6)), malzeme('farak', '#fbf7ff', 0.8, sss=0.2), malzeme('faric', ic, 0.7, sss=0.25)
    kure('govde', (0, 0.05, 1.25), (1.20, 1.06, 1.24), T, eb, seg=64, hal=40)
    kure('gobek', (0, -0.38, 1.15), (0.82, 0.78, 0.92), AK, eb, seg=48, hal=32)
    boru('kuyruk', [(0.8, 0.6, 0.30), (1.9, 0.5, 0.22), (2.55, 0.35, 0.75), (2.30, 0.3, 1.45), (2.75, 0.3, 1.95)], (0.16, 0.15, 0.13, 0.11, 0.05), IC, eb, n=46, seg=14)
    m, r = (0, -0.35, 2.68), (1.32, 1.24, 1.08)
    kure('bas', m, r, T, eb, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y, z), seg=72, hal=48)
    for s in (-1, 1):
        k = bos('kulak', eb, (s * 1.22, 0.05, 3.62), (0, s * 14, s * 10))
        kure('k', (0, 0, 0.18), (0.92, 0.24, 0.94), T, k, seg=44, hal=28)
        kure('k2', (0, -0.17, 0.16), (0.66, 0.16, 0.68), IC, k, seg=36, hal=22)
        KU.kol(eb, T, s, mutlu, (0.92, -0.42, 1.66), 0.29, IC)
    kure('burunluk', (0, -1.42, 2.40), (0.52, 0.52, 0.38), AK, eb, seg=40, hal=26)
    kure('burun', (0, -1.94, 2.52), (0.21, 0.15, 0.17), malzeme('farbur', '#ee6f8e', 0.3, kaplama=0.6), eb, seg=22, hal=14)
    _biyik(eb, -1.66, 2.38, 0.40, 0.85)
    KU.yavru_yuz(eb, m, r, 0.12, 0.60, mutlu, 1.0)
    KU.ayaklar(eb, IC, 0.70, None, (0.42, 0.72, 0.30))


def at(rk, mutlu, eb):
    r1, r2, yel = rk
    T, AK, YL, IC = malzeme('at', r1, 0.62, sss=0.12, r2=r2, aralik=(-1.6, 1.6)), malzeme('atak', '#fbe6cb', 0.7, sss=0.15), malzeme('atyel', yel, 0.8, r2='#7a4a2a', aralik=(-0.6, 0.8)), malzeme('atic', '#f3b79a', 0.7)
    TIR = malzeme('attir', '#5a3a2a', 0.45, kaplama=0.3)
    kure('govde', (0, 0.05, 1.45), (1.32, 1.14, 1.44), T, eb, seg=64, hal=40)
    kure('gobek', (0, -0.38, 1.32), (0.90, 0.84, 1.05), AK, eb, seg=48, hal=32)
    boru('kuyruk', [(1.0, 0.6, 1.1), (1.85, 0.55, 1.35), (2.25, 0.5, 0.75), (2.35, 0.45, 0.15)], (0.26, 0.40, 0.40, 0.08), YL, eb, n=30, seg=18)
    kure('boyun', (0, 0.05, 2.75), (0.98, 0.90, 1.05), T, eb, seg=48, hal=32)
    m, r = (0, -0.32, 3.72), (1.16, 1.10, 1.22)
    kure('bas', m, r, T, eb, sekil=lambda x, y, z: (x * (1 + 0.06 * z), y, z), seg=72, hal=48)
    kure('agizlik', (0, -1.18, 2.98), (0.90, 0.78, 0.74), AK, eb, sekil=lambda x, y, z: (x * (1 - 0.08 * z), y, z), seg=56, hal=36)
    for s in (-1, 1):
        kure('burun', (s * 0.32, -1.90, 3.10), (0.13, 0.08, 0.16), malzeme('atbur', '#9a5f45', 0.5), eb, rot=(0, s * 14, 0), seg=18, hal=12)
        k = bos('kulak', eb, (s * 0.68, -0.05, 4.68), (0, s * 16, 0))
        kure('k', (0, 0, 0.34), (0.32, 0.20, 0.62), T, k, sekil=lambda x, y, z: (x * (1 - 0.55 * max(0, z)), y, z), seg=28, hal=20)
        kure('k2', (0, -0.13, 0.32), (0.18, 0.11, 0.42), IC, k, sekil=lambda x, y, z: (x * (1 - 0.55 * max(0, z)), y, z), seg=22, hal=16)
        KU.kol(eb, T, s, mutlu, (1.05, -0.42, 2.02), 0.36, TIR)
    for sx in (-1, 1):
        boru('gulus', [(0, -1.90, 2.72), (sx * 0.20, -1.86, 2.62), (sx * 0.42, -1.72, 2.70)], (0.05, 0.055, 0.035), SIYAH(), eb, n=12, seg=8)
    kaynastir('yele', [(0, -0.10, 4.95, 0.46), (-0.22, -0.72, 4.82, 0.40), (0.16, -0.92, 4.62, 0.36), (-0.10, -1.16, 4.36, 0.28), (0.05, 0.55, 4.7, 0.52), (0.05, 0.85, 4.05, 0.52), (0.62, 0.62, 3.5, 0.50), (0.78, 0.52, 2.9, 0.46), (0.45, 0.45, 4.3, 0.5)], YL, eb, aralik=0.07, yumusat=5)
    KU.yavru_yuz(eb, m, (1.16, 1.16, 1.22), 0.16, 0.60, mutlu, 0.95)
    KU.ayaklar(eb, T, 0.80, None, (0.56, 0.72, 0.46))
    for s in (-1, 1):
        kure('toynak', (s * 0.80, -0.98, 0.38), (0.48, 0.34, 0.40), TIR, eb, seg=26, hal=16)


def zurafa(rk, mutlu, eb):
    r1, r2, lk = rk
    T, AK, LK, IC = malzeme('zur', r1, 0.62, sss=0.14, r2=r2, aralik=(-1.6, 1.6)), malzeme('zurak', '#fff3d6', 0.7, sss=0.2), malzeme('zurlk', lk, 0.7), malzeme('zuric', '#f6b3a0', 0.7)
    kure('govde', (0, 0.05, 1.35), (1.28, 1.12, 1.34), T, eb, seg=64, hal=40)
    kure('gobek', (0, -0.40, 1.20), (0.84, 0.80, 0.94), AK, eb, seg=48, hal=32)
    boru('boyun', [(0, 0.05, 1.9), (0, 0.02, 3.4), (0, -0.05, 4.9), (0, -0.12, 6.0)], (0.86, 0.66, 0.60, 0.62), T, eb, n=40, seg=36)
    m, r = (0, -0.38, 6.62), (1.20, 1.06, 1.04)
    kure('bas', m, r, T, eb, sekil=lambda x, y, z: (x * (1 + 0.05 * z), y, z), seg=72, hal=48)
    kure('agizlik', (0, -1.20, 6.12), (0.74, 0.66, 0.50), AK, eb, seg=50, hal=32)
    for s in (-1, 1):
        kure('burun', (s * 0.24, -1.82, 6.24), (0.09, 0.06, 0.11), malzeme('zurbur', '#a86a3c', 0.5), eb, seg=16, hal=10)
        boru('boynuz', [(s * 0.42, -0.25, 7.45), (s * 0.48, -0.25, 7.95), (s * 0.50, -0.25, 8.30)], (0.14, 0.12, 0.12), T, eb, n=10, seg=14)
        kure('btop', (s * 0.50, -0.25, 8.42), (0.25, 0.25, 0.25), LK, eb, seg=24, hal=16)
        k = bos('kulak', eb, (s * 1.02, -0.15, 7.10), (0, s * 74, 0))
        kure('k', (0, 0, 0.46), (0.28, 0.18, 0.60), T, k, seg=28, hal=18)
        kure('k2', (0, -0.11, 0.46), (0.16, 0.10, 0.40), IC, k, seg=20, hal=14)
        boru('gulus', [(0, -1.84, 5.98), (s * 0.18, -1.80, 5.90), (s * 0.36, -1.68, 5.98)], (0.04, 0.05, 0.03), SIYAH(), eb, n=10, seg=8)
        KU.kol(eb, T, s, mutlu, (1.00, -0.42, 1.85), 0.33, LK)
    BN = lambda x, z: 0.02 - math.sqrt(max(0.02, (0.62 + 0.03 * (4.6 - z)) ** 2 - x * x))
    for x, z, a, b in ((-0.22, 5.35, 0.24, 0.30), (0.28, 4.72, 0.25, 0.33), (-0.26, 4.05, 0.26, 0.33), (0.26, 3.42, 0.27, 0.30), (-0.30, 2.86, 0.26, 0.25)):
        kure('leke', (x, BN(x, z) + 0.03, z), (a, 0.09, b), LK, eb, rot=(0, 14 * (1 if x > 0 else -1), 40 * x), sekil=lambda q, y, w: (q * (1 + 0.10 * COS(3 * w)), y, w), seg=26, hal=18)
    for x, z in ((-1.02, 1.95), (1.02, 1.95), (-1.16, 1.05), (1.16, 1.05)):
        kure('leke', (x, -0.42, z), (0.26, 0.30, 0.32), LK, eb, seg=24, hal=16)
    for x, z in ((-0.36, 7.38), (0.36, 7.38)):
        kure('leke', (x, m[1] - 0.72, z), (0.20, 0.14, 0.14), LK, eb, seg=20, hal=12)
    KU.yavru_yuz(eb, m, r, 0.16, 0.58, mutlu, 0.92)
    KU.ayaklar(eb, T, 0.76, None, (0.52, 0.68, 0.42))
    for s in (-1, 1):
        kure('toynak', (s * 0.76, -0.95, 0.34), (0.42, 0.32, 0.34), LK, eb, seg=24, hal=16)


# ================================================================ 1. bölümün nesneleri
def davul():
    """Ritim Soruları'nın trampet modeli, ayaksız ve leylak."""
    B, KS = malzeme('dvb', LEYLAK, 0.4, kaplama=0.5, r2=LEYLAK2, aralik=(-4, 0)), malzeme('dvk', LIMON, 0.4, kaplama=0.5)
    R = 4.4
    RT.donel('govde', [(R, -5.6), (R, 0)], B)
    for z in (-5.5, -0.1):
        RT.halka(R + 0.05, z, 0.42, KS)
    RT.donel('deri', [(R - 0.2, -0.2), (R - 0.25, 0.10), (R - 0.7, 0.22), (0.05, 0.24)], malzeme('dvd', '#fffaf0', 0.7, sss=0.1))
    P, n = [], 10
    for i in range(n * 2 + 1):                                   # gövdeyi saran zikzak ip
        a = PI2 * i / (2 * n) - math.pi / 2
        P.append(((R + 0.12) * COS(a), (R + 0.12) * S(a), -5.0 if i % 2 else -0.6))
    for i in range(n * 2):
        a, b = Vector(P[i]), Vector(P[i + 1])
        o = (a + b) / 2
        o = o * ((R + 0.16) / math.hypot(o.x, o.y)) if False else Vector((o.x, o.y, 0)).normalized() * (R + 0.14) + Vector((0, 0, o.z))
        boru('ip', [a, o, b], (0.13, 0.13, 0.13), malzeme('dvi', '#fff6df', 0.5), C.KOK, n=14, seg=10)
    for s in (-1, 1):                                            # derinin üstünde iki baget
        a, b = Vector((s * 3.4, -2.6, 0.62)), Vector((-s * 1.5, 1.7, 0.62 + 0.30 * (s > 0)))
        boru('baget', [a, b], (0.20, 0.15), malzeme('dvs', '#e2a45c', 0.45, kaplama=0.4), C.KOK, n=8, seg=14)
        kure('buc', b, 0.36, malzeme('dvs', '#e2a45c'), C.KOK, seg=20, hal=14)
    sig('davul', 100, 3.4, 20)


def sayisal(ad, betik, f, **k):
    """Başka oyunun nesnesini çektirmeden kurar, bizim boyda çeker."""
    def g():
        m = odunc(betik)
        m.cekim = BOS
        getattr(m, f)()
        sig(ad, **k)
    return ad, g


# ================================================================ uzun şeyler (100 çizim pikseli boyunda; gövde boyunca aynı)
def kalem():
    B, B2 = malzeme('klb', '#f4f1f4', 0.35, kaplama=0.5), malzeme('klt', '#f2cf9c', 0.75)
    n = 6
    def halka_(r, z):
        return [(r * COS(PI2 * (i + 0.5) / n + math.pi / 6), r * S(PI2 * (i + 0.5) / n + math.pi / 6), z) for i in range(n)]
    v, f = [], []
    for r, z in ((1.02, 0.95), (1.02, 8.0)):
        v += halka_(r, z)
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = nesne('govde', v, f, B, C.KOK, duz=True)
    m = o.modifiers.new('pah', 'BEVEL')
    m.width, m.segments = 0.06, 2
    RT.donel('uc', [(0.99, 7.95), (0.34, 9.45), (0.30, 9.5)], B2)
    RT.donel('kursun', [(0.36, 9.40), (0.05, 10.0)], malzeme('klk', '#4a3f63', 0.4, kaplama=0.4))
    RT.donel('bilezik', [(1.0, 0.72), (1.10, 0.78), (1.10, 1.18), (1.0, 1.24)], ALTIN())
    RT.donel('silgi', [(0.6, 0.02), (0.95, 0.10), (0.98, 0.35), (0.98, 0.78)], malzeme('kls', '#ff8fb0', 0.7, sss=0.2))
    cekim('kalem', 26, 104, 13, 102, 4, 3)


def bayrak():
    RT.donel('direk', [(0.20, 0.3), (0.20, 9.4)], malzeme('bdr', '#fff2d2', 0.4, kaplama=0.5))
    kure('topuz', (0, 0, 9.62), 0.38, ALTIN(), C.KOK, seg=28, hal=18)
    RT.donel('taban', [(1.05, 0.0), (1.10, 0.12), (0.95, 0.34), (0.40, 0.44), (0.22, 0.52)], ALTIN())
    n, m = 26, 10
    v, f = [], []
    for i in range(n + 1):                                       # hafif dalgalı üçgen flama
        u = i / n
        for j in range(m + 1):
            t = j / m
            y = 2.75 * (1 - 0.94 * u)
            v.append((0.16 + 3.0 * u, -0.28 * S(u * 5.2) * u ** 0.5, 9.25 - 1.375 + (0.5 - t) * y))
    for i in range(n):
        for j in range(m):
            a = i * (m + 1) + j
            f.append((a, a + 1, a + m + 2, a + m + 1))
    o = nesne('flama', v, f, malzeme('bfl', '#f4f1f4', 0.6, sss=0.05), C.KOK)
    o.modifiers.new('k', 'SOLIDIFY').thickness = 0.10
    cekim('bayrak', 46, 104, 12, 102, 4, 3)


def kurdele():
    M, M2 = malzeme('krd', '#f4f1f4', 0.45, kaplama=0.35, sss=0.05), malzeme('krd2', '#d6d0da', 0.55)
    # asılı şerit: altı çatal
    levha('serit', [(-0.88, 8.4), (0.88, 8.4), (0.88, 0.05), (0, 0.80), (-0.88, 0.05)][::-1], 0.16, M, C.KOK, pah=0.06)
    for x in (-0.60, 0.60):
        kutu('cizgi', (x, -0.09, 4.62), (0.10, 0.05, 7.5), M2, C.KOK, pah=0.02)
    for s in (-1, 1):                                            # fiyonk
        boru('kulp', [(0, -0.25, 8.55), (s * 0.75, -0.45, 9.55), (s * 1.42, -0.35, 9.25), (s * 1.30, -0.35, 8.25), (0, -0.25, 8.45)], (0.24, 0.36, 0.42, 0.36, 0.24), M, C.KOK, n=36, seg=16, yassi=0.8)
    kure('dugum', (0, -0.55, 8.52), (0.42, 0.34, 0.44), M2, C.KOK, seg=26, hal=18)
    cekim('kurdele', 38, 104, 19, 102, 4, 3)


def aycicegi():
    SP, SP2 = malzeme('asap', '#4f9e3c', 0.7), malzeme('ayap', '#5fb548', 0.65, r2='#8bd467', aralik=(-0.5, 0.8))
    boru('sap', [(0, 0, 0.1), (0, 0, 4), (0, 0, 8.4)], (0.24, 0.24, 0.24), SP, C.KOK, n=30, seg=18)
    CF = odunc('bilgi-ciftligi')
    CF.aycicegi_bas((0, -0.35, 8.35), 1.36, -8, 0)
    b = next(o for o in C.KOK.children_recursive if o.name.startswith('bas'))
    GZ = malzeme('aygoz', '#3a2440', 0.2, kaplama=0.8)
    kure('yuz', (0, -0.30, 0), (0.80, 0.16, 0.80), malzeme('ayyuz', '#c98a4a', 0.7, r2='#e0a860', aralik=(-0.8, 0.8)), b, seg=40, hal=24)
    for x in (-0.30, 0.30):
        kure('g', (x, -0.46, 0.12), (0.12, 0.06, 0.17), GZ, b, seg=16, hal=10)
        kure('gp', (x - 0.03, -0.52, 0.18), (0.04, 0.02, 0.05), PARLAK(), b, seg=10, hal=8)
    boru('gul', [(-0.24, -0.45, -0.20), (0, -0.48, -0.36), (0.24, -0.45, -0.20)], (0.05, 0.06, 0.05), GZ, b, n=12, seg=8)
    for s in (-1, 1):
        kure('yaprak', (s * 0.98, -0.1, 0.62), (0.88, 0.16, 0.36), SP2, C.KOK, rot=(0, -s * 26, 0), sekil=lambda x, y, z: (x, y, z * (1 - 0.35 * x * x)), seg=30, hal=18)
    kaynastir('ot', [(x, 0, 0.12, 0.42, 0.40, 0.24) for x in (-0.6, 0, 0.6)], SP2, C.KOK, aralik=0.06, yumusat=3)
    cekim('aycicegi', 42, 104, 21, 102, 4, 3)


# ================================================================ sayı davulları: yüzleri krem, sayıyı oyun yazar
SAYI_RENK = ('#e8563a', '#2f9f8d', '#8b63d6', '#3b80d6', '#e0559a')
SAYI_ACIK = ('#ff8a68', '#5cc9b4', '#ab8bea', '#77aeef', '#f58abf')


def sayi_davulu(i):
    def f():
        R, H = 4.6, 6.6
        B, KS = malzeme(f'sd{i}', SAYI_RENK[i], 0.4, kaplama=0.5, r2=SAYI_ACIK[i], aralik=(0, H)), malzeme('sdk', LIMON, 0.4, kaplama=0.5)
        RT.donel('govde', [(R, 0.2), (R + 0.05, H / 2), (R, H)], B)
        for z in (0.45, H - 0.1):
            RT.halka(R + 0.10, z, 0.44, KS)
        RT.donel('deri', [(R - 0.2, H - 0.3), (R - 0.3, H + 0.12), (R - 0.8, H + 0.24), (0.05, H + 0.26)], malzeme('sdd', '#fffaf0', 0.7, sss=0.1))
        for k in range(12):
            a = PI2 * (k + 0.5) / 12
            if S(a) > 0.2 or abs(COS(a)) < 0.62:                 # ön yüzün ortası sayıya kalır
                continue
            boru('gergi', [((R + 0.18) * COS(a), (R + 0.18) * S(a), z) for z in (0.7, H / 2, H - 0.4)], (0.13, 0.13, 0.13), malzeme('sdg', '#fff6df', 0.5), C.KOK, n=8, seg=10)
        # sayının yeri: gövdenin önünde krem yuvarlak levha
        g = bos('levha', C.KOK, (0, -R - 0.30, H / 2 - 0.10))
        levha('yuz', RT.daire(2.62, 64), 0.30, malzeme('sdy', '#fffdf4', 0.55, sss=0.1), g, pah=0.10)
        boru('cerceve', [(2.62 * COS(PI2 * k / 48), -0.10, 2.62 * S(PI2 * k / 48)) for k in range(49)], [0.24] * 49, KS, g, n=110, seg=12)
        sig(f'sayi_{i}', 100, 3.2, 14)
    return f'sayi_{i}', f


# ================================================================ olaylar
def yuva(z=0.0):
    """Saman yuva."""
    rnd = random.Random(8)
    for i in range(46):
        a, r, zz = rnd.uniform(0, PI2), rnd.uniform(2.0, 2.55), z + rnd.uniform(0.15, 0.95)
        L = rnd.uniform(0.5, 0.95)
        M = malzeme('sam%d' % (i % 3), ('#e8b852', '#d49c38', '#f4d07a')[i % 3], 0.8)
        boru('saman', [((r + (0.12 if k != 1 else 0.24)) * COS(a + L * (k - 1)), 0.86 * (r + (0.12 if k != 1 else 0.24)) * S(a + L * (k - 1)), zz + 0.12 * (k - 1) * rnd.uniform(-1, 1)) for k in range(3)], (0.11, 0.16, 0.09), M, C.KOK, n=14, seg=8)
    kure('dip', (0, 0, z + 0.35), (2.3, 1.95, 0.5), malzeme('samd', '#c08a2e', 0.9), C.KOK, seg=40, hal=20)


YUM = lambda x, y, z: (x * (1 - 0.14 * z), y * (1 - 0.14 * z), z)
KABUK = lambda: malzeme('kabuk', '#fbe3c6', 0.45, kaplama=0.3, sss=0.15, r2='#fff6e8', aralik=(-1.2, 1.2))


def yumurta():
    yuva()
    kure('yumurta', (0, -0.1, 2.35), (1.72, 1.72, 2.20), KABUK(), C.KOK, sekil=YUM, seg=72, hal=48)
    for x, z, r in ((-0.8, 3.1, 0.20), (0.7, 2.6, 0.24), (-0.2, 2.2, 0.16), (0.35, 3.7, 0.15), (-1.05, 2.3, 0.15)):
        kure('benek', (x, -0.1 - 1.70 * math.sqrt(max(0, 1 - (x / 1.72) ** 2 - ((z - 2.35) / 2.2) ** 2)), z), (r, 0.10, r), malzeme('benek', '#e2ad7d', 0.6), C.KOK, seg=16, hal=10)
    sig('yumurta')


def yumurta_catlak():
    yuva()
    zig = lambda x, y: 0.13 * (1 if int((math.atan2(y, x) + math.pi) / PI2 * 14) % 2 else -1)
    alt = lambda x, y, z: (lambda q: q if q[2] < 0.10 + zig(x, y) else (q[0] * 0.98, q[1] * 0.98, 0.10 + zig(x, y)))(YUM(x, y, z))
    kure('alt', (0, -0.1, 2.35), (1.78, 1.78, 2.20), KABUK(), C.KOK, sekil=alt, seg=112, hal=60)
    eb = bos('cv', C.KOK, (0, -0.05, 1.35))
    eb.scale = (0.86,) * 3
    KU.civciv(('#ffbf1f', '#ffe06a', 0), False, eb)
    for o in list(eb.children_recursive):
        if o.name.split('.')[0] in ('parmak', 'bacak', 'tutam'):
            sil(o)
    sp = bos('sapka', C.KOK, (0.10, -0.15, 4.72), (-4, 13, 0))
    ust = lambda x, y, z: (lambda q: q if q[2] > 0.42 + zig(x, y) else (q[0] * 0.98, q[1] * 0.98, 0.42 + zig(x, y)))(YUM(x, y, z))
    kure('ust', (0, 0, -0.95), (1.62, 1.62, 2.0), KABUK(), sp, sekil=ust, seg=112, hal=60)
    sig('yumurta_catlak')


def civciv_():
    eb = bos('cv', C.KOK)
    KU.civciv(('#ffbf1f', '#ffe06a', 0), False, eb)
    sig('civciv', egim=KU.EG)


def tavuk():
    eb = bos('tv', C.KOK)
    KU.civciv(('#fbe9d2', '#ffffff', 0), False, eb)
    for o in list(eb.children_recursive):
        if o.name.split('.')[0] == 'tutam':
            sil(o)
    I = malzeme('ibik', '#e5382f', 0.4, kaplama=0.5)
    for x, z, r in ((-0.50, 4.02, 0.36), (0, 4.24, 0.46), (0.50, 4.02, 0.36)):
        kure('ibik', (x, -0.25, z), (r, 0.24, r * 1.25), I, eb, seg=26, hal=18)
    for s in (-1, 1):
        kure('sakal', (s * 0.20, -1.74, 1.94), (0.20, 0.15, 0.34), I, eb, seg=20, hal=14)
    for k, (dx, dz) in enumerate(((1.65, 3.15), (2.05, 2.72), (2.10, 2.18))):
        kure('kuyruk', (dx, 0.85, dz), (0.98, 0.30, 0.42), malzeme('tvk%d' % (k % 2), ('#f0c89a', '#dc9f62')[k % 2], 0.7), eb, rot=(0, -58 + 26 * k, 0), seg=28, hal=16)
    kolye = malzeme('tvc', LEYLAK, 0.6)
    boru('atki', [(1.44 * COS(PI2 * i / 30), 1.32 * S(PI2 * i / 30) - 0.05, 1.36 - 0.05 * S(PI2 * i / 30)) for i in range(31)], [0.10] * 31, kolye, eb, n=60, seg=10)
    sig('tavuk', egim=KU.EG)


def saksi():
    M, T = malzeme('saksi', '#d9714a', 0.65, r2='#ee9168', aralik=(0, 3)), malzeme('toprak', '#7a4e30', 0.95, r2='#96643f', aralik=(2.4, 3.1), gurultu=0.15, gurultu_olcek=3)
    RT.donel('saksi', [(1.35, 0.0), (1.42, 0.08), (1.95, 2.3), (2.15, 2.3), (2.22, 2.42), (2.22, 2.95), (2.12, 3.05), (1.9, 3.05), (1.85, 2.7)], M)
    kure('toprak', (0, 0, 2.72), (1.92, 1.92, 0.42), T, C.KOK, seg=48, hal=24)


def yaprak_(yer, boy, rot, mal):
    """Uçtan dibe damarlı iri yaprak; dibi `yer`de."""
    b = bos('y', C.KOK, yer, rot)
    kure('yp', (boy / 2, 0, 0), (boy / 2, boy * 0.10, boy * 0.24), mal, b, sekil=lambda x, y, z: (x, y, z * (1 - 0.30 * x) - 0.35 * (1 - x * x) * 0.3), seg=36, hal=22)


def cicek_adim(i):
    def f():
        saksi()
        SP, YP = malzeme('csap', '#4f9e3c', 0.65), malzeme('cyap', '#58ad43', 0.6, r2='#8bd467', aralik=(-0.6, 0.8))
        if i == 1:
            T = malzeme('cekirdek', '#5a3a24', 0.4, kaplama=0.4, r2='#8a5e3c', aralik=(-0.8, 0.8))
            for x, y, e in ((-0.85, -0.7, 30), (0.15, -1.05, -18), (0.95, -0.55, 40)):
                kure('tohum', (x, y, 3.22), (0.30, 0.24, 0.50), T, C.KOK, rot=(20, e, 0), sekil=lambda a, b, c: (a * (1 - 0.45 * c), b * (1 - 0.3 * c), c), seg=26, hal=20)
        if i == 2:
            boru('sap', [(0, -0.1, 2.9), (0.06, -0.1, 3.5), (0, -0.1, 4.2)], (0.15, 0.14, 0.12), SP, C.KOK, n=14, seg=12)
            for s in (-1, 1):
                yaprak_((0, -0.1, 4.12), 1.55, (0, (-34 if s > 0 else -146), 0), YP)
        if i >= 3:
            u = 6.3 if i == 3 else 6.9
            boru('sap', [(0, -0.1, 2.9), (0.12, -0.1, 4.6), (0, -0.1, u)], (0.19, 0.17, 0.16), SP, C.KOK, n=20, seg=14)
            for s, z, b in ((1, 3.9, 1.9), (-1, 4.5, 1.8)):
                yaprak_((0.05, -0.1, z), b, (0, (-24 if s > 0 else -156), 0), YP)
        if i == 3:
            kure('gonca', (0, -0.1, 6.95), (0.66, 0.62, 0.98), malzeme('gonca', '#ff6fa8', 0.5, sss=0.15, r2='#ff9cc4', aralik=(-0.8, 1)), C.KOK, sekil=lambda x, y, z: (x * (1 - 0.35 * z), y * (1 - 0.35 * z), z), seg=40, hal=28)
            for a in range(5):
                kure('canak', (0.40 * COS(PI2 * a / 5 - 0.3), -0.1 + 0.40 * S(PI2 * a / 5 - 0.3), 6.50), (0.34, 0.20, 0.62), YP, C.KOK, rot=(0, 16 * COS(PI2 * a / 5), 0), seg=22, hal=14)
        if i == 4:
            R_ = odunc('renk-eslestirme')
            eski, C.KOK = C.KOK, bos('cc', C.KOK, (0, -0.35, 7.9), (-8, 0, 0))
            C.KOK.scale = (0.62,) * 3
            R_.cicek_kur(malzeme('cp', '#ff7db2', 0.5, sss=0.15, r2='#ffb3d4', aralik=(-1.4, 1.4)), malzeme('cp2', '#f25c9a', 0.55, sss=0.1), malzeme('cpo', '#ffd84a', 0.6, isima=0.05))
            C.KOK = eski
        sig(f'cicek_{i}', (72, 80, 96, 100)[i - 1])                # aynı ölçekte değil ama gözle görülür büyür
    return f'cicek_{i}', f


def kardan(i):
    def f():
        B = odunc('buz-kulesi')
        b = B.kardanadam()
        kalan = {1: ('top',), 2: ('top',), 3: ('top',), 4: None}[i]
        if kalan:
            T = sorted([o for o in b.children if o.name.split('.')[0] == 'top'], key=lambda o: o.location.z)
            for o in list(b.children_recursive):
                if o not in T[:i]:
                    o.hide_render = True
        kaynastir('kar', [(x, y, 0.02, r, r * 0.9, 0.20) for x, y, r in ((0, 0, 1.3), (-1.0, 0.1, 0.8), (1.0, 0.0, 0.85), (0.3, -0.5, 0.9))], malzeme('karz', '#e6effc', 0.7, sss=0.2), C.KOK, aralik=0.07, yumusat=5)
        for o in list(C.KOK.children_recursive):
            if o.hide_render:
                bpy.data.objects.remove(o)
        sig(f'kar_{i}', (84, 84, 92, 100)[i - 1])
    return f'kar_{i}', f


def tabak(z=0.0, r=3.4):
    RT.donel('tabak', [(r * 0.45, z), (r * 0.5, z + 0.12), (r * 0.98, z + 0.42), (r, z + 0.52), (r * 0.94, z + 0.52), (r * 0.6, z + 0.30), (0.05, z + 0.28)], malzeme('tabak', '#ffffff', 0.25, kaplama=0.7))
    RT.halka(r * 0.985, z + 0.50, 0.075, malzeme('tabaks', LEYLAK2, 0.35, kaplama=0.5))


def pasta(i):
    def f():
        KK, KK2 = malzeme('kekk', '#e0a45a', 0.85, r2='#c98140', aralik=(2.6, 3.0)), malzeme('kekic', '#f6cf8c', 0.9, gurultu=0.08, gurultu_olcek=3)
        KR, KR2 = malzeme('krema', '#fff7ef', 0.5, sss=0.2, kaplama=0.2), malzeme('krema2', '#ff9cc0', 0.45, sss=0.2, kaplama=0.35)
        CL = malzeme('cilek', '#e8313a', 0.25, kaplama=0.8, r2='#ff6a5a', aralik=(-0.5, 0.5))
        if i == 1:                                               # hamur kasesi ve kaşık
            RT.donel('kase', [(1.4, 0.0), (1.5, 0.12), (2.9, 1.9), (3.15, 2.8), (3.30, 2.9), (3.30, 3.05), (3.05, 3.05), (2.9, 2.6)], malzeme('kase', '#6fb7e8', 0.35, kaplama=0.6, r2='#a5d8f7', aralik=(0, 3)))
            kure('hamur', (0, 0, 2.62), (2.95, 2.95, 0.52), malzeme('hamur', '#ffe3a0', 0.45, kaplama=0.4, sss=0.2), C.KOK, seg=60, hal=30)
            boru('dalga', [((0.35 + 0.30 * k) * COS(k * 0.9), (0.35 + 0.30 * k) * S(k * 0.9) - 0.3, 3.10 - 0.012 * k * k) for k in range(8)], [0.20] * 8, malzeme('hamur', '#ffe3a0'), C.KOK, n=60, seg=12)
            boru('kasik', [(0.7, -0.5, 2.9), (1.8, -0.4, 4.4), (2.9, -0.3, 5.9)], (0.26, 0.20, 0.24), malzeme('tkasik', '#c98a4b', 0.6), C.KOK, n=20, seg=14)
        else:
            tabak()
        if i == 2:
            RT.donel('kek', [(2.35, 0.35), (2.45, 0.5), (2.5, 2.3), (2.35, 2.62), (1.6, 2.95), (0.05, 3.05)], KK, kabart=lambda a, z: 1 + 0.008 * COS(9 * a))
            for k in range(3):                                   # sıcak buhar
                x = -1.1 + 1.1 * k
                boru('buhar', [(x, -0.4, 3.6), (x + 0.30, -0.4, 4.1), (x - 0.10, -0.4, 4.6), (x + 0.22, -0.4, 5.15)], (0.05, 0.15, 0.13, 0.03), malzeme('buhar', '#ffffff', 0.9, isima=0.35), C.KOK, n=30, seg=12)
        if i == 3:
            RT.donel('pasta', [(2.4, 0.35), (2.5, 0.5), (2.55, 2.7), (2.4, 2.95), (0.05, 3.0)], KR)
            RT.donel('sos', [(2.62, 2.1), (2.60, 2.85), (2.45, 3.06), (0.05, 3.12)], KR2, kabart=lambda a, z: 1 + (0.012 * COS(10 * a) if z < 2.2 else 0))
            for k in range(10):
                a = PI2 * k / 10
                kure('damla', (2.52 * COS(a), 2.52 * S(a), 2.05 - 0.28 * (k % 2)), (0.36, 0.36, 0.48), KR2, C.KOK, seg=22, hal=14)
                kure('altk', (2.50 * COS(a + 0.3), 2.50 * S(a + 0.3), 0.55), (0.42, 0.42, 0.34), KR, C.KOK, seg=20, hal=12)
            for k in range(7):
                a = PI2 * k / 7 - math.pi / 2
                kure('cilek', (1.65 * COS(a), 1.65 * S(a), 3.50), (0.42, 0.42, 0.52), CL, C.KOK, sekil=lambda x, y, z: (x * (1 - 0.35 * z), y * (1 - 0.35 * z), z), seg=26, hal=18)
            for x, r in ((-0.42, '#8b63d6'), (0.42, '#3b80d6')):
                boru('mum', [(x, 0, 3.1), (x, 0, 4.7)], (0.16, 0.16), malzeme('mum' + r, r, 0.4, kaplama=0.3), C.KOK, n=6, seg=14)
                kure('alev', (x, 0, 5.12), (0.17, 0.17, 0.36), malzeme('alev', '#ffb52e', 0.4, isima=1.0, r2='#fff0a0', aralik=(0.6, -0.8)), C.KOK, sekil=lambda a, b, c: (a * (1 - 0.6 * max(0, c)), b * (1 - 0.6 * max(0, c)), c), seg=22, hal=18)
        if i == 4:                                               # son dilim, kırıntılar, çatal
            P = [(-1.75, 0.0), (1.55, -1.05), (1.75, 0.0), (1.55, 1.05)]
            def dilim(z0, z1, m, k=1.0):
                Q = [(-1.75 * k, 0)] + [(3.4 * COS(t) - 1.75, 3.4 * S(t)) for t in [(-0.33 + 0.66 * j / 10) for j in range(11)]]
                v = [(x, y, z) for z in (z0, z1) for x, y in Q]
                n = len(Q)
                f = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
                g = bos('d', C.KOK, (0.1, -0.2, 0), (0, 0, -24))
                o = nesne('dilim', v, f, m, g)
                b = o.modifiers.new('pah', 'BEVEL')
                b.width, b.segments, b.harden_normals = 0.06, 3, True
                return g
            dilim(0.36, 1.35, KK2)
            dilim(1.33, 1.62, KR2)
            dilim(1.60, 2.60, KK2)
            g = dilim(2.58, 2.95, KR2)
            kure('cilek', (0.75, 0, 3.32), (0.42, 0.42, 0.52), CL, g, sekil=lambda x, y, z: (x * (1 - 0.35 * z), y * (1 - 0.35 * z), z), seg=26, hal=18)
            rnd = random.Random(3)
            for k in range(11):
                a, q = rnd.uniform(0, PI2), rnd.uniform(1.6, 2.5)
                kure('kirinti', (q * COS(a), q * S(a), 0.45), (rnd.uniform(0.08, 0.16),) * 3, KK2, C.KOK, seg=10, hal=8)
        sig(f'pasta_{i}', egim=20)
    return f'pasta_{i}', f


def elma(isirik):
    ad = 'elma_isirik' if isirik else 'elma'

    def f():
        bic = lambda q: (lambda x, y, z: (x * q * (1 + 0.035 * COS(5 * math.atan2(y, x)) - 0.10 * max(0, -z)), y * q * (1 + 0.035 * COS(5 * math.atan2(y, x)) - 0.10 * max(0, -z)), z * q - 0.26 * math.exp(-7 * (x * x + y * y)) * (1 if z > 0 else -0.5)))
        KB = malzeme('elmak', '#d8342c', 0.22, kaplama=0.85, r2='#f7694a', aralik=(-2, 2.2))
        ET = malzeme('elmae', '#fff0cc', 0.7, sss=0.2)
        A = kure('elma', (0, 0, 2.2), (2.35, 2.25, 2.2), KB, C.KOK, sekil=bic(1.0), seg=96, hal=64)
        if isirik:
            I = kure('ic', (0, 0, 2.2), (2.35, 2.25, 2.2), ET, C.KOK, sekil=bic(0.965), seg=96, hal=64)
            kes = [kure('kes', (x, y, z), (r, r * 1.05, r), ET, C.KOK, seg=40, hal=26) for x, y, z, r in ((1.62, -1.62, 3.02, 0.80), (1.98, -1.42, 2.22, 0.82), (1.60, -1.70, 1.50, 0.76))]
            ince = [kure('kes', q.location, tuple(v * 0.93 for v in (r, r * 1.05, r)), ET, C.KOK, seg=40, hal=26) for q, r in zip(kes, (0.80, 0.82, 0.76))]      # etin oyuğu biraz dar: kabuğun kesiği görünmez
            for o, L_ in ((A, kes), (I, ince)):
                for q in L_:
                    m = o.modifiers.new('isirik', 'BOOLEAN')
                    m.operation, m.object, m.solver = 'DIFFERENCE', q, 'EXACT'
            kes += ince
            for q in kes:
                q.hide_render = True
            # ölçüm ve çekim kesicileri görmesin: değiştiriciler uygulanır, kesiciler silinir
            bpy.context.view_layer.update()
            dg = bpy.context.evaluated_depsgraph_get()
            yeni_ = [(o, bpy.data.meshes.new_from_object(o.evaluated_get(dg))) for o in (A, I)]
            for o, me in yeni_:
                o.modifiers.clear()
                o.data = me
            for q in kes:
                bpy.data.objects.remove(q)
        boru('sap', [(0, 0, 3.9), (0.08, 0, 4.55), (0.34, 0, 5.05)], (0.12, 0.10, 0.15), malzeme('esap', '#6e4426', 0.7), C.KOK, n=14, seg=12)
        yaprak_((0.12, -0.05, 4.45), 1.45, (0, -26, 0), malzeme('eyap', '#58ad43', 0.55, r2='#8bd467', aralik=(-0.3, 0.3)))
        sig(ad)
    return ad, f


def dis(i):
    """Diş: 1 lekeli ve üzgün, 2 köpüklü (fırça üstünde), 3 pırıl pırıl."""
    def f():
        D.nesne_cek = BOS
        D.dis()
        y = -1.08
        if i == 1:
            for x, z, a, b in ((-0.72, 3.05, 0.42, 0.34), (0.78, 2.72, 0.36, 0.40), (0.10, 3.10, 0.28, 0.22), (-0.80, 1.55, 0.26, 0.34)):
                kure('leke', (x, y + 0.22 + 0.25 * abs(x), z), (a, 0.22, b), malzeme('leke', '#c9a13c', 0.8), C.KOK, sekil=lambda p, q, w: (p * (1 + 0.14 * COS(3 * w + 1)), q, w * (1 + 0.12 * S(4 * p))), seg=30, hal=20)
        for s in (-1, 1):
            if i == 3:
                boru('goz', [(s * 0.55 - 0.24, y - 0.02, 2.38), (s * 0.55, y - 0.06, 2.60), (s * 0.55 + 0.24, y - 0.02, 2.38)], (0.06, 0.08, 0.06), SIYAH(), C.KOK, n=16, seg=10)
            else:
                kure('goz', (s * 0.55, y + 0.02, 2.45), (0.19, 0.10, 0.25), SIYAH(), C.KOK, seg=22, hal=14)
                kure('p', (s * 0.55 - 0.05, y - 0.08, 2.55), (0.07, 0.03, 0.08), PARLAK(), C.KOK, seg=12, hal=8)
            kure('allik', (s * 0.95, y + 0.14, 2.08), (0.18, 0.07, 0.11), ALLIK(), C.KOK, seg=16, hal=10)
        if i == 1:
            boru('agiz', [(-0.24, y - 0.02, 1.92), (0, y - 0.05, 2.05), (0.24, y - 0.02, 1.92)], (0.05, 0.06, 0.05), SIYAH(), C.KOK, n=14, seg=8)
        elif i == 3:
            kure('agiz', (0, y + 0.02, 2.02), (0.27, 0.12, 0.24), AGIZ(), C.KOK, sekil=lambda a, b, c: (a, b, min(c, 0.2)), seg=24, hal=16)
        else:
            boru('agiz', [(-0.24, y - 0.02, 2.06), (0, y - 0.05, 1.95), (0.24, y - 0.02, 2.06)], (0.05, 0.06, 0.05), SIYAH(), C.KOK, n=14, seg=8)
        if i == 2:
            KP = malzeme('kopuk', '#e9f6ff', 0.35, kaplama=0.6, sss=0.2, r2='#ffffff', aralik=(2.6, 4.2))
            rnd = random.Random(5)
            kaynastir('kopuk', [(rnd.uniform(-1.6, 1.6), rnd.uniform(-1.1, -0.3), rnd.uniform(3.05, 3.85), rnd.uniform(0.30, 0.52)) for _ in range(20)] + [(-1.55, -0.6, 2.75, 0.36), (1.55, -0.6, 2.8, 0.38)], KP, C.KOK, aralik=0.07, yumusat=2)
            for x, z, r in ((-2.0, 3.9, 0.24), (-1.75, 4.5, 0.17), (1.3, 4.75, 0.2)):
                kure('balon', (x, -0.8, z), r, malzeme('kbalon', '#d3edff', 0.1, kaplama=1.0, isima=0.2), C.KOK, seg=22, hal=14)
            g = bos('firca', C.KOK, (0.35, -1.25, 4.35), (0, -16, 0))
            kutu('killar', (0, 0, -0.34), (1.7, 0.62, 0.55), malzeme('kil', '#7fd0f2', 0.7), g, pah=0.10)
            boru('sap', [(-1.05, 0, 0.12), (0.9, 0, 0.12), (2.0, 0, 0.16), (3.9, 0, 0.30)], (0.24, 0.27, 0.16, 0.24), malzeme('fsap', LEYLAK, 0.35, kaplama=0.6), g, n=30, seg=18)
        if i == 3:
            for x, z, r in ((-1.75, 3.7, 0.55), (1.80, 3.25, 0.42), (1.45, 4.25, 0.30)):
                P = [((r if k % 2 == 0 else r * 0.30) * COS(PI2 * k / 8 + math.pi / 2), (r if k % 2 == 0 else r * 0.30) * S(PI2 * k / 8 + math.pi / 2)) for k in range(8)]
                levha('pirilti', P, 0.10, malzeme('pir', '#ffd84a', 0.3, isima=0.5), C.KOK, y=-1.2, pah=0.03, yer=(x, z))
        sig(f'dis_{i}', (76, 100, 92)[i - 1], egim=6)
    return f'dis_{i}', f


def tirtil():
    G1, G2 = malzeme('tir1', '#8fce3f', 0.5, kaplama=0.3, sss=0.15, r2='#b9e96c', aralik=(-0.8, 0.9)), malzeme('tir2', '#6fb52c', 0.5, kaplama=0.3, sss=0.1)
    YP = malzeme('tyap', '#3f9446', 0.6, r2='#63b85a', aralik=(-0.4, 0.5))
    b = bos('yaprak', C.KOK, (0.2, 0.2, -0.05))
    kure('yp', (0, 0, 0), (4.6, 1.5, 0.24), YP, b, sekil=lambda x, y, z: (x, y * (1 - 0.55 * x * x), z + 0.30 * x * x), seg=60, hal=24)
    X = [(-3.0, 0.62), (-2.1, 1.02), (-1.15, 1.30), (-0.15, 1.12), (0.85, 0.92)]
    for k, (x, z) in enumerate(X):
        kure('bogum', (x, -0.1, z), (0.74, 0.70, 0.74), (G1, G2)[k % 2], C.KOK, seg=40, hal=26)
        for s in (-0.28, 0.28):
            kure('ayak', (x + s, -0.55, max(0.28, z - 0.66)), (0.15, 0.15, 0.18), malzeme('tira', '#f29a3a', 0.5), C.KOK, seg=14, hal=10)
    m, r = (2.05, -0.2, 1.62), (1.18, 1.05, 1.10)
    kure('bas', m, r, G1, C.KOK, seg=60, hal=40)
    KU.yavru_yuz(C.KOK, m, r, 0.12, 0.48, False, 0.80, ag=-0.42)
    for s in (-1, 1):
        boru('anten', [(2.05 + s * 0.35, -0.2, 2.55), (2.05 + s * 0.50, -0.2, 3.05), (2.05 + s * 0.85, -0.2, 3.30)], (0.07, 0.06, 0.05), G2, C.KOK, n=14, seg=10)
        kure('at', (2.05 + s * 0.88, -0.2, 3.32), 0.16, malzeme('tira', '#f29a3a'), C.KOK, seg=16, hal=10)
    sig('tirtil', 104)


def koza():
    boru('dal', [(-3.0, 0, 5.4), (-1.0, 0, 5.75), (1.0, 0, 5.62), (3.0, 0, 6.0)], (0.26, 0.24, 0.22, 0.15), malzeme('kdal', '#8a5a34', 0.8, r2='#a8703f', aralik=(-0.3, 0.3)), C.KOK, n=40, seg=16)
    YP = malzeme('kyp', '#4fa548', 0.6, r2='#7fcf62', aralik=(-0.4, 0.5))
    for x, z, b, a in ((-2.2, 5.6, 1.7, -142), (1.9, 5.8, 1.8, -34), (2.5, 5.85, 1.5, 30)):
        yaprak_((x, -0.1, z), b, (0, a, 0), YP)
    boru('ip', [(0, 0, 5.6), (0, 0, 4.9)], (0.10, 0.16), malzeme('kip', '#efe3c0', 0.8), C.KOK, n=6, seg=10)
    KZ = malzeme('koza', '#c7d98a', 0.45, kaplama=0.45, sss=0.2, r2='#eaf3bd', aralik=(-1.6, 1.6))
    kure('koza', (0, 0, 2.75), (1.30, 1.20, 2.35), KZ, C.KOK, sekil=lambda x, y, z: ((x * (1 - 0.25 * z * z)) * (1 + 0.035 * COS(26 * z)), (y * (1 - 0.25 * z * z)) * (1 + 0.035 * COS(26 * z)), z), seg=72, hal=110)
    for x in (-0.42, 0.42):                                      # uyuyan yüz: içindekinin tırtıl olduğu belli olsun
        boru('uyku', [(x - 0.20, -1.17, 3.36), (x, -1.20, 3.25), (x + 0.20, -1.17, 3.36)], (0.045, 0.06, 0.045), SIYAH(), C.KOK, n=14, seg=8)
        kure('allik', (x * 1.65, -1.06, 3.02), (0.16, 0.08, 0.10), ALLIK(), C.KOK, seg=14, hal=10)
    sig('koza')


def dondurma(i):
    def f():
        KN, KC = malzeme('kulahd', '#e3a04c', 0.7, r2='#f4c37a', aralik=(0, 2.6)), malzeme('kulahc', '#c27a2c', 0.7)
        ust = 2.40 if i < 3 else 1.35                             # sonunda yalnız külahın ucu kalır
        def yar(z):
            return 0.05 + 1.20 * (z / 2.4) ** 0.92
        zig = (lambda a: 0.10 * COS(5 * a) + 0.06 * COS(8 * a + 1)) if i == 3 else (lambda a: 0.0)
        n, hal = 60, 20
        v = [(yar(ust * k / hal) * COS(PI2 * j / n), yar(ust * k / hal) * S(PI2 * j / n), ust * k / hal + zig(PI2 * j / n) * (k / hal) ** 3) for k in range(hal + 1) for j in range(n)]
        fz = [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for k in range(hal) for j in range(n)]
        o = nesne('koni', v, fz, KN, C.KOK)
        s_ = o.modifiers.new('k', 'SOLIDIFY')
        s_.thickness, s_.offset = 0.10, -1
        for k in range(8) if i < 3 else (2, 3.5, 5):
            for yon in (-1, 1):
                N = []
                for q in range(16):
                    z = 0.15 + (ust - 0.28) * q / 15
                    a = -math.pi / 2 + (k - 3.5) * 0.46 + yon * 0.75 * (z / 2.4 - 0.5)
                    N.append(((yar(z) + 0.015) * COS(a), (yar(z) + 0.015) * S(a), z))
                boru('c', N, [0.045] * 16, KC, C.KOK, n=26, seg=8)
        CL, VN = malzeme('dcilek', '#f7859b', 0.6, sss=0.2, r2='#ffb1bf', aralik=(1.6, 4.2)), malzeme('dvan', '#ffe8ac', 0.6, sss=0.2, r2='#fff6d8', aralik=(3.4, 5.5))
        if i == 1:
            kaynastir('top1', [(0, 0, 2.95, 1.42)] + [(1.18 * COS(PI2 * k / 9), 1.18 * S(PI2 * k / 9), 2.42, 0.36) for k in range(9)], CL, aralik=0.06, yumusat=3, seg=56, hal=36)
            kaynastir('top2', [(0.05, 0, 4.35, 1.18)] + [(0.05 + 0.95 * COS(PI2 * k / 8 + 0.3), 0.95 * S(PI2 * k / 8 + 0.3), 3.88, 0.30) for k in range(8)], VN, aralik=0.06, yumusat=3, seg=56, hal=36)
            kure('kiraz', (0.05, -0.05, 5.72), 0.40, malzeme('kiraz', '#d9202c', 0.12, kaplama=0.9), C.KOK, seg=32, hal=22)
            boru('sap', [(0.05, 0, 6.0), (0.18, 0, 6.35), (0.45, 0, 6.55)], (0.05, 0.05, 0.06), malzeme('kirazsap', '#4a8a3a', 0.6), C.KOK, n=10, seg=8)
        if i == 2:                                                # üst top bitti, alttakinden ısırık alındı
            A = kaynastir('top1', [(0, 0, 2.95, 1.42)] + [(1.18 * COS(PI2 * k / 9), 1.18 * S(PI2 * k / 9), 2.42, 0.36) for k in range(9)], CL, aralik=0.05, yumusat=3, seg=56, hal=36)
            kes = [kure('kes', q, (0.78, 1.6, 0.72), CL, C.KOK, seg=36, hal=24) for q in ((1.30, -0.5, 4.02), (0.38, -0.5, 4.42), (-0.55, -0.5, 4.62))]
            for q in kes:
                m = A.modifiers.new('isirik', 'BOOLEAN')
                m.operation, m.object, m.solver = 'DIFFERENCE', q, 'EXACT'
            bpy.context.view_layer.update()
            me = bpy.data.meshes.new_from_object(A.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            A.modifiers.clear()
            A.data = me
            for q in kes:
                bpy.data.objects.remove(q)
            kure('akan', (-1.05, -0.95, 2.02), (0.24, 0.20, 0.46), CL, C.KOK, seg=20, hal=14)
        if i == 3:
            kaynastir('kalan', [(0.2, 0, 1.12, 0.42, 0.42, 0.26), (-0.18, 0.1, 1.10, 0.36, 0.36, 0.22)], CL, aralik=0.05, yumusat=2)
            for x, y, r in ((-1.25, -0.4, 0.17), (1.15, -0.3, 0.20), (0.85, -0.9, 0.12), (-0.8, -0.9, 0.11)):
                kure('kirinti', (x, y, 0.12), (r, r, r * 0.7), KN, C.KOK, seg=12, hal=8)
        sig(f'dondurma_{i}', 100 if i < 3 else 62)
    return f'dondurma_{i}', f


def portakal():
    P = malzeme('por', '#f97f0c', 0.42, kaplama=0.4, sss=0.05, r2='#ffa226', aralik=(-3, 3), gurultu=0.04, gurultu_olcek=5)
    kure('por', (0, 0, 2.4), (2.5, 2.5, 2.4), P, C.KOK, sekil=lambda x, y, z: (x, y, z - 0.12 * math.exp(-9 * (x * x + y * y)) * (z > 0)), seg=80, hal=54)
    kure('sapd', (0, 0, 4.62), (0.28, 0.28, 0.12), malzeme('psap', '#6f8f3a', 0.7), C.KOK, seg=16, hal=10)
    yaprak_((0.05, -0.05, 4.68), 1.7, (0, -20, 0), malzeme('pyap', '#4fa548', 0.5, r2='#7fcf62', aralik=(-0.3, 0.4)))
    sig('portakal')


def portakal_kesik():
    KB, AK, ET = malzeme('por', '#f97f0c', 0.42, kaplama=0.4, r2='#ffa226', aralik=(-3, 3)), malzeme('porak', '#fff0d0', 0.6, sss=0.2), malzeme('poret', '#ff9f2a', 0.3, kaplama=0.6, sss=0.2, r2='#ffb851', aralik=(-1.5, 1.5))
    for x, z, d, e in ((-1.65, 1.65, 14, -16), (1.85, 1.35, -12, 26)):
        g = bos('y', C.KOK, (x, 0.0 if x < 0 else -0.9, z), (-14 if x < 0 else -52, 0, d))
        kure('kabuk', (0, 0, 0), (1.72, 1.55, 1.72), KB, g, sekil=lambda a, b, c: (a, max(b, -0.02), c), seg=64, hal=44)
        levha('ak', RT.daire(1.68, 60), 0.10, AK, g, y=-0.06, pah=0.03)
        for k in range(9):
            a0, a1 = PI2 * k / 9 + 0.07, PI2 * (k + 1) / 9 - 0.07
            Q = [(0.16 * COS((a0 + a1) / 2), 0.16 * S((a0 + a1) / 2))] + [(1.46 * COS(a0 + (a1 - a0) * j / 6), 1.46 * S(a0 + (a1 - a0) * j / 6)) for j in range(7)]
            levha('dilim', Q, 0.14, ET, g, y=-0.14, pah=0.05)
    for x, y, r in ((0.15, -1.6, 0.20), (0.55, -1.9, 0.13), (-0.35, -1.75, 0.12)):
        kure('damla', (x, y, 0.10), (r, r, r * 0.6), ET, C.KOK, seg=14, hal=10)
    sig('portakal_kesik', 104, egim=16)


def portakal_suyu():
    malzeme('porsuyu', '#ffa000', 0.3, kaplama=0.5, isima=0.7)              # ödünç bardak aynı adlı malzemeyi bulur: suyu solgun değil, portakal renginde
    malzeme('porsuyuu', '#ffc23c', 0.3, kaplama=0.5, isima=0.4)
    D.nesne_cek = BOS
    D.portakalsuyu()
    for o in C.KOK.children_recursive:
        if o.name.split('.')[0] in ('cam', 'agiz', 'dilim', 'pipet'):
            o.visible_shadow = False                              # bardağın gölgesi suyu karartmasın
    sig('portakal_suyu', egim=16)


def agac(i):
    def f():
        T = malzeme('tumsek', '#7fbf5a', 0.9, r2='#a6dc7c', aralik=(-0.4, 0.5))
        kure('tumsek', (0, 0, 0), (2.6 if i > 1 else 1.7, 1.7 if i > 1 else 1.3, 0.55), T, C.KOK, seg=48, hal=24)
        if i == 1:
            boru('govde', [(0, 0, 0.2), (0.08, 0, 1.4), (0, 0, 2.7)], (0.20, 0.16, 0.10), malzeme('fg', '#9a6a43', 0.8), C.KOK, n=20, seg=14)
            YP = malzeme('fyap', '#63b84d', 0.6, r2='#9be077', aralik=(-0.4, 0.5))
            for z, b, a in ((1.5, 1.35, -30), (1.9, 1.3, -150), (2.35, 1.15, -42), (2.5, 1.15, -138), (2.7, 1.1, -90)):
                yaprak_((0.02, -0.05, z), b, (0, a, 0), YP)
        else:
            rnd = random.Random(5)
            tac, tac2 = ('#6fbf57', '#a9e07c') if i == 2 else ('#46a24a', '#8ad35f')
            govde(4.2, 0.66, malzeme('agacg', '#9a6a43', 0.85, r2='#b98455', aralik=(0, 4)), 0.1)
            Q = [(0, 0, 5.6, 2.35), (-1.75, -0.1, 4.75, 1.55), (1.75, -0.2, 4.9, 1.5), (-0.8, -0.7, 6.9, 1.5), (0.95, -0.5, 7.1, 1.35), (0, -1.1, 4.8, 1.5), (0.1, 0.8, 5.6, 2.0)]
            kaynastir('tac', Q, malzeme(f'agact{i}', tac, 0.8, r2=tac2, aralik=(3.4, 8.2), sss=0.06), aralik=0.11, yumusat=3)
            yuz = lambda x, z: min([ky - math.sqrt(r * r - (x - kx) ** 2 - (z - kz) ** 2) for kx, ky, kz, r in Q if r * r > (x - kx) ** 2 + (z - kz) ** 2] or [9])
            if i == 2:                                            # her yanı pembe çiçek
                N = 0
                while N < 34:
                    x, z = rnd.uniform(-3.1, 3.1), rnd.uniform(3.6, 8.3)
                    if yuz(x, z) > 5:
                        continue
                    N += 1
                    c = bos('ck', C.KOK, (x, yuz(x, z) - 0.02, z), (0, rnd.uniform(0, 72), 0))
                    for k in range(5):
                        kure('t', (0.24 * COS(PI2 * k / 5), 0, 0.24 * S(PI2 * k / 5)), (0.21, 0.10, 0.21), malzeme('ctac', '#ffb3d0', 0.5, sss=0.2, isima=0.05), c, seg=14, hal=10)
                    kure('o', (0, -0.08, 0), (0.12, 0.08, 0.12), malzeme('corta', '#ffe05a', 0.5), c, seg=10, hal=8)
            else:                                                 # iri kırmızı elmalar
                for x, z in ((-2.35, 5.0), (-1.1, 4.35), (0.35, 4.75), (1.75, 4.55), (2.55, 5.5), (-1.55, 6.35), (0.1, 6.35), (1.35, 6.75), (-0.45, 7.75)):
                    y = yuz(x, z)
                    if y < 5:
                        kure('elma', (x, y - 0.18, z), (0.44, 0.40, 0.42), malzeme('aelma', '#e0281f', 0.22, kaplama=0.8, r2='#ff6a4a', aralik=(-0.4, 0.5)), C.KOK, seg=26, hal=18)
                        boru('s', [(x, y - 0.18, z + 0.36), (x + 0.06, y - 0.15, z + 0.62)], (0.05, 0.05), malzeme('esap', '#6e4426', 0.7), C.KOK, n=5, seg=8)
        sig(f'agac_{i}', 100 if i > 1 else 78)
    return f'agac_{i}', f


# ================================================================ sahne
def park():
    """Uzakta park: iki tepe, yuvarlak ağaçlar, sarı-beyaz çatılı bando çardağı, fenerler, çit. Gök saydamdır (css). Alt kenar yolun üstüne oturur."""
    G, H, k_ = 1680, 560, 1.0
    g, h = G / 10, H / 10
    rnd = random.Random(11)
    EGT = 8
    ty = lambda q, y: h * q - y * math.tan(RAD(EGT))
    for x, q, y, gx, rz, (a, b) in ((-0.30, 0.50, 90, 0.36, 16, ('#b7d9b4', '#d3ebc9')), (0.32, 0.56, 94, 0.40, 18, ('#b0d5b8', '#cfe9cf')), (0.02, 0.42, 80, 0.50, 14, ('#a3d29a', '#c4e8b0'))):
        kure('tepe', (g * x, y, ty(q, y) - rz), (g * gx, 10, rz), malzeme('tp%d' % y, a, 0.95, r2=b, aralik=(-0.1, 1.0)), C.KOK, seg=90, hal=50)
    CIM = malzeme('cimen', '#9bd17c', 0.95, r2='#b7e291', aralik=(0.2, 1.0), gurultu=0.03, gurultu_olcek=0.1)
    kure('on', (0, 20, -14), (g * 1.1, 30, 14 + h * 0.20), CIM, C.KOK, seg=140, hal=80)

    def agac_(x, y, z, b, no, pembe=False):
        kk = bos('ag', C.KOK, (x * g, y, z * h))
        kk.scale = (b,) * 3
        eski, C.KOK = C.KOK, kk
        yaprakli(*((('#e79fc8', '#ffd0e6') if pembe else (('#74bf6b', '#aee48a'), ('#86c97a', '#c2eb9a'))[no % 2])), '#a27650', '#c3966c', tohum=30 + no)
        C.KOK = eski
    for x, y, z, b, no, p in ((-0.47, 26, 0.13, 2.1, 0, 0), (-0.385, 40, 0.15, 1.6, 1, 1), (-0.30, 44, 0.16, 1.45, 2, 0), (-0.21, 50, 0.17, 1.15, 3, 0), (0.215, 50, 0.17, 1.2, 4, 0), (0.30, 44, 0.16, 1.5, 5, 1), (0.39, 38, 0.15, 1.7, 6, 0), (0.475, 26, 0.13, 2.2, 7, 0)):
        agac_(x, y, z, b, no, bool(p))
    # bando çardağı
    c = bos('cardak', C.KOK, (0, 30, h * 0.155))
    c.scale = (1.55,) * 3
    B, L, LY = malzeme('cb', '#fffaf0', 0.5, kaplama=0.2), malzeme('cl', LIMON, 0.5, kaplama=0.25), malzeme('cly', LEYLAK2, 0.55)
    RT.donel('taban', [(8.4, 0), (8.4, 1.5), (8.0, 1.7), (0.1, 1.7)], B, eb=c, n=8)
    RT.donel('taban2', [(8.55, 0.0), (8.55, 0.5), (8.5, 0.55)], LY, eb=c, n=8)
    for i in range(8):
        a = PI2 * i / 8
        boru('sutun', [(7.3 * COS(a), 7.3 * S(a), 1.6), (7.3 * COS(a), 7.3 * S(a), 9.2)], (0.38, 0.34), B, c, n=6, seg=16)
        b = PI2 * (i + 1) / 8
        if S((a + b) / 2) > -0.75:
            for z in (3.0, 4.0):
                boru('kork', [(7.3 * COS(a), 7.3 * S(a), z), (7.3 * COS(b), 7.3 * S(b), z)], (0.18, 0.18), B, c, n=4, seg=10)
    N = 16
    for i in range(N):                                            # dilimli çatı: sarı, beyaz
        a, b = PI2 * i / N, PI2 * (i + 1) / N
        v, f = [], []
        for q in range(13):
            u = q / 12
            r, z = 9.2 * (1 - u) ** 0.85 + 0.15, 9.0 + 5.6 * u ** 1.25
            v += [(r * COS(a), r * S(a), z), (r * COS((a + b) / 2) * 1.02, r * S((a + b) / 2) * 1.02, z - 0.12), (r * COS(b), r * S(b), z)]
        for q in range(12):
            for j in range(2):
                f.append((q * 3 + j, q * 3 + j + 1, q * 3 + j + 4, q * 3 + j + 3))
        o = nesne('cati', v, f, (L, B)[i % 2], c)
        o.modifiers.new('k', 'SOLIDIFY').thickness = 0.25
        kure('sacak', (9.2 * COS((a + b) / 2), 9.2 * S((a + b) / 2), 8.8), (1.0, 1.0, 0.75), (L, B)[i % 2], c, seg=20, hal=12)
    kure('tepe', (0, 0, 15.2), 0.8, L, c, seg=24, hal=16)
    boru('gonder', [(0, 0, 15.5), (0, 0, 18.6)], (0.16, 0.14), B, c, n=5, seg=10)
    levha('fl', [(0, 0), (3.4, -1.0), (0, -2.0)][::-1], 0.2, LY, c, y=0, pah=0.05, yer=(0.1, 18.6))
    # fener direkleri
    for x, b in ((-0.36, 1.25), (-0.125, 1.0), (0.125, 1.0), (0.36, 1.25)):
        d = bos('fener', C.KOK, (x * g, 12, h * 0.055))
        d.scale = (b,) * 3
        FM = malzeme('fm', '#6b57a8', 0.45, kaplama=0.4)
        boru('d', [(0, 0, 0), (0, 0, 10.5)], (0.34, 0.24), FM, d, n=8, seg=14)
        kure('dt', (0, 0, 0.3), (0.9, 0.9, 0.7), FM, d, seg=20, hal=12)
        kure('lamba', (0, 0, 11.7), (1.15, 1.15, 1.35), malzeme('lamba', '#fff3b8', 0.3, kaplama=0.5, isima=0.55), d, seg=30, hal=20)
        kure('kap', (0, 0, 12.9), (1.2, 1.2, 0.5), FM, d, seg=24, hal=12)
    # yola bakan alçak şimşir çit ve çiçekler
    rr = random.Random(4)
    for i in range(38):
        x = (-0.5 + (i + 0.5) / 38) * g
        kaynastir('cit', [(x + rr.uniform(-1.6, 1.6), -7 + rr.uniform(-0.5, 0.5), 1.9 + rr.uniform(-0.2, 0.7), rr.uniform(1.5, 2.1)) for _ in range(4)], malzeme('cit', '#5faa56', 0.85, r2='#8fd275', aralik=(-0.5, 3.4)), C.KOK, aralik=0.22, yumusat=3)
    CR = ('#ffffff', LIMON, '#ff9ec4', '#b99aff')
    for i in range(70):
        cicek(rr.uniform(-0.5, 0.5) * g, -9.4, rr.uniform(0.7, 3.0), CR[i % 4], rr.uniform(3.0, 4.4), boy=0.35)
    geri = isik_ayari(0.95, 0.95, 0.4, 1.05)
    cekim('park', G, H, G / 2, H - 4, k_, EGT)
    geri()


def yol():
    """Açık taş döşeme; sağı solu birleşir (320 px'de bir yineler)."""
    G, H = 320, 120
    rnd = random.Random(6)
    EGY = 34
    RENK = [malzeme(f'ts{i}', r, 0.85, gurultu=0.05, gurultu_olcek=0.6) for i, r in enumerate(('#e2d1b4', '#dbc9ab', '#e8d9bf', '#d9cab7', '#e1d2c2'))]
    kutu('derz', (0, 0, -0.75), (80, 60, 1.0), malzeme('derz', '#c3ae92', 0.95), C.KOK, pah=0.01)
    sira = 4
    boy = (H / 10) / S(RAD(EGY)) / sira
    for r in range(-1, sira + 1):
        x = -16 + (r % 2) * 1.9
        en_ = [rnd.uniform(3.6, 5.4) for _ in range(7)]
        t = 32 / sum(en_)
        for i, e in enumerate(en_):
            e *= t
            m, dz = RENK[rnd.randrange(5)], rnd.uniform(-0.05, 0.06)
            for q in (-32, 0, 32):
                kutu('tas', (x + e / 2 + q, (r - (sira - 1) / 2) * boy, dz - 0.25), (e - 0.22, boy - 0.22, 0.6), m, C.KOK, pah=0.22)
            x += e
    geri = isik_ayari(0.80, 0.80, 0.35, 0.86)
    cekim('yol', G, H, G / 2, H / 2, 1.5, EGY)
    geri()


def cimen():
    """Yolun bu yanındaki çim; sağı solu birleşir. Ortası sade: nesneler orada durur."""
    G, H = 480, 300
    rnd = random.Random(9)
    kutu('zemin', (0, 0, -0.5), (140, 0.5, 90), malzeme('cz', '#a9d984', 0.95, r2='#93cb70', aralik=(16, -16)), C.KOK, pah=0.01)
    OT = [malzeme(f'ot{i}', r, 0.9) for i, r in enumerate(('#8cc768', '#9ad276', '#b6e293'))]
    for i in range(46):
        x, z = rnd.uniform(-24, 24), rnd.uniform(-15, 14)
        for q in (-48, 0, 48):
            if abs(x + q) < 27:
                rr = random.Random(i)
                ot(x + q, -0.6, z, OT[i % 3], boy=rnd.uniform(0.7, 1.1) if q == 0 else 0.9, n=4, rnd=rr)
    CR = ('#ffffff', LIMON2, '#ffc4dc')
    for i in range(12):
        x, z = rnd.uniform(-23, 23), rnd.choice((rnd.uniform(9, 13.5), rnd.uniform(-14.5, -8)))
        cicek(x, -0.8, z, CR[i % 3], rnd.uniform(1.7, 2.4), boy=0.4)
    cekim('cimen', G, H, G / 2, H / 2, 1.0, 0)


def flama():
    """İki direk arası flama dizisi: limon, beyaz, leylak; sağı solu birleşir (420 px)."""
    n, g = 9, 42.0
    egri_ = lambda u: -0.6 - 3.2 * S(math.pi * u)
    boru('ip', [(-g / 2 + g * i / 40, 0, egri_(i / 40)) for i in range(41)], [0.13] * 41, malzeme('fip', '#fffdf6', 0.6), C.KOK, n=140, seg=8)
    R = (LIMON, '#fffdf6', LEYLAK, LIMON, '#fffdf6', LEYLAK, LIMON, '#fffdf6', LEYLAK)
    for i in range(n):
        u = (i + 0.5) / n
        e = bos('f', C.KOK, (-g / 2 + g * u, -0.1, egri_(u)), (0, 13 * COS(math.pi * u), 0))
        levha('fl', [(-1.75, 0), (1.75, 0), (0, -3.7)][::-1], 0.24, malzeme('fl%d' % (i % 3), R[i], 0.6, sss=0.05), e, pah=0.07)
    cekim('flama', 420, 84, 210, 2, 2, 0)


def iz():
    """Yerdeki sıra yeri: limon sarısı yassı minder, beyaz halka."""
    RT.donel('minder', [(4.9, 0.0), (5.1, 0.12), (5.1, 0.42), (4.9, 0.60), (0.05, 0.66)], malzeme('iz', LIMON, 0.6, sss=0.05, r2='#ffdf55', aralik=(0, 0.6)))
    RT.halka(5.08, 0.28, 0.20, malzeme('izk', '#fffdf4', 0.5))
    RT.halka(4.05, 0.63, 0.13, malzeme('izh', '#fff6cf', 0.6))
    cekim('iz', 108, 44, 54, 22, 3, 20)


# ================================================================ liste
AY = lambda: sayisal('ayicik', 'renk-eslestirme', 'ayicik', egim=8)


def balon_():
    R_ = odunc('renk-eslestirme')
    R_.sig = BOS
    R_.balon_kur(malzeme('blm', '#f0446c', 0.14, kaplama=1.0, sss=0.12, r2='#ff8aa2', aralik=(-1.4, 1.7), isima=0.08))
    boru('ip', [(0, 0, -2.5), (0.10, 0, -3.0), (0, 0, -3.5)], (0.05, 0.05, 0.05), malzeme('ip', '#b8385a', 0.8), C.KOK, n=24, seg=8)
    kure('agirlik', (0, 0, -3.9), (0.62, 0.62, 0.42), malzeme('agr', LIMON, 0.4, kaplama=0.5), C.KOK, seg=30, hal=18)      # yerde duran balon: ipin ucunda ağırlık
    sig('balon', egim=6)


def ayicik_():
    R_ = odunc('renk-eslestirme')
    R_.sig = BOS
    R_.ayicik()
    sig('ayicik', egim=8)


def kek_():
    M_ = odunc('matematik-kafe')
    M_.kek()
    sig('kek', egim=10)


isler = sefler() + [
    yavru('fare', fare, ('#a9a4c4', '#cdc8e2', '#ffb3c4')), yavru('tavsan', KU.tavsan, ('#e6dcef', '#ffffff', '#ffb0c4')), yavru('kedi', kedi, ('#f2983c', '#ffbf72', '#ffb9b0')),
    yavru('koyun', KU.kuzu, ('#efe3d6', '#ffffff', '#f5c6a5')), yavru('at', at, ('#a86334', '#c98850', '#4a2c1c')), yavru('fil', KU.fil, ('#7f97bd', '#aebfdb', '#ffb3c4')), yavru('zurafa', zurafa, ('#f7bd3e', '#ffdb7a', '#b56a2b')),
    bilim('karinca', 'karinca'), bilim('ugurbocegi', 'ugurbocegi'),
    ('davul', davul), ('balon', balon_), ('ayicik', ayicik_), sayisal('hediye', 'sayi-sayma', 'hediye', egim=12), sayisal('top', 'sayi-sayma', 'top_', egim=8), ('kek', kek_),
    ('kalem', kalem), ('bayrak', bayrak), ('kurdele', kurdele), ('aycicegi', aycicegi),
    *(sayi_davulu(i) for i in range(5)),
    ('yumurta', yumurta), ('yumurta_catlak', yumurta_catlak), ('civciv', civciv_), ('tavuk', tavuk),
    *(cicek_adim(i) for i in (1, 2, 3, 4)), *(kardan(i) for i in (1, 2, 3, 4)), *(pasta(i) for i in (1, 2, 3, 4)),
    elma(False), elma(True), bilim('elma_kocan', 'elmakocani'), *(dis(i) for i in (1, 2, 3)),
    ('tirtil', tirtil), ('koza', koza), bilim('kelebek', 'kelebek'), *(dondurma(i) for i in (1, 2, 3)),
    ('portakal', portakal), ('portakal_kesik', portakal_kesik), ('portakal_suyu', portakal_suyu), *(agac(i) for i in (1, 2, 3)),
    ('park', park), ('yol', yol), ('cimen', cimen), ('flama', flama), ('iz', iz),
]


def temiz(f):
    """Ödünç betikler aynı malzeme adını başka renkle kullanır; her parça boş malzeme listesiyle başlar."""
    def g():
        for m in list(bpy.data.materials):
            bpy.data.materials.remove(m)
        f()
    return g


calistir([(ad, temiz(f)) for ad, f in isler])
