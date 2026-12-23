"""Kesir 2048 çizimleri: tepeden bütün pizzalar, mermer tezgâh, Pizzacı Zıp, taş fırın, dükkân (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/kesir-2048.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Pizza tam tepeden (egim 90) ve BÜTÜN çizilir; dilimi oyun keser, bu yüzden 1/4 tam çeyrektir. Üstündekiler her dilimde bulunacak
biçimde dağılır: domatesli 8 eşit dilime, mantarlı 6 eşit dilime göre.
Müşteriler burada yok: kelime-kurtarma'nın yavruları kullanılır (kitaplik.py al).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI2 = math.sin, math.cos, 2 * math.pi
M = odunc('matematik-kafe')
Y_ = odunc('bilgi-yilani')

KIREMIT = lambda: malzeme('kiremit', '#c4603a', 0.6, gurultu=0.06, gurultu_olcek=0.8)
UN = lambda: malzeme('unb', '#fff6e6', 0.7, sss=0.08)
ZEYTIN = lambda: malzeme('zeytinr', '#7c8b3b', 0.5, kaplama=0.2)
ZEYTIN2 = lambda: malzeme('zeytinr2', '#5f6b2c', 0.55)
AHSAP = lambda: malzeme('ahsapk', '#b97a48', 0.55, kaplama=0.15, gurultu=0.06, gurultu_olcek=0.5)
CEVIZ = lambda: malzeme('cevizk', '#8a5230', 0.6, gurultu=0.06, gurultu_olcek=0.5)
YAPRAK = lambda: malzeme('fesl', '#4f9a3c', 0.5, kaplama=0.2, r2='#8fc95a', aralik=(-0.6, 0.6))


def yatik(eb=None, yer=(0, 0, 0), aci=0):
    """levha'nın (x, z) çokgenini masaya yatırır: tepeden bakınca x sağ, y yukarı."""
    d = bos('yt', eb or C.KOK, yer, (0, 0, aci))
    return bos('yt2', d, (0, 0, 0), (-90, 0, 0))


def tepeden(ad, boy, kat):
    """Tam tepeden çekim: üç güneş birden üst yüze vurup rengi yakmasın, gölge tek yönden gelsin."""
    geri = isik_ayari(0.80, 0.7, 0.12, 0.72)
    cekim(ad, boy, boy, boy / 2, boy / 2, kat, 90)
    geri()


# ================================================================ pizza (tepeden)
def pizza_taban(tohum, sos, peynir, peynir2):
    rnd = random.Random(tohum)
    n = 160
    f1, f2, f3 = rnd.uniform(0, 6), rnd.uniform(0, 6), rnd.uniform(0, 6)
    kab = lambda a: 1 + 0.006 * S(5 * a + f1) + 0.005 * S(9 * a + f2)
    HM = malzeme('hamurt', '#c97a30', 0.6, r2='#eeb468', aralik=(0.2, 1.05), gurultu=0.10, gurultu_olcek=0.9, sss=0.05)
    N = [(7.0 * kab(PI2 * i / n) * COS(PI2 * i / n), 7.0 * kab(PI2 * i / n) * S(PI2 * i / n), 0.35 + 0.05 * S(11 * PI2 * i / n + f3)) for i in range(n + 1)]
    boru('kenar', N, [0.76 + 0.05 * S(7 * PI2 * i / n + f2) for i in range(n + 1)], HM, C.KOK, n=360, seg=28)
    Y_.torna('altlik', [(0.01, 0.2), (6.8, 0.2), (6.8, -0.2), (0.01, -0.2)], HM, n=80)
    Y_.torna('sos', [(0.01, 0.42), (6.40, 0.42), (6.62, 0.30)], sos, n=120, sekil=lambda x, y, z, a: (x * kab(a), y * kab(a), z))
    # peynir: kenarı akmış, yüzü hafif tümsekli
    P, H = [], 26
    for i in range(H + 1):
        P.append(i / H * 6.12)
    v, f, m = [], [], 144
    for i, r in enumerate(P):
        for j in range(m):
            a = PI2 * j / m
            q = r * (1 + (0.030 * S(8 * a + f1) + 0.022 * S(13 * a + f3) + 0.012 * S(21 * a)) * (r / 6) ** 2)
            z = 0.62 + 0.09 * S(q * 1.7 + 3 * a) * S(2 * a + f2) * min(1, r / 1.5) - 0.30 * max(0, (r / 6.12 - 0.86) / 0.14) ** 2
            v.append((q * COS(a), q * S(a), z))
    for i in range(H):
        for j in range(m):
            f.append((i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m))
    nesne('peynir', v, f, malzeme('peynir' + peynir, peynir, 0.38, kaplama=0.3, gurultu=0.07, gurultu_olcek=0.8, sss=0.08), C.KOK)
    LK = malzeme('leke' + peynir2, peynir2, 0.45, kaplama=0.2)
    for k in range(22):                                             # fırında kızarmış benekler
        a, r = rnd.uniform(0, PI2), 5.6 * math.sqrt(rnd.uniform(0.02, 1))
        kure('leke', (r * COS(a), r * S(a), 0.60), (rnd.uniform(0.25, 0.55), rnd.uniform(0.2, 0.42), 0.10), LK, C.KOK, rot=(0, 0, rnd.uniform(0, 180)), seg=20, hal=10)


def yapragi(x, y, z, boy, aci, mal=None):
    d = bos('yp', C.KOK, (x, y, z), (0, -10, aci))
    kure('yaprak', (boy / 2, 0, 0), (boy / 2, boy * 0.27, 0.13), mal or YAPRAK(), d, sekil=lambda a, b, c: (a, b * (1 - 0.5 * a * a) * (1 if a < 0 else 1 - 0.4 * a), c + 0.9 * b * b), seg=28, hal=16)
    boru('damar', [(0.05, 0, 0.06), (boy * 0.5, 0, 0.15), (boy * 0.92, 0, 0.08)], (0.035, 0.04, 0.02), malzeme('damar', '#b9dd86', 0.6), d, n=10, seg=8)


def kup(r, a):
    return r * COS(math.radians(a)), r * S(math.radians(a))


def pizza_domates():
    pizza_taban(3, malzeme('sosd', '#cf3f25', 0.4, kaplama=0.3), '#ffd056', '#f0a848')
    KB, IC, CK = malzeme('dkab', '#d2321f', 0.35, kaplama=0.5), malzeme('dic', '#f2674a', 0.35, kaplama=0.5), malzeme('dcek', '#ffc9a0', 0.4, kaplama=0.4)
    ZK = malzeme('zkara', '#3a2a3c', 0.25, kaplama=0.7)
    rnd = random.Random(8)
    for i in range(8):                                              # her 45 derecelik dilimin ortasında bir domates
        o = 45 * i + 22.5
        r = 4.55 if i % 2 else 4.15
        x, y = kup(r, o)
        b = 1.02 if i % 2 else 1.12
        Y_.torna('dom', [(0.01, 0.98), (b * 0.86, 0.98), (b, 0.90), (b * 1.02, 0.70), (b * 0.95, 0.55)], KB, yer=(x, y, 0), n=48)
        kure('domi', (x, y, 0.95), (b * 0.80, b * 0.80, 0.09), IC, C.KOK, seg=40, hal=14)
        for k in range(5):
            a = PI2 * k / 5 + i
            kure('cek', (x + b * 0.45 * COS(a), y + b * 0.45 * S(a), 1.01), (0.20, 0.13, 0.05), CK, C.KOK, rot=(0, 0, math.degrees(a)), seg=16, hal=8)
        if i % 2 == 0:                                              # zeytin halkası içte, fesleğen dışta; bir sonrakinde tersi
            zx, zy = kup(2.15, o + 3)
            boru('zh', [(zx + 0.34 * COS(PI2 * q / 16), zy + 0.34 * S(PI2 * q / 16), 0.82) for q in range(17)], [0.15] * 17, ZK, C.KOK, n=34, seg=12)
        else:
            fx, fy = kup(1.65, o + 2)
            yapragi(fx, fy, 0.86, 1.35, o + rnd.uniform(-30, 30))
    tepeden('pizza_domates', 160, 5)


def mantar_kes(x, y, boy, aci):
    """Boyuna dilimlenmiş mantar: şapka, sap, içinde koyu solungaç."""
    d = yatik(None, (x, y, 0.86), aci)
    d.scale = (boy,) * 3
    KR, KN, SL = malzeme('mkrem', '#fbeed8', 0.6, sss=0.12), malzeme('mken', '#b98a5e', 0.6), malzeme('msol', '#8f6644', 0.7)
    sap = [(1.0 * COS(math.radians(a)), 0.95 * S(math.radians(a)) + 0.1) for a in range(-12, 193, 12)]
    dis = [(p[0] * 1.10, p[1] * 1.10) for p in sap] + [(-0.62, -0.16), (-0.36, -0.12), (-0.40, -0.95), (0, -1.08), (0.40, -0.95), (0.36, -0.12), (0.62, -0.16)]
    ic = [(p[0] * 0.90, p[1] * 0.88) for p in sap] + [(-0.55, -0.04), (-0.26, -0.02), (-0.29, -0.86), (0, -0.96), (0.29, -0.86), (0.26, -0.02), (0.55, -0.04)]
    levha('mdis', dis, 0.26, KN, d, y=0.0, pah=0.08)
    levha('mic', ic, 0.26, KR, d, y=-0.07, pah=0.07)
    for s in (-1, 1):
        levha('msl', [(s * 0.30, 0.02), (s * 0.70, -0.02), (s * 0.62, 0.22), (s * 0.34, 0.26)], 0.20, SL, d, y=-0.13, pah=0.05)


def pizza_mantar():
    pizza_taban(11, malzeme('sosm', '#c4553a', 0.45, kaplama=0.3), '#ffe39a', '#e8b45c')
    BB, BB2 = malzeme('biber', '#6fae3e', 0.4, kaplama=0.4), malzeme('biber2', '#e2622f', 0.4, kaplama=0.4)
    for i in range(6):                                              # her 60 derecelik dilimde bir mantar, iki biber şeridi
        o = 60 * i + 30
        x, y = kup(4.0 if i % 2 else 4.25, o)
        mantar_kes(x, y, 1.12, o - 90 + (18 if i % 2 else -16))
        for k, (r, a, m) in enumerate(((5.0, o + 19, BB), (4.85, o - 19, BB2), (2.0, o + 6, BB2 if i % 2 else BB))):
            bx, by = kup(r, a)
            t = math.radians(a + 70 + 40 * k)
            boru('bib', [(bx - 0.62 * COS(t), by - 0.62 * S(t), 0.74), (bx + 0.16 * S(t), by - 0.16 * COS(t), 0.86), (bx + 0.62 * COS(t), by + 0.62 * S(t), 0.74)], (0.12, 0.15, 0.12), m, C.KOK, n=14, seg=12)
    tepeden('pizza_mantar', 160, 5)


def tabak():
    PR = malzeme('pors', '#fffaf1', 0.22, kaplama=0.7)
    Y_.torna('tabak', [(0.01, 0.30), (5.3, 0.30), (5.8, 0.42), (7.45, 0.98), (7.72, 0.98), (7.80, 0.84), (7.55, 0.55), (4.8, 0.0), (0.01, 0)], PR, n=120)
    tepeden('tabak', 160, 3)


def mermer_doku(ad, r, damar, olcek=0.13, guc=0.55):
    """Beyaz mermer: bükülmüş gürültünün ince bir dilimi damar olur."""
    m = malzeme(ad, r, 0.28, kaplama=0.45)
    nt = m.node_tree
    if nt.nodes.get('damar'):
        return m
    p = nt.nodes['Principled BSDF']
    g = nt.nodes.new('ShaderNodeNewGeometry')
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.name = 'damar'
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = olcek, 5, 1.6
    nt.links.new(g.outputs['Position'], n.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    e = rp.color_ramp.elements
    e[0].position, e[0].color = 0.44, renk(r)
    e[1].position, e[1].color = 0.56, renk(r)
    o = e.new(0.50)
    o.color = [a * (1 - guc) + b * guc for a, b in zip(renk(r), renk(damar))]
    nt.links.new(n.outputs[0], rp.inputs[0])
    nt.links.new(rp.outputs[0], p.inputs['Base Color'])
    return m


def mermer():
    """Tezgâh: ceviz çerçeveli mermer. Kenar payı 46 piksel; ortası esner."""
    kutu('cerceve', (0, 0, 0), (39.6, 39.6, 3.0), CEVIZ(), pah=1.3, parca=8)
    kutu('oluk', (0, 0, 0.45), (37.0, 37.0, 2.4), malzeme('oluk', '#5f3a22', 0.7), pah=0.9, parca=6)
    kutu('mermer', (0, 0, 0.8), (36.4, 36.4, 2.6), mermer_doku('mermer', '#f1e8da', '#cdbba2'), pah=0.8, parca=8)
    rnd = random.Random(4)
    UNT = malzeme('untoz', '#fffdf8', 0.95)
    for kx, ky in ((-15.6, 14.4), (15.2, -15.6), (14.8, 15.6)):       # köşelere serpilmiş un
        for _ in range(46):
            a, r = rnd.uniform(0, PI2), abs(rnd.gauss(0, 1.35))
            kure('un', (max(-17.6, min(17.6, kx + r * COS(a) * 1.5)), max(-17.6, min(17.6, ky + r * S(a))), 2.10), (rnd.uniform(0.05, 0.22),) * 2 + (0.05,), UNT, C.KOK, seg=10, hal=6)
    tepeden('mermer', 400, 2.4)


# ================================================================ Pizzacı Zıp
K.PALET['zip'].update(atki='#8c9c44', atki2='#66742e')
M.TEAL = lambda: malzeme('onlukb', '#fff3df', 0.6, sss=0.06)
M.TEAL2 = ZEYTIN
M.BEYAZ = ZEYTIN


def bandana(bas):
    """Başın üstünü saran kiremit rengi, benekli bandana; kulaklar içinden çıkar, düğümü arkada."""
    B, B2, BN = malzeme('band', '#c94f34', 0.65, sss=0.05), malzeme('band2', '#a83c25', 0.65), malzeme('bben', '#fff1da', 0.6)
    b = bos('bandana', bas, (0.05, 0, 1.02), (0, -13, 0))
    rx, rz = 1.355, 1.20
    v, f, n, h = [(0, 0, rz)], [], 72, 16
    son = math.radians(63)
    for i in range(1, h + 1):
        t = son * i / h
        v += [(rx * S(t) * COS(PI2 * j / n), rx * S(t) * S(PI2 * j / n), rz * COS(t)) for j in range(n)]
    f += [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)]
    for i in range(h - 1):
        for j in range(n):
            f.append((1 + i * n + j, 1 + (i + 1) * n + j, 1 + (i + 1) * n + (j + 1) % n, 1 + i * n + (j + 1) % n))
    nesne('kumas', v, f, B, b)
    boru('kivrim', [(rx * S(son) * COS(PI2 * j / 36), rx * S(son) * S(PI2 * j / 36), rz * COS(son)) for j in range(37)], [0.115] * 37, B2, b, n=96, seg=14)
    for t, a in ((20, 10), (40, 48), (42, -44), (44, 2), (38, 100), (40, -98), (44, 150), (42, -152)):
        t, a = math.radians(t), math.radians(a)
        kure('benek', (rx * S(t) * COS(a), rx * S(t) * S(a), rz * COS(t)), (0.15, 0.15, 0.05), BN, b, rot=(0, math.degrees(t), math.degrees(a)), seg=20, hal=10)
    a = math.radians(-118)
    dx, dy = rx * S(son) * COS(a), rx * S(son) * S(a)
    kure('dugum', (dx * 1.05, dy * 1.05, 0.52), (0.22, 0.20, 0.22), B2, b)
    for q, z in ((-0.42, -0.30), (0.10, -0.42)):
        boru('uc', [(dx * 1.05, dy * 1.05, 0.50), (dx * 1.12 + q * 0.6, dy * 1.16, 0.40 + z * 0.4), (dx * 1.1 + q * 1.3, dy * 1.20, 0.42 + z)], (0.10, 0.19, 0.24), B, b, n=14, seg=12, yassi=0.35)


def pizzaci(ad, poz, donuk=-50, ek=None, gen=(110, 104, 46, 92)):
    def f():
        kok = sincap('zip', poz, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith(('percem', 'bacak')):
                o.hide_render = True
        M.onluk(A_['govde'])
        bandana(A_['bas'])
        if ek:
            ek(A_['govde'])
        cekim(ad, *gen, 4, 8)
    return ad, f


def kurek(x0, z0, x1, z1, y0=0.75, y1=0.75):
    """Fırın küreği: iki elin arasından geçen sap, ucunda yassı ağız."""
    def f(g):
        d = Vector((x1 - x0, y1 - y0, z1 - z0)).normalized()
        a, b = Vector((x0, y0, z0)), Vector((x1, y1, z1))
        boru('sap', [a, (a + b) / 2, b], (0.115, 0.115, 0.13), AHSAP(), g, n=10, seg=14)
        kure('topuz', a, 0.18, CEVIZ(), g, seg=20, hal=12)
        u = bos('agiz', g, b + d * 1.15, (38, -math.degrees(math.asin(d.z)), math.degrees(math.atan2(d.y, d.x))))
        kure('kurek', (0, 0, 0), (1.45, 1.20, 0.12), malzeme('kurekag', '#d9a468', 0.5, kaplama=0.2, gurultu=0.05, gurultu_olcek=0.6), u, sekil=lambda x, y, z: (x, y * (1 + 0.16 * x), z), seg=48, hal=16)
    return f


def ziplar():
    P = K.kareler()
    return [pizzaci('zip_dur_0', dict(P['dur_0'], el_l=(0.62, 1.0, 1.20), el_r=(0.80, 0.85, 1.30))),
            pizzaci('zip_dur_1', dict(P['dur_2'], goz='acik', el_l=(0.62, 1.0, 1.26), el_r=(0.80, 0.85, 1.36))),
            pizzaci('zip_kurek_0', K.poz(egil=-6, bas=(0, 4, 0), el_l=(-0.10, 1.05, 1.50), el_r=(1.05, 0.80, 1.80), kuyruk=0.2, kulak=-4, goz='acik', agiz='gulus'), -28, kurek(-1.35, 1.35, 2.55, 2.10, -1.0, -0.30), (110, 104, 46, 92)),
            pizzaci('zip_kurek_1', K.poz(egil=15, bas=(0, 2, 0), ezil=1.02, ayak_l=(0.20, 0.0, 0), ayak_r=(-0.35, 0.0, 0), el_l=(0.75, 1.0, 1.55), el_r=(1.65, 0.70, 1.75), kuyruk=-0.3, kulak=-16, goz='mutlu', agiz='acik'), -28, kurek(-0.35, 1.45, 3.60, 1.85, -1.0, -0.20), (110, 104, 46, 92)),
            pizzaci('zip_kurek_2', K.poz(egil=2, bas=(0, 6, 0), el_l=(0.15, 1.05, 1.45), el_r=(1.15, 0.80, 1.95), kuyruk=0.4, kulak=-6, goz='mutlu', agiz='acik'), -28, kurek(-1.05, 1.20, 2.45, 2.75, -1.0, -0.30), (110, 104, 46, 92)),
            pizzaci('zip_sevinc_0', P['sevinc_0']), pizzaci('zip_sevinc_1', P['sevinc_1']),
            pizzaci('zip_dusun', K.poz(egil=2, bas=(9, 7, 0), el_l=(1.32, 0.22, 2.30), el_r=(0.80, 0.70, 1.20), kuyruk=-0.4, kulak=10, goz='acik', agiz='gulus'))]


# ================================================================ fırın
def firin():
    """Kubbeli taş fırın, ağzı bize açık. Dayanak: tabanının ortası. Ağzın eşiği 5.6, ortası 9.7 birim yukarıdadır."""
    SV = malzeme('siva', '#dfc09b', 0.85, gurultu=0.045, gurultu_olcek=0.35, r2='#f3dfc2', aralik=(0, 14))
    TS, TS2 = malzeme('tas1', '#c9ab8e', 0.85, gurultu=0.08, gurultu_olcek=0.4), malzeme('tas2', '#b8967a', 0.85, gurultu=0.08, gurultu_olcek=0.4)
    KR = [malzeme(f'tug{i}', r, 0.75, gurultu=0.07, gurultu_olcek=0.6) for i, r in enumerate(('#c4603a', '#d27550', '#b4512f', '#ca6a44'))]
    rnd = random.Random(12)
    # kaide: tek sıra taş (ağız Zıp'ın küreğinin boyunda), ortada odun gözü
    for x, g, m in ((-10.6, 5.0, TS), (-6.0, 3.8, TS2), (6.0, 3.8, TS), (10.6, 5.0, TS2)):
        kutu('kt', (x, 0, 2.0), (g - 0.2, 11, 4.0), m, pah=0.55, parca=6)
    kutu('goz', (0, 2, 2.0), (8.4, 9, 4.2), malzeme('gozk', '#4a2c20', 0.9), pah=0.3)
    for x, z in ((-2.55, 1.3), (0, 1.25), (2.55, 1.35), (-1.25, 3.1)):
        kure('odunk', (x, -5.2, z), (1.12, 0.5, 1.08), malzeme('kesit', '#e9c392', 0.7), C.KOK, seg=32, hal=16)
        boru('odun', [(x, -5.1, z), (x, 0, z), (x, 4, z)], (1.2, 1.2, 1.2), malzeme('kabuk', '#8a5a38', 0.9, gurultu=0.1, gurultu_olcek=1.2), C.KOK, n=6, seg=24)
        for q in (0.75, 0.38):
            boru('oh', [(x + q * COS(PI2 * k / 20), -5.66 + 0.10 * q, z + q * S(PI2 * k / 20)) for k in range(21)], [0.05] * 21, malzeme('khalka', '#c08a55', 0.8), C.KOK, n=40, seg=8)
    ALT = C.KOK
    C.KOK = bos('ust', ALT, (0, 0, -2.9))                          # kaidenin üstündekiler
    kutu('tabla', (0, -0.6, 7.25), (29.0, 13.4, 1.5), mermer_doku('tablam', '#f3ead9', '#cbb79c', 0.2, 0.4), pah=0.45, parca=6)
    # kubbe
    kure('kubbe', (0, 1.4, 7.9), (13.0, 6.4, 13.6), SV, C.KOK, sekil=lambda x, y, z: (x * (1 + 0.05 * max(0, 1 - abs(z) * 2)), y, max(z, 0)), seg=120, hal=80)
    # ağız: karanlık göz + içi sıcak ışık
    ag = [(5.3 * COS(math.radians(a)), 5.6 * S(math.radians(a))) for a in range(0, 181, 9)]
    ag = [(5.3, -2.2)] + ag + [(-5.3, -2.2)]
    levha('agiz', ag, 1.0, malzeme('agizk', '#3b1a12', 0.95, r2='#7a2f14', aralik=(3.4, -2.6), eksen='y', isima=0.12), y=-5.3, pah=0.05, yer=(0, 10.4))
    # tuğla kemer
    n = 13
    for i in range(n):
        a = math.radians(-2 + 184 * i / (n - 1))
        kutu('kem', (6.45 * COS(a), -5.5, 10.4 + 6.75 * S(a)), (2.35, 2.6, 1.52), KR[(i * 3) % 4], pah=0.28, rot=(0, -math.degrees(a), 0), parca=5)
    for s in (-1, 1):
        kutu('kem', (s * 6.45, -5.5, 8.75), (2.4, 2.6, 1.5), KR[2 if s > 0 else 1], pah=0.28, parca=5)
    kutu('esik', (0, -6.7, 8.15), (13.6, 1.9, 0.75), KR[1], pah=0.25, parca=5)
    # kubbeye serpilmiş tuğlalar
    for x, z, r in ((-9.0, 14.2, 24), (-7.4, 16.6, 18), (8.6, 15.3, -22), (9.9, 12.8, -28), (-10.8, 11.4, 32), (3.4, 19.4, -8)):
        y = 1.4 - 6.4 * math.sqrt(max(0, 1 - (x / 13.0) ** 2 - ((z - 7.9) / 13.6) ** 2))
        kutu('serp', (x, y + 0.42, z), (2.5, 1.1, 1.25), KR[rnd.randrange(4)], pah=0.3, rot=(-26 * (z - 7.9) / 13.6, r * 0.45, 34 * x / 13.0), parca=5)
    # baca
    for i in range(3):
        for k in (-1, 0, 1):
            kutu('baca', (k * 1.62 + (0.35 if i % 2 else 0), 1.6, 21.1 + 1.5 * i), (1.55, 4.0, 1.42), KR[(i + k) % 4], pah=0.22, parca=5)
    kutu('bas', (0.1, 1.6, 25.6), (6.6, 5.0, 1.0), SV, pah=0.35, parca=5)
    C.KOK = ALT
    cekim('firin', 300, 252, 150, 240, 2.5, 8)


def alev(i):
    def f():
        A1, A2, A3 = malzeme('al1', '#ff7a26', 0.6, isima=0.75, r2='#ff9b35', aralik=(0, 4)), malzeme('al2', '#ffb63c', 0.6, isima=0.9), malzeme('al3', '#ffef9a', 0.6, isima=1.0)
        D = [((-2.6, 2.9, 0.3), (0.0, 4.9, -0.4), (2.6, 3.1, 0.5)), ((-2.6, 3.6, -0.5), (0.1, 4.3, 0.5), (2.5, 3.8, -0.4)), ((-2.5, 2.5, 0.6), (-0.1, 5.2, 0.1), (2.7, 2.6, 0.1))][i]
        for k, (m, y, o) in enumerate(((A1, 0, 1.0), (A2, -1.3, 0.66), (A3, -2.4, 0.36))):
            T = []
            for x, b, eg in D:
                for q in range(12):
                    u = q / 11
                    T.append(((x + eg * u * u * 2.2) * (1 if k == 0 else 0.92), y, b * o * u + 0.75, max(0.10, 1.36 * min(1, 0.60 + 1.7 * u) * (1 - u) ** 0.8 * (o * 0.75 + 0.25))))
            kaynastir('alev', T, m, aralik=0.10, yumusat=6)
        for x, z, e in ((-2.0, 0.35, 0.25), (1.9, 0.40, -0.2)):
            boru('kor', [(x - 2.1, -3.0, z + e), (x + 2.1, -3.2, z - e)], (0.52, 0.48), malzeme('korlu', '#7a3f22', 0.9, gurultu=0.1, gurultu_olcek=1.5), C.KOK, n=8, seg=18)
        cekim(f'alev_{i}', 90, 70, 45, 64, 3, 6)
    return f'alev_{i}', f


# ================================================================ dükkân
def banko():
    """Servis bankosu: müşteri arkasında durur. Üst yüzün arka kenarı z = 0."""
    kutu('ust', (0, -1.6, -0.45), (24.6, 4.6, 1.0), AHSAP(), pah=0.35, parca=6)
    kutu('go', (0, -1.5, -5.2), (22.8, 3.2, 8.8), malzeme('bankog', '#75833a', 0.6, gurultu=0.03, gurultu_olcek=0.4), pah=0.3)
    for i in range(5):
        kutu('lt', (-9.0 + 4.5 * i, -3.25, -5.2), (4.1, 0.6, 7.4), malzeme('bankol', '#8b9947', 0.6), pah=0.25, parca=5)
    kutu('alt', (0, -3.3, -9.3), (23.4, 1.2, 1.1), CEVIZ(), pah=0.3)
    cekim('banko', 260, 120, 130, 14, 2.2, 14)


def sise(x, y, z, r1, boy, mal, tapa):
    M.dondur('sise', [(0.2, 0), (r1, 0.05), (r1 * 1.02, boy * 0.55), (r1 * 0.55, boy * 0.72), (r1 * 0.34, boy * 0.80), (r1 * 0.34, boy), (0.1, boy)], mal, yer=(x, y, z), n=32)
    M.dondur('tapa', [(0.1, 0), (r1 * 0.30, 0.02), (r1 * 0.32, boy * 0.09), (0.1, boy * 0.10)], tapa, yer=(x, y, z + boy), n=20)


def domates(x, y, z, r):
    kure('dm', (x, y, z), (r, r, r * 0.86), malzeme('dmk', '#d9432c', 0.3, kaplama=0.6), C.KOK, sekil=lambda a, b, c: (a * (1 + 0.035 * COS(5 * math.atan2(b, a))), b * (1 + 0.035 * COS(5 * math.atan2(b, a))), c - 0.10 * max(0, 1 - 6 * (a * a + b * b))), seg=48, hal=24)
    for k in range(5):
        a = PI2 * k / 5
        M.yaprak((x, y, z + r * 0.72), r * 0.75, (0, 18, math.degrees(a)), YAPRAK(), 0.35)


def dukkan():
    """Arka duvar: açık tuğla, iki yanda raflar, yerde kasa ve un çuvalı. Ortası sade (tezgâh oraya gelir). z = 0 duvarın dibi."""
    rnd = random.Random(5)
    TG = [malzeme(f'dtug{i}', r, 0.9, gurultu=0.03, gurultu_olcek=0.3) for i, r in enumerate(('#ebc9ae', '#e6c1a4', '#efd0b7', '#e2bb9d'))]
    kutu('derz', (0, 1.2, 35), (176, 1.6, 90), malzeme('derz', '#f6e3d0', 0.95), pah=0.05, parca=1)
    b, h = 7.4, 3.5
    for j in range(24):
        for i in range(-12, 13):
            x = i * b + (b / 2 if j % 2 else 0)
            kutu('tg', (x, 0.72 + rnd.uniform(-0.03, 0.03), 1.6 + j * h), (b - 0.36, 0.9, h - 0.34), TG[rnd.choice((0, 0, 1, 1, 2, 2, 3))], pah=0.26, parca=3)
    # zemin karosu
    kutu('zalt', (0, -50, -1.3), (190, 104, 1.6), malzeme('zderz', '#c98d6c', 0.8), pah=0.05, parca=1)
    for i in range(-7, 8):
        for k in range(4):
            kutu('kr', (i * 13.0 + (6.5 if k % 2 else 0), -11.0 - 21.0 * k, -0.5), (12.8, 20.6, 1.0), malzeme(('zk1', 'zk2')[(i + k) % 2], ('#d79c7b', '#dca585')[(i + k) % 2], 0.7, gurultu=0.03, gurultu_olcek=0.15), pah=0.12, parca=2)
    kutu('sup', (0, -0.6, 1.5), (176, 1.6, 3.0), malzeme('supurge', '#9aa65c', 0.6), pah=0.4)
    RF = malzeme('rafz', '#8f9c4c', 0.55, kaplama=0.15)
    YG, YG2, MT = malzeme('yag', '#b9a63a', 0.15, kaplama=0.9), malzeme('sirke', '#7a4030', 0.15, kaplama=0.9), malzeme('mantartapa', '#d2a878', 0.8)
    for s in (-1, 1):
        x0 = s * 57
        kutu('raf', (x0, -2.6, 44.0), (32, 5.4, 1.1), RF, pah=0.3)
        for x in (x0 - 12.5, x0 + 12.5):
            kutu('ayak', (x, -1.6, 42.3), (1.0, 3.0, 2.6), RF, pah=0.3)
    # sol raf: salça kavanozları, fesleğen saksısı, zeytinyağı
    for x, r in ((-70, '#d3452e'), (-65.2, '#7f8f3c'), (-60.4, '#e9b44c')):
        M.dondur('kv', [(0.2, 0), (1.95, 0.02), (2.1, 0.5), (2.1, 4.6), (1.7, 5.1), (0.2, 5.1)], malzeme('kvi' + r, r, 0.2, kaplama=0.9), yer=(x, -2.8, 44.55), n=36)
        M.dondur('kpk', [(0.2, 0), (1.95, 0.02), (1.95, 0.9), (0.2, 1.1)], malzeme('kapb', '#fff0d8', 0.5), yer=(x, -2.8, 49.6), n=36)
    M.dondur('sks', [(0.2, 0), (1.9, 0.02), (2.5, 3.4), (2.75, 3.5), (2.75, 4.3), (2.3, 4.3), (0.2, 4.0)], KIREMIT(), yer=(-53.2, -2.8, 44.55), n=40)
    for k in range(30):
        a, r, z = rnd.uniform(0, PI2), rnd.uniform(0, 2.2), rnd.uniform(48.6, 52.6)
        M.yaprak((-53.2 + r * COS(a), -2.8 + r * S(a), z), rnd.uniform(1.5, 2.2), (0, rnd.uniform(-50, 10), math.degrees(a)), YAPRAK(), 0.6)
    sise(-46.2, -2.8, 44.55, 1.35, 7.0, YG, MT)
    # sağ raf: şişeler, tabak yığını, biberlik
    sise(45.5, -2.8, 44.55, 1.35, 7.4, YG, MT)
    sise(49.6, -2.8, 44.55, 1.25, 6.4, YG2, MT)
    for i in range(6):
        M.dondur('tby', [(0.2, 0), (2.6, 0.1), (3.2, 0.42), (3.1, 0.48), (0.2, 0.3)], malzeme('pors', '#fffaf1', 0.22, kaplama=0.7) if i % 2 else malzeme('tbk', '#cf6a45', 0.35, kaplama=0.5), yer=(56.6, -2.8, 44.6 + 0.5 * i), n=44)
    for x, r in ((63.4, '#e9b44c'), (68.4, '#d3452e')):
        M.dondur('kv', [(0.2, 0), (1.95, 0.02), (2.1, 0.5), (2.1, 4.6), (1.7, 5.1), (0.2, 5.1)], malzeme('kvi' + r, r, 0.2, kaplama=0.9), yer=(x, -2.8, 44.55), n=36)
        M.dondur('kpk', [(0.2, 0), (1.95, 0.02), (1.95, 0.9), (0.2, 1.1)], malzeme('kapb', '#fff0d8', 0.5), yer=(x, -2.8, 49.6), n=36)
    # sarımsak örgüleri rafların altında
    SR = malzeme('sarim', '#fff7ea', 0.6, sss=0.15, r2='#e9d3dd', aralik=(-1, 1))
    for x in (-43.6, 71.4):
        boru('ip', [(x, -1.4, 41), (x + 0.2, -1.5, 34), (x, -1.4, 27)], (0.22, 0.2, 0.16), malzeme('ip', '#c9ab74', 0.9), C.KOK, n=12, seg=10)
        for k in range(8):
            q = -1 if k % 2 else 1
            kure('ss', (x + q * 0.95, -2.2, 39.2 - 1.55 * k), (1.12, 1.05, 1.0), SR, C.KOK, rot=(0, 24 * q, 0), sekil=lambda a, b, c: (a * (1 + 0.05 * COS(6 * math.atan2(b, a))) * (1 - 0.35 * max(0, c)), b * (1 - 0.35 * max(0, c)), c * 1.15), seg=36, hal=20)
    # yerde: domates kasası (sol), un çuvalı (sağ)
    for z in (1.6, 4.3):
        for y in (-12.4, -6.0):
            kutu('ks', (-67, y, z), (17, 0.7, 2.2), AHSAP(), pah=0.2)
    for x in (-75.2, -58.8):
        kutu('kk', (x, -9.2, 3.0), (1.0, 7.4, 6.0), CEVIZ(), pah=0.2)
    for i in range(11):
        domates(-73.2 + (i % 6) * 2.5, -10.8 + (i // 6) * 3.0, 5.7 + 0.5 * (i // 6), 1.55)
    kaynastir('cuval', [(66, -9, 4.2, 5.2, 4.2, 4.6), (66, -9, 8.6, 4.6, 3.8, 3.4), (62.6, -9, 2.4, 2.4, 3, 2.4), (69.4, -9, 2.4, 2.4, 3, 2.4), (66, -9, 11.6, 3.0, 2.6, 1.4)], malzeme('cuval', '#efdcb8', 0.95, gurultu=0.05, gurultu_olcek=0.5), aralik=0.24, yumusat=5)
    boru('cip', [(66 + 2.9 * COS(PI2 * k / 24), -9 + 2.5 * S(PI2 * k / 24), 11.3) for k in range(25)], [0.28] * 25, malzeme('ip', '#c9ab74', 0.9), C.KOK, n=60, seg=10)
    M.pozla(-0.30)
    cekim('dukkan', 1536, 864, 768, 714, 1.25, 12)
    M.pozla(0)


def tente():
    """Kiremit-beyaz çizgili tente, yatayda dikişsiz (256 piksel)."""
    n, g = 8, 3.2
    for i in range(-2, n + 2):
        x = -12.8 + (i + 0.5) * g
        m = malzeme('tk', '#cc6741', 0.7) if i % 2 == 0 else UN()
        kutu('tn', (x, -2.2, 1.0), (g + 0.02, 6.4, 0.4), m, pah=0.02, parca=1, rot=(32, 0, 0))
        kure('sk', (x, -5.0, -0.9), (g / 2, 0.34, 1.9), m, C.KOK, sekil=lambda a, b, c: (a, b, min(c, 0.25)), seg=36, hal=20)
    geri = isik_ayari(0.75, 0.8, 0.10, 0.85)
    cekim('tente', 256, 64, 128, 32, 2.5, 10)
    geri()


def kutu_(kapali):
    def f():
        KT, KT2 = malzeme('karton', '#e8c795', 0.85, gurultu=0.03), malzeme('karton2', '#d3a96f', 0.85)
        if kapali:
            kutu('kt', (0, 0, 0.75), (7.4, 7.0, 1.4), KT2, pah=0.14)
            kutu('kp', (0, 0, 1.55), (7.6, 7.2, 0.35), KT, pah=0.12)
            d = bos('dm', C.KOK, (0, 0, 1.76))
            Y_.torna('dg', [(0.01, 0.03), (2.2, 0.03), (2.3, 0)], KIREMIT(), d, n=48)
            Y_.torna('dg2', [(0.01, 0.06), (1.75, 0.06), (1.8, 0)], malzeme('dgp', '#ffd97c', 0.6), d, n=48)
            for a in range(3):
                kure('dgs', kup(0.95, 120 * a + 30) + (0.08,), (0.42, 0.42, 0.05), KIREMIT(), d, seg=20, hal=8)
        else:
            kutu('tb', (0, 0, 0.12), (7.4, 7.0, 0.24), KT2, pah=0.08)
            for x, y, a, b in ((-3.6, 0, 0.24, 7.0), (3.6, 0, 0.24, 7.0), (0, -3.4, 7.4, 0.24), (0, 3.4, 7.4, 0.24)):
                kutu('ky', (x, y, 0.75), (a, b, 1.4), KT, pah=0.08)
            kutu('kp', (0, 5.0, 4.1), (7.6, 0.3, 7.0), KT, pah=0.1, rot=(-24, 0, 0))
        geri = isik_ayari(0.78, 0.8, 0.15, 0.85)
        cekim(f'kutu_{kapali}', 100, 100, 50, 74, 3, 32)
        geri()
    return f'kutu_{kapali}', f


# ================================================================ küçükler
def zeytin():
    g = bos('g', C.KOK, (0, 0, 0), (0, -28, 0))
    kure('z', (0, 0, 0), (1.16, 0.95, 0.94), malzeme('zy', '#76883a', 0.2, kaplama=0.9, r2='#a9bb55', aralik=(-0.9, 0.9)), g, sekil=lambda x, y, z: (x, y * (1 - 0.06 * x), z * (1 - 0.06 * x)), seg=64, hal=40)
    kure('b', (1.02, -0.22, 0.05), (0.20, 0.36, 0.38), malzeme('zb', '#d9432c', 0.4, kaplama=0.4), g, seg=28, hal=18)
    kure('p', (-0.35, -0.72, 0.52), (0.30, 0.08, 0.14), malzeme('parl', '#fdffe8', 0.2, isima=0.7), g, rot=(-38, 18, 0), seg=18, hal=10)
    cekim('zeytin', 28, 28, 14, 14, 5, 10)


def feslegen():
    for a, b in ((-62, 1.7), (-4, 1.9), (-124, 1.6)):
        d = bos('fd', C.KOK, (0, 0, -0.7), (0, a, 0))
        kure('f', (b / 2, 0, 0), (b / 2, 0.16, b * 0.30), YAPRAK(), d, sekil=lambda x, y, z: (x, y + 0.5 * z * z, z * (1 - 0.5 * x * x) * (1 if x < 0 else 1 - 0.4 * x)), seg=28, hal=16)
    cekim('feslegen', 40, 40, 20, 20, 3, 10)


def un_(i):
    def f():
        rnd = random.Random(30 + i)
        r0 = (0.5, 1.05, 1.55)[i]
        T = [(r0 * COS(PI2 * k / 9 + i) * rnd.uniform(0.85, 1.1), rnd.uniform(-0.2, 0.2), r0 * S(PI2 * k / 9 + i) * rnd.uniform(0.7, 1.0), (0.62, 0.50, 0.28)[i] * rnd.uniform(0.75, 1.2)) for k in range(9)]
        if i == 0:
            T.append((0, 0, 0, 0.7))
        kaynastir('un', T, malzeme('unp', '#ffffff', 0.95, sss=0.2, isima=0.18), aralik=0.07, yumusat=5)
        cekim(f'un_{i}', 44, 44, 22, 22, 3, 10)
    return f'un_{i}', f


calistir([('firin', firin)] + [alev(i) for i in range(3)] + [('banko', banko), ('tente', tente), kutu_(0), kutu_(1), ('dukkan', dukkan),
          ('pizza_domates', pizza_domates), ('pizza_mantar', pizza_mantar), ('tabak', tabak), ('mermer', mermer)] + ziplar() +
         [('zeytin', zeytin), ('feslegen', feslegen)] + [un_(i) for i in range(3)])
