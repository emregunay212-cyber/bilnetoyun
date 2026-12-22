"""Gerçek zamanlı 3B oyunlar için düşük köşeli blok modelleme: pahlı kutu, torna, prizma + köşe rengi + ışın izlemeli gölgelenme.

Bütün model TEK malzemeyle çizilir: renk ve yumuşak gölge köşelerdedir (doku yok). glb_yaz(yol, {ad: Parca}) standart GLB yazar.
Eksenler Blender'daki gibi verilir (z yukarı, ön yüz -y); dosyaya yazarken glTF eksenine (y yukarı, ön yüz +z) çevrilir.
"""
import json
import math
import random
import struct

from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon


def lin(h):
    """'#rrggbb' → doğrusal renk"""
    h = h.lstrip('#')
    s = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in s)


class Parca:
    """Köşe listesi. M: sonraki eklemelere uygulanan dönüşüm. oynat: parça başına küçük ton farkı."""

    def __init__(self, tohum=1, oynat=0.035):
        self.v, self.n, self.c, self.f = [], [], [], []
        self.M = Matrix()
        self.rnd = random.Random(tohum)
        self.oynat = oynat

    def ton(self, r, sabit=False):
        c = lin(r) if isinstance(r, str) else r
        k = 1 if sabit else 1 + self.rnd.uniform(-self.oynat, self.oynat)
        return tuple(min(1, x * k) for x in c)

    def ekle(self, V, N, F, C):
        b = len(self.v)
        R = self.M.to_3x3().inverted().transposed()
        self.v += [self.M @ Vector(p) for p in V]
        self.n += [(R @ Vector(p)).normalized() for p in N]
        self.c += C if isinstance(C, list) else [C] * len(V)
        self.f += [tuple(b + i for i in f) for f in F]

    def kat(self, *digerleri):
        """Başka parçaları içine alır."""
        for d in digerleri:
            b = len(self.v)
            self.v += d.v; self.n += d.n; self.c += d.c
            self.f += [tuple(b + i for i in f) for f in d.f]
        return self


def yer(x=0, y=0, z=0, rx=0, ry=0, rz=0, k=1):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Diagonal((k, k, k, 1) if isinstance(k, (int, float)) else (*k, 1))


def blok(P, x, y, z, w, d, h, r, pah=0.03, sabit=False, alt=True):
    """Köşesi (x, y, z) olan pahlı kutu; 24 köşe. Köşe normalleri düz yüzlerinkidir: pahlar yuvarlak görünür. alt=False: alt yüzü yok."""
    b, s = (w, d, h), (x, y, z)
    pah = min(pah, w / 3, d / 3, h / 3)
    V, N, ix = [], [], {}
    for a in range(3):
        o = [k for k in range(3) if k != a]
        for sa in (0, 1):
            for su in (0, 1):
                for sv in (0, 1):
                    p = [0, 0, 0]
                    p[a] = s[a] + b[a] * sa
                    for k, q in zip(o, (su, sv)):
                        p[k] = s[k] + (b[k] - pah if q else pah)
                    n = [0, 0, 0]
                    n[a] = 1 if sa else -1
                    kose = [0, 0, 0]
                    kose[a], kose[o[0]], kose[o[1]] = sa, su, sv
                    ix[(a, *kose)] = len(V)
                    V.append(p); N.append(n)
    F = []
    for a in range(3):
        o = [k for k in range(3) if k != a]
        for sa in (0, 1):
            if a == 2 and sa == 0 and not alt:
                continue
            q = []
            for su, sv in ((0, 0), (1, 0), (1, 1), (0, 1)):
                k = [0, 0, 0]
                k[a], k[o[0]], k[o[1]] = sa, su, sv
                q.append(ix[(a, *k)])
            F.append(tuple(q))
        for su in (0, 1):                             # a eksenine paralel 4 kenar
            for sv in (0, 1):
                def g(yuz, ea):
                    k = [0, 0, 0]
                    k[a], k[o[0]], k[o[1]] = ea, su, sv
                    return ix[(yuz, *k)]
                F.append((g(o[0], 0), g(o[1], 0), g(o[1], 1), g(o[0], 1)))
    for k in ((i, j, m) for i in (0, 1) for j in (0, 1) for m in (0, 1)):
        F.append(tuple(ix[(a, *k)] for a in range(3)))
    m = Vector((x + w / 2, y + d / 2, z + h / 2))
    F2 = []
    for f in F:
        p = [Vector(V[i]) for i in f]
        nn = (p[1] - p[0]).cross(p[2] - p[0])
        F2.append(f if nn.dot(sum(p, Vector()) / len(p) - m) > 0 else f[::-1])
    P.ekle(V, N, F2, P.ton(r, sabit))


def torna(P, x, y, z, profil, r, seg=14, keskin=42, sabit=False, r2=None):
    """profil: [(yarıçap, yükseklik)] aşağıdan yukarı; açısı 'keskin'den büyük köşeler sert kalır."""
    A = []
    for (r0, z0), (r1, z1) in zip(profil, profil[1:]):
        d = math.hypot(r1 - r0, z1 - z0) or 1
        A.append(((z1 - z0) / d, -(r1 - r0) / d))
    halka = []                                        # her dilim için iki uç: (r, z, nr, nz)
    for i, ((r0, z0), (r1, z1)) in enumerate(zip(profil, profil[1:])):
        def nor(j):
            if 0 <= j < len(A):
                a, b = A[i], A[j]
                if math.degrees(math.acos(max(-1, min(1, a[0] * b[0] + a[1] * b[1])))) < keskin:
                    t = (a[0] + b[0], a[1] + b[1])
                    k = math.hypot(*t) or 1
                    return (t[0] / k, t[1] / k)
            return A[i]
        halka.append(((r0, z0, *nor(i - 1)), (r1, z1, *nor(i + 1))))
    c, c2 = P.ton(r, sabit), P.ton(r2, True) if r2 else None
    zz = [p[1] for p in profil]
    V, N, F, C = [], [], [], []
    for alt, ust in halka:
        b = len(V)
        for (rr, h, nr, nz) in (alt, ust):
            for j in range(seg):
                a = 2 * math.pi * (j + 0.5) / seg
                V.append((x + rr * math.cos(a), y + rr * math.sin(a), z + h))
                N.append((nr * math.cos(a), nr * math.sin(a), nz))
                u = (h - min(zz)) / ((max(zz) - min(zz)) or 1)
                C.append(tuple(p + (q - p) * u for p, q in zip(c, c2)) if c2 else c)
        for j in range(seg):
            j2 = (j + 1) % seg
            q = [b + j, b + j2, b + seg + j2, b + seg + j]
            if alt[0] < 1e-6:
                q = [b + j, b + seg + j2, b + seg + j]
            elif ust[0] < 1e-6:
                q = [b + j, b + j2, b + seg + j]
            F.append(tuple(q))
    P.ekle(V, N, F, C)


def dugme(P, x, y, z, r, yc=0.115, h=0.075, seg=12):
    """Blok üstündeki yuvarlak çıkıntı."""
    torna(P, x, y, z, [(yc, -0.01), (yc, h - 0.02), (yc - 0.022, h), (0, h)], r, seg, sabit=True)


def cubuk(P, a, b, yc, r, seg=8, sabit=True, uc=True):
    """a → b arası silindir. uc=False: uçları kapaksız (başka parçanın içinde kalır)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    e = P.M
    P.M = e @ Matrix.Translation(a) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    torna(P, 0, 0, 0, [(0, 0), (yc * 0.8, 0), (yc, yc * 0.25), (yc, d.length - yc * 0.25), (yc * 0.8, d.length), (0, d.length)] if uc else [(yc, 0), (yc, d.length)], r, seg, sabit=sabit)
    P.M = e


def kure(P, x, y, z, yc, r, seg=14, hal=9, r2=None, sabit=False):
    yc = (yc,) * 3 if isinstance(yc, (int, float)) else yc
    c, c2 = P.ton(r, sabit), P.ton(r2, True) if r2 else None
    V, N, C, F = [], [], [], []
    for i in range(hal + 1):
        t = math.pi * i / hal
        for j in range(seg):
            a = 2 * math.pi * j / seg
            n = (math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t))
            V.append((x + n[0] * yc[0], y + n[1] * yc[1], z + n[2] * yc[2]))
            N.append(tuple(q / k for q, k in zip(n, yc)))
            u = (n[2] + 1) / 2
            C.append(tuple(p + (q - p) * u for p, q in zip(c, c2)) if c2 else c)
    for i in range(hal):
        for j in range(seg):
            a, b, j2 = i * seg, (i + 1) * seg, (j + 1) % seg
            if i == 0:
                F.append((a + j, b + j, b + j2))
            elif i == hal - 1:
                F.append((a + j, b + j, a + j2))
            else:
                F.append((a + j, b + j, b + j2, a + j2))
    P.ekle(V, N, F, C)


def prizma(P, cevre, y0, y1, r, pah=0.03, keskin=40, sabit=False, merkez=None, arka=True):
    """(x, z) çevresini y0 → y1 kalınlığında levha yapar; ön yüz y0 (-y'ye bakar). merkez verilirse pah o noktaya doğru küçülterek
    açılır (kalp gibi sivri girintili biçimler kendini kesmesin)."""
    alan = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(cevre, cevre[1:] + cevre[:1]))
    if alan < 0:
        cevre = cevre[::-1]
    n = len(cevre)
    dis = []
    for i in range(n):
        a, b = cevre[i], cevre[(i + 1) % n]
        k = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        dis.append(((b[1] - a[1]) / k, -(b[0] - a[0]) / k))
    def icer(i):                                      # köşeyi pah kadar içeri çek
        if merkez:
            R = max(math.dist(p, merkez) for p in cevre)
            return tuple(m + (q - m) * (1 - pah / R) for q, m in zip(cevre[i], merkez))
        a, b = dis[i - 1], dis[i]
        t = (a[0] + b[0], a[1] + b[1])
        k = max(0.35, (1 + a[0] * b[0] + a[1] * b[1]))
        return (cevre[i][0] - t[0] * pah / k, cevre[i][1] - t[1] * pah / k)
    IC = [icer(i) for i in range(n)]
    c = P.ton(r, sabit)
    UC = tessellate_polygon([[Vector((*p, 0)) for p in IC]])
    V, N, F = [], [], []
    for (yy, ic, yon) in ((y0, y0 + pah, -1), (y1, y1 - pah, 1)):
        if yon > 0 and not arka:
            continue
        b = len(V)
        for p in IC:
            V.append((p[0], yy, p[1])); N.append((0, yon, 0))
        for q in UC:
            a_ = sum(IC[q[k]][0] * IC[q[(k + 1) % 3]][1] - IC[q[(k + 1) % 3]][0] * IC[q[k]][1] for k in range(3))
            q = tuple(b + i for i in (q if a_ > 0 else q[::-1]))
            F.append(q if yon < 0 else q[::-1])
        for i in range(n):                            # pah şeridi
            j = (i + 1) % n
            bb = len(V)
            for p, yn in ((IC[i], (0, yon, 0)), (IC[j], (0, yon, 0))):
                V.append((p[0], yy, p[1])); N.append(yn)
            for k in (i, j):
                V.append((cevre[k][0], ic, cevre[k][1])); N.append(_yan(dis, k, i, keskin))
            q = (bb, bb + 2, bb + 3, bb + 1)
            F.append(q if yon < 0 else q[::-1])
    for i in range(n):
        j = (i + 1) % n
        b = len(V)
        for k in (i, j):
            for yy in (y0 + pah, y1 - pah if arka else y1):
                V.append((cevre[k][0], yy, cevre[k][1])); N.append(_yan(dis, k, i, keskin))
        F.append((b, b + 1, b + 3, b + 2))
    P.ekle(V, N, F, c)


def _yan(dis, kose, kenar, keskin):
    a, b = dis[kose - 1], dis[kose]
    if math.degrees(math.acos(max(-1, min(1, a[0] * b[0] + a[1] * b[1])))) < keskin:
        return (a[0] + b[0], 0, a[1] + b[1])
    return (dis[kenar][0], 0, dis[kenar][1])


# ---------------------------------------------------------------- yumuşak gölge
def _yonler(n=40):
    Y = []
    for i in range(n):
        u = (i + 0.5) / n
        a = math.pi * (1 + 5 ** 0.5) * i
        Y.append((math.sqrt(u) * math.cos(a), math.sqrt(u) * math.sin(a), math.sqrt(1 - u)))
    return Y


def golgele(parcalar, engeller=(), uzak=1.6, guc=0.62, zemin=True, n=40, boy=None):
    """Köşe renklerini kapalılıkla koyultur, çevre renginden hafif yansıtır. parcalar birbirini de gölgeler."""
    V, F, RENK = [], [], []
    for p in (*parcalar, *engeller):
        b = len(V)
        V += p.v
        for f in p.f:
            F.append(tuple(b + i for i in f)); RENK.append(p.c[f[0]])
    if zemin:
        b = len(V)
        V += [Vector(q) for q in ((-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0))]
        F.append((b, b + 1, b + 2, b + 3)); RENK.append(lin('#7cc24e'))
    agac = BVHTree.FromPolygons(V, F, epsilon=0.0)
    Y = _yonler(n)
    ust = boy or max((q.z for p in parcalar for q in p.v), default=1) or 1
    for p in parcalar:
        bellek = {}
        for i, (v, no) in enumerate(zip(p.v, p.n)):
            k = (round(v.x, 3), round(v.y, 3), round(v.z, 3), round(no.x, 2), round(no.y, 2), round(no.z, 2))
            if k not in bellek:
                t = no.orthogonal().normalized()
                b = no.cross(t)
                don = (v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) % (2 * math.pi)
                co, si = math.cos(don), math.sin(don)
                o = v + no * 0.012
                top, yans = 0.0, Vector()
                for x, y, z in Y:
                    d = t * (x * co - y * si) + b * (x * si + y * co) + no * z
                    vur = agac.ray_cast(o, d, uzak)
                    if vur[0] is None or vur[1].dot(d) > 0:   # arka yüze çarptı: köşe başka bloğun içinde, görünmez
                        top += 1
                    else:
                        q = (vur[3] / uzak) ** 0.7
                        top += q
                        yans += Vector(RENK[vur[2]]) * (1 - q)
                bellek[k] = (top / n, yans / n)
            a, y = bellek[k]
            g = (1 - guc) + guc * a
            g *= 0.95 + 0.09 * min(1, max(0, v.z / ust))
            c = p.c[i]
            p.c[i] = tuple(min(1, c[j] * (g + 0.30 * y[j])) for j in range(3))


# ---------------------------------------------------------------- GLB
def glb_yaz(yol, parcalar, malzeme=None):
    """parcalar: {düğüm adı: Parca}. Konum float32, normal int8 (KHR_mesh_quantization), renk uint16 (doğrusal), dizin uint16/32."""
    tampon, gorunum, erisim, aglar, dugum = bytearray(), [], [], [], []

    def ekle(veri, hedef, adim=None):
        while len(tampon) % 4:
            tampon.append(0)
        g = {'buffer': 0, 'byteOffset': len(tampon), 'byteLength': len(veri), 'target': hedef}
        if adim:
            g['byteStride'] = adim
        tampon.extend(veri)
        gorunum.append(g)
        return len(gorunum) - 1

    toplam = 0
    for ad, p in parcalar.items():
        tek, V, Nn, Cc, es = {}, [], [], [], []
        for v, n, c in zip(p.v, p.n, p.c):            # birbirinin aynısı köşeler dosyada bir kez durur
            k = (*(round(q, 4) for q in v), *(round(q, 2) for q in n), *(round(q, 2) for q in c))
            if k not in tek:
                tek[k] = len(V)
                V.append((v.x, v.z, -v.y)); Nn.append(n); Cc.append(c)
            es.append(tek[k])
        uc = []
        for f in p.f:
            for i in range(1, len(f) - 1):
                q = (es[f[0]], es[f[i]], es[f[i + 1]])
                if len(set(q)) == 3:
                    uc += q
        kv = b''.join(struct.pack('<3f', *v) for v in V)
        kn = b''.join(struct.pack('<4b', *(max(-127, min(127, round(q * 127))) for q in (n.x, n.z, -n.y)), 0) for n in Nn)
        kc = b''.join(struct.pack('<4H', *(max(0, min(65535, round(q * 65535))) for q in c), 65535) for c in Cc)
        buyuk = len(V) > 65535
        ki = struct.pack(f'<{len(uc)}{"I" if buyuk else "H"}', *uc)
        b = len(erisim)
        erisim.extend([
            {'bufferView': ekle(kv, 34962), 'componentType': 5126, 'count': len(V), 'type': 'VEC3', 'min': [min(v[k] for v in V) for k in range(3)], 'max': [max(v[k] for v in V) for k in range(3)]},
            {'bufferView': ekle(kn, 34962, 4), 'componentType': 5120, 'normalized': True, 'count': len(V), 'type': 'VEC3'},
            {'bufferView': ekle(kc, 34962), 'componentType': 5123, 'normalized': True, 'count': len(V), 'type': 'VEC4'},
            {'bufferView': ekle(ki, 34963), 'componentType': 5125 if buyuk else 5123, 'count': len(uc), 'type': 'SCALAR'}])
        aglar.append({'name': ad, 'primitives': [{'attributes': {'POSITION': b, 'NORMAL': b + 1, 'COLOR_0': b + 2}, 'indices': b + 3, 'material': 0}]})
        dugum.append({'name': ad, 'mesh': len(aglar) - 1})
        toplam += len(V)
        print(f'  {ad:16} {len(V):6} köşe {len(uc) // 3:6} üçgen')
    J = {'asset': {'version': '2.0', 'generator': 'bilnetoyun blok3b.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(dugum)))}], 'nodes': dugum, 'meshes': aglar,
         'materials': [malzeme or {'name': 'blok', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.42}}],
         'accessors': erisim, 'bufferViews': gorunum, 'buffers': [{'byteLength': len(tampon)}],
         'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization']}
    while len(tampon) % 4:
        tampon.append(0)
    J['buffers'][0]['byteLength'] = len(tampon)
    j = json.dumps(J, separators=(',', ':'), ensure_ascii=True).encode()
    j += b' ' * (-len(j) % 4)
    with open(yol, 'wb') as d:
        d.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(tampon)))
        d.write(struct.pack('<I4s', len(j), b'JSON') + j)
        d.write(struct.pack('<I4s', len(tampon), b'BIN\0') + tampon)
    print('GLB', yol, toplam, 'köşe', (20 + len(j) + 8 + len(tampon)) // 1024, 'KB')


# ---------------------------------------------------------------- Blender sahnesi (resim çekmek için)
def blendere(ad, p, olcek=1.0, puruz=0.42, kaplama=0.0):
    """Parçayı köşe renkleriyle Blender nesnesi yapar."""
    import bpy
    me = bpy.data.meshes.new(ad)
    me.from_pydata([v * olcek for v in p.v], [], p.f)
    a = me.color_attributes.new('Renk', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', [q for c in p.c for q in (*c, 1)])
    me.shade_smooth()
    me.normals_split_custom_set_from_vertices(p.n)
    m = bpy.data.materials.get('kose') or bpy.data.materials.new('kose')
    if not m.get('hazir'):
        m['hazir'] = 1
        nt = m.node_tree
        b = nt.nodes.get('Principled BSDF')
        r = nt.nodes.new('ShaderNodeVertexColor')
        r.layer_name = 'Renk'
        nt.links.new(r.outputs[0], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = puruz
        b.inputs['Coat Weight'].default_value = kaplama
    me.materials.append(m)
    o = bpy.data.objects.new(ad, me)
    bpy.context.scene.collection.objects.link(o)
    return o
