# -*- coding: utf-8 -*-
"""Doğa 2 (gök, kar, buz) ve kenar kenara dizilen karolar."""
from kalem import *
from cizim_01 import GOZ

M, W, Y = R['mavi'], R['beyaz'], R['sari']


def buzdagi():
    r = Resim('buzdagi', 'Buzdağı', 'doga')
    B = dict(K='#24507f', G='#8cc3ea', B='#c9ebfb', I='#ffffff', P='#ffffff')
    # deniz: buzun suyun altındaki büyük kısmı görünür
    r.boya(kutu(2, 17, 30, 30, 2.4), M, g=0, i=0)
    r.ic(kutu(2, 24, 30, 30), M['G'])
    alt = cokgen((5, 17), (27, 17), (25.6, 22), (21, 25), (18, 29), (14, 28), (9.6, 24), (6.4, 21.4))
    r.ic(alt, '#7fc0f2'); r.ic(alt & cokgen((17, 17), (28, 17), (26, 23), (18, 29), (15, 24)), '#5fa6e6')
    # buz
    s = cokgen((5, 18), (7, 12.4), (10, 10.6), (13.4, 3), (16.4, 2), (19.4, 7), (22, 8.4), (25, 14), (27.4, 18))
    r.boya(s, B, g=0, i=0)
    m = r.son
    r.ic(cokgen((16.4, 1), (15, 8), (17.6, 12), (16, 19), (29, 19), (22, 7), (19, 6)), B['G'], ust=m)
    r.ic(cokgen((13, 3), (16.4, 1), (15, 8), (11, 13), (9, 19), (4, 19), (7, 12)), '#ffffff', ust=m)
    r.ic(cokgen((22, 8), (20.6, 13), (22, 19), (29, 19)), '#6caee0', ust=m)
    # su çizgisi
    for x0, x1, y in ((2, 7, 18), (9, 15, 18), (18, 23, 18), (26, 30, 18), (4, 7, 21), (26, 29, 22), (24, 27, 26), (5, 9, 27)):
        r.nk(R['gok']['P'] if y == 18 else M['I'], *[(x, y) for x in range(x0, x1)])
    return r


def bulutcuk(r, x, y, k=1.0, yuz=False):
    s = oval(x - 5 * k, y + 1 * k, 3.6 * k, 3 * k) | oval(x, y - 1.2 * k, 4.6 * k, 4.4 * k) | oval(x + 5 * k, y + .8 * k, 3.8 * k, 3.2 * k) | kutu(x - 6 * k, y, x + 6 * k, y + 4 * k, 2 * k)
    r.boya(s, W, g=1.2, i=0)
    return s


def minik_bulut(r, x, y):
    r.yama(x, y, ['...KKK....', '..KWWWKK..', '.KWWWWWWK.', 'KWWWWWWWWK', 'KBWWWWWBBK', '.KKKKKKKK.'], {'K': '#7f9ac6', 'W': '#ffffff', 'B': '#cfdcf0'})


def gokkusagi():
    r = Resim('gokkusagi', 'Gökkuşağı', 'doga')
    ren = ['#ea3b45', '#f98a2e', '#ffce3a', '#4fbf55', '#3f8df0', '#9a66df']
    kes = kutu(0, 0, 32, 24)
    dis = 14
    s = ((oval(16, 18, dis) - oval(16, 18, dis - 9.6)) & kutu(0, 0, 32, 18)) | ((kutu(2, 18, 30, 24)) - kutu(11.6, 18, 20.4, 24))
    r.boya(s & kes, dict(R['kirmizi'], K='#4a1f5a'), g=0, i=0)
    m = r.son
    for i, c in enumerate(ren):
        k = dis - i * 1.6
        r.ic(oval(16, 18, k) | kutu(16 - k, 18, 16 + k, 25), c, ust=m)
    r.ic(oval(16, 18, 14) - oval(16.6, 18.8, 14), '#ff7d72', ust=m)
    bulutcuk(r, 8.2, 25.2, .7); bulutcuk(r, 23.8, 25.2, .7)
    return r


def bulut():
    r = Resim('bulut', 'Gülen bulut', 'doga')
    B = dict(K='#3f5f98', G='#b3cdf0', B='#eaf3fe', I='#ffffff', P='#ffffff')
    s = oval(7.6, 18.8, 5.6) | oval(13, 12.6, 6.6) | oval(21.6, 13, 5) | oval(25, 19.2, 5) | kutu(5, 17, 27, 24.6, 4)
    r.boya(s, B, g=2, i=0)
    r.ic(oval(12.4, 10.6, 3.4, 2.4), '#ffffff'); r.ic(oval(6, 16.6, 2, 1.6), '#ffffff')
    r.goz(11, 15, GOZ); r.goz(19, 15, GOZ)
    r.nk(GOZ, (14, 18), (17, 18), (15, 19), (16, 19))
    r.nk('#ff9db5', (9, 18), (10, 18), (21, 18), (22, 18))
    return r


def gunes():
    r = Resim('gunes', 'Gülen güneş', 'doga')
    T = dict(K='#8a3d0c', G='#f08a1e', B='#ffb02e', I='#ffd257', P='#fff3b0')
    for i in range(8):
        a = math.radians(i * 45)
        u = 14.2 if i % 2 == 0 else 15
        c, s_ = math.cos(a), math.sin(a)
        r.boya(cokgen((16 + c * u, 16 + s_ * u), (16 + c * 8 - s_ * 2.7, 16 + s_ * 8 + c * 2.7), (16 + c * 8 + s_ * 2.7, 16 + s_ * 8 - c * 2.7)), T, g=0, i=0)
    r.boya(oval(16, 16, 8.7), dict(Y, K=T['K']), g=1.6, i=1.2)
    r.nk(Y['P'], (11, 11), (12, 10), (10, 12), (11, 12), (12, 11))
    r.goz(12, 13, GOZ); r.goz(18, 13, GOZ)
    r.yama(13, 18, ['K....K', '.KRRK.', '..KK..'], {'K': GOZ, 'R': '#e8474a'})
    r.nk('#ff9250', (10, 17), (11, 17), (20, 17), (21, 17))
    return r


def ay():
    r = Resim('ay', 'Uyuyan ay', 'doga')
    s = oval(14.6, 16, 12.8, 13.6) - oval(22.4, 12, 9.8, 10.4)
    r.boya(s, Y, g=1.8, i=1.3)
    r.nk(GOZ, (5, 16), (6, 17), (7, 17), (8, 16)); r.nk(GOZ, (10, 21), (11, 20), (9, 21))
    r.nk('#ff9a5c', (5, 19), (6, 19))
    r.nk(Y['G'], (12, 26), (13, 26), (17, 27), (7, 11), (8, 10))
    # ay ile yıldız yan yana konmaz (simgeye benzer): küçük bulut ve parıltı
    minik_bulut(r, 18, 9)
    r.yama(25, 17, ['.K.', 'KPK', '.K.'], Y)
    r.yama(15, 13, ['.K.', 'KPK', '.K.'], Y)
    return r


def kar_tanesi():
    r = Resim('kar-tanesi', 'Kar tanesi', 'doga')
    B = dict(K='#1f5c9c', G='#7cc3ee', B='#bfe8fb', I='#ffffff', P='#ffffff')
    s = bos()
    for a in (90, 30, 150):
        q = math.radians(a)
        c, d = math.cos(q) * 13.2, math.sin(q) * 13.2
        s = s | yol([(16 - c, 16 - d), (16 + c, 16 + d)], 2, duz=True)
        for y in (1, -1):
            for uz, b in ((8.4, 4.4),):
                x0, y0 = 16 + y * math.cos(q) * uz * .82, 16 + y * math.sin(q) * uz * .82
                for e in (48, -48):
                    w = math.radians(a + e)
                    s = s | yol([(x0, y0), (x0 + y * math.cos(w) * b, y0 + y * math.sin(w) * b)], 1.8, duz=True)
    s = s | (yildiz(16, 16, 5, 4.4, 6, 0))
    s = s.cift()
    s = s | Sekil(s.a[::-1])
    r.boya(s, B, g=.7, i=0)
    r.boya(yildiz(16, 16, 3, 2.7, 6, 0), dict(B, B='#ffffff'), g=0, i=0, k=B['G'])
    return r


# ---------------------------------------------------------------- karolar
def _sar(r, x, y, renk):
    r.c[y % N, x % N] = (*rgb(renk), 255)


def _vor(nokta):
    """Sarmal en yakın iki nokta: (hangi, fark, dx, dy)."""
    d = []
    for x, y in nokta:
        u = (_XX - x + N / 2) % N - N / 2
        v = (_YY - y + N / 2) % N - N / 2
        d.append(np.hypot(u, v))
    d = np.array(d)
    s = np.sort(d, 0)
    return d.argmin(0), s[1] - s[0]


_YY, _XX = np.mgrid[0:N, 0:N] + .5


def karo_cimen():
    r = Resim('karo-cimen', 'Çimenli toprak karosu', 'karo')
    V, K = R['yesil'], R['kahve']
    r.koy(np.ones((N, N), bool), K['B'])
    rg = np.random.RandomState(5)
    for x, y, w in ((3, 15, 4), (13, 13, 3), (22, 16, 5), (8, 21, 5), (28, 22, 5), (17, 22, 4), (2, 27, 4), (12, 28, 5), (23, 28, 4)):
        for i in range(w):
            _sar(r, x + i, y, K['I']); _sar(r, x + i, y + 1, K['G'])
        _sar(r, x, y + 1, K['I'])
    for x, y in ((9, 16), (19, 19), (26, 13), (5, 24), (15, 25), (30, 18), (20, 25), (7, 30), (28, 30)):
        _sar(r, x, y, K['G']); _sar(r, x + 1, y, K['G'])
    # çimen: sarkan uçlar
    boy = [8, 9, 9, 7, 6, 8, 10, 10, 8, 7, 7, 9, 11, 9, 7, 6, 8, 9, 7, 7, 9, 11, 10, 8, 6, 7, 9, 9, 8, 6, 7, 8]
    for x, h in enumerate(boy):
        for y in range(h):
            _sar(r, x, y, V['I'] if y < 2 else V['B'] if y < h - 2 else V['G'])
        _sar(r, x, h, K['K'])
    for x in range(0, 32, 4):
        _sar(r, x + (x // 4) % 2, 2, V['I']); _sar(r, x + 2, 0, V['P']); _sar(r, x + 3, 4, V['G'])
    return r


def karo_tas():
    r = Resim('karo-tas-yol', 'Taş yol karosu', 'karo')
    T = dict(K='#4b4a63', G='#8d8ea6', B='#b1b3c7', I='#d3d6e3', P='#eef0f6')
    p = [(5, 5), (15, 3), (26, 6), (10, 13), (21, 13), (31, 14), (4, 21), (15, 21), (26, 22), (9, 29), (20, 29.4), (31, 29)]
    h, f = _vor(p)
    r.koy(np.ones((N, N), bool), T['K'])
    tas = f > 1.5
    r.koy(tas, T['B'])
    sag = np.roll(tas, (-1, -1), (0, 1)); sol = np.roll(tas, (1, 1), (0, 1))
    r.koy(tas & ~sag, T['G']); r.koy(tas & ~sol, T['P'])
    ton = {1: '#c3b8b4', 4: '#a5adc9', 6: '#a5adc9', 8: '#c3b8b4', 11: '#c3b8b4', 9: '#a5adc9'}
    for i, c in ton.items():
        r.koy(tas & sag & sol & (h == i), c)
    for x, y in ((6, 6), (16, 4), (27, 8), (22, 15), (10, 15), (5, 23), (27, 24), (16, 23)):
        _sar(r, x, y, T['G']); _sar(r, x + 1, y, T['G'])
    for x, y in ((0, 9), (20, 8), (10, 24), (21, 24), (26, 16), (4, 13)):
        if not tas[y, x]: _sar(r, x, y, R['yesil']['B'])
    return r


def karo_su():
    r = Resim('karo-su', 'Su karosu', 'karo')
    r.koy(np.ones((N, N), bool), M['B'])
    for k, y0 in enumerate((3, 11, 19, 27)):
        for x in range(N):
            t = (x + k * 5 * (1 if k % 2 else 3)) % 16
            dy = (0, 0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 1, 1, 0, 0, 0)[t]
            y = y0 + dy
            _sar(r, x, y + 2, '#3580e4'); _sar(r, x, y + 3, '#3580e4')
            _sar(r, x, y + 1, M['B'])
            if t in (7, 8) and k % 2: continue
            _sar(r, x, y, M['I'] if t not in (14, 15, 0, 1) else '#ffffff')
            if t in (13, 14, 15, 0, 1, 2): _sar(r, x, y + 1, M['I'])
    for x, y in ((6, 8), (22, 16), (11, 24), (27, 0)):
        _sar(r, x, y, R['gok']['P']); _sar(r, x + 1, y, R['gok']['P'])
    return r


def karo_tahta():
    r = Resim('karo-tahta', 'Tahta karo', 'karo')
    K = dict(K='#6d3a1d', G='#b0713a', B='#d3934f', I='#eab473', P='#f8d29a')
    r.koy(np.ones((N, N), bool), K['B'])
    for s in range(4):
        y = s * 8
        for x in range(N):
            _sar(r, x, y, K['I']); _sar(r, x, y + 6, K['G']); _sar(r, x, y + 7, K['K'])
        e = (11, 25, 5, 19)[s]
        for j in range(7):
            _sar(r, e, y + j, K['K']); _sar(r, e + 1, y + j, K['I'])
        for q in (e - 2, e + 3):
            _sar(r, q, y + 2, K['K']); _sar(r, q, y + 4, K['K'])
        for x0, w, dy in ((e + 6, 6, 3), (e + 15, 8, 4), (e + 9, 5, 5), (e + 20, 4, 2)):
            for i in range(w): _sar(r, x0 + i, y + dy, K['G'])
    return r


def karolar():
    '''Karolar ve 16'lık boyları (desenler 16 karede de döner).'''
    for f in (karo_cimen, karo_su, karo_tahta):
        r = f()
        r.kucuk = r.sade()[:16, :16].copy()
    r = karo_tas()
    T = dict(K='#4b4a63', G='#8d8ea6', B='#b1b3c7', I='#d3d6e3', P='#eef0f6')
    y, x = np.mgrid[0:16, 0:16] + .5
    d = np.array([np.hypot((x - a + 8) % 16 - 8, (y - b + 8) % 16 - 8) for a, b in ((4, 3.6), (12, 4.4), (0, 12), (8, 12))])
    s = np.sort(d, 0)
    tas = s[1] - s[0] > 1.3
    k = np.zeros((16, 16, 4), np.uint8); k[...] = (*rgb(T['K']), 255)
    for m, c in ((tas, 'B'), (tas & ~np.roll(tas, (-1, -1), (0, 1)), 'G'), (tas & ~np.roll(tas, (1, 1), (0, 1)), 'P')):
        k[m] = (*rgb(T[c]), 255)
    r.kucuk = k


buzdagi(); gokkusagi(); bulut(); gunes(); ay(); kar_tanesi(); karolar()
