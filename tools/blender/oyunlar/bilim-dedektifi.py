"""Bilim Dedektifi — "Karışan Müze": sekiz salonun maket sahnesi, aranan nesneler, örtüler, büyüteç, dedektif Zıp ve müze (bkz. arac.py).

Sahne 1440 × 900 çizim pikselidir (144 × 90 birim), kamera EGS derece yukarıdan bakar. Nesnelerin durduğu üç sıra ekranda
y = 380, 600, 820'dir (SIRA); oyundaki noktalar (js/vakalar.js) buna göre yazılıdır.
Nesneler kendi ölçüsünde kurulur, nesne_cek() hepsini aynı boya getirir: dayanak yerde duranda alt orta, asılı / uçanda orta.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI2 = math.sin, math.cos, 2 * math.pi
EGS, EGN = 18, 12                             # sahne ve nesne kamerasının eğimi
SIRA = (380, 600, 820)
SE, CE = S(math.radians(EGS)), COS(math.radians(EGS))

SIYAH = lambda: malzeme('siyah', '#2a1a2e', 0.14, kaplama=0.8)
BEYAZ = lambda: malzeme('beyaz', '#ffffff', 0.35, isima=0.18)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=1.0)
PEMBE = lambda: malzeme('allik', '#ff9aa8', 0.7)
AGIZ = lambda: malzeme('agizic', '#7c2338', 0.6)
DIL = lambda: malzeme('dil', '#ff7f8f', 0.4, kaplama=0.4)
PIRINC = lambda: malzeme('pirinc', '#d9a441', 0.22, kaplama=0.7, metal=0.35, isima=0.10)
METAL = lambda: malzeme('metal', '#c3ccd8', 0.25, kaplama=0.6, metal=0.45, isima=0.05)
KOYUM = lambda: malzeme('koyum', '#3d4660', 0.45, kaplama=0.3)
AHSAP = lambda: malzeme('ahsap', '#b9773f', 0.6, r2='#e0a869', aralik=(-3, 3), gurultu=0.08, gurultu_olcek=1.4)
m_ = malzeme


# ---------------------------------------------------------------- araçlar
KUR = {'boy': 0}                               # boy > 0: nesne_cek çekmez, nesneyi o boyda (birim) KOK'ta bırakır


def nesne_cek(ad, boy=84, asili=False, kat=2.3, egim=EGN, donuk=0, isik=None):
    """KOK'un altındakileri ölçer, uzun kenarı `boy` piksele getirip çeker."""
    e = math.radians(egim)
    C.KOK.rotation_euler = (0, 0, math.radians(donuk))
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    x0 = v0 = 1e9
    x1 = v1 = -1e9
    for o in C.KOK.children_recursive:
        if o.type not in ('MESH', 'CURVE'):
            continue
        oe = o.evaluated_get(dg)
        me = oe.to_mesh()
        W = o.matrix_world
        for t in me.vertices:
            p = W @ t.co
            v = p.y * S(e) + p.z * COS(e)
            x0, x1, v0, v1 = min(x0, p.x), max(x1, p.x), min(v0, v), max(v1, v)
        oe.to_mesh_clear()
    k = (KUR['boy'] or boy / 10) / max(x1 - x0, v1 - v0)
    C.KOK.scale = (k,) * 3
    if KUR['boy']:
        KUR['alt'] = v0 * k / COS(e)
        KUR['ox'], KUR['oz'] = (x0 + x1) / 2 * k, (v0 + v1) / 2 * k / COS(e)
        return
    gen, yuk = math.ceil((x1 - x0) * k * 10) + 6, math.ceil((v1 - v0) * k * 10) + 6
    kamera(gen, yuk, (x0 + x1) / 2 * k, (v0 + v1) / 2 * k / COS(e), kat, egim)
    OLCU[ad] = dict(w=gen, h=yuk, ax=gen / 2, ay=yuk / 2 if asili else yuk - 3)
    bpy.context.view_layer.update()
    geri = isik_ayari(**isik) if isik else None
    cek(os.path.join(arguman('cikis'), ad + '.png'))
    if geri:
        geri()


def torna(ad, profil, mal, eb=None, yer=(0, 0, 0), rot=(0, 0, 0), n=56, sik=1, kabart=None):
    """(r, z) çizgisini z ekseninde döndürür: bardak, şişe, tabak."""
    P = profil if sik == 1 else [(max(0.0, p.x), p.y) for p in egri([Vector((r, z)) for r, z in profil], sik * len(profil))]
    v, f = [], []
    for i, (r, z) in enumerate(P):
        for j in range(n):
            a = PI2 * j / n
            q = r * (kabart(i / (len(P) - 1), a) if kabart else 1)
            v.append((q * COS(a), q * S(a), z))
    for i in range(len(P) - 1):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    f.append(tuple(range(n))[::-1])
    f.append(tuple((len(P) - 1) * n + j for j in range(n)))
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def halka(ad, r, kalin, mal, eb=None, yer=(0, 0, 0), rot=(0, 0, 0), rz=None, n=64, seg=14, a0=0, a1=360):
    """xz düzleminde duran halka (ya da yay)."""
    rz = rz or r
    A = [math.radians(a0 + (a1 - a0) * i / 32) for i in range(33)]
    o = boru(ad, [(r * COS(a), 0, rz * S(a)) for a in A], [kalin] * 33, mal, eb or C.KOK, n=n, seg=seg)
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def cam(ad, r, orta=0.22, kenar=0.85, puruz=0.08):
    """Saydam cam: ortası görünmez, kenarı renkli. Zemini saydam çekimde de doğru karışır."""
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = malzeme(ad, r, puruz, kaplama=0.8, isima=0.12)
    nt = m.node_tree
    lw, mr = nt.nodes.new('ShaderNodeLayerWeight'), nt.nodes.new('ShaderNodeMapRange')
    lw.inputs['Blend'].default_value = 0.35
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = orta, kenar
    nt.links.new(lw.outputs['Facing'], mr.inputs['Value'])
    nt.links.new(mr.outputs[0], nt.nodes['Principled BSDF'].inputs['Alpha'])
    return m


def daire(r, n=48, x=0.0, z=0.0, rz=None):
    return [(x + r * COS(PI2 * i / n), z + (rz or r) * S(PI2 * i / n)) for i in range(n)]


def yildiz_p(r, ic=0.5, n=5, x=0, z=0):
    return [(x + (r if i % 2 == 0 else r * ic) * COS(math.pi / 2 + math.pi * i / n), z + (r if i % 2 == 0 else r * ic) * S(math.pi / 2 + math.pi * i / n)) for i in range(2 * n)]


def goz(x, y, z, r, eb=None, bak=0.0, iris=None):
    eb = eb or C.KOK
    kure('gozak', (x, y, z), (r, r * 0.66, r * 1.08), BEYAZ(), eb, seg=36, hal=24)
    if iris:
        kure('iris', (x + bak * r, y - r * 0.22, z), (r * 0.84, r * 0.48, r * 0.90), m_('iris' + iris, iris, 0.3, kaplama=0.5), eb, seg=32, hal=20)
    kure('goz', (x + bak * r, y - r * 0.40, z - 0.02 * r), (r * 0.60, r * 0.36, r * 0.70), SIYAH(), eb, seg=28, hal=18)
    kure('isik', (x + bak * r - r * 0.20, y - r * 0.74, z + r * 0.28), r * 0.20, PARLAK(), eb, seg=12, hal=8)


def gulus(x, y, z, r, eb=None, kalin=0.12):
    boru('gulus', [(x - r, y + r * 0.22, z + r * 0.20), (x - r * 0.45, y - r * 0.06, z - r * 0.18), (x + r * 0.45, y - r * 0.06, z - r * 0.18), (x + r, y + r * 0.22, z + r * 0.20)], (r * kalin * 0.8, r * kalin, r * kalin, r * kalin * 0.8), SIYAH(), eb or C.KOK, n=16, seg=8)


def allik(rx, y, z, eb=None, r=0.2):
    for s in (-1, 1):
        kure('allik', (s * rx, y, z), (r, r * 0.5, r * 0.7), PEMBE(), eb or C.KOK, rot=(0, 0, s * 34), seg=18, hal=12)


# ---------------------------------------------------------------- sahne araçları
def yp(px, py, y=0.0):
    """Ekrandaki (px, py) noktasının y derinliğindeki dünya konumu."""
    return ((px - 720) / 10, y, ((450 - py) / 10 - y * SE) / CE)


def sahne_cek(ad, kat=1.0, isik=None):
    kamera(1440, 900, 0, 0, kat, EGS)
    OLCU[ad] = dict(w=1440, h=900, ax=0, ay=0)
    bpy.context.view_layer.update()
    geri = isik_ayari(**isik) if isik else None
    cek(os.path.join(arguman('cikis'), ad + '.png'))
    if geri:
        geri()


def fon(r1, r2, y=90, z0=-60, z1=60):
    """Arkadaki düz renk geçişi (gölge almaz)."""
    m = m_('fon' + r1 + r2, r1, 1.0, r2=r2, aralik=(z0, z1), isima=0.75)
    m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
    return nesne('fon', [(-110, y, -120), (110, y, -120), (110, y, 120), (-110, y, 120)], [(0, 1, 2, 3)], m, C.KOK, duz=True)


def teras(sira, der, mal_ust, mal_yuz, dalga=0.0, faz=0.0, dudak=1.2, sarkma=0.0, y0=0.0, boy=40, tohum=1):
    """Sahneyi enine geçen basamak: üstünün ortası ekranda SIRA[sira] çizgisindedir. Döndürür: üst yüzeyin z'si, ön kenarın y'si (işlev)."""
    py = SIRA[sira] if isinstance(sira, int) and sira < 3 else sira
    z = yp(0, py, y0)[2]
    rnd = random.Random(tohum)
    F = [(rnd.uniform(0.03, 0.09), rnd.uniform(0, 6)) for _ in range(3)]
    on = lambda x: y0 - der / 2 + dalga * sum(S(x * w * (k + 1) * 0.8 + f + faz) for k, (w, f) in enumerate(F)) / 1.6
    n = 260
    X = [-82 + 164 * i / n for i in range(n + 1)]
    if sarkma:                                                    # çim / kum örtü: kenardan yumuşak dilimler hâlinde sarkar
        ust = lambda x: [(y0 + der / 2 + 10, 0), (on(x) + dudak, 0), (on(x) + 0.45 * dudak, -0.12 * dudak), (on(x) + 0.1 * dudak, -0.5 * dudak), (on(x), -dudak), (on(x) + 0.05, -dudak - sarkma * (0.45 + 0.55 * abs(S(x * 0.42 + 1.3 * S(x * 0.13 + faz))))), (on(x) + 0.9, -dudak - sarkma * (0.45 + 0.55 * abs(S(x * 0.42 + 1.3 * S(x * 0.13 + faz)))) + 0.2)]
        serit('ortu', X, ust, z, mal_ust)
        serit('yuz', X, lambda x: [(on(x) + 0.9, -0.5), (on(x) + 0.9, -boy)], z, mal_yuz)
    else:
        serit('ust', X, lambda x: [(y0 + der / 2 + 10, 0), (on(x) + dudak, 0), (on(x) + 0.45 * dudak, -0.12 * dudak), (on(x) + 0.1 * dudak, -0.5 * dudak), (on(x), -dudak)], z, mal_ust)
        serit('yuz', X, lambda x: [(on(x), -dudak), (on(x), -boy)], z, mal_yuz)
    return z, on


def serit(ad, X, profil, z, mal):
    v, f, k = [], [], None
    for x in X:
        P = profil(x)
        k = len(P)
        v += [(x, y, z + h) for y, h in P]
    for i in range(len(X) - 1):
        for j in range(k - 1):
            a = i * k + j
            f.append((a, a + 1, a + k + 1, a + k))
    return nesne(ad, v, f, mal, C.KOK)


def koy(px, py, y=0.0, o=1.0, don=0):
    """Süs için geçici kök: kurulan parçalar sahnenin (px, py) noktasında, o ölçeğinde durur."""
    b = bos('koy', C.KOK, yp(px, py, y), (0, 0, don))
    b.scale = (o,) * 3
    return b


class yerinde:
    """with yerinde(px, py, y, o): … içinde C.KOK o noktadır (arac.py'nin hazır parçaları KOK'a bağlanır)."""
    def __init__(self, *a, **k):
        self.a, self.k = a, k

    def __enter__(self):
        self.eski = C.KOK
        C.KOK = koy(*self.a, **self.k)
        return C.KOK

    def __exit__(self, *_):
        C.KOK = self.eski


# ================================================================ 1. ORMAN
def tilki():
    T, T2, B, KY = m_('tilki', '#ee7b2b', 0.65, sss=0.08, r2='#ff9f4d', aralik=(-1.3, 1.3)), m_('tilki2', '#e06a1c', 0.65, sss=0.08), m_('tilkib', '#fff4e2', 0.7, sss=0.1), m_('tilkik', '#4a2a22', 0.6)
    g = C.KOK
    kuyruk = m_('tkuyruk', '#e8701f', 0.7, r2='#fff4e2', nitelik='t', aralik=(0.66, 0.78))
    boru('kuyruk', [(0.6, 1.0, 0.7), (1.7, 0.7, 0.55), (2.55, 0.2, 1.1), (2.75, 0.0, 2.2), (2.25, 0.0, 3.15)], (0.38, 0.72, 0.92, 0.78, 0.08), kuyruk, g, n=60, seg=30)
    kure('govde', (0, 0.25, 1.65), (1.12, 1.05, 1.60), T2, g, sekil=lambda x, y, z: (x * (1 - 0.2 * z), y * (1 - 0.2 * z), z), seg=60, hal=40)
    kure('gogus', (0, -0.42, 1.85), (0.74, 0.72, 1.12), B, g, seg=40, hal=28)
    for s in (-1, 1):
        kure('but', (s * 0.88, 0.15, 0.78), (0.60, 0.86, 0.78), T2, g, seg=36, hal=24)
        boru('kol', [(s * 0.46, -0.62, 1.7), (s * 0.44, -0.92, 0.95), (s * 0.42, -1.0, 0.30)], (0.33, 0.29, 0.27), m_('tkol', '#ee7b2b', 0.65, r2='#4a2a22', nitelik='t', aralik=(0.45, 0.6)), g, n=20, seg=18)
        kure('pati', (s * 0.42, -1.16, 0.22), (0.31, 0.42, 0.22), KY, g, seg=24, hal=14)
    k = bos('kafa', g, (0, -0.30, 3.70), (0, 0, 0))
    kure('kafa', (0, 0, 0), (1.36, 1.14, 1.08), T, k, sekil=lambda x, y, z: (x * (1 + 0.12 * z), y, z), seg=70, hal=46)
    for s in (-1, 1):
        kure('yanak', (s * 0.60, -0.62, -0.38), (0.74, 0.62, 0.54), B, k, seg=40, hal=26)
        b = bos('kulak', k, (s * 0.84, 0.05, 0.86), (0, s * 14, 0))
        siv = lambda x, y, z: (x * (1 - 0.62 * max(-0.3, z)), y, z)
        kure('kulakd', (0, 0, 0.25), (0.52, 0.26, 0.92), m_('tkulak', '#ee7b2b', 0.65, r2='#4a2a22', aralik=(0.35, 0.75)), b, sekil=siv, seg=36, hal=26)
        kure('kulaki', (0, -0.16, 0.16), (0.30, 0.16, 0.62), m_('tkulaki', '#ffd9bd', 0.7), b, sekil=siv, seg=30, hal=20)
        goz(s * 0.50, -0.92, 0.10, 0.25, k)
    kure('burunluk', (0, -1.12, -0.36), (0.44, 0.66, 0.34), T, k, sekil=lambda x, y, z: (x * (1 + 0.35 * y), y, z), seg=36, hal=24)
    kure('burunalt', (0, -1.08, -0.50), (0.40, 0.58, 0.26), B, k, sekil=lambda x, y, z: (x * (1 + 0.35 * y), y, z), seg=30, hal=20)
    kure('burun', (0, -1.74, -0.26), (0.19, 0.15, 0.15), SIYAH(), k, seg=20, hal=14)
    nesne_cek('n_tilki', 88, donuk=22)


def baykus():
    TY, KO, KR = m_('bay', '#a5713f', 0.8, r2='#c99255', aralik=(-1.5, 2.0), sss=0.04), m_('bayk', '#744a28', 0.8), m_('baykr', '#fbe9cd', 0.8)
    TUR = m_('gaga', '#ffab2e', 0.4, kaplama=0.5)
    g = C.KOK
    d = bos('kutuk', g, (0, 0, 0))                                 # tünediği kütük: yerde de durabilsin
    boru('kutuk', [(0, 0, 0), (0, 0, 0.25), (0, 0, 0.45)], (1.50, 1.32, 1.28), m_('ktk', '#8a5a38', 0.85, gurultu=0.12, gurultu_olcek=1.5), d, n=24, seg=50, kabart=lambda t, a: 1 + 0.04 * COS(9 * a) + 0.10 * (1 - t) ** 3 * COS(5 * a))
    kure('kesit', (0, 0, 0.98), (1.20, 1.20, 0.40), m_('ksk', '#e8bd86', 0.8), d, sekil=lambda x, y, z: (x, y, max(-0.1, min(z, 0.35))), seg=40, hal=20)
    b = bos('b', g, (0, 0, 1.12))
    kure('govde', (0, 0.1, 1.75), (1.55, 1.30, 1.90), TY, b, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y * (1 - 0.10 * z), z), seg=60, hal=44)
    kure('gogus', (0, -0.52, 1.45), (1.12, 0.94, 1.42), KR, b, seg=44, hal=30)
    for z in (0.85, 1.40, 1.95):
        for x in ((-0.5, 0, 0.5) if z != 1.40 else (-0.25, 0.25, -0.75, 0.75)):
            y = -0.52 - 0.94 * math.sqrt(max(0, 1 - (x / 1.12) ** 2 - ((z - 1.45) / 1.42) ** 2))
            boru('tuy', [(x - 0.13, y + 0.02, z + 0.08), (x, y - 0.03, z - 0.07), (x + 0.13, y + 0.02, z + 0.08)], (0.04, 0.055, 0.04), m_('tuyl', '#b98450', 0.8), b, n=8, seg=8)
    for s in (-1, 1):
        kure('kanat', (s * 1.42, 0.05, 1.60), (0.46, 0.98, 1.50), KO, b, rot=(0, s * -8, 0), sekil=lambda x, y, z: (x, y * (1 + 0.25 * z), z), seg=40, hal=30)
        for q in (-1, 0, 1):
            kure('pence', (s * 0.55 + 0.22 * q, -0.95, 0.02), (0.13, 0.34, 0.15), TUR, b, seg=14, hal=10)
        kure('yuz', (s * 0.60, -0.82, 3.42), (0.80, 0.56, 0.82), KR, b, seg=44, hal=28)
        goz(s * 0.58, -1.20, 3.48, 0.50, b, bak=-0.08 * s, iris='#ffb52e')
        boru('kas', [(s * 0.20, -1.12, 4.22), (s * 0.72, -0.92, 4.50), (s * 1.28, -0.40, 5.05)], (0.15, 0.24, 0.03), KO, b, n=16, seg=14)
    kure('kafa', (0, 0.05, 3.48), (1.58, 1.22, 1.14), TY, b, seg=60, hal=40)
    kure('gaga', (0, -1.36, 3.10), (0.22, 0.28, 0.32), TUR, b, sekil=lambda x, y, z: (x * (1 + 0.45 * z), y, z), seg=24, hal=16)
    nesne_cek('n_baykus', 88, donuk=16)


def kurbaga():
    Y, Y2, A = m_('kurb', '#5cb53c', 0.35, kaplama=0.4, r2='#8fd957', aralik=(-0.9, 1.0), sss=0.08), m_('kurb2', '#4a9c33', 0.4, kaplama=0.4), m_('kurba', '#f2f3b6', 0.5, sss=0.1)
    g = C.KOK
    kure('govde', (0, 0.30, 1.15), (1.62, 1.55, 1.12), Y, g, sekil=lambda x, y, z: (x, y, z * (1 + 0.10 * y)), seg=60, hal=40)
    kure('karin', (0, -0.35, 0.86), (1.34, 1.10, 0.80), A, g, seg=44, hal=28)
    for s in (-1, 1):
        kure('but', (s * 1.50, 0.45, 0.80), (0.72, 1.10, 0.74), Y2, g, rot=(0, 0, s * -14), seg=40, hal=26)
        for q in (-1, 0, 1):
            kure('arka', (s * (1.62 + 0.26 * q), -0.62 - 0.06 * abs(q), 0.13), (0.15, 0.42, 0.13), Y2, g, rot=(0, 0, s * (10 + 16 * q)), seg=16, hal=10)
            kure('on', (s * (0.80 + 0.22 * q), -1.42, 0.12), (0.12, 0.30, 0.12), Y, g, rot=(0, 0, 14 * q), seg=16, hal=10)
        boru('kol', [(s * 1.0, -0.62, 1.05), (s * 0.98, -1.12, 0.62), (s * 0.80, -1.25, 0.16)], (0.30, 0.25, 0.20), Y, g, n=16, seg=16)
        kure('gozt', (s * 0.78, -0.42, 2.18), (0.56, 0.52, 0.54), Y, g, seg=36, hal=24)
        goz(s * 0.80, -0.72, 2.26, 0.40, g, bak=-0.05 * s)
        kure('benek', (s * 0.75, 0.55, 2.10), (0.26, 0.26, 0.10), Y2, g, seg=18, hal=10)
    boru('agiz', [(-1.18, -0.98, 1.50), (-0.7, -1.32, 1.28), (0, -1.44, 1.20), (0.7, -1.32, 1.28), (1.18, -0.98, 1.50)], (0.05, 0.07, 0.07, 0.07, 0.05), m_('kagiz', '#2f5f22', 0.6), g, n=30, seg=10)
    for s in (-1, 1):
        kure('delik', (s * 0.16, -1.36, 1.72), (0.05, 0.04, 0.05), m_('kagiz', '#2f5f22', 0.6), g, seg=10, hal=8)
    nesne_cek('n_kurbaga', 82, donuk=14)


def kirpi():
    D, KR, KR2 = m_('kirdik', '#7a4a2a', 0.7, r2='#e8bd84', nitelik='t', aralik=(0.35, 1.0)), m_('kirpi', '#ffdfb0', 0.75, sss=0.12), m_('kirayak', '#c47a48', 0.7)
    b = C.KOK
    for s in (-1, 1):
        for q in (-0.35, 0.75):
            kure('ayak', (s * 0.52, q - 0.15, 0.16), (0.24, 0.34, 0.17), KR2, b, seg=18, hal=12)
    kure('govde', (0, 0.35, 1.0), (1.02, 1.35, 0.92), KR, b, seg=50, hal=34)
    kure('sirt', (0, 0.62, 1.16), (1.10, 1.36, 1.02), m_('kirsirt', '#6b3f22', 0.8), b, seg=50, hal=34)
    n = 210
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        h, a = math.sqrt(1 - z * z), math.pi * (3 - math.sqrt(5)) * i
        v = Vector((h * COS(a), h * S(a), z))
        if v.y < -0.42 - 0.35 * max(0, v.z) + 0.10 or v.z < -0.42:
            continue
        p = Vector((v.x * 1.06, 0.62 + v.y * 1.32, 1.16 + v.z * 0.98))
        y = (v + Vector((0, 0.45, 0.12))).normalized()
        boru('diken', [p, p + y * 0.34, p + y * 0.68], (0.15, 0.11, 0.02), D, b, n=5, seg=8)
    kure('yuz', (0, -0.68, 1.02), (0.74, 0.70, 0.66), KR, b, seg=44, hal=30)
    kure('burunluk', (0, -1.24, 0.88), (0.30, 0.46, 0.26), KR, b, seg=30, hal=20)
    kure('burun', (0, -1.70, 0.96), (0.16, 0.13, 0.14), SIYAH(), b, seg=18, hal=12)
    for s in (-1, 1):
        kure('kulak', (s * 0.60, -0.55, 1.62), (0.24, 0.12, 0.24), KR2, b, seg=20, hal=14)
        goz(s * 0.32, -1.16, 1.24, 0.21, b)
    allik(0.50, -1.12, 0.92, b, 0.12)
    nesne_cek('n_kirpi', 84, donuk=48)


def kabuklu(D, KB, KB2, PL, on_yuzgec):
    """Kaplumbağa gövdesi (orman ve deniz). on_yuzgec: deniz kaplumbağasının kürek ayakları."""
    b = C.KOK
    kure('alt', (0, 0.2, 1.02), (1.95, 2.25, 0.62), m_('kapgob', '#f3e6a8', 0.7), b, seg=60, hal=30)
    kure('kabuk', (0, 0.35, 1.15), (2.10, 2.42, 1.92), KB, b, sekil=lambda x, y, z: (x, y, max(z, 0.0)), seg=90, hal=50)
    boru('kenar', [(2.14 * COS(PI2 * i / 30), 0.35 + 2.46 * S(PI2 * i / 30), 1.20) for i in range(31)], [0.24] * 31, KB2, b, n=90, seg=14)
    for (a, e), r in [((0, 90), 0.80)] + [((60 * k + 30, 46), 0.68) for k in range(6)] + [((60 * k, 20), 0.50) for k in range(6)]:
        a, e = math.radians(a), math.radians(e)
        p = Vector((2.10 * COS(a) * COS(e), 2.42 * S(a) * COS(e), 1.92 * S(e)))
        nrm = Vector((p.x / 4.41, p.y / 5.86, p.z / 3.69)).normalized()
        t = kure('plaka', p + Vector((0, 0.35, 1.15)), (r, r, 0.22), PL, b, sekil=lambda x, y, z: (x * (1 + 0.05 * COS(6 * math.atan2(y, x))), y * (1 + 0.05 * COS(6 * math.atan2(y, x))), min(z, 0.55)), seg=36, hal=20)
        t.rotation_euler = nrm.to_track_quat('Z', 'Y').to_euler()
    for s in (-1, 1):
        if on_yuzgec:
            kure('yuzgec', (s * 2.75, -1.05, 0.80), (1.55, 0.62, 0.16), D, b, rot=(s * 0, s * 14, s * -30), sekil=lambda x, y, z, s=s: (x, y * (1 - 0.35 * x * s) + 0.35 * x * x, z), seg=40, hal=20)
            kure('arka', (s * 1.75, 2.10, 0.75), (0.75, 0.42, 0.14), D, b, rot=(0, s * 10, s * 40), seg=30, hal=16)
        else:
            for y in (-1.05, 1.45):
                boru('bacak', [(s * 1.35, y, 1.0), (s * 1.62, y - 0.1, 0.55), (s * 1.66, y - 0.15, 0.22)], (0.52, 0.48, 0.46), D, b, n=14, seg=22)
                for q in (-1, 0, 1):
                    kure('tirnak', (s * 1.66 + 0.24 * q, y - 0.58, 0.16), (0.10, 0.12, 0.11), m_('tirnak', '#f6ecc8', 0.6), b, seg=12, hal=8)
    k = bos('kafa', b, (0, -2.55, 1.75), (0, 0, 0))
    boru('boyun', [(0, 1.0, -0.6), (0, 0.4, -0.15)], (0.66, 0.60), D, k, n=6, seg=20)
    kure('kafa', (0, 0, 0.1), (0.98, 1.00, 0.88), D, k, seg=60, hal=40)
    for s in (-1, 1):
        goz(s * 0.42, -0.80, 0.32, 0.29, k)
        kure('delik', (s * 0.10, -0.99, 0.06), (0.045, 0.03, 0.045), SIYAH(), k, seg=10, hal=8)
    gulus(0, -0.92, -0.20, 0.34, k)
    allik(0.72, -0.66, -0.05, k, 0.17)


def kaplumbaga():
    kabuklu(m_('kap', '#8fae4d', 0.7, r2='#b9cf72', aralik=(-1, 2), sss=0.08), m_('kabuk', '#6e4d36', 0.75), m_('kabuk2', '#59402e', 0.8), m_('plaka', '#c79352', 0.55, kaplama=0.3), False)
    nesne_cek('n_kaplumbaga', 88, donuk=38, egim=14)


def kelebek():
    g = bos('k', C.KOK, (0, 0, 0), (0, 10, 0))
    KY, T, SR, BY = m_('kelk', '#4b2a3d', 0.5, kaplama=0.3), m_('kelt', '#ff8a2b', 0.45, kaplama=0.4, r2='#ffb84a', aralik=(-1.2, 1.4)), m_('kels', '#ffd86b', 0.45, kaplama=0.4), BEYAZ()
    for s in (-1, 1):
        w = bos('kanat', g, (s * 0.12, 0, 0), (0, 0, s * -16))
        ust = lambda x, y, z: (x * (1 + 0.16 * z), y, z * (1 + 0.22 * x * s) + 0.10 * x * s)
        kure('ustd', (s * 1.35, 0.06, 1.05), (1.42, 0.10, 1.22), KY, w, rot=(0, s * -18, 0), sekil=ust, seg=60, hal=36)
        kure('usti', (s * 1.26, -0.04, 1.00), (1.10, 0.10, 0.92), T, w, rot=(0, s * -18, 0), sekil=ust, seg=60, hal=36)
        kure('ustb', (s * 0.98, -0.11, 0.92), (0.44, 0.08, 0.40), m_('kels', '#ffd86b', 0.45), w, seg=30, hal=18)
        kure('altd', (s * 1.02, 0.05, -0.85), (1.05, 0.10, 0.98), KY, w, rot=(0, s * 24, 0), seg=50, hal=30)
        kure('alti', (s * 0.96, -0.04, -0.80), (0.78, 0.10, 0.72), T, w, rot=(0, s * 24, 0), seg=50, hal=30)
        kure('altb', (s * 0.92, -0.11, -0.80), (0.34, 0.08, 0.32), m_('kels', '#ffd86b', 0.45), w, seg=30, hal=18)
        for x, z, r in ((2.42, 1.95, 0.15), (2.62, 1.45, 0.14), (2.52, 0.95, 0.12), (1.62, -1.45, 0.11), (1.20, -1.68, 0.11)):
            kure('nokta', (s * x, -0.03, z), (r, 0.08, r), BY, w, seg=16, hal=10)
        boru('anten', [(s * 0.10, -0.1, 1.15), (s * 0.35, -0.2, 1.85), (s * 0.80, -0.2, 2.25)], (0.045, 0.04, 0.035), KY, g, n=16, seg=8)
        kure('topuz', (s * 0.82, -0.2, 2.27), 0.10, KY, g, seg=14, hal=10)
    boru('govde', [(0, -0.05, -1.35), (0, -0.10, -0.5), (0, -0.12, 0.3), (0, -0.1, 0.75)], (0.10, 0.22, 0.26, 0.22), KY, g, n=24, seg=20)
    kure('bas', (0, -0.14, 1.02), (0.30, 0.28, 0.28), KY, g, seg=26, hal=18)
    for s in (-1, 1):
        kure('gz', (s * 0.14, -0.38, 1.06), (0.10, 0.06, 0.12), BY, g, seg=16, hal=10)
        kure('gb', (s * 0.13, -0.43, 1.05), (0.055, 0.04, 0.07), SIYAH(), g, seg=12, hal=8)
    nesne_cek('n_kelebek', 84, asili=True, donuk=8, egim=6)


def karinca():
    M, M2 = m_('kar', '#a8452c', 0.3, kaplama=0.6, r2='#d0693f', aralik=(-0.8, 0.9)), m_('kar2', '#7a2f20', 0.35, kaplama=0.5)
    g = C.KOK
    kure('karin', (-2.05, 0, 1.45), (1.18, 0.88, 0.86), M, g, rot=(0, 12, 0), sekil=lambda x, y, z: (x, y * (1 - 0.18 * x * -1), z * (1 + 0.15 * x)), seg=50, hal=34)
    for x in (-1.6, -2.15):
        halka('cizgi', 0.80 - 0.10 * abs(x + 1.9), 0.035, M2, g, (x, 0, 1.45 - 0.2 * (x + 2.05)), (90, 0, 90), n=50, seg=8)
    kure('bel', (-0.80, 0, 1.22), (0.26, 0.24, 0.28), M2, g, seg=24, hal=16)
    kure('gogus', (0.05, 0, 1.38), (0.82, 0.56, 0.58), M, g, seg=44, hal=28)
    k = bos('kafa', g, (1.60, -0.05, 1.95), (0, 0, 0))
    kure('kafa', (0, 0, 0), (0.86, 0.80, 0.80), M, k, sekil=lambda x, y, z: (x * (1 - 0.12 * z), y, z), seg=50, hal=34)
    boru('boyun', [(0.55, 0, 1.45), (1.05, 0, 1.65)], (0.26, 0.26), M2, g, n=6, seg=14)
    goz(0.05, -0.68, 0.12, 0.26, k, bak=0.2)
    goz(0.62, -0.48, 0.10, 0.22, k, bak=0.2)
    gulus(0.40, -0.68, -0.32, 0.22, k)
    for y, dx in ((-0.25, 0.10), (0.30, 0.38)):
        boru('anten', [(dx, y, 0.70), (dx + 0.25, y - 0.12, 1.35), (dx + 0.62, y - 0.1, 1.30), (dx + 1.05, y, 1.02)], (0.07, 0.065, 0.06, 0.055), M2, k, n=22, seg=10)
    for s in (-1, 1):
        for i, (x0, x1, x2) in enumerate(((0.45, 1.05, 1.50), (0.05, 0.10, 0.15), (-0.35, -0.95, -1.40)) if s < 0 else ((0.55, 1.45, 2.05), (0.05, 0.62, 0.85), (-0.35, -0.45, -0.70))):
            boru('bacak', [(x0, s * 0.35, 1.25), (x0 + (x1 - x0) * 0.7, s * 1.05, 1.62), (x1, s * 1.45, 0.85), (x2, s * 1.65, 0.06)], (0.10, 0.10, 0.085, 0.07), M2, g, n=24, seg=10)
    nesne_cek('n_karinca', 88, donuk=8, egim=12)


def salyangoz():
    G, G2 = m_('sal', '#e3b673', 0.5, kaplama=0.3, r2='#f6d79c', aralik=(0, 2.4), sss=0.1), m_('sal2', '#c98f4c', 0.6)
    KB, KB2 = m_('salk', '#c4663a', 0.4, kaplama=0.6, r2='#ef9a5c', aralik=(-1.5, 1.6)), m_('salk2', '#8a3e24', 0.5, kaplama=0.4)
    g = C.KOK
    boru('govde', [(-2.75, 0, 0.12), (-1.7, 0, 0.42), (0.2, 0, 0.52), (1.7, 0, 0.55), (2.35, 0, 1.25), (2.45, 0, 2.05)], (0.06, 0.48, 0.60, 0.58, 0.52, 0.46), G, g, n=70, seg=30)
    kure('kafa', (2.48, 0, 2.15), (0.60, 0.58, 0.58), G, g, seg=36, hal=24)
    b = bos('kabuk', g, (-0.35, 0, 2.05), (0, 0, 0))
    kure('kab', (0, 0, 0), (1.62, 0.92, 1.62), KB, b, seg=70, hal=46)
    kure('agizk', (0.85, 0, -1.02), (0.62, 0.80, 0.42), KB, b, seg=36, hal=22)
    N = []
    for i in range(60):                                            # sarmal: yüzeyin üstünden geçer
        t = i / 59
        a, r = -0.9 + 5.2 * math.pi * t, 1.45 * (1 - t) ** 0.85 + 0.02
        N.append((r * COS(a), -0.92 * math.sqrt(max(0, 1 - (r / 1.62) ** 2)) - 0.02, r * S(a)))
    boru('sarmal', N, [0.13 * (1 - 0.45 * i / 59) for i in range(60)], KB2, b, n=200, seg=10)
    for y, dx in ((-0.25, 0.12), (0.28, -0.42)):
        boru('sap', [(2.50 + dx * 0.6, y, 2.5), (2.62 + dx, y * 1.3, 3.05), (2.80 + dx * 1.5, y * 1.5, 3.45)], (0.13, 0.11, 0.10), G, g, n=14, seg=12)
        goz(2.82 + dx * 1.5, y * 1.5, 3.62, 0.27, g, bak=0.2)
    gulus(2.72, -0.52, 2.02, 0.20, g, 0.16)
    kure('al', (2.42, -0.56, 1.95), (0.12, 0.05, 0.09), PEMBE(), g, seg=14, hal=10)
    nesne_cek('n_salyangoz', 86, donuk=8)


def orumcek():
    M, M2, AC = m_('orum', '#6a568c', 0.6, r2='#9a83c4', aralik=(-1.2, 1.3), sss=0.05), m_('orum2', '#4b3b69', 0.6), m_('orum3', '#d9c8f2', 0.6)
    g = C.KOK
    kure('karin', (0, 0.85, 2.05), (1.30, 1.25, 1.22), M, g, seg=56, hal=38)
    kure('kafa', (0, -0.55, 1.60), (0.92, 0.82, 0.78), M, g, seg=50, hal=34)
    for x, z, r in ((0, 2.95, 0.26), (-0.52, 2.72, 0.20), (0.52, 2.72, 0.20)):
        kure('benek', (x, -0.05 + 0.25 * abs(x), z), (r, 0.10, r), AC, g, rot=(-40, 0, 0), seg=20, hal=12)
    for s in (-1, 1):
        goz(s * 0.36, -1.20, 1.70, 0.31, g, bak=-0.1 * s)
        kure('kgoz', (s * 0.68, -1.02, 2.06), 0.11, SIYAH(), g, seg=14, hal=10)
        for i, (dx, dz, ux, uz, uy) in enumerate(((1.25, 1.55, 1.55, 0.05, -1.6), (1.75, 2.35, 2.35, 0.25, -1.1), (2.05, 3.15, 3.05, 0.75, -0.2), (1.75, 3.95, 2.95, 2.05, 0.8))):   # sekiz bacak: önden yelpaze gibi ayrık
            y0 = -0.75 + 0.35 * i
            boru('bacak', [(s * 0.55, y0, 1.55 + 0.12 * i), (s * dx * 0.75, y0 + (uy - y0) * 0.4, dz * 0.92), (s * (dx + 0.35), uy, dz - 0.1), (s * ux, uy - 0.1, uz)], (0.15, 0.15, 0.14, 0.08), m_('orbacak', '#4b3b69', 0.6, r2='#8a74b4', nitelik='t', aralik=(0.2, 0.9)), g, n=34, seg=12)
    gulus(0, -1.32, 1.28, 0.24, g)
    allik(0.66, -1.12, 1.38, g, 0.12)
    nesne_cek('n_orumcek', 84, donuk=0, egim=16)


def ugurbocegi():
    K1, SI = m_('ugur', '#e8362c', 0.22, kaplama=0.9, r2='#ff6a4a', aralik=(0, 1.9)), m_('ugurs', '#2b2230', 0.3, kaplama=0.6)
    g = C.KOK
    kure('alt', (0, 0.25, 0.50), (1.80, 1.92, 0.42), SI, g, seg=50, hal=24)
    kure('kabuk', (0, 0.25, 0.48), (1.92, 2.05, 1.62), K1, g, sekil=lambda x, y, z: (x, y, max(z, 0)), seg=80, hal=50)
    yz = lambda x, y: 0.48 + 1.62 * math.sqrt(max(0, 1 - (x / 1.92) ** 2 - ((y - 0.25) / 2.05) ** 2))
    boru('cizgi', [(0, y, yz(0, y) + 0.01) for y in (-1.68, -1.3, -0.8, -0.2, 0.5, 1.1, 1.7)], [0.055] * 7, SI, g, n=50, seg=10)
    for x, y, r in ((0, -1.12, 0.34), (-0.92, -0.75, 0.33), (0.92, -0.75, 0.33), (-1.15, 0.42, 0.34), (1.15, 0.42, 0.34), (-0.62, 1.15, 0.30), (0.62, 1.15, 0.30)):
        z = yz(x, y)
        nrm = Vector((x / 3.69, (y - 0.25) / 4.2, (z - 0.48) / 2.62)).normalized()
        t = kure('benek', (x, y, z - 0.02), (r, r, 0.09), SI, g, seg=28, hal=12)
        t.rotation_euler = nrm.to_track_quat('Z', 'Y').to_euler()
    kure('bas', (0, -1.72, 0.82), (0.92, 0.66, 0.70), SI, g, seg=44, hal=28)
    for s in (-1, 1):
        kure('beyazb', (s * 0.62, -1.75, 1.28), (0.24, 0.24, 0.13), BEYAZ(), g, rot=(20, s * 30, 0), seg=20, hal=12)
        goz(s * 0.36, -2.22, 0.92, 0.25, g)
        boru('anten', [(s * 0.30, -1.95, 1.35), (s * 0.48, -2.25, 1.75), (s * 0.80, -2.40, 1.92)], (0.06, 0.05, 0.05), SI, g, n=14, seg=8)
        kure('topuz', (s * 0.82, -2.41, 1.93), 0.11, SI, g, seg=12, hal=8)
        for y in (-0.9, 0.2, 1.3):
            boru('bacak', [(s * 1.4, y, 0.42), (s * 2.0, y - 0.1, 0.45), (s * 2.25, y - 0.2, 0.05)], (0.11, 0.10, 0.08), SI, g, n=12, seg=10)
    gulus(0, -2.36, 0.62, 0.17, g, 0.2)
    nesne_cek('n_ugurbocegi', 80, donuk=30, egim=24)


def mantar():
    def bir(x, y, o, eg):
        b = bos('m', C.KOK, (x, y, 0), (0, eg, 0))
        b.scale = (o,) * 3
        torna('sap', [(0.62, 0), (0.66, 0.25), (0.48, 0.9), (0.46, 1.7), (0.55, 2.0)], m_('msap', '#fbeed2', 0.7, r2='#e8d2a6', aralik=(2, 0), sss=0.1), b, sik=5)
        kure('alt', (0, 0, 2.02), (1.62, 1.62, 0.30), m_('malt', '#f1d9ac', 0.8), b, seg=60, hal=20)
        kure('sapka', (0, 0, 1.98), (1.78, 1.78, 1.50), m_('msapka', '#b5562f', 0.35, kaplama=0.6, r2='#e08a4e', aralik=(0, 1.5)), b, sekil=lambda x_, y_, z: (x_, y_, max(z, -0.05)), seg=70, hal=44)
        for a, e, r in ((250, 62, 0.26), (285, 32, 0.30), (225, 22, 0.24), (330, 18, 0.22), (320, 58, 0.18), (262, 8, 0.17)):
            a, e = math.radians(a), math.radians(e)
            p = Vector((1.78 * COS(a) * COS(e), 1.78 * S(a) * COS(e), 1.98 + 1.50 * S(e)))
            t = kure('benek', p, (r, r, 0.09), m_('mbenek', '#ffeed0', 0.6), b, seg=20, hal=10)
            t.rotation_euler = Vector((p.x / 3.17, p.y / 3.17, (p.z - 1.98) / 2.25)).normalized().to_track_quat('Z', 'Y').to_euler()
    bir(0, 0, 1, 3)
    bir(1.55, -0.7, 0.52, 10)
    nesne_cek('n_mantar', 80)


def papatya():
    YS = m_('pyes', '#4fa03c', 0.6, r2='#7cc855', aralik=(0, 4))
    def bir(x, y, b, o, eg):
        boru('sap', [(x * 0.4, y, 0), (x * 0.7, y, b * 0.5), (x, y, b)], (0.13, 0.11, 0.10), YS, C.KOK, n=20, seg=10)
        c = bos('c', C.KOK, (x, y - 0.05, b), (eg, 0, 0))
        c.scale = (o,) * 3
        for i in range(12):
            a = PI2 * i / 12
            kure('tac', (0.95 * COS(a), 0.04 * (i % 2), 0.95 * S(a)), (0.62, 0.10, 0.27), m_('ptac', '#ffffff', 0.6, sss=0.15, isima=0.08), c, rot=(0, -math.degrees(a), 0), seg=26, hal=14)
        kure('orta', (0, -0.10, 0), (0.50, 0.26, 0.50), m_('porta', '#ffc22e', 0.6, r2='#ffdf5e', aralik=(-0.5, 0.5)), c, seg=30, hal=20)
    bir(0.1, 0, 3.6, 1.05, -8)
    bir(-1.75, 0.2, 2.3, 0.72, -10)
    for x, z, r, e in ((0.75, 0.75, 0.95, -30), (-0.75, 0.55, 0.85, 34), (0.3, 0.3, 0.7, -65)):
        kure('yap', (x, -0.1, z), (r, 0.10, 0.30), YS, C.KOK, rot=(0, e, 0), sekil=lambda a, b, c: (a, b, c * (1 - 0.3 * a)), seg=30, hal=16)
    nesne_cek('n_papatya', 84)


def yaprakla(T, renkler, n, boy, rnd, on=-0.15):
    """Kürelerin dış yüzeyine yaprak serper: düz kütle gerçek çalı gibi görünür."""
    say = 0
    while say < n:
        x, y, z, r = rnd.choice(T)[:4]
        v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        p = Vector((x, y, z)) + v * r * 1.0
        if v.y > -on or v.z < -0.5 or p.z < 0.1 or any((p - Vector(q[:3])).length < q[3] * 0.97 for q in T):
            continue
        b = boy * rnd.uniform(0.75, 1.2)
        o = kure('yaprak', p, (b * 0.55, b, b * 0.16), rnd.choice(renkler), C.KOK, sekil=lambda a, c, d: (a * (1 - 0.45 * c), c, d + 0.3 * a * a), seg=14, hal=8)
        o.rotation_euler = (v + Vector((rnd.uniform(-0.5, 0.5), -0.2, rnd.uniform(0.1, 0.8)))).to_track_quat('Z', 'Y').to_euler()
        o.rotation_euler.rotate_axis('Z', rnd.uniform(-1.2, 1.2))
        say += 1


def ortu_orman():
    T = [(-1.25, 0, 0.62, 0.92), (1.25, 0, 0.66, 0.92), (0, 0.1, 1.05, 1.15), (-0.72, 0.1, 1.78, 0.98), (0.78, 0.05, 1.86, 0.94), (0.02, 0.1, 2.42, 0.86), (0.25, -0.55, 0.6, 0.85), (-0.6, -0.5, 0.62, 0.8)]
    kaynastir('cali', T, m_('cali', '#4f8f37', 0.8, r2='#7fb84e', aralik=(0, 3.2)), aralik=0.09, yumusat=3)
    yaprakla(T, [m_('yc%d' % i, r, 0.65, sss=0.08) for i, r in enumerate(('#6fae48', '#8cc65a', '#a9d970', '#5f9f3e'))], 560, 0.27, random.Random(3))
    nesne_cek('o_orman', 108, donuk=0)


def s_orman():
    fon('#bcd6a4', '#e9f3dc', z0=-20, z1=45)
    rnd = random.Random(12)
    for i, (px, r, y, c) in enumerate(((180, 3.0, 70, '#b7cfa4'), (318, 2.2, 82, '#c6d9b2'), (452, 4.2, 58, '#a9c497'), (640, 2.3, 80, '#c4d8b0'), (795, 3.1, 68, '#b5cda2'), (960, 2.4, 82, '#c6d9b2'), (1075, 4.0, 58, '#a9c497'), (1262, 2.8, 72, '#bad1a7'))):
        with yerinde(px, 400, y):
            govde(80, r, m_('uzak' + c, c, 0.95, r2='#dcead0', aralik=(0, 75)), rnd.uniform(-2.5, 2.5), kok=0.8)
    for i in range(16):                                            # uzak çalı sırası
        with yerinde(-20 + 98 * i, 366 + 12 * (i % 2), 48, 4.0 + (i * 7 % 5) * 0.45):
            cali('#9cc083' if i % 3 else '#8fb67a', '#c4dca6', i)
    UST = m_('cimust', '#9cc470', 0.85, r2='#bfdc90', aralik=(-60, 60), gurultu=0.05, gurultu_olcek=0.12)
    YUZ = m_('cimyuz', '#d2bd98', 0.92, gurultu=0.06, gurultu_olcek=0.30)
    TS = m_('sstas', '#c9c4b2', 0.9, r2='#e4dfcf', aralik=(-1, 2))
    for k in range(3):
        y0 = 30 - 26 * k
        z, on = teras(k, 38, UST, YUZ, dalga=4.2, faz=k * 2.1, dudak=1.6, sarkma=2.8, y0=y0, tohum=k + 4)
        for i in range(11):                                        # toprağa gömülü taşlar
            x, r = -72 + 14 * i + rnd.uniform(-5, 5), rnd.uniform(0.8, 1.9)
            kure('gomulu', (x, on(x) + 0.9, z - rnd.uniform(6.6, 10.5)), (r, 0.45, r * 0.62), TS, C.KOK, rot=(0, rnd.uniform(-20, 20), 0), seg=26, hal=14)
    GV = m_('ongovde', '#9b7350', 0.88, r2='#c39a70', aralik=(-10, 70), gurultu=0.08, gurultu_olcek=0.35)
    for px, py, y, r, eg in ((30, 420, 34, 5.0, 1.2), (1412, 420, 34, 5.4, -1.0), (236, 372, 42, 3.0, -1.6), (1204, 372, 42, 3.2, 1.8)):   # sahneyi çerçeveleyen gövdeler
        with yerinde(px, py, y):
            govde(92, r, GV, eg, kok=0.9)
    T = []
    for i in range(38):
        px = -40 + 1520 * i / 37
        x, _, z = yp(px, 20 + 84 * (abs(px - 720) / 720) ** 2.2 + rnd.uniform(-14, 14), 28)
        T.append((x, 28 + rnd.uniform(-2, 2), z + 4, rnd.uniform(4.6, 6.4)))
    kaynastir('sacak', T, m_('sacak', '#6fa04a', 0.85, r2='#98c468', aralik=(-6, 6)), aralik=0.55, yumusat=5)
    zt = min(t[2] for t in T)
    YR = [m_('sy%d' % i, r, 0.7, sss=0.05) for i, r in enumerate(('#86b85c', '#9fcb72', '#b3d983', '#7aad52'))]
    for i in range(620):                                           # saçağın yaprakları
        x, y, z, r = rnd.choice(T)
        v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, -0.2), rnd.uniform(-0.9, 0.7))).normalized()
        b = rnd.uniform(1.3, 2.1)
        o = kure('y', Vector((x, y, z)) + v * r, (b * 0.55, b, b * 0.16), rnd.choice(YR), C.KOK, sekil=lambda a, c, d: (a * (1 - 0.45 * c), c, d + 0.3 * a * a), seg=12, hal=8)
        o.rotation_euler = (v + Vector((rnd.uniform(-0.5, 0.5), 0, rnd.uniform(-0.2, 0.6)))).to_track_quat('Z', 'Y').to_euler()
        o.rotation_euler.rotate_axis('Z', rnd.uniform(-3, 3))
    for px, py, k, b in ((158, 352, 0, 2.4), (1290, 566, 1, 3.0), (118, 575, 1, 2.2), (1330, 790, 2, 3.2), (90, 790, 2, 2.6)):
        y = 30 - 26 * k + 9
        x, _, z = yp(px, SIRA[k], 30 - 26 * k)
        tas((x, y, z + b * 0.35), (b, b * 0.8, b * 0.7), TS, int(px))
    OT = [m_('sot%d' % i, r, 0.8) for i, r in enumerate(('#86b45a', '#a3cc72'))]
    for i in range(70):
        k = rnd.randrange(3)
        y = 30 - 26 * k + rnd.uniform(6, 17)
        x, _, z = yp(rnd.uniform(0, 1440), SIRA[k], 30 - 26 * k)
        for q in range(4):
            boru('ot', [(x + q * 0.4, y, z - 0.2), (x + q * 0.6 - 0.4, y, z + 1.0), (x + q * 1.0 - 1.0, y, z + 1.7 + 0.5 * (q % 2))], (0.20, 0.17, 0.03), OT[i % 2], C.KOK, n=8, seg=6)
    for i in range(26):                                            # minik soluk çiçekler
        k = rnd.randrange(3)
        y = 30 - 26 * k + rnd.uniform(-8, 16)
        x, _, z = yp(rnd.uniform(0, 1440), SIRA[k], 30 - 26 * k)
        kure('cc', (x, y, z + 0.5), (0.55, 0.45, 0.30), m_('scc%d' % (i % 3), ('#f7f4dc', '#f0dfa8', '#e7d6ea')[i % 3], 0.7), C.KOK, seg=12, hal=8)
    sahne_cek('sahne_orman', isik=dict(ana=0.86, dunya=0.9))


# ================================================================ 2. MUTFAK
def damla(ad, yer, olcek, mal, eb=None, rot=(0, 0, 0), siv=0.86, seg=36, hal=26):
    """Tepesi sivri damla: alev, su damlası."""
    return kure(ad, yer, olcek, mal, eb or C.KOK, rot=rot, sekil=lambda x, y, z: (x * (1 - siv * max(0, z) ** 0.9), y * (1 - siv * max(0, z) ** 0.9), z), seg=seg, hal=hal)


def alev(x, y, z, o, eb=None):
    damla('alev', (x, y, z + 0.95 * o), (0.62 * o, 0.55 * o, 1.05 * o), m_('alevd', '#ff7a1e', 0.5, r2='#ffb52e', aralik=(-0.8, 0.9), isima=0.65), eb)
    damla('alevi', (x, y - 0.40 * o, z + 0.70 * o), (0.36 * o, 0.30 * o, 0.68 * o), m_('alevi', '#fff0a0', 0.5, isima=0.95), eb)


def ocak():
    G, KY, KR = m_('ocakg', '#e2574c', 0.3, kaplama=0.7, r2='#f07a66', aralik=(-0.8, 0.8)), KOYUM(), m_('krem', '#fff3dc', 0.35, kaplama=0.5)
    kutu('govde', (0, 0, 1.0), (5.4, 3.6, 1.45), G, pah=0.40)
    for x in (-2.0, 2.0):
        for y in (-1.2, 1.2):
            kure('ayak', (x, y, 0.18), (0.32, 0.32, 0.2), KY, C.KOK, seg=20, hal=12)
    kutu('ust', (0, 0, 1.78), (4.8, 3.1, 0.20), METAL(), pah=0.08)
    for x in (-1.5, 0, 1.5):
        torna('dugme', [(0, 0), (0.42, 0), (0.42, 0.22), (0.34, 0.30), (0, 0.30)], KR, yer=(x, -1.78, 1.0), rot=(90, 0, 0), n=32)
        kutu('cizgi', (x, -2.10, 1.18), (0.09, 0.06, 0.28), KY, pah=0.03)
    torna('goz', [(1.0, 0), (1.0, 0.35), (0.80, 0.50), (0, 0.50)], KY, yer=(0, 0, 1.85), n=40)
    MV = m_('mavialev', '#4d9bff', 0.5, r2='#9fd8ff', aralik=(-0.6, 0.8), isima=0.6)
    for i in range(10):
        a = PI2 * i / 10 + 0.2
        damla('mavi', (1.10 * COS(a), 1.10 * S(a), 2.70), (0.27, 0.27, 0.62), MV, seg=20, hal=16)
    for x, y, o in ((0, 0.2, 1.75), (-0.75, 0, 1.25), (0.75, 0, 1.25), (-0.35, -0.55, 0.95), (0.4, -0.55, 1.0)):
        alev(x, y, 2.35, o)
    for i in range(4):                                             # tencere ızgarası
        a = math.pi / 2 * i + math.pi / 4
        boru('izgara', [(2.0 * COS(a), 1.3 * S(a), 1.85), (2.0 * COS(a), 1.3 * S(a), 2.75), (1.2 * COS(a), 0.8 * S(a), 2.85)], (0.12, 0.12, 0.12), KY, C.KOK, n=16, seg=10)
    nesne_cek('n_ocak', 88, donuk=16)


def mum():
    MU = m_('mumg', '#fff1cf', 0.45, sss=0.35, r2='#ffe2a0', aralik=(0, 4))
    torna('tabak', [(0, 0), (1.55, 0), (1.95, 0.42), (1.80, 0.50), (1.45, 0.22), (0, 0.22)], PIRINC(), n=60)
    halka('kulp', 0.62, 0.17, PIRINC(), yer=(2.35, 0, 0.62))
    torna('govde', [(0, 0.2), (0.86, 0.2), (0.86, 3.5), (0.78, 3.72), (0.50, 3.62), (0, 3.55)], MU, n=44)
    for a, b in ((250, 1.5), (292, 0.9), (330, 2.1), (205, 1.1)):
        a = math.radians(a)
        boru('damlam', [(0.80 * COS(a), 0.80 * S(a), 3.66), (0.90 * COS(a), 0.90 * S(a), 3.4), (0.92 * COS(a), 0.92 * S(a), 3.5 - b)], (0.15, 0.15, 0.19), MU, C.KOK, n=14, seg=12)
    boru('fitil', [(0, 0, 3.5), (0.03, 0, 3.95), (0.08, 0, 4.2)], (0.07, 0.07, 0.06), SIYAH(), C.KOK, n=8, seg=8)
    alev(0.05, 0, 3.95, 1.15)
    nesne_cek('n_mum', 86)


def gunes():
    S1, S2 = m_('gunes', '#ffb21e', 0.5, r2='#ffd84a', aralik=(-1.6, 1.6), isima=0.55), m_('gunesk', '#ff9a1f', 0.5, isima=0.55)
    for i in range(12):
        a = PI2 * i / 12
        b = 1.0 if i % 2 else 0.72
        o = damla('isin', (2.35 * COS(a), 0.1, 2.35 * S(a)), (0.42, 0.24, 0.85 * b), S2, rot=(0, 90 - math.degrees(a), 0), siv=0.95, seg=24, hal=18)
    kure('gunes', (0, 0, 0), 1.72, S1, C.KOK, seg=70, hal=46)
    kure('parlak', (-0.55, -1.42, 0.70), (0.48, 0.16, 0.30), m_('gparlak', '#fff3b0', 0.4, isima=0.8), C.KOK, rot=(-25, -30, -20), seg=24, hal=14)
    nesne_cek('n_gunes', 86, asili=True, egim=4)


def kizartma():
    G, G2, KY = m_('tost', '#3fa9a0', 0.28, kaplama=0.8, r2='#6fd0c3', aralik=(-1.5, 1.5)), METAL(), KOYUM()
    kutu('govde', (0, 0, 1.85), (4.7, 2.5, 3.0), G, pah=0.85, parca=8)
    kutu('taban', (0, 0, 0.42), (4.5, 2.4, 0.5), KY, pah=0.2)
    kutu('ust', (0, 0, 3.28), (3.7, 1.75, 0.22), G2, pah=0.10)
    EK, IC = m_('tostk', '#b8702f', 0.75), m_('tosti', '#f2c078', 0.8, r2='#e09a4e', aralik=(0, 3))
    KOR = m_('kor', '#ff6a1e', 0.5, isima=1.2)
    for y in (-0.42, 0.42):
        kutu('yarik', (0, y, 3.38), (3.2, 0.52, 0.10), KOR, pah=0.03)
        P = [(-1.35, 2.2), (1.35, 2.2), (1.35, 4.35), (1.52, 4.75), (1.35, 5.15), (0.75, 5.30), (0, 5.24), (-0.75, 5.30), (-1.35, 5.15), (-1.52, 4.75), (-1.35, 4.35)]
        levha('kabuk', P, 0.42, EK, C.KOK, y=y, pah=0.10)
        levha('ekmek', [(x * 0.84, 2.3 + (z - 2.2) * 0.92) for x, z in P], 0.48, IC, C.KOK, y=y, pah=0.08)
    kutu('kol', (2.50, -0.2, 2.35), (0.55, 0.7, 0.30), KY, pah=0.12)
    kutu('kolyuva', (2.34, -0.2, 1.75), (0.08, 0.24, 1.6), KY, pah=0.03)
    torna('dugme', [(0, 0), (0.40, 0), (0.40, 0.2), (0.32, 0.28), (0, 0.28)], m_('krem', '#fff3dc', 0.35, kaplama=0.5), yer=(1.35, -1.24, 1.30), rot=(90, 0, 0), n=32)
    kutu('serit', (-0.7, -1.24, 1.30), (1.7, 0.10, 0.18), m_('krem', '#fff3dc', 0.35, kaplama=0.5), pah=0.05)
    nesne_cek('n_kizartma', 86, donuk=18)


def bardak(sivi, ad, doluluk=0.78, r0=1.0, r1=1.28, b=3.6, ust=None):
    torna('sivi', [(0, 0.22), (r0 - 0.10, 0.22), (r0 - 0.10 + (r1 - r0) * doluluk, b * doluluk), (0, b * doluluk)], m_(ad, sivi, 0.15, kaplama=0.6, isima=0.28), n=56)
    torna('yuzey', [(0, 0), (r0 - 0.11 + (r1 - r0) * doluluk, 0), (0, 0.03)], m_(ad + 'u', ust or sivi, 0.1, kaplama=0.9, isima=0.18), yer=(0, 0, b * doluluk), n=56)
    torna('cam', [(0, 0), (r0, 0), (r0 + 0.03, 0.15), (r1, b), (r1 - 0.09, b), (r0 - 0.06, 0.25)], cam('camb', '#d8f0fb', 0.02, 0.62), n=56)
    halka('agiz', r1 - 0.04, 0.06, m_('camk', '#eaf7ff', 0.1, kaplama=0.9, isima=0.2), yer=(0, 0, b), rot=(90, 0, 0))
    halka('dip', r0 - 0.02, 0.08, m_('camk', '#eaf7ff', 0.1, kaplama=0.9, isima=0.2), yer=(0, 0, 0.10), rot=(90, 0, 0))
    boru('parilti', [(-0.55 * r0, -0.90 * r0, 0.6), (-0.60 * r1, -0.86 * r1, b * 0.62)], (0.07, 0.09), PARLAK(), C.KOK, n=8, seg=8)


def su():
    bardak('#58b4f0', 'su', 0.76, ust='#a8dcfb')
    for x, z, r in ((0.3, 0.9, 0.09), (0.5, 1.6, 0.12), (0.15, 2.1, 0.08)):
        kure('kabarcik', (x, -1.02, z), r, m_('kab', '#d8f1ff', 0.1, isima=0.3), C.KOK, seg=12, hal=8)
    nesne_cek('n_su', 80, egim=18)


def sut():
    P = [(0, 0), (1.22, 0), (1.32, 0.18), (1.32, 2.7), (1.15, 3.3), (0.74, 3.9), (0.66, 4.7)]
    torna('sut', [(0, 0.15), (1.18, 0.15), (1.20, 2.7), (1.05, 3.2), (0.68, 3.75), (0, 3.75)], m_('sut', '#fffdf6', 0.4, r2='#fff6e2', aralik=(3, 0), isima=0.42, sss=0.1), n=56)
    torna('cam', P + [(0.60, 4.7), (0.66, 3.9)], cam('camb', '#d8f0fb', 0.02, 0.62), n=56)
    torna('kapak', [(0, 0), (0.80, 0), (0.84, 0.12), (0.84, 0.62), (0.74, 0.74), (0, 0.74)], m_('sutk', '#3f8fe0', 0.3, kaplama=0.6), yer=(0, 0, 4.45), n=48, kabart=lambda t, a: 1 + 0.025 * COS(16 * a))
    halka('kusak', 1.34, 0.07, m_('camk', '#eaf7ff', 0.1, kaplama=0.9, isima=0.2), yer=(0, 0, 2.75), rot=(90, 0, 0))
    k = bos('etiket', C.KOK, (0, -1.33, 1.45))
    for x, z, r in ((0, 0, 0.44), (-0.32, 0.24, 0.24), (0.34, -0.2, 0.26), (0.30, 0.26, 0.18)):   # mavi süt lekesi deseni
        kure('leke', (x, 0.05 + 0.25 * x * x, z), (r, 0.05, r), m_('sutl', '#7ab8f0', 0.5), k, seg=20, hal=12)
    boru('parilti', [(-0.72, -1.14, 0.6), (-0.74, -1.12, 2.5)], (0.07, 0.09), PARLAK(), C.KOK, n=8, seg=8)
    nesne_cek('n_sut', 88)


def zeytinyagi():
    torna('yag', [(0, 0.15), (1.10, 0.15), (1.12, 2.6), (0.95, 3.2), (0.44, 3.9), (0.38, 4.3), (0, 4.3)], m_('yag', '#c4a81f', 0.15, kaplama=0.7, r2='#ecd64a', aralik=(0, 4), isima=0.16), n=56)
    torna('cam', [(0, 0), (1.18, 0), (1.26, 0.15), (1.26, 2.65), (1.05, 3.3), (0.52, 4.0), (0.46, 5.3), (0.40, 5.3), (0.44, 4.0)], cam('camy', '#d9e9a8', 0.08, 0.75), n=56)
    halka('agiz', 0.50, 0.10, m_('camyk', '#e6f0bf', 0.15, kaplama=0.8), yer=(0, 0, 5.2), rot=(90, 0, 0))
    torna('mantar', [(0, 0), (0.36, 0), (0.42, 0.55), (0.34, 0.62), (0, 0.62)], m_('mantart', '#c9935a', 0.8), yer=(0, 0, 5.2), n=32)
    torna('etiket', [(1.29, 0.7), (1.30, 0.75), (1.30, 2.25), (1.29, 2.3)], m_('etk', '#fff5df', 0.7), n=56)
    for x, z, r in ((-0.28, 1.35, 0.30), (0.34, 1.62, 0.27)):
        kure('zeytin', (x, -1.30, z), (r, 0.16, r * 1.2), m_('zeytin', '#7d9a2c', 0.35, kaplama=0.5), C.KOK, rot=(0, 20, 0), seg=24, hal=16)
    for x, z, e in ((-0.55, 1.95, -35), (0.05, 2.05, -5), (0.72, 1.18, 60)):
        kure('yp', (x, -1.20 + 0.15 * abs(x), z), (0.36, 0.05, 0.12), m_('zyap', '#5f8a3a', 0.6), C.KOK, rot=(0, e, 0), seg=20, hal=12)
    boru('parilti', [(-0.88, -0.98, 0.5), (-0.90, -0.96, 2.5)], (0.06, 0.08), PARLAK(), C.KOK, n=8, seg=8)
    nesne_cek('n_zeytinyagi', 90)


def portakalsuyu():
    bardak('#ff9416', 'porsuyu', 0.82, 0.98, 1.32, 3.7, ust='#ffc04a')
    k = bos('dilim', C.KOK, (1.05, -0.35, 3.75), (0, 0, -20))
    levha('kabuk', daire(0.95), 0.24, m_('pork', '#ff8a14', 0.5), k, pah=0.06)
    levha('beyaz', daire(0.80), 0.28, m_('porb', '#fff0cf', 0.6), k, pah=0.03)
    for i in range(8):
        a = PI2 * i / 8
        levha('dil', [(0.12 * COS(a), 0.12 * S(a)), (0.72 * COS(a - 0.32), 0.72 * S(a - 0.32)), (0.76 * COS(a), 0.76 * S(a)), (0.72 * COS(a + 0.32), 0.72 * S(a + 0.32))], 0.32, m_('pordl', '#ffa92e', 0.35, kaplama=0.5), k, pah=0.03)
    boru('pipet', [(-0.2, 0.2, 0.6), (-0.55, 0.25, 4.1), (-0.72, 0.25, 5.2), (-1.35, 0.25, 5.65)], (0.13,) * 4, m_('pipet', '#4fb4e6', 0.4, kaplama=0.4), C.KOK, n=40, seg=14)
    nesne_cek('n_portakalsuyu', 86, egim=16)


def buz():
    B, B2 = cam('buz', '#a9def8', 0.55, 0.95, 0.05), m_('buzp', '#ffffff', 0.2, isima=0.7)
    for x, y, z, r, rx in ((-1.05, 0.1, 0.95, 14, 0), (1.10, 0.0, 0.95, -12, 0), (0.05, -0.05, 2.72, 24, 6)):
        k = bos('kup', C.KOK, (x, y, z), (rx, 4, r))
        kutu('buz', (0, 0, 0), (1.85, 1.85, 1.80), B, k, pah=0.34, parca=6)
        kutu('oz', (0.05, 0.1, 0), (1.15, 1.15, 1.1), m_('buzoz', '#dcf4ff', 0.4, isima=0.25), k, pah=0.3)
        boru('par', [(-0.62, -0.95, 0.15), (-0.62, -0.95, 0.60), (-0.25, -0.95, 0.66)], (0.06, 0.08, 0.05), B2, k, n=12, seg=8)
    kure('erime', (0, -0.1, 0.05), (2.7, 1.7, 0.10), m_('erime', '#8fd0f5', 0.08, kaplama=0.9, isima=0.15), C.KOK, sekil=lambda x, y, z: (x * (1 + 0.06 * COS(3 * math.atan2(y, x))), y, z), seg=50, hal=12)
    nesne_cek('n_buz', 80, egim=16)


def kasik():
    M, M2 = m_('kasik', '#aab6c8', 0.18, kaplama=0.8, metal=0.35, r2='#e6ecf4', aralik=(-3.4, 3.4), isima=0.06), m_('kasik2', '#7f8ca3', 0.25, kaplama=0.7, metal=0.3)
    g = bos('g', C.KOK, (0, 0, 0), (0, 38, 0))
    kure('kepce', (0, 0, 2.25), (0.98, 0.34, 1.35), M, g, sekil=lambda x, y, z: (x * (1 - 0.18 * z), y, z), seg=56, hal=36)
    kure('cukur', (0, -0.20, 2.28), (0.74, 0.20, 1.06), M2, g, sekil=lambda x, y, z: (x * (1 - 0.18 * z), y, z), seg=50, hal=30)
    boru('par', [(-0.36, -0.40, 1.9), (-0.42, -0.42, 2.4), (-0.26, -0.40, 2.95)], (0.05, 0.09, 0.05), PARLAK(), g, n=12, seg=8)
    boru('sap', [(0, 0, 1.05), (0, -0.05, 0.4), (0, 0, -1.2), (0, 0.03, -2.7), (0, 0, -3.35)], (0.20, 0.17, 0.22, 0.36, 0.33), M, g, n=40, seg=22, yassi=0.55)
    nesne_cek('n_kasik', 88)


def elma():
    torna('elma', [(0.0, 0.42), (0.5, 0.18), (1.05, 0.10), (1.65, 0.75), (1.98, 1.75), (1.82, 2.72), (1.10, 3.22), (0.45, 3.05), (0.0, 2.72)], m_('elma', '#d8342c', 0.25, kaplama=0.8, r2='#f7694a', aralik=(0.2, 3.2), sss=0.05), sik=5, n=70, kabart=lambda t, a: 1 + 0.025 * COS(5 * a) * (1 - t))
    boru('sap', [(0, 0, 2.7), (0.04, 0, 3.2), (0.20, 0, 3.75)], (0.10, 0.09, 0.13), m_('esap', '#6e4426', 0.7), C.KOK, n=12, seg=12)
    kure('yaprak', (0.95, -0.1, 3.62), (0.80, 0.34, 0.09), m_('eyap', '#5fae3e', 0.5, r2='#8fd35e', eksen='x', aralik=(-0.8, 0.8)), C.KOK, rot=(20, -16, 8), sekil=lambda x, y, z: (x, y * (1 - x * x * 0.55), z + 0.4 * x * x), seg=34, hal=18)
    kure('par', (-0.95, -1.45, 2.25), (0.26, 0.10, 0.42), m_('epar', '#ffd9cf', 0.3, isima=0.4), C.KOK, rot=(-12, 18, -34), seg=20, hal=12)
    nesne_cek('n_elma', 78)


def ekmek():
    KB, IC = m_('ekmk', '#c07a35', 0.7, r2='#dd9a4e', aralik=(-1.4, 1.2), sss=0.04), m_('ekmi', '#ffe9c2', 0.85, sss=0.1)
    P = [(-1.25, -1.35), (1.25, -1.35), (1.36, -1.1), (1.30, 0.15), (1.55, 0.62), (1.40, 1.12), (0.80, 1.36), (0, 1.38), (-0.80, 1.36), (-1.40, 1.12), (-1.55, 0.62), (-1.30, 0.15), (-1.36, -1.1)]
    g = bos('g', C.KOK, (0, 0, 1.38), (0, 0, 52))
    levha('somun', P, 3.6, KB, g, y=1.0, pah=0.34)
    for i in range(3):
        kure('kesik', (0, 0.1 + 0.95 * i, 1.33), (0.95, 0.20, 0.12), m_('ekmc', '#f3cf94', 0.85), g, rot=(0, 0, 24), seg=24, hal=12)
    for y, a in ((-1.25, 4), (-2.15, 16)):                          # öne düşmüş iki dilim
        d = bos('d', g, (0.12 * a / 10, y, -0.03 * a / 4), (a, 0, 0))
        levha('dk', P, 0.42, KB, d, pah=0.10)
        levha('di', [(x * 0.86, z * 0.86) for x, z in P], 0.50, IC, d, pah=0.05)
        for x, z in ((-0.5, 0.4), (0.3, 0.7), (0.5, -0.3), (-0.2, -0.6), (-0.7, -0.4), (0.05, 0.1)):
            kure('gozenek', (x, -0.25, z), (0.09, 0.03, 0.07), m_('ekmg', '#e8c48a', 0.9), d, seg=10, hal=6)
    nesne_cek('n_ekmek', 86)


def ortu_mutfak():
    """Dolap kapağı: dokununca menteşesinden açılır (oyunda enine kapanır)."""
    A, A2, A3 = m_('kap1', '#e2793f', 0.45, kaplama=0.35, r2='#f0955a', aralik=(-4, 4)), m_('kap2', '#bf5c28', 0.5, kaplama=0.3), m_('kap3', '#f7ad74', 0.45, kaplama=0.35)
    kutu('kapak', (0, 0, 4.1), (7.6, 0.8, 8.2), A, pah=0.45, parca=6)
    kutu('cukur', (0, -0.33, 4.1), (5.7, 0.3, 6.3), A2, pah=0.12)
    kutu('gobek', (0, -0.42, 4.1), (5.0, 0.36, 5.6), A3, pah=0.30, parca=6)
    torna('tokmak', [(0, 0), (0.28, 0), (0.26, 0.35), (0.52, 0.55), (0.50, 0.92), (0.26, 1.06), (0, 1.08)], PIRINC(), yer=(2.95, -0.4, 4.1), rot=(90, 0, 0), sik=3, n=40)
    for z in (1.7, 6.5):
        kutu('mentese', (-3.75, -0.32, z), (0.55, 0.5, 1.1), PIRINC(), pah=0.14)
    nesne_cek('o_mutfak', 104, egim=8)


def raf(sira, y0, der, kalin, mal, x0=-80, x1=80, pah=0.35):
    z = yp(0, SIRA[sira], y0)[2]
    kutu('raf', ((x0 + x1) / 2, y0, z - kalin / 2), (x1 - x0, der, kalin), mal, pah=pah)
    return z


def s_mutfak():
    y = 52
    nesne('duvar', [(-90, y, -90), (90, y, -90), (90, y, 90), (-90, y, 90)], [(0, 1, 2, 3)], m_('mduvar', '#fbe0bf', 0.95, r2='#ffeed6', aralik=(-20, 60)), C.KOK, duz=True)
    FY, FY2 = m_('fayans', '#fffaf0', 0.4, isima=0.12), m_('fayans2', '#bfe0d2', 0.4, isima=0.12)
    rnd = random.Random(8)
    z0 = yp(0, 600, 30)[2] - 2
    for i in range(-13, 14):                                       # tezgâhın arkasındaki fayans kuşağı
        for j in range(3):
            kutu('f', (i * 6.1, y - 0.3, z0 + 6 + j * 6.1), (5.8, 0.8, 5.8), FY2 if (i * 3 + j * 5) % 11 == 0 else FY, pah=0.35)
    # pencere (Güneş buradan görünür)
    P0, P1 = yp(590, 330, y - 1), yp(850, 82, y - 1)
    cx, cz, w, h = (P0[0] + P1[0]) / 2, (P0[2] + P1[2]) / 2, P1[0] - P0[0], P1[2] - P0[2]
    nesne('gok', [(P0[0], y - 0.6, P0[2]), (P1[0], y - 0.6, P0[2]), (P1[0], y - 0.6, P1[2]), (P0[0], y - 0.6, P1[2])], [(0, 1, 2, 3)], m_('pgok', '#d6effc', 1.0, r2='#9fd6f5', aralik=(P0[2], P1[2]), isima=0.55), C.KOK, duz=True)
    kaynastir('tepe', [(P0[0] + 4, y - 1.0, P0[2] - 1.5, 9, 0.5, 6), (P0[0] + 17, y - 1.0, P0[2] - 2, 10, 0.5, 7.5)], m_('ptepe', '#b9dca0', 0.9, isima=0.25), aralik=0.4, yumusat=3)
    BY = m_('pcer', '#ffffff', 0.45, kaplama=0.3)
    for x in (P0[0] - 0.6, P1[0] + 0.6):
        kutu('c', (x, y - 1.6, cz), (2.0, 2.6, h + 3), BY, pah=0.4)
    for z in (P0[2] - 0.6, P1[2] + 0.6):
        kutu('c', (cx, y - 1.6, z), (w + 3, 2.6, 2.0), BY, pah=0.4)
    kutu('pervaz', (cx, y - 3.0, P0[2] - 2.0), (w + 7, 6, 1.4), BY, pah=0.4)
    PR = m_('perde', '#ff9f7a', 0.85, r2='#ffc3a2', aralik=(-14, 14), sss=0.1)
    for s_ in (-1, 1):
        n = 40                                                     # iki yana toplanmış perde
        v, f = [], []
        for i in range(n + 1):
            u = i / n
            zz = P1[2] + 1.8 - u * (h + 4.5)
            gen = 6.2 - 3.4 * S(math.pi * min(1, u * 1.35)) ** 1.5 * (1 if u < 0.74 else 1) + 1.0 * max(0, u - 0.74) * 4
            for j in range(25):
                t = j / 24
                v.append((cx + s_ * (w / 2 + 2.4 - t * gen), y - 3.6 - 0.75 * COS(t * 26), zz))
        for i in range(n):
            for j in range(24):
                a = i * 25 + j
                f.append((a, a + 1, a + 26, a + 25))
        nesne('perde', v, f, PR, C.KOK)
    boru('korniş', [(cx - w / 2 - 5, y - 4, P1[2] + 2.4), (cx + w / 2 + 5, y - 4, P1[2] + 2.4)], (0.55, 0.55), PIRINC(), C.KOK, n=6, seg=16)
    A = m_('raft', '#d6a271', 0.55, kaplama=0.2, r2='#eac49b', aralik=(-3, 2), gurultu=0.05, gurultu_olcek=0.3)
    AK = m_('raft2', '#c07d42', 0.6)
    z = raf(0, 43, 17, 2.2, A)
    kutu('altserit', (0, 44, z - 2.9), (170, 12, 1.4), AK, pah=0.35)
    MR = m_('mermer', '#e3d6c6', 0.3, kaplama=0.5, gurultu=0.03, gurultu_olcek=0.4)
    z = raf(1, 14, 32, 2.4, MR, pah=0.7)
    DL, DL2, DL3 = m_('dolap', '#b9dccf', 0.5, kaplama=0.2), m_('dolap2', '#9cc7b8', 0.55), m_('dolap3', '#cfe9de', 0.5, kaplama=0.2)
    kutu('govde', (0, 14.5, z - 22), (170, 29, 40), DL2, pah=0.4)
    for i in range(-4, 5):
        x = i * 18.2
        kutu('cekmece', (x, -0.2, z - 5.6), (17.0, 0.9, 5.2), DL3, pah=0.5)
        kutu('kapi', (x, -0.2, z - 21), (17.0, 0.9, 24), DL, pah=0.6)
        kutu('kapic', (x, -0.55, z - 21), (13.0, 0.9, 20), DL3, pah=0.5)
        kure('kulp', (x, -1.1, z - 5.6), (1.5, 0.6, 0.5), PIRINC(), C.KOK, seg=24, hal=14)
    MS = m_('masa', '#ddb084', 0.5, kaplama=0.25, r2='#eccaa4', aralik=(-20, 10), gurultu=0.05, gurultu_olcek=0.25)
    z = raf(2, -22, 34, 3.0, MS, pah=0.9)
    OR = m_('masaort', '#fff4e4', 0.85), m_('masaort2', '#ffb99a', 0.85)
    for i in range(-22, 23):                                       # kareli masa yolluğu, ince
        kutu('o', (i * 3.6, -36.2, z + 0.12), (3.6, 3.0, 0.22), OR[i % 2], pah=0.05)
        kutu('o', (i * 3.6, -39.0, z - 0.9), (3.6, 0.3, 3.0), OR[(i + 1) % 2], pah=0.05)
    # kenar süsleri: solda ve sağda soluk tabak dizisi ile saksı (aranan nesnelere benzemez)
    TB = m_('tabaks', '#fffdf6', 0.35, kaplama=0.4), m_('tabaks2', '#ffd0a6', 0.4)
    for px in (60, 1385):
        x, yy, zz = yp(px, 0, 47)
        zr = yp(0, SIRA[0], 43)[2]
        for i, r in enumerate((5.0, 3.1)):
            torna('tb', [(0, 0), (r * 0.6, 0.1), (r, 0.7), (r * 0.97, 0.9), (r * 0.58, 0.35), (0, 0.3)], TB[i], yer=(x, 49 - 0.9 * i, zr + 4.9 - 0.15 * i), rot=(78, 0, 0), n=48)
    sahne_cek('sahne_mutfak', isik=dict(ana=0.58, dunya=1.15, dolgu=0.9))


# ================================================================ 3. GERİ DÖNÜŞÜM
def serit3(yol, en, m1, m2, kalin=0.10, eb=None):
    """İki yüzü ayrı renk kıvrık şerit: muz kabuğu, yaprak. yol: [(x, y, z)], en: [genişlik]; yan yön yola ve z'ye dik."""
    n = 24
    Y, E = egri(yol, n), egri(list(en), n)
    for kay, m in ((0, m1), (kalin, m2)):
        v, f = [], []
        for i, p in enumerate(Y):
            t = (Y[min(i + 1, n - 1)] - Y[max(i - 1, 0)]).normalized()
            yan = Vector((-t.y, t.x, 0))
            yan = yan.normalized() if yan.length > 1e-4 else Vector((1, 0, 0))
            ic = yan.cross(t).normalized()
            for j in range(9):
                u = j / 4 - 1
                v.append(p + yan * u * max(0.0, E[i]) + ic * (kay + 0.30 * E[i] * u * u))
        for i in range(n - 1):
            for j in range(8):
                a = i * 9 + j
                f.append((a, a + 1, a + 10, a + 9))
        nesne('serit', v, f, m, eb or C.KOK)


def gazete():
    KG, KG2, YZ, RS = m_('gaz', '#f7f3e8', 0.9), m_('gaz2', '#ddd8ca', 0.9), m_('gazy', '#8b8f9c', 0.9), m_('gazr', '#7fb0d8', 0.8)
    g = bos('g', C.KOK, (0, 0, 2.2), (-28, 0, 0))
    for i in range(3):                                             # katlı sayfalar
        levha('sayfa', yuvarlak(-2.15 - 0.05 * i, 2.15 + 0.04 * i, -2.75, 2.75 - 0.08 * i, 0.12), 0.16, KG2 if i % 2 else KG, g, y=0.20 * i, pah=0.05)
    boru('sirt', [(-2.24, 0.2, -2.7), (-2.24, 0.2, 2.7)], (0.30, 0.30), KG, g, n=6, seg=16)
    kutu('baslik', (0, -0.10, 2.12), (3.5, 0.10, 0.62), m_('gazb', '#4a5168', 0.8), g, pah=0.03)
    kutu('resim', (-0.86, -0.10, 0.55), (1.75, 0.10, 1.75), RS, g, pah=0.03)
    levha('dag', [(-1.65, -0.25), (-1.1, 0.75), (-0.75, 0.25), (-0.35, 0.9), (-0.05, -0.25)], 0.12, m_('gazd', '#6fae6a', 0.8), g, y=-0.12, pah=0.02)
    kure('gun', (-0.30, -0.16, 1.12), (0.18, 0.05, 0.18), m_('gazg', '#ffd45c', 0.8), g, seg=14, hal=8)
    for i in range(5):
        kutu('satir', (1.0, -0.10, 1.32 - 0.38 * i), (1.45 - 0.4 * (i == 4), 0.08, 0.14), YZ, g, pah=0.02)
    for i in range(4):
        for x in (-0.88, 1.0):
            kutu('satir', (x, -0.10, -0.75 - 0.42 * i), (1.55 - 0.5 * (i == 3), 0.08, 0.14), YZ, g, pah=0.02)
    nesne_cek('n_gazete', 84, donuk=20, egim=14)


def kavanoz():
    C1, CK = cam('kavc', '#8fd3cf', 0.30, 0.95), m_('kavk', '#c9f0ec', 0.1, kaplama=0.9, isima=0.15)
    torna('cam', [(0, 0), (1.45, 0), (1.72, 0.25), (1.75, 3.0), (1.60, 3.5), (1.22, 3.85), (1.22, 4.75), (1.12, 4.75), (1.12, 3.9), (1.5, 3.45), (1.62, 3.0), (1.60, 0.4), (0, 0.35)], C1, n=70)
    torna('dip', [(0, 0.05), (1.40, 0.05), (1.62, 0.28), (1.55, 0.42), (0, 0.42)], CK, n=60)
    for z in (4.05, 4.35):
        halka('dis', 1.26, 0.08, CK, yer=(0, 0, z), rot=(90, 0, 0))
    halka('agiz', 1.18, 0.11, CK, yer=(0, 0, 4.75), rot=(90, 0, 0))
    halka('omuz', 1.68, 0.05, CK, yer=(0, 0, 3.15), rot=(90, 0, 0))
    boru('par', [(-1.02, -1.42, 0.8), (-1.06, -1.40, 2.0), (-1.02, -1.42, 2.9)], (0.08, 0.12, 0.06), PARLAK(), C.KOK, n=12, seg=8)
    boru('par', [(1.25, -1.22, 1.6), (1.25, -1.22, 2.7)], (0.05, 0.06), PARLAK(), C.KOK, n=8, seg=8)
    nesne_cek('n_kavanoz', 82, egim=14)


def karton():
    K1, K2, K3 = m_('kart', '#c8924f', 0.85, r2='#dcaa68', aralik=(-1.6, 1.6)), m_('kart2', '#a87237', 0.9), m_('kart3', '#e3b67a', 0.85)
    x, y, z, t = 2.3, 1.7, 2.9, 0.16
    kutu('ic', (0, 0, 0.9), (4.3, 3.1, 1.6), K2, pah=0.05)
    kutu('on', (0, -y, z / 2), (2 * x, t, z), K1, pah=0.05)
    kutu('arka', (0, y, z / 2), (2 * x, t, z), K2, pah=0.05)
    for s in (-1, 1):
        kutu('yan', (s * x, 0, z / 2), (t, 2 * y, z), K1, pah=0.05)
        kutu('kanaty', (s * (x + 0.78), 0, z + 0.42), (1.75, 2 * y - 0.1, t), K3, pah=0.05, rot=(0, s * -30, 0))
    kutu('kanato', (0, -y - 0.72, z - 0.30), (2 * x - 0.1, 1.6, t), K3, pah=0.05, rot=(24, 0, 0))
    kutu('kanata', (0, y + 0.45, z + 0.62), (2 * x - 0.1, 1.5, t), K3, pah=0.05, rot=(56, 0, 0))
    kutu('bant', (0, -y - 0.10, 0.95), (0.75, 0.05, 1.9), m_('bant', '#f3dcae', 0.4, kaplama=0.4), pah=0.02)
    nesne_cek('n_karton', 88, donuk=24, egim=22)


def sise():
    C1, CK = cam('petc', '#8cc9f2', 0.30, 0.92), m_('petk', '#d5eeff', 0.1, kaplama=0.9, isima=0.2)
    dalga = lambda t, a: 1 + 0.018 * COS(5 * a + 3) + (0.03 * COS(26 * t) if t > 0.05 else 0)
    torna('sise', [(0, 0), (0.95, 0), (1.22, 0.3), (1.26, 1.0), (1.14, 1.35), (1.26, 1.7), (1.26, 3.6), (1.12, 4.3), (0.62, 5.1), (0.52, 5.6)], C1, sik=6, n=64, kabart=dalga)
    for z in (0.45, 1.35, 3.75):
        halka('h', 1.24 if z != 1.35 else 1.14, 0.045, CK, yer=(0, 0, z), rot=(90, 0, 0))
    torna('etiket', [(1.29, 1.85), (1.31, 1.9), (1.31, 3.4), (1.29, 3.45)], m_('petet', '#3f9be8', 0.4, kaplama=0.4), n=60)
    levha('dalga', [(-0.75, -0.1), (-0.35, 0.22), (0, -0.02), (0.35, 0.22), (0.75, -0.1), (0.75, -0.42), (0.35, -0.12), (0, -0.36), (-0.35, -0.12), (-0.75, -0.42)], 0.10, BEYAZ(), C.KOK, y=-1.34, yer=(0, 2.75), pah=0.03)
    torna('kapak', [(0, 0), (0.64, 0), (0.66, 0.6), (0.58, 0.72), (0, 0.72)], m_('petkap', '#2f7fd6', 0.35, kaplama=0.5), yer=(0, 0, 5.5), n=40, kabart=lambda t, a: 1 + 0.03 * COS(18 * a))
    boru('par', [(-0.80, -0.98, 0.45), (-0.82, -0.98, 1.6)], (0.06, 0.07), PARLAK(), C.KOK, n=8, seg=8)
    boru('par', [(-0.72, -0.92, 3.65), (-0.52, -0.66, 4.5)], (0.07, 0.05), PARLAK(), C.KOK, n=8, seg=8)
    nesne_cek('n_sise', 92, egim=8)


def teneke():
    M, M2, ET = METAL(), m_('tenk', '#8f9bb0', 0.35, kaplama=0.4), m_('tenet', '#e2604f', 0.45, kaplama=0.3)
    P = [(0, 0), (1.62, 0), (1.70, 0.12), (1.60, 0.24)] + [(1.60 + 0.05 * (i % 2), 0.35 + 0.16 * i) for i in range(4)] + [(1.60, 1.0), (1.60, 3.1)] + [(1.60 + 0.05 * (i % 2), 3.2 + 0.16 * i) for i in range(4)] + [(1.60, 3.85), (1.70, 3.95), (1.66, 4.05), (1.54, 4.02), (1.52, 3.3), (0, 3.3)]
    torna('kutu', P, M, n=70)
    torna('ic', [(0, 0), (1.5, 0), (1.5, 0.02), (0, 0.02)], m_('tenic', '#6f7a90', 0.4), yer=(0, 0, 3.32), n=50)
    torna('etiket', [(1.63, 0.98), (1.65, 1.02), (1.65, 3.08), (1.63, 3.12)], ET, n=70)
    torna('serit', [(1.655, 1.25), (1.665, 1.27), (1.665, 1.45), (1.655, 1.47)], m_('krem', '#fff3dc', 0.35, kaplama=0.5), n=70)
    for x, r in ((0, 0.62),):                                      # etikette domates
        kure('dom', (x, -1.62, 2.22), (r, 0.18, r * 0.88), m_('dom', '#ffd9a0', 0.5), C.KOK, seg=36, hal=22)
        kure('dom', (x, -1.70, 2.20), (r * 0.8, 0.18, r * 0.70), m_('dom2', '#f2553d', 0.35, kaplama=0.5), C.KOK, seg=36, hal=22)
        for a in (60, 90, 120):
            kure('dy', (0.28 * COS(math.radians(a)), -1.88, 2.22 + 0.55 * S(math.radians(a))), (0.22, 0.04, 0.08), m_('eyap', '#5fae3e', 0.5), C.KOK, rot=(0, -a + 180 * (a > 90), 0), seg=14, hal=8)
    k = bos('kapak', C.KOK, (0, 1.45, 4.0), (62, 0, 0))
    torna('kapak', [(0, 0), (1.45, 0), (1.55, 0.06), (1.50, 0.14), (1.2, 0.08), (0, 0.08)], M, k, yer=(0, 1.45, 0), n=60)
    halka('hal', 0.32, 0.08, M2, k, yer=(0, 0.75, 0.16), rot=(90, 0, 0))
    nesne_cek('n_teneke', 84, donuk=12, egim=18)


def muz():
    SR, IC, KY = m_('muzs', '#f3c21c', 0.5, kaplama=0.2, r2='#ffe05a', aralik=(0, 3)), m_('muzi', '#fff2c4', 0.75), m_('muzk', '#7a5a1e', 0.7)
    for i, (a, u, k) in enumerate(((205, 3.1, 0.1), (335, 3.2, -0.1), (268, 2.4, 0.0), (100, 2.3, 0.1))):
        a = math.radians(a)
        c, s = COS(a), S(a)
        serit3([(0.12 * c, 0.12 * s, 3.1), (0.60 * c, 0.60 * s, 2.75), (0.55 * u * c, 0.55 * u * s, 1.55), (0.85 * u * c, 0.85 * u * s, 0.42), (1.12 * u * c, 1.12 * u * s, 0.28)], (0.30, 0.62, 0.78, 0.66, 0.10), SR, IC, 0.12)
        kure('uc', (1.12 * u * c, 1.12 * u * s, 0.30), (0.20, 0.20, 0.13), KY, C.KOK, seg=14, hal=10)
    boru('sap', [(0, 0, 2.75), (0.05, 0, 3.4), (0.28, 0, 4.15)], (0.46, 0.30, 0.24), SR, C.KOK, n=16, seg=16)
    kure('sapu', (0.30, 0, 4.20), (0.26, 0.25, 0.16), KY, C.KOK, seg=16, hal=10)
    nesne_cek('n_muz', 86, egim=16)


def elmakocani():
    KR, ET = m_('kocan', '#d8342c', 0.3, kaplama=0.7, r2='#f7694a', aralik=(0, 4)), m_('kocane', '#fff0cc', 0.7, sss=0.2, r2='#f5dca4', aralik=(3, 1))
    torna('ust', [(0, 2.65), (0.85, 2.75), (1.42, 3.05), (1.42, 3.45), (0.95, 3.75), (0.42, 3.62), (0, 3.4)], KR, sik=5, n=60, kabart=lambda t, a: 1 + 0.05 * COS(5 * a + 1) * (1 - t))
    torna('alt', [(0, 0.35), (0.42, 0.12), (0.95, 0.10), (1.35, 0.55), (1.30, 0.98), (0.80, 1.22), (0, 1.3)], KR, sik=5, n=60, kabart=lambda t, a: 1 + 0.05 * COS(5 * a) * t)
    torna('ic', [(0, 0.9), (1.18, 1.05), (0.82, 1.45), (0.62, 1.95), (0.80, 2.45), (1.24, 2.95), (0, 3.1)], ET, sik=6, n=70, kabart=lambda t, a: 1 + 0.07 * COS(6 * a) + 0.03 * COS(11 * a + 9 * t))
    for x, z, e in ((-0.18, 2.05, 12), (0.24, 1.85, -14)):
        damla('cek', (x, -0.66, z), (0.15, 0.09, 0.28), m_('cekir', '#6b3a1e', 0.35, kaplama=0.5), rot=(0, e, 0), seg=18, hal=14)
    boru('sap', [(0, 0, 3.4), (0.05, 0, 3.95), (0.26, 0, 4.5)], (0.10, 0.09, 0.13), m_('esap', '#6e4426', 0.7), C.KOK, n=12, seg=12)
    nesne_cek('n_elmakocani', 82)


def yaprak():
    """Kuru çınar yaprağı."""
    M, D = m_('kyap', '#b8642a', 0.7, r2='#e8a04a', aralik=(-2.5, 2.8)), m_('kdam', '#8a4a20', 0.7)
    g = bos('g', C.KOK, (0, 0, 0), (0, 18, 0))
    P = [(0.0, 3.1), (0.42, 2.35), (0.78, 2.45), (0.72, 1.75), (1.35, 1.95), (2.55, 2.10), (2.20, 1.55), (2.55, 1.15), (1.85, 0.85), (2.15, 0.35), (2.75, -0.35), (1.95, -0.42), (1.75, -0.95), (0.95, -0.80), (0.25, -1.05)]
    P = P + [(-x, z) for x, z in reversed(P[1:])]
    o = levha('yaprak', P, 0.22, M, g, pah=0.06)
    bpy.context.view_layer.update()
    for a, b in ((90, 3.1), (47, 3.0), (133, 3.0), (14, 2.2), (166, 2.2)):
        a = math.radians(a)
        boru('damar', [(0, -0.12, -0.9), (0.5 * b * COS(a), -0.14, -0.9 + 0.55 * b * S(a) + 0.1), (b * COS(a) * 0.95, -0.12, -0.9 + b * S(a) * 1.15)], (0.10, 0.07, 0.02), D, g, n=14, seg=8)
    boru('sap', [(0, -0.05, -0.9), (0.05, -0.1, -1.9), (0.35, 0, -2.9)], (0.12, 0.09, 0.10), D, g, n=16, seg=10)
    nesne_cek('n_yaprak', 82, egim=6, donuk=12)


def yumurta():
    DS, IC = m_('ykd', '#f3d9b6', 0.5, r2='#fdeedb', aralik=(0, 2), sss=0.1), m_('yki', '#efe3d2', 0.75)
    def yari(yer, rot, o, t):
        b = bos('y', C.KOK, yer, rot)
        b.scale = (o,) * 3
        n, hal = 60, 18
        rnd = random.Random(t)
        dis = [1.62 + (0.30 if j % 2 else -0.16) * rnd.uniform(0.5, 1.2) for j in range(20)]
        for q, m in ((1.0, DS), (0.93, IC)):
            v, f = [], []
            for i in range(hal + 1):
                for j in range(n):
                    a = PI2 * j / n
                    k = j / n * 20
                    ust = dis[int(k) % 20] * (1 - k % 1) + dis[(int(k) + 1) % 20] * (k % 1)
                    z = (i / hal) * ust
                    r = 1.45 * math.sqrt(max(0, 1 - ((z - 1.75) / 1.75) ** 2))
                    v.append((q * r * COS(a), q * r * S(a), z if q == 1 else 0.12 + z * 0.94))
            for i in range(hal):
                for j in range(n):
                    f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
            nesne('kab', v, f, m, b)
    yari((-1.15, 0.3, 0.0), (0, 0, 0), 1.0, 3)
    yari((1.05, -0.3, 0.85), (34, 50, -34), 0.95, 8)
    nesne_cek('n_yumurta', 82, egim=20)


def havuc():
    T, Y1, Y2 = m_('hav', '#f07a1c', 0.45, kaplama=0.3, r2='#ff9f45', aralik=(-0.8, 1)), m_('havy', '#3f9438', 0.6), m_('havy2', '#6fc04e', 0.6)
    torna('kok', [(0, 0), (1.05, 0.05), (1.28, 0.5), (1.18, 1.15), (0.55, 1.45), (0, 1.40)], T, sik=5, n=50, kabart=lambda t, a: 1 + 0.02 * COS(7 * a))
    for z in (0.45, 0.85):
        halka('boğum', 1.27, 0.035, m_('havk', '#c95d10', 0.6), yer=(0, 0, z), rot=(90, 0, 0), a0=200, a1=330)
    rnd = random.Random(4)
    for i in range(7):
        a = -62 + 20.5 * i
        e = math.radians(a)
        uc = (3.3 * S(e), 0.35 * (i % 3 - 1), 1.4 + 3.5 * COS(e))
        orta = (1.25 * S(e), 0.2 * (i % 3 - 1), 1.3 + 1.9 * COS(e))
        boru('dal', [(0.25 * S(e), 0, 1.3), orta, uc], (0.14, 0.11, 0.04), Y1, C.KOK, n=18, seg=10)
        for j in range(4, 10):
            u = j / 9
            p = Vector(orta).lerp(Vector(uc), (u - 0.4) / 0.6)
            for s in (-1, 1):
                kure('yap', p + Vector((s * 0.34 * COS(e) * (1.15 - u * 0.6), -0.05, -s * 0.34 * S(e) * (1.15 - u * 0.6) + 0.12)), (0.36 * (1.2 - 0.6 * u), 0.08, 0.15), Y2 if (i + j) % 2 else Y1, C.KOK, rot=(0, a + s * -38 if s > 0 else a + 218, 0), seg=14, hal=8)
    nesne_cek('n_havuc', 88)


def fincan():
    """Kırık porselen fincan: ağzında eksik parça, önünde iki kırık."""
    P1, P2, PI = m_('por', '#4d8ddb', 0.18, kaplama=0.9, r2='#7fb4f0', aralik=(0, 3)), m_('por2', '#ffffff', 0.25, kaplama=0.8), m_('por3', '#fdfaf2', 0.4, kaplama=0.4)
    n, hal = 96, 20
    def agiz(a):
        d = abs((a - math.radians(292) + math.pi) % PI2 - math.pi)
        return 3.0 - (max(0, 1 - d / 0.62) * 1.75 + (0.16 if int(a * 9) % 2 else 0) * (d < 0.66))
    for q, m in ((1.0, P1), (0.90, PI)):
        v, f = [], []
        for i in range(hal + 1):
            for j in range(n):
                a = PI2 * j / n
                z = i / hal * agiz(a)
                r = 0.95 + 1.05 * (z / 3.0) ** 0.55
                v.append((q * r * COS(a), q * r * S(a), 0.35 + z + (0.10 if q < 1 and i == 0 else 0)))
        for i in range(hal):
            for j in range(n):
                f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        nesne('fincan', v, f, m, C.KOK)
    torna('dip', [(0, 0), (1.05, 0), (1.0, 0.45), (0, 0.45)], P1, n=50)
    halka('serit', 1.72, 0.09, P2, yer=(0, 0, 1.75), rot=(90, 0, 0), n=90)
    boru('kulp', [(-1.85, 0, 2.75), (-2.85, 0, 2.75), (-3.05, 0, 1.9), (-2.45, 0, 1.15), (-1.5, 0, 1.05)], (0.20, 0.22, 0.22, 0.22, 0.20), P1, C.KOK, n=40, seg=16)
    for x, y, r, k in ((1.75, -1.9, 40, 1.0), (2.75, -1.1, -25, 0.75)):
        o = levha('kirik', [(-0.85 * k, -0.55 * k), (0.8 * k, -0.40 * k), (0.30 * k, 0.8 * k), (-0.40 * k, 0.6 * k)], 0.24, P1 if k == 1 else PI, C.KOK, pah=0.05)
        o.location = (x, y, 0.22)
        o.rotation_euler = (math.radians(14), 0, math.radians(r))
    nesne_cek('n_fincan', 84, egim=20)


def ortu_geridonusum():
    """Nane yeşili tahta kasa: dokununca kenara çekilir."""
    A, A2, B = m_('kas1', '#6fb79a', 0.6, r2='#93d3b8', aralik=(-3, 3), gurultu=0.06, gurultu_olcek=1.0), m_('kas2', '#4f9479', 0.65), m_('kasic', '#3a6f5b', 0.9)
    kutu('ic', (0, 1.2, 2.9), (7.6, 3.0, 5.4), B, pah=0.1)
    for i in range(4):
        kutu('tahta', (0, -0.55, 0.85 + 1.48 * i), (8.6, 0.55, 1.30), A, pah=0.16)
    for x in (-3.75, 3.75):
        kutu('dik', (x, -1.0, 3.05), (1.15, 0.55, 6.2), A2, pah=0.16)
        for i in range(4):
            kure('civi', (x, -1.30, 0.85 + 1.48 * i), (0.17, 0.08, 0.17), m_('krem', '#fff3dc', 0.35), C.KOK, seg=12, hal=8)
    KR = m_('krem', '#fff3dc', 0.35, kaplama=0.5)
    torna('rozet', [(0, 0), (1.62, 0), (1.55, 0.22), (0, 0.22)], KR, yer=(0, -0.80, 3.05), rot=(90, 0, 0), n=60)
    P = [(0.62 * S(math.pi * i / 16) ** 0.8, -0.95 + 2.05 * i / 16) for i in range(17)]
    o = levha('yaprakb', P + [(-x, z) for x, z in reversed(P[1:-1])], 0.16, m_('yapamb', '#3f9a5f', 0.5, kaplama=0.3), C.KOK, y=-1.10, yer=(0, 3.05), pah=0.05)
    o.rotation_euler[1] = math.radians(24)
    boru('sapb', [(-0.52, -1.22, 1.92), (0, -1.24, 3.05), (0.30, -1.22, 3.72)], (0.10, 0.07, 0.03), KR, C.KOK, n=10, seg=8)
    nesne_cek('o_geridonusum', 104, egim=14, donuk=6)


def s_geridonusum():
    fon('#a4cfd0', '#8cc3d6', z0=-10, z1=42)
    rnd = random.Random(5)
    # uzakta soluk tepeler, ev kuleleri ve rüzgâr türbinleri
    for i in range(9):
        x = -80 + 20 * i + rnd.uniform(-4, 4)
        kure('tepe', (x, 80, -6 + (i % 3)), (rnd.uniform(16, 24), 6, rnd.uniform(16, 25)), m_('gtepe%d' % (i % 3), ('#8fc7a9', '#a3d2b6', '#7fbb9b')[i % 3], 0.95), C.KOK, seg=50, hal=30)
    BY = m_('turb', '#ffffff', 0.6, isima=0.1)
    for px, py, o, a0 in ((250, 118, 1.0, 20), (505, 158, 0.72, 70), (960, 132, 0.86, 48), (1200, 170, 0.66, 5)):
        x, y, z = yp(px, py, 66)
        boru('direk', [(x, y, z - 40), (x, y, z)], (0.9 * o, 0.5 * o), BY, C.KOK, n=6, seg=14)
        kure('gobek', (x, y - 0.8, z), 0.95 * o, BY, C.KOK, seg=18, hal=12)
        for k in range(3):
            a = math.radians(a0 + 120 * k)
            kure('kanat', (x + 5.2 * o * COS(a), y - 0.9, z + 5.2 * o * S(a)), (5.2 * o, 0.2, 0.75 * o), BY, C.KOK, rot=(0, -math.degrees(a), 0), sekil=lambda u, v, w: (u, v, w * (1 - 0.45 * u)), seg=24, hal=12)
    for i in range(15):
        with yerinde(10 + 102 * i, 350 + 8 * (i % 2), 52, 3.6 + (i * 5 % 4) * 0.4):
            cali('#5fae80' if i % 3 else '#4f9f74', '#9ad6ac', i + 40)
    BT, BT2 = m_('beton', '#c3d6cc', 0.8, r2='#d5e4da', aralik=(-60, 60), gurultu=0.03, gurultu_olcek=0.3), m_('beton2', '#8fb3a6', 0.85, gurultu=0.04, gurultu_olcek=0.3)
    CIZ, YS = m_('derz', '#9dbbae', 0.9), m_('gserit', '#e9b84e', 0.6)
    for k in range(3):
        y0 = 30 - 26 * k
        z, on = teras(k, 34, BT, BT2, dudak=1.0, y0=y0)
        yo = y0 - 17
        for i in range(-7, 8):                                     # döşeme derzleri ve yüz panelleri
            x = i * 11.5 + 5.7 * (k % 2)
            kutu('derz', (x, y0 - 1, z + 0.02), (0.28, 31, 0.10), CIZ, pah=0.02)
            kutu('derz', (x, yo - 0.02, z - 6.5), (0.28, 0.15, 11), CIZ, pah=0.02)
        kutu('derz', (0, y0 + 5, z + 0.02), (170, 0.28, 0.10), CIZ, pah=0.02)
        kutu('serit', (0, yo - 0.05, z - 2.9), (170, 0.25, 1.1), YS, pah=0.05)
    # iki kenarda soluk renkli kutular
    def kumbara(px, k, r, r2, o=1.0):
        y0 = 30 - 26 * k + 6
        x, _, z = yp(px, SIRA[k], 30 - 26 * k)
        b = bos('kb', C.KOK, (x, y0, z), (0, 0, 0))
        b.scale = (o,) * 3
        kutu('g', (0, 0, 6.0), (9.5, 7, 11.5), m_('kum' + r, r, 0.6), b, pah=0.9)
        kutu('k', (0, -0.3, 12.4), (10.6, 8, 2.0), m_('kum' + r2, r2, 0.55), b, pah=0.8)
        kutu('a', (0, -3.9, 9.6), (6.2, 0.4, 1.5), m_('kumag', '#6f8d86', 0.9), b, pah=0.3)
    for px, k, r, r2 in ((58, 0, '#7fb0e0', '#5c93cf'), (170, 0, '#efce6a', '#d9ae3e'), (1300, 0, '#7cc48b', '#58a96c'), (1402, 0, '#dd9c88', '#c67d68')):
        kumbara(px, k, r, r2)
    sahne_cek('sahne_geridonusum', isik=dict(ana=0.62, dunya=0.80, dolgu=0.8))


# ================================================================ 4. UZAY
def seritli(ad, renkler, eksen='z', aralik=(-1, 1), puruz=0.5, kaplama=0.3, isima=0.0):
    """Eksen boyunca birden çok renkli kuşak (Satürn, balon)."""
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = malzeme(ad, renkler[0], puruz, kaplama=kaplama, r2=renkler[-1], eksen=eksen, aralik=aralik, isima=isima)
    rampa = next(n for n in m.node_tree.nodes if n.type == 'VALTORGB').color_ramp
    n = len(renkler)
    for i, r in enumerate(renkler[1:-1], 1):
        rampa.elements.new(i / (n - 1)).color = renk(r)
    return m


def kraterli(r, K_, seg=150, hal=100):
    """Kraterli küre: K_ = [(boylam, enlem, açı yarıçapı, derinlik)]; boylam 0 bize bakar."""
    D = []
    for b, e, a, d in K_:
        b, e = math.radians(b), math.radians(e)
        D.append((Vector((S(b) * COS(e), -COS(b) * COS(e), S(e))), math.radians(a), d))

    def f(x, y, z):
        p, k = Vector((x, y, z)), 1.0
        for c, a, d in D:
            u = math.acos(max(-1, min(1, p.dot(c)))) / a
            if u < 1.35:
                k -= d * (1 - u * u) if u < 0.85 else -d * 0.42 * max(0, 1 - abs(u - 1.02) / 0.33)
        return (x * k, y * k, z * k)
    return f


def ay():
    f = kraterli(1, ((-22, 28, 20, 0.085), (24, 8, 25, 0.10), (-34, -18, 17, 0.08), (6, -36, 19, 0.085), (44, 42, 14, 0.07), (4, 52, 12, 0.06), (52, -26, 13, 0.07), (-60, 14, 13, 0.07), (-8, 2, 9, 0.05), (-52, 50, 10, 0.05), (32, -52, 9, 0.05), (-20, -56, 9, 0.05)))
    kure('ay', (0, 0, 0), 2.6, m_('ay', '#a9a6b8', 0.9, r2='#dcd8d0', aralik=(-2.4, 2.4), isima=0.05, gurultu=0.10, gurultu_olcek=0.55), C.KOK, sekil=f, seg=170, hal=120)
    nesne_cek('n_ay', 78, asili=True, egim=0)


def yamalar(P, r, mal, kalin=0.06):
    """Kürenin üstüne (boylam, enlem, yarıçap) yamaları: kıta."""
    for b, e, q in P:
        b, e = math.radians(b), math.radians(e)
        c = Vector((S(b) * COS(e), -COS(b) * COS(e), S(e)))
        o = kure('yama', c * r * 0.985, (q * r, q * r, kalin * r), mal, C.KOK, sekil=lambda x, y, z, t=b * 7 + e: (x * (1 + 0.12 * COS(3 * math.atan2(y, x) + t)), y * (1 + 0.12 * COS(4 * math.atan2(y, x) + t)), z), seg=36, hal=16)
        o.rotation_euler = c.to_track_quat('Z', 'Y').to_euler()


def dunya():
    r = 2.6
    kure('deniz', (0, 0, 0), r, m_('okyanus', '#2f86e0', 0.3, kaplama=0.6, r2='#62b6ff', aralik=(-2.4, 2.4), isima=0.12), C.KOK, seg=90, hal=60)
    YS, YS2, KU = m_('kara', '#58b84e', 0.7, r2='#8ad66a', aralik=(-2.4, 2.4), isima=0.06), m_('kara2', '#e3c67a', 0.75), m_('buzul', '#ffffff', 0.6, isima=0.1)
    # Afrika, Avrupa, Arabistan ve Asya'nın batısı, Güney Amerika'nın doğusu (merkez boylam 12)
    O = 12
    AF = ((-5, 13, .20), (8, 12, .24), (22, 10, .24), (0, 24, .24), (18, 24, .24), (32, 6, .19), (40, 8, .13), (16, -2, .21), (28, -4, .20), (20, -15, .19), (30, -16, .16), (22, -26, .14), (26, -30, .11))
    AV = ((-4, 40, .10), (4, 46, .11), (13, 48, .12), (24, 50, .16), (36, 54, .19), (13, 42, .06), (23, 40, .07), (16, 63, .10), (24, 67, .11), (48, 60, .20), (35, 39, .10), (46, 38, .10), (-3, 54, .06), (60, 50, .20))
    AR = ((46, 24, .17), (54, 32, .14), (52, 20, .10), (64, 30, .13))
    GA = ((-46, -8, .19), (-52, -16, .22), (-42, -14, .12), (-60, -4, .22), (-60, -28, .17))
    yamalar([(b - O, e, q) for b, e, q in AF + AV + GA], r, YS)
    yamalar([(b - O, e, q) for b, e, q in ((0, 24, .20), (18, 25, .20), (30, 26, .12)) + AR], r * 1.012, YS2, 0.05)
    yamalar([(-42 - O, 72, .16), (-30 - O, 76, .12)] + [(b, -74, .17) for b in range(-60, 61, 30)], r * 1.01, KU, 0.06)
    BL = m_('dbulut', '#ffffff', 0.8, isima=0.2)
    for b, e, w in ((-30, 34, 1.0), (28, -36, 1.1), (-14, -24, 0.8), (40, 2, 0.7), (-44, 12, 0.7)):
        for k in range(4):
            bb, ee = math.radians(b + (k - 1.5) * 8 * w), math.radians(e + (2.5 if k % 2 else -1.5))
            c = Vector((S(bb) * COS(ee), -COS(bb) * COS(ee), S(ee)))
            o = kure('bl', c * r * 1.03, ((0.30 if k in (1, 2) else 0.20) * w, (0.17 if k in (1, 2) else 0.12) * w, 0.09), BL, C.KOK, seg=20, hal=12)
            o.rotation_euler = c.to_track_quat('Z', 'Y').to_euler()
    nesne_cek('n_dunya', 80, asili=True, egim=0)


def saturn():
    g = bos('g', C.KOK, (0, 0, 0), (-16, -20, 0))
    kure('s', (0, 0, 0), (2.0, 2.0, 1.86), seritli('satmal', ('#d79b52', '#f2c987', '#e0a860', '#ffe3ac', '#eebc74', '#f9d696', '#d9a05a'), aralik=(-1.8, 1.8), isima=0.08), g, seg=90, hal=60)
    for r0, r1, m in ((2.55, 3.05, m_('hal1', '#c99a63', 0.6, isima=0.08)), (3.10, 3.75, m_('hal2', '#f6dcae', 0.6, isima=0.10)), (3.86, 4.15, m_('hal3', '#d9b27c', 0.6, isima=0.08))):
        torna('halka', [(r0, 0), (r0, 0.07), (r1, 0.07), (r1, 0), (r0, 0)], m, g, n=110)
    nesne_cek('n_saturn', 92, asili=True, egim=0)


def kuyruklu():
    g = bos('g', C.KOK, (0, 0, 0), (0, -34, 0))
    K0, K1, K2 = m_('kuy0', '#58c8ff', 0.5, r2='#2c6fe0', nitelik='t', aralik=(0.05, 0.95), isima=0.55), m_('kuy1', '#a5e8ff', 0.5, r2='#5aa8ff', nitelik='t', aralik=(0.0, 0.9), isima=0.65), m_('kuy2', '#f2fdff', 0.4, isima=0.7)
    for z, b, r, m, y in ((0, 6.6, 1.25, K0, 0.3), (0.55, 5.0, 0.62, K1, -0.3), (-0.50, 5.6, 0.62, K1, -0.3), (0.05, 4.2, 0.50, K2, -0.75)):
        boru('kuyruk', [(0, y, z * 0.7), (b * 0.35, y, z * 1.0), (b * 0.7, y, z * 1.35), (b, y, z * 1.8)], (r, r * 0.88, r * 0.55, 0.03), m, g, n=40, seg=24)
    rnd = random.Random(2)
    kure('cekirdek', (0, -0.2, 0), 1.30, m_('cekirdekb', '#bfe6f7', 0.5, r2='#ffffff', aralik=(-1.2, 1.2), isima=0.25), g, sekil=kraterli(1, ((-20, 25, 22, 0.09), (25, -5, 24, 0.10), (-15, -35, 20, 0.08), (40, 42, 16, 0.07))), seg=100, hal=70)
    for x, z, r in ((3.6, 1.7, 0.17), (5.3, -1.45, 0.15), (2.2, -1.55, 0.13), (6.6, 0.9, 0.12)):
        levha('pir', yildiz_p(r * 1.9, 0.35, 4), 0.12, m_('kuy2', '#f2fdff', 0.4, isima=0.7), g, y=-0.6, yer=(x, z), pah=0.03)
    nesne_cek('n_kuyruklu', 92, asili=True, egim=0)


def roket():
    B, KR, MV = m_('rok', '#ffffff', 0.3, kaplama=0.6, r2='#e6ebf6', aralik=(4, 0), isima=0.05), m_('rokk', '#ee4b3e', 0.3, kaplama=0.7), m_('rokm', '#3f8fe8', 0.2, kaplama=0.9, r2='#9fdcff', aralik=(-0.4, 0.5), isima=0.15)
    g = bos('g', C.KOK, (0, 0, 0.9), (0, 6, 0))
    torna('govde', [(0.80, 0.0), (1.12, 0.7), (1.32, 1.9), (1.26, 3.1), (0.98, 4.2), (0.74, 4.75)], B, g, sik=5, n=60)
    torna('burun', [(0.76, 4.68), (0.55, 5.3), (0.26, 5.9), (0.0, 6.2)], KR, g, sik=5, n=60)
    halka('kusak', 1.28, 0.10, KR, g, yer=(0, 0, 1.35), rot=(90, 0, 0), n=80)
    torna('motor', [(0.55, -0.55), (0.72, -0.5), (0.80, 0.05), (0, 0.1)], KOYUM(), g, n=40)
    for a in (-90, 30, 150):
        a = math.radians(a)
        k = bos('kanat', g, (0, 0, 0), (0, 0, math.degrees(a)))
        levha('k', [(0.85, 1.7), (1.55, 1.0), (2.15, -0.2), (2.05, -0.95), (1.5, -0.45), (0.80, 0.1)], 0.30, KR, k, pah=0.12)
    k = bos('pencere', g, (0, -1.26, 3.05), (0, 0, 0))
    torna('cer', [(0, 0), (0.66, 0), (0.62, 0.20), (0.44, 0.24), (0, 0.24)], PIRINC(), k, rot=(90, 0, 0), n=44)
    kure('camp', (0, -0.18, 0), (0.46, 0.16, 0.46), MV, k, seg=30, hal=20)
    kure('par', (-0.14, -0.32, 0.16), (0.10, 0.04, 0.12), PARLAK(), k, seg=12, hal=8)
    nesne_cek('n_roket', 96, donuk=14)


def panel(eb, x0, x1, z0, z1, nx, nz, y=0.0, cerceve='#c9d3e6'):
    """Güneş paneli: lacivert hücreler, açık renk çerçeve."""
    kutu('pc', ((x0 + x1) / 2, y + 0.06, (z0 + z1) / 2), (x1 - x0, 0.14, z1 - z0), m_('pan' + cerceve, cerceve, 0.4, kaplama=0.4), eb, pah=0.05)
    HU = m_('hucre', '#2d55c4', 0.18, kaplama=0.9, r2='#5b92f0', aralik=(-0.6, 0.6), isima=0.10)
    gx, gz = (x1 - x0 - 0.12) / nx, (z1 - z0 - 0.12) / nz
    for i in range(nx):
        for j in range(nz):
            kutu('h', (x0 + 0.06 + gx * (i + 0.5), y - 0.05, z0 + 0.06 + gz * (j + 0.5)), (gx - 0.10, 0.12, gz - 0.10), HU, eb, pah=0.03)


def uydu():
    g = bos('g', C.KOK, (0, 0, 0), (0, -24, 18))
    AL = m_('folyo', '#f0b52e', 0.25, kaplama=0.7, r2='#ffdf7a', aralik=(-1.1, 1.1), metal=0.2, isima=0.10)
    kutu('govde', (0, 0, 0), (1.9, 1.8, 2.3), AL, g, pah=0.18)
    kutu('kusak', (0, 0, 0.3), (1.98, 1.88, 0.28), m_('krem', '#fff3dc', 0.35, kaplama=0.5), g, pah=0.06)
    for s_ in (-1, 1):
        boru('kol', [(s_ * 0.9, 0, 0), (s_ * 1.6, 0, 0)], (0.13, 0.13), METAL(), g, n=4, seg=14)
        panel(g, min(s_ * 1.5, s_ * 4.5), max(s_ * 1.5, s_ * 4.5), -0.95, 0.95, 4, 2)
    k = bos('canak', g, (0, -0.95, -0.35), (0, 0, 0))
    torna('canak', [(0, 0), (0.55, 0.10), (0.98, 0.42), (1.02, 0.42), (0.58, 0.02), (0, -0.08)], m_('canak', '#ffffff', 0.35, kaplama=0.5, isima=0.08), k, rot=(90, 0, 0), sik=1, n=50)
    boru('igne', [(0, 0, 0), (0, -0.85, 0)], (0.07, 0.06), METAL(), k, n=4, seg=10)
    kure('uc', (0, -0.9, 0), 0.15, m_('rokk', '#ee4b3e', 0.3, kaplama=0.7), k, seg=16, hal=10)
    boru('anten', [(0.45, 0, 1.1), (0.45, 0, 2.05)], (0.07, 0.05), METAL(), g, n=4, seg=10)
    kure('uc', (0.45, 0, 2.1), 0.16, m_('rokk', '#ee4b3e', 0.3, kaplama=0.7), g, seg=16, hal=10)
    nesne_cek('n_uydu', 96, asili=True, egim=8)


def gezici():
    B, KY, MT = m_('gez', '#ffffff', 0.35, kaplama=0.5, r2='#e2e8f4', aralik=(1, -1), isima=0.04), KOYUM(), METAL()
    for s_ in (-1, 1):
        for x in (-1.95, 0.0, 1.95):                               # altı tekerlek
            t = bos('t', C.KOK, (x, s_ * 1.35, 0.72), (90, 0, 0))
            torna('lastik', [(0, -0.36), (0.62, -0.36), (0.74, -0.24), (0.74, 0.24), (0.62, 0.36), (0, 0.36)], KY, t, n=60, kabart=lambda u, a: 1 + (0.05 if int(a / PI2 * 28) % 2 else 0) * (0.2 < u < 0.8))
            torna('jant', [(0, -0.42), (0.36, -0.42), (0.36, 0.42), (0, 0.42)], m_('jant', '#ffb13d', 0.35, kaplama=0.5), t, n=36)
        boru('sus', [(-1.95, s_ * 1.0, 0.75), (-1.2, s_ * 1.0, 1.45), (0.2, s_ * 1.0, 1.45), (1.95, s_ * 1.0, 0.75)], (0.12,) * 4, MT, C.KOK, n=24, seg=12)
    kutu('govde', (0, 0, 1.85), (3.9, 2.1, 0.95), B, pah=0.22)
    k = bos('p', C.KOK, (-0.35, 0, 2.62), (78, 0, 0))
    panel(k, -1.7, 1.6, -1.35, 1.35, 5, 3)
    boru('direk', [(1.45, -0.3, 2.3), (1.45, -0.3, 4.15)], (0.15, 0.13), MT, C.KOK, n=6, seg=14)
    kutu('kafa', (1.45, -0.42, 4.45), (1.45, 0.75, 0.72), B, pah=0.2)
    for x in (1.10, 1.80):
        torna('mercek', [(0, 0), (0.25, 0), (0.25, 0.16), (0.17, 0.20), (0, 0.18)], KY, yer=(x, -0.78, 4.45), rot=(90, 0, 0), n=28)
        kure('m', (x, -0.98, 4.45), (0.16, 0.05, 0.16), m_('rokm', '#3f8fe8', 0.2, kaplama=0.9), C.KOK, seg=18, hal=10)
    boru('kol', [(1.9, -0.7, 1.8), (2.75, -0.9, 2.35), (3.15, -1.0, 1.35)], (0.14, 0.13, 0.12), MT, C.KOK, n=24, seg=12)
    kure('el', (3.15, -1.0, 1.25), 0.24, m_('jant', '#ffb13d', 0.35, kaplama=0.5), C.KOK, seg=18, hal=12)
    k = bos('c', C.KOK, (-1.55, 0.2, 3.2), (-25, 0, 0))
    torna('canak', [(0, 0), (0.4, 0.08), (0.72, 0.32), (0.75, 0.32), (0.42, 0.0), (0, -0.06)], m_('canak', '#ffffff', 0.35, kaplama=0.5, isima=0.08), k, rot=(60, 0, 0), n=44)
    boru('cd', [(-1.55, 0.2, 2.4), (-1.55, 0.2, 3.2)], (0.09, 0.09), MT, C.KOK, n=4, seg=10)
    nesne_cek('n_gezici', 92, donuk=22, egim=16)


def teleskop():
    B, MV, KY = m_('tel', '#ffffff', 0.3, kaplama=0.6, r2='#dfe6f5', aralik=(1, -1), isima=0.04), m_('telm', '#3e6fd8', 0.3, kaplama=0.7), KOYUM()
    for a in (-90, 30, 150):
        a = math.radians(a)
        boru('ayak', [(0.15 * COS(a), 0.15 * S(a), 2.7), (1.75 * COS(a), 1.75 * S(a), 0.1)], (0.20, 0.14), AHSAP(), C.KOK, n=6, seg=14)
        kure('uc', (1.75 * COS(a), 1.75 * S(a), 0.12), 0.18, KY, C.KOK, seg=14, hal=10)
    torna('tabla', [(0, 2.35), (0.52, 2.35), (0.52, 2.75), (0.3, 3.05), (0, 3.05)], PIRINC(), n=36)
    g = bos('g', C.KOK, (0, 0, 3.45), (0, 52, 0))
    torna('tup', [(0, -2.3), (0.62, -2.3), (0.66, -2.2), (0.66, 0.4), (0.88, 0.6), (0.88, 2.9), (0.80, 2.98), (0.72, 2.9), (0.72, 2.3), (0, 2.3)], B, g, n=60)
    for z, r in ((2.80, 0.93), (0.72, 0.93), (-2.1, 0.71), (-0.6, 0.70)):
        halka('k', r, 0.10, MV, g, yer=(0, 0, z), rot=(90, 0, 0), n=70)
    kure('camt', (0, 0, 2.72), (0.72, 0.72, 0.16), m_('rokm', '#3f8fe8', 0.2, kaplama=0.9), g, seg=40, hal=16)
    torna('goz', [(0, 0), (0.32, 0), (0.32, 0.55), (0.42, 0.62), (0.42, 0.85), (0, 0.85)], KY, g, yer=(0, 0, -2.3), rot=(180, 0, 0), n=34)
    boru('bul', [(-0.98, -0.15, -1.4), (-0.98, -0.15, 0.2)], (0.17, 0.20), MV, g, n=6, seg=18)
    nesne_cek('n_teleskop', 92, donuk=16)


def istasyon():
    g = bos('g', C.KOK, (0, 0, 0), (0, -10, 14))
    B, B2, MT = m_('ist', '#ffffff', 0.35, kaplama=0.5, r2='#dbe2f0', aralik=(0.8, -0.8), isima=0.05), m_('ist2', '#c5cfe2', 0.4, kaplama=0.4), METAL()
    n = 13
    for i in range(n):                                             # kafes ana kiriş
        x0, x1 = -4.6 + 9.2 * i / n, -4.6 + 9.2 * (i + 1) / n
        boru('c', [(x0, 0, -0.18 if i % 2 else 0.18), (x1, 0, 0.18 if i % 2 else -0.18)], (0.05, 0.05), MT, g, n=3, seg=8)
    for z in (-0.2, 0.2):
        boru('ray', [(-4.7, 0, z), (4.7, 0, z)], (0.08, 0.08), MT, g, n=4, seg=10)
    for x in (-4.1, -2.75, 2.75, 4.1):                             # dört çift güneş paneli
        for s_ in (-1, 1):
            z0, z1 = (0.35, 2.75) if s_ > 0 else (-2.75, -0.35)
            panel(g, x - 0.52, x + 0.52, z0, z1, 2, 5, cerceve='#e7b95a')
    boru('m1', [(-1.75, -0.3, 0), (1.75, -0.3, 0)], (0.62, 0.62), B, g, n=10, seg=36)
    for x in (-1.2, 0, 1.2):
        halka('h', 0.64, 0.06, B2, g, yer=(x, -0.3, 0), rot=(0, 0, 90), n=50, seg=10)
    boru('m2', [(0, -0.4, -1.75), (0, -0.4, 1.55)], (0.55, 0.55), B, g, n=10, seg=36)
    for z in (-1.3, 1.1):
        halka('h', 0.57, 0.06, B2, g, yer=(0, -0.4, z), rot=(90, 0, 0), n=50, seg=10)
    kure('kub', (0, -0.95, -0.05), (0.42, 0.3, 0.42), m_('rokm', '#3f8fe8', 0.2, kaplama=0.9), g, seg=26, hal=16)
    boru('m3', [(-1.1, -0.9, 0), (-1.1, -1.7, 0)], (0.4, 0.4), B2, g, n=6, seg=28)
    kure('uc', (0, -0.4, 1.95), (0.5, 0.5, 0.28), m_('rokk', '#ee4b3e', 0.3, kaplama=0.7), g, seg=26, hal=14)
    nesne_cek('n_istasyon', 100, asili=True, egim=10)


def ortu_uzay():
    """İstasyon kapağı: köşeleri yuvarlak metal levha, yuvarlak pencere; dokununca açılır."""
    A, A2, T = m_('kpk', '#8d9ad6', 0.4, kaplama=0.5, r2='#b3bdee', aralik=(-4, 4)), m_('kpk2', '#6975b8', 0.5, kaplama=0.3), m_('kpkt', '#ffb13d', 0.35, kaplama=0.6)
    levha('kapak', yuvarlak(-4.0, 4.0, 0, 8.4, 1.6), 0.9, A, pah=0.28)
    levha('cukur', yuvarlak(-3.15, 3.15, 0.85, 7.55, 1.1), 0.5, A2, y=-0.30, pah=0.10)
    levha('pano', yuvarlak(-2.85, 2.85, 1.15, 7.25, 0.95), 0.5, A, y=-0.42, pah=0.16)
    halka('pen', 1.35, 0.26, T, yer=(0, -0.75, 5.0), n=70)
    kure('camk', (0, -0.55, 5.0), (1.3, 0.25, 1.3), m_('pcam', '#2f3f86', 0.12, kaplama=0.9, r2='#5a78cf', aralik=(-1, 1)), C.KOK, seg=40, hal=20)
    boru('par', [(-0.75, -0.95, 4.9), (-0.60, -0.95, 5.55), (-0.15, -0.95, 5.85)], (0.07, 0.11, 0.06), PARLAK(), C.KOK, n=12, seg=8)
    for i in range(4):
        kutu('serit', (-1.65 + 1.1 * i, -0.72, 2.15), (0.55, 0.12, 0.95), T, pah=0.04, rot=(0, 24, 0))
    for x in (-3.55, 3.55):
        for z in (0.55, 4.2, 7.85):
            kure('per', (x, -0.46, z), (0.22, 0.12, 0.22), METAL(), C.KOK, seg=14, hal=10)
    nesne_cek('o_uzay', 104, egim=6)


def s_uzay():
    fon('#575aa6', '#2f3278', y=95, z0=-40, z1=45)
    rnd = random.Random(21)
    YL = m_('minyildiz', '#fdf6ff', 0.5, isima=0.9), m_('minyildiz2', '#b9bff0', 0.5, isima=0.55)
    for i in range(170):
        x, y, z = yp(rnd.uniform(0, 1440), rnd.uniform(0, 560), 80)
        r = rnd.choice((0.20, 0.24, 0.28, 0.40))
        kure('y', (x, y, z), (r, 0.05, r), YL[i % 3 > 0], C.KOK, seg=10, hal=6)
    for i in range(620):                                           # Samanyolu: çok sayıda minik yıldızdan soluk kuşak
        t = rnd.random()
        x, y, z = yp(1440 * t, 430 - 330 * t + 40 * S(t * 6) + rnd.gauss(0, 34 + 22 * S(t * 9)), 80)
        r = rnd.uniform(0.09, 0.19)
        kure('y', (x, y, z), (r, 0.05, r), YL[i % 4 > 0], C.KOK, seg=8, hal=5)
    for px, py, r in ((250, 90, 1.3), (1120, 330, 1.2), (690, 60, 1.0), (1330, 250, 0.9), (120, 300, 0.9)):   # dört uçlu parıltılar
        x, y, z = yp(px, py, 79)
        levha('pr', yildiz_p(r, 0.22, 4), 0.10, YL[0], C.KOK, y=y, yer=(x, z), pah=0.02)
    # Ay yüzeyi: arkada uzak tepeler, önde iki basamak (ortası boş)
    for i in range(12):
        x = -78 + 14 * i + rnd.uniform(-3, 3)
        kure('dag', (x, 60, yp(0, 560, 60)[2] - 4), (rnd.uniform(9, 15), 6, rnd.uniform(6, 12)), m_('aydag', '#7076b8', 0.95, r2='#8d93cf', aralik=(0, 10)), C.KOK, sekil=lambda x, y, z, t=i: (x * (1 - 0.25 * max(0, z)) + 0.05 * S(9 * z + t), y, z * (1 + 0.05 * S(8 * x + t))), seg=60, hal=34)
    AU, AY = m_('ayust', '#a4a8dc', 0.92, r2='#c0c3ec', aralik=(-60, 60), gurultu=0.06, gurultu_olcek=0.25), m_('ayyuz', '#8287c4', 0.95, gurultu=0.06, gurultu_olcek=0.3)
    KR, KR2 = m_('krt', '#8d92cc', 0.95), m_('krt2', '#c9ccf1', 0.92)
    for sira, y0, dal in ((640, 30, 3.2), (820, -22, 3.0)):
        z, on = teras(sira, 40, AU, AY, dalga=dal, faz=sira, dudak=2.2, y0=y0, tohum=int(sira))
        for i in range(9):
            x, r = -70 + 17.5 * i + rnd.uniform(-5, 5), rnd.uniform(2.0, 4.2)
            y = y0 + rnd.uniform(-9, 11)
            halka('kk', r, 0.42, KR2, yer=(x, y, z + 0.05), rot=(90, 0, 0), n=60)
            kure('kr', (x, y, z + 0.02), (r, r, 0.12), KR, C.KOK, seg=40, hal=8)
        for i in range(10):
            x, r = rnd.uniform(-72, 72), rnd.uniform(0.6, 1.5)
            tas((x, y0 + rnd.uniform(4, 16), z + r * 0.3), (r, r * 0.8, r * 0.7), KR2, i + int(sira))
    sahne_cek('sahne_uzay', isik=dict(ana=0.72, dunya=0.85))


# ================================================================ 5. VÜCUT (oyuncak maket: canlı renkli plastik, ahşap ayaklık)
def ayaklik(r=1.7, boy=1.0):
    """Müze maketi ayağı; döndürdüğü kök maketin durduğu yerdir."""
    torna('taban', [(0, 0), (r, 0), (r + 0.06, 0.10), (r + 0.02, 0.34), (r - 0.18, 0.46), (0, 0.46)], m_('ayaklik', '#c98a4e', 0.5, kaplama=0.4, r2='#e6b27a', aralik=(0, 0.5)), n=60)
    halka('kusak', r + 0.02, 0.07, PIRINC(), yer=(0, 0, 0.22), rot=(90, 0, 0), n=70)
    boru('mil', [(0, 0, 0.4), (0, 0, 0.5 + boy)], (0.17, 0.15), PIRINC(), C.KOK, n=4, seg=16)
    return bos('maket', C.KOK, (0, 0, 0.5 + boy))


def beyin():
    from mathutils import noise
    k = ayaklik(1.6, 0.7)
    B, B2 = m_('beyin', '#f08fa6', 0.4, kaplama=0.35, r2='#ffb9c6', aralik=(-1.5, 1.7), sss=0.08), m_('beyin2', '#e27c98', 0.45, kaplama=0.3)

    def kivrim(x, y, z):                                           # sarmal oluklar: gürültünün sıfır çizgileri
        p = Vector((x, y, z))
        w = Vector((noise.noise(p * 2.1 + Vector((3, 1, 7))), noise.noise(p * 2.1 + Vector((9, 4, 2))), noise.noise(p * 2.1 + Vector((5, 8, 3))))) * 0.42
        n = abs(noise.noise((p + w) * 2.7))
        k_ = 1 - 0.135 * math.exp(-(n / 0.085) ** 2)
        alt = 1 - 0.20 * max(0, -z - 0.25)
        return (x * k_, y * k_ * alt, max(z, -0.62 - 0.12 * x) * k_)
    b = bos('b', k, (0, 0, 1.75), (0, -4, 0))
    kure('beyin', (0, 0, 0), (2.55, 1.85, 1.95), B, b, sekil=kivrim, seg=260, hal=180)
    kure('beyincik', (-1.45, 0, -1.25), (0.98, 0.98, 0.62), B2, b, sekil=lambda x, y, z: (x * (1 - 0.05 * COS(24 * z)), y * (1 - 0.05 * COS(24 * z)), z), seg=80, hal=90)
    boru('sap', [(-0.35, 0, -0.95), (-0.55, 0, -1.6), (-0.62, 0, -2.2)], (0.52, 0.42, 0.34), B2, b, n=14, seg=24)
    nesne_cek('n_beyin', 86, donuk=12, egim=10)


def kalp():
    k = ayaklik(1.5, 0.45)
    KR, MV, KZ = m_('kalpr', '#e8505b', 0.28, kaplama=0.7, r2='#ff8088', aralik=(-1.8, 1.6), sss=0.06), m_('kalpm', '#5c8fe0', 0.3, kaplama=0.6), m_('kalpt', '#ff9f5e', 0.32, kaplama=0.6)
    b = bos('b', k, (0, 0, 1.95), (0, 14, 0))
    kaynastir('kalp', [(-0.72, 0, 0.55, 1.18, 1.05, 1.10), (0.72, 0, 0.62, 1.12, 1.05, 1.05), (0.05, -0.05, -0.35, 1.42, 1.15, 1.20), (0.18, 0, -1.25, 0.85, 0.78, 0.90), (0.26, 0, -1.85, 0.42, 0.40, 0.42)], KR, b, aralik=0.09, yumusat=9)
    boru('olukk', [(-0.35, -1.15, 0.95), (0.10, -1.24, 0.1), (0.42, -1.08, -0.85), (0.42, -0.72, -1.55)], (0.09, 0.11, 0.09, 0.05), m_('kalpo', '#ffc0b8', 0.35, kaplama=0.5), b, n=30, seg=12)
    boru('aort', [(0.15, 0.1, 1.1), (0.10, 0.05, 2.1), (0.55, 0.1, 2.75), (1.25, 0.15, 2.55), (1.45, 0.2, 1.9)], (0.42, 0.42, 0.42, 0.40, 0.38), KZ, b, n=44, seg=26)
    for x in (0.38, 0.78):
        boru('dal', [(x, 0.1, 2.65), (x + 0.03, 0.1, 3.3)], (0.19, 0.18), KZ, b, n=4, seg=18)
    boru('top', [(-0.95, 0.1, 1.0), (-1.02, 0.1, 2.65)], (0.38, 0.38), MV, b, n=6, seg=26)
    boru('akc', [(-0.35, -0.55, 1.15), (-0.30, -0.50, 1.85), (0.55, -0.35, 2.10), (1.35, -0.25, 2.05)], (0.34, 0.34, 0.32, 0.30), MV, b, n=34, seg=24)
    nesne_cek('n_kalp', 88, donuk=0, egim=8)


def akciger():
    k = ayaklik(1.5, 0.5)
    P, P2, BR = m_('akc', '#f58ea0', 0.4, kaplama=0.35, r2='#ffbac2', aralik=(-1.8, 1.8), sss=0.08), m_('akco', '#d96f86', 0.5), m_('akcb', '#8fc4ea', 0.35, kaplama=0.6)
    b = bos('b', k, (0, 0, 1.95))
    boru('mil2', [(0, 0.35, -0.2), (0, 0.35, 2.4)], (0.15, 0.15), PIRINC(), k, n=4, seg=14)
    def lob(s_):
        return lambda x, y, z: (x * (1 - 0.34 * max(0, z) ** 1.4) * (0.72 if x * s_ < 0 else 1.0) - 0.22 * s_ * max(0, z) ** 2, y * (1 - 0.30 * max(0, z)), max(z, -0.86 - 0.10 * x * s_))
    for s_ in (-1, 1):
        kure('lob', (s_ * 1.22, 0, 0), (1.22 if s_ < 0 else 1.10, 0.95, 2.05), P, b, sekil=lob(s_), seg=80, hal=60)
    for N in ([(-2.40, -0.45, -0.25), (-1.85, -0.92, 0.10), (-1.10, -0.95, 0.35), (-0.62, -0.70, 0.45)], [(-2.15, -0.62, -1.15), (-1.55, -0.90, -0.75), (-0.95, -0.92, -0.45), (-0.58, -0.70, -0.30)], [(0.55, -0.70, 0.40), (1.15, -0.94, 0.05), (1.75, -0.86, -0.45), (2.25, -0.45, -0.95)]):
        boru('yarik', N, (0.05, 0.075, 0.075, 0.05), P2, b, n=24, seg=10)
    boru('soluk', [(0, -0.1, 3.0), (0, -0.1, 1.85), (0, -0.15, 1.15)], (0.34, 0.34, 0.33), BR, b, n=60, seg=26, kabart=lambda t, a: 1 + 0.10 * COS(PI2 * 7 * t))
    for s_ in (-1, 1):
        boru('brons', [(0, -0.15, 1.20), (s_ * 0.45, -0.35, 0.78), (s_ * 0.95, -0.72, 0.45)], (0.28, 0.23, 0.17), BR, b, n=24, seg=20)
    nesne_cek('n_akciger', 86, egim=6)


def mide():
    k = ayaklik(1.5, 0.5)
    M, M2 = m_('mide', '#f0985e', 0.35, kaplama=0.5, r2='#ffc08c', aralik=(-1.6, 1.7), sss=0.08), m_('mide2', '#d97b45', 0.45)
    b = bos('b', k, (0.1, 0, 2.0))
    Y = egri([(-0.05, 0, 2.55), (0.0, 0, 1.75), (0.70, 0, 1.0), (0.95, 0, 0.0), (0.40, 0, -1.05), (-0.75, 0, -1.40), (-1.60, 0, -0.85), (-1.95, 0, -0.15)], 44)
    R = egri([0.30, 0.36, 1.02, 1.16, 0.98, 0.62, 0.40, 0.36], 44)
    kaynastir('mide', [(p.x, p.y, p.z, r, r * 0.88, r) for p, r in zip(Y, R)], M, b, aralik=0.09, yumusat=9)
    halka('kapi', 0.40, 0.11, M2, b, yer=(0.0, 0, 1.92), rot=(90, 0, 0), n=40)
    for N in ([(1.02, -0.80, 1.05), (1.42, -0.86, 0.05), (0.98, -0.80, -0.95)], [(0.45, -0.88, 0.80), (0.80, -1.02, 0.0), (0.42, -0.88, -0.80)]):
        boru('kivrim', N, (0.03, 0.085, 0.03), M2, b, n=24, seg=10)
    nesne_cek('n_mide', 86, egim=8)


def bobrek():
    k = ayaklik(1.6, 0.4)
    B, B2, SR, MV, KZ = m_('bob', '#b5473f', 0.3, kaplama=0.6, r2='#dd7263', aralik=(-1.4, 1.4), sss=0.05), m_('bob2', '#8f332f', 0.4), m_('bobs', '#ffd166', 0.35, kaplama=0.5), m_('kalpm', '#5c8fe0', 0.3, kaplama=0.6), m_('kalpt', '#ff9f5e', 0.32, kaplama=0.6)
    b = bos('b', k, (0, 0, 1.75))
    for s_ in (-1, 1):
        g = bos('g', b, (s_ * 1.72, 0, 0.45), (0, s_ * 10, 0))
        boru('bob', [(-s_ * 0.38, 0, 1.12), (s_ * 0.22, 0, 0.72), (s_ * 0.40, 0, 0.0), (s_ * 0.22, 0, -0.72), (-s_ * 0.38, 0, -1.12)], (0.62, 0.86, 0.90, 0.86, 0.62), B, g, n=60, seg=40, yassi=0.92)
        boru('dam', [(-s_ * 0.45, -0.1, 0.22), (-s_ * 1.72, -0.1, 0.42)], (0.20, 0.20), KZ, g, n=5, seg=18)
        boru('dam', [(-s_ * 0.45, -0.25, -0.12), (-s_ * 1.72, -0.25, 0.02)], (0.20, 0.20), MV, g, n=5, seg=18)
        boru('idrar', [(-s_ * 0.42, -0.2, -0.45), (-s_ * 0.92, -0.2, -0.85), (-s_ * 1.18, -0.2, -1.65), (-s_ * 1.38, -0.2, -2.15)], (0.22, 0.17, 0.14, 0.13), SR, g, n=30, seg=16)
    boru('ana', [(-0.20, 0.05, 2.25), (-0.20, 0.05, -1.1)], (0.26, 0.26), KZ, b, n=5, seg=22)
    boru('ana', [(0.26, 0.05, 2.25), (0.26, 0.05, -1.1)], (0.26, 0.26), MV, b, n=5, seg=22)
    nesne_cek('n_bobrek', 86, egim=6)


TEN = lambda: m_('ten', '#f3b98f', 0.5, sss=0.12, r2='#ffd3ae', aralik=(-1.8, 1.8))
TEN2 = lambda: m_('ten2', '#dd9468', 0.6, sss=0.1)


def goz_():
    k = ayaklik(1.4, 0.45)
    b = bos('b', k, (0, 0, 1.65))
    kure('top', (0, 0, 0), 1.72, m_('gozt', '#ffffff', 0.15, kaplama=0.9, isima=0.08), b, seg=70, hal=46)
    kure('iris', (0, -1.02, 0.0), (1.02, 0.78, 1.02), m_('giris', '#2f8fd0', 0.2, kaplama=0.9, r2='#7fd6f5', aralik=(-0.9, 0.9), isima=0.08), b, seg=60, hal=40)
    halka('irisk', 0.98, 0.07, m_('gkenar', '#1f5f98', 0.4), b, yer=(0, -1.28, 0), n=70)
    kure('bebek', (0, -1.42, 0.0), (0.52, 0.42, 0.52), SIYAH(), b, seg=40, hal=26)
    kure('par', (-0.30, -1.82, 0.34), (0.21, 0.09, 0.23), PARLAK(), b, seg=18, hal=12)
    kure('par', (0.30, -1.80, -0.26), (0.10, 0.05, 0.10), PARLAK(), b, seg=14, hal=10)
    kure('kapak', (0, 0.02, 0.06), 1.86, TEN(), b, rot=(-6, 0, 0), sekil=lambda x, y, z: (x, y, max(z, 0.40 + 0.10 * (1 - x * x))), seg=80, hal=60)
    for x in (-1.15, -0.60, 0.0, 0.60, 1.15):                      # kirpikler
        y = -math.sqrt(max(0.1, 1.86 ** 2 * 0.80 - x * x))
        boru('kirpik', [(x, y, 0.92), (x * 1.18, y - 0.42, 1.12), (x * 1.32, y - 0.62, 1.52)], (0.09, 0.075, 0.02), m_('kirpik', '#4a2c22', 0.5), b, n=12, seg=8)
    nesne_cek('n_goz', 82, donuk=10, egim=6)


def kulak():
    k = ayaklik(1.3, 0.35)
    T, T2 = TEN(), TEN2()
    b = bos('b', k, (0, 0, 2.15), (0, 6, 0))
    kure('ana', (0.05, 0.2, 0.15), (1.42, 0.42, 1.95), T, b, sekil=lambda x, y, z: (x * (1 + 0.16 * z), y, z), seg=60, hal=40)
    kure('meme', (-0.35, 0.0, -1.72), (0.68, 0.42, 0.62), T, b, seg=40, hal=26)
    kure('ic', (-0.02, -0.12, 0.02), (0.98, 0.26, 1.35), T2, b, sekil=lambda x, y, z: (x * (1 + 0.16 * z), y, z), seg=50, hal=34)
    boru('kivrim', [(-0.55, -0.15, 0.10), (-1.05, -0.12, 0.85), (-0.72, -0.12, 1.88), (0.45, -0.12, 2.18), (1.45, -0.10, 1.42), (1.42, -0.08, 0.10), (0.85, -0.05, -1.05), (0.10, -0.05, -1.72)], (0.22, 0.30, 0.34, 0.36, 0.36, 0.34, 0.32, 0.26), T, b, n=90, seg=22)
    boru('kivrim2', [(-0.05, -0.28, 1.20), (0.62, -0.28, 0.95), (0.68, -0.28, 0.05), (0.15, -0.28, -0.72), (-0.45, -0.24, -0.85)], (0.16, 0.24, 0.26, 0.24, 0.22), T, b, n=50, seg=18)
    kure('delik', (-0.32, -0.36, -0.02), (0.30, 0.10, 0.38), m_('kdelik', '#8a4a30', 0.8), b, seg=28, hal=16)
    kure('tragus', (-0.72, -0.35, -0.15), (0.26, 0.24, 0.40), T, b, seg=24, hal=16)
    nesne_cek('n_kulak', 86, donuk=14, egim=6)


def burun():
    """Yandan görünen burun maketi: alın, burun sırtı, ucu, kanadı ve deliği tek bakışta okunur."""
    k = ayaklik(1.5, 0.35)
    T = TEN()
    b = bos('b', k, (0.25, 0, 0.62))
    boru('mil2', [(-0.05, 0, -0.3), (-0.05, 0, 1.2)], (0.17, 0.17), PIRINC(), k, n=4, seg=14)
    K = [(1.30, 0.75), (1.36, 2.2), (1.30, 3.75), (1.05, 4.48), (0.52, 4.66), (0.02, 4.45), (-0.12, 3.95), (-0.10, 3.45), (-0.48, 2.85), (-1.05, 2.15), (-1.62, 1.62), (-1.98, 1.15), (-1.88, 0.72), (-1.42, 0.50), (-0.86, 0.42), (-0.34, 0.22), (0.16, 0.0), (0.72, 0.02), (1.12, 0.26)]
    n, P = len(K), []
    for q in range(n):                                              # köşelerden geçen yumuşak eğri (Catmull-Rom)
        a, c, d, e = K[q - 1], K[q], K[(q + 1) % n], K[(q + 2) % n]
        for t in (0, 0.2, 0.4, 0.6, 0.8):
            P.append(tuple(0.5 * (2 * c[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * c[m] + 4 * d[m] - e[m]) * t * t + (3 * c[m] - a[m] - 3 * d[m] + e[m]) * t ** 3) for m in (0, 1)))
    levha('profil', P, 1.7, T, b, pah=0.24)
    kure('kanat', (-0.70, -0.66, 1.10), (0.72, 0.46, 0.58), m_('bkanat', '#f3bf98', 0.5, kaplama=0.2, r2='#fbdcc0', aralik=(-0.5, 0.6), sss=0.06), b, rot=(0, 14, 0), seg=44, hal=30)
    kure('delik', (-1.02, -0.92, 0.72), (0.34, 0.18, 0.17), m_('kdelik', '#8a4a30', 0.8), b, rot=(0, 10, 0), seg=28, hal=18)
    kure('yanak', (0.62, -0.84, 1.75), (0.42, 0.08, 0.36), m_('byanak', '#f39c86', 0.6), b, seg=30, hal=16)
    boru('par', [(-0.42, -0.86, 2.62), (-0.80, -0.86, 2.18), (-1.18, -0.86, 1.80)], (0.05, 0.10, 0.05), m_('tpar', '#fff3e6', 0.3, isima=0.5), b, n=16, seg=8)
    nesne_cek('n_burun', 82, donuk=20, egim=4)


def dil():
    k = ayaklik(1.5, 0.35)
    b = bos('b', k, (0, 0, 2.95))
    boru('mil2', [(0, 0, -0.2), (0, 0, 2.4)], (0.17, 0.17), PIRINC(), k, n=4, seg=14)
    D = lambda q, qa=1.0: [(q * 2.15 * COS(a), q * qa * (1.25 * S(a) if a < math.pi else 1.55 * S(a))) for a in (PI2 * i / 60 for i in range(60))]
    levha('dudak', D(1.0), 0.9, m_('dudak', '#e9545f', 0.3, kaplama=0.6, r2='#ff8089', aralik=(-1.5, 1.2)), b, pah=0.34)
    levha('ic', D(0.76, 0.74), 1.0, AGIZ(), b, y=-0.02, pah=0.08)
    for i in range(6):
        x = -1.15 + 0.46 * i
        levha('dis', yuvarlak(x - 0.215, x + 0.215, 0.30 + 0.10 * abs(i - 2.5) / 2.5, 0.86, 0.12), 0.5, m_('disl', '#ffffff', 0.25, kaplama=0.6, isima=0.1), b, y=-0.36, pah=0.09)
    dk = bos('dk', b, (0, -0.62, -0.30), (12, 0, 0))                  # dil: ucu yuvarlak, öne uzanmış
    U = [(1.02, 0.0), (1.06, -1.05)] + [(1.06 * COS(a), -1.05 - 1.0 * S(a)) for a in (math.pi * i / 24 for i in range(1, 24))] + [(-1.06, -1.05), (-1.02, 0.0)]
    levha('dil', U, 0.62, m_('dilp', '#ff7a92', 0.35, kaplama=0.55, r2='#ff9fb0', aralik=(-2.4, 0), sss=0.08), dk, pah=0.26)
    boru('oluk', [(0, -0.34, -0.25), (0, -0.36, -0.9), (0, -0.34, -1.45)], (0.04, 0.06, 0.02), m_('dilo', '#f0788f', 0.5), dk, n=20, seg=10)
    nesne_cek('n_dil', 82, donuk=10, egim=2)


def kemik():
    g = bos('g', C.KOK, (0, 0, 0), (0, 48, 0))
    kaynastir('kemik', [(0, 0, z * 0.32, 0.52 + 0.06 * abs(z * 0.32) ** 1.2, 0.48, 0.42) for z in range(-7, 8)] + [(s_ * 0.62, 0, t * 2.75, 0.82, 0.70, 0.78) for s_ in (-1, 1) for t in (-1, 1)], m_('kemik', '#fdf6e4', 0.45, kaplama=0.3, r2='#efe0c0', aralik=(3, -3), sss=0.1), g, aralik=0.09, yumusat=8)
    nesne_cek('n_kemik', 82, egim=8)


def dis():
    kok = [(t * (0.66 + 0.20 * i / 16), 0, 1.95 - 1.72 * i / 16, 0.70 - 0.44 * (i / 16) ** 1.3, 0.74 - 0.44 * (i / 16) ** 1.3, 0.42 - 0.12 * i / 16) for t in (-1, 1) for i in range(17)]
    tac = [(t * 0.70, 0, 2.95, 0.88, 0.95, 0.72) for t in (-1, 1)] + [(0, 0, 2.40, 1.52, 1.12, 0.86), (0, 0, 2.05, 1.36, 1.02, 0.80)]
    kaynastir('dis', tac + kok, m_('dis', '#ffffff', 0.18, kaplama=0.9, r2='#ffe9c4', aralik=(1.7, 0), isima=0.05), aralik=0.08, yumusat=12)
    boru('par', [(-0.95, -0.98, 2.2), (-1.0, -1.0, 2.75), (-0.72, -0.92, 3.2)], (0.07, 0.13, 0.06), PARLAK(), C.KOK, n=14, seg=8)
    nesne_cek('n_dis', 78, donuk=14, egim=8)


def stetoskop():
    H, M = m_('stet', '#3f9e98', 0.35, kaplama=0.5), METAL()
    g = bos('g', C.KOK, (0, 0, 0), (0, 0, 0))
    for s_ in (-1, 1):
        boru('kulak', [(s_ * 0.72, 0, 3.1), (s_ * 1.18, 0, 2.3), (s_ * 1.05, 0, 1.3), (s_ * 0.25, 0, 0.55)], (0.13, 0.14, 0.14, 0.15), M, g, n=36, seg=14)
        kure('uc', (s_ * 0.66, 0, 3.22), (0.24, 0.24, 0.28), SIYAH(), g, seg=18, hal=12)
    boru('hortum', [(0, 0, 0.75), (0, 0, 0.1), (0.05, -0.1, -0.9), (0.9, -0.2, -1.95), (2.05, -0.3, -1.65), (2.25, -0.3, -0.55)], (0.28, 0.24, 0.22, 0.22, 0.22, 0.20), H, g, n=70, seg=20)
    k = bos('bas', g, (2.25, -0.45, 0.35))
    torna('govde', [(0, 0), (0.86, 0), (0.95, 0.10), (0.92, 0.28), (0.55, 0.42), (0, 0.42)], M, k, rot=(90, 0, 0), yer=(0, 0.15, 0), n=50)
    torna('zar', [(0, 0), (0.72, 0), (0.70, 0.06), (0, 0.06)], m_('zar', '#f3f7fb', 0.35, isima=0.1), k, rot=(90, 0, 0), yer=(0, -0.26, 0), n=44)
    halka('cember', 0.80, 0.09, H, k, yer=(0, -0.22, 0), n=60)
    nesne_cek('n_stetoskop', 86, egim=4)


def ortu_vucut():
    """Muayene paravanı: ahşap çerçeve, büzgülü nane yeşili bez; dokununca toplanır."""
    A, B = m_('parc', '#fffaf4', 0.4, kaplama=0.5), m_('parb', '#74c7b8', 0.8, r2='#9fded0', aralik=(0, 8), sss=0.1)
    n = 90
    v, f = [], []
    for j, z in enumerate((1.0, 2.6, 4.2, 5.8, 7.4)):
        for i in range(n + 1):
            x = -3.7 + 7.4 * i / n
            v.append((x, -0.28 * COS(i / n * PI2 * 9) * (0.55 + 0.45 * abs(j - 2) / 2), z))
    for j in range(4):
        for i in range(n):
            a = j * (n + 1) + i
            f.append((a, a + 1, a + n + 2, a + n + 1))
    nesne('bez', v, f, B, C.KOK)
    for x in (-3.95, 3.95):
        boru('dik', [(x, 0, 0.35), (x, 0, 8.4)], (0.27, 0.27), A, C.KOK, n=5, seg=18)
        kure('topuz', (x, 0, 8.6), 0.36, PIRINC(), C.KOK, seg=20, hal=14)
        boru('ayak', [(x, -0.9, 0.2), (x, 0, 0.42), (x, 0.9, 0.2)], (0.2, 0.24, 0.2), A, C.KOK, n=10, seg=14)
    for z in (0.95, 7.65):
        boru('yatay', [(-3.95, 0, z), (3.95, 0, z)], (0.22, 0.22), A, C.KOK, n=5, seg=16)
    levha('arti', [(-0.35, 1.05), (0.35, 1.05), (0.35, 0.35), (1.05, 0.35), (1.05, -0.35), (0.35, -0.35), (0.35, -1.05), (-0.35, -1.05), (-0.35, -0.35), (-1.05, -0.35), (-1.05, 0.35), (-0.35, 0.35)], 0.25, m_('parb2', '#ffffff', 0.6, isima=0.1), C.KOK, y=-0.42, yer=(0, 4.3), pah=0.08)
    nesne_cek('o_vucut', 104, egim=8)


def s_vucut():
    y = 52
    nesne('duvar', [(-90, y, -90), (90, y, -90), (90, y, 90), (-90, y, 90)], [(0, 1, 2, 3)], m_('vduvar', '#efc6cf', 0.95, r2='#f6d9de', aralik=(-20, 60)), C.KOK, duz=True)
    SR, KT = m_('vserit', '#f5d6dc', 0.9), m_('varti', '#8fc6bf', 0.8)
    for i in range(-9, 10):                                        # duvar kâğıdı: geniş soluk şeritler
        kutu('s', (i * 9.6, y - 0.1, 10), (4.8, 0.12, 140), SR, pah=0.02)
    # duvardaki soluk çerçeveler: boy cetveli ve kalp atışı çizgisi (renk olarak geride)
    C2, IC = m_('vcer', '#ffffff', 0.5, kaplama=0.3), m_('vcic', '#e9f3f4', 0.7)
    x, _, z = yp(720, 208, y)
    kutu('cer', (x, y - 0.8, z), (50, 1.4, 17), C2, pah=0.6)
    kutu('ic', (x, y - 1.4, z), (46.5, 0.8, 13.6), IC, pah=0.2)
    N = [(-22, 0), (-13, 0), (-11, 1.4), (-9, 0), (-7, 0), (-5.5, -2.2), (-3.2, 5.0), (-0.8, -4.0), (0.8, 0), (4, 0), (6.2, 1.8), (8.4, 0), (22, 0)]
    for (x0, z0), (x1, z1) in zip(N, N[1:]):
        boru('nabiz', [(x + x0, y - 2.0, z + z0), (x + x1, y - 2.0, z + z1)], (0.34, 0.34), m_('nabiz', '#9fd2cd', 0.6), C.KOK, n=3, seg=10)
    for px in (150, 1290):
        x, _, z = yp(px, 196, y)
        torna('saat', [(0, 0), (6.2, 0), (6.2, 0.9), (5.6, 1.2), (5.4, 0.8), (0, 0.8)], C2, yer=(x, y - 0.4, z), rot=(90, 0, 0), n=60)
        a, b = 3.2, 1.15                                          # sağlık artısı (kalp olsa aranan organla karışırdı); tek parça levha
        levha('arti', [(-b, a), (b, a), (b, b), (a, b), (a, -b), (b, -b), (b, -a), (-b, -a), (-b, -b), (-a, -b), (-a, b), (-b, b)], 0.9, KT, C.KOK, y=y - 1.7, yer=(x, z), pah=0.3)
    BZ, BZ2, BZ3 = m_('vraf', '#c9e2de', 0.5, kaplama=0.2), m_('vraf2', '#b5dcd6', 0.5, kaplama=0.2), m_('vraf3', '#8fc6bf', 0.5, kaplama=0.2)
    z = raf(0, 43, 17, 2.2, BZ, pah=0.7)
    kutu('altserit', (0, 44, z - 2.9), (170, 12, 1.4), BZ3, pah=0.35)
    z = raf(1, 14, 32, 2.4, BZ, pah=0.8)
    kutu('govde', (0, 14.5, z - 22), (170, 29, 40), BZ3, pah=0.4)
    for i in range(-3, 4):
        x = i * 23.5
        kutu('cek', (x, -0.2, z - 7.4), (22, 0.9, 8.4), BZ2, pah=0.8)
        kutu('cek', (x, -0.2, z - 16.8), (22, 0.9, 8.4), BZ2, pah=0.8)
        for q in (-7.4, -16.8):
            boru('kulp', [(x - 2.2, -1.0, z + q), (x - 1.8, -2.0, z + q), (x + 1.8, -2.0, z + q), (x + 2.2, -1.0, z + q)], (0.3, 0.34, 0.34, 0.3), PIRINC(), C.KOK, n=20, seg=12)
    ZM, ZM2 = m_('vzem', '#e9bcc4', 0.55, kaplama=0.15), m_('vzem2', '#f3d8da', 0.5, kaplama=0.15)
    z = raf(2, -22, 38, 3.0, ZM, pah=0.9)
    for i in range(-15, 16):                                       # zeminde satranç döşeme
        for j in range(4):
            if (i + j) % 2:
                kutu('d', (i * 6.0, -36 + 9.2 * j, z + 0.04), (6.0, 9.2, 0.12), ZM2, pah=0.02)
    sahne_cek('sahne_vucut', isik=dict(ana=0.42, dunya=1.28, dolgu=0.9))


# ================================================================ 6. DENİZ (yüzenler sola bakar; gövde x boyunca)
def yuzgec(P, mal, eb=None, yer=(0, 0, 0), rot=(0, 0, 0), kalin=0.16, pah=0.06):
    """Yassı yüzgeç: (x, z) çokgeni köşelerinden yumuşatılır."""
    P = [Vector((x, z)) for x, z in P]
    n, Q = len(P), []
    for i, p in enumerate(P):
        a, b = P[i - 1], P[(i + 1) % n]
        for t in (0.0, 0.25, 0.5, 0.75, 1.0):
            u, v = p.lerp(a, 0.32), p.lerp(b, 0.32)
            q = u.lerp(p, t).lerp(p.lerp(v, t), t)
            Q.append((q.x, q.y))
    k = bos('yz', eb or C.KOK, yer, rot)
    levha('yuzgec', Q, kalin, mal, k, pah=pah)
    return k


def palamut():
    G = m_('pal', '#dfe9f3', 0.25, kaplama=0.7, r2='#2f6fb5', aralik=(-0.35, 0.45), metal=0.1, isima=0.04)
    KY, CZ = m_('palk', '#2a5f9e', 0.4, kaplama=0.4), m_('palc', '#1f4a80', 0.5)
    boru('govde', [(-3.15, 0, -0.05), (-2.6, 0, 0.02), (-1.2, 0, 0.05), (0.4, 0, 0.02), (1.9, 0, 0), (2.9, 0, 0)], (0.06, 0.52, 1.16, 1.16, 0.55, 0.20), G, C.KOK, n=90, seg=44, yassi=0.62)
    yuzgec([(2.55, 0.0), (3.35, 0.85), (4.15, 1.62), (3.72, 0.55), (3.55, 0.0), (3.72, -0.55), (4.15, -1.62), (3.35, -0.85)], KY)
    yuzgec([(-1.35, 0.98), (-0.95, 2.05), (0.15, 1.42), (0.55, 0.98)], KY)
    yuzgec([(0.95, 0.70), (1.25, 1.35), (1.95, 0.52)], KY)
    yuzgec([(0.75, -0.72), (1.05, -1.42), (1.80, -0.52)], KY)
    for i in range(6):                                             # sırtındaki eğik çizgiler (palamudun ayırt edici izi)
        x = -0.75 + 0.48 * i
        h = 0.98 - 0.13 * max(0, i - 1)
        boru('cizgi', [(x + 0.42, -0.30 * h, 0.86 * h), (x + 0.12, -0.56 * h, 0.58 * h), (x - 0.18, -0.68 * h, 0.26 * h)], (0.05, 0.075, 0.03), CZ, C.KOK, n=12, seg=8)
    boru('solungac', [(-1.52, -0.52, 0.62), (-1.28, -0.70, 0.05), (-1.55, -0.56, -0.55)], (0.05, 0.09, 0.05), CZ, C.KOK, n=16, seg=8)
    yuzgec([(-1.1, 0.10), (-0.15, 0.02), (0.05, -0.55), (-0.85, -0.38)], KY, yer=(0, -0.78, -0.10), rot=(0, 0, -14), kalin=0.12)
    goz(-2.18, -0.52, 0.22, 0.30)
    boru('agiz', [(-3.02, -0.16, -0.14), (-2.72, -0.36, -0.26), (-2.42, -0.48, -0.20)], (0.04, 0.05, 0.03), SIYAH(), C.KOK, n=12, seg=8)
    nesne_cek('n_palamut', 94, asili=True, donuk=18, egim=6)


def kopekbaligi():
    G = m_('kop', '#f3f7fa', 0.45, kaplama=0.3, r2='#7f97b2', aralik=(-0.42, 0.18))
    KY, CZ = m_('kopk', '#7189a6', 0.5, kaplama=0.2), m_('kopc', '#4f6480', 0.6)
    boru('govde', [(-3.6, 0, 0.18), (-3.0, 0, 0.15), (-1.7, 0, 0.05), (0.0, 0, 0.02), (1.8, 0, 0.12), (3.2, 0, 0.30)], (0.20, 0.72, 1.18, 1.12, 0.62, 0.22), G, C.KOK, n=90, seg=44, yassi=0.86)
    yuzgec([(2.85, 0.25), (3.55, 1.15), (4.55, 2.25), (4.10, 0.95), (3.75, 0.25), (4.05, -0.75), (3.35, -0.35)], KY)
    yuzgec([(-0.75, 0.95), (-0.05, 2.35), (0.35, 2.30), (0.55, 0.90)], KY)
    yuzgec([(1.70, 0.62), (2.05, 1.10), (2.35, 0.52)], KY)
    for s_ in (-1, 1):
        yuzgec([(-1.0, 0.1), (0.45, -1.75), (0.15, 0.05)], KY, yer=(-0.2, s_ * 0.80, -0.45), rot=(s_ * -34, 0, s_ * 6))
    for i in range(5):                                             # beş solungaç yarığı
        x = -1.62 + 0.27 * i
        boru('yarik', [(x, -0.88, 0.42), (x + 0.10, -1.01, 0.05), (x, -0.95, -0.32)], (0.03, 0.055, 0.03), CZ, C.KOK, n=12, seg=8)
    goz(-2.62, -0.68, 0.36, 0.30)
    boru('gulus', [(-3.30, -0.34, -0.22), (-2.85, -0.62, -0.42), (-2.30, -0.84, -0.30), (-2.10, -0.90, -0.12)], (0.045, 0.06, 0.06, 0.04), SIYAH(), C.KOK, n=18, seg=8)
    kure('burun', (-3.42, -0.22, 0.30), (0.06, 0.05, 0.05), SIYAH(), C.KOK, seg=10, hal=8)
    kure('allik', (-2.12, -0.90, 0.12), (0.18, 0.06, 0.12), PEMBE(), C.KOK, seg=16, hal=10)
    nesne_cek('n_kopekbaligi', 100, asili=True, donuk=20, egim=4)


def ahtapot():
    A, A2, V = m_('aht', '#e8674f', 0.4, kaplama=0.4, r2='#ff9a78', aralik=(-1.2, 1.6), sss=0.08), m_('aht2', '#e8674f', 0.45, kaplama=0.3), m_('ahtv', '#ffd9c4', 0.6)
    kure('kafa', (0, 0.15, 2.75), (1.55, 1.42, 1.75), A, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.10 * z), y * (1 + 0.10 * z), z), seg=70, hal=46)
    for i in range(8):                                             # tam sekiz kol
        a = math.radians(-157.5 + 45 * i) if i < 4 else math.radians(22.5 + 45 * (i - 4))
        c, s_ = COS(a), S(a)
        u = 3.0 if s_ < 0 else 2.9
        yn = 1 if c > 0 else -1
        N = [(0.75 * c, 0.15 + 0.7 * s_, 1.55), (1.45 * c, 1.3 * s_, 0.62), (0.76 * u * c, 0.70 * u * s_, 0.30), (u * c, 0.86 * u * s_, 0.42), (u * c + 0.18 * yn, 0.80 * u * s_, 1.02), (u * c - 0.22 * yn, 0.80 * u * s_, 1.10)]
        boru('kol', N, (0.62, 0.50, 0.36, 0.27, 0.19, 0.09), A2, C.KOK, n=46, seg=20)
        if s_ < 0:
            for t in range(3):                                     # vantuzlar
                q = 1.35 + 0.50 * t
                kure('v', (q * c * 1.02, q * s_ * 0.94 - 0.36 + 0.05 * t, 0.60 - 0.11 * t), (0.13, 0.07, 0.13), V, C.KOK, seg=14, hal=8)
    for s_ in (-1, 1):
        goz(s_ * 0.56, -1.12, 2.62, 0.42)
    gulus(0, -1.32, 1.98, 0.34)
    allik(0.98, -1.05, 2.10, r=0.22)
    for x, z, r in ((-0.55, 3.95, 0.20), (0.15, 4.18, 0.15), (0.72, 3.75, 0.17)):
        kure('benek', (x, -0.72, z), (r, 0.10, r * 0.8), V, C.KOK, rot=(-42, 0, 0), seg=16, hal=10)
    nesne_cek('n_ahtapot', 92, egim=20)


def yengec():
    K1, K2 = m_('yen', '#e2502f', 0.35, kaplama=0.6, r2='#ff7d4a', aralik=(-0.7, 0.9)), m_('yen2', '#c93f22', 0.4, kaplama=0.4)
    kure('govde', (0, 0, 1.45), (1.95, 1.35, 1.00), K1, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.12 * z), y, max(z, -0.62)), seg=70, hal=44)
    for s_ in (-1, 1):
        for i in range(4):                                         # dört çift yürüme bacağı
            y = -0.75 + 0.42 * i
            boru('bacak', [(s_ * 1.30, y, 1.15), (s_ * (1.95 + 0.34 * i), y - 0.1, 1.10 + 0.30 * i), (s_ * (2.15 + 0.52 * i), y - 0.15, 0.55 + 0.12 * i), (s_ * (2.10 + 0.56 * i), y - 0.2, 0.05)], (0.25, 0.22, 0.17, 0.05), K2, C.KOK, n=26, seg=14)
        boru('kol', [(s_ * 1.35, -0.75, 1.45), (s_ * 2.15, -1.10, 1.95), (s_ * 1.95, -1.25, 2.65)], (0.28, 0.27, 0.24), K2, C.KOK, n=20, seg=16)
        k = bos('kiskac', C.KOK, (s_ * 1.88, -1.28, 3.05), (0, s_ * -14, 0))
        kure('k1', (s_ * 0.26, 0, 0.20), (0.50, 0.38, 0.84), K1, k, rot=(0, s_ * 18, 0), sekil=lambda x, y, z, s_=s_: (x * (1 - 0.55 * max(0, z)) - s_ * 0.55 * max(0, z) ** 2, y, z), seg=34, hal=24)
        kure('k2', (s_ * -0.36, 0, 0.30), (0.27, 0.28, 0.64), K1, k, rot=(0, s_ * -24, 0), sekil=lambda x, y, z, s_=s_: (x * (1 - 0.55 * max(0, z)) + s_ * 0.6 * max(0, z) ** 2, y, z), seg=28, hal=20)
        boru('sap', [(s_ * 0.52, -0.85, 2.1), (s_ * 0.55, -0.95, 2.75)], (0.12, 0.11), K2, C.KOK, n=6, seg=12)
        goz(s_ * 0.55, -0.98, 2.92, 0.33)
    gulus(0, -1.28, 1.42, 0.36)
    allik(0.92, -1.12, 1.40, r=0.22)
    nesne_cek('n_yengec', 96, egim=12)


def denizati():
    D, D2, D3 = m_('dat', '#f5a623', 0.45, kaplama=0.35, r2='#ffd166', aralik=(-3, 3), sss=0.06), m_('dat2', '#ffe3a3', 0.6), m_('dat3', '#e57f1c', 0.5)
    halkali = lambda t, a: 1 + 0.045 * COS(PI2 * 17 * t)           # kemik halkalı gövde
    boru('govde', [(-0.35, 0, 2.05), (0.32, 0, 1.55), (0.52, 0, 0.6), (0.18, 0, -0.5), (0.22, 0, -1.6), (0.72, 0, -2.5), (0.42, 0, -3.25), (-0.30, 0, -3.10), (-0.38, 0, -2.55), (0.02, 0, -2.40)], (0.55, 0.72, 0.98, 0.86, 0.50, 0.34, 0.26, 0.20, 0.15, 0.09), D, C.KOK, n=180, seg=34, kabart=halkali)
    kure('karin', (-0.18, -0.38, 0.35), (0.62, 0.50, 1.15), D2, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.03 * COS(16 * z)), y, z), rot=(0, -6, 0), seg=40, hal=50)
    kure('kafa', (-0.62, 0, 2.62), (0.82, 0.66, 0.70), D, C.KOK, seg=50, hal=34)
    boru('hortum', [(-1.0, 0, 2.52), (-1.85, 0, 2.18), (-2.15, 0, 2.05)], (0.34, 0.22, 0.29), D, C.KOK, n=20, seg=20)
    for i, (x, z, b) in enumerate(((-0.72, 3.25, 0.42), (-0.30, 3.20, 0.48), (0.05, 2.92, 0.40))):
        damla('tac', (x, 0, z), (0.20, 0.16, b), D3, rot=(0, -16 + 26 * i, 0), seg=18, hal=14)
    yuzgec([(0.95, 1.35), (1.85, 1.05), (1.98, 0.35), (1.55, -0.25), (0.75, -0.25)], D3, kalin=0.12)
    for i in range(4):
        boru('isinc', [(0.95, -0.09, 1.0 - 0.32 * i), (1.72, -0.09, 0.92 - 0.32 * i)], (0.045, 0.03), D2, C.KOK, n=4, seg=6)
    goz(-0.80, -0.52, 2.72, 0.30)
    kure('allik', (-0.52, -0.62, 2.36), (0.15, 0.06, 0.10), PEMBE(), C.KOK, seg=14, hal=10)
    nesne_cek('n_denizati', 98, asili=True, donuk=12, egim=4)


def yunus():
    G = m_('yun', '#eef6fb', 0.25, kaplama=0.7, r2='#5f9fd0', aralik=(-0.30, 0.22))
    KY = m_('yunk', '#4c8cc0', 0.3, kaplama=0.6)
    g = bos('g', C.KOK, (0, 0, 0), (0, 14, 0))
    boru('govde', [(-2.55, 0, -0.18), (-2.0, 0, 0.05), (-0.8, 0, 0.42), (0.7, 0, 0.42), (2.0, 0, -0.10), (3.1, 0, -0.95)], (0.62, 0.92, 1.12, 0.98, 0.52, 0.20), G, g, n=90, seg=44, yassi=0.88)
    kure('kafa', (-2.45, 0, 0.0), (0.88, 0.78, 0.80), G, g, seg=50, hal=34)
    boru('gaga', [(-2.95, 0, -0.22), (-3.55, 0, -0.30), (-3.85, 0, -0.30)], (0.42, 0.26, 0.17), G, g, n=20, seg=22, yassi=0.95)
    yuzgec([(-0.15, 1.35), (0.85, 2.45), (1.05, 2.35), (0.95, 1.25)], KY, g)
    for s_ in (-1, 1):
        yuzgec([(-1.25, 0.1), (0.05, -1.45), (-0.15, 0.10)], KY, g, yer=(-0.15, s_ * 0.75, -0.25), rot=(s_ * -30, 0, 0))
    k = bos('kuyruk', g, (3.05, 0, -0.92), (0, 38, 0))              # yatay kuyruk: balıktan farkı
    for s_ in (-1, 1):
        kure('kk', (0.42, s_ * 0.72, 0), (0.55, 0.98, 0.13), KY, k, rot=(0, 0, s_ * -32), sekil=lambda x, y, z, s_=s_: (x * (1 - 0.4 * y * s_), y, z), seg=30, hal=18)
    kure('hava', (-1.75, -0.12, 1.02), (0.16, 0.13, 0.06), m_('yund', '#2f628f', 0.6), g, seg=16, hal=10)
    goz(-2.35, -0.70, 0.10, 0.24, g)
    boru('gulus', [(-3.72, -0.14, -0.40), (-3.20, -0.34, -0.42), (-2.72, -0.60, -0.38), (-2.48, -0.72, -0.20)], (0.04, 0.05, 0.05, 0.03), SIYAH(), g, n=18, seg=8)
    kure('allik', (-2.02, -0.86, -0.12), (0.18, 0.06, 0.12), PEMBE(), g, seg=16, hal=10)
    nesne_cek('n_yunus', 100, asili=True, donuk=24, egim=12)


def balina():
    G, KR, KY = m_('bal', '#3e74b8', 0.35, kaplama=0.5, r2='#5f9ade', aralik=(-1.2, 1.4)), m_('balk', '#e9f2fa', 0.5, kaplama=0.3), m_('baly', '#33639f', 0.4, kaplama=0.4)
    kure('govde', (-0.6, 0, 0), (2.55, 1.75, 1.62), G, C.KOK, sekil=lambda x, y, z: (x, y * (1 - 0.18 * max(0, x)), z * (1 - 0.16 * max(0, x)) + 0.10 * max(0, x) ** 2), seg=90, hal=60)
    boru('kuyruk', [(0.9, 0, 0.12), (2.0, 0, 0.35), (2.9, 0, 1.05), (3.3, 0, 1.75)], (1.12, 0.72, 0.36, 0.22), G, C.KOK, n=44, seg=34)
    kure('karin', (-0.85, -0.02, -0.42), (2.34, 1.70, 1.30), KR, C.KOK, sekil=lambda x, y, z: (x * (1 - 0.04 * max(0, z)), y, min(z, 0.12)), seg=90, hal=60)
    for i in range(5):                                             # karnındaki oluklar
        z = -0.52 - 0.19 * i
        k_ = math.sqrt(max(0.02, 1 - ((z + 0.42) / 1.30) ** 2))
        boru('oluk', [(-0.85 - 2.34 * k_ * COS(math.radians(a)), -1.72 * k_ * S(math.radians(a)) - 0.02, z) for a in (18, 45, 72, 100, 122)], (0.02, 0.035, 0.035, 0.035, 0.015), m_('balo', '#b9cfe4', 0.7), C.KOK, n=26, seg=6)
    k = bos('kk', C.KOK, (3.3, 0, 1.78), (0, -34, 0))
    for s_ in (-1, 1):
        kure('kk', (0.30, s_ * 0.82, 0.05), (0.62, 1.10, 0.16), KY, k, rot=(0, 0, s_ * -30), sekil=lambda x, y, z, s_=s_: (x * (1 - 0.4 * y * s_), y, z), seg=30, hal=18)
        yuzgec([(-0.55, 0.1), (0.75, -1.05), (1.05, -0.85), (0.45, 0.12)], KY, yer=(-0.55, s_ * 1.72, -0.50), rot=(s_ * -34, 0, s_ * 8), kalin=0.22, pah=0.09)
    goz(-2.20, -1.30, 0.22, 0.27)
    boru('gulus', [(-3.06, -0.58, -0.30), (-2.62, -1.14, -0.36), (-2.05, -1.55, -0.34), (-1.66, -1.74, -0.14)], (0.04, 0.06, 0.06, 0.04), SIYAH(), C.KOK, n=20, seg=8)
    kure('allik', (-1.72, -1.60, 0.12), (0.22, 0.08, 0.15), PEMBE(), C.KOK, seg=16, hal=10)
    SU = m_('balsu', '#a9e2ff', 0.2, kaplama=0.8, isima=0.35)        # burun deliğinden çıkan soluk
    for s_ in (-1, 1):
        boru('fis', [(-1.2, 0, 1.5), (-1.2 + 0.12 * s_, 0, 2.35), (-1.2 + 0.72 * s_, 0, 2.72), (-1.2 + 1.05 * s_, 0, 2.25)], (0.13, 0.16, 0.15, 0.09), SU, C.KOK, n=26, seg=14)
    nesne_cek('n_balina', 100, asili=True, donuk=20, egim=8)


def fok():
    G, KR, KY = m_('fok', '#e6edf3', 0.5, kaplama=0.3, r2='#8ea3b8', aralik=(-0.6, 0.3)), m_('fokk', '#f7fbff', 0.55), m_('foky', '#7c92a8', 0.5, kaplama=0.2)
    g = bos('g', C.KOK, (0, 0, 0), (0, 12, 0))
    boru('govde', [(-1.75, 0, 0.42), (-0.7, 0, 0.10), (0.7, 0, 0.0), (2.0, 0, 0.0), (2.9, 0, 0.05)], (0.72, 1.10, 1.16, 0.66, 0.26), G, g, n=70, seg=40, yassi=0.95)
    k = bos('kafa', g, (-2.05, -0.10, 0.62), (0, 0, 0))
    kure('kafa', (0, 0, 0), (1.05, 1.0, 0.95), G, k, seg=60, hal=40)
    for s_ in (-1, 1):
        kure('yanak', (-0.62, s_ * 0.24 - 0.35, -0.24), (0.42, 0.36, 0.30), KR, k, seg=30, hal=20)
        for i in range(3):
            boru('biyik', [(-0.80, s_ * 0.35 - 0.38, -0.20 - 0.08 * i), (-1.0 - 0.1 * i, s_ * 0.85 - 0.45, -0.28 - 0.16 * i)], (0.025, 0.012), m_('biyik', '#ffffff', 0.5, isima=0.2), k, n=4, seg=6)
    kure('burun', (-0.98, -0.36, -0.02), (0.17, 0.19, 0.13), SIYAH(), k, seg=18, hal=12)
    goz(-0.66, -0.78, 0.26, 0.25, k)
    kure('goz2', (-1.0, 0.02, 0.28), (0.13, 0.16, 0.18), SIYAH(), k, seg=16, hal=10)
    kure('allik', (-0.30, -0.95, -0.10), (0.17, 0.06, 0.12), PEMBE(), k, seg=16, hal=10)
    for s_ in (-1, 1):
        yuzgec([(-0.35, 0.1), (0.55, -1.35), (1.15, -1.25), (0.75, 0.12)], KY, g, yer=(-0.55, s_ * 0.92, -0.45), rot=(s_ * -30, 0, s_ * 4), kalin=0.2, pah=0.08)
        yuzgec([(0, 0.18), (0.75, 0.62), (1.35, 0.35), (0.95, 0.0), (1.2, -0.35), (0, -0.18)], KY, g, yer=(2.75, s_ * 0.12, 0.05), rot=(64 * s_, 0, s_ * 16), kalin=0.16)
    rnd = random.Random(6)
    for i in range(9):
        x, a = rnd.uniform(-0.9, 1.6), math.radians(rnd.uniform(28, 74))
        r = 1.12 - 0.20 * max(0, x)
        kure('benek', (x, -r * 0.95 * COS(a), 0.05 + r * S(a)), (rnd.uniform(0.10, 0.20), 0.10, rnd.uniform(0.07, 0.13)), m_('fokb', '#6b8098', 0.6), g, seg=14, hal=8)
    nesne_cek('n_fok', 98, asili=True, donuk=26, egim=8)


def denizkaplumbagasi():
    kabuklu(m_('dkap', '#5fae9b', 0.6, r2='#8fd0b8', aralik=(-1, 2), sss=0.06), m_('dkabuk', '#a8683a', 0.6), m_('dkabuk2', '#8a5230', 0.7), m_('dplaka', '#e2a45c', 0.45, kaplama=0.4), True)
    C.KOK.location = (0, 0, 0)
    nesne_cek('n_denizkaplumbagasi', 100, asili=True, donuk=42, egim=26)


def penguen():
    SY, BY, TR, SR = m_('pen', '#2f3b57', 0.45, kaplama=0.4, r2='#46567c', aralik=(-1.2, 1.4)), m_('penb', '#ffffff', 0.6, isima=0.06), m_('pent', '#ff9a2e', 0.4, kaplama=0.4), m_('pens', '#ffd166', 0.6)
    g = bos('g', C.KOK, (0, 0, 0), (0, 0, 0))
    kure('govde', (0, 0.1, 2.0), (1.55, 1.35, 2.0), SY, g, sekil=lambda x, y, z: (x * (1 - 0.14 * z), y * (1 - 0.14 * z), z), seg=70, hal=46)
    kure('karin', (0, -0.38, 1.75), (1.20, 1.10, 1.62), BY, g, sekil=lambda x, y, z: (x * (1 - 0.12 * z), y, z), seg=60, hal=40)
    kure('kafa', (0, -0.05, 4.05), (1.12, 1.02, 1.00), SY, g, seg=60, hal=40)
    for s_ in (-1, 1):
        kure('yuz', (s_ * 0.44, -0.58, 4.04), (0.60, 0.60, 0.68), BY, g, seg=36, hal=24)
        kure('yanakl', (s_ * 0.98, -0.20, 3.75), (0.18, 0.34, 0.34), SR, g, seg=24, hal=16)
        boru('kanat', [(s_ * 1.25, 0, 3.0), (s_ * 1.95, -0.1, 2.2), (s_ * 2.35, -0.15, 1.35)], (0.34, 0.46, 0.14), SY, g, n=26, seg=20, yassi=0.42)
        kure('ayak', (s_ * 0.62, -0.75, 0.10), (0.55, 0.78, 0.18), TR, g, rot=(0, 0, s_ * 12), sekil=lambda x, y, z: (x * (1 - 0.35 * y), y, max(z, -0.4)), seg=30, hal=16)
        goz(s_ * 0.46, -1.14, 4.10, 0.21, g)
    damla('gaga', (0, -1.26, 3.76), (0.32, 0.24, 0.52), TR, g, rot=(100, 0, 0), siv=0.8, seg=26, hal=18)
    allik(0.72, -0.94, 3.62, g, 0.16)
    nesne_cek('n_penguen', 90, donuk=-14, egim=10)


def capa():
    M, M2 = m_('cap', '#7b8aa5', 0.4, kaplama=0.4, r2='#a3b0c6', aralik=(-2.5, 3), metal=0.15), m_('capi', '#d9b98a', 0.8)
    g = bos('g', C.KOK, (0, 0, 0), (0, 12, 0))
    boru('mil', [(0, 0, -2.2), (0, 0, 2.2)], (0.36, 0.30), M, g, n=6, seg=24)
    halka('halka', 0.62, 0.20, M, g, yer=(0, 0, 2.95))
    boru('kiris', [(-1.45, 0, 1.45), (1.45, 0, 1.45)], (0.27, 0.27), M, g, n=6, seg=20)
    for s_ in (-1, 1):
        kure('top', (s_ * 1.55, 0, 1.45), 0.36, M, g, seg=22, hal=16)
        boru('kol', [(0, 0, -2.35), (s_ * 1.15, 0, -2.10), (s_ * 1.95, 0, -1.10), (s_ * 2.15, 0, -0.45)], (0.40, 0.38, 0.32, 0.24), M, g, n=34, seg=22)
        yuzgec([(s_ * 1.45, -0.85), (s_ * 2.40, 0.35), (s_ * 2.72, -1.15)], M, g, kalin=0.42, pah=0.14)
    boru('ip', [(0.05, -0.25, 3.1), (0.75, -0.45, 2.3), (-0.55, -0.45, 1.1), (0.55, -0.45, 0.0), (-0.2, -0.45, -0.9), (1.1, -0.5, -1.5)], (0.13,) * 6, M2, g, n=90, seg=12, kabart=lambda t, a: 1 + 0.16 * COS(a + 90 * t))
    nesne_cek('n_capa', 92, egim=4)


def kabuk():
    """Boş tarak kabuğu: yelpaze biçimi, on oluk."""
    A = m_('kabt', '#f28c8c', 0.35, kaplama=0.6, r2='#ffe0cf', aralik=(-1.6, 2.2), sss=0.08)
    n, h = 120, 36
    v, f = [], []
    for i in range(h + 1):
        q = i / h
        for j in range(n + 1):
            a = math.radians(-66 + 132 * j / n)
            r = 4.3 * q * (1 - 0.10 * abs(a) ** 2.2 + 0.018 * COS(20 * a * 1.36) * q)
            kab = 0.16 * q * COS(20 * a * 1.36)
            v.append((r * S(a), -1.15 * S(math.pi * min(1, q * 0.62 + 0.10)) * COS(a * 1.15) - kab - 0.05 * S(q * 26), -1.9 + r * COS(a)))
    for i in range(h):
        for j in range(n):
            a = i * (n + 1) + j
            f.append((a, a + 1, a + n + 2, a + n + 1))
    o = nesne('kabuk', v, f, A, C.KOK)
    k = o.modifiers.new('kalin', 'SOLIDIFY')
    k.thickness = 0.16
    kutu('kulak', (0, -0.30, -1.72), (2.3, 0.42, 0.72), m_('kabt2', '#e67a7e', 0.4, kaplama=0.5), pah=0.20)
    nesne_cek('n_kabuk', 84, egim=4)


def ortu_deniz():
    """Kayaya tutunmuş yosun kümesi: arkasına bir hayvan saklanacak kadar sık ve yüksek."""
    rnd = random.Random(11)
    Y = [m_('yos%d' % i, a, 0.45, kaplama=0.3, r2=b, aralik=(0, 3.4), sss=0.10) for i, (a, b) in enumerate((('#2c7d57', '#58bd84'), ('#36905f', '#7fd39a'), ('#256b52', '#46a878')))]
    KA = m_('yoskaya', '#8b86a8', 0.85, r2='#aba6c4', aralik=(0, 0.8), gurultu=0.05)
    for x, y, r in ((-1.15, -0.10, 0.62), (0.05, -0.35, 0.72), (1.20, -0.05, 0.60)):
        kure('kaya', (x, y, 0.10), (r * 1.15, r * 0.8, r * 0.62), KA, C.KOK, seg=40, hal=26)
    for i in range(15):
        ark = i < 8                                                 # önce arka sıra (uzun), sonra ön sıra
        x = -1.35 + 2.7 * (i / 7 if ark else (i - 7.6) / 6.8)
        h, f = rnd.uniform(3.05, 3.55) if ark else rnd.uniform(2.1, 2.75), rnd.uniform(0, 6.2)
        P = [(x * (0.80 + 0.22 * q) + 0.20 * math.sin(f + q * 4.4), (0.30 + 0.20 * (i % 3) if ark else -0.40 - 0.20 * (i % 3)) + 0.05 * math.cos(f + q * 3), 0.05 + h * q) for q in (0, 0.2, 0.4, 0.6, 0.8, 1.0)]
        boru('yosun', P, (0.13, 0.30, 0.37, 0.36, 0.26, 0.05), Y[i % 3], C.KOK, n=46, seg=20, yassi=0.34)
    nesne_cek('o_deniz', 108, donuk=0)


def s_deniz():
    fon('#68b2ce', '#a6dbea', y=95, z0=-10, z1=46)
    rnd = random.Random(31)
    # ışık huzmeleri: yukarıdan süzülen soluk şeritler
    for i, (px, w, e) in enumerate(((180, 9, 16), (430, 13, 10), (760, 10, 2), (1010, 14, -8), (1290, 9, -15))):
        x, y, z = yp(px, 0, 88 - i * 0.3)
        m = m_('huzme', '#e6fbff', 1.0, isima=0.75, r2='#e6fbff')
        m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
        m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0.065
        t = math.tan(math.radians(e))
        nesne('hz', [(x - w * 0.5, y, z + 8), (x + w * 0.5, y, z + 8), (x + w * 1.3 - 70 * t, y, z - 62), (x - w * 1.3 - 70 * t, y, z - 62)], [(0, 1, 2, 3)], m, C.KOK, duz=True)
    for i in range(11):                                            # uzak kaya siluetleri
        x = -76 + 15.2 * i + rnd.uniform(-3, 3)
        kure('uz', (x, 72, yp(0, 330, 72)[2] - 8), (rnd.uniform(7, 13), 5, rnd.uniform(11, 17) * (1.35 if abs(x) > 45 else 0.7)), m_('duzak%d' % (i % 2), ('#62a7c0', '#70b4ca')[i % 2], 1.0, r2='#9ad3e0', aralik=(-10, 24)), C.KOK, sekil=lambda x, y, z, t=i: (x * (1 + 0.10 * S(5 * z + t)), y, z), seg=50, hal=34)
    KM = m_('kum', '#ead9ac', 0.92, r2='#f4e8c6', aralik=(-60, 60), gurultu=0.05, gurultu_olcek=0.16)
    KY = m_('dkaya', '#7fa9b4', 0.9, gurultu=0.10, gurultu_olcek=0.25)
    TS = m_('dtas', '#8fb4bd', 0.88, r2='#b9d2d6', aralik=(-1, 2))
    for k in range(3):
        y0 = 30 - 26 * k
        z, on = teras(k, 38, KM, KY, dalga=4.4, faz=k * 1.7 + 0.6, dudak=1.8, sarkma=2.2, y0=y0, tohum=k + 14)
        for i in range(16):                                        # kaya yüzünde yuvarlak çıkıntılar
            x = -76 + 10 * i + rnd.uniform(-3, 3)
            kure('cik', (x, on(x) + 1.2, z - rnd.uniform(7, 15)), (rnd.uniform(3, 6), 1.3, rnd.uniform(2.6, 5)), KY, C.KOK, seg=30, hal=18)
        for i in range(12):                                        # kum dalgacıkları
            x = rnd.uniform(-70, 70)
            yk = y0 + rnd.uniform(-9, 14)
            boru('dlg', [(x - 4, yk, z - 0.10), (x - 1.5, yk + 0.5, z + 0.05), (x + 1.5, yk - 0.4, z + 0.05), (x + 4, yk, z - 0.10)], (0.05, 0.34, 0.34, 0.05), KM, C.KOK, n=18, seg=8)
    YS = [m_('dy%d' % i, r, 0.7, r2=r2, aralik=(0, 14), sss=0.06) for i, (r, r2) in enumerate((('#4fa38c', '#8fd6b0'), ('#5fb39a', '#a6e0bd')))]
    for px, k, n, b in ((40, 0, 6, 15), (1400, 0, 6, 15), (30, 1, 5, 11), (1412, 1, 5, 11), (22, 2, 5, 9), (1420, 2, 5, 9)):   # kenarlarda soluk yosun
        y = 30 - 26 * k + 7
        x, _, z = yp(px, SIRA[k], 30 - 26 * k)
        for i in range(n):
            xx, bb, f_ = x + (i - n / 2) * 1.7, b * rnd.uniform(0.7, 1.1), rnd.uniform(0, 6)
            boru('ys', [(xx + 1.1 * S(f_ + u * 5) * u, y + (i % 3), z - 0.3 + bb * u) for u in (0, 0.2, 0.4, 0.6, 0.8, 1.0)], (0.75, 0.9, 0.95, 0.85, 0.6, 0.05), YS[i % 2], C.KOK, n=34, seg=12, yassi=0.3)
        tas((x + (3.5 if px < 700 else -3.5), y - 1, z + 0.8), (2.3, 1.9, 1.7), TS, int(px + k))
    HV = cam('hava', '#d9f6ff', 0.12, 0.85)
    for i in range(34):                                            # hava kabarcıkları
        x, y, z = yp(rnd.choice((rnd.uniform(20, 330), rnd.uniform(1110, 1420), rnd.uniform(330, 1110))), rnd.uniform(20, 330), 60)
        kure('kb', (x, y, z), rnd.uniform(0.5, 1.25), HV, C.KOK, seg=22, hal=14)
    sahne_cek('sahne_deniz', isik=dict(ana=0.66, dunya=0.90))


# ================================================================ 7. HAVA
BULUTB = lambda: m_('bulutb', '#d3e2f3', 0.9, r2='#ffffff', aralik=(-1.0, 0.9), sss=0.1, isima=0.06)
BULUTK = lambda: m_('bulutk', '#8fa2c0', 0.9, r2='#b9c8de', aralik=(-1.0, 0.9), sss=0.05)
SUMAVI = lambda: m_('sumavi', '#2f8fe8', 0.12, kaplama=0.9, r2='#8fd2ff', aralik=(-0.6, 0.6), isima=0.14)
BUL = [(-1.95, 0, -0.35, 0.95), (-0.95, 0.1, 0.35, 1.20), (0.45, 0, 0.62, 1.42), (1.65, 0.1, 0.10, 1.08), (2.45, 0, -0.45, 0.80), (0.2, -0.3, -0.50, 1.15), (-1.0, -0.25, -0.60, 0.90), (1.35, -0.25, -0.62, 0.90)]


def bulut():
    kaynastir('bulut', BUL, BULUTB(), aralik=0.10, yumusat=5)
    nesne_cek('n_bulut', 94, asili=True, egim=4)


def yagmur():
    b = bos('b', C.KOK, (0, 0, 1.5))
    kaynastir('bulut', [(x * 0.92, y, z * 0.92, r * 0.92) for x, y, z, r in BUL], BULUTK(), b, aralik=0.10, yumusat=5)
    for x, z, o in ((-1.75, -0.65, 1.0), (-0.65, -0.35, 0.9), (0.45, -0.70, 1.05), (1.55, -0.35, 0.95), (-1.15, -1.75, 0.9), (0.0, -1.95, 1.0), (1.10, -1.75, 0.9)):
        damla('damla', (x, -0.2, z), (0.27 * o, 0.27 * o, 0.52 * o), SUMAVI(), rot=(0, 10, 0), siv=0.92, seg=26, hal=20)
    nesne_cek('n_yagmur', 94, asili=True, egim=4)


def kar():
    """Altı kollu kar tanesi (kar taneleri altıgendir)."""
    M, M2 = m_('karta1', '#4fa6ea', 0.15, kaplama=0.9, r2='#a9dcfb', aralik=(-2.6, 2.6), isima=0.14), m_('karta2', '#eefaff', 0.2, kaplama=0.8, isima=0.22)
    for i in range(6):
        a = math.radians(60 * i + 90)
        c, s_ = COS(a), S(a)
        boru('kol', [(0, 0, 0), (2.7 * c, 0, 2.7 * s_)], (0.25, 0.21), M, C.KOK, n=8, seg=16)
        kure('uc', (2.75 * c, 0, 2.75 * s_), 0.29, M2, C.KOK, seg=18, hal=12)
        for u, b in ((1.25, 0.72), (1.98, 0.62)):
            for q in (-1, 1):
                e = a + q * math.radians(60)
                boru('dal', [(u * c, 0, u * s_), (u * c + b * COS(e), 0, u * s_ + b * S(e))], (0.17, 0.14), M, C.KOK, n=5, seg=14)
                kure('ucd', (u * c + b * COS(e), 0, u * s_ + b * S(e)), 0.18, M2, C.KOK, seg=14, hal=10)
    levha('orta', [(0.78 * COS(math.radians(60 * i)), 0.78 * S(math.radians(60 * i))) for i in range(6)], 0.62, M2, C.KOK, pah=0.14)
    nesne_cek('n_kar', 90, asili=True, donuk=14, egim=6)


def dere():
    """Çayırdan kıvrılarak akan dere: kesilmiş maket parçası."""
    CI, TP, SU, SU2 = m_('dcim', '#7cc05a', 0.85, r2='#a3d975', aralik=(-2, 2)), m_('dtop', '#a8754a', 0.9, r2='#c99a68', aralik=(-1.2, 0)), m_('dsu', '#3f9ff0', 0.10, kaplama=0.9, r2='#7fc8ff', eksen='y', aralik=(-2.4, 2.4), isima=0.14), m_('dkop', '#eefaff', 0.4, isima=0.3)
    kutu('toprak', (0, 0, -0.75), (5.8, 4.6, 1.3), TP, pah=0.35)
    kutu('cim', (0, 0, 0.02), (5.9, 4.7, 0.42), CI, pah=0.20)
    X = lambda y: 1.25 * S(y * 1.05 + 0.5)
    n = 50
    v, f = [], []
    for i in range(n + 1):
        y = 2.36 - 4.74 * i / n
        g = 0.55 + 0.42 * i / n
        v += [(X(y) - g, y, 0.27), (X(y) + g, y, 0.27)]
    for i in range(n):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    nesne('su', v, f, SU, C.KOK, duz=True)
    y = -2.38                                                      # ön yüzden dökülen su
    kutu('dus', (X(y), -2.40, -0.62), (1.94, 0.14, 1.76), SU, pah=0.06)
    for x in (-0.6, 0.0, 0.6):
        boru('kop', [(X(y) + x, -2.50, 0.15), (X(y) + x + 0.05, -2.50, -0.85)], (0.06, 0.04), SU2, C.KOK, n=5, seg=8)
    for i in range(5):                                             # akıntı çizgileri
        yy = 1.7 - 0.85 * i
        boru('ak', [(X(yy) - 0.2, yy, 0.30), (X(yy - 0.25) + 0.05, yy - 0.25, 0.31), (X(yy - 0.5) + 0.1, yy - 0.5, 0.30)], (0.03, 0.07, 0.03), SU2, C.KOK, n=10, seg=8)
    for x, y, r, t in ((-2.1, -1.35, 0.42, 1), (-1.55, 0.95, 0.32, 2), (2.25, 1.0, 0.48, 3), (1.85, -0.7, 0.34, 4)):
        tas((x, y, 0.36), (r, r * 0.85, r * 0.75), m_('dts', '#b9bfc9', 0.85, r2='#dfe3ea', aralik=(-0.4, 0.4)), t)
    for x, y in ((-2.35, 0.1), (2.45, -1.65), (-0.95, 1.95), (2.3, 1.95)):
        for q in (-1, 0, 1):
            boru('ot', [(x + 0.10 * q, y, 0.15), (x + 0.20 * q, y, 0.60), (x + 0.42 * q, y, 0.98)], (0.10, 0.085, 0.02), m_('dot', '#4f9f45', 0.7), C.KOK, n=10, seg=8)
    nesne_cek('n_dere', 96, donuk=22, egim=34)


def buhar():
    """Su birikintisi ve yükselen buhar okları."""
    SU, OK = SUMAVI(), m_('buhok', '#d3ecff', 0.4, kaplama=0.3, r2='#74bdf2', aralik=(3.6, 0.6), isima=0.16)
    kaynastir('birik', [(-1.3, 0, 0, 1.25, 0.95, 0.22), (0.1, -0.15, 0, 1.65, 1.15, 0.26), (1.5, 0.1, 0, 1.15, 0.85, 0.20)], m_('birik', '#3f9ff0', 0.10, kaplama=0.9, isima=0.14), aralik=0.06, yumusat=4)
    kure('par', (-0.5, -0.55, 0.24), (0.55, 0.16, 0.05), PARLAK(), C.KOK, rot=(0, 0, 8), seg=20, hal=10)
    for x, b, r in ((-1.45, 2.5, 0.19), (0.05, 3.3, 0.23), (1.5, 2.5, 0.19)):
        N = [(x + 0.30 * S(u * PI2 * 1.05), -0.05, 0.55 + b * u) for u in (0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.0)]
        boru('buh', N, (r * 0.7,) + (r,) * 7, OK, C.KOK, n=50, seg=16)
        ux, _, uz = N[-1]
        k = bos('ok', C.KOK, (ux, -0.05, uz), (0, 14, 0))
        levha('uc', [(-0.58, -0.05), (0, 0.85), (0.58, -0.05)], 0.36, OK, k, pah=0.13)
    nesne_cek('n_buhar', 92, egim=20)


def termometre():
    AH, BY, KR, CZ = AHSAP(), m_('terb', '#ffffff', 0.35, kaplama=0.5, isima=0.05), m_('terk', '#f0402f', 0.25, kaplama=0.8, isima=0.12), m_('terc', '#46506a', 0.7)
    levha('tahta', yuvarlak(-1.25, 1.25, -3.3, 3.3, 0.55), 0.5, AH, y=0.35, pah=0.14)
    levha('kart', yuvarlak(-0.98, 0.98, -3.0, 3.0, 0.42), 0.3, BY, y=0.02, pah=0.08)
    boru('cam', [(0, -0.25, -1.9), (0, -0.25, 2.45)], (0.26, 0.26), cam('terc_', '#cfe8f5', 0.45, 0.9), C.KOK, n=6, seg=24)
    boru('civa', [(0, -0.42, -1.9), (0, -0.42, 0.95)], (0.17, 0.17), KR, C.KOK, n=6, seg=20)
    kure('hazne', (0, -0.32, -2.12), 0.50, KR, C.KOK, seg=32, hal=22)
    kure('par', (-0.16, -0.78, -1.95), (0.11, 0.05, 0.13), PARLAK(), C.KOK, seg=12, hal=8)
    for i in range(12):
        z = -1.35 + 0.33 * i
        b = 0.46 if i % 3 == 0 else 0.27
        for s_ in (-1, 1):
            kutu('cz', (s_ * (0.40 + b / 2), -0.16, z), (b, 0.06, 0.085), CZ, pah=0.02)
    halka('ask', 0.24, 0.08, PIRINC(), yer=(0, 0.35, 3.52))
    nesne_cek('n_termometre', 96, donuk=16, egim=8)


def ruzgarolcer():
    """Kepçeli rüzgârölçer (anemometre)."""
    BY, KR, IC = m_('anb', '#ffffff', 0.35, kaplama=0.5, r2='#d7dfec', aralik=(5, 0)), m_('ank', '#f2553d', 0.3, kaplama=0.7), m_('ani', '#ffd9cf', 0.5)
    torna('taban', [(0, 0), (1.45, 0), (1.40, 0.30), (0.62, 0.52), (0.40, 0.95), (0, 0.95)], KOYUM(), sik=2, n=50)
    boru('direk', [(0, 0, 0.7), (0, 0, 3.9)], (0.24, 0.19), BY, C.KOK, n=6, seg=22)
    torna('gobek', [(0, 0), (0.42, 0), (0.46, 0.35), (0.30, 0.62), (0, 0.70)], PIRINC(), yer=(0, 0, 3.85), sik=2, n=36)
    for i in range(3):
        a = math.radians(-52 + 120 * i)
        c, s_ = COS(a), S(a)
        boru('kol', [(0, 0, 4.18), (2.05 * c, 2.05 * s_, 4.18)], (0.12, 0.11), METAL(), C.KOK, n=5, seg=14)
        k = bos('kepce', C.KOK, (2.55 * c, 2.55 * s_, 4.18), (0, 0, math.degrees(a)))
        torna('kase', [(max(0, S(math.radians(t)) * 0.80), -COS(math.radians(t)) * 0.80) for t in range(0, 91, 9)] + [(0.70, 0.0)] + [(max(0, S(math.radians(t)) * 0.70), -COS(math.radians(t)) * 0.70) for t in range(90, -1, -9)], KR, k, rot=(90, 0, 0), n=44)
    nesne_cek('n_ruzgarolcer', 94, donuk=8, egim=22)


def yagmurolcer():
    """Yağmurölçer: ağzı geniş, üstü çizgili saydam kap."""
    C1, KN = cam('yolc', '#a9dcf5', 0.30, 0.92), m_('yolk', '#e6f6ff', 0.15, kaplama=0.8, isima=0.2)
    torna('kap', [(0, 0.25), (1.02, 0.25), (1.05, 3.6), (1.62, 4.4), (1.62, 4.85), (1.50, 4.85), (1.50, 4.45), (0.95, 3.68), (0.92, 0.4), (0, 0.4)], C1, n=60)
    halka('agiz', 1.56, 0.10, KN, yer=(0, 0, 4.85), rot=(90, 0, 0))
    halka('bel', 1.06, 0.06, KN, yer=(0, 0, 3.62), rot=(90, 0, 0))
    torna('su', [(0, 0.42), (0.90, 0.42), (0.90, 2.05), (0, 2.05)], m_('yolsu', '#3f9ff0', 0.15, kaplama=0.8, r2='#7cc6ff', aralik=(0.4, 2.0), isima=0.22), n=50)
    CZ = m_('terc', '#46506a', 0.7)
    for i in range(9):
        z = 0.75 + 0.32 * i
        b = 34 if i % 2 == 0 else 20
        boru('cz', [(1.09 * COS(math.radians(a)), 1.09 * S(math.radians(a)), z) for a in (-62, -62 + b / 2, -62 + b)], (0.045,) * 3, CZ, C.KOK, n=8, seg=8)
    torna('taban', [(0, 0), (1.35, 0), (1.42, 0.12), (1.35, 0.34), (0, 0.34)], m_('yolt', '#ffb13d', 0.4, kaplama=0.5), n=50)
    boru('par', [(-0.72, -0.82, 0.9), (-0.72, -0.82, 3.2)], (0.06, 0.05), PARLAK(), C.KOK, n=8, seg=8)
    for x, z, o in ((-0.35, 5.75, 0.8), (0.42, 6.15, 1.0)):
        damla('dml', (x, 0, z), (0.24 * o, 0.24 * o, 0.42 * o), SUMAVI(), siv=0.92, seg=22, hal=16)
    nesne_cek('n_yagmurolcer', 98, egim=12)


def barometre():
    AH, KD, CZ = AHSAP(), m_('bark', '#fffaf0', 0.4, kaplama=0.4, isima=0.05), m_('terc', '#46506a', 0.7)
    g = bos('g', C.KOK, (0, 0, 0), (90, 0, 0))
    torna('kasa', [(0, 0), (2.55, 0), (2.62, 0.2), (2.45, 0.62), (2.15, 0.72), (0, 0.72)], AH, g, n=80)
    torna('cer', [(2.02, 0.60), (2.10, 0.86), (2.00, 0.94), (1.86, 0.88), (1.84, 0.60)], PIRINC(), g, n=80)
    torna('kadran', [(0, 0.60), (1.86, 0.60), (1.86, 0.76), (0, 0.76)], KD, g, n=70)
    for i in range(25):
        a = math.radians(225 - 270 * i / 24)
        b = 0.30 if i % 4 == 0 else 0.16
        kutu('cz', ((1.70 - b / 2) * COS(a), -0.79, (1.70 - b / 2) * S(a)), (b, 0.05, 0.07), CZ, pah=0.01, rot=(0, -math.degrees(a), 0))
    kaynastir('mb', [(-0.95, -0.80, 0.42, 0.20, 0.05, 0.15), (-0.75, -0.80, 0.50, 0.22, 0.05, 0.19), (-0.55, -0.80, 0.42, 0.18, 0.05, 0.14)], m_('barb', '#7fa6cc', 0.6), aralik=0.03, yumusat=2)
    kure('mg', (0.75, -0.80, 0.46), (0.21, 0.05, 0.21), m_('barg', '#ffb52e', 0.5, isima=0.1), C.KOK, seg=24, hal=12)
    k = bos('ibre', C.KOK, (0, -0.90, 0), (0, 24, 0))
    levha('ibre', [(-0.10, -0.62), (0.10, -0.62), (0.07, 0.9), (0.0, 1.32), (-0.07, 0.9)], 0.09, m_('bari', '#e2412f', 0.35, kaplama=0.6), k, pah=0.03)
    kure('mil', (0, -0.96, 0), (0.20, 0.12, 0.20), PIRINC(), C.KOK, seg=22, hal=14)
    halka('ask', 0.34, 0.10, PIRINC(), yer=(0, -0.3, 2.85))
    boru('par', [(-1.35, -0.98, 0.75), (-0.95, -0.98, 1.22), (-0.42, -0.98, 1.50)], (0.03, 0.07, 0.03), PARLAK(), C.KOK, n=14, seg=8)
    nesne_cek('n_barometre', 90, donuk=12, egim=4)


def ucurtma():
    R = [m_('uc%d' % i, r, 0.6, kaplama=0.2) for i, r in enumerate(('#f2553d', '#ffc93d', '#3f9be8', '#58b86a'))]
    g = bos('g', C.KOK, (0, 0, 0), (0, 22, 0))
    P = [(0, 2.4), (1.75, 0.55), (0, -2.5), (-1.75, 0.55)]
    for i in range(4):
        a, b = P[i], P[(i + 1) % 4]
        levha('p', [(0, 0.55), a, b], 0.16, R[i], g, y=0.0, pah=0.04)
    for a, b in ((P[0], P[2]), (P[3], P[1])):
        boru('cita', [(a[0], -0.14, a[1]), (b[0], -0.14, b[1])], (0.08, 0.08), AHSAP(), g, n=4, seg=10)
    N = [(0, 0, -2.5), (0.35, 0, -3.2), (-0.35, 0, -3.9), (0.35, 0, -4.6), (0.0, 0, -5.2)]
    boru('kuyruk', N, (0.06,) * 5, m_('ucip', '#8a6a4a', 0.8), g, n=40, seg=8)
    for i, (x, _, z) in enumerate(N[1:]):
        for s_ in (-1, 1):
            levha('fy', [(0, 0), (s_ * 0.52, 0.28), (s_ * 0.52, -0.28)], 0.14, R[i % 4], g, y=-0.1, yer=(x, z), pah=0.04)
        kure('dg', (x, -0.12, z), 0.13, R[(i + 1) % 4], g, seg=12, hal=8)
    nesne_cek('n_ucurtma', 100, asili=True, donuk=10, egim=4)


def semsiye():
    R = [m_('sm%d' % i, r, 0.5, kaplama=0.35) for i, r in enumerate(('#e6527a', '#fff3dc'))]
    g = bos('g', C.KOK, (0, 0, 0), (0, 14, 0))
    n, h = 8, 14
    for d in range(n):                                             # sekiz dilimli kubbe
        v, f = [], []
        for i in range(h + 1):
            t = i / h * math.radians(84)
            for j in range(9):
                u = j / 8
                a = PI2 * (d + u) / n + 0.2
                r = 3.0 * S(t) * (1 - 0.055 * S(math.pi * u) * S(t) ** 2)
                v.append((r * COS(a), r * S(a), 2.0 + 2.15 * COS(t) - 0.0 + 0.32 * S(math.pi * u) * (i / h) ** 3))
        for i in range(h):
            for j in range(8):
                a = i * 9 + j
                f.append((a, a + 1, a + 10, a + 9))
        o = nesne('dilim', v, f, R[d % 2], g)
        k = o.modifiers.new('kalin', 'SOLIDIFY')
        k.thickness = 0.09
    boru('sap', [(0, 0, 4.0), (0, 0, -1.3), (0.05, 0, -1.9), (0.55, 0, -2.25), (1.0, 0, -1.85), (1.02, 0, -1.55)], (0.12, 0.12, 0.17, 0.18, 0.17, 0.15), AHSAP(), g, n=70, seg=16)
    damla('uc', (0, 0, 4.45), (0.14, 0.14, 0.45), PIRINC(), g, seg=16, hal=12)
    nesne_cek('n_semsiye', 94, egim=-2)


def ortu_hava():
    """Çizgili rüzgârlık bezi: iki direk arasında gergin; dokununca toplanır."""
    R = m_('rz1', '#ffffff', 0.8, r2='#eef3fa', aralik=(0, 8), sss=0.08), m_('rz2', '#4f8fd6', 0.8, r2='#6fabea', aralik=(0, 8), sss=0.05)
    n = 84
    for sr in range(7):                                            # dikey şeritler
        v, f = [], []
        x0, x1 = -3.8 + 7.6 * sr / 7, -3.8 + 7.6 * (sr + 1) / 7
        for i in range(13):
            x = x0 + (x1 - x0) * i / 12
            for j in range(9):
                z = 0.9 + 6.9 * j / 8
                sark = 0.28 * (1 - (x / 3.8) ** 2)
                v.append((x, -0.42 * (1 - (x / 3.8) ** 2) - 0.10 * S(z * 1.3 + x), z - sark * (1 if j == 8 else 0) + sark * (1 if j == 0 else 0)))
        for i in range(12):
            for j in range(8):
                a = i * 9 + j
                f.append((a, a + 9, a + 10, a + 1))
        o = nesne('bez', v, f, R[sr % 2], C.KOK)
        k = o.modifiers.new('kalin', 'SOLIDIFY')
        k.thickness = 0.12
    for x in (-3.95, 0, 3.95):
        boru('dir', [(x, 0.12 if x == 0 else 0, 0.05), (x, 0.12 if x == 0 else 0, 8.45)], (0.24, 0.24), AHSAP(), C.KOK, n=5, seg=16)
        kure('tp', (x, 0.12 if x == 0 else 0, 8.6), 0.32, PIRINC(), C.KOK, seg=18, hal=12)
    nesne_cek('o_hava', 104, egim=8, donuk=6)


def s_hava():
    fon('#8cc2ea', '#4a92d2', y=95, z0=2, z1=46)
    rnd = random.Random(17)
    for i in range(9):                                             # uzak mavi dağlar
        x = -80 + 20 * i + rnd.uniform(-4, 4)
        b = rnd.uniform(13, 24)
        kure('dag', (x, 82, yp(0, 330, 82)[2] - 4), (rnd.uniform(15, 21), 5, b * 0.8), m_('hdag%d' % (i % 2), ('#6f9fd0', '#7fabd8')[i % 2], 1.0, r2='#c5dcf2', aralik=(2, 18)), C.KOK, sekil=lambda x, y, z: (x * (1 - 0.42 * max(0, z)), y, z), seg=50, hal=34)
    for i in range(8):                                             # yakın yeşil tepeler
        x = -76 + 22 * i + rnd.uniform(-4, 4)
        kure('tp', (x, 62, yp(0, 330, 62)[2] - 10), (rnd.uniform(16, 22), 6, rnd.uniform(12, 16)), m_('htep%d' % (i % 2), ('#8cc48f', '#7ab884')[i % 2], 0.95, r2='#b9e0ae', aralik=(-4, 15)), C.KOK, seg=50, hal=30)
    TH, TH2, YZ = m_('hth', '#cdb68e', 0.75, gurultu=0.05, gurultu_olcek=0.3), m_('hth2', '#c5ad84', 0.75, gurultu=0.05, gurultu_olcek=0.3), m_('hyz', '#7fa9d6', 0.6, kaplama=0.15)
    BY = m_('hby', '#e4edf6', 0.55, kaplama=0.2)
    for k in range(3):                                             # gözlem terası: tahta döşeme, mavi yüz, beyaz kenarlık
        y0 = 30 - 26 * k
        z = yp(0, SIRA[k], y0)[2]
        for i in range(-13, 14):
            kutu('tahta', (i * 6.1 + 3 * (k % 2), y0 - 1, z - 0.6), (5.95, 33, 1.2), TH if (i + k) % 2 else TH2, pah=0.18)
        kutu('kenar', (0, y0 - 17.6, z - 0.9), (170, 1.2, 2.2), BY, pah=0.35)
        kutu('yuz', (0, y0 - 16.6, z - 15), (170, 1.0, 26), YZ, pah=0.05)
        for i in range(-8, 9):
            x = i * 10.4 + 5.2 * (k % 2)
            kutu('pano', (x, y0 - 17.2, z - 9.6), (8.6, 0.5, 11), m_('hyz2', '#93bae2', 0.6, kaplama=0.15), pah=0.5)
    y, z = 46, yp(0, SIRA[0], 30)[2]
    for zz in (4.4, 8.6):                                          # arkada beyaz korkuluk
        kutu('kork', (0, y, z + zz), (170, 1.0, 1.0), BY, pah=0.3)
    for i in range(-14, 15):
        kutu('dik', (i * 5.6, y, z + 4.4), (1.1, 1.1, 9.4), BY, pah=0.3)
        kure('tpz', (i * 5.6, y, z + 9.6), 0.85, BY, C.KOK, seg=16, hal=12)
    for px, k in ((38, 1), (1404, 1), (30, 2), (1412, 2)):         # kenarda saksıda çalılar
        x, _, zk = yp(px, SIRA[k], 30 - 26 * k)
        yk = 30 - 26 * k + 5
        torna('sak', [(0, 0), (2.4, 0), (3.1, 4.2), (3.4, 4.3), (3.4, 5.1), (2.8, 5.1), (0, 5.0)], m_('hsak', '#e58f5c', 0.7, r2='#f2ad7d', aralik=(0, 5)), yer=(x, yk, zk), n=44)
        kaynastir('cal', [(x, yk, zk + 7.4, 3.3), (x - 1.8, yk, zk + 6.4, 2.4), (x + 1.8, yk - 0.5, zk + 6.5, 2.5)], m_('hcal', '#5fae62', 0.85, r2='#9ad488', aralik=(zk + 4, zk + 11)), aralik=0.30, yumusat=4)
    sahne_cek('sahne_hava', isik=dict(ana=0.66, dunya=0.88))


# ================================================================ 8. ELEKTRİK
BAKIR = lambda: m_('bakir', '#c8692e', 0.22, kaplama=0.7, metal=0.35, r2='#f2a26a', aralik=(-1.6, 1.6), isima=0.08)


def lamba():
    G, G2 = m_('lam', '#3f8fd8', 0.3, kaplama=0.7, r2='#6fb6f2', aralik=(-1, 1)), m_('lam2', '#2f73b8', 0.35, kaplama=0.6)
    torna('taban', [(0, 0), (1.62, 0), (1.70, 0.16), (1.55, 0.42), (0.6, 0.62), (0, 0.65)], G2, sik=2, n=60)
    boru('kol1', [(0, 0, 0.55), (0.85, 0.1, 2.35)], (0.17, 0.17), METAL(), C.KOK, n=6, seg=16)
    kure('eklem', (0.88, 0.1, 2.42), 0.32, G2, C.KOK, seg=24, hal=16)
    boru('kol2', [(0.88, 0.1, 2.42), (-0.55, 0, 4.25)], (0.17, 0.17), METAL(), C.KOK, n=6, seg=16)
    k = bos('bas', C.KOK, (-0.72, -0.05, 4.35), (-14, 38, 0))
    torna('siper', [(0.30, 0.55), (0.52, 0.50), (0.72, 0.15), (1.45, -1.15), (1.36, -1.15), (0.62, 0.10), (0.0, 0.20)], G, k, n=60)
    torna('dip', [(0, 0.45), (0.36, 0.45), (0.34, 0.95), (0.20, 1.05), (0, 1.05)], G2, k, n=36)
    kure('ampul', (0, 0, -0.72), (0.66, 0.66, 0.70), m_('ampul', '#ffe98a', 0.3, isima=0.95), k, seg=36, hal=24)
    halka('ag', 1.42, 0.07, m_('lamk', '#d9efff', 0.4), k, yer=(0, 0, -1.15), rot=(90, 0, 0), n=60)
    boru('kablo', [(1.45, 0.6, 0.15), (2.1, 0.5, 0.12), (2.5, 0.1, 0.12), (3.0, 0.1, 0.12)], (0.09,) * 4, KOYUM(), C.KOK, n=20, seg=10)
    kutu('fis', (3.25, 0.1, 0.24), (0.62, 0.45, 0.42), KOYUM(), pah=0.12)
    nesne_cek('n_lamba', 94, donuk=-10)


def televizyon():
    KS, EK, KY = m_('tvk', '#46506e', 0.35, kaplama=0.5, r2='#5b6789', aralik=(-2, 2)), m_('tve', '#4db4e8', 0.12, kaplama=0.8, r2='#a4e2ff', aralik=(-1.4, 1.4), isima=0.30), KOYUM()
    kutu('kasa', (0, 0, 2.55), (6.0, 0.7, 3.9), KS, pah=0.28, parca=6)
    b = bos('e', C.KOK, (0, -0.36, 2.62))
    kutu('ekran', (0, 0, 0), (5.35, 0.12, 3.15), EK, b, pah=0.05)
    TP = [(-2.60, -1.50), (2.60, -1.50)] + [(2.60 - 5.2 * q / 40, -0.62 + 0.34 * math.sin(q / 40 * 5.2 + 0.4) + 0.12 * math.sin(q / 40 * 11)) for q in range(41)]
    levha('tepe', TP, 0.10, m_('tvt', '#63c07a', 0.5, isima=0.2), b, y=-0.08, pah=0.02)
    levha('tepe2', [(-2.60, -1.50), (2.60, -1.50)] + [(2.60 - 5.2 * q / 40, -1.02 + 0.20 * math.sin(q / 40 * 6.4 + 2.2)) for q in range(41)], 0.12, m_('tvt2', '#4aa765', 0.5, isima=0.15), b, y=-0.12, pah=0.02)
    kure('gun', (1.75, -0.08, 0.85), (0.42, 0.05, 0.42), m_('tvg', '#ffd84a', 0.4, isima=0.6), b, seg=30, hal=14)
    kaynastir('bul', [(-1.5, -0.08, 0.72, 0.42, 0.05, 0.27), (-1.05, -0.08, 0.86, 0.48, 0.05, 0.36), (-0.6, -0.08, 0.72, 0.38, 0.05, 0.25)], m_('tvb', '#ffffff', 0.5, isima=0.4), b, aralik=0.05, yumusat=3)
    kure('isik', (2.55, -0.40, 0.80), (0.09, 0.05, 0.09), m_('tvi', '#7dff9a', 0.3, isima=0.9), C.KOK, seg=12, hal=8)
    kutu('boyun', (0, 0.1, 0.50), (1.1, 0.5, 0.6), KY, pah=0.08)
    kutu('ayak', (0, -0.05, 0.14), (3.0, 1.7, 0.26), KY, pah=0.12)
    nesne_cek('n_televizyon', 98, donuk=18, egim=10)


def bilgisayar():
    KS, KS2, EK, TS = m_('bilk', '#c7d0de', 0.3, kaplama=0.6, r2='#e6ebf3', aralik=(-2, 2)), m_('bilk2', '#8d9ab2', 0.4), m_('bile', '#3b5fb8', 0.15, kaplama=0.8, r2='#6d9cf0', aralik=(-1.4, 1.4), isima=0.30), m_('bilt', '#4a5470', 0.5)
    kutu('alt', (0, 0, 0.22), (5.6, 3.7, 0.34), KS, pah=0.15)
    for j in range(4):                                             # tuşlar
        for i in range(11 if j < 3 else 5):
            if j < 3:
                kutu('tus', (-2.25 + 0.45 * i, 1.05 - 0.48 * j, 0.42), (0.36, 0.38, 0.12), TS, pah=0.05)
    kutu('dok', (0, -0.95, 0.41), (1.7, 0.95, 0.06), KS2, pah=0.03)
    k = bos('kapak', C.KOK, (0, 1.75, 0.35), (-14, 0, 0))
    kutu('kap', (0, 0, 1.85), (5.6, 0.26, 3.7), KS, k, pah=0.12)
    b = bos('e', k, (0, -0.14, 1.88))
    kutu('ekran', (0, 0, 0), (5.1, 0.06, 3.15), EK, b, pah=0.02)
    kutu('pen', (-0.75, -0.06, 0.15), (2.5, 0.06, 1.9), m_('bilp', '#ffffff', 0.5, isima=0.4), b, pah=0.02)
    kutu('ust', (-0.75, -0.10, 0.96), (2.5, 0.06, 0.30), m_('bilu', '#ffb13d', 0.5, isima=0.2), b, pah=0.02)
    for i in range(3):
        kutu('sat', (-0.95 + (0.15 if i == 2 else 0) - 0.05 * i, -0.10, 0.50 - 0.38 * i), (1.75 - 0.35 * i, 0.05, 0.15), m_('bils', '#9fb2d8', 0.6, isima=0.2), b, pah=0.02)
    for i, h in enumerate((0.55, 0.95, 1.35)):
        kutu('cub', (1.10 + 0.45 * i, -0.08, -0.80 + h / 2), (0.32, 0.06, h), m_('bilc%d' % i, ('#ff8b7a', '#ffd84a', '#7ee0a0')[i], 0.5, isima=0.35), b, pah=0.02)
    nesne_cek('n_bilgisayar', 96, donuk=22, egim=18)


def vantilator():
    G, KN, TL = m_('van', '#4fb8a8', 0.3, kaplama=0.7, r2='#86dccc', aralik=(-1, 1)), m_('vank', '#fff3dc', 0.35, kaplama=0.6), METAL()
    torna('taban', [(0, 0), (1.55, 0), (1.62, 0.15), (1.35, 0.42), (0.35, 0.62), (0, 0.65)], G, sik=2, n=56)
    boru('direk', [(0, 0.1, 0.5), (0, 0.1, 2.35)], (0.24, 0.21), G, C.KOK, n=6, seg=20)
    kure('motor', (0, 0.35, 3.95), (0.75, 0.85, 0.75), G, C.KOK, seg=34, hal=24)
    halka('dis', 2.05, 0.15, G, yer=(0, -0.35, 3.95), n=100)
    halka('arka', 2.0, 0.08, TL, yer=(0, 0.35, 3.95), n=90)
    for i in range(4):
        k = bos('kan', C.KOK, (0, -0.25, 3.95), (0, 45 + 90 * i, 0))
        kure('kanat', (0, 0, 1.02), (0.68, 0.10, 0.90), KN, k, rot=(0, 0, 26), sekil=lambda x, y, z: (x * (1 + 0.28 * z) + 0.22 * z * z, y, z), seg=32, hal=20)
    kure('gobek', (0, -0.42, 3.95), (0.42, 0.26, 0.42), G, C.KOK, seg=28, hal=18)
    for i in range(16):                                            # koruyucu tel kafes
        a = PI2 * i / 16
        boru('tel', [(0.45 * COS(a), -0.95, 3.95 + 0.45 * S(a)), (1.35 * COS(a), -0.92, 3.95 + 1.35 * S(a)), (2.02 * COS(a), -0.40, 3.95 + 2.02 * S(a))], (0.035,) * 3, TL, C.KOK, n=12, seg=8)
    for r, y in ((0.45, -0.96), (1.25, -0.93)):
        halka('tkh', r, 0.045, TL, yer=(0, y, 3.95), n=60, seg=8)
    kure('dugme', (0, -1.02, 0.52), (0.22, 0.12, 0.14), m_('vand', '#ffb13d', 0.4), C.KOK, rot=(-24, 0, 0), seg=18, hal=12)
    nesne_cek('n_vantilator', 96, donuk=16, egim=8)


def buzdolabi():
    G, G2, TL = m_('bdl', '#e9665b', 0.28, kaplama=0.8, r2='#fb938a', aralik=(-3, 3)), m_('bdl2', '#c94f45', 0.4, kaplama=0.4), METAL()
    kutu('govde', (0, 0.1, 3.25), (3.5, 2.7, 6.1), G, pah=0.55, parca=8)
    kutu('derz', (0, -1.20, 4.55), (3.42, 0.32, 0.10), G2, pah=0.02)
    kutu('ustk', (0, -1.24, 5.42), (3.25, 0.30, 1.55), G, pah=0.14, parca=5)
    kutu('altk', (0, -1.24, 2.45), (3.25, 0.30, 4.00), G, pah=0.14, parca=5)
    for z, b in ((5.15, 0.75), (3.55, 1.25)):
        boru('kulp', [(-1.28, -1.38, z - b / 2), (-1.28, -1.68, z - b / 2 + 0.12), (-1.28, -1.68, z + b / 2 - 0.12), (-1.28, -1.38, z + b / 2)], (0.11,) * 4, TL, C.KOK, n=24, seg=14)
    for x in (-1.25, 1.25):
        for y in (-0.8, 0.9):
            torna('ayak', [(0, 0), (0.22, 0), (0.26, 0.3), (0, 0.3)], KOYUM(), yer=(x, y, 0), n=20)
    kutu('rozet', (0.85, -1.42, 5.75), (0.9, 0.06, 0.20), TL, pah=0.03)   # yazısız marka plakası
    for x, z, r in ((0.55, 3.45, '#ffd84a'), (0.95, 2.85, '#6fc3f5')):
        kure('mik', (x, -1.42, z), (0.24, 0.09, 0.24), m_('mik' + r, r, 0.4, kaplama=0.5), C.KOK, seg=22, hal=12)
    kutu('not', (0.15, -1.42, 3.05), (0.85, 0.04, 0.95), m_('bdn', '#fff8e6', 0.8), pah=0.01, rot=(0, 5, 0))
    nesne_cek('n_buzdolabi', 100, donuk=20, egim=10)


def bakirtel():
    M, M2 = m_('mak', '#d9b98a', 0.6, r2='#efd8b2', aralik=(-1.8, 1.8)), BAKIR()
    k = bos('mak', C.KOK, (0, 0, 1.75), (90, 0, 0))                # makara yatık durur, yüzü bize bakar
    for z in (-0.95, 0.95):
        torna('yan', [(0, -0.16), (1.70, -0.16), (1.75, 0), (1.70, 0.16), (0, 0.16)], M, k, yer=(0, 0, z), n=60)
    for r, n in ((1.42, 6),):
        for i in range(n):
            halka('sarim', r, 0.145, M2, k, yer=(0, 0, -0.68 + 0.272 * i), rot=(90, 0, 0), n=70, seg=12)
    torna('delik', [(0, 0), (0.42, 0), (0.42, 0.05), (0, 0.05)], m_('makd', '#8a6338', 0.8), k, yer=(0, 0, 1.10), n=34)
    boru('uc', [(1.35, 0.3, 1.2), (1.75, 0.1, 0.35), (2.35, -0.2, 0.16), (3.0, -0.5, 0.35), (3.25, -0.5, 1.05), (2.85, -0.5, 1.45), (2.45, -0.5, 1.10)], (0.145,) * 7, M2, C.KOK, n=60, seg=14)
    nesne_cek('n_bakirtel', 90, donuk=-34, egim=12)


def anahtar():
    P = m_('anh', '#c9ae4a', 0.2, kaplama=0.8, metal=0.35, r2='#f7dd8a', aralik=(-3, 3), isima=0.08)
    g = bos('g', C.KOK, (0, 0, 0), (0, -48, 0))
    halka('bas', 1.05, 0.32, P, g, yer=(0, 0, 2.15), n=70)
    for a in (90, 210, 330):
        kure('yonca', (1.12 * COS(math.radians(a)), 0, 2.15 + 1.12 * S(math.radians(a))), (0.46, 0.34, 0.46), P, g, seg=26, hal=18)
    torna('bogaz', [(0, -0.35), (0.42, -0.35), (0.48, -0.12), (0.36, 0.05), (0.48, 0.22), (0.40, 0.42), (0, 0.42)], P, g, yer=(0, 0, 0.75), sik=2, n=36)
    boru('mil', [(0, 0, 0.7), (0, 0, -3.1)], (0.25, 0.24), P, g, n=6, seg=22)
    for z, b in ((-2.80, 1.05), (-2.20, 0.72), (-1.62, 0.95)):
        kutu('dis', (0.15 + b / 2, 0, z), (b, 0.28, 0.40), P, g, pah=0.07)
    kure('uc', (0, 0, -3.12), 0.26, P, g, seg=20, hal=14)
    boru('par', [(-0.98, -0.32, 1.75), (-1.10, -0.32, 2.25), (-0.92, -0.32, 2.70)], (0.04, 0.09, 0.04), PARLAK(), g, n=12, seg=8)
    nesne_cek('n_anahtar', 88, donuk=14, egim=6)


def para():
    """Üst üste madenî paralar; yüzünde yalnız yıldız kabartması (gerçek para taklidi değil)."""
    G, S_ = m_('par1', '#dba63a', 0.25, kaplama=0.7, metal=0.3, r2='#ffdf8a', aralik=(-1.4, 1.4), isima=0.08), m_('par2', '#b3bdcc', 0.25, kaplama=0.7, metal=0.3, r2='#eef2f7', aralik=(-1.4, 1.4), isima=0.06)
    def tek(yer, rot, m, m2, r=1.55):
        k = bos('p', C.KOK, yer, rot)
        torna('disk', [(0, 0), (r - 0.08, 0), (r, 0.07), (r, 0.25), (r - 0.08, 0.32), (r * 0.84, 0.32), (r * 0.80, 0.24), (0, 0.24)], m, k, n=90, kabart=lambda t, a: 1 + (0.012 * COS(44 * a) if 0.2 < t < 0.6 else 0))
        y = levha('yld', yildiz_p(r * 0.52, 0.45), 0.22, m2, k, pah=0.05)
        y.rotation_euler = (0, 0, 0)
        y.location = (0, 0, 0.26)
        return k
    for i, (x, y) in enumerate(((0, 0), (0.12, -0.05), (-0.08, 0.05))):
        tek((x - 0.9, y + 0.4, 0.33 * i), (0, 0, 40 * i), S_ if i == 1 else G, G)
    tek((0.95, -0.75, 1.42), (68, 0, 24), G, S_, 1.62)
    nesne_cek('n_para', 84, egim=22)


def silgi():
    A, B, KP = m_('sil1', '#ff8fa8', 0.7, r2='#ffb6c6', aralik=(-1, 1), sss=0.1), m_('sil2', '#6aa7ea', 0.7, sss=0.08), m_('silk', '#ffffff', 0.5, kaplama=0.2)
    g = bos('g', C.KOK, (0, 0, 0.85), (0, 0, 0))
    kutu('govde', (0, 0, 0), (5.0, 2.1, 1.35), A, g, pah=0.36, parca=7)
    kutu('kilif', (0.75, 0, 0), (2.9, 2.18, 1.43), KP, g, pah=0.14, parca=4)
    for x, r in ((-0.35, '#4f8fd6'), (0.75, '#ffc93d'), (1.85, '#4f8fd6')):
        kutu('ser', (x, 0, 0), (0.36, 2.21, 1.46), m_('sils' + r, r, 0.5), g, pah=0.12)
    rnd = random.Random(5)
    for i in range(6):
        kure('kir', (-3.1 + rnd.uniform(-0.5, 0.6), -0.9 + rnd.uniform(-0.5, 0.5), 0.10), (0.20, 0.09, 0.08), A, C.KOK, rot=(0, 0, rnd.uniform(0, 180)), seg=12, hal=8)
    nesne_cek('n_silgi', 86, donuk=-26, egim=24)


def tahtakasik():
    T = m_('thk', '#b9773f', 0.7, r2='#dfa869', aralik=(-3.4, 3.4), gurultu=0.10, gurultu_olcek=1.6)
    g = bos('g', C.KOK, (0, 0, 0), (0, 38, 0))
    kure('kepce', (0, 0, 2.25), (1.08, 0.42, 1.42), T, g, sekil=lambda x, y, z: (x * (1 - 0.14 * z), y, z), seg=56, hal=36)
    kure('cukur', (0, -0.26, 2.30), (0.78, 0.22, 1.06), m_('thk2', '#94592b', 0.8), g, sekil=lambda x, y, z: (x * (1 - 0.14 * z), y, z), seg=50, hal=30)
    boru('sap', [(0, 0, 1.05), (0, 0, 0.3), (0, 0, -1.4), (0, 0, -3.35)], (0.30, 0.24, 0.27, 0.34), T, g, n=40, seg=22)
    for i in range(3):
        boru('dmr', [(-0.09 + 0.09 * i, -0.27, 0.4 - 0.3 * i), (-0.05 + 0.07 * i, -0.29, -1.2), (-0.08 + 0.08 * i, -0.32, -2.8 + 0.4 * i)], (0.02, 0.03, 0.015), m_('thk2', '#94592b', 0.8), g, n=14, seg=6)
    nesne_cek('n_tahtakasik', 90)


def tarak():
    T = m_('tar', '#8a63d8', 0.25, kaplama=0.8, r2='#b896f5', aralik=(-1.5, 1.5), isima=0.05)
    g = bos('g', C.KOK, (0, 0, 0), (0, -22, 0))
    levha('sirt', yuvarlak(-3.2, 3.2, 0.15, 1.35, 0.55), 0.52, T, g, pah=0.18)
    for x in (-3.0, 3.0):
        levha('yan', yuvarlak(x - 0.24, x + 0.24, -1.75, 0.8, 0.22), 0.46, T, g, pah=0.14)
    for i in range(17):
        x = -2.56 + 0.32 * i
        boru('dis', [(x, 0, 0.35), (x, 0, -1.0), (x, 0, -1.72)], (0.105, 0.095, 0.05), T, g, n=10, seg=12)
    boru('par', [(-2.5, -0.27, 1.02), (0, -0.27, 1.06), (1.6, -0.27, 1.02)], (0.04, 0.075, 0.04), m_('tarp', '#e9dcff', 0.3, isima=0.5), g, n=12, seg=8)
    nesne_cek('n_tarak', 92, donuk=14, egim=6)


def ortu_elektrik():
    """Şimşek işaretli lacivert dolap kapağı."""
    A, A2, A3, SR = m_('ekp1', '#4a5f9e', 0.45, kaplama=0.35, r2='#6a80c2', aralik=(-4, 4)), m_('ekp2', '#35467c', 0.5, kaplama=0.3), m_('ekp3', '#7b90cf', 0.45, kaplama=0.35), m_('eks', '#ffd23d', 0.35, kaplama=0.6, isima=0.15)
    kutu('kapak', (0, 0, 4.1), (7.6, 0.8, 8.2), A, pah=0.45, parca=6)
    kutu('cukur', (0, -0.33, 4.1), (6.1, 0.3, 6.7), A2, pah=0.12)
    kutu('gobek', (0, -0.42, 4.1), (5.5, 0.36, 6.1), A3, pah=0.30, parca=6)
    torna('daire', [(0, 0), (2.05, 0), (2.0, 0.2), (0, 0.2)], m_('ekp2', '#35467c', 0.5, kaplama=0.3), yer=(-0.15, -0.55, 4.1), rot=(90, 0, 0), n=60)
    levha('simsek', [(0.35, 1.75), (-1.05, -0.25), (-0.15, -0.25), (-0.45, -1.70), (1.05, 0.40), (0.12, 0.40)], 0.34, SR, C.KOK, y=-0.88, yer=(-0.15, 4.1), pah=0.10)
    boru('kulp', [(3.10, -0.45, 3.3), (3.10, -0.95, 3.55), (3.10, -0.95, 4.65), (3.10, -0.45, 4.9)], (0.16, 0.18, 0.18, 0.16), AHSAP(), C.KOK, n=24, seg=14)
    nesne_cek('o_elektrik', 104, egim=8)


def s_elektrik():
    y = 52
    nesne('duvar', [(-90, y, -90), (90, y, -90), (90, y, 90), (-90, y, 90)], [(0, 1, 2, 3)], m_('eduvar', '#f1dc9a', 0.95, r2='#f9ecc0', aralik=(-20, 60)), C.KOK, duz=True)
    # duvarda delikli atölye panosu (boş; aranacak bir şeye benzemez)
    PN, PC, DL = m_('epano', '#e3c57c', 0.85), m_('epanoc', '#b98a4a', 0.6, r2='#d3a868', aralik=(-10, 10), gurultu=0.06, gurultu_olcek=0.4), m_('edelik', '#c3a25c', 0.95)
    x, _, z = yp(720, 196, y)
    kutu('cer', (x, y - 0.8, z), (118, 1.6, 23), PC, pah=0.6)
    kutu('pano', (x, y - 1.5, z), (114, 1.0, 19), PN, pah=0.2)
    for i in range(38):
        for j in range(6):
            kure('dl', (x - 55.5 + 3 * i, y - 2.0, z - 7.5 + 3 * j), (0.42, 0.10, 0.42), DL, C.KOK, seg=12, hal=6)
    for i, (dx, r) in enumerate(((-46, '#7fa9d6'), (-37, '#e79a86'), (37, '#8fc79a'), (46, '#7fa9d6'))):   # panoda soluk kâğıt üçgen bayraklar
        levha('bay', [(-3.6, 2.6), (3.6, 2.6), (0, -4.2)], 0.3, m_('ebay' + r, r, 0.85), C.KOK, y=y - 2.4, yer=(x + dx, z + 4.5), pah=0.08)
    AH, AH2, AH3 = m_('eraf', '#b98350', 0.55, kaplama=0.2, r2='#d6a673', aralik=(-3, 2), gurultu=0.06, gurultu_olcek=0.3), m_('eraf2', '#8f5f38', 0.6), m_('emas', '#cfa06a', 0.5, kaplama=0.25, r2='#e3bd8c', aralik=(-20, 10), gurultu=0.07, gurultu_olcek=0.22)
    zr = raf(0, 43, 17, 2.4, AH)
    kutu('alts', (0, 44, zr - 3.1), (170, 12, 1.4), AH2, pah=0.35)
    ZT = m_('ezem', '#4f6aa8', 0.7, r2='#6d88c6', aralik=(-10, 10))
    kutu('arka', (0, 38, zr - 16), (170, 1.0, 26), m_('earka', '#e4ca86', 0.9), pah=0.05)
    z = raf(1, 14, 32, 2.6, AH3, pah=0.8)
    DM, DM2, DM3 = m_('edol', '#5f7fc0', 0.5, kaplama=0.25), m_('edol2', '#4763a3', 0.55), m_('edol3', '#7f9cd6', 0.5, kaplama=0.25)
    kutu('govde', (0, 14.5, z - 23), (170, 29, 40), DM2, pah=0.4)
    for i in range(-3, 4):                                         # mavi çekmeceler, tahta kulp
        xx = i * 23.5
        for q, h in ((-7.0, 7.4), (-15.8, 8.4)):
            kutu('cek', (xx, -0.2, z + q), (22, 0.9, h), DM, pah=0.7)
            kutu('ceki', (xx, -0.55, z + q), (18.5, 0.7, h - 2.6), DM3, pah=0.5)
            boru('kulp', [(xx - 2.4, -1.1, z + q), (xx + 2.4, -1.1, z + q)], (0.62, 0.62), AH, C.KOK, n=6, seg=18)
    MT = m_('emat', '#7fc4a0', 0.8, r2='#9bd8b6', aralik=(-30, 20))
    z = raf(2, -22, 38, 3.0, AH3, pah=0.9)
    kutu('mat', (0, -23, z + 0.12), (118, 27, 0.35), MT, pah=0.12)   # çalışma örtüsü, soluk kareli
    CZ = m_('ematc', '#b9e6cb', 0.85)
    for i in range(-14, 15):
        kutu('c', (i * 4.1, -23, z + 0.31), (0.18, 26.4, 0.06), CZ, pah=0.01)
    for j in range(-3, 4):
        kutu('c', (0, -23 + j * 4.1, z + 0.31), (117, 0.18, 0.06), CZ, pah=0.01)
    sahne_cek('sahne_elektrik', isik=dict(ana=0.58, dunya=1.05, dolgu=0.9))


# ================================================================ büyüteç
def mercek():
    """Camı boş pirinç halka; sap aşağı doğru iner (oyun parmağa göre döndürür). Dayanak: camın ortası."""
    H, G = PIRINC(), m_('sap', '#7a3f22', 0.35, kaplama=0.7, r2='#b2683a', aralik=(-8, 0))
    halka('halka', 8.35, 0.72, H, n=160, seg=22)
    halka('ic', 7.72, 0.22, m_('icp', '#8a5f1c', 0.4, kaplama=0.4), yer=(0, -0.25, 0), n=160, seg=14)
    halka('dis', 8.9, 0.24, m_('pirinc2', '#f3cc73', 0.2, kaplama=0.7, isima=0.12), yer=(0, -0.35, 0), n=160, seg=14)
    kutu('bilezik', (0, 0, -9.7), (1.7, 1.5, 1.5), H, pah=0.35)
    boru('sap', [(0, 0, -10.2), (0, 0, -12.4), (0, 0, -16.2), (0, 0, -18.6)], (0.92, 1.12, 1.32, 1.05), G, C.KOK, n=40, seg=28)
    for z in (-10.9, -18.3):
        boru('kusak', [(0, 0, z - 0.25), (0, 0, z + 0.25)], (1.22, 1.22), H, C.KOK, n=4, seg=32)
    cekim('mercek', 196, 300, 98, 98, 1.6, 2)


# ================================================================ müze: çerçeve, duvar, kapılar
LACI = lambda: m_('laci', '#2c3b5e', 0.75, r2='#364870', aralik=(-20, 20))


def cerceve():
    """Sahnenin pirinç çerçevesi; oyunda dokuz dilim olarak esner (kenar 30 piksel)."""
    P, P2, IC = PIRINC(), m_('pirinc2', '#f3cc73', 0.2, kaplama=0.7, metal=0.2, isima=0.12), m_('cic', '#8a5f1c', 0.5, kaplama=0.3)
    d = 7.9                                                        # dış yarım kenar
    for a in range(4):
        k = bos('k', C.KOK, (0, 0, 0), (0, 90 * a, 0))
        kutu('dis', (0, 0, d - 0.55), (2 * d - 0.2, 1.3, 1.0), P, k, pah=0.38)
        kutu('orta', (0, 0.15, d - 1.42), (2 * d - 2.0, 1.0, 1.0), IC, k, pah=0.2)
        kutu('ic', (0, -0.10, d - 2.15), (2 * d - 3.6, 1.1, 0.62), P2, k, pah=0.26)
        b = bos('kose', C.KOK, (0, 0, 0), (0, 90 * a, 0))
        torna('ks', [(0, 0), (1.42, 0), (1.42, 0.32), (1.12, 0.50), (0.86, 0.36), (0, 0.36)], P, b, yer=(-d + 1.45, -0.62, d - 1.45), rot=(90, 0, 0), n=48)
        kure('ks2', (-d + 1.45, -1.12, d - 1.45), (0.62, 0.40, 0.62), P2, b, seg=28, hal=18)
    cekim('cerceve', 160, 160, 80, 80, 2, 0)


def duvar():
    """Müze duvarının kâğıdı: iki yönde kendini tekrarlayan 24 × 24 birimlik doku."""
    nesne('zem', [(-40, 2, -40), (40, 2, -40), (40, 2, 40), (-40, 2, 40)], [(0, 1, 2, 3)], m_('dzem', '#2c3b5e', 0.9), C.KOK, duz=True)
    D, D2 = m_('dsus', '#35466d', 0.85), m_('dsus2', '#3d5080', 0.8)
    for i in range(-3, 4):
        for j in range(-3, 4):
            x, z = 12 * i, 12 * j + (6 if i % 2 else 0)
            for a in range(4):
                k = bos('y', C.KOK, (x, 1.6, z), (0, 90 * a, 0))
                kure('yp', (0, 0, 2.0), (0.95, 0.30, 1.75), D, k, sekil=lambda u, v, w: (u * (1 - 0.5 * w * w), v, w), seg=26, hal=18)
            kure('o', (x, 1.5, z), (0.62, 0.35, 0.62), D2, C.KOK, seg=22, hal=14)
            kure('o2', (x + 6, 1.6, z + 0), (0.30, 0.22, 0.30), D2, C.KOK, seg=16, hal=10)
    cekim('duvar', 240, 240, 120, 120, 1, 0)


KAPI = {   # renk, zemin, salonun simgeleri: (işlev, boy, x, z, y). Kapı salonun iki vakasında da görünür:
    # simge ikisinde de tarafsız olsun ya da iki vakadan birer örnek taşısın (yunus "Suda soluyanlar"da yanıltırdı).
    'orman': ('#dce8c0', '#9cc470', [(lambda: mantar, 6.4, 0, 0, 0)]),
    'mutfak': ('#ffe6c7', '#d9a878', [(lambda: elma, 5.4, 0, 0, 0)]),
    'geridonusum': ('#cfe9de', '#8fb3a6', [(lambda: teneke, 5.6, -1.75, 0, 0.4), (lambda: elmakocani, 4.4, 1.95, 0, -0.5)]),
    'uzay': ('#5a5fb0', '#a4a8dc', [(lambda: saturn, 5.6, -0.9, 7.6, 0.5), (lambda: roket, 5.2, 1.9, 3.9, -0.8)]),
    'vucut': ('#f8d3da', '#e9a9b4', [(lambda: stetoskop, 6.8, 0, 0, 0)]),
    'deniz': ('#9fdcea', '#ead9ac', [(lambda: kabuk, 6.2, 0, 0, 0)]),
    'hava': ('#c3defa', '#d9c5a0', [(lambda: ucurtma, 8.2, 0, 5.9, 0)]),
    'elektrik': ('#f8e8ae', '#cfa06a', [(lambda: lamba, 5.8, -0.9, 0, 0.6), (lambda: bakirtel, 3.7, 2.0, 0, -0.9)]),
}


def kapi(salon):
    """Müze kapısı: kemerli pirinç çerçeve, içinde salonun rengi ve simgesi."""
    def f():
        ar, ze, L = KAPI[salon]
        kok = C.KOK
        for is_, boy, x, z, y in L:                                # z = 0: zeminde durur; değilse ortası o yükseklikte
            C.KOK = ic = bos('simge', None)
            KUR['boy'] = boy
            is_()()
            KUR['boy'] = 0
            C.KOK = kok
            ic.parent = kok
            ic.location = (x - KUR['ox'], y - 0.6, (z - KUR['oz']) if z else (1.15 - KUR['alt']))
        kemer = lambda g, h: [(-g, 0.0), (g, 0.0)] + [(g * COS(math.radians(t)), h + g * S(math.radians(t))) for t in range(0, 181, 6)]
        TS, TS2, P = m_('kts', '#e8dcc6', 0.6, r2='#fff7e6', aralik=(0, 12)), m_('kts2', '#cdbd9f', 0.7), PIRINC()
        o = levha('dis', kemer(5.35, 6.3), 1.6, TS, C.KOK, y=1.7, pah=0.32)
        levha('cer', kemer(4.62, 6.25), 1.7, P, C.KOK, y=1.45, pah=0.28)
        m = m_('kic' + salon, ar, 0.95, isima=0.30)
        levha('ic', [(x, z + 0.5) for x, z in kemer(4.12, 5.85)], 1.7, m, C.KOK, y=1.30, pah=0.05)
        kutu('zem', (0, -0.3, 0.72), (8.3, 3.2, 0.85), m_('kze' + salon, ze, 0.8), pah=0.18)
        kutu('esik', (0, -0.5, 0.05), (11.6, 4.2, 0.75), TS2, pah=0.25)
        kutu('esik2', (0, -0.7, -0.62), (12.6, 5.0, 0.70), TS, pah=0.25)
        torna('kilitt', [(0, 0), (0.95, 0), (0.88, 0.40), (0.55, 0.62), (0, 0.66)], P, yer=(0, 0.75, 11.42), rot=(90, 0, 0), n=36)
        del o
        cekim('kapi_' + salon, 136, 142, 68, 129, 2, 8)
    return f


# ================================================================ Dedektif Zıp
def ekose(ad, r, r2, r3, sik=0.62):
    """Ekose kumaş: iki yönde koyu şerit, ince açık çizgi (nesne koordinatından)."""
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = malzeme(ad, r, 0.85)
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    tc, ay = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], ay.inputs[0])
    son = None
    def islem(op, a, b):
        q = N.new('ShaderNodeMath')
        q.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                q.inputs[i].default_value = v
            else:
                L.new(v, q.inputs[i])
        return q.outputs[0]
    def karis(taban, renk_, f, guc):
        q = N.new('ShaderNodeMix')
        q.data_type = 'RGBA'
        L.new(islem('MULTIPLY', f, guc), q.inputs[0])
        if taban is None:
            q.inputs[6].default_value = renk(r)
        else:
            L.new(taban, q.inputs[6])
        q.inputs[7].default_value = renk(renk_)
        return q.outputs[2]
    for e in ('X', 'Y', 'Z'):
        u = islem('FRACT', islem('DIVIDE', islem('ADD', ay.outputs[e], 20.13), sik), 0)
        son = karis(son, r2, islem('LESS_THAN', u, 0.36), 0.62)
        son = karis(son, r3, islem('LESS_THAN', islem('ABSOLUTE', islem('SUBTRACT', u, 0.70), 0), 0.055), 0.85)
    L.new(son, N['Principled BSDF'].inputs['Base Color'])
    return m


EKOSE = lambda: ekose('ekose', '#c99a62', '#8a5a34', '#fff0d2')


def kasket(bas):
    """Önü ve arkası siperli dedektif kasketi; kulaklıkları tepede bağlı."""
    E, KY = EKOSE(), m_('kaskay', '#6e4426', 0.8)
    b = bos('kasket', bas, (-0.04, 0, 1.70), (0, -5, 0))
    kure('kubbe', (0, 0, 0), (1.13, 1.06, 0.98), E, b, sekil=lambda x, y, z: (x, y, max(z, 0.0)), seg=70, hal=44)
    halka('bant', 1.10, 0.11, KY, b, yer=(0, 0, 0.05), rot=(90, 0, 0), rz=1.03, n=70)
    for s_ in (1, -1):                                             # ön ve arka siper
        kure('siper', (s_ * 1.18, 0, 0.0), (0.74, 0.74, 0.11), E, b, rot=(0, s_ * 17, 0), sekil=lambda x, y, z, s_=s_: (x, y * (1 - 0.18 * x * s_), z - 0.9 * y * y), seg=44, hal=20)
    for s_ in (1, -1):                                             # yukarı katlanmış kulaklıklar
        kure('kulaklik', (0, s_ * 0.90, 0.56), (0.52, 0.15, 0.56), E, b, rot=(s_ * 38, 0, 0), seg=34, hal=22)
        kure('fiyonk', (0, s_ * 0.24, 1.06), (0.13, 0.25, 0.15), KY, b, rot=(s_ * -16, 0, 0), seg=20, hal=12)
    kure('dugum', (0, 0, 1.04), 0.13, KY, b, seg=16, hal=10)


def pelerin(gov):
    """Omuzdan inen kısa ekose pelerin, önü açık."""
    E, KY = EKOSE(), m_('kaskay', '#6e4426', 0.8)
    n, h = 80, 14
    v, f = [], []
    for i in range(h + 1):
        u = i / h
        for j in range(n + 1):
            a = math.radians(38 + 284 * j / n)
            r = 0.72 + 0.86 * u ** 0.8 + 0.055 * u * COS(9 * a)
            v.append((r * COS(a) * 0.98, r * S(a) * 1.02, 2.02 - 0.12 * u - 0.98 * u ** 1.25))
    for i in range(h):
        for j in range(n):
            a = i * (n + 1) + j
            f.append((a, a + 1, a + n + 2, a + n + 1))
    o = nesne('pelerin', v, f, E, gov)
    k = o.modifiers.new('kalin', 'SOLIDIFY')
    k.thickness = 0.10
    boru('yaka', [(0.80 * COS(math.radians(t)), 0.84 * S(math.radians(t)), 2.05) for t in range(34, 330, 24)], [0.17] * 13, KY, gov, n=50, seg=14)
    kure('toka', (0.86, 0, 1.98), (0.12, 0.20, 0.20), PIRINC(), gov, seg=22, hal=14)


def buyutec(eb, yer, rot, o=1.0, sapy=-1):
    """Elde tutulan büyüteç: camın yüzü yerel x'e bakar, sap aşağı iner."""
    k = bos('buyutec', eb, yer, rot)
    k.scale = (o,) * 3
    halka('hb', 0.72, 0.11, PIRINC(), k, rot=(0, 0, 90), n=60)
    kure('cam', (0, 0, 0), (0.05, 0.66, 0.66), cam('bcam', '#cfeeff', 0.22, 0.75), k, seg=40, hal=24)
    boru('sapb', [(0, 0, sapy * 0.80), (0, 0, sapy * 1.05), (0, 0, sapy * 1.95)], (0.10, 0.15, 0.17), m_('sap', '#7a3f22', 0.35, kaplama=0.7, r2='#b2683a', aralik=(-8, 0)), k, n=16, seg=18)
    return k


def zip_dedektif(ad, p, donuk=-42, buy=None, goz_buyuk=False, kat=5):
    def f():
        kok = sincap('zip', p, donuk)
        P = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.split('.')[0] in ('percem', 'atki', 'atkiuc'):
                o.hide_render = True
        kasket(P['bas'])
        pelerin(P['govde'])
        if buy:
            yer, rot, o = buy
            buyutec(P['govde'], yer, rot, o)
        cekim(ad, 62, 64, 28, 59, kat, 8)
    return f


_dur = lambda i: K.poz(ezil=1 + 0.02 * (1 - 2 * i), bas_yer=(0, 0.04 * (1 - 2 * i)), bas=(0, 2 - 4 * i, 0), kuyruk=0.3 - 0.6 * i, kuyruk_yat=0.15, kulak=4, el_l=(1.02, 1.12, 1.45 + 0.05 * i), el_r=(0.55, 0.95, 1.05))
_sev = lambda i: K.poz(kalca=0.45 * i, ezil=1.0 + 0.08 * i, bas=(4, 6 * i, 0), ayak_l=(0.25, 0.36 * i, -12 * i), ayak_r=(-0.25, 0.36 * i, -12 * i), el_l=(0.55, 1.50, 2.35 + 0.35 * i), el_r=(0.45, 1.45, 2.25 + 0.45 * i), kuyruk=0.7 - 1.2 * i, kulak=-10, goz='mutlu', agiz='acik')
_bak = K.poz(egil=9, bas=(0, -3, 0), el_l=(1.62, 0.62, 1.95), el_r=(0.45, 1.00, 0.95), kuyruk=0.4, kuyruk_yat=0.3, kulak=-8, agiz='gulus')
_dus = K.poz(egil=-2, bas=(7, 5, 6), el_l=(0.95, 0.55, 1.75), el_r=(0.80, 0.70, 1.10), kuyruk=-0.3, kuyruk_yat=0.1, kulak=10, agiz='gulus')
ZIP = [('zip_dur_%d' % i, zip_dedektif('zip_dur_%d' % i, _dur(i), buy=((1.16, -1.22, 2.30 + 0.05 * i), (0, 8, 10), 0.92))) for i in range(2)]
ZIP += [('zip_sevinc_%d' % i, zip_dedektif('zip_sevinc_%d' % i, _sev(i), buy=((0.60, -1.62, 3.20 + 0.35 * i), (18, 10, 10), 0.92))) for i in range(2)]
ZIP += [('zip_bak', zip_dedektif('zip_bak', _bak, buy=((1.95, -0.62, 2.92), (0, 6, 0), 1.0))), ('zip_dusun', zip_dedektif('zip_dusun', _dus))]
MUZE = [('cerceve', cerceve), ('duvar', duvar)] + [('kapi_' + s_, kapi(s_)) for s_ in KAPI] + ZIP


def tablo(salon, sahne_, ortu_, nesneler):
    return [('n_' + f.__name__.rstrip('_'), f) for f in nesneler] + [('o_' + salon, ortu_), ('sahne_' + salon, sahne_)]


SALON = {
    'orman': tablo('orman', s_orman, ortu_orman, (tilki, baykus, kurbaga, kirpi, kaplumbaga, kelebek, karinca, salyangoz, orumcek, ugurbocegi, mantar, papatya)),
    'mutfak': tablo('mutfak', s_mutfak, ortu_mutfak, (ocak, mum, gunes, kizartma, su, sut, zeytinyagi, portakalsuyu, buz, kasik, elma, ekmek)),
    'geridonusum': tablo('geridonusum', s_geridonusum, ortu_geridonusum, (gazete, kavanoz, karton, sise, teneke, muz, elmakocani, yaprak, yumurta, havuc, fincan)),
    'uzay': tablo('uzay', s_uzay, ortu_uzay, (ay, dunya, saturn, kuyruklu, roket, uydu, gezici, teleskop, istasyon)),
    'vucut': tablo('vucut', s_vucut, ortu_vucut, (beyin, kalp, akciger, mide, bobrek, goz_, kulak, burun, dil, kemik, dis, stetoskop)),
    'deniz': tablo('deniz', s_deniz, ortu_deniz, (palamut, kopekbaligi, ahtapot, yengec, denizati, yunus, balina, fok, denizkaplumbagasi, penguen, capa, kabuk)),
    'hava': tablo('hava', s_hava, ortu_hava, (bulut, yagmur, kar, dere, buhar, termometre, ruzgarolcer, yagmurolcer, barometre, ucurtma, semsiye)),
    'elektrik': tablo('elektrik', s_elektrik, ortu_elektrik, (lamba, televizyon, bilgisayar, vantilator, buzdolabi, bakirtel, anahtar, para, silgi, tahtakasik, tarak)),
}
calistir([i for L in SALON.values() for i in L] + [('mercek', mercek)] + MUZE)
