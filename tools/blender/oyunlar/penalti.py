"""Penaltı (tek kişilik + çevrim içi): saha ve tribün, kale direkleri, ağ, futbol topu, kaleci, vuran sincap, seyirciler (bkz. arac.py).

Sahne koordinatı oyundakiyle aynıdır: 400 x 300 çizim pikseli, ortası x = 200, kale çizgisi y = ZEMIN. Saha, direk ve ağ aynı
perspektif kamerayla ayrı ayrı çekilir; üst üste konunca birebir oturur. Kale düzleminde 1 birim = 10 çizim pikseli.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

ZEMIN, UFUK, UZAK = 197, 107, 60.0          # kale çizgisinin ve ufkun ekrandaki y'si; kameranın kaleye uzaklığı (birim)
GOZ = (ZEMIN - UFUK) / BIRIM                # kamera yüksekliği
DIREK_X, UST_Z = 15.7, 15.3                 # direklerin ve üst direğin ekseni

K.PALET['kahve'] = dict(kurk='#a9683a', kurk2='#cf9258', koyu='#6b3a1c', kuyruk='#8f5228', krem='#ffeccb', atki='#ff6f59', atki2='#d9483a', ayak='#8a5029', kulak='#ffb59a')
K.PALET['krem'] = dict(kurk='#efc98b', kurk2='#fbe3b6', koyu='#b98a4c', kuyruk='#e2b06a', krem='#fffaf0', atki='#7a6ff0', atki2='#5a4fd0', ayak='#d9a866', kulak='#ffc4ae')
K.PALET['gri'] = dict(kurk='#8f97a8', kurk2='#bcc4d2', koyu='#575f72', kuyruk='#777f92', krem='#f7f8fc', atki='#58c46a', atki2='#2f9a4a', ayak='#747c90', kulak='#f5b3c4')


# ---------------------------------------------------------------- perspektif kamera
def genis_cekim(ad, x0, y0, gen, yuk, kat):
    """Sahnenin (x0, y0) köşesinden gen x yuk çizim pikselini perspektifle çeker; dayanak noktası sahnenin (0, 0)'ı."""
    c = kamera(gen, yuk, 0, 0, kat, 0)
    c.data.type = 'PERSP'
    c.data.sensor_width = 36
    c.data.lens = UZAK * 36 / (gen / BIRIM)
    c.data.shift_x = (x0 + gen / 2 - 200) / gen
    c.data.shift_y = (UFUK - y0 - yuk / 2) / gen
    c.data.clip_start = 1
    c.location = (0, -UZAK, GOZ)
    c.rotation_euler = (math.radians(90), 0, 0)
    OLCU[ad] = dict(w=gen, h=yuk, ax=-x0, ay=-y0)
    bpy.context.view_layer.update()
    cek(os.path.join(arguman('cikis'), ad + '.png'))
    c.data.shift_x = c.data.shift_y = 0


# ---------------------------------------------------------------- kale
BEYAZ = lambda: malzeme('direk', '#ffffff', 0.32, kaplama=0.5, r2='#eef3fa', aralik=(9, 0))


def direkler(golge=False):
    M = BEYAZ()
    r = 0.46
    P = [boru('direk', [(x, 0, -0.1), (x, 0, 7), (x, 0, UST_Z)], (r, r, r), M, C.KOK, n=8, seg=28) for x in (-DIREK_X, DIREK_X)]
    P.append(boru('ust', [(-DIREK_X, 0, UST_Z), (0, 0, UST_Z), (DIREK_X, 0, UST_Z)], (r, r, r), M, C.KOK, n=8, seg=28))
    for x in (-DIREK_X, DIREK_X):
        kure('kose', (x, 0, UST_Z), 0.50, M, C.KOK)
        P.append(boru('arka', [(x, 0, UST_Z), (x * 0.985, 2.6, UST_Z - 0.5), (x * 0.97, 5.0, 8.0), (x * 0.965, 6.4, 0)], (0.16,) * 4, malzeme('demir', '#cfd8e6', 0.4), C.KOK, n=30, seg=12))
    P.append(boru('arkaalt', [(-DIREK_X * 0.965, 6.4, 0.12), (0, 6.5, 0.12), (DIREK_X * 0.965, 6.4, 0.12)], (0.16,) * 3, malzeme('demir', '#cfd8e6', 0.4), C.KOK, n=8, seg=12))
    if golge:
        for o in C.KOK.children:
            o.visible_camera = False


def ag():
    """Üst direkten arkaya, oradan yere inen file: tek eğri nesnesinde yüzlerce ip."""
    M = malzeme('ip', '#ffffff', 0.7, isima=0.35)
    c = bpy.data.curves.new('ag', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', 0.062, 1
    c.materials.append(M)

    def ip(P):
        s = c.splines.new('POLY')
        s.points.add(len(P) - 1)
        for p, q in zip(s.points, P):
            p.co = (*q, 1)

    def yuzey(u, v):                                  # u: -1..1 soldan sağa, v: 0..1 üst direkten yere
        t = min(1.0, v / 0.16)
        if v < 0.16:                                  # tavan
            y, z = 2.6 * t, UST_Z - 0.5 * t - 0.25 * math.sin(math.pi * t) * (1 - u ** 8)
        else:
            q = (v - 0.16) / 0.84
            y = 2.6 + 3.8 * (1 - (1 - q) ** 1.35) + 0.7 * math.sin(math.pi * q) * (1 - u ** 6)
            z = (UST_Z - 0.5) * (1 - q)
        return (DIREK_X * u * (1 - 0.035 * min(1, v * 1.6)), y, max(0.05, z))
    nx, nv = 27, 15
    for i in range(nx + 1):
        u = -1 + 2 * i / nx
        ip([yuzey(u, k / 48) for k in range(49)])
    for j in range(1, nv + 1):
        ip([yuzey(-1 + 2 * k / 60, j / nv) for k in range(61)])
    for x in (-1, 1):                                 # yan fileler
        for j in range(1, 12):
            z = (UST_Z - 0.4) * j / 12
            q = 1 - z / (UST_Z - 0.5)
            derin = 2.6 + 3.8 * (1 - (1 - q) ** 1.35)
            ip([(x * DIREK_X * (1 - 0.035 * k / 8), derin * k / 8, z - 0.12 * math.sin(math.pi * k / 8)) for k in range(9)])
        for k in range(1, 5):
            y = 6.4 * k / 5
            zt = UST_Z - 0.3 if y < 2.6 else (UST_Z - 0.5) * (1 - (y - 2.6) / 3.8) ** (1 / 1.35)
            ip([(x * DIREK_X * (1 - 0.035 * y / 6.4), y, zt * i / 8) for i in range(9)])
    o = bpy.data.objects.new('ag', c)
    bpy.context.scene.collection.objects.link(o)
    o.parent = C.KOK


def kale():
    direkler()
    genis_cekim('direk', 28, 28, 344, 180, 3)


def file_():
    ag()
    genis_cekim('ag', 32, 30, 336, 172, 3)


# ---------------------------------------------------------------- saha
def saha():
    rnd = random.Random(12)
    direkler(True)
    # biçilmiş çim: enine şeritler
    A, B = malzeme('cimA', '#4f9f3a', 0.95, gurultu=0.07, gurultu_olcek=0.7), malzeme('cimB', '#418e30', 0.95, gurultu=0.07, gurultu_olcek=0.7)
    y, i = -54.0, 0
    while y < 15:
        b = 5.4
        nesne('cim', [(-90, y, 0), (90, y, 0), (90, y + b, 0), (-90, y + b, 0)], [(0, 1, 2, 3)], A if i % 2 else B, C.KOK, duz=True)
        y, i = y + b, i + 1
    nesne('uzakcim', [(-400, 14, -0.02), (400, 14, -0.02), (400, 420, -0.02), (-400, 420, -0.02)], [(0, 1, 2, 3)], malzeme('uzakcim', '#66ac4a', 0.95), C.KOK, duz=True)
    # çizgiler
    Ç = malzeme('cizgi', '#ffffff', 0.85, isima=0.12)
    kutu('cizgi', (0, 0, 0.03), (150, 0.75, 0.06), Ç, pah=0.02)
    for x in (-24.5, 24.5):
        kutu('cizgi', (x, -7.6, 0.03), (0.75, 15.2, 0.06), Ç, pah=0.02)
    kutu('cizgi', (0, -15.2, 0.03), (49.7, 0.75, 0.06), Ç, pah=0.02)
    kure('nokta', (0, -25.2, 0.0), (0.95, 0.95, 0.09), Ç, C.KOK)
    # ot kümeleri ve çiçekler: kenarlarda sık, oyun alanında tek tük
    O1, O2 = malzeme('ot1', '#4aa336', 0.8), malzeme('ot2', '#6fc24c', 0.8)
    for i in range(230):
        x, y = rnd.uniform(-45, 45), rnd.uniform(-44, 12)
        if abs(x) < 16 and rnd.random() < 0.6:
            continue
        ot(x, y, 0, O1 if i % 2 else O2, rnd.uniform(0.35, 0.8), 4, rnd)
    for i in range(46):
        x, y = rnd.choice((-1, 1)) * rnd.uniform(19, 46), rnd.uniform(-36, 11)
        cicek(x, y, 0, rnd.choice(('#ffffff', '#ffd45c', '#ff9fbe', '#ffffff')), rnd.uniform(1.0, 1.7), rnd.uniform(0.35, 0.6))
    # tahta perde ve basamaklı tribün
    T1, T2, T3 = malzeme('t1', '#e0a463', 0.7, gurultu=0.08, gurultu_olcek=1.1), malzeme('t2', '#c98a4b', 0.7, gurultu=0.08, gurultu_olcek=1.1), malzeme('t3', '#a86c38', 0.75, gurultu=0.08, gurultu_olcek=1.1)
    RENK = [malzeme('p' + r, r, 0.6) for r in ('#ff9a4a', '#fff2cf', '#35bdb4', '#fff2cf', '#5a9be8', '#fff2cf')]
    n = 12
    for i in range(n):
        x = (i - (n - 1) / 2) * 6.3
        kutu('perde', (x, 15.4, 1.75), (6.1, 0.5, 2.9), RENK[i % 6], pah=0.16)
        kutu('perdealt', (x, 15.4, 0.2), (6.3, 0.7, 0.4), T3, pah=0.1)
        P = []                                        # panonun üstündeki yıldız
        for k in range(10):
            a, q = math.pi / 2 + 2 * math.pi * k / 10, 0.85 if k % 2 == 0 else 0.40
            P.append((q * math.cos(a), q * math.sin(a)))
        levha('yildiz', P, 0.16, RENK[1] if i % 2 == 0 else RENK[(i - 1) % 6], y=15.10, pah=0.05, yer=(x, 1.75))
    kutu('perdeust', (0, 15.4, 3.28), (n * 6.3 + 0.4, 0.95, 0.36), T1, pah=0.14)
    G = n * 6.3 - 4
    for s, (y, z) in enumerate(((19.0, 1.5), (23.0, 3.8), (27.0, 6.1))):
        kutu('basamak', (0, y + 0.4, z - 0.25), (G, 3.6, 0.5), T1 if s % 2 == 0 else T2, pah=0.12)
        kutu('alin', (0, y + 2.3, z + 0.95), (G, 0.4, 2.3), T3, pah=0.1)
    for x in (-G / 2, G / 2):
        kutu('yan', (x, 23.4, 3.4), (0.7, 12.4, 6.8), T2, pah=0.15)
    for i in range(7):                                # tribünün arkasında bayraklar
        x = (i - 3) * (G / 6.4)
        boru('gonder', [(x, 29.5, 5), (x, 29.5, 10), (x, 29.5, 15.5)], (0.16, 0.14, 0.12), T1, C.KOK, n=6, seg=10)
        kure('topuz', (x, 29.5, 15.6), 0.32, malzeme('pirinc', '#ffd257', 0.25, kaplama=0.6), C.KOK)
        v, f = [], []
        for k in range(17):
            u = k / 16
            for e in (0, 1):
                v.append((x + 0.15 + 4.2 * u, 29.5 + 0.35 * math.sin(7 * u + i), 15.0 - 2.4 * e * (1 - 0.55 * u) - 0.65 * u + 0.18 * math.sin(6 * u + i)))
        for k in range(16):
            f.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
        fl = nesne('flama', v, f, RENK[(0, 2, 4)[i % 3]], C.KOK)
        fl.modifiers.new('k', 'SOLIDIFY').thickness = 0.12
    # arkada ağaçlar ve tepeler
    def agac_koy(x, y, kur, o):
        ana = C.KOK
        C.KOK = bos('agac', ana, (x, y, 0))
        C.KOK.scale = (o, o, o)
        kur()
        C.KOK = ana
    TUR = [lambda: yaprakli('#43a53c', '#9ae052', '#7a4a2b', '#a86f42', 1), lambda: yaprakli('#2f9a55', '#7fd873', '#7a4a2b', '#a86f42', 5), lambda: cam_agaci('#2c8a57', '#6fca68', '#7a4a2b'),
           lambda: yaprakli('#5bb543', '#b4e860', '#7a4a2b', '#a86f42', 9)]
    for i in range(17):
        x = -96 + 12 * i + rnd.uniform(-2.5, 2.5)
        agac_koy(x, 40 + rnd.uniform(0, 9), TUR[(i * 3 + i // 4) % 4], rnd.uniform(1.35, 1.75))
    for x, y, o in ((-47, 13, 1.15), (47, 14, 1.25), (-60, 6, 1.35), (61, 5, 1.3), (-73, 20, 1.6), (74, 18, 1.5)):
        agac_koy(x, y, TUR[int(abs(x)) % 4], o)
    for x, y in ((-41.5, 14), (41.5, 14), (-53, 9), (54, 8)):
        agac_koy(x, y, lambda: cali('#3f9f46', '#93db57', int(abs(x)), '#ff5d7a'), 1.7)
    for i in range(11):
        x = -230 + 46 * i + rnd.uniform(-10, 10)
        r = rnd.uniform(38, 58)
        kure('tepe', (x, 170 + 14 * (i % 3), -6), (r, r * 0.6, r * rnd.uniform(0.42, 0.62)), malzeme(f'tepe{i % 2}', ('#8fd98a', '#7ccf86')[i % 2], 0.95, r2=('#c2efb0', '#b1e9b4')[i % 2], aralik=(4, 30)), C.KOK, seg=72, hal=40)
    genis_cekim('saha', -300, -10, 1000, 490, float(arguman('kat', 2)))


# ---------------------------------------------------------------- top
def futbol(i, n=8, r=1.0):
    """Kesik yirmiyüzlü: 12 beşgen koyu, 20 altıgen beyaz, dikişler içe çökük."""
    phi = (1 + math.sqrt(5)) / 2
    B = [Vector(p).normalized() for a in (-1, 1) for b in (-phi, phi) for p in ((0, a, b), (a, b, 0), (b, 0, a))]
    A = []
    for a in range(12):
        for b in range(a):
            for c in range(b):
                if min(B[a].dot(B[b]), B[b].dot(B[c]), B[a].dot(B[c])) > 0.4:
                    A.append((B[a] + B[b] + B[c]).normalized())
    Y = [(v, 2.327) for v in B] + [(v, 2.267) for v in A]
    from ortak import _kure
    v0, f = _kure(200, 140)
    v, t = [], []
    for p in v0:
        d = Vector(p).normalized()
        s = sorted((h / max(1e-6, d.dot(m)), k) for k, (m, h) in enumerate(Y) if d.dot(m) > 0.3)
        fark = s[1][0] - s[0][0]
        v.append(d * r * (1 - 0.045 * math.exp(-(fark / 0.045) ** 2)))
        t.append(1.0 if s[0][1] < 12 and fark > 0.018 else 0.0)
    kok = bos('top', C.KOK, (0, 0, 0), (-360 * i / n, 0, 0))
    ic = bos('ic', kok, (0, 0, 0), (12, 20, 8))
    nesne('futbol', v, f, malzeme('futbol', '#ffffff', 0.35, kaplama=0.55, r2='#27406e', nitelik='t', aralik=(0.45, 0.55)), ic, nitelik={'t': t})


# ---------------------------------------------------------------- sincaplar
def eldiven(kok, kim):
    """Kaleci eldiveni: kocaman, yumuşak; bileğinde renkli bant."""
    E = malzeme('eldiven' + kim, '#fff6e2' if kim == 'zip' else '#ffd84a', 0.55, sss=0.1)
    BN = malzeme('bant' + kim, '#16b9b0' if kim == 'zip' else '#ff8a3c', 0.5)
    for s, y in (('l', -1), ('r', 1)):
        el = [o for o in kok.children_recursive if o.name.startswith('el_' + s)][0]
        kol = [o for o in kok.children_recursive if o.name.startswith('kol_' + s)][0]
        kure('avuc', el.location, (0.50, 0.50, 0.54), E, el.parent)
        yon = (el.location - Vector((0.05, 0.70 * y, 1.92))).normalized()
        kure('parmak', el.location + yon * 0.34, (0.46, 0.46, 0.40), E, el.parent)
        kure('basparmak', el.location + Vector((0.18, -0.42 * y, 0.10)), (0.22, 0.24, 0.30), E, el.parent)
        kure('bant', el.location - yon * 0.44, (0.36, 0.36, 0.20), BN, el.parent, rot=[math.degrees(a) for a in yon.to_track_quat('Z', 'Y').to_euler()])
        el.hide_render = True
        kol.hide_render = False


def kare(ad, kim, p, donuk, aci=0.0, eldivenli=False, kuyruk=0.0, kuyruk_boy=(1, 1, 0.9), boy=(92, 92), yer=(46, 78), merkez=1.9, el=False, kat=5, egim=9):
    """aci: bakış ekseninde yatırma (+: sağa devrilir). el=True: dayanak noktası iki elin ortası, yoksa ayak."""
    kok = sincap(kim, p, donuk, kuyruk, kuyruk_boy)
    d = bos('devir', C.KOK, (0, 0, merkez), (0, aci, 0))
    kok.parent, kok.location = d, (0, 0, -merkez)
    if eldivenli:
        eldiven(kok, kim)
    bpy.context.view_layer.update()
    E = [o.matrix_world.translation for o in kok.children_recursive if o.name.startswith(('el_l', 'el_r'))]
    o = (E[0] + E[1]) / 2
    e = math.radians(egim)
    dx, dy = o.x * BIRIM, -(o.z * math.cos(e) + o.y * math.sin(e)) * BIRIM
    cekim(ad, *boy, *yer, kat, egim)
    if el:
        OLCU[ad]['ax'], OLCU[ad]['ay'] = yer[0] + dx, yer[1] + dy
    print('EL', ad, round(dx, 1), round(dy, 1))


def kaleci(kim):
    L = []
    D, KB = -84, (1.0, 1.0, 0.86)

    def ekle(ad, p, donuk=D, **k):
        L.append((f'k_{kim}_{ad}', lambda: kare(f'k_{kim}_{ad}', kim, p, donuk, eldivenli=True, kuyruk_boy=KB, **k)))
    for i in range(6):                                # hazır: dizler kırık, kollar açık, sağa sola salınır
        a = 2 * math.pi * i / 6
        s, c = math.sin(a), math.cos(2 * a)
        ekle(f'dur_{i}', K.poz(ezil=0.93 + 0.03 * c, kalca=-0.06 + 0.05 * c, egil=8, bas=(4 * s, -6, 0), ayak_l=(0.15, 0.0, 0), ayak_r=(0.15, 0.0, 0),
                               el_l=(0.95, 1.72 + 0.10 * s, 1.75 + 0.22 * s), el_r=(0.95, 1.72 - 0.10 * s, 1.75 - 0.22 * s), kuyruk=0.5 * s, atki=a, atki_kalk=0.1, kulak=4 * s), kuyruk=10 * s, aci=3 * s, merkez=0.2)
    ekle('cok', K.poz(ezil=0.80, kalca=-0.16, egil=16, bas=(0, -4, 0), ayak_l=(0.30, 0, 0), ayak_r=(0.30, 0, 0), el_l=(1.55, 0.62, 1.55), el_r=(1.55, 0.62, 1.55), kuyruk=-0.3, kulak=14, agiz='acik'), el=True)
    ekle('kucak', K.poz(ezil=0.86, kalca=-0.12, egil=12, bas=(0, -2, 0), ayak_l=(0.25, 0, 0), ayak_r=(0.25, 0, 0), el_l=(1.42, 0.64, 1.85), el_r=(1.42, 0.64, 1.85), kuyruk=-0.3, kulak=10, agiz='acik'), el=True)
    ust = dict(el_l=(0.75, 0.86, 4.60), el_r=(0.75, 0.86, 4.60), agiz='acik', kulak=-20, bas=(0, 8, 0))
    ekle('zipla', K.poz(kalca=0.30, ezil=1.10, ayak_l=(-0.15, 0.10, -42), ayak_r=(0.20, 0.42, -24), kuyruk=-0.7, atki_kalk=-0.4, **ust), el=True, yer=(46, 84))
    for ad, aci, y in (('ust', 48, 62), ('orta', 70, 58), ('alt', 82, 56)):
        ekle('dal_' + ad, K.poz(kalca=0.30, ezil=1.10, ayak_l=(-0.10, 0.25, -46), ayak_r=(0.35, 0.05, -30), kuyruk=-0.4, kuyruk_yat=0.2, atki=1.0, atki_kalk=-0.2, **ust), aci=aci, el=True, boy=(118, 100), yer=(44, y), kuyruk=-14)
    for i in range(4):                                # topu kucaklayıp sevinir
        a = 2 * math.pi * i / 4
        h = max(0.0, math.sin(a))
        ekle(f'sevinc_{i}', K.poz(kalca=0.45 * h - 0.05, ezil=1 + 0.07 * math.sin(a), bas=(7 * math.cos(a), 5, 0), ayak_l=(0.15, 0.36 * h, -10 * h), ayak_r=(0.15, 0.36 * h, -10 * h),
                                  el_l=(1.32, 0.66, 1.55), el_r=(1.32, 0.66, 1.55), kuyruk=0.6 * math.sin(a + 1), kulak=-10 * h, atki=a, atki_kalk=0.3 + 0.6 * h, goz='mutlu', agiz='acik'), kuyruk=9 * math.cos(a), donuk=-76)
    for i in range(2):
        ekle(f'uzgun_{i}', K.poz(ezil=0.86 - 0.02 * i, kalca=-0.08, egil=10, bas=(0, -14 - 2 * i, 0), el_l=(0.75, 0.95, 0.95), el_r=(0.75, 0.95, 0.95), kulak=46, kuyruk=-0.5, kuyruk_yat=0.9, goz='kirp', agiz='uzgun'), donuk=-70)
    return L


def vuran(kim):
    L = []
    KB = (1.02, 1.1, 0.66)

    def ekle(ad, p, donuk=42, **k):
        L.append((f'v_{kim}_{ad}', lambda: kare(f'v_{kim}_{ad}', kim, p, donuk, **{**dict(kuyruk_boy=KB, egim=16, kat=6, boy=(88, 80), yer=(46, 70)), **k})))
    for i in range(4):
        a = 2 * math.pi * i / 4
        ekle(f'dur_{i}', K.poz(ezil=1 + 0.022 * math.sin(a), egil=4, bas=(0, 2 + 2 * math.sin(a), 0), ayak_l=(-0.25, 0, 0), ayak_r=(0.30, 0, 0), kuyruk_yat=0.2, kuyruk=0.4 * math.sin(a), atki=a, atki_kalk=0.1,
                               el_l=(0.30, 1.25, 1.25), el_r=(0.45, 1.20, 1.25)), kuyruk=8 * math.sin(a))
    ekle('ger', K.poz(egil=16, kalca=0.05, ezil=0.98, bas=(0, 2, 0), ayak_r=(0.50, 0, 0), ayak_l=(-1.55, 0.95, -66), el_r=(1.30, 1.25, 2.1), el_l=(-0.85, 1.60, 2.1), kuyruk_yat=0.35, kuyruk=0.4, kulak=-14, atki_kalk=0.7), donuk=30, kuyruk=-26)
    ekle('vur', K.poz(egil=-16, kalca=0.18, ezil=1.08, bas=(0, -6, 0), ayak_r=(-0.20, 0, 0), ayak_l=(1.85, 1.20, 64), el_r=(1.00, 1.50, 2.5), el_l=(-1.10, 1.55, 2.3), kuyruk_yat=0.5, kuyruk=-0.4, kulak=-26, atki=2, atki_kalk=1.2, agiz='acik'), donuk=26, kuyruk=-22)
    for i in range(4):                                # sevinç: bize döner, zıplar
        a = 2 * math.pi * i / 4
        h = max(0.0, math.sin(a))
        ekle(f'sevinc_{i}', K.poz(kalca=0.55 * h - 0.08 * (h == 0), ezil=1.0 + 0.09 * math.sin(a), bas=(6 * math.cos(a), 6 * h, 0), ayak_l=(0.20, 0.40 * h, -14 * h), ayak_r=(-0.10, 0.40 * h, -14 * h),
                                  el_l=(0.20, 1.55, 2.5 + 0.8 * h), el_r=(0.30, 1.55, 2.5 + 0.8 * h), kuyruk=0.7 * math.sin(a + 1), kulak=-14 * h, atki=a, atki_kalk=0.4 + 0.8 * h, goz='mutlu', agiz='acik'), donuk=-58, kuyruk_boy=(1, 1, 0.9))
    ekle('uzgun', K.poz(ezil=0.93, egil=8, bas=(0, -14, 0), kulak=44, kuyruk=-0.5, kuyruk_yat=0.9, el_l=(0.42, 0.95, 0.95), el_r=(0.62, 0.90, 1.0), goz='kirp', agiz='uzgun'), donuk=-46, kuyruk_boy=(1, 1, 0.9))
    return L


def seyirciler():
    """Tribündeki sincaplar: oturan (0) ve kollarını kaldıran (1) kare."""
    L = []
    for kim, donuk in (('kahve', -96), ('krem', -84), ('gri', -90), ('zip', -98), ('top', -82)):
        for i, p in enumerate((K.poz(ezil=0.95, el_l=(0.7, 0.9, 1.1), el_r=(0.7, 0.9, 1.1), agiz='gulus'),
                               K.poz(ezil=1.05, kalca=0.1, bas=(5, 5, 0), el_l=(0.35, 1.50, 3.35), el_r=(0.35, 1.50, 3.35), kulak=-10, goz='mutlu', agiz='acik'))):
            ad = f's_{kim}_{i}'
            L.append((ad, lambda ad=ad, kim=kim, p=p, donuk=donuk: kare(ad, kim, p, donuk, kuyruk_boy=(1, 1, 0.85), boy=(62, 66), yer=(31, 60), kat=2.4, egim=6)))
    return L


# ---------------------------------------------------------------- arayüz resimleri
def hedef():
    """Kaledeki seçim halkası."""
    A = malzeme('hedefA', '#ffffff', 0.35, kaplama=0.5, isima=0.25)
    B = malzeme('hedefB', '#ff8a3c', 0.35, kaplama=0.5, isima=0.2)
    for r, t, m in ((1.75, 0.24, A), (1.05, 0.20, B)):
        boru('halka', [(r * math.cos(2 * math.pi * i / 32), 0, r * math.sin(2 * math.pi * i / 32)) for i in range(33)], [t] * 33, m, C.KOK, n=120, seg=16)
    kure('orta', (0, 0, 0), (0.36, 0.3, 0.36), A, C.KOK)
    cekim('hedef', 44, 44, 22, 22, 5, 0)


def eldiven_ikon():
    E, BN, GRI = malzeme('ei', '#ffd84a', 0.5, sss=0.1), malzeme('eb', '#ff8a3c', 0.5), malzeme('eg', '#fff6e2', 0.6)
    d = bos('d', C.KOK, (0, 0, 0), (0, -10, 0))
    kaynastir('avuc', [(0, 0, 0.0, 1.15, 0.62, 1.05), (0, 0, -0.75, 0.95, 0.60, 0.7)] + [(x, 0, z - k * 0.12, 0.34) for x, z in ((-0.84, 1.75), (-0.29, 2.10), (0.28, 2.05), (0.82, 1.65)) for k in range(0, 14)]
              + [(0.75 + 0.09 * k, 0, -0.25 + 0.11 * k, 0.37) for k in range(12)], E, d, aralik=0.045, yumusat=5)
    kaynastir('ic', [(-0.05, -0.45, 0.1, 0.72, 0.30, 0.66)], GRI, d, aralik=0.05, yumusat=3)
    boru('bant', [(0.92 * math.cos(2 * math.pi * i / 24), 0.60 * math.sin(2 * math.pi * i / 24), -1.45) for i in range(25)], [0.30] * 25, BN, d, n=60, seg=14)
    cekim('eldiven', 48, 56, 22, 32, 6, 8)


isler = [('saha', saha), ('direk', kale), ('ag', file_), ('hedef', hedef), ('eldiven', eldiven_ikon)]
isler += [(f'futbol_{i}', lambda i=i: (futbol(i), cekim(f'futbol_{i}', 24, 24, 12, 12, 7, 9))) for i in range(8)]
isler += [('top', lambda: (futbol(1), cekim('top', 24, 24, 12, 12, 7, 9)))]
for kim in ('top', 'zip'):
    isler += kaleci(kim) + vuran(kim)
isler += seyirciler()
calistir(isler)
