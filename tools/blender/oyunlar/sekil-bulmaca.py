"""Şekil Bulmaca çizimleri: boyasız beyaz tahta parçalar (rengi oyun verir), oyuk tahtası, keçe kaplı parça tepsisi, oyuncakçı dükkânı,
Oyuncakçı Top, parçaların yüzleri ve canlanan oyuncakların ekleri (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/sekil-bulmaca.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Şekillerin köşeleri oyunun kendi motorundan okunur (js/games/sekil-bulmaca-motor.js): oyuk ile parça her zaman aynı çevredir.
Parçalar tam karşıdan, bakışımlı ışıkla çekilir: oyunda döndürülünce gölge ters düşmez. s_* parçalarında 1 boy = 90 çizim pikseli.
"""
import json
import math
import os
import random
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import BURASI, C, K  # noqa: E402

B = odunc('balon-labirenti')
Z = odunc('kesir-2048')
M = Z.M
S, COS, PI2 = math.sin, math.cos, 2 * math.pi
KOK_ = os.path.abspath(os.path.join(BURASI, '..', '..', '..'))
SEKIL = json.loads(subprocess.run(['node', '-e', "const M=require('./js/games/sekil-bulmaca-motor.js');const o={};for(const k in M.SEKIL)o[k]=M.SEKIL[k].cevre;console.log(JSON.stringify(o))"],
                                  cwd=KOK_, capture_output=True, text=True, check=True).stdout)

HUS = lambda: B.ahsap('hus', '#f4dcb2', '#ecca97', olcek=(0.10, 1.0, 1.9), puruz=0.5, kaplama=0.25)          # açık kayın
HUS2 = lambda: B.ahsap('hus2', '#e2b77f', '#d3a368', olcek=(0.10, 1.0, 1.9), puruz=0.55, kaplama=0.2)
PETROL = lambda: malzeme('petrol', '#1d5563', 0.42, kaplama=0.35, r2='#28707f', aralik=(-6, 6))
PETROL2 = lambda: malzeme('petrol2', '#17434f', 0.55)
SIYAH = lambda: malzeme('goz', '#2b2230', 0.12, kaplama=0.9)
PARLAK = lambda: malzeme('parlak', '#ffffff', 0.2, isima=0.9)


# ---------------------------------------------------------------- tahta parçalar
def karsi_isik():
    """Bakışımlı ışık: tam karşıdan geniş güneş + dünya."""
    geri = isik_ayari(0, 0, 0, 0.75)
    l = bpy.data.lights.new('karsi', 'SUN')
    l.energy, l.angle = 1.75, math.radians(50)
    o = bpy.data.objects.new('karsi', l)
    o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.collection.objects.link(o)

    def f():
        bpy.data.objects.remove(o)
        geri()
    return f


def parca(ad):
    def f():
        P = [(x * 9, -y * 9) for x, y in SEKIL[ad]]
        geri = karsi_isik()
        levha('parca', P[::-1], 1.8, B.ahsap('beyaztahta', '#ffffff', '#ece3d6', olcek=(0.16, 1.0, 1.5), puruz=0.4, kaplama=0.45), y=0.0, pah=0.27)
        R = math.ceil(max(math.hypot(*p) for p in P) * 10 + 3) * 2
        cekim('s_' + ad, R, R, R / 2, R / 2, 3.5, 0)
        geri()
    return 's_' + ad, f


# ---------------------------------------------------------------- tahta (128 × 108: 4 birim çerçeve + 120 × 100 oyun yüzü) ve tepsi
def cerceve(g, y, kal, r, mal, derin, on, pah=0.16):
    dis = [(x, z) for x, z in yuvarlak(-g / 2, g / 2, -y / 2, y / 2, r, 10)]
    ic = [(x, z) for x, z in yuvarlak(-g / 2 + kal, g / 2 - kal, -y / 2 + kal, y / 2 - kal, max(0.12, r - kal), 10)]
    c = bpy.data.curves.new('cerceve', 'CURVE')
    c.dimensions, c.fill_mode = '2D', 'BOTH'
    c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = derin / 2 - pah, pah, 4, -pah
    for P in (dis, ic):
        s = c.splines.new('POLY')
        s.points.add(len(P) - 1)
        for p, (x, z) in zip(s.points, P):
            p.co = (x, z, 0, 1)
        s.use_cyclic_u, s.use_smooth = True, True
    c.materials.append(mal)
    o = bpy.data.objects.new('cerceve', c)
    bpy.context.scene.collection.objects.link(o)
    o.parent, o.rotation_euler, o.location = C.KOK, (math.pi / 2, 0, 0), (0, on + derin / 2, 0)


def tahta():
    kutu('yuz', (0, 0.5, 0), (12.5, 0.6, 10.5), HUS(), pah=0.05)
    cerceve(12.8, 10.8, 0.46, 0.75, PETROL(), 0.75, -0.35, 0.15)
    for x in (-6.17, 6.17):
        for z in (-5.17, 5.17):
            kure('civi', (x, -0.36, z), (0.10, 0.05, 0.10), malzeme('pirinc', '#e8b84a', 0.25, kaplama=0.8), C.KOK, seg=20, hal=12)
    cekim('tahta', 130, 110, 65, 55, 8.4, 0)


def tepsi():
    KECE = malzeme('kece', '#2a6472', 1.0, r2='#317180', aralik=(-5, 5), gurultu=0.05, gurultu_olcek=5.0)
    levha('dip', yuvarlak(-4.8, 4.8, -4.8, 4.8, 0.95, 10), 0.4, KECE, y=0.9, pah=0.05)
    cerceve(10, 10, 0.55, 1.1, HUS2(), 1.3, -0.5, 0.2)
    cekim('tepsi', 102, 102, 51, 51, 5, 0)


# ---------------------------------------------------------------- yüzler (parça tamamlanınca canlanır)
def goz(x, z, r, kapali=False, b=0.5):
    if kapali:
        boru('gg', [(x + r * 1.05 * COS(a), -b, z - 0.15 * r + r * 0.95 * S(a)) for a in [math.pi * (0.06 + 0.88 * i / 8) for i in range(9)]], [0.10, 0.17, 0.20, 0.21, 0.21, 0.21, 0.20, 0.17, 0.10], SIYAH(), C.KOK, n=26, seg=14)
        return
    kure('goz', (x, -b, z), (r, 0.35, r * 1.28), SIYAH(), C.KOK, seg=48, hal=32)
    kure('isik', (x - 0.27 * r, -b - 0.33, z + 0.46 * r), (r * 0.34, 0.10, r * 0.40), PARLAK(), C.KOK, seg=24, hal=16)
    kure('isik2', (x + 0.30 * r, -b - 0.33, z - 0.50 * r), (r * 0.16, 0.08, r * 0.18), PARLAK(), C.KOK, seg=18, hal=12)


def allik(x, z, r=0.62):
    kure('allik', (x, -0.35, z), (r, 0.10, r * 0.66), malzeme('allik', '#ff8f8a', 0.7, sss=0.1), C.KOK, seg=32, hal=16)


def gulus(x, z, r, k=0.13):
    boru('gulus', [(x + r * COS(a), -0.5, z + r * 0.72 * S(a)) for a in [math.pi * (1.08 + 0.84 * i / 8) for i in range(9)]], [k * 0.6] + [k] * 7 + [k * 0.6], SIYAH(), C.KOK, n=26, seg=12)


def agiz(x, z, r):
    kure('agiz', (x, -0.42, z), (r, 0.25, r * 0.95), malzeme('agizic', '#7d2630', 0.5), C.KOK, sekil=lambda a, b, c: (a * (1 + 0.10 * c), b, min(c, 0.30)), seg=44, hal=30)
    kure('dil', (x, -0.60, z - r * 0.52), (r * 0.58, 0.16, r * 0.34), malzeme('dil', '#ff8f8f', 0.45), C.KOK, seg=26, hal=16)


def yuz(tur):
    def f():
        geri = isik_ayari(0.75, 0.6, 0.4, 1.3)
        if tur == 'gul':
            for x in (-1.45, 1.45):
                goz(x, 0.35, 0.62)
            gulus(0, -0.55, 0.85)
        elif tur == 'mutlu':
            for x in (-1.45, 1.45):
                goz(x, 0.25, 0.66, True)
            agiz(0, -0.62, 0.78)
        else:
            for x in (-1.45, 1.45):
                goz(x, 0.45, 0.74)
            kure('o', (0, -0.42, -1.05), (0.36, 0.22, 0.44), malzeme('agizic', '#7d2630', 0.5), C.KOK, seg=30, hal=20)
        for x in (-2.45, 2.45):
            allik(x, -0.65)
        cekim('yuz_' + tur, 66, 42, 33, 21, 5, 0)
        geri()
    return 'yuz_' + tur, f


def kedi_yuz():
    geri = isik_ayari(0.75, 0.6, 0.4, 1.3)
    for x in (-1.5, 1.5):
        goz(x, 0.55, 0.66)
    kure('burun', (0, -0.55, -0.50), (0.36, 0.22, 0.27), malzeme('burun', '#e8566e', 0.35, kaplama=0.5), C.KOK, sekil=lambda a, b, c: (a * (1 + 0.45 * c), b, c), seg=32, hal=22)
    for q in (-0.52, 0.52):
        gulus(q, -0.98, 0.52, 0.11)
    for s in (-1, 1):
        for k in (-1, 0, 1):
            boru('biyik', [(s * 2.35, -0.4, -0.62 + 0.36 * k), (s * 3.2, -0.5, -0.56 + 0.62 * k), (s * 4.0, -0.4, -0.66 + 0.86 * k)], (0.085, 0.075, 0.03), SIYAH(), C.KOK, n=14, seg=10)
        allik(s * 2.2, -0.35, 0.55)
    cekim('kedi_yuz', 88, 44, 44, 22, 5, 0)
    geri()


# ---------------------------------------------------------------- oyuncakların ekleri
def ev_ek():
    """43 birimlik gövdenin ortasına gelir: yanan iki pencere, kapı; yukarıda çatı penceresi. 1 birim = 1 çizim pikseli."""
    CAM = malzeme('camsicak', '#ffc23a', 0.3, isima=0.55, r2='#ffe07a', aralik=(-1, 1))
    BY, AH = malzeme('cbeyaz', '#fffaf0', 0.5), PETROL()
    for x in (-1.32, 1.32):
        kutu('pc', (x, 0, 0.62), (1.02, 0.18, 1.02), CAM, pah=0.08)
        for a, b, q in ((x, 1.17, (1.34, 0.30, 0.18)), (x, 0.07, (1.36, 0.34, 0.20)), (x - 0.56, 0.62, (0.16, 0.24, 1.20)), (x + 0.56, 0.62, (0.16, 0.24, 1.20)), (x, 0.62, (0.10, 0.22, 1.05)), (x, 0.62, (1.05, 0.22, 0.10))):
            kutu('ce', (a, -0.06, b), q, BY, pah=0.05)
    K_ = yuvarlak(-0.62, 0.62, -3.4, 0.0, 0.55, 8)
    levha('kapi', [(x, max(z, -1.95)) for x, z in K_], 0.24, AH, y=-0.06, pah=0.08)
    kure('tokmak', (0.34, -0.28, -1.05), 0.12, malzeme('pirinc', '#e8b84a', 0.25, kaplama=0.8), C.KOK, seg=20, hal=14)
    kutu('esik', (0, -0.14, -2.02), (1.7, 0.42, 0.20), BY, pah=0.08)
    levha('tepecam', [(0.52 * COS(PI2 * i / 40), 3.55 + 0.52 * S(PI2 * i / 40)) for i in range(40)], 0.16, CAM, y=0, pah=0.06)
    boru('tepece', [(0.58 * COS(PI2 * i / 30), -0.05, 3.55 + 0.58 * S(PI2 * i / 30)) for i in range(31)], [0.11] * 31, BY, C.KOK, n=60, seg=12)
    cekim('ev_ek', 46, 72, 23, 47, 6, 0)


def baca():
    """Tuğla baca: çatının arkasından yükselir; altı parçanın arkasında kalır."""
    kutu('govde', (0, 0, 0.9), (0.86, 0.5, 2.0), malzeme('tugla', '#c9684a', 0.7), pah=0.06)
    for i in range(4):
        kutu('derz', (0, -0.255, 0.35 + 0.42 * i), (0.88, 0.02, 0.05), malzeme('bderz', '#f0c9ae', 0.8), pah=0.008)
    kutu('sapka', (0, 0, 1.98), (1.08, 0.66, 0.28), malzeme('cbeyaz', '#fffaf0', 0.5), pah=0.09)
    cekim('baca', 14, 26, 7, 24, 8, 0)


def roket_ek():
    CAM = malzeme('mavicam', '#8fdcf5', 0.08, kaplama=1.0, r2='#d9f6ff', aralik=(-0.8, 0.8))
    kure('cam', (0, 0.05, 0), (0.80, 0.25, 0.80), CAM, C.KOK, seg=48, hal=30)
    boru('cember', [(0.86 * COS(PI2 * i / 36), 0, 0.86 * S(PI2 * i / 36)) for i in range(37)], [0.19] * 37, malzeme('cbeyaz', '#fffaf0', 0.4, kaplama=0.4), C.KOK, n=80, seg=16)
    kure('isik', (-0.28, -0.22, 0.32), (0.20, 0.06, 0.13), PARLAK(), C.KOK, rot=(0, -40, 0), seg=20, hal=12)
    cekim('roket_ek', 24, 24, 12, 12, 8, 0)


def dalga():
    for k, (r1, y, dx, dz) in enumerate((('#1f86c4', 0.5, 0.0, 0.25), ('#42aee6', 0.0, 0.85, -0.12))):
        n, U = 132, []
        for i in range(n + 1):
            x = -6.6 + 13.2 * i / n
            U.append((x, 0.10 + dz + 0.34 * abs(math.sin(math.pi * (x + dx) / 1.7)) ** 0.8))
        levha('dalga', [(6.6, -1.3)] + U[::-1] + [(-6.6, -1.3)], 0.45, malzeme('su%d' % k, r1, 0.35, kaplama=0.5), y=y, pah=0.10)
    cekim('dalga', 120, 16, 60, 9, 6, 0)


def duman():
    kaynastir('duman', [(0, 0, 0, 0.95), (0.85, 0.1, -0.15, 0.62), (-0.82, 0.1, -0.2, 0.60), (0.25, 0, 0.62, 0.60)], malzeme('duman', '#ffffff', 0.9, sss=0.2, r2='#e7edf2', aralik=(1, -1)), aralik=0.08, yumusat=6)
    cekim('duman', 34, 28, 17, 15, 4, 0)


# ---------------------------------------------------------------- dükkân: açık duvar, oyuncak rafları, kayın tezgâh, petrol çizgi. z = 0 tezgâhın arka kenarı
def yerinde(f, x, y, z, k=1.0, don=0.0):
    """Başka oyundan ödünç modeli (kendi sıfırında kurar) istenen yere, istenen boyda koyar."""
    eski = C.KOK
    C.KOK = B.C.KOK = bos('yer', eski, (x, y, z), (0, 0, don))
    C.KOK.scale = (k,) * 3
    try:
        f()
    finally:
        C.KOK = B.C.KOK = eski


def halkalar():
    boru('mil', [(0, 0, 0), (0, 0, 9.4)], (0.3, 0.3), HUS2(), C.KOK, n=6, seg=14)
    kutu('taban', (0, 0, 0.45), (6.4, 6.4, 0.9), HUS2(), pah=0.35)
    for i, r in enumerate(('#2F86D9', '#43A84A', '#F6C324', '#F28A1E', '#E4483C')):
        q = 2.75 - 0.36 * i
        boru('hlk', [(q * 0.66 * COS(PI2 * j / 30), q * 0.66 * S(PI2 * j / 30), 1.65 + 1.42 * i) for j in range(31)], [0.78] * 31, malzeme('hl%d' % i, r, 0.4, kaplama=0.4), C.KOK, n=60, seg=18)
    kure('topuz', (0, 0, 9.4), 0.95, malzeme('hl4', '#E4483C', 0.4, kaplama=0.4), C.KOK, seg=30, hal=20)


def kupler():
    for x, z, r, a in ((-2.5, 1.9, '#E4483C', 6), (2.0, 1.9, '#2F86D9', -8), (-0.3, 5.75, '#F6C324', 12)):
        kutu('kup', (x, 0, z), (3.8, 3.8, 3.8), malzeme('kp' + r, r, 0.45, kaplama=0.3), rot=(0, 0, a), pah=0.4)


def ordek():
    G = malzeme('ordek', '#F6C324', 0.45, kaplama=0.3)
    kaynastir('ord', [(0, 0, 3.4, 3.0, 1.9, 1.9), (2.0, 0, 5.2, 1.3, 1.2, 1.5), (2.4, 0, 7.2, 1.75, 1.6, 1.7), (-2.9, 0, 4.6, 0.9, 0.8, 0.8)], G, aralik=0.14, yumusat=6)
    kure('gaga', (4.3, 0, 6.9), (1.0, 0.75, 0.42), malzeme('gaga', '#F28A1E', 0.45, kaplama=0.3), C.KOK, seg=26, hal=16)
    kure('ogz', (3.2, -1.35, 7.7), (0.30, 0.18, 0.36), SIYAH(), C.KOK, seg=20, hal=14)
    for x in (-1.7, 1.7):
        levha('teker', [(1.25 * COS(PI2 * i / 36), 1.25 + 1.25 * S(PI2 * i / 36)) for i in range(36)], 0.7, malzeme('hl4', '#E4483C', 0.4, kaplama=0.4), y=-1.7, pah=0.15, yer=(x, 0))


def raf(x, z, g, y=-1.2):
    kutu('raf', (x, y - 1.6, z - 0.7), (g, 6.4, 1.4), HUS2(), pah=0.35)
    for q in (x - g / 2 + 4, x + g / 2 - 4):
        kutu('ayak', (q, y - 0.4, z - 3.0), (1.2, 3.6, 3.4), PETROL(), pah=0.35)


def duvar(gen, yuk):
    """Dikey lambri: çok açık, az doygun (tahta ve parçalar öne çıkar)."""
    rnd = random.Random(3)
    D = [malzeme('lam%d' % i, r, 0.9) for i, r in enumerate(('#cddfd8', '#c7dbd3', '#d3e3dd'))]
    kutu('derz', (0, 1.4, yuk / 2), (gen, 1.0, yuk + 20), malzeme('derzd', '#a9c3ba', 0.95), pah=0.05, parca=1)
    b = 9.6
    for i in range(-int(gen / b / 2) - 1, int(gen / b / 2) + 2):
        kutu('lam', (i * b, 0.7, yuk / 2), (b - 0.28, 1.0, yuk + 20), D[rnd.randrange(3)], pah=0.22, parca=3)


def tezgah(gen, derin):
    kutu('ust', (0, -derin / 2, -1.0), (gen, derin, 2.0), HUS(), pah=0.5)
    kutu('serit', (0, -derin - 0.25, -1.5), (gen, 0.7, 2.6), PETROL(), pah=0.25)
    kutu('on', (0, -derin + 0.6, -14), (gen, 1.0, 24), HUS2(), pah=0.1)
    kutu('sup', (0, 0.0, 0.8), (gen, 0.9, 1.6), PETROL(), pah=0.3)


def dukkan_yatay():
    duvar(190, 90)
    tezgah(190, 34)
    raf(-52, 47, 44)
    raf(52, 47, 44)
    yerinde(B.tren, -61, -4.2, 47.0, 1.0)
    yerinde(halkalar, -43.6, -4.2, 47.0, 0.98)
    yerinde(ordek, 43, -4.2, 47.0, 1.05)
    yerinde(kupler, 61.5, -4.2, 47.0, 1.1)
    yerinde(B.kalemlik, 72.5, -7, 0.0, 0.95)
    yerinde(B.ruzgargulu, -73.5, -7, 0.0, 0.9)
    cekim('dukkan_yatay', 1536, 864, 768, 640, 1.0, 14)


def dukkan_dik():
    """Dik ekran: üst şeritte Top ile balon durur, o yüzden rafsız; boşta kalan yer sakin duvar ve tezgâhtır."""
    duvar(110, 150)
    tezgah(110, 62)
    cekim('dukkan_dik', 900, 1560, 450, 1080, 0.9, 14)


# ---------------------------------------------------------------- Oyuncakçı Top: petrol önlük, kulağının arkasında sarı kalem
K.PALET['top'].update(atki='#f6c324', atki2='#d79f12')


def kalem(bas):
    b = bos('kalem', bas, (0.25, -1.02, 1.55), (0, -58, 12))
    boru('govde', [(-1.0, 0, 0), (0.75, 0, 0)], (0.155, 0.155), malzeme('kalems', '#F28A1E', 0.4, kaplama=0.4), b, n=4, seg=12)
    boru('uc', [(0.75, 0, 0), (1.10, 0, 0), (1.22, 0, 0)], (0.155, 0.06, 0.02), HUS(), b, n=6, seg=12)
    boru('silgi', [(-1.28, 0, 0), (-1.0, 0, 0)], (0.16, 0.16), malzeme('silgi', '#EC609D', 0.6), b, n=4, seg=12)


def oyuncakci(ad, poz, donuk=-50):
    def f():
        M.TEAL = lambda: malzeme('onlukp', '#1d6b78', 0.6, sss=0.04)
        M.TEAL2 = lambda: malzeme('onlukp2', '#17434f', 0.6)
        M.BEYAZ = lambda: malzeme('onlukb2', '#ffe08a', 0.6)
        kok = sincap('top', poz, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith('bacak'):
                o.hide_render = True
        M.onluk(A_['govde'])
        kalem(A_['bas'])
        cekim(ad, 110, 108, 50, 96, 4.4, 8)
    return ad, f


P_ = K.kareler()
TOPLAR = [
    oyuncakci('top_dur_0', dict(P_['dur_0'], el_l=(0.62, 1.0, 1.20), el_r=(0.80, 0.85, 1.30))),
    oyuncakci('top_dur_1', dict(P_['dur_5'], el_l=(0.62, 1.0, 1.24), el_r=(0.80, 0.85, 1.34))),
    oyuncakci('top_goster', K.poz(egil=4, bas=(0, 2, 0), el_l=(0.40, 1.0, 1.15), el_r=(1.75, 0.55, 2.25), kuyruk=0.3, kulak=-8, goz='acik', agiz='acik')),
    oyuncakci('top_dusun', K.poz(egil=2, bas=(9, 5, 0), el_l=(1.32, 0.22, 2.30), el_r=(0.80, 0.70, 1.20), kuyruk=-0.4, kulak=10, goz='acik', agiz='gulus')),
    oyuncakci('top_sevinc_0', P_['sevinc_0']),
    oyuncakci('top_sevinc_1', P_['sevinc_1']),
]

ISLER = [parca(k) for k in SEKIL] + [('tahta', tahta), ('tepsi', tepsi)] + [yuz(t) for t in ('gul', 'mutlu', 'saskin')]
ISLER += [('kedi_yuz', kedi_yuz), ('ev_ek', ev_ek), ('baca', baca), ('roket_ek', roket_ek), ('dalga', dalga), ('duman', duman)] + TOPLAR + [('dukkan_yatay', dukkan_yatay), ('dukkan_dik', dukkan_dik)]
calistir(ISLER)
