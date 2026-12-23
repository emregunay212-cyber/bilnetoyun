# -*- coding: utf-8 -*-
"""Yerler ve taşıtlar."""
from kalem import *
from cizim_01 import GOZ
from cizim_03 import minik_bulut
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL

GK = R['gok']
TAS = dict(K='#4a4460', G='#a79fb8', B='#cdc7d8', I='#ebe7f1', P='#ffffff')


def cimen(r, y=28, x0=2, x1=30):
    r.boya(kutu(x0, y, x1, 30, 1), V, g=0, i=0)
    r.nk(V['I'], *[(x, y) for x in range(x0 + 1, x1 - 1) if x % 3])


def teker(r, x, y, a, gobek, ic='#dfe6f2'):
    r.boya(oval(x, y, a), dict(KG, B='#3a4060', K='#1b1c30'), g=0, i=.8)
    r.ic(oval(x, y, a * .52), gobek); r.ic(oval(x, y, a * .22), ic)


def kale():
    r = Resim('kale', 'Kale', 'tasit')
    # orta kule
    r.boya(kutu(12, 9, 20, 20), TAS, g=1.4, i=1)
    r.boya(cokgen((10, 10), (16, 2.4), (22, 10)), MO, g=1.6, i=1)
    r.yama(14, 11, ['.XX.', 'XXXX', 'XYYX', 'XYYX', 'XXXX'], {'X': TAS['K'], 'Y': Y['I']})
    # duvar
    r.boya(kutu(8, 18, 24, 29), TAS, g=0, i=0)
    for x in (9, 13, 17, 21):
        r.boya(kutu(x, 16, x + 2, 19), TAS, g=0, i=0)
        r.nk(TAS['I'], (x, 16), (x + 1, 16)); r.ic(kutu(x, 18, x + 2, 20), TAS['B'], ust=r.dolu())
    r.nk(TAS['B'], *[(x, 18) for x in range(8, 24)], *[(x, 19) for x in range(8, 24)])
    # yan kuleler
    for x in (3, 23):
        r.boya(kutu(x, 13, x + 6, 29), TAS, g=1.4, i=1)
        r.boya(cokgen((x - 1.4, 14), (x + 3, 5), (x + 7.4, 14)), KR if x < 9 else KR, g=1.4, i=1)
        r.yama(x + 1, 16, ['.XX.', 'XXXX', 'XYYX', 'XYYX', 'XXXX'], {'X': TAS['K'], 'Y': Y['I']})
        r.nk(TAS['G'], (x + 1, 23), (x + 2, 23), (x + 3, 26), (x + 4, 26))
    # kapı
    r.boya(oval(16, 24.4, 3.4, 3.6) & kutu(0, 0, 32, 25) | kutu(12.6, 24, 19.4, 29), KA, g=0, i=0)
    r.nk(KA['G'], *[(x, y) for x in (14, 17) for y in range(21, 29)]); r.nk(Y['B'], (18, 25))
    r.nk(TAS['G'], (10, 21), (11, 21), (20, 22), (21, 22))
    cimen(r)
    return r


def cadir():
    r = Resim('cadir', 'Çadır', 'tasit')
    # arka ağaçlar
    for x, y in ((7.4, 8), (24.8, 11)):
        for k in (0, 5, 10):
            r.boya(cokgen((x, y + k), (x + 3.4 + k * .16, y + 6 + k), (x - 3.4 - k * .16, y + 6 + k)), KV, g=1, i=1)
    s = cokgen((15, 5.6), (17, 5.6), (29, 27), (29, 28.6), (3, 28.6), (3, 27))
    r.boya(s, T, g=0, i=1.4)
    m = r.son
    r.ic(cokgen((16.4, 5), (18, 5), (31, 29), (22, 29)), T['G'], ust=m)
    for a, b in ((13.6, 10.2), (20.6, 24)):
        pass
    r.ic(cokgen((9, 16), (10.6, 13.4), (21.8, 13.4), (23.4, 16)), KREM['I'], ust=m); r.ic(cokgen((19, 13), (22, 13), (24, 16.4), (19.4, 16)), KREM['G'], ust=m)
    # kapı açıklığı
    r.boya(cokgen((16, 12), (21.6, 28.6), (10.4, 28.6)), dict(KK, B='#5a3040', K=T['K']), g=0, i=0)
    r.ic(cokgen((16, 19), (19.4, 28.6), (12.6, 28.6)), '#ffcf5c'); r.ic(cokgen((16, 22), (18, 28.6), (14, 28.6)), '#fff0a8')
    r.boya(cokgen((16, 12), (12.6, 28.6), (8.4, 28.6), (12.4, 20)), KREM, g=0, i=1)
    r.boya(cokgen((16, 12), (19.4, 28.6), (23.6, 28.6), (19.6, 20)), KREM, g=1.4, i=0)
    r.boya(cokgen((16.4, 2), (21, 3.4), (16.4, 5)), Y, g=0, i=0)
    r.nk(KK['K'], *[(15, y) for y in range(2, 6)])
    r.nk(V['B'], *[(x, 29) for x in range(3, 29)]); r.nk(V['K'], *[(x, 30) for x in range(3, 29)], (2, 29), (29, 29))
    for x in (3, 7, 24, 28): r.nk(V['I'], (x, 29))
    return r


def degirmen():
    r = Resim('degirmen', 'Yel değirmeni', 'tasit')
    r.boya(cokgen((11.4, 12), (20.6, 12), (23.6, 29), (8.4, 29)), SB, g=2, i=0)
    r.ic(kutu(0, 27, 32, 30), '#c99b72')
    r.boya(oval(16, 25.6, 1.9, 2.2) | kutu(14.1, 25.6, 17.9, 29), M, g=0, i=1)
    r.nk(Y['B'], (17, 27))
    # yuvarlak başlık: kanatların arasından bütün görünür
    r.boya(egri((9.4, 13.4), (10, 8), (13, 4.8), (16, 4), (19, 4.8), (22, 8), (22.6, 13.4), (16, 14.4)), KR, g=1.7, i=1.3)
    cx, cy = 16, 11.3
    for a in (45, 135, 225, 315):
        q = math.radians(a)
        ux, uy = math.cos(q), math.sin(q)
        nx, ny = -uy, ux
        f = lambda u, v: (cx + ux * u + nx * v, cy + uy * u + ny * v)
        r.boya(cokgen(f(5, -.6), f(5, 2.7), f(11.2, 2.7), f(11.2, -.6)), KREM, g=0, i=0)
        mm = r.son
        r.ic(yol([f(7, -1), f(7, 3)], .9, duz=True) | yol([f(9.6, -1), f(9.6, 3)], .9, duz=True), KREM['G'], ust=mm)
        r.boya(yol([f(1, 0), f(10.6, 0)], 1, duz=True), KA, g=0, i=0, k=False)
    r.boya(oval(cx, cy, 1.6), Y, g=0, i=1, k=KA['K'])
    r.boya(kutu(14.6, 18, 17.4, 21), GK, g=0, i=0, k=KA['G']); r.nk('#ffffff', (15, 18))
    cimen(r)
    for x, c in ((4, KR), (26, P)):
        r.yama(x - 1, 23, ['K.K.K', 'KBKIK', 'KBBGK', '.KVK.', '..V..'], dict(c, V=V['B']))
    return r


def araba():
    r = Resim('araba', 'Kırmızı spor araba', 'tasit')
    r.boya(egri((8, 16), (11, 10.6), (15, 8.4), (20, 8.6), (24.6, 11.6), (27, 16)), KR, g=0, i=1)
    r.boya(egri((9.8, 15.4), (12, 11.6), (15.4, 10), (16, 15.4)), GK, g=0, i=0); r.boya(egri((18, 10), (20.6, 10.4), (23.8, 12.6), (25, 15.4), (18, 15.4)), GK, g=0, i=0)
    r.nk('#ffffff', (12, 13), (13, 12), (11, 14), (20, 12), (19, 13), (19, 12))
    s = egri((2.4, 20), (4, 17), (9, 15.4), (18, 15), (26, 15.2), (29.4, 17), (29.6, 22), (27, 24.6), (6, 24.6), (2.6, 23.6))
    r.boya(s, KR, g=1.8, i=1.2)
    r.boya(cokgen((25.6, 14.4), (30, 12), (30, 14), (27.6, 16)), KR, g=0, i=0)
    r.ic(oval(4, 19.6, 1.8, 1.2), Y['P']); r.nk(Y['B'], (3, 20), (4, 20)); r.nk('#ffd166', (28, 18), (28, 19))
    r.nk(KR['K'], *[(16, y) for y in range(16, 23)]); r.nk(KR['K'], (18, 18), (19, 18))
    r.ic(yol([(6, 21), (28, 20.6)], 1, duz=True), '#ffffff')
    r.nk(KR['K'], *[(16, y) for y in (20, 21)])
    for x in (9, 23.6):
        r.boya(oval(x, 23.4, 4.6) & kutu(0, 0, 32, 24.6), dict(KR, B=KR['K']), g=0, i=0, k=False)
        teker(r, x, 24, 3.8, G['I'], '#ffffff')
    return r


def otobus():
    r = Resim('okul-otobusu', 'Okul otobüsü', 'tasit')
    B = dict(Y, K='#5b3010')
    r.boya(kutu(2, 6, 25, 26, 3), B, g=1.4, i=1.2)
    r.boya(kutu(20, 15, 30, 26, 2.4), B, g=1.4, i=1.2)
    r.ic(kutu(18, 16, 23, 25), B['B'], ust=r.dolu())
    for x in (4, 9, 14):
        r.boya(kutu(x, 9, x + 3, 14), GK, g=0, i=0, k=B['K'])
        r.yama(x, 9, ['PPB', 'PBB', 'BBB', 'BBG', 'BGG'], GK)
    r.boya(kutu(19, 9, 24, 21, 1), GK, g=0, i=0); r.nk('#ffffff', (19, 10), (19, 11), (20, 9), (20, 10), (21, 9)); r.nk(GK['G'], (23, 19), (23, 20), (22, 20), (23, 18))
    r.nk(B['K'], *[(x, 15) for x in range(19, 24)])
    r.ic(kutu(2, 17, 18, 18) | kutu(2, 20, 18, 21), '#5b3010', ust=r.dolu())
    r.boya(kutu(6, 3.4, 10, 5), KR, g=0, i=0)
    r.nk('#fff7c4', (28, 19), (28, 20), (27, 19), (27, 20)); r.nk(KR['B'], (2, 22), (2, 23))
    r.boya(kutu(2, 24, 30, 26), KG, g=0, i=0)
    for x in (8, 24):
        teker(r, x, 25.4, 3.7, Y['B'], '#ffffff')
    return r


def tren():
    r = Resim('tren', 'Buharlı tren', 'tasit')
    # duman
    for x, y, a in ((14, 4, 2.4), (18.4, 3.6, 2), (10, 6, 1.6)):
        r.boya(oval(x, y, a), W, g=.8, i=0)
    # kabin
    r.boya(kutu(18, 9, 28, 24), KR, g=1.6, i=1)
    r.boya(kutu(16.6, 6, 29.4, 9, 1), KG, g=0, i=1)
    r.boya(kutu(21, 11, 26, 16), GK, g=0, i=0); r.nk('#ffffff', (21, 11), (21, 12), (22, 11), (21, 13), (22, 12), (23, 11))
    # kazan
    r.boya(kutu(4, 13, 19, 23, 2.4), M, g=2, i=1.4)
    r.ic(kutu(8, 0, 10, 32) | kutu(14, 0, 16, 32), Y['B'])
    r.boya(cokgen((6, 8.4), (12, 8.4), (10.6, 13), (7.4, 13)), KG, g=1, i=1)
    r.boya(kutu(5, 7.4, 13, 9, .6), KR, g=0, i=0)
    r.boya(oval(3.4, 16.4, 1.4, 1.9), Y, g=0, i=0)
    r.boya(kutu(4, 22, 29, 25), KG, g=0, i=1)
    r.boya(cokgen((5, 23), (5, 28.6), (2, 28.6)), KR, g=0, i=0)
    for x, a in ((9, 2.9), (15.6, 2.9), (24, 3.9)):
        teker(r, x, 30 - a - .1, a, KR['B'], Y['B'])
    r.nk(G['I'], *[(x, 26) for x in range(10, 24)])
    return r


def roket():
    r = Resim('roket', 'Roket', 'tasit')
    # alev
    r.boya(egri((12, 22), (20, 22), (20, 26), (16, 30), (12, 26)), T, g=0, i=0)
    r.ic(egri((13, 22), (19, 22), (18.4, 25.4), (16, 28), (13.6, 25.4)), Y['B']); r.ic(egri((14.4, 22), (17.6, 22), (16, 26)), Y['P'])
    # kanatlar
    k = egri((10.6, 14), (6, 17), (3.8, 22.6), (4.6, 26), (8, 23.6), (12, 22))
    r.boya(k, KR, g=0, i=1.2); r.boya(k.ayna(), KR, g=1.6, i=0)
    r.boya(kutu(12, 20, 20, 23.4, .8), KG, g=0, i=1)
    s = egri((16, 1.9), (20.4, 6.4), (22, 12.6), (20.6, 21), (11.4, 21), (10, 12.6), (11.6, 6.4))
    r.boya(s, W, g=2, i=0)
    r.ic(egri((16, 1), (20.4, 5), (22, 8.6), (16, 7.6), (10, 8.6), (11.6, 5)), KR['B']); r.ic(egri((18.4, 3), (22, 6), (22, 9), (19.4, 8.4)), KR['G'])
    r.nk(KR['I'], (14, 4), (13, 5), (13, 6))
    r.nk(W['K'], *[(x, 8) for x in range(12, 20)], (11, 9), (20, 9))
    r.boya(oval(16, 13, 3.1), GK, g=.9, i=0, k=M['G']); r.nk('#ffffff', (14, 12), (15, 11))
    r.boya(egri((16, 17), (17.4, 20), (16.8, 25), (15.2, 25), (14.6, 20)), KR, g=0, i=0)
    r.nk(KR['I'], (15, 19), (15, 20))
    for x, y in ((3, 6), (27, 10), (26, 3)):
        r.yama(x, y, ['.Y.', 'YWY', '.Y.'], {'Y': Y['G'], 'W': Y['I']})
    return r


def balon():
    r = Resim('ucan-balon', 'Uçan balon', 'tasit')
    s = egri((16, 1.9), (22.6, 3.4), (26.6, 8.6), (25.8, 14.4), (21, 20), (18.6, 22), (13.4, 22), (11, 20), (6.2, 14.4), (5.4, 8.6), (9.4, 3.4))
    r.boya(s, KR, g=0, i=0)
    m = r.son
    for i, (rx, c) in enumerate(((8.6, Y), (5.4, C), (2, MO))):
        r.ic(egri((16, 0), (16 + rx * .8, 3), (16 + rx, 9), (16 + rx * .8, 15), (16 + rx * .3 + .8, 24), (16 - rx * .3 - .8, 24), (16 - rx * .8, 15), (16 - rx, 9), (16 - rx * .8, 3)), c['B'], ust=m)
    for q in (KR, Y, C, MO):
        b = (r.c[..., :3] == rgb(q['B'])).all(-1) & m
        r.koy(b & ~s.kay(-3, -1.6).px(), q['G']); r.koy(b & ~s.kay(1.6, 1.4).px(), q['I'])
    r.nk('#ffffff', (10, 6), (9, 7), (9, 8), (10, 7))
    r.nk(KA['K'], (13, 23), (13, 24), (18, 23), (18, 24))
    r.boya(kutu(12.4, 25, 19.6, 30, 1.2), KA, g=1.2, i=0)
    r.ic(kutu(12, 25, 20, 26), KA['P']); r.nk(KA['P'], (13, 27), (15, 28), (17, 27), (14, 29), (16, 29))
    minik_bulut(r, 1, 21); minik_bulut(r, 21, 24)
    return r


def bisiklet():
    r = Resim('bisiklet', 'Bisiklet', 'tasit')
    for x in (8, 24):
        for a in (0, 90):
            q = math.radians(a)
            r.koy(yol([(x - math.cos(q) * 5, 21 - math.sin(q) * 5), (x + math.cos(q) * 5, 21 + math.sin(q) * 5)], .9, duz=True).px(), '#b4bfd2')
        r.boya(oval(x, 21, 6.2) - oval(x, 21, 5.1), KG, g=0, i=0, k='#1b1c30')
        r.ic(oval(x, 21, 6.2) - oval(x + .8, 21.8, 6.2), KG['P'])
    B = dict(KR, B='#ee4a50')
    s = bos()
    for a, b in (((8.5, 21.5), (11.5, 11.5)), ((11.5, 11.5), (21.5, 11.5)), ((11.5, 11.5), (15.5, 21.5)), ((15.5, 21.5), (21.5, 11.5)), ((8.5, 21.5), (15.5, 21.5)), ((20.5, 7.5), (24.5, 21.5))):
        s = s | yol([a, b], 1.05, duz=True)
    r.boya(s, B, g=0, i=0)
    r.boya(kutu(11, 8, 12, 11), G, g=0, i=0)
    r.boya(egri((6.6, 6), (11, 5.6), (15.4, 6.2), (14.4, 8), (9.6, 8.4)), KA, g=0, i=1)
    r.boya(yol([(20.5, 7.5), (20.5, 5.4), (23, 4.5)], 1.05), G, g=0, i=0)
    r.boya(kutu(23, 4, 27, 5.6), KA, g=0, i=0)
    r.boya(oval(15.5, 21.5, 2), Y, g=0, i=1); r.nk(Y['K'], (15, 21))
    r.boya(kutu(15, 25, 20, 26), KG, g=0, i=0); r.nk(G['B'], (16, 23), (16, 24), (17, 24)); r.nk(KG['K'], (15, 24), (18, 24))
    return r


def traktor():
    r = Resim('traktor', 'Traktör', 'tasit')
    B = M
    r.boya(kutu(6, 8, 8, 15), KG, g=0, i=0); r.boya(oval(7, 5, 1.7, 1.6), W, g=0, i=0); 
    # kabin
    r.boya(kutu(15, 7, 26, 17), GK, g=0, i=0, k=B['K'])
    r.nk('#ffffff', (16, 8), (17, 8), (16, 9), (15, 8), (15, 9), (15, 10), (16, 10), (17, 9), (18, 8)); r.nk(B['K'], *[(20, y) for y in range(7, 17)])
    r.boya(kutu(13.4, 4, 27.6, 6.6, 1.2), T, g=1, i=1)
    # kaput
    r.boya(egri((3, 16), (5, 13.6), (15, 13.4), (17, 17), (25, 17), (27, 20), (26, 24), (4, 24), (2.6, 21)), B, g=1.6, i=1.3)
    r.nk(B['K'], (5, 17), (6, 17), (7, 17), (5, 19), (6, 19), (7, 19)); r.nk(Y['I'], (3, 18), (3, 19))
    r.ic(kutu(9, 21, 20, 22), T['B'])
    teker(r, 7.4, 25, 4.4, T['B'], Y['I'])
    # büyük teker: dişli
    d = oval(21.6, 21, 7.6)
    for i in range(12):
        q = math.radians(i * 30 + 15); d = d | oval(21.6 + math.cos(q) * 7.4, 21 + math.sin(q) * 7.4, 1.2)
    r.boya(d, dict(KG, B='#3a4060', K='#1b1c30'), g=0, i=1)
    r.boya(oval(21.6, 21, 4.2), T, g=1.2, i=1, k='#1b1c30'); r.ic(oval(21.6, 21, 1.5), Y['I'])
    return r


def ada():
    r = Resim('gokteki-ada', 'Gökteki ada', 'tasit')
    TP = dict(K='#4a2616', G='#8a5030', B='#b57444', I='#d69c64', P='#f0c48e')
    t = egri((3, 18), (29, 18), (26.4, 22), (22.4, 23.4), (20.4, 27), (16, 29.6), (13, 26.4), (9.4, 24.6), (5.4, 21.6))
    r.boya(t, TP, g=2, i=0)
    for x, y in ((9, 21), (13, 24), (18, 22), (17, 26), (22, 21)): r.nk(TP['G'], (x, y), (x + 1, y), (x + 1, y + 1)); r.nk(TP['I'], (x - 1, y + 1))
    c = egri((2, 17.6), (6, 15), (16, 14), (26, 15), (30, 17.6), (26, 20.4), (20, 20), (16, 21.4), (11, 20), (6, 20.6))
    r.boya(c, V, g=1.4, i=1.2)
    # gölcük, kenardan dökülen şelale, dipte köpük
    r.boya(cokgen((23.6, 17), (27.4, 17), (27.4, 22), (28.2, 27), (22.8, 27), (23.6, 22)), GK, g=0, i=0, k=M['G'])
    r.nk('#ffffff', (24, 19), (24, 20), (26, 21), (26, 22), (24, 23), (24, 24), (26, 25)); r.nk(GK['G'], (25, 20), (25, 21), (25, 24), (27, 23))
    r.boya(oval(25.4, 17, 3, 1.3), GK, g=0, i=0, k=M['G']); r.nk('#ffffff', (24, 16), (25, 16)); r.nk(GK['B'], (24, 18), (25, 18), (26, 18))
    kopuk = dict(W, K='#7f9ac6', B='#ffffff')
    r.boya(oval(22.8, 27.6, 1.9, 1.5) | oval(25.4, 27.4, 2, 1.9) | oval(28, 27.6, 1.7, 1.5), kopuk, g=0, i=0)
    # ağaç
    r.boya(kutu(6, 12, 8.4, 17.4), KA, g=.9, i=0)
    r.boya(oval(7, 8.6, 4.7, 4.7), P, g=1.6, i=1.3)
    for x, y in ((5, 8), (8, 6), (8, 10)): r.nk(P['G'], (x, y), (x + 1, y))
    # ev: kapı ve iki pencere
    r.enCokRenk = 20
    r.boya(kutu(13, 10, 23, 17), dict(SB, K='#4a2616'), g=1, i=0)
    r.boya(cokgen((18, 4), (25, 10.6), (25, 11.4), (11, 11.4), (11, 10.6)), KR, g=1, i=1)
    r.nk(KA['B'], *[(x, y) for x in (17, 18) for y in range(13, 17)]); r.nk('#4a2616', (16, 13), (16, 14), (16, 15), (16, 16), (19, 13), (19, 14), (19, 15), (19, 16), (17, 12), (18, 12)); r.nk(Y['I'], (18, 15))
    for x in (14, 20):
        r.nk(M['B'], (x, 14), (x + 1, 14), (x + 1, 13)); r.nk(GK['P'], (x, 13))
    # bulutlar
    minik_bulut(r, 21, 1); minik_bulut(r, 1, 24)
    return r


kale(); cadir(); degirmen(); araba(); otobus(); tren(); roket(); balon(); bisiklet(); traktor(); ada()
