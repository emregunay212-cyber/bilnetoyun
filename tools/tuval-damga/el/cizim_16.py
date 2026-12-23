# -*- coding: utf-8 -*-
"""Yeni karolar: kum, kar, tuğla, çim, buz, çit, çiçekli çim. Hepsi sarmal çizilir: dört kenarı da dikişsizdir.

Her desen kenarı n (32 ya da 16) olan bir karede kurulur; küçük boy ayrı çizilir, küçültme değildir.
"""
from kalem import *
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL


class Doseme:
    def __init__(self, n, zemin):
        self.n = n
        self.c = np.zeros((n, n, 4), np.uint8); self.c[...] = (*rgb(zemin), 255)

    def nk(self, renk, *p):
        for x, y in p:
            self.c[int(y) % self.n, int(x) % self.n] = (*rgb(renk), 255)

    def yama(self, x, y, satir, tablo):
        for j, s in enumerate(satir):
            for i, h in enumerate(s):
                if h != '.': self.nk(tablo[h], (x + i, y + j))


def karo(id, ad, f):
    r = Resim(id, ad, 'karo')
    r.c[...] = f(32).c
    r.kucuk = f(16).c
    return r


OT = ['..X..', 'X.X.X', '.XXX.']


def cim_zemin(n):
    d = Doseme(n, V['B'])
    B = {'X': V['I'], 'G': V['G'], 'P': V['P']}
    # iki tür tutam: açık uçlu ve gölgeli
    acik = [(3, 3), (18, 1), (27, 9), (10, 12), (1, 18), (20, 17), (12, 25), (28, 25)] if n == 32 else [(2, 2), (10, 9)]
    koyu = [(11, 5), (24, 3), (3, 11), (18, 10), (28, 17), (9, 19), (20, 25), (3, 27)] if n == 32 else [(10, 2), (2, 10)]
    for x, y in acik:
        d.yama(x, y, ['X...X', 'XX.XX', '.X.X.', '.GGG.'], B)
    for x, y in koyu:
        d.yama(x, y, ['G...G', '.G.G.', '.G.G.'], B)
    for x, y in ([(8, 1), (15, 7), (31, 5), (24, 13), (7, 16), (15, 21), (26, 22), (6, 24), (18, 29), (27, 30)] if n == 32 else [(8, 6), (0, 14), (15, 7)]):
        d.nk(V['P'], (x, y))
    return d


def cicekli(n):
    d = cim_zemin(n)
    yer = [(6, 6, 'W'), (22, 5, 'P'), (13, 16, 'Y'), (27, 19, 'W'), (4, 22, 'P'), (18, 27, 'W')] if n == 32 else [(3, 5, 'W'), (10, 11, 'P')]
    q = {'W': ('#ffffff', Y['B'], '#c4d6ee'), 'P': (P['B'], '#fff2a8', P['G']), 'Y': (Y['I'], T['B'], Y['G'])}
    for x, y, k in yer:
        a, b, c = q[k]
        d.yama(x, y, ['..A..', '.AAA.', 'AABAA', '.ACA.', '..C..', '.VV..'], {'A': a, 'B': b, 'C': c, 'V': V['G']})
    return d


def kum(n):
    Z = dict(G='#dfae66', B='#f4cf87', I='#ffe5ae', P='#fff6da')
    d = Doseme(n, Z['B'])
    # rüzgâr dalgacıkları
    dalga = [(2, 4, 9), (17, 2, 8), (24, 9, 10), (8, 12, 9), (0, 19, 7), (15, 19, 10), (26, 25, 8), (6, 27, 9)] if n == 32 else [(1, 3, 7), (9, 10, 7)]
    for x, y, w in dalga:
        for i in range(w):
            dy = 0 if i in (0, w - 1) else -1
            d.nk(Z['G'], (x + i, y + dy)); d.nk(Z['I'], (x + i, y + dy + 1))
    for x, y in ([(13, 6), (30, 3), (4, 9), (20, 13), (29, 15), (11, 21), (23, 23), (2, 25), (17, 29), (12, 0)] if n == 32 else [(12, 4), (4, 9), (0, 13)]):
        d.nk('#c98d4a', (x, y)); d.nk(Z['P'], (x - 1, y - 1))
    for x, y in ([(14, 9), (26, 5), (6, 16), (24, 17), (16, 24), (31, 29), (3, 0)] if n == 32 else [(7, 6), (14, 13)]):
        d.nk(Z['P'], (x, y))
    if n == 32:         # bir kabuk, bir taş
        d.yama(22, 28, ['.KKK.', 'KIPIK', 'KPIPK', '.KPK.'], dict(K='#c56a7e', P=P['B'], I=P['P']))
        d.yama(6, 21, ['.WG.', 'WBBG', '.GG.'], dict(W='#e9edf5', B='#c2cad8', G='#97a3bc'))
    return d


def kar(n):
    Z = dict(G='#c3d9f3', B='#eef6ff', I='#ffffff', K='#9fc0e6')
    d = Doseme(n, Z['B'])
    tumsek = [(1, 6, 13), (18, 3, 11), (23, 13, 14), (7, 16, 12), (0, 24, 11), (15, 24, 14), (4, 31, 10)] if n == 32 else [(1, 5, 10), (8, 13, 9)]
    for x, y, w in tumsek:
        for i in range(w):
            u = min(i, w - 1 - i); dy = -(0 if u < 2 else 1)
            d.nk(Z['I'], (x + i, y + dy - 1))
            if u > 2: d.nk(Z['I'], (x + i, y + dy - 2))
            if u: d.nk(Z['G'], (x + i, y + dy))
            if 3 < i < w - 1: d.nk('#dbe9fa', (x + i, y + dy + 1))
    for x, y in ([(14, 9), (29, 7), (5, 13), (21, 20), (11, 29)] if n == 32 else [(12, 6)]):       # parıltı
        d.yama(x - 1, y - 1, ['.K.', 'KIK', '.K.'], {'K': Z['K'], 'I': '#ffffff'})
    for x, y in ([(8, 1), (15, 20), (30, 19), (3, 18), (24, 28), (22, 8)] if n == 32 else [(4, 10), (10, 2)]):
        d.nk(Z['K'], (x, y))
    return d


def tugla(n):
    H = '#e8cdb8'
    d = Doseme(n, H)
    ton = [dict(G='#a53a2c', B='#cf5a41', I='#ec8163'), dict(G='#96322a', B='#bd4c3a', I='#dd7259'), dict(G='#b04a2c', B='#dc7048', I='#f69a6c')]
    sira = [0, 1, 2, 0, 1, 0, 2, 0] if n == 32 else [0, 1]
    for j in range(n // 8):
        for i in range(n // 16):
            q = ton[sira[(j * (n // 16) + i) % len(sira)]]
            x0, y0 = i * 16 + (8 if j % 2 else 0), j * 8
            for y in range(7):
                for x in range(15):
                    d.nk(q['I'] if y == 0 or (x == 0 and y < 6) else q['G'] if y == 6 or x == 14 else q['B'], (x0 + x, y0 + y))
            for a, b in (((4, 3), (10, 4)), ((3, 4), (9, 2)), ((6, 3), (11, 3)))[(i + j) % 3]:
                d.nk(q['G'], (x0 + a, y0 + b), (x0 + a + 1, y0 + b))
            d.nk('#d9b8a2', *[(x0 + x, y0 + 7) for x in range(15)])
    return d


def buz(n):
    Z = dict(K='#5fb0e0', G='#8fd0f2', B='#b5e5fb', I='#dcf5ff', P='#ffffff')
    d = Doseme(n, Z['B'])
    # iki geniş eğik ışık bandı (n'e bölünür: dikişsiz)
    for y in range(n):
        for x in range(n):
            t = (x + y) % n
            if n == 32: c = Z['I'] if t in (4, 5, 6, 7, 8, 9, 13, 14) else Z['G'] if t in (22, 23, 27, 28, 29, 30) else None
            else: c = Z['I'] if t in (2, 3, 4, 5) else Z['G'] if t in (11, 12) else None
            if c: d.nk(c, (x, y))
    # çatlaklar
    cat = [((5, 8), (8, 11), (8, 14), (12, 18)), ((8, 11), (12, 10)), ((22, 20), (25, 23), (30, 24)), ((25, 23), (24, 27)), ((20, 3), (23, 6), (22, 9))] if n == 32 else [((4, 5), (7, 8), (7, 11)), ((7, 8), (11, 7))]
    for p in cat:
        for (x0, y0), (x1, y1) in zip(p, p[1:]):
            m = max(abs(x1 - x0), abs(y1 - y0))
            for i in range(m + 1):
                x, y = round(x0 + (x1 - x0) * i / m), round(y0 + (y1 - y0) * i / m)
                d.nk(Z['P'], (x + 1, y + 1))
        for (x0, y0), (x1, y1) in zip(p, p[1:]):
            m = max(abs(x1 - x0), abs(y1 - y0))
            for i in range(m + 1):
                d.nk(Z['K'], (round(x0 + (x1 - x0) * i / m), round(y0 + (y1 - y0) * i / m)))
    for x, y in ([(15, 5), (29, 13), (3, 23), (16, 27)] if n == 32 else [(13, 13)]):
        d.yama(x - 1, y - 1, ['.P.', 'PPP', '.P.'], Z)
    return d


def cit(n):
    """Çimen üstünde beyaz tahta çit: yan yana dizilince çit uzar."""
    d = cim_zemin(n)
    Z = dict(K='#7d6a68', G='#d8c8b8', B='#f6ecdc', I='#ffffff')
    ust, alt = (6, 27) if n == 32 else (2, 13)
    # yatay kuşaklar
    for y0 in ((12, 20) if n == 32 else (6, 10)):
        kal = 3 if n == 32 else 1
        for x in range(n):
            d.nk(Z['K'], (x, y0 - 1), (x, y0 + kal)); d.nk(Z['B'], *[(x, y0 + k) for k in range(kal)])
            if n == 32: d.nk(Z['G'], (x, y0 + 2))
    if n == 32:
        for x0 in (1, 9, 17, 25):
            d.yama(x0, ust, ['..KK..', '.KIBK.', 'KIBBGK'] + ['KIBBGK'] * (alt - ust - 3) + ['KKKKKK'], Z)
            for y in (13, 21): d.nk(Z['K'], (x0 + 3, y))
            d.nk(V['G'], *[(x0 + x, alt + 1) for x in range(6)]); d.nk(V['I'], (x0, alt), (x0 + 5, alt), (x0 + 5, alt - 1))
    else:
        for x0 in (0, 8):
            d.yama(x0 + 1, ust, ['.KK..', 'KIGK.'] + ['KBGK.'] * (alt - ust - 2) + ['KKKK.'], Z)
            d.nk(V['G'], *[(x0 + 1 + x, alt + 1) for x in range(4)])
    return d


karo('karo-kum', 'Kum karosu', kum)
karo('karo-kar', 'Kar karosu', kar)
karo('karo-tugla', 'Tuğla duvar karosu', tugla)
karo('karo-cim', 'Çim karosu', cim_zemin)
karo('karo-buz', 'Buz karosu', buz)
karo('karo-cit', 'Çit karosu', cit)
karo('karo-cicekli-cim', 'Çiçekli çim karosu', cicekli)
