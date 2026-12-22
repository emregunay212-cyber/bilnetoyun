"""Zıpla Topla Blender betiklerinin ortak parçaları: sahne, ışık, kamera, malzeme ve mesh yardımcıları.

Ölçek: 1 Blender birimi = 10 oyun pikseli. x sağa, z yukarı; kamera -y tarafından ortografik bakar.
"""
import math
import random
import sys

import bpy
from mathutils import Matrix, Vector

BIRIM = 10          # 1 birim = 10 oyun pikseli
KAT = 3             # görüntü: oyun pikselinin 3 katı (telefon ekranında da net)
EGIM = 10           # kamera yukarıdan 10° bakar: platformların üstü görünür


def arguman(ad, varsayilan=None):
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a[a.index('--' + ad) + 1] if '--' + ad in a else varsayilan


def renk(h, a=1.0):
    """#rrggbb (sRGB) → doğrusal RGBA"""
    h = h.lstrip('#')
    def dogrusal(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(dogrusal(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)


def temizle():
    for blok in (bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.lights, bpy.data.cameras, bpy.data.materials):
        for d in blok[:]:
            blok.remove(d)


def sahne(ornek=48, dunya=('#dfeaff', 0.55), gunes=3.2, dolgu=1.1, arka=2.2):
    """Işık yalnız güneş + dünya: her yerde aynı, bu yüzden yan yana döşenen parçalar dikiş yapmaz."""
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = ornek
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 5
    s.cycles.filter_width = 1.2
    # Varsayılan işlemci (bilgisayar kullanılırken ekran kartını yormaz); --cihaz gpu ile ekran kartı
    if arguman('cihaz', 'cpu') == 'gpu':
        p = bpy.context.preferences.addons['cycles'].preferences
        for tur in ('OPTIX', 'CUDA'):
            p.compute_device_type = tur
            p.get_devices()
            if any(d.type == tur for d in p.devices):
                for d in p.devices:
                    d.use = d.type == tur
                s.cycles.device = 'GPU'
                break
    s.render.threads_mode = 'FIXED'
    s.render.threads = int(arguman('is', 4))
    s.render.use_persistent_data = True
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.compression = 30
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    w = s.world or bpy.data.worlds.new('dunya')
    s.world = w
    bg = w.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = renk(dunya[0])
    bg.inputs[1].default_value = dunya[1]

    def isik(ad, guc, aci, rot, r='#ffffff'):
        l = bpy.data.lights.new(ad, 'SUN')
        l.energy = guc
        l.angle = math.radians(aci)
        l.color = renk(r)[:3]
        o = bpy.data.objects.new(ad, l)
        o.rotation_euler = [math.radians(v) for v in rot]
        s.collection.objects.link(o)
        return o
    isik('ana', gunes, 14, (48, 0, -32), '#fff3dc')       # sol üst önden sıcak
    isik('dolgu', dolgu, 40, (68, 0, 48), '#d6e6ff')      # sağ önden serin
    isik('arka', arka, 10, (-52, 0, 28), '#ffffff')       # arkadan kenar ışığı
    return s


def kamera(gen, yuk, mx=0.0, mz=0.0, kat=KAT, egim=EGIM):
    """gen × yuk oyun pikselini, (mx, mz) birimi ortalayarak çeker."""
    s = bpy.context.scene
    c = bpy.data.objects.get('kamera')
    if not c:
        c = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera'))
        s.collection.objects.link(c)
        s.camera = c
    c.data.type = 'ORTHO'
    c.data.sensor_fit = 'HORIZONTAL'
    c.data.ortho_scale = gen / BIRIM
    c.data.clip_end = 600
    e = math.radians(egim)
    c.rotation_euler = (math.radians(90) - e, 0, 0)
    c.location = Vector((mx, 0, mz)) + Vector((0, -math.cos(e), math.sin(e))) * 200
    s.render.resolution_x = round(gen * kat)
    s.render.resolution_y = round(yuk * kat)
    s.render.resolution_percentage = 100
    return c


def cek(yol):
    s = bpy.context.scene
    s.render.filepath = yol
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- malzeme
def malzeme(ad, r, puruz=0.55, sss=0.0, kaplama=0.0, isima=0.0, r2=None, eksen='z', aralik=(0, 1), nitelik=None, metal=0.0,
            gurultu=0.0, gurultu_olcek=2.0):
    """r → r2: 'eksen' boyunca (nesne koordinatı, aralik) ya da 'nitelik' (0..1 tepe noktası değeri) boyunca geçiş."""
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = bpy.data.materials.new(ad)
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = puruz
    p.inputs['Metallic'].default_value = metal
    p.inputs['Subsurface Weight'].default_value = sss
    p.inputs['Subsurface Radius'].default_value = (0.5, 0.25, 0.15)
    p.inputs['Subsurface Scale'].default_value = 0.4
    p.inputs['Coat Weight'].default_value = kaplama
    p.inputs['Coat Roughness'].default_value = 0.25
    p.inputs['Base Color'].default_value = renk(r)
    cikis = None
    if r2:
        rampa = nt.nodes.new('ShaderNodeValToRGB')
        rampa.color_ramp.interpolation = 'EASE'
        rampa.color_ramp.elements[0].color = renk(r)
        rampa.color_ramp.elements[1].color = renk(r2)
        if nitelik:
            a = nt.nodes.new('ShaderNodeAttribute')
            a.attribute_name = nitelik
            rampa.color_ramp.elements[0].position, rampa.color_ramp.elements[1].position = aralik
            nt.links.new(a.outputs['Fac'], rampa.inputs[0])
        else:
            tc = nt.nodes.new('ShaderNodeTexCoord')
            ay = nt.nodes.new('ShaderNodeSeparateXYZ')
            es = nt.nodes.new('ShaderNodeMapRange')
            es.inputs['From Min'].default_value, es.inputs['From Max'].default_value = aralik
            nt.links.new(tc.outputs['Object'], ay.inputs[0])
            nt.links.new(ay.outputs['XYZ'.index(eksen.upper())], es.inputs['Value'])
            nt.links.new(es.outputs[0], rampa.inputs[0])
        cikis = rampa.outputs[0]
    if gurultu:
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = gurultu_olcek
        n.inputs['Detail'].default_value = 3
        gm = nt.nodes.new('ShaderNodeNewGeometry')
        nt.links.new(gm.outputs['Position'], n.inputs['Vector'])
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        ar = nt.nodes.new('ShaderNodeMapRange')
        ar.inputs['From Min'].default_value, ar.inputs['From Max'].default_value = 0.3, 0.7
        ar.inputs['To Min'].default_value, ar.inputs['To Max'].default_value = 1 - gurultu, 1 + gurultu
        nt.links.new(n.outputs[0], ar.inputs['Value'])
        nt.links.new(ar.outputs[0], hsv.inputs['Value'])
        if cikis:
            nt.links.new(cikis, hsv.inputs['Color'])
        else:
            hsv.inputs['Color'].default_value = renk(r)
        cikis = hsv.outputs[0]
    if cikis:
        nt.links.new(cikis, p.inputs['Base Color'])
    if isima:
        p.inputs['Emission Strength'].default_value = isima
        if cikis:
            nt.links.new(cikis, p.inputs['Emission Color'])
        else:
            p.inputs['Emission Color'].default_value = renk(r)
    return m


# ---------------------------------------------------------------- mesh
def nesne(ad, verts, faces, mal, ebeveyn=None, duz=False, nitelik=None):
    me = bpy.data.meshes.new(ad)
    me.from_pydata(verts, [], faces)
    me.validate()
    if not duz:
        me.shade_smooth()
    if nitelik:
        for k, d in nitelik.items():
            a = me.attributes.new(k, 'FLOAT', 'POINT')
            a.data.foreach_set('value', d)
    o = bpy.data.objects.new(ad, me)
    if mal:
        me.materials.append(mal)
    bpy.context.scene.collection.objects.link(o)
    if ebeveyn:
        o.parent = ebeveyn
    return o


_KURE = {}


def _kure(seg=40, hal=24):
    if (seg, hal) not in _KURE:
        v = [(0, 0, 1)]
        for i in range(1, hal):
            t = math.pi * i / hal
            v += [(math.sin(t) * math.cos(2 * math.pi * j / seg), math.sin(t) * math.sin(2 * math.pi * j / seg), math.cos(t)) for j in range(seg)]
        v.append((0, 0, -1))
        f = [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)]
        for i in range(hal - 2):
            for j in range(seg):
                a, b = 1 + i * seg, 1 + (i + 1) * seg
                f.append((a + j, b + j, b + (j + 1) % seg, a + (j + 1) % seg))
        son = len(v) - 1
        b = 1 + (hal - 2) * seg
        f += [(son, b + (j + 1) % seg, b + j) for j in range(seg)]
        _KURE[(seg, hal)] = (v, f)
    return _KURE[(seg, hal)]


def kure(ad, yer, olcek, mal, ebeveyn=None, rot=(0, 0, 0), sekil=None, seg=40, hal=24):
    """Elipsoit; sekil(x, y, z) → (x, y, z) birim küreyi bozar (armut gövde, yaprak...)."""
    v, f = _kure(seg, hal)
    if isinstance(olcek, (int, float)):
        olcek = (olcek,) * 3
    vv = [sekil(*p) if sekil else p for p in v]
    o = nesne(ad, [(p[0] * olcek[0], p[1] * olcek[1], p[2] * olcek[2]) for p in vv], f, mal, ebeveyn)
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def egri(noktalar, n):
    """Catmull-Rom: noktalardan geçen n örnek (konum ya da sayı)."""
    P = [Vector(p) if hasattr(p, '__len__') else p for p in noktalar]
    P = [P[0] * 2 - P[1] if not isinstance(P[0], (int, float)) else 2 * P[0] - P[1]] + P
    P.append(P[-1] * 2 - P[-2] if not isinstance(P[-1], (int, float)) else 2 * P[-1] - P[-2])
    son, cik = len(P) - 3, []
    for i in range(n):
        u = i / (n - 1) * son
        k = min(int(u), son - 1)
        t = u - k
        a, b, c, d = P[k], P[k + 1], P[k + 2], P[k + 3]
        cik.append((b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t * t * t) * 0.5)
    return cik


def boru(ad, noktalar, yaricaplar, mal, ebeveyn=None, n=28, seg=20, yassi=1.0, kabart=None):
    """Noktalardan geçen, yarıçapı değişen kapalı boru; 't' niteliği uçtan uca 0..1. yassi: kesitin ikinci ekseni."""
    yol = egri(noktalar, n)
    rad = [max(0.001, r) for r in egri(list(yaricaplar), n)]
    v, f, t_ = [], [], []
    onceki = None
    for i, p in enumerate(yol):
        teg = (yol[min(i + 1, n - 1)] - yol[max(i - 1, 0)]).normalized()
        yan = Vector((0, 1, 0)) if onceki is None else onceki
        yan = (yan - teg * yan.dot(teg)).normalized()
        onceki = yan
        ust = teg.cross(yan)
        for j in range(seg):
            a = 2 * math.pi * j / seg
            r = rad[i] * (kabart(i / (n - 1), a) if kabart else 1)
            v.append(p + yan * (math.cos(a) * r * yassi) + ust * (math.sin(a) * r))
            t_.append(i / (n - 1))
    for i in range(n - 1):
        for j in range(seg):
            a, b = i * seg, (i + 1) * seg
            f.append((a + j, a + (j + 1) % seg, b + (j + 1) % seg, b + j))
    # yuvarlak uçlar
    for uc, yon in ((0, -1), (n - 1, 1)):
        teg = ((yol[1] - yol[0]) if uc == 0 else (yol[-1] - yol[-2])).normalized() * yon
        merkez = yol[uc]
        halka = list(range(uc * seg, uc * seg + seg))
        for k in range(1, 5):
            th = math.pi / 2 * k / 5
            yeni = []
            for h in halka:
                yeni.append(len(v))
                v.append(merkez + (v[uc * seg + halka.index(h)] - merkez) * math.cos(th) + teg * rad[uc] * math.sin(th))
                t_.append(uc / (n - 1))
            for j in range(seg):
                dort = (halka[j], halka[(j + 1) % seg], yeni[(j + 1) % seg], yeni[j])
                f.append(dort if yon > 0 else dort[::-1])
            halka = yeni
        v.append(merkez + teg * rad[uc])
        t_.append(uc / (n - 1))
        for j in range(seg):
            uc3 = (halka[j], halka[(j + 1) % seg], len(v) - 1)
            f.append(uc3 if yon > 0 else uc3[::-1])
    return nesne(ad, v, f, mal, ebeveyn, nitelik={'t': t_})


def bos(ad, ebeveyn=None, yer=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(ad, None)
    bpy.context.scene.collection.objects.link(o)
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    if ebeveyn:
        o.parent = ebeveyn
    return o


def sil(kok):
    """kok boş nesnesini ve altındakileri mesh'leriyle siler."""
    for c in list(kok.children):
        sil(c)
    d = kok.data
    bpy.data.objects.remove(kok, do_unlink=True)
    if d and d.users == 0 and isinstance(d, bpy.types.Mesh):
        bpy.data.meshes.remove(d)
