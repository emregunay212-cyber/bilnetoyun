"""On Parmak / On Kukla: keçe ve örgü parmak kuklaları (serçe, taçlı kurbağa, zürafa, mavi ve mor tavşan, fil), örgü eldiven, kukla tiyatrosu (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/on-parmak.py -- --cikis <klasör> [--parca k_*,avuc] [--ornek 12]
Başka betikten: P = odunc('on-parmak'); kok = P.kukla('tavsan', poz='sevin', tam=True, yuz='sevin', boy=14). Kukla öne (-y) bakar, dayanak ayaklarının altı.
Parmak kuklasının tüpü z = 0'ın altına iner: resmin alt kenarı onu düz keser, eldivenin içine girer.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

E = odunc('emoji-yapici')                     # keçe, bükümlü yün, düğme göz
kece, ip, elips, bezier = E.kece, E.ip, E.elips, E.bezier
PI, S, COS = math.pi, math.sin, math.cos
SOL, SAG = -1, 1

RENK = dict(serce='#ff8a75', kurbaga='#7ccb63', zurafa='#ffcf4a', tavsan='#6fb7f5', tavsanmor='#bd9bf2', fil='#b9b3c4')
ACIK = dict(serce='#ff917d', kurbaga='#86d86c', zurafa='#ffdb5e', tavsan='#78c2ff', tavsanmor='#c8a6fd', fil='#c6c0d1')     # keçe tüyü biraz koyultur: telafi
KOYU = dict(serce='#d9543f', kurbaga='#4a9a3c', zurafa='#d9822b', tavsan='#3f86cf', tavsanmor='#8a63cf', fil='#8b839c')

def deri(kim):
    """Kuklanın iki keçesi: kendi rengi ve koyusu; lifleri küçük boyda da seçilir."""
    return kece(kim, ACIK[kim], 0.88, bump=0.75), kece(kim + 'k', KOYU[kim], 0.86, bump=0.7)


KREM = lambda: kece('okrem', '#fff3dc', 0.93, bump=0.25)
IPLIK = lambda: kece('oiplik', '#fffaf0', 0.92, bump=0.2)
YUN = lambda: kece('oyun', '#33242e', 0.75, bump=0.4)
PEMBE = lambda: kece('opembe', '#ff9db4', 0.9, bump=0.25)
YANAK = lambda: kece('oyanak', '#ff8fa3', 0.92, bump=0.25)
AGIZ = lambda: kece('oagiz', '#8f2c44', 0.86, bump=0.2)
DIL = lambda: kece('odil', '#ff8fa6', 0.92, bump=0.2)
ALTIN = lambda: malzeme('oaltin', '#f2a91e', 0.26, kaplama=0.8, r2='#ffe07a', aralik=(-0.2, 2.6), isima=0.10)


# ================================================================ örgü malzemesi
def _mat(nt):
    def m(op, a, b=None, c=None):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    return m


def orgu(ad, r, koyu=0.70, ilmek=None, kabar=0.6):
    """Düz örgü: yan yana V ilmekler. Yüzeyin 'ku' (sütun) ve 'kv' (sıra) niteliğini okur; ilmek=(en, boy) verilirse nesnenin x, z'sinden hesaplar."""
    m = bpy.data.materials.get('or' + ad)
    if m:
        return m
    m = bpy.data.materials.new('or' + ad)
    nt = m.node_tree
    M = _mat(nt)
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = 1.0
    p.inputs['Sheen Weight'].default_value, p.inputs['Sheen Roughness'].default_value = 0.3, 0.45
    if ilmek:
        tc, ay = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Object'], ay.inputs[0])
        U, V = M('DIVIDE', ay.outputs[0], ilmek[0]), M('DIVIDE', ay.outputs[2], ilmek[1])
    else:
        a, b = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name, b.attribute_name = 'ku', 'kv'
        U, V = a.outputs['Fac'], b.outputs['Fac']
    yan = M('MULTIPLY', M('ABSOLUTE', M('SUBTRACT', M('FRACT', U), 0.5)), 2.0)                # 0: V'nin dibi, 1: sütun arası
    en = M('SUBTRACT', 1.0, M('POWER', M('ABSOLUTE', M('SUBTRACT', M('MULTIPLY', yan, 2.0), 1.0)), 2.4))
    t = M('FRACT', M('ADD', M('SUBTRACT', V, M('MULTIPLY', yan, 0.72)), 50.0))
    boy = M('SUBTRACT', 1.0, M('POWER', M('ABSOLUTE', M('SUBTRACT', M('MULTIPLY', t, 2.0), 1.0)), 2.6))
    h = M('POWER', M('MAXIMUM', M('MULTIPLY', en, boy), 0.0), 0.5)
    ram = nt.nodes.new('ShaderNodeValToRGB')
    c = renk(r)
    ram.color_ramp.elements[0].color, ram.color_ramp.elements[1].color = tuple(v * koyu for v in c[:3]) + (1,), c
    ram.color_ramp.elements[0].position, ram.color_ramp.elements[1].position = 0.05, 0.75
    nt.links.new(h, ram.inputs[0])
    nt.links.new(ram.outputs[0], p.inputs['Base Color'])
    bu = nt.nodes.new('ShaderNodeBump')
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = kabar, 0.14
    nt.links.new(h, bu.inputs['Height'])
    nt.links.new(bu.outputs[0], p.inputs['Normal'])
    return m


# ================================================================ yüzeyler: üstüne keçe yama, yün, dikiş konabilen baş ve gövde
class Kure:
    """Baş: ortası (0, 0, 0) olan elipsoit. nokta(x, z, d): öndeki yüzeyin d kadar dışı."""
    def __init__(self, rx, ry, rz):
        self.r = (rx, ry, rz)

    def nokta(self, x, z, d=0.0):
        rx, ry, rz = self.r
        q = math.hypot(x / rx, z / rz)
        if q > 0.985:
            x, z, q = x * 0.985 / q, z * 0.985 / q, 0.985
        y = -ry * math.sqrt(1 - q * q)
        n = Vector((x / rx ** 2, y / ry ** 2, z / rz ** 2)).normalized()
        return Vector((x, y, z)) + n * d


class Donel:
    """Gövde: z ekseninde döndürülmüş (z, yarıçap) kesiti."""
    def __init__(self, profil):
        self.p = profil

    def r(self, z):
        P = self.p
        if z <= P[0][0]:
            return P[0][1]
        for (a, ra), (b, rb) in zip(P, P[1:]):
            if z <= b:
                u = (z - a) / max(1e-6, b - a)
                return ra + (rb - ra) * u
        return P[-1][1]

    def nokta(self, x, z, d=0.0):
        r = max(0.05, self.r(z))
        x = max(-0.985 * r, min(0.985 * r, x))
        y = -math.sqrt(r * r - x * x)
        eg = (self.r(z + 0.1) - self.r(z - 0.1)) / 0.2
        n = Vector((x / r, y / r, -eg)).normalized()
        return Vector((x, y, z)) + n * d


def yama(ad, cevre, Y, mal, eb, kalin=0.16, merkez=(0, 0), hal=9):
    """Yüzeye dikilmiş keçe parça: kenarı yuvarlak, yüzeyin eğimini izler."""
    n, (cx, cz) = len(cevre), merkez
    v, f = [Y.nokta(cx, cz, kalin)], []
    for k in range(1, hal + 1):
        t = (k / hal) ** 0.8
        d = kalin * max(0.0, 1 - t ** 9) ** 0.5
        v += [Y.nokta(cx + (x - cx) * t, cz + (z - cz) * t, d) for x, z in cevre]
    v += [Y.nokta(x, z, -0.10) for x, z in cevre]
    f += [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)]
    for k in range(hal):
        a, b = 1 + k * n, 1 + (k + 1) * n
        f += [(a + j, a + (j + 1) % n, b + (j + 1) % n, b + j) for j in range(n)]
    return nesne(ad, v, f, mal, eb)


def dikis(cevre, Y, mal, eb, d=0.16, boy=0.40, ara=0.30, kal=0.065, kapali=True):
    """Yüzeyin üstünde eşit aralıklı kesik dikiş."""
    P = [Vector((x, z)) for x, z in cevre] + ([Vector(cevre[0])] if kapali else [])
    uz = [0]
    for a, b in zip(P, P[1:]):
        uz.append(uz[-1] + (b - a).length)
    adet = max(1, round(uz[-1] / (boy + ara)))
    adim = uz[-1] / adet

    def yer(s):
        k = next(i for i in range(len(uz) - 1) if uz[i + 1] >= s - 1e-6)
        return P[k].lerp(P[k + 1], (s - uz[k]) / max(1e-6, uz[k + 1] - uz[k]))
    for i in range(adet):
        s0, b = i * adim + adim * 0.2, adim * 0.6
        N = [Y.nokta(*yer(s0 + b * u), d + q) for u, q in ((0, -0.05), (0.5, 0.05), (1, -0.05))]
        boru('dikis', N, (kal * 0.8, kal, kal * 0.8), mal, eb, n=6, seg=8)


def yunle(noktalar, Y, kal, eb, mal=None, d=0.05, n=40):
    """Yüzeye işlenmiş yün çizgi (ağız, kapalı göz)."""
    P = [Y.nokta(x, z, d) for x, z in noktalar]
    return ip('yun', P, kal, mal or YUN(), eb=eb, n=n)


def oran(cevre, q, m=(0, 0)):
    return [(m[0] + (x - m[0]) * q, m[1] + (z - m[1]) * q) for x, z in cevre]


def tup(ad, profil, mal, eb, ilmek=22, sira=0.62, n=88, lastik=0.0, dis=0.0):
    """Örgü boru: (z, yarıçap) kesiti; dikişi arkada kalır. ilmek: çevredeki sütun sayısı, sira: ilmek boyu, lastik: haroşa oluk derinliği."""
    v, f, ku, kv = [], [], [], []
    m = n + 1
    boy = 0.0
    for i, (z, r) in enumerate(profil):
        if i:
            boy += math.hypot(z - profil[i - 1][0], r - profil[i - 1][1])
        for j in range(m):
            u = j / n
            a = PI / 2 + 2 * PI * u
            q = (r + dis) * (1 + lastik * COS(ilmek * 2 * PI * u))
            v.append((q * COS(a), q * S(a), z))
            ku.append(u * ilmek)
            kv.append(boy / sira)
    for i in range(len(profil) - 1):
        for j in range(n):
            a = i * m + j
            f.append((a, a + 1, a + m + 1, a + m))
    return nesne(ad, v, f, mal, eb, nitelik=dict(ku=ku, kv=kv))


def yumusak_kesit(noktalar, n=40):
    return [(p[0], max(0.02, p[1])) for p in egri([(z, r, 0) for z, r in noktalar], n)]


# ================================================================ yüz parçaları
def goz(Y, x, z, r, eb):
    """Parlak düğme göz: bombeli siyah + iki ışık (deliksiz)."""
    d = bos('goz', eb, Y.nokta(x, z, r * 0.10))
    n = (Y.nokta(x, z, 1) - Y.nokta(x, z)).normalized()
    d.rotation_euler = (n.lerp(Vector((0, -1, 0)), 0.45)).to_track_quat('-Y', 'Z').to_euler()
    kure('ak', (0, r * 0.10, 0), (r * 1.16, r * 0.36, r * 1.16), KREM(), d, seg=48, hal=28)
    kure('bebek', (0, 0, 0), (r, r * 0.55, r), malzeme('odugme', '#1d1620', 0.10, kaplama=1.0), d, seg=56, hal=36)
    PR = malzeme('oparlak', '#ffffff', 0.2, isima=1.1)
    kure('isik', (-r * 0.32, -r * 0.46, r * 0.38), (r * 0.30, r * 0.12, r * 0.32), PR, d, seg=22, hal=14)
    kure('isik2', (r * 0.36, -r * 0.46, -r * 0.36), (r * 0.14, r * 0.08, r * 0.14), PR, d, seg=16, hal=10)


def mutlu_goz(Y, x, z, r, eb, kal=0.20):
    yunle([(x + r * 1.05 * u, z - r * 0.42 + r * 0.92 * (1 - u * u)) for u in (-1, -0.62, 0, 0.62, 1)], Y, kal, eb, d=0.10)


def gozler(Y, x, z, r, yuz, eb):
    for s in (SOL, SAG):
        (mutlu_goz if yuz == 'sevin' else goz)(Y, s * x, z, r, eb)


def yanaklar(Y, x, z, r, eb, mal=None):
    for s in (SOL, SAG):
        yama('yanak', elips(r, r * 0.82, 32, s * x, z), Y, mal or YANAK(), eb, 0.10, (s * x, z), 6)


def acik_agiz(Y, x, z, gen, der, eb, d=0.10):
    """Gülen açık ağız: bordo keçe, pembe dil, yün kenar."""
    P = [(x + gen * (1 - 2 * i / 16), z + 0.14 * (abs(1 - 2 * i / 16) ** 2)) for i in range(17)] + [(x - gen * COS(PI * i / 18), z - der * S(PI * i / 18) ** 0.8) for i in range(1, 18)]
    m = (x, z - der * 0.4)
    yama('agiz', P, Y, AGIZ(), eb, d, m, 8)
    T = [(x + gen * 0.60 * COS(a), z - der * 0.76 + der * (0.34 if S(a) > 0 else 0.20) * S(a)) for a in (2 * PI * i / 28 for i in range(28))]
    yama('dil', T, Y, DIL(), eb, d + 0.07, (x, z - der * 0.76), 6)
    ip('dudak', [Y.nokta(a, b, d) for a, b in P + [P[0]]], 0.10, YUN(), uc=1.0, eb=eb, n=120)


def gulumse(Y, x, z, gen, der, eb, kal=0.13, d=0.05):
    yunle([(x + gen * u, z + der * (u * u - 1)) for u in (-1, -0.55, 0, 0.55, 1)], Y, kal, eb, d=d)


def alin_dikisi(Y, kim, z0, z1, eb):
    """Tepeden alna inen kısa dikiş: iki keçe parçanın birleştiği yer."""
    dikis([(0, z0 + (z1 - z0) * i / 12) for i in range(13)], Y, deri(kim)[1], eb, 0.02, 0.34, 0.26, 0.075, kapali=False)


def kulak(eb, noktalar, r, mal, ic, ic_son=0.86, yassi=0.42, dikisli=True):
    """Yassı keçe kulak: noktalar boyunca uzar, içi pembe."""
    boru('kulak', noktalar, r, mal, eb, n=44, seg=32, yassi=yassi)
    yol = egri(noktalar, 41)
    rr = egri(list(r), 41)
    v, f, n = [], [], 40
    a0, a1 = 3, int(ic_son * n)
    for i in range(a0, a1 + 1):
        teg = (yol[min(i + 1, n)] - yol[max(i - 1, 0)]).normalized()
        yan = Vector((0, 1, 0)) - teg * teg.y
        yan.normalize()
        ust = teg.cross(yan)
        u = (i - a0) / (a1 - a0)
        g = rr[i] * 0.62 * max(0.0, 1 - abs(2 * u - 1) ** 3.2) ** 0.6
        for j in range(9):
            q = 2 * j / 8 - 1
            w = g * q
            derin = rr[i] * yassi * math.sqrt(max(0, 1 - (w / rr[i]) ** 2))
            v.append(yol[i] + ust * w - yan * (derin + 0.07 * (1 - q ** 4)))
    k = a1 - a0
    for i in range(k):
        for j in range(8):
            a = i * 9 + j
            f.append((a, a + 1, a + 10, a + 9))
    nesne('kulakic', v, f, ic, eb)


# ================================================================ başlar: ortası (0, 0, 0); boyun 'taban' kadar altta. Döndürdükleri Kure yalnız bilgi içindir.
def bas_serce(b, yuz):
    K_, KY = deri('serce')
    Y = Kure(4.15, 3.8, 3.8)
    kure('kafa', (0, 0, 0), Y.r, K_, b, seg=96, hal=64)
    # krem yanaklar: ortada gaga ucunda birleşen iki yaprak; tepede koyu başlık
    P = [(3.05 * COS(a) * (1 + 0.05 * COS(2 * a)), -0.95 + 1.85 * S(a) - 0.75 * COS(a) ** 2 * 0 + 0.62 * abs(COS(a)) ** 1.5 * (1 if S(a) > 0 else 0.2)) for a in (2 * PI * i / 72 for i in range(72))]
    yama('yuz', P, Y, KREM(), b, 0.12, (0, -0.95), 12)
    B = [(2.75 * COS(PI * i / 30), 2.35 + 1.40 * S(PI * i / 30)) for i in range(31)] + bezier((-2.75, 2.35), (-2.2, 1.55), (-0.9, 2.1), (0, 1.15), 12)[1:] + bezier((0, 1.15), (0.9, 2.1), (2.2, 1.55), (2.75, 2.35), 12)
    yama('baslik', B, Y, KY, b, 0.10, (0, 2.55), 12)
    for x, h, r in ((-0.85, 1.35, -0.75), (0, 1.95, 0.05), (0.85, 1.35, 0.8)):
        boru('tepelik', [(x * 0.5, -0.1, 3.3), (x * 0.9, -0.1, 3.7 + h * 0.6), (x * 1.0 + r, -0.05, 3.6 + h * 1.35)], (0.46, 0.50, 0.16), KY, b, n=18, seg=18, yassi=0.6)
    gozler(Y, 1.85, 0.30, 0.86, yuz, b)
    yanaklar(Y, 2.75, -1.35, 0.58, b)
    GA, GA2 = kece('gaga', '#ffab2b', 0.86), kece('gagak', '#e07f16', 0.86)
    ac = 0.62 if yuz == 'sevin' else 0.0
    ust = lambda x, y, z: (x * (1 - 0.55 * max(0, -y)), y, z * (1 - 0.6 * max(0, -y)) if z > 0 else z * 0.25)
    kure('gagaust', (0, -3.55, -0.62), (1.02, 1.75, 0.95), GA, b, rot=(10 - 10 * ac, 0, 0), sekil=ust, seg=48, hal=32)
    alt = lambda x, y, z: (x * (1 - 0.6 * max(0, -y)), y, z * (1 - 0.5 * max(0, -y)) if z < 0 else z * 0.2)
    if ac:
        kure('gagaic', (0, -3.6, -1.05), (0.72, 1.0, 0.55), AGIZ(), b, seg=32, hal=20)
    kure('gagaalt', (0, -3.45, -0.92 - 0.55 * ac), (0.80, 1.25, 0.70), GA2, b, rot=(8 + 26 * ac, 0, 0), sekil=alt, seg=40, hal=26)
    return Y


def bas_kurbaga(b, yuz):
    K_, KY = deri('kurbaga')
    Y = Kure(4.55, 3.7, 3.35)
    kure('kafa', (0, 0, 0), Y.r, K_, b, sekil=lambda x, y, z: (x * (1 - 0.06 * z), y, z), seg=96, hal=64)
    G = Kure(1.50, 1.40, 1.50)
    for s in (SOL, SAG):
        d = bos('gozluk', b, (s * 2.55, -1.0, 2.55))
        kure('tumsek', (0, 0, 0), G.r, K_, d, seg=56, hal=36)
        if yuz == 'sevin':
            mutlu_goz(G, 0, 0.05, 0.86, d)
        else:
            yama('ak', elips(1.12, 1.12, 40, 0, 0.10), G, KREM(), d, 0.10, (0, 0.10), 7)
            goz(G, s * -0.12, 0.08, 0.80, d)
        yama('burun', elips(0.17, 0.12, 16, s * 0.42, -0.05), Y, KY, b, 0.05, (s * 0.42, -0.05), 4)
    alin_dikisi(Y, 'kurbaga', 2.0, 0.5, b)
    yanaklar(Y, 3.05, -0.75, 0.66, b)
    if yuz == 'sevin':
        acik_agiz(Y, 0, -0.85, 1.95, 1.45, b)
    else:
        gulumse(Y, 0, -0.85, 2.15, 0.95, b, 0.15)
        for s in (SOL, SAG):
            yunle([(s * 2.02, -1.0), (s * 2.18, -0.78), (s * 2.42, -0.66)], Y, 0.11, b, n=16)
    # altın taç (yüzük): halka, beş uç, boncuklar
    t = bos('tac', b, (0, 0.15, 2.95), (6, 0, 0))
    A = ALTIN()
    n, v, f = 100, [], []
    for i in range(n):
        a = 2 * PI * i / n
        uc = abs(((a / (2 * PI) * 5 + 0.25) % 1) * 2 - 1)            # 1: uç, 0: çukur; öndeki uç tam ortada
        h = 1.15 + 1.45 * uc ** 1.15
        for q, z in ((1.62, 0.0), (1.70, 0.5), (1.72 + 0.10 * h, h), (1.46 + 0.10 * h, h), (1.40, 0.0)):
            v.append((q * COS(a), q * S(a), z))
    for i in range(n):
        for k in range(4):
            a, c = i * 5 + k, ((i + 1) % n) * 5 + k
            f.append((a, c, c + 1, a + 1))
    o = nesne('tacb', v, f, A, t)
    o.modifiers.new('y', 'BEVEL').width = 0.05
    for z, k in ((0.10, 0.20), (0.72, 0.10)):
        boru('cember', [(1.68 * COS(2 * PI * i / 40), 1.68 * S(2 * PI * i / 40), z) for i in range(41)], [k] * 41, A, t, n=90, seg=12)
    for i in range(5):
        a = -PI / 2 + 2 * PI * i / 5
        kure('top', (1.98 * COS(a), 1.98 * S(a), 2.72), 0.34, A, t, seg=24, hal=16)
        a += PI / 5
        kure('tas', (1.78 * COS(a - PI / 5), 1.78 * S(a - PI / 5), 1.22), (0.34, 0.34, 0.38), malzeme('otas', '#e8455f', 0.15, kaplama=0.9), t, seg=24, hal=16)
    return Y


def leke(cx, cz, r, faz):
    """Zürafa lekesi: köşeleri yuvarlak beşgen."""
    return [(cx + r * (1 + 0.045 * COS(5 * a + faz)) * COS(a), cz + r * 1.12 * (1 + 0.045 * COS(5 * a + faz)) * S(a)) for a in (2 * PI * i / 40 for i in range(40))]


def bas_zurafa(b, yuz):
    K_, KY = deri('zurafa')
    Y = Kure(3.45, 3.2, 3.2)
    kure('kafa', (0, 0, 0), Y.r, K_, b, seg=88, hal=60)
    m = bos('agizlik', b, (0, -1.75, -1.45))
    A = Kure(2.45, 2.0, 1.75)
    kure('agz', (0, 0, 0), A.r, KREM(), m, seg=72, hal=48)
    for s in (SOL, SAG):
        yama('burun', elips(0.20, 0.27, 20, s * 0.72, 0.62), A, KY, m, 0.05, (s * 0.72, 0.62), 4)
        boru('boynuz', [(s * 1.15, 0.0, 2.7), (s * 1.30, 0, 3.8), (s * 1.38, 0, 4.7)], (0.46, 0.40, 0.40), K_, b, n=14, seg=18)
        kure('boynuztop', (s * 1.40, 0, 5.05), (0.74, 0.74, 0.70), KY, b, seg=32, hal=20)
        k = bos('kulakb', b, (s * 2.55, 0.2, 1.80), (0, s * (56 if yuz == 'sevin' else 70), 0))
        kure('kulak', (0, 0, 0.92), (0.80, 0.42, 1.30), K_, k, sekil=lambda x, y, z: (x * (1 - 0.25 * z), y, z), seg=36, hal=24)
        kure('kulakic', (0, -0.22, 0.92), (0.50, 0.30, 0.90), PEMBE(), k, sekil=lambda x, y, z: (x * (1 - 0.25 * z), y, z), seg=30, hal=20)
    P = leke(0, 2.05, 0.72, 0.4)
    yama('leke', P, Y, KY, b, 0.10, (0, 2.05), 6)
    gozler(Y, 1.62, 0.62, 0.80, yuz, b)
    yanaklar(Y, 2.55, -0.55, 0.46, b)
    if yuz == 'sevin':
        acik_agiz(A, 0, -0.05, 1.05, 0.95, m)
    else:
        gulumse(A, 0, -0.12, 1.05, 0.50, m, 0.12)
    return Y


def _disler(b, y, z):
    kose = lambda x, yy, zz: (math.copysign(abs(x) ** 0.6, x), yy, math.copysign(abs(zz) ** 0.6, zz))
    for s in (SOL, SAG):
        kure('dis', (s * 0.25, y, z), (0.25, 0.16, 0.38), malzeme('odis', '#fffdf6', 0.45, isima=0.10), b, sekil=kose, seg=28, hal=18)


def bas_tavsan(b, yuz, mor=False, esne=0.0):
    ad = 'tavsanmor' if mor else 'tavsan'
    K_, KY = deri(ad)
    Y = Kure(4.10, 3.7, 3.65)
    kure('kafa', (0, 0, 0), Y.r, K_, b, sekil=lambda x, y, z: (x * (1 - 0.05 * z), y, z), seg=96, hal=64)
    a = 0.35 if yuz == 'sevin' else 0.0
    for s in (SOL, SAG):
        if mor and s == SAG:                                       # mor tavşanın sağ kulağı kıvrık
            kulak(b, [(1.45, 0.2, 2.6), (1.75 + a * 0.5, 0.15, 4.5), (2.35 + a, 0.0, 6.05), (3.55 + a, -0.25, 6.15), (4.15 + a * 0.9, -0.55, 4.85)], (0.80, 1.16, 1.16, 1.05, 0.42), K_, PEMBE(), 0.52)
        else:
            kulak(b, [(s * 1.45, 0.2, 2.6), (s * (1.80 + a * 0.6), 0.15 + esne * 0.3, 4.9), (s * (2.10 + a * 1.5), 0.05 + esne, 7.2), (s * (2.25 + a * 2.2), esne * 1.8, 9.0)], (0.82, 1.22, 1.12, 0.40), K_, PEMBE())
    if mor:                                                        # kulağının dibinde papatya
        c = bos('cicek', b, Vector((1.75, -1.55, 3.25)), (-32, 0, 22))
        for i in range(6):
            q = 2 * PI * i / 6
            kure('yaprak', (0.62 * COS(q), 0, 0.62 * S(q)), (0.44, 0.22, 0.44), KREM(), c, seg=24, hal=16)
        kure('gobek', (0, -0.16, 0), (0.42, 0.30, 0.42), kece('papatya', '#ffc93c', 0.88), c, seg=24, hal=16)
    alin_dikisi(Y, ad, 3.3, 1.5, b)
    gozler(Y, 1.85, 0.42, 0.86, yuz, b)
    yanaklar(Y, 2.85, -0.95, 0.60, b)
    if yuz == 'sevin':
        acik_agiz(Y, 0, -1.55, 0.95, 1.10, b)
        _disler(b, -3.50, -1.72)
    else:
        _disler(b, -3.42, -1.86)
    for s in (SOL, SAG):
        kure('agizlik', (s * 0.80, -3.05, -1.05), (1.02, 0.92, 0.82), KREM(), b, seg=44, hal=28)
    kure('burun', (0, -3.88, -0.62), (0.52, 0.34, 0.38), kece('oburun', '#ff6f8f', 0.88), b, sekil=lambda x, y, z: (x * (1 + 0.25 * z), y, z), seg=30, hal=20)
    return Y


def bas_fil(b, yuz):
    K_, KY = deri('fil')
    KP = kece('filkulak', '#f3b7c6', 0.90)
    Y = Kure(3.75, 3.5, 3.55)
    kure('kafa', (0, 0, 0), Y.r, K_, b, seg=96, hal=64)
    a = 10 if yuz == 'sevin' else 0
    for s in (SOL, SAG):
        k = bos('kulakb', b, (s * 2.45, 0.5, 0.75), (0, s * a, s * 16))
        kure('kulak', (s * 1.40, 0, -0.15), (1.95, 0.50, 2.70), K_, k, sekil=lambda x, y, z, s=s: (x * (1 + 0.10 * z), y, z), seg=64, hal=40)
        kure('kulakic', (s * 1.40, -0.30, -0.20), (1.35, 0.34, 1.95), KP, k, sekil=lambda x, y, z: (x * (1 + 0.10 * z), y, z), seg=48, hal=32)
    for x, dx, h in ((-0.35, -0.55, 0.95), (0.1, 0.05, 1.25), (0.5, 0.65, 0.95)):
        boru('perc', [(x, -0.3, 3.35), (x + dx * 0.4, -0.35, 3.55 + h * 0.6), (x + dx, -0.4, 3.45 + h)], (0.24, 0.22, 0.07), KY, b, n=12, seg=12)
    gozler(Y, 1.75, 0.62, 0.80, yuz, b)
    yanaklar(Y, 2.55, -0.75, 0.56, b)
    # hortum: boğumlu; sevinince ucu yana kalkar
    if yuz == 'sevin':
        acik_agiz(Y, -1.05, -1.15, 1.10, 1.10, b)
        H = [(0.1, -3.0, -0.30), (0.5, -4.3, -0.95), (1.35, -5.0, -1.75), (2.60, -5.1, -1.60), (3.20, -5.0, -0.35)]
    else:
        gulumse(Y, -0.1, -1.55, 1.85, 0.72, b, 0.13)
        H = [(0, -3.0, -0.35), (0.0, -4.4, -1.0), (0.0, -5.0, -2.6), (0.35, -5.1, -3.9), (1.25, -5.2, -4.25)]
    boru('hortum', H, (1.05, 1.02, 0.86, 0.74, 0.70), K_, b, n=90, seg=32, kabart=lambda t, q: 1 + 0.035 * COS(2 * PI * 9 * t))
    return Y


BAS = dict(serce=bas_serce, kurbaga=bas_kurbaga, zurafa=bas_zurafa, tavsan=bas_tavsan, tavsanmor=lambda b, y, esne=0.0: bas_tavsan(b, y, True, esne), fil=bas_fil)
BAS_ALT = dict(serce=2.9, kurbaga=2.55, zurafa=2.5, tavsan=2.85, tavsanmor=2.85, fil=2.75)       # başın ortası boynun ne kadar üstünde


# ================================================================ kukla
# el ve ayak yerleri kuklanın kendi birimiyle (boy çarpanından önce); x: resimde sağ, -y: bize doğru, z: yukarı
POZ = {
    'dur': dict(),
    'sevin': dict(kollar=((-4.9, -1.2, 7.6), (4.9, -1.2, 7.6))),
    'zipla': dict(kollar=((-4.7, -1.0, 7.9), (4.7, -1.0, 7.9)), ayaklar=((-1.75, -0.9, 0.9, -26), (1.75, 0.2, 0.25, 12))),
    'asili': dict(kollar=((1.7, -3.9, 6.3), (4.5, -1.8, 8.6)), ayaklar=((-1.5, -0.8, 0.5, -20), (1.0, 0.3, 0.0, 14)), egik=9),    # ip x ~ 4.4
    'cek': dict(kollar=((-1.0, -4.4, 4.3), (1.0, -5.0, 4.6)), ayaklar=((-1.5, -1.6, 0, -12), (1.5, 0.9, 0, 0)), yat=-10),
    'otur': dict(kollar=((-3.1, -2.2, 2.9), (3.1, -2.2, 2.9)), ayaklar=((-1.9, -3.4, 0.35, -62), (1.9, -3.4, 0.35, -62)), govde=-1.1),
    'degnek': dict(kollar=((-3.3, -1.3, 3.2), (4.9, -1.8, 7.4))),
}
GOVDE = [(0.9, 0.4), (1.05, 1.5), (1.7, 2.35), (2.8, 2.62), (4.2, 2.45), (5.4, 1.95), (6.1, 1.5)]


def kukla(kim, poz=None, tam=False, kollar=None, yuz='dur', ayaklar=None, bas=(0, 0, 0), don=0, boy=None, yer=(0, 0, 0), eb=None):
    """Bir kukla kurar, kök nesnesini döndürür. kim: serce, kurbaga, zurafa, tavsan, tavsanmor, fil. yuz: dur | sevin.
    tam=False parmak kuklası (kolsuz tüp). tam=True kollu ayaklı: poz POZ'dan ad ya da sözlük; kollar=((x,y,z) sol, (x,y,z) sağ) el yerleri,
    ayaklar=((x,y,z,uç açısı), …). bas=(öne, yana, dönüş) derece, don=gövdenin dönüşü (eksi: resimde sola bakar), boy=toplam yükseklik (birim).
    """
    kok = bos('kukla', eb or C.KOK, yer, (0, 0, don))
    P = dict(POZ[poz] if isinstance(poz, str) else (poz or {}))
    if tam:
        _tam(kim, kok, P, kollar or P.get('kollar'), ayaklar or P.get('ayaklar'), yuz, bas)
        kok.scale = ((boy / BOY[kim]) if boy else 0.8,) * 3
    else:
        _parmak(kim, kok, yuz, bas)
        if boy:
            kok.scale = (boy / BOY_P[kim],) * 3
    return kok


BOY = dict(serce=15.0, kurbaga=14.6, zurafa=18.7, tavsan=17.9, tavsanmor=17.9, fil=13.1)            # tam kuklanın çarpansız boyu ('dur', tepeden tırnağa)
BOY_P = dict(serce=17.0, kurbaga=16.9, zurafa=22.1, tavsan=20.2, tavsanmor=20.2, fil=15.6)


def _parmak(kim, kok, yuz, bas):
    fil = kim == 'fil'
    zb = {'zurafa': 14.2, 'serce': 8.0, 'fil': 8.4}.get(kim, 8.3)
    r0, r1 = (3.55, 3.05) if fil else (3.10, 2.70)
    if kim == 'zurafa':
        r1 = 2.15
    prof = [(-2 + (zb + 0.6 + 2) * i / 24, r0 + (r1 - r0) * max(0, (-2 + (zb + 2.6) * i / 24) / zb) ** 0.8) for i in range(25)]
    YG = Donel(prof)
    tup('govde', prof, orgu(kim, RENK[kim]), kok, 22 if not fil else 26)
    _sus(kim, YG, kok, 1.5, zb)
    b = bos('bas', kok, (0, 0, zb), bas)
    BAS[kim](bos('kafa', b, (0, -0.15, BAS_ALT[kim])), yuz)
    # boyunda örgü yaka: baş ile gövdeyi ayırır
    _yaka(kim, kok, zb - 0.35, r1)


def _yaka(kim, eb, z, r, k=0.62):
    n = 30 if r > 2.3 else 24
    boru('yaka', [((r + 0.10) * COS(2 * PI * i / 40 + PI / 2), (r + 0.10) * S(2 * PI * i / 40 + PI / 2), z) for i in range(41)], [k] * 41, deri(kim)[1], eb, n=n * 8, seg=16,
         kabart=lambda t, a: 1 + 0.10 * COS(2 * PI * n * t))


def _sus(kim, Y, eb, z0, z1, kanat=True):
    """Gövdeyi türüne göre süsler: karın yaması, kanat, leke."""
    m = (z0 + z1) / 2
    if kim == 'zurafa':
        KY = deri('zurafa')[1]
        for i, (x, z, r) in enumerate(((-0.95, 0.88, 0.86), (1.05, 0.72, 0.92), (-1.15, 0.50, 0.98), (1.0, 0.33, 0.98), (-0.95, 0.14, 0.95), (1.55, 0.06, 0.70))):
            c = (x, z0 + (z1 - z0) * z)
            P = leke(*c, r, i * 1.3)
            yama('leke', P, Y, KY, eb, 0.14, c, 7)
        return
    KR = {'fil': kece('filkarin', '#dcd6e4', 0.92, bump=0.25), 'kurbaga': kece('kurkarin', '#d8f2b4', 0.92, bump=0.25)}.get(kim, KREM())
    g, h = Y.r(m) * 0.60, (z1 - z0) * 0.44
    P = elips(g, h, 56, 0, m - 0.15)
    yama('karin', P, Y, KR, eb, 0.14, (0, m - 0.15), 9)
    dikis(oran(P, 0.86, (0, m - 0.15)), Y, deri(kim)[1], eb, 0.14)
    if kim == 'serce' and kanat:
        for s in (SOL, SAG):
            _kanat(eb, s, Vector((s * (Y.r(m + 1.4) - 0.15), -0.35, m + 1.9)), Vector((s * (Y.r(m) + 1.0), -0.9, m - 1.9)))


def _kanat(eb, s, a, u):
    KY = deri('serce')[1]
    o = (a + u) / 2 + Vector((s * 0.55, -0.1, 0))
    boru('kanat', [a, o, u], (0.62, 1.12, 0.30), KY, eb, n=26, seg=24, yassi=0.42)


def _tam(kim, kok, P, kollar, ayaklar, yuz, bas):
    K_, KY = deri(kim)
    g = bos('govde', kok, (0, 0, P.get('govde', 0)), (P.get('yat', 0), P.get('egik', 0), 0))
    en = 1.12 if kim == 'fil' else 1.0
    uz = 3.4 if kim == 'zurafa' else 0.0                            # zürafanın boynu
    N = [(z, r * en) for z, r in GOVDE]
    if uz:
        N = N[:-1] + [(6.0, 1.62), (7.6, 1.38), (10.8, 1.30)]
    prof = yumusak_kesit(N, 60)
    prof = sorted(prof)
    YG = Donel(prof)
    zb = prof[-1][0] - 0.2
    tup('govde', prof, orgu(kim, RENK[kim]), g, 18, 0.62)
    if kim == 'zurafa':
        for i, (x, z, r) in enumerate(((0.55, 9.9, 0.45), (-0.62, 8.8, 0.50), (0.62, 7.5, 0.55), (-0.70, 6.2, 0.60), (1.25, 5.2, 0.62), (-1.45, 4.3, 0.70), (1.55, 3.2, 0.72), (-0.35, 2.9, 0.78), (-1.75, 2.0, 0.55))):
            yama('leke', leke(x, z, r, i * 1.3), YG, KY, g, 0.12, (x, z), 6)
    else:
        _sus(kim, YG, g, 1.35, 5.5, kanat=False)
    b = bos('bas', g, (0, 0, zb), bas)
    f = BAS[kim]
    kafa = bos('kafa', b, (0, -0.15, BAS_ALT[kim]))
    f(kafa, yuz, esne=P.get('kulak', 0.0)) if kim.startswith('tavsan') else f(kafa, yuz)
    _yaka(kim, g, zb - 0.15, prof[-1][1] + 0.1, 0.42)
    # kollar: omuzdan ele, dirsek dışa ve aşağı bükülür
    kollar = kollar or ((-3.35, -1.5, 3.0), (3.35, -1.5, 3.0))
    kr = 0.80 if kim == 'fil' else 0.68
    for s, el in zip((SOL, SAG), kollar):
        if el is None:
            continue
        el = Vector(el)
        om = Vector((s * 1.75 * en, -0.25, 5.0))
        yon = el - om
        sark = max(0.15, 1.5 - 0.22 * yon.length)
        dir_ = (om + el) / 2 + Vector((s * sark * 0.55, 0.05, -sark * 0.75))
        if kim == 'serce':
            boru('kanat', [om, dir_, el], (0.72, 1.15, 0.36), KY, g, n=30, seg=26, yassi=0.42)
            continue
        boru('kol_' + ('sol' if s < 0 else 'sag'), [om, dir_, el], (kr, kr * 0.95, kr * 0.92), K_, g, n=26, seg=22)
        kure('el_' + ('sol' if s < 0 else 'sag'), el, kr * 1.28, KREM() if kim in ('tavsan', 'tavsanmor') else (KY if kim in ('zurafa', 'fil') else K_), g, seg=32, hal=20)
        if kim == 'kurbaga':
            u = yon.normalized()
            y_ = Vector((0, -1, 0)).cross(u).normalized() if abs(u.y) < 0.95 else Vector((1, 0, 0))
            for q in (-1, 0, 1):
                kure('parmak', el + u * 0.72 + y_ * q * 0.66 - u * abs(q) * 0.22, 0.42, K_, g, seg=20, hal=14)
    # ayaklar (köke bağlı: gövde eğilse de yerde kalır)
    ayaklar = ayaklar or ((-1.45, -0.7, 0, 0), (1.45, -0.7, 0, 0))
    dy = P.get('govde', 0)
    for s, a in zip((SOL, SAG), ayaklar):
        ax, ay, az, uc = (*a, 0)[:4]
        kal = Vector((s * 1.25 * en, -0.05, 2.15 + dy))
        ayak = Vector((ax, ay, az + 0.62))
        orta = (kal + ayak) / 2 + Vector((s * 0.12, -0.25, 0.05))
        boru('bacak', [kal, orta, ayak + Vector((0, 0.35, 0.15))], (0.95 * en, 0.82 * en, 0.72 * en), K_, kok, n=18, seg=22)
        d = bos('ayak', kok, ayak, (uc, 0, s * 10))
        kure('ayakb', (0, -0.55, 0), (1.05 * en, 1.55, 0.66), KREM() if kim in ('tavsan', 'tavsanmor') else KY, d, sekil=lambda x, y, z: (x * (1 - 0.12 * y), y, z * (1 - 0.12 * y)), seg=44, hal=28)
        if kim == 'kurbaga':
            for q in (-1, 0, 1):
                kure('parmak', (q * 0.82, -1.85 + 0.22 * abs(q), -0.10), (0.48, 0.52, 0.40), KY, d, seg=20, hal=14)
        elif kim == 'fil':
            for q in (-1, 0, 1):
                kure('tirnak', (q * 0.62, -1.95 + 0.20 * abs(q), 0.0), (0.27, 0.18, 0.27), KREM(), d, seg=16, hal=10)


def piksel(kok, ad, egim=10):
    """Kuklanın bir parçasının (el_sol, el_sag, bas...) resimdeki yeri: dayanaktan (sağa, aşağı) çizim pikseli."""
    bpy.context.view_layer.update()
    p = next(o for o in kok.children_recursive if o.name.startswith(ad)).matrix_world.translation
    e = math.radians(egim)
    return round(p.x * 10, 1), round(-10 * (p.y * S(e) + p.z * COS(e)), 1)


# ================================================================ parmak kuklası resimleri
OLCULER = dict(zurafa=(100, 240), fil=(120, 190))


def parmak(kim, yuz):
    def f():
        kukla(kim, yuz=yuz)
        g, y = OLCULER.get(kim, (100, 210))
        cekim(f'k_{kim}_{yuz}', g, y, g / 2, y, 3, 10)
    return f'k_{kim}_{yuz}', f


# ================================================================ eldiven: kuklalar parmaklarından çıkar (kod eldiveni kuklanın ÜSTÜNE çizer)
# parmak ağızlarının ortası (x, z; birim, dayanak üst orta) ve yana eğimi (derece, + = resimde sağa)
AGIZLAR = dict(serce=(-18.0, -3.6, 0), yuzuk=(-8.0, -1.2, 0), orta=(2.0, -0.3, 0), isaret=(12.0, -1.3, 0), bas=(18.7, -9.4, 38))


def _mansetli(eb, r, boy, mal, ilmek=24, dalma=0.6, kalin=0.0):
    """Haroşa lastik: ağzı önde hafifçe aşağı kavisli, kukla içinden çıkıyor görünür. Ağız z = 0'da, aşağı iner."""
    prof = [(-boy, r * 0.97), (-boy * 0.9, r + 0.12), (-boy * 0.5, r + 0.2), (-0.32, r + 0.2), (-0.10, r + 0.14), (0, r)]
    n = 240
    v, f = [], []
    for z, q in prof:
        for j in range(n):
            a = 2 * PI * j / n
            k = q + 0.13 * COS(ilmek * a) - 0.05
            v.append((k * COS(a), k * S(a) * 0.9, z - dalma * S(a) ** 2 * (1 + z / boy)))
    for i in range(len(prof) - 1):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    return nesne('manset', v, f, mal, eb)


def avuc():
    """Sol elin üstten görünen örgü eldiveni: dört yarım parmak, başparmak, bordo bilek lastiği. Dayanak üst kenarın ortası."""
    K_ = orgu('eldiven', '#fff0d4', 0.74, ilmek=(0.95, 0.72), kabar=0.55)
    K2 = kece('eldivenk', '#efd7ab', 0.90, bump=0.5)
    T = []
    for ad, (x, z, eg) in AGIZLAR.items():
        r = 3.62 if ad != 'bas' else 4.05
        yon = Vector((S(math.radians(eg)), 0, COS(math.radians(eg))))
        uc = Vector((x, 0, z)) - yon * (r + 1.15)
        dip = Vector((x * 0.95 - 0.2, 0, -11.0)) if ad != 'bas' else Vector((9.6, 0, -15.6))
        for i in range(11):
            p = uc.lerp(dip, i / 10)
            T.append((p.x, 0, p.z, r, r * 0.86, r))
        for i in range(12):                                          # parmağın düz ucu: lastiğin içinde biter, kavisin üstüne taşmaz
            a = 2 * PI * i / 12
            p = Vector((x, 0, z)) - yon * 2.75 + (Vector((yon.z, 0, -yon.x)) * COS(a) * (r - 1.45) + Vector((0, 1, 0)) * S(a) * (r * 0.86 - 1.45))
            T.append((p.x, p.y, p.z, 1.45, 1.45, 1.45))
        d = bos('agiz', C.KOK, (x, 0, z), (0, eg, 0))
        _mansetli(d, r, 2.9, K2, 24 if ad != 'bas' else 27)
    # avuç içi: yan yana küreler tek düz kütle olur; bileğe doğru daralır
    for z, a, b, r in ((-11.4, -17.2, 11.0, 3.9), (-13.6, -16.2, 10.6, 3.9), (-15.6, -14.4, 9.6, 3.9), (-17.5, -13.0, 8.6, 3.8)):
        T += [(a + (b - a) * i / 12, 0.1, z, r, r, r) for i in range(13)]
    kaynastir('el', T, K_, aralik=0.22, yumusat=16, seg=30, hal=18)
    # bilek: bordo haroşa lastik, üstünde altın şerit
    BR = kece('bilek', '#a3263c', 0.86, bump=0.5)
    n, X0, X1 = 340, -18.6, 13.8                                     # önü düz, yanları yuvarlak bant; oluklar x boyunca eşit aralıklı
    v, f = [], []
    PR = ((-15.55, -0.55), (-15.75, 0.0), (-16.3, 0.18), (-22, 0.18))
    for z, dis in PR:
        for j in range(n + 1):
            u = 2 * j / n - 1
            y = -(4.35 + dis) * max(0.0, 1 - abs(u) ** 7) ** 0.5
            v.append(((X0 + X1) / 2 + u * ((X1 - X0) / 2 + dis), y - 0.20 * COS(2 * PI * 27 * j / n), z - 0.35 * u * u))
    f = [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1) for i in range(len(PR) - 1) for j in range(n)]
    nesne('bilek', v, f, BR, C.KOK)
    ip('serit', [(-2.4 + 16.45 * u, -4.75 * max(0.0, 1 - abs(u) ** 7) ** 0.5, -17.3 - 0.35 * u * u) for u in (i / 24 - 1 for i in range(49))], 0.36, kece('serit', '#f2b84b', 0.86), uc=1.0, eb=C.KOK, n=420)
    cekim('avuc', 460, 190, 230, 0, 2, 0)


# ================================================================ tiyatro
def kadife(ad, r, r2, aralik, eksen='z'):
    m = malzeme(ad, r, 0.85, r2=r2, aralik=aralik, eksen=eksen)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Sheen Weight'].default_value, p.inputs['Sheen Roughness'].default_value = 0.55, 0.35
    p.inputs['Sheen Tint'].default_value = renk('#ff9aa2')
    return m


SIRMA = lambda: malzeme('osirma', '#f2b84b', 0.42, kaplama=0.35, isima=0.06)
SIRMA2 = lambda: malzeme('osirma2', '#d9942b', 0.5, kaplama=0.2)


def kumas(ad, nx, nz, yer, mal):
    """yer(u, v) → (x, y, z); u, v: 0..1."""
    v = [yer(j / nx, i / nz) for i in range(nz + 1) for j in range(nx + 1)]
    f = [(i * (nx + 1) + j, i * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j) for i in range(nz) for j in range(nx)]
    return nesne(ad, v, f, mal, C.KOK)


def perde():
    """Sol perde: yukarıda geniş, altın kordonla toplanmış, altta açılır. Dayanak sol üst köşe."""
    ZB, TOP = -50.0, 4.0

    def en(z):
        if z > ZB:
            u = min(1.0, (z - ZB) / -ZB)
            return 7.6 + 16.6 * u ** 0.66
        u = min(1.0, (ZB - z) / 34.0)
        return 7.6 + 7.4 * (1 - (1 - u) ** 2.0)
    F = 6.5

    def derin(q, z):
        s = 7.6 / en(z)
        return (0.75 + 0.85 * s) * S(2 * PI * F * q + 0.30 * S(z * 0.08)) + 0.30 * S(2 * PI * F * 2 * q + 1.0) - 1.6 * S(PI * q) * s
    M = kadife('perde', '#861a2e', '#b52c45', (-90, 0))
    kumas('perde', 280, 170, lambda u, v: (-2.0 + (en(TOP - 94 * v) + 2.0) * u, derin(u, TOP - 94 * v), TOP - 94 * v), M)
    Z = [TOP - 94 * i / 60 for i in range(61)]
    ip('kenar', [(en(z) + 0.10, derin(1, z) - 0.2, z) for z in Z], 0.46, SIRMA(), uc=1.0, eb=C.KOK, n=700)
    for dz, k in ((0.55, 0.62), (-0.55, 0.62)):
        ip('kordon', [(-2.0, -1.2, ZB + 1.8 + dz), (1.6, -3.1, ZB + 0.3 + dz), (5.0, -3.4, ZB - 0.1 + dz), (8.4, -1.2, ZB + 0.9 + dz)], k, SIRMA(), uc=1.0, eb=C.KOK, n=160)
    for x, b, eg in ((5.2, 6.4, 0.5), (6.9, 5.2, 1.5)):
        ip('sark', [(5.4, -3.8, ZB), (x, -4.2, ZB - 1.4), (x + eg * 0.4, -4.2, ZB - 3.0)], 0.30, SIRMA2(), uc=1.0, eb=C.KOK, n=60)
        kure('topuz', (x + eg * 0.4, -4.2, ZB - 3.6), (0.95, 0.95, 0.85), SIRMA(), C.KOK, seg=36, hal=24)
        boru('puskul', [(x + eg * 0.4, -4.2, ZB - 4.1), (x + eg * 0.55, -4.25, ZB - 5.4), (x + eg * 0.7, -4.25, ZB - 4.1 - b)], (0.62, 0.86, 1.25), SIRMA(), C.KOK, n=26, seg=72, kabart=lambda t, a: 1 + 0.07 * COS(18 * a) * min(1, t * 3))
        boru('bant', [(x + eg * 0.45 + 0.66 * COS(2 * PI * i / 16), -4.2 + 0.66 * S(2 * PI * i / 16), ZB - 4.5) for i in range(17)], [0.17] * 17, SIRMA2(), C.KOK, n=34, seg=8)
    kure('dugum', (5.3, -3.9, ZB + 0.1), (1.15, 0.9, 1.2), SIRMA(), C.KOK, seg=36, hal=24)
    cekim('perde', 260, 860, 0, 0, 1.5, 0)


def sacak():
    """Üstteki kıvrımlı saçak: iki kavis (18 birimde bir yinelenir), altın sırma ve püskül; yatayda dikişsiz. Dayanak sol üst köşe."""
    M, G = kadife('sacak', '#84182c', '#ab2a40', (-8.4, 0.5)), 18.0
    for k in range(-1, 4):
        cx = (k + 0.5) * G

        def yer(u, v):
            q = 2 * u - 1
            sark = (3.4 + 3.5 * (1 - q * q)) * v
            return (cx + q * G / 2, -0.5 - 1.5 * v * (1 - q * q) - 0.50 * S(2 * PI * 2.4 * v) * (1 - 0.45 * q * q) * min(1, v * 5), 0.8 - sark)
        kumas('kavis', 72, 34, yer, M)
        alt = [yer(j / 36, 1) for j in range(37)]
        for j in range(54):
            p = Vector(yer((j + 0.5) / 54, 1))
            boru('tel', [p + Vector((0, -0.05, 0)), p + Vector((0, -0.10, -0.85)), p + Vector((0, -0.05, -1.55))], (0.15, 0.19, 0.16), SIRMA() if j % 2 else SIRMA2(), C.KOK, n=6, seg=8)
        ip('serit', [(p[0], p[1] - 0.18, p[2]) for p in alt], 0.36, SIRMA(), uc=1.0, tur=11, eb=C.KOK, n=240)
        # kavislerin birleştiği yerde kordon püskülü
        x = k * G
        kure('topuz', (x, -1.35, -2.9), (0.80, 0.70, 0.80), SIRMA(), C.KOK, seg=32, hal=20)
        boru('puskul', [(x, -1.35, -3.4), (x, -1.4, -4.5), (x, -1.4, -6.9)], (0.52, 0.72, 0.98), SIRMA(), C.KOK, n=22, seg=60, kabart=lambda t, a: 1 + 0.07 * COS(15 * a) * min(1, t * 3))
        boru('bant', [(x + 0.56 * COS(2 * PI * i / 16), -1.35 + 0.56 * S(2 * PI * i / 16), -3.75) for i in range(17)], [0.15] * 17, SIRMA2(), C.KOK, n=34, seg=8)
        ip('ask', [(x, -0.9, 0.9), (x, -1.2, -1.0), (x, -1.35, -2.5)], 0.30, SIRMA2(), uc=1.0, eb=C.KOK, n=60)
    ip('ust', [(-20 + 4 * i, -0.75, -0.42) for i in range(24)], 0.40, SIRMA(), uc=1.0, tur=46, eb=C.KOK, n=1500)        # 2 birimde bir büküm: döşenir
    cekim('sacak', 360, 96, 0, 0, 2, 0)


def dongu_ahsap(ad, r1, r2, L, kay):
    """Damarı x'te L boyunca yinelenen ahşap (çember üstünde gezen gürültü); kay: her tahtanın kendi damarı."""
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = bpy.data.materials.new(ad)
    nt = m.node_tree
    M = _mat(nt)
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value, p.inputs['Coat Weight'].default_value = 0.6, 0.12
    gm, ay, b = (nt.nodes.new(t) for t in ('ShaderNodeNewGeometry', 'ShaderNodeSeparateXYZ', 'ShaderNodeCombineXYZ'))
    nt.links.new(gm.outputs['Position'], ay.inputs[0])
    aci = M('MULTIPLY', ay.outputs[0], 2 * PI / L)
    nt.links.new(M('MULTIPLY', M('COSINE', aci), 1.5), b.inputs[0])
    nt.links.new(M('ADD', M('MULTIPLY', M('SINE', aci), 1.5), kay * 7.3), b.inputs[1])
    nt.links.new(M('MULTIPLY', ay.outputs[2], 1.5), b.inputs[2])
    n, ram = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeValToRGB')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = 1.0, 5, 0.35
    nt.links.new(b.outputs[0], n.inputs['Vector'])
    ram.color_ramp.elements[0].position, ram.color_ramp.elements[1].position = 0.30, 0.70
    ram.color_ramp.elements[0].color, ram.color_ramp.elements[1].color = renk(r1), renk(r2)
    nt.links.new(n.outputs[0], ram.inputs[0])
    nt.links.new(ram.outputs[0], p.inputs['Base Color'])
    return m


def zemin():
    """Ahşap sahne: yatay tahtalar öne doğru genişler, kontrast düşük; 80 birimde bir yinelenir. Dayanak sol üst köşe."""
    L, z = 80.0, 0.12
    nesne('dip', [(-90, -0.55, -40), (170, -0.55, -40), (170, -0.55, 4), (-90, -0.55, 4)], [(0, 1, 2, 3)], malzeme('odip', '#a8744a', 0.8, isima=0.35), C.KOK, duz=True)
    TON = (('#bd8450', '#c98f5a'), ('#b97f4c', '#c58a55'), ('#c1884f', '#cd945f'), ('#bb8249', '#c78d58'))
    EK = ((9, 41), (27, 63), (3, 50), (20, 70), (36, 58), (12, 46))
    for i, h in enumerate((4.0, 4.4, 5.0, 5.6, 6.3, 7.2)):
        a, b = EK[i]
        for j, (x0, x1) in enumerate(((a, b), (b, a + L))):
            r = TON[(i * 3 + j * 2 + i // 2) % 4]
            m = dongu_ahsap(f'tahta{i}{j}', *r, L, i * 2 + j)
            for k in (-1, 0, 1):
                kutu('tahta', ((x0 + x1) / 2 + k * L, 0, z - h / 2), (x1 - x0 - 0.05, 2, h - 0.05), m, pah=0.13, parca=3)
                for x in (x0 + 0.8, x1 - 0.8):
                    for dz in (0.26, 0.74):
                        kure('civi', (x + k * L, -1.0, z - h * dz), (0.20, 0.07, 0.20), malzeme('ociv', '#a06a3c', 0.5), C.KOK, seg=14, hal=8)
        z -= h
    cekim('zemin', 800, 300, 0, 0, 1.5, 0)


def deneme(kim, poz, yuz, **k):
    """Tam kukla örneği (depoya girmez): poz ve birim denetimi."""
    def f():
        kok = kukla(kim, poz, True, yuz=yuz, boy=14, **k)
        cekim(f'x_{kim}_{poz}', 170, 170, 85, 158, 3, 10)
        if kim != 'serce':
            OLCU[f'x_{kim}_{poz}'].update(sol=piksel(kok, 'el_sol'), sag=piksel(kok, 'el_sag'))
    return f'x_{kim}_{poz}', f


calistir([parmak(k, y) for y in ('dur', 'sevin') for k in ('serce', 'kurbaga', 'zurafa', 'tavsan', 'tavsanmor', 'fil')]
         + [('avuc', avuc), ('perde', perde), ('sacak', sacak), ('zemin', zemin)]
         + [deneme('tavsan', 'asili', 'dur'), deneme('kurbaga', 'cek', 'dur', don=-42), deneme('zurafa', 'degnek', 'sevin'), deneme('fil', 'dur', 'dur'), deneme('tavsan', 'otur', 'sevin'),
            deneme('tavsanmor', 'zipla', 'sevin'), deneme('serce', 'sevin', 'sevin'), deneme('kurbaga', 'sevin', 'sevin'), deneme('fil', 'sevin', 'sevin'), deneme('zurafa', 'dur', 'dur')],
         gunes=2.55, dolgu=0.85, arka=0.8, dunya=('#eef0ff', 0.60))
