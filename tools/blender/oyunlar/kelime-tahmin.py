"""Kelime Tahmin (Karşı Balkonlar) çizimleri: hasır şapkalı Zıp ile Top, altı çiçek ve tomurcukları, saksılar, raf, korkuluk, iki sokak (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/kelime-tahmin.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Çiçek ile tomurcuğun dayanağı saksının toprağıdır; saksının dayanağı tabanının ortasıdır. Harfler oyunda yazılır, resme gömülmez.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

LA = odunc('labirent-avcisi')
_kure, _boru = kure, boru


def kure(ad, yer, olcek, mal, eb=None, **k):            # sahipsiz parça sonraki çekimde de görünürdü
    return _kure(ad, yer, olcek, mal, eb or C.KOK, **k)


def boru(ad, noktalar, yaricaplar, mal, eb=None, **k):
    return _boru(ad, noktalar, yaricaplar, mal, eb or C.KOK, **k)


S, COS, PI2, DER = math.sin, math.cos, 2 * math.pi, math.degrees
YESIL = lambda: malzeme('sap', '#4f9440', 0.65, r2='#74b85a', aralik=(-0.5, 4.5))
YAPRAK = lambda: malzeme('yaprak', '#4c9a44', 0.6, r2='#86cc66', aralik=(-0.8, 0.8), sss=0.08)
AHSAP = lambda: malzeme('ahsap', '#b9773f', 0.7, r2='#d59a5f', aralik=(-3, 6), gurultu=0.10, gurultu_olcek=0.7)
AHSAP2 = lambda: malzeme('ahsap2', '#96592c', 0.75, gurultu=0.09, gurultu_olcek=0.8)
TOPRAK = lambda: malzeme('toprak', '#6b4229', 0.95, r2='#8a5a3a', aralik=(4.6, 5.6), gurultu=0.2, gurultu_olcek=3)


def torna(ad, profil, mal, eb=None, yer=(0, 0, 0), n=72):
    """(yarıçap, z) profilini dikey eksende döndürür."""
    v = [(r * COS(PI2 * j / n), r * S(PI2 * j / n), z) for r, z in profil for j in range(n)]
    f = [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for k in range(len(profil) - 1) for j in range(n)]
    f.append(tuple(range(n))[::-1])
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    return o


# ================================================================ sincaplar
def hasir(bas, kusak):
    """Geniş kenarlı hasır bahçıvan şapkası; kuşağı sahibinin renginde."""
    malzeme('haki', '#dda848', 0.85, r2='#f7d98c', aralik=(-0.1, 1.0), gurultu=0.10, gurultu_olcek=7)
    malzeme('haki2', '#d39c3f', 0.85, r2='#f0c874', aralik=(-0.1, 0.5), gurultu=0.10, gurultu_olcek=7)
    malzeme('kusak', kusak, 0.6)
    LA.sapka(bas)


def onluk(gov):
    """Yeşil bahçe önlüğü: göbeği saran parça ve cebi."""
    M_, M2 = malzeme('onluk', '#5d9168', 0.8, r2='#7fb487', aralik=(0.3, 2.0)), malzeme('onluk2', '#48775a', 0.8)
    n, m, v, f = 26, 14, [], []
    for i in range(m + 1):
        z = 0.42 + 1.34 * i / m
        for j in range(n + 1):
            a = math.radians(-74 + 148 * j / n)
            r = math.sqrt(max(0.02, 1 - ((z - 1.33) / 1.16) ** 2)) * (1 - 0.16 * (z - 1.36) / 1.1)
            v.append((1.155 * r * COS(a) + 0.02, 1.02 * r * S(a), z))
    for i in range(m):
        for j in range(n):
            q = i * (n + 1) + j
            f.append((q, q + 1, q + n + 2, q + n + 1))
    o = nesne('onluk', v, f, M_, gov)
    t = o.modifiers.new('k', 'SOLIDIFY')
    t.thickness, t.offset = 0.07, 1
    kutu('cep', (1.17, 0, 0.98), (0.10, 0.86, 0.46), M2, gov, pah=0.08)
    for y in (-0.62, 0.62):
        boru('aski', [(0.98, y, 1.68), (0.80, y * 1.05, 2.02), (0.40, y * 1.06, 2.25)], (0.07, 0.07, 0.07), M2, gov, n=14, seg=8)


def suluk(gov, el, egik):
    """Süzgeçli kova (sulama kovası), elde."""
    M_, M2 = malzeme('kova', '#4f93a8', 0.3, kaplama=0.7, r2='#86c4d2', aralik=(-0.8, 0.9)), malzeme('kova2', '#3a7489', 0.35, kaplama=0.6)
    d = bos('kova', gov, el, (0, egik, 0))
    d.scale = (0.92,) * 3
    torna('kova_g', [(0.62, -1.62), (0.66, -1.56), (0.74, -0.52), (0.70, -0.46), (0.60, -0.46), (0.05, -0.46)], M_, d, n=48)
    boru('agiz', [(0.60, 0, -1.30), (1.20, 0, -0.95), (1.62, 0, -0.36)], (0.17, 0.13, 0.12), M_, d, n=16, seg=14)
    boru('suzgec', [(1.58, 0, -0.42), (1.72, 0, -0.22)], (0.16, 0.36), M2, d, n=8, seg=22)
    boru('kulp', [(-0.55, 0, -0.55), (-0.10, 0, 0.02), (0.55, 0, -0.55)], (0.09, 0.09, 0.09), M2, d, n=22, seg=10)


def bahcivan(kim, ad, poz, donuk, kova=None):
    def f():
        kok = sincap(kim, poz, donuk)
        kok.scale = (K.BOY * 1.7,) * 3
        A_ = {}
        for o in kok.children_recursive:
            ad_ = o.name.split('.')[0]
            A_.setdefault(ad_, o)
            if ad_ == 'percem':
                o.hide_render = True
            if ad_ == 'kulak':                          # kulaklar şapkanın iki yanından çıkar
                o.location.y *= 1.42
                o.location.z -= 0.24
                o.rotation_euler.x *= 2.1
        hasir(A_['bas'], '#2f7d5b' if kim == 'zip' else '#3f6fb5')
        onluk(A_['govde'])
        if kova:
            suluk(A_['govde'], *kova)
        cekim(ad, 168, 150, 84, 134, 4, 6)
    return ad, f


def sincaplar():
    P, L = K.kareler(), []
    for kim, donuk in (('zip', -46), ('top', -134)):     # Zıp sağa, Top sola bakar: karşılıklı balkonlar
        i = 1 if kim == 'zip' else -1
        yan = (lambda l, r: dict(el_l=l, el_r=r)) if i == 1 else (lambda l, r: dict(el_l=r, el_r=l))
        L += [bahcivan(kim, kim + '_dur', dict(P['dur_0'], **yan((0.80, 0.85, 1.05), (0.85, 0.80, 1.15))), donuk),
              bahcivan(kim, kim + '_dusun', K.poz(egil=2, bas=(8 * i, 6, 0), kuyruk=-0.4, kulak=8, **yan((1.30, 0.20, 2.25), (0.75, 0.80, 1.05))), donuk),
              bahcivan(kim, kim + '_ek', K.poz(egil=6, bas=(0, -5, 0), kuyruk=0.4, kulak=-6, agiz='acik', **yan((1.35, 0.95, 1.95), (0.80, 0.80, 1.20))), donuk, ((1.40, -0.98 * i, 1.98), 26)),
              bahcivan(kim, kim + '_sevin', P['sevinc_1'], donuk),
              bahcivan(kim, kim + '_sasir', K.poz(egil=-3, bas=(0, 8, 0), ezil=1.03, kuyruk=-0.7, kulak=-24, agiz='acik', **yan((0.85, 0.62, 2.05), (0.95, 0.45, 2.10))), donuk)]
    return L


# ================================================================ çiçekler
def yaprak(yer, boy, rot, eb=None):
    b = bos('y', eb or C.KOK, yer, rot)
    kure('yp', (boy / 2, 0, 0), (boy / 2, boy * 0.10, boy * 0.23), YAPRAK(), b, sekil=lambda x, y, z: (x, y + 0.5 * z * z, z * (1 - 0.35 * x) - 0.35 * (1 - x * x) * 0.3), seg=36, hal=22)


def sap(ust, r=0.24):
    boru('sap', [(0, 0, -0.9), (0.14, 0, ust * 0.45), (0, 0, ust)], (r * 1.1, r, r * 0.9), YESIL(), n=20, seg=14)
    yaprak((0.04, -0.12, 0.35), 2.0, (0, -28, 14))
    yaprak((-0.02, -0.12, 0.70), 1.9, (0, -150, -14))


def halka_(n, r0, boy, en, mal, y, bas=0.0, kal=0.22, sivri=0.0, kalkik=0.0):
    """Taç yaprağı halkası; yüzü kameraya (-y) bakar."""
    for i in range(n):
        a = PI2 * (i + bas) / n
        kure('tac', (r0 * COS(a), y, r0 * S(a)), (boy / 2, kal, en / 2), mal, C.BAS_, rot=(0, -DER(a), 0),
             sekil=lambda u, v, w: (u, v + kalkik * u * u, w * (1 - 0.18 * u) * (1 - sivri * max(0, u) ** 1.5)), seg=30, hal=18)


RENK = [('#ffffff', '#fff1cf', '#ffc52e'), ('#f0508f', '#ff93bd', '#ffd84a'), ('#7a4fc0', '#a883e6', '#ffcf3a'), ('#f2702a', '#ffa258', '#ffd45a'), ('#f7b817', '#ffdc5c', '#7a4a26'), ('#3f86d8', '#86bcf4', '#fff0a8')]
TUR = ['papatya', 'lale', 'menekse', 'gerbera', 'aycicegi', 'mavi']


def cicek_(i):
    def f():
        r1, r2, orta = RENK[i]
        z = 4.3
        sap(z - 0.3)
        C.BAS_ = bos('bas', C.KOK, (0, -0.35, z), (-10, 0, 0))
        T, T2 = malzeme('tac%d' % i, r1, 0.55, sss=0.15, r2=r2, aralik=(-1.0, 1.0), eksen='x'), malzeme('tacb%d' % i, r2, 0.55, sss=0.15)
        O = malzeme('orta%d' % i, orta, 0.7, gurultu=0.15, gurultu_olcek=5)
        if i == 0:
            halka_(12, 1.62, 2.05, 0.98, T, 0.10)
            kure('orta', (0, -0.22, 0), (0.86, 0.46, 0.86), O, C.BAS_)
        elif i == 1:                                     # lale: yandan görünen kadeh
            for a, q in ((-1, 0.9), (1, 0.9), (0, 1.0)):
                kure('tac', (a * 0.98, 0.30 if a else -0.45, 0.10), (1.05, 0.72, 2.05 * q), T if a else T2, C.BAS_, rot=(0, a * 15, 0),
                     sekil=lambda u, v, w: (u * (1 - 0.40 * max(0, w) ** 1.6), v, w), seg=44, hal=30)
            kure('arka', (0, 0.6, 0.35), (1.05, 0.5, 1.75), T, C.BAS_, sekil=lambda u, v, w: (u * (1 - 0.45 * max(0, w)), v, w))
        elif i == 2:                                     # menekşe: iki üst, üç alt yaprak
            for a, b, e in ((58, 2.35, 2.0), (122, 2.35, 2.0), (180 - 8, 2.2, 1.9), (8, 2.2, 1.9), (270, 2.3, 2.5)):
                q = math.radians(a)
                kure('tac', (1.12 * COS(q), 0.2 if a in (58, 122) else -0.02, 1.12 * S(q)), (b / 2, 0.26, e / 2), T2 if a == 270 else T, C.BAS_, rot=(0, -a, 0), seg=34, hal=20)
            for a in (240, 270, 300):
                q = math.radians(a)
                boru('cizgi', [(0.35 * COS(q), -0.34, 0.35 * S(q)), (1.25 * COS(q), -0.30, 1.25 * S(q))], (0.09, 0.03), malzeme('koyumor', '#4b2b86', 0.6), C.BAS_, n=6, seg=8)
            kure('orta', (0, -0.34, 0), (0.44, 0.26, 0.44), O, C.BAS_)
        elif i == 3:
            halka_(14, 1.72, 1.95, 0.92, T, 0.22)
            halka_(11, 1.12, 1.60, 0.80, T2, -0.12, 0.5)
            kure('orta', (0, -0.36, 0), (0.66, 0.36, 0.66), O, C.BAS_)
        elif i == 4:
            halka_(15, 1.95, 1.70, 0.92, T, 0.12, sivri=0.75)
            halka_(15, 1.70, 1.70, 0.86, T2, -0.04, 0.5, sivri=0.75)
            kure('orta', (0, -0.20, 0), (1.32, 0.52, 1.32), O, C.BAS_)
            halka('cek', (0, -0.56, 0), 0.86, 0.10, malzeme('cek', '#a5682f', 0.7), C.BAS_)
        else:
            halka_(6, 1.40, 1.95, 1.62, T, 0.06, 0.25)
            halka_(6, 0.62, 0.95, 0.62, malzeme('beyazi', '#ffffff', 0.6), -0.18, 0.25)
            kure('orta', (0, -0.34, 0), (0.46, 0.26, 0.46), O, C.BAS_)
        cekim('cicek_%d' % i, 64, 80, 32, 72, 2.6, 8)
    return 'cicek_%d' % i, f


def halka(ad, yer, r, kal, mal, eb=None, n=48):
    x, y, z = yer
    return boru(ad, [(x + r * COS(PI2 * i / n), y, z + r * S(PI2 * i / n)) for i in range(n + 1)], [kal] * (n + 1), mal, eb, n=n * 2, seg=10)


def tomurcuk(i):
    """Kapalı tomurcuk: yeşil çanak, ucunda açacak çiçeğin rengi. Biçimi (damla) açmış çiçekten uzaktan ayrılır."""
    def f():
        r1, r2, _ = RENK[i]
        sap(2.5, 0.22)
        b = bos('b', C.KOK, (0, -0.1, 2.5), (0, 12, 0))
        CN = malzeme('canak', '#5aa348', 0.6, r2='#8fd06c', aralik=(-1, 1.2), sss=0.08)
        damla = lambda x, y, z: (x * (1 - 0.52 * max(0, z) ** 1.3), y * (1 - 0.52 * max(0, z) ** 1.3), z)
        kure('uc', (0, 0, 1.40), (0.92, 0.88, 1.50), malzeme('tom%d' % i, r2 if i == 0 else r1, 0.5, sss=0.15, r2='#ffffff' if i == 0 else r2, aralik=(-0.6, 1.0)), b, sekil=damla)
        for a in range(5):
            q = PI2 * a / 5 - math.pi / 2
            c = bos('c', b, (0, 0, 0.10), (0, 0, DER(q)))
            kure('canak', (0.62, 0, 0.72), (0.30, 0.52, 1.12), CN, c, rot=(0, -6, 0), sekil=lambda x, y, z: (x - 0.35 * z * z, y * (1 - 0.62 * max(0, z)), z), seg=26, hal=20)
        kure('dip', (0, 0, 0.12), (0.55, 0.55, 0.42), CN, b)
        cekim('tomurcuk_%d' % i, 64, 80, 32, 72, 2.6, 8)
    return 'tomurcuk_%d' % i, f


# ================================================================ saksılar
SAKSI = {'bos': ('#b4552f', '#cf7448', '#96421f'), 'yerinde': ('#2a7152', '#3b8f6a', '#1f5a41'), 'baska': ('#eda92f', '#ffcb66', '#cf8a1a'), 'yok': ('#cbbda6', '#e0d5c2', '#b0a189')}


def saksi_(ad):
    def f():
        r1, r2, k = SAKSI[ad]
        M_, M2 = malzeme('sk' + ad, r1, 0.45 if ad != 'yok' else 0.85, kaplama=0.35 if ad != 'yok' else 0, r2=r2, aralik=(0, 5.4)), malzeme('skb' + ad, k, 0.5)
        torna('saksi', [(2.95, 0.0), (3.10, 0.10), (3.72, 4.25), (3.72, 4.30)], M_)
        torna('agiz', [(3.70, 4.15), (4.02, 4.20), (4.12, 4.32), (4.16, 5.38), (4.06, 5.52), (3.72, 5.52), (3.62, 5.36), (3.60, 4.9)], M_)
        halka2 = [(3.76 * COS(PI2 * i / 48), 3.76 * S(PI2 * i / 48), 4.12) for i in range(49)]
        boru('golge', halka2, [0.09] * 49, M2, n=96, seg=8)
        kure('toprak', (0, 0, 5.02), (3.62, 3.62, 0.36), TOPRAK(), sekil=lambda x, y, z: (x, y, z + 0.10 * S(7 * x) * COS(6 * y)), seg=64, hal=30)
        if ad == 'yok':                                  # boş toprakta iki küçük taş: ekilen tutmamış
            for x, y, b in ((-1.2, -1.9, 0.34), (1.0, -2.3, 0.26)):
                tas((x, y, 5.34), (b * 1.3, b, b * 0.8), malzeme('cakil', '#c9b79c', 0.9), int(b * 100))
        cekim('saksi_' + ad, 92, 70, 46, 64, 2.6, 17)
    return 'saksi_' + ad, f


def saksilik():
    """Bölüm saksılığı: ağzı geniş, üç çiçeklik ahşap kasa."""
    A_, B_ = AHSAP(), AHSAP2()
    kutu('kasa', (0, 0, 2.2), (15.6, 5.2, 4.2), A_, pah=0.35)
    for z in (1.1, 3.0):
        kutu('cita', (0, -2.65, z), (15.9, 0.35, 1.45), B_ if z < 2 else A_, pah=0.14)
    kutu('agiz', (0, 0, 4.35), (16.6, 6.0, 0.62), B_, pah=0.2)
    kure('toprak', (0, 0, 4.62), (7.7, 2.6, 0.42), malzeme('toprak2', '#6b4229', 0.95, gurultu=0.2, gurultu_olcek=3), seg=64, hal=24)
    for x in (-6.6, 6.6):
        kutu('ayak', (x, -0.4, -0.05), (1.5, 4.4, 0.7), B_, pah=0.15)
    cekim('saksilik', 176, 66, 88, 60, 2.4, 17)


def raf():
    """Duvar rafının tahtası; yana doğru uzatılabilir (orta kısmı düz). Dayanak: tahtanın üst yüzü."""
    kutu('tahta', (0, 0, -0.45), (40, 5.0, 0.9), AHSAP(), pah=0.22)
    kutu('alt', (0, 1.2, -1.15), (37, 0.9, 0.6), AHSAP2(), pah=0.12)
    for x in (-16.4, 16.4):
        P = [(0.0, -0.9), (-2.2, -0.9), (-2.0, -1.4), (-0.8, -1.9), (-0.4, -2.7), (0.0, -2.8)]
        o = levha('dirsek', P[::-1], 0.7, AHSAP2(), C.KOK, y=0, pah=0.12)
        o.rotation_euler = (math.pi / 2, 0, math.pi / 2)
        o.location = (x, 0, 0)
    cekim('raf', 412, 46, 206, 12, 2.0, 14)


# ================================================================ balkon ve sokak
DEMIR = lambda: malzeme('demir', '#3f6b57', 0.4, kaplama=0.4, r2='#5d8f78', aralik=(0, 8))
SIVA = lambda: malzeme('siva', '#f6ddbe', 0.92, gurultu=0.035, gurultu_olcek=0.18)
SIVA2 = lambda: malzeme('siva2', '#f1cdb6', 0.92, gurultu=0.035, gurultu_olcek=0.18)
KIREMIT = lambda: malzeme('kiremit', '#b4552f', 0.75, r2='#cf7448', aralik=(-1, 2), gurultu=0.10, gurultu_olcek=0.5)
KEPENK, KEPENK2 = lambda: malzeme('kepenk', '#6f9a86', 0.6), lambda: malzeme('kepenk2', '#8bb5a0', 0.6)
PERVAZ = lambda: malzeme('pervaz', '#fbeedb', 0.8)


def korkuluk():
    """Balkon korkuluğu; yana döşenir (karenin eni on çubuk aralığıdır)."""
    ad, G = 4.0, 60
    boru('el', [(-G, 0, 8.0), (0, 0, 8.0), (G, 0, 8.0)], (0.55, 0.55, 0.55), KIREMIT(), n=8, seg=18)
    for z in (6.7, 1.1):
        boru('ray', [(-G, 0, z), (0, 0, z), (G, 0, z)], (0.26, 0.26, 0.26), DEMIR(), n=6, seg=12)
    for i in range(-14, 15):
        x = (i + 0.5) * ad
        boru('cubuk', [(x, 0, 1.1), (x, 0, 6.7)], (0.20, 0.20), DEMIR(), n=6, seg=12)
        if i % 2:
            halka('goz', (x, -0.05, 3.9), 0.82, 0.16, DEMIR(), n=28)
        else:
            kure('dugum', (x, 0, 3.9), (0.42, 0.42, 0.62), KIREMIT(), seg=20, hal=14)
    kutu('doseme', (0, 1.5, -0.5), (2 * G, 5.5, 2.4), malzeme('doseme', '#eacfae', 0.9, gurultu=0.05), pah=0.2)
    kutu('silme', (0, -1.0, -1.35), (2 * G, 1.6, 0.8), malzeme('silme', '#d8b48c', 0.9), pah=0.2)
    cekim('korkuluk', 400, 112, 200, 92, 1.7, 8)


def pencere(x, z, w=9.0, h=13.0, acik=True, eb=None, isik=False):
    d = bos('pen', eb or C.KOK, (x, -0.2, z))
    kutu('cer', (0, 0.1, 0), (w + 1.8, 1.0, h + 1.8), PERVAZ(), d, pah=0.25)
    kutu('cam', (0, -0.15, 0), (w, 0.9, h), malzeme('cam', '#a9cfd6', 0.25, kaplama=0.7, r2='#dff1ee', aralik=(-6, 6)), d, pah=0.1)
    kutu('cita', (0, -0.6, 0), (0.5, 0.5, h), PERVAZ(), d, pah=0.1)
    kutu('cita', (0, -0.6, h * 0.12), (w, 0.5, 0.5), PERVAZ(), d, pah=0.1)
    g = w * 0.5
    for s in (-1, 1):
        p = bos('p', d, (s * (w / 2 + g / 2 + 0.7), -0.65, 0), (0, 0, s * -9))
        kutu('ka', (0, 0, 0), (g, 0.6, h + 0.8), KEPENK(), p, pah=0.14)
        for i in range(int(h / 1.4)):
            kutu('l', (0, -0.36, -h / 2 + 0.9 + 1.4 * i), (g * 0.76, 0.3, 0.86), KEPENK2(), p, pah=0.1)
    kutu('denizlik', (0, -1.0, -h / 2 - 1.3), (w + 3.4, 2.4, 0.9), PERVAZ(), d, pah=0.2)
    return d


def cicek_kasasi(x, z, en, tohum):
    """Pencere önü saksılığı: yeşillik ve küçük çiçekler."""
    rnd = random.Random(tohum)
    kutu('kas', (x, -2.2, z), (en, 1.9, 1.7), KIREMIT(), pah=0.2)
    n = int(en / 1.1)
    kaynastir('yesil', [(x - en / 2 + 0.6 + (en - 1.2) * i / (n - 1), -2.3 + rnd.uniform(-0.2, 0.2), z + 1.1 + rnd.uniform(-0.1, 0.4), 0.85) for i in range(n)], malzeme('yesillik', '#5d9a52', 0.8, r2='#8fc776', aralik=(-1, 1.5)), aralik=0.14, yumusat=2)
    for i in range(n):
        r = ('#ffffff', '#ffd047', '#f08a5a')[rnd.randrange(3)]
        kure('ck', (x - en / 2 + 0.8 + (en - 1.6) * i / (n - 1), -3.15, z + 1.3 + rnd.uniform(-0.2, 0.7)), 0.40, malzeme('ck' + r, r, 0.6), seg=16, hal=10)


def cati(x0, x1, z):
    """Saçaktan görünen kiremit dizisi."""
    kutu('sacak', ((x0 + x1) / 2, -1.6, z - 0.9), (x1 - x0, 3.6, 1.0), PERVAZ(), pah=0.2)
    n = round((x1 - x0) / 2.4)
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        for k in range(3):
            boru('oluk', [(x, -3.2 + 2.2 * k, z + 0.1 + 1.0 * k), (x, -0.8 + 2.2 * k, z + 1.3 + 1.0 * k)], (1.22, 1.16), KIREMIT(), n=4, seg=16)


def lamba(x, z):
    D = malzeme('demir2', '#44574f', 0.4, kaplama=0.4)
    boru('kol', [(x, 0, z + 3), (x, -2.2, z + 3.8), (x, -3.0, z + 2.2)], (0.2, 0.2, 0.2), D, n=18, seg=10)
    kure('fanus', (x, -3.0, z + 0.9), (0.9, 0.9, 1.2), malzeme('fanus', '#fff0b8', 0.3, isima=0.4), seg=28, hal=18)
    torna('kapak', [(1.25, 1.75), (1.2, 1.95), (0.5, 2.6), (0.05, 2.7)], D, yer=(x, -3.0, z), n=32)


def gok(G, H, zc):
    kutu('gok', (0, 60, zc), (G * 3, 1, H * 3), malzeme('gok', '#cfe9f1', 1.0, isima=0.55, r2='#9fd3ea', aralik=(-H * 0.6, H * 0.7)), pah=0.01)


def uzak(x0, x1, z, tohum):
    """Aradan görünen uzak evler ve ağaçlar: soluk."""
    rnd = random.Random(tohum)
    x = x0
    while x < x1:
        w, h = rnd.uniform(7, 11), rnd.uniform(9, 17)
        r = rnd.choice(('#f3dcc0', '#efd0bc', '#e9dcc2', '#dfe0cd'))
        kutu('ev', (x + w / 2, 40, z + h / 2), (w, 4, h), malzeme('uz' + r, r, 0.95, isima=0.30), pah=0.1)
        levha('cat', [(x - 0.6, z + h), (x + w + 0.6, z + h), (x + w / 2, z + h + 3.4)], 4.6, malzeme('uzcat', '#dd9877', 0.9, isima=0.25), C.KOK, y=40, pah=0.1)
        for k in range(2):
            kutu('pn', (x + w * (0.3 + 0.4 * k), 37.8, z + h * 0.62), (1.4, 0.4, 2.2), malzeme('uzpn', '#a8c4c6', 0.8, isima=0.25), pah=0.05)
        x += w + rnd.uniform(0.3, 1.6)
    for i in range(7):
        a = x0 + (x1 - x0) * (i + 0.5) / 7
        kure('ag', (a, 30 + rnd.uniform(-2, 2), z + rnd.uniform(1, 4)), (rnd.uniform(3, 4.6), 3, rnd.uniform(3.4, 5.4)), malzeme('uzag', '#9fcf8c', 0.9, r2='#c6e6ab', aralik=(-3, 4), isima=0.22), seg=30, hal=20)


def sokak_genis():
    """1600 x 900: solda onun evi (dar), sağda senin evin; aradan sokak görünür. Oyunun yazı alanları düz sıvanın üstüne gelir."""
    gok(160, 90, 45)
    uzak(16, 52, 26, 3)
    kutu('cit', (30, 24, 8), (40, 3, 26), malzeme('cit', '#e9c9a4', 0.95, gurultu=0.05, isima=0.12), pah=0.2)
    kutu('cit_ust', (30, 23.6, 21.6), (40, 4.6, 1.6), PERVAZ(), pah=0.2)
    # sol ev (geniş cephe) ve sağ ev
    kutu('ev1', (-52, 6, 45), (142, 12, 120), SIVA(), pah=0.2)
    kutu('ev2', (76, 6, 45), (70, 12, 120), SIVA2(), pah=0.2)
    for x in (19.6, 40.4):                               # köşe taşları
        for i in range(12):
            kutu('kose', (x + (0.4 if (i % 2) == (x < 30) else -0.4), -0.2, 4 + i * 8.0), (3.0, 0.8, 6.6), PERVAZ(), pah=0.2)
    cati(-90, 20, 84)
    cati(40, 96, 78)
    for x in (-66, -40, -14):
        pencere(x, 66)
        cicek_kasasi(x, 56.4, 9, int(x))
    for x in (59, ):
        pencere(x, 60, 8.4, 12)
        cicek_kasasi(x, 51, 8, int(x))
    lamba(7, 62)
    lamba(44.8, 58)
    cekim('sokak_genis', 1600, 900, 800, 900, 1.0, 5)


def sokak_dik():
    """800 x 1400: telefonda iki ev yalnız üst dörtte birde; aşağısı bütün eni kaplayan düz bahçe duvarı (yazıların altı sakin kalsın)."""
    gok(80, 140, 70)
    uzak(-13, 13, 104, 5)
    kutu('ev1', (-32, 6, 120), (42, 12, 60), SIVA(), pah=0.2)
    kutu('ev2', (32, 6, 120), (42, 12, 60), SIVA2(), pah=0.2)
    for x, a in ((-11.6, 0), (11.6, 1)):
        for i in range(6):
            kutu('kose', (x + (0.4 if (i % 2) == a else -0.4), -0.2, 107 + i * 7.0), (2.6, 0.8, 5.8), PERVAZ(), pah=0.2)
    for x, t in ((-27, 2), (27, 4)):
        pencere(x, 124, 7, 11)
        cicek_kasasi(x, 115.6, 8, t)
    kutu('duvar', (0, 2, 50), (96, 10, 104), SIVA(), pah=0.2)
    kutu('duvar_ust', (0, 0.6, 103.0), (96, 10, 1.8), PERVAZ(), pah=0.25)
    for i in range(34):
        boru('kirem', [(-40 + 2.42 * i, -4.6, 104.0), (-40 + 2.42 * i, 1.0, 105.6)], (1.24, 1.18), KIREMIT(), n=4, seg=16)
    cekim('sokak_dik', 800, 1400, 400, 1400, 0.9, 5)


ISLER = sincaplar() + [cicek_(i) for i in range(6)] + [tomurcuk(i) for i in range(6)] + [saksi_(a) for a in SAKSI]
ISLER += [('saksilik', saksilik), ('raf', raf), ('korkuluk', korkuluk), ('sokak_genis', sokak_genis), ('sokak_dik', sokak_dik)]
if __name__ == '__main__' or arguman('cikis'):
    calistir(ISLER)
