"""Kelime Canavarları çizimleri: altı pofuduk canavarın dört evresi, arkadaşlar, bebek evinin odaları.
Hepsi oyuncak gibi: tüylü, yuvarlak, güler yüzlü; diş, pençe, boynuz yok.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/kelime-canavarlari.py -- --cikis <klasör> [--parca a,b*] [--is 4]
Canavarlar -y'ye (kameraya) bakar. Tüy, gövdenin yüzeyinden çıkan kısa kıllardır (kurk); rengi yerine göre değişir (karın, benek, halka).
"""
import math
import os
import random
import sys

import numpy as np
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI = math.sin, math.cos, math.pi
EG = 8                                               # canavar ve oda kamerası: neredeyse tam karşıdan
SIYAH = lambda: malzeme('siyah', '#2b1b33', 0.10, kaplama=0.9)
BEYAZ = lambda: malzeme('beyaz', '#ffffff', 0.30, isima=0.30)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
AGIZ = lambda: malzeme('agizic', '#8a2b45', 0.6)
DIL = lambda: malzeme('dil', '#ff8d9d', 0.4, kaplama=0.4)


def lin(h):
    return np.array(renk(h)[:3])


# ---------------------------------------------------------------- tüy
def _tuy_mal():
    m = bpy.data.materials.get('tuy')
    if m:
        return m
    m = bpy.data.materials.new('tuy')
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = 0.75
    p.inputs['Specular IOR Level'].default_value = 0.25
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'renk'
    nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent')       # ışık kılların arasından sızar: yumuşak, pofuduk
    nt.links.new(a.outputs['Color'], tr.inputs['Color'])
    ka = nt.nodes.new('ShaderNodeMixShader')
    ka.inputs[0].default_value = 0.45
    nt.links.new(p.outputs[0], ka.inputs[1])
    nt.links.new(tr.outputs[0], ka.inputs[2])
    nt.links.new(ka.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def yuzey_noktalari(obj, n, rs):
    """Nesnenin değiştiricilerden sonraki yüzeyinde alanla orantılı n rastgele nokta (dünya konumu, normal)."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    e = obj.evaluated_get(dg)
    me = e.to_mesh()
    me.calc_loop_triangles()
    V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    N = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    T = np.empty(len(me.loop_triangles) * 3, dtype=np.int64); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)
    e.to_mesh_clear()
    M = np.array(obj.matrix_world)
    V = V @ M[:3, :3].T + M[:3, 3]
    N = N @ np.linalg.inv(M[:3, :3])
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    alan = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    k = rs.choice(len(T), n, p=alan / alan.sum())
    u, v = rs.random(n), rs.random(n)
    f = u + v > 1
    u[f], v[f] = 1 - u[f], 1 - v[f]
    w = 1 - u - v
    P = a[k] * w[:, None] + b[k] * u[:, None] + c[k] * v[:, None]
    NN = N[T[k, 0]] * w[:, None] + N[T[k, 1]] * u[:, None] + N[T[k, 2]] * v[:, None]
    NN /= np.linalg.norm(NN, axis=1, keepdims=True) + 1e-9
    return P, NN, alan.sum()


def kurk(obj, renk_, boy=0.42, sik=130, kalin=0.044, tara=(0, -0.10, -0.35), tohum=1, seyrelt=None, tutam=0.22, kivir=0.08):
    """obj'nin yüzeyini tüyle kaplar. renk_(P) → (n,3) doğrusal renk; seyrelt(P) → 0..1 boy çarpanı (yüz çevresi kısa).
    Yalnız kameraya bakan yarı dolar; tutam: komşu kılların uçları birleşir (yumuşak püskül).
    Rastgelelik süzmeden önce çekilir: iki pozda yalnız yüzü değişen tüy, kalan yerde birebir aynı kalır."""
    rs = np.random.RandomState(tohum)
    _, _, alan = yuzey_noktalari(obj, 10, rs)
    n = int(alan * sik)
    P, N, _ = yuzey_noktalari(obj, n, rs)
    L = boy * rs.uniform(0.72, 1.12, n)
    Y = N + np.array(tara) * 0.9 + rs.normal(0, 0.16, (n, 3))
    Y /= np.linalg.norm(Y, axis=1, keepdims=True)
    kiv, kal, par = rs.normal(0, 1, (n, 1, 3)), rs.uniform(0.8, 1.2, n), rs.uniform(0.92, 1.07, (n, 1))
    ms = rs.choice(n, max(8, n // 26), replace=False)
    onde = N[:, 1] < 0.35
    ms = ms[onde[ms]]
    if seyrelt:
        L = L * seyrelt(P)
    g = onde & (L > 0.03)
    uc_ = P + (N * 0.55 + Y * 0.45) * L[:, None]
    ucm, Pm = uc_[ms], P[ms]
    P, N, L, Y, kiv, kal, par, uc = P[g], N[g], L[g], Y[g], kiv[g], kal[g], par[g], uc_[g]
    n, K_ = len(P), 6
    yakin = np.empty(n, dtype=np.int64)                # tutamlar: her kıl en yakın tutam merkezinin ucuna doğru eğilir
    for i in range(0, n, 2000):
        yakin[i:i + 2000] = ((P[i:i + 2000, None, :] - Pm[None, :, :]) ** 2).sum(2).argmin(1)
    cek_ = (ucm[yakin] - uc) * np.minimum(1, L / (boy * 0.6))[:, None]
    t = np.linspace(0, 1, K_)
    YOL = np.empty((n, K_, 3))
    for j, q in enumerate(t):
        YOL[:, j] = P + (N * (q * (1 - 0.45 * q)) + Y * (0.45 * q * q)) * L[:, None] + cek_ * (tutam * q * q)
    YOL += (kiv * kivir * (np.sin(t * PI * 1.5)[None, :, None])) * L[:, None, None] * 0.35
    hc = bpy.data.hair_curves.new('tuy')
    hc.add_curves([K_] * n)
    hc.attributes['position'].data.foreach_set('vector', YOL.astype(np.float32).ravel())
    r = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.outer(kalin * kal, 1 - 0.72 * t ** 1.6).astype(np.float32).ravel())
    ton = (0.92 + 0.34 * t)[None, :, None]            # dibi koyu, ucu açık: derinlik
    RK = np.ones((n, K_, 4), dtype=np.float32)
    RK[:, :, :3] = np.clip((renk_(P) * par)[:, None, :] * ton + 0.03 * t[None, :, None], 0, 1)
    c = hc.attributes.new('renk', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', RK.ravel())
    hc.materials.append(_tuy_mal())
    o = bpy.data.objects.new('tuy', hc)
    bpy.context.scene.collection.objects.link(o)
    o.parent = C.KOK
    return o


def _deri_mal():
    m = bpy.data.materials.get('deri')
    if not m:
        m = bpy.data.materials.new('deri')
        nt = m.node_tree
        p = nt.nodes.get('Principled BSDF')
        p.inputs['Roughness'].default_value = 0.92
        p.inputs['Specular IOR Level'].default_value = 0.15
        a = nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name = 'renk'
        nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
    return m


def pof(ad, kureler, renk_, boy=0.34, aralik=0.13, yumusat=8, tuy=True, **k):
    """Küreleri tek kütlede birleştirir, yüzeyi yerine göre boyar ve tüyle kaplar."""
    o = kaynastir(ad, kureler, None, aralik=aralik, yumusat=yumusat)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    o.data = me
    me.shade_smooth()
    V = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', V)
    RK = np.ones((len(me.vertices), 4), dtype=np.float32)
    RK[:, :3] = np.clip(renk_(V.reshape(-1, 3)) * 0.94, 0, 1)
    me.attributes.new('renk', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', RK.ravel())
    me.materials.clear()
    me.materials.append(_deri_mal())
    o.parent = C.KOK
    if tuy:
        kurk(o, renk_, boy=boy, **k)
    return o


# ---------------------------------------------------------------- yüz
def goz(x, y, z, r, eb, hal='acik', bak=(0, 0), iris='#6b3f1d'):
    """İri, ıslak göz. hal: acik | mutlu (gülen yay)."""
    if hal == 'mutlu':
        boru('gulgoz', [(x - r * 0.82, y - r * 0.30, z - r * 0.22), (x - r * 0.45, y - r * 0.62, z + r * 0.30), (x, y - r * 0.74, z + r * 0.46), (x + r * 0.45, y - r * 0.62, z + r * 0.30), (x + r * 0.82, y - r * 0.30, z - r * 0.22)],
             (r * 0.12, r * 0.17, r * 0.19, r * 0.17, r * 0.12), SIYAH(), eb, n=22, seg=12)
        return
    kure('gozak', (x, y, z), (r, r * 0.66, r * 1.08), BEYAZ(), eb, seg=48, hal=32)
    bx, bz = bak
    kure('iris', (x + bx * r, y - r * 0.28, z + bz * r), (r * 0.89, r * 0.45, r * 0.96), malzeme('iris' + iris, iris, 0.2, kaplama=0.8), eb, seg=40, hal=26)
    kure('bebek', (x + bx * r, y - r * 0.44, z + bz * r), (r * 0.71, r * 0.39, r * 0.79), SIYAH(), eb, seg=36, hal=24)
    kure('isik', (x + bx * r - r * 0.24, y - r * 0.80, z + bz * r + r * 0.30), (r * 0.25, r * 0.09, r * 0.28), PARLAK(), eb, seg=16, hal=10)
    kure('isik2', (x + bx * r + r * 0.22, y - r * 0.78, z + bz * r - r * 0.28), r * 0.13, PARLAK(), eb, seg=12, hal=8)


def agiz(x, y, z, r, eb, hal='gulus'):
    """gulus: ince gülümseme · mutlu: açık gülen ağız · ac: kocaman yuvarlak ağız (yemek bekler)."""
    if hal == 'gulus':
        boru('gulus', [(x - r * 0.85, y + r * 0.16, z + r * 0.22), (x - r * 0.42, y - r * 0.05, z - r * 0.18), (x, y - r * 0.10, z - r * 0.30), (x + r * 0.42, y - r * 0.05, z - r * 0.18), (x + r * 0.85, y + r * 0.16, z + r * 0.22)],
             (r * 0.09, r * 0.13, r * 0.14, r * 0.13, r * 0.09), SIYAH(), eb, n=20, seg=10)
    elif hal == 'mutlu':
        kure('agiz', (x, y, z), (r, r * 0.45, r * 0.78), AGIZ(), eb, sekil=lambda a, b, c: (a, b, min(c, 0.22)), seg=44, hal=28)
        kure('dil', (x, y - r * 0.22, z - r * 0.44), (r * 0.60, r * 0.34, r * 0.28), DIL(), eb, seg=24, hal=14)
    else:
        kure('agiz', (x, y, z), (r * 1.10, r * 0.40, r * 1.02), AGIZ(), eb, seg=48, hal=32)
        kure('dil', (x, y - r * 0.22, z - r * 0.52), (r * 0.72, r * 0.32, r * 0.40), DIL(), eb, seg=28, hal=18)


def allik(rx, y, z, eb, r, aci=28, renk_='#ff9db0'):
    for s in (-1, 1):
        kure('allik', (s * rx, y, z), (r, r * 0.45, r * 0.66), malzeme('allik' + renk_, renk_, 0.8, sss=0.1), eb, rot=(0, 0, s * aci), seg=24, hal=14)


# ---------------------------------------------------------------- canavar iskeleti
KARE = [(88, 92), (120, 124), (156, 158)]            # bebek, genç, büyük: çizim pikseli
TAVAN = 7                                            # ayakların altında kalan pay (çizim pikseli)
# evre → kafa (z, rx, ry, rz), gövde (z, rx, ry, rz), göz (x, z farkı, r)
ISKELET = [dict(kz=3.35, k=(3.05, 2.7, 2.75), gz=1.9, g=(2.35, 2.1, 1.8), goz=(1.30, 0.05, 0.92), ayak=(1.25, -1.35, 0.62, 0.88), kol=(1.35, 0.60)),
           dict(kz=6.15, k=(3.35, 2.9, 2.95), gz=2.7, g=(2.55, 2.25, 2.5), goz=(1.42, 0.10, 0.92), ayak=(1.35, -1.25, 0.72, 0.98), kol=(2.30, 0.66)),
           dict(kz=8.15, k=(3.85, 3.3, 3.25), gz=3.45, g=(3.35, 2.8, 3.2), goz=(1.62, 0.10, 1.02), ayak=(1.75, -1.35, 0.85, 1.18), kol=(3.00, 0.82))]


def duz(h):
    v = lin(h)
    return lambda P: np.tile(v, (len(P), 1))


def leke(d, P, x, z, rx, rz, h, on=True):
    """d renk dizisine (x, z) çevresinde yumuşak kenarlı leke işler."""
    q = ((P[:, 0] - x) / rx) ** 2 + ((P[:, 2] - z) / rz) ** 2
    m = np.clip((1.12 - q) / 0.24, 0, 1) * ((P[:, 1] < 0.4) if on else 1)
    return d * (1 - m[:, None]) + lin(h) * m[:, None]


def on_yuz(x, z, m, r):
    """(m, r) elipsoidinin öndeki yüzeyinde y."""
    q = 1 - ((x - m[0]) / r[0]) ** 2 - ((z - m[2]) / r[2]) ** 2
    return m[1] - r[1] * math.sqrt(max(0.02, q))


OMUZ = {'pati': [(2.35, 2.2), (2.35, 3.75), (2.95, 5.0)], 'lokma': [(2.60, 1.75), (3.0, 3.35), (3.5, 4.5)], 'boyacik': [(2.75, 2.3), (3.2, 3.4), (3.85, 4.5)],
        'kalemcik': [(2.40, 2.3), (2.65, 3.7), (3.2, 4.9)], 'filiz': [(2.65, 2.4), (2.95, 3.6), (3.75, 5.0)], 'zipir': [(2.70, 3.2), (2.85, 5.6), (3.45, 7.3)]}   # birim: omuz x, z


class Yuz:
    """Yüz parçalarının yeri ve tüyün çekildiği bölgeler. Önce yerler belirlenir (tüy oralarda çekilir), gövde kurulunca
    bagla() ile yüzeye oturtulur, kur(poz) ile çizilir. Aynı evrenin bütün pozlarında tüy aynı kalır."""

    def __init__(self, i, iris='#6b3f1d', agz=(-1.35, 0.52), yanak='#ff9db0', bak=(0, -0.05), aci=17, kz=None):
        self.i, self.iris, self.agz, self.yanak, self.bak, self.aci = i, iris, agz, yanak, bak, aci
        self.kz = i['kz'] if kz is None else kz
        self.bos, self.kisa, self.on, self.agac = [], [], None, None   # on: (merkez, yarıçap) ağzın oturduğu burunluk
        gx, gz, gr = i['goz']
        self.gz = self.kz + gz
        self.az = self.gz + agz[0]
        for s in (-1, 1):
            self.bos.append((s * gx, self.gz, gr, gr * 1.06, 'goz'))
        self.bos.append((0, self.az - agz[1] * 0.1, agz[1] * 1.0, agz[1] * 0.5, 0))
        if yanak:
            for s in (-1, 1):
                self.bos.append((s * (gx + gr * 1.12), self.gz - gr * 1.02, gr * 0.42, gr * 0.26, 0))
        self.gul = False
        Yuz.son = self

    def bagla(self, *nesneler):
        self.agac = []
        for o in nesneler:
            me = o.data
            self.agac.append(BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(q.vertices) for q in me.polygons]))
        return self

    def y(self, x, z, dis=0.0):
        en = None
        for t in self.agac:
            h = t.ray_cast(Vector((x, -40, z)), Vector((0, 1, 0)))
            if h[0] is not None and (en is None or h[0].y < en):
                en = h[0].y
        return (0.0 if en is None else en) - dis

    def kur(self, poz_):
        gx, _, r = self.i['goz']
        z = self.gz
        gul = poz_ == 'mutlu'
        for s in (-1, 1):
            # göz, altındaki yüzeyin en öne çıkan yerine göre oturur
            yy = min(self.y(s * gx, z), self.y(s * gx, z - r * 0.7) + 0.12, self.y(s * (gx - r * 0.6), z) + 0.10)
            o = bos('gozk', C.KOK, (s * gx, yy - (0.12 if gul else 0.04), z), (0, 0, s * self.aci))
            goz(0, 0, 0, r, o, 'mutlu' if gul else 'acik', self.bak, self.iris)
        az, ar = self.az, self.agz[1]
        ay = on_yuz(0, az, *self.on) - 0.04 if self.on else min(self.y(0, az), self.y(0, az - ar * 0.4)) - 0.12
        if poz_ == 'ac':
            agiz(0, ay + 0.10, az - ar * 0.62, ar * 1.55, C.KOK, 'ac')
        elif poz_ == 'mutlu':
            agiz(0, ay + 0.02, az, ar * 1.25, C.KOK, 'mutlu')
        else:
            agiz(0, ay, az, ar, C.KOK, 'gulus')
        if self.yanak:
            for s in (-1, 1):
                x, zz = s * (gx + r * 1.12), z - r * 1.02
                kure('allik', (x, self.y(x, zz, 0.12), zz), (r * 0.46, r * 0.22, r * 0.30), malzeme('allik' + self.yanak, self.yanak, 0.8, sss=0.1), C.KOK, rot=(0, 0, s * 38), seg=26, hal=16)

    def __call__(self, P):
        u = np.ones(len(P))
        on = P[:, 1] < 0.2
        for x, z, rx, rz, k in self.kisa:
            q = ((P[:, 0] - x) / rx) ** 2 + ((P[:, 2] - z) / rz) ** 2
            u = np.where(on, u * (1 - (1 - k) * np.exp(-q ** 2)), u)
        for x, z, rx, rz, k in self.bos:
            q = np.sqrt(((P[:, 0] - x) / rx) ** 2 + ((P[:, 2] - z) / rz) ** 2)
            u = np.where(on, u * np.clip((q - 0.92) / 0.75, (0.34 if self.gul else 0) if k == 'goz' else k, 1), u)
        return u


def ayaklar(i, renk_, boy=0.30, taban=None, tohum=50):
    """Öne uzanan yumuşak ayaklar; taban verilirse altında pembe yastıkçık."""
    x, y, z, r = i['ayak']
    for s in (-1, 1):
        pof('ayak', [(s * x, y, z, r, r * 1.15, z * 0.98), (s * x * 0.95, y + r, z * 1.2, r * 0.8, r, z)], renk_, boy, 0.09, 3, tohum=tohum + s, tara=(0, -0.4, -0.2))
        if taban:
            yy = y - r * 1.13 - boy * 0.35
            YM = malzeme('yastik' + taban, taban, 0.8, sss=0.1)
            kure('yastik', (s * x, yy, z * 0.92), (r * 0.46, 0.14, r * 0.34), YM, C.KOK, seg=24, hal=14)
            for k in (-1, 0, 1):
                kure('parmak', (s * x + k * r * 0.36, yy + 0.02, z * 0.92 + r * (0.52 - 0.10 * abs(k))), (r * 0.15, 0.12, r * 0.15), YM, C.KOK, seg=16, hal=10)


def govde_kur(i, renk_, Y, boy, ek=(), tohum=1, **k):
    g = pof('govde', [(0, 0, i['kz'], *i['k']), (0, 0, i['gz'], *i['g']), *ek], renk_, boy, seyrelt=Y, tohum=tohum, **k)
    Y.bagla(g)
    return g


def kol_kur(i, renk_, el, boy=0.30, parmak=None, tohum=90):
    """Sol omzu (0, 0) olan, aşağı sarkan kol: oyunda omuzdan döndürülür (sevinir, uzanır, kucaklar)."""
    u, r = kol_kur.son = i['kol']
    n = 8
    T = [(0.10 * S(PI * k / n), -0.05 * k / n, -u * k / n, r * (0.92 + 0.10 * k / n)) for k in range(n + 1)]
    T.append((0, -0.10, -u - r * 0.25, r * 1.18, r * 1.05, r * 1.15))

    def renk2(P):
        d = renk_(P)
        m = np.clip((-u + r * 0.35 - P[:, 2]) / 0.25, 0, 1)
        return d * (1 - m[:, None]) + lin(el) * m[:, None]
    if parmak:                                                    # tombul parmaklar
        T += [(k * r * 0.62, -0.10, -u - r * (1.12 - 0.16 * abs(k)), r * 0.42) for k in (-1, 0, 1)] + [(-r * 1.02, -0.10, -u - r * 0.15, r * 0.40)]
    return pof('kol', T, renk2 if el else renk_, boy, 0.09, 4, tohum=tohum)


def kol_tak(tur, e, kur, aci=24):
    """Küçük (albüm) resimlerinde iki kolu omuza takar."""
    once = set(C.KOK.children)
    for s in (-1, 1):
        kur()
        yeni_ = [o for o in C.KOK.children if o not in once]
        x, z = OMUZ[tur][e]
        b = bos('kolk', C.KOK, (s * x, -0.3, z), (0, -s * aci, 0))      # sola/sağa açılır
        b.scale = (-s, 1, 1)
        for o in yeni_:
            o.parent = b
        once = set(C.KOK.children)


# ---------------------------------------------------------------- Pati (hayvanlar)
def pati(e, poz_, R='#6fe8da', KR='#fffaf0', benek='#1f9c99', kulakr=None, kuyrukr=('#2aa9a4', None), yele='#ffd596', iris='#7a4a22', burunr='#e06a8c', desen=None, tab='#ff9db0'):
    """desen(P, d) → d: gövdenin ek boyası. kulakr: iki kulak rengi, None ise R; '' ise kulak yok. kuyrukr: (halka rengi ya da liste, uç rengi) ya da None."""
    i = ISKELET[e]
    if poz_ == 'kol':
        return kol_kur(i, duz(R), KR)
    z = i['kz']
    gx, gz, gr = i['goz']
    Y = Yuz(i, iris, (-1.66 * gr / 0.92, 0.50))
    Y.gul = poz_ == 'mutlu'
    bz = z + gz - gr * 0.98                                       # burun
    bk = (0, on_yuz(0, bz - gr * 0.5, (0, 0, z), i['k']) + 0.42, bz - gr * 0.52)        # burunluk: kısacık tüylü krem yumru
    bu = kure('burunluk', bk, (gr * 1.22, 0.92, gr * 0.86), malzeme('krem', '#ffedd0', 0.9), C.KOK, seg=60, hal=40)
    kurk(bu, duz(KR), boy=0.13, tohum=61, sik=170, kalin=0.036)
    Y.on = (bk, (gr * 1.22 + 0.06, 0.98, gr * 0.86 + 0.06))
    kure('burun', (0, on_yuz(0, bz - 0.02, *Y.on) - 0.10, bz), (0.42, 0.26, 0.30), malzeme('patiburun' + burunr, burunr, 0.25, kaplama=0.7), C.KOK, seg=30, hal=20)

    def renk_(P):
        d = leke(duz(R)(P), P, 0, i['gz'] - 0.1, i['g'][0] * 0.62, i['g'][2] * 0.72, KR)
        for x, zz, q in ((0, 2.05, 0.34), (-0.72, 1.86, 0.27), (0.72, 1.86, 0.27)) if e and benek else ():
            d = leke(d, P, x * i['k'][0] / 3.35, z + zz * i['k'][2] / 2.95, q, q * 1.5, benek)
        return desen(P, d) if desen else d
    govde_kur(i, renk_, Y, 0.34 + 0.05 * e)
    Y.kur(poz_)
    ayaklar(i, duz(R), taban=tab)
    kr = (0.92, 0.95, 1.05)[e]
    for s in (-1, 1) if kulakr != '' else ():
        KU = kulakr[(s + 1) // 2] if kulakr else R
        kx, kz = s * i['k'][0] * 0.72, z + i['k'][2] * 0.80
        asil = Yuz.son
        Yk = Yuz(i)
        Yuz.son = asil
        Yk.bos = [(kx, kz + 0.02, kr * 0.52, kr * 0.52, 0)]
        pof('kulak', [(kx, 0.25, kz, kr, kr * 0.55, kr), (kx * 0.82, 0.3, kz - kr * 0.7, kr * 0.8, kr * 0.5, kr * 0.8)], duz(KU), 0.32, 0.09, 2, tohum=7 + s, seyrelt=Yk)
        kure('kulic', (kx, 0.25 - kr * 0.46, kz), (kr * 0.62, kr * 0.22, kr * 0.62), malzeme('kulic', '#ffb3b8', 0.85, sss=0.1), C.KOK, seg=34, hal=22)
    if e >= 1 and kuyrukr:                                        # benekli kuyruk
        o = (1.0, 1.0, 1.35)[e]
        yol = egri([(1.6 * o, 1.4, 1.5 * o), (3.1 * o, 1.5, 1.4 * o), (4.15 * o, 1.4, 2.5 * o), (4.05 * o, 1.3, 3.9 * o), (3.35 * o + 0.35, 1.2, 4.6 * o)], 26)
        pn = np.array([list(p) for p in yol])

        def krenk(P):
            u = np.array([((pn - q) ** 2).sum(1).argmin() for q in P]) / 25
            d = duz(R)(P)
            if isinstance(kuyrukr[0], str):
                d[(np.cos(u * 26) > 0.35) & (u < 0.80)] = lin(kuyrukr[0])
            else:
                n = len(kuyrukr[0])
                d = np.array([lin(c) for c in kuyrukr[0]])[np.clip((u * n).astype(int), 0, n - 1)]
            if kuyrukr[1] != '':
                d[u > 0.82] = lin(kuyrukr[1] or KR)
            return d
        pof('kuyruk', [(p.x, p.y, p.z, 0.62 * o * (0.8 + 0.45 * S(PI * min(1, k / 25 * 0.95)))) for k, p in enumerate(yol)], krenk, 0.36, 0.10, 4, tohum=21)
    if e == 2 and yele:                                           # yumuşak yele
        T = [(COS(2 * PI * k / 26) * i['k'][0] * 0.98, 0.55, z - 0.1 + S(2 * PI * k / 26) * i['k'][2], 0.78, 0.62, 0.78) for k in range(26)]
        pof('yele', T, duz(yele), 0.95, 0.12, 4, tohum=31, tara=(0, -0.35, -0.10), tutam=0.40, kalin=0.05)


# ---------------------------------------------------------------- Lokma (yiyecekler): pileli kâğıdından taşan pamuk kek
def pileli(r0, r1, z0, z1, a, b, n=22, yer=(0, 0)):
    """Kek kâğıdı: aşağı doğru daralan pileli kap."""
    m, hal, V, F, t_ = n * 8, 14, [], [], []
    for k in range(hal + 1):
        u = k / hal
        r = r0 + (r1 - r0) * u
        for j in range(m):
            c = 2 * PI * j / m
            q = r * (1 + 0.045 * COS(n * c)) + 0.05 * S(PI * u)
            V.append((yer[0] + q * COS(c), yer[1] + q * S(c) * 0.88, z0 + (z1 - z0) * u + (0.12 * COS(n * c) if k == hal else 0)))
            t_.append(0.5 + 0.5 * COS(n * c))
    for k in range(hal):
        for j in range(m):
            F.append((k * m + j, k * m + (j + 1) % m, (k + 1) * m + (j + 1) % m, (k + 1) * m + j))
    F.append(tuple(range(m))[::-1])
    o = nesne('kagit', V, F, malzeme('kagit' + a, a, 0.7, r2=b, nitelik='t', aralik=(0.30, 0.75), sss=0.05), C.KOK, nitelik={'t': t_})
    o.modifiers.new('k', 'SOLIDIFY').thickness = 0.10
    return o


def krema(yer, r, h, kat=3, mal=None):
    """Sıkılmış krema: yukarı daralan, hafif burgulu dolgun katlar; tepesi kıvrık."""
    mal = mal or malzeme('krema', '#fbeedd', 0.45, sss=0.2, kaplama=0.12)
    n, seg, V, F = 220, 30, [], []
    for k in range(n + 1):
        u = k / n
        a = 2 * PI * kat * u - PI * 0.55
        kal = r * 0.40 * (1 - u) ** 0.75 + 0.05 * r
        R_ = r * 0.62 * (1 - u) ** 0.95
        for j in range(seg):
            b = 2 * PI * j / seg
            q = R_ + kal * COS(b)
            V.append((q * COS(a), q * S(a), h * (1 - (1 - u) ** 1.25) + kal * S(b) * 0.95))
    for k in range(n):
        for j in range(seg):
            F.append((k * seg + j, k * seg + (j + 1) % seg, (k + 1) * seg + (j + 1) % seg, (k + 1) * seg + j))
    o = nesne('krema', V, F, mal, C.KOK)
    o.location = yer
    ic = kure('kric', (yer[0], yer[1], yer[2]), (r * 0.86, r * 0.86, h * 0.80), mal, C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.25)), seg=48, hal=30)
    boru('kruc', [(yer[0], yer[1], yer[2] + h * 0.90), (yer[0] + r * 0.03, yer[1], yer[2] + h * 1.05), (yer[0] + r * 0.14, yer[1], yer[2] + h * 1.18)], (r * 0.16, r * 0.11, r * 0.03), mal, C.KOK, n=10, seg=14)
    return [o, ic]


def serpistir_(nesneler, n, x0, x1, z0, z1, tohum, boy=0.16, kal=0.075, renkler=('#ff6f91', '#4fc0ee', '#ffcf33', '#84d65e', '#ab84f2')):
    """Renkli şekerlemeleri öndeki yüzeye yapıştırır."""
    rnd = random.Random(tohum)
    bpy.context.view_layer.update()
    A_ = []
    for o in nesneler:
        M = o.matrix_world
        A_.append(BVHTree.FromPolygons([M @ v.co for v in o.data.vertices], [tuple(q.vertices) for q in o.data.polygons]))
    kon, dene = [], 0
    while len(kon) < n and dene < 900:
        dene += 1
        x, z = rnd.uniform(x0, x1), rnd.uniform(z0, z1)
        H = [h for h in (t.ray_cast(Vector((x, -40, z)), Vector((0, 1, 0))) for t in A_) if h[0] is not None]
        if not H:
            continue
        h = min(H, key=lambda q: q[0].y)
        h = (h[0], -h[1] if h[1].y > 0 else h[1])
        if h[1].y > -0.35 or any((h[0] - q).length < boy * 2.6 for q in kon):
            continue
        d = Vector((rnd.uniform(-1, 1), 0, rnd.uniform(-1, 1)))
        d = (d - h[1] * d.dot(h[1])).normalized() * boy
        kon.append(h[0])
        c, p = renkler[len(kon) % len(renkler)], h[0] + h[1] * kal * 0.4
        boru('seker', [p - d, p + d], (kal, kal), malzeme('sek' + c, c, 0.35, kaplama=0.5), C.KOK, n=4, seg=10)


def yaprak(yer, boy, en, rot, r='#58c04a', r2='#9be36a', kivrik=0.25):
    """Yumuşak kenarlı, ortası oluklu yaprak; sapı yerde, ucu +z."""
    n, m, V, F = 18, 10, [], []
    for i in range(n + 1):
        u = i / n
        w = en * (S(PI * u ** 0.80)) ** 0.75 * (1 - 0.25 * u)
        for j in range(m + 1):
            v = j / m * 2 - 1
            V.append((w * v, -kivrik * boy * u * u + 0.18 * w * v * v - 0.03, boy * u))
    for i in range(n):
        for j in range(m):
            a = i * (m + 1) + j
            F.append((a, a + 1, a + m + 2, a + m + 1))
    o = nesne('yaprak', V, F, malzeme('yp' + r, r, 0.5, r2=r2, aralik=(0, boy), sss=0.1, kaplama=0.15), C.KOK)
    k = o.modifiers.new('k', 'SOLIDIFY')
    k.thickness = 0.10
    o.modifiers.new('s', 'SUBSURF').render_levels = 1
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def kalp(yer, o_, r, rot=(0, 0, 0)):
    n, kat, V = 48, 12, []
    for k in range(kat + 1):
        a = -PI / 2 + PI * k / kat
        q = COS(a) ** 0.55 if 0 < k < kat else 0.0
        for i in range(n):
            t = 2 * PI * i / n
            V.append((16 * S(t) ** 3 / 17 * q * o_, 0.40 * S(a) * o_, (13 * COS(t) - 5 * COS(2 * t) - 2 * COS(3 * t) - COS(4 * t)) / 17 * q * o_))
    F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(kat) for i in range(n)]
    d = nesne('kalp', V, F, malzeme('kalp' + r, r, 0.35, kaplama=0.5), C.KOK)
    d.location = yer
    d.rotation_euler = [math.radians(a) for a in rot]
    return d


def lokma(e, poz_):
    i = dict(ISKELET[e])
    R = '#ffc3d8'
    if poz_ == 'kol':
        return kol_kur(i, duz(R), '#fff0f4')
    z = i['kz'] = (3.65, 5.70, 7.10)[e]
    kx, ky, kr = i['k'] = [(3.10, 2.75, 2.40), (3.60, 3.05, 2.80), (4.20, 3.5, 3.10)][e]
    Y = Yuz(i, '#6a3a2a', (-1.18 * i['goz'][2] / 0.92, 0.50), '#ff86a6')
    Y.gul = poz_ == 'mutlu'
    # tepesi kabarık kek: kenarında tombul lüleler
    T = [(COS(2 * PI * k / 13 + 0.2) * kx * 0.82, S(2 * PI * k / 13 + 0.2) * ky * 0.82, z - kr * 0.62, kx * 0.29, ky * 0.29, kr * 0.34) for k in range(13)]
    g = pof('govde', [(0, 0, z, kx, ky, kr), *T], duz(R), 0.30 + 0.04 * e, seyrelt=Y, tohum=2, kivir=0.22)
    Y.bagla(g).kur(poz_)
    h = z - kr * 0.74
    r0, r1 = kx * 0.66, kx * 0.90
    pileli(r0, r1, 0.42, h + 0.25, '#ffcf86', '#fff3d2')
    x, y, zz, r = i['ayak']
    for s in (-1, 1):
        kure('ayak', (s * x, y - 0.55, 0.52), (r * 0.80, r * 1.0, 0.50), malzeme('lokayak', '#ff9dbd', 0.6, sss=0.15, kaplama=0.2), C.KOK, seg=40, hal=24)
    tepe = z + kr
    if e == 0:
        for a, bo in ((-40, 1.75), (36, 1.95)):
            yaprak((0, -0.2, tepe - 0.05), bo, 0.62, (8, a, 0))
        boru('sap', [(0, -0.2, tepe - 0.2), (0.02, -0.2, tepe + 0.45), (0.16, -0.2, tepe + 0.95)], (0.14, 0.12, 0.15), malzeme('yesap', '#4aa53f', 0.6), C.KOK, n=8, seg=12)
    else:
        kh, kr2 = (1.75, 2.35)[e - 1], (2.25, 2.70)[e - 1]
        kt = tepe - 0.50
        N = krema((0, -0.15, kt), kr2, kh)
        serpistir_(N, 13 + 5 * e, -kr2, kr2, kt - 0.2, kt + kh, 5)
        if e == 1:
            for s in (-1, 1):
                yaprak((s * 1.75, -1.35, tepe - 0.62), 1.55, 0.55, (24, s * 58, 0))
        else:
            c = (0.05, -0.25, kt + kh + 0.62)
            kure('kiraz', c, (0.86, 0.82, 0.80), malzeme('kiraz', '#ea2a4e', 0.12, kaplama=1.0, sss=0.1), C.KOK, sekil=lambda x, y_, z_: (x, y_, z_ - 0.22 * math.exp(-(x * x + y_ * y_) * 9) * (z_ > 0)), seg=60, hal=40)
            kure('kirisik', (c[0] - 0.32, c[1] - 0.70, c[2] + 0.32), (0.17, 0.05, 0.13), PARLAK(), C.KOK, rot=(0, 0, -25), seg=16, hal=10)
            boru('sap', [(c[0], c[1], c[2] + 0.50), (c[0] + 0.16, c[1], c[2] + 1.0), (c[0] + 0.55, c[1], c[2] + 1.35)], (0.075, 0.06, 0.09), malzeme('yesap', '#4aa53f', 0.6), C.KOK, n=12, seg=12)
    if e == 2:                                                    # kalpli önlük: kâğıdı sarar
        n, m, V, F = 40, 16, [], []
        for k in range(m + 1):
            u = k / m
            zt = 0.78 + (h + 0.10 - 0.78) * u
            gen = 0.74 * (math.sqrt(max(0.05, 1 - ((0.42 - u) / 0.46) ** 2)) if u < 0.42 else 1 - 0.42 * (u - 0.42) ** 1.4)
            for j in range(n + 1):
                c = -PI / 2 + gen * (j / n * 2 - 1)
                q = (r0 + (r1 - r0) * (zt - 0.42) / (h - 0.17)) * 1.05 + 0.07
                V.append((q * COS(c), q * S(c) * 0.88 - 0.02, zt))
        for k in range(m):
            for j in range(n):
                F.append((k * (n + 1) + j, k * (n + 1) + j + 1, (k + 1) * (n + 1) + j + 1, (k + 1) * (n + 1) + j))
        nesne('onluk', V, F, malzeme('onluk', '#ffffff', 0.85), C.KOK).modifiers.new('k', 'SOLIDIFY').thickness = 0.10
        zk = (h + 0.78) / 2 + 0.05
        kalp((0, -(r0 + (r1 - r0) * (zk - 0.42) / (h - 0.17)) * 1.05 * 0.88 - 0.22, zk), 0.72, '#ff6088', (-9, 0, 0))


# ---------------------------------------------------------------- Boyacık (renkler): boya damlası
GOK = ['#ff8a8a', '#ffbb63', '#ffe873', '#92e58c', '#7cc8ff', '#bba0ff']


def boyacik(e, poz_):
    i = dict(ISKELET[e])
    R = '#cdb0ff'
    if poz_ == 'kol':
        return kol_kur(i, duz(R), '#f0e6ff')
    z = i['kz'] = (3.0, 4.9, 6.0)[e]
    kx, ky, kr = i['k'] = [(3.05, 2.65, 2.55), (3.45, 3.0, 2.95), (4.00, 3.45, 3.40)][e]
    i['gz'], i['g'] = [(2.0, (2.9, 2.5, 1.9)), (2.6, (3.35, 2.8, 2.5)), (3.2, (4.05, 3.3, 3.1))][e]
    Y = Yuz(i, '#3f62c9', (-1.32 * i['goz'][2] / 0.92, 0.50), '#ff9ccf')
    Y.gul = poz_ == 'mutlu'
    t = z + kr
    o = (0.78, 1.0, 1.2)[e]
    # damlanın kıvrık ucu
    uc = egri([(0, 0, t - 0.9), (0.0, 0, t + 0.5 * o), (0.35 * o, 0, t + 1.35 * o), (1.15 * o, 0, t + 1.75 * o), (1.65 * o, 0, t + 1.25 * o)], 14)
    ek = [(p.x, p.y, p.z, max(0.34, (1.75 - 1.5 * (k / 13) ** 0.75) * o)) for k, p in enumerate(uc)]
    HALKA = [[], [(i['gz'] - 0.35, 0.42, '#ff9ccb')], [(i['gz'] + 0.35, 0.40, '#ff9ccb'), (i['gz'] - 0.65, 0.40, '#ffdf5a'), (i['gz'] - 1.65, 0.40, '#6fe3da')]][e]

    def renk_(P):
        d = duz(R)(P)
        for hz, hk, h in HALKA:
            zz = hz + 0.055 * P[:, 0] ** 2 * 0.55                 # halka gövdeyi sarar: kenarlara doğru yükselir
            m = np.clip((hk + 0.06 - np.abs(P[:, 2] - zz)) / 0.12, 0, 1) * (P[:, 2] < z - kr * 0.30)
            d = d * (1 - m[:, None]) + lin(h) * m[:, None]
        if e == 0:
            for x, zz, q, h in ((-1.35, 4.75, 0.50, '#ff9ccb'), (0.55, 5.20, 0.36, '#ffdf5a'), (1.75, 4.55, 0.42, '#6fe3da')):
                d = leke(d, P, x, zz, q, q, h)
        if e == 2:                                                # ucu gökkuşağı
            pn = np.array([list(p) for p in uc])
            ust = P[:, 2] > t - 0.1
            if ust.any():
                u = np.array([((pn - q) ** 2).sum(1).argmin() for q in P[ust]]) / 13
                k = np.clip(((u - 0.22) / 0.78 * 6), 0, 5.99)
                d[ust] = np.where((u > 0.22)[:, None], np.array([lin(c) for c in GOK])[k.astype(int)], d[ust])
        else:
            d = leke(d, P, uc[-1].x, uc[-1].z, 0.62 * o, 0.62 * o, '#ffdf5a' if e else '#ff9ccb', on=False)
        return d
    govde_kur(i, renk_, Y, 0.32 + 0.04 * e, ek=ek, tohum=3)
    Y.kur(poz_)
    ayaklar(i, duz('#b794fb'), boy=0.26)
    if e == 2:                                                    # gökkuşağı kanatçıklar
        for s in (-1, 1):
            for k in range(5):
                a = math.radians(-22 + 25 * k)
                b = (2.5, 2.95, 3.05, 2.8, 2.3)[k]
                n = 7
                T = [(s * (3.55 + COS(a) * b * q / n), 1.05 - 0.05 * k, 5.35 + S(a) * b * q / n, 0.40 + 0.26 * S(PI * min(1, (q / n) ** 1.3 * 0.86)), 0.30, 0.40 + 0.26 * S(PI * min(1, (q / n) ** 1.3 * 0.86))) for q in range(n + 1)]
                pof('kanat', T, duz(GOK[4 - k]), 0.24, 0.10, 3, tohum=70 + k)


# ---------------------------------------------------------------- Kalemcik (okul): tüylü kurşun kalem
def gozluk(Y, r='#ff7a6b', kal=0.115, buyut=1.26):
    GM = malzeme('gozluk' + r, r, 0.25, kaplama=0.8)
    gx, _, gr = Y.i['goz']
    z, r2 = Y.gz, gr * buyut
    y0 = min(Y.y(gx, z), Y.y(gx, z - gr)) - gr * 0.72
    for s in (-1, 1):
        boru('cerceve', [(s * gx * 1.02 + r2 * COS(2 * PI * k / 28), y0 + 0.10 * COS(2 * PI * k / 28) * s, z + r2 * S(2 * PI * k / 28)) for k in range(29)], [kal] * 29, GM, C.KOK, n=80, seg=12)
        x1 = s * (gx * 1.02 + r2)
        boru('sapg', [(x1, y0 + 0.10, z + 0.1), (x1 + s * 0.35, y0 + 0.7, z + 0.13), (x1 + s * 0.45, y0 + 2.2, z + 0.15)], (kal * 0.9,) * 3, GM, C.KOK, n=10, seg=10)
    boru('kopru', [(-gx * 1.02 + r2 - 0.03, y0 - 0.02, z + 0.10), (0, y0 - 0.14, z + 0.26), (gx * 1.02 - r2 + 0.03, y0 - 0.02, z + 0.10)], (kal * 0.9, kal, kal * 0.9), GM, C.KOK, n=12, seg=12)


def kep(yer, o_, r='#4a4fae', rot=(12, -7, 0)):
    """Mezuniyet kepi: püskülü yana sarkar."""
    KM, KA = malzeme('kep' + r, r, 0.75), malzeme('kepaltin', '#ffc52e', 0.3, kaplama=0.7)
    d = bos('kep', C.KOK, yer, rot)
    d.scale = (o_,) * 3
    kure('kepbas', (0, 0, -0.25), (2.05, 1.9, 1.05), KM, d, sekil=lambda x, y, z_: (x, y, max(-0.75, min(z_, 0.72))), seg=60, hal=36)
    kutu('keptahta', (0, 0, 0.62), (4.7, 4.7, 0.34), KM, d, pah=0.15, rot=(0, 0, 45))
    kure('dugme', (0, 0, 0.88), (0.34, 0.34, 0.18), KA, d, seg=24, hal=14)
    boru('ip', [(0, 0, 0.90), (1.3, -0.9, 0.92), (2.15, -1.55, 0.78), (2.35, -1.70, -0.3)], (0.09,) * 4, KA, d, n=30, seg=10)
    boru('puskul', [(2.35, -1.70, -0.15), (2.38, -1.72, -0.8), (2.40, -1.73, -1.5)], (0.20, 0.30, 0.36), KA, d, n=12, seg=14, kabart=lambda t, a: 1 + 0.10 * COS(9 * a))


def papyon(yer, o_, r='#ff7a6b', r2='#e55a50'):
    x0, py, pz = yer
    for s in (-1, 1):
        kure('papyon', (x0 + s * 0.72 * o_, py, pz), (0.76 * o_, 0.30 * o_, 0.60 * o_), malzeme('papyon' + r, r, 0.65), C.KOK, sekil=lambda x, y, z_, s=s: (x, y, z_ * (0.62 + 0.42 * x * s)), seg=36, hal=22)
    kure('papdugum', (x0, py - 0.12, pz), (0.28 * o_, 0.26 * o_, 0.32 * o_), malzeme('papyon' + r2, r2, 0.65), C.KOK, seg=24, hal=14)


def kalemcik(e, poz_):
    i = dict(ISKELET[e])
    R, R2, OD = '#a4ccff', '#6ea2f7', '#fff0d2'
    if poz_ == 'kol':
        return kol_kur(i, duz(R), '#e6f1ff')
    i['goz'] = [(1.18, 0, 0.88), (1.28, 0, 0.92), (1.52, 0, 1.02)][e]
    z = i['kz'] = (2.95, 5.05, 6.85)[e]
    w = (2.55, 2.80, 3.35)[e]
    gr = i['goz'][2]
    Y = Yuz(i, '#2f55b0', (-1.74 * gr / 0.92, 0.48))
    Y.gul = poz_ == 'mutlu'
    zt = z + w * 0.50                                             # kalemin boyalı kısmının bittiği yer
    bz = z - gr * 0.90
    Y.bos.append((0, bz, 0.62, 0.42, 0))
    n = 8
    alt = w * 0.80
    T = [(0, 0, alt + (zt - w * 0.15 - alt) * k / n, w, w * 0.90, w * 0.80) for k in range(n + 1)]

    def renk_(P):
        a = np.arctan2(P[:, 0], -P[:, 1] / 0.9)
        d = duz(R)(P)
        m = np.clip((np.cos(a * 6) - 0.15) / 0.25, 0, 1) * (np.abs(a) > 0.80)
        d = d * (1 - m[:, None]) + lin(R2) * m[:, None]
        sinir = zt + 0.05 + 0.42 * np.abs(np.cos(a * 3.0))        # odun: tıraşlanmış dalgalı sınır, üstü krem
        m = np.clip((P[:, 2] - sinir) / 0.12, 0, 1)
        return d * (1 - m[:, None]) + lin(OD) * m[:, None]
    if e < 2:
        boy_ = (1.75, 2.35)[e]
        k2 = [(0, 0, zt + w * 0.42 + boy_ * q / 7, w * (0.80 - 0.58 * q / 7), w * (0.74 - 0.53 * q / 7), w * (0.46 - 0.20 * q / 7)) for q in range(8)]
    else:
        k2 = [(0, 0, zt + w * 0.36, w * 0.88, w * 0.80, w * 0.62)]
    g = pof('govde', T + k2, renk_, 0.24 + 0.04 * e, seyrelt=Y, tohum=4, yumusat=6)
    Y.bagla(g).kur(poz_)
    # silgi burun
    yb = Y.y(0, bz)
    kutu('silgi', (0, yb - 0.34, bz), (0.98, 0.75, 0.64), malzeme('silgi', '#ff8fac', 0.75, sss=0.1), C.KOK, pah=0.22, rot=(0, -6, 0))
    kutu('silgib', (0, yb - 0.06, bz), (1.12, 0.40, 0.76), malzeme('silgib', '#dfe6f2', 0.3, metal=0.3, kaplama=0.5), C.KOK, pah=0.14)
    if e < 2:                                                     # kalemin yumuşak, yuvarlak ucu
        tz = zt + w * 0.42 + boy_ + 0.28
        pof('uc', [(0, 0, tz, w * 0.25, w * 0.25, w * 0.24), (0, 0, tz + w * 0.14, w * 0.17, w * 0.17, w * 0.18)], duz('#4f7be0'), 0.18, 0.07, 3, tohum=8)
    ayaklar(i, duz(R2), boy=0.24)
    if e >= 1:
        gozluk(Y)
    if e == 2:
        kep((0, -0.1, zt + w * 0.92), 1.05)
        papyon((0, Y.y(0, z - w * 0.98) - 0.34, z - w * 0.98), 1.05)


# ---------------------------------------------------------------- Filiz (doğa)
def cicek_(yer, r, renk_, orta='#ffd23c', rot=(0, 0, 0), n=5):
    d = bos('cicek', C.KOK, yer, rot)
    for k in range(n):
        a = 2 * PI * k / n + PI / 2
        kure('tac', (COS(a) * r * 0.62, 0, S(a) * r * 0.62), (r * 0.46, r * 0.20, r * 0.46), malzeme('tac' + renk_, renk_, 0.6, sss=0.15), d, seg=24, hal=14)
    kure('orta', (0, -r * 0.14, 0), (r * 0.36, r * 0.22, r * 0.36), malzeme('orta' + orta, orta, 0.5), d, seg=20, hal=12)


def filiz(e, poz_):
    i = dict(ISKELET[e])
    R, A2 = '#b4ec8c', '#f4ffd8'
    if poz_ == 'kol':
        return kol_kur(i, duz(R), '#8ed465')
    i['g'] = [(2.75, 2.4, 1.95), (3.15, 2.7, 2.75), (4.05, 3.35, 3.45)][e]
    i['k'] = [(2.85, 2.5, 2.55), (2.95, 2.6, 2.70), (3.40, 3.0, 3.00)][e]
    i['ayak'] = [(1.30, -1.45, 0.60, 0.86), (1.50, -1.55, 0.70, 0.98), (2.0, -1.8, 0.85, 1.2)][e]
    z = i['kz'] = (3.35, 5.75, 7.55)[e]
    Y = Yuz(i, '#2c6e3f', (-1.32 * i['goz'][2] / 0.92, 0.50), '#ffa99a')
    Y.gul = poz_ == 'mutlu'

    def renk_(P):
        u = np.clip((P[:, 2] - 0.5) / (z + 1.5), 0, 1)[:, None]
        d = lin('#8fd668') * (1 - u) + lin('#c4f59a') * u
        return leke(d, P, 0, i['gz'] - 0.15, i['g'][0] * 0.62, i['g'][2] * 0.66, A2)
    govde_kur(i, renk_, Y, 0.34 + 0.05 * e, tohum=5, tara=(0, -0.15, -0.55))
    Y.kur(poz_)
    ayaklar(i, duz('#d9a877'), boy=0.22)
    t = z + i['k'][2]
    if e < 2:                                                     # tepedeki filiz
        o = (0.92, 1.35)[e]
        boru('sap', [(0, -0.1, t - 0.4), (0.04, -0.1, t + 0.35 * o), (0, -0.1, t + 0.95 * o)], (0.17 * o, 0.14 * o, 0.12 * o), malzeme('filsap', '#5fb54a', 0.6), C.KOK, n=10, seg=14)
        for a, bo in ((-60, 1.55), (56, 1.75)):
            yaprak((0, -0.1, t + 0.80 * o), bo * o, 0.56 * o, (6, a, 0))
        if e == 1:
            yaprak((0, -0.15, t + 0.85 * o), 1.25 * o, 0.42 * o, (4, -4, 0))
    if e >= 1:                                                    # yaprak yaka
        bz = i['gz'] + i['g'][2] * (0.50 if e == 1 else 0.60)
        for k in range(9):
            a = math.radians(-90 + (k - 4) * 25)
            rr = i['g'][0] * (0.90 if e == 1 else 0.82)
            yaprak((rr * COS(a), rr * S(a) * 0.88, bz), (1.75, 2.25)[e - 1], (0.62, 0.80)[e - 1], (116, 0, math.degrees(a) + 90), '#4fb24a', '#8fdc62', kivrik=0.30)
    if e == 2:                                                    # çiçekli taç
        CR = ['#ff9ccb', '#ffffff', '#ffb35c', '#b69bff', '#ff8a8a']
        for k in range(9):
            a = math.radians(-90 + (k - 4) * 22)
            x, y = i['k'][0] * 0.80 * COS(a), i['k'][1] * 0.86 * S(a)
            zz = z + i['k'][2] * 0.72 + 0.35 * abs(COS(a)) ** 2 * -1
            yaprak((x * 1.02, y * 1.02, zz - 0.1), 1.05, 0.40, (-30, (k - 4) * 24 + (20 if k % 2 else -20), 0))
            cicek_((x * 1.10, y * 1.10 - 0.12, zz + (0.18 if k % 2 else 0)), 0.72 if k % 2 == 0 else 0.60, CR[k % 5], rot=(0, 0, (k - 4) * 20))
        boru('sap', [(0, -0.1, t - 0.4), (0.04, -0.1, t + 0.45), (0, -0.1, t + 1.05)], (0.20, 0.17, 0.14), malzeme('filsap', '#5fb54a', 0.6), C.KOK, n=10, seg=14)
        for a, bo in ((-62, 2.0), (58, 2.2)):
            yaprak((0, -0.1, t + 0.95), bo, 0.74, (6, a, 0))


# ---------------------------------------------------------------- Zıpır (vücut): uzun kollu, uzun bacaklı sporcu
def yildiz(yer, r, mal, kal=0.14, rot=(0, 0, 0)):
    P = [((r if k % 2 == 0 else r * 0.50) * COS(PI / 2 + 2 * PI * k / 10), (r if k % 2 == 0 else r * 0.50) * S(PI / 2 + 2 * PI * k / 10)) for k in range(10)]
    d = bos('yil', C.KOK, yer, rot)
    levha('yildiz', P, kal, mal, d, pah=0.04)


def zipir(e, poz_, R='#ffe687', KR='#fff3b8', el='#ffb36b', sac='#ffc968', bant='#ff6f61', pelerin='#5b8df5', ayak='#ff6f61', iris='#8a5220', agz=1.30):
    i = dict(ISKELET[e])
    i['kol'] = [(1.55, 0.52), (3.3, 0.58), (4.3, 0.70)][e]
    if poz_ == 'kol':
        return kol_kur(i, duz(R), el, parmak=e > 0)
    z = i['kz'] = (3.75, 6.45, 8.35)[e]
    kx, ky, kr = i['k'] = [(2.95, 2.6, 2.60), (3.10, 2.7, 3.00), (3.75, 3.2, 3.60)][e]
    i['goz'] = [(1.28, 0.25, 0.92), (1.36, 0.55, 0.94), (1.60, 0.70, 1.05)][e]
    bl = z - kr                                                   # bacak boyu
    Y = Yuz(i, iris, (-agz * i['goz'][2] / 0.92, 0.54), '#ffab85')
    Y.gul = poz_ == 'mutlu'

    def renk_(P):
        return leke(duz(R)(P), P, 0, z - kr * 0.80, kx * 0.70, kr * 0.36, KR)
    g = pof('govde', [(0, 0, z, kx, ky, kr), (0, 0, z - kr * 0.35, kx * 0.98, ky * 0.98, kr * 0.70)], renk_, 0.34 + 0.05 * e, seyrelt=Y, tohum=6)
    Y.bagla(g).kur(poz_)
    x = (1.20, 1.25, 1.55)[e]
    KIR, TAB = malzeme('ayakkabi' + ayak, ayak, 0.45, kaplama=0.35), malzeme('taban', '#ffffff', 0.6)
    r = (0.72, 0.80, 0.98)[e]
    for s in (-1, 1):
        n = 7
        pof('bacak', [(s * (x - 0.10 * (1 - k / n)), -0.1, 0.75 + (bl + 0.7 - 0.75) * k / n, 0.60 + 0.10 * e, 0.60 + 0.10 * e, 0.60) for k in range(n + 1)], duz(R), 0.26, 0.09, 3, tohum=33 + s)
        kure('taban', (s * x * 1.05, -0.75, 0.22), (r * 1.02, r * 1.40, 0.24), TAB, C.KOK, sekil=lambda a, b, c: (a, b, max(-0.8, min(c, 0.8))), seg=44, hal=24)
        kure('ayakkabi', (s * x * 1.05, -0.70, 0.62), (r * 0.96, r * 1.32, r * 0.66), KIR, C.KOK, sekil=lambda a, b, c: (a, b, c * (1 + 0.25 * b) if c > 0 else c * 0.6), seg=48, hal=30)
        for q in range(2):
            boru('bagcik', [(s * x * 1.05 - r * 0.42, -0.70 - r * (0.55 + 0.32 * q), 0.62 + r * (0.56 - 0.12 * q)), (s * x * 1.05, -0.70 - r * (0.60 + 0.34 * q), 0.62 + r * (0.64 - 0.13 * q)), (s * x * 1.05 + r * 0.42, -0.70 - r * (0.55 + 0.32 * q), 0.62 + r * (0.56 - 0.12 * q))], (0.075,) * 3, TAB, C.KOK, n=10, seg=8)
    t = z + kr
    o = (0.72, 0.88, 1.05)[e]                                     # üç tombul püskül saç
    for a, bo in ((-34, 0.85), (2, 1.15), (38, 0.85)) if sac else ():
        a = math.radians(a)
        pof('sac', [(S(a) * (0.55 + q * 0.30 * o * bo) + 0.10 * q * q * 0.12, 0.05, t - 0.42 + COS(a) * q * 0.32 * o * bo, 0.56 * o * (1 - q * 0.12), 0.50 * o * (1 - q * 0.12), 0.56 * o * (1 - q * 0.10)) for q in range(6)], duz(sac), 0.24, 0.09, 3, tohum=40)
    if e == 2 and bant:                                           # saç bandı + pelerin
        zb = z + kr * 0.62
        rb = math.sqrt(1 - 0.62 ** 2)
        H = [(kx * (rb + 0.075) * COS(2 * PI * k / 48), ky * (rb + 0.075) * S(2 * PI * k / 48), zb - 0.10) for k in range(49)]
        boru('bant', H, [0.46] * 49, malzeme('bant' + bant, bant, 0.8), C.KOK, n=120, seg=16, yassi=0.42)
        yildiz((0, -ky * (rb + 0.075) - 0.30, zb - 0.10), 0.44, malzeme('bantyil', '#ffffff', 0.5), rot=(-12, 0, 0))
    if e == 2 and pelerin:
        n, m, V, F = 40, 24, [], []
        for k in range(m + 1):
            u = k / m
            w = 2.6 + 3.1 * u ** 0.8
            for j in range(n + 1):
                v = j / n * 2 - 1
                V.append((w * v, 1.5 + 1.0 * u + 0.35 * COS(v * 9) * u - 0.5 * v * v, z + 0.6 - (z - 0.9) * u - 0.35 * v * v * u + 0.25 * COS(v * 9 + 1) * u * (k == m)))
        for k in range(m):
            for j in range(n):
                F.append((k * (n + 1) + j, k * (n + 1) + j + 1, (k + 1) * (n + 1) + j + 1, (k + 1) * (n + 1) + j))
        nesne('pelerin', V, F, malzeme('pelerin', pelerin, 0.75, r2='#86b4ff', aralik=(1, 9)), C.KOK).modifiers.new('k', 'SOLIDIFY').thickness = 0.12


# ---------------------------------------------------------------- parti arkadaşları: iki türün karışımı (hep büyük boy)
def pamuk(e, poz_):
    """Pati + Lokma: pamuk şekerden kedicik, çizgili kâğıdında."""
    i = dict(ISKELET[2])
    R, MV = '#ffc3dd', '#8fece0'
    i['kol'] = (2.5, 0.78)
    if poz_ == 'kol':
        return kol_kur(i, duz(MV), '#fff6fa')
    z = i['kz'] = 7.2
    kx, ky, kr = i['k'] = (4.10, 3.5, 3.25)
    gr = i['goz'][2]
    Y = Yuz(i, '#3b7fa8', (-1.62 * gr / 0.92, 0.50))
    Y.gul = poz_ == 'mutlu'
    bz = z + 0.10 - gr * 0.98

    def renk_(P):
        u = np.clip((P[:, 2] - (z - kr)) / (2 * kr) + 0.10 * np.sin(P[:, 0] * 1.3) + 0.06 * np.sin(P[:, 0] * 3.1 + 1), 0, 1)
        m = np.clip((u - 0.22) / 0.42, 0, 1)[:, None]
        return lin(MV) * (1 - m) + lin(R) * m
    T = [(COS(2 * PI * k / 12) * kx * 0.80, S(2 * PI * k / 12) * ky * 0.80, z - kr * 0.60, kx * 0.31, ky * 0.31, kr * 0.36) for k in range(12)]
    bk = (0, on_yuz(0, bz - gr * 0.5, (0, 0, z), i['k']) + 0.30, bz - gr * 0.52)
    kurk(kure('burunluk', bk, (gr * 1.22, 0.92, gr * 0.86), malzeme('krem', '#ffedd0', 0.9), C.KOK, seg=60, hal=40), duz('#fffaf0'), boy=0.13, tohum=61, sik=170, kalin=0.036)
    Y.on = (bk, (gr * 1.22 + 0.06, 0.98, gr * 0.86 + 0.06))
    Y.bagla(pof('govde', [(0, 0, z, kx, ky, kr), *T], renk_, 0.46, seyrelt=Y, tohum=2, kivir=0.30)).kur(poz_)
    kure('burun', (0, on_yuz(0, bz - 0.02, *Y.on) - 0.10, bz), (0.42, 0.26, 0.30), malzeme('patiburun', '#e06a8c', 0.25, kaplama=0.7), C.KOK, seg=30, hal=20)
    h = z - kr * 0.72
    pileli(kx * 0.64, kx * 0.88, 0.42, h + 0.25, '#7fdcd2', '#ffffff')
    for s in (-1, 1):
        kure('ayak', (s * 1.7, -1.9, 0.55), (0.95, 1.2, 0.53), malzeme('lokayak', '#ff9dbd', 0.6, sss=0.15, kaplama=0.2), C.KOK, seg=40, hal=24)
        kx2, kz = s * kx * 0.70, z + kr * 0.82
        asil = Yuz.son
        Yk = Yuz(i)
        Yuz.son = asil
        Yk.bos = [(kx2, kz + 0.02, 0.56, 0.56, 0)]
        pof('kulak', [(kx2, 0.25, kz, 1.08, 0.6, 1.08), (kx2 * 0.82, 0.3, kz - 0.75, 0.85, 0.55, 0.85)], duz(MV), 0.34, 0.09, 2, tohum=7 + s, seyrelt=Yk)
        kure('kulic', (kx2, -0.25, kz), (0.66, 0.24, 0.66), malzeme('kulic', '#ffb3b8', 0.85, sss=0.1), C.KOK, seg=34, hal=22)
    N = krema((0, -0.15, z + kr - 0.45), 2.0, 1.75)
    serpistir_(N, 12, -2, 2, z + kr - 0.6, z + kr + 1.4, 9)
    kalp((0.25, -0.55, z + kr + 2.05), 0.72, '#ff6088', (0, 12, 0))


def alaca(e, poz_):
    """Pati + Boyacık: boya lekeli ressam."""
    LK = [(-2.4, 9.9, 1.5, 1.2, '#ff9d9d'), (2.6, 8.9, 1.2, 1.6, '#8fd0ff'), (0.4, 11.1, 1.1, 0.7, '#ffe073'), (-3.2, 7.0, 0.9, 1.1, '#a8ea9c'), (-2.4, 3.6, 1.1, 1.2, '#c4a8ff'), (2.5, 4.6, 1.1, 1.0, '#ffc07a'), (2.4, 2.2, 0.9, 0.9, '#8fd0ff'), (-1.9, 1.6, 0.8, 0.7, '#ffe073')]

    def desen(P, d):
        for x, z, rx, rz, h in LK:
            w = 1 + 0.18 * np.sin(5 * np.arctan2(P[:, 2] - z, P[:, 0] - x))
            q = ((P[:, 0] - x) / (rx * w)) ** 2 + ((P[:, 2] - z) / (rz * w)) ** 2
            m = (np.clip((1.1 - q) / 0.2, 0, 1) * (P[:, 1] < 1.2))[:, None]
            d = d * (1 - m) + lin(h) * m
        return d
    pati(2, poz_, '#fffdf6', '#fffdf6', None, ('#ff9d9d', '#8fd0ff'), (GOK, ''), None, '#7a5bc0', '#c06ae0', desen, '#c4a8ff')
    if poz_ != 'kol':                                             # ressam beresi
        t = 8.15 + 3.0
        d = bos('bere', C.KOK, (-1.1, -0.2, t + 0.05), (8, -16, 0))
        BM = malzeme('bere', '#8f63e8', 0.9)
        kure('bere', (0, 0, 0.35), (2.75, 2.5, 0.95), BM, d, sekil=lambda x, y, z_: (x, y, z_ if z_ > 0 else z_ * 0.5), seg=60, hal=36)
        boru('berekenar', [(1.75 * COS(2 * PI * k / 30), 1.6 * S(2 * PI * k / 30), -0.12) for k in range(31)], [0.24] * 31, malzeme('bere2', '#7248c4', 0.9), d, n=70, seg=12)
        boru('beresap', [(0, 0, 1.2), (0.05, 0, 1.55), (0.22, 0, 1.78)], (0.16, 0.13, 0.15), BM, d, n=8, seg=12)


def yosun(e, poz_):
    """Pati + Filiz: yaprak kulaklı orman ayısı."""
    pati(2, poz_, '#a9e6a4', '#f8ffe0', None, '', None, None, '#4b6b2a', '#d9826a', None, '#ffd08a')
    if poz_ == 'kol':
        return
    z, (kx, ky, kr) = 8.15, ISKELET[2]['k']
    for s in (-1, 1):
        yaprak((s * kx * 0.62, 0.1, z + kr * 0.78), 2.9, 1.15, (6, s * 42, 0), '#54b84e', '#a4ea74')
        yaprak((s * kx * 0.60, -0.25, z + kr * 0.80), 1.7, 0.60, (10, s * 44, 0), '#ffb0a6', '#ffd2c4')
    for k in range(7):                                            # yosunlu tepeye kır çiçekleri
        a = math.radians(-90 + (k - 3) * 19)
        x, y = kx * 0.66 * COS(a), ky * 0.74 * S(a)
        cicek_((x, y - 0.1, z + kr * (0.80 + 0.10 * abs(S(a)))), 0.60 if k % 2 else 0.74, ['#ffffff', '#ff9ccb', '#ffe073'][k % 3], '#ffb52e' if k % 3 != 2 else '#ff8a5a', (10, 0, (k - 3) * 18))
    for x, b in ((-0.35, 1.25), (0.95, 0.85)):                    # tepede mantarcıklar
        t = z + kr - 0.35
        boru('msap', [(x, 0.2, t), (x + 0.05, 0.15, t + 0.55 + 0.6 * b)], (0.30 * b, 0.24 * b), malzeme('msap', '#fff3dc', 0.7), C.KOK, n=5, seg=14)
        m = (x + 0.05, 0.15, t + 0.50 + 0.6 * b)
        kure('mkap', m, (0.82 * b, 0.80 * b, 0.64 * b), malzeme('mkap', '#ff7b6b', 0.35, kaplama=0.5), C.KOK, sekil=lambda a, b_, c: (a, b_, c if c > 0 else c * 0.2), seg=36, hal=22)
        for q, w in ((-0.36, 0.42), (0.32, 0.62), (0.02, 0.18)):
            kure('mbenek', (m[0] + q * b, m[1] - 0.80 * b * math.sqrt(max(0.05, 1 - (q / 0.82) ** 2 - w * w)), m[2] + w * 0.64 * b), (0.13 * b, 0.05 * b, 0.12 * b), malzeme('mbenek', '#fff8ea', 0.6), C.KOK, seg=16, hal=10)
    yol = egri([(2.2, 1.4, 1.6), (3.9, 1.5, 1.5), (5.2, 1.4, 2.6)], 14)
    pof('kuyruk', [(p.x, p.y, p.z, 0.55 + 0.5 * S(PI * k / 15)) for k, p in enumerate(yol)], duz('#8fd98a'), 0.4, 0.10, 4, tohum=21)
    yaprak((5.0, 1.3, 2.5), 3.2, 1.05, (0, 22, 0), '#54b84e', '#a4ea74')


def gofret(e, poz_):
    """Lokma + Kalemcik: gözlüklü, okumuş gofret."""
    i = dict(ISKELET[2])
    i['kol'] = (2.5, 0.72)
    if poz_ == 'kol':
        return kol_kur(i, duz('#a4ccff'), '#e6f1ff')
    i['kz'], i['goz'] = 6.9, (1.60, 0.35, 1.02)
    GA, GB = malzeme('gofret', '#e79d45', 0.62, sss=0.1), malzeme('gofret2', '#ffcb80', 0.55, sss=0.12, kaplama=0.12)
    W, H, z0 = 7.9, 8.6, 1.35
    o = kutu('gofret', (0, 0, z0 + H / 2), (W, 1.9, H), GA, C.KOK, pah=0.62, parca=6)
    for k in range(5):
        x = -W / 2 + 0.42 + (W - 0.84) * k / 4
        kutu('cizgi', (x, -0.90, z0 + H / 2), (0.44, 0.72, H - 0.35), GB, C.KOK, pah=0.18)
    for k in range(5):
        kutu('cizgi', (0, -0.90, z0 + 0.42 + (H - 0.84) * k / 4), (W - 0.35, 0.72, 0.44), GB, C.KOK, pah=0.18)
    # yüz: ortadaki krema dolgu üstünde
    yp = kure('yuzkrem', (0, -0.95, 6.55), (3.35, 0.72, 2.55), malzeme('yuzkrem', '#ffe9c4', 0.55, sss=0.15, kaplama=0.1), C.KOK, sekil=lambda x, y, z_: (math.copysign(abs(x) ** 0.8, x), y, math.copysign(abs(z_) ** 0.8, z_)), seg=80, hal=50)
    Y = Yuz(i, '#6a3a2a', (-1.75, 0.52), '#ff9d9d', aci=5)
    bpy.context.view_layer.update()
    yp.data.transform(yp.matrix_world)
    yp.matrix_world = Matrix()
    Y.bagla(yp).kur(poz_)
    gozluk(Y, '#4c8df0')
    papyon((0, -1.55, 3.35), 1.15, '#ff7a6b', '#e55a50')
    for s in (-1, 1):
        pof('bacak', [(s * 1.8, -0.1, 0.8 + 0.25 * k, 0.72) for k in range(5)], duz('#a4ccff'), 0.26, 0.09, 3, tohum=33 + s)
        pof('ayak', [(s * 1.9, -0.75, 0.70, 1.05, 1.35, 0.68)], duz('#6ea2f7'), 0.26, 0.09, 3, tohum=50 + s, tara=(0, -0.4, -0.2))
    N = krema((-1.7, -0.2, z0 + H - 0.25), 2.15, 1.75)
    serpistir_(N, 10, -4, 1, z0 + H - 0.4, z0 + H + 1.4, 3)
    c = (1.75, -0.4, z0 + H + 0.62)                               # çilek
    kure('cilek', c, (0.98, 0.92, 1.15), malzeme('cilek', '#f0405c', 0.25, kaplama=0.8, sss=0.1), C.KOK, sekil=lambda x, y, z_: (x * (1 + 0.22 * z_), y * (1 + 0.22 * z_), z_), seg=50, hal=32, rot=(0, 168, 0))
    for k in range(9):
        a, w = -PI / 2 + (k % 3 - 1) * 0.75, 0.55 - 0.45 * (k // 3)
        q = math.sqrt(max(0, 1 - w * w)) * 0.96
        kure('cekirdek', (c[0] + q * COS(a), c[1] + q * S(a) * 0.95, c[2] - w), (0.055, 0.05, 0.085), malzeme('cekirdek', '#ffe39a', 0.5), C.KOK, seg=10, hal=8)
    for k in range(5):
        yaprak((c[0] - 0.05, c[1], c[2] + 1.0), 0.72, 0.26, (70, 0, 72 * k), '#4fb24a', '#8fdc62')


def gonca(e, poz_):
    """Boyacık + Filiz: gökkuşağı taç yapraklı çiçek."""
    i = dict(ISKELET[2])
    i['kol'] = (2.6, 0.70)
    if poz_ == 'kol':
        return kol_kur(i, duz('#b4ec8c'), '#8ed465')
    z = i['kz'] = 8.2
    i['k'], i['g'], i['gz'] = (3.05, 2.5, 2.95), (2.75, 2.4, 2.5), 2.8
    i['goz'] = (1.32, 0.15, 0.92)
    TR = ['#ff9d9d', '#ffc07a', '#ffe884', '#a8ea9c', '#8fd0ff', '#c4a8ff', '#ffa6d4', '#ff9d9d', '#ffc07a', '#ffe884', '#a8ea9c', '#8fd0ff', '#c4a8ff', '#ffa6d4'][:14]
    for k in range(12):                                           # tüylü taç yapraklar
        a = 2 * PI * k / 12 + PI / 12
        T = [(COS(a) * (2.6 + 0.42 * q), 0.75 - 0.05 * q, z + S(a) * (2.6 + 0.42 * q), 0.62 + 0.36 * S(PI * (q + 1.5) / 8.5)) for q in range(6)]
        pof('tac', T, duz(TR[(k * 7) % 12 % 7]), 0.30, 0.11, 4, tohum=70 + k)
    Y = Yuz(i, '#5b3fb0', (-1.32, 0.50), '#ff9ccb')
    Y.gul = poz_ == 'mutlu'
    pof('sapg', [(0, 0, i['gz'], *i['g']), (0, 0.1, 5.2, 1.5, 1.4, 1.5)], lambda P: leke(duz('#b4ec8c')(P), P, 0, 2.5, 1.7, 1.7, '#f4ffd8'), 0.40, tohum=5, tara=(0, -0.15, -0.55))
    Y.bagla(pof('govde', [(0, -0.35, z, *i['k'])], duz('#fff0a0'), 0.30, seyrelt=Y, tohum=8)).kur(poz_)
    i['ayak'] = (1.55, -1.45, 0.78, 1.05)
    ayaklar(i, duz('#8ed465'), boy=0.24)
    for k in range(7):
        a = math.radians(-90 + (k - 3) * 30)
        yaprak((2.05 * COS(a), 1.85 * S(a), 4.75), 2.0, 0.74, (118, 0, math.degrees(a) + 90), '#4fb24a', '#8fdc62', kivrik=0.30)


def fikir(e, poz_):
    """Kalemcik + Zıpır: ampullü, gözlüklü koşucu."""
    zipir(2, poz_, '#c3b4ff', '#e2dbff', '#ffd76b', None, '#ffcf4a', None, '#4c8df0', '#3f4fb0')
    if poz_ == 'kol':
        return
    gozluk(Yuz.son, '#ff7a6b')
    t = 8.35 + 3.60
    n = 40
    boru('yay', [(0.34 * COS(k * 0.95), 0.1 + 0.34 * S(k * 0.95), t - 0.15 + 0.035 * k) for k in range(n)], [0.075] * n, malzeme('yay', '#8f9bb8', 0.3, metal=0.5), C.KOK, n=160, seg=8)
    kure('duy', (0, 0.1, t + 1.45), (0.52, 0.52, 0.34), malzeme('duy', '#9aa6c4', 0.3, metal=0.5), C.KOK, seg=30, hal=18)
    kure('ampul', (0, 0.1, t + 2.35), (1.0, 1.0, 1.05), malzeme('ampul', '#ffe98a', 0.15, isima=0.55, kaplama=1.0), C.KOK, sekil=lambda x, y, z_: (x * (1 if z_ > 0 else 1 + 0.32 * z_), y * (1 if z_ > 0 else 1 + 0.32 * z_), z_), seg=50, hal=32)
    boru('tel', [(-0.32, -0.72, t + 2.1), (-0.14, -0.88, t + 2.55), (0, -0.90, t + 2.25), (0.14, -0.88, t + 2.55), (0.32, -0.72, t + 2.1)], (0.06,) * 5, malzeme('tel', '#ff9a2e', 0.4, isima=0.5), C.KOK, n=20, seg=8)


OMUZ.update({'pamuk': [None, None, (3.5, 4.6)], 'alaca': OMUZ['pati'], 'yosun': OMUZ['pati'], 'gofret': [None, None, (3.95, 5.4)], 'gonca': [None, None, (2.55, 4.4)], 'fikir': OMUZ['zipir']})
OMUZ = {t: [v and (round(v[0] + (0.45, 0.35, 0.35)[e], 2), round(v[1] - 0.1, 2)) for e, v in enumerate(L)] for t, L in OMUZ.items()}


# ---------------------------------------------------------------- yumurtalar
YUM = dict(goz=(0.98, 0, 0.62), kz=3.05, k=(2.55, 2.4, 3.3), kol=(1, 0.5))
YR, YZ = 2.55, 3.30                                               # yarıçap, yarı boy


def yumurta_yuzey(a, z):
    """Yumurta: a açısı, z ∈ [-1, 1] → nokta."""
    q = math.sqrt(max(0, 1 - z * z)) * (1 - 0.17 * z)
    return (YR * q * COS(a), YR * q * S(a), YZ * (1 + z))


def zigzag(a):
    return 0.10 + 0.13 * (2 * abs((a * 9 / (2 * PI)) % 1 - 0.5) * 2 - 1)


def yumurta_renk(tur, P):
    x, z, a = P[:, 0], P[:, 2], np.arctan2(P[:, 0], -P[:, 1])
    def d0(h):
        return np.tile(lin(h), (len(P), 1))
    def kat(d, m, h):
        m = np.clip(m, 0, 1)[:, None]
        return d * (1 - m) + lin(h) * m
    ser = lambda v: v / 0.05 + 0.5                                # keskin ama pürüzsüz sınır
    X = a * np.hypot(P[:, 0], P[:, 1])                            # yüzeyde yatay uzaklık (desen kenarda ve tepede ezilmesin)
    if tur == 'pati':
        d = d0('#6fdccf')
        for cx, cz, o in ((-1.35, 4.95, 0.85), (1.2, 5.25, 0.72), (2.35, 2.0, 0.85), (-2.3, 1.55, 0.8), (0, 0.85, 0.72)):
            for dx, dz, q in ((0, -0.12, 0.42), (-0.44, 0.34, 0.17), (-0.16, 0.52, 0.18), (0.16, 0.52, 0.18), (0.44, 0.34, 0.17)):
                d = kat(d, ser(q * o - np.hypot((X - cx - dx * o), (z - cz - dz * o) * 1.0)), '#2c9c97')
        return d
    if tur == 'lokma':
        d = kat(d0('#ffd9a0'), ser(z - (3.35 + 0.0 * a)), '#ffd9a0')
        damla = 4.55 + 0.42 * np.cos(a * 5 + 0.4) + 0.25 * np.cos(a * 8 + 2)
        return kat(d, ser(z - damla), '#ff9cc0')
    if tur == 'boyacik':
        d = d0('#c9adff')
        for k, h in enumerate(GOK[:5]):
            zz = 0.75 + 0.40 * k + 0.16 * np.sin(a * 4)
            d = kat(d, ser(0.20 - np.abs(z - zz)), h)
        for k, h in enumerate(GOK[:5][::-1]):
            zz = 4.55 + 0.38 * k + 0.16 * np.sin(a * 4 + 1)
            d = kat(d, ser(0.19 - np.abs(z - zz)), h)
        return d
    if tur == 'kalemcik':
        d = d0('#8fbdff')
        zg = 0.42 * (np.abs(((a * 7 / PI) % 2) - 1) * 2 - 1)
        d = kat(d, ser(0.30 - np.abs(z - 4.95 - zg * 0.7)), '#fff4d6')
        d = kat(d, ser(0.12 - np.abs(z - 4.95 - zg * 0.7)), '#ffcb3d')
        d = kat(d, ser(0.30 - np.abs(z - 1.25 - zg * 0.7)), '#fff4d6')
        return kat(d, ser(0.12 - np.abs(z - 1.25 - zg * 0.7)), '#ff8a7a')
    if tur == 'filiz':
        d = d0('#a5e07c')
        for cx, cz, ac in ((-1.45, 4.75, 0.6), (1.35, 5.05, -0.5), (2.35, 1.7, 0.7), (-2.35, 1.7, -0.7), (0, 0.85, 1.5), (-0.1, 5.7, 1.3)):
            u = (X - cx) * COS(ac) + (z - cz) * S(ac)
            v = -(X - cx) * S(ac) + (z - cz) * COS(ac)
            en = 0.36 * np.sqrt(np.clip(1 - (u / 0.78) ** 2, 0, 1)) * (1 - 0.35 * u)
            d = kat(d, ser(en - np.abs(v)) * (np.abs(u) < 0.78), '#57ab45')
            d = kat(d, ser(0.035 - np.abs(v)) * (np.abs(u) < 0.62), '#c9f2a4')
        return d
    d = d0('#ffd968')                                             # zipir: yıldız ve bant
    d = kat(d, ser(0.40 - np.abs(z - 5.05)), '#ff7f6e')
    d = kat(d, ser(0.09 - np.abs(z - 5.05)), '#ffffff')
    for cx, cz, o in ((-2.1, 1.5, 0.78), (2.15, 1.8, 0.78), (0, 0.90, 0.66), (0, 5.95, 0.50), (-3.3, 3.5, 0.6), (3.3, 3.6, 0.6)):
        t = np.arctan2(X - cx, z - cz)
        yr = o * (0.50 + 0.50 * np.abs(((t * 5 / (2 * PI)) % 1) * 2 - 1))
        d = kat(d, ser(yr - np.hypot(X - cx, z - cz)), '#ff9d3c')
    return d


def yumurta(tur, poz_, parca=None):
    """parca: None bütün · 'ust' / 'alt' çatlayan kabuğun yarısı."""
    n, m = 220, 150
    V, F = [], []
    for k in range(m + 1):
        z = -COS(PI * k / m)
        for j in range(n):
            V.append(yumurta_yuzey(2 * PI * j / n, z))
    for k in range(m):
        for j in range(n):
            f = (k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j)
            if parca:
                zz = -COS(PI * (k + 0.5) / m)
                if (zz > zigzag(2 * PI * (j + 0.5) / n)) != (parca == 'ust'):
                    continue
            F.append(f)
    me = bpy.data.meshes.new('yumurta')
    me.from_pydata(V, [], F)
    P = np.array(V)
    RK = np.ones((len(V), 4), dtype=np.float32)
    RK[:, :3] = np.clip(yumurta_renk(tur, P), 0, 1)
    me.attributes.new('renk', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', RK.ravel())
    me.validate()
    me.shade_smooth()
    M = bpy.data.materials.get('kabuk')
    if not M:
        M = _deri_mal().copy()
        M.name = 'kabuk'
        q = M.node_tree.nodes['Principled BSDF']
        q.inputs['Roughness'].default_value, q.inputs['Coat Weight'].default_value, q.inputs['Coat Roughness'].default_value = 0.42, 0.35, 0.25
    me.materials.append(M)
    o = bpy.data.objects.new('yumurta', me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = C.KOK
    if parca:
        me.materials.append(malzeme('kabukic', '#fff6e6', 0.8))
        k = o.modifiers.new('k', 'SOLIDIFY')
        k.thickness, k.offset, k.material_offset, k.material_offset_rim = 0.16, -1, 1, 1
    if parca != 'alt':
        if tur == 'filiz':
            t = 2 * YZ
            boru('sap', [(0, 0, t - 0.2), (0.03, 0, t + 0.30), (0, 0, t + 0.62)], (0.11, 0.10, 0.10), malzeme('filsap', '#5fb54a', 0.6), C.KOK, n=8, seg=12)
            for a, bo in ((-58, 0.95), (54, 1.05)):
                yaprak((0, 0, t + 0.50), bo, 0.36, (6, a, 0))
        if tur == 'lokma':
            serpistir_([o], 17, -2.2, 2.2, 5.05, 6.4, 6, 0.13, 0.06)
    if parca:
        return
    Y = Yuz(YUM, {'pati': '#7a4a22', 'lokma': '#6a3a2a', 'boyacik': '#3f62c9', 'kalemcik': '#2f55b0', 'filiz': '#2c6e3f', 'zipir': '#8a5220'}[tur], (-0.86, 0.34), '#ff9aa8')
    Y.bagla(o).kur(poz_ if poz_ in ('ac', 'mutlu') else 'bekle') if poz_ != 'uyu' else None
    if poz_ == 'uyu':                                             # uyuyan göz: aşağı bakan yay
        Y.bagla(o)
        for s in (-1, 1):
            N = [(s * 0.98 + q * 0.50, Y.y(s * 0.98 + q * 0.50, 3.0 - 0.24 * (1 - q * q)) - 0.05, 3.0 - 0.24 * (1 - q * q)) for q in (-1, -0.6, -0.2, 0.2, 0.6, 1)]
            boru('uyku', N, (0.06, 0.09, 0.10, 0.10, 0.09, 0.06), SIYAH(), C.KOK, n=20, seg=10)
        az = Y.az + 0.05
        boru('gulus', [(q * 0.24, Y.y(q * 0.24, az) - 0.05, az - 0.09 * (1 - q * q)) for q in (-1, -0.5, 0, 0.5, 1)], (0.04, 0.055, 0.06, 0.055, 0.04), SIYAH(), C.KOK, n=14, seg=8)
        for s in (-1, 1):
            x, zz = s * 1.62, 2.42
            kure('allik', (x, Y.y(x, zz, 0.06), zz), (0.28, 0.12, 0.19), malzeme('allik#ff9aa8', '#ff9aa8', 0.8, sss=0.1), C.KOK, rot=(0, 0, s * 40), seg=22, hal=14)


# ---------------------------------------------------------------- çekim
TUR = {'pati': pati, 'lokma': lokma, 'boyacik': boyacik, 'kalemcik': kalemcik, 'filiz': filiz, 'zipir': zipir}
ARK = {'pamuk': pamuk, 'alaca': alaca, 'yosun': yosun, 'gofret': gofret, 'gonca': gonca, 'fikir': fikir}
CAPA = {}
PARLAKLIK = 0.16                                     # tüy kendi gölgesiyle koyulur: canavarlar bir tık parlak çekilir


def parlak(f):
    def g():
        v = bpy.context.scene.view_settings
        v.exposure = PARLAKLIK
        f()
        v.exposure = 0
    return g


def pencere(ad, x0, x1, z0, z1, kat=3, tuy=0, egim=EG):
    """Dünyanın yalnız [x0, x1] × [z0, z1] penceresini çeker; tuy > 0 ise kenarlar o kadar piksel erir (yüz yaması)."""
    c = COS(math.radians(egim))
    x0, x1, z0, z1 = math.floor(x0 * 10), math.ceil(x1 * 10), math.floor(z0 * 10 * c), math.ceil(z1 * 10 * c)
    cekim(ad, x1 - x0, z1 - z0, -x0, z1, kat, egim)
    if tuy:
        yol = os.path.join(arguman('cikis'), ad + '.png')
        im = bpy.data.images.load(yol)
        w, h = im.size
        px = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(px)
        px = px.reshape(h, w, 4)
        n = tuy * kat
        ex = np.clip((np.minimum(np.arange(w), w - 1 - np.arange(w)) + 0.5) / n, 0, 1)
        ey = np.clip((np.minimum(np.arange(h), h - 1 - np.arange(h)) + 0.5) / n, 0, 1)
        m = np.minimum.outer(ey, ex)
        px[:, :, 3] *= m * m * (3 - 2 * m)
        im.pixels.foreach_set(px.ravel())
        im.filepath_raw, im.file_format = yol, 'PNG'
        im.save()
        bpy.data.images.remove(im)


def canavar(tur, e, poz_):
    """poz: '' tam gövde (kolsuz) · ac: açık ağız yaması · mutlu: gülen yüz yaması · kol: sol kol · kucuk: kollu tek resim (oyunda kullanılmaz, albümü kod birleştirir; kart ve afiş için)"""
    ad = f'kucuk_{tur}_{e}' if poz_ == 'kucuk' else f'{tur}_{e}' + (f'_{poz_}' if poz_ else '')
    kur = {**TUR, **ARK}[tur]

    def f():
        Yuz.son = None
        kur(e, '' if poz_ == 'kucuk' else poz_)
        g, y = KARE[e]
        Y = Yuz.son
        if poz_ == 'kucuk':
            kol_tak(tur, e, lambda: kur(e, 'kol'), 24)
            cekim(ad, g + 24, y, g / 2 + 12, y - TAVAN, (1.9, 1.5, 1.25)[e], EG)
        elif not poz_:
            cekim(ad, g, y, g / 2, y - TAVAN, 3, EG)
            CAPA[ad] = [*OMUZ[tur][e], round(Y.az, 2), round(Y.gz, 2)]
        elif poz_ == 'kol':
            u, r = kol_kur.son
            pencere(ad, -r * 2.1, r * 2.1, -u - r * 2.4, r * 1.9)
        elif poz_ == 'mutlu':
            gx, _, gr = Y.i['goz']
            pencere(ad, -gx - gr * 1.60, gx + gr * 1.60, Y.az - Y.agz[1] * 2.3, Y.gz + gr * 1.6, 3, 3)
        else:
            ar = Y.agz[1]
            pencere(ad, -ar * 2.7, ar * 2.7, Y.az - ar * 3.0, Y.az + ar * 1.35, 3, 2)
    return ad, parlak(f)


def yum(tur, poz_):
    ad = f'yum_{tur}' + (f'_{poz_}' if poz_ else '')

    def f():
        if poz_ in ('ust', 'alt'):
            yumurta(tur, '', poz_)
            return cekim(ad, 64, 84, 32, 77, 3, EG)
        yumurta(tur, poz_)
        if not poz_:
            return cekim(ad, 64, 84, 32, 77, 3, EG)
        pencere(ad, -2.15, 2.15, 1.35, 4.05, 3, 2)
    return ad, f


# ---------------------------------------------------------------- odalar (600 × 320; dik telefonda yalnız ortadaki 364 px görünür)
OE, ARKA = 14, 24.0                                               # oda kamerası, arka duvarın y'si
ODA = {   # duvar, duvar deseni, lambri, vurgu, halı, halı kenarı, zemin
    'animals': ('#c9efe0', '#b3e5d1', '#8fd9c4', '#2fb5a6', '#ffb9c6', '#ff8fa6', '#e8b684'),
    'food': ('#ffe9b8', '#ffdc97', '#ffd38f', '#ff8fb1', '#ffd3df', '#ff8fb1', '#e2a56c'),
    'colors': ('#ffd9e3', '#ffc6d6', '#ffc0d3', '#9b6bf2', '#dcd0ff', '#a98bf5', '#e8bd8f'),
    'school': ('#cfe6ff', '#b9d9fb', '#9cc6f5', '#4c8df0', '#ffe7a6', '#ffc64a', '#dda873'),
    'nature': ('#ddf0c2', '#cbe6a7', '#a9d47e', '#6fb83f', '#c8efb0', '#7cc24b', '#cf9a66'),
    'body': ('#e4dbff', '#d3c6fb', '#bba9f3', '#ffb52e', '#bfe3ff', '#6fb4f5', '#e6b887'),
    'cati': ('#f6cfe6', '#efb9da', '#d98fc0', '#ff7aa8', '#ffe3a0', '#ffc14d', '#c98f62'),
}
BZ = lambda: malzeme('dograma', '#fffaf2', 0.5)
AHS = lambda: malzeme('raf', '#c98a55', 0.6, gurultu=0.10, gurultu_olcek=1.4)


def daire(r, n=40, x=0, z=0, rz=None):
    return [(x + r * COS(2 * PI * k / n), z + (rz or r) * S(2 * PI * k / n)) for k in range(n)]


def kemerli(g, z0, z1, n=16):
    """Altı düz, üstü yarım daire: yarı genişlik g, tepesi z1."""
    return [(-g, z0), (g, z0)] + [(g * COS(PI * k / n), z1 - g + g * S(PI * k / n)) for k in range(n + 1)]


def torna(ad, profil, mal, yer, n=56, eb=None):
    """(yarıçap, z) profilini dikey eksende döndürür (kova, kavanoz, pasta, saksı); uçları düz kapanır."""
    v = [(q * COS(2 * PI * k / n), q * S(2 * PI * k / n), z) for q, z in profil for k in range(n)]
    f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(profil) - 1) for k in range(n)]
    f += [tuple(range(n - 1, -1, -1)), tuple((len(profil) - 1) * n + k for k in range(n))]
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    return o


def tambur(r, b, p=0.25):
    """Köşeleri yumuşak silindir profili."""
    return [(r - p, 0), (r - 0.29 * p, 0.29 * p), (r, p), (r, b - p), (r - 0.29 * p, b - 0.29 * p), (r - p, b)]


def desen_(tur, x, z, m, d):
    y = ARKA - 0.05
    if tur == 'animals':
        for dx, dz, q in ((0, -0.2, 0.62), (-0.72, 0.42, 0.26), (-0.26, 0.78, 0.28), (0.26, 0.78, 0.28), (0.72, 0.42, 0.26)):
            levha('desen', daire(q, 18, x + dx, z + dz), 0.1, m, d, y=y, pah=0.02)
    elif tur == 'food':
        for k in (0, 1):
            levha('desen', daire(0.55, 18, x - 0.55 + 1.1 * k, z - 0.4 * (1 - k)), 0.1, m, d, y=y, pah=0.02)
        boru('desen', [(x - 0.5, y, z), (x + 0.1, y, z + 1.3), (x + 0.6, y, z + 0.4)], (0.07,) * 3, m, d, n=10, seg=6)
    elif tur == 'colors':
        w = [(1 + 0.16 * S(3 * a + x) + 0.13 * S(5 * a + 2 * x + z)) for a in (2 * PI * k / 30 for k in range(30))]
        levha('desen', [(x + 0.95 * w[k] * COS(2 * PI * k / 30), z + 0.95 * w[k] * S(2 * PI * k / 30)) for k in range(30)], 0.1, m, d, y=y, pah=0.02)
    elif tur == 'school':
        levha('desen', [(x - 0.22, z - 0.7), (x, z - 1.15), (x + 0.22, z - 0.7), (x + 0.22, z + 0.9), (x - 0.22, z + 0.9)], 0.1, m, d, y=y, pah=0.02)
    elif tur == 'nature':
        levha('desen', [(x + 0.55 * S(PI * k / 12) * (1 if k <= 12 else -1) * (1 if k <= 12 else -1), z - 1.0 + 2.0 * (k / 12 if k <= 12 else 2 - k / 12)) if k <= 12 else (x - 0.55 * S(PI * (k - 12) / 12), z + 1.0 - 2.0 * (k - 12) / 12) for k in range(24)], 0.1, m, d, y=y, pah=0.02)
    else:
        P = [((0.95 if k % 2 == 0 else 0.45) * COS(PI / 2 + PI * k / 5), (0.95 if k % 2 == 0 else 0.45) * S(PI / 2 + PI * k / 5)) for k in range(10)]
        levha('desen', [(x + a, z + b) for a, b in P], 0.1, m, d, y=y, pah=0.02)


def pencere_oda(x, z0, g, h, perde, yuvar=False):
    """Akşam göğü görünen kemerli pencere, iki yanda perde."""
    y = ARKA - 0.1
    d = bos('pencere', C.KOK, (x, 0, 0))
    ic = daire(g, 44, 0, z0 + g) if yuvar else kemerli(g, z0, z0 + h)
    dis = daire(g + 0.75, 44, 0, z0 + g) if yuvar else kemerli(g + 0.75, z0 - 0.6, z0 + h + 0.75)
    levha('cam', dis, 0.5, BZ(), d, y=y - 0.1, pah=0.18)
    levha('cam', ic, 0.3, malzeme('gok%d' % yuvar, '#ff9d8c', 1.0, r2='#4a5fc4', eksen='y', aralik=(z0, z0 + (2 * g if yuvar else h) * 0.95), isima=0.10), d, y=y - 0.42, pah=0.02)
    for qx, qz, r in ((-0.45, 0.80, 0.16), (0.30, 0.70, 0.12), (-0.1, 0.55, 0.10), (0.55, 0.48, 0.13)):
        levha('yildizcik', daire(r, 12, qx * g, z0 + (2 * g if yuvar else h) * qz), 0.1, malzeme('yildizcik', '#fffbe0', 0.5, isima=0.9), d, y=y - 0.62, pah=0.01)
    if yuvar:
        kure('ay', (0.35 * g, y - 0.7, z0 + 1.25 * g), (1.3, 0.2, 1.3), malzeme('oday', '#fff2b8', 0.6, isima=0.6), d, seg=30, hal=20)
    if not yuvar:
        kure('tepe', (-0.5 * g, y - 0.55, z0 - 0.2), (0.9 * g, 0.12, 0.26 * (2 * g if yuvar else h)), malzeme('tepe', '#8fbf9a', 0.9), d, sekil=lambda a, b, c: (a, b, max(c, 0)))
    kutu('dikey', (0, y - 0.72, z0 + (g if yuvar else h / 2)), (0.36, 0.3, 2 * g if yuvar else h), BZ(), d, pah=0.1)
    kutu('yatay', (0, y - 0.68, z0 + (g if yuvar else h * 0.52)), (2 * g, 0.3, 0.36), BZ(), d, pah=0.1)
    if yuvar:
        return
    kutu('esik', (0, y - 1.0, z0 - 0.5), (2 * g + 3.0, 1.8, 0.7), BZ(), d, pah=0.2)
    PR = malzeme('perde' + perde, perde, 0.85, sss=0.1)
    for q in (-1, 1):
        for k in range(4):                                        # büzgülü perde: yan yana yumuşak kıvrımlar
            u = k / 3
            boru('perde', [(q * (g + 0.6 - 1.7 * u), y - 1.3, z0 + h + 1.6), (q * (g + 0.7 - 1.3 * u), y - 1.5, z0 + h * 0.62), (q * (g + 1.25 - 0.45 * u), y - 1.5, z0 + h * 0.34), (q * (g + 1.2 - 0.9 * u), y - 1.4, z0 - 1.6)], (0.50, 0.55, 0.30, 0.55), PR, d, n=26, seg=14)
        kure('kordon', (q * (g + 1.05), y - 1.75, z0 + h * 0.34), (0.95, 0.5, 0.32), malzeme('kordon', '#ffd36b', 0.5), d, seg=24, hal=14)
    boru('korniş', [(-g - 2.2, y - 1.3, z0 + h + 1.7), (0, y - 1.3, z0 + h + 1.7), (g + 2.2, y - 1.3, z0 + h + 1.7)], (0.2,) * 3, AHS(), d, n=6, seg=12)
    for q in (-1, 1):
        kure('top', (q * (g + 2.3), y - 1.3, z0 + h + 1.7), 0.42, malzeme('kordon', '#ffd36b', 0.5), d, seg=20, hal=14)


def raf(x, z, g):
    kutu('raf', (x, ARKA - 1.3, z), (g, 2.4, 0.55), AHS(), pah=0.18)
    for q in (-1, 1):
        kutu('ayak', (x + q * (g / 2 - 1), ARKA - 0.7, z - 0.75), (0.4, 1.2, 1.1), AHS(), pah=0.12)


def saksi_(x, y, z, o, r, tur=0):
    torna('saksi', [(q * o, w * o) for q, w in ((0.62, 0), (0.72, 0.06), (1.0, 1.35), (1.22, 1.38), (1.24, 1.75), (1.02, 1.78), (0.95, 1.55))], malzeme('saksi' + r, r, 0.6), (x, y, z))
    if tur == 0:
        for k in range(9):
            a = 40 * k
            yaprak((x, y, z + 1.5 * o), (2.6 + 0.5 * (k % 3)) * o, 0.55 * o, (28 - 18 * (k % 3), 0, a), '#4fae52', '#a2e27c', kivrik=0.5)
    else:
        kaynastir('top', [(x, y, z + 2.7 * o, 1.35 * o), (x - 0.8 * o, y, z + 2.2 * o, 0.9 * o), (x + 0.8 * o, y, z + 2.3 * o, 0.9 * o)], malzeme('topyap', '#6cc05a', 0.8, r2='#a8e07c', aralik=(z, z + 4 * o)), aralik=0.12, yumusat=3)


def oda_esya(tur):
    y = ARKA
    if tur == 'animals':
        for x, z, r, h in ((10.6, 21.3, 2.3, '#ff9db0'), (15.6, 17.8, 1.8, '#ffd36b')):     # pati resimli çerçeveler
            levha('cer', daire(r + 0.45, 40, x, z), 0.6, BZ(), y=y - 0.4, pah=0.15)
            levha('res', daire(r, 40, x, z), 0.3, malzeme('res' + h, h, 0.8), y=y - 0.75, pah=0.03)
            for dx, dz, q in ((0, -0.22, 0.42), (-0.52, 0.24, 0.19), (-0.19, 0.50, 0.20), (0.19, 0.50, 0.20), (0.52, 0.24, 0.19)):
                kure('pat', (x + dx * r, y - 0.95, z + dz * r), (q * r, 0.12, q * r), BZ(), C.KOK, seg=22, hal=12)
        kaynastir('minder', [(24.5 + 3.2 * COS(k * PI / 7), 15 + 2.6 * S(k * PI / 7), 0.9, 1.15) for k in range(14)], malzeme('minder', '#ff9fb2', 0.9), aralik=0.16, yumusat=5)
        kure('minderic', (24.5, 15, 0.6), (3.2, 2.6, 0.7), malzeme('minderic', '#fff0e2', 0.9), C.KOK)
        torna('direk', tambur(0.85, 11), malzeme('ip', '#e9cfa3', 0.95), (-25.5, 17, 0))
        for k in range(16):
            torna('sarim', [(0.85, 0), (0.98, 0.14), (0.98, 0.36), (0.85, 0.5)], malzeme('ip2', '#f3ddb6', 0.95), (-25.5, 17, 0.7 + 0.64 * k), 30)
        for zz, r in ((0.35, 3.4), (11.2, 3.0)):
            kure('tabla', (-25.5, 17, zz), (r, r * 0.8, 0.55), malzeme('tabla', '#38bdb1', 0.9), C.KOK)
        kure('yumak', (-22.2, 9.0, 1.2), 1.25, malzeme('yumak', '#ff8a7a', 0.9), C.KOK)
    elif tur == 'food':
        raf(12.8, 17.2, 11)
        for x, h, b in ((8.8, '#ff9d9d', 2.5), (11.4, '#ffd36b', 3.0), (14.0, '#9fdc8e', 2.5)):    # kavanozlar
            torna('kav', tambur(1.08, b, 0.3), malzeme('kav' + h, h, 0.2, kaplama=0.8), (x, y - 1.4, 17.5))
            torna('kapak', tambur(0.92, 0.75, 0.15), BZ(), (x, y - 1.4, 17.45 + b))
            kure('etiket', (x, y - 2.45, 17.5 + b / 2), (0.5, 0.1, 0.5), BZ(), C.KOK, seg=20, hal=12)
        kure('kase', (17.0, y - 1.4, 18.6), (1.3, 1.0, 1.1), malzeme('kase', '#7fdcd2', 0.4, kaplama=0.5), C.KOK, sekil=lambda a, b, c: (a, b, min(c, 0.0)))
        for k, h in enumerate(('#ff8a5a', '#ffd34f', '#f0506a')):
            kure('mey', (16.4 + 0.6 * k, y - 1.5, 18.9 + 0.25 * (k == 1)), 0.62, malzeme('mey' + h, h, 0.4, kaplama=0.3), C.KOK, seg=20, hal=14)
        for q in (-1, 1):                                         # pastalı tezgâh
            kutu('dolap', (24.6 + q * 2.6, 18, 3.6), (5.1, 6, 7.2), malzeme('dolap', '#fff3e2', 0.6), pah=0.3)
            kure('kulp', (24.6 + q * 0.7, 14.8, 4.4), 0.32, malzeme('kordon', '#ffd36b', 0.5), C.KOK, seg=16, hal=10)
        kutu('tezgah', (24.6, 17.8, 7.5), (11.2, 6.8, 0.7), malzeme('tezgah', '#ff9fbd', 0.4, kaplama=0.3), pah=0.25)
        torna('tabak', [(1.2, 0), (0.5, 0.2), (0.5, 0.9), (3.1, 1.05), (3.15, 1.25), (0.2, 1.25)], BZ(), (24.6, 17, 7.8))
        for zz, r, b, h, h2 in ((9.05, 2.6, 1.7, '#ffb3cb', '#fffaf0'), (10.75, 1.75, 1.5, '#fffaf0', '#ff9cc0')):
            torna('pasta', tambur(r, b, 0.3), malzeme('pasta' + h, h, 0.5, sss=0.1), (24.6, 17, zz))
            for k in range(14):
                a = 2 * PI * k / 14
                kure('krema', (24.6 + (r - 0.1) * COS(a), 17 + (r - 0.1) * S(a), zz + b), 0.40, malzeme('pasta' + h2, h2, 0.5, sss=0.1), C.KOK, seg=16, hal=10)
        kure('kiraz', (24.6, 17, 12.7), 0.6, malzeme('kiraz', '#ee3f5c', 0.25, kaplama=0.8), C.KOK, seg=20, hal=14)
        saksi_(-25.5, 16, 0, 1.7, '#ff9fbd', 1)
    elif tur == 'colors':
        for q in (-1, 1):                                         # şövale: gökkuşaklı tablo
            boru('ayak', [(12.8 + q * 3.3, 18, 0), (12.8 + q * 1.4, 18.6, 12), (12.8 + q * 0.4, 19, 19.5)], (0.38,) * 3, AHS(), C.KOK, n=6, seg=12)
        kutu('tablo', (12.8, 17.4, 12.6), (9.6, 0.6, 8.4), BZ(), pah=0.15)
        kutu('sovale', (12.8, 17.0, 8.0), (10.4, 1.4, 0.6), AHS(), pah=0.15)
        for k, h in enumerate(GOK):
            r = 3.6 - 0.44 * k
            boru('kusak', [(12.8 + r * COS(PI * q / 10), 16.95, 10.0 + r * S(PI * q / 10)) for q in range(11)], [0.24] * 11, malzeme('kusak' + h, h, 0.6), C.KOK, n=40, seg=8)
        for q in (-1, 1):
            kaynastir('bulutcuk', [(12.8 + q * 2.6 + dx, 16.9, 9.9 + dz, r_) for dx, dz, r_ in ((-0.7, 0, 0.5), (0, 0.25, 0.65), (0.7, 0, 0.5))], BZ(), aralik=0.08, yumusat=3)
        for k, (x, h) in enumerate(((21.8, '#ff8a8a'), (24.6, '#ffd34f'), (27.3, '#7cc8ff'))):
            yy, b = 16 - 2.5 * (k == 1), 2.6
            b = 3.0
            torna('kova', [(1.15, 0), (1.25, 0.1), (1.50, b), (1.62, b + 0.05), (1.62, b + 0.25), (1.42, b + 0.25), (1.38, b - 0.1)], malzeme('kova', '#eef2f8', 0.35, kaplama=0.3), (x, yy, 0))
            torna('boya', [(1.40, 0), (1.40, 0.12)], malzeme('boya' + h, h, 0.25, kaplama=0.6), (x, yy, b))
            for w, u in ((-0.75, 1.0), (-0.1, 1.5), (0.6, 0.8)):          # kenardan akan boya
                kure('damla', (x + w, yy - math.sqrt(1.55 ** 2 - w * w), b + 0.1 - u * 0.5), (0.30, 0.16, u * 0.72), malzeme('boya' + h, h, 0.25, kaplama=0.6), C.KOK, seg=16, hal=10)
        raf(-24.5, 15.5, 8.5)
        for k, h in enumerate(GOK[:5]):
            torna('boyakutu', tambur(0.66, 1.9, 0.15), malzeme('kusak' + h, h, 0.6), (-27.4 + 1.5 * k, y - 1.4, 15.8), 30)
            torna('kapak', tambur(0.42, 0.6, 0.1), BZ(), (-27.4 + 1.5 * k, y - 1.4, 17.7), 24)
        saksi_(-25.5, 16, 0, 1.5, '#9b6bf2', 0)
    elif tur == 'school':
        kutu('tahta', (13.0, y - 0.6, 17.4), (11.4, 0.8, 9.0), AHS(), pah=0.3)
        kutu('tahta2', (13.0, y - 1.05, 17.4), (10.2, 0.3, 7.8), malzeme('karatahta', '#3f8a74', 0.9), pah=0.1)
        T = malzeme('tebesir', '#fdfdf6', 0.9)
        ciz = lambda P, r=0.16: boru('tebesir', [(13 + a, y - 1.28, 17.4 + b) for a, b in P], [r] * len(P), T, C.KOK, n=max(12, 5 * len(P)), seg=8)
        ciz([(-3.6 + 0.85 * COS(2 * PI * k / 14), 1.6 + 0.85 * S(2 * PI * k / 14)) for k in range(15)])      # güneş
        for k in range(8):
            a = 2 * PI * k / 8
            ciz([(-3.6 + 1.2 * COS(a), 1.6 + 1.2 * S(a)), (-3.6 + 1.65 * COS(a), 1.6 + 1.65 * S(a))], 0.13)
        for P in ([(-0.6, -2.4), (-0.6, 0.2)], [(-0.6, 0.2), (1.3, 1.9)], [(1.3, 1.9), (3.2, 0.2)], [(3.2, 0.2), (3.2, -2.4)], [(-0.9, -2.4), (3.6, -2.4)], [(0.8, -2.4), (0.8, -0.9)], [(0.8, -0.9), (1.8, -0.9)], [(1.8, -0.9), (1.8, -2.4)]):
            ciz(P)
        for x in (-3.9, -2.7):                                    # çiçekler
            ciz([(x, -2.4), (x, -1.2)], 0.12)
            ciz([(x + 0.42 * COS(2 * PI * k / 10), -0.85 + 0.42 * S(2 * PI * k / 10)) for k in range(11)], 0.12)
        kutu('oluk', (13.0, y - 1.5, 12.6), (10.6, 1.4, 0.4), AHS(), pah=0.12)
        for x, h in ((10.4, '#ff9d9d'), (11.8, '#fffdf4'), (13.2, '#8fd0ff')):
            boru('tb', [(x, y - 1.7, 13.0), (x + 0.5, y - 1.7, 13.0), (x + 1.0, y - 1.7, 13.0)], (0.2,) * 3, malzeme('tb' + h, h, 0.9), C.KOK, n=4, seg=10)
        for z in (6.0, 12.5, 18.5):                               # kitaplık
            kutu('kr', (-25.2, 21.5, z), (8.6, 4.4, 0.6), AHS(), pah=0.15)
        for q in (-1, 1):
            kutu('kr', (-25.2 + q * 4.3, 21.5, 9.6), (0.6, 4.4, 19.0), AHS(), pah=0.15)
        kutu('kr', (-25.2, 23.6, 9.6), (8.6, 0.4, 18.6), malzeme('krarka', '#a86f42', 0.8), pah=0.05)
        rnd = random.Random(4)
        for z in (0.3, 6.3, 12.8):
            x = -28.9
            while x < -22.6:
                g, b = rnd.uniform(0.7, 1.15), rnd.uniform(3.6, 4.9)
                h = rnd.choice(('#ff8a7a', '#ffd34f', '#7cc8ff', '#9fdc8e', '#c4a8ff', '#ffb0cb'))
                kutu('kitap', (x + g / 2, 20.6, z + b / 2), (g - 0.08, 3.0, b), malzeme('ktp' + h, h, 0.6), pah=0.12)
                x += g
        kutu('masa', (24.8, 15, 5.2), (9.4, 6, 0.8), malzeme('masa', '#ffd98f', 0.5), pah=0.25)
        for q in (-1, 1):
            for w in (-2, 2):
                boru('bacak', [(24.8 + q * 3.9, 15 + w, 0), (24.8 + q * 3.7, 15 + w, 2.5), (24.8 + q * 3.5, 15 + w, 5)], (0.35, 0.4, 0.42), BZ(), C.KOK, n=5, seg=12)
        kure('elma', (26.8, 14.5, 6.5), 0.95, malzeme('kiraz', '#ee3f5c', 0.25, kaplama=0.8), C.KOK, seg=26, hal=18)
        kutu('defter', (23.4, 14, 5.9), (3.4, 2.6, 0.5), malzeme('kusak#7cc8ff', '#7cc8ff', 0.6), pah=0.12, rot=(0, 0, 14))
    elif tur == 'nature':
        G = malzeme('govde', '#b07d52', 0.85, gurultu=0.15, gurultu_olcek=1.2)
        boru('agac', [(17.2, 19, -0.3), (16.2, 19, 5), (15.6, 19.5, 12), (14.6, 20, 20), (13.6, 20, 27)], (2.1, 1.35, 1.15, 0.95, 0.7), G, C.KOK, n=40, seg=26)
        boru('dal', [(15.6, 19.4, 13), (12.5, 18.4, 15.6), (9.6, 17.8, 16.3)], (0.7, 0.5, 0.25), G, C.KOK, n=16, seg=14)
        YP = malzeme('tac', '#6cbf54', 0.85, r2='#a6e077', aralik=(15, 31))
        kaynastir('tac', [(13.5, 19, 28.5, 5.2), (19.5, 19, 27.5, 5.0), (8.6, 19, 29, 4.0), (24.8, 19, 29, 4.4), (17, 17.4, 25.6, 3.6)], YP, aralik=0.28, yumusat=4)
        kaynastir('tac', [(9.4, 17.6, 16.8, 1.5), (8.2, 17.6, 16.3, 1.0), (10.6, 17.6, 17.3, 1.1)], YP, aralik=0.14, yumusat=3)
        for x, z in ((11, 26.2), (15.2, 23.4), (20.4, 24.8), (7.8, 26.8), (24, 26.6)):
            kure('meyve', (x, 14.4 if x > 9 else 15.6, z), 0.75, malzeme('meyve', '#ff7f6e', 0.35, kaplama=0.5), C.KOK, seg=22, hal=14)
        kaynastir('kus', [(9.2, 16.6, 18.9, 0.75), (9.0, 16.4, 19.7, 0.52)], malzeme('kus', '#7cc8ff', 0.7), aralik=0.08, yumusat=3)
        for q in (-0.2, 0.2):
            kure('kg', (9.0 + q, 15.92, 19.8), 0.09, SIYAH(), C.KOK, seg=10, hal=8)
        kure('gaga', (9.0, 15.8, 19.62), (0.12, 0.22, 0.10), malzeme('gaga', '#ffb52e', 0.5), C.KOK, seg=12, hal=8)
        for x, yy, o in ((-24.8, 15, 1.5), (-20.9, 18.5, 0.9), (25.6, 13, 1.1)):          # mantar tabureler
            torna('ms', [(1.15 * o, 0), (0.95 * o, 0.7 * o), (0.85 * o, 1.6 * o), (1.0 * o, 2.7 * o)], malzeme('msap', '#fff3dc', 0.7), (x, yy, 0))
            kure('mk', (x, yy, 2.4 * o), (2.7 * o, 2.4 * o, 1.7 * o), malzeme('mkap', '#ff7b6b', 0.35, kaplama=0.5), C.KOK, sekil=lambda a, b, c: (a, b, c if c > 0 else c * 0.2), seg=50, hal=30)
            for a, w in ((-95, 0.35), (-55, 0.62), (-135, 0.65), (-20, 0.3), (-160, 0.28), (-90, 0.86)):
                q = math.sqrt(1 - w * w)
                kure('mb', (x + 2.7 * o * q * COS(math.radians(a)), yy + 2.4 * o * q * S(math.radians(a)), 2.4 * o + 1.7 * o * w), (0.42 * o, 0.22 * o, 0.34 * o), malzeme('mbenek', '#fff8ea', 0.6), C.KOK, seg=16, hal=10)
        for k in range(7):                                        # tavandan sarkan sarmaşık
            x = -28 + 3.1 * k
            b = 3.2 + 2.2 * abs(S(k * 1.7))
            boru('sarmasik', [(x, y - 1, 32), (x + 0.3, y - 1.2, 32 - b * 0.5), (x, y - 1.2, 32 - b)], (0.12, 0.1, 0.06), malzeme('filsap', '#5fb54a', 0.6), C.KOK, n=8, seg=8)
            for q in range(4):
                yaprak((x + 0.1, y - 1.3, 32 - b * (0.3 + 0.22 * q)), 1.25, 0.42, (10, 125 if q % 2 else -125, 0), '#58b04c', '#a4e07a')
    elif tur == 'body':
        for q in (-1, 1):                                         # tırmanma parmaklığı
            kutu('direk', (12.9 + q * 4.6, y - 1.2, 13.4), (0.9, 1.6, 21), BZ(), pah=0.25)
        for k in range(8):
            boru('cubuk', [(8.3, y - 1.9, 4.6 + 2.6 * k), (12.9, y - 1.9, 4.6 + 2.6 * k), (17.5, y - 1.9, 4.6 + 2.6 * k)], (0.36,) * 3, malzeme('kusak' + GOK[k % 6], GOK[k % 6], 0.6), C.KOK, n=6, seg=14)
        for x, z, r, h in ((-25.6, 20.5, 3.4, '#ff8a7a'), (-24.4, 17.4, 2.5, '#5fb8f5')):     # çemberler
            boru('cember', [(x + r * COS(2 * PI * k / 24), y - 0.8, z + r * S(2 * PI * k / 24)) for k in range(25)], [0.34] * 25, malzeme('cember' + h, h, 0.4, kaplama=0.4), C.KOK, n=70, seg=12)
        kutu('minder', (24.8, 16, 0.8), (9.5, 8, 1.6), malzeme('spormin', '#6fb4f5', 0.8), pah=0.5)
        kutu('minder', (24.8, 16, 2.4), (9.5, 8, 1.6), malzeme('spormin2', '#ffc64a', 0.8), pah=0.5)
        kure('top', (-24.6, 14, 2.5), 2.5, malzeme('ptop', '#ff9db5', 0.4, kaplama=0.4), C.KOK, seg=50, hal=32)
        for w in (-0.45, 0.0, 0.45):
            q = math.sqrt(1 - w * w)
            boru('serit', [(-24.6 + 2.52 * q * COS(2 * PI * k / 24), 14 + 2.52 * q * S(2 * PI * k / 24), 2.5 + 2.52 * w) for k in range(25)], [0.12] * 25, malzeme('serit', '#ffd9e4', 0.5), C.KOK, n=60, seg=8)
    else:                                                         # çatı katı: parti odası; kapıdan yeni arkadaş girer
        for q in (-1, 1):
            kutu('kiris', (q * 24.5, ARKA - 1.5, 22), (1.5, 3, 34), AHS(), pah=0.35, rot=(0, -q * 38, 0))
        d = bos('kapi', C.KOK, (14.6, 0, 0))
        levha('kasa', kemerli(5.4, 0, 19.4), 1.0, BZ(), d, y=y - 0.3, pah=0.25)
        levha('ic', kemerli(4.5, 0, 18.4), 0.4, malzeme('kapiisik', '#ffb46a', 0.9, r2='#ffe9a6', eksen='y', aralik=(0, 17), isima=0.45), d, y=y - 0.8, pah=0.02)
        for q in range(7):                                        # ponpon perde
            x = -3.9 + 1.3 * q
            b = 4.0 + 3.0 * abs(q - 3) / 3 * abs(q - 3) / 3 * 2.2
            for w in range(int(b / 1.15)):
                kure('ponpon', (x, y - 1.6, 17.6 - (0.9 if abs(q - 3) > 1 else 0) - (2.0 if abs(q - 3) > 2 else 0) - 1.15 * w), 0.50, malzeme('kusak' + GOK[(q + w) % 6], GOK[(q + w) % 6], 0.6), d, seg=18, hal=12)
        kalp((14.6, y - 1.4, 21.4), 1.5, '#ff6088')
        for k in range(15):                                       # bayraklar
            u = k / 14
            x, z = -20 + 27 * u, 28.4 - 9.5 * u * (1 - u)
            h = GOK[k % 6]
            levha('bayrak', [(x - 0.85, z), (x + 0.85, z), (x, z - 2.0)], 0.14, malzeme('kusak' + h, h, 0.6), y=y - 1.4, pah=0.04)
        boru('ip', [(-20 + 27 * u / 10, y - 1.4, 28.45 - 9.5 * u / 10 * (1 - u / 10)) for u in range(11)], [0.09] * 11, BZ(), C.KOK, n=40, seg=8)
        for x, yy, g, b, h, h2 in ((-24.2, 16, 5.0, 4.4, '#7cc8ff', '#fff3c4'), (-20.0, 13.5, 3.4, 3.0, '#ff9db5', '#ffffff'), (-24.0, 16, 3.4, 3.0, '#ffd34f', '#ff7aa8')):  # armağanlar
            z = 4.4 if h == '#ffd34f' else 0
            kutu('hediye', (x, yy, z + b / 2), (g, g, b), malzeme('hed' + h, h, 0.6), pah=0.3)
            kutu('serit', (x, yy, z + b / 2), (0.8, g + 0.1, b + 0.1), malzeme('hed2' + h2, h2, 0.5), pah=0.12)
            for q in (-1, 1):
                kure('fiyonk', (x + q * 0.75, yy, z + b + 0.5), (0.85, 0.4, 0.5), malzeme('hed2' + h2, h2, 0.5), C.KOK, rot=(0, -q * 24, 0), seg=22, hal=14)


def oda(tur, kat, ad):
    def f():
        D, D2, L, V, H, HK, Z = ODA[tur]
        y = ARKA
        kutu('duvar', (0, y + 0.6, 17), (66, 1.2, 40), malzeme('duv' + D, D, 0.95), pah=0.05)
        DM = malzeme('des' + D2, D2, 0.95)
        d = bos('d', C.KOK)
        for r in range(6):
            for k in range(-7, 8):
                desen_(tur, k * 5.0 + (2.5 if r % 2 else 0), 9.8 + 4.1 * r, DM, d)
        LM = malzeme('lam' + L, L, 0.75)
        for k in range(-14, 15):                                  # lambri
            kutu('lambri', (k * 2.3, y - 0.15, 3.2), (2.24, 0.6, 6.4), LM, pah=0.16)
        kutu('kusak', (0, y - 0.35, 6.7), (66, 1.0, 0.75), BZ(), pah=0.22)
        kutu('supurgelik', (0, y - 0.35, 0.5), (66, 1.0, 1.2), BZ(), pah=0.22)
        kutu('tavan', (0, y - 0.4, 31.9), (66, 1.4, 1.5), BZ(), pah=0.35)
        for k in range(-9, 10):                                   # döşeme
            a = lin(Z) * (0.94 + 0.10 * ((k * 7) % 3) / 2)
            m = malzeme('par%s%d' % (Z, (k * 7) % 3), Z, 0.55, kaplama=0.12, gurultu=0.06, gurultu_olcek=0.9)
            m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.35
            kutu('par', (k * 3.6, 9, -0.5 - 0.02 * ((k * 7) % 3)), (3.56, 32, 1.0), m, pah=0.10)
        for r, ry, h, zz in ((13.4, 8.6, HK, 0.10), (12.0, 7.5, H, 0.18), (8.6, 5.3, HK, 0.24), (8.0, 4.8, H, 0.30)):
            kure('hali', (0, 7.5, 0.02), (r, ry, zz), malzeme('hali' + h, h, 0.95), C.KOK, seg=90, hal=20)
        if tur == 'cati':
            pencere_oda(-12.4, 12.2, 4.4, 0, V, True)
        else:
            pencere_oda(-12.3, 11.4, 4.3, 13.2, V)
        oda_esya(tur)
        cekim(ad, 600, 320, 300, 310, kat, OE)
    return ad, f


# ---------------------------------------------------------------- bebek evi (oda yerleri delik: arkasına oda resmi gelir)
EVT = 1.5                                                         # duvar kalınlığı
EV = {'ev_yatay': (3, 2, 30.0, 19.0, 108, 68), 'ev_dik': (2, 3, 30.0, 26.4, 74, 109)}   # sütun, kat, oda gen, oda yük, resim gen, resim yük (birim)


def ev(ad, kat):
    su, ka, og, oy, gen, yuk = EV[ad]

    def f():
        W, H = su * og + (su + 1) * EVT, ka * oy + (ka + 1) * EVT
        E1, E2 = malzeme('cerceve', '#8a56a0', 0.55, kaplama=0.15), malzeme('cerceve2', '#b98ad0', 0.5, kaplama=0.2)
        for k in range(su + 1):
            x = -W / 2 + EVT / 2 + k * (og + EVT)
            kutu('dikme', (x, 1.2, H / 2), (EVT, 3.4, H), E1, pah=0.35)
            kutu('dikme2', (x, -0.55, H / 2), (EVT * 0.42, 0.5, H - 0.8), E2, pah=0.18)
        for r in range(ka + 1):
            z = EVT / 2 + r * (oy + EVT)
            kutu('kat', (0, 1.1, z), (W + 0.6, 3.6, EVT), E1, pah=0.35)
            kutu('kat2', (0, -0.75, z), (W - 0.2, 0.5, EVT * 0.42), E2, pah=0.18)
            for k in range(su + 1):
                x = -W / 2 + EVT / 2 + k * (og + EVT)
                kalp((x, -1.25, z), 0.62, '#ffd36b')
        # çatı: balık pulu kiremit
        RH, sac = 11.5, 3.0
        KR = [malzeme('kir' + h, h, 0.55, kaplama=0.2) for h in ('#d2608a', '#e07a9e', '#c4527c')]
        levha('catialt', [(-W / 2 - sac, H - 0.2), (W / 2 + sac, H - 0.2), (W / 2 - 6, H + RH), (-W / 2 + 6, H + RH)], 1.0, malzeme('catialt', '#a63f66', 0.8), y=2.4, pah=0.3)
        n, no = 8, 0
        for r in range(n):
            u = r / (n - 1)
            g = (W / 2 + sac) * (1 - u) + (W / 2 - 6) * u
            say = round(2 * g / 2.7)
            for k in range(say):
                x = -g + 2 * g * (k + 0.5) / say
                kure('kiremit', (x, 0.4 + 0.18 * r, H + 0.55 + u * (RH - 1.2)), (g / say * 1.04, 0.42, 1.55), KR[(no * 7 + k * 5 + r) % 3], C.KOK, rot=(8, 0, 0), seg=20, hal=12, sekil=lambda a, b, c: (a if c < 0 else a * 1.0, b, c))
                no += 1
        boru('sirt', [(-W / 2 + 5.4, 1.8, H + RH + 0.3), (0, 1.8, H + RH + 0.3), (W / 2 - 5.4, 1.8, H + RH + 0.3)], (0.85,) * 3, E2, C.KOK, n=6, seg=18)
        boru('oluk', [(-W / 2 - sac - 0.2, -0.1, H + 0.1), (0, -0.1, H + 0.1), (W / 2 + sac + 0.2, -0.1, H + 0.1)], (0.7,) * 3, malzeme('oluk', '#fff3e4', 0.5), C.KOK, n=6, seg=18)
        # baca
        bx = W / 2 - 13
        kutu('baca', (bx, 4.2, H + RH), (4.4, 3, 7.4), malzeme('baca', '#e9a27c', 0.8), pah=0.3)
        kutu('baca2', (bx, 4.2, H + RH + 3.9), (5.4, 3.8, 1.2), malzeme('oluk', '#fff3e4', 0.5), pah=0.3)
        # çatı katı: aydınlık pencereli cumba (parti)
        cz, cg, ch = H + 0.2, 11.0, 15.2
        levha('cumba', [(-cg, cz), (cg, cz), (cg, cz + 7.2), (0, cz + ch), (-cg, cz + 7.2)], 2.2, malzeme('cumba', '#ffe4ee', 0.7), y=-1.8, pah=0.3)
        levha('ckasa', kemerli(7.4, cz + 0.6, cz + 11.6), 0.7, E2, y=-3.1, pah=0.22)
        levha('cic', kemerli(6.6, cz + 1.0, cz + 10.9), 0.3, malzeme('cicisik', '#ffc36a', 0.9, r2='#ff9fc0', eksen='y', aralik=(cz, cz + 11), isima=0.35), y=-3.55, pah=0.03)
        for x, z, r, h in ((-3.7, 6.0, 1.45, '#ff8a8a'), (-1.6, 7.6, 1.55, '#7cc8ff'), (0.9, 6.4, 1.4, '#ffe873'), (3.2, 7.4, 1.5, '#92e58c'), (-4.6, 3.6, 1.0, '#bba0ff'), (4.6, 4.6, 1.1, '#ffbb63')):  # balonlar
            boru('bip', [(x, -3.9, cz + z - r), (x * 0.7, -3.9, cz + z - r - 1.6), (x * 0.4, -3.9, cz + 1.4)], (0.07,) * 3, BZ(), C.KOK, n=10, seg=6)
            kure('cbalon', (x, -4.0, cz + z), (r, 0.7, r * 1.15), malzeme('cb' + h, h, 0.25, kaplama=0.7), C.KOK, seg=30, hal=20)
        kutu('ckorkuluk', (0, -4.3, cz + 2.9), (14.6, 0.6, 0.7), BZ(), pah=0.22)
        for k in range(9):
            kutu('cdikme', (-6.0 + 1.5 * k, -4.2, cz + 1.7), (0.5, 0.4, 2.2), BZ(), pah=0.15)
        for q in (-1, 1):                                         # cumbanın çatısı
            uz = math.hypot(cg + 1.6, ch - 6.2)
            kutu('ccati', (q * (cg + 1.2) / 2, -2.6, cz + (ch + 7.2) / 2 + 0.7), (uz, 3.8, 1.5), KR[0], pah=0.5, rot=(0, q * math.degrees(math.atan2(ch - 7.2, cg)), 0))
        kalp((0, -4.8, cz + ch - 0.6), 1.9, '#ff5f8c')
        # bahçe
        CM = malzeme('cim', '#6fbf6a', 0.9, r2='#9be07f', aralik=(-3.5, 0.6))
        kaynastir('cim', [(x_ * 3.1, 1.0 + 0.8 * S(x_ * 1.3), -1.9 + 0.25 * S(x_ * 2.1), 3.0, 3.0, 1.6 + 0.2 * COS(x_ * 1.7)) for x_ in range(-round(gen / 6.2), round(gen / 6.2) + 1) if abs(x_ * 3.1) < gen / 2 - 3.2], CM, aralik=0.3, yumusat=4)
        for q in (-1, 1):
            x = q * (W / 2 + 2.0)
            kaynastir('cali', [(x, -0.5, 1.2, 1.9), (x + q * 1.4, -0.4, 0.6, 1.4), (x - q * 1.4, -0.9, 0.5, 1.3), (x, -0.4, 2.7, 1.2)], malzeme('evcali', '#4fa65f', 0.85, r2='#8ad67a', aralik=(-1, 4)), aralik=0.14, yumusat=3)
            for dx, dz, h in ((-0.9, 1.4, '#ff9ccb'), (0.7, 2.3, '#ffffff'), (1.3, 0.8, '#ffe073'), (-0.2, 0.4, '#ff9ccb')):
                cicek_((x + dx, -2.6 + 0.2 * abs(dx), dz), 0.62, h, '#ffb52e')
        for k in range(round(W / 5.2)):
            x = -W / 2 + 2.6 + 5.2 * k
            h = ['#ffffff', '#ff9ccb', '#ffe073', '#c4a8ff'][k % 4]
            boru('csap', [(x, -2.6, -1.0), (x + 0.1, -2.6, -0.4), (x, -2.6, 0.1)], (0.10, 0.09, 0.08), malzeme('filsap', '#5fb54a', 0.6), C.KOK, n=6, seg=8)
            cicek_((x, -2.7, 0.1 - 0.35 * (k % 2)), 0.52, h, '#ffb52e' if h != '#ffe073' else '#ff8a5a')
        cekim(ad, gen * 10, yuk * 10, gen * 5, (yuk - 3.6) * 10, kat, 4)
    return ad, f


def vucut():
    """Vücut kelimeleri için önden bakan Zıp: kulak, el, ayak, kol, bacak, kuyruk ayrı ayrı seçilir."""
    sincap('zip', K.poz(ayak_l=(0.10, 0.18, 0), ayak_r=(0.10, 0.18, 0), el_l=(0.35, 1.55, 1.75), el_r=(0.35, 1.55, 1.75), agiz='acik', bas=(0, 2, 0), kuyruk=0.5, atki_kalk=0.0), -74, 0, (1.0, 1.0, 0.95))
    cekim('vucut_zip', 66, 66, 33, 62, 8, 5)


isler = [canavar(t, e, p) for t in TUR for e in range(3) for p in ('', 'ac', 'mutlu', 'kol', 'kucuk')]
isler += [canavar(t, 2, p) for t in ARK for p in ('', 'mutlu', 'kol', 'kucuk')]
isler += [yum(t, p) for t in TUR for p in ('', 'uyu', 'ac', 'mutlu', 'ust', 'alt')]
isler += [oda(t, 2, 'oda_' + t) for t in ODA] + [ev('ev_yatay', 1.5), ev('ev_dik', 1.35), ('vucut_zip', vucut)]

if __name__ == '__main__':
    calistir(isler)
    import json
    yol = os.path.join(arguman('cikis'), 'capa.json')      # omuz x, z · ağız z · göz z (birim): js/cizim.js'teki CAPA tablosu
    CAPA = {**(json.load(open(yol)) if os.path.exists(yol) else {}), **CAPA}
    json.dump(CAPA, open(yol, 'w'), indent=1, sort_keys=True)
