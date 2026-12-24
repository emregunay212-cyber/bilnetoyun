"""Space Waves — "Işık Rotası": mini roket ve Astronot Zıp, on varış gezegeni, yumuşak gök taşları, bulut sütunu, ışık kapısı (bkz. arac.py).

Kamera tam karşıdan bakar (egim 0-6). Engeller açık leylak ve pembe, iyi şeyler turkuaz ve bal sarısıdır: renk dili oyunun her yerinde aynıdır.
kaya_*: resmin yarıçapı 36 piksel, çarpma yarıçapına oranlanıp çizilir. sutun_govde dikeyde 80 pikselde bir dikişsiz yinelenir, sutun_uc onun üstüne oturur
(üstten inen sütun dikey aynadan). kapi_* ve halka_*: arka yarı roketin arkasına, ön yarı önüne çizilir, roket içinden geçer.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K, odunc  # noqa: E402

D = odunc('bilim-dedektifi')                   # torna, halka, cam, kraterli, seritli, damla, yamalar
S, COS, PI2 = math.sin, math.cos, 2 * math.pi
m_ = malzeme

KREM = lambda: m_('swkrem', '#fff6e6', 0.32, kaplama=0.6, r2='#f1e3cf', aralik=(1.6, -2.2), isima=0.06)
TURUNCU = lambda: m_('swtur', '#ff8a33', 0.3, kaplama=0.7, isima=0.06)
TURK = lambda: m_('swturk', '#3fd4cf', 0.25, kaplama=0.6, isima=0.30)
KOYU = lambda: m_('swkoyu', '#4a4378', 0.4, kaplama=0.4)
BAL = lambda: m_('swbal', '#ffd25e', 0.25, kaplama=0.7, isima=0.35)
PARLAK = lambda: m_('swparlak', '#ffffff', 0.2, isima=1.0)


# ---------------------------------------------------------------- mini roket
def pilot(goz, agiz, kulak, bas):
    """Kokpitteki Zıp: yalnız başı ve omzu görünür."""
    kok = sincap('zip', K.poz(goz=goz, agiz=agiz, kulak=kulak, bas=bas), -46)
    kok.scale = (1.14,) * 3
    kok.location = (0.0, 0, -2.10)
    for o in kok.children_recursive:
        ad = o.name.split('.')[0]
        if ad.startswith(('kuyruk', 'ayak', 'bacak', 'kol', 'el_', 'atkiuc', 'dugum')):
            o.hide_render = True
        if ad == 'kulak':
            o.scale = (0.74,) * 3
    return kok


def roket(ad, goz='acik', agiz='gulus', kulak=-24, bas=(0, 3, 0)):
    def f():
        g = bos('roket', C.KOK, (0, 0, -1.0))
        yat = bos('yat', g, (0, 0, 0), (0, 90, 0))                 # torna z boyunca döner: burun +x'e yatırılır
        D.torna('govde', [(1.00, -3.3), (1.50, -2.7), (1.88, -1.3), (1.94, 0.1), (1.74, 1.5), (1.28, 2.6), (1.16, 2.8)], KREM(), yat, sik=6, n=80)
        D.torna('burun', [(1.22, 2.66), (1.06, 3.2), (0.70, 3.8), (0.26, 4.2), (0.0, 4.28)], TURUNCU(), yat, sik=6, n=70)
        D.torna('serit', [(1.62, -2.35), (1.80, -2.33), (1.95, -1.78), (1.80, -1.74)], TURK(), yat, n=80)
        D.torna('motor', [(0.74, -4.15), (1.06, -4.05), (1.10, -3.4), (1.02, -3.1), (0, -3.1)], KOYU(), yat, n=50)
        # kanatlar: üstte, altta ve bize bakan yanda
        for z0, s in ((1.15, 1), (-1.15, -1)):
            levha('kanat', [(-1.5, z0), (-2.3, z0 + 0.5 * s), (-3.5, z0 + 1.45 * s), (-4.4, z0 + 1.55 * s), (-4.1, z0 + 0.6 * s), (-3.3, z0 - 0.3 * s)][::s], 0.42, TURUNCU(), g, pah=0.16)
        k = bos('yankanat', g, (-2.25, -1.6, -0.35), (64, 0, 0))
        levha('kanat', [(1.0, 0.1), (0.2, 0.75), (-1.2, 1.35), (-2.0, 1.35), (-1.6, 0.4), (-0.9, -0.1)], 0.38, TURUNCU(), k, pah=0.15)
        # yan pencere yerine yıldız arması
        a = bos('arma', g, (1.45, -1.74, -0.42), (0, 0, 14))
        D.torna('cer', [(0, 0), (0.60, 0), (0.56, 0.16), (0, 0.16)], TURK(), a, rot=(90, 0, 0), n=40)
        levha('yildiz', D.yildiz_p(0.44, 0.5), 0.14, KREM(), a, y=-0.18, pah=0.04)
        if goz:
            pilot(goz, agiz, kulak, bas)
        else:                                                     # inişte Zıp dışarıdadır: boş kokpit, yalnız minder
            kure('minder', (0.0, 0, 0.52), (1.42, 1.26, 0.42), TURK(), C.KOK, seg=50, hal=30)
            kure('sirt', (-1.05, 0, 1.05), (0.42, 1.0, 0.95), TURK(), C.KOK, seg=40, hal=26)
        # kokpit ağzı ve cam kubbe
        D.halka('agiz', 2.02, 0.26, TURUNCU(), C.KOK, yer=(0.0, 0, 0.46), rot=(90, 0, 0), rz=1.52, n=90)
        kure('kubbe', (0.0, 0, 0.66), (2.10, 1.86, 2.86), D.cam('swkubbe', '#c9f6ff', 0.05, 0.62), C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.10)), seg=80, hal=60)
        kure('par', (-1.12, -1.36, 2.05), (0.17, 0.06, 0.55), PARLAK(), C.KOK, rot=(0, 26, 0), seg=20, hal=14)
        cekim(ad, 100, 84, 50, 46, 4, 4)
    return ad, f


def alev(i):
    def f():
        q = (1.0, 1.18, 0.88)[i]
        for boy, r, m in ((3.6 * q, 1.02, m_('alev1', '#ff8a33', 0.5, isima=0.8, r2='#ffb54a', eksen='x', aralik=(-3.6, 0.2))), (2.35 * q, 0.68, m_('alev2', '#ffd25e', 0.5, isima=0.95)), (1.25 * q, 0.38, m_('alev3', '#fff6d8', 0.5, isima=1.1))):
            y = {1.02: 0, 0.68: -0.7, 0.38: -1.3}[r]
            boru('alev', [(0.1, y, 0), (-boy * 0.35, y, 0.10 * (i - 1)), (-boy * 0.72, y, -0.10 * (i - 1)), (-boy, y, 0.12 * (i - 1))], (r * 0.82, r, r * 0.55, 0.05), m, C.KOK, n=40, seg=30)
        cekim(f'alev_{i}', 60, 32, 50, 16, 3.2, 0)
    return f'alev_{i}', f


# ---------------------------------------------------------------- Astronot Zıp
def astronot(ad, p, donuk=-52):
    def f():
        p['kuyruk_yat'] = 0.95                                    # kuyruk geriye yatar: krem ucu başlığın arkasında kalmasın
        kok = sincap('zip', p, donuk)
        kok.scale = (K.BOY * 1.4,) * 3
        TUL = m_('tulum', '#fffaf0', 0.6, sss=0.08, r2='#e9e3f2', aralik=(1.2, -1.4), isima=0.05)
        TURM = m_('tulumt', '#ff8a33', 0.45, kaplama=0.4)
        P = {}
        for o in kok.children_recursive:
            a = o.name.split('.')[0]
            P[a] = o
            if a in ('gövde', 'karin') or a.startswith(('kol', 'bacak')):
                o.data.materials[0] = TUL
            elif a.startswith(('ayak', 'el_')):
                o.data.materials[0] = TURM
            elif a in ('atki', 'atkiuc', 'dugum'):
                o.hide_render = True
        gov, bas = P['govde'], P['bas']
        boru('kemer', [(1.03 * COS(PI2 * i / 24), 0.95 * S(PI2 * i / 24), 1.02) for i in range(25)], [0.13] * 25, TURM, gov, n=80, seg=12)
        k = bos('panel', gov, (0.92, 0, 1.58), (0, -12, 0))
        kutu('panel', (0, 0, 0), (0.22, 0.78, 0.50), m_('panelm', '#6d63a8', 0.4, kaplama=0.5), k, pah=0.08)
        for j, r in enumerate((TURK(), BAL(), TURM)):
            kure('dugme', (0.13, -0.22 + 0.22 * j, 0.0), (0.06, 0.09, 0.09), r, k, seg=18, hal=12)
        kutu('canta', (-1.02, 0, 1.62), (0.62, 1.25, 1.30), m_('cantam', '#cfc7ea', 0.45, kaplama=0.4), gov, pah=0.22)
        boru('yaka', [(0.06 + 0.98 * COS(PI2 * i / 24), 0.98 * S(PI2 * i / 24), 2.14) for i in range(25)], [0.19] * 25, TURM, gov, n=80, seg=14)
        kure('baslik', (0.02, 0, 1.52), (2.02, 1.98, 2.02), D.cam('swbaslik', '#c9f6ff', 0.03, 0.50), bas, seg=80, hal=60)
        kure('par', (1.02, -0.98, 2.90), (0.10, 0.34, 0.20), PARLAK(), bas, rot=(38, -30, -44), seg=20, hal=14)
        cekim(ad, 116, 100, 66, 92, 3, 8)
    return ad, f


# ---------------------------------------------------------------- gezegenler
R = 12.2


def kusak(ad, renkler, dalga=0.0, olcek=0.16, puruz=0.6, isima=0.10, aralik=None, egri_=1.0):
    """Yatay renk kuşakları; dalga: kuşakların kıvrımı (gürültü z'yi kaydırır)."""
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = D.seritli(ad, renkler, aralik=aralik or (-R * 0.92, R * 0.92), puruz=puruz, kaplama=0.15, isima=isima)
    if dalga:
        nt = m.node_tree
        xyz = next(n for n in nt.nodes if n.type == 'SEPXYZ')
        es = next(n for n in nt.nodes if n.type == 'MAP_RANGE')
        tc = next(n for n in nt.nodes if n.type == 'TEX_COORD')
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = olcek, 2
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1, 1, 2.6 * egri_)
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        nt.links.new(mp.outputs[0], n.inputs['Vector'])
        c = nt.nodes.new('ShaderNodeMath')
        c.operation = 'MULTIPLY_ADD'
        c.inputs[1].default_value = dalga * 2
        nt.links.new(n.outputs[0], c.inputs[0])
        nt.links.new(xyz.outputs[2], c.inputs[2])
        ck = nt.nodes.new('ShaderNodeMath')
        ck.operation = 'SUBTRACT'
        ck.inputs[1].default_value = dalga
        nt.links.new(c.outputs[0], ck.inputs[0])
        nt.links.new(ck.outputs[0], es.inputs['Value'])
    return m


def krater(tohum, n, en=20, derin=0.075, yan=72):
    """Yüze dağılmış, üst üste binmeyen kraterler."""
    rnd, L = random.Random(tohum), []
    for _ in range(900):
        if len(L) == n:
            break
        a = en * (0.42 + 0.58 * rnd.random() ** 1.6)
        b, e = rnd.uniform(-yan, yan), rnd.uniform(-min(62, yan), min(66, yan))
        if all(math.hypot((b - q[0]) * COS(math.radians(e)), e - q[1]) > (a + q[2]) * 1.12 for q in L):
            L.append((b, e, a, derin * (0.55 + 0.45 * a / en)))
    return D.kraterli(1, L)


def yama(L, mal, r=R, kalin=0.10):
    D.yamalar(L, r, mal, kalin)


def g_ay():
    f = D.kraterli(1, ((-22, 28, 20, 0.085), (24, 8, 25, 0.10), (-34, -18, 17, 0.08), (6, -36, 19, 0.085), (44, 42, 14, 0.07), (4, 52, 12, 0.06), (52, -26, 13, 0.07), (-60, 14, 13, 0.07), (-8, 2, 9, 0.05), (-52, 50, 10, 0.05), (32, -52, 9, 0.05), (-20, -56, 9, 0.05)))
    kure('ay', (0, 0, 0), R, m_('ayg', '#aaa6c4', 0.9, r2='#efe9e2', aralik=(-11, 11), isima=0.08, gurultu=0.06, gurultu_olcek=0.14), C.KOK, sekil=f, seg=340, hal=240)


def g_venus():
    kure('venus', (0, 0, 0), R, kusak('venusm', ('#d98d3e', '#f3c06a', '#fbe0a2', '#f0b45c', '#fff0c8', '#f2c273', '#fbdf9f', '#dd9747'), 5.5, 0.11), C.KOK, rot=(0, 14, 0), seg=120, hal=90)


def g_merkur():
    kure('merkur', (0, 0, 0), R * 0.94, m_('merkurm', '#9a8478', 0.9, r2='#dcc7b4', aralik=(-11, 11), isima=0.08, gurultu=0.08, gurultu_olcek=0.16), C.KOK, sekil=krater(11, 26, 15, 0.07), seg=340, hal=240)


def g_mars():
    kure('mars', (0, 0, 0), R, m_('marsm', '#b94a2c', 0.85, r2='#f0915a', aralik=(-11, 11), isima=0.09, gurultu=0.10, gurultu_olcek=0.12), C.KOK, sekil=krater(4, 9, 15, 0.055), seg=340, hal=240)
    KM = m_('marsk', '#a53f29', 0.9, isima=0.05)
    yama([(-40, -6, .17), (-28, -12, .20), (-14, -10, .16), (-2, -16, .13), (34, 24, .13), (46, 20, .16), (58, 26, .12)], KM, R * 1.002, 0.03)
    yama([(-30, 74, .22), (0, 76, .24), (30, 74, .22), (0, 84, .24), (0, -80, .16), (30, -78, .13), (-30, -78, .13)], m_('buzul', '#ffffff', 0.6, isima=0.15), R * 1.004, 0.05)


def g_ceres():
    kure('ceres', (0, 0, 0), R * 0.9, m_('ceresm', '#6f7596', 0.9, r2='#b7bfd6', aralik=(-11, 11), isima=0.08, gurultu=0.08, gurultu_olcek=0.18), C.KOK, sekil=krater(23, 20, 19, 0.085), seg=340, hal=240)
    yama([(8, 18, .055), (13, 16, .035), (5, 22, .03)], m_('buzul', '#ffffff', 0.6, isima=0.6), R * 0.885, 0.10)


def g_jupiter():
    g = bos('g', C.KOK, (0, 0, 0), (0, -7, 0))
    kure('jupiter', (0, 0, 0), (R, R, R * 0.95), kusak('jupm', ('#b98a68', '#e9cfae', '#c98a5c', '#fbead0', '#e3b98c', '#fff2dc', '#c67f52', '#f3d6b0', '#d9a578', '#f8e6cb', '#b48a70'), 1.7, 0.16), g, seg=130, hal=100)
    for r, m, y in ((3.0, m_('leke1', '#e7a57c', 0.7, isima=0.1), 0.0), (2.5, m_('leke2', '#d9653f', 0.6, isima=0.12), -0.12), (1.5, m_('leke3', '#ea8a5e', 0.6, isima=0.12), -0.22)):
        b, e = math.radians(24), math.radians(-22)
        c = Vector((S(b) * COS(e), -COS(b) * COS(e), S(e) * 0.95))
        o = kure('leke', c * (R * 0.992 - y), (r * 1.35, r * 0.78, 0.16), m, g, seg=44, hal=20)
        o.rotation_euler = c.to_track_quat('Z', 'Y').to_euler()


def g_saturn():
    g = bos('g', C.KOK, (0, 0, 0), (-15, -16, 0))
    kure('s', (0, 0, 0), (8.7, 8.7, 8.1), kusak('satm', ('#c98a44', '#eec079', '#dca35a', '#ffe3ac', '#eebc74', '#fbdc9c', '#d39a52'), 0.5, 0.2, aralik=(-7.8, 7.8)), g, seg=110, hal=80)
    for r0, r1, m in ((11.0, 13.0, m_('shal1', '#b98a5e', 0.6, isima=0.10)), (13.25, 16.1, m_('shal2', '#f6dcae', 0.6, isima=0.14)), (16.5, 17.7, m_('shal3', '#d3ab78', 0.6, isima=0.10))):
        D.torna('halka', [(r0, 0), (r0, 0.22), (r1, 0.22), (r1, 0), (r0, 0)], m, g, n=170)


def g_uranus():
    g = bos('g', C.KOK, (0, 0, 0), (0, 74, 0))
    kure('uranus', (0, 0, 0), R * 0.88, kusak('uram', ('#57bfc9', '#8fe2e4', '#b9f3f0', '#93e4e6', '#6ccdd6'), 0.8, 0.12), g, seg=110, hal=80)
    h = bos('h', g, (0, 0, 0), (14, 0, 0))
    D.torna('halka', [(14.0, 0), (14.0, 0.16), (14.7, 0.16), (14.7, 0), (14.0, 0)], m_('urahal', '#d8fbff', 0.5, isima=0.25), h, n=170)


def g_neptun():
    kure('neptun', (0, 0, 0), R, kusak('nepm', ('#2747b8', '#3f6fe0', '#5a95f4', '#3a68dc', '#6fb0ff', '#3f73e4', '#2a4cc0'), 2.2, 0.12), C.KOK, rot=(0, 18, 0), seg=120, hal=90)
    b, e = math.radians(-18), math.radians(-10)
    c = Vector((S(b) * COS(e), -COS(b) * COS(e), S(e)))
    o = kure('leke', c * R * 0.995, (2.9, 1.5, 0.10), m_('nepl', '#223b9c', 0.6, isima=0.06), C.KOK, seg=40, hal=20)
    o.rotation_euler = c.to_track_quat('Z', 'Y').to_euler()
    BL = m_('nepb', '#eaf4ff', 0.8, isima=0.25)
    for bb, ee, w in ((-14, -20, 1.0), (30, 26, 1.2), (12, 36, 0.8), (38, -34, 0.9)):
        for k in range(3):
            b, e = math.radians(bb + (k - 1) * 9 * w), math.radians(ee + (1.6 if k == 1 else 0))
            c = Vector((S(b) * COS(e), -COS(b) * COS(e), S(e)))
            o = kure('bl', c * R * 1.0, ((2.0 if k == 1 else 1.4) * w, 0.42 * w, 0.14), BL, C.KOK, seg=24, hal=12)
            o.rotation_euler = c.to_track_quat('Z', 'Y').to_euler()


def g_pluton():
    kure('pluton', (0, 0, 0), R * 0.86, m_('plum', '#8a6750', 0.9, r2='#d8b698', aralik=(-10, 10), isima=0.08, gurultu=0.10, gurultu_olcek=0.13), C.KOK, sekil=krater(31, 11, 11, 0.045), seg=340, hal=240)
    KA = m_('plukalp', '#fff1dc', 0.7, isima=0.16)              # gerçek Plüton'daki açık renkli kalp biçimli ova
    yama([(-14, 6, .27), (12, 6, .27), (-12, -3, .24), (10, -3, .24), (-1, -6, .26), (-6, -14, .20), (5, -14, .20), (0, -21, .15), (0, -27, .09), (-1, 3, .20)], KA, R * 0.855, 0.06)


GEZEGEN = dict(ay=g_ay, venus=g_venus, merkur=g_merkur, mars=g_mars, ceres=g_ceres, jupiter=g_jupiter, saturn=g_saturn, uranus=g_uranus, neptun=g_neptun, pluton=g_pluton)


def gezegen(ad, kucuk):
    def f():
        GEZEGEN[ad]()
        g, y = (376, 236) if ad == 'saturn' else (316, 316) if ad == 'uranus' else (260, 260)
        geri = isik_ayari(ana=0.95, dolgu=0.9, arka=0.8)
        cekim(('m_' if kucuk else 'g_') + ad, g, y, g / 2, y / 2, 0.52 if kucuk else 2.6, 0)
        geri()
    return ('m_' if kucuk else 'g_') + ad, f


# ---------------------------------------------------------------- engeller
def engel_mal(i):
    return m_('engel%d' % i, ('#a987da', '#d987ad')[i], 0.62, sss=0.10, r2=('#dcc6fb', '#ffc6dc')[i], aralik=(-3.2, 3.2), isima=0.14)


def kaya(i):
    def f():
        rnd = random.Random(40 + i)
        kr = krater(60 + i, (6, 7, 5, 8)[i], 24, 0.085, 50)
        F = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized(), rnd.uniform(0.05, 0.13), rnd.uniform(0, 6)) for _ in range(5)]

        def bicim(x, y, z):
            p = Vector((x, y, z))
            q = 1 + sum(a * S(2.3 * p.dot(d) + faz) for d, a, faz in F) * 0.75
            a = kr(x, y, z)
            return (a[0] * q, a[1] * q, a[2] * q)
        kure('kaya', (0, 0, 0), 3.5, engel_mal(i % 2), C.KOK, sekil=bicim, seg=240, hal=170)
        cekim(f'kaya_{i}', 90, 90, 45, 45, 3, 4)
    return f'kaya_{i}', f


SUTUN = [(0.0, 0.0, 0.0, 3.55), (-1.5, -0.6, 1.9, 2.35), (1.6, -0.5, 2.5, 2.45), (0.1, -0.2, 4.0, 3.45), (1.5, -0.7, 5.7, 2.3), (-1.6, -0.6, 6.2, 2.45)]


def sutun(uc):
    """Kabarık yıldız bulutu; z = 0 dikişinde hep aynı büyük küre durur, gövde ve uç birbirine oturur."""
    def f():
        M = m_('sutunm', '#b594e6', 0.75, sss=0.12, r2='#e2cffd', eksen='x', aralik=(2.6, -3.4), isima=0.16)
        T = [(x, y, z + 8 * k, r) for k in range(-3, 0 if uc else 4) for x, y, z, r in SUTUN]
        if uc:
            T += [SUTUN[0], (-1.5, -0.6, 1.9, 2.35), (1.6, -0.5, 2.5, 2.45), (0.1, -0.2, 4.0, 3.3), (-1.15, -0.4, 5.7, 2.35), (1.25, -0.3, 6.1, 2.25), (0.0, -0.2, 7.2, 2.35)]
        o = kaynastir('sutun', T, M, aralik=0.125, yumusat=5, seg=36, hal=24)
        if uc:
            o.location.z = -9.6                              # dayanak ucun tepesidir; dikiş 96 piksel aşağıda
            cekim('sutun_uc', 96, 100, 48, 4, 3, 0)
        else:
            cekim('sutun_govde', 96, 80, 48, 0, 3, 0)
    return 'sutun_uc' if uc else 'sutun_govde', f


# ---------------------------------------------------------------- kapı, halka, ışık
def yarim(ad, r, rz, kalin, on, kapi, gen, yuk, kat):
    def f():
        a0, a1 = (90, 270) if on else (-90, 90)
        g = bos('g', C.KOK, (0, 0, 0), (0, 0, 60))
        if kapi:
            D.halka('dis', r, kalin, KREM(), g, rz=rz, a0=a0, a1=a1, n=110, seg=26)
            D.halka('ic', r - kalin * 0.98, kalin * 0.34, m_('kapiisik', '#7fece6', 0.3, isima=0.75), g, rz=rz - kalin * 0.98, a0=a0, a1=a1, n=110, seg=14)
            for i in range(12):
                a = math.radians(i * 30 + 15)
                if (COS(a) < 0) == on:
                    k = bos('k', g, (r * COS(a), 0, rz * S(a)), (0, -math.degrees(a), 0))
                    kure('bilezik', (0, 0, 0), (kalin * 1.16, kalin * 1.16, kalin * 0.50), TURUNCU() if i % 3 == 1 else KOYU(), k, seg=36, hal=22)
            for i in range(12):                                  # her bölmede bir lamba: kapının yüzüne bakar
                a = math.radians(i * 30)
                if (COS(a) < -0.05) == on and abs(COS(a)) > 0.05:
                    kure('lamba', (r * COS(a), -kalin * 0.94, rz * S(a)), (0.74, 0.50, 0.74), m_('kapilamba', '#ffe39a', 0.25, kaplama=0.8, isima=0.7), g, seg=26, hal=18)
        else:
            D.halka('dis', r, kalin, BAL(), g, rz=rz, a0=a0, a1=a1, n=90, seg=20)
        cekim(ad, gen, yuk, gen / 2, yuk / 2, kat, 0)
    return ad, f


def isik():
    kure('isik', (0, 0, 0), 1.22, m_('isikm', '#ffc23d', 0.25, kaplama=0.8, r2='#fff0a8', aralik=(-1.1, 1.0), isima=0.65), C.KOK, seg=48, hal=32)
    levha('yildiz', D.yildiz_p(0.72, 0.52), 0.3, m_('isikyil', '#fffbe6', 0.4, isima=0.9), C.KOK, y=-1.12, pah=0.08)
    cekim('isik', 32, 32, 16, 16, 3.2, 0)


# ---------------------------------------------------------------- arayüz ikonları
def yakit(dolu):
    def f():
        m = m_('yakitd', '#ff9a2e', 0.2, kaplama=0.9, r2='#ffe07a', aralik=(-1.4, 1.5), isima=0.45) if dolu else m_('yakitb', '#6b5fa8', 0.5, r2='#8478c4', aralik=(-1.4, 1.5), isima=0.10)
        D.torna('damla', [(0, -1.42), (0.62, -1.30), (1.12, -0.84), (1.24, -0.25), (0.98, 0.42), (0.52, 1.05), (0.18, 1.52), (0.0, 1.72)], m, sik=7, n=60)
        if dolu:
            kure('par', (-0.48, -1.05, -0.05), (0.18, 0.08, 0.34), PARLAK(), C.KOK, rot=(0, 14, 0), seg=18, hal=12)
        cekim('yakit_dolu' if dolu else 'yakit_bos', 40, 40, 20, 21, 4, 0)
    return 'yakit_dolu' if dolu else 'yakit_bos', f


def kalkan(dolu):
    def cizgi(o):
        P = [(-1.35, 1.18), (-0.70, 1.22), (0, 1.52), (0.70, 1.22), (1.35, 1.18), (1.36, 0.1), (1.02, -0.82), (0.45, -1.36), (0, -1.62), (-0.45, -1.36), (-1.02, -0.82), (-1.36, 0.1)]
        return [(x * o, z * o) for x, z in P]

    def f():
        levha('dis', cizgi(1.0), 0.5, KREM() if dolu else m_('kalkb', '#8478c4', 0.5, isima=0.10), C.KOK, pah=0.14)
        levha('ic', cizgi(0.76), 0.62, m_('kalkt', '#22b8b8', 0.25, kaplama=0.8, r2='#7ff3ec', aralik=(-1.2, 1.2), eksen='y', isima=0.35) if dolu else m_('kalkb2', '#5a4f96', 0.6), C.KOK, pah=0.12)
        if dolu:
            kure('par', (-0.45, -0.36, 0.50), (0.20, 0.06, 0.34), PARLAK(), C.KOK, rot=(0, 24, 0), seg=18, hal=12)
        cekim('i_kalkan' if dolu else 'i_kalkan_bos', 40, 40, 20, 20, 4, 0)
    return 'i_kalkan' if dolu else 'i_kalkan_bos', f


def i_el():
    """Dokunan astronot eldiveni: işaret parmağı yukarıda, öteki parmaklar kapalı ('DOKUN' işareti)."""
    B, T = m_('eldiven', '#f4ecdf', 0.6, sss=0.1, r2='#cfc4e6', aralik=(1.0, -1.6)), TURUNCU()
    g = bos('g', C.KOK, (0, 0, 0), (0, -16, 0))
    kure('avuc', (0.05, 0, -0.55), (1.02, 0.62, 1.0), B, g, sekil=lambda x, y, z: (x * (1 - 0.10 * z), y, z), seg=50, hal=34)
    boru('isaret', [(-0.42, -0.05, -0.1), (-0.46, -0.10, 0.9), (-0.46, -0.12, 1.72)], (0.36, 0.34, 0.31), B, g, n=20, seg=24)
    for i, (x, z) in enumerate(((0.16, 0.18), (0.62, 0.05), (0.98, -0.22))):
        boru('parmak', [(x, -0.05, z - 0.2), (x + 0.02, -0.50, z + 0.10), (x, -0.62, z - 0.42)], (0.31, 0.32, 0.27), B, g, n=16, seg=20)
    boru('bas', [(-0.75, -0.2, -0.95), (-0.55, -0.62, -0.55), (0.10, -0.86, -0.38)], (0.34, 0.33, 0.28), B, g, n=18, seg=22)
    boru('bilek', [(0.72 * COS(PI2 * i / 24) + 0.12, 0.50 * S(PI2 * i / 24), -1.50) for i in range(25)], [0.30] * 25, T, g, n=70, seg=16)
    cekim('i_el', 44, 48, 22, 26, 4, 6)


def bulutsu(i):
    """Çok yumuşak arka plan bulutu: gökten az açık, engel sanılmayacak kadar soluk."""
    def f():
        rnd = random.Random(5 + i)
        T = []
        for k in range(22):
            u = k / 21
            x = -25 + 50 * u
            T.append((x, rnd.uniform(0, 3), 4.5 * S(u * 5 + i * 2) + rnd.uniform(-3, 3), 3.2 + 5.2 * S(math.pi * u) * rnd.uniform(0.7, 1.1)))
        kaynastir('bulutsu', T, m_('bsm%d' % i, ('#463a92', '#54398c')[i], 1.0, r2=('#5b4db0', '#6d4aa6')[i], aralik=(-10, 10), isima=0.35), aralik=0.45, yumusat=8, seg=28, hal=18)
        cekim(f'bulutsu_{i}', 640, 380, 320, 190, 1, 0)
    return f'bulutsu_{i}', f


_sev = K.kareler()
ISLER = [roket('roket_0'), roket('roket_1', goz='kirp'), roket('roket_mutlu', goz='mutlu', agiz='acik', bas=(0, 8, 0)), roket('roket_saskin', agiz='acik', kulak=6, bas=(0, 10, 0)), roket('roket_bos', goz=None)]
ISLER += [alev(i) for i in range(3)]
ISLER += [astronot('zip_el', K.poz(el_l=(0.60, 2.40, 3.35), el_r=(0.62, 1.10, 1.05), bas=(-5, 4, 0), kuyruk=0.4, agiz='acik'))]
ISLER += [astronot(f'zip_sevinc_{j}', _sev[f'sevinc_{i}']) for j, i in enumerate((0, 1, 3, 4))]
ISLER += [gezegen(a, k) for k in (False, True) for a in GEZEGEN]
ISLER += [kaya(i) for i in range(4)] + [sutun(True), sutun(False)]
ISLER += [yarim('kapi_arka', 14.2, 14.2, 1.85, False, True, 200, 330, 2.2), yarim('kapi_on', 14.2, 14.2, 1.85, True, True, 200, 330, 2.2)]
ISLER += [yarim('halka_arka', 5.2, 5.2, 0.55, False, False, 74, 124, 2.6), yarim('halka_on', 5.2, 5.2, 0.55, True, False, 74, 124, 2.6), ('isik', isik)]
ISLER += [yakit(True), yakit(False), kalkan(True), kalkan(False), bulutsu(0), bulutsu(1), ('i_el', i_el)]
calistir(ISLER)
