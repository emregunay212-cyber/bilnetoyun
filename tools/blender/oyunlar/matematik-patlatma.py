"""Matematik Patlatma çizimleri: Mısırcı Top'un patlatma arabası, mısır taneleri, patlamış mısır, kova, ocak alevi ve lunapark (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/matematik-patlatma.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Tanenin üstündeki sayıyı, tabeladaki yazıyı, tabela ampullerini ve tavanın zeminini oyun kendisi çizer; çark kodla döner, kabinleri dik asılır.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI2 = math.sin, math.cos, 2 * math.pi
KAFE = odunc('matematik-kafe')
MAVI, MAVI_K, SARI, KIRAZ, KREM_R = '#6dbbe6', '#3f8fc4', '#ffcf3f', '#e2483d', '#fff7e3'

GOK = lambda: malzeme('gokm', MAVI, 0.45, kaplama=0.25)
GOK2 = lambda: malzeme('gokm2', MAVI_K, 0.5, kaplama=0.2)
AK = lambda: malzeme('ak', '#fffdf6', 0.5, sss=0.05)
KREM = lambda: malzeme('kremk', KREM_R, 0.6)
MISIR = lambda: malzeme('misirs', SARI, 0.35, kaplama=0.4)
KIR = lambda: malzeme('kiraz', KIRAZ, 0.35, kaplama=0.5)
BAKIR = lambda: malzeme('bakir', '#a65f38', 0.35, kaplama=0.4, r2='#c98050', aralik=(-6, 1))
KOYU = lambda: malzeme('koyub', '#5e3822', 0.6)
SIYAH = lambda: malzeme('siyahg', '#35201a', 0.2, kaplama=0.7)


def cizgili(ad, r1, r2, adim, eksen='x', faz=0.0, puruz=0.55, kaplama=0.15, spiral=0.0):
    """İki renkli çizgili kumaş/kâğıt: nesnenin kendi ekseni boyunca; spiral: çevre boyunca kayma (bir turda çizgi sayısı)."""
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = malzeme(ad, r1, puruz, kaplama=kaplama)
    nt = m.node_tree
    tc, ay = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], ay.inputs[0])

    def is_(op, a, b=0.0):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    t = is_('ADD', is_('DIVIDE', ay.outputs['XYZ'.index(eksen.upper())], 2 * adim), faz + 50)
    if spiral:
        t = is_('ADD', t, is_('MULTIPLY', is_('ARCTAN2', ay.outputs[1], ay.outputs[0]), spiral / PI2))
    rampa = nt.nodes.new('ShaderNodeValToRGB')
    rampa.color_ramp.interpolation = 'CONSTANT'
    e = rampa.color_ramp.elements
    e[0].position, e[1].position = 0.0, 0.5
    e[0].color, e[1].color = renk(r1), renk(r2)
    nt.links.new(is_('FRACT', t), rampa.inputs[0])
    nt.links.new(rampa.outputs[0], nt.nodes.get('Principled BSDF').inputs['Base Color'])
    return m


def daire(r, n=48, rz=None, yer=(0, 0)):
    return [(yer[0] + r * COS(PI2 * k / n), yer[1] + (rz or r) * S(PI2 * k / n)) for k in range(n)]


def halka_on(r, kalin, mal, eb=None, yer=(0, 0, 0), n=96, rz=None):
    """Bakana dönük halka (x-z düzlemi)."""
    P = [(yer[0] + r * COS(PI2 * i / 32), yer[1], yer[2] + (rz or r) * S(PI2 * i / 32)) for i in range(33)]
    return boru('halka', P, [kalin] * 33, mal, eb or C.KOK, n=n, seg=12)


def doner(ad, kesit, mal, eb=None, yer=(0, 0, 0), n=64, kabart=None):
    """[(yarıçap, z)] kesitini z ekseninde döndürür."""
    v, f = [], []
    for r, z in kesit:
        for j in range(n):
            a = PI2 * j / n
            q = r * (kabart(a, z) if kabart else 1)
            v.append((q * COS(a), q * S(a), z))
    for i in range(len(kesit) - 1):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    f += [tuple(range(n))[::-1], tuple((len(kesit) - 1) * n + j for j in range(n))]
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    return o


# ================================================================ mısır tanesi ve patlamış mısır
def tane_bicim(x, y, z):
    """Tombul mısır dişi: üstü geniş ve hafif çentikli, dibi daralır; sayı yazılacak yüz düz."""
    r = math.hypot(x, z)
    if r > 1e-6:
        c, s = abs(x) / r, abs(z) / r
        k = (c ** 3.4 + s ** 3.4) ** (-1 / 3.4)
        x, z = x * k, z * k
    x *= 1 - 0.34 * max(0.0, -z) ** 1.7
    z -= 0.075 * math.exp(-(x / 0.30) ** 2) * max(0.0, z)
    return (x, math.copysign(abs(y) ** 0.62, y), z)


def tane(ad, r, acik, altin=False):
    def f():
        if altin:
            M = malzeme('tn' + ad, '#f7a90f', 0.18, kaplama=0.9, r2='#ffd84a', aralik=(-3.2, 2.6), isima=0.10)
        else:
            M = malzeme('tn' + ad, '#fffaf0', 0.36, sss=0.10, kaplama=0.35, r2=r, aralik=(-3.2, -2.05))
        kure('tane', (0, 0, 0), (3.28, 1.55, 3.36), M, C.KOK, sekil=tane_bicim, seg=128, hal=88)
        if altin:
            K_ = malzeme('tnkenar', '#fff3bd', 0.25, kaplama=0.8, isima=0.25)
            P = []
            for i in range(65):
                a = PI2 * i / 64
                x, _, z = tane_bicim(COS(a), 0.0, S(a))
                P.append((x * 2.86, -1.02, z * 2.94))
            boru('kenar', P, [0.17] * 65, K_, C.KOK, n=200, seg=12)
        else:
            for s in (-1, 1):                                      # omuz parıltısı: sayıya değmez
                boru('par', [(s * 2.35, -1.30, 1.55), (s * 2.10, -1.34, 2.25), (s * 1.45, -1.32, 2.62)], (0.05, 0.13, 0.05), malzeme('par' + ad, acik, 0.3, isima=0.35), C.KOK, n=18, seg=10)
        cekim(ad, 72, 74, 36, 37, 3.6, 4)
    return ad, f


def misir_govde(tohum, eb=None, o=1.0, yer=(0, 0, 0)):
    """Patlamış mısır: birkaç kabarık yumru, aralarında sarı kabuk."""
    rnd = random.Random(tohum)
    B = malzeme('patlak', '#fff2cf', 0.7, sss=0.18, r2='#fffef9', aralik=(-1.6, 0.6))
    T = [(0, 0, 0, 1.05 * o)]
    n = 6
    for i in range(n):
        a = PI2 * i / n + rnd.uniform(-0.16, 0.16) + tohum * 0.3
        T.append((1.02 * o * COS(a), rnd.uniform(-0.55, 0.15) * o, 0.95 * o * S(a), rnd.uniform(0.74, 0.92) * o))
    T.append((rnd.uniform(-0.3, 0.3) * o, -0.78 * o, rnd.uniform(-0.1, 0.4) * o, 0.72 * o))
    g = bos('mg', eb or C.KOK, yer)
    kaynastir('misir', T, B, g, aralik=0.085 * o, yumusat=3)
    KB = malzeme('kabukm', '#f3a92a', 0.4, kaplama=0.5)
    for i in range(3):
        a = PI2 * (i + 0.5) / 3 + tohum
        kure('kabuk', (0.62 * o * COS(a), -1.02 * o, 0.58 * o * S(a) + 0.05), (0.26 * o, 0.18 * o, 0.20 * o), KB, g, rot=(0, math.degrees(a), 0), seg=20, hal=12)
    return g


def misir(i):
    def f():
        misir_govde(i * 7 + 3)
        cekim(f'misir_{i}', 48, 46, 24, 23, 4, 8)
    return f'misir_{i}', f


# ================================================================ Mısırcı Top
def kep(bas):
    """Mavi-beyaz çizgili kâğıt kep (kayık biçimi), altında beyaz bant."""
    CZ, BT = cizgili('kepc', '#fffdf6', MAVI, 0.20, 'x', 0.25, 0.7, 0), malzeme('kepb', '#fffdf6', 0.7)
    b = bos('kep', bas, (0.16, 0, 1.86), (0, 9, 0))

    def sirt(ad, z0, z1, a, bb, u0, u1, mal, dis=0.0):
        v, f, n, m = [], [], 72, 14
        for i in range(m + 1):
            u = u0 + (u1 - u0) * i / m
            kx, ky = a * (1 + 0.16 * u) + dis, bb * (1 - 0.86 * u ** 1.25) + dis
            for j in range(n):
                t = PI2 * j / n
                x = kx * math.copysign(abs(COS(t)) ** 0.85, COS(t))
                z = z0 + (z1 - z0) * i / m + 0.20 * u * (x / a) ** 2
                v.append((x, ky * S(t), z))
        for i in range(m):
            for j in range(n):
                f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        f.append(tuple(m * n + j for j in range(n)))
        return nesne(ad, v, f, mal, b)
    sirt('kep', 0.0, 1.05, 0.98, 0.86, 0.0, 1.0, CZ)
    sirt('bant', -0.08, 0.36, 0.99, 0.87, 0.0, 0.20, BT, 0.06)
    kure('ponpon', (1.02, 0, 0.16), (0.10, 0.17, 0.17), KIR(), b, seg=24, hal=16)


def top(ad, poz, donuk=-56):
    def f():
        KAFE.TEAL = lambda: cizgili('onlukc', '#fffdf6', '#8fd0f0', 0.17, 'y', 0.25, 0.7, 0)
        KAFE.TEAL2 = KIR
        KAFE.BEYAZ = GOK2
        kok = sincap('top', poz, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith(('percem', 'bacak')):
                o.hide_render = True
            if o.name.split('.')[0] == 'kulak':
                o.location.y *= 1.40
                o.location.z -= 0.24
                o.rotation_euler.x *= 2.0
        KAFE.onluk(A_['govde'])
        kep(A_['bas'])
        cekim(ad, 96, 96, 54, 87, 4, 8)
    return ad, f


def toplar():
    P = K.kareler()
    return [top('top_dur_0', dict(P['dur_0'], el_l=(0.72, 1.0, 1.25), el_r=(0.86, 0.85, 1.35))),
            top('top_dur_1', dict(P['dur_2'], el_l=(0.72, 1.0, 1.31), el_r=(0.86, 0.85, 1.41))),
            top('top_dur_2', dict(P['dur_5'], el_l=(0.72, 1.0, 1.27), el_r=(0.86, 0.85, 1.37))),
            top('top_dur_3', dict(P['dur_6'], goz='acik', el_l=(0.72, 1.0, 1.21), el_r=(0.86, 0.85, 1.31))),
            top('top_sevinc_0', P['sevinc_0']), top('top_sevinc_1', P['sevinc_1']), top('top_sevinc_2', P['sevinc_2']), top('top_sevinc_3', P['sevinc_4']),
            top('top_saskin_0', K.poz(egil=-4, bas=(0, 6, 0), el_l=(0.95, 1.15, 2.05), el_r=(1.10, 1.00, 2.15), kuyruk=-0.7, kulak=-10, goz='acik', agiz='acik')),
            top('top_saskin_1', K.poz(egil=-1, bas=(0, 2, 8), el_l=(0.45, 1.75, 1.75), el_r=(0.62, 1.70, 1.80), kuyruk=0.2, kulak=14, goz='acik', agiz='gulus')),
            top('top_salla_0', K.poz(egil=10, bas=(0, 2, 0), ezil=1.03, el_l=(1.55, 0.70, 1.60), el_r=(1.65, 0.55, 1.75), kuyruk=0.6, kulak=-14, goz='mutlu', agiz='acik')),
            top('top_salla_1', K.poz(egil=4, bas=(0, 6, 0), ezil=0.97, el_l=(1.25, 0.85, 2.15), el_r=(1.35, 0.70, 2.30), kuyruk=-0.6, kulak=6, goz='mutlu', agiz='acik'))]


# ================================================================ kova: önü pencereli kâğıt kova (içindeki mısırı oyun yığar)
KR0, KR1, KH = 3.45, 4.75, 9.3
PEN = (0.66, 4.55, 2.95)                             # pencere: yarı açı (radyan), orta z, yarı boy


def kova_yuz(on):
    MB, MA = malzeme('kvm', MAVI, 0.6, sss=0.04), malzeme('kvb', '#fffdf6', 0.6, sss=0.04)
    IC = malzeme('kvi', '#6fa3c6', 0.85, r2='#a9cfe4', aralik=(0, KH))
    n, m, v, f, mi = 192, 64, [], [], []
    for i in range(m + 1):
        z = KH * i / m
        r = KR0 + (KR1 - KR0) * i / m
        for j in range(n + 1):
            a = (math.pi if on else 0) + math.pi * j / n
            v.append((r * COS(a), r * S(a), z))
    for i in range(m):
        for j in range(n):
            a, z = math.pi * (j + 0.5) / n - math.pi / 2, KH * (i + 0.5) / m
            if on and (a / PEN[0]) ** 2 + ((z - PEN[1]) / PEN[2]) ** 2 < 1:
                continue
            f.append((i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j))
            mi.append(int(6 * (j + 0.5) / n + 0.5) % 2)
    o = nesne('kova', v, f, MB if on else IC, C.KOK)
    if on:
        o.data.materials.append(MA)
        o.data.polygons.foreach_set('material_index', mi)
        P = []
        for i in range(49):
            t = PI2 * i / 48
            a, z = PEN[0] * COS(t), PEN[1] + PEN[2] * S(t)
            r = KR0 + (KR1 - KR0) * z / KH + 0.06
            P.append((r * S(a), -r * COS(a), z))
        boru('cerceve', P, [0.24] * 49, MISIR(), C.KOK, n=180, seg=12)
    t = o.modifiers.new('k', 'SOLIDIFY')
    t.thickness, t.offset = 0.12, 0
    for z, r, k in ((KH, KR1, 0.24), (0.12, KR0, 0.16)):
        boru('agiz', [(r * COS(a), r * S(a), z) for a in [(math.pi if on else 0) + math.pi * i / 24 for i in range(25)]], [k] * 25, AK() if z > 1 else GOK2(), C.KOK, n=90, seg=12)
    if not on:
        doner('dip', [(KR0 - 0.05, 0), (KR0 - 0.05, 0.1)], IC)
    cekim('kova_on' if on else 'kova_arka', 112, 124, 56, 112, 3.5, 14)


# ================================================================ araba
def tente():
    """14 dilimli çizgili güneşlik; altı yuvarlak dişli. Dayanak: üst orta."""
    n, gen = 14, 68.0
    w = gen / n
    for i in range(n):
        v, f, m, q = [], [], 34, 22
        x0 = -gen / 2 + i * w
        for a in range(q + 1):
            u = a / q
            x = x0 + w * u
            dip = -9.0 - 2.3 * math.sqrt(max(0.0, 1 - (2 * u - 1) ** 2)) ** 0.9
            sis = 0.42 * S(math.pi * u)
            for b in range(m + 1):
                t = b / m
                if t < 0.55:
                    s = t / 0.55
                    y, z = 2.2 - 5.4 * s, -0.7 - 5.9 * s ** 1.25
                else:
                    s = (t - 0.55) / 0.45
                    y, z = -3.2 - 0.25 * S(s * math.pi / 2), -6.6 + (dip + 6.6) * s
                v.append((x, y - sis, z))
        for a in range(q):
            for b in range(m):
                k = a * (m + 1) + b
                f.append((k, k + 1, k + m + 2, k + m + 1))
        o = nesne('dilim', v, f, AK() if i % 2 else GOK(), C.KOK)
        s = o.modifiers.new('k', 'SOLIDIFY')
        s.thickness, s.offset = 0.30, 0
    boru('serit', [(-gen / 2 - 0.1, -3.75, -6.6), (0, -3.75, -6.6), (gen / 2 + 0.1, -3.75, -6.6)], [0.22] * 3, MISIR(), C.KOK, n=40, seg=12)
    boru('kiris', [(-gen / 2 - 0.2, 1.6, -0.75), (0, 1.6, -0.75), (gen / 2 + 0.2, 1.6, -0.75)], [0.62] * 3, MISIR(), C.KOK, n=40, seg=18)
    for s in (-1, 1):
        kure('top', (s * (gen / 2 + 0.15), 1.4, -0.75), 0.86, KIR(), C.KOK)
    cekim('tente', 700, 120, 350, 2, 2, 8)


def tekerlek(x, z, r):
    g = bos('tek', C.KOK, (x, -3.6, z))
    halka_on(r, 0.55, GOK2(), g)
    halka_on(r - 0.62, 0.20, AK(), g)
    for i in range(8):
        a = PI2 * i / 8 + 0.2
        boru('tel', [(0, 0, 0), (r * 0.5 * COS(a), 0, r * 0.5 * S(a)), (r * COS(a), 0, r * S(a))], [0.20] * 3, MISIR(), g, n=8, seg=10)
    kure('gobek', (0, -0.25, 0), (1.0, 0.55, 1.0), KIR(), g)


def taban():
    """Arabanın altı: bakır tava ağzı, ocak rafı (alevler burada yanar), iki teker. Dayanak: üst orta."""
    kutu('raf', (0, 0, -0.75), (66, 6.4, 1.5), BAKIR(), pah=0.5)
    kutu('govde', (0, 0.6, -4.9), (61, 4.4, 7.4), GOK(), pah=0.7)
    levha('goz', yuvarlak(-19.5, 19.5, -8.0, -2.1, 1.6), 0.5, malzeme('ocakic', '#7a4a30', 0.7, r2='#4a2a1a', aralik=(-8, -2)), y=-1.75, pah=0.12)
    P = yuvarlak(-19.7, 19.7, -8.1, -2.0, 1.7)
    boru('gozk', [(x, -2.05, z) for x, z in P + P[:1]], [0.30] * (len(P) + 1), MISIR(), C.KOK, n=260, seg=10)
    kutu('esik', (0, -2.4, -7.75), (38.4, 1.5, 0.5), BAKIR(), pah=0.2)
    for s in (-1, 1):
        levha('pano', yuvarlak(s * 25.2 - 4.0, s * 25.2 + 4.0, -7.6, -2.3, 1.0), 0.4, AK(), y=-1.75, pah=0.12)
        tekerlek(s * 25.2, -7.6, 3.7)
    cekim('taban', 700, 124, 350, 4, 2, 8)


def direk():
    M = cizgili('direkc', '#fffdf6', MAVI, 1.35, 'z', 0.0, 0.4, 0.4, spiral=1.0)
    doner('direk', [(0.85, -29.4), (0.85, -0.4)], M, n=48)
    for z in (-0.6, -29.2):
        doner('bas', [(1.1, z - 0.4), (1.15, z), (1.1, z + 0.4)], MISIR(), n=48)
    cekim('direk', 26, 300, 13, 2, 2, 8)


def tabela():
    """Çerçeve ve krem yüz; ampulleri ve yazıyı oyun koyar (dokuz dilim esner)."""
    levha('cer', yuvarlak(-16.6, 16.6, -4.9, 4.9, 1.9), 1.5, GOK2(), pah=0.35)
    levha('cer2', yuvarlak(-16.2, 16.2, -4.5, 4.5, 1.6), 1.7, GOK(), y=-0.15, pah=0.25)
    levha('yuz', yuvarlak(-14.9, 14.9, -3.2, 3.2, 1.0), 1.6, malzeme('tyuz', '#f0e3c4', 0.8), y=-0.55, pah=0.15)
    cekim('tabela', 340, 104, 170, 52, 3, 0)


def alev(i):
    """Küçük ocak alevi: güler yüzlü, tombul. i None ise sönük ocak (uyuyan kor)."""
    def f():
        doner('ocak', [(1.55, 0), (1.70, 0.22), (1.62, 0.55), (1.15, 0.72), (1.0, 0.62)], malzeme('ocakm', '#6d7f8c', 0.35, kaplama=0.5), n=48)
        doner('ocak2', [(0.98, 0.5), (0.95, 0.80), (0.6, 0.86)], malzeme('ocakm2', '#45535e', 0.5), n=40)
        siv = lambda s, e: (lambda x, y, z: (x * (1 - s * (0.5 + 0.5 * z) ** 2.2) * 1.12 + e * max(0, z) ** 2, y * (1 - s * (0.5 + 0.5 * z) ** 2.2) * 1.12, z))
        if i is None:
            kure('kor', (0, 0, 1.12), (0.92, 0.75, 0.42), malzeme('kor', '#7d93a6', 0.8, r2='#a9bccb', aralik=(-0.4, 0.4)), C.KOK)
            for x in (-0.28, 0.28):
                boru('uyku', [(x - 0.14, -0.70, 1.20), (x, -0.73, 1.13), (x + 0.14, -0.70, 1.20)], (0.03, 0.045, 0.03), SIYAH(), C.KOK, n=12, seg=8)
            boru('duman', [(0.1, 0, 1.6), (0.35, 0, 2.2), (-0.15, 0, 2.8), (0.2, 0, 3.4)], (0.10, 0.20, 0.17, 0.02), malzeme('duman', '#c9d6e0', 0.9), C.KOK, n=36, seg=14)
        else:
            e = (-0.22, 0.26)[i]
            b = (1.0, 0.93)[i]
            kure('alev', (0, 0, 2.55 * b + 0.05), (1.34, 1.1, 1.95 * b), malzeme('alevd', '#ff6f1f', 0.5, r2='#ffab2e', aralik=(-1.5, 1.4), isima=0.55), C.KOK, sekil=siv(0.90, e), seg=64, hal=44)
            for s in (-1, 1):
                kure('dil', (s * 1.0, 0.1, 1.65), (0.50, 0.45, 0.85), malzeme('alevd2', '#ff7f26', 0.5, isima=0.5), C.KOK, sekil=siv(0.88, s * 0.35), seg=36, hal=26)
            kure('ic', (0, -0.62, 1.95), (0.86, 0.60, 1.10), malzeme('alevi', '#ffdf6e', 0.5, r2='#fff3b4', aralik=(-0.8, 0.9), isima=0.65), C.KOK, sekil=siv(0.85, e * 0.6), seg=48, hal=34)
            for x in (-0.33, 0.33):
                kure('goz', (x, -1.18, 1.92), (0.13, 0.09, 0.19), SIYAH(), C.KOK, seg=24, hal=16)
            boru('gulus', [(-0.20, -1.22, 1.58), (0, -1.26, 1.47), (0.20, -1.22, 1.58)], (0.035, 0.055, 0.035), SIYAH(), C.KOK, n=14, seg=8)
        cekim('alev_sonuk' if i is None else f'alev_{i}', 46, 54, 23, 50, 4, 8)
    return ('alev_sonuk' if i is None else f'alev_{i}'), f


# ================================================================ lunapark (uzakta: açık, az doygun)
PASTEL = ('#8fc9e6', '#ffd977', '#f2a39a', '#a9dcb4', '#c9b6e6')
PS = lambda i: malzeme('ps%d' % (i % 5), PASTEL[i % 5], 0.6)
SUT = lambda: malzeme('sut', '#f6fafb', 0.6)
SOLUK = lambda: malzeme('soluk', '#9fb9cc', 0.6)


def cark():
    """Dönen çember: 8 kol; ortası dayanak. Kabinleri oyun asar (r = 178 px)."""
    for r, k in ((19.0, 0.52), (13.2, 0.34)):
        halka_on(r, k, PS(0) if r > 15 else SUT(), n=220)
    for i in range(16):
        a = PI2 * i / 16
        if i % 2 == 0:
            boru('kol', [(1.5 * COS(a), 0.2, 1.5 * S(a)), (10 * COS(a), 0.2, 10 * S(a)), (19 * COS(a), 0.2, 19 * S(a))], [0.36] * 3, SUT(), C.KOK, n=8, seg=12)
        b = a + PI2 / 16
        boru('cap', [(13.2 * COS(a), 0.1, 13.2 * S(a)), (16.1 * COS((a + b) / 2), 0.1, 16.1 * S((a + b) / 2)), (19 * COS(b), 0.1, 19 * S(b))], [0.20] * 3, SOLUK(), C.KOK, n=6, seg=8)
        kure('amp', (19 * COS(a), -0.62, 19 * S(a)), 0.52, malzeme('amps', '#fff3c4', 0.4, isima=0.4), C.KOK, seg=20, hal=14)
    levha('gobek', daire(3.0), 1.4, PS(1), y=-0.5, pah=0.3)
    P = [((2.0 if k % 2 == 0 else 0.9) * COS(math.pi / 2 + PI2 * k / 10), (2.0 if k % 2 == 0 else 0.9) * S(math.pi / 2 + PI2 * k / 10)) for k in range(10)]
    levha('yildiz', P, 0.7, SUT(), y=-1.2, pah=0.12)
    cekim('cark', 420, 420, 210, 210, 1.6, 0)


def cark_ayak():
    for s in (-1, 1):
        boru('ayak', [(0, 1.6, 0), (s * 5.4, 1.6, -14), (s * 10.6, 1.6, -28)], [0.62, 0.72, 0.85], SOLUK(), C.KOK, n=16, seg=16)
    boru('bag', [(-6.6, 1.7, -17.4), (0, 1.7, -17.4), (6.6, 1.7, -17.4)], [0.45] * 3, SOLUK(), C.KOK, n=8, seg=12)
    kutu('kaide', (0, 1.0, -28.6), (27, 6, 2.4), PS(0), pah=0.5)
    kutu('kaide2', (0, 0.6, -30.2), (29.4, 7, 1.6), SUT(), pah=0.4)
    cekim('cark_ayak', 300, 330, 150, 14, 1.6, 6)


def kabin(i):
    def f():
        A_, B_ = PS((1, 2)[i]), SUT()
        boru('ask', [(-1.8, 0, -2.0), (0, 0, -0.35), (1.8, 0, -2.0)], [0.16] * 3, SOLUK(), C.KOK, n=14, seg=10)
        doner('cati', [(2.6, -2.5), (2.65, -2.25), (1.7, -1.75), (0.3, -1.45)], A_, n=48)
        for x in (-1.9, 1.9):
            boru('dir', [(x, -0.6, -2.4), (x, -0.6, -4.8)], [0.13, 0.13], B_, C.KOK, n=5, seg=8)
        doner('tekne', [(1.5, -6.6), (2.35, -6.1), (2.6, -4.7), (2.45, -4.6), (2.2, -5.6)], A_, n=56)
        halka_ = [(2.62 * COS(PI2 * k / 32), 2.62 * S(PI2 * k / 32), -4.7) for k in range(33)]
        boru('kenar', halka_, [0.18] * 33, B_, C.KOK, n=80, seg=10)
        cekim(f'kabin_{i}', 64, 70, 32, 3, 2, 8)
    return f'kabin_{i}', f


def koni_dilimli(r0, r1, z0, z1, n, m1, m2, sark=0.0, bom=0.0, eb=None):
    """Dilim dilim çadır çatısı; dilimler arası hafif içeri çöker, etek dişli."""
    q = 10
    for i in range(n):
        v, f, mm = [], [], 16
        for a in range(q + 1):
            u = a / q
            t = PI2 * (i + u) / n
            ic = 1 - 0.05 * S(math.pi * u) * -1
            for b in range(mm + 1):
                s = b / mm
                r = (r1 + (r0 - r1) * s + bom * S(math.pi * s)) * (ic if s > 0.1 else 1)
                z = z1 + (z0 - z1) * s
                v.append((r * COS(t), r * S(t), z))
            v.append((r0 * ic * COS(t), r0 * ic * S(t), z0 - sark * S(math.pi * u) ** 0.8 - 0.15))
        w = mm + 2
        for a in range(q):
            for b in range(w - 1):
                k = a * w + b
                f.append((k, k + 1, k + w + 1, k + w))
        nesne('dil', v, f, m1 if i % 2 else m2, eb or C.KOK)


def bayrak(z, mal):
    boru('gonder', [(0, 0, z), (0, 0, z + 3.0)], [0.18, 0.16], SUT(), C.KOK, n=5, seg=10)
    levha('bay', [(0.1, z + 2.9), (3.0, z + 2.2), (0.1, z + 1.4)][::-1], 0.2, mal, pah=0.05)


def atlikarinca():
    doner('taban', [(14.2, 0), (14.4, 0.5), (14.2, 1.5), (13.4, 1.8)], PS(0), n=96)
    doner('taban2', [(12.6, 1.7), (12.6, 2.4)], SUT(), n=96)
    doner('orta', [(2.6, 2.2), (2.2, 8), (2.6, 18)], PS(1), n=48)
    for i in range(10):
        a = PI2 * i / 10 + 0.18
        x, y = 10.6 * COS(a), 10.6 * S(a)
        boru('dir', [(x, y, 2.2), (x, y, 10), (x, y, 18.6)], [0.22] * 3, malzeme('dsari', '#ffe08a', 0.4), C.KOK, n=6, seg=10)
        z = 5.6 + 1.3 * S(i * 2.2)
        doner('koltuk', [(1.0, -1.3), (1.9, -0.9), (2.2, 0.5), (2.0, 0.6), (1.5, -0.4)], PS(i), yer=(x, y, z), n=36)
        kure('yas', (x, y, z + 0.3), (1.25, 1.25, 0.9), SUT(), C.KOK, seg=24, hal=16)
    doner('sacak', [(14.0, 17.6), (14.3, 17.9), (14.3, 19.6), (14.0, 19.9)], SUT(), n=96)
    for i in range(20):
        a = PI2 * i / 20
        kure('amp', (14.35 * COS(a), 14.35 * S(a), 18.7), 0.48, malzeme('amps', '#fff3c4', 0.4, isima=0.4), C.KOK, seg=18, hal=12)
    koni_dilimli(14.8, 0.9, 19.6, 26.4, 16, SUT(), PS(0), 0.7, 0.9)
    kure('tepe', (0, 0, 26.6), 0.95, PS(1), C.KOK)
    bayrak(27.0, PS(2))
    cekim('atlikarinca', 330, 336, 165, 304, 1.6, 10)


def salincak():
    doner('taban', [(6.4, 0), (6.6, 0.6), (6.2, 1.6), (4.4, 2.2)], PS(2), n=64)
    doner('kule', [(2.1, 2), (1.7, 10), (1.6, 22)], cizgili('kulec', '#f6fafb', '#a9d6ec', 1.5, 'z', 0, 0.6, 0, spiral=1.0), n=48)
    doner('kusak', [(8.6, 22.4), (9.0, 22.8), (9.0, 24.2), (8.6, 24.6)], SUT(), n=80)
    koni_dilimli(9.3, 0.7, 24.4, 29.0, 14, SUT(), PS(2), 0.6, 0.7)
    kure('tepe', (0, 0, 29.2), 0.8, PS(1), C.KOK)
    bayrak(29.4, PS(0))
    for i in range(10):
        a = PI2 * i / 10 + 0.3
        x0, y0, x1, y1 = 8.4 * COS(a), 8.4 * S(a), 12.0 * COS(a), 12.0 * S(a)
        for d in (-0.5, 0.5):
            dx, dy = -d * S(a), d * COS(a)
            boru('zincir', [(x0 + dx, y0 + dy, 22.6), (x1 + dx, y1 + dy, 11.4)], [0.11, 0.11], SOLUK(), C.KOK, n=5, seg=6)
        kutu('koltuk', (x1, y1, 11.0), (1.7, 1.7, 0.7), PS(i), pah=0.25, rot=(0, 0, math.degrees(a)))
        kutu('arka', (x1 + 0.7 * COS(a), y1 + 0.7 * S(a), 11.9), (0.4, 1.7, 1.7), PS(i), pah=0.18, rot=(0, 0, math.degrees(a)))
        kure('amp', (9.05 * COS(a), 9.05 * S(a), 23.5), 0.42, malzeme('amps', '#fff3c4', 0.4, isima=0.4), C.KOK, seg=18, hal=12)
    cekim('salincak', 280, 340, 140, 331, 1.6, 8)


def cadir():
    A_, B_ = PS(2), SUT()
    n = 16
    for i in range(n):
        a0, a1 = PI2 * i / n, PI2 * (i + 1) / n
        v, f = [], []
        for k in range(9):
            t = a0 + (a1 - a0) * k / 8
            r = 13.4 + 0.45 * S(math.pi * k / 8)
            v += [(r * COS(t), r * S(t), 0), (r * COS(t), r * S(t), 12.4)]
        for k in range(8):
            f.append((2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1))
        nesne('duvar', v, f, B_ if i % 2 else A_, C.KOK)
    koni_dilimli(14.8, 0.6, 12.4, 24.4, n, B_, A_, 1.0, -1.7)
    boru('kapi', [(-3.4, -13.6, 0), (-2.6, -13.95, 5.6), (0, -14.1, 8.4), (2.6, -13.95, 5.6), (3.4, -13.6, 0)], [0.36] * 5, PS(1), C.KOK, n=40, seg=12)
    kure('ic', (0, -13.0, 0), (3.1, 0.9, 7.9), malzeme('kapiic', '#7d6f86', 0.8), C.KOK, sekil=lambda x, y, z: (x, y, max(0, z)))
    kure('tepe', (0, 0, 24.5), 0.8, PS(1), C.KOK)
    bayrak(24.8, PS(0))
    cekim('cadir', 330, 304, 165, 279, 1.6, 8)


def ufuk():
    """Uzak lunapark silueti: tek soluk renk; oyun bölge rengine göre saydamlaştırır."""
    M = malzeme('ufuk', '#a9c2d4', 1.0, isima=0.35)
    M2 = malzeme('ufuk2', '#bdd1df', 1.0, isima=0.40)
    rnd = random.Random(5)
    for x in range(-78, 80, 9):                                    # ağaçlar
        r = rnd.uniform(3.0, 4.8)
        kaynastir('ag', [(x, 6, r * 0.7, r), (x + r * 0.8, 6, r * 0.45, r * 0.75), (x - r * 0.8, 6, r * 0.5, r * 0.7)], M2, aralik=0.35, yumusat=3)
    def cad(x, w, h):
        levha('cd', [(x - w, 0), (x - w, h * 0.42), (x - w * 0.5, h * 0.62), (x, h), (x + w * 0.5, h * 0.62), (x + w, h * 0.42), (x + w, 0)][::-1], 1, M, y=2, pah=0.1)
        boru('g', [(x, 2, h - 0.3), (x, 2, h + 2.4)], [0.2, 0.2], M, C.KOK, n=4, seg=8)
        levha('b', [(x, h + 2.4), (x + 2.2, h + 1.7), (x, h + 1.0)][::-1], 0.3, M, y=2, pah=0.03)
    cad(-60, 6.5, 12)
    cad(-47, 5, 9)
    cad(52, 7, 13)
    cad(20, 5, 8.6)
    halka_on(8.0, 0.38, M, yer=(-24, 2, 10.6))
    for i in range(10):
        a = PI2 * i / 10
        boru('t', [(-24, 2, 10.6), (-24 + 8 * COS(a), 2, 10.6 + 8 * S(a))], [0.16, 0.16], M, C.KOK, n=4, seg=6)
        kure('k', (-24 + 8 * COS(a), 1.6, 10.6 + 8 * S(a) - 0.8), 0.95, M, C.KOK, seg=16, hal=10)
    for s in (-1, 1):
        boru('ay', [(-24, 2.2, 10.6), (-24 + s * 5, 2.2, 0)], [0.32, 0.36], M, C.KOK, n=5, seg=8)
    N = [(26 + i * 1.6, 3, 8.5 + 6.5 * S(i * 0.42) * (1 - 0.012 * i)) for i in range(32)]     # hız treni rayı
    boru('ray', N, [0.34] * len(N), M, C.KOK, n=200, seg=8)
    for p in N[::2]:
        boru('ry', [p, (p[0], 3, 0)], [0.16, 0.18], M, C.KOK, n=4, seg=6)
    levha('kule', [(2, 0), (2.6, 15), (4.4, 15), (5, 0)][::-1], 1, M, y=2, pah=0.1)
    levha('kub', [(-0.6, 15), (3.5, 19.5), (7.6, 15)][::-1], 1, M, y=2, pah=0.1)
    cekim('ufuk', 1536, 240, 768, 236, 1, 0)


def zemin():
    """Dikişsiz taş döşeme (768 px); üst kenarı meydanın ufku. Dayanak: üst orta."""
    rnd = random.Random(11)
    T, satir, gen = 76.8, 5.2, 7.68
    R = ('#d9ccb4', '#d4c6ac', '#ded2bb', '#cfc1a6')
    kutu('alt', (0, -20, -0.52), (T + 40, 60, 0.6), malzeme('derz', '#bfae92', 0.95), pah=0.05)
    for k in range(9):
        L = [rnd.randrange(4) for _ in range(10)]
        for i in range(-2, 13):
            x = -T / 2 + (i + (0.5 if k % 2 else 0) + 0.5) * gen
            kutu('tas', (x, -satir * (k + 0.5), -0.5), (gen - 0.34, satir - 0.34, 1.0), malzeme('ts%d' % L[i % 10], R[L[i % 10]], 0.85), pah=0.24, parca=3)
    geri = isik_ayari(ana=0.84, dolgu=0.75, arka=0.4, dunya=0.85)
    cekim('zemin', 768, 150, 384, 0, 2, 26)
    geri()


def flama():
    n = 9
    ip = [(-20.4 + 40.8 * i / 40, 0, -0.5 - 3.4 * S(math.pi * i / 40)) for i in range(41)]
    boru('ip', ip, [0.12] * 41, AK(), C.KOK, n=140, seg=8)
    R = (MAVI, SARI, KIRAZ, '#fffdf6', '#7fc98f')
    for i in range(n):
        u = (i + 0.5) / n
        x, z = -20.4 + 40.8 * u, -0.5 - 3.4 * S(math.pi * u)
        e = bos('f', C.KOK, (x, -0.1, z), (0, 12 * COS(math.pi * u), 0))
        levha('fl', [(-1.55, 0), (1.55, 0), (0, -3.1)][::-1], 0.22, malzeme('fl%d' % (i % 5), R[i % 5], 0.6), e, pah=0.06)
    cekim('flama', 420, 78, 210, 2, 2, 0)


isler = [tane('tane_acik', '#ffe588', '#fffbe0'), tane('tane_orta', '#ffc631', '#ffefb0'), tane('tane_koyu', '#f59a2b', '#ffd9a0'), tane('tane_altin', '#ffd84a', '#fffbe0', True)]
isler += [misir(i) for i in range(4)] + toplar()
isler += [('kova_on', lambda: kova_yuz(True)), ('kova_arka', lambda: kova_yuz(False))]
isler += [alev(0), alev(1), alev(None), kabin(0), kabin(1)]
isler += [(f.__name__, f) for f in (tente, taban, direk, tabela, cark, cark_ayak, atlikarinca, salincak, cadir, ufuk, zemin, flama)]

if __name__ == '__main__':
    calistir(isler)
