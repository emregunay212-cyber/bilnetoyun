"""On Parmak / Ponpon Yolu + Dev Yumak: yün ponponlar (parmak renkleri), harf yaması, yastık şeridi, yumak, atkı halkaları, sepet, tiftik,
iki sahne fonu ve kollu ayaklı Tavşan ile Kurbağa pozları (bkz. arac.py; kuklalar on-parmak.py'den ödünç).

Dayanaklar: ponponda gövdenin ortası, yumakta top ortası, yastık şeridinde sol kenar + yastık tepesi, sepette taban ortası,
Tavşan'ın `tut` ve `zipla` pozunda ELLER, öbür bütün oyuncu pozlarında ayak ucu.
Yumak düz ışıkta çekilir: oyunda döner, ışığı ve gölgesi kodda sabit durur.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
import numpy as np  # noqa: E402

E = odunc('emoji-yapici')                       # keçe malzemesi, dikiş, bükümlü ip
kece, dikis, elips, ip = E.kece, E.dikis, E.elips, E.ip
PI = math.pi
COS, SIN = math.cos, math.sin
KREM, ALTIN, KADIFE, MUREKKEP = '#fff4e0', '#f2b84b', '#a3263c', '#2b2233'
# ponpon rengi = harfin parmağının rengi (plan/on-parmak.md tablosu): serçe, yüzük, orta, sol işaret, sağ işaret; son: harfsiz başlangıç
PARMAK = (('#e8604a', '#ffa08e'), ('#58ad42', '#9be080'), ('#f0ae1c', '#ffdf74'), ('#3f93e0', '#93cdff'), ('#9670dd', '#d3b8ff'), ('#d9c6a6', '#fff6e4'))
YUMAK = (('#c9303f', '#ef6a6c'), ('#7748b8', '#ab82e0'), ('#1f7f95', '#57b4c4'))


def isikli(f, *k):
    def g():
        geri = isik_ayari(*k)
        try:
            f()
        finally:
            geri()
    return g


# ---------------------------------------------------------------- yün
def tiftik_topu(ad, R, n, m, kal=0.13, tohum=3, ic=0.34, yay=0.05):
    """Merkezden dışarı fışkıran yün teller: ponpon. 't' niteliği telin dibi → ucu, tel başına biraz oynar."""
    rnd = np.random.default_rng(tohum)
    k = np.arange(n) + 0.5
    fi, te = np.arccos(1 - 2 * k / n), PI * (1 + 5 ** 0.5) * k
    D = np.stack([np.cos(te) * np.sin(fi), np.sin(te) * np.sin(fi), np.cos(fi)], 1) + rnd.normal(0, 0.05, (n, 3))
    D /= np.linalg.norm(D, axis=1)[:, None]
    A = np.cross(D, rnd.normal(0, 1, (n, 3)))
    A /= np.linalg.norm(A, axis=1)[:, None]
    B = np.cross(D, A)
    boy = R * rnd.uniform(1 - yay, 1 + yay, n)
    eg = rnd.normal(0, 0.09 * R, (n, 2))
    ton = rnd.uniform(0, 0.34, n)
    hal, seg = 5, 5
    v, t = [], []
    for i in range(hal):
        u = i / (hal - 1)
        q = ic + (1 - ic) * u
        M = D * (boy * q)[:, None] + (A * eg[:, :1] + B * eg[:, 1:]) * u ** 2
        r = kal * (1 - 0.35 * u ** 3)
        for j in range(seg):
            a = 2 * PI * j / seg
            v.append(M + (A * COS(a) + B * SIN(a)) * r)
            t.append(np.clip(u ** 1.5 * 0.7 + ton, 0, 1))
    V = np.stack(v, 1).reshape(-1, 3)
    T = np.stack(t, 1).reshape(-1)
    f = []
    say = hal * seg
    for s in range(n):
        b = s * say
        for i in range(hal - 1):
            for j in range(seg):
                f.append((b + i * seg + j, b + i * seg + (j + 1) % seg, b + (i + 1) * seg + (j + 1) % seg, b + (i + 1) * seg + j))
        f.append(tuple(b + (hal - 1) * seg + j for j in range(seg)))
    return nesne(ad, V.tolist(), f, m, C.KOK, nitelik={'t': T.tolist()})


def yun_mal(ad, koyu, acik):
    m = malzeme('yun' + ad, koyu, 0.95, r2=acik, nitelik='t', aralik=(0.12, 0.95))
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Sheen Weight'].default_value, p.inputs['Sheen Roughness'].default_value = 0.5, 0.4
    return m


R_P = 4.15


def ponpon(i):
    def f():
        k, a = PARMAK[i]
        m = yun_mal('p%d' % i, k, a)
        kure('cekirdek', (0, 0, 0), R_P * 0.80, malzeme('cek%d' % i, k, 1.0), C.KOK, seg=48, hal=30)
        tiftik_topu('ponpon', R_P, 3000, m, tohum=5 + i)
        kuy = kece('kuy%d' % i, k, 0.8, bump=0.4)
        # Kuyruk uzun: Tavşan yüzünün yanından tutar (eli z = -8,8'de), ucu püsküllü
        ip('kuyruk', [(0.05, 0, -3.2), (-0.14, -0.3, -5.4), (0.12, -0.3, -7.6), (0, -0.3, -9.7)], 0.34, kuy, uc=1.0, n=110)
        kure('dugum', (0, -0.3, -9.8), (0.55, 0.5, 0.46), kuy, C.KOK, seg=24, hal=14)
        for q in range(7):                                     # püskül
            x = (q - 3) * 0.17
            boru('puskul', [(x * 0.6, -0.3, -10.0), (x * 1.2, -0.35, -10.6), (x * 1.5, -0.3, -11.2 + 0.05 * abs(q - 3))], (0.12, 0.13, 0.09), kuy, C.KOK, n=8, seg=8)
        cekim('ponpon_%d' % i, 104, 170, 52, 52, 2.4, 10)
    return 'ponpon_%d' % i, f


def yama():
    """Harfin durduğu krem keçe yuvarlak: yazı alanı düz, dikiş kenarda."""
    levha('yama', elips(2.95, 2.95, 72), 0.44, kece('yama', '#fff3dd', 0.97, bump=0.12), C.KOK, pah=0.16)
    dikis(elips(2.52, 2.52, 72), kece('altinip', '#d59a34', 0.9, bump=0.2), -0.24, boy=0.55, ara=0.34, kal=0.09)
    cekim('yama', 66, 66, 33, 33, 2.4, 10)


def tiftik(ad):
    """Uçuşan yün tüyü. İki adla çekilir: her mini oyun yalnız kendi sayfasını indirsin."""
    def f():
        tiftik_topu('t', 1.0, 420, yun_mal('t', '#e6d3b4', '#fffaf0'), kal=0.07, tohum=11, yay=0.16)
        cekim(ad, 26, 26, 13, 13, 2.4, 10)
    return ad, f


# ---------------------------------------------------------------- yastıklar
def yastik(yer, gx, gy, H, r, serit, rot=(0, 0, 0), dugme=True):
    """Gerçek yastık biçimi: ortası dolgun, kenarı ince, köşeleri sivri; kenarında fitil, köşelerinde püskül, ortasında düğme."""
    d = bos('y', C.KOK, yer, rot)
    n = 44
    U = [SIN(PI / 2 * (2 * i / n - 1)) for i in range(n + 1)]            # kenara doğru sıklaşır
    v, f = [], []
    cx = lambda u, w: gx * u * (1 - 0.13 * (1 - w * w))
    cy = lambda u, w: gy * w * (1 - 0.13 * (1 - u * u))
    for yon in (1, -1):
        for w in U:
            for u in U:
                h = H * max(0, (1 - abs(u) ** 2.6) * (1 - abs(w) ** 2.6)) ** 0.52
                if dugme:
                    h *= 1 - 0.34 * math.exp(-(u * u + w * w) / 0.022)
                v.append((cx(u, w), cy(u, w), yon * h))
    m = n + 1
    for k in (0, 1):
        b = k * m * m
        for i in range(n):
            for q in range(n):
                y = (b + i * m + q, b + i * m + q + 1, b + (i + 1) * m + q + 1, b + (i + 1) * m + q)
                f.append(y if k == 0 else y[::-1])
    nesne('yastik', v, f, kece('yst' + r, r, 0.88, bump=0.22), d)
    S_ = kece('ftl' + serit, serit, 0.85, bump=0.3)
    K = [(cx(u, -1), cy(u, -1), 0) for u in U] + [(cx(1, w), cy(1, w), 0) for w in U[1:]] + [(cx(u, 1), cy(u, 1), 0) for u in U[::-1][1:]] + [(cx(-1, w), cy(-1, w), 0) for w in U[::-1][1:]]
    boru('fitil', K[::4], [0.21] * len(K[::4]), S_, d, n=260, seg=10)
    for sx in (-1, 1):
        for sy in (-1, 1):
            kure('dg', (sx * gx * 1.0, sy * gy * 1.0, 0), 0.40, S_, d, seg=18, hal=12)
            for q in (-1, 0, 1):
                boru('pk', [(sx * gx, sy * gy, 0), (sx * (gx + 0.55 + 0.1 * q), sy * (gy + 0.45 - 0.2 * q), -0.15), (sx * (gx + 0.95 + 0.2 * q), sy * (gy + 0.8 - 0.35 * q), -0.55)], (0.22, 0.24, 0.13), S_, d, n=8, seg=8)
    if dugme:
        for yon in (1, -1):
            kure('dugme', (0, 0, yon * H * 0.70), (0.62, 0.62, 0.34), S_, d, seg=24, hal=14)


YSR = (('#a83248', ALTIN), ('#f1dfbd', '#b8404f'), ('#86527f', '#f0d9a8'), ('#d8943f', '#fff0d2'))


def yastiklar():
    """Yatayda dikişsiz yastık dizisi: önde yatan, arkada dayanmış yastıklar; 480 × 96 (sağda 4 px fazlası bir sonrakinin altına biner: ek yeri çizgisi görünmez). Dayanak y = öndekilerin tepesi (oturulan yer)."""
    ON = ((-2, 0.0), (3, 0.2), (-3, -0.1), (2, 0.1))
    ARKA = ((7, 0.3), (-9, -0.2), (5, 0.2), (-6, 0.0))
    for tur in (-1, 0, 1):
        for i in range(4):
            r, s = YSR[i]
            yastik((tur * 48 + 6 + 12 * i, 0, -2.5 + ON[i][1]), 6.3, 4.6, 2.5, r, s, rot=(4, ON[i][0], 0))
            r, s = YSR[(i + 1) % 4]                                      # aradaki boşluğu dolduran yastık
            yastik((tur * 48 + 12 * i, 3.4, -3.0), 5.2, 3.4, 2.3, r, s, rot=(10, 0, 0))
            r, s = YSR[(i + 2) % 4]
            yastik((tur * 48 + 12 * i, 7.0, -3.2 + ARKA[i][1]), 5.7, 5.7, 1.9, r, s, rot=(68, ARKA[i][0], 0))
    kutu('taban', (24, 3, -9.0), (150, 20, 6), malzeme('taban', '#5e2030', 0.9), pah=0.1)
    cekim('yastiklar', 484, 96, 0, 54, 1.8, 10)


# ---------------------------------------------------------------- yumak, atkı, sepet
def yumak(i):
    def f():
        k, a = YUMAK[i]
        R = 6.0
        kure('ic', (0, 0, 0), R * 0.84, malzeme('yic%d' % i, k, 1.0), C.KOK, seg=60, hal=36)
        m = [kece('yy%d_%d' % (i, q), h, 0.86, bump=0.4) for q, h in enumerate((k, a))]
        # Kat kat sarım: alttaki kat bütün topu sarar, üsttekiler bant olur ve belirgin biçimde üstten geçer
        KAT_ = (((90, 14, 0), 0.850, range(-10, 11), 0), ((28, 72, 40), 0.882, range(-8, 9), 1), ((-52, 38, -30), 0.913, range(-7, 3), 0), ((74, -52, 70), 0.945, range(-2, 5), 1))
        for q, (rot, kat_, sira, ton) in enumerate(KAT_):
            d = bos('s', C.KOK, (0, 0, 0), rot)
            for w_ in sira:
                u = w_ * R * 0.092
                rr2 = (R * kat_) ** 2 - u * u
                if rr2 <= 0.05:
                    continue
                rr = math.sqrt(rr2)
                boru('ip', [(rr * COS(2 * PI * w / 20), rr * SIN(2 * PI * w / 20), u) for w in range(21)], [R * 0.052] * 21, m[ton], d, n=64, seg=10)
        cekim('yumak_%d' % i, 132, 132, 66, 66, 2.2, 0)
    return 'yumak_%d' % i, isikli(f, 0.42, 0.9, 0.0, 1.35)


def atki(ad, koyu, acik):
    """Örgü atkının bir halkası (yatay, 3 ilmek sırası); oyunda yol boyunca dizilir."""
    def f():
        m = kece('atk' + ad, acik, 0.82, bump=0.4)
        kutu('alt', (0, 0.35, 0), (1.66, 0.3, 1.9), malzeme('atka' + ad, koyu, 1.0), pah=0.1)
        for i in range(3):
            for j in range(4):
                for s in (-1, 1):
                    kure('il', ((i - 1) * 0.54, 0, (j - 1.5) * 0.50 + s * 0.115), (0.36, 0.2, 0.15), m, C.KOK, rot=(0, s * 24, 0), seg=18, hal=12)
        cekim('atki_' + ad, 20, 24, 10, 12, 3, 0)
    return 'atki_' + ad, f


def sepet():
    """Hasır yün sepeti: ağzında krem astar, içinde iki yumak ve şişler."""
    HS = [kece('hasir%d' % q, r, 0.82, bump=0.35) for q, r in enumerate(('#b8793c', '#d29a55'))]
    n, H = 22, 5.0
    cap = lambda z: 3.5 + 0.85 * (z / H) ** 0.8
    kure('dolgu', (0, 0, 2.2), (3.3, 3.1, 2.4), malzeme('hic', '#8a5628', 1.0), C.KOK)
    for j in range(8):
        z = 0.35 + j * H / 8
        P = [((cap(z) + 0.17 * (-1) ** (w + j)) * COS(2 * PI * w / n), (cap(z) + 0.17 * (-1) ** (w + j)) * SIN(2 * PI * w / n) * 0.9, z) for w in range(n + 1)]
        boru('orgu', P, [0.36] * (n + 1), HS[j % 2], C.KOK, n=132, seg=12)
    P = [(4.45 * COS(2 * PI * w / 40), 4.45 * SIN(2 * PI * w / 40) * 0.9, 5.15) for w in range(41)]
    boru('astar', [(x * 1.0, y * 1.0, z - 0.1 - 0.35 * abs(SIN(w * PI / 5))) for w, (x, y, z) in enumerate(P)], [0.62] * 41, kece('astar', '#fbeed3', 0.93, bump=0.25), C.KOK, n=160, seg=14)
    ip('agiz', [(x * 1.02, y * 1.02, z + 0.35) for x, y, z in P], 0.34, HS[1], uc=1.0, n=240, tur=40)
    for x, y, z, r, q in ((-1.6, 0.6, 5.9, 1.75, 2), (1.7, 0.8, 5.8, 1.6, 1)):
        k, a = (('#c9303f', '#e8a0a0'), ('#d9932c', '#f3c063'), ('#4d8f86', '#8fc4b8'))[q]
        d0 = bos('ky', C.KOK, (x, y, z))
        kure('k', (0, 0, 0), r * 0.9, malzeme('ky%d' % q, k, 1.0), d0, seg=30, hal=20)
        for g, rot in enumerate(((80, 20, 0), (20, 70, 30), (-35, 50, -30))):
            d = bos('s', d0, (0, 0, 0), rot)
            for j in range(-3, 4):
                u = j * r * 0.17
                rr = math.sqrt((r * 0.95) ** 2 - u * u)
                boru('ip', [(rr * COS(2 * PI * w / 16), rr * SIN(2 * PI * w / 16), u) for w in range(17)], [r * 0.082] * 17, kece('kyi%d' % q, a, 0.85, bump=0.3), d, n=34, seg=8)
    for s in (-1, 1):
        boru('sis', [(0.3 * s, 0.4, 5.2), (2.5 * s + 0.2, 0.7, 9.6)], (0.16, 0.16), malzeme('sis', '#e8c48a', 0.45, kaplama=0.3), C.KOK, n=6, seg=12)
        kure('topuz', (2.55 * s + 0.2, 0.7, 9.7), 0.42, malzeme('topuz', '#c8455a', 0.35, kaplama=0.5), C.KOK, seg=24, hal=14)
    cekim('sepet', 104, 116, 52, 108, 2.2, 10)


# ---------------------------------------------------------------- fonlar
def bez(ad, x0, x1, z0, z1, y, r, r2, dalga=0.0, boy=16.0, gur=0.02):
    """Gerili bez fon: hafif düşey kıvrım, alttan üste renk geçişi."""
    n, h = round((x1 - x0) / 0.8), 12
    v = [(x0 + (x1 - x0) * i / n, y + dalga * SIN(2 * PI * (x0 + (x1 - x0) * i / n) / boy), z0 + (z1 - z0) * j / h) for j in range(h + 1) for i in range(n + 1)]
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(h) for i in range(n)]
    return nesne(ad, v, f, malzeme(ad, r, 1.0, r2=r2, aralik=(z0, z1), gurultu=gur, gurultu_olcek=0.5), C.KOK)


def aplike_tepe(x0, x1, y, r, zf, dik):
    """Keçe aplike tepe sırası: üst kenarı zf(x), kenarında kesik dikiş."""
    n = round((x1 - x0) / 0.5)
    U = [(x0 + (x1 - x0) * i / n, zf(x0 + (x1 - x0) * i / n)) for i in range(n + 1)]
    levha('tepe', U + [(x1, -6), (x0, -6)], 0.5, kece('tp' + r, r, 0.95, bump=0.2), C.KOK, y=y, pah=0.18)
    dikis([(x, z - 0.75) for x, z in U], kece('dk' + dik, dik, 0.96, bump=0.1), y - 0.28, boy=0.85, ara=0.62, kal=0.11, kapali=False)


def bulut_(x, z, y, k, r='#ffffff'):
    P = [(-3.6, 0, 1.5), (-1.7, 1.0, 1.9), (0.7, 1.5, 2.3), (2.9, 0.5, 1.8), (4.3, -0.1, 1.3), (0.4, -0.2, 2.0)]
    D = []
    for i in range(120):                                       # dairelerin birleşimi: dış çevre ışınla bulunur
        a = 2 * PI * i / 120
        dx, dz = COS(a), SIN(a)
        q = 0
        for cx, cz, cr in P:
            b = cx * dx + cz * dz
            ic = b * b - (cx * cx + cz * cz - cr * cr)
            if ic >= 0:
                q = max(q, b + math.sqrt(ic))
        D.append((x + k * dx * q, z + k * dz * q * (1 if dz > 0 else 0.72)))
    levha('bulut', D, 0.6, kece('bl' + r, r, 0.965, bump=0.18), C.KOK, y=y, pah=0.24)
    dikis([(x + (px - x) * 0.86, z + (pz - z) * 0.80) for px, pz in D], kece('bldk', '#dfe6e6', 0.95, bump=0.1), y - 0.34, boy=0.7, ara=0.55, kal=0.085)
    boru('asma', [(x, y + 0.1, z + 2 * k), (x, y + 0.1, 40)], (0.07, 0.07), malzeme('asma', '#d9c6a6', 0.9), C.KOK, n=4, seg=6)


def agac_(x, z, y, k, r, gv='#d8b48c'):
    kutu('gv', (x, y, z), (0.55 * k, 0.4, 3.2 * k), kece('gv', gv, 0.95, bump=0.15), pah=0.15)
    c = elips(1.9 * k, 2.3 * k, 60, x, z + 3.1 * k)
    levha('tac', c, 0.5, kece('tc' + r, r, 0.95, bump=0.2), C.KOK, y=y - 0.25, pah=0.2)
    dikis(elips(1.45 * k, 1.85 * k, 60, x, z + 3.1 * k), kece('tcdk', '#f6f0dc', 0.96, bump=0.1), y - 0.53, boy=0.6, ara=0.5, kal=0.08)


def dikissiz(ad, gen, pay):
    """Fazladan çekilen sağ pay sola yumuşak karışır: resim yatayda dikişsiz döşenir. Dosyayı ve ölçüyü yerinde günceller."""
    yol = os.path.join(arguman('cikis'), ad + '.png')
    im = bpy.data.images.load(yol)
    w, h = im.size
    A = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(A)
    A = A.reshape(h, w, 4)
    g = round(w * gen / (gen + pay))
    p = w - g
    u = np.linspace(0, 1, p)[None, :, None]
    B = A[:, :g].copy()
    B[:, :p] = A[:, g:] * (1 - u) + A[:, :p] * u
    y = bpy.data.images.new('dks', g, h, alpha=True)
    y.pixels.foreach_set(B.astype(np.float32).ravel())
    y.filepath_raw, y.file_format = yol, 'PNG'
    y.save()
    OLCU[ad]['w'] = gen


def fon_ponpon():
    """Krem bez gök, askıda keçe bulutlar, dikişli aplike tepeler. Soluk: önünde renkli ponponlar ve harfler durur. Dikişsiz 1600."""
    w = 2 * PI / 160
    bez('gokbez', -20, 200, -4, 36, 16, '#ffdcc0', '#fdf0d6', dalga=0.35)
    aplike_tepe(-14, 190, 12, '#f3cdb4', lambda x: 13.4 + 2.2 * SIN(4 * w * x + 0.6) + 1.3 * SIN(7 * w * x + 2), '#fff1dc')
    aplike_tepe(-14, 190, 8, '#dfdcb4', lambda x: 9.6 + 1.9 * SIN(3 * w * x + 2.2) + 1.2 * SIN(8 * w * x + 0.4), '#f8f4da')
    aplike_tepe(-14, 190, 4, '#c5d3a4', lambda x: 6.2 + 1.3 * SIN(5 * w * x + 4.0) + 0.9 * SIN(9 * w * x), '#eff3d6')
    for tur in (-160, 0, 160):
        for x, z, k in ((9, 25.6, 0.86), (47, 21.6, 0.68), (84, 26.6, 0.8), (118, 22.4, 0.92), (146, 27.0, 0.62)):
            if -12 < x + tur < 190:
                bulut_(x + tur, z, 15.0, k)
        for x, z, k, y, r in ((24, 9.8, 0.95, 7.4, '#b9cb98'), (29.5, 9.0, 0.7, 7.3, '#cbd6a6'), (72, 8.6, 0.8, 7.4, '#cbd6a6'), (105, 10.0, 1.0, 7.4, '#b9cb98'), (111, 9.6, 0.72, 7.2, '#d9c79c'), (139, 9.2, 0.85, 7.4, '#cbd6a6')):
            if -8 < x + tur < 186:
                agac_(x + tur, z, y, k, r)
    cekim('s_ponpon', 1760, 320, 0, 320, 1.2, 0)
    dikissiz('s_ponpon', 1600, 160)


PASTEL = ('#e9b4ae', '#c9d3b0', '#ecd09a', '#c3b6d6', '#b4cdd0')


def cile(x, z, y, r):
    """Askıda yün çilesi: uzun halkalar, ortadan bağlı."""
    m = kece('cl' + r, r, 0.93, bump=0.25)
    for q in range(7):
        a = 0.95 + 0.10 * q
        boru('hl', [(x + (q - 3) * 0.10 + a * SIN(2 * PI * k / 20) * (1 - 0.35 * COS(2 * PI * k / 20)), y - 0.12 * (q % 3), z - 3.4 - 3.4 * COS(2 * PI * k / 20) * -1) for k in range(21)], [0.24] * 21, m, C.KOK, n=60, seg=8)
    boru('bag', [(x - 1.5, y - 0.5, z - 2.5), (x, y - 0.95, z - 2.6), (x + 1.5, y - 0.5, z - 2.5)], (0.3, 0.34, 0.3), kece('clb', '#f6ead2', 0.95, bump=0.2), C.KOK, n=14, seg=10)


def giysi(x, z, y, tur, r):
    """Askıda minik örgü: 0 çorap, 1 eldiven, 2 bere."""
    m, k = kece('gy' + r, r, 0.93, bump=0.25), kece('gyk', '#faf0dc', 0.95, bump=0.2)
    if tur == 0:
        P = egri([(-1.3, 0), (-1.3, -3.2), (-1.5, -4.6), (-0.4, -5.6), (2.6, -5.5), (3.0, -4.4), (1.6, -3.7), (1.2, -2.6), (1.2, 0)], 60)
        levha('c', [(x + p[0], z + p[1]) for p in P], 0.7, m, C.KOK, y=y, pah=0.3)
        kutu('kon', (x - 0.05, y - 0.05, z - 0.4), (3.0, 1.0, 1.3), k, pah=0.4)
    elif tur == 1:
        P = egri([(-1.2, 0), (-1.4, -2.4), (-3.0, -2.6), (-3.1, -3.9), (-1.6, -4.4), (-1.4, -6.0), (0.0, -7.0), (1.5, -6.0), (1.7, -3.0), (1.2, 0)], 60)
        levha('e', [(x + p[0], z + p[1]) for p in P], 0.7, m, C.KOK, y=y, pah=0.3)
        kutu('kon', (x, y - 0.05, z - 0.4), (2.9, 1.0, 1.3), k, pah=0.4)
    else:
        P = egri([(-2.6, -4.6), (-2.4, -2.6), (0, -0.9), (2.4, -2.6), (2.6, -4.6)], 40)
        levha('b', [(x + p[0], z + p[1]) for p in P], 0.7, m, C.KOK, y=y, pah=0.3)
        kutu('kon', (x, y - 0.05, z - 4.8), (5.8, 1.0, 1.4), k, pah=0.45)
        kure('pp', (x, y - 0.2, z - 0.6), 0.85, k, C.KOK)


def fon_yumak():
    """Örgü odası: soluk duvar, askılıkta çileler ve minik örgüler, ahşap sahne, uzun kilim. Ortası boş (kelime kutuları). Dayanak y = ayak yeri."""
    y = 24
    for i in range(-22, 23):                                   # duvar kâğıdı şeritleri
        kutu('dk', (i * 4, y + 0.6, 18), (4.02, 1, 44), malzeme('dk%d' % (i % 2), ('#f7dfd0', '#f3d6c6')[i % 2], 1.0, gurultu=0.015, gurultu_olcek=0.4), pah=0.01, parca=1)
    kutu('lam', (0, y - 0.2, 3.2), (176, 1.0, 7.4), malzeme('lam', '#f2e2c8', 0.8), pah=0.05, parca=1)
    for i in range(-15, 16):
        kutu('pano', (i * 5.8, y - 0.8, 3.0), (4.7, 0.6, 5.0), malzeme('pano', '#f7ead3', 0.8), pah=0.28)
    kutu('kor', (0, y - 0.7, 7.1), (176, 1.6, 0.9), malzeme('kor', '#e7cfa8', 0.7), pah=0.3)
    kutu('sup', (0, y - 0.9, 0.5), (176, 1.4, 1.2), malzeme('kor', '#e7cfa8', 0.7), pah=0.3)
    kutu('ray', (0, y - 0.5, 25.2), (176, 1.0, 1.5), malzeme('ray', '#dcb98a', 0.7), pah=0.3)
    kutu('alt', (0, -4, -0.72), (200, 70, 1), malzeme('altz', '#b98352', 0.9), pah=0.05)
    rnd = random.Random(4)
    for j, yy in enumerate(range(-32, 24, 5)):                 # sahne tahtaları
        x = -90 - rnd.uniform(0, 14)
        while x < 90:
            b = rnd.uniform(22, 34)
            c = ('#cf9c69', '#c9945f', '#d3a271', '#c68f5b')[rnd.randrange(4)]
            kutu('tah', (x + b / 2, yy + 2.5, -0.5), (b - 0.12, 4.88, 1), malzeme('th' + c, c, 0.62, kaplama=0.08, gurultu=0.05, gurultu_olcek=0.35), pah=0.12)
            x += b
    kutu('kilim', (0, 0, 0.02), (184, 15, 0.34), kece('kilim', '#f3e3c4', 0.94, bump=0.3), pah=0.12)
    for s in (-1, 1):
        kutu('kb', (0, s * 6.2, 0.06), (184, 1.1, 0.34), kece('kb', '#b9574c', 0.9, bump=0.3), pah=0.08)
        kutu('kb2', (0, s * 4.6, 0.06), (184, 0.6, 0.34), kece('kb2', '#d9a04a', 0.9, bump=0.3), pah=0.08)
    for i in range(-20, 21):
        kutu('kd', (i * 4.4, 0, 0.07), (1.5, 2.6, 0.34), kece('kd', '#e6c9a0', 0.95, bump=0.3), pah=0.08, rot=(0, 0, 45))
    T = [(-74, 'c', 0), (-65.5, 'g', 0), (-57, 'c', 2), (-48, 'g', 2), (-39, 'c', 3), (-30.5, 'g', 1), (31, 'c', 4), (40, 'g', 0), (48.5, 'c', 1), (57.5, 'g', 2), (66, 'c', 0), (74.5, 'g', 1)]
    for i, (x, t, k) in enumerate(T):
        kure('civi', (x, y - 1.4, 25.2), (0.55, 0.7, 0.55), malzeme('civi', '#b9874f', 0.5), C.KOK, seg=20, hal=12)
        if t == 'c':
            cile(x, 25.0, y - 1.6, PASTEL[(i * 2 + 1) % 5])
        else:
            giysi(x, 24.6, y - 1.5, k, PASTEL[(i * 2) % 5])
    cekim('s_yumak', 1600, 320, 800, 284, 1.2, 10)


# ---------------------------------------------------------------- oyuncular (kuklalar on-parmak.py'den)
KUK = odunc('on-parmak')


def oyuncu(ad, kim, poz, yuz, boy, elden=False, gen=140, yuk=150, **k):
    """Kollu ayaklı kukla pozu. elden=True: dayanak sağ el (ipi tutan). Eller ve boyun yeri olcu.json'a yazılır (sol, sag, boyun)."""
    def f():
        kok = KUK.kukla(kim, poz, True, yuz=yuz, boy=boy, **k)
        cekim(ad, gen, yuk, gen / 2, yuk - 12, 2.4, 10)
        el = {q: KUK.piksel(kok, n) for q, n in (('sol', 'el_sol'), ('sag', 'el_sag'), ('boyun', 'bas'))}
        if elden:
            x, y = el['sag']
            OLCU[ad]['ax'] += x
            OLCU[ad]['ay'] += y
            el = {q: (round(a - x, 1), round(b - y, 1)) for q, (a, b) in el.items()}
            el['ayak'] = (round(-x, 1), round(-y, 1))
        OLCU[ad].update(el)
    return ad, f


T_, K_ = 12.4, 12.0
OYUNCU = [
    oyuncu('tavsan_tut', 'tavsan', dict(KUK.POZ['asili'], kollar=((3.7, -3.6, 6.9), (4.45, -2.0, 8.9))), 'dur', T_, True),
    oyuncu('tavsan_zipla', 'tavsan', dict(kollar=((-4.4, -1.6, 6.0), (4.6, -1.8, 9.2)), ayaklar=((-2.0, 0.2, 1.2, 30), (1.4, 0.8, 0.5, 40)), egik=16, kulak=0.6), 'sevin', T_, True),
    oyuncu('tavsan_sevin', 'tavsan', dict(KUK.POZ['asili'], kollar=((-4.9, -1.2, 8.0), (4.45, -2.0, 8.9))), 'sevin', T_, True),
    oyuncu('tavsan_otur', 'tavsan', 'otur', 'sevin', T_),
    oyuncu('kurbaga_dur', 'kurbaga', dict(KUK.POZ['cek'], yat=-2), 'dur', K_, don=36),
    oyuncu('kurbaga_cek', 'kurbaga', dict(KUK.POZ['cek'], yat=-20), 'sevin', K_, don=36),
    oyuncu('kurbaga_hop', 'kurbaga', 'zipla', 'dur', K_, don=20),
    oyuncu('kurbaga_sevin', 'kurbaga', 'sevin', 'sevin', K_, don=12),
]

ISLER = [ponpon(i) for i in range(6)] + [('yama', isikli(yama, 0.66, 0.7, 0.5, 1.0)), tiftik('tiftik'), tiftik('tiftik_y'), ('yastiklar', yastiklar)]
ISLER += [yumak(i) for i in range(3)] + [atki(str(i), *YUMAK[i]) for i in range(3)] + [atki('k', '#dcc59c', '#fff3da')]
ISLER += [('sepet', sepet), ('s_ponpon', isikli(fon_ponpon, 0.62, 0.8, 0.5, 1.25)), ('s_yumak', isikli(fon_yumak, 0.66, 0.8, 0.5, 1.2))]
ISIK = dict(gunes=2.55, dolgu=0.85, arka=0.8, dunya=('#eef0ff', 0.60))       # kuklalarla aynı ışık
calistir(ISLER + OYUNCU, **ISIK)
