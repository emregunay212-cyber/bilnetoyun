"""Satranç çizimleri: tombul ahşap taş takımı (6 taş, 2 takım), ceviz tahta, çerçeve, satranç odası (yatay ve dik).
Taşlar küçük boyda (41 px) birbirinden ayrılsın diye dış çizgileri abartılıdır: fil iki geniş kulak, at yandan baş, vezir açık taç, şah kapalı kubbe.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/satranc.py -- --cikis <klasör> [--parca tas_*] [--is 4]
Rakip hayvanlar matematik-kafe'den hazır alınır (kitaplik.py al).
"""
import math
import os
import random
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

S, COS, PI, PI2 = math.sin, math.cos, math.pi, 2 * math.pi
EG = 17
TAKIM = {
    'b': dict(g='#fbeccd', kus='#2f63c4', ko='#1d3f8c', goz='#2b1b14'),       # fildişi + kral mavisi
    's': dict(g='#2c4590', kus='#ffc23d', ko='#0f1b45', goz='#101a3a'),       # lacivert + altın
}


def mal(t):
    R = TAKIM[t]
    G = malzeme('govde' + t, R['g'], 0.32, kaplama=0.55, sss=0.05 if t == 'b' else 0)
    KU = malzeme('kusak' + t, R['kus'], 0.28, kaplama=0.6)
    KO = malzeme('koyu' + t, R['ko'], 0.5)
    return G, KU, KO


def don(ad, profil, m, yer=(0, 0, 0), rot=(0, 0, 0), eb=None, n=72, sik=5, sekil=None):
    """(r, z) noktalarından geçen yumuşak çizgiyi z ekseninde döndürür (torna). sekil(r, z, a) → r: dilimli taç."""
    P = [(max(0.0, p.x), p.y) for p in egri([Vector((r, z)) for r, z in profil], sik * len(profil))] if sik > 1 else profil
    v, f = [], []
    for r, z in P:
        for j in range(n):
            a = PI2 * j / n
            q = sekil(r, z, a) if sekil else (r, z)
            v.append((q[0] * COS(a), q[0] * S(a), q[1]))
    for i in range(len(P) - 1):
        f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple((len(P) - 1) * n + j for j in range(n))]
    o = nesne(ad, v, f, m, eb or C.KOK)
    o.location, o.rotation_euler = yer, [math.radians(a) for a in rot]
    return o


def halka(r, z, k, m, yassi=0.8):
    """Taşı saran yuvarlak bilezik."""
    return don('halka', [(r - k * 0.2, z - k * yassi)] + [(r + k * COS(a), z + k * yassi * S(a)) for a in (-1.1, -0.5, 0, 0.5, 1.1)] + [(r - k * 0.2, z + k * yassi)], m, sik=4)


def taban(t, r=3.15):
    G, KU, KO = mal(t)
    don('taban', [(r - 0.35, 0.0), (r, 0.18), (r + 0.02, 0.62), (r - 0.22, 0.95), (r - 0.7, 1.08)], G)
    halka(r - 0.52, 1.22, 0.42, KU)


# ---------------------------------------------------------------- taşlar
def piyon(t):
    G, KU, KO = mal(t)
    taban(t, 2.65)
    don('govde', [(1.95, 1.1), (1.55, 1.7), (1.12, 2.5), (0.95, 3.2), (1.0, 3.5)], G)
    halka(1.12, 3.42, 0.38, KU, 0.65)
    kure('bas', (0, 0, 4.85), 1.62, G, C.KOK, seg=56, hal=36)


def kale(t):
    G, KU, KO = mal(t)
    taban(t)
    don('govde', [(2.55, 1.1), (2.28, 1.8), (2.12, 3.0), (2.12, 4.3), (2.3, 4.9)], G)
    halka(2.36, 4.95, 0.36, KU, 0.7)
    # üst tabla + altı geniş diş (önden üçü görünür)
    don('tabla', [(2.3, 5.0), (2.75, 5.25), (2.8, 5.6), (2.78, 5.95), (2.4, 6.0)], G)
    for i in range(6):
        a0 = PI2 * i / 6 - PI / 2
        P = []
        for r in (2.82, 1.65):
            L = [(r * COS(a0 + q), r * S(a0 + q)) for q in [(-0.33 + 0.66 * k / 6) for k in range(7)]]
            P += L if r > 2 else L[::-1]
        o = levha('dis', P, 1.55, G, C.KOK, pah=0.22)
        o.rotation_euler = (0, 0, 0)
        o.location = (0, 0, 6.6)
    don('cukur', [(1.7, 5.9), (1.7, 6.06), (0.0, 6.06)], KO, sik=1)
    kapi = [(-0.62, 0), (-0.62, 1.0)] + [(-0.62 * COS(PI * k / 10), 1.0 + 0.62 * S(PI * k / 10)) for k in range(11)] + [(0.62, 1.0), (0.62, 0)]
    levha('kapi', kapi, 0.6, KO, C.KOK, y=-2.02, pah=0.08, yer=(0, 1.75))


def at(t):
    """Yandan at başı, sola bakar: kalın oyuncak kesiti, kuşak renginde dalgalı yele."""
    G, KU, KO = mal(t)
    taban(t)
    d = bos('at', C.KOK, (0.15, 0, 0), (0, 0, 14))
    bas = [Vector(p) for p in [(1.75, 1.0), (2.15, 2.4), (2.1, 4.0), (1.55, 5.6), (0.6, 6.75), (-0.35, 7.25), (-1.2, 6.75), (-2.1, 5.75), (-3.05, 4.75), (-3.35, 4.05), (-2.95, 3.4), (-2.15, 3.35), (-1.35, 3.75), (-0.75, 3.7),
                               (-0.95, 3.1), (-1.6, 2.2), (-1.85, 1.0)]]
    P = [(p.x, p.y) for p in egri(bas, 90)]
    levha('bas', P, 2.5, G, d, pah=0.85)
    # kulaklar
    for y in (-0.62, 0.62):
        kure('kulak', (-0.10, y, 7.35), (0.42, 0.34, 0.95), G, d, rot=(0, -8, 0), sekil=lambda x, y_, z: (x * (1 - 0.45 * max(0, z)), y_ * (1 - 0.45 * max(0, z)), z), seg=28, hal=20)
    # yele: ense boyunca iri boncuklar
    kaynastir('yele', [(p.x, 0, p.y, r, 0.95, r) for p, r in zip(egri([Vector(q) for q in ((0.6, 7.05), (1.45, 6.25), (1.95, 5.35), (2.28, 4.35), (2.40, 3.30), (2.25, 2.3))], 11), (0.74, 0.70, 0.86, 0.70, 0.90, 0.72, 0.90, 0.72, 0.88, 0.70, 0.78))], KU, d, aralik=0.11, yumusat=4)
    kure('kakul', (-0.55, -0.35, 7.0), (0.62, 0.7, 0.42), KU, d, rot=(0, 24, 0), seg=28, hal=18)
    for s in (-1, 1):
        kure('goz', (-1.05, s * 1.24, 5.45), (0.40, 0.16, 0.50), malzeme('gozb', '#ffffff', 0.2, isima=0.25), d, seg=24, hal=16)
        kure('bebek', (-1.12, s * 1.36, 5.42), (0.27, 0.12, 0.36), malzeme('gozs', '#1a1420', 0.1, kaplama=0.8), d, seg=24, hal=16)
        kure('isik', (-1.00, s * 1.48, 5.58), 0.09, malzeme('gozp', '#ffffff', 0.1, isima=1.0), d, seg=12, hal=8)
        kure('burun', (-2.95, s * 1.02, 4.35), (0.17, 0.10, 0.22), KO, d, seg=16, hal=10)


def fil(t):
    """Önden fil başı: iki yana açık iri kulak, aşağı inen hortum."""
    G, KU, KO = mal(t)
    taban(t)
    don('boyun', [(2.4, 1.1), (1.95, 1.7), (1.7, 2.5), (1.8, 3.3)], G)
    kure('bas', (0, -0.1, 5.05), (2.05, 1.75, 2.15), G, C.KOK, seg=64, hal=40)
    IC = malzeme('filic' + t, '#bcd0f7' if t == 'b' else '#ffd98a', 0.6)
    for s in (-1, 1):
        k = bos('kulak', C.KOK, (s * 1.55, 0.35, 5.35), (0, 0, s * 12))
        kure('k', (s * 1.55, 0, -0.10), (1.75, 0.42, 2.0), G, k, sekil=lambda x, y, z: (x * (1 - 0.12 * z), y, z), seg=48, hal=32)
        kure('k2', (s * 1.62, -0.24, -0.12), (1.24, 0.28, 1.46), IC, k, sekil=lambda x, y, z: (x * (1 - 0.12 * z), y, z), seg=40, hal=26)
    HR = G if t == 'b' else malzeme('hortums', '#4a68bb', 0.32, kaplama=0.55)      # koyu takımda hortum yüzden ayrılsın
    boru('hortum', [(0, -1.25, 5.0), (0, -2.05, 4.3), (0, -2.35, 3.2), (0.02, -2.55, 2.2), (0.35, -2.85, 1.65)], (0.86, 0.78, 0.64, 0.54, 0.50), HR, C.KOK, n=44, seg=26, kabart=lambda u, a: 1 + 0.05 * S(PI2 * 7 * u))
    kure('alin', (0, -1.0, 6.75), (0.82, 0.75, 0.46), KU, C.KOK, rot=(-34, 0, 0), seg=30, hal=20)
    for s in (-1, 1):
        kure('goz', (s * 1.02, -1.58, 5.45), (0.34, 0.18, 0.44), malzeme('gozb', '#ffffff', 0.2, isima=0.25), C.KOK, seg=24, hal=16)
        kure('bebek', (s * 0.98, -1.72, 5.43), (0.24, 0.12, 0.33), malzeme('gozs', '#1a1420', 0.1, kaplama=0.8), C.KOK, seg=24, hal=16)
        kure('isik', (s * 0.98 + 0.08, -1.83, 5.56), 0.085, malzeme('gozp', '#ffffff', 0.1, isima=1.0), C.KOK, seg=12, hal=8)


def vezir(t):
    """İnce bel, yana açılan beş sivri dilimli taç, uçlarında toplar."""
    G, KU, KO = mal(t)
    taban(t)
    don('govde', [(2.45, 1.1), (1.75, 1.9), (1.22, 3.2), (1.05, 4.4), (1.25, 5.2)], G)
    halka(1.38, 5.15, 0.42, KU, 0.7)
    don('canak', [(1.2, 5.3), (1.7, 5.75), (2.05, 6.3), (2.05, 6.6), (1.5, 6.65)], G)
    # taç: beş geniş dilim; hepsi önden görünsün diye yelpaze gibi açılır
    TAC = [(-2.85, 7.95), (-1.5, 8.5), (0.0, 8.75), (1.5, 8.5), (2.85, 7.95)]
    P = [(-1.7, 5.7), (-2.35, 6.5)]
    for i, (x, z) in enumerate(TAC):
        P.append((x, z))
        if i < 4:
            P.append(((x + TAC[i + 1][0]) / 2 * 0.90, 7.0))
    P += [(2.35, 6.5), (1.7, 5.7)]
    levha('tac', P, 1.7, G, C.KOK, y=-0.35, pah=0.12)
    for x, z in TAC:
        kure('top', (x, -0.35, z + 0.10), 0.60, KU, C.KOK, seg=28, hal=18)
    kure('orta', (0, -1.75, 6.55), (0.52, 0.30, 0.52), KU, C.KOK, seg=24, hal=16)


def sah(t):
    """Kalın gövde, kapalı kubbe taç, tepede yıldız."""
    G, KU, KO = mal(t)
    taban(t)
    don('govde', [(2.6, 1.1), (2.05, 1.9), (1.75, 3.0), (1.7, 4.0), (1.95, 4.8)], G)
    halka(2.02, 4.75, 0.40, KU, 0.75)
    # kapalı taç: kalın kenar, dolgun kubbe, önünde üç kuşak
    don('kenar', [(1.9, 5.0), (2.55, 5.2), (2.68, 5.7), (2.5, 6.15), (2.1, 6.2)], G)
    don('kubbe', [(2.1, 6.0), (2.32, 6.6), (2.1, 7.3), (1.45, 7.85), (0.6, 8.1), (0.02, 8.12)], KU)
    for a in (-90, -30, -150, 30, 150):
        q = math.radians(a)
        boru('kaburga', [(r * COS(q), r * S(q), z) for r, z in ((2.3, 6.1), (2.42, 6.65), (2.18, 7.35), (1.5, 7.92), (0.5, 8.2))], (0.30, 0.30, 0.28, 0.26, 0.22), G, C.KOK, n=24, seg=16)
    for a in (-90, -45, -135):
        q = math.radians(a)
        kure('tas', (2.66 * COS(q), 2.66 * S(q), 5.68), 0.34, KU, C.KOK, seg=22, hal=14)
    P = []
    for k in range(10):
        a, q = PI / 2 + PI2 * k / 10, 1.25 if k % 2 == 0 else 0.64
        P.append((q * COS(a), q * S(a)))
    levha('yildiz', P, 0.9, malzeme('yildiz' + t, '#ffc23d', 0.25, kaplama=0.6), C.KOK, pah=0.22, yer=(0, 8.85))


TAS = dict(p=piyon, k=kale, a=at, f=fil, v=vezir, s=sah)
BOY = dict(p=1.0, k=0.98, a=1.0, f=1.0, v=0.94, s=0.865)


def tas_cek(t, k):
    def is_():
        TAS[k](t)
        C.KOK.scale = (BOY[k],) * 3
        bpy.context.scene.render.use_persistent_data = False       # yoksa önceki taşın küresi sahnede kalıyor
        cekim(f'tas_{t}{k}', 100, 100, 50, 87, 3, EG)
        kenar(f'tas_{t}{k}', 1.4, '#4a2a16' if t == 'b' else '#0d1738')
    return is_


def kenar(ad, kalin, r, kat=3):
    """Resmin çevresine düz renk kenar çizgisi: taş, kendi rengine yakın karede de seçilir."""
    yol = os.path.join(arguman('cikis'), ad + '.png')
    im = bpy.data.images.load(yol)
    w, h = im.size
    A = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    q, G = kalin * kat, A[..., 3].copy()
    for yr, n in ((q, 24), (q * 0.55, 12)):
        for i in range(n):
            dx, dy = round(yr * COS(PI2 * i / n)), round(yr * S(PI2 * i / n))
            G = np.maximum(G, np.roll(np.roll(A[..., 3], dx, 1), dy, 0))
    c = np.array([int(r[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)
    a = A[..., 3:4]
    T = np.concatenate([A[..., :3] * a + c * (1 - a), G[..., None]], 2)
    im.pixels[:] = T.reshape(-1)
    im.filepath_raw, im.file_format = yol, 'PNG'
    im.save()
    bpy.data.images.remove(im)


# ---------------------------------------------------------------- tahta ve çerçeve (tam tepeden)
def ahsap(ad, r, oran=0.10, uzun='x', puruz=0.45, olcek=0.5):
    """Damarı belli belirsiz ahşap: gürültü bir yönde uzatılır."""
    m = malzeme(ad, r, puruz, kaplama=0.25)
    nt = m.node_tree
    if nt.nodes.get('damar'):
        return m
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.name = 'damar'
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = olcek, 5
    g, e = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeMapping')
    e.inputs['Scale'].default_value = {'x': (0.10, 2.2, 1), 'y': (2.2, 0.10, 1), 'z': (2.2, 1, 0.10)}[uzun]
    o = nt.nodes.new('ShaderNodeObjectInfo')
    k = nt.nodes.new('ShaderNodeVectorMath')
    k.operation = 'ADD'
    c = nt.nodes.new('ShaderNodeCombineXYZ')
    b = nt.nodes.new('ShaderNodeMath')
    b.operation, b.inputs[1].default_value = 'MULTIPLY', 40
    nt.links.new(o.outputs['Random'], b.inputs[0])
    for i in range(3):
        nt.links.new(b.outputs[0], c.inputs[i])
    nt.links.new(g.outputs['Position'], e.inputs['Vector'])
    nt.links.new(e.outputs[0], k.inputs[0])
    nt.links.new(c.outputs[0], k.inputs[1])
    nt.links.new(k.outputs[0], n.inputs['Vector'])
    ar, hsv = nt.nodes.new('ShaderNodeMapRange'), nt.nodes.new('ShaderNodeHueSaturation')
    ar.inputs['From Min'].default_value, ar.inputs['From Max'].default_value = 0.3, 0.7
    ar.inputs['To Min'].default_value, ar.inputs['To Max'].default_value = 1 - oran, 1 + oran
    nt.links.new(n.outputs[0], ar.inputs['Value'])
    nt.links.new(ar.outputs[0], hsv.inputs['Value'])
    hsv.inputs['Color'].default_value = renk(r)
    nt.links.new(hsv.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def tahta():
    AC, KY = ahsap('acik', '#c8ae82', 0.05), ahsap('koyuk', '#9f6f4a', 0.08)
    kutu('alt', (0, 0, -1.0), (84, 84, 1.0), malzeme('derz', '#8a5a38', 0.8), C.KOK, pah=0.01)
    for r in range(8):
        for c in range(8):
            kutu('kare', (-35 + c * 10, 35 - r * 10, 0), (10, 10, 1.6), KY if (r + c) % 2 else AC, C.KOK, pah=0.10, parca=2)
    cekim('tahta', 800, 800, 400, 400, 1.3, 90)


def cerceve():
    CV, IC = ahsap('ceviz1', '#69401f', 0.10), malzeme('altinc', '#e8b85a', 0.35, kaplama=0.5)
    L, K_ = 12.0, 3.6
    for i in range(4):
        d = bos('kenar', C.KOK, (0, 0, 0), (0, 0, 90 * i))
        # köşede 45 derece birleşen çıta
        P = [(-L, L), (L, L), (L - K_, L - K_), (-L + K_, L - K_)]
        o = levha('cita', P, 1.6, CV, d, pah=0.32)
        o.rotation_euler = (0, 0, 0)
        kutu('serit', (0, L - K_ + 0.28, 0.72), (2 * (L - K_) + 0.2, 0.42, 0.42), IC, d, pah=0.12)
    cekim('cerceve', 240, 240, 120, 120, 1.5, 90)


# ---------------------------------------------------------------- satranç odası
KITAP = ('#8fa6cf', '#d9a58a', '#b9c6a2', '#e3c98f', '#a9b9d8', '#cbb0c0', '#c98f79', '#93b3b0')
ARKA = 24.0


def dolap(x, g, h, kat, tohum, ust=True):
    """Duvara yaslı ceviz kitaplık; kitap sırtları soluk: önünde yazı ve taş durur."""
    rnd = random.Random(tohum)
    CV, IC = ahsap('dolap', '#a9774f', 0.07, 'z'), malzeme('dolapic', '#7d5638', 0.9)
    y = ARKA - 2.2
    kutu('sirt', (x, y + 1.6, h / 2), (g, 0.6, h), IC, C.KOK, pah=0.05)
    for q in (-1, 1):
        kutu('yan', (x + q * (g / 2 - 0.45), y, h / 2), (0.9, 4.0, h), CV, C.KOK, pah=0.14)
    raf = (h - 1.6) / kat
    for i in range(kat + 1):
        kutu('raf', (x, y, 0.8 + i * raf), (g - 1.4, 3.9, 0.6), CV, C.KOK, pah=0.10)
    kutu('bas', (x, y - 0.2, h + 0.1), (g + 1.2, 4.8, 1.0), CV, C.KOK, pah=0.25)
    kutu('ayak', (x, y - 0.2, 0.5), (g + 0.8, 4.6, 1.2), CV, C.KOK, pah=0.2)
    for i in range(kat):
        z, a, son = 1.1 + i * raf, x - g / 2 + 1.1, x + g / 2 - 1.1
        bosluk = rnd.randrange(4)
        while a < son - 0.7:
            if bosluk == 2 and a > x - 2.4 and a < x - 0.2 and i:      # arada süs: küçük taş
                a += 3.6
                bosluk = 9
                continue
            w, b = min(rnd.uniform(0.75, 1.35), son - a), (raf - 1.0) * rnd.uniform(0.66, 0.94)
            r = KITAP[rnd.randrange(8)]
            kutu('kitap', (a + w / 2, y - 0.7, z + b / 2), (w - 0.08, 2.2, b), malzeme('kt' + r, r, 0.65), C.KOK, pah=0.12, parca=2)
            if w > 0.95:
                kutu('bant', (a + w / 2, y - 1.82, z + b * 0.76), (w - 0.12, 0.1, 0.28), malzeme('ktb', '#f3e2bd', 0.5), C.KOK, pah=0.02, parca=1)
            a += w


def heykel(tur, takim, x, y, z, k):
    """Taşlardan biri oda süsü olarak."""
    asil, C.KOK = C.KOK, bos('heykel', C.KOK, (x, y, z))
    TAS[tur](takim)
    C.KOK.scale = (k,) * 3
    C.KOK = asil


def pencere(D, x, z, g, h):
    D.pencere_oda(x, z, g, h, '#7d9ad6')
    for o in list(C.KOK.children_recursive):                        # tepecik pencerenin dışına taşıyor
        if o.name.startswith('tepe'):
            bpy.data.objects.remove(o)


def oda(dik):
    D = odunc('kelime-canavarlari')
    DV, LB = malzeme('duvar', '#f4e6c9', 0.95), ahsap('lambri', '#c79c70', 0.06, 'z')
    G = 60 if dik else 100
    kutu('duvar', (0, ARKA + 0.5, 40), (G, 1, 90), DV, C.KOK, pah=0.01)
    for i in range(-14, 15):                                        # duvar kâğıdında belli belirsiz çizgi
        if i % 2 == 0:
            kutu('cizgi', (i * 3.2, ARKA - 0.02, 40), (3.2, 0.1, 90), malzeme('duvar2', '#efdfbf', 0.95), C.KOK, pah=0.01, parca=1)
    kutu('supurge', (0, ARKA - 0.5, 1.0), (G, 1.2, 2.0), LB, C.KOK, pah=0.2)
    PK = [ahsap('parke%d' % i, r, 0.05, 'x') for i, r in enumerate(('#d9b184', '#d3a878', '#deb98f'))]
    for j in range(22):                                             # parke
        for i in range(-5, 6):
            kutu('parke', (i * 11 + (j % 2) * 5.5, ARKA - 2.5 - j * 5, -0.5), (10.92, 4.92, 1.0), PK[(i * 7 + j * 3) % 3], C.KOK, pah=0.08, parca=1)
    HM, HK = malzeme('hali', '#6f8ccb', 0.95, gurultu=0.03), malzeme('halik', '#f5ead0', 0.95)
    hx, hy, hw, hd = (0, -14, 31, 58) if dik else (0, -16, 62, 58)
    for q, m, z in ((0, malzeme('halid', '#58759f', 0.95), 0.10), (1.4, HK, 0.18), (2.8, HM, 0.26), (5.2, HK, 0.33), (5.9, malzeme('haliic', '#86a0d8', 0.95), 0.40)):
        kutu('hali', (hx, hy, z), (hw - 2 * q, hd - 4 * q, 0.2), m, C.KOK, pah=0.09)
    if dik:
        dolap(-13.5, 13, 47, 6, 5)
        dolap(13.5, 13, 47, 6, 11)
        pencere(D, 0, 27, 3.6, 13)
        heykel('a', 'b', 0, ARKA - 3, 0.2, 1.0)
    else:
        dolap(-27, 21, 27, 4, 5)
        dolap(27, 21, 27, 4, 11)
        pencere(D, 0, 13.5, 7.5, 15.5)
        heykel('k', 's', -12.5, ARKA - 4, 0.2, 1.0)
        heykel('a', 'b', 12.5, ARKA - 4, 0.2, 1.05)
        heykel('p', 'b', -31, ARKA - 2.4, 27.6, 0.72)
        heykel('s', 's', 23, ARKA - 2.4, 27.6, 0.66)
    if dik:
        cekim('oda_dik', 360, 640, 180, 480, 2, 14)
    else:
        cekim('oda_yatay', 768, 432, 384, 372, 2, 14)


ISLER = [(f'tas_{t}{k}', tas_cek(t, k)) for t in 'bs' for k in 'pkafvs'] + [('tahta', tahta), ('cerceve', cerceve), ('oda_yatay', lambda: oda(False)), ('oda_dik', lambda: oda(True))]

if __name__ == '__main__' or arguman('cikis'):
    calistir(ISLER, gunes=2.9, dolgu=1.2, arka=2.0)
