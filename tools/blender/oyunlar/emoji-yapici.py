"""Emoji Yapıcı / Keçe Yüzler: altı dolgulu keçe yüz (gri; renk kodla), yün kaş ve ağızlar, düğme gözler, takılar, Terzi Koala (beş duruş),
keten duvar, masa, kasnak, pano, cep, dikiş kutusu (bkz. arac.py).

Yüz parçaları tam önden, aynı ışıkta çekilir: oyunda üst üste konur (js/games/emoji-yapici-cizim.js). 1 çizim pikseli = yüzün 200'lük çizim birimi.
Dayanak: yüzlerde 200 × 200 karenin ortası; gözlerde göz bebeğinin, ağızda ağzın, takıda takının ortası (şapka, taç, fiyonk: alt kenarın ortası); koalada ayak ucu.
Göz ve ağızda delik, ağzı kesen dikiş yok: ürkütücü duruyordu.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

PI = math.pi
KAT_P = 3.2                                   # parça ve yüz: en büyük ekranda yüz ~560 css pikseli


# ---------------------------------------------------------------- malzeme: keçe, yün, düğme
def kece(ad, r, koyu=0.86, puruz=1.0, bump=0.35):
    """Yün lifli keçe: ince iki kat gürültüyle açılıp koyulan renk, tüylü yüzey, kenarda kadife parlaması."""
    m = bpy.data.materials.get('kc' + ad)
    if m:
        return m
    m = bpy.data.materials.new('kc' + ad)
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = puruz
    p.inputs['Sheen Weight'].default_value = 0.35
    p.inputs['Sheen Roughness'].default_value = 0.4
    gm = nt.nodes.new('ShaderNodeNewGeometry')
    lif = nt.nodes.new('ShaderNodeTexNoise')
    lif.inputs['Scale'].default_value, lif.inputs['Detail'].default_value, lif.inputs['Distortion'].default_value = 5.5, 6, 2.4
    lif.inputs['Roughness'].default_value = 0.72
    top = nt.nodes.new('ShaderNodeTexNoise')
    top.inputs['Scale'].default_value, top.inputs['Detail'].default_value = 1.1, 2
    kar = nt.nodes.new('ShaderNodeMix')
    kar.data_type = 'FLOAT'
    kar.inputs['Factor'].default_value = 0.35
    rampa = nt.nodes.new('ShaderNodeValToRGB')
    a = renk(r)
    rampa.color_ramp.elements[0].position, rampa.color_ramp.elements[1].position = 0.32, 0.66
    rampa.color_ramp.elements[0].color = tuple(v * koyu for v in a[:3]) + (1,)
    rampa.color_ramp.elements[1].color = a
    bu = nt.nodes.new('ShaderNodeBump')
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = bump, 0.08
    for t in (lif, top):
        nt.links.new(gm.outputs['Position'], t.inputs['Vector'])
    nt.links.new(lif.outputs[0], kar.inputs[2])
    nt.links.new(top.outputs[0], kar.inputs[3])
    nt.links.new(kar.outputs[0], rampa.inputs[0])
    nt.links.new(rampa.outputs[0], p.inputs['Base Color'])
    nt.links.new(lif.outputs[0], bu.inputs['Height'])
    nt.links.new(bu.outputs[0], p.inputs['Normal'])
    return m


YUN = lambda: kece('yun', '#4a322d', 0.72, bump=0.5)
IPLIK = lambda: kece('iplik', '#fffaf0', 0.92, bump=0.3)
DUGME = lambda: malzeme('dugme', '#221a22', 0.10, kaplama=1.0)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.1)
BEYAZ = lambda: kece('beyaz', '#ffffff', 0.95, bump=0.25)
AGIZ = lambda: kece('agiz', '#8a2f45', 0.84)
DIL = lambda: kece('dil', '#ff8fa6', 0.9)
MAVI = lambda: malzeme('damla', '#5cc4f2', 0.16, kaplama=0.9, r2='#b8ecff', aralik=(-0.9, 0.9), sss=0.1)
PEMBE = lambda: kece('pembe', '#ff86a4', 0.88)
HARDAL = lambda: kece('hardal', '#f2b632', 0.86)
GUL = lambda: kece('gul', '#e0607c', 0.86)
ADA = lambda: kece('ada', '#8fae8b', 0.86)


# ---------------------------------------------------------------- biçimler
def elips(rx, rz, n=96, cx=0, cz=0):
    return [(cx + rx * math.cos(2 * PI * i / n), cz + rz * math.sin(2 * PI * i / n)) for i in range(n)]


def bezier(p0, p1, p2, p3, n):
    return [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)) for t in (i / n for i in range(n))]


def kalp(s, n=26):
    """Dolgun kalp; s: yarı boy."""
    P = bezier((0, -1.0), (-0.62, -0.52), (-1.10, 0.02), (-0.98, 0.52), n) + bezier((-0.98, 0.52), (-0.84, 1.02), (-0.20, 1.02), (0, 0.56), n)
    P += [(-x, z) for x, z in P[::-1]][:-1]
    return [(x * s, z * s) for x, z in P]


def yildiz(r, ic=0.56, n=5, yum=5):
    """Köşeleri yumuşak yıldız."""
    K = [(r * (1 if i % 2 == 0 else ic) * math.cos(PI / 2 + PI * i / n), r * (1 if i % 2 == 0 else ic) * math.sin(PI / 2 + PI * i / n)) for i in range(2 * n)]
    P = []
    for i, (x, z) in enumerate(K):
        a, b = K[i - 1], K[(i + 1) % len(K)]
        q = 0.30
        s, e = (x + (a[0] - x) * q, z + (a[1] - z) * q), (x + (b[0] - x) * q, z + (b[1] - z) * q)
        P += [((1 - t) ** 2 * s[0] + 2 * t * (1 - t) * x + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * z + t * t * e[1]) for t in (j / yum for j in range(yum + 1))]
    return P


def yastik(ad, cevre, H, mal, eb=None, y=0.0, kenar=0.0, merkez=(0, 0), hal=26, et=0.16, us=2.4):
    """Dolgulu keçe: çevre merkeze göre yıldız biçimli olmalı. kenar: dikişin dışında kalan düz pay (oran). H: kabarma."""
    n, (cx, cz) = len(cevre), merkez
    v, f, ic = [(cx, y - H - et, cz)], [], 1 - kenar
    T = [i / hal for i in range(1, hal + 1)]
    for t in T:
        if t < ic:
            h = et + H * max(0.0, 1 - (t / ic) ** us) ** (1 / 1.7)
        else:
            u = (t - ic) / max(1e-6, 1 - ic)
            h = et * math.sqrt(max(0.0, 1 - u ** 4))
        v += [(cx + (x - cx) * t, y - h, cz + (z - cz) * t) for x, z in cevre]
    v += [(cx + (x - cx) * 0.97, y + et * 0.7, cz + (z - cz) * 0.97) for x, z in cevre]
    f += [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)]
    for k in range(hal):
        a, b = 1 + k * n, 1 + (k + 1) * n
        f += [(a + j, a + (j + 1) % n, b + (j + 1) % n, b + j) for j in range(n)]
    o = nesne(ad, v, f, mal, eb or C.KOK)
    return o


def dikis(cevre, mal, y, boy=0.42, ara=0.30, kal=0.075, kapali=True, eb=None):
    """Çevre boyunca eşit aralıklı kesik dikiş."""
    P = [Vector((x, y, z)) for x, z in cevre] + ([Vector((cevre[0][0], y, cevre[0][1]))] if kapali else [])
    uz = [0]
    for a, b in zip(P, P[1:]):
        uz.append(uz[-1] + (b - a).length)
    adet = max(1, round(uz[-1] / (boy + ara)))
    adim, boy = uz[-1] / adet, uz[-1] / adet * boy / (boy + ara)

    def yer(d):
        k = next(i for i in range(len(uz) - 1) if uz[i + 1] >= d - 1e-6)
        return P[k].lerp(P[k + 1], (d - uz[k]) / max(1e-6, uz[k + 1] - uz[k]))
    for i in range(adet):
        d0 = i * adim + adim * 0.15
        A, M_, B = yer(d0), yer(d0 + boy / 2), yer(d0 + boy)
        boru('dikis', [A + Vector((0, 0.05, 0)), M_ + Vector((0, -0.07, 0)), B + Vector((0, 0.05, 0))], (kal * 0.8, kal, kal * 0.8), mal, eb or C.KOK, n=8, seg=10)


def kucult(cevre, oran, merkez=(0, 0)):
    return [(merkez[0] + (x - merkez[0]) * oran, merkez[1] + (z - merkez[1]) * oran) for x, z in cevre]


def ip(ad, noktalar, kal, mal=None, uc=0.86, tur=None, eb=None, n=90):
    """Bükümlü kalın yün: üç kat birbirine dolanır."""
    P = [Vector(p) for p in egri(noktalar, 40)]
    uz = sum((b - a).length for a, b in zip(P, P[1:]))
    tur = tur if tur is not None else uz / (kal * 5.2)
    m = mal or YUN()
    k = [kal * (uc + (1 - uc) * math.sin(PI * i / 6) ** 0.6 if i in (0, 6) else 1) for i in range(7)]
    return boru(ad, noktalar, k, m, eb or C.KOK, n=n, seg=36, kabart=lambda t, a: 0.93 + 0.13 * abs(math.cos(1.5 * (a + 2 * PI * tur * t))) ** 0.8)


def sarma(ad, cevre, kal, y, mal=None):
    """Kapalı biçimin kenarına dikili yün."""
    P = [(x, y, z) for x, z in cevre]
    ip(ad, P + [P[0]], kal, mal, uc=1.0, n=220)


# ---------------------------------------------------------------- 1. yüzler (orta gri: oyun parlaklığı renkle çarpar, griden açık yerler — dikiş, ışık — beyaza kayar)
GRI = lambda: kece('yuzgri', '#c2c2c2', 0.88, bump=0.5)
YUZ = [
    (elips(7.8, 7.8, 120), (0, -0.5)),
    (elips(6.6, 8.2, 120), (0, -0.4)),
    (elips(8.4, 7.0, 120), (0, -0.8)),
    (yuvarlak(-7.2, 7.2, -7.1, 7.1, 3.8, 18), (0, -0.7)),
    ([(x * (1 - 0.10 * z / 8.4), z) for x, z in elips(6.0, 8.4, 120)], (0, -0.8)),
    ([(x * 7.3, z * 7.0) for x, z in kalp(1.0, 36)], (0, -0.75)),
]


def yuz(i):
    def f():
        P, (cx, cz) = YUZ[i]
        d = bos('d', C.KOK, (cx, 0, cz))
        mr = (0, 0.6) if i == 5 else (0, 0)
        # kalbin üst çentiğinde dikiş payı daralmasın diye merkez yukarıda
        yastik('yuz', P, 1.55, GRI(), d, kenar=0.115, merkez=mr, hal=34)
        dikis(kucult(P, 0.935, mr), malzeme('yuzip', '#ffffff', 0.9, isima=0.25), -0.24, 0.62, 0.42, 0.115, eb=d)
        cekim(f'yuz_{i}', 200, 200, 100, 100, KAT_P, 0)
    return f'yuz_{i}', f


# ---------------------------------------------------------------- 2. kaş ipleri
def kas_duz():
    ip('k', [(-1.32, 0, 0), (0, -0.1, 0.02), (1.32, 0, 0)], 0.29)
    cekim('kas_duz', 40, 14, 20, 7, 4.5, 0)


def kas_yay():
    ip('k', [(-1.32, 0, -0.34), (-0.70, -0.06, 0.12), (0, -0.1, 0.30), (0.70, -0.06, 0.12), (1.32, 0, -0.34)], 0.28)
    cekim('kas_yay', 40, 20, 20, 10, 4.5, 0)


# ---------------------------------------------------------------- 3. tek gözler (sağ göz; sol, oyunda aynalanır)
def bebek(r, x=0.0, z=0.0, y=-0.35, eb=None):
    """Parlak, deliksiz düğme: bombeli siyah + iki ışık."""
    kure('bebek', (x, y, z), (r, r * 0.52, r), DUGME(), eb or C.KOK, seg=64, hal=40)
    kure('isik', (x - r * 0.34, y - r * 0.44, z + r * 0.38), (r * 0.27, r * 0.10, r * 0.30), PARLAK(), eb or C.KOK, seg=24, hal=16)
    kure('isik2', (x + r * 0.34, y - r * 0.44, z - r * 0.34), (r * 0.13, r * 0.08, r * 0.13), PARLAK(), eb or C.KOK, seg=18, hal=12)


def ak(r):
    yastik('ak', elips(r, r * 1.04, 72), 0.26, BEYAZ(), kenar=0.10, et=0.12)
    sarma('akip', elips(r * 1.0, r * 1.04, 64), 0.085, -0.06)


def goz(ad, ciz, w=44, h=44):
    def f():
        ciz()
        cekim('goz_' + ad, w, h, w / 2, h / 2, 5, 0)
    return 'goz_' + ad, f


def g_iri():
    ak(1.55)
    bebek(0.98, 0, -0.02)


def g_saskin():
    ak(1.78)
    bebek(0.62)


def g_uykulu():
    ak(1.55)
    bebek(0.92, 0, -0.42)
    KP = kece('kapak', '#c7a9cf', 0.88)
    P = [(1.68 * math.cos(a), 1.72 * math.sin(a)) for a in (PI * i / 40 - 0.06 for i in range(41))]
    P += [(1.62 - 3.24 * i / 14, -0.06 - 0.20 * math.sin(PI * i / 14)) for i in range(15)][::-1][1:-1][::-1]
    P = [(1.68 * math.cos(-0.06 + (PI + 0.12) * i / 44), 1.72 * math.sin(-0.06 + (PI + 0.12) * i / 44)) for i in range(45)] + [(-1.60 + 3.2 * i / 14, -0.10 - 0.22 * math.sin(PI * i / 14)) for i in range(1, 14)]
    levha('kapak', P, 0.5, KP, C.KOK, y=-0.72, pah=0.2)
    ip('kirpik', [(-1.76, -1.0, -0.02), (-0.9, -1.08, -0.26), (0, -1.1, -0.34), (0.9, -1.08, -0.26), (1.76, -1.0, -0.02)], 0.17)


def g_yay():
    ip('g', [(-1.25, 0, -0.45), (-0.72, -0.05, 0.16), (0, -0.1, 0.42), (0.72, -0.05, 0.16), (1.25, 0, -0.45)], 0.26)


def g_yumuk():
    ip('g', [(0.95, 0, 0.82), (0.1, -0.05, 0.32), (-0.72, -0.1, 0.02)], 0.25)
    ip('g', [(0.95, 0, -0.80), (0.1, -0.05, -0.30), (-0.72, -0.1, 0.0)], 0.25)


def g_kalp():
    yastik('g', kalp(1.42), 0.5, kece('kirmizi', '#ff4565', 0.86), kenar=0.10, merkez=(0, 0.12), et=0.14)
    kure('isik', (-0.62, -0.62, 0.62), (0.26, 0.06, 0.20), PARLAK(), C.KOK, rot=(0, -30, 0), seg=20, hal=12)


def g_yildiz():
    yastik('g', yildiz(1.62), 0.46, kece('sari', '#ffcf2e', 0.9), kenar=0.10, et=0.14)
    kure('isik', (-0.42, -0.60, 0.55), (0.24, 0.05, 0.16), PARLAK(), C.KOK, rot=(0, -35, 0), seg=20, hal=12)


def damla():
    P = bezier((0, 1.35), (0.18, 0.85), (0.78, 0.30), (0.78, -0.35), 16) + bezier((0.78, -0.35), (0.78, -1.15), (-0.78, -1.15), (-0.78, -0.35), 24) + bezier((-0.78, -0.35), (-0.78, 0.30), (-0.18, 0.85), (0, 1.35), 16)
    yastik('d', P, 0.42, MAVI(), merkez=(0, -0.25), et=0.12)
    kure('isik', (-0.30, -0.56, -0.22), (0.13, 0.05, 0.24), PARLAK(), C.KOK, seg=20, hal=12)
    cekim('damla', 24, 34, 12, 17, 5, 0)


# ---------------------------------------------------------------- 4. ağızlar
def agiz(ad, ciz, w=84, h=56):
    def f():
        ciz()
        cekim('agiz_' + ad, w, h, w / 2, h / 2, 4.4, 0)
    return 'agiz_' + ad, f


def yarim(gen, der, n=40, ust=0.18):
    """Açık gülen ağız: üst kenarı hafif çukur, altı derin."""
    U = [(gen * (2 * i / n - 1), ust * (abs(2 * i / n - 1) ** 2 * 1.6 - 0.6)) for i in range(n + 1)]
    A = [(gen * math.cos(PI * i / n), -der * math.sin(PI * i / n) ** 0.82 + ust) for i in range(1, n)]
    return [(x, z) for x, z in U[::-1]] + [(-x, z) for x, z in A]


def disler(gen, h, z):
    """Dolgun üst diş sırası: tek parça yumuşak bant."""
    P = [(gen * (2 * i / 24 - 1), z + 0.10 * (2 * i / 24 - 1) ** 2) for i in range(25)] + [(gen * 0.86 * math.cos(PI * i / 24), z - h * math.sin(PI * i / 24) ** 0.5) for i in range(1, 24)]
    levha('dis', P, 0.34, BEYAZ(), C.KOK, y=-0.42, pah=0.13)


def a_gulus():
    ip('a', [(-2.75, 0, 0.55), (-1.5, -0.06, -0.32), (0, -0.1, -0.62), (1.5, -0.06, -0.32), (2.75, 0, 0.55)], 0.29)


def acik(gen, der, dis_, dil_):
    P = yarim(gen, der)
    yastik('ic', P, 0.10, AGIZ(), merkez=(0, -der * 0.4), et=0.14)
    disler(gen * 0.80, dis_, 0.0)
    kure('dil', (0, -0.10, -der * 0.70), (gen * 0.50, 0.20, der * 0.27), DIL(), C.KOK, sekil=lambda x, y, z: (x, y, z if z > -0.45 else -0.45 + (z + 0.45) * 0.4), seg=48, hal=28)
    sarma('kenar', kucult(P, 1.0, (0, -der * 0.4)), 0.20, -0.16)


def a_kahkaha():
    d = C.KOK
    d.location = (0, 0, 1.3)
    acik(2.7, 2.9, 0.62, 1)


def a_buyuk():
    C.KOK.location = (0, 0, 1.75)
    acik(3.35, 3.9, 0.78, 1)


def a_siritis():
    """Dolgun dişli gülüş: bembeyaz hilal, dişlerin arası yumuşak çukur (çizgi yok)."""
    C.KOK.location = (0, 0, 0.7)
    n = 60
    U = [(3.15 * (2 * i / n - 1), 0.55 * (2 * i / n - 1) ** 2 - 0.25) for i in range(n + 1)]
    A = [(3.15 * (1 - 2 * i / n), 0.30 - 2.25 * (1 - (1 - 2 * i / n) ** 2) ** 0.75) for i in range(1, n)]
    P = U + A
    levha('dudak', P, 0.24, kece('dudak', '#f6f1ee', 0.9), C.KOK, y=0.02, pah=0.08)
    for i in range(6):
        x = -2.15 + 0.86 * i
        ust = 0.55 * (x / 3.15) ** 2 - 0.25
        alt = 0.30 - 2.25 * (1 - (x / 3.15) ** 2) ** 0.75
        kure('dis', (x, -0.16, (ust + alt) / 2 + 0.02), (0.55, 0.30, (ust - alt) / 2 * 1.02), malzeme('disb', '#ffffff', 0.35, kaplama=0.5, isima=0.06), C.KOK, sekil=lambda a, b, c: (math.copysign(abs(a) ** 0.75, a), b, math.copysign(abs(c) ** 0.7, c)), seg=48, hal=32)
    sarma('kenar', P, 0.20, -0.24)


def a_o():
    yastik('ic', elips(1.35, 1.75, 72), 0.06, AGIZ(), et=0.12)
    kure('dil', (0, -0.16, -1.02), (0.82, 0.22, 0.52), DIL(), C.KOK, seg=40, hal=24)
    sarma('kenar', elips(1.42, 1.82, 72), 0.24, -0.14)


def a_dil():
    C.KOK.location = (0, 0, 0.35)
    P = [(0.98 * math.cos(-PI * i / 24), -0.98 + 1.25 * math.sin(-PI * i / 24)) for i in range(25)] + [(-0.98, -0.2), (0.98, -0.2)]
    levha('dil', P, 0.46, DIL(), C.KOK, y=-0.10, pah=0.20)
    boru('cizgi', [(0, -0.36, -0.75), (0, -0.37, -1.55)], (0.07, 0.05), kece('dilc', '#e56e8b', 0.9), C.KOK, n=8, seg=10)
    ip('a', [(-2.55, 0, 0.75), (-1.4, -0.2, -0.12), (0, -0.4, -0.42), (1.4, -0.2, -0.12), (2.55, 0, 0.75)], 0.29)


def a_dalgali():
    ip('a', [(-2.7, 0, -0.10), (-1.9, -0.05, 0.46), (-0.95, -0.05, -0.36), (0, -0.05, 0.42), (0.95, -0.05, -0.36), (1.9, -0.05, 0.46), (2.7, 0, -0.10)], 0.27)


def a_opucuk():
    """Büzülmüş küçük dudak: üstte iki tümsek, altta bir."""
    M_ = kece('dudakp', '#f2627f', 0.88)
    kaynastir('dudak', [(-0.42, 0, 0.32, 0.56, 0.46, 0.42), (0.42, 0, 0.32, 0.56, 0.46, 0.42), (0, 0, -0.30, 0.74, 0.48, 0.44), (0, 0.05, 0.05, 0.6, 0.40, 0.4)], M_, aralik=0.05, yumusat=6)
    ip('orta', [(-0.78, -0.40, 0.04), (0, -0.50, -0.02), (0.78, -0.40, 0.04)], 0.07, kece('dudakk', '#a93350', 0.9), n=30)


# ---------------------------------------------------------------- 5. takılar
def gozluk_():
    M_ = malzeme('cerceve', '#3f6f8f', 0.28, kaplama=0.8)
    for s in (-1, 1):
        P = [(s * 2.8 + 2.12 * math.cos(2 * PI * i / 48), 0, 2.05 * math.sin(2 * PI * i / 48)) for i in range(49)]
        boru('halka', P, [0.24] * 49, M_, C.KOK, n=120, seg=16)
        kure('cam', (s * 2.8, 0.1, 0), (2.0, 0.05, 1.95), malzeme('cam', '#d9f1ff', 0.1, kaplama=1.0), C.KOK, seg=48, hal=24).visible_camera = False
        boru('sap', [(s * 4.95, 0, 0.25), (s * 5.5, 0.4, 0.35)], (0.24, 0.2), M_, C.KOK, n=8, seg=12)
    boru('kopru', [(-0.75, 0, 0.35), (0, -0.12, 0.72), (0.75, 0, 0.35)], (0.22, 0.24, 0.22), M_, C.KOK, n=16, seg=14)
    cekim('gozluk', 124, 52, 62, 26, 3.6, 0)


def gunes_():
    M_ = malzeme('gcam', '#1f2540', 0.08, kaplama=1.0, r2='#3b4a86', aralik=(-2.0, 2.0))
    CR = malzeme('gcer', '#f0643c', 0.3, kaplama=0.7)
    for s in (-1, 1):
        P = [(s * 2.8 + s * x, z) for x, z in [(2.62 * math.copysign(abs(math.cos(a)) ** 0.62, math.cos(a)) * (1 - 0.06 * math.sin(a)), 2.18 * math.copysign(abs(math.sin(a)) ** 0.72, math.sin(a)) - 0.08) for a in (2 * PI * i / 72 for i in range(72))]]
        P = P if s > 0 else P[::-1]
        levha('cam', P, 0.5, M_, C.KOK, y=0, pah=0.16)
        boru('cer', [(x, -0.12, z) for x, z in P] + [(P[0][0], -0.12, P[0][1])], [0.24] * 73, CR, C.KOK, n=150, seg=14)
        for k, (a, b, w) in enumerate(((-1.15, 0.95, 0.30), (-0.55, 0.62, 0.14))):
            levha('parilti', [(s * 2.8 + a - 0.7 + w * u + 0.75 * t, b - 0.9 + 1.15 * t) for u, t in ((0, 0), (1.6, 0), (1.6, 1), (0, 1))], 0.06, malzeme('pr', '#a9c4ff', 0.3, isima=0.25), C.KOK, y=-0.29, pah=0.02)
    boru('kopru', [(-0.35, -0.12, 0.75), (0, -0.2, 0.92), (0.35, -0.12, 0.75)], (0.26, 0.28, 0.26), CR, C.KOK, n=16, seg=14)
    cekim('gunes', 124, 56, 62, 28, 3.6, 0)


def sapka_():
    """Kırmızı keçe şapka: yuvarlak tepe, hardal kuşak, kenarı kıvrık siper. Dayanak siperin alt kenarı."""
    K_, KY = kece('sapka', '#dd4b52', 0.84), kece('siper', '#c23a47', 0.86)
    P = [(5.0 * math.copysign(abs(math.cos(PI * i / 60)) ** 0.62, math.cos(PI * i / 60)), 0.9 + 4.5 * math.sin(PI * i / 60) ** 0.72) for i in range(61)]
    yastik('tepe', P + [(-4.95, 0.7), (4.95, 0.7)], 1.3, K_, merkez=(0, 2.2), hal=26)
    kure('siper', (0, -0.6, 0.62), (7.3, 1.5, 0.72), KY, C.KOK, sekil=lambda x, y, z: (x, y, z + 0.55 * x * x), seg=96, hal=30)
    levha('kusak', [(-5.12, 1.05), (5.12, 1.05), (5.10, 2.15), (-5.10, 2.15)], 1.2, HARDAL(), C.KOK, y=-1.05, pah=0.14)
    dikis([(-4.7, 1.6), (4.7, 1.6)], IPLIK(), -1.72, 0.42, 0.34, 0.075, kapali=False)
    yastik('cicek', [(3.0 + (0.95 + 0.24 * math.cos(5 * a)) * math.cos(a), 1.75 + (0.95 + 0.24 * math.cos(5 * a)) * math.sin(a)) for a in (2 * PI * i / 60 for i in range(60))], 0.25, BEYAZ(), y=-1.75, merkez=(3.0, 1.75))
    kure('gobek', (3.0, -2.2, 1.75), (0.36, 0.2, 0.36), HARDAL(), C.KOK, seg=24, hal=14)
    cekim('sapka', 156, 72, 78, 66, 3.2, 0)


def tac_():
    A_ = kece('tac', '#ffc83a', 0.88)
    P = [(-4.6, 0.1), (4.6, 0.1), (5.0, 3.9), (2.62, 1.95), (0, 4.7), (-2.62, 1.95), (-5.0, 3.9)]
    Q = []
    for i, (x, z) in enumerate(P):
        a, b = P[i - 1], P[(i + 1) % len(P)]
        q = 0.20 if i in (2, 4, 6) else 0.12
        s, e = (x + (a[0] - x) * q, z + (a[1] - z) * q), (x + (b[0] - x) * q, z + (b[1] - z) * q)
        Q += [((1 - t) ** 2 * s[0] + 2 * t * (1 - t) * x + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * z + t * t * e[1]) for t in (0, 0.25, 0.5, 0.75, 1)]
    levha('tac', Q, 1.0, A_, C.KOK, pah=0.14)
    dikis([(-4.2, 0.62), (4.2, 0.62)], kece('tacip', '#c97a12', 0.9), -0.56, 0.42, 0.34, 0.075, kapali=False)
    for x, z, m, r in ((-5.0, 4.05, '#ff6b7f', 0.55), (0, 4.95, '#ff6b7f', 0.62), (5.0, 4.05, '#ff6b7f', 0.55), (0, 1.85, '#5bb8d8', 0.62), (-2.5, 1.35, '#8fae8b', 0.42), (2.5, 1.35, '#8fae8b', 0.42)):
        kure('boncuk', (x, -0.45, z), (r, r * 0.7, r), malzeme('bn' + m, m, 0.2, kaplama=0.8), C.KOK, seg=32, hal=20)
    cekim('tac', 120, 68, 60, 64, 3.2, 0)


def yanak_():
    P = elips(1.28, 1.12, 60)
    yastik('y', P, 0.20, PEMBE(), kenar=0.10, et=0.10)
    dikis(kucult(P, 0.78), kece('yanakip', '#ffd2dd', 0.95), -0.26, 0.26, 0.22, 0.05)
    cekim('yanak', 32, 30, 16, 15, 5, 0)


def fiyonk_():
    F_, FK = kece('fiyonk', '#f0628c', 0.86), kece('fiyonkk', '#cf3f6d', 0.86)
    for s in (-1, 1):
        kuy = [(s * 0.2, 1.3), (s * 1.7, -0.95), (s * 0.85, -0.75), (s * 0.35, -1.35), (s * -0.1, 1.2)]
        levha('kuyruk', kuy if s > 0 else kuy[::-1], 0.3, FK, C.KOK, y=0.25, pah=0.1)
        P = bezier((0, 0.30), (0.9, 1.15), (2.6, 2.0), (3.35, 1.15), 18) + bezier((3.35, 1.15), (3.75, 0.55), (3.75, -0.55), (3.35, -1.15), 14) + bezier((3.35, -1.15), (2.6, -2.0), (0.9, -1.15), (0, -0.30), 18)
        P = [(s * x, z + 1.7) for x, z in P]
        yastik('kanat', P if s > 0 else P[::-1], 0.62, F_, merkez=(s * 2.1, 1.7), et=0.16)
        ip('kat', [(s * 0.6, -0.55, 1.75), (s * 1.3, -0.82, 1.85), (s * 2.0, -0.80, 2.0)], 0.08, FK, n=20)
    kure('dugum', (0, -0.55, 1.7), (0.80, 0.55, 0.92), FK, C.KOK, sekil=lambda x, y, z: (math.copysign(abs(x) ** 0.8, x), y, math.copysign(abs(z) ** 0.8, z)), seg=40, hal=26)
    cekim('fiyonk', 86, 58, 43, 40, 3.6, 0)


def maske_():
    """Nane yeşili bez maske; üç yatay kıvrım, kulak ipleri."""
    B_, K_ = kece('maske', '#a8e2d6', 0.9), kece('maskek', '#7cc4b8', 0.9)
    n = 40
    P = [(4.3 * (2 * i / n - 1), 1.75 + 0.42 * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)][::-1] + [(4.1 * (2 * i / n - 1), -1.55 - 0.75 * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)]
    yastik('m', P, 0.62, B_, merkez=(0, 0), et=0.2, us=3.2)
    for z in (0.75, 0.0, -0.75):
        ip('kiv', [(-3.75, -0.42, z), (0, -0.86, z - 0.12), (3.75, -0.42, z)], 0.11, K_, n=40)
    sarma('kenar', P, 0.15, -0.16, IPLIK())
    for s in (-1, 1):
        for a, b in ((1.5, 2.1), (-1.3, 0.2)):
            boru('ip', [(s * 4.15, 0.05, a), (s * 5.0, 0.2, (a + b) / 2 + 0.3), (s * 5.7, 0.5, b)], (0.13, 0.12, 0.1), IPLIK(), C.KOK, n=14, seg=10)
    cekim('maske', 122, 58, 61, 29, 3.4, 0)


# ---------------------------------------------------------------- 6. Terzi Koala: mezura, hardal önlük
KU = odunc('kelime-kurtarma')
POZ = {
    'bekle': dict(kol=(None, None), mutlu=0),
    'goster': dict(kol=(None, [(0.95, -0.40, 1.95), (1.75, -0.60, 2.15), (2.72, -0.70, 2.62)]), mutlu=0, bak=0.12),
    'dusun': dict(kol=(None, [(1.0, -0.45, 1.85), (1.35, -1.35, 1.55), (0.62, -1.78, 2.12)]), mutlu=0, bak=0.10, yuk=0.12),
    'dik': dict(kol=([(1.0, -0.42, 1.90), (1.45, -1.05, 1.35), (0.62, -1.66, 1.40)], [(1.0, -0.42, 1.90), (1.60, -1.05, 1.60), (1.05, -1.75, 1.95)]), mutlu=0, bak=0.05, yuk=-0.10, igne=1),
    'sevin': dict(kol=([(1.0, -0.42, 1.95), (1.80, -0.50, 2.55), (2.05, -0.55, 3.35)],) * 2, mutlu=1),
}


def koala(poz):
    def f():
        q = POZ[poz]
        g = bos('g', C.KOK, (0, 0, 0.35 if poz == 'sevin' else 0))
        g.scale = (2.0,) * 3
        eskikol, KU.kol = KU.kol, lambda *a, **k: None
        KU.koala(('#8a97b4', '#bcc7dc', '#f7f1fb'), bool(q['mutlu']), g)
        KU.kol = eskikol
        T = malzeme('ko#8a97b4', '#8a97b4')
        for o in list(g.children):                                 # bakış: göz bebeklerinin ışığı kayar
            if o.name.startswith(('p.', 'p2')) or o.name == 'p':
                o.location.x += q.get('bak', 0) * 0.7
                o.location.z += q.get('yuk', 0) * 0.7
        for s, P in zip((-1, 1), q['kol']):
            P = P or [(1.02, -0.42, 1.92), (1.36, -0.92, 1.38), (0.86, -1.38, 1.12)]
            boru('kol', [(s * x, y, z) for x, y, z in P], (0.38, 0.36, 0.33), T, g, n=22, seg=20)
            kure('el', (s * P[-1][0], P[-1][1], P[-1][2]), (0.40,) * 3, T, g, seg=28, hal=18)
        # önlük: göbeğin üstünde hardal keçe, cebi ve dikişi
        ON, ONK = kece('onluk', '#eeb240', 0.88), kece('onlukk', '#cf8f22', 0.88)
        kure('onluk', (0, -0.30, 1.16), (1.12, 1.00, 1.06), ON, g, sekil=lambda x, y, z: (x, min(y, 0.15), max(-0.94, min(z, 0.62 - 0.25 * x * x))), seg=80, hal=56)
        kure('cep', (0, -0.50, 0.92), (0.62, 0.90, 0.42), ONK, g, sekil=lambda x, y, z: (math.copysign(abs(x) ** 0.7, x), min(y, 0), math.copysign(abs(z) ** 0.7, z) if z < 0.45 else 0.45 ** 0.7), seg=60, hal=40)
        # mezura: boyundan iki yana sarkar
        MZ, CZ = malzeme('mezura', '#fff3c9', 0.6), malzeme('cizgi', '#c8553d', 0.6)
        for s in (-1, 1):
            Q = [(s * 0.30, -1.50, 1.92), (s * 0.60, -1.46, 1.70), (s * 0.70, -1.44, 1.35), (s * 0.66, -1.44, 0.80 if s > 0 else 1.00)]
            yol = egri([(s * 0.88, -0.95, 2.10)] + Q[1:], 16)
            v, fc = [], []
            for p in yol:
                v += [(p.x - 0.13, p.y - 0.02, p.z), (p.x + 0.13, p.y - 0.02, p.z)]
            fc = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(yol) - 1)]
            o = nesne('mez', v, fc, MZ, g)
            o.modifiers.new('k', 'SOLIDIFY').thickness = 0.05
            for i in range(2, len(yol) - 1):
                p = yol[i]
                kutu('cz', (p.x + (0.05 if i % 3 else 0), p.y - 0.06, p.z), (0.11 if i % 3 else 0.22, 0.03, 0.028), CZ, g, pah=0.005)
        if q.get('igne'):
            GU = malzeme('igne', '#dfe6ee', 0.18, metal=0.9, kaplama=0.6)
            boru('igne', [(1.10, -2.10, 1.72), (1.02, -2.14, 2.35), (0.94, -2.16, 2.98)], (0.055, 0.06, 0.03), GU, g, n=20, seg=12)
            boru('iplik', [(1.10, -2.10, 1.74), (1.45, -2.2, 1.35), (0.95, -2.2, 0.95), (0.2, -2.1, 1.10), (-0.55, -1.95, 1.42)], (0.045,) * 5, kece('kipi', '#e0607c', 0.9), g, n=60, seg=10)
            yastik('kece', [(x - 0.55, z + 1.52) for x, z in elips(0.62, 0.55, 40)], 0.10, kece('parca', '#8fd0c4', 0.9), g, y=-2.02, merkez=(-0.55, 1.52), et=0.05)
        cekim(f'koala_{poz}', 144, 114, 62, 107, 3.2, 8)
    return f'koala_{poz}', f


# ---------------------------------------------------------------- 7. sahne: keten, masa, kasnak, pano, cep, dikiş kutusu
def keten_mal(ad, r, koyu, adet=64, L=25.6, fark=0.5):
    """Dokuma: iki yönde iplik; bütün dalgalar kare boyunca tam sayıda tekrarlanır, döşeme dikiş yapmaz."""
    m = bpy.data.materials.new(ad)
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = 1.0
    gm, ay = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(gm.outputs['Position'], ay.inputs[0])

    def mat(op, a, b=None):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    def dalga(eks, k, faz=0.0):
        return mat('SINE', mat('ADD', mat('MULTIPLY', ay.outputs[eks], 2 * PI * k / L), faz))
    X, Z = 0, 2
    # iplik kalınlığı yer yer değişir: düşük sayılı dalgaların çarpımı
    def oynak(e1, e2, K, F):
        s = None
        for (a, b), fz in zip(K, F):
            t = mat('MULTIPLY', dalga(e1, a, fz), dalga(e2, b, fz * 1.7))
            s = t if s is None else mat('ADD', s, t)
        return s
    wx, wz = dalga(X, adet), dalga(Z, adet)
    dama = mat('MULTIPLY', wx, wz)
    yolx, yolz = oynak(X, Z, ((29, 1), (17, 2), (41, 1)), (0.4, 2.1, 4.0)), oynak(Z, X, ((31, 1), (19, 2), (43, 1)), (1.4, 0.3, 3.1))
    t = mat('ADD', mat('MULTIPLY', dama, 0.30), mat('ADD', mat('MULTIPLY', yolx, 0.13), mat('MULTIPLY', yolz, 0.13)))
    ram = nt.nodes.new('ShaderNodeValToRGB')
    ram.color_ramp.elements[0].color, ram.color_ramp.elements[1].color = renk(koyu), renk(r)
    ram.color_ramp.elements[0].position, ram.color_ramp.elements[1].position = 0.5 - fark, 0.5 + fark * 0.5
    nt.links.new(mat('ADD', t, 0.5), ram.inputs[0])
    nt.links.new(ram.outputs[0], p.inputs['Base Color'])
    return m


def duz(ad, x0, x1, z0, z1, mal, y=0.0):
    return nesne(ad, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], mal, C.KOK, duz=True)


def keten():
    duz('k', -40, 40, -40, 40, keten_mal('keten', '#efe6d3', '#dccfb4', 32, 25.6, 0.62))
    geri = isik_ayari(1.0, 1.0, 0.0, 1.0)
    cekim('keten', 256, 256, 128, 128, 2, 0)
    geri()


def masa():
    """Açık kayın masa, önden ve hafif üstten: üst kenar + yüz. 768 piksel, yana dikişsiz."""
    L = 76.8
    m = bpy.data.materials.new('kayin')
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value, p.inputs['Coat Weight'].default_value = 0.55, 0.2
    # damar: çember üstünde gezen gürültü → x'te L boyunca tekrar eder
    gm, ay = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(gm.outputs['Position'], ay.inputs[0])

    def mat(op, a, b=None):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if v is not None:
                if isinstance(v, (int, float)):
                    n.inputs[i].default_value = v
                else:
                    nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    aci = mat('MULTIPLY', ay.outputs[0], 2 * PI / L)
    b = nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(mat('MULTIPLY', mat('COSINE', aci), 2.4), b.inputs[0])
    nt.links.new(mat('MULTIPLY', mat('SINE', aci), 2.4), b.inputs[1])
    nt.links.new(mat('ADD', mat('MULTIPLY', ay.outputs[2], 2.1), mat('MULTIPLY', ay.outputs[1], 1.1)), b.inputs[2])
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = 1.0, 6, 0.5
    nt.links.new(b.outputs[0], n.inputs['Vector'])
    ram = nt.nodes.new('ShaderNodeValToRGB')
    ram.color_ramp.elements[0].position, ram.color_ramp.elements[1].position = 0.34, 0.68
    ram.color_ramp.elements[0].color, ram.color_ramp.elements[1].color = renk('#dcae78'), renk('#efcd9c')
    nt.links.new(n.outputs[0], ram.inputs[0])
    nt.links.new(ram.outputs[0], p.inputs['Base Color'])
    kutu('ust', (0, 0, -1.0), (L * 3, 14, 2.0), m, pah=0.5)
    duz('on', -L * 1.5, L * 1.5, -60, -1.8, m, y=-6.4)
    cekim('masa', 768, 260, 384, 60, 2, 14)


def kasnak():
    """Nakış kasnağı: iki tahta halka, tepede pirinç vida; içine gerilmiş açık keten."""
    T = malzeme('kasnak', '#d9a263', 0.45, kaplama=0.35, gurultu=0.10, gurultu_olcek=0.9)
    T2 = malzeme('kasnak2', '#c1854a', 0.5, kaplama=0.3, gurultu=0.10, gurultu_olcek=0.9)
    P = elips(11.0, 11.0, 140)
    nesne('bez', [(x, 0.4, z) for x, z in P], [tuple(range(140))], keten_mal('bezk', '#fffaf0', '#f1e6d2', 48, 25.6, 0.62), C.KOK, duz=True)
    boru('dis', [(11.7 * math.cos(2 * PI * i / 72), 0, 11.7 * math.sin(2 * PI * i / 72)) for i in range(73)], [0.55] * 73, T, C.KOK, n=200, seg=18, yassi=1.6)
    boru('ic', [(10.95 * math.cos(2 * PI * i / 72), -0.1, 10.95 * math.sin(2 * PI * i / 72)) for i in range(73)], [0.36] * 73, T2, C.KOK, n=200, seg=16, yassi=1.6)
    PR = malzeme('pirinc', '#e0b04a', 0.25, metal=0.6, kaplama=0.6)
    for s in (-1, 1):
        kutu('kulak', (s * 0.75, -0.2, 12.6), (0.75, 1.3, 1.7), PR, pah=0.2)
    boru('vida', [(-1.9, -0.3, 12.9), (1.9, -0.3, 12.9)], (0.26, 0.26), PR, C.KOK, n=8, seg=14)
    kure('bas', (2.2, -0.3, 12.9), (0.5, 0.8, 0.8), PR, C.KOK, seg=28, hal=18)
    cekim('kasnak', 256, 272, 128, 144, 2.6, 0)


def pano_():
    """Duygu Panosu: gri-yeşil keçe, krem dikiş; oyunda dokuz dilim gerilir (kenar 26 piksel)."""
    P = yuvarlak(-15.6, 15.6, -9.6, 9.6, 2.2, 10)
    levha('p', P, 0.9, ADA(), C.KOK, pah=0.35)
    dikis(yuvarlak(-14.4, 14.4, -8.4, 8.4, 1.5, 8), IPLIK(), -0.5, 0.62, 0.46, 0.12)
    cekim('pano', 320, 200, 160, 100, 2, 0)


def cep_():
    """Keçe cep (gri; renk oyunda): yüzler arkasından bakar. Dayanak ağzının ortası."""
    n = 30
    P = [(5.6, 0), (-5.6, 0)] + [(-5.6, -3.2)] + [(-5.6 + 2.6 * (1 - math.cos(PI / 2 * i / 10)), -3.2 - 2.6 * math.sin(PI / 2 * i / 10)) for i in range(1, 11)] + [(5.6 - 2.6 * (1 - math.cos(PI / 2 * i / 10)), -3.2 - 2.6 * math.sin(PI / 2 * i / 10)) for i in range(10, -1, -1)]
    G = GRI()
    levha('cep', P[::-1], 0.8, G, C.KOK, pah=0.30)
    levha('agiz', yuvarlak(-5.85, 5.85, -1.45, 0.25, 0.5, 6), 1.1, G, C.KOK, y=-0.1, pah=0.38)
    W = malzeme('yuzip', '#ffffff', 0.9, isima=0.25)
    dikis([(-5.1, -0.62), (5.1, -0.62)], W, -0.70, 0.46, 0.34, 0.085, kapali=False)
    dikis([(-5.0, -1.8), (-5.0, -3.2)] + [(-5.0 + 2.05 * (1 - math.cos(PI / 2 * i / 8)), -3.2 - 2.0 * math.sin(PI / 2 * i / 8)) for i in range(1, 9)] + [(5.0 - 2.05 * (1 - math.cos(PI / 2 * i / 8)), -3.2 - 2.0 * math.sin(PI / 2 * i / 8)) for i in range(8, -1, -1)] + [(5.0, -1.8)], W, -0.44, 0.46, 0.34, 0.085, kapali=False)
    cekim('cep', 124, 68, 62, 6, 3, 0)


def kutu_():
    """Açık dikiş kutusu: ahşap gövde, içinde makaralar, düğmeler, keçe parçaları."""
    AH, AH2, IC = malzeme('kah', '#c98b52', 0.5, kaplama=0.3, gurultu=0.12, gurultu_olcek=0.8), malzeme('kah2', '#a96c3b', 0.55, gurultu=0.12, gurultu_olcek=0.8), kece('kic', '#e0607c', 0.86)
    kutu('govde', (0, 0, 2.0), (11.6, 6.4, 4.0), AH, pah=0.5)
    kutu('agiz', (0, 0, 4.0), (12.2, 7.0, 0.7), AH2, pah=0.25)
    kutu('ic', (0, 0, 4.25), (11.0, 5.8, 0.4), IC, pah=0.1)
    for x, r1, b in ((-3.9, '#e0607c', 2.7), (-1.5, '#4f9fc4', 3.3), (1.0, '#f2b632', 2.6), (3.4, '#7f9f7b', 3.1)):
        d = bos('mk', C.KOK, (x, 0.6 if b > 3 else -0.7, 4.3))
        IP_ = kece('mk' + r1, r1, 0.82)
        for z, r in ((0.15, 1.12), (b, 1.12)):
            kure('tah', (0, 0, z), (r, r, 0.26), AH, d, sekil=lambda p, q_, w: (p, q_, max(-0.6, min(w, 0.6))), seg=40, hal=20)
        for i in range(int((b - 0.5) / 0.24)):
            boru('sar', [(0.86 * math.cos(2 * PI * j / 20), 0.86 * math.sin(2 * PI * j / 20), 0.42 + 0.24 * i) for j in range(21)], [0.15] * 21, IP_, d, n=40, seg=8)
    kure('dugme', (-0.2, -3.45, 1.9), (0.95, 0.34, 0.95), malzeme('dg1', '#ffd457', 0.25, kaplama=0.8), C.KOK, seg=40, hal=24)
    dikis([(-5.0, 1.9), (-1.6, 1.9)], IPLIK(), -3.28, 0.5, 0.4, 0.09, kapali=False)
    dikis([(1.4, 1.9), (5.0, 1.9)], IPLIK(), -3.28, 0.5, 0.4, 0.09, kapali=False)
    cekim('kutu', 132, 96, 66, 84, 3, 14)


calistir([yuz(i) for i in range(6)] + [('kas_duz', kas_duz), ('kas_yay', kas_yay)]
         + [goz('nokta', lambda: bebek(1.0), 30, 30), goz('iri', g_iri), goz('saskin', g_saskin), goz('uykulu', g_uykulu), goz('yay', g_yay), goz('yumuk', g_yumuk), goz('kalp', g_kalp), goz('yildiz', g_yildiz), ('damla', damla)]
         + [agiz('gulus', a_gulus), agiz('kahkaha', a_kahkaha), agiz('o', a_o), agiz('dil', a_dil), agiz('siritis', a_siritis), agiz('opucuk', a_opucuk, 40, 32), agiz('buyuk', a_buyuk), agiz('dalgali', a_dalgali)]
         + [('gozluk', gozluk_), ('gunes', gunes_), ('sapka', sapka_), ('tac', tac_), ('yanak', yanak_), ('fiyonk', fiyonk_), ('maske', maske_)]
         + [koala(p) for p in POZ]
         + [('keten', keten), ('masa', masa), ('kasnak', kasnak), ('pano', pano_), ('cep', cep_), ('kutu', kutu_)], gunes=2.7, dolgu=0.9, arka=0.8, dunya=('#eef0ff', 0.62))
