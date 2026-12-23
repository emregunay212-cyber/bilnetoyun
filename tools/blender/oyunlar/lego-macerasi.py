"""Vinç Ustası (lego-macerasi): geçmeli yapı parçaları, altı yapının parçaları, vinç, kabin, Usta Zıp, şantiye (bkz. arac.py).

Parça ölçüsü: 64 x 44 çizim pikseli bir kat. Dayanak noktası ÖN YÜZÜN alt ortasıdır; ön yüz hep y = 0'dadır, derinlik arkaya gider:
üst üste konan parçalar birebir oturur. Bulutlar ve toz: cevap-kosusu.py çizimleri (kitaplıktan, hazır klasörü). Tuğlanın üstünde tek köşeli çıkıntı, altında ona uyan yuva vardır (kendi tasarımımız).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

EG = 10                                       # kamera eğimi
W = 6.4                                       # parça genişliği
H = 4.4 / math.cos(math.radians(EG))          # bir kat (ekranda tam 44 piksel)
D = 3.6                                       # derinlik
PI2 = 2 * math.pi

LACI, LACI2 = '#2b3f6b', '#4a639b'
TURUNCU, TURUNCU2 = '#f47b20', '#ffa03f'


def M(ad, r, r2=None, p=0.42, kap=0.35, ar=(0, H), **k):
    return malzeme(ad, r, p, kaplama=kap, r2=r2, aralik=ar, **k)


KIRMIZI = lambda: M('kirmizi', '#c62a20', '#e2453a')
MAVI = lambda: M('mavi', '#2469cf', '#4594f0')
YESIL = lambda: M('yesil', '#23985a', '#46c67c')
SARI = lambda: M('sari', '#f5b01c', '#ffd047')
BEYAZ = lambda: M('beyazp', '#e6e6ea', '#fbfbf6')
KREM = lambda: M('kremp', '#f4e6cb', '#fff6e2')
LACIVERT = lambda: M('lacivert', LACI, LACI2, 0.45)
TURUNCUM = lambda: M('turuncu', TURUNCU, TURUNCU2, 0.42)
CAM = lambda: malzeme('camp', '#8fd8f7', 0.12, kaplama=0.8, r2='#d6f3ff', aralik=(0, H), isima=0.18)
CAMSARI = lambda: malzeme('camsari', '#ffd85a', 0.2, kaplama=0.6, isima=0.55)
AHSAP = lambda: malzeme('ahsapv', '#b9753c', 0.65, gurultu=0.12, gurultu_olcek=1.5)
AHSAP2 = lambda: malzeme('ahsapv2', '#dba262', 0.6, gurultu=0.10, gurultu_olcek=1.3)
KOYU = lambda: malzeme('koyup', '#26304a', 0.6)
TAS = lambda: M('tasp', '#b3acd6', '#cfc9ea', 0.62, 0.1)
TAS2 = lambda: M('tasp2', '#d9d4f0', '#e9e5fa', 0.6, 0.1)
METAL = lambda: malzeme('metalp', '#c9d2e3', 0.28, kaplama=0.5, r2='#f0f4fb', aralik=(0, H))
CELIK = lambda: malzeme('celik', '#7f92bd', 0.3, kaplama=0.6, r2='#aebbdb', aralik=(-2.4, 0.4))
ALTIN = lambda: malzeme('altinp', '#ffc42e', 0.22, kaplama=0.8, r2='#ffe07a', aralik=(0, H), isima=0.10)
BETON = lambda: malzeme('beton', '#b7b3a8', 0.85, r2='#d6d2c5', aralik=(0, 2), gurultu=0.06, gurultu_olcek=1.6)


# ---------------------------------------------------------------- mesh yardımcıları
def L(ad, cevre, y0, kalin, mal, pah=0.10, eb=None):
    """levha: ön yüzü y0'da, arkaya doğru `kalin`."""
    return levha(ad, cevre, kalin, mal, eb, y=y0 + kalin / 2, pah=pah)


def dik(x0, x1, z0, z1, r=0.0, n=6):
    return yuvarlak(x0, x1, z0, z1, r, n) if r else [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def daire(r, x=0.0, z=0.0, n=48):
    return [(x + r * math.cos(PI2 * i / n), z + r * math.sin(PI2 * i / n)) for i in range(n)]


def kemer(g, z0, z1, n=14):
    """Üstü yarım daire olan kapı/pencere çevresi: yarı genişlik g, tepe z1."""
    return [(-g, z0), (g, z0)] + [(g * math.cos(math.pi * i / n), z1 - g + g * math.sin(math.pi * i / n)) for i in range(n + 1)]


def torna(ad, profil, mal, yer=(0, 0, 0), seg=72, eb=None, rot=(0, 0, 0), pay=0.07):
    """Döner gövde: [(yarıçap, z)]; köşelerin iki yanına ek halka konur ki kenarlar yuvarlak ama belirgin olsun."""
    P = []
    for i, (r, z) in enumerate(profil):
        if 0 < i < len(profil) - 1:
            for q in (i - 1, None, i + 1):
                if q is None:
                    continue
                dx, dz = profil[q][0] - r, profil[q][1] - z
                u = math.hypot(dx, dz) or 1
                k = min(pay, u * 0.45) / u
                P.append((r + dx * k, z + dz * k))
        else:
            P.append((r, z))
    v, f = [], []
    for r, z in P:
        v += [(r * math.cos(PI2 * j / seg), r * math.sin(PI2 * j / seg), z) for j in range(seg)]
    for i in range(len(P) - 1):
        for j in range(seg):
            f.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    if profil[0][0] > 0.01:
        f.append(tuple(range(seg - 1, -1, -1)))
    if profil[-1][0] > 0.01:
        f.append(tuple((len(P) - 1) * seg + j for j in range(seg)))
    o = nesne(ad, v, f, mal, eb or C.KOK)
    o.location = yer
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def cubuk(a, b, r, mal, eb=None, seg=14):
    return boru('cubuk', [a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), b], (r, r, r), mal, eb or C.KOK, n=4, seg=seg)


# ---------------------------------------------------------------- geçmeli gövde
CU, CA, CB = 1.05, 1.35, 0.66                 # çıkıntı: üst ve alt yarı genişlik, boy


def silüet(cikinti=True, yuva=True, x0=-W / 2 + 0.05, x1=W / 2 - 0.05, h=H):
    P = [(x0, 0)]
    if yuva:
        P += [(-CA - 0.06, 0), (-CU - 0.06, CB + 0.05), (CU + 0.06, CB + 0.05), (CA + 0.06, 0)]
    P += [(x1, 0), (x1, h - 0.03)]
    if cikinti:
        P += [(CA, h - 0.03), (CU, h + CB), (-CU, h + CB), (-CA, h - 0.03)]
    return P + [(x0, h - 0.03)]


def gov(mal, cikinti=True, yuva=True, kabartma=None, **k):
    """Tuğla gövdesi; kabartma: ön yüzde yumuşak kabarık pano."""
    L('tugla', silüet(cikinti, yuva, **k), 0, D, mal, pah=0.17)
    if kabartma:
        L('pano', dik(-2.45, 2.45, 1.20, H - 0.62, 0.45), -0.13, 0.5, kabartma, pah=0.12)


def par(ad, f, sol=8, sag=8, ust=16, alt=4, kat=3.5):
    """Parça çekimi: bir hücre (64 x 44) + taşma payları."""
    def is_():
        f()
        cekim(ad, W * 10 + sol + sag, 44 + ust + alt, 32 + sol, 44 + ust, kat, EG)
    return ad, is_


# ---------------------------------------------------------------- düz tuğlalar
def tugla(koyu, acik, ad):
    def f():
        gov(M('t_' + ad, koyu, acik), kabartma=M('tk_' + ad, acik, acik))
    return f


# ---------------------------------------------------------------- 1. kulübe
def kapi(duvar, kap, kap2, ad):
    def f():
        gov(duvar(), yuva=False)
        L('kasa', kemer(1.62, 0.02, 3.98), -0.16, 0.5, KREM(), pah=0.09)
        L('kapi', kemer(1.24, 0.02, 3.62), -0.26, 0.4, M('kapi_' + ad, kap, kap2), pah=0.07)
        for x in (-0.42, 0.42):
            L('oluk', dik(x - 0.05, x + 0.05, 0.35, 2.2, 0), -0.275, 0.1, M('kapik_' + ad, kap, kap), pah=0.02)
        L('cam', daire(0.46, 0, 2.72), -0.30, 0.2, CAM(), pah=0.05)
        kure('tokmak', (0.82, -0.42, 1.62), 0.17, ALTIN(), C.KOK, seg=20, hal=12)
        kutu('esik', (0, -0.42, 0.13), (3.7, 1.0, 0.28), BETON(), pah=0.08)
        for s in (-1, 1):                                 # duvarda iki küçük kabartma
            L('kab', dik(s * 2.42 - 0.36, s * 2.42 + 0.36, 0.7, 3.5, 0.2), -0.10, 0.3, M('tk_duvar', '#e2453a', '#e2453a') if duvar is KIRMIZI else KREM(), pah=0.07)
    return f


def pencere():
    gov(KIRMIZI())
    L('cerceve', dik(-1.95, 1.95, 1.12, 4.02, 0.28), -0.16, 0.5, KREM(), pah=0.09)
    L('cam', dik(-1.56, 1.56, 1.48, 3.66, 0.16), -0.22, 0.3, CAM(), pah=0.05)
    kutu('dikme', (0, -0.22, 2.57), (0.24, 0.22, 2.3), KREM(), pah=0.05)
    kutu('yatay', (0, -0.22, 2.62), (3.3, 0.22, 0.22), KREM(), pah=0.05)
    kutu('saksi', (0, -0.50, 1.02), (4.0, 0.62, 0.52), AHSAP(), pah=0.10)
    rnd = random.Random(5)
    YP = malzeme('yaprakp', '#3fae4e', 0.7, r2='#82d35c', aralik=(1.1, 1.9))
    kaynastir('ot', [(-1.7 + 0.42 * i, -0.55, 1.36 + 0.10 * (i % 2), 0.30, 0.26, 0.22) for i in range(9)], YP, aralik=0.06, yumusat=3)
    for i in range(5):
        kure('cicek', (-1.55 + 0.78 * i, -0.80, 1.56 + rnd.uniform(-0.05, 0.12)), (0.23, 0.16, 0.21), M('cic%d' % (i % 2), ('#ffd23f', '#ff8fb0')[i % 2], None, 0.5, 0.2), C.KOK, seg=16, hal=10)


def cati_yarim(yon):
    """Çatının bir yarısı: alınlık duvarı + kalın eğik dam. yon -1: sol, 1: sağ."""
    def f():
        s = -yon                                          # tepe hangi yanda
        t = H * 1.10
        L('alin', [(-3.12 * s, 0.0), (3.18 * s, 0.0), (3.18 * s, t - 0.35)][::s], 0.1, D - 0.2, KIRMIZI(), pah=0.06)
        L('yarimcam', [(3.18 * s, 1.2)] + [(3.18 * s - 1.05 * s * math.sin(math.pi * i / 12), 2.25 - 1.05 * math.cos(math.pi * i / 12)) for i in range(13)], 0.0, 0.3, KREM(), pah=0.03)
        L('yarimcam2', [(3.18 * s, 1.5)] + [(3.18 * s - 0.75 * s * math.sin(math.pi * i / 12), 2.25 - 0.75 * math.cos(math.pi * i / 12)) for i in range(13)], -0.05, 0.3, CAMSARI(), pah=0.02)
        A, B = (-3.95 * s, -0.62), (3.2 * s, t + 0.02)        # damın alt çizgisi
        ux, uz = (B[0] - A[0]) / 5, (B[1] - A[1]) / 5
        L('damalt', [A, B, (B[0], B[1] + 0.95), (A[0] - 0.10 * s, A[1] + 0.62)][::s], -0.30, D + 0.4, M('dam2', '#1c55ad', '#2469cf'), pah=0.10)
        for i in range(5):                                # aşağıdakinin üstüne binen beş kiremit sırası
            x, z = A[0] + ux * i, A[1] + uz * i
            xs = B[0] if i == 4 else x + ux * 1.10
            zs = z + uz * (1 if i == 4 else 1.10)
            L('kiremit', [(x - 0.12 * s, z + 0.42), (xs, zs + 0.52), (xs, zs + 1.06), (x - 0.22 * s, z + 1.22)][::s], -0.48, D + 0.7, MAVI(), pah=0.13)
        if yon == 1:                                      # baca
            kutu('baca', (0.4, 2.2, t - 0.1), (1.25, 1.25, 3.0), M('bacatas', '#c4a58a', '#e0c4a8', 0.7, 0), pah=0.10)
            kutu('bacaust', (0.4, 2.2, t + 1.35), (1.6, 1.6, 0.42), KREM(), pah=0.10)
    return f


# ---------------------------------------------------------------- vinç
def kafes_yatay(gen, mal, adim=1.6, boy=2.4, y=1.2, x0=0.0):
    """Yatay kafes kiriş: iki ray arasında zikzak çubuklar. Orta noktası sıfır."""
    n = round(gen / adim)
    for yy in (0.0, y):
        for z in (-boy / 2, boy / 2):
            kutu('ray', (x0, yy, z), (gen + 0.02, 0.5, 0.46), mal, pah=0.05)
        for i in range(n):
            a = x0 - gen / 2 + i * adim
            z0, z1 = (-boy / 2, boy / 2) if i % 2 == 0 else (boy / 2, -boy / 2)
            cubuk((a, yy, z0), (a + adim, yy, z1), 0.15, mal)


def vinc_ray():
    kafes_yatay(12.8 * 3, LACIVERT(), 1.6)
    cekim('vinc_ray', 128, 40, 64, 20, 3, EG)


def vinc_uc():
    kafes_yatay(6.4, LACIVERT(), 1.6, x0=-3.2)
    L('uc', [(-0.2, -1.45), (2.2, -0.6), (2.6, 0.0), (2.2, 0.6), (-0.2, 1.45)], -0.35, 2.0, TURUNCUM(), pah=0.2)
    kure('fener', (1.2, -0.3, 1.45), (0.5, 0.5, 0.55), malzeme('fenerk', '#ff5147', 0.2, kaplama=0.7, isima=0.6), C.KOK)
    cekim('vinc_uc', 62, 52, 32, 30, 3, EG)


def vinc_direk():
    T = malzeme('direkt', TURUNCU, 0.45, kaplama=0.3)
    for k in (-1, 0, 1):
        z0 = 8.8 / math.cos(math.radians(EG)) * k
        b = 8.8 / math.cos(math.radians(EG))
        for yy in (0.0, 2.6):
            for x in (-1.7, 1.7):
                kutu('dik', (x, yy, z0 + b / 2), (0.62, 0.62, b + 0.02), T, pah=0.08)
            for i in range(2):
                za = z0 + b / 2 * i
                kutu('yat', (0, yy, za + 0.02), (3.6, 0.42, 0.42), T, pah=0.06)
                s = 1 if i % 2 == 0 else -1
                cubuk((-1.7 * s, yy, za), (1.7 * s, yy, za + b / 2), 0.17, T)
    cekim('vinc_direk', 48, 88, 24, 88, 3, EG)


def vinc_taban():
    kutu('beton', (0, 1.4, 0.7), (7.4, 5.0, 1.5), BETON(), pah=0.22)
    kutu('sac', (0, 1.3, 1.65), (5.0, 4.0, 0.42), LACIVERT(), pah=0.10)
    for x in (-2.0, 2.0):
        kure('civata', (x, -0.5, 1.9), (0.28, 0.28, 0.18), ALTIN(), C.KOK, seg=18, hal=10)
    for i in range(6):
        s = -2.9 + 1.16 * i
        L('serit', [(s - 0.2, 0.22), (s + 0.42, 0.22), (s + 0.78, 1.14), (s + 0.16, 1.14)], -1.16, 0.12, SARI() if i % 2 == 0 else KOYU(), pah=0.02)
    cekim('vinc_taban', 88, 34, 44, 28, 3, EG)


def vinc_araba():
    """Ray üstünde yürüyen araba: halat bunun altından iner."""
    T = TURUNCUM()
    kutu('gov', (0, -0.55, 0.1), (6.0, 0.7, 2.0), malzeme('arabat', TURUNCU, 0.4, kaplama=0.4, r2=TURUNCU2, aralik=(-1, 1)), pah=0.30)
    for x in (-2.0, 2.0):
        for z in (1.75,):
            kure('teker', (x, -0.35, z), (0.72, 0.4, 0.72), KOYU(), C.KOK)
            kure('gobek', (x, -0.72, z), (0.32, 0.16, 0.32), ALTIN(), C.KOK, seg=20, hal=12)
    kure('makara', (0, -0.95, -0.05), (0.78, 0.28, 0.78), LACIVERT(), C.KOK)
    kure('makarag', (0, -1.2, -0.05), (0.30, 0.14, 0.30), ALTIN(), C.KOK, seg=20, hal=12)
    kutu('agiz', (0, -0.55, -1.15), (1.7, 0.8, 0.6), LACIVERT(), pah=0.12)
    cekim('vinc_araba', 72, 48, 36, 26, 4, EG)


def kiskac(acik):
    """Kıskaç: tuğlanın çıkıntısını iki yandan tutar. Dayanak: tutulan parçanın üst kenarı."""
    def f():
        kutu('kafa', (0, 0.6, 2.75), (2.9, 1.5, 1.15), malzeme('kiskact', TURUNCU, 0.4, kaplama=0.4, r2=TURUNCU2, aralik=(-0.5, 0.5)), pah=0.28)
        torna('halka', [(0.0, 0), (0.42, 0), (0.42, 0.6), (0.0, 0.62)], METAL(), (0, 0.6, 3.25), seg=32)
        a = 24 if acik else 0
        for s in (-1, 1):
            k = bos('kol', C.KOK, (s * 1.05, 0.55, 2.35), (0, -a * s, 0))
            P = [(-0.30, 0.3), (0.34, 0.3), (0.78, -0.7), (0.72, -1.75), (0.30, -2.35), (-0.12, -2.35), (-0.02, -1.95), (0.16, -1.6), (0.16, -0.8)]
            P = [(x * s, z) for x, z in P]
            levha('pence', P if s < 0 else P[::-1], 1.0, CELIK(), k, y=0, pah=0.13)
            kure('mil', (0, -0.55, 0), (0.30, 0.16, 0.30), ALTIN(), k, seg=20, hal=12)
        cekim(f"kiskac_{'acik' if acik else 'kapali'}", 64, 48, 32, 40, 4, EG)
    return f


def vinc_agirlik():
    """Kısa arka kol ve karşı ağırlık (geniş ekranda direğin solunda görünür)."""
    kafes_yatay(9.6, LACIVERT(), 1.6, x0=0)
    for i in range(3):
        kutu('agirlik', (-3.1 + 1.75 * i, 0.5, -1.3), (1.6, 2.4, 4.2), malzeme('agirlik%d' % (i % 2), ('#c9c4b6', '#b8b3a5')[i % 2], 0.8), pah=0.16)
    cekim('vinc_agirlik', 104, 62, 52, 22, 3, EG)


# ---------------------------------------------------------------- kabin ve Zıp
KG, KY = 10.0, 10.6                            # kabinin dış ölçüsü


def kabin():
    """Arka katman: iç duvar, tavan, yan direkler. Zıp bunun önüne, kabin_on onun önüne çizilir."""
    T = malzeme('kabint', TURUNCU, 0.4, kaplama=0.45, r2=TURUNCU2, aralik=(0, KY))
    kutu('arka', (0, 3.4, KY / 2), (KG - 0.6, 0.6, KY - 0.8), malzeme('kabinic', '#ffe9bd', 0.7, r2='#fff6df', aralik=(-4, 4)), pah=0.2)
    L('camarka', dik(-3.4, 3.4, 5.0, 9.0, 0.5), 2.9, 0.3, CAM(), pah=0.08)
    kutu('taban', (0, 1.6, 0.35), (KG, 4.4, 0.8), LACIVERT(), pah=0.2)
    for s in (-1, 1):
        kutu('yan', (s * (KG / 2 - 0.36), 1.6, KY / 2), (0.72, 4.2, KY - 0.6), T, pah=0.2)
    kutu('tavan', (0, 1.4, KY - 0.1), (KG + 1.0, 5.4, 1.0), T, pah=0.38)
    kutu('tavans', (0, -1.36, KY - 0.1), (KG - 1.4, 0.2, 0.34), KREM(), pah=0.06)
    torna('lamba', [(0.0, 0), (0.85, 0), (0.85, 0.25), (0.6, 0.35), (0.6, 0.95), (0.4, 1.25), (0.0, 1.32)], malzeme('lambas', '#ffc42e', 0.2, kaplama=0.7, isima=0.5), (3.0, 1.0, KY + 0.35), seg=40)
    cekim('kabin', 120, 134, 60, 126, 3, EG)


def kabin_on():
    T = malzeme('kabint', TURUNCU, 0.4, kaplama=0.45, r2=TURUNCU2, aralik=(0, KY))
    L('on', dik(-KG / 2 + 0.05, KG / 2 - 0.05, 0.1, 3.7, 0.5), -0.75, 0.7, malzeme('kabinont', TURUNCU, 0.4, kaplama=0.45, r2=TURUNCU2, aralik=(0, 4.3)), pah=0.16)
    kutu('esik', (0, -0.42, 3.78), (KG - 0.2, 0.95, 0.42), LACIVERT(), pah=0.12)
    L('levha', dik(-3.0, 3.0, 0.85, 2.85, 0.4), -0.92, 0.4, LACIVERT(), pah=0.10)
    n = 5
    L('yildiz', [((0.86 if i % 2 == 0 else 0.42) * math.cos(math.pi / 2 + math.pi * i / n), 1.86 + (0.86 if i % 2 == 0 else 0.42) * math.sin(math.pi / 2 + math.pi * i / n)) for i in range(10)], -1.08, 0.3, ALTIN(), pah=0.06)
    for s in (-1, 1):
        kure('civata', (s * 3.95, -0.78, 0.9), (0.24, 0.14, 0.24), KREM(), C.KOK, seg=18, hal=10)
        kure('civata', (s * 3.95, -0.78, 2.9), (0.24, 0.14, 0.24), KREM(), C.KOK, seg=18, hal=10)
    cekim('kabin_on', 120, 134, 60, 126, 3, EG)


def usta(poz, donuk=-52, kuyruk=0.0, kol=None):
    """Baretli, yelekli Zıp. kol: (sol, sağ) kumanda kollarının eğimi; None ise kol yok."""
    kok = sincap('zip', poz, donuk, kuyruk, (0.8, 0.9, 0.62))
    bas = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'bas')
    govde_ = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'govde')
    # baret: yarım küre kabuk + siperlik + sırt çizgisi
    b = bos('baret', bas, (-0.10, 0, 1.47), (0, -13, 0))
    S = malzeme('baret', '#ffc21f', 0.28, kaplama=0.8, r2='#ffe066', aralik=(0, 1.0))
    kure('kubbe', (0, 0, 0.0), (1.30, 1.28, 1.06), S, b, sekil=lambda x, y, z: (x, y, max(z, 0.02)), seg=80, hal=48)
    kure('siper', (0.24, 0, 0.05), (1.36, 1.27, 0.12), S, b, seg=80, hal=24)
    boru('sirt', [(-1.22, 0, 0.30), (-0.70, 0, 0.92), (0, 0, 1.09), (0.70, 0, 0.92), (1.20, 0, 0.34)], (0.15, 0.17, 0.17, 0.17, 0.15), S, b, n=30, seg=14, yassi=1.5)
    # yelek: gövdeyi saran turuncu kabuk + sarı şerit
    Y, F = malzeme('yelek', '#b9dc22', 0.7, r2='#d6f04a', aralik=(-1, 1)), malzeme('fosfor', '#ff7a1f', 0.5, isima=0.2)
    armut = lambda x, y, z: (x * (1 - 0.16 * z), y * (1 - 0.16 * z), min(z, 0.62))
    kure('yelek', (-0.05, 0, 1.36), (1.045, 0.985, 1.12), Y, govde_, sekil=lambda x, y, z: armut(x if x < 0.72 else 0.72, y, max(z, -0.62)), seg=96, hal=64)
    h = [(math.cos(PI2 * i / 30) * 1.03 - 0.05, math.sin(PI2 * i / 30) * 0.98, 1.22) for i in range(31)]
    boru('serit', h, [0.10] * 31, F, govde_, n=70, seg=12, yassi=1.4)
    if kol:
        for (s, a) in zip((-1, 1), kol):
            k = bos('kumanda', C.KOK, (s * 1.65, -1.55, 0.2), (0, a, 0))
            cubuk((0, 0, 0), (0, 0, 1.55), 0.12, METAL(), k)
            kure('topuz', (0, 0, 1.75), 0.34, malzeme('topuz%d' % s, '#e5483d' if s < 0 else '#2f7de1', 0.25, kaplama=0.7), k)
    return kok


def zipler():
    P = K.poz
    otur = dict(ayak_l=(0.5, 0.1, 10), ayak_r=(0.4, 0.1, 10))
    d = lambda a: dict(ezil=1 + 0.02 * math.sin(a), bas_yer=(0, 0.045 * math.sin(a - 0.5)), kulak=3 * math.sin(a), kuyruk=0.4 * math.sin(a), atki=a, atki_kalk=0.05)
    eller = dict(el_l=(1.05, 1.10, 1.55), el_r=(1.05, 1.05, 1.60))
    X = {
        'dur_0': (P(**otur, **eller, **d(0.0)), (0, 0)), 'dur_1': (P(**otur, **eller, **d(1.57)), (0, 0)), 'dur_2': (P(**otur, **eller, **d(3.14)), (0, 0)),
        'dur_3': (P(**otur, **eller, **dict(d(4.71), goz='kirp')), (0, 0)),
        'sol': (P(**otur, bas=(-7, 2, 16), el_l=(0.85, 1.35, 1.50), el_r=(1.05, 0.80, 1.65), kuyruk=0.4, atki=1.2, atki_kalk=0.25), (-26, -26)),
        'sag': (P(**otur, bas=(7, 2, -14), el_l=(1.05, 0.85, 1.60), el_r=(0.90, 1.35, 1.55), kuyruk=-0.4, atki=2.4, atki_kalk=0.25), (26, 26)),
        'bas': (P(**otur, bas=(0, -12, 0), egil=8, ezil=0.95, el_l=(1.20, 1.00, 1.15), el_r=(1.20, 0.95, 1.20), kulak=8), (0, 0)),
        'saskin': (P(**otur, bas=(-9, 6, 0), el_l=(0.70, 1.25, 1.95), el_r=(0.30, 1.35, 2.85), kulak=26, kuyruk=-0.6, goz='acik', agiz='uzgun'), (0, 0)),
        'dusun': (P(**otur, bas=(-10, 8, 10), el_l=(1.05, 0.45, 2.02), el_r=(0.85, 0.85, 1.25), kulak=6, kuyruk=0.3), (0, 0)),
    }
    for i in range(4):
        a = PI2 * i / 4
        h = max(0.0, math.sin(a))
        X[f'sevinc_{i}'] = (P(kalca=0.45 * h, ezil=1.0 + 0.08 * math.sin(a), bas=(8 * math.cos(a), 6 * h, 0), ayak_l=(0.25, 0.4 * h, -10 * h), ayak_r=(-0.1, 0.4 * h, -10 * h),
                              el_l=(0.25, 1.50, 2.75 + 0.35 * h), el_r=(0.60, 1.45, 2.80 + 0.35 * h), kuyruk=0.7 * math.sin(a + 1), kulak=-12 * math.sin(a), atki=a, atki_kalk=0.4 + 0.6 * h, goz='mutlu', agiz='acik'), (0, 0))

    def kare(ad, p, kol):
        def f():
            usta(p, kol=kol)
            cekim('zip_' + ad, 80, 74, 42, 66, 3.5, EG)
        return 'zip_' + ad, f
    return [kare(ad, p, kol) for ad, (p, kol) in X.items()]


# ---------------------------------------------------------------- 2. köprü
KTAS = lambda: M('ktas', '#aeb8d0', '#d7deec', 0.6, 0.15)
KTAS2 = lambda: M('ktas2', '#e3e8f3', '#f3f6fb', 0.6, 0.15)


def ayak():
    L('ayak', [(-3.0, 0), (3.0, 0), (2.55, 1.0), (2.55, H - 0.95), (3.12, H - 0.75), (3.12, H - 0.03), (CA, H - 0.03), (CU, H + CB), (-CU, H + CB), (-CA, H - 0.03), (-3.12, H - 0.03), (-3.12, H - 0.75), (-2.55, H - 0.95), (-2.55, 1.0)], 0, D, KTAS(), pah=0.15)
    for x0, x1, z0, z1 in ((-2.2, -0.15, 1.05, 2.0), (0.15, 2.2, 1.05, 2.0), (-1.0, 1.0, 2.2, 3.15), (-2.2, -1.25, 2.2, 3.15), (1.25, 2.2, 2.2, 3.15)):
        L('tas', dik(x0, x1, z0, z1, 0.18), -0.10, 0.3, KTAS2(), pah=0.08)


def yay_z(gx, a=6.75, b=3.3):
    return b * math.sqrt(max(0.0, 1 - (gx / a) ** 2))


def kemer_(yon):
    """Yarım kemer: köprü ayağından ortaya doğru incelir. yon -1: soldaki."""
    def f():
        s = -yon
        n = 22
        yay = [(x, yay_z(x - W)) for x in (-0.30 + (3.20 + 0.30) * i / n for i in range(n + 1))]
        P = [(-3.2, 0), (-0.36, 0)] + yay + [(3.2, H - 0.42), (-3.2, H - 0.42)]
        L('kemer', [(x * s, z) for x, z in P][::s], 0, D, SARI(), pah=0.11)
        B = [(x, z + 0.02) for x, z in yay] + [(x - 0.10, z + 0.62) for x, z in yay[::-1]]
        L('kusak', [(x * s, z) for x, z in B][::s], -0.14, 0.4, KREM(), pah=0.07)
        for x0, x1, z0, z1 in ((-2.9, -1.05, 0.25, 1.15), (-2.9, -2.05, 1.4, 2.3), (-1.8, -0.35, 1.4, 2.3), (-2.9, -1.35, 2.55, 3.55), (-1.1, 0.35, 2.75, 3.55)):
            a, b = sorted((x0 * s, x1 * s))                # kemer taşları
            L('tas', dik(a, b, z0, z1, 0.18), -0.09, 0.3, M('sarit', '#ffd35c', '#ffdf85'), pah=0.07)
        L('yol', [(-3.2, H - 0.50), (3.2, H - 0.50), (3.2, H - 0.02), (-3.2, H - 0.02)], -0.22, D + 0.4, LACIVERT(), pah=0.07)
    return f


def kilit():
    n = 22
    yay = [(x, yay_z(x)) for x in (-3.2 + 6.4 * i / n for i in range(n + 1))]
    L('kilit', yay + [(3.2, H - 0.42), (-3.2, H - 0.42)], 0, D, SARI(), pah=0.10)
    L('orta', [(-0.75, 3.0), (0.75, 3.0), (1.15, H - 0.10), (-1.15, H - 0.10)], -0.24, 0.8, KIRMIZI(), pah=0.12)
    L('yol', [(-3.2, H - 0.50), (3.2, H - 0.50), (3.2, H - 0.02), (-3.2, H - 0.02)], -0.16, D + 0.3, LACIVERT(), pah=0.07)


def korkuluk():
    kutu('taban', (0, D / 2, 0.28), (6.38, D, 0.56), KREM(), pah=0.08)
    for y in (0.35, D - 0.5):
        for z in (1.9, 3.35):
            kutu('ray', (0, y, z), (6.4, 0.34, 0.46), KIRMIZI(), pah=0.05)
        for x in (-2.4, 0, 2.4):
            kutu('dik', (x, y - 0.02, 2.05), (0.62, 0.62, 3.5), BEYAZ(), pah=0.12)
            if y < 1:
                kure('top', (x, y - 0.02, 4.02), 0.44, ALTIN(), C.KOK, seg=28, hal=18)


def iskele():
    """Orta taşı tutan geçici iskele: köprü bitince kaldırılır."""
    b, S = H + 2.75, malzeme('iskeled', '#5b76b3', 0.45, kaplama=0.3)
    for y in (0.4, 2.8):
        for x in (-2.5, 2.5):
            cubuk((x, y, -1.6), (x, y, b), 0.24, S)
        cubuk((-2.5, y, 0.3), (2.5, y, b - 0.6), 0.16, S)
        cubuk((2.5, y, 0.3), (-2.5, y, b - 0.6), 0.16, S)
        for z in (0.2, b / 2 + 0.1):
            cubuk((-2.5, y, z), (2.5, y, z), 0.17, S)
    for i in range(3):
        kutu('kalas', (0, 0.2 + 1.35 * i, b), (6.3, 1.2, 0.42), AHSAP2(), pah=0.08)


# ---------------------------------------------------------------- 3. deniz feneri
YC = 2.75                                      # dönel parçaların ekseni ön yüzün bu kadar arkasında


def cikinti(r=1.1, mal=None):
    torna('cik', [(0.0, 0), (r, 0), (r, 0.55), (0.0, 0.56)], mal or METAL(), (0, YC, H - 0.08), seg=40)


def halka(koyu, acik, ad, cam):
    def f():
        m = M('h_' + ad, koyu, acik)
        torna('halka', [(0, 0.02), (2.72, 0.02), (2.72, 0.62), (2.56, 0.74), (2.56, H - 0.42), (2.66, H - 0.34), (2.66, H - 0.05), (0, H - 0.04)], m, (0, YC, 0), seg=96)
        cikinti(1.1, m)
        if cam:
            L('cerceve', kemer(0.84, 1.15, 3.55), 0.05, 0.5, LACIVERT(), pah=0.07)
            L('cam', kemer(0.54, 1.42, 3.25), -0.03, 0.4, CAMSARI(), pah=0.04)
    return f


def fener():
    torna('balkon', [(0, 0.02), (2.5, 0.02), (3.25, 0.55), (3.25, 0.95), (0, 0.96)], LACIVERT(), (0, YC, 0), seg=96)
    torna('cam', [(0, 0.9), (1.72, 0.9), (1.72, H - 0.5), (0, H - 0.48)], malzeme('fenercam', '#ffe36e', 0.15, kaplama=0.8, r2='#fff6c2', aralik=(0.9, H), isima=0.75), (0, YC, 0), seg=72)
    kure('ampul', (0, YC, 2.5), (0.7, 0.7, 0.9), malzeme('fampul', '#fffbe0', 0.2, isima=1.6), C.KOK)
    for i in range(8):
        a = PI2 * (i + 0.5) / 8
        cubuk((1.76 * math.cos(a), YC + 1.76 * math.sin(a), 0.9), (1.76 * math.cos(a), YC + 1.76 * math.sin(a), H - 0.4), 0.14, LACIVERT())
    for i in range(16):
        a = PI2 * i / 16
        cubuk((3.0 * math.cos(a), YC + 3.0 * math.sin(a), 0.9), (3.0 * math.cos(a), YC + 3.0 * math.sin(a), 2.0), 0.09, KREM(), seg=10)
    boru('kupeste', [(3.0 * math.cos(PI2 * i / 40), YC + 3.0 * math.sin(PI2 * i / 40), 2.02) for i in range(41)], [0.14] * 41, KREM(), C.KOK, n=90, seg=12)
    torna('ust', [(0, H - 0.55), (2.3, H - 0.55), (2.3, H - 0.06), (0, H - 0.05)], LACIVERT(), (0, YC, 0), seg=80)


def kubbe():
    torna('kasnak', [(0, 0.02), (2.55, 0.02), (2.55, 0.55), (0, 0.56)], LACIVERT(), (0, YC, 0), seg=80)
    torna('kubbe', [(2.45 * math.cos(math.pi / 2 * i / 16), 0.5 + 2.75 * math.sin(math.pi / 2 * i / 16)) for i in range(17)], KIRMIZI(), (0, YC, 0), seg=80, pay=0.0001)
    for i in range(8):
        a = PI2 * i / 8
        boru('dilim', [(2.48 * math.cos(u) * math.cos(a), YC + 2.48 * math.cos(u) * math.sin(a), 0.5 + 2.78 * math.sin(u)) for u in (0.02, 0.5, 1.0, 1.45)], (0.07,) * 4, M('kubbed', '#a51d15', '#c62a20'), C.KOK, n=20, seg=8)
    cubuk((0, YC, 3.1), (0, YC, 4.5), 0.13, METAL())
    kure('top', (0, YC, 3.55), 0.42, ALTIN(), C.KOK, seg=28, hal=18)
    kure('top2', (0, YC, 4.5), 0.24, ALTIN(), C.KOK, seg=24, hal=14)


def cati_tepe():
    t = 3.7
    L('alin', [(-3.1, 0), (3.1, 0), (0, t - 0.2)], 0.1, D - 0.2, BEYAZ(), pah=0.06)
    L('lumbuz', daire(0.88, 0, 1.35), -0.05, 0.4, LACIVERT(), pah=0.07)
    L('lcam', daire(0.58, 0, 1.35), -0.12, 0.4, CAMSARI(), pah=0.05)
    for s in (-1, 1):
        A, B = (3.95 * s, -0.62), (-0.02 * s, t + 0.05)
        ux, uz = (B[0] - A[0]) / 3, (B[1] - A[1]) / 3
        L('damalt', [A, (A[0] + 0.1 * s, A[1] + 0.62), (B[0], B[1] + 1.05), B][::s], -0.30, D + 0.4, M('dam2', '#1c55ad', '#2469cf'), pah=0.10)
        for i in range(3):
            x, z = A[0] + ux * i, A[1] + uz * i
            k = 1 if i == 2 else 1.08
            L('kiremit', [(x + 0.12 * s, z + 0.42), (x + 0.22 * s, z + 1.22), (x + ux * k, z + uz * k + 1.08), (x + ux * k, z + uz * k + 0.52)][::s], -0.48, D + 0.7, MAVI(), pah=0.12)
    kutu('mahya', (0, D / 2 - 0.1, t + 0.98), (0.95, D + 1.0, 0.5), KREM(), pah=0.16)


# ---------------------------------------------------------------- 4. tren
def teker():
    P = [(-3.16, 2.95), (3.16, 2.95), (3.16, H - 0.03), (CA, H - 0.03), (CU, H + CB), (-CU, H + CB), (-CA, H - 0.03), (-3.16, H - 0.03)]
    L('sase', P, 0, D, LACIVERT(), pah=0.14)
    L('serit', dik(-2.7, 2.7, 3.45, 3.95, 0.2), -0.10, 0.3, SARI(), pah=0.06)
    kutu('alt', (0, 1.9, 2.4), (4.4, 2.4, 1.2), KOYU(), pah=0.12)
    for x in (-1.62, 1.62):
        for r, y, m, k in ((1.74, 0.02, KOYU(), 0.9), (1.30, -0.10, KIRMIZI(), 0.5), (0.86, -0.18, KREM(), 0.4), (0.42, -0.30, ALTIN(), 0.5)):
            L('teker', daire(r, x, 1.78, 56), y, k, m, pah=0.10)
        for i in range(4):
            a = math.pi * i / 4 + 0.4
            cubuk((x - 1.1 * math.cos(a), -0.12, 1.78 - 1.1 * math.sin(a)), (x + 1.1 * math.cos(a), -0.12, 1.78 + 1.1 * math.sin(a)), 0.10, KREM(), seg=8)
    cubuk((-1.62, -0.42, 1.45), (1.62, -0.42, 1.45), 0.17, METAL())
    for s in (-1, 1):
        kure('kanca', (s * 3.1, 0.6, 3.35), (0.34, 0.34, 0.34), METAL(), C.KOK, seg=20, hal=12)


def kazan():
    K_, z = KIRMIZI(), 2.35
    kutu('alt', (-0.4, 1.9, 0.55), (5.5, 2.6, 1.1), LACIVERT(), pah=0.12)
    torna('govde', [(0, -3.18), (1.95, -3.18), (1.95, 2.0), (0, 2.02)], malzeme('kazang', '#c62a20', 0.35, kaplama=0.6, r2='#e2453a', aralik=(-1.9, 1.9), eksen='x'), (0, 2.0, z), rot=(0, 90, 0), seg=80)
    for x in (-2.75, -0.9, 0.95):
        torna('kusak', [(1.90, -0.16), (2.05, -0.16), (2.05, 0.16), (1.90, 0.16)], ALTIN(), (x, 2.0, z), rot=(0, 90, 0), seg=72, pay=0.04)
    torna('burun', [(0, 0), (1.80, 0), (1.80, 0.35), (1.45, 0.62), (0, 0.66)], LACIVERT(), (1.98, 2.0, z), rot=(0, 90, 0), seg=72)
    torna('far', [(0, 0), (0.62, 0), (0.74, 0.42), (0, 0.44)], ALTIN(), (2.5, 1.1, z + 0.55), rot=(0, 90, 0), seg=40)
    kure('isik', (2.98, 1.1, z + 0.55), (0.22, 0.52, 0.52), malzeme('farisik', '#fff6c2', 0.2, isima=1.2), C.KOK, seg=28, hal=16)
    L('kurek', [(1.7, 0.02), (3.55, 0.02), (2.5, 1.25), (1.7, 1.25)], 0.4, 3.0, SARI(), pah=0.10)
    kutu('oturak', (-1.0, 1.9, H - 0.28), (2.6, 1.9, 0.52), LACIVERT(), pah=0.12)
    kure('kampana', (1.15, 2.0, H - 0.18), (0.55, 0.55, 0.62), ALTIN(), C.KOK, seg=32, hal=20)


def kabin_t():
    gov(KIRMIZI(), cikinti=False)
    L('cerceve', dik(-2.3, 2.3, 1.55, 4.0, 0.35), -0.14, 0.5, KREM(), pah=0.09)
    L('cam', dik(-1.92, 1.92, 1.90, 3.66, 0.2), -0.20, 0.3, CAM(), pah=0.05)
    kutu('dikme', (0, -0.20, 2.78), (0.26, 0.22, 2.0), KREM(), pah=0.05)
    L('serit', dik(-3.1, 3.1, 0.86, 1.22, 0.0), -0.08, 0.2, ALTIN(), pah=0.04)


def cati_t():
    L('kasa', dik(-2.9, 2.9, 0.02, 2.5, 0.0), 0.15, D - 0.3, KIRMIZI(), pah=0.10)
    for x in (-1.9, 0, 1.9):
        L('pc', dik(x - 0.62, x + 0.62, 0.75, 1.85, 0.25), 0.02, 0.3, CAMSARI(), pah=0.05)
    n = 20
    P = [(-3.75, 2.25), (3.75, 2.25)] + [(3.75 * math.cos(math.pi * i / n), 2.6 + 1.85 * math.sin(math.pi * i / n) ** 0.8) for i in range(n + 1)]
    L('dam', P, -0.45, D + 0.7, LACIVERT(), pah=0.16)
    L('kenar', dik(-3.7, 3.7, 2.2, 2.66, 0.0), -0.60, 0.4, ALTIN(), pah=0.08)


def baca():
    torna('taban', [(0, 0.02), (1.55, 0.02), (1.55, 0.45), (0.95, 0.75), (0.95, 1.9), (1.75, 3.4), (1.75, 3.95), (1.45, 3.98), (1.3, 3.5), (0, 3.45)], LACIVERT(), (-0.2, 1.9, 0), seg=72)
    torna('kusak', [(1.02, 0), (1.12, 0), (1.22, 0.4), (1.12, 0.42)], ALTIN(), (-0.2, 1.9, 1.75), seg=64, pay=0.03)
    torna('agiz', [(1.70, 0), (1.92, 0), (1.92, 0.5), (1.70, 0.5)], ALTIN(), (-0.2, 1.9, 3.42), seg=64, pay=0.05)
    kure('kubbecik', (2.3, 1.9, 0.0), (0.78, 0.78, 1.05), ALTIN(), C.KOK, sekil=lambda x, y, z: (x, y, max(0, z)))
    kure('dugme', (2.3, 1.9, 1.10), 0.22, KIRMIZI(), C.KOK, seg=20, hal=12)


# ---------------------------------------------------------------- 5. şato
SIRA = (((-2.95, -0.75), (-0.45, 1.55), (1.85, 2.95)), ((-2.95, -1.75), (-1.45, 0.75), (1.05, 2.95)))


def taslar(z0, z1, atla=lambda x, z: False):
    n = max(1, round((z1 - z0) / 1.28))
    b = (z1 - z0) / n
    for i in range(n):
        for x0, x1 in SIRA[i % 2]:
            if not atla((x0 + x1) / 2, z0 + b * (i + 0.5)):
                L('tas', dik(x0, x1, z0 + b * i + 0.10, z0 + b * (i + 1) - 0.10, 0.2), -0.09, 0.3, TAS2(), pah=0.08)


def kule():
    gov(TAS())
    taslar(0.82, H - 0.15)


def kule_p():
    gov(TAS())
    taslar(0.82, H - 0.15, lambda x, z: abs(x) < 1.7)
    L('cerceve', kemer(1.36, 0.95, 4.05), -0.16, 0.5, KREM(), pah=0.09)
    L('cam', kemer(0.98, 1.25, 3.68), -0.24, 0.4, CAMSARI(), pah=0.05)
    kutu('dikme', (0, -0.26, 2.45), (0.2, 0.2, 2.3), LACIVERT(), pah=0.05)
    kutu('yatay', (0, -0.26, 2.40), (1.9, 0.2, 0.2), LACIVERT(), pah=0.05)


def kulah():
    kutu('kasnak', (0, 1.9, 0.36), (6.9, 4.2, 0.72), KREM(), pah=0.16)
    for k, (r0, r1, z0, z1) in enumerate(((3.45, 2.35, 0.6, 2.9), (2.55, 1.45, 2.65, 4.9), (1.65, 0.30, 4.65, 7.4))):
        torna('kat', [(0, z0), (r0, z0), (r0 - 0.05, z0 + 0.32), (r1, z1), (0, z1 + 0.02)], MAVI(), (0, 1.9, 0), seg=80)
    kure('top', (0, 1.9, 7.6), 0.46, ALTIN(), C.KOK, seg=28, hal=18)


def kale_kapi():
    gov(TAS(), yuva=False)
    taslar(0.1, H - 0.15, lambda x, z: abs(x) < 2.1)
    L('kasa', kemer(1.98, 0.02, 4.1), -0.18, 0.5, KREM(), pah=0.10)
    L('kapi', kemer(1.56, 0.02, 3.68), -0.26, 0.4, AHSAP(), pah=0.05)
    for x in (-1.04, -0.52, 0.52, 1.04):
        L('oluk', dik(x - 0.05, x + 0.05, 0.1, 2.9, 0), -0.28, 0.1, malzeme('olukk', '#8a5226', 0.8), pah=0.02)
    L('ara', dik(-0.07, 0.07, 0.05, 3.6, 0), -0.30, 0.1, KOYU(), pah=0.02)
    for z in (0.75, 2.15):
        L('demir', dik(-1.5, 1.5, z - 0.16, z + 0.16, 0), -0.34, 0.2, LACIVERT(), pah=0.05)
    for s in (-1, 1):
        kure('halka', (s * 0.42, -0.46, 1.45), (0.17, 0.14, 0.22), ALTIN(), C.KOK, seg=18, hal=12)


def mazgal():
    P = [(-3.15, 0)] + [(-CA - 0.06, 0), (-CU - 0.06, CB + 0.05), (CU + 0.06, CB + 0.05), (CA + 0.06, 0)] + [(3.15, 0), (3.15, H - 0.03), (1.75, H - 0.03), (1.75, 2.75), (0.72, 2.75), (0.72, H - 0.03), (-0.72, H - 0.03), (-0.72, 2.75), (-1.75, 2.75), (-1.75, H - 0.03), (-3.15, H - 0.03)]
    L('mazgal', P, 0, 1.3, TAS(), pah=0.14)
    L('arka', P[:1] + P[5:], 2.4, 1.2, TAS(), pah=0.14)
    for x in (-2.45, 0, 2.45):
        L('bas', dik(x - 0.50, x + 0.50, 3.05, H - 0.28, 0.18), -0.09, 0.3, TAS2(), pah=0.07)
    L('silme', dik(-3.2, 3.2, 2.32, 2.72, 0), -0.18, 0.5, KREM(), pah=0.08)
    L('flama', [(-0.95, 0.72), (0, 0.05), (0.95, 0.72), (0.95, 2.4), (-0.95, 2.4)], -0.28, 0.2, KIRMIZI(), pah=0.05)
    L('fy', [((0.52 if i % 2 == 0 else 0.25) * math.cos(math.pi / 2 + math.pi * i / 5), 1.42 + (0.52 if i % 2 == 0 else 0.25) * math.sin(math.pi / 2 + math.pi * i / 5)) for i in range(10)], -0.36, 0.2, ALTIN(), pah=0.03)


def tahta():
    kutu('ic', (0, 1.9, H / 2), (5.6, 3.0, H - 0.4), malzeme('kasaic', '#8a5226', 0.9), pah=0.08)
    for i in range(3):
        kutu('t', (0, 0.42, 0.95 + 1.28 * i), (5.6, 0.4, 1.16), AHSAP2(), pah=0.09)
    cubuk((-2.2, 0.05, 0.8), (2.2, 0.05, H - 0.8), 0.32, AHSAP(), seg=4)
    for s in (-1, 1):
        kutu('dik', (s * 2.62, 0.35, H / 2), (0.86, 0.9, H - 0.06), AHSAP(), pah=0.12)
        kutu('yat', (0, 0.25, H / 2 + s * (H / 2 - 0.42)), (6.1, 0.9, 0.8), AHSAP(), pah=0.12)
        for q in (-1, 1):
            kure('civi', (s * 2.62, -0.22, H / 2 + q * (H / 2 - 0.42)), (0.17, 0.10, 0.17), ALTIN(), C.KOK, seg=16, hal=10)


# ---------------------------------------------------------------- 6. roket
RB = lambda: M('roketb', '#dfe3ec', '#fbfcfe', 0.32, 0.6)
RK = lambda: M('roketk', '#c62a20', '#e2453a', 0.32, 0.6)
YR = 2.95


def silindir(r, z0, z1, mal, yc=YR, pay=0.10):
    return torna('sil', [(0, z0), (r, z0), (r, z1), (0, z1 + 0.01)], mal, (0, yc, 0), seg=96, pay=pay)


def kusak(r, z0, z1, mal, yc=YR):
    return torna('kusak', [(r - 0.06, z0), (r + 0.09, z0), (r + 0.09, z1), (r - 0.06, z1)], mal, (0, yc, 0), seg=96, pay=0.05)


def motor():
    torna('nozul', [(0, 0.02), (2.15, 0.02), (2.15, 0.35), (1.45, 1.55), (1.45, 1.9), (0, 1.92)], malzeme('nozulm', '#5b6b92', 0.3, kaplama=0.6, r2='#93a3c9', aralik=(0, 2)), (0, YR, 0), seg=80)
    kusak(2.02, 0.12, 0.42, ALTIN())
    silindir(2.95, 1.75, H - 0.04, TURUNCUM())
    kusak(2.95, 1.75, 2.15, LACIVERT())
    for i in range(12):
        a = PI2 * (i + 0.5) / 12
        kure('civata', (2.97 * math.cos(a), YR + 2.97 * math.sin(a), 3.25), (0.2, 0.2, 0.2), ALTIN(), C.KOK, seg=16, hal=10)
    torna('cik', [(0, 0), (1.1, 0), (1.1, 0.5), (0, 0.51)], METAL(), (0, YR, H - 0.08), seg=40)


def govde(tur):
    def f():
        silindir(2.95, 0.02, H - 0.04, RB())
        torna('cik', [(0, 0), (1.1, 0), (1.1, 0.5), (0, 0.51)], METAL(), (0, YR, H - 0.08), seg=40)
        if tur == 'duz':
            kusak(2.95, 0.02, 0.62, MAVI())
            for x in (-1.5, 1.5):
                L('kapak', dik(x - 0.62, x + 0.62, 1.55, 3.35, 0.25), YR - math.sqrt(2.95 ** 2 - x * x) - 0.05, 0.5, M('kapakp', '#c3ccdd', '#dfe6f1'), pah=0.08)
            L('ok', [(-0.62, 1.6), (0.62, 1.6), (0, 3.2)], -0.06, 0.3, TURUNCUM(), pah=0.06)
        elif tur == 'pencere':
            L('halka', daire(1.62, 0, H / 2 + 0.02, 64), -0.12, 0.7, ALTIN(), pah=0.13)
            L('cam', daire(1.18, 0, H / 2 + 0.02, 56), -0.20, 0.6, CAM(), pah=0.08)
            kure('parilti', (-0.42, -0.24, H / 2 + 0.52), (0.30, 0.06, 0.22), malzeme('pbeyaz', '#ffffff', 0.3, isima=0.9), C.KOK, rot=(0, -35, 0), seg=20, hal=12)
            for i in range(8):
                a = PI2 * i / 8
                kure('civi', (1.40 * math.cos(a), -0.16, H / 2 + 0.02 + 1.40 * math.sin(a)), (0.12, 0.08, 0.12), KREM(), C.KOK, seg=12, hal=8)
        else:
            kusak(2.95, 0.55, 1.75, RK())
            kusak(2.95, 2.55, 3.75, RK())
            L('y', [((0.95 if i % 2 == 0 else 0.46) * math.cos(math.pi / 2 + math.pi * i / 5), 2.15 + (0.95 if i % 2 == 0 else 0.46) * math.sin(math.pi / 2 + math.pi * i / 5)) for i in range(10)], -0.22, 0.4, ALTIN(), pah=0.07)
    return f


def konik(r, b, yc, mal, antenli):
    torna('koni', [(r * math.cos(math.pi / 2 * i / 20) ** 0.80, 0.5 + (b - 0.5) * math.sin(math.pi / 2 * i / 20)) for i in range(21)], mal, (0, yc, 0), seg=96, pay=0.0001)
    torna('etek', [(0, 0.02), (r, 0.02), (r + 0.02, 0.6), (0, 0.61)], LACIVERT(), (0, yc, 0), seg=96)
    if antenli:
        cubuk((0, yc, b - 0.1), (0, yc, b + 1.1), 0.12, METAL())
        kure('uc', (0, yc, b + 1.2), 0.32, ALTIN(), C.KOK, seg=24, hal=14)


def kanat(yon):
    def f():
        s = yon
        torna('nozul', [(0, 0.02), (1.5, 0.02), (1.05, 0.95), (0, 0.96)], malzeme('nozulm', '#5b6b92', 0.3, kaplama=0.6, r2='#93a3c9', aralik=(0, 2)), (0, 2.2, 0), seg=64)
        silindir(2.15, 0.85, H - 0.04, RB(), 2.2)
        kusak(2.15, 0.85, 1.4, MAVI(), 2.2)
        torna('cik', [(0, 0), (0.95, 0), (0.95, 0.5), (0, 0.51)], METAL(), (0, 2.2, H - 0.08), seg=40)
        P = [(1.7, 3.9), (1.7, 0.8), (3.9, -0.15), (5.15, -0.15), (5.0, 1.15), (3.4, 2.75)]
        L('kanat', [(x * s, z) for x, z in P][::-s], 1.7, 0.9, RK(), pah=0.24)
        for z in (1.9, 3.3):                             # gövdeye bağlantı
            cubuk((-1.9 * s, 2.4, z), (-3.7 * s, 2.6, z), 0.30, LACIVERT())
    return f


def yan_burun():
    konik(2.15, 4.9, 2.2, RK(), False)


def burun():
    konik(2.95, 6.7, YR, RK(), True)


# ---------------------------------------------------------------- şantiye
def cerceve():
    """Sivri parçanın üstüne yük konunca çevresine geçen tahta çerçeve."""
    for s in (-1, 1):
        kutu('dik', (s * 2.95, 0.2, H / 2 - 0.1), (0.5, 0.7, H - 0.3), AHSAP(), pah=0.09)
    kutu('ust', (0, 0.1, H - 0.26), (6.5, 0.8, 0.5), AHSAP2(), pah=0.10)
    for s in (-1, 1):
        kure('civi', (s * 2.95, -0.34, H - 0.26), (0.14, 0.08, 0.14), ALTIN(), C.KOK, seg=14, hal=8)


def palet():
    for i in range(3):
        kutu('ust', (0, 0.1 + 1.55 * i, -0.24), (7.5, 1.4, 0.46), AHSAP2(), pah=0.09)
    for x in (-3.1, 0, 3.1):
        kutu('takoz', (x, 1.6, -0.98), (1.15, 4.2, 1.05), AHSAP(), pah=0.10)
    kutu('alt', (0, 0.0, -1.62), (7.5, 0.9, 0.34), AHSAP2(), pah=0.07)
    cekim('palet', 84, 30, 42, 8, 4, EG)


def temel(tur):
    """Yapı yerinin altı, 64 piksellik dikişsiz döşeme; üst kenarı parçaların oturduğu çizgi."""
    def f():
        for k in (-1, 0, 1):
            x = W * k
            if tur == 'ray':
                for q in (-2.13, 0, 2.13):
                    kutu('travers', (x + q, 1.4, -1.35), (1.15, 5.4, 0.7), AHSAP(), pah=0.12)
                for y in (0.1, 2.9):
                    kutu('ray', (x, y, -0.35), (W + 0.02, 0.34, 0.30), METAL(), pah=0.0)
                    kutu('rayg', (x, y, -0.72), (W + 0.02, 0.20, 0.6), malzeme('rayg', '#8391b4', 0.4, kaplama=0.4), pah=0.0)
                    kutu('raya', (x, y, -0.98), (W + 0.02, 0.62, 0.18), METAL(), pah=0.0)
            elif tur == 'rampa':
                kutu('ust', (x, 1.4, -0.30), (W + 0.02, 5.6, 0.6), malzeme('rampag', '#7d8bb0', 0.5, kaplama=0.3), pah=0.0)
                for i in range(4):
                    a = x - 3.2 + 1.6 * i
                    L('serit', [(a, -1.55), (a + 0.8, -1.55), (a + 1.6, -0.66), (a + 0.8, -0.66)], -1.36, 0.1, SARI() if i % 2 == 0 else KOYU(), pah=0.0)
                    L('serit', [(a + 0.8, -1.55), (a + 1.6, -1.55), (a + 2.4, -0.66), (a + 1.6, -0.66)], -1.34, 0.1, KOYU(), pah=0.0) if False else None
                kutu('on', (x, 1.4, -1.1), (W + 0.02, 5.3, 1.1), KOYU(), pah=0.0)
            else:
                kutu('ust', (x, 1.4, -0.22), (W + 0.02, 5.2, 0.44), malzeme('betonust', '#d9d5ca', 0.8), pah=0.0)
                kutu('on', (x, 1.4, -1.05), (W + 0.02, 4.8, 1.3), malzeme('betonon', '#aaa69c', 0.85), pah=0.0)
                for q in (-2.1, 2.1):
                    kure('delik', (x + q, -1.02, -1.0), (0.22, 0.08, 0.22), malzeme('delikk', '#7d7a72', 0.9), C.KOK, seg=18, hal=10)
        cekim('temel_' + tur, 64, 30, 32, 10, 3, EG)
    return f


def zemin():
    """768 piksel dikişsiz toprak: üstte bakışın gördüğü düzlük, önde kesit."""
    T1 = malzeme('toprakust', '#e6b978', 0.9)
    T2 = malzeme('toprakon', '#b9813f', 0.9, r2='#d9a760', aralik=(-11, -1), nitelik=None)
    rnd = random.Random(11)
    kutu('on', (0, 9, -7), (240, 18, 13.0), T2, pah=0.0)
    kutu('ust', (0, 9.0, -0.35), (240, 18.3, 0.7), T1, pah=0.0)
    g = 76.8
    for i in range(34):                                   # üst yüzeyde tekerlek izi ve taşlar
        x, y = rnd.uniform(-g / 2, g / 2), rnd.uniform(1.2, 15.0)
        b = rnd.uniform(0.25, 0.7)
        for k in (-1, 0, 1):
            kure('cakil', (x + g * k, y, 0.02), (b, b * 0.8, b * 0.45), malzeme('cakil%d' % (i % 3), ('#cf9c58', '#f2d3a0', '#c08a48')[i % 3], 0.9), C.KOK, seg=16, hal=10)
    for i in range(26):                                   # kesitteki taşlar
        x, z = rnd.uniform(-g / 2, g / 2), rnd.uniform(-10.5, -2.2)
        b = rnd.uniform(0.35, 1.0)
        for k in (-1, 0, 1):
            kure('tas', (x + g * k, 0.02, z), (b, 0.16, b * 0.68), malzeme('ztas%d' % (i % 3), ('#a56f34', '#e3bd84', '#c39155')[i % 3], 0.9), C.KOK, seg=20, hal=12)
    cekim('zemin', 768, 130, 384, 34, 2, EG)


def dere():
    """Köprünün altındaki su: iki kıyı arası; toprağın önüne çizilir."""
    S1 = malzeme('su', '#2f9fe0', 0.12, kaplama=0.8, r2='#6fd0f5', aralik=(0, 14), eksen='y')
    S2 = malzeme('suon', '#1c76bd', 0.3, kaplama=0.6, r2='#3aa6e4', aralik=(-10, -2))
    kutu('su', (0, 8, -2.0), (9.0, 17, 0.4), S1, pah=0.0)
    kutu('suon', (0, 0.4, -6.4), (9.0, 0.8, 9.0), S2, pah=0.0)
    for s in (-1, 1):                                     # taş kıyılar
        for i in range(4):
            kutu('kiyi', (s * 4.55, 0.5 + 4.2 * i, -1.35), (1.0, 4.1, 1.8), KTAS(), pah=0.22)
        for i in range(4):
            kutu('kiyion', (s * 4.55, -0.15, -3.2 - 2.4 * i), (1.0, 0.8, 2.3), KTAS2() if i % 2 else KTAS(), pah=0.2)
    for x, y, b in ((-1.6, 1.2, 1.2), (1.4, 3.8, 1.0), (-0.4, 7.4, 0.9), (1.8, 11.0, 0.7)):
        boru('dalga', [(x - b, y, -1.74), (x, y - 0.25, -1.70), (x + b, y, -1.74)], (0.04, 0.13, 0.04), malzeme('kopuk', '#e8f9ff', 0.4, isima=0.3), C.KOK, n=14, seg=8)
    for x, z in ((-1.8, -4.4), (1.6, -5.6), (-0.6, -7.6)):
        boru('dalga', [(x - 0.9, -0.05, z), (x, -0.07, z + 0.16), (x + 0.9, -0.05, z)], (0.04, 0.13, 0.04), malzeme('kopuk2', '#7ecbf2', 0.4), C.KOK, n=14, seg=8)
    cekim('dere', 104, 130, 52, 34, 3, EG)


def deniz():
    """Fenerin arkasındaki deniz şeridi, 512 piksel dikişsiz."""
    S1 = malzeme('denizs', '#3fa9e2', 0.95, r2='#8fd8f6', aralik=(0, 40), eksen='y')
    kutu('deniz', (0, 20, -0.5), (160, 40, 1.0), S1, pah=0.0)
    rnd = random.Random(3)
    g = 51.2
    for i in range(26):
        x, y = rnd.uniform(-g / 2, g / 2), 1.5 + 36 * (i / 26) ** 1.2
        b = rnd.uniform(1.2, 2.6)
        for k in (-1, 0, 1):
            boru('dalga', [(x + g * k - b, y, 0.02), (x + g * k, y - 0.9, 0.05), (x + g * k + b, y, 0.02)], (0.05, 0.24, 0.05), malzeme('kopukd', '#f4fcff', 0.4, isima=0.35), C.KOK, n=16, seg=8)
    cekim('deniz', 512, 72, 256, 72, 2, EG)


def ufuk():
    """Uzak şehir: iki katlı soluk siluet, tek tük kule vinç."""
    rnd = random.Random(24)
    for kat_, (renk1, renk2, y, taban, yuk) in enumerate((('#bcc3de', '#d3d3e2', 30, 11.0, 13.0), ('#98a6cf', '#b4bcda', 10, 7.0, 9.0))):
        B, P = malzeme('bina%d' % kat_, renk1, 0.95, r2=renk2, aralik=(0, taban + yuk), isima=0.32), malzeme('bpen%d' % kat_, '#ffe9ae', 0.9, isima=0.42)
        x = -84.0
        while x < 84:
            g, b = rnd.uniform(5.0, 10.0), taban + rnd.uniform(-2.5, 1.0) * 1.6 + yuk * rnd.random() ** 2.2 * 0.9
            tur = rnd.randrange(4)
            kutu('bina', (x + g / 2, y, b / 2 - 1), (g, 5, b + 2), B, pah=0.25)
            if tur == 0:
                levha('cati', [(x - 0.2, b), (x + g + 0.2, b), (x + g / 2, b + g * 0.42)], 4.6, B, y=y, pah=0.2)
            elif tur == 1:
                kutu('ust', (x + g / 2, y, b + 1.1), (g * 0.55, 4, 2.4), B, pah=0.25)
            elif tur == 2:
                kure('kubbe', (x + g / 2, y, b), (g * 0.36, 2.2, g * 0.36), B, C.KOK)
            n, m = max(1, int(g / 2.2)), max(1, int(b / 2.9))
            for i in range(n):
                for j in range(m):
                    if rnd.random() < 0.62:
                        kutu('p', (x + g * (i + 0.5) / n, y - 2.55, b - 1.9 - 2.7 * j), (0.95, 0.12, 1.25), P, pah=0.1)
            x += g + rnd.choice((0.2, 0.5, 1.6))
        for vx, vb, yon in (((-52, 25, 1), (38, 27, -1)) if kat_ == 0 else ((66, 19, -1),)):
            kutu('vd', (vx, y - 1, vb / 2), (0.9, 0.9, vb), B, pah=0.05)
            kutu('vk', (vx + yon * 4.5, y - 1, vb), (15, 0.8, 0.8), B, pah=0.05)
            kutu('va', (vx - yon * 2.6, y - 1, vb - 1.2), (1.8, 1.0, 1.9), B, pah=0.1)
            cubuk((vx, y - 1, vb + 3), (vx + yon * 10.5, y - 1, vb + 0.4), 0.14, B)
            cubuk((vx, y - 1, vb + 3), (vx - yon * 2.6, y - 1, vb + 0.4), 0.14, B)
            cubuk((vx, y - 1, vb), (vx, y - 1, vb + 3), 0.3, B)
            cubuk((vx + yon * 8, y - 1, vb), (vx + yon * 8, y - 1, vb - 6), 0.10, B)
    cekim('ufuk', 1536, 330, 768, 320, 1.3, 3)


def duba():
    kutu('taban', (0, 0.9, 0.18), (3.2, 3.0, 0.40), malzeme('dubat', TURUNCU, 0.5, kaplama=0.3), pah=0.16)
    torna('koni', [(1.18, 0.3), (0.30, 4.0), (0, 4.02)], malzeme('dubak', '#e8641a', 0.45, kaplama=0.4, r2=TURUNCU2, aralik=(0, 4)), (0, 0.9, 0), seg=56)
    for z, b in ((1.25, 0.72), (2.55, 0.58)):
        r = lambda q: 1.18 - (q - 0.3) * 0.88 / 3.7 + 0.03
        torna('serit', [(r(z) - 0.1, z), (r(z), z), (r(z + b), z + b), (r(z + b) - 0.1, z + b)], KREM(), (0, 0.9, 0), seg=56, pay=0.03)
    cekim('duba', 40, 52, 20, 46, 3, EG)


def kum():
    rnd = random.Random(8)
    kaynastir('kum', [(0, 1, 0.4, 4.6, 2.4, 2.0), (-2.6, 0.6, 0.1, 3.0, 2.0, 1.3), (2.8, 0.5, 0.1, 3.2, 2.0, 1.2), (0.3, 0.8, 1.5, 2.2, 1.5, 1.8)], malzeme('kumm', '#dba354', 0.95, r2='#f7d493', aralik=(0, 3.2), gurultu=0.05, gurultu_olcek=3.0), aralik=0.14, yumusat=7)
    k = bos('kurek', C.KOK, (2.2, -0.9, 1.0), (14, 24, 0))
    cubuk((0, 0, 0), (0, 0, 5.4), 0.20, AHSAP(), k)
    kutu('sap', (0, 0, 5.5), (1.5, 0.4, 0.42), KIRMIZI(), k, pah=0.14)
    kutu('agiz', (0, 0, -0.5), (1.5, 0.25, 1.8), CELIK(), k, pah=0.12)
    cekim('kum', 112, 78, 56, 68, 3, EG)


def varil():
    for x, y, m in ((-1.9, 1.9, MAVI()), (1.9, 1.9, YESIL())):
        torna('varil', [(0, 0), (1.75, 0), (1.75, 5.0), (0, 5.02)], m, (x, y, 0), seg=64)
        for z in (0.15, 1.75, 3.35, 4.8):
            torna('cember', [(1.72, z - 0.14), (1.88, z - 0.14), (1.88, z + 0.14), (1.72, z + 0.14)], KREM() if z in (0.15, 4.8) else m, (x, y, 0), seg=64, pay=0.04)
    cekim('varil', 84, 70, 42, 60, 3, EG)


def kayik():
    n = 20
    P = [(-3.0, 1.6)] + [(-2.2 + 4.4 * i / n, 0.15 * abs(2 * i / n - 1) ** 3) for i in range(n + 1)] + [(3.1, 1.75)]
    L('tekne', P, 0, 2.4, KIRMIZI(), pah=0.26)
    L('bant', [(-2.95, 1.25), (3.0, 1.35), (3.1, 1.75), (-3.05, 1.65)], -0.12, 2.6, KREM(), pah=0.08)
    cubuk((0.1, 1.2, 1.4), (0.1, 1.2, 7.2), 0.14, AHSAP())
    L('yelken', [(0.4, 2.3), (3.1, 2.5), (0.4, 6.9)], 1.05, 0.25, BEYAZ(), pah=0.08)
    L('yelken2', [(-0.2, 2.4), (-0.2, 6.2), (-2.4, 2.6)], 1.05, 0.25, SARI(), pah=0.08)
    cekim('kayik', 76, 88, 38, 78, 3, EG)


def pano(s, k):
    """Plan panosu: s sütun, k kat. Dayanak: alt orta (yapının oturduğu çizgi)."""
    def f():
        g, b = s * 6.4 + 2.6, k * 4.4 + 4.6
        A = AHSAP2()
        for x in (-g / 2 + 1.6, g / 2 - 1.6):
            kutu('ayak', (x, 0.6, -0.6), (0.9, 0.7, 3.0), AHSAP(), pah=0.12)
        kutu('yuz', (0, 0, b / 2 + 0.6), (g, 0.5, b), malzeme('mavikopya', '#2f4a86', 0.75, r2='#3a5a9e', aralik=(-b / 2, b / 2)), pah=0.05)
        CZ = malzeme('mkcizgi', '#5574b8', 0.8)
        for i in range(s + 1):
            kutu('c', (-s * 3.2 + 6.4 * i, -0.26, b / 2 + 0.6), (0.09, 0.04, b - 1.0), CZ, pah=0.0)
        for j in range(k + 1):
            if 4.4 * j < b:
                kutu('c', (0, -0.26, 4.4 * j + 0.02), (g - 1.0, 0.04, 0.09), CZ, pah=0.0) if j else None
        for z in (0.6, b + 0.6):
            kutu('cer', (0, -0.15, z), (g + 1.1, 0.8, 0.8), A, pah=0.16)
        for x in (-g / 2 - 0.1, g / 2 + 0.1):
            kutu('cer', (x, -0.12, b / 2 + 0.6), (0.8, 0.8, b), A, pah=0.16)
            for z in (0.6, b + 0.6):
                kure('civi', (x, -0.6, z), (0.22, 0.12, 0.22), ALTIN(), C.KOK, seg=18, hal=10)
        G, Y = g * 10 + 22, b * 10 + 44
        cekim(f'pano_{s}x{k}', round(G), round(Y), round(G) / 2, round(Y) - 26, 2, 2)
    return f


def parilti():
    P = []
    for i in range(8):
        a, r = math.pi / 2 + math.pi * i / 4, 1.5 if i % 2 == 0 else 0.42
        P.append((r * math.cos(a), r * math.sin(a)))
    levha('p', P, 0.5, malzeme('par', '#ffd23f', 0.25, kaplama=0.6, isima=0.5), pah=0.08)
    cekim('parilti', 36, 36, 18, 18, 3, 0)


def alev(i):
    def f():
        for r, b, m in ((1.75, 6.6 + i * 1.3, malzeme('alev1', '#ff7a1a', 0.5, isima=0.9)), (1.25, 4.8 + i, malzeme('alev2', '#ffc42e', 0.5, isima=1.1)), (0.75, 3.0 + i * 0.6, malzeme('alev3', '#fff6cf', 0.5, isima=1.4))):
            o = torna('alev', [(0, -b)] + [(r * math.sin(math.pi * u) ** 0.6 * (0.55 + 0.45 * u), -b * (1 - u)) for u in (0.12, 0.3, 0.5, 0.7, 0.85, 0.95)] + [(r * 0.75, 0.0), (0, 0.02)], m, (0, -2 * (1.8 - r), 0), seg=48, pay=0.001)
        cekim(f'alev_{i}', 48, 96, 24, 6, 2.5, 0)
    return f


def bayrak(i):
    def f():
        cubuk((0, 0, 0), (0, 0, 5.2), 0.14, KREM())
        kure('top', (0, 0, 5.3), 0.28, ALTIN(), C.KOK, seg=20, hal=12)
        a = PI2 * i / 3
        n = 16
        v, f_ = [], []
        for k in range(n + 1):
            u = k / n
            x, y, d = 0.12 + 3.6 * u, 0.35 * u * math.sin(a + 5.5 * u), 0.28 * u * math.sin(a + 4.6 * u)
            v += [(x, y, 5.0 + d), (x, y, 5.0 + d - 2.5 * (1 - u * 0.86) - 0.0)]
        for k in range(n):
            f_.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
        o = nesne('bez', v, f_, RK(), C.KOK)
        m = o.modifiers.new('k', 'SOLIDIFY')
        m.thickness = 0.16
        cekim(f'bayrak_{i}', 52, 66, 8, 60, 3, 4)
    return f


# ---------------------------------------------------------------- düğme ikonları
IB = lambda: malzeme('ikonbeyaz', '#ffffff', 0.4, kaplama=0.4, isima=0.35)


def ikon_cek(ad):
    cekim(ad, 28, 28, 14, 14, 8, 0)


def i_ok():
    levha('ok', [(-1.15, -0.36), (0.05, -0.36), (0.05, -0.98), (1.22, 0), (0.05, 0.98), (0.05, 0.36), (-1.15, 0.36)], 0.5, IB(), pah=0.12)
    ikon_cek('i_ok')


def ikon_kiskac(acik, tz, ok):
    """Kıskaç + tuğla + yön oku: Al ve Bırak düğmeleri."""
    b = IB()
    kutu('kafa', (-0.28, 0, 1.02), (0.92, 0.5, 0.32), b, pah=0.10)
    for s in (-1, 1):
        k = bos('k', C.KOK, (-0.28 + s * 0.36, 0, 0.92), (0, (-26 if acik else -4) * s, 0))
        P = [(-0.10, 0.05), (0.12, 0.05), (0.26, -0.34), (0.20, -0.78), (0.02, -0.92), (-0.04, -0.76), (0.04, -0.60), (0.04, -0.30)]
        P = [(x * s, z) for x, z in P]
        levha('p', P[::-1] if s > 0 else P, 0.4, b, k, pah=0.05)
    levha('t', [(-0.86, tz - 0.62), (0.30, tz - 0.62), (0.30, tz), (0.02, tz), (-0.06, tz + 0.18), (-0.50, tz + 0.18), (-0.58, tz), (-0.86, tz)], 0.45, malzeme('ikontugla', '#ffd047', 0.35, kaplama=0.5, isima=0.2), y=0.05, pah=0.07)
    z = 0.0
    P = [(0.80 - 0.14, -0.62), (0.80 + 0.14, -0.62), (0.80 + 0.14, 0.12), (0.80 + 0.40, 0.12), (0.80, 0.66), (0.80 - 0.40, 0.12), (0.80 - 0.14, 0.12)]
    if ok < 0:
        P = [(x, -zz - 0.1) for x, zz in P][::-1]
    levha('ok', P, 0.4, b, pah=0.06)


def i_al():
    ikon_kiskac(False, 0.0, 1)
    ikon_cek('i_al')


def i_birak():
    ikon_kiskac(True, -0.42, -1)
    ikon_cek('i_birak')


def i_tekrar():
    n = 40
    a0, a1 = math.radians(60), math.radians(360)
    N = [(0.86 * math.cos(a0 + (a1 - a0) * i / n), 0, 0.86 * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    boru('yay', N, [0.21] * (n + 1), IB(), C.KOK, n=80, seg=16, yassi=0.9)
    levha('uc', [(0.36, -0.02), (1.36, -0.02), (0.88, 0.72)], 0.42, IB(), pah=0.08)
    ikon_cek('i_tekrar')


def i_adim():
    levha('u', [(-0.95, -0.92), (0.42, 0), (-0.95, 0.92)], 0.5, IB(), pah=0.12)
    kutu('c', (0.82, 0, 0), (0.36, 0.5, 1.72), IB(), pah=0.10)
    ikon_cek('i_adim')


def i_kasaba():
    """Kasabam düğmesi: kule, ev, roket yan yana."""
    K1, K2, K3 = malzeme('ka1', '#8f7fd0', 0.6, isima=0.12), malzeme('ka2', '#e2453a', 0.5, isima=0.12), malzeme('ka3', '#ffffff', 0.4, isima=0.2)
    levha('kule', [(-1.28, -1.1), (-0.38, -1.1), (-0.38, 0.75), (-0.60, 0.75), (-0.60, 0.50), (-0.74, 0.50), (-0.74, 0.75), (-0.94, 0.75), (-0.94, 0.50), (-1.08, 0.50), (-1.08, 0.75), (-1.28, 0.75)], 0.5, K1, y=0.4, pah=0.05)
    levha('roket', [(0.62, -1.1), (1.10, -1.1), (1.10, 0.35), (0.86, 1.05), (0.62, 0.35)], 0.5, K3, y=0.4, pah=0.08)
    levha('burun', [(0.60, 0.36), (1.12, 0.36), (0.86, 1.14)], 0.54, K2, y=0.38, pah=0.06)
    levha('ev', dik(-0.62, 0.62, -1.1, -0.18), 0.6, malzeme('ka4', '#ffd35c', 0.5, isima=0.15), y=-0.3, pah=0.07)
    levha('dam', [(-0.86, -0.24), (0.86, -0.24), (0, 0.52)], 0.72, malzeme('ka5', '#2f7de1', 0.45, isima=0.12), y=-0.32, pah=0.08)
    levha('kapi', dik(-0.17, 0.17, -1.08, -0.52), 0.1, K2, y=-0.66, pah=0.03)
    ikon_cek('i_kasaba')


def i_oynat():
    levha('u', [(-0.72, -1.05), (1.05, 0), (-0.72, 1.05)], 0.55, IB(), pah=0.14)
    ikon_cek('i_oynat')


def i_dur():
    kutu('k', (0, 0, 0), (1.66, 0.55, 1.66), IB(), pah=0.22)
    ikon_cek('i_dur')


def i_silgi():
    k = bos('s', C.KOK, (0, 0, 0.05), (0, 32, 0))
    kutu('g', (0.42, 0, 0), (1.05, 0.7, 0.96), malzeme('silgim', '#2f7de1', 0.4, kaplama=0.5, isima=0.1), k, pah=0.12)
    kutu('p', (-0.50, 0, 0), (0.98, 0.7, 0.94), malzeme('silgip', '#ff9db4', 0.55, isima=0.15), k, pah=0.18)
    kutu('c', (0.0, -0.02, 0), (0.18, 0.72, 0.98), IB(), k, pah=0.04)
    ikon_cek('i_silgi')


# ---------------------------------------------------------------- iş listesi
ISLER = [
    par('duvar', tugla('#c62a20', '#e2453a', 'duvar')), par('yuk_m', tugla('#1f5fc0', '#3f8aea', 'yuk_m')), par('yuk_y', tugla('#1e8b50', '#3dbb72', 'yuk_y')), par('yuk_s', tugla('#f0a612', '#ffc93c', 'yuk_s')),
    par('kapi', kapi(KIRMIZI, '#f0a818', '#ffcb45', 'sari'), alt=8), par('kapi_m', kapi(BEYAZ, '#2469cf', '#4594f0', 'mavi'), alt=8), par('pencere', pencere),
    par('cati_sol', cati_yarim(-1), sol=16, ust=34, alt=12), par('cati_sag', cati_yarim(1), sag=16, ust=44, alt=12),
    par('ayak', ayak), par('kemer_sol', kemer_(-1), ust=12), par('kemer_sag', kemer_(1), ust=12), par('kilit', kilit, ust=12), par('korkuluk', korkuluk, ust=12), par('iskele', iskele, ust=44, alt=22),
    par('halka_k', halka('#c62a20', '#e2453a', 'k', False)), par('halka_b', halka('#e2e5ec', '#fbfbf6', 'b', True)), par('fener', fener, ust=14, alt=8), par('kubbe', kubbe, ust=16, alt=6), par('cati_tepe', cati_tepe, sol=14, sag=14, ust=22, alt=12),
    par('teker', teker), par('kazan', kazan, sag=12, ust=14), par('kabin_t', kabin_t), par('cati_t', cati_t, sol=12, sag=12, ust=14), par('baca', baca, ust=12),
    par('kule', kule), par('kule_p', kule_p), par('kulah', kulah, ust=52, alt=8), par('kale_kapi', kale_kapi), par('mazgal', mazgal, ust=10), par('tahta', tahta, ust=10),
    par('kanat_sol', kanat(-1), sol=26, sag=12, alt=10), par('kanat_sag', kanat(1), sol=12, sag=26, alt=10), par('motor', motor, alt=8), par('govde', govde('duz'), alt=8), par('govde_p', govde('pencere'), alt=8), par('govde_s', govde('serit'), alt=8),
    par('burun', burun, ust=52, alt=8), par('yan_burun', yan_burun, ust=16, alt=8), par('cerceve', cerceve, ust=8),
    ('vinc_ray', vinc_ray), ('vinc_uc', vinc_uc), ('vinc_direk', vinc_direk), ('vinc_taban', vinc_taban), ('vinc_araba', vinc_araba), ('vinc_agirlik', vinc_agirlik),
    ('kiskac_acik', kiskac(True)), ('kiskac_kapali', kiskac(False)), ('kabin', kabin), ('kabin_on', kabin_on),
    ('palet', palet), ('temel_beton', temel('beton')), ('temel_ray', temel('ray')), ('temel_rampa', temel('rampa')), ('zemin', zemin), ('dere', dere), ('deniz', deniz), ('ufuk', ufuk),
    ('duba', duba), ('kum', kum), ('varil', varil), ('kayik', kayik),
    ('pano_2x3', pano(2, 3)), ('pano_3x3', pano(3, 3)), ('pano_2x6', pano(2, 6)), ('pano_4x4', pano(4, 4)), ('pano_3x5', pano(3, 5)),
    ('parilti', parilti), ('alev_0', alev(0)), ('alev_1', alev(1)), ('bayrak_0', bayrak(0)), ('bayrak_1', bayrak(1)), ('bayrak_2', bayrak(2)),
    ('i_ok', i_ok), ('i_al', i_al), ('i_birak', i_birak), ('i_tekrar', i_tekrar), ('i_adim', i_adim), ('i_oynat', i_oynat), ('i_kasaba', i_kasaba), ('i_dur', i_dur), ('i_silgi', i_silgi),
] + zipler()

if __name__ == '__main__':
    calistir(ISLER)
