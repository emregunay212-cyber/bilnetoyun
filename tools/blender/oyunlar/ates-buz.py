"""Ateş & Buz çizimleri: iki yavru ejder (ateş, buz), dört dünyanın taşı/arka planı, havuzlar, kapılar, düğmeler, makineler.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/ates-buz.py -- --cikis <klasör> [--parca a,b*] [--ornek 40] [--is 4]
Izgara hücresi 36 oyun pikselidir (3,6 birim). Döşenen parçalar (doku, ust, kaygan, sivi) tam karşıdan ya da çok az yukarıdan
çekilir ve kendini tekrarlar. Aynı renkteki düğme, kol ve makine birbirine bağlıdır: renkler RENK tablosunda.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

S, COS, PI2 = math.sin, math.cos, 2 * math.pi
H = 3.6                                  # bir ızgara hücresi (birim)
DUNYA = ('tapinak', 'ates', 'buz', 'bulut')
# Bağ renkleri: kırmızı ve mavi yalnız karakterlere ait, burada kullanılmaz
RENK = dict(sari=('#ffc524', '#d98a00'), mor=('#a86bf0', '#6c35b8'), yesil=('#4fcf6a', '#1f8f45'), pembe=('#ff7fb8', '#cf3f86'), turkuaz=('#2fd3c8', '#0c8f92'), beyaz=('#f4f1ea', '#a9a5b5'))
ALTIN = lambda: malzeme('altin', '#f7b52c', 0.25, kaplama=0.7, r2='#ffe07a', aralik=(-1, 1), isima=0.06)
BEYAZ = lambda: malzeme('beyaz', '#ffffff', 0.3, isima=0.55)
SIYAH = lambda: malzeme('goz', '#241426', 0.12, kaplama=0.8)

# ---------------------------------------------------------------- iki ejder
EJ = {
    'ates': dict(ana='#e8361f', ana2='#ff7a35', alt='#c92a1c', karin='#ffe3a6', kanat='#ffb02e', kanat2='#ff6a2a', tepe='#ff9a1f', tepe2='#ffe45c', boynuz='#fff0c8', yanak='#ff8a5c', agiz='#7c1f2e'),
    'buz': dict(ana='#1f7fe0', ana2='#5cc0ff', alt='#1b69c4', karin='#eef9ff', kanat='#a8ecff', kanat2='#4aa8f0', tepe='#8fe6ff', tepe2='#ffffff', boynuz='#dff8ff', yanak='#8fb8ff', agiz='#1f3f7c'),
}
GEN, YUK, AX, AY = 78, 74, 41, 69


def poz(**k):
    """x ileri, z yukarı. l: kameraya yakın taraf (-y), r: uzak taraf."""
    p = dict(kalca=0.0, egil=0.0, ezil=1.0, bas=(0, 0, 0), bas_yer=(0, 0), ayak_l=(0.14, 0.0, 0), ayak_r=(-0.14, 0.0, 0),
             el_l=(0.62, 0.92, 1.30), el_r=(0.80, 0.80, 1.38), kuyruk=0.0, kuyruk_yat=0.0, kanat=0.0, alev=0.0, yat=0.0, goz='acik', agiz='gulus')
    p.update(k)
    return p


def kareler():
    K = {}
    for i in range(8):                                   # durma: nefes, kanat kıpırtısı, bir kare göz kırpma
        a = PI2 * i / 8
        K[f'dur_{i}'] = poz(ezil=1 + 0.02 * S(a), bas_yer=(0, 0.05 * S(a - 0.5)), bas=(0, 2 * S(a), 0), kuyruk=0.5 * S(a), kanat=8 * S(a), alev=a, goz='kirp' if i == 5 else 'acik',
                            el_l=(0.62, 0.92, 1.30 + 0.04 * S(a)), el_r=(0.80, 0.80, 1.38 + 0.04 * S(a)))
    for i in range(8):                                   # koşu
        a = PI2 * i / 8

        def ayak(f):
            x, z = 0.98 * COS(f), 0.74 * max(0.0, -S(f)) ** 0.8 if S(f) < 0 else 0.0
            return (x, z, 26 * COS(f) if z == 0 else -48 * max(0, -S(f)) + 8 * COS(f))
        K[f'kosu_{i}'] = poz(kalca=0.20 * abs(S(a + 0.35)), egil=13, ezil=1.03 - 0.06 * abs(COS(a + 0.35)) ** 2, bas=(0, -7 + 3 * COS(2 * a), 0), ayak_l=ayak(a), ayak_r=ayak(a + math.pi),
                             el_l=(0.34 - 0.95 * COS(a), 1.05, 1.45 + 0.30 * abs(COS(a))), el_r=(0.44 + 0.90 * COS(a), 0.92, 1.45 + 0.30 * abs(COS(a))), kuyruk=0.5 * S(2 * a - 1.2), kuyruk_yat=0.5,
                             kanat=-18 + 12 * S(2 * a), alev=2 * a, yat=1.0, agiz='acik' if i in (2, 3, 4, 5) else 'gulus')
    for i in range(6):                                   # itme: kollar önde, gövde yaslı
        a = PI2 * i / 6
        K[f'it_{i}'] = poz(kalca=0.05 * abs(S(a)), egil=22, bas=(0, -14, 0), ayak_l=(0.55 * COS(a) - 0.45, 0.30 * max(0, -S(a)), 12 * COS(a)), ayak_r=(-0.55 * COS(a) - 0.45, 0.30 * max(0, S(a)), -12 * COS(a)),
                           el_l=(1.18, 0.86, 1.95), el_r=(1.22, 0.74, 2.02), kuyruk=0.3 * S(a), kuyruk_yat=0.2, kanat=-26, alev=a, yat=0.4)
    K['yukari'] = poz(kalca=0.35, egil=6, ezil=1.10, bas=(0, 10, 0), ayak_l=(-0.35, 0.05, -52), ayak_r=(0.35, 0.55, -18), el_l=(-0.50, 1.42, 1.80), el_r=(1.15, 1.20, 2.75), kuyruk=-0.7, kuyruk_yat=0.1, kanat=46, alev=0.5, yat=0.8, agiz='acik')
    K['tepe'] = poz(kalca=0.35, egil=2, bas=(0, 2, 0), ayak_l=(0.30, 0.50, 6), ayak_r=(-0.35, 0.62, -20), el_l=(-0.05, 1.60, 2.15), el_r=(1.05, 1.40, 2.35), kuyruk=0.2, kuyruk_yat=0.35, kanat=8, alev=2.0, yat=0.3, agiz='acik')
    K['asagi'] = poz(kalca=0.30, egil=-4, ezil=1.05, bas=(0, -10, 0), ayak_l=(0.55, 0.28, 20), ayak_r=(-0.05, 0.10, 12), el_l=(-0.40, 1.55, 2.75), el_r=(0.85, 1.50, 2.95), kuyruk=1.0, kuyruk_yat=-0.35, kanat=-34, alev=3.4, yat=-0.7, agiz='acik')
    for i in range(6):                                   # sevinç
        a = PI2 * i / 6
        h = max(0.0, S(a))
        K[f'sevinc_{i}'] = poz(kalca=0.60 * h - 0.10 * (h == 0), ezil=1.0 + 0.09 * S(a), bas=(6 * S(a), 6 * h, 0), ayak_l=(0.25, 0.42 * h, -14 * h), ayak_r=(-0.25, 0.42 * h, -14 * h),
                               el_l=(-0.25, 1.42, 2.10 + 0.80 * h), el_r=(0.90, 1.36, 2.15 + 0.85 * h), kuyruk=0.8 * S(a + 1), kanat=30 * COS(a), alev=a, goz='mutlu', agiz='acik')
    return K


def zar(yan, M, KEM, eb, uz=1.75):
    """Küçük kanat: üç dilimli zar + üst kemik."""
    n, V, F = 24, [], []
    for i in range(n + 1):
        q = i / n
        V += [(-uz * q, 0.05 * S(math.pi * q), 0.18 + 0.95 * S(math.pi * min(1, 0.12 + q * 0.80))), (-uz * q, 0, -0.34 * (1 - q) - 0.34 * abs(S(3 * math.pi * q)) ** 0.6 + 0.48 * q)]
    for i in range(n):
        F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    nesne('zar', V, F, M, eb).modifiers.new('k', 'SOLIDIFY').thickness = 0.10
    boru('kemik', [(0, 0, 0.18), (-0.32 * uz, 0.03, 1.08), (-0.70 * uz, 0.03, 1.10), (-uz, 0, 0.66)], (0.14, 0.13, 0.10, 0.05), KEM, eb, n=20, seg=12)


def ejder(kim, p, donuk=-40, boy=1.10, eb=None):
    r = EJ[kim]
    e_ = '_' + kim
    ANA = malzeme('ana' + e_, r['ana'], 0.5, sss=0.10, kaplama=0.25, r2=r['ana2'], aralik=(-1.2, 1.3))
    ALT = malzeme('alt' + e_, r['ana'], 0.5, sss=0.10, kaplama=0.2)
    KARIN = malzeme('karin' + e_, r['karin'], 0.6, sss=0.12)
    KANAT = malzeme('kanat' + e_, r['kanat'], 0.45, sss=0.2, r2=r['kanat2'], eksen='x', aralik=(-1.6, 0.1), isima=0.08)
    TEPE = malzeme('tepe' + e_, r['tepe'], 0.35, sss=0.2, r2=r['tepe2'], aralik=(0.0, 1.3), isima=0.30, kaplama=0.4)
    BOY_ = malzeme('boynuz' + e_, r['boynuz'], 0.3, kaplama=0.6, sss=0.1)
    YANAK = malzeme('yanak' + e_, r['yanak'], 0.6, sss=0.2)
    AGIZ, DIL = malzeme('agiz' + e_, r['agiz'], 0.5), malzeme('dil', '#ff8f9c', 0.45)

    kok = bos('kok', eb or C.KOK, rot=(0, 0, donuk))
    kok.scale = (boy,) * 3
    gov = bos('govde', kok, (0, 0, p['kalca']), (0, p['egil'], 0))
    ez = p['ezil']
    yay = 1 / math.sqrt(ez)
    gov.scale = (yay, yay, ez)
    armut = lambda x, y, z: (x * (1 - 0.18 * z), y * (1 - 0.18 * z), z)
    kure('gövde', (0, 0, 1.38), (0.98, 0.92, 1.12), ANA, gov, sekil=armut, seg=96, hal=64)
    kure('karin', (0.24, 0, 1.28), (0.84, 0.70, 0.92), KARIN, gov, sekil=lambda x, y, z: (lambda q: (x * q, y * q, z))((1 - 0.18 * z) * (1 + 0.014 * COS(20 * z))), seg=96, hal=90)

    # kuyruk: kalın kök, yukarı kıvrılan uç; ucunda ateşte yaprak biçimli alaz, buzda kristal demeti
    s, y_ = p['kuyruk'], p['kuyruk_yat']
    KN = [(-0.45, 0, 0.92), (-1.25, 0, 0.62 + 0.10 * y_), (-1.95, 0.05 * s, 0.78 + 0.30 * y_), (-2.42 - 0.10 * y_, 0.12 * s, 1.42 + 0.10 * s + 0.10 * y_), (-2.52 - 0.25 * y_, 0.16 * s, 2.05 + 0.18 * s - 0.15 * y_)]
    boru('kuyruk', KN, (0.66, 0.50, 0.36, 0.25, 0.14), ANA, gov, n=48, seg=28)
    uc = bos('uc', gov, KN[-1], (0, -8 - 14 * s - 16 * y_, 0))
    if kim == 'ates':
        kure('alaz', (0, 0, 0.42), (0.34, 0.20, 0.62), TEPE, uc, sekil=lambda x, y, z: (x * (1 - 0.62 * max(-0.6, z)), y * (1 - 0.5 * z), z), seg=30, hal=22)
        for q in (-1, 1):
            kure('alaz', (0.22 * q, 0, 0.18), (0.19, 0.15, 0.36), TEPE, uc, rot=(0, 34 * q, 0), sekil=lambda x, y, z: (x * (1 - 0.6 * z), y * (1 - 0.5 * z), z), seg=22, hal=16)
    else:
        for q, o in ((0, 1.0), (-1, 0.66), (1, 0.66)):
            kristal((0.12 * q, 0, -0.06), 0.24 * o, 1.05 * o, TEPE, uc, rot=(0, 34 * q, 0), kenar=5)
    # sırt: baştan kuyruğa küçülen dikenler
    for i, (x, z, a, o) in enumerate(((-0.80, 2.05, -58, 0.9), (-1.00, 1.50, -76, 1.0), (-1.02, 0.98, -96, 0.8))):
        if kim == 'ates':
            kure('diken', (x, 0, z), (0.24 * o, 0.13, 0.36 * o), TEPE, gov, rot=(0, a, 0), sekil=lambda x_, y, z_: (x_ * (1 - 0.6 * z_), y * (1 - 0.5 * z_), z_), seg=22, hal=16)
        else:
            kristal((x + 0.10, 0, z), 0.18 * o, 0.55 * o, TEPE, gov, rot=(0, a, 0), kenar=5)

    # kanatlar
    for y in (-1, 1):
        w = bos('kanat', gov, (-0.62, 0.46 * y, 2.00), (y * 20, p['kanat'] + 4, -y * 34))
        zar(y, KANAT, ANA, w)

    # bacaklar, ayaklar
    for yan, ad, y in ((p['ayak_l'], 'l', -0.48), (p['ayak_r'], 'r', 0.48)):
        ax, az, egim = yan
        e = math.radians(egim)
        kal = Vector((-0.02 + 0.6 * S(math.radians(p['egil'])), y * 0.92, 0.95 + p['kalca']))
        bilek = Vector((ax - 0.10, y, 0.34 + az))
        diz = (kal + bilek) / 2 + Vector((0.28, y * 0.12, 0.05))
        boru('bacak_' + ad, [kal, diz, bilek], (0.48, 0.40, 0.31), ALT, kok, n=14, seg=24)
        kure('ayak_' + ad, (ax + 0.14 * COS(e), y, 0.26 + az + 0.14 * S(e)), (0.56, 0.38, 0.27), ALT, kok, rot=(0, -egim, 0), sekil=lambda x, yy, z: (x, yy * (1 + 0.20 * x), z * (1 + 0.10 * x)))
        for k in (-1, 0, 1):
            u = Vector((0.64, 0.20 * k, -0.06))
            kure('tirnak', (ax + u.x * COS(e) + 0.02, y + u.y, 0.22 + az + u.x * S(e)), (0.13, 0.09, 0.09), BOY_, kok, seg=12, hal=8)

    # kollar
    for yan, ad, y in ((p['el_l'], 'l', -1), (p['el_r'], 'r', 1)):
        el = Vector((yan[0], yan[1] * y, yan[2]))
        omuz = Vector((0.05, 0.72 * y, 1.92))
        boru('kol_' + ad, [omuz, (omuz + el) / 2 + Vector((-0.14, 0.14 * y, -0.12)), el], (0.29, 0.25, 0.22), ANA, gov, n=14, seg=16)
        kure('el_' + ad, el, (0.27, 0.25, 0.27), ANA, gov)

    # boyun: ateşte altın güneş madalyonlu halka, buzda kar yakası
    if kim == 'ates':
        boru('halka', [(COS(PI2 * i / 24) * 0.74 + 0.05, S(PI2 * i / 24) * 0.74, 2.24 + 0.05 * COS(PI2 * i / 24)) for i in range(25)], [0.15] * 25, ALTIN(), gov, n=60, seg=14)
        kure('madalyon', (0.84, 0, 2.02), (0.11, 0.27, 0.27), ALTIN(), gov, seg=26, hal=16)
    else:
        kaynastir('yaka', [(COS(PI2 * i / 11) * 0.74 + 0.05, S(PI2 * i / 11) * 0.74, 2.24 + 0.05 * S(i * 2.4), 0.34) for i in range(11)], malzeme('kar', '#ffffff', 0.7, sss=0.3), gov, aralik=0.05, yumusat=3)

    # baş
    bas = bos('bas', gov, (0.10 + p['bas_yer'][0], 0, 2.18 + p['bas_yer'][1]), (p['bas'][0], -p['bas'][1], p['bas'][2]))
    kure('kafa', (0.0, 0, 1.04), (1.26, 1.24, 1.12), ANA, bas, sekil=lambda x, y, z: (x, y * (1 + 0.08 * max(0, -z)), z), seg=96, hal=64)
    kure('burunluk', (0.92, 0, 0.66), (0.66, 0.70, 0.46), KARIN, bas, seg=60, hal=40)
    for y in (-1, 1):
        kure('delik', (1.50, 0.20 * y, 0.84), (0.06, 0.07, 0.05), malzeme('delik' + e_, r['alt'], 0.6), bas, seg=12, hal=8)
        kure('allik', (0.90, 0.92 * y, 0.76), (0.17, 0.14, 0.12), YANAK, bas, rot=(0, 0, 44 * y))
    if p['agiz'] == 'acik':
        kure('agizic', (1.36, 0, 0.44), (0.24, 0.32, 0.17), AGIZ, bas, rot=(0, 24, 0))
        kure('dil', (1.42, 0, 0.35), (0.17, 0.21, 0.08), DIL, bas, rot=(0, 24, 0))
    else:
        for y in (-1, 1):
            boru('gulus', [(1.555, 0, 0.60), (1.50, 0.18 * y, 0.535), (1.35, 0.38 * y, 0.60)], (0.038, 0.042, 0.030), SIYAH(), bas, n=10, seg=8)
    for y in (-1, 1):                                    # iki küçük üst diş
        kure('dis', (1.47, 0.24 * y, 0.50), (0.06, 0.07, 0.10), BEYAZ(), bas, seg=12, hal=8)

    def yuzey(y, z, dis=0.0):
        zz = z - 1.04
        return (1.26 + dis) * math.sqrt(max(0.0, 1 - (y / 1.24) ** 2 - (zz / 1.12) ** 2))
    for y in (-1, 1):
        if p['goz'] == 'acik':
            kure('gozak', (yuzey(0.52 * y, 1.28) - 0.10, 0.52 * y, 1.28), (0.18, 0.32, 0.40), BEYAZ(), bas, rot=(0, -10, 26 * y), seg=32, hal=22)
            kure('goz', (yuzey(0.50 * y, 1.25, 0.05) - 0.04, 0.50 * y, 1.25), (0.12, 0.23, 0.31), SIYAH(), bas, rot=(0, -10, 26 * y), seg=28, hal=20)
            kure('parlak', (yuzey(0.50 * y - 0.06, 1.38, 0.13), 0.50 * y - 0.06, 1.38), (0.05, 0.09, 0.10), BEYAZ(), bas, rot=(0, -8, 26 * y), seg=14, hal=10)
        else:
            yon, N = (1 if p['goz'] == 'mutlu' else -0.5), []
            for k in range(7):
                u = k / 3 - 1
                yy, zz = 0.52 * y + 0.27 * u, 1.20 + 0.20 * yon * (1 - u * u)
                N.append((yuzey(yy, zz, 0.02), yy, zz))
            boru('gozyay', N, (0.05, 0.065, 0.07, 0.075, 0.07, 0.065, 0.05), SIYAH(), bas, n=20, seg=12)

    # boynuzlar ve tepe
    a, yt = p['alev'], p['yat']
    for y in (-1, 1):
        if kim == 'ates':
            boru('boynuz', [(-0.10, 0.62 * y, 1.92), (-0.34, 0.80 * y, 2.34), (-0.80, 0.84 * y, 2.58)], (0.24, 0.17, 0.04), BOY_, bas, n=16, seg=16)
        else:
            kristal((-0.12, 0.62 * y, 1.84), 0.25, 0.98, TEPE, bas, rot=(-16 * y, -32, 0), kenar=6)
        boru('kulak', [(-0.12, 1.08 * y, 1.18), (-0.40, 1.46 * y, 1.34), (-0.74, 1.66 * y, 1.44)], (0.26, 0.24, 0.04), ANA, bas, n=12, seg=14, yassi=0.55)
    if kim == 'ates':                                    # üç alaz tutamı
        for dx, dz, o in ((0.26, 0.0, 0.92), (-0.12, 0.06, 1.18), (-0.52, -0.08, 0.88)):
            w = S(a + dx * 3)
            b = bos('tutam', bas, (dx, 0, 2.02 + dz))
            boru('tutam', [(0, 0, -0.10), (0.05 - 0.12 * yt, 0, 0.34 * o), (-0.04 - 0.40 * yt + 0.06 * w, 0.03 * w, 0.72 * o), (0.04 - 0.72 * yt + 0.16 * w, 0.05 * w, (1.12 - 0.20 * abs(yt)) * o)], (0.26 * o, 0.25 * o, 0.15 * o, 0.01), TEPE, b, n=20, seg=16)
    else:                                                # kristal taç
        for dx, dz, o, eg in ((0.34, -0.06, 0.62, 12), (0.02, 0.0, 0.95, -4), (-0.36, -0.06, 0.70, -24)):
            kristal((dx, 0, 1.98 + dz), 0.21 * o + 0.03, 0.95 * o, TEPE, bas, rot=(0, eg, 0), kenar=5)
    return kok


def karakter(kim, ad, p):
    def g():
        ejder(kim, p)
        cekim(f'{kim}_{ad}', GEN, YUK, AX, AY, egim=8)
    return g


def portre(kim):
    ejder(kim, poz(el_l=(0.30, 1.35, 2.55), kanat=22, agiz='acik', bas=(0, 3, 6)), donuk=-52 if kim == 'ates' else -128, boy=1.0)
    cekim('p_' + kim, 74, 74, 37, 66, kat=8, egim=6)


# ---------------------------------------------------------------- dört dünyanın taşı
TAS = {     # üç taş tonu, derz, üst örtü (iki ton), yan süs
    'tapinak': dict(tas=('#a58c6f', '#998166', '#b09878'), derz='#7d6852', ust=('#79b84f', '#4a8238')),
    'ates': dict(tas=('#6b5164', '#634b5e', '#74596b'), derz='#4a3548', ust=('#b5806c', '#7a4d55')),
    'buz': dict(tas=('#86add6', '#7ca3cf', '#91b7dc'), derz='#6489b8', ust=('#eef6ff', '#a9cdf0')),
    'bulut': dict(tas=('#cdb6c6', '#c4acbf', '#d5bfcd'), derz='#a78fa8', ust=('#fbf4fb', '#cbb6da')),
}


def doku(d):
    """8 × 4 hücrelik kendini tekrarlayan duvar: her sıra bir hücre yüksekliğinde taşlardan."""
    rnd = random.Random(7 + DUNYA.index(d))
    t = TAS[d]
    M = [malzeme(f'tas_{d}_{i}', h, 0.75 if d != 'buz' else 0.3, gurultu=0.10, gurultu_olcek=1.2, kaplama=0.5 if d == 'buz' else 0.0, sss=0.1 if d == 'buz' else 0.0) for i, h in enumerate(t['tas'])]
    kutu('derz', (0, 0.05, 0), (60, 1.0, 40), malzeme('derz_' + d, t['derz'], 0.9, isima=0.25), pah=0.01)
    G = 8 * H
    for r in range(4):
        x, taslar = rnd.uniform(0, 2.0), []
        bas = x
        while x < bas + G - 0.1:
            w = min(rnd.choice((3.6, 4.6, 5.4, 6.6)), bas + G - x)
            if bas + G - x - w < 2.6:
                w = bas + G - x
            taslar.append((x, w, rnd.choice(M), rnd.uniform(-0.06, 0.06), rnd.random()))
            x += w
        for x, w, m, y, q in taslar:
            for kx in (-1, 0, 1):
                for kz in (-1, 0, 1):
                    X, Z = x + w / 2 - G / 2 + kx * G, (1.5 - r) * H + kz * 4 * H
                    if abs(X) > G / 2 + 7 or abs(Z) > 2 * H + 4:
                        continue
                    kutu('tas', (X, y * 0.5, Z), (w - 0.12, 1.5, H - 0.12), m, pah=0.20, parca=3)
                    if d == 'bulut' and q < 0.30 and w > 5:      # altın kakma
                        kutu('kakma', (X, y * 0.5 - 0.74, Z), (w - 1.3, 0.08, 0.24), malzeme('altin_mat', '#d9b36a', 0.5), pah=0.05)
    cekim('doku_' + d, 288, 144, 144, 72, egim=0)


def ortu(d, ad, x0, x1, sol, sag):
    """Zeminin üstündeki örtü (yosun, kül, kar, bulut). (0, 0) = zemin çizgisi; T'de bir tekrar eder."""
    T = 8 * H
    rnd = random.Random(23 + DUNYA.index(d))
    r1, r2 = TAS[d]['ust']
    M = malzeme('ust_' + d, r1, 0.75, r2=r2, eksen='z' if d == 'bulut' else 'y', aralik=(-0.15, -0.95), sss=0.2 if d in ('buz', 'bulut') else 0.05)
    n = 26
    derin = [rnd.uniform(0.30, 1.0) for _ in range(n)]
    g = T / n
    if d == 'bulut':
        K = []
        for k in range(-n, 2 * n):
            x = k * g + g / 2 - T / 2
            if x0 + 0.40 < x < x1 - 0.40 or (not sol and x < x0 + 1.5 and x > x0 - 2) or (not sag and x > x1 - 1.5 and x < x1 + 2):
                K.append((x, -0.5, -0.22 - 0.10 * derin[k % n], 0.50 + 0.16 * derin[k % n]))
        kaynastir('puf', K, M, aralik=0.07, yumusat=4, kes=0.0)
    else:
        a, b = x0 - (0 if sol else 3 * g), x1 + (0 if sag else 3 * g)
        P = [(b, 0.0)]
        k1, k0 = math.floor((b + T / 2) / g) + 1, math.floor((a + T / 2) / g) - 1
        A = {'tapinak': 0.55, 'ates': 0.30, 'buz': 0.48}[d]
        for k in range(k1, k0, -1):
            for i in range(1, 10):
                u = i / 10
                x = k * g + g * (1 - u) - T / 2
                if a + 0.05 < x < b - 0.05:
                    P.append((x, -0.42 - A * derin[k % n] * S(math.pi * u) ** 0.7))
        P.append((a, 0.0))
        levha('ortu', P, 2.7, M, y=0.0, pah=0.16)
        for k in range(-n, 2 * n):                       # üstünde küçük süsler
            x, q = k * g + g * 0.5 - T / 2, derin[(k * 7) % n]
            if not (x0 + 0.5 < x < x1 - 0.5 or (not sol and x0 - 2 < x < x0 + 1) or (not sag and x1 - 1 < x < x1 + 2)):
                continue
            if d == 'tapinak' and q > 0.72:
                ot(x, -0.6, 0.02, malzeme('otlar', '#8fcf5e', 0.7), boy=0.34, rnd=random.Random(k % n))
            elif d == 'ates' and q > 0.74:
                tas((x, -0.7, 0.04), (0.26, 0.22, 0.16), malzeme('cakil', '#8f6a6c', 0.85), k % n)
            elif d == 'buz' and q > 0.80:
                kristal((x, -0.7, -0.05), 0.10, 0.42, malzeme('minikristal', '#bfe8ff', 0.15, kaplama=0.7, isima=0.15), rot=(0, 20 * (q - 0.8) * 5, 0), kenar=5)


def ust(d):
    T = 8 * H
    ortu(d, 'orta', -T / 2, T / 2, False, False)
    cekim('ust_' + d, 288, 30, 144, 12, egim=14)
    for ad, x0, x1, sol, sag, ax in (('sol', 0, 9.0, True, False, 6), ('sag', -9.0, 0, False, True, 30)):
        yeni()
        ortu(d, ad, x0, x1, sol, sag)
        cekim(f'ust_{ad}_{d}', 36, 30, ax, 12, egim=14)


def kaygan():
    """Buz zemin: parlak, saydam görünümlü levha; altında sarkan buz."""
    T = 8 * H
    M = malzeme('cam_buz', '#3fb2ec', 0.08, r2='#a5e6ff', eksen='y', aralik=(-0.8, 0.0), kaplama=1.0, isima=0.05)
    SK = malzeme('cam_sark', '#7fd0f5', 0.08, kaplama=1.0, isima=0.05)
    A = malzeme('cam_buz2', '#ffffff', 0.05, kaplama=1.0, isima=0.35)
    rnd = random.Random(5)
    sark = [(rnd.uniform(0, T), rnd.uniform(0.35, 0.95), rnd.uniform(0.11, 0.19)) for _ in range(22)]
    par = [(rnd.uniform(0, T), rnd.uniform(0.5, 1.3)) for _ in range(9)]
    for ad, x0, x1, uc0, uc1, gen, ax in (('kaygan', -T / 2, T / 2, 0, 0, 288, 144), ('kaygan_sol', 0, 9, 1, 0, 36, 6), ('kaygan_sag', -9, 0, 0, 1, 36, 30)):
        yeni()
        levha('levha', yuvarlak(x0 - (0 if uc0 else 4), x1 + (0 if uc1 else 4), -0.78, 0.0, 0.22), 2.7, M, pah=0.20)
        for x, b, r in sark:
            for k in (-1, 0, 1):
                X = x - T / 2 + k * T
                if x0 + (0.3 if uc0 else -3) < X < x1 - (0.3 if uc1 else -3):
                    boru('sarkit', [(X, -1.1, -0.66), (X, -1.1, -0.7 - b * 0.5), (X, -1.1, -0.7 - b)], (r, r * 0.7, 0.01), SK, C.KOK, n=8, seg=10)
        for x, w in par:
            for k in (-1, 0, 1):
                X = x - T / 2 + k * T
                if x0 + (0.5 if uc0 else -3) < X < x1 - (w + 0.4 if uc1 else -3):
                    boru('parilti', [(X, -1.36, -0.26), (X + w, -1.36, -0.26)], (0.05, 0.03), A, C.KOK, n=6, seg=8)
        cekim(ad, gen, 34, ax, 12, egim=14)


def tahta(d):
    r = {'tapinak': ('#c08a52', '#8c5a30'), 'ates': ('#a8765a', '#5e3b3a'), 'buz': ('#c9a98e', '#8a6f6a'), 'bulut': ('#f2d9a8', '#c99a4e')}[d]
    A, B_, D = malzeme('th1' + d, r[0], 0.6, gurultu=0.10, gurultu_olcek=1.6), malzeme('th2' + d, r[1], 0.6), malzeme('demir', '#6a6478', 0.35, metal=0.4, kaplama=0.4)
    T = 4 * H
    for ad, x0, x1, gen, ax in ((f'tahta_{d}', -T / 2 - 7.2, T / 2 + 7.2, 144, 72), (f'tahta_sol_{d}', 0, 14.4, 36, 6), (f'tahta_sag_{d}', -14.4, 0, 36, 30)):
        yeni()
        n = round((x1 - x0) / 1.8)
        for i in range(n):
            kutu('t', (x0 + 1.8 * (i + 0.5), 0, -0.30), (1.72, 2.4, 0.58), A, pah=0.12)
        kutu('kiris', ((x0 + x1) / 2, -0.55, -0.78), (x1 - x0 - (0.5 if gen == 36 else 0), 0.42, 0.40), B_, pah=0.12)
        if gen == 36:
            X = 0.42 if ax == 6 else -0.42
            kutu('kelepce', (X, 0, -0.36), (0.42, 2.52, 0.78), D, pah=0.10)
            boru('destek', [(X, -0.6, -0.8), (X * 0.6, -0.6, -1.35), (X * 0.2, -0.6, -1.6)], (0.14, 0.12, 0.10), D, C.KOK, n=8, seg=10)
        cekim(ad, gen, 36, ax, 12, egim=14)


# ---------------------------------------------------------------- havuzlar: 2 hücrelik dalga, 8 kare
SIVI = {'lav': ('#c81e10', '#ff8420', 0.42), 'su': ('#1259c4', '#3fb4f2', 0.10), 'camur': ('#4c5a22', '#8a9a3c', 0.04)}


def sivi(tip, i):
    r1, r2, isi = SIVI[tip]
    M = malzeme('sv_' + tip, r1, {'lav': 0.45, 'su': 0.06, 'camur': 0.25}[tip], r2=r2, eksen='y', aralik=(-2.6, 0.10), isima=isi, kaplama=0.8 if tip != 'lav' else 0.2)
    U = malzeme('svu_' + tip, {'lav': '#ffd050', 'su': '#d8f6ff', 'camur': '#b9c65a'}[tip], 0.2, isima=0.6 if tip == 'lav' else 0.2, kaplama=0.6)
    T, f = 2 * H, PI2 * i / 8
    A = {'lav': 0.13, 'su': 0.12, 'camur': 0.07}[tip]
    dalga = lambda x: A * S(PI2 * x / T + f) + A * 0.5 * S(2 * PI2 * x / T - f)
    n = 90
    P = [(3 * T / 2 - 3 * T * k / n, dalga(3 * T / 2 - 3 * T * k / n)) for k in range(n + 1)]
    levha('sivi', [(3 * T / 2, -4.0)] + P + [(-3 * T / 2, -4.0)], 2.4, M, pah=0.08)
    for k in (-1, 0, 1):                                 # yüzeyde parlak dalga çizgisi
        boru('cizgi', [(k * T - T / 2 + T * j / 24, -1.24, dalga(k * T - T / 2 + T * j / 24) - 0.10) for j in range(25)], [0.075] * 25, U, C.KOK, n=60, seg=8)
        rnd = random.Random(3)
        for b in range(4):                               # kabarcıklar yükselir
            x, h0, o = rnd.uniform(0, T), rnd.random(), rnd.uniform(0.10, 0.20)
            h = (h0 + i / 8) % 1
            if tip == 'su' and b > 2:
                continue
            kure('kabarcik', (k * T - T / 2 + x, -1.22, -2.3 + 2.1 * h), o * (0.5 + 0.6 * h), U, C.KOK, seg=16, hal=10)
    cekim(f'{tip}_{i}', 72, 32, 36, 4, egim=0)


# ---------------------------------------------------------------- eriyen bloklar
def blok(tip):
    rnd = random.Random(11)
    if tip == 'buz':
        M = malzeme('blokbuz', '#3fa9ea', 0.08, r2='#a9e6ff', aralik=(-1.8, 1.8), kaplama=1.0, isima=0.05)
        kutu('b', (0, 0, 0), (3.5, 2.4, 3.5), M, pah=0.36)
        for x, z, a, u in ((-0.7, 0.75, 40, 1.4), (0.55, -0.35, 40, 1.9), (-0.95, -0.8, 40, 0.7)):
            k = math.radians(a)
            boru('p', [(x - u / 2 * COS(k), -1.21, z - u / 2 * S(k)), (x + u / 2 * COS(k), -1.21, z + u / 2 * S(k))], (0.09, 0.05), BEYAZ(), C.KOK, n=6, seg=8)
        kutu('kar', (0, 0, 1.72), (3.3, 2.3, 0.42), malzeme('kar', '#ffffff', 0.7, sss=0.3), pah=0.2)
    else:
        kutu('b', (0, 0.1, 0), (3.4, 2.2, 3.4), malzeme('kor', '#ff7a1f', 0.5, isima=0.95, r2='#ffd24a', aralik=(-1.8, 1.8)), pah=0.3)
        K = [malzeme('komur' + str(i), h, 0.85, gurultu=0.12, gurultu_olcek=2.0) for i, h in enumerate(('#4a3038', '#3c2630', '#583a3e'))]
        for x, z, w, h in ((-0.95, 0.92, 1.5, 1.45), (0.78, 1.05, 1.75, 1.20), (-1.12, -0.62, 1.15, 1.35), (0.30, -0.35, 1.45, 1.20), (1.30, -0.62, 0.72, 1.5), (0.05, -1.36, 1.7, 0.60)):
            kutu('k', (x, -0.35, z), (w - 0.12, 2.2, h - 0.12), rnd.choice(K), pah=0.22, rot=(0, rnd.uniform(-5, 5), 0))
    cekim('blok_' + tip, 44, 44, 22, 22, egim=0)


# ---------------------------------------------------------------- bitiş kapıları
def kapi(kim, i):
    """i: 0 kapalı … 4 açık. (0, 0) = eşik ortası."""
    r = EJ[kim]
    CR = malzeme('cerceve' + kim, {'ates': '#8f4a3a', 'buz': '#5f86c0'}[kim], 0.6, r2={'ates': '#c9785a', 'buz': '#a9cdf0'}[kim], aralik=(0, 8))
    IC = malzeme('icisik' + kim, {'ates': '#ffd98a', 'buz': '#c9f2ff'}[kim], 0.5, isima=1.0)
    KN = malzeme('kanat_k' + kim, r['ana'], 0.4, kaplama=0.5, r2=r['ana2'], eksen='y', aralik=(0, 7))
    W, Z = 2.15, 4.6
    kemer = lambda w, z, n=20: [(w, 0)] + [(w * COS(math.pi * k / n), z + w * S(math.pi * k / n)) for k in range(n + 1)] + [(-w, 0)]
    levha('ic', kemer(W, Z), 0.3, IC, y=0.9, pah=0.02)
    for yan in (-1, 1):
        kutu('soge', (yan * (W + 0.36), 0, Z / 2), (0.86, 1.9, Z), CR, pah=0.20)
        kutu('taban', (yan * (W + 0.36), -0.1, 0.30), (1.10, 2.2, 0.60), CR, pah=0.18)
    n = 9
    for k in range(n):
        a = math.pi * (k + 0.5) / n
        kutu('tas', ((W + 0.36) * COS(a), 0, Z + (W + 0.36) * S(a)), (0.88, 1.9, 0.90), CR, pah=0.16, rot=(0, -math.degrees(a), 0))
    ac = i / 4
    for yan in (-1, 1):                                  # iki kanat dışa açılır
        m = bos('mentese', C.KOK, (yan * W, 0.1, 0), (0, 0, yan * 78 * ac))
        yari = [(0, 0), (-yan * W * 0.985, 0)] + [(-yan * W + yan * W * S(math.pi / 2 * k / 12) * 1.0, Z + W * COS(math.pi / 2 * k / 12)) for k in range(13)]
        yari = [(-yan * 0.03 if x == 0 else x, z) for x, z in yari]
        levha('kanat', yari if yan < 0 else yari[::-1], 0.42, KN, m, pah=0.07)
        for z in (1.1, 3.7):
            kutu('kusak', (-yan * W * 0.5, -0.24, z), (W * 0.92, 0.14, 0.34), ALTIN(), m, pah=0.05)
        kure('tokmak', (-yan * (W - 0.32), -0.36, 2.4), 0.19, ALTIN(), m, seg=18, hal=12)
    # tepede simge: ateşte alaz, buzda kar tanesi
    am = bos('arma', C.KOK, (0, -1.05, Z + W + 0.42))
    kure('disk', (0, 0, 0), (0.98, 0.22, 0.98), malzeme('arma' + kim, {'ates': '#fff0cf', 'buz': '#eaf8ff'}[kim], 0.5), am, seg=40, hal=20)
    TP = malzeme('armasim' + kim, r['ana'], 0.4, isima=0.2)
    if kim == 'ates':
        kure('a', (0, -0.18, -0.08), (0.44, 0.16, 0.62), TP, am, sekil=lambda x, y, z: (x * (1 - 0.65 * max(-0.4, z)) + 0.10 * z * z, y, z), seg=30, hal=20)
        kure('a2', (0.02, -0.30, -0.24), (0.22, 0.12, 0.32), malzeme('armaic', '#ffc83a', 0.4, isima=0.4), am, sekil=lambda x, y, z: (x * (1 - 0.6 * z), y, z), seg=22, hal=14)
    else:
        for k in range(3):
            a = math.pi * k / 3 + math.pi / 2
            boru('k', [(-0.66 * COS(a), -0.24, -0.66 * S(a)), (0.66 * COS(a), -0.24, 0.66 * S(a))], (0.085, 0.085), TP, am, n=6, seg=10)
            for q in (-1, 1):
                for w in (-1, 1):
                    c = Vector((0.40 * q * COS(a), -0.24, 0.40 * q * S(a)))
                    aa = a + (0 if q > 0 else math.pi) + w * 0.9
                    boru('k', [c, c + Vector((0.26 * COS(aa), 0, 0.26 * S(aa)))], (0.065, 0.05), TP, am, n=5, seg=8)
    cekim(f'kapi_{kim}_{i}', 84, 104, 42, 96, egim=6)


# ---------------------------------------------------------------- toplananlar
def tas_(tip, i):
    g = bos('g', C.KOK, (0, 0, 0), (0, 0, 180 * i / 8 if tip == 'yildiz' else 60 * i / 8))
    if tip == 'yildiz':
        A = malzeme('yldz', '#ffc01e', 0.2, kaplama=0.8, r2='#ffe766', eksen='y', aralik=(-1.0, 1.1), isima=0.12)
        P = [((1.28 if k % 2 == 0 else 0.62) * COS(math.pi / 2 + PI2 * k / 10), (1.28 if k % 2 == 0 else 0.62) * S(math.pi / 2 + PI2 * k / 10)) for k in range(10)]
        levha('y', P, 0.62, A, g, pah=0.20)
    else:
        r = {'ates': ('#e0182c', '#ff8a7a'), 'buz': ('#1467e6', '#8fd8ff')}[tip]
        M = malzeme('mc' + tip, r[0], 0.08, r2=r[1], aralik=(-1.2, 1.1), kaplama=1.0, isima=0.28)
        n, v, f = 6, [], []
        for z, k in ((-1.22, 0.02), (0.18, 1.0), (0.62, 0.92), (0.98, 0.52)):
            v += [(k * COS(PI2 * j / n), k * S(PI2 * j / n), z) for j in range(n)]
        for h in range(3):
            for j in range(n):
                f.append((h * n + j, h * n + (j + 1) % n, (h + 1) * n + (j + 1) % n, (h + 1) * n + j))
        f += [tuple(range(3 * n, 4 * n)), tuple(range(n))[::-1]]
        o = nesne('mc', v, f, M, g, duz=True)
        m = o.modifiers.new('p', 'BEVEL')
        m.width, m.segments = 0.05, 2
    cekim(f'm_{tip}_{i}', 32, 32, 16, 16, egim=8)


# ---------------------------------------------------------------- düğme, kol, makine, kapı, geçit (renk = bağ)
def rk(ad):
    a, b = RENK[ad]
    return malzeme('bag_' + ad, b, 0.3, kaplama=0.6, r2=a, aralik=(-0.6, 0.6), isima=0.10), malzeme('bagk_' + ad, b, 0.45)


TASG = lambda: malzeme('tasgri', '#8d8798', 0.6, r2='#b9b4c4', aralik=(-0.5, 0.6))


def dugme(ad, bas):
    A, _ = rk(ad)
    kutu('taban', (0, 0, 0.14), (4.0, 2.4, 0.42), TASG(), pah=0.16)
    kutu('bas', (0, 0, 0.42 if bas else 0.72), (2.9, 1.8, 0.62), malzeme('basili_' + ad, RENK[ad][0], 0.3, isima=0.65) if bas else A, pah=0.28)
    cekim(f'dugme_{ad}_{int(bas)}', 48, 26, 24, 18, egim=12)


def kol(ad, acik):
    A, B_ = rk(ad)
    kutu('taban', (0, 0, 0.28), (2.9, 2.0, 0.62), TASG(), pah=0.22)
    kure('gobek', (0, -0.1, 0.60), (0.92, 0.80, 0.62), B_, C.KOK, seg=36, hal=20)
    e = math.radians(38 if acik else -38)
    u = Vector((2.9 * S(e), -0.1, 0.6 + 2.9 * COS(e)))
    boru('sap', [(0, -0.1, 0.6), u], (0.22, 0.17), malzeme('sap', '#d9d5e2', 0.25, metal=0.3, kaplama=0.5), C.KOK, n=8, seg=14)
    kure('topuz', u, 0.60, A, C.KOK, seg=32, hal=20)
    cekim(f'kol_{ad}_{int(acik)}', 72, 52, 36, 45, egim=10)


def makine(ad):
    """Asansör/köprü/sal: üç dilim; yükseklik 14 piksel (ince) gövde, üstü renkli."""
    A, B_ = rk(ad)
    G = malzeme('mgri', '#6f6a80', 0.4, metal=0.3, kaplama=0.4, r2='#a39eb4', aralik=(-0.7, 0.3))
    T = 4 * H
    for k, x0, x1, gen, ax in (('orta', -T / 2 - 4, T / 2 + 4, 144, 72), ('sol', 0, 16, 36, 4), ('sag', -16, 0, 36, 32)):
        yeni()
        levha('ust', yuvarlak(x0, x1, -0.62, 0, 0.20), 2.5, A, pah=0.14)
        levha('alt', yuvarlak(x0 + (0.5 if k == 'sol' else 0), x1 - (0.5 if k == 'sag' else 0), -1.36, -0.60, 0.18), 1.8, G, y=-0.15, pah=0.12)
        for i in range(-10, 11):
            x = i * 3.6 + 1.8
            if x0 + 0.7 < x < x1 - 0.7:
                kure('percin', (x, -1.08, -0.98), (0.20, 0.10, 0.20), malzeme('percin', '#d9d5e2', 0.3, metal=0.3), C.KOK, seg=14, hal=10)
        cekim(f'mak_{ad}_{k}', gen, 30, ax, 10, egim=12)


def surgu(ad, boy):
    """Yukarı toplanan kapı: renkli kuşaklı dikey levha. (0, 0) = üst orta; `boy` hücre."""
    A, B_ = rk(ad)
    G = malzeme('sgri', '#7d7890', 0.4, metal=0.2, kaplama=0.4, r2='#b5b0c6', eksen='y', aralik=(-10, 0))
    Y = boy * H
    levha('g', yuvarlak(-1.22, 1.22, -Y, 0.1, 0.26), 1.3, G, pah=0.14)
    n = boy * 2
    for i in range(n):
        z = -Y * (i + 0.5) / n
        kutu('kusak', (0, -0.50, z), (2.0, 0.55, Y / n * 0.62), A, pah=0.16)
    kutu('dip', (0, -0.1, -Y + 0.30), (2.6, 1.6, 0.52), B_, pah=0.14)
    cekim(f'surgu_{ad}_{boy}', 34, round(boy * 36 + 6), 17, 3, egim=0)


def surgu_kasa():
    kutu('k', (0, 0, 0), (4.0, 2.4, 1.0), TASG(), pah=0.24)
    kutu('y', (0, -0.9, -0.34), (2.9, 0.9, 0.34), malzeme('yarik', '#3a3446', 0.8), pah=0.08)
    cekim('surgu_kasa', 48, 18, 24, 9, egim=6)


def gecit(ad):
    A, B_ = rk(ad)
    n = 40
    boru('halka', [(1.75 * COS(PI2 * k / n), 0, 2.75 * S(PI2 * k / n)) for k in range(n + 1)], [0.36] * (n + 1), A, C.KOK, n=90, seg=18)
    for k in range(6):
        a = PI2 * k / 6 + 0.52
        kure('tas', (1.80 * COS(a), -0.32, 2.80 * S(a)), (0.26, 0.20, 0.26), BEYAZ(), C.KOK, seg=18, hal=12)
    kutu('ayak', (0, 0, -3.0), (2.6, 1.8, 0.7), TASG(), pah=0.2)
    cekim('gecit_' + ad, 52, 74, 26, 37, egim=6)


def girdap():
    """Geçidin içi: beyaz sarmal; oyunda döndürülür ve renklendirilir."""
    M = malzeme('girdap', '#ffffff', 0.5, isima=1.0)
    for q in range(3):
        N, R = [], []
        for k in range(20):
            u = k / 19
            a = PI2 * q / 3 + 3.4 * u
            N.append((2.3 * u * COS(a), 0, 2.3 * u * S(a)))
            R.append(0.05 + 0.34 * S(math.pi * (0.08 + 0.86 * u)))
        boru('s', N, R, M, C.KOK, n=60, seg=10, yassi=1.0)
    cekim('girdap', 52, 52, 26, 26, egim=0)


def yel(i):
    """Rüzgâr üfleci: yere gömülü pervane (2 hücre)."""
    kutu('kasa', (0, 0.3, -0.05), (6.9, 2.6, 0.62), TASG(), pah=0.24)
    kure('ic', (0, -0.2, 0.22), (2.9, 1.1, 0.22), malzeme('ici', '#3a4460', 0.6), C.KOK, seg=40, hal=16)
    P = malzeme('pervane', '#e9f6ff', 0.3, kaplama=0.5)
    g = bos('p', C.KOK, (0, -0.2, 0.42), (0, 0, 30 * i))
    for k in range(4):
        a = 90 * k
        kure('kanat', (1.35 * COS(math.radians(a)), 1.35 * S(math.radians(a)) * 0.40, 0), (1.25, 0.42, 0.09), P, g, rot=(16, 0, a), seg=26, hal=12)
    kure('gobek', (0, 0, 0.05), (0.42, 0.42, 0.26), ALTIN(), g, seg=24, hal=14)
    cekim(f'yel_{i}', 80, 26, 40, 17, egim=16)


def kup():
    A, B_ = malzeme('sandik1', '#d9a05e', 0.6, gurultu=0.10, gurultu_olcek=1.5), malzeme('sandik2', '#9a6334', 0.6)
    kutu('g', (0, 0, 0), (3.1, 2.4, 3.1), A, pah=0.14)
    for z in (-0.55, 0.55):
        kutu('c', (0, -1.18, z), (2.5, 0.06, 0.06), B_, pah=0.02)
    for x in (-1.42, 1.42):
        kutu('k', (x, -0.1, 0), (0.60, 2.6, 3.4), B_, pah=0.14)
    for z in (-1.42, 1.42):
        kutu('k', (0, -0.14, z), (3.4, 2.6, 0.60), B_, pah=0.14)
    for x in (-1.42, 1.42):
        for z in (-1.42, 1.42):
            kure('civi', (x, -1.46, z), (0.20, 0.10, 0.20), ALTIN(), C.KOK, seg=16, hal=10)
    P = [((0.80 if k % 2 == 0 else 0.38) * COS(math.pi / 2 + PI2 * k / 10), (0.80 if k % 2 == 0 else 0.38) * S(math.pi / 2 + PI2 * k / 10)) for k in range(10)]
    levha('y', P, 0.30, ALTIN(), y=-1.24, pah=0.08)
    cekim('kup', 42, 42, 21, 21, egim=0)


# ---------------------------------------------------------------- arka planlar (1224 × 720)
def duz(ad, r, r2, z0, z1, y=60):
    """Işıktan etkilenmeyen gökyüzü: verilen renk olduğu gibi çıkar (alttan üste r2 → r)."""
    M = malzeme(ad, r2, 1.0, isima=1.0, r2=r, eksen='y', aralik=(z0, z1))
    P = M.node_tree.nodes['Principled BSDF']
    for l in list(P.inputs['Base Color'].links):
        M.node_tree.links.remove(l)
    P.inputs['Base Color'].default_value = (0, 0, 0, 1)
    P.inputs['Specular IOR Level'].default_value = 0
    levha(ad, [(90, -50), (90, 50), (-90, 50), (-90, -50)], 0.1, M, y=y, pah=0.01)


def magara_kat(M, y, rnd, alt, ust_, n, orta):
    """Bir mağara katmanı: yerden dikitler, tavandan sarkıtlar; ortası açık. Gövde dipte yayvan, uca doğru incelir."""
    for yon, boy in ((1, alt), (-1, ust_)):
        x0 = rnd.uniform(-2, 2)
        for k in range(n):
            x = -66 + 132 * (k + rnd.uniform(0.15, 0.85)) / n + x0
            u = abs(x) / 62
            h, r = boy * (0.40 + 0.80 * u ** 1.4) * rnd.uniform(0.6, 1.2), rnd.uniform(2.4, 4.6)
            z = lambda t: yon * (-37 + (h + 2) * t)
            e = rnd.uniform(-0.9, 0.9)
            boru('dikit', [(x, y, -yon * 41), (x, y, z(0.10)), (x + e * 0.4, y, z(0.45)), (x + e, y, z(0.78)), (x + e * 1.2, y, z(1.0))], (r * 2.6, r * 1.7, r * 0.80, r * 0.36, 0.10), M, C.KOK, n=26, seg=18)
    for k in range(-1, 14):                               # katmanın tabanı ve tavanı: aralar boş kalmasın
        for yon in (1, -1):
            kure('dip', (-60 + k * 10, y + 1, -yon * 38.5), (8.5, 3, rnd.uniform(3.0, 5.0)), M, C.KOK, seg=26, hal=16)


def arka(d):
    rnd = random.Random(31 + DUNYA.index(d))
    if d == 'tapinak':
        duz('gok_t', '#a9d3e6', '#f3f1d2', -24, 24)
        for k in range(34):                              # pencerelerin ardında yumuşak orman
            x = -66 + 132 * (k + rnd.uniform(0, 1)) / 34
            kure('orman', (x, 42 + rnd.uniform(-3, 3), -16 + rnd.uniform(-5, 7)), (rnd.uniform(5, 9), 3, rnd.uniform(9, 16)), malzeme('orm' + str(k % 3), ('#7fb58a', '#93c49a', '#6fa67e')[k % 3], 1.0, isima=0.30), C.KOK, seg=30, hal=18)
        D1, D2, D3 = malzeme('duvar_t', '#7f8f8b', 0.95, gurultu=0.05, gurultu_olcek=0.2), malzeme('duvar_t2', '#94a39c', 0.9), malzeme('duvar_t3', '#6d7d7b', 0.95)
        W, P = 11.5, []
        for a, b in ((-70, -41 - W), (-41 + W, -W), (W, 41 - W), (41 + W, 70)):
            kutu('ayak', ((a + b) / 2, 20, -11), (b - a, 4, 58), D1, pah=0.02)
        kutu('ust', (0, 20, 30), (140, 4, 24), D1, pah=0.02)
        for xm in (-41, 0, 41):
            n = 24
            kemer = [(xm + W, 18.0), (xm + W, 6.0)] + [(xm + W * COS(math.pi * k / n), 6.0 + W * S(math.pi * k / n)) for k in range(n + 1)] + [(xm - W, 6.0), (xm - W, 18.0)]
            levha('kemerust', kemer, 4, D1, y=20, pah=0.05)
            for k in range(13):
                a = math.pi * (k + 0.5) / 13
                kutu('kt', (xm + (W + 1.2) * COS(a), 17.6, 6 + (W + 1.2) * S(a)), (2.6, 1.6, 2.9), D2, pah=0.3, rot=(0, -math.degrees(a), 0))
            kutu('esik', (xm, 17.5, -21), (2 * W + 4, 2.6, 2.2), D2, pah=0.3)
            kutu('alt', (xm, 20, -31), (2 * W, 4, 20), D1, pah=0.02)
        for r in range(14):                              # duvarda silik taş sıraları
            z = -35 + r * 5.2
            for k in range(26):
                x = -65 + k * 5.4 + (2.7 if r % 2 else 0)
                if all(not (abs(x - xm) < W + 4.5 and -22 < z < 6 + W + 4) for xm in (-41, 0, 41)) and rnd.random() < 0.5:
                    kutu('st', (x, 17.95, z), (5.0, 0.3, 4.8), D2 if rnd.random() < 0.5 else D3, pah=0.12)
        for x in (-20.5, 20.5, -61, 61):                 # sütunlar
            kure('x', (x, 12, 0), 0.01, D2, C.KOK, seg=8, hal=6)
            boru('sutun', [(x, 12, -40), (x, 12, 0), (x, 12, 40)], (3.6, 3.4, 3.6), D2, C.KOK, n=6, seg=40, kabart=None)
            for z in (-33, 30):
                kutu('b', (x, 12, z), (9.6, 8, 2.6), D3, pah=0.5)
        Y1 = malzeme('sarma', '#6f9a6a', 0.9)
        for x in (-57, -30, -13, 14, 29, 55):            # sarkan sarmaşık
            u = rnd.uniform(8, 20)
            boru('dal', [(x, 9, 38), (x + rnd.uniform(-1, 1), 9, 36 - u * 0.5), (x + rnd.uniform(-1.5, 1.5), 9, 36 - u)], (0.35, 0.3, 0.12), Y1, C.KOK, n=14, seg=8)
            for k in range(round(u * 0.9)):
                kure('yp', (x + rnd.uniform(-1.6, 1.6), 8.4, 36 - k * 1.05), (rnd.uniform(0.7, 1.2), 0.3, rnd.uniform(0.5, 0.9)), Y1, C.KOK, rot=(0, rnd.uniform(-40, 40), 0), seg=14, hal=8)
    elif d == 'ates':
        duz('gok_a', '#5b3d63', '#e79a72', -46, 22)
        for x, w in ((-34, 1.6), (-31.4, 0.8), (27, 2.0), (30.4, 0.9)):        # uzakta sessiz lav şelaleleri
            boru('selale', [(x, 50, 30), (x + 0.4, 50, 0), (x, 50, -40)], (w * 0.8, w, w * 1.3), malzeme('selale', '#e8915c', 0.8, isima=0.35, r2='#b8605a', aralik=(-30, 26)), C.KOK, n=20, seg=12)
        magara_kat(malzeme('kat1a', '#8a5a72', 1.0, r2='#b87468', aralik=(10, -40)), 40, rnd, 30, 21, 13, 1)
        magara_kat(malzeme('kat2a', '#694a68', 1.0, r2='#955c62', aralik=(0, -40)), 24, rnd, 22, 17, 12, 1)
        magara_kat(malzeme('kat3a', '#4f3a58', 1.0, r2='#6c465c', aralik=(0, -40)), 10, rnd, 14, 11, 11, 1)
        K1 = malzeme('kora', '#ff9a4a', 0.4, isima=0.7)
        for k in range(14):
            x = rnd.uniform(-58, 58)
            kristal((x, 5, -36.5 + rnd.uniform(0, 2)), rnd.uniform(0.5, 0.9), rnd.uniform(2, 4.5), K1, rot=(0, rnd.uniform(-28, 28), 0), kenar=5)
    elif d == 'buz':
        duz('gok_b', '#8c9bd8', '#e6eefb', -40, 26)
        K0 = malzeme('uzakbuz', '#c3d0f2', 0.6, isima=0.25, r2='#dfe9fb', aralik=(0, 22))
        for x, o in ((-46, 1.0), (-37, 0.7), (-8, 0.55), (4, 0.8), (13, 0.5), (39, 0.75), (49, 1.1)):        # uzakta dev kristaller
            kristal((x, 48, -34), 4.6 * o, 40 * o, K0, rot=(0, rnd.uniform(-10, 10), 0), kenar=6)
        magara_kat(malzeme('kat1b', '#a9b9e6', 0.8, r2='#d3dff6', aralik=(10, -40)), 40, rnd, 26, 19, 13, 1)
        magara_kat(malzeme('kat2b', '#8c9fd6', 0.7, r2='#b5c6ee', aralik=(0, -40)), 24, rnd, 20, 16, 12, 1)
        magara_kat(malzeme('kat3b', '#7486c2', 0.6, r2='#98acdf', aralik=(0, -40)), 10, rnd, 13, 11, 11, 1)
        K1 = malzeme('krb', '#a9d6fa', 0.15, isima=0.18, kaplama=0.8)
        for k in range(18):
            x = rnd.uniform(-58, 58)
            kristal((x, 5, -37 + rnd.uniform(0, 1.5)), rnd.uniform(0.7, 1.3), rnd.uniform(3, 7), K1, rot=(0, rnd.uniform(-30, 30), 0), kenar=6)
    else:
        duz('gok_c', '#9fb4e6', '#ffdcc9', -30, 24)
        kure('gunes', (30, 55, 10), (6.5, 0.5, 6.5), malzeme('gunes', '#ffe9b8', 0.9, isima=0.25), C.KOK, seg=60, hal=30)
        B1, B2, CT = malzeme('kule', '#d9cbe6', 0.8, r2='#efe0ea', aralik=(-20, 20)), malzeme('kule2', '#c7b8dc', 0.8), malzeme('cati', '#c9a2c4', 0.7, r2='#e6bfc9', aralik=(0, 8))
        for x, z, o in ((-40, -10, 1.0), (4, -4, 1.35), (45, -16, 0.9)):        # uzak ada kaleler
            K = [(x + rnd.uniform(-9, 9) * o, 34, z - 6 * o + rnd.uniform(-2, 1), rnd.uniform(3.5, 5.5) * o) for _ in range(9)]
            kaynastir('ada', K, malzeme('bul1', '#efe6f6', 0.9, sss=0.2), aralik=0.5, yumusat=4)
            for dx, h, r in ((-6, 12, 2.0), (0, 19, 2.8), (6.5, 14, 2.1), (-3.2, 7.5, 3.2), (3.6, 6, 3.2)):
                if r > 3:                                # alçak burç: düz gövde + mazgallar
                    kutu('burc', (x + dx * o, 30, z + (h - 6) / 2 * o), (6.0 * o, 4, (h + 6) * o), B2, pah=0.3)
                    for q in (-1, 0, 1):
                        kutu('maz', (x + (dx + 2.1 * q) * o, 28, z + (h + 0.7) * o), (1.3 * o, 2.4, 1.8 * o), B2, pah=0.2)
                    continue
                boru('kule', [(x + dx * o, 33 - r, z - 4 * o), (x + dx * o, 33 - r, z + h * o)], (r * o, r * o), B1, C.KOK, n=6, seg=30)
                boru('cati', [(x + dx * o, 33 - r, z + h * o - 0.2), (x + dx * o, 33 - r, z + (h + 6.0) * o)], (r * 1.35 * o, 0.05), CT, C.KOK, n=8, seg=30)
                kure('pencere', (x + dx * o, 33 - 2 * r - 0.1, z + (h - 3.0) * o), (0.55 * o, 0.3, 0.95 * o), malzeme('pencere', '#a58fc6', 0.8), C.KOK, seg=20, hal=12)
        for y, r, z0, n, rr in ((22, '#d9cdee', -26, 20, 6.0), (10, '#e4daf3', -34, 16, 7.0)):
            M = malzeme('bulut' + r, r, 0.95, sss=0.2, r2='#f1e8f8', aralik=(z0 - 6, z0 + 8))
            kaynastir('b', [(-66 + 132 * (k + rnd.random()) / n, y + rnd.uniform(-2, 2), z0 + rnd.uniform(-3, 2.5), rr * rnd.uniform(0.75, 1.2)) for k in range(n)], M, aralik=0.6, yumusat=5)
        for x, z, o in ((-52, 20, 1.0), (-14, 27, 0.8), (22, 24, 0.7), (56, 17, 1.0)):
            kaynastir('bk', [(x + k * 3.2 * o, 30, z + abs(k) * -0.7 * o, (3.4 - 0.7 * abs(k)) * o) for k in (-2, -1, 0, 1, 2)], malzeme('bul2', '#f7eefb', 0.95, sss=0.2), aralik=0.4, yumusat=4)
    cekim('arka_' + d, 1224, 720, 612, 360, kat=1.4, egim=0)


# ----------------------------------------------------------------
IS = []
for kim in ('ates', 'buz'):
    IS += [(f'{kim}_{ad}', karakter(kim, ad, p)) for ad, p in kareler().items()]
    IS.append(('p_' + kim, lambda kim=kim: portre(kim)))
    IS += [(f'kapi_{kim}_{i}', lambda kim=kim, i=i: kapi(kim, i)) for i in range(5)]
for d in DUNYA:
    IS += [('doku_' + d, lambda d=d: doku(d)), ('ust_' + d, lambda d=d: ust(d)), ('tahta_' + d, lambda d=d: tahta(d)), ('arka_' + d, lambda d=d: arka(d))]
IS.append(('kaygan', kaygan))
IS += [(f'{t}_{i}', lambda t=t, i=i: sivi(t, i)) for t in SIVI for i in range(8)]
IS += [('blok_buz', lambda: blok('buz')), ('blok_kor', lambda: blok('kor'))]
IS += [(f'm_{t}_{i}', lambda t=t, i=i: tas_(t, i)) for t in ('ates', 'buz', 'yildiz') for i in range(8)]
RENK.update(kahve=('#b98256', '#7c4f30'), lacivert=('#5b6fd0', '#2c3a86'))      # yalnız geçitlerde: beş geçitli bölüm var
for r in RENK:
    if r in ('kahve', 'lacivert'):
        IS.append((f'gecit_{r}', lambda r=r: gecit(r)))
        continue
    IS += [(f'dugme_{r}', lambda r=r: (dugme(r, False), yeni(), dugme(r, True))), (f'kol_{r}', lambda r=r: (kol(r, False), yeni(), kol(r, True))), (f'mak_{r}', lambda r=r: makine(r)),
           (f'surgu_{r}', lambda r=r: (surgu(r, 2), yeni(), surgu(r, 3))), (f'gecit_{r}', lambda r=r: gecit(r))]
IS += [('surgu_kasa', surgu_kasa), ('girdap', girdap), ('kup', kup)] + [(f'yel_{i}', lambda i=i: yel(i)) for i in range(3)]

calistir(IS)
