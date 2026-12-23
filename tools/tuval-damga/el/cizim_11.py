# -*- coding: utf-8 -*-
"""Kişiler: kendi tasarımımız, giyinik, gülümser."""
from kalem import *
from cizim_01 import GOZ
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL

TEN, ESM = R['ten'], R['esmer']


def bacak(r, pant, ayk, y=25, x=(12, 17)):
    for a in x:
        r.boya(kutu(a, y, a + 3, 29), pant, g=.8, i=0)
        r.boya(kutu(a - .6 if a < 16 else a, 27.6, a + 3 if a < 16 else a + 3.6, 30, .9), ayk, g=0, i=1)


def kol(r, p, giy, ten, kal=2.8):
    """p: omuz, dirsek, el."""
    r.boya(yol([p[0], p[1]] if len(p) == 2 else [p[0], p[1]], kal, duz=True), giy, g=.8, i=0)
    e = p[-1]
    r.boya(oval(e[0], e[1], 1.5, 1.5), ten, g=0, i=0)


def kafa(r, ten, cy=11, rx=7.2, ry=6.8, ku=True):
    if ku:
        for x in (16 - rx, 16 + rx): r.boya(oval(x, cy + 1.4, 1.5, 1.7), ten, g=0, i=0)
    r.boya(egri((16, cy - ry), (16 + rx * .75, cy - ry * .7), (16 + rx, cy), (16 + rx * .8, cy + ry * .66), (16 + rx * .4, cy + ry * .95), (16, cy + ry), (16 - rx * .4, cy + ry * .95), (16 - rx * .8, cy + ry * .66), (16 - rx, cy), (16 - rx * .75, cy - ry * .7)), ten, g=1.2, i=0)


def yuz(r, y=11, ten=TEN, al='#ff9d8c', dil=False):
    r.goz(12, y, GOZ); r.goz(18, y, GOZ)
    r.nk(al, (10, y + 3), (11, y + 3), (20, y + 3), (21, y + 3))
    if dil:
        r.yama(14, y + 3, ['KKKK', '.RR.'], {'K': '#8a2f2c', 'R': '#f0707c'})
    else:
        r.nk('#c04a45' if ten is TEN else '#7a2a28', (13, y + 3), (18, y + 3), *[(x, y + 4) for x in range(14, 18)])


def kiz():
    r = Resim('kiz-cocuk', 'Kız çocuk', 'kisi')
    S = dict(K='#3f1a14', G='#6e3420', B='#95502c', I='#bd7440', P='#e2a468')
    # örgüler
    for a in (0, 1):
        f = (lambda s: s.ayna()) if a else (lambda s: s)
        r.boya(f(egri((9, 10), (5, 11), (3.4, 15), (4.6, 20), (6.4, 21), (8, 18))), S, g=1, i=1)
        r.boya(f(oval(6, 13.4, 1.9, 1.3)), KR, g=0, i=0)
    bacak(r, W, KR)
    # elbise
    r.boya(egri((13, 17.4), (19, 17.4), (20.6, 21), (23.4, 26.4), (16, 27.4), (8.6, 26.4), (11.4, 21)), Y, g=1.5, i=1)
    for x, y in ((12, 24), (16, 22), (19, 24), (15, 25)): r.nk('#ffffff', (x, y))
    kol(r, ((12, 19), (9.4, 22), (8.6, 23.4)), Y, TEN); kol(r, ((20, 19), (22.6, 22), (23.4, 23.4)), Y, TEN)
    r.nk('#ffffff', (14, 18), (15, 19), (16, 19), (17, 18))
    kafa(r, TEN, 10.6)
    s = egri((16, 2.4), (22, 4), (24.6, 9), (24, 13), (22.6, 9.4), (18, 7.6), (15, 8.6), (10, 8.8), (8.6, 13), (7.4, 9), (10, 4))
    r.boya(s, S, g=1, i=1.3)
    yuz(r, 10)
    r.yama(18, 2, ['KKKKKK', 'KIKKBK', 'KBBGGK', 'KBKKGK', 'KKKKKK'], KR)
    return r


def oglan():
    r = Resim('oglan-cocuk', 'Oğlan çocuk', 'kisi')
    S = dict(K='#231720', G='#3a2830', B='#533b40', I='#7a5a58', P='#a98478')
    bacak(r, M, KR)
    r.boya(kutu(11, 17.6, 21, 26, 2), V, g=1.4, i=1)
    r.ic(kutu(10, 20, 22, 21) | kutu(10, 23, 22, 24), '#ffffff')
    r.boya(kutu(11, 25, 21, 26), M, g=0, i=0, k=False)
    kol(r, ((12, 19.4), (9, 22.4), (8.2, 23.8)), V, ESM); 
    # el sallar
    kol(r, ((20.4, 19.6), (24.4, 17), (26, 15.4)), V, ESM)
    kafa(r, ESM, 10.6)
    s = egri((10, 11), (7.6, 11), (7.4, 6.6), (9, 3.6), (12, 3.6), (13.6, 1.9), (16.6, 3), (20, 2), (21, 4), (24, 4.8), (24.6, 10.8), (22.4, 11), (21.4, 8.4), (17, 8.8), (14.6, 7.4), (12, 8.8))
    r.boya(s, S, g=1, i=1.2)
    yuz(r, 10, ESM, '#e8806c', dil=True)
    return r


def astronot():
    r = Resim('astronot', 'Astronot', 'kisi')
    r.boya(kutu(8, 15, 24, 26, 2), G, g=1.4, i=0)
    for x in (10.6, 17):
        r.boya(kutu(x, 24, x + 4.4, 29.6, 1), W, g=1, i=0); r.boya(kutu(x - .6, 27.6, x + 5, 30, .8), M, g=0, i=1)
    r.boya(kutu(10.4, 17, 21.6, 26, 2.6), W, g=1.5, i=0)
    r.boya(yol([(11, 19.4), (7.4, 22), (7, 24)], 3.4), W, g=1, i=0); r.boya(oval(6.8, 24.6, 1.9, 1.7), M, g=0, i=0)
    r.boya(yol([(21, 19), (25, 17.6), (26.4, 14.6)], 3.4), W, g=1, i=0); r.boya(oval(26.6, 13.4, 1.9, 1.8), M, g=0, i=0)
    r.boya(kutu(13, 20.4, 19, 23.6), G, g=0, i=0); r.nk(KR['B'], (14, 21)); r.nk(Y['B'], (16, 21)); r.nk(V['B'], (18, 21)); r.nk(M['B'], *[(x, 22) for x in range(14, 18)])
    # başlık
    r.boya(oval(16, 10.4, 9.6, 8.4), W, g=1.8, i=0)
    r.boya(kutu(8.6, 5, 23.4, 15.6, 4.6), dict(TEN, K=M['K']), g=0, i=0)
    r.ic(egri((8, 9), (9, 5), (16, 4), (23, 5), (24, 9), (20, 7.6), (15, 8.4), (11, 7.4)), KA['B'])
    yuz(r, 9)
    r.nk('#ffffff', (21, 6), (22, 7), (22, 8), (21, 7), (20, 5)) 
    for x in (5.8, 26.2): r.boya(kutu(x - 1, 8, x + 1, 12), KR, g=0, i=0)
    return r


def asci():
    r = Resim('asci', 'Aşçı', 'kisi')
    bacak(r, KG, KK)
    r.boya(kutu(10.6, 17.6, 21.4, 27, 2), W, g=1.4, i=0)
    r.nk(W['K'], (14, 21), (17, 21), (14, 24), (17, 24))
    kol(r, ((11.6, 19.4), (8.6, 21.4), (8, 23)), W, TEN)
    kol(r, ((20.6, 19.4), (23.6, 20), (25, 19)), W, TEN)
    r.boya(cokgen((12, 17), (20, 17), (16, 20.4)), KR, g=0, i=0)
    # tepside kek
    r.boya(kutu(21.4, 15.4, 30, 17), G, g=0, i=1)
    r.boya(egri((23, 14.6), (23.4, 11.6), (26, 10.6), (28.6, 11.6), (29, 14.6)), P, g=1, i=1); r.nk(KR['B'], (25, 10), (26, 10)); r.nk('#ffffff', (24, 12), (26, 13))
    kafa(r, TEN, 11.6)
    # külah
    r.boya(egri((9, 7), (6.6, 4.6), (9, 1.9), (12.6, 2.6), (16, 1.6), (19.4, 2.6), (23, 1.9), (25.4, 4.6), (23, 7)), W, g=1.2, i=0)
    r.boya(kutu(9, 5.6, 23, 9), W, g=1, i=0)
    r.nk(W['G'], (12, 6), (12, 7), (16, 6), (16, 7), (20, 6), (20, 7))
    yuz(r, 11)
    return r


def bahcivan():
    r = Resim('bahcivan', 'Bahçıvan', 'kisi')
    r.enCokRenk = 19
    S = dict(K='#7a4a16', G='#d79a3c', B='#f2c564', I='#ffe296', P='#fff4cc')
    SAC = dict(K='#5a2010', G='#a84a1e', B='#d2692c', I='#ee9048', P='#ffc58a')
    for a in (0, 1):
        s = egri((10, 11), (7.6, 14), (7.4, 19), (10, 20.4), (12, 17)); r.boya(s.ayna() if a else s, SAC, g=1, i=1)
    bacak(r, M, KR)
    r.boya(kutu(11, 17.6, 21, 26, 2), P, g=1.2, i=1)
    r.boya(kutu(12, 20.4, 20, 26.6, .6), M, g=1.2, i=1); r.nk(M['B'], (12, 18), (12, 19), (19, 18), (19, 19)); r.nk(Y['B'], (13, 21), (18, 21))
    kol(r, ((12, 19.4), (9.4, 21.4), (9, 23)), P, TEN); kol(r, ((20.4, 19.4), (23, 21), (24, 22)), P, TEN)
    # saksıda çiçek (sağ elde), süzgeçli kova (sol elde)
    r.boya(cokgen((22, 23), (28.4, 23), (27.4, 28), (23, 28)), T, g=1.2, i=1)
    r.nk(V['B'], (25, 22), (25, 21), (25, 20), (24, 21), (26, 20)); r.nk(V['K'], (24, 22), (26, 22), (26, 21), (24, 20))
    r.yama(22, 14, ['..KKK..', '.KPPPK.', 'KPPYPPK', 'KPYYYPK', 'KPPYPPK', '.KPPPK.', '..KKK..'], {'K': KR['K'], 'P': KR['B'], 'Y': Y['I']})
    kafa(r, TEN, 11.6)
    r.ic(egri((8, 12), (8.6, 8), (23.4, 8), (24, 12), (21, 9.8), (16, 10.4), (11, 9.8)), SAC['B'])
    r.boya(oval(16, 7.6, 12.4, 3) & kutu(0, 0, 32, 10), S, g=1, i=1)
    r.boya(egri((9.6, 7), (10.4, 3.4), (16, 1.9), (21.6, 3.4), (22.4, 6.6), (16, 7)), S, g=1.2, i=1)
    r.ic(egri((9, 5.6), (16, 7), (23, 5.6), (22.6, 7), (16, 8), (9.4, 7)), V['B'], ust=r.son)
    yuz(r, 11)
    return r


def prenses():
    r = Resim('prenses', 'Prenses', 'kisi')
    S = dict(K='#351528', G='#5c2740', B='#803a52', I='#a8576a', P='#d48b94')
    E = C
    r.boya(egri((16, 3), (23, 4.4), (26.6, 11), (26, 18), (27, 23), (22, 24), (10, 24), (5, 23), (6, 18), (5.4, 11), (9, 4.4)), S, g=1.6, i=1.3)
    # kabarık elbise
    r.boya(egri((13, 20), (19, 20), (24.6, 25), (27.4, 29), (25, 29.8), (16, 29.8), (7, 29.8), (4.6, 29), (7.4, 25)), E, g=1.8, i=1.2)
    m = r.son
    r.ic(egri((14, 20), (18, 20), (20, 30), (12, 30)), E['P'], ust=m)
    for i in range(6): r.ic(oval(6.6 + i * 3.8, 30, 1.9, 1.5), '#ffffff', ust=m)
    r.boya(kutu(12, 17, 20, 22, 1), E, g=1, i=1); r.nk(Y['B'], (15, 20), (16, 20)); r.nk('#ffffff', (15, 18), (16, 18), (14, 17), (17, 17))
    r.boya(oval(11.6, 18.6, 1.9, 1.7), E, g=0, i=1); r.boya(oval(20.4, 18.6, 1.9, 1.7), E, g=0, i=1)
    r.boya(yol([(11, 20.4), (13.6, 23.4)], 1.7, duz=True), TEN, g=0, i=0); r.boya(yol([(21, 20.4), (18.4, 23.4)], 1.7, duz=True), TEN, g=0, i=0)
    kafa(r, TEN, 11, ku=False)
    s = egri((16, 4), (22, 5.4), (24.4, 10), (23.6, 14), (21.4, 10), (17, 8), (12, 10.4), (8.4, 14), (7.6, 10), (10, 5.4))
    r.boya(s, S, g=0, i=1.2)
    yuz(r, 11)
    r.yama(10, 1, ['.....KK.....', '.K..KPIK..K.', 'KIKKIRRIKKIK', 'KIIIIRRIIIGK', 'KIBBBBBBBBGK', '.KKKKKKKKKK.'], dict(Y, R=P['B'], B=Y['B']))
    return r


def denizci():
    r = Resim('denizci', 'Denizci', 'kisi')
    S = dict(K='#2c1a1c', G='#4b2c26', B='#6f4433', I='#976349', P='#c39270')
    bacak(r, W, KG)
    r.boya(kutu(10.8, 17.6, 21.2, 26.4, 2), W, g=1.2, i=0)
    r.ic(kutu(10, 21, 22, 22) | kutu(10, 24, 22, 25), M['B'], ust=r.son)
    kol(r, ((11.8, 19.4), (8.8, 22), (8.2, 23.6)), W, ESM)
    kol(r, ((20.6, 19.4), (23.6, 21), (24.4, 22.4)), W, ESM)
    r.boya(cokgen((11, 16.6), (21, 16.6), (20.6, 19.6), (16.6, 22), (15.4, 22), (11.4, 19.6)), M, g=0, i=1)
    r.nk('#ffffff', (12, 19), (13, 20), (14, 21), (19, 19), (18, 20), (17, 21))
    r.yama(14, 20, ['.KK.', 'KIGK', 'KBGK', '.KK.'], KR)
    # can simidi (sağ elde)
    r.boya(oval(25.6, 24.6, 4.4, 4.4) - oval(25.6, 24.6, 2.5, 2.5), KR, g=0, i=.8)
    m = r.son
    for a in (45, 135, 225, 315):
        q = math.radians(a); r.ic(oval(25.6 + math.cos(q) * 3.2, 24.6 + math.sin(q) * 3.2, 1.3), '#ffffff', ust=m)
    kafa(r, ESM, 11.2)
    r.ic(egri((8, 12.6), (8.4, 8), (23.6, 8), (24, 12.6), (22.4, 9.8), (9.6, 9.8)), S['B'])
    r.boya(egri((9, 7), (8, 3.6), (12, 2), (16, 1.9), (20, 2), (24, 3.6), (23, 7)), W, g=1.2, i=0)
    r.boya(egri((8, 6), (16, 5.4), (24, 6), (24.4, 8.6), (16, 9), (7.6, 8.6)), M, g=1, i=0)
    r.yama(14, 5, ['.YY.', 'YIYY', 'YYYY', '.YY.'], {'Y': Y['B'], 'I': Y['P']})
    yuz(r, 11, ESM, '#e8806c')
    return r


kiz(); oglan(); astronot(); asci(); bahcivan(); prenses(); denizci()
