# -*- coding: utf-8 -*-
"""Uzay ve mevsim."""
from kalem import *
from cizim_01 import GOZ
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL

KUM = dict(K='#8a5426', G='#dba255', B='#f3c878', I='#ffe2a3', P='#fff4d2')


def gezegen():
    r = Resim('halkali-gezegen', 'Halkalı gezegen', 'doga')
    H = dict(C, K='#0c4a55')
    halka = oval(16, 16.6, 14.6, 4.8, -20) - oval(16, 16.2, 11.2, 2.4, -20)
    r.boya(halka, H, g=1, i=1)
    s = oval(16, 16, 10)
    r.boya(s, T, g=2.2, i=1.5)
    m = r.son
    for y, c in ((10, '#ffc46a'), (13, '#ffc46a'), (19, '#de6420'), (22.6, '#c9551c')):
        r.ic(yol([(5, y + 2.4), (16, y + .8), (27, y - 2.4)], 1.3), c, ust=m)
    r.nk('#ffffff', (11, 10), (10, 11), (10, 12), (12, 9))
    # halkanın öndeki yarısı
    on = halka & cokgen((0, 21.2), (32, 11.4), (32, 32), (0, 32))
    r.boya(on, H, g=1, i=1)
    for x, y in ((4, 5), (27, 27)):
        r.yama(x - 1, y - 1, ['.X.', 'XWX', '.X.'], {'X': Y['B'], 'W': Y['P']})
    r.nk(Y['I'], (5, 27), (27, 4)); r.nk('#9cc8ff', (3, 24), (28, 7))
    return r


def dunya():
    r = Resim('dunya', 'Dünya', 'doga')
    s = oval(16, 16, 14)
    r.boya(s, M, g=2.6, i=1.6)
    m = r.son
    for k in (egri((3, 13), (5, 7), (10, 3), (15, 2.4), (14, 6), (11, 7.6), (12.6, 10), (9, 12.6), (6, 13.4)),
              egri((20, 3), (25, 5.4), (29, 11), (30, 15), (26, 14.4), (24, 11), (20.6, 9.6), (19, 6)),
              egri((3, 21), (6.6, 22), (10, 25), (11.4, 30), (6, 28)),
              egri((21, 25), (25, 21.6), (29.4, 19), (28, 25), (22, 29.4))):
        r.ic(k, V['B'], ust=m); r.ic(k - k.kay(1.1, 1.1), V['I'], ust=m & k.px()); r.ic(k - s.kay(-2.6, -2.6), V['G'], ust=m & k.px())
    for x, y, a in ((21, 6, 1), (3, 16, 0)):
        r.yama(x, y, ['.WWW...', 'WWWWWW.', '.WWWWWW'], {'W': '#ffffff'}) if a else r.yama(x, y, ['WWW..', 'WWWWW'], {'W': '#ffffff'})
    r.goz(11, 14, GOZ); r.goz(19, 14, GOZ)
    r.nk(GOZ, (14, 18), (17, 18), (15, 19), (16, 19)); r.nk(AL, (9, 18), (10, 18), (21, 18), (22, 18))
    r.nk('#ffffff', (6, 8), (7, 7), (8, 6))
    return r


def uydu():
    r = Resim('uydu', 'Uydu', 'esya')
    q = lambda u, v: (15.4 + (u + v) * .7071, 16.4 + (v - u) * .7071)       # u: sağ üst, v: sağ alt
    for a in (-1, 1):
        r.boya(yol([q(0, 0), q(a * 8, 0)], 1.4, duz=True), G, g=0, i=0)
        p = cokgen(q(a * 6, -3.6), q(a * 15, -3.6), q(a * 15, 3.6), q(a * 6, 3.6))
        r.boya(p, M, g=0, i=0)
        m = r.son
        r.ic(p - p.kay(1, 1), M['I'], ust=m)
        for u in (9, 12):
            r.ic(yol([q(a * u, -5), q(a * u, 5)], .8, duz=True), M['K'], ust=m)
        r.ic(yol([q(a * 6, 0), q(a * 17, 0)], .8, duz=True), M['K'], ust=m)
    r.boya(cokgen(q(-3.6, -5), q(3.6, -5), q(3.6, 5), q(-3.6, 5)), Y, g=1.8, i=1.4)
    r.ic(yol([q(-3.6, 1.6), q(3.6, 1.6)], 1.2, duz=True), '#ffffff', ust=r.son)
    # çanak
    r.boya(yol([q(0, 5), q(0, 8)], 1.4, duz=True), G, g=0, i=0)
    r.boya(egri(q(-4.4, 9), q(0, 6.6), q(4.4, 9), q(3, 10.6), q(-3, 10.6)), W, g=1, i=0)
    r.boya(oval(*q(0, 11.6), 1), KR, g=0, i=0)
    r.nk('#7ec0ff', (26, 28), (27, 27), (28, 26), (28, 29), (29, 28))
    r.yama(3, 4, ['.X.', 'XWX', '.X.'], {'X': Y['B'], 'W': Y['P']}); r.nk(Y['I'], (8, 3))
    return r


def uzayli():
    r = Resim('uzayli', 'Dost canlısı uzaylı', 'kisi')
    D = dict(K='#1c5a4c', G='#4fb98a', B='#83e2ae', I='#b9f6cf', P='#e8fff0')
    E = dict(K='#3b3a72', G='#a9a6dc', B='#d5d3f5', I='#f1f0ff', P='#ffffff')
    for x in (12.6, 19.4):
        r.boya(kutu(x - 2, 25, x + 2, 29, .8), E, g=.8, i=0); r.boya(kutu(x - 2.4, 28, x + 2.4, 30, .8), MO, g=0, i=0)
    r.boya(egri((12, 19), (20, 19), (22, 24), (20.6, 27), (11.4, 27), (10, 24)), E, g=1.4, i=1)
    for a in (0, 1):
        k = yol([(11, 21), (8, 23.4), (7, 25)], 2.6)
        r.boya(k.ayna() if a else k, E, g=.7, i=.7)
        e = oval(6.8, 26, 1.7); r.boya(e.ayna() if a else e, D, g=0, i=.8)
    r.boya(oval(16, 23.4, 2.2), Y, g=0, i=1); r.nk('#ffffff', (15, 22))
    # antenler
    for a in (0, 1):
        k = yol([(12, 9), (10.6, 6), (8.4, 4.6)], 1.3); k = k.ayna() if a else k
        r.boya(k, D, g=0, i=0, k=False); r.ic(k, D['K'])
        t = oval(7.4, 3.6, 1.7); r.boya(t.ayna() if a else t, P, g=0, i=.8)
    r.boya(egri((16, 7.4), (22.6, 8.4), (26, 12), (24.6, 16.4), (20, 20), (16, 20.6), (12, 20), (7.4, 16.4), (6, 12), (9.4, 8.4)), D, g=1.6, i=1.4)
    # kocaman parlak gözler
    for x in (9, 18):
        r.yama(x, 10, ['.KKK.', 'KWWKK', 'KWKKK', 'KKKKK', 'KKKMK', '.KMK.'], {'K': '#1b1838', 'W': '#ffffff', 'M': '#7d6be0'})
    r.nk('#1c5a4c', (14, 17), (17, 17), (15, 18), (16, 18)); r.nk(AL, (8, 16), (9, 16), (22, 16), (23, 16))
    return r


def kardan_adam():
    r = Resim('kardan-adam', 'Kardan adam', 'doga')
    B = dict(K='#4a639a', G='#b5cdee', B='#e9f3ff', I='#ffffff', P='#ffffff')
    # dal kollar
    dal = [(8, 21), (7, 20), (6, 19), (5, 18), (4, 17), (3, 16), (3, 15), (4, 16), (2, 17), (3, 17), (5, 16), (5, 15), (5, 17)]
    r.nk(KA['G'], *dal, *[(31 - x, y) for x, y in dal])
    r.boya(oval(16, 23.4, 8.4, 6.6), B, g=2, i=1.4)
    r.boya(oval(16, 11.8, 7, 6.6), B, g=1.5, i=1.2)
    for y in (23, 26):
        r.yama(15, y, ['XY', 'XX'], {'X': '#2c3352', 'Y': '#6b7699'})
    # atkı
    r.boya(yol([(20, 18.6), (21.4, 24)], [3.4, 3]), KR, g=.9, i=.8); r.ic(kutu(17, 22, 26, 23), Y['B'], ust=r.son)
    r.boya(egri((9.2, 16.6), (16, 18.4), (22.8, 16.6), (23, 19), (16, 21), (9, 19)), KR, g=1, i=.9)
    r.nk(Y['B'], (12, 18), (12, 19), (16, 19), (16, 20), (20, 18), (20, 19))
    # şapka
    r.boya(kutu(11, 2, 21, 7.6, .6), KG, g=1.4, i=1.2); r.ic(kutu(10, 5.4, 22, 7.4), C['B'], ust=r.son)
    r.boya(kutu(8, 7, 24, 8.4, .6), KG, g=0, i=.7)
    r.nk(GOZ, (12, 10), (12, 11), (19, 10), (19, 11))
    r.yama(15, 11, ['IT...', 'TTTTT', 'OOO..'], {'T': T['B'], 'I': T['I'], 'O': T['G']})
    r.nk('#2c3352', (12, 14), (13, 15), (15, 16), (17, 15), (16, 16), (19, 14)); r.nk(AL, (10, 13), (11, 13), (20, 13), (21, 13))
    for x, y in ((3, 7), (27, 5), (5, 24), (28, 22), (6, 11), (26, 12)):
        r.nk('#8fb6e8', (x, y))
    return r


def guz_yapragi():
    r = Resim('sonbahar-yapragi', 'Sonbahar yaprağı', 'doga')
    A = dict(K='#7a2410', G='#d9541b', B='#f78a2c', I='#ffb749', P='#ffe08a')
    r.boya(yol([(16, 20), (15.6, 25.6), (13, 29.4)], [1.6, 2]), KA, g=0, i=0)
    yar = [(16, 2), (18.4, 6.4), (21, 5), (20.4, 11), (24, 7.6), (25, 10.4), (29.8, 10), (27.4, 14.4), (29.4, 16.4), (24, 20), (24.6, 23.6), (19.4, 22.4), (16, 24)]
    r.boya(cokgen(*yar, *[(32 - x, y) for x, y in yar[-2:0:-1]]), A, g=2, i=1.4)
    m = r.son
    r.ic(cokgen((16, 0), (32, 0), (32, 32), (16, 32)) - cokgen((16, 0), (17, 0), (17, 32), (16, 32)), karis(A['B'], A['G'], .35), ust=m & (np.all(r.c[..., :3] == rgb(A['B']), -1)))
    for p in (((15.6, 5), (15.6, 23)), ((15.6, 21), (25.6, 12)), ((15.6, 21), (6, 12)), ((15.6, 22), (22.4, 21.4)), ((15.6, 22), (9, 21.4)), ((15.6, 13), (19, 8.4)), ((15.6, 13), (12.6, 8.4))):
        r.ic(yol(p, .75, duz=True), '#b03c12', ust=m)
    r.nk(A['P'], (7, 11), (8, 11), (13, 6), (4, 11))
    return r


def kumdan_kale():
    r = Resim('kumdan-kale', 'Kumdan kale', 'doga')
    def kule(x, w, y0, y1):
        r.boya(cokgen((x - w * .5, y0), (x + w * .5, y0), (x + w * .62, y1), (x - w * .62, y1)), KUM, g=1.5, i=1.1)
        for i in range(3):
            u = x - w * .5 - .6 + i * (w * .5 - .4)
            r.boya(kutu(round(u), y0 - 2, round(u) + 2, y0), KUM, g=0, i=.8)
        r.boya(kutu(round(x - w * .5 - .6), y0, round(x + w * .5 + .6), y0 + 2), KUM, g=.6, i=.8)
    # flama
    r.boya(kutu(15, 2, 16, 10), KA, g=0, i=0, k=False); r.boya(cokgen((17, 2), (22.6, 4.5), (17, 7)), KR, g=0, i=.8)
    kule(16, 8, 11, 28)
    kule(7, 7, 18, 28); kule(25, 7, 18, 28)
    r.boya(oval(16, 23.6, 2.3, 2.6) | kutu(13.7, 23.6, 18.3, 29), dict(KUM, B='#8a5426'), g=0, i=0, k=KUM['G'])
    for x, y in ((15, 16), (6, 22), (25, 22)):
        r.yama(x, y, ['XX', 'XX'], {'X': '#a5692e'})
    # deniz kabuğu, yıldız ve kum
    r.boya(egri((2, 30), (3, 27.8), (9, 27.4), (16, 28.4), (23, 27.4), (29, 27.8), (30, 30)) & kutu(2, 0, 30, 30), KUM, g=0, i=1)
    r.yama(4, 24, ['..KKK..', '..KIK..', 'KKKTKKK', 'KITTTGK', '.KTTGK.', '.KTKTK.', '.KK.KK.'], dict(K='#a63a1c', I=T['P'], T='#ff8a4a', G=T['G']))
    r.nk('#c98d44', (12, 13), (19, 20), (13, 20), (10, 24), (22, 25), (11, 28), (20, 29), (15, 29), (26, 29))
    return r


def deniz_kabugu():
    r = Resim('deniz-kabugu', 'Deniz kabuğu', 'doga')
    A = dict(K='#6a2a66', G='#c678c4', B='#eaa6df', I='#fbd0f0', P='#fff0fb')
    r.boya(cokgen((10, 23), (22, 23), (23.4, 28.4), (8.6, 28.4)), A, g=1.2, i=1)
    s = egri((16, 27), (12.4, 25), (5, 18), (2.6, 12.6), (4.6, 7.6), (9, 4), (16, 2.6), (23, 4), (27.4, 7.6), (29.4, 12.6), (27, 18), (19.6, 25))
    s = s | bos()
    for q in (-62, -38, -13, 13, 38, 62):
        a = math.radians(q); s = s | oval(16 + math.sin(a) * 12.6, 15.4 - math.cos(a) * 10.8, 2.8)
    s = s & kutu(2, 2, 30, 30)
    r.boya(s, A, g=2, i=1.4)
    m = r.son
    for q in (-50, -26, 0, 26, 50):
        a = math.radians(q)
        e = (15.5 + math.sin(a) * 19, 27 - math.cos(a) * 25)
        r.ic(yol([(15.5, 26), e], .95, duz=True), '#b362b4', ust=m)
        r.ic(yol([(16.5, 26), (e[0] + 1, e[1])], .8, duz=True), A['P'], ust=m & (np.all(r.c[..., :3] == rgb(A['B']), -1)))
    # inci
    r.boya(oval(16, 26, 2.6), W, g=1, i=0); r.nk('#ffffff', (15, 25)); r.nk('#f3d3ee', (16, 27), (17, 26))
    return r


def dalga():
    r = Resim('dalga', 'Dalga', 'doga')
    D = dict(K='#12356f', G='#1f6fc0', B='#36a0e6', I='#79cdf6', P='#d6f4ff')
    kop = dict(W, K='#3d6fae', G='#c4e2f7', B='#ffffff')
    s = egri((2, 29), (3, 20), (7, 11), (14, 5), (21, 4.4), (26.6, 8), (28.4, 13), (26.4, 16.4), (24.4, 13), (20.6, 11), (16.6, 13), (15, 17.4), (17, 22), (22, 24.6), (30, 25), (30, 30), (2, 30)) & kutu(2, 2, 30, 30)
    r.boya(s, D, g=0, i=1.4)
    m = r.son
    # içe kıvrılan su çizgileri
    r.ic(yol([(5, 27), (6.6, 18), (11, 11), (17, 7.6), (22, 8)], 1.2), D['I'], ust=m)
    r.ic(yol([(9, 28), (9.8, 20), (13, 13), (18, 10)], 1.2), D['G'], ust=m)
    r.ic(yol([(13, 28.4), (12.4, 21), (14, 16)], 1.2), D['I'], ust=m)
    r.ic(kutu(0, 28, 32, 32), D['G'], ust=m)
    # köpük
    b = bos()
    for x, y, a in ((10.4, 6.6, 1.9), (14, 4.4, 2.2), (18.4, 3.9, 2.2), (22.6, 4.8, 2.4), (26, 7.6, 2.4), (28, 11.6, 2.1), (27.4, 15.4, 2), (24.6, 16.4, 1.6)):
        b = b | oval(x, y, a)
    r.boya(b & kutu(2, 2, 30, 30), kop, g=1, i=0)
    b = bos()
    for x, y, a in ((18, 26, 2), (21.4, 24.6, 2.2), (25.4, 24.4, 2.4), (28.4, 26, 2)):
        b = b | oval(x, y, a)
    r.boya(b & kutu(2, 2, 30, 28.4), kop, g=1, i=0)
    for x, y in ((22, 19), (28, 20), (6, 6), (4, 10)):
        r.yama(x, y, ['XI', 'II'], {'X': '#ffffff', 'I': D['I']})
    return r


gezegen(); dunya(); uydu(); uzayli(); kardan_adam(); guz_yapragi(); kumdan_kale(); deniz_kabugu(); dalga()
