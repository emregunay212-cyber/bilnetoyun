# -*- coding: utf-8 -*-
"""Eşyalar ve oyuncaklar."""
from kalem import *
from cizim_01 import GOZ
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL

GK = R['gok']


def buyutec():
    r = Resim('buyutec', 'Büyüteç', 'esya')
    r.boya(yol([(20.6, 20.6), (27, 27)], 4.4, duz=True), KR, g=1.4, i=1.2)
    r.boya(yol([(19, 19), (21, 21)], 3, duz=True), Y, g=0, i=0)
    r.boya(oval(12.6, 12.6, 10.4), Y, g=1.4, i=1.2)
    r.boya(oval(12.6, 12.6, 7.4), GK, g=1.6, i=0, k=Y['K'])
    r.ic(egri((6.4, 13), (7.6, 8.6), (12, 6.4), (13.4, 7.6), (9.4, 10), (8, 14)), '#ffffff')
    r.nk('#ffffff', (17, 16), (16, 17), (17, 17))
    return r


def defter():
    r = Resim('defter', 'Spiralli defter ve kalem', 'esya')
    r.boya(kutu(5, 5, 24, 30, 1.6), MO, g=1.4, i=0)
    r.boya(kutu(4, 4, 22, 28.6, 1), SB, g=1, i=0)
    for y in (10, 13, 16, 19, 22, 25): r.nk('#a9c4ee', *[(x, y) for x in range(6, 21)])
    r.nk('#f39aa8', *[(8, y) for y in range(6, 28)])
    for x in (6, 10, 14, 18):
        r.yama(x, 1, ['.KK', 'KGK', 'KIK', 'KGK', '.K.'], G)
    # karalama: kalp
    r.yama(10, 11, ['.R.R.', 'RRRRR', 'RRRRR', '.RRR.', '..R..'], {'R': KR['B']})
    # kalem
    a, b = (27.4, 10.6), (15, 26)
    ux, uy = (b[0] - a[0]), (b[1] - a[1]); L = math.hypot(ux, uy); ux /= L; uy /= L
    f = lambda u, v: (a[0] + ux * u - uy * v, a[1] + uy * u + ux * v)
    r.boya(cokgen(f(-1, -2.3), f(-1, 2.3), f(L - 4.6, 2.3), f(L, .3), f(L, -.3), f(L - 4.6, -2.3)), Y, g=0, i=0)
    m = r.son
    r.ic(cokgen(f(-2, -2.6), f(-2, -.8), f(L, -.8), f(L, -2.6)), Y['G'], ust=m); r.ic(cokgen(f(-2, 2.6), f(-2, .8), f(L, .8), f(L, 2.6)), Y['I'], ust=m)
    r.ic(cokgen(f(-2, -3), f(-2, 3), f(1.4, 3), f(1.4, -3)), P['B'], ust=m); r.ic(cokgen(f(1.4, -3), f(1.4, 3), f(3, 3), f(3, -3)), G['I'], ust=m)
    r.ic(cokgen(f(L - 4.4, -3), f(L - 4.4, 3), f(L + 1, 3), f(L + 1, -3)), KREM['I'], ust=m); r.ic(cokgen(f(L - 1.8, -3), f(L - 1.8, 3), f(L + 1, 3), f(L + 1, -3)), GOZ, ust=m)
    return r


def ekran():
    r = Resim('bilgisayar', 'Bilgisayar ekranı', 'esya')
    r.boya(cokgen((13, 23), (19, 23), (20, 28), (12, 28)), G, g=1.4, i=0)
    r.boya(kutu(8, 27.4, 24, 30, 1), G, g=0, i=1)
    r.boya(kutu(2, 3, 30, 24, 2), KG, g=1, i=1)
    r.boya(kutu(4.6, 5.6, 27.4, 20.4, .6), GK, g=0, i=0, k=KG['K'])
    m = r.son
    r.ic(kutu(0, 5, 32, 10), '#b8eaff', ust=m)
    r.ic(oval(9, 22, 8, 6.6), V['I'], ust=m); r.ic(oval(22, 23, 9, 6.4), V['B'], ust=m)
    r.ic(oval(22, 9.4, 2.4), Y['B'], ust=m); r.ic(oval(21.6, 9, 1.4), Y['I'], ust=m)
    r.ic(oval(9.6, 10, 2.6, 1.4) | oval(12, 10.4, 2.2, 1.1), '#ffffff', ust=m)
    r.nk(V['B'], (26, 22)); r.nk('#ff7d86', (24, 22))
    r.yama(15, 11, ['KK.....', 'KWK....', 'KWWK...', 'KWWWK..', 'KWWWWK.', 'KWWKKK.', 'KKKWK..', '...KK..'], {'K': GOZ, 'W': '#ffffff'})
    return r


def eski_bilgisayar():
    r = Resim('eski-bilgisayar', 'Eski bilgisayar', 'esya')
    B = dict(K='#5c4a3c', G='#c4b190', B='#e6d8b8', I='#fbf3dc', P='#ffffff')
    r.boya(kutu(5, 2, 27, 21, 2), B, g=1.6, i=1.2)
    r.boya(kutu(8, 5, 22, 16.4, 1.6), dict(K='#3a3340', G='#14403a', B='#1c5a4c', I='#2f8068'), g=0, i=0)
    g_ = '#8df5b0'
    r.yama(12, 8, ['G....G', 'G....G', '......', 'G....G', '.GGGG.'], {'G': g_})
    r.nk('#c9ffe0', (9, 6), (10, 6), (9, 7))
    r.nk(B['K'], (24, 6), (25, 6), (24, 8), (25, 8), (24, 10), (25, 10)); r.nk(V['B'], (24, 15), (25, 15)); r.nk(KR['B'], (24, 17), (25, 17))
    r.nk(B['G'], *[(x, 18) for x in range(9, 18)])
    r.boya(kutu(8, 21.4, 24, 24), B, g=0, i=0); r.ic(kutu(8, 21, 24, 23), B['G'])
    r.boya(cokgen((5, 24.6), (27, 24.6), (30, 30), (2, 30)), B, g=1, i=1)
    for y, x0, x1 in ((25, 6, 26), (27, 5, 27)):
        r.nk('#9c8a6c', *[(x, y) for x in range(x0, x1) if (x + y) % 2])
    r.nk('#9c8a6c', *[(x, 28) for x in range(11, 21)]); r.nk(KR['B'], (6, 27), (7, 27))
    return r


def kup():
    """2:1 eğimli tam kareli küp: üst yüzde 6x3 eşkenar, yanlarda 3x4 kutucuk; hepsi eşit boyda."""
    r = Resim('zeka-kupu', 'Renkli zekâ küpü', 'esya')
    ust = [[Y, P, C], [MO, Y, T], [P, V, Y]]
    sol = [[C, T, MO], [V, C, P], [T, C, Y]]
    sag = [[P, MO, V], [T, P, C], [MO, Y, P]]
    y0, kare = 3, []
    for j in range(3):
        for i in range(3):
            x, y = 13 + 4 * (i - j), y0 + 2 * (i + j)
            q = ust[j][i]
            kare += [(x + a, y + b, q['I']) for b, u in enumerate(((2, 4), (0, 6), (2, 4))) for a in range(*u)]
            for yuz, ayna in ((sol, 0), (sag, 1)):
                q = yuz[j][2 - i if ayna else i]
                for a in range(3):
                    x = 4 + 4 * i + a
                    for b in range(4):
                        kare.append((31 - x if ayna else x, y0 + 6 + 2 * i + (a > 0) + 5 * j + b, q['G' if ayna else 'B']))
    m = np.zeros((N, N), bool)
    for x, y, _ in kare:
        m[y, x] = True
    m = buyut4(m)
    dolu = np.logical_or.accumulate(m, 0) & np.logical_or.accumulate(m[::-1], 0)[::-1]
    r.koy(dolu, '#231a3a')
    for x, y, c in kare:
        r.nk(c, (x, y))
    return r


def mektup():
    r = Resim('mektup', 'Mektup', 'esya')
    r.boya(kutu(2, 7, 30, 27, 1.4), SB, g=1.4, i=0)
    k = SB['K']
    # alt kıvrımlar ve kapak
    for i in range(11): r.nk(SB['G'], (3 + i, 25 - i), (28 - i, 25 - i))
    kap = egri((2, 7), (30, 7), (28, 11), (18, 19.4), (14, 19.4), (4, 11))
    r.boya(cokgen((2, 7), (30, 7), (30, 9), (18, 19), (14, 19), (2, 9)), dict(SB, B='#fff8ec'), g=0, i=0)
    r.ic(cokgen((30, 9), (18, 19), (14, 19), (12, 17.4), (20, 17), (30, 7.6)), SB['G'])
    # kalp mühür
    r.yama(11, 13, ['.KKK.KKK..', 'KPIKKIBGK.'[:10], 'KIBBBBBGK.', 'KBBBBBGGK.', '.KBBBBGK..', '..KBBGK...', '...KGK....', '....K.....'], KR)
    r.nk(KR['B'], (14, 14), (15, 14))
    return r


def fotograf():
    r = Resim('fotograf-makinesi', 'Fotoğraf makinesi', 'esya')
    B = dict(C)
    r.boya(kutu(5, 6, 10, 10), KG, g=0, i=1)
    r.boya(cokgen((12, 8.6), (13.6, 4), (22.4, 4), (24, 8.6)), KG, g=1, i=1)
    r.boya(kutu(2, 8, 30, 27, 2.4), B, g=1.6, i=1.3)
    r.ic(kutu(0, 12, 32, 22), KREM['I']); r.ic(kutu(28, 12, 32, 22), KREM['G'])
    r.nk(B['K'], *[(x, y) for y in (11, 22) for x in range(2, 30)])
    r.boya(oval(17, 17, 7.4), G, g=1.6, i=1.3)
    r.boya(oval(17, 17, 5), KG, g=0, i=0)
    r.ic(oval(17, 17, 4), M['G']); r.ic(oval(17, 17, 2.6), M['K']); r.nk(GK['P'], (14, 14), (15, 14), (14, 15), (15, 15)); r.nk(M['I'], (19, 19), (20, 18))
    r.boya(kutu(24.6, 13, 28, 16), Y, g=0, i=0); r.nk('#ffffff', (25, 13), (25, 14))
    r.nk(KR['B'], (4, 14), (5, 14), (4, 15), (5, 15)); r.nk(KR['K'], (4, 16), (5, 16))
    r.boya(kutu(15, 5.4, 21, 7), GK, g=0, i=0, k=False)
    return r


def gitar():
    r = Resim('gitar', 'Gitar', 'esya')
    A = dict(K='#5a2410', G='#c4641f', B='#e98d35', I='#ffb765', P='#ffe0a6')
    # sap: sağ üste
    r.boya(yol([(15, 17), (26, 6)], 2.8, duz=True), KK, g=0, i=1)
    r.boya(cokgen((24, 4.6), (27, 2), (30, 5), (27.4, 8)), KA, g=0, i=1)
    for i in (0, 2, 4, 6): r.nk(Y['I'], (18 + i, 13 - i)) 
    s = oval(10.6, 21, 8.2, 8.2) | oval(17, 14.6, 5.6, 5.6)
    s = egri((3, 22), (3.6, 16.4), (8, 13.4), (11.4, 12.4), (12.8, 9.6), (17, 8.8), (21.6, 11), (23, 15.4), (21.6, 19), (19, 20.4), (18, 24), (14.6, 28.4), (9, 29.2), (4.6, 27))
    r.boya(s, A, g=2, i=1.4)
    r.boya(oval(14.6, 17.4, 3), KK, g=0, i=0, k=A['P'])
    r.boya(yol([(15, 17), (22, 10)], 2.2, duz=True), KK, g=0, i=0, k=False)
    r.boya(yol([(7, 22.4), (9.6, 25)], 1.8, duz=True), KK, g=0, i=0, k=False)
    for k in (0, 1): r.nk('#f7e6c8', *[(8 + i + k, 23 - i + k) for i in range(0, 17) if not (k and i > 15)]) if k == 0 else None
    r.nk('#ffffff', (5, 18), (5, 19), (6, 17))
    return r


def davul():
    r = Resim('davul', 'Davul', 'esya')
    # çubuklar
    r.boya(kutu(4, 13, 28, 26) | oval(16, 26, 12, 4), KR, g=2, i=1.2)
    m = r.son
    for i in range(4):
        x = 4 + i * 6
        r.ic(yol([(x, 16), (x + 3, 27)], 1.2, duz=True) | yol([(x + 3, 27), (x + 6, 16)], 1.2, duz=True), Y['I'], ust=m)
    b = (oval(16, 26, 12, 4) | kutu(4, 24, 28, 26)) - (oval(16, 23.4, 12, 4) | kutu(0, 0, 32, 23.4))
    r.boya(b, Y, g=1, i=0)
    r.boya(oval(16, 13, 13, 5.4), Y, g=1, i=0)
    r.boya(oval(16, 12.2, 11.4, 4), SB, g=1, i=0, k=Y['K'])
    for p, q in (((5, 3.6), (14, 11)), ((27, 3), (18, 11.4))):
        r.boya(yol([p, q], 1.6, duz=True), KA, g=0, i=0); r.boya(oval(*q, 2, 1.8), KREM, g=0, i=0); r.nk('#ffffff', (int(q[0]) - 1, int(q[1]) - 1))
        r.ic(yol([p, q], 1, duz=True) & kutu(0, 0, 32, 9), KA['P'], ust=r.dolu())
    return r


def top():
    """Plaj topu: dilimler küre üzerinde tek kutuptan eşit açıyla (6 x 60 derece) yayılır."""
    r = Resim('top', 'Renkli top', 'esya')
    cx, cy, a = 16, 16, 13.8
    s = oval(cx, cy, a)
    r.boya(s, W, g=0, i=0)
    m = r.son
    from kalem import _X, _Y
    u, v = (_X - cx) / a, (_Y - cy) / a
    w = np.sqrt(np.clip(1 - u * u - v * v, 0, 1))
    k = np.array([-.3, -.4, 0]); k[2] = math.sqrt(1 - k[0] ** 2 - k[1] ** 2)      # kutup: öne, biraz sol üste bakar
    e1 = np.cross(k, [0, 1, 0]); e1 /= np.linalg.norm(e1)
    e2 = np.cross(k, e1)
    f = lambda e: u * e[0] + v * e[1] + w * e[2]
    boylam = (np.degrees(np.arctan2(f(e2), f(e1))) + 20) % 360
    for i, q in enumerate((KR, None, Y, None, M, None)):
        q = q or dict(B='#ffffff', G='#c5d2ea', I='#ffffff')
        c = Sekil((boylam >= i * 60) & (boylam < i * 60 + 60) & s.a)
        r.ic(c, q['B'], ust=m)
        r.ic(c - s.kay(-2.4, -2.4), q['G'], ust=m & c.px())
        r.ic(c - s.kay(1.4, 1.4), q['I'], ust=m & c.px())
    r.ic(Sekil(f(k) > .972), T['B'], ust=m)
    r.nk('#ffffff', (7, 8), (8, 7), (7, 9), (6, 10))
    return r


def ucurtma():
    r = Resim('ucurtma', 'Uçurtma', 'esya')
    # kuyruk: dalgalı şerit ve fiyonklar
    r.boya(yol([(11, 20), (6.6, 20), (4.4, 23), (7.6, 25.6), (12, 25), (15.4, 26), (17, 28.4)], 1.5), P, g=0, i=.7)
    ust, sag, alt, sol = (25.4, 2), (28.6, 15.6), (10, 21), (11.6, 3.6)
    o = (20.4, 8.8)
    r.boya(cokgen(ust, sag, alt, sol), KR, g=0, i=0)
    m = r.son
    for a, b, q, t in ((ust, sag, Y, 'B'), (sag, alt, M, 'B'), (alt, sol, C, 'B'), (sol, ust, KR, 'B')):
        c = cokgen(a, b, o)
        r.ic(c, q[t], ust=m)
        r.ic(c - c.kay(1.2, 1.2), q['I'], ust=m & c.px())
        r.ic(c - c.kay(-1.3, -1.3), q['G'], ust=m & c.px())
    r.ic(yol([ust, o, alt], .75, duz=True) | yol([sol, o, sag], .75, duz=True), KR['K'], ust=m)
    for x, y, q in ((5, 23, Y), (13, 25, C)):
        r.yama(x - 3, y - 2, ['KK...KK', 'KIK.KBK', 'KBBKBGK', 'KBK.KGK', 'KK...KK'], q)
    return r


def hediye():
    r = Resim('hediye', 'Hediye paketi', 'esya')
    r.boya(kutu(4, 15, 28, 30, .8), M, g=2, i=0)
    r.ic(kutu(4, 15, 28, 17), M['G'])
    r.ic(kutu(13, 15, 19, 30), Y['B']); r.ic(kutu(17.6, 15, 19, 30), Y['G']); r.ic(kutu(13, 15, 19, 17), Y['G']); r.ic(kutu(13, 17, 14, 30), Y['I'])
    for x, y in ((7, 20), (10, 25), (7, 27), (22, 20), (25, 24), (22, 27)): r.nk(M['P'], (x, y))
    r.boya(kutu(2.4, 10, 29.6, 15, .8), M, g=1, i=1.2)
    r.ic(kutu(12.6, 10, 19.4, 15), Y['B']); r.ic(kutu(12.6, 10, 19.4, 11), Y['P']); r.ic(kutu(18, 11, 19.4, 15), Y['G'])
    k = egri((15.6, 9.4), (10, 9.6), (5.6, 7), (6, 3), (10, 2.2), (14, 5))
    r.boya(k, Y, g=0, i=1.2); r.boya(k.ayna(), Y, g=1.4, i=0)
    r.ic(egri((14, 8), (10.4, 7.6), (8.4, 5.6), (10.6, 4.4)).cift(), Y['K'], ust=r.dolu())
    r.boya(oval(16, 8, 2.4, 2.2), Y, g=1, i=1)
    return r


def robot():
    r = Resim('robot', 'Robot', 'esya')
    B = dict(K='#22405c', G='#7ba3bd', B='#aacde0', I='#d8eef8', P='#ffffff')
    r.boya(yol([(16, 6), (16, 3.6)], 1.2, duz=True), G, g=0, i=0); r.boya(oval(16, 3.6, 1.8), KR, g=0, i=1)
    for x in (5, 27): r.boya(kutu(x - 1.6, 9, x + 1.6, 14, .8), T, g=0, i=1)
    # kollar bacaklar
    r.boya(yol([(9, 21), (5, 21), (4.4, 24.4)], 2.2), G, g=.8, i=0); r.boya(yol([(23, 21), (27, 20.6), (27.6, 17)], 2.2), G, g=.8, i=0)
    r.boya(oval(4.4, 25.4, 2, 1.8), T, g=.8, i=0); r.boya(oval(27.6, 16.8, 2, 1.8), T, g=.8, i=0)
    for x in (11, 18): r.boya(kutu(x, 26, x + 3, 28.6), G, g=0, i=0); r.boya(kutu(x - 1.4, 28, x + 4, 30, .6), T, g=0, i=1)
    r.boya(kutu(6, 6, 26, 17, 2.6), B, g=1.4, i=1.3)
    r.boya(kutu(8.4, 8.4, 23.6, 14.6, 1.6), dict(KG, B='#24304e', K='#22405c'), g=0, i=0)
    for x in (11, 19):
        r.yama(x, 9, ['PC', 'CC', 'CC'], {'P': '#ffffff', 'C': '#6ff0e4'})
    r.nk('#6ff0e4', (14, 12), (17, 12), (15, 13), (16, 13)); r.nk('#ff8fa6', (9, 12), (10, 12), (21, 12), (22, 12))
    r.boya(kutu(9, 18, 23, 27, 1.8), B, g=1.4, i=1.2)
    r.boya(kutu(11.6, 20.4, 20.4, 24.6), SB, g=0, i=0, k=B['G'])
    r.yama(12, 20, ['.R.R....', 'RRRRR.YY', '.RRR..YY', '..R..CC.'], {'R': KR['B'], 'Y': Y['B'], 'C': C['B']})
    return r


def saat():
    r = Resim('saat', 'Çalar saat', 'esya')
    for a in (0, 1):
        f = (lambda s: s.ayna()) if a else (lambda s: s)
        r.boya(f(yol([(9, 26), (6.4, 29)], 2.4, duz=True)), KG, g=0, i=0)
        r.boya(f(egri((4, 10.4), (3.4, 6), (7, 2.8), (11.4, 3.6), (12, 5))), Y, g=0 if not a else 1, i=1 - a)
    r.boya(kutu(14.6, 2.4, 17.4, 5), G, g=0, i=0)
    r.boya(oval(16, 17, 12, 11.8), KR, g=1.8, i=1.4)
    r.boya(oval(16, 17, 8.8, 8.6), SB, g=0, i=0)
    r.ic(oval(16, 17, 8.8, 8.6) - oval(16.8, 17.9, 8.8, 8.6), SB['G'])
    for x, y in ((15, 10), (16, 10), (15, 23), (16, 23), (9, 16), (9, 17), (22, 16), (22, 17)): r.nk('#8a6d78', (x, y))
    r.nk('#cdb7ae', (12, 11), (19, 11), (12, 22), (19, 22), (10, 13), (21, 13), (10, 20), (21, 20))
    r.nk(GOZ, *[(15, y) for y in range(12, 18)], *[(16, y) for y in range(12, 18)]); r.nk(GOZ, *[(x, 17) for x in range(15, 21)], *[(x, 16) for x in range(15, 21)])
    r.nk(KR['B'], (15, 16), (16, 16), (15, 17), (16, 17))
    return r


def semsiye():
    r = Resim('semsiye', 'Şemsiye', 'esya')
    r.boya(yol([(16, 6), (16, 26), (18.4, 28.6), (21, 27.6), (21.4, 25)], 1.8), KA, g=0, i=.6)
    s = egri((2, 17), (3.4, 10), (9, 4.6), (16, 3), (23, 4.6), (28.6, 10), (30, 17), (27, 15.8), (24, 16.4), (21, 18), (18.4, 16), (16, 15.8), (13.6, 16), (11, 18), (8, 16.4), (5, 15.8))
    r.boya(s, KR, g=0, i=0)
    m = r.son
    ren = [MO, Y, P, Y, MO]
    ren = [(KR, 'B'), (Y, 'I'), (KR, 'B'), (Y, 'B'), (KR, 'G')]
    sin = [-14.6, -9.4, -3.4, 3.4, 9.4, 14.6]
    for i, (q, t) in enumerate(ren):
        a, b = sin[i], sin[i + 1]
        c = egri((16, 1), (16 + a * .62, 6), (16 + a, 13), (16 + a, 20), (16 + b, 20), (16 + b, 13), (16 + b * .62, 6))
        c = cokgen(*([(16, 2)] + [(16 + a * math.sin(t_ / 8 * 1.57), 18 - 15 * math.cos(t_ / 8 * 1.57)) for t_ in range(9)] + [(16 + b * math.sin(t_ / 8 * 1.57), 18 - 15 * math.cos(t_ / 8 * 1.57)) for t_ in range(8, -1, -1)]))
        r.ic(c, q[t], ust=m)
    kr = (r.c[..., :3] == rgb(KR['B'])).all(-1)
    r.koy(m & kr & ~s.kay(1.5, 1.5).px(), KR['I'])
    r.nk(Y['P'], (10, 6), (9, 7), (9, 8), (8, 9))
    r.boya(oval(16, 2.8, 1, 1), KA, g=0, i=0)
    return r


def canta():
    r = Resim('sirt-cantasi', 'Sırt çantası', 'esya')
    B = dict(C)
    r.boya(yol([(12, 6), (12.6, 2.9), (19.4, 2.9), (20, 6)], 1.7), KG, g=0, i=0)
    for a in (0, 1):
        s = kutu(3, 16, 8, 27, 1.6); r.boya(s.ayna() if a else s, B, g=1 if a else 0, i=1 - a)
    r.boya(egri((16, 4.4), (22, 5.4), (25.4, 10), (26, 20), (25.6, 28.6), (16, 30), (6.4, 28.6), (6, 20), (6.6, 10), (10, 5.4)), B, g=1.8, i=1.4)
    r.boya(kutu(9, 18, 23, 28, 2), Y, g=1.4, i=1.2)
    r.boya(kutu(8.6, 9, 23.4, 14.6, 2), dict(KR), g=1.2, i=1.2)
    for x in (11, 19):
        r.boya(kutu(x, 13, x + 2, 20), KREM, g=0, i=0); r.nk(KREM['G'], (x, 19), (x + 1, 19), (x, 17), (x + 1, 17))
    r.boya(yildiz(16, 23.6, 3.4, 1.6), KREM, g=0, i=0, k=Y['G']); r.ic(yildiz(16, 23.6, 3.4, 1.6), '#ffffff')
    return r


def sandik():
    r = Resim('hazine-sandigi', 'Hazine sandığı', 'esya')
    # açık kapak
    r.boya(egri((4, 14), (3.4, 7), (7, 3.4), (25, 3.4), (28.6, 7), (28, 14)), KA, g=0, i=1.2)
    r.ic(kutu(4, 7, 28, 15), KK['B']); r.ic(kutu(4, 7, 28, 8), KA['K'])
    for x in (6, 24): r.ic(kutu(x, 0, x + 2, 15), Y['G'], ust=r.son)
    # renkli taşlar (para yok)
    for x, y, a, q in ((8, 14, 2.6, V), (23.6, 13.6, 2.6, MO), (12, 12.4, 2.6, M), (20, 12.4, 2.4, T), (15.6, 13.6, 2.8, P)):
        r.boya(oval(x, y, a, a * .92), q, g=.9, i=.9)
        r.nk('#ffffff', (int(x) - 1, int(y) - 1))
    r.boya(cokgen((12.4, 7.6), (14, 5.6), (18, 5.6), (19.6, 7.6), (16, 12)), KR, g=1, i=1); r.nk('#ffffff', (14, 7))
    # gövde
    r.boya(kutu(3, 16, 29, 29.4, 1), KA, g=1.8, i=1.2)
    m = r.son
    r.nk(KA['K'], *[(x, 21) for x in range(3, 29)], *[(x, 25) for x in range(3, 29)]); r.nk(KA['G'], *[(x, y) for x in range(4, 29) for y in (20, 24)])
    for x in (5, 24):
        r.ic(kutu(x, 16, x + 3, 30), Y['B'], ust=m); r.ic(kutu(x + 2, 16, x + 3, 30), Y['G'], ust=m); r.nk(Y['K'], *[(x - 1, y) for y in range(16, 29)], *[(x + 3, y) for y in range(16, 29)])
    r.boya(kutu(13, 17, 19, 23, 1), Y, g=1, i=1); r.nk(Y['K'], (15, 19), (16, 19), (15, 20), (16, 20), (15, 21), (16, 21))
    return r


buyutec(); defter(); ekran(); eski_bilgisayar(); kup(); mektup(); fotograf(); gitar(); davul(); top(); ucurtma(); hediye(); robot(); saat(); semsiye(); canta(); sandik()
