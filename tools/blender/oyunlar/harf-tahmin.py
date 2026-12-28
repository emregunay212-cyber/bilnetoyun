"""Harf Tahmin (Işıklı Tabela): ampuller, tabela, tente, vitrin, merdiven, tabelacı Zıp ve Top (bkz. arac.py).
Gece kasabası, ampul dizisi, taş döşeme, yedek ampul, el ve dükkân ürünleri kitaplıktan hazır alınır (paket/harf-tahmin.json).
Yanık ve sönük ampulün çerçevesi birebir aynı yerdedir: oyun yanığı sönüğün üstüne saydamlıkla açar."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F401,F403
from arac import C, K  # noqa: E402

S = math.sin

KAFE = odunc('matematik-kafe')

PIRINC = lambda: malzeme('pirinc', '#d99a3a', 0.32, metal=0.55, kaplama=0.5, r2='#ffd98a', aralik=(-3.4, 3.4))
MOR = lambda: malzeme('mor', '#3b2a63', 0.55, kaplama=0.3)
MORK = lambda: malzeme('mork', '#241840', 0.7)
KREM = lambda: malzeme('krem', '#fff3d6', 0.6)
TAHTA = lambda: malzeme('tahta', '#a8683a', 0.7, r2='#c98a52', aralik=(-6, 6), gurultu=0.08, gurultu_olcek=0.8)
TAHTAK = lambda: malzeme('tahtak', '#7a4726', 0.75)


# ---------------------------------------------------------------- ampuller (64 x 64; dayanak orta)
def cevre_noktasi(unlu, r):
    if unlu is None:                                   # türü bilinmeyen ampul: ne yuvarlak ne köşeli
        return yuvarlak(-r * 0.96, r * 0.96, -r * 0.96, r * 0.96, r * 0.58, n=14)
    if unlu:
        return [(r * math.cos(2 * math.pi * i / 72), r * math.sin(2 * math.pi * i / 72)) for i in range(72)]
    return yuvarlak(-r * 0.94, r * 0.94, -r * 0.94, r * 0.94, r * 0.34, n=10)


def ampul(unlu, yanik):
    def f():
        levha('yuva', cevre_noktasi(unlu, 3.05), 0.9, PIRINC() if unlu is not None else malzeme('gumus', '#a9b4d0', 0.35, metal=0.4, kaplama=0.5), pah=0.35)
        levha('ic', cevre_noktasi(unlu, 2.62), 0.9, MORK(), y=-0.12, pah=0.10)
        if yanik:
            cam = malzeme('camy', '#ff9d1e', 0.30, kaplama=0.7, r2='#ffd766', aralik=(-2.8, 1.6), isima=0.42)
        else:
            cam = malzeme('cams', '#6a5a9c', 0.22, kaplama=0.9, r2='#8d7cc4', aralik=(-2.6, 2.4))
        # cam: ünlüde küre kapağı, ünsüzde yastık (yüzü düze yakın: harf üstünde okunur)
        us = {True: 2.0, False: 5.0, None: 3.0}[unlu]

        def bicim(x, y, z):
            n = (abs(x) ** us + abs(z) ** us) ** (1 / us)
            m = math.hypot(x, z)
            k = m / n if n > 1e-6 else 1.0
            return (x * k, y, z * k)
        kure('cam', (0, -0.45, 0), (2.42, 1.0, 2.42), cam, C.KOK, sekil=bicim, seg=72, hal=48)
        kure('parlak', (-0.95, -1.40, 1.35), (0.52, 0.10, 0.26), malzeme('parlak', '#ffffff', 0.2, isima=0.55 if yanik else 0.15), C.KOK, rot=(0, -32, 0))
        cekim(f"ampul_{ {True: 'u', False: 'k', None: 'b'}[unlu]}{int(yanik)}", 64, 64, 32, 32, 5, 0)
    return f


# ---------------------------------------------------------------- tabela levhası: dokuz dilim esner (köşe 40)
def tabela():
    levha('sirt', yuvarlak(-15.6, 15.6, -7.6, 7.6, 3.0), 1.2, PIRINC(), pah=0.45)
    levha('cer', yuvarlak(-14.9, 14.9, -6.9, 6.9, 2.5), 1.2, malzeme('kiraz', '#c4543f', 0.45, kaplama=0.4), y=-0.35, pah=0.25)
    levha('yuz', yuvarlak(-14.0, 14.0, -6.0, 6.0, 1.9), 1.2, MOR(), y=-0.55, pah=0.18)
    for x in (-1, 1):
        for z in (-1, 1):
            kure('civi', (x * 13.3, -1.15, z * 5.3), (0.34, 0.2, 0.34), PIRINC(), C.KOK, seg=20, hal=12)
    cekim('levha', 320, 160, 160, 80, 3, 0)


def kutu_():
    """Yedek ampul sandığı: tahta kasa, ön yüzü koyu (ampulleri oyun dizer). Dokuz dilim (köşe 24)."""
    levha('dis', yuvarlak(-9.6, 9.6, -4.6, 4.6, 1.1), 1.4, TAHTA(), pah=0.3)
    levha('ic', yuvarlak(-8.5, 8.5, -3.5, 3.5, 0.7), 1.4, malzeme('icm', '#4a2a17', 0.85), y=-0.18, pah=0.10)
    for x in (-1, 1):
        for z in (-1, 1):
            kure('civi', (x * 8.95, -0.95, z * 3.95), (0.24, 0.16, 0.24), PIRINC(), C.KOK, seg=16, hal=10)
    cekim('kasa', 200, 100, 100, 50, 3, 0)


# ---------------------------------------------------------------- dükkân cephesi
def tugla():
    """Dikişsiz sıva + tuğla (240 x 160): üstüne tabela gelir, o yüzden sakin."""
    T, H, rnd = 24.0, 16.0, random.Random(4)
    kutu('derz', (0, 1.0, 0), (T + 30, 1.0, H + 30), malzeme('derz', '#ffffff', 0.95), pah=0.02)
    for k in range(-2, 7):
        for i in range(-2, 6):
            x, z = -T / 2 + (i + (0.5 if k % 2 else 0)) * 6.0, -H / 2 + (k + 0.5) * 4.0
            t = random.Random((i % 4) * 7 + (k % 4) * 31).random()
            kutu('tug', (x, 0.45, z), (5.62, 0.7, 3.62), malzeme('tug%d' % int(t * 3), ('#e9e2f4', '#f4eefb', '#dfd6ee')[int(t * 3)], 0.85), pah=0.28, parca=3)
    geri = isik_ayari(0.62, 0.55, 0.3, 0.6)
    cekim('tugla', 240, 160, 120, 80, 1.6, 0)
    geri()


def tente(ad, r1, r2):
    """Çizgili güneşlik; 112 px'te bir yinelenir (iki dilim renkli, iki dilim krem)."""
    def f():
        w, n = 2.8, 12
        for i in range(-2, n + 2):
            v, yuz, m, q = [], [], 30, 18
            x0 = -11.2 * 1.5 + i * w
            for a in range(q + 1):
                u = a / q
                dip = -7.4 - 1.3 * math.sqrt(max(0.0, 1 - (2 * u - 1) ** 2)) ** 0.9
                for b in range(m + 1):
                    t = b / m
                    if t < 0.55:
                        s = t / 0.55
                        y, z = 1.6 - 4.2 * s, -0.3 - 5.0 * s ** 1.25
                    else:
                        s = (t - 0.55) / 0.45
                        y, z = -2.6 - 0.2 * S(s * math.pi / 2), -5.3 + (dip + 5.3) * s
                    v.append((x0 + w * u, y - 0.26 * S(math.pi * u), z))
            for a in range(q):
                for b in range(m):
                    k = a * (m + 1) + b
                    yuz.append((k, k + 1, k + m + 2, k + m + 1))
            o = nesne('dilim', v, yuz, malzeme('td_' + ad, r1, 0.7, r2=r2, aralik=(-8, 0)) if i % 2 else KREM(), C.KOK)
            s = o.modifiers.new('k', 'SOLIDIFY')
            s.thickness, s.offset = 0.24, 0
        boru('kiris', [(-26, 1.2, -0.35), (0, 1.2, -0.35), (26, 1.2, -0.35)], [0.42] * 3, PIRINC(), C.KOK, n=30, seg=16)
        cekim(ad, 112, 92, 56, 2, 3, 6)
    return f


def vitrin():
    """Işıklı geniş cam: içi sıcak, rafı boş (ürünü oyun koyar). 280 x 130, dayanak alt orta."""
    levha('cer', yuvarlak(-14, 14, 0, 13, 0.9), 1.6, TAHTA(), pah=0.3)
    levha('cam', yuvarlak(-12.9, 12.9, 1.5, 11.9, 0.5), 1.6, malzeme('isikli', '#ffd98c', 0.6, r2='#e88a2e', aralik=(2, 12), isima=0.40), y=-0.12, pah=0.06)
    kutu('raf', (0, -1.2, 1.4), (25.6, 1.4, 0.7), TAHTAK(), pah=0.15)
    for x in (-4.3, 4.3):
        kutu('kayit', (x, -0.95, 6.7), (0.42, 0.35, 10.6), TAHTA(), pah=0.1)
    kutu('esik', (0, -0.6, 0.2), (29, 1.8, 0.9), TAHTAK(), pah=0.25)
    cekim('vitrin', 300, 140, 150, 136, 2.6, 0)


def merdiven():
    """Tabelacı merdiveni: iki ayak, altı basamak. Dayanak alt orta."""
    for s in (-1, 1):
        boru('ayak', [(s * 3.0, 0.4, 0), (s * 2.6, 0.2, 7), (s * 2.2, 0, 14.6)], [0.42, 0.40, 0.38], TAHTA(), C.KOK, n=24, seg=14)
        kure('uc', (s * 3.0, 0.4, 0.15), (0.6, 0.6, 0.35), MORK(), C.KOK, seg=20, hal=12)
    for k in range(6):
        z = 1.9 + k * 2.3
        g = 2.95 - 0.8 * z / 14.6
        boru('bas', [(-g, 0.1, z), (0, 0.1, z), (g, 0.1, z)], [0.32] * 3, malzeme('bas', '#dba268', 0.7), C.KOK, n=8, seg=14)
    cekim('merdiven', 84, 156, 42, 151, 3, 4)


def klaket():
    """Sinemanın ürünü: film klaketi."""
    e = bos('k', C.KOK, (0, 0, 0), (0, -6, 0))
    levha('tahta', yuvarlak(-4.4, 4.4, 0.2, 6.0, 0.6), 0.9, malzeme('klk', '#3a4668', 0.6), e, pah=0.18)
    for z in (1.7, 3.1, 4.5):
        kutu('cizgi', (0, -0.52, z), (7.4, 0.06, 0.16), KREM(), e, pah=0.02)
    kol = bos('kol', e, (-4.2, 0, 6.2), (0, -17, 0))
    for i in range(6):
        levha('dl', [(0.1 + i * 1.44, 0), (1.54 + i * 1.44, 0), (1.94 + i * 1.44, 1.5), (0.5 + i * 1.44, 1.5)], 0.9, KREM() if i % 2 else malzeme('klk2', '#e9775f', 0.6), kol, pah=0.05)
    kure('mil', (-3.9, -0.6, 6.3), (0.42, 0.25, 0.42), PIRINC(), e, seg=20, hal=12)
    cekim('v_sinema', 104, 116, 50, 109, 2.5, 8)


def dukkan(yanik):
    """Lobideki küçük dükkân (150 x 138): camı boş, ürünü oyun koyar."""
    def f():
        r = ('#cbb6ee', '#e9ddff') if yanik else ('#6f61a0', '#8a7bbd')
        levha('duvar', yuvarlak(-6.9, 6.9, 0, 12.6, 1.2), 2.4, malzeme('dv', r[0], 0.8, r2=r[1], aralik=(0, 12)), pah=0.4)
        levha('cer', yuvarlak(-5.7, 5.7, 0.9, 7.6, 0.6), 2.4, TAHTA(), y=-0.25, pah=0.2)
        ic = malzeme('dcy', '#ffd98c', 0.6, r2='#ee9434', aralik=(1, 8), isima=0.45) if yanik else malzeme('dcs', '#2f2450', 0.5, r2='#43356f', aralik=(1, 7), kaplama=0.6)
        levha('cam', yuvarlak(-5.0, 5.0, 1.6, 7.0, 0.4), 2.4, ic, y=-0.36, pah=0.05)
        w = 13.6 / 6
        for i in range(6):
            x = -6.8 + (i + 0.5) * w
            m = KREM() if i % 2 else malzeme('dt', '#e9775f', 0.7)
            kutu('td', (x, -2.0, 8.6), (w, 2.2, 1.5), m, pah=0.12, rot=(24, 0, 0))
            kure('tu', (x, -3.0, 7.75), (w / 2, 0.22, 0.75), m, C.KOK, seg=24, hal=14)
        levha('tab', yuvarlak(-4.7, 4.7, 10.0, 12.0, 0.7), 1.0, MOR(), y=-1.0, pah=0.15)
        for i in range(5):
            kure('amp', (-3.4 + i * 1.7, -1.7, 11.0), 0.52, malzeme('ay', '#ffb938', 0.3, isima=0.6) if yanik else malzeme('as', '#8d7cc4', 0.3, kaplama=0.7), C.KOK, seg=24, hal=16)
        kutu('esik', (0, -0.6, 0.1), (14.6, 3.2, 0.7), TAHTAK(), pah=0.2)
        cekim('dukkan_yanik' if yanik else 'dukkan_sonuk', 152, 142, 76, 134, 2.6, 6)
    return f


# ---------------------------------------------------------------- tabelacılar
POZ = {
    'dur': dict(el_l=(0.55, 0.95, 1.25), el_r=(0.72, 0.85, 1.35)),
    'uzan': dict(ezil=1.04, egil=3, bas=(0, 12, 0), kulak=-8, kuyruk=0.3, el_l=(0.55, 1.0, 1.35), el_r=(1.15, 1.15, 2.95), agiz='acik'),
    'sevinc': None,
    'pit': dict(ezil=0.96, egil=-3, bas=(9, -2, 0), kulak=20, kuyruk=-0.3, el_l=(0.55, 1.05, 1.75), el_r=(0.75, 1.0, 1.8), agiz='uzgun'),
    'dusun': dict(egil=2, bas=(-8, 6, 0), kulak=6, kuyruk=0.4, el_l=(0.50, 0.95, 1.20), el_r=(0.98, 0.38, 1.95)),
}


def tabelaci(kim, ad):
    def f():
        KAFE.TEAL = (lambda: malzeme('on_zip', '#e9775f', 0.7)) if kim == 'zip' else (lambda: malzeme('on_top', '#4f9fd6', 0.7))
        KAFE.TEAL2, KAFE.BEYAZ = KAFE.TEAL, (lambda: malzeme('on_kenar', '#ffd35a', 0.6))
        p = K.kareler()['sevinc_1'] if ad == 'sevinc' else K.poz(**POZ[ad])
        kok = sincap(kim, p, -52)
        par = {o.name.split('.')[0]: o for o in kok.children_recursive}
        KAFE.onluk(par['govde'])
        if ad in ('uzan', 'dur'):                      # elinde yedek ampul
            x, y, z = p['el_r']
            e = bos('amp', par['govde'], (x + 0.12, -y + 0.1 if ad == 'dur' else y + 0.12, z + 0.16))
            kure('cam', (0, 0, 0.62), (0.46, 0.46, 0.52), malzeme('ecam', '#ffd35a', 0.3, kaplama=0.6, isima=0.5), e, seg=30, hal=20)
            boru('duy', [(0, 0, 0.22), (0, 0, 0.02), (0, 0, -0.14)], (0.24, 0.24, 0.16), malzeme('eduy', '#b9c4cf', 0.35, metal=0.4), e, n=10, seg=18)
        cekim(f'{kim}_{ad}', 56, 64, 28, 59, 6, 8)
    return f


isler = [(f"ampul_{'u' if u else 'k'}{y}", ampul(u, y)) for u in (True, False) for y in (0, 1)] + [('ampul_b0', ampul(None, 0))]
isler += [('levha', tabela), ('kasa', kutu_), ('tugla', tugla), ('tente1', tente('tente1', '#d85f4a', '#f08a72')), ('tente2', tente('tente2', '#4fae92', '#8fd8bd'))]
isler += [('vitrin', vitrin), ('merdiven', merdiven), ('v_sinema', klaket), ('dukkan_sonuk', dukkan(False)), ('dukkan_yanik', dukkan(True))]
isler += [(f'{k}_{p}', tabelaci(k, p)) for k in ('zip', 'top') for p in POZ]

if __name__ == '__main__':
    calistir(isler)
