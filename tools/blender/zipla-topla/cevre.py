"""Zıpla Topla'nın çevresi: üç dünya (cayir, magara, gokyuzu) + ortak parçalar (palamut, yıldız).

blender -b --factory-startup --python-exit-code 1 -P cevre.py -- --cikis <klasor> --tema cayir|magara|gokyuzu|ortak [--parca zemin,plat_120,...] [--kat 3]

Her parça ayrı PNG'ye çekilir; ölçüsü ve çapası (dünyadaki sıfır noktasının karedeki yeri) olcu_<tema>.json'a yazılır.
Yürünen yüzey hep z = 0'dır. Döşenen parçalar (zemin, arka plan) kendi boyunda kendini tekrarlar: kopyaları kenarların
dışına da konur, ışık yalnız güneş olduğu için dikiş görünmez.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *  # noqa: E402,F403

PLATFORM = {'cayir': ((100, 120, 140, 160), 16), 'magara': ((80, 100, 120, 140, 160, 180), 16), 'gokyuzu': ((100, 120, 140, 160), 14)}
HAREKETLI = {'cayir': ((80, 90), 14), 'magara': ((80, 90), 14), 'gokyuzu': ((80,), 12)}
OLCU = {}
KOK = None


# ---------------------------------------------------------------- yardımcılar
def yeni():
    global KOK
    if KOK:
        sil(KOK)
    KOK = bos('parca')
    return KOK


def cekim(ad, gen, yuk, ax, ay, kat=None):
    """(ax, ay): dünyanın sıfır noktasının karedeki yeri (oyun pikseli, sol üstten)."""
    kat = kat or float(arguman('kat', KAT))
    kamera(gen, yuk, (gen / 2 - ax) / BIRIM, (ay - yuk / 2) / BIRIM / math.cos(math.radians(EGIM)), kat)
    OLCU[ad] = dict(w=gen, h=yuk, ax=ax, ay=ay)
    bpy.context.view_layer.update()
    cek(os.path.join(arguman('cikis'), arguman('tema'), ad + '.png'))


def kutu(ad, yer, boy, mal, eb=None, pah=0.15, rot=(0, 0, 0), parca=4):
    x, y, z = (b / 2 for b in boy)
    v = [(sx * x, sy * y, sz * z) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    o = nesne(ad, v, f, mal, eb or KOK)
    m = o.modifiers.new('pah', 'BEVEL')
    m.width, m.segments, m.limit_method, m.harden_normals = min(pah, min(x, y, z) * 0.98), parca, 'NONE', True
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def levha(ad, cevre, kalinlik, mal, eb=None, y=0.0, pah=0.1, yer=(0, 0)):
    """(x, z) çokgenini y boyunca kalınlaştırır, kenarlarını yuvarlatır."""
    # Uzun kenarlar bölünür: tek parça kenarda yumuşak gölge bir uçtan öbürüne kayar, döşemede dikiş görünür
    bol = []
    for (xa, za), (xb, zb) in zip(cevre, list(cevre[1:]) + [cevre[0]]):
        k = max(1, math.ceil(math.hypot(xb - xa, zb - za) / 0.8))
        bol += [(xa + (xb - xa) * i / k, za + (zb - za) * i / k) for i in range(k)]
    cevre = bol
    c = bpy.data.curves.new(ad, 'CURVE')
    c.dimensions, c.fill_mode = '2D', 'BOTH'
    c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = max(0.001, kalinlik / 2 - pah), pah, 3, -pah
    s = c.splines.new('POLY')
    s.points.add(len(cevre) - 1)
    for p, (x, z) in zip(s.points, cevre):
        p.co = (x, z, 0, 1)
    s.use_cyclic_u, s.use_smooth = True, True
    c.materials.append(mal)
    o = bpy.data.objects.new(ad, c)
    bpy.context.scene.collection.objects.link(o)
    o.parent = eb or KOK
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (yer[0], y, yer[1])
    return o


def kaynastir(ad, kureler, mal, eb=None, aralik=0.12, yumusat=6, kes=None, seg=20, hal=12):
    """[(x, y, z, r) ya da (x, y, z, rx, ry, rz)] kürelerini tek yumuşak kütlede birleştirir (bulut, çalı, tepe)."""
    v0, f0 = _k(seg, hal)
    v, f = [], []
    for k in kureler:
        rx, ry, rz = (k[3],) * 3 if len(k) == 4 else k[3:]
        n = len(v)
        v += [(k[0] + p[0] * rx, k[1] + p[1] * ry, (k[2] + p[2] * rz) if kes is None else min(kes, k[2] + p[2] * rz)) for p in v0]
        f += [tuple(i + n for i in q) for q in f0]
    o = nesne(ad, v, f, mal, eb or KOK)
    m = o.modifiers.new('remesh', 'REMESH')
    m.mode, m.voxel_size, m.use_smooth_shade = 'VOXEL', aralik, True
    m = o.modifiers.new('yumusat', 'SMOOTH')
    m.factor, m.iterations = 0.5, yumusat
    return o


def _k(seg, hal):
    import ortak
    return ortak._kure(seg, hal)


def kristal(yer, r, boy, mal, eb=None, rot=(0, 0, 0), kenar=6):
    """Altıgen kristal: düz yüzeyli gövde + sivri uç."""
    v, f = [], []
    for z, k in ((0, 0.82), (boy * 0.62, 1.0)):
        v += [(r * k * math.cos(2 * math.pi * i / kenar + 0.3), r * k * math.sin(2 * math.pi * i / kenar + 0.3), z) for i in range(kenar)]
    v.append((r * 0.12, 0, boy))
    for i in range(kenar):
        j = (i + 1) % kenar
        f += [(i, j, kenar + j, kenar + i), (kenar + i, kenar + j, 2 * kenar)]
    f.append(tuple(range(kenar))[::-1])
    o = nesne('kristal', v, f, mal, eb or KOK, duz=True)
    m = o.modifiers.new('pah', 'BEVEL')
    m.width, m.segments = r * 0.08, 2
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def cicek(x, y, z, renk_, olcek=1.0, boy=0.55):
    b = bos('cicek', KOK, (x, y, z))
    b.scale = (olcek,) * 3
    boru('sap', [(0, 0, -0.1), (0.05, 0, boy * 0.5), (0, 0, boy)], (0.04, 0.035, 0.03), malzeme('sap', '#3f9a3c', 0.6), b, n=8, seg=8)
    yp = malzeme('yaprak_' + renk_, renk_, 0.5, sss=0.2)
    for i in range(5):
        a = 2 * math.pi * i / 5 + 0.3
        kure('tac', (0.13 * math.cos(a), -0.05, boy + 0.13 * math.sin(a)), (0.115, 0.06, 0.115), yp, b, seg=16, hal=10)
    kure('orta', (0, -0.10, boy), (0.08, 0.06, 0.08), malzeme('orta', '#ffd23c', 0.4), b, seg=14, hal=8)


def ot(x, y, z, mal, boy=0.45, n=4, rnd=random):
    for i in range(n):
        t = (i - (n - 1) / 2) / max(1, n - 1)
        b = boy * rnd.uniform(0.7, 1.05)
        boru('ot', [(x + t * 0.22, y, z - 0.1), (x + t * 0.34, y, z + b * 0.55), (x + t * 0.75, y - 0.02, z + b)], (0.055, 0.05, 0.008), mal, KOK, n=8, seg=6)


def dalgali(x0, x1, ust, alt, adim, derin, rnd, uc=0.25, periyot=None):
    """Üstü düz, altı yuvarlak damlalı örtü (çim, yosun) çevresi."""
    n = max(2, round((x1 - x0) / adim))
    g = (x1 - x0) / n
    boylar = [derin * rnd.uniform(0.35, 1.0) for _ in range(n)]
    P = []
    if uc:
        for i in range(7):
            a = math.pi / 2 * i / 6
            P.append((x1 - uc + uc * math.sin(a), ust - uc + uc * math.cos(a)))
    else:
        P.append((x1, ust))
    for k in range(n - 1, -1, -1):
        bas = x0 + k * g
        for i in range(1, 12):
            u = i / 12
            P.append((bas + g * (1 - u), alt - boylar[k] * math.sin(math.pi * u) ** 0.7))
    if uc:
        for i in range(7):
            a = math.pi / 2 * i / 6
            P.append((x0 + uc - uc * math.cos(a), ust - uc + uc * math.sin(a)))
    else:
        P.append((x0, ust))
    return P


def yuvarlak(x0, x1, z0, z1, r, n=6):
    P = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            P.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return P


def tekrar(T, x, pay=6.0):
    """Döşemenin kenarına yakın nesnenin öbür kenara düşen kopyalarının x'leri."""
    return [x + k * T for k in (-1, 0, 1) if -T / 2 - pay <= x + k * T <= T / 2 + pay]


# ---------------------------------------------------------------- renkler
def M():
    t = arguman('tema')
    if t == 'cayir':
        return dict(ortu=malzeme('ortu', '#57bd3a', 0.7, r2='#8fe04f', aralik=(-0.6, 0.05), sss=0.05), govde=malzeme('govde', '#7a4a2b', 0.85, gurultu=0.10, gurultu_olcek=1.4, r2='#b57a47', aralik=(-4.2, -0.3)),
                    tas=malzeme('tas', '#d9b48a', 0.8), ot=malzeme('ot', '#6fce45', 0.6))
    if t == 'magara':
        return dict(ortu=malzeme('ortu', '#1fa79a', 0.55, r2='#5ff0cf', aralik=(-0.55, 0.05), isima=0.10), govde=malzeme('govde', '#5a4a86', 0.8, gurultu=0.12, gurultu_olcek=1.2, r2='#9a86cf', aralik=(-4.5, -0.2)),
                    tas=malzeme('tas', '#a99be0', 0.75), ot=malzeme('ot', '#54e8c8', 0.5, isima=0.25))
    return dict(ortu=malzeme('ortu', '#f7912f', 0.45, r2='#ffc650', aralik=(-0.6, 0.05), sss=0.05), govde=malzeme('govde', '#e9ddff', 0.75, r2='#ffffff', aralik=(-2.5, -0.4), sss=0.15),
                tas=malzeme('tas', '#fff6e8', 0.6), ot=malzeme('ot', '#ff9fb8', 0.6))


CICEKLER = {'cayir': ('#ff7fa8', '#ffffff', '#ffb03a', '#b98bff'), 'gokyuzu': ('#ff8fb0', '#ffffff', '#ffd45c')}
CAM = ('#58e6ff', '#8f9bff', '#62f0c0')


def susle(tema, x, rnd, m, y=0.55, yogun=1.0):
    """Zeminin/platformun üstüne tek süs: çiçek, ot, kristal."""
    q = rnd.random()
    if tema == 'cayir':
        if q < 0.45:
            cicek(x, y, 0, rnd.choice(CICEKLER['cayir']), rnd.uniform(0.9, 1.2), rnd.uniform(0.45, 0.7))
        else:
            ot(x, y, 0, m['ot'], rnd.uniform(0.4, 0.65), rnd.choice((3, 4, 5)), rnd)
    elif tema == 'magara':
        if q < 0.5:
            r = rnd.choice(CAM)
            cm = malzeme('cam' + r, r, 0.15, isima=0.55, kaplama=0.5)
            for i in range(rnd.choice((2, 3))):
                kristal((x + (i - 1) * 0.22, y + 0.1 * i, -0.05), rnd.uniform(0.10, 0.16), rnd.uniform(0.4, 0.85), cm, rot=(0, (i - 1) * 24 + rnd.uniform(-8, 8), 20 * i))
        else:
            ot(x, y, 0, m['ot'], rnd.uniform(0.3, 0.5), 3, rnd)
    else:
        if q < 0.6:
            cicek(x, y, 0, rnd.choice(CICEKLER['gokyuzu']), rnd.uniform(0.9, 1.1), rnd.uniform(0.4, 0.55))
        else:
            ot(x, y, 0, m['ot'], rnd.uniform(0.3, 0.45), 3, rnd)


# ---------------------------------------------------------------- platformlar
def platform(tema, w, h):
    yeni()
    rnd = random.Random(w * 7 + h)
    m = M()
    W, H = w / 10, h / 10
    x0, x1 = -W / 2, W / 2
    if tema == 'gokyuzu':
        K = []
        n = round(W / 1.05)
        for i in range(n):
            u = (i + 0.5) / n
            r = 0.62 + 0.30 * math.sin(math.pi * u) + rnd.uniform(-0.08, 0.10)
            K.append((x0 + 0.35 + (W - 0.7) * u, rnd.uniform(-0.25, 0.1), -0.62 - 0.35 * math.sin(math.pi * u) - rnd.uniform(0, 0.12), r))
        kaynastir('bulut', K, m['govde'], aralik=0.07, yumusat=5, kes=-0.30)
        levha('ust', yuvarlak(x0, x1, -0.52, 0, 0.24), 2.5, m['ortu'], pah=0.14)
    else:
        if tema == 'cayir':
            P = [(x1 - 0.25, -0.3)]
            n = round(W * 1.6)
            for i in range(n + 1):
                u = i / n
                P.append((x1 - 0.30 - (W - 0.6) * u, -H + 0.10 - 0.30 * math.sin(math.pi * u) - 0.10 * math.sin(u * W * 2.1 + w)))
            P.append((x0 + 0.25, -0.3))
            levha('toprak', P, 2.1, m['govde'], pah=0.22)
            for i in range(round(W * 0.55)):
                x = rnd.uniform(x0 + 0.8, x1 - 0.8)
                kure('tas', (x, -1.02, rnd.uniform(-1.35, -0.95)), (rnd.uniform(0.14, 0.26), 0.10, rnd.uniform(0.10, 0.17)), m['tas'], KOK, seg=20, hal=12)
        else:
            x = x0 + 0.08
            while x < x1 - 0.2:
                g = min(rnd.uniform(1.5, 2.4), x1 - 0.08 - x)
                if x1 - 0.08 - (x + g) < 0.9:
                    g = x1 - 0.08 - x
                b = H - 0.15 + rnd.uniform(-0.05, 0.30)
                kutu('kaya', (x + g / 2, 0, -0.18 - b / 2), (g - 0.05, 2.1 + rnd.uniform(-0.1, 0.1), b), m['govde'], pah=0.24)
                x += g
            r = CAM[(w // 20) % 3]
            cm = malzeme('cam' + r, r, 0.15, isima=0.55, kaplama=0.5)
            for i, dx in enumerate((x0 + 0.9, x1 - 1.1)):
                kristal((dx, -0.55, -H + 0.15), 0.17, 0.75, cm, rot=(180, 14 - 28 * i, 0))
                kristal((dx + 0.30, -0.50, -H + 0.15), 0.12, 0.5, cm, rot=(180, -10, 0))
        levha('ortu', dalgali(x0, x1, 0, -0.34, 0.62, 0.42, rnd), 2.5, m['ortu'], pah=0.13)
    for i in range(round(W / 4)):
        susle(tema, x0 + 0.9 + (W - 1.8) * (i + rnd.uniform(0.2, 0.8)) / round(W / 4), rnd, m)
    cekim(f'plat_{w}', w + 12, 40, w / 2 + 6, 14)


def hareketli(tema, w, h):
    """Kanatlı salınan tahta: sabit platformdan ilk bakışta ayrılır."""
    yeni()
    W, H = w / 10, h / 10
    tahta = {'cayir': ('#e0a15a', '#b9763a'), 'magara': ('#8c6f5e', '#5d4a50'), 'gokyuzu': ('#ff8f7a', '#fff3e2')}[tema]
    a, b = malzeme('tahta1', tahta[0], 0.6, gurultu=0.08, gurultu_olcek=2.5), malzeme('tahta2', tahta[1], 0.6)
    bag = malzeme('bag', {'cayir': '#ffe08a', 'magara': '#ffc24a', 'gokyuzu': '#ffcf4d'}[tema], 0.35, metal=0.0, kaplama=0.4, isima=0.35 if tema == 'magara' else 0.0)
    n = 5
    for i in range(n):
        g = W / n
        kutu('tahta', (-W / 2 + g * (i + 0.5), 0, -0.42), (g - 0.04, 2.3, 0.84), a if i % 2 == 0 or tema != 'gokyuzu' else b, pah=0.13)
    for x in (-W * 0.3, W * 0.3):
        kutu('kusak', (x, 0, -0.43), (0.42, 2.42, 0.98), bag, pah=0.10)
    kutu('alt', (0, 0, -0.95), (W * 0.62, 1.2, 0.34), b, pah=0.14)
    kanat = malzeme('kanat', {'cayir': '#7fd957', 'magara': '#6de9ff', 'gokyuzu': '#ffffff'}[tema], 0.5, sss=0.15, isima=0.45 if tema == 'magara' else 0.0)
    for yan in (-1, 1):
        for i, (uz, aci) in enumerate(((1.35, 20), (1.12, -8), (0.85, -36))):
            r = math.radians(aci)
            kure('tuy', (yan * (W / 2 - 0.10 + 0.5 * uz * math.cos(r)), -0.35 - 0.12 * i, -0.45 + 0.5 * uz * math.sin(r)), (uz / 2 + 0.12, 0.12, 0.21), kanat, KOK, rot=(0, -aci * yan, 0),
                 sekil=lambda x, y, z: (x, y, z * (1 - 0.25 * x * x)), seg=28, hal=16)
    cekim(f'hareketli_{w}', w + 36, 34, w / 2 + 18, 14)


# ---------------------------------------------------------------- zemin
def zemin(tema):
    """zemin: 320 px'lik kendini tekrarlayan parça; zemin_sol / zemin_sag: çukur kenarları."""
    T = 32.0
    m = M()
    for ad, x0, x1, uc0, uc1 in (('zemin', -T / 2 - 8, T / 2 + 8, 0, 0), ('zemin_sol', 0, 12, 0.35, 0), ('zemin_sag', -12, 0, 0, 0.35)):
        yeni()
        rnd = random.Random(41)
        derin = [rnd.uniform(0.35, 1.0) for _ in range(40)]        # damlalar T'de bir tekrar eder
        g = T / 40

        def ortu_cevre(a, b, ust, alt, d):
            P = [(b, ust)] if not uc1 else [(b - uc1 + uc1 * math.sin(math.pi / 2 * i / 6), ust - uc1 + uc1 * math.cos(math.pi / 2 * i / 6)) for i in range(7)]
            k1, k0 = round(b / g), round(a / g)
            for k in range(k1 - 1, k0 - 1, -1):
                for i in range(1, 12):
                    u = i / 12
                    P.append((k * g + g * (1 - u), alt - d * derin[k % 40] * math.sin(math.pi * u) ** 0.7))
            P += [(a, ust)] if not uc0 else [(a + uc0 - uc0 * math.cos(math.pi / 2 * i / 6), ust - uc0 + uc0 * math.sin(math.pi / 2 * i / 6)) for i in range(7)]
            return P
        a, b = round(x0 / g) * g, round(x1 / g) * g
        if tema == 'gokyuzu':
            levha('ust', yuvarlak(a, b, -0.75, 0, 0.30), 3.4, m['ortu'], pah=0.18)
            K = []
            for k in range(-24, 24):
                x = k * T / 20 + 0.6
                rk = random.Random(k % 20)
                if a + 0.9 < x < b - 1.25:
                    K.append((x, rk.uniform(-0.5, 0.0), -1.55 + rk.uniform(-0.15, 0.1), rk.uniform(1.05, 1.35)))
                if a + 0.9 < x + 0.4 < b - 1.35:
                    K.append((x + 0.4, -0.4, -3.4, 1.5))
            kaynastir('bulut', K, m['govde'], aralik=0.10, yumusat=5, kes=-0.45)
        else:
            levha('govde', yuvarlak(a + (0.25 if uc0 else 0), b - (0.25 if uc1 else 0), -7, -0.2, 0.5), 3.0, m['govde'], pah=0.25)
            for k in range(26):
                x, z = rnd.uniform(-T / 2, T / 2), rnd.uniform(-3.8, -1.35)
                b1, b2 = rnd.uniform(0.22, 0.62), rnd.uniform(0.16, 0.36)
                for xx in (x - T, x, x + T):
                    if a + 1.0 < xx < b - 1.0:
                        if tema == 'cayir':
                            kure('tas', (xx, -1.48, z), (b1, 0.14, b2), m['tas'] if k % 3 else m['govde'], KOK, seg=24, hal=14)
                        else:
                            kutu('tas', (xx, -1.40 - 0.009 * k, z), (b1 * 3.0, 0.42, b2 * 2.6), m['tas'] if k % 4 == 0 else m['govde'], pah=0.12)
            levha('ortu', ortu_cevre(a, b, 0, -0.55, 0.62), 3.4, m['ortu'], pah=0.16)
        for k in range(9):
            x = -T / 2 + T * (k + rnd.uniform(0.15, 0.85)) / 9
            durum = rnd.getstate()
            for xx in (x - T, x, x + T):
                if a + 0.5 < xx < b - 0.5:
                    rnd.setstate(durum)
                    susle(tema, xx, rnd, m, y=0.9)
            rnd.setstate(durum)
            rnd.random(), rnd.random()
        if ad == 'zemin':
            cekim(ad, 320, 58, 160, 16)
        elif ad == 'zemin_sol':
            cekim(ad, 48, 58, 6, 16)
        else:
            cekim(ad, 48, 58, 42, 16)


# ---------------------------------------------------------------- engel, canlı, ağaç ev
def engel(tema):
    yeni()
    rnd = random.Random(5)
    if tema == 'cayir':                                              # dikenli çalı
        dal, yp = malzeme('dal', '#2f6f3a', 0.6, r2='#4b9a45', aralik=(-0.8, 0.8)), malzeme('diken', '#ff5a4d', 0.35, kaplama=0.4)
        kaynastir('cali', [(-1.35, 0, 0.55, 0.60), (-0.55, 0.1, 0.80, 0.80), (0.35, 0, 0.76, 0.76), (1.25, 0, 0.52, 0.60), (0, -0.2, 0.52, 0.60)], dal, aralik=0.07, yumusat=4)
        for i in range(22):
            x = -1.75 + 3.5 * (i + 0.5) / 22 + rnd.uniform(-0.1, 0.1)
            t = rnd.uniform(-22, 22) + x * 24
            r = math.radians(t)
            ust = 1.38 - 0.24 * x * x if abs(x) < 1.9 else 0.4
            z = (0.94 if i % 2 else rnd.uniform(0.35, 0.7)) * ust
            y = -0.72 * math.sqrt(max(0.0, 1 - (z / max(ust, 0.2)) ** 2)) - 0.05
            boru('diken', [(x, y, z), (x + 0.22 * math.sin(r), y - 0.12, z + 0.22 * math.cos(r)), (x + 0.50 * math.sin(r), y - 0.20, z + 0.58 * math.cos(r))], (0.15, 0.10, 0.008), yp, KOK, n=8, seg=10)
    else:                                                            # sivri kristaller
        cm, cm2 = malzeme('sivri', '#ff4f7b', 0.18, isima=0.55, kaplama=0.6), malzeme('sivri2', '#ff8a5c', 0.18, isima=0.55, kaplama=0.6)
        kaynastir('taban', [(-1.4, 0, 0.0, 0.62, 0.5, 0.36), (-0.3, 0, 0.05, 0.9, 0.6, 0.42), (0.8, 0, 0.02, 0.8, 0.6, 0.40), (1.6, 0, 0.0, 0.5, 0.45, 0.32)], malzeme('govde', '#5a4a86', 0.8, gurultu=0.12, gurultu_olcek=1.2, r2='#9a86cf', aralik=(-4.5, -0.2)), aralik=0.06, yumusat=3)
        for i, (x, y, r, b, t) in enumerate(((-1.6, 0, 0.27, 1.15, -20), (-0.95, -0.1, 0.33, 1.75, -9), (-0.2, 0.1, 0.38, 2.1, 3), (0.55, -0.1, 0.34, 1.7, 8), (1.2, 0.05, 0.31, 1.45, 15), (1.7, -0.1, 0.22, 0.95, 26), (-0.5, -0.5, 0.2, 0.85, -14), (0.9, -0.5, 0.2, 0.8, 10))):
            kristal((x, y, -0.05), r, b, cm if i % 3 else cm2, rot=(0, t, 25 * i))
    cekim('engel', 52, 34, 26, 29)


CANLI = {'cayir': ('#c35be0', '#ef8ff0'), 'magara': ('#a8d62e', '#e8ff7a'), 'gokyuzu': ('#12a58f', '#74efcf')}


def canli(tema):
    """Pıtpıt: zıplaya zıplaya gezen jöle top. Üstüne basılınca yassılıp uyuklar (incinmez)."""
    r1, r2 = CANLI[tema]
    J = malzeme('jole', r1, 0.22, sss=0.35, kaplama=0.7, r2=r2, aralik=(-0.9, 1.0), isima=0.10 if tema == 'magara' else 0.0)
    AY = malzeme('jayak', r1, 0.35)
    GOZ, BEYAZ, AG = malzeme('goz', '#2a1a3a', 0.12, kaplama=0.8), malzeme('beyaz', '#ffffff', 0.3, isima=0.5), malzeme('agiz', '#7a2348', 0.5)
    for i in range(7):
        yeni()
        uyku = i == 6
        a = 2 * math.pi * i / 6
        h = 0.0 if uyku else 0.42 * max(0.0, math.sin(a))
        e = 0.42 if uyku else 1.0 + 0.16 * math.sin(a - 0.5)
        yay = 1.38 if uyku else 1 / math.sqrt(e)
        kok = bos('canli', KOK, (0, 0, h), (0, 0, -52 if uyku else -47))
        kok.scale = (yay, yay, e)
        kure('govde', (0, 0, 1.12), (1.28, 1.24, 1.12), J, kok, sekil=lambda x, y, z: (x * (1 - 0.13 * z), y * (1 - 0.13 * z), z if z > -0.72 else -0.72 - (abs(z) - 0.72) * 0.35), seg=64, hal=40)
        def yz(y, z, d=0.0):
            zz = z - 1.12
            k = 1 - 0.13 * zz / 1.12
            return (1.28 * k + d) * math.sqrt(max(0.0, 1 - (y / (1.24 * k)) ** 2 - (zz / 1.12) ** 2))
        for y in (-1, 1):
            if uyku:
                N = [(yz(0.40 * y + 0.22 * u, 1.62 - 0.22 * (1 - u * u), 0.03), 0.40 * y + 0.22 * u, 1.62 - 0.22 * (1 - u * u)) for u in (-1, -0.5, 0, 0.5, 1)]
                boru('kapali', N, (0.05, 0.07, 0.075, 0.07, 0.05), GOZ, kok, n=16, seg=10)
            else:
                kure('gozak', (yz(0.42 * y, 1.28) - 0.05, 0.42 * y, 1.28), (0.14, 0.31, 0.36), BEYAZ, kok, rot=(0, -8, 22 * y))
                kure('bebek', (yz(0.38 * y, 1.24, 0.07) - 0.03, 0.38 * y, 1.24), (0.10, 0.17, 0.21), GOZ, kok, rot=(0, -8, 20 * y))
                kure('isilti', (yz(0.38 * y - 0.05, 1.33, 0.17) - 0.02, 0.38 * y - 0.05, 1.33), (0.03, 0.06, 0.065), BEYAZ, kok)
                kure('kapak', (yz(0.42 * y, 1.50) - 0.10, 0.42 * y, 1.50), (0.24, 0.36, 0.20), J, kok, rot=(13 * y, -8, 22 * y))
            if not uyku:
                f = 0.16 * math.sin(a + (0 if y < 0 else math.pi)) * (h == 0)
                kure('ayak', (0.12 + f, 0.60 * y, 0.14 / e), (0.40, 0.28, 0.17 / e), AY, kok)
        az = 1.12 if uyku else 0.78
        N = [(yz(0.20 * u, az + 0.07 * u * u, 0.02), 0.20 * u, az + 0.07 * u * u) for u in (-1, -0.5, 0, 0.5, 1)]
        boru('agiz', N, (0.035, 0.05, 0.055, 0.05, 0.035), AG, kok, n=14, seg=8)
        sal = 0 if uyku else 0.22 * math.sin(a - 1.4)
        if tema == 'cayir':
            Y = malzeme('filiz', '#64c83c', 0.5, r2='#a6ee62', eksen='x', aralik=(-0.5, 0.5))
            boru('sap', [(0, 0, 2.15), (sal * 0.4, 0, 2.42), (sal, 0, 2.62)], (0.075, 0.06, 0.05), Y, kok, n=10, seg=10)
            for y in (-1, 1):
                kure('yaprak', (sal + 0.05, 0.30 * y, 2.70), (0.20, 0.36, 0.07), Y, kok, rot=(26 * y, 0, 12 * y), sekil=lambda x, yy, z: (x * (1 - 0.35 * yy * yy), yy, z))
        elif tema == 'magara':
            cm = malzeme('cam#58e6ff', '#58e6ff', 0.15, isima=0.55, kaplama=0.5)
            for dy, t, b in ((0, sal * 40, 0.75), (-0.24, 26, 0.5), (0.24, -26, 0.5)):
                kristal((0, dy, 2.05), 0.15, b, cm, kok, rot=(t, 0, 0))
        else:
            B = malzeme('govde', '#e9ddff', 0.75, r2='#ffffff', aralik=(-2.5, -0.4), sss=0.15)
            kaynastir('tutam', [(sal * 0.5, -0.24, 2.28, 0.26), (sal, 0.02, 2.46, 0.32), (sal * 0.5, 0.28, 2.30, 0.24)], B, kok, aralik=0.05, yumusat=3)
        cekim('canli_uyku' if uyku else f'canli_{i}', 44, 42, 22, 37)


def agac_ev(tema):
    """Bölümün çıkışı: sincapların ağaç evi. Kapı, çarpışma kutusunun (36 × 52) ortasında."""
    yeni()
    rnd = random.Random(9)
    renkler = {'cayir': ('#8a5530', '#b9793f', '#4fae3c', '#97e056', '#ff6f59'), 'magara': ('#4d4478', '#7d6db5', '#1c9f98', '#63f2d6', '#ffb83d'), 'gokyuzu': ('#a86a52', '#e0a27e', '#ff86a6', '#ffd0dc', '#4fb6e8')}[tema]
    GV = malzeme('agac', renkler[0], 0.8, r2=renkler[1], aralik=(0, 7.0), gurultu=0.10, gurultu_olcek=0.8)
    YP = malzeme('tac_' + tema, renkler[2], 0.75, r2=renkler[3], aralik=(5.6, 10.2), sss=0.08, isima=0.08 if tema == 'magara' else 0)
    KP, PR, IS = malzeme('kapi', renkler[4], 0.5), malzeme('pirinc', '#ffd257', 0.25, kaplama=0.6), malzeme('isik', '#ffe9a0', 0.4, isima=1.0)
    CER = malzeme('cerceve', '#f3d3a2' if tema != 'magara' else '#cfc3f5', 0.6)
    # gövde: köke doğru açılan, hafif kıvrık
    v, f, n = [], [], 48
    hal = 26
    for k in range(hal):
        u = k / (hal - 1)
        r = 2.35 - 0.55 * u + 1.05 * max(0, 1 - u * 4.2) ** 2 + 0.35 * max(0, u - 0.75) * 4 * 0.4
        for j in range(n):
            a = 2 * math.pi * j / n
            rr = r * (1 + (0.10 * max(0, 1 - u * 3) + 0.018) * math.cos(5 * a + 0.6))
            v.append((rr * math.cos(a) + 0.18 * math.sin(u * 2.4), rr * 0.8 * math.sin(a), u * 7.2 - 0.1))
    for k in range(hal - 1):
        for j in range(n):
            f.append((k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))
    nesne('govde', v, f, GV, KOK)
    # yaprak tacı
    K = [(-2.9, 0.2, 7.0, 1.75), (2.9, 0.2, 7.1, 1.7), (-1.6, -0.6, 7.6, 1.75), (1.6, -0.6, 7.6, 1.8), (0, -0.3, 8.5, 2.1), (-3.3, 0.4, 8.0, 1.35), (3.3, 0.4, 8.1, 1.3), (0, 0.8, 7.2, 2.0), (-1.7, 0, 9.2, 1.3), (1.8, 0, 9.2, 1.25)]
    kaynastir('tac', K, YP, aralik=0.12, yumusat=4)
    for i in range(11):
        x, z = -3.6 + 7.2 * (i + rnd.uniform(0.2, 0.8)) / 11, rnd.uniform(6.6, 9.6)
        ek = {'cayir': '#ff5d5d', 'magara': '#ffd85c', 'gokyuzu': '#ffffff'}[tema]
        on = [ky - math.sqrt(kr * kr - (x - kx) ** 2 - (z - kz) ** 2) for kx, ky, kz, kr in K if kr * kr > (x - kx) ** 2 + (z - kz) ** 2]
        if not on:
            continue
        kure('meyve', (x, min(on) - 0.02, z), 0.23, malzeme('meyve', ek, 0.3, kaplama=0.6, isima=0.6 if tema == 'magara' else 0), KOK, seg=20, hal=12)
    # kapı: yuvarlak kemerli, çerçeveli
    def kemer(g, b, n=16):
        return [(g, 0)] + [(g * math.cos(math.pi * i / n), b - g + g * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(-g, 0)]
    levha('cerceve', kemer(1.62, 5.0), 0.7, CER, y=-1.95, pah=0.14)
    levha('kapi', kemer(1.30, 4.66), 0.5, KP, y=-2.18, pah=0.10)
    for x in (-0.62, 0, 0.62):
        kutu('cizgi', (x, -2.44, 2.0), (0.06, 0.05, 3.6), malzeme('kapi_koyu', '#00000', 0.6) if False else malzeme('cizgi', renkler[0], 0.7), pah=0.02)
    kure('cam', (0, -2.40, 3.55), (0.50, 0.12, 0.50), IS, KOK)
    boru('camkenar', [(0.52 * math.cos(2 * math.pi * i / 16), -2.44, 3.55 + 0.52 * math.sin(2 * math.pi * i / 16)) for i in range(17)], [0.09] * 17, PR, KOK, n=40, seg=10)
    kure('tokmak', (0.88, -2.56, 2.0), 0.17, PR, KOK)
    kutu('esik', (0, -2.65, 0.14), (3.9, 1.0, 0.36), CER, pah=0.12)
    # fenerler
    for x in (-2.15, 2.15):
        kutu('fener', (x, -2.0, 3.5), (0.44, 0.44, 0.62), IS, pah=0.12)
        kutu('fenerust', (x, -2.0, 3.92), (0.60, 0.60, 0.18), PR, pah=0.08)
    # tabela (yazısını oyun yazar)
    kutu('tabela', (0, -2.35, 5.72), (4.3, 0.35, 1.12), malzeme('tabela', '#fff1cf', 0.6), pah=0.16)
    for x in (-1.85, 1.85):
        kure('civi', (x, -2.55, 5.72), 0.09, PR, KOK, seg=12, hal=8)
    cekim('ev', 104, 122, 52, 114)


# ---------------------------------------------------------------- arka plan
def serpistir(n, T, rnd, a=0.15, b=0.85):
    return [-T / 2 + T * (i + rnd.uniform(a, b)) / n for i in range(n)]


def tepeler(T, n, rnd, z, r, basik, mal, y, tohum=0):
    for i, x in enumerate(serpistir(n, T, rnd)):
        rx, rz = r * rnd.uniform(0.8, 1.25), r * basik * rnd.uniform(0.75, 1.2)
        for xx in tekrar(T, x, r * 1.6):
            kure('tepe', (xx, y + 0.2 * i, z), (rx, r * 0.5, rz), mal, KOK, seg=72, hal=40)


def agac(x, y, z, b, gv, yp, rnd, tur=0, kok=1.4):
    boru('agac', [(x, y, z - kok), (x + 0.05 * b, y, z + 0.3 * b), (x, y, z + 1.1 * b)], (0.17 * b, 0.13 * b, 0.10 * b), gv, KOK, n=8, seg=12)
    if tur == 0:
        kaynastir('yaprak', [(x, y, z + 1.75 * b, 0.80 * b), (x - 0.55 * b, y, z + 1.42 * b, 0.55 * b), (x + 0.55 * b, y, z + 1.45 * b, 0.58 * b), (x + 0.1 * b, y - 0.2, z + 2.25 * b, 0.55 * b)], yp, aralik=0.13 * max(0.6, b * 0.6), yumusat=3)
    else:
        for i in range(3):
            kure('cam', (x, y, z + (1.0 + 0.62 * i) * b), ((0.85 - 0.2 * i) * b, (0.85 - 0.2 * i) * b, 0.70 * b), yp, KOK, sekil=lambda a_, b_, c: (a_ * (1 - 0.55 * c), b_ * (1 - 0.55 * c), c), seg=28, hal=16)


def bulut(ad, tohum, w, h, r, r2):
    yeni()
    rnd = random.Random(tohum)
    m = malzeme('bulut', r, 0.9, r2=r2, aralik=(-1.2, 1.0), sss=0.2)
    W = w / 10 - 1.6
    n = 5
    K = []
    for i in range(n):
        u = (i + 0.5) / n
        q = 0.55 + 0.75 * math.sin(math.pi * u) * rnd.uniform(0.8, 1.15)
        K.append((-W / 2 + 0.6 + (W - 1.2) * u, rnd.uniform(-0.2, 0.2), 0.15 + 0.45 * q, q * (h / 40)))
    K.append((0, 0, 0.18, W / 2 - 0.75, 0.8, 0.62))
    kaynastir('bulut', K, m, aralik=0.08, yumusat=6)
    cekim(ad, w, h, w / 2, h * 0.72, 2.2)


def arka(tema):
    m = M()
    if tema == 'cayir':
        T = 96.0
        yeni()
        rnd = random.Random(3)
        t1, t2, t3 = malzeme('uzak1', '#9fd8d4', 0.95), malzeme('uzak2', '#8fd6a6', 0.95), malzeme('uzak3', '#83cf7f', 0.95, r2='#a7e38a', aralik=(2, 8))
        tepeler(T, 6, rnd, -4, 13, 0.92, t1, 40)
        tepeler(T, 7, rnd, -4, 11, 0.70, t2, 25)
        tepeler(T, 6, rnd, -5, 13, 0.66, t3, 8)
        gv, y1, y2 = malzeme('uzakgv', '#a08a72', 0.9), malzeme('uzaky1', '#5fb98a', 0.9), malzeme('uzaky2', '#74c777', 0.9)
        for i, x in enumerate(serpistir(15, T, rnd)):
            d = rnd.getstate()
            for xx in tekrar(T, x, 3):
                rnd.setstate(d)
                agac(xx, 1.5, rnd.uniform(1.2, 2.6), rnd.uniform(1.0, 1.6), gv, y1 if i % 2 else y2, rnd, i % 3 == 0)
        cekim('uzak', 960, 230, 480, 200, 1.6)
        T = 120.0
        yeni()
        rnd = random.Random(12)
        cim = malzeme('yakin_cim', '#5fbf4d', 0.9, r2='#86da5c', aralik=(-1, 3))
        tepeler(T, 9, rnd, -6, 11, 0.70, cim, 12)
        kutu('taban', (0, 14, -6), (T + 40, 4, 9), cim, pah=0.3)
        gv, y1, y2, y3 = malzeme('gv', '#8c5c38', 0.9), malzeme('y1', '#3f9f46', 0.85, r2='#6cc84f', aralik=(0, 8)), malzeme('y2', '#58b13f', 0.85, r2='#93db57', aralik=(0, 8)), malzeme('y3', '#2f9160', 0.85, r2='#58b878', aralik=(-0.6, 0.6), eksen='z')
        for i, x in enumerate(serpistir(8, T, rnd)):
            d = rnd.getstate()
            for xx in tekrar(T, x, 6):
                rnd.setstate(d)
                agac(xx, 6, rnd.uniform(0.2, 1.4), rnd.uniform(2.1, 3.1), gv, y3 if i % 3 == 0 else (y1 if i % 2 else y2), rnd, i % 3 == 0, kok=3.6)
        for i, x in enumerate(serpistir(11, T, rnd)):
            q = [rnd.uniform(0.7, 1.15) for _ in range(3)]
            for xx in tekrar(T, x, 4):
                kaynastir('cali', [(xx - 1.1 * q[0], 3, 0.4, 0.95 * q[0]), (xx, 3, 0.75, 1.25 * q[1]), (xx + 1.2 * q[2], 3, 0.35, 0.9 * q[2])], y1 if i % 2 else y2, aralik=0.14, yumusat=3)
        kiyi = malzeme('kiyi', '#4fae45', 0.9, r2='#74cc55', aralik=(-4, -0.5))      # ağaçların dibi: çukurlardan bakınca gövdeler havada kalmaz
        kutu('kiyi', (0, 2.6, -5.4), (T + 40, 1.6, 8), kiyi, pah=0.3)
        for i, x in enumerate(serpistir(10, T, rnd)):
            r = rnd.uniform(5.5, 8.5)
            for xx in tekrar(T, x, 9):
                kure('kiyi', (xx, 2.2 + 0.03 * i, -4.3), (r, 1.2, rnd.uniform(3.2, 3.6)), kiyi, KOK, seg=60, hal=30)
        cekim('yakin', 1200, 150, 600, 108, 1.8)
        for i, (w, h) in enumerate(((130, 52), (96, 40), (168, 60))):
            bulut(f'bulut_{i}', 20 + i, w, h, '#dcebfb', '#ffffff')
    elif tema == 'magara':
        for ad, T, y, n, rk, rk2, tohum in (('uzak', 96.0, 30, 11, '#352a63', '#4a3b85', 4), ('yakin', 120.0, 8, 9, '#43357a', '#5c4a9c', 8)):
            yeni()
            rnd = random.Random(tohum)
            kaya = malzeme('kaya_' + ad, rk, 0.95, gurultu=0.10, gurultu_olcek=0.5)
            kaya2 = malzeme('kaya2_' + ad, rk2, 0.95, gurultu=0.10, gurultu_olcek=0.5)
            it = lambda yy: yy * math.tan(math.radians(EGIM))
            for zz, mm in ((-6.6, kaya), (38.2, kaya2)):
                kutu('dolgu', (0, y + 4, zz - it(y + 4)), (T + 30, 2, 8), mm, pah=0.4)
            koni = lambda x, yy, z: (x * (1 - 0.72 * z) * 0.9, yy * (1 - 0.72 * z) * 0.9, z)
            for yon in (1, -1):                                       # dikitler ve sarkıtlar
                for i, x in enumerate(serpistir(n + (3 if yon < 0 else 0), T, rnd)):
                    b, r = rnd.uniform(4.5, 9.5) * (1.0 if ad == 'uzak' else 0.72), rnd.uniform(1.6, 3.0)
                    for xx in tekrar(T, x, 5):
                        kure('dikit', (xx, y + (i % 3), (-1.5 if yon > 0 else 33.0) - it(y)), (r, r, b), kaya if i % 2 else kaya2, KOK, rot=(0, 0 if yon > 0 else 180, 0), sekil=koni, seg=28, hal=20)
            if ad == 'uzak':
                sut = malzeme('sutun', '#2e2458', 0.95, gurultu=0.08, gurultu_olcek=0.4)
                for x in serpistir(4, T, rnd):
                    r = rnd.uniform(2.2, 3.4)
                    for xx in tekrar(T, x, 6):
                        kure('sutun', (xx, y + 8, 16 - it(y + 8)), (r, r, 21), sut, KOK, sekil=lambda a_, b_, c: (a_ * (0.62 + 1.1 * c * c) / max(0.25, math.sqrt(1 - min(0.97, c * c))), b_, c), seg=36, hal=40)
            for x in serpistir(n + 4, T, rnd):
                r = rnd.uniform(3.5, 6)
                for xx in tekrar(T, x, 7):
                    kure('taban', (xx, y + 3, -3.5 - it(y)), (r, 2, r * 0.75), kaya, KOK, seg=36, hal=20)
                    kure('tavan', (xx, y + 3, 34.8 - it(y)), (r * 1.1, 2, r * 0.7), kaya2, KOK, seg=36, hal=20)
            for i, x in enumerate(serpistir(7, T, rnd)):               # parlayan kristal öbekleri
                r = CAM[i % 3]
                cm = malzeme('arkacam' + ad + r, r, 0.3, isima=0.35 if ad == 'uzak' else 0.5)
                o = 1.0 if ad == 'uzak' else 1.25
                for xx in tekrar(T, x, 4):
                    for j, (dx, b, t) in enumerate(((0, 2.6, 0), (-0.7, 1.7, -24), (0.75, 1.9, 22), (0.3, 1.2, 38))):
                        kristal((xx + dx * o, y - 3, 0.3 - it(y)), 0.38 * o * (0.7 + b / 6), b * o, cm, rot=(0, t, 15 * j))
            cekim(ad, round(T * 10), 360, round(T * 5), 322, 1.4 if ad == 'uzak' else 1.6)
    else:
        T = 96.0
        yeni()
        rnd = random.Random(6)
        b1, b2, b3 = malzeme('bd1', '#e59ccb', 0.95, r2='#f2bfdc', aralik=(-2, 5)), malzeme('bd2', '#d987c0', 0.95, r2='#ebaed2', aralik=(-3, 3.5)), malzeme('bd3', '#b878c8', 0.95, r2='#dc9bd2', aralik=(-4, 1.5))
        for y, z, r, mm, n in ((34, 1.0, 4.4, b1, 17), (18, -0.6, 3.8, b2, 19), (4, -2.6, 3.4, b3, 21)):
            K = []
            for x in serpistir(n, T, rnd):
                q = r * rnd.choice((0.45, 0.7, 0.95, 1.2)) * rnd.uniform(0.9, 1.1)
                K += [(xx, y, z, q * 1.45, q, q) for xx in tekrar(T, x, 8)]
            kutu('dolgu', (0, y + 0.5, z - 5.0), (T + 30, 2.0, 8.6), mm, pah=0.5)
            kaynastir('deniz', K, mm, aralik=0.26, yumusat=14)
        cim, toprak = malzeme('ada_cim', '#8fcf8a', 0.9), malzeme('ada_toprak', '#c98f86', 0.9)
        gv, yp = malzeme('ada_gv', '#b07a68', 0.9), malzeme('ada_yp', '#f58fb0', 0.9, r2='#ffc0d2', aralik=(10, 16))
        for i, (x, z, r) in enumerate(((-33, 11.5, 3.0), (-6, 12.4, 2.2), (24, 10.5, 3.6))):     # uzak yüzen adalar
            kure('ada', (x, 10, z), (r, r * 0.5, r * 0.22), cim, KOK, seg=48, hal=24)
            kure('adaalt', (x, 10.05, z - 0.15), (r * 0.94, r * 0.46, r * 0.85), toprak, KOK, sekil=lambda a, b, c: (a * (1 + 0.55 * min(0, c)), b * (1 + 0.55 * min(0, c)), min(c, 0.05)), seg=48, hal=30)
            agac(x - r * 0.25, 9, z + 0.3, r * 0.42, gv, yp, rnd, kok=0.4)
            agac(x + r * 0.40, 9, z + 0.25, r * 0.30, gv, yp, rnd, kok=0.4)
        cekim('uzak', 960, 240, 480, 190, 1.6)
        T = 120.0
        yeni()
        rnd = random.Random(15)
        b = malzeme('yb', '#9f6cc0', 0.95, r2='#cf90d4', aralik=(-5, 0.5))
        K = []
        for x in serpistir(26, T, rnd):
            q = rnd.uniform(1.6, 3.4)
            K += [(xx, 0, -3.0, q * 1.4, q, q) for xx in tekrar(T, x, 6)]
        kutu('dolgu', (0, 0.4, -7.2), (T + 30, 2, 8), b, pah=0.5)
        kaynastir('yakindeniz', K, b, aralik=0.2, yumusat=12)
        cekim('yakin', 1200, 90, 600, 50, 1.8)
        for i, (w, h) in enumerate(((130, 52), (96, 40), (168, 60))):
            bulut(f'bulut_{i}', 40 + i, w, h, '#ffd9d2', '#fffaf2')


# ---------------------------------------------------------------- ortak
def palamut():
    A = malzeme('altin', '#f29a12', 0.22, kaplama=0.8, r2='#ffd84a', aralik=(-0.7, 0.6), isima=0.16)
    SP, YP = malzeme('sapka', '#a45a1e', 0.55, r2='#cf8238', aralik=(-0.1, 0.6)), malzeme('pyaprak', '#5fc43e', 0.5, r2='#a4ec5c', eksen='x', aralik=(0, 0.9))
    for i in range(8):
        yeni()
        k = bos('p', KOK, (0, 0, 0), (0, 12, 0))
        d = bos('d', k, (0, 0, 0), (0, 0, 45 * i))
        kure('govde', (0, 0, -0.18), (0.72, 0.72, 0.86), A, d, sekil=lambda x, y, z: (x * (1 + 0.16 * z), y * (1 + 0.16 * z), z - (0.16 * max(0, -z - 0.86) * 8 if z < -0.86 else 0)))
        kure('sapka', (0, 0, 0.30), (0.86, 0.86, 0.52), SP, d, sekil=lambda x, y, z: (x, y, max(z, -0.22)))
        for h in range(3):
            n = (14, 11, 7)[h]
            zz, rr = (0.36, 0.55, 0.70)[h], (0.84, 0.73, 0.50)[h]
            for j in range(n):
                a = 2 * math.pi * (j + 0.5 * (h % 2)) / n
                kure('pul', (rr * math.cos(a), rr * math.sin(a), zz), 0.13, SP, d, seg=10, hal=8)
        boru('sap', [(0, 0, 0.75), (0.02, 0, 0.95), (0.10, 0, 1.12)], (0.10, 0.085, 0.09), SP, d, n=8, seg=10)
        kure('yaprak', (0.48, 0, 0.98), (0.44, 0.24, 0.05), YP, d, rot=(0, 14, 0), sekil=lambda x, y, z: (x, y * (1 - 0.45 * x), z))
        cekim(f'palamut_{i}', 28, 30, 14, 16)


def parilti():
    yeni()
    m = malzeme('yildiz', '#ffbe1a', 0.25, kaplama=0.6, isima=0.35)
    P = []
    for i in range(10):
        a = math.pi / 2 + 2 * math.pi * i / 10
        r = 0.62 if i % 2 == 0 else 0.29
        P.append((r * math.cos(a), r * math.sin(a)))
    levha('yildiz', P, 0.34, m, pah=0.09)
    cekim('yildiz', 16, 16, 8, 8)


def kalp():
    # Kalp eğrisinin önden arkaya kabaran yüzeyi (dolgun, köşesiz)
    yeni()
    m = malzeme('kalp', '#ff4d6d', 0.22, kaplama=0.8, r2='#ff7f96', aralik=(-0.6, 0.7), sss=0.1)
    n, kat = 64, 12
    v, f = [], []
    for k in range(kat + 1):
        a = -math.pi / 2 + math.pi * k / kat
        r = math.cos(a) ** 0.55 if 0 < k < kat else 0.0
        for i in range(n):
            t = 2 * math.pi * i / n
            x = 16 * math.sin(t) ** 3 / 17
            z = (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17
            v.append((x * r, 0.5 * math.sin(a), z * r))
    for k in range(kat):
        for i in range(n):
            q = (i + 1) % n
            f.append((k * n + i, k * n + q, (k + 1) * n + q, (k + 1) * n + i))
    nesne('kalp', v, f, m, KOK)
    cekim('kalp', 24, 24, 12, 11)


def ok():
    # Dokunmatik düğmelerin oku (sağa bakar; sol ve yukarı için CSS'te döner)
    yeni()
    m = malzeme('ok', '#fffaf0', 0.3, kaplama=0.5)
    levha('ok', [(-0.95, 0.36), (0.02, 0.36), (0.02, 0.86), (0.98, 0), (0.02, -0.86), (0.02, -0.36), (-0.95, -0.36)], 0.8, m, pah=0.20)
    cekim('ok', 24, 24, 12, 12)


def telefon():
    # "Telefonunu yan çevir" uyarısındaki telefon
    yeni()

    def dik(w, h, r, n=6):
        return [(sx * (w - r) + r * math.cos(b + math.pi / 2 * i / n), sz * (h - r) + r * math.sin(b + math.pi / 2 * i / n)) for sx, sz, b in ((1, 1, 0), (-1, 1, math.pi / 2), (-1, -1, math.pi), (1, -1, 1.5 * math.pi)) for i in range(n + 1)]
    levha('govde', dik(0.98, 1.72, 0.32), 0.44, malzeme('govde', '#ff9a3d', 0.35, kaplama=0.5), pah=0.12)
    levha('ekran', dik(0.76, 1.36, 0.14), 0.12, malzeme('ekran', '#8fe0f5', 0.15, kaplama=0.8), y=-0.22, pah=0.03)
    cekim('telefon', 28, 42, 14, 21)


def main():
    tema, sec = arguman('tema'), arguman('parca')
    os.makedirs(os.path.join(arguman('cikis'), tema), exist_ok=True)
    temizle()
    isik = {'cayir': {}, 'magara': dict(dunya=('#b9b4ff', 0.55), gunes=2.6, dolgu=1.3, arka=2.6), 'gokyuzu': dict(dunya=('#ffe6da', 0.62), gunes=2.9, dolgu=1.0, arka=2.0), 'ortak': {}}[tema]
    sahne(ornek=int(arguman('ornek', 40)), **isik)
    isler = []
    if tema == 'ortak':
        isler = [('palamut', palamut), ('yildiz', parilti), ('kalp', kalp), ('ok', ok), ('telefon', telefon)]
    else:
        W, H = PLATFORM[tema]
        isler += [(f'plat_{w}', lambda w=w: platform(tema, w, H)) for w in W]
        W2, H2 = HAREKETLI[tema]
        isler += [(f'hareketli_{w}', lambda w=w: hareketli(tema, w, H2)) for w in W2]
        isler += [('zemin', lambda: zemin(tema)), ('canli', lambda: canli(tema)), ('ev', lambda: agac_ev(tema)), ('arka', lambda: arka(tema))]
        if tema != 'gokyuzu':
            isler.append(('engel', lambda: engel(tema)))
    for ad, is_ in isler:
        if not sec or ad in sec.split(','):
            is_()
    yol = os.path.join(arguman('cikis'), tema, 'olcu.json')
    eski = json.load(open(yol, encoding='utf-8')) if os.path.exists(yol) else {}
    eski.update(OLCU)
    json.dump(eski, open(yol, 'w', encoding='utf-8'), indent=1, sort_keys=True)
    print('TAMAM', tema, len(OLCU))


if __name__ == '__main__':
    main()
