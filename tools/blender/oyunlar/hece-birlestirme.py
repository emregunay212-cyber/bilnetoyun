"""Hece Birleştirme: Hece Köprüsü. Kirpi (sarı çizmeli, mercan atkılı), hece tahtası, köprü direği, iki dere kıyısı, uzak tepeler,
söğüt, saz, nilüfer, asılı tabela ve kitaplıkta olmayan altı sözcük resmi (bkz. arac.py).

Dünya: x karşıya geçiş yönü, y derinlik. Sıfır noktası kıyının ucu: köprünün başladığı, Kirpi'nin yürüdüğü çizgi.
Öteki sözcük resimleri sitenin eski çizimleridir; hangisinin nereden geldiği paket/hece-birlestirme.json "alinan" bölümünde yazar.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

D = odunc('bilim-dedektifi')
PI2, S, COS = 2 * math.pi, math.sin, math.cos
SIYAH = lambda: malzeme('siyah', '#2b2233', 0.18, kaplama=0.8)
BEYAZ = lambda: malzeme('beyazg', '#ffffff', 0.3, isima=0.45)

# ---------------------------------------------------------------- Kirpi
DON = -52                       # yüzü sağa (gidiş yönüne) bakar, iki gözü de görünür
KG, KY, KAX, KAY = 128, 128, 62, 118


def poz(**k):
    """a_l / a_r: ayak (ileri, yukarı, eğim); e_l / e_r: el (ileri, yan, yukarı). l: bize yakın taraf."""
    p = dict(kalca=0.0, egil=0.0, ezil=1.0, bas=0.0, a_l=(0.25, 0, 0), a_r=(-0.15, 0, 0), e_l=(1.25, 1.75, 2.15), e_r=(1.35, 1.55, 2.2),
             goz='acik', agiz='gulus', bak=(0.0, 0.0), diken=0.0, atki=0.0)
    p.update(k)
    return p


POZLAR = {
    'bekle': poz(),
    'kirp': poz(goz='kirp', ezil=0.985),
    'yuru_0': poz(kalca=0.12, egil=5, a_l=(1.0, 0.05, 20), a_r=(-1.0, 0.12, -30), e_l=(0.35, 1.9, 2.0), e_r=(2.0, 1.5, 2.6), atki=0.5),
    'yuru_1': poz(kalca=0.32, egil=4, a_l=(0.15, 0.0, 0), a_r=(0.0, 0.85, -24), e_l=(1.0, 1.95, 2.0), e_r=(1.4, 1.6, 2.2), diken=2, atki=0.8),
    'yuru_2': poz(kalca=0.12, egil=5, a_l=(-1.0, 0.12, -30), a_r=(1.0, 0.05, 20), e_l=(1.9, 1.7, 2.6), e_r=(0.4, 1.6, 2.0), atki=0.5),
    'yuru_3': poz(kalca=0.32, egil=4, a_l=(0.0, 0.85, -24), a_r=(0.15, 0.0, 0), e_l=(1.3, 1.95, 2.2), e_r=(1.1, 1.6, 2.1), diken=2, atki=0.8),
    'zipla': poz(kalca=1.0, egil=3, ezil=1.05, a_l=(0.75, 0.85, 14), a_r=(-0.35, 1.15, -24), e_l=(0.7, 2.6, 4.1), e_r=(1.7, 2.3, 4.2), agiz='acik', diken=6, atki=1.4),
    'sevin': poz(kalca=0.25, ezil=1.04, a_l=(0.35, 0.18, -8), a_r=(-0.2, 0.18, -8), e_l=(0.55, 2.7, 5.0), e_r=(1.1, 2.6, 5.1), goz='mutlu', agiz='acik', diken=4, atki=0.9),
    'dusun': poz(ezil=0.97, bas=-7, e_l=(2.3, 0.75, 3.35), e_r=(1.1, 1.7, 1.7), agiz='kucuk', bak=(0.0, 0.30)),
}


def kirpi(p):
    KURK = malzeme('kkurk', '#f3c98f', 0.7, sss=0.14, r2='#ffe3b8', aralik=(-2.0, 2.2))
    KREM = malzeme('kkrem', '#fff2da', 0.7, sss=0.14)
    SIRT = malzeme('ksirt', '#5a3520', 0.8)
    DIKEN = malzeme('kdiken', '#6a3d22', 0.62, r2='#d79a5c', nitelik='t', aralik=(0.42, 1.0))
    CIZME = malzeme('kcizme', '#ffc22e', 0.28, kaplama=0.7, r2='#ffd964', aralik=(-0.6, 0.9))
    TABAN = malzeme('ktaban', '#e08a16', 0.5)
    ATKI, ATKI2 = malzeme('katki', '#f4584e', 0.75), malzeme('katki2', '#d93f3c', 0.75)
    KULAK = malzeme('kkulak', '#c98350', 0.7, sss=0.1)
    PEMBE = malzeme('kpembe', '#ff9d92', 0.7, sss=0.2)
    AGIZ, DIL = malzeme('kagiz', '#8d2f2b', 0.5), malzeme('kdil', '#ff8f8f', 0.45)

    kok = bos('kirpi', C.KOK, rot=(0, 0, DON))
    ez, yay = p['ezil'], 1 / math.sqrt(p['ezil'])
    gov = bos('gov', kok, (0, 0, p['kalca']), (0, p['egil'], 0))
    gov.scale = (yay, yay, ez)
    # gövde: tombul yumurta; önü krem
    kure('govde', (0, 0, 2.35), (1.72, 1.74, 1.66), KURK, gov, seg=60, hal=40)
    kure('karin', (0.42, 0, 2.20), (1.42, 1.30, 1.34), KREM, gov, seg=56, hal=36)
    bas = bos('bas', gov, (0.18, 0, 3.55), (0, p['bas'], 0))
    kure('kafa', (0.10, 0, 1.55), (2.02, 2.08, 1.86), KURK, bas, sekil=lambda x, y, z: (x, y * (1 + 0.06 * max(0, -z)), z), seg=72, hal=48)

    # dikenler: kafanın tepesinden ve arkasından gövdenin arkasına inen tek örtü
    def diken_ortu(eb, mer, r, kosul, n, boy, kal, faz):
        kure('ortu', mer, [q * 0.985 for q in r], SIRT, eb, sekil=lambda x, y, z: (x, y, z) if kosul(x, y, z, 0.03) else (x * 0.93, y * 0.93, z * 0.93), seg=72, hal=48)
        for i in range(n):
            z = 1 - 2 * (i + 0.5) / n
            h, a = math.sqrt(1 - z * z), math.pi * (3 - math.sqrt(5)) * i + faz
            v = Vector((h * COS(a), h * S(a), z))
            if not kosul(v.x, v.y, v.z, 0.0):
                continue
            q = Vector((mer[0] + v.x * r[0], mer[1] + v.y * r[1], mer[2] + v.z * r[2]))
            y = (v + Vector((-0.62, 0, 0.10 + 0.015 * p['diken']))).normalized()
            boru('dk', [q - y * 0.15, q + y * boy * 0.5, q + y * boy], (kal, kal * 0.74, 0.02), DIKEN, eb, n=6, seg=9)
    diken_ortu(bas, (-0.10, 0, 1.68), (2.06, 2.16, 1.95), lambda x, y, z, e: x < 0.40 * z - 0.02 + 0.10 * abs(y) + e and z > -0.72, 230, 1.02, 0.25, 0.0)
    diken_ortu(gov, (-0.22, 0, 2.42), (1.76, 1.84, 1.70), lambda x, y, z, e: x < -0.30 + 0.12 * abs(y) + e and z > -0.62, 120, 0.86, 0.23, 1.0)
    for y in (-1, 1):                                             # alnın iki yanında öne düşen kısa dikenler
        for k in range(3):
            a = math.radians(24 + 20 * k)
            q = Vector((0.86 - 0.24 * k, y * 1.86 * S(a), 1.55 + 1.76 * COS(a) * 0.98))
            boru('kk', [q, q + Vector((0.20, y * 0.20, 0.34)), q + Vector((0.16, y * 0.46, 0.66))], (0.23, 0.17, 0.02), DIKEN, bas, n=6, seg=9)
    for k in range(3):
        q = Vector((0.92, (k - 1) * 0.42, 3.24 - 0.07 * abs(k - 1)))
        boru('pr', [q, q + Vector((0.30, (k - 1) * 0.10, 0.30)), q + Vector((0.34, (k - 1) * 0.24, 0.66))], (0.24, 0.18, 0.02), DIKEN, bas, n=6, seg=9)

    # yüz
    kure('burunluk', (1.78, 0, 1.02), (0.86, 0.72, 0.56), KREM, bas, seg=44, hal=28)
    kure('burun', (2.58, 0, 1.28), (0.29, 0.33, 0.27), SIYAH(), bas, seg=24, hal=16)
    for y in (-1, 1):
        kure('kulak', (0.36, 1.72 * y, 2.72), (0.30, 0.52, 0.54), KULAK, bas, rot=(-24 * y, 0, 0), seg=30, hal=20)
        kure('kulakic', (0.56, 1.76 * y, 2.72), (0.16, 0.32, 0.34), PEMBE, bas, rot=(-24 * y, 0, 0), seg=24, hal=16)
        kure('allik', (1.52, 1.36 * y, 0.98), (0.20, 0.32, 0.22), PEMBE, bas, rot=(0, 0, 42 * y), seg=20, hal=14)
    yuz = lambda y, z: 0.10 + 2.02 * math.sqrt(max(0.0, 1 - (y / 2.08) ** 2 - ((z - 1.55) / 1.86) ** 2))
    for y in (-1, 1):
        gy, gz = 0.80 * y + p['bak'][0], 1.92
        if p['goz'] == 'acik':
            kure('gozak', (yuz(gy, gz) - 0.06, gy, gz), (0.20, 0.45, 0.56), malzeme('kgozak', '#ffffff', 0.3, isima=0.35), bas, rot=(0, -8, 22 * y), seg=32, hal=22)
            kure('goz', (yuz(gy, gz) + 0.06, gy - 0.05 * y, gz + p['bak'][1] * 0.6), (0.16, 0.32, 0.42), SIYAH(), bas, rot=(0, -8, 22 * y), seg=28, hal=18)
            kure('isik', (yuz(gy, gz) + 0.20, gy - 0.02 * y - 0.08, gz + 0.17 + p['bak'][1] * 0.6), (0.06, 0.12, 0.13), BEYAZ(), bas, seg=14, hal=10)
        else:
            yon = 1 if p['goz'] == 'mutlu' else -0.55
            N = []
            for k in range(7):
                u = k / 3 - 1
                yy, zz = gy + 0.38 * u, gz - 0.06 + 0.30 * yon * (1 - u * u)
                N.append((yuz(yy, zz) + 0.05, yy, zz))
            boru('gz', N, (0.07, 0.10, 0.115, 0.12, 0.115, 0.10, 0.07), SIYAH(), bas, n=20, seg=12)
    if p['agiz'] == 'acik':
        kure('agiz', (2.20, 0, 0.62), (0.30, 0.38, 0.36), AGIZ, bas, rot=(0, 28, 0), seg=28, hal=18)
        kure('dil', (2.34, 0, 0.46), (0.18, 0.25, 0.14), DIL, bas, rot=(0, 28, 0), seg=20, hal=12)
    elif p['agiz'] == 'kucuk':
        kure('agiz', (2.46, 0, 0.74), (0.12, 0.18, 0.16), AGIZ, bas, seg=20, hal=12)
    else:
        for y in (-1, 1):
            boru('gul', [(2.62, 0, 0.94), (2.50, 0.24 * y, 0.70), (2.16, 0.54 * y, 0.84)], (0.065, 0.085, 0.055), SIYAH(), bas, n=14, seg=10)

    # bacak + sarı çizme (yere göre)
    for (ax, az, eg), y in ((p['a_l'], -0.80), (p['a_r'], 0.80)):
        e = bos('cz', kok, (ax, y, az), (0, -eg, 0))
        boru('konc', [(0.0, 0, 0.42), (0.0, 0, 0.95), (0, 0, 1.45)], (0.56, 0.56, 0.62), CIZME, e, n=12, seg=26)
        boru('agzi', [(0, 0, 1.36), (0, 0, 1.52)], (0.69, 0.69), CIZME, e, n=4, seg=26)
        kure('uc', (0.42, 0, 0.44), (0.98, 0.62, 0.46), CIZME, e, sekil=lambda x, yy, z: (x, yy, max(z, -0.70)), seg=36, hal=24)
        kure('tb', (0.38, 0, 0.14), (0.98, 0.63, 0.15), TABAN, e, seg=30, hal=12)
    # kollar
    for (ex, ey, ez_), y in ((p['e_l'], -1), (p['e_r'], 1)):
        el, om = Vector((ex, ey * y, ez_)), Vector((0.30, 1.30 * y, 3.10))
        boru('kol', [om, (om + el) / 2 + Vector((-0.10, 0.20 * y, -0.12)), el], (0.44, 0.40, 0.36), KURK, gov, n=14, seg=18)
        kure('el', el, (0.44, 0.42, 0.44), KURK, gov, seg=26, hal=18)
    # atkı
    H = [(COS(PI2 * i / 24) * 1.42 + 0.16, S(PI2 * i / 24) * 1.46, 3.62 - 0.16 * COS(PI2 * i / 24)) for i in range(25)]
    boru('atki', H, [0.40] * 25, ATKI, gov, n=64, seg=18)
    f = p['atki']
    for j, m in enumerate((ATKI2, ATKI)):
        N = [(0.55 - 0.3 * j, -1.42, 3.50)] + [(0.55 - 0.3 * j - (0.30 + 0.75 * f) * u * 1.6, -1.84 - 0.10 * u, 3.42 - (1.45 - 0.75 * f) * u + 0.10 * S(4 * u + j * 2)) for u in (0.35, 0.7, 1.0 - 0.18 * j)]
        boru('uc', N, (0.30, 0.36, 0.40, 0.42), m, gov, n=24, seg=16, yassi=0.36)
    kure('dugum', (0.52, -1.60, 3.50), (0.38, 0.30, 0.36), ATKI, gov, seg=24, hal=16)
    return kok


def kirpi_cek(ad):
    def f():
        k = kirpi(POZLAR[ad])
        k.scale = (1.12,) * 3
        cekim('kirpi_' + ad, KG, KY, KAX, KAY, 2.9, 12)
    return f


# ---------------------------------------------------------------- köprü
def tahta():
    """Hece tahtası: yazı ön yüzüne gelir (oyun yazar). Yüz 120 × 84, üstünde yürünen açık renk kenar; dayanak yüzün ortası."""
    YUZ = malzeme('tyuz', '#e3a963', 0.55, r2='#f6cf92', aralik=(-4.2, 4.2), gurultu=0.05, gurultu_olcek=0.7)
    UST = malzeme('tust', '#ffe0ad', 0.6, gurultu=0.04, gurultu_olcek=0.8)
    DAMAR, CIVI = malzeme('tdamar', '#c98f4d', 0.7), malzeme('tcivi', '#8b6a4c', 0.35, metal=0.4)
    kutu('g', (0, 2.6, 0), (12.0, 5.2, 8.4), YUZ, pah=1.05, parca=6)
    kutu('u', (0, 2.7, 4.05), (10.9, 4.3, 0.5), UST, pah=0.24)
    rnd = random.Random(4)
    for z, a, b in ((2.95, -4.6, 1.6), (2.5, 2.6, 4.7), (-2.75, -4.7, -1.4), (-3.05, 0.3, 4.6)):      # damarlar yalnız kenarda: yazının yeri boş
        N = [(a + (b - a) * i / 5, -0.03, z + rnd.uniform(-0.10, 0.10)) for i in range(6)]
        boru('dm', N, (0.02, 0.075, 0.09, 0.09, 0.075, 0.02), DAMAR, C.KOK, n=20, seg=8, yassi=0.5)
    for x in (-5.05, 5.05):
        for z in (3.05, -3.05):
            kure('cv', (x, -0.05, z), (0.30, 0.18, 0.30), CIVI, C.KOK, seg=18, hal=12)
    cekim('tahta', 128, 102, 64, 56, 3, 14)


def direk():
    """Köprünün iki başındaki direk: ip sarılı, tepesi yuvarlak. Dayanak yerdeki orta."""
    AG = malzeme('dagac', '#a86f3c', 0.7, r2='#cf9a5e', aralik=(-1, 11), gurultu=0.07, gurultu_olcek=0.9)
    IP = malzeme('dip', '#f2dfb4', 0.85)
    boru('d', [(0, 0, -3), (0.05, 0, 4), (0, 0, 9.4)], (1.22, 1.10, 1.02), AG, C.KOK, n=30, seg=30, kabart=lambda u, a: 1 + 0.03 * COS(5 * a))
    kure('t', (0, 0, 9.5), (1.36, 1.36, 0.86), malzeme('dtepe', '#d9a766', 0.6), C.KOK, seg=34, hal=20)
    for z in (6.5, 7.1, 7.7):
        D.halka('ip', 1.24, 0.34, IP, C.KOK, yer=(0, 0, z), rot=(90, 0, 0))
    for z in (0.5, 1.1):
        D.halka('ip', 1.38, 0.34, IP, C.KOK, yer=(0, 0, z), rot=(90, 0, 0))
    cekim('direk', 40, 140, 20, 112, 2.6, 14)


def tabela():
    """Asılı resim tabelası: krem yüz 176 × 164 (sözcüğün resmini oyun koyar), üstte iki ip halkası. Dayanak yüzün ortası."""
    CR = malzeme('tbc', '#c98a4c', 0.6, r2='#e6b277', aralik=(-10, 10), gurultu=0.06, gurultu_olcek=0.6)
    YZ = malzeme('tby', '#fff7e6', 0.85, isima=0.10)
    levha('c', yuvarlak(-10.6, 10.6, -10.0, 10.0, 3.4, 10), 2.0, CR, y=0.6, pah=0.55)
    levha('y', yuvarlak(-8.9, 8.9, -8.3, 8.3, 2.5, 10), 0.9, YZ, y=-0.35, pah=0.20)
    IP = malzeme('dip', '#f2dfb4', 0.85)
    for x in (-6.6, 6.6):
        D.halka('h', 0.75, 0.24, IP, C.KOK, yer=(x, -0.6, 10.1))
    # köşede iki söğüt yaprağı
    Y = malzeme('syap', '#7fbf4d', 0.6, sss=0.1, r2='#b9e07c', nitelik='t')
    for x, z, a, b in ((9.4, -8.8, 205, 4.4), (9.7, -8.3, 150, 4.0), (9.2, -9.0, 250, 3.2)):
        q = math.radians(a)
        boru('yp', [(x, -0.9, z), (x + 0.5 * b * COS(q), -1.25, z + 0.5 * b * S(q) + 0.3), (x + b * COS(q), -1.0, z + b * S(q))], (0.10, 0.62, 0.04), Y, C.KOK, n=18, seg=16, yassi=0.35)
    cekim('tabela', 230, 236, 115, 122, 2.4, 4)


# ---------------------------------------------------------------- dere kıyıları (yükseklik ağı): çim örtü + toprak yüz
def ksx(q):
    return q * q * (3 - 2 * q)


def kiyi(yon):
    """yon -1: sol kıyı (ucu sağda), +1: sağ kıyı. Üstü z=0; ön yüzü suya iner."""
    def f():
        rnd = random.Random(11 if yon < 0 else 29)
        F = [(rnd.uniform(0.16, 0.5), rnd.uniform(0, 6)) for _ in range(5)]
        dal = lambda t: sum(S(t * w + f_) for w, f_ in F) / 5
        R = 3.4
        def ic(x, y):                                    # kıyı çizgisinden içeriye uzaklık (birim)
            a = yon * x + (0.5 if y > 3 else 0.2) * dal(y * 0.9) + 0.060 * max(0, y - 2)      # dere arkaya doğru daralır
            b = y + 5.4 + 0.55 * dal(x * 0.8 + 9)
            if a < R and b < R:
                return R - math.hypot(max(0, R - a), max(0, R - b))
            return min(a, b)
        TOP = malzeme('toprak', '#8a5a34', 0.95, r2='#d2a269', nitelik='h', aralik=(0.05, 1.0), gurultu=0.10, gurultu_olcek=0.55)
        CIM = malzeme('cim', '#4f9f3f', 0.92, r2='#93d160', nitelik='h', aralik=(0.35, 1.0), gurultu=0.06, gurultu_olcek=0.16)
        X0, X1, Y0, Y1, dx, dy = (-70, 6, -9, 42, 0.42, 0.42)
        def ag(ad, mal, yuks, kes, sik=1.0):
            nx, ny = int((X1 - X0) / dx * sik), int((Y1 - Y0) / dy * sik)
            v, h_, f_ = [], [], []
            for j in range(ny + 1):
                y = Y0 + (Y1 - Y0) * (j / ny) ** 1.35
                for i in range(nx + 1):
                    x = (X0 + (X1 - X0) * i / nx) * -yon
                    d = ic(x, y)
                    z, h = yuks(x, y, d)
                    v.append((x, y, z))
                    h_.append(h)
            for j in range(ny):
                for i in range(nx):
                    a = j * (nx + 1) + i
                    q = (a, a + 1, a + nx + 2, a + nx + 1)
                    if all(kes(v[k][0], v[k][1], ic(v[k][0], v[k][1])) for k in q):
                        f_.append(q if yon < 0 else q[::-1])
            return nesne(ad, v, f_, mal, C.KOK, nitelik={'h': h_})
        def toprak(x, y, d):
            u = ksx(min(1, max(0, d / 2.6)))
            return -8.6 + 8.2 * u + 0.35 * dal(x * 2.2 + y * 1.7) * (1 - u) * u * 4, u
        def cimen(x, y, d):
            e = d - 0.95 - 0.34 * S(x * 1.5 + y * 1.1 + 0.7 * S(x * 0.6)) - 0.16 * S(x * 3.7 + y * 2.9)
            u = ksx(min(1, max(0, e / 1.05)))
            return -2.1 + 2.1 * u + 0.05 * dal(x * 1.3 + y), min(1, 0.30 + 0.62 * u + 0.08 * dal(y * 0.5 + x * 0.2))
        ag('toprak', TOP, toprak, lambda x, y, d: d > -0.2)
        ag('cim', CIM, cimen, lambda x, y, d: d > 0.62 + 0.34 * S(x * 1.5 + y * 1.1 + 0.7 * S(x * 0.6)))
        TAS = malzeme('kaya', '#8e98a3', 0.85, r2='#cfd6db', aralik=(-0.8, 0.9), gurultu=0.06, gurultu_olcek=1.0)
        for k, (x, y, z, b) in enumerate(((1.2, -4.6, -6.6, 1.5), (-1.6, -6.4, -6.9, 1.9), (-5.2, -6.4, -7.0, 1.3), (-15, -6.6, -7.0, 1.6), (-17.4, -6.8, -7.1, 1.1), (-31, -6.5, -7.0, 1.8), (-34, -6.8, -7.1, 1.2), (-52, -6.5, -7.0, 1.7), (1.5, 9, -6.6, 1.2), (0.7, 20, -6.4, 1.3))):
            tas((x * -yon + rnd.uniform(-0.6, 0.6), y, z), (b * 1.25, b, b * 0.95), TAS, 40 + k + (7 if yon > 0 else 0))
        OT = malzeme('otk', '#3f8f38', 0.8, r2='#8ccf5b', aralik=(0, 1.8))
        for k in range(26):
            x, y = -rnd.uniform(4, 66), rnd.choice((rnd.uniform(-2.6, 0.5), rnd.uniform(6, 36)))
            if abs(x) < 26 and -3 < y < 4:
                continue
            ot(x * -yon, y, 0, OT, boy=rnd.uniform(1.1, 1.9), n=5, rnd=rnd)
        for k in range(20):
            x, y = -rnd.uniform(5, 66), rnd.choice((rnd.uniform(-3.2, -1.6), rnd.uniform(9, 36)))
            if abs(x) < 24 and y < 4:
                y = rnd.uniform(9, 30)
            cicek(x * -yon, y, 0, rnd.choice(('#ffffff', '#ffd84d', '#ff9fc0', '#c9a4ff')), olcek=rnd.uniform(1.6, 2.3), boy=0.7)
        # su düzlemi: altında kalan toprak ve taş resimde kesilir (kıyı suya dümdüz iner)
        su = kutu('su', (0, 20, -12.4), (220, 90, 9.6), TOP, pah=0)
        su.is_holdout = True
        cekim('kiyi_sol' if yon < 0 else 'kiyi_sag', 700, 230, 650 if yon < 0 else 50, 130, 1.9, 16)
    return f


def arka():
    """Uzak tepeler ve kavaklar: ufuk şeridi; altı kıyının arkasında kalır."""
    G, Y, E = 1500, 230, 8
    YS = [malzeme(f'uz{i}', a, 0.95, r2=b, aralik=(-4, 9), gurultu=0.03, gurultu_olcek=0.12) for i, (a, b) in enumerate((('#83bba9', '#a5d3c0'), ('#6cb07f', '#93c98f'), ('#57a257', '#83c46c')))]
    for x, z, rx, rz, y, m in ((-52, 3.2, 34, 13, 34, 0), (4, 4.6, 40, 12, 35, 0), (58, 3.4, 34, 13, 34, 0), (-74, 0, 30, 11, 22, 1), (-22, -1.5, 34, 11, 22, 1), (34, 0.5, 32, 10.5, 22, 1), (80, -0.5, 28, 11, 22, 1),
                               (-48, -5.0, 36, 10, 8, 2), (10, -6.0, 44, 10, 8, 2), (64, -5.0, 36, 10, 8, 2)):
        kure('t', (x, y, z - rz + 6), (rx, 9, rz), YS[m], C.KOK, seg=90, hal=50)
    rnd = random.Random(5)
    KV = [malzeme(f'kav{i}', a, 0.85, r2=b, aralik=(0, 7)) for i, (a, b) in enumerate((('#5fa95f', '#a6d977'), ('#74b567', '#c0e58a')))]
    GV = malzeme('kavg', '#a07a58', 0.9)
    for k, (x, z) in enumerate(((-66, 3.2), (-62.5, 3.6), (-59.5, 3.2), (-31, 3.6), (-27.8, 3.0), (17, 3.1), (20.4, 3.6), (23.4, 3.2), (52, 3.4), (55, 3.8), (71, 3.0))):
        b = rnd.uniform(4.6, 6.4)
        boru('g', [(x, 12, z - 2.5), (x, 12, z + 1)], (0.32, 0.26), GV, C.KOK, n=6, seg=10)
        kure('kv', (x, 12, z + b * 0.62), (b * 0.24, b * 0.24, b * 0.66), KV[k % 2], C.KOK, sekil=lambda a, c, e: (a * (1 - 0.35 * e), c * (1 - 0.35 * e), e), seg=30, hal=24)
    cekim('arka', G, Y, G / 2, 150, 1.1, E)


def salkim(P, boy, rnd, mal, eb):
    """Söğüt dalı: aşağı sarkan ince ip, üstünde ikişer dizilmiş dar yapraklar (tek mesh)."""
    x, y, z = P
    n = max(6, int(boy / 0.62))
    v, f, h = [], [], []
    sal = rnd.uniform(-0.5, 0.5)
    for i in range(n):
        u = (i + 0.4) / n
        c = Vector((x + sal * u * u * 2.2 + 0.16 * S(u * 7 + x), y, z - boy * u))
        for yan in (-1, 1):
            a = math.radians(rnd.uniform(34, 58)) * yan
            L, w = rnd.uniform(0.95, 1.35) * (1 - 0.35 * u), 0.26
            yn, dk = Vector((S(a), -0.25, -COS(a))).normalized(), Vector((COS(a), 0.1, S(a))).normalized()
            b0 = len(v)
            for q, g in ((0, 0.25), (0.35, 1.0), (0.7, 0.75), (1.0, 0.05)):
                for t, dn in ((-1, 0), (0, -0.10), (1, 0)):
                    v.append(c + yn * L * q + dk * w * g * t + Vector((0, dn, 0)))
                    h.append(min(1, max(0, 0.75 - 0.55 * u + 0.25 * q + rnd.uniform(-0.05, 0.05))))
            for r in range(3):
                for t in range(2):
                    k = b0 + r * 3 + t
                    f.append((k, k + 1, k + 4, k + 3))
    nesne('slk', v, f, mal, eb, nitelik={'h': h})


def sogut():
    """Salkım söğüt; dayanak gövdenin dibi."""
    rnd = random.Random(8)
    govde(15.5, 1.75, malzeme('sgv', '#80583a', 0.9, r2='#b28a62', aralik=(0, 14)), egik=2.4)
    T = [(2.0, 0, 20.5, 7.6, 5.2, 5.6), (-4.4, 0.2, 18.6, 5.6, 4.4, 4.6), (8.6, 0.2, 18.8, 5.6, 4.4, 4.4), (-0.6, -1.4, 22.8, 5.0, 4.0, 4.0), (5.6, -1.2, 23.0, 4.6, 3.8, 3.8)]
    kaynastir('tac', T, malzeme('stac', '#5a9f3c', 0.9, r2='#a9d765', aralik=(13, 27), sss=0.05), aralik=0.22, yumusat=5, seg=36, hal=24)
    Y1 = malzeme('slk1', '#4f9638', 0.75, r2='#a6d861', nitelik='h', sss=0.08)
    Y2 = malzeme('slk2', '#6bae43', 0.75, r2='#c9ec80', nitelik='h', sss=0.08)
    for hal, (kac, m, yy) in enumerate(((34, Y1, 1.6), (36, Y1, -2.4), (30, Y2, -4.6))):
        for i in range(kac):
            a = math.pi * (0.02 + 0.96 * (i + rnd.uniform(-0.3, 0.3)) / (kac - 1))
            kr = (1.0, 0.98, 0.80)[hal]
            x, z = 2.1 + 12.4 * kr * COS(a), 17.6 + 8.0 * (0.94, 0.86, 0.72)[hal] * S(a) - 1.0
            ic_ = 1 - abs(COS(a))
            salkim((x, yy - 1.4 * S(a), z), rnd.uniform(9.5, 14.5) * (0.62 + 0.30 * abs(COS(a))) * (1.0 if ic_ < 0.7 else 0.55), rnd, m, C.KOK)
    cekim('sogut', 330, 330, 150, 316, 2.0, 8)


def dal():
    """Üst köşeden sarkan söğüt dalları (dar ekranda ağacın yerini tutar). Dayanak sol üst köşe."""
    rnd = random.Random(21)
    boru('d', [(-3, 1, 1.0), (5, 0.6, 0.2), (12, 0.4, -0.6), (18, 0.2, -2.6)], (0.85, 0.66, 0.42, 0.12), malzeme('sgv2', '#8b6242', 0.9), C.KOK, n=30, seg=16)
    Y1, Y2 = malzeme('slk1', '#4f9638', 0.75, r2='#a6d861', nitelik='h', sss=0.08), malzeme('slk2', '#6bae43', 0.75, r2='#c9ec80', nitelik='h', sss=0.08)
    for i in range(30):
        x = -1 + 19.5 * i / 29 + rnd.uniform(-0.3, 0.3)
        salkim((x, rnd.uniform(-1.6, 0.8), 0.6 - 0.010 * x * x + rnd.uniform(-0.2, 0.2)), max(3.0, 15.0 - 0.52 * x + rnd.uniform(-3.4, 2.0)), rnd, (Y1, Y2)[i % 3 == 0], C.KOK)
    cekim('dal', 230, 190, 14, 16, 2.0, 0)


def saz():
    """Suyun içinden çıkan kamışlar. Dayanak su çizgisi."""
    rnd = random.Random(3)
    Y = malzeme('szy', '#3c8a48', 0.7, r2='#9bd56a', nitelik='t', sss=0.05)
    B = malzeme('szb', '#7a4a28', 0.8, r2='#9b6538', aralik=(0, 12))
    for k in range(15):
        x, b = rnd.uniform(-3.4, 3.4), rnd.uniform(6.0, 10.6)
        e = x * 0.28 + rnd.uniform(-0.8, 0.8)
        boru('y', [(x * 0.62, rnd.uniform(-1, 1), -1.6), (x * 0.7 + e * 0.25, -0.1, b * 0.45), (x * 0.8 + e, -0.3, b)], (0.30, 0.36, 0.03), Y, C.KOK, n=18, seg=10, yassi=0.35)
    for x, b, e in ((-1.6, 11.4, -0.7), (0.4, 12.8, 0.2), (2.1, 10.6, 0.9)):
        boru('s', [(x * 0.7, -0.4, -1.6), (x * 0.85 + e * 0.3, -0.5, b * 0.5), (x + e * 0.8, -0.5, b)], (0.15, 0.14, 0.12), Y, C.KOK, n=16, seg=10)
        boru('k', [(x + e * 0.80, -0.5, b - 0.2), (x + e * 0.95, -0.5, b + 1.4)], (0.50, 0.46), B, C.KOK, n=10, seg=18)
        boru('u', [(x + e * 0.95, -0.5, b + 1.6), (x + e * 1.02, -0.5, b + 2.7)], (0.09, 0.03), Y, C.KOK, n=5, seg=8)
    cekim('saz', 110, 170, 55, 156, 2.0, 8)


def nil_yaprak(yer, r, a0, m, eb=None):
    """Kesik daire yaprak, kenarı hafif kalkık."""
    v, f, h = [(0, 0, 0)], [], [0.2]
    n, hal = 60, 10
    for k in range(1, hal + 1):
        q = k / hal
        for i in range(n + 1):
            a = math.radians(14 + 332 * i / n)
            kes = min(1, min(i, n - i) / 3 + 0.80)
            v.append((r * q * COS(a) * kes, r * q * S(a) * kes, 0.05 + r * 0.075 * q ** 5 - 0.012 * r * abs(S(a * 5)) * q))
            h.append(0.2 + 0.6 * q + 0.18 * (abs(S(a * 5)) ** 6))
    for i in range(n):
        f.append((0, 1 + i, 2 + i))
    for k in range(hal - 1):
        for i in range(n):
            a = 1 + k * (n + 1) + i
            f.append((a, a + n + 1, a + n + 2, a + 1))
    o = nesne('nil', v, f, m, eb or C.KOK, nitelik={'h': h})
    o.location, o.rotation_euler = yer, (0, 0, math.radians(a0))
    s = o.modifiers.new('kal', 'SOLIDIFY')
    s.thickness, s.offset = 0.42, -1
    return o


NILM = lambda: malzeme('nily', '#3f9a4d', 0.45, kaplama=0.35, r2='#9ddc6b', nitelik='h', aralik=(0.15, 1.0))


def nil_cicek(yer, k, renk_='#f56fa6'):
    b = bos('nc', C.KOK, yer)
    b.scale = (k,) * 3
    P = malzeme('nilp' + renk_, renk_, 0.5, sss=0.25, r2='#ffd9e8', nitelik='t', aralik=(0.1, 1.0))
    for hal, (n, yat, L) in enumerate(((10, 62, 2.0), (8, 40, 1.9), (6, 20, 1.6))):
        for i in range(n):
            a, e = PI2 * i / n + hal * 0.3, math.radians(yat)
            d = Vector((COS(a) * S(e), S(a) * S(e), COS(e)))
            boru('p', [(0, 0, 0.1), d * L * 0.55 + Vector((0, 0, 0.05)), d * L + Vector((0, 0, 0.28))], (0.16, 0.42, 0.03), P, b, n=12, seg=12, yassi=0.8)
    kure('o', (0, 0, 0.75), (0.42, 0.42, 0.38), malzeme('nilo', '#ffd23c', 0.5), b, seg=18, hal=12)


def nilufer():
    """Basılan yaprak (4. bölüm). Dayanak yaprağın ortası."""
    nil_yaprak((0, 0, 0), 7.4, 250, NILM())
    cekim('nilufer', 160, 74, 80, 36, 2.6, 22)


def nilufer_c():
    nil_yaprak((-1.8, 0.4, 0), 5.0, 120, NILM())
    nil_yaprak((4.6, -1.6, 0.05), 3.4, 20, NILM())
    nil_cicek((-1.2, -0.4, 0.4), 1.25)
    cekim('nilufer_c', 166, 88, 74, 58, 2.0, 22)


# ---------------------------------------------------------------- kitaplıkta olmayan sözcük resimleri
def deniz_anasi():
    b = C.KOK
    M_ = malzeme('dana', '#a45be0', 0.30, sss=0.35, kaplama=0.6, r2='#ffa9e4', aralik=(-0.8, 3.4))
    KN, KL = malzeme('danak', '#ffc9f0', 0.4, sss=0.3), malzeme('danat', '#d06ee8', 0.45, sss=0.3, r2='#ffb7ea', nitelik='t')
    rnd = random.Random(2)
    kure('c', (0, 0, 0.4), (3.5, 3.2, 3.3), M_, b, sekil=lambda x, y, z: ((x, y, z) if z > 0 else (x * (1 - 0.12 * z), y * (1 - 0.12 * z), z * 0.28 - 0.05 * abs(COS(4 * math.atan2(y, x))) * (z < -0.1))), seg=110, hal=50)
    for i in range(16):
        a = PI2 * i / 16
        kure('e', (3.42 * COS(a), 3.12 * S(a), 0.18), 0.52, KN, b, seg=18, hal=12)
    for i in range(9):
        a = PI2 * i / 9 + 0.2
        x, y, L = 2.3 * COS(a), 1.8 * S(a), rnd.uniform(4.2, 6.2)
        boru('t', [(x + 0.42 * S(k * 1.5 + i) * (k > 0), y, -0.2 - L * k / 5) for k in range(6)], (0.34, 0.33, 0.30, 0.26, 0.20, 0.06), KL, b, n=40, seg=14)
    for x, z, r in ((-1.7, 2.7, 0.36), (1.2, 3.1, 0.28), (2.3, 1.9, 0.24)):
        kure('b', (x, -math.sqrt(max(0, 1 - (x / 3.5) ** 2 - ((z - 0.4) / 3.3) ** 2)) * 3.2 + 0.08, z), (r, 0.12, r), KN, b, seg=18, hal=12)
    for s in (-1, 1):
        D.goz(s * 1.05, -2.98, 1.35, 0.52, b)
    D.gulus(0, -3.12, 1.02, 0.46, b, 0.18)
    D.allik(1.85, -2.62, 0.72, b, 0.34)
    D.nesne_cek('s_denizanasi', 100, asili=True, egim=6, kat=2.4)


def deniz_yildizi():
    K_ = odunc('kod-macerasi')
    K_.yildizcik((0, 0, 0), 3.6, '#ff7f4a', rot=(90, 0, 0))
    for s in (-1, 1):
        D.goz(s * 0.62, -1.20, 0.55, 0.40, C.KOK)
    D.gulus(0, -1.32, -0.12, 0.42, C.KOK, 0.20)
    D.allik(1.12, -1.10, 0.02, C.KOK, 0.24)
    D.nesne_cek('s_denizyildizi', 100, egim=4, kat=2.4)


def tahterevalli():
    b = C.KOK
    K1, S1, M1, T1 = malzeme('tvk', '#f25a4a', 0.4, kaplama=0.4), malzeme('tvs', '#ffc634', 0.4, kaplama=0.4), malzeme('tvm', '#3f8fe0', 0.4, kaplama=0.4), malzeme('tvt', '#8f98a6', 0.35, metal=0.5)
    levha('ayak', [(-2.6, 0), (2.6, 0), (0.7, 3.7), (-0.7, 3.7)], 2.2, M1, b, pah=0.30)
    boru('mil', [(0, -1.7, 3.6), (0, 1.7, 3.6)], (0.55, 0.55), T1, b, n=6, seg=24)
    k = bos('kol', b, (0, 0, 4.1), (0, 13, 0))
    kutu('t', (0, 0, 0), (17.5, 2.0, 0.75), K1, k, pah=0.30)
    for s in (-1, 1):
        kutu('otur', (s * 7.3, 0, 0.66), (2.7, 2.5, 0.62), S1, k, pah=0.28)
        boru('tut', [(s * 4.9, -1.0, 0.3), (s * 4.9, -1.0, 2.3), (s * 4.9, 0, 2.75), (s * 4.9, 1.0, 2.3), (s * 4.9, 1.0, 0.3)], (0.22,) * 5, M1, k, n=36, seg=14)
    D.nesne_cek('s_tahterevalli', 104, egim=14, donuk=-20, kat=2.4)


def salatalik():
    b = C.KOK
    M_ = malzeme('sltk', '#2f7d2e', 0.42, kaplama=0.4, r2='#66b545', aralik=(-1.3, 1.6), gurultu=0.10, gurultu_olcek=1.5)
    IC, IC2, CK = malzeme('slic', '#d9f0a6', 0.5, sss=0.2), malzeme('slic2', '#f1fbd2', 0.5, sss=0.2), malzeme('slck', '#fdf4c4', 0.5)
    kb = lambda u, a: 1 + 0.035 * COS(9 * a)
    boru('g', [(-6.2, 0.6, 0.6), (-3.0, 0.2, 0.0), (1.5, 0.2, 0.05), (5.2, 0.6, 1.0)], (0.95, 1.55, 1.60, 1.15), M_, b, n=70, seg=54, kabart=kb)
    rnd = random.Random(6)
    for i in range(34):
        u, a = rnd.uniform(-5.4, 4.6), rnd.uniform(0.2, 2.7)
        r = 1.52 - 0.012 * u * u
        kure('p', (u, 0.25 - r * S(a) * 1.02, 0.06 + 0.02 * u * u * (u > 0) + 0.015 * u * u * (u < 0) + r * COS(a)), 0.11, IC, b, seg=10, hal=8)
    boru('sap', [(-6.9, 0.6, 0.7), (-7.8, 0.6, 1.2)], (0.30, 0.22), M_, b, n=6, seg=12)
    for x, y, e in ((4.3, -2.6, 14), (2.7, -3.5, -10)):
        q = bos('dl', b, (x, y, -0.25), (0, e, 14))
        boru('k', [(0, -0.28, 0), (0, 0.28, 0)], (1.45, 1.45), M_, q, n=4, seg=40)
        kure('i', (0, -0.62, 0), (1.36, 0.34, 1.36), IC, q, seg=36, hal=20)
        kure('i2', (0, -0.84, 0), (0.92, 0.16, 0.92), IC2, q, seg=30, hal=16)
        for j in range(8):
            a = PI2 * j / 8
            kure('ck', (0.55 * COS(a), -1.0, 0.55 * S(a)), (0.10, 0.06, 0.20), CK, q, rot=(0, 90 - math.degrees(a), 0), seg=12, hal=8)
    D.nesne_cek('s_salatalik', 104, egim=16, donuk=-14, kat=2.4)


def aycicegi():
    b = C.KOK
    P1, P2 = malzeme('acp', '#ffb515', 0.55, sss=0.15, r2='#ffdc48', nitelik='t'), malzeme('acp2', '#f59a0c', 0.55, sss=0.1, r2='#ffc629', nitelik='t')
    G1, G2, YS = malzeme('acg', '#5b3416', 0.85, gurultu=0.12, gurultu_olcek=2.6), malzeme('acg2', '#8a5424', 0.8), malzeme('acs', '#3f9440', 0.6, r2='#82cc57', nitelik='t')
    boru('sap', [(0.5, 0.5, -8.6), (0.25, 0.5, -4.4), (0, 0.4, 0)], (0.42, 0.38, 0.36), YS, b, n=20, seg=16)
    for s, z, bo in ((-1, -6.0, 3.9), (1, -4.8, 3.6)):
        boru('yp', [(0.3, 0.4, z - 0.6), (0.3 + s * bo * 0.55, -0.1, z + 0.9), (0.3 + s * bo, -0.2, z + 0.7)], (0.10, 1.15, 0.04), YS, b, n=24, seg=18, yassi=0.30)
    for n, r0, L, y, m, f0 in ((18, 1.9, 3.0, 0.22, P2, 0.0), (18, 1.7, 2.7, -0.10, P1, 0.17)):
        for i in range(n):
            a = PI2 * i / n + f0
            c, s = COS(a), S(a)
            boru('tac', [(r0 * c, y, r0 * s), ((r0 + L * 0.5) * c, y - 0.20, (r0 + L * 0.5) * s), ((r0 + L) * c, y + 0.10, (r0 + L) * s)], (0.30, 0.56, 0.04), m, b, n=16, seg=14, yassi=0.42)
    kure('gb', (0, -0.05, 0), (2.25, 0.80, 2.25), G1, b, seg=60, hal=36)
    for i in range(110):
        q, a = 2.0 * math.sqrt((i + 0.5) / 110), math.pi * (3 - math.sqrt(5)) * i
        kure('cek', (q * COS(a), -0.05 - 0.80 * math.sqrt(max(0, 1 - (q / 2.25) ** 2)), q * S(a)), 0.105, G2, b, seg=8, hal=6)
    D.nesne_cek('s_aycicegi', 104, egim=4, donuk=8, kat=2.4)


def tornavida():
    k = bos('tv', C.KOK, rot=(0, 42, 0))
    SR, KR, CL = malzeme('trs', '#ffc42e', 0.30, kaplama=0.6), malzeme('trk', '#e8463c', 0.32, kaplama=0.6), malzeme('trc', '#aab4c0', 0.22, metal=0.85, r2='#dfe5ea', eksen='x', aralik=(-0.5, 0.5))
    boru('sap', [(0, 0, 1.0), (0, 0, 2.2), (0, 0, 5.6), (0, 0, 7.4)], (0.80, 1.30, 1.42, 1.10), KR, k, n=50, seg=60, kabart=lambda u, a: 1 - 0.09 * max(0, COS(6 * a)) ** 3 * (0.12 < u < 0.92))
    boru('bilezik', [(0, 0, 0.55), (0, 0, 1.35)], (0.98, 1.02), SR, k, n=6, seg=40)
    boru('dip', [(0, 0, 7.6), (0, 0, 8.2)], (1.06, 0.86), SR, k, n=6, seg=40)
    boru('mil', [(0, 0, 0.8), (0, 0, -6.4)], (0.42, 0.42), CL, k, n=10, seg=30)
    levha('uc', [(-0.42, 0), (0.42, 0), (0.72, -1.5), (0.55, -2.4), (-0.55, -2.4), (-0.72, -1.5)], 0.42, CL, k, pah=0.08, yer=(0, -6.0))
    D.nesne_cek('s_tornavida', 100, asili=True, egim=8, kat=2.4)


def odunc_meyve(ad, donuk=0):
    """bilgi-yilani meyvesi, ortasındaki soru yuvası olmadan."""
    def f():
        getattr(odunc('bilgi-yilani'), ad)(C.KOK)
        for o in [o for o in C.KOK.children_recursive if o.name.startswith('al')]:      # şeftalinin yanak lekeleri
            bpy.data.objects.remove(o)
        D.nesne_cek('s_' + ad, 100, asili=True, egim=8, donuk=donuk, kat=2.3)
    return f


def balik():
    """kod-macerasi palyaço balığının büyük çekimi."""
    K_ = odunc('kod-macerasi')
    eski, K_.cekim = K_.cekim, lambda *a, **k: D.nesne_cek('s_balik', 100, asili=True, egim=8, donuk=6, kat=2.3)
    try:
        K_.balik(0, 0)[1]()
    finally:
        K_.cekim = eski


def caydanlik():
    """bilgi-yilani çaydanlığı, yandan."""
    Y_ = odunc('bilgi-yilani')
    eski, Y_.cekim = Y_.cekim, lambda *a, **k: D.nesne_cek('s_caydanlik', 104, egim=16, donuk=-8, kat=2.3)
    try:
        Y_.s_caydanlik()
    finally:
        Y_.cekim = eski


def yildiz():
    """Düz kenarlı altın yıldız (denizyıldızıyla karışmasın diye yüzsüz ve köşeli)."""
    M_ = malzeme('yld', '#ffb21a', 0.28, kaplama=0.7, r2='#ffe25e', aralik=(-4.4, 4.6))
    v, f = [], []
    n, hal, R0, R1, A = 300, 24, 5.0, 2.45, math.pi / 5
    def r_(a):
        q = abs((a + A) % (2 * A) - A)                             # en yakın uca açı uzaklığı
        x0, y0, x1, y1 = R0, 0, R1 * COS(A), R1 * S(A)
        d = (x0 * (y1 - y0) - y0 * (x1 - x0)) / (COS(q) * (y1 - y0) - S(q) * (x1 - x0))
        return d - 0.42 * math.exp(-(q / 0.10) ** 2) + 0.16 * math.exp(-((q - A) / 0.14) ** 2)
    for i in range(hal + 1):
        t = math.pi * i / hal
        for j in range(n):
            a = PI2 * j / n
            R = r_(a) * abs(S(t)) ** 0.42
            v.append((R * S(a), -1.15 * COS(t), R * COS(a)))
    for i in range(hal):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    nesne('yld', v, f, M_, C.KOK)
    D.nesne_cek('s_yildiz', 100, asili=True, egim=3, donuk=-14, kat=2.3)


def kapi():
    KS, PN, PC, TK, ZM = malzeme('kpk', '#fff1d8', 0.6), malzeme('kpp', '#e2574c', 0.42, kaplama=0.4, r2='#f58570', aralik=(0, 11)), malzeme('kpc', '#cf4440', 0.5), malzeme('kpt', '#ffc22e', 0.25, metal=0.5), malzeme('kpz', '#a9764a', 0.7)
    kutu('p', (0, 0, 5.4), (5.9, 0.8, 10.2), PN, pah=0.25)
    for x, z, w, b in ((-1.42, 7.6, 2.05, 4.0), (1.42, 7.6, 2.05, 4.0), (-1.42, 2.75, 2.05, 3.6), (1.42, 2.75, 2.05, 3.6)):
        kutu('c', (x, -0.38, z), (w, 0.25, b), PC, pah=0.12)
        kutu('i', (x, -0.46, z), (w - 0.62, 0.35, b - 0.62), PN, pah=0.16)
    for x in (-3.5, 3.5):
        kutu('k', (x, 0, 5.75), (1.1, 1.5, 11.5), KS, pah=0.28)
    kutu('u', (0, 0, 11.35), (8.7, 1.7, 1.2), KS, pah=0.30)
    kutu('e', (0, -0.5, 0.15), (8.9, 2.8, 0.55), ZM, pah=0.20)
    kure('t', (2.35, -0.95, 5.2), 0.48, TK, C.KOK, seg=26, hal=18)
    boru('tm', [(2.35, -0.3, 5.2), (2.35, -0.9, 5.2)], (0.24, 0.24), TK, C.KOK, n=4, seg=16)
    D.nesne_cek('s_kapi', 104, egim=10, donuk=-18, kat=2.3)


calistir([(f'kirpi_{a}', kirpi_cek(a)) for a in POZLAR] + [
    ('tahta', tahta), ('direk', direk), ('tabela', tabela), ('kiyi_sol', kiyi(-1)), ('kiyi_sag', kiyi(1)), ('arka', arka), ('sogut', sogut), ('dal', dal),
    ('saz', saz), ('nilufer', nilufer), ('nilufer_c', nilufer_c),
    ('s_denizanasi', deniz_anasi), ('s_denizyildizi', deniz_yildizi), ('s_tahterevalli', tahterevalli), ('s_salatalik', salatalik), ('s_aycicegi', aycicegi), ('s_tornavida', tornavida),
    ('s_karpuz', odunc_meyve('karpuz')), ('s_seftali', odunc_meyve('seftali')), ('s_armut', odunc_meyve('armut')), ('s_balik', balik), ('s_caydanlik', caydanlik), ('s_yildiz', yildiz), ('s_kapi', kapi)])
