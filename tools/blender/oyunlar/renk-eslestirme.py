"""Renk Eşleştirme: Gökkuşağı Tepesi. Bulut Pamuk, rengi tartışmasız 24 nesne, kodla boyanan nötr parçalar (adı _n ile biten:
damla, balon, çiçek, kelebek, sepet, boya), kova, kâse, krem taş altlık, çayır (bkz. arac.py).

Nötr parçalar açık gridir; oyun onları açıklığına göre istenen renge çevirir (js/games/renk-eslestirme.js boya()): tek çizimden bütün renkler ve tonlar.
Dayanak noktası: yerde duranlarda tabanın ortası, havada duranlarda (balon, damla, Pamuk) resmin ortası.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

D = odunc('bilim-dedektifi')
Y = odunc('bilgi-yilani')
V = odunc('kelime-kurtarma')
PI2, S, COS = 2 * math.pi, math.sin, math.cos
KAT = 3.2
cek_ = D.nesne_cek


def sig(ad, boy=100, asili=False, donuk=0, egim=14, kat=KAT):
    POZ(cek_, 0.0 if ad in ('havuc', 'portakal', 'balkabagi') else -0.30)(ad, boy, asili=asili, kat=kat, egim=egim, donuk=donuk)


def POZ(f, e=-0.30):
    """Nesneler biraz kısık çekilir: renk ışıkta solmasın."""
    def g(*a, **k):
        v = bpy.context.scene.view_settings
        v.exposure = e
        try:
            f(*a, **k)
        finally:
            v.exposure = 0
    return g


def odunc_nesne(ad, f, **k):
    """Başka oyunun nesnesini bu oyunun boyuyla çeker."""
    def g():
        D.nesne_cek = lambda _ad, _boy=0, **q: POZ(cek_)(ad, 100, **{**q, 'kat': KAT, **k})
        try:
            f()
        finally:
            D.nesne_cek = cek_
    return g


def meyve(ad, f, mal=None):
    def g():
        if mal:
            mal()
        f(bos('m', C.KOK))
        for o in C.KOK.children_recursive:                         # yeşili ve çekirdeği küçült: meyvenin kendi rengi baskın kalsın
            if ad == 'cilek' and o.name.startswith('yaprak'):
                o.scale = [v * 0.70 for v in o.scale]
            if ad == 'cilek' and o.name.startswith('ck'):
                o.scale = [v * 0.75 for v in o.scale]
        sig(ad, egim=16)
    return g


KUR_ = lambda ad, z, x=0.0, y=0.0, eg=0.0: bos(ad, C.KOK, (x, y, z), (0, eg, 0))
SIYAH = lambda: malzeme('sy', '#2b1d3a', 0.14, kaplama=0.8)
PARLAK = lambda: malzeme('prl', '#ffffff', 0.2, isima=1.0)
yaprak_ = Y.yaprak_


def goz2(x, y, z, r, eb, bak=0.0):
    """Yalnız koyu parlak göz: beyaz ya da açık yüzde."""
    kure('goz', (x, y, z), (r * 0.80, r * 0.42, r), SIYAH(), eb, seg=30, hal=20)
    kure('isik', (x - r * 0.24 + bak, y - r * 0.40, z + r * 0.36), (r * 0.27, r * 0.10, r * 0.27), PARLAK(), eb, seg=14, hal=10)
    kure('isik', (x + r * 0.22 + bak, y - r * 0.40, z - r * 0.34), (r * 0.13, r * 0.08, r * 0.13), PARLAK(), eb, seg=12, hal=8)


# ---------------------------------------------------------------- nesneler
def domates():
    M_ = malzeme('domates', '#d8231f', 0.22, kaplama=0.8, r2='#ff5138', aralik=(-3, 3.2), sss=0.06)
    b = lambda x, y, z: (x * (1.10 + 0.035 * COS(5 * math.atan2(y, x))), y * 1.05, z * 0.80 - 0.20 * math.exp(-(math.hypot(x, y) / 0.34) ** 2) * (z > 0))
    kure('d', (0, 0, 0), 4.0, M_, C.KOK, sekil=b, seg=110, hal=70)
    for a in range(0, 360, 60):
        yaprak_(C.KOK, (0, 0, 2.55), 2.0, (-50, 6, a + 15), '#2f8f3a', '#74cf56')
    boru('sap', [(0, 0, 2.5), (0.08, 0, 3.2), (0.35, 0, 3.8)], (0.24, 0.2, 0.22), malzeme('dsap', '#4c9a3a', 0.7), C.KOK, n=10, seg=10)
    sig('domates', egim=18)


def havuc():
    M_ = malzeme('havuc', '#f56a04', 0.45, kaplama=0.35, r2='#ff8d1a', eksen='x', aralik=(-5, 4), sss=0.06)
    d = KUR_('h', 0, eg=-32)
    P = [(-5.6, 0.16), (-4.6, 0.62), (-2.6, 1.15), (0, 1.62), (2.2, 1.98), (3.4, 1.92), (4.1, 1.35), (4.3, 0.5)]
    boru('g', [(x, 0, 0.18 * S(x)) for x, _ in P], [r for _, r in P], M_, d, n=90, seg=44, kabart=lambda u, a: 1 + 0.030 * max(0, S(u * 60 + 2 * S(a))) ** 6)
    for i, (x, a) in enumerate(((-2.8, -70), (-0.9, -110), (1.2, -60), (2.4, -118), (0.1, -28))):
        r = 1.15 + (x + 2.6) * 0.17
        boru('c', [(x - 0.02, r * COS(math.radians(a + q)) * 1.01, -r * S(math.radians(a + q)) * -1.01) for q in (-16, 0, 16)], (0.03, 0.07, 0.03), malzeme('havucc', '#cf5506', 0.7), d, n=10, seg=8)
    for a, b, l in ((-40, 0, 1.7), (0, 10, 2.1), (38, -4, 1.7), (-16, -24, 1.6), (18, 24, 1.6)):
        q = math.radians(a)
        kure('yp', (4.1 + l * 0.5 * COS(q), S(math.radians(b)) * 0.8, l * 0.5 * S(q)), (l * 0.60, 0.30, 0.36), malzeme('hyp', '#4aa83a', 0.6, r2='#86d45a', eksen='x', aralik=(-1, 1)), d, rot=(0, -a, 0), seg=26, hal=16)
    sig('havuc', egim=10)


def balkabagi():
    M_ = malzeme('balkabak', '#f06a04', 0.42, kaplama=0.4, r2='#ff9018', nitelik='t', aralik=(0.05, 0.9), sss=0.05)
    n, hal, v, f, t = 160, 60, [], [], []
    for i in range(hal + 1):
        q = math.pi * i / hal
        for j in range(n):
            a = PI2 * j / n
            o = abs(COS(5 * a)) ** 0.55
            r = 4.3 * (S(q) ** 0.80) * (0.86 + 0.16 * o)
            v.append((r * COS(a), r * S(a), 3.15 * COS(q) * (1 - 0.0 * o) - 0.75 * math.exp(-(S(q) / 0.30) ** 2) * (1 if q < 1.57 else -0.6)))
            t.append(o)
    for i in range(hal):
        for j in range(n):
            f.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
    nesne('kabak', v, f, M_, C.KOK, nitelik={'t': t})
    boru('sap', [(0, 0, 2.2), (0.05, 0, 3.3), (0.5, 0, 4.2), (1.1, 0, 4.5)], (0.85, 0.52, 0.42, 0.50), malzeme('bsap', '#6f8f3a', 0.7), C.KOK, n=24, seg=16)
    sig('balkabagi', egim=18)


def muz():
    M_ = malzeme('muz', '#f4bd16', 0.45, kaplama=0.35, r2='#ffe04a', aralik=(-2.5, 2.8), sss=0.06)
    UC = malzeme('muzuc', '#6a4a1c', 0.7)
    for k, (dx, y, dz, eg, o) in enumerate(((0.5, 0.9, 0.55, 10, 0.94), (0, -0.5, 0, 0, 1.0))):
        d = KUR_('mz', dz, dx, y, eg)
        A_ = [math.radians(198 + 128 * i / 8) for i in range(9)]
        P = [(4.7 * o * COS(a), 0, 4.2 * o * S(a) + 3.0) for a in A_]
        R = [0.40, 0.86, 1.18, 1.32, 1.36, 1.32, 1.18, 0.86, 0.44]
        boru('m', P, R, M_, d, n=70, seg=40, kabart=lambda u, a: 1 + 0.05 * abs(COS(2.5 * a)) ** 3)
        boru('sap', [P[-1], (P[-1][0] + 0.45, 0, P[-1][2] + 0.75), (P[-1][0] + 0.55, 0, P[-1][2] + 1.45)], (0.44, 0.30, 0.34), malzeme('muzsap', '#d8a81a', 0.6), d, n=12, seg=14)
        kure('uc', (P[-1][0] + 0.56, 0, P[-1][2] + 1.5), (0.36, 0.36, 0.16), UC, d, seg=16, hal=10)
        kure('uc', (P[0][0] - 0.05, 0, P[0][2] + 0.16), (0.34, 0.34, 0.26), UC, d, seg=16, hal=10)
    sig('muz', egim=10)


def civciv():
    V.civciv(('#ffc813', '#ffe65c', 0), False, C.KOK)
    sig('civciv', egim=8)


def bezelye():
    K1, K2, T = malzeme('bez1', '#4fae3a', 0.4, kaplama=0.45, r2='#8ede62', aralik=(-1.6, 1.8), sss=0.06), malzeme('bez2', '#3c9434', 0.55), malzeme('bezt', '#74cf4a', 0.28, kaplama=0.7, r2='#b4f082', aralik=(-1.0, 1.2), sss=0.10)
    d = KUR_('b', 0, eg=-18)
    en = lambda x: max(0.0, 1 - (abs(x) / 5.9) ** 2.6)
    kab = lambda x: 0.07 * x * x
    kure('arka', (0, 0.35, 0), (5.7, 0.9, 1.9), K2, d, sekil=lambda x, y, z: (x, y, z * en(x * 5.7) ** 0.35 * 1.0 + kab(x * 5.7) / 1.9), seg=90, hal=40)
    for i, x in enumerate((-3.35, -1.75, 0, 1.75, 3.35)):
        r = (0.86, 1.08, 1.18, 1.08, 0.86)[i]
        kure('t', (x, -0.45, kab(x) + 0.18), r, T, d, seg=44, hal=30)
    # kabuğun iki dudağı: üstte ince, altta taneleri saran kalın kenar
    alt = [(x, -0.95 * en(x) ** 0.5, kab(x) - 1.20 * en(x) ** 0.6) for x in [-5.7 + 11.4 * i / 14 for i in range(15)]]
    ust = [(x, -0.10, kab(x) + 1.52 * en(x) ** 0.6) for x in [-5.7 + 11.4 * i / 14 for i in range(15)]]
    boru('alt', alt, [0.10 + 0.66 * en(p[0]) ** 0.7 for p in alt], K1, d, n=70, seg=26)
    boru('ust', ust, [0.10 + 0.30 * en(p[0]) ** 0.7 for p in ust], K1, d, n=70, seg=22)
    boru('sap', [(5.5, 0, kab(5.5)), (6.3, 0, kab(5.5) + 0.35), (6.9, 0, kab(5.5) + 1.0)], (0.26, 0.2, 0.24), K2, d, n=14, seg=12)
    sig('bezelye', egim=8)


def yabanmersini():
    M_ = malzeme('ymer', '#2456c8', 0.38, kaplama=0.45, r2='#5f97f5', aralik=(-1.8, 2.0), sss=0.05, gurultu=0.05, gurultu_olcek=1.6)
    T = malzeme('ymert', '#17398f', 0.6)
    for x, y, z, r, rx, rz in ((-1.95, 0.5, 0, 2.05, 30, 24), (2.05, 0.4, -0.05, 2.0, 34, -26), (0.05, -1.5, -0.15, 2.15, 44, 4), (0.1, 0.9, 2.5, 1.95, 22, -8)):
        b = bos('b', C.KOK, (x, y, z), (rx, 0, rz))
        kure('m', (0, 0, 0), r, M_, b, seg=60, hal=40, sekil=lambda a, c, e: (a, c, e * 0.94 - 0.16 * math.exp(-(math.hypot(a, c) / 0.30) ** 2) * (e > 0)))
        kure('ic', (0, 0, r * 0.78), (r * 0.30, r * 0.30, r * 0.05), T, b, seg=24, hal=8)
        for a in range(0, 360, 72):
            q = math.radians(a)
            kure('tac', (r * 0.36 * COS(q), r * 0.36 * S(q), r * 0.90), (r * 0.17, r * 0.12, r * 0.10), M_, b, rot=(0, -38, a), seg=16, hal=10)
    sig('yabanmersini', egim=12)


def mavikus():
    M1, M2, A_ = malzeme('ks', '#2a7fe0', 0.6, r2='#5fb0fb', aralik=(-2.6, 2.6), sss=0.10), malzeme('ks2', '#1c62bd', 0.6, sss=0.08), malzeme('ksa', '#a9d8ff', 0.65, sss=0.12)
    G = malzeme('ksg', '#ff9b26', 0.35, kaplama=0.5)
    b = C.KOK
    kure('govde', (0, 0, 0), (2.95, 2.75, 2.75), M1, b, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y, z), seg=70, hal=46)
    kure('gobek', (0, -0.62, -0.75), (2.15, 2.22, 1.85), A_, b, seg=56, hal=36)
    for s in (-1, 1):
        goz2(s * 1.12, -2.42, 0.78, 0.56, b)
        kure('allik', (s * 1.78, -2.06, 0.05), (0.34, 0.14, 0.24), malzeme('pmb', '#ff8fb4', 0.7), b, rot=(0, 0, s * 34), seg=18, hal=12)
        kure('kanat', (s * 2.75, -0.1, -0.25), (0.55, 1.35, 1.55), M2, b, rot=(0, s * 24, 0), sekil=lambda x, y, z: (x, y * (1 + 0.25 * z), z), seg=36, hal=24)
        for q in (-0.28, 0, 0.28):
            boru('parmak', [(s * 0.95, -0.7, -2.55), (s * 0.95 + q, -1.2, -2.85), (s * 0.95 + q * 1.9, -1.75, -2.92)], (0.17, 0.17, 0.13), G, b, n=10, seg=10)
    kure('gagaust', (0, -2.92, 0.16), (0.52, 0.72, 0.30), G, b, sekil=lambda x, y, z: (x * (1 - 0.6 * max(0, -y)), y, z), seg=26, hal=16)
    kure('gagaalt', (0, -2.80, -0.14), (0.40, 0.52, 0.20), malzeme('ksg2', '#e97f12', 0.4), b, sekil=lambda x, y, z: (x * (1 - 0.6 * max(0, -y)), y, z), seg=26, hal=16)
    for dx, h in ((-0.5, 0.8), (0.0, 1.25), (0.5, 0.75)):
        boru('tutam', [(dx * 0.6, -0.2, 2.5), (dx, -0.2, 2.6 + h * 0.6), (dx * 2.1, -0.3, 2.6 + h)], (0.32, 0.24, 0.05), M1, b, n=12, seg=12)
    sig('mavikus', egim=8)


def patlican():
    M_ = malzeme('patl', '#5e2aa6', 0.20, kaplama=0.9, r2='#9358dd', aralik=(-2.6, 2.4), sss=0.05)
    YS = malzeme('patly', '#4fa03c', 0.6, r2='#86cf5c', aralik=(-1, 1))
    d = KUR_('p', 0, eg=38)
    P = [(0.10, -1.9, 2.72), (0.08, -1.2, 2.55), (0.02, -0.4, 2.25), (-0.08, 0.4, 1.95), (-0.2, 1.2, 1.68), (-0.33, 2.0, 1.46), (-0.45, 2.7, 1.30), (-0.52, 3.1, 1.15)]
    kaynastir('g', [(a[0] + (b[0] - a[0]) * i / 5, 0, a[1] + (b[1] - a[1]) * i / 5, a[2] + (b[2] - a[2]) * i / 5) for a, b in zip(P, P[1:]) for i in range(5)] + [(-0.52, 0, 3.1, 1.15)], M_, d, aralik=0.09, yumusat=16, seg=48, hal=32)
    kure('kapak', (-0.55, 0, 3.35), (1.22, 1.22, 0.62), YS, d, rot=(0, -12, 0), seg=40, hal=24)
    for a in range(0, 360, 60):
        q = math.radians(a + 10)
        kure('uc', (-0.48 + 1.12 * COS(q), 1.12 * S(q), 2.95), (0.42, 0.26, 0.68), YS, d, rot=(0, -20, a + 10), seg=22, hal=14)
    boru('sap', [(-0.6, 0, 3.6), (-0.75, 0, 4.4), (-1.15, 0, 5.1)], (0.40, 0.30, 0.38), YS, d, n=14, seg=14)
    sig('patlican', egim=10)


def erik():
    M_ = malzeme('erik', '#6d2ba8', 0.30, kaplama=0.6, r2='#a866dd', aralik=(-3.0, 3.4), sss=0.08, gurultu=0.04, gurultu_olcek=1.2)

    def bicim(x, y, z):
        a = math.atan2(x + 0.12, -y)
        oy = 0.07 * math.exp(-(a / 0.16) ** 2) * (1 - 0.5 * max(0, -z))
        q = math.hypot(x, y)
        return (x * (1.0 - oy), y * (1 - oy), z * 1.05 - 0.16 * math.exp(-(q / 0.26) ** 2) * (z > 0))
    for x, y, z, r, rz in ((1.9, 1.7, 0.1, 2.75, -40), (-1.15, -0.6, 0, 3.15, 14)):
        b = bos('e', C.KOK, (x, y, z), (6, 0, rz))
        kure('e', (0, 0, 0), r, M_, b, sekil=bicim, seg=90, hal=60)
        boru('sap', [(0, 0, r * 0.86), (0.1, 0, r * 1.15), (0.45, 0, r * 1.42)], (0.17, 0.14, 0.18), malzeme('esap', '#7a4b2a', 0.8), b, n=12, seg=10)
    yaprak_(C.KOK, (-1.0, -0.6, 3.0), 2.2, (0, -20, 0))
    sig('erik', egim=14)


def balon_kur(mal, isik=True):
    armut = lambda x, y, z: (x * (1 - 0.20 * max(0, -z) ** 2), y * (1 - 0.20 * max(0, -z) ** 2), z if z > 0 else z * 1.10)
    kure('g', (0, 0, 0.12), (1.72, 1.72, 1.86), mal, C.KOK, sekil=armut, seg=72, hal=48)
    kure('dugum', (0, 0, -2.06), (0.26, 0.26, 0.20), mal, C.KOK, seg=24, hal=14)
    kure('agiz', (0, 0, -2.36), (0.42, 0.42, 0.24), mal, C.KOK, sekil=lambda x, y, z: (x * (0.62 - 0.38 * z), y * (0.62 - 0.38 * z), max(z, -0.4)), seg=28, hal=16)
    kure('isik', (-0.72, -1.36, 0.98), (0.26, 0.08, 0.42), PARLAK(), C.KOK, rot=(-30, 28, -24), seg=20, hal=12)


def balon():
    balon_kur(malzeme('balpembe', '#ff74ad', 0.14, kaplama=1.0, sss=0.12, r2='#ffa9cf', aralik=(-1.4, 1.7), isima=0.10))
    boru('ip', [(0, 0, -2.5), (0.16, 0, -2.9), (-0.10, 0, -3.3), (0.05, 0, -3.7)], (0.045, 0.045, 0.045, 0.04), malzeme('ip', '#c9587f', 0.8), C.KOK, n=24, seg=8)
    sig('balon', asili=True, egim=4)


def cicek_kur(tac, tac2, orta):
    """Yüzü bize dönük, dolgun altı yapraklı çiçek."""
    for i in range(6):
        a = math.radians(90 + 60 * i)
        kure('arka', (1.75 * COS(a + 0.52), 0.35, 1.75 * S(a + 0.52)), (1.05, 0.34, 1.35), tac2, C.KOK, rot=(0, -math.degrees(a + 0.52) + 90, 0), seg=36, hal=22)
    for i in range(6):
        a = math.radians(90 + 60 * i)
        kure('tac', (1.85 * COS(a), -0.10, 1.85 * S(a)), (1.12, 0.46, 1.50), tac, C.KOK, rot=(0, -math.degrees(a) + 90, 0), sekil=lambda x, y, z: (x, y - 0.25 * (1 - z * z), z), seg=44, hal=28)
    kure('orta', (0, -0.55, 0), (0.98, 0.55, 0.98), orta, C.KOK, seg=40, hal=26)


def cicek_():
    cicek_kur(malzeme('cp', '#ff7db2', 0.5, sss=0.15, r2='#ffb3d4', aralik=(-1.4, 1.4)), malzeme('cp2', '#f25c9a', 0.55, sss=0.1), malzeme('cpo', '#ffd1e6', 0.6, isima=0.10))
    sig('cicek', asili=True, egim=6)


def pamukseker():
    P1 = malzeme('psk', '#ff9ccb', 0.95, sss=0.25, r2='#ffc3e0', aralik=(-2.5, 3.0), gurultu=0.05, gurultu_olcek=1.4)
    rnd = random.Random(5)
    T = [(0, 0, 0.4, 2.7), (-1.9, 0, -0.1, 1.9), (1.9, 0, 0.0, 1.9), (0, 0, 2.5, 2.0), (-1.2, -0.2, 1.8, 1.8), (1.3, -0.2, 1.7, 1.8), (0.2, 0, 4.1, 1.05)]
    for i in range(46):
        a, z = rnd.uniform(0, PI2), rnd.uniform(-0.75, 0.95)
        q = math.sqrt(1 - z * z)
        T.append((3.15 * q * COS(a) * (1 - 0.18 * z), 2.2 * q * S(a), 1.0 + 2.9 * z, rnd.uniform(0.62, 0.95)))
    kaynastir('ps', T, P1, C.KOK, aralik=0.12, yumusat=2, seg=16, hal=10)
    boru('kulah', [(0, 0, -5.9), (0, 0, -3.6), (0, 0, -1.4)], (0.10, 0.62, 1.12), malzeme('kulah', '#fff3f8', 0.8, r2='#ffd0e4', aralik=(-6, -1)), C.KOK, n=24, seg=36)
    sig('pamukseker', asili=True, egim=6)


def findik():
    M_ = malzeme('findik', '#7d451d', 0.38, kaplama=0.45, r2='#b8763a', aralik=(-2.0, 2.6), sss=0.04, gurultu=0.06, gurultu_olcek=0.9)
    A_ = malzeme('findika', '#c79a63', 0.8, gurultu=0.08, gurultu_olcek=2.2)
    for x, y, z, r, eg, rx in ((1.95, 1.4, 0.0, 2.3, 26, 8), (-1.0, -0.5, 0.05, 2.75, -14, 12)):
        b = bos('f', C.KOK, (x, y, z), (rx, eg, 0))
        kure('g', (0, 0, 0), r, M_, b, sekil=lambda a, c, e: (a * (1 - 0.16 * max(0, e) ** 2), c * (1 - 0.16 * max(0, e) ** 2), e * (1.10 if e > 0 else 0.94) + 0.10 * math.exp(-(math.hypot(a, c) / 0.16) ** 2) * (e > 0)), seg=70, hal=46)
        kure('alt', (0, 0, -r * 0.42), (r * 0.985, r * 0.985, r * 0.58), A_, b, sekil=lambda a, c, e: (a, c, min(e, 0.10 + 0.05 * S(9 * math.atan2(c, a)))), seg=70, hal=34)
        for i in range(9):
            q = math.radians(-160 + 17.5 * i)
            boru('cz', [(r * 1.004 * COS(q) * COS(t), r * 1.004 * S(q) * COS(t), r * 1.03 * S(t)) for t in (0.0, 0.35, 0.7, 1.0)], (0.02, 0.035, 0.03, 0.01), malzeme('findikc', '#66340f', 0.7), b, n=14, seg=6)
    sig('findik', egim=12)


def ayicik():
    K1, K2, K3 = malzeme('ay', '#8a4f24', 0.85, sss=0.10, r2='#a9683a', aralik=(-3, 4), gurultu=0.05, gurultu_olcek=1.4), malzeme('ay2', '#b98452', 0.85, sss=0.12), malzeme('ay3', '#74401b', 0.85)
    b = C.KOK
    kure('govde', (0, 0.1, -1.25), (2.05, 1.75, 2.15), K1, b, seg=56, hal=38)
    kure('gobek', (0, -0.62, -1.35), (1.30, 1.16, 1.40), K2, b, seg=44, hal=28)
    kure('kafa', (0, -0.15, 2.05), (2.15, 1.85, 1.90), K1, b, seg=60, hal=40)
    kure('burunluk', (0, -1.70, 1.62), (0.92, 0.66, 0.70), K2, b, seg=40, hal=26)
    kure('burun', (0, -2.30, 1.90), (0.34, 0.20, 0.24), SIYAH(), b, seg=22, hal=14)
    boru('agiz', [(-0.36, -2.18, 1.36), (-0.14, -2.30, 1.26), (0, -2.32, 1.42), (0.14, -2.30, 1.26), (0.36, -2.18, 1.36)], (0.05, 0.06, 0.06, 0.06, 0.05), SIYAH(), b, n=22, seg=8)
    for s in (-1, 1):
        kure('kulak', (s * 1.62, 0.1, 3.52), (0.82, 0.50, 0.82), K1, b, seg=34, hal=22)
        kure('kic', (s * 1.62, -0.28, 3.50), (0.48, 0.30, 0.48), K3, b, seg=26, hal=16)
        goz2(s * 0.86, -1.72, 2.42, 0.36, b)
        kure('kol', (s * 2.10, -0.55, -0.75), (0.72, 0.82, 1.45), K1, b, rot=(-22, s * 32, 0), seg=36, hal=24)
        kure('bacak', (s * 1.55, -1.65, -2.75), (0.98, 1.35, 0.92), K1, b, rot=(0, 0, s * 20), seg=40, hal=26)
        kure('taban', (s * 1.92, -2.78, -2.70), (0.62, 0.20, 0.62), K2, b, rot=(0, 0, s * 20), seg=28, hal=16)
    sig('ayicik', egim=8)


def kozalak():
    M2, kk = malzeme('koz2', '#512a10', 0.9), KUR_('kz', 0, eg=16)
    kure('ic', (0, 0, 0), (2.0, 2.0, 3.6), M2, kk, seg=40, hal=30)
    n = 88
    for i in range(n):
        u = (i + 0.5) / n
        z = -3.7 + 7.5 * u
        r = 2.55 * (S(math.pi * min(1, u * 0.86 + 0.13)) ** 0.62)
        a = math.radians(137.5 * i)
        b = bos('p', kk, (r * 0.72 * COS(a), r * 0.72 * S(a), z), (0, 0, math.degrees(a)))
        o = 0.55 + 0.75 * S(math.pi * min(1, u * 0.8 + 0.16))
        kure('pul', (0.42 * o, 0, 0), (0.95 * o, 0.92 * o, 0.30 * o), malzeme('kozp', '#7a4722', 0.7, kaplama=0.15, r2='#b67c47', eksen='x', aralik=(-0.6, 1.0)), b, rot=(0, -28 - 34 * u, 0), seg=22, hal=12)
    boru('sap', [(0, 0, 3.6), (0.05, 0, 4.4)], (0.35, 0.42), M2, kk, n=8, seg=12)
    sig('kozalak', egim=10)


# ---------------------------------------------------------------- nötr parçalar (kod boyar)
NOTR = lambda ad='n', p=0.4, k=0.4, r='#c9c9c9', r2=None, ar=(-2, 2): malzeme('notr' + ad, r, p, kaplama=k, r2=r2, aralik=ar, sss=0.0)


def balon_n():
    balon_kur(NOTR('bl', 0.14, 1.0, '#c4c4c4', '#d6d6d6', (-1.4, 1.7)))
    boru('ip', [(0, 0, -2.5), (0.16, 0, -2.9), (-0.10, 0, -3.3), (0.05, 0, -3.7)], (0.045, 0.045, 0.045, 0.04), NOTR('ip', 0.8, 0, '#a0a0a0'), C.KOK, n=24, seg=8)
    sig('balon_n', asili=True, egim=4)


def cicek_n():
    cicek_kur(NOTR('c1', 0.5, 0.1, '#c2c2c2', '#d4d4d4', (-1.4, 1.4)), NOTR('c2', 0.55, 0, '#a8a8a8'), NOTR('c3', 0.6, 0, '#e8e8e8'))
    sig('cicek_n', asili=True, egim=6)


def kelebek_n():
    K1, K2, G = NOTR('k1', 0.45, 0.3), NOTR('k2', 0.5, 0.1, '#ececec'), NOTR('k3', 0.5, 0.2, '#8a8a8a')
    for s in (-1, 1):
        b = bos('kn', C.KOK, (s * 0.25, 0, 0), (0, 0, s * -14))
        kure('ust', (s * 2.15, 0, 1.55), (2.15, 0.34, 1.90), K1, b, rot=(0, s * -34, 0), sekil=lambda x, y, z, s=s: (x, y, z * (0.80 + 0.34 * x * s)), seg=50, hal=32)
        kure('alt', (s * 1.55, 0.05, -1.45), (1.55, 0.30, 1.40), K1, b, rot=(0, s * 34, 0), sekil=lambda x, y, z, s=s: (x, y, z * (0.86 + 0.20 * x * s)), seg=44, hal=28)
        kure('b1', (s * 2.55, -0.30, 1.90), (0.82, 0.12, 0.74), K2, b, rot=(0, s * -34, 0), seg=28, hal=16)
        kure('b2', (s * 1.75, -0.24, -1.62), (0.58, 0.12, 0.52), K2, b, seg=24, hal=14)
        boru('anten', [(s * 0.12, -0.2, 2.3), (s * 0.45, -0.2, 3.2), (s * 1.05, -0.2, 3.7)], (0.07, 0.06, 0.06), G, C.KOK, n=14, seg=8)
        kure('top', (s * 1.10, -0.2, 3.72), 0.18, G, C.KOK, seg=14, hal=10)
    boru('govde', [(0, -0.12, -2.4), (0, -0.2, -0.8), (0, -0.2, 1.0), (0, -0.2, 2.1)], (0.18, 0.40, 0.44, 0.50), G, C.KOK, n=30, seg=22)
    sig('kelebek_n', asili=True, egim=6)


def damla_n():
    P = [(3.9 * S(t) * S(t / 2) ** 1.35, 4.2 * COS(t)) for t in [math.pi * i / 60 for i in range(61)]]
    D.torna('d', P[::-1], NOTR('dm', 0.12, 1.0, '#c6c6c6', '#d6d6d6', (-4, 4)), n=80)
    kure('isik', (-1.30, -2.55, -0.9), (0.40, 0.14, 0.85), PARLAK(), C.KOK, rot=(0, 26, -24), seg=20, hal=12)
    sig('damla_n', 90, asili=True, egim=4)


SRX, SRY, SH, SN = 5.4, 3.5, 5.0, 8


def sepet(on):
    """Hasır sepet iki yarım: nesneler ikisinin arasına girer."""
    ad = 'sepet_on_n' if on else 'sepet_arka_n'

    def f():
        M1, M2, KE = NOTR('s1', 0.7, 0.1, '#c8c8c8'), NOTR('s2', 0.7, 0.1, '#b2b2b2'), NOTR('s3', 0.55, 0.2, '#dcdcdc')
        a0, a1 = (180, 360) if on else (0, 180)
        cap = lambda z: 0.80 + 0.20 * (z / SH) ** 0.8
        AA = [math.radians(a0 + (a1 - a0) * i / 60) for i in range(61)]
        for i in range(SN):
            z = 0.35 + (SH - 0.6) * i / (SN - 1)
            q = cap(z)
            w = lambda a, i=i: 1 + 0.030 * COS(13 * a + (math.pi if i % 2 else 0))
            boru('orgu', [(SRX * q * w(a) * COS(a), SRY * q * w(a) * S(a), z) for a in AA], [0.36] * 61, M1 if i % 2 else M2, C.KOK, n=180, seg=12)
        boru('kenar', [(SRX * 1.02 * COS(a), SRY * 1.02 * S(a), SH + 0.1 + 0.10 * S(22 * a)) for a in AA], [0.52] * 61, KE, C.KOK, n=180, seg=14)
        boru('taban', [(SRX * 0.82 * COS(a), SRY * 0.82 * S(a), 0.1) for a in AA], [0.42] * 61, KE, C.KOK, n=120, seg=12)
        if not on:
            v = [(SRX * 0.97 * cap(z) * COS(a), SRY * 0.97 * cap(z) * S(a), z) for z in (0.2, SH) for a in AA]
            nesne('ic', v, [(i, i + 1, 61 + i + 1, 61 + i) for i in range(60)], NOTR('s4', 0.9, 0, '#8c8c8c'), C.KOK)
            v = [(SRX * 0.80 * COS(PI2 * i / 60), SRY * 0.80 * S(PI2 * i / 60), 0.25) for i in range(60)]
            nesne('dip', v, [tuple(range(60))], NOTR('s5', 0.9, 0, '#7a7a7a'), C.KOK)
            boru('kulp', [(SRX * 1.0 * COS(a), 0, SH + 5.6 * S(a) ** 0.85) for a in [math.pi * i / 24 for i in range(25)]], [0.44] * 25, KE, C.KOK, n=90, seg=16, kabart=lambda u, a: 1 + 0.10 * S(u * 130 + 2 * a))
        cekim(ad, 122, 128, 61, 116, KAT, 18)
    return f


def kova(ad, r, h, boya, kulp, w, hh):
    """Boya kabı ve içindeki boya ayrı çekilir: boya (nötr) kabın ağzını örter, önden iki damla sarkar."""
    def f():
        ZN, ZN2 = malzeme('cinko', '#c3d0de', 0.32, kaplama=0.4, r2='#e6eef6', aralik=(-0.5, h), metal=0.15), malzeme('cinko2', '#9fb0c2', 0.4, kaplama=0.3)
        if not boya:
            D.torna('g', [(r * 0.72, 0), (r * 0.76, 0.12), (r * 0.98, h - 0.4), (r, h), (r * 0.93, h), (r * 0.90, h - 0.3)], ZN, n=80)
            for z, q in ((h - 0.02, 1.0), (h * 0.30, 0.835), (0.18, 0.745)):
                boru('cem', [(r * q * COS(PI2 * i / 48), r * q * S(PI2 * i / 48), z) for i in range(49)], [0.26 if z > h - 1 else 0.17] * 49, ZN2 if z < h - 1 else ZN, C.KOK, n=120, seg=12)
            for s in (-1, 1):
                kure('mil', (s * r * 1.0, -0.2, h - 0.9), (0.36, 0.42, 0.42), ZN2, C.KOK, seg=22, hal=14)
            if kulp:
                boru('kulp', [(r * 1.06 * COS(a), 0.6 + 1.6 * S(a), h - 0.8 + 4.6 * S(a)) for a in [math.pi * i / 20 for i in range(21)]], [0.17] * 21, ZN2, C.KOK, n=80, seg=12)
        else:
            B1 = NOTR('by', 0.22, 0.6, '#a2a2a2')
            du = lambda z: r * (0.76 + 0.225 * min(1, z / h))       # kabın dış duvarı
            K_ = [(0, 0, h - 0.16, r * 0.90, r * 0.90, 0.34)]
            for i in range(27):                                    # ağızdan taşan kalın kenar, yalnız önde
                a = math.radians(-158 + 136 * i / 26)
                K_.append((r * 0.985 * COS(a), r * 0.985 * S(a), h + 0.02, 0.46 + 0.10 * S(i * 1.7)))
            for a, u, q in ((-139, 0.20, 0.52), (-113, 0.46, 0.66), (-88, 0.24, 0.50), (-64, 0.36, 0.60), (-41, 0.15, 0.48)):
                c_, s_, n = COS(math.radians(a)), S(math.radians(a)), max(3, round(u * h / 0.22))
                for i in range(n + 1):
                    t = i / n
                    z = h - u * h * t
                    K_.append(((du(z) + 0.05) * c_, (du(z) + 0.05) * s_, z, q * (1.25 - 0.55 * S(math.pi * min(1, t * 1.05)) ** 0.8 if t < 0.55 else 0.72 + 0.42 * (t - 0.55) / 0.45)))
            kaynastir('boya', K_, B1, C.KOK, aralik=0.085, yumusat=5, seg=22, hal=14)
        cekim(ad, w, hh, w / 2, hh - 8 - r * 3.6, KAT, 28)
    return f


def altlik():
    M_ = malzeme('altlik', '#d9c8a8', 0.85, gurultu=0.035, gurultu_olcek=0.9)
    D.torna('a', [(0, 0), (5.4, 0), (5.9, 0.35), (6.0, 0.8), (5.75, 1.18), (5.2, 1.3), (0, 1.3)], M_, n=72, sik=6, kabart=lambda u, a: 1 + 0.018 * S(3 * a) + 0.012 * S(7 * a + 1))
    cekim('altlik', 128, 66, 64, 38, 2.6, 22)


# ---------------------------------------------------------------- bulut Pamuk
def pamuk_yuz(poz):
    b = C.KOK
    AG = malzeme('agizic', '#a8324e', 0.6)
    y0 = -4.05
    kur = {'bekle': (0.0, 0.0), 'sevin': (0, 0), 'dusun': (0.16, 0.12)}[poz]
    for s in (-1, 1):
        if poz == 'sevin':
            boru('goz', [(s * 2.05 + dx, y0 + 0.10 * abs(dx), 2.35 + dz) for dx, dz in ((-0.95, -0.42), (-0.5, 0.36), (0, 0.62), (0.5, 0.36), (0.95, -0.42))], (0.16, 0.24, 0.27, 0.24, 0.16), SIYAH(), b, n=26, seg=14)
        else:
            goz2(s * 2.05 + kur[0], y0 - 0.02, 2.40 + kur[1], 1.02, b, bak=kur[0])
        kure('allik', (s * 3.55, y0 + 0.42, 1.05), (0.80, 0.22, 0.50), malzeme('pml', '#ffb0c8', 0.8, isima=0.10), b, rot=(0, 0, s * 18), seg=24, hal=14)
    if poz == 'sevin':
        kure('agiz', (0, y0 - 0.02, 1.02), (0.98, 0.34, 0.86), AG, b, sekil=lambda x, y, z: (x, y, min(z, 0.18)), seg=36, hal=24)
        kure('dil', (0, y0 - 0.26, 0.56), (0.56, 0.16, 0.34), malzeme('dil', '#ff8aa0', 0.5), b, seg=22, hal=14)
    elif poz == 'dusun':
        kure('agiz', (0.35, y0 - 0.12, 0.98), (0.34, 0.20, 0.38), AG, b, seg=24, hal=16)
    else:
        boru('agiz', [(-0.78, y0 - 0.02, 1.25), (-0.40, y0 - 0.12, 0.93), (0.40, y0 - 0.12, 0.93), (0.78, y0 - 0.02, 1.25)], (0.10, 0.15, 0.15, 0.10), SIYAH(), b, n=24, seg=12)


def pamuk(poz):
    def f():
        B_ = malzeme('pmk', '#cfe2f7', 0.92, r2='#ffffff', aralik=(-6.5, 1.5), sss=0.25, isima=0.10)
        T = [(0, 0, 0.2, 5.6, 3.9, 5.0), (-4.9, 0.2, -1.5, 3.1, 2.8, 2.9), (4.9, 0.2, -1.5, 3.1, 2.8, 2.9), (-3.5, 0.2, 3.0, 2.8, 2.6, 2.7), (3.4, 0.2, 3.2, 2.9, 2.6, 2.8), (0, 0.1, 4.7, 3.3, 2.9, 2.6), (-2.6, -0.2, -3.7, 2.7, 2.6, 2.2), (2.6, -0.2, -3.7, 2.7, 2.6, 2.2), (0, 0, -3.9, 2.9, 2.8, 2.3)]
        kaynastir('govde', T, B_, C.KOK, aralik=0.13, yumusat=8, seg=36, hal=24)
        boru('bukle', [(0.2, 0, 6.6), (0.9, -0.1, 8.0), (2.1, -0.1, 8.4), (2.5, -0.1, 7.5), (1.8, -0.1, 7.2)], (1.15, 0.85, 0.62, 0.45, 0.30), B_, C.KOK, n=40, seg=24)
        for s in (-1, 1):                                          # tombul kollar
            if poz == 'sevin':
                P, R = [(s * 6.6, -1.2, -0.6), (s * 8.2, -1.6, 1.4), (s * 8.7, -1.7, 3.6)], (1.35, 1.15, 1.25)
            elif poz == 'dusun' and s > 0:
                P, R = [(6.4, -1.6, -1.6), (5.6, -4.2, -1.9), (3.1, -4.9, -0.35)], (1.35, 1.05, 1.10)
            else:
                P, R = [(s * 6.6, -1.2, -1.4), (s * 8.2, -1.9, -2.0), (s * 9.0, -2.2, -0.9)], (1.35, 1.10, 1.15)
            boru('kol', P, R, B_, C.KOK, n=30, seg=26)
            kure('el', P[-1], (R[-1] * 1.05,) * 3, B_, C.KOK, seg=30, hal=20)
        pamuk_yuz(poz)
        cekim('pamuk_' + poz, 208, 176, 104, 92, 2.6, 6)
    return f


def bulut_():
    kaynastir('b', [(-4.2, 0, 0.2, 1.9), (-1.9, 0, 1.2, 2.5), (1.3, 0, 1.6, 2.9), (4.1, 0, 0.4, 2.0), (0, 0, -0.1, 5.0, 2.0, 1.5), (5.9, 0, -0.2, 1.2), (-5.9, 0, -0.3, 1.1)],
              malzeme('blt', '#d8e8f8', 0.95, r2='#ffffff', aralik=(-1.8, 2.0), sss=0.2, isima=0.12), C.KOK, aralik=0.12, yumusat=7, seg=30, hal=20)
    cekim('bulut', 160, 76, 80, 50, 1.8, 6)


# ---------------------------------------------------------------- çayır (gökyüzü saydam: arkasından gökkuşağı geçer)
def tepe(ad, G, H, kat, sirt, agaclar, tarh):
    """G × H px; ön tepenin sırtı karenin üstünden ~%22 aşağıda. Orta düz ve boş: nesneler orada durur."""
    def f():
        rnd = random.Random(7)
        g, h = G / 10, H / 10
        EGT = 10
        YS = [malzeme(f'cy{i}', a, 0.95, r2=b, aralik=ar, gurultu=0.03, gurultu_olcek=0.10) for i, (a, b, ar) in enumerate((('#a3d38c', '#c3e6a8', (-0.2, 1.0)), ('#8ac873', '#a9da8b', (-0.2, 1.0)), ('#7cbf5e', '#a4d67f', (-0.1, 1.0))))]
        t = h * sirt                                              # ön sırtın yüksekliği
        ust = lambda q, y: h * q - y * math.tan(math.radians(EGT))   # arkadaki tepenin doruğu karede h * q'da görünsün

        def arka(x, q, y, gx, rz, m):
            kure('tepe', (g * x, y, ust(q, y) - rz), (g * gx, 14, rz), YS[m], C.KOK, seg=90, hal=50)

            def agac(u, b, k):
                kk = bos('uzakagac', C.KOK, (g * (x + gx * u), y - 13.5 * math.sqrt(1 - u * u), ust(q, y) - rz + rz * math.sqrt(1 - u * u) - 1.2))
                kk.scale = (b,) * 3
                eski, C.KOK = C.KOK, kk
                yaprakli('#5fb457', '#a5dc78', '#9a6a43', '#c08c5c', tohum=20 + k)
                C.KOK = eski
            return agac
        s0 = sirt + 0.0
        a1, a2 = arka(-0.16, s0 + 0.115, 74, 0.34, 13, 0), arka(0.34, s0 + 0.145, 72, 0.36, 15, 0)
        a3, a4 = arka(-0.48, s0 + 0.090, 46, 0.34, 15, 1), arka(0.50, s0 + 0.065, 44, 0.30, 14, 1)
        for f_, u, b, k in ((a1, 0.05, 0.42, 0), (a1, 0.22, 0.34, 1), (a2, -0.18, 0.44, 2), (a2, -0.32, 0.34, 3), (a3, 0.42, 0.62, 4), (a4, -0.40, 0.58, 5)):
            f_(u, b, k)
        kure('on', (0, 0, -h * 0.5), (g * 0.95, 24, t + h * 0.5), YS[2], C.KOK, seg=160, hal=100)

        def yuz(x, z):                                            # ön tepenin yüzünde, (x, z)'de y
            q = 1 - (x / (g * 0.95)) ** 2 - ((z + h * 0.5) / (t + h * 0.5)) ** 2
            return -24 * math.sqrt(max(0.0, q))
        for x, z, b, k in agaclar:
            kk = bos('ag', C.KOK, (x * g, (yuz(x * g, z * h) if z * h < t - 1 else 20), z * h - 1.0))
            kk.scale = (b,) * 3
            eski = C.KOK
            C.KOK = kk
            yaprakli(*(('#4fae4e', '#9adb68', '#9a6a43', '#c08c5c'), ('#5fb650', '#b4e272', '#9a6a43', '#c08c5c'))[k % 2], tohum=3 + k)
            C.KOK = eski
        for x, z, b, k in tarh:
            y = yuz(x * g, z * h)
            kk = bos('cl', C.KOK, (x * g, y - 0.6, z * h - 0.5))
            kk.scale = (b,) * 3
            eski = C.KOK
            C.KOK = kk
            cali('#4a9f46', '#8fd460', 5 + k)
            C.KOK = eski
        CR = ('#ffffff', '#ffd84a', '#ff9ec4', '#b99aff', '#ffb066')
        for i in range(64):                                       # kır çiçekleri kenarlarda sık, ortada yok
            x, z = rnd.uniform(-0.5, 0.5) * g, rnd.uniform(0.02, sirt - 0.04) * h
            if abs(x) < g * 0.38:
                continue
            cicek(x, yuz(x, z) - 0.4, z, CR[i % 5], rnd.uniform(2.2, 3.4), boy=0.5)
        for s_ in (-1, 1):                                        # ön köşelerde iri çiçek öbeği
            for i in range(9):
                x, z = s_ * (0.5 - rnd.uniform(0.005, 0.085)) * g, rnd.uniform(0.0, 0.10) * h
                cicek(x, yuz(x, z) - 2.5 - z * 0.1, z - 1.5, CR[(i + (s_ > 0)) % 5], rnd.uniform(5.0, 7.0), boy=0.55)
        for i in range(26):                                       # ot öbekleri yalnız yanlarda: ortada nesneler durur, benek gibi görünmesin
            x, z = rnd.choice((-1, 1)) * rnd.uniform(0.30, 0.5) * g, rnd.uniform(0.05, sirt - 0.05) * h
            for _ in range(rnd.randint(3, 5)):
                xx, zz = x + rnd.uniform(-1.6, 1.6), z + rnd.uniform(-0.5, 0.5)
                ot(xx, yuz(xx, zz) - 0.2, zz, malzeme('otc', '#8fcf6e', 0.9), boy=rnd.uniform(1.0, 1.7), n=4, rnd=rnd)
        geri = isik_ayari(0.92, 0.9, 0.35, 1.05)
        cekim(ad, G, H, G / 2, H, kat, EGT)
        geri()
    return f


calistir([
    ('elma', meyve('elma', Y.elma)), ('cilek', meyve('cilek', Y.cilek, lambda: malzeme('cilek', '#d8101a', 0.34, kaplama=0.4, r2='#ff3a34', aralik=(-4, 3.4), sss=0.05))), ('domates', domates),
    ('havuc', havuc), ('portakal', meyve('portakal', Y.portakal, lambda: malzeme('portakal', '#f56a02', 0.45, kaplama=0.35, r2='#ff8f14', aralik=(-3, 3.8), sss=0.05, gurultu=0.04, gurultu_olcek=5))), ('balkabagi', balkabagi),
    ('limon', meyve('limon', Y.limon)), ('muz', muz),
    ('civciv', civciv), ('bezelye', bezelye), ('kurbaga', odunc_nesne('kurbaga', lambda: (malzeme('kurba', '#cfeaa2', 0.5, sss=0.1), D.kurbaga()))),
    ('balina', odunc_nesne('balina', lambda: (malzeme('balk', '#b9dafa', 0.5, kaplama=0.3), D.balina()))), ('yabanmersini', yabanmersini), ('mavikus', mavikus),
    ('uzum', meyve('uzum', Y.uzum, lambda: malzeme('uzum', '#6528ad', 0.22, kaplama=0.8, r2='#a263e6', aralik=(-1.4, 1.4), sss=0.10))), ('patlican', patlican), ('erik', erik),
    ('cicek', cicek_), ('pamukseker', pamukseker), ('balon', balon),
    ('findik', findik), ('ayicik', ayicik), ('kozalak', kozalak),
    ('balon_n', balon_n), ('cicek_n', cicek_n), ('kelebek_n', kelebek_n), ('damla_n', damla_n),
    ('sepet_arka_n', sepet(False)), ('sepet_on_n', sepet(True)),
    ('kova', kova('kova', 3.6, 6.0, False, True, 96, 124)), ('kova_boya_n', kova('kova_boya_n', 3.6, 6.0, True, True, 96, 124)),
    ('kase', kova('kase', 6.2, 5.2, False, False, 146, 120)), ('kase_boya_n', kova('kase_boya_n', 6.2, 5.2, True, False, 146, 120)),
    ('altlik', altlik), ('bulut', bulut_),
    *((f'pamuk_{p}', pamuk(p)) for p in ('bekle', 'sevin', 'dusun')),
    ('tepe', tepe('tepe', 1536, 500, 1.1, 0.74, ((-0.42, 0.60, 1.45, 0), (0.42, 0.62, 1.6, 1), (-0.335, 0.70, 0.85, 1)), ((-0.475, 0.40, 1.5, 0), (0.475, 0.36, 1.6, 1)))),
    ('tepe_dik', tepe('tepe_dik', 900, 1250, 1.0, 0.78, ((-0.32, 0.755, 1.2, 0), (0.33, 0.75, 1.35, 1)), ((-0.40, 0.60, 1.3, 0), (0.41, 0.55, 1.4, 1), (-0.42, 0.30, 1.4, 2), (0.42, 0.22, 1.4, 3)))),
])
