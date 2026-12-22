"""Zindan Okçusu çizimleri: okçu Zıp (beş yön), sekiz sevimli yaratık, dört büyük patron, dört bölgenin zemini, duvarları, havuzları.
Kimse incinmez: ok vantuzludur, yenilen yaratık güler ve uçup gider ('mutlu' karesi).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/zindan-okcusu.py -- --cikis <klasör> [--parca a,b*] [--is 4]
Yaratıklar -y'ye (kameraya) bakacak biçimde kurulur, kök döndürülür: 'on' sağa-bize, 'arka' sağa-uzağa. Sol yön oyunda aynalanır.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

EG = 30             # karakter kamerası
EC = 50             # duvar, havuz, süs kamerası
YON = {'on': 34, 'arka': 146}
S, COS = math.sin, math.cos
PI2 = 2 * math.pi

SIYAH = lambda: malzeme('siyah', '#2a1a2e', 0.14, kaplama=0.8)
BEYAZ = lambda: malzeme('beyaz', '#ffffff', 0.35, isima=0.25)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
PEMBE = lambda: malzeme('allik', '#ff9aa8', 0.7)
AGIZ = lambda: malzeme('agizic', '#7c2338', 0.6)
DIL = lambda: malzeme('dil', '#ff7f8f', 0.4, kaplama=0.4)
ALTIN = lambda: malzeme('altin', '#ffc02e', 0.2, kaplama=0.8, r2='#ffe07a', aralik=(-1, 1), isima=0.08)


def pozla(f, e):
    """Yukarıdan bakışta güneş tepeye dik düşer: çevre parçaları daha kısık çekilir."""
    def g():
        v = bpy.context.scene.view_settings
        v.exposure = e
        try:
            f()
        finally:
            v.exposure = 0
    return g


def don_ek(noktalar, m):
    return [m @ Vector(p) for p in noktalar]


# ---------------------------------------------------------------- yüz parçaları (yüzey -y'ye bakar)
def goz(x, y, z, r, eb, mutlu=False, bak=0.0, kas=0):
    if mutlu:
        boru('gulgoz', [(x - r * 0.80, y - r * 0.40, z - r * 0.18), (x, y - r * 0.72, z + r * 0.42), (x + r * 0.80, y - r * 0.40, z - r * 0.18)], (r * 0.15, r * 0.19, r * 0.15), SIYAH(), eb, n=14, seg=10)
        return
    kure('gozak', (x, y, z), (r, r * 0.66, r * 1.08), BEYAZ(), eb, seg=36, hal=24)
    kure('goz', (x + bak * r, y - r * 0.40, z - 0.02 * r), (r * 0.62, r * 0.36, r * 0.72), SIYAH(), eb, seg=28, hal=18)
    kure('isik', (x + bak * r - r * 0.20, y - r * 0.74, z + r * 0.28), r * 0.20, PARLAK(), eb, seg=12, hal=8)
    kure('isik2', (x + bak * r + r * 0.20, y - r * 0.72, z - r * 0.26), r * 0.10, PARLAK(), eb, seg=10, hal=8)
    if kas:                                                         # kararlı bakış: hafif eğik kaş
        boru('kas', [(x - r * 0.75, y - r * 0.62, z + r * (1.20 - 0.28 * kas)), (x + r * 0.75, y - r * 0.62, z + r * (1.20 + 0.28 * kas))], (r * 0.17, r * 0.15), SIYAH(), eb, n=6, seg=10)


def agiz(x, y, z, r, eb, mutlu=False, acik=False, dis=0):
    if acik or mutlu:
        kure('agiz', (x, y, z), (r, r * 0.45, r * 0.62), AGIZ(), eb, sekil=lambda a, b, c: (a, b, min(c, 0.25)), seg=32, hal=20)
        kure('dil', (x, y - r * 0.18, z - r * 0.32), (r * 0.58, r * 0.34, r * 0.28), DIL(), eb, seg=20, hal=12)
    else:
        boru('gulus', [(x - r * 0.8, y + r * 0.12, z + r * 0.12), (x - r * 0.35, y - r * 0.10, z - r * 0.20), (x + r * 0.35, y - r * 0.10, z - r * 0.20), (x + r * 0.8, y + r * 0.12, z + r * 0.12)], (r * 0.10, r * 0.13, r * 0.13, r * 0.10), SIYAH(), eb, n=14, seg=8)
    for s in ((-1, 1) if dis == 2 else (1,) if dis else ()):
        kure('dis', (x + s * r * 0.42, y - r * 0.22, z + r * (0.02 if acik or mutlu else -0.24)), (r * 0.17, r * 0.12, r * 0.24), BEYAZ(), eb, seg=14, hal=10)


def allik(rx, y, z, eb, r=0.2):
    for s in (-1, 1):
        kure('allik', (s * rx, y, z), (r, r * 0.5, r * 0.7), PEMBE(), eb, rot=(0, 0, s * 34), seg=18, hal=12)


# ---------------------------------------------------------------- okçu Zıp
def yay_kur(el, cek, eb, yon=0.0, kilit=True):
    """el: yayı tutan elin yeri; cek: kirişi çeken el (yoksa kiriş düz). Yay düşey düzlemdedir, ok +x'e gider."""
    AH, IP, SAR = malzeme('yay', '#6e3413', 0.35, kaplama=0.6, r2='#a85a22', aralik=(-0.6, 0.3)), malzeme('kiris', '#fff6e0', 0.5, isima=0.3), malzeme('yaysap', '#ffc93a', 0.4, kaplama=0.5)
    b = bos('yay', eb, el, (yon, 0, 0))
    b.scale = (1.25, 1.25, 1.30)
    ger = 0.0 if cek is None else min(1.0, max(0.0, (el[0] - cek[0] - 0.55) / 1.3))
    U = [(-0.62 - 0.30 * ger, 0, -1.62 + 0.10 * ger), (-0.22 - 0.12 * ger, 0, -1.22), (0.16, 0, -0.62), (0.05, 0, 0), (0.16, 0, 0.62), (-0.22 - 0.12 * ger, 0, 1.22), (-0.62 - 0.30 * ger, 0, 1.62 - 0.10 * ger)]
    boru('govdey', U, (0.06, 0.10, 0.12, 0.11, 0.12, 0.10, 0.06), AH, b, n=44, seg=14)
    boru('sap', [(0.08, 0, -0.26), (0.05, 0, 0), (0.08, 0, 0.26)], (0.19, 0.20, 0.19), SAR, b, n=8, seg=14)
    uc = [U[0], U[-1]]
    orta = Vector(uc[0]).lerp(Vector(uc[1]), 0.5) if cek is None else Vector(((cek[0] - el[0]) / 1.25, 0, 0))
    for u in uc:
        kure('ucy', u, 0.14, SAR, b, seg=14, hal=10)
        boru('kiris', [u, tuple(Vector(u).lerp(orta, 0.5)), tuple(orta)], (0.035, 0.035, 0.035), IP, b, n=6, seg=8)
    if cek is not None and kilit:
        vantuz_ok(b, orta, (orta.x + 2.15, 0, 0), 0.9)


def vantuz_ok(eb, arka, on, o=1.0):
    """Ucu kırmızı vantuzlu oyuncak ok."""
    arka, on = Vector(arka), Vector(on)
    boru('okgov', [arka, (arka + on) / 2, on], (0.075 * o,) * 3, malzeme('okagac', '#f0c27a', 0.5), eb, n=8, seg=10)
    y = (on - arka).normalized()
    KIR = malzeme('vantuz', '#f0443e', 0.3, kaplama=0.7)
    boru('vantuz', [on, on + y * 0.18 * o, on + y * 0.36 * o], (0.10 * o, 0.17 * o, 0.31 * o), KIR, eb, n=10, seg=18)
    for k in range(3):
        a = PI2 * k / 3 + 0.5
        n = Vector((0, COS(a), S(a)))
        p = arka + y * 0.12 * o
        v = [p, p + y * 0.62 * o, p + y * 0.42 * o + n * 0.28 * o, p - y * 0.12 * o + n * 0.28 * o]
        t = nesne('tuy', [tuple(q) for q in v], [(0, 1, 2, 3)], malzeme('oktuy', '#19b8ae', 0.6), eb, duz=True)
        t.modifiers.new('k', 'SOLIDIFY').thickness = 0.05


HEDEF = {'0': -90, '1': -45, '2': -6, '3': 42, '4': 90}             # 0: bize, 2: sağa, 4: uzağa


TUT = {'0': 82, '1': 62, '2': 16, '3': 52, '4': 82}                  # yayın yana yatması: önden ve arkadan bakışta yatay tutulur


def okcu(yon, tur, i):
    def f():
        P = K.kareler()
        cek, el, donme = None, (1.22, 0.42, 1.72), 0
        ek = {}
        if tur == 'dur':
            a = PI2 * i / 4
            p = dict(P[f'dur_{i * 2}'], goz='acik')
            el = (1.46, 0.72, 1.22 + 0.04 * S(a))
            p.update(el_r=el, el_l=(0.35, 1.02, 1.22))
        elif tur == 'yuru':
            a = PI2 * i / 6
            def ayak(g):
                z = 0.62 * max(0.0, -S(g)) ** 0.8 if S(g) < 0 else 0.0
                return (0.78 * COS(g), z, 22 * COS(g) if z == 0 else 44 * S(g) + 8 * COS(g))
            sek = 0.16 * abs(S(a + 0.35))
            el = (1.52 + 0.10 * COS(a), 0.66, 1.28 + 0.10 * S(2 * a))
            p = K.poz(kalca=sek, egil=10, ezil=1.03 - 0.06 * COS(a + 0.35) ** 2, bas=(0, -5 + 2.5 * COS(2 * a), 0), ayak_l=ayak(a), ayak_r=ayak(a + math.pi),
                      el_l=(0.25 - 0.75 * COS(a), 1.05, 1.40 + 0.25 * abs(COS(a))), el_r=el, kuyruk=0.5 * S(2 * a - 1.2), kuyruk_yat=0.40, kulak=-16 + 5 * S(2 * a - 1), atki=a, atki_kalk=0.8)
        else:                                                       # ger 0-2, at 0-1
            u = {'ger0': 0.15, 'ger1': 0.55, 'ger2': 1.0, 'at0': 0.0, 'at1': 0.0}[tur + str(i)]
            el = (1.98, 0.30, 1.42)
            el_c = (1.30 - 1.00 * u, 0.42 + 0.40 * u, 1.42 + 0.10 * u)
            geri = {'ger0': 0, 'ger1': -3, 'ger2': -7, 'at0': 6, 'at1': 2}[tur + str(i)]
            if tur == 'at':
                el_c = (-0.42, 1.05, 2.15) if i == 0 else (0.15, 0.95, 1.80)
            p = K.poz(egil=geri, ezil=1.0 - 0.02 * u + (0.04 if tur == 'at' and i == 0 else 0), bas=(0, 1 - geri * 0.4, 0), ayak_l=(-0.42, 0, 0), ayak_r=(0.42, 0, 0), el_l=el_c, el_r=el,
                      kuyruk=-0.35 * u + (0.6 if tur == 'at' else 0), kuyruk_yat=0.1, kulak=-6 * u, atki=0.6 + u, atki_kalk=0.15 + (0.6 if tur == 'at' else 0),
                      goz='acik', agiz='acik' if tur == 'at' else 'gulus')
            if tur == 'ger':
                cek = (el_c[0], -el_c[1] - 0.0, el_c[2])
        kok = sincap('zip', p, HEDEF[yon])
        for o in kok.children_recursive:
            if o.name.startswith('percem'):
                o.hide_render = True
        gov = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'govde')
        bas = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'bas')
        sapka(bas)
        sadak(gov)
        e = (el[0], el[1], el[2])
        if cek:                                                     # iki el de gövdenin orta düzleminde dursun: ok düz çıksın
            yay_kur(e, (cek[0], e[1], e[2] + 0.02), gov, TUT[yon])
        else:
            yay_kur(e, None, gov, TUT[yon])
        cekim(f'zip_{yon}_{tur}_{i}', 96, 92, 48, 76, 3, EG)
    return f'zip_{yon}_{tur}_{i}', f


def sapka(bas):
    """Yeşil, sivri burunlu orman şapkası ve kırmızı tüy."""
    Y, Y2 = malzeme('sapka', '#2f9e4a', 0.8, r2='#5ccb5e', aralik=(-0.2, 1.2)), malzeme('sapka2', '#1f7d3a', 0.8)
    b = bos('sapka', bas, (-0.02, 0, 1.74), (0, -9, 0))
    kure('kubbe', (0, 0, 0), (1.00, 0.94, 0.92), Y, b, sekil=lambda x, y, z: (x * (1 - 0.30 * max(0, z)) + 0.10 * max(0, z), y * (1 - 0.42 * max(0, z)), max(z, 0.0)), seg=60, hal=36)
    n = 60
    v, fa = [], []
    for k, (q, zz) in enumerate(((0.90, 0.10), (1.26, 0.02), (1.30, 0.13), (0.92, 0.26))):
        for i in range(n):
            a = PI2 * i / n
            on = max(0.0, COS(a)) ** 3
            v.append((q * COS(a) * (1 + 0.26 * on * (q > 1)), q * 0.94 * S(a), zz + (0.30 * (1 - COS(a)) * 0.5 if q > 1 else 0) - 0.05 * on))
    for k in range(4):
        for i in range(n):
            fa.append((k * n + i, k * n + (i + 1) % n, ((k + 1) % 4) * n + (i + 1) % n, ((k + 1) % 4) * n + i))
    nesne('kenar', v, fa, Y2, b)
    boru('tuy', [(-0.10, -0.92, 0.28), (-0.50, -1.08, 0.80), (-1.08, -1.02, 1.12), (-1.55, -0.90, 1.12)], (0.07, 0.20, 0.17, 0.03), malzeme('tuyk', '#f0443e', 0.6, r2='#ff8a5c', nitelik='t', aralik=(0.2, 1)), b, n=22, seg=14, yassi=0.35)


def sadak(gov):
    """Sırtta ok kılıfı ve göğüste kayışı."""
    b = bos('sadak', gov, (-0.62, 0.62, 1.75), (0, -26, 0))
    boru('kilif', [(0, 0, -0.85), (0, 0, 0), (0, 0, 0.62)], (0.26, 0.31, 0.34), malzeme('deri', '#8a4b25', 0.6, r2='#b56a38', aralik=(-0.8, 0.7)), b, n=12, seg=20)
    boru('agizh', [(0.33 * COS(PI2 * i / 16), 0.33 * S(PI2 * i / 16), 0.66) for i in range(17)], [0.07] * 17, ALTIN(), b, n=34, seg=8)
    for dx, dy, r in ((-0.1, 0.06, '#19b8ae'), (0.12, 0.1, '#ffc52e'), (0.02, -0.14, '#f0443e')):
        boru('okt', [(dx, dy, 0.5), (dx * 1.4, dy * 1.4, 1.30)], (0.05, 0.05), malzeme('okagac', '#f0c27a', 0.5), b, n=4, seg=8)
        kure('okucu', (dx * 1.4, dy * 1.4, 1.30), (0.12, 0.12, 0.24), malzeme('ucu' + r, r, 0.6), b, seg=14, hal=10)


# ---------------------------------------------------------------- yaratıklar
def yarasa(g, faz, mutlu):
    M, K2, IC = malzeme('yar', '#7a49cf', 0.8, r2='#b98af5', aralik=(-0.9, 1.0), sss=0.1), malzeme('yar2', '#5b2fa6', 0.75), malzeme('yarkul', '#ff9fc4', 0.6)
    cirp = 0.15 + 0.85 * S(faz) if not mutlu else 0.9
    g.location.z = 1.9 - 0.22 * S(faz)
    kure('govde', (0, 0, 0), (0.98, 0.90, 0.96), M, g, seg=60, hal=40)
    kure('gobek', (0, -0.30, -0.24), (0.66, 0.64, 0.62), malzeme('yargob', '#dcc2ff', 0.8), g, seg=40, hal=26)
    for s in (-1, 1):
        k = bos('kul', g, (s * 0.52, 0.02, 0.72), (0, s * 20, 0))
        siv = lambda x, y, z: (x * (1 - 0.50 * z), y * (1 - 0.5 * z), z)
        kure('kulak', (0, 0, 0.30), (0.36, 0.20, 0.66), M, k, sekil=siv, seg=30, hal=20)
        kure('kulic', (0, -0.12, 0.28), (0.22, 0.14, 0.46), IC, k, sekil=siv, seg=26, hal=16)
        w = bos('kanat', g, (s * 0.72, 0.18, 0.12), (0, -s * (38 * cirp), s * 8))    # zar kanat: üç boğum
        n, V, F = 24, [], []
        for i in range(n + 1):
            u = i / n
            ust, alt = 0.18 + 0.62 * S(math.pi * min(1, u * 1.15)) ** 0.8, -0.42 * (1 - u) - 0.55 * abs(S(3 * math.pi * u)) ** 0.6 * (1 - 0.45 * u) + 0.10 * u
            V += [(s * 2.15 * u, 0.10 * S(math.pi * u), ust), (s * 2.15 * u, 0.04, min(ust - 0.02, alt))]
        for i in range(n):
            F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        z = nesne('zar', V, F, malzeme('zar', '#8f5be0', 0.7, r2='#c79bff', aralik=(-0.8, 0.8)), w)
        z.modifiers.new('k', 'SOLIDIFY').thickness = 0.10
        boru('kemik', [(0, 0.02, 0.16), (s * 0.8, 0.05, 0.78), (s * 1.55, 0.05, 0.66), (s * 2.15, 0.02, 0.14)], (0.11, 0.10, 0.08, 0.05), K2, w, n=20, seg=12)
        kure('ayak', (s * 0.30, -0.12, -0.98), (0.17, 0.20, 0.14), K2, g, seg=16, hal=10)
        goz(s * 0.38, -0.74, 0.16, 0.31, g, mutlu)
    agiz(0, -0.93, -0.22, 0.24, g, mutlu, dis=2)
    allik(0.66, -0.66, -0.12, g, 0.16)


def bacaklar(g, faz, mutlu, X, Y, M, r=0.30, boy=0.34, adim=0.42):
    """Dört kısa bacak, çapraz adım; g'nin altında, yere göre."""
    for k, (x, y) in enumerate(((-X, -Y), (X, -Y), (X, Y), (-X, Y))):
        f = faz + (0 if k % 2 == 0 else math.pi)
        kal = 0 if mutlu else max(0, S(f)) * 0.34
        kure('ayak', (x, y - (0 if mutlu else adim * COS(f)), boy * 0.8 + kal), (r, r * 1.25, boy), M, g, seg=24, hal=16)


def fare(g, faz, mutlu):
    M, M2, IC = malzeme('fare', '#7f8fb8', 0.75, r2='#b4c2e2', aralik=(0.2, 3.0), sss=0.1), malzeme('fare2', '#ffb3c4', 0.6, sss=0.15), malzeme('faregob', '#f3f6ff', 0.8)
    sek = 0.16 * abs(S(faz)) if not mutlu else 0.2
    bacaklar(g, faz, mutlu, 0.62, 0.62, M2, 0.27, 0.26, 0.5)
    b = bos('b', g, (0, 0, sek), (4 * S(2 * faz), 0, 0))
    kure('govde', (0, 0.42, 1.22), (1.02, 1.28, 0.98), M, b, seg=60, hal=40)
    kure('gobek', (0, 0.05, 1.02), (0.80, 1.05, 0.80), IC, b, seg=40, hal=26)
    kuy = 0.5 * S(faz)
    boru('kuyruk', [(0, 1.55, 1.0), (0.2 + kuy * 0.5, 2.15, 0.95), (0.1 - kuy * 0.4, 2.75, 1.45), (0.4 + kuy, 2.95, 2.15)], (0.13, 0.11, 0.09, 0.05), M2, b, n=26, seg=12)
    kf = bos('kafa', b, (0, -0.72, 1.85), (0, 0, 0))
    kure('kafa', (0, 0, 0), (1.02, 0.98, 0.94), M, kf, seg=60, hal=40)
    kure('burunluk', (0, -0.72, -0.24), (0.50, 0.55, 0.40), IC, kf, seg=36, hal=24)
    kure('burun', (0, -1.24, -0.12), (0.17, 0.14, 0.13), M2, kf, seg=20, hal=14)
    for s in (-1, 1):
        k = bos('kul', kf, (s * 0.80, 0.12, 0.72), (8, s * 24, s * 10))
        kure('kulak', (0, 0, 0.20), (0.66, 0.18, 0.66), M, k, seg=36, hal=24)
        kure('kulic', (0, -0.13, 0.20), (0.48, 0.12, 0.48), M2, k, seg=30, hal=20)
        goz(s * 0.40, -0.80, 0.20, 0.30, kf, mutlu)
        for dz in (-0.06, 0.12):
            boru('biyik', [(s * 0.36, -1.02, -0.20 + dz * 0.5), (s * 0.95, -1.05, -0.20 + dz * 1.8)], (0.025, 0.015), BEYAZ(), kf, n=5, seg=6)
    for s in (-1, 1):
        kure('disd', (s * 0.09, -1.10, -0.54), (0.09, 0.06, 0.15), BEYAZ(), kf, seg=12, hal=8)
    if mutlu:
        agiz(0, -1.02, -0.50, 0.22, kf, True)
    allik(0.72, -0.62, -0.18, kf, 0.17)


def hayalet(g, faz, mutlu):
    """Pof: baloncuk üfleyen küçük bulut hayalet."""
    M = malzeme('hay', '#b9a2f2', 0.45, r2='#ffffff', aralik=(-1.5, 0.8), sss=0.35, isima=0.10)
    g.location.z = 2.25 + 0.16 * S(faz)

    def etek(x, y, z):
        a = math.atan2(y, x)
        if z < 0:
            d = -z
            q = 1 + 0.10 * d * COS(6 * a + 2 * faz)
            r = math.sqrt(max(0.0, 1 - z * z))
            rr = (0.94 + 0.10 * d) * q
            x, y = (x / r * rr, y / r * rr) if r > 0.05 else (x, y)
            z = -0.95 * d - 0.20 * d * COS(6 * a + 2 * faz)
        return (x, y, z)
    n, hal, V, F = 72, 30, [(0, 0, 1)], []
    for i in range(1, hal):
        t = i / (hal - 1)
        zz = 1 - 2 * t if t < 0.5 else -(t - 0.5) * 2
        rr = math.sqrt(max(0, 1 - zz * zz)) if zz > 0 else 1
        for j in range(n):
            a = PI2 * j / n
            V.append(etek(rr * COS(a), rr * S(a), zz) if zz > 0 else ((0.98 + 0.12 * -zz) * (1 + 0.10 * -zz * COS(6 * a + faz)) * COS(a), (0.98 + 0.12 * -zz) * (1 + 0.10 * -zz * COS(6 * a + faz)) * S(a), 1.05 * zz - 0.20 * -zz * COS(6 * a + faz)))
    F += [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)]
    for i in range(hal - 2):
        for j in range(n):
            a, b = 1 + i * n, 1 + (i + 1) * n
            F.append((a + j, b + j, b + (j + 1) % n, a + (j + 1) % n))
    o = nesne('govde', [(x * 1.12, y * 1.0, z * 1.12) for x, y, z in V], F, M, g)
    o.modifiers.new('k', 'SOLIDIFY').thickness = 0.10
    kure('ic', (0, 0.08, -0.35), (0.96, 0.84, 0.72), malzeme('hayic', '#8d74d8', 0.8), g, seg=30, hal=18)
    for s in (-1, 1):
        boru('kol', [(s * 0.98, -0.20, -0.10), (s * 1.34, -0.42, -0.02 + (0.5 if mutlu else 0.12 * S(faz + s))), (s * 1.42, -0.62, 0.20 + (0.75 if mutlu else 0.16 * S(faz + s)))], (0.25, 0.22, 0.17), M, g, n=12, seg=16)
        goz(s * 0.42, -0.86, 0.22, 0.32, g, mutlu)
    if mutlu:
        agiz(0, -1.02, -0.26, 0.26, g, True)
    else:                                                           # üfleyen yuvarlak ağız
        kure('o', (0, -1.00, -0.26), (0.19, 0.12, 0.21), AGIZ(), g, seg=22, hal=14)
    allik(0.74, -0.74, -0.10, g, 0.19)


def kaplumbaga(g, faz, mutlu):
    D, D2, KB, KB2 = malzeme('kap', '#5fae57', 0.7, r2='#a6dc7c', aralik=(0, 4), sss=0.08), malzeme('kapgob', '#f3e6a8', 0.7), malzeme('kabuk', '#7a5a46', 0.75, r2='#c79a6c', aralik=(1.2, 4.6)), malzeme('kabuk2', '#5a4032', 0.8)
    bacaklar(g, faz, mutlu, 1.55, 1.25, D, 0.62, 0.62, 0.5)
    b = bos('b', g, (0, 0, 0.12 * abs(S(faz)) if not mutlu else 0.2), (0, 2.5 * S(faz), 0))
    kure('alt', (0, 0.2, 1.10), (2.12, 2.20, 0.72), D2, b, seg=60, hal=30)
    kure('kabuk', (0, 0.35, 1.30), (2.25, 2.35, 2.35), KB, b, sekil=lambda x, y, z: (x, y, max(z, 0.0)), seg=90, hal=50)
    boru('kenar', [(2.30 * COS(PI2 * i / 30), 0.35 + 2.40 * S(PI2 * i / 30), 1.36) for i in range(31)], [0.27] * 31, KB2, b, n=90, seg=14)
    for (a, e), r in [((0, 90), 0.86)] + [((60 * k + 30, 46), 0.70) for k in range(6)] + [((60 * k, 20), 0.52) for k in range(6)]:   # taş plakalar
        a, e = math.radians(a), math.radians(e)
        p = Vector((2.25 * COS(a) * COS(e), 2.35 * S(a) * COS(e), 2.35 * S(e)))
        nrm = Vector((p.x / 5.06, p.y / 5.52, p.z / 5.52)).normalized()
        t = kure('plaka', p + Vector((0, 0.35, 1.30)), (r, r, 0.26), malzeme('plaka', '#9fd0b0', 0.55, kaplama=0.3), b, sekil=lambda x, y, z: (x * (1 + 0.05 * COS(6 * math.atan2(y, x))), y * (1 + 0.05 * COS(6 * math.atan2(y, x))), min(z, 0.55)), seg=36, hal=20)
        t.rotation_euler = nrm.to_track_quat('Z', 'Y').to_euler()
    kf = bos('kafa', b, (0, -2.35, 1.95), (0, 0, 4 * S(faz)))
    boru('boyun', [(0, 0.9, -0.55), (0, 0.4, -0.15)], (0.72, 0.68), D, kf, n=6, seg=20)
    kure('kafa', (0, 0, 0.1), (1.08, 1.02, 0.98), D, kf, seg=60, hal=40)
    for s in (-1, 1):
        goz(s * 0.44, -0.80, 0.36, 0.33, kf, mutlu)
        kure('delik', (s * 0.12, -1.01, 0.06), (0.05, 0.03, 0.05), SIYAH(), kf, seg=10, hal=8)
    agiz(0, -0.94, -0.26, 0.34, kf, mutlu)
    allik(0.78, -0.66, -0.06, kf, 0.19)


def kirpi(g, faz, mutlu):
    D, KR, KR2 = malzeme('kirdik', '#b5642c', 0.7, r2='#f0a85c', nitelik='t', aralik=(0.2, 1.0)), malzeme('kirpi', '#ffdfb0', 0.75, sss=0.12), malzeme('kirayak', '#c47a48', 0.7)
    bacaklar(g, faz, mutlu, 0.55, 0.50, KR2, 0.25, 0.25, 0.55)
    b = bos('b', g, (0, 0, 0.18 * abs(S(faz)) if not mutlu else 0.2), (5 * S(2 * faz), 0, 0))
    kure('govde', (0, 0.25, 1.15), (0.98, 1.12, 0.92), KR, b, seg=50, hal=34)
    kure('sirt', (0, 0.42, 1.26), (1.06, 1.12, 1.00), malzeme('kirsirt', '#8a4a22', 0.8), b, seg=50, hal=34)
    n = 150
    for i in range(n):                                              # dikenler: yuvarlak uçlu, sırtı örter
        z = 1 - 2 * (i + 0.5) / n
        h, a = math.sqrt(1 - z * z), math.pi * (3 - math.sqrt(5)) * i
        v = Vector((h * COS(a), h * S(a), z))
        if v.y < -0.12 - 0.35 * max(0, v.z) + 0.10 or v.z < -0.42:
            continue
        p = Vector((v.x * 1.02, 0.42 + v.y * 1.08, 1.26 + v.z * 0.96))
        y = (v + Vector((0, 0.35, 0.10))).normalized()
        boru('diken', [p, p + y * 0.32, p + y * 0.66], (0.17, 0.13, 0.035), D, b, n=5, seg=9)
    kure('yuz', (0, -0.62, 1.12), (0.72, 0.66, 0.66), KR, b, seg=44, hal=30)
    kure('burunluk', (0, -1.14, 0.98), (0.30, 0.36, 0.26), KR, b, seg=30, hal=20)
    kure('burun', (0, -1.50, 1.06), (0.16, 0.13, 0.13), SIYAH(), b, seg=18, hal=12)
    for s in (-1, 1):
        kure('kulak', (s * 0.62, -0.42, 1.72), (0.24, 0.12, 0.24), KR2, b, seg=20, hal=14)
        goz(s * 0.32, -1.08, 1.34, 0.23, b, mutlu)
    if mutlu:
        agiz(0, -1.26, 0.76, 0.16, b, True)
    allik(0.52, -1.02, 1.02, b, 0.13)


def jole(g, faz, mutlu):
    M = malzeme('jole', '#2fb868', 0.14, sss=0.5, kaplama=0.9, r2='#a8f58c', aralik=(0, 2.5), isima=0.12)
    ez = 1 + 0.17 * S(faz) if not mutlu else 1.12
    y = 1 / math.sqrt(ez)
    g.scale = (y, y, ez)
    g.location.z = 0.35 * max(0, S(faz)) if not mutlu else 0.25
    kure('jole', (0, 0, 1.10), (1.52, 1.40, 1.32), M, g, sekil=lambda a, b, c: (a * (1 + 0.16 * max(0, -c)), b * (1 + 0.16 * max(0, -c)), max(c, -0.82)), seg=80, hal=50)
    for x, yy, z, r in ((0.72, -0.72, 1.86, 0.17), (-0.86, -0.55, 1.70, 0.11), (0.95, -0.82, 1.12, 0.10)):
        kure('kabarcik', (x, yy - 0.10, z), r, malzeme('kab', '#e9ffd8', 0.1, isima=0.35, kaplama=0.9), g, seg=16, hal=10)
    kure('damla', (0.05, 0.1, 2.42), (0.30, 0.28, 0.42), M, g, sekil=lambda a, b, c: (a * (1 - 0.6 * max(0, c)) + 0.25 * max(0, c), b * (1 - 0.6 * max(0, c)), c), seg=30, hal=20)
    for s in (-1, 1):
        goz(s * 0.50, -1.12, 1.36, 0.36, g, mutlu)
    agiz(0, -1.36, 0.82, 0.30, g, mutlu, acik=not mutlu and S(faz) > 0.4)
    allik(0.92, -1.02, 0.92, g, 0.20)


def mantar(g, faz, mutlu):
    SAP, SAP2 = malzeme('sapm', '#fff0d6', 0.75, sss=0.2), malzeme('ayakm', '#c98a5a', 0.75)
    KAP = malzeme('kapm', '#d9302e', 0.35, kaplama=0.6, r2='#ff6a4d', aralik=(-0.2, 1.4))
    for s in (-1, 1):
        f = faz + (0 if s > 0 else math.pi)
        kure('ayak', (s * 0.48, -0.10 - (0 if mutlu else 0.40 * COS(f)), 0.25 + (0 if mutlu else 0.34 * max(0, S(f)))), (0.38, 0.52, 0.26), SAP2, g, seg=26, hal=16)
    sis = 1 + 0.07 * S(2 * faz) if not mutlu else 1.05                  # yanakları şişip iner: patlamaya hazır
    b = bos('b', g, (0, 0, 0.12 * abs(S(faz)) if not mutlu else 0.25), (0, 6 * S(faz) if not mutlu else 0, 0))
    kure('govde', (0, 0, 1.25), (1.00 * sis, 0.94 * sis, 1.15), SAP, b, seg=54, hal=36)
    kp = bos('kap', b, (0, 0.30, 2.28), (-15, 0, 0))
    kure('kap', (0, 0, 0), (1.70, 1.62, 1.30), KAP, kp, sekil=lambda x, y, z: (x * (1 + 0.05 * (z < 0)), y * (1 + 0.05 * (z < 0)), z if z > 0 else z * 0.26), seg=80, hal=50)
    for a, e, r in ((-90, 40, 0.42), (-28, 34, 0.32), (-150, 30, 0.34), (40, 42, 0.36), (130, 44, 0.36), (0, 88, 0.40), (90, 26, 0.34), (-62, 12, 0.18), (-118, 12, 0.20)):
        a, e = math.radians(a), math.radians(e)
        p = Vector((1.70 * COS(a) * COS(e), 1.62 * S(a) * COS(e), 1.30 * S(e)))
        t = kure('benek', p, (r, r, 0.10), malzeme('benekm', '#fff8ea', 0.6), kp, seg=26, hal=14)
        t.rotation_euler = Vector((p.x / 3.17, p.y / 2.96, p.z / 1.85)).to_track_quat('Z', 'Y').to_euler()
    for s in (-1, 1):
        goz(s * 0.36, -0.84, 1.42, 0.29, b, mutlu)
        kure('yanak', (s * 0.60, -0.72, 0.98), (0.28 * sis, 0.22 * sis, 0.24 * sis), malzeme('yanakm', '#ffb0a0', 0.7, sss=0.2), b, seg=22, hal=14)
        u = 0.75 if mutlu else 0.10 * S(faz + s)
        boru('kol', [(s * 0.90, -0.10, 1.20), (s * 1.26, -0.30, 1.12 + u * 0.5), (s * 1.38, -0.45, 1.22 + u)], (0.21, 0.19, 0.20), SAP, b, n=10, seg=14)
    agiz(0, -0.93, 0.98, 0.17, b, mutlu)


def cicek_peri(g, faz, mutlu):
    """Şifacı çiçek: arkadaşlarına kalpli asasıyla iyilik yollar."""
    YP, YP2, TAC, YUZ = malzeme('cicyap', '#3fae4e', 0.65, r2='#8fe06a', aralik=(0, 1.8)), malzeme('cicyap2', '#2f8f45', 0.7), malzeme('tacy', '#f0559a', 0.6, r2='#ffb3d6', nitelik='t', aralik=(0.1, 1), sss=0.2), malzeme('cicyuz', '#ffd65a', 0.6, r2='#fff0a8', aralik=(-0.8, 0.9), sss=0.1)
    for s in (-1, 1):
        f = faz + (0 if s > 0 else math.pi)
        kure('ayak', (s * 0.36, -0.10 - (0 if mutlu else 0.32 * COS(f)), 0.22 + (0 if mutlu else 0.28 * max(0, S(f)))), (0.30, 0.42, 0.22), YP2, g, seg=22, hal=14)
    b = bos('b', g, (0, 0, 0.12 * abs(S(faz)) if not mutlu else 0.25), (0, 5 * S(faz) if not mutlu else 0, 0))
    kure('govde', (0, 0, 0.95), (0.66, 0.60, 0.80), YP, b, seg=40, hal=26)
    for k in range(6):                                              # yaprak etek
        a = PI2 * k / 6 + 0.26
        boru('etek', [(0.30 * COS(a), 0.28 * S(a), 1.02), (0.78 * COS(a), 0.74 * S(a), 0.72), (1.02 * COS(a), 0.98 * S(a), 0.34)], (0.22, 0.30, 0.04), YP2, b, n=14, seg=14, yassi=0.9)
    kf = bos('kafa', b, (0, -0.10, 2.15), (0, 0, 5 * S(faz)))
    for k in range(10):
        a = PI2 * k / 10 + 0.05 * S(faz)
        d = Vector((COS(a), 0, S(a)))
        boru('tac', [d * 0.55 + Vector((0, 0.18, 0)), d * 1.05 + Vector((0, 0.10, 0)), d * 1.52 + Vector((0, -0.04, 0))], (0.26, 0.38, 0.22), TAC, kf, n=14, seg=16, yassi=1.0)
    kure('yuz', (0, -0.10, 0), (0.92, 0.62, 0.92), YUZ, kf, seg=54, hal=34)
    for s in (-1, 1):
        goz(s * 0.34, -0.62, 0.14, 0.25, kf, mutlu)
        u = 0.7 if mutlu else 0.12 * S(faz + s)
        boru('kol', [(s * 0.52, -0.05, 1.22), (s * 0.95, -0.32, 1.12 + u * 0.4), (s * 1.18, -0.55, 1.30 + u)], (0.16, 0.14, 0.17), YP, b, n=10, seg=12)
    agiz(0, -0.70, -0.28, 0.22, kf, mutlu)
    allik(0.60, -0.56, -0.14, kf, 0.15)
    u = 0.7 if mutlu else 0.12 * S(faz + 1)
    boru('asa', [(1.18, -0.62, 0.55 + u), (1.20, -0.66, 2.05 + u)], (0.08, 0.07), malzeme('asa', '#fff6e0', 0.4, kaplama=0.5), b, n=5, seg=10)
    kalp_kur(b, (1.20, -0.66, 2.42 + u), 0.46, '#ff4d74')


def kalp_kur(eb, yer, o, r):
    n, kat, V = 48, 12, []
    for k in range(kat + 1):
        a = -math.pi / 2 + math.pi * k / kat
        q = COS(a) ** 0.55 if 0 < k < kat else 0.0
        for i in range(n):
            t = PI2 * i / n
            V.append((16 * S(t) ** 3 / 17 * q * o, 0.5 * S(a) * o, (13 * COS(t) - 5 * COS(2 * t) - 2 * COS(3 * t) - COS(4 * t)) / 17 * q * o))
    F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(kat) for i in range(n)]
    d = nesne('kalp', V, F, malzeme('kalp' + r, r, 0.2, kaplama=0.9, isima=0.15), eb)
    d.location = yer
    return d


# ---------------------------------------------------------------- büyük patronlar
def tac_kur(eb, yer, r, rot=(0, 0, 0)):
    d = bos('tac', eb, yer, rot)
    n, v, fa = 60, [], []
    for rr, zz in ((r * 0.90, 0), (r * 1.04, 1), (r * 0.95, 1), (r * 0.80, 0)):
        for i in range(n):
            a = PI2 * i / n
            v.append((rr * COS(a), rr * S(a), zz * r * (0.55 + 0.50 * abs(COS(2.5 * a)) ** 1.5)))
    for j in range(4):
        for i in range(n):
            fa.append((j * n + i, j * n + (i + 1) % n, ((j + 1) % 4) * n + (i + 1) % n, ((j + 1) % 4) * n + i))
    nesne('tacg', v, fa, ALTIN(), d)
    for i in range(5):
        a = math.radians(-90 + 72 * i)
        kure('tas', (r * COS(a), r * S(a), r * 0.30), r * 0.16, malzeme('yakut', '#ef4a6a', 0.15, kaplama=0.9), d, seg=16, hal=10)


def b_yilan(g, faz, mutlu):
    M, KR, D2 = malzeme('yil', '#2fa35a', 0.4, kaplama=0.5, r2='#8ee06a', aralik=(0, 9), sss=0.08), malzeme('yilk', '#fff3b8', 0.6), malzeme('yil2', '#1d7a4a', 0.45, kaplama=0.4)
    sal = S(faz)
    for k, (r, z, q) in enumerate(((3.05, 1.05, 1.05), (2.35, 2.55, 1.0))):    # iki halka kıvrım
        P = [(r * COS(PI2 * i / 28 + k), r * 0.92 * S(PI2 * i / 28 + k), z + 0.10 * S(faz + PI2 * i / 28 * 2 + k)) for i in range(29)]
        boru('halka', P, [q] * 29, M, g, n=110, seg=30)
        for i in range(9):
            a = PI2 * i / 9 + 0.35 * k
            kure('benek', ((r + q * 0.62) * COS(a), (r * 0.92 + q * 0.62) * S(a), z + q * 0.72), (0.42, 0.42, 0.18), D2, g, rot=(0, 34 * COS(a), 0), seg=20, hal=12)
    boru('kuyruk', [(2.9, 0.9, 0.9), (3.9, 0.3, 0.75), (4.6, -0.5, 1.1), (4.75 + 0.15 * sal, -0.9, 1.9 + 0.2 * sal)], (0.95, 0.70, 0.42, 0.10), M, g, n=26, seg=22)
    boru('boyun', [(-1.0, 1.4, 2.8), (-0.5 + 0.3 * sal, 0.9, 4.4), (0.2 * sal, 0.1, 5.6), (0.25 * sal, -0.5, 6.4)], (1.05, 1.10, 1.05, 1.0), M, g, n=36, seg=30)
    kf = bos('kafa', g, (0.25 * sal, -0.95, 6.75), (4, 0, 5 * sal))
    kure('kafa', (0, 0, 0.1), (1.95, 1.85, 1.52), M, kf, sekil=lambda x, y, z: (x * (1 - 0.10 * y), y, z), seg=80, hal=50)
    kure('cene', (0, -0.62, -0.50), (1.52, 1.42, 0.92), KR, kf, seg=60, hal=36)
    for s in (-1, 1):
        goz(s * 0.86, -1.28, 0.78, 0.58, kf, mutlu)
        kure('burund', (s * 0.24, -1.84, 0.22), (0.09, 0.05, 0.07), SIYAH(), kf, seg=12, hal=8)
    agiz(0, -1.92, -0.42, 0.66, kf, mutlu, acik=True, dis=2)
    if not mutlu:
        boru('dilc', [(0, -2.0, -0.62), (0.05, -2.35, -0.82), (0.05 + 0.2 * sal, -2.7, -0.70)], (0.13, 0.11, 0.05), DIL(), kf, n=12, seg=10, yassi=1.4)
    allik(1.36, -1.10, -0.02, kf, 0.32)
    tac_kur(kf, (0, 0.10, 1.42), 0.86, (-8, 0, 0))


def b_golem(g, faz, mutlu):
    BZ = malzeme('gbuz', '#4aa8ea', 0.18, sss=0.15, kaplama=0.9, r2='#c2f0ff', aralik=(-2.0, 2.2), isima=0.10)
    KAR = malzeme('kar', '#ffffff', 0.6, sss=0.25)
    KRS = malzeme('gkris', '#7ef0ff', 0.12, isima=0.45, kaplama=0.8)
    for s in (-1, 1):
        f = faz + (0 if s > 0 else math.pi)
        kutu('ayak', (s * 1.45, -0.3 - (0 if mutlu else 0.5 * COS(f)), 0.80 + (0 if mutlu else 0.45 * max(0, S(f)))), (1.75, 2.1, 1.6), BZ, g, pah=0.45)
    b = bos('b', g, (0, 0, 0.12 * abs(S(faz))), (0, 3 * S(faz) if not mutlu else 0, 0))
    kutu('govde', (0, 0, 3.55), (5.4, 3.7, 4.1), BZ, b, pah=0.95)
    kure('karin', (0, -1.40, 3.30), (1.75, 0.72, 1.45), malzeme('gkarin', '#e4f9ff', 0.4, kaplama=0.5), b, seg=48, hal=30)
    kalp_kur(b, (0, -2.16, 3.45), 0.62, '#59e3ff')
    kaynastir('karomuz', [(x, 0.05 * x, 5.55 + 0.10 * S(x * 2), 1.15, 1.75, 0.55) for x in (-2.1, -1.0, 0, 1.0, 2.1)], KAR, eb=b, aralik=0.12, yumusat=4)
    kf = bos('kafa', b, (0, -0.55, 6.75), (0, 0, 4 * S(faz)))
    kutu('kafa', (0, 0, 0), (3.5, 2.9, 2.7), BZ, kf, pah=0.80)
    kaynastir('karsac', [(-1.0, 0, 1.30, 0.95, 1.25, 0.50), (0, -0.1, 1.42, 1.15, 1.30, 0.62), (1.0, 0, 1.30, 0.95, 1.25, 0.50)], KAR, eb=kf, aralik=0.10, yumusat=4)
    for x, bo, e in ((-0.75, 1.3, -16), (0, 1.9, 0), (0.75, 1.3, 16)):
        kristal((x, 0.35, 1.55), 0.36, bo, KRS, kf, rot=(0, e, 20))
    for s in (-1, 1):
        goz(s * 0.78, -1.34, 0.10, 0.50, kf, mutlu)
        u = 1.9 if mutlu else 0.45 * S(faz + (0 if s > 0 else math.pi))
        kutu('ust', (s * 3.35, -0.1, 4.35 + 0.35 * u), (1.6, 1.8, 1.8), BZ, b, pah=0.5, rot=(0, -s * 12, 0))
        kutu('yumruk', (s * 3.85, -0.55 - 0.3 * u * (not mutlu), 2.65 + 1.7 * (u if mutlu else 0.25 * u)), (2.0, 2.1, 2.0), BZ, b, pah=0.6, rot=(0, -s * 6, 0))
        kristal((s * 3.4, 0.25, 5.2 + 0.35 * u), 0.34, 1.2, KRS, b, rot=(0, s * 22, 0))
    agiz(0, -1.46, -0.72, 0.52, kf, mutlu)
    allik(1.20, -1.36, -0.45, kf, 0.28)


def b_ejderha(g, faz, mutlu):
    M, KR, SR = malzeme('ejd', '#e8552b', 0.55, r2='#ffa23f', aralik=(0, 8.5), sss=0.1, kaplama=0.2), malzeme('ejdk', '#ffe9b0', 0.6), malzeme('ejds', '#ffcf3a', 0.4, kaplama=0.5)
    ZR = malzeme('ejz', '#b8324e', 0.6, r2='#ff7a5c', aralik=(-1.5, 2.0))
    for s in (-1, 1):
        f = faz + (0 if s > 0 else math.pi)
        kure('ayak', (s * 1.35, -0.55 - (0 if mutlu else 0.5 * COS(f)), 0.62 + (0 if mutlu else 0.45 * max(0, S(f)))), (0.95, 1.30, 0.66), M, g, seg=36, hal=22)
        for k in (-1, 0, 1):
            kure('tirnak', (s * 1.35 + 0.42 * k, -1.72 - (0 if mutlu else 0.5 * COS(f)), 0.42 + (0 if mutlu else 0.45 * max(0, S(f)))), (0.17, 0.24, 0.17), KR, g, seg=14, hal=10)
    b = bos('b', g, (0, 0, 0.16 * abs(S(faz)) if not mutlu else 0.3), (0, 3.5 * S(faz) if not mutlu else 0, 0))
    kure('govde', (0, 0, 2.85), (2.45, 2.25, 2.55), M, b, sekil=lambda x, y, z: (x * (1 - 0.14 * z), y * (1 - 0.14 * z), z), seg=80, hal=50)
    kure('karin', (0, -0.86, 2.62), (1.78, 1.62, 2.02), KR, b, sekil=lambda x, y, z: (x * (1 + 0.012 * COS(22 * z)), y * (1 + 0.012 * COS(22 * z)), z), seg=70, hal=60)
    boru('kuyruk', [(-0.4, 1.6, 1.6), (-1.9, 2.3, 1.0), (-3.5, 1.7, 0.75), (-4.5, 0.6 + 0.3 * S(faz), 1.2)], (1.15, 0.92, 0.60, 0.20), M, b, n=30, seg=24)
    kristal((-4.45, 0.55 + 0.3 * S(faz), 1.1), 0.55, 1.0, SR, b, rot=(0, -30, 0), kenar=4)
    kf = bos('kafa', b, (0, -0.55, 5.95), (0, 0, 4 * S(faz)))
    kure('kafa', (0, 0, 0), (2.05, 1.85, 1.72), M, kf, seg=80, hal=50)
    kure('burunluk', (0, -1.35, -0.46), (1.30, 1.05, 0.86), KR, kf, seg=54, hal=34)
    for s in (-1, 1):
        goz(s * 0.86, -1.38, 0.52, 0.56, kf, mutlu)
        kure('burund', (s * 0.40, -2.28, -0.12), (0.14, 0.08, 0.11), SIYAH(), kf, seg=14, hal=10)
        boru('boynuz', [(s * 1.05, 0.1, 1.20), (s * 1.45, 0.25, 1.95), (s * 1.30, 0.30, 2.65)], (0.42, 0.30, 0.08), SR, kf, n=16, seg=18)
        boru('kulak', [(s * 1.75, 0.1, 0.35), (s * 2.35, 0.1, 0.62), (s * 2.85, 0.05, 0.55)], (0.40, 0.42, 0.06), M, kf, n=12, seg=16, yassi=0.5)
        u = 1.2 if mutlu else 0.18 * S(faz + s)
        boru('kol', [(s * 1.95, -0.5, 3.55), (s * 2.60, -1.15, 3.20 + 0.5 * u), (s * 2.55, -1.75, 3.45 + u)], (0.52, 0.45, 0.50), M, b, n=14, seg=18)
        w = bos('kanat', b, (s * 1.45, 1.45, 4.20), (0, -s * (12 + 20 * S(faz if not mutlu else 1.4)), s * 16))
        n, V, F = 24, [], []
        for i in range(n + 1):
            q = i / n
            V += [(s * 4.0 * q, 0.1 * S(math.pi * q), 0.5 + 2.1 * S(math.pi * min(1, 0.12 + q * 0.80))), (s * 4.0 * q, 0, -0.7 * (1 - q) - 0.75 * abs(S(3 * math.pi * q)) ** 0.6 + 1.1 * q)]
        for i in range(n):
            F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        nesne('zar', V, F, ZR, w).modifiers.new('k', 'SOLIDIFY').thickness = 0.16
        boru('kemik', [(0, 0, 0.6), (s * 1.3, 0.05, 2.35), (s * 2.8, 0.05, 2.45), (s * 4.0, 0, 1.45)], (0.26, 0.24, 0.18, 0.08), M, w, n=24, seg=14)
    for k in range(3):
        kristal((0, 0.05 + 0.62 * k, 1.60 - 0.16 * k), 0.34 - 0.03 * k, 0.75, SR, kf, rot=(-14 - 16 * k, 0, 0), kenar=4)
    agiz(0, -2.22, -0.72, 0.56, kf, mutlu, acik=True, dis=2)
    allik(1.50, -1.18, -0.10, kf, 0.32)


def b_baykus(g, faz, mutlu):
    TY, KR, CUB, CUB2 = malzeme('bay', '#7d5fc4', 0.8, r2='#b79af0', aralik=(0, 7), sss=0.06), malzeme('bayk', '#fff0da', 0.8), malzeme('cub', '#3f2f8f', 0.75, r2='#6a50c8', aralik=(0, 6)), malzeme('cub2', '#ffc93a', 0.35, kaplama=0.6, isima=0.12)
    TUR = malzeme('gaga', '#ff9d2e', 0.4, kaplama=0.5)
    for s in (-1, 1):
        f = faz + (0 if s > 0 else math.pi)
        for k in (-1, 0, 1):
            kure('pence', (s * 0.95 + 0.34 * k, -1.35 - (0 if mutlu else 0.35 * COS(f)), 0.28 + (0 if mutlu else 0.32 * max(0, S(f)))), (0.24, 0.62, 0.24), TUR, g, seg=16, hal=10)
    b = bos('b', g, (0, 0, 0.14 * abs(S(faz)) if not mutlu else 0.3), (0, 3 * S(faz) if not mutlu else 0, 0))
    kure('cubbe', (0, 0.05, 2.75), (2.65, 2.40, 2.75), CUB, b, sekil=lambda x, y, z: (x * (1 - 0.22 * z) * (1 + 0.035 * max(0, -z) * COS(10 * math.atan2(y, x))), y * (1 - 0.22 * z), max(z, -0.92)), seg=100, hal=50)
    kure('gogus', (0, -0.95, 3.10), (1.50, 1.45, 1.75), KR, b, seg=50, hal=34)
    for z in (2.2, 2.9, 3.6):
        for x in ((-0.75, 0, 0.75) if z != 2.9 else (-0.4, 0.4)):
            y = -0.95 - 1.45 * math.sqrt(max(0, 1 - (x / 1.5) ** 2 - ((z - 3.1) / 1.75) ** 2))
            boru('tuyl', [(x - 0.17, y + 0.02, z + 0.10), (x, y - 0.04, z - 0.08), (x + 0.17, y + 0.02, z + 0.10)], (0.05, 0.06, 0.05), malzeme('tuyr', '#c9a7e8', 0.7), b, n=8, seg=8)
    boru('yaka', [(1.62 * COS(PI2 * i / 24), 1.50 * S(PI2 * i / 24) - 0.05, 4.72 + 0.10 * S(PI2 * i / 24)) for i in range(25)], [0.36] * 25, CUB2, b, n=70, seg=14)
    kf = bos('kafa', b, (0, -0.25, 6.0), (0, 0, 6 * S(faz)))
    kure('kafa', (0, 0, 0), (2.12, 1.90, 1.72), TY, kf, seg=80, hal=50)
    for s in (-1, 1):
        kure('yuzd', (s * 0.86, -1.18, 0.02), (1.08, 0.86, 1.12), KR, kf, seg=48, hal=30)
        goz(s * 0.80, -1.82, 0.12, 0.62, kf, mutlu)
        boru('kast', [(s * 0.35, -1.75, 1.00), (s * 1.10, -1.40, 1.42), (s * 2.05, -0.75, 1.95)], (0.20, 0.30, 0.05), TY, kf, n=14, seg=14)
        u = 1.5 if mutlu else 0.25 * S(faz + s)
        boru('kanat', [(s * 1.75, -0.2, 4.15), (s * 2.70, -0.75, 3.55 + 0.4 * u), (s * 3.05, -1.35, 3.55 + u)], (0.75, 0.80, 0.42), CUB, b, n=18, seg=20, yassi=0.8)
        boru('kol2', [(s * 2.98, -1.22, 3.50 + 0.9 * u), (s * 3.08, -1.45, 3.62 + u)], (0.52, 0.50), CUB2, b, n=4, seg=16)
        kure('uc', (s * 3.10, -1.68, 3.72 + u), (0.36, 0.34, 0.36), TY, b, seg=20, hal=14)
    kure('gaga', (0, -2.05, -0.30), (0.34, 0.42, 0.46), TUR, kf, sekil=lambda x, y, z: (x * (1 + 0.45 * z), y, z), seg=26, hal=18)
    allik(1.55, -1.35, -0.62, kf, 0.28)
    h = bos('sapka', kf, (0, 0.10, 1.30), (-6, 0, 0))                        # yıldızlı sivri şapka
    boru('sivri', [(0, 0, 0), (0, 0.1, 1.2), (0.25, 0.25, 2.3), (0.95 + 0.1 * S(faz), 0.35, 3.0)], (1.55, 1.05, 0.58, 0.14), CUB, h, n=40, seg=40)
    nesne_halka(h, 2.45, 0.22, CUB)
    boru('kusak', [(1.50 * COS(PI2 * i / 24), 1.50 * S(PI2 * i / 24), 0.34) for i in range(25)], [0.22] * 25, CUB2, h, n=70, seg=10)
    for x, z, o in ((-0.45, 1.05, 0.34), (0.42, 1.55, 0.26), (0.05, 2.15, 0.20)):
        rr = 1.60 - 0.40 * z
        yildiz_kur(h, (x, -math.sqrt(max(0.05, rr * rr - x * x)) - 0.06 + 0.1 * z, z), o, CUB2, (-22, 0, math.degrees(math.atan2(x, rr))))
    u = 1.5 if mutlu else 0.25 * S(faz + 1)
    boru('asa', [(3.12, -1.95, 0.7 + u), (3.16, -2.0, 6.0 + u)], (0.15, 0.13), malzeme('asab', '#a8602a', 0.5, r2='#e2a052', aralik=(0, 6)), b, n=6, seg=12)
    kure('kure', (3.17, -2.0, 6.55 + u), 0.62, malzeme('buyu', '#8ff0ff', 0.1, isima=0.55, kaplama=0.9, r2='#ffffff', aralik=(-0.6, 0.6)), b, seg=36, hal=24)
    for k in range(3):
        a = PI2 * k / 3 + faz
        yildiz_kur(b, (3.17 + 1.0 * COS(a), -2.0 - 0.25, 6.55 + u + 1.0 * S(a)), 0.20, CUB2)


def nesne_halka(eb, r, kalin, mal):
    kure('siperlik', (0, 0, 0.10), (r, r * 0.95, kalin), mal, eb, sekil=lambda x, y, z: (x, y, z + 0.5 * COS(3 * math.atan2(y, x)) * (x * x + y * y)), seg=80, hal=20)


def yildiz_kur(eb, yer, r, mal, rot=(0, 0, 0)):
    P = []
    for k in range(10):
        a, q = math.pi / 2 + PI2 * k / 10, r if k % 2 == 0 else r * 0.48
        P.append((q * COS(a), q * S(a)))
    d = bos('yil', eb, yer, rot)
    levha('yildiz', P, 0.14, mal, d, pah=0.04)


# ad: (işlev, taban yarıçap [oyun pikseli], ölçek, kare genişliği, yüksekliği, dayanak y, arka yön var mı)
YARATIK = {
    'yarasa': (yarasa, 1.0, 60, 52, 44, True), 'fare': (fare, 1.02, 62, 58, 46, True), 'hayalet': (hayalet, 1.05, 52, 60, 50, True),
    'kaplumbaga': (kaplumbaga, 1.0, 84, 82, 64, True), 'kirpi': (kirpi, 1.06, 48, 50, 38, True), 'jole': (jole, 1.0, 52, 54, 44, True),
    'mantar': (mantar, 1.0, 52, 58, 48, True), 'cicek': (cicek_peri, 1.0, 58, 60, 50, True),
    'yilan': (b_yilan, 1.0, 122, 128, 98, False), 'golem': (b_golem, 1.0, 118, 128, 104, False), 'ejderha': (b_ejderha, 1.0, 136, 126, 98, False), 'baykus': (b_baykus, 1.0, 112, 136, 112, False),
}


def yaratik(ad, yon, i):
    kur, o, gen, yuk, ay, _ = YARATIK[ad]
    tam = f'{ad}_mutlu' if yon == 'mutlu' else f'{ad}_{yon}_{i}'

    def f():
        mutlu = yon == 'mutlu'
        kok = bos('kok', C.KOK, (0, 0, 0), (0, 0, 14 if mutlu else (24 if not YARATIK[ad][5] else YON[yon])))
        kok.scale = (o, o, o)
        g = bos('g', kok)
        kur(g, PI2 * i / 6, mutlu)
        cekim(tam, gen, yuk + (8 if mutlu else 0), gen / 2, ay + (8 if mutlu else 0), 3, EG)
    return tam, f



# ---------------------------------------------------------------- dört bölge
BOLGE = ('yosun', 'buz', 'lav', 'golge')
TZ = 48.0                                                           # zemin ve sur döşemesi: 480 px, dikişsiz tekrar eder
DUVAR = [(50, 34), (72, 44), (62, 62), (100, 42), (106, 72)]        # oyundaki engel ölçüleri (js: ENGEL_BOY)
HAVUZ = [(116, 66), (140, 78), (158, 92), (186, 84), (176, 108)]
ZEMIN = {'yosun': (('#7fae83', '#8bbb8c', '#74a37b', '#86b392'), '#3d7f45'), 'buz': (('#a5cbe6', '#b5d8ee', '#97c0de', '#add0ec'), '#eef9ff'),
         'lav': (('#9a6557', '#8c5b50', '#a87062', '#93605a'), '#4a1f1c'), 'golge': (('#7f6bc2', '#7360b4', '#8c78cf', '#7a66bd'), '#3a2a6c')}


def zemin(b):
    def f():
        rnd = random.Random({'yosun': 3, 'buz': 8, 'lav': 12, 'golge': 21}[b])
        RENK, ARA = ZEMIN[b]
        M_ = [malzeme(f'dose{b}{i}', r, 0.85 if b != 'buz' else 0.35, kaplama=0.0 if b != 'buz' else 0.5) for i, r in enumerate(RENK)]
        nesne('dip', [(-60, -60, -0.62), (60, -60, -0.62), (60, 60, -0.62), (-60, 60, -0.62)], [(0, 1, 2, 3)], malzeme('dip' + b, ARA, 0.9), C.KOK)
        satir = 8
        hh = TZ / satir
        bir, tasl = [], []
        for r in range(satir):
            n = 7 if r % 2 else 8
            ge = [rnd.uniform(0.72, 1.35) for _ in range(n)]
            t = sum(ge)
            x = -TZ / 2 + rnd.uniform(0, 4)
            for k in range(n):
                g = ge[k] / t * TZ
                tasl.append((x + g / 2, -TZ / 2 + hh * (r + 0.5), g, hh, M_[(k * 3 + r * 2 + rnd.randrange(2)) % 4], rnd.uniform(-0.10, 0.10), rnd.uniform(-1.3, 1.3), rnd.uniform(-1.3, 1.3), rnd.random()))
                bir.append((x, -TZ / 2 + hh * r))
                x += g
        KO = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        for x, y, g, h, m, z, rx, ry, q in tasl:
            for i, j in KO:
                X, Y = x + i * TZ, y + j * TZ
                if abs(X) > TZ / 2 + 9 or abs(Y) > TZ / 2 + 7:
                    continue
                kutu('dose', (X, Y, -0.5 + z), (g - 0.42, h - 0.42, 1.0), m, C.KOK, pah=0.34, rot=(rx, ry, 0))
                if b == 'golge' and q > 0.86:                       # altın yıldızlı döşeme
                    d_ = bos('yd', C.KOK, (X, Y, 0.02 + z), (90 + rx, ry, 0))
                    yildiz_kur(d_, (0, 0, 0), 1.25, ALTIN())
                if b == 'buz' and q > 0.80:                         # donmuş çatlak
                    for k in range(3):
                        a = q * 40 + k * 2.2
                        boru('cat', [(X, Y, 0.0 + z), (X + 0.7 * COS(a), Y + 0.7 * S(a), 0.0 + z), (X + 1.5 * COS(a + 0.4), Y + 1.5 * S(a + 0.4), 0.0 + z)], (0.05, 0.045, 0.01), malzeme('catb', '#f4fcff', 0.4), C.KOK, n=8, seg=6)
        def serp(n, kur, pay=3):
            for k in range(n):
                x, y = bir[rnd.randrange(len(bir))]
                x, y = x + rnd.uniform(-0.5, 0.5), y + rnd.uniform(-0.3, 0.3)
                toh = rnd.randrange(9999)
                x, y = (x + TZ / 2) % TZ - TZ / 2, (y + TZ / 2) % TZ - TZ / 2
                for i, j in KO:
                    X, Y = x + i * TZ, y + j * TZ
                    if abs(X) < TZ / 2 + pay and abs(Y) < TZ / 2 + pay:
                        kur(X, Y, random.Random(toh))
        if b == 'yosun':
            YS = malzeme('yosunz', '#4f9e3f', 0.9, r2='#8fd05a', aralik=(-0.4, 0.4), sss=0.08)
            def yosunluk(X, Y, q):
                o = kaynastir('ysn', [(q.uniform(-1.3, 1.3), q.uniform(-0.6, 0.6), 0.0, q.uniform(0.35, 0.85), q.uniform(0.35, 0.75), 0.22) for _ in range(7)], YS, aralik=0.14, yumusat=4)
                o.location = (X, Y, -0.10)
            serp(20, yosunluk)
            serp(7, lambda X, Y, q: [kure('cz', (X + 0.26 * COS(k * 1.257), Y + 0.26 * S(k * 1.257), 0.22), (0.20, 0.20, 0.08), malzeme('czb', '#fff6fb', 0.6), C.KOK, seg=14, hal=8) for k in range(5)] + [kure('czo', (X, Y, 0.28), 0.13, malzeme('czs', '#ffd23e', 0.5), C.KOK, seg=12, hal=8)])
        elif b == 'buz':
            KR_ = malzeme('karz', '#ffffff', 0.7, sss=0.2)
            def karlik(X, Y, q):
                o = kaynastir('kr', [(q.uniform(-1.8, 1.8), q.uniform(-0.8, 0.8), 0.0, q.uniform(0.5, 1.2), q.uniform(0.45, 0.95), 0.24) for _ in range(7)], KR_, aralik=0.15, yumusat=5)
                o.location = (X, Y, -0.10)
            serp(15, karlik, 4)
        elif b == 'lav':
            KZ = malzeme('korz', '#ff7a1e', 0.5, r2='#ffcf4a', aralik=(-3, 3), isima=0.9)
            def kor(X, Y, q):                                       # derzlerden sızan kor
                n = 28
                nesne('kor', [(X, Y, -0.55)] + [(X + (2.6 + 0.7 * S(3 * PI2 * k / n + q.random())) * COS(PI2 * k / n), Y + 1.9 * S(PI2 * k / n), -0.55) for k in range(n)], [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)], KZ, C.KOK)
            serp(13, kor, 4)
            serp(9, lambda X, Y, q: tas((X, Y, 0.02), (q.uniform(0.3, 0.6), q.uniform(0.3, 0.5), 0.26), malzeme('cakil', '#5e3b3a', 0.9), q.randrange(99)))
        cekim('zemin_' + b, 480, 480, 240, 240, 2, 90)
    return 'zemin_' + b, f


def ortu(W, D, z, kalin, mal, rnd, yer=(0, 0), dal=0.22, r=1.1, eb=None):
    """Kenarı dalgalı, üstü düz yumuşak örtü (kar, yosun)."""
    P0 = yuvarlak(-W / 2, W / 2, -D / 2, D / 2, min(r, W * 0.45, D * 0.45), 8)
    P, f1, f2 = [], rnd.uniform(0, 6), rnd.uniform(0, 6)
    yol = 0.0
    for k in range(len(P0)):
        a, b = Vector(P0[k]), Vector(P0[(k + 1) % len(P0)])
        m = max(1, round((b - a).length / 0.30))
        for t in range(m):
            p = a.lerp(b, t / m)
            yol += (b - a).length / m
            q = dal * (0.6 * S(yol * 2.3 + f1) + 0.4 * S(yol * 1.1 + f2))
            u = p.normalized()
            P.append((p.x + u.x * q, p.y + u.y * q))
    d_ = bos('ortu', eb or C.KOK, (yer[0], yer[1], z), (90, 0, 0))
    levha('ortuk', P, kalin, mal, d_, pah=kalin * 0.42)
    return d_


def tasoren(b, G, D, H, rnd, kabarik=False):
    """Bir duvar kütlesi: G × D taban, H yükseklik; bölgenin taşıyla örülür. Taban ortası (0, 0, 0)."""
    if b == 'lav':                                                  # bazalt sütunlar
        r = 0.95
        T1, T2 = malzeme('bazalt', '#7d5563', 0.75, r2='#bd8b98', aralik=(0, 5.5)), malzeme('bazalt2', '#694654', 0.75, r2='#a07383', aralik=(0, 5.5))
        nx, ny = max(2, round(G / (r * 1.62))), max(2, round(D / (r * 1.5)))
        for j in range(ny):
            for i in range(nx):
                x, y = -G / 2 + G * (i + 0.5 + (0.22 if j % 2 else -0.22) * (0 < i < nx - 1)) / nx, -D / 2 + D * (j + 0.5) / ny
                h = H * rnd.uniform(0.62, 1.12)
                kr = min(G / nx * 0.60, 1.12)
                P = [(kr * COS(PI2 * k / 6 + 0.2), kr * S(PI2 * k / 6 + 0.2)) for k in range(6)]
                d_ = bos('st', C.KOK, (x, y, h / 2), (90, 0, 0))
                levha('sutun', P, h, (T1, T2)[(i + j) % 2], d_, pah=0.14)
        KZ = malzeme('korz2', '#ff8a1e', 0.5, isima=1.0)
        kutu('korlu', (0, 0, H * 0.22), (G * 0.86, D * 0.86, H * 0.44), KZ, C.KOK, pah=0.2)
        return
    if b == 'buz':
        BZ, BZ2 = malzeme('dbuz', '#3f9be0', 0.16, sss=0.15, kaplama=0.9, r2='#b4ebff', aralik=(-2.2, 2.0), isima=0.08), malzeme('kar', '#ffffff', 0.6, sss=0.25)
        n = max(1, round(G / 3.4))
        for i in range(n):
            g = G / n
            kutu('blok', (-G / 2 + g * (i + 0.5), 0, H * 0.48 + rnd.uniform(-0.12, 0.12)), (g - 0.10, D - 0.05, H * 0.96), BZ, C.KOK, pah=0.45, rot=(0, rnd.uniform(-1.5, 1.5), 0))
            for k in range(2):
                kutu('damar', (-G / 2 + g * (i + rnd.uniform(0.25, 0.75)), -D / 2 - 0.0, H * rnd.uniform(0.30, 0.62)), (0.13, 0.06, H * rnd.uniform(0.20, 0.36)), malzeme('damar', '#e9fbff', 0.3, isima=0.4), C.KOK, pah=0.02, rot=(0, 34, 0))
        ortu(G + 0.35, D + 0.25, H + 0.02, 0.85, BZ2, rnd, dal=0.26)
        ortu(G * 0.62, D * 0.55, H + 0.40, 0.55, BZ2, rnd, yer=(-G * 0.08, D * 0.06), dal=0.2)
        for i in range(round(G / 1.1)):
            x = -G / 2 + 0.5 + (G - 1.0) * rnd.random()
            u = rnd.uniform(0.5, 1.3)
            boru('sark', [(x, -D / 2 - 0.22, H - 0.05), (x, -D / 2 - 0.24, H - 0.05 - u * 0.6), (x, -D / 2 - 0.22, H - 0.05 - u)], (0.17, 0.10, 0.01), malzeme('sark', '#dff7ff', 0.12, kaplama=0.8, isima=0.12), C.KOK, n=10, seg=10)
        return
    if b == 'yosun':
        T_ = [malzeme('ytas%d' % i, r, 0.85, r2=r2, aralik=(-1.2, 1.2)) for i, (r, r2) in enumerate((('#7c8a80', '#a9b8a6'), ('#6f7f78', '#9aaa9c'), ('#8a958a', '#b9c4b0')))]
    else:
        T_ = [malzeme('gtas%d' % i, r, 0.5, kaplama=0.3, r2=r2, aralik=(-1.2, 1.2)) for i, (r, r2) in enumerate((('#6a52b8', '#9c86e6'), ('#5d46a8', '#8d76d8'), ('#7660c6', '#aa95f0')))]
    kat = 2 if H < 6 else round(H / 2.1)
    h = H / kat
    for k in range(kat):
        n = max(1, round(G / 2.9)) + (k % 2)
        ge = [1.0 if 0 < i < n - 1 or k % 2 == 0 else 0.55 for i in range(n)]
        t, x = sum(ge), -G / 2
        for i in range(n):
            g = ge[i] / t * G
            kutu('tas', (x + g / 2, 0, h * (k + 0.5)), (g - 0.09, D - rnd.uniform(0, 0.22), h - 0.07), T_[rnd.randrange(3)], C.KOK, pah=0.32 if b == 'yosun' else 0.22, rot=(0, rnd.uniform(-1, 1), rnd.uniform(-1.2, 1.2)))
            x += g
    if b == 'yosun':
        YS = malzeme('yosund', '#4f9e3f', 0.9, r2='#93d65c', aralik=(H - 0.9, H + 0.6), sss=0.08)
        if kabarik:                                                 # üstten görünen duvar: tümsekli yosun, ot öbekleri, çiçek
            YS = malzeme('yosunk', '#4a9a3c', 0.9, r2='#86c950', aralik=(H - 0.6, H + 0.66), sss=0.10)
            T, nx, ny = [], max(3, round(G / 1.05)), max(3, round(D / 1.05))
            for i in range(nx):
                for j in range(ny):
                    if i + 0.6 * (j % 2) > nx * 0.80 and j < ny * 0.62:  # sağ ön köşede taş görünsün
                        continue
                    x, y = (-G / 2 + G * (i + 0.5) / nx) * 0.95 + rnd.uniform(-0.28, 0.28), (-D / 2 + D * (j + 0.5) / ny) * 0.95 + rnd.uniform(-0.28, 0.28)
                    o = rnd.uniform(0.62, 1.05)
                    T.append((x, y, H + rnd.uniform(-0.05, 0.22), o, o * 0.92, rnd.uniform(0.34, 0.52)))
            kaynastir('yosunust', T, YS, aralik=0.10, yumusat=3)
            YP = malzeme('otz2', '#4fae45', 0.7, r2='#c6f07a', aralik=(H, H + 1.3))
            for q in range(max(2, round(G * D / 14))):
                x, y = rnd.uniform(-G * 0.36, G * 0.18), rnd.uniform(-D * 0.30, D * 0.32)
                for k in range(5):
                    a = math.radians(-48 + 24 * k)
                    boru('ot', [(x + 0.1 * (k - 2), y, H + 0.25), (x + 0.1 * (k - 2) + 0.28 * S(a), y, H + 0.75), (x + 0.1 * (k - 2) + 0.7 * S(a), y - 0.1, H + 0.6 + 0.55 * COS(a))], (0.12, 0.10, 0.02), YP, C.KOK, n=8, seg=8)
                cicek(x + rnd.uniform(0.7, 1.1), y - rnd.uniform(0.3, 0.7), H + 0.35, ('#fff6fb', '#ffd23e', '#ff9fcb')[q % 3], 0.9, 0.35)
        else:
            ortu(G * 0.74, D + 0.22, H + 0.02, 0.50, YS, rnd, yer=(-G * 0.13, 0.0), dal=0.32)
            ortu(G * 0.30, D * 0.50, H + 0.02, 0.44, YS, rnd, yer=(G * 0.36, D * 0.18), dal=0.25)
        T = []
        for i in range(max(2, round(G / 1.8))):                     # önden sarkan yosun dilleri
            x, u = -G / 2 + 0.7 + (G * 0.74 - 1.0) * rnd.random(), rnd.uniform(0.5, 1.5)
            T += [(x, -D / 2 - 0.06, H - 0.1 - u * q, 0.46 * (1 - 0.5 * q), 0.24, 0.46) for q in (0, 0.33, 0.66, 1)]
        kaynastir('yosun', T, YS, aralik=0.12, yumusat=4)
    else:
        A = ALTIN()
        kutu('tepe', (0, 0, H + 0.12), (G + 0.12, D + 0.10, 0.42), malzeme('gtepe', '#8f78e0', 0.4, kaplama=0.5, r2='#c3b2ff', aralik=(-0.3, 0.3)), C.KOK, pah=0.16)
        kutu('serit', (0, 0, H - 0.22), (G + 0.16, D + 0.16, 0.22), A, C.KOK, pah=0.08)
        kutu('pano', (0, 0, H + 0.20), (G - 1.0, D - 1.0, 0.36), malzeme('gpano', '#6a4fc4', 0.4, kaplama=0.5), C.KOK, pah=0.10)
        kutu('panoc', (0, 0, H + 0.17), (G - 0.72, D - 0.72, 0.36), A, C.KOK, pah=0.10)
        yildiz_kur(C.KOK, (0, 0, H + 0.42), min(D, G) * 0.24, A, (90, 0, 0))


def duvar(b, i):
    ad = f'duvar_{b}_{i}'

    def f():
        g, h = DUVAR[i]
        G, D, H = g / 10, h / 10 / S(math.radians(EC)), 3.9
        rnd = random.Random(i * 13 + BOLGE.index(b))
        tasoren(b, G, D, H, rnd, kabarik=True)
        if b == 'golge':                                            # ön yüzde ışıklı yıldız
            yildiz_kur(C.KOK, (0, -D / 2 - 0.10, H * 0.48), 0.85, malzeme('isikyil', '#ffe27a', 0.3, isima=0.7))
        if b == 'yosun' and i in (1, 3, 4):
            mantarcik(G / 2 - 0.9, D / 2 - 1.3, H + 0.1, 0.8, '#5fe0c8')
        if b == 'lav' and i in (2, 4):
            kristal((G * 0.22, -D * 0.10, H * 0.9), 0.42, 1.7, malzeme('korkris', '#ffb02e', 0.15, isima=0.7, kaplama=0.8), rot=(8, 10, 0))
        ek = 40
        cekim(ad, g + 40, h + ek + 26, g / 2 + 16, h / 2 + ek, 3, EC)
    return ad, f


def mantarcik(x, y, z, o, r):
    boru('msap', [(x, y, z), (x + 0.05 * o, y, z + 0.5 * o), (x, y, z + 0.95 * o)], (0.16 * o, 0.13 * o, 0.15 * o), malzeme('msap', '#fdf3df', 0.7), C.KOK, n=8, seg=12)
    kure('mkap', (x, y, z + 0.95 * o), (0.58 * o, 0.58 * o, 0.46 * o), malzeme('mkap' + r, r, 0.4, isima=0.45, kaplama=0.4), C.KOK, sekil=lambda a, c, d_: (a, c, d_ if d_ > 0 else 0.3 * d_), seg=26, hal=16)


def havuz(b, i):
    ad = f'havuz_{b}_{i}'

    def f():
        g, h = HAVUZ[i]
        G, D = g / 10, h / 10 / S(math.radians(EC))
        rnd = random.Random(i * 7 + 3 * BOLGE.index(b))
        n = 72
        def cev(k):                                                 # köşesi bol yuvarlak dikdörtgen
            P = yuvarlak(-G / 2 + k, G / 2 - k, -D / 2 + k, D / 2 - k, min(G, D) * 0.36 - k * 0.5, 12)
            return P
        SU = {'yosun': ('#1f9fae', '#5fdcd0'), 'buz': ('#2f8fe0', '#8fd8ff'), 'lav': ('#ff6a14', '#ffc53a'), 'golge': ('#6a35d8', '#c48bff')}[b]
        M_ = malzeme('su' + b, SU[0], 0.08, kaplama=0.9, r2=SU[1], eksen='y', aralik=(-D * 0.5, D * 0.5), isima={'lav': 0.85, 'golge': 0.45}.get(b, 0.12))
        P = cev(0.75)
        nesne('su', [(x, y, -0.35) for x, y in P], [tuple(range(len(P)))], M_, C.KOK, duz=True)
        P2 = cev(0.55)                                              # iç kıyı
        m = len(P2)
        nesne('kiyi', [(x, y, 0.1) for x, y in P2] + [(x, y, -0.6) for x, y in cev(0.78)], [(k, (k + 1) % m, m + (k + 1) % m, m + k) for k in range(m)], malzeme('kiyi' + b, {'yosun': '#5d6f5a', 'buz': '#7fc4ee', 'lav': '#7a2f1e', 'golge': '#4a3594'}[b], 0.8), C.KOK)
        # kıyı taşları
        cevre_ = cev(0.42)
        uz = [0.0]
        for k in range(len(cevre_)):
            a, c = cevre_[k], cevre_[(k + 1) % len(cevre_)]
            uz.append(uz[-1] + math.dist(a, c))
        adet = round(uz[-1] / 1.25)
        KR_ = {'yosun': ('#8a968a', '#b4c0ac'), 'buz': ('#bfe6fb', '#ffffff'), 'lav': ('#7d5563', '#bd8b98'), 'golge': ('#7660c6', '#b7a4f6')}[b]
        KT = malzeme('kiyitas' + b, KR_[0], 0.75, r2=KR_[1], aralik=(-0.4, 0.5))
        for q in range(adet):
            t = uz[-1] * q / adet
            k = max(j for j in range(len(uz)) if uz[j] <= t + 1e-6)
            k = min(k, len(cevre_) - 1)
            a, c = Vector(cevre_[k]), Vector(cevre_[(k + 1) % len(cevre_)])
            p = a.lerp(c, (t - uz[k]) / max(1e-6, uz[k + 1] - uz[k]))
            tas((p.x, p.y, 0.05), (rnd.uniform(0.62, 0.80), rnd.uniform(0.50, 0.62), rnd.uniform(0.38, 0.55)), KT, rnd.randrange(999))
        ic = lambda: (rnd.uniform(-G / 2 + 2.2, G / 2 - 2.2), rnd.uniform(-D / 2 + 2.2, D / 2 - 2.2))
        if b == 'yosun':
            Y = []
            for k in range(3 + i // 2):                             # nilüferler (üst üste binmez)
                x, y = next(q for q in iter(ic, None) if all(math.dist(q, o) > 2.35 for o in Y)) if min(G, D) > 5 and G > 9 else ic()
                Y.append((x, y))
                r = rnd.uniform(0.75, 1.1)
                a0 = rnd.uniform(0, 6)
                nesne('nil', [(x, y, -0.27)] + [(x + r * COS(a0 + 5.7 * j / 26), y + r * S(a0 + 5.7 * j / 26), -0.27) for j in range(27)], [(0, 1 + j, 2 + j) for j in range(26)], malzeme('nil', '#58b84a', 0.5, kaplama=0.4), C.KOK).modifiers.new('k', 'SOLIDIFY').thickness = 0.09
                if k % 2 == 0:
                    for j in range(7):
                        a = PI2 * j / 7
                        kure('nilc', (x + 0.30 * COS(a), y + 0.30 * S(a), -0.02), (0.26, 0.13, 0.12), malzeme('nilc', '#ff9fcb', 0.5, sss=0.2), C.KOK, rot=(0, -32, math.degrees(a)), seg=16, hal=10)
                    kure('nilo', (x, y, 0.02), 0.15, malzeme('czs', '#ffd23e', 0.5), C.KOK, seg=12, hal=8)
        elif b == 'buz':
            for k in range(3 + i // 2):                             # yüzen buz parçaları
                x, y = ic()
                P = [(rnd.uniform(0.75, 1.15) * COS(PI2 * j / 7), rnd.uniform(0.7, 1.0) * S(PI2 * j / 7)) for j in range(7)]
                d_ = bos('bp', C.KOK, (x, y, -0.22), (90, 0, rnd.uniform(0, 90)))
                levha('buzp', P, 0.32, malzeme('buzp', '#f2fcff', 0.35, kaplama=0.5), d_, pah=0.08)
        elif b == 'lav':
            for k in range(5 + i):
                x, y = ic()
                kure('kabar', (x, y, -0.38), (rnd.uniform(0.3, 0.62),) * 3, malzeme('kabar', '#ffdf6a', 0.2, isima=0.9, kaplama=0.6), C.KOK, sekil=lambda a, c, e: (a, c, max(e, 0) * 0.8), seg=20, hal=14)
            for k in range(3):
                x, y = ic()
                P = [(rnd.uniform(0.6, 1.0) * COS(PI2 * j / 7), rnd.uniform(0.5, 0.9) * S(PI2 * j / 7)) for j in range(7)]
                d_ = bos('kb', C.KOK, (x, y, -0.30), (90, 0, rnd.uniform(0, 90)))
                levha('kabuk', P, 0.24, malzeme('kabukl', '#6b3a34', 0.85), d_, pah=0.07)
        else:
            for k in range(6 + i):
                x, y = ic()
                d_ = bos('yz', C.KOK, (x, y, -0.27), (90, 0, rnd.uniform(0, 70)))
                yildiz_kur(d_, (0, 0, 0), rnd.uniform(0.26, 0.48), malzeme('isikyil', '#ffe27a', 0.3, isima=0.7))
        cekim(ad, g + 24, h + 30, g / 2 + 10, h / 2 + 12, 3, EC)
    return ad, f


def sur(b):
    """Odanın arka duvarı: 480 px'lik dikişsiz şerit; tabanı dayanak noktası, HUD bunun üstüne gelir."""
    def f():
        rnd = random.Random(31 + BOLGE.index(b))
        H, D = 10.5, 3.2
        if b == 'lav':
            T1, T2 = malzeme('bazalt', '#7d5563', 0.75, r2='#bd8b98', aralik=(-4, 5.5)), malzeme('bazalt2', '#694654', 0.75, r2='#a07383', aralik=(-4, 5.5))
            n = 28
            for j in range(2):
                for i in range(n):
                    h, z = H * rnd.uniform(0.86, 1.04) + 0.6 * j, TZ / n
                    P = [(z * 0.62 * COS(PI2 * k / 6 + 0.2), z * 0.62 * S(PI2 * k / 6 + 0.2)) for k in range(6)]
                    m = (T1, T2)[(i + j) % 2]
                    for t in (-1, 0, 1):
                        x = -TZ / 2 + z * (i + 0.5 * j) + t * TZ
                        if abs(x) < TZ / 2 + 4:
                            levha('sutun', P, h, m, bos('st', C.KOK, (x, 0.9 + 1.5 * j, h / 2), (90, 0, 0)), pah=0.14)
            kutu('korlu', (0, 1.6, H * 0.35), (TZ + 20, 1.2, H * 0.7), malzeme('korz2', '#ff8a1e', 0.5, isima=1.0), C.KOK, pah=0.1)
        else:
            if b == 'yosun':
                T_ = [malzeme('ytas%d' % i, r, 0.85, r2=r2, aralik=(-1.2, 1.2)) for i, (r, r2) in enumerate((('#7c8a80', '#a9b8a6'), ('#6f7f78', '#9aaa9c'), ('#8a958a', '#b9c4b0')))]
            elif b == 'buz':
                T_ = [malzeme('stas%d' % i, r, 0.2, kaplama=0.8, r2=r2, aralik=(-1.4, 1.4), sss=0.1, isima=0.05) for i, (r, r2) in enumerate((('#4f9fd8', '#9fdcf8'), ('#4592cc', '#90d2f2'), ('#5cacdf', '#b4e8ff')))]
            else:
                T_ = [malzeme('gtas%d' % i, r, 0.5, kaplama=0.3, r2=r2, aralik=(-1.2, 1.2)) for i, (r, r2) in enumerate((('#6a52b8', '#9c86e6'), ('#5d46a8', '#8d76d8'), ('#7660c6', '#aa95f0')))]
            kat = 4
            for k in range(kat):
                n = 12
                ge = [rnd.uniform(0.75, 1.3) for _ in range(n)]
                t, x = sum(ge), -TZ / 2 + (1.9 if k % 2 else 0.2)
                for i in range(n):
                    g = ge[i] / t * TZ
                    m, dz, ry = T_[rnd.randrange(3)], rnd.uniform(-0.12, 0.12), rnd.uniform(-0.8, 0.8)
                    for u in (-1, 0, 1):
                        if abs(x + g / 2 + u * TZ) < TZ / 2 + 5:
                            kutu('tas', (x + g / 2 + u * TZ, D / 2 + dz, H / kat * (k + 0.5)), (g - 0.10, D, H / kat - 0.08), m, C.KOK, pah=0.34 if b != 'golge' else 0.24, rot=(0, ry, 0))
                    x += g
            def tekrarla(n, kur, pay=3):
                for i in range(n):
                    x, toh = -TZ / 2 + TZ * (i + rnd.random()) / n, rnd.randrange(9999)
                    for u in (-1, 0, 1):
                        if abs(x + u * TZ) < TZ / 2 + pay:
                            kur(x + u * TZ, random.Random(toh))
            if b == 'yosun':
                YS = malzeme('yosuns', '#4f9e3f', 0.9, r2='#93d65c', aralik=(-1.6, 0.5), sss=0.08)
                def ys(x, q):
                    u = q.uniform(1.0, 4.0)
                    T = [(q.uniform(-1.6, 1.6), q.uniform(0.2, D - 0.2), 0, 1.0, 0.9, 0.36) for _ in range(7)] + [(0, -0.05, -0.25 - u * k / 4, 0.60 * (1 - 0.13 * k), 0.26, 0.55) for k in range(5)] + [(0.9, -0.05, -0.2 - 0.3 * u * k / 2, 0.42 * (1 - 0.2 * k), 0.22, 0.4) for k in range(3)]
                    o = kaynastir('ysn', T, YS, aralik=0.16, yumusat=4)
                    o.location = (x, 0, H)
                tekrarla(13, ys, 4)
            elif b == 'buz':
                def kr(x, q):
                    o = kaynastir('kr', [(q.uniform(-2.2, 2.2), q.uniform(0.1, D - 0.1), 0, 1.3, 1.1, 0.55) for _ in range(9)], malzeme('kar', '#ffffff', 0.6, sss=0.25), aralik=0.18, yumusat=5)
                    o.location = (x, 0, H)
                    for k in range(3):
                        dx, u = q.uniform(-1.8, 1.8), q.uniform(0.9, 2.6)
                        boru('sark', [(x + dx, -0.25, H), (x + dx, -0.28, H - u * 0.6), (x + dx, -0.25, H - u)], (0.24, 0.14, 0.012), malzeme('sark', '#dff7ff', 0.12, kaplama=0.8, isima=0.12), C.KOK, n=10, seg=10)
                tekrarla(15, kr, 5)
            else:
                kutu('tepe', (0, D / 2, H + 0.2), (TZ + 20, D + 0.3, 0.6), malzeme('gtepe', '#8f78e0', 0.4, kaplama=0.5, r2='#c3b2ff', aralik=(-0.3, 0.3)), C.KOK, pah=0.2)
                kutu('serit', (0, D / 2, H - 0.35), (TZ + 20, D + 0.60, 0.30), ALTIN(), C.KOK, pah=0.1)
                kutu('serit2', (0, D / 2, 0.35), (TZ + 20, D + 0.60, 0.30), ALTIN(), C.KOK, pah=0.1)
                for i in range(6):
                    yildiz_kur(C.KOK, (-TZ / 2 + 8 * i + 4, -0.26, H * 0.52), 1.1, malzeme('isikyil', '#ffe27a', 0.3, isima=0.7))
        cekim('sur_' + b, 480, 106, 240, 92, 2, EC)
    return 'sur_' + b, f


def lamba(b):
    """Duvarda asılı ışık: her bölgenin kendi lambası (parıltısını oyun çizer)."""
    def f():
        if b == 'yosun':
            for x, z, o in ((-0.75, 0.0, 1.25), (0.35, 0.5, 1.7), (1.1, -0.1, 0.95)):
                mantarcik(x, 0, z, o, '#5fe0c8')
        elif b == 'buz':
            for x, bo, e in ((-0.55, 2.0, -18), (0.1, 3.0, 2), (0.75, 1.8, 20)):
                kristal((x, 0, 0), 0.52, bo, malzeme('lkris', '#6fe6ff', 0.12, isima=0.7, kaplama=0.8, r2='#e0fbff', aralik=(0, 2.6)), rot=(0, e, 15))
        else:
            DM = malzeme('demir', '#4a3a44' if b == 'lav' else '#ffc93a', 0.35, kaplama=0.6)
            boru('kol', [(0, 0.5, 0.0), (0, 0, -0.2), (0, 0, 0.5)], (0.17, 0.15, 0.16), DM, C.KOK, n=12, seg=12)
            kure('canak', (0, 0, 0.75), (0.80, 0.80, 0.50), DM, C.KOK, sekil=lambda x, y, z: (x, y, min(z, 0.35)), seg=36, hal=20)
            A1, A2 = (('#ff8a1e', '#ffe27a') if b == 'lav' else ('#a35cff', '#f3d4ff'))
            boru('alev', [(0, 0, 0.8), (0.05, 0, 1.5), (-0.10, 0, 2.2), (0.12, 0, 2.9)], (0.55, 0.62, 0.36, 0.03), malzeme('alev' + b, A1, 0.4, isima=1.0, r2=A2, nitelik='t', aralik=(0.9, 0.0)), C.KOK, n=26, seg=22)
        cekim('lamba_' + b, 44, 54, 22, 40, 3, 20)
    return 'lamba_' + b, f


# yere serpilen, çarpışması olmayan küçük süsler
def sus(b, i):
    def f():
        rnd = random.Random(i * 5 + BOLGE.index(b))
        if b == 'yosun':
            YP = malzeme('otz', '#4fae45', 0.7, r2='#a6e062', aralik=(0, 1.4))
            if i == 0:
                for k in range(9):
                    a = math.radians(-62 + 15.5 * k)
                    boru('ot', [(0.12 * (k - 4), 0.1 * (k % 3), 0), (0.12 * (k - 4) + 0.5 * S(a), 0.1 * (k % 3), 0.7), (0.12 * (k - 4) + 1.1 * S(a), 0.1 * (k % 3) - 0.1, 0.5 + 0.9 * COS(a))], (0.13, 0.12, 0.02), YP, C.KOK, n=10, seg=8)
            elif i == 1:
                for x, y, o in ((-0.6, 0.1, 0.9), (0.1, -0.1, 1.35), (0.75, 0.15, 0.75)):
                    mantarcik(x, y, 0, o, '#5fe0c8')
            elif i == 2:
                for x, y, o in ((-0.5, 0.0, 1.1), (0.55, -0.1, 0.8)):
                    mantarcik(x, y, 0, o, '#ff8fb0')
            elif i == 3:
                for k in range(3):
                    tas((-0.8 + 0.8 * k, 0.1 * k, 0.12), (0.55 - 0.1 * k, 0.45, 0.42 - 0.08 * k), malzeme('ytas0', '#7c8a80', 0.85, r2='#a9b8a6', aralik=(-1.2, 1.2)), 40 + k)
            else:
                for k in range(5):
                    a = PI2 * k / 5
                    cicek(0.5 * COS(a), 0.35 * S(a), 0, ('#fff6fb', '#ffd23e', '#ff9fcb')[k % 3], 0.9, 0.7)
        elif b == 'buz':
            if i in (0, 1):
                for k, (x, bo, e) in enumerate(((-0.6, 1.1, -22), (0, 1.8 - 0.4 * i, 3), (0.65, 0.95, 24))):
                    kristal((x, 0.05 * k, -0.05), 0.34, bo, malzeme('lkris' if i == 0 else 'pkris', '#6fe6ff' if i == 0 else '#c9b0ff', 0.12, isima=0.35, kaplama=0.8), rot=(0, e, 20 * k))
            elif i == 2:
                kaynastir('kr', [(-0.7, 0, 0.1, 0.8, 0.6, 0.45), (0.2, -0.1, 0.2, 0.95, 0.7, 0.62), (0.95, 0.05, 0.05, 0.6, 0.5, 0.35)], malzeme('kar', '#ffffff', 0.6, sss=0.25), aralik=0.08, yumusat=4)
            elif i == 3:                                            # kartopu yığını
                for x, y, z in ((-0.5, 0, 0.4), (0.4, 0, 0.4), (-0.05, -0.55, 0.38), (-0.05, -0.12, 1.02)):
                    kure('top', (x, y, z), 0.46, malzeme('kar', '#ffffff', 0.6, sss=0.25), C.KOK)
            else:
                for k in range(3):
                    tas((-0.8 + 0.8 * k, 0.1 * k, 0.12), (0.55 - 0.1 * k, 0.45, 0.42 - 0.08 * k), malzeme('btas', '#8fb8d8', 0.6, r2='#ffffff', aralik=(-0.1, 0.4)), 50 + k)
        elif b == 'lav':
            if i in (0, 1):
                for k, (x, bo, e) in enumerate(((-0.6, 1.1, -22), (0, 1.8 - 0.4 * i, 3), (0.65, 0.95, 24))):
                    kristal((x, 0.05 * k, -0.05), 0.34, bo, malzeme('korkris' if i == 0 else 'kizkris', '#ffb02e' if i == 0 else '#ff5d5d', 0.15, isima=0.5, kaplama=0.8), rot=(0, e, 20 * k))
            elif i == 2:                                            # minik yanardağ
                kure('dag', (0, 0, 0), (1.25, 1.1, 1.35), malzeme('dagz', '#6b4450', 0.85, r2='#9a6a72', aralik=(0, 1.2)), C.KOK, sekil=lambda x, y, z: (x * (1 - 0.55 * max(z, 0)) * (1 + 0.05 * COS(7 * math.atan2(y, x))), y * (1 - 0.55 * max(z, 0)), min(max(z, 0), 0.82)), seg=60, hal=30)
                kure('krater', (0, 0, 1.08), (0.42, 0.38, 0.14), malzeme('korz2', '#ff8a1e', 0.5, isima=1.0), C.KOK, seg=24, hal=12)
                boru('ak', [(0.1, -0.34, 1.08), (0.18, -0.68, 0.72), (0.12, -1.02, 0.15)], (0.12, 0.13, 0.17), malzeme('korz2', '#ff8a1e', 0.5, isima=1.0), C.KOK, n=12, seg=10)
            else:
                for k in range(3):
                    tas((-0.8 + 0.8 * k, 0.1 * k, 0.12), (0.55 - 0.1 * k, 0.45, 0.42 - 0.08 * k), malzeme('ltas', '#7d5563', 0.8, r2='#bd8b98', aralik=(-0.3, 0.4)), 60 + k + i)
        else:
            if i in (0, 1):
                for k, (x, bo, e) in enumerate(((-0.6, 1.1, -22), (0, 1.8 - 0.4 * i, 3), (0.65, 0.95, 24))):
                    kristal((x, 0.05 * k, -0.05), 0.34, bo, malzeme('morkris' if i == 0 else 'pemkris', '#b06bff' if i == 0 else '#ff8fd6', 0.12, isima=0.5, kaplama=0.8), rot=(0, e, 20 * k))
            elif i == 2:                                            # mumlar
                for x, y, h in ((-0.55, 0, 0.8), (0.1, 0.05, 1.3), (0.65, -0.05, 0.6)):
                    boru('mum', [(x, y, 0), (x, y, h / 2), (x, y, h)], (0.24, 0.22, 0.22), malzeme('mum', '#fff1d6', 0.6, sss=0.3), C.KOK, n=8, seg=16)
                    boru('alev', [(x, y, h + 0.05), (x + 0.02, y, h + 0.25), (x, y, h + 0.52)], (0.09, 0.12, 0.01), malzeme('mumalev', '#ffc53a', 0.4, isima=1.2), C.KOK, n=10, seg=10)
            elif i == 3:                                            # altın vazo
                boru('vazo', [(0, 0, 0), (0, 0, 0.5), (0, 0, 1.0), (0, 0, 1.4)], (0.42, 0.74, 0.40, 0.48), ALTIN(), C.KOK, n=24, seg=30)
                boru('band', [(0.75 * COS(PI2 * k / 16), 0.75 * S(PI2 * k / 16), 0.52) for k in range(17)], [0.08] * 17, malzeme('vband', '#7a49cf', 0.4, kaplama=0.5), C.KOK, n=40, seg=8)
            else:
                yildiz_kur(bos('y', C.KOK, (0, 0, 0.1), (72, 0, 12)), (0, 0, 0), 1.0, ALTIN())
        cekim(f'sus_{b}_{i}', 46, 44, 22, 32, 3, EC)
    return f'sus_{b}_{i}', f


# ---------------------------------------------------------------- küçük parçalar
def fici():
    """Havai fişek fıçısı: vurulunca yıldızlar saçar."""
    A, D_ = malzeme('fici', '#b06a34', 0.6, r2='#e0a05c', aralik=(0, 2.6)), malzeme('cember', '#ffc93a', 0.3, kaplama=0.7)
    kure('govde', (0, 0, 1.25), (1.22, 1.22, 2.0), A, C.KOK, sekil=lambda x, y, z: (x / max(0.35, math.sqrt(max(0, 1 - z * z))) * (1 - 0.30 * z * z) * (1 + 0.012 * COS(12 * math.atan2(y, x))) if abs(z) < 0.62 else x * 1.05, y / max(0.35, math.sqrt(max(0, 1 - z * z))) * (1 - 0.30 * z * z) if abs(z) < 0.62 else y * 1.05, max(-0.62, min(0.62, z))), seg=96, hal=50)
    for z in (0.55, 1.95):
        r = 1.22 * (1 - 0.30 * ((z - 1.25) / 2.0) ** 2) + 0.03
        boru('cember', [(r * COS(PI2 * i / 24), r * S(PI2 * i / 24), z) for i in range(25)], [0.13] * 25, D_, C.KOK, n=80, seg=10)
    yildiz_kur(C.KOK, (0, -1.30, 1.25), 0.62, malzeme('isikyil', '#ffe27a', 0.3, isima=0.7), (0, 0, 0))
    for x, y, r in ((-0.45, 0.1, '#f0443e'), (0.1, 0.25, '#4fc3ff'), (0.5, -0.1, '#5dd86a')):   # içinden çıkan fişekler
        boru('fisek', [(x, y, 2.3), (x * 1.15, y, 3.1), (x * 1.25, y, 3.7)], (0.30, 0.30, 0.04), malzeme('fis' + r, r, 0.4, kaplama=0.6), C.KOK, n=12, seg=16)
    cekim('fici', 40, 56, 20, 46, 3, 34)


def ok_():
    vantuz_ok(C.KOK, (-1.7, 0, 0), (0.95, 0, 0), 1.6)
    cekim('ok', 44, 20, 22, 10, 4, 88)


def cevher():
    M_ = malzeme('cevher', '#1fb6f0', 0.08, isima=0.35, kaplama=0.9, r2='#a8f4ff', aralik=(-0.8, 1.0))
    v, f = [(0, 0, 1.15), (0, 0, -1.15)], []
    for i in range(6):
        v.append((0.80 * COS(PI2 * i / 6 + 0.3), 0.80 * S(PI2 * i / 6 + 0.3), 0.18))
    for i in range(6):
        f += [(0, 2 + i, 2 + (i + 1) % 6), (1, 2 + (i + 1) % 6, 2 + i)]
    o = nesne('cevher', v, f, M_, C.KOK, duz=True)
    m = o.modifiers.new('p', 'BEVEL')
    m.width, m.segments = 0.07, 2
    cekim('cevher', 22, 28, 11, 14, 4, 12)


def can():
    kalp_kur(C.KOK, (0, 0, 0), 1.0, '#ff3f6e')
    cekim('can', 26, 26, 13, 12, 4, 8)


def portre():
    """Giriş ekranındaki büyük Zıp: yayını germiş, gülümsüyor."""
    ad, f = okcu('1', 'ger', 2)
    global cekim
    eski = cekim
    cekim = lambda *a, **k: eski('zip_portre', 92, 88, 44, 78, 8, 12)
    try:
        f()
    finally:
        cekim = eski


# ---------------------------------------------------------------- ekipman ekranı: beş eşya, üç sandık
def i_yay():
    d = bos('d', C.KOK, (0.35, 0, -0.35), (0, -42, 0))
    yay_kur((0, 0, 0), (-1.7, 0, 0), d)
    cekim('i_yay', 56, 56, 27, 26, 5, 0)


def i_zirh():
    P = [(-1.7, 1.55), (-0.85, 1.75), (0, 2.05), (0.85, 1.75), (1.7, 1.55), (1.68, 0.1), (1.25, -1.05), (0.62, -1.75), (0, -2.15), (-0.62, -1.75), (-1.25, -1.05), (-1.68, 0.1)]
    d = bos('d', C.KOK, (0, 0, 0), (0, 0, 16))
    levha('dis', P, 0.62, ALTIN(), d, pah=0.20)
    levha('ic', [(x * 0.80, z * 0.80) for x, z in P], 0.80, malzeme('kalkan', '#2f86e8', 0.3, kaplama=0.7, r2='#74c4ff', aralik=(-1.6, 1.6)), d, pah=0.16)
    yildiz_kur(d, (0, -0.44, 0.05), 0.92, malzeme('beyazyil', '#fff6d6', 0.3, kaplama=0.5))
    cekim('i_zirh', 48, 52, 24, 26, 5, 4)


def i_yuzuk():
    d = bos('d', C.KOK, (0, 0, -0.35), (0, 0, 26))
    boru('halka', [(1.35 * COS(PI2 * i / 32), 0, 1.35 * S(PI2 * i / 32)) for i in range(33)], [0.30] * 33, ALTIN(), d, n=90, seg=18, yassi=1.4)
    k = bos('k', d, (0, 0, 1.55))
    kure('yuva', (0, 0, 0.05), (0.62, 0.62, 0.30), ALTIN(), k)
    v, f = [(0, 0, -0.55)], []
    for r, z in ((0.92, 0.30), (0.58, 0.72)):
        v += [(r * COS(PI2 * i / 8 + 0.2), r * S(PI2 * i / 8 + 0.2), z + 0.25) for i in range(8)]
    for i in range(8):
        j = (i + 1) % 8
        f += [(0, 1 + j, 1 + i), (1 + i, 1 + j, 9 + j, 9 + i)]
    f.append(tuple(range(9, 17)))
    nesne('tas', v, f, malzeme('yzk', '#ff3f86', 0.06, isima=0.25, kaplama=0.9, r2='#ffa6cf', aralik=(-0.4, 0.9)), k, duz=True)
    cekim('i_yuzuk', 44, 52, 22, 27, 5, 12)


def i_bot():
    M_, M2 = malzeme('bot', '#d8433a', 0.4, kaplama=0.6, r2='#ff7d5c', aralik=(-0.5, 2.6)), malzeme('taban', '#6b3a22', 0.7)
    d = bos('d', C.KOK, (-0.45, 0, -1.6), (0, 0, 24))
    kaynastir('bot', [(-0.35, 0, z, 0.86, 0.82, 0.62) for z in (0.75, 1.3, 1.9, 2.4)] + [(0.35, 0, 0.62, 0.95, 0.86, 0.62), (1.05, 0, 0.60, 0.98, 0.88, 0.60)], M_, eb=d, aralik=0.09, yumusat=5)
    kaynastir('taban', [(-0.45, 0, 0.12, 0.95, 0.92, 0.24), (0.4, 0, 0.12, 1.0, 0.94, 0.24), (1.15, 0, 0.12, 1.02, 0.94, 0.24)], M2, eb=d, aralik=0.08, yumusat=3)
    boru('kurk', [(-0.35 + 0.86 * COS(PI2 * i / 20), 0.82 * S(PI2 * i / 20), 2.78) for i in range(21)], [0.32] * 21, malzeme('kurk', '#fff3dc', 0.9), d, n=80, seg=14, kabart=lambda t, a: 1 + 0.10 * COS(PI2 * 14 * t))
    for k in range(3):                                              # rüzgâr kanadı
        boru('kanat', [(-0.9, -0.80, 1.55 - 0.26 * k), (-1.5, -0.95, 1.85 - 0.30 * k), (-2.15 + 0.28 * k, -0.95, 2.2 - 0.44 * k)], (0.20, 0.24, 0.05), malzeme('kanatb', '#ffffff', 0.5, isima=0.15), d, n=12, seg=12, yassi=0.5)
    cekim('i_bot', 50, 48, 25, 24, 5, 10)


def i_tilsim():
    kure('kure', (0, 0, 0.45), 1.45, malzeme('kristalk', '#7a3fe0', 0.05, isima=0.30, kaplama=1.0, r2='#e2b8ff', aralik=(-1.3, 1.3)), C.KOK, seg=70, hal=44)
    for x, z, r in ((-0.35, 0.75, 0.42), (0.55, 0.15, 0.28), (0.25, 1.05, 0.18)):
        yildiz_kur(C.KOK, (x, -math.sqrt(max(0.1, 2.10 - x * x - (z - 0.45) ** 2)) - 0.03, z), r, malzeme('isikyil', '#ffe27a', 0.3, isima=0.7))
    boru('ayakb', [(0, 0, -1.75), (0, 0, -1.35), (0, 0, -0.95)], (1.25, 0.92, 1.12), ALTIN(), C.KOK, n=16, seg=36)
    cekim('i_tilsim', 44, 60, 22, 26, 5, 10)


def sandik(ad, r1, r2, serit, tasli):
    def f():
        G, S_ = malzeme('sg' + ad, r1, 0.5 if ad == 'ahsap' else 0.25, r2=r2, aralik=(-1.0, 1.2), kaplama=0.2 if ad == 'ahsap' else 0.7), malzeme('ss' + ad, serit, 0.25, kaplama=0.7)
        d = bos('d', C.KOK, (0, 0, -1.4), (0, 0, 24))
        kutu('govde', (0, 0, 0.85), (3.7, 2.5, 1.7), G, d, pah=0.16)
        n = 20
        P = [(1.25 * COS(math.pi * i / n), 1.05 * S(math.pi * i / n)) for i in range(n + 1)]
        k = bos('kap', d, (0, 0, 1.76), (0, 0, 90))
        levha('kapak', P, 3.76, G, k, pah=0.14)
        for x in (-1.55, 1.55, 0):                                  # madenî kuşaklar
            kutu('kus', (x, 0, 0.86), (0.42 if x else 0.60, 2.66, 1.76), S_, d, pah=0.10)
            levha('kusk', [(a * 1.07, b * 1.08) for a, b in P], 0.42 if x else 0.60, S_, k, y=-x, pah=0.08)
        kutu('dudak', (0, 0, 1.70), (3.92, 2.72, 0.24), S_, d, pah=0.08)
        kutu('kilit', (0, -1.42, 1.50), (0.86, 0.30, 0.96), malzeme('kilits', '#fff0b0', 0.25, kaplama=0.8), d, pah=0.12)
        yildiz_kur(d, (0, -1.60, 1.52), 0.32, malzeme('kility', '#e8553f', 0.3, kaplama=0.5))
        if tasli:
            for x in (-0.78, 0.78):
                kure('mucevher', (x, -1.30, 0.80), (0.30, 0.20, 0.30), malzeme('muc%d' % (x > 0), '#ff3f86' if x < 0 else '#2fb6ff', 0.08, isima=0.25, kaplama=0.9), d, seg=20, hal=14)
        cekim('sandik_' + ad, 60, 52, 30, 28, 5, 20)
    return 'sandik_' + ad, f


isler = [okcu(y, t, i) for y in HEDEF for t, n in (('dur', 4), ('yuru', 6), ('ger', 3), ('at', 2)) for i in range(n)]
for ad, v in YARATIK.items():
    isler += [yaratik(ad, y, i) for y in (('on', 'arka') if v[5] else ('on',)) for i in range(6)] + [yaratik(ad, 'mutlu', 0)]
for b in BOLGE:
    KIS = {'yosun': (-0.85, -0.55), 'buz': (-0.80, -0.62), 'lav': (-0.75, -0.25), 'golge': (-0.95, -0.55)}[b]
    isler += [(a, pozla(f, KIS[0])) for a, f in [zemin(b)]] + [lamba(b)]
    isler += [(a, pozla(f, KIS[1])) for a, f in [sur(b)] + [duvar(b, i) for i in range(5)] + [havuz(b, i) for i in range(5)] + [sus(b, i) for i in range(5)]]
isler += [('fici', fici), ('ok', ok_), ('cevher', cevher), ('can', can), ('zip_portre', portre)]
isler += [(g.__name__, g) for g in (i_yay, i_zirh, i_yuzuk, i_bot, i_tilsim)]
isler += [sandik('ahsap', '#a9632f', '#dc9a58', '#8b95a8', False), sandik('gumus', '#4f7fd0', '#8fc0ff', '#e3ecf8', False), sandik('altin', '#d9382f', '#ff7a5c', '#ffc93a', True)]
if __name__ == '__main__':
    calistir(isler)
