"""Bilgi Madencisi: baretli Zıp ile çıkrık, pençe, cevap taşları, mücevherler, toprak kesiti ve yer altı süsleri (bkz. arac.py)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

TAHTA = lambda: malzeme('tahta', '#d39a58', 0.65, gurultu=0.12, gurultu_olcek=1.2)
TAHTA2 = lambda: malzeme('tahta2', '#a56a35', 0.7, gurultu=0.12, gurultu_olcek=1.2)
CELIK = lambda: malzeme('celik', '#c3ced8', 0.22, kaplama=0.8, metal=0.45)
KIRMIZI = lambda: malzeme('kirmizi', '#e4472e', 0.3, kaplama=0.7)
IP = lambda: malzeme('ip', '#f0d79b', 0.85)
PARLAK = lambda: malzeme('parlak', '#fff6c8', 0.2, isima=2.2)


def halka(ad, r, kalin, mal, eb, yer=(0, 0, 0), eksen='y', n=40):
    P = [(r * math.cos(6.2832 * i / n), r * math.sin(6.2832 * i / n)) for i in range(n + 1)]
    pts = [(yer[0] + a, yer[1], yer[2] + b) if eksen == 'y' else (yer[0] + a, yer[1] + b, yer[2]) for a, b in P]
    return boru(ad, pts, [kalin] * (n + 1), mal, eb, n=n * 2, seg=12)


def disk(ad, r, kalin, mal, eb=None, y=0.0, yer=(0, 0), pah=0.06, n=48):
    return levha(ad, [(r * math.cos(6.2832 * k / n), r * math.sin(6.2832 * k / n)) for k in range(n)], kalin, mal, eb or C.KOK, y=y, pah=pah, yer=yer)


def baret(kok):
    """Sarı maden bareti ve feneri; başın ölçüsünü modelden okur."""
    bpy.context.view_layer.update()
    kafa = max((o for o in kok.children_recursive if o.type == 'MESH' and o.name.startswith(('kafa', 'bas'))), key=lambda o: o.dimensions.x * o.dimensions.z)
    V = [kafa.matrix_world @ Vector(c) for c in kafa.bound_box]
    ust, mx, my = max(v.z for v in V), sum(v.x for v in V) / 8, sum(v.y for v in V) / 8
    r = (max(v.x for v in V) - min(v.x for v in V)) / 2
    yon = math.degrees(kok.matrix_world.to_euler().z) if abs(kok.matrix_world.to_euler().z) > 1e-3 else K.DONUK
    d = bos('baret', C.KOK, (mx, my, ust - 0.44), (0, 5, yon))
    S = malzeme('baret', '#ffc21f', 0.22, kaplama=0.9)
    kure('kenar', (0.10 * r, 0, 0.02), (r * 0.96, r * 0.92, 0.13), S, d, seg=56, hal=16)
    kure('kubbe', (0, 0, 0.0), (r * 0.78, r * 0.78, 0.98), S, d, sekil=lambda x, y, z: (x, y, max(0, z)), seg=56, hal=32)
    for s in (-0.30, 0, 0.30):
        boru('sirt', [(r * 0.76 * math.cos(t), s * r, 0.02 + 1.0 * math.sin(t) * math.sqrt(1 - s * s)) for t in (0.10 + 2.94 * k / 14 for k in range(15))], [0.09] * 15, S, d, n=40, seg=10)
    f = bos('fener', d, (r * 0.76, 0, 0.42), (0, 0, 0))
    kure('govde', (0.05, 0, 0), (0.22, 0.34, 0.34), malzeme('gri', '#5a6672', 0.35, kaplama=0.5), f, seg=28, hal=20)
    kure('isik', (0.20, 0, 0), (0.12, 0.25, 0.25), PARLAK(), f, seg=24, hal=16)


# ---------------------------------------------------------------- çıkrık: 8 kare, kol bir tur
def cikrik(i):
    def f():
        a = -2 * math.pi * i / 8
        A, B = TAHTA(), TAHTA2()
        # sahanlık
        for k in range(6):
            kutu('kalas', (-2.0, -1.55 + 0.62 * k, -0.02), (7.4, 0.58, 0.34), A if k % 2 else malzeme('tahta3', '#c48a4a', 0.65, gurultu=0.12, gurultu_olcek=1.2), pah=0.09)
        for x in (-5.0, 1.0):
            kutu('kiris', (x, 0, -0.42), (0.5, 3.6, 0.5), B, pah=0.1)
        # ayaklar ve kasnak
        for y in (-1.15, 1.15):
            for s in (-1, 1):
                boru('ayak', [(s * 0.95, y, 0.1), (0, y, 2.15)], (0.21, 0.18), B, C.KOK, n=6, seg=14)
            disk('yatak', 0.36, 0.42, malzeme('altin', '#ffc02e', 0.3, kaplama=0.7), y=y, yer=(0, 1.95))
        d = bos('tambur', C.KOK, (0, 0, 1.95), (0, -math.degrees(a), 0))
        boru('kasnak', [(0, -0.95, 0), (0, 0.95, 0)], (0.52, 0.52), A, d, n=4, seg=30)
        for y in (-0.82, 0.82):
            disk('yanak', 0.86, 0.16, B, d, y=y, pah=0.05)
        for k in range(8):
            q = 2 * math.pi * k / 8
            kure('civi', (0.68 * math.cos(q), -0.92, 0.68 * math.sin(q)), 0.07, malzeme('altin', '#ffc02e', 0.3, kaplama=0.7), d, seg=12, hal=8)
        n = 9
        boru('sarim', [(0.60 * math.cos(2 * math.pi * k / 14), -0.62 + 1.24 * k / (14 * n), 0.60 * math.sin(2 * math.pi * k / 14)) for k in range(14 * n + 1)], [0.085] * (14 * n + 1), IP(), d, n=14 * n * 2, seg=8)
        # kol
        r = 0.50
        boru('kol', [(0, -1.25, 0), (0, -1.55, 0), (r, -1.58, 0)], (0.12, 0.12, 0.11), CELIK(), d, n=12, seg=12)
        boru('tutamak', [(r, -1.55, 0), (r, -2.45, 0)], (0.17, 0.17), KIRMIZI(), d, n=4, seg=16)
        # ipin indiği makara (dayanak noktası)
        boru('inen', [(0.60, -0.10, 1.95), (0.42, -1.3, 0.9), (0.0, -1.95, 0.1)], (0.085, 0.085, 0.085), IP(), C.KOK, n=20, seg=10)
        disk('makara', 0.40, 0.34, CELIK(), y=-1.95, yer=(0, -0.05))
        disk('gobek', 0.17, 0.46, KIRMIZI(), y=-1.95, yer=(0, -0.05))
        # Zıp: elleri tutamakta
        P = K.kareler()
        hx, hz = 1.62 + r * math.cos(a), 1.78 + r * math.sin(a)
        poz = dict(P['dur_0'], agiz='gulus', egil=4 + 7 * math.cos(a), ezil=1 + 0.035 * math.sin(a), bas=(0, 5 - 4 * math.cos(a), 0), el_l=(hx, 0.42, hz), el_r=(hx, -0.16, hz), ayak_l=(0.42, 0.0, 0), ayak_r=(-0.42, 0.0, 0))
        kok = sincap('zip', poz, -10, kuyruk=0)
        kok.location = (-1.68, -1.75, 0.15)
        baret(kok)
        cekim(f'cikrik_{i}', 86, 72, 62, 58, 5, 10)
    return f


def zip_madenci(ad, poz, donuk, kazmali):
    def f():
        P = K.kareler()
        p = dict(P[poz])
        if kazmali:
            p.update(agiz='gulus', el_r=(0.75, 1.15, 1.75), el_l=(0.35, 1.30, 1.15))
        kok = sincap('zip', p, donuk)
        baret(kok)
        if kazmali:
            bpy.context.view_layer.update()
            e = [o for o in kok.children_recursive if o.name.startswith('el_r')][0].matrix_world.translation
            kazma_kur((e.x, e.y - 0.12, e.z), 0.82, 24)
        cekim(ad, 84, 88, 40, 78, 5, 10)
    return ad, f


def kazma_kur(yer, o, aci):
    d = bos('kazma', C.KOK, yer, (0, aci, 0))
    d.scale = (o, o, o)
    boru('sap', [(0, 0, -1.7), (0.03, 0, 0.4), (0, 0, 2.3)], (0.19, 0.16, 0.20), TAHTA(), d, n=12, seg=16)
    boru('demir', [(-1.75, 0, 1.45), (-1.0, 0, 2.02), (0, 0, 2.25), (1.0, 0, 2.02), (1.75, 0, 1.45)], (0.04, 0.21, 0.30, 0.21, 0.04), CELIK(), d, n=40, seg=16)
    kutu('bilezik', (0, 0, 2.18), (0.62, 0.62, 0.62), malzeme('gri', '#5a6672', 0.35, kaplama=0.5), d, pah=0.12)


# ---------------------------------------------------------------- pençe
def pence(kapali):
    def f():
        M = CELIK()
        halka('halka', 0.26, 0.08, M, C.KOK, (0, 0, -0.26))
        kure('gobek', (0, 0, -0.82), (0.44, 0.44, 0.36), KIRMIZI(), C.KOK, seg=36, hal=24)
        kure('kusak', (0, 0, -0.82), (0.47, 0.47, 0.10), malzeme('altin', '#ffc02e', 0.3, kaplama=0.7), C.KOK, seg=36, hal=12)
        ac = 1.02 if kapali else 1.18
        for q in (95, 215, 335):
            c, s = math.cos(math.radians(q)), math.sin(math.radians(q))
            T = [(0.30, -0.92), (0.95 * ac, -1.10), (1.22 * ac, -1.75), (0.98 * ac, -2.40), (0.45 if kapali else 0.72, -2.72)]
            boru('tirnak', [(r * c, r * s, z) for r, z in T], (0.14, 0.17, 0.17, 0.14, 0.04), M, C.KOK, n=36, seg=14)
        cekim('kanca_kapali' if kapali else 'kanca_acik', 32, 34, 16, 2, 7, 8)
    return f


# ---------------------------------------------------------------- cevap taşları (hepsi aynı türden: görünüş ipucu vermez)
def cevap_tasi(i):
    def f():
        rnd = random.Random(31 + i)
        D = [Vector((rnd.uniform(-1, 1), rnd.uniform(-0.5, 0.5), rnd.uniform(-1, 1))).normalized() for _ in range(11)]
        esik = [rnd.uniform(0.84, 0.93) for _ in D]

        def bicim(x, y, z):
            q = Vector((x, y, z))
            for d, e in zip(D, esik):
                t = q.dot(d)
                if t > e:
                    q -= d * (t - e) * 0.8
            return (q.x, q.y, q.z)
        o = kure('kaya', (0, 0, 0), (1.10, 0.85, 1.06), malzeme('kaya', '#857f8c', 0.8, r2='#c4bdc4', aralik=(-0.8, 1.0), gurultu=0.14, gurultu_olcek=2.2), C.KOK, sekil=bicim, seg=72, hal=48)
        m = o.modifiers.new('y', 'SMOOTH')
        m.factor, m.iterations = 0.5, 2
        kure('oyuk', (0, -0.60, -0.02), (0.91, 0.30, 0.62), malzeme('oyuk', '#6d6673', 0.8), C.KOK, seg=60, hal=36)
        kure('yuz', (0, -0.68, -0.02), (0.84, 0.28, 0.55), malzeme('yuz', '#ffeecb', 0.65), C.KOK, seg=60, hal=36)
        cekim(f'tas_{i}', 26, 26, 13, 13, 8, 4)
    return f


def kirik(i):
    def f():
        tas((0, 0, 0), (0.62, 0.5, 0.5), malzeme('kaya', '#8f8a94', 0.8, r2='#c9c3c6', aralik=(-0.5, 0.5)), 40 + i)
        cekim(f'kirik_{i}', 16, 16, 8, 8, 6, 8)
    return f


# ---------------------------------------------------------------- mücevherler
def mucevher(ad, r1, r2):
    def f():
        m = malzeme(ad, r1, 0.06, kaplama=1.0, r2=r2, aralik=(-0.9, 0.8), isima=0.04)
        n = 8
        V, F = [], []
        for rr, z in ((0.62, 0.62), (1.05, 0.18), (1.05, 0.06)):
            for k in range(n):
                q = 2 * math.pi * (k + 0.5) / n
                V.append((rr * math.cos(q), rr * math.sin(q), z))
        V += [(0, 0, -1.0), (0, 0, 0.62)]
        for k in range(n):
            q = (k + 1) % n
            F += [(k, n + k, n + q, q), (n + k, 2 * n + k, 2 * n + q, n + q), (2 * n + k, 3 * n, 2 * n + q), (3 * n + 1, k, q)]
        o = nesne('tas', V, F, m, C.KOK, duz=True)
        o.rotation_euler = (math.radians(20), math.radians(-10), math.radians(12))
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = 0.035, 2
        cekim(ad, 26, 26, 13, 13, 6, 10)
    return ad, f


def kulce():
    m = malzeme('kulce', '#f7a81a', 0.16, kaplama=0.9, r2='#ffe36a', aralik=(-0.7, 0.8), metal=0.25)
    for x, z, r, t in ((-0.42, -0.25, 0.66, 3), (0.46, -0.30, 0.60, 5), (0.04, 0.32, 0.70, 8)):
        tas((x, -0.1 * r, z), (r, r * 0.8, r * 0.85), m, t)
    cekim('altin', 26, 26, 13, 13, 6, 10)


# ---------------------------------------------------------------- toprak
def toprak():
    """Dört yanı birbirine eklenen toprak duvar karosu."""
    rnd, B = random.Random(5), 40.0
    nesne('z', [(-60, -60, -0.4), (60, -60, -0.4), (60, 60, -0.4), (-60, 60, -0.4)], [(0, 1, 2, 3)], malzeme('t0', '#a86c3c', 0.95), C.KOK, duz=True)
    MM = [malzeme('t1', '#b37745', 0.95), malzeme('t2', '#9c6235', 0.95), malzeme('t3', '#c08a57', 0.95)]
    T = [malzeme('c1', '#d3b793', 0.8), malzeme('c2', '#8a7a78', 0.8)]
    for i in range(330):
        buyuk = i < 250
        x, y = rnd.uniform(-B / 2, B / 2), rnd.uniform(-B / 2, B / 2)
        r = rnd.choice((0.7, 1.1, 1.7, 2.4)) if buyuk else rnd.uniform(0.18, 0.42)
        a, rx, ry = rnd.uniform(-25, 25), r * rnd.uniform(1.0, 1.7), r * rnd.uniform(0.6, 0.9)
        m = MM[rnd.choice((0, 0, 1, 1, 2))] if buyuk else T[i % 2]
        for kx in (-1, 0, 1):
            for ky in (-1, 0, 1):
                if abs(x + kx * B) < B / 2 + 5 and abs(y + ky * B) < B / 2 + 5:
                    kure('o', (x + kx * B, y + ky * B, -0.4), (rx, ry, r * (0.16 if buyuk else 0.7)), m, C.KOK, rot=(0, 0, a), seg=22, hal=8)
    geri = isik_ayari(0.75, 0.5, 0.25, 0.9)
    cekim('toprak', 400, 400, 0, 0, 1.3, 90)
    geri()


def cim_kenar():
    """Yüzeydeki çimen: yatayda eklenen şerit, toprağın üstüne sarkar. Dayanak: zemin çizgisi."""
    rnd, B = random.Random(9), 80.0
    CM, CM2 = malzeme('cm', '#5fb53a', 0.85, r2='#8fdc55', aralik=(-3.2, 0.6)), malzeme('cm2', '#7ccb4b', 0.85)
    kutu('ust', (0, 6, -0.45), (B + 20, 13, 0.9), CM2, pah=0.05)
    x = -B / 2
    T = []
    while x < B / 2 - 0.6:
        r = rnd.uniform(1.0, 1.7)
        T.append((x + r * 0.7, r, rnd.uniform(0.7, 1.9)))
        x += r * 1.25
    for tx, r, sark in T:
        for k in (-1, 0, 1):
            if abs(tx + k * B) < B / 2 + 6:
                kure('sark', (tx + k * B, -0.5, -0.55), (r, 0.75, 0.75 + sark), CM, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.35 * min(0, z)), y, z if z < 0 else z * 0.5), seg=28, hal=20)
    for i in range(46):
        tx, m = rnd.uniform(-B / 2, B / 2), i % 3
        for k in (-1, 0, 1):
            if abs(tx + k * B) < B / 2 + 2:
                if m:
                    ot(tx + k * B, -0.6, 0.0, malzeme('ot', '#4da32f', 0.8), rnd.uniform(0.5, 0.9), 4, random.Random(i))
                else:
                    kure('sap', (tx + k * B, -0.7, 0.35), (0.05, 0.05, 0.4), CM, C.KOK, seg=8, hal=6)
                    for q in range(5):
                        kure('yp', (tx + k * B + 0.17 * math.cos(q * 1.2566), -0.72, 0.78 + 0.17 * math.sin(q * 1.2566)), (0.12, 0.07, 0.12), malzeme('cic%d' % (i % 2), ('#ffffff', '#ff9fc4')[i % 2], 0.6), C.KOK, seg=10, hal=6)
                    kure('g', (tx + k * B, -0.80, 0.78), 0.08, malzeme('cg', '#f5a623', 0.6), C.KOK, seg=10, hal=6)
    cekim('cimkenar', 800, 64, 400, 24, 2.6, 8)


# ---------------------------------------------------------------- yer altı süsleri
def kristal(ad, r1, r2, tohum):
    def f():
        rnd = random.Random(tohum)
        m = malzeme(ad, r1, 0.08, kaplama=1.0, r2=r2, aralik=(0, 3.6), isima=0.25)
        for i in range(7):
            a = -52 + 17.4 * i + rnd.uniform(-5, 5)
            h, r = rnd.uniform(1.6, 2.6) * (1.35 - 0.010 * abs(a)), rnd.uniform(0.34, 0.52)
            d = bos('d', C.KOK, (0.55 * (i - 3) * 0.55, rnd.uniform(-0.5, 0.5), 0), (0, a, 0))
            V = [(r * k * math.cos(math.radians(60 * q)), r * k * math.sin(math.radians(60 * q)), z) for k, z in ((0.8, -0.3), (1, h * 0.72)) for q in range(6)] + [(0, 0, h)]
            F = [(q, (q + 1) % 6, 6 + (q + 1) % 6, 6 + q) for q in range(6)] + [(6 + q, 6 + (q + 1) % 6, 12) for q in range(6)]
            o = nesne('kr', V, F, m, d, duz=True)
            b = o.modifiers.new('b', 'BEVEL')
            b.width, b.segments = 0.03, 2
        for x in (-1.1, -0.2, 0.9):
            tas((x, -0.55, 0.0), (0.62, 0.5, 0.42), malzeme('tk', '#8a6a55', 0.85), int(10 * x) + 20)
        cekim(ad, 62, 44, 31, 38, 4, 8)
    return ad, f


def fosil():
    m = malzeme('fosil', '#f1e2c2', 0.75, gurultu=0.1, gurultu_olcek=3)
    n = 150
    P, R = [], []
    for i in range(n + 1):
        t = i / n * 5.2 * math.pi
        r = 0.10 * math.exp(0.165 * t)
        P.append((r * math.cos(t), -0.1, r * math.sin(t)))
        R.append(0.30 * r + 0.03)
    boru('sarmal', P, R, m, C.KOK, n=n * 3, seg=20, yassi=0.8, kabart=lambda t, a: 1 + 0.07 * math.cos(t * 330))
    cekim('fosil', 42, 38, 20, 19, 4, 4)


def fener():
    G = malzeme('gri', '#4d5964', 0.35, kaplama=0.6)
    boru('civi', [(0, 0.5, 2.55), (0, -0.2, 2.55)], (0.10, 0.10), G, C.KOK, n=4, seg=10)
    halka('kulp', 0.62, 0.07, G, C.KOK, (0, 0, 1.92))
    kure('sapka', (0, 0, 1.40), (0.62, 0.62, 0.42), KIRMIZI(), C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.2)), seg=36, hal=20)
    kure('cam', (0, 0, 0.72), (0.56, 0.56, 0.72), malzeme('isik', '#ffd76a', 0.2, isima=1.5), C.KOK, seg=36, hal=24)
    for q in range(5):
        a = math.radians(-90 + 72 * q)
        boru('tel', [(0.60 * math.cos(a), 0.60 * math.sin(a), 0.12), (0.66 * math.cos(a), 0.66 * math.sin(a), 0.72), (0.58 * math.cos(a), 0.58 * math.sin(a), 1.34)], (0.05, 0.05, 0.05), G, C.KOK, n=10, seg=8)
    kure('taban', (0, 0, 0.04), (0.66, 0.66, 0.24), KIRMIZI(), C.KOK, seg=36, hal=16)
    cekim('fener', 22, 38, 11, 34, 5, 6)


def kostebek(kare):
    """Deliğinden bakan köstebek (süs)."""
    def f():
        kure('delik', (0, 0.9, 1.7), (2.55, 0.5, 2.25), malzeme('delik', '#4a2a16', 1.0), C.KOK, seg=50, hal=30)
        for i in range(17):
            a = math.radians(-20 + 220 * i / 16)
            tas((2.5 * math.cos(a), 0.35, 1.65 + 2.2 * math.sin(a)), (0.50, 0.45, 0.42), malzeme('ks%d' % (i % 2), ('#8d5a33', '#7a4a28')[i % 2], 0.9), i)
        T = malzeme('kost', '#6b5a72', 0.8, r2='#8f7c98', aralik=(0, 3.6), sss=0.1)
        kure('govde', (0, 0.1, 0.9), (1.45, 1.05, 1.9), T, C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.62)), seg=48, hal=32)
        for i, x in enumerate((-2.0, -1.2, -0.4, 0.45, 1.25, 2.0)):
            tas((x, -0.75 + 0.12 * abs(x), -0.18), (0.55, 0.42, 0.36), malzeme('ks%d' % (i % 2), ('#8d5a33', '#7a4a28')[i % 2], 0.9), 70 + i)
        kure('surat', (0, -0.72, 1.55), (0.92, 0.62, 0.62), malzeme('surat', '#e9c9b4', 0.7), C.KOK, seg=40, hal=26)
        kure('burun', (0, -1.38, 1.76), (0.32, 0.26, 0.24), malzeme('burun', '#ff7f9b', 0.25, kaplama=0.8), C.KOK, seg=28, hal=18)
        S = malzeme('siyah', '#2b2320', 0.2, kaplama=0.9)
        for s in (-1, 1):
            if kare:
                boru('goz', [(s * 0.55 - 0.18, -0.93, 2.10), (s * 0.55, -0.97, 2.02), (s * 0.55 + 0.18, -0.93, 2.10)], (0.05, 0.06, 0.05), S, C.KOK, n=12, seg=8)
            else:
                kure('goz', (s * 0.52, -0.92, 2.13), (0.20, 0.13, 0.24), S, C.KOK, seg=20, hal=14)
                kure('isik', (s * 0.52 - 0.06, -1.04, 2.22), 0.06, PARLAK(), C.KOK, seg=10, hal=8)
            kure('el', (s * 1.18, -0.85, 0.42), (0.55, 0.36, 0.42), malzeme('surat', '#e9c9b4', 0.7), C.KOK, seg=28, hal=18)
            for q in (-1, 0, 1):
                kure('tir', (s * 1.18 + 0.26 * q, -1.12, 0.16), (0.10, 0.10, 0.24), malzeme('tirnak', '#fff8ea', 0.4), C.KOK, seg=12, hal=8)
        for s in (-1, 1):
            kure('dis', (s * 0.12, -1.22, 1.22), (0.12, 0.06, 0.16), malzeme('dis', '#ffffff', 0.3, kaplama=0.4), C.KOK, seg=12, hal=8)
        kure('kubbe', (0, 0.0, 2.58), (1.22, 1.05, 0.95), malzeme('bar2', '#ff8a1f', 0.22, kaplama=0.9), C.KOK, sekil=lambda x, y, z: (x, y, max(0, z)), seg=48, hal=30)
        kure('ken', (0, -0.12, 2.60), (1.42, 1.25, 0.12), malzeme('bar2', '#ff8a1f', 0.22, kaplama=0.9), C.KOK, seg=48, hal=12)
        kure('lamba', (0, -0.98, 3.02), (0.28, 0.16, 0.28), PARLAK(), C.KOK, seg=22, hal=14)
        cekim(f'kostebek_{kare}', 64, 52, 32, 44, 4, 6)
    return f


def vagon(dolu):
    def f():
        A, G = malzeme('vagon', '#4aa3d8', 0.35, kaplama=0.6), malzeme('gri', '#5a6672', 0.35, kaplama=0.5)
        kutu('ray', (0, -0.95, 0.10), (7.6, 0.24, 0.20), CELIK(), pah=0.05)
        kutu('ray', (0, 0.95, 0.10), (7.6, 0.24, 0.20), CELIK(), pah=0.05)
        for x in (-3, -1.5, 0, 1.5, 3):
            kutu('trv', (x, 0, -0.08), (0.5, 3.0, 0.24), TAHTA2(), pah=0.06)
        for x in (-1.25, 1.25):
            for y in (-1.05, 1.05):
                disk('teker', 0.56, 0.28, G, y=y, yer=(x, 0.76))
                disk('gobek', 0.20, 0.40, malzeme('altin', '#ffc02e', 0.3, kaplama=0.7), y=y, yer=(x, 0.76))
        levha('kasa', [(-1.75, 0.95), (1.75, 0.95), (2.35, 3.05), (-2.35, 3.05)], 2.3, A, C.KOK, pah=0.14)
        for z, w in ((1.22, 1.90), (2.86, 2.36)):
            kutu('serit', (0, -1.18, z), (2 * w, 0.16, 0.26), G, pah=0.05)
        for x in (-1.5, 0, 1.5):
            for z in (1.22, 2.86):
                kure('percin', (x, -1.28, z), 0.09, malzeme('altin', '#ffc02e', 0.3, kaplama=0.7), C.KOK, seg=12, hal=8)
        kutu('ic', (0, 0, 3.02), (4.2, 1.9, 0.12), malzeme('ic', '#2c4a5c', 0.8), pah=0.03)
        rnd = random.Random(3)
        R = (('#f7a81a', '#ffe36a'), ('#2fb7e8', '#b8f3ff'), ('#e8335a', '#ff9db4'), ('#2fb45a', '#a8f0a8'), ('#9a5be0', '#dcb8ff'))
        for i in range((0, 9, 22)[dolu]):
            x, y = rnd.uniform(-1.75, 1.75), rnd.uniform(-0.7, 0.7)
            z = 3.1 + (0.0 if dolu == 1 else (1 - (x / 2.0) ** 2) * rnd.uniform(0.1, 1.3))
            m = malzeme('mc%d' % (i % 5), R[i % 5][0], 0.12, kaplama=0.9, r2=R[i % 5][1], aralik=(2.9, 4.6))
            tas((x, y, z), (0.48, 0.44, 0.44), m, 60 + i)
        cekim(f'vagon_{dolu}', 80, 62, 40, 54, 4, 12)
    return f


isler = [(f'cikrik_{i}', cikrik(i)) for i in range(8)] + [zip_madenci('zip', 'dur_0', -58, True), zip_madenci('zip_sevinc', 'sevinc_2', -62, False)]
isler += [('kanca_acik', pence(False)), ('kanca_kapali', pence(True))] + [(f'tas_{i}', cevap_tasi(i)) for i in range(4)] + [(f'kirik_{i}', kirik(i)) for i in range(3)]
isler += [mucevher('elmas', '#1795de', '#7fdcff'), mucevher('yakut', '#cf1040', '#ff5f84'), mucevher('zumrut', '#0f8a3c', '#5fd87f'), mucevher('ametist', '#7030c8', '#b98aff'), ('altin', kulce)]
isler += [('kazma', lambda: (kazma_kur((0, 0, -0.35), 1.0, 38), cekim('kazma', 46, 46, 23, 23, 5, 6))), ('toprak', toprak), ('cimkenar', cim_kenar)]
isler += [kristal('kristal_0', '#2aa7e0', '#c2f5ff', 2), kristal('kristal_1', '#8d4fdd', '#e6c8ff', 5), ('fosil', fosil), ('fener', fener)] + [(f'kostebek_{k}', kostebek(k)) for k in (0, 1)] + [(f'vagon_{k}', vagon(k)) for k in (0, 1, 2)]
calistir(isler)
