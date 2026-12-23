"""Oyun çizim betiklerinin ortak araçları. Işık, malzeme ve mesh yardımcıları ../zipla-topla/ortak.py'den, hazır parçalar
(kutu, levha, kaynastir, kristal, cicek, ot) cevre.py'den, sincaplar karakter.py'den gelir: bütün oyunlar aynı dünyadan.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/<oyun>.py -- --cikis <klasör> [--parca a,b] [--ornek 40] [--is 4]
Her parça ayrı PNG'dir; ölçüsü ve dayanak noktası <klasör>/olcu.json'a yazılır. Sonra: python -X utf8 tools/blender/oyunlar/paketle.py <oyun> <klasör>
Ölçek: 1 Blender birimi = 10 'çizim pikseli'; dayanak noktası (ax, ay) dünyanın sıfırıdır.
"""
import importlib.util
import json
import math
import os
import random
import sys

BURASI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BURASI, '..', 'zipla-topla'))
import cevre as C  # noqa: E402
import karakter as K  # noqa: E402
from ortak import *  # noqa: E402,F403
from cevre import cicek, dalgali, kaynastir, kristal, kutu, levha, ot, yeni, yuvarlak  # noqa: E402,F401

OLCU = {}
_ODUNC = []                                         # doluysa bir betik yalnız işlevleri için yükleniyordur


def cekim(ad, gen, yuk, ax, ay, kat=3, egim=16):
    if egim >= 80:                                   # tam tepeden: dayanak karenin ortasıdır
        ax, ay = gen / 2, yuk / 2
    kamera(gen, yuk, (gen / 2 - ax) / BIRIM, (ay - yuk / 2) / BIRIM / max(0.2, math.cos(math.radians(egim))), kat, egim)
    OLCU[ad] = dict(w=gen, h=yuk, ax=ax, ay=ay)
    bpy.context.view_layer.update()
    cek(os.path.join(arguman('cikis'), ad + '.png'))


def isik_ayari(ana=1.0, dolgu=1.0, arka=1.0, dunya=1.0):
    """Tek çekim için ışık çarpanları; döndürdüğü fonksiyon eski haline getirir."""
    L = [(bpy.data.lights['ana'], ana), (bpy.data.lights['dolgu'], dolgu), (bpy.data.lights['arka'], arka)]
    eski = [l.energy for l, _ in L]
    bg = bpy.context.scene.world.node_tree.nodes['Background'].inputs[1]
    d0 = bg.default_value
    for l, k in L:
        l.energy *= k
    bg.default_value = d0 * dunya

    def geri():
        for (l, _), e in zip(L, eski):
            l.energy = e
        bg.default_value = d0
    return geri


def sincap(kim, poz, donuk, kuyruk=0.0, kuyruk_boy=(1, 1, 1)):
    """Sincabı istenen yöne çevirip kurar. donuk 90: sırtı bize dönük, -90: yüzü bize dönük. kuyruk: yana salınım (derece)."""
    K.DONUK = donuk
    kok = K.sincap(kim, poz)
    kok.parent = C.KOK
    for o in kok.children_recursive:
        if o.name.startswith('kuyruk'):
            o.rotation_euler = (math.radians(kuyruk), 0, 0)
            o.scale = kuyruk_boy
    return kok


def odunc(betik):
    """Başka oyunun betiğini çizdirmeden yükler, modelleri kullanılır: D = odunc('bilgi-ciftligi'); D.degirmen(...). Neler var: kitaplik.py ara <sözcük>."""
    _ODUNC.append(betik)
    try:
        t = importlib.util.spec_from_file_location('odunc_' + betik.replace('-', '_'), os.path.join(BURASI, betik + '.py'))
        m = importlib.util.module_from_spec(t)
        t.loader.exec_module(m)
        return m
    finally:
        _ODUNC.pop()


def calistir(isler, **isik):
    """isler: [(ad, fonksiyon)]. --parca ile seçilenler (adın başı da olur) çizilir."""
    if _ODUNC:
        return
    sec = arguman('parca')
    os.makedirs(arguman('cikis'), exist_ok=True)
    temizle()
    sahne(ornek=int(arguman('ornek', 40)), **isik)
    for ad, is_ in isler:
        if not sec or any(ad == s or (s.endswith('*') and ad.startswith(s[:-1])) for s in sec.split(',')):
            yeni()
            is_()
    yol = os.path.join(arguman('cikis'), 'olcu.json')
    eski = json.load(open(yol, encoding='utf-8')) if os.path.exists(yol) else {}
    eski.update(OLCU)
    json.dump(eski, open(yol, 'w', encoding='utf-8'), indent=1, sort_keys=True)
    print('TAMAM', len(OLCU))


# ---------------------------------------------------------------- yakın plan doğa parçaları
def govde(b, r, mal, egik=0.0, kok=1.0):
    """Köke doğru açılan ağaç gövdesi."""
    n, hal = 28, 16
    v, f = [], []
    for k in range(hal):
        u = k / (hal - 1)
        rr = r * (1 - 0.35 * u + 0.75 * kok * max(0, 1 - u * 4) ** 2)
        for j in range(n):
            a = 2 * math.pi * j / n
            q = rr * (1 + (0.14 * max(0, 1 - u * 3) + 0.03) * math.cos(5 * a + 0.6))
            v.append((q * math.cos(a) + egik * u * u, q * math.sin(a), u * b - 0.05))
    for k in range(hal - 1):
        for j in range(n):
            f.append((k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))
    return nesne('govde', v, f, mal, C.KOK)


def yaprakli(tac, tac2, gv, gv2, tohum, meyve=None, boy=1.0):
    """Yuvarlak taçlı ağaç, yaklaşık 9 birim boyunda."""
    rnd = random.Random(tohum)
    b = 3.4 * boy
    govde(b + 0.8, 0.62, malzeme('agac' + gv, gv, 0.85, r2=gv2, aralik=(0, 4)), rnd.uniform(-0.3, 0.3))
    M = malzeme('tac' + tac, tac, 0.8, r2=tac2, aralik=(b - 0.4, b + 5.2 * boy), sss=0.06)
    T = [(0, 0, b + 2.2, 2.35), (-1.75, -0.1, b + 1.35, 1.55), (1.75, -0.2, b + 1.5, 1.5), (-0.8, -0.7, b + 3.5, 1.5), (0.95, -0.5, b + 3.7, 1.35), (0, -1.1, b + 1.4, 1.5), (0.1, 0.8, b + 2.2, 2.0)]
    T = [(x * boy + rnd.uniform(-0.15, 0.15), y * boy, b + (z - b) * boy, r * boy * rnd.uniform(0.92, 1.06)) for x, y, z, r in T]
    kaynastir('tac', T, M, aralik=0.13, yumusat=3)
    if meyve:
        for i in range(9):
            x, z = rnd.uniform(-2.6, 2.6) * boy, b + rnd.uniform(0.6, 4.4) * boy
            on = [ky - math.sqrt(kr * kr - (x - kx) ** 2 - (z - kz) ** 2) for kx, ky, kz, kr in T if kr * kr > (x - kx) ** 2 + (z - kz) ** 2]
            if on:
                kure('meyve', (x, min(on) - 0.02, z), 0.24, malzeme('meyve' + meyve, meyve, 0.3, kaplama=0.6), C.KOK, seg=20, hal=12)


def cam_agaci(r1, r2, gv, kat_sayisi=4, kar=False, boy=1.0):
    """Katmanlı çam; kar=True ise her katın üstünde kar örtüsü."""
    govde(2.2 * boy, 0.5 * boy, malzeme('camgv' + gv, gv, 0.85))
    M = malzeme('cam' + r1, r1, 0.75, r2=r2, aralik=(1, 9.5 * boy))
    KAR = malzeme('kar', '#ffffff', 0.6, sss=0.25, r2='#dfeeff', aralik=(9, 1))
    for i in range(kat_sayisi):
        u = i / (kat_sayisi - 1)
        r, z, h = (2.7 - 1.65 * u) * boy, (2.0 + 5.4 * u) * boy, (2.6 - 0.5 * u) * boy
        dilim = lambda x, y, z_, q=0.07: (x * (1 - 0.88 * max(0, z_)) * (1 + q * math.cos(9 * math.atan2(y, x))), y * (1 - 0.88 * max(0, z_)) * (1 + q * math.cos(9 * math.atan2(y, x))), z_ if z_ > 0 else z_ * 0.22)
        kure('kat', (0, 0, z), (r, r, h), M, C.KOK, sekil=dilim, seg=90, hal=40)
        if kar:
            kure('karkat', (0, -0.02, z + 0.34 * h), (r * 0.80, r * 0.80, h * 0.74), KAR, C.KOK, sekil=lambda x, y, z_: dilim(x, y, z_, 0.13), seg=90, hal=40)


def tomruk(r, boy, kabuk, kesit, halka, yer, donuk=12):
    """Yatık kütük; iki ucunda halkalı kesit görünür."""
    d = bos('tomruk', C.KOK, yer, (0, 0, 90 + donuk))
    n = 72
    levha('govde', [(r * (1 + 0.045 * math.cos(9 * a) + 0.02 * math.cos(23 * a)) * math.cos(a), r * (1 + 0.045 * math.cos(9 * a) + 0.02 * math.cos(23 * a)) * math.sin(a)) for a in (2 * math.pi * i / n for i in range(n))], boy, kabuk, d, pah=0.10)
    for yan in (-1, 1):
        for q, m, k in ((0.84, kesit, 0.02), (0.60, halka, 0.035), (0.52, kesit, 0.05), (0.32, halka, 0.065), (0.24, kesit, 0.08)):
            levha('kesit', [(q * r * math.cos(2 * math.pi * i / 40), q * r * math.sin(2 * math.pi * i / 40)) for i in range(40)], 0.1, m, d, y=yan * (boy / 2 - 0.05 + k), pah=0.01)
    return d


def cali(r1, r2, tohum, meyve=None):
    rnd = random.Random(tohum)
    T = [(-1.25, 0, 0.55, 0.85), (0, 0.1, 0.95, 1.2), (1.2, 0, 0.6, 0.9), (0.2, -0.6, 0.5, 0.8), (-0.55, -0.5, 0.55, 0.75)]
    kaynastir('cali', T, malzeme('cali' + r1, r1, 0.8, r2=r2, aralik=(0, 2.1), sss=0.06), aralik=0.09, yumusat=3)
    if meyve:
        for i in range(8):
            x, z = rnd.uniform(-1.6, 1.6), rnd.uniform(0.35, 1.7)
            on = [ky - math.sqrt(kr * kr - (x - kx) ** 2 - (z - kz) ** 2) for kx, ky, kz, kr in T if kr * kr > (x - kx) ** 2 + (z - kz) ** 2]
            if on:
                kure('meyve', (x, min(on) - 0.02, z), 0.15, malzeme('meyve' + meyve, meyve, 0.3, kaplama=0.6), C.KOK, seg=16, hal=10)


def tas(yer, boy, mal, tohum, eb=None):
    """Köşeleri yumuşak, hafif biçimsiz kaya."""
    rnd = random.Random(tohum)
    D = [(rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 1)) for _ in range(9)]
    D = [Vector(d).normalized() for d in D]
    esik = [rnd.uniform(0.62, 0.86) for _ in D]

    def bicim(x, y, z):
        p = Vector((x, y, z))
        for d, e in zip(D, esik):                    # düzlemle tıraşla: yontulmuş yüzler
            k = p.dot(d)
            if k > e:
                p -= d * (k - e) * 0.85
        return (p.x, p.y, max(p.z, -0.55))
    o = kure('kaya', yer, boy, mal, eb or C.KOK, sekil=bicim, seg=64, hal=44)
    m = o.modifiers.new('y', 'SMOOTH')
    m.factor, m.iterations = 0.5, 2
    return o


def jeton(i, n=8, r=0.9, ad='jeton'):
    """Dönen altın para; yüzünde yıldız."""
    d = bos('d', C.KOK, (0, 0, 0), (0, 0, 180 * i / n))
    A, B = malzeme('altin', '#f5a614', 0.2, kaplama=0.8, r2='#ffd952', aralik=(-0.8, 0.8), isima=0.14), malzeme('altin2', '#ffcf3a', 0.25, kaplama=0.7, isima=0.16)
    levha('para', [(r * math.cos(2 * math.pi * k / 48), r * math.sin(2 * math.pi * k / 48)) for k in range(48)], 0.34, B, d, pah=0.09)
    levha('cukur', [(r * 0.76 * math.cos(2 * math.pi * k / 48), r * 0.76 * math.sin(2 * math.pi * k / 48)) for k in range(48)], 0.36, A, d, pah=0.03)
    P = []
    for k in range(10):
        a, q = math.pi / 2 + 2 * math.pi * k / 10, (0.50 if k % 2 == 0 else 0.23) * r
        P.append((q * math.cos(a), q * math.sin(a)))
    levha('yildiz', P, 0.46, B, d, pah=0.05)
