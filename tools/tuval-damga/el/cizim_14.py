# -*- coding: utf-8 -*-
"""Bizden: çay, bağlama, semaver, leylek, Van kedisi, Kangal, hamsi, nar, peri bacaları, vapur."""
from kalem import *
from cizim_01 import GOZ
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL
from cizim_07 import GK
from cizim_13 import egik


def cay():
    r = Resim('ince-belli-cay', 'İnce belli bardakta çay', 'yiyecek')
    B = dict(K='#4a5a86', G='#c3d3ea', B='#e6f0fb', I='#ffffff', P='#ffffff')
    CAY = dict(K='#6a1a12', G='#a02a14', B='#cf4a1c', I='#ef7a30', P='#ffb060')
    # tabak: kenarı kırmızı benekli
    r.boya(oval(16, 26, 13.8, 3.8), dict(W, K=B['K']), g=1.3, i=0)
    r.nk(KR['B'], (4, 25), (5, 27), (8, 28), (12, 29), (16, 29), (20, 29), (24, 28), (27, 27), (28, 25)); r.nk('#ffffff', *[(x, 25) for x in range(6, 27)], *[(x, 26) for x in range(8, 25)])
    # bardak: ağzı açık, beli ince, karnı tombul
    yan = [(9.4, 2.4), (9.8, 5), (11.4, 8.4), (12.4, 11.4), (11.6, 14.4), (9.8, 17.4), (9.4, 20.6), (10.8, 24), (13, 25.6)]
    s = egri(*yan, *[(32 - x, y) for x, y in yan[::-1]])
    r.boya(s, B, g=0, i=0)
    m = r.son
    ic = (s & s.kay(1.1, 0) & s.kay(-1.1, 0) & s.kay(0, -1.4)) & kutu(0, 7, 32, 32)
    r.ic(ic, CAY['B'], ust=m)
    r.ic(ic - ic.kay(-2, -1), CAY['G'], ust=m); r.ic(ic - ic.kay(1.2, 0), CAY['I'], ust=m)
    r.ic(kutu(0, 7, 32, 8) & ic, '#ffb060', ust=m)
    r.nk('#ffffff', (12, 4), (12, 5), (11, 4), (11, 19), (11, 20), (12, 18), (12, 17))
    # tabakta bir küp şeker
    r.yama(23, 21, ['.KKKK.', 'KIIIIK', 'KIIIGK', 'KIIGGK', '.KKKK.'], {'K': B['K'], 'I': '#ffffff', 'G': B['G']})
    return r


def baglama():
    r = Resim('baglama', 'Bağlama', 'esya')
    A = dict(K='#5a2412', G='#b0602a', B='#dc8f43', I='#f6bd72', P='#ffe0a8')
    n, L = egik((9.6, 22.4), (28.2, 3.8))
    r.boya(cokgen(n(5, -.9), n(L, -.9), n(L, .9), n(5, .9)), KA, g=0, i=0)
    # burgular: sapın iki yanında ikişer
    for x, y in ((22, 4), (25, 1), (26, 8), (29, 5)):
        r.yama(x - 1, y, ['KKK', 'KYK', 'KKK'], {'K': KA['K'], 'Y': Y['B']})
    r.boya(egri(n(-7.8, 0), n(-6.2, -4.4), n(-1.8, -6.2), n(4, -3.6), n(9, -1), n(9, 1), n(4, 3.6), n(-1.8, 6.2), n(-6.2, 4.4)), A, g=1.8, i=1.3)
    m = r.son
    r.ic(oval(*n(-.4, 0), 1.9), KA['K'], ust=m)
    r.ic(yol([n(-5, -2), n(-5, 2)], 1.3, duz=True), KA['K'], ust=m)
    for i in range(24):                 # teller
        x, y = 6 + i, 25 - i
        if x < 28: r.nk(SB['B'] if i % 4 or i < 9 else Y['B'], (x, y))
    return r


def semaver():
    r = Resim('semaver', 'Semaver', 'esya')
    S = dict(Y, K='#74410c', G='#d98a1e', B='#f6bd3e', I='#ffdf7a', P='#fff6cf')
    # ayak
    r.boya(cokgen((10, 26), (22, 26), (24.4, 30), (7.6, 30)), S, g=1.2, i=1)
    # kulplar
    k = yol([(8, 15.6), (4, 14.8), (3.6, 19.6), (8, 20.4)], 1.7)
    r.boya(k.cift(), KA, g=0, i=.6)
    r.boya(egri((10.8, 11.8), (21.2, 11.8), (24.8, 14.8), (25.4, 19), (23, 23.8), (19.4, 26.2), (12.6, 26.2), (9, 23.8), (6.6, 19), (7.2, 14.8)), S, g=2.4, i=1.5)
    r.nk('#ffffff', (9, 16), (9, 17), (9, 18), (10, 14), (9, 15))
    # musluk: çevirme kolu, boru, damla
    r.yama(12, 15, ['.KKKKKK.', 'KRRRRRRK', '.KKKKKK.', '..KIGK..', '..KIGK..', '.KIBGGK.', '.KKKKKK.'], {'K': S['K'], 'R': KR['B'], 'B': S['B'], 'I': S['P'], 'G': S['G']})
    r.nk('#e8f8ff', (15, 23)); r.nk('#58b4f0', (15, 24), (16, 24), (16, 23))
    # demlik: porselen, kırmızı çiçekli
    r.boya(kutu(12, 10.4, 20, 12), S, g=0, i=1)
    r.boya(yol([(20.4, 8), (24, 6.6), (25.4, 4.2)], [2.2, 1.4]), W, g=.6, i=0)
    r.boya(yol([(11.6, 5.4), (7.8, 5), (8, 8.4), (11.6, 9)], 1.3), W, g=0, i=0)
    r.boya(oval(16, 7, 5.6, 3.7), W, g=1.3, i=0)
    r.boya(oval(16, 3.9, 3, 1.2), KR, g=0, i=0); r.boya(oval(16, 2.6, 1), Y, g=0, i=0)
    r.nk(KR['B'], (15, 6), (16, 7), (14, 7), (15, 8)); r.nk(Y['B'], (15, 7)); r.nk(V['B'], (18, 7), (18, 8), (13, 9))
    return r


def leylek():
    r = Resim('leylek', 'Leylek', 'hayvan')
    B = dict(W, K='#3d4a78')
    KIR = dict(KR, K='#8a1c22', B='#f0503c', I='#ff8a68')
    # uzun bacaklar: biri düz, biri kıvrık
    r.nk(KIR['B'], *[(12, y) for y in range(20, 30)], (13, 29), (14, 29)); r.nk(KIR['K'], (12, 24))
    r.nk(KIR['B'], (15, 20), (16, 21), (16, 22), (17, 23), (16, 24), (15, 24), (14, 25)); r.nk(KIR['K'], (17, 23))
    # gövde ve ince uzun boyun
    r.boya(egri((4, 18.6), (8, 13.4), (13, 11.6), (17.6, 12), (19, 15), (16.4, 18.8), (11.6, 20.4), (7, 20)), B, g=1.4, i=0)
    govde = r.dolu()
    r.boya(yol([(16.8, 14.6), (19.4, 11.6), (18.6, 7.8), (20, 5)], [4.4, 2.8]) | oval(20.6, 4.8, 3, 2.7), B, g=0, i=0)
    r.ic(oval(15, 15, 3.4, 2.6), B['B'], ust=govde)
    # uzun kırmızı gaga
    r.yama(23, 4, ['KKK.....', 'IIIKKK..', 'RRRRRRKK', 'KKKKRRRR', '....KKKK'], {'K': KIR['K'], 'I': KIR['I'], 'R': KIR['B']})
    r.goz(20, 4, GOZ, 2, 2); r.nk(AL, (20, 6), (21, 6))
    # siyah uçlu kanat
    r.boya(egri((1.8, 20.6), (5, 15.6), (9.6, 13.6), (14.8, 13.8), (13.6, 17), (9, 19.2), (4.6, 20.8)), dict(KG, B='#3a4164', I='#5f6a94', K='#1f2542'), g=0, i=0)
    r.ic(egri((7.6, 14), (11, 13), (15, 13.4), (13.8, 16.6), (10, 17)), '#ffffff', ust=r.son)
    r.ic(yol([(4, 19.6), (8.6, 17.6)], .9, duz=True), '#5f6a94')
    return r


def van_kedisi():
    r = Resim('van-kedisi', 'Van kedisi', 'hayvan')
    B = dict(K='#5d5278', G='#cfc8e2', B='#ffffff', I='#ffffff', P='#ffffff')
    TU = dict(K='#7a3a14', G='#d9772a', B='#f59b45', I='#ffc27a', P='#ffe0b0')
    # kabarık turuncu kuyruk
    r.boya(egri((20, 27), (25, 28), (29.4, 24), (30, 17), (27.4, 11.8), (24, 13), (24.6, 18), (22.6, 22)), TU, g=1.3, i=1.1)
    r.ic(kutu(23, 17, 31, 18) | kutu(23, 21, 31, 22) | kutu(20, 25, 31, 26), TU['G'])
    r.boya(egri((9, 18), (18, 18), (22, 24), (21.6, 29.2), (6, 29.2), (5.4, 24)), B, g=1.7, i=0)
    r.ic(egri((9, 20), (13.6, 24.6), (18, 20), (15, 26), (12.4, 26)), '#efeaf8')
    for x in (7.6, 14.6):
        r.boya(kutu(x, 26.4, x + 5, 30, 1.8), B, g=.8, i=0)
    for a in (0, 1):
        k, q = cokgen((4, 12), (4, 2.6), (5.4, 2.6), (12.4, 7)), cokgen((5.8, 10), (5.8, 5.4), (9.4, 8))
        if a: k, q = k.ayna(14), q.ayna(14)
        r.boya(k, TU, g=0, i=1 - a); r.ic(q, AL)
    r.boya(egri((14, 5.4), (20.6, 6.4), (24.8, 11), (25, 16.4), (20.6, 19.8), (14, 20.8), (7.4, 19.8), (3, 16.4), (3.2, 11), (7.4, 6.4)), B, g=1.3, i=0)
    r.ic(egri((6.4, 5), (12.6, 5), (11.6, 8.6), (7, 9.6), (3.6, 11)), TU['B']); r.ic(egri((21.6, 5), (15.4, 5), (16.4, 8.6), (21, 9.6), (24.4, 11)), TU['B'])
    # gözlerin biri mavi, biri kehribar
    for x, a, b in ((7, '#2f8df5', '#8fd0ff'), (18, '#e88d12', '#ffd257')):
        r.yama(x, 10, ['.KK.', 'KWAK', 'KAKK', 'KBBK', '.KK.'], {'K': GOZ, 'W': '#ffffff', 'A': a, 'B': b})
    r.nk('#ee6f8e', (13, 15), (14, 15)); r.nk(GOZ, (13, 16), (14, 16), (12, 17), (15, 17), (11, 16), (16, 16)); r.nk(AL, (5, 16), (6, 16), (21, 16), (22, 16))
    return r


def kangal():
    r = Resim('kangal-yavrusu', 'Kangal yavrusu', 'hayvan')
    B = dict(K='#5a3a22', G='#d0a468', B='#efcf96', I='#fde7bb', P='#fff6de')
    S = dict(K='#221a28', G='#33283a', B='#4b3b4c', I='#6f5a68', P='#a08a92')
    # kıvrık kuyruk
    r.boya(yol([(22, 26), (27, 24), (28.4, 19.4), (25.8, 16.8), (24, 19)], [3.6, 2.4]), B, g=.9, i=.9)
    r.ic(oval(24, 19, 1.8), S['B'])
    r.boya(egri((9, 18), (20, 18), (24, 24), (23.4, 29.3), (7.6, 29.3), (7, 24)), B, g=1.7, i=1)
    r.ic(egri((11, 20), (19, 20), (18.6, 25), (15.4, 28), (12, 25)), '#fff6e4')
    for x in (8.4, 16.8):
        r.boya(kutu(x, 26.4, x + 5.6, 30, 1.8), dict(B, B='#fff6e4', G=B['B']), g=.6, i=0)
    r.boya(egri((15.4, 3), (21.4, 4.2), (25.2, 9), (25, 15), (21, 19.6), (15.4, 21), (9.8, 19.6), (5.8, 15), (5.6, 9), (9.4, 4.2)), B, g=1.4, i=1.3)
    # siyah maske: ağız, burun çevresi
    r.ic(egri((15.4, 11.6), (18, 13), (20.6, 15.6), (19.6, 19), (15.4, 21.4), (11.2, 19), (10.2, 15.6), (12.8, 13)), S['B'])
    r.ic(yol([(15.4, 4.6), (15.4, 9)], 1.1, duz=True), B['G'])
    # sarkık siyah kulaklar
    k = egri((8, 4.4), (4.6, 4.8), (2.4, 8), (2.2, 12.4), (3.8, 14.4), (6, 12), (7.6, 8))
    for q in (k, k.ayna(15.5)):
        r.boya(q, S, g=1.2, i=1)
    r.goz(10, 9, GOZ); r.goz(19, 9, GOZ); r.nk(S['B'], (10, 7), (11, 7), (19, 7), (20, 7))
    r.yama(13, 13, ['KKKKK', 'KKKKK', '.KKK.'], {'K': '#150f1c'}); r.nk('#b3a3b0', (13, 13), (14, 13))
    r.yama(12, 17, ['R.....R', '.RRRRR.', '..PPP..', '...P...'], {'R': '#d8506a', 'P': '#ff7f98'})
    r.nk(AL, (8, 13), (22, 13), (7, 13), (23, 13))
    return r


def hamsi():
    r = Resim('hamsi', 'Hamsi', 'hayvan')
    B = dict(K='#22386b', G='#a9bdd8', B='#dfe9f5', I='#f3f8fd', P='#ffffff')
    for x0, y in ((3, 8.4), (1, 16.4), (3, 24.4)):
        r.boya(cokgen((x0 + 21.6, y), (x0 + 26, y - 3), (x0 + 24.8, y), (x0 + 26, y + 3)), M, g=0, i=0)
        s = egri((x0 + .8, y + .4), (x0 + 4, y - 2.2), (x0 + 10, y - 2.9), (x0 + 17, y - 1.7), (x0 + 22.6, y - .5), (x0 + 22.6, y + .5), (x0 + 17, y + 2), (x0 + 10, y + 3), (x0 + 4, y + 2.6))
        r.boya(s, B, g=1, i=0)
        m, t = r.son, int(y)
        r.ic(kutu(0, 0, 32, t - .5), M['B'], ust=m); r.ic(kutu(x0 + 8, t - 1, x0 + 20, t), M['I'], ust=m)
        r.nk(M['P'], (x0 + 9, t - 2), (x0 + 10, t - 2), (x0 + 11, t - 2))
        r.nk(B['G'], *[(x0 + a, t + b) for a, b in ((10, 1), (13, 1), (16, 1))])
        r.nk(M['K'], (x0 + 7, t - 1), (x0 + 7, t), (x0 + 7, t + 1))
        r.goz(x0 + 3, t - 1, GOZ, 2, 2); r.nk(GOZ, (x0 + 2, t + 2), (x0 + 3, t + 2)); r.nk(AL, (x0 + 5, t + 1), (x0 + 6, t + 1))
    return r


def nar():
    r = Resim('nar', 'Nar', 'yiyecek')
    N_ = dict(K='#6d1024', G='#b81f3c', B='#e03a4c', I='#f96a68', P='#ffb0a0')
    r.boya(cokgen((11, 8), (9.4, 2), (13, 4), (15, 2), (17, 4), (20.6, 2), (19, 8)), N_, g=0, i=1)
    r.nk(Y['B'], (14, 5), (15, 5), (16, 5))
    r.boya(egri((15, 6), (23, 8), (28, 14), (28.4, 21), (24, 27.4), (16, 30), (8, 27.6), (3, 21), (3, 14), (7.6, 8)), N_, g=2.2, i=1.6)
    r.nk('#ffffff', (7, 11), (6, 12), (6, 13), (8, 10))
    # açılmış dilim: krem zar içinde taneler
    r.boya(egri((17.4, 9.6), (24, 11.6), (27, 17.6), (25, 24), (18.4, 27), (12, 23.6), (10, 17), (12.8, 11.4)), dict(KREM, K='#8a2a30', B='#ffe9c4', G='#f3cf9a'), g=0, i=0)
    m = r.son
    T_ = ['.AA.', 'AWBB', 'ABBC', '.CC.']
    for x, y in ((13, 11), (18, 11), (11, 15), (15, 15), (20, 14), (23, 18), (12, 19), (16, 19), (20, 18), (15, 23), (19, 22)):
        r.yama(x, y, T_, {'A': '#f2455a', 'W': '#ffc2c0', 'B': '#d81e3e', 'C': '#97102c'})
    return r


def peri_bacalari():
    r = Resim('peri-bacalari', 'Peri bacaları', 'doga')
    A = dict(K='#8a5236', G='#e0a474', B='#f8d3a4', I='#ffeccc', P='#fff6e6')
    S = dict(K='#4a2a2c', G='#84503f', B='#ad7558', I='#d3a07e', P='#ecc7a6')
    def koni(x, y, e):
        # geniş etekli koni; katman katman renkli kaya
        r.boya(cokgen((x - 1.4, y), (x + 1.4, y), (x + e * .5, y + (29 - y) * .5), (x + e, 29), (x - e, 29), (x - e * .5, y + (29 - y) * .5)), A, g=1.8, i=0)
        m = r.son
        for q, c in ((.34, '#f3b48e'), (.72, '#f0ac84')):
            yy = int(y + (29 - y) * q); r.ic(kutu(x - e, yy, x + e, yy + 2), c, ust=m)
        r.ic(cokgen((x + .6, y), (x + 1.4, y), (x + e * .5, y + (29 - y) * .5), (x + e, 29), (x + e - 2.4, 29), (x + e * .5 - 1.6, y + (29 - y) * .5)), A['G'], ust=m)
    def sapka(x, y, t):
        r.boya(cokgen((x - t, y + 1), (x - t * .7, y - 1.6), (x + .4, y - 2.8), (x + t * .8, y - 1.4), (x + t, y + 1)), S, g=1, i=1)
    koni(27, 19, 3.6); sapka(26.6, 18.4, 2.6)
    koni(18.6, 15.6, 5.6); sapka(18.6, 14.6, 3.6)
    koni(9.4, 8.4, 7.4); sapka(9.4, 7, 4.8)
    for x, y in ((9, 15), (6, 20), (11, 20), (18, 21)):
        r.yama(x, y, ['XX', 'XX'], {'X': '#7a4038'})
    r.boya(kutu(2, 28, 30, 30, 1), dict(A, B='#f0b878', I='#ffd9a0'), g=0, i=0)
    r.nk(V['B'], (14, 27), (15, 26), (16, 27), (23, 27), (24, 26), (25, 27)); r.nk(KV['B'], (15, 27), (24, 27))
    # gökte sıcak hava balonu
    r.boya(oval(24.6, 5.6, 4, 3.8) | cokgen((21.4, 7.6), (27.8, 7.6), (25.6, 10.4), (23.6, 10.4)), KR, g=0, i=0)
    m = r.son
    r.ic(kutu(24, 1, 25, 11), Y['B'], ust=m); r.ic(kutu(22, 1, 23, 9), '#ffffff', ust=m); r.ic(kutu(26, 1, 27, 9), '#ffffff', ust=m)
    r.yama(23, 11, ['KTTK', '.KK.'], {'K': KA['K'], 'T': KA['I']})
    return r


def vapur():
    r = Resim('vapur', 'Boğazda vapur', 'tasit')
    B = dict(W, K='#36436e')
    # sarı baca ve duman
    r.boya(kutu(14, 5, 19, 13), dict(Y, K='#6d3a16'), g=1.3, i=1.1); r.ic(kutu(12, 5, 20, 7), KG['B'])
    r.boya(oval(20.6, 3.4, 1.6, 1.3) | oval(24, 3, 2.4, 1.3), dict(W, K='#8fa3c8'), g=0, i=0)
    def kat(x0, x1, y0, cam):
        r.boya(kutu(x0, y0, x1, y0 + 4, .6), B, g=0, i=0)
        for x in cam:
            r.yama(x, int(y0) + 1, ['WC', 'CC'], {'W': '#ffffff', 'C': GK['G']})
    kat(7, 13, 9, (8, 10))
    kat(5, 26, 13.5, range(7, 25, 3))
    kat(4, 28, 18, range(6, 27, 3))
    r.boya(cokgen((2, 22), (30, 22), (27.4, 29), (4.6, 29)), dict(KG, B='#38466f', I='#5b6c9b', G='#28335a'), g=0, i=0)
    r.ic(kutu(0, 22, 32, 24), KR['B']); r.ic(kutu(0, 24, 32, 25), '#ffffff')
    r.boya(egri((2.8, 27.4), (5, 26.2), (8.6, 27.6), (12, 26.2), (16, 27.6), (20, 26.2), (23.6, 27.6), (27, 26.2), (29.2, 27.4), (29, 30), (3, 30)) & kutu(2, 0, 30, 30), M, g=0, i=0)
    r.nk('#ffffff', *[(x + a, 26) for x in (4, 12, 19, 26) for a in (0, 1)]); r.nk(M['I'], *[(x, 28) for x in (6, 7, 8, 15, 16, 17, 23, 24)])
    # martı
    r.yama(23, 8, ['.KK.KK.', 'K..K..K'], {'K': '#51608f'})
    return r


cay(); baglama(); semaver(); leylek(); van_kedisi(); kangal(); hamsi(); nar(); peri_bacalari(); vapur()
