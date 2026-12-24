"""Hafıza Kartları (Ağaç Apartmanı) çizimleri: on iki orman komşusu (büst: bekle, mutlu), bereli ve atkılı benzerleri, kapı takımı
(çerçeve, kanat, oda, perde), fenerli kapıcı baykuş, ağaç gövdesi, yaprak tacı, gece ormanı (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/hafiza-kartlari.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Kapı takımı hep aynı karede çekilir (88 × 100, eşiğin ortası (44, 90)): sahnede üst üste konur. Kapı boşluğu 68 × 76 çizim pikseli;
komşunun karesi tam o boşluktur, gövdesinin altı eşiğin ardında kalır. Hayvanların modeli Matematik Kafe ile Kelime Kurtarma'dan ödünç.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C  # noqa: E402

MK, KU = odunc('matematik-kafe'), odunc('kelime-kurtarma')
_kure, _boru = kure, boru


def kure(ad, yer, olcek, mal, eb=None, **k):            # sahipsiz parça sonraki çekimde de görünürdü: varsayılan sahip o çekimin kökü
    return _kure(ad, yer, olcek, mal, eb or C.KOK, **k)


def boru(ad, noktalar, yaricaplar, mal, eb=None, **k):
    return _boru(ad, noktalar, yaricaplar, mal, eb or C.KOK, **k)


S, COS, PI2 = math.sin, math.cos, 2 * math.pi
EG = 8
Kafa, agiz, burun, burunluk, SIYAH, PARLAK, BEYAZ = MK.Kafa, MK.agiz, MK.burun, MK.burunluk, MK.SIYAH, MK.PARLAK, MK.BEYAZ
ALTIN = lambda: malzeme('altin', '#ffb92e', 0.2, kaplama=0.8, r2='#ffe07a', aralik=(-1, 1), isima=0.08)


# ================================================================ komşular
def kollar(g, duygu, kol, el, r=0.62, omuz=(1.75, -0.35, 3.0), pati=None):
    """Beklerken iki eli eşiğe dayalı; sevinince elleri yanaklarının yanında."""
    P = {'bekle': ((-1.62, -2.55, 2.75), (1.62, -2.55, 2.75)), 'mutlu': ((-2.62, -2.05, 4.05), (2.62, -2.05, 4.05))}[duygu]
    for s, e in zip((-1, 1), P):
        o, e = Vector((s * omuz[0], omuz[1], omuz[2])), Vector(e)
        d = (o + e) / 2 + (Vector((s * 0.55, 0.1, -0.75)) if duygu == 'mutlu' else Vector((s * 0.75, -0.2, -0.35)))
        boru('kol', [o, d, e], (r, r * 0.92, r * 0.80), kol, g, n=20, seg=24)
        kure('el', e + Vector((0, -0.08, 0.02)), (r * 1.06, r * 0.96, r * 0.96), el, g, seg=36, hal=24)


MK.kollar = kollar


def kanatlar(g, duygu, a=None, b=None):
    """Kuşların kanatları: beklerken yanda, sevinince yanaklarının yanında; a, b: sol ve sağ uç."""
    mal = None
    for o in [o for o in g.children if o.name.startswith('kanat')]:
        mal = o.data.materials[0]
        sil(o)
    U = {'bekle': ((-2.35, -1.75, 2.2), (2.35, -1.75, 2.2)), 'mutlu': ((-3.05, -1.7, 4.7), (3.05, -1.7, 4.7))}[duygu]
    for s, u in zip((-1, 1), (a or U[0], b or U[1])):
        o, u = Vector((s * 1.85, -0.2, 3.2)), Vector(u)
        d = (o + u) / 2 + Vector((s * 0.55, -0.1, -0.5 if u.z > 3.2 else 0.1))
        boru('kanat', [o, d, u], (0.66, 0.86, 0.42), mal, g, n=26, seg=28, yassi=0.62)


def _kol(eb, mal, s, mutlu, omuz=(1.05, -0.35, 1.95), r=0.36, uc=None):
    x, y, z = omuz
    P = [(s * x, y, z), (s * (x + 0.55), y - 0.35, z - 0.10), (s * (x + 0.36), y - 0.75, z + 0.32)] if mutlu else [(s * x, y, z), (s * (x + 0.20), y - 0.55, z - 0.45), (s * (x - 0.14), -1.42, 1.56)]
    boru('kol', P, (r, r * 0.92, r * 0.86), mal, eb, n=20, seg=18)
    kure('el', P[-1], (r * 1.08,) * 3, uc or mal, eb, seg=22, hal=14)


KU.kol = _kol
YAVRU = {'kuzu': ('#ffe9f2', '#ffffff', '#ffd9c0'), 'kopek': ('#e39a4a', '#f7c583', '#8f5226', '#fff1dc'), 'koala': ('#8b98b5', '#b9c3da', '#f4eefc')}


def yavru(tur):
    def f(g, d, e):
        q = bos('q', g, (0, 0, -0.02))
        o = {'koala': 1.62}.get(tur, 1.80)
        q.scale = (o,) * 3
        q.location.z = (1.80 - o) * 2.9
        getattr(KU, tur)(YAVRU[tur], d == 'mutlu', q)
        for k in q.children:
            if tur == 'kopek' and k.name.startswith('leke'):                    # beyaz leke gözün ardında kalsın: göz yarım görünmesin
                k.location.y, k.scale.x = k.location.y + 0.13, k.scale.x * 1.06
            if tur == 'kopek' and d == 'mutlu' and k.name.startswith('kulak'):
                k.rotation_euler = (0, math.radians(-math.copysign(34, k.location.x)), 0)
            if tur == 'koala' and k.name.startswith(('kulak', 'kulakic')):      # kulaklar kapı boşluğuna sığsın
                k.scale.x, k.location.z = 0.80, -0.30
    return f


def tilki(g, d, e):
    T, B, KY = malzeme('tilki', '#ee7b2b', 0.65, sss=0.08, r2='#ff9f4d', aralik=(-2, 2)), malzeme('tilkib', '#fff4e2', 0.7, sss=0.1), malzeme('tilkik', '#5a2f22', 0.6)
    YL, YL2 = malzeme('tilkiy', '#2f8f7f', 0.75), malzeme('tilkiy2', '#226f63', 0.75)
    MK.govde(g, YL)
    MK.halka(1.62, 3.55, 0.42, YL2, g, ry=1.45)
    kollar(g, d, YL, KY)
    k = Kafa(g, 5.35, 2.78, 2.30, 2.10, T, e, sekil=lambda x, y, z: (x * (1 + 0.10 * z), y, z))
    for s in (-1, 1):
        q = bos('kulak', k.g, (s * 1.72, 0.1, 1.35), (0, s * 20, 0))
        siv = lambda x, y, z: (x * (1 - 0.62 * max(-0.3, z)), y, z)
        kure('kulak', (0, 0, 0.72), (1.02, 0.50, 1.75), malzeme('tkulak', '#ee7b2b', 0.65, r2='#5a2f22', aralik=(0.55, 1.15)), q, sekil=siv, seg=44, hal=30)
        kure('kulic', (0, -0.30, 0.50), (0.58, 0.28, 1.12), malzeme('tkulaki', '#ffd9bd', 0.7), q, sekil=siv, seg=40, hal=26)
        k.tak('yanak', s * 1.42, -0.78, (1.22, 0.30, 0.92), B, -0.10, don=-s * 24)
        k.tak('kas', s * 1.05, 0.98, (0.42, 0.10, 0.15), B, 0.0, don=s * 10)
    y = burunluk(k, -0.88, B, 0.76, 0.46, 0.20)
    burun(k, -0.42, 0.38, SIYAH())
    agiz(k.g, 0, y, -0.82, d, 0.52)
    k.gozler(1.12, 0.14, 0.45, d)
    k.allik(1.95, -0.62, 0.36)


def ayi(g, d, e):
    T, T2, B = malzeme('ayi', '#8f5529', 0.75, sss=0.1, r2='#b0713c', aralik=(-2, 2)), malzeme('ayi2', '#74421d', 0.75), malzeme('ayib', '#f0cf9d', 0.7, sss=0.12)
    TU, TU2 = malzeme('ayit', '#4a7fd0', 0.7), malzeme('ayit2', '#35629f', 0.7)
    MK.govde(g, T)
    MK.kure('tulum', (0, -0.12, 1.25), (2.02, 1.66, 2.10), TU, g, seg=60, hal=40)
    for s in (-1, 1):
        MK.ustune(g, [(s * 1.10, 3.75), (s * 1.05, 2.9), (s * 1.0, 2.2)], (0.24, 0.26, 0.26), TU2, dis=0.12, yassi=0.6)
    kollar(g, d, T, T)
    k = Kafa(g, 5.35, 2.78, 2.35, 2.22, T, e)
    for s in (-1, 1):
        kure('kulak', (s * 1.88, 0.2, 1.72), (0.92, 0.55, 0.90), T, k.g, seg=40, hal=26)
        kure('kulic', (s * 1.86, -0.22, 1.68), (0.56, 0.32, 0.56), B, k.g, seg=32, hal=20)
    kure('burunluk', (0, k.y(0, -0.78) + 0.05, -0.80), (1.22, 0.72, 0.88), B, k.g, seg=56, hal=36)
    kure('burun', (0, k.y(0, -0.40) - 0.62, -0.36), (0.48, 0.30, 0.34), SIYAH(), k.g, seg=32, hal=20)
    agiz(k.g, 0, k.y(0, -0.78) - 0.66, -0.80, d, 0.50)
    k.gozler(1.08, 0.24, 0.44, d)
    k.allik(1.78, -0.52, 0.40)


def kurbaga(g, d, e):
    Y, Y2, A = malzeme('kurb', '#5cb53c', 0.40, kaplama=0.4, r2='#97dd5c', aralik=(-1.8, 1.8), sss=0.08), malzeme('kurb2', '#48962f', 0.45, kaplama=0.3), malzeme('kurba', '#f4f3bd', 0.5, sss=0.1)
    YM, YM2 = malzeme('kurby', '#ffc53a', 0.4, kaplama=0.5), malzeme('kurby2', '#e39a1c', 0.45, kaplama=0.4)
    MK.govde(g, YM)
    for z in (3.0, 2.3):
        kure('dugme', (0, MK.govde_y(0, z) - 0.02, z), (0.20, 0.12, 0.20), YM2, g, seg=20, hal=12)
    MK.halka(1.75, 3.50, 0.46, YM2, g, ry=1.55)
    kollar(g, d, YM, Y)
    k = Kafa(g, 5.05, 2.95, 2.35, 1.72, Y, e, sekil=lambda x, y, z: (x, y, z * (1 - 0.10 * max(0, -z))))
    k.tak('cene', 0, -0.92, (2.05, 0.40, 0.70), A, -0.16)
    for s in (-1, 1):
        kure('gozt', (s * 1.36, -0.45, 1.55), (1.10, 0.98, 1.08), Y, k.g, seg=44, hal=30)
        if d == 'mutlu':
            boru('gulgoz', [(s * 1.36 + 0.60 * u, -1.40 + 0.16 * u * u, 1.45 + 0.52 * (1 - u * u)) for u in [q / 3 - 1 for q in range(7)]], (0.10, 0.15, 0.17, 0.18, 0.17, 0.15, 0.10), SIYAH(), k.g, n=26, seg=12)
        else:
            kure('ak', (s * 1.36, -1.02, 1.62), (0.76, 0.52, 0.80), BEYAZ(), k.g, seg=40, hal=26)
            kure('bebek', (s * 1.30, -1.40, 1.60), (0.46, 0.24, 0.56), SIYAH(), k.g, seg=32, hal=20)
            kure('isik', (s * 1.30 - 0.14, -1.62, 1.84), (0.16, 0.07, 0.19), PARLAK(), k.g, seg=16, hal=10)
        k.tak('delik', s * 0.24, 0.22, (0.09, 0.06, 0.12), Y2, 0.0)
        kure('benek', (s * 2.05, -0.5, 0.72), (0.34, 0.30, 0.20), Y2, k.g, seg=20, hal=12)
    if d == 'mutlu':
        N = 24
        kure('agiz', (0, k.y(0, -0.60) - 0.05, -0.52), (1.42, 0.34, 0.82), MK.AGIZ(), k.g, sekil=lambda x, y, z: (x, y, min(z, 0.10)), seg=N * 2, hal=30)
        kure('dil', (0, k.y(0, -0.9) - 0.22, -0.98), (0.72, 0.26, 0.30), MK.DIL(), k.g, seg=30, hal=18)
    else:
        boru('gulus', [(x, k.y(x, -0.42 - 0.50 * (1 - (x / 1.75) ** 2), 0.04), -0.42 - 0.50 * (1 - (x / 1.75) ** 2)) for x in (-1.75, -1.2, -0.6, 0, 0.6, 1.2, 1.75)], (0.06, 0.10, 0.11, 0.11, 0.11, 0.10, 0.06), malzeme('kagiz', '#2c5a1e', 0.5), k.g, n=36, seg=10)
    k.allik(2.15, -0.35, 0.36)


TUR = dict(tavsan=MK.tavsan, rakun=MK.rakun, panda=MK.panda, kaplumbaga=MK.kaplumbaga, kedi=MK.kedi, penguen=MK.penguen,
           kopek=yavru('kopek'), koala=yavru('koala'), kuzu=yavru('kuzu'), tilki=tilki, ayi=ayi, kurbaga=kurbaga)
# (ölçek, aşağı kaydırma): kulaklı ve şapkalılar da aynı boşluğa sığsın, yüzler aynı boyda dursun
BOY = dict(tavsan=(0.86, 0.35), rakun=(1.0, 0.0), panda=(0.98, 0.0), kaplumbaga=(0.98, 0.0), kedi=(1.0, 0.0), penguen=(1.0, 0.0), kopek=(1.0, 0.0), koala=(1.0, 0.0), kuzu=(1.0, 0.0), tilki=(0.96, 0.05), ayi=(1.0, 0.0), kurbaga=(1.0, 0.15))
BERE_YER = dict(kopek=(0, -0.55, 7.12, 1.82, 1.72), ayi=(0, -0.10, 6.95, 1.86, 1.80), penguen=(0, -0.10, 7.05, 1.98, 1.85))


def bere(g, tur):
    """Kırmızı örgü bere, beyaz ponpon."""
    x, y, z, a, b = BERE_YER[tur]
    R, R2, B = malzeme('bere_k', '#d92f2f', 0.8, r2='#f0564a', aralik=(0, 1.4)), malzeme('bere_k2', '#fff4e6', 0.85), malzeme('ponpon', '#ffffff', 0.95, sss=0.2)
    b_ = bos('bere', g, (x, y, z), (-6, 4, 0))
    n = 40
    kure('tac', (0, 0, 0.10), (a, b, 1.62), R, b_, sekil=lambda p, q, w: (p * (1 + 0.03 * COS(12 * math.atan2(q, p))), q * (1 + 0.03 * COS(12 * math.atan2(q, p))), max(w, -0.05)), seg=96, hal=48)
    boru('serit', [(a * 1.02 * COS(PI2 * i / n), b * 1.02 * S(PI2 * i / n), 0.12) for i in range(n + 1)], [0.40] * (n + 1), R2, b_, n=120, seg=20, kabart=lambda t, q: 1 + 0.06 * COS(PI2 * 30 * t))
    kaynastir('ponpon', [(0, 0, 1.92, 0.52)] + [(0.40 * COS(PI2 * i / 7), 0.40 * S(PI2 * i / 7), 1.92 + 0.22 * (i % 2 * 2 - 1), 0.30) for i in range(7)], B, b_, aralik=0.07, yumusat=3)


def atki(g, tur):
    """Yeşil-beyaz çizgili kalın atkı, bir ucu önde sallanır."""
    A1, A2 = malzeme('atkiy1', '#1f9a62', 0.85), malzeme('atkiy2', '#fff8e8', 0.85)
    a, b, z, yy = {'kopek': (2.18, 2.44, 3.40, -0.45), 'ayi': (1.82, 1.78, 3.42, -0.10), 'penguen': (1.72, 1.66, 3.55, 0.0)}[tur]
    n = 14
    for i in range(n):
        a0, a1 = PI2 * i / n, PI2 * (i + 1) / n
        boru('atki', [(a * COS(a0 + (a1 - a0) * t), yy + b * S(a0 + (a1 - a0) * t), z - 0.14 * S(a0 + (a1 - a0) * t) * -1) for t in (0, 0.5, 1)], (0.80 if tur == 'kopek' else 0.72,) * 3, A2 if i % 2 else A1, g, n=8, seg=20)
    for j in range(3):
        kutu('atkiuc', (0.95 + 0.05 * j, yy - b - 0.52 + 0.02 * j, z - 0.62 - 0.52 * j), (1.02, 0.42, 0.54), A1 if j % 2 else A2, eb=g, pah=0.13, rot=(6, 5, 0))


def komsu(tur, duygu, ek=None):
    ad = f'{tur}{"_" + ek if ek else ""}_{duygu}'

    def f():
        o, asagi = BOY[tur]
        g = bos('g', C.KOK, (0, 0, (0.22 if duygu == 'mutlu' else 0.0) - asagi + (1 - o) * 3.2))
        g.scale = (o,) * 3
        TUR[tur](g, duygu, {'bekle': (3, 3, 0), 'mutlu': (-5, 0, 0)}[duygu])
        if tur == 'penguen':
            for q in [q for q in g.children if q.name.startswith('atki')]:
                sil(q)
            kanatlar(g, duygu)
            if ek == 'bere':
                for q in [q for kf in g.children if kf.name.startswith('kafa') for q in kf.children if q.name.startswith('tel')]:
                    sil(q)
        if ek:
            {'bere': bere, 'atki': atki}[ek](g, tur)
        cekim(ad, 68, 76, 34, 98, 4, EG)
    return ad, f


# ================================================================ kapı takımı: boşluk x ±3.4, z 0…7.6, üst köşeleri yuvarlak
def kemer(p=0.0, r=2.9, alt=0.0, n=14):
    """Boşluğun çevresi, p kadar dışarıda: sol alttan sağ alta."""
    g, t, r = 3.4 + p, 7.6 + p, r + p
    L = [(-g, alt)] + [(-g + r - r * COS(math.pi / 2 * i / n), t - r + r * S(math.pi / 2 * i / n)) for i in range(n + 1)]
    return L + [(-x, z) for x, z in L[::-1]]


def kapi_cek(ad, kat=3.4):
    cekim(ad, 88, 100, 44, 90, kat, 5)


def cerceve():
    """Bal rengi ahşap kemer, taş eşik, köşede yosun ve minik mantar."""
    A1, A2, IC = malzeme('cer', '#e0a765', 0.6, r2='#f4c98b', aralik=(0, 8.5), gurultu=0.06, gurultu_olcek=0.8), malzeme('cer2', '#a86b38', 0.65), malzeme('cer3', '#7a4a26', 0.7)
    boru('ic', [(x, 0.35, z) for x, z in kemer(0.12, alt=-0.2)], [0.34] * 32, IC, n=110, seg=14)
    boru('dis', [(x, -0.15, z) for x, z in kemer(0.50, alt=-0.1)], [0.52] * 32, A1, n=130, seg=20, kabart=lambda t, a: 1 + 0.035 * COS(PI2 * 9 * t))
    for i in (3, 9, 16, 22, 28):                                   # kemerin ek yerleri
        x, z = kemer(0.50, alt=-0.1)[i]
        kure('civi', (x, -0.68, z), (0.15, 0.09, 0.15), A2, seg=18, hal=10)
    levha('esik', yuvarlak(-4.35, 4.35, -0.98, 0.10, 0.38), 1.9, malzeme('esik', '#b98a5c', 0.7, r2='#dcb283', aralik=(-0.8, 0.2), gurultu=0.08, gurultu_olcek=1.2), y=-0.2, pah=0.22)
    Y = malzeme('yosun', '#4f9a4a', 0.9, r2='#86c766', aralik=(-0.5, 1.1), sss=0.08)
    kaynastir('yosun', [(-3.95, -1.0, -0.12, 0.50), (-3.40, -1.12, -0.18, 0.36), (-4.12, -0.85, 0.42, 0.34), (-2.98, -1.12, -0.24, 0.22)], Y, aralik=0.08, yumusat=4)
    MS, MB = malzeme('msap', '#fff0d6', 0.7), malzeme('mbas', '#e8503a', 0.45, kaplama=0.4)
    for x, z, o in ((3.78, 0.02, 1.0), (4.18, 0.0, 0.66)):
        boru('msap', [(x, -1.0, z), (x, -1.02, z + 0.62 * o)], (0.16 * o, 0.13 * o), MS, n=6, seg=12)
        kure('mbas', (x, -1.02, z + 0.62 * o), (0.44 * o, 0.42 * o, 0.36 * o), MB, sekil=lambda a, b, c: (a, b, max(c, -0.15)), seg=28, hal=18)
        kure('mben', (x - 0.12 * o, -1.40 * 1.0 if o == 1 else -1.29, z + 0.78 * o), (0.09 * o,) * 3, BEYAZ(), seg=12, hal=8)
    kapi_cek('cerceve')


KAPI = {'kirmizi': ('#d3452f', '#ea6a4a', '#9c2c1c'), 'turkuaz': ('#1d9a98', '#46bdb4', '#0f6b6c'), 'sari': ('#eba92a', '#ffcb58', '#b2750e'), 'mor': ('#8458cc', '#a981ea', '#5c3a99'), 'yesil': ('#5fa63c', '#8acb5a', '#3f7626')}


def kanat(r):
    """Kapının kanadı: dört dikme tahta, iki kuşak, yuvarlak pencerecik, altın tokmak."""
    def f():
        r1, r2, r3 = KAPI[r]
        T = [malzeme(f'kt{r}{i}', a, 0.5, kaplama=0.25, r2=r2, aralik=(-2, 9), gurultu=0.05, gurultu_olcek=0.7) for i, a in enumerate((r1, r1))]
        KO, AR = malzeme('kk' + r, r3, 0.55, kaplama=0.2), malzeme('ka' + r, r3, 0.7)
        tepe = lambda x: 7.6 - 2.9 + math.sqrt(max(0, 2.9 ** 2 - max(0, abs(x) - 0.5) ** 2))
        levha('arka', kemer(0.0), 0.3, AR, y=0.6, pah=0.05)
        g = 6.8 / 4
        for i in range(4):
            a, b = -3.4 + g * i + 0.05, -3.4 + g * (i + 1) - 0.05
            ust = [(a + (b - a) * k / 8, tepe(a + (b - a) * k / 8) - 0.04) for k in range(9)]
            levha('tahta', [(a, 0.03), (b, 0.03)] + ust[::-1], 0.7, T[i % 2], y=0.30 + 0.05 * (i % 2), pah=0.14)
        for z in (1.35, 5.05):
            levha('kusak', yuvarlak(-3.12, 3.12, -0.36, 0.36, 0.16), 0.35, KO, y=-0.16, pah=0.10, yer=(0, z))
            for x in (-2.55, -0.85, 0.85, 2.55):
                kure('civi', (x, -0.36, z), (0.15, 0.10, 0.15), ALTIN(), seg=16, hal=10)
        N = 40                                                      # yaprak biçimli küçük süs yerine: yuvarlak camlı göz
        boru('goz', [(0.86 * COS(PI2 * i / N), -0.42, 3.30 + 0.86 * S(PI2 * i / N)) for i in range(N + 1)], [0.20] * (N + 1), ALTIN(), n=80, seg=14)
        kure('cam', (0, -0.18, 3.30), (0.84, 0.18, 0.84), malzeme('kcam', '#2d3b78', 0.12, kaplama=0.9, r2='#5b72c0', aralik=(-0.8, 0.8)), seg=40, hal=20)
        kure('parilti', (-0.30, -0.37, 3.62), (0.16, 0.05, 0.24), PARLAK(), rot=(0, 34, 0), seg=16, hal=10)
        kure('tabla', (2.45, -0.20, 3.05), (0.42, 0.14, 0.62), KO, seg=28, hal=16)
        kure('tokmak', (2.45, -0.62, 3.05), (0.36, 0.34, 0.36), ALTIN(), seg=28, hal=18)
        kapi_cek('kanat_' + r)
    return 'kanat_' + r, f


def oda(ad, r1, r2, guc, lamba):
    """Kapının ardı: tahta duvar ve asma lamba (los: gece, isik: bulundu)."""
    def f():
        D = malzeme('oda' + ad, r1, 0.9, r2=r2, aralik=(0, 7.5), isima=guc)
        for i in range(5):
            kutu('t', (-3.2 + 1.6 * i, 1.2, 4.0), (1.56, 0.4, 9.0), D, pah=0.12)
        if lamba:
            boru('ip', [(0, 0.5, 8.4), (0, 0.5, 7.3)], (0.05, 0.05), malzeme('odaip', '#8a5a2a', 0.8), n=4, seg=8)
            kure('lamba', (0, 0.5, 7.0), (0.55, 0.4, 0.40), malzeme('odalam', '#fffbe0', 0.4, isima=1.2), seg=28, hal=16)
            for x, z in ((-2.6, 6.2), (-1.35, 6.75), (1.35, 6.75), (2.6, 6.2)):
                levha('flama', [(-0.42, 0.3), (0.42, 0.3), (0, -0.55)], 0.12, malzeme('fl%d' % (x * 100), {-2.6: '#ff6f59', -1.35: '#4bbfb5', 1.35: '#ffffff', 2.6: '#ff9ec4'}[x], 0.7, isima=0.2), y=0.4, pah=0.03, yer=(x, z))
            boru('flip', [(-3.6, 0.4, 6.75), (-1.35, 0.4, 7.1), (1.35, 0.4, 7.1), (3.6, 0.4, 6.75)], (0.05,) * 4, malzeme('odaip', '#8a5a2a', 0.8), n=20, seg=8)
        kapi_cek('oda_' + ad, 2.6)
    return 'oda_' + ad, f


def perde():
    """Işıklı perde: önüne komşunun gölgesi düşer."""
    P = malzeme('perde', '#cfc6f2', 0.9, r2='#f4f0ff', aralik=(-0.5, 7.8), isima=0.22)
    n, v, f = 90, [], []
    for i in range(n + 1):
        x = -3.9 + 7.8 * i / n
        for z in (-0.6, 8.2):
            v.append((x, 0.55 + 0.34 * COS(x * 3.6 + (0.4 if z < 1 else 0)), z))
    f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
    nesne('perde', v, f, P, C.KOK)
    kapi_cek('oda_perde', 2.6)


# ================================================================ kapıcı baykuş
def fener(eb, yer, o=0.62, don=(0, 0, 0)):
    f = bos('fener', eb, yer, don)
    f.scale = (o,) * 3
    G = malzeme('fgov', '#3a4a86', 0.4, kaplama=0.5, r2='#5c71bb', aralik=(-1, 1))
    boru('sap', [(-1.35, 0, -2.2), (-1.45, 0, -1.1), (0, 0, -0.1), (1.45, 0, -1.1), (1.35, 0, -2.2)], (0.13,) * 5, G, f, n=30, seg=8)
    MK.dondur('kapak', [(0.35, -1.55), (0.95, -1.85), (1.55, -2.25), (1.60, -2.50), (1.2, -2.6)], G, f)
    MK.dondur('cam', [(1.02, -2.55), (1.40, -3.1), (1.46, -3.9), (1.12, -4.75)], malzeme('fcam', '#ffd45e', 0.25, kaplama=0.4, isima=1.1, r2='#fff3c0', aralik=(-4.7, -2.6)), f)
    for a in (-2.35, -0.79):
        boru('tel', [(1.22 * COS(a), 1.22 * S(a), -2.5), (1.58 * COS(a), 1.58 * S(a), -3.6), (1.28 * COS(a), 1.28 * S(a), -4.8)], (0.10,) * 3, G, f, n=12, seg=8)
    MK.dondur('taban', [(1.15, -4.7), (1.62, -4.95), (1.68, -5.45), (1.45, -5.7)], G, f)


def baykus(poz):
    def f():
        malzeme('bay', '#c98548', 0.75, sss=0.05, r2='#e6ad70', aralik=(-2, 2.5))
        malzeme('bay2', '#9a5c30', 0.75)
        malzeme('bayy', '#ffedd0', 0.7, sss=0.1)
        d = 'mutlu' if poz == 'sevin' else 'bekle'
        g = bos('g', C.KOK, (0, 0, 1.45))
        MK.baykus(g, d, {'bekle': (3, 4, 0), 'sevin': (-6, 0, 0), 'isaret': (2, 8, 14)}[poz])
        for o in [o for o in g.children if o.name.startswith('papyon')]:
            sil(o)
        U = {'bekle': ((-2.95, -1.7, 2.7), (2.45, -1.4, 0.9)), 'sevin': ((-3.7, -0.9, 6.3), (3.7, -0.9, 6.3)), 'isaret': ((-2.95, -1.7, 2.7), (4.75, -1.0, 4.35))}[poz]
        kanatlar(g, d, *U)
        fener(g, (U[0][0] - 0.25, U[0][1] - 0.35, U[0][2] + 0.15), 0.60, (0, {'sevin': 16}.get(poz, 0), 0))
        KR, KR2 = malzeme('kep', '#c23a4a', 0.6, r2='#e0596a', aralik=(0, 1.4)), malzeme('kep2', '#ffc53a', 0.4, kaplama=0.5)
        MK.halka(1.45, 3.62, 0.34, KR, g, ry=1.32)
        kf = next(o for o in g.children if o.name.startswith('kafa'))
        b = bos('kep', kf, (0, -0.05, 1.98), (-4, 0, 0))            # kapıcı kepi
        MK.dondur('kep', [(1.42, 0.0), (1.46, 0.12), (1.40, 0.95), (1.24, 1.12), (0.4, 1.20)], KR, b)
        MK.halka(1.46, 0.22, 0.17, KR2, b)
        kure('kepd', (0, -0.1, 1.24), (0.24, 0.24, 0.18), KR2, b, seg=20, hal=12)
        AY = malzeme('gaga', '#ffae2b', 0.35, kaplama=0.5)
        for s in (-1, 1):
            for q in (-0.42, 0, 0.42):
                boru('parmak', [(s * 0.95, -0.5, -0.82), (s * 0.95 + q * 0.7, -1.2, -1.10), (s * 0.95 + q * 1.5, -1.85, -1.42)], (0.34, 0.32, 0.26), AY, g, n=12, seg=14)
        cekim('baykus_' + poz, 128, 140, 64, 126, 3, EG)
    return 'baykus_' + poz, f


def yaprakcik(mal, yer, rot, boy, eb=None):
    MK.yaprak(yer, boy, rot, mal, 0.52, eb or C.KOK)


def dal():
    """Baykuşun tüneği: sağdan (ağaçtan) sola uzanan dal."""
    G = malzeme('dal', '#6d4a45', 0.85, r2='#96695a', aralik=(-1.2, 1.2), gurultu=0.10, gurultu_olcek=1.4)
    boru('dal', [(-12.0, 0, 1.0), (-8.0, 0, -0.1), (-2, 0, -0.35), (5, 0, -0.35), (12, 0, -1.3), (17, 0, -3.2)], (0.35, 0.72, 0.98, 1.20, 1.6, 2.3), G, n=80, seg=24, kabart=lambda t, a: 1 + 0.06 * COS(4 * a + 9 * t))
    boru('dalcik', [(-7.0, 0, 0), (-8.4, -0.3, -1.6), (-10.4, -0.4, -2.6)], (0.42, 0.32, 0.14), G, n=24, seg=16)
    Y1, Y2 = malzeme('yap1', '#2f8a6d', 0.6, kaplama=0.2, sss=0.08), malzeme('yap2', '#4fae7c', 0.6, kaplama=0.2, sss=0.08)
    rnd = random.Random(5)
    for x, z, q in ((-12.0, 1.1, 8), (-10.6, -2.8, 7), (-9.6, 0.4, 4)):
        for i in range(q):
            yaprakcik((Y1, Y2)[i % 2], (x + rnd.uniform(-0.3, 0.4), -0.9 - 0.1 * i, z + rnd.uniform(-0.3, 0.3)), (rnd.uniform(60, 115), 360 * i / q + rnd.uniform(-18, 18), rnd.uniform(-20, 20)), rnd.uniform(1.9, 2.7))
    cekim('dal', 340, 90, 170, 40, 2, EG)


# ================================================================ ağaç, taç, orman
def agac():
    """Kocaman gövde: 1400 × 900; ortası düz ve sakin (kapılar orada), iki yanı yuvarlak, dibi köklü. Sahne ortadan keser ya da uzatır."""
    H, NX, NZ = 92.0, 560, 230
    rnd = random.Random(3)
    # kabuk yarıkları: aralıkları ve boyları düzensiz, hafif eğri; (x, alt, üst, en, derinlik, faz)
    Y, x = [], -80
    while x < 80:
        z0 = rnd.uniform(-20, 60)
        Y.append((x, z0, z0 + rnd.uniform(26, 70), rnd.uniform(0.42, 0.95), rnd.uniform(0.55, 1.0), rnd.uniform(0, 6)))
        x += rnd.uniform(1.5, 3.4)
    v, f, dr = [], [], []
    for j in range(NZ + 1):
        z = -3 + H * j / NZ
        W = 58 + 11.0 * math.exp(-max(0, z) / 5.5) + 5.0 * math.exp(-max(0, 88 - z) / 9)
        kok = max(0, 1 - z / 13) ** 1.6 if z > 0 else 1.0
        aktif = [(yx + 0.55 * S(z * 0.085 + fz) + 0.22 * S(z * 0.27 + 2 * fz), en, dd * min(1, max(0, (z - a) / 5)) * min(1, max(0, (b - z) / 5))) for yx, a, b, en, dd, fz in Y if a < z < b]
        for i in range(NX + 1):
            u = 2 * i / NX - 1
            x = u * W
            yan = 1 - (1 - abs(u) ** 5) ** 0.5                       # kenarda arkaya kıvrılır
            c = 0.0
            for yx, en, dd in aktif:
                k = (x - yx) / en
                if -3 < k < 3:
                    c = max(c, dd * math.exp(-k * k))
            ince = 0.5 + 0.5 * COS(x * 3.1 + 0.8 * S(z * 0.21 + x * 0.3))
            y = 16 * yan + 0.95 * c - 0.10 * ince - kok * 3.4 * (0.5 + 0.5 * COS(u * W / 60 * PI2 * 3.2)) - kok * 2
            v.append((x, y, z))
            dr.append(1 - 0.86 * c - 0.14 * ince)
    for j in range(NZ):
        for i in range(NX):
            a = j * (NX + 1) + i
            f.append((a, a + 1, a + NX + 2, a + NX + 1))
    nesne('govde', v, f, malzeme('kabuk', '#3b2838', 0.95, r2='#63474d', nitelik='d', aralik=(0.05, 0.95), gurultu=0.07, gurultu_olcek=0.12), C.KOK, nitelik={'d': dr})
    # kenar süsleri: raf mantarları, yosun, sarmaşık (orta boş kalır)
    RM, RM2 = malzeme('raf', '#c4552f', 0.5, kaplama=0.3, r2='#ec9450', aralik=(-0.1, 1.0)), malzeme('raf2', '#f6dcb4', 0.7)
    for s, z, o in ((-1, 36, 1.7), (-1, 31, 1.25), (1, 52, 1.8), (1, 46.8, 1.35), (1, 42.8, 1.0)):
        b = bos('raf', C.KOK, (s * (55.4 - 0.4 * o), 0.6, z), (-4, s * 7, s * -14))
        b.scale = (o,) * 3
        kure('raf', (0, 0, 0), (2.4, 2.0, 1.15), RM, b, sekil=lambda x, y, z_: (x, y, max(z_, -0.12)), seg=48, hal=24)
        kure('alt', (0, -0.05, -0.10), (2.1, 1.75, 0.6), RM2, b, sekil=lambda x, y, z_: (x, y, min(z_, 0.1)), seg=40, hal=18)
    YS = malzeme('yosunb', '#1f5c50', 0.95, r2='#4b9a72', aralik=(-1, 9), sss=0.05)
    for x0, x1 in ((-66, -44), (42, 66)):
        T = []
        for i in range(20):
            x = x0 + (x1 - x0) * i / 19
            T.append((x, -5.8 + 0.07 * abs(x) * (abs(x) > 52), rnd.uniform(-0.8, 1.2), rnd.uniform(1.2, 2.4)))
        kaynastir('yosun', T, YS, aralik=0.28, yumusat=4)
    Y1, Y2 = malzeme('sar1', '#25745f', 0.6, kaplama=0.2), malzeme('sar2', '#3f9a72', 0.6, kaplama=0.2)
    SP = malzeme('sars', '#2f5a48', 0.8)
    for s, z0, z1 in ((-1, 90, 52), (1, 90, 64), (-1, 3, 20)):
        yol = lambda u: s * (54.0 + 1.6 * S(u * 13.6))
        boru('sarmasik', [(yol(q / 16), -1.0, z0 + (z1 - z0) * q / 16) for q in range(17)], [0.28] * 17, SP, n=80, seg=8)
        n = round(abs(z1 - z0) * 0.62)
        for q in range(n):
            u = q / (n - 1)
            yaprakcik((Y1, Y2)[q % 2], (yol(u), -1.6, z0 + (z1 - z0) * u), (rnd.uniform(62, 112), (0 if q % 2 else 180) + rnd.uniform(-10, 60) * (1 if q % 2 else -1), rnd.uniform(-20, 20)), rnd.uniform(2.6, 4.0))
    cekim('agac', 1400, 900, 700, 872, 1.15, 4)


def tac():
    """Yaprak tacı: 1600 × 250, üst kenarı ekranın üstü; öbek öbek, altı salkım salkım. Öndeki kat koyu, arkadan sarkan açık."""
    rnd = random.Random(9)
    for y, z0, R, r1, r2, yr in ((10, -1.5, 5.0, '#256a5c', '#4d9f78', ('#3f9373', '#66b888')), (3, 3.5, 5.6, '#1b4f4b', '#357f68', ('#2d7562', '#4b9c78')), (-4, 9.0, 6.0, '#123a3b', '#245f55', ('#1f5a50', '#337866'))):
        T, L, x = [], [], -88
        while x < 88:
            q = R * rnd.uniform(0.80, 1.18)
            cz = z0 + rnd.uniform(-2.0, 1.6)
            T.append((x, y, cz, q * 0.92))
            for i in range(15):                                      # öbeğin yüzü: küçük yaprak kümeleri
                a, b = PI2 * i / 15 + rnd.uniform(-0.2, 0.2), rnd.choice((0.25, 0.6, 0.95))
                T.append((x + q * COS(a) * b, y - q * (1 - b * b) ** 0.5 * 0.8, cz + q * S(a) * b, q * rnd.uniform(0.26, 0.38)))
                if i % 3 == 0:
                    L.append((x + q * COS(a) * b * 1.05, y - q * (1 - b * b) ** 0.5 * 0.8 - q * 0.34, cz + q * S(a) * b * 1.05, math.degrees(-a)))
            x += q * rnd.uniform(1.15, 1.5)
        T += [(k, y + 3, z0 + 9, 7) for k in range(-90, 91, 8)]
        kaynastir('tac', T, malzeme('tac' + r1, r1, 0.9, r2=r2, aralik=(z0 - R, z0 + R), sss=0.05), aralik=0.42, yumusat=2, seg=16, hal=10)
        M = [malzeme('ty' + c, c, 0.6, kaplama=0.12, sss=0.06) for c in yr]
        for px, py, pz, a in L:
            yaprakcik(rnd.choice(M), (px, py, pz), (rnd.uniform(55, 120), a + rnd.uniform(-40, 40), rnd.uniform(-25, 25)), rnd.uniform(2.6, 4.2))
    cekim('tac', 1600, 250, 800, 125, 1.15, 4)


def orman():
    """Gece ormanı: lacivert gök, yıldız, sisli ağaç sıraları, ay ışıklı çayır, parlayan mantarlar (1600 × 900). Uzaktaki yukarı kayar: ekran = z + 0,14 y."""
    rnd = random.Random(21)
    BT, SN = odunc('bilgi-takimi'), odunc('sayi-ninja')
    BT.C.KOK = C.KOK
    levha('gok', [(-100, -60), (100, -60), (100, 70), (-100, 70)], 0.4, malzeme('gok', '#2f4796', 1.0, r2='#0b1136', eksen='y', aralik=(-14, 46), isima=0.55), y=230, pah=0.05)
    for _ in range(120):
        r = rnd.choice((0.13, 0.16, 0.16, 0.22, 0.32))
        kure('yildiz', (rnd.uniform(-80, 80), 224, 43 - 46 * rnd.random() ** 1.5), (r, r, r), malzeme('yildizi', '#fff6d6', 0.5, isima=2.2), seg=10, hal=8)
    for x, r, b in ((-66, 44, 22), (-8, 50, 17), (52, 46, 24)):
        kure('sirt', (x, 190, -20), (r, 10, b), malzeme('sirt', '#1f2f72', 0.95, r2='#2f4690', aralik=(-22, 4)), seg=60, hal=36)
    SN.sis_perdesi(180, -26, 16, '#2c4392', 0.6)
    BT.uzak_orman(rnd, 165, ('#1c3078', '#2b4a9c', '#18265f'), ((-86, 86, 30),), (1.9, 2.8), -16)
    SN.sis_perdesi(150, -20, 10, '#24397f', 0.5)
    BT.uzak_orman(rnd, 135, ('#142c6c', '#245094', '#13204f'), ((-90, 90, 22),), (2.2, 3.4), -11)
    SN.sis_perdesi(118, -16, 6, '#1f3a72', 0.45)
    BT.uzak_orman(rnd, 92, ('#0f3560', '#1f6a8c', '#132550'), ((-94, -50, 7), (50, 94, 7)), (2.8, 3.8), -4)
    kure('cayir', (0, 40, -7), (150, 70, 7.0), malzeme('cayir', '#0c3d4c', 0.95, r2='#14706c', aralik=(-10, 3), gurultu=0.08, gurultu_olcek=0.12), seg=120, hal=50)
    for x in (-60, 62):
        kure('cayir2', (x, -20, -13.4), (90, 34, 9.2), malzeme('cayir2', '#0a3040', 0.95, r2='#115a5e', aralik=(-9, 9)), seg=90, hal=40)
    OT = [malzeme('oti%d' % i, r, 0.8) for i, r in enumerate(('#256e66', '#2f8274'))]
    for i in range(170):
        x, y = rnd.uniform(-84, 84), rnd.uniform(-46, 60)
        ot(x, y, (-1.2 - 0.0012 * (y - 40) ** 2) if y > 5 else -4.4 - 0.0045 * (y + 20) ** 2, OT[i % 2], rnd.uniform(1.4, 2.8), 4, rnd)
    MS = malzeme('gmsap', '#9fd8d2', 0.7, isima=0.25)
    for x, y, o, r in ((-70, -34, 2.0, '#4fd8c8'), (-64.5, -37, 1.3, '#4fd8c8'), (-49, -30, 1.5, '#c58bff'), (-31, -36, 1.8, '#4fd8c8'), (-27, -38, 1.1, '#c58bff'), (70, -34, 2.0, '#c58bff'), (64.8, -37, 1.2, '#4fd8c8'), (48, -31, 1.6, '#4fd8c8'), (30, -36, 1.4, '#c58bff')):
        z = -5.6
        boru('gmsap', [(x, y, z), (x + 0.1 * o, y, z + 1.5 * o)], (0.34 * o, 0.26 * o), MS, n=8, seg=12)
        kure('gmbas', (x + 0.1 * o, y, z + 1.5 * o), (1.15 * o, 1.1 * o, 0.92 * o), malzeme('gm' + r, r, 0.4, isima=0.75), sekil=lambda a, b, c: (a, b, max(c, -0.12)), seg=36, hal=20)
    for o in [o for o in C.KOK.children if o.name.startswith('sis')]:        # sis perdelerinin alt kenarı çayırın ardında kalsın
        for t in o.data.vertices:
            t.co.z = min(t.co.z, -60) if t.co.z < 0 else t.co.z
    cekim('orman', 1600, 900, 800, 750, 0.9, EG)


# ================================================================ küçükler
def lamba(yanik):
    """Taçtan sarkan kâğıt fener: her bulunan ikiz birini yakar."""
    def f():
        G = malzeme('lkap', '#7a4a26', 0.6)
        boru('ip', [(0, 0, 3.0), (0, 0, 1.4)], (0.07, 0.07), malzeme('lip', '#d9c39a', 0.8), n=4, seg=8)
        M = malzeme('lyan', '#ffb93c', 0.6, r2='#fff0b0', aralik=(-1.4, 1.2), isima=0.95) if yanik else malzeme('lson', '#5d6aa8', 0.7, r2='#8b98cf', aralik=(-1.4, 1.2))
        MK.dondur('govde', [(0.55, 1.12), (1.15, 0.72), (1.38, 0.0), (1.15, -0.72), (0.55, -1.12)], M, n=48, kabart=lambda a, z: 1 + 0.04 * COS(12 * a))
        MK.dondur('kap', [(0.62, 1.05), (0.66, 1.2), (0.60, 1.38), (0.2, 1.46)], G)
        MK.dondur('dip', [(0.60, -1.04), (0.62, -1.2), (0.3, -1.32)], G)
        cekim('lamba_' + ('yanik' if yanik else 'sonuk'), 34, 48, 17, 31, 4, EG)
    return 'lamba_' + ('yanik' if yanik else 'sonuk'), f


isler = [komsu(t, d) for t in TUR for d in ('bekle', 'mutlu')] + [komsu(t, d, e) for t in BERE_YER for e in ('bere', 'atki') for d in ('bekle', 'mutlu')]
isler += [('cerceve', cerceve)] + [kanat(r) for r in KAPI] + [oda('los', '#27336e', '#46589f', 0.28, False), oda('isik', '#f08a35', '#ffdf86', 0.42, True), ('oda_perde', perde)]
isler += [baykus(p) for p in ('bekle', 'isaret', 'sevin')] + [('dal', dal), ('agac', agac), ('tac', tac), ('orman', orman), lamba(0), lamba(1)]
calistir(isler)
