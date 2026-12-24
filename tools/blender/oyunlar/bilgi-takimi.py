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

MK, KU, LA, SN = odunc('matematik-kafe'), odunc('kelime-kurtarma'), odunc('labirent-avcisi'), odunc('sayi-ninja')
_kure, _boru = kure, boru


def kure(ad, yer, olcek, mal, eb=None, **k):            # sahipsiz parça sonraki çekimde de görünürdü: varsayılan sahip o çekimin kökü
    return _kure(ad, yer, olcek, mal, eb or C.KOK, **k)


def boru(ad, noktalar, yaricaplar, mal, eb=None, **k):
    return _boru(ad, noktalar, yaricaplar, mal, eb or C.KOK, **k)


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
        cekim(ad, 150, 142, 68, 122, 2.4, EG)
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


# ================================================================ yapı parçaları (dayanak: alt orta ya da asıldığı yer)
def kutukcuk(ad, a, b, r, kabuk, kesit=None, eb=None, n=22):
    """İki nokta arası kabuklu sopa; uçlarında açık renk kesit."""
    a, b = Vector(a), Vector(b)
    o = boru(ad, [a, (a + b) / 2, b], (r, r * 0.97, r), kabuk, eb or C.KOK, n=8, seg=n, kabart=lambda t, q: 1 + 0.05 * COS(5 * q + 3 * t))
    if kesit:
        y = (b - a).normalized()
        for uc, yon in ((a, -1), (b, 1)):
            k = kure('kesit', uc + y * yon * r * 0.62, (r * 0.80, r * 0.80, r * 0.42), kesit, eb or C.KOK, seg=22, hal=12)
            k.rotation_mode = 'QUATERNION'
            k.rotation_quaternion = (y * yon).to_track_quat('Z', 'Y')
    return o


def cit():
    """Sivri uçlu kütük kazık, arkasında iki yatay sırık."""
    for z in (1.6, 3.6):
        kutukcuk('sirik', (-1.35, 0.55, z), (1.35, 0.55, z), 0.34, AHSAP2())
    MK.dondur('kazik', [(0.93, -0.1), (0.94, 0.8), (0.90, 2.6), (0.88, 4.7), (0.5, 4.75)], malzeme('kazik', '#a86f3e', 0.7, r2='#c98c52', aralik=(0, 5), gurultu=0.10, gurultu_olcek=1.4), C.KOK)
    kure('yigin', (0, -0.35, 0.0), (1.45, 0.95, 0.42), malzeme('yigin', '#b98f58', 0.95, gurultu=0.08), seg=26, hal=14)
    kure('uc', (0, 0, 4.55), (0.92, 0.92, 1.75), KESIT(), sekil=lambda x, y, z: (x * (1 - 0.80 * max(0, z)), y * (1 - 0.80 * max(0, z)), z if z > 0 else z * 0.06), seg=30, hal=20)
    for z in (1.6, 3.6):
        boru('bag', [(0.95 * COS(a), 0.95 * S(a), z + 0.05 * S(3 * a)) for a in [PI2 * i / 20 for i in range(21)]], [0.17] * 21, IP(), C.KOK, n=40, seg=10)
    cekim('cit', 36, 72, 18, 66, 3, EG)


def tabela():
    """Kampın kapısı: iki direk, üst kiriş, iple asılı levha (yazısını oyun yazar)."""
    D = malzeme('kazik', '#a86f3e', 0.7, r2='#c98c52', aralik=(0, 5), gurultu=0.10, gurultu_olcek=1.4)
    for s in (-1, 1):
        kutukcuk('direk', (s * 5.0, 0, 0.5), (s * 5.0, 0, 11.2), 0.72, D, KESIT())
        for z in (9.7, 10.1):
            boru('bag', [(s * 5.0 + 0.86 * COS(a), 0.86 * S(a), z) for a in [PI2 * i / 20 for i in range(21)]], [0.20] * 21, IP(), C.KOK, n=40, seg=10)
        tas((s * 5.0 - 0.75, -0.5, 0.25), (0.75, 0.65, 0.5), malzeme('tas', '#b8b2a6', 0.85, r2='#d9d4c8', aralik=(-0.5, 0.5)), 3 + s)
        tas((s * 5.0 + 0.7, -0.6, 0.2), (0.6, 0.55, 0.42), malzeme('tas', '#b8b2a6', 0.85), 9 + s)
    kutukcuk('kiris', (-6.4, -0.1, 9.9), (6.4, -0.1, 9.9), 0.62, D, KESIT())
    for s in (-1, 1):
        boru('ip', [(s * 2.9, -0.35, 9.4), (s * 2.9, -0.45, 7.9)], (0.11, 0.11), IP(), C.KOK, n=4, seg=8)
    P = [(-4.0, 5.35), (0, 5.2), (4.05, 5.3), (4.3, 6.7), (4.0, 8.0), (0, 8.1), (-4.05, 8.0), (-4.3, 6.6)]
    levha('levha', P, 0.7, malzeme('levhat', '#e6b26e', 0.6, r2='#f5d29b', aralik=(-3, 3), gurultu=0.04, gurultu_olcek=0.8), y=-0.45, pah=0.2)
    kure('palamut', (0, -0.2, 11.3), (0.75, 0.62, 0.95), malzeme('pal', '#c67a34', 0.35, kaplama=0.5), seg=30, hal=20)
    kure('palsapka', (0, -0.2, 11.75), (0.92, 0.80, 0.55), malzeme('pals', '#7b4a28', 0.8), sekil=lambda x, y, z: (x, y, max(z, -0.25)), seg=30, hal=20)
    boru('palsap', [(0, -0.2, 12.2), (0.12, -0.2, 12.75)], (0.14, 0.10), malzeme('pals', '#7b4a28', 0.8), n=4, seg=8)
    cekim('tabela', 140, 142, 70, 134, 2.6, EG)


def kopru_kemer():
    """Köprünün iki kavisli taşıyıcısı (tahtalar gelmeden de durur)."""
    for y, m in ((3.2, AHSAP2()), (-3.2, AHSAP())):
        boru('kemer', [(x, y, 3.0 * (1 - (x / 12.6) ** 2) - 0.6) for x in [-12.6 + 25.2 * i / 12 for i in range(13)]], [0.62] * 13, m, C.KOK, n=60, seg=18)
    for s in (-1, 1):
        kutukcuk('ayak', (s * 12.3, -3.2, -1.6), (s * 12.3, -3.2, 1.0), 0.62, AHSAP2(), KESIT())
    cekim('kopru_kemer', 280, 70, 140, 50, 2.4, EG)


def kopru_tahta():
    kutu('t', (0, 0, 0.42), (2.62, 8.2, 0.80), ACIK(), pah=0.16)
    for y in (-3.4, 3.4):
        kure('civi', (0, y, 0.84), (0.20, 0.20, 0.08), CIVI(), seg=14, hal=8)
    kure('civi', (0, -4.12, 0.45), (0.17, 0.06, 0.17), CIVI(), seg=14, hal=8)
    cekim('kopru_tahta', 32, 32, 16, 20, 3.4, EG)


def kopru_korkuluk():
    """Köprü bitince beliren yan korkuluk: dikmeler ve iki sıra ip."""
    f = lambda x: 3.0 * (1 - (x / 12.6) ** 2)
    X = (-12.2, -6.1, 0, 6.1, 12.2)
    for x in X:
        kutukcuk('dikme', (x, -4.3, f(x) - 1.0), (x, -4.3, f(x) + 4.3), 0.42, AHSAP(), KESIT())
    for dz in (2.3, 3.7):
        N = []
        for a, b in zip(X, X[1:]):
            N += [(a + (b - a) * u, -4.5, f(a) + (f(b) - f(a)) * u + dz - 0.75 * S(math.pi * u)) for u in (0, 0.25, 0.5, 0.75)]
        boru('ip', N + [(X[-1], -4.5, f(X[-1]) + dz)], [0.17] * (len(N) + 1), IP(), C.KOK, n=110, seg=10)
    cekim('kopru_korkuluk', 276, 100, 138, 84, 2.4, EG)


# çadır: hafif yan duran üçgen prizma; dört katman aynı karede
CG, CB, CD, CA = 5.6, 8.4, 9.6, -24            # yarı en, boy, derinlik, dönüklük


def _cadir():
    return bos('cadir', C.KOK, (-0.6, 0, 0), (0, 0, CA))


def cadir_cek(ad):
    cekim(ad, 164, 122, 82, 106, 2.4, EG)


def cadir_ortu():
    k = _cadir()
    kutu('ortu', (0, CD / 2 - 2.0, 0.12), (CG * 2 + 1.2, CD + 1.0, 0.24), malzeme('ortu', '#8c6a4a', 0.85, gurultu=0.05), eb=k, pah=0.1)
    kutu('ortu2', (0, CD / 2 - 2.0, 0.26), (CG * 2 + 0.2, CD + 0.1, 0.10), malzeme('ortu2', '#b98f63', 0.85), eb=k, pah=0.04)
    for x in (-CG - 0.9, CG + 0.9):
        for y in (-2.6, CD - 1.6):
            kutukcuk('kazik', (x, y, -0.1), (x + 0.25 * math.copysign(1, x), y, 1.0), 0.20, AHSAP2(), KESIT(), k, 12)
    cadir_cek('cadir_ortu')


def cadir_iskelet():
    k = _cadir()
    for y in (-2.0, CD - 2.4):
        for s in (-1, 1):
            kutukcuk('sirik', (s * CG, y, 0), (-s * 0.75, y + 0.2 * s, CB + 1.0), 0.34, AHSAP(), KESIT(), k)
        boru('bag', [(0.62 * COS(a), y + 0.62 * S(a), CB - 0.15) for a in [PI2 * i / 20 for i in range(21)]], [0.22] * 21, IP(), k, n=40, seg=10)
    kutukcuk('mahya', (0, -3.2, CB + 0.35), (0, CD - 1.4, CB + 0.35), 0.34, AHSAP(), KESIT(), k)
    cadir_cek('cadir_iskelet')


def _yuzey(ad, P, mal, eb, n=16, sis=0.35):
    """Dört köşeli kumaş (a b c d), ortası içe çöker."""
    a, b, c, d_ = [Vector(p) for p in P]
    N = (b - a).cross(d_ - a).normalized()
    v, f = [], []
    for i in range(n + 1):
        for j in range(n + 1):
            u, w = i / n, j / n
            v.append(((a * (1 - u) + b * u) * (1 - w) + (d_ * (1 - u) + c * u) * w) - N * sis * S(math.pi * u) * S(math.pi * w))
    for i in range(n):
        for j in range(n):
            q = i * (n + 1) + j
            f.append((q, q + n + 1, q + n + 2, q + 1))
    o = nesne(ad, v, f, mal, eb)
    m = o.modifiers.new('k', 'SOLIDIFY')
    m.thickness, m.offset = 0.16, 0
    return o


def cadir_bez(i):
    r1, r2, sr = (('#d98f1f', '#f7c25a', '#fff3da'), ('#2f7f96', '#6fbdd0', '#fff3da'))[i]

    def f():
        k = _cadir()
        B, IC, SR = malzeme('bez' + r1, r1, 0.8, r2=r2, aralik=(0, CB), sss=0.05), malzeme('bezic', '#5a4632', 0.95), malzeme('bezserit', sr, 0.8)
        y0, y1, g, b = -2.6, CD - 2.0, CG + 0.35, CB + 0.55
        _yuzey('sag', [(g, y0, 0.1), (g, y1, 0.1), (0, y1, b), (0, y0, b)], B, k)
        _yuzey('sol', [(-g, y1, 0.1), (-g, y0, 0.1), (0, y0, b), (0, y1, b)], B, k)
        _yuzey('arka', [(-g, y1 - 0.1, 0.1), (g, y1 - 0.1, 0.1), (0.05, y1 - 0.1, b), (-0.05, y1 - 0.1, b)], IC, k, sis=0)
        for s in (-1, 1):                                # ön kenar ve etek şeridi
            boru('kenar', [(s * g, y0 - 0.05, 0.1), (s * g * 0.5, y0 - 0.05, b * 0.49), (0, y0 - 0.05, b + 0.05)], (0.26, 0.24, 0.26), SR, k, n=20, seg=12)
        boru('etek', [(g + 0.03, y0, 0.25), (g + 0.03, (y0 + y1) / 2, 0.25), (g + 0.03, y1, 0.25)], (0.2, 0.2, 0.2), SR, k, n=14, seg=10)
        boru('mahya', [(0, y0 - 0.1, b + 0.08), (0, y1, b + 0.08)], (0.26, 0.26), SR, k, n=6, seg=12)
        cadir_cek(f'cadir_bez_{i}')
    return f'cadir_bez_{i}', f


def cadir_perde(i):
    r1, r2 = (('#f0ab3c', '#ffd98a'), ('#4b9db3', '#9ad5e2'))[i]

    def f():
        k = _cadir()
        B = malzeme('perde' + r1, r1, 0.8, r2=r2, aralik=(0, CB), sss=0.05)
        y0, g, b = -2.75, CG + 0.2, CB + 0.35
        for s in (-1, 1):                                # iki yana toplanmış ön perde
            n, v, fa = 22, [], []
            for i_ in range(n + 1):
                u = i_ / n
                dis = g * (1 - u)
                ic = dis - (0.55 + 2.7 * S(math.pi * min(1, u * 1.35 + 0.05)) ** 1.5) * (1 - u) ** 0.5 if u < 0.74 else dis * 0.30 * (1 - u) / 0.26
                for j in range(9):
                    w = j / 8
                    v.append((s * (dis + (max(0, ic) - dis) * w), y0 - 0.24 * S(w * math.pi * 3) * (1 - u) - 0.05, 0.12 + b * u))
            for a in range(n):
                for j in range(8):
                    q = a * 9 + j
                    fa.append((q, q + 1, q + 10, q + 9))
            o = nesne('perde', v, fa, B, k)
            m = o.modifiers.new('k', 'SOLIDIFY')
            m.thickness, m.offset = 0.2, 0
            kure('bag', (s * (g * 0.60 - 0.55), y0 - 0.35, 0.12 + b * 0.36), (0.75, 0.26, 0.24), malzeme('bezbag', '#c2413b', 0.6), k, rot=(0, s * 20, 0), seg=20, hal=12)
        kutukcuk('sopa', (0, y0 + 0.2, b), (0, y0 + 0.2, b + 2.3), 0.13, AHSAP2(), None, k, 10)
        levha('bayrak', [(0.05, b + 2.2), (1.9, b + 1.55), (0.05, b + 0.9)], 0.14, malzeme('cbayrak', '#c2413b', 0.6), k, y=y0 + 0.2, pah=0.05)
        cadir_cek(f'cadir_perde_{i}')
    return f'cadir_perde_{i}', f


def bayrak_direk():
    """Kampın bayrağı: iki çadırın arasında uzun direk, çam yeşili bayrakta sarı palamut."""
    kutukcuk('direk', (0, 0, 0.3), (0, 0, 17.6), 0.40, AHSAP(), None)
    kure('topuz', (0, 0, 18.0), 0.62, ALTIN(), seg=26, hal=16)
    n, m, v, f = 26, 14, [], []
    for i in range(n + 1):
        for j in range(m + 1):
            u, w = i / n, j / m
            v.append((0.4 + 7.4 * u, -0.1 - 0.55 * S(u * 6.0) * u ** 0.6, 17.0 - 5.0 * w - 0.55 * u ** 2 + 0.25 * S(u * 6.0)))
    for i in range(n):
        for j in range(m):
            a = i * (m + 1) + j
            f.append((a, a + 1, a + m + 2, a + m + 1))
    o = nesne('bayrak', v, f, malzeme('kbayrak', '#2f6d52', 0.75, r2='#4f9a78', aralik=(11.5, 17)), C.KOK)
    k = o.modifiers.new('k', 'SOLIDIFY')
    k.thickness = 0.14
    y = -0.1 - 0.55 * S(0.5 * 6.0) * 0.5 ** 0.6 - 0.25
    kure('pal', (4.0, y - 0.05, 14.1), (0.95, 0.16, 1.15), malzeme('pal2', '#ffcb52', 0.5), seg=26, hal=16)
    kure('pals', (4.0, y - 0.12, 14.75), (1.15, 0.16, 0.55), malzeme('pal3', '#e8a11f', 0.6), sekil=lambda a, b, c: (a, b, max(c, -0.2)), seg=26, hal=16)
    boru('palsap', [(4.0, y - 0.1, 15.2), (4.15, y - 0.1, 15.8)], (0.15, 0.12), malzeme('pal3', '#e8a11f', 0.6), n=4, seg=8)
    for i, (x, z, b) in enumerate(((-0.8, 0.3, 0.75), (0.75, 0.25, 0.7), (0.05, 0.3, 0.8))):
        tas((x, -0.6 - 0.3 * (i == 2), z), (b, b * 0.8, b * 0.65), malzeme('tas', '#b8b2a6', 0.85, r2='#d9d4c8', aralik=(-0.5, 0.5)), 20 + i)
    cekim('bayrak_direk', 116, 200, 24, 192, 2.4, EG)


def direk():
    """Flama ve fener direği."""
    kutukcuk('direk', (0, 0, 0.5), (0, 0, 21.6), 0.62, AHSAP(), KESIT())
    for z in (12.6, 20.2):
        for dz in (-0.2, 0.2):
            boru('bag', [(0.76 * COS(a), 0.76 * S(a), z + dz) for a in [PI2 * i / 20 for i in range(21)]], [0.21] * 21, IP(), C.KOK, n=40, seg=10)
    for i, (x, z, b) in enumerate(((-0.95, 0.35, 0.85), (0.9, 0.3, 0.78), (0.0, 0.35, 0.95))):
        tas((x, -0.7 - 0.3 * (i == 2), z), (b, b * 0.8, b * 0.65), malzeme('tas', '#b8b2a6', 0.85, r2='#d9d4c8', aralik=(-0.5, 0.5)), 30 + i)
    cekim('direk', 44, 232, 22, 222, 2.2, EG)


def flama(i):
    r1, r2 = (('#c2413b', '#ee7268'), ('#e0a93b', '#ffd77a'), ('#2f7f96', '#7cc6d8'))[i]

    def f():
        M = malzeme('flm' + r1, r1, 0.7, r2=r2, aralik=(-5, 0))
        levha('flama', [(-2.0, -0.15), (2.0, -0.15), (1.05, -2.6), (0.12, -5.0), (-0.12, -5.0), (-1.05, -2.6)], 0.30, M, pah=0.12)
        levha('serit', [(-2.08, 0.18), (2.08, 0.18), (1.92, -0.55), (-1.92, -0.55)], 0.46, malzeme('flms', '#fff3da', 0.7), pah=0.14)
        kure('puan', (0, -0.20, -1.75), (0.62, 0.10, 0.62), malzeme('flms', '#fff3da', 0.7), seg=24, hal=14)
        cekim(f'flama_{i}', 48, 60, 24, 5, 3, EG)
    return f'flama_{i}', f


def sal_kutuk():
    """Salın bir kütüğü: uca bakıyoruz, halkalı kesit önde."""
    r = 1.42
    d_ = tomruk(r, 15.0, malzeme('salkabuk', '#8f5b36', 0.8, gurultu=0.12, gurultu_olcek=1.6), KESIT(), HALKA(), (0, 0, r * 0.62), donuk=-90)
    cekim('sal_kutuk', 34, 56, 17, 40, 3, EG)


def sal_direk():
    kutukcuk('direk', (0, 0, -0.2), (0, 0, 19.4), 0.52, AHSAP(), KESIT())
    kutukcuk('seren', (-5.6, -0.4, 16.6), (5.6, -0.4, 16.6), 0.36, AHSAP(), KESIT())
    for a_ in (35, -35):
        boru('bag', [(0.75 * COS(a) * COS(math.radians(a_)), -0.2 + 0.85 * S(a), 16.6 + 0.75 * COS(a) * S(math.radians(a_))) for a in [PI2 * i / 20 for i in range(21)]], [0.18] * 21, IP(), C.KOK, n=40, seg=10)
    cekim('sal_direk', 130, 206, 65, 198, 2.2, EG)


def yelken():
    """Krem yelken, altında ve üstünde hardal şerit, ortasında palamut."""
    n, m, v, f = 24, 24, [], []
    for i in range(n + 1):
        for j in range(m + 1):
            u, w = 2 * i / n - 1, j / m
            g = 5.2 - 0.5 * S(math.pi * w) + 0.5 * w
            v.append((g * u, -0.9 - 1.9 * COS(u * 1.35) * S(math.pi * (0.12 + 0.80 * w)), 16.4 - 11.2 * w - 0.35 * COS(u * 1.57) * w))
    for i in range(n):
        for j in range(m):
            a = i * (m + 1) + j
            f.append((a, a + 1, a + m + 2, a + m + 1))
    me = nesne('yelken', v, f, malzeme('yel', '#fff1d6', 0.8, sss=0.1), C.KOK)
    me.data.materials.append(malzeme('yel2', '#e0a93b', 0.8))
    for p in me.data.polygons:
        w = sum(v[q][2] for q in p.vertices) / 4
        if w > 15.0 or w < 6.9:
            p.material_index = 1
    k = me.modifiers.new('k', 'SOLIDIFY')
    k.thickness = 0.16
    kure('pal', (0, -2.72, 10.6), (1.45, 0.30, 1.75), malzeme('pal', '#c67a34', 0.35, kaplama=0.3), rot=(4, 0, 0), seg=30, hal=20)
    kure('pals', (0, -2.80, 11.7), (1.80, 0.36, 0.95), malzeme('pals', '#7b4a28', 0.8), rot=(4, 0, 0), sekil=lambda a, b, c: (a, b, max(c, -0.15)), seg=30, hal=20)
    boru('palsap', [(0, -2.75, 12.5), (0.25, -2.7, 13.4)], (0.24, 0.18), malzeme('pals', '#7b4a28', 0.8), n=4, seg=10)
    cekim('yelken', 122, 136, 61, 174, 2.4, EG)


def basamak():
    """Yamaç basamağı: önü kütük, üstü çiğnenmiş toprak."""
    kutu('toprak', (0, 1.6, 0.55), (7.4, 3.6, 1.1), malzeme('basto', '#caa36a', 0.95, r2='#e2c48c', aralik=(-0.4, 0.55), gurultu=0.06), pah=0.3)
    kutukcuk('kutuk', (-4.1, -0.35, 0.62), (4.1, -0.35, 0.62), 0.72, KABUK(), KESIT())
    for s in (-1, 1):
        kutukcuk('kazik', (s * 2.7, -1.15, -0.4), (s * 2.7, -1.15, 1.45), 0.27, AHSAP(), KESIT())
    cekim('basamak', 100, 34, 50, 26, 2.6, EG)


def kus_kutu():
    """Kuş evinin gövdesi: yuvarlak giriş, tünek."""
    M = malzeme('kkutu', '#e2b073', 0.6, r2='#f1cd98', aralik=(-3, 3), gurultu=0.04)
    levha('govde', [(-2.3, 0), (2.3, 0), (2.3, 4.1), (0, 5.7), (-2.3, 4.1)], 3.0, M, y=-0.6, pah=0.18)
    kure('delik', (0, -2.05, 2.85), (0.98, 0.16, 0.98), malzeme('kdelik', '#4a2f1d', 0.9), seg=30, hal=16)
    MK.halka(1.02, 0, 0.17, malzeme('khalka', '#fff3da', 0.6), bos('hh', C.KOK, (0, -2.08, 2.85), (90, 0, 0)))
    kutukcuk('tunek', (0, -2.0, 1.15), (0, -3.5, 1.25), 0.20, AHSAP2(), KESIT(), n=12)
    kutu('taban', (0, -0.7, -0.05), (5.2, 3.6, 0.42), AHSAP2(), pah=0.14)
    cekim('kus_kutu', 60, 72, 30, 62, 3, EG)


def kus_cati(i):
    r1, r2 = (('#c2413b', '#e8776c'), ('#2f6d8a', '#6cb2c9'))[i]

    def f():
        M = malzeme('kcati' + r1, r1, 0.6, r2=r2, aralik=(-2.2, 2.2))
        for s in (-1, 1):
            for k in range(3):                            # üç sıra pedavra
                u = (k + 0.5) / 3
                kutu('pedavra', (s * (0.45 + 2.75 * u), -0.7, 2.05 - 2.05 * u + 0.12 * (2 - k)), (1.55, 4.3, 0.34), M, pah=0.12, rot=(0, s * 37, 0))
        kutu('mahya', (0, -0.7, 2.62), (0.75, 4.5, 0.42), malzeme('kmahya', '#fff3da', 0.6), pah=0.15)
        cekim(f'kus_cati_{i}', 84, 48, 42, 38, 3, EG)
    return f'kus_cati_{i}', f


def oturak():
    """Kütük tabure."""
    MK.dondur('govde', [(1.5, -0.05), (1.78, 0.1), (1.66, 1.3), (1.62, 2.7), (1.55, 2.95), (1.2, 3.0)], KABUK(), C.KOK)
    for r, m, z in ((1.52, KESIT(), 3.10), (1.10, HALKA(), 3.12), (0.92, KESIT(), 3.14), (0.52, HALKA(), 3.16), (0.36, KESIT(), 3.18)):
        kure('ust', (0, 0, z - 0.32), (r, r, 0.36), m, seg=36, hal=14)
    cekim('oturak', 44, 48, 22, 41, 3, EG)


def masa_ayak():
    """Çapraz masa ayağı."""
    for s in (-1, 1):
        kutu('capraz', (0, -0.22 * s, 3.1), (0.78, 0.62, 7.7), AHSAP() if s > 0 else AHSAP2(), pah=0.14, rot=(0, s * 33, 0))
        kutu('capraza', (0, 5.0 - 0.22 * s, 3.1), (0.78, 0.62, 7.7), AHSAP2(), pah=0.14, rot=(0, s * 33, 0))
    kure('civi', (0, -0.62, 3.1), (0.26, 0.12, 0.26), CIVI(), seg=16, hal=10)
    cekim('masa_ayak', 66, 86, 33, 74, 2.6, EG)


def masa_tabla():
    """Masanın sol yarısı; sağı aynadan. Dayanak: masanın ortası, tablanın altı."""
    for j in range(4):
        kutu('kalas', (-6.4, -2.4 + 2.55 * j, 0.45), (12.9, 2.4, 0.85), ACIK() if j % 2 else malzeme('acik2', '#dda866', 0.6, gurultu=0.05), pah=0.18)
    kutu('on', (-6.4, -3.72, 0.10), (12.7, 0.34, 0.95), AHSAP(), pah=0.12)
    for x in (-11.2, -5.0, -1.0):
        kure('civi', (x, -3.92, 0.15), (0.20, 0.08, 0.20), CIVI(), seg=14, hal=8)
    cekim('masa_tabla', 140, 40, 134, 26, 2.4, EG)


def fener(x=0.0):
    """Camlı kamp feneri: çam yeşili gövde, tel sap; ışığını oyun yakar. Dayanak: sapın tepesi."""
    G, G2 = malzeme('fgov', '#2f5d4a', 0.4, kaplama=0.5, r2='#4b8a6e', aralik=(-1, 1)), malzeme('fgov2', '#e0a93b', 0.35, kaplama=0.5)
    boru('sap', [(-1.35, 0, -2.2), (-1.45, 0, -1.1), (0, 0, -0.1), (1.45, 0, -1.1), (1.35, 0, -2.2)], (0.10,) * 5, CIVI(), C.KOK, n=30, seg=8)
    MK.dondur('kapak', [(0.35, -1.55), (0.95, -1.85), (1.55, -2.25), (1.60, -2.50), (1.2, -2.6)], G, C.KOK)
    kure('topuz', (0, 0, -1.5), 0.34, G2, seg=18, hal=12)
    MK.dondur('cam', [(1.02, -2.55), (1.34, -3.1), (1.38, -3.9), (1.12, -4.75)], malzeme('fcam', '#ffe7a6', 0.25, kaplama=0.6, isima=0.75, r2='#fff6d8', aralik=(-4.7, -2.6)), C.KOK)
    for a in (-2.35, -0.79):
        boru('tel', [(1.22 * COS(a), 1.22 * S(a), -2.5), (1.52 * COS(a), 1.52 * S(a), -3.6), (1.28 * COS(a), 1.28 * S(a), -4.8)], (0.09,) * 3, G, C.KOK, n=12, seg=8)
    MK.dondur('taban', [(1.15, -4.7), (1.62, -4.95), (1.68, -5.45), (1.45, -5.7)], G, C.KOK)
    MK.halka(1.66, -5.15, 0.10, G2)
    cekim('fener', 42, 68, 21, 5, 3, EG)


# ağaç ev: dayanak hep ağacın ortası, platformun üstü (sağ yarılar aynadan)
def ev_basamak():
    kutukcuk('b', (-2.9, 0, 0), (2.9, 0, 0), 0.52, AHSAP(), KESIT())
    for s in (-1, 1):
        boru('ip', [(s * 2.1, -0.1, -0.9), (s * 2.1, -0.15, 0.9)], (0.15, 0.15), IP(), C.KOK, n=4, seg=8)
        kure('d', (s * 2.1, -0.45, 0), (0.34, 0.3, 0.40), IP(), seg=16, hal=10)
    cekim('ev_basamak', 74, 22, 37, 11, 2.8, EG)


def ev_platform():
    for i in range(6):
        kutu('kalas', (-1.15 - 2.2 * i, 0.4, -0.45), (2.1, 8.6, 0.85), ACIK() if i % 2 else malzeme('acik2', '#dda866', 0.6, gurultu=0.05), pah=0.16)
    kutu('kiris', (-6.4, -3.7, -1.25), (13.2, 0.8, 0.95), AHSAP2(), pah=0.2)
    kutukcuk('payanda', (-9.6, -3.2, -1.4), (-2.6, -2.2, -7.0), 0.50, AHSAP2(), KESIT())
    cekim('ev_platform', 150, 96, 140, 20, 2.4, EG)


def ev_duvar():
    M, M2 = malzeme('evd', '#d9a263', 0.65, r2='#eec08a', aralik=(-4, 4), gurultu=0.05), malzeme('evd2', '#c48c50', 0.65, gurultu=0.05)
    for i in range(5):                                    # yatay kalaslar, pencere boşluğu üstten çakılı çerçeveyle
        kutu('kalas', (-5.75, 0, 1.05 + 1.95 * i), (7.7, 0.9, 1.86), M if i % 2 else M2, pah=0.18)
    for x in (-9.6, -1.95):
        kutu('dikme', (x, -0.35, 4.95), (0.85, 1.1, 10.2), AHSAP(), pah=0.2)
    levha('pencere', yuvarlak(-7.75, -3.85, 3.6, 7.4, 0.9), 0.35, malzeme('pcam', '#ffe3a0', 0.4, isima=0.55, r2='#fff3cf', aralik=(3.5, 7.4)), y=-0.55, pah=0.08)
    for a, b in (((-5.8, -0.80, 5.5), (0.34, 0.3, 3.9)), ((-5.8, -0.84, 5.5), (3.9, 0.3, 0.34))):
        kutu('kafes', a, b, malzeme('pcer', '#fff3da', 0.6), pah=0.08)
    P = [(-7.85, 3.5), (-3.75, 3.5), (-3.75, 7.5), (-7.85, 7.5)]
    for (xa, za), (xb, zb) in zip(P, P[1:] + P[:1]):
        kutukcuk('cer', (xa, -0.80, za), (xb, -0.80, zb), 0.26, malzeme('pcer', '#fff3da', 0.6), None, n=12)
    kutu('saksi', (-5.8, -1.15, 2.95), (4.3, 1.0, 0.85), AHSAP2(), pah=0.18)
    for i in range(5):
        kure('cicek', (-7.4 + 0.8 * i, -1.25, 3.65 + 0.12 * (i % 2)), 0.42, malzeme('evc' + str(i % 2), ('#c2413b', '#ffcb52')[i % 2], 0.6), seg=16, hal=10)
        kure('yap', (-7.0 + 0.8 * i, -1.1, 3.40), (0.45, 0.3, 0.3), malzeme('evy', '#4f8a56', 0.7), seg=12, hal=8)
    cekim('ev_duvar', 104, 112, 102, 106, 2.4, EG)


def ev_korkuluk():
    for x in (-12.6, -10.1, -7.6, -5.1):
        kutukcuk('dikme', (x, -3.8, 0), (x, -3.8, 3.5), 0.34, AHSAP(), KESIT())
    for z in (1.5, 3.0):
        kutukcuk('sirik', (-13.2, -4.0, z), (-4.5, -4.0, z), 0.30, malzeme('acik2', '#dda866', 0.6, gurultu=0.05), KESIT())
    cekim('ev_korkuluk', 104, 52, 142, 42, 2.4, EG)


def ev_cati():
    """Çatının sol yarısı: bize bakan eğik yüz, dört sıra tahta kiremit, tepede krem mahya. Dayanak: ortası, saçağın altı."""
    M = [malzeme('evcati' + str(k), a, 0.65, r2=b, aralik=(-1.4, 1.4)) for k, (a, b) in enumerate((('#2f6d52', '#4f9274'), ('#3b7d60', '#63a585')))]
    rnd = random.Random(8)
    for sira in range(4):                                 # alttan üste; her sıra biraz içeride ve geride
        u, sol = sira / 3, -13.4 + 1.55 * sira
        n = 5
        en = (0.55 - sol) / n
        for j in range(n):
            x = sol + en * (j + 0.5)
            kutu('kiremit', (x, -4.6 + 1.55 * sira, 0.9 + 1.55 * sira + rnd.uniform(-0.08, 0.08)), (en - 0.10, 0.50, 2.75), M[(sira + j) % 2], pah=0.20, rot=(-40, rnd.uniform(-1.6, 1.6), 0))
    kutu('sacak', (-6.6, -5.0, -0.35), (14.0, 0.7, 0.75), malzeme('pcer', '#fff3da', 0.6), pah=0.18)
    kutukcuk('mahya', (-8.6, 0.9, 7.1), (0.4, 0.9, 7.1), 0.46, malzeme('pcer', '#fff3da', 0.6), None)
    cekim('ev_cati', 152, 96, 144, 86, 2.4, EG)


# ================================================================ iki bölgenin fonu
def bas_koy(f, x, y, z=0.0, o=1.0, don=0.0):
    """arac/cevre işlevleri C.KOK'a kurar: parçayı istenen yere taşımak için kök geçici olarak değişir."""
    eski = C.KOK
    C.KOK = bos('yer', eski, (x, y, z), (0, 0, don))
    C.KOK.scale = (o,) * 3 if not hasattr(o, '__len__') else o
    try:
        f()
    finally:
        C.KOK = eski


def kopya(kok, x, y, z=0.0, o=1.0, don=0.0):
    """Kökün altındakileri aynı mesh'le çoğaltır."""
    k = bos('kopya', C.KOK, (x, y, z), (0, 0, don))
    k.scale = (o,) * 3 if not hasattr(o, '__len__') else o
    for c in kok.children:
        n = c.copy()
        bpy.context.scene.collection.objects.link(n)
        n.parent = k
    return k


def cam_kalip(r1, r2, gv, kat_=4):
    """Uzakta (kare dışında) duran çam kalıbı: kopyalanarak orman olur."""
    eski = C.KOK
    C.KOK = k = bos('kalip', eski, (0, 0, -900))
    cam_agaci(r1, r2, gv, kat_)
    C.KOK = eski
    return k


def yumusak(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def arazi(kara, r1, r2, x0=-88, x1=88, y0=-120, y1=44, nx=260, ny=180, dip=2.6, tumsek=None):
    """Yükseklik haritası: kara(x, y) > 0 düz zemin (z = 0), eksi değerde suya iner; kıyısı koyu ıslak kum."""
    v, f, k = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            m = kara(x, y)
            q = yumusak(-3.2, 2.6, m)
            v.append((x, y, dip * (q - 1) + (tumsek(x, y) if tumsek else 0)))
            k.append(yumusak(0.2, 5.0, m + 0.7 * S(x * 0.9) * S(y * 0.7)))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    nesne('arazi', v, f, malzeme('arazi' + r1, r1, 0.95, r2=r2, nitelik='k', aralik=(0.05, 0.95), gurultu=0.045, gurultu_olcek=0.35), C.KOK, nitelik={'k': k})


def su(r1, r2, z=-1.15, y0=-120, y1=134):
    M = malzeme('su' + r1, r1, 0.16, r2=r2, eksen='y', aralik=(-40, 110))
    M.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.7
    nesne('su', [(-130, y0, z), (130, y0, z), (130, y1, z), (-130, y1, z)], [(0, 1, 2, 3)], M, C.KOK)


def isilti(rnd, n, xa, ya, z=-1.1, r='#eefaff'):
    """Suyun üstünde ince parlak çizgiler."""
    M = malzeme('isilti', r, 0.4, isima=0.5)
    for _ in range(n):
        x, y = rnd.uniform(*xa), rnd.uniform(*ya)
        kure('isilti', (x, y, z), (rnd.uniform(1.2, 3.6), 0.35 + 0.012 * max(0, y), 0.03), M, seg=20, hal=8)


def yerde(rnd, n, bos_yer, xa=(-79, 79), ya=(-60, 24)):
    """Çam iğnesi, kozalak, çakıl, ot öbeği: seyrek, açık; yapıların durduğu yerler boş kalır."""
    IG, KZ, CK, OT = malzeme('igne', '#c79a52', 0.9), malzeme('kozalak', '#9a6b42', 0.85), malzeme('cakil', '#d8cdb6', 0.85), malzeme('otb', '#9db26a', 0.8, r2='#c4cf8c', aralik=(0, 1.2))
    for i in range(n):
        x, y = rnd.uniform(*xa), rnd.uniform(*ya)
        if bos_yer(x, y):
            continue
        q = rnd.random()
        if q < 0.55:
            for _ in range(5):
                a, b = rnd.uniform(0, math.pi), rnd.uniform(0.5, 1.1)
                X, Y = x + rnd.uniform(-1.6, 1.6), y + rnd.uniform(-3, 3)
                boru('igne', [(X - b * COS(a), Y - b * S(a) * 2, 0.06), (X + b * COS(a), Y + b * S(a) * 2, 0.06)], (0.07, 0.05), IG, C.KOK, n=3, seg=6)
        elif q < 0.68:
            kure('kozalak', (x, y, 0.35), (0.42, 0.5, 0.5), KZ, seg=16, hal=10)
        elif q < 0.84:
            kure('cakil', (x, y, 0.15), (rnd.uniform(0.4, 0.8), rnd.uniform(0.4, 0.7), 0.3), CK, seg=16, hal=10)
        else:
            ot(x, y, 0, OT, rnd.uniform(0.9, 1.5), 5, rnd)


def uzak_orman(rnd, y, renkler, araliklar, boy=(1.3, 2.1), z=-1.2):
    """Karşı kıyının çam sırası; renkler: (alt, üst, gövde)."""
    K_ = cam_kalip(*renkler, 4)
    for xa, xb, n in araliklar:
        for i in range(n):
            o, x = rnd.uniform(*boy), xa + (xb - xa) * (i + rnd.uniform(0.1, 0.9)) / n
            if abs(abs(x) - 80) < 3.4 * o + 0.5:         # fon iki yandan aynayla sürer: ağaç ek yerine gelirse ikizi yapışır
                continue
            kopya(K_, x, y + rnd.uniform(-4, 4), z, (o * rnd.uniform(0.85, 1.05), o, o * rnd.uniform(0.95, 1.2)), rnd.uniform(0, 360))


def fon_cek(ad, ust=400):
    cekim(ad, 1600, ust + 120, 800, ust, 1.4, EG)


def fon_gol():
    """Göl Kıyısı, sabah: karşıda sisli çam sırası, geniş göl, solda köprünün deresi (x 480), sağda salın koyu (x 1410)."""
    rnd = random.Random(12)
    dere = lambda x, y: abs(x + 32 - 2.2 * S(y * 0.055)) - 8.6
    kiyi = lambda x, y: 27 + 3.2 * S(x * 0.085 + 0.6) + 1.4 * S(x * 0.21) - y
    koy = lambda x, y: max(46.5 + 1.8 * S(y * 0.12) - x, -36 + 2.0 * S(x * 0.2) - y)
    kara = lambda x, y: min(dere(x, y), kiyi(x, y), koy(x, y))
    arazi(kara, '#9c7842', '#d3b47c')
    su('#4f9fbb', '#a9dbe6')
    isilti(rnd, 46, (-84, 84), (36, 118))
    isilti(rnd, 9, (50, 84), (-30, 20))
    isilti(rnd, 5, (-37, -27), (-80, 10))
    # karşı kıyı
    for x, r, b in ((-70, 34, 14), (-20, 40, 11), (34, 36, 15), (80, 30, 12)):
        kure('sirt', (x, 168, -2), (r, 12, b), malzeme('sirt', '#79aca0', 0.95, r2='#93c0b2', aralik=(-8, 14)), seg=60, hal=36)
    SN.sis_perdesi(158, -2, 20, '#e6f3f0', 0.62)
    uzak_orman(rnd, 146, ('#7fb0a2', '#a3cdbd', '#93a79a'), ((-86, 86, 30),), (1.2, 1.8))
    SN.sis_perdesi(140, -2, 15, '#e2f1ee', 0.55)
    uzak_orman(rnd, 133, ('#4c8a78', '#74b096', '#7f7a66'), ((-88, -38, 11), (-12, 20, 6), (44, 88, 10)), (1.0, 1.7))
    kure('karsi', (0, 136, -1.6), (95, 6, 1.5), malzeme('karsi', '#c9c48c', 0.95, r2='#dfd9a6', aralik=(-1, 1)), seg=80, hal=20)
    # yakın çamlar: yapıların arkasında, aralarında
    Y1, Y2 = cam_kalip('#2f5d4a', '#5c9a77', '#8a5a36', 4), cam_kalip('#3c7358', '#74b089', '#8a5a36', 4)
    for x, y, o, k in ((-69.5, 17, 2.1, Y1), (-62.5, 24, 1.5, Y2), (-46.5, 20, 1.75, Y1), (-15.5, 20, 2.0, Y1), (-11, 25, 1.45, Y2), (14.5, 21, 1.9, Y1), (44.0, 20, 1.8, Y2)):
        kopya(k, x, y, 0, o, rnd.uniform(0, 360))
    TS = malzeme('tas', '#b8b2a6', 0.85, r2='#d9d4c8', aralik=(-0.8, 0.8))
    for i in range(30):                                  # dere ve koy taşları
        t_ = rnd.uniform(-70, 22)
        s_ = rnd.choice((-1, 1))
        b = rnd.uniform(0.7, 1.5)
        tas((-32 + 2.2 * S(t_ * 0.055) + s_ * rnd.uniform(8.6, 10.2), t_, -0.25), (b * 1.2, b, b * 0.7), TS, i)
    for i in range(16):
        t_ = rnd.uniform(-34, 22)
        b = rnd.uniform(0.7, 1.7)
        tas((45.5 + 1.8 * S(t_ * 0.12) + rnd.uniform(-0.8, 1.2), t_, -0.35), (b * 1.2, b, b * 0.7), TS, 60 + i)
    SZ = malzeme('saz', '#6f9455', 0.75, r2='#b3c47a', aralik=(0, 5))
    for i in range(26):                                  # sazlar
        x = rnd.choice((-73, -55, 30, 41, 68, 74)) + rnd.uniform(-3, 3)
        y = 27 + 3.2 * S(x * 0.085 + 0.6) + rnd.uniform(-0.5, 2.5) if x < 46 else rnd.uniform(20, 32)
        boru('saz', [(x, y, -1.3), (x + 0.2, y, 2), (x + rnd.uniform(-1, 1), y, rnd.uniform(3.4, 5.2))], (0.22, 0.17, 0.05), SZ, C.KOK, n=10, seg=8)
        if i % 3 == 0:
            kure('kamis', (x + 0.1, y - 0.2, 4.4), (0.32, 0.32, 0.95), malzeme('kamis', '#8a5a36', 0.8), seg=14, hal=10)
    yerde(rnd, 170, lambda x, y: kara(x, y) < 3.5)
    for x, y, t_ in ((-55, 20, 5), (3, 23, 6), (28, 21, 9), (-22, 21, 4)):
        bas_koy(lambda t_=t_: cali('#5f8f5c', '#a3c07a', t_), x, y, 0, 1.3)
    fon_cek('fon_gol')


def aksam_isigi():
    """Akşamüstü: güneş alçak ve sarı; geri döndüren işlev verir."""
    L = bpy.data.lights['ana']
    eski = tuple(L.color)
    L.color = renk('#ffd49a')[:3]
    geri = isik_ayari(0.95, 0.75, 0.8, 0.92)

    def f():
        L.color = eski
        geri()
    return f


def sis(y, z0, z1, r, guc, alt=-24):
    """sis_perdesi -6'dan başlar; vadi daha derin olduğundan perde aşağıdan kurulur."""
    bas_koy(lambda: SN.sis_perdesi(y, z0 - alt, z1 - alt, r, guc), 0, 0, alt)


def fon_tepe():
    """Çam Tepesi, akşamüstü: solda basamakların yamacı (x 190), üç çam gövdesi (x 390, 480, 570), sağda ağaç evin iri ağacı (x 1410)."""
    geri = aksam_isigi()
    rnd = random.Random(31)
    kara = lambda x, y: 25 + 2.6 * S(x * 0.07) + 1.2 * S(x * 0.19 + 1) - y
    arazi(kara, '#96763f', '#cdae76', dip=6)
    # vadinin öte yanı: katman katman çam sırtı
    for y, r, m1, m2, z in ((190, 40, '#b58f96', '#cfa79c', 2), (150, 34, '#93928f', '#b0a08f', -6), (112, 30, '#6d8a80', '#8fa286', -11)):
        M = malzeme('sirt' + m1, m1, 0.95, r2=m2, aralik=(-6, 14))
        for i in range(6):
            x = -90 + 36 * i + rnd.uniform(-7, 7)
            kure('sirt', (x, y, z), (r * rnd.uniform(0.75, 1.05), 9, rnd.uniform(11, 17)), M, seg=60, hal=36)
    sis(170, -6, 24, '#f8d3b0', 0.45)
    uzak_orman(rnd, 142, ('#6f9a90', '#9bb59b', '#94836f'), ((-88, 88, 34),), (1.0, 1.6), 4)
    sis(130, -14, 18, '#f5cfa6', 0.52)
    uzak_orman(rnd, 104, ('#5f8a7d', '#86a78c', '#8a7a66'), ((-88, 88, 26),), (1.2, 1.9), -3)
    sis(92, -20, 9, '#f0cb9c', 0.50)
    uzak_orman(rnd, 60, ('#3f6f5e', '#6d9877', '#7f6248'), ((-88, -66, 5), (-28, -8, 4), (4, 40, 8), (66, 88, 5)), (1.3, 2.0), -7)
    # basamakların yamacı
    ym = lambda x, y: 18.5 * yumusak(-42, -70, x + 0.8 * S(y * 0.5)) * yumusak(-1.5, 9.5, y + 0.7 * S(x * 0.4)) * (1 + 0.03 * S(x * 0.7)) + 0.10 * yumusak(-1.2, 0.5, y) * yumusak(-42, -46, x)
    v, f, nx, ny = [], [], 120, 80
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = -92 + 51 * i / nx, -3 + 27 * j / ny
            v.append((x, y, ym(x, y) - 0.12))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    nesne('yamac', v, f, malzeme('yamac', '#b08c50', 0.95, r2='#93a052', aralik=(3, 19), gurultu=0.07, gurultu_olcek=0.4), C.KOK)
    YK = cam_kalip('#2f5d4a', '#64966f', '#7f5334', 4)
    for x, y, o in ((-77.5, 17, 1.25), (-71.5, 20, 0.95)):
        kopya(YK, x, y, ym(x, y) - 0.4, o, 40)
    for i, (x, y, b) in enumerate(((-73, 3.5, 1.3), (-62, 2.5, 1.0), (-49, 3.0, 1.1), (-78, 5.5, 1.7))):
        tas((x, y, ym(x, y) + 0.1), (b * 1.25, b, b * 0.8), malzeme('tas', '#b8b2a6', 0.85, r2='#d9d4c8', aralik=(-0.8, 0.8)), 140 + i)
    # kuş evlerinin gövdeleri: karenin üstünden çıkar
    GV = malzeme('camgovde', '#8a5d3c', 0.88, r2='#b4835a', aralik=(0, 34), gurultu=0.10, gurultu_olcek=0.9)
    for x, y, r in ((-41, 6, 2.25), (-32, 9, 2.0), (-23, 5, 2.35)):
        boru('gov', [(x, y, -0.5), (x + 0.2, y, 4), (x - 0.2, y, 22), (x + 0.3, y, 46)], (r * 1.55, r * 1.05, r * 0.95, r * 0.75), GV, C.KOK, n=60, seg=36, kabart=lambda t_, q: 1 + 0.045 * COS(7 * q + 9 * t_) + 0.03 * COS(13 * q - 6 * t_))
        for s in (-1, 1):
            boru('kok', [(x + s * r * 0.8, y - 1.0, 1.2), (x + s * r * 1.7, y - 1.6, 0.3), (x + s * r * 2.5, y - 2.0, -0.3)], (0.85, 0.6, 0.2), GV, C.KOK, n=12, seg=14)
    TAC = [malzeme('ustcam', '#3a6b55', 0.8, r2='#6a9c74', aralik=(-3, 3)), malzeme('ustcam2', '#2f5d4a', 0.8, r2='#5b8e6b', aralik=(-3, 3))]
    for x, y, r in ((-41, 6, 1.0), (-32, 9, 0.92), (-23, 5, 1.05)):      # her gövdenin tepesinde kat kat çam tacı
        for n in range(6):
            q = n / 5
            for m in range(3 if n < 5 else 1):
                yan = (m - 1) * (2.7 - 1.9 * q) * r if n < 5 else 0
                kure('dal', (x + yan + rnd.uniform(-0.4, 0.4), y - 0.8 + (m % 2) * 1.6, 31.5 + 16.5 * q + rnd.uniform(-0.5, 0.5)), ((4.4 - 2.5 * q) * r, 2.6 - 0.9 * q, (1.75 - 0.35 * q) * r), TAC[(n + m) % 2],
                     sekil=lambda a, b, c: (a * (1 + 0.10 * COS(9 * math.atan2(b, a))), b, c if c > 0 else c * 0.45 - 0.10 * abs(S(7 * a))), seg=50, hal=24)
    # ağaç evin ağacı
    G2 = malzeme('irigovde', '#7d5335', 0.88, r2='#ab7a50', aralik=(0, 26), gurultu=0.10, gurultu_olcek=0.7)
    X = 61
    boru('gov', [(X, 6, -0.5), (X + 0.3, 6, 5), (X - 0.4, 6, 15), (X + 0.2, 6, 27), (X, 6, 34)], (6.3, 4.3, 3.8, 3.4, 2.4), G2, C.KOK, n=60, seg=44, kabart=lambda t_, q: 1 + 0.06 * COS(6 * q + 4 * t_) + 0.03 * COS(15 * q - 7 * t_))
    for s, b in ((-1, 1.0), (1, 0.9), (-0.45, 1.15), (0.5, 1.1)):
        boru('kok', [(X + s * 3.6, 3.4, 2.4), (X + s * 6.0, 1.6, 0.8), (X + s * 9.0 * b, 0.4, -0.4)], (1.6, 1.1, 0.3), G2, C.KOK, n=16, seg=16)
    for s in (-1, 1):
        boru('dal', [(X, 6, 16), (X + s * 7, 6, 21), (X + s * 11.5, 6, 27)], (2.2, 1.6, 1.0), G2, C.KOK, n=20, seg=20)
    TC = malzeme('iritac', '#5a8a48', 0.82, r2='#a5bf63', aralik=(18, 42), sss=0.05)
    T = [(X, 8, 34, 7.5), (X - 8, 8, 31, 6.0), (X + 8, 8, 31.5, 6.0), (X - 13, 8, 27.5, 4.6), (X + 13, 8, 28, 4.4), (X - 5, 6, 37.5, 5.4), (X + 6, 6, 37, 5.2), (X - 11, 9, 34, 4.6), (X + 11, 9, 34.5, 4.4), (X, 9, 28, 6.5)]
    kaynastir('tac', T, TC, aralik=0.34, yumusat=4)
    for i in range(46):                                  # taçta açık yaprak öbekleri
        a = rnd.choice(T)
        q, w = rnd.uniform(-1.2, 1.2), rnd.uniform(-0.6, 1.3)
        kure('obek', (a[0] + a[3] * S(q) * COS(w), a[1] - a[3] * COS(q) * COS(w) + 0.3, a[2] + a[3] * S(w)), (1.5, 0.6, 1.0), malzeme('obek' + str(i % 2), ('#7fa656', '#b9cd76')[i % 2], 0.8), seg=20, hal=12)
    Y1 = cam_kalip('#2f5d4a', '#64966f', '#7f5334', 4)
    for x, y, o in ((-13.5, 21, 1.9), (-7, 24, 1.4), (17, 22, 1.8), (43.5, 21, 1.65), (74, 21, 1.3)):
        kopya(Y1, x, y, 0, o, rnd.uniform(0, 360))
    TS = malzeme('tas', '#b8b2a6', 0.85, r2='#d9d4c8', aralik=(-0.8, 0.8))
    for i, (x, y, b) in enumerate(((-15, 15, 2.0), (-12.4, 14, 1.3), (45, 14, 2.2), (47.6, 12, 1.4), (16, 16, 1.6), (-76, -4, 1.8), (76, -3, 1.9))):
        tas((x, y, 0.4), (b * 1.25, b, b * 0.8), TS, 80 + i)
    yerde(rnd, 190, lambda x, y: y > 20 or abs(x + 57) < 14 and y > 0)
    for x, y, t_ in ((-46, 17, 5), (-17, 19, 6), (33, 20, 9), (70, 16, 4), (4, 21, 12)):
        bas_koy(lambda t_=t_: cali('#5f8450', '#b0b76c', t_), x, y, 0, 1.35)
    fon_cek('fon_tepe', 540)
    geri()


isler = [kafe_hayvani(t, d) for t in ('tavsan', 'rakun', 'panda', 'penguen', 'kaplumbaga', 'kedi', 'baykus') for d in ('bekle', 'mutlu')]
isler += [yavru_hayvan(t, d) for t in ('kuzu', 'kopek', 'koala') for d in ('bekle', 'mutlu')]
isler += ziplar() + [(f.__name__, f) for f in (tahta, ip, cit, tabela, kopru_kemer, kopru_tahta, kopru_korkuluk, cadir_ortu, cadir_iskelet, bayrak_direk, direk, sal_kutuk, sal_direk, yelken, basamak, kus_kutu,
                                               oturak, masa_ayak, masa_tabla, fener, ev_basamak, ev_platform, ev_duvar, ev_korkuluk, ev_cati, fon_gol, fon_tepe)]
isler += [cadir_bez(i) for i in range(2)] + [cadir_perde(i) for i in range(2)] + [flama(i) for i in range(3)] + [kus_cati(i) for i in range(2)]
if __name__ == '__main__':
    calistir(isler, dunya=('#eaf0f4', 0.62), gunes=3.1)
