"""Cevap Koşusu: arkadan görünen sincap Zıp, engeller, cevap kapısı, yol kenarı, ufuk ve yol dokusu (bkz. arac.py).

Ölçek: 1 şerit = 5,8 birim (58 çizim pikseli), yol genişliği = 19,33 birim, yol dokusu 44,8 birimde (oyunda 16 m) bir tekrar eder.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

YOL = 58 / 0.3 / 10
BOY = 44.8


# ---------------------------------------------------------------- koşucu
def kosucu(ad, poz, kuyruk=0.0, donuk=90):
    def f():
        sincap('zip', poz, donuk, kuyruk, (1.05, 1.18, 0.60) if ad != 'kay' else (1.0, 1.0, 0.42))
        cekim(ad, 62, 62, 31, 55, 6, 18)
    return ad, f


def kosucular():
    P = K.kareler()
    n = 8
    L = []
    for i in range(n):
        a = 2 * math.pi * i / n
        p = dict(P[f'kosu_{i}'], kuyruk_yat=0.25, kuyruk=0.25 * math.sin(2 * a), agiz='gulus')
        L.append(kosucu(f'kos_{i}', p, 15 * math.sin(a)))
    L.append(kosucu('yukari', dict(P['yukari'], kuyruk_yat=0.35), 5))
    L.append(kosucu('tepe', dict(P['tepe'], kuyruk_yat=0.2), -4))
    L.append(kosucu('asagi', dict(P['asagi'], kuyruk_yat=0.0), -8))
    kay = K.poz(kalca=-0.30, egil=30, ezil=0.60, bas=(0, -24, 0), ayak_l=(0.95, 0.0, 0), ayak_r=(-0.75, 0.0, -14), el_l=(-0.75, 1.65, 1.55), el_r=(-0.60, 1.60, 1.70),
                kuyruk=-0.3, kuyruk_yat=0.6, kulak=-48, atki=1.2, atki_kalk=1.3, agiz='acik')
    L.append(kosucu('kay', kay, 0))
    return L


# ---------------------------------------------------------------- engeller ve kapı
AHSAP = lambda: malzeme('ahsap', '#8f5a30', 0.75, gurultu=0.12, gurultu_olcek=1.6)
AHSAP2 = lambda: malzeme('ahsap2', '#c98b4e', 0.65, gurultu=0.10, gurultu_olcek=1.4)


def kutuk():
    KB, IC, IC2 = malzeme('kabuk', '#8a5630', 0.85, gurultu=0.16, gurultu_olcek=2.2), malzeme('kesit', '#f0c48a', 0.7), malzeme('halka', '#c98f55', 0.7)
    tomruk(0.90, 4.7, KB, IC, IC2, (0, 0, 0.90), 20)
    YS = malzeme('yosun', '#6cc044', 0.8, r2='#9be05c', aralik=(1.0, 1.9))
    kaynastir('yosun', [(-1.2, -0.15, 1.52, 0.55, 0.62, 0.22), (-0.6, -0.1, 1.55, 0.5, 0.55, 0.2), (0.9, -0.2, 1.52, 0.6, 0.6, 0.2)], YS, aralik=0.06, yumusat=3)
    boru('dal', [(0.6, -0.55, 1.2), (0.8, -0.8, 1.75), (1.05, -0.85, 2.15)], (0.20, 0.15, 0.10), KB, C.KOK, n=10, seg=14)
    kure('yaprak', (1.22, -0.88, 2.32), (0.32, 0.10, 0.19), YS, C.KOK, rot=(0, -30, 0))
    m = malzeme('msapka', '#ff5a4d', 0.35, kaplama=0.5)
    for x, b in ((0.35, 0.55), (0.85, 0.4)):
        boru('msap', [(x, -1.35, 0.0), (x, -1.38, b)], (0.13, 0.11), malzeme('msap', '#fff3df', 0.6), C.KOK, n=6, seg=12)
        kure('msapka', (x, -1.38, b), (0.33, 0.33, 0.24), m, C.KOK, sekil=lambda a, c, z: (a, c, max(z, -0.15)), seg=24, hal=16)
        kure('benek', (x - 0.08, -1.68, b + 0.12), 0.055, malzeme('beyaz', '#ffffff', 0.3, isima=0.55), C.KOK, seg=10, hal=8)
    cekim('kutuk', 62, 32, 31, 28, 5, 14)


def kaya():
    M = malzeme('kaya', '#7d8797', 0.8, r2='#b9c2cf', aralik=(-0.7, 0.9), gurultu=0.08, gurultu_olcek=1.4)
    tas((-0.35, 0.1, 1.15), (1.95, 1.4, 2.15), M, 5)
    tas((1.35, -0.25, 0.65), (1.10, 0.95, 1.15), M, 11)
    tas((-1.65, -0.45, 0.42), (0.80, 0.70, 0.72), M, 8)
    YS = malzeme('yosun', '#6cc044', 0.8, r2='#9be05c', aralik=(1.0, 1.9))
    G = malzeme('cayirot', '#5cb83e', 0.7)
    rnd = random.Random(4)
    for x in (-2.2, -0.7, 0.5, 2.2):
        ot(x, -1.15, 0, G, 0.7, 5, rnd)
    kaynastir('yosun', [(-0.5, -0.5, 2.75, 0.75, 0.6, 0.26), (0.15, -0.3, 2.60, 0.6, 0.5, 0.24)], YS, aralik=0.06, yumusat=4)
    cekim('kaya', 58, 46, 29, 40, 5, 14)


def dal():
    """Alçak dal: iki kütük arasında yapraklı sırık; altından kayılır."""
    KB = malzeme('kabuk', '#8a5630', 0.85, gurultu=0.16, gurultu_olcek=2.2)
    Y1, Y2 = malzeme('dyap', '#3f9f46', 0.7, r2='#7fd04f', aralik=(-0.6, 0.6)), malzeme('dyap2', '#63bb3f', 0.7, r2='#a6e35a', aralik=(-0.6, 0.6))
    for x in (-2.55, 2.55):
        boru('direk', [(x, 0, -0.05), (x * 1.01, 0, 1.6), (x, 0, 3.5)], (0.42, 0.33, 0.30), KB, C.KOK, n=16, seg=22, kabart=lambda t, a: 1 + 0.05 * math.cos(9 * a))
        boru('ip', [(x + 0.36 * math.cos(2 * math.pi * i / 12), 0.36 * math.sin(2 * math.pi * i / 12) - 0.05, 2.95) for i in range(13)], [0.11] * 13, malzeme('ip', '#f4d9a4', 0.8), C.KOK, n=30, seg=10)
    boru('sirik', [(-3.0, -0.25, 2.90), (0, -0.30, 2.75), (3.0, -0.25, 2.95)], (0.27, 0.23, 0.25), KB, C.KOK, n=24, seg=20, kabart=lambda t, a: 1 + 0.05 * math.cos(8 * a + 12 * t))
    rnd = random.Random(7)
    for i in range(34):
        u = (i + rnd.uniform(0.1, 0.9)) / 34
        x = -2.25 + 4.5 * u
        yon = 1 if i % 3 else -0.75
        kure('yaprak', (x, -0.45 - rnd.uniform(0, 0.35), 2.80 + yon * rnd.uniform(0.25, 0.85)), (0.52, 0.08, 0.27), Y1 if i % 2 else Y2, C.KOK, rot=(rnd.uniform(-25, 25), rnd.uniform(-75, 75), rnd.uniform(-20, 20)), sekil=lambda a, b, c: (a, b, c * (1 - 0.4 * a * a)), seg=20, hal=12)
    for x in (-1.3, 0.2, 1.5):
        kure('meyve', (x, -0.82, 2.35), 0.20, malzeme('meyve#ff4d5e', '#ff4d5e', 0.3, kaplama=0.6), C.KOK, seg=20, hal=12)
    cekim('dal', 70, 48, 35, 43, 5, 14)


def kapi():
    """Cevap kapısı: altından koşulan tabela; yazıyı oyun yazar (pano: genişlik 50, yükseklik 21 çizim pikseli)."""
    A, B = AHSAP(), AHSAP2()
    PANO = malzeme('pano', '#fff2cf', 0.6)
    for x in (-2.55, 2.55):
        boru('direk', [(x, 0.15, -0.05), (x, 0.15, 3.0), (x, 0.15, 7.7)], (0.34, 0.27, 0.27), A, C.KOK, n=18, seg=20)
        kure('topuz', (x, 0.15, 7.85), 0.38, malzeme('pirinc', '#ffd257', 0.25, kaplama=0.6), C.KOK)
        tas((x + 0.1, -0.1, 0.1), (0.62, 0.55, 0.5), malzeme('ktas', '#97a1b0', 0.8, r2='#c6ced9', aralik=(-0.6, 0.7)), 3 + int(x > 0))
    kutu('cerceve', (0, -0.10, 6.10), (5.75, 0.55, 2.90), B, pah=0.22)
    kutu('pano', (0, -0.36, 6.10), (5.05, 0.22, 2.20), PANO, pah=0.10)
    for x in (-2.66, 2.66):
        for z in (5.0, 7.2):
            kure('civi', (x, -0.42, z), 0.10, malzeme('pirinc', '#ffd257', 0.25, kaplama=0.6), C.KOK, seg=12, hal=8)
    cekim('kapi', 66, 94, 33, 88, 5, 10)


def camur():
    M = malzeme('camur', '#7a4d2a', 0.18, kaplama=0.7, r2='#96643a', aralik=(-0.2, 0.3))
    kaynastir('camur', [(0, 0, 0, 2.3, 1.9, 0.20), (-1.6, 0.5, 0, 1.2, 1.1, 0.18), (1.7, -0.4, 0, 1.3, 1.2, 0.18), (0.6, 1.3, 0, 1.2, 0.9, 0.16)], M, aralik=0.07, yumusat=5)
    for x, y, r in ((-2.4, -0.9, 0.24), (2.6, 0.9, 0.2), (-0.8, 0.2, 0.30), (0.9, -0.5, 0.22)):
        kure('damla', (x, y, 0.12), (r, r, r * 0.5), M, C.KOK, seg=20, hal=12)
    cekim('camur', 66, 26, 33, 13, 4, 20)


def toz():
    kaynastir('toz', [(-0.7, 0, 0.55, 0.6), (0.1, 0, 0.85, 0.75), (0.85, 0, 0.5, 0.55), (0.2, -0.3, 0.4, 0.6)], malzeme('toz', '#e8d9c0', 0.95, r2='#fffaf0', aralik=(0, 1.6), sss=0.2), aralik=0.07, yumusat=5)
    cekim('toz', 32, 24, 16, 20, 3, 14)


# ---------------------------------------------------------------- yol kenarı
def kenarlar():
    rnd = random.Random(2)
    cayirot = lambda: malzeme('cayirot', '#5cb83e', 0.7)

    def cicekler():
        for x, r, b in ((-1.2, '#ff7fa8', 1.1), (-0.45, '#ffffff', 1.4), (0.35, '#ffb03a', 1.0), (1.1, '#b98bff', 1.3)):
            cicek(x, rnd.uniform(-0.3, 0.3), 0, r, 2.0, b * 0.55)
        for x in (-1.6, 0, 1.5):
            ot(x, 0.2, 0, cayirot(), 0.9, 5, rnd)
        cekim('c_cicek', 48, 28, 24, 24, 4, 14)

    def mantar():
        for x, b, r in ((-0.5, 1.5, 1.05), (0.8, 0.95, 0.75), (-1.3, 0.7, 0.5)):
            boru('sap', [(x, 0, -0.05), (x + 0.05, 0, b)], (r * 0.36, r * 0.28), malzeme('msap', '#fff3df', 0.6), C.KOK, n=8, seg=18)
            kure('sapka', (x, 0, b), (r, r, r * 0.75), malzeme('msapka', '#ff5a4d', 0.35, kaplama=0.5), C.KOK, sekil=lambda a, c, z: (a, c, max(z, -0.12)), seg=44, hal=28)
            for k, (dx, dz) in enumerate(((-0.45, 0.35), (0.35, 0.28), (0.0, 0.62), (0.62, 0.12))):
                yy = -math.sqrt(max(0, 1 - dx * dx - dz * dz)) * r
                kure('benek', (x + dx * r, yy, b + dz * r * 0.75), (0.13 * r, 0.05, 0.12 * r), malzeme('benek', '#fff6ea', 0.5), C.KOK, seg=14, hal=8)
        ot(1.5, 0, 0, cayirot(), 0.8, 5, rnd)
        cekim('c_mantar', 42, 32, 21, 28, 4, 14)

    def kar_kaya():
        M = malzeme('kkaya', '#8c98b5', 0.8, r2='#c3cde2', aralik=(-0.7, 0.9))
        KAR = malzeme('kar', '#ffffff', 0.6, sss=0.25, r2='#dfeeff', aralik=(9, 1))
        tas((0, 0, 0.9), (1.7, 1.3, 1.5), M, 21)
        tas((1.5, -0.3, 0.5), (0.95, 0.85, 0.85), M, 23)
        kaynastir('kar', [(-0.3, -0.2, 1.95, 1.0, 0.8, 0.35), (0.5, 0, 1.85, 0.8, 0.7, 0.32), (1.5, -0.35, 1.05, 0.65, 0.55, 0.25)], KAR, aralik=0.07, yumusat=4)
        kaynastir('yigin', [(-1.5, -0.6, 0.0, 1.1, 0.8, 0.45), (0.2, -0.9, 0.0, 1.6, 0.8, 0.42), (2.0, -0.6, 0, 1.0, 0.8, 0.38)], KAR, aralik=0.07, yumusat=4)
        cekim('k_kaya', 64, 40, 30, 34, 4, 14)

    def kristaller():
        for x, r, b, t, renk_ in ((0, 0.62, 3.6, 2, '#58e6ff'), (-0.95, 0.42, 2.3, -16, '#8f9bff'), (0.95, 0.45, 2.6, 15, '#62f0c0'), (0.35, 0.3, 1.5, 28, '#8f9bff')):
            kristal((x, -abs(x) * 0.2, -0.05), r, b, malzeme('ck' + renk_, renk_, 0.15, isima=0.55, kaplama=0.5), rot=(0, t, 20))
        kaynastir('yigin', [(-0.9, -0.5, 0.0, 1.1, 0.8, 0.42), (0.8, -0.6, 0.0, 1.3, 0.8, 0.40)], malzeme('kar', '#ffffff', 0.6, sss=0.25, r2='#dfeeff', aralik=(9, 1)), aralik=0.07, yumusat=4)
        cekim('k_kristal', 48, 48, 24, 42, 4, 14)

    def sar(ad, w, h, ay, f, kat=4):
        def g():
            f()
            cekim(ad, w, h, w / 2, ay, kat, 14)
        return ad, g
    return [
        sar('c_agac', 74, 100, 94, lambda: yaprakli('#43a53c', '#9ae052', '#7a4a2b', '#a86f42', 1, '#ff5d5d')),
        sar('c_agac2', 74, 100, 94, lambda: yaprakli('#2f9a55', '#7fd873', '#7a4a2b', '#a86f42', 5, boy=0.92)),
        sar('c_cam', 62, 112, 106, lambda: cam_agaci('#2c8a57', '#6fca68', '#7a4a2b')),
        sar('c_cali', 50, 34, 28, lambda: cali('#3f9f46', '#93db57', 3, '#ff5d7a')),
        ('c_cicek', cicekler), ('c_mantar', mantar),
        sar('s_agac', 74, 100, 94, lambda: yaprakli('#e0701c', '#ffc044', '#6e4530', '#a06a48', 2)),
        sar('s_agac2', 74, 100, 94, lambda: yaprakli('#c9402f', '#ff8f4a', '#6e4530', '#a06a48', 7, boy=0.94)),
        sar('s_cam', 62, 112, 106, lambda: cam_agaci('#5c7f35', '#b3bf4e', '#6e4530')),
        sar('s_cali', 50, 34, 28, lambda: cali('#d98a24', '#ffd35c', 6, '#c9302f')),
        sar('k_cam', 62, 112, 106, lambda: cam_agaci('#2d7a6d', '#5fb39a', '#6a4a3c', kar=True)),
        sar('k_cam2', 54, 92, 86, lambda: cam_agaci('#37867e', '#74c2ad', '#6a4a3c', 3, kar=True, boy=0.8)),
        ('k_kaya', kar_kaya), ('k_kristal', kristaller),
    ]


# ---------------------------------------------------------------- yol dokusu (tepeden)
ZEMIN = {
    'cayir': dict(cim='#69c244', koyu='#5fb83d', acik='#76cc4c', yol='#dba96e', yol2='#d09d62', yol3='#e3b47b', kenar='#f3d9ac', tas='#b9b2a8', serpme=('#ffffff', '#ffd45c', '#ff9fbe')),
    'guz': dict(cim='#cfa945', koyu='#c49c3c', acik='#d9b650', yol='#b98358', yol2='#ae784e', yol3='#c48f63', kenar='#e6c493', tas='#a89c92', serpme=('#e8641f', '#ffb52e', '#c93a2c')),
    'kar': dict(cim='#e6effc', koyu='#d9e6f8', acik='#f3f8ff', yol='#a9b8d4', yol2='#9fafcd', yol3='#b5c3dc', kenar='#dfeaf9', tas='#8593b3', serpme=('#ffffff', '#cfe4ff', '#ffffff')),
}


def zemin(t):
    R = ZEMIN[t]
    m = lambda ad, p=0.9: malzeme('z' + t + ad, R[ad], p)

    def kur(genis):
        rnd = random.Random(31)
        W = genis / 2 + 3
        nesne('cim', [(-W, -BOY, -0.5), (W, -BOY, -0.5), (W, BOY, -0.5), (-W, BOY, -0.5)], [(0, 1, 2, 3)], m('cim'), C.KOK, duz=True)

        def leke(x, y, rx, ry, mm, z=0.0, h=0.12, rot=0):
            for k in (-1, 0, 1):
                if abs(y + k * BOY) < BOY / 2 + ry + 1:
                    kure('leke', (x, y + k * BOY, z), (rx, ry, h), mm, C.KOK, rot=(0, 0, rot), seg=28, hal=10)
        for i in range(round(genis * 7)):                          # çim öbekleri: küçük tümsekler
            x = rnd.uniform(-W, W)
            r = rnd.choice((0.35, 0.5, 0.8, 1.2))
            leke(x, rnd.uniform(-BOY / 2, BOY / 2), r * rnd.uniform(0.8, 1.4), r * rnd.uniform(0.8, 1.3), m('koyu') if i % 2 else m('acik'), -0.5, r * 0.22, rnd.uniform(0, 90))
        # yol: kenarı dalgalı bant (dalga BOY'da tekrar eder)
        for gen, mm, z in ((YOL / 2 + 0.55, m('kenar'), -0.22), (YOL / 2, m('yol'), -0.12)):
            n = 180
            v, f = [], []
            for k in range(n + 1):
                y = -BOY + 2 * BOY * k / n
                a = 2 * math.pi * y / BOY
                d = 0.22 * math.sin(3 * a + 1) + 0.14 * math.sin(7 * a) + 0.08 * math.sin(13 * a + 2)
                e = 0.20 * math.sin(4 * a + 2) + 0.14 * math.sin(6 * a + 1) + 0.08 * math.sin(11 * a)
                v += [(-gen + d - 0.35, y, z - 0.35), (-gen + d, y, z), (gen + e, y, z), (gen + e + 0.35, y, z - 0.35)]
            for k in range(n):
                for j in range(3):
                    f.append((4 * k + j, 4 * k + j + 1, 4 * k + j + 5, 4 * k + j + 4))
            nesne('yol', v, f, mm, C.KOK)
        for i in range(150):
            leke(rnd.uniform(-YOL / 2 + 0.8, YOL / 2 - 0.8), rnd.uniform(-BOY / 2, BOY / 2), rnd.uniform(0.3, 1.3), rnd.uniform(0.3, 1.1), m('yol2') if i % 2 else m('yol3'), -0.12, 0.05)
        for x in (-YOL * 0.15, YOL * 0.15):                        # şerit çizgileri: yolun içine gömülü açık taşlar
            for k in range(-4, 5):
                kutu('serit', (x, k * BOY / 4 + 1, -0.08), (0.42, 5.0, 0.16), m('kenar', 0.7), pah=0.07)
        for i in range(70):                                        # kenar taşları
            yan = 1 if i % 2 else -1
            r = rnd.uniform(0.22, 0.60)
            leke(yan * (YOL / 2 + rnd.uniform(-0.1, 0.9)), rnd.uniform(-BOY / 2, BOY / 2), r, r * rnd.uniform(0.75, 1.1), m('tas', 0.8), -0.12, r * 0.55, rnd.uniform(0, 90))
        for i in range(round(genis * 1.5)):                        # çiçek / yaprak / kar serpintisi
            x = rnd.choice((-1, 1)) * rnd.uniform(YOL / 2 + 1.2, W)
            leke(x, rnd.uniform(-BOY / 2, BOY / 2), rnd.uniform(0.12, 0.24), rnd.uniform(0.10, 0.2), malzeme('zs' + t + str(i % 3), R['serpme'][i % 3], 0.7), -0.38, 0.1, rnd.uniform(0, 180))

    def f():
        geri = isik_ayari(0.72, 0.5, 0.25, 0.9)
        kur(2.4 * YOL)
        cekim(f'yol_{t}', round(2.4 * YOL * 10), round(BOY * 10), 0, 0, 3.2, 90)
        yeni()
        kur(6.5 * YOL)
        cekim(f'yoluzak_{t}', round(6.5 * YOL * 10), round(BOY * 10), 0, 0, 0.9, 90)
        geri()
    return f


# ---------------------------------------------------------------- ufuk
def ufuk(t):
    R = {
        'cayir': dict(dag=('#8fc7e6', '#c9ecf7'), tepe1=('#8fd3b0', '#b6e8b8'), tepe2=('#6fc56a', '#a3de74'), agac=('#4fae63', '#6cc063'), kar=False),
        'guz': dict(dag=('#b7b4d8', '#e6d3e0'), tepe1=('#e0b878', '#f2d69a'), tepe2=('#d99a45', '#efc464'), agac=('#d9702c', '#e8a03a'), kar=False),
        'kar': dict(dag=('#7f9bd0', '#f4f9ff'), tepe1=('#a9c4ec', '#cfe0f8'), tepe2=('#c4d8f4', '#e2edfc'), agac=('#4f8f92', '#68a5a4'), kar=True),
    }[t]

    def f():
        rnd = random.Random(8)
        T = 190.0
        for i in range(9):                                         # sıradağlar
            x = -T / 2 + T * (i + rnd.uniform(0.25, 0.75)) / 9
            b, r = rnd.uniform(15, 25), rnd.uniform(12, 17)
            M = malzeme(f'dag{t}{i}', R['dag'][0], 0.95, r2=R['dag'][1], aralik=(b * (0.20 if R['kar'] else 0.35), b * (0.62 if R['kar'] else 1.0)))
            D = rnd.uniform(0, 6)
            kure('dag', (x, 70 + 3 * (i % 3), -2), (r, r * 0.7, b), M, C.KOK, sekil=lambda a, c, z, D=D: (a * (1 - 0.93 * max(0, z)) * (1 + 0.13 * math.cos(5 * math.atan2(c, a) + D) + 0.05 * math.cos(11 * math.atan2(c, a))), c * (1 - 0.93 * max(0, z)), z), seg=80, hal=50)
        for n, y, r, bas, mm, z in ((9, 45, 17, 0.50, 'tepe1', -3), (10, 22, 15, 0.42, 'tepe2', -4)):
            M = malzeme(mm + t, R[mm][0], 0.95, r2=R[mm][1], aralik=(1, 7))
            for i in range(n):
                x = -T / 2 + T * (i + rnd.uniform(0.1, 0.9)) / n
                kure('tepe', (x, y + 0.3 * i, z), (r * rnd.uniform(0.9, 1.3), r * 0.5, r * bas * rnd.uniform(0.8, 1.2)), M, C.KOK, seg=72, hal=40)
        gv = malzeme('ugv', '#8a6a52', 0.9)
        for i in range(34):
            x, b = -T / 2 + T * (i + rnd.uniform(0, 1)) / 34, rnd.uniform(1.1, 2.0)
            C.agac(x, 14, rnd.uniform(0.2, 1.2), b, gv, malzeme(f'uy{t}{i % 2}', R['agac'][i % 2], 0.9), rnd, 1 if R['kar'] or i % 3 == 0 else 0)
        kutu('taban', (0, 13, -3.4), (T + 30, 2, 7.0), malzeme('tepe2' + t, R['tepe2'][0], 0.95), pah=0.3)
        geri = isik_ayari(0.85, 0.8, 0.6, 0.9) if R['kar'] else None
        cekim(f'ufuk_{t}', 1600, 280, 800, 262, 1.25, 4)
        if geri:
            geri()
    return f


def bulut(i, w, h):
    def f():
        rnd = random.Random(60 + i)
        W = w / 10 - 1.6
        KU = [(-W / 2 + 0.6 + (W - 1.2) * (k + 0.5) / 5, 0, 0.15 + 0.45 * q, q * h / 40) for k, q in ((k, 0.55 + 0.75 * math.sin(math.pi * (k + 0.5) / 5) * rnd.uniform(0.8, 1.15)) for k in range(5))]
        kaynastir('bulut', KU + [(0, 0, 0.18, W / 2 - 0.75, 0.8, 0.62)], malzeme('bulut', '#dcebfb', 0.9, r2='#ffffff', aralik=(-1.2, 1.0), sss=0.2), aralik=0.08, yumusat=6)
        cekim(f'bulut_{i}', w, h, w / 2, h * 0.72, 2, 10)
    return f


def ay():
    A, B = malzeme('ay', '#ffe9a8', 0.7, isima=0.55, r2='#fff8df', aralik=(-1.4, 1.4)), malzeme('ayc', '#f0cf7e', 0.8, isima=0.35)
    kure('ay', (0, 0, 0), 1.6, A, C.KOK, seg=64, hal=40)
    for x, z, r in ((-0.6, 0.5, 0.34), (0.55, 0.75, 0.22), (0.35, -0.35, 0.40), (-0.55, -0.7, 0.24), (1.0, 0.05, 0.18)):
        y = -math.sqrt(1.6 * 1.6 - x * x - z * z)
        kure('krater', (x, y, z), (r, 0.10, r), B, C.KOK, rot=(-math.degrees(math.asin(z / 1.6)), 0, math.degrees(math.asin(x / 1.6))), seg=28, hal=14)
    cekim('ay', 36, 36, 18, 18, 4, 4)


# ---------------------------------------------------------------- menü kapağı
def kapak():
    """Menüdeki büyük resim: Zıp kapının altından bize doğru koşuyor."""
    p = dict(K.kareler()['kosu_1'], agiz='acik', kuyruk_yat=0.2)
    sincap('zip', p, -68, 6)
    cekim('zip', 66, 66, 30, 58, 9, 12)


isler = kosucular() + [('kutuk', kutuk), ('kaya', kaya), ('dal', dal), ('kapi', kapi), ('camur', camur), ('toz', toz)]
isler += [(f'jeton_{i}', lambda i=i: (jeton(i), cekim(f'jeton_{i}', 22, 22, 11, 11, 5, 8))) for i in range(8)]
isler += kenarlar() + [(f'zemin_{t}', zemin(t)) for t in ZEMIN] + [(f'ufuk_{t}', ufuk(t)) for t in ('cayir', 'guz', 'kar')]
isler += [(f'bulut_{i}', bulut(i, w, h)) for i, (w, h) in enumerate(((150, 56), (110, 44)))] + [('ay', ay), ('zip', kapak)]
calistir(isler)
