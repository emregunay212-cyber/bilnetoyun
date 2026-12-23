"""Bilgi Yılanı: Kıvrık (baş, gövde şeridi, şapka), sayılı meyveler, beş bahçenin zemini, kenarı ve engelleri, sepetler, uğur böceği, menü kahramanları.

Zemin ve Kıvrık tam tepeden çekilir (egim 90). Kıvrık'ın parçaları, kenar şeritleri ve sepet ağzı oyunda DÖNDÜRÜLÜR: ışık da tam tepeden gelir ki
gölge yönü dönünce değişmesin. Meyve, engel ve sepet ~60°'den bakılır; meyvenin sayı etiketi kameraya dönüktür ve dayanak noktasının tam ortasındadır.
Hücre = 64 çizim pikseli. blender -b … -P bilgi-yilani.py -- --cikis <klasör> [--parca bas_*,govde] [--ornek 40]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

H = 6.4                                       # bir hücre (birim)
EC = 58                                       # meyve / engel kamerası
S, COS, PI2 = math.sin, math.cos, 2 * math.pi
DUZ = Vector((0, 0, 1))

MOR = lambda: malzeme('mor', '#5532bd', 0.42, kaplama=0.30, r2='#8d68f2', aralik=(-0.5, 2.3), sss=0.05)
MOR2 = lambda: malzeme('mor2', '#46299c', 0.5, kaplama=0.2)
BENEK = lambda: malzeme('benek', '#ffc93c', 0.4, kaplama=0.4, isima=0.10)
SIYAH = lambda: malzeme('siyah', '#2a1740', 0.14, kaplama=0.8)
BEYAZ = lambda: malzeme('beyaz', '#ffffff', 0.35, isima=0.25)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
AGIZ = lambda: malzeme('agizic', '#7c2338', 0.6)
DIL = lambda: malzeme('dil', '#ff7f9a', 0.4, kaplama=0.4)
ALLIK = lambda: malzeme('allik', '#ff8fb0', 0.7, isima=0.12)
HASIR = lambda: malzeme('hasir', '#f0c869', 0.75, gurultu=0.10, gurultu_olcek=3)
HASIR2 = lambda: malzeme('hasir2', '#d9a748', 0.8, gurultu=0.10, gurultu_olcek=3)
MERCAN = lambda: malzeme('mercan', '#ff6a58', 0.5)


def tepe(f, ana=2.25, dunya=0.60):
    """Döndürülecek parçalar: güneş tam tepede, yan ışık yok."""
    def g():
        L = [bpy.data.objects[a] for a in ('ana', 'dolgu', 'arka')]
        eski = [(o.rotation_euler.copy(), o.data.energy, o.data.angle) for o in L]
        bg = bpy.context.scene.world.node_tree.nodes['Background'].inputs[1]
        d0 = bg.default_value
        L[0].rotation_euler, L[0].data.energy, L[0].data.angle = (0, 0, 0), ana, math.radians(30)
        L[1].data.energy = L[2].data.energy = 0
        bg.default_value = dunya
        try:
            f()
        finally:
            for o, (r, e, a) in zip(L, eski):
                o.rotation_euler, o.data.energy, o.data.angle = r, e, a
            bg.default_value = d0
    return g


def pozla(f, e):
    def g():
        v = bpy.context.scene.view_settings
        v.exposure = e
        try:
            f()
        finally:
            v.exposure = 0
    return g


def torna(ad, profil, mal, eb=None, yer=(0, 0, 0), rot=(0, 0, 0), n=64, sekil=None):
    """(r, z) profilini z ekseninde döndürür. sekil(x, y, z, a) → (x, y, z): oval, örgü, dilim..."""
    v, f = [], []
    for r, z in profil:
        for k in range(n):
            a = PI2 * k / n
            q = (r * COS(a), r * S(a), z)
            v.append(sekil(*q, a) if sekil else q)
    m = len(profil)
    for i in range(m - 1):
        for k in range(n):
            f.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location, o.rotation_euler = yer, [math.radians(a) for a in rot]
    return o


def yuzeyde(o, x, y, dis=0.0):
    """(x, y)'nin tam üstünden aşağı bakınca o nesnesinin yüzeyi: (nokta, dik yön)."""
    bpy.context.view_layer.update()
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m = e.matrix_world
    t = m.inverted()
    ok, p, n, _ = e.ray_cast(t @ Vector((x, y, 40)), (t.to_3x3() @ Vector((0, 0, -1))).normalized())
    if not ok:
        return Vector((x, y, 0)), DUZ.copy()
    n = (m.to_3x3() @ n).normalized()
    return m @ p + n * dis, n


def yapis(ad, o, x, y, olcek, mal, bat=0.0, don=0.0, seg=24, hal=14):
    """Yüzeye oturan, yüzeyin eğimine uyan yassı leke."""
    p, n = yuzeyde(o, x, y)
    k = kure(ad, p - n * bat, olcek, mal, C.KOK, seg=seg, hal=hal)
    k.rotation_mode = 'QUATERNION'
    k.rotation_quaternion = DUZ.rotation_difference(n) @ Vector((0, 0, 1)).rotation_difference(DUZ)
    if don:
        from mathutils import Quaternion
        k.rotation_quaternion = DUZ.rotation_difference(n) @ Quaternion((0, 0, 1), math.radians(don))
    return k


def cizgi(ad, o, noktalar, r, mal, dis=0.0, n=20):
    """Yüzeyde ilerleyen çizgi (gülüş, göz yayı)."""
    return boru(ad, [yuzeyde(o, x, y, dis)[0] for x, y in noktalar], r, mal, C.KOK, n=n, seg=12)


# ---------------------------------------------------------------- Kıvrık (sağa, +x'e bakar; tepeden)
def bas(yuz):
    def f():
        ac = yuz == 'ac'
        P = [(-0.9, 0, 0, 2.75, 3.0, 2.1), (0.95, 0, -0.25, 2.55, 2.75, 1.75), (0.20, 1.35, -0.45, 2.15, 1.80, 1.45), (0.20, -1.35, -0.45, 2.15, 1.80, 1.45)]
        kafa = kaynastir('kafa', P, MOR(), aralik=0.10, yumusat=14, seg=40, hal=24)
        if ac:                                                      # iri açık ağız: alt dudak öne taşar
            boru('dudak', [(2.30 + 1.95 * COS(a), 2.10 * S(a), -0.55) for a in [math.radians(d) for d in range(-112, 113, 14)]], [0.55] * 17, MOR(), C.KOK, n=50, seg=18)
            kure('agizic', (2.40, 0, -0.35), (2.0, 2.05, 0.60), AGIZ(), C.KOK, seg=48, hal=24)
            kure('dil', (3.15, 0, 0.05), (1.0, 1.15, 0.34), DIL(), C.KOK, seg=32, hal=18)
            kafa2 = kaynastir('ust', [(0.35, 0, 0.35, 1.7, 2.3, 1.55)], MOR(), aralik=0.10, yumusat=4, seg=36, hal=22)
            yuzey = kafa2
        else:
            yuzey = kafa
        # yanaklar
        for s in (-1, 1):
            yapis('allik', kafa, 1.15 if not ac else 0.55, s * 2.45, (0.62, 0.50, 0.13), ALLIK())
        # gözler: başın üstünde iki iri küre
        for s in (-1, 1):
            gx, gy, gz, r = 0.55 - (0.35 if ac else 0), s * 1.32, 1.75, 1.18
            if yuz in ('mutlu', 'kirp', 'eksi'):
                kure('gozkapak', (gx, gy, gz - 0.35), (r * 1.0, r * 1.0, r * 0.82), MOR(), C.KOK, seg=40, hal=26)
                if yuz == 'eksi':                                   # > <
                    for q in (-1, 1):
                        N = [(gx + 0.62 * (1 - k / 3) * q, gy + s * (0.62 - 1.05 * k / 3), 0) for k in range(4)]
                        N = [(x, y, gz - 0.35 + r * 0.82 * math.sqrt(max(0.05, 1 - ((x - gx) / r) ** 2 - ((y - gy) / r) ** 2)) + 0.05) for x, y, _ in N]
                        boru('gozyay', N, (0.13, 0.19, 0.20, 0.17), SIYAH(), C.KOK, n=20, seg=12)
                    continue
                e = 1 if yuz == 'mutlu' else -0.55
                N = []
                for k in range(9):
                    u = k / 4 - 1
                    x, y = gx + 0.12 - e * 0.52 * (1 - u * u) + e * 0.22, gy + 0.78 * u
                    N.append((x, y, gz - 0.35 + r * 0.82 * math.sqrt(max(0.05, 1 - ((x - gx) / r) ** 2 - ((y - gy) / r) ** 2)) + 0.05))
                boru('gozyay', N, (0.10, 0.16, 0.19, 0.20, 0.21, 0.20, 0.19, 0.16, 0.10), SIYAH(), C.KOK, n=30, seg=12)
                continue
            kure('gozak', (gx, gy, gz), r, BEYAZ(), C.KOK, seg=48, hal=30)
            if yuz == 'sersem':                                     # dönen göz: ince sarmal
                N = []
                for k in range(34):
                    a, q = 0.55 * k * s, 0.05 + 0.024 * k
                    x, y = gx + 0.10 + q * COS(a), gy + q * S(a)
                    N.append((x, y, gz + math.sqrt(max(0.1, r * r - (x - gx) ** 2 - (y - gy) ** 2)) + 0.02))
                boru('sarmal', N, [0.085] * 34, SIYAH(), C.KOK, n=120, seg=8)
                continue
            d = Vector((0.42, -0.10 * s, 0.90)).normalized()        # biraz öne, birbirine bakar
            b = kure('bebek', Vector((gx, gy, gz)) + d * r * 0.60, (0.90, 0.86, 0.54), SIYAH(), C.KOK, seg=36, hal=22)
            b.rotation_mode, b.rotation_quaternion = 'QUATERNION', DUZ.rotation_difference(d)
            kure('isik', (gx + 0.02, gy + 0.34, gz + r * 1.04), (0.29, 0.29, 0.12), PARLAK(), C.KOK, seg=16, hal=10)
            kure('isik2', (gx + 0.72, gy - 0.18, gz + r * 0.86), 0.12, PARLAK(), C.KOK, seg=12, hal=8)
        # burun delikleri ve ağız
        if ac:
            for s in (-1, 1):
                yapis('delik', yuzey, 1.75, s * 0.42, (0.13, 0.10, 0.05), MOR2(), seg=14, hal=8)
        else:
            for s in (-1, 1):
                yapis('delik', kafa, 2.25, s * 0.42, (0.15, 0.11, 0.05), MOR2(), seg=14, hal=8)
            if yuz == 'mutlu':
                kure('agizic', (2.90, 0, 0.45), (0.80, 1.35, 0.60), AGIZ(), C.KOK, rot=(0, 38, 0), seg=40, hal=24)
                kure('dil', (3.28, 0, 0.42), (0.58, 0.72, 0.42), DIL(), C.KOK, rot=(0, 30, 0), seg=28, hal=18)
            elif yuz in ('sersem', 'eksi'):
                cizgi('agiz', kafa, [(2.78, -0.9), (2.98, -0.45), (2.80, 0), (2.98, 0.45), (2.78, 0.9)], (0.10, 0.13, 0.13, 0.13, 0.10), SIYAH(), 0.03)
            else:
                cizgi('gulus', kafa, [(2.42, -1.45), (2.80, -0.95), (2.99, -0.35), (2.99, 0.35), (2.80, 0.95), (2.42, 1.45)], (0.09, 0.13, 0.14, 0.14, 0.13, 0.09), SIYAH(), 0.03)
        cekim('bas_' + yuz, 108, 84, 54, 42, 3, 90)
    return 'bas_' + yuz, tepe(f)


def sapka():
    """Küçük hasır şapka: örgü halkaları, mercan kurdele."""
    kure('kenar', (0, 0, 0), (2.05, 2.05, 0.16), HASIR2(), C.KOK, seg=72, hal=16)
    for i, r in enumerate((1.20, 1.42, 1.64, 1.86, 2.05)):
        boru('orgu', [(r * COS(PI2 * k / 36), r * S(PI2 * k / 36), 0.14) for k in range(37)], [0.135] * 37, HASIR() if i % 2 else HASIR2(), C.KOK, n=108, seg=8,
             kabart=lambda t, a, i=i: 1 + 0.16 * COS(PI2 * 26 * t + i * 1.6))
    kure('tepe', (0, 0, 0.25), (1.18, 1.18, 1.10), HASIR(), C.KOK, seg=60, hal=36)
    for q in (0.30, 0.55, 0.80):
        boru('orgu', [(q * COS(PI2 * k / 24), q * S(PI2 * k / 24), 0.25 + 1.10 * math.sqrt(1 - (q / 1.18) ** 2)) for k in range(25)], [0.07] * 25, HASIR2(), C.KOK, n=60, seg=8)
    boru('kurdele', [(1.13 * COS(PI2 * k / 24), 1.13 * S(PI2 * k / 24), 0.45) for k in range(25)], [0.20] * 25, MERCAN(), C.KOK, n=72, seg=12)
    cekim('sapka', 46, 46, 23, 23, 3, 90)


def govde_serit():
    """Gövdenin düz parçası. Bir hücrede bir benek; oyunda ince dilimler halinde yol boyunca dizilir (köşede dikiş olmaz)."""
    n = 5
    boru('govde', [(x, 0, 0) for x in (-3 * H, -1.5 * H, 0, 1.5 * H, 3 * H)], [2.25] * n, MOR(), C.KOK, n=240, seg=64,
         kabart=lambda t, a: 1 - 0.035 * (0.5 + 0.5 * COS(PI2 * (t * 6 * H / H))) ** 3)
    for i in range(-3, 4):
        x = i * H
        kure('benek', (x + H / 2, 0, 1.62), (1.05, 0.98, 0.72), BENEK(), C.KOK, seg=36, hal=18)
        for s in (-1, 1):
            kure('benek2', (x, s * 1.15, 1.80), (0.46, 0.40, 0.22), malzeme('benek2', '#c4b0ff', 0.45, kaplama=0.3), C.KOK, rot=(-s * 32, 0, 0), seg=24, hal=14)
    cekim('govde', 96, 54, 48, 27, 3, 90)



# ---------------------------------------------------------------- numpy desenleri (dikişsiz: her dalga T'nin tam katı)
import numpy as np  # noqa: E402

N = 1024
T = 4 * H                                     # zemin karosu: 4 × 4 hücre
YY, XX = np.mgrid[0:N, 0:N] / N               # 0..1; satır 0 = alt kenar (Blender resmi alttan başlar)
CX, CY = XX * 4, YY * 4                       # hücre cinsinden
TEK_X, TEK_Y = np.floor(CX).astype(int) % 2, np.floor(CY).astype(int) % 2


def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def karis(a, b, m):
    m = np.clip(m, 0, 1)[..., None]
    return a * (1 - m) + b * m


def dolu(h):
    return np.ones((N, N, 3)) * rgb(h)


def gurultu(tohum, kx=1.0, ky=1.0, alt=3, ust=60, us=1.0):
    """Dikişsiz gürültü, -1..1; kx/ky: frekans esnetme (ağaç damarı için)."""
    r = np.random.default_rng(tohum)
    f = np.fft.fft2(r.standard_normal((N, N)))
    v, u = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij')
    k = np.hypot(u * kx, v * ky)
    f *= np.where((k >= alt) & (k <= ust), 1 / np.maximum(k, 1) ** us, 0)
    g = np.real(np.fft.ifft2(f))
    return g / np.abs(g).max()


def yumusak(d, kalin=0.02):
    """İşaretli uzaklık (negatif = içerisi) → 0..1 örtü."""
    return np.clip(0.5 - d / kalin, 0, 1)


def resim_malzeme(ad, renk_, yuks=None, derin=0.3, puruz=0.9, kaplama=0.0):
    """numpy renk (N, N, 3; sRGB) + yükseklik → görüntülü, kabartmalı malzeme. Nesne koordinatı T'ye bölünür."""
    def goruntu(a, veri):
        im = bpy.data.images.new(ad + ('_h' if veri else ''), N, N, float_buffer=veri)
        if veri:
            im.colorspace_settings.name = 'Non-Color'
        d = np.ones((N, N, 4), dtype=np.float32)
        d[..., :3] = a if a.ndim == 3 else a[..., None]
        im.pixels.foreach_set(d.ravel())
        im.update()
        im.pack()
        return im
    m = bpy.data.materials.new(ad)
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value, p.inputs['Coat Weight'].default_value = puruz, kaplama
    p.inputs['Specular IOR Level'].default_value = 0.25
    g = nt.nodes.new('ShaderNodeNewGeometry')
    ol = nt.nodes.new('ShaderNodeVectorMath')
    ol.operation = 'MULTIPLY_ADD'
    ol.inputs[1].default_value, ol.inputs[2].default_value = (1 / T, 1 / T, 0), (0.5, 0.5, 0)
    nt.links.new(g.outputs['Position'], ol.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = goruntu(np.clip(renk_, 0, 1), False)
    nt.links.new(ol.outputs[0], t.inputs[0])
    nt.links.new(t.outputs[0], p.inputs['Base Color'])
    if yuks is not None:
        th = nt.nodes.new('ShaderNodeTexImage')
        th.image = goruntu(yuks * 0.5 + 0.5, True)
        nt.links.new(ol.outputs[0], th.inputs[0])
        b = nt.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = 1.0, derin
        nt.links.new(th.outputs[0], b.inputs['Height'])
        nt.links.new(b.outputs[0], p.inputs['Normal'])
    return m


def duz_zemin(mal, r=30):
    nesne('zemin', [(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [(0, 1, 2, 3)], mal, C.KOK, duz=True)


def zemin_isik(f, ana=1.95, dolgu_=0.38, dunya=0.66):
    """Zemin: açık, düz; güneş hafif yandan ki kabartma belli olsun."""
    def g():
        geri = isik_ayari(ana / 3.2, dolgu_ / 1.1, 0.0, dunya / 0.55)
        try:
            f()
        finally:
            geri()
    return g


def zemin(b):
    def f():
        hx, hy = CX % 1 - 0.5, CY % 1 - 0.5                 # hücre içi, ortası 0
        dama = (TEK_X + TEK_Y) % 2
        if b == 1:                                         # pötikare örtü: dokuma ipliği, yumuşak kareler
            r = dolu('#fffaf4')
            s = 0.5 + 0.5 * np.clip(np.sin(PI2 * CX / 2) * 9, -1, 1), 0.5 + 0.5 * np.clip(np.sin(PI2 * CY / 2) * 9, -1, 1)
            r = karis(r, rgb('#f7b8ae'), 0.42 * s[0])
            r = karis(r, rgb('#f7b8ae'), 0.42 * s[1])
            ip = np.sin(PI2 * XX * 128) * np.sin(PI2 * YY * 128)
            r *= 1 + 0.012 * ip[..., None] + 0.018 * gurultu(3, 1, 1, 2, 9)[..., None]
            duz_zemin(resim_malzeme('ortu', r, 0.10 * ip + 0.5 * gurultu(5, 1, 1, 2, 10), 0.10))
        elif b == 2:                                       # tırmıklanmış kum: yönü değişen ince dalgalar
            r = karis(dolu('#f9e9c6'), rgb('#f0d9a8'), dama.astype(float))
            fx, fy = 0.05 * gurultu(8, 1, 1, 2, 12), 0.05 * gurultu(9, 1, 1, 2, 12)
            yat, dik = np.sin(PI2 * (CY + fx) * 6), np.sin(PI2 * (CX + fy) * 6)
            sol = np.clip((0.5 - np.maximum(abs(hx), abs(hy))) / 0.10, 0, 1)
            dal = np.where(dama == 0, yat, dik) * sol
            tane = gurultu(11, 1, 1, 90, 400, 0.2)
            r *= 1 + 0.018 * dal[..., None] + 0.05 * tane[..., None] + 0.02 * gurultu(12, 1, 1, 2, 9)[..., None]
            duz_zemin(resim_malzeme('kum', r, 0.55 * dal + 0.35 * tane, 0.09, 1.0))
        elif b == 3:                                       # sırlı çini: desenli ve düz karolar, derz
            mavi, acik = rgb('#a9c6e6'), rgb('#dbe8f5')
            q, a = np.hypot(hx, hy), np.arctan2(hy, hx)
            r = karis(dolu('#fafcfe'), rgb('#e4eef8'), dama.astype(float))
            yil = q - 0.29 * (1 + 0.20 * np.cos(8 * a)) / 1.1
            ic = q - 0.15 * (1 + 0.28 * np.cos(4 * a + np.pi))
            kose = np.hypot(abs(hx) - 0.5, abs(hy) - 0.5)
            d = dama == 0
            r = np.where(d[..., None], karis(r, acik, yumusak(yil)), r)
            r = np.where(d[..., None], karis(r, mavi, 0.8 * yumusak(abs(yil) - 0.012)), r)
            r = np.where(d[..., None], karis(r, mavi, 0.75 * yumusak(ic)), r)
            r = karis(r, mavi, 0.55 * yumusak(abs(kose - 0.17) - 0.014))
            r *= 1 + 0.012 * gurultu(4, 1, 1, 2, 10)[..., None]
            m = resim_malzeme('cini', r, 0.3 * gurultu(6, 1, 1, 3, 14), 0.05, 0.42, 0.25)
            nesne('derz', [(-30, -30, -0.12), (30, -30, -0.12), (30, 30, -0.12), (-30, 30, -0.12)], [(0, 1, 2, 3)], malzeme('derz', '#c3d1df', 0.95), C.KOK)
            for i in range(-3, 3):
                for j in range(-3, 3):
                    kutu('karo', ((i + 0.5) * H, (j + 0.5) * H, -0.5), (H - 0.13, H - 0.13, 1.0), m, C.KOK, pah=0.12)
        elif b == 4:                                       # kilim: basamaklı baklava, ince dokuma
            r = karis(dolu('#efd7b0'), rgb('#e2c193'), dama.astype(float))
            kx, ky = (np.floor(abs(hx) * 20) + 0.5) / 20, (np.floor(abs(hy) * 20) + 0.5) / 20
            bak = kx + ky
            r = np.where((dama == 0)[..., None], karis(r, rgb('#d98f6c'), 0.42 * ((bak < 0.36) & (bak > 0.27))), r)
            r = np.where((dama == 0)[..., None], karis(r, rgb('#6fb0a8'), 0.42 * (bak < 0.16)), r)
            r = np.where((dama == 1)[..., None], karis(r, rgb('#c98a4e'), 0.38 * ((kx < 0.11) & (ky < 0.11))), r)
            r = np.where((dama == 1)[..., None], karis(r, rgb('#fff3da'), 0.40 * ((bak < 0.26) & ((kx > 0.11) | (ky > 0.11)))), r)
            ip = np.sin(PI2 * YY * 128)
            r *= 1 + 0.022 * ip[..., None] + 0.035 * gurultu(14, 0.12, 1, 2, 90, 0.4)[..., None]
            duz_zemin(resim_malzeme('kilim', r, 0.4 * ip + 0.3 * np.sin(PI2 * XX * 64), 0.07, 1.0))
        else:                                              # ahşap: damar yönü değişen kare parke
            r = karis(dolu('#efd9b8'), rgb('#e3c598'), dama.astype(float))
            g1, g2 = gurultu(21, 0.10, 1, 3, 60, 0.6), gurultu(22, 1, 0.10, 3, 60, 0.6)
            dam = np.where(dama == 0, g1, g2)
            hal = np.where(dama == 0, np.sin(PI2 * (CY * 5 + 1.6 * gurultu(23, 0.2, 1, 2, 9))), np.sin(PI2 * (CX * 5 + 1.6 * gurultu(24, 1, 0.2, 2, 9))))
            r *= 1 + 0.10 * dam[..., None] + 0.018 * hal[..., None]
            m = resim_malzeme('parke', r, 0.5 * dam, 0.05, 0.75)
            nesne('derz', [(-30, -30, -0.10), (30, -30, -0.10), (30, 30, -0.10), (-30, 30, -0.10)], [(0, 1, 2, 3)], malzeme('araahsap', '#b98d5c', 0.95), C.KOK)
            for i in range(-3, 3):
                for j in range(-3, 3):
                    kutu('kare', ((i + 0.5) * H, (j + 0.5) * H, -0.5), (H - 0.08, H - 0.08, 1.0), m, C.KOK, pah=0.10)
        cekim(f'zemin_{b}', 256, 256, 128, 128, 2, 90)
    return f'zemin_{b}', zemin_isik(f)


def dis(b):
    """Alanın dışındaki sakin doku."""
    def f():
        if b == 1:                                         # puanlı masa örtüsü
            r = dolu('#cfe6ea')
            for ox, oy in ((0.25, 0.25), (0.75, 0.75)):
                r = karis(r, rgb('#f3fbfb'), yumusak(np.hypot((CX / 2 - ox + 0.5) % 1 - 0.5, (CY / 2 - oy + 0.5) % 1 - 0.5) - 0.105, 0.02))
            ip = np.sin(PI2 * XX * 128) * np.sin(PI2 * YY * 128)
            r *= 1 + 0.012 * ip[..., None] + 0.02 * gurultu(31, 1, 1, 2, 8)[..., None]
            m = resim_malzeme('puan', r, 0.7 * gurultu(32, 1, 1, 2, 7), 0.22)
        elif b == 2:                                       # sığ deniz: ışık ağı
            a, c = gurultu(41, 1, 1, 2, 8, 0.6), gurultu(42, 1, 1, 2, 8, 0.6)
            ag = np.clip(1 - abs(a) * 6.5, 0, 1) ** 2 + 0.7 * np.clip(1 - abs(c) * 7.5, 0, 1) ** 2
            r = karis(dolu('#9fdfe0'), rgb('#e6fbf8'), 0.62 * ag)
            r *= 1 + 0.03 * gurultu(43, 1, 1, 2, 6)[..., None]
            m = resim_malzeme('deniz', r, 0.4 * ag, 0.05, 0.6)
        elif b == 3:                                       # iri kum taşı döşeme
            r = dolu('#e6d3bd') * (1 + 0.05 * gurultu(51, 1, 1, 3, 60, 0.7)[..., None] + 0.03 * gurultu(52, 1, 1, 2, 6)[..., None])
            m = resim_malzeme('tasd', r, 0.5 * gurultu(53, 1, 1, 6, 90, 0.8), 0.10)
            nesne('derz', [(-30, -30, -0.16), (30, -30, -0.16), (30, 30, -0.16), (-30, 30, -0.16)], [(0, 1, 2, 3)], malzeme('derz3', '#c9b295', 0.95), C.KOK)
            for j in range(-4, 4):
                for i in range(-3, 4):
                    kutu('tas', ((i * 2 + (j % 2)) * H / 1.0, (j + 0.5) * H, -0.5), (2 * H - 0.24, H - 0.24, 1.0), m, C.KOK, pah=0.26)
            cekim(f'dis_{b}', 256, 256, 128, 128, 1.5, 90)
            return
        elif b == 4:                                       # sakin, düz dokuma halı
            zig = np.abs(((CX + 0.5 * np.floor(CY * 2) % 1) * 2) % 1 - 0.5)
            ip = np.sin(PI2 * YY * 64) * np.where(np.floor(XX * 64) % 2 == 0, 1, -1)
            r = dolu('#a9cbc5') * (1 + 0.03 * ip[..., None] + 0.03 * gurultu(61, 0.2, 1, 2, 60, 0.5)[..., None])
            r = karis(r, rgb('#c3deD8'.lower()), 0.35 * (np.abs((CY + 2 * zig * 0.5) % 2 - 1) < 0.14))
            m = resim_malzeme('hali', r, 0.5 * ip, 0.08, 1.0)
        else:                                              # çizgili pazar tentesi
            s = 0.5 + 0.5 * np.clip(np.sin(PI2 * CX / 2) * 16, -1, 1)
            r = karis(dolu('#fdf6ea'), rgb('#a9cfe6'), s)
            ip = np.sin(PI2 * XX * 128) * np.sin(PI2 * YY * 128)
            r *= 1 + 0.012 * ip[..., None] + 0.02 * gurultu(71, 1, 1, 2, 8)[..., None]
            m = resim_malzeme('tente', r, 0.8 * gurultu(72, 1, 0.5, 2, 7), 0.22)
        duz_zemin(m)
        cekim(f'dis_{b}', 256, 256, 128, 128, 1.5, 90)
    return f'dis_{b}', zemin_isik(f)


# ---------------------------------------------------------------- kenar şeritleri (tepeden; içe bakan yüz aşağıda, oyunda döndürülür)
KB = 3.4                                      # şerit kalınlığı (birim)


def yere(z=0.0):
    return bos('yere', C.KOK, (0, 0, z), (-90, 0, 0))   # levha'nın (x, z) çizimi yere yatar


def daire(r, x=0, y=0, n=32, a0=0, a1=360):
    return [(x + r * COS(math.radians(a0 + (a1 - a0) * i / n)), y + r * S(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + (a1 - a0 != 360))]


KM = dict(
    bant=lambda: malzeme('bant', '#f0786b', 0.75, r2='#ff9a8c', aralik=(-0.4, 0.4)), dantel=lambda: malzeme('dantel', '#ffffff', 0.8, sss=0.2), dikis=lambda: malzeme('dikis', '#fff3ea', 0.6, isima=0.15),
    halat=lambda: malzeme('halat', '#c99550', 0.85, r2='#f0c987', aralik=(-0.4, 1.4)), cobalt=lambda: malzeme('kobalt', '#3a6fc0', 0.7), porselen=lambda: malzeme('porselen', '#f6fbff', 0.6),
    kiremit=lambda: malzeme('kiremit', '#b5523b', 0.95), krem=lambda: malzeme('krem', '#fff0d4', 0.9), hardal=lambda: malzeme('hardal', '#e2a03a', 0.9), turkuaz=lambda: malzeme('turkuaz', '#2b9a92', 0.7),
    ceviz=lambda: malzeme('ceviz', '#8f5630', 0.7, r2='#b97a46', aralik=(-0.5, 0.9), gurultu=0.12, gurultu_olcek=1.4), civi=lambda: malzeme('civi', '#ffd98a', 0.3, kaplama=0.6))


def kenar(b):
    def f():
        x0, x1 = -14, 14
        if b == 1:
            for i in range(-6, 7):                          # dantel dişleri
                levha('dis', daire(1.05, i * H / 3, KB / 2 - 1.35, 32), 0.22, KM['dantel'](), yere(-0.1), pah=0.08)
                levha('delik', daire(0.34, i * H / 3, KB / 2 - 0.95, 20), 0.24, KM['bant'](), yere(-0.08), pah=0.02)
            kutu('bant', (0, -0.62, 0.05), (28, 2.15, 0.5), KM['bant'](), pah=0.20)
            for i in range(-12, 13):
                for y in (0.12, -1.36):
                    kutu('dikis', (i * H / 6, y, 0.33), (0.62, 0.17, 0.12), KM['dikis'](), pah=0.05)
        elif b == 2:
            for i in range(3):
                P = [(x0 + (x1 - x0) * k / 120, 0.72 * COS(PI2 * ((x0 + (x1 - x0) * k / 120) / H * 1.0 + i / 3)), 0.6 + 0.72 * S(PI2 * ((x0 + (x1 - x0) * k / 120) / H + i / 3))) for k in range(121)]
                boru('halat', P, [0.82] * 121, KM['halat'](), C.KOK, n=360, seg=18, kabart=lambda t, a: 1 + 0.05 * COS(7 * a + 60 * t))
        elif b == 3:
            kutu('dip', (0, 0, -0.2), (28, KB - 0.2, 0.5), malzeme('derz', '#c3d1df', 0.95), pah=0.1)
            for i in range(-5, 5):
                x = (i + 0.5) * H / 2
                kutu('k', (x, 0, 0.1), (H / 2 - 0.12, KB - 0.32, 0.5), KM['cobalt'](), pah=0.12)
                levha('b', [(x - 0.85, 0), (x, 0.95), (x + 0.85, 0), (x, -0.95)], 0.2, KM['porselen'](), yere(0.36), pah=0.06)
                kure('n', (x, 0, 0.46), (0.28, 0.28, 0.10), KM['cobalt'](), C.KOK, seg=20, hal=10)
        elif b == 4:
            for i in range(-19, 20):                        # püsküller
                x = (i + 0.5) * H / 9
                boru('puskul', [(x, 0.3, 0.05), (x + 0.05 * S(i * 2.3), 1.0, 0.1), (x + 0.12 * S(i * 1.7), 1.62, 0.02)], (0.17, 0.22, 0.10), KM['krem'](), C.KOK, n=10, seg=8)
            kutu('bant', (0, -0.65, 0.05), (28, 2.1, 0.45), KM['kiremit'](), pah=0.14)
            Z = [(x0 + k * H / 8, -0.65 + (0.52 if k % 2 else -0.52)) for k in range(36)]
            boru('zikzak', [(x, y, 0.28) for x, y in Z], [0.15] * 36, KM['krem'](), C.KOK, n=280, seg=8)
            for k in range(-9, 9):
                kure('nokta', ((k + 0.5) * H / 4, -0.65 + 0.42, 0.28), (0.17, 0.17, 0.08), KM['hardal'](), C.KOK, seg=12, hal=8)
        else:
            kutu('kiris', (0, 0, 0.2), (28, KB - 0.5, 1.4), KM['ceviz'](), pah=0.45)
            boru('oluk', [(x0, 0.0, 0.93), (0, 0.02, 0.93), (x1, 0, 0.93)], [0.10] * 3, malzeme('oluk', '#7a4726', 0.9), C.KOK, n=30, seg=8)
            for i in range(-2, 3):
                kure('civi', (i * H, 0, 0.92), (0.34, 0.34, 0.16), KM['civi'](), C.KOK, seg=20, hal=12)
        cekim(f'kenar_{b}', 128, 34, 64, 17, 3, 90)
    return f'kenar_{b}', tepe(f)


def kose(b):
    """Sol üst köşe (dışı sola ve yukarı bakar)."""
    def f():
        if b == 1:
            for a in (90, 135, 180):
                levha('dis', daire(1.05, 0.45 + 1.0 * COS(math.radians(a)) * 1.0, -0.45 + 1.0 * S(math.radians(a)), 32), 0.22, KM['dantel'](), yere(-0.1), pah=0.08)
            levha('bant', yuvarlak(-1.05, 1.75, -1.75, 1.05, 0.7), 0.5, KM['bant'](), yere(0.05), pah=0.18)
            KM['kalp'] = KM['dikis']
            for a in range(0, 360, 60):
                kure('cicek', (0.35 + 0.48 * COS(math.radians(a)), -0.35 + 0.48 * S(math.radians(a)), 0.34), (0.30, 0.30, 0.12), KM['dikis'](), C.KOK, seg=16, hal=10)
            kure('goz', (0.35, -0.35, 0.40), (0.26, 0.26, 0.14), malzeme('sari', '#ffc93c', 0.4), C.KOK, seg=16, hal=10)
        elif b == 2:                                        # halat yumağı
            P = [((0.30 + 0.165 * k / 6) * COS(PI2 * k / 20), (0.30 + 0.165 * k / 6) * S(PI2 * k / 20), 0.9 - 0.004 * k) for k in range(42)]
            boru('yumak', P, [0.46] * 42, KM['halat'](), C.KOK, n=200, seg=16, kabart=lambda t, a: 1 + 0.10 * COS(3 * a + 150 * t))
        elif b == 3:
            kutu('dip', (0, 0, -0.2), (KB - 0.1, KB - 0.1, 0.5), malzeme('derz', '#c3d1df', 0.95), pah=0.1)
            kutu('k', (0, 0, 0.12), (KB - 0.3, KB - 0.3, 0.55), KM['porselen'](), pah=0.14)
            P = [((1.32 if k % 2 == 0 else 0.82) * COS(PI2 * k / 16), (1.32 if k % 2 == 0 else 0.82) * S(PI2 * k / 16)) for k in range(16)]
            levha('yildiz', P, 0.2, KM['cobalt'](), yere(0.40), pah=0.06)
            kure('n', (0, 0, 0.5), (0.42, 0.42, 0.12), KM['porselen'](), C.KOK, seg=20, hal=10)
        elif b == 4:
            for a in range(95, 180, 14):
                c, s = COS(math.radians(a)), S(math.radians(a))
                boru('puskul', [(0.3 + 0.8 * c, -0.3 + 0.8 * s, 0.05), (0.3 + 1.9 * c, -0.3 + 1.9 * s, 0.05)], (0.20, 0.10), KM['krem'](), C.KOK, n=8, seg=8)
            levha('bant', yuvarlak(-0.40, 1.70, -1.70, 0.40, 0.35), 0.45, KM['kiremit'](), yere(0.05), pah=0.14)
            levha('bak', [(-0.12, -0.65), (0.65, 0.12), (1.42, -0.65), (0.65, -1.42)], 0.2, KM['krem'](), yere(0.26), pah=0.06)
            kure('n', (0.65, -0.65, 0.40), (0.30, 0.30, 0.10), KM['hardal'](), C.KOK, seg=16, hal=10)
        else:
            kutu('blok', (0, 0, 0.35), (KB - 0.1, KB - 0.1, 1.7), malzeme('ceviz2', '#a0643a', 0.7, r2='#c98a52', aralik=(-0.5, 1.0), gurultu=0.10, gurultu_olcek=1.4), pah=0.55)
            kure('civi', (0, 0, 1.18), (0.62, 0.62, 0.28), KM['civi'](), C.KOK, seg=28, hal=16)
        cekim(f'kose_{b}', 40, 40, 20, 20, 3, 90)
    return f'kose_{b}', tepe(f)


# ---------------------------------------------------------------- meyveler: hepsinin etiketi (0, 0)'da, düz ve açık
KE = Vector((0, -COS(math.radians(EC)), S(math.radians(EC))))
AC = 20                                       # meyveye göre bakış: eksen bize doğru yatırılır ki şekli tanınsın


def etiket(r, w=3.45, h=2.2):
    for q, m, dz in ((1.0, malzeme('etiketk', '#e9c98d', 0.8), 0.0), (0.90, malzeme('etiket', '#fff6e4', 0.8, isima=0.30), 0.13)):
        P = []
        n = 48
        for i in range(n):
            a = PI2 * i / n
            c, s = COS(a), S(a)
            u = 2 / 3.0                                        # köşeleri dolgun elips
            P.append(((w - (1 - q) * 3.2) * abs(c) ** u * (1 if c > 0 else -1), (h - (1 - q) * 3.2) * abs(s) ** u * (1 if s > 0 else -1)))
        d = bos('etiket', C.KOK, KE * (r + dz), (EC - 0, 0, 0))
        d.rotation_euler = (math.radians(-EC), 0, 0)
        levha('et', P, 0.3, m, d, pah=0.10)


def sapcik(d, x, z, yap=True, boy=1.0):
    boru('sap', [(x, 0, z), (x + 0.10, 0, z + 0.8 * boy), (x + 0.35, 0, z + 1.45 * boy)], (0.20, 0.17, 0.22), malzeme('sap', '#7a4b2a', 0.8), d, n=12, seg=10)
    if yap:
        yaprak_(d, (x + 0.15, -0.1, z + 0.75 * boy), 1.75, (0, -24, 0))


def yaprak_(d, yer, boy, rot, r1='#3f9a3c', r2='#7ed05a'):
    # iki ucu sivri yaprak: genişlik profili kürenin kendi enine bölünür
    en = lambda u: S(math.pi * max(0.0, min(1.0, u)) ** 0.80) ** 0.92
    sek = lambda x, y, z: ((x + 1) * 0.5, y * en((x + 1) / 2) / max(0.06, math.sqrt(max(0.0, 1 - x * x))), z * (0.5 + 0.5 * (1 - x * x)) + 0.55 * abs(y) + 0.30 * (x + 1) * (1 - x))
    k = kure('yaprak', yer, (boy * 1.12, boy * 0.40, boy * 0.16), malzeme('yaprak' + r1, r1, 0.5, r2=r2, eksen='x', aralik=(0, boy), kaplama=0.2), d, rot=(48 + rot[0], rot[1], rot[2]), sekil=sek, seg=36, hal=20)
    return k


def meyve(ad, f, r, w=3.45, h=2.2):
    def g():
        d = bos('meyve', C.KOK, (0, 0, 0), (-(EC - AC), 0, 0))
        f(d)
        etiket(r, w, h)
        cekim('m_' + ad, 100, 108, 50, 62, 3, EC)
    return 'm_' + ad, pozla(g, -0.22)


def kucuk(ad, f, *_):
    """Etiketsiz küçük meyve: sepete uçan, göstergede duran."""
    def g():
        f(bos('meyve', C.KOK, (0, 0, 0), (-(EC - AC), 0, 0)))
        cekim('k_' + ad, 100, 108, 50, 62, 1.5, EC)
    return 'k_' + ad, pozla(g, -0.22)


def elma(d):
    M_ = malzeme('elma', '#d3202a', 0.28, kaplama=0.7, r2='#ff5a45', aralik=(-3, 3.6), sss=0.05)
    def bicim(x, y, z):
        q = math.hypot(x, y)
        k = 1 - 0.10 * max(0, -z) ** 1.5
        return (x * k * 1.06, y * k, z * 0.94 - 0.34 * math.exp(-(q / 0.33) ** 2) * (1 if z > 0 else -0.3))
    kure('elma', (0, 0, 0.35), 3.95, M_, d, sekil=bicim, seg=90, hal=60)
    sapcik(d, 0, 3.0)


def armut(d):
    M_ = malzeme('armut', '#a9c22d', 0.38, kaplama=0.45, r2='#ecdf57', aralik=(-3.5, 4.0), sss=0.05)
    P = [(0, 0, -0.55, 3.75, 3.6, 3.5), (0, 0, 1.6, 2.75, 2.7, 2.6), (0.05, 0, 3.35, 1.95, 1.9, 1.75)]
    kaynastir('armut', P, M_, d, aralik=0.14, yumusat=14, seg=40, hal=26)
    sapcik(d, 0.05, 4.75, boy=0.8)


def portakal(d):
    M_ = malzeme('portakal', '#f07a10', 0.45, kaplama=0.35, r2='#ffb03a', aralik=(-3, 3.8), sss=0.05, gurultu=0.05, gurultu_olcek=5)
    kure('p', (0, 0, 0.3), 4.0, M_, d, sekil=lambda x, y, z: (x * 1.03, y, z * 0.97), seg=80, hal=50)
    for a in range(0, 360, 72):
        c, s = COS(math.radians(a + 20)), S(math.radians(a + 20))
        kure('cad', (0.55 * c, 0.55 * s, 4.12), (0.52, 0.34, 0.14), malzeme('cad', '#4c9a3a', 0.6), d, rot=(0, 0, a + 20), seg=16, hal=10)
    yaprak_(d, (0.1, -0.1, 4.15), 2.0, (0, -20, 0))


def limon(d):
    M_ = malzeme('limon', '#f2bf14', 0.4, kaplama=0.45, r2='#ffec62', aralik=(-3, 3.4), sss=0.05, gurultu=0.04, gurultu_olcek=5)
    kaynastir('l', [(0, 0, 0.3, 4.1, 3.5, 3.45), (-3.7, 0, 0.0, 1.0, 0.95, 0.9), (3.7, 0, 0.6, 1.0, 0.95, 0.9)], M_, d, aralik=0.14, yumusat=16, seg=44, hal=28)
    yaprak_(d, (3.6, -0.3, 1.2), 2.1, (0, -52, 0))


def cilek(d):
    M_ = malzeme('cilek', '#d81840', 0.3, kaplama=0.6, r2='#ff4d63', aralik=(-4, 3.4), sss=0.06)
    bicim = lambda x, y, z: (x * (1 - 0.34 * max(0, -z) ** 1.3 + 0.02 * z), y * (1 - 0.34 * max(0, -z) ** 1.3), z * (1.16 if z < 0 else 0.86))
    kure('c', (0, 0, 0.55), 3.85, M_, d, sekil=bicim, seg=90, hal=60)
    C_ = malzeme('cekirdek', '#ffd76a', 0.5)
    for i in range(7):
        for j in range(-4, 5):
            z = -0.85 + 0.27 * i
            a = math.radians(-90 + 26 * j + (13 if i % 2 else 0))
            q = math.sqrt(max(0, 1 - z * z))
            x, y, zz = bicim(q * COS(a), q * S(a), z)
            kure('ck', (x * 3.88, y * 3.88, zz * 3.88 + 0.55), (0.13, 0.13, 0.20), C_, d, seg=10, hal=8)
    for a in range(0, 360, 45):
        yaprak_(d, (0, 0, 3.72), 2.35, (-48, 14, a), '#2f8f3a', '#74cf56')
    boru('sap', [(0, 0, 3.7), (0.1, 0, 4.5), (0.4, 0, 5.1)], (0.22, 0.18, 0.2), malzeme('csap', '#4c9a3a', 0.7), d, n=10, seg=10)


def karpuz(d):
    n, hal = 120, 60
    v, f, t = [], [], []
    for i in range(hal + 1):
        q = math.pi * i / hal
        for j in range(n):
            a = PI2 * j / n
            v.append((4.15 * S(q) * COS(a), 4.0 * S(q) * S(a), 0.3 + 3.85 * COS(q)))
            t.append(0.5 + 0.5 * S(9 * a + 0.7 * S(9 * q) + 0.35 * S(17 * q + 3 * a)) * min(1, 3 * S(q)))
    for i in range(hal):
        for j in range(n):
            f.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
    nesne('karpuz', v, f, malzeme('karpuz', '#1f7a3a', 0.32, kaplama=0.6, r2='#9ada5e', nitelik='t', aralik=(0.36, 0.62)), d, nitelik={'t': t})
    boru('sap', [(0, 0, 4.0), (0.1, 0, 4.7), (0.55, 0, 5.1), (0.95, 0, 4.9)], (0.30, 0.22, 0.17, 0.12), malzeme('ksap', '#5d9a3a', 0.7), d, n=16, seg=10)


def uzum(d):
    M_ = malzeme('uzum', '#9c1f63', 0.22, kaplama=0.8, r2='#e0508f', aralik=(-1.4, 1.4), sss=0.10)
    r = 1.5
    for z, n, y in ((2.6, 4, 0), (0.9, 4, -0.55), (-0.9, 3, -0.55), (-2.4, 2, -0.35), (1.7, 3, -1.2), (0.0, 3, -1.5), (-1.7, 2, -1.2)):
        for i in range(n):
            kure('u', ((i - (n - 1) / 2) * 2.05 + 0.1 * S(i * 3 + z), y + 0.2 * COS(i * 5 + z), z + 0.4), r * (0.94 + 0.08 * S(i * 7 + z * 3)), M_, d, seg=40, hal=26)
    boru('sap', [(0, 0, 3.4), (0.1, 0, 4.4), (0.6, 0, 5.0)], (0.26, 0.22, 0.26), malzeme('sap', '#7a4b2a', 0.8), d, n=10, seg=10)
    yaprak_(d, (0.1, -0.2, 4.0), 2.3, (0, -14, 0))
    yaprak_(d, (0.0, -0.2, 4.0), 2.0, (0, 200, 0))


def seftali(d):
    M_ = malzeme('seftali', '#ff6d5e', 0.62, r2='#ffb98c', aralik=(-2.8, 3.6), sss=0.12)
    def bicim(x, y, z):
        a = math.atan2(x, -y)
        oy = 0.055 * math.exp(-(a / 0.20) ** 2) * (1 - 0.6 * max(0, -z))
        q = math.hypot(x, y)
        return (x * (1.04 - oy), y * (1 - oy), z * 0.96 - 0.20 * math.exp(-(q / 0.28) ** 2) * (z > 0))
    kure('s', (0, 0, 0.35), 3.95, M_, d, sekil=bicim, seg=110, hal=70)
    for s in (-1, 1):
        kure('al', (s * 2.45, -1.75, 1.75), (1.35, 1.25, 1.45), malzeme('pembe', '#f7566b', 0.65, sss=0.1), d, seg=40, hal=26)
    sapcik(d, 0, 3.4, False, 0.7)
    yaprak_(d, (0.1, -0.1, 3.75), 2.2, (0, -16, 0), '#4f9a3a', '#93d65f')
    yaprak_(d, (0.0, -0.1, 3.75), 1.7, (0, 205, 0), '#4f9a3a', '#93d65f')


MEYVE = [('elma', elma, 4.3), ('armut', armut, 4.1), ('portakal', portakal, 4.3), ('limon', limon, 3.9), ('cilek', cilek, 4.2), ('karpuz', karpuz, 4.35), ('uzum', uzum, 3.5), ('seftali', seftali, 4.4)]

# ---------------------------------------------------------------- engeller (~58°, tabanı bir hücre)
def cek_engel(ad, gen=84, yuk=92, ay=54):
    cekim(ad, gen, yuk, gen / 2, ay, 3, EC)


def bayrak(x, y, z, r, boy=1.9):
    boru('direk', [(x, y, z), (x, y, z + boy)], (0.10, 0.10), malzeme('direk', '#fff3d6', 0.6), C.KOK, n=5, seg=10)
    d = bos('b', C.KOK, (x, y, z + boy - 0.75))
    levha('bez', [(0.05, 0), (1.35, 0.32), (0.05, 0.75)], 0.14, malzeme('bez' + r, r, 0.6), d, pah=0.05)


def kule(x, y, r, h, M, dis=6):
    torna('kule', [(0.01, 0), (r * 1.10, 0), (r * 1.04, h * 0.3), (r, h - 0.55), (r * 1.10, h - 0.50), (r * 1.12, h - 0.08), (r * 1.04, h), (r * 0.72, h), (r * 0.70, h - 0.28), (0.01, h - 0.28)], M, yer=(x, y, 0), n=48)
    for k in range(dis):
        a = PI2 * (k + 0.5) / dis
        kutu('mazgal', (x + r * 0.90 * COS(a), y + r * 0.90 * S(a), h + 0.10), (0.46, 0.46, 0.50), KUMA(), pah=0.12, rot=(0, 0, math.degrees(a)))


KUM = lambda: malzeme('kumk', '#cf9440', 1.0, r2='#f4cc7c', aralik=(0, 3.2), gurultu=0.07, gurultu_olcek=5)
KUMA = lambda: malzeme('kuma', '#efc572', 1.0)
KUMK = lambda: malzeme('kumkoyu', '#8f5f28', 1.0)


def kale(i):
    def f():
        M_ = KUM()
        if i == 0:
            kutu('taban', (0, 0, 0.75), (5.0, 5.0, 1.7), M_, pah=0.35)
            for x in (-2.1, 2.1):
                for y in (-2.1, 2.1):
                    kule(x, y, 0.95, 2.35, M_, 5)
            kule(0, 0.1, 1.40, 3.3, M_, 7)
            levha('kapi', [(-0.55, 0.0), (0.55, 0.0)] + daire(0.55, 0, 0.75, 12, 0, 180), 0.2, KUMK(), C.KOK, y=-2.52, pah=0.03)
            bayrak(0, 0.1, 3.1, '#ff5d5d')
        else:
            kule(0, 0, 2.55, 1.75, M_, 10)
            kule(0, 0.25, 1.62, 3.55, M_, 7)
            for x in (-0.55, 0.55):
                kure('pencere', (x, -1.42, 2.55), (0.24, 0.16, 0.34), KUMK(), C.KOK, seg=16, hal=10)
            levha('kapi', [(-0.70, 0.0), (0.70, 0.0)] + daire(0.70, 0, 0.55, 12, 0, 180), 0.3, KUMK(), C.KOK, y=-2.72, pah=0.03)
            for a, r in ((-130, '#ff9aa8'), (-50, '#ffffff'), (-20, '#7fd4d6'), (-160, '#fff0b8')):
                kure('kabuk', (2.68 * COS(math.radians(a)), 2.68 * S(math.radians(a)), 0.95), (0.36, 0.36, 0.36), malzeme('kab' + r, r, 0.4), C.KOK, seg=16, hal=10)
            bayrak(0, 0.25, 3.35, '#1fa7b5')
        cek_engel(f'kale_{i}', 84, 100, 62)
    return f'kale_{i}', pozla(f, -0.2)


def papatya(x, y, z, r, renk_, orta, egik=0):
    d = bos('c', C.KOK, (x, y, z), (22 + egik * 0.2, egik, 0))
    for k in range(7):
        a = PI2 * k / 7
        kure('tac', (r * 0.62 * COS(a), r * 0.62 * S(a), 0), (r * 0.46, r * 0.30, r * 0.13), malzeme('tac' + renk_, renk_, 0.55, sss=0.15), d, rot=(0, 0, math.degrees(a)), seg=18, hal=10)
    kure('orta', (0, 0, r * 0.10), (r * 0.32, r * 0.32, r * 0.22), malzeme('orta' + orta, orta, 0.6), d, seg=16, hal=10)


def saksi(i):
    def f():
        r1, r2, c1, c2 = (('#c9542f', '#f08a55', '#ff7fae', '#ffd34d'), ('#e09a1a', '#ffcf55', '#ffffff', '#ffb52e'))[i]
        SM = malzeme(f'saksi{i}', r1, 0.55, r2=r2, aralik=(0, 2.6), kaplama=0.2 + 0.4 * i)
        torna('saksi', [(0.01, 0), (1.75, 0), (1.95, 0.15), (2.45, 1.75), (2.45, 1.80), (2.80, 1.85), (2.85, 2.45), (2.70, 2.55), (2.35, 2.52), (2.30, 2.2), (0.01, 2.2)], SM, n=56)
        torna('serit', [(2.18, 0.75), (2.30, 0.85), (2.38, 1.20), (2.36, 1.30), (2.2, 1.3)], malzeme(f'serit{i}', '#fff0d8' if i == 0 else '#3f73bd', 0.6), n=56)
        rnd = random.Random(5 + i)
        kaynastir('cali', [(rnd.uniform(-1.6, 1.6), rnd.uniform(-1.4, 1.5), 2.9 + rnd.uniform(-0.2, 0.7), rnd.uniform(0.8, 1.15)) for _ in range(9)], malzeme('cali', '#2f8f4a', 0.8, r2='#7ccf5c', aralik=(2.4, 4.4)), aralik=0.10, yumusat=3)
        for k in range(9):
            a = PI2 * k / 9
            q = kure('yap', (2.0 * COS(a), 1.9 * S(a), 2.95), (0.95, 0.42, 0.13), malzeme('cali2', '#4aa84e', 0.7, r2='#9ade6a', aralik=(-0.1, 0.12)), C.KOK, rot=(0, 14, math.degrees(a)), seg=20, hal=10)
            q.name = 'yap'
        for x, y, z, r in ((-1.25, -0.9, 3.95, 0.98), (1.15, -1.0, 3.9, 0.95), (0.0, 0.25, 4.35, 1.05), (-1.65, 0.95, 3.8, 0.82), (1.6, 0.85, 3.85, 0.85), (0.0, -1.95, 3.35, 0.80)):
            papatya(x, y, z, r, c1, c2, 10 * x)
        cek_engel(f'saksi_{i}', 84, 98, 62)
    return f'saksi_{i}', pozla(f, -0.2)


def yastik(i):
    def f():
        if i == 0:                                         # kare minder: köşede püskül
            M_ = malzeme('yastik0', '#137a78', 0.85, r2='#3fc0b2', aralik=(0, 2.4))
            bicim = lambda x, y, z: (2.95 * (abs(x) ** 0.42 * (1 if x > 0 else -1)) * (1 - 0.10 * (1 - abs(y))), 2.95 * (abs(y) ** 0.42 * (1 if y > 0 else -1)) * (1 - 0.10 * (1 - abs(x))), 1.25 * z * (1 - 0.35 * math.exp(-((x * x + y * y) / 0.02))) + 1.05)
            kure('minder', (0, 0, 0), 1, M_, C.KOK, sekil=bicim, seg=120, hal=70)
            for x in (-1, 1):
                for y in (-1, 1):
                    boru('puskul', [(2.45 * x, 2.35 * y, 1.05), (2.85 * x, 2.75 * y, 0.95), (3.20 * x, 3.05 * y, 0.65)], (0.20, 0.34, 0.20), malzeme('pusk', '#ffc648', 0.8), C.KOK, n=12, seg=12)
            kure('dugme', (0, 0, 2.0), (0.42, 0.42, 0.24), malzeme('pusk', '#ffc648', 0.8), C.KOK, seg=24, hal=14)
            for a in range(0, 360, 90):
                b = PI2 * a / 360
                P = [(1.55 * COS(b) + 0.62 * COS(c) * COS(b) - 0.42 * S(c) * S(b), 1.55 * S(b) + 0.62 * COS(c) * S(b) + 0.42 * S(c) * COS(b), 2.16 - 0.03 * abs(COS(c))) for c in [PI2 * k / 12 for k in range(13)]]
                boru('desen', P, [0.10] * 13, malzeme('desenk', '#fff0d4', 0.8), C.KOK, n=40, seg=8)
        else:                                              # yuvarlak puf: dilimli
            M_ = malzeme('yastik1', '#a82740', 0.85, r2='#ee5a6c', aralik=(0, 2.5))
            kure('puf', (0, 0, 1.2), (2.95, 2.95, 1.35), M_, C.KOK, sekil=lambda x, y, z: (x * (1 - 0.07 * abs(COS(6 * math.atan2(y, x))) ** 6), y * (1 - 0.07 * abs(COS(6 * math.atan2(y, x))) ** 6), z * (1 - 0.10 * abs(COS(6 * math.atan2(y, x))) ** 6)), seg=144, hal=60)
            boru('fitil', [(2.90 * COS(PI2 * k / 36), 2.90 * S(PI2 * k / 36), 1.2) for k in range(37)], [0.16] * 37, malzeme('pusk', '#ffc648', 0.8), C.KOK, n=108, seg=10)
            kure('dugme', (0, 0, 2.45), (0.62, 0.62, 0.30), malzeme('pusk', '#ffc648', 0.8), C.KOK, seg=24, hal=14)
        cek_engel(f'yastik_{i}', 84, 84, 50)
    return f'yastik_{i}', pozla(f, -0.2)


def kasa(i):
    def f():
        A1, A2 = malzeme('kasa1', '#8a5229', 0.75, gurultu=0.12, gurultu_olcek=1.6), malzeme('kasa2', '#b87a42', 0.7, gurultu=0.12, gurultu_olcek=1.6)
        G, D_ = 5.5, 4.9
        kutu('ic', (0, 0, 0.9), (G - 0.5, D_ - 0.5, 1.7), malzeme('kasaic', '#5a3418', 0.95), pah=0.1)
        for z, m in ((0.55, A2), (1.55, A2)):
            for y in (-1, 1):
                kutu('t', (0, y * (D_ / 2 - 0.12), z), (G, 0.26, 0.82), m, pah=0.08)
            for x in (-1, 1):
                kutu('t', (x * (G / 2 - 0.12), 0, z), (0.26, D_ - 0.3, 0.82), m, pah=0.08)
        for x in (-1, 1):
            for y in (-1, 1):
                kutu('dik', (x * (G / 2 - 0.22), y * (D_ / 2 - 0.12), 1.15), (0.62, 0.62, 2.35), A1, pah=0.12)
                if y < 0:
                    for z in (0.55, 1.55):
                        kure('civi', (x * (G / 2 - 0.22), -D_ / 2 - 0.20, z), (0.12, 0.07, 0.12), KM['civi'](), C.KOK, seg=12, hal=8)
        rnd = random.Random(9 + i)
        if i == 0:                                         # brokoli
            for x, y in ((-1.45, 0.95), (1.40, 1.0), (0.0, -0.05), (-1.5, -1.15), (1.5, -1.1)):
                T_ = [(x + 0.72 * COS(PI2 * k / 6 + x), y + 0.72 * S(PI2 * k / 6 + x), 2.25, 0.52) for k in range(6)] + [(x + 0.36 * COS(PI2 * k / 4 + y), y + 0.36 * S(PI2 * k / 4 + y), 2.65, 0.50) for k in range(4)] + [(x, y, 2.1, 0.8)]
                kaynastir('brokoli', T_, malzeme('brokoli', '#1f7a35', 0.85, r2='#7fd05a', aralik=(1.9, 3.1)), aralik=0.09, yumusat=1)
                boru('bsap', [(x + 0.1, y - 0.75, 1.55), (x, y - 0.2, 1.9)], (0.42, 0.36), malzeme('bsap', '#c4e08a', 0.7), C.KOK, n=8, seg=14)
        else:                                              # havuç
            for k in range(7):
                x, y = -2.0 + 0.66 * k, -0.35 + 0.15 * S(k * 2.1)
                z = 2.15 + 0.35 * (k % 2)
                boru('h', [(x, y + 1.0, z), (x + 0.05, y - 0.4, z + 0.05), (x + 0.1, y - 1.75, z - 0.05)], (0.58, 0.46, 0.14), malzeme('havuc', '#ff8420', 0.5, kaplama=0.3), C.KOK, n=26, seg=18, kabart=lambda t, a: 1 + 0.03 * COS(40 * t))
                for q in (-0.3, 0.05, 0.35):
                    boru('hy', [(x, y + 1.35, z), (x + q * 0.8, y + 2.0, z + 0.35), (x + q * 1.7, y + 2.35, z + 0.30)], (0.12, 0.17, 0.05), malzeme('havucy', '#4fb04a', 0.6), C.KOK, n=10, seg=8)
        cek_engel(f'kasa_{i}', 84, 92, 58)
    return f'kasa_{i}', pozla(f, -0.2)


# ---------------------------------------------------------------- çit
def cit(tur):
    def f():
        W1, W2 = malzeme('cit1', '#fffaf0', 0.6), malzeme('cit2', '#b98a58', 0.7)
        def kazik(x, y, h=2.2, g=1.02):
            d = bos('k', C.KOK, (x, y, 0))
            levha('kazik', [(-g / 2, 0), (g / 2, 0), (g / 2, h - 0.45), (0, h), (-g / 2, h - 0.45)], 0.42, W1, d, pah=0.12)
        if tur == 'yatay':
            for z in (0.55, 1.15):
                kutu('ray', (0, 0.24, z), (30, 0.24, 0.36), W2, pah=0.08)
            for i in range(-8, 9):
                kazik((i + 0.5) * H / 4, 0)
            cekim('cit_yatay', 64, 34, 32, 24, 3, EC)
        elif tur == 'dikey':
            for z in (0.55, 1.15):
                kutu('ray', (0.0, 0, z), (0.26, 30, 0.36), W2, pah=0.08)
            for i in range(-8, 9):                             # yandan görünen kazıklar
                kutu('kazik', (0, (i + 0.5) * H / 4, 0.85), (0.46, 0.92, 1.75), W1, pah=0.14)
            cekim('cit_dikey', 26, 64, 13, 32, 3, EC)
        else:
            torna('direk', [(0.01, 0), (0.85, 0), (0.85, 2.1), (0.70, 2.25), (0.01, 2.25)], W1, n=40)
            kure('top', (0, 0, 2.65), 0.78, malzeme('cittop', '#ff7a66', 0.4, kaplama=0.5), C.KOK, seg=32, hal=20)
            cekim('cit_kose', 28, 44, 14, 32, 3, EC)
    return 'cit_' + tur, pozla(f, -0.15)


# ---------------------------------------------------------------- sepetler
ORGU = lambda: malzeme('orgu', '#b9762f', 0.75, r2='#edb765', aralik=(0, 3.6))
ORGU2 = lambda: malzeme('orgu2', '#9a5c22', 0.75, r2='#d2944a', aralik=(-0.4, 1.4))


def tunel(ad, r1, r2):
    """Yerde ağzı açık hasır sepet: Kıvrık birinden girer ötekinden çıkar. Tam tepeden, döndürülmez ama ışığı diktir."""
    def f():
        kure('delik', (0, 0, -0.3), (3.0, 3.0, 0.2), malzeme('delik', '#2c1a33', 1.0), C.KOK, seg=60, hal=10)
        torna('bez', [(2.35, 0.1), (2.45, 0.55), (2.85, 0.85), (3.15, 0.75)], malzeme('bez' + ad, r1, 0.85, r2=r2, aralik=(0.1, 0.9)), n=120, sekil=lambda x, y, z, a: (x * (1 + 0.035 * COS(18 * a)), y * (1 + 0.035 * COS(18 * a)), z + 0.10 * COS(18 * a)))
        for q, z, k in ((3.05, 0.95, 0), (3.50, 0.70, 0.5), (3.88, 0.25, 0)):
            boru('orgu', [(q * COS(PI2 * j / 48), q * S(PI2 * j / 48), z) for j in range(49)], [0.33] * 49, ORGU2(), C.KOK, n=240, seg=14, kabart=lambda t, a, k=k: 1 + 0.16 * COS(PI2 * (30 * t + k) + a))
        cekim('tunel_' + ad, 88, 88, 44, 44, 3, 90)
    return 'tunel_' + ad, tepe(f)


def piknik_sepeti(tur, X=5.6, Y=4.0, h=3.6):
    def f():
        ov = lambda x, y, z, a: (x * X, y * Y, z)
        # örgülü gövde
        prof = [(0.01, 0), (0.84, 0)] + [(0.84 + 0.16 * (k / 24) ** 0.7, h * k / 24) for k in range(1, 25)]
        torna('govde', prof, ORGU(), n=180, sekil=lambda x, y, z, a: (x * X * (1 + 0.022 * COS(30 * a) * COS(PI2 * z / 0.72)), y * Y * (1 + 0.022 * COS(30 * a) * COS(PI2 * z / 0.72)), z))
        torna('ic', [(0.97, h), (0.93, h * 0.55), (0.01, h * 0.45)], malzeme('sepetic', '#5b3517', 0.95), n=80, sekil=ov)
        if tur != 2:                                       # kenardan sarkan pötikare bez
            bz = malzeme('bezk', '#ffffff', 0.85)
            n = 96
            v, fc, rk = [], [], []
            for k in range(n):
                a = PI2 * k / n
                et = 0.30 + 0.26 * abs(COS(5 * a))
                for q, z in ((0.80, h - 0.75), (0.95, h + 0.02), (1.04, h + 0.12), (1.09, h - 0.10), (1.10 + 0.02 * COS(10 * a), h - 0.45 - 2.2 * et * 0.55)):
                    v.append((q * X * COS(a), q * Y * S(a), z))
            for k in range(n):
                for j in range(4):
                    a, b = k * 5 + j, ((k + 1) % n) * 5 + j
                    fc.append((a, b, b + 1, a + 1))
            o = nesne('bez', v, fc, bz)
            o.parent = C.KOK
            o.data.materials.append(malzeme('bezkirmizi', '#f0564e', 0.85))
            for p_ in o.data.polygons:
                p_.material_index = 1 if (p_.index // 4 // 4 + p_.index % 4 // 2) % 2 else 0
            m = o.modifiers.new('k', 'SOLIDIFY')
            m.thickness = 0.10
        else:
            for s_ in (-1, 1):                             # iki kanatlı kapak
                k = kure('kapak', (0, 0, h), (1, 1, 1), ORGU2(), C.KOK, seg=120, hal=60, sekil=lambda x, y, z, s_=s_: (s_ * (0.10 + abs(x) * (X * 1.05)), y * Y * 1.06, max(0, z) * 0.75 + 0.05 * COS(18 * y) * COS(26 * x)))
                k.name = 'kapak'
            kutu('sirt', (0, 0, h + 0.72), (0.7, Y * 2.05, 0.35), ORGU(), pah=0.15)
            for s_ in (-1, 1):
                boru('fiyonk', [(0, -Y * 0.55, h + 1.0), (s_ * 1.2, -Y * 0.55 - 0.4, h + 1.35), (s_ * 1.5, -Y * 0.55 + 0.3, h + 1.15), (0, -Y * 0.55, h + 1.0)], (0.16, 0.30, 0.30, 0.16), malzeme('kurdele', '#f0564e', 0.6), C.KOK, n=30, seg=12)
            kure('dugum', (0, -Y * 0.55, h + 1.05), 0.36, malzeme('kurdele', '#f0564e', 0.6), C.KOK, seg=20, hal=12)
        if tur != 2:
            boru('agiz', [(X * 0.99 * COS(PI2 * k / 48), Y * 0.99 * S(PI2 * k / 48), h - 0.05) for k in range(49)], [0.30] * 49, ORGU2(), C.KOK, n=220, seg=12, kabart=lambda t, a: 1 + 0.15 * COS(PI2 * 44 * t + a))
        if tur == 1:
            for (x, y, z, r, m, rr) in ((-3.2, 0.6, 3.9, 1.35, '#e8352e', '#ff6a4d'), (-1.1, 1.4, 4.2, 1.40, '#f59a1c', '#ffc04a'), (1.3, 1.3, 4.2, 1.45, '#a9c22d', '#ecdf57'), (3.4, 0.4, 3.9, 1.30, '#e8352e', '#ff6a4d'), (-1.9, -1.1, 4.2, 1.30, '#f2bf14', '#ffec62'), (0.4, -1.4, 4.35, 1.35, '#ff6d5e', '#ffb98c'), (2.4, -1.2, 4.2, 1.25, '#9c1f63', '#e0508f')):
                kure('mey', (x, y, z), r, malzeme('mey' + m, m, 0.3, kaplama=0.6, r2=rr, aralik=(-1.2, 1.4)), C.KOK, seg=40, hal=26)
                boru('ms', [(x, y, z + r * 0.9), (x + 0.1, y, z + r * 1.3)], (0.10, 0.10), malzeme('sap', '#7a4b2a', 0.8), C.KOK, n=5, seg=8)
        # kulp: arkaya yatık
        boru('kulp', [(-X * 0.98, 0, h - 0.1), (-X * 0.92, 1.7, h + 2.1), (-X * 0.45, 2.9, h + 3.5), (X * 0.45, 2.9, h + 3.5), (X * 0.92, 1.7, h + 2.1), (X * 0.98, 0, h - 0.1)], [0.34] * 6, ORGU2(), C.KOK, n=120, seg=14, kabart=lambda t, a: 1 + 0.16 * COS(PI2 * 26 * t + a)) if tur != 2 else None
        cekim(f'sepet_{tur}', 136, 128, 68, 88, 3, 50)
    return f'sepet_{tur}', pozla(f, -0.2)


# ---------------------------------------------------------------- uğur böceği (sağa bakar, tepeden; döndürülür)
def ugur(i):
    def f():
        KZ = malzeme('ugur', '#d92b2f', 0.3, kaplama=0.7, r2='#ff6a55', aralik=(-0.2, 1.7))
        for s in (-1, 1):
            for k, x in enumerate((0.75, -0.25, -1.15)):
                q = 0.28 * (1 if (k + i + (s > 0)) % 2 else -1)
                boru('bacak', [(x, s * 1.1, 0.2), (x + q * 0.6, s * 1.75, 0.35), (x + q, s * 2.15, 0.05)], (0.17, 0.16, 0.15), SIYAH(), C.KOK, n=10, seg=10)
        kure('govde', (-0.25, 0, 0.1), (1.95, 1.62, 1.55), KZ, C.KOK, seg=64, hal=40)
        boru('cizgi', [(1.45, 0, 0.9), (0.6, 0, 1.52), (-0.5, 0, 1.66), (-1.6, 0, 1.25), (-2.1, 0, 0.6)], (0.06, 0.09, 0.09, 0.08, 0.05), SIYAH(), C.KOK, n=24, seg=8)
        g_ = kure('gb', (-0.25, 0, 0.1), (1.96, 1.63, 1.56), KZ, C.KOK, seg=40, hal=24)
        for x, y, r in ((0.45, 0.72, 0.34), (-0.65, 0.85, 0.40), (-1.45, 0.50, 0.28), (0.45, -0.72, 0.34), (-0.65, -0.85, 0.40), (-1.45, -0.50, 0.28)):
            yapis('nokta', g_, x, y, (r, r, 0.07), SIYAH(), seg=20, hal=10)
        kure('bas', (1.72, 0, 0.35), (0.92, 1.12, 0.95), SIYAH(), C.KOK, seg=36, hal=24)
        for s in (-1, 1):
            kure('gozak', (1.98, s * 0.56, 0.92), 0.46, BEYAZ(), C.KOK, seg=28, hal=18)
            kure('goz', (2.16, s * 0.52, 1.20), (0.24, 0.24, 0.16), SIYAH(), C.KOK, seg=18, hal=12)
            boru('anten', [(2.3, s * 0.35, 0.6), (2.75, s * 0.62, 0.8), (2.95, s * 0.95, 0.85)], (0.07, 0.06, 0.06), SIYAH(), C.KOK, n=10, seg=8)
            kure('ucu', (2.98, s * 1.0, 0.86), 0.15, malzeme('sari', '#ffc93c', 0.4), C.KOK, seg=12, hal=8)
            kure('al', (1.75, s * 0.98, 0.55), (0.22, 0.14, 0.18), ALLIK(), C.KOK, seg=12, hal=8)
        cekim(f'ugur_{i}', 72, 52, 36, 26, 3, 90)
    return f'ugur_{i}', tepe(f)


# ---------------------------------------------------------------- sofra süsleri (yalnız alanın dışında)
PORS = lambda: malzeme('pors', '#ffffff', 0.25, kaplama=0.7)
METAL = lambda: malzeme('metal', '#c9d3dd', 0.25, metal=0.6, kaplama=0.4)


def tabak(r=5.2, r1='#7db8e8', yer=(0, 0, 0)):
    torna('tabak', [(0.01, 0.25), (r * 0.62, 0.25), (r * 0.70, 0.45), (r * 0.98, 0.95), (r, 0.90), (r * 0.98, 0.70), (r * 0.6, 0.0), (0.01, 0)], PORS(), yer=yer, n=80)
    boru('serit', [(yer[0] + r * 0.88 * COS(PI2 * k / 40), yer[1] + r * 0.88 * S(PI2 * k / 40), yer[2] + 0.80) for k in range(41)], [0.13] * 41, malzeme('ts' + r1, r1, 0.4), C.KOK, n=120, seg=8)


def s_tabak():
    tabak(5.4, '#ff8f80')
    KR = malzeme('kurab', '#d08a3e', 0.8, r2='#f2bd6e', aralik=(-0.3, 0.5))
    for x, y, z, r in ((-1.7, 0.9, 0.75, 1.7), (1.7, 1.0, 0.75, 1.65), (0.1, -1.5, 0.95, 1.75)):
        kure('k', (x, y, z), (r, r, 0.55), KR, C.KOK, seg=40, hal=20)
        rnd = random.Random(int(x * 10))
        for _ in range(6):
            a, q = rnd.uniform(0, 6.28), rnd.uniform(0.2, 0.75) * r
            kure('c', (x + q * COS(a), y + q * S(a), z + 0.55 * math.sqrt(1 - (q / r) ** 2)), 0.20, malzeme('cikolata', '#5a2f1c', 0.4, kaplama=0.5), C.KOK, seg=12, hal=8)
    cekim('s_tabak', 120, 100, 60, 52, 2.5, EC)


def s_bardak():
    torna('bardak', [(0.01, 0), (1.55, 0), (1.70, 0.2), (2.05, 4.6), (1.95, 4.75), (1.85, 4.6)], malzeme('limonata', '#ffd23c', 0.15, kaplama=0.9, r2='#fff2a0', aralik=(0, 4.6)), n=48)
    torna('ust', [(0.01, 4.35), (1.86, 4.35)], malzeme('limonust', '#fff0a0', 0.2, kaplama=0.8), n=40)
    d = bos('d', C.KOK, (-0.9, 0.2, 4.9), (62, 0, 20))
    for q, m in ((1.35, '#ffc81e'), (1.15, '#fff9d6'), (1.02, '#ffe05a')):
        levha('dil', daire(q, 0, 0, 36), 0.30 + (1.35 - q) * 0.25, malzeme('ld' + m, m, 0.4), d, pah=0.05)
    boru('pipet', [(0.5, 0.2, 3.0), (1.0, 0.5, 5.6), (1.5, 0.7, 7.6), (2.6, 0.6, 8.2)], [0.26] * 4, malzeme('pipet', '#ff6a58', 0.4), C.KOK, n=40, seg=12)
    for x, y in ((0.5, -0.8), (-0.3, -1.0)):
        kutu('buz', (x, y, 4.35), (0.9, 0.9, 0.7), malzeme('buz', '#f4fdff', 0.1, kaplama=0.9), pah=0.15, rot=(8, 12, 30 * x))
    cekim('s_bardak', 64, 96, 32, 70, 2.5, EC)


def s_catal():
    kutu('pecete', (0, 0, 0.08), (6.6, 9.6, 0.2), malzeme('pecete', '#fff7ec', 0.9), pah=0.08, rot=(0, 0, 0))
    for y in (-3.9, 3.9):
        kutu('serit', (0, y, 0.20), (6.6, 0.45, 0.06), malzeme('ps', '#ff8f80', 0.8), pah=0.02)
    boru('sap', [(-1.5, -3.9, 0.45), (-1.5, -1.0, 0.45), (-1.5, 1.0, 0.5)], (0.42, 0.26, 0.24), METAL(), C.KOK, n=30, seg=14, yassi=1)
    kutu('catb', (-1.5, 1.35, 0.5), (1.75, 0.85, 0.30), METAL(), pah=0.13)
    for k in range(4):
        boru('dis', [(-2.22 + 0.48 * k, 1.4, 0.5), (-2.22 + 0.48 * k, 2.6, 0.56), (-2.22 + 0.48 * k, 3.7, 0.5)], (0.17, 0.16, 0.11), METAL(), C.KOK, n=6, seg=10)
    boru('sap2', [(1.5, -3.9, 0.45), (1.5, -1.0, 0.45), (1.5, 1.4, 0.5)], (0.42, 0.26, 0.24), METAL(), C.KOK, n=30, seg=14)
    kure('kas', (1.5, 2.5, 0.5), (1.05, 1.45, 0.26), METAL(), C.KOK, seg=36, hal=18)
    kure('kasic', (1.5, 2.5, 0.68), (0.78, 1.12, 0.10), malzeme('metalk', '#a9b6c4', 0.3, metal=0.5), C.KOK, seg=36, hal=12)
    cekim('s_catal', 74, 92, 37, 46, 2.5, EC)


def s_yildiz():
    n, v = 80, []
    M_ = malzeme('dyildiz', '#f2703a', 0.8, r2='#ffb067', aralik=(0, 1.2))
    r = lambda a: 1.6 + 2.4 * (0.5 + 0.5 * COS(5 * a)) ** 1.5
    kure('dy', (0, 0, 0), 1, M_, C.KOK, sekil=lambda x, y, z: (x * r(math.atan2(y, x) - PI2 / 4) * 1.0, y * r(math.atan2(y, x) - PI2 / 4), max(0, z) * 1.25 * (1.15 - 0.5 * math.hypot(x, y))), seg=160, hal=60)
    for k in range(5):
        a = PI2 * k / 5 + PI2 / 4
        for q, b in ((0.8, 0.24), (1.7, 0.20), (2.6, 0.15)):
            kure('n', (q * COS(a), q * S(a), 1.28 - 0.22 * q), b, malzeme('dyn', '#fff0cf', 0.7), C.KOK, seg=12, hal=8)
    for s in (-1, 1):
        kure('goz', (s * 0.62, -0.55, 1.18), (0.22, 0.16, 0.30), SIYAH(), C.KOK, seg=16, hal=10)
        kure('al', (s * 1.05, -0.95, 0.98), (0.24, 0.14, 0.14), ALLIK(), C.KOK, seg=12, hal=8)
    boru('gul', [(-0.32, -0.98, 1.10), (0, -1.14, 1.04), (0.32, -0.98, 1.10)], (0.07, 0.09, 0.07), SIYAH(), C.KOK, n=10, seg=8)
    cekim('s_yildiz', 88, 84, 44, 44, 2.5, EC)


def s_kabuk():
    M_ = malzeme('kabuks', '#f58aa8', 0.45, kaplama=0.4, r2='#ffe3ea', aralik=(-0.2, 1.8))
    kure('k', (0, 0, 0), 1, M_, C.KOK, sekil=lambda x, y, z: (x * 3.0 * (0.62 + 0.38 * y) * (1 + 0.05 * COS(18 * math.atan2(x, y + 1.05))), y * 2.6, max(0, z) * (1.5 + 0.22 * COS(18 * math.atan2(x, y + 1.05)))), seg=180, hal=60)
    kutu('dip', (0, -2.55, 0.3), (1.7, 0.9, 0.6), malzeme('kabuks2', '#ffd0dc', 0.5), pah=0.25)
    cekim('s_kabuk', 70, 64, 35, 32, 2.5, EC)


def s_kova():
    torna('kova', [(0.01, 0), (2.1, 0), (2.2, 0.2), (2.8, 4.0), (3.05, 4.1), (3.05, 4.4), (2.75, 4.4), (2.7, 3.6), (0.01, 3.6)], malzeme('kova', '#ef4f4f', 0.4, kaplama=0.5, r2='#ff8b7a', aralik=(0, 4.4)), n=56)
    torna('bant', [(2.38, 1.3), (2.50, 1.35), (2.62, 2.5), (2.5, 2.55)], malzeme('kbant', '#ffd45c', 0.5), n=56)
    kure('kum', (0, 0, 3.7), (2.6, 2.6, 1.1), KUM(), C.KOK, seg=50, hal=26)
    boru('kulp', [(-2.95, 0, 4.2), (-2.4, 1.9, 5.6), (0, 2.9, 6.4), (2.4, 1.9, 5.6), (2.95, 0, 4.2)], [0.17] * 5, PORS(), C.KOK, n=50, seg=10)
    boru('ksap', [(5.0, -2.8, 0.5), (5.4, 0.2, 0.5)], (0.34, 0.30), malzeme('kurek', '#2fa9c9', 0.4, kaplama=0.4), C.KOK, n=10, seg=14)
    kure('kbas', (5.55, 1.7, 0.45), (1.25, 1.75, 0.28), malzeme('kurek', '#2fa9c9', 0.4, kaplama=0.4), C.KOK, seg=40, hal=16)
    boru('ktut', [(4.3, -3.2, 0.5), (4.95, -3.35, 0.5), (5.6, -3.2, 0.5)], [0.30] * 3, malzeme('kurek', '#2fa9c9', 0.4, kaplama=0.4), C.KOK, n=10, seg=12)
    cekim('s_kova', 124, 104, 44, 70, 2.5, EC)


def s_cay():
    tabak(3.7, '#d9413b')
    torna('cay', [(0.01, 0.3), (1.25, 0.3), (1.45, 0.6), (1.50, 1.3), (1.12, 2.3), (1.15, 2.8), (1.62, 4.0), (1.55, 4.1), (1.45, 4.0)], malzeme('cay', '#a02a12', 0.12, kaplama=1.0, r2='#e8622a', aralik=(0.3, 4.0)), n=56)
    torna('cayust', [(0.01, 3.75), (1.46, 3.75)], malzeme('cayust', '#d9521f', 0.15, kaplama=0.9), n=40)
    boru('yaldiz', [(1.6 * COS(PI2 * k / 30), 1.6 * S(PI2 * k / 30), 4.02) for k in range(31)], [0.09] * 31, malzeme('yaldiz', '#ffcf5a', 0.3, kaplama=0.6), C.KOK, n=80, seg=8)
    for x, y, r in ((2.3, -1.4, 20), (2.55, -0.2, -14)):
        kutu('seker', (x, y, 1.0), (0.95, 0.95, 0.85), malzeme('seker', '#ffffff', 0.7), pah=0.12, rot=(0, 0, r))
    boru('kasik', [(-2.9, 1.6, 0.95), (-2.4, 0.0, 0.85), (-2.1, -1.4, 0.8)], (0.18, 0.13, 0.13), METAL(), C.KOK, n=16, seg=10)
    kure('kk', (-2.0, -2.0, 0.8), (0.42, 0.62, 0.14), METAL(), C.KOK, seg=24, hal=12)
    cekim('s_cay', 88, 88, 44, 56, 2.5, EC)


def s_caydanlik():
    M_ = malzeme('caydan', '#2f6fc0', 0.3, kaplama=0.7, r2='#7fb4ee', aralik=(0, 5))
    torna('g', [(0.01, 0), (2.4, 0), (3.5, 1.2), (3.75, 2.4), (3.1, 4.0), (1.9, 4.7), (0.01, 4.75)], M_, n=70)
    torna('bant', [(3.72, 1.9), (3.86, 2.1), (3.84, 2.75), (3.66, 2.9)], PORS(), n=70)
    for k in range(12):
        a = PI2 * k / 12
        kure('n', (3.84 * COS(a), 3.84 * S(a), 2.42), (0.26, 0.26, 0.26), malzeme('nk', '#ffb52e', 0.4), C.KOK, seg=14, hal=8)
    torna('kapak', [(2.0, 4.65), (1.9, 5.0), (0.9, 5.5), (0.01, 5.6)], PORS(), n=50)
    kure('top', (0, 0, 5.95), 0.55, malzeme('nk', '#ffb52e', 0.4), C.KOK, seg=24, hal=14)
    boru('emzik', [(-3.2, -0.2, 2.0), (-4.6, -0.3, 2.8), (-5.3, -0.4, 4.3), (-6.1, -0.4, 5.0)], (0.95, 0.70, 0.52, 0.50), M_, C.KOK, n=40, seg=20)
    boru('kulp', [(3.3, 0, 4.0), (5.0, 0, 4.4), (5.6, 0, 3.0), (4.8, 0, 1.6), (3.6, 0, 1.5)], [0.42] * 5, M_, C.KOK, n=50, seg=16)
    cekim('s_caydanlik', 136, 104, 68, 66, 2.5, EC)


def s_yumak():
    rnd = random.Random(4)
    for x, y, r, m, q in ((-1.9, 0.6, 2.6, '#c8384a', '#ff7b80'), (2.4, 1.3, 2.2, '#1f8f88', '#66d0c2'), (1.4, -2.0, 1.75, '#e0982a', '#ffd06a')):
        kure('ic', (x, y, r), r * 0.94, malzeme('yic' + m, m, 0.9), C.KOK, seg=40, hal=26)
        MM = malzeme('ip' + m, m, 0.85, r2=q, aralik=(0, 2 * r))
        for k in range(17):
            e = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized()
            u = e.orthogonal().normalized()
            w = e.cross(u)
            dz = rnd.uniform(-0.45, 0.45)
            rr = math.sqrt(1 - dz * dz) * r * 0.97
            d_ = bos('d', C.KOK, (x, y, r))
            boru('ip', [u * rr * COS(PI2 * j / 24) + w * rr * S(PI2 * j / 24) + e * dz * r for j in range(25)], [0.155] * 25, MM, d_, n=72, seg=8)
    boru('uc', [(-3.6, -0.8, 0.2), (-4.6, -2.2, 0.2), (-3.2, -3.2, 0.2), (-1.6, -2.9, 0.2), (-0.9, -3.9, 0.2)], [0.16] * 5, malzeme('ip#c8384a', '#c8384a', 0.85), C.KOK, n=60, seg=8)
    cekim('s_yumak', 112, 100, 56, 58, 2.5, EC)


def s_terazi():
    M_, A_ = malzeme('ter', '#3f9a8a', 0.4, kaplama=0.4, r2='#7fd0bd', aralik=(0, 5)), malzeme('altin', '#ffc02e', 0.25, kaplama=0.8)
    kutu('taban', (0, 0, 0.6), (5.2, 3.4, 1.2), M_, pah=0.4)
    kutu('gov', (0, 0.1, 2.2), (2.6, 1.8, 2.6), M_, pah=0.5)
    levha('kadran', daire(1.05, 0, 0, 40), 0.3, PORS(), bos('d', C.KOK, (0, -0.95, 2.35), (0, 0, 0)), pah=0.08)
    boru('ibre', [(0, -1.2, 2.35), (0.35, -1.2, 2.95)], (0.10, 0.05), MERCAN(), C.KOK, n=5, seg=8)
    boru('kol', [(-5.0, 0.1, 3.9), (0, 0.1, 3.7), (5.0, 0.1, 3.9)], (0.26, 0.40, 0.26), A_, C.KOK, n=30, seg=12)
    for s in (-1, 1):
        torna('kefe', [(0.01, 3.95), (1.6, 4.0), (2.4, 4.55), (2.5, 4.5), (1.7, 3.8), (0.01, 3.75)], A_, yer=(s * 4.8, 0.1, 0), n=48)
    for x, y, r in ((-5.4, 0.1, 1.05), (-4.0, 0.3, 1.0), (-4.8, -0.7, 0.95)):
        kure('dom', (x, y, 5.0), r, malzeme('elma', '#d3202a', 0.28, kaplama=0.7, r2='#ff5a45', aralik=(-1, 1.2)), C.KOK, seg=30, hal=20)
    for x, h in ((4.3, 1.5), (5.4, 1.0)):
        torna('agirlik', [(0.01, 4.05), (0.62, 4.05), (0.62, 4.05 + h), (0.30, 4.15 + h), (0.30, 4.4 + h), (0.01, 4.5 + h)], METAL(), yer=(x, 0.1, 0), n=30)
    cekim('s_terazi', 152, 100, 76, 66, 2.5, EC)


# ---------------------------------------------------------------- can yaprağı ve menü kahramanları
def yaprak_ikon():
    d = bos('y', C.KOK, (0, 0, 0), (0, -38, 0))
    sek = lambda x, y, z: (x * 2.3, y * 0.42 - 0.18 * x * x, z * 1.55 * (1 - 0.30 * x) * (1 - 0.35 * max(0, x) ** 2))
    kure('yap', (0.1, 0, 0), 1, malzeme('canyap', '#2f9a45', 0.45, r2='#8be05f', eksen='x', aralik=(-2.2, 2.2), kaplama=0.4), d, sekil=sek, seg=60, hal=36)
    boru('damar', [(-3.0, -0.2, 0), (-1.6, -0.40, 0), (0.2, -0.52, 0), (1.9, -0.50, 0)], (0.22, 0.17, 0.12, 0.04), malzeme('damar', '#e4ffc4', 0.5), d, n=24, seg=10)
    for s in (-1, 1):
        for x in (-1.0, 0.1):
            boru('damar', [(x, -0.50, 0), (x + 0.55, -0.48, s * 0.55), (x + 0.95, -0.34, s * 0.95)], (0.10, 0.08, 0.03), malzeme('damar', '#e4ffc4', 0.5), d, n=10, seg=8)
    cekim('yaprak', 60, 60, 30, 30, 3, 0)


def on_goz(x, y, z, r, eb, mutlu):
    if mutlu:
        boru('gulgoz', [(x - r * 0.80, y - r * 0.45, z - r * 0.20), (x, y - r * 0.75, z + r * 0.45), (x + r * 0.80, y - r * 0.45, z - r * 0.20)], (r * 0.14, r * 0.19, r * 0.14), SIYAH(), eb, n=16, seg=10)
        return
    kure('gozak', (x, y, z), (r, r * 0.66, r * 1.10), BEYAZ(), eb, seg=44, hal=28)
    kure('goz', (x * 0.94, y - r * 0.40, z - 0.03 * r), (r * 0.66, r * 0.36, r * 0.76), SIYAH(), eb, seg=32, hal=20)
    kure('isik', (x * 0.94 - r * 0.20, y - r * 0.74, z + r * 0.30), r * 0.21, PARLAK(), eb, seg=14, hal=8)
    kure('isik2', (x * 0.94 + r * 0.20, y - r * 0.72, z - r * 0.28), r * 0.10, PARLAK(), eb, seg=10, hal=8)


def kivrik_on(mutlu):
    """Menü ve sonuç: kıvrılıp oturmuş Kıvrık, karşıdan."""
    def f():
        M_ = malzeme('moron', '#5532bd', 0.42, kaplama=0.35, r2='#9a78f6', aralik=(-1.0, 9.5), sss=0.06)
        MB = malzeme('morbas', '#6440cc', 0.42, kaplama=0.35, r2='#9f7ff8', aralik=(-1.8, 1.9), sss=0.06)
        KR = malzeme('karin', '#ffe39a', 0.6, sss=0.1)
        for k, (r, z, q) in enumerate(((3.55, 1.20, 1.20), (2.60, 2.95, 1.12))):
            P = [(r * COS(PI2 * i / 32 + k), r * 0.86 * S(PI2 * i / 32 + k), z) for i in range(33)]
            boru('halka', P, [q] * 33, M_, C.KOK, n=130, seg=34)
            for i in range(11):
                a = PI2 * i / 11 + 0.4 * k
                kure('benek', ((r + q * 0.70) * COS(a), (r * 0.86 + q * 0.70) * S(a), z + q * 0.58), (0.40, 0.40, 0.40), BENEK(), C.KOK, seg=22, hal=14)
        boru('kuyruk', [(3.2, 1.2, 1.0), (4.4, 0.6, 0.9), (5.4, -0.3, 1.2), (5.9, -0.7, 2.3), (5.7, -0.8, 3.0)], (1.10, 0.86, 0.58, 0.32, 0.12), M_, C.KOK, n=40, seg=24)
        boru('boyun', [(-1.2, 1.5, 3.0), (-0.6, 1.1, 4.8), (0.0, 0.3, 6.2), (0.0, -0.4, 7.2)], (1.15, 1.20, 1.15, 1.1), M_, C.KOK, n=40, seg=34)
        boru('karin', [(-0.75, 0.25, 4.4), (-0.15, -0.55, 5.7), (0.0, -1.2, 6.7)], (0.62, 0.78, 0.74), KR, C.KOK, n=24, seg=24)
        b = bos('kafa', C.KOK, (0, -0.9, 7.9), (6, 0, 7 if mutlu else -4))
        b.rotation_euler = (math.radians(6), math.radians(-7 if mutlu else 5), 0)
        kaynastir('kafa', [(0, 0, 0.35, 2.55, 2.3, 2.05), (0, -0.75, -0.35, 2.2, 1.95, 1.55), (-1.45, -0.35, -0.35, 1.35, 1.5, 1.25), (1.45, -0.35, -0.35, 1.35, 1.5, 1.25)], MB, b, aralik=0.10, yumusat=12, seg=40, hal=26)
        for s in (-1, 1):
            on_goz(s * 1.12, -1.95, 0.75, 0.86, b, mutlu)
            kure('burund', (s * 0.27, -2.66, 0.02), (0.10, 0.06, 0.08), MOR2(), b, seg=12, hal=8)
            kure('allik', (s * 2.02, -1.55, -0.42), (0.46, 0.26, 0.30), ALLIK(), b, rot=(0, 0, s * 34), seg=20, hal=12)
        if mutlu:
            kure('agiz', (0, -2.35, -0.80), (0.95, 0.42, 0.66), AGIZ(), b, sekil=lambda x, y, z: (x, y, min(z, 0.30)), seg=36, hal=22)
            kure('dil', (0, -2.52, -1.10), (0.56, 0.34, 0.30), DIL(), b, seg=24, hal=14)
        else:
            boru('gulus', [(-1.05, -2.28, -0.50), (-0.5, -2.56, -0.84), (0, -2.62, -0.92), (0.5, -2.56, -0.84), (1.05, -2.28, -0.50)], (0.08, 0.11, 0.12, 0.11, 0.08), SIYAH(), b, n=24, seg=10)
        ss = bos('sapka', b, (-0.15, 0.35, 2.18), (-10, -9, 0))
        torna('kenar', [(0.01, 0.06), (2.55, -0.06), (2.62, 0.02), (2.5, 0.12), (0.01, 0.2)], HASIR2(), ss, n=72)
        for i, r in enumerate((1.45, 1.75, 2.05, 2.35, 2.58)):
            boru('orgu', [(r * COS(PI2 * k / 36), r * S(PI2 * k / 36), 0.10) for k in range(37)], [0.17] * 37, HASIR() if i % 2 else HASIR2(), ss, n=108, seg=8, kabart=lambda t, a, i=i: 1 + 0.16 * COS(PI2 * 26 * t + i * 1.6))
        torna('tepe', [(1.42, 0.1), (1.38, 0.9), (1.20, 1.30), (0.7, 1.52), (0.01, 1.58)], HASIR(), ss, n=60, sekil=lambda x, y, z, a: (x * (1 + 0.012 * COS(26 * a + 14 * z)), y * (1 + 0.012 * COS(26 * a + 14 * z)), z))
        boru('kurdele', [(1.42 * COS(PI2 * k / 24), 1.42 * S(PI2 * k / 24), 0.42) for k in range(25)], [0.24] * 25, MERCAN(), ss, n=72, seg=12, yassi=1)
        cekim('kivrik_' + ('mutlu' if mutlu else 'on'), 136, 150, 62, 138, 4, 14)
    return 'kivrik_' + ('mutlu' if mutlu else 'on'), f


def zip_sepetli(i):
    """Zıp, kolunda piknik sepeti; menüde Kıvrık'ın yanında."""
    def f():
        P = K.kareler()
        p = dict(P['dur_0'], agiz='acik' if i else 'gulus', el_l=(0.90, 0.80, 1.45), el_r=(0.95, 0.60, 1.45) if not i else (0.45, 1.75, 2.75), goz='mutlu' if i else 'acik')
        sincap('zip', p, -58)
        d = bos('sp', C.KOK, (0.70, -1.75, 0.0), (0, 0, 8))
        d.scale = (0.20, 0.20, 0.20)
        torna('sg', [(0.01, 0), (0.84, 0)] + [(0.84 + 0.16 * k / 12, 3.6 * k / 12) for k in range(1, 13)], ORGU(), d, n=120, sekil=lambda x, y, z, a: (x * 5.6 * (1 + 0.022 * COS(30 * a) * COS(PI2 * z / 0.9)), y * 4 * (1 + 0.022 * COS(30 * a) * COS(PI2 * z / 0.9)), z))
        torna('bz', [(0.8, 3.2), (1.04, 3.7), (1.12, 2.8)], malzeme('bezkirmizi', '#f0564e', 0.85), d, n=60, sekil=lambda x, y, z, a: (x * 5.6, y * 4, z - (0.5 * abs(COS(5 * a)) if z < 3.1 else 0)))
        for x, y, m, rr in ((-2.6, 0.0, '#d3202a', '#ff5a45'), (0.2, -0.6, '#f2bf14', '#ffec62'), (2.8, 0.1, '#f07a10', '#ffb03a')):
            kure('mey', (x, y, 4.2), 1.6, malzeme('zm' + m, m, 0.3, kaplama=0.6, r2=rr, aralik=(-1.4, 1.4)), d, seg=30, hal=20)
        boru('kulp', [(-5.4, 0, 3.4), (-4.7, 0, 6.2), (0, 0, 7.8), (4.7, 0, 6.2), (5.4, 0, 3.4)], [0.42] * 5, ORGU2(), d, n=60, seg=12)
        cekim(f'zip_sepet_{i}', 80, 74, 44, 66, 6, 10)
    return f'zip_sepet_{i}', f


isler = [bas(y) for y in ('dur', 'kirp', 'ac', 'mutlu', 'sersem', 'eksi')] + [('sapka', tepe(sapka)), ('govde', tepe(govde_serit))]
isler += [zemin(b) for b in range(1, 6)] + [dis(b) for b in range(1, 6)] + [kenar(b) for b in range(1, 6)] + [kose(b) for b in range(1, 6)]
isler += [meyve(*m) for m in MEYVE] + [kucuk(*m) for m in MEYVE]
isler += [k(i) for k in (kale, saksi, yastik, kasa) for i in (0, 1)] + [cit(t) for t in ('yatay', 'dikey', 'kose')]
isler += [tunel('a', '#1f9a94', '#6fdccb'), tunel('b', '#e0608f', '#ffb0cc')] + [piknik_sepeti(t) for t in (0, 1)] + [ugur(0), ugur(1)]
isler += [(f.__name__, pozla(f, -0.2)) for f in (s_tabak, s_bardak, s_catal, s_yildiz, s_kabuk, s_kova, s_cay, s_caydanlik, s_yumak, s_terazi)]
isler += [('yaprak', yaprak_ikon), kivrik_on(False), kivrik_on(True), zip_sepetli(0), zip_sepetli(1)]
calistir(isler)
