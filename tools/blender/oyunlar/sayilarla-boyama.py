"""Sayılarla Boyama (Mozaik Avlusu) çizimleri: usta salyangoz Sarmal, mozaik taşları, kâseler, avlu.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/sayilarla-boyama.py -- --cikis <klasör> [--parca sarmal_*] [--ornek 32]
Sonra: python -X utf8 tools/blender/oyunlar/paketle.py sayilarla-boyama <klasör> <hazır klasörü>   (hazır: boyama/el, kelime-balonu/parilti_*, hece-birlestirme/nilufer)
Taşlar beyaz çekilir, rengi kod çarpar: yeni renk yeni çekim istemez. Üstten bakılan parçalar (taş, yuva, çerçeve, zemin) egim=90'dır.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import arac  # noqa: E402
from arac import C, bos, boru, cali, calistir, cekim, isik_ayari, kaynastir, kure, kutu, levha, malzeme, nesne, odunc  # noqa: E402
from mathutils import Vector  # noqa: E402

COS, SIN, PI2 = math.cos, math.sin, 2 * math.pi
NAR, SARI, MAVI, PEMBE, ZEYTIN = '#c2413b', '#e8a92e', '#2f5da8', '#ee93a5', '#7e8f45'
BD = odunc('bilim-dedektifi')
MK = odunc('matematik-kafe')


def KREM():
    return malzeme('traverten', '#e9d8b8', 0.75, r2='#f6ead2', aralik=(-3, 3), gurultu=0.05, gurultu_olcek=0.7)


# ================================================================ Sarmal
def cini(b, r0, r1, a0, a1, mal, kalin=0.10):
    """Kabuğun yüzeyine oturan tek çini: (r, a) kutupsal dilimi elipsoit üstünde, kenarı yumuşak."""
    RX, RY = 1.64, 0.96
    n = 5
    P = [(r0, a0 + (a1 - a0) * i / n) for i in range(n + 1)] + [(r1, a1 - (a1 - a0) * i / n) for i in range(n + 1)]
    v = []
    for kat in (-0.02, kalin):
        for r, a in P:
            x, z = r * COS(a), r * SIN(a)
            y = -RY * math.sqrt(max(0.0004, 1 - (r / RX) ** 2))
            N = Vector((x / RX ** 2, y / RY ** 2, z / RX ** 2)).normalized()
            v.append((x + N.x * kat, y + N.y * kat, z + N.z * kat))
    m = len(P)
    o = nesne('cini', v, [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [(i, m + i, m + (i + 1) % m, (i + 1) % m) for i in range(m)], mal, b)
    e = o.modifiers.new('p', 'BEVEL')
    e.width, e.segments, e.limit_method = 0.035, 3, 'ANGLE'
    return o


def kabuk(g, yer=(-0.42, 0, 2.02), boy=1.0):
    """Mozaik kabuk: krem derz üstünde sarmal boyunca dizili çiniler (nar, altın, kobalt)."""
    b = bos('kabuk', g, yer)
    b.scale = (boy,) * 3
    DERZ = malzeme('derz', '#f3e6c8', 0.8)
    kure('kab', (0, 0, 0), (1.62, 0.94, 1.62), DERZ, b, seg=70, hal=46)
    kure('agizk', (0.95, 0.0, -1.05), (0.60, 0.78, 0.36), DERZ, b, seg=36, hal=22)
    R = [malzeme('c1', '#b8322f', 0.16, kaplama=0.9, r2='#dd5a4a', aralik=(-1.6, 1.6)), malzeme('c2', '#e39a1c', 0.16, kaplama=0.9, r2='#ffcb55', aralik=(-1.6, 1.6)),
         malzeme('c3', '#23509c', 0.16, kaplama=0.9, r2='#4a82d8', aralik=(-1.6, 1.6)), malzeme('c4', '#1f8f86', 0.16, kaplama=0.9, r2='#49bfb2', aralik=(-1.6, 1.6))]
    tur, i, a = 2.75, 0, 0.55 - PI2 * 0.42
    son = 0.55 + PI2 * tur
    dis = lambda q: min(1.585, 1.60 * (1 - q / (tur + 0.32)) ** 0.92)   # sarmal: q tur sonra dış yarıçap
    while a < son:
        q = (a - 0.55) / PI2
        r1, r0 = dis(q), dis(q + 1) if q + 1 < tur + 0.32 else 0.0
        orta = max(0.2, (r0 + r1) / 2)
        da = min(1.2, 0.50 / orta)
        r1b, r0b = dis(q + da / PI2 / 2), (dis(q + 1 + da / PI2 / 2) if q + 1 + da / PI2 / 2 < tur + 0.32 else 0.05)
        cini(b, r0b + 0.055, r1b - 0.02, a + 0.045 / orta, a + da - 0.045 / orta, R[(i // 4) % 4])
        a += da
        i += 1
    return b


def sarmal(goz='acik', agiz='gulus', sap=0.0, egil=0.0, uza=0.0, bak=(0.25, 0.0), dalga=None, g=None):
    """Usta salyangoz. sap: göz saplarının yana açılması, egil: başın öne eğilmesi, uza: boynun uzaması, dalga: sürünme evresi 0..1."""
    g = g or C.KOK
    G = malzeme('govde', '#a9bd5c', 0.5, kaplama=0.35, r2='#dbe59a', aralik=(0, 2.6), sss=0.12)
    KARIN = malzeme('karin', '#f1e3b0', 0.55, sss=0.12)
    hz = (lambda x: 0.0) if dalga is None else (lambda x: 0.10 * math.sin(PI2 * (x / 1.9 - dalga)))
    bx, bz = 2.45 + 0.35 * egil, 2.15 + uza - 0.35 * egil
    boru('govde', [(-3.05, 0, 0.12), (-2.0, 0, 0.38 + hz(-2.0)), (-0.9, 0, 0.50 + hz(-0.9)), (0.3, 0, 0.52 + hz(0.3)), (1.6, 0, 0.55 + hz(1.6)), (bx - 0.10, 0, 1.25), (bx, 0, bz)],
         (0.05, 0.46, 0.60, 0.62, 0.60, 0.54, 0.52), G, g, n=84, seg=30)
    boru('taban', [(-2.9, -0.16, 0.08), (-1.0, -0.20, 0.14), (0.8, -0.20, 0.14), (1.9, -0.18, 0.22)], (0.04, 0.42, 0.46, 0.30), KARIN, g, n=40, seg=24)
    kure('kafa', (bx + 0.08, 0, bz + 0.12), (0.70, 0.66, 0.64), G, g, seg=40, hal=28)
    kabuk(g, yer=(-0.42, 0, 2.02 + 0.5 * hz(-0.4)))
    # göz sapları: ikisi de bize yakın dursun
    for s, y, dx in ((-1, -0.30, 0.30 + sap), (1, 0.24, -0.42 - sap)):
        ux, uz = bx + 0.10 + dx * 1.25, bz + 1.42 - 0.12 * abs(sap)
        boru('sap', [(bx + 0.05 + dx * 0.45, y, bz + 0.45), (bx + 0.06 + dx * 0.9, y * 1.2, bz + 0.95), (ux, y * 1.4, uz)], (0.15, 0.12, 0.12), G, g, n=16, seg=14)
        r = 0.40
        if goz == 'acik':
            BD.goz(ux, y * 1.4 - 0.06, uz + 0.24, r, g, bak=bak[0])
        elif goz == 'yukari':
            BD.goz(ux, y * 1.4 - 0.06, uz + 0.24, r, g, bak=0.18)
        elif goz == 'buyuk':
            BD.goz(ux, y * 1.4 - 0.06, uz + 0.26, r * 1.18, g, bak=bak[0])
        else:                                                         # kapalı: göz kapağı + yay (kirp düz, mutlu yukarı kıvrık)
            kure('kapak', (ux, y * 1.4 - 0.06, uz + 0.24), (r, r * 0.66, r * 1.05), G, g, seg=36, hal=24)
            k = 1 if goz == 'mutlu' else -1
            boru('yay', [(ux - r * 0.62, y * 1.4 - 0.06 - r * 0.60, uz + 0.24 - k * r * 0.18), (ux, y * 1.4 - 0.06 - r * 0.74, uz + 0.24 + k * r * 0.24), (ux + r * 0.62, y * 1.4 - 0.06 - r * 0.60, uz + 0.24 - k * r * 0.18)], (0.05, 0.065, 0.05), BD.SIYAH(), g, n=18, seg=8)
    yx, yz = bx + 0.22, bz + 0.02
    if agiz == 'gulus':
        BD.gulus(yx, -0.64, yz, 0.27, g, 0.20)
    elif agiz == 'kahkaha':
        kure('agiz', (yx, -0.55, yz - 0.04), (0.30, 0.12, 0.25), malzeme('agizic', '#7a2230', 0.6), g, sekil=lambda x, y, z: (x, y, min(z, 0.30)), seg=30, hal=20)
        kure('dil', (yx, -0.61, yz - 0.18), (0.17, 0.07, 0.10), malzeme('dil', '#ee7d8c', 0.5), g, seg=18, hal=12)
    else:
        kure('o', (yx, -0.61, yz - 0.03), (0.11, 0.06, 0.13), malzeme('agizic', '#7a2230', 0.6), g, seg=20, hal=14)
    kure('al', (bx - 0.24, -0.57, yz - 0.02), (0.15, 0.05, 0.10), PEMBE_(), g, seg=16, hal=10)
    # usta önlüğü yerine boyundaki kobalt fular
    F = malzeme('fular', '#2f5da8', 0.7, r2='#5b8ad6', aralik=(-0.4, 0.4))
    boru('fular', [(bx + 0.52 * COS(a), 0.56 * SIN(a), bz - 0.52 + 0.05 * COS(a)) for a in [PI2 * i / 12 for i in range(13)]], [0.13] * 13, F, g, n=60, seg=12)
    kure('dugum', (bx + 0.30, -0.56, bz - 0.55), (0.17, 0.12, 0.15), F, g, seg=20, hal=14)
    for a in (-24, 22):
        kure('uc', (bx + 0.30 + 0.16 * SIN(math.radians(a)), -0.60, bz - 0.80), (0.12, 0.05, 0.25), F, g, rot=(0, -a, 0), seg=20, hal=14)


def PEMBE_():
    return malzeme('allik', '#f0988f', 0.6)


def cek_sarmal(ad, kat=5.8, **a):
    def f():
        C.KOK.rotation_euler = (0, 0, math.radians(10))
        sarmal(**a)
        cekim(ad, 74, 60, 33, 57, kat, 10)
    return f


# ================================================================ mozaik taşları (üstten; beyaz)
def ust_isik(k=1.0):
    """Tepeden bakınca üç güneş üst üste biner: kısılmazsa taşlar ve kum bembeyaz çıkar."""
    return isik_ayari(0.80 * k, 0.36 * k, 0.24 * k, 0.74 * k)


def ustten(ad, gen, yuk, kat, k=1.0):
    geri = ust_isik(k)
    cekim(ad, gen, yuk, gen / 2, yuk / 2, kat, 90)
    geri()


def TAS():
    return malzeme('tasb', '#f4f4f4', 0.20, kaplama=0.8, gurultu=0.035, gurultu_olcek=0.6)


def cokgen(P, kalin, mal, pah=0.22, z=0.0, eb=None):
    """(x, y) çokgeni, yukarı doğru kalın; üst kenarı yuvarlak."""
    n = len(P)
    v = [(x, y, z) for x, y in P] + [(x, y, z + kalin) for x, y in P]
    o = nesne('taş', v, [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mal, eb or C.KOK)
    o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons))
    e = o.modifiers.new('p', 'BEVEL')
    e.width, e.segments, e.limit_method, e.angle_limit = pah, 5, 'ANGLE', math.radians(25)
    return o


TASLAR = [  # 60 px'lik yuvada kırık çini parçaları; aralarında ince derz
    [[(-2.72, -2.60), (2.60, -2.74), (2.74, 2.55), (1.10, 2.72), (-2.66, 2.68)]],
    [[(-2.70, -2.72), (0.52, -2.70), (-0.42, 2.72), (-2.72, 2.60)], [(0.86, -2.70), (2.72, -2.62), (2.66, 2.70), (-0.06, 2.72)]],
    [[(-2.72, -0.10), (2.70, -0.72), (2.70, 2.66), (-2.62, 2.72)], [(-2.70, -2.66), (0.05, -2.72), (0.42, -0.78), (-2.70, -0.44)], [(0.40, -2.72), (2.70, -2.64), (2.72, -1.04), (0.75, -0.84)]],
    [[(-2.70, -2.70), (2.72, -2.66), (2.70, 0.92), (0.90, 2.70), (-2.70, 2.66)], [(2.72, 1.38), (2.62, 2.70), (1.36, 2.70)]],
]


def tas_(i):
    rnd = random.Random(i)
    for P in TASLAR[i]:
        o = cokgen(P, 0.75, TAS(), 0.26, z=0.0)
        o.rotation_euler = (math.radians(rnd.uniform(-5, 5)), math.radians(rnd.uniform(-5, 5)), 0)
    ustten(f'tas_{i}', 60, 60, 3, 0.98)


def krem_(i):
    rnd = random.Random(20 + i)
    q = lambda: rnd.uniform(2.62, 2.80)
    M = malzeme('kremtas', '#e6d3ae', 0.8, gurultu=0.06, gurultu_olcek=0.55)
    P = [(-q(), -q()), (q(), -q()), (q(), q()), (-q(), q())]
    cokgen(P, 0.45, M, 0.16)
    for _ in range(3 + i):                                            # traverten gözenekleri
        kure('g', (rnd.uniform(-1.9, 1.9), rnd.uniform(-1.9, 1.9), 0.45), (rnd.uniform(0.12, 0.34), rnd.uniform(0.05, 0.10), 0.03), malzeme('gozenek', '#c9b081', 0.9), C.KOK, rot=(0, 0, rnd.uniform(-20, 20)), seg=14, hal=8)
    ustten(f'krem_{i}', 60, 60, 3)


def kum_(i):
    """Boş yuva: krem kenarlı, içi ince kumlu çukur. Yazı kodla üstüne yazılır."""
    rnd = random.Random(40 + i)
    K, S = malzeme('yuvakenar', '#d9c295', 0.85, gurultu=0.04, gurultu_olcek=0.8), malzeme('kumic', '#efdcb4', 0.95, gurultu=0.07, gurultu_olcek=2.6)
    kutu('dip', (0, 0, -0.55), (6.4, 6.4, 0.5), S, pah=0.02)
    for x, y, w, h in ((0, 2.95, 6.3, 0.34), (0, -2.95, 6.3, 0.34), (2.95, 0, 0.34, 5.6), (-2.95, 0, 0.34, 5.6)):
        kutu('kenar', (x, y, -0.05), (w, h, 0.62), K, pah=0.12)
    for _ in range(26):
        kure('t', (rnd.uniform(-2.5, 2.5), rnd.uniform(-2.5, 2.5), -0.29), rnd.uniform(0.03, 0.07), malzeme('tane', '#d3b67e', 0.9), C.KOK, seg=8, hal=6)
    ustten(f'kum_{i}', 60, 60, 3)


# ================================================================ kâse
def KASE():
    return malzeme('kasetas', '#cdb48a', 0.8, r2='#efdfbe', aralik=(0, 2.6), gurultu=0.05, gurultu_olcek=0.9)


def kase_govde(delik=False):
    o = MK.dondur('kase', [(0.3, 0.0), (1.9, 0.02), (2.2, 0.22), (3.35, 1.35), (3.85, 2.55), (3.92, 2.80), (3.70, 2.86), (3.48, 2.62), (2.9, 1.5), (1.6, 0.75), (0.2, 0.62)], KASE(), n=80)
    serit = [malzeme('s1', NAR, 0.2, kaplama=0.8), malzeme('s2', SARI, 0.2, kaplama=0.8), malzeme('s3', MAVI, 0.2, kaplama=0.8)]
    P = [o]
    for i in range(33):                                               # ağız altında küçük çini kuşağı
        a = PI2 * (i + 0.5) / 33
        d = bos('d', C.KOK, (3.80 * COS(a), 3.80 * SIN(a), 2.30), (0, 0, math.degrees(a)))
        P.append(kutu('c', (0, 0, 0), (0.16, 0.56, 0.42), serit[i % 3], d, pah=0.05, rot=(0, -22, 0)))
    if delik:
        for q in P:
            q.is_holdout = True
    return P


def kase():
    kase_govde()
    geri = isik_ayari(0.78, 0.6, 0.5, 0.8)
    cekim('kase', 100, 84, 50, 66, 3.4, 34)
    geri()


def kase_tas(ad, n, z, r):
    """Kâsenin içindeki kırık taş yığını (beyaz); kâse önünü örter."""
    kase_govde(True)
    rnd = random.Random(n)
    for i in range(n):
        q = r * math.sqrt((i + 0.5) / n)
        a = i * 2.399963
        k = rnd.uniform(0.62, 0.92)
        P = [(k * rnd.uniform(0.8, 1.1) * COS(t), k * rnd.uniform(0.8, 1.1) * SIN(t)) for t in (0.6, 1.9, 3.2, 4.1, 5.4)]
        o = cokgen(P, 0.42, TAS(), 0.12)
        o.location = (q * COS(a), q * SIN(a), z + 0.95 * (1 - (q / r) ** 2) * (1 if n > 14 else 0.4) + rnd.uniform(-0.1, 0.1))
        o.rotation_euler = (rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), rnd.uniform(0, 6))
    geri = isik_ayari(0.80, 0.42, 0.30, 0.55)
    cekim(ad, 100, 84, 50, 66, 3.4, 34)
    geri()


# ================================================================ pano, avlu
def cerceve():
    """Pano çerçevesi, dokuz parçaya bölünüp gerilir: köşeler 44 px. İçi boş."""
    T, K = malzeme('cerc', '#dcc497', 0.75, gurultu=0.05, gurultu_olcek=0.35), malzeme('cercic', '#c9ad7c', 0.8)
    for x, y, w, h in ((0, 10.7, 24, 2.6), (0, -10.7, 24, 2.6), (10.7, 0, 2.6, 18.9), (-10.7, 0, 2.6, 18.9)):
        kutu('dis', (x, y, 0.55), (w, h, 1.1), T, pah=0.34)
    for x, y, w, h in ((0, 9.7, 19.4, 0.5), (0, -9.7, 19.4, 0.5), (9.7, 0, 0.5, 18.8), (-9.7, 0, 0.5, 18.8)):
        kutu('ic', (x, y, 0.35), (w, h, 0.5), K, pah=0.12)
    M = malzeme('cmavi', MAVI, 0.2, kaplama=0.8)
    for x, y, w, h in ((0, 10.8, 17.6, 0.55), (0, -10.8, 17.6, 0.55), (10.8, 0, 0.55, 17.6), (-10.8, 0, 0.55, 17.6)):
        kutu('serit', (x, y, 1.06), (w, h, 0.2), M, pah=0.05)
    for sx in (-1, 1):
        for sy in (-1, 1):                                            # köşe gülü: dört yaprak, ortada altın
            for i in range(4):
                a = PI2 * i / 4 + PI2 / 8
                cokgen([(sx * 10.7 + 0.18 * COS(a) + 0.80 * COS(a + t), sy * 10.7 + 0.18 * SIN(a) + 0.80 * SIN(a + t)) for t in (-0.62, 0.0, 0.62)] + [(sx * 10.7 + 0.16 * COS(a), sy * 10.7 + 0.16 * SIN(a))], 0.22, malzeme('cnar', NAR, 0.2, kaplama=0.8), 0.05, z=1.02)
            kure('orta', (sx * 10.7, sy * 10.7, 1.16), (0.24, 0.24, 0.12), malzeme('csari', SARI, 0.2, kaplama=0.8), C.KOK, seg=20, hal=12)
    ustten('cerceve', 240, 240, 2, 1.05)


def zemin():
    """Avlunun taş döşemesi (hem oyun hem avlu ekranının zemini): iri, sakin traverten levhalar."""
    rnd = random.Random(4)
    n, b = 15, 7.6
    dolu = set()
    kutu('derz', (0, 0, -0.6), (n * b + 4, n * b + 4, 0.6), malzeme('zderz', '#e2cda2', 0.95), pah=0.01)
    R = [malzeme(f'z{i}', r, 0.85, gurultu=0.035, gurultu_olcek=0.25) for i, r in enumerate(('#ecdcbb', '#e6d4b0', '#f0e2c5', '#e9d5ae'))]
    for j in range(n):
        for i in range(n):
            if (i, j) in dolu:
                continue
            w, h = rnd.choice(((1, 1), (2, 1), (1, 2), (2, 2), (2, 1)))
            while w > 1 and (i + w > n or any((i + k, j) in dolu for k in range(w))):
                w -= 1
            h = min(h, n - j)
            dolu |= {(i + p, j + q) for p in range(w) for q in range(h)}
            x, y = (i + w / 2 - n / 2) * b, (j + h / 2 - n / 2) * b
            kutu('tas', (x, y, 0.0), (w * b - 0.30, h * b - 0.30, 0.36 + rnd.uniform(-0.05, 0.05)), rnd.choice(R), pah=0.14, rot=(rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25), 0))
            for _ in range(rnd.randint(0, 2)):
                kure('g', (x + rnd.uniform(-0.35, 0.35) * w * b, y + rnd.uniform(-0.35, 0.35) * h * b, 0.24), (rnd.uniform(0.2, 0.7), rnd.uniform(0.05, 0.12), 0.03), malzeme('zg', '#d8c194', 0.95), C.KOK, rot=(0, 0, rnd.uniform(-15, 15)), seg=12, hal=6)
    ustten('zemin', 1120, 1120, 1.25, 1.02)


def su_malzemesi():
    """Havuz suyu: turkuazdan maviye, üstünde açık ışık ağı."""
    import bpy
    m = malzeme('havuzsu', '#4fb6cf', 0.25, kaplama=0.4)
    nt = m.node_tree
    if nt.nodes.get('ag'):
        return m
    g, v, r, mx = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeTexVoronoi'), nt.nodes.new('ShaderNodeValToRGB'), nt.nodes.new('ShaderNodeTexNoise')
    v.name, v.feature = 'ag', 'DISTANCE_TO_EDGE'
    v.inputs['Scale'].default_value = 0.17
    mx.inputs['Scale'].default_value = 0.25
    ek = nt.nodes.new('ShaderNodeVectorMath')
    ek.operation = 'MULTIPLY_ADD'
    ek.inputs[1].default_value = (3.2, 3.2, 0)
    nt.links.new(g.outputs['Position'], mx.inputs['Vector'])
    nt.links.new(mx.outputs['Color'], ek.inputs[0])
    nt.links.new(g.outputs['Position'], ek.inputs[2])
    nt.links.new(ek.outputs[0], v.inputs['Vector'])
    e = r.color_ramp.elements
    from arac import renk
    e[0].position, e[0].color = 0.0, renk('#a5e0ea')
    e[1].position, e[1].color = 0.16, renk('#6fc7d8')
    son = r.color_ramp.elements.new(0.42)
    son.color = renk('#55b2d0')
    nt.links.new(v.outputs['Distance'], r.inputs[0])
    nt.links.new(r.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def bolum_havuz():
    kutu('su', (0, 0, -0.5), (90, 42, 0.5), su_malzemesi(), pah=0.01)
    ustten('bolum_havuz', 840, 350, 1.2, 1.0)


def bolum_cesme():
    """Pişmiş toprak karolar, çaprazlama; aralarda küçük kobalt kareler."""
    rnd = random.Random(8)
    kutu('derz', (0, 0, -0.6), (90, 42, 0.6), malzeme('tderz', '#e6cfa6', 0.95), pah=0.01)
    R = [malzeme(f't{i}', r, 0.8, gurultu=0.05, gurultu_olcek=0.4) for i, r in enumerate(('#dc9a72', '#d58f66', '#e2a57e', '#cf8960'))]
    b = 6.2
    for i in range(-14, 15):
        for j in range(-14, 15):
            x, y = (i + j) * b / math.sqrt(2) / 1.0, (i - j) * b / math.sqrt(2)
            if abs(x) > 48 or abs(y) > 24:
                continue
            kutu('karo', (x, y, 0), (b - 0.36, b - 0.36, 0.5), rnd.choice(R), pah=0.12, rot=(0, 0, 45))
    ustten('bolum_cesme', 840, 350, 1.2, 1.0)


def bolum_duvar():
    """Kireç badanalı taş duvar: sıva altından belli belirsiz taşlar."""
    rnd = random.Random(12)
    kutu('siva', (0, 0, -0.5), (90, 42, 0.5), malzeme('siva', '#f3ead8', 0.95), pah=0.01)
    R = [malzeme(f'd{i}', r, 0.92, gurultu=0.03, gurultu_olcek=0.3) for i, r in enumerate(('#f5eddd', '#efe4ce', '#f8f1e3', '#eadcc2'))]
    for j in range(8):
        x = -46 + rnd.uniform(-5, 0)
        while x < 46:
            w = rnd.uniform(6.5, 11)
            kutu('t', (x + w / 2, -18.4 + j * 5.2, -0.16), (w - 0.5, 4.7, 0.42), rnd.choice(R), pah=0.20)
            x += w
    ustten('bolum_duvar', 840, 350, 1.2, 0.98)


def bolum_yol():
    """Çakıl taşı yol."""
    rnd = random.Random(16)
    kutu('kum', (0, 0, -0.9), (90, 42, 0.5), malzeme('ykum', '#cdb588', 0.95), pah=0.01)
    R = [malzeme(f'y{i}', r, 0.7, gurultu=0.04, gurultu_olcek=0.5) for i, r in enumerate(('#d8c8a6', '#c9b893', '#e3d6ba', '#bfb08f', '#cfc3ac', '#d9bfa0'))]
    b = 2.9
    for j in range(-8, 9):
        for i in range(-17, 18):
            x, y = (i + 0.5 * (j % 2)) * b + rnd.uniform(-0.4, 0.4), j * b * 0.88 + rnd.uniform(-0.35, 0.35)
            kure('c', (x, y, -0.5), (b * rnd.uniform(0.46, 0.56), b * rnd.uniform(0.38, 0.47), 0.62), rnd.choice(R), C.KOK, rot=(0, 0, rnd.uniform(-60, 60)), seg=22, hal=12)
    ustten('bolum_yol', 840, 350, 1.2, 1.0)


def yer_(ad, taban, renkler):
    """Avludaki resim yeri: kare çerçeve (140 px, içi 108 px boş), çevresinde küçük çiniler."""
    T = malzeme('yt' + ad, taban, 0.75, gurultu=0.05, gurultu_olcek=0.5)
    for x, y, w, h in ((0, 6.2, 14, 1.6), (0, -6.2, 14, 1.6), (6.2, 0, 1.6, 10.85), (-6.2, 0, 1.6, 10.85)):
        kutu('c', (x, y, 0.4), (w, h, 0.8), T, pah=0.26)
    n, u = 8, 12.4 / 8
    for k in range(4):
        for i in range(n):
            t = -6.2 + u * i
            x, y = ((t, 6.2), (6.2, -t), (-t, -6.2), (-6.2, t))[k]
            kutu('cini', (x, y, 0.84), (1.12, 1.12, 0.26), malzeme(f'yc{renkler[i % len(renkler)]}', renkler[i % len(renkler)], 0.18, kaplama=0.85), pah=0.10)
    ustten('yer_' + ad, 140, 140, 2.4, 1.0)


# ================================================================ süs
def yaprak(yer, boy, rot, mal, en=0.42):
    d = bos('yd', C.KOK, yer, rot)
    kure('yaprak', (boy / 2, 0, 0), (boy / 2, boy * en / 2, boy * 0.05), mal, d, sekil=lambda x, y, z: (x, y * (1 - 0.55 * x * x) * (1 if x < 0 else 1 - 0.40 * x), z + 0.8 * y * y - 0.35 * x * x), seg=22, hal=14)


def YES(k=0):
    return malzeme(f'yes{k}', ('#5f8a3c', '#789a44', '#4c7a3a')[k], 0.6, r2=('#8fb556', '#a5c063', '#74a04e')[k], eksen='x', aralik=(-1, 1), sss=0.08)


def sus_cesme():
    TT, SU = KASE(), malzeme('csu', '#6fcbdc', 0.12, kaplama=0.8, r2='#c8f0f4', aralik=(-0.3, 0.8))
    MK.dondur('havza', [(0.4, 0.0), (5.0, 0.0), (5.5, 0.4), (5.7, 1.7), (5.5, 2.1), (5.0, 2.0), (4.7, 1.2), (0.3, 1.1)], TT, n=90)
    MK.dondur('su', [(0.02, 1.62), (4.85, 1.62), (4.80, 1.5), (0.02, 1.5)], SU, n=70)
    for i in range(24):
        a = PI2 * i / 24
        d = bos('d', C.KOK, (5.64 * COS(a), 5.64 * SIN(a), 1.05), (0, 0, math.degrees(a)))
        kutu('c', (0, 0, 0), (0.2, 1.05, 0.72), malzeme('cc' + str(i % 3), (NAR, SARI, MAVI)[i % 3], 0.2, kaplama=0.8), d, pah=0.08, rot=(0, -8, 0))
    MK.dondur('ayak', [(0.9, 1.4), (0.7, 2.2), (0.55, 4.2), (0.8, 5.0), (2.5, 5.7), (2.7, 6.15), (2.4, 6.2), (0.4, 5.6)], TT, n=60)
    MK.dondur('su2', [(0.02, 6.0), (2.3, 6.0), (2.2, 5.8), (0.02, 5.8)], SU, n=50)
    kure('topuz', (0, 0, 6.7), (0.55, 0.55, 0.8), TT, C.KOK)
    F = malzeme('fsu', '#bfeef5', 0.1, kaplama=0.9, isima=0.25)
    for i in range(8):
        a = PI2 * i / 8 + 0.2
        boru('f', [(0.2 * COS(a), 0.2 * SIN(a), 7.2), (0.9 * COS(a), 0.9 * SIN(a), 8.6), (2.6 * COS(a), 2.6 * SIN(a), 7.4), (3.7 * COS(a), 3.7 * SIN(a), 1.8)], (0.10, 0.13, 0.13, 0.10), F, C.KOK, n=26, seg=8)
        kure('kopuk', (3.7 * COS(a), 3.7 * SIN(a), 1.7), (0.55, 0.55, 0.16), F, C.KOK, seg=18, hal=10)
    geri = isik_ayari(0.85, 0.7, 0.6, 0.85)
    cekim('sus_cesme', 130, 130, 65, 98, 2.6, 32)
    geri()


def nar_meyve(x, y, z, r, rot=0):
    d = bos('nar', C.KOK, (x, y, z), (0, rot, 0))
    N = malzeme('nar', '#b3282f', 0.35, kaplama=0.5, r2='#ec6b4d', aralik=(-1.2, 1.4))
    kure('nar', (0, 0, 0), (r, r, r * 0.94), N, d, sekil=lambda a, b, c: (a * (1 + 0.03 * COS(6 * math.atan2(b, a))), b * (1 + 0.03 * COS(6 * math.atan2(b, a))), c), seg=60, hal=36)
    for i in range(6):
        a = PI2 * i / 6
        kure('tac', (0.24 * r * COS(a), 0.24 * r * SIN(a), -r * 1.05), (0.12 * r, 0.12 * r, 0.26 * r), N, d, rot=(18 * SIN(a), -18 * COS(a), 0), seg=16, hal=12)


def sus_nar():
    D = malzeme('dal', '#7c5a35', 0.85, r2='#a57c4c', aralik=(-2, 2))
    boru('dal', [(10.0, 0, 5.2), (5.0, 0, 4.4), (-0.5, 0, 3.4), (-5.5, 0, 3.6), (-9.0, 0, 2.6)], (0.42, 0.36, 0.28, 0.2, 0.08), D, C.KOK, n=50, seg=14)
    boru('dal2', [(2.0, 0, 3.9), (0.2, -0.3, 1.8), (-1.4, -0.4, 0.6)], (0.24, 0.18, 0.08), D, C.KOK, n=24, seg=12)
    rnd = random.Random(3)
    for i in range(30):
        u = i / 29
        x = 8.5 - 17 * u
        z = 4.9 - 2.0 * u + 0.5 * SIN(5 * u)
        s = -1 if i % 2 else 1
        yaprak((x, rnd.uniform(-0.6, 0.5), z), rnd.uniform(2.1, 3.0), (rnd.uniform(55, 100), rnd.uniform(-18, 18) + (s * 52 if s > 0 else 125), 0), YES(i % 3), 0.52)
    nar_meyve(3.4, -0.8, 0.9, 1.75, -8)
    nar_meyve(-3.6, -0.6, 0.6, 1.5, 10)
    boru('s1', [(3.4, -0.4, 4.0), (3.4, -0.7, 2.6)], (0.12, 0.12), D, C.KOK, n=8, seg=8)
    boru('s2', [(-3.7, -0.2, 3.5), (-3.6, -0.5, 2.2)], (0.10, 0.10), D, C.KOK, n=8, seg=8)
    geri = isik_ayari(0.9, 0.8, 0.7, 0.9)
    cekim('sus_nar', 200, 110, 100, 86, 2.4, 8)
    geri()


def sus_sarmasik():
    """Üst köşeden sarkan sarmaşık; sol köşe için, sağa kodla aynalanır."""
    D = malzeme('dal', '#7c5a35', 0.85, r2='#a57c4c', aralik=(-2, 2))
    rnd = random.Random(6)
    for uz, x0 in ((9.5, 1.2), (6.6, 4.4), (4.4, 7.6), (7.6, -1.6), (3.0, 10.8), (2.0, 13.6)):
        N = [(x0 + 0.5 * SIN(1.6 * k + x0), 0, 9.6 - uz * k / 5) for k in range(6)]
        boru('d', N, [0.13 - 0.015 * k for k in range(6)], D, C.KOK, n=30, seg=8)
        for k in range(int(uz * 2.1)):
            u = (k + 0.4) / (uz * 2.1)
            s = 1 if k % 2 else -1
            yaprak((x0 + 0.5 * SIN(1.6 * u * 5 + x0), rnd.uniform(-0.5, 0.3), 9.6 - uz * u), rnd.uniform(1.6, 2.2) * (1 - 0.35 * u), (rnd.uniform(55, 105), 90 + s * rnd.uniform(28, 62), 0), YES(k % 3), 0.74)
    geri = isik_ayari(0.9, 0.8, 0.7, 0.9)
    cekim('sus_sarmasik', 190, 110, 30, 102, 2.3, 8)
    geri()


def seki():
    """Kâselerin durduğu taş seki; ortası gerilir (iki uç 40 px)."""
    T, K = malzeme('sekiust', '#dfc99e', 0.8, r2='#f3e6ca', aralik=(1.0, 3.0), gurultu=0.04, gurultu_olcek=0.4), malzeme('sekialt', '#bda273', 0.85, r2='#d6bd8f', aralik=(0, 2.4))
    kutu('alt', (0, 0.4, 1.0), (29.0, 5.0, 2.2), K, pah=0.25)
    kutu('ust', (0, 0, 2.5), (31.0, 6.4, 1.0), T, pah=0.36)
    geri = isik_ayari(0.8, 0.6, 0.5, 0.8)
    cekim('seki', 320, 70, 160, 60, 2, 34)
    geri()


ISLER = [
    ('sarmal_dur', cek_sarmal('sarmal_dur')),
    ('sarmal_kirp', cek_sarmal('sarmal_kirp', goz='kapali')),
    ('sarmal_mutlu', cek_sarmal('sarmal_mutlu', goz='mutlu', agiz='kahkaha', uza=0.30, sap=0.12)),
    ('sarmal_sasir', cek_sarmal('sarmal_sasir', goz='buyuk', agiz='o', uza=0.18, sap=0.10)),
    ('sarmal_goster', cek_sarmal('sarmal_goster', egil=0.9, bak=(0.42, 0))),
    ('sarmal_dusun', cek_sarmal('sarmal_dusun', goz='yukari', agiz='gulus', sap=-0.12, uza=0.05)),
    *[(f'sarmal_kay_{i}', cek_sarmal(f'sarmal_kay_{i}', 3.6, goz='mutlu' if i == 3 else 'acik', agiz='gulus', dalga=i / 4, egil=0.35, uza=0.05 * (i % 2))) for i in range(4)],
    *[(f'tas_{i}', lambda i=i: tas_(i)) for i in range(4)],
    *[(f'krem_{i}', lambda i=i: krem_(i)) for i in range(3)],
    *[(f'kum_{i}', lambda i=i: kum_(i)) for i in range(2)],
    ('kase', kase),
    ('kase_dolu', lambda: kase_tas('kase_dolu', 30, 1.75, 3.0)),
    ('kase_az', lambda: kase_tas('kase_az', 9, 1.25, 1.9)),
    ('cerceve', cerceve), ('zemin', zemin),
    ('bolum_havuz', bolum_havuz), ('bolum_cesme', bolum_cesme), ('bolum_duvar', bolum_duvar), ('bolum_yol', bolum_yol),
    ('yer_havuz', lambda: yer_('havuz', '#e9dcc0', ('#2f5da8', '#4aa9c4'))), ('yer_cesme', lambda: yer_('cesme', '#f0e2c4', ('#e8a92e', '#f3e7cf'))),
    ('yer_duvar', lambda: yer_('duvar', '#d9c197', ('#c2413b', '#f3e7cf'))), ('yer_yol', lambda: yer_('yol', '#e6d6b2', ('#7e8f45', '#e8a92e'))),
    ('sus_cesme', sus_cesme), ('sus_nar', sus_nar), ('sus_sarmasik', sus_sarmasik), ('seki', seki),
]
calistir(ISLER)
