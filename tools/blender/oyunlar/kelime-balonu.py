"""Kelime Balonu: çamaşır günü avlusu. Köpükçü Zıp (köpük tacı, halkalı üfleme çubuğu), sabun köpükleri, leğen, begonvilli çardak,
ipteki çamaşırlar (mendil, çorap, tişört, yastık), çarşaf, kireç badanalı avlu (bkz. arac.py).

Dayanak noktaları: Zıp → çubuğun HALKASI (atış oradan çıkar) · köpük → ortası · leğen → ön yüzünün yere değdiği yer · çamaşır → mandalın tuttuğu üst orta
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

PI2 = 2 * math.pi
EG = 6
K.PALET['zip'].update(atki='#D9468C', atki2='#B52E72')
KOPUK = lambda: malzeme('kopukb', '#ffffff', 0.45, sss=0.35, r2='#e3effb', aralik=(1.2, -1.6), isima=0.10)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
BEZ = lambda: malzeme('bez', '#ffffff', 0.85, isima=0.06)
BEZ2 = lambda: malzeme('bez2', '#d9dbe6', 0.85)
AHSAP = lambda: malzeme('ahsap', '#b98a5a', 0.75, gurultu=0.10, gurultu_olcek=1.3)
AHSAP2 = lambda: malzeme('ahsap2', '#9a6e42', 0.8, gurultu=0.10, gurultu_olcek=1.3)


# ---------------------------------------------------------------- sabun köpüğü
def kopuk_mal(i, ic=0.62):
    """İçi süt beyazı, kenarı yanardöner: renk açıya göre gezer, i ile döner. Yüzeyin ışığı yok (yansıma elle konur): harf hep okunur."""
    m = bpy.data.materials.new(f'kopuk{i}')
    nt = m.node_tree
    nt.nodes.clear()
    N = lambda t: nt.nodes.new(t)
    B = nt.links.new
    cik, kar, say, isi, kat = N('ShaderNodeOutputMaterial'), N('ShaderNodeMixShader'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeEmission'), N('ShaderNodeLayerWeight')
    kat.inputs[0].default_value = 0.5

    def rampa(L):
        r = N('ShaderNodeValToRGB')
        e = r.color_ramp.elements
        while len(e) < len(L):
            e.new(0.5)
        for el, (p, c) in zip(e, L):
            el.position, el.color = p, c
        return r
    g = lambda v: (v, v, v, 1)
    alfa = rampa([(0.0, g(ic)), (0.50, g(ic * 0.95)), (0.72, g(0.66)), (0.88, g(0.92)), (1.0, g(1.0))])
    kenar = rampa([(0.0, g(0)), (0.46, g(0.0)), (0.74, g(0.60)), (0.90, g(1)), (1.0, g(1))])
    tc, ay, at = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeMath')
    at.operation = 'ARCTAN2'
    B(tc.outputs['Object'], ay.inputs[0])
    B(ay.outputs[2], at.inputs[0])
    B(ay.outputs[0], at.inputs[1])
    mr = N('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = -math.pi, math.pi
    B(at.outputs[0], mr.inputs['Value'])
    R = ['#8fa2ff', '#7fd4f5', '#a7ecd6', '#fff0b8', '#ffb3d9', '#c39bff']
    R = R[2 * i % 6:] + R[:2 * i % 6]
    ren = rampa([(k / 6, renk(R[k % 6])) for k in range(7)])
    B(mr.outputs[0], ren.inputs[0])
    mix = N('ShaderNodeMix')
    mix.data_type = 'RGBA'
    dis = rampa([(0.0, g(0)), (0.955, g(0)), (0.985, g(1)), (1.0, g(1))])
    mix2 = N('ShaderNodeMix')
    mix2.data_type = 'RGBA'
    for q in (alfa, kenar, dis):
        B(kat.outputs['Facing'], q.inputs[0])
    B(kenar.outputs[0], mix.inputs[0])
    mix.inputs[6].default_value = renk('#ffffff')
    B(ren.outputs[0], mix.inputs[7])
    B(dis.outputs[0], mix2.inputs[0])
    B(mix.outputs[2], mix2.inputs[6])
    mix2.inputs[7].default_value = renk('#7d86c9')
    B(mix2.outputs[2], isi.inputs[0])
    B(alfa.outputs[0], kar.inputs[0])
    B(say.outputs[0], kar.inputs[1])
    B(isi.outputs[0], kar.inputs[2])
    B(kar.outputs[0], cik.inputs[0])
    return m


def yay(r, a0, a1, kal, y=-2.4, eb=None, n=14):
    """Kürenin yüzünde ışık yayı."""
    P = [(r * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))), y, r * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n)]
    boru('yay', P, [kal * (0.35 + 0.65 * math.sin(math.pi * i / (n - 1))) for i in range(n)], PARLAK(), eb or C.KOK, n=40, seg=12)


def kopuk(i):
    def f():
        kure('k', (0, 0, 0), 3.2, kopuk_mal(i), C.KOK, seg=96, hal=64)
        yay(2.45, 112, 160, 0.21)
        kure('n', (-0.42, -2.6, 2.52), (0.20, 0.05, 0.15), PARLAK(), C.KOK, seg=16, hal=10)
        yay(2.62, -62, -26, 0.12)
        cekim(f'kopuk_{i}', 68, 68, 34, 34, 4, 0)
    return f


def patlama(i):
    """Köpüğün pıt anı: açılan ince halka parçaları ve damlacıklar."""
    def f():
        rnd = random.Random(7 + i)
        M = kopuk_mal(1, 0.9)
        r = (3.4, 4.0, 4.5)[i]
        for k in range(7 if i == 0 else 9):
            a = 360 * k / (7 if i == 0 else 9) + rnd.uniform(-10, 10)
            if i < 2:
                P = [(r * math.cos(math.radians(a + d)), 0, r * math.sin(math.radians(a + d))) for d in range(-13 + 5 * i, 14 - 5 * i, 4)]
                boru('y', P, [0.20 - 0.06 * i] * len(P), malzeme('hly', '#ffffff', 0.4, isima=0.8), C.KOK, n=16, seg=10)
            q = r * rnd.uniform(0.88, 1.08) + 0.25 * i
            kure('d', (q * math.cos(math.radians(a + 22)), 0, q * math.sin(math.radians(a + 22))), rnd.uniform(0.20, 0.42) * (1 - 0.22 * i), M, C.KOK, seg=24, hal=16)
        cekim(f'kopuk_pat_{i}', 108, 108, 54, 54, 2.5, 0)
    return f


# ---------------------------------------------------------------- Köpükçü Zıp
def _bul(kok, ad, tur=None):
    return next(o for o in kok.children_recursive if o.name.split('.')[0] == ad and (tur is None or o.type == tur))


def kopukcu(ad, poz, donuk, yon, kuyruk=0.0, ufle=False, boy=(112, 78, 56, 18), film=True):
    """yon: çubuğun dünya yönü (x sağ, y içeri, z yukarı). Sahne, halka sıfır noktasına gelecek biçimde kaydırılır."""
    def f():
        kok = sincap('zip', poz, donuk, kuyruk)
        bas = _bul(kok, 'bas', 'EMPTY')
        T = [(0.05, -0.45, 2.18, 0.44), (0.18, 0.05, 2.36, 0.56), (0.02, 0.52, 2.16, 0.42), (-0.30, -0.12, 2.26, 0.46), (0.48, -0.28, 2.10, 0.34), (0.46, 0.34, 2.12, 0.33), (0.10, -0.08, 2.76, 0.36)]
        kaynastir('tac', T, KOPUK(), bas, aralik=0.05, yumusat=3)
        if ufle:                                                    # şişen yanaklar, üfleyen ağız
            for y in (-1, 1):
                kure('puf', (0.90, 0.66 * y, 0.68), (0.46, 0.42, 0.38), malzeme('krem_zip', '#fff0d2', 0.62, sss=0.12), bas, seg=48, hal=32)
                kure('pal', (1.12, 0.92 * y, 0.70), (0.16, 0.15, 0.12), malzeme('yanak_zip', '#ff9c7d', 0.6), bas, seg=20, hal=14)
            kure('oo', (1.36, 0, 0.56), (0.12, 0.17, 0.17), malzeme('agiz', '#8d2f2b', 0.5), bas, seg=24, hal=16)
        bpy.context.view_layer.update()
        el = _bul(kok, 'el_l').matrix_world.translation.copy()
        d = Vector(yon).normalized()
        r, uz = 0.92, 1.55 if ufle else 1.35
        m = el + d * (uz + r + 0.1)
        CB = malzeme('cubuk', '#3fa7d6', 0.35, kaplama=0.6, r2='#7fd0f0', aralik=(-1, 1))
        boru('cub', [el - d * 0.55, el, el + d * uz], (0.12, 0.13, 0.12), CB, C.KOK, n=12, seg=14)
        yan = d.cross(Vector((0, 1, 0))).normalized()
        ic = (Vector((0, 1, 0)) * 0.94 + yan * 0.34).normalized()   # halka bize dönük, az çevrik
        u = d
        v = ic.cross(u).normalized()
        P = [m + u * (r * math.cos(PI2 * i / 36)) + v * (r * math.sin(PI2 * i / 36)) for i in range(37)]
        boru('hal', P, [0.15] * 37, CB, C.KOK, n=90, seg=14)
        if film:
            z = kure('film', (0, 0, 0), (r * 0.93, 0.03, r * 0.93), kopuk_mal(0, 0.30), C.KOK, seg=40, hal=20)
            z.matrix_world = Matrix.Translation(m) @ Matrix((v, ic, u)).transposed().to_4x4()
        C.KOK.location = -m
        cekim(ad, *boy, 5, EG)
    return f


P_ = K.poz
ZIP = [
    ('zip_dur_0', P_(el_l=(0.78, 1.22, 1.95), el_r=(0.62, 0.95, 1.20), bas=(4, 4, 0), kuyruk=0.1), -66, (-0.30, -0.1, 1.0), 0, False),
    ('zip_dur_1', P_(el_l=(0.78, 1.24, 2.02), el_r=(0.62, 0.95, 1.24), bas=(-3, 6, 0), kuyruk=0.55, ezil=1.02, goz='kirp', kulak=5), -66, (-0.24, -0.1, 1.0), 4, False),
    ('zip_ufle_orta', P_(el_l=(1.38, 0.80, 2.12), el_r=(0.75, 0.95, 1.60), bas=(0, 27, 0), kuyruk=-0.4, ezil=1.05, kulak=-8, egil=-3), -46, (0.62, -0.1, 1.0), 0, True),
    ('zip_ufle_yan', P_(el_l=(1.42, 0.60, 1.98), el_r=(0.62, 0.95, 1.50), bas=(0, 10, 0), kuyruk=-0.6, egil=6, kulak=-10), -36, (0.80, -0.05, 0.85), 0, True),
    ('zip_sevinc_0', P_(kalca=0.0, ezil=0.96, el_l=(0.10, 1.40, 2.55), el_r=(0.40, 1.40, 2.55), kuyruk=0.6, goz='mutlu', agiz='acik', kulak=8, bas=(5, 4, 0)), -70, (-0.42, -0.1, 1.0), 4, False),
    ('zip_sevinc_1', P_(kalca=0.45, ezil=1.08, el_l=(0.05, 1.42, 2.95), el_r=(0.35, 1.42, 2.95), ayak_l=(0.25, 0.42, -14), ayak_r=(-0.25, 0.42, -14), kuyruk=-0.5, goz='mutlu', agiz='acik', kulak=-14, bas=(-5, 8, 0)), -70, (-0.30, -0.1, 1.0), -4, False),
    ('zip_sasir', P_(el_l=(0.80, 1.25, 1.72), el_r=(1.05, 0.40, 2.30), bas=(9, -3, 0), kulak=26, kuyruk=-0.5, ezil=0.97, agiz='uzgun'), -62, (-0.45, -0.1, 1.0), 0, False),
]


# ---------------------------------------------------------------- leğen
def torna(ad, profil, mal, eb=None, seg=96):
    """[(r, z)] kesitini z çevresinde döndürür."""
    v, f, n = [], [], len(profil)
    for r, z in profil:
        v += [(r * math.cos(PI2 * j / seg), r * math.sin(PI2 * j / seg), z) for j in range(seg)]
    for i in range(n - 1):
        for j in range(seg):
            f.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    return nesne(ad, v, f, mal, eb or C.KOK)


def legen():
    MV = malzeme('leg', '#2f93c4', 0.32, kaplama=0.7, r2='#62c2ea', aralik=(0, 6))
    d = bos('d', C.KOK, (0, 4.0, 0))
    d.scale = (1, 0.42, 1)
    prof = [(0.1, 0.0), (7.0, 0.0), (7.5, 0.15), (7.8, 0.6)] + [(7.8 + 2.3 * t ** 1.25, 0.6 + 4.9 * t) for t in (0.2, 0.4, 0.6, 0.8, 1.0)] + [(9.6, 5.4), (8.8, 3.6), (7.6, 1.2)]
    torna('govde', prof, MV, d)
    for z, r, k in ((5.5, 10.15, 0.42), (3.55, 9.18, 0.16), (1.35, 8.15, 0.16)):
        boru('kenar', [(r * math.cos(PI2 * i / 72), r * math.sin(PI2 * i / 72), z) for i in range(73)], [k] * 73, MV, d, n=180, seg=14)
    for s in (-1, 1):
        boru('kulp', [(s * 9.6, -1.6, 4.6), (s * 11.1, -1.7, 4.9), (s * 11.3, -1.7, 3.5), (s * 9.3, -1.6, 3.0)], (0.36, 0.40, 0.40, 0.34), malzeme('kulp', '#2580ad', 0.35, kaplama=0.6), d, n=30, seg=16)
    rnd = random.Random(4)
    T = []
    for i in range(34):
        a = rnd.uniform(0, PI2)
        q = math.sqrt(rnd.random())
        T.append((8.4 * q * math.cos(a), 4.0 + 3.2 * q * math.sin(a), 5.2 + 1.7 * (1 - q * q) + rnd.uniform(-0.2, 0.3), rnd.uniform(0.9, 1.7)))
    kaynastir('kop', T, KOPUK(), C.KOK, aralik=0.12, yumusat=2)
    for x, z, r, i in ((-5.6, 7.1, 0.95, 0), (-3.9, 7.6, 0.62, 1), (6.4, 7.0, 0.80, 2), (4.7, 7.7, 0.55, 0)):
        kure('b', (x, 1.0, z), r, kopuk_mal(i, 0.45), C.KOK, seg=40, hal=26)
    cekim('legen', 240, 104, 120, 94, 3, EG)


def legen_kopuk(i):
    """Leğenin önüne taşan köpük; oyun iki tanesini ayrı ayrı şişirip söndürür."""
    def f():
        rnd = random.Random(20 + i)
        T = [(x * 1.15 + rnd.uniform(-0.2, 0.2), rnd.uniform(-0.4, 0.4), rnd.uniform(-0.3, 0.25) - 0.10 * x * x * (0.5 if i else 1), rnd.uniform(0.62, 1.15)) for x in (-2, -1, 0, 1, 2)]
        T += [(-0.6 + i, -0.2, 0.95, 0.75), (0.5 - i * 0.9, 0.1, -1.0, 0.62)]
        kaynastir('k', T, KOPUK(), C.KOK, aralik=0.07, yumusat=2)
        kure('b', (1.7 - 3.2 * i, -0.8, 0.95), 0.50, kopuk_mal(i, 0.5), C.KOK, seg=36, hal=24)
        cekim(f'legen_kopuk_{i}', 76, 48, 38, 26, 3, EG)
    return f


# ---------------------------------------------------------------- çardak ve begonvil
YPR = ['#3f8f46', '#56a852', '#2f7a3e']
CCK = ['#d9468c', '#e8609f', '#c2347a', '#ef7fb3']


def cicek3(yer, olcek, yon, rnd):
    """Begonvil çiçeği: üç pembe taç yaprak, ortada krem nokta. yon: baktığı yön."""
    b = bos('c', C.KOK, yer)
    b.rotation_euler = Vector(yon).to_track_quat('Z', 'Y').to_euler()
    M = malzeme('cc' + (c := rnd.choice(CCK)), c, 0.6, sss=0.18)
    d0 = rnd.uniform(0, 120)
    for k in range(3):
        a = math.radians(d0 + 120 * k)
        kure('y', (0.30 * olcek * math.cos(a), 0.30 * olcek * math.sin(a), 0.10), (0.40 * olcek, 0.31 * olcek, 0.10 * olcek), M, b, rot=(0, -28, math.degrees(a)), seg=16, hal=10)
    kure('o', (0, 0, 0.16 * olcek), 0.085 * olcek, malzeme('krm', '#fff3c9', 0.5), b, seg=10, hal=8)


def yaprak1(yer, olcek, yon, rnd):
    y = kure('yp', yer, (0.46 * olcek, 0.27 * olcek, 0.07 * olcek), malzeme('yp' + (c := rnd.choice(YPR)), c, 0.6, sss=0.08), C.KOK, seg=14, hal=8)
    q = Vector(yon).to_track_quat('Z', 'Y')
    y.rotation_euler = q.to_euler()
    y.rotation_euler.rotate_axis('Z', rnd.uniform(0, PI2))


def begonvil(ad, kutle, n_c, n_y, tohum, cerceve):
    """kutle: [(x, y, z, r)] küreleri; yüzlerine çiçek ve yaprak dizilir."""
    def f():
        rnd = random.Random(tohum)
        kaynastir('ic', [(x, y + 0.25, z, r * 0.86) for x, y, z, r in kutle], malzeme('icy', '#2c6b39', 0.85, r2='#4a9a4a', aralik=(-3, 2)), C.KOK, aralik=0.12, yumusat=2)
        def nokta():
            x, y, z, r = rnd.choices(kutle, [q[3] ** 2 for q in kutle])[0]
            v = Vector((rnd.gauss(0, 1), -abs(rnd.gauss(0.5, 0.7)), rnd.gauss(0.15, 1))).normalized()
            p = Vector((x, y, z)) + v * r * rnd.uniform(0.90, 1.05)
            ici = any((p - Vector(q[:3])).length < q[3] * 0.82 for q in kutle)
            return None if ici else (p, v)
        for say, is_, lo, hi in ((n_y, yaprak1, 0.85, 1.25), (n_c, cicek3, 0.95, 1.35)):
            k = 0
            while k < say:
                q = nokta()
                if q:
                    is_(q[0], rnd.uniform(lo, hi), q[1] + Vector((0, -0.35, 0)), rnd)
                    k += 1
        cekim(ad, *cerceve, 3, EG)
    return f


BEG = {
    'begonvil_0': ([(-4.6, 0, 0.2, 1.5), (-2.4, 0, 0.7, 2.0), (0.2, -0.2, 0.9, 2.2), (2.8, 0, 0.5, 1.9), (4.8, 0, 0.1, 1.4), (-1.2, -0.3, -1.0, 1.5), (1.6, -0.3, -1.1, 1.3), (0.2, -0.3, -2.2, 0.9)], 80, 120, 3, (150, 84, 75, 40)),
    'begonvil_1': ([(-2.9, 0, 0.1, 1.3), (-0.9, 0, 0.6, 1.7), (1.4, -0.1, 0.4, 1.6), (3.0, 0, 0.0, 1.1), (-1.9, -0.2, -1.3, 1.0), (-2.1, -0.2, -2.6, 0.75)], 50, 80, 8, (100, 76, 50, 34)),
    'begonvil_dal': ([(0, 0, -0.6, 1.7), (0.5, -0.1, -2.6, 1.45), (0.2, -0.1, -4.6, 1.2), (-0.4, -0.1, -6.4, 0.95), (-0.7, -0.1, -7.9, 0.7), (-0.8, -0.1, -9.0, 0.45)], 60, 90, 5, (66, 128, 33, 18)),
}


def kiris():
    """Çardağın kirişi: 200 px'te bir kendini yineler. Dayanak: kirişin alt kenarı."""
    kutu('k', (0, 0, 1.15), (60.0, 2.0, 2.3), AHSAP(), C.KOK, pah=0.22)
    for i in range(-3, 4):
        x = i * 5.0 + 2.5
        kutu('m', (x, -0.6, 2.75), (1.35, 6.0, 1.15), AHSAP2(), C.KOK, pah=0.20)
        kure('civi', (x, -3.62, 2.75), (0.20, 0.08, 0.20), malzeme('civi', '#6b4a2c', 0.4), C.KOK, seg=14, hal=8)
    cekim('kiris', 200, 40, 100, 37, 3, EG)


def direk():
    kutu('g', (0, 0, 20), (2.0, 2.0, 40.6), AHSAP(), C.KOK, pah=0.28)
    kutu('t', (0, -0.1, 0.7), (3.4, 3.0, 1.7), malzeme('tasb', '#e9e0d2', 0.85, gurultu=0.06), C.KOK, pah=0.35)
    for z in (13.6, 26.8):
        for i in range(3):
            boru('ipi', [(1.12 * q, -1.12, z + 0.32 * i) for q in (-1, 0, 1)], (0.20, 0.20, 0.20), malzeme('sarg', '#efe2c4', 0.8), C.KOK, n=8, seg=10)
    cekim('direk', 44, 412, 22, 405, 2, EG)


# ---------------------------------------------------------------- çamaşırlar (beyaz; rengi oyun verir). Ön yüz düz: harf okunur
def dikis(P, mal=None, y=-0.24, kal=0.055):
    """Kenar boyunca kesik dikiş."""
    for a, b in zip(P[:-1], P[1:]):
        a, b = Vector((a[0], y, a[1])), Vector((b[0], y, b[1]))
        n = max(1, round((b - a).length / 0.42))
        for i in range(n):
            boru('ds', [a + (b - a) * ((i + 0.15) / n), a + (b - a) * ((i + 0.75) / n)], (kal, kal), mal or malzeme('dks', '#b9bccd', 0.7), C.KOK, n=3, seg=6)


def dalgali_alt(x0, x1, z0, z1, r, dal=0.14, kac=3, n=30):
    """Üst köşeleri yuvarlak, alt kenarı hafif dalgalı bez."""
    P = [(x1 - (x1 - x0) * i / n, z0 + dal * math.sin(PI2 * kac * i / n)) for i in range(n + 1)][::-1]
    U = [q for q in yuvarlak(x0, x1, z0, z1, r) if q[1] > (z0 + z1) / 2]
    return P + U


def mendil():
    levha('m', dalgali_alt(-3.6, 3.6, -7.1, 0.05, 0.35), 0.42, BEZ(), C.KOK, pah=0.14)
    dikis([(-3.1, -0.5), (-3.1, -6.5), (3.1, -6.5), (3.1, -0.5), (-3.1, -0.5)])
    cekim('mendil', 80, 80, 40, 4, 4, EG)


def corap():
    yarim = lambda cx, cz, rx, rz, a0, a1, n=12: [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + rz * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    P = [(-2.9, 0.0), (-2.9, -4.6)] + yarim(-0.7, -5.0, 2.2, 2.2, 180, 270) + yarim(2.3, -5.6, 1.6, 1.6, -90, 90) + yarim(2.45, -3.3, 0.65, 0.65, 255, 180, 4) + [(1.8, 0.0)]
    levha('c', P, 0.9, BEZ(), C.KOK, pah=0.24)
    levha('lastik', yuvarlak(-3.05, 1.95, -1.25, 0.12, 0.35), 1.1, BEZ2(), C.KOK, pah=0.30)
    levha('burun', [q for q in yarim(2.3, -5.6, 1.62, 1.62, -90, 90)] + [(2.0, -4.6), (2.0, -6.6)], 1.0, BEZ2(), C.KOK, pah=0.30)
    for x in (-2.2, -1.4, -0.6, 0.2, 1.0):
        boru('t', [(x, -0.56, -0.05), (x, -0.56, -1.05)], (0.07, 0.07), malzeme('dks', '#b9bccd', 0.7), C.KOK, n=4, seg=8)
    cekim('corap', 80, 80, 36, 4, 4, EG)


def tisort():
    P = [(-1.25, 0.0), (-2.5, -0.15), (-3.85, -1.75), (-2.95, -2.75), (-2.35, -2.25)] + [(-2.35 + 4.7 * i / 16, -7.1 + 0.10 * math.sin(PI2 * 2 * i / 16)) for i in range(17)] + [(2.35, -2.25), (2.95, -2.75), (3.85, -1.75), (2.5, -0.15), (1.25, 0.0)]
    P += [(1.25 * math.cos(math.radians(a)), -0.85 * math.sin(math.radians(a))) for a in range(15, 166, 15)]
    levha('t', P[::-1], 0.55, BEZ(), C.KOK, pah=0.18)
    boru('yaka', [(1.32 * math.cos(math.radians(a)), -0.20, -0.95 * math.sin(math.radians(a))) for a in range(0, 181, 15)], [0.17] * 13, BEZ2(), C.KOK, n=30, seg=12)
    dikis([(-2.0, -6.7), (2.0, -6.7)], y=-0.30)
    for s in (-1, 1):
        dikis([(s * 3.55, -1.95), (s * 2.78, -2.55)], y=-0.30)
    cekim('tisort', 80, 80, 40, 4, 4, EG)


def yastik():
    us = lambda t: math.copysign(abs(t) ** 0.40, t)
    cek_ = lambda x, z: (x * (0.92 + 0.10 * z * z), z * (0.92 + 0.10 * x * x))         # köşeler sivri, kenarlar içe çekik
    def s(x, y, z):
        a, b = cek_(us(x), us(z))
        return a, y * (1 - 0.45 * max(abs(x), abs(z)) ** 4), b
    kure('y', (0, 0, -3.55), (3.55, 1.15, 3.30), BEZ(), C.KOK, sekil=s, seg=128, hal=96)
    n = 120
    P = []
    for i in range(n + 1):
        a = PI2 * i / n
        x, z = cek_(us(math.cos(a)), us(math.sin(a)))
        P.append((3.55 * x, 0, -3.55 + 3.30 * z))
    boru('fit', P, [0.20] * (n + 1), BEZ2(), C.KOK, n=260, seg=12)
    for x in (-2.2, 2.2):
        kutu('as', (x, 0, -0.15), (0.45, 0.25, 1.1), BEZ2(), C.KOK, pah=0.08)
    cekim('yastik', 80, 80, 40, 4, 4, EG)


def mandal(i):
    def f():
        M = malzeme(f'mn{i}', ('#dfae74', '#e8609f')[i], 0.6, kaplama=0.2, r2=('#f3cf9c', '#ff9ac6')[i], aralik=(-1.5, 1.2))
        for s in (-1, 1):
            levha('k', [(s * 0.06, 1.45), (s * 0.06, -1.50), (s * 0.44, -1.45), (s * 0.55, -0.3), (s * 0.46, 1.35)][::s], 0.75, M, C.KOK, pah=0.10)
        for z in (0.05, 0.28):
            boru('yy', [(-0.62, -0.42, z), (0.62, -0.42, z)], (0.085, 0.085), malzeme('tel', '#8b93a5', 0.3, metal=0.6), C.KOK, n=5, seg=10)
        cekim(f'mandal_{i}', 18, 36, 9, 16, 4, EG)
    return f


def kumas_yuzey(ad, gen, yuk, y_fn, mal, nx=90, nz=60, z_fn=None):
    """Kıvrımlı bez: üst kenarı z=0'da asılı. y_fn(u, v): öne arkaya kıvrım; z_fn: alt kenarın dalgası."""
    v, f = [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            u, w = i / nx, j / nz
            v.append(((u - 0.5) * gen, y_fn(u, w), -w * yuk + (z_fn(u, w) if z_fn else 0)))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + nx + 1, a + nx + 2, a + 1))
    o = nesne(ad, v, f, mal, C.KOK)
    m = o.modifiers.new('k', 'SOLIDIFY')
    m.thickness = 0.16
    return o


def carsaf_mal(ad, boy):
    """Beyaz çarşaf; alt eteğinde iki mavi şerit."""
    m = malzeme(ad, '#ffffff', 0.85, r2='#8fd0ee', aralik=(0, 1))
    r = next(n for n in m.node_tree.nodes if n.type == 'VALTORGB').color_ramp
    r.interpolation = 'CONSTANT'
    es = next(n for n in m.node_tree.nodes if n.type == 'MAP_RANGE')
    es.inputs['From Min'].default_value, es.inputs['From Max'].default_value = -boy, 0
    B, M_ = renk('#fffdf8'), renk('#9bd4ef')
    L = [(0.0, B), (0.055, M_), (0.095, B), (0.115, M_), (0.13, B)]
    while len(r.elements) < len(L):
        r.elements.new(0.5)
    for e, (p, c) in zip(r.elements, L):
        e.position, e.color = p, c
    return m


def carsaf():
    kenar = lambda u: max(0, abs(u - 0.5) * 2 - 0.72) / 0.28         # kıvrım yalnız iki yanda: ortası düz, resim ve yazı oraya gelir
    kumas_yuzey('c', 24, 16.4, lambda u, w: 0.85 * kenar(u) * math.sin(u * 62) * (0.5 + 0.5 * w), carsaf_mal('cm', 16.4), 140, 40,
                lambda u, w: -0.22 * w * math.sin(PI2 * 3 * u))
    geri = isik_ayari(0.72, 0.6, 0.3, 0.92)
    cekim('carsaf', 252, 178, 126, 5, 3, EG)
    geri()


def carsaf_ucan():
    """Rüzgârda sağa savrulan çarşaf (sahnenin yanında, sessiz ayrıntı)."""
    kumas_yuzey('c', 25, 19, lambda u, w: 2.6 * (0.25 + w) * math.sin(u * 12.5 + w * 2.2) - 1.2 * w * w, carsaf_mal('cu', 19), 120, 80,
                lambda u, w: 2.2 * w * w * u + 0.5 * w * math.sin(u * 9 + 1))
    o = C.KOK.children[0]
    for v in o.data.vertices:
        w = -v.co.z / 19
        v.co.x += 3.4 * max(0, w) ** 1.6
    geri = isik_ayari(0.72, 0.6, 0.3, 0.85)
    cekim('carsaf_ucan', 330, 220, 140, 6, 2, EG)
    geri()


# ---------------------------------------------------------------- avlu
def pencere(x, z, k=1.0):
    d = bos('pen', C.KOK, (x, -0.2, z))
    d.scale = (k,) * 3
    MV, MV2 = malzeme('panj', '#6db7da', 0.6), malzeme('panj2', '#8ccbe8', 0.6)
    kutu('per', (0, 0.1, 0), (13.4, 1.0, 16.4), malzeme('per', '#efe5d6', 0.85), d, pah=0.3)
    kutu('cam', (0, -0.15, 0), (11.2, 0.9, 14.2), malzeme('cam', '#bfe0ee', 0.25, kaplama=0.8, r2='#e6f6fb', aralik=(-7, 7)), d, pah=0.1)
    for q in ((0, 0, 0.55, 14.2), (0, 1.2, 11.2, 0.55)):
        kutu('cita', (q[0], -0.55, q[1]), (q[2], 0.6, q[3]), malzeme('per', '#efe5d6', 0.85), d, pah=0.1)
    for s in (-1, 1):
        p = bos('p', d, (s * 9.9, -0.6, 0), (0, 0, s * -10))
        kutu('ka', (0, 0, 0), (6.4, 0.7, 15.6), MV, p, pah=0.18)
        for i in range(9):
            kutu('l', (0, -0.42, -6.2 + 1.55 * i), (5.0, 0.35, 1.0), MV2, p, pah=0.12)
    kutu('pervaz', (0, -1.2, -8.9), (15.4, 2.6, 1.0), malzeme('tasb', '#e9e0d2', 0.85, gurultu=0.06), d, pah=0.25)


def kapi(x, k=1.0):
    d = bos('kap', C.KOK, (x, -0.2, 0))
    d.scale = (k,) * 3
    n = 20
    kem = lambda g, h: [(g, 0)] + [(g * math.cos(math.pi * i / n), h + g * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(-g, 0)]
    levha('cer', kem(8.2, 19), 1.0, malzeme('tasb', '#e9e0d2', 0.85, gurultu=0.06), d, pah=0.3)
    levha('kap', kem(6.6, 19), 1.4, malzeme('kapi', '#7cc0de', 0.6, r2='#96d2ec', aralik=(0, 26)), d, pah=0.2)
    for i in range(-2, 3):
        h = 19 + math.sqrt(max(0, 6.4 ** 2 - (i * 2.55) ** 2))
        kutu('oluk', (i * 2.55, -0.72, h / 2), (0.16, 0.16, h - 0.4), malzeme('oluk', '#5ba4c6', 0.7), d, pah=0.04)
    kure('tok', (4.6, -1.1, 11.5), 0.55, malzeme('tok', '#e8b64a', 0.3, metal=0.4), d, seg=24, hal=16)
    kutu('esik', (0, -1.6, 0.4), (18, 4.2, 0.9), malzeme('tasb', '#e9e0d2', 0.85, gurultu=0.06), d, pah=0.25)


def avlu(ad, gen, yuk, yer, parcalar, kat=1.2):
    """gen × yuk; yer: duvarın dibinin karedeki yüksekliği (alttan, px). parcalar(): duvardaki pencere, kapı."""
    def f():
        G, H = gen / 10, yuk / 10
        rnd = random.Random(11)
        D = malzeme('duvar', '#fbf6ec', 0.9, gurultu=0.018, gurultu_olcek=0.12)
        kutu('duvar', (0, 1.5, H / 2), (G + 40, 2, H + 30), D, C.KOK, pah=0.05)
        kutu('etek', (0, 0.3, 3.2), (G + 40, 0.6, 6.4), malzeme('etek', '#d3e8f1', 0.9, gurultu=0.02, gurultu_olcek=0.2), C.KOK, pah=0.2)
        for _ in range(int(G / 17)):                                # badananın altından görünen birkaç taş
            x, z = rnd.uniform(-G / 2, G / 2), rnd.uniform(12, H - 4)
            if abs(x) > G * 0.27:
                for k in range(3):
                    kutu('ts', (x + 3.1 * k + rnd.uniform(-0.3, 0.3), 0.55, z + (k % 2) * 1.7), (2.8, 0.2, 1.45), malzeme('tsd', '#f0e6d5', 0.95), C.KOK, pah=0.08)
        # taş zemin
        z0 = -0.1
        kutu('alt', (0, -150, z0 - 1.2), (G + 60, 304, 2), malzeme('derz', '#cdbb9f', 0.95), C.KOK, pah=0.02)
        T = [malzeme(f'zt{i}', c, 0.9, gurultu=0.03, gurultu_olcek=0.5) for i, c in enumerate(('#e3d3bc', '#eadcc8', '#dccab0', '#e7d8c2'))]
        y, sat = -0.8, 0
        while y > -yer / 10 / math.sin(math.radians(EG)) - 30:
            d = (21.0, 26.0, 32.0, 38.0, 44.0, 50.0, 56.0)[min(sat, 6)]
            x = -G / 2 - 14 + (sat % 2) * 5 + rnd.uniform(-2, 0)
            while x < G / 2 + 12:
                w = rnd.uniform(13, 21)
                kutu('zt', (x + w / 2, y - d / 2, z0 - 0.4), (w - 0.5, d - 3.2, 1.0), rnd.choice(T), C.KOK, pah=0.35)
                x += w
            y -= d
            sat += 1
        parcalar()
        geri = isik_ayari(0.66, 0.58, 0.3, 0.94)                    # badana patlamasın: beyaz köpük ve çarşaf duvardan açık kalır
        cekim(ad, gen, yuk, gen / 2, yuk - yer, kat, EG)
        geri()
    return f


def genis_parca():
    pencere(-55, 30, 0.62)
    kapi(55.5, 0.86)


def dik_parca():
    kapi(29.0, 0.66)
    pencere(-26.5, 20.5, 0.46)


calistir([
    *((f'kopuk_{i}', kopuk(i)) for i in range(3)),
    *((f'kopuk_pat_{i}', patlama(i)) for i in range(3)),
    *((z[0], kopukcu(*z)) for z in ZIP),
    ('legen', legen), ('legen_kopuk_0', legen_kopuk(0)), ('legen_kopuk_1', legen_kopuk(1)),
    *((ad, begonvil(ad, *q)) for ad, q in BEG.items()),
    ('kiris', kiris), ('direk', direk),
    ('mendil', mendil), ('corap', corap), ('tisort', tisort), ('yastik', yastik), ('mandal_0', mandal(0)), ('mandal_1', mandal(1)),
    ('carsaf', carsaf), ('carsaf_ucan', carsaf_ucan),
    ('avlu', avlu('avlu', 1536, 700, 96, genis_parca)), ('avlu_dik', avlu('avlu_dik', 780, 1080, 150, dik_parca)),
])
