# -*- coding: utf-8 -*-
"""Yiyecekler."""
from kalem import *
from cizim_01 import GOZ

V, KV, KA, KK, Y, KR, P, W, SB = (R[k] for k in ('yesil', 'koyuyesil', 'kahve', 'koyukahve', 'sari', 'kirmizi', 'pembe', 'beyaz', 'sicakbeyaz'))


def bogurtlen():
    r = Resim('bogurtlen', 'Böğürtlen dalı', 'yiyecek')
    r.boya(yol([(4, 5), (12, 4.6), (20, 6), (28, 4)], 1.6), KA, g=0, i=0)
    r.boya(yol([(11, 5), (10, 10)], 1.2), KV, g=0, i=0); r.boya(yol([(21, 6), (22, 12)], 1.2), KV, g=0, i=0)
    r.boya(egri((12, 6), (14, 2.6), (20, 2), (24.6, 4), (21, 7.6), (16, 8.4)), V, g=1.3)
    r.nk(V['G'], (14, 6), (15, 5), (16, 5), (17, 5), (18, 5), (19, 4), (20, 4))

    def meyve(x, y, sat, q):
        for j, n in enumerate(sat):
            for i in range(n):
                a, b = round(x + (i - (n - 1) / 2) * 4 - 1.5), y + j * 3
                r.boya(kutu(a, b, a + 3, b + 3), q, g=0, i=0)
        for j, n in enumerate(sat):
            for i in range(n):
                a, b = round(x + (i - (n - 1) / 2) * 4 - 1.5), y + j * 3
                r.yama(a, b, ['IPB', 'PBG', 'BGG'], q)
    B = dict(K='#24123f', G='#4a2a80', B='#6a41ad', I='#8b62d0', P='#d9c6ff')
    meyve(10, 12, (3, 4, 3, 4, 3, 2), B)
    meyve(23, 13, (2, 3, 2, 3, 2), dict(K='#5c1030', G='#a82350', B='#d43a62', I='#ee6a84', P='#ffc4cf'))
    for x, y, g in ((10, 11, 3), (23, 12, 2)):
        r.yama(x - 4, y - 2, ['..KKKK..', '.KIVVGK.', 'KVKVGKGK', '.K.KK.K.'], dict(V, V=V['B']))
    return r


def cilek():
    r = Resim('cilek', 'Çilek', 'yiyecek')
    s = egri((16, 8), (22, 6.4), (27.6, 9), (28.4, 14.4), (24.6, 22), (19.4, 28), (16, 29.4), (12.6, 28), (7.4, 22), (3.6, 14.4), (4.4, 9), (10, 6.4))
    r.boya(s, KR, g=2.4, i=1.4)
    for x, y in ((8, 13), (13, 15), (18, 14), (23, 13), (10, 19), (15, 20), (20, 19), (13, 24), (18, 24), (25, 17)):
        r.nk(Y['I'], (x, y)); r.nk('#a3142f', (x, y + 1)) if y < 24 else r.nk('#a3142f', (x, y + 1))
    r.nk(KR['P'], (7, 9), (8, 9), (6, 10), (6, 11))
    r.boya(yol([(16, 6), (17.4, 2.8)], 2), V, g=0, i=0)
    y = egri((16, 4.6), (20, 4), (26, 6), (22.6, 8), (21.6, 11.4), (18.4, 9.6), (16, 13), (13.6, 9.6), (10.4, 11.4), (9.4, 8), (6, 6), (12, 4))
    r.boya(y, V, g=1.2, i=1)
    return r


def karpuz():
    r = Resim('karpuz', 'Karpuz dilimi', 'yiyecek')
    s = oval(16, 8.6, 14, 17) & kutu(0, 8, 32, 32)
    s = s | kutu(2, 7.4, 30, 9)
    r.boya(s, V, g=0, i=0)
    m = r.son
    r.ic(oval(16, 8, 14, 17), KV['B'], ust=m)
    for i, x in enumerate(range(3, 30, 5)):
        r.ic(yol([(x, 14), ((x - 16) * .8 + 16, 27)], 1.6), V['I'], ust=m)
    r.ic(oval(16, 7.6, 12.6, 15), '#e9f7c4', ust=m)
    r.ic(oval(16, 7.4, 11.6, 13.6), KR['B'], ust=m)
    r.ic(oval(16, 7.4, 11.6, 13.6) - oval(15.2, 6.2, 11.6, 13.6), KR['G'], ust=m)
    r.ic(kutu(4, 7, 28, 9), KR['I'], ust=(oval(16, 7.4, 11.6, 13.6).px() & m))
    for x, y in ((8, 11), (13, 12), (19, 11), (23, 12), (11, 16), (16, 16), (21, 16)):
        r.nk('#3a1220', (x, y), (x, y + 1)); r.nk('#ff8f86', (x - 1, y))
    return r


def elma():
    r = Resim('elma', 'Elma', 'yiyecek')
    s = egri((16, 9.4), (20.4, 7.4), (26, 8.8), (29, 14), (28, 21), (23.6, 28), (19.6, 29.4), (16, 28.4), (12.4, 29.4), (8.4, 28), (4, 21), (3, 14), (6, 8.8), (11.6, 7.4))
    r.boya(s, KR, g=2.6, i=1.4)
    r.ic(oval(8.6, 14, 1.7, 3, 20), KR['P']); r.nk('#ffffff', (8, 12), (8, 13))
    r.nk(KR['K'], *[(x, 10) for x in range(13, 19)], (12, 9), (19, 9))
    r.nk(KR['G'], *[(x, 11) for x in range(13, 20)])
    r.boya(yol([(16, 10), (15.4, 6), (13.4, 3)], 1.8), KA, g=0, i=0)
    r.boya(egri((16.6, 7), (18.4, 3.6), (22.6, 2.2), (27, 3), (24.6, 6.4), (20.4, 7.6)), V, g=1.3)
    r.nk(V['G'], (19, 6), (20, 5), (21, 5), (22, 4), (23, 4))
    return r


def muz():
    r = Resim('muz', 'Muz', 'yiyecek')
    B = dict(Y, K='#6d3c10')
    arka = egri((21, 4), (24.4, 4), (28, 10), (29.4, 17), (27.4, 24), (22.4, 28.4), (20.6, 26.6), (23, 20), (23, 12))
    r.boya(arka, B, g=2, i=1)
    on = egri((19.6, 5), (23, 5), (24, 12), (22.6, 19), (17.4, 25.6), (10, 28.6), (3.6, 27.4), (3, 25), (9, 22.6), (15, 17), (18.4, 11))
    r.boya(on, B, g=2.4, i=1.2)
    r.nk(B['G'], (21, 9), (21, 10), (21, 11), (20, 12), (20, 13), (20, 14), (19, 15), (19, 16), (18, 17), (17, 18), (16, 19), (15, 20), (14, 21), (13, 22), (12, 22), (11, 23))
    # sap ve uçlar
    r.boya(egri((19.6, 2.6), (23.4, 2.6), (24.4, 5.6), (19.6, 6.4)), KA, g=1, i=0)
    r.nk(KK['B'], (3, 25), (3, 26), (4, 26), (4, 25)); r.nk(KK['B'], (21, 27), (22, 27), (21, 26))
    for x, y in ((14, 25), (18, 22), (26, 14)):
        r.nk('#b5771a', (x, y), (x + 1, y))
    return r


def kiraz():
    r = Resim('kiraz', 'Kiraz', 'yiyecek')
    r.boya(yol([(9, 20), (12, 11), (19.6, 4)], 1.2), KV, g=0, i=0)
    r.boya(yol([(23, 18), (22.6, 11), (19.6, 4)], 1.2), KV, g=0, i=0)
    r.boya(egri((19, 5), (14, 2.4), (8, 3), (3.6, 7), (8.4, 9.6), (14.6, 8.8)), V, g=1.4)
    r.nk(V['G'], (7, 7), (8, 6), (9, 6), (10, 6), (11, 6), (12, 5), (13, 5), (14, 5))
    for x, y in ((9, 22.4), (23, 21.4)):
        r.boya(oval(x, y, 6.6, 6.4), KR, g=2, i=1.2)
        r.nk(KR['K'], (round(x) - 1, round(y) - 6), (round(x), round(y) - 5), (round(x) - 1, round(y) - 5), (round(x), round(y) - 6))
        r.nk('#ffffff', (round(x) - 4, round(y) - 2), (round(x) - 4, round(y) - 3), (round(x) - 3, round(y) - 4))
    return r


def dondurma():
    r = Resim('dondurma', 'Dondurma külahı', 'yiyecek')
    C = dict(K='#6d3a16', G='#c77f36', B='#eaa850', I='#f9cd84', P='#ffe6b4')
    r.boya(cokgen((8, 17), (24, 17), (17.4, 30), (14.6, 30)), C, g=1.8, i=0)
    m = r.son
    for k in range(-20, 40, 4):
        for y in range(16, 31):
            for x in ((k + y) % 32, (k - y) % 32):
                if m[y, x] and (k + y == x or k - y == x):
                    r.nk(C['G'], (x, y))
    cam = dict(R['cam'], B='#8be3c4', I='#c5f6de', G='#4cbf9f', P='#ffffff')
    r.boya(oval(10.6, 13.6, 5.8, 5.2), dict(SB, K='#8a5a2c', B='#fff0c4', G='#f0ca84'), g=1.6, i=1)
    r.boya(oval(21.4, 13.6, 5.8, 5.2), cam, g=1.6, i=1)
    r.boya(oval(16, 9, 6.2, 5.6), P, g=1.8, i=1.2)
    r.boya(kutu(6, 17, 26, 19, 1), C, g=0, i=1)
    for x, y, c in ((22, 12, KK['B']), (24, 15, KK['B']), (19, 13, KK['B']), (21, 16, KK['B'])):
        r.nk(c, (x, y))
    for x, y, c in ((14, 11, Y['B']), (18, 8, R['mavi']['B']), (16, 12, V['B']), (20, 10, Y['B']), (13, 7, '#ffffff'), (14, 6, '#ffffff')):
        r.nk(c, (x, y))
    r.boya(oval(16.5, 3.6, 2.2, 2), KR, g=.9, i=0); r.nk(KR['P'], (15, 3))
    return r


def donut():
    r = Resim('donut', 'Donut', 'yiyecek')
    C = dict(K='#6d3a16', G='#c0752f', B='#e39f4b', I='#f6c57c', P='#ffe6b4')
    r.boya(oval(16, 16.6, 13.8, 13), C, g=1.8, i=0)
    d = oval(16, 15.4, 12.6, 11.4)
    for x, y, a in ((6, 21, 2.4), (12, 25.6, 2.4), (18.6, 26.2, 2.2), (24.6, 22.4, 2.4)):
        d = d | oval(x, y, a)
    r.boya(d, P, g=1.8, i=1.3, k=P['G'])
    r.boya(oval(16, 15.6, 4.4, 3.8), C, g=0, i=0, k=P['K'])
    r.ic(oval(16, 16.8, 4, 3.2), None); r.nk(None, *[(x, y) for y in (15, 16) for x in range(13, 19)])
    ren = [Y['B'], R['mavi']['B'], '#ffffff', R['cam']['B'], R['mor']['B'], KR['B']]
    for i, (x, y, yon) in enumerate(((7, 12, 0), (10, 7, 1), (15, 6, 0), (20, 8, 1), (24, 11, 2), (25, 17, 0), (21, 21, 1), (16, 23, 0), (10, 21, 2), (6, 17, 1), (12, 10, 2), (22, 14, 0))):
        dx, dy = ((1, 0), (0, 1), (1, 1))[yon]
        r.nk(ren[i % 6], (x, y), (x + dx, y + dy))
    return r


def pizza():
    r = Resim('pizza', 'Pizza dilimi', 'yiyecek')
    C = dict(K='#6d3216', G='#c06a2c', B='#e29444', I='#f6bd72', P='#ffe0a8')
    PEY = dict(K='#6d3216', G='#f0a02a', B='#ffcf4d', I='#ffe588', P='#fff6c8')
    dil = cokgen((4, 8), (28, 8), (17, 30), (15, 30)) | oval(9, 17, 1.6, 3.6) | oval(22.6, 18, 1.5, 3.4)
    r.boya(dil, PEY, g=1.8, i=1)
    s = dict(K='#8c1f22', G='#b52b2e', B='#db4540', I='#f57a62', P='#ffb79a')
    m = dil.px()
    for x, y, a in ((11.4, 13, 2.9), (20.4, 12.4, 2.9), (16.2, 20.6, 2.9)):
        r.boya(oval(x, y, a), s, g=1.1, i=.9, ust=m)
        r.nk(s['P'], (round(x) - 1, round(y) - 2))
    for x, y in ((16, 14), (13, 17), (21, 17), (16, 26)):
        r.yama(x - 1, y - 1, ['VV.', 'VGV'], {'V': V['B'], 'G': V['G']})
    r.boya(egri((2, 5.4), (6, 3), (16, 2), (26, 3), (30, 5.4), (29.4, 9), (24, 9.6), (16, 8.6), (8, 9.6), (2.6, 9)), C, g=1.6, i=1.2)
    r.nk(C['G'], (8, 6), (9, 6), (15, 5), (16, 5), (22, 6), (23, 6))
    return r


def cupcake():
    r = Resim('cupcake', 'Kremalı kek', 'yiyecek')
    M = R['cam']
    s = cokgen((6.4, 18), (25.6, 18), (23, 30), (9, 30))
    r.boya(s, M, g=0, i=0)
    m = r.son
    for i in range(6):
        x0, x1 = 6.4 + i * 3.6, 9 + i * 2.55
        r.ic(cokgen((x0, 18), (x0 + 1.6, 18), (x1 + 1.2, 30), (x1, 30)), M['I'] if i < 3 else M['P'] if i < 0 else M['I'], ust=m)
    r.ic(s - s.kay(-1.6, 0), M['G'], ust=m)
    r.ic(kutu(0, 18, 32, 20), M['G'], ust=m)
    r.boya(egri((4, 14.6), (9, 12), (23, 12), (28, 14.6), (28, 18), (24, 20), (8, 20), (4, 18)), P, g=1.8, i=1.2)
    r.boya(egri((7, 11), (11, 8.4), (21, 8.4), (25, 11), (24.4, 14), (20, 15.4), (12, 15.4), (7.6, 14)), P, g=1.6, i=1.2, icK=P['G'])
    r.boya(egri((10.6, 8), (14, 5.4), (18, 5.4), (21.4, 8), (20, 10.6), (16, 11.4), (12, 10.6)), P, g=1.4, i=1.2, icK=P['G'])
    r.boya(oval(16, 4.6, 2.8, 2.7), KR, g=1.1, i=0); r.nk('#ffffff', (15, 3))
    r.nk(KR['K'], (17, 1), (18, 0)) if False else None
    for x, y, c in ((9, 16, Y['B']), (14, 17, R['mavi']['B']), (20, 16, '#ffffff'), (24, 16, Y['B']), (12, 13, '#ffffff'), (17, 13, Y['B']), (21, 12, R['mavi']['B']), (15, 9, R['mavi']['B'])):
        r.nk(c, (x, y))
        if x % 2: r.nk(c, (x + 1, y))
    return r


def simit():
    r = Resim('simit', 'Simit', 'yiyecek')
    C = dict(K='#5a2810', G='#a9561f', B='#cf7f33', I='#ea ab5e'.replace(' ', ''), P='#ffd694')
    s = oval(16, 16, 14, 13.6)
    r.boya(s - oval(16, 16, 5.8, 5.6), C, g=2.2, i=1.3)
    r.ic(oval(16, 16, 7.8, 7.4) - oval(16.8, 16.8, 7, 6.6), C['G'])
    # burgu çizgileri
    for a in range(0, 360, 45):
        q0, q1 = math.radians(a), math.radians(a + 26)
        qm = math.radians(a + 6)
        c = yol([(16 + math.cos(q0) * 6.6, 16 + math.sin(q0) * 6.4), (16 + math.cos(qm) * 10, 16 + math.sin(qm) * 9.8), (16 + math.cos(q1) * 13.6, 16 + math.sin(q1) * 13.2)], 1)
        r.ic(c, '#a04f1b'); r.ic(c.kay(1, 1) - c, C['I'])
    for x, y in ((9, 6), (13, 4), (18, 5), (22, 7), (26, 11), (25, 15), (27, 19), (23, 22), (24, 25), (19, 25), (15, 27), (11, 25), (7, 24), (6, 20), (4, 17), (6, 13), (5, 10), (11, 8), (20, 9), (8, 17), (22, 19), (13, 23), (17, 22), (9, 11), (15, 7), (23, 11)):
        if r.son[y, x]:
            r.nk('#fff0c8', (x, y))
            if (x + y) % 3 == 0 and r.son[y, x + 1]: r.nk('#fff0c8', (x + 1, y))
    return r


def limonata():
    r = Resim('limonata', 'Limonata', 'yiyecek')
    C = dict(K='#3f6a94', G='#a9d3ea', B='#dff4fc', I='#ffffff', P='#ffffff')
    # pipet
    r.boya(yol([(17, 16), (20.4, 4), (24.6, 2.9)], 2, duz=True), dict(KR), g=0, i=0)
    for y in (6, 9, 12): r.nk('#ffffff', *[(x, y) for x in range(16, 22) if r.son[y, x]])
    r.boya(cokgen((6, 9), (23, 9), (21, 30), (8, 30)), C, g=0, i=0)
    m = r.son
    sivi = cokgen((7, 13), (22.4, 13), (20.6, 28.6), (8.6, 28.6))
    r.ic(sivi, Y['B'], ust=m); r.ic(sivi - sivi.kay(-2, 0), Y['G'], ust=m)
    r.ic(sivi - sivi.kay(0, 1.2), Y['P'], ust=m); r.ic(kutu(8, 15, 10, 26) & sivi.kay(1, 0), Y['I'], ust=m)
    # pipetin bardaktaki yüzü ve buz
    r.ic(yol([(17.4, 12), (15, 24)], 2, duz=True), '#e98a3a', ust=m)
    for x, y in ((10, 16), (16, 20)):
        r.yama(x, y, ['WWWW', 'WPPY', 'WPPY', 'YYYY'], {'W': '#ffffff', 'P': Y['P'], 'Y': Y['I']})
    # limon dilimi
    r.boya(oval(7.4, 9, 5, 5), Y, g=0, i=0)
    r.ic(oval(7.4, 9, 4, 4), '#ffffff'); r.ic(oval(7.4, 9, 3.4, 3.4), Y['I'])
    r.nk('#ffffff', *[(7, y) for y in range(5, 13)], *[(x, 9) for x in range(4, 11)], (5, 7), (9, 11), (9, 7), (5, 11))
    return r


def havuc():
    r = Resim('havuc', 'Havuç', 'yiyecek')
    T = R['turuncu']
    for p in (((20, 11), (17.6, 6), (18.6, 2.4), (21.6, 3), (22.6, 9)), ((21, 11), (27, 14.4), (29.6, 13), (29, 10), (23, 9.4)), ((20.6, 11.4), (22.4, 5), (26, 2.6), (29.2, 5.4), (27, 9.4))):
        r.boya(egri(*p), V, g=1.2, i=1)
    s = egri((15, 9), (20, 8.6), (23.4, 12), (23, 17), (17, 22.4), (8, 28), (3, 29.6), (2.6, 28.6), (5, 23), (10, 14))
    r.boya(s, T, g=2.2, i=1.4)
    for p in (((12, 13), (14, 14), (15, 15)), ((18, 20), (17, 19), (16, 18)), ((8, 19), (10, 20), (11, 21)), ((13, 24), (12, 23)), ((19, 12), (20, 13), (21, 14))):
        r.nk(T['K'] if False else '#b5430f', *p)
    r.nk(T['P'], (14, 11), (13, 12), (15, 10))
    return r


def misir():
    r = Resim('misir', 'Mısır', 'yiyecek')
    s = egri((16, 2), (20, 4), (22.6, 11), (22, 20), (19, 26), (13, 26), (10, 20), (9.4, 11), (12, 4))
    r.boya(s, Y, g=0, i=0)
    m = r.son
    for y in range(2, 28):
        for x in range(8, 25):
            if not m[y, x]: continue
            sut, sat = (x - 9) % 3, (y + ((x - 9) // 3) % 2) % 3
            k = 'G' if sut == 2 or sat == 2 else 'I' if (sut == 0 and sat == 0) else 'B'
            if x < 13 and k == 'B': k = 'I'
            r.nk(Y[k], (x, y))
    r.ic(s - s.kay(-1.6, -1), Y['G'], ust=m)
    r.boya(egri((14, 30), (8, 27), (4.4, 20), (4.6, 12), (9, 16.6), (12.6, 22.4), (16, 29)), V, g=1.6, i=1.2)
    r.boya(egri((18, 30), (24, 27), (27.6, 20), (27.4, 12), (23, 16.6), (19.4, 22.4), (15.4, 29)), V, g=1.8, i=1)
    r.boya(egri((16, 19), (19.6, 24), (18.6, 29.6), (13.4, 29.6), (12.4, 24)), V, g=1.4, i=1)
    r.nk(V['G'], *[(16, y) for y in range(22, 29)])
    return r


bogurtlen(); cilek(); karpuz(); elma(); muz(); kiraz(); dondurma(); donut(); pizza(); cupcake(); simit(); limonata(); havuc(); misir()
