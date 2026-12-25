"""Klavye Kâşifi (Tıkır'ın Gezi Defteri) çizimleri: gözlüklü gezgin köstebek Tıkır ve daktilosu, altı durağın manzarası
(ırmak, orman, kasaba, dağ, istasyon, liman), masa eşyası ve kitaplıkta olmayan sözcük resimleri (f_*).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/klavye-kasifi.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Tıkır +x'e bakar, kök DON kadar döner (yüzü sağa ve bize dönük). Öteki sözcük resimleri kitaplıktan hazır alındı (paket/klavye-kasifi.json).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

D = odunc('bilim-dedektifi')
torna, halka, daire = D.torna, D.halka, D.daire
S, COS, PI2 = math.sin, math.cos, 2 * math.pi
m = lambda r, puruz=0.45, kaplama=0.35, **k: malzeme('t' + r + str(k.get('r2', '')) + str(puruz) + str(k.get('isima', '')), r, puruz, kaplama=kaplama, **k)
SIYAH = lambda: malzeme('siyah', '#2b2233', 0.18, kaplama=0.8)
BEYAZ = lambda: malzeme('beyazg', '#ffffff', 0.3, isima=0.45)



def cubuk(ad, x, z, y0, y1, r, mal, eb=None, seg=24):
    """y boyunca silindir: boru()'nun kesiti tam y yönünde sıfırlanır, bu yüzden levha ile kurulur."""
    return levha(ad, daire(r, 40), abs(y1 - y0), mal, eb or C.KOK, y=(y0 + y1) / 2, pah=min(0.12, r * 0.4), yer=(x, z))


# ---------------------------------------------------------------- Tıkır
DON = -44


def poz(**k):
    """e_l / e_r: el (ileri, yan, yukarı); a_l / a_r: ayak (ileri, yukarı, eğim). l: bize yakın taraf."""
    p = dict(kalca=0.0, egil=0.0, ezil=1.0, bas=0.0, yan=0.0, a_l=(0.25, 0, 0), a_r=(-0.15, 0, 0), e_l=(1.3, 1.75, 2.1), e_r=(1.4, 1.55, 2.2),
             goz='acik', agiz='gulus', bak=(0.0, 0.0), goz_kay=0.0, masa=False, kamera=False, canta=False)
    p.update(k)
    return p


MASA = dict(masa=True, kalca=0.55, a_l=(0.9, 0.35, 0), a_r=(0.9, 0.35, 0))
POZLAR = {
    'bekle': poz(**MASA, e_l=(2.45, 1.05, 3.55), e_r=(2.45, 0.95, 3.55)),
    'kirp': poz(**MASA, e_l=(2.45, 1.05, 3.55), e_r=(2.45, 0.95, 3.55), goz='kirp', ezil=0.985),
    'yaz_0': poz(**MASA, e_l=(2.75, 0.85, 3.28), e_r=(2.35, 0.90, 4.15), bas=5, bak=(0.0, -0.10)),
    'yaz_1': poz(**MASA, e_l=(2.35, 1.10, 4.15), e_r=(2.75, 0.75, 3.28), bas=5, ezil=0.985, bak=(0.0, -0.10)),
    'gozluk': poz(**MASA, e_l=(2.18, 1.62, 4.78), e_r=(2.3, 0.95, 3.45), agiz='kucuk', bas=-4, goz_kay=0.16, bak=(0.0, 0.12)),
    'sevin': poz(**{**MASA, 'kalca': 0.8}, e_l=(0.5, 2.75, 5.6), e_r=(1.0, 2.6, 5.7), goz='mutlu', agiz='acik', ezil=1.03, bas=-5),
    'goster': poz(e_l=(1.1, 1.9, 2.0), e_r=(2.4, 2.2, 5.1), agiz='acik', canta=True, bas=-3),
    'foto': poz(e_l=(2.62, 0.95, 4.35), e_r=(2.62, 0.95, 4.35), kamera=True, goz='kirp', canta=True, bas=2),
    'yuru_0': poz(kalca=0.12, egil=5, a_l=(1.0, 0.05, 20), a_r=(-1.0, 0.12, -30), e_l=(0.35, 1.9, 2.1), e_r=(2.0, 1.5, 2.6), canta=True),
    'yuru_1': poz(kalca=0.12, egil=5, a_l=(-1.0, 0.12, -30), a_r=(1.0, 0.05, 20), e_l=(1.9, 1.7, 2.6), e_r=(0.4, 1.6, 2.1), canta=True),
}


def daktilo(eb, yer=(4.55, 0, 2.55), kagit=2.5):
    """Mercan rengi gezi daktilosu; tuşları -x'e (yazana) bakar."""
    d = bos('daktilo', eb, yer)
    G, G2 = m('#ef6a54', 0.3, 0.8, r2='#f98d73', aralik=(-0.6, 1.4)), m('#c9483a', 0.35, 0.6)
    KREM, KOYU = m('#fff4dc', 0.35, 0.6), m('#3b3550', 0.4, 0.5)
    kutu('taban', (0, 0, 0.20), (3.5, 3.7, 0.42), G2, d, pah=0.2)
    levha('yan', [(-1.65, 0.3), (1.6, 0.3), (1.6, 1.55), (0.45, 1.75), (-0.10, 1.25), (-1.65, 0.62)], 3.5, G, d, pah=0.22)
    for i in range(3):                                            # tuşlar: üç sıra, öne doğru alçalır
        for j in range(6):
            x, z = -1.42 + 0.46 * i, 0.86 + 0.19 * i
            y = (j - 2.5) * 0.50 + 0.10 * (i - 1)
            kure('tus', (x, y, z), (0.21, 0.21, 0.13), KREM, d, seg=20, hal=12)
            kure('sap', (x, y, z - 0.12), (0.10, 0.10, 0.16), KOYU, d, seg=10, hal=8)
    cubuk('merdane', 0.86, 1.92, -1.85, 1.85, 0.46, KOYU, d)
    for y in (-1, 1):
        cubuk('topuz', 0.86, 1.92, 1.85 * y, 2.35 * y, 0.36, KREM, d)
    kure('sus', (1.62, 0, 0.95), (0.10, 0.62, 0.42), KREM, d, seg=28, hal=18)          # arkasında yaprak arması
    kure('sus2', (1.70, 0, 0.95), (0.08, 0.36, 0.20), m('#46b48f', 0.4, 0.5), d, rot=(24, 0, 0), seg=24, hal=16)
    if kagit:                                                     # merdaneden çıkan, ucu geriye kıvrılan kâğıt
        P = [(0.60, 2.05), (0.72, 2.6), (1.0, 3.2 + 0.2 * (kagit - 2.5)), (1.55, 1.95 + kagit - 0.4), (2.05, 1.98 + kagit - 0.5)]
        Y = egri([Vector((x, 0, z)) for x, z in P], 24)
        v, f = [], []
        for i, q in enumerate(Y):
            for y in (-1.35, 1.35):
                v += [(q.x, y, q.z), (q.x + 0.06, y, q.z - 0.02)]
        for i in range(len(Y) - 1):
            a, b = 4 * i, 4 * (i + 1)
            f += [(a, a + 2, b + 2, b), (a + 1, b + 1, b + 3, a + 3), (a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2)]
        nesne('kagit', v, f, malzeme('kagit', '#fffdf6', 0.8, isima=0.12), d)
    return d


def masa(eb):
    T, T2 = m('#d9a066', 0.6, 0.15, r2='#e9bb84', aralik=(-0.3, 0.4)), m('#9c6638', 0.6, 0.15)
    kutu('tabla', (4.55, 0, 2.38), (5.2, 6.0, 0.36), T, eb, pah=0.15)
    for x in (2.5, 6.6):
        for y in (-2.5, 2.5):
            boru('ayak', [(x, y, 2.3), (x + (0.35 if x > 4 else -0.10), y * 1.08, 0.05)], (0.17, 0.14), T2, eb, n=6, seg=14)
    boru('bag', [(2.6, -2.5, 0.95), (6.7, -2.55, 0.95)], (0.10, 0.10), T2, eb, n=4, seg=10)


def tikir(p):
    KURK = malzeme('tkurk', '#6d4d43', 0.82, sss=0.08, r2='#94705f', aralik=(-2.2, 2.2))
    KREM = malzeme('tkrem', '#ffe6cf', 0.7, sss=0.14)
    PEMBE = malzeme('tpembe', '#ff9aa0', 0.55, sss=0.2)
    BURUN = malzeme('tburun', '#ff6f86', 0.25, kaplama=0.8)
    PATI = malzeme('tpati', '#ffc9b4', 0.6, sss=0.15)
    TIR = malzeme('ttir', '#fffaf0', 0.35, kaplama=0.4)
    SAP, SAP2, SERIT = malzeme('tsap', '#2f9d94', 0.72, r2='#48bdb0', aralik=(-0.5, 1.6)), malzeme('tsap2', '#258078', 0.75), malzeme('tserit', '#ffd45a', 0.6)
    ATKI, ATKI2 = malzeme('tatki', '#f6b22d', 0.75), malzeme('tatki2', '#e2951a', 0.75)
    CERCEVE = malzeme('tcerceve', '#e8433b', 0.2, kaplama=0.9)
    AGIZ, DIL = malzeme('tagiz', '#8d2f3b', 0.5), malzeme('tdil', '#ff8f98', 0.45)
    kok = bos('tikir', C.KOK, rot=(0, 0, DON))
    ez, yay = p['ezil'], 1 / math.sqrt(p['ezil'])
    gov = bos('gov', kok, (0, 0, p['kalca']), (0, p['egil'], 0))
    gov.scale = (yay, yay, ez)
    # tek parça, armut gövde: köstebeğin boynu olmaz
    kure('govde', (0, 0, 2.30), (1.82, 1.90, 1.80), KURK, gov, seg=60, hal=40)
    kure('karin', (0.46, 0, 2.10), (1.46, 1.42, 1.42), KREM, gov, seg=56, hal=36)
    bas = bos('bas', gov, (0.10, 0, 3.45), (p['yan'], p['bas'], 0))
    kure('kafa', (0.05, 0, 1.35), (1.98, 2.04, 1.74), KURK, bas, sekil=lambda x, y, z: (x, y * (1 + 0.07 * max(0, -z)), z), seg=72, hal=48)
    # yüz: krem ağızlık, uzun pembe burun
    kure('agizlik', (1.40, 0, 0.92), (1.10, 1.02, 0.80), KREM, bas, seg=48, hal=30)
    boru('hortum', [(1.7, 0, 1.12), (2.45, 0, 1.24), (2.86, 0, 1.40)], (0.66, 0.46, 0.34), KREM, bas, n=16, seg=26)
    kure('burun', (3.12, 0, 1.50), (0.36, 0.42, 0.34), BURUN, bas, seg=30, hal=20)
    kure('burunisik', (3.30, -0.20, 1.70), (0.07, 0.10, 0.06), BEYAZ(), bas, seg=12, hal=8)
    for y in (-1, 1):
        kure('kulak', (-0.10, 1.86 * y, 1.95), (0.30, 0.30, 0.36), KURK, bas, seg=24, hal=16)
        kure('allik', (1.48, 1.38 * y, 0.92), (0.24, 0.24, 0.20), PEMBE, bas, rot=(0, 0, 42 * y), seg=20, hal=14)
    yuz = lambda y, z: 0.05 + 1.98 * math.sqrt(max(0.0, 1 - (y / 2.04) ** 2 - ((z - 1.35) / 1.74) ** 2))
    # gözlük: iri, yuvarlak, kırmızı çerçeve; yanlışta burna kayar
    kay = p['goz_kay']
    for y in (-1, 1):
        gy, gz = 0.80 * y, 1.98
        gx = yuz(gy, gz)
        if p['goz'] == 'acik':
            kure('gozak', (gx - 0.02, gy, gz), (0.20, 0.52, 0.58), malzeme('tgozak', '#ffffff', 0.3, isima=0.35), bas, rot=(0, -10, 22 * y), seg=32, hal=22)
            kure('goz', (gx + 0.12, gy - 0.07 * y + p['bak'][0], gz + p['bak'][1]), (0.15, 0.31, 0.38), SIYAH(), bas, rot=(0, -10, 22 * y), seg=28, hal=18)
            kure('isik', (gx + 0.25, gy - 0.17, gz + 0.16 + p['bak'][1]), (0.06, 0.12, 0.13), BEYAZ(), bas, seg=14, hal=10)
        else:
            yon = 1 if p['goz'] == 'mutlu' else -0.6
            N = []
            for k in range(7):
                u = k / 3 - 1
                yy, zz = gy + 0.36 * u, gz - 0.05 + 0.28 * yon * (1 - u * u)
                N.append((yuz(yy, zz) + 0.06, yy, zz))
            boru('gz', N, (0.07, 0.10, 0.12, 0.125, 0.12, 0.10, 0.07), SIYAH(), bas, n=20, seg=12)
        cx, cz = gx + 0.30 + kay * 0.9, gz - 0.02 - kay * 1.6
        mer, yo, uz = Vector((cx, gy, cz)), Vector((-0.30 * y, 1, 0)).normalized(), Vector((-0.16, 0, 1)).normalized()
        H = [mer + yo * (0.70 * COS(PI2 * i / 32)) + uz * (0.70 * S(PI2 * i / 32)) for i in range(33)]
        boru('cerceve', H, [0.115] * 33, CERCEVE, bas, n=72, seg=14)
        boru('sap', [mer + yo * (0.70 * y), (0.75, 1.98 * y, cz + 0.05), (-0.1, 2.05 * y, 1.98)], (0.09, 0.09, 0.07), CERCEVE, bas, n=12, seg=10)
    cx = yuz(0.80, 1.98) + 0.30 + kay * 0.9
    boru('kopru', [(cx + 0.04, -0.12, 2.06 - kay * 1.6), (cx + 0.18, 0, 2.14 - kay * 1.6), (cx + 0.04, 0.12, 2.06 - kay * 1.6)], (0.10, 0.10, 0.10), CERCEVE, bas, n=10, seg=10)
    if p['agiz'] == 'acik':
        kure('agiz', (2.08, 0, 0.44), (0.34, 0.44, 0.36), AGIZ, bas, rot=(0, 30, 0), seg=28, hal=18)
        kure('dil', (2.22, 0, 0.26), (0.20, 0.29, 0.14), DIL, bas, rot=(0, 30, 0), seg=20, hal=12)
    elif p['agiz'] == 'kucuk':
        kure('agiz', (2.30, 0, 0.56), (0.12, 0.17, 0.15), AGIZ, bas, seg=20, hal=12)
    else:
        boru('gul', [(2.02, -0.56, 0.74), (2.36, -0.22, 0.52), (2.36, 0.22, 0.52), (2.02, 0.56, 0.74)], (0.055, 0.08, 0.08, 0.055), SIYAH(), bas, n=18, seg=10)
    # gezgin şapkası: yumuşak kenarlı, sarı şeritli
    sp = bos('sapka', bas, (-0.22, 0, 2.70), (0, -13, 0))
    torna('kenar', [(0.0, 0.02), (1.60, 0.10), (2.28, -0.16), (2.50, -0.42), (2.46, -0.52), (2.16, -0.32), (1.5, -0.06), (0, -0.08)], SAP2, sp, sik=5)
    torna('tepe', [(0.0, 1.42), (0.8, 1.38), (1.36, 1.12), (1.62, 0.50), (1.70, 0.0), (0, 0)], SAP, sp, sik=5)
    torna('serit', [(1.73, 0.06), (1.76, 0.10), (1.72, 0.44), (1.66, 0.46), (1.5, 0.3), (1.5, 0.06)], SERIT, sp)
    # bacaklar ve ayaklar
    for (ax, az, eg), y in ((p['a_l'], -0.82), (p['a_r'], 0.82)):
        e = bos('ay', kok, (ax, y, az), (0, -eg, 0))
        boru('bacak', [(-0.05, 0, 0.45), (-0.10, 0, 1.2)], (0.56, 0.70), KURK, e, n=8, seg=22)
        kure('ayak', (0.34, 0, 0.32), (0.94, 0.60, 0.36), PATI, e, sekil=lambda x, yy, z: (x, yy, max(z, -0.8)), seg=36, hal=24)
        for k in (-1, 0, 1):
            kure('trn', (1.16 - 0.08 * abs(k), 0.30 * k, 0.24), (0.20, 0.11, 0.11), TIR, e, seg=14, hal=10)
    # kollar: kocaman kazıcı eller
    for (ex, ey, ez_), y in ((p['e_l'], -1), (p['e_r'], 1)):
        el, om = Vector((ex, ey * y, ez_)), Vector((0.30, 1.42 * y, 3.02))
        yonu = (el - om).normalized()
        boru('kol', [om, (om + el) / 2 + Vector((-0.10, 0.22 * y, -0.14)), el], (0.50, 0.46, 0.42), KURK, gov, n=14, seg=18)
        kure('el', el + yonu * 0.18, (0.56, 0.50, 0.50), PATI, gov, seg=28, hal=20)
        yn = Vector((-yonu.y, yonu.x, 0)).normalized() if abs(yonu.z) < 0.95 else Vector((0, 1, 0))
        for k in (-1, 0, 1):
            q = el + yonu * 0.60 + yn * 0.27 * k
            boru('trn', [q, q + yonu * 0.22], (0.13, 0.05), TIR, gov, n=5, seg=10)
    # atkı (fular) + düğümü
    H = [(COS(PI2 * i / 24) * 1.62 + 0.16, S(PI2 * i / 24) * 1.66, 3.36 - 0.16 * COS(PI2 * i / 24)) for i in range(25)]
    boru('atki', H, [0.34] * 25, ATKI, gov, n=64, seg=18)
    for k in (-1, 1):
        boru('uc', [(1.72, 0.05, 3.12), (1.98, 0.28 * k, 2.82), (2.0, 0.46 * k, 2.40)], (0.16, 0.30, 0.22), ATKI2, gov, n=14, seg=14, yassi=0.6)
    kure('dugum', (1.80, 0, 3.14), (0.26, 0.32, 0.28), ATKI, gov, seg=22, hal=14)
    if p['canta']:
        CA, CA2 = malzeme('tcanta', '#c4793f', 0.6, r2='#dd9558', aralik=(-1, 1)), malzeme('tcanta2', '#8a4d22', 0.6)
        kutu('canta', (-2.0, 0, 2.75), (1.5, 2.5, 2.3), CA, gov, pah=0.5)
        kutu('kapak', (-2.05, 0, 3.55), (1.65, 2.6, 0.9), CA2, gov, pah=0.35)
        cubuk('rulo', -2.0, 4.30, -1.45, 1.45, 0.46, malzeme('trulo', '#7fb7e8', 0.7), gov)
        for y in (-1, 1):
            boru('aski', [(-1.3, 0.95 * y, 4.0), (0.6, 1.28 * y, 3.75), (1.52, 1.12 * y, 2.7), (0.6, 1.45 * y, 1.6), (-1.2, 1.0 * y, 1.9)], [0.13] * 5, CA2, gov, n=30, seg=10, yassi=1.6)
    if p['kamera']:
        k = bos('kam', gov, (2.95, 0, 4.72))
        kutu('kg', (0, 0, 0), (0.95, 1.9, 1.25), m('#3f4660', 0.35, 0.6), k, pah=0.2)
        kutu('ks', (0, 0, 0.42), (0.98, 1.92, 0.36), m('#e9edf4', 0.3, 0.7), k, pah=0.1)
        boru('mer', [(0.4, 0, -0.08), (0.95, 0, -0.08)], (0.48, 0.44), m('#2b2f45', 0.3, 0.8), k, n=6, seg=28)
        kure('cam', (1.34, 0, -0.08), (0.12, 0.34, 0.34), m('#7fd3f5', 0.08, 1.0, isima=0.25), k, seg=28, hal=18)
        kutu('flas', (0, -0.55, 0.78), (0.5, 0.55, 0.32), m('#ffe27a', 0.2, 0.8, isima=0.5), k, pah=0.08)
    if p['masa']:
        kutu('tabure', (-0.05, 0, 1.0), (1.9, 2.3, 0.36), m('#e8b04b', 0.7, 0.1), kok, pah=0.17)
        for y in (-0.9, 0.9):
            boru('tb1', [(-0.95, y, 0.05), (0.75, y, 0.95)], (0.12, 0.12), m('#9c6638', 0.6, 0.15), kok, n=4, seg=10)
            boru('tb2', [(0.85, y, 0.05), (-0.85, y, 0.95)], (0.12, 0.12), m('#9c6638', 0.6, 0.15), kok, n=4, seg=10)
        masa(kok)
        daktilo(kok)
    return kok


def tikir_cek(ad):
    def f():
        p = POZLAR[ad]
        tikir(p)
        if p['masa']:
            cekim('tikir_' + ad, 128, 118, 42, 106, 2.6, 13)
        else:
            cekim('tikir_' + ad, 92, 104, 44, 94, 2.6, 13)
    return f


def bos_masa():
    kok = bos('masa', C.KOK, rot=(0, 0, DON))
    masa(kok)
    daktilo(kok)
    kutu('tabure', (-0.05, 0, 1.0), (1.9, 2.3, 0.36), m('#e8b04b', 0.7, 0.1), kok, pah=0.17)
    for y in (-0.9, 0.9):
        boru('tb1', [(-0.95, y, 0.05), (0.75, y, 0.95)], (0.12, 0.12), m('#9c6638', 0.6, 0.15), kok, n=4, seg=10)
        boru('tb2', [(0.85, y, 0.05), (-0.85, y, 0.95)], (0.12, 0.12), m('#9c6638', 0.6, 0.15), kok, n=4, seg=10)
    cekim('masa', 128, 118, 42, 106, 2.6, 13)



# ---------------------------------------------------------------- altı durağın manzarası: 480 × 300, 11° yukarıdan; zemin z = -9
Z0 = -9.0
rs = lambda t: random.Random(t)


class yer:
    """with yer(x, y, o): hazır parçalar bu noktada, o ölçeğinde kurulur."""
    def __init__(self, x, y=0.0, o=1.0, z=Z0, don=0):
        self.a = ((x, y, z), o, don)

    def __enter__(self):
        self.eski = C.KOK
        C.KOK = bos('yer', self.eski, self.a[0], (0, 0, self.a[2]))
        C.KOK.scale = (self.a[1],) * 3
        return C.KOK

    def __exit__(self, *_):
        C.KOK = self.eski


def gokyuzu(alt, ust, gunes=None):
    D.fon(alt, ust, 95, -21, -3)
    if gunes:
        x, z, r = gunes
        kure('gunes', (x, 88, z), r, m('#ffe08a', 0.9, 0.0, isima=0.9), C.KOK, seg=40, hal=24)
        kure('hale', (x, 90, z), r * 1.35, m('#fff1c4', 0.9, 0.0, isima=0.85), C.KOK, seg=40, hal=24)


def bulutlar(P):
    B = malzeme('mbulut', '#ffffff', 0.95, isima=0.35)
    for x, z, o in P:
        kaynastir('bulut', [(x - 3.0 * o, 80, z, 1.5 * o), (x - 0.8 * o, 80, z + 0.9 * o, 2.2 * o), (x + 1.9 * o, 80, z + 0.3 * o, 1.8 * o), (x + 3.9 * o, 80, z - 0.2 * o, 1.2 * o), (x, 80, z - 0.5 * o, 3.8 * o, 1.4 * o, 0.9 * o)], B, aralik=0.16, yumusat=5)


def zemin(r1, r2, y1=40):
    M = malzeme('zem' + r1, r1, 0.95, r2=r2, eksen='y', aralik=(-26, y1), gurultu=0.05, gurultu_olcek=0.25)
    nesne('zemin', [(-60, -60, Z0), (60, -60, Z0), (60, y1, Z0), (-60, y1, Z0)], [(0, 1, 2, 3)], M, C.KOK, duz=True)


def tepe(x, y, r, b, r1, r2):
    kure('tepe', (x, y, Z0 - 0.5), (r, r * 0.5, b), malzeme('tp' + r1, r1, 0.95, r2=r2, aralik=(0, b)), C.KOK, seg=80, hal=44)


def yol(ad, P, mal, z, tasma=0.0):
    """[(x, y, yarı en)] boyunca kıvrılan şerit (ırmak, patika)."""
    N = egri([Vector((x, y, w)) for x, y, w in P], 70)
    v, f = [], []
    for q in N:
        v += [(q.x - q.z - tasma, q.y, z), (q.x + q.z + tasma, q.y, z)]
    for i in range(len(N) - 1):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    return nesne(ad, v, f, mal, C.KOK, duz=True)


def agac(x, y, o, t=0):
    R = (('#3f9a4b', '#8fd468'), ('#4aa65a', '#a9dd6e'), ('#2f8b58', '#74c777'))[t % 3]
    with yer(x, y, o):
        yaprakli(R[0], R[1], '#8a5a34', '#a87444', t)


def cam(x, y, o, kar=False, t=0):
    R = (('#1f6f56', '#4fae78'), ('#2a7d5c', '#66bd82'))[t % 2]
    with yer(x, y, o):
        cam_agaci(R[0], R[1], '#7a4c2c', 4, kar)


def cicekler(P, o=1.5):
    for i, (x, y) in enumerate(P):
        cicek(x, y, Z0, ('#ff7b8d', '#ffffff', '#ffc93f', '#b18cf0')[i % 4], o * (1 + 0.15 * (i % 3)), 0.62)


def otlar(P, r='#4aa84f'):
    for i, (x, y) in enumerate(P):
        ot(x, y, Z0, m(r, 0.85, 0.0), 1.1 + 0.3 * (i % 3), 5, rs(i))


def m_cek(ad):
    cekim('m_' + ad, 480, 300, 240, 150, 1.6, 11)


def m_irmak():
    gokyuzu('#fff0c9', '#8fd6f2', (-12, -7.0, 2.4))
    bulutlar([(13, -5.6, 1.15), (0.5, -4.0, 0.75)])
    zemin('#7ecb5f', '#c2e79a')
    for a in ((-22, 52, 17, 8.0, '#8fcfb4', '#bde6c0'), (6, 56, 20, 8.6, '#9ad4bd', '#c9ecca'), (26, 50, 15, 7, '#86c99f', '#b6e3a8'), (-8, 42, 16, 4.6, '#7cc873', '#b4e28a'), (20, 41, 15, 4.0, '#76c46c', '#aede84')):
        tepe(*a)
    P = [(1, 40, 1.2), (-4, 28, 1.7), (4, 14, 2.8), (12.5, 0, 4.4), (9.5, -14, 6.2), (15, -34, 9)]
    yol('kum', P, m('#f3dfae', 0.95, 0.0), Z0 + 0.04, 0.9)
    yol('su', P, malzeme('msu', '#2f9fd8', 0.12, kaplama=0.8, r2='#7fd6ee', eksen='y', aralik=(-24, 34)), Z0 + 0.10)
    A = m('#e9fbff', 0.4, 0.2, isima=0.3)
    for x, y, w in ((3.4, 13, 1.3), (12, 2, 1.8), (9.2, -4, 1.5), (11, -12, 2.2), (6.8, -16, 1.6), (15.4, -7, 1.3), (-2.6, 25, 0.8)):
        boru('dalga', [(x - w, y, Z0 + 0.12), (x, y + 0.5, Z0 + 0.14), (x + w, y, Z0 + 0.12)], (0.03, 0.12, 0.03), A, C.KOK, n=14, seg=8)
    # ahşap köprü
    T, T2 = m('#c98a52', 0.7, 0.1, r2='#dfa56c', aralik=(-1, 1)), m('#935e33', 0.7, 0.1)
    for i in range(13):
        u = i / 12
        x, z = -1.6 + 10.8 * u, Z0 + 0.5 + 1.9 * S(math.pi * u)
        kutu('kalas', (x, 10.5, z), (0.82, 4.2, 0.28), T, pah=0.08, rot=(0, -math.degrees(math.atan2(1.9 * math.pi * COS(math.pi * u), 10.8)), 0))
    for y in (8.5, 12.5):
        boru('korkuluk', [(-1.8 + 11.2 * u, y, Z0 + 2.3 + 1.9 * S(math.pi * u)) for u in (0, 0.25, 0.5, 0.75, 1)], [0.17] * 5, T2, C.KOK, n=30, seg=10)
        for u in (0, 0.25, 0.5, 0.75, 1):
            x = -1.8 + 11.2 * u
            boru('dikme', [(x, y, Z0 + 0.2 + 1.9 * S(math.pi * u)), (x, y, Z0 + 2.5 + 1.9 * S(math.pi * u))], (0.17, 0.17), T2, C.KOK, n=4, seg=10)
    for i, (x, y, o) in enumerate(((-20, 26, 1.05), (-14.5, 31, 0.9), (13, 33, 0.8), (22.5, 24, 1.1), (18, 30, 0.85))):
        agac(x, y, o, i)
    for i, (x, y, b) in enumerate(((4.4, -6, 1.5), (19.5, -8, 1.8), (17.5, 4, 1.2), (3.2, -11, 0.9), (0.2, 18, 0.9))):
        tas((x, y, Z0 + 0.2), (b, b * 0.8, b * 0.7), m(('#a9b4c2', '#bcc5cf')[i % 2], 0.85, 0.0), 30 + i)
    for x, y in ((20.4, -3), (21.6, -2), (22.4, -4), (2.0, -9), (0.9, -8)):          # saz
        boru('saz', [(x, y, Z0), (x + 0.2, y, Z0 + 2.4), (x + 0.1, y, Z0 + 4.2)], (0.13, 0.11, 0.08), m('#5ba84a', 0.8, 0.0), C.KOK, n=10, seg=8)
        boru('pus', [(x + 0.12, y, Z0 + 3.6), (x + 0.08, y, Z0 + 5.0)], (0.30, 0.30), m('#96603a', 0.85, 0.0), C.KOK, n=5, seg=14)
    cicekler([(-21, -4), (-19, -9), (-16.4, -2), (-22.4, 4), (-11, 3), (-8, -14), (-12, 14), (22, 10), (-3, -13.5)])
    otlar([(-18, 0), (-13, -12), (-7, 6), (-20.5, 10), (0.4, -14), (21, 14)])
    m_cek('irmak')


def m_orman():
    gokyuzu('#e8f7d4', '#a4dfe6')
    bulutlar([(4, -4.6, 0.95), (-13, -5.4, 0.7)])
    zemin('#58a84c', '#a5d683')
    for a in ((-16, 54, 20, 7.5, '#7fbf9a', '#a9d9b4'), (14, 55, 22, 8.5, '#88c6a4', '#b4e0bd')):
        tepe(*a)
    yol('patika', [(2, 40, 1.0), (-3, 28, 1.4), (4, 14, 2.2), (1, 0, 3.0), (8, -14, 4.2), (6, -34, 6)], m('#ecd3a0', 0.95, 0.0, r2='#f6e3ba', aralik=(-10, -8)), Z0 + 0.05)
    for i, (x, y, o) in enumerate(((-23, 37, 1.15), (-17, 38, 1.3), (-11, 36, 1.2), (-6, 39, 1.05), (8, 38, 1.15), (13, 36, 1.35), (19, 38, 1.2), (24, 36, 1.2))):
        cam(x, y, o, t=i)
    for i, (x, y, o) in enumerate(((-21, 23, 1.35), (-12.5, 27, 1.1), (20.5, 16, 1.45), (11.5, 24, 1.15))):
        agac(x, y, o, i)
    cam(-23.5, 8, 1.45, t=1)
    cam(23.5, 3, 1.35, t=0)
    for i, (x, y, o) in enumerate(((16.5, -4, 1.5), (-15, 12, 1.4), (20.5, -13, 1.7))):
        with yer(x, y, o):
            cali('#3c9446', '#86cc62', 5 + i, '#ff5d5d' if i % 2 == 0 else None)
    for i, (x, y, o) in enumerate(((13.2, -9, 1.0), (15.0, -11, 0.72), (-9.5, 9, 0.8), (-18.5, -2, 0.9))):      # mantarlar
        with yer(x, y, o):
            boru('sap', [(0, 0, 0), (0.08, 0, 1.0), (0, 0, 1.9)], (0.62, 0.48, 0.52), m('#fff3dc', 0.7, 0.1), C.KOK, n=10, seg=22)
            kure('sapka', (0, 0, 1.7), (1.65, 1.65, 1.25), m('#ef4b45', 0.3, 0.6, r2='#ff7a63', aralik=(-0.5, 1.2)), C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.12)), seg=44, hal=28)
            for a, b in ((-60, 40), (-100, 62), (-135, 34), (-90, 22), (-30, 55)):
                a_, b_ = math.radians(a), math.radians(b)
                kure('ben', (1.6 * COS(b_) * COS(a_), 1.6 * COS(b_) * S(a_), 1.7 + 1.2 * S(b_)), (0.26, 0.26, 0.18), m('#ffffff', 0.6, 0.1), C.KOK, seg=14, hal=10)
    with yer(-3.5, 6, 1.0):
        tomruk(1.15, 5.4, m('#8a5a34', 0.9, 0.0), m('#eccb95', 0.8, 0.0), m('#c99a5f', 0.8, 0.0), (-6.5, 0, 1.1), 18)
    cicekler([(-20, -7), (-15, -13), (-22, -13), (-9, -3), (12, 2), (22, -7), (-6, -12.5)])
    otlar([(-17, -9), (-12, -4), (9.6, 6), (18, 6), (-22, 0), (23, 9), (12.4, -14)], '#3d9647')
    m_cek('orman')


def m_kasaba():
    B = odunc('bilgi-kulesi')
    gokyuzu('#ffe9cf', '#9bdcf6')
    bulutlar([(-8.5, -3.2, 0.9), (14.6, -4.0, 0.7)])
    zemin('#8ccf6d', '#b9e294')
    tepe(-12, 56, 22, 8, '#a3d7b6', '#c9ebc6')
    tepe(16, 55, 20, 7, '#9ad2ae', '#c0e7bc')
    M = m('#f0dcb4', 0.95, 0.0, r2='#f7e8c9', aralik=(-10, -8))
    nesne('yol', [(-60, -9, Z0 + 0.05), (60, -9, Z0 + 0.05), (60, 9, Z0 + 0.05), (-60, 9, Z0 + 0.05)], [(0, 1, 2, 3)], M, C.KOK, duz=True)
    r = rs(4)
    for i in range(5):                                            # parke taşları
        for j in range(16):
            if r.random() < 0.55:
                kutu('parke', (-24 + 3.2 * j + 1.6 * (i % 2), -6.8 + 3.4 * i, Z0 + 0.08), (2.7, 2.4, 0.12), m(('#e6cd9e', '#ecd7ab')[(i + j) % 2], 0.95, 0.0), pah=0.05)
    kutu('kaldirim', (0, 9.6, Z0 + 0.2), (120, 1.0, 0.5), m('#d8c9b0', 0.9, 0.0), pah=0.15)
    kutu('kaldirim', (0, -9.6, Z0 + 0.2), (120, 1.0, 0.5), m('#d8c9b0', 0.9, 0.0), pah=0.15)
    for x, y, o, duv, dam, t in ((-20.5, 22, 1.12, '#ffd98f', '#e2604b', 0), (-12.8, 23, 1.1, '#a8dcec', '#3f7fc4', 2), (-5.2, 22, 1.05, '#ffb9a3', '#a8553f', 0), (2.6, 23, 1.18, '#fff0cf', '#3f9d86', 2), (10.6, 22, 1.12, '#c9e6a6', '#e58a2f', 0), (18.8, 23, 1.15, '#f4c3dc', '#8a5bbf', 2)):
        B.ev(x, y, Z0, o, duv, dam, t, False)
    for i, (x, y, o) in enumerate(((-24.5, 13, 0.85), (22.8, 12.5, 0.9), (6.6, 31, 1.2), (-9, 31, 1.2))):
        agac(x, y, o, i)
    G, L = m('#37506b', 0.4, 0.5), m('#fff2b8', 0.3, 0.6, isima=0.6)
    for x in (-15, 13.5):                                         # sokak lambası
        boru('direk', [(x, 10.4, Z0), (x, 10.4, Z0 + 8.2)], (0.24, 0.18), G, C.KOK, n=6, seg=14)
        kure('camm', (x, 10.4, Z0 + 8.9), (0.80, 0.80, 0.95), L, C.KOK, seg=26, hal=18)
        kure('kapak', (x, 10.4, Z0 + 9.6), (0.95, 0.95, 0.42), G, C.KOK, sekil=lambda a, b, c: (a, b, max(c, -0.1)), seg=26, hal=16)
    for x in (-20, 17.5):                                         # çiçek kutusu
        kutu('saksi', (x, -12.2, Z0 + 0.7), (5.0, 1.7, 1.5), m('#c9713f', 0.8, 0.0), pah=0.2)
        with yer(x, -12.2, 1.0, Z0 + 1.2):
            cali('#3f9a4b', '#8fd468', 3, '#ff7b8d')
        m_cek('kasaba')


def zirve(x, y, r, b, faz, alt='#6d8fc8', ust='#ffffff', z=Z0 - 1.5, kar=0.50):
    M = malzeme('zr%s%d%d' % (alt, b * 10, r * 10), alt, 0.95, r2=ust, aralik=(b * kar, b * (kar + 0.13)))
    kure('zirve', (x, y, z), (r, r * 0.6, b), M, C.KOK, sekil=lambda a, c, d: (a * (1 - 0.94 * max(0, d)) * (1 + 0.14 * COS(5 * math.atan2(c, a) + faz) + 0.08 * COS(11 * math.atan2(c, a) + 4 * d) + 0.04 * COS(23 * math.atan2(c, a) - 7 * d)), c * (1 - 0.94 * max(0, d)), max(d, -0.02) * (1 + 0.05 * COS(7 * math.atan2(c, a) + faz))), seg=132, hal=64)


def m_dag():
    H = odunc('harf-tanima')
    gokyuzu('#ffe3d3', '#93cbf2')
    bulutlar([(-12.5, -3.8, 0.85), (15, -3.4, 0.7)])
    zemin('#84c86e', '#bfe39d', 34)
    for a in ((-22, 78, 13, 9.5, 1.0, '#a3bbe4', '#eaf2ff'), (21, 78, 14, 10.5, 2.2, '#a3bbe4', '#eaf2ff'), (1, 64, 14, 13.6, 0.3, '#6d8fc8', '#ffffff'), (-12, 56, 10, 9.6, 4.0, '#7c9bd0', '#ffffff'), (14, 54, 11, 10.4, 5.1, '#7c9bd0', '#ffffff')):
        zirve(*a)
    for a in ((-18, 40, 17, 3.8, '#6fbd77', '#a9dc8e'), (17, 40, 18, 3.4, '#69b871', '#a2d888'), (0, 44, 14, 2.8, '#79c480', '#b2e197')):
        tepe(*a)
    for i, (x, y, o) in enumerate(((-22, 30, 0.85), (-18, 27, 1.0), (-14.5, 31, 0.8), (13, 31, 0.75), (17.5, 28, 0.95), (22, 25, 1.1), (23.5, 10, 1.2), (-24, 12, 1.15))):
        cam(x, y, o, t=i)
    yol('patika', [(4, 34, 0.7), (-2, 24, 1.1), (6, 10, 1.8), (2, -4, 2.6), (9, -18, 3.8), (9, -36, 5)], m('#e9d3a6', 0.95, 0.0), Z0 + 0.05)
    with yer(14, 4, 1.15, Z0 + 4.2, 0):
        H.cadir()
    for i, (x, y, b) in enumerate(((20.5, -8, 2.0), (17.2, -11, 1.2), (-19.5, -3, 1.4), (-7, 14, 1.1))):
        tas((x, y, Z0 + 0.3), (b, b * 0.8, b * 0.75), m(('#9fabbd', '#b7c1cf')[i % 2], 0.85, 0.0), 50 + i)
    cicekler([(-21, -9), (-15, -12), (-11, -4), (-17, 6), (13, -12), (22, -1), (-5, -13)])
    otlar([(-13, 2), (-22, -2), (-8, -9), (16, -4.4), (-4, 7)])
    m_cek('dag')


def lokomotif(eb):
    K_, S_, A_ = m('#e8443a', 0.3, 0.8, r2='#ff7a5c', aralik=(-3, 3)), m('#33405c', 0.45, 0.4), m('#ffd23f', 0.3, 0.7)
    boru('kazan', [(-3.6, 0, 3.1), (4.2, 0, 3.1)], (1.75, 1.75), K_, eb, n=6, seg=40)
    kutu('sase', (-0.8, 0, 1.35), (10.6, 3.1, 0.7), S_, eb, pah=0.18)
    kutu('kabin', (-4.4, 0, 3.7), (3.4, 3.7, 4.7), K_, eb, pah=0.35)
    kutu('cati', (-4.4, 0, 6.25), (4.4, 4.5, 0.6), S_, eb, pah=0.25)
    kutu('pencere', (-4.4, -1.88, 4.6), (1.9, 0.14, 1.6), m('#bfe9f8', 0.12, 1.0), eb, pah=0.2)
    boru('baca', [(2.7, 0, 4.6), (2.7, 0, 6.0), (2.7, 0, 6.6)], (0.52, 0.55, 0.92), S_, eb, n=12, seg=26)
    kure('kubbe', (0.2, 0, 4.8), (0.85, 0.85, 0.75), A_, eb, seg=28, hal=18)
    for x in (-1.5, 1.7, 4.0):
        boru('cember', [(x, 1.79 * COS(PI2 * i / 24), 3.1 + 1.79 * S(PI2 * i / 24)) for i in range(25)], [0.11] * 25, A_, eb, n=50, seg=8)
    kure('far', (5.75, 0, 3.3), (0.42, 0.75, 0.75), m('#fff2b8', 0.2, 0.8, isima=0.6), eb, seg=26, hal=18)
    for x, r in ((-3.6, 1.35), (-0.4, 1.05), (2.4, 1.05)):
        for q, M_, y in ((1.0, S_, -1.75), (0.62, A_, -1.98), (0.24, S_, -2.10)):
            levha('teker', daire(q * r, 40), 0.4, M_, eb, y=y, pah=0.06, yer=(x, r))
    levha('tampon', [(4.4, 0.35), (6.7, 0.35), (4.9, 1.9), (4.4, 1.9)], 3.0, A_, eb, pah=0.12)


def m_istasyon():
    gokyuzu('#fff0d2', '#96d6f3', (16.5, -5.6, 2.2))
    bulutlar([(1.5, -3.6, 0.7), (-18.5, -4.4, 0.8)])
    zemin('#86ca6c', '#bbe398')
    tepe(-14, 56, 20, 6.5, '#97d0b4', '#c0e8c4')
    tepe(16, 55, 22, 7.2, '#8fcaab', '#b8e3b6')
    # istasyon binası
    D1, D2, C1, C2 = m('#fff0cf', 0.8, 0.0), m('#f0b56a', 0.8, 0.0), m('#e2604b', 0.6, 0.15), m('#a9def2', 0.15, 0.9)
    with yer(-9, 24, 1.0):
        kutu('bina', (0, 0, 3.6), (19, 6, 7.4), D1, pah=0.12)
        kutu('bel', (0, -0.1, 0.6), (19.4, 6.2, 1.2), D2, pah=0.12)
        kutu('cati', (0, -0.2, 7.7), (20.6, 7.4, 0.9), C1, pah=0.3)
        kutu('kule', (0, -0.6, 8.6), (5.6, 6.0, 5.4), D1, pah=0.15)
        nesne('kulecati', [(-3.6, -4.2, 11.2), (3.6, -4.2, 11.2), (3.6, 3.2, 11.2), (-3.6, 3.2, 11.2), (0, -0.5, 14.6)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)], C1, C.KOK, duz=True)
        levha('saat', daire(1.75, 48), 0.4, m('#ffffff', 0.4, 0.4, isima=0.2), y=-3.7, pah=0.08, yer=(0, 9.0))
        halka('saatk', 1.80, 0.20, m('#37506b', 0.35, 0.6), yer=(0, -3.85, 9.0))
        boru('akrep', [(0, -4.05, 9.0), (0.62, -4.05, 9.45)], (0.12, 0.10), m('#37506b', 0.35, 0.6), C.KOK, n=4, seg=8)
        boru('yelkovan', [(0, -4.05, 9.0), (-0.1, -4.05, 10.3)], (0.10, 0.08), m('#37506b', 0.35, 0.6), C.KOK, n=4, seg=8)
        for x in (-7.2, -4.4, 4.4, 7.2):
            kutu('pen', (x, -3.05, 4.0), (1.9, 0.2, 2.9), m('#ffffff', 0.6, 0.1), pah=0.08)
            kutu('camx', (x, -3.15, 4.0), (1.45, 0.14, 2.4), C2, pah=0.06)
        kutu('kapi', (0, -3.7, 2.6), (3.0, 0.3, 5.0), m('#3f9d86', 0.5, 0.3), pah=0.2)
        for i in range(9):                                        # çizgili tente
            kutu('tente', (-8.6 + 2.15 * i, -4.9, 6.55), (2.1, 3.4, 0.28), C1 if i % 2 == 0 else m('#fff6e4', 0.7, 0.1), pah=0.1, rot=(18, 0, 0))
    kutu('peron', (0, 17.5, Z0 + 0.7), (120, 8.0, 1.5), m('#e7d9c2', 0.9, 0.0), pah=0.2)
    kutu('peronc', (0, 13.8, Z0 + 1.5), (120, 0.6, 0.12), m('#ffd23f', 0.7, 0.1), pah=0.03)
    kutu('balast', (0, 5.8, Z0 + 0.1), (120, 9.0, 0.6), m('#c4b49c', 0.95, 0.0), pah=0.25)
    for i in range(-14, 15):
        kutu('travers', (i * 2.0, 5.8, Z0 + 0.45), (0.8, 6.4, 0.3), m('#94683f', 0.85, 0.0), pah=0.06)
    for y in (4.0, 7.6):
        kutu('ray', (0, y, Z0 + 0.75), (120, 0.35, 0.42), m('#8f9db0', 0.3, 0.6), pah=0.08)
    with yer(11.5, 5.8, 1.32, Z0 + 0.95):
        lokomotif(C.KOK)
    Bl = malzeme('mduman', '#ffffff', 0.95, isima=0.35)
    kaynastir('duman', [(14.2, 6, 2.6, 1.0), (13.2, 6, 4.2, 1.4), (11.2, 6, 5.4, 1.7), (8.6, 6, 6.0, 1.3)], Bl, aralik=0.12, yumusat=5)
    G = m('#37506b', 0.4, 0.5)                                    # işaret direği
    boru('direk', [(22.5, -2, Z0), (22.5, -2, Z0 + 8.0)], (0.26, 0.22), G, C.KOK, n=5, seg=14)
    kutu('kutuc', (22.5, -2, Z0 + 7.6), (1.9, 1.2, 3.6), G, pah=0.4)
    for z, r in ((8.5, '#ff6a58'), (6.7, '#5ed08a')):
        kure('isikc', (22.5, -2.6, Z0 + z), (0.62, 0.35, 0.62), m(r, 0.3, 0.7, isima=0.5), C.KOK, seg=24, hal=16)
    cicekler([(-21, -8), (-16, -12), (-22, -1), (-11, -5), (17, -9), (12, -13), (20.6, -12), (-5, -12)])
    otlar([(-18, -4), (-13, -13), (15, -5), (-8, -9), (22, -8)])
    m_cek('istasyon')


def yelkenli(eb, r, r2):
    levha('govde', [(-3.4, 1.5), (3.8, 1.8), (2.7, 0.0), (-2.6, 0.0)], 1.8, m(r, 0.35, 0.6), eb, pah=0.3)
    kutu('serit', (0.1, 0, 1.55), (6.6, 1.9, 0.3), m('#fff6e4', 0.4, 0.5), eb, pah=0.1, rot=(0, -2.4, 0))
    boru('direk', [(0, 0, 1.4), (0, 0, 9.4)], (0.16, 0.10), m('#9c6638', 0.6, 0.15), eb, n=5, seg=12)
    levha('yelken', [(0.3, 2.4), (3.4, 2.5), (2.4, 5.4), (0.3, 9.0)], 0.3, m('#fffaf0', 0.8, 0.0), eb, y=-0.1, pah=0.08)
    levha('yelken2', [(-0.3, 2.6), (-2.5, 2.7), (-1.5, 5.0), (-0.3, 7.6)], 0.3, m(r2, 0.8, 0.0), eb, y=-0.1, pah=0.08)


def gemi(eb):
    """Yolcu gemisi: beyaz üst, lacivert gövde, kırmızı baca."""
    G, B_, K_ = m('#2f6fb8', 0.3, 0.7, r2='#4f97dc', aralik=(-1, 3)), m('#fffaf0', 0.4, 0.4), m('#e8443a', 0.3, 0.7)
    levha('govde', [(-7.0, 3.1), (-6.4, 0.2), (5.0, 0.2), (7.6, 3.7), (5.2, 3.1)], 3.2, G, eb, pah=0.5)
    levha('su', [(-6.45, 0.95), (-6.35, 0.15), (5.0, 0.15), (5.75, 0.95)], 3.34, K_, eb, pah=0.2)
    kutu('kat1', (-1.0, 0, 3.9), (9.2, 2.5, 1.9), B_, eb, pah=0.25)
    kutu('kat2', (-0.4, 0, 5.5), (6.2, 2.1, 1.6), B_, eb, pah=0.25)
    kutu('kopru', (1.4, 0, 6.8), (2.4, 1.9, 1.3), B_, eb, pah=0.22)
    kutu('koprucam', (1.5, -0.98, 6.9), (1.8, 0.12, 0.6), m('#8fd0ea', 0.12, 1.0), eb, pah=0.1)
    for x in (-4.4, -2.9, -1.4, 0.1, 1.6, 3.0):
        kure('lomboz', (x, -1.30, 3.95), (0.42, 0.12, 0.42), m('#8fd0ea', 0.12, 1.0), eb, seg=22, hal=14)
    for x in (-2.6, -1.0, 0.6):
        kure('lomboz', (x, -1.10, 5.55), (0.36, 0.12, 0.36), m('#8fd0ea', 0.12, 1.0), eb, seg=22, hal=14)
    boru('baca', [(-1.8, 0, 6.0), (-2.0, 0, 8.6)], (0.80, 0.80), K_, eb, n=6, seg=28)
    boru('bacab', [(-1.90, 0, 7.4), (-1.95, 0, 8.0)], (0.84, 0.84), B_, eb, n=4, seg=28)


def m_liman():
    gokyuzu('#ffe6c9', '#8ed3f3', (-15.5, -6.4, 2.4))
    bulutlar([(3, -4.4, 0.95), (-7.5, -7.4, 0.6)])
    zemin('#2f9fd8', '#8fdcf0', 62)
    A = m('#e9fbff', 0.4, 0.2, isima=0.3)
    r = rs(9)
    for i in range(46):
        y = r.uniform(-20, 52)
        x, w = r.uniform(-26, 26), r.uniform(0.7, 1.7)
        boru('dalga', [(x - w, y, Z0 + 0.05), (x, y + 0.6, Z0 + 0.12), (x + w, y, Z0 + 0.05)], (0.03, 0.13, 0.03), A, C.KOK, n=14, seg=8)
    tepe(-22, 60, 13, 4.6, '#86c9a4', '#b4e2b0')
    tepe(24, 60, 12, 4.0, '#90cfae', '#bde6bb')
    # kayalık ve deniz feneri
    for i, (x, y, b) in enumerate(((17, 24, 5.0), (13, 21, 3.0), (21.5, 20, 3.8), (17.6, 18, 2.8), (24.6, 25, 3.4))):
        tas((x, y, Z0 + 0.2), (b, b * 0.7, b * 0.55), m(('#a9a59c', '#bdb8ac')[i % 2], 0.9, 0.0), 80 + i)
    with yer(17, 25, 0.86, Z0 + 2.2):
        for i in range(5):
            r0, r1 = 2.35 - 0.24 * i, 2.35 - 0.24 * (i + 1)
            torna('kule', [(r0, 2.4 * i), (r1, 2.4 * i + 2.4)], m('#fffaf0', 0.5, 0.3) if i % 2 else m('#e8443a', 0.45, 0.5))
        torna('balkon', [(1.0, 11.9), (2.0, 12.0), (2.0, 12.4), (1.0, 12.5)], m('#37506b', 0.4, 0.5))
        torna('camf', [(1.05, 12.4), (1.05, 14.4)], m('#fff2b8', 0.2, 0.8, isima=0.8))
        torna('catif', [(1.55, 14.3), (1.5, 14.6), (0.7, 15.7), (0.05, 16.2)], m('#e8443a', 0.45, 0.5))
        kutu('kapif', (0, -2.3, 1.5), (1.3, 0.4, 2.6), m('#37506b', 0.4, 0.5), pah=0.2)
    with yer(-3.5, 32, 1.0, Z0 - 0.4, 0):
        gemi(C.KOK)
    with yer(-17, 22, 0.95, Z0 - 0.2, 0):
        yelkenli(C.KOK, '#f6a92d', '#ffd98f')
    with yer(6.4, 14, 0.8, Z0 - 0.2, 0):
        yelkenli(C.KOK, '#3f9d86', '#bfe8d9')
    # iskele: önde, Tıkır'ın masası bunun üstünde durur
    T, T2 = m('#d59a62', 0.75, 0.05, r2='#e6b27c', aralik=(-1, 1)), m('#8f5d35', 0.8, 0.0)
    for i in range(26):
        kutu('kalas', (-26 + 2.05 * i, -26, Z0 + 1.3), (1.92, 38, 0.45), T if i % 3 else m('#c98d56', 0.75, 0.05), pah=0.1)
    for x in (-21, -9, 3, 15, 24):
        boru('kazik', [(x, -7.0, Z0 - 1), (x, -7.0, Z0 + 3.4)], (0.62, 0.58), T2, C.KOK, n=5, seg=20)
        kure('kaziku', (x, -7.0, Z0 + 3.5), (0.70, 0.70, 0.26), m('#eccb95', 0.8, 0.0), C.KOK, seg=22, hal=12)
    X = (-21, -9, 3, 15, 24)
    for a, b in zip(X, X[1:]):
        boru('halat', [(a, -7.0, Z0 + 3.0), ((a + b) / 2, -7.0, Z0 + 2.0), (b, -7.0, Z0 + 3.0)], (0.15, 0.15, 0.15), m('#f3dfae', 0.9, 0.0), C.KOK, n=22, seg=8)
    halka('simit', 1.0, 0.36, m('#ff6a58', 0.4, 0.5), yer=(15, -7.9, Z0 + 1.9))
    m_cek('liman')


# ---------------------------------------------------------------- kitaplıkta olmayan sözcük resimleri
def f_gul():
    K_, Y_ = m('#e02f4d', 0.4, 0.35, r2='#ff6b7f', aralik=(-1.4, 1.2)), m('#3f9a4b', 0.6, 0.15, r2='#7cc862', aralik=(-1, 1))
    boru('sap', [(0, 0, -5.4), (0.35, 0, -2.6), (0, 0, 0.4)], (0.24, 0.22, 0.26), Y_, C.KOK, n=20, seg=12)
    for s, z, a in ((1, -2.9, 28), (-1, -1.9, 34)):
        kure('yaprak', (s * 1.45, -0.05, z + 0.45), (1.5, 0.16, 0.72), Y_, C.KOK, rot=(0, -a * s, 0), sekil=lambda x, y, zz: (x, y, zz * (1 - 0.55 * x * x)), seg=36, hal=22)
    kure('gobek', (0, 0, 2.0), (1.05, 1.0, 1.25), K_, C.KOK, seg=36, hal=24)
    for kat, (n, r, b, z, egim) in enumerate(((3, 0.72, 1.25, 2.3, 8), (5, 1.15, 1.45, 1.9, 20), (6, 1.62, 1.55, 1.4, 38))):
        for i in range(n):
            a = 360 * i / n + 32 * kat - 90
            p = bos('p', C.KOK, (0, 0, z), (0, 0, a))
            kure('tac', (r, 0, 0), (0.30, 1.05 + 0.18 * kat, b * 0.86), K_, p, rot=(0, egim, 0), sekil=lambda x, y, zz: (x + 0.9 * y * y * -1 + 0.55 * max(0, zz) ** 2, y, zz), seg=34, hal=24)
    for i in range(5):
        a = 72 * i
        p = bos('p', C.KOK, (0, 0, 0.35), (0, 0, a))
        kure('canak', (0.85, 0, 0), (0.9, 0.34, 0.12), Y_, p, rot=(0, 22, 0), seg=18, hal=10)
    D.nesne_cek('f_gul', 100, True, 2.0, 12)


def f_bal():
    torna('govde', [(0, 0), (2.4, 0), (2.75, 0.35), (2.85, 1.4), (2.85, 4.0), (2.55, 4.9), (2.15, 5.2), (0, 5.2)], m('#f59f1c', 0.12, 1.0, r2='#ffc94a', aralik=(0, 5), isima=0.12), n=72)
    torna('kapak', [(0, 5.15), (2.45, 5.15), (2.5, 5.3), (2.5, 6.2), (2.35, 6.4), (0, 6.4)], m('#fff6e4', 0.4, 0.5), n=72)
    torna('bez', [(2.52, 5.35), (2.75, 5.2), (2.75, 5.0), (2.5, 5.0)], m('#e8443a', 0.7, 0.1), n=72)
    levha('etiket', [(1.75 * COS(math.radians(60 * i + 30)), 1.75 * S(math.radians(60 * i + 30))) for i in range(6)], 0.5, m('#fff6e4', 0.7, 0.1), y=-2.72, pah=0.12, yer=(0, 2.45))
    for s in (-1, 1):                                             # etikette küçük arı
        kure('kanat', (0.12 + 0.34 * s, -3.06, 3.05), (0.42, 0.10, 0.30), m('#cfeefa', 0.3, 0.5), C.KOK, rot=(0, -38 * s, 0), seg=20, hal=12)
    kure('ari', (0, -3.1, 2.4), (0.82, 0.20, 0.55), m('#ffce3a', 0.4, 0.4), C.KOK, seg=28, hal=18)
    for x in (-0.28, 0.12, 0.5):
        kure('serit', (x, -3.14, 2.4), (0.11, 0.20, 0.52 * math.sqrt(max(0.1, 1 - (x / 0.86) ** 2))), SIYAH(), C.KOK, seg=14, hal=12)
    D.nesne_cek('f_bal', 100, True, 2.0, 12)


def f_dag():
    zirve(-2.6, 3, 3.6, 5.8, 1.0, '#8ea9dc', '#ffffff', 0)
    zirve(0.9, 0, 4.6, 8.8, 0.4, '#6d8fc8', '#ffffff', 0)
    kure('cayir', (0, 0, 0), (6.4, 3.6, 1.1), m('#79c464', 0.9, 0.0, r2='#a5dc80', aralik=(-0.6, 1.0)), C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.3)), seg=60, hal=30)
    for i, (x, y, o) in enumerate(((-4.2, -1.6, 0.26), (-3.0, -2.3, 0.32), (3.9, -1.8, 0.32), (2.7, -2.5, 0.24))):
        with yer(x, y, o, 0.75):
            cam_agaci('#1f6f56', '#4fae78', '#7a4c2c')
    D.nesne_cek('f_dag', 100, True, 2.0, 12)


def f_gemi():
    gemi(C.KOK)
    boru('dalga', [(-8.2, -1.9, 0.1), (-5, -2.0, 0.5), (-2, -2.0, 0.0), (1.5, -2.0, 0.5), (5, -2.0, 0.0), (8.4, -1.9, 0.4)], (0.3, 0.55, 0.6, 0.6, 0.55, 0.3), m('#59bfe6', 0.25, 0.7, r2='#a7e6f7', aralik=(-0.5, 0.9)), C.KOK, n=60, seg=16)
    D.nesne_cek('f_gemi', 100, True, 2.0, 12)


def f_kale():
    T, T2, K_ = m('#cfc6b8', 0.85, 0.0, r2='#e6dfd2', aralik=(0, 8)), m('#b5aa99', 0.85, 0.0), m('#4f86d8', 0.45, 0.4, r2='#7fb0f0', aralik=(0, 3))
    kutu('duvar', (0, 0.4, 2.4), (8.4, 2.2, 4.8), T, pah=0.15)
    for x in (-2.7, -1.1, 1.1, 2.7):
        kutu('mazgal', (x, 0.0, 5.2), (0.95, 1.4, 1.0), T, pah=0.12)
    for x, r, h in ((-4.3, 1.45, 6.6), (4.3, 1.45, 6.6), (0, 1.7, 8.4)):
        y = -0.2 if x else 1.4
        torna('kule', [(0, 0), (r, 0), (r * 0.94, h - 0.8), (r * 1.18, h - 0.4), (r * 1.18, h), (0, h)], T, yer=(x, y, 0))
        torna('dam', [(r * 1.42, 0), (r * 1.36, 0.25), (0.05, 3.1)], K_, yer=(x, y, h - 0.05))
        boru('direk', [(x, y, h + 2.9), (x, y, h + 4.4)], (0.08, 0.08), T2, C.KOK, n=4, seg=8)
        levha('bayrak', [(0.05, -0.45), (1.35, 0.0), (0.05, 0.45)], 0.12, m('#e8443a', 0.6, 0.1), y=y, pah=0.03, yer=(x, h + 3.9))
        kure('pencere', (x, y - r * 0.93, h * 0.62), (0.40, 0.16, 0.70), m('#4a4258', 0.6, 0.1), C.KOK, seg=20, hal=14)
    levha('kapi', [(-1.25, 0), (1.25, 0), (1.25, 1.7), (0.88, 2.6), (0, 3.0), (-0.88, 2.6), (-1.25, 1.7)], 0.4, m('#8a5a34', 0.8, 0.0), y=-0.75, pah=0.08, yer=(0, 0.05))
    for x in (-0.6, 0, 0.6):
        kutu('tahta', (x, -0.98, 1.35), (0.07, 0.06, 2.5), T2, pah=0.02)
    D.nesne_cek('f_kale', 104, True, 2.0, 12)


def f_kutu():
    M_, M2 = m('#d79e61', 0.85, 0.0, r2='#e8b67d', aralik=(-2, 2)), m('#b87e45', 0.85, 0.0)
    kutu('g', (0, 0, 0), (6.4, 5.4, 4.8), M_, pah=0.14)
    kutu('bant', (0, 0, 2.42), (1.2, 5.44, 0.10), m('#f7e3ae', 0.4, 0.4), pah=0.03)
    kutu('bant2', (0, -2.71, 1.5), (1.2, 0.08, 1.9), m('#f7e3ae', 0.4, 0.4), pah=0.03)
    kutu('cizgi', (0, 0, 2.41), (6.3, 0.10, 0.06), M2, pah=0.02)
    for x in (1.7, 2.45):                                          # "bu yukarı" okları
        levha('ok', [(-0.12, -0.6), (0.12, -0.6), (0.12, 0.15), (0.36, 0.15), (0, 0.65), (-0.36, 0.15), (-0.12, 0.15)], 0.08, M2, y=-2.72, pah=0.02, yer=(x, -1.2))
    D.nesne_cek('f_kutu', 96, True, 2.0, 22, donuk=-28)


def f_boya():
    p = bos('p', C.KOK, (0, 0, 0), (24, 0, 0))
    N = [(4.4 * COS(PI2 * i / 60) * (1 + 0.10 * COS(2 * PI2 * i / 60)), 3.3 * S(PI2 * i / 60)) for i in range(60)]
    N = [(x, z + (0.9 * math.exp(-((x - 1.7) / 1.0) ** 2) if z < 0 else 0)) for x, z in N]
    levha('palet', N, 0.55, m('#d9a066', 0.45, 0.4, r2='#efc48f', aralik=(-3, 3)), p, pah=0.2)
    kure('delik', (2.3, -0.30, -0.9), (0.70, 0.10, 0.62), m('#8a5a34', 0.8, 0.0), p, seg=24, hal=14)
    for i, r in enumerate(('#e8443a', '#ffb62e', '#4fb958', '#3f8fe0', '#9a5be0')):
        a = math.radians(192 - 41 * i)
        kure('boya', (3.0 * COS(a), -0.42, 2.0 * S(a) + 0.25), (0.86, 0.34, 0.72), m(r, 0.15, 1.0), p, seg=30, hal=20)
    f = bos('f', C.KOK, (0.4, -1.6, -1.5), (0, 52, 0))
    boru('sap', [(0, 0, -4.2), (0, 0, 0), (0, 0, 2.2)], (0.16, 0.32, 0.24), m('#e8443a', 0.3, 0.7), f, n=20, seg=18)
    boru('metal', [(0, 0, 2.1), (0, 0, 3.0)], (0.30, 0.36), m('#cfd6e2', 0.2, 0.9), f, n=5, seg=18)
    boru('kil', [(0, 0, 2.9), (0, 0, 3.7), (0, 0, 4.6)], (0.36, 0.44, 0.04), m('#3f8fe0', 0.4, 0.5), f, n=16, seg=18)
    D.nesne_cek('f_boya', 104, True, 2.0, 8)


def f_seker():
    P_, B_ = m('#ff5d8a', 0.18, 1.0), m('#fff6fa', 0.3, 0.8)
    b = bos('s', C.KOK, (0, 0, 0), (0, -24, 0))
    kure('orta', (0, 0, 0), (2.1, 2.0, 2.0), P_, b, seg=60, hal=40)
    for i in range(3):
        a = math.radians(-50 + 50 * i)
        boru('cizgi', [(1.9 * S(a + 0.5 * (t - 0.5)) * 0.9, -2.0 * math.sqrt(max(0.05, 1 - (1.7 * (t - 0.5)) ** 2 * 0.9 - (S(a) * 0.62) ** 2)), 3.4 * (t - 0.5)) for t in (0.08, 0.3, 0.5, 0.7, 0.92)], (0.10, 0.24, 0.28, 0.24, 0.10), B_, b, n=26, seg=12)
    for s in (-1, 1):
        n, v, f = 60, [], []
        for k in range(8):
            u = k / 7
            for j in range(n):
                a = PI2 * j / n
                r = 0.5 + 1.55 * u ** 0.8 + 0.26 * u * COS(9 * a)
                v.append((s * (1.85 + 1.9 * u), r * COS(a) * 0.7, r * S(a)))
        for k in range(7):
            for j in range(n):
                q = (k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j)
                f.append(q if s < 0 else q[::-1])
        o = nesne('kagit', v, f, m('#ff8fb0', 0.3, 0.8), b)
        k_ = o.modifiers.new('k', 'SOLIDIFY')
        k_.thickness = 0.12
        kure('bogum', (s * 1.95, 0, 0), (0.24, 0.62, 0.62), B_, b, seg=20, hal=14)
    D.nesne_cek('f_seker', 104, True, 2.0, 8)


def f_kalem():
    b = bos('k', C.KOK, (0, 0, 0), (0, 42, 0))
    n = 6
    def altigen(r, z0, z1, mal, r1=None):
        r1 = r if r1 is None else r1
        v = [(r * COS(PI2 * i / n), r * S(PI2 * i / n), z0) for i in range(n)] + [(r1 * COS(PI2 * i / n), r1 * S(PI2 * i / n), z1) for i in range(n)]
        o = nesne('alt', v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], mal, b, duz=True)
        p_ = o.modifiers.new('pah', 'BEVEL')
        p_.width, p_.segments, p_.limit_method = 0.09, 3, 'ANGLE'
    altigen(0.95, -4.2, 3.2, m('#ffc12e', 0.3, 0.7))
    torna('metal', [(0.98, 3.1), (1.0, 3.3), (0.92, 3.5), (1.0, 3.7), (0.92, 3.9), (0.98, 4.1)], m('#cfd6e2', 0.2, 0.9), b)
    torna('silgi', [(0.92, 4.0), (0.95, 5.0), (0.75, 5.35), (0, 5.4)], m('#ff8fa3', 0.6, 0.1), b)
    torna('ahsap', [(0.90, -4.15), (0.30, -5.9), (0, -5.9)], m('#f3d3a4', 0.8, 0.0), b)
    torna('uc', [(0.34, -5.8), (0.02, -6.7), (0, -6.7)], m('#3b3550', 0.4, 0.4), b)
    D.nesne_cek('f_kalem', 104, True, 2.0, 8)


def f_gozluk():
    K_ = m('#e8433b', 0.2, 0.9)
    for s in (-1, 1):
        halka('cer', 2.0, 0.34, K_, yer=(2.55 * s, 0, 0))
        kure('camg', (2.55 * s, 0.05, 0), (1.85, 0.10, 1.85), m('#c9efff', 0.1, 1.0), C.KOK, seg=40, hal=26)
        boru('isikg', [(2.55 * s - 0.95, -0.14, 0.2), (2.55 * s - 0.15, -0.16, 1.05)], (0.13, 0.13), BEYAZ(), C.KOK, n=8, seg=8)
        boru('sapg', [(4.5 * s, 0.0, 0.4), (4.95 * s, 0.9, 0.5), (4.6 * s, 4.6, 0.5), (4.4 * s, 6.0, -0.4)], (0.30, 0.28, 0.24, 0.24), K_, C.KOK, n=24, seg=14)
    boru('kopru', [(-0.72, 0, 0.5), (0, -0.05, 0.95), (0.72, 0, 0.5)], (0.30, 0.30, 0.30), K_, C.KOK, n=14, seg=14)
    D.nesne_cek('f_gozluk', 108, True, 2.0, 22)


def f_kamyon():
    H = odunc('harf-tanima')
    K_, B_ = m('#3f8fe0', 0.28, 0.9), m('#fff6e4', 0.5, 0.3)
    kutu('kasa', (-1.7, 0, 1.3), (6.4, 3.4, 4.6), B_, pah=0.3)
    for z in (0.2, 2.4):
        kutu('serit', (-1.7, -1.72, z), (6.0, 0.10, 0.42), m('#ff9a3d', 0.4, 0.5), pah=0.04)
    kutu('kabin', (3.3, 0, 0.5), (2.9, 3.3, 3.1), K_, pah=0.6, parca=8)
    kutu('camk', (3.55, -1.66, 1.1), (1.7, 0.14, 1.2), m('#a9e4f7', 0.12, 1.0), pah=0.25)
    kutu('sase', (0, 0, -1.35), (9.6, 3.0, 0.6), m('#4b566b', 0.5, 0.3), pah=0.2)
    kure('fark', (4.75, -0.9, -0.3), (0.22, 0.42, 0.42), m('#ffe27a', 0.2, 0.8, isima=0.4), C.KOK)
    for x in (-3.4, -0.8, 3.1):
        H.teker(x, -1.45, -1.85, 1.05)
        H.teker(x, 1.45, -1.85, 1.05)
    D.nesne_cek('f_kamyon', 104, True, 2.0, 12)


def f_maymun():
    K_, T, P_ = m('#8a5a3c', 0.8, 0.0, r2='#a87350', aralik=(-3, 3)), m('#ffd9b3', 0.7, 0.05), m('#ff9d92', 0.7, 0.05)
    boru('kuyruk', [(1.6, 1.0, -3.6), (4.0, 1.2, -3.2), (4.8, 1.2, -1.2), (3.9, 1.2, -0.2), (3.3, 1.2, -1.1)], (0.30, 0.30, 0.28, 0.26, 0.20), K_, C.KOK, n=40, seg=14)
    kure('govde', (0, 0.3, -2.3), (2.0, 1.7, 2.3), K_, C.KOK, seg=44, hal=28)
    kure('karin', (0, -0.55, -2.4), (1.4, 1.15, 1.7), T, C.KOK, seg=40, hal=26)
    for s in (-1, 1):
        kure('ayak', (1.75 * s, -1.0, -4.1), (0.95, 1.25, 0.62), T, C.KOK, rot=(0, 0, -24 * s), seg=30, hal=18)
        boru('bacak', [(1.2 * s, -0.1, -3.4), (2.1 * s, -0.7, -3.3), (1.8 * s, -0.8, -4.0)], (0.80, 0.70, 0.60), K_, C.KOK, n=14, seg=18)
        kure('kulak', (2.75 * s, 0.35, 1.55), (0.95, 0.45, 1.0), K_, C.KOK, seg=30, hal=20)
        kure('kulaki', (2.80 * s, 0.02, 1.5), (0.60, 0.30, 0.64), P_, C.KOK, seg=26, hal=16)
    boru('kol', [(-1.6, 0, -1.0), (-2.7, -0.4, -2.2), (-1.7, -1.4, -2.9)], (0.55, 0.50, 0.46), K_, C.KOK, n=18, seg=18)
    boru('kol', [(1.6, 0, -1.0), (3.1, -0.5, -0.9), (3.3, -0.9, 0.5)], (0.55, 0.50, 0.46), K_, C.KOK, n=18, seg=18)
    kure('el', (-1.6, -1.55, -3.0), (0.55, 0.50, 0.50), T, C.KOK, seg=24, hal=16)
    kure('el', (3.35, -0.95, 0.75), (0.58, 0.50, 0.60), T, C.KOK, seg=24, hal=16)
    kure('kafa', (0, 0, 1.75), (2.55, 2.15, 2.25), K_, C.KOK, seg=56, hal=36)
    for s in (-1, 1):
        kure('maske', (0.72 * s, -1.05, 2.05), (1.18, 1.15, 1.2), T, C.KOK, seg=36, hal=24)
        kure('goz', (0.78 * s, -2.12, 2.15), (0.34, 0.20, 0.44), SIYAH(), C.KOK, seg=24, hal=16)
        kure('isik', (0.78 * s - 0.10, -2.30, 2.33), (0.12, 0.06, 0.13), BEYAZ(), C.KOK, seg=12, hal=8)
        kure('allikm', (1.55 * s, -1.75, 1.05), (0.34, 0.18, 0.24), P_, C.KOK, rot=(0, 0, 30 * s), seg=18, hal=12)
        kure('delikb', (0.18 * s, -2.62, 1.28), (0.09, 0.05, 0.07), SIYAH(), C.KOK, seg=10, hal=8)
    kure('burunluk', (0, -1.35, 0.95), (1.55, 1.25, 1.0), T, C.KOK, seg=40, hal=26)
    boru('gulus', [(-0.80, -2.38, 0.82), (-0.3, -2.62, 0.50), (0.3, -2.62, 0.50), (0.80, -2.38, 0.82)], (0.06, 0.09, 0.09, 0.06), SIYAH(), C.KOK, n=18, seg=8)
    D.nesne_cek('f_maymun', 104, True, 2.0, 8)


def f_patates():
    R = rs(2)
    for i, (x, y, z, o, don) in enumerate(((-1.6, 0.9, 0.5, 1.0, 16), (1.9, 0.7, 0.2, 0.92, -22), (0.2, -1.6, -0.6, 0.95, 6))):
        M_ = malzeme('patt%d' % i, ('#c99a5a', '#d8ab6c', '#cfa162')[i], 0.8, r2=('#e3bd82', '#ecc88e', '#e8c388')[i], aralik=(-1.6, 1.6), gurultu=0.08, gurultu_olcek=1.4)
        F = [R.uniform(0, 6) for _ in range(3)]
        g = bos('g', C.KOK, (x, y, z), (0, don, 0))
        kure('patates', (0, 0, 0), (2.7 * o, 1.8 * o, 1.75 * o), M_, g, sekil=lambda a, b, c, F=F: tuple(q * (1 + 0.05 * S(3 * a + F[0]) + 0.05 * COS(4 * c + F[1]) + 0.03 * S(5 * b + F[2])) for q in (a, b, c)), seg=64, hal=42)
        for k in range(7):
            a, b = R.uniform(-1.9, 1.9) * o, R.uniform(-1.0, 1.0) * o
            yy = -1.8 * o * math.sqrt(max(0.02, 1 - (a / (2.7 * o)) ** 2 - (b / (1.75 * o)) ** 2))
            kure('goz', (a, yy * 0.99, b), (0.17, 0.08, 0.10), m('#9a6c36', 0.9, 0.0), g, seg=12, hal=8)
    D.nesne_cek('f_patates', 100, True, 2.0, 16)


def f_cikolata():
    b = bos('c', C.KOK, (0, 0, 0), (0, 16, 0))
    K_ = m('#6d3b22', 0.25, 0.8, r2='#8a4f30', aralik=(-3, 4))
    kutu('taban', (0, 0, 0.9), (4.9, 0.9, 7.4), K_, b, pah=0.16)
    for i in range(3):
        for j in range(3):
            kutu('kare', (-1.55 + 1.55 * i, -0.52, 3.75 - 1.62 * j), (1.36, 0.62, 1.42), K_, b, pah=0.26)
    kutu('folyo', (0, 0, -0.75), (5.1, 1.35, 0.9), m('#e3e9f2', 0.2, 0.9), b, pah=0.12)
    kutu('kagit', (0, 0, -3.0), (5.3, 1.45, 4.4), m('#e8443a', 0.4, 0.5, r2='#ff7a5c', aralik=(-2, 2)), b, pah=0.18)
    kutu('bantc', (0, -0.05, -2.9), (5.34, 1.45, 1.5), m('#ffd45a', 0.4, 0.5), b, pah=0.1)
    kure('findik', (0, -0.86, -2.9), (0.62, 0.22, 0.56), m('#b8743c', 0.4, 0.5), b, seg=24, hal=16)
    D.nesne_cek('f_cikolata', 100, True, 2.0, 10, donuk=-16)


def f_sincap():
    sincap('zip', K.kareler()['dur_0'], -58)
    D.nesne_cek('f_sincap', 100, True, 2.0, 8)


def f_ev():
    odunc('bilgi-kulesi').ev(0, 0, 0, 1.0, '#ffe3a3', '#e2604b', 0, False)
    kure('cayir', (0, 0, -0.3), (5.0, 3.6, 0.9), m('#79c464', 0.9, 0.0, r2='#a5dc80', aralik=(-0.6, 1.0)), C.KOK, sekil=lambda x, y, z: (x, y, max(z, -0.4)), seg=60, hal=30)
    for x, y, o in ((-3.4, -2.2, 0.8), (3.2, -2.3, 0.95)):
        with yer(x, y, o, 0.2):
            cali('#3f9a4b', '#8fd468', 3, '#ff7b8d')
    D.nesne_cek('f_ev', 100, True, 2.0, 12, donuk=-16)


# Kitaplıktaki resmi küçük kalan ikonlar: aynı model büyük çekilir
def f_traktor():
    odunc('bilgi-ciftligi').traktor()
    D.nesne_cek('f_traktor', 104, True, 2.0, 10)


def f_isik():
    odunc('ortak-ikon').ampul()
    D.nesne_cek('f_isik', 96, True, 2.0, 8)


def f_saat():
    odunc('ortak-ikon').saat()
    D.nesne_cek('f_saat', 96, True, 2.0, 8)


def f_telefon():
    b = bos('t', C.KOK, (0, 0, 0), (0, 12, -22))
    kutu('govde', (0, 0, 0), (4.6, 0.75, 8.8), m('#3b4a6b', 0.3, 0.7), b, pah=0.36, parca=8)
    kutu('ekran', (0, -0.36, 0.15), (4.0, 0.12, 7.4), m('#7fd3f5', 0.15, 0.9, r2='#c9f0ff', aralik=(-4, 4)), b, pah=0.05)
    for i, r in enumerate(('#ff7b8d', '#ffc93f', '#5ed08a', '#9a7bf0', '#ff9a3d', '#4f97dc')):
        kutu('simge', (-1.2 + 1.2 * (i % 3), -0.46, 2.1 - 1.35 * (i // 3)), (0.92, 0.14, 0.92), m(r, 0.3, 0.6), b, pah=0.2)
    kutu('alt', (0, -0.46, -2.5), (3.2, 0.12, 0.95), m('#ffffff', 0.4, 0.5), b, pah=0.3)
    kure('hoparlor', (0, -0.42, 4.1), (0.5, 0.06, 0.09), m('#1f2a44', 0.4, 0.4), b, seg=18, hal=10)
    D.nesne_cek('f_telefon', 100, True, 2.0, 8)


SOZLER = [f_ev, f_traktor, f_isik, f_saat, f_telefon, f_gul, f_bal, f_dag, f_gemi, f_kale, f_kutu, f_boya, f_seker, f_kalem, f_gozluk, f_kamyon, f_maymun, f_patates, f_cikolata, f_sincap]
MANZARALAR = [m_irmak, m_orman, m_kasaba, m_dag, m_istasyon, m_liman]
isler = [('tikir_' + a, tikir_cek(a)) for a in POZLAR] + [('masa', bos_masa)] + [(f.__name__, f) for f in SOZLER + MANZARALAR]
calistir(isler)
