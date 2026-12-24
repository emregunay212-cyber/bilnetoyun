"""Sayı Sayma — Sayı Treni: tepeler arasında küçük istasyon. Lokomotif ve vagonlar iki kattır (arka: iç duvar, koltuk · on: ön duvar, çatı);
yolcu ikisinin arasında durur. Yolcular kitaplıktan (matematik-kafe müşterileri). Ray üstü z = 0; vagon ölçüleri js/games/sayi-sayma.js OLCU ile aynı.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
import arac  # noqa: E402

K, C = arac.K, arac.C
PI2 = 2 * math.pi
EG = 8                                               # kamera eğimi: yolcu resimleriyle aynı

# ---------------------------------------------------------------- renkler
KIREMIT = lambda: malzeme('kiremit', '#c4472f', 0.38, kaplama=0.55, r2='#e06a4a', aralik=(2, 20))
KIREMIT2 = lambda: malzeme('kiremit2', '#8f2f22', 0.45, kaplama=0.4)
KREM = lambda: malzeme('krem', '#fff0d2', 0.5, kaplama=0.35)
KREM2 = lambda: malzeme('krem2', '#f0d9ae', 0.6)
ALTIN = lambda: malzeme('altin', '#f0b030', 0.28, kaplama=0.7, r2='#ffd766', aralik=(-1, 1))
KOYU = lambda: malzeme('koyu', '#31435a', 0.45, kaplama=0.4)
CELIK = lambda: malzeme('celik', '#8b97a6', 0.35, kaplama=0.5)
IC = lambda: malzeme('ic', '#fbe7c0', 0.8, r2='#fff3d8', aralik=(3, 18))
CAM = lambda: malzeme('cam', '#bfe6f5', 0.25, kaplama=0.6, isima=0.25)
KOLTUK = lambda: malzeme('koltuk', '#dd9a86', 0.75, r2='#ebb3a1', aralik=(4, 13))
TAHTA = lambda: malzeme('tahta', '#b9824d', 0.75)
RENK = {
    'a': ('#1f9d98', '#49c4bb', '#12716d'),          # turkuaz
    'b': ('#f0b94a', '#ffd987', '#b97d1c'),          # sıcak krem-sarı
    'y': ('#7a8fd0', '#a3b4ea', '#50629f'),          # yük vagonu: soluk mavi-mor
}


def govde(k):
    return malzeme('gv' + k, RENK[k][0], 0.4, kaplama=0.5, r2=RENK[k][1], aralik=(3, 9))


def govde2(k):
    return malzeme('gk' + k, RENK[k][2], 0.45, kaplama=0.4)


def daire(r, n=40, x=0.0, z=0.0):
    return [(x + r * math.cos(PI2 * i / n), z + r * math.sin(PI2 * i / n)) for i in range(n)]


def dikme(profil, mal, yer=(0, 0, 0), n=56, eb=None):
    """(yarıçap, z) profilini dikey eksende döndürür."""
    v, f = [], []
    for r, z in profil:
        v += [(r * math.cos(PI2 * j / n), r * math.sin(PI2 * j / n), z) for j in range(n)]
    for i in range(len(profil) - 1):
        f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(profil) - 1) * n, len(profil) * n))]
    o = nesne('dikme', v, f, mal, eb or C.KOK)
    o.location = yer
    m = o.modifiers.new('pah', 'BEVEL')
    m.width, m.segments, m.angle_limit, m.harden_normals = 0.12, 3, math.radians(28), True
    return o


def tekerlek(x, z, r, y=-3.6):
    """Dökme tekerlek: koyu lastik, kırmızı kol, altın göbek. Kodla döner, bu yüzden ışığı düz."""
    N = [(x + r * 0.90 * math.cos(PI2 * i / 40), y, z + r * 0.90 * math.sin(PI2 * i / 40)) for i in range(41)]
    boru('lastik', N, [r * 0.13] * 41, KOYU(), C.KOK, n=90, seg=14)
    levha('disk', daire(r * 0.84), 0.35, malzeme('tekdisk', '#ffe2a6', 0.5, kaplama=0.4), C.KOK, y=y + 0.35, pah=0.05, yer=(x, z))
    for i in range(6):
        a = 60 * i
        kutu('kol', (x + r * 0.42 * math.cos(math.radians(a)), y - 0.02, z + r * 0.42 * math.sin(math.radians(a))), (r * 0.82, 0.42, r * 0.17), malzeme('tekkol', '#d2533a', 0.4, kaplama=0.5), C.KOK, pah=0.12, rot=(0, -a, 0))
    kure('gobek', (x, y - 0.2, z), (r * 0.22, 0.4, r * 0.22), ALTIN(), C.KOK, seg=28, hal=16)


# ================================================================ vagonlar
def en(n):
    return n * 10 + 4


def cati(W, z, k):
    """Kenarları yuvarlak, hafif bombeli çatı."""
    N = 24
    ust = [(-W / 2 - 1.0 + (W + 2.0) * i / N, z + 0.9 + 1.3 * math.sin(math.pi * i / N) ** 0.55) for i in range(N + 1)]
    levha('cati', [(-W / 2 - 1.0, z), (W / 2 + 1.0, z)] + ust[::-1], 9.6, govde(k), C.KOK, y=0, pah=0.35)
    kutu('sacak', (0, -4.7, z + 0.25), (W + 2.3, 0.6, 0.7), KREM(), C.KOK, pah=0.25)


def vagon_arka(n, kat):
    def f():
        W = en(n)
        ust = 18.2 if kat == 1 else 32.4
        kutu('taban', (0, 0, 3.6), (W - 0.6, 7.6, 0.8), KREM2(), C.KOK, pah=0.2)
        kutu('duvar', (0, 3.6, (3.6 + ust) / 2), (W - 0.6, 0.6, ust - 3.6 + 1), IC(), C.KOK, pah=0.2)
        for s in (-1, 1):
            kutu('yan', (s * (W / 2 - 0.55), 0.4, (3.6 + ust) / 2), (0.7, 6.8, ust - 3.4), KREM2(), C.KOK, pah=0.2)
        for t in range(kat):
            z0 = 3.9 + 14.2 * t
            for i in range(n):
                x = (i - (n - 1) / 2) * 10
                levha('pencere', yuvarlak(-3.7, 3.7, 0, 6.2, 1.5), 0.25, CAM(), C.KOK, y=3.25, pah=0.05, yer=(x, z0 + 6.7))
                boru('cerceve', [(x + a, 3.1, z0 + 6.7 + b) for a, b in (lambda Q: Q + Q[:1])(yuvarlak(-3.7, 3.7, 0, 6.2, 1.5))], [0.26] * (len(yuvarlak(-3.7, 3.7, 0, 6.2, 1.5)) + 1), KREM(), C.KOK, n=110, seg=10)
                levha('sirt', yuvarlak(-3.5, 3.5, 0, 7.4, 2.2), 1.3, KOLTUK(), C.KOK, y=1.9, pah=0.5, yer=(x, z0 + 0.6))
        if kat == 2:
            kutu('ara', (0, 0, 17.9), (W - 0.6, 7.6, 0.8), KREM2(), C.KOK, pah=0.2)
        cekim(f'v{n * kat}_arka', W * 10 + 40, 232 if kat == 1 else 376, W * 5 + 20, 220 if kat == 1 else 364, 2, EG)
    return f'v{n * kat}_arka', f


def on_duvar(W, z0, z1, k, n):
    G, G2 = govde(k), govde2(k)
    kutu('on', (0, -4.0, (z0 + z1) / 2), (W, 0.8, z1 - z0), G, C.KOK, pah=0.35)
    kutu('kupeste', (0, -4.05, z1), (W + 0.7, 1.3, 0.75), KREM(), C.KOK, pah=0.32)
    kutu('serit', (0, -4.42, z0 + 0.55), (W - 0.5, 0.3, 0.5), G2, C.KOK, pah=0.1)
    for i in range(n):                                               # her koltuğun altında yumuşak bir pano: on yer bir bakışta sayılır
        x = (i - (n - 1) / 2) * 10
        levha('pano', yuvarlak(-3.9, 3.9, 0, z1 - z0 - 2.1, 0.7), 0.3, malzeme('pano' + k, RENK[k][1], 0.45, kaplama=0.4), C.KOK, y=-4.45, pah=0.12, yer=(x, z0 + 1.25))


def sasi(W, k, kanca=True):
    kutu('sasi', (0, -1.0, 2.75), (W - 1, 6.2, 1.1), KOYU(), C.KOK, pah=0.25)
    for s in (-1, 1):
        kutu('tampon', (s * (W / 2 + 0.55), -1.8, 2.8), (1.3, 1.2, 0.7), CELIK(), C.KOK, pah=0.2)
        for u in (-1.9, 1.9):                                        # tekerlek yuvası (tekerlek ayrı resimdir)
            kutu('yuva', (s * (W / 2 - 7.2) + u * 0, -3.7, 2.7), (6.4, 0.5, 0.5), CELIK(), C.KOK, pah=0.15)


def vagon_on(n, kat, k):
    def f():
        W = en(n)
        sasi(W, k)
        on_duvar(W, 3.3, 8.3, k, n)
        ust = 18.4
        if kat == 2:
            on_duvar(W, 17.6, 22.2, k, n)
            ust = 32.6
        for s in (-1, 1):
            kutu('direk', (s * (W / 2 - 0.5), -3.9, (8 + ust) / 2), (1.0, 0.9, ust - 8), KREM(), C.KOK, pah=0.3)
        cati(W, ust, k)
        cekim(f'v{n * kat}{k}_on', W * 10 + 40, 232 if kat == 1 else 376, W * 5 + 20, 220 if kat == 1 else 364, 2, EG)
    return f'v{n * kat}{k}_on', f


def yuk_arka():
    W = en(5)
    kutu('taban', (0, 0, 3.6), (W - 0.6, 7.6, 0.8), TAHTA(), C.KOK, pah=0.2)
    for i in range(3):
        kutu('tahta', (0, 3.6, 5.2 + 2.6 * i), (W - 0.4, 0.6, 2.4), malzeme('tahta%d' % (i % 2), ('#d8a56b', '#cc985e')[i % 2], 0.75), C.KOK, pah=0.25)
    for s in (-1, 1):
        kutu('yan', (s * (W / 2 - 0.5), 0, 7.6), (0.8, 7.4, 7.8), malzeme('tahta1', '#cc985e', 0.75), C.KOK, pah=0.25)
    cekim('yuk_arka', W * 10 + 40, 150, W * 5 + 20, 138, 2, EG)


def yuk_on():
    W = en(5)
    sasi(W, 'y')
    G, G2 = govde('y'), govde2('y')
    for i in range(2):
        kutu('on', (0, -4.0, 4.55 + 2.35 * i), (W, 0.8, 2.2), G, C.KOK, pah=0.3)
    for i in range(6):
        x = (i - 2.5) * (W - 1.4) / 5
        kutu('kusak', (x, -4.45, 5.8), (1.2, 0.5, 5.0), G2, C.KOK, pah=0.2)
        kure('percin', (x, -4.8, 7.4), 0.24, ALTIN(), C.KOK, seg=16, hal=10)
        kure('percin', (x, -4.8, 4.3), 0.24, ALTIN(), C.KOK, seg=16, hal=10)
    kutu('kupeste', (0, -4.05, 8.3), (W + 0.7, 1.3, 0.7), KREM(), C.KOK, pah=0.32)
    cekim('yuk_on', W * 10 + 40, 150, W * 5 + 20, 138, 2, EG)


# ================================================================ lokomotif (sola gider): kabin sağda, penceresi açık
def loko_arka():
    kutu('ic', (10.5, 3.4, 12.5), (13.6, 0.6, 18.0), malzeme('kabin_ic', '#e9c79a', 0.8), C.KOK, pah=0.2)
    levha('cam', yuvarlak(-4.2, 4.2, 0, 7.0, 1.4), 0.3, CAM(), C.KOK, y=3.0, pah=0.05, yer=(10.5, 12.2))
    kutu('ara', (4.2, 0, 12.5), (0.6, 7.0, 17), malzeme('kabin_ic2', '#d4a873', 0.8), C.KOK, pah=0.2)
    cekim('loko_arka', 380, 288, 190, 274, 2, EG)


def loko_on():
    R, R2, A, KO, KR = KIREMIT(), KIREMIT2(), ALTIN(), KOYU(), KREM()
    kutu('sasi', (0.6, -0.4, 3.4), (35.0, 9.4, 1.5), KO, C.KOK, pah=0.35)
    kutu('basamak', (0.8, -5.2, 4.5), (33.0, 1.4, 0.7), KR, C.KOK, pah=0.25)
    # kazan
    boru('kazan', [(-12.6, 0, 10.6), (-0.6, 0, 10.6)], (5.2, 5.2), R, C.KOK, n=10, seg=64)
    boru('burunkasa', [(-15.2, 0, 10.6), (-11.4, 0, 10.6)], (5.0, 5.35), KO, C.KOK, n=8, seg=64)
    kure('burun', (-15.2, 0, 10.6), (1.1, 4.7, 4.7), KO, C.KOK, seg=48, hal=30)
    for x in (-11.3, -6.0, -0.6):
        N = [(x, 5.32 * math.cos(PI2 * i / 32), 10.6 + 5.32 * math.sin(PI2 * i / 32)) for i in range(33)]
        boru('kusak', N, [0.30] * 33, A, C.KOK, n=80, seg=12)
    # fener
    dikme([(0.2, 0), (0.9, 0.2), (0.9, 1.0)], KO, (-14.2, -0.6, 15.6), 28)
    kure('fener', (-14.6, -1.2, 17.0), (1.5, 1.6, 1.6), A, C.KOK, seg=36, hal=22)
    kure('fenercam', (-15.6, -1.9, 17.0), (0.9, 1.1, 1.15), malzeme('isik', '#fff6c8', 0.2, isima=1.1), C.KOK, seg=28, hal=18)
    # baca, buhar kubbesi, düdük
    dikme([(1.7, 0), (1.55, 0.6), (1.45, 4.2), (2.3, 6.4), (2.5, 7.0), (2.1, 7.2)], KO, (-9.0, 0, 15.0))
    N = [(-9.0 + 2.45 * math.cos(PI2 * i / 32), 2.45 * math.sin(PI2 * i / 32), 21.9) for i in range(33)]
    boru('bacahalka', N, [0.32] * 33, A, C.KOK, n=80, seg=12)
    dikme([(2.2, 0), (2.1, 0.8), (1.9, 1.9), (1.2, 2.9), (0.3, 3.3)], A, (-2.6, 0, 15.4))
    dikme([(0.35, 0), (0.35, 1.6), (0.75, 1.8), (0.75, 3.0), (0.3, 3.3)], A, (1.8, 0, 15.6), 28)
    # kabin: penceresi açık yan duvar
    x0, x1, z0, z1, pz0, pz1 = 3.6, 17.4, 4.2, 23.4, 11.6, 21.4
    kose = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    kesik = [(x0 + 1.8, pz0), (x0 + 1.8, pz1), (x1 - 1.8, pz1), (x1 - 1.8, pz0)]       # tek parça çerçeve: dört dilim, köşeler gönyeli
    ic_ = [kesik[0], kesik[3], kesik[2], kesik[1]]
    for i in range(4):
        j = (i + 1) % 4
        levha('cerceve', [kose[i], kose[j], ic_[j], ic_[i]], 0.9, R, C.KOK, y=-5.6, pah=0.06)
    kutu('onduvar', (x0 + 0.3, 0, 13.8), (0.6, 10.6, 19.0), R, C.KOK, pah=0.15)
    kutu('esik', ((x0 + x1) / 2, -6.0, pz0), (x1 - x0 - 1.6, 1.5, 0.8), KR, C.KOK, pah=0.3)
    levha('pano', yuvarlak(-5.2, 5.2, 0, 4.4, 1.0), 0.3, KR, C.KOK, y=-6.1, pah=0.12, yer=((x0 + x1) / 2, 5.9))
    levha('pano2', yuvarlak(-4.7, 4.7, 0, 3.4, 0.8), 0.3, R2, C.KOK, y=-6.3, pah=0.12, yer=((x0 + x1) / 2, 6.4))
    cc = (x0 + x1) / 2
    levha('yildiz', [((1.45 if i % 2 == 0 else 0.62) * math.sin(PI2 * i / 10), (1.45 if i % 2 == 0 else 0.62) * math.cos(PI2 * i / 10)) for i in range(10)], 0.4, A, C.KOK, y=-6.55, pah=0.12, yer=(cc, 8.05))
    N_ = 20
    ust = [(x0 - 1.3 + (x1 - x0 + 2.6) * i / N_, z1 + 0.9 + 1.4 * math.sin(math.pi * i / N_) ** 0.6) for i in range(N_ + 1)]
    levha('cati', [(x0 - 1.3, z1), (x1 + 1.3, z1)] + ust[::-1], 13.4, KO, C.KOK, y=0, pah=0.35)
    kutu('sacak', (cc, -6.7, z1 + 0.25), (x1 - x0 + 2.8, 0.6, 0.6), A, C.KOK, pah=0.2)
    # ön tampon ve kar küreği
    kutu('tampon', (-16.6, -1.0, 3.6), (1.6, 6.6, 1.8), R2, C.KOK, pah=0.35)
    levha('kurek', [(-16.2, 3.0), (-16.2, 0.5), (-19.0, 0.4)], 7.0, KR, C.KOK, y=0, pah=0.2)
    cekim('loko_on', 380, 288, 190, 274, 2, EG)


def teker():
    tekerlek(0, 0, 3.0, 0)
    cekim('teker', 70, 70, 35, 35, 3, 0)


# ================================================================ yer ve arka
def ray():
    T = 16.0
    rnd = random.Random(5)
    kutu('balast', (0, 1.5, -1.6), (T * 3, 17, 1.6), malzeme('balast', '#d9cdb8', 0.95), C.KOK, pah=0.3)
    for i in range(120):
        x, y = rnd.uniform(-T / 2, T / 2), rnd.uniform(-7.0, 9.0)
        for xx in (-T, 0, T):
            tas((x + xx, y, -0.95), (rnd.uniform(0.3, 0.55),) * 3, malzeme('cakil%d' % (i % 3), ('#cfc0a6', '#e3d8c4', '#bfb097')[i % 3], 0.9), i)
    for i in range(-6, 12):
        kutu('travers', (-T / 2 + 2.0 + 4.0 * i, 0.4, -0.75), (1.7, 11.5, 0.8), malzeme('travers', '#9a6a41', 0.85), C.KOK, pah=0.18)
    for y in (-3.6, 4.2):
        kutu('ray', (0, y, -0.25), (T * 3, 0.55, 0.65), malzeme('raym', '#a9b4c2', 0.3, kaplama=0.6), C.KOK, pah=0.14)
    cekim('ray', 160, 46, 80, 16, 2, EG)


def peron():
    """Peronun üstü: sarı çizgi, geniş taşlar. Alt kenarı düz renkte biter, altını css doldurur."""
    T = 16.0
    kutu('kenar', (0, 0.6, -0.5), (T * 3, 2.0, 1.4), malzeme('pkenar', '#a07c56', 0.8), C.KOK, pah=0.25)
    kutu('zemin', (0, -70, -0.45), (T * 3, 139, 1.0), malzeme('pzemin', '#a98a63', 0.85), C.KOK, pah=0.05)
    kutu('sari', (0, -7.5, 0.02), (T * 3, 6.5, 0.14), malzeme('psari', '#d99b1f', 0.7), C.KOK, pah=0.05)
    for i in range(-3, 4):
        for j in range(3):
            kutu('tas', ((i + 0.5 * (j % 2)) * 8.0, -26 - 26 * j, 0.02), (7.7, 25.0, 0.16), malzeme('ptas%d' % ((i + j) % 2), ('#c4a57c', '#bb9b71')[(i + j) % 2], 0.85), C.KOK, pah=0.06)
    cekim('peron', 160, 130, 80, 12, 2, EG)


def istasyon():
    D, D2 = malzeme('duvar', '#eed9b2', 0.8, r2='#f6e6c6', aralik=(0, 14)), malzeme('kaide', '#d9a679', 0.8)
    R = malzeme('kir', '#cf6a4c', 0.7, r2='#e58a69', aralik=(13, 21))
    KA = malzeme('kapi', '#2f8f8a', 0.5, kaplama=0.4)
    kutu('govde', (0, 0, 7), (26, 10, 14), D, C.KOK, pah=0.3)
    kutu('kaide', (0, 0, 0.9), (26.8, 10.8, 1.8), D2, C.KOK, pah=0.3)
    levha('cati', [(-15.2, 13.4), (15.2, 13.4), (11.0, 19.4), (-11.0, 19.4)], 13.5, R, C.KOK, y=0, pah=0.4)
    for i in range(3):
        kutu('kiremit', (0, -6.55 + 0.02 * i, 14.7 + 1.55 * i), (29.2 - 2.2 * i, 0.5, 0.35), malzeme('kir2', '#b5523a', 0.7), C.KOK, pah=0.12)
    # saat kulesi
    kutu('kule', (0, -1.5, 18.5), (8.4, 9.4, 11), D, C.KOK, pah=0.3)
    levha('kulecati', [(-5.6, 23.8), (5.6, 23.8), (0, 29.6)], 11.6, R, C.KOK, y=-1.5, pah=0.4)
    levha('saat', daire(3.0), 0.5, malzeme('kadran', '#ffffff', 0.5), C.KOK, y=-6.4, pah=0.1, yer=(0, 19.2))
    boru('saathalka', [(3.0 * math.cos(PI2 * i / 32), -6.6, 19.2 + 3.0 * math.sin(PI2 * i / 32)) for i in range(33)], [0.36] * 33, ALTIN(), C.KOK, n=80, seg=12)
    for a, b in ((-35, 2.1), (70, 1.5)):
        kutu('kol', (0.5 * b * math.sin(math.radians(a)), -6.95, 19.2 + 0.5 * b * math.cos(math.radians(a))), (0.42, 0.25, b), KOYU(), C.KOK, pah=0.1, rot=(0, a, 0))
    kure('orta', (0, -7.1, 19.2), 0.34, KOYU(), C.KOK, seg=16, hal=10)
    # kapı ve pencereler
    levha('kapi', yuvarlak(-2.6, 2.6, 0, 9.2, 2.5), 0.6, KA, C.KOK, y=-5.2, pah=0.15, yer=(0, 1.4))
    levha('kapicam', yuvarlak(-1.7, 1.7, 0, 3.6, 1.6), 0.4, malzeme('sicakcam', '#ffe3a0', 0.4, isima=0.35), C.KOK, y=-5.6, pah=0.08, yer=(0, 6.0))
    for s in (-1, 1):
        for x in (6.0, 10.4):
            levha('cam', yuvarlak(-1.55, 1.55, 0, 5.0, 1.4), 0.5, malzeme('sicakcam', '#ffe3a0', 0.4, isima=0.35), C.KOK, y=-5.15, pah=0.08, yer=(s * x, 5.0))
            kutu('pervaz', (s * x, -5.6, 4.7), (4.0, 1.3, 0.6), KREM2(), C.KOK, pah=0.18)
            for q in range(3):
                kure('cicek', (s * x - 1.1 + 1.1 * q, -6.1, 5.4), 0.62, malzeme('cc%d' % (q % 2), ('#ee6f8e', '#ffc94d')[q % 2], 0.7), C.KOK, seg=18, hal=12)
    # saçak direkleri
    kutu('sundurma', (0, -8.2, 12.3), (27.6, 6.0, 0.7), KA, C.KOK, pah=0.25, rot=(7, 0, 0))
    for x in (-12.6, -4.6, 4.6, 12.6):
        boru('direk', [(x, -10.4, 0), (x, -10.4, 11.6)], (0.36, 0.36), KREM(), C.KOK, n=4, seg=16)
    cekim('istasyon', 320, 320, 160, 306, 2, EG)


def tepe_seridi(ad, G, Y, tohum, kat):
    """Sabah tepeleri: üç sıra soluk tepe, şeritli tarlalar, toplu ağaçlar. Altı düz çimen; üstü saydam (gök css'te)."""
    def f():
        rnd = random.Random(tohum)
        T = G / 10
        u1, u2, u3 = malzeme('u1', '#86a9c9', 0.95, r2='#a9c4da', aralik=(0, 22)), malzeme('u2', '#76b59a', 0.95, r2='#9ccfae', aralik=(0, 16)), malzeme('u3', '#7ab766', 0.95, r2='#a4d07e', aralik=(0, 9))
        for i in range(max(3, round(T / 26))):
            x = -T / 2 + T * (i + rnd.uniform(0.2, 0.8)) / max(3, round(T / 26))
            kure('t1', (x, 84 + 17 * (i % 2), -6), (rnd.uniform(20, 27), 8, min(rnd.uniform(20, 25), 21.6 if i % 2 else 25)), u1, C.KOK, seg=72, hal=40)
        for i in range(max(3, round(T / 24))):
            x = -T / 2 + T * (i + rnd.uniform(0.2, 0.8)) / max(3, round(T / 24))
            kure('t2', (x, 42 + 15 * (i % 2), -6), (rnd.uniform(20, 28), 7, rnd.uniform(15, 19)), u2, C.KOK, seg=72, hal=40)
        for i in range(max(3, round(T / 22))):
            x = -T / 2 + T * (i + rnd.uniform(0.2, 0.8)) / max(3, round(T / 22))
            kure('t3', (x, 18 + 6.5 * (i % 2), -7), (rnd.uniform(19, 27), 3, rnd.uniform(13, 17)), u3, C.KOK, seg=72, hal=40)
        gv = malzeme('agv', '#a98563', 0.9)
        for i in range(round(T / 5.2)):
            x = -T / 2 + T * (i + rnd.uniform(0.1, 0.9)) / round(T / 5.2)
            b = rnd.uniform(1.5, 2.5)
            C.agac(x, 11 + rnd.uniform(0, 3), rnd.uniform(1.0, 3.4), b, gv, malzeme('yp%d' % (i % 3), ('#57a06a', '#6fb05c', '#4d9478')[i % 3], 0.9), rnd, 0 if i % 3 else 1)
        for x, b, r in ((-0.36, 1.0, '#c9573d'), (-0.31, 0.8, '#d0713f'), (0.13, 0.9, '#c9573d'), (0.40, 1.05, '#b9503a')):      # vadide birkaç küçük ev
            x *= T
            kutu('ev', (x, 12.5, 2.6 + 1.2 * b), (3.4 * b, 2, 2.4 * b), malzeme('evd', '#e8d2a8', 0.85), C.KOK, pah=0.1)
            levha('evcati', [(x - 2.2 * b, 2.6 + 2.3 * b), (x + 2.2 * b, 2.6 + 2.3 * b), (x, 2.6 + 4.2 * b)], 2.6, malzeme('ev' + r, r, 0.8), C.KOK, y=12.5, pah=0.1)
            kutu('evkapi', (x, 11.4, 2.6 + 0.75 * b), (0.8 * b, 0.2, 1.5 * b), malzeme('evk', '#3f8f8a', 0.7), C.KOK, pah=0.04)
        kutu('cayir', (0, 4, -1.0), (T * 1.4, 16, 5.0), malzeme('cayir', '#93c468', 0.95, r2='#a8d17a', aralik=(-3, 2)), C.KOK, pah=0.4)
        cekim(ad, G, Y, G / 2, Y - 22, kat, EG)
    return ad, f


# ================================================================ eşya
def bilet(i):
    R = (('#e8694b', '#f5907a'), ('#1f9d98', '#49c4bb'), ('#e0a020', '#f6c65a'), ('#7d6fd0', '#a99cf0'))[i]

    def f():
        r = 1.0
        yk = lambda cx, cz, a0: [(cx + r * math.cos(math.radians(a0 + 90 * t / 8)), cz + r * math.sin(math.radians(a0 + 90 * t / 8))) for t in range(9)]
        Q = yk(4.5, -3.9, -90) + [(5.5 - 0.95 * math.sin(math.pi * t / 10), -0.95 * math.cos(math.pi * t / 10)) for t in range(11)] + yk(4.5, 3.9, 0)
        Q += yk(-4.5, 3.9, 90) + [(-5.5 + 0.95 * math.sin(math.pi * t / 10), 0.95 * math.cos(math.pi * t / 10)) for t in range(11)] + yk(-4.5, -3.9, 180)
        levha('bilet', Q, 0.8, malzeme('bg%d' % i, R[0], 0.5, kaplama=0.35, r2=R[1], aralik=(-4, 4)), C.KOK, y=0, pah=0.22)
        levha('ic', yuvarlak(-3.9, 3.9, -4.1, 4.1, 1.0), 0.5, malzeme('bic', '#fffaf0', 0.6), C.KOK, y=-0.45, pah=0.14)
        cekim(f'bilet_{i}', 120, 108, 60, 54, 2.6, 0)
    return f'bilet_{i}', f


def zil():
    A = malzeme('zil', '#eda521', 0.22, kaplama=0.9, r2='#ffd257', aralik=(-6, 2))
    dikme([(3.7, -5.4), (3.9, -5.0), (3.2, -4.2), (2.75, -2.2), (2.55, -0.4), (2.0, 0.9), (1.0, 1.7), (0.3, 1.9)], A, (0, 0, 0))
    boru('agiz', [(3.72 * math.cos(PI2 * i / 32), 3.72 * math.sin(PI2 * i / 32), -5.2) for i in range(33)], [0.34] * 33, ALTIN(), C.KOK, n=80, seg=12)
    kure('tokmak', (0.6, -0.6, -6.0), 1.05, KIREMIT2(), C.KOK, seg=28, hal=18)
    boru('halka', [(1.1 * math.cos(PI2 * i / 24), 0, 2.7 + 1.1 * math.sin(PI2 * i / 24)) for i in range(25)], [0.34] * 25, ALTIN(), C.KOK, n=60, seg=12)
    kaynastir('kurdele', [(-1.5, -1.2, 1.5, 0.9), (1.5, -1.2, 1.5, 0.9), (0, -1.6, 1.4, 0.7)], malzeme('kurdele', '#e8543f', 0.6), C.KOK, aralik=0.08, yumusat=3)
    kure('parlak', (-1.6, -2.6, -1.4), (0.35, 0.2, 1.3), malzeme('parlak', '#ffffff', 0.2, isima=0.7), C.KOK, rot=(0, 10, 0), seg=16, hal=12)
    cekim('zil', 96, 124, 48, 46, 3, 6)


def balkabagi():
    M1 = malzeme('kabak', '#ee7f22', 0.45, kaplama=0.45, r2='#ffab4a', aralik=(-3, 3))
    for i in range(9):
        a = PI2 * i / 9 + 0.17
        kure('dilim', (2.25 * math.cos(a), 2.25 * math.sin(a), 0), (1.45, 1.45, 2.65), M1, C.KOK, seg=40, hal=26)
    boru('sap', [(0, 0, 2.2), (0.1, 0, 3.4), (0.7, 0, 4.2)], (0.62, 0.42, 0.5), malzeme('ksap', '#6f8f3a', 0.7), C.KOK, n=12, seg=14)
    kure('yaprak', (1.7, -0.6, 3.0), (1.3, 0.7, 0.2), malzeme('kyap', '#6dbb4a', 0.6), C.KOK, rot=(20, -14, 0), seg=26, hal=14)
    cekim('y_balkabagi', 84, 84, 42, 47, 3, EG)


def bavul():
    """İnen yolcunun önündeki bavul (yolcu resimlerinin ayağı yok)."""
    G = malzeme('bavul', '#a8623a', 0.6, r2='#c98252', aralik=(0, 5))
    kutu('govde', (0, 0, 2.5), (7.6, 2.6, 4.8), G, C.KOK, pah=0.6)
    for x in (-2.2, 2.2):
        kutu('kemer', (x, -0.1, 2.5), (0.7, 2.8, 5.0), malzeme('kemer', '#f3dcae', 0.6), C.KOK, pah=0.12)
        kutu('toka', (x, -1.5, 3.2), (0.95, 0.3, 0.7), ALTIN(), C.KOK, pah=0.1)
    boru('sap', [(-1.0, 0, 4.7), (-0.9, 0, 5.6), (0.9, 0, 5.6), (1.0, 0, 4.7)], (0.26,) * 4, KOYU(), C.KOK, n=24, seg=12)
    cekim('bavul', 88, 70, 44, 62, 2.4, EG)


def elma():
    E = malzeme('elma', '#d8352c', 0.25, kaplama=0.8, r2='#f2604a', aralik=(-3, 3))
    kure('elma', (0, 0, -0.2), (3.3, 3.3, 3.05), E, C.KOK, sekil=lambda x, y, q: (x * (1 + 0.10 * q), y * (1 + 0.10 * q), q - 0.30 * math.exp(-9 * (x * x + y * y)) * (1 if q > 0 else -0.6)), seg=72, hal=48)
    boru('sap', [(0, 0, 1.7), (0.1, 0, 2.9), (0.5, 0, 3.7)], (0.26, 0.24, 0.32), malzeme('esap', '#7a4a24', 0.8), C.KOK, n=10, seg=12)
    kure('yaprak', (1.6, -0.2, 3.1), (1.35, 0.7, 0.2), malzeme('eyap', '#5cb748', 0.5), C.KOK, rot=(24, -20, 0), seg=28, hal=14)
    kure('parlak', (-1.35, -2.6, 1.1), (0.55, 0.2, 0.8), malzeme('parlak', '#ffffff', 0.2, isima=0.7), C.KOK, rot=(-20, 24, 0), seg=16, hal=12)
    cekim('y_elma', 84, 84, 42, 47, 3, EG)


def hediye():
    G, S_ = malzeme('hkutu', '#6f63cf', 0.5, kaplama=0.35, r2='#9187ea', aralik=(-3, 3)), malzeme('hserit', '#ffd34d', 0.4, kaplama=0.5)
    kutu('kutu', (0, 0, -0.6), (6.0, 6.0, 4.8), G, C.KOK, pah=0.35)
    kutu('kapak', (0, 0, 2.1), (6.7, 6.7, 1.3), malzeme('hkapak', '#8378e0', 0.5, kaplama=0.35), C.KOK, pah=0.35)
    kutu('serit', (0, -0.1, -0.3), (1.2, 6.95, 5.5), S_, C.KOK, pah=0.15)
    for s in (-1, 1):
        boru('fiyonk', [(0, 0, 2.7), (s * 1.0, -0.2, 4.0), (s * 2.3, -0.3, 4.1), (s * 2.0, -0.3, 3.0), (0, 0, 2.8)], (0.32, 0.42, 0.46, 0.42, 0.32), S_, C.KOK, n=36, seg=14)
    kure('dugum', (0, -0.4, 3.0), 0.6, S_, C.KOK, seg=22, hal=14)
    cekim('y_hediye', 84, 84, 42, 50, 3, EG)


def top_():
    B = malzeme('tbeyaz', '#fff8ea', 0.35, kaplama=0.6)
    kure('top', (0, 0, 0), 3.5, B, C.KOK, seg=72, hal=48)
    for i, r in enumerate(('#e8503c', '#2f9fd6', '#f6b92e')):
        a0 = PI2 * i / 3 - 1.9
        v, f, n, m = [], [], 14, 26
        for q in range(m + 1):
            fi = math.pi * (0.06 + 0.88 * q / m)
            for j in range(n + 1):
                a = a0 + (PI2 / 6) * (j / n) + 0.0
                v.append((3.54 * math.sin(fi) * math.cos(a), 3.54 * math.sin(fi) * math.sin(a), 3.54 * math.cos(fi)))
        for q in range(m):
            for j in range(n):
                f.append((q * (n + 1) + j, (q + 1) * (n + 1) + j, (q + 1) * (n + 1) + j + 1, q * (n + 1) + j + 1))
        o = nesne('dilim', v, f, malzeme('td%d' % i, r, 0.35, kaplama=0.6), C.KOK)
        o.rotation_euler = (0.5, 0.35, 0)
    kure('kapak', (3.5 * math.sin(0.35) * 1.0, -3.5 * math.sin(0.5) * 0.93, 3.5 * 0.83), 0.62, B, C.KOK, seg=22, hal=14)
    cekim('y_top', 84, 84, 42, 42, 3, EG)


def mini_vagon():
    """Yukarıdaki yol göstergesinin vagonu: ortası sayı için boş krem pano."""
    kutu('govde', (0, 0, 2.7), (5.0, 2.4, 3.0), govde('a'), C.KOK, pah=0.3)
    kutu('cati', (0, 0, 4.35), (5.4, 2.8, 0.55), KIREMIT(), C.KOK, pah=0.22)
    levha('pano', yuvarlak(-1.75, 1.75, 0, 2.3, 0.5), 0.3, KREM(), C.KOK, y=-1.3, pah=0.08, yer=(0, 1.6))
    kutu('sasi', (0, 0, 1.0), (5.2, 2.0, 0.5), KOYU(), C.KOK, pah=0.12)
    for x in (-1.6, 1.6):
        levha('tk', daire(0.72, 28), 0.4, KOYU(), C.KOK, y=-1.2, pah=0.08, yer=(x, 0.75))
        kure('g', (x, -1.45, 0.75), (0.28, 0.15, 0.28), ALTIN(), C.KOK, seg=14, hal=10)
    cekim('mini_vagon', 64, 56, 32, 51, 4, 4)


def duman():
    kaynastir('duman', [(0, 0, 0, 1.9), (-1.6, 0, -0.4, 1.4), (1.6, 0.1, -0.3, 1.5), (0.5, -0.2, 1.3, 1.4), (-0.9, 0, 1.0, 1.2)], malzeme('duman', '#ffffff', 0.9, r2='#e6eef5', aralik=(1.5, -2.2), isima=0.15), C.KOK, aralik=0.1, yumusat=5)
    cekim('duman', 72, 60, 36, 32, 2.4, 6)


# ================================================================ Makinist Zıp
def zip_makinist(ad, poz, donuk=-60):
    def f():
        MK = odunc('matematik-kafe')
        MK.TEAL = lambda: malzeme('tulum', '#2f6fae', 0.7, r2='#4b8fd0', aralik=(0.2, 2.0))
        MK.TEAL2 = lambda: malzeme('tulum2', '#24578c', 0.7)
        kok = sincap('zip', poz, donuk)
        kok.scale = [s * 2.6 for s in kok.scale]
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith(('percem', 'bacak')):
                o.hide_render = True
            if o.name.split('.')[0] == 'kulak':
                o.location.y *= 1.42
                o.location.z -= 0.26
                o.rotation_euler.x *= 2.1
        MK.onluk(A_['govde'])
        # makinist kepi: lacivert kasket, krem bant, altın düğme
        b = bos('kep', A_['bas'], (0.02, 0, 1.78), (0, 5, 0))
        L = malzeme('kep', '#2b4f86', 0.65, r2='#3f6cae', aralik=(0, 1))
        dikme([(1.02, 0.0), (1.05, 0.12), (1.05, 0.42), (1.18, 0.62), (1.28, 0.86), (1.12, 1.10), (0.60, 1.24), (0.1, 1.27)], L, n=48, eb=b)
        dikme([(1.07, 0.08), (1.10, 0.12), (1.10, 0.36), (1.07, 0.40)], malzeme('kepbant', '#fff0d2', 0.7), n=48, eb=b)
        kure('siper', (0.92, 0, 0.06), (0.74, 0.92, 0.10), malzeme('siper', '#1c3560', 0.35, kaplama=0.6), b, rot=(0, 16, 0), seg=36, hal=16)
        kure('dugme', (1.10, 0, 0.28), (0.12, 0.22, 0.22), ALTIN(), b, seg=20, hal=12)
        cekim(ad, 216, 190, 124, 172, 2.4, EG)
    return ad, f


def ziplar():
    P = K.kareler()
    return [zip_makinist('zip_bekle', dict(P['dur_0'], el_l=(0.62, 1.0, 1.20), el_r=(0.80, 0.85, 1.30))),
            zip_makinist('zip_el_0', K.poz(egil=0, bas=(4, 3, 0), el_l=(0.55, 1.0, 1.15), el_r=(0.45, 1.75, 2.75), kuyruk=0.2, kulak=-6, agiz='acik')),
            zip_makinist('zip_el_1', K.poz(egil=0, bas=(-3, 3, 0), el_l=(0.55, 1.0, 1.15), el_r=(0.45, 1.25, 3.10), kuyruk=-0.2, kulak=-6, agiz='acik')),
            zip_makinist('zip_sevinc', P['sevinc_1'])]


isler = [('loko_arka', loko_arka), ('loko_on', loko_on), ('teker', teker)]
isler += [vagon_arka(3, 1), vagon_arka(5, 1), vagon_arka(5, 2)] + [vagon_on(3, 1, 'a'), vagon_on(3, 1, 'b'), vagon_on(5, 1, 'a'), vagon_on(5, 1, 'b'), vagon_on(5, 2, 'a')]
isler += [('yuk_arka', yuk_arka), ('yuk_on', yuk_on), ('ray', ray), ('peron', peron), ('istasyon', istasyon), tepe_seridi('tepeler', 1600, 330, 7, 1.2)]
isler += [bilet(i) for i in range(4)] + [('zil', zil), ('bavul', bavul), ('y_elma', elma), ('y_balkabagi', balkabagi), ('y_hediye', hediye), ('y_top', top_), ('mini_vagon', mini_vagon), ('duman', duman)]
isler += ziplar()
calistir(isler)
