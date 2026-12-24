"""Hava Hokeyi çizimleri: okulun teneffüs salonu. Tepeden hava masası, tokmaklar, disk, duba, buz kalkan; formalı Zıp ile Top, üç kupa, salon (yatay ve dik).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/hava-hokeyi.py -- --cikis <klasör> [--parca zip_*,masa] [--ornek 14]
Masa tam tepeden çekilir ve ışığı dört yandan eşittir: dikey ekranda oyun onu 90 derece çevirir. Kale ağzını oyun çizer (genişliği maça göre değişir).
Rakip hayvanlar, konfeti ve flama kitaplıktan hazır alınır (matematik-kafe; kitaplik.py al).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI, PI2 = math.sin, math.cos, math.pi, 2 * math.pi
EG = 8
BEYAZ = lambda: malzeme('beyazp', '#fffdf6', 0.55, sss=0.05)
LACI = lambda: malzeme('laci', '#1d3461', 0.35, kaplama=0.45)


def mat(m):
    """Parlamasız: ışık ve kamera aynı yerde (tepede) olunca parlak yüzey bembeyaz görünür."""
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Coat Weight'].default_value, p.inputs['Roughness'].default_value, p.inputs['Specular IOR Level'].default_value = 0, 0.95, 0.05
    return m


def daire(r, n=64, a0=0.0, a1=PI2, x=0.0, y=0.0):
    return [(x + r * COS(a0 + (a1 - a0) * i / n), y + r * S(a0 + (a1 - a0) * i / n)) for i in range(n if a1 - a0 > 6.28 else n + 1)]


def yuvar(w, h, r, n=14):
    """Köşeleri yuvarlak dikdörtgen (yarı en, yarı boy, yarıçap); saat yönünün tersine."""
    P = []
    for cx, cy, a in ((w - r, h - r, 0), (r - w, h - r, PI / 2), (r - w, r - h, PI), (w - r, r - h, 1.5 * PI)):
        P += [(cx + r * COS(a + PI / 2 * i / n), cy + r * S(a + PI / 2 * i / n)) for i in range(n + 1)]
    return P


def yatik(ad, cevreler, z0, z1, mal, pah=0.1, eb=None):
    """(x, y) çevrelerinden yatık levha: ilki dışı, sonrakiler deliği. Çevreler pah payı düşülmüş verilir."""
    c = bpy.data.curves.new(ad, 'CURVE')
    c.dimensions, c.fill_mode = '2D', 'BOTH'
    c.extrude, c.bevel_depth, c.bevel_resolution = max(0.001, (z1 - z0) / 2 - pah), pah, 4
    for P in cevreler:
        s = c.splines.new('POLY')
        s.points.add(len(P) - 1)
        for p, (x, y) in zip(s.points, P):
            p.co = (x, y, 0, 1)
        s.use_cyclic_u, s.use_smooth = True, True
    c.materials.append(mal)
    o = bpy.data.objects.new(ad, c)
    bpy.context.scene.collection.objects.link(o)
    o.parent, o.location = eb or C.KOK, (0, 0, (z0 + z1) / 2)
    return o


def torna(ad, profil, mal, eb=None, yer=(0, 0, 0), n=96, sik=6):
    """(yarıçap, z) çizgisini düşey eksende döndürür."""
    P = [(max(0.0, p.x), p.y) for p in egri([Vector((r, z)) for r, z in profil], sik * len(profil))] if sik > 1 else profil
    v = [(r * COS(PI2 * j / n), r * S(PI2 * j / n), z) for r, z in P for j in range(n)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple((len(P) - 1) * n + j for j in range(n))]
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    return o


def yildizp(r, ic=0.46, n=5, don=PI / 2):
    return [((r if k % 2 == 0 else r * ic) * COS(don + PI * k / n), (r if k % 2 == 0 else r * ic) * S(don + PI * k / n)) for k in range(2 * n)]


def dik_isik(f, ana=1.0, dolgu=0.35, arka=0.0, dunya=1.0):
    """Işık tam tepeden: gölge hiçbir yana düşmez, parça her yöne çevrilebilir."""
    o = bpy.data.objects['ana']
    e, o.rotation_euler = tuple(o.rotation_euler), (0, 0, 0)
    geri = isik_ayari(ana, dolgu, arka, dunya)
    f()
    geri()
    o.rotation_euler = e


# ================================================================ masa (tam tepeden, 800x480 + çerçeve 22)
def masa():
    D = odunc('satranc')
    AH = [mat(D.ahsap('cerceve_x', '#c98f55', 0.10, 'x', 0.45)), mat(D.ahsap('cerceve_y', '#c4894f', 0.10, 'y', 0.45))]
    W, H, R, Q = 42.1, 26.1, 7.6, 0.45                                 # dış yarı ölçüler, köşe, pah
    w, h, r = 39.4, 23.4, 6.2                                          # iç kenar lacivert bandın altında kalır

    def bar(yan):
        """Çerçevenin bir kenarı: köşede 45 derece birleşir."""
        d = 0 if yan in 'ua' else 1
        dis = [(W - Q - (R - Q) + (R - Q) * COS(a), H - Q - (R - Q) + (R - Q) * S(a)) for a in [PI / 4 + PI / 4 * i / 10 for i in range(11)]]
        ic = [(w - r + r * COS(a), h - r + r * S(a)) for a in [PI / 4 + PI / 4 * i / 10 for i in range(11)]]
        if d:                                                          # kısa kenar: köşe yayının öbür yarısı
            dis = [(W - Q - (R - Q) + (R - Q) * COS(a), H - Q - (R - Q) + (R - Q) * S(a)) for a in [PI / 4 * (1 - i / 10) for i in range(11)]]
            ic = [(w - r + r * COS(a), h - r + r * S(a)) for a in [PI / 4 * (1 - i / 10) for i in range(11)]]
            P = dis + [(x, -y) for x, y in dis[::-1]] + [(x, -y) for x, y in ic] + ic[::-1]
            P = P if yan == 'g' else [(-x, y) for x, y in P[::-1]]
        else:
            P = dis + [(-x, y) for x, y in dis[::-1]] + [(-x, y) for x, y in ic] + ic[::-1]
            P = P if yan == 'u' else [(x, -y) for x, y in P[::-1]]
        yatik('kenar', [P], -0.4, 2.0, AH[d], pah=Q)
    for y in 'uagl':
        bar(y)
    # lacivert bant: iç kenarı mantıksal duvar (14), köşe yarıçapı 60
    yatik('bant', [yuvar(39.95 - 0.28, 23.95 - 0.28, 7.0), yuvar(38.6 + 0.28, 22.6 + 0.28, 6.28)[::-1]], 0.2, 2.35, mat(malzeme('lacim', '#1d3461')), pah=0.28)
    yatik('ince', [yuvar(40.35 - 0.07, 24.35 - 0.07, 7.3), yuvar(40.05 + 0.07, 24.05 + 0.07, 7.1)[::-1]], 0.4, 2.2, mat(malzeme('acikc', '#ecc78c')), pah=0.07)
    BUZ = mat(malzeme('buz', '#eaf6fb'))
    kutu('buz', (0, 0, -0.5), (79, 47, 1.0), BUZ, C.KOK, pah=0.01)
    # hava delikleri: 20 px arayla, belli belirsiz
    v, f, n = [], [], 8
    for i in range(-19, 20):
        for j in range(-11, 12):
            k = len(v)
            v += [(i * 2 + 0.085 * COS(PI2 * q / n), j * 2 + 0.085 * S(PI2 * q / n), 0.012) for q in range(n)]
            f.append(tuple(range(k, k + n)))
    nesne('delik', v, f, mat(malzeme('delik', '#c6dfec')), C.KOK, duz=True)
    CZ = mat(malzeme('cizgi', '#94c6e0'))
    yatik('orta', [[(-0.2, -23), (0.2, -23), (0.2, 23), (-0.2, 23)]], 0.005, 0.02, CZ, pah=0.001)
    yatik('daire', [daire(8.0, 96), daire(7.6, 96)[::-1]], 0.005, 0.022, CZ, pah=0.001)
    yatik('nokta', [daire(1.4, 48)], 0.005, 0.024, CZ, pah=0.001)
    for s in (-1, 1):                                                  # iki yarının başlama noktaları
        for t in (-1, 1):
            yatik('nk', [daire(0.55, 32, x=20 * s, y=12 * t)], 0.005, 0.024, mat(malzeme('cizgi2', '#b9d9ea')), pah=0.001)
    dik_isik(lambda: cekim('masa', 844, 524, 422, 262, 2, 90), ana=0.80, dolgu=0.10, dunya=1.0)


# ================================================================ oyun takımı (tepeden)
def tokmak(ad, r1, r2, koyu):
    def f():
        A_ = malzeme('t' + ad, r1, 0.28, kaplama=0.6)
        torna('govde', [(2.6, 0.0), (2.98, 0.25), (3.0, 0.75), (2.86, 1.05), (2.55, 1.12), (2.3, 0.95), (2.05, 0.62), (1.55, 0.55), (0.02, 0.55)], A_)
        torna('oluk', [(2.18, 0.60), (2.16, 0.70), (1.6, 0.66), (1.2, 0.66)], malzeme('ti' + ad, koyu, 0.5), sik=3)
        torna('tutamak', [(1.36, 0.55), (1.30, 1.0), (1.12, 1.6), (1.16, 2.2), (1.28, 2.6), (1.10, 2.98), (0.6, 3.14), (0.02, 3.18)], malzeme('tu' + ad, r2, 0.25, kaplama=0.7))
        cekim(ad, 68, 68, 34, 34, 5, 90)
    return ad, f


def disk():
    L = malzeme('limon', '#f7d53b', 0.3, kaplama=0.55, isima=0.10)
    torna('kenar', [(1.35, 0.0), (1.57, 0.12), (1.60, 0.40), (1.55, 0.62), (1.38, 0.70), (1.22, 0.66), (0.02, 0.60)], LACI())
    torna('yuz', [(1.24, 0.5), (1.22, 0.72), (1.12, 0.78), (0.02, 0.80)], L, sik=4)
    yatik('yildiz', [yildizp(0.62, 0.5)], 0.70, 0.94, malzeme('limon2', '#fff3a8', 0.35, kaplama=0.4, isima=0.16), pah=0.07)
    cekim('disk', 40, 40, 20, 20, 5, 90)


def duba():
    """Yumuşak lacivert-beyaz top duba (yarıçap 24)."""
    torna('govde', [(2.0, 0.0), (2.36, 0.4), (2.40, 1.0), (2.2, 1.55), (1.8, 1.78)], LACI())
    torna('ak', [(1.98, 1.4), (1.92, 1.86), (1.5, 2.12), (1.15, 2.14)], BEYAZ())
    torna('orta', [(1.2, 1.6), (1.14, 2.3), (0.8, 2.55), (0.02, 2.62)], malzeme('dubao', '#3f6fc0', 0.35, kaplama=0.5))
    cekim('duba', 54, 54, 27, 27, 4, 90)


def kalkan():
    """Kalenin önündeki buz kalkan: üç yüzlü buz blokları, içinde açık damarlar."""
    B = [malzeme('kb%d' % i, r, 0.12, kaplama=0.8, isima=0.22) for i, r in enumerate(('#8fd6f2', '#b3e6f8', '#76c6ea'))]
    yatik('taban', [yuvar(10.0 - 0.2, 0.95 - 0.2, 0.7)], 0.0, 0.7, B[2], pah=0.2)
    rnd = random.Random(4)
    x = -9.4
    i = 0
    while x < 9.2:
        g = min(rnd.uniform(1.7, 2.7), 9.5 - x)
        kutu('blok', (x + g / 2, rnd.uniform(-0.08, 0.08), 0.8), (g - 0.10, rnd.uniform(1.35, 1.65), rnd.uniform(0.9, 1.4)), B[i % 3], C.KOK, pah=0.26, rot=(rnd.uniform(-7, 7), rnd.uniform(-6, 6), rnd.uniform(-3, 3)), parca=3)
        kutu('pir', (x + g * 0.35, 0.28, 1.5), (g * 0.38, 0.16, 0.1), malzeme('kbp', '#ffffff', 0.2, isima=0.5), C.KOK, pah=0.05, rot=(0, 0, 14))
        x += g
        i += 1
    cekim('kalkan', 210, 26, 105, 13, 3, 90)


# ================================================================ Zıp ile Top: forma, saç bandı, elde küçük tokmak
FORMA = {'zip': ('#f2604f', '#c8402f', '#fffdf6'), 'top': ('#2f8fd8', '#1d68a8', '#fffdf6')}


def forma(gov, A_, kim, poz):
    D = odunc('ritim-sorulari')
    r1, r2, r3 = FORMA[kim]
    ANA, SERIT = malzeme('forma' + kim, r1, 0.6, sss=0.04), malzeme('serit' + kim, r3, 0.6)

    def yuz(a, z, dis=0.0):
        r = D.govde_r(a, max(z, 0.78)) + 0.10 + dis + (0.42 * (0.78 - z) if z < 0.78 else 0)
        return (r * COS(a), r * S(a), z)
    n, m = 72, 26
    v = [yuz(PI2 * j / n, 2.26 - (2.26 - 0.46) * i / m) for i in range(m + 1) for j in range(n)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m) for j in range(n)]
    nesne('forma', v, f, ANA, gov).modifiers.new('k', 'SOLIDIFY').thickness = 0.07
    for z, k in ((0.50, 0.075), (0.98, 0.10)):                          # etek ve göğüs altı şeridi
        boru('serit', [yuz(PI2 * j / 48, z, 0.03) for j in range(49)], [k] * 49, SERIT, gov, n=110, seg=10, yassi=0.8)
    boru('yaka', [yuz(PI2 * j / 48, 2.24, -0.02) for j in range(49)], [0.10] * 49, SERIT, gov, n=110, seg=10)
    g = bos('gogus', gov, yuz(0, 1.52, 0.05), (90, 0, 90))              # göğüste yıldız
    g.rotation_euler = (math.radians(90 - 8), 0, math.radians(90))
    yatik('gyildiz', [yildizp(0.36, 0.5)], -0.05, 0.08, SERIT, pah=0.04, eb=g)
    for ad, y in (('l', -1), ('r', 1)):
        el = Vector((poz['el_' + ad][0], poz['el_' + ad][1] * y, poz['el_' + ad][2]))
        A_['kol_' + ad].data.materials[0] = ANA
        omuz = Vector((0.05, 0.70 * y, 1.92))
        dirsek = (omuz + el) / 2 + Vector((-0.14, 0.14 * y, -0.12))
        p, t = dirsek.lerp(el, 0.60), (el - dirsek).normalized()
        o = torna('manset', [(0.27, -0.10), (0.30, -0.05), (0.30, 0.05), (0.27, 0.10)], SERIT, gov, n=32, sik=2)
        o.location, o.rotation_mode, o.rotation_quaternion = p, 'QUATERNION', t.to_track_quat('Z', 'Y')


def bant(bas, kim):
    """Alından geçen spor bandı: beyaz, ortası forma renginde çizgili."""
    r1, _, r3 = FORMA[kim]

    def hal(z, dis):
        q = math.sqrt(max(0.05, 1 - ((z - 1.02) / 1.14) ** 2)) * 1.30 + dis
        return [(0.05 + q * COS(PI2 * j / 48), q * S(PI2 * j / 48), z + 0.10 * COS(PI2 * j / 48)) for j in range(49)]
    boru('bant', hal(1.68, 0.0), [0.17] * 49, malzeme('bant' + kim, r3, 0.75, sss=0.05), bas, n=120, seg=14, yassi=0.62)
    boru('bants', hal(1.68, 0.075), [0.065] * 49, malzeme('forma' + kim, r1, 0.6), bas, n=120, seg=10, yassi=0.8)


def el_tokmak(gov, el, kim, rot=(0, 20, 0)):
    r1, r2, _ = FORMA[kim]
    g = bos('tk', gov, Vector(el) + Vector((0.05, 0, -0.12)), rot)
    g.scale = (0.235,) * 3
    torna('tg', [(2.6, -1.2), (2.98, -0.95), (3.0, -0.45), (2.7, -0.1), (2.2, -0.2), (0.02, -0.3)], malzeme('t_' + kim, r1, 0.28, kaplama=0.6), g, n=64)
    torna('tt', [(1.2, -0.3), (1.1, 0.8), (1.2, 1.5), (0.8, 1.95), (0.02, 2.0)], malzeme('t2_' + kim, r2, 0.28, kaplama=0.6), g, n=48)


POZ = {
    'dur_0': lambda P: dict(P['dur_0'], el_l=(0.98, 0.92, 1.22), el_r=(0.55, 0.95, 1.30)),
    'dur_1': lambda P: dict(P['dur_2'], goz='acik', el_l=(0.98, 0.92, 1.32), el_r=(0.55, 0.95, 1.38)),
    'vur': lambda P: K.poz(egil=20, bas=(0, 8, 0), ezil=1.02, ayak_l=(-0.45, 0, 0), ayak_r=(0.55, 0, 0), el_l=(1.95, 0.55, 1.75), el_r=(-0.35, 1.25, 1.75), kuyruk=-0.4, kuyruk_yat=0.45, kulak=-20, goz='mutlu', agiz='acik'),
    'sevinc_0': lambda P: P['sevinc_1'], 'sevinc_1': lambda P: P['sevinc_2'],
    'sasir': lambda P: K.poz(egil=-5, bas=(0, 5, 5), ezil=1.05, el_l=(0.95, 0.98, 2.35), el_r=(1.05, 0.92, 2.35), kuyruk=0.7, kulak=-20, goz='acik', agiz='acik'),
}


def sporcu(kim, ad):
    def f():
        p = POZ[ad](K.kareler())
        kok = sincap(kim, p, -56)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith(('atki', 'dugum')):
                o.hide_render = True
        forma(A_['govde'], A_, kim, p)
        bant(A_['bas'], kim)
        if ad in ('dur_0', 'dur_1', 'vur'):
            el_tokmak(A_['govde'], (p['el_l'][0], -p['el_l'][1], p['el_l'][2]), kim, (0, 2 if ad == 'vur' else 20, 0))
        C.KOK.scale = (1.5,) * 3
        cekim(f'{kim}_{ad}', 120, 122, 64, 110, 3, EG)
    return f'{kim}_{ad}', f


# ================================================================ kupalar (matematik-kafe sus_kupa ölçüsü, önünde yıldız)
KUPA = {'bronz': ('#c9763c', '#f0b07c', '#a3582a'), 'gumus': ('#a9b9c9', '#eef4f9', '#8496a8'), 'altin': ('#f5a614', '#ffe07a', '#e08a10')}


def kupa(ad):
    def f():
        r1, r2, r3 = KUPA[ad]
        A_, A2 = malzeme('k1' + ad, r1, 0.18, kaplama=0.8, r2=r2, aralik=(1.5, 7), isima=0.08), malzeme('k2' + ad, r3, 0.3, kaplama=0.5)
        kutu('taban', (0, 0, 0.65), (3.8, 3.0, 1.3), LACI(), pah=0.22)
        kutu('plaket', (0, -1.55, 0.65), (2.3, 0.14, 0.72), A_, pah=0.08)
        torna('ayak', [(0.2, 1.3), (1.25, 1.32), (1.15, 1.6), (0.42, 2.1), (0.38, 2.7), (0.9, 3.1)], A2)
        torna('kap', [(0.3, 3.0), (1.1, 3.1), (1.95, 4.2), (2.20, 5.9), (2.32, 6.3), (2.05, 6.25), (0.3, 5.9)], A_)
        for s_ in (-1, 1):
            boru('kulp', [(s_ * 2.05, 0, 5.7), (s_ * 3.25, 0, 5.75), (s_ * 3.15, 0, 4.3), (s_ * 1.75, 0, 3.9)], (0.24, 0.26, 0.26, 0.22), A2, C.KOK, n=30, seg=14)
        g = bos('yl', C.KOK, (0, -2.14, 5.0), (82, 0, 0))
        yatik('y', [yildizp(0.95, 0.5)], -0.1, 0.16, LACI(), pah=0.07, eb=g)
        cekim('kupa_' + ad, 76, 84, 38, 74, 4, 12)
    return 'kupa_' + ad, f


# ================================================================ teneffüs salonu
ESALON = 34


def pencere(x, z, g, h):
    """Okul penceresi: altı gözlü, gündüz göğü."""
    GOK = malzeme('gok', '#dff1fb', 1.0, r2='#b9def4', aralik=(-h / 2, h / 2), isima=0.35)
    B = malzeme('dograma', '#fffaf0', 0.6)
    kutu('cam', (x, -0.25, z), (g, 0.2, h), GOK, C.KOK, pah=0.02)
    for q in (-1, 1):
        kutu('ky', (x + q * g / 2, -0.55, z), (0.55, 0.62, h - 0.3), B, C.KOK, pah=0.12)
        kutu('kx', (x, -0.55, z + q * h / 2), (g + 0.75, 0.74, 0.6), B, C.KOK, pah=0.12)
    for q in (-1, 1):
        kutu('ay', (x + q * g / 6, -0.5, z), (0.28, 0.4, h), B, C.KOK, pah=0.08)
    kutu('ax', (x, -0.5, z + h * 0.10), (g, 0.4, 0.28), B, C.KOK, pah=0.08)
    kutu('esik', (x, -0.9, z - h / 2 - 0.5), (g + 1.4, 1.5, 0.45), B, C.KOK, pah=0.14)


def merdiven(x, h):
    """Duvardaki jimnastik merdiveni."""
    M, M2 = malzeme('mrd', '#e0b888', 0.6), malzeme('mrd2', '#ecc99c', 0.6)
    for q in (-1, 0, 1):
        kutu('dikme', (x + q * 3.2, -0.7, h / 2), (0.55, 0.9, h), M, C.KOK, pah=0.14)
    for i in range(int(h / 1.25) - 1):
        boru('cubuk', [(x - 3.2, -1.1, 1.3 + i * 1.25), (x, -1.1, 1.3 + i * 1.25), (x + 3.2, -1.1, 1.3 + i * 1.25)], (0.2,) * 3, M2, C.KOK, n=4, seg=10)


def sira(x, g):
    """Uzun bank."""
    M, M2 = malzeme('bank', '#dcae78', 0.55, kaplama=0.15), malzeme('bank2', '#8fa9c9', 0.6)
    for k in range(3):
        kutu('tahta', (x, -3.2 - k * 1.05, 2.9), (g, 0.95, 0.4), M, C.KOK, pah=0.14)
    n = max(2, round(g / 11))
    for i in range(n):
        q = x - g / 2 + 1.6 + (g - 3.2) * i / (n - 1)
        kutu('ayak', (q, -4.2, 1.35), (0.6, 2.7, 2.7), M2, C.KOK, pah=0.16)


def top_(x, y, r, c1, c2):
    kure('top', (x, y, r), r, malzeme('tp' + c1, c1, 0.5, sss=0.05), C.KOK, seg=48, hal=32)
    for rot in ((0, 0, 20), (90, 0, 30)):
        d = bos('d', C.KOK, (x, y, r), rot)
        boru('cz', [(r * 1.0 * COS(PI2 * i / 36), r * 1.0 * S(PI2 * i / 36), 0) for i in range(37)], [r * 0.055] * 37, malzeme('tc' + c2, c2, 0.6), d, n=72, seg=8)


def salon(dik):
    D = odunc('satranc')
    G, DER = (44, 150) if dik else (90, 110)
    DV = malzeme('sduvar', '#f7eee3', 0.95)
    kutu('duvar', (0, 0.5, 30), (G, 1, 62), DV, C.KOK, pah=0.01)
    kutu('alt', (0, -0.12, 3.1), (G, 0.3, 6.2), malzeme('saltd', '#f1d9c2', 0.95), C.KOK, pah=0.02)
    kutu('serit', (0, -0.18, 6.4), (G, 0.4, 0.5), malzeme('ssrt', '#e7b79a', 0.9), C.KOK, pah=0.08)
    kutu('supurge', (0, -0.35, 0.5), (G, 0.7, 1.0), malzeme('ssup', '#dcb58c', 0.7), C.KOK, pah=0.14)
    PK = [D.ahsap('sparke%d' % i, r, 0.035, 'x', 0.6) for i, r in enumerate(('#e8d1ae', '#e4cba6', '#ebd6b6', '#e6cda8'))]
    rnd = random.Random(7)
    for j in range(int(DER / 2.6)):
        x = -G / 2 - rnd.uniform(0, 12)
        while x < G / 2:
            u = rnd.uniform(11, 17)
            kutu('parke', (x + u / 2, -1.3 - j * 2.6, -0.5), (u - 0.05, 2.55, 1.0), PK[rnd.randrange(4)], C.KOK, pah=0.05, parca=1)
            x += u
    # saha çizgileri: soluk şeftali ve mavi
    S1, S2 = malzeme('scz1', '#f3dcc6', 0.8), malzeme('scz2', '#cfdbe2', 0.8)
    kutu('sc', (0, -14, 0.012), (G, 0.5, 0.03), S1, C.KOK, pah=0.001, parca=1)
    yatik('sd', [daire(17 if not dik else 13, 120, x=0, y=-52), daire(16.5 if not dik else 12.5, 120, x=0, y=-52)[::-1]], 0.0, 0.03, S2, pah=0.001)
    if dik:
        pencere(-9.6, 15.0, 9.0, 7.0)
        pencere(9.6, 15.0, 9.0, 7.0)
        sira(0, 30)
    else:
        for x in (-29.5, -10, 10, 29.5):
            pencere(x, 10.7, 10.4, 5.2)
        merdiven(-19.7, 20)
        merdiven(19.7, 20)
        sira(-18, 27)
        sira(18, 27)
    geri = isik_ayari(0.52, 0.55, 0.0, 1.35)          # arka ışığı duvar keser, yerde gölge yapar: kapalı
    if dik:
        cekim('salon_dik', 360, 640, 180, 170, 2, ESALON)
    else:
        top_(-34.5, -58, 2.5, '#f0b27a', '#c98852')
        top_(34.8, -60, 2.2, '#a9c8dc', '#f7fbfd')
        top_(31.0, -63, 1.7, '#f2c9a8', '#ffffff')
        cekim('salon_yatay', 768, 432, 384, 122, 2, ESALON)
    geri()


ISLER = [('masa', masa), tokmak('tokmak_mercan', '#f2604f', '#ff8a78', '#b53a2c'), tokmak('tokmak_mavi', '#2f8fd8', '#74bdf0', '#1c639c'), ('disk', disk), ('duba', duba), ('kalkan', kalkan)]
ISLER += [sporcu(k, a) for k in ('zip', 'top') for a in POZ] + [kupa(a) for a in KUPA] + [('salon_yatay', lambda: salon(False)), ('salon_dik', lambda: salon(True))]

if __name__ == '__main__' or arguman('cikis'):
    calistir(ISLER, gunes=2.9, dolgu=1.2, arka=2.0)
