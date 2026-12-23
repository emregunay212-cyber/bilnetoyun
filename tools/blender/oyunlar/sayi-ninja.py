"""Sayı Ninja çizimleri: Işık Ninjası Zıp, kâğıt fenerler (sönük / yanık), beş bahçe (bambu, kiraz, göl, akçaağaç, şenlik).
Zıp'ın elinde hiçbir şey yoktur; fenerler kesilmez, yakılır. Tapınak ve heykel çizilmez: çay evi, köprü, taş fener olur.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/sayi-ninja.py -- --cikis <klasör> [--parca zip_*,fener_*] [--ornek 14]
Kamera karşıdan, 6° yukarıdan. Fenerlerin dayanak noktası sayının ortasıdır; oyunda yarıçap 34 px = ölçek 1.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

EG = 6
PI2 = 2 * math.pi
S, COS = math.sin, math.cos

# ---------------------------------------------------------------- Işık Ninjası
K.PALET['zip'].update(atki='#e2463f', atki2='#b82f2e')
GECE = lambda: malzeme('gece', '#2c3c78', 0.72, r2='#4a63ad', aralik=(-1.3, 1.5), sss=0.05)
GECE2 = lambda: malzeme('gece2', '#3a4f94', 0.70)
SERIT = lambda: malzeme('gserit', '#7f9be0', 0.6)
KIZIL = lambda: malzeme('kizil', '#e2463f', 0.62, sss=0.06, r2='#ff6a55', nitelik='t', aralik=(0.2, 1.0))
KIZIL2 = lambda: malzeme('kizil2', '#b82f2e', 0.66)
ALTIN = lambda: malzeme('altin', '#ffb92a', 0.22, kaplama=0.8, r2='#ffe07a', aralik=(-0.5, 0.5), isima=0.10)


def kapuson(bas):
    """Yüzü açık bırakan kapüşon: kutbu yüze (+x) bakan kabuk; yüz açıklığı kendi kenar şeridiyle biter."""
    m, r = Vector((-0.02, 0, 1.06)), (1.40, 1.44, 1.27)
    n, hal = 72, 30

    def esik(f):                                              # açıklığın kenarı: yanda geniş, alında dar, çenede en geniş
        y, z = abs(COS(f)), S(f)
        return math.radians(50 + 6 * y - (13 * z if z > 0 else 16 * z))
    v, fc = [], []
    for i in range(hal):
        for j in range(n):
            f = PI2 * j / n
            t = esik(f) + (math.pi - esik(f)) * i / (hal - 1)
            k = 1 + 0.10 * max(0, -COS(t)) ** 3 * max(0, 0.4 + S(f) * S(t))      # arkada hafif sivri uç
            v.append((m.x + r[0] * COS(t) * k, m.y + r[1] * S(t) * COS(f), m.z + r[2] * S(t) * S(f)))
    for i in range(hal - 1):
        for j in range(n):
            fc.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    o = nesne('kapuson', v, fc, GECE(), bas)
    o.modifiers.new('k', 'SOLIDIFY').thickness = 0.10
    kenar = [v[j] for j in range(n)] + [v[0]]
    boru('kenar', kenar, [0.105] * len(kenar), SERIT(), bas, n=120, seg=14)
    u = v[n // 4]                                             # alnındaki ışık düğmesi
    kure('dugme', (u[0] + 0.05, 0, u[2] + 0.02), (0.12, 0.22, 0.22), ALTIN(), bas, rot=(0, -32, 0), seg=28, hal=18)


def kumas(ad, orta, en, burkul, mal, catal=0.0):
    """Kumaş şerit: orta çizgi boyunca eni değişen, kendi ekseninde burkulan ince bant; ucu isteğe göre çatallı."""
    n, m = 60, 9
    yol, gen, bur = egri(orta, n), egri(list(en), n), egri(list(burkul), n)
    v, f = [], []
    for i, p in enumerate(yol):
        t = (yol[min(i + 1, n - 1)] - yol[max(i - 1, 0)]).normalized()
        dik = Vector((-t.z, 0, t.x)).normalized()
        w = dik * COS(bur[i]) + Vector((0, 1, 0)) * S(bur[i])
        for k in range(m):
            q = 2 * k / (m - 1) - 1
            u = i / (n - 1)
            v.append(p + w * (q * gen[i]) - t * (catal * (1 - abs(q)) * max(0, (u - 0.6) / 0.4)) + Vector((0, -0.05 * (1 - q * q), 0)))
    for i in range(n - 1):
        for k in range(m - 1):
            f.append((i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k))
    o = nesne(ad, [tuple(q) for q in v], f, mal, C.KOK, nitelik={'t': [i / (n - 1) for i in range(n) for _ in range(m)]})
    y = o.modifiers.new('k', 'SOLIDIFY')
    y.thickness, y.offset = 0.09, 0
    y = o.modifiers.new('b', 'BEVEL')
    y.width, y.segments = 0.035, 2
    return o


def atki_uc(gov, faz, kalk, uzun):
    """Uçuşan uzun atkı: ensedeki düğümden ekranın soluna, gövde nasıl eğilirse eğilsin. kalk: ucun yüksekliği (birim)."""
    bpy.context.view_layer.update()
    b = gov.matrix_world @ Vector((-0.15, -0.70, 2.20))
    for j, (dz, boy, mal, en) in enumerate(((0.10, 1.0, KIZIL(), 1.0), (-0.26, 0.68, KIZIL2(), 0.86))):
        N = [tuple(b)]
        for i in range(1, 8):
            u = i / 7 * boy
            N.append((b.x - 0.15 - uzun * u, b.y - 0.25 - 0.30 * u + 0.10 * S(faz + i + j), b.z + dz + kalk * u - 0.35 * S(math.pi * u) * (1 if kalk > 0 else 0.4) + (0.08 + 0.26 * u) * S(faz + i * 1.15 + j * 0.9)))
        kumas('atkim', N, [e * en for e in (0.16, 0.30, 0.40, 0.45, 0.47, 0.50, 0.53, 0.55)], [0.2 + 0.55 * S(faz * 1.3 + i * 1.05 + j) for i in range(8)], mal, catal=0.42)
    kure('dugumk', (b.x - 0.05, b.y - 0.18, b.z + 0.02), (0.26, 0.22, 0.27), KIZIL2(), C.KOK, seg=22, hal=14)


def ninja(poz, donuk, faz=0.0, kalk=0.6, uzun=2.6, kuyruk=0.0):
    kok = sincap('zip', poz, donuk, kuyruk)
    parca = {}
    for o in list(kok.children_recursive):
        ad = o.name.split('.')[0]
        parca.setdefault(ad, []).append(o)
    for ad, mal in (('gövde', GECE()), ('karin', GECE2()), ('kol_l', GECE()), ('kol_r', GECE()), ('bacak_l', GECE()), ('bacak_r', GECE()), ('ayak_l', KIZIL2()), ('ayak_r', KIZIL2())):
        for o in parca.get(ad, []):
            o.data.materials.clear()
            o.data.materials.append(mal)
    for ad in ('percem', 'atkiuc', 'dugum'):
        for o in parca.get(ad, []):
            sil(o)
    bas, gov = parca['bas'][0], parca['govde'][0]
    kapuson(bas)
    # kuşak: belde kızıl halka, önde düğüm
    h = [(0.99 * COS(PI2 * i / 28) + 0.03, 0.93 * S(PI2 * i / 28), 1.12 + 0.05 * COS(PI2 * i / 28)) for i in range(29)]
    boru('kusak', h, [0.17] * 29, KIZIL2(), gov, n=70, seg=14)
    for s in (-1, 1):                                         # çapraz yaka
        boru('yaka', [(0.42, 0.62 * s, 2.02), (0.86, 0.26 * s, 1.68), (1.00, -0.10 * s, 1.30)], (0.10, 0.11, 0.09), SERIT(), gov, n=16, seg=10)
    for y, z in ((-0.42, 0.74), (-0.24, 0.62)):
        boru('kusakuc', [(0.90, -0.36, 1.10), (1.04, y * 0.95, 0.92), (1.02, y, z)], (0.09, 0.13, 0.13), KIZIL2(), gov, n=12, seg=12, yassi=0.5)
    kure('kusakd', (0.93, -0.36, 1.12), (0.17, 0.20, 0.18), KIZIL2(), gov, seg=20, hal=14)
    atki_uc(gov, faz, kalk, uzun)
    return kok


def zip_kare(ad, poz, donuk=-52, **k):
    def f():
        ninja(poz, donuk, **k)
        cekim(ad, 104, 92, 62, 84, 5, EG)
    return ad, f


def zipler():
    L = []
    for i in range(4):                                        # bekleme: iki eli göğsünde birleşik, nefes, atkı dalgası
        a = PI2 * i / 4
        L.append(zip_kare(f'zip_dur_{i}', K.poz(ezil=1 + 0.022 * S(a), bas_yer=(0, 0.05 * S(a - 0.5)), bas=(0, 2 + 2 * S(a), 0), ayak_l=(0.10, 0, 0), ayak_r=(-0.12, 0, 0),
                                                el_l=(1.12, 0.16, 1.62 + 0.03 * S(a)), el_r=(1.14, 0.06, 1.74 + 0.03 * S(a)), kuyruk=0.5 * S(a), kulak=3 * S(a), goz='kirp' if i == 3 else 'acik'),
                          -56, faz=a, kalk=0.75 + 0.15 * S(a), uzun=3.0))
    S4 = [dict(egil=26, kalca=0.5, ezil=1.10, bas=(0, 20, 0), ayak_l=(-0.75, 0.10, -58), ayak_r=(0.10, 0.45, -30), el_l=(-0.70, 1.15, 1.55), el_r=(1.05, 0.95, 2.35), kuyruk=-0.7, kuyruk_yat=0.6, kulak=-28),
          dict(egil=52, kalca=0.9, ezil=1.10, bas=(0, 42, 0), ayak_l=(-1.55, 0.95, -78), ayak_r=(-1.05, 1.15, -62), el_l=(-0.65, 1.05, 1.20), el_r=(1.35, 0.55, 2.75), kuyruk=-0.6, kuyruk_yat=0.9, kulak=-38),
          dict(egil=30, kalca=0.9, ezil=0.94, bas=(0, 22, 0), ayak_l=(0.55, 1.10, 10), ayak_r=(0.05, 1.25, -8), el_l=(0.75, 1.15, 1.30), el_r=(1.10, 0.95, 1.75), kuyruk=0.3, kuyruk_yat=0.7, kulak=-22),
          dict(egil=-8, kalca=0.7, ezil=1.05, bas=(0, -8, 0), ayak_l=(0.55, 0.60, 16), ayak_r=(0.05, 0.45, 10), el_l=(-0.40, 1.55, 2.60), el_r=(0.75, 1.50, 2.75), kuyruk=0.9, kuyruk_yat=-0.2, kulak=18)]
    for i, p in enumerate(S4):
        L.append(zip_kare(f'zip_sicra_{i}', K.poz(agiz='acik', **p), -34, faz=i * 1.4, kalk=(-0.5, 0.2, 0.7, 2.2)[i], uzun=(3.3, 3.7, 3.3, 2.0)[i]))
    for i in range(2):                                        # fenere konuş: çömelmiş, bir eli önde
        L.append(zip_kare(f'zip_kon_{i}', K.poz(ezil=(0.80, 0.90)[i], egil=(16, 8)[i], bas=(0, (10, 6)[i], 0), ayak_l=(0.42, 0, 0), ayak_r=(-0.40, 0, 0), el_l=(0.95, 0.62, (0.55, 0.95)[i]), el_r=((-0.55, 1.05)[i], (1.35, 0.95)[i], (2.15, 2.25)[i]),
                                                kuyruk=(0.7, 0.2)[i], kuyruk_yat=-0.1, kulak=(16, -6)[i], agiz='gulus'), -40, faz=2 + i, kalk=(1.9, 1.2)[i], uzun=(2.4, 2.9)[i]))
    for i in range(4):
        a = PI2 * i / 4
        h = max(0.0, S(a))
        L.append(zip_kare(f'zip_sevinc_{i}', K.poz(kalca=0.60 * h, ezil=1 + 0.09 * S(a), bas=(6 * COS(a), 6 * h, 0), ayak_l=(0.25, 0.42 * h, -14 * h), ayak_r=(-0.25, 0.42 * h, -14 * h),
                                                   el_l=(-0.25, 1.45, 2.15 + 0.7 * h), el_r=(0.80, 1.40, 2.20 + 0.75 * h), kuyruk=0.8 * S(a + 1), kulak=-14 * S(a), goz='mutlu', agiz='acik'), -60, faz=a, kalk=1.0 - 1.1 * h, uzun=2.9))
    for i in range(2):                                        # şaşkın: kulaklar yana, eller yanakta
        L.append(zip_kare(f'zip_saskin_{i}', K.poz(kalca=0.25, ezil=1.06 - 0.05 * i, bas=((-7, 7)[i], 6, 0), ayak_l=(0.30, 0.28, 14), ayak_r=(-0.20, 0.30, -16), el_l=(0.75, 1.10, 2.25), el_r=(0.85, 1.05, 2.30),
                                                   kuyruk=0.9, kuyruk_yat=0.5, kulak=34, agiz='acik'), -60, faz=1.5 + 2 * i, kalk=2.1, uzun=1.7))
    return L


# ---------------------------------------------------------------- kâğıt fenerler
def kagit(yanik):
    """Ortası açık, kenara doğru koyulaşan kâğıt; yanıkken yalnız kendi ışığıyla görünür (renk taşmasın)."""
    ad = 'kagit_yanik' if yanik else 'kagit_sonuk'
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = malzeme(ad, '#1c0d02' if yanik else '#fff6e0', 0.9 if yanik else 0.8)
    nt = m.node_tree
    p, lw, ra = nt.nodes['Principled BSDF'], nt.nodes.new('ShaderNodeLayerWeight'), nt.nodes.new('ShaderNodeValToRGB')
    lw.inputs['Blend'].default_value = 0.5
    ra.color_ramp.interpolation = 'EASE'
    E = ra.color_ramp.elements
    E[0].position, E[0].color, E[1].position, E[1].color = (0.0, renk('#fff0b4'), 0.92, renk('#f0861a')) if yanik else (0.0, renk('#fff5df'), 0.95, renk('#e0bd80'))
    o = E.new(0.42)
    o.color = renk('#ffcf55' if yanik else '#fdeac4')
    nt.links.new(lw.outputs['Facing'], ra.inputs[0])
    if yanik:
        nt.links.new(ra.outputs[0], p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = 0.97
        p.inputs['Specular IOR Level'].default_value = 0.0
    else:
        nt.links.new(ra.outputs[0], p.inputs['Base Color'])
    return m


AHSAP = lambda: malzeme('fahsap', '#5a3a34', 0.5, kaplama=0.35, r2='#7a5046', aralik=(-0.3, 0.3))
SARI = lambda: malzeme('fsari', '#e8a83a', 0.3, kaplama=0.6)
PUSKUL = lambda: malzeme('puskul', '#e2463f', 0.7, r2='#b82f2e', nitelik='t', aralik=(0.1, 0.9))


def donel(ad, profil, mal, n=96, ex=1.0, ey=1.0, eb=None):
    """(yarıçap, z) kesitini düşey eksende döndürür; ex/ey kesiti yassıltır."""
    v = [(r * COS(PI2 * j / n) * ex, r * S(PI2 * j / n) * ey, z) for r, z in profil for j in range(n)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(profil) - 1) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(profil) - 1) * n, len(profil) * n))]
    return nesne(ad, v, f, mal, eb or C.KOK)


def kapak(z, r, yon, ex=1.0):
    donel('kapak', [(r * 0.55, z - 0.02 * yon), (r, z), (r * 1.06, z + 0.16 * yon), (r * 0.98, z + 0.40 * yon), (r * 0.5, z + 0.52 * yon)][::yon], AHSAP(), ex=ex, ey=min(1.0, ex))
    boru('kapakser', [(r * 1.05 * ex * COS(PI2 * i / 40), r * 1.05 * min(1, ex) * S(PI2 * i / 40), z + 0.03 * yon) for i in range(41)], [0.075] * 41, SARI(), C.KOK, n=90, seg=8)


def aski(z):
    boru('halka', [(0.42 * COS(math.pi * i / 10), 0, z + 0.62 * S(math.pi * i / 10)) for i in range(11)], [0.085] * 11, SARI(), C.KOK, n=26, seg=10)


def puskul(z):
    kure('boncuk', (0, 0, z - 0.16), 0.25, SARI(), C.KOK, seg=22, hal=14)
    boru('puskul', [(0, 0, z - 0.34), (0.02, 0, z - 0.70), (0.03, 0, z - 1.30)], (0.17, 0.27, 0.36), PUSKUL(), C.KOK, n=18, seg=26, kabart=lambda t, a: 1 + 0.16 * abs(COS(5 * a)))


def govde_profil(r, h, us, kes, dilim, n=70):
    """Üstel elips kesit; dilim: kâğıdın yumuşak boğumları."""
    P = []
    for i in range(n):
        z = -kes + 2 * kes * i / (n - 1)
        q = (1 - abs(z / h) ** us) ** (1 / us)
        P.append((r * q * (1 + 0.0045 * COS(PI2 * dilim * (z + kes) / (2 * kes))), z))
    return P


def altin_yuz(r):
    """Düz yüzlü fenerin ışığı: ortada açık, kenara doğru koyu altın (yuvarlakta bunu bakış açısı yapar)."""
    m = bpy.data.materials.new('altinyuz')
    nt = m.node_tree
    nt.nodes.clear()
    ck, em, ra = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeValToRGB')
    tc, ol, uz = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeVectorMath'), nt.nodes.new('ShaderNodeVectorMath')
    ol.operation, uz.operation = 'MULTIPLY', 'LENGTH'
    ol.inputs[1].default_value = (1 / r, 0, 1 / r)
    e = ra.color_ramp.elements
    e[0].position, e[0].color = 0.10, renk('#ffeaa2')
    e[1].position, e[1].color = 1.0, renk('#f79a26')
    o = e.new(0.62)
    o.color = renk('#ffc548')
    nt.links.new(tc.outputs['Object'], ol.inputs[0]); nt.links.new(ol.outputs[0], uz.inputs[0]); nt.links.new(uz.outputs['Value'], ra.inputs[0])
    nt.links.new(ra.outputs[0], em.inputs['Color']); nt.links.new(em.outputs[0], ck.inputs[0])
    return m


def fener(bicim, yanik):
    def f():
        M_ = kagit(yanik)
        geri = isik_ayari(0.75, 0.8, 0.5, 0.9) if yanik else isik_ayari(0.74, 0.75, 0.35, 0.98)
        if bicim == 'yuvarlak':
            donel('g', govde_profil(3.45, 3.22, 2.15, 2.86, 8), M_)
            kapak(2.84, 1.62, 1); kapak(-2.84, 1.62, -1); aski(3.30); puskul(-3.30)
            olcu = (80, 104, 40, 46)
        elif bicim == 'uzun':
            donel('g', govde_profil(3.02, 4.05, 3.4, 3.72, 10), M_)
            kapak(3.70, 1.75, 1); kapak(-3.70, 1.75, -1); aski(4.16); puskul(-4.16)
            olcu = (72, 122, 36, 54)
        elif bicim == 'genis':
            donel('g', govde_profil(5.55, 3.12, 2.7, 2.86, 8), M_, n=128, ey=0.60)
            kapak(2.84, 2.5, 1, 1.0); kapak(-2.84, 2.5, -1, 1.0); aski(3.30); puskul(-3.30)
            olcu = (122, 104, 61, 46)
        else:                                                 # altıgen pano: yüzü düz, çerçevesi ahşap
            R = 3.95
            A6 = [(R * COS(math.pi / 3 * i), R * 0.93 * S(math.pi / 3 * i)) for i in range(6)]
            levha('kagit', [(x * 0.95, z * 0.95) for x, z in A6], 1.5, altin_yuz(R) if yanik else M_, C.KOK, pah=0.3)
            for i in range(6):
                (xa, za), (xb, zb) = A6[i], A6[(i + 1) % 6]
                boru('cerceve', [(xa, -0.55, za), ((xa + xb) / 2, -0.55, (za + zb) / 2), (xb, -0.55, zb)], (0.30, 0.27, 0.30), AHSAP(), C.KOK, n=10, seg=14)
                kure('kose', (xa, -0.60, za), 0.40, SARI(), C.KOK, seg=22, hal=14)
            aski(3.75); puskul(-3.80)
            olcu = (92, 108, 46, 48)
        cekim(f'fener_{bicim}_{"yanik" if yanik else "sonuk"}', *olcu, 3.5, 3)
        geri()
    return f


# ---------------------------------------------------------------- uçuşanlar
def yaprak_mesh(ad, cevre, mal, kiv=0.25, eb=None):
    """Düz yaprak: (x, z) çevresinden ince levha, hafif kıvrık."""
    o = levha(ad, cevre, 0.10, mal, eb or C.KOK, pah=0.04)
    o.rotation_euler = (math.pi / 2 - kiv, 0.15, 0)
    return o


def akca(r, mal, eb=None, yer=(0, 0), y=0.0, don=0.0):
    """Akçaağaç yaprağı: beş sivri dilim."""
    P = []
    D = ((90, 1.0), (38, 0.92), (-12, 0.70), (-60, 0.42), (-120, 0.42), (192, 0.70), (142, 0.92))
    A = sorted(D, key=lambda d: d[0] % 360)
    for i, (a, u) in enumerate(A):
        b, w = A[(i + 1) % len(A)]
        fark = (b - a) % 360
        t = math.radians(a + don)
        P.append((yer[0] + r * u * COS(t), yer[1] + r * u * S(t)))
        for q, k in ((0.22, 0.62), (0.5, 0.36), (0.78, 0.62)):
            t = math.radians(a + don + fark * q)
            uu = u if q < 0.5 else w
            P.append((yer[0] + r * uu * k * COS(t), yer[1] + r * uu * k * S(t)))
    return levha('akca', P, 0.12, mal, eb or C.KOK, y=y, pah=0.04)


def ucusan(ad):
    def f():
        if ad == 'yaprak_0':
            yaprak_mesh('b', [(-1.5, 0), (-0.8, 0.30), (0.1, 0.36), (0.9, 0.22), (1.6, 0), (0.9, -0.16), (0.1, -0.24), (-0.8, -0.18)], malzeme('byaprak', '#4fa274', 0.6, r2='#8fd0a0', eksen='x', aralik=(-1.5, 1.6)))
        elif ad == 'yaprak_1':
            akca(1.35, malzeme('ayaprak', '#d9482e', 0.55, r2='#ff8a3c', eksen='y', aralik=(-1.0, 1.4)))
            boru('sap', [(0, 0, -0.3), (0.06, 0, -0.9), (0.2, 0, -1.35)], (0.06, 0.05, 0.05), KIZIL2(), C.KOK, n=8, seg=8)
        else:                                                 # kiraz yaprağı: ucu çentikli
            g = 1.0 if ad.endswith('0') else 0.72
            yaprak_mesh('k', [(0, -1.0), (0.55 * g, -0.45), (0.80 * g, 0.25), (0.52 * g, 0.85), (0.16, 0.92), (0, 0.66), (-0.16, 0.92), (-0.52 * g, 0.85), (-0.80 * g, 0.25), (-0.55 * g, -0.45)],
                        malzeme('kpembe', '#f58fae', 0.6, r2='#ffd3df', eksen='y', aralik=(-0.9, 0.9), sss=0.15), kiv=0.1 if g == 1 else 0.7)
        cekim(ad, 36, 34, 18, 17, 3, EG)
    return f


def parilti(i):
    def f():
        r, ic = ((1.35, 0.26), (0.95, 0.20), (0.62, 0.16))[i]
        P = [((r if k % 2 == 0 else ic) * COS(math.pi * k / 4 + math.pi / 2), (r if k % 2 == 0 else ic) * S(math.pi * k / 4 + math.pi / 2)) for k in range(8)]
        levha('p', P, 0.4, malzeme('parilti', '#ffd45a', 0.3, isima=0.55, r2='#fff3b8', eksen='y', aralik=(-1, 1)), C.KOK, pah=0.08)
        cekim(f'parilti_{i}', 32, 32, 16, 16, 3, EG)
    return f


# ================================================================ bahçeler
SIS = {'bambu': '#e8f3e4', 'kiraz': '#fbeef0', 'gol': '#e2f2f1', 'akca': '#fdf0dc', 'senlik': '#b9b7e4'}
UG, UY, UAX, UAY = 1536, 560, 768, 548                        # uzak katman karesi; zemin çizgisi alttan 12 px yukarıda


def kopya(o, yer, rot=(0, 0, 0), olcek=1.0, eb=None):
    """Aynı mesh'i paylaşan kopya (yaprak, çiçek): binlercesi belleği doldurmaz."""
    k = bpy.data.objects.new(o.name, o.data)
    bpy.context.scene.collection.objects.link(k)
    k.location, k.rotation_euler = yer, [math.radians(a) for a in rot]
    k.scale = (olcek,) * 3 if isinstance(olcek, (int, float)) else olcek
    k.parent = eb or C.KOK
    return k


def sakla(o):
    """Kalıp nesne: kendisi görünmez, kopyaları görünür."""
    o.location = (0, 500, -500)
    return o


def tepe(x, y, r, b, ust, alt, tohum, sivri=3.4, lob=0.07, sis=0.55, agac=None):
    """Sisin içinden yükselen yuvarlak kaya tepe; dibi sise karışır. agac: (renk, renk2) sırtındaki ağaç öbekleri."""
    rnd = random.Random(tohum)
    F = [rnd.uniform(0, 6.3) for _ in range(4)]

    def bicim(a, c, z):
        if z < 0:
            return (a, c, z * 0.05)
        q = max(1e-4, 1 - z ** sivri) ** 0.5 / max(1e-3, (1 - z * z) ** 0.5)
        f = math.atan2(c, a)
        q *= 1 + lob * COS(3 * f + F[0]) + 0.6 * lob * COS(7 * f + F[1] + 2.2 * z) + 0.35 * lob * COS(13 * f + F[2] - 3 * z)
        return (a * q + 0.10 * S(3.1 * z + F[3]) * (1 - z), c * q, z)
    M_ = malzeme(f'tepe{ust}{alt}{round(b)}', alt, 0.95, r2=ust, aralik=(b * 0.06, b * (0.45 + sis * 0.6)), isima=0.10)
    kure('tepe', (x, y, -0.5), (r, r * 0.7, b), M_, C.KOK, sekil=bicim, seg=110, hal=70)
    if agac:                                                 # doruğa ve omuzlara tutunmuş küçük çamlar
        A, G = malzeme('tag' + agac[0], agac[0], 0.9, r2=agac[1], eksen='z', aralik=(-0.5, 0.6), isima=0.06), malzeme('tagg' + agac[0], agac[0], 0.9)
        for k in range(agac[2] if len(agac) > 2 else 5):
            u = rnd.uniform(0.955, 0.998) if k < 3 else rnd.uniform(0.72, 0.93)
            f = (-1, 1, 0.15)[k] * rnd.uniform(0.3, 1.1) if k < 3 else rnd.choice((-1, 1)) * rnd.uniform(1.0, 1.4)
            q = r * max(0.02, 1 - u ** sivri) ** 0.5
            X, Y, Z, h = x + q * S(f), y - q * 0.7 * COS(f), b * u - 0.7, rnd.uniform(2.6, 4.4)
            e = rnd.choice((-1, 1)) * rnd.uniform(0.2, 0.7)
            boru('cg', [(X, Y, Z), (X + 0.5 * e, Y, Z + 0.5 * h), (X + 0.2 * e, Y, Z + 0.92 * h)], (0.20, 0.15, 0.08), G, C.KOK, n=10, seg=8)
            for dx, dz, w in ((0.0, 0.98, 1.0), (-0.75, 0.74, 0.95), (0.85, 0.62, 1.05), (-0.45, 0.46, 0.8)):
                kure('cy', (X + dx * h * 0.36 + 0.3 * e, Y - 0.2, Z + dz * h), (0.42 * h * w * 0.75, 0.9, 0.13 * h), A, C.KOK, sekil=lambda a, c, z: (a, c, z if z > 0 else z * 0.35), seg=20, hal=12)


def sis_perdesi(y, z0, z1, r, guc=0.9):
    """Katmanların arasına dikey sis: altta yoğun, yukarı doğru erir (saydam)."""
    ad = f'sis{r}{y}'
    m = bpy.data.materials.new(ad)
    nt = m.node_tree
    nt.nodes.clear()
    ck, mx, tr, em = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeMixShader'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeEmission')
    tc, ay, es = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeMapRange')
    em.inputs['Color'].default_value = renk(r)
    es.interpolation_type = 'SMOOTHERSTEP'
    es.inputs['From Min'].default_value, es.inputs['From Max'].default_value = z0, z1
    es.inputs['To Min'].default_value, es.inputs['To Max'].default_value = guc, 0.0
    nt.links.new(tc.outputs['Object'], ay.inputs[0]); nt.links.new(ay.outputs['Z'], es.inputs['Value']); nt.links.new(es.outputs[0], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], ck.inputs[0])
    nesne('sis', [(-130, y, -6), (130, y, -6), (130, y, z1), (-130, y, z1)], [(0, 1, 2, 3)], m, C.KOK, duz=True)


def bambu(x, y, boy, r, sap, yap, rnd, egik=0.0, yaprak=(0.35, 1.0), n_dal=5, yb=1.0, koyu=None):
    """Boğumlu bambu gövdesi + sarkan yaprak öbekleri. yaprak: gövdenin hangi aralığında dal çıkar."""
    L = 3.3 * max(0.75, r ** 0.35)
    n, m = max(24, int(boy / L * 14)), 22
    v, f = [], []

    def ek(z):
        return x + egik * (z / boy) ** 2 * boy
    for i in range(n + 1):
        z = boy * i / n
        q = r * (1 - 0.22 * z / boy)
        k = (z % L) / L
        q *= 1 - 0.05 * S(math.pi * k) + 0.16 * math.exp(-((min(k, 1 - k) * L / (0.22 * max(r, 0.5))) ** 2))
        for j in range(m):
            v.append((ek(z) + q * COS(PI2 * j / m), y + q * S(PI2 * j / m), z))
    for i in range(n):
        for j in range(m):
            f.append((i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j))
    nesne('bambu', v, f, sap, C.KOK)
    if koyu:
        z = L
        while z < boy:
            q = r * (1 - 0.22 * z / boy) * 1.10
            boru('bogum', [(ek(z) + q * COS(PI2 * i / 20), y + q * S(PI2 * i / 20), z - 0.10 * r) for i in range(21)], [0.085 * r] * 21, koyu, C.KOK, n=44, seg=8)
            z += L
    kal = bpy.data.objects.get('bypk' + yap.name) or sakla(yaprak_kalip('bypk' + yap.name, yap))
    for d in range(n_dal):
        z = L * round(boy * rnd.uniform(*yaprak) / L)
        yon = rnd.choice((-1, 1)) if n_dal > 1 else 1
        u = rnd.uniform(1.6, 3.4) * yb
        uc = (ek(z) + yon * u, y - rnd.uniform(0.2, 1.4), z + rnd.uniform(0.6, 1.7) * yb)
        boru('dal', [(ek(z), y - r * 0.6, z), (ek(z) + yon * u * 0.5, y - 0.6, z + 0.9 * yb), uc], (0.10 * yb, 0.07 * yb, 0.03), sap, C.KOK, n=12, seg=8)
        for q in range(9):
            t = 0.35 + 0.65 * q / 8
            px, pz = ek(z) + yon * u * t, z + (0.9 * min(1, t * 2) + 0.5 * max(0, t - 0.5)) * yb
            a = (-38 - 62 * rnd.random()) if q % 2 else (-150 + 60 * rnd.random())
            if yon < 0:
                a = 180 - a
            kopya(kal, (px, y - 0.7 - 0.25 * q, pz), (rnd.uniform(-22, 22), -a, 0), rnd.uniform(0.85, 1.35) * yb)


def yaprak_kalip(ad, mal):
    """Uzun bambu yaprağı: sapı sıfırda, +x'e uzanır, ortası hafif katlı."""
    v, f, n = [], [], 12
    for i in range(n + 1):
        u = i / n
        g = 0.30 * S(math.pi * u ** 0.62) ** 0.9 + 0.004
        for q in (-1, 0, 1):
            v.append((2.5 * u, -0.10 * abs(q) * g * 3, q * g - 0.28 * u * u))
    for i in range(n):
        for q in range(2):
            f.append((i * 3 + q, i * 3 + q + 1, (i + 1) * 3 + q + 1, (i + 1) * 3 + q))
    o = nesne(ad, v, f, mal, C.KOK)
    o.modifiers.new('k', 'SOLIDIFY').thickness = 0.04
    return o


def bulut_agac(x, y, b, gv, T1, T2, rnd, gen=1.0, dal=True):
    """Bonzai gibi eğri gövde + yastık yastık taç (kiraz, akçaağaç)."""
    e = rnd.choice((-1, 1)) * rnd.uniform(0.4, 1.0)
    boru('agv', [(x, y, -0.4), (x + 0.3 * e, y, b * 0.28), (x - 0.25 * e, y, b * 0.52), (x + 0.5 * e, y, b * 0.80)], (0.085 * b, 0.060 * b, 0.050 * b, 0.030 * b), gv, C.KOK, n=26, seg=16)
    M_ = malzeme(f'tac{T1}{round(b)}', T1, 0.9, r2=T2, aralik=(b * 0.42, b * 1.12), sss=0.05, isima=0.08)
    P = [(0, 0.92, 0.34), (-0.36, 0.76, 0.27), (0.38, 0.78, 0.28), (-0.62, 0.60, 0.20), (0.64, 0.62, 0.21), (0.08, 0.66, 0.30)]
    for px, pz, r in P:
        X, Z, R_ = x + px * b * gen + rnd.uniform(-0.04, 0.04) * b, b * (pz + rnd.uniform(-0.03, 0.03)), r * b
        T = [(X, y - 0.3, Z, R_ * 0.92, R_ * 0.8, R_ * 0.60)]
        for i in range(6):
            a = PI2 * i / 6 + rnd.random()
            T.append((X + 0.62 * R_ * COS(a), y - 0.3 - 0.35 * R_ * S(a), Z + rnd.uniform(-0.10, 0.22) * R_, R_ * rnd.uniform(0.36, 0.52)))
        for t in T:
            kure('tac', t[:3], t[3:] if len(t) > 4 else t[3], M_, C.KOK, seg=30, hal=20)
        if dal and abs(px) > 0.3:
            boru('dal', [(x, y, b * 0.42), (x + px * b * 0.5, y, b * 0.52), (X, y, Z - R_ * 0.2)], (0.036 * b, 0.028 * b, 0.018 * b), gv, C.KOK, n=14, seg=10)


def cayevi(x, y, o, cati, duvar, isik=0.5, sac=1.15):
    """Küçük çay evi: ahşap direkler, kâğıt pencereler, geniş saçaklı sade çatı."""
    b = bos('ev', C.KOK, (x, y, 0))
    b.scale = (o,) * 3
    AH = malzeme('evah' + duvar, '#7b5a4c', 0.8)
    kutu('taban', (0, 0, 0.35), (9.4, 5, 0.7), AH, b, pah=0.12)
    kutu('govde', (0, 0, 2.7), (8.0, 4, 4.2), malzeme('evd' + duvar, duvar, 0.85), b, pah=0.1)
    PEN = malzeme('pencere', '#ffe3a0', 0.6, isima=isik)
    for px, w in ((-2.3, 2.6), (1.7, 3.6)):
        kutu('pen', (px, -2.05, 2.75), (w, 0.2, 2.7), PEN, b, pah=0.05)
        for i in range(4):
            kutu('cita', (px - w / 2 + w * i / 3, -2.2, 2.75), (0.13, 0.14, 2.8), AH, b, pah=0.03)
        for z in (1.42, 2.75, 4.08):
            kutu('cita', (px, -2.2, z), (w + 0.1, 0.14, 0.13), AH, b, pah=0.03)
    for px in (-4.0, 4.0):
        kutu('direk', (px, -2.1, 2.7), (0.36, 0.36, 4.4), AH, b, pah=0.08)
    P = [(-6.4 * sac, 4.55), (-6.55 * sac, 4.95), (-3.4, 6.25), (-2.4, 7.5), (2.4, 7.5), (3.4, 6.25), (6.55 * sac, 4.95), (6.4 * sac, 4.55)]
    levha('cati', P, 6.4, malzeme('cati' + cati, cati, 0.75), b, pah=0.18)
    kutu('mahya', (0, 0, 7.6), (5.4, 6.6, 0.5), AH, b, pah=0.18)
    return b


def kopru(x, y, gen, yuk, mal, mal2, ince=1.0):
    """Kavisli ahşap köprü: tabla, korkuluk, babalar."""
    def Z(u):
        return yuk * (1 - (2 * u - 1) ** 2) ** 1.0 + 0.6
    for yy in (-1.6, 1.6):
        boru('tabla', [(x - gen / 2 + gen * i / 12, y + yy, Z(i / 12)) for i in range(13)], [0.55 * ince] * 13, mal2, C.KOK, n=60, seg=12)
        for dz, r in ((2.6, 0.30), (1.5, 0.20)):
            boru('kork', [(x - gen / 2 + gen * i / 12, y + yy, Z(i / 12) + dz) for i in range(13)], [r * ince] * 13, mal, C.KOK, n=60, seg=12)
        for i in range(9):
            u = i / 8
            zz = Z(u)
            boru('baba', [(x - gen / 2 + gen * u, y + yy, zz - 0.4), (x - gen / 2 + gen * u, y + yy, zz + 3.0)], (0.30 * ince, 0.30 * ince), mal, C.KOK, n=4, seg=12)
            kure('top', (x - gen / 2 + gen * u, y + yy, zz + 3.2), 0.42 * ince, mal2, C.KOK, seg=18, hal=12)
    for i in range(26):
        u = (i + 0.5) / 26
        kutu('tahta', (x - gen / 2 + gen * u, y, Z(u) + 0.35), (gen / 26 * 0.86, 3.6, 0.28), mal, pah=0.06, rot=(0, -math.degrees(math.atan2(-4 * yuk * (2 * u - 1), gen)), 0))
    for px in (-0.28, 0.28):
        boru('ayak', [(x + px * gen, y - 1.5, -1), (x + px * gen, y - 1.5, Z(0.5 + px))], (0.42 * ince, 0.36 * ince), mal2, C.KOK, n=6, seg=14)


def uzak_cek(ad, isik=(0.72, 0.8, 0.6, 0.88)):
    geri = isik_ayari(*isik)
    cekim('uzak_' + ad, UG, UY, UAX, UAY, 1, EG)
    geri()


def zemin_tepe(renk1, renk2, y, z, tohum, n=12, r=16, bas=0.30):
    """Tepelerin önünde alçak, yumuşak sırtlar."""
    rnd = random.Random(tohum)
    M_ = malzeme(f'sirt{renk1}{y}', renk1, 0.95, r2=renk2, aralik=(-r * bas * 0.6, r * bas), isima=0.08)
    for i in range(n):
        x = -84 + 168 * (i + rnd.uniform(0.2, 0.8)) / n
        kure('sirt', (x, y + rnd.uniform(-1, 1), z), (r * rnd.uniform(0.9, 1.4), 6, r * bas * rnd.uniform(0.8, 1.2)), M_, C.KOK, seg=64, hal=36)


def uzak_bambu():
    m = SIS['bambu']
    for i, (x, r, b) in enumerate(((-66, 12, 33), (-47, 9, 44), (-29, 10, 30), (-8, 8, 24), (13, 9, 31), (31, 11, 46), (50, 9, 36), (68, 12, 42))):
        tepe(x, 90, r, b, '#aed4c4', m, 10 + i, agac=('#8fc2ad', '#aed6c3'))
    for i, (x, r, b) in enumerate(((-74, 13, 26), (-54, 10, 20), (56, 12, 24), (75, 11, 31), (-34, 9, 13), (36, 10, 15))):
        tepe(x, 60, r, b, '#9ccab4', '#dcefe0', 30 + i, agac=('#6fae92', '#93c8ac'))
    sis_perdesi(76, 2, 26, '#e4f2e4', 0.85)
    zemin_tepe('#cfe8d8', '#b0d8c0', 46, -2, 3)
    sis_perdesi(42, 0, 15, '#dff0e2', 0.80)
    rnd = random.Random(4)
    SP, YP = malzeme('ubsap', '#dcefe0', 0.9, r2='#8cc4a2', aralik=(0, 14), isima=0.08), malzeme('ubyap', '#8ec8a4', 0.9, isima=0.08)
    for i in range(46):                                       # uzak bambuluk: ortası seyrek, kenarları sık
        x = -78 + 156 * (i + rnd.uniform(0.1, 0.9)) / 46
        k = min(1, abs(x) / 42)
        if k < 0.35 and i % 3:
            continue
        bambu(x, 36 - 4 * rnd.random(), rnd.uniform(11, 15) + 13 * k * k, rnd.uniform(0.26, 0.40), SP, YP, rnd, rnd.uniform(-0.05, 0.05), (0.5, 1.0), 6, 1.0)
    cayevi(-33, 26, 0.92, '#7fa796', '#f3ead2', 0.35)
    rnd2 = random.Random(8)
    for x in (-42, -24, -20, 22, 27, 40):
        bulut_agac(x, 24, rnd2.uniform(4.5, 7), malzeme('ugv', '#8aa08e', 0.9), '#79b795', '#a5d6b4', rnd2)
    zemin_tepe('#b6dcc0', '#97ccaa', 20, -2.4, 5, 14, 14, 0.27)
    uzak_cek('bambu')


# ---------------------------------------------------------------- yan süsler (sol kenar; sağ aynadan)
YG, YY, YAX, YAY = 260, 620, 10, 612


def yan_bambu():
    rnd = random.Random(21)
    YP, YP2 = malzeme('bypr', '#3e9a6c', 0.6, r2='#79c98e', eksen='x', aralik=(0, 2.5)), malzeme('bypr2', '#2f7f5a', 0.65, r2='#58b07c', eksen='x', aralik=(0, 2.5))
    SP, SP2, KO = malzeme('bsap', '#5fae6c', 0.42, kaplama=0.3, r2='#8fcf7e', aralik=(0, 50)), malzeme('bsap2', '#4b9668', 0.5, r2='#6fb884', aralik=(0, 50)), malzeme('bogum', '#d9e8a0', 0.6)
    bambu(8.6, 5, 64, 0.72, SP2, YP2, rnd, 0.05, (0.35, 0.95), 9, 1.5, KO)
    bambu(1.4, 0, 66, 1.30, SP, YP, rnd, 0.015, (0.30, 0.95), 8, 1.7, KO)
    bambu(5.4, -3, 66, 1.02, SP, YP, rnd, 0.045, (0.42, 0.98), 9, 1.7, KO)
    bambu(12.8, 7, 34, 0.45, SP2, YP2, rnd, 0.10, (0.45, 1.0), 7, 1.3, KO)
    kal = bpy.data.objects['bypk' + YP.name]
    for i in range(110):                                      # tepeden ortaya sarkan yaprak saçağı
        u = rnd.random() ** 0.7
        x, z = 21.0 * u, 61.5 - 6.0 * u * rnd.random() - 8 * (1 - u) * rnd.random()
        kopya(kal, (x - 1, -5 - 3 * rnd.random(), z), (rnd.uniform(-25, 25), rnd.uniform(35, 120), 0), rnd.uniform(1.2, 2.1))
    cekim('yan_bambu', YG, YY, YAX, YAY, 1.5, EG)


# ---------------------------------------------------------------- ön şerit: 1536 px'te bir tekrar eder, dayanak üst yüzey çizgisi
T = 153.6
OG, OY, OAY = 1536, 130, 44


def tekrarla(x, pay=9):
    return [x + k * T for k in (-1, 0, 1) if -T / 2 - pay <= x + k * T <= T / 2 + pay]


def yosun(r1, r2, tohum, taban='#4b8f68'):
    """Tek parça, yumuşak dalgalı yamaç; T'de bir kendini tekrarlar."""
    rnd = random.Random(tohum)
    W = [(rnd.choice((2, 3, 4, 5, 7, 9, 11, 14, 17)), rnd.uniform(0, 6.3), rnd.uniform(0.6, 2.6), rnd.uniform(0, 6.3), rnd.uniform(0.5, 1.0)) for _ in range(16)]

    def kab(x, u):
        return sum(g / (0.6 + 0.22 * k) * COS(PI2 * k * x / T + a + 1.2 * S(w * 2 * u + b)) * COS(w * 3.1 * u + b) for k, a, w, b, g in W) * 0.30
    nx, nu = 620, 46
    x0, x1 = -T / 2 - 12, T / 2 + 12
    v, f = [], []
    for i in range(nu):
        u = i / (nu - 1)
        for j in range(nx):
            x = x0 + (x1 - x0) * j / (nx - 1)
            v.append((x, 5 - 12 * u, 0.55 - 10.5 * u ** 1.25 + kab(x, u) * (1.0 + 0.6 * u)))
    for i in range(nu - 1):
        for j in range(nx - 1):
            f.append((i * nx + j, (i + 1) * nx + j, (i + 1) * nx + j + 1, i * nx + j + 1))
    nesne('yamac', v, f, malzeme('yos' + r1, r1, 0.92, r2=r2, aralik=(-7.5, 1.2), sss=0.05, gurultu=0.055, gurultu_olcek=0.5), C.KOK)

    def yer(x, u):
        return (x, 5 - 12 * u, 0.55 - 10.5 * u ** 1.25 + kab(x, u) * (1.0 + 0.6 * u))
    return yer


def otla(yer, mal, n, tohum, boy=1.7, yaprak=5, alt=0.62):
    """Yamaca serpilmiş ot öbekleri."""
    rnd = random.Random(tohum)
    for i in range(n):
        x, u, q, b = rnd.uniform(-T / 2, T / 2), rnd.uniform(0.02, alt), rnd.randrange(10 ** 6), boy * rnd.uniform(0.7, 1.15)
        for xx in tekrarla(x):
            X, Y, Z = yer(xx, u)
            ot(X, Y - 0.1, Z - 0.1, mal, b, yaprak, random.Random(q))


def on_cek(ad, isik=(0.80, 0.8, 0.4, 0.85)):
    geri = isik_ayari(*isik)
    cekim('on_' + ad, OG, OY, OG / 2, OAY, 1.35, EG)
    geri()


def on_bambu():
    yer = yosun('#2f7f57', '#83c583', 40)
    rnd = random.Random(41)
    G, G2 = malzeme('ta1', '#a3b1ab', 0.85, r2='#d3dcd4', aralik=(-0.5, 1.0)), malzeme('ta2', '#8a9b98', 0.85, r2='#bccac4', aralik=(-0.5, 1.0))
    for i in range(12):
        x, r = rnd.uniform(-T / 2, T / 2), rnd.uniform(1.0, 2.2)
        s_ = rnd.randrange(999)
        for xx in tekrarla(x):
            tas((xx, yer(xx, 0.36)[1] - 0.4, yer(xx, 0.36)[2] + 0.1), (r * 1.25, r, r * 0.8), (G, G2)[i % 2], s_)
    OT = malzeme('onot', '#57a868', 0.7, r2='#a6dc86', aralik=(0, 3))
    otla(yer, OT, 120, 51, 1.5)
    YP = malzeme('bypr', '#3e9a6c', 0.6, r2='#79c98e', eksen='x', aralik=(0, 2.5))
    kal = bpy.data.objects.get('bypk' + YP.name) or sakla(yaprak_kalip('bypk' + YP.name, YP))
    for i in range(9):                                        # alçak bambu fideleri
        x, q = -T / 2 + T * (i + rnd.uniform(0.1, 0.9)) / 9, rnd.randrange(10 ** 6)
        for xx in tekrarla(x):
            r2 = random.Random(q)
            for j in range(11):
                a = -90 + 170 * (j / 10 - 0.5) + r2.uniform(-10, 10)
                kopya(kal, (xx + 0.3 * (j / 10 - 0.5), -0.6 - 0.1 * j, yer(xx, 0.22)[2] - 0.1), (r2.uniform(-15, 15), a, 0), r2.uniform(0.9, 1.45))
    on_cek('bambu')


# ---------------------------------------------------------------- Zıp'ın durakları: dayanak ayak bastığı üst yüzey
def durak_bambu():
    """Yosunlu taş fener: ayaklı, geniş kapaklı."""
    TS = malzeme('dtas', '#7d8b88', 0.85, r2='#aab7b0', aralik=(-7, 0), gurultu=0.06, gurultu_olcek=1.2)
    TK = malzeme('dtask', '#6f7e7d', 0.88, gurultu=0.06, gurultu_olcek=1.2)
    donel('kapak', [(0.4, -1.75), (3.5, -1.75), (4.6, -1.35), (4.5, -0.95), (3.2, -0.25), (2.4, -0.02), (0.4, 0.0)], TS)
    kutu('kasa', (0, 0, -3.1), (4.1, 4.1, 2.6), TK, pah=0.35)
    kutu('pencere', (0, -2.02, -3.05), (2.3, 0.25, 1.7), malzeme('isikli', '#ffd36a', 0.5, isima=0.85), pah=0.25)
    kutu('cita', (0, -2.15, -3.05), (0.24, 0.2, 1.8), TK, pah=0.05)
    donel('tabla', [(0.4, -5.2), (2.5, -5.2), (3.3, -4.75), (3.2, -4.4), (0.4, -4.35)], TS)
    donel('ayak', [(1.9, -8.6), (1.35, -7.6), (1.25, -6.0), (1.7, -5.1)], TK)
    YS = malzeme('dyos', '#5fae72', 0.85, r2='#9ad68e', aralik=(-2, 0.1))
    for x, y, rx in ((-2.6, -2.4, 1.3), (-1.2, -3.0, 0.9), (3.0, -2.2, 0.9)):
        kure('yos', (x, y, -0.95), (rx, 0.9, 0.42), YS, C.KOK, seg=26, hal=16)
    cekim('durak_bambu', 110, 100, 55, 14, 3, EG)


# ---------------------------------------------------------------- 2. bahçe: Kiraz Köprüsü
GOVDE = lambda ad, r, r2: malzeme('gv' + ad, r, 0.85, r2=r2, aralik=(0, 40), gurultu=0.10, gurultu_olcek=1.0)


def cicek5(ad, r, orta, eb=None):
    """Beş taç yapraklı küçük çiçek (kalıp)."""
    v, f = [], []
    M_ = [r if hasattr(r, 'name') else malzeme('cp' + r, r, 0.6, sss=0.15)]
    b = bos(ad, eb or C.KOK)
    P = []
    for i in range(5):
        a = PI2 * i / 5 + math.pi / 2
        for k in range(-6, 7):
            t = k / 6
            q = 0.36 + 0.66 * (1 - abs(t) ** 2.6) ** 0.55 - 0.15 * math.exp(-(t / 0.16) ** 2)
            P.append((q * COS(a + 0.60 * t), q * S(a + 0.60 * t)))
    o = levha(ad + 'y', P, 0.16, M_[0], b, pah=0.05)
    kure(ad + 'o', (0, -0.14, 0), (0.24, 0.12, 0.24), malzeme('co' + orta, orta, 0.5), b, seg=14, hal=8)
    return b, o


def ciceklik(yer, n, rnd, r, eb=None):
    """Taç öbeğinin önüne serpilmiş çiçekler. yer: [(x, y, z, yarıçap)]"""
    b, o = cicek5('ck' + r, r, '#e8537c')
    for c in b.children:
        sakla(c)
    for _ in range(n):
        x, y, z, R_ = rnd.choice(yer)
        a, q = rnd.uniform(0, PI2), rnd.random() ** 0.5 * 0.95
        X, Z = x + R_ * q * COS(a), z + R_ * 0.72 * q * S(a)
        Y = y - R_ * 0.85 * math.sqrt(max(0.05, 1 - q * q)) - 0.15
        d = rnd.uniform(0, 360)
        k_ = rnd.uniform(0.55, 0.95)
        for c in b.children:
            u = kopya(c, (X, Y - (0.10 if c.name.startswith('ck' + r + 'o') else 0), Z), (0, 0, 0), k_)
            u.rotation_euler = c.rotation_euler
            u.rotation_euler.rotate_axis('Z' if c.type == 'CURVE' else 'Y', math.radians(d))


def dal_tac(noktalar, kalin, gv, ob, T1, T2, rnd, b1, b2):
    """Eğri dal + ucundaki taç öbekleri; öbeklerin yerini döndürür."""
    boru('dal', noktalar, kalin, gv, C.KOK, n=40, seg=18, kabart=lambda t, a: 1 + 0.05 * COS(5 * a + 9 * t))
    M_ = malzeme(f'tacy{T1}', T1, 0.9, r2=T2, aralik=(b1, b2), sss=0.10)
    for x, y, z, r in ob:
        T_ = [(x, y, z, r, r * 0.8, r * 0.72)]
        for i in range(7):
            a = PI2 * i / 7 + rnd.random()
            T_.append((x + 0.70 * r * COS(a), y - 0.35 * r * abs(S(a)), z + 0.45 * r * S(a), r * rnd.uniform(0.42, 0.58)))
        kaynastir('tac', T_, M_, aralik=0.28, yumusat=3)
    return ob


def uzak_kiraz():
    m = SIS['kiraz']
    for i, (x, r, b) in enumerate(((-68, 13, 30), (-46, 11, 40), (-24, 10, 27), (0, 12, 20), (22, 10, 29), (44, 12, 43), (68, 13, 34))):
        tepe(x, 90, r, b, '#d3c9de', m, 50 + i, sivri=2.6, agac=('#b3a4c6', '#cbbdd6'))
    for i, (x, r, b) in enumerate(((-76, 14, 21), (-54, 12, 16), (-30, 11, 12), (33, 12, 13), (58, 13, 19), (77, 12, 24))):
        tepe(x, 62, r, b, '#b4d2ba', '#e9f0e2', 70 + i, sivri=2.4, agac=('#8bb796', '#aacfaf'))
    sis_perdesi(76, 2, 25, '#f8ecf0', 0.85)
    zemin_tepe('#dfead6', '#c6dfbd', 46, -2, 13)
    sis_perdesi(42, 0, 13, '#f6eeec', 0.75)
    rnd = random.Random(14)
    gv = malzeme('kgvu', '#a78a90', 0.9)
    for x, y, b in ((-72, 38, 15), (-58, 34, 12), (-44, 32, 10), (-66, 28, 9), (45, 33, 11), (59, 36, 14), (73, 34, 16), (66, 27, 9), (-35, 30, 7), (36, 29, 8)):
        bulut_agac(x, y, b, gv, '#f19fb8', '#fcd3de', rnd, 1.05)
    SU = malzeme('dere', '#8fcfd6', 0.18, r2='#c5e8e6', eksen='y', aralik=(8, 30), kaplama=0.5)
    zemin_tepe('#bfddab', '#a5cf97', 25, -2.2, 15, 14, 13, 0.26)
    kutu('su', (0, 14, -0.35), (170, 26, 0.7), SU, pah=0.1)
    kopru(0, 19, 58, 6.4, malzeme('kkor', '#de5a4c', 0.5, kaplama=0.3), malzeme('kkor2', '#b8433e', 0.55, kaplama=0.3), 1.0)
    for i in range(26):                                       # suya düşen taç yapraklar
        kure('yp', (rnd.uniform(-70, 70), rnd.uniform(3, 9), 0.05), (rnd.uniform(0.3, 0.6), 0.6, 0.06), malzeme('kyap', '#f7b4c7', 0.7), C.KOK, seg=12, hal=8)
    uzak_cek('kiraz')


def yan_kiraz():
    rnd = random.Random(61)
    gv = GOVDE('kiraz', '#5d4249', '#86626a')
    boru('govde', [(1.5, 0, -2), (2.6, 0, 8), (0.6, 0, 20), (3.2, 0, 32), (1.0, 0, 46), (3.0, 0, 64)], (3.4, 2.5, 2.2, 1.9, 1.5, 1.1), gv, C.KOK, n=70, seg=26, kabart=lambda t, a: 1 + 0.07 * COS(5 * a + 14 * t) + 0.03 * COS(9 * a - 20 * t))
    ob = dal_tac([(1.8, -0.5, 24), (6.5, -1.0, 29), (11.0, -1.4, 31), (15.5, -1.6, 30)], (1.2, 0.95, 0.7, 0.4), gv, [(13.0, -1.8, 31.5, 3.4), (16.8, -2.2, 29.6, 2.5), (8.6, -2.0, 33.2, 2.7)], '#ee92ae', '#fcc9d7', rnd, 26, 36)
    ob += dal_tac([(1.5, -0.5, 40), (7.0, -1.2, 47), (13.0, -1.6, 51), (19.5, -1.8, 52)], (1.3, 1.05, 0.8, 0.45), gv, [(17.0, -2.2, 53.0, 4.0), (21.2, -2.4, 50.6, 2.7), (10.5, -2.4, 52.8, 4.4), (4.0, -2.6, 55.6, 5.0), (12.6, -1.8, 58.6, 4.8), (20.0, -1.8, 58.4, 3.8), (1.0, -2.0, 49.0, 3.2)], '#ee92ad', '#fccbd8', rnd, 45, 62)
    ob += dal_tac([(2.5, -0.5, 12), (6.2, -1.0, 15.5), (9.0, -1.2, 16.2)], (0.9, 0.6, 0.35), gv, [(9.4, -1.6, 17.0, 2.4), (6.2, -1.6, 18.0, 1.8)], '#ee92af', '#fcc9d6', rnd, 14, 21)
    ciceklik(ob, 330, rnd, '#ffe6ee')
    ciceklik(ob, 120, rnd, '#fbb4c8')
    cekim('yan_kiraz', YG, YY, YAX, YAY, 1.5, EG)


def on_kiraz():
    yer = yosun('#5c9c58', '#aed88c', 42)
    rnd = random.Random(43)
    G = malzeme('kta', '#a59aa6', 0.85, r2='#cfc6cf', aralik=(-0.5, 1.0))
    for i in range(9):
        x, r, s_ = rnd.uniform(-T / 2, T / 2), rnd.uniform(1.0, 1.9), rnd.randrange(999)
        for xx in tekrarla(x):
            tas((xx, yer(xx, 0.36)[1] - 0.4, yer(xx, 0.36)[2] + 0.1), (r * 1.3, r, r * 0.75), G, s_)
    OT = malzeme('kot', '#6fb45c', 0.7, r2='#c2e58e', aralik=(0, 3))
    otla(yer, OT, 120, 47, 1.5)
    P1, P2 = malzeme('kp1', '#f59db8', 0.7), malzeme('kp2', '#ffd6e1', 0.7)
    for i in range(230):                                      # yere serilmiş taç yapraklar
        x, sira = rnd.uniform(-T / 2, T / 2), rnd.random()
        r, a = rnd.uniform(0.34, 0.62), rnd.uniform(-40, 40)
        for xx in tekrarla(x):
            X, y, z = yer(xx, 0.04 + 0.62 * sira)
            kure('kp', (xx, y - 0.25, z + 0.12), (r, 0.22, r * 0.55), (P1, P2)[i % 2], C.KOK, rot=(0, a, 0), seg=12, hal=8)
    b, _ = cicek5('kyer', '#ffc9d8', '#e8537c')
    for c in b.children:
        sakla(c)
    for i in range(24):
        x, q, k_ = rnd.uniform(-T / 2, T / 2), rnd.uniform(0.05, 0.6), rnd.uniform(0.7, 1.05)
        for xx in tekrarla(x):
            X, y, z = yer(xx, q)
            for c in b.children:
                u = kopya(c, (xx, y - 0.7 - (0.1 if 'kyero' in c.name else 0), z + 0.35), (0, 0, 0), k_)
                u.rotation_euler = c.rotation_euler
    on_cek('kiraz')


def durak_kiraz():
    """Köprünün kalın, kızıl babası: üstünde koyu başlık, altın kuşaklar, düşmüş taç yapraklar."""
    K1, K2 = malzeme('dkor', '#c23d38', 0.42, kaplama=0.45, r2='#e2604f', aralik=(-9, -1)), malzeme('dkor2', '#5b3338', 0.5, kaplama=0.3)
    donel('govde', [(2.25, -9.8), (2.1, -7.0), (2.1, -4.0), (2.25, -1.4)], K1)
    for z in (-2.5, -6.6):
        donel('kusak', [(2.2, z - 0.52), (2.42, z - 0.42), (2.42, z + 0.10), (2.2, z + 0.20)], ALTIN())
    donel('baslik', [(2.3, -1.55), (3.0, -1.30), (3.45, -0.95), (3.42, -0.55), (3.15, -0.16), (2.8, 0.0)], K2)
    donel('ust', [(2.8, -0.05), (2.7, 0.03)], malzeme('dkor3', '#74464a', 0.5, kaplama=0.3))
    P1, P2 = malzeme('kp1', '#f59db8', 0.7), malzeme('kp2', '#ffd6e1', 0.7)
    for i, (x, y, z) in enumerate(((-2.4, -2.1, -0.42), (-1.3, -3.0, -0.58), (1.9, -2.7, -0.54), (2.7, -1.8, -0.40), (0.5, -3.3, -0.66))):
        kure('kp', (x, y, z), (0.55, 0.30, 0.26), (P1, P2)[i % 2], C.KOK, rot=(0, 25 * COS(i * 2.1), 0), seg=16, hal=10)
    cekim('durak_kiraz', 100, 110, 50, 14, 3, EG)


# ---------------------------------------------------------------- 3. bahçe: Nilüfer Gölü
def nilufer(x, y, z, o, mal, orta, eb=None):
    """Nilüfer çiçeği: üç halka sivri taç yaprağı."""
    b = bos('nil', eb or C.KOK, (x, y, z))
    b.scale = (o,) * 3
    for h, (n, e, u, kal) in enumerate(((9, 68, 1.35, 0.34), (8, 42, 1.30, 0.34), (6, 18, 1.10, 0.30))):
        for i in range(n):
            d_ = bos('d', b, (0, 0, 0), (0, 0, 360 * i / n + 20 * h))
            kure('y', (0.50 * u * S(math.radians(e)), 0, 0.50 * u * COS(math.radians(e)) + 0.1), (0.15, kal, 0.62 * u), mal, d_, rot=(0, e, 0), sekil=lambda a, c, q: (a - 0.25 * q * q, c * (1 - 0.45 * max(0, q) ** 1.5), q), seg=18, hal=14)
    kure('o', (0, 0, 0.42), (0.26, 0.26, 0.26), malzeme('no' + orta, orta, 0.5, isima=0.2), b, seg=16, hal=10)
    return b


def pad(x, y, z, r, mal, mal2, egim=24, don=0.0):
    """Nilüfer yaprağı: çentikli tepsi; görünsün diye kameraya biraz yatırılır."""
    b = bos('pad', C.KOK, (x, y, z), (egim, 0, 0))
    P = []
    for i in range(40):
        a = math.radians(18 + don) + (PI2 - math.radians(36)) * i / 39
        P.append((r * COS(a), r * S(a), 0.0))
    v = [(0, 0, -0.05)] + [(px * 0.55, py * 0.55, -0.02) for px, py, _ in P] + [(px, py, 0.10 + 0.16 * abs(S(3.5 * math.atan2(py, px)))) for px, py, _ in P]
    f = [(0, 1 + i, 2 + i) for i in range(39)] + [(1 + i, 41 + i, 42 + i, 2 + i) for i in range(39)]
    o = nesne('padm', v, f, mal, b)
    m = o.modifiers.new('k', 'SOLIDIFY')
    m.thickness, m.offset = 0.22, -1
    for i in range(7):
        a = math.radians(18 + don + 162 / 3.5 * (i + 0.5))
        boru('dam', [(0.15 * r * COS(a), 0.15 * r * S(a), 0.03), (0.55 * r * COS(a), 0.55 * r * S(a), 0.06), (0.9 * r * COS(a), 0.9 * r * S(a), 0.18)], (0.05 * r ** 0.5, 0.04 * r ** 0.5, 0.02), mal2, b, n=10, seg=6)
    return b


def uzak_gol():
    m = '#d4ebea'
    SU = malzeme('golsu', '#86c9cd', 0.10, r2='#c9e9e6', eksen='y', aralik=(-10, 120), kaplama=0.0)
    SU.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.8
    nesne('su', [(-120, -30, 0), (120, -30, 0), (120, 150, 0), (-120, 150, 0)], [(0, 1, 2, 3)], SU, C.KOK)
    for i, (x, r, b) in enumerate(((-70, 12, 34), (-52, 8, 24), (-27, 9, 38), (-12, 7, 22), (24, 8, 27), (42, 11, 44), (66, 13, 32))):
        tepe(x, 104, r, b, '#a9cfd4', m, 90 + i, sivri=3.8, agac=('#7db3b6', '#a1cdcb'))
    for i, (x, r, b) in enumerate(((-64, 13, 16), (-40, 8, 11), (52, 9, 13), (71, 13, 21))):
        tepe(x, 66, r, b, '#86bfae', '#cfe8e0', 110 + i, sivri=2.8, agac=('#5ea68d', '#83bfa3'))
    sis_perdesi(84, 6, 34, '#dff1ef', 0.88)
    sis_perdesi(140, 10, 24, '#e6f4f1', 1.0)
    sis_perdesi(56, 4, 16, '#dbf0ec', 0.55)
    rnd = random.Random(17)
    cayevi(33, 44, 1.0, '#5f9aa0', '#f6ecd6', 0.4)
    for x in (30, 33, 36):
        boru('kazik', [(x, 41.8, -2), (x, 41.8, 1)], (0.3, 0.3), malzeme('kzk', '#7b5a4c', 0.8), C.KOK, n=4, seg=10)
    for x, y, b in ((-49, 50, 8), (-58, 46, 10), (42, 47, 8), (60, 46, 11)):
        kure('ada', (x, y, -0.3), (b * 1.0, 3, 1.7), malzeme('ada', '#8cc59a', 0.9, r2='#b4dcae', aralik=(0, 1.5)), C.KOK, seg=40, hal=20)
        bulut_agac(x, y - 0.5, b, malzeme('ggv', '#8d8576', 0.9), '#7fbf95', '#b2dea9', rnd)
    P1, P2, CP = malzeme('gpad', '#6db98a', 0.7, r2='#93d19b', eksen='x', aralik=(-3, 3)), malzeme('gpad2', '#8acb9c', 0.7), malzeme('gcic', '#f6a9c4', 0.6, sss=0.1)
    for i in range(34):
        x, y = rnd.uniform(-76, 76), rnd.uniform(0, 34)
        r = rnd.uniform(1.5, 2.9)
        pad(x, y, 0.15, r, P1, P2, 7, rnd.uniform(0, 360))
        if i % 4 == 0:
            nilufer(x + 0.4, y, 0.3, 1.25, CP, '#ffd45a')
    uzak_cek('gol', (0.70, 0.7, 0.5, 0.92))


def yan_gol():
    """Salkım söğüt: kalın gövde, tepeden süzülen ince dallar; dipte sazlar."""
    rnd = random.Random(71)
    gv = GOVDE('gol', '#6a5a48', '#94836a')
    boru('govde', [(-0.5, 2, -2), (1.0, 2, 10), (3.0, 2, 24), (1.2, 2, 40), (3.5, 2, 54), (9, 2, 64)], (3.6, 2.6, 2.3, 2.0, 1.6, 1.1), gv, C.KOK, n=70, seg=26, kabart=lambda t, a: 1 + 0.08 * COS(5 * a + 12 * t))
    boru('dal', [(2.4, 1.5, 44), (8, 1, 54), (13, 0.6, 58.5), (18, 0.4, 61.5)], (1.3, 0.95, 0.65, 0.35), gv, C.KOK, n=30, seg=16)
    Y = [malzeme('sog1', '#4f9f5e', 0.65, r2='#9ed070', aralik=(18, 60)), malzeme('sog2', '#6cb565', 0.65, r2='#c4e487', aralik=(18, 60)), malzeme('sog0', '#3d8a58', 0.7, r2='#74b566', aralik=(18, 60))]
    kal = []
    for i, m in enumerate(Y):
        o = kure('sogy', (0, 0, 0), (0.24, 0.10, 0.95), m, C.KOK, sekil=lambda a, c, z: (a * (1 - 0.5 * abs(z)), c, z - 1.0), seg=10, hal=10)
        # renk dünya yüksekliğine göre değişsin: kopyalar nesne koordinatı taşır, bu yüzden üç kalıp yeter
        kal.append(sakla(o))
    for i in range(58):
        x = -1.5 + 21.0 * (i + rnd.random()) / 58
        ust = 61.5 - 0.004 * (x - 8) ** 2 - rnd.uniform(0, 2.5)
        boy = rnd.uniform(10, 24) * (1.22 - 0.034 * x) + (14 if x < 7 and i % 3 == 0 else 0)
        y, eg = -3 + rnd.uniform(-2.5, 3.5), rnd.uniform(0.3, 2.2)
        t = i % 3 if y < -1 else 2
        N = [(x + eg * S(math.pi * q) * 0.6 + eg * 0.3 * q, y, ust - boy * q) for q in (0, 0.25, 0.5, 0.75, 1.0)]
        boru('ip', N, (0.10, 0.09, 0.08, 0.06, 0.03), Y[t], C.KOK, n=18, seg=6)
        yol = egri(N, max(6, int(boy / 0.62)))
        for j, p_ in enumerate(yol[1:]):
            yn = 1 if j % 2 else -1
            kopya(kal[t], tuple(p_), (rnd.uniform(-14, 14), -yn * rnd.uniform(22, 46), 0), rnd.uniform(0.85, 1.25) * (1.0 if j < len(yol) - 5 else 0.72))
    SZ, SZ2, KM = malzeme('saz', '#4c9a62', 0.7, r2='#a5d27a', aralik=(0, 16)), malzeme('saz2', '#3a855a', 0.7, r2='#7dbb6d', aralik=(0, 16)), malzeme('kamis', '#8a5a3a', 0.8)
    for i in range(26):
        x, b, e = rnd.uniform(-1, 15), rnd.uniform(6, 15) , rnd.uniform(-2.2, 3.0)
        boru('saz', [(x, -4 - i * 0.05, -2), (x + 0.2 * e, -4 - i * 0.05, b * 0.55), (x + e, -4.2 - i * 0.05, b * (1.1 - 0.02 * x))], (0.34, 0.28, 0.02), (SZ, SZ2)[i % 2], C.KOK, n=16, seg=8, yassi=0.4)
    for x, b in ((3.4, 15.5), (6.6, 13.2), (11.0, 11.0)):
        boru('kgov', [(x, -5.6, -2), (x + 0.3, -5.6, b * 0.6), (x + 0.6, -5.6, b + 2)], (0.16, 0.13, 0.07), SZ2, C.KOK, n=12, seg=8)
        boru('kbas', [(x + 0.42, -5.6, b - 2.0), (x + 0.55, -5.6, b + 0.8)], (0.52, 0.50), KM, C.KOK, n=8, seg=16)
    cekim('yan_gol', YG, YY, YAX, YAY, 1.5, EG)


def on_gol():
    rnd = random.Random(45)
    SU = malzeme('onsu', '#2f8f98', 0.25, r2='#7cc9c8', aralik=(-7, -0.4), kaplama=0.6)
    n = 192
    ust = [(-T / 2 - 8 + (T + 16) * i / n, -0.55 + 0.22 * S(PI2 * 8 * i * (T + 16) / n / T) + 0.12 * S(PI2 * 19 * i * (T + 16) / n / T + 1)) for i in range(n + 1)]
    levha('su', ust[::-1] + [(-T / 2 - 8, -14), (T / 2 + 8, -14)], 4, SU, C.KOK, y=2, pah=0.12)
    DA = malzeme('dalga', '#b9e6e2', 0.3, isima=0.15)
    for i in range(30):                                       # su çizgileri
        x, z, w = rnd.uniform(-T / 2, T / 2), rnd.uniform(-7.6, -1.6), rnd.uniform(1.6, 4.6)
        for xx in tekrarla(x):
            boru('dl', [(xx - w, -0.2, z), (xx, -0.25, z + 0.16), (xx + w, -0.2, z)], (0.03, 0.13, 0.03), DA, C.KOK, n=12, seg=8, yassi=0.4)
    P1, P2, P3 = malzeme('opad', '#3f9a68', 0.6, kaplama=0.25, r2='#76c47c', eksen='y', aralik=(-4, 4)), malzeme('opad2', '#9ddb98', 0.6), malzeme('opad3', '#2f865d', 0.6, kaplama=0.25, r2='#5cb074', eksen='y', aralik=(-4, 4))
    CP, CB = malzeme('ocic', '#f583ad', 0.5, sss=0.15, r2='#ffd0de', aralik=(-0.6, 0.8)), malzeme('obcic', '#ffe9f0', 0.5, sss=0.15)
    for i in range(24):
        x, u = -T / 2 + T * (i + rnd.uniform(0.15, 0.85)) / 24, rnd.random()
        r, don, z = rnd.uniform(2.6, 4.6), rnd.uniform(0, 360), -1.0 - 4.6 * u
        for xx in tekrarla(x):
            pad(xx, -4 - 4 * u, z, r, (P1, P3)[i % 2], P2, 26, don)
            if i % 4 == 1:
                nilufer(xx + 0.6, -6.5 - 4 * u, z + 0.4, 1.9, (CP, CB)[i // 4 % 2], '#ffc83c')
    on_cek('gol')


def durak_gol():
    """Göle uzanan küçük ahşap iskele: kalın tahtalar, halat sarılı alçak babalar, suda ayaklar."""
    A1, A2, A3 = malzeme('isk1', '#a9744c', 0.7, gurultu=0.10, gurultu_olcek=1.5), malzeme('isk2', '#c6935f', 0.7, gurultu=0.10, gurultu_olcek=1.5), malzeme('isk3', '#7a5038', 0.75)
    IP = malzeme('ip', '#f0dfb4', 0.85)
    for i in range(6):
        kutu('t', (-4.6 + 9.2 * (i + 0.5) / 6, 0, -0.32), (1.44, 6.4, 0.64), (A1, A2)[i % 2], pah=0.13)
    for z, w in ((-1.15, 10.0), (-2.15, 9.4)):
        kutu('on', (0, -2.9, z), (w, 0.8, 0.86), (A3, A1)[z < -2], pah=0.18)
    for x, r in ((-4.7, 0.92), (0, 0.72), (4.7, 0.92)):
        ust = 0.75 if x else -1.4
        boru('kazik', [(x, -3.3, -9.8), (x, -3.3, ust)], (r * 1.05, r), A1, C.KOK, n=8, seg=24, kabart=lambda t, a: 1 + 0.04 * COS(6 * a))
        if x:
            kure('uc', (x, -3.3, ust + 0.12), (r * 0.94, r * 0.94, 0.26), A2, C.KOK, seg=24, hal=12)
            for z in (-1.55, -1.15, -0.75):
                boru('ip', [(x + (r + 0.12) * COS(PI2 * i / 20), -3.3 + (r + 0.12) * S(PI2 * i / 20), z) for i in range(21)], [0.22] * 21, IP, C.KOK, n=44, seg=10)
    cekim('durak_gol', 122, 112, 61, 18, 3, EG)


# ---------------------------------------------------------------- 4. bahçe: Kızıl Akçaağaç
def uzak_akca():
    m = SIS['akca']
    for i, (x, r, b) in enumerate(((-70, 13, 32), (-50, 10, 42), (-28, 11, 26), (-6, 10, 20), (16, 10, 30), (36, 11, 39), (60, 13, 45), (76, 10, 28))):
        tepe(x, 92, r, b, '#b9ccc2', m, 130 + i, sivri=2.9, agac=('#93afa4', '#b4cabd'))
    for i, (x, r, b) in enumerate(((-76, 14, 24), (-55, 12, 17), (-33, 10, 11), (34, 11, 12), (54, 12, 20), (75, 13, 26))):
        tepe(x, 62, r, b, '#e2ae62', '#f9e6c0', 150 + i, sivri=2.5, agac=('#cc7a3c', '#e6a254'))
    sis_perdesi(76, 2, 26, '#fbeeda', 0.88)
    zemin_tepe('#f0d5a8', '#e6c08a', 46, -2, 23)
    sis_perdesi(42, 0, 13, '#fbebd0', 0.75)
    rnd = random.Random(24)
    gv = malzeme('agvu', '#8f6a58', 0.9)
    R_ = (('#d95a3c', '#f29a62'), ('#e58a35', '#f8c56a'), ('#c94a3c', '#ea8262'))
    for i, (x, y, b) in enumerate(((-73, 38, 15), (-60, 35, 11), (-68, 29, 8), (-47, 33, 9), (46, 34, 10), (58, 37, 14), (72, 35, 16), (66, 28, 9), (38, 30, 7))):
        bulut_agac(x, y, b, gv, *R_[i % 3], rnd, 1.05)
    cayevi(-30, 30, 1.25, '#8a6a5c', '#fbeed2', 0.55)
    bulut_agac(-40, 28, 9, gv, *R_[0], rnd)
    bulut_agac(-19, 27, 6.5, gv, *R_[1], rnd)
    bulut_agac(24, 28, 7, gv, *R_[2], rnd)
    zemin_tepe('#dcb676', '#c99c5a', 20, -2.4, 25, 14, 14, 0.27)
    uzak_cek('akca')


def yan_akca():
    rnd = random.Random(81)
    gv = GOVDE('akca', '#4c3734', '#7a5a50')
    boru('govde', [(0.5, 1, -2), (1.8, 1, 10), (0.2, 1, 22), (3.0, 1, 34), (1.0, 1, 48), (4.0, 1, 64)], (3.2, 2.3, 2.0, 1.7, 1.3, 0.9), gv, C.KOK, n=70, seg=26, kabart=lambda t, a: 1 + 0.06 * COS(5 * a + 12 * t))
    boru('dal', [(1.5, 0.5, 26), (6, 0, 31), (11, -0.3, 33), (16, -0.5, 32.5)], (1.1, 0.85, 0.6, 0.3), gv, C.KOK, n=30, seg=16)
    boru('dal', [(1.6, 0.5, 42), (7, 0, 49), (14, -0.3, 53), (22, -0.5, 54)], (1.2, 0.95, 0.7, 0.35), gv, C.KOK, n=30, seg=16)
    boru('dal', [(2.2, 0.5, 13), (6, 0, 16), (9.5, -0.2, 16.6)], (0.8, 0.55, 0.3), gv, C.KOK, n=20, seg=14)
    M_ = [malzeme('ayr1', '#c43c2c', 0.6, r2='#f0713c', eksen='y', aralik=(-1.4, 1.4)), malzeme('ayr2', '#e2632f', 0.6, r2='#ffa94a', eksen='y', aralik=(-1.4, 1.4)), malzeme('ayr3', '#a92f2b', 0.65, r2='#d9533a', eksen='y', aralik=(-1.4, 1.4))]
    kal = [sakla(akca(1.45, m)) for m in M_]
    # yatay katmanlar hâlinde yaprak bulutları: arkada koyu, önde parlak
    KT = ((13.0, 34.0, 6.6, 2.2, 74), (6.0, 36.5, 4.6, 1.9, 40), (17.5, 55.5, 7.0, 2.4, 92), (6.0, 58.0, 8.0, 2.8, 104), (11.0, 51.5, 5.4, 1.7, 52), (20.5, 60.5, 5.0, 2.0, 54), (0.5, 46.5, 4.6, 2.2, 44), (8.4, 17.6, 3.9, 1.5, 34))
    for cx, cz, rx, rz, n in KT:
        kure('ic', (cx, 0.8, cz), (rx * 0.86, 1.4, rz * 0.80), malzeme('acik', '#a3302b', 0.9, r2='#c9472f', aralik=(-2, 2)), C.KOK, seg=40, hal=24)
        for i in range(n):
            a, q = rnd.uniform(0, PI2), rnd.random() ** 0.5
            u = rnd.random()
            o = kal[2 if u < 0.35 else 0 if u < 0.75 else 1]
            k = kopya(o, (cx + rx * q * COS(a), -0.8 - 2.6 * u, cz + rz * q * S(a) - 0.2), (0, 0, 0), rnd.uniform(0.60, 1.05))
            k.rotation_euler = (math.pi / 2 + rnd.uniform(-0.5, 0.35), rnd.uniform(-0.4, 0.4), 0)
            k.rotation_euler.rotate_axis('Z', math.pi + rnd.uniform(-0.8, 0.8))
    cekim('yan_akca', YG, YY, YAX, YAY, 1.5, EG)


def on_akca():
    yer = yosun('#8f7434', '#d8b85e', 46)
    rnd = random.Random(47)
    G = malzeme('ata', '#9a8f8a', 0.85, r2='#c4b8ae', aralik=(-0.5, 1.0))
    for i in range(10):
        x, r, s_ = rnd.uniform(-T / 2, T / 2), rnd.uniform(1.1, 2.2), rnd.randrange(999)
        for xx in tekrarla(x):
            tas((xx, yer(xx, 0.36)[1] - 0.4, yer(xx, 0.36)[2] + 0.1), (r * 1.3, r, r * 0.75), G, s_)
    OT = malzeme('aot', '#a89a48', 0.7, r2='#e0cf7c', aralik=(0, 3))
    otla(yer, OT, 120, 41, 1.5)
    kal = [sakla(akca(1.2, m)) for m in (malzeme('ayr1', '#c43c2c', 0.6, r2='#f0713c', eksen='y', aralik=(-1.4, 1.4)), malzeme('ayr2', '#e2632f', 0.6, r2='#ffa94a', eksen='y', aralik=(-1.4, 1.4)), malzeme('ayr4', '#e79a2c', 0.6, r2='#ffd266', eksen='y', aralik=(-1.4, 1.4)))]
    for i in range(130):
        x, u, k_, a, t = rnd.uniform(-T / 2, T / 2), rnd.random(), rnd.uniform(0.6, 1.05), rnd.uniform(0, 6.3), rnd.uniform(0.25, 0.75)
        for xx in tekrarla(x):
            X, y, z = yer(xx, 0.03 + 0.66 * u)
            k = kopya(kal[i % 3], (xx, y - 0.55, z + 0.25), (0, 0, 0), k_)
            k.rotation_euler = (math.pi / 2 - t, 0, 0)
            k.rotation_euler.rotate_axis('Z', a)
    on_cek('akca')


def durak_akca():
    """Halkalı kesiti görünen kütük, üstünde ve dibinde kızıl yapraklar."""
    KB, KS, KH = malzeme('kkabuk', '#6e4a3a', 0.85, gurultu=0.14, gurultu_olcek=2.0, r2='#95694f', aralik=(-8, 0)), malzeme('kkesit', '#e3b981', 0.75), malzeme('khalka', '#b98350', 0.8)
    n = 90
    v, f = [], []
    PR = ((-9.0, 5.6), (-7.4, 4.5), (-5.0, 3.95), (-2.0, 3.85), (-0.35, 3.95), (-0.10, 3.80))
    for z, r in PR:
        for j in range(n):
            a = PI2 * j / n
            q = r * (1 + 0.035 * COS(9 * a + 0.4) + 0.018 * COS(23 * a) + max(0, -z - 5) * 0.035 * COS(5 * a + 1))
            v.append((q * COS(a), q * S(a), z))
    for i in range(len(PR) - 1):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    nesne('kutuk', v, f, KB, C.KOK)
    b = bos('ust', C.KOK, (0, 0, -0.12), (9, 0, 0))            # üst kesit kameraya hafif yatık: halkalar görünsün
    for r, m, z in ((3.72, KS, 0.0), (2.75, KH, 0.03), (2.45, KS, 0.05), (1.55, KH, 0.07), (1.28, KS, 0.09), (0.5, KH, 0.11)):
        donel('h', [(r, z - 0.12), (r, z)], m, eb=b)
    kal = [sakla(akca(1.3, malzeme('ayr1', '#c43c2c', 0.6, r2='#f0713c', eksen='y', aralik=(-1.4, 1.4)))), sakla(akca(1.3, malzeme('ayr4', '#e79a2c', 0.6, r2='#ffd266', eksen='y', aralik=(-1.4, 1.4))))]
    for i, (x, z, k_, a) in enumerate(((-2.6, -1.4, 0.95, 0.5), (2.9, -1.0, 0.8, 2.6), (-3.8, -7.2, 1.0, 1.4), (3.6, -7.0, 1.05, 4.0), (1.2, -7.6, 0.9, 5.2))):
        k = kopya(kal[i % 2], (x, -4.6, z), (0, 0, 0), k_)
        k.rotation_euler = (math.pi / 2 - 0.25, 0, 0)
        k.rotation_euler.rotate_axis('Z', a)
    cekim('durak_akca', 126, 112, 63, 20, 3, EG)


# ---------------------------------------------------------------- 5. bahçe: Fener Şenliği (alacakaranlık)
def koi(x, y, z, o, r1, r2, faz, eb=None):
    """Rüzgârda dalgalanan kâğıt balık bayrağı; ağzı direğe bağlı, kuyruğu sağda."""
    b = bos('koi', eb or C.KOK, (x, y, z))
    b.scale = (o,) * 3
    M_, M2, BE = malzeme('koi' + r1, r1, 0.6, r2=r2, aralik=(-1.6, 1.2)), malzeme('koip' + r2, r2, 0.6), malzeme('koib', '#fff6e4', 0.6)
    N = [(i * 1.45, 0, 0.42 * S(faz + i * 0.95) * min(1, i / 2)) for i in range(8)]
    boru('gov', N, (1.10, 1.42, 1.46, 1.32, 1.10, 0.82, 0.58, 0.46), M_, b, n=60, seg=30, yassi=0.42)
    boru('agiz', [(0.0, 0.46 * COS(PI2 * i / 24), 1.12 * S(PI2 * i / 24)) for i in range(25)], [0.16] * 25, BE, b, n=50, seg=10)
    yol = egri(N, 60)
    for i, (u, n_) in enumerate(((0.30, 3), (0.40, 4), (0.50, 3), (0.60, 4), (0.70, 3))):   # pullar
        p_, r = yol[int(u * 59)], (1.42, 1.36, 1.22, 1.02, 0.84)[i]
        for j in range(n_):
            q = (j - (n_ - 1) / 2) / (n_ / 2) * 0.72
            kure('pul', (p_.x, -0.60 * math.sqrt(1 - q * q) * r / 1.42 - 0.02, p_.z + q * r), (0.36, 0.06, 0.34), M2 if (i + j) % 2 else BE, b, sekil=lambda a, c, w: (max(a, -0.35), c, w), seg=18, hal=12)
    e = yol[-1]
    for s_ in (-1, 1):
        kure('kuyruk', (e.x + 0.75, 0, e.z + 0.62 * s_), (1.05, 0.10, 0.52), M_, b, rot=(0, -34 * s_, 0), seg=26, hal=16)
    p_ = yol[9]
    kure('goz', (p_.x - 0.25, -0.55, p_.z + 0.34), (0.42, 0.14, 0.42), BE, b, seg=24, hal=14)
    kure('goz2', (p_.x - 0.20, -0.68, p_.z + 0.34), (0.22, 0.08, 0.24), malzeme('siyah', '#2a1a2e', 0.14, kaplama=0.8), b, seg=18, hal=12)
    kure('yuz', (2.9, -0.62, -0.72), (0.85, 0.10, 0.40), M2, b, rot=(0, 24, 0), seg=22, hal=12)


def uzak_senlik():
    m = '#c3bfe6'
    for i, (x, r, b) in enumerate(((-70, 13, 34), (-48, 11, 43), (-26, 10, 26), (-4, 10, 18), (18, 11, 28), (42, 12, 46), (68, 13, 36))):
        tepe(x, 92, r, b, '#8f8fc9', m, 170 + i, sivri=3.0, agac=('#7473b4', '#8f8dc8'))
    for i, (x, r, b) in enumerate(((-76, 14, 23), (-54, 12, 15), (55, 12, 18), (76, 13, 25))):
        tepe(x, 62, r, b, '#7376b3', '#a9a6d8', 190 + i, sivri=2.6, agac=('#5b5f9f', '#7276b4'))
    sis_perdesi(76, 2, 26, '#c9c2ec', 0.80)
    zemin_tepe('#a19fd3', '#8b8bc4', 46, -2, 33)
    sis_perdesi(42, 0, 13, '#bcb6e6', 0.65)
    rnd = random.Random(34)
    CT = ('#5a5794', '#6a5d9c', '#4f5a92')
    for i, (x, y, o) in enumerate(((-63, 36, 1.15), (-49, 33, 1.0), (-36, 31, 1.15), (37, 31, 1.1), (51, 34, 1.25), (66, 35, 1.0), (-22, 34, 0.8), (22, 34, 0.85))):
        cayevi(x, y, o, CT[i % 3], '#c9b8d6', 0.95)
    gv = malzeme('sgvu', '#5a5080', 0.9)
    for x, y, b in ((-72, 30, 13), (-56, 28, 8), (-29, 28, 7), (29, 28, 7.5), (44, 28, 8), (59, 29, 9), (74, 31, 14)):
        bulut_agac(x, y, b, gv, '#565a9c', '#7f86c6', rnd)
    LM = malzeme('lamba', '#ffd36a', 0.4, isima=1.0)
    TL = malzeme('tel', '#4c4880', 0.8)
    D = (-76, -58, -41, -24, 24, 41, 58, 76)                  # direkler arasında ışık dizileri
    for x in D:
        boru('dir', [(x, 24, -1), (x, 24, 13.5)], (0.24, 0.20), TL, C.KOK, n=4, seg=10)
    for a, c in zip(D, D[1:]):
        if c - a > 30:
            continue
        N = [(a + (c - a) * i / 10, 24, 13.2 - 3.0 * S(math.pi * i / 10)) for i in range(11)]
        boru('tl', N, [0.07] * 11, TL, C.KOK, n=30, seg=6)
        for q in N[1:-1]:
            kure('lm', (q[0], 23.9, q[2] - 0.45), 0.36, LM, C.KOK, seg=12, hal=8)
    zemin_tepe('#6f70ae', '#5f63a2', 20, -2.4, 35, 14, 14, 0.27)
    uzak_cek('senlik', (0.72, 0.8, 0.6, 0.85))


def yan_senlik():
    rnd = random.Random(91)
    AG = malzeme('sdirek', '#c99a4e', 0.5, kaplama=0.3, r2='#e7c777', aralik=(0, 60))
    T1, T2 = malzeme('sagac', '#33427a', 0.9, r2='#5a71b4', aralik=(0, 60)), malzeme('sgv', '#453a66', 0.9)
    boru('ggv', [(-0.5, 7, -2), (0.8, 7, 14), (-0.6, 7, 30), (1.5, 7, 60)], (2.6, 2.0, 1.7, 1.0), T2, C.KOK, n=40, seg=20)
    for cx, cz, r in ((0, 27, 5.4), (3.6, 35, 6.0), (-1, 43, 6.2), (5.0, 48, 5.6), (1, 56, 7.6), (9.0, 57.5, 5.6), (3, 20.5, 3.8), (14, 61, 5.0)):
        T_ = [(cx, 6, cz, r, r * 0.7, r * 0.8)] + [(cx + 0.72 * r * COS(PI2 * i / 8), 5 - 0.3 * r * abs(S(PI2 * i / 8 + 1)), cz + 0.60 * r * S(PI2 * i / 8), r * rnd.uniform(0.36, 0.52)) for i in range(8)]
        kaynastir('tac', T_, T1, aralik=0.34, yumusat=3)
    LM = malzeme('lamba', '#ffd36a', 0.4, isima=1.0)
    for cx, cz, r in ((0, 27, 5.4), (3.6, 35, 6.0), (-1, 43, 6.2), (5.0, 48, 5.6), (1, 56, 7.6), (9.0, 57.5, 5.6), (14, 61, 5.0)):
        for i in range(7):                                    # ağaca dolanmış minik ışıklar
            a = -2.6 + 5.2 * i / 6
            kure('lm', (cx + 1.05 * r * S(a) * 0.9, 1.2, cz - 0.62 * r * COS(a) * 0.9 + 0.5), 0.32, LM, C.KOK, seg=12, hal=8)
    boru('direk', [(6.4, -1, -2), (6.4, -1, 20), (6.5, -1, 57)], (0.62, 0.54, 0.42), AG, C.KOK, n=12, seg=20)
    for z in (6, 14, 22, 30, 38, 46):
        boru('bg', [(6.42 + 0.60 * COS(PI2 * i / 20), -1 + 0.60 * S(PI2 * i / 20), z) for i in range(21)], [0.12] * 21, malzeme('sbog', '#a87a35', 0.5), C.KOK, n=40, seg=8)
    kure('top', (6.5, -1, 58.2), 1.15, ALTIN(), C.KOK, seg=30, hal=20)
    for i, (z, o, r1, r2, fz) in enumerate(((51.0, 1.24, '#2f62c8', '#7fb0f6', 0.2), (44.2, 1.14, '#d8392f', '#ff8f78', 1.5), (37.8, 1.02, '#ee8a1c', '#ffc866', 2.7))):
        for q in (-1, 1):
            boru('bag', [(6.5, -1.4, z + 0.3), (7.9, -1.5, z + q * 1.0 * o)], (0.07, 0.07), malzeme('ip', '#f0dfb4', 0.85), C.KOK, n=5, seg=6)
        koi(7.9, -1.6, z, o, r1, r2, fz)
    cekim('yan_senlik', YG, YY, YAX, YAY, 1.5, EG)


def on_senlik():
    yer = yosun('#38407f', '#7484c6', 48)
    rnd = random.Random(49)
    G = malzeme('sta', '#7f7fae', 0.85, r2='#a9a8d0', aralik=(-0.5, 1.0))
    for i in range(10):
        x, r, s_ = rnd.uniform(-T / 2, T / 2), rnd.uniform(1.0, 2.0), rnd.randrange(999)
        for xx in tekrarla(x):
            tas((xx, yer(xx, 0.36)[1] - 0.4, yer(xx, 0.36)[2] + 0.1), (r * 1.3, r, r * 0.75), G, s_)
    OT = malzeme('sot', '#5566a8', 0.7, r2='#93a8e2', aralik=(0, 3))
    otla(yer, OT, 120, 43, 1.5)
    IS = malzeme('syol', '#ffd98a', 0.5, isima=0.9)
    AH = malzeme('syah', '#4a3f6e', 0.7)
    for i in range(8):                                        # yol boyunca küçük kutu ışıklar
        x = -T / 2 + T * (i + 0.5) / 8
        for xx in tekrarla(x):
            kutu('ys', (xx, -3.2, 0.7), (1.9, 1.6, 2.3), IS, pah=0.25)
            for z in (-0.5, 1.95):
                kutu('yk', (xx, -3.2, z), (2.4, 2.0, 0.42), AH, pah=0.12)
            for q in (-0.98, 0.98):
                kutu('yd', (xx + q, -4.05, 0.7), (0.24, 0.24, 2.3), AH, pah=0.06)
    on_cek('senlik')


def durak_senlik():
    """Şenlik davulu: kızıl gövde, açık deri, altın çiviler; ahşap sehpada."""
    GV, DR, KN = malzeme('davul', '#a8322f', 0.4, kaplama=0.5, r2='#dc5145', aralik=(-6, 0)), malzeme('deri', '#fbeccb', 0.7), malzeme('dcem', '#5a3030', 0.5, kaplama=0.3)
    donel('g', [(3.35, -5.9), (4.15, -4.6), (4.45, -3.1), (4.15, -1.5), (3.45, -0.35)], GV)
    donel('deri', [(3.62, -0.62), (3.72, -0.30), (3.55, -0.04), (3.2, 0.0)], DR)
    for z, r in ((-0.80, 3.80), (-5.45, 3.72)):
        boru('cem', [(r * COS(PI2 * i / 40), r * S(PI2 * i / 40), z) for i in range(41)], [0.20] * 41, KN, C.KOK, n=90, seg=12)
    for i in range(22):
        a = PI2 * i / 22
        kure('civi', (3.92 * COS(a), 3.92 * S(a), -1.12), 0.20, ALTIN(), C.KOK, seg=14, hal=10)
    levha('damga', [(1.15 * COS(PI2 * i / 40), 1.15 * S(PI2 * i / 40)) for i in range(40)], 0.3, malzeme('damga', '#ffd36a', 0.4, isima=0.3), C.KOK, y=-4.42, pah=0.08, yer=(0, -3.0))
    for i in range(5):
        a = PI2 * i / 5 + math.pi / 2
        kure('damga2', (0.50 * COS(a), -4.60, -3.0 + 0.50 * S(a)), (0.34, 0.12, 0.34), GV, C.KOK, seg=20, hal=12)
    kure('damga3', (0, -4.68, -3.0), (0.20, 0.12, 0.20), malzeme('damga', '#ffd36a', 0.4, isima=0.3), C.KOK, seg=16, hal=10)
    for x in (-2.9, 2.9):
        boru('ayak', [(x * 0.82, -2.4, -5.6), (x * 1.25, -2.6, -9.5)], (0.45, 0.45), KN, C.KOK, n=5, seg=14)
    kutu('gergi', (0, -2.6, -7.6), (6.6, 0.6, 0.7), KN, pah=0.12)
    cekim('durak_senlik', 110, 110, 55, 14, 3, EG)


# ---------------------------------------------------------------- bahçe simgeleri (menü)
def simge(ad):
    def f():
        if ad == 'bambu':
            SP, KO = malzeme('sbsap', '#5fae6c', 0.4, kaplama=0.4, r2='#9ad884', eksen='x', aralik=(-1.4, 1.4)), malzeme('bogum', '#e2efab', 0.6)
            for x, z0, z1, r in ((-0.85, -2.7, 2.6, 0.72), (0.95, -2.7, 1.5, 0.60)):
                n_ = 3 if r > 0.7 else 2
                for i in range(n_ + 1):
                    a, b = z0 + (z1 - z0) * i / (n_ + 1), z0 + (z1 - z0) * (i + 1) / (n_ + 1)
                    boru('b', [(x, 0, a + 0.10), (x, 0, (a + b) / 2), (x, 0, b - 0.10)], (r, r * 0.92, r), SP, C.KOK, n=12, seg=26)
                    if i:
                        boru('bg', [(x + r * 1.02 * COS(PI2 * k / 20), r * 1.02 * S(PI2 * k / 20), a) for k in range(21)], [0.13] * 21, KO, C.KOK, n=40, seg=8)
            kal = sakla(yaprak_kalip('syap', malzeme('sbyp', '#2f8a5c', 0.6, r2='#66c183', eksen='x', aralik=(0, 2.5))))
            for x, z, a, k_ in ((-0.2, 1.5, 8, 1.15), (-0.2, 1.4, -30, 1.05), (1.4, 0.7, -52, 0.95), (-1.4, 0.3, 208, 0.75), (-1.4, 0.4, 168, 0.8)):
                kopya(kal, (x, -1.0, z), (0, -a, 0), k_)
        elif ad == 'kiraz':
            b, _ = cicek5('scic', malzeme('scp', '#f59ab7', 0.5, r2='#ffd3e0', sss=0.12, eksen='y', aralik=(-0.9, 0.9)), '#e8537c')
            b.scale = (2.75,) * 3
            for i in range(5):
                a = PI2 * i / 5 + math.pi / 2 + PI2 / 10
                boru('er', [(0, -0.6, 0), (0.62 * COS(a), -0.8, 0.62 * S(a)), (1.15 * COS(a), -0.7, 1.15 * S(a))], (0.07, 0.06, 0.05), malzeme('scr', '#e8537c', 0.5), C.KOK, n=8, seg=8)
                kure('eu', (1.2 * COS(a), -0.75, 1.2 * S(a)), 0.17, malzeme('scs', '#ffd45a', 0.4), C.KOK, seg=14, hal=10)
        elif ad == 'gol':
            pad(0, 0, -1.7, 2.9, malzeme('opad', '#3f9a68', 0.6, kaplama=0.25, r2='#76c47c', eksen='y', aralik=(-4, 4)), malzeme('opad2', '#9ddb98', 0.6), 20, 200)
            nilufer(0, -1.2, -1.3, 2.15, malzeme('ocic', '#f583ad', 0.5, sss=0.15, r2='#ffd0de', aralik=(-0.6, 0.8)), '#ffc83c')
        elif ad == 'akca':
            akca(2.9, malzeme('saky', '#cf3f2c', 0.5, r2='#ff8a40', eksen='y', aralik=(-2.0, 2.9)), yer=(0, 0.2))
            boru('sap', [(0, 0, -0.6), (0.1, 0, -1.9), (0.4, 0, -2.8)], (0.15, 0.13, 0.12), KIZIL2(), C.KOK, n=10, seg=10)
            for a in (90, 38, 142, -12, 192):
                boru('dm', [(0, -0.10, 0.1), (1.7 * COS(math.radians(a)), -0.12, 0.2 + 1.7 * S(math.radians(a)))], (0.07, 0.03), malzeme('sdm', '#ffc07a', 0.6), C.KOK, n=5, seg=6)
        else:
            koi(-2.7, 0, 0.1, 0.42, '#2f62c8', '#7fb0f6', 0.4)
        cekim('simge_' + ad, 66, 66, 33, 33, 2.6, EG)
    return f


isler = zipler()
isler += [(f'fener_{b}_{d}', fener(b, d == 'yanik')) for b in ('yuvarlak', 'uzun', 'genis', 'altigen') for d in ('sonuk', 'yanik')]
isler += [(a, ucusan(a)) for a in ('yaprak_0', 'yaprak_1', 'kiraz_0', 'kiraz_1')] + [(f'parilti_{i}', parilti(i)) for i in range(3)]
BAHCE = ('bambu', 'kiraz', 'gol', 'akca', 'senlik')
isler += [(f'{t}_{b}', globals()[f'{t}_{b}']) for b in BAHCE for t in ('uzak', 'yan', 'on', 'durak')] + [(f'simge_{b}', simge(b)) for b in BAHCE]
if __name__ == '__main__':
    calistir(isler)
