"""Zıp ile Top: Zıpla Topla'nın iki sincabı. Her kare bir pozdur; poz(...) sözlüğünden sincap baştan kurulur.

blender -b --factory-startup --python-exit-code 1 -P karakter.py -- --cikis <klasor> [--kim zip|top] [--kare kosu_3,...] [--kat 3]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *  # noqa: E402,F403

GEN, YUK = 66, 62          # kare (oyun pikseli)
AYAK = (38, 58)            # ayakların karedeki yeri: çarpışma kutusunun alt ortası
BOY = 0.86                 # kafanın tepesi çarpışma kutusuna (36 px) yakın dursun, yalnız kulaklar taşsın
DONUK = -41                # yüz sağa bakar ama kameraya dönük: iki göz de görünür

PALET = {
    'zip': dict(kurk='#ee7a26', kurk2='#f9a24a', koyu='#a8420f', kuyruk='#d95f16', krem='#fff0d2', atki='#16b9b0', atki2='#0c8f8c', ayak='#c9591a', kulak='#ffb59a'),
    'top': dict(kurk='#6f86b8', kurk2='#93a9d6', koyu='#3b4d7c', kuyruk='#566da3', krem='#f2f5ff', atki='#ffc52e', atki2='#e39a10', ayak='#566c9e', kulak='#f5b3c4'),
}


def poz(**k):
    """El/ayak yerleri gövdeye göre (x ileri, z yukarı). l: kameraya yakın taraf (-y), r: uzak taraf."""
    p = dict(kalca=0.0, egil=0.0, ezil=1.0, bas=(0, 0, 0), bas_yer=(0, 0),
             ayak_l=(0.12, 0.0, 0), ayak_r=(-0.12, 0.0, 0), el_l=(0.55, 0.95, 1.25), el_r=(0.72, 0.85, 1.35),
             kuyruk=0.0, kuyruk_yat=0.0, kulak=0.0, atki=0.0, atki_kalk=0.0, goz='acik', agiz='gulus')
    p.update(k)
    return p


def kareler():
    K = {}
    n = 8
    for i in range(n):                                   # durma: nefes, kuyruk salınımı, bir kare göz kırpma
        a = 2 * math.pi * i / n
        K[f'dur_{i}'] = poz(ezil=1 + 0.022 * math.sin(a), bas_yer=(0, 0.05 * math.sin(a - 0.5)), bas=(0, 2.0 * math.sin(a), 0),
                            kuyruk=0.55 * math.sin(a), atki=a, atki_kalk=0.1, kulak=3 * math.sin(a + 0.6),
                            goz='kirp' if i == 5 else 'acik', el_l=(0.55, 0.95, 1.25 + 0.04 * math.sin(a)), el_r=(0.72, 0.85, 1.35 + 0.04 * math.sin(a)))
    for i in range(n):                                   # koşu: adım döngüsü (temas 0 ve 4)
        a = 2 * math.pi * i / n
        def ayak(f):
            x = 0.95 * math.cos(f)
            z = 0.72 * max(0.0, -math.sin(f)) ** 0.8 if math.sin(f) < 0 else 0.0
            egim = 26 * math.cos(f) if z == 0 else -48 * max(0, -math.sin(f)) + 8 * math.cos(f)
            return (x, z, egim)
        sek = 0.20 * abs(math.sin(a + 0.35))
        K[f'kosu_{i}'] = poz(kalca=sek, egil=13, ezil=1.03 - 0.07 * abs(math.cos(a + 0.35)) ** 2, bas=(0, -7 + 3 * math.cos(2 * a), 0),
                             ayak_l=ayak(a), ayak_r=ayak(a + math.pi),
                             el_l=(0.30 - 0.95 * math.cos(a), 1.05, 1.42 + 0.32 * abs(math.cos(a))), el_r=(0.40 + 0.90 * math.cos(a), 0.95, 1.42 + 0.32 * abs(math.cos(a))),
                             kuyruk=0.55 * math.sin(2 * a - 1.2), kuyruk_yat=0.55, kulak=-22 + 5 * math.sin(2 * a - 1), atki=a * 1.0, atki_kalk=1.0,
                             agiz='acik' if i % 8 in (2, 3, 4, 5) else 'gulus')
    K['yukari'] = poz(kalca=0.35, egil=6, ezil=1.12, bas=(0, 10, 0), ayak_l=(-0.35, 0.05, -52), ayak_r=(0.35, 0.55, -18), el_l=(-0.55, 1.45, 1.75), el_r=(1.15, 1.25, 2.75),
                      kuyruk=-0.7, kuyruk_yat=0.1, kulak=-26, atki=0.5, atki_kalk=-0.7, agiz='acik')
    K['tepe'] = poz(kalca=0.35, egil=2, ezil=1.0, bas=(0, 2, 0), ayak_l=(0.30, 0.50, 6), ayak_r=(-0.35, 0.62, -20), el_l=(-0.10, 1.65, 2.15), el_r=(1.05, 1.45, 2.35),
                    kuyruk=0.2, kuyruk_yat=0.35, kulak=2, atki=2.2, atki_kalk=0.8, agiz='acik')
    K['asagi'] = poz(kalca=0.30, egil=-4, ezil=1.05, bas=(0, -10, 0), ayak_l=(0.55, 0.28, 20), ayak_r=(-0.05, 0.10, 12), el_l=(-0.45, 1.60, 2.75), el_r=(0.85, 1.55, 2.95),
                     kuyruk=1.0, kuyruk_yat=-0.35, kulak=30, atki=3.4, atki_kalk=2.0, agiz='acik')
    for i in range(6):                                   # sevinç: çömel, zıpla, kollar havada
        a = 2 * math.pi * i / 6
        h = max(0.0, math.sin(a))
        K[f'sevinc_{i}'] = poz(kalca=0.55 * h - 0.10 * (h == 0), ezil=1.0 + 0.10 * math.sin(a), bas=(6 * math.sin(a), 6 * h, 0),
                               ayak_l=(0.25, 0.42 * h, -14 * h), ayak_r=(-0.25, 0.42 * h, -14 * h), el_l=(-0.30, 1.45, 2.05 + 0.80 * h), el_r=(0.85, 1.40, 2.10 + 0.85 * h),
                               kuyruk=0.8 * math.sin(a + 1), kulak=-14 * math.sin(a), atki=a, atki_kalk=0.4 + 0.8 * h, goz='mutlu', agiz='acik')
    K['uzgun'] = poz(ezil=0.93, egil=6, bas=(0, -13, 0), kulak=44, kuyruk=-0.5, kuyruk_yat=0.9, el_l=(0.42, 0.90, 0.95), el_r=(0.62, 0.80, 1.0), goz='kirp', agiz='uzgun')
    return K


def sincap(kim, p):
    r = PALET[kim]
    ek = '_' + kim
    KURK = malzeme('kurk' + ek, r['kurk'], 0.62, sss=0.12, r2=r['kurk2'], aralik=(-1.2, 1.3))
    ALT = malzeme('alt' + ek, r['kurk'], 0.62, sss=0.12)
    KOYU = malzeme('koyu' + ek, r['koyu'], 0.6)
    KREM = malzeme('krem' + ek, r['krem'], 0.62, sss=0.12)
    KUYRUK = malzeme('kuyruk' + ek, r['kuyruk'], 0.66, sss=0.1, r2=r['krem'], nitelik='t', aralik=(0.72, 0.93))
    ATKI = malzeme('atki' + ek, r['atki'], 0.7)
    ATKI2 = malzeme('atki2' + ek, r['atki2'], 0.7)
    AYAK = malzeme('ayak' + ek, r['ayak'], 0.6)
    KULAK = malzeme('kulakic' + ek, r['kulak'], 0.6, sss=0.2)
    GOZ = malzeme('goz', '#2a1712', 0.12, kaplama=0.8)
    BEYAZ = malzeme('beyaz', '#ffffff', 0.3, isima=0.55)
    BURUN = malzeme('burun', '#5b2a1e', 0.22, kaplama=0.6)
    AGIZ = malzeme('agiz', '#8d2f2b', 0.5)
    DIL = malzeme('dil', '#ff8f8f', 0.45)
    YANAK = malzeme('yanak' + ek, '#ff9c7d' if kim == 'zip' else '#f4a3bd', 0.6, sss=0.2)

    kok = bos('kok', rot=(0, 0, DONUK))
    kok.scale = (BOY,) * 3
    gov = bos('govde', kok, (0, 0, p['kalca']), (0, p['egil'], 0))
    ez = p['ezil']
    yay = 1 / math.sqrt(ez)
    gov.scale = (yay, yay, ez)

    # gövde: armut
    armut = lambda x, y, z: (x * (1 - 0.16 * z), y * (1 - 0.16 * z), z)
    kure('gövde', (0, 0, 1.36), (0.98, 0.90, 1.10), KURK, gov, sekil=armut, seg=96, hal=64)
    kure('karin', (0.235, 0, 1.27), (0.84, 0.70, 0.90), KREM, gov, sekil=armut, seg=96, hal=64)

    # kuyruk: kocaman S; ucu krem
    s, y_ = p['kuyruk'], p['kuyruk_yat']
    KN = [(-0.55, 0, 0.85), (-1.45, 0, 0.78), (-2.20, 0, 1.55 - 0.25 * y_), (-2.25 - 0.45 * y_ + 0.10 * s, 0, 2.70 - 0.55 * y_),
          (-1.95 - 0.95 * y_ + 0.26 * s, 0, 3.65 - 0.85 * y_), (-2.25 - 1.10 * y_ + 0.46 * s, 0, 4.35 - 0.95 * y_ + 0.05 * s), (-2.90 - 0.80 * y_ + 0.55 * s, 0, 4.25 - 1.0 * y_ + 0.20 * s)]
    boru('kuyruk', KN, (0.28, 0.58, 0.88, 1.02, 0.94, 0.66, 0.14), KUYRUK, gov, n=72, seg=40, yassi=0.86)

    # ayaklar + bacaklar (yere göre; gövdeyle eğilmez)
    for yan, ad, y in ((p['ayak_l'], 'l', -0.46), (p['ayak_r'], 'r', 0.46)):
        ax, az, egim = yan
        e = math.radians(egim)
        kal = Vector((-0.02 + 0.6 * math.sin(math.radians(p['egil'])), y * 0.92, 0.95 + p['kalca']))
        bilek = Vector((ax - 0.10, y, 0.34 + az))
        diz = (kal + bilek) / 2 + Vector((0.30, y * 0.12, 0.05))
        boru('bacak_' + ad, [kal, diz, bilek], (0.44, 0.37, 0.27), ALT, kok, n=14, seg=24)
        kure('ayak_' + ad, (ax + 0.14 * math.cos(e), y, 0.25 + az + 0.14 * math.sin(e)), (0.56, 0.33, 0.25), AYAK, kok, rot=(0, -egim, 0),
             sekil=lambda x, yy, z: (x, yy * (1 + 0.18 * x), z * (1 + 0.12 * x)))

    # kollar
    for yan, ad, y in ((p['el_l'], 'l', -1), (p['el_r'], 'r', 1)):
        el = Vector((yan[0], yan[1] * y, yan[2]))
        omuz = Vector((0.05, 0.70 * y, 1.92))
        dirsek = (omuz + el) / 2 + Vector((-0.14, 0.14 * y, -0.12))
        boru('kol_' + ad, [omuz, dirsek, el], (0.29, 0.26, 0.22), KURK, gov, n=14, seg=16)
        kure('el_' + ad, el, (0.29, 0.26, 0.29), KREM if kim == 'top' else KURK, gov)

    # baş
    bas = bos('bas', gov, (0.10 + p['bas_yer'][0], 0, 2.15 + p['bas_yer'][1]), (p['bas'][0], -p['bas'][1], p['bas'][2]))
    yanakli = lambda x, y, z: (x, y * (1 + 0.10 * max(0, -z)), z)
    kure('kafa', (0.05, 0, 1.02), (1.30, 1.30, 1.14), KURK, bas, sekil=yanakli, seg=96, hal=64)
    for y in (-1, 1):
        kure('yanakkrem', (0.86, 0.36 * y, 0.70), (0.52, 0.52, 0.44), KREM, bas, seg=72, hal=48)
        kure('allik', (0.90, 0.88 * y, 0.74), (0.20, 0.16, 0.13), YANAK, bas, rot=(0, 0, 40 * y))
    kure('burun', (1.40, 0, 0.93), (0.15, 0.20, 0.14), BURUN, bas)

    # ağız
    if p['agiz'] == 'acik':
        kure('agizic', (1.20, 0, 0.50), (0.20, 0.26, 0.22), AGIZ, bas, rot=(0, 18, 0))
        kure('dil', (1.27, 0, 0.40), (0.15, 0.18, 0.09), DIL, bas, rot=(0, 18, 0))
        kure('dis', (1.35, 0, 0.62), (0.06, 0.13, 0.10), BEYAZ, bas)
    elif p['agiz'] == 'uzgun':
        for y in (-1, 1):
            boru('buruk', [(1.375, 0, 0.64), (1.35, 0.12 * y, 0.615), (1.28, 0.25 * y, 0.53)], (0.040, 0.040, 0.030), BURUN, bas, n=10, seg=8)
    else:
        for y in (-1, 1):
            boru('gulus', [(1.365, 0, 0.73), (1.345, 0.13 * y, 0.655), (1.27, 0.30 * y, 0.70)], (0.035, 0.040, 0.030), BURUN, bas, n=10, seg=8)
        kure('dis', (1.335, 0, 0.625), (0.05, 0.10, 0.09), BEYAZ, bas)

    # gözler (kafa elipsoidinin yüzeyine oturur)
    def yuzey(y, z, dis=0.0):
        zz = z - 1.02
        return 0.05 + (1.30 + dis) * math.sqrt(max(0.0, 1 - (y / 1.30) ** 2 - (zz / 1.14) ** 2))
    for y in (-1, 1):
        if p['goz'] == 'acik':
            kure('goz', (yuzey(0.53 * y, 1.17) - 0.05, 0.53 * y, 1.17), (0.17, 0.25, 0.36), GOZ, bas, rot=(0, -6, 26 * y))
            kure('parlak', (yuzey(0.53 * y - 0.05, 1.32, 0.075), 0.53 * y - 0.05, 1.32), (0.06, 0.10, 0.115), BEYAZ, bas, rot=(0, -8, 26 * y))
            kure('parlak2', (yuzey(0.53 * y + 0.08, 1.02, 0.10), 0.53 * y + 0.08, 1.02), (0.03, 0.05, 0.05), BEYAZ, bas)
        else:
            yon = 1 if p['goz'] == 'mutlu' else -0.5
            N = []
            for k in range(7):
                u = k / 3 - 1
                yy, zz = 0.53 * y + 0.25 * u, 1.12 + 0.20 * yon * (1 - u * u)
                N.append((yuzey(yy, zz, 0.02), yy, zz))
            boru('gozyay', N, (0.05, 0.065, 0.07, 0.075, 0.07, 0.065, 0.05), GOZ, bas, n=20, seg=12)

    # kulaklar: sivri, uçları koyu püsküllü
    for y in (-1, 1):
        k = bos('kulak', bas, (-0.12, 0.66 * y, 1.90), (-14 * y, -8 + p['kulak'], 0))
        siv = lambda x, yy, z: (x * (1 - 0.42 * z), yy * (1 - 0.42 * z), z)
        kure('kulakdis', (0, 0, 0.30), (0.26, 0.40, 0.62), KURK, k, sekil=siv)
        kure('kulakic', (0.14, 0, 0.26), (0.17, 0.26, 0.44), KULAK, k, sekil=siv)
        boru('puskul', [(0, 0, 0.72), (-0.03, 0.02 * y, 1.02), (-0.14, 0.05 * y, 1.32)], (0.17, 0.13, 0.02), KOYU, k, n=12, seg=12)
    # perçem
    for dx, dz, b in ((0.0, 0.0, 1.0), (0.22, -0.06, 0.8), (-0.2, -0.02, 0.75)):
        boru('percem', [(0.25 + dx, 0, 2.02 + dz), (0.38 + dx, -0.02, 2.02 + dz + 0.28 * b), (0.68 + dx, -0.03, 2.02 + dz + 0.34 * b)], (0.17 * b, 0.13 * b, 0.02), KURK, bas, n=12, seg=12)

    # atkı: halka + arkada dalgalanan uç
    h = [(math.cos(2 * math.pi * i / 24) * 0.80 + 0.06, math.sin(2 * math.pi * i / 24) * 0.80, 2.20 + 0.07 * math.cos(2 * math.pi * i / 24)) for i in range(25)]
    boru('atki', h, [0.25] * 25, ATKI, gov, n=60, seg=16)
    f, kalk = p['atki'], p['atki_kalk']
    for j, (dz, uz, m) in enumerate(((0.0, 1.0, ATKI), (-0.22, 0.78, ATKI2))):
        N = [(-0.35, -0.80, 2.18 + dz * 0.4)]
        for i in range(1, 5):
            u = i / 4 * uz
            N.append((-0.35 - (0.55 + 1.0 * min(1, abs(kalk))) * u * 1.15, -0.98 - 0.16 * u + 0.10 * math.sin(f + i * 1.4 + j),
                      2.18 + dz + (0.62 * kalk - 0.95) * u + 0.15 * u * math.sin(f * 1.0 + i * 1.5 + j * 0.8)))
        boru('atkiuc', N, (0.20, 0.23, 0.26, 0.28, 0.24), m, gov, n=30, seg=16, yassi=0.32)
    kure('dugum', (-0.28, -0.82, 2.18), (0.25, 0.20, 0.25), ATKI2, gov)
    return kok


def main():
    cikis = arguman('cikis')
    kim = arguman('kim', 'zip,top').split(',')
    sec = arguman('kare')
    kat = float(arguman('kat', KAT))
    os.makedirs(cikis, exist_ok=True)
    temizle()
    sahne(ornek=int(arguman('ornek', 48)))
    # karenin (AYAK) noktası dünyanın sıfırına denk gelsin
    kamera(GEN, YUK, (GEN / 2 - AYAK[0]) / BIRIM, (AYAK[1] - YUK / 2) / BIRIM, kat)
    K = kareler()
    for k in kim:
        for ad, p in K.items():
            if sec and ad not in sec.split(','):
                continue
            kok = sincap(k, p)
            bpy.context.view_layer.update()
            cek(os.path.join(cikis, f'{k}_{ad}.png'))
            if arguman('kaydet') and ad == 'dur_0' and k == 'zip':
                bpy.ops.wm.save_as_mainfile(filepath=arguman('kaydet'), copy=True)
            sil(kok)
    print('TAMAM', len(K))


if __name__ == '__main__':
    main()
