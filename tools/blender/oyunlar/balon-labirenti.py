"""Balon Labirenti: bilim fuarı masası. Kıvırcık (kestane topu), açıölçerli fırlatıcı, konfetili balonlar, altı duvar takımı
(karton, cetvel, kitap, tahta ray, delikli şerit, ışıklı pleksi), kayan kapaklar, pervane, kurşun kalem eskizleri, masa ve üstündekiler (bkz. arac.py).

Duvarların dayanak noktası çarpışma kutusunun SOL ÜST köşesidir. Şeritler tek parça çekilir: 24 uç + 144 orta + 24 uç çizim pikseli;
oyun (js/games/balon-labirenti-cizim.js) ortasını 24'lük ya da 48'lik birimlerle istenen boya döşer. Öteki parçaların dayanağı ortalarıdır,
masadaki süslerinki tabanlarıdır.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

PI2 = 2 * math.pi
EG = 8                                        # duvarların üst yüzü biraz görünsün
UZUN, KAL = 19.2, 2.4                         # şerit: 192 × 24 çizim pikseli
SIYAH = lambda: malzeme('siyah', '#2a1a2e', 0.14, kaplama=0.8)
BEYAZ = lambda: malzeme('beyaz', '#ffffff', 0.35, isima=0.25)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
KREM = lambda: malzeme('krem', '#fff3d6', 0.7)
ALTIN = lambda: malzeme('altin', '#ffc83d', 0.28, kaplama=0.6, isima=0.06)
CELIK = lambda: malzeme('celik', '#c9d4de', 0.3, kaplama=0.7, r2='#f4f8fb', aralik=(-0.4, 0.4))
KIRMIZI = lambda: malzeme('kirmizi', '#e5533d', 0.38, kaplama=0.5)
LACI = lambda: malzeme('laci', '#24405e', 0.45, kaplama=0.4)


def ahsap(ad, r1, r2, olcek=(0.12, 1.0, 2.2), puruz=0.6, kaplama=0.25, koyu=0.0):
    """Lifleri x boyunca uzayan ahşap."""
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = malzeme(ad, r1, puruz, kaplama=kaplama)
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    tc, mp, n, ra = (nt.nodes.new(t) for t in ('ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB'))
    mp.inputs['Scale'].default_value = olcek
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = 1.6, 4, 0.5
    ra.color_ramp.elements[0].position, ra.color_ramp.elements[1].position = 0.32, 0.68
    ra.color_ramp.elements[0].color, ra.color_ramp.elements[1].color = renk(r1), renk(r2)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs[0], n.inputs['Vector'])
    nt.links.new(n.outputs[0], ra.inputs[0])
    nt.links.new(ra.outputs[0], p.inputs['Base Color'])
    return m


def delikli(cevre, delikler, kalinlik, mal, eb=None, y=0.0, pah=0.08):
    """levha gibi, ama içinde delikler: [(x, z, yarıçap)]."""
    c = bpy.data.curves.new('delikli', 'CURVE')
    c.dimensions, c.fill_mode = '2D', 'BOTH'
    c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = max(0.001, kalinlik / 2 - pah), pah, 3, -pah
    for P in [cevre] + [[(x + r * math.cos(PI2 * i / 40), z + r * math.sin(PI2 * i / 40)) for i in range(40)] for x, z, r in delikler]:
        s = c.splines.new('POLY')
        s.points.add(len(P) - 1)
        for p, (x, z) in zip(s.points, P):
            p.co = (x, z, 0, 1)
        s.use_cyclic_u, s.use_smooth = True, True
    c.materials.append(mal)
    o = bpy.data.objects.new('delikli', c)
    bpy.context.scene.collection.objects.link(o)
    o.parent = eb or C.KOK
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, y, 0)
    return o


def daire(x, z, r, n=48):
    return [(x + r * math.cos(PI2 * i / n), z + r * math.sin(PI2 * i / n)) for i in range(n)]


def torna(ad, profil, mal, eb=None, yer=(0, 0, 0), n=56):
    """(yarıçap, z) profilini dikey eksende döndürür (bardak, saksı, şişe); uçları düz kapanır."""
    v, f = [], []
    for r, z in profil:
        v += [(r * math.cos(PI2 * j / n), r * math.sin(PI2 * j / n), z) for j in range(n)]
    for i in range(len(profil) - 1):
        f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(profil) - 1) * n, len(profil) * n))]
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    m = o.modifiers.new('pah', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit, m.harden_normals = 0.12, 3, 'ANGLE', math.radians(40), True
    return o


def halka(r, kalin, mal, eb=None, yer=(0, 0, 0), yassi=1.0, n=72):
    """Bakana dönük halka (x-z düzleminde)."""
    P = [(yer[0] + r * math.cos(PI2 * i / 24), yer[1], yer[2] + r * math.sin(PI2 * i / 24)) for i in range(25)]
    return boru('halka', P, [kalin] * 25, mal, eb or C.KOK, n=n, seg=14, yassi=yassi)


# ---------------------------------------------------------------- duvar şeritleri: yerelde x boyu 0..UZUN, z -KAL..0
def karton(e, d):
    K1, K2, K3 = malzeme('k1', '#b87638', 0.85, r2='#c58648', aralik=(-0.3, 0.3)), malzeme('k2', '#e2b074', 0.85), malzeme('k3o', '#9a6433', 0.95)
    kutu('ic', (UZUN / 2, 0.45, -KAL / 2), (UZUN - 0.3, 1.2, KAL - 0.4), K3, e, pah=0.04)
    n, P, Q = 16 * 14, [], []
    for i in range(n + 1):
        x = 0.25 + (UZUN - 0.5) * i / n
        z = -KAL / 2 + 0.62 * math.sin(PI2 * (x - 2.4) / 1.2)
        P.append((x, z + 0.12))
        Q.append((x, z - 0.12))
    levha('oluk', P + Q[::-1], 2.0, K2, e, y=-0.10, pah=0.03)
    for z in (-0.24, -KAL + 0.24):
        kutu('yuz', (UZUN / 2, 0, z), (UZUN - 0.12, 2.36, 0.42), K1, e, pah=0.10)
    for x in (0.23, UZUN - 0.23):
        kutu('uc', (x, 0, -KAL / 2), (0.46, 2.42, KAL), K1, e, pah=0.12)
    x = 2.4 + 4.8 + 2.4                                      # ortadaki birimde koli bandı
    kutu('bant', (x, -0.02, -KAL / 2), (1.7, 2.46, KAL + 0.05), malzeme('band', '#f3dfb4', 0.45, kaplama=0.4), e, pah=0.05)


def cetvel(e, d):
    S1, S2 = malzeme('c1', '#e39a08', 0.35, kaplama=0.5, r2='#eda91a', aralik=(-2.4, 0)), malzeme('c2', '#5a3a10', 0.8)
    delikli(yuvarlak(0, UZUN, -KAL, 0, 0.42), [(1.05, -KAL / 2 - 0.2, 0.34), (UZUN - 1.05, -KAL / 2 - 0.2, 0.34)], 2.0, S1, e, pah=0.12)
    kutu('serit', (UZUN / 2, -1.0, -KAL + 0.42), (UZUN - 0.9, 0.12, 0.17), KIRMIZI(), e, pah=0.03)
    for i in range(1, 32):
        x = 0.6 * i
        b = 1.05 if i % 4 == 0 else 0.72 if i % 2 == 0 else 0.45
        if 0.5 < x < UZUN - 0.5:
            kutu('cizgi', (x, -0.99, -0.16 - b / 2), (0.13 if i % 4 else 0.18, 0.12, b), S2, e, pah=0.02)


KITAP = ('#d23c28', '#b52c22', '#dc5438')


def _kitap(e, x0, x1, renk_, tur):
    """x0..x1 arasında sırtı bize dönük kitap."""
    M_ = malzeme('kit' + renk_, renk_, 0.5, kaplama=0.3)
    g = x1 - x0
    levha('sirt', yuvarlak(x0 + 0.05, x1 - 0.05, -KAL, 0, 0.38), 2.3, M_, e, pah=0.16)
    if tur == 'sayfa':                                       # kesiti bize dönük: sayfalar görünür
        kutu('sayfa', ((x0 + x1) / 2, -1.08, -KAL / 2), (g - 0.75, 0.3, KAL - 0.02), malzeme('sayfa', '#fff1d2', 0.9), e, pah=0.05)
        for i in range(1, 4):
            kutu('yaprak', (x0 + 0.375 + (g - 0.75) * i / 4, -1.22, -KAL / 2), (0.05, 0.06, KAL - 0.3), malzeme('yaprak', '#d8bd8c', 0.9), e, pah=0.01)
        return
    for x in (x0 + 0.52, x1 - 0.52) if g > 2 else ((x0 + x1) / 2 - 0.42, (x0 + x1) / 2 + 0.42):
        kutu('serit', (x, -1.12, -KAL / 2), (0.20, 0.16, KAL - 0.06), ALTIN(), e, pah=0.05)
    if g > 4:
        levha('etiket', yuvarlak((x0 + x1) / 2 - 1.0, (x0 + x1) / 2 + 1.0, -KAL / 2 - 0.52, -KAL / 2 + 0.52, 0.2), 0.16, KREM(), e, y=-1.16, pah=0.05)
        kutu('yazi', ((x0 + x1) / 2, -1.27, -KAL / 2), (1.2, 0.06, 0.16), malzeme('kyazi', '#b06a4a', 0.8), e, pah=0.03)


def kitaplar(e, d):
    if d:                                                    # üst üste yatan kitaplar
        S = [(0, 2.4, 0, 'sirt')]
        x = 2.4
        for i in range(3):
            for g, r, t in ((1.7, (i + 1) % 3, 'sirt'), (1.5, (i + 2) % 3, 'sayfa'), (1.6, i % 3, 'sirt')):
                S.append((x, x + g, r, t))
                x += g
        S.append((UZUN - 2.4, UZUN, 1, 'sirt'))
    else:
        S = [(0, 2.4, 1, 'sirt'), (2.4, 7.2, 0, 'sirt'), (7.2, 12.0, 1, 'sirt'), (12.0, 16.8, 2, 'sirt'), (16.8, UZUN, 0, 'sirt')]
    for a, b, r, t in S:
        _kitap(e, a, b, KITAP[r], t)


def ray(e, d):
    R1, R2 = ahsap('r1', '#3542b0', '#4552c6', kaplama=0.45), malzeme('r2', '#1f2878', 0.7)
    for a, b in ((0, 2.4), (2.4, 7.2), (7.2, 12.0), (12.0, 16.8), (16.8, UZUN)):
        levha('tahta', yuvarlak(a + 0.03, b - 0.03, -KAL, 0, 0.30), 2.2, R1, e, pah=0.12)
    for z in (-0.78, -1.62):
        kutu('oluk', (UZUN / 2, -1.03, z), (UZUN - 0.9, 0.2, 0.26), R2, e, pah=0.05)
    for x in (1.2, 4.8, 9.6, 14.4, UZUN - 1.2):
        kure('civi', (x, -1.10, -KAL / 2), (0.30, 0.16, 0.30), ALTIN(), e, seg=24, hal=14)


def serit(e, d):
    Y1 = malzeme('y1', '#15805a', 0.32, kaplama=0.6, r2='#1f936a', aralik=(-2.4, 0))
    delikli(yuvarlak(0, UZUN, -KAL, 0, 0.75), [(1.2 + 2.4 * i, -KAL / 2, 0.50) for i in range(8)], 2.0, Y1, e, pah=0.14)
    for i in (0, 3, 7):                                      # bazı deliklerde vida
        x = 1.2 + 2.4 * i
        kure('vida', (x, -1.02, -KAL / 2), (0.62, 0.22, 0.62), CELIK(), e, seg=28, hal=14)
        kutu('yarik', (x, -1.24, -KAL / 2), (0.75, 0.08, 0.15), malzeme('yarik', '#5c6f7d', 0.6), e, pah=0.02, rot=(0, 38 + 30 * i, 0))


def pleksi(e, d):
    P1 = malzeme('p1', '#54219a', 0.12, kaplama=0.9, r2='#7a3cc4', aralik=(-2.4, 0), isima=0.08)
    levha('govde', yuvarlak(0, UZUN, -KAL, 0, 0.62), 2.2, P1, e, pah=0.18)
    levha('ic', yuvarlak(0.42, UZUN - 0.42, -KAL + 0.42, -0.42, 0.36), 0.2, malzeme('p2', '#8a45dc', 0.2, isima=0.22), e, y=-1.05, pah=0.06)
    boru('isik', [(0.95, -1.18, -KAL / 2), (UZUN / 2, -1.18, -KAL / 2), (UZUN - 0.95, -1.18, -KAL / 2)], (0.20, 0.20, 0.20), malzeme('p3', '#fff0ff', 0.2, isima=1.2), e, n=40, seg=14, yassi=0.5)


TAKIM = (karton, cetvel, kitaplar, ray, serit, pleksi)


def duvar(i, dik):
    def f():
        e = bos('duvar', C.KOK, (0, 0, 0), (0, 0, 0))
        if dik:                                              # yerel +x aşağı, yerel üst sağa: kutu x 0..KAL, z 0..-UZUN
            e.rotation_euler = (0, math.radians(90), 0)
            e.location = (KAL, 0, 0)
        TAKIM[i](e, dik)
        if dik:
            cekim(f'd{i + 1}', 32, 202, 4, 5, 4, EG)
        else:
            cekim(f'y{i + 1}', 200, 34, 4, 5, 4, EG)
    return f


# ---------------------------------------------------------------- bloklar: 72 × 72, kenarları 24
def cerceve(b, i, mal, y=-1.0, g=0.3):
    """b boyunda karenin i kadar içinde ince çerçeve."""
    for x, z, w, h in ((b / 2, -i, b - 2 * i, g), (b / 2, -b + i, b - 2 * i, g), (i, -b / 2, g, b - 2 * i), (b - i, -b / 2, g, b - 2 * i)):
        kutu('c', (x, y, z), (w, 0.2, h), mal, pah=0.05)


def blok(i):
    def f():
        b = 7.2
        if i == 0:
            K1, K4 = malzeme('k1c', '#b87638', 0.85, r2='#c58648', aralik=(-7, 0)), malzeme('k4', '#a86d38', 0.9)
            kutu('koli', (b / 2, 0, -b / 2), (b, 2.4, b), K1, pah=0.14)
            cerceve(b, 0.36, K4, -1.18, 0.16)
            kutu('bant', (b / 2, -0.02, -b / 2), (1.5, 2.46, b + 0.05), malzeme('band', '#f3dfb4', 0.45, kaplama=0.4), pah=0.05)
        elif i == 1:
            levha('b', yuvarlak(0, b, -b, 0, 0.5), 2.2, malzeme('c1c', '#e39a08', 0.35, kaplama=0.5, r2='#eda91a', aralik=(-7, 0)), pah=0.16)
            cerceve(b, 0.7, KIRMIZI(), -1.08, 0.2)
            for k in range(1, 12):
                kutu('cizgi', (0.6 * k, -1.09, -0.30), (0.13, 0.12, 0.42 if k % 2 else 0.6), malzeme('c2', '#5a3a10', 0.8), pah=0.02)
        elif i == 2:
            levha('kapak', yuvarlak(0, b, -b, 0, 0.45), 2.3, malzeme('kit#d23c28', '#d23c28', 0.5, kaplama=0.3), pah=0.18)
            kutu('sirt', (0.62, -0.05, -b / 2), (0.5, 2.3, b - 0.1), malzeme('kit#b52c22', '#b52c22', 0.5, kaplama=0.3), pah=0.12)
            cerceve(b, 1.25, ALTIN(), -1.14, 0.18)
            levha('yil', [((1.25 if k % 2 == 0 else 0.62) * math.cos(math.pi / 2 + math.pi * k / 5) + b / 2 + 0.1, (1.25 if k % 2 == 0 else 0.62) * math.sin(math.pi / 2 + math.pi * k / 5) - b / 2) for k in range(10)], 0.3, ALTIN(), y=-1.14, pah=0.08)
        elif i == 3:
            levha('b', yuvarlak(0, b, -b, 0, 0.5), 2.2, ahsap('r1', '#3542b0', '#4552c6', kaplama=0.45), pah=0.16)
            cerceve(b, 1.0, malzeme('r2', '#1f2878', 0.7), -1.06, 0.26)
            for x in (0.55, b - 0.55):
                for z in (-0.55, -b + 0.55):
                    kure('civi', (x, -1.12, z), (0.26, 0.14, 0.26), ALTIN(), C.KOK, seg=20, hal=12)
        elif i == 4:
            delikli(yuvarlak(0, b, -b, 0, 0.75), [(1.2 + 2.4 * x, -1.2 - 2.4 * z, 0.5) for x in range(3) for z in range(3) if (x, z) != (1, 1)], 2.0, malzeme('y1b', '#15805a', 0.32, kaplama=0.6, r2='#1f936a', aralik=(-7, 0)), pah=0.14)
            kure('vida', (b / 2, -1.02, -b / 2), (0.85, 0.28, 0.85), CELIK(), C.KOK, seg=32, hal=16)
            kutu('yarik', (b / 2, -1.30, -b / 2), (1.05, 0.08, 0.2), malzeme('yarik', '#5c6f7d', 0.6), pah=0.02, rot=(0, 38, 0))
        else:
            levha('b', yuvarlak(0, b, -b, 0, 0.8), 2.2, malzeme('p1b', '#54219a', 0.12, kaplama=0.9, r2='#7a3cc4', aralik=(-7, 0), isima=0.08), pah=0.2)
            levha('ic', yuvarlak(0.6, b - 0.6, -b + 0.6, -0.6, 0.55), 0.2, malzeme('p2', '#8a45dc', 0.2, isima=0.22), y=-1.05, pah=0.06)
            levha('ic2', yuvarlak(1.7, b - 1.7, -b + 1.7, -1.7, 0.5), 0.2, malzeme('p3', '#fff0ff', 0.2, isima=1.2), y=-1.10, pah=0.06)
            levha('ic3', yuvarlak(2.1, b - 2.1, -b + 2.1, -2.1, 0.4), 0.2, malzeme('p1c', '#5f2aa8', 0.2, isima=0.1), y=-1.14, pah=0.06)
        cekim(f'b{i + 1}', 80, 82, 4, 5, 4, EG)
    return f


# ---------------------------------------------------------------- kayan kapak: turuncu-beyaz, duvarlardan hemen ayrılır
KAPAKLAR = ((80, 20), (100, 24), (40, 20), (20, 24), (20, 60))


def civi():
    """20×20'lik çivi: köşeli somun ve ortasında yuvarlak başlık (3. ve 6. bölümün çivili tahtaları)."""
    levha('somun', yuvarlak(0, 2, -2, 0, 0.45), 1.6, malzeme('somun', '#7f97aa', 0.3, kaplama=0.7, r2='#a9bdcc', aralik=(-2, 0)), pah=0.16)
    kure('bas', (1, -0.85, -1), (0.66, 0.42, 0.66), CELIK(), C.KOK, seg=36, hal=22)
    kutu('yarik', (1, -1.24, -1), (0.86, 0.12, 0.17), LACI(), C.KOK, pah=0.03, rot=(0, 35, 0))
    cekim('civi', 28, 30, 4, 5, 4, EG)


def kapak(w, h):
    def f():
        W, H = w / 10, h / 10
        T1 = malzeme('t1', '#ee5a10', 0.35, kaplama=0.6, r2='#f56f22', aralik=(-H, 0))
        levha('g', yuvarlak(0, W, -H, 0, 0.42), 2.0, T1, pah=0.14)
        ic, B_ = 0.30, malzeme('t2', '#fffaf0', 0.45, isima=0.1)
        uz, kisa = max(W, H), min(W, H)
        n = max(1, round(uz / 2.0))
        for i in range(n):                                   # eğik beyaz şeritler
            m, q, s = (i + 0.5) * uz / n, 0.36, (kisa / 2 - ic)
            P = [(m - q - s * 0.6, -s), (m + q - s * 0.6, -s), (m + q + s * 0.6, s), (m - q + s * 0.6, s)]
            if W >= H:
                P = [(a, b - H / 2) for a, b in P]
            else:
                P = [(b + W / 2, a - H) for a, b in P][::-1]
            levha('s', P, 0.16, B_, y=-1.0, pah=0.05)
        cekim(f'kapak_{w}x{h}', w + 8, h + 10, 4, 5, 4, EG)
    return f


# ---------------------------------------------------------------- balonlar: içi konfetili
BALON = (('#ff4f74', '#ff8aa2'), ('#ffa62b', '#ffc868'), ('#3fbb59', '#83dc8d'), ('#3a97f0', '#86c5ff'), ('#a566ee', '#cba2ff'))
PUL = ('#ffffff', '#ffe25a', '#ff6f91', '#59c7ff', '#7be08a', '#ffffff')


def balon(i):
    def f():
        r1, r2 = BALON[i]
        M_ = malzeme('bal%d' % i, r1, 0.12, kaplama=1.0, sss=0.12, r2=r2, aralik=(-1.4, 1.7), isima=0.12)
        armut = lambda x, y, z: (x * (1 - 0.20 * max(0, -z) ** 2), y * (1 - 0.20 * max(0, -z) ** 2), z if z > 0 else z * 1.10)
        kure('g', (0, 0, 0.12), (1.72, 1.72, 1.86), M_, C.KOK, sekil=armut, seg=72, hal=48)
        kure('dugum', (0, 0, -2.06), (0.26, 0.26, 0.20), M_, C.KOK, seg=24, hal=14)
        kure('agiz', (0, 0, -2.36), (0.42, 0.42, 0.24), M_, C.KOK, sekil=lambda x, y, z: (x * (0.62 - 0.38 * z), y * (0.62 - 0.38 * z), max(z, -0.4)), seg=28, hal=16)
        rnd = random.Random(40 + i)
        for k in range(34):                                  # yüzeyin hemen altında duran pullar: aşağıda sık, yukarıda seyrek
            z = rnd.uniform(-0.88, 0.25) if k < 27 else rnd.uniform(0.2, 0.6)
            a = rnd.uniform(-math.pi, 0)
            q = math.sqrt(1 - z * z)
            p = armut(q * math.cos(a), q * math.sin(a), z)
            n_ = Vector((p[0] / 1.72, p[1] / 1.72, p[2] / 1.86)).normalized()
            r = PUL[(k + i) % len(PUL)]
            r = '#fff7c9' if r in (r1, '#ffffff') else r
            o = kure('pul', (p[0] * 1.72, p[1] * 1.72, 0.12 + p[2] * 1.86), (rnd.uniform(0.12, 0.2), rnd.uniform(0.09, 0.16), 0.035), malzeme('pul' + r, r, 0.4, isima=0.35), C.KOK, seg=16, hal=8)
            o.rotation_mode = 'QUATERNION'
            o.rotation_quaternion = n_.to_track_quat('Z', 'Y')
        kure('isik', (-0.72, -1.36, 0.98), (0.26, 0.08, 0.42), PARLAK(), C.KOK, rot=(-30, 28, -24), seg=20, hal=12)
        cekim(f'balon_{i}', 44, 54, 22, 24, 5, 4)
    return f


# ---------------------------------------------------------------- Kıvırcık: yumuşak dikenli kestane topu. Gövde oyunda döner, yüz dik durur
def top_govde():
    KG = malzeme('kestane', '#54230c', 0.45, kaplama=0.3)
    DK = malzeme('diken', '#672a0e', 0.42, r2='#ff9a2a', nitelik='t', aralik=(0.62, 1.0), kaplama=0.4)
    kure('g', (0, 0, 0), 1.12, KG, C.KOK, seg=56, hal=36)
    n = 58
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        a, q = i * 2.399963, math.sqrt(1 - z * z)
        d = Vector((q * math.cos(a), z, q * math.sin(a)))    # kutup bakana dönük: ön yüz düzgün dizilir
        yan = d.cross(Vector((0, 1, 0)))
        yan = yan.normalized() if yan.length > 0.05 else Vector((1, 0, 0))
        uc = d * 1.72 + yan * 0.20                           # uçlar aynı yöne kıvrık
        boru('diken', [d * 0.85, d * 1.36 + yan * 0.04, uc], (0.36, 0.30, 0.14), DK, C.KOK, n=12, seg=14)
    cekim('top_govde', 42, 42, 21, 21, 6, 0)


def top_yuz(hal_):
    def f():
        TEN = malzeme('ten', '#ffc98a', 0.5, sss=0.15, r2='#ffe2b4', aralik=(-0.9, 0.9))
        kure('yuz', (0, -1.2, 0), (1.14, 0.50, 1.02), TEN, C.KOK, seg=56, hal=32)
        y = -1.62
        for s in (-1, 1):
            x = s * 0.42
            if hal_ == 'sevinc':
                boru('g', [(x - 0.22, y - 0.02, 0.10), (x, y - 0.12, 0.36), (x + 0.22, y - 0.02, 0.10)], (0.075, 0.09, 0.075), SIYAH(), C.KOK, n=14, seg=10)
            else:
                b = {'bak': 1.0, 'heyecan': 1.12, 'saskin': 1.22}[hal_]
                kure('ga', (x, y, 0.20), (0.33 * b, 0.16, 0.40 * b), BEYAZ(), C.KOK, seg=28, hal=18)
                pr = 0.15 if hal_ == 'saskin' else 0.22
                kure('g', (x + (0.03 if hal_ == 'saskin' else 0.07), y - 0.13, 0.20), (pr, 0.10, pr * 1.25), SIYAH(), C.KOK, seg=24, hal=14)
                kure('p', (x - 0.02, y - 0.25, 0.32), 0.075, PARLAK(), C.KOK, seg=12, hal=8)
            kure('al', (s * 0.80, -1.50, -0.22), (0.20, 0.08, 0.14), malzeme('allik', '#ff9a8a', 0.7), C.KOK, seg=16, hal=10)
        AG, DL = malzeme('agizic', '#7c2338', 0.6), malzeme('dil', '#ff7f8f', 0.4, kaplama=0.4)
        if hal_ == 'bak':
            boru('ag', [(-0.26, y - 0.02, -0.28), (0, y - 0.05, -0.44), (0.26, y - 0.02, -0.28)], (0.05, 0.065, 0.05), SIYAH(), C.KOK, n=14, seg=8)
        elif hal_ == 'saskin':
            kure('ag', (0, y, -0.44), (0.17, 0.12, 0.21), AG, C.KOK, seg=20, hal=12)
        else:
            b = 1.25 if hal_ == 'sevinc' else 1.0
            kure('ag', (0, y + 0.02, -0.26), (0.32 * b, 0.13, 0.34 * b), AG, C.KOK, sekil=lambda a, c, z: (a, c, min(z, 0.12)), seg=28, hal=18)
            kure('di', (0, y - 0.05, -0.26 - 0.24 * b), (0.18 * b, 0.08, 0.10), DL, C.KOK, seg=16, hal=10)
        cekim(f'top_yuz_{hal_}', 26, 24, 13, 12, 7, 0)
    return f


# ---------------------------------------------------------------- fırlatıcı: kâğıda iğneli açıölçer tabanı + dönen kâse
def firlatici_taban():
    CAM_ = malzeme('acicam', '#fffdf4', 0.25, kaplama=0.7, r2='#e8f6f8', aralik=(3.4, -3.4))
    KEN = malzeme('acik', '#1fa7b8', 0.3, kaplama=0.6, r2='#45c9d6', aralik=(-3.6, 3.6))
    CZ = malzeme('acicizgi', '#22384a', 0.7)
    levha('plaka', daire(0, 0, 3.5, 90), 0.5, CAM_, y=0.6, pah=0.08)
    halka(3.5, 0.27, KEN, yer=(0, 0.45, 0))
    for i in range(36):
        a = PI2 * i / 36
        b, r = (0.78, KIRMIZI()) if i % 9 == 0 else (0.58, CZ) if i % 3 == 0 else (0.34, CZ)
        o = kutu('c', ((3.12 - b / 2) * math.cos(a), 0.31, (3.12 - b / 2) * math.sin(a)), (b, 0.08, 0.13 if i % 3 else 0.17), r, pah=0.02)
        o.rotation_euler = (0, -a, 0)
    levha('yuva', daire(0, 0, 1.75, 60), 0.4, LACI(), y=0.30, pah=0.12)
    levha('cukur', daire(0, 0, 1.42, 60), 0.4, malzeme('cukur', '#132a40', 0.8), y=0.24, pah=0.04)
    for a in (45, 135, 225, 315):
        x, z = 3.5 * math.cos(math.radians(a)), 3.5 * math.sin(math.radians(a))
        kure('igne', (x, 0.05, z), (0.42, 0.34, 0.42), KIRMIZI(), C.KOK, seg=28, hal=16)
        kure('ip', (x - 0.12, -0.26, z + 0.14), (0.11, 0.05, 0.09), PARLAK(), C.KOK, seg=12, hal=8)
    cekim('firlatici_taban', 80, 80, 40, 40, 5, 0)


def firlatici_kase():
    """Ağzı +x'e bakar; oyun atış açısına döndürür. Topuzu geri çekilen tutamaktır."""
    KS = malzeme('kase', '#ff7a2e', 0.35, kaplama=0.6, r2='#ffa052', aralik=(-1.6, 1.6))
    v, f, n, h = [], [], 40, 12                              # yarım çanak: iç ve dış yüz
    for r in (1.95, 1.60):
        for i in range(h + 1):
            t = math.radians(94 * i / h)
            v += [(-r * math.cos(t), r * math.sin(t) * math.cos(PI2 * j / n), r * math.sin(t) * math.sin(PI2 * j / n)) for j in range(n)]
    for s in (0, 1):
        for i in range(h):
            for j in range(n):
                a, b = (s * (h + 1) + i) * n, (s * (h + 1) + i + 1) * n
                q = (a + j, a + (j + 1) % n, b + (j + 1) % n, b + j)
                f.append(q if s else q[::-1])
    a, b = h * n, (2 * h + 1) * n
    f += [(a + j, a + (j + 1) % n, b + (j + 1) % n, b + j) for j in range(n)]
    nesne('canak', v, f, KS, C.KOK)
    boru('agiz', [(0.10, 1.78 * math.cos(PI2 * i / 24), 1.78 * math.sin(PI2 * i / 24)) for i in range(25)], [0.20] * 25, KREM(), C.KOK, n=72, seg=12)
    boru('mil', [(-1.8, 0, 0), (-3.4, 0, 0)], (0.30, 0.30), CELIK(), C.KOK, n=6, seg=20)
    kure('topuz', (-3.75, 0, 0), (0.62, 0.62, 0.62), KIRMIZI(), C.KOK, seg=36, hal=22)
    kure('ip', (-3.92, -0.50, 0.26), (0.16, 0.06, 0.12), PARLAK(), C.KOK, seg=12, hal=8)
    cekim('firlatici_kase', 74, 46, 46, 23, 5, 0)


def el():
    """Geri çekmeyi gösteren el: işaret parmağının ucu dayanak noktasıdır."""
    E, KOL = malzeme('eldiven', '#eef3f7', 0.6, r2='#cfdce6', aralik=(0.5, -4.4)), malzeme('kol', '#2f7fd0', 0.6, r2='#4a9bea', aralik=(-6, -4))
    k = bos('el', C.KOK, (0, 0, 0), (0, -24, 0))
    boru('isaret', [(0, 0, -0.42), (0.02, 0, -1.4), (0.10, 0.1, -2.5)], (0.42, 0.44, 0.52), E, k, n=20, seg=20)
    kure('avuc', (0.62, 0.1, -3.25), (1.28, 0.72, 1.20), E, k, seg=40, hal=24)
    for i, (x, z) in enumerate(((0.75, -2.30), (1.25, -2.52), (1.68, -2.90))):
        kure('parmak', (x, -0.38, z), (0.38, 0.46, 0.62), E, k, rot=(10, 10 + 8 * i, 0), seg=24, hal=16)
    boru('bas', [(-0.30, -0.3, -3.5), (-0.75, -0.45, -2.9), (-0.80, -0.45, -2.35)], (0.44, 0.42, 0.34), E, k, n=16, seg=18)
    boru('kol', [(0.75, 0.1, -4.25), (0.88, 0.1, -5.1)], (0.95, 1.02), KOL, k, n=8, seg=28)
    halka_ = [(0.75 + 0.98 * math.cos(PI2 * i / 20), 0.1 + 0.8 * math.sin(PI2 * i / 20), -4.25) for i in range(21)]
    boru('manset', halka_, [0.24] * 21, KREM(), k, n=48, seg=12)
    cekim('el', 60, 66, 14, 6, 4, 4)


# ---------------------------------------------------------------- rüzgâr: zemine gömülü pervane kutusu, uçuşan kurdeleler
def pervane(i):
    def f():
        W, H = 7.6, 2.4
        delikli(yuvarlak(-W / 2, W / 2, -H, 0, 0.35), [], 0.3, malzeme('pic', '#a9d3e2', 0.9, isima=0.25), y=0.9, pah=0.02)
        G_ = malzeme('pgov', '#6f8ba3', 0.35, kaplama=0.6, r2='#54708a', aralik=(0, -2.4))
        for z, h in ((-0.18, 0.36), (-H + 0.22, 0.44)):
            kutu('ray', (0, 0, z - 0.02 if z > -1 else z + 0.02), (W - 0.1, 2.14, h), G_, pah=0.12)
        for x in (-W / 2 + 0.3, W / 2 - 0.3):
            kutu('yan', (x, 0, -H / 2), (0.6, 2.2, H), G_, pah=0.14)
        K_ = malzeme('kanat', '#ff6a1f', 0.35, kaplama=0.5, isima=0.15)
        eg = bos('egik', C.KOK, (0, 0, -1.16), (11, 0, 0))
        eg.scale = (1, 0.6, 0.86)                              # öne gelen kanat gövdenin altından taşmasın
        k = bos('rotor', eg, (0, 0, 0), (0, 0, 22.5 * i))
        for j in range(4):
            d = bos('d', k, (0, 0, 0), (0, 0, 90 * j))
            kure('kanat', (1.72, 0, 0), (1.52, 0.80, 0.15), K_, d, rot=(38, 0, 0), seg=36, hal=14)
        kure('gobek', (0, 0, -1.16), (0.56, 0.56, 0.50), ALTIN(), C.KOK, seg=28, hal=18)
        cekim(f'pervane_{i}', 82, 32, 41, 5, 4, EG)
    return f


def kurdele(i):
    def f():
        r1, r2 = (('#ff5e86', '#ff93ad'), ('#ffb92e', '#ffd978'), ('#3a97f0', '#8accff'))[i]
        M_ = malzeme('kur%d' % i, r1, 0.5, r2=r2, eksen='x', aralik=(-0.5, 0.5))
        n, v, f_ = 60, [], []
        for k in range(n + 1):
            u = k / n
            z, x = -1.9 + 3.8 * u, 0.42 * math.sin(PI2 * (1.35 * u + 0.2 * i))
            g = 0.34 * math.sin(math.pi * min(1, 0.15 + u * 0.9)) ** 0.5
            don = PI2 * (0.9 * u + 0.3 * i)
            v += [(x - g * math.cos(don) * 0.8 - g * 0.3, -g * math.sin(don), z), (x + g * math.cos(don) * 0.8 + g * 0.3, g * math.sin(don), z + 0.12)]
        f_ = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(n)]
        o = nesne('kurdele', v, f_, M_, C.KOK)
        m = o.modifiers.new('k', 'SOLIDIFY')
        m.thickness = 0.06
        cekim(f'kurdele_{i}', 18, 44, 9, 22, 4, 0)
    return f


def konfeti(i):
    r = ('#ff5e7e', '#ffb547', '#58c86b', '#4fa8f5', '#b27bf0', '#ffe25a')[i]

    def f():
        M_ = malzeme('kf%d' % i, r, 0.45, isima=0.12)
        if i == 0:
            levha('k', daire(0, 0, 0.42, 28), 0.10, M_, pah=0.03)
        elif i == 1:
            kutu('k', (0, 0, 0), (0.95, 0.1, 0.5), M_, pah=0.04, rot=(20, 14, 0))
        elif i == 2:
            levha('k', [((0.58 if k % 2 == 0 else 0.27) * math.cos(math.pi / 2 + math.pi * k / 5), (0.58 if k % 2 == 0 else 0.27) * math.sin(math.pi / 2 + math.pi * k / 5)) for k in range(10)], 0.14, M_, pah=0.04)
        elif i == 3:
            levha('k', [(-0.5, -0.36), (0.5, -0.36), (0.0, 0.5)], 0.12, M_, pah=0.04)
        elif i == 4:
            boru('k', [(0.40 * math.sin(k * 1.1), 0.3 * math.cos(k * 1.1), -0.62 + 0.155 * k) for k in range(9)], [0.085] * 9, M_, C.KOK, n=60, seg=8)
        else:
            kutu('k', (0, 0, 0), (0.62, 0.1, 0.62), M_, pah=0.04, rot=(0, 30, 0))
        cekim(f'konfeti_{i}', 16, 16, 8, 8, 4, 0)
    return f


def pat():
    """Balon patlayınca bir an görünen kâğıt yıldız."""
    for ad, r, m in (('dis', 1.0, malzeme('pd', '#ffcf3a', 0.6, isima=0.35)), ('ic', 0.66, malzeme('pi', '#ffffff', 0.6, isima=0.6))):
        P = [((2.7 if k % 2 == 0 else 1.75 + 0.25 * (k % 4 == 1)) * r * math.cos(PI2 * k / 20 + 0.1), (2.7 if k % 2 == 0 else 1.75 + 0.25 * (k % 4 == 1)) * r * math.sin(PI2 * k / 20 + 0.1)) for k in range(20)]
        levha(ad, P, 0.16, m, y=0 if ad == 'dis' else -0.2, pah=0.05)
    cekim('pat', 58, 58, 29, 29, 4, 0)


# ---------------------------------------------------------------- kâğıttaki kurşun kalem eskizleri (oyunda çok soluk basılır)
def kalem(P, r=0.11, tohum=0, kapali=False):
    """Eli titreyen kalem çizgisi: iki geçiş."""
    rnd = random.Random(tohum + len(P) * 7)
    if kapali:
        P = list(P) + [P[0]]
    M_ = malzeme('kursun', '#5d7388', 1.0, isima=0.75)
    for k in range(2):
        Q = [(x + rnd.uniform(-0.09, 0.09) * (k + 0.4), 0.02 * k, z + rnd.uniform(-0.09, 0.09) * (k + 0.4)) for x, z in P]
        if len(Q) == 2:
            Q.insert(1, tuple((a + b) / 2 + rnd.uniform(-0.05, 0.05) for a, b in zip(*Q)))
        n = max(8, 5 * len(Q))
        boru('kalem', Q, [r * rnd.uniform(0.55, 1.1) for _ in Q], M_, C.KOK, n=n, seg=6)


def cember(x, z, r, r2=None, a0=0, a1=360, n=26):
    return [(x + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), z + (r2 or r) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def tara(x, z, r, n=7):
    """Gölge taraması: eğik kısa çizgiler."""
    for i in range(n):
        t = -0.8 + 1.6 * i / (n - 1)
        b = r * math.sqrt(1 - t * t) * 0.8
        kalem([(x + t * r - b * 0.45, z - b * 0.6), (x + t * r + b * 0.45, z + b * 0.6)], 0.06, i)


def eskiz_terazi():
    kalem([(-3.2, -9), (3.2, -9), (2.2, -8), (-2.2, -8)], kapali=True)
    kalem([(-0.4, -8), (-0.4, 5.6)])
    kalem([(0.4, -8), (0.4, 5.6)])
    kalem(cember(0, 6.2, 0.7))
    kalem([(-9.4, 7.4), (-4, 6.6), (0, 6.2), (4, 5.6), (9.4, 4.6)], 0.15)
    for x, z, y in ((-9.4, 7.4, 0), (9.4, 4.6, 0)):
        kalem([(x, z), (x - 3.4, z - 7.2)], 0.07)
        kalem([(x, z), (x + 3.4, z - 7.2)], 0.07)
        kalem(cember(x, z - 7.2, 3.8, 2.2, 180, 360))
        kalem([(x - 3.8, z - 7.2), (x + 3.8, z - 7.2)])
    kalem(cember(-9.4, 2.5, 1.9, 2.2))
    tara(-9.0, 2.2, 1.2, 5)
    kalem([(-9.4, 4.7), (-9.2, 5.4)])
    for k in range(9):
        a = PI2 * k / 9
        kalem([(9.4 + 1.3 * math.cos(a), -0.8 + 1.3 * math.sin(a)), (9.4 + 2.0 * math.cos(a), -0.8 + 2.0 * math.sin(a))], 0.09, k)
    kalem(cember(9.4, -0.8, 1.35))


def eskiz_sekme():
    kalem([(-14.5, -8.5), (0, -8.6), (14.5, -8.5)], 0.15)
    for i in range(14):
        kalem([(-14 + 2.1 * i, -8.6), (-14.8 + 2.1 * i, -9.7)], 0.06, i)
    x = -13.0
    for h, g in ((15.0, 9.4), (9.6, 7.6), (5.6, 5.8), (3.0, 4.2)):
        n = 11
        for i in range(n):
            u = (i + 0.5) / n
            if i % 1 == 0:
                a, b = u - 0.022, u + 0.022
                f = lambda t: (x + g * t, -8.0 + h * 4 * t * (1 - t))
                kalem([f(a), f(b)], 0.12, i)
        kalem([(x + g / 2, -8.0), (x + g / 2, -8.0 + h - 0.6)], 0.05)
        kalem([(x + g / 2 - 0.35, -8.0 + h - 1.3), (x + g / 2, -8.0 + h - 0.5), (x + g / 2 + 0.35, -8.0 + h - 1.3)], 0.06)
        x += g
    kalem(cember(-13.0 + 4.7, 7.9, 1.5))
    tara(-8.1, 7.7, 1.0, 5)


def _disli(x, z, r, n, a0=0.0):
    P = []
    for k in range(n):
        for u, q in ((0.0, 1.0), (0.26, 1.0), (0.36, 1.2), (0.66, 1.2), (0.76, 1.0)):
            a = PI2 * (k + u) / n + a0
            P.append((x + r * q * math.cos(a), z + r * q * math.sin(a)))
    kalem(P, kapali=True)
    kalem(cember(x, z, r * 0.62))
    kalem(cember(x, z, r * 0.22))
    for k in range(5):
        a = PI2 * k / 5 + 0.3
        kalem([(x + r * 0.24 * math.cos(a), z + r * 0.24 * math.sin(a)), (x + r * 0.6 * math.cos(a), z + r * 0.6 * math.sin(a))], 0.08, k)


def eskiz_disli():
    _disli(-5.6, -1.0, 5.6, 12)
    _disli(5.4, 3.6, 4.2, 9, 0.12)
    _disli(8.4, -6.2, 2.7, 7, 0.3)
    kalem(cember(-5.6, -1.0, 8.0, None, 120, 175), 0.09)
    kalem([(-13.0, -1.6), (-13.6, -0.2), (-12.4, -0.6)], 0.09)


def eskiz_saat():
    kalem(cember(-3, -1.2, 7.2), 0.15)
    kalem(cember(-3, -1.2, 6.2))
    for k in range(12):
        a = PI2 * k / 12
        kalem([(-3 + 5.0 * math.cos(a), -1.2 + 5.0 * math.sin(a)), (-3 + 5.9 * math.cos(a), -1.2 + 5.9 * math.sin(a))], 0.12 if k % 3 == 0 else 0.07, k)
    kalem([(-3, -1.2), (-3, 3.4)], 0.13)
    kalem([(-3, -1.2), (0.2, -2.6)], 0.10)
    kalem([(-4, 6.1), (-4, 8.0), (-2, 8.0), (-2, 6.1)])
    kalem([(-4.7, 8.0), (-1.3, 8.0), (-1.3, 9.2), (-4.7, 9.2)], kapali=True)
    kalem([(2.4, 4.6), (3.6, 5.9), (4.5, 5.0)])
    kalem([(9.5, 9.0), (12.5, -1.0)], 0.07)                  # sarkaç
    kalem(cember(12.9, -2.6, 1.7))
    tara(13.1, -2.8, 1.1, 5)
    kalem([(7.4, 9.0), (11.6, 9.0)], 0.15)
    kalem(cember(9.5, 9.0, 12.0, None, 252, 290), 0.06)


def eskiz_ucak():
    kalem([(-12.0, -1.5), (13.0, 6.5), (-3.5, -5.5)], kapali=True)
    kalem([(13.0, 6.5), (-7.2, -2.6)], 0.09)
    kalem([(-7.2, -2.6), (-6.2, -8.0), (-3.5, -5.5)])
    kalem([(-6.2, -8.0), (13.0, 6.5)], 0.08)
    for z, x0, b in ((7.4, -13.5, 9), (3.8, -14.5, 7), (-8.6, 1.5, 9)):
        kalem([(x0, z), (x0 + b * 0.7, z + 0.2), (x0 + b, z + 1.1), (x0 + b * 0.86, z + 2.1), (x0 + b * 0.72, z + 1.3)], 0.10)
    kalem([(-13.5, -8.2), (-11, -9.0), (-9.2, -8.0)], 0.08)


def eskiz_gezegen():
    kalem(cember(-3.5, 0, 5.2), 0.14)
    tara(-2.2, -1.6, 3.0, 8)
    kalem(cember(-3.5, 0, 9.4, 2.4, 152, 388), 0.13)
    kalem(cember(-3.5, 0, 7.6, 1.7, 150, 390), 0.08)
    kalem(cember(10.0, 5.6, 1.9))
    kalem(cember(9.6, 6.0, 0.5), 0.07)
    kalem(cember(10.6, 4.9, 0.35), 0.07)
    for x, z, r in ((-12.5, 7.4, 1.5), (5.0, -7.4, 1.2), (13.0, -3.4, 1.0), (3.4, 8.8, 0.9), (-13.0, -7.6, 1.0)):
        P = [((r if k % 2 == 0 else r * 0.42) * math.cos(math.pi / 2 + math.pi * k / 5) + x, (r if k % 2 == 0 else r * 0.42) * math.sin(math.pi / 2 + math.pi * k / 5) + z) for k in range(10)]
        for a, b in zip(P, P[1:] + P[:1]):
            kalem([a, b], 0.08, int(x))


def eskiz(i):
    def f():
        (eskiz_terazi, eskiz_sekme, eskiz_disli, eskiz_saat, eskiz_ucak, eskiz_gezegen)[i]()
        cekim(f'eskiz_{i + 1}', 320, 220, 160, 110, 2, 0)
    return f


# ---------------------------------------------------------------- masa ve üstündekiler (dayanak: taban ortası)
MASA_T = 153.6


def masa():
    """Ön kenarı görünen masa tablası; oyun yan yana aynalayarak döşer. Dayanak: tablanın ön üst kenarı."""
    A1 = ahsap('m1', '#c9965a', '#dbae76', (0.035, 0.5, 1.6), 0.5, 0.35)
    A2 = ahsap('m2', '#b5814a', '#c69561', (0.035, 0.5, 1.4), 0.6, 0.2)
    kutu('tabla', (0, 6.0, -0.75), (MASA_T + 20, 12.0, 1.5), A1, pah=0.32)
    kutu('alt', (0, 5.0, -5.2), (MASA_T + 20, 9.0, 7.6), A2, pah=0.1)
    for x in (-51.2, 0, 51.2):                               # çekmece yüzleri
        kutu('cek', (x, 0.42, -4.6), (47.0, 0.4, 4.6), A1, pah=0.18)
        kure('kulp', (x, -0.25, -4.4), (0.9, 0.7, 0.75), malzeme('kulp', '#e5533d', 0.35, kaplama=0.6), C.KOK, seg=32, hal=18)
    cekim('masa', 1536, 96, 768, 22, 1.5, 10)


def koli():
    K1, K4, KIC = malzeme('k1b', '#c98b4f', 0.85, r2='#dda262', aralik=(-3, 3)), malzeme('k4', '#a86d38', 0.9), malzeme('k3', '#7a4a24', 0.95)
    d = bos('d', C.KOK, (0, 0, 0), (0, 0, 16))
    kutu('g', (0, 0, 3.0), (7.6, 6.4, 6.0), K1, d, pah=0.12)
    kutu('ic', (0, 0, 5.98), (7.0, 5.8, 0.1), KIC, d, pah=0.02)
    kutu('bant', (0, -0.02, 2.95), (1.3, 6.5, 5.95), malzeme('band', '#f3dfb4', 0.45, kaplama=0.4), d, pah=0.03)
    kutu('kan', (0, -4.1, 6.5), (7.4, 0.22, 2.4), K1, d, pah=0.06, rot=(62, 0, 0))
    for s in (-1, 1):
        kutu('kan', (s * 4.7, 0, 6.6), (0.22, 6.2, 2.4), K1, d, pah=0.06, rot=(0, s * 52, 0))
    for i, (x, y, z) in enumerate(((-1.9, 0.2, 8.0), (1.6, 0.9, 8.6), (0.1, -0.9, 7.4))):
        M_ = malzeme('kb%d' % i, BALON[i][0], 0.15, kaplama=0.9, r2=BALON[i][1], aralik=(-1.5, 1.8), isima=0.1)
        kure('b', (x, y, z), (1.75, 1.75, 2.0), M_, d, seg=48, hal=32)
        kure('i', (x - 0.8, y - 1.4, z + 1.0), (0.28, 0.1, 0.4), PARLAK(), d, rot=(-28, 24, -20), seg=16, hal=10)


def kalemlik():
    KP = malzeme('kup', '#2fb7c8', 0.3, kaplama=0.7, r2='#63d6e0', aralik=(0, 5.6))
    torna('kup', [(2.1, 0), (2.3, 0.3), (2.42, 3), (2.6, 5.7)], KP)
    levha_ = [(2.5 * math.cos(PI2 * i / 24), 2.5 * math.sin(PI2 * i / 24), 5.75) for i in range(25)]
    boru('agiz', levha_, [0.26] * 25, KREM(), C.KOK, n=72, seg=12)
    kure('ic', (0, 0, 5.76), (2.4, 2.4, 0.10), LACI(), C.KOK, seg=40, hal=10)
    for x, y, b, eg, r in ((-1.3, 0.2, 7.2, -13, '#ffc83d'), (0.1, 0.9, 8.6, -2, '#e5533d'), (1.0, -0.3, 6.6, 9, '#58c86b')):
        d = bos('k', C.KOK, (x, y, 4.6), (0, eg, 0))
        boru('g', [(0, 0, 0), (0, 0, b - 1.3)], (0.42, 0.42), malzeme('kl' + r, r, 0.4, kaplama=0.5), d, n=6, seg=6)
        boru('uc', [(0, 0, b - 1.3), (0, 0, b - 0.25)], (0.42, 0.10), malzeme('kuc', '#f3d3a0', 0.8), d, n=6, seg=16)
        kure('u', (0, 0, b - 0.22), (0.12, 0.12, 0.26), malzeme('kl' + r, r, 0.4), d, seg=12, hal=8)
    d = bos('c', C.KOK, (1.75, 0.5, 4.4), (0, 17, 0))
    kutu('cetvel', (0, 0, 4.4), (1.5, 0.22, 8.8), malzeme('c1b', '#f2b632', 0.35, kaplama=0.5), d, pah=0.1)
    for i in range(14):
        kutu('z', (-0.5, -0.13, 1.0 + 0.55 * i), (0.5 if i % 2 else 0.8, 0.05, 0.10), malzeme('c2', '#5a3a10', 0.8), d, pah=0.01)


def kitapyigini():
    z = 0
    for i, (g, h, r, a) in enumerate(((9.6, 1.9, '#2f7fd0', 4), (8.8, 1.7, '#e5533d', -7), (8.2, 1.9, '#3fae7c', 9))):
        d = bos('k', C.KOK, (0, 0, z), (0, 0, a))
        M_ = malzeme('ky' + r, r, 0.5, kaplama=0.3)
        for zz in (0.16, h - 0.16):
            kutu('kapak', (0, 0, zz), (g, 6.4, 0.32), M_, d, pah=0.10)
        kutu('sayfa', (0.15, 0.12, h / 2), (g - 0.7, 5.8, h - 0.6), malzeme('sayfa', '#fff1d2', 0.9), d, pah=0.05)
        kutu('sirt', (0, -3.1, h / 2), (g, 0.4, h), M_, d, pah=0.16)
        for x in (-g / 2 + 1.2, g / 2 - 1.2):
            kutu('serit', (x, -3.28, h / 2), (0.36, 0.14, h - 0.1), ALTIN(), d, pah=0.04)
        z += h
    E = malzeme('elma', '#e2362f', 0.22, kaplama=0.9, r2='#ff7a55', aralik=(-1.5, 1.9))
    kure('elma', (0.4, -0.3, z + 1.65), (1.95, 1.95, 1.8), E, C.KOK, sekil=lambda x, y, q: (x * (1 + 0.10 * q), y * (1 + 0.10 * q), q - 0.34 * math.exp(-9 * (x * x + y * y)) * (1 if q > 0 else -0.6)), seg=64, hal=44)
    boru('sap', [(0.4, -0.3, z + 2.9), (0.5, -0.3, z + 3.5), (0.8, -0.3, z + 4.0)], (0.13, 0.12, 0.16), malzeme('sap', '#7a4a24', 0.8), C.KOK, n=10, seg=10)
    kure('yaprak', (1.45, -0.4, z + 3.75), (0.85, 0.42, 0.12), malzeme('yapr', '#5cc04a', 0.5), C.KOK, rot=(24, -22, 0), seg=28, hal=14)


def tren():
    L1, L2 = malzeme('tl', '#3f4fc4', 0.35, kaplama=0.6, r2='#6472e2', aralik=(0, 6)), KIRMIZI()
    d = bos('d', C.KOK, (0, 0, 0), (0, 0, 14))
    kutu('sasi', (0, 0, 1.75), (9.8, 4.0, 0.9), L2, d, pah=0.25)
    boru('kazan', [(-0.4, 0, 3.7), (4.4, 0, 3.7)], (1.65, 1.65), L1, d, n=8, seg=44)
    halka_ = [(4.35, 1.55 * math.cos(PI2 * i / 24), 3.7 + 1.55 * math.sin(PI2 * i / 24)) for i in range(25)]
    boru('hal', halka_, [0.24] * 25, ALTIN(), d, n=60, seg=12)
    kutu('kabin', (-2.7, 0, 4.4), (3.6, 3.8, 4.6), L1, d, pah=0.3)
    kutu('pencere', (-2.7, -1.9, 5.2), (1.9, 0.2, 1.7), malzeme('tcam', '#ffe9a8', 0.2, isima=0.5), d, pah=0.09)
    kutu('cati', (-2.7, 0, 6.95), (4.5, 4.6, 0.6), L2, d, pah=0.28)
    boru('baca', [(3.0, 0, 5.0), (3.0, 0, 6.6), (3.0, 0, 7.0)], (0.62, 0.62, 0.95), L2, d, n=16, seg=28)
    for x, r in ((-3.2, 1.35), (0.4, 1.35), (3.6, 1.35)):
        for y in (-2.1, 2.1):
            P = [(x + r * math.cos(PI2 * i / 24), y, r + 0.05 + r * math.sin(PI2 * i / 24) - 0.05) for i in range(25)]
            boru('lastik', P, [0.26] * 25, LACI(), d, n=60, seg=12)
            levha('disk', daire(0, 0, r - 0.05, 40), 0.3, ALTIN(), d, y=y, pah=0.04, yer=(x, r))
            kure('gobek', (x, y - 0.3, r), (0.36, 0.2, 0.36), L2, d, seg=18, hal=12)


def ruzgargulu():
    torna('saksi', [(1.6, 0), (2.15, 2.5), (2.5, 2.5), (2.55, 3.4)], malzeme('saksi', '#d0683a', 0.7, r2='#e58552', aralik=(0, 3.4)))
    kure('toprak', (0, 0, 3.4), (2.3, 2.3, 0.35), malzeme('toprak', '#6f4527', 0.95), C.KOK, seg=36, hal=12)
    boru('cubuk', [(0, 0, 2.8), (0, 0, 11.4)], (0.22, 0.22), KREM(), C.KOK, n=8, seg=16)
    R = ('#2e9e76', '#ffc83d', '#ff5e86', '#3a97f0')
    for k in range(4):
        d = bos('d', C.KOK, (0, -0.55, 11.4), (0, 90 * k + 14, 0))
        M_ = malzeme('rg%d' % k, R[k], 0.5, kaplama=0.3)
        levha('kanat', [(0.1, 0.1), (3.6, 0.2), (3.5, 1.0), (2.2, 2.4), (0.3, 3.5), (0.05, 3.3)], 0.12, M_, d, y=0.0, pah=0.04)
        levha('kivrik', [(0.1, 0.05), (2.3, 2.25), (0.4, 3.45), (0.05, 3.0)], 0.14, malzeme('rk%d' % k, '#ffffff', 0.6, r2=R[k], eksen='x', aralik=(2.6, -1.0)), d, y=-0.28, pah=0.05)
    kure('igne', (0, -1.0, 11.4), (0.55, 0.4, 0.55), KIRMIZI(), C.KOK, seg=28, hal=16)
    kaynastir('ot', [(-1.1, -0.8, 3.8, 0.75), (0.1, -1.2, 3.95, 0.9), (1.2, -0.7, 3.8, 0.7)], malzeme('otc', '#5fc36a', 0.8, r2='#9be08a', aralik=(3.2, 4.8)), aralik=0.1, yumusat=3)


def lamba():
    L1 = malzeme('ltaban', '#5b3aa8', 0.35, kaplama=0.6, r2='#8a62d8', aralik=(0, 3))
    torna('taban', [(2.5, 0), (2.5, 0.5), (1.9, 1.7), (1.6, 2.7)], L1)
    CAM_ = malzeme('lcam', '#c79bff', 0.1, kaplama=1.0, r2='#ff9ce0', aralik=(2.6, 11.5), isima=0.45)
    torna('cam', [(1.6 + 0.62 * math.sin(math.pi * min(1, u * 1.25)) ** 0.8 - 0.42 * max(0, u - 0.45) / 0.55, 2.6 + 8.4 * u) for u in (i / 24 for i in range(25))], CAM_)
    torna('bas', [(1.3, 10.9), (1.2, 11.4), (0.75, 12.5)], L1)
    B_ = malzeme('lbal', '#fff2ff', 0.3, isima=1.0)
    for x, z, r in ((-0.35, 4.6, 0.95), (0.55, 6.6, 0.68), (-0.45, 8.3, 0.52), (0.35, 9.6, 0.34)):
        kure('b', (x, -1.45 + 0.16 * (z - 4.6) / 5, z), (r, 0.55, r * 1.15), B_, C.KOK, seg=32, hal=20)
    kure('i', (-1.25, -1.45, 7.8), (0.16, 0.10, 1.5), PARLAK(), C.KOK, rot=(0, -4, 0), seg=16, hal=14)


def beher():
    CM = malzeme('bcam', '#e4f5fb', 0.1, kaplama=1.0, isima=0.12)
    S = malzeme('sivi', '#1fb5a8', 0.15, kaplama=0.9, r2='#6fe6cf', aralik=(0, 4.4), isima=0.18)
    torna('erlen', [(3.0, 0), (3.3, 0.35), (3.2, 0.9), (1.95, 4.5)], S)
    torna('ust', [(1.95, 4.5), (1.1, 6.5), (1.02, 7.0), (1.02, 8.6)], CM)
    boru('agiz', [(1.02 * math.cos(PI2 * i / 20), 1.02 * math.sin(PI2 * i / 20), 8.6) for i in range(21)], [0.26] * 21, CM, C.KOK, n=60, seg=12)
    for x, z, r in ((-1.2, 2.0, 0.42), (0.5, 1.3, 0.3), (0.9, 2.9, 0.36), (-0.3, 3.4, 0.22)):
        y = -(3.3 - 0.36 * z)
        kure('kab', (x, y * math.sqrt(max(0.1, 1 - (x / 3.3) ** 2)) - 0.02, z), (r, 0.12, r), malzeme('kabarcik', '#d9fff5', 0.2, isima=0.5), C.KOK, seg=20, hal=12)
    for x, z, r in ((0.5, 10.2, 0.62), (-0.5, 11.6, 0.42), (0.35, 12.8, 0.28)):
        kure('kab', (x, 0, z), r, malzeme('kabarcik2', '#8feadb', 0.2, kaplama=0.8, isima=0.3), C.KOK, seg=28, hal=18)
    for i in range(3):
        kutu('olcu', (1.0 - 0.1 * i, -(3.02 - 0.36 * (1.6 + i)), 1.4 + 0.9 * i), (0.9, 0.08, 0.14), BEYAZ(), pah=0.02)


SUSLER = (('koli', koli, 140, 126), ('kalemlik', kalemlik, 104, 152), ('kitap', kitapyigini, 124, 118), ('tren', tren, 130, 92), ('gul', ruzgargulu, 104, 168), ('lamba', lamba, 74, 138), ('beher', beher, 84, 148))


def sus(ad, f, gen, yuk):
    return 's_' + ad, lambda: (f(), cekim('s_' + ad, gen, yuk, gen / 2, yuk - 12, 2.5, 10))


isler = [(f'y{i + 1}', duvar(i, False)) for i in range(6)] + [(f'd{i + 1}', duvar(i, True)) for i in range(6)] + [(f'b{i + 1}', blok(i)) for i in range(6)]
isler += [(f'kapak_{w}x{h}', kapak(w, h)) for w, h in KAPAKLAR] + [(f'balon_{i}', balon(i)) for i in range(5)]
isler += [('top_govde', top_govde)] + [(f'top_yuz_{h}', top_yuz(h)) for h in ('bak', 'heyecan', 'sevinc', 'saskin')]
isler += [('firlatici_taban', firlatici_taban), ('firlatici_kase', firlatici_kase), ('el', el), ('pat', pat), ('civi', civi)]
isler += [(f'pervane_{i}', pervane(i)) for i in range(4)] + [(f'kurdele_{i}', kurdele(i)) for i in range(3)] + [(f'konfeti_{i}', konfeti(i)) for i in range(6)]
isler += [(f'eskiz_{i + 1}', eskiz(i)) for i in range(6)] + [('masa', masa)] + [sus(*s) for s in SUSLER]
calistir(isler)
