"""Altın Avı ("Hazine Koyu") çizimleri: kepli hayvan kaptanlar, hazine sandığı, ödüller, sandal, örtülü kaptan, kürsü, yelken bezi pano, palmiye, koy.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/altin-avi.py -- --cikis <klasör> [--parca tavsan_*,koy_yatay] [--ornek 32]
Hayvanlar matematik-kafe.py'den, sandık kod-macerasi.py'den ödünçtür; kep, sandal, kürsü, dalga, palmiye ve koy burada modellenir.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

MK, KM = odunc('matematik-kafe'), odunc('kod-macerasi')

# hayvan: (dx, z, ölçek, gizlenecek parça adları) — z: kafanın üst yüzeyine göre
KEP = dict(tavsan=(0, 1.72, 0.84, ()), rakun=(0, 1.62, 0.98, ()), panda=(0, 1.78, 0.98, ()), baykus=(0, 1.62, 1.0, ()), kaplumbaga=(0, 1.52, 0.98, ('kenar', 'tepe', 'halka')), kedi=(0, 1.66, 0.96, ('bere', 'halka', 'sap')), penguen=(0, 1.80, 0.94, ('tel',)))


def yildiz5(r, ic=0.48):
    return [(r * (1 if i % 2 == 0 else ic) * math.sin(math.pi * i / 5), r * (1 if i % 2 == 0 else ic) * math.cos(math.pi * i / 5)) for i in range(10)]


def daire(r, n=48):
    return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def kep(kafa, dx, z, o):
    """Kaptan kepi: krem tepe, lacivert kuşak, koyu parlak siperlik, önünde altın deniz yıldızı."""
    B, L, P, A = malzeme('kepb', '#fffaf0', 0.6, sss=0.08), malzeme('kepl', '#23407a', 0.55), malzeme('kepp', '#17294f', 0.18, kaplama=0.8), malzeme('kepa', '#f7bd34', 0.22, kaplama=0.8, isima=0.08)
    b = bos('kep', kafa, (dx, 0.05, z), (-9, -5, 0))
    b.scale = (o, o, o)
    MK.dondur('kusak', [(1.62, 0.0), (1.66, 0.10), (1.66, 0.52), (1.62, 0.62)], L, b)
    kure('kept', (0, 0.0, 0.86), (2.16, 2.0, 0.62), B, b, sekil=lambda x, y, w: (x, y, w * (1 if w > 0 else 0.75) - 0.22 * y), seg=64, hal=36)
    kure('siper', (0, -1.42, 0.02), (1.42, 0.95, 0.13), P, b, sekil=lambda x, y, w: (x, y, w - 0.9 * max(0, -y) ** 2 * 1.2), rot=(12, 0, 0), seg=48, hal=20)
    boru('serit', [(1.60 * math.sin(a), -1.60 * math.cos(a), 0.12) for a in [-1.2 + 0.24 * i for i in range(11)]], [0.07] * 11, A, b, n=30, seg=10)
    yb = bos('ky', b, (0, -1.86, 0.78), (-8, 0, 0))
    levha('kyil', yildiz5(0.40, 0.52), 0.16, A, yb, pah=0.05)


def kaptan(tur, d):
    """Kepli hayvan kaptan; d: bekle, mutlu, dusun (matematik-kafe müşterisinin pozları)."""
    def f():
        g = bos('g', C.KOK, (0, 0, 0.35 if d == 'mutlu' else 0.0), (0, 0, 0))
        MK.TUR[tur](g, d, {'bekle': (3, 3, 0), 'mutlu': (-7, 0, 0), 'dusun': (-5, 11, 8)}[d])
        dx, z, o, gizle = KEP[tur]
        kafa = next(q for q in g.children_recursive if q.name.split('.')[0] == 'kafa')
        for q in kafa.children_recursive:
            if q.name.split('.')[0] in gizle:
                q.hide_render = True
        kep(kafa, dx, z, o)
        cekim(f'{tur}_{d}', 116, 150, 58, 124, 3, 8)
    return f'{tur}_{d}', f


def yuz(tur):
    """Listeler için kaptanın baş portresi."""
    def f():
        g = bos('g', C.KOK)
        MK.TUR[tur](g, 'bekle', (2, 3, 0))
        dx, z, o, gizle = KEP[tur]
        kafa = next(q for q in g.children_recursive if q.name.split('.')[0] == 'kafa')
        for q in kafa.children_recursive:
            if q.name.split('.')[0] in gizle:
                q.hide_render = True
        kep(kafa, dx, z, o)
        bpy.context.view_layer.update()
        m = kafa.matrix_world.translation
        cekim(f'{tur}_yuz', 74, 74, 37, 40 + m.z * BIRIM, 3, 8)
    return f'{tur}_yuz', f


def ortu():
    """Gizli kaptan: başına örtü çekmiş, üstünde kep."""
    B = malzeme('ortu', '#f3e3bd', 0.9, r2='#fffaf0', aralik=(0.5, 9.0), sss=0.05)
    kure('ort', (0, 0, 4.6), (3.7, 3.1, 5.2), B, C.KOK, sekil=lambda x, y, z: (lambda a, u: (x * (1 + 0.10 * u * math.cos(8 * a) + 0.16 * u), y * (1 + 0.10 * u * math.cos(8 * a) + 0.16 * u), max(z, -0.88)))(math.atan2(y, x), max(0.0, 0.45 - z)), seg=128, hal=60)
    S_ = malzeme('ortus', '#2bb6b1', 0.8)
    for z, r in ((1.25, 0.17), (1.9, 0.12)):
        P = []
        for i in range(49):
            a = 2 * math.pi * i / 48
            zz = (z - 4.6) / 5.2
            u, q = 0.45 - zz, math.sqrt(max(0, 1 - zz * zz))
            k = 1 + 0.10 * u * math.cos(8 * a) + 0.16 * u
            P.append((3.72 * q * k * math.cos(a), 3.12 * q * k * math.sin(a), z))
        boru('ser', P, [r] * 49, S_, C.KOK, n=160, seg=10)
    k = bos('kk', C.KOK, (0, 0, 7.6))
    kep(k, 0.1, 1.55, 1.0)
    cekim('ortu', 116, 150, 58, 124, 3, 8)


def sandik(i):
    """Hazine sandığı: 0 kapalı, 1 aralık, 2 açık (kod-macerasi sandığı, turkuaz kadifeli)."""
    def f():
        malzeme('sg', '#7a4a2a', 0.55, r2='#b97b46', aralik=(-0.9, 1.4), kaplama=0.25, gurultu=0.10, gurultu_olcek=1.6)
        malzeme('kadife', '#1f9c98', 0.8, r2='#4fd0c8', eksen='y', aralik=(-1.4, 1.4))
        malzeme('kilinci', '#35c9c1', 0.15, kaplama=0.9, isima=0.2)
        eski, KM.cekim = KM.cekim, lambda ad, *a: cekim('sandik_%d' % i, 84, 96, 42, 78, 5, 20)
        try:
            KM.sandik(i)[1]()
        finally:
            KM.cekim = eski
    return f'sandik_{i}', f


# ---------------------------------------------------------------- ödüller
def altinlar():
    return (malzeme('alt', '#f0a31c', 0.24, kaplama=0.8, isima=0.12), malzeme('alt2', '#ffcf45', 0.26, kaplama=0.8, isima=0.14), malzeme('alt3', '#e08c12', 0.35, kaplama=0.5, isima=0.08))


def para(yer, rot=(0, 0, 0), r=0.95, eb=None):
    """Tek altın para (yüzü -y'ye bakar), ortasında yıldız kabartma."""
    A, B, D = altinlar()
    d = bos('para', eb or C.KOK, yer, rot)
    levha('p', daire(r), 0.30, B, d, pah=0.09)
    levha('q', daire(r * 0.76), 0.33, A, d, pah=0.03)
    levha('y', yildiz5(r * 0.52), 0.42, B, d, pah=0.05)
    return d


def deste(x, y, n, tohum, r=0.95):
    """Yatık paralardan deste."""
    rnd = random.Random(tohum)
    for i in range(n):
        para((x + rnd.uniform(-0.09, 0.09), y + rnd.uniform(-0.09, 0.09), 0.16 + 0.31 * i), (90, 0, rnd.uniform(0, 70)), r)


def odul(i):
    """Büyüyen altın yığını: 1 (10 altın) … 4 (75 altın)."""
    def f():
        if i == 1:
            deste(-0.55, 0.3, 2, 1)
            para((0.75, -0.5, 0.92), (-14, 0, -16))
        elif i == 2:
            deste(-1.25, 0.2, 4, 2)
            deste(0.85, 0.5, 3, 3)
            para((0.35, -1.0, 0.92), (-14, 0, 10))
        elif i == 3:
            deste(-1.85, 0.1, 5, 4)
            deste(0.05, 0.6, 8, 5)
            deste(1.95, 0.2, 4, 6)
            para((-0.75, -1.15, 0.92), (-14, 0, -12))
            para((1.05, -1.2, 0.92), (-14, 0, 14))
        else:
            deste(-2.15, 0.2, 7, 7)
            deste(-0.15, 0.7, 11, 8)
            deste(1.95, 0.3, 9, 9)
            para((-1.35, -1.2, 0.92), (-14, 0, -14))
            para((0.55, -1.45, 0.92), (-14, 0, 4))
            para((2.25, -1.1, 0.92), (-14, 0, 18))
            kristal((-2.75, -1.1, 0.0), 0.42, 1.1, malzeme('mucevher', '#35c9c1', 0.12, kaplama=0.9, isima=0.25), rot=(0, 24, 0))
        cekim(f'odul_{i}', 70, 60, 35, 50, 4, 16)
    return f'odul_{i}', f


def kese(x, y, o, donuk):
    """Ağzı halatla bağlı keten kese, önünde yıldızlı para."""
    b = bos('kese', C.KOK, (x, y, 0), (0, 0, donuk))
    b.scale = (o,) * 3
    K_, H = malzeme('keten', '#c98f52', 0.85, r2='#f0c98c', aralik=(0, 3.4), sss=0.05, gurultu=0.05, gurultu_olcek=5), malzeme('halat', '#8a5a30', 0.8)
    kure('govde', (0, 0, 1.35), (1.62, 1.45, 1.42), K_, b, sekil=lambda x_, y_, z: (x_ * (1 - 0.30 * max(0, z) ** 2) * (1 + 0.02 * math.cos(9 * math.atan2(y_, x_)) * max(0, z)), y_ * (1 - 0.30 * max(0, z) ** 2), max(z, -0.86)), seg=72, hal=40)
    MK.dondur('bogaz', [(0.62, 2.45), (0.50, 2.70), (0.52, 2.86), (0.86, 3.22), (1.02, 3.42), (0.90, 3.40), (0.40, 3.0)], K_, b)
    boru('bag', [(0.58 * math.cos(a), 0.58 * math.sin(a), 2.72 + 0.03 * math.sin(3 * a)) for a in [2 * math.pi * i / 16 for i in range(17)]], [0.13] * 17, H, b, n=50, seg=12)
    for s in (-1, 1):
        boru('uc', [(0.1 * s, -0.60, 2.70), (0.34 * s, -0.86, 2.42), (0.46 * s, -1.02, 2.0)], [0.10, 0.09, 0.10], H, b, n=12, seg=10)
    para((0, -1.42, 1.30), (-4, 0, 0), 0.72, b)


def odul_kese():
    kese(1.45, 0.9, 0.92, 14)
    kese(-1.25, 0, 1.0, -8)
    para((1.35, -1.35, 0.75), (-16, 0, 14), 0.78)
    para((2.75, -0.85, 0.14), (90, 0, 20), 0.78)
    cekim('odul_kese', 80, 70, 40, 60, 4, 14)


def dalga_cevre():
    """Kıvrılan dalganın (x, z) çevresi: solda alçak kuyruk, sağda öne kıvrılan tepe."""
    dis = [(-5.4, 0.0), (-4.4, 0.55), (-3.2, 1.35), (-2.0, 2.6), (-0.7, 4.0), (0.8, 4.95), (2.3, 4.95), (3.35, 4.1), (3.7, 3.0), (3.3, 2.15)]
    ic = [(2.55, 2.0), (2.75, 2.7), (2.45, 3.3), (1.75, 3.45), (1.05, 2.95), (0.85, 2.0), (1.25, 1.0), (2.3, 0.35), (3.6, 0.0)]
    P = [tuple(v) for v in (Vector((x, 0, z)) for x, z in dis)]
    D = [(v.x, v.z) for v in egri(P, 46)]
    I = [(v.x, v.z) for v in egri([(x, 0, z) for x, z in ic], 40)]
    return D + I


def dalga(ad, paralar):
    """Kıvrılan sevimli dalga (Dalga sandığının işareti); üstünde altın taşır."""
    def f():
        S1 = malzeme('su1', '#1c9d9b', 0.22, r2='#43cfc6', aralik=(0.2, 4.6), kaplama=0.7)
        S2 = malzeme('su2', '#7fe0d6', 0.25, r2='#b9f1ea', aralik=(0.2, 4.6), kaplama=0.6)
        K0 = malzeme('kopuk', '#ffffff', 0.7, sss=0.2)
        levha('d1', dalga_cevre(), 2.2, S1, pah=0.16)
        # yüzünde iki açık çizgi: dalganın akışı okunsun
        for q, z0 in ((0.0, 0.0), (0.85, -0.62)):
            boru('serit', [(-3.6 + q, -1.16, 0.75 + z0 * 0.4), (-2.1 + q * 1.1, -1.2, 1.95 + z0), (-0.6 + q, -1.2, 3.25 + z0), (0.9 + q * 0.7, -1.18, 3.95 + z0)], [0.06, 0.17, 0.17, 0.05], S2, C.KOK, n=26, seg=12, yassi=0.6)
        rnd = random.Random(5)
        U = egri([(-0.4, 0, 4.25), (0.9, 0, 5.0), (2.3, 0, 5.0), (3.4, 0, 4.15), (3.75, 0, 3.0), (3.3, 0, 2.1)], 15)
        kaynastir('kopuk', [(v.x + rnd.uniform(-0.1, 0.1), rnd.uniform(-0.75, 0.3), v.z + rnd.uniform(-0.05, 0.12), rnd.uniform(0.42, 0.62)) for v in U], K0, aralik=0.09, yumusat=3)
        kaynastir('kopuk2', [(-5.2 + 0.72 * i, -0.9 + 0.25 * math.sin(i * 2.1), 0.16 + 0.1 * math.sin(i * 1.7), 0.42 + 0.09 * math.sin(i * 2.9)) for i in range(13)], K0, aralik=0.09, yumusat=3, kes=0.7)
        for p in paralar:
            para(*p)
        cekim(ad, 116, 84, 62, 72, 4, 10)
    return ad, f


# ---------------------------------------------------------------- sandal, kürsü, pano
def sandal():
    """Ceviz kayığın bize bakan yarısı: kaptan arkasında durur (küpeştenin üstü saydam kalır)."""
    G = malzeme('gvd', '#8a5430', 0.5, r2='#c98d54', aralik=(-1.6, 2.0), kaplama=0.35, gurultu=0.08, gurultu_olcek=1.4)
    T, Y = malzeme('kupes', '#f7ecd2', 0.5, kaplama=0.3), malzeme('kusakt', '#2bb6b1', 0.4, kaplama=0.5)
    n, m = 60, 16
    v, f = [], []

    def yan(t):                                      # t: -1..1 → (x, yarım en, küpeşte z, omurga z)
        return 6.9 * t, 2.7 * max(0.0, 1 - abs(t) ** 2.6) ** 0.75, 1.35 + 1.45 * abs(t) ** 2.4, -2.0 + 2.1 * abs(t) ** 4
    for i in range(n + 1):
        t = -1 + 2 * i / n
        x, b, zu, za = yan(t)
        for j in range(m + 1):
            a = math.pi / 2 * j / m                  # 0: küpeşte, 90: omurga
            v.append((x * (1 - 0.20 * math.sin(a) ** 1.4), -b * math.cos(a) ** 0.7 if j < m else 0.0, zu + (za - zu) * math.sin(a) ** 1.15))
    for i in range(n):
        for j in range(m):
            q = i * (m + 1) + j
            f.append((q, q + m + 1, q + m + 2, q + 1))
    o = nesne('govde', v, f, G, C.KOK)
    s = o.modifiers.new('kalin', 'SOLIDIFY')
    s.thickness = -0.25
    ts = [-1 + 2 * i / 30 for i in range(31)]
    boru('kupeste', [(yan(t)[0] * 1.01, -yan(t)[1] - 0.06, yan(t)[2] + 0.05) for t in ts], [0.30] * 31, T, C.KOK, n=90, seg=14)
    for j, mal, r in ((4, Y, 0.17), (8, G, 0.09), (12, G, 0.09)):
        a = math.pi / 2 * j / m
        P = []
        for t in ts[1:-1]:
            x, b, zu, za = yan(t)
            P.append((x * (1 - 0.20 * math.sin(a) ** 1.4), -b * math.cos(a) ** 0.7 - 0.02, zu + (za - zu) * math.sin(a) ** 1.15))
        boru('kaplama', P, [r] * len(P), mal, C.KOK, n=80, seg=10, yassi=0.6)
    yb = bos('yb', C.KOK, (0, -2.86, 0.62), (4, 0, 0))
    levha('yil', yildiz5(0.62, 0.5), 0.22, altinlar()[1], yb, pah=0.06)
    H = malzeme('halat', '#c79a5c', 0.8)
    boru('halka', [(5.2 + 0.55 * math.cos(a), -1.75, 1.15 + 0.62 * math.sin(a)) for a in [2 * math.pi * i / 16 for i in range(17)]], [0.15] * 17, H, C.KOK, n=40, seg=10)
    cekim('sandal', 150, 70, 75, 42, 4, 12)


def tahta(ad, x, z, gen, yuk, y, mal, tohum):
    rnd = random.Random(tohum)
    kutu(ad, (x, y, z), (gen, 0.55, yuk), mal, pah=0.14, rot=(0, rnd.uniform(-0.6, 0.6), 0))


def kursu(s, boy):
    """İskele kürsüsünün bir basamağı (1 en yüksek): tahta sandık, köşelerinde halat bağlı kazık. Dayanak: basılan üst yüzeyin önü."""
    def f():
        M = [malzeme('kt%d' % i, r, 0.6, gurultu=0.10, gurultu_olcek=0.9, kaplama=0.15) for i, r in enumerate(('#b98250', '#c08a55', '#ab7444'))]
        U, KZ, H = malzeme('kust', '#e0b27c', 0.55, gurultu=0.06, gurultu_olcek=0.8), malzeme('kazik', '#7a4a2a', 0.7), malzeme('halat', '#e6c58c', 0.8)
        g, n = 10.0, round(boy / 2.1)
        for i in range(n):
            tahta('on', 0, boy / n * (i + 0.5), g - 0.7, boy / n - 0.12, -3.0, M[(i + s) % 3], s * 10 + i)
        kutu('ic', (0, 0, boy / 2), (g - 0.9, 5.6, boy - 0.2), malzeme('kic', '#5f381f', 0.9), pah=0.1)
        for i in range(3):
            kutu('ust', (0, -2.3 + 2.3 * i, boy + 0.22), (g + 0.5, 2.2, 0.5), U, pah=0.16)
        for k in (-1, 1):
            x = k * (g / 2 - 0.35)
            boru('kazik', [(x, -3.45, -0.2), (x, -3.45, boy + 0.15)], [0.55, 0.52], KZ, C.KOK, n=8, seg=18)
            for q in range(3):
                boru('dugum', [(x + 0.66 * math.cos(a), -3.45 + 0.66 * math.sin(a), boy - 1.35 + 0.32 * q + 0.05 * math.sin(a)) for a in [2 * math.pi * i / 14 for i in range(15)]], [0.17] * 15, H, C.KOK, n=30, seg=10)
        yuk = round(boy * 9.7 + 36)
        cekim('kursu_%d' % s, 116, yuk, 58, yuk - 16, 3, 14)
    return 'kursu_%d' % s, f


def pano():
    """Yelken bezi pano: sırık çerçeve, köşeleri halat düğümlü (9 dilim: kenar 26)."""
    B = malzeme('bez', '#fff8e6', 0.95)
    W, H = malzeme('sirik', '#9a6237', 0.6, gurultu=0.05, gurultu_olcek=0.8, kaplama=0.2), malzeme('halat', '#ecd09b', 0.8)
    gx, gz = 15.0 - 1.45, 11.0 - 1.45
    levha('bez', yuvarlak(-gx, gx, -gz, gz, 0.6), 0.2, B, pah=0.05)
    for s in (-1, 1):
        boru('yatay', [(-gx - 0.75, -0.55, s * gz), (gx + 0.75, -0.55, s * gz)], [0.58, 0.58], W, C.KOK, n=4, seg=24)
        boru('dikey', [(s * gx, -0.75, -gz - 0.75), (s * gx, -0.75, gz + 0.75)], [0.58, 0.58], W, C.KOK, n=4, seg=24)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for q in range(5):
                a = (-0.62 + 0.31 * q)
                for e in (1, -1):
                    boru('dugum', [(sx * gx + (-0.78 * e) + a * 0.8, -1.05, sz * gz - 0.78 + a * -0.8 * e), (sx * gx + a * 0.8, -1.72, sz * gz + a * -0.8 * e), (sx * gx + 0.78 * e + a * 0.8, -1.05, sz * gz + 0.78 + a * -0.8 * e)], [0.15, 0.17, 0.15], H, C.KOK, n=12, seg=10).visible_shadow = False   # beze leke düşmesin
    cekim('pano', 300, 220, 150, 110, 3, 0.01)


# ---------------------------------------------------------------- doğa
def yaprak(eb, boy, acik, donuk, dusme, mal):
    """Palmiye yaprağı: kökten çıkar, yay çizip iner; iki yanı tırtıklı."""
    d = bos('yp', eb, (0, 0, 0), (0, 0, donuk))
    n, v, f = 44, [], []
    for i in range(n + 1):
        t = i / n
        x, z = boy * (t * (1 - 0.16 * t)), boy * (acik * t - dusme * t * t)
        g = boy * 0.17 * math.sin(math.pi * min(1, 0.10 + 0.90 * t)) ** 0.75
        dis = 1.0 if i % 4 < 3 else 0.42
        for s, k in ((-1, dis), (-1, 0.0), (1, dis)):
            v.append((x + 0.32 * g * (1 if k else 0), s * g * k, z - (0.42 * g if k else 0)))
    for i in range(n):
        q = i * 3
        f += [(q, q + 3, q + 4, q + 1), (q + 1, q + 4, q + 5, q + 2)]
    o = nesne('ypr', v, f, mal, d)
    s = o.modifiers.new('k', 'SOLIDIFY')
    s.thickness = 0.10
    boru('damar', [(boy * u * (1 - 0.16 * u), 0, boy * (acik * u - dusme * u * u) + 0.05) for u in (0, 0.25, 0.5, 0.75, 0.97)], [0.16, 0.13, 0.10, 0.07, 0.03], malzeme('damar', '#a9d36b', 0.6), d, n=20, seg=8)


def palmiye_kur(eb, boy=30.0, egik=5.0, o=1.0, tohum=3):
    rnd = random.Random(tohum)
    b = bos('palm', eb)
    b.scale = (o,) * 3
    G = malzeme('pgov', '#8f6138', 0.8, r2='#c79561', aralik=(0, boy), gurultu=0.06)
    P = [(egik * (i / 8) ** 1.7, 0, boy * i / 8) for i in range(9)]
    boru('gvd', P, [1.55, 1.15, 1.02, 0.95, 0.90, 0.86, 0.82, 0.80, 0.78], G, b, n=120, seg=22, kabart=lambda t, a: 1 + 0.10 * (1 - ((t * 15) % 1)))
    t = bos('tac', b, (egik, 0, boy))
    M = [malzeme('py%d' % i, r1, 0.55, r2=r2, eksen='x', aralik=(0, 13), kaplama=0.15) for i, (r1, r2) in enumerate((('#2f8f4e', '#7cc95a'), ('#27814a', '#66bb55')))]
    for i in range(11):
        a = 360 * i / 11 + rnd.uniform(-8, 8)
        yaprak(t, rnd.uniform(11.5, 13.5), rnd.uniform(0.45, 0.85), a, rnd.uniform(0.75, 1.0), M[i % 2])
    for i in range(3):
        yaprak(t, 9.0, 1.15, 40 + 120 * i, 0.85, M[1])
    for x, y in ((-0.9, -1.2), (0.7, -1.35), (0.0, -1.7)):
        kure('hc', (x, y, -0.9 - 0.25 * abs(x)), 0.98, malzeme('hcev', '#6b4226', 0.5, kaplama=0.3), t, seg=24, hal=14)
    return b


def palmiye():
    palmiye_kur(C.KOK, 29.0, 5.5)
    cekim('palmiye', 240, 420, 86, 398, 2, 6)


def pur(a, b, t):
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def koy(ad, gen, yuk, kat, ufuk, kiyi, iskele_x, ada):
    """Koyun tamamı: gök, ufukta adalar, sığ su, kıyı, iskele. ufuk ve kiyi: karenin üstünden oran. Ortası sade kalır (üstünde pano durur)."""
    def f():
        E = 20
        geri = isik_ayari(ana=0.60, dolgu=0.75, arka=0.30, dunya=0.85)   # yatay zemin dik ışıkta yanmasın
        se, ce = math.sin(math.radians(E)), math.cos(math.radians(E))
        G, Y = gen / BIRIM, yuk / BIRIM
        rnd = random.Random(11)
        yer = lambda oran: (0.5 - oran) * Y / se     # zemindeki y: karede üstten `oran`
        yu, yk, ya, ys = yer(ufuk), yer(kiyi), yer(1.16), yer(-0.02)

        def kiyi_y(x):
            return yk + (3.2 * math.sin(x * 0.055 + 0.6) + 1.6 * math.sin(x * 0.13 + 2.0)) / se * 0.34 - 5.5 * (abs(x) / (G / 2)) ** 2 * 0.0
        # gök: düz, dik levha; yukarı doğru hafif koyulaşır
        gz0 = yu * 0 - 2
        M = malzeme('gokm%d' % gen, '#e4f6f1', 1.0, r2='#8fd3e4', eksen='z', aralik=(0.0, Y * ufuk / ce * 1.05), isima=0.52)
        nesne('gok', [(-G, yu + 1, gz0), (G, yu + 1, gz0), (G, yu + 1, Y), (-G, yu + 1, Y)], [(0, 1, 2, 3)], M, C.KOK, duz=True)
        # deniz: hafif dalgalı ızgara; kıyıya doğru sığlaşır (renk niteliği)
        nx, ny = 200, 170
        v, fc, sig = [], [], []
        for j in range(ny + 1):
            q = j / ny
            y = yu + 2 - (yu + 2 - (yk - 14)) * q
            for i in range(nx + 1):
                x = -G * 0.56 + G * 1.12 * i / nx
                a = 0.16 + 0.30 * q
                v.append((x, y, a * (math.sin(y * 0.42 + 1.3 * math.sin(x * 0.05)) * 0.6 + math.sin(y * 0.9 + x * 0.16) * 0.28) - 0.4))
                sig.append(max(0.0, min(1.0, 1 - (y - kiyi_y(x)) / (yu - yk) * 1.15)))
        for j in range(ny):
            for i in range(nx):
                p = j * (nx + 1) + i
                fc.append((p, p + nx + 1, p + nx + 2, p + 1))
        nesne('deniz', v, fc, malzeme('denizm', '#35b9b6', 0.32, r2='#a6ece0', nitelik='sig', aralik=(0.05, 0.97), kaplama=0.35), C.KOK, nitelik={'sig': sig})
        # kum: kıyıdan öne doğru yükselir; suya yakın yeri ıslak
        v, fc, kuru = [], [], []
        ny2 = 120
        for j in range(ny2 + 1):
            q = j / ny2
            for i in range(nx + 1):
                x = -G * 0.56 + G * 1.12 * i / nx
                y0 = kiyi_y(x) + 5
                y = y0 - (y0 - ya) * q
                d = kiyi_y(x) - y
                v.append((x, y, -0.95 + 1.5 * pur(-5, 14, d) + 0.10 * math.sin(x * 0.22 + y * 0.10) + 0.07 * math.sin(x * 0.5 - y * 0.21)))
                kuru.append(pur(-2, 13, d))
        for j in range(ny2):
            for i in range(nx):
                p = j * (nx + 1) + i
                fc.append((p, p + nx + 1, p + nx + 2, p + 1))
        nesne('kum', v, fc, malzeme('kumm', '#d9bd84', 0.9, r2='#f8e6ba', nitelik='kuru', aralik=(0.1, 0.9), gurultu=0.025, gurultu_olcek=0.6), C.KOK, nitelik={'kuru': kuru})
        # köpük: kıyı boyunca iki yumuşak şerit
        K0 = malzeme('kopukm', '#ffffff', 0.8, isima=0.12)
        for kay, r in ((0.6, 0.85), (9.5, 0.40)):
            P = [(-G * 0.56 + G * 1.12 * i / 90, 0, 0) for i in range(91)]
            P = [(x, kiyi_y(x) + kay + 0.9 * math.sin(x * 0.35 + kay), -0.02) for x, _, _ in P]
            boru('kop', P, [r * (0.72 + 0.28 * math.sin(i * 0.9 + kay)) for i in range(91)], K0, C.KOK, n=300, seg=10, yassi=2.6)
        # su üstünde açık kıvrımlar
        KV = malzeme('kivrim', '#e2fbf6', 0.6, isima=0.10)
        for i in range(34):
            q = rnd.uniform(0.05, 0.80) ** 0.9
            y, x, b = yu + (yk - yu) * q, rnd.uniform(-G * 0.52, G * 0.52), rnd.uniform(2.2, 5.0) * (0.45 + 0.75 * q)
            boru('kv', [(x - b, y, 0.15), (x - b * 0.4, y + 0.9, 0.3), (x + b * 0.35, y - 0.5, 0.3), (x + b, y + 0.4, 0.15)], [0.03, 0.17 * (0.5 + q), 0.17 * (0.5 + q), 0.03], KV, C.KOK, n=18, seg=8, yassi=2.2)
        # ufukta alçak adalar
        for x, o, t in ada:
            d = bos('ada', C.KOK, (x * G, yu - 4, -0.3))
            d.scale = (o,) * 3
            kaynastir('tepe', [(-7, 0, 0, 6, 3, 2.6), (0, 0, 0.2, 7, 3, 4.6), (6.5, 0, 0, 5.5, 3, 3.0)], malzeme('adam', '#6fbf9b', 0.95, r2='#a6dcb4', aralik=(0, 5)), d, aralik=0.35, yumusat=4)
            kure('adak', (0, -1.5, 0.0), (15, 3, 0.5), malzeme('adakum', '#f3e2b4', 0.95), d)
            for k in range(t):
                p = palmiye_kur(d, 30, 5 if k % 2 else -5, 0.17, 20 + k)
                p.location = (-5.5 + 5.4 * k, -2.5, 1.2 + (k % 2) * 1.8)
        # iki yumuşak bulut
        for x, z, o in ((-0.27, 0.40, 1.0), (0.24, 0.62, 0.72)):
            kaynastir('bulut', [(x * G + dx * o, yu - 1, z * Y * ufuk / ce + dz * o, r * o) for dx, dz, r in ((-6, 0, 2.6), (-2.6, 1.5, 3.4), (1.6, 1.0, 3.0), (5.0, 0, 2.4), (0, -0.6, 2.8))], malzeme('bulutm', '#ffffff', 0.9, sss=0.2, isima=0.30), aralik=0.28, yumusat=5)
        # iskele: kumdan suya uzanan tahtalar
        if iskele_x is not None:
            d = bos('isk', C.KOK, (iskele_x * G, yk - 12, 1.2), (0, 0, -7))
            boy = (yu - yk) * 0.62 + 12
            T = [malzeme('it%d' % i, r, 0.65, gurultu=0.08, gurultu_olcek=0.7) for i, r in enumerate(('#c79662', '#b98250', '#d1a271'))]
            KZ = malzeme('ikaz', '#7a4a2a', 0.75)
            n = round(boy / 3.4)
            for i in range(n):
                kutu('tah', (rnd.uniform(-0.25, 0.25), 3.4 * i, 1.0), (15.5, 3.05, 0.7), T[i % 3], d, pah=0.2, rot=(0, rnd.uniform(-0.5, 0.5), rnd.uniform(-0.8, 0.8)))
            for k in (-1, 1):
                for i in range(4):
                    y = boy * (0.10 + 0.29 * i)
                    boru('kz', [(k * 8.1, y, -3), (k * 8.1, y, 4.6)], [0.95, 0.85], KZ, d, n=6, seg=18)
                    kure('kzt', (k * 8.1, y, 4.6), (0.98, 0.98, 0.42), malzeme('ikt', '#e8cf9c', 0.7), d)
                for i in range(3):
                    y0, y1 = boy * (0.10 + 0.29 * i), boy * (0.10 + 0.29 * (i + 1))
                    boru('ip', [(k * 8.1, y0, 3.7), (k * 8.1, y0 + (y1 - y0) * 0.5, 2.3), (k * 8.1, y1, 3.7)], [0.26] * 3, malzeme('halat', '#ecd09b', 0.8), d, n=16, seg=8)
        # kumda birkaç kabuk ve çakıl
        for i in range(16):
            x, y = rnd.uniform(-G * 0.5, G * 0.5), yk - 12 - (yk - 12 - ya) * rnd.uniform(0.05, 0.9)
            kure('ck', (x, y, 0.62), (rnd.uniform(0.35, 0.8), rnd.uniform(0.3, 0.6), 0.3), malzeme('ck%d' % (i % 3), ('#eed3a0', '#f3b9a4', '#cfe3d6')[i % 3], 0.6), C.KOK, seg=18, hal=10)
        kamera(gen, yuk, 0, 0, kat * float(arguman('olcek', 1)), E)
        OLCU[ad] = dict(w=gen, h=yuk, ax=gen / 2, ay=yuk / 2)
        bpy.context.view_layer.update()
        cek(os.path.join(arguman('cikis'), ad + '.png'))
        geri()
    return ad, f


calistir(
    [kaptan(t, d) for t in KEP for d in ('bekle', 'mutlu', 'dusun')]
    + [yuz(t) for t in KEP]
    + [sandik(i) for i in range(3)]
    + [odul(i) for i in range(1, 5)]
    + [('odul_kese', odul_kese), dalga('odul_dalga', (((-1.75, -0.35, 3.75), (-12, 0, -8), 0.95), ((0.25, -0.35, 5.25), (-8, 0, 6), 0.95), ((-3.55, -0.45, 2.25), (-14, 0, -14), 0.95)))]
    + [('sandal', sandal), ('ortu', ortu), kursu(1, 8.6), kursu(2, 6.2), kursu(3, 4.6), ('pano', pano), ('palmiye', palmiye)]
    + [koy('koy_yatay', 1536, 864, 1.3, 0.24, 0.66, -0.40, ((-0.20, 1.0, 2), (0.33, 0.8, 1))), koy('koy_dik', 780, 1450, 1.0, 0.17, 0.72, -0.33, ((0.22, 0.75, 2),))])
