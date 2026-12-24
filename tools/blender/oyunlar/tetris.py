"""Tetris (Dokuma Atölyesi) çizimleri: yedi motifli yün yama, dikiş kenarı, tezgâh kirişi ve dikmesi, püskül, mekik,
Dokumacı Zıp, atölye odası (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/tetris.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Yamalar tam tepeden ve KENARSIZ çekilir (64 × 64, dikişsiz döşenir): dış kenardaki dikişi oyun, parçanın biçimine göre ekler.
Motifler 16 × 16'lık dokuma çizelgesidir (MOTIF); aynı çizelge js/games/tetris-cizim.js içinde de vardır (resim inmezse).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI2 = math.sin, math.cos, 2 * math.pi
Y_, MK, EU = odunc('bilgi-yilani'), odunc('matematik-kafe'), odunc('eslestirme-ustasi')
np = Y_.np
H = 6.4                                              # bir kare (birim)
EG = 8

KIRMIZI = lambda: malzeme('kokk', '#b5382f', 0.8)
CIVIT = lambda: malzeme('civit', '#2c4a7c', 0.8)
SAFRAN = lambda: malzeme('safran', '#e7a92e', 0.75)
YESIL = lambda: malzeme('yaprakg', '#5f7f48', 0.8)
MOR = lambda: malzeme('patlican', '#6e3f66', 0.8)
TURKUAZ = lambda: malzeme('cini', '#3c8c8c', 0.8)
KIREMIT = lambda: malzeme('kiremitt', '#d9733a', 0.8)
KREM = lambda: malzeme('kremy', '#f3e6cc', 0.85, sss=0.05)
CEVIZ = lambda: malzeme('cevizt', '#8a5a34', 0.6, kaplama=0.12, gurultu=0.08, gurultu_olcek=0.5)
CEVIZ2 = lambda: malzeme('cevizt2', '#6f4526', 0.6, kaplama=0.12, gurultu=0.08, gurultu_olcek=0.5)


def pozla(e):
    bpy.context.scene.view_settings.exposure = e


# ================================================================ yamalar
def cizelge(f):
    """f(x, y) → bool; x sağa, y AŞAĞI 0..15; merkez 7.5."""
    return np.array([[1.0 if f(x, y) else 0.0 for x in range(16)] for y in range(16)])


def _yildiz(x, y):
    a, b = abs(x - 7.5), abs(y - 7.5)
    return (max(a, b) <= 3.5 or a + b <= 6) and a + b > 1


def _ok_ucu(x, y):
    a = abs(x - 7.5)
    return a <= 5.5 and any(0 <= y - (k + a) < 2.6 for k in (1.0, 6.6))


def _basamak(x, y):
    a, b = x - 2, y - 2
    return 0 <= a < 12 and 0 <= b < 12 and a // 3 + b // 3 in (3, 4)


MOTIF = {
    'i': cizelge(lambda x, y: abs(y - (4.0 + abs(x - 7.5))) < 2.1),
    'o': cizelge(lambda x, y: 5 <= abs(x - 7.5) + abs(y - 7.5) <= 7 or abs(x - 7.5) + abs(y - 7.5) <= 2),
    't': cizelge(_yildiz),
    's': cizelge(_ok_ucu),
    'z': cizelge(_basamak),
    'j': cizelge(lambda x, y: 2 <= x <= 13 and y in (2, 3, 7, 8, 12, 13)),
    'l': cizelge(lambda x, y: all(v in (2, 3, 4, 5, 10, 11, 12, 13) for v in (x, y)) and not ((x in (2, 5, 10, 13)) and (y in (2, 5, 10, 13)))),
}
RENK = {'i': '#2c4a7c', 'o': '#b5382f', 't': '#e7a92e', 's': '#5f7f48', 'z': '#6e3f66', 'j': '#3c8c8c', 'l': '#d9733a', 'krem': '#f3e6cc', 'eski': '#c9b79a'}
ACIK, KOYU = '#f6ead2', '#7a4a12'
IP = 32                                              # bir karede atkı ipi sayısı (motifin bir satırı iki ip)


def dokuma(ad):
    """Yün dokuma: her atkı ipi ayrı ton, ipler altlı üstlü; motif kenarı ip ip titrer. Döndürdüğü (renk, yükseklik) dikişsizdir."""
    n = Y_.N
    rnd = np.random.default_rng(sum(map(ord, ad)) * 7)
    yy, xx = np.mgrid[0:n, 0:n] / n
    yy = 1 - (yy + 0.5 / n)                          # satır 0 = alt kenar: y aşağı doğru artsın
    sira = np.floor(yy * IP).astype(int) % IP
    r = np.ones((n, n, 3)) * Y_.rgb(RENK[ad])
    if ad in MOTIF:
        kay = rnd.uniform(-0.28, 0.28, IP)[sira]
        px = np.floor((xx * 16 + kay) % 16).astype(int)
        m = MOTIF[ad][np.clip((yy * 16).astype(int), 0, 15), px]
        r = Y_.karis(r, Y_.rgb(KOYU if ad == 't' else ACIK), m)
    if ad == 'eski':                                 # yer yer sökük: çözgü ipleri görünür
        g = Y_.gurultu(9, 1, 1.6, 2, 9)
        sok = np.clip((g - 0.36) * 9, 0, 1)
        ip = 0.5 + 0.5 * np.cos(PI2 * xx * 12)
        r = Y_.karis(r, Y_.rgb('#a8916c'), sok * (0.25 + 0.6 * (1 - ip)))
        r = Y_.karis(r, Y_.rgb('#e4d7bd'), sok * 0.7 * ip ** 3)
        r *= 1 + 0.05 * Y_.gurultu(4, 0.3, 1, 1, 8)[..., None]
    ton = rnd.normal(0, 0.032 if ad != 'krem' else 0.018, IP)[sira]
    r = r * (1 + ton[..., None]) * (1 + 0.05 * Y_.gurultu(sum(map(ord, ad)), 0.16, 1, 2, 70, 0.4)[..., None])
    a = yy * IP * np.pi                              # atkı ipinin bombesi
    ust = np.abs(np.sin(a))
    orgu = 0.5 + 0.5 * np.cos(PI2 * (xx * 16 + 0.5 * (sira % 2)))
    h = ust * (0.62 + 0.38 * orgu)
    r = r * (0.80 + 0.20 * np.clip(h * 1.5, 0, 1))[..., None]
    return r, h * 2 - 1


def tepe_isik(f):
    def g():
        geri = isik_ayari(1.0, 0.6, 0.0, 1.40)
        try:
            f()
        finally:
            geri()
    return g


def yama(ad):
    def f():
        Y_.N, Y_.T = 1024, H
        Y_.YY, Y_.XX = np.mgrid[0:1024, 0:1024] / 1024
        r, h = dokuma(ad)
        m = Y_.resim_malzeme('yama_' + ad, r, h, 0.10, 0.95)
        nesne('yama', [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [(0, 1, 2, 3)], m, C.KOK, duz=True)
        cekim('yama_' + ad, 64, 64, 32, 32, 3, 90)
    return 'yama_' + ad, tepe_isik(f)


def dikis():
    """Yamanın dış kenarı: koyu yün sarma dikiş. 64 pikselde bir kendini tekrarlar; ışık tam tepeden (oyun dört yana çevirir)."""
    M = malzeme('dikis', '#4a2e1c', 0.85, r2='#5a3822', aralik=(-0.2, 0.5))
    for i in range(-10, 11):
        kure('d', ((i + 0.5) * H / 7, 0, 0), (0.58, 0.40, 0.34), M, C.KOK, rot=(0, 0, 38), seg=28, hal=18)
    kutu('t', (0, 0, -0.35), (24, 0.62, 0.5), malzeme('dikis2', '#3d2516', 0.9), pah=0.1)
    cekim('dikis', 64, 10, 32, 5, 4, 90)


# ================================================================ tezgâh
def burma(ad, x0, x1, y, z, r, m, tur, eb=None):
    """Kirişe sarılı yün: yan yana halkalar."""
    n = max(2, round((x1 - x0) / (r * 1.5)))
    for i in range(n):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        boru(ad, [(x, y + tur * COS(PI2 * k / 16), z + tur * S(PI2 * k / 16)) for k in range(17)], [r] * 17, m, eb or C.KOK, n=34, seg=10)


def kiris():
    """Üst kiriş: ceviz mil, uçlarında topuz ve kırmızı sarım; ortası (40..280) uzar."""
    kutu('mil', (0, 0, 0), (30.4, 2.3, 2.2), CEVIZ(), pah=0.75, parca=8)
    kutu('oluk', (0, -1.0, -0.62), (24.6, 0.5, 0.34), CEVIZ2(), pah=0.12)
    for s in (-1, 1):
        MK.dondur('topuz', [(0.05, -1.0), (0.9, -0.95), (1.32, -0.6), (1.42, 0), (1.32, 0.6), (0.9, 0.95), (0.05, 1.0)], CEVIZ2(), yer=(s * 14.7, 0, 0), rot=(0, 90, 0), n=48)
        burma('sar', s * 13.35 - 0.62, s * 13.35 + 0.62, 0, 0, 0.17, KIRMIZI(), 1.34)
        burma('sar2', s * 12.35 - 0.26, s * 12.35 + 0.26, 0, 0, 0.17, SAFRAN(), 1.34)
    cekim('kiris', 320, 34, 160, 17, 3, 6)


def dikme():
    kutu('dk', (0, 0, 0), (2.0, 2.0, 34), CEVIZ(), pah=0.6, parca=8)
    kutu('ol', (0, -0.92, 0), (0.42, 0.4, 36), CEVIZ2(), pah=0.12)
    cekim('dikme', 26, 320, 13, 160, 3, 6)


def puskul(altin):
    ad = 'puskul_altin' if altin else 'puskul'

    def f():
        M = malzeme('p' + ad, '#f0b73a', 0.55, kaplama=0.25, r2='#ffd976', aralik=(-1.6, 0.2), isima=0.05) if altin else malzeme('p' + ad, '#e6d3ae', 0.85, r2='#f6ead2', aralik=(-1.6, 0.2))
        M2 = malzeme('q' + ad, '#c98a1c' if altin else '#c9b48b', 0.8)
        n = 7                                         # ince, uçları dağınık ip demetleri; 64 pikselde n tane
        for i in range(-2 * n, 2 * n):
            x, k = (i + 0.5) * H / n, i % n
            for q in (-1, 0, 1):
                e = 0.13 * q + 0.05 * S(k * 2.1 + q)
                boru('p', [(x + 0.05 * q, 0.02 * q, 0.9), (x + 0.08 * q, -0.05 * abs(q), 0.1), (x + e * 1.5, 0, -1.35 - 0.16 * COS(k * 1.7 + q * 2))], (0.095, 0.11, 0.055), M, C.KOK, n=14, seg=10)
            kure('d', (x, -0.04, 0.42), (0.21, 0.21, 0.15), M2, C.KOK, seg=18, hal=12)
        boru('s', [(-20, 0, 0.98), (0, 0, 0.98), (20, 0, 0.98)], (0.16,) * 3, M2, C.KOK, n=4, seg=10)
        cekim(ad, 64, 24, 32, 0, 4, 4)
    return ad, f


def mekik_model(eb, yer=(0, 0, 0), rot=(0, 0, 0), o=1.0, ipi=None):
    """Kayık biçimli ceviz mekik; göbeğinde yün."""
    d = bos('mekik', eb, yer, rot)
    d.scale = (o,) * 3
    uc = lambda x, y, z: (x, y * (1 - x * x) ** 0.15, z * (1 - 0.35 * abs(x)))
    kure('g', (0, 0, 0), (3.3, 0.9, 0.98), malzeme('mekikg', '#a9713f', 0.4, kaplama=0.35, r2='#c98f58', aralik=(-0.8, 0.8)), d, sekil=uc, seg=72, hal=40)
    kure('oy', (0, -0.62, 0.05), (1.95, 0.42, 0.56), malzeme('mekiko', '#4f2f1a', 0.8), d, seg=48, hal=24)
    for i in range(9):
        x = (i - 4) * 0.34
        boru('ip', [(x, -0.74 + 0.40 * COS(PI2 * k / 12), 0.05 + 0.44 * S(PI2 * k / 12)) for k in range(13)], [0.175] * 13, (ipi or KIRMIZI)(), d, n=24, seg=8)
    for s in (-1, 1):
        kure('uc', (s * 3.05, 0, 0), (0.5, 0.42, 0.40), malzeme('mekiku', '#e7a92e', 0.35, kaplama=0.5), d, seg=24, hal=16)
    return d


def mekik():
    mekik_model(C.KOK)
    cekim('mekik', 72, 28, 36, 14, 4, 6)


# ================================================================ Dokumacı Zıp
K.PALET['zip'].update(atki='#f3e3c2', atki2='#b5382f')


def dokumaci(ad, p, donuk=-54, elde=None):
    """Kök kırmızısı yelek, krem zikzak şerit, safran kuşak; şapkasız."""
    def f():
        kok = sincap('zip', p, donuk)
        g = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'govde')
        YL = malzeme('yelekz', '#b5382f', 0.75, r2='#c94a3b', aralik=(-1, 1))
        armut = lambda x, y, z: (x * (1 - 0.16 * z), y * (1 - 0.16 * z), min(z, 0.62))
        kure('yelek', (-0.06, 0, 1.36), (1.05, 0.985, 1.12), YL, g, sekil=lambda x, y, z: armut(x if x < 0.84 else 0.84, y, max(z, -0.42)), seg=96, hal=64)
        R = lambda z: 1.045 * (1 - 0.16 * (z - 1.36) / 1.12) * math.sqrt(max(0.0, 1 - ((z - 1.36) / 1.12) ** 2))
        N = []                                       # zikzak şerit
        for i in range(37):
            a = PI2 * i / 36
            z = 1.62 + (0.11 if i % 2 else -0.11)
            r = R(z)
            N.append((min(COS(a) * r, 0.84) - 0.05, S(a) * r * 0.95, z))
        for a, b in zip(N, N[1:]):
            boru('zz', [a, b], (0.052, 0.052), KREM(), g, n=3, seg=8)
        z = 0.98
        boru('kusak', [(COS(PI2 * i / 30) * (1.02 if COS(PI2 * i / 30) > 0 else 0.97), S(PI2 * i / 30) * 0.93, z) for i in range(31)], [0.115] * 31, SAFRAN(), g, n=70, seg=12, yassi=0.7)
        if elde:
            elde(g, p)
        cekim('zip_' + ad, 92, 86, 48, 78, 4, EG)
    return 'zip_' + ad, f


def el_mekik(egik):
    def f(g, p):
        x, y, z = p['el_l']
        mekik_model(g, (x + 0.16, -y - 0.16, z + 0.10), (0, egik, 58), 0.36)
    return f


def ziplar():
    P = K.kareler()
    dur = dict(el_l=(0.52, 1.00, 1.22), el_r=(0.66, 0.92, 1.30))
    L = [dokumaci('dur_0', dict(P['dur_0'], goz='acik', **dur)), dokumaci('dur_1', dict(P['dur_4'], goz='kirp', kuyruk=-0.25, **dur)),
         dokumaci('dusun', K.poz(egil=1, bas=(9, 7, 0), el_l=(1.22, 0.30, 2.26), el_r=(0.72, 0.80, 1.20), kuyruk=-0.4, kulak=10)),
         dokumaci('dokur_0', K.poz(egil=-3, bas=(0, 3, 0), ezil=1.03, el_l=(0.45, 1.30, 2.35), el_r=(1.05, 0.85, 1.50), kuyruk=0.5, kulak=-8, agiz='gulus'), elde=el_mekik(-22)),
         dokumaci('dokur_1', K.poz(egil=8, bas=(0, -4, 0), el_l=(1.35, 1.00, 1.80), el_r=(1.10, 0.75, 1.55), kuyruk=-0.3, kulak=6, agiz='acik'), elde=el_mekik(-6)),
         dokumaci('dokur_2', K.poz(egil=5, bas=(3, 2, 0), el_l=(1.05, 1.10, 1.35), el_r=(1.00, 0.95, 2.05), kuyruk=0.2, kulak=-4, goz='mutlu', agiz='acik'), elde=el_mekik(10))]
    L += [dokumaci(f'sevinc_{i}', P[f'sevinc_{k}']) for i, k in enumerate((0, 1, 2))]
    return L


# ================================================================ atölye odası
def yumak_(x, y, z, r, m, rnd, eb=None):
    """Yün yumağı: üç yönde sarılmış ip."""
    kure('yk', (x, y, z), r * 0.93, m, eb or C.KOK, seg=28, hal=18)
    for q in range(3):
        d = bos('ys', eb or C.KOK, (x, y, z), (rnd.uniform(-70, 70), rnd.uniform(-70, 70), rnd.uniform(0, 180)))
        for i in range(-3, 4):
            u = i * r * 0.17
            rr = math.sqrt(max(0.01, (r * 0.985) ** 2 - u * u))
            boru('yi', [(rr * COS(PI2 * k / 16), rr * S(PI2 * k / 16), u) for k in range(17)], [r * 0.075] * 17, m, d, n=26, seg=6)


def tas_duvar(x0, x1, z0, z1, rnd):
    """Açık renk yontma taş örgü: zemin sahnedir, derzler sönük."""
    kutu('derz', ((x0 + x1) / 2, 1.2, (z0 + z1) / 2), (x1 - x0, 1.0, z1 - z0), malzeme('derzt', '#dcc69d', 1.0), pah=0.02, parca=1)
    R = ('#ead7b3', '#e6d1aa', '#eedcba', '#e2cca3', '#e9d5b4')
    z = z0
    while z < z1:
        h = rnd.uniform(6.4, 8.6)
        x = x0 - rnd.uniform(0, 8)
        while x < x1:
            w = rnd.uniform(9, 17)
            c = R[rnd.randrange(5)]
            kutu('tas', (x + w / 2, 0.75 + rnd.uniform(-0.06, 0.06), z + h / 2), (w - 0.55, 0.9, h - 0.55), malzeme('ts' + c, c, 0.95, gurultu=0.05, gurultu_olcek=0.35), pah=0.42, parca=4)
            x += w
        z += h


def yumak_rafi(x0, z0, n, m, g, h, rnd):
    """Duvar rafı: göz göz renk renk yumak ve katlanmış kilim."""
    W, H_ = n * g, m * h
    RK = (KIRMIZI, CIVIT, SAFRAN, YESIL, MOR, TURKUAZ, KIREMIT, KREM)
    kutu('ark', (x0 + W / 2, 0.0, z0 + H_ / 2), (W, 0.4, H_), malzeme('rafark', '#b98d5e', 0.9), pah=0.05)
    for i in range(n + 1):
        kutu('dk', (x0 + i * g, -2.4, z0 + H_ / 2), (0.8, 5.2, H_), CEVIZ(), pah=0.2)
    for j in range(m + 1):
        kutu('yt', (x0 + W / 2, -2.5, z0 + j * h), (W + 1.8, 5.6, 0.95), CEVIZ(), pah=0.25)
    for j in range(m):
        for i in range(n):
            z, cx = z0 + j * h + 0.5, x0 + (i + 0.5) * g
            if (i * 2 + j * 3) % 5 == 4:               # katlanmış kilimler
                for q in range(4):
                    M = RK[(i + j * 2 + q * 3) % 7]()
                    kutu('kt', (cx + rnd.uniform(-0.15, 0.15), -2.6, z + 0.75 + q * 1.35), (g * 0.74, 4.6, 1.25), M, pah=0.5, parca=6)
                    for s in (-1, 0, 1):
                        kutu('kz', (cx + s * g * 0.2, -4.86, z + 0.75 + q * 1.35), (g * 0.09, 0.2, 0.55), KREM(), pah=0.05)
            else:
                r = min(g * 0.245, h * 0.27)
                M = RK[(i * 3 + j * 5) % 8]
                for x, y, zz in ((-0.95, 0, 1), (0.95, 0, 1), (0, 0.2, 2.62)):
                    yumak_(cx + x * r, -3.0 + y, z + zz * r, r, (M if x or rnd.random() < 0.6 else RK[(i * 3 + j * 5 + 2) % 8])(), rnd)


KIL = (('o', 'o', 'o', 'o', 'o', 'o', 'o'), ('o', '.', 't', '.', 't', '.', 'o'), ('o', 't', '.', 'i', '.', 't', 'o'), ('o', '.', 'i', 'o', 'i', '.', 'o'), ('o', 't', '.', 'i', '.', 't', 'o'),
       ('o', '.', 't', '.', 't', '.', 'o'), ('o', 'o', 'o', 'o', 'o', 'o', 'o'))


def asili_kilim(cx, ust, k, desen, y=-0.5):
    """Askıda küçük kilim: kare kare dokuma, altı püsküllü."""
    RK = {'o': KIRMIZI, 'i': CIVIT, 't': SAFRAN, 's': YESIL, 'z': MOR, 'j': TURKUAZ, 'l': KIREMIT, '.': KREM}
    w, h = len(desen[0]) * k, len(desen) * k
    boru('cubuk', [(cx - w / 2 - 1.4, y - 0.3, ust + 0.4), (cx, y - 0.3, ust + 0.4), (cx + w / 2 + 1.4, y - 0.3, ust + 0.4)], (0.42,) * 3, CEVIZ2(), C.KOK, n=8, seg=14)
    for j, sat in enumerate(desen):
        for i, c in enumerate(sat):
            kutu('kk', (cx - w / 2 + (i + 0.5) * k, y, ust - (j + 0.5) * k), (k + 0.02, 0.5, k + 0.02), RK[c](), pah=0.02, parca=1)
            if c != '.':
                kutu('km', (cx - w / 2 + (i + 0.5) * k, y - 0.27, ust - (j + 0.5) * k), (k * 0.42, 0.06, k * 0.42), KREM() if c != 't' else malzeme('koyum', '#7a4a12', 0.9), pah=0.02, parca=1, rot=(0, 45, 0))
    for i in range(round(w / 0.9)):
        x = cx - w / 2 + (i + 0.5) * 0.9
        boru('ps', [(x, y, ust - h), (x, y - 0.1, ust - h - 1.7)], (0.16, 0.26), KREM(), C.KOK, n=5, seg=8)


def zemin_(x0, x1, z):
    """Tahta zemin: önden görünen ince bant."""
    for i in range(3):
        kutu('zt', ((x0 + x1) / 2, -4 - 7.0 * i, z - 0.6), (x1 - x0, 6.9, 1.2), malzeme('zemt%d' % (i % 2), ('#c89a68', '#bf9160')[i % 2], 0.6, kaplama=0.1, gurultu=0.05, gurultu_olcek=0.3), pah=0.12)
    kutu('sup', ((x0 + x1) / 2, -0.4, z + 1.2), (x1 - x0, 1.2, 2.6), CEVIZ(), pah=0.3)


def oda_yatay():
    """Bilgisayar ve yan telefon: solda pencere, sağda yumak rafı; orta ve alt köşeler boş (tezgâh, kilim, düğmeler gelir)."""
    rnd = random.Random(21)
    tas_duvar(-80, 80, -12, 84, rnd)
    EU.pencere(-73, -53, 36, 66)
    yumak_rafi(44.0, 40.0, 4, 3, 7.6, 8.4, rnd)
    asili_kilim(-40.5, 70, 2.0, KIL)
    kutu('hatil', (0, -1.6, 76.5), (170, 4.6, 4.4), CEVIZ(), pah=0.6)
    for i in range(9):
        kutu('kir', (-72 + i * 18, -8, 80.8), (3.4, 16, 3.6), CEVIZ2(), pah=0.5)
    zemin_(-82, 82, -2)
    pozla(-0.30)
    cekim('oda_yatay', 1536, 864, 768, 800, 1.25, 7)
    pozla(0)


def oda_dik():
    rnd = random.Random(33)
    tas_duvar(-39, 39, -14, 126, rnd)
    EU.pencere(-33, -15, 92, 116)
    yumak_rafi(6.0, 95.0, 4, 2, 7.0, 8.0, rnd)
    kutu('hatil', (0, -1.6, 121.5), (90, 4.6, 4.2), CEVIZ(), pah=0.6)
    zemin_(-40, 40, -2)
    pozla(-0.30)
    cekim('oda_dik', 720, 1280, 360, 1230, 1.5, 6)
    pozla(0)


isler = [yama(a) for a in ('i', 'o', 't', 's', 'z', 'j', 'l', 'krem', 'eski')]
isler += [('dikis', Y_.tepe(dikis)), ('kiris', kiris), ('dikme', dikme), puskul(False), puskul(True), ('mekik', mekik)]
isler += ziplar() + [('oda_yatay', oda_yatay), ('oda_dik', oda_dik)]
if __name__ == '__main__':
    calistir(isler, dunya=('#eef0f6', 0.55))
