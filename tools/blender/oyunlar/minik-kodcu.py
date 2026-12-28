"""Minik Kodcu'nun tahtaları, arka planları, engelleri, fındığı ve hayvanların yiyecekleri.

Üç yaş, üç su: bahce = gölet (3 yaş) · oyuncak = deniz (4 yaş) · kar = buzlu göl (5 yaş). Yol dışı hep sudur: çocuk basılacak yeri okumadan görür.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/minik-kodcu.py -- --cikis <klasör> [--parca a,b*] [--ornek 40]
Ölçek: 100 çizim pikseli = oyunun bir karesi (10 birim). Arka plan 360 piksellik karedir ve kendini tekrarlar.
Kare: kamera 58°, dayanak karenin ortası. Engel ve fındık: kamera 28°, dayanak ayağının ortası. Yiyecek: oyundaki "hediye" ile aynı 212 × 248 piksel.
Sonra: python -X utf8 tools/minik-kodcu-paket.py <klasör> (gölge, kenar çizgisi, WebP sayfaları, tablo).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import C, bos, boru, bpy, calistir, cekim, egri, isik_ayari, kaynastir, kristal, kure, kutu, levha, malzeme, nesne, tas, tomruk  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

COS, SIN, PI2 = math.cos, math.sin, 2 * math.pi
TZ = 36.0                                            # döşenen karenin kenarı (birim)
E_KARE, E_ENGEL = 58, 28
SE = SIN(math.radians(E_KARE))


# ---------------------------------------------------------------- yardımcılar
def ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def serp(n, uzak, rnd, tur=60):
    """Birbirine en az `uzak` duran noktalar; uzaklık döşemenin kenarından sararak ölçülür."""
    P = []
    for _ in range(n * tur):
        if len(P) >= n:
            break
        x, y = rnd.uniform(-TZ / 2, TZ / 2), rnd.uniform(-TZ / 2, TZ / 2)
        if all(min(abs(x - a), TZ - abs(x - a)) ** 2 + min(abs(y - b), TZ - abs(y - b)) ** 2 > uzak * uzak for a, b in P):
            P.append((x, y))
    return P


def sarmal(x, y, pay):
    """Kenara yakın parçanın karşı kenardaki kopyaları: döşemede dikiş olmasın."""
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            X, Y = x + i * TZ, y + j * TZ
            if abs(X) < TZ / 2 + pay and abs(Y) < TZ / 2 + pay:
                yield X, Y


def cok(ad, L, mal, sekil=None, seg=14, hal=9, eb=None):
    """Çok sayıda elipsoiti tek mesh yapar. L: [(yer, ölçek, dönüş°)]"""
    from ortak import _kure
    v0, f0 = _kure(seg, hal)
    v0 = [sekil(*p) if sekil else p for p in v0]
    v, f = [], []
    for yer, olc, rot in L:
        if isinstance(olc, (int, float)):
            olc = (olc,) * 3
        M = Matrix.Translation(yer) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*olc, 1))
        n = len(v)
        v += [M @ Vector(p) for p in v0]
        f += [tuple(i + n for i in q) for q in f0]
    return nesne(ad, v, f, mal, eb or C.KOK)


def puturlu(m, olcek=4.0, guc=0.3, detay=3, uzak=0.1):
    """Malzemeye gürültülü kabartma ekler (keçe tüyü, ağaç kabuğu, taş)."""
    nt = m.node_tree
    if nt.nodes.get('kabart'):
        return m
    p = nt.nodes['Principled BSDF']
    n, b, g = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump'), nt.nodes.new('ShaderNodeTexCoord')
    b.name = 'kabart'
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = olcek, detay
    b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = guc, uzak
    nt.links.new(g.outputs['Object'], n.inputs['Vector'])
    nt.links.new(n.outputs[0], b.inputs['Height'])
    nt.links.new(b.outputs[0], p.inputs['Normal'])
    return m


def sinir(a, b, n, dalga=0.0, faz=0.0):
    """Köşesi yumuşak kare çevre (süper elips): açı → (x, y)."""
    def f(t):
        c, s = COS(t), SIN(t)
        k = 1 + dalga * (0.6 * COS(3 * t + faz) + 0.4 * COS(5 * t + 2 * faz))
        return a * k * math.copysign(abs(c) ** (2 / n), c), b * k * math.copysign(abs(s) ** (2 / n), s)
    return f


def torna(ad, profil, cevre, mal, na=160, sirt=None, kapali=False, eb=None, yukselt=None):
    """profil [(oran, z)] çevre boyunca döner; 'h' niteliği merkeze uzaklıktır. sirt(açı, oran, z) → oran çarpanı."""
    v, f, h = [], [], []
    for q, z in profil:
        for i in range(na):
            t = PI2 * i / na
            k = q * (sirt(t, q, z) if sirt else 1)
            x, y = cevre(t)
            v.append((x * k, y * k, z + (yukselt(t, q) if yukselt else 0)))
            h.append(q)
    for j in range(len(profil) - 1 + (1 if kapali else 0)):
        a, b = j * na, ((j + 1) % len(profil)) * na
        for i in range(na):
            f.append((a + i, b + i, b + (i + 1) % na, a + (i + 1) % na))
    return nesne(ad, v, [q[::-1] for q in f], mal, eb or C.KOK, nitelik={'h': h})


def kare_cek(ad):
    """Tahta: 128 × 128 piksellik kare, dayanak oyundaki karenin ortası."""
    geri = isik_ayari(ana=0.66, dolgu=0.6, arka=0.45, dunya=0.9)      # tepeden bakışta yüzey ışığa döner: kısılmazsa beyaza patlar
    cekim(ad, 128, 128, 64, 60, 2.7, E_KARE)
    geri()


def dis_cek(ad, kat=1.5):
    geri = isik_ayari(ana=0.72, dolgu=0.6, arka=0.35, dunya=1.0)
    cekim(ad, 360, 360, 180, 180, kat, 90)
    geri()


def yosun_ort(x, y, r, n, rnd, ry=None, renkler=('#7fc048', '#95d158', '#69a93b')):
    """Kayanın üstünü örten yosun: tepeden ışın atıp yüzeye oturtur."""
    M = [puturlu(malzeme('yo' + r_, r_, 0.95), 6, 0.5) for r_ in renkler]
    bpy.context.view_layer.update()
    dg, L = bpy.context.evaluated_depsgraph_get(), [[], [], []]
    for i in range(n):
        a, q = rnd.uniform(0, PI2), math.sqrt(rnd.random())
        k = 1 + 0.16 * COS(4 * a + 1)
        X, Y = x + r * k * q * COS(a), y + (ry or r) * k * q * SIN(a)
        var, yer, *_ = bpy.context.scene.ray_cast(dg, (X, Y, 30), (0, 0, -1))
        if var:
            b = rnd.uniform(0.34, 0.58) * (1.1 - 0.35 * q)
            L[i % 3].append(((yer.x, yer.y, yer.z + 0.02), (b, b, b * 0.72), (0, 0, 0)))
    for l, m in zip(L, M):
        cok('yosun', l, m)


# ================================================================ 1. GÖLET (3 yaş)
def yaprak_kare(i):
    """Nilüfer yaprağı: bir yanı çentikli, damarları açık, kenarı hafif kalkık."""
    def f():
        yon = (300, 210, 40)[i % 3]
        cv = sinir(4.75, 4.42 / SE, 2.5, 0.010, i)
        a, b, kenar = (('#6cc24e', '#b4e878', '#4e9c3f'), ('#7acb52', '#c0ec82', '#569f3e'), ('#62ba52', '#a8e27a', '#48953f'))[i % 3]
        na, nr, t0 = 200, 30, math.radians(yon)
        v, fc, h = [], [], []
        for j in range(nr + 1):
            q = j / nr
            ac = math.radians(8) * ss(0.25, 0.95, q)                     # çentik dışa doğru açılır
            for k in range(na + 1):
                t = t0 + ac + (PI2 - 2 * ac) * k / na
                x, y = cv(t)
                yuv = 1 - 0.13 * (max(0, 1 - min(k, na - k) / 14) ** 2) * ss(0.5, 1, q)      # çentiğin köşesi yuvarlak
                dam = max(math.exp(-((((t - t0) * 11 / PI2 + 0.5) % 1 - 0.5) * PI2 / 11 * q * 4.6 / 0.17) ** 2), 0) * ss(0.0, 0.12, q) * (1 - ss(0.80, 0.97, q))
                v.append((x * q * yuv, y * q * yuv, 0.24 * ss(0.84, 1.0, q) * ss(0, 16, min(k, na - k)) + 0.10 * dam + 0.05 * SIN(5 * t) * q))
                h.append(min(1, 0.10 + 0.62 * dam + 0.42 * (1 - q) ** 1.5 + 0.30 * ss(0.95, 1, q)))
        for j in range(nr):
            for k in range(na):
                p = j * (na + 1) + k
                fc.append((p, p + na + 1, p + na + 2, p + 1))
        M = malzeme('nil%d' % i, a, 0.45, sss=0.08, kaplama=0.25, r2=b, nitelik='h')
        o = nesne('yaprak', v, fc, M, C.KOK, nitelik={'h': h})
        o.data.materials.append(malzeme('nilk%d' % i, kenar, 0.6))
        s = o.modifiers.new('kalin', 'SOLIDIFY')
        s.thickness, s.offset, s.material_offset_rim, s.material_offset, s.use_even_offset = 1.05, -1, 1, 1, False
        if i == 1:                                                       # kenarda pembe tomurcuk
            lotus(3.35, 3.0 / SE, 0.25, 0.95)
        cam = malzeme('damla', '#e8fbff', 0.08, kaplama=1.0, isima=0.12)
        for x, y, r in (((-3.1, -2.4, 0.30), (-2.55, -3.0, 0.18)), ((-3.3, 1.2, 0.26),), ((3.2, -1.9, 0.30), (2.7, -2.5, 0.17), (-3.0, 2.8, 0.22)))[i % 3]:
            kure('damla', (x, y, 0.12), (r, r, r * 0.6), cam, C.KOK, seg=20, hal=12)
        kare_cek('kare_bahce_%d' % i)
    return 'kare_bahce_%d' % i, f


def lotus(x, y, z, k):
    b = bos('l', C.KOK, (x, y, z))
    b.scale = (k,) * 3
    M, M2 = malzeme('lt', '#ff8fb8', 0.5, sss=0.2, r2='#ffd3e3', aralik=(1.0, -0.9), eksen='x'), malzeme('lto', '#ffd23f', 0.5)
    ty = lambda a, c, d: (a, c * (1 - 0.55 * ss(-0.2, 1, a)), d + 0.35 * a * a)
    for n, e, u, of in ((8, -18, 1.0, 0), (7, -42, 0.88, 14), (5, -64, 0.72, 30)):
        cok('tac', [((0.70 * u * COS(math.radians(of + 360 * q / n)) * COS(math.radians(e)), 0.70 * u * SIN(math.radians(of + 360 * q / n)) * COS(math.radians(e)), 0.15 - 0.70 * u * SIN(math.radians(e))), (0.85 * u, 0.40 * u, 0.09), (0, e, of + 360 * q / n)) for q in range(n)], M, ty, seg=18, hal=12, eb=b)
    kure('orta', (0, 0, 0.45), (0.28, 0.28, 0.30), M2, b)


def golet_kaya():
    """Suda ıslak kaya; tepesinde yosun ve minik çiçek."""
    M = puturlu(malzeme('gk', '#7f8797', 0.75, r2='#c3c8d2', aralik=(-1.8, 2.8), kaplama=0.15), 1.3, 0.35, 5, 0.2)
    tas((-0.6, 0.3, 1.9), (3.1, 2.7, 3.3), M, 21)
    tas((2.1, -0.7, 1.1), (1.9, 1.7, 1.9), M, 14)
    tas((-2.9, -1.3, 0.5), (1.2, 1.1, 1.0), M, 6)
    rnd = random.Random(5)
    yosun_ort(-0.6, 0.2, 2.0, 120, rnd, 1.7)
    lotus(1.9, -1.4, 2.35, 0.9)
    cekim('golet_kaya', 100, 90, 50, 74, 3, E_ENGEL)


def golet_saz():
    """Sazlık: şerit yapraklar ve kahverengi başaklar."""
    rnd = random.Random(8)
    Y = [malzeme('sz%d' % i, r, 0.6, sss=0.08) for i, r in enumerate(('#4fa648', '#6cc04f', '#8bd35f'))]
    for k in range(26):
        a = PI2 * k / 26 + rnd.uniform(-0.1, 0.1)
        x, y, e = 1.5 * COS(a) * rnd.uniform(0.3, 1), 1.1 * SIN(a) * rnd.uniform(0.3, 1), rnd.uniform(0.7, 1.7)
        b = rnd.uniform(3.8, 6.2)
        boru('yp', [(x, y, -0.2), (x * 1.25 + 0.2 * e * COS(a), y * 1.2, b * 0.45), (x * 1.6 + e * COS(a), y * 1.3, b * 0.85), (x * 1.8 + 1.7 * e * COS(a), y * 1.4 - 0.2, b * (1.0 if e < 1.2 else 0.88))], (0.30, 0.36, 0.26, 0.02), Y[k % 3], C.KOK, n=22, seg=10, yassi=0.35)
    BS = puturlu(malzeme('basak', '#8a5230', 0.95, r2='#a96a3e', aralik=(-1, 1)), 5, 0.4)
    for x, y, z, e in ((-1.0, -0.6, 6.3, -5), (0.5, -0.9, 7.4, 2), (1.6, -0.3, 5.8, 8)):
        boru('sap', [(x * 0.6, y * 0.6, 0), (x * 0.8, y, z * 0.5), (x, y, z + 1.6)], (0.14, 0.12, 0.06), Y[1], C.KOK, n=16, seg=10)
        kure('basak', (x, y, z), (0.52, 0.52, 1.25), BS, C.KOK, rot=(0, e, 0), sekil=lambda a, b, c: (a * (1 - c ** 6 * 0.4), b * (1 - c ** 6 * 0.4), c), seg=28, hal=20)
    cekim('golet_saz', 110, 110, 55, 94, 3, E_ENGEL)


def golet_kutuk():
    """Suda yüzen kütük; üstünde yosun ve üç mantar."""
    K = puturlu(malzeme('kk', '#8a5a36', 0.9), 2.4, 0.6, 4, 0.25)
    tomruk(1.85, 6.6, K, malzeme('kk1', '#f3d29c', 0.7), malzeme('kk2', '#d29d62', 0.7), (0, 0, 1.55), 34)
    yosun_ort(-0.55, -0.30, 1.35, 70, random.Random(4), 0.8)
    SP, TB = malzeme('msap', '#fff3dd', 0.7), malzeme('mtaban', '#f1d8b4', 0.8)
    for x, y, z, k in ((1.15, 0.45, 3.2, 1.0), (2.45, 0.95, 3.0, 0.70), (-1.75, -1.35, 3.15, 0.62)):
        b = bos('m', C.KOK, (x, y, z), (0, 6, 0))
        b.scale = (k,) * 3
        torna('sap', [(0.62, -0.2), (0.5, 0.6), (0.46, 1.5)], sinir(1, 1, 2), SP, na=30, eb=b)
        torna('taban', [(0.3, 1.45), (1.0, 1.32), (1.5, 1.42)], sinir(1, 1, 2), TB, na=40, eb=b)
        sap = lambda q: 1.42 + 1.35 * math.sqrt(max(0, 1 - q * q))
        torna('sapka', [(1.55 * COS(a), 1.42 + 1.35 * SIN(a)) for a in [math.pi / 2 * t / 12 for t in range(-1, 13)]], sinir(1, 1, 2), malzeme('msapka', '#f0633c', 0.4, kaplama=0.4), na=48, eb=b)
        cok('benek', [((1.52 * q * COS(a), 1.52 * q * SIN(a), sap(q) - 0.02), (0.25, 0.25, 0.07), (math.degrees(q * 0.8) * SIN(a) * -1, math.degrees(q * 0.8) * COS(a), 0)) for q, a in ((0.1, 0), (0.62, -1.9), (0.62, -0.9), (0.66, 0.4), (0.62, 3.4), (0.62, 1.8))], malzeme('benek', '#fff6e6', 0.6), eb=b)
    cekim('golet_kutuk', 106, 90, 53, 74, 3, E_ENGEL)


# ---------------------------------------------------------------- su: ışık ağı döşemede sarar
def su(koyu, acik, ag, tohum, nokta=40, uzak=4.3, kalin=0.55, puruz=0.85, n=400):
    """Dikişsiz su yüzeyi: hücre kenarları ışık ağı olur. ag: ağın parlaklığı."""
    import numpy as np
    rnd = random.Random(tohum)
    P = serp(nokta, uzak, rnd, 200)
    w = PI2 / TZ
    g = np.linspace(-TZ * 0.55, TZ * 0.55, n + 1)
    x, y = np.meshgrid(g, g)
    wx = x + 0.75 * np.sin(w * 2 * y + 1) + 0.4 * np.sin(w * 3 * x)
    wy = y + 0.75 * np.sin(w * 2 * x + 2) + 0.4 * np.sin(w * 3 * y)
    d1, d2 = np.full_like(x, 99.0), np.full_like(x, 99.0)
    for a, b in P:
        ux, uy = np.abs(wx - a) % TZ, np.abs(wy - b) % TZ
        d = np.hypot(np.minimum(ux, TZ - ux), np.minimum(uy, TZ - uy))
        d2 = np.where(d < d1, d1, np.minimum(d2, d))
        d1 = np.minimum(d1, d)
    gen = sum(np.sin(w * (rnd.randint(-2, 2) * x + rnd.randint(-2, 2) * y) + rnd.uniform(0, 6)) for _ in range(6))
    gen = 0.5 + 0.5 * gen / 3.2
    f = d2 - d1
    h = np.clip(0.10 + 0.24 * gen + ag * (np.exp(-(f / kalin) ** 2) * (0.20 + 0.22 * gen) + np.exp(-(f / 2.2) ** 2) * 0.13), 0, 1)
    v = [(a, b, 0.0) for a, b in zip(x.ravel().tolist(), y.ravel().tolist())]
    F = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    nesne('su', v, F, malzeme('su' + koyu, koyu, puruz, r2=acik, nitelik='h'), C.KOK, nitelik={'h': h.ravel().tolist()})
    return rnd


def balik_golge(x, y, aci, r):
    b = bos('balik', C.KOK, (x, y, 0.02), (0, 0, aci))
    m = malzeme('blk' + r, r, 0.9)
    kure('g', (0, 0, 0), (1.35, 0.62, 0.05), m, b)
    cok('k', [((-1.55, 0.30 * q, 0), (0.58, 0.27, 0.04), (0, 0, -32 * q)) for q in (-1, 1)], m, eb=b)


def dis_bahce():
    """Gölet: turkuaz su, dipte soluk balıklar, su mercimeği."""
    rnd = su('#2b9db4', '#86dcde', 1.0, 9)
    for k, (x, y) in enumerate(serp(9, 9, rnd, 200)):
        for X, Y in sarmal(x, y, 3):
            if k < 4:
                balik_golge(X, Y, 35 + 100 * k, ('#7ab7a6', '#8fc3a4')[k % 2])
            else:
                r2 = random.Random(k)
                cok('merc', [((X + r2.uniform(-1.3, 1.3), Y + r2.uniform(-1.3, 1.3), 0.15), (s, s * 0.9, 0.08), (0, 0, 0)) for s in (0.46, 0.38, 0.42, 0.30, 0.34)], malzeme('merc', '#7fce74', 0.6), seg=18, hal=8)
    dis_cek('dis_bahce')


def dis_oyuncak():
    """Deniz: gök mavisi su, küçük dalga sırtları, dipte soluk deniz yıldızları."""
    rnd = su('#2f8fd3', '#7cc6ee', 0.42, 17, 26, 5.6, 0.8)
    D, YZ = malzeme('dalga', '#a3daf6', 0.85), malzeme('dipy', '#5fb0dc', 0.9)
    for k, (x, y) in enumerate(serp(15, 7.4, rnd, 200)):
        for X, Y in sarmal(x, y, 3):
            if k % 5 == 4:
                b = bos('y', C.KOK, (X, Y, 0.02), (0, 0, 25 * k))
                cok('yildiz', [((0.62 * COS(PI2 * q / 5), 0.62 * SIN(PI2 * q / 5), 0), (0.72, 0.34, 0.05), (0, 0, 72 * q)) for q in range(5)], YZ, eb=b)
            else:
                u = 1.0 + 0.3 * (k % 3)
                for a, b, g in ((0, 0, 1.0), (0.75 * u, -0.62, 0.55)):
                    U = [(-1 + t / 8) for t in range(17)]
                    v = [(X + a + u * g * q, Y + b + g * (0.30 * (1 - q * q) + e * 0.17 * (1 - q * q) ** 0.8), 0.03) for e in (1, -1) for q in U]
                    nesne('dalga', v, [(t, t + 17, t + 18, t + 1) for t in range(16)], D, C.KOK)
    dis_cek('dis_oyuncak')


def dis_kar():
    """Buzlu göl: serin mavi su, ufak buz kırıkları, kar taneleri."""
    rnd = su('#357fbd', '#86c6e6', 0.62, 23, 34, 4.8, 0.5)
    B, B2 = malzeme('kirik', '#a9d6ec', 0.7), malzeme('kirik2', '#7fb7dc', 0.8)
    for k, (x, y) in enumerate(serp(9, 9.5, rnd, 200)):
        r2 = random.Random(k)
        q = r2.uniform(0.55, 1.15) if k % 3 else r2.uniform(1.2, 1.6)
        n = r2.randint(5, 7)
        cev = [(q * r2.uniform(0.75, 1.1) * COS(PI2 * t / n), q * r2.uniform(0.75, 1.1) * SIN(PI2 * t / n)) for t in range(n)]
        for X, Y in sarmal(x, y, 2):
            for z, m, g in ((0.10, B2, 1.10), (0.24, B, 0.96)):
                nesne('kirik', [(X, Y, z)] + [(X + a * g, Y + b * g, z) for a, b in cev], [(0, 1 + t, 1 + (t + 1) % n) for t in range(n)], m, C.KOK, duz=True)
    cok('tane', [((X, Y, 0.3), (r, r, 0.06), (0, 0, 0)) for x, y in serp(24, 5.0, rnd, 100) for r in [rnd.uniform(0.08, 0.15)] for X, Y in sarmal(x, y, 1)], malzeme('tane', '#eaf6ff', 0.6), seg=12, hal=6)
    dis_cek('dis_kar')


def zemin_bahce():
    """Yaprak dokusu (tahta resimleri bağlanmazsa oyun kareleri bununla boyar)."""
    su('#6fc14c', '#a9de77', 1.0, 31, 60, 3.4, 0.35)
    dis_cek('zemin_bahce', 640 / 360)


def zemin_oyuncak():
    rnd = su('#eecb86', '#fae7b8', 0.0, 41)
    for r, n in (('#e2b970', 90), ('#fff3d3', 90)):
        cok('kt', [((X, Y, 0.02), (q, q, 0.06), (0, 0, 0)) for x, y in serp(n, 2.4, rnd, 100) for q in [rnd.uniform(0.10, 0.22)] for X, Y in sarmal(x, y, 1)], malzeme('kt' + r, r, 0.9), seg=10, hal=6)
    dis_cek('zemin_oyuncak', 640 / 360)


def zemin_kar():
    rnd = su('#d6e7f6', '#ffffff', 0.0, 51)
    cok('pr', [((X, Y, 0.02), (q, q, 0.06), (0, 0, 0)) for x, y in serp(60, 3.2, rnd, 100) for q in [rnd.uniform(0.08, 0.16)] for X, Y in sarmal(x, y, 1)], malzeme('pr', '#ffffff', 0.4, isima=0.3), seg=10, hal=6)
    dis_cek('zemin_kar', 640 / 360)


# ================================================================ 2. DENİZ (4 yaş)
def kum_kare(i):
    """Kum adacığı: suya inen kıyısı ıslak ve koyu."""
    def f():
        rnd = random.Random(60 + i)
        cv = sinir(4.58, 4.26 / SE, 2.9, 0.020, 2.1 * i + 1)
        M = puturlu(malzeme('kum', '#cf9a52', 0.92, r2='#fbe6b4', aralik=(-1.7, -0.1)), 6, 0.25, 4, 0.08)
        torna('kum', [(q / 24 * 0.86, 0.34 * (1 - (q / 24) ** 4)) for q in range(25)] + [(0.90, -0.10), (0.935, -0.34), (0.965, -0.72), (0.99, -1.2), (1.01, -1.8)], cv, M, na=180, yukselt=lambda t, q: 0.05 * SIN(3 * t + i) * q)
        for r, n in (('#e3b971', 34), ('#fffaf0', 26)):
            L = []
            for _ in range(n):
                a, q = rnd.uniform(0, PI2), 0.80 * math.sqrt(rnd.random())
                x, y = cv(a)
                k = rnd.uniform(0.07, 0.13)
                L.append(((x * q, y * q, 0.34 * (1 - (q / 0.86) ** 4) + 0.02), (k, k, 0.05), (0, 0, 0)))
            cok('tane', L, malzeme('kum' + r, r, 0.9), seg=10, hal=6)
        x0, y0 = 3.05, 2.85 / SE
        if i == 0:
            deniz_yildizi(-x0, -y0 + 0.1, 0.42, 1.15, '#ff8a5c')
        elif i == 1:
            b = bos('k', C.KOK, (x0, y0 - 0.1, 0.30), (0, 0, -28))
            v, h, n, m = [], [], 30, 12
            for r_ in range(m + 1):
                q = r_ / m
                for k in range(n + 1):
                    a = math.radians(-62 + 124 * k / n)
                    dl = 0.5 + 0.5 * COS(a * 9.3)
                    v.append((1.35 * q * SIN(a) * (1 + 0.05 * dl * q), 1.45 * q * COS(a) * (1 + 0.05 * dl * q) - 0.6, 0.62 * SIN(math.pi * min(1, q * 0.62 + 0.08)) * (1 - 0.35 * (a / 1.1) ** 2) + 0.09 * dl * q))
                    h.append(dl)
            nesne('tarak', v, [(j * (n + 1) + k, j * (n + 1) + k + 1, (j + 1) * (n + 1) + k + 1, (j + 1) * (n + 1) + k) for j in range(m) for k in range(n)], malzeme('tarak', '#f59ab3', 0.45, r2='#ffe0e6', nitelik='h', kaplama=0.3), b, nitelik={'h': h})
            cok('kulak', [((q * 0.42, -0.62, 0.12), (0.36, 0.26, 0.16), (0, 0, 0)) for q in (-1, 1)], malzeme('kulak', '#f7b0c2', 0.5), eb=b)
        else:
            for x, y, r, q in ((x0, -y0 + 0.1, '#9fb4c4', 0.62), (x0 - 0.95, -y0 - 0.35, '#c9d6de', 0.42), (x0 - 0.1, -y0 + 1.05, '#b4c5d1', 0.36)):
                kure('cakil', (x, y, 0.36), (q, q * 0.82, q * 0.55), malzeme('ck' + r, r, 0.4, kaplama=0.4), C.KOK, rot=(0, 0, 30))
            cok('cim', [((-x0 + 0.1 + 0.32 * COS(a), y0 + 0.32 * SIN(a), 0.62), (0.20, 0.13, 0.62), (22 * SIN(a) * -1, 22 * COS(a), 0)) for a in [PI2 * k / 6 for k in range(6)]], malzeme('cim', '#7ccf62', 0.6))
        kare_cek('kare_oyuncak_%d' % i)
    return 'kare_oyuncak_%d' % i, f


def deniz_yildizi(x, y, z, k, r):
    b = bos('dy', C.KOK, (x, y, z), (0, 0, 18))
    b.scale = (k,) * 3
    M = malzeme('dy' + r, r, 0.6, sss=0.1)
    kaynastir('yildiz', [(0, 0, 0, 0.46, 0.46, 0.26)] + [(q * COS(PI2 * t / 5), q * SIN(PI2 * t / 5), 0, 0.36 - 0.16 * q, 0.36 - 0.16 * q, 0.24 - 0.10 * q) for t in range(5) for q in (0.35, 0.6, 0.85, 1.08)], M, b, aralik=0.07, yumusat=4)
    cok('benek', [((q * COS(PI2 * t / 5), q * SIN(PI2 * t / 5), 0.26 - 0.10 * q), (0.09, 0.09, 0.06), (0, 0, 0)) for t in range(5) for q in (0.32, 0.64, 0.92)], malzeme('dyb', '#ffd9c2', 0.6), eb=b)


def deniz_mercan():
    """Suyun üstüne çıkan renkli mercan kayalığı."""
    KY = puturlu(malzeme('mk', '#8c86a8', 0.85, r2='#b9b3cf', aralik=(-1, 1.2)), 1.6, 0.35, 5, 0.2)
    tas((-0.3, 0.3, 0.9), (3.6, 2.6, 1.9), KY, 31)
    tas((2.9, -0.8, 0.5), (1.4, 1.2, 1.1), KY, 14)
    def dal(m, x, y, z, a, b, r, kat):
        x2, z2 = x + b * SIN(math.radians(a)), z + b * COS(math.radians(a))
        boru('dal', [(x, y, z), ((x + x2) / 2 + 0.06 * b, y - 0.05, (z + z2) / 2), (x2, y - 0.08, z2)], (r, r * 0.92, r * 0.86), m, C.KOK, n=14, seg=14)
        if kat:
            for q in (-1, 1):
                dal(m, x2, y - 0.08, z2, a + q * (30 - 4 * kat), b * 0.72, r * 0.80, kat - 1)
    dal(malzeme('mr1', '#ff6f91', 0.5, sss=0.1, r2='#ffa9bb', aralik=(2, 7)), -1.7, -0.7, 1.9, -6, 1.9, 0.46, 2)
    dal(malzeme('mr2', '#ff9b45', 0.5, sss=0.1, r2='#ffc985', aralik=(1.5, 5)), 1.5, -0.9, 1.7, 12, 1.5, 0.42, 1)
    SR = malzeme('mr3', '#a57be8', 0.55, sss=0.1, r2='#c9adf6', aralik=(-1, 1))
    for x, y, z, r, b in ((0.1, -1.7, 1.4, 0.48, 1.5), (0.85, -2.0, 1.0, 0.40, 1.1), (-0.6, -2.1, 1.0, 0.38, 1.0)):       # boru mercan
        d = bos('b', C.KOK, (x, y, z), (14, 6 * x, 0))
        torna('boru', [(0.80, -0.6), (0.92, b * 0.5), (1.12, b), (1.02, b + 0.12), (0.72, b + 0.02), (0.62, b - 0.5)], sinir(r, r, 2), SR, na=36, eb=d)
        torna('ic', [(0.0, b - 0.42), (0.66, b - 0.42)], sinir(r, r, 2), malzeme('mr3k', '#6b45ad', 0.8), na=30, eb=d)
    deniz_yildizi(2.7, -2.0, 1.25, 0.75, '#ffd04a')
    cekim('deniz_mercan', 110, 100, 55, 82, 3, E_ENGEL)


def deniz_fener():
    """Sarı kuşaklı küçük deniz feneri."""
    KY = puturlu(malzeme('fk', '#8791a5', 0.85, r2='#bcc5d2', aralik=(-1, 1)), 1.6, 0.35, 5, 0.2)
    tas((0, 0.2, 0.5), (3.1, 2.4, 1.4), KY, 41)
    tas((-2.1, -1.2, 0.3), (1.0, 0.9, 0.8), KY, 6)
    B, S_, K_ = malzeme('fb', '#fffdf6', 0.45, kaplama=0.3), malzeme('fs', '#ffc531', 0.45, kaplama=0.3), malzeme('fc', '#f0633c', 0.4, kaplama=0.4)
    cv, r = sinir(1, 1, 2), lambda z: 1.75 - 0.105 * (z - 1.3)
    for k in range(5):
        z0, z1 = 1.2 + 1.12 * k, 1.2 + 1.12 * (k + 1)
        torna('kusak', [(r(z0), z0), (r(z1), z1)], cv, (S_, B)[k % 2], na=60)
    torna('balkon', [(1.1, 6.75), (1.62, 6.8), (1.66, 6.95), (1.62, 7.1), (0.8, 7.12)], cv, malzeme('fd', '#4a78b8', 0.45, kaplama=0.3), na=60)
    torna('cam', [(0.86, 7.1), (0.86, 8.15)], cv, malzeme('fi', '#fff0a0', 0.3, isima=0.6), na=48)
    for t in range(6):
        boru('cit', [(0.90 * COS(PI2 * t / 6 + 0.26), 0.90 * SIN(PI2 * t / 6 + 0.26), z) for z in (7.1, 7.6, 8.15)], (0.07,) * 3, malzeme('fd', '#4a78b8'), C.KOK, n=6, seg=8)
    torna('cati', [(0.7, 8.08), (1.24, 8.08), (1.27, 8.2), (0.95, 8.65), (0.5, 9.1), (0.14, 9.35), (0.0, 9.4)], cv, K_, na=60)
    kure('tepe', (0, 0, 9.5), 0.24, S_, C.KOK)
    kapi = [(0.52 * COS(a), 2.35 + 0.52 * SIN(a)) for a in [math.pi * t / 14 for t in range(15)]]
    levha('kapi', kapi + [(-0.52, 1.35), (0.52, 1.35)], 0.3, malzeme('fkp', '#b5683a', 0.6), y=-1.68, pah=0.06)
    levha('pencere', [(0.33 * COS(PI2 * t / 24), 5.2 + 0.33 * SIN(PI2 * t / 24)) for t in range(24)], 0.3, malzeme('fpn', '#5b8fd0', 0.3), y=-1.30, pah=0.06)
    cekim('deniz_fener', 84, 120, 42, 104, 3, E_ENGEL)


def deniz_samandira():
    """Kırmızı beyaz şamandıra."""
    b = bos('s', C.KOK, (0, 0, 0.35), (0, 9, 0))
    R, B = malzeme('sr', '#ee4b45', 0.35, kaplama=0.6), malzeme('sb', '#ffffff', 0.4, kaplama=0.4)
    cv = sinir(1, 1, 2)
    torna('simit', [(1.9 + 0.95 * COS(a), 0.95 + 0.95 * SIN(a)) for a in [PI2 * k / 24 for k in range(24)]], cv, R, na=90, kapali=True, eb=b)
    for q in range(4):                                  # simidin beyaz kuşakları
        L = []
        for t in range(9):
            u = PI2 * q / 4 + math.radians(-34 + 68 * t / 8 * 0.6 + 4)
            L.append(u)
        v, f = [], []
        for u in L:
            for k in range(25):
                a = PI2 * k / 24
                w = 1.9 + 0.985 * COS(a)
                v.append((w * COS(u), w * SIN(u), 0.95 + 0.985 * SIN(a)))
        for j in range(len(L) - 1):
            for k in range(24):
                p = j * 25 + k
                f.append((p, p + 25, p + 26, p + 1))
        nesne('kusak', v, f, B, b)
    torna('taban', [(0, 1.5), (1.5, 1.5)], cv, malzeme('st', '#c93a37', 0.5), na=60, eb=b)
    for (q0, z0), (q1, z1), m in (((1.35, 1.5), (1.06, 3.0), R), ((1.06, 3.0), (0.80, 4.4), B), ((0.80, 4.4), (0.58, 5.5), R)):
        torna('koni', [(q0, z0), (q1, z1)], cv, m, na=60, eb=b)
    torna('kapak', [(0.58, 5.5), (0.70, 5.52), (0.72, 5.72), (0.5, 5.8), (0, 5.8)], cv, malzeme('sk', '#4a78b8', 0.4, kaplama=0.3), na=48, eb=b)
    kure('lamba', (0, 0, 6.25), (0.52, 0.52, 0.58), malzeme('sl', '#ffd34a', 0.25, kaplama=0.8, isima=0.25), b)
    cekim('deniz_samandira', 84, 100, 42, 84, 3, E_ENGEL)


# ================================================================ 3. BUZLU GÖL (5 yaş)
def buz_kare(i):
    """Yüzen buz parçası: üstü kabarık kar, altı köşeli mavi buz."""
    def f():
        cv = sinir(4.55, 4.22 / SE, 3.1, 0.022, 1.3 * i + 0.5)
        KR = puturlu(malzeme('karust', '#a9cbea', 0.8, r2='#eaf3fb', aralik=(-0.75, 0.50)), 1.1, 0.35, 3, 0.18)
        dam = lambda t: 0.5 + 0.5 * COS(9 * t + 2 * i) * COS(4 * t + 1)
        torna('kar', [(q / 26 * 0.93, 0.62 * (1 - (q / 26 * 0.93) ** 6) ** 0.5) for q in range(27)] + [(0.965, 0.18), (0.985, -0.05), (0.985, -0.42), (0.955, -0.50)], cv, KR, na=200, yukselt=lambda t, q: (-0.85 * dam(t) if q > 0.97 or q == 0.955 else 0) + 0.05 * SIN(2 * t + i) * q)
        o = torna('buz', [(0.90, 0.2), (0.985, -0.3), (1.0, -0.9), (0.965, -2.0), (0.86, -2.6)], cv, malzeme('buzalt', '#2f94d2', 0.18, sss=0.1, kaplama=0.8, r2='#8fd6f5', aralik=(-2.5, -0.1)), na=26, sirt=lambda t, q, z: 1 + 0.014 * COS(13 * t + 3 * z))
        for p in o.data.polygons:
            p.use_smooth = False
        x0, y0 = 3.05, 2.8 / SE
        if i == 0:
            cok('top', [((-x0, y0 - 0.2, 0.85), 0.62, (0, 0, 0)), ((-x0 + 1.0, y0 + 0.1, 0.75), 0.48, (0, 0, 0)), ((-x0 + 0.35, y0 - 0.95, 0.72), 0.42, (0, 0, 0))], malzeme('kartopu', '#9fc4e8', 0.8, r2='#f2f8fd', aralik=(0.35, 1.25)), seg=26, hal=16)
        elif i == 1:                                    # karda yıldız izi
            T = malzeme('iz', '#5fa9de', 0.7)
            for k in range(6):
                a = PI2 * k / 6 + 0.2
                u = lambda q, s=0.0: (x0 + q * COS(a) - s * SIN(a), -y0 + 0.15 + q * SIN(a) + s * COS(a), 0.60)
                boru('kol', [u(0), u(0.5), u(1.0)], (0.10, 0.10, 0.07), T, C.KOK, n=8, seg=8)
                for s in (-1, 1):
                    boru('dal', [u(0.52), u(0.68, 0.17 * s), u(0.84, 0.34 * s)], (0.075, 0.075, 0.05), T, C.KOK, n=8, seg=8)
        else:
            BK = malzeme('kucukbuz', '#74c6ee', 0.12, sss=0.2, kaplama=1.0, r2='#d5f4ff', aralik=(0, 1.6))
            for x, y, r, b, e in ((x0, y0 - 0.1, 0.42, 1.7, 8), (x0 - 0.72, y0 + 0.15, 0.32, 1.15, -14), (x0 + 0.1, y0 - 0.85, 0.28, 0.85, 20)):
                kristal((x, y, 0.35), r, b, BK, rot=(0, e, 0))
        kare_cek('kare_kar_%d' % i)
    return 'kare_kar_%d' % i, f


def kar_yigini(x, y, a, b, z=0.9, tohum=1):
    rnd = random.Random(tohum)
    kaynastir('yigin', [(x, y, 0.1, a, b, z)] + [(x + a * 0.72 * COS(t), y + b * 0.72 * SIN(t), 0.05, a * 0.42, b * 0.42, z * rnd.uniform(0.6, 0.85)) for t in [PI2 * k / 8 for k in range(8)]], malzeme('karyig', '#cfe1f5', 0.75, sss=0.15, r2='#ffffff', aralik=(0, 0.9)), aralik=0.14, yumusat=4)


def buz_cam():
    """Tombul karlı çam."""
    kar_yigini(0, 0, 2.9, 2.0, 0.75)
    torna('govde', [(0.75, 0), (0.6, 1.0), (0.55, 2.0)], sinir(1, 1, 2), puturlu(malzeme('cg', '#8a5a3a', 0.9), 3, 0.5), na=40)
    Y, KR = malzeme('cy', '#1f7f73', 0.75, r2='#4db892', aralik=(-0.4, 2.8)), malzeme('ck', '#d5e6f7', 0.7, sss=0.15, r2='#ffffff', aralik=(0, 2.4))
    for k, (z, r, h) in enumerate(((1.4, 3.55, 3.0), (3.5, 2.85, 2.7), (5.4, 2.05, 2.6))):
        d = bos('kat', C.KOK, (0, 0, z), (0, 0, 20 * k))
        dl = lambda t, q=1.0: 0.5 + 0.5 * COS(9 * t)
        torna('dal', [(0.2, 0.30), (0.75, 0.10), (0.97, 0.0), (1.0, 0.16), (0.90, 0.42), (0.62, 1.2 * h / 2.6), (0.30, 1.95 * h / 2.6), (0.0, h)], sinir(r, r, 2), Y, na=144, eb=d, sirt=lambda t, q, z_: 1 + 0.075 * (dl(t) - 0.5) * 2 * ss(0.3, 0.9, q), yukselt=lambda t, q: -0.36 * dl(t) * ss(0.4, 1, q))
        torna('kar', [(0.84 , 0.50), (0.80, 0.68), (0.62, 1.34 * h / 2.6), (0.32, 2.08 * h / 2.6), (0.0, h + 0.16)], sinir(r, r, 2), KR, na=144, eb=d, sirt=lambda t, q, z_: 1 + (0.17 * dl(t) - 0.12) * ss(0.45, 0.85, q), yukselt=lambda t, q: -0.40 * dl(t) * ss(0.4, 0.85, q))
    cekim('buz_cam', 90, 112, 45, 96, 3, E_ENGEL)


def buz_kup():
    """Üst üste iri buz küpleri, tepelerinde kar."""
    kar_yigini(0, 0, 3.1, 2.1, 0.7, 3)
    B = malzeme('kup', '#4fa9dc', 0.10, sss=0.3, kaplama=1.0, r2='#c9f0ff', aralik=(-1.5, 1.5))
    KR = malzeme('kupkar', '#dceafa', 0.7, sss=0.15, r2='#ffffff', aralik=(-0.5, 0.4))
    IZ = malzeme('kupiz', '#eefbff', 0.3, isima=0.25)
    for x, y, z, b, a in ((-1.35, 0.1, 1.75, 2.7, 12), (1.5, -0.35, 1.45, 2.2, -18), (-0.15, 0.1, 4.15, 2.3, 28)):
        d = bos('k', C.KOK, (x, y, z), (0, 0, a))
        kutu('kup', (0, 0, 0), (b, b, b), B, d, pah=0.34, parca=5)
        for q in (0, 1):                                # yüzde parıltı çizgileri
            boru('iz', [(-b * 0.28 + 0.34 * q, -b / 2 - 0.01, b * 0.10 - 0.1 * q), (-b * 0.12 + 0.34 * q, -b / 2 - 0.01, b * 0.30 - 0.12 * q)], (0.09 - 0.03 * q,) * 2, IZ, d, n=6, seg=8, yassi=0.3)
        if z > 4:
            kaynastir('kar', [(0, 0, b / 2, b * 0.50, b * 0.50, 0.42)] + [(b * 0.36 * u, b * 0.36 * v, b / 2 - 0.06, 0.62, 0.62, 0.40) for u in (-1, 1) for v in (-1, 1)] + [(-0.3, -b * 0.50, b / 2 - 0.24, 0.34, 0.26, 0.46), (0.55, -b * 0.50, b / 2 - 0.12, 0.28, 0.24, 0.34)], KR, d, aralik=0.09, yumusat=4)
    cekim('buz_kup', 84, 96, 42, 80, 3, E_ENGEL)


def buz_kristal():
    """Kar yığınından çıkan mor mavi kristaller."""
    kar_yigini(0, 0, 3.5, 2.2, 0.8, 5)
    A = malzeme('kr1', '#4c8ff0', 0.10, sss=0.2, kaplama=1.0, r2='#b9e6ff', aralik=(0, 6))
    M = malzeme('kr2', '#8a6cf0', 0.10, sss=0.2, kaplama=1.0, r2='#dccfff', aralik=(0, 4.4))
    for x, y, r, b, e, m in ((0.1, 0.4, 1.25, 6.6, 2, A), (-1.75, 0.0, 0.92, 4.5, -17, M), (1.9, 0.1, 0.95, 4.9, 16, M), (-0.85, -1.2, 0.68, 2.9, -8, A), (1.0, -1.4, 0.62, 2.5, 10, A), (-2.9, -0.5, 0.5, 2.0, -28, A), (3.0, -0.6, 0.5, 2.1, 27, A)):
        kristal((x, y, 0.2), r, b, m, rot=(0, e, 12 * x))
    cekim('buz_kristal', 110, 100, 55, 84, 3, E_ENGEL)


# ================================================================ FINDIK
def findik_govde(eb, z=0.35):
    sek = lambda x, y, u: (x * (1 - 0.10 * u - 0.16 * max(0, u) ** 3), y * (1 - 0.10 * u - 0.16 * max(0, u) ** 3), u * (1.02 if u > 0 else 0.92) + 0.10 * max(0, u) ** 8)
    kure('kabuk', (0, 0, z), (2.05, 2.05, 2.15), malzeme('fk1', '#a65a26', 0.32, kaplama=0.6, r2='#d98d47', aralik=(-1.6, 2.2)), eb, sekil=sek, seg=64, hal=40)
    for t in range(9):                                  # kabuğun ince boyuna çizgileri
        a, N = PI2 * t / 9 + 0.2, []
        for u in range(9):
            h = 0.95 - 1.5 * u / 8
            q = math.sqrt(1 - h * h)
            X, Y, Z_ = sek(q * COS(a), q * SIN(a), h)
            N.append((X * 2.06, Y * 2.06, Z_ * 2.16 + z))
        boru('cz', N, [0.015] + [0.045] * 7 + [0.015], malzeme('fkc', '#8f4a1d', 0.45), eb, n=24, seg=6)


def findik():
    """Yerde duran iri fındık: yeşil çotanağının içinde."""
    k = bos('f', C.KOK, (0, 0, 2.55), (0, -14, 0))
    findik_govde(k)
    YS = malzeme('ct', '#5fb043', 0.55, sss=0.1, r2='#a5dc62', aralik=(-1.6, 1.4))
    torna('canak', [(0.0, -2.05), (0.5, -1.95), (0.86, -1.55), (1.04, -0.95), (1.07, -0.6), (1.0, -0.5), (0.95, -0.9)], sinir(2.1, 2.1, 2), YS, na=90, eb=k)
    for t in range(11):
        c, s = COS(PI2 * t / 11), SIN(PI2 * t / 11)
        u = 0.75 if t % 2 else 1.0
        boru('dis', [(2.05 * c, 2.05 * s, -1.05), (2.30 * c, 2.30 * s, -0.45), (2.62 * c, 2.62 * s, 0.10 + 0.35 * u), (3.0 * c, 3.0 * s, 0.35 + 0.35 * u)], (0.52, 0.55, 0.36, 0.04), YS, k, n=16, seg=12, yassi=0.35)
    cekim('findik', 80, 80, 40, 66, 3, E_ENGEL)


def findik_toplandi():
    """Toplanınca: çotanağından çıkmış parlak fındık, çevresinde altın yıldızlar."""
    k = bos('f', C.KOK, (0, 0, 4.3), (0, 12, 0))
    findik_govde(k)
    torna('dip', [(0.0, -1.78), (0.55, -1.70), (0.88, -1.42), (0.99, -1.02), (0.93, -0.95)], sinir(1.62, 1.62, 2), malzeme('fdip', '#f0cd97', 0.7), na=60, eb=k)
    A = malzeme('yld', '#ffb51f', 0.25, kaplama=0.7, r2='#ffe06a', aralik=(-0.8, 0.9), isima=0.18)
    for t, r in ((-68, 0.95), (-24, 1.15), (24, 1.15), (68, 0.95), (112, 0.7), (-112, 0.7)):
        a = math.radians(t)
        d = bos('y', C.KOK, (3.75 * SIN(a), -1.0, 4.35 + 3.85 * COS(a)), (0, t * 0.6, 0))
        P = []
        for q in range(10):
            b, w = math.pi / 2 + PI2 * q / 10, (1.0 if q % 2 == 0 else 0.52) * r
            P.append((w * COS(b), w * SIN(b)))
        levha('yildiz', P, 0.42, A, d, pah=0.13)
    cekim('findik_toplandi', 100, 100, 50, 84, 3, 14)


# ================================================================ HAYVANLARIN YİYECEĞİ
YEM_W, YEM_H = 212 / 3, 248 / 3                       # oyundaki "hediye" karesi


def yem_cek(ad, egim=16, ay=77.0):
    cekim(ad, YEM_W, YEM_H, YEM_W / 2, ay, 3, egim)


def havuc():
    """Tavşanın havucu: ucu aşağıda, yaprakları tepede."""
    H = malzeme('hv', '#ee6a17', 0.42, sss=0.1, kaplama=0.3, r2='#ffa03a', aralik=(0, 5.2))
    U = [(-1.9, 0, 0.1), (-1.25, 0, 1.4), (-0.45, 0, 3.0), (0.2, 0, 4.3), (0.55, 0, 5.05)]
    boru('govde', U, (0.10, 0.85, 1.45, 1.72, 1.15), H, C.KOK, n=60, seg=40, kabart=lambda t, a: 1 + 0.012 * SIN(t * 46) * ss(0.1, 0.3, t))
    for t, yan in ((0.30, -1), (0.47, 1), (0.62, -1), (0.76, 1)):
        p = egri(U, 101)[round(t * 100)]
        r = egri([0.10, 0.85, 1.45, 1.72, 1.15], 101)[round(t * 100)]
        boru('cizgi', [(p.x + yan * r * 0.15, -r * 1.00, p.z + 0.02), (p.x + yan * r * 0.42, -r * 0.915, p.z - 0.10), (p.x + yan * r * 0.66, -r * 0.755, p.z - 0.24)], (0.02, 0.085, 0.02), malzeme('hvc', '#c9500c', 0.6), C.KOK, n=12, seg=8)
    Y = [malzeme('hy%d' % k, r, 0.55, sss=0.1) for k, r in enumerate(('#4dab42', '#6cc84f'))]
    for k, (e, b) in enumerate(((-34, 2.3), (-6, 2.9), (22, 2.9), (50, 2.4), (8, 2.2))):
        a = math.radians(e + 12)
        N = [(0.55 + b * u * SIN(a), -0.05 * k, 4.95 + b * u * COS(a) - 0.25 * u * u * abs(SIN(a))) for u in (0, 0.5, 1)]
        boru('sap', N, (0.20, 0.16, 0.08), Y[k % 2], C.KOK, n=12, seg=10)
        L = []
        for u in (0.45, 0.62, 0.79, 0.94):
            for q in (-1, 1):
                L.append(((0.55 + b * u * SIN(a) + q * 0.30 * COS(a), -0.05 * k - 0.05, 4.95 + b * u * COS(a) - q * 0.30 * SIN(a)), (0.20, 0.14, 0.42), (0, e + 12 + q * 52, 0)))
        L.append(((0.55 + b * 1.06 * SIN(a), -0.05 * k, 4.95 + b * 1.06 * COS(a) - 0.2 * abs(SIN(a))), (0.22, 0.14, 0.42), (0, e + 12, 0)))
        cok('tel', L, Y[k % 2])
    yem_cek('havuc', 12, 79)


def balik():
    """Penguenin balığı."""
    b = bos('b', C.KOK, (0.42, 0, 4.15), (0, -40, 0))
    b.scale = (0.97,) * 3
    G = malzeme('bg', '#dff2fb', 0.28, kaplama=0.7, r2='#3f8fdc', aralik=(-0.7, 0.8))
    Y = malzeme('by', '#ffbe3d', 0.4, sss=0.1, kaplama=0.3)
    kure('govde', (0, 0, 0), (2.75, 1.05, 1.65), G, b, sekil=lambda x, y, z: (x, y * (1 - 0.55 * ss(0.1, 1, -x)), z * (1 - 0.52 * ss(0.0, 1, -x))), seg=64, hal=40)
    cok('kuyruk', [((-2.98, 0, 0.62 * q), (0.98, 0.20, 0.52), (0, 36 * q, 0)) for q in (-1, 1)] + [((-2.45, 0, 0), (0.42, 0.24, 0.34), (0, 0, 0))], Y, eb=b, seg=24, hal=14)
    cok('sirt', [((-0.25, 0.0, 1.62), (1.05, 0.20, 0.62), (0, 14, 0)), ((-0.35, 0, -1.42), (0.62, 0.18, 0.46), (0, -28, 0))], Y, eb=b, seg=24, hal=14)
    kure('yan', (0.15, -1.02, -0.42), (0.72, 0.16, 0.40), Y, b, rot=(0, 28, 14))
    kure('goz', (1.62, -0.72, 0.42), (0.44, 0.24, 0.44), malzeme('gb', '#ffffff', 0.25, kaplama=0.6), b)
    kure('bebek', (1.70, -0.90, 0.42), (0.27, 0.14, 0.27), malzeme('gs', '#1e2440', 0.15, kaplama=1.0), b)
    kure('isik', (1.78, -1.03, 0.53), (0.09, 0.05, 0.09), malzeme('gi', '#ffffff', 0.2, isima=0.8), b)
    PL = malzeme('bp', '#2f78c4', 0.4)
    for x, z in ((0.55, 0.55), (-0.15, 0.20), (-0.15, 0.90), (-0.85, 0.52)):
        y = -1.05 * math.sqrt(max(0, 1 - (x / 2.75) ** 2 - (z / 1.65) ** 2)) * (1 - 0.55 * ss(0.1, 1, -x / 2.75)) - 0.02
        boru('pul', [(x + 0.14, y, z + 0.26), (x - 0.12, y - 0.02, z), (x + 0.14, y, z - 0.26)], (0.02, 0.07, 0.02), PL, b, n=12, seg=8)
    boru('agiz', [(2.52, -0.30, -0.28), (2.20, -0.56, -0.42), (1.86, -0.72, -0.36)], (0.03, 0.06, 0.03), PL, b, n=12, seg=8)
    yem_cek('balik', 8, 80)


def sut():
    """Kedinin süt kâsesi: dolu kâse, sıçrayan damla."""
    K = malzeme('sk1', '#ef6f8e', 0.28, kaplama=0.8)
    cv = sinir(3.1, 3.1, 2)
    torna('kase', [(0.42, 0.0), (0.56, 0.02), (0.58, 0.30), (0.52, 0.42), (0.70, 0.72), (0.86, 1.35), (0.95, 2.2), (0.985, 2.95), (1.0, 3.15), (0.975, 3.27), (0.93, 3.2), (0.90, 2.9)], cv, K, na=100)
    B = malzeme('sb1', '#ffffff', 0.3, kaplama=0.6)
    cok('pati', [((x * 1.15, -2.98 + 0.13 * (x * 1.15) ** 2 + 0.30 * (1.9 - z), z), (a, 0.12, b), (-16, 0, 20 * x)) for x, z, a, b in ((0, 1.52, 0.50, 0.38), (-0.62, 1.98, 0.20, 0.25), (-0.22, 2.24, 0.21, 0.27), (0.22, 2.24, 0.21, 0.27), (0.62, 1.98, 0.20, 0.25))], B, seg=24, hal=14)
    S_ = malzeme('sut', '#fffdf7', 0.22, sss=0.3, kaplama=0.6)
    torna('sut', [(q / 40, 2.98 + 0.16 * COS(q / 40 * 15) * math.exp(-q / 40 * 3.2)) for q in range(38)], cv, S_, na=90)
    ty = lambda x, y, z: (x * (1 - 0.92 * ss(0.0, 1, z)), y * (1 - 0.92 * ss(0.0, 1, z)), z * (1.75 if z > 0 else 1))
    kure('damla', (0, 0, 5.55), (0.78, 0.78, 0.78), S_, C.KOK, sekil=ty, seg=40, hal=28)
    yem_cek('sut', 30, 73)


def marul():
    """Kaplumbağanın marulu: yuvarlak göbek, dışa kıvrılan dalgalı yapraklar."""
    def yaprak(a, R, son, z0, gen, kivrim, m, f):
        n, k, v, hh, F = 48, 24, [], [], []
        for j in range(k + 1):
            u = j / k
            fi = math.pi * (0.10 + (son - 0.10) * u)
            for i in range(n + 1):
                w = -1 + 2 * i / n
                kenar = max(ss(0.72, 1, u), ss(0.70, 1, abs(w)))
                dal = SIN(9 * w + f) * (1 - 0.4 * u) + 0.7 * SIN(11 * u + 2 * f) * abs(w)
                r = R * SIN(fi) + kivrim * ss(0.62, 1, u) + 0.13 * dal * kenar + 0.10 * abs(w) * kenar
                b = a + w * gen * (0.50 + 0.50 * SIN(math.pi * min(1, 0.10 + 0.72 * u))) / max(0.9, R * SIN(fi) + 0.3)
                v.append((r * COS(b), r * SIN(b), z0 + R * (1 - COS(fi)) * (1 - 0.10 * w * w * u) - 0.35 * kivrim * ss(0.8, 1, u) + 0.12 * dal * kenar))
                damar = math.exp(-(w / 0.06) ** 2) * (1 - 0.8 * u) + 0.35 * math.exp(-(((u * 6 - 2.2 * abs(w)) % 1 - 0.5) / 0.13) ** 2) * (1 - abs(w))
                hh.append(min(1, max(0, 0.22 + 0.62 * max(u, abs(w)) ** 1.6 - 0.45 * damar)))
        for j in range(k):
            for i in range(n):
                p = j * (n + 1) + i
                F.append((p, p + 1, p + n + 2, p + n + 1))
        o = nesne('yaprak', v, F, m, C.KOK, nitelik={'h': hh})
        s = o.modifiers.new('k', 'SOLIDIFY')
        s.thickness = 0.09
    DS = malzeme('ml1', '#b6e670', 0.5, sss=0.12, r2='#2f9030', nitelik='h')
    OR = malzeme('ml2', '#cdf08a', 0.5, sss=0.12, r2='#57b53c', nitelik='h')
    IC = malzeme('ml3', '#def4a0', 0.5, sss=0.12, r2='#86cf4e', nitelik='h')
    kure('gobek', (0, 0, 3.0), (1.75, 1.75, 1.95), malzeme('ml4', '#c4e784', 0.6), C.KOK)
    for k in range(5):
        yaprak(PI2 * k / 5 + 0.3, 2.05, 0.93, 1.30, 2.3, -0.10, IC, k)
    for k in range(6):
        yaprak(PI2 * k / 6 - 0.45, 2.35, 0.66, 0.75, 2.0, 0.25, OR, 2 * k)
    for k in range(6):
        yaprak(PI2 * k / 6 - math.pi / 2, 2.62, 0.52, 0.10, 2.2, 0.62, DS, 3 * k)
    C.KOK.scale = (1.02,) * 3
    yem_cek('marul', 24, 70)
    C.KOK.scale = (1, 1, 1)


def bambu():
    """Pandanın bambusu: üç boğumlu dal ve sivri yapraklar."""
    G = malzeme('bm', '#6fae3a', 0.4, kaplama=0.3, r2='#b4dc62', aralik=(0, 6.5))
    BG, IC = malzeme('bmb', '#e4efad', 0.6), malzeme('bmi', '#f3efc0', 0.8)
    for x, y, r, b, e, kes in ((-0.80, 0, 0.95, 6.7, -4, 3), (0.95, -0.5, 0.76, 4.5, 7, 2)):
        d = bos('d', C.KOK, (x, y, 0.1), (0, e, 0))
        cv, h = sinir(r, r, 2), b / kes
        for k in range(kes):
            z = k * h
            torna('bogum', [(1.10, z + 0.06), (1.02, z + 0.22), (0.94, z + h * 0.45), (0.96, z + h * 0.75), (1.06, z + h - 0.06)], cv, G, na=60, eb=d)
            if k:
                torna('halka', [(1.04, z - 0.14), (1.16, z - 0.05), (1.16, z + 0.05), (1.04, z + 0.14)], cv, BG, na=60, eb=d)
        torna('ust', [(1.06, b - 0.06), (1.02, b + 0.06), (0.72, b + 0.04), (0.66, b - 0.35), (0.0, b - 0.4)], cv, IC, na=60, eb=d)
        torna('dip', [(0.0, 0.0), (0.98, 0.0), (1.10, 0.06)], cv, BG, na=60, eb=d)
    Y = [malzeme('byp%d' % k, r, 0.5, sss=0.1) for k, r in enumerate(('#2f9a4a', '#49b457'))]
    yp = lambda x, y, z: (x, y, z * (1 - 0.92 * ss(0.05, 1, x)) * ss(-1, -0.55, x) if True else 0)
    for k, (x, z, b, e) in enumerate(((-1.85, 4.62, 0.86, 208), (-1.80, 4.45, 0.80, 160), (1.72, 2.48, 0.92, -30), (1.70, 2.36, 0.78, 14), (-0.20, 4.75, 1.28, -40), (-0.10, 4.62, 1.12, -6))):
        a = math.radians(e)
        kure('yaprak', (x + 0.85 * b * COS(a), -0.95, z - 0.85 * b * SIN(a)), (b, 0.10, 0.42), Y[k % 2], C.KOK, rot=(0, e, 0), sekil=yp, seg=30, hal=16)
    yem_cek('bambu', 14, 78)


def okaliptus():
    """Koalanın okaliptüs dalı: uzun, orak biçimli yapraklar ve pembe püskül çiçek."""
    N = [(-1.5, 0, 0.1), (-0.75, 0, 1.9), (-0.15, 0, 3.8), (0.15, 0, 5.4), (0.6, 0, 6.6)]
    boru('dal', N, (0.27, 0.23, 0.19, 0.15, 0.08), malzeme('osp', '#9c5a40', 0.6, r2='#c98a68', aralik=(0, 7)), C.KOK, n=40, seg=14)
    yol = egri(N, 101)
    Y = [malzeme('oy%d' % k, a, 0.5, sss=0.1, r2=b, eksen='z', aralik=(-0.5, 0.5)) for k, (a, b) in enumerate((('#3f8f7c', '#86c9b0'), ('#4fa38c', '#a3dcc4')))]
    DM = malzeme('odm', '#d6f2e2', 0.6)
    yp = lambda x, y, z: (x, y, z * (1 - 0.90 * ss(0.05, 1, x)) * (0.35 + 0.65 * ss(-1, -0.45, x)) + 0.55 * (x + 1) ** 2 * -0.35)
    for k, (t, b) in enumerate(((0.26, 1.55), (0.47, 1.50), (0.67, 1.32), (0.84, 1.08))):
        p = yol[round(t * 100)]
        for q in (-1, 1):
            d = bos('y', C.KOK, (p.x + 0.12 * q, -0.10 - 0.05 * k, p.z + 0.10), (0, (-34 - 6 * k) * q, 0))
            d.scale = (q, 1, 1)
            d.rotation_euler = Euler((0, math.radians((-34 - 6 * k) * q), 0))
            kure('yaprak', (b, 0, 0), (b, 0.11, 0.50 * (0.7 + 0.3 * b / 1.55)), Y[(k + (q > 0)) % 2], d, sekil=yp, seg=36, hal=20)
            boru('damar', [(b * (1 + x), -0.13, -0.19 * (x + 1) ** 2 * 0.50 * (0.7 + 0.3 * b / 1.55)) for x in (-0.95, -0.3, 0.3, 0.85)], (0.05, 0.05, 0.04, 0.012), DM, d, n=16, seg=8)
    kure('uc', (0.78, -0.1, 7.15), (0.24, 0.10, 0.78), Y[1], C.KOK, rot=(0, 14, 0))
    CK, CK2 = malzeme('oc', '#ff6f8c', 0.6), malzeme('oc2', '#ffe2a0', 0.6)
    for x, z, k in ((0.55, 1.55, 1.0), (-0.20, 0.75, 0.75)):          # püskül çiçek: öteki yeşillerden ayırır
        cok('puskul', [((x + 0.50 * k * COS(PI2 * q / 13), -0.95 - 0.12 * (q % 2), z + 0.50 * k * SIN(PI2 * q / 13)), (0.42 * k, 0.09, 0.085), (0, -360 * q / 13, 0)) for q in range(13)], CK)
        kure('goz', (x, -1.05, z), (0.30 * k, 0.16, 0.30 * k), CK2, C.KOK)
    boru('csap', [(-0.95, -0.3, 1.45), (-0.1, -0.7, 1.35), (0.45, -0.9, 1.5)], (0.10, 0.08, 0.07), malzeme('osp', '#9c5a40'), C.KOK, n=12, seg=8)
    yem_cek('okaliptus', 8, 78)


def kemik():
    """Köpeğin kemiği."""
    K = malzeme('km', '#ecd9b4', 0.45, sss=0.2, kaplama=0.2, r2='#fffaf0', aralik=(-1.4, 1.2))
    b = bos('k', C.KOK, (0, 0, 3.75), (0, -56, 0))
    kaynastir('kemik', [(x / 10, 0, 0, 0.78 + 0.10 * (abs(x) / 22) ** 2) for x in range(-24, 25, 3)] + [(2.75 * q, 0, 0.88 * w, 1.10) for q in (-1, 1) for w in (-1, 1)], K, b, aralik=0.10, yumusat=6, seg=28, hal=18)
    yem_cek('kemik', 10, 78)


def misir():
    """Rakunun mısırı: sarı taneler, iki yana açılmış yeşil koçan yaprağı."""
    r = lambda u: 1.62 * (1 - 0.72 * max(0, (u - 0.45) / 0.55) ** 2.4) * (0.86 + 0.14 * ss(0, 0.25, u))
    b = bos('m', C.KOK, (0, 0, 0.5))
    kure('ic', (0, 0, 3.2), (1.42, 1.42, 3.2), malzeme('ic', '#f0a91d', 0.6), b)
    L = [[], []]
    for j in range(15):
        u = j / 14
        z, q = 0.35 + 5.85 * u, r(u)
        if z < 1.4:
            continue
        for i in range(13):
            a = PI2 * (i + 0.5 * (j % 2) * 0) / 13 + 0.12
            L[(i * 3 + j * 5) % 7 == 0].append(((q * COS(a), q * SIN(a), z), (0.30, q * 0.245, 0.25), (0, 0, math.degrees(a))))
    for l, m in zip(L, (malzeme('mt', '#ffcb2e', 0.28, sss=0.15, kaplama=0.6), malzeme('mt2', '#ffe06e', 0.28, sss=0.15, kaplama=0.6))):
        cok('tane', l, m, eb=b, seg=14, hal=10)
    Y = [malzeme('mk%d' % k, a, 0.55, sss=0.1, r2=b_, aralik=(0, 5)) for k, (a, b_) in enumerate((('#4ea63f', '#93d45c'), ('#5fb548', '#abe070')))]
    for k, (a0, ac, h, g) in enumerate(((-90, 0.55, 2.9, 1.25), (-168, 1.65, 4.6, 1.15), (-12, 1.65, 4.6, 1.15), (-132, 0.95, 3.9, 1.05), (-48, 0.95, 3.9, 1.05))):
        a = math.radians(a0)
        v, F, n, m = [], [], 16, 22
        for j in range(m + 1):
            u = j / m
            R = 1.05 + 0.95 * ss(0, 0.4, u) + ac * max(0, u - 0.35) ** 1.6 * 2.0
            for i in range(n + 1):
                w = -1 + 2 * i / n
                q = g * (0.55 + 0.45 * ss(0, 0.3, u)) * (1 - u ** 3.2) ** 0.8 * w
                e = R - 0.28 * w * w
                v.append((e * COS(a) - q * SIN(a), e * SIN(a) + q * COS(a), -0.35 + h * u - 0.55 * ac * max(0, u - 0.6)))
        for j in range(m):
            for i in range(n):
                p = j * (n + 1) + i
                F.append((p, p + 1, p + n + 2, p + n + 1))
        o = nesne('kocan', v, F, Y[k % 2], b)
        s = o.modifiers.new('k', 'SOLIDIFY')
        s.thickness = 0.12
    torna('sap', [(0.0, -0.95), (0.55, -0.95), (0.62, -0.8), (0.66, -0.3), (1.1, 0.1)], sinir(1, 1, 2), Y[0], na=40, eb=b)
    yem_cek('misir', 12, 73)


def yonca():
    """Kuzunun yoncası: açık çizgili üç yaprak ve pembe yuvarlak çiçek."""
    Y, SP, IZ = malzeme('yy', '#3fa548', 0.55, sss=0.1), malzeme('ysp', '#66b850', 0.6), malzeme('yiz', '#b5e79a', 0.6)
    def tac(x, z, k, e):
        d = bos('t', C.KOK, (x, -0.3, z), (0, e, 0))
        d.scale = (k,) * 3
        for q in (90, 210, 330):
            t = bos('y', d, (0, 0, 0), (0, -q, 0))
            kaynastir('yaprak', [(1.05, 0, 0.42, 0.78, 0.18, 0.74), (1.05, 0, -0.42, 0.78, 0.18, 0.74), (0.62, 0, 0, 0.60, 0.17, 0.52), (0.25, 0, 0, 0.36, 0.15, 0.24)], Y, t, aralik=0.045, yumusat=10, seg=36, hal=24)
            boru('iz', [(0.62, -0.15, 0.80), (0.98, -0.20, 0.40), (1.02, -0.17, 0.0), (0.98, -0.20, -0.40), (0.62, -0.15, -0.80)], (0.02, 0.10, 0.12, 0.10, 0.02), IZ, t, n=30, seg=8, yassi=0.5)
    boru('sap', [(0.2, 0, 0.0), (0.0, 0, 2.2), (-0.55, 0, 4.6)], (0.24, 0.20, 0.16), SP, C.KOK, n=24, seg=12)
    boru('sap', [(0.3, 0, 0.0), (0.9, 0, 1.4), (1.7, 0, 2.4)], (0.20, 0.17, 0.14), SP, C.KOK, n=24, seg=12)
    boru('sap', [(0.1, 0, 0.1), (-0.9, 0, 1.0), (-1.95, 0, 1.75)], (0.18, 0.15, 0.12), SP, C.KOK, n=24, seg=12)
    tac(-0.55, 4.85, 1.22, 6)
    tac(1.85, 1.85, 0.72, -10)
    CC = [malzeme('yc%d' % k, r, 0.6, sss=0.1) for k, r in enumerate(('#e06aa8', '#f59ac6', '#ffc9e0'))]
    L, rnd = [[], [], []], random.Random(2)
    for k in range(80):
        u = 1 - 1.75 * k / 79
        a, s = 2.399963 * k, math.sqrt(max(0, 1 - u * u))
        n = Vector((s * COS(a), s * SIN(a), u))
        e = n.to_track_quat('Z', 'Y').to_euler()
        L[min(2, int(1.25 * (1 - u)))].append((Vector((-2.05, -0.4, 2.35)) + n * 0.78, (0.15, 0.15, 0.42), tuple(math.degrees(t) for t in e)))
    for l, m in zip(L[::-1], CC):
        cok('cicek', l, m)
    yem_cek('yonca', 6, 79)


def tirtil():
    """Baykuşun sevimli tırtılı: başını kaldırmış."""
    P = [(-2.35, 0.95, 0.80), (-1.25, 0.95, 0.88), (-0.10, 1.05, 0.94), (0.85, 1.55, 0.96), (1.20, 2.65, 0.96), (0.95, 3.75, 0.94)]
    R = [malzeme('t%d' % k, a, 0.42, sss=0.15, kaplama=0.3, r2=b, aralik=(-0.9, 0.9)) for k, (a, b) in enumerate((('#5cb531', '#b2ea5c'), ('#f0a81e', '#ffe15a')))]
    AY = malzeme('ta', '#f27a3a', 0.5)
    for k, (x, z, r) in enumerate(P):
        kure('bogum', (x, 0.02 * k, z), (r, r * 0.96, r), R[k % 2], C.KOK)
        if k < 4:
            cok('ayak', [((x + 0.05, -0.62, max(0.16, z - r * 0.92)), (0.22, 0.24, 0.20), (0, 0, 0))], AY)
        else:
            kure('el', (x - 0.80, -0.62, z), (0.24, 0.22, 0.20), AY, C.KOK)
    b = bos('bas', C.KOK, (0.35, -0.25, 5.25), (0, -4, 0))
    kure('kafa', (0, 0, 0), (1.52, 1.40, 1.42), R[0], b, seg=56, hal=36)
    G, S_, I_ = malzeme('gb', '#ffffff', 0.25, kaplama=0.6), malzeme('gs', '#1e2440', 0.15, kaplama=1.0), malzeme('gi', '#ffffff', 0.2, isima=0.8)
    for q in (-1, 1):
        kure('goz', (0.56 * q - 0.10, -1.16, 0.18), (0.40, 0.22, 0.46), G, b)
        kure('bebek', (0.56 * q - 0.14, -1.33, 0.14), (0.25, 0.13, 0.30), S_, b)
        kure('isik', (0.56 * q - 0.05, -1.45, 0.27), (0.085, 0.05, 0.095), I_, b)
        kure('yanak', (0.96 * q - 0.05, -1.02, -0.38), (0.24, 0.10, 0.17), malzeme('ty', '#ff9a8a', 0.7), b, rot=(0, 0, 38 * q))
        boru('anten', [(0.45 * q, -0.1, 1.25), (0.62 * q, -0.1, 1.75), (0.98 * q, -0.1, 2.10)], (0.10, 0.085, 0.07), malzeme('tan', '#4c9a2c', 0.5), b, n=14, seg=10)
        kure('top', (1.02 * q, -0.1, 2.15), 0.25, AY, b)
    boru('agiz', [(-0.42, -1.33, -0.36), (-0.08, -1.40, -0.60), (0.26, -1.33, -0.36)], (0.05, 0.085, 0.05), S_, b, n=16, seg=8)
    yem_cek('tirtil', 8, 80)


ISLER = [yaprak_kare(i) for i in range(3)] + [kum_kare(i) for i in range(3)] + [buz_kare(i) for i in range(3)]
ISLER += [(f.__name__, f) for f in (dis_bahce, dis_oyuncak, dis_kar, zemin_bahce, zemin_oyuncak, zemin_kar,
                                    golet_kaya, golet_saz, golet_kutuk, deniz_mercan, deniz_fener, deniz_samandira, buz_cam, buz_kup, buz_kristal,
                                    findik, findik_toplandi, havuc, balik, sut, marul, bambu, okaliptus, kemik, misir, yonca, tirtil)]

if __name__ == '__main__':
    calistir(ISLER)
