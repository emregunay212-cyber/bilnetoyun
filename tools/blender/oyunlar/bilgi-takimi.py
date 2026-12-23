"""Bilgi Takımı (İzci Kampı) çizimleri: on hayvan arkadaş, İzci Zıp, on yapının parçaları, göl kıyısı ve çam tepesi (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/bilgi-takimi.py -- --cikis <klasör> [--parca a,b*] [--ornek 32]
Hayvanların modeli Matematik Kafe ile Kelime Kurtarma'dan ödünçtür; ayak ve ders renginde izci fuları burada eklenir.
Dünya: 1600 × 520 çizim pikseli, zemin çizgisi y = 400 (z = 0); kamera hep 8° yukarıdan bakar.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

MK, KU, LA = odunc('matematik-kafe'), odunc('kelime-kurtarma'), odunc('labirent-avcisi')
S, COS, PI2 = math.sin, math.cos, 2 * math.pi
EG = 8

# ders renkleri: oyundaki yazı ve şerit renkleriyle aynı aile
DERS = {'mat': ('#2b6cb0', '#5a9be0'), 'tr': ('#c2413b', '#ee7268'), 'fen': ('#2e7d4f', '#58b57c'), 'en': ('#7a4fb0', '#a980dc'), 'mix': ('#d9921c', '#ffcb52')}
AHSAP = lambda: malzeme('ahsap', '#b97a42', 0.62, r2='#dca467', aralik=(-1.5, 2.5), gurultu=0.08, gurultu_olcek=0.9)
AHSAP2 = lambda: malzeme('ahsap2', '#8a5630', 0.7, gurultu=0.09, gurultu_olcek=0.9)
ACIK = lambda: malzeme('acik', '#e8bb7c', 0.6, gurultu=0.06, gurultu_olcek=1.0)
KESIT = lambda: malzeme('kesit', '#f0cd97', 0.65)
HALKA = lambda: malzeme('halkaa', '#c58d52', 0.7)
KABUK = lambda: malzeme('kabuk', '#80502f', 0.8, gurultu=0.12, gurultu_olcek=1.6)
IP = lambda: malzeme('ip', '#e6cf9e', 0.8)
CIVI = lambda: malzeme('civi', '#6d5a50', 0.4, kaplama=0.4)
ALTIN = lambda: malzeme('altin', '#ffb92e', 0.2, kaplama=0.8, r2='#ffe07a', aralik=(-1, 1), isima=0.08)


# ================================================================ fular
def fular(g, ders, yuz, z0, en, boy, halka_r, halka_y, kalin=0.36, dugum=1.0):
    """İzci fuları: boyun halkası + gövdenin önüne serilen üçgen, ders renginde; kenarında krem şerit, üstünde altın halka."""
    r1, r2 = DERS[ders]
    F, KR = malzeme('fular' + ders, r1, 0.7, r2=r2, aralik=(z0 - boy, z0 + 0.3)), malzeme('fularkr', '#fff3da', 0.7)
    boru('fhalka', [(halka_r * COS(PI2 * i / 36), halka_y * S(PI2 * i / 36), z0 + 0.16 + 0.26 * S(PI2 * i / 36)) for i in range(37)], [kalin] * 37, F, g, n=80, seg=16)
    m, n, v, f = 16, 20, [], []

    def nokta(u, w):                                    # u: yukarıdan aşağı 0..1, w: -1..1
        yari = en * (1 - u) ** 0.86 + 0.05
        x, z = yari * w, z0 - boy * u + 0.10 * (1 - u) * abs(w)
        return (x, yuz(x, z) - 0.16 - 0.10 * S(math.pi * min(1, u * 1.2)), z)
    for i in range(m + 1):
        for j in range(n + 1):
            v.append(nokta(i / m, 2 * j / n - 1))
    for i in range(m):
        for j in range(n):
            a = i * (n + 1) + j
            f.append((a, a + 1, a + n + 2, a + n + 1))
    o = nesne('fular', v, f, F, g)
    t = o.modifiers.new('k', 'SOLIDIFY')
    t.thickness, t.offset = 0.12, 1
    for s in (-1, 1):
        P = [nokta(u, s * 0.92) for u in (0.02, 0.2, 0.4, 0.6, 0.8, 0.98)]
        boru('fserit', [(x, y - 0.05, z) for x, y, z in P], [0.075] * 6, KR, g, n=26, seg=8)
    if dugum:
        x, y, z = nokta(0.12, 0)
        kure('fdugum', (0, y - 0.10 * dugum, z), (0.40 * dugum, 0.26 * dugum, 0.30 * dugum), ALTIN(), g, seg=28, hal=18)


# ================================================================ hayvanlar
DERSI = dict(tavsan='mat', rakun='fen', panda='tr', penguen='en', kaplumbaga='mix', kedi='mat', baykus='fen', kuzu='tr', kopek='en', koala='mix')
AYAK = dict(tavsan='#e6a898', rakun='#4a4c66', panda='#3d3a4a', penguen='#ffae2b', kaplumbaga='#79c25a', kedi='#f3c777', baykus='#ffae2b')


def _kollar(g, duygu, kol, el, r=0.62, omuz=(1.75, -0.35, 3.0), pati=None):
    """Kafe kollarının yerine: beklerken yanlarda, sevinirken (ve tahta taşırken) başın üstünde."""
    P = {'bekle': ((-2.55, -1.15, 0.95), (2.55, -1.15, 0.95)), 'mutlu': ((-3.15, -0.95, 7.15), (3.15, -0.95, 7.15))}[duygu]
    for s, e in zip((-1, 1), P):
        o, e = Vector((s * omuz[0], omuz[1], omuz[2])), Vector(e)
        d = (o + e) / 2 + (Vector((s * 0.95, 0.0, -0.45)) if duygu == 'mutlu' else Vector((s * 0.35, -0.1, 0.1)))
        boru('kol', [o, d, e], (r, r * 0.92, r * 0.80), kol, g, n=20, seg=24)
        kure('el', e + Vector((0, -0.08, 0.02)), (r * 1.02, r * 0.96, r * 0.92), el, g, seg=36, hal=24)
        if pati:
            pati(g, e, s)


MK.kollar = _kollar


def kanatlar(g, duygu):
    """Baykuş ile penguenin kanatları aynı iki duruşa getirilir."""
    for o in [o for o in g.children if o.name.startswith('kanat')]:
        mal = o.data.materials[0]
        sil(o)
    for s in (-1, 1):
        a = Vector((s * 1.85, -0.2, 3.2))
        b = Vector((s * 3.15, -0.8, 7.0)) if duygu == 'mutlu' else Vector((s * 2.65, -1.0, 0.75))
        o = (a + b) / 2 + (Vector((s * 1.0, 0, -0.5)) if duygu == 'mutlu' else Vector((s * 0.45, -0.1, 0.1)))
        boru('kanat', [a, o, b], (0.66, 0.86, 0.42), mal, g, n=26, seg=28, yassi=0.62)


def kafe_hayvani(tur, duygu):
    def f():
        g = bos('g', C.KOK, (0, 0, 1.28))
        MK.TUR[tur](g, duygu, {'bekle': (2, 0, 0), 'mutlu': (-7, 0, 0)}[duygu])
        for o in list(g.children):                      # fularla çakışan yakalar
            if o.name.split('.')[0] in ('papyon', 'atki', 'atkiuc') or (o.name.startswith('halka') and tur == 'kaplumbaga'):
                sil(o)
        genis = tur in ('baykus', 'penguen')
        if genis:
            kanatlar(g, duygu)
            yuz = lambda x, z: -1.8 * (1 - 0.12 * (z - 1.6) / 2.9) * math.sqrt(max(0.02, 1 - ((z - 1.6) / 2.9) ** 2 - (x / (2.25 * (1 - 0.10 * (z - 1.6) / 2.9))) ** 2)) - 0.10
        else:
            yuz = lambda x, z: MK.govde_y(x, z) if (x / 2.0) ** 2 + ((z - 1.55) / 2.75) ** 2 < 0.96 else -0.35
        fular(g, DERSI[tur], yuz, 3.30, 1.62, 2.05, 1.66, 1.48, 0.42)
        AY = malzeme('ayak' + tur, AYAK[tur], 0.6, sss=0.08)
        for s in (-1, 1):
            if genis:
                for d in (-0.42, 0, 0.42):
                    boru('parmak', [(s * 0.95, -0.5, -0.72), (s * 0.95 + d * 0.7, -1.2, -0.92), (s * 0.95 + d * 1.5, -1.95, -0.98)], (0.34, 0.32, 0.28), AY, g, n=12, seg=14)
            else:
                kure('ayak', (s * 1.02, -0.62, -0.80), (0.88, 1.18, 0.50), AY, g, rot=(0, 0, s * 10), sekil=lambda x, y, z: (x, y, z if z > -0.9 else -0.9), seg=40, hal=26)
        cekim(f'{tur}_{duygu}', 116, 150, 58, 140, 2.4, EG)
    return f'{tur}_{duygu}', f


RENK = {'kuzu': ('#ffe9f2', '#ffffff', '#ffd9c0'), 'kopek': ('#e39a4a', '#f7c583', '#8f5226', '#fff1dc'), 'koala': ('#8b98b5', '#b9c3da', '#f4eefc')}


def _kol(eb, mal, s, mutlu, omuz=(1.05, -0.35, 1.95), r=0.36, uc=None):
    x, y, z = omuz
    P = [(s * x, y, z), (s * (x + 0.72), y - 0.05, z + 0.85), (s * (x + 0.62), y - 0.25, z + 2.15)] if mutlu else [(s * x, y, z), (s * (x + 0.34), y - 0.22, z - 0.50), (s * (x + 0.30), y - 0.55, z - 1.02)]
    boru('kol', P, (r, r * 0.92, r * 0.86), mal, eb, n=20, seg=18)
    kure('el', P[-1], (r * 1.05,) * 3, uc or mal, eb, seg=22, hal=14)


KU.kol = _kol


def yavru_hayvan(tur, duygu):
    def f():
        g = bos('g', C.KOK, (0, 0, -0.02))
        g.scale = (1.80,) * 3
        mutlu = duygu == 'mutlu'
        getattr(KU, tur)(RENK[tur], mutlu, g)
        for o in g.children:                            # köpeğin kulağı elinin önüne savrulmasın
            if tur == 'kopek' and mutlu and o.name.startswith('kulak'):
                o.rotation_euler = (0, math.radians(-math.copysign(34, o.location.x)), 0)
        r = 1.50 if tur == 'kuzu' else 1.34
        yuz = lambda x, z: 0.05 - (r - 0.10) * math.sqrt(max(0.05, 1 - (x / r) ** 2 - ((z - 1.42) / 1.42) ** 2)) - (0.22 if tur == 'kuzu' else 0.05)
        fular(g, DERSI[tur], yuz, 2.00, 0.92, 1.16, 1.02, 0.98, 0.24, 0.56)
        cekim(f'{tur}_{duygu}', 116, 150, 58, 140, 2.4, EG)
    return f'{tur}_{duygu}', f


# ================================================================ İzci Zıp
def tokmak(gov, el, aci, boy=1.75):
    """Tahta tokmak: el, sapın tutulduğu yer (gövdeye göre); aci: 0 yukarı, 90 ileri."""
    t = bos('tokmak', gov, el, (0, aci, 0))
    boru('sap', [(0, 0, -0.55), (0, 0, boy)], (0.13, 0.12), malzeme('tsap', '#c98a4b', 0.55), t, n=6, seg=14)
    M = malzeme('tbas', '#a7683a', 0.55, r2='#cf9155', aralik=(-0.7, 0.7), gurultu=0.06, gurultu_olcek=2)
    dondur = bos('tb', t, (0, 0, boy + 0.10), (0, 90, 0))
    MK.dondur('bas', [(0.52, -0.80), (0.62, -0.72), (0.64, 0.0), (0.62, 0.72), (0.52, 0.80)], M, dondur)
    for z in (-0.46, 0.46):
        MK.halka(0.63, z, 0.065, malzeme('tkusak', '#e0a93b', 0.4, kaplama=0.4), dondur)


def izci(ad, poz, donuk=-50, tok=None, z=0.0):
    def f():
        kok = sincap('zip', poz, donuk)
        kok.scale = (K.BOY * 1.66,) * 3
        kok.location.z = z
        A_ = {}
        for o in kok.children_recursive:
            ad_ = o.name.split('.')[0]
            A_.setdefault(ad_, o)
            if ad_ in ('percem', 'atki', 'atkiuc', 'dugum'):
                o.hide_render = True
            if ad_ == 'kulak':
                o.location.y *= 1.42
                o.location.z -= 0.24
                o.rotation_euler.x *= 2.1
        malzeme('haki', '#3f7a5e', 0.82, r2='#69a884', aralik=(-0.1, 1.0))
        malzeme('haki2', '#336650', 0.82, r2='#5a9a77', aralik=(-0.1, 0.5))
        malzeme('kusak', '#e0a93b', 0.6)
        LA.sapka(A_['bas'])
        b = next(o for o in A_['bas'].children if o.name.startswith('sapka'))
        for s in (-1, 1):                               # önde küçük palamut arması
            pass
        kure('arma', (1.06, 0, 0.42), (0.10, 0.17, 0.20), ALTIN(), b, seg=18, hal=12)
        # hardal fular: gövde +x'e bakar, bu yüzden döndürülmüş boş nesneye takılır
        d = bos('fd', A_['govde'], (0.06, 0, 0), (0, 0, 90))
        yuz = lambda x, z_: -(0.98 + 0.06) * math.sqrt(max(0.05, 1 - (x / 0.98) ** 2 - ((z_ - 1.36) / 1.16) ** 2)) - 0.10
        fular(d, 'mix', yuz, 2.16, 0.80, 0.98, 0.80, 0.80, 0.23, 0.62)
        if tok:
            tokmak(A_['govde'], *tok)
        cekim(ad, 150, 130, 68, 120, 2.4, EG)
    return ad, f


def ziplar():
    P = K.kareler()
    # tokmak hep kameraya yakın elde (y eksi): başın arkasında kaybolmaz
    return [izci('zip_dur_0', dict(P['dur_0'], el_l=(0.72, 1.02, 1.30), el_r=(0.80, 0.75, 1.42)), tok=((0.72, -1.12, 1.30), -40, 1.5)),
            izci('zip_dur_1', dict(P['dur_2'], goz='acik', el_l=(0.72, 1.02, 1.36), el_r=(0.80, 0.75, 1.48)), tok=((0.72, -1.12, 1.36), -44, 1.5)),
            izci('zip_cak_0', K.poz(egil=-7, bas=(0, 6, 0), ezil=1.05, el_l=(0.30, 1.35, 3.05), el_r=(0.75, 0.80, 2.55), kuyruk=-0.5, kulak=6, agiz='acik'), tok=((0.30, -1.45, 3.05), -24, 1.5)),
            izci('zip_cak_1', K.poz(egil=6, bas=(0, 0, 0), ezil=1.02, el_l=(1.10, 1.10, 2.25), el_r=(1.10, 0.60, 2.0), kuyruk=0.2, kulak=-8, agiz='acik'), tok=((1.10, -1.20, 2.25), 46)),
            izci('zip_cak_2', K.poz(egil=15, bas=(0, -5, 0), ezil=0.94, el_l=(1.30, 0.80, 1.35), el_r=(1.25, 0.52, 1.30), kuyruk=0.7, kulak=-18, goz='mutlu', agiz='gulus'), tok=((1.30, -0.90, 1.35), 84, 1.6)),
            izci('zip_sevinc_0', P['sevinc_0']), izci('zip_sevinc_1', P['sevinc_1'], z=0.1),
            izci('zip_sasir', K.poz(egil=-3, bas=(0, 8, 0), ezil=1.03, el_l=(0.80, 0.62, 2.05), el_r=(0.95, 0.40, 2.10), kuyruk=-0.7, kulak=-24, agiz='acik'))]


# ================================================================ yanıt tahtası, ip, ön kütük
def tahta():
    """Yanıt tahtası: uçları hafif yontuk iki kalas tek levha gibi; ortası düz (yazı alanı), köşelerde çivi."""
    rnd = random.Random(3)
    T = malzeme('ytahta', '#d79a5b', 0.6, r2='#f0c285', aralik=(-3.4, 3.4), gurultu=0.035, gurultu_olcek=0.5)
    T2 = malzeme('ytahtak', '#a96e3b', 0.7)
    P = [(-14.2, -3.55), (-7, -3.70), (0, -3.62), (7, -3.72), (14.1, -3.50), (14.45, -1.6), (14.2, 0.2), (14.5, 1.9), (14.1, 3.55), (7, 3.70), (0, 3.60), (-7, 3.72), (-14.0, 3.55), (-14.45, 1.7), (-14.2, 0), (-14.5, -1.8)]
    levha('tahta', P, 1.6, T, pah=0.42)
    for i in range(6):                                  # ince damar izleri yalnız kenarlarda
        z = rnd.choice((-1, 1)) * rnd.uniform(2.3, 3.0)
        x = rnd.uniform(-11, 11)
        boru('damar', [(x - rnd.uniform(1.5, 3), -0.80, z), (x, -0.81, z + 0.08), (x + rnd.uniform(1.5, 3), -0.80, z)], (0.02, 0.05, 0.02), T2, n=12, seg=6)
    for x in (-13.0, 13.0):
        for z in (-2.3, 2.3):
            kure('civi', (x, -0.82, z), (0.38, 0.16, 0.38), CIVI(), seg=20, hal=12)
    cekim('tahta', 300, 84, 150, 42, 2.4, 0)


def ip():
    """Yedek ip: kangal yapılmış halat; ortasından bağlı, ucu sarkar."""
    I, I2 = malzeme('ipy', '#e9b24a', 0.75, r2='#ffdc92', aralik=(-1.6, 1.6)), malzeme('ipy2', '#b4532f', 0.7)
    kok = bos('kangal', C.KOK, (0, 0, 0), (0, 14, 0))
    for k, (r, y) in enumerate(((1.62, 0.0), (1.34, -0.22), (1.08, 0.05), (1.50, -0.40), (1.20, -0.55))):
        boru('tur', [(1.18 * r * COS(a), y + 0.05 * S(3 * a), r * S(a)) for a in [PI2 * i / 36 for i in range(37)]], [0.20] * 37, I, kok, n=90, seg=14, kabart=lambda t, a: 1 + 0.10 * COS(PI2 * 26 * t + a))
    for z in (-0.34, 0, 0.34):
        boru('bag', [(1.62 + 0.62 * COS(a), -0.24 + 0.75 * S(a), z) for a in [PI2 * i / 20 for i in range(21)]], [0.20] * 21, I2, kok, n=40, seg=12)
    boru('uc', [(-1.2, -0.7, -1.15), (-1.75, -0.75, -1.65), (-2.35, -0.7, -1.55), (-2.65, -0.7, -1.95)], (0.22, 0.22, 0.21, 0.19), I, kok, n=20, seg=12)
    cekim('ip', 66, 48, 38, 23, 3.0, EG)


isler = [kafe_hayvani(t, d) for t in ('tavsan', 'rakun', 'panda', 'penguen', 'kaplumbaga', 'kedi', 'baykus') for d in ('bekle', 'mutlu')]
isler += [yavru_hayvan(t, d) for t in ('kuzu', 'kopek', 'koala') for d in ('bekle', 'mutlu')]
isler += ziplar() + [('tahta', tahta), ('ip', ip)]
if __name__ == '__main__':
    calistir(isler, dunya=('#eaf0f4', 0.62), gunes=3.1)
