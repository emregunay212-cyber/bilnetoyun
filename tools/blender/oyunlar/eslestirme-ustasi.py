"""Eşleştirme Ustası çizimleri: Postacı Zıp, iki tür zarf, mektup, damga, pul, çuval, posta kutusu, pano, postane duvarı ve tezgâhı,
menüdeki kasaba haritası (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/eslestirme-ustasi.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Zarflar bize dönüktür, dayanak noktası ortalarıdır. `_arka` açık zarfın sırtı ve kapağı, `_on` öndeki cebidir: mektup ikisinin arasından çıkar.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI2 = math.sin, math.cos, 2 * math.pi
MK, LA = odunc('matematik-kafe'), odunc('labirent-avcisi')
EG = 8

KRAFT = lambda: malzeme('kraft', '#d8ae76', 0.8, r2='#e6c593', aralik=(-3.4, 3.4))
KRAFT2 = lambda: malzeme('kraft2', '#e9cb9b', 0.8)
KRAFT3 = lambda: malzeme('kraft3', '#b98a52', 0.85)
AKZ = lambda: malzeme('akz', '#dfe8f1', 0.75, r2='#eef3f8', aralik=(-3.4, 3.4))
AKZ2 = lambda: malzeme('akz2', '#f1f5f9', 0.7)
AKZ3 = lambda: malzeme('akz3', '#a9bdd2', 0.8)
MAVI = lambda: malzeme('mavi', '#2b6cb0', 0.45, kaplama=0.25)
KMAVI = lambda: malzeme('kmavi', '#1d4a80', 0.5, kaplama=0.2)
TUGLA = lambda: malzeme('tugla', '#c8442e', 0.45, kaplama=0.35)
KTUGLA = lambda: malzeme('ktugla', '#9c3020', 0.5)
ALTIN = lambda: malzeme('altin', '#ffb92e', 0.25, kaplama=0.8, r2='#ffe07a', aralik=(-1, 1), isima=0.08)
KREM = lambda: malzeme('krem', '#fffaf0', 0.6, sss=0.05)
CEVIZ = lambda: malzeme('ceviz', '#8a5a35', 0.6, gurultu=0.05, gurultu_olcek=0.5)
CEVIZ2 = lambda: malzeme('ceviz2', '#6b4226', 0.6, gurultu=0.05, gurultu_olcek=0.5)


def pozla(e):
    bpy.context.scene.view_settings.exposure = e


def kose(P, r=0.4, n=5):
    """Çokgenin köşelerini yuvarlatır."""
    C_, N = [], len(P)
    for i in range(N):
        a, b, c = Vector(P[i - 1]), Vector(P[i]), Vector(P[(i + 1) % N])
        q = min(r, (a - b).length * 0.45, (c - b).length * 0.45)
        u, w = b + (a - b).normalized() * q, b + (c - b).normalized() * q
        C_ += [tuple(u * (1 - t) ** 2 + b * 2 * t * (1 - t) + w * t * t) for t in (k / n for k in range(n + 1))]
    return C_


def disk(x, z, r, kal, mal, eb=None, y=0.0, pah=0.08, n=48):
    return levha('disk', [(r * COS(PI2 * k / n), r * S(PI2 * k / n)) for k in range(n)], kal, mal, eb, y=y, pah=pah, yer=(x, z))


# ================================================================ zarf ve mektup
G, Y = 4.62, 3.42                                    # zarfın yarı eni ve yarı boyu


def serit(x0, x1, z0, z1, y, eb=None):
    """Uçak postasının kırmızı-mavi eğik çizgili kenarı."""
    kal, adim, egik = 0.62, 1.30, 0.34
    def parca(P, m):
        levha('cz', P, 0.05, m, eb, y=y, pah=0.012)
    for z, yon in ((z0, 1), (z1 - kal, 1)):
        n = round((x1 - x0) / adim)
        a = (x1 - x0) / n
        for i in range(n):
            x = x0 + i * a + 0.12
            u = min(x + a * 0.56, x1 - 0.15)
            parca([(x, z), (u, z), (u + egik, z + kal), (x + egik, z + kal)], (TUGLA, MAVI)[i % 2]())
    for x, yon in ((x0, 1), (x1 - kal, 1)):
        n = round((z1 - z0 - 2 * kal) / adim)
        a = (z1 - z0 - 2 * kal) / n
        for i in range(n):
            z = z0 + kal + i * a + 0.22
            u = z + a * 0.56
            parca([(x, z), (x + kal, z + egik), (x + kal, u + egik), (x, u)], (MAVI, TUGLA)[i % 2]())


def muhur(z, y, r=1.02, mal=None, mal2=None, eb=None):
    """Palamut damgalı mum mühür."""
    m, m2 = mal or TUGLA(), mal2 or KTUGLA()
    levha('muhur', [((r + 0.07 * S(5 * PI2 * k / 60) + 0.05 * S(3 * PI2 * k / 60 + 1)) * COS(PI2 * k / 60), (r + 0.07 * S(5 * PI2 * k / 60)) * S(PI2 * k / 60)) for k in range(60)], 0.34, m, eb, y=y, pah=0.14, yer=(0, z))
    disk(0, z, r * 0.74, 0.34, m2, eb, y=y - 0.03, pah=0.05)
    MK.damga(eb or C.KOK, 0, z - 0.10, r * 0.74, malzeme('palamut' + ('m' if mal else ''), '#ffd9a8' if not mal else '#e6f1ff', 0.5), malzeme('palamut2' + ('m' if mal else ''), '#ffb98a' if not mal else '#b9d5f5', 0.5), y=y - 0.22)


def zarf_kapali(tur):
    def f():
        uc = tur == 'ucak'
        A, B, D = (AKZ(), AKZ2(), AKZ3()) if uc else (KRAFT(), KRAFT2(), KRAFT3())
        levha('govde', yuvarlak(-G, G, -Y, Y, 0.55), 0.55, A, pah=0.16)
        if uc:
            serit(-G + 0.10, G - 0.10, -Y + 0.10, Y - 0.10, -0.30)
        k = 0.86 if uc else 0.16                       # çizgili kenar kapağın dışında kalsın
        # yan katların izi, sonra kapak
        for s in (-1, 1):
            boru('iz', [(s * (G - k - 0.25), -0.30, -Y + k + 0.25), (s * 0.55, -0.31, -0.25)], (0.045, 0.045), D, C.KOK, n=6, seg=8)
        U = [(-G + k, Y - k), (G - k, Y - k), (0.75, -0.55), (-0.75, -0.55)]
        levha('golge', kose([(x * 1.0, z - 0.14) for x, z in U], 0.5), 0.05, D, y=-0.31, pah=0.012)
        levha('kapak', kose(U, 0.55), 0.20, B, y=-0.42, pah=0.08)
        muhur(-0.25, -0.62, 1.05, *((MAVI(), KMAVI()) if uc else ()))
        cekim(f'zarf_{tur}_kapali', 100, 80, 50, 40, 4, EG)
    return f'zarf_{tur}_kapali', f


def zarf_arka(tur):
    def f():
        uc = tur == 'ucak'
        A, B, D = (AKZ(), AKZ2(), AKZ3()) if uc else (KRAFT(), KRAFT2(), KRAFT3())
        a, b = -Y - 0.40, 1.95
        levha('sirt', yuvarlak(-G, G, a, b, 0.5), 0.35, D, y=0.5, pah=0.12)
        ic = malzeme('ic' + tur, '#8fb4dc' if uc else '#c8935a', 0.85)
        levha('ic', yuvarlak(-G + 0.35, G - 0.35, a + 0.3, b - 0.15, 0.4), 0.1, ic, y=0.34, pah=0.03)
        U = [(-G + 0.05, b - 0.35), (G - 0.05, b - 0.35), (1.15, b + 1.95), (-1.15, b + 1.95)]
        levha('kapak', kose(U, 0.5), 0.16, B, y=0.72, pah=0.06)
        levha('kapakic', kose([(x * 0.90, z * 0.86 + (b - 0.1) * 0.14) for x, z in U], 0.4), 0.1, ic, y=0.62, pah=0.03)
        cekim(f'zarf_{tur}_arka', 100, 80, 50, 40, 4, EG)
    return f'zarf_{tur}_arka', f


def zarf_on(tur):
    def f():
        uc = tur == 'ucak'
        A, B, D = (AKZ(), AKZ2(), AKZ3()) if uc else (KRAFT(), KRAFT2(), KRAFT3())
        a, b = -Y - 0.40, 1.95
        P = [(-G, a), (G, a), (G, b), (0.5, -0.95), (-0.5, -0.95), (-G, b)]
        levha('cep', kose(P, 0.5), 0.25, A, y=-0.3, pah=0.09)
        if uc:
            kal = 0.62
            for i in range(7):
                x = -G + 0.22 + i * 1.29
                levha('cz', [(x, a + 0.1), (x + 0.72, a + 0.1), (x + 1.0, a + 0.1 + kal), (x + 0.28, a + 0.1 + kal)], 0.05, (TUGLA, MAVI)[i % 2](), y=-0.43, pah=0.012)
            for s in (-1, 1):
                for i in range(3):
                    z = a + 1.0 + i * 1.22
                    x = s * (G - 0.42)
                    levha('cz', [(x - 0.31, z), (x + 0.31, z + 0.3), (x + 0.31, z + 0.98), (x - 0.31, z + 0.68)], 0.05, (MAVI, TUGLA)[i % 2](), y=-0.43, pah=0.012)
        for s in (-1, 1):
            boru('iz', [(s * (G - 1.1), -0.44, a + 1.0), (s * 0.5, -0.45, -1.3)], (0.045, 0.045), D, C.KOK, n=6, seg=8)
        cekim(f'zarf_{tur}_on', 100, 80, 50, 40, 4, EG)
    return f'zarf_{tur}_on', f


def mektup():
    """Zarftan çıkan kâğıt: yuvarlak köşe, altta ince kıvrım gölgesi; ortası dümdüz (yazı oraya gelir)."""
    KG, KG2 = malzeme('kagit', '#f3ecdb', 0.9, r2='#fdf8ea', aralik=(-3.8, 3.0)), malzeme('kagit2', '#d9cdb2', 0.9)
    levha('alt', yuvarlak(-4.62, 4.62, -3.92, 3.80, 0.5), 0.10, KG2, y=0.12, pah=0.04)
    levha('kagit', yuvarlak(-4.62, 4.62, -3.76, 3.88, 0.5), 0.20, KG, pah=0.09)
    pozla(-0.12)
    cekim('mektup', 100, 84, 50, 42, 4, EG)
    pozla(0)


# ================================================================ Postacı Zıp
def kasket(bas):
    """Posta mavisi kasket: koyu kuşak, siperlik, önünde altın zarf arması."""
    b = bos('kasket', bas, (0.02, 0, 1.66), (0, -9, 0))
    MK.dondur('tepe', [(1.02, 0.30), (1.06, 0.42), (1.34, 0.78), (1.44, 0.98), (1.36, 1.14), (1.0, 1.24), (0.4, 1.28), (0.05, 1.28)], MAVI(), b, n=64)
    MK.dondur('kusak', [(1.02, -0.05), (1.10, 0.0), (1.12, 0.20), (1.10, 0.42), (1.02, 0.46)], KMAVI(), b, n=64)
    n, v, f = 40, [], []
    for q, z0, z1 in ((0.98, 0.10, 0.20), (1.40, -0.08, 0.05), (1.72, -0.30, -0.20)):
        for i in range(n + 1):
            a = math.radians(-66 + 132 * i / n)
            k = 1.0 + (q - 1.0) * COS(a) ** 0.55 if COS(a) > 0 else 1.0
            v += [(k * COS(a) * 1.02, k * S(a), z0 * (0.35 + 0.65 * COS(a))), (k * COS(a) * 1.02, k * S(a), z1 * (0.35 + 0.65 * COS(a)) + 0.03)]
    s = 2 * (n + 1)
    for r_ in range(2):
        for i in range(n):
            for d, y in ((0, 1), (1, 0)):
                p = (r_ * s + 2 * i + d, r_ * s + 2 * i + 2 + d, (r_ + 1) * s + 2 * i + 2 + d, (r_ + 1) * s + 2 * i + d)
                f.append(p if y else p[::-1])
    for i in range(n):
        f.append((2 * s + 2 * i, 2 * s + 2 * i + 2, 2 * s + 2 * i + 3, 2 * s + 2 * i + 1))
    nesne('siper', v, f, malzeme('siper', '#16304f', 0.25, kaplama=0.7), b)
    boru('serit', [(1.13 * COS(math.radians(a)), 1.13 * S(math.radians(a)), 0.10 + 0.05 * COS(math.radians(a))) for a in range(-70, 71, 14)], [0.055] * 11, ALTIN(), b, n=40, seg=8)
    a = bos('arma', b, (1.27, 0, 0.62), (0, 12, 0))
    kutu('az', (0, 0, 0), (0.14, 0.86, 0.60), ALTIN(), a, pah=0.05)
    boru('ac', [(0.10, -0.36, 0.22), (0.12, 0, -0.06), (0.10, 0.36, 0.22)], (0.045,) * 3, malzeme('armac', '#9a5b08', 0.5), a, n=12, seg=8)


def damga_model(eb, yer=(0, 0, 0), rot=(0, 0, 0), o=1.0):
    """Ağaç saplı posta damgası; altı z = 0."""
    d = bos('damga', eb, yer, rot)
    d.scale = (o,) * 3
    AH = malzeme('sap', '#b9743f', 0.4, kaplama=0.4)
    MK.dondur('taban', [(0.05, 0), (1.02, 0.0), (1.10, 0.10), (1.10, 0.42), (0.98, 0.56), (0.05, 0.58)], KMAVI(), d, n=48)
    MK.dondur('sap', [(0.52, 0.5), (0.40, 0.75), (0.30, 1.15), (0.38, 1.5), (0.62, 1.85), (0.66, 2.2), (0.45, 2.5), (0.05, 2.6)], AH, d, n=40)
    MK.dondur('bilezik', [(0.40, 0.66), (0.48, 0.70), (0.48, 0.86), (0.36, 0.90)], ALTIN(), d, n=40)
    return d


def postaci(ad, p, donuk=-58, elde=None, kare=(76, 84, 42, 76, 6), egim=EG):
    def f():
        kok = sincap('zip', p, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith('percem'):
                o.hide_render = True
            if o.name.split('.')[0] == 'kulak':
                o.location.y *= 1.45
                o.location.z -= 0.30
                o.rotation_euler.x *= 2.4
        kasket(A_['bas'])
        LA.canta(A_['govde'])
        if elde:
            elde(A_, p)
        gen, yuk, ax, ay, kat = kare
        cekim(ad, gen, yuk, ax, ay, kat, egim)
    return ad, f


def el_mektup(A_, p):
    """Uzak elde küçük mavi-kırmızı kenarlı mektup."""
    x, y, z = p['el_r']
    e = bos('em', A_['govde'], (x + 0.10, y + 0.02, z + 0.42), (0, -10, 58))
    levha('m', yuvarlak(-0.98, 0.98, -0.66, 0.66, 0.12), 0.12, AKZ2(), e, pah=0.04)
    for s in (-1, 1):
        boru('mc', [(s * 0.86, -0.09, 0.52), (0, -0.09, -0.10)], (0.05, 0.05), TUGLA() if s < 0 else MAVI(), e, n=4, seg=8)
    disk(0, -0.10, 0.20, 0.08, TUGLA(), e, y=-0.10, pah=0.03)


def el_damga(egik):
    def f(A_, p):
        x, y, z = p['el_l']
        damga_model(A_['govde'], (x + 0.12, -y - 0.10, z - 0.72), (0, egik, 0), 0.50)
    return f


def ziplar():
    P = K.kareler()
    dur = dict(el_l=(0.52, 1.00, 1.22), el_r=(0.66, 0.92, 1.30))
    L = [postaci('zip_dur_0', dict(P['dur_0'], goz='acik', **dur)),
         postaci('zip_dur_1', dict(P['dur_4'], goz='kirp', kuyruk=-0.25, **dur)),
         postaci('zip_bak_0', K.poz(egil=5, bas=(-4, 2, 14), el_l=(0.72, 1.0, 1.35), el_r=(1.10, 0.75, 1.75), kuyruk=0.3, kulak=-10, agiz='acik')),
         postaci('zip_dusun_0', K.poz(egil=1, bas=(9, 7, 0), el_l=(1.22, 0.30, 2.26), el_r=(0.72, 0.80, 1.20), kuyruk=-0.4, kulak=10)),
         postaci('zip_dusun_1', K.poz(egil=1, bas=(-7, 10, 0), el_l=(1.22, 0.30, 2.28), el_r=(0.72, 0.80, 1.24), kuyruk=0.35, kulak=4)),
         postaci('zip_damga_0', K.poz(egil=-4, bas=(0, 4, 0), ezil=1.05, el_l=(0.85, 1.05, 3.05), el_r=(0.80, 0.85, 1.40), kuyruk=0.5, kulak=-10, agiz='acik'), elde=el_damga(-20)),
         postaci('zip_damga_1', K.poz(egil=13, bas=(0, -6, 0), ezil=0.95, el_l=(1.55, 0.80, 1.45), el_r=(0.95, 0.80, 1.30), kuyruk=-0.5, kulak=12, goz='mutlu', agiz='acik'), elde=el_damga(-10)),
         postaci('zip_damga_2', K.poz(egil=2, bas=(3, 3, 0), el_l=(1.05, 1.05, 2.25), el_r=(0.80, 0.85, 1.35), kuyruk=0.2, kulak=-4, goz='mutlu', agiz='gulus'), elde=el_damga(-12))]
    L += [postaci(f'zip_sevinc_{i}', P[f'sevinc_{k}']) for i, k in enumerate((0, 1, 2, 4))]
    L += [postaci(f'zip_yuru_{i}', dict(P[f'kosu_{i * 2}'], egil=6, atki_kalk=0.5, agiz='gulus'), -48) for i in range(4)]
    L += [postaci('zip_kapak', K.poz(egil=2, bas=(5, 4, 0), el_l=(0.55, 1.55, 3.05), el_r=(1.05, 1.05, 1.75), ayak_l=(0.20, 0, 4), kuyruk=0.4, kuyruk_yat=0.1, atki=0.6, atki_kalk=0.3, agiz='acik'), -62, el_mektup, (90, 86, 44, 78, 8))]
    return L


# ================================================================ tezgâh üstü eşyası
def damga():
    damga_model(C.KOK, (0, 0, 0), (0, 9, 0), 2.0)
    cekim('damga', 64, 78, 32, 62, 4, 14)


def damga_izi():
    """Kâğıtta kalan mühür izi: halka, palamut, iki yanda dalgalar (düz mürekkep)."""
    M = malzeme('murekkep', '#c8442e', 1.0, isima=0.35)
    for r, k in ((2.75, 0.13), (2.15, 0.08)):
        boru('h', [(r * COS(PI2 * i / 60), 0, r * S(PI2 * i / 60)) for i in range(61)], [k] * 61, M, C.KOK, n=120, seg=8, yassi=0.3)
    MK.damga(C.KOK, 0, -0.15, 1.75, M, M)
    cekim('damga_izi', 64, 64, 32, 32, 4, 0)


def pul():
    """Tırtıklı kenarlı posta pulu: üstünde palamut."""
    P, w, h, r = [], 1.75, 2.05, 0.21
    def kenar(x0, z0, x1, z1, n):
        for i in range(n):
            for k in range(8):
                t = (i + k / 8) / n
                q = -r * (1 - COS(PI2 * t * n)) * 0.9
                dx, dz = (x1 - x0), (z1 - z0)
                u = math.hypot(dx, dz)
                P.append((x0 + dx * t + dz / u * -q, z0 + dz * t + dx / u * q))
    kenar(-w, -h, w, -h, 6); kenar(w, -h, w, h, 7); kenar(w, h, -w, h, 6); kenar(-w, h, -w, -h, 7)
    levha('kagit', P, 0.24, malzeme('pulk', '#fffaf0', 0.7), pah=0.05)
    levha('resim', yuvarlak(-w + 0.48, w - 0.48, -h + 0.48, h - 0.48, 0.16), 0.24, TUGLA(), y=-0.05, pah=0.05)
    MK.damga(C.KOK, 0, -0.22, 1.12, malzeme('palamut', '#ffd9a8', 0.5), malzeme('palamut2', '#ffb98a', 0.5), y=-0.22)
    cekim('pul', 40, 46, 20, 23, 5, EG)


def cuval(i):
    """Çuval bezinden posta torbası: 0 açık ve boş, 1 mektup dolu, 2 ağzı bağlı."""
    def f():
        BZ = malzeme('bez', '#b98d52', 0.95, r2='#dcb67c', aralik=(0, 10), gurultu=0.05, gurultu_olcek=1.4)
        BZ2 = malzeme('bez2', '#e3c08a', 0.95)
        kat = lambda a, z: 1 + (0.035 * S(7 * a + 0.5) + 0.02 * S(13 * a)) * min(1, max(0.15, z / 8))
        if i < 2:
            MK.dondur('torba', [(0.2, 0), (4.4, 0.05), (5.6, 1.0), (6.0, 3.2), (5.7, 6.4), (5.0, 9.2), (5.15, 10.2), (5.0, 10.4), (4.55, 9.6), (4.7, 6.8), (0.2, 6.6)], BZ, n=90, kabart=kat)
            boru('agiz', [(5.14 * COS(PI2 * k / 40) * kat(PI2 * k / 40, 10), 5.14 * S(PI2 * k / 40) * kat(PI2 * k / 40, 10), 10.2 + 0.22 * S(3 * PI2 * k / 40)) for k in range(41)], [0.42] * 41, BZ2, C.KOK, n=120, seg=12)
        else:
            MK.dondur('torba', [(0.2, 0), (4.4, 0.05), (5.6, 1.0), (6.1, 3.2), (5.6, 6.2), (3.4, 8.6), (1.5, 9.5), (1.45, 9.9), (2.5, 11.4), (2.9, 12.3), (2.2, 12.2), (0.2, 11.0)], BZ, n=90, kabart=lambda a, z: 1 + (0.03 + 0.10 * max(0, 1 - abs(z - 9.7) / 3.4)) * S(9 * a + 0.4))
            MK.halka(1.72, 9.7, 0.34, TUGLA(), n=40)
            for s in (-1, 1):
                boru('fy', [(0, -1.8, 9.7), (s * 1.6, -2.1, 10.5), (s * 2.3, -2.0, 9.7), (s * 0.4, -1.9, 9.6)], (0.24, 0.26, 0.26, 0.22), TUGLA(), C.KOK, n=24, seg=10)
        # önünde posta arması
        a = bos('arma', C.KOK, (0, -5.95, 4.4), (-4, 0, 0))
        levha('a', yuvarlak(-2.15, 2.15, -1.45, 1.45, 0.35), 0.3, MAVI(), a, pah=0.1)
        levha('b', yuvarlak(-1.72, 1.72, -1.06, 1.06, 0.2), 0.3, AKZ2(), a, y=-0.10, pah=0.05)
        boru('c', [(-1.5, -0.30, 0.85), (0, -0.30, -0.25), (1.5, -0.30, 0.85)], (0.11,) * 3, MAVI(), a, n=16, seg=8)
        if i == 1:
            rnd = random.Random(5)
            for k, (x, y, z, don, m) in enumerate(((-2.7, 0.6, 10.6, -16, KRAFT2), (0.2, 1.4, 11.8, 5, AKZ2), (2.8, 0.4, 10.8, 19, KRAFT2), (-1.2, -1.4, 10.3, -7, AKZ2), (1.7, -1.6, 10.0, 11, KRAFT2))):
                e = bos('m', C.KOK, (x, y, z), (-8, don, 0))
                levha('m', yuvarlak(-2.0, 2.0, -1.7, 1.7, 0.2), 0.2, m(), e, pah=0.06)
                boru('mc', [(-1.8, -0.14, 1.5), (0, -0.14, 0.2), (1.8, -0.14, 1.5)], (0.06,) * 3, KRAFT3() if m is KRAFT2 else AKZ3(), e, n=16, seg=8)
        cekim(f'cuval_{i}', 150, 170, 75, 158, 3, 14)
    return f'cuval_{i}', f


def kutu_(i):
    """Haritadaki posta kutusu: 0 bayrağı inik, 1 bayrağı kalkık. Gövde Kelime Kurtarma'dan ödünç, rengi tuğla."""
    def f():
        malzeme('posta', '#c8442e', 0.35, kaplama=0.6)
        odunc('kelime-kurtarma').posta()
        C.KOK.rotation_euler = (0, 0, math.radians(-24))
        if i == 0:
            for o in C.KOK.children_recursive:
                if o.name.startswith('bayrak'):
                    o.hide_render = True
            kutu('bk', (1.42, -0.55, 3.45), (0.14, 1.5, 0.2), ALTIN(), pah=0.05)
            kutu('bk2', (1.42, -1.15, 3.20), (0.16, 0.5, 0.65), ALTIN(), pah=0.06)
        cekim(f'kutu_{i}', 70, 80, 33, 66, 4, 12)
    return f'kutu_{i}', f


# ================================================================ mekân
def pano():
    """Ceviz çerçeve, köşeleri pirinç; içi boş (keçeyi oyun boyar). 9 dilim: kenar 22 piksel."""
    W, H, k = 15.0, 11.0, 2.2
    for z in (H - k / 2, -H + k / 2):
        kutu('y', (0, 0, z), (2 * W - 0.2, 1.4, k), CEVIZ3(), pah=0.35)
        kutu('yi', (0, -0.62, z), (2 * W - 1.6, 0.5, 0.42), CEVIZ2(), pah=0.15)
    for x in (-W + k / 2, W - k / 2):
        kutu('d', (x, 0.05, 0), (k, 1.4, 2 * H - 0.2), CEVIZ3(), pah=0.35)
        kutu('di', (x, -0.57, 0), (0.42, 0.5, 2 * H - 2.4), CEVIZ2(), pah=0.15)
    for sx in (-1, 1):
        for sz in (-1, 1):
            kutu('ko', (sx * (W - k / 2), -0.42, sz * (H - k / 2)), (k * 0.98, 0.9, k * 0.98), ALTIN(), pah=0.28)
            kure('vida', (sx * (W - k / 2), -0.92, sz * (H - k / 2)), (0.42, 0.22, 0.42), malzeme('vida', '#b87a12', 0.3, kaplama=0.6), C.KOK, seg=24, hal=14)
    cekim('pano', 300, 220, 150, 110, 3, 0)


CEVIZ3 = lambda: malzeme('ceviz3', '#8f5e38', 0.5, kaplama=0.15)
DUVARD = lambda: malzeme('duvard', '#f7ead0', 0.95, gurultu=0.010, gurultu_olcek=0.2)


def paket(x, y, z, w, h, m, ip, don=0):
    b = bos('paket', C.KOK, (x, y, z), (0, 0, don))
    kutu('pk', (0, 0, h / 2), (w, w * 0.8, h), m, b, pah=0.2)
    kutu('ip', (0, 0, h / 2), (w * 0.12, w * 0.83, h + 0.12), ip, b, pah=0.05)
    kutu('ip', (0, 0, h / 2), (w + 0.1, w * 0.83, h * 0.13), ip, b, pah=0.05)
    kutu('et', (w * 0.24, -w * 0.41, h * 0.24), (w * 0.34, 0.1, h * 0.24), AKZ2(), b, pah=0.03)


def goz_rafi(x0, z0, n, m, gw, gh, rnd):
    """Göz göz posta rafı: her gözde mektup destesi ya da küçük paket."""
    W, H = n * gw, m * gh
    kutu('ark', (x0 + W / 2, 0.4, z0 + H / 2), (W, 0.5, H), malzeme('rafic', '#a87a4e', 0.9), pah=0.05)
    for i in range(n + 1):
        kutu('dk', (x0 + i * gw, -1.8, z0 + H / 2), (0.7, 4.4, H), CEVIZ3(), pah=0.15)
    for j in range(m + 1):
        kutu('yt', (x0 + W / 2, -1.85, z0 + j * gh), (W + (2.2 if j in (0, m) else 0.7), 4.5 if 0 < j < m else 5.4, 0.7 if 0 < j < m else 1.2), CEVIZ3(), pah=0.2)
    MS = [KRAFT2, AKZ2, KRAFT, lambda: malzeme('zmavi', '#8fb6dd', 0.8), lambda: malzeme('zpembe', '#e9b0a0', 0.8), AKZ]
    for i in range(n):
        for j in range(m):
            cx, z = x0 + (i + 0.5) * gw, z0 + j * gh + 0.4
            t = rnd.random()
            if t < 0.22:
                paket(cx, -1.7, z, gw * 0.62, gh * 0.55, KRAFT(), (TUGLA, MAVI)[rnd.randrange(2)](), rnd.uniform(-9, 9))
            elif t < 0.92:                                         # önlü arkalı iki üç zarf: yüzleri bize dönük
                for q in range(rnd.choice((2, 3))):
                    M = MS[(i + 2 * j + q * 2 + rnd.randrange(2)) % 6]()
                    e = bos('mk', C.KOK, (cx + rnd.uniform(-0.9, 0.9), -0.8 - q * 1.0, z + 0.05 + gh * (0.52 - 0.14 * q) / 2), (-6, rnd.uniform(-7, 7), 0))
                    w, h = gw * 0.32, gh * (0.52 - 0.14 * q) / 2
                    levha('m', yuvarlak(-w, w, -h, h, 0.25), 0.25, M, e, pah=0.08)
                    boru('mc', [(-w * 0.9, -0.16, h * 0.86), (0, -0.16, -h * 0.05), (w * 0.9, -0.16, h * 0.86)], (0.07,) * 3, malzeme('zcizgi', '#a98458', 0.8), e, n=14, seg=6)
                    disk(0, -h * 0.02, 0.42, 0.2, (TUGLA, MAVI)[q % 2](), e, y=-0.16, pah=0.06, n=20)
            kutu('ad', (cx, -4.15, z0 + j * gh - 0.02), (gw * 0.34, 0.12, 0.5), ALTIN(), pah=0.04)


def saat(x, z, r):
    boru('hal', [(x + r * COS(PI2 * k / 60), -1.0, z + r * S(PI2 * k / 60)) for k in range(61)], [0.55] * 61, TUGLA(), C.KOK, n=120, seg=14)
    disk(x, z, r, 0.8, malzeme('kadran', '#fffaf0', 0.6), y=-0.4)
    for k in range(12):
        a = PI2 * k / 12
        kutu('c', (x + 0.80 * r * COS(a), -0.86, z + 0.80 * r * S(a)), (0.75 if k % 3 == 0 else 0.45, 0.12, 0.28 if k % 3 == 0 else 0.2), KMAVI(), pah=0.04, rot=(0, -math.degrees(a), 0))
    for a, u, w in ((62, 0.58, 0.34), (150, 0.40, 0.42)):
        q = math.radians(a)
        boru('ib', [(x, -1.0, z), (x + r * u * COS(q), -1.0, z + r * u * S(q))], (w * 0.5, w * 0.35), KMAVI(), C.KOK, n=6, seg=10)
    kure('gob', (x, -1.05, z), (0.42, 0.25, 0.42), ALTIN(), C.KOK, seg=20, hal=12)


def pencere(x0, x1, z0, z1):
    """Kemerli pencere: dışarıda aydınlık gök, tepe, ağaç, karşı evin çatısı."""
    cx, r = (x0 + x1) / 2, (x1 - x0) / 2
    kem = [(x0, z0), (x1, z0)] + [(cx + r * COS(math.pi * k / 24), z1 - r * 0.55 + r * 0.55 * S(math.pi * k / 24)) for k in range(25)]
    levha('gok', kem, 0.1, malzeme('gok', '#e9f1e4', 1.0, r2='#8fc8ea', eksen='y', aralik=(z0 + 6, z1), isima=0.12), y=-0.10, pah=0.01)
    def ic(P):
        return [(min(max(x, x0 + 0.1), x1 - 0.1), z) for x, z in P]
    levha('tepe', ic([(x0, z0)] + [(x0 + (x1 - x0) * k / 20, z0 + 6.5 + 2.2 * S(k * 0.45 + 0.6)) for k in range(21)] + [(x1, z0)]), 0.1, malzeme('tepe', '#c4e0b4', 1.0, isima=0.06), y=-0.22, pah=0.01)
    levha('tepe2', ic([(x0, z0)] + [(x0 + (x1 - x0) * k / 20, z0 + 3.4 + 1.6 * S(k * 0.4 + 3.4)) for k in range(21)] + [(x1, z0)]), 0.1, malzeme('tepe2', '#abd3a0', 1.0, isima=0.06), y=-0.34, pah=0.01)
    ex = x0 + (x1 - x0) * 0.66
    levha('ev', [(ex - 2.6, z0 + 3), (ex + 2.6, z0 + 3), (ex + 2.6, z0 + 8), (ex - 2.6, z0 + 8)], 0.1, malzeme('evu', '#fbeedd', 0.9, isima=0.06), y=-0.28, pah=0.01)
    levha('cati', [(ex - 3.4, z0 + 7.8), (ex + 3.4, z0 + 7.8), (ex, z0 + 11.4)], 0.1, malzeme('catu', '#e2a08c', 0.9, isima=0.06), y=-0.30, pah=0.01)
    for q, z, rr in ((x0 + 3.6, z0 + 8.0, 2.6), (x0 + 5.6, z0 + 6.4, 1.9), (x0 + 2.0, z0 + 5.8, 1.7)):
        disk(q, z, rr, 0.1, malzeme('agu', '#8fc389', 1.0, isima=0.06), y=-0.40, pah=0.01)
    CR = malzeme('cer', '#fffaf0', 0.55)
    N = [(x0, z0)] + [(cx - r * COS(math.pi * k / 24), z1 - r * 0.55 + r * 0.55 * S(math.pi * k / 24)) for k in range(25)] + [(x1, z0)]
    for a, b in zip(N, N[1:]):
        boru('cr', [(a[0], -0.9, a[1]), (b[0], -0.9, b[1])], (0.85, 0.85), CR, C.KOK, n=3, seg=14)
    kutu('cr', (cx, -0.7, (z0 + z1) / 2), (0.9, 1.0, z1 - z0), CR, pah=0.2)
    kutu('cr', (cx, -0.65, z0 + (z1 - z0) * 0.52), (x1 - x0, 1.0, 0.9), CR, pah=0.2)
    kutu('den', (cx, -2.4, z0 - 0.5), (x1 - x0 + 4.5, 5.0, 1.3), CEVIZ3(), pah=0.3)
    MK.dondur('sk', [(0.2, 0), (1.5, 0.02), (1.95, 2.4), (2.1, 2.6), (2.1, 3.1), (1.7, 3.1), (0.2, 2.9)], TUGLA(), yer=(x0 + 4.0, -2.6, z0 + 0.15), n=40)
    g = bos('yg', C.KOK, (x0 + 4.0, -2.6, z0 + 2.9))
    YS = malzeme('yesil', '#4fae45', 0.6, r2='#93d957', aralik=(0, 3), sss=0.06)
    for k in range(12):
        MK.yaprak((0, 0, 0), 3.3 + 0.5 * S(k), (0, -34 - 16 * COS(k * 1.7), math.degrees(k * 2.4)), YS, 0.42, eb=g)
    for x, z in ((-1.3, 3.2), (1.2, 3.6), (0.1, 4.7)):
        kure('cc', (x, -1.0, z), 0.62, malzeme('cicekk', '#ffcf4a', 0.6), g, seg=20, hal=12)
        kure('ccg', (x, -1.55, z), 0.26, malzeme('cicekg', '#c8742e', 0.6), g, seg=16, hal=10)


def duvar_kur(x0, x1, ust):
    kutu('dv', ((x0 + x1) / 2, 1.0, ust / 2 - 4), (x1 - x0, 2.0, ust + 12), DUVARD(), pah=0.02, parca=1)
    n = round((x1 - x0) / 13.0)
    g = (x1 - x0) / n
    LM = malzeme('lam', '#ecd9b6', 0.85)
    for i in range(n):                                             # alt kısım: açık ahşap göbekli pano
        kutu('lm', (x0 + (i + 0.5) * g, -0.2, 5.5), (g - 0.2, 0.6, 21), LM, pah=0.12)
        kutu('lmi', (x0 + (i + 0.5) * g, -0.42, 6.2), (g - 2.8, 0.5, 14.0), malzeme('lam2', '#f1e1c2', 0.85), pah=0.22)
    kutu('cita', ((x0 + x1) / 2, -0.9, 16.6), (x1 - x0, 1.8, 1.3), CEVIZ3(), pah=0.3)
    kutu('korn', ((x0 + x1) / 2, -0.8, ust - 1.6), (x1 - x0, 1.8, 1.8), malzeme('korn', '#fff6e2', 0.7), pah=0.4)
    kutu('korn2', ((x0 + x1) / 2, -0.5, ust - 4.0), (x1 - x0, 1.0, 0.7), TUGLA(), pah=0.2)


def duvar():
    """Postanenin arka duvarı: solda pencere ve saat, sağda göz göz posta rafı; orta boş kalır (önüne mektup panosu gelir)."""
    rnd = random.Random(12)
    duvar_kur(-82, 82, 66)
    pencere(-74, -52, 25.5, 56)
    saat(-41.5, 50.5, 4.7)
    kutu('raf', (-41.5, -2.2, 30), (15, 4.4, 1.0), CEVIZ3(), pah=0.25)
    paket(-45.2, -2.2, 30.5, 5.2, 4.2, KRAFT(), TUGLA(), 8)
    paket(-38.6, -2.2, 30.5, 6.0, 6.0, KRAFT2(), MAVI(), -7)
    paket(-45.0, -2.2, 34.7, 3.8, 2.8, AKZ(), TUGLA(), -4)
    goz_rafi(35.0, 25.0, 5, 4, 8.0, 7.6, rnd)
    paket(41, -2.2, 56.0, 6.5, 4.6, KRAFT(), MAVI(), 6)
    paket(49, -2.2, 56.0, 5.0, 3.4, KRAFT2(), TUGLA(), -8)
    paket(66, -2.2, 56.0, 7.0, 5.2, KRAFT2(), TUGLA(), 4)
    pozla(-0.34)
    cekim('duvar', 1536, 700, 768, 640, 1.3, 5)
    pozla(0)


def tezgah():
    """Bizim taraftan görünen ceviz tezgâh; 768 pikselde bir kendini tekrarlar (dikişsiz). z = 0 üst yüzün arka kenarı."""
    UST = malzeme('tust', '#c99462', 0.45, kaplama=0.3)
    T = 76.8
    for i in range(2):
        kutu('ust', (0, -2.0 - 4.0 * i, -0.45), (T * 3, 3.95, 0.9), UST, pah=0.14 if i < 1 else 0.3)
    kutu('on', (0, -7.6, -10.6), (T * 3, 0.8, 19.6), CEVIZ3(), pah=0.1)
    kutu('per', (0, -8.2, -1.75), (T * 3, 0.9, 1.2), malzeme('ceviz4', '#6f4527', 0.5, kaplama=0.2), pah=0.3)
    n = 6
    for i in range(-n, 2 * n):
        x = (i + 0.5) * T / n - T / 2
        kutu('gob', (x, -8.0, -8.6), (T / n - 1.4, 0.7, 10.4), malzeme('ceviz5', '#a06d43', 0.5, kaplama=0.15), pah=0.35)
        kutu('gob2', (x, -8.3, -8.6), (T / n - 4.2, 0.6, 7.2), CEVIZ3(), pah=0.3)
        if i % 2 == 0:
            levha('pl', yuvarlak(-1.5, 1.5, -0.95, 0.95, 0.25), 0.3, ALTIN(), y=-8.75, pah=0.1, yer=(x, -8.6))
            boru('plc', [(x - 1.2, -8.95, -8.0), (x, -8.95, -8.9), (x + 1.2, -8.95, -8.0)], (0.09,) * 3, malzeme('armac', '#9a5b08', 0.5), C.KOK, n=12, seg=8)
    pozla(-0.3)
    cekim('tezgah', 768, 150, 384, 6, 1.6, 22)
    pozla(0)


# ================================================================ kasaba (menü haritası)
EK = 46


def ev(x, y, o, duv, dam, don=0):
    b = bos('ev', C.KOK, (x, y, 0), (0, 0, don))
    b.scale = (o,) * 3
    D, T = malzeme('ed' + duv, duv, 0.85), malzeme('et' + dam, dam, 0.75)
    AC, PN = malzeme('eac', '#fff8ea', 0.7), malzeme('epn', '#9cc7e0', 0.35, kaplama=0.4)
    kutu('g', (0, 0, 1.9), (5.6, 4.4, 3.8), D, b, pah=0.12)
    levha('al', [(-2.8, 3.7), (2.8, 3.7), (0, 6.0)], 4.3, D, b, pah=0.05)
    for s in (-1, 1):
        kutu('dam', (1.72 * s, 0, 4.92), (4.35, 5.4, 0.42), T, b, pah=0.14, rot=(0, 40 * s, 0))
    kutu('bc', (1.5, 1.0, 6.0), (0.9, 0.9, 2.2), malzeme('ebc', '#d9b79a', 0.85), b, pah=0.1)
    kutu('kp', (0, -2.24, 1.2), (1.3, 0.2, 2.3), malzeme('ek' + dam, dam, 0.6), b, pah=0.12)
    for s in (-1.75, 1.75):
        kutu('p', (s, -2.24, 2.2), (1.3, 0.18, 1.4), AC, b, pah=0.06)
        kutu('pi', (s, -2.32, 2.2), (0.95, 0.12, 1.05), PN, b, pah=0.03)


def agac(x, y, o, t):
    ana = C.KOK
    C.KOK = bos('agac', ana, (x, y, 0), (0, 0, 50 * t))
    C.KOK.scale = (o,) * 3
    yaprakli(*(('#7dbb70', '#b9dc8e'), ('#8cc48a', '#c6e3a4'), ('#6fb286', '#a9d8a2'))[t % 3], '#a9805c', '#c49c74', t)
    C.KOK = ana


def kasaba(ad, G_, Y_, evler, agaclar, gol):
    def f():
        rnd = random.Random(8)
        D = Y_ / 10 / S(math.radians(EK))
        W = G_ / 10
        kutu('yer', (0, 0, -0.5), (W + 60, D + 60, 1), malzeme('cimen', '#cfe5b0', 0.95, gurultu=0.018, gurultu_olcek=0.12), pah=0.02, parca=1)
        for i in range(26):                                        # açık çimen lekeleri
            x, y = rnd.uniform(-W / 2, W / 2), rnd.uniform(-D / 2, D / 2)
            a, b = rnd.uniform(6, 13), rnd.uniform(5, 10)
            nesne('leke', [(x + a * COS(PI2 * k / 40) * (1 + 0.08 * S(3 * PI2 * k / 40 + i)), y + b * S(PI2 * k / 40), 0.012 + i * 0.002) for k in range(40)], [tuple(range(40))], malzeme('leke' + str(i % 2), ('#d6e9ba', '#c9e2ac')[i % 2], 0.95), C.KOK, duz=True)
        gx, gy, gr = gol
        kaynastir('kiyi', [(gx + dx * gr, gy + dy * gr, 0, q * gr, q * gr * 0.9, 0.25) for dx, dy, q in ((0, 0, 1.0), (0.8, 0.25, 0.75), (-0.75, 0.2, 0.7), (0.15, -0.45, 0.7))], malzeme('kum', '#f3e3bd', 0.95), aralik=0.25, yumusat=8)
        kaynastir('gol', [(gx + dx * gr, gy + dy * gr, 0.12, q * gr * 0.86, q * gr * 0.77, 0.25) for dx, dy, q in ((0, 0, 1.0), (0.8, 0.25, 0.72), (-0.75, 0.2, 0.66), (0.15, -0.45, 0.66))], malzeme('su', '#a9d9ec', 0.25, kaplama=0.5), aralik=0.25, yumusat=8)
        R_ = (('#fbeedd', '#d98a6c'), ('#f7e6c4', '#7fa6cf'), ('#fdf4e6', '#c98f8f'), ('#e9eef2', '#8fb58a'), ('#fbe3d2', '#b79ac9'))
        for i, (x, y, o, k, don) in enumerate(evler):
            ev(x, y, o, *R_[k], don)
        for i, (x, y, o) in enumerate(agaclar):
            agac(x, y, o, i)
        for i in range(60):
            x, y = rnd.uniform(-W / 2, W / 2), rnd.uniform(-D / 2, D / 2)
            if (x - gx) ** 2 + (y - gy) ** 2 > (gr * 2) ** 2:
                cicek(x, y, 0, ('#fff6d8', '#ffd98a', '#f7b7a3', '#ffffff')[i % 4], 1.5, 0.5)
        pozla(-0.62)
        cekim(ad, G_, Y_, G_ / 2, Y_ / 2, 1.2, EK)
        pozla(0)
    return ad, f


KASABA = kasaba('kasaba', 1536, 700,
                [(-66, 27, 2.1, 0, 0), (-46, 31, 1.9, 1, 0), (-21, 32, 2.0, 2, 0), (5, 31, 2.1, 3, 0), (33, 32, 1.9, 0, 0), (57, 29, 2.1, 4, 0), (70, -2, 2.0, 1, 0), (-70, -12, 2.0, 4, 0), (66, -40, 2.1, 2, 0), (-36, -45, 1.9, 3, 0), (4, -46, 1.9, 0, 0)],
                [(-56, 22, 1.1), (-33, 30, 1.3), (-8, 28, 1.0), (19, 32, 1.35), (45, 26, 1.1), (73, 20, 1.2), (-74, 6, 1.2), (-73, -34, 1.3), (-52, -46, 1.1), (-20, -47, 1.0), (24, -46, 1.2), (43, -46, 1.1), (74, -20, 1.1), (54, -46, 1.1)], (-61, -36, 5.0))
KASABA_DIK = kasaba('kasaba_dik', 780, 1080,
                    [(-29, 56, 1.8, 0, 0), (-9, 59, 1.7, 1, 0), (12, 57, 1.8, 2, 0), (31, 52, 1.7, 3, 0), (-34, 4, 1.6, 4, 0), (34, -8, 1.6, 0, 0), (-33, -52, 1.7, 1, 0), (31, -62, 1.8, 2, 0), (4, -72, 1.7, 3, 0)],
                    [(-19, 52, 0.9), (2, 52, 0.9), (22, 58, 1.1), (-36, 38, 1.1), (36, 28, 1.2), (-35, -18, 1.1), (35, -32, 1.1), (-18, -66, 1.2), (16, -66, 1.1), (-36, -70, 1.2)], (33, -46, 3.6))


isler = [f(t) for t in ('kraft', 'ucak') for f in (zarf_kapali, zarf_arka, zarf_on)] + [('mektup', mektup)] + ziplar()
isler += [('damga', damga), ('damga_izi', damga_izi), ('pul', pul)] + [cuval(i) for i in range(3)] + [kutu_(0), kutu_(1), ('pano', pano), ('duvar', duvar), ('tezgah', tezgah), KASABA, KASABA_DIK]
if __name__ == '__main__':
    calistir(isler, dunya=('#e6eeff', 0.55))
