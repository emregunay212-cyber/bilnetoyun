# -*- coding: utf-8 -*-
"""Okul."""
from kalem import *
from cizim_01 import GOZ
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL
from cizim_07 import GK, cimen

HARF = {'A': ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'], 'B': ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'], 'C': ['.XX', 'X..', 'X..', 'X..', '.XX'],
        '1': ['.X.', 'XX.', '.X.', '.X.', 'XXX'], '2': ['XX.', '..X', '.X.', 'X..', 'XXX'], '3': ['XX.', '..X', '.X.', '..X', 'XX.'],
        '+': ['...', '.X.', 'XXX', '.X.', '...'], '=': ['...', 'XXX', '...', 'XXX', '...']}


def yazi(r, x, y, metin, renk):
    for h in metin:
        r.yama(x, y, HARF[h], {'X': renk})
        x += 4


def egik(a, b):
    """a'dan b'ye giden eğik cismin (boy, en) koordinatı ve boyu."""
    ux, uy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(ux, uy); ux /= L; uy /= L
    return (lambda u, v: (a[0] + ux * u - uy * v, a[1] + uy * u + ux * v)), L


def yazi_tahtasi():
    r = Resim('yazi-tahtasi', 'Yazı tahtası', 'esya')
    for a, b in (((9, 24), (6, 29)), ((23, 24), (26, 29))):
        r.boya(yol([a, b], 2, duz=True), KA, g=.7, i=0)
    r.boya(kutu(2, 3, 30, 24, 1), KA, g=1.2, i=1.2)
    r.boya(kutu(4.6, 5.6, 27.4, 21, .4), dict(KV, B='#2a7a5c', G='#1f624b', I='#2a7a5c'), g=1, i=0)
    yazi(r, 6, 7, 'ABC', '#ffffff')
    yazi(r, 6, 14, '1+2=3', '#fff2a8')
    r.yama(20, 7, ['.R.R.', 'RRRRR', 'RRRRR', '.RRR.', '..R..'], {'R': '#ff9db0'})
    r.boya(kutu(7, 22, 25, 24), KA, g=0, i=1); r.nk('#ffffff', (9, 21), (10, 21), (11, 21)); r.nk(P['B'], (13, 21), (14, 21)); r.nk(M['B'], *[(x, 21) for x in range(19, 23)])
    return r


def silgi():
    r = Resim('silgi', 'Silgi', 'esya')
    f, L = egik((6.6, 21), (26, 8.4))
    r.boya(cokgen(f(-1, -5), f(L, -5), f(L, 5.4), f(-1, 5.4)).kay(0, 4) | cokgen(f(-1, -5), f(L, -5), f(L, 5.4), f(-1, 5.4)) | cokgen(f(-1, 5.4), f(L, 5.4), (f(L, 5.4)[0], f(L, 5.4)[1] + 4), (f(-1, 5.4)[0], f(-1, 5.4)[1] + 4)), P, g=0, i=0)
    m = r.son
    r.ic(kutu(0, 0, 32, 32), P['G'], ust=m)
    ustyuz = cokgen(f(-1, -5), f(L, -5), f(L, 5.4), f(-1, 5.4))
    r.ic(ustyuz, P['B'], ust=m); r.ic(ustyuz - ustyuz.kay(1.2, 1.2), P['P'], ust=m)
    # karton kılıf
    k = cokgen(f(8, -5.6), f(L + 1, -5.6), f(L + 1, 5.6), f(8, 5.6))
    alt = (k | k.kay(0, 1) | k.kay(0, 2) | k.kay(0, 3) | k.kay(0, 4)) - ustyuz
    r.ic(alt & kutu(f(8, 5.4)[0], 0, 32, 32), M['G'], ust=m); r.ic(k & ustyuz, M['B'], ust=m)
    s = cokgen(f(11, -5.6), f(13.6, -5.6), f(13.6, 5.6), f(11, 5.6)); r.ic(s & ustyuz, '#ffffff', ust=m)
    s = cokgen(f(15.4, -5.6), f(16.8, -5.6), f(16.8, 5.6), f(15.4, 5.6)); r.ic(s & ustyuz, '#ffffff', ust=m)
    r.ic((ustyuz - ustyuz.kay(0, -1)) , M['K'], ust=m & ~P_(r, P))
    for x, y in ((3, 9), (8, 5), (26, 24)):
        r.yama(x, y, ['.KK.', 'KIBK', 'KBGK', '.KK.'], P)
    return r


def P_(r, q):
    return np.isin((r.c[..., 0].astype(int) << 16) + (r.c[..., 1].astype(int) << 8) + r.c[..., 2], [int(q[k][1:], 16) for k in 'GBIP'])


def cetvel():
    r = Resim('cetvel', 'Cetvel ve gönye', 'esya')
    # gönye: saydam gibi duran turkuaz üçgen
    r.boya(cokgen((12, 28.8), (29.4, 28.8), (29.4, 11)) - cokgen((19.4, 25.6), (26.2, 25.6), (26.2, 18.6)), C, g=1, i=1)
    f, L = egik((5, 23.4), (23.6, 4.8))
    s = cokgen(f(-1, -3.4), f(L + 1, -3.4), f(L + 1, 3.6), f(-1, 3.6))
    r.boya(s, Y, g=1.6, i=1.4)
    m = r.son
    for i in range(1, 12):
        u = i * L / 12
        r.ic(yol([f(u, -4), f(u, .2 if i % 3 == 0 else -1.6)], .95, duz=True), Y['K'], ust=m)
    r.boya(oval(*f(L - 1.4, 1.6), 1), SB, g=0, i=0, k=Y['K'])
    return r


def kure():
    r = Resim('kure', 'Masa küresi', 'esya')
    r.boya(kutu(14.6, 23, 17.4, 28), Y, g=.8, i=0)
    r.boya(egri((8, 30), (8.6, 27.6), (16, 26.6), (23.4, 27.6), (24, 30)), KA, g=1, i=1)
    # eğik altın çember
    r.boya((oval(16, 13.4, 12.2) - oval(15, 12.8, 10.9)) & cokgen((22, 0), (32, 0), (32, 32), (8, 32), (8, 23), (16, 20)), Y, g=0, i=.8)
    s = oval(15.6, 13, 9.8)
    r.boya(s, M, g=2, i=1.3)
    m = r.son
    kara = [egri((8, 8), (11, 5), (15, 4.6), (14.4, 8), (12, 10), (12.6, 13), (10, 12), (7, 12)), egri((11, 15), (15, 15), (16, 18), (13.6, 22), (12, 20)),
            egri((18, 5.4), (22, 6.4), (25, 11), (22.6, 12), (20, 10), (18, 9)), egri((19, 13), (23, 13.6), (23.6, 17), (21, 20), (18.6, 17))]
    for k in kara:
        r.ic(k, V['B'], ust=m); r.ic(k - k.kay(1, 1), V['I'], ust=m & k.px()); r.ic(k - s.kay(-2, -2), V['G'], ust=m & k.px())
    r.nk('#ffffff', (9, 7), (10, 6), (8, 8))
    for x, y in ((22.4, 3.4), (8.6, 22.6)): r.boya(oval(x, y, 1.4), Y, g=0, i=0)
    return r


def palet():
    r = Resim('boya-paleti', 'Boya fırçası ve palet', 'esya')
    A = dict(K='#6d3a1d', G='#b97a42', B='#dba15f', I='#f3c78a', P='#fde3b8')
    s = egri((3, 19), (4, 11), (10, 5.6), (18, 4.6), (25.6, 8), (29, 14.6), (27, 19.6), (22, 20), (19.6, 22.4), (20.6, 26.4), (17, 28.8), (9, 27)) - oval(14.6, 21.6, 2.3, 1.9)
    r.boya(s, A, g=1.7, i=1.4)
    for x, y, q in ((8.6, 18, KR), (8.8, 12.6, T), (13.8, 9, Y), (19.6, 8.8, V), (24.4, 12.8, M)):
        r.boya(oval(x, y, 2.4, 2), q, g=.8, i=.8, k=A['G']); r.nk('#ffffff', (int(x) - 1, int(y) - 1))
    f, L = egik((28.4, 29), (12.4, 14))
    r.boya(cokgen(f(-1, -1), f(-1, 1), f(L - 7, 1.5), f(L - 7, -1.5)), KR, g=0, i=.8)
    r.boya(cokgen(f(L - 7, -1.7), f(L - 7, 1.7), f(L - 4.4, 1.7), f(L - 4.4, -1.7)), G, g=0, i=.7)
    r.boya(egri(f(L - 4, -1.7), f(L - 2, -2), f(L + 1.4, 0), f(L - 2, 2), f(L - 4, 1.7)), MO, g=0, i=1)
    return r


def boya_kalemleri():
    r = Resim('boya-kalemleri', 'Boya kalemleri', 'esya')
    A = KREM
    for i, (q, h) in enumerate(((KR, 5), (T, 3), (Y, 6), (V, 2.6), (M, 5), (MO, 3.4))):
        x = 4 + i * 4
        r.boya(cokgen((x, h + 5), (x + 1.4, h), (x + 2.6, h), (x + 4, h + 5)), dict(A, K=q['K']), g=0, i=0)
        r.nk(q['B'], (x + 1, int(h) + 1), (x + 2, int(h) + 1)); r.nk(q['B'], (x + 1, int(h)), (x + 2, int(h)))
        r.boya(kutu(x, h + 5, x + 4, 24), q, g=0, i=0)
        r.nk(q['I'], *[(x, y) for y in range(int(h) + 6, 20)]); r.nk(q['G'], *[(x + 3, y) for y in range(int(h) + 6, 20)])
    r.boya(kutu(3, 17, 29, 30, 1), M, g=1.4, i=1.2)
    r.ic(kutu(3, 20, 29, 27), '#ffffff')
    for i, q in enumerate((KR, T, Y, V, M, MO)):
        r.nk(q['B'], *[(5 + i * 4 + a, y) for a in range(2) for y in range(22, 25)])
    return r


def okul():
    r = Resim('okul-binasi', 'Okul binası', 'tasit')
    D = dict(K='#6b2a1c', G='#d9864e', B='#f2ac6c', I='#ffcb94', P='#ffe6c6')
    r.boya(kutu(2.4, 15, 29.6, 29), D, g=1.4, i=0)
    r.boya(cokgen((3, 11.4), (29, 11.4), (30, 15), (2, 15)), KR, g=1, i=1)
    r.boya(cokgen((10.4, 10.6), (16, 5), (21.6, 10.6), (21.6, 29), (10.4, 29)), D, g=1, i=0)
    r.boya(cokgen((16, 2.4), (24, 10.4), (23, 12), (16, 5.4), (9, 12), (8, 10.4)), KR, g=1, i=1)
    # saat, pencereler, kapı
    r.boya(oval(16, 12, 2.6), W, g=0, i=0, k=D['K']); r.nk(GOZ, (15, 11), (15, 12), (16, 12), (15, 10))
    for x in (4, 24):
        for y in (17, 23):
            r.boya(kutu(x, y, x + 4, y + 3), GK, g=0, i=0, k='#ffffff'); r.nk('#ffffff', (x, y), (x + 1, y), (x, y + 1))
    r.boya(oval(16, 22, 3, 2.6) | kutu(13, 22, 19, 29), M, g=0, i=1)
    r.nk(M['K'], *[(16, y) for y in range(20, 29)]); r.nk(Y['B'], (14, 25), (18, 25)); r.nk(GK['P'], (14, 21), (18, 21), (14, 22), (18, 22))
    r.nk(D['G'], (11, 17), (12, 17), (19, 16), (20, 16), (11, 26), (20, 24))
    cimen(r)
    return r


def madalya():
    r = Resim('madalya', 'Madalya', 'esya')
    r.boya(cokgen((6, 2), (12.4, 2), (19, 14), (13, 16)), M, g=1, i=1)
    r.boya(cokgen((26, 2), (19.6, 2), (13, 14), (19, 16)), KR, g=1, i=1)
    r.ic(yol([(23.4, 1), (16.4, 14.6)], 1.2, duz=True), '#ffffff')
    r.boya(kutu(13.6, 12, 18.4, 14.4, .8), Y, g=0, i=1)
    r.boya(oval(16, 21.6, 8.4), Y, g=1.7, i=1.4)
    r.boya(oval(16, 21.6, 5.9), Y, g=0, i=0, k=Y['G'])
    r.boya(yildiz(16, 22, 5.2, 2.4), dict(Y, B='#fff3b0'), g=0, i=0, k='#c47a12')
    r.nk('#ffffff', (10, 18), (11, 17), (10, 19))
    return r


def kupa():
    r = Resim('kupa', 'Kupa', 'esya')
    k = yol([(9, 6), (4.4, 6), (4, 11), (7, 15), (11, 16.4)], 2)
    r.boya(k.cift(), Y, g=0, i=.8)
    r.boya(kutu(14, 17, 18, 24), Y, g=1, i=1)
    r.boya(cokgen((12, 22.4), (20, 22.4), (21.4, 25), (10.6, 25)), Y, g=1, i=1)
    r.boya(kutu(8, 25, 24, 30, 1), KA, g=1.2, i=1); r.boya(kutu(12.4, 26.6, 19.6, 28.4), Y, g=0, i=0, k=KA['K'])
    s = cokgen((7, 3), (25, 3), (24.8, 8), (23, 13.6), (19, 18.4), (13, 18.4), (9, 13.6), (7.2, 8))
    r.boya(s, Y, g=2.2, i=1.3)
    r.ic(kutu(7, 3, 25, 5), Y['P']); r.nk('#ffffff', (9, 6), (9, 7), (9, 8), (10, 10))
    r.boya(yildiz(16, 10.6, 4.2, 2), dict(Y, B='#fff3b0'), g=0, i=0, k='#c47a12')
    return r


def diploma():
    r = Resim('diploma', 'Diploma', 'esya')
    r.boya(kutu(5, 5, 27, 27), SB, g=1.4, i=0)
    for y in (4, 26):
        r.boya(kutu(3, y - 1.4, 29, y + 2.4, 1.6), dict(SB, B='#f6e6cc'), g=1, i=1)
        for x in (3, 27): r.nk(SB['K'], (x + (1 if x < 9 else 0), y))
    r.nk(M['G'], *[(x, 9) for x in range(10, 22)], *[(x, 10) for x in range(10, 22)])
    r.nk('#a08d9c', *[(x, 13) for x in range(8, 24)], *[(x, 15) for x in range(8, 24)], *[(x, 17) for x in range(8, 17)], *[(x, 21) for x in range(8, 13)])
    r.boya(cokgen((18, 21), (21, 21), (20, 27.4), (18.4, 25.6), (16.6, 26.6)), M, g=0, i=1); r.boya(cokgen((24, 21), (21, 21), (22, 27.4), (23.6, 25.6), (25.4, 26.6)), M, g=0, i=1)
    s = bos()
    for i in range(8):
        q = math.radians(i * 45 + 22); s = s | oval(21 + math.cos(q) * 3, 19.6 + math.sin(q) * 3, 1.5)
    r.boya(s | oval(21, 19.6, 3), KR, g=1, i=1); r.boya(oval(21, 19.5, 2), Y, g=0, i=0, k=False); r.nk(Y['P'], (20, 18), (20, 19), (19, 19))
    return r


yazi_tahtasi(); silgi(); cetvel(); kure(); palet(); boya_kalemleri(); okul(); madalya(); kupa(); diploma()
