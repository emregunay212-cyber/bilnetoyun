"""Desen Tamamlama: Boncuk Atölyesi. Kodla boyanan altı biçim boncuk (adı _n ile biten: açık gri), Takıcı Panda'nın üç pozu,
kadife tepsi (dokuz parçaya bölünüp uzatılır), seçenek gözü, boncuk kavanozlu raf, kolye askısı, makara, devrik kavanoz, kolye tokası (bkz. arac.py).

Boncuk, tepsi, göz: yüzü bize dönük (-y), dayanak ortası. Panda: z = 0 masanın arka kenarı; altında kalanı masa örter.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

F = odunc('matematik-kafe')
S, COS, PI2 = math.sin, math.cos, 2 * math.pi
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=0.9)
ALTIN = lambda: malzeme('altin', '#f2a91c', 0.22, kaplama=0.8, r2='#ffdc72', aralik=(-1, 1), isima=0.06)
ALTIN2 = lambda: malzeme('altin2', '#f3b32e', 0.24, kaplama=0.8, isima=0.05)
CEVIZ = lambda: malzeme('ceviz', '#b4703a', 0.42, kaplama=0.45, gurultu=0.06, gurultu_olcek=0.5)
CEVIZ2 = lambda: malzeme('ceviz2', '#8f5328', 0.5, kaplama=0.3, gurultu=0.06, gurultu_olcek=0.5)
KADIFE = lambda: malzeme('kadife', '#19245f', 0.95, gurultu=0.05, gurultu_olcek=2.6)
KADIFE2 = lambda: malzeme('kadife2', '#131b48', 0.95)
RENK6 = ('#f2363f', '#ff9224', '#ffd236', '#43cc62', '#41aeff', '#b777f4')


# ---------------------------------------------------------------- boncuklar (nötr gri; oyun açıklığına göre boyar)
def gri(ad='bon', r='#868686', r2='#bdbdbd', aralik=(-2.6, 2.8), puruz=0.22, kap=0.9):
    return malzeme(ad, r, puruz, kaplama=kap, r2=r2, aralik=aralik, sss=0.05)


def isik(x, y, z, r, rot=(0, 0, 0)):
    kure('isik', (x, y, z), r, PARLAK(), C.KOK, rot=rot, seg=20, hal=12)


def sis(P, h, mal, eb=None, n=22, us=2.0):
    """Yıldız biçimli bir çevreyi (x, z) yastık gibi şişirir: ortası dolgun, kenarı yuvarlak."""
    v, f, m = [], [], len(P)
    for yon in (-1, 1):
        for i in range(n + 1):
            u = S(math.pi / 2 * i / n)
            v += [(x * u, yon * h * (1 - u ** us) ** 0.5, z * u) for x, z in P]
    for k in (0, 1):
        b = k * (n + 1) * m
        for i in range(n):
            for j in range(m):
                q = (b + i * m + j, b + i * m + (j + 1) % m, b + (i + 1) * m + (j + 1) % m, b + (i + 1) * m + j)
                f.append(q[::-1] if k == 0 else q)
    return nesne('sis', v, f, mal, eb or C.KOK)


def delik(x, z, r, y, eb=None):
    for s in (-1, 1):
        F.halka(r, 0, 0.16, gri('dl', '#707070', '#a8a8a8'), bos('d', eb or C.KOK, (s * x, y, z), (0, 90, 0)), seg=10, n=30)


def b_kure():
    kure('k', (0, 0, 0), 3.05, gri(), C.KOK, seg=110, hal=70)
    delik(2.98, 0, 0.55, 0)
    isik(-1.12, -2.60, 1.28, (0.52, 0.12, 0.34), (-26, 34, -22))
    isik(-1.86, -2.36, 0.52, (0.17, 0.08, 0.15), (-10, 0, -34))


def b_kup():
    kutu('k', (0, 0, 0), (4.75, 4.75, 4.75), gri(), C.KOK, pah=0.85, rot=(0, 0, 20), parca=8)


def yildiz_cevre(r, ic=0.53, adim=16, yum=7):
    """Beş kollu yıldızın çevresi: kenarları düz, uçları ve girintileri azıcık yumuşak."""
    K_ = [((r if k % 2 == 0 else r * ic) * COS(math.pi / 2 + math.pi * k / 5), (r if k % 2 == 0 else r * ic) * S(math.pi / 2 + math.pi * k / 5)) for k in range(10)]
    P = [(a[0] + (b[0] - a[0]) * i / adim, a[1] + (b[1] - a[1]) * i / adim) for a, b in zip(K_, K_[1:] + K_[:1]) for i in range(adim)]
    n = len(P)
    return [(sum(P[(i + j) % n][0] for j in range(-yum, yum + 1)) / (2 * yum + 1), sum(P[(i + j) % n][1] for j in range(-yum, yum + 1)) / (2 * yum + 1)) for i in range(n)]


def b_yildiz():
    o = sis(yildiz_cevre(4.05), 1.75, gri(aralik=(-3.0, 3.4)), us=1.7)
    o.location = (0, 0, -0.35)
    isik(-0.62, -1.62, 0.62, (0.40, 0.08, 0.22), (-14, 40, 0))


def b_kalp():
    P = []
    for k in range(160):
        t = PI2 * k / 160
        x, z = 16 * S(t) ** 3, 13 * COS(t) - 5 * COS(2 * t) - 2 * COS(3 * t) - COS(4 * t)
        P.append((x * 0.212, (z + 2.0) * 0.215))
    o = sis(P, 1.70, gri(aralik=(-3.0, 3.0)), us=2.5)
    o.location = (0, 0, -0.15)
    isik(-1.62, -1.42, 1.42, (0.52, 0.09, 0.30), (-16, 38, -14))


def b_silindir():
    g = bos('g', C.KOK, (0, 0, 0), (0, 0, 34))
    m = gri('bons', '#868686', '#bdbdbd', aralik=(-2.2, 2.4))
    r, u = 2.35, 3.05
    kes = [(0.62, -u + 0.25), (r - 0.35, -u), (r, -u + 0.42), (r, u - 0.42), (r - 0.35, u), (0.62, u - 0.25)]
    v, f, n = [], [], 90
    from_ = [(max(0.0, a), b) for a, b in kes]
    yol = []
    for (a0, b0), (a1, b1) in zip(from_, from_[1:]):
        yol += [(a0 + (a1 - a0) * i / 6, b0 + (b1 - b0) * i / 6) for i in range(6)]
    yol.append(from_[-1])
    for a, b in yol:
        v += [(b, a * COS(PI2 * j / n), a * S(PI2 * j / n)) for j in range(n)]
    for i in range(len(yol) - 1):
        f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    o = nesne('sil', v, f, m, g)
    mo = o.modifiers.new('pah', 'BEVEL')
    mo.width, mo.segments, mo.limit_method = 0.18, 3, 'ANGLE'
    kure('ic', (-u + 0.40, 0, 0), (0.30, 0.70, 0.70), malzeme('dlk', '#4a4a4a', 0.8), g, seg=30, hal=16)
    boru('isik', [(-1.5, -1.64, 1.72), (0.2, -1.64, 1.72), (1.4, -1.64, 1.72)], (0.13, 0.17, 0.13), PARLAK(), g, n=12, seg=10)


def b_elmas():
    """Yüzleri düz kesilmiş taş: her yüz ayrı ton, boyanınca mücevher gibi parlar."""
    n = 8
    g = bos('g', C.KOK, (0, 0, -0.35), (0, 0, 22.5))
    H = [(0.0, 2.55), (1.75, 2.55), (3.35, 1.05), (3.35, 0.80), (0.0, -3.35)]
    v, f = [(0, 0, H[0][1])], []
    for r, z in H[1:4]:
        v += [(r * COS(PI2 * (j + 0.5) / n), r * S(PI2 * (j + 0.5) / n), z) for j in range(n)]
    v.append((0, 0, H[4][1]))
    f += [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)]
    for k in range(2):
        a, b = 1 + k * n, 1 + (k + 1) * n
        for j in range(n):
            f += [(a + j, b + j, a + (j + 1) % n), (a + (j + 1) % n, b + j, b + (j + 1) % n)] if k == 0 else [(a + j, b + j, b + (j + 1) % n, a + (j + 1) % n)]
    a = 1 + 2 * n
    f += [(len(v) - 1, a + (j + 1) % n, a + j) for j in range(n)]
    o = nesne('elmas', v, f, malzeme('tas', '#8e8e8e', 0.14, kaplama=0.9, r2='#b4b4b4', aralik=(-3.4, 2.4)), g, duz=True)
    mo = o.modifiers.new('pah', 'BEVEL')
    mo.width, mo.segments = 0.07, 2


def boncuk(ad, f, egim=12):
    def g():
        geri = isik_ayari(1.0, 0.8, 1.0, 1.0)
        f()
        cekim(ad, 72, 72, 36, 36, kat=3.4, egim=egim)
        geri()
    return g


# ---------------------------------------------------------------- tepsi ve göz (yüzü bize dönük)
def yuvarlak_dik(w, h, r, n=10):
    P = []
    for cx, cz, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        P += [(cx + r * COS(math.radians(a0 + 90 * i / n)), cz + r * S(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return P


def kapali_boru(ad, P, y, r, mal, seg=20, yassi=1.0):
    """Kapalı (x, z) çevresini izleyen boru; kareyi bölen dikiş yoktur."""
    v, f, m = [], [], len(P)
    for i, (x, z) in enumerate(P):
        x0, z0 = P[i - 1]
        x1, z1 = P[(i + 1) % m]
        t = Vector((x1 - x0, 0, z1 - z0)).normalized()
        d = Vector((t.z, 0, -t.x))
        v += [Vector((x, y, z)) + d * (r * COS(PI2 * j / seg)) + Vector((0, -1, 0)) * (r * yassi * S(PI2 * j / seg)) for j in range(seg)]
    for i in range(m):
        a, b = i * seg, ((i + 1) % m) * seg
        f += [(a + j, a + (j + 1) % seg, b + (j + 1) % seg, b + j) for j in range(seg)]
    return nesne(ad, v, f, mal, C.KOK)


def sik(P, adim=0.6):
    B = []
    for (xa, za), (xb, zb) in zip(P, P[1:] + P[:1]):
        k = max(1, math.ceil(math.hypot(xb - xa, zb - za) / adim))
        B += [(xa + (xb - xa) * i / k, za + (zb - za) * i / k) for i in range(k)]
    return B


def tepsi():
    levha('dip', yuvarlak_dik(14.2, 14.2, 4.6), 0.8, CEVIZ2(), y=1.2, pah=0.3)
    levha('kadife', yuvarlak_dik(13.6, 13.6, 4.1), 0.4, KADIFE(), y=0.55, pah=0.02)
    kapali_boru('cer', sik(yuvarlak_dik(13.9, 13.9, 4.4)), 0.3, 0.98, CEVIZ(), yassi=1.15)
    kapali_boru('alt', sik(yuvarlak_dik(12.72, 12.72, 3.3)), 0.22, 0.20, ALTIN2(), seg=12)
    cekim('tepsi', 300, 300, 150, 150, kat=1.6, egim=0)


def goz():
    """Seçenek gözü: beyaz porselen kenarlı, kadife astarlı yuvarlak."""
    PR = malzeme('porselen', '#fff8ee', 0.25, kaplama=0.7)
    d = lambda r, n=80: [(r * COS(PI2 * i / n), r * S(PI2 * i / n)) for i in range(n)]
    levha('dip', d(5.4), 0.6, PR, y=1.0, pah=0.25)
    levha('kadife', d(4.9), 0.3, KADIFE(), y=0.5, pah=0.02)
    kapali_boru('kenar', d(5.05), 0.25, 0.72, PR, yassi=1.2)
    kapali_boru('alt', d(4.30), 0.20, 0.13, ALTIN2(), seg=10)
    cekim('goz', 124, 124, 62, 62, kat=2.6, egim=0)


# ---------------------------------------------------------------- Takıcı Panda
def panda(duygu):
    def g():
        e = {'bekle': (4, 0, 0), 'dusun': (2, 7, 6), 'mutlu': (-4, 0, 0)}[duygu]
        g_ = C.KOK
        BY, SY = malzeme('pnd', '#fffaf2', 0.65, sss=0.12), malzeme('pnds', '#3d3a4a', 0.65)
        GM, ON, ON2 = malzeme('gomlek', '#fff1dc', 0.75), malzeme('onluk', '#2f9d92', 0.75, gurultu=0.03), malzeme('onluk2', '#1f7a72', 0.75)
        BN, BN2 = malzeme('bandana', '#ef5a72', 0.7), malzeme('bandana2', '#ffd9dd', 0.7)
        F.govde(g_, GM)
        kure('onluk', (0, 0, 1.0), (2.12, 1.80, 2.0), ON, g_, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y * (1 - 0.10 * z) - 0.02, min(z, 0.42)), seg=72, hal=48)
        for s in (-1, 1):
            F.ustune(g_, [(s * 1.05, 3.55), (s * 1.12, 2.7), (s * 1.25, 1.7)], (0.17, 0.19, 0.19), ON2, dis=0.05, yassi=0.6)
        F.kollar(g_, duygu, GM if False else SY, SY)
        k = F.Kafa(g_, 5.45, 2.80, 2.38, 2.28, BY, e)
        for s in (-1, 1):
            kure('kulak', (s * 1.78, 0.25, 1.92), (0.88, 0.52, 0.86), SY, k.g)
            kure('kulic', (s * 1.78, -0.12, 1.90), (0.50, 0.25, 0.50), malzeme('kulicp', '#6a6478', 0.7), k.g)
            k.tak('gozluk', s * 1.12, -0.02, (0.80, 0.22, 0.98), SY, -0.07, don=-s * 24)
        # Bandana: alnı sarar, yanda düğümlü; önünde üç boncuk
        B = []
        for i in range(25):
            a = math.pi * i / 24
            x = 2.72 * COS(a)
            z = 1.18 + 0.36 * S(a)
            B.append((x * 0.985, k.y(x * 0.86, z, 0.06) if 1 < i < 23 else 0.1, z))
        boru('bant', B, [0.34] * 25, BN, k.g, n=80, seg=20, yassi=0.55)
        for x, r in ((-0.72, '#ffd236'), (0, '#41aeff'), (0.72, '#ffd236')):
            kure('bb', (x, k.y(x, 1.52, 0.34), 1.50), 0.27, malzeme('bb' + r, r, 0.2, kaplama=0.8), k.g, seg=28, hal=18)
        kure('dugum', (2.55, -0.45, 1.25), (0.34, 0.34, 0.36), BN, k.g, seg=24, hal=16)
        for a in (-34, 28):
            kure('uc', (3.05, -0.50, 1.28 + a * 0.018), (0.62, 0.16, 0.30), BN, k.g, rot=(0, -a, 0), sekil=lambda x, y, z: (x, y, z * (0.62 + 0.38 * x)), seg=26, hal=16)
        y = F.burunluk(k, -0.90, BY, 0.70, 0.40, 0.02)
        F.burun(k, -0.48, 0.38, F.SIYAH())
        F.agiz(k.g, 0, y, -0.86, duygu, 0.48)
        k.gozler(1.02, 0.02, 0.42, duygu)
        if duygu == 'mutlu':
            for o in k.g.children:
                if o.name.startswith('gulgoz'):
                    o.data.materials[0] = BY
        k.allik(1.80, -0.88, 0.40)
        cekim('panda_' + duygu, 124, 136, 62, 118, kat=3.6, egim=6)
    return g


# ---------------------------------------------------------------- atölye
def cam(ad='cam', alfa=0.20, r='#dff2ff'):
    m = malzeme(ad, r, 0.08, kaplama=1.0)
    m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alfa
    return m


def kavanoz(x, z, r, h, renkler, kapak, tohum, dolu=0.72):
    """İçi boncuk dolu cam kavanoz."""
    rnd = random.Random(tohum)
    g = bos('kv', C.KOK, (x, 0, z))
    q, zz = 0.46, 0.44
    while zz < h * dolu:
        n = max(5, int(PI2 * (r - q) / (q * 2.0)))
        a0 = rnd.uniform(0, 1)
        for j in range(n):
            a = PI2 * (j + a0) / n
            if S(a) < 0.35:
                rr = rnd.choice(renkler)
                kure('bn', ((r - q - 0.02) * COS(a), (r - q - 0.02) * S(a), zz + rnd.uniform(-0.05, 0.05)), q * rnd.uniform(0.9, 1.04), malzeme('kb' + rr, rr, 0.25, kaplama=0.7), g, seg=20, hal=12)
        zz += q * 1.55
    for _ in range(int(r * 7)):
        a, u = rnd.uniform(0, PI2), rnd.uniform(0, r - q)
        rr = rnd.choice(renkler)
        kure('bn', (u * COS(a), u * S(a), zz - 0.1), q, malzeme('kb' + rr, rr, 0.25, kaplama=0.7), g, seg=20, hal=12)
    F.dondur('cam', [(r * 0.90, 0), (r, 0.12), (r, 0.5), (r, h * 0.6), (r, h - 0.5), (r * 0.82, h - 0.1), (r * 0.80, h)], cam(), g)
    boru('pr', [(-r * 0.72, -r * 0.74, 0.7), (-r * 0.74, -r * 0.74, h * 0.45), (-r * 0.72, -r * 0.74, h * 0.8)], (0.07, 0.12, 0.07), PARLAK(), g, n=16, seg=10)
    K_ = malzeme('kpk' + kapak, kapak, 0.45, kaplama=0.4)
    F.dondur('kapak', [(0.05, h + 0.78), (r * 0.78, h + 0.78), (r * 0.90, h + 0.62), (r * 0.90, h + 0.02), (r * 0.80, h - 0.05)], K_, g)
    kure('tepe', (0, 0, h + 0.98), 0.32, ALTIN(), g, seg=24, hal=16)


def makara(x, z, r, iplik, iplik2, rot=(0, 0, 0), h=2.5, eb=None):
    g = bos('mk', eb or C.KOK, (x, 0, z), rot)
    AH = malzeme('mkah', '#d9a066', 0.5, kaplama=0.3)
    for zz in (0.0, h):
        F.dondur('uc', [(0.05, zz - 0.02), (r * 0.94, zz - 0.02), (r, zz + 0.12), (r, zz + 0.32), (r * 0.94, zz + 0.44), (0.05, zz + 0.44)], AH, g)
    F.dondur('ip', [(r * 0.80, 0.40), (r * 0.88, 0.7), (r * 0.92, h / 2 + 0.2), (r * 0.88, h - 0.3), (r * 0.80, h)], malzeme('ip' + iplik, iplik, 0.7, r2=iplik2, aralik=(0.3, h)), g, kabart=lambda a, zz: 1 + 0.025 * S(zz * 26))


def raf():
    AC = malzeme('rafah', '#d79a5c', 0.5, kaplama=0.3, gurultu=0.06, gurultu_olcek=0.5)
    kutu('tabla', (0, 0.2, -0.55), (37, 5.2, 0.95), AC, pah=0.25)
    for s in (-1, 1):
        kutu('ayak', (s * 13.5, 1.6, -2.0), (0.9, 1.6, 2.4), CEVIZ(), pah=0.25)
    kavanoz(-14.6, 0, 2.5, 5.4, ['#f2363f', '#ff7a86'], '#f7c948', 1)
    kavanoz(-8.6, 0, 2.2, 4.4, ['#41aeff', '#2f86e0', '#bfe4ff'], '#ef5a72', 2)
    makara(-4.0, 0, 1.55, '#8a4fd0', '#b98af0', h=2.6)
    makara(-4.0, 3.05, 1.45, '#ef5a72', '#ff9aa8', h=2.3)
    kavanoz(1.2, 0, 2.7, 5.9, list(RENK6), '#2f9d92', 3)
    kavanoz(7.6, 0, 2.15, 4.2, ['#ffd236', '#ffb52e', '#fff0a0'], '#8a4fd0', 4)
    kavanoz(13.6, 0, 2.5, 5.2, ['#43cc62', '#1f9d49', '#a6f2ac'], '#ff9224', 5)
    cekim('raf', 380, 120, 190, 84, kat=2.2, egim=7)


def aski():
    """Beş kancalı kolye askısı; kancalar 72 px arayla."""
    AC = CEVIZ()
    boru('cubuk', [(-17.2, 0, 0), (0, 0, 0), (17.2, 0, 0)], (0.62, 0.62, 0.62), AC, C.KOK, n=60, seg=28)
    for s in (-1, 1):
        kure('top', (s * 17.8, 0, 0), 1.05, ALTIN(), C.KOK, seg=40, hal=26)
        boru('ayak', [(s * 16.0, 0.2, 0.1), (s * 16.0, 0.9, 1.6)], (0.32, 0.36), CEVIZ2(), C.KOK, n=8, seg=14)
        kure('civi', (s * 16.0, 0.9, 1.85), (0.72, 0.4, 0.72), ALTIN(), C.KOK, seg=30, hal=20)
    for i in range(5):
        x = (i - 2) * 7.2
        F.halka(0.70, 0, 0.14, ALTIN(), bos('b', C.KOK, (x, 0, 0), (0, 90, 0)), seg=10)
        boru('kanca', [(x, -0.62, -0.35), (x, -0.70, -1.05), (x, -1.15, -1.55), (x, -1.75, -1.25), (x, -1.80, -0.85)], (0.15, 0.16, 0.17, 0.16, 0.13), ALTIN(), C.KOK, n=26, seg=12)
    cekim('aski', 380, 52, 190, 26, kat=2.4, egim=10)


def makaralar():
    makara(-2.0, 0, 1.9, '#2f86e0', '#7cc0ff', h=3.0)
    d = bos('d', C.KOK, (2.6, -0.8, 1.62), (0, 90, 28))
    makara(0, -1.5, 1.6, '#f2a21c', '#ffd77a', h=2.7, eb=d)
    boru('ip', [(1.4, -1.2, 0.25), (3.4, -3.0, 0.12), (5.6, -2.2, 0.12), (6.6, -3.4, 0.12)], (0.10,) * 4, malzeme('ipb', '#f2a21c', 0.7), C.KOK, n=40, seg=8)
    cekim('makara', 128, 76, 52, 58, kat=2.8, egim=20)


def dokuk():
    """Devrilmiş küçük kavanoz, önüne saçılmış boncuklar."""
    rnd = random.Random(8)
    g = bos('g', C.KOK, (-2.4, 0.8, 1.75), (0, 82, -24))
    F.dondur('cam', [(1.55, -3.4), (1.75, -3.2), (1.75, -1.0), (1.75, 1.2), (1.45, 1.75), (1.42, 2.1)], cam('cam2', 0.26), g)
    F.halka(1.46, 2.05, 0.15, cam('cam3', 0.5), g, seg=10)
    Y = [(-3.6, 0.6), (-2.6, 0.2), (-1.7, 0.9), (-3.0, 1.2), (-0.8, 0.1), (0.4, -0.7), (1.2, 0.8), (1.9, -1.3), (2.9, 0.1), (3.6, -1.9), (4.4, -0.5), (0.9, -2.2), (5.4, -1.6), (2.4, -2.9)]
    for i, (x, y) in enumerate(Y):
        r = RENK6[i % 6]
        q = 0.66
        kure('b', (x, y, q + (0.4 if i < 4 else 0)), q * rnd.uniform(0.94, 1.08), malzeme('kb' + r, r, 0.22, kaplama=0.8), C.KOK, seg=30, hal=20)
    cekim('dokuk', 136, 70, 62, 48, kat=2.8, egim=24)


def toka():
    """Kolyenin ucundaki altın halka; sağ uç aynasıdır."""
    F.halka(1.05, 0, 0.30, ALTIN(), bos('h', C.KOK, (-0.52, 0, 0), (90, 0, 0)), seg=16, n=60)
    kure('uc', (1.10, 0, 0), (0.72, 0.52, 0.52), ALTIN(), C.KOK, seg=36, hal=24)
    cekim('toka', 40, 32, 20, 16, kat=3.4, egim=8)


ISLER = [('boncuk_kure_n', boncuk('boncuk_kure_n', b_kure)), ('boncuk_kup_n', boncuk('boncuk_kup_n', b_kup, 24)), ('boncuk_yildiz_n', boncuk('boncuk_yildiz_n', b_yildiz, 6)),
         ('boncuk_kalp_n', boncuk('boncuk_kalp_n', b_kalp, 6)), ('boncuk_silindir_n', boncuk('boncuk_silindir_n', b_silindir, 14)), ('boncuk_elmas_n', boncuk('boncuk_elmas_n', b_elmas, 14)),
         ('tepsi', tepsi), ('goz', goz), ('raf', raf), ('aski', aski), ('makara', makaralar), ('dokuk', dokuk), ('toka', toka)] + [('panda_' + d, panda(d)) for d in ('bekle', 'dusun', 'mutlu')]

if __name__ == '__main__':
    calistir(ISLER)
