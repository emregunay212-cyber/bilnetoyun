# -*- coding: utf-8 -*-
"""Giysiler ve şapkalar."""
from kalem import *
from cizim_01 import GOZ
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL

SAMAN = dict(K='#7a4a16', G='#d79a3c', B='#f2c564', I='#ffe296', P='#fff4cc')


def silindir():
    r = Resim('silindir-sapka', 'Silindir şapka', 'giyim')
    B = dict(K='#1c1733', G='#332a57', B='#4b3f7c', I='#7265a8', P='#a99fd4')
    r.boya(oval(16, 25, 14, 4), B, g=1.2, i=1.2)
    s = cokgen((7, 5), (25, 5), (23.4, 24), (8.6, 24)) | oval(16, 24, 7.4, 2.4)
    r.boya(s, B, g=2.4, i=0)
    r.ic(egri((9, 8), (11, 8), (11.4, 22), (9.6, 22)), B['I'])
    r.ic(kutu(6, 18, 26, 22.6) | oval(16, 22.6, 7.6, 2.4), KR['B'], ust=s.px())
    r.ic(kutu(21.6, 18, 26, 26), KR['G'], ust=s.px()); r.ic(kutu(6, 18, 10, 26), KR['I'], ust=s.px())
    r.nk(KR['K'], *[(x, 17) for x in range(8, 24)])
    r.boya(oval(16, 5, 9, 2.6), B, g=0, i=0); r.ic(oval(16, 5, 9, 2.6), B['I']); r.ic(oval(16.6, 5.6, 8, 1.8), B['B'])
    return r


def kovboy():
    r = Resim('kovboy-sapkasi', 'Kovboy şapkası', 'giyim')
    s = egri((2, 17), (4, 15.4), (9, 19), (16, 20.4), (23, 19), (28, 15.4), (30, 17), (27, 23), (21, 26), (16, 26.6), (11, 26), (5, 23))
    r.boya(s, KA, g=1.8, i=1.2)
    u = egri((8, 20), (9, 12), (11, 6.4), (14, 5.6), (16, 7.4), (18, 5.6), (21, 6.4), (23, 12), (24, 20), (16, 22.4))
    r.boya(u, KA, g=2, i=1.3)
    r.ic(egri((14, 8), (16, 8.4), (18, 8), (16.6, 13), (15.4, 13)), KA['G'])
    r.ic(egri((7, 16.4), (16, 19), (25, 16.4), (25, 20), (16, 22.4), (7, 20)), KR['B']); r.ic(egri((21, 17.6), (25, 16), (25, 20), (21, 21.4)), KR['G'])
    r.boya(yildiz(16, 19.6, 3, 1.4), Y, g=0, i=0, k=False)
    r.nk('#fff7c4', (15, 19))
    r.nk(KA['P'], (5, 18), (6, 19), (26, 18), (7, 20)); 
    return r


def hasir():
    r = Resim('hasir-sapka', 'Hasır şapka', 'giyim')
    B = SAMAN
    r.boya(oval(16, 21, 14, 6.4), B, g=1.6, i=1.3)
    m = r.son
    for y in range(14, 28):
        for x in range(2, 30):
            if m[y, x] and (x + 2 * y) % 5 == 0: r.nk(B['G'], (x, y))
    u = egri((7.4, 20), (7.4, 13), (10, 7.4), (16, 5.4), (22, 7.4), (24.6, 13), (24.6, 20), (16, 22.6))
    r.boya(u, B, g=2, i=1.3)
    m = r.son
    for y in range(5, 17):
        for x in range(7, 26):
            if m[y, x] and ((x + y) % 4 == 0 and y % 2 == 0): r.nk(B['G'], (x, y))
    r.ic(egri((6, 15), (16, 17.4), (26, 15), (26, 19.6), (16, 22), (6, 19.6)), KR['B'], ust=m)
    r.ic(egri((21, 16), (26, 15), (26, 19.6), (21, 21)), KR['G'], ust=m); r.ic(egri((6, 15), (9, 16), (9, 20), (6, 19.6)), KR['I'], ust=m)
    r.yama(18, 14, ['.KK.KK.', 'KIPKIPK', 'KPPYPPK', '.KYYOK.', 'KIPOPPK', 'KPPKPPK', '.KK.KK.'], {'K': M['K'], 'P': M['B'], 'I': M['P'], 'Y': Y['I'], 'O': Y['G']})
    return r


def kurdeleli():
    r = Resim('kurdeleli-sapka', 'Kurdeleli şapka', 'giyim')
    r.boya(egri((2, 21), (6, 17.4), (16, 16), (26, 17.4), (30, 21), (26, 26), (16, 27.6), (6, 26)), C, g=1.6, i=1.3)
    r.boya(egri((6.6, 20), (7, 12), (10.4, 6), (16, 4.4), (21.6, 6), (25, 12), (25.4, 20), (16, 22.6)), C, g=2.2, i=1.4)
    m = r.son
    r.ic(egri((5.6, 16), (16, 18.4), (26.4, 16), (26.4, 20), (16, 22.6), (5.6, 20)), P['B'], ust=m); r.ic(egri((22, 17), (26.4, 16), (26.4, 20), (22, 21.4)), P['G'], ust=m)
    # kurdele
    r.boya(cokgen((10, 20), (12.6, 21), (10.6, 27), (8.8, 25.4), (6.6, 26)), P, g=1, i=0)
    r.boya(cokgen((10, 20), (13, 20), (17, 25), (14.8, 25.4), (14.4, 27.4)), P, g=1, i=0)
    r.boya(egri((10.6, 18), (6, 14), (3, 15), (3, 21), (6, 22)), P, g=1, i=1.2); r.boya(egri((11.4, 18), (16, 14), (19, 15), (19, 21), (16, 22)), P, g=1.2, i=1)
    r.nk(P['K'], (7, 18), (8, 18), (14, 18), (15, 18))
    r.boya(kutu(9.4, 16, 12.6, 20.6, 1.2), P, g=0, i=1)
    r.nk(C['P'], (11, 8), (12, 7), (10, 9))
    return r


def bere():
    r = Resim('bere', 'Ponponlu bere', 'giyim')
    r.boya(oval(16, 6.4, 4.8, 4.5), W, g=1.4, i=0); r.nk(W['G'], (14, 5), (17, 7), (15, 8), (18, 4)); r.nk('#ffffff', (13, 5), (14, 4))
    s = egri((4, 23), (5, 15.4), (9.6, 10.4), (16, 9), (22.4, 10.4), (27, 15.4), (28, 23))
    r.boya(s, KR, g=2, i=1.3)
    m = r.son
    # örgü desen: beyaz zikzak
    for x in range(3, 29):
        y = 16 + (0, 1, 2, 1)[x % 4]
        if m[y, x]: r.nk('#ffffff', (x, y))
        for yy in (12, 20):
            if m[yy, x] and x % 4 == 2: r.nk(KR['P'], (x, yy))
    r.boya(kutu(2.6, 21.6, 29.4, 29.4, 2.4), W, g=1.6, i=0)
    for x in range(5, 29, 3): r.nk(W['G'], *[(x, y) for y in range(23, 28)])
    return r


def tac():
    r = Resim('tac', 'Taç', 'giyim')
    s = cokgen((4, 25), (2.6, 9.6), (9.4, 15), (16, 5), (22.6, 15), (29.4, 9.6), (28, 25))
    r.boya(s, Y, g=1.8, i=1.3)
    r.boya(kutu(4, 23, 28, 28, 1), Y, g=1.2, i=1)
    for x, y, q in ((3.6, 8.4, C), (16, 4.4, KR), (28.4, 8.4, C)):
        r.boya(oval(x, y, 1.6), q, g=0, i=0); r.nk('#ffffff', (int(x - .6), int(y - .6)))
    r.boya(cokgen((16, 14), (18.6, 18), (16, 22), (13.4, 18)), P, g=1, i=1); r.nk('#ffffff', (15, 17))
    for x, q in ((8.5, M), (23.5, M)):
        r.boya(oval(x, 19.4, 1.6), q, g=0, i=0); r.nk(M['P'], (int(x - .5), 18))
    for x in (7, 12, 16, 20, 25): r.nk(KR['B'], (x - 1, 25), (x - 1, 26)) if x in (12, 20) else r.nk('#ffffff', (x - 1, 25))
    return r


def etek():
    r = Resim('etek', 'Etek', 'giyim')
    s = cokgen((9, 9), (23, 9), (29, 25), (3, 25))
    for i in range(5):
        s = s | oval(5.6 + i * 5.2, 25.4, 2.9, 2.6)
    r.boya(s, P, g=0, i=0)
    m = r.son
    for i in range(6):
        t0, t1 = i / 5, (i + 1) / 5
        if i == 5: break
        a = cokgen((9 + 14 * t0, 9), (9 + 14 * t0 + 1, 9), (3 + 26 * t0 + 2, 29), (3 + 26 * t0, 29))
        b = cokgen((9 + 14 * t1 - 1, 9), (9 + 14 * t1, 9), (3 + 26 * t1, 29), (3 + 26 * t1 - 1.8, 29))
        r.ic(b, P['G'], ust=m); r.ic(a, P['I'], ust=m)
    for i in range(5):
        x = 5.6 + i * 5.2
        r.ic((oval(x, 25.4, 2.9, 2.6) - oval(x, 24.2, 2.9, 2.6)), '#ffffff', ust=m)
    for x, y in ((11, 15), (16, 14), (21, 15), (9, 20), (14, 20), (19, 20), (24, 21), (13, 24)):
        r.nk('#ffffff', (x, y))
    r.boya(kutu(8, 6, 24, 9.4, 1), MO, g=1, i=1)
    r.yama(13, 5, ['KKK.KKK', 'KIBKBGK', 'KBBKBBK', 'KBGKGBK', 'KKK.KKK'], Y); r.nk(Y['I'], (16, 7)); r.nk(Y['K'], (16, 6), (16, 8))
    return r


def tisort():
    r = Resim('tisort', 'Tişört', 'giyim')
    s = cokgen((10, 4), (22, 4), (29.6, 9.6), (26, 15.6), (23, 14), (23, 29), (9, 29), (9, 14), (6, 15.6), (2.4, 9.6))
    r.boya(s, M, g=1.8, i=1.2)
    m = r.son
    r.nk(M['K'], *[(9, y) for y in range(11, 15)], *[(22, y) for y in range(11, 15)])
    r.ic(egri((11, 2), (21, 2), (19.6, 6.6), (16, 8.4), (12.4, 6.6)), M['K'], ust=m); r.ic(egri((12, 2), (20, 2), (18.6, 5.6), (16, 7), (13.4, 5.6)), None, ust=m)
    r.nk(M['K'], *[(x, 4) for x in (11, 20)])
    r.ic(yol([(3, 11.4), (7, 14.6)], 1, duz=True) | yol([(29, 11.4), (25, 14.6)], 1, duz=True), '#ffffff', ust=m)
    r.boya(yildiz(16, 18, 6.2, 2.9), Y, g=1, i=.8)
    return r


def bot():
    r = Resim('bot', 'Yağmur botları', 'giyim')
    for dx in (11.4, 0):
        s = egri((4, 6), (12, 6), (12.4, 16), (14, 19.6), (17, 21.6), (17.6, 26.4), (4, 26.4), (4.4, 16))
        s = (kutu(4, 6, 12, 26, .6) | egri((9, 18), (13, 19), (17, 21.6), (17.6, 26.4), (6, 26.4)))
        s = s.kay(dx, 0) if dx else s.kay(-1, 2)
        o = 0 if dx else 2; x0 = dx if dx else -1
        r.boya(s, Y, g=1.6, i=1.3)
        r.boya(kutu(3.4 + x0, 25.6 + o, 17.8 + x0, 28 + o, .8), T, g=0, i=1)
        r.boya(kutu(3.2 + x0, 5 + o, 12.8 + x0, 8 + o, .8), T, g=0, i=1)
        r.nk(Y['P'], *[(int(6 + x0), y + o) for y in (10, 11, 12, 13)])
    return r


def atki():
    r = Resim('atki', 'Atkı', 'giyim')
    B = KV
    B = V
    def serit(s, yon):
        m = s.px() & r.son
        for k in range(-40, 80, 6):
            c = cokgen(*((k, 0), (k + 3, 0), (k + 3, 32), (k, 32))) if yon == 'x' else cokgen((0, k), (32, k), (32, k + 3), (0, k + 3))
            r.koy(c.px() & m & (r.c[..., :3] == rgb(B['B'])).all(-1), '#fff3d6'); r.koy(c.px() & m & (r.c[..., :3] == rgb(B['G'])).all(-1), '#e0c79e'); r.koy(c.px() & m & (r.c[..., :3] == rgb(B['I'])).all(-1), '#ffffff')
    a = cokgen((20, 12), (26, 11), (28, 20), (22.6, 21.4))
    r.boya(a, B, g=1.4, i=1); serit(a, 'y')
    r.nk(B['K'], (22, 22), (22, 23), (24, 22), (24, 23), (26, 21), (26, 22), (28, 21), (28, 22))
    b = cokgen((14.6, 13), (22, 13), (20.6, 28), (12.6, 28))
    r.boya(b, B, g=1.6, i=1.2); serit(b, 'y')
    for x in (12, 14, 16, 18, 20): r.nk(B['K'], (x, 28), (x, 29))
    s = egri((3, 8), (9, 4), (16, 3), (23, 4), (29, 8), (28, 14), (22, 16.6), (16, 17.4), (10, 16.6), (4, 14)) - egri((8, 7.4), (16, 6), (24, 7.4), (22, 10), (16, 10.8), (10, 10))
    r.boya(s, B, g=1.6, i=1.2); serit(s, 'x')
    return r


def gozluk():
    r = Resim('gozluk', 'Güneş gözlüğü', 'giyim')
    B = Y
    # yana açılan saplar
    r.boya(yol([(4, 11), (7, 6.6), (11, 5)], 1.8), B, g=0, i=0); r.boya(yol([(28, 11), (25, 6.6), (21, 5)], 1.8), B, g=0, i=0)
    r.boya(kutu(12, 12, 20, 15), B, g=0, i=1)
    for a in (0, 1):
        f = (lambda s: s.ayna()) if a else (lambda s: s)
        r.boya(f(egri((2.4, 10.4), (8, 9.6), (14, 10.6), (14.6, 15), (13, 21), (8, 23), (3.6, 21), (2, 15))), B, g=1.4, i=1.2)
        c = f(egri((4.4, 12), (8, 11.6), (12.4, 12.4), (12.6, 15), (11.4, 19.6), (8, 21), (5, 19.6), (4, 15)))
        r.boya(c, dict(KG, B='#2f3c6e', G='#232c55', I='#2f3c6e', K=B['K']), g=0, i=0)
        r.ic(oval(8 + 16 * a, 22, 6, 4), '#4a66b0')
        x = 6 + (15 if a else 0)
        r.nk('#ffffff', (x, 15), (x + 1, 14), (x + 2, 13), (x, 14), (x + 1, 13), (x + 3, 15), (x + 4, 14), (x + 2, 16))
    return r


silindir(); kovboy(); hasir(); kurdeleli(); bere(); tac(); etek(); tisort(); bot(); atki(); gozluk()
