# -*- coding: utf-8 -*-
"""Üslubu oturtan altı konu: tilki, kurabiye, ev, ayçiçeği, kitap, yelkenli."""
from kalem import *

GOZ = '#2a1626'


def tilki():
    r = Resim('tilki', 'Tilki', 'hayvan')
    T, W = R['turuncu'], R['sicakbeyaz']
    # kuyruk: arkadan yukarı kıvrılır, ucu beyaz
    ku = egri((17, 27), (22, 28.5), (27.5, 25), (29, 19), (27, 13.5), (24, 12.5), (22.5, 16), (22.5, 20), (19.5, 23))
    r.boya(ku, T, g=1.6)
    r.ic(egri((21, 17.5), (24, 16), (26, 18), (30, 16), (29, 11), (22, 11)), W['B'])
    r.ic(egri((26.6, 17), (30, 17), (30, 11), (26, 12)), W['G'])
    # gövde
    r.boya(egri((9, 19), (17, 19), (20, 24), (20, 29), (6, 29), (6, 24)), T, g=1.4, i=0)
    r.ic(egri((10, 19), (16, 19), (16.4, 23), (13, 27), (9.6, 23)), W['B'])
    # ön ayaklar
    for x in (8, 14):
        r.boya(kutu(x, 27, x + 4, 30, 1.2), dict(K=T['K'], G='#7a3420', B='#8e4128', I='#b05a35'), g=0, i=1)
    # kulaklar
    for a in (False, True):
        k = cokgen((3.2, 12), (3.6, 2), (5, 2), (11.5, 7.5))
        q = cokgen((5, 11), (5, 5), (9.4, 8.5))
        if a:
            k, q = k.ayna(13), q.ayna(13)
        r.boya(k, T, g=0, i=.8 if not a else 0)
        r.ic(q, '#8e4128')
    # kafa
    kafa = egri((13, 5.4), (19, 6.6), (22.6, 11.5), (23, 15), (19, 18.6), (13, 21.4), (7, 18.6), (3, 15), (3.4, 11.5), (7, 6.6))
    r.boya(kafa, T, g=1.2)
    yanak = egri((3, 14), (7, 12.6), (10.4, 14), (12, 17), (13, 17.4), (13, 22), (7, 19.5)).cift(13)
    r.ic(yanak, W['B'])
    r.ic(yanak - yanak.kay(-1, -1.2), W['G'])
    r.goz(7, 12, GOZ); r.goz(17, 12, GOZ)
    r.yama(11, 15, ['KKKK', 'KKKK', '.KK.'], {'K': GOZ})
    r.nk('#9a7f93', (11, 15), (12, 15))
    r.nk('#ffa48c', (5, 16), (6, 16), (19, 16), (20, 16))
    r.nk(T['K'], (12, 18), (13, 18))
    return r


def kurabiye():
    r = Resim('kurabiye', 'Damla çikolatalı kurabiye', 'yiyecek')
    C = dict(K='#5e2d12', G='#c97f38', B='#e9a955', I='#f8cb80', P='#ffe8b8')
    s = oval(15.6, 16.6, 13.4, 13)
    s = s - oval(24.4, 4.6, 3.6) - oval(29, 8.6, 3.4) - oval(20, 1.6, 2.6)
    r.boya(s, C, g=2, i=1.2)
    r.ic(s - s.kay(-1, -1), '#b0662a')
    cik = R['koyukahve']
    for x, y, a in ((8, 9, 0), (15, 7, 1), (19, 13, 0), (11, 15, 1), (5, 17, 1), (24, 18, 0), (17, 20, 1), (9, 22, 0), (15, 26, 1), (22, 24, 1)):
        d = ['.KK.', 'KIBK', 'KBBG', '.GG.'] if a == 0 else ['.KKK.', 'KIBBG', 'KBBBG', '.GGG.']
        r.yama(x - 2, y - 2, d, dict(K=cik['K'], I=cik['P'], B=cik['B'], G=cik['G']))
    r.nk(C['G'], (12, 10), (13, 18), (21, 10), (6, 13), (20, 27), (13, 23)); r.nk(C['P'], (11, 5), (8, 6), (5, 12))
    r.yama(25, 2, ['.KK.', 'KIBK', 'KBGK', '.KK.'], C)
    return r


def ev():
    r = Resim('ev', 'Mavi çatılı ev', 'tasit')
    D, C, A = R['krem'], R['mavi'], R['kahve']
    r.boya(kutu(21, 5, 25, 13), R['kirmizi'], g=1, i=1)
    r.boya(kutu(20, 3, 26, 5), R['kirmizi'], g=0, i=0)
    r.boya(kutu(6, 14, 26, 28), D, g=1.4, i=0)
    r.ic(kutu(6, 14, 26, 19), D['G'])
    cati = cokgen((16, 2.6), (30, 16.4), (30, 18), (26, 18), (16, 8.6), (6, 18), (2, 18), (2, 16.4))
    r.boya(cokgen((16, 8), (26, 18), (6, 18)), D, g=0, i=0, k=False)
    r.boya(cati, C, g=1.4, i=1)
    r.boya(oval(16, 14, 2.1), R['gok'], g=0, i=0, k=A['K'])
    r.nk(R['gok']['P'], (15, 13), (15, 14))
    r.boya(kutu(14, 20, 18, 29), A, g=1, i=1)
    r.nk(R['sari']['B'], (17, 24))
    for x in (8, 21):
        r.boya(kutu(x, 20, x + 3, 24), R['gok'], g=0, i=0, k='#ffffff')
        r.yama(x, 20, ['PPB', 'PBB', 'BBB', 'BBG'], R['gok'])
        r.nk(C['K'], *[(q, 25) for q in range(x - 1, x + 4)])
    r.boya(kutu(2, 28, 30, 30, 1), R['yesil'], g=0, i=0)
    r.nk(R['yesil']['I'], *[(x, 28) for x in range(3, 29) if x % 3])
    for x in (4, 27):
        r.yama(x - 1, 26, ['.p.', 'pyp', '.p.'], {'p': R['pembe']['B'], 'y': R['sari']['B']})
    return r


def yapraklar(r, n, cx, cy, ic, uz, gen, ren, of=0, icK=None, g=.9):
    """Çiçek yaprakları: tek tek, aralarında ince koyu çizgiyle."""
    for i in range(n):
        a = i * 360 / n + of
        q = math.radians(a)
        m = (ic + uz) / 2
        r.boya(oval(cx + math.cos(q) * m, cy + math.sin(q) * m, (uz - ic) / 2, gen, a), ren, g=g, i=.8, icK=icK)


def aycicegi():
    r = Resim('aycicegi', 'Ayçiçeği', 'doga')
    Y, V = R['sari'], R['yesil']
    r.boya(yol([(16, 18), (16.4, 24), (16, 29)], 2), V, g=.8, i=0)
    r.boya(egri((17, 28), (19, 24.6), (24, 23), (28.6, 23.6), (25.6, 27.4), (21, 29)), V, g=1.2)
    r.boya(egri((15.4, 29), (13, 26), (8, 24.6), (3.6, 25), (7, 28.6), (11, 29.8)), V, g=1.2)
    cx, cy = 16, 12
    r.boya(oval(cx, cy, 7), dict(Y, B=Y['G'], I=Y['G']), g=0, i=0)
    yapraklar(r, 12, cx, cy, 4.4, 10.6, 2.1, dict(Y, G=Y['G']), of=15, icK='#c47a12')
    A = R['koyukahve']
    r.boya(oval(cx, cy, 4.6), A, g=1.2, i=1)
    r.nk(A['P'], (13, 9), (15, 9), (12, 11), (14, 11), (16, 11), (13, 13), (15, 13))
    r.nk(A['K'], (18, 14), (17, 12), (16, 15), (14, 15))
    return r


def kitap():
    r = Resim('kitap', 'Açık kitap', 'esya')
    K, W, M = R['kirmizi'], R['sicakbeyaz'], R['mavi']
    r.boya(cokgen((2, 8), (15, 10), (17, 10), (30, 8), (30, 26), (17, 28), (15, 28), (2, 26)), K, g=1.2, i=0)
    # ayraç kurdelesi
    r.boya(cokgen((21, 25), (24, 25), (24, 30), (22.5, 28.4), (21, 30)), R['sari'], g=0, i=0)
    for a in (False, True):
        s = cokgen((4, 6), (7, 4), (11, 4), (14, 5), (16, 7), (16, 26), (13.6, 24.4), (10, 23.6), (7, 23.6), (4, 24.6))
        s = s.ayna() if a else s
        r.boya(s, W, g=0, i=0)
        m = s.px()
        r.ic(kutu(16, 0, 18, 32) if a else kutu(14, 0, 16, 32), W['G'], ust=m)
        r.ic(s - s.kay(0, -1), W['G'], ust=m)
    r.nk(W['K'], *[(15, y) for y in range(7, 27)], *[(16, y) for y in range(8, 26)])
    r.nk(W['G'], *[(16, y) for y in range(8, 25)])
    # sol sayfada minik resim, sağda satırlar
    r.boya(kutu(6, 8, 12, 13), R['gok'], g=0, i=0, k=M['G'])
    r.yama(6, 8, ['BBBBYY', 'BWWBYY', 'BBBBBB', 'BVVBBV', 'VVVVVV'], {'B': R['gok']['B'], 'Y': R['sari']['B'], 'W': '#ffffff', 'V': R['yesil']['B']})
    c = '#a08d9c'
    for y, x0, x1 in ((16, 5, 13), (18, 5, 12), (20, 5, 13)):
        r.nk(c, *[(x, y) for x in range(x0, x1)])
    for y, x0, x1 in ((7, 19, 26), (9, 19, 27), (11, 19, 24), (14, 19, 27), (16, 19, 26), (18, 19, 27), (20, 19, 23)):
        r.nk(c, *[(x, y) for x in range(x0, x1)])
    r.nk(K['B'], (18, 7), (19, 7), (18, 8), (19, 8), (18, 9), (19, 9))
    return r


def yelkenli():
    r = Resim('yelkenli', 'Yelkenli', 'tasit')
    W, M = R['beyaz'], R['mavi']
    r.boya(kutu(15, 3, 16, 24), R['kahve'], g=0, i=0)
    r.boya(cokgen((17, 2), (24, 4.5), (17, 7)), R['sari'], g=0, i=1)
    r.boya(egri((17.5, 9), (23, 12), (27.5, 18.6), (22, 19.4), (17.5, 19)), R['kirmizi'], g=1.4)
    r.boya(egri((13.5, 5), (13.5, 19), (8, 19.4), (3.6, 18.8), (9, 11.6)), W, g=1.4)
    r.ic(kutu(0, 14, 14, 16), M['I'])
    r.boya(egri((3, 21.6), (16, 22.4), (29, 21), (26.4, 27.6), (22, 29), (9, 29), (5.6, 27.6)), R['kahve'], g=1.6, i=0)
    r.ic(kutu(0, 21, 32, 23), R['kahve']['P'])
    deniz = kutu(2, 27.6, 30, 30)
    for i in range(4):
        deniz = deniz | oval(5.5 + i * 7, 27.8, 2.4, .9)
    r.boya(deniz & kutu(2, 0, 30, 30), M, g=0, i=0)
    r.ic(deniz - deniz.kay(0, 1), '#ffffff')
    return r


tilki(); kurabiye(); ev(); aycicegi(); kitap(); yelkenli()
